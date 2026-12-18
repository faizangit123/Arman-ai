"""Rebuild from the approved body measurements. Python 3, NumPy and SciPy."""
from pathlib import Path
import math, numpy as np, json, struct, os
from scipy.spatial.transform import Rotation
from scipy.interpolate import CubicSpline
os.chdir(Path(__file__).resolve().parent)
root=Path('..')
D=769.; center=np.array([765.,1321.5])
profile=np.load('measure.npy')
# Fit smooth cross sections to the measured left and right edges.
xx=np.array([0,5,15,35,65,90,120,160,205,270,325,375,425,475,510,550,600,650,700,725,745,760,765,769])
mid=CubicSpline(xx/D,profile[0,xx])
q=xx[1:-1]/D
factor=profile[1,xx[1:-1]]/np.sqrt(q*(1-q))
factor[-4:]=[1.078,1.081,1.077,1.075]
factor[0]=.656
width=CubicSpline(np.r_[0,q,1],np.r_[.643,factor,1.073])
def section(t):
 rx=width(t)*np.sqrt(np.maximum(0.,t*(1-t)))
 return mid(t),rx,rx*.94,.02*np.exp(-((t-.12)/.17)**2)
def surface(x,y):
 c,r,dep,z=section(.5-y)
 return z+dep*np.sqrt(np.maximum(.01,1-((x-c)/r)**2))
def geo(n,m):
 a,b=np.meshgrid(np.arange(n)*2*np.pi/n,np.linspace(0,np.pi,m+1)[1:-1])
 a=np.r_[0,a.ravel(),0]; b=np.r_[0,b.ravel(),np.pi]
 tri=[]
 for k in range(n):
  u=k+1;v=(k+1)%n+1
  tri.append([0,u,v])
  for j in range(m-2):
   tri+=[[u,u+n,v],[v,u+n,v+n]];u+=n;v+=n
  tri.append([u,len(a)-1,v])
 return np.stack([np.sin(a)*np.sin(b),np.cos(b),np.cos(a)*np.sin(b)],-1),np.array(tri)
def norms(p,tri):
 a,b,c=p[tri.T]; fs=np.cross(b-a,c-a); ns=np.zeros_like(p)
 for i in tri.T:np.add.at(ns,i,fs)
 return ns/np.maximum(1e-12,np.linalg.norm(ns,axis=1)[:,None])
def body(v,flex=0,bend=0):
 x,y,z=v.T;t=.5-.5*y
 c,r,d,off=section(t);w=np.maximum(0,1-t/.31)**2
 return np.stack([c+x*width(t)*.5+flex*.058*w,y*.5-bend*.042*w,off+z*width(t)*.47+.022*bend*w],-1)
eyes=[(-85.5/D,68/D,.0553,.0826,.22),(89/D,41.5/D,.0559,.0845,.071)]
def lens(v,side,shut=0,beam=0,squint=0,focus=0,low=0):
 x,y,z=v.T;cx,cy,rx,ry,slant=eyes[side]
 sy=1-.915*shut-.846*beam-.39*squint-.23*focus-.25*low
 dx=rx*x+slant*ry*y*sy
 dy=y*ry*sy-rx*x*slant*.43*sy+(x*x-.36)*(.024*shut-.037*beam)+(x*(1 if side else -1))*(.019*focus-.019*low)
 h=surface(cx+dx,cy+dy)-surface(cx,cy)
 return np.stack([dx,dy,h+.0015+.024*z*(1-.79*shut-.70*beam-.21*squint)],-1)
sats=np.array([[-404/D,200.5/D,.05],[264.5/D,471/D,-.14],[406.5/D,237.5/D,-.04]])
radii=[61/D,54.5/D,57.75/D]
colors=['EC7249','111111','B86C52','E47454','E7CAB6','FFFFFF']
rough=[.45,.058,.50,.45,.48,1]
def lin(c):
 c=np.array(list(bytes.fromhex(c)))/255
 return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4).tolist()
