import math
from functools import lru_cache
from pathlib import Path
model_id='lmazzon70/videomae-base-short-finetuned-ssv2-finetuned-rwf2000-epochs8-batch8'
folder=Path(__file__).resolve().parent/'rwf-model'
@lru_cache(maxsize=1)
def load(install=False):
 from transformers import VideoMAEImageProcessor,VideoMAEForVideoClassification
 src=model_id if install else str(folder)
 processor=VideoMAEImageProcessor.from_pretrained(src,local_files_only=not install)
 model=VideoMAEForVideoClassification.from_pretrained(src,local_files_only=not install,weights_only=True).eval()
 if model.config.id2label!={0:'Fight',1:'NonFight'}:raise ValueError('Unexpected model labels')
 if install:
  model.save_pretrained(folder,safe_serialization=True)
  processor.save_pretrained(folder)
 return processor,model
def ready():
 return (folder/'model.safetensors').is_file() and (folder/'preprocessor_config.json').is_file()
def windows(path):
 import torch,numpy as np,cv2
 processor,model=load()
 cap=cv2.VideoCapture(str(path))
 fps=cap.get(cv2.CAP_PROP_FPS)
 if not np.isfinite(fps) or fps<=0 or fps>240:
  cap.release()
  raise ValueError('Unsupported video frame rate')
 frames=[]
 try:
  for i in range(round(fps*30)):
   ok,img=cap.read()
   if not ok:break
   if i/fps>=len(frames)/8:
    h,w=img.shape[:2]
    scale=256/min(h,w)
    if max(h,w)*scale>2048:raise ValueError('Unsupported aspect ratio')
    frames.append(cv2.cvtColor(cv2.resize(img,(round(w*scale),round(h*scale))),cv2.COLOR_BGR2RGB))
 finally:cap.release()
 if len(frames)<16:raise ValueError('Use at least two seconds of footage.')
 length=min(32,max(16,len(frames)-8))
 starts=list(range(0,len(frames)-length+1,16))
 if starts[-1]!=len(frames)-length:starts.append(len(frames)-length)
 for i in starts:
  sample=[frames[j] for j in np.linspace(i,i+length-1,16,dtype=int)]
  with torch.inference_mode():
   logits=model(**processor(sample,return_tensors='pt')).logits
   yield logits.softmax(-1)[0,0].item(),i/8
def decide(scores):
    if not scores or not all(math.isfinite(s) and 0<=s<=1 for s,t in scores):
        raise ValueError('No usable model scores.')
    peak=max(scores)
    pairs=[(min(a,b),t) for (a,t),(b,_) in zip(scores,scores[1:])]
    if pairs and max(pairs)[0]>=.85:
        return 'Fight',*max(pairs)
    return ('Review' if peak[0]>=.5 else 'Non-fight'),*peak

def self_test():
 if not ready():
  print('Downloading VideoMAE weights for first use...',flush=True)
  load(True)
  load.cache_clear()
 import torch
 processor,model=load()
 with torch.inference_mode():
  import numpy as np
  batch=processor([np.zeros((224,224,3),dtype=np.uint8) for _ in range(16)],return_tensors='pt')
  output=model(**batch).logits
 if tuple(output.shape)!=(1,2) or not torch.isfinite(output).all():
  raise RuntimeError('VideoMAE self-test failed')
 print('VideoMAE ready. Fight and NonFight labels verified.',flush=True)
