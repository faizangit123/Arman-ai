import bpy,os,math,json
from pathlib import Path
p=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(p/'Studio/Arman.blend'))
s=bpy.context.scene
print('FPS',s.render.fps)
x=bpy.data.texts['Select_clip.py'].as_string()
out=[]
for a in json.loads((p/'Motion/clips.json').read_text()):
 name=a['name']
 exec(x.replace('clip="Ready"','clip="'+name+'"'),{})
 s.frame_set(1+round(a['seconds']*25*.28))
 vals=[round(k.value,3) for k in bpy.data.objects['eye_L'].data.shape_keys.key_blocks[1:]]
 print(name,vals,tuple(round(v,3) for v in bpy.data.objects['body_control'].location))
 out.append(dict(name=name,last=s.frame_end,left=vals))
 if name=='Happy':assert vals[1]>.98
 if name=='Sleeping':assert vals[0]>.98
assert len(out)==25
for i in range(3):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.context.scene.render.fps=25
 bpy.ops.import_scene.gltf(filepath=str(p/'Model'/('Arman_LOD%d.glb'%i)),import_shading='NORMALS')
 print('LOD',i,len(bpy.data.meshes),len(bpy.data.actions))
 assert len(bpy.data.meshes)==7 and len(bpy.data.actions)==200
 assert all(img.packed_file for img in bpy.data.images if img.type=='IMAGE')
print('PASS')
