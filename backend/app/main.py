import json, math, time, uuid, sqlite3, os
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse
root=Path(os.environ['CG_DATA'])
root.mkdir(parents=True,exist_ok=True)
demo=False
origin=os.environ['CG_SITE_URL'].rstrip('/')
pw_secret=os.environ['CG_ADMIN_PASSWORD'].encode()
local_dev=origin=='http://127.0.0.1:3000'
if len(pw_secret)<16 or not (local_dev or origin.startswith('https://')):
 raise RuntimeError('Set an HTTPS site URL and a password of at least 16 characters')
center=root/'demo-center.json'
import secrets,hashlib
from fastapi.responses import FileResponse
app=FastAPI()
sessions={}
def db():
 c=sqlite3.connect(root/'campus.db')
 c.row_factory=sqlite3.Row
 return c
with db() as c:
 c.executescript("create table if not exists cases(ref primary key,role,category,location,description,video,status,created default current_timestamp);create table if not exists admin(id integer primary key,salt,hash);")
def require(req):
 if sessions.get(req.cookies.get('session'),0)<time.time():raise HTTPException(401,'Sign in to security first.')
@app.middleware('http')
async def local(req:Request,call_next):
 from fastapi.responses import JSONResponse
 if req.method=='POST' and req.headers.get('origin') !=origin:return JSONResponse({'detail':'Open the configured CampusGuard site.'},403)
 res=await call_next(req)
 res.headers['Cache-Control']='no-store'
 return res
def point(p):
 x,y,a,t=map(float,[p['x'],p['y'],p['a'],p['t']])
 if not (-90<=x<=90 and -180<=y<=180 and 0<=a and math.isfinite(a)):raise ValueError()
 if a>500:raise HTTPException(403,f'Location uncertainty is ±{math.ceil(a)} m. A reading within 500 m is required.')
 if not abs(time.time()-t/1000)<60:raise HTTPException(403,'Location is stale. Check your laptop clock and retry.')
 return x,y,a
def inside(p):
 x,y,a=point(p)
 u,v=json.loads(center.read_text())
 r=math.radians
 d=12742000*math.asin(min(1,math.sqrt(math.sin(r(x-u)/2)**2+math.cos(r(x))*math.cos(r(u))*math.sin(r(y-v)/2)**2)))
 return d+a<=500
@app.post('/check')
async def check(req:Request):
 p=await req.json()
 try:
  x,y,a=point(p)
  if p.get('setup'):require(req)
  if not center.exists() and p.get('setup'):
   with center.open('x') as f:json.dump([x,y],f)
  if not center.exists():raise HTTPException(403,"Security must set the campus centre first.")
  if not inside(p):raise HTTPException(403,'Outside the 500 m zone or too close to its edge for this reading.')
 except (ValueError,KeyError,OSError,TypeError):raise HTTPException(400,'Invalid position or unreadable campus configuration.')
 return {'ok':True}
@app.post('/submit')
async def submit(req:Request):
 f=await req.form()
 try:
  if not inside(json.loads(f['point'])):raise ValueError()
 except (ValueError,KeyError,OSError,TypeError):raise HTTPException(403,'Location check failed. Verify again.')
 c,l,d=[str(f.get(k,'')).strip() for k in ('category','location','description')]
 if not all((c,l,d)):raise HTTPException(422,'Complete all three fields.')
 ref='CG-'+uuid.uuid4().hex[:10].upper()
 clip=f.get('clip')
 path=None
 if clip and getattr(clip,'size',0):
  if clip.content_type not in ('video/webm','video/mp4') or clip.size>18000000:raise HTTPException(413,'Record a shorter video (under 18 MB).')
  folder=root/'storage/uploads'
  folder.mkdir(parents=True,exist_ok=True)
  path=folder/(ref+'.'+clip.content_type.split('/')[1])
  path.write_bytes(await clip.read())
 try:
  with db() as cdb:
   cdb.execute("insert into cases(ref,role,category,location,description,video,status) values(?,?,?,?,?,?,?)",(ref,'Staff' if f.get('role')=='Staff' else 'Student',c,l,d,path.name if path else '',"Pending"))
 except Exception:
  if path:path.unlink(missing_ok=True)
  raise
 return {'reference':ref,'mode':'Pending security review'}
@app.get('/state')
def state(req:Request):
 with db() as c:return dict(demo=demo,first=False,active=sessions.get(req.cookies.get('session'),0)>time.time(),zone=center.exists())
@app.post('/login')
async def login(req:Request):
 from fastapi.responses import JSONResponse
 pw=(await req.json())['password'].encode()
 if not secrets.compare_digest(pw,pw_secret):raise HTTPException(401,'Incorrect password.')
 token=secrets.token_urlsafe(32)
 sessions[token]=time.time()+3600
 res=JSONResponse({'ok':True})
 res.set_cookie('session',token,secure=not local_dev,httponly=True,samesite='strict',max_age=3600)
 return res
@app.post('/logout')
def logout(req:Request):
 sessions.pop(req.cookies.get('session'),None)
 return {}
@app.get('/cases')
def cases(req:Request):
 require(req)
 with db() as c:return [dict(x) for x in c.execute('select * from cases order by rowid desc')]
