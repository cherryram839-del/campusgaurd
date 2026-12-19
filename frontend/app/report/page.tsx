'use client'
import {useState,useRef,useEffect} from 'react'
import {verify} from '../verify'
export default function Report(){
const [ok,setOk]=useState(false),[msg,setMsg]=useState(''),[done,setDone]=useState(''),[busy,setBusy]=useState(false),[recording,setRecording]=useState(false),[clip,setClip]=useState<Blob|null>(null)
const player=useRef<HTMLVideoElement>(null),rec=useRef<MediaRecorder|null>(null)
useEffect(()=>()=>{rec.current?.stream.getTracks().forEach(t=>t.stop())},[])
async function camera(){
 if(recording){rec.current?.stop();return}
 setBusy(true)
 try{
 await verify()
 const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false})
 try{
 const r=new MediaRecorder(stream),parts:Blob[]=[]
 rec.current=r
 const v=player.current!
 v.srcObject=stream;await v.play()
 r.ondataavailable=e=>parts.push(e.data)
 r.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const b=new Blob(parts,{type:r.mimeType.split(';')[0]});setClip(b);v.srcObject=null;v.src=URL.createObjectURL(b);setRecording(false)}
 r.start();setRecording(true);setTimeout(()=>{if(r.state==='recording')r.stop()},30000)
 }catch(e){stream.getTracks().forEach(t=>t.stop());throw e}
 }catch(e:any){setMsg(e.message)}finally{setBusy(false)}
}
async function submit(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();setBusy(true);setMsg('')
 try{const f=new FormData(e.currentTarget)
 f.set('point',await verify())
 if(clip)f.set('clip',clip,'recording.webm')
 const r=await fetch('/api/submit',{method:'POST',body:f})
 const j=await r.json().catch(()=>null)
 if(!r.ok||!j?.reference)throw Error(j?.detail||'Check the API service and video size.')
 setDone(j.reference)
 }catch(e:any){setMsg(e.message)}finally{setBusy(false)}
}
return <main className="shell"><header className="top"><a href="/" className="brand">◈ CampusGuard</a><a href="/">Home</a></header><section className="card form">
<div className="eyebrow">Student or staff</div>
{done?<><h1>Report submitted</h1><h2>{done}</h2><a className="btn" href="/track">Track with this reference</a></>:<>
<h1>Report an incident</h1>
{msg&&<div role="alert" className="notice error">{msg}</div>}
{!ok?<><p>Allow location to verify you are within the 500 m campus zone.</p><button className="btn" disabled={busy} onClick={()=>{setBusy(true);setMsg("");verify().then(()=>{setOk(true);setMsg('')}).catch(e=>setMsg(e.message)).finally(()=>setBusy(false))}}>{busy?"Checking location…":"Verify location"}</button></>:<form onSubmit={submit}>
<div className="field"><label>Reporting as</label><select name="role"><option>Student</option><option>Staff</option></select></div>
<div className="field"><label>Category</label><input required name="category" list="cats" placeholder="Choose or type"/><datalist id="cats">{['Fight / Violence','Unauthorized Entry','Harassment','Fall','Crowd disturbance','Suspicious gathering','Other'].map(c=><option key={c} value={c}/>)}</datalist></div>
<div className="field"><label>Location and floor</label><input name="location" required placeholder="CSE Block, Floor 1"/></div>
<div className="field"><label>Description</label><textarea name="description" required rows={3}/></div>
<video ref={player} style={{width:'100%',display:recording||clip?'block':'none'}} muted playsInline controls={!recording}/>
<button type="button" className="btn secondary" disabled={busy} onClick={camera}>{recording?'Stop recording':'Record video · 30 s max'}</button>
{clip?<button type="button" disabled={recording} className="btn secondary" onClick={()=>setClip(null)}>Discard recording</button>:<div className="field"><label>Optional MP4 or WebM · 18 MB max</label><input name="clip" type="file" accept="video/mp4,video/webm"/></div>}
<button className="btn" disabled={busy||recording}>{busy?'Checking…':'Submit report'}</button></form>}</>}</section></main>}
