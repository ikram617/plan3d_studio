import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {OrbitControls,PointerLockControls,Html,useTexture,useGLTF} from '@react-three/drei'
import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {Suspense,createContext,useContext,useEffect,useMemo,useRef} from 'react'
import {ST,TM,walls,center,sph,fmt,T} from './data'

const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v)),sm=(t:number)=>t*t*(3-2*t),seg=(t:number,a:number,b:number)=>sm(clamp((t-a)/(b-a))),lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const L={int:0}
const VIOLET=new THREE.Color('#647D96')
const StyleCtx=createContext<any>(ST.minimaliste)

const B=({s,p=[0,0,0],c,m=0,r=.7,o=1}:any)=><mesh position={[p[0],p[1]+s[1]/2,p[2]]} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={c} metalness={m} roughness={r} transparent={o<1} opacity={o} depthWrite={o>=1}/></mesh>
function Lamp({p=[0,0,0],y=1.5,r=.13,pole=true,i=8}:any){
 const l=useRef<any>(),mt=useRef<any>()
 useFrame(()=>{l.current.intensity=L.int*i;mt.current.emissiveIntensity=.1+L.int*2.2})
 return<group position={p}>{pole&&<B s={[.03,y,.03]} c="#333" m={.8}/>}
 <mesh position={[0,y,0]}><cylinderGeometry args={[r*.7,r,r*1.6,16]}/><meshStandardMaterial ref={mt} color="#fff3d6" emissive="#ffd9a0"/></mesh>
 <pointLight ref={l} position={[0,y-.1,0]} color="#ffd9a0" intensity={0} distance={6} decay={1.4}/></group>}

// natural footprint [width, depth] of each model, used to fit it to the w×d in data.ts
const SZ:any={
 'living_room/sofa_three_seat':[2.38,.98],'living_room/sofa_curved':[2.76,1.18],'living_room/coffee_table':[1.3,.72],'living_room/tv_console':[1.9,.48],
 'living_room/bookshelf_modern':[1.2,.34],'living_room/armchair_luxury':[.88,.88],'living_room/side_table':[.5,.5],
 'bedroom/bed_queen':[1.78,2.24],'bedroom/wardrobe':[1.84,.66],'bedroom/nightstand':[.56,.48],
 'kitchen/kitchen_cabinets':[2.42,.64],'kitchen/kitchen_island':[2,.94],'kitchen/refrigerator':[.92,.78],
 'kitchen/dining_table':[2,1],'bathroom/shower_enclosure':[1,1.04],'bathroom/vanity_cabinet':[1.24,.54],
 'office/office_desk':[1.6,.76]}
const MODELS=['living_room/sofa_three_seat','living_room/sofa_curved','living_room/coffee_table','living_room/tv_console','living_room/floor_lamp','living_room/bookshelf_modern','living_room/armchair_luxury','living_room/side_table','living_room/decor_plant','bedroom/bed_queen','bedroom/wardrobe','bedroom/nightstand','bedroom/bedside_lamp','kitchen/kitchen_cabinets','kitchen/kitchen_island','kitchen/refrigerator','kitchen/dining_table','kitchen/dining_chair','kitchen/bar_stool','bathroom/shower_enclosure','bathroom/vanity_cabinet','bathroom/washbasin','bathroom/bathroom_mirror','bathroom/toilet','office/office_desk','office/office_chair']
MODELS.forEach(m=>useGLTF.preload(`/models/${m}.glb`))

// material-name → style tint group (glass, mirror, chrome, steel, bulbs, leaves, books… are left untouched)
const KIND=(n:string)=>/terracotta/.test(n)?'terra':/oak|walnut|wood/.test(n)?'wood':/linen|boucle|velvet|fabric|leather|thread/.test(n)?'fabric':/marble|travertine|stone|concrete/.test(n)?'stone':/brass/.test(n)?'brass':/metal_black/.test(n)?'metal':/paint/.test(n)?'paint':''

