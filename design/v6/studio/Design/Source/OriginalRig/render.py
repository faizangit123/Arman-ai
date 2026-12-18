"""Evaluate GLB animation tracks and render triangles using preview.cpp.
Run from package directory after building Source/studio.so. No UI or external assets."""
import numpy as np,ctypes as ct,json,struct,subprocess as sp,sys,os
from scipy.spatial.transform import Rotation
from pathlib import Path
from PIL import Image
from io import BytesIO
base=Path(__file__).resolve().parent.parent
os.chdir(base)
lib=ct.CDLL(str(base/'Source/studio.so')); ptr=ct.c_void_p
def point(x):return ptr(x.ctypes.data)
def load(level):
 global g,data,parts,shadow,clips
 blob=Path('Model/Arman_LOD%d.glb'%level).read_bytes()
 magic,ver,size,n,tag=struct.unpack('<4sIII4s',blob[:20]);assert size==len(blob) and magic==b'glTF' and ver==2
 g=json.loads(blob[20:20+n]);data=blob[28+n:]
 def buf(i):
  v=g['bufferViews'][i];return data[v['byteOffset']:v['byteOffset']+v['byteLength']]
 def a(i):
  acc=g['accessors'][i];return np.frombuffer(buf(acc['bufferView']),dtype='<f4' if acc['componentType']==5126 else '<u2').reshape(acc['count'],-1)
 shadow=np.asarray(Image.open(BytesIO(buf(g['images'][0]['bufferView']))))
 parts={}
 for i,m in enumerate(g['meshes']):
  p=m['primitives'][0];t=a(p['indices']).reshape(-1,3)
  def get(name):
   return np.stack([a(k[name]) for k in [p['attributes']]+p.get('targets',[])])
  parts[i+2]=get('POSITION'),get('NORMAL'),t,p['material']
  assert t.max()<parts[i+2][0].shape[1] and np.isfinite(parts[i+2][0]).all()
 clips={}
 for act in g['animations']:
  tracks={}
  for ch in act['channels']:
   sm=act['samplers'][ch['sampler']];t=a(sm['input']).ravel()
   key=ch['target']
   vals=a(sm['output']).reshape(len(t),-1)
   assert np.isfinite(vals).all() and (np.diff(t)>0).all()
   tracks[key['node'],key['path']]=vals
  clips[act['name']]=(float(t[-1]),tracks)
 print('LOD',level,sum(len(p[2]) for p in parts.values()),'triangles',len(clips),'clips')
def pose(name,frac):
 tracks=clips[name][1];tm=frac*(len(tracks[1,'scale'])-1);idx=max(0,min(int(tm),len(tracks[1,'scale'])-2));u=tm-idx
 return {k:v[idx]*(1-u)+v[idx+1]*u for k,v in tracks.items()}
def blend(a,b,u):
 u=u*u*(3-2*u)
 return {k:a[k]*(1-u)+b[k]*u*(-1 if k[1]=='rotation' and a[k]@b[k]<0 else 1) for k in a}
def frame(d,W=960,detail=1):
 s=d[1,'scale'];loc=d[1,'translation'];R=Rotation.from_quat(d[1,'rotation']).as_matrix().astype('f')
 im=np.empty((W,W,3),'uint8');z=np.empty((W,W),'f')
 lib.scene(W,W,point(im),point(z),point(shadow),ct.c_float(d[8,'scale'][0]),ct.c_float(loc[1]))
 eye=np.zeros((2,10),'f')
 for i in (3,4):
  e=np.array(g['nodes'][i]['translation'],'f')
  eye[i-3,:3]=(e*s)@R.T+loc;eye[i-3,3:6]=R[:,0]/s[0];eye[i-3,6:9]=R[:,1]/s[1];eye[i-3,9]=max(0,1-d[i,'weights']@np.array([1.55,1.4,.7,.35,.35]))
 for i,(v,no,tr,mat) in parts.items():
  if i==8:continue
  if i<=4:
   weight=np.r_[1.,d[i,'weights']].astype('f')
   pos=(weight@v.reshape(len(v),-1)).reshape(-1,3);nor=(weight@no.reshape(len(no),-1)).reshape(-1,3)
   pos+=np.array(g['nodes'][i]['translation'],'f')
   pos=(pos*s)@R.T+loc;nor=(nor/s)@R.T
  else:
   pos=v[0]+d[i,'translation'];nor=no[0]
  pos=np.ascontiguousarray(pos,'f');nor=np.ascontiguousarray(nor,'f')
  lib.draw(W,W,point(im),point(z),mat,point(pos),point(nor),point(tr),len(tr),point(eye))
 return im
def stills():
 for i in [2,1,0]:
  load(i)
  pic=frame(pose('Ready',0),1440)
  sp.run(['magick','-size','1440x1440','-depth','8','rgb:-','-resize','720x720','Review/LOD%d.png'%i],input=pic.tobytes(),check=True)
 Path('Review/Poses').mkdir(exist_ok=True)
 for name in clips:
  frac={'Blink':.42,'Touch':.275,'Interrupted':.39,'Turntable':.25}.get(name,.28)
  pic=frame(pose(name,frac),1000)
  sp.run(['magick','-size','1000x1000','-depth','8','rgb:-','-resize','500x500','Review/Poses/'+name+'.png'],input=pic.tobytes(),check=True)
def movie():
 load(0)
 timeline=[('Ready',3.2),('Listening',2.4),('Thinking',2.4),('Speaking',2.4),('Touch',.8),('Happy',1.6),('Ready',.8),('Turntable',6.),('Ready',.8),('Sleeping',2.4),('Waking',1.6),('Ready',3.2)]
 W=1440
 cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{W}','-r','30','-i','-','-filter_threads','2','-vf','scale=900:900:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-threads','3','-preset','fast','-crf','15','-movflags','+faststart','Motion/Arman_Motion.mp4']
 proc=sp.Popen(cmd,stdin=sp.PIPE);prev=None;start=0
 for name,sec in timeline:
  print(round(start,2),name,flush=True);start+=sec;num=round(sec*30)
  for j in range(num):
   f=j/num;d=pose(name,f*f*(3-2*f) if name=='Turntable' else f)
   if prev is not None and j<12 and name not in ['Touch','Turntable']:
    q=prev.copy()
    if q[1,'rotation'][3]<0:q[1,'rotation']=-q[1,'rotation']
    d=blend(q,d,j/12)
   if name=='Touch' and j<5:d=blend(prev,d,j/5)
   proc.stdin.write(frame(d,W).tobytes())
  prev=pose(name,1.)
 proc.stdin.close();assert proc.wait()==0
if __name__=='__main__':(movie if 'movie' in sys.argv else stills)()