def buf(data):
 while len(binary)%4:binary.append(0)
 g['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(data)));binary.extend(data)
 return len(g['bufferViews'])-1
def acc(a,kind='',bounds=False):
 a=np.asarray(a,dtype='<u2' if kind=='idx' else '<f4')
 k=['','SCALAR','VEC2','VEC3','VEC4'][1 if a.ndim==1 else a.shape[1]]
 spec=dict(bufferView=buf(a.tobytes()),componentType=5123 if kind=='idx' else 5126,count=len(a),type=k)
 if bounds:spec.update(min=np.atleast_1d(a.min(axis=0)).tolist(),max=np.atleast_1d(a.max(axis=0)).tolist())
 g['accessors'].append(spec)
 return len(g['accessors'])-1
def node(name,parent=0,**kw):
 i=len(g['nodes']);g['nodes'].append(dict(name=name,**kw))
 if i:g['nodes'][parent].setdefault('children',[]).append(i)
 return i
def mesh(name,p,f,mat,par,pos,targets={},uv=None):
 ns=norms(p,f)
 if mat<5:
  assert np.mean(np.sum((p-p.mean(0))*ns,axis=1))>0
 attr=dict(POSITION=acc(p,bounds=True),NORMAL=acc(ns))
 if uv is not None:attr['TEXCOORD_0']=acc(uv)
 pr=dict(attributes=attr,indices=acc(f.flatten(),'idx'),material=mat)
 m=dict(name=name,primitives=[pr])
 if targets:
  m.update(weights=[0.]*len(targets),extras=dict(targetNames=list(targets)))
  pr['targets']=[dict(POSITION=acc(t-p,bounds=True),NORMAL=acc(norms(t,f)-ns)) for t in targets.values()]
 idx=len(g['meshes']);g['meshes'].append(m)
 return node(name,par,mesh=idx,translation=list(pos))
def build(lod):
 global binary,g
 binary=bytearray()
 g={k:[] for k in 'nodes meshes accessors bufferViews materials animations'.split()}
 g.update(asset=dict(version='2.0',generator='Arman AI • Character Studio 1.0'),scene=0,scenes=[dict(name='Arman',nodes=[0])],extensionsUsed=['KHR_materials_unlit','KHR_materials_clearcoat'])
 node('arman_root');node('body_control')
 for j,name in enumerate(['Coral clay','Obsidian','Terracotta','Coral satellite','Cream peach','Ground shadow']):
  pbr=dict(baseColorFactor=lin(colors[j])+[1],metallicFactor=0,roughnessFactor=rough[j])
  mat=dict(name=name,pbrMetallicRoughness=pbr)
  if j==1:mat['extensions']=dict(KHR_materials_clearcoat=dict(clearcoatFactor=1.,clearcoatRoughnessFactor=.04))
  if j==5:
   g['images']=[dict(bufferView=buf(Path('C02_07_ground_shadow.png').read_bytes()),mimeType='image/png',name='C02 ground')]
   g['textures']=[dict(source=0,sampler=0)];g['samplers']=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)]
   mat.update(doubleSided=True,alphaMode='BLEND',extensions=dict(KHR_materials_unlit={}))
   pbr['baseColorTexture']=dict(index=0)
  g['materials'].append(mat)
 v,f=geo(*[(88,72),(60,46),(40,30)][lod])
 mesh('arman_body',body(v),f,0,1,[0,0,0],{'Crest_L':body(v,-1),'Crest_R':body(v,1),'Crest_Dip':body(v,0,1)})
 v,f=geo(*[(36,24),(28,18),(20,12)][lod])
 for j,(cx,cy,*_) in enumerate(eyes):
  shape={k:lens(v,j,**{k:1}) for k in ['shut','beam','squint','focus','low']}
  mesh(['eye_L','eye_R'][j],lens(v,j),f,1,1,[cx,cy,surface(cx,cy)],shape)
 v,f=geo(*[(32,20),(24,14),(16,10)][lod])
 for i in range(3):mesh('sphere_'+'ABC'[i],v*radii[i],f,2+i,0,sats[i])
 # UV range is the original shadow's visible strip plus transparent padding.
 uv=np.array([[130,1580],[1529,1580],[1529,2050],[130,2050]],float)
 p=np.zeros((4,3));p[:,:2]=(uv-[868,1838])*[1/D,-1/D]
 mesh('ground_shadow',p,np.array([[0,2,1],[0,3,2]]),5,0,[103/D,-516.5/D,-.56],uv=uv/[1530,2720])
 for name,dur in durations.items():clip(name,dur)
 g['buffers']=[dict(byteLength=len(binary))]
 h=json.dumps(g,separators=(',',':')).encode();h+=b' '*(-len(h)%4);binary.extend(b'\0'*(-len(binary)%4))
 blob=struct.pack('<4sIII4s',b'glTF',2,28+len(h)+len(binary),len(h),b'JSON')
 dest=root/'Model'/f'Arman_LOD{lod}.glb'
 dest.write_bytes(blob+h+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
 print(dest, dest.stat().st_size)
# Pitch, yaw, roll in degrees. Elevation, stretch, lids, satellite spread.
states={
 'Ready':(0,0,0,0,0,'open',0,1),
 'Listening':(4,2,-4,.024,.028,'open',0,1.05),
 'Understanding':(7,-2,4,.006,-.025,'squint',.52,.97),
 'Curious':(-4,9,-11,.024,.018,'wink',.92,.96),
 'Thinking':(-8,10,-5,.038,.01,'squint',.25,1.05),
 'Reasoning':(4,-6,6,-.01,-.023,'focus',.83,1.04),
 'Planning':(-3,-8,3,.045,.022,'squint',.42,.99),
 'Speaking':(-3,3,-2,.02,.01,'beam',.70,1.03),
 'Executing':(2,0,0,.048,.04,'focus',.4,1.04),
 'Awaiting_approval':(4,-3,5,-.008,-.025,'low',.56,.95),
 'Completed':(-3,2,5,.044,.028,'beam',1,1.08),
 'Happy':(-6,-4,-6,.063,.04,'beam',1,1.06),
 'Interrupted':(-7,0,-4,.018,.057,'open',0,1.09),
 'Paused':(0,0,0,-.035,-.048,'squint',.68,.94),
 'Confused':(-2,-9,10,.003,-.02,'wink',.75,.98),
 'Concerned':(5,1,-5,-.027,-.042,'low',.93,.97),
 'Error_recovery':(8,-2,3,-.045,-.064,'low',1,.94),
 'Sleeping':(8,-5,-8,-.076,-.096,'shut',1,.95),
 'Waking':(-6,2,4,.048,.058,'beam',.69,1.045),
 'Touch':(0,-6,9,.01,-.04,'wink',1,1.055),
 'Blink':(0,0,0,0,0,'shut',1,1),
 'Gaze':(-2,14,0,.006,0,'open',0,1),
 'Tired':(6,-3,-6,-.043,-.05,'squint',1,.95),
 'Alert':(-5,0,0,.044,.062,'open',0,1.07),
 'Turntable':(0,0,0,0,0,'open',0,1)}
durations={k:{'Ready':3.2,'Thinking':2.4,'Planning':2.4,'Touch':.8,'Interrupted':.4,'Blink':.24,'Sleeping':4.,'Turntable':6.,'Listening':2.4,'Speaking':2.4}.get(k,1.6) for k in states}
def smooth(x):
 x=max(0.,min(x,1.));return x*x*(3-2*x)
def pose(name,t):
 t=max(0,min(t,durations[name]));u=t/durations[name];w=math.tau*u;s=math.sin(w);c=math.cos(w)
 pitch,yaw,roll,h,squint,mode,exp,spread=states[name]
 a=1.;bounce=0;flex=0;blink=0;wave=0
 if name=='Ready':
  h=.026*s;squint=.017*math.sin(w-.32)+.00535;roll=1.3*s;pitch=1.4*math.sin(w*2);yaw=2.2*math.sin(w)
  blink=smooth(1-abs(t-2.23)/.103)
 if name=='Turntable':yaw=360*u
 if name in ['Listening','Speaking','Executing']:
  wave=(.5-.5*math.cos(w*5))*(.68+.32*math.sin(w*3))
  h+=.013*s+.009*wave;squint+=.022*wave;roll+=1.8*s;pitch+=2.8*wave
  if name=='Speaking':exp=.24+.71*wave
 if name in ['Thinking','Reasoning','Planning','Gaze']:
  yaw+=6*s;pitch-=2*math.sin(2*w);h+=.012*s;flex=.28*math.sin(w)
 if name in ['Understanding','Concerned','Error_recovery','Awaiting_approval','Confused','Curious','Tired','Waking','Alert']:
  pitch-=3*c;roll+=1.8*s;h+=.011*s
 if name in ['Completed','Happy']:
  h+=.032*s;squint+=.054*math.sin(w*2);roll+=3.7*s
 if name=='Sleeping':h+=.007*s;squint+=.017*s
 if name=='Blink':a=smooth(1-abs(u-.44)/.44)
 if name in ['Touch','Interrupted']:
  a=smooth(u/.18)*(1-smooth((u-.32)/.61))
  bounce=math.sin((u-.18)*math.tau*1.28)*math.exp(-max(0,u-.18)*3.2)*smooth(u/.18)*(1-smooth((u-.85)/.15))
  h=(-.07 if name=='Touch' else -.028)*a+.126*bounce
  squint=-.123*a+.193*bounce
  roll=roll*a-11*bounce;pitch=pitch*a; yaw=yaw*a;flex=-.82*a+.48*bounce
 scale=1+squint
 res={(1,'translation'):[0,h,0],(1,'rotation'):Rotation.from_euler('xyz',[pitch,yaw,roll],degrees=True).as_quat(),(1,'scale'):[scale**-.5,scale,scale**-.5],(2,'weights'):[max(0,-flex),max(0,flex),max(0,-squint*4)]}
 for i in range(2):
  E=[blink,0,0,0,0]
  if mode=='wink':E[0 if name=='Touch' else 2]=exp*a if i==(0 if name=='Confused' else 1) else 0.
  elif mode!='open':E[['shut','beam','squint','focus','low'].index(mode)]=exp*a
  res[3+i,'weights']=E
 for i,p in enumerate(sats):
  phase=[.25,2.25,4.32][i]; amp=(0 if name in ['Turntable','Blink','Paused'] else (.27 if name=='Sleeping' else 1))
  if name in ['Touch','Interrupted']:amp=a
  d=w+phase; fl=math.sin(d)-math.sin(phase);fr=math.cos(d)-math.cos(phase)
  dv=np.array([.016*fr,.026*fl,.033*fr])*amp
  if name in ['Planning','Thinking','Executing']:
   dv+=np.array([-.020*fl,.017*fr,.066*fl])
  if name=='Listening':dv+=np.array([.009*fr,.012*wave,.018*fl])
  dv[1]+=.52*h
  res[5+i,'translation']=p*(1+(spread-1)*a)+dv
 res[8,'scale']=[1+h*.88,1+h*1.20,1]
 return res
def clip(name,dur):
 # glTF LINEAR tracks use extra samples during blinks and transient motion.
 times=np.linspace(0,dur,round(dur*(50 if dur<1 else 25))+1);samples=[pose(name,t) for t in times]
 ti=acc(times,bounds=True);ss=[];ch=[]
 for (k,key) in samples[0]:
  vals=np.array([r[k,key] for r in samples])
  if key=='rotation':
   for j in range(1,len(vals)):
    if vals[j-1]@vals[j]<0:vals[j]*=-1
  if key=='weights':vals=vals.ravel()
  ch.append(dict(sampler=len(ss),target=dict(node=k,path=key)))
  ss.append(dict(input=ti,output=acc(vals),interpolation='LINEAR'))
 g['animations'].append(dict(name=name,channels=ch,samplers=ss))
if __name__=='__main__':
 for level in range(3):build(level)
 (root/'Motion'/'clips.json').write_text(json.dumps([dict(name=k,seconds=v,loop=k not in ['Touch','Blink','Interrupted'],source='keyframes') for k,v in durations.items()],indent=2))
