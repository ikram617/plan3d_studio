import {useEffect,useMemo,useRef,useState} from 'react'
import Experience from './Scene'
import {APTS,ST,TM,planSvg,fmt,center} from './data'

const STEPS=['Détection des contours','Élévation des murs','Portes et fenêtres','Sols et matériaux','Ameublement et décoration','Vue axonométrique'],TH=[0,.14,.42,.5,.62,.9],DUR=16000
export default function App(){
 const [screen,setScreen]=useState<'up'|'pending'|'build'|'studio'>('up')
 const [ai,setAi]=useState(0),[file,setFile]=useState<any>(null),[err,setErr]=useState(''),[drag,setDrag]=useState(false)
 const [mode,setMode]=useState('doll'),[style,setStyle]=useState('minimaliste'),[time,setTime]=useState('midi')
 const [showF,setF]=useState(true),[showL,setL]=useState(false),[walkStart,setWalkStart]=useState<any>(null)
 const [cmd,setCmd]=useState<any>(null),[step,setStep]=useState(0),[custom,setCustom]=useState<any>(null)
 const prog=useRef(0),bar=useRef<HTMLDivElement>(null),next=useRef(0),inp=useRef<HTMLInputElement>(null),root=useRef<HTMLDivElement>(null),busy=useRef(false)
 const apt=custom??APTS[ai],plans=useMemo(()=>APTS.map(planSvg),[])
 const stage=screen==='studio'?'studio':'build'
 const start=(i:number,f:any)=>{setCustom(null);setAi(i);setFile(f);setMode('doll');setErr('');setScreen('pending')}
 useEffect(()=>{if(screen!=='pending'||busy.current)return;const t=setTimeout(()=>{prog.current=0;setStep(0);setScreen('build')},2400);return()=>clearTimeout(t)},[screen])
 useEffect(()=>{if(screen!=='build')return;let last=performance.now(),acc=0,raf=0
  const f=(n:number)=>{acc+=Math.min(n-last,50);last=n;const t=Math.min(1,acc/DUR);prog.current=t;if(bar.current)bar.current.style.width=t*100+'%';setStep(TH.filter(x=>t>=x).length-1);if(t<1)raf=requestAnimationFrame(f);else{setCmd({id:'iso',n:1});setScreen('studio')}}
  raf=requestAnimationFrame(f);return()=>cancelAnimationFrame(raf)},[screen])
 const skip=()=>{prog.current=1;setCmd({id:'iso',n:1});setScreen('studio')}
 const pick=async(f?:File)=>{if(!f)return
  const ok=/^(image\/(png|jpe?g)|application\/pdf)$/.test(f.type)||/\.(png|jpe?g|pdf)$/i.test(f.name)
  if(!ok){setErr('Format non pris en charge. Déposez un fichier PDF, PNG ou JPG.');return}
  const pdf=/\.pdf$/i.test(f.name);setErr('');busy.current=true
  setFile({name:f.name,url:pdf?plans[0]:URL.createObjectURL(f),pdf,size:(f.size/1024).toFixed(0)+' Ko'});setScreen('pending')
  try{
   const fd=new FormData();fd.append('file',f)
   const [r]=await Promise.all([fetch('/api/analyze',{method:'POST',body:fd}),new Promise(x=>setTimeout(x,2400))])
   if(!r.ok){let m='Analyse impossible.';try{m=(await r.json()).detail||m}catch{}throw new Error(m)}
   const j=await r.json()
   setCustom(j.apt);setFile((o:any)=>({...o,url:j.preview}))
   setMode('doll');prog.current=0;setStep(0);busy.current=false;setScreen('build')
  }catch(e:any){busy.current=false;setErr(e.message||'Erreur d’analyse');setScreen('up')}}
 const sample=(i:number)=>{next.current=(i+1)%2;start(i,{name:i?'plan_T3_canopee.png':'plan_T3_horizon.png',url:plans[i],size:'1,2 Mo'})}
 const toggleFs=()=>document.fullscreenElement?document.exitFullscreen():root.current?.requestFullscreen()
 const walk=mode==='walk'
 const cc=center(apt),ind=apt.rooms.filter((r:any)=>!r.out).reduce((a:number,r:any)=>a+r.w*r.d,0),outd=apt.rooms.filter((r:any)=>r.out).reduce((a:number,r:any)=>a+r.w*r.d,0)
 const back=()=>{setMode('doll');setWalkStart(null);setCmd({id:'iso',n:Math.random()});document.exitPointerLock?.()}
 if(screen==='up'||screen==='pending')return<div className="up">
  <div><div className="brand">Atelier Plan3D</div>
   <h1>Un plan.<br/><b>Un appartement</b><br/>à vivre.</h1>
   <p className="lead">Vous déposez le plan 2D. Nous vous rendons un appartement meublé, prêt à être visité par vos acquéreurs, bien avant la première pierre.</p>
   <p className="note">Prototype de démonstration : les plans déposés sont analysés par un modèle de vision, les meubles sont placés automatiquement selon le type de pièce.</p></div>
  <div>
   {screen==='up'?<><div className={'drop'+(drag?' on':'')} role="button" tabIndex={0} onClick={()=>inp.current?.click()} onKeyDown={e=>e.key==='Enter'&&inp.current?.click()} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);pick(e.dataTransfer.files[0])}}>
    <div><div className="ico">⇪</div><h3>Déposez votre plan ici</h3><p>ou cliquez pour parcourir · PDF, PNG, JPG</p></div>
    <input ref={inp} hidden type="file" accept=".pdf,.png,.jpg,.jpeg,image/png,image/jpeg,application/pdf" onChange={e=>pick(e.target.files?.[0])}/></div>
    {err&&<div className="err" role="alert">{err}</div>}
    <div className="samples">Sans fichier ? Essayez :{APTS.map((a,i)=><button key={a.id} className="chip" onClick={()=>sample(i)}>{a.name}</button>)}</div></>
   :<div className="drop on" style={{cursor:'default'}}><div style={{width:'100%'}}><div className="prev">{file.pdf?<div style={{position:'absolute',top:12,left:12,fontSize:11,background:'#0e1230',color:'#fff',padding:'3px 8px',borderRadius:6}}>PDF · page 1</div>:null}<img src={file.url} alt="Plan déposé"/><div className="scan"/></div>
    <div className="fn">{file.name} <span style={{color:'#6a6f8a',fontWeight:400}}>· {file.size}</span></div>
    {!busy.current&&<div className="meta"><span>✓ Plan détecté</span><span>{apt.rooms.length} pièces</span><span>{apt.ops.length} ouvertures</span></div>}
    <p style={{marginTop:14,color:'#6a6f8a',fontSize:14}}>Analyse du plan… la reconstruction démarre automatiquement.</p></div></div>}
  </div></div>
 return<div ref={root}><div id="stage"><Experience key={apt.id} apt={apt} stage={stage} prog={prog} mode={mode} style={style} time={time} showF={showF} showL={showL} cmd={cmd} planUrl={file.url} walkStart={walkStart}/></div>
 {screen==='build'&&<><div className="panel sim">Simulation · reconstruction préparée pour la démonstration</div>
  <div className="panel bd"><h2>{apt.name.split(' · ')[1]} prend forme</h2>{STEPS.map((s,i)=><div key={s} className={'st '+(i<step?'d':i===step?'c':'')}><i/>{s}</div>)}<div className="pb"><div ref={bar}/></div></div>
  <button className="panel sk" onClick={skip}>Passer l’animation</button></>}
 {screen==='studio'&&!walk&&<>
  <aside className="panel info">
   <div className="brand">Atelier Plan3D</div>
   <span className="tag">Disponible</span>
   <h2>{apt.name.split(' · ')[1]}</h2><p className="sub">{apt.desc}</p>
   <dl className="stats">{[[fmt(ind),'Surface'],[apt.rooms.filter((r:any)=>!r.out).length,'Pièces'],[outd?fmt(outd):'—','Extérieur']].map(([v,l]:any)=><div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
   <div className="lbl">Plans disponibles</div>
   <div className="seg">{APTS.map((a,i)=><button key={a.id} className={!custom&&i===ai?'a':''} onClick={()=>start(i,{name:i?'plan_T3_canopee.png':'plan_T3_horizon.png',url:plans[i],size:'1,2 Mo'})}>Plan {a.id}</button>)}</div>
   <button className="lnk" onClick={()=>setScreen('up')}>Importer un autre plan</button>
  </aside>
  <div className="panel tc seg">{[['doll','Vue d’ensemble'],['walk','Visite immersive']].map(([k,n])=><button key={k} className={mode===k?'a':''} onClick={()=>{setWalkStart(null);setMode(k)}}>{n}</button>)}</div>
  <aside className="panel side">
   <div className="lbl">Ambiance</div>
   <div className="cards">{Object.keys(ST).map(k=><button key={k} className={'card'+(style===k?' a':'')} onClick={()=>setStyle(k)} style={{backgroundImage:`linear-gradient(180deg,transparent 35%,rgba(36,43,53,.72)),url(/styles/${k==='luxe'?'luxury':k}.jpg)`,backgroundColor:ST[k].wall}}><b>{ST[k].n}</b><span>{ST[k].d}</span></button>)}</div>
   <div className="lbl">Lumière</div>
   <div className="seg full">{Object.keys(TM).map(k=><button key={k} className={time===k?'a':''} onClick={()=>setTime(k)}>{TM[k].n}</button>)}</div>
   <div className="lbl">Perspectives</div>
   <div className="rooms">{apt.rooms.map((r:any)=><button key={r.id} onClick={()=>{const x=r.x+r.w/2,z=r.z+r.d/2;setWalkStart({x,z,yaw:Math.atan2(-(cc.cx-x),-(cc.cz-z))});setMode('walk')}}><span>{r.n}</span><em>{fmt(r.w*r.d)}</em></button>)}</div>
  </aside>
  <div className="panel bc">{[['iso','Isométrique'],['plan','Plan'],['face','Façade'],['angle','Angle']].map(([k,n])=><button key={k} className="tb" onClick={()=>setCmd({id:k,n:Math.random()})}>{n}</button>)}<span className="sep"/>
   <button className="ib" aria-label="Zoom avant" onClick={()=>setCmd({id:'zin',n:Math.random()})}>＋</button><button className="ib" aria-label="Zoom arrière" onClick={()=>setCmd({id:'zout',n:Math.random()})}>－</button><button className="ib" title="Réinitialiser la caméra" onClick={()=>setCmd({id:'iso',n:Math.random()})}>⟲</button><button className="ib" title="Plein écran" onClick={toggleFs}>⛶</button><span className="sep"/>
   <button className={'tb'+(showF?' a':'')} onClick={()=>setF(!showF)}>Mobilier</button><button className={'tb'+(showL?' a':'')} onClick={()=>setL(!showL)}>Surfaces</button></div></>}
 {walk&&screen==='studio'&&<><button className="panel back" onClick={back}>← Retour à la vue d’ensemble</button>
  <div className="panel hint">Cliquez pour regarder autour · ZQSD ou WASD pour marcher · Maj pour courir · Échap pour libérer la souris</div></>}
 </div>}