"""Score a separate labeled set. No dashboard events are created."""
from app import videomae
from pathlib import Path
import csv,sys
folder=Path(sys.argv[1] if len(sys.argv)>1 else '../Evaluation')
model=videomae
print('Testing',model.__name__)
rows=[]
for label in ['Fight','Non-fight']:
    clips=[p for p in (folder/label).glob('*') if p.suffix.lower()=='.mp4']
    if not clips:sys.exit('Add MP4s to '+str(folder/label))
    for path in clips:
        try:
            status,score,t=videomae.decide(list(model.windows(path)))
            rows.append([label,path.name,status,round(score,4),t])
        except Exception as e:
            print(path,e)
            rows.append([label,path.name,'Error','',''])
with (folder/'results.csv').open('w',newline='',encoding='utf-8-sig') as f:
    writer=csv.writer(f);writer.writerow(['Expected','File','Decision','Score','Seconds']);writer.writerows(rows)
n=len(rows)
print('Correct automatic decisions / all clips (reviews and errors count as incorrect):',sum(r[0]==r[2] for r in rows),'/',n)
for label in ['Fight','Non-fight']:
    print('Actual',label,{k:sum(r[0]==label and r[2]==k for r in rows) for k in ['Fight','Non-fight','Review','Error']})
