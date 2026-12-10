"""Plan3D backend: 2D floor plan image/PDF -> Apt JSON (same shape as data.ts, plus `walls` and `poly`).
Run:  uvicorn server:app --port 8000
"""
import base64, math, re, uuid
import cv2, numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

try:
    import pytesseract
except ImportError:
    pytesseract = None

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
PI, H = math.pi, math.pi / 2
W_IMG = 2400  # working width (px)


def load(data: bytes, name: str):
    if name.lower().endswith(".pdf"):
        import fitz
        pix = fitz.open(stream=data, filetype="pdf")[0].get_pixmap(dpi=200)
        img = np.frombuffer(pix.samples, np.uint8).reshape(pix.h, pix.w, pix.n)
        img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR if pix.n == 3 else cv2.COLOR_RGBA2BGR)
    else:
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(400, "Image illisible")
    k = W_IMG / max(img.shape[:2])
    return cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)


def wall_mask(gray):
    w = gray.shape[1]
    dark = (gray < 215).astype(np.uint8) * 255
    k = int(w * 0.006) | 1                                   # fuse hatching into solid walls
    solid = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    t = int(w * 0.0042)                                       # thin things (text, furniture, symbols) vanish
    m = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((t, t), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)          # drop text / titles / furniture blobs, keep wall pieces
    if n > 2:
        keep = []
        for i in range(1, n):
            bw, bh, ar = int(st[i, 2]), int(st[i, 3]), int(st[i, 4])
            fill = ar / (bw * bh)
            if min(bw, bh) >= 0.03 * w or (fill >= 0.8 and max(bw, bh) >= 0.05 * w and min(bw, bh) >= 0.012 * w):
                keep.append(i)        # wall network or solid wall piece; text lines / letters / underlines are dropped
        m = np.isin(lab, keep).astype(np.uint8) * 255
    return m, t


def extract_walls(m, w):
    """axis-aligned wall bars -> merged collinear walls + gaps (openings), all in px."""
    L = int(w * 0.035)
    out = []
    for a, ker in (("h", (1, L)), ("v", (L, 1))):
        bars = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones(ker, np.uint8))
        n, _, st, _ = cv2.connectedComponentsWithStats(bars)
        for x, y, bw, bh, _a in st[1:]:
            if a == "h" and bw > bh: out.append([a, y + bh / 2, x, x + bw, bh])
            if a == "v" and bh > bw: out.append([a, x + bw / 2, y, y + bh, bw])
    walls, tol, maxgap = [], w * 0.012, w * 0.25
    for a in "hv":
        bs = sorted([b for b in out if b[0] == a], key=lambda b: (b[1], b[2]))
        cur = None
        for b in bs:
            if cur and abs(b[1] - cur["c"]) < tol and b[2] - cur["e"] <= maxgap:
                if b[2] > cur["e"] + 2: cur["gaps"].append((cur["e"], b[2]))
                cur["e"] = max(cur["e"], b[3]); cur["th"] = max(cur["th"], b[4])
            else:
                if cur: walls.append(cur)
                cur = dict(a=a, c=b[1], s=b[2], e=b[3], th=b[4], gaps=[])
        if cur: walls.append(cur)
    return walls