function G({n,p=[0,0,0],ry=0,w,d,s=1}:any){
 const P=useContext(StyleCtx),gl=useThree(s=>s.gl),{scene}=useGLTF(`/models/${n}.glb`)
 const o=useMemo(()=>{const c=scene.clone(true);c.traverse((m:any)=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.material=m.material.clone();const u=m.material.userData;u.c0=m.material.color.clone();u.r0=m.material.roughness
  for(const k in m.material){const v=m.material[k];if(v&&v.isTexture)(gl as any).initTexture?.(v)}}});return c},[scene])
 useEffect(()=>{o.traverse((m:any)=>{if(!m.isMesh)return;const mt=m.material,u=mt.userData,k=KIND(mt.name),t=k&&P.tint?.[k]
  mt.color.copy(u.c0)
  if(k==='fabric'&&n==='bedroom/bed_queen')mt.color.set(P.bed)
  else if(k==='fabric')mt.color.set(P.acc)
  else if(t)mt.color.multiply(new THREE.Color().setRGB(t[0],t[1],t[2]))
  mt.roughness=k==='stone'?Math.min(1,u.r0*(P.gloss??1)):u.r0})},[o,P])
 const z=SZ[n],sx=w&&z?w/z[0]:s,sz=d&&z?d/z[1]:s
 return<primitive object={o} position={p} rotation={[0,ry,0]} scale={[sx,s,sz]}/>}
function LampLight({y=1.5,i=8}:any){
 const l=useRef<any>()
 useFrame(()=>{l.current.intensity=L.int*i})
 return<pointLight ref={l} position={[0,y,0]} color="#ffd9a0" intensity={0} distance={6} decay={1.4}/>}

function Item({t,w,d,P}:any){
 const lux=P.floor==='marble'
 switch(t){
 case'sofa':return<G n={P.sofaModel||'living_room/sofa_three_seat'} w={w} d={d}/>
 case'table':return<G n="living_room/coffee_table" w={w} d={d}/>
 case'tv':return<><G n="living_room/tv_console" w={w} d={d}/><B s={[w*.9,.55,.05]} p={[0,.6,0]} c="#0b0d14" m={.4} r={.2}/></>
 case'rug':return<B s={[w,.02,d]} c={P.rug} r={1}/>
 case'lamp':return<><G n="living_room/floor_lamp"/><LampLight y={1.5} i={8}/></>
 case'bed':return<G n="bedroom/bed_queen" w={w} d={d}/>
 case'night':return<><G n="bedroom/nightstand"/><G n="bedroom/bedside_lamp" p={[0,.55,0]} s={.6}/><LampLight y={.8} i={3}/></>
 case'ward':return<G n="bedroom/wardrobe" w={w} d={d}/>
 case'fri':return<G n="kitchen/refrigerator" w={w} d={d}/>
 case'cab':return<G n="kitchen/kitchen_cabinets" w={w} d={d}/>
 case'isl':return<><G n="kitchen/kitchen_island" w={w} d={d}/>{[-.6,0,.6].map(x=><G key={x} n="kitchen/bar_stool" p={[x,0,d/2+.4]} ry={Math.PI}/>)}</>
 case'show':return<G n="bathroom/shower_enclosure" w={w} d={d}/>
 case'van':return<><G n="bathroom/vanity_cabinet" w={w} d={d}/><G n="bathroom/washbasin" p={[0,.83,.02]}/><G n="bathroom/bathroom_mirror" p={[0,1.1,-d/2+.03]} s={1.3}/></>
 case'toi':return<G n="bathroom/toilet"/>
 case'plant':return<G n="living_room/decor_plant" s={.85+P.pl*.1}/>
 case'dine':return<><G n="kitchen/dining_table" w={w} d={d}/>{[-1,1].flatMap(sx=>[-1,1].map(sg=><G key={sx+'_'+sg} n="kitchen/dining_chair" p={[sx*w/4,0,sg*(d/2+.2)]} ry={sg>0?Math.PI:0}/>))}{lux&&<Lamp p={[0,1.5,0]} y={.6} r={.3} pole={false} i={10}/>}</>
 case'desk':return<><G n="office/office_desk" w={w} d={d}/><G n="office/office_chair" p={[0,0,d/2+.35]} ry={Math.PI}/></>
 case'shelf':return<G n="living_room/bookshelf_modern" w={w} d={d}/>
 case'pat':return<><G n="living_room/side_table" s={1.1}/>{[-1,1].map(sg=><G key={sg} n="living_room/armchair_luxury" p={[0,0,sg*.75]} ry={sg>0?Math.PI:0} s={.7}/>)}</>
 }
 return null}
