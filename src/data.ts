export type Style='minimaliste'|'luxe'|'mediterraneen'
export type Room={id:string;n:string;x:number;z:number;w:number;d:number;out:boolean}
export type Op={a:'h'|'v';c:number;p:number;w:number;k:'door'|'win'|'open'}
export type Fur=[string,number,number,number,number?,number?]
export type Apt={id:string;name:string;desc:string;rooms:Room[];ops:Op[];fur:Fur[];start:[number,number,number];bb:[number,number,number,number]}
const R=(id:string,n:string,x:number,z:number,w:number,d:number,out=false):Room=>({id,n,x,z,w,d,out})
const O=(a:'h'|'v',c:number,p:number,w:number=.9,k:'door'|'win'|'open'='door'):Op=>({a,c,p,w,k})
const H=Math.PI/2,PI=Math.PI
export const APTS:Apt[]=[
{id:'A',name:'Plan A · T3 Horizon',desc:'2 chambres · séjour ouvert · balcon',start:[10.2,4.25,H],bb:[0,-1.8,11,8.5],
rooms:[R('sej','Séjour',0,0,6.5,5),R('cui','Cuisine',6.5,0,4.5,3.5),R('ent','Entrée',6.5,3.5,4.5,1.5),R('ch1','Chambre 1',0,5,4.5,3.5),R('sdb','Salle de bain',4.5,5,2.7,3.5),R('ch2','Chambre 2',7.2,5,3.8,3.5),R('bal','Balcon',0,-1.8,6.5,1.8,true)],
ops:[O('v',11,4.25,1),O('h',0,3,2.4),O('v',6.5,1.95,3.1,'open'),O('h',5,2),O('h',5,6.3),O('h',5,9),O('v',0,1.2,1.6,'win'),O('v',11,1.7,1.6,'win'),O('v',0,7,1.4,'win'),O('v',11,7,1.4,'win'),O('h',8.5,5.85,.6,'win'),O('h',0,5.4,1.5,'win')],
fur:[['tv',.25,3.6,H,1.6,.4],['sofa',3.9,3.6,-H,2.2,1],['rug',2.3,3.6,0,2.6,2.6],['table',2.3,3.6,0,1.1,.6],['lamp',3.9,2.1,0],['dine',5,1.5,0,1.8,.9],['plant',.5,.6,0],['plant',.5,4.8,0],
['cab',8.3,.35,0,3.2,.7],['fri',10.45,.4,0,.7,.7],['isl',8.75,2.3,0,2.4,.9],['shelf',8.5,3.7,0,1.2,.35],['plant',10.5,4.7,0],
['bed',2.3,7.4,PI,1.8,2.1],['night',1.2,8.2,PI],['night',3.4,8.2,PI],['ward',4.2,6.4,-H,1.8,.6],['rug',2.3,7.2,0,2.6,2],
['show',4.95,5.5,0,.9,.9],['van',6.95,6.9,-H,1.2,.5],['toi',5.6,8.2,PI],
['bed',9.6,7.4,PI,1.6,2.1],['night',8.4,8.2,PI],['night',10.8,8.2,PI],['ward',7.5,6.4,H,1.8,.6],['rug',9.6,7.2,0,2.4,2],['plant',10.6,5.6,0],
['pat',2.2,-.9,0,1.2,1.2],['plant',.45,-1.4,0],['plant',6.05,-1.4,0],['sofa',5,-1.3,0,1.8,.8]]},
{id:'B',name:'Plan B · T3 Canopée',desc:'bureau · cuisine fermée · terrasse',start:[1.25,.9,PI],bb:[0,0,11.5,9.5],
rooms:[R('ent','Entrée',0,0,2.5,3),R('bur','Bureau',0,3,2.5,2.5),R('sej','Séjour',2.5,0,4.5,5.5),R('cui','Cuisine',7,0,2.5,5.5),R('ch1','Chambre 1',0,5.5,4.5,4),R('sdb','Salle de bain',4.5,5.5,2,4),R('ch2','Chambre 2',6.5,5.5,3,4),R('ter','Terrasse',9.5,0,2,5.5,true)],
ops:[O('h',0,1.25,1),O('v',2.5,1.2,.9),O('h',3,1.25,.9),O('v',7,2.5,4,'open'),O('h',5.5,3.5),O('h',5.5,5.5),O('h',5.5,7.2),O('v',9.5,1,1.4),
O('h',0,4.75,2.4,'win'),O('h',0,8.25,.9,'win'),O('v',0,4.3,1.2,'win'),O('v',0,7.5,1.4,'win'),O('v',9.5,8.6,1,'win'),O('h',9.5,5.5,.6,'win'),O('h',9.5,2.3,1.8,'win')],
fur:[['ward',.3,1.8,H,1.6,.4],['plant',2.1,2.6,0],['desk',.4,4.3,H,1.4,.65],['shelf',2.3,4.3,-H,1.6,.35],
['tv',2.65,4.2,H,1.6,.4],['sofa',6.2,4.2,-H,2.4,1],['rug',4.5,4.2,0,3,2.2],['table',4.5,4.2,0,1.1,.6],['lamp',6.3,2.6,0],['dine',4.6,1.2,0,1.6,.9],['plant',6.7,.4,0],['plant',2.8,5,0],
['cab',7.85,.35,0,1.7,.7],['cab',9.2,3.9,-H,3,.6],['fri',9.15,1.9,-H,.7,.7],
['bed',2.2,8.4,PI,1.8,2.1],['night',1,9.2,PI],['night',3.4,9.2,PI],['ward',4.2,7,-H,2,.6],['rug',2.2,8.2,0,2.6,2],['plant',.5,6,0],
['show',4.95,9,0,.9,.9],['van',6.2,6.9,-H,1.2,.5],['toi',5.95,9.25,PI],
['bed',8.2,8.4,PI,1.4,2],['night',7.2,9.2,PI],['night',9.2,9.2,PI],['ward',9.2,6.9,-H,1.8,.6],['rug',8.2,8.2,0,2.2,1.8],
['pat',10.6,1.4,0,1.2,1.2],['sofa',11,3.6,-H,1.8,.8],['plant',10.8,.5,0],['plant',10.8,5,0]]}]
export const ST:any={
minimaliste:{n:'Minimaliste',d:'Épuré, lumineux, fonctionnel.',floor:'wood',wall:'#f7f6f2',sofa:'#cfcac2',wood:'#d8b98a',acc:'#8795a6',bed:'#c6cfdb',cab:'#f2f0ec',ct:'#ffffff',rug:'#e6e1d8',metal:.05,pl:1,
 hide:['shelf'],gloss:1,
 tint:{wood:[1.7,1.55,1.3],fabric:[1.25,1.25,1.25],stone:[1.15,1.15,1.15],brass:[.75,.8,.9],metal:[1,1,1],terra:[1.2,1.3,1.3],paint:[1.2,1.2,1.2]}},
luxe:{n:'Luxury',d:'Marbre, matériaux nobles, finitions premium.',floor:'marble',wall:'#e6e1d8',sofa:'#8a7a68',wood:'#3a2a22',acc:'#b98b68',bed:'#655165',cab:'#242b35',ct:'#f6f6f6',rug:'#c9bfae',metal:.85,pl:1,
 hide:['shelf','pat'],gloss:.4,sofaModel:'living_room/sofa_curved',
 tint:{wood:[.55,.45,.4],fabric:[.85,.75,.65],stone:[1.2,1.2,1.25],brass:[1.5,1.25,.7],metal:[.8,.8,.85],terra:[.5,.45,.45],paint:[.3,.33,.4]}},
mediterraneen:{n:'Méditerranéen',d:'Terre cuite, bois, textures naturelles.',floor:'terra',wall:'#f1e6d4',sofa:'#e9dcc4',wood:'#9a6a3f',acc:'#bd694b',bed:'#d98a54',cab:'#e0c9a6',ct:'#d8b890',rug:'#d9a56e',metal:0,pl:3,
 hide:[],gloss:1.2,
 tint:{wood:[1,.8,.6],fabric:[1.2,1.1,.9],stone:[1.1,.95,.8],brass:[1,.9,.7],metal:[.6,.5,.45],terra:[1.6,1.1,.9],paint:[1.15,1,.8]}}}
