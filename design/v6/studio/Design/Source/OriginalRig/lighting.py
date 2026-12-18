import bpy,os
from pathlib import Path
os.chdir(Path(__file__).resolve().parent.parent)
bpy.ops.wm.open_mainfile(filepath=str(Path('Studio/Arman.blend').resolve()))
s=bpy.context.scene;s.frame_set(1)
s.render.resolution_x=s.render.resolution_y=640;s.cycles.samples=40
def render(name):
 s.render.filepath=str(Path('Review/'+name+'.png').resolve())
 bpy.ops.render.render(write_still=True)
s.camera.data.type='PERSP';s.camera.data.lens=80
s.camera.location.y=-4.8
render('Perspective80')
s.camera.data.type='ORTHO';s.camera.location.y=-4.
for l in bpy.data.lights:l.energy=0
bpy.data.worlds['Ivory studio'].node_tree.nodes.get('Background').inputs[1].default_value=.97
render('Ambient')
