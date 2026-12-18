"""Blender 4.3.2. Run from the package directory with blender -b -P Source/studio.py."""
import bpy,os,math,time
from mathutils import Vector
from pathlib import Path
os.chdir(Path(__file__).resolve().parent.parent)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.fps=25
bpy.ops.import_scene.gltf(filepath=str(Path('Model/Arman_LOD0.glb').resolve()),import_shading='NORMALS')
for o in bpy.data.objects:
 print('Object',o.name,tuple(o.location),o.animation_data and [t.name for t in o.animation_data.nla_tracks][:3])
print('Actions',len(bpy.data.actions))
s.render.engine='CYCLES';s.cycles.samples=112;s.cycles.use_denoising=False;s.cycles.max_bounces=3;s.cycles.diffuse_bounces=1
s.render.resolution_x=768;s.render.resolution_y=768;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.render.use_persistent_data=True
s.view_settings.view_transform='Standard'
def linear(rgb):return [((c/255+.055)/1.055)**2.4 for c in rgb]+[1.]
def aim(obj,pos,target=(0,0,0)):
 obj.location=pos;obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name,loc,intensity,size,ratio,color):
 d=bpy.data.lights.new(name,'AREA');d.energy=intensity;d.shape='RECTANGLE';d.size=size;d.size_y=size*ratio;d.color=color
 if name.startswith('Key'): d.shape='ELLIPSE'
 else:d.specular_factor=.12
 o=bpy.data.objects.new(name,d);s.collection.objects.link(o);aim(o,loc)
 return o
cam=bpy.data.cameras.new('Front alignment');cam.type='ORTHO';cam.ortho_scale=1.99;cam.lens=80
o=bpy.data.objects.new('Home camera',cam);s.collection.objects.link(o);aim(o,(0,-4,0),(0,0,0));s.camera=o
w=bpy.data.worlds.new('Ivory studio');w.use_nodes=True;s.world=w
nt=w.node_tree;n=nt.nodes;l=nt.links
bg=n.get('Background');bg.inputs[0].default_value=(1,.935,.88,1);bg.inputs[1].default_value=.57
mix=n.new('ShaderNodeMixShader');eye=n.new('ShaderNodeLightPath');vis=n.new('ShaderNodeBackground');vis.inputs[0].default_value=linear([250,245,236]);l.new(eye.outputs['Is Camera Ray'],mix.inputs[0]);l.new(bg.outputs[0],mix.inputs[1]);l.new(vis.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],n.get('World Output').inputs[0])

# Keep broad ambient fill off the glossy rays so the eye glass stays black.
flag=n.new('ShaderNodeMixShader');dark=n.new('ShaderNodeBackground');dark.inputs[0].default_value=(.017,.016,.015,1)
l.new(eye.outputs['Is Glossy Ray'],flag.inputs[0]);l.new(bg.outputs[0],flag.inputs[1]);l.new(dark.outputs[0],flag.inputs[2]);l.new(flag.outputs[0],mix.inputs[1])
light('Key · left softbox',(-1.47,-2.10,2.14),72,1.57,1.6,(1,.91,.835))
light('Fill · warm right',(2.36,-2.28,.89),24,2.4,1.1,(1,.83,.73))
light('Rim · rear right',(1.67,1.32,1.02),19,1.4,1.6,(1,.81,.73))
light('Bounce · lower left',(-1.2,-.5,-2.0),7,2.35,1,(1,.72,.61))
for m in bpy.data.materials:
 if not m.use_nodes:continue
 bs=m.node_tree.nodes.get('Principled BSDF')
 if not bs: continue
 if m.name=='Coral clay':
  bs.inputs['Subsurface Weight'].default_value=.055
  bs.inputs['Subsurface Scale'].default_value=.029
 if m.name!='Obsidian':bs.inputs['Specular IOR Level'].default_value=.32
for ob in bpy.data.objects:
 if ob.type=='EMPTY':ob.empty_display_size=.08
 if ob.name=='ground_shadow':ob.visible_shadow=False;ob.visible_diffuse=False;ob.visible_glossy=False
s.frame_start=1;s.frame_end=80;s.frame_set(1)
s.render.resolution_x=1024;s.render.resolution_y=1024
# Allow the complete hierarchy of object and morph tracks to be switched together.
tx=bpy.data.texts.new('Select_clip.py');tx.write('''import bpy
clip="Ready"  # replace with one of the clip names in Motion/clips.json, then Run Script
scene=bpy.context.scene
for owner in list(bpy.data.objects)+list(bpy.data.shape_keys):
    a=owner.animation_data
    if not a or not a.nla_tracks:continue
    if clip not in a.nla_tracks:raise ValueError(clip)
    a.action=None
    for t in a.nla_tracks:
        t.mute=(t.name!=clip)
        if t.name==clip:scene.frame_end=max(2,round(t.strips[0].frame_end)-1)
scene.frame_set(1)
''')
bpy.ops.file.pack_all()
s.render.filepath='//../Review/Hero.png'
bpy.ops.wm.save_as_mainfile(filepath=str(Path('Studio/Arman.blend').resolve()),compress=True)
s.render.filepath=str(Path('Review/Hero.png').resolve())
bpy.ops.render.render(write_still=True)