export const TM:any={
matin:{n:'Matin',sky:'#eae8e2',sun:'#ffe2b8',si:1.7,pos:[-12,8,10],amb:.6,int:0,gr:'#e2dfd7'},
midi:{n:'Midi',sky:'#f7f6f2',sun:'#ffffff',si:2.8,pos:[3,18,5],amb:.8,int:0,gr:'#eae8e2'},
dore:{n:'Heure dorée',sky:'#efd9c3',sun:'#ff9440',si:2.4,pos:[16,4.5,-6],amb:.45,int:.35,gr:'#d8c7b0'},
nuit:{n:'Nuit',sky:'#242b35',sun:'#6f86ff',si:.4,pos:[-8,14,-8],amb:.13,int:1,gr:'#1b2028'}}
export const fmt=(n:number)=>n.toFixed(1).replace('.',',')+' m²'
export const center=(a:Apt)=>{const[x0,z0,x1,z1]=a.bb;return{cx:(x0+x1)/2,cz:(z0+z1)/2,R:Math.hypot(x1-x0,z1-z0)*1.25}}
export const sph=(c:any,az:number,el:number,R:number):[number,number,number]=>[c.cx+R*Math.cos(el)*Math.sin(az),.6+R*Math.sin(el),c.cz+R*Math.cos(el)*Math.cos(az)]
export const T=.14
export function walls(a:Apt){
 const lines=new Map<string,any>()
 const add=(k:'h'|'v',c:number,s:number,e:number,out:boolean)=>{const key=k+c;let l=lines.get(key);if(!l)lines.set(key,l={k,c,iv:[]});l.iv.push([s,e,out])}
 for(const r of a.rooms){add('h',r.z,r.x,r.x+r.w,r.out);add('h',r.z+r.d,r.x,r.x+r.w,r.out);add('v',r.x,r.z,r.z+r.d,r.out);add('v',r.x+r.w,r.z,r.z+r.d,r.out)}
 const segs:any[]=[]
 for(const l of lines.values()){const pts=[...new Set<number>(l.iv.flatMap((i:any)=>[i[0],i[1]]))].sort((p,q)=>p-q)
  for(let i=0;i<pts.length-1;i++){const s=pts[i],e=pts[i+1];const cov=l.iv.filter((v:any)=>v[0]<=s+1e-6&&v[1]>=e-1e-6);if(cov.length)segs.push({a:l.k,c:l.c,s,e,h:cov.some((v:any)=>!v[2])?2.6:1.05})}}
 const boxes:number[][]=[]
 const out=segs.map((g,id)=>{
  const ops=a.ops.filter(o=>o.a===g.a&&Math.abs(o.c-g.c)<1e-6).map(o=>({lo:Math.max(g.s,o.p-o.w/2),hi:Math.min(g.e,o.p+o.w/2),o})).filter(q=>q.hi-q.lo>1e-3).sort((p,q)=>p.lo-q.lo)
  const parts:number[][]=[],glass:number[][]=[],leaves:any[]=[];let cur=g.s
  for(const q of ops){if(q.lo>cur)parts.push([cur,q.lo,0,g.h]);const k=q.o.k,top=Math.min(2.1,g.h)
   if(k!=='open'){if(k==='win'){parts.push([q.lo,q.hi,0,.9]);glass.push([q.lo,q.hi,.9,2.1])}else if(q.o.w>2)glass.push([q.lo,q.hi,0,top]);else if(Math.abs(q.lo-(q.o.p-q.o.w/2))<1e-6)leaves.push({p:q.o.p-q.o.w/2,w:q.o.w});if(top<g.h)parts.push([q.lo,q.hi,top,g.h])}
   cur=q.hi}
  if(cur<g.e)parts.push([cur,g.e,0,g.h])
  for(const p of parts)if(p[2]<.5&&p[3]>.8)boxes.push(g.a==='h'?[p[0],g.c-T/2,p[1],g.c+T/2]:[g.c-T/2,p[0],g.c+T/2,p[1]])
  return{id,a:g.a,c:g.c,h:g.h,parts,glass,leaves}})
 return{segs:out,boxes}}