function Furn({f,i,P,prog,on}:any){
 const g=useRef<any>(),shown=on&&!(P.hide||[]).includes(f[0])
 useFrame((_,dt)=>{const t=prog.current,a=.62+(i%20)*.013,want=seg(t,a,a+.1)*(shown?1:0);const s=t<1?want:lerp(g.current.scale.x,want,1-Math.exp(-8*dt));g.current.scale.setScalar(Math.max(s,.0001));g.current.visible=s>.01})
 return<group ref={g} position={[f[1],0,f[2]]} rotation={[0,f[3],0]}><Item t={f[0]} w={f[4]} d={f[5]} P={P}/></group>}
function Wall({g,P,prog,c,auto}:any){
 const {camera}=useThree()
 const gr=useRef<any>(),mt={current:useMemo(()=>new THREE.MeshStandardMaterial({roughness:.9}),[])},gl={current:useMemo(()=>new THREE.MeshStandardMaterial({color:'#bcd9ff',transparent:true,opacity:0,depthWrite:false,roughness:.05,metalness:.2}),[])}
 useFrame((_,dt)=>{const t=prog.current,rise=seg(t,.14+(g.id%7)*.012,.5)
  const cam=g.a==='h'?camera.position.z:camera.position.x,cen=g.a==='h'?c.cz:c.cx
  const k=auto&&Math.abs(cam-cen)>1.5&&(cam-g.c)*(cen-g.c)<0?.16:1
  const want=t<.03?0:Math.max(.012,rise)*k
  const s=t<1?want:lerp(gr.current.scale.y,want,1-Math.exp(-6*dt));gr.current.scale.y=Math.max(s,.0001);gr.current.visible=s>.006
  const q=seg(t,.35,.6);mt.current.color.lerpColors(VIOLET,new THREE.Color(P.wall),q);mt.current.emissive.copy(VIOLET);mt.current.emissiveIntensity=(1-q)*.7
  gl.current.opacity=.28*seg(t,.48,.6)})
 const bx=(q:number[],th=T)=>({pos:(g.a==='h'?[(q[0]+q[1])/2,(q[2]+q[3])/2,g.c]:[g.c,(q[2]+q[3])/2,(q[0]+q[1])/2]) as any,size:(g.a==='h'?[q[1]-q[0],q[3]-q[2],th]:[th,q[3]-q[2],q[1]-q[0]]) as any})
 return<group ref={gr}>
 {g.parts.map((q:number[],i:number)=>{const b=bx(q,g.h<2?.1:T);return<mesh key={i} position={b.pos} castShadow receiveShadow><boxGeometry args={b.size}/><primitive object={mt.current} attach="material"/></mesh>})}
 {g.glass.map((q:number[],i:number)=>{const b=bx(q,.03);return<mesh key={'g'+i} position={b.pos}><boxGeometry args={b.size}/><primitive object={gl.current} attach="material"/></mesh>})}
 {g.leaves.map((l:any,i:number)=><group key={'l'+i} position={g.a==='h'?[l.p,0,g.c]:[g.c,0,l.p]} rotation={[0,g.a==='h'?-1.25:-Math.PI/2+1.25,0]}><B s={[l.w-.03,2.05,.04]} p={[(l.w-.03)/2,0,0]} c={P.wood}/></group>)}
 </group>}