@app.get('/video/{ref}')
def video(ref:str,req:Request):
 require(req)
 with db() as c:r=c.execute('select video from cases where ref=?',(ref,)).fetchone()
 if not r or not r[0]:raise HTTPException(404)
 return FileResponse(root/'storage/uploads'/r[0])
@app.get('/track/{ref}')
def track(ref:str):
 with db() as c:r=c.execute('select status,created from cases where ref=?',(ref.upper(),)).fetchone()
 if not r:raise HTTPException(404,'Reference not found.')
 return dict(status=r[0],reference=ref,created_at=r[1]+"Z")
@app.post('/status')
async def update(req:Request):
 require(req)
 p=await req.json()
 if p['status'] not in ['Pending','Verified','Dispatched','Resolved','Under Review','Rejected']:raise HTTPException(422)
 with db() as c:c.execute('update cases set status=? where ref=?',(p['status'],p['ref']))
 return {}

from fastapi import BackgroundTasks
from threading import Lock
lock=Lock()
with db() as c:
 c.execute('create table if not exists jobs(id integer primary key,filename,status,error)')
 c.execute("update jobs set status='Interrupted' where status in ('Queued','Analysing')")
def analyse(job,path,location):
 with lock:
  try:
   with db() as c:c.execute("update jobs set status='Analysing' where id=?",(job,))
   from app import videomae
   label='VideoMAE'
   scores=list(videomae.windows(str(path)))
   status,score,at=videomae.decide(scores)
   fight=status=='Fight'
   detail=f"{label} · {'Sustained' if fight else 'Peak'} score {score:.1%} · {at:g}s"
   with db() as c:
    if fight:
     ref='CG-'+uuid.uuid4().hex[:10].upper()
     status='Fight · '+ref
     category='Possible fight'
     c.execute("insert into cases(ref,role,category,location,description,video,status) values(?,?,?,?,?,?,?)",(ref,'CCTV',category,location,detail+' · Review required',path.name,'Pending'))
    c.execute('update jobs set status=?,error=? where id=?',(status,detail,job))
  except Exception as e:
   with db() as c:c.execute("update jobs set status='Failed',error=? where id=?",(str(e)[:250],job))
@app.get('/admin/cctv')
def jobs(req:Request):
 require(req)
 with db() as c:return [dict(r) for r in c.execute('select * from jobs order by id desc')]
@app.post('/admin/cctv')
async def upload(req:Request,tasks:BackgroundTasks):
 require(req)
 f=await req.form()
 file=f['file']
 suffix=Path(file.filename).suffix.lower()
 if suffix not in ['.mp4','.webm','.mov','.avi'] or not 0<file.size<=18000000:raise HTTPException(413,'Use a video clip up to 18 MB.')
 path=root/'storage/uploads'/(uuid.uuid4().hex+suffix)
 path.parent.mkdir(exist_ok=True,parents=True)
 path.write_bytes(await file.read())
 with db() as c:job=c.execute("insert into jobs(filename,status) values(?,'Queued')",(file.filename,)).lastrowid
 tasks.add_task(analyse,job,path,str(f.get('location') or 'Unknown camera'))
 return {'status':'Queued'}

cameras=['Main Gate','CSE Block · Floor 1','Library Walk','Canteen']
with db() as c:
 c.execute('create table if not exists slots(slot integer primary key, video text, filename text, job integer)')
@app.get('/admin/slots')
def slots(req:Request):
 require(req)
 with db() as c:return {str(r['slot']):dict(r) for r in c.execute('select * from slots')}
@app.get('/admin/slots/{i}')
def play_slot(i:int,req:Request):
 require(req)
 with db() as c:r=c.execute('select video from slots where slot=?',(i,)).fetchone()
 if not r:raise HTTPException(404)
 return FileResponse(root/'storage/uploads'/r[0],media_type='video/mp4')
@app.post('/admin/slots/{i}')
async def run_slot(i:int,req:Request,tasks:BackgroundTasks):
 require(req)
 if i not in range(len(cameras)):raise HTTPException(404)
 form=await req.form()
 file=form.get('file')
 folder=root/'storage/uploads'
 folder.mkdir(exist_ok=True,parents=True)
 if file:
  if not file.filename.lower().endswith('.mp4') or not 0<file.size<=18000000:raise HTTPException(400,'Choose an MP4 up to 18 MB.')
  data=await file.read()
  if b'ftyp' not in data[:64]:raise HTTPException(400,'This file does not appear to be an MP4.')
  video=uuid.uuid4().hex+'.mp4'
  (folder/video).write_bytes(data)
  name=file.filename
 with db() as c:
  if not file:
   row=c.execute('select video,filename from slots where slot=?',(i,)).fetchone()
   if not row:raise HTTPException(400,'Upload an MP4 first.')
   video,name=row
  job=c.execute("insert into jobs(filename,status) values(?,'Queued')",(cameras[i]+' · '+name,)).lastrowid
  c.execute('insert or replace into slots values(?,?,?,?)',(i,video,name,job))
 tasks.add_task(analyse,job,folder/video,cameras[i])
 return {'job':job}

@app.get('/model-health')
def health():
 return {'service':'CampusGuard-VideoMAE','ready':verified}
verified=False
@app.on_event('startup')
def warmup():
 global verified
 from app import videomae
 videomae.self_test()
 verified=True