export function planSvg(a:Apt){
 const S=60,[x0,z0,x1,z1]=a.bb,W=(x1-x0+2)*S,Hh=(z1-z0+2)*S,X=(x:number)=>(x-x0+1)*S,Z=(z:number)=>(z-z0+1)*S
 let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" font-family="Helvetica,Arial" fill="none"><rect width="${W}" height="${Hh}" fill="#fbfaf7"/>`
 for(const r of a.rooms)s+=`<rect x="${X(r.x)}" y="${Z(r.z)}" width="${r.w*S}" height="${r.d*S}" stroke="#1b2140" stroke-width="${r.out?3:7}" ${r.out?'stroke-dasharray="10 6"':''}/>`
 for(const o of a.ops){const l=o.w*S/2,c=o.a==='h'?[X(o.p),Z(o.c)]:[X(o.c),Z(o.p)];s+=o.a==='h'?`<line x1="${c[0]-l}" x2="${c[0]+l}" y1="${c[1]}" y2="${c[1]}" stroke="${o.k==='win'?'#6b9bff':'#fbfaf7'}" stroke-width="${o.k==='win'?4:9}"/>`:`<line y1="${c[1]-l}" y2="${c[1]+l}" x1="${c[0]}" x2="${c[0]}" stroke="${o.k==='win'?'#6b9bff':'#fbfaf7'}" stroke-width="${o.k==='win'?4:9}"/>`}
 for(const r of a.rooms)s+=`<text x="${X(r.x+r.w/2)}" y="${Z(r.z+r.d/2)}" text-anchor="middle" font-size="15" fill="#1b2140">${r.n}</text><text x="${X(r.x+r.w/2)}" y="${Z(r.z+r.d/2)+18}" text-anchor="middle" font-size="12" fill="#6a6f8a">${fmt(r.w*r.d)}</text>`
 return'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s+'</svg>')}