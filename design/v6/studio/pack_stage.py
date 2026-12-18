"""Serialize private stage data at preparation time. Big-endian header and samples."""
import json,struct,shutil
from pathlib import Path
def pack(root,assets):
 dst=assets/'arman6'
 dst.mkdir()
 for name in ['studio.vert','studio.frag']:
  shutil.copyfile(root/'Viewer'/name,dst/name)
 plane=dict(xyz=[-1,-1,0,0,0,1,1,-1,0,0,0,1,1,1,0,0,0,1,-1,1,0,0,0,1],index=[0,1,2,0,2,3],center=[0,0,0])
 meshes=[plane,*json.loads((root/'Design/mesh.json').read_text())]
 with (dst/'stage.bin').open('wb') as f:
  def write(fmt,*args):f.write(struct.pack('>'+fmt,*args))
  tracks=sorted((root/'Design/Tracks').glob('*.json'))
  write('II',0x41524d36,len(tracks))
  for path in tracks:
   data=json.loads(path.read_bytes())['frames']
   key=path.stem.encode('ascii')
   write('H',len(key));f.write(key);write('I',len(data))
   for row in data:write('23f',*row)
  write('I',len(meshes))
  for mesh in meshes:
   write('3f',*mesh['center'])
   for key,fmt in [('xyz','f'),('index','H')]:
    seq=mesh[key];write('I',len(seq));write(str(len(seq))+fmt,*seq)
