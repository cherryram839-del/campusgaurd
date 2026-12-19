'use client'
import {useEffect,useState} from 'react'
type Job={id:number;filename:string;status:string;error?:string}
const cameras=['Main Gate','CSE Block · Floor 1','Library Walk','Canteen']
type Slot={video:string;filename:string;job:number}
function Verdict({status}:{status:string}){
 const fight=status.startsWith('Fight'),clear=status==='Non-fight'
 return <span className="pill" style={{background:fight?'#552136':clear?'#103f3a':'#193c56',color:status==='Review'?'#ffd780':fight?'#ff9db1':clear?'#86ebc8':'#b5dff7'}}>{status}</span>
}
export default function CCTV(){
 const [jobs,setJobs]=useState<Job[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[access,setAccess]=useState(false)
 const [slots,setSlots]=useState<Record<string,Slot>>({})
 async function load(){
  try{
   const r=await fetch('/api/admin/cctv',{cache:'no-store'})
   if(r.status===401){location.href='/security';return}
   if(!r.ok)throw Error()
   const saved=await fetch('/api/admin/slots',{cache:'no-store'})
   if(!saved.ok)throw Error()
   setSlots(await saved.json());setJobs(await r.json());setAccess(true)
  }catch{setError('Cannot reach the camera service. Check the backend terminal.')}
 }
 useEffect(()=>{load();const t=setInterval(load,2000);return()=>clearInterval(t)},[])
 async function run(ids:number[],file?:File){
  setBusy(true);setError('')
  try{
   for(const id of ids){
    const body=new FormData()

    if(file)body.set('file',file)
    const r=await fetch('/api/admin/slots/'+id,{method:'POST',body})
    if(!r.ok)throw Error((await r.json().catch(()=>null))?.detail||'Could not queue analysis.')
   }
   await load()
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 if(!access)return <main className="shell">{error||'Checking security access…'}</main>
 return <main className="shell">
 <header className="top"><a className="brand" href="/dashboard"><div className="shield">◈</div>CampusGuard</a><a className="btn secondary" href="/dashboard">← Incident dashboard</a></header>
 <div className="eyebrow">Security operations · Recorded footage</div>
 <div className="sectionhead" style={{flexWrap:'wrap'}}><h1>CCTV monitoring</h1><button className="btn" disabled={busy||!Object.keys(slots).length} onClick={()=>run(Object.keys(slots).map(Number))}>Analyse uploaded clips</button></div>
 <p className="muted">Choose an MP4 on any camera to start analysis. Up to 18 MB per file. Use 3–30 second clips. Only the first 30 seconds are checked. Only sustained fight predictions trigger alerts. Review means uncertain.</p>
 <div className="notice">VideoMAE · Fight / Non-fight · Human review required for alerts</div>
 {error&&<div className="notice error" role="alert">{error}</div>}
 <div className="grid">{cameras.map((name,i)=>{
 const slot=slots[i],job=jobs.find(j=>j.id===slot?.job)
 return <section className="card" style={{padding:14,minWidth:0}} key={name}>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap',padding:'2px 0 12px'}}><b>{name}</b><Verdict status={job?.status||(slot?'Loading':'No clip')}/></div>
 {slot?<><video key={slot.video} autoPlay muted loop playsInline controls style={{width:'100%',aspectRatio:'16/9',background:'#04101c',borderRadius:10}} src={'/api/admin/slots/'+i+'?v='+slot.video}/><small style={{overflowWrap:'anywhere'}}>{slot.filename}</small></>:<div style={{aspectRatio:'16/9',display:'grid',placeItems:'center',background:'#061524',color:'#aec7d8',borderRadius:10}}>CAM 0{i+1} · Select a recording</div>}
 <input id={'clip'+i} type="file" hidden accept=".mp4,video/mp4" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f){if(f.size>18000000){setError('Choose a clip up to 18 MB.');return}run([i],f)}}}/>
 <div style={{display:'flex',gap:8,marginTop:14,flexWrap:'wrap'}}>
 <button className="btn" disabled={busy} onClick={()=>document.getElementById('clip'+i)?.click()}>{slot?'Replace MP4':'Upload MP4'}</button>
 {slot&&<button className="btn secondary" disabled={busy||job?.status==='Queued'||job?.status==='Analysing'} onClick={()=>run([i])}>Analyse again</button>}</div>
 <p aria-live="polite" className="muted">{job?.error}</p>
 </section>})}</div>
 <div className="sectionhead"><h2>Analysis history</h2><button className="btn secondary" onClick={load}>Refresh</button></div>
 <div className="card tablewrap"><table className="table"><thead><tr><th>Camera or file</th><th>Result</th><th>Details</th></tr></thead><tbody>{jobs.map(j=><tr key={j.id}><td>{j.filename}</td><td><Verdict status={j.status}/></td><td>{j.error}</td></tr>)}</tbody></table>{!jobs.length&&<p>Choose a camera or upload a clip to start.</p>}</div>
 <p className="muted">Scores describe the model output, not measured accuracy. A non-fight result cannot rule out an incident.</p></main>
}