def seg_rooms(m, walls, t, shape):
    barrier = m.copy()
    for wl in walls:                                         # close every opening so rooms are separated
        for lo, hi in wl["gaps"]:
            c, th = int(wl["c"]), int(wl["th"])
            if wl["a"] == "h": barrier[c - th // 2:c + th // 2 + 1, int(lo):int(hi)] = 255
            else: barrier[int(lo):int(hi), c - th // 2:c + th // 2 + 1] = 255
    barrier = cv2.dilate(barrier, np.ones((5, 5), np.uint8))   # seal 1-px slits at opening ends
    free = (barrier == 0).astype(np.uint8)
    ff = free.copy(); mask = np.zeros((shape[0] + 2, shape[1] + 2), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    exterior = (ff == 2)
    interior = (free == 1) & ~exterior
    interior = cv2.erode(interior.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)   # undo the dilation
    n, lab, st, _ = cv2.connectedComponentsWithStats(interior.astype(np.uint8))
    keep = [i for i in range(1, n) if st[i, 4] > (shape[1] * 0.02) ** 2]
    return lab, keep, exterior


def ocr(img):
    if not pytesseract: return []
    try:
        d = pytesseract.image_to_data(img, lang="fra", output_type=pytesseract.Output.DICT, config="--psm 11")
    except Exception:
        d = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT, config="--psm 11")
    return [dict(t=d["text"][i].strip(), x=d["left"][i] + d["width"][i] / 2, y=d["top"][i] + d["height"][i] / 2, bw=d["width"][i], bh=d["height"][i])
            for i in range(len(d["text"])) if d["text"][i].strip() and float(d["conf"][i]) > 30]


SKIP = re.compile(r"^(hsp|m|m2|m²|me|porte|\+?\d{2}[.,]\d{2}|\d{3})$", re.I)
def name_and_area(words, lab, i):
    inside = [w for w in words if 0 <= int(w["y"]) < lab.shape[0] and 0 <= int(w["x"]) < lab.shape[1] and lab[int(w["y"]), int(w["x"])] == i]
    area = next((float(w["t"].replace(",", ".")) for w in inside if re.fullmatch(r"\d{1,3}[,.]\d", w["t"])), None)
    nm = " ".join(w["t"] for w in sorted(inside, key=lambda w: (round(w["y"] / 25), w["x"]))
                  if re.fullmatch(r"[A-Za-zÀ-ÿ/\-]+|\d", w["t"]) and not SKIP.match(w["t"]))
    return nm.strip(), area


def furnish(r):
    n, x, z, w, d = r["n"].lower(), r["x"], r["z"], r["w"], r["d"]
    cx, f = x + w / 2, []
    if re.search(r"chambre|\bch\b", n):
        bw = 1.8 if w >= 3.3 else 1.4
        f += [["bed", cx, z + d - 1.15, PI, bw, 2.1], ["rug", cx, z + d - 1.3, 0, bw + .8, 2]]
        if w >= 2.9: f += [["night", cx - bw / 2 - .4, z + d - .35, PI], ["night", cx + bw / 2 + .4, z + d - .35, PI]]
        if d >= 3.3: f += [["ward", cx, z + .4, 0, min(1.8, w - .6), .6]]
    elif re.search(r"séjour|sejour|salon|living", n):
        cz = z + d / 2
        f += [["tv", x + .3, cz, H, min(1.6, d - 1), .4], ["sofa", x + min(w - .7, 3.6), cz, -H, min(2.2, d - 1), 1],
              ["rug", x + min(w - .7, 3.6) - 1.4, cz, 0, 2.6, min(2.6, d - .8)], ["table", x + min(w - .7, 3.6) - 1.4, cz, 0, 1.1, .6], ["plant", x + .5, z + .5, 0]]
        if "cuisine" in n and w >= 6:
            f += [["cab", x + w - 2, z + .4, 0, 3, .7], ["fri", x + w - .5, z + .45, 0, .7, .7], ["dine", x + w / 2, z + d * .3, 0, 1.8, .9]]
    elif "cuisine" in n:
        f += [["cab", x + (w - .9) / 2, z + .4, 0, max(1, w - 1.1), .7], ["fri", x + w - .5, z + .45, 0, .7, .7]]
        if w >= 3 and d >= 3.5: f += [["isl", cx, z + d / 2 + .3, 0, 2, .9]]
    elif re.search(r"sdb|bain|douche|salle", n):
        f += [["show", x + .6, z + .6, 0, .9, .9], ["van", cx, z + d - .35, PI, min(1.2, w - 1.2), .5], ["toi", x + w - .4, z + .4, 0]]
    elif re.search(r"wc|toilet", n):
        f += [["toi", cx, z + d - .35, PI]]
    elif "bureau" in n:
        f += [["desk", x + .4, z + d / 2, H, min(1.4, d - .6), .65]]
    return f


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...), ppm: float = 0):
    img = load(await file.read(), file.filename or "")
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    words = ocr(img)
    clean = gray.copy()
    for w_ in words:                                         # erase text so it is never mistaken for a wall
        if w_["bw"] < 400 and w_["bh"] < 80:
            cv2.rectangle(clean, (int(w_["x"] - w_["bw"] / 2 - 6), int(w_["y"] - w_["bh"] / 2 - 6)), (int(w_["x"] + w_["bw"] / 2 + 6), int(w_["y"] + w_["bh"] / 2 + 6)), 255, -1)
    m, t = wall_mask(clean)
    walls = extract_walls(m, img.shape[1])
    lab, keep, ext = seg_rooms(m, walls, t, gray.shape)
    if not keep or not walls: raise HTTPException(422, "Aucun mur détecté. Essayez un plan plus net (murs épais, fond clair).")

    info = {i: name_and_area(words, lab, i) for i in keep}
    px = lambda i: float((lab == i).sum())
    est = [math.sqrt(px(i) / a) for i, (_, a) in info.items() if a]
    scale = ppm or (float(np.median(est)) if est else 0)
    if not scale:  # fallback: assume 11 m wide footprint
        xs = [wl[k] for wl in walls if wl["a"] == "h" for k in ("s", "e")]
        scale = (max(xs) - min(xs)) / 11
    ys, xs = np.where(m > 0)
    x0, z0 = xs.min(), ys.min()
    M = lambda v, o: round(float((v - o) / scale), 3)

    rooms = []
    for k, i in enumerate(keep):
        mk = cv2.dilate((lab == i).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_RECT, (t, t)))  # extend to wall centre
        cnt = max(cv2.findContours(mk, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
        poly = [[M(p[0][0], x0), M(p[0][1], z0)] for p in cv2.approxPolyDP(cnt, 0.006 * cv2.arcLength(cnt, True), True)]
        bx, bz, bw, bd = cv2.boundingRect(cnt)
        nm = info[i][0] or f"Pièce {k + 1}"
        rooms.append(dict(id=f"r{k}", n=nm, x=M(bx, x0), z=M(bz, z0), w=round(bw / scale, 3), d=round(bd / scale, 3), out=False, poly=poly))

    wl_out, ops = [], []
    for wl in walls:
        c = M(wl["c"], z0 if wl["a"] == "h" else x0); s0 = z0 if wl["a"] == "v" else x0
        wl_out.append(dict(a=wl["a"], c=c, s=M(wl["s"], s0), e=M(wl["e"], s0)))
        for lo, hi in wl["gaps"]:
            ci, th = int(wl["c"]), int(wl["th"]); w_m = (hi - lo) / scale
            band = gray[ci - th // 2:ci + th // 2, int(lo):int(hi)] if wl["a"] == "h" else gray[int(lo):int(hi), ci - th // 2:ci + th // 2]
            lines = float((band < 110).mean()) if band.size else 0
            mid = ((lo + hi) / 2); o = th * 1.2
            probe = [(mid, ci - o), (mid, ci + o)] if wl["a"] == "h" else [(ci - o, mid), (ci + o, mid)]
            is_ext = any(ext[min(int(py), ext.shape[0] - 1), min(int(pxx), ext.shape[1] - 1)] for pxx, py in probe)
            k = "win" if (is_ext and lines > 0.05) else ("open" if (not is_ext and w_m > 1.5) else "door")
            ops.append(dict(a=wl["a"], c=c, p=M(mid, s0), w=round(w_m, 2), k=k))

    fur = [f for r in rooms for f in furnish(r)]
    ent = next((r for r in rooms if re.search(r"entr|dégt|degt", r["n"].lower())), rooms[0])
    bb = [min(r["x"] for r in rooms) - .2, min(r["z"] for r in rooms) - .2, max(r["x"] + r["w"] for r in rooms) + .2, max(r["z"] + r["d"] for r in rooms) + .2]
    apt = dict(id="u" + uuid.uuid4().hex[:6], name="Votre plan · Plan importé", desc=f"{len([r for r in rooms])} pièces détectées",
               rooms=rooms, walls=wl_out, ops=ops, fur=fur, start=[ent["x"] + ent["w"] / 2, ent["z"] + ent["d"] / 2, 0], bb=bb)
    ok, png = cv2.imencode(".png", img)
    return dict(apt=apt, scale_px_per_m=round(scale, 1), ocr=bool(est), preview="data:image/png;base64," + base64.b64encode(png).decode())