function Floor({r,P,prog}:any){
 const mt=useRef<any>()
 const tex=useMemo(()=>{const k=r.out?'deck':P.floor,c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d')!
  if(k==='wood'){x.fillStyle='#d9c3a0';x.fillRect(0,0,256,256);for(let i=0;i<4;i++){x.fillStyle=`hsl(34,${35+i*4}%,${70-i*3}%)`;x.fillRect(0,i*64,256,62);x.fillStyle='#9a7b52';x.fillRect(0,i*64+62,256,2);x.fillRect((i*83)%256,i*64,2,62)}}
  else if(k==='marble'){x.fillStyle='#ecebe8';x.fillRect(0,0,256,256);x.strokeStyle='rgba(120,125,140,.35)';for(let i=0;i<14;i++){x.beginPath();x.moveTo(Math.random()*256,Math.random()*256);x.bezierCurveTo(Math.random()*256,Math.random()*256,Math.random()*256,Math.random()*256,Math.random()*256,Math.random()*256);x.lineWidth=Math.random()*1.5+.3;x.stroke()}x.fillStyle='#b8b4a8';x.fillRect(0,0,256,3);x.fillRect(0,0,3,256);x.fillRect(0,128,256,2);x.fillRect(128,0,2,256)}
  else if(k==='terra'){for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=`hsl(${16+Math.random()*6},${50+Math.random()*10}%,${46+Math.random()*8}%)`;x.fillRect(i*64,j*64,64,64)}x.fillStyle='#e8d8c4';for(let i=0;i<4;i++){x.fillRect(i*64,0,2,256);x.fillRect(0,i*64,256,2)}}
  else{x.fillStyle='#8a6f55';x.fillRect(0,0,256,256);for(let i=0;i<5;i++){x.fillStyle=`hsl(28,25%,${36+i*2}%)`;x.fillRect(i*51,0,49,256)}}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(r.w/2,r.d/2);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t},[P.floor,r.id,r.out])
 useFrame(()=>{const o=seg(prog.current,.5,.68);mt.current.opacity=o;mt.current.transparent=o<1;mt.current.depthWrite=o>=1})
 return<mesh rotation={[-Math.PI/2,0,0]} position={[r.x+r.w/2,.02,r.z+r.d/2]} receiveShadow><planeGeometry args={[r.w,r.d]}/><meshStandardMaterial ref={mt} map={tex} roughness={P.floor==='marble'?.15:.75} metalness={P.floor==='marble'?.1:0}/></mesh>}
function Sheet({url,apt,prog}:any){
 const tx:any=useTexture(url),m=useRef<any>(),[x0,z0,x1,z1]=apt.bb
 useFrame(()=>{const o=1-seg(prog.current,.2,.5);m.current.opacity=o*.95;m.current.visible=o>.01})
 return<mesh ref={undefined} rotation={[-Math.PI/2,0,0]} position={[(x0+x1)/2,.004,(z0+z1)/2]}><planeGeometry args={[x1-x0+2,z1-z0+2]}/><meshBasicMaterial ref={m} map={tx} transparent toneMapped={false}/></mesh>}
