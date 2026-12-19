'use client';
import {useEffect,useState} from 'react';
const API='/api';
import {verify} from '../verify';
type Incident={ref:string;role:string;category:string;location:string;description:string;video:string;status:string};
export default function Dashboard(){
const [rows,setRows]=useState<Incident[]>([]),[err,setErr]=useState(''),[filter,setFilter]=useState(''),[zone,setZone]=useState(false),[alert,setAlert]=useState('')
useEffect(()=>{let last=''
async function load(){
try{const r=await fetch('/api/cases',{cache:'no-store'})
if(r.status===401){location.href='/security';return}
if(!r.ok)throw Error()
const a:Incident[]=await r.json()
if(a.length&&a[0].ref!==last){last=a[0].ref;setAlert('Latest · '+a[0].category+' · '+a[0].location+' · '+last)}
setRows(a)
}catch{setErr('Cannot reach backend on port 8000')}}
fetch('/api/state').then(r=>r.json()).then(j=>setZone(j.zone)).catch(()=>setErr('Check backend'))
load();const t=setInterval(load,3000);return()=>clearInterval(t)},[])
async function update(ref:string,status:string){
const r=await fetch('/api/status',{method:'POST',body:JSON.stringify({ref,status})})
if(!r.ok)setErr('Update failed');else setRows(a=>a.map(x=>x.ref===ref?{...x,status}:x))}
return <main className="shell"><header className="top"><a className="brand" href="/"><div className="shield">◈</div>CampusGuard <span className="pill">SECURITY OPS</span></a><div className="nav"><a href="/cctv">CCTV Monitoring</a><button className="btn secondary" onClick={()=>{fetch('/api/logout',{method:'POST'}).then(()=>location.href='/')}}>Logout</button></div></header><div className="eyebrow">Security Operations Center</div><h1>Incident Dashboard</h1><p className="muted">Review student reports, verify incidents and coordinate response.</p><button className="btn" disabled={zone} onClick={()=>verify(true).then(()=>{setZone(true);setErr('')}).catch(e=>setErr(e.message))}>{zone?'500 m campus zone active':'Set campus centre here · 500 m'}</button>{alert&&<div className="notice" role="alert">{alert}</div>}{err&&<div className="notice error">{err}</div>}<div className="grid3"><div className="card"><div className="statlabel">Total incidents</div><div className="stats">{rows.length}</div></div><div className="card"><div className="statlabel">Awaiting review</div><div className="stats">{rows.filter(x=>x.status==='Pending').length}</div></div><div className="card"><div className="statlabel">Resolved</div><div className="stats">{rows.filter(x=>x.status==='Resolved').length}</div></div></div><div className="sectionhead"><h2>Incident Feed</h2><select value={filter} onChange={e=>setFilter(e.target.value)} style={{background:'#0b2035',color:'white',padding:10,borderRadius:8}}><option value="">All sources</option>{['Student','Staff','CCTV'].map(x=><option key={x}>{x}</option>)}</select></div><div className="card tablewrap"><table className="table"><thead><tr><th>Reference</th><th>Incident</th><th>Location</th><th>Source</th><th>Status</th><th>Update status</th></tr></thead><tbody>{rows.filter(row=>!filter||row.role===filter).map(row=><tr key={row.ref}><td>{row.ref}</td><td><b>{row.category}</b><div className="muted">{row.description}</div>{row.video&&<video width="220" controls preload="none" src={"/api/video/"+row.ref}/>}</td><td>{row.location}</td><td><span className={`pill ${row.role.toLowerCase()}`}>{row.role}</span></td><td>{row.status}</td><td><select value={row.status} onChange={e=>update(row.ref,e.target.value)} style={{background:'#0b2035',color:'white',padding:8,borderRadius:7}}>{['Pending','Under Review','Verified','Dispatched','Resolved','Rejected'].map(x=><option key={x}>{x}</option>)}</select></td></tr>)}</tbody></table>{!rows.length&&<p className="muted">No incidents found.</p>}</div><div className="footer">Refreshes every 3 seconds · Dispatch status does not send external messages</div></main>}
