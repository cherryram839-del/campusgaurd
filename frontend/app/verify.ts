export async function verify(setup=false){
 const state=await fetch('/api/state',{cache:'no-store'}).then(r=>r.json())
 if(!setup&&!state.zone)throw Error('Security must set the campus centre in the dashboard first.')
 if(state.demo){
 const outside=!setup&&!window.confirm('SIMULATION ONLY. OK = inside campus. Cancel = outside campus. No real location is used.')
 const body=JSON.stringify({x:outside?0.01:0,y:0,a:5,t:Date.now(),setup})
 const r=await fetch('/api/check',{method:'POST',body})
 if(!r.ok)throw Error((await r.json()).detail)
 return body
 }
 if(!navigator.geolocation)throw Error('Open the HTTPS site and allow location.')
 return new Promise<string>((resolve,reject)=>{
 let last='No location received. Check location permission in Windows and your browser.'
 let finished=false,watch=-1
 function stop(){finished=true; clearTimeout(timer);navigator.geolocation.clearWatch(watch)}
 const timer=setTimeout(()=>{stop();reject(Error(last))},18000)
 watch=navigator.geolocation.watchPosition(async q=>{
 if(finished)return
 const a=q.coords.accuracy
 if(a>500){last='Location uncertainty is ±'+Math.ceil(a)+' m. The campus radius is 500 m. Try a more precise location.';return}
 const body=JSON.stringify({x:q.coords.latitude,y:q.coords.longitude,a,t:q.timestamp,setup})
 try{
 const r=await fetch('/api/check',{method:'POST',body})
 if(finished)return
 if(!r.ok){last=(await r.json().catch(()=>null))?.detail||'Check the API service.';if(r.status===403&&last.includes('edge'))return;throw Error(last)}
 stop();resolve(body)
 }catch(e){stop();reject(e)}
 },e=>{if(e.code===1){stop();reject(Error('Location denied. Allow this site to use location.'))}else last=e.message},{enableHighAccuracy:true,timeout:17000,maximumAge:0})
 })
}
