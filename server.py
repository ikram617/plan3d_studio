"""Plan3D backend - 100 % free (no API key). OpenCV = geometry, Tesseract OCR = names/areas, heuristics = fallback.
Setup:  pip install fastapi uvicorn python-multipart opencv-python numpy pytesseract pymupdf
        + install Tesseract (free) with French data, see README below.   Run: uvicorn server:app --port 8000
Tesseract: Windows -> https://github.com/UB-Mannheim/tesseract/wiki (tick "French" in the installer)
           macOS -> brew install tesseract tesseract-lang | Linux -> apt install tesseract-ocr tesseract-ocr-fra
           If it is not on PATH, set TESSERACT_CMD="C:\\Program Files\\Tesseract-OCR\\tesseract.exe"
Works without Tesseract too (rooms are then named from their size)."""
import base64, difflib, math, os, re, unicodedata, uuid
import cv2, numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import cv_experiment as cv
from cv_experiment import furnish, load, wall_mask, extract_walls, seg_rooms

if os.getenv("TESSERACT_CMD") and cv.pytesseract:
    cv.pytesseract.pytesseract.tesseract_cmd = os.environ["TESSERACT_CMD"]

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

KEYS = {"sejour": "Séjour", "salon": "Séjour", "living": "Séjour", "cuisine": "Cuisine", "kitchen": "Cuisine", "chambre": "Chambre", "ch": "Chambre",
        "salle": "Salle de bain", "bain": "Salle de bain", "sdb": "Salle de bain", "douche": "Salle de bain", "wc": "WC", "toilette": "WC", "toilettes": "WC",
        "entree": "Entrée", "hall": "Entrée", "bureau": "Bureau", "couloir": "Couloir", "degagement": "Couloir", "dgt": "Couloir",
        "balcon": "Balcon", "terrasse": "Terrasse", "loggia": "Balcon", "buanderie": "Buanderie", "cellier": "Cellier", "dressing": "Dressing"}