function Light({time,c}:any){
 const {scene}=useThree(),dl=useRef<any>(),am=useRef<any>(),gr=useRef<any>()
 const col=useMemo(()=>({sky:new THREE.Color(TM.matin.sky),sun:new THREE.Color(),g:new THREE.Color(TM.matin.gr),t:new THREE.Color()}),[])
 useFrame((_,dt)=>{const Tm=TM[time],k=1-Math.exp(-2.4*dt)
  col.sky.lerp(col.t.set(Tm.sky),k);scene.background=col.sky;col.g.lerp(col.t.set(Tm.gr),k);gr.current.color.copy(col.g)
  if(scene.fog)(scene.fog as THREE.Fog).color.copy(col.sky)
  dl.current.color.lerp(col.t.set(Tm.sun),k);dl.current.intensity=lerp(dl.current.intensity,Tm.si,k);am.current.intensity=lerp(am.current.intensity,Tm.amb,k)
  dl.current.position.lerp(new THREE.Vector3(c.cx+Tm.pos[0],Tm.pos[1],c.cz+Tm.pos[2]),k);dl.current.target.position.set(c.cx,0,c.cz);dl.current.target.updateMatrixWorld()
  L.int=lerp(L.int,Tm.int,k)})
 return<><ambientLight ref={am} intensity={.6}/><directionalLight ref={dl} castShadow intensity={1.7} position={[c.cx-12,8,c.cz+10]} shadow-mapSize={[2048,2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-bias={-.0004}/>
 <mesh rotation={[-Math.PI/2,0,0]} position={[c.cx,-.02,c.cz]} receiveShadow><planeGeometry args={[600,600]}/><meshStandardMaterial ref={gr} color="#e6e4df" roughness={1}/></mesh></>}
function RoomLight({r,prog}:any){
 const l=useRef<any>()
 useFrame(()=>{l.current.intensity=L.int*12*seg(prog.current,.8,1)})
 return<pointLight ref={l} position={[r.x+r.w/2,2.3,r.z+r.d/2]} color="#ffd6a0" intensity={0} distance={9} decay={1.3}/>}

let _city:any
const makeCity=()=>{
 if(_city)return _city
 let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return (sd-1)/2147483646}
 const col=(b0:THREE.BufferGeometry,hex:string)=>{const b=b0.index?b0.toNonIndexed():b0,k=new THREE.Color(hex),n=b.attributes.position.count,a=new Float32Array(n*3)
  for(let i=0;i<n;i++){a[i*3]=k.r;a[i*3+1]=k.g;a[i*3+2]=k.b}b.setAttribute('color',new THREE.BufferAttribute(a,3));return b}
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,hex:string)=>{const b=new THREE.BoxGeometry(w,h,d);b.translate(x,y+h/2,z);return col(b,hex)}
 const bld=(x:number,z:number,w:number,d:number,h:number,hex:string,y0=.05)=>{
  const b=new THREE.BoxGeometry(w,h,d),uv=b.attributes.uv,sc=[[d,h],[d,h],null,null,[w,h],[w,h]] as any
  for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v,s=sc[f];if(s)uv.setXY(i,uv.getX(i)*s[0]/12,uv.getY(i)*s[1]/12);else uv.setXY(i,.01,.01)}
  b.translate(x,y0+h/2,z);return col(b,hex)}
 const tree=(x:number,z:number,s:number,y0:number)=>{
  const t=new THREE.CylinderGeometry(.12,.16,1.6,6);t.translate(x,y0+.8,z)
  const k=new THREE.IcosahedronGeometry(1.1*s,1);k.translate(x,y0+1.5+.9*s,z)
  return [col(t,'#7a5c43'),col(k,['#6f9a5c','#5f8f55','#7fa66a'][Math.floor(rnd()*3)])]}
 const S=30,P=38,N=3,ground:any[]=[],props:any[]=[],bl:any[]=[]
 const PAL=['#e8e2d6','#d9d2c3','#cfc6b4','#c9c5bd','#bdb7ab','#e2d8c6','#d1c4b0','#b9b4aa']
 const nearInt=(t:number,m=5.5)=>{for(let k=-4;k<=3;k++)if(Math.abs(t-(k+.5)*P)<m)return true;return false}
 ground.push(box(0,-.008,0,S,.004,S,'#d8d5ce'),box(0,-.003,0,S-5,.003,S-5,'#d3dac9'))
 for(let t=-S/2+1.5;t<=S/2-1.4;t+=6){for(const e of [-1,1]){props.push(...tree(t,e*(S/2-1.5),.9+rnd()*.3,0));if(Math.abs(t)<S/2-3)props.push(...tree(e*(S/2-1.5),t,.9+rnd()*.3,0))}}
 for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){if(!i&&!j)continue
  const bx=i*P,bz=j*P,r=Math.max(Math.abs(i),Math.abs(j)),park=rnd()<.14
  ground.push(box(bx,-.01,bz,S,.06,S,park?'#cdd6c0':'#d8d5ce'))
  if(r<=2)for(let t=-S/2+2;t<=S/2-1.5;t+=7)for(const e of [-1,1]){props.push(...tree(bx+t,bz+e*(S/2-.8),.8+rnd()*.3,.05))}
  if(park){for(let k=0;k<10;k++)props.push(...tree(bx+(rnd()-.5)*24,bz+(rnd()-.5)*24,.9+rnd()*.5,.05));continue}
  const lo=[0,7,10,16][r],hi=[0,12,24,38][r]
  for(const sx of [-1,1])for(const sz of [-1,1]){const w=10+rnd()*1.6,d=10+rnd()*1.6,h=3*Math.round((lo+rnd()*(hi-lo))/3)
   bl.push(bld(bx+sx*7,bz+sz*7,w,d,h,PAL[Math.floor(rnd()*PAL.length)]))}}
 for(let k=-4;k<=3;k++){const s=(k+.5)*P;for(let t=-N*P-19;t<=N*P+19;t+=4){if(nearInt(t))continue
  ground.push(box(s,-.005,t,.18,.01,2,'#f3f1ea'),box(t,-.005,s,2,.01,.18,'#f3f1ea'))}}
 const CC=['#c9c5bd','#242b35','#a8433a','#647D96','#e8e2d6','#b9a58a']
 for(let n=0;n<80;n++){const s=(Math.floor(rnd()*8)-4+.5)*P,t=(rnd()*2-1)*(N*P+15);if(nearInt(t,6))continue
  const lane=(rnd()<.5?-1:1)*2,alongX=rnd()<.5,cc=CC[Math.floor(rnd()*CC.length)]
  const w=alongX?4.2:1.8,d=alongX?1.8:4.2,w2=alongX?2.2:1.6,d2=alongX?1.6:2.2
  const px=alongX?t:s+lane,pz=alongX?s+lane:t
  props.push(box(px,-.01,pz,w,.8,d,cc),box(px,.7,pz,w2,.6,d2,'#2b3038'))}
 const lit=Array.from({length:16},()=>Math.random()<.4)
 const mk=(em:boolean)=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d')!
  x.fillStyle=em?'#000':'#e9e6df';x.fillRect(0,0,256,256)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const px=i*64+14,py=j*64+12
   if(em){if(lit[i*4+j]){x.fillStyle='#fff';x.fillRect(px,py,36,40)}}else{x.fillStyle='#6f7f92';x.fillRect(px,py,36,40);x.fillStyle='#a9b6c4';x.fillRect(px,py,36,14)}}
  const tx=new THREE.CanvasTexture(cv);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;return tx}
 return _city={ground:mergeGeometries(ground)!,props:mergeGeometries(props)!,bld:mergeGeometries(bl)!,map:mk(false),em:mk(true)}}
