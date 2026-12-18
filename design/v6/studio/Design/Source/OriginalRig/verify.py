from pathlib import Path
import math,io, json, numpy as np,struct,xml.etree.ElementTree as et,subprocess as sp
from PIL import Image
from scipy.spatial.transform import Rotation
def read(p):return json.loads(p.read_text())
d=Path(__file__).resolve().parent.parent
clips=read(d/'Motion/clips.json'); chapters=read(d/'Motion/chapters.json')
for f in list((d/'Brand').rglob('*.svg'))+list((d/'Brand').rglob('*.xml')):et.parse(f)
for suf,n in zip(['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'],[48,72,96,144,192]):
 for p in [(d/f'Brand/android/res/mipmap-{suf}/ic_arman.png'),(d/f'Brand/android/res/drawable-{suf}/arman_bubble.png')]:
  im=Image.open(p);assert im.size==(n,n) and im.mode=='RGBA'
for p,frames in [('Arman_Motion.mp4',828),('Clips.mp4',1206)]:
 f=d/'Motion'/p
 out=sp.check_output(['ffprobe','-v','error','-show_entries','stream=nb_frames','-of','csv=p=0',str(f)]);assert int(out.strip())==frames
 sp.run(['ffmpeg','-nostdin','-loglevel','error','-xerror','-i',str(f),'-f','null','-'],check=True)
for c in clips:
 a,b=chapters[c['name']];assert abs((b-a)-c['seconds'])<.001
 assert (d/'Review/Poses'/(c['name']+'.png')).exists()
print('Verified 2,034 frames, 25 clips and 10 Android raster sizes. SVG and XML parse successfully.')
from zipfile import ZipFile
orig=np.array(Image.open(io.BytesIO(ZipFile(d/'Approved/C02_Complete.zip').read('layers/C02_01_body_clean.png'))))[:,:,3]>127
for lod in range(3):
 raw=(d/f'Model/Arman_LOD{lod}.glb').read_bytes()
 magic,ver,size,n,tag=struct.unpack('<4sIII4s',raw[:20]);assert size==len(raw) and magic==b'glTF' and ver==2
 g=json.loads(raw[20:20+n]);data=raw[28+n:];assert len(g['animations'])==25
 def ac(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];start=v['byteOffset'];end=start+v['byteLength'];assert end<=len(data) and start%4==0
  x=np.frombuffer(data[start:end],dtype='float32' if a['componentType']==5126 else 'uint16').reshape(a['count'],-1)
  assert np.isfinite(x).all();return x
 for mesh in g['meshes']:
  pr=mesh['primitives'][0];t=ac(pr['indices']).reshape(-1,3)
  assert t.max()<len(ac(pr['attributes']['POSITION']))
  nrm=ac(pr['attributes']['NORMAL']);assert np.abs(np.linalg.norm(nrm,axis=1)-1).max()<1e-4
  if mesh['name']!='ground_shadow':
   edges=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]])
   _,counts=np.unique(np.sort(edges,axis=1),axis=0,return_counts=True);assert (counts==2).all()
 for a in g['animations']:
  for track in a['channels']:
   chan=track['target'];sam=a['samplers'][track['sampler']];t=ac(sam['input']);q=ac(sam['output'])
   assert np.all(np.diff(t.ravel())>0)
   if chan['path']=='rotation':assert np.max(abs(np.linalg.norm(q,axis=1)-1))<1e-5
   if chan['path']=='scale' and chan['node']==1:assert np.max(abs(q.prod(axis=1)-1))<1e-5
   if chan['path']=='weights':assert (q>=0).all() and (q<=1).all()
 p=g['meshes'][0]['primitives'][0];v=ac(p['attributes']['POSITION'])
 xs=np.unique(v[:,1])[::-1];left=np.array([v[v[:,1]==y,0].min() for y in xs]);right=np.array([v[v[:,1]==y,0].max() for y in xs])
 yy=(1321.5-(np.arange(2720)+.5))/769;xx=(np.arange(1530)+.5-765)/769
 lo=np.interp(yy,xs[::-1],left[::-1]);hi=np.interp(yy,xs[::-1],right[::-1])
 front=(xx[None,:]>=lo[:,None])&(xx[None,:]<=hi[:,None])
 print('LOD',lod,'silhouette IoU',round((front&orig).sum()/(front|orig).sum(),5),'dimensions',np.ptp(v,axis=0))
print('All geometric and animation checks passed.')