def norm(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def region_at(lab, x, y, r=14):
    """label under (x, y); if the word sits on a wall/edge pixel, take the dominant region in a small window."""
    H, W = lab.shape; x, y = int(x), int(y)
    if not (0 <= y < H and 0 <= x < W): return 0
    if lab[y, x]: return int(lab[y, x])
    win = lab[max(y - r, 0):y + r + 1, max(x - r, 0):x + r + 1]
    win = win[win > 0]
    return int(np.bincount(win).argmax()) if win.size else 0


def match_name(toks):
    """tokens (normalised) -> canonical room name or None. Tries each token (fuzzy), then the joined text (merged words)."""
    for t in toks:
        if len(t) < 2: continue
        hit = difflib.get_close_matches(t, KEYS, n=1, cutoff=.72 if len(t) > 3 else .99)
        if hit: return KEYS[hit[0]]
    joined = "".join(toks)
    for k in sorted(KEYS, key=len, reverse=True):
        if len(k) >= 4 and k in joined: return KEYS[k]
    return None


def crop_ocr(img, lab, i):
    """OCR only the pixels of ONE region (everything else whitened, 2x upscaled): far more reliable than one pass on the whole plan."""
    ys, xs = np.where(lab == i)
    if xs.size == 0: return []
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    sub = img[y0:y1, x0:x1].copy()
    keepm = cv2.dilate((lab[y0:y1, x0:x1] == i).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    sub[~keepm] = 255
    sub = cv2.copyMakeBorder(cv2.resize(sub, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC), 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    out = []
    for lang in ("fra", None):
        for psm in (6, 11):
            try:
                kw = dict(output_type=cv.pytesseract.Output.DICT, config=f"--psm {psm}")
                if lang: kw["lang"] = lang
                d = cv.pytesseract.image_to_data(sub, **kw)
            except Exception: continue
            out += [dict(t=d["text"][k].strip(), x=d["left"][k], y=d["top"][k]) for k in range(len(d["text"])) if d["text"][k].strip() and float(d["conf"][k]) > 20]
        if out: break
    return [w["t"] for w in sorted(out, key=lambda w: (round(w["y"] / 40), w["x"]))]


def names_from_ocr(img, lab, keep):
    """-> {region: (name, printed_area_m2|None)}. Pass 1: words of the whole plan; pass 2: per-region crop OCR for rooms still unnamed."""
    if not cv.pytesseract: return {}
    try: words = cv.ocr(img)
    except Exception as e:
        print("OCR unavailable:", repr(e)); words = []
    bag = {i: [] for i in keep}
    for w in words:
        r = region_at(lab, w["x"], w["y"])
        if r in bag: bag[r].append(w["t"])
    info = {}
    area_re = re.compile(r"\d{1,3}[,.]\d{1,2}")
    for i in keep:
        raw = bag[i]
        name = match_name([norm(t) for t in raw])
        if not name:                                            # label missed / garbled -> OCR this room alone
            try: extra = crop_ocr(img, lab, i)
            except Exception as e: print("crop OCR failed:", repr(e)); extra = []
            raw = raw + extra
            name = match_name([norm(t) for t in extra])
        toks = [norm(t) for t in raw]
        area = next((float(t.replace(",", ".")) for t in raw if area_re.fullmatch(t)), None)
        if name == "Chambre":
            num = next((t for t in toks if re.fullmatch(r"[1-9]", t)), None)
            if num: name += " " + num
        if name or area: info[i] = (name, area)
    return info


def guess_names(lab, keep, info, ppm):
    """Rooms OCR could not name: guess from size. Never reuse a unique room (bath / WC / kitchen / living) and never leave a named
    neighbour's name on two rooms; small leftovers become Entrée instead of a second bathroom."""
    area = {i: float((lab == i).sum()) / ppm ** 2 for i in keep}
    used = {v[0] for v in info.values() if v[0]}
    for i in sorted(keep, key=lambda i: -area[i]):
        if info.get(i, (None,))[0]: continue
        a = area[i]
        if a < 3 and "WC" not in used: nm = "WC"
        elif a < 9 and "Salle de bain" not in used: nm = "Salle de bain"
        elif a < 9 and "Entrée" not in used: nm = "Entrée"
        elif a >= 15 and "Séjour" not in used: nm = "Séjour"
        elif a < 14 and "Cuisine" not in used and "Séjour" in used: nm = "Cuisine"
        else: nm = "Chambre"
        used.add(nm); info[i] = (nm, info.get(i, (None, None))[1])
    return info


def split_merged(lab, keep, ppm):
    """A region that has several wide cores joined only by a narrow neck (a door) is really several rooms -> watershed split."""
    r = max(int(0.45 * ppm), 3); nxt = int(lab.max()) + 1; out = []
    for i in keep:
        mask = (lab == i).astype(np.uint8)
        dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
        n, cl, st, _ = cv2.connectedComponentsWithStats((dist > r).astype(np.uint8))
        cores = [c for c in range(1, n) if st[c, 4] > (1.5 * ppm ** 2) * 0.25]
        if len(cores) < 2: out.append(i); continue
        mk = np.zeros(mask.shape, np.int32)
        for k, c in enumerate(cores): mk[cl == c] = k + 1
        mk[mask == 0] = len(cores) + 1
        d8 = cv2.normalize(dist, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
        cv2.watershed(cv2.cvtColor(255 - d8, cv2.COLOR_GRAY2BGR), mk)
        for k in range(len(cores)):
            sel = (mk == k + 1) & (mask > 0)
            if sel.sum() > 0.5 * ppm ** 2: lab[sel] = nxt; out.append(nxt); nxt += 1
    return out


def cluster(vals, tol):
    vals = sorted(vals); groups = []
    for v in vals:
        if groups and v - groups[-1][-1] <= tol: groups[-1].append(v)
        else: groups.append([v])
    return [sum(g) / len(g) for g in groups]


def decompose(lab, keep, xs, zs):
    """grid of wall lines -> cells -> one label per cell -> merged exact rectangles (label, i0, i1, j0, j1)."""
    allowed = np.zeros(int(lab.max()) + 1, bool); allowed[keep] = True
    cell = [[None] * (len(xs) - 1) for _ in range(len(zs) - 1)]
    for j in range(len(zs) - 1):
        for i in range(len(xs) - 1):
            sub = lab[int(zs[j]):int(zs[j + 1]), int(xs[i]):int(xs[i + 1])]
            if sub.size == 0: continue
            cnt = np.bincount(sub.ravel(), minlength=len(allowed)) * allowed
            b = int(cnt.argmax())
            if cnt[b] > 0.35 * sub.size: cell[j][i] = b
    rects, open_ = [], {}
    for j in range(len(zs) - 1):
        runs, i = [], 0
        while i < len(xs) - 1:
            l = cell[j][i]
            if l is None: i += 1; continue
            k = i
            while k + 1 < len(xs) - 1 and cell[j][k + 1] == l: k += 1
            runs.append((l, i, k)); i = k + 1
        new = {}
        for r in runs:
            new[r] = open_.pop(r) if r in open_ else j
        for r, j0 in open_.items(): rects.append((*r, j0, j - 1))
        open_ = new
    for r, j0 in open_.items(): rects.append((*r, j0, len(zs) - 2))
    return rects


def analyze_image(img, ppm_override=0):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    H_, W_ = gray.shape
    m, t = wall_mask(gray)
    walls = extract_walls(m, W_)
    lab, keep, ext = seg_rooms(m, walls, t, gray.shape)
    if not keep or not walls:
        raise HTTPException(422, "Aucun mur détecté. Essayez un plan plus net (murs épais, fond clair).")

    ppm0 = float(np.percentile([wl["th"] for wl in walls], 75)) / 0.2          # rough px/m from wall thickness (~20 cm)
    keep = split_merged(lab, keep, ppm0)
    info = names_from_ocr(img, lab, keep)
    est = [math.sqrt(float((lab == i).sum()) / a) for i, (_, a) in info.items() if a]
    scale = ppm_override or (float(np.median(est)) if est else ppm0)
    source = "ocr" if any(v[0] for v in info.values()) else "guess"
    info = guess_names(lab, keep, info, scale)
    print(f"names: {source} | scale: {round(scale, 1)} px/m ({'printed areas' if est else 'wall thickness'})")

    ys, xs_ = np.where(m > 0)
    x0, z0 = float(xs_.min()), float(ys.min())
    snap = lambda v: round(float(v) * 20) / 20
    X = lambda px: snap((px - x0) / scale)
    Z = lambda px: snap((px - z0) / scale)

    tol = W_ * 0.012
    gx = cluster([wl["c"] for wl in walls if wl["a"] == "v"] + [wl[k] for wl in walls if wl["a"] == "h" for k in ("s", "e")], tol)
    gz = cluster([wl["c"] for wl in walls if wl["a"] == "h"] + [wl[k] for wl in walls if wl["a"] == "v" for k in ("s", "e")], tol)
    gx = [min(max(v, 0), W_ - 1) for v in gx]; gz = [min(max(v, 0), H_ - 1) for v in gz]
    rects = decompose(lab, keep, gx, gz)

    rooms = []
    for l, i0, i1, j0, j1 in rects:
        rx, rz = X(gx[i0]), Z(gz[j0])
        w, d = round(X(gx[i1 + 1]) - rx, 3), round(Z(gz[j1 + 1]) - rz, 3)
        if w < 0.6 or d < 0.6 or w * d < 1: continue
        nm = info[l][0]
        rooms.append(dict(id=f"r{len(rooms)}", n=nm, x=rx, z=rz, w=w, d=d, out=bool(re.search(r"balcon|terrasse|loggia", nm, re.I))))
    if not rooms:
        raise HTTPException(422, "Aucune pièce exploitable détectée.")

    edges = {"h": sorted({r["z"] for r in rooms} | {round(r["z"] + r["d"], 3) for r in rooms}),
             "v": sorted({r["x"] for r in rooms} | {round(r["x"] + r["w"], 3) for r in rooms})}
    ops = []
    for wl in walls:
        for lo, hi in wl["gaps"]:
            ci, th = int(wl["c"]), max(int(wl["th"]), 3); w_m = (hi - lo) / scale
            if w_m < 0.5: continue
            band = gray[ci - th // 2:ci + th // 2, int(lo):int(hi)] if wl["a"] == "h" else gray[int(lo):int(hi), ci - th // 2:ci + th // 2]
            lines = float((band < 110).mean()) if band.size else 0
            mid = (lo + hi) / 2; o = th * 1.2
            probe = [(mid, ci - o), (mid, ci + o)] if wl["a"] == "h" else [(ci - o, mid), (ci + o, mid)]
            is_ext = any(ext[min(int(py), H_ - 1), min(int(px), W_ - 1)] for px, py in probe)
            k = "win" if (is_ext and lines > 0.05) else ("open" if (not is_ext and w_m > 1.5) else "door")
            c = (Z(wl["c"]) if wl["a"] == "h" else X(wl["c"]))
            c = min(edges[wl["a"]], key=lambda e: abs(e - c))
            p = X(mid) if wl["a"] == "h" else Z(mid)
            ops.append(dict(a=wl["a"], c=c, p=p, w=round(w_m, 2), k=k))

    fur, done = [], set()                     # furnish a named room once (L-shaped = several rectangles -> largest one)
    for r in sorted(rooms, key=lambda r: -r["w"] * r["d"]):
        if r["out"] or r["n"] in done: continue
        done.add(r["n"]); fur += furnish(r)
    ent = next((r for r in rooms if re.search(r"entr|dégt|degt", r["n"].lower())), rooms[0])
    bb = [min(r["x"] for r in rooms), min(r["z"] for r in rooms), max(r["x"] + r["w"] for r in rooms), max(r["z"] + r["d"] for r in rooms)]
    apt = dict(id="u" + uuid.uuid4().hex[:6], name="Votre plan · Plan importé", desc=f"{len(set(r['n'] for r in rooms))} pièces détectées",
               rooms=rooms, ops=ops, fur=fur, start=[ent["x"] + ent["w"] / 2, ent["z"] + ent["d"] / 2, 0], bb=bb)
    print("rooms:", [(r["n"], r["w"], r["d"]) for r in rooms], "| furniture:", len(fur))
    ok, png = cv2.imencode(".png", img)
    return dict(apt=apt, scale_px_per_m=round(scale, 1), names_source=source, preview="data:image/png;base64," + base64.b64encode(png).decode())


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...), ppm: float = 0):
    return analyze_image(load(await file.read(), file.filename or ""), ppm)