setTimeout(makeCity,300)

function City({c}:any){
 const g=useMemo(()=>makeCity(),[]),m=useRef<any>()
 useFrame(()=>{m.current.emissiveIntensity=L.int*1.3})
 return<group position={[c.cx,0,c.cz]}>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.012,0]}><planeGeometry args={[330,330]}/><meshStandardMaterial color="#474c55" roughness={1}/></mesh>
  <mesh geometry={g.ground} receiveShadow><meshStandardMaterial vertexColors roughness={.95}/></mesh>
  <mesh geometry={g.props} receiveShadow><meshStandardMaterial vertexColors roughness={.9}/></mesh>
  <mesh geometry={g.bld}><meshStandardMaterial ref={m} vertexColors map={g.map} emissive="#ffcf8a" emissiveMap={g.em} roughness={.85}/></mesh>
 </group>}
function Rig({c,cmd,stage,prog,ctl}:any){
 const {camera}=useThree(),goal=useRef<any>(null)
 useEffect(()=>{if(!cmd||!ctl.current)return;const tg=new THREE.Vector3(c.cx,.6,c.cz);let pos:any
  if(cmd.id==='zin'||cmd.id==='zout')pos=camera.position.clone().sub(ctl.current.target).multiplyScalar(cmd.id==='zin'?.78:1.28).add(ctl.current.target),tg.copy(ctl.current.target)
  else{const P:any={iso:[.6,.7],plan:[0,1.5],face:[0,.32],angle:[-.9,.5]}[cmd.id]||[.6,.7];pos=new THREE.Vector3(...sph(c,P[0],P[1],c.R))}
  goal.current={pos,tg}},[cmd])
 useFrame((_,dt)=>{
  if(stage==='build'){const e=seg(prog.current,.04,.96);camera.position.set(...sph(c,lerp(-.5,.6,e),lerp(1.45,.7,e),c.R));camera.lookAt(c.cx,.6,c.cz);return}
  const g=goal.current,o=ctl.current;if(!g||!o)return;const k=1-Math.exp(-5*dt);camera.position.lerp(g.pos,k);o.target.lerp(g.tg,k);o.update();if(camera.position.distanceTo(g.pos)<.03)goal.current=null})
 return null}
function Walker({apt,boxes,on,start}:any){
 const {camera}=useThree(),keys=useRef<any>({}),v=useMemo(()=>new THREE.Vector3(),[])
 useEffect(()=>{if(!on)return
  const st=start?[start.x,start.z,start.yaw]:apt.start
  camera.position.set(st[0],1.6,st[1]);camera.rotation.set(0,st[2],0,'YXZ');(camera as any).fov=72;(camera as any).near=.05;(camera as any).updateProjectionMatrix()
  const d=(e:any)=>keys.current[e.code]=true,u=(e:any)=>keys.current[e.code]=false
  addEventListener('keydown',d);addEventListener('keyup',u)
  return()=>{removeEventListener('keydown',d);removeEventListener('keyup',u);keys.current={};(camera as any).fov=36;(camera as any).near=.1;(camera as any).updateProjectionMatrix()}},[on,apt,start])
 useFrame((_,dt)=>{if(!on)return;const k=keys.current
  const f=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0),s=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0);if(!f&&!s)return
  camera.getWorldDirection(v);v.y=0;v.normalize();const sp=(k.ShiftLeft?4:2.3)*Math.min(dt,.05)
  const dx=(v.x*f-v.z*s)*sp,dz=(v.z*f+v.x*s)*sp,r=.22,p=camera.position
  const hit=(x:number,z:number)=>boxes.some((b:number[])=>x>b[0]-r&&x<b[2]+r&&z>b[1]-r&&z<b[3]+r)
  if(!hit(p.x+dx,p.z))p.x+=dx;if(!hit(p.x,p.z+dz))p.z+=dz;p.y=1.6})
 return on?<PointerLockControls selector="#stage"/>:null}
export default function Experience(p:any){
 const {apt,stage,prog,mode,style,time,showF,showL,cmd,planUrl,walkStart}=p
 const W=useMemo(()=>walls(apt),[apt]),c=useMemo(()=>center(apt),[apt]),P=ST[style],ctl=useRef<any>(),walk=mode==='walk'
 return<Canvas shadows dpr={[1,1.5]} camera={{fov:36,near:.1,far:400,position:sph(c,-.5,1.45,c.R)}}>
  <fog attach="fog" args={['#f7f6f2',70,200]}/>
  <Light time={time} c={c}/><Rig c={c} cmd={cmd} stage={stage} prog={prog} ctl={ctl}/>
  {W.segs.map((g:any)=><Wall key={apt.id+g.id} g={g} P={P} prog={prog} c={c} auto={stage==='studio'&&!walk}/>)}
  {apt.rooms.map((r:any)=><Floor key={apt.id+r.id} r={r} P={P} prog={prog}/>)}
  {apt.rooms.filter((r:any)=>!r.out).map((r:any)=><RoomLight key={apt.id+'l'+r.id} r={r} prog={prog}/>)}
  <City c={c}/>
  <StyleCtx.Provider value={P}>
   <Suspense fallback={null}>
    {apt.fur.map((f:any,i:number)=><Furn key={apt.id+i} f={f} i={i} P={P} prog={prog} on={stage==='build'||showF||walk}/>)}
   </Suspense>
  </StyleCtx.Provider>
  {stage==='studio'&&showL&&!walk&&apt.rooms.map((r:any)=><Html key={r.id} position={[r.x+r.w/2,.25,r.z+r.d/2]} center zIndexRange={[5,0]} style={{pointerEvents:'none'}}><div className="lab"><span>{r.n}</span><b>{fmt(r.w*r.d)}</b></div></Html>)}
  {stage==='build'&&<Suspense fallback={null}><Sheet url={planUrl} apt={apt} prog={prog}/></Suspense>}
  {stage==='studio'&&!walk&&<OrbitControls ref={ctl} makeDefault enableDamping dampingFactor={.08} target={[c.cx,.6,c.cz]} maxPolarAngle={1.52} minDistance={3} maxDistance={34}/>}
  <Walker apt={apt} boxes={W.boxes} on={walk} start={walkStart}/>
 </Canvas>}