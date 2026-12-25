"""Run with Python 3.11, bpy 4.3.0 and numpy<2 from the repository root."""
from pathlib import Path
import bpy
from mathutils import Vector

out = Path("public/studio-v2").resolve()
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 32
s.cycles.use_denoising = True
s.cycles.max_bounces = 5

def material(name, gray, metal=0, rough=.4):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (gray,gray,gray,1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    return m

silver = material('satin',.52,.68,.39)
black = material('rubber',.005,0,.61)
cap = material('graphite',.015,.06,.38)
milk = material('porcelain',.85,.08,.32)
bright = material('turned',.68,.94,.23)
orange = material('signal',.29)
orange.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.96,.046,.003,1)

# Author in decimetres, using the same X and forward Z as the browser.
def part(name, m, x,z,y,w,d,h, bevel, sides=0):
    if sides:
        bpy.ops.mesh.primitive_cylinder_add(vertices=sides,radius=w/2,depth=h)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1)
        bpy.context.object.scale=(w,d,h)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o=bpy.context.object
    o.name=name
    o.location=(x,-z,y)
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    b=o.modifiers.new('Edge roll','BEVEL')
    b.width=bevel
    b.segments=5 if sides<256 else 3
    b.harden_normals=True
    n=o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    n.keep_sharp=True
    return o

def disc(name,m,x,z,y,r,h,b,n=160):
    return part(name,m,x,z,y,2*r,2*r,h,b,n)

deck=part('deck',silver,.26,0,-.123,4.06,3.48,.246,.057)
part('seal',black,.26,0,-.255,4.012,3.432,.025,.011)
part('base',silver,.26,0,-.31,4,3.42,.095,.04)
disc('mat',black,0,0,.04,1.566,.078,.009,512)
disc('rim',bright,0,0,.111,1.578,.095,.009,512)
disc('record',black,0,0,.171,1.545,.026,.005,512)
for i,x in enumerate([1.26,1.63,2.0]):
    part('socket'+str(i),black,x,1.36,.004,.33,.33,.013,.005)
    part('key'+str(i),orange if i==2 else cap,x,1.36,.048,.309,.309,.099,.021)
    if i: disc('led'+str(i),black,x-.117,1.104,.002,.017,.006,.002,48)
disc('well',black,1.95,.54,.003,.208,.008,.003)
disc('dial',milk,1.95,.54,.045,.198,.084,.012)
disc('grip',milk,1.95,.54,.143,.11,.117,.011)
disc('indicator',orange,1.95,.468,.202,.012,.003,.001,48)
# Stationary gimbal pedestal and fork, with a common pivot for the moving assembly.
disc('mount',black,1.9,-1,.035,.245,.07,.012)
disc('bearing',cap,1.9,-1,.145,.184,.155,.012)
disc('trim',bright,1.9,-1,.217,.168,.012,.004)
disc('rest',black,1.72,0,.025,.078,.05,.007)
disc('post',cap,1.72,0,.183,.033,.285,.004,64)
part('cradle',black,1.72,0,.335,.132,.072,.032,.008)
for dx in [-.052,.052]:
    part('clip',cap,1.72+dx,0,.369,.024,.067,.065,.009)
def shaft(name,m,z,r,h,b):
    o=disc('arm_'+name,m,1.9,z,.33,r,h,b,80)
    o.rotation_euler.x=1.57079633
shaft('tube',cap,-.155,.033,2.44,.004)
shaft('mass',cap,-1.303,.128,.202,.012)
shaft('band',bright,-1.36,.129,.012,.003)
shaft('sleeve',black,.855,.044,.15,.005)
shaft('collar',bright,.81,.045,.027,.003)
part('arm_joint',cap,1.9,-1,.329,.269,.235,.215,.039)
disc('arm_marker',orange,1.9,-1,.437,.023,.003,.001,48)
part('arm_shell',cap,1.9,.968,.315,.145,.28,.066,.016)
part('arm_cart',black,1.9,1.002,.258,.112,.18,.06,.009)
part('arm_tip',orange,1.9,1.018,.22,.102,.143,.024,.004)
disc('arm_stylus',bright,1.9,1.04,.197,.005,.024,.001,32)
part('arm_lift',cap,2.025,.952,.318,.15,.035,.027,.006)
for i,x in enumerate([1.862,1.938]):
    disc('arm_screw'+str(i),bright,x,1.01,.349,.014,.006,.001,40)
    part('arm_slot'+str(i),black,x,1.01,.352,.022,.004,.002,.0005)
bpy.ops.export_scene.gltf(filepath=str(out/'controls.glb'),export_apply=True,export_texcoords=False,export_tangents=False)
# Orthographic receiver pass. Hide occluders from primary rays only so
# Cycles still integrates their shadows and bounced light on the panel.
# Warm floor and plaster returns outside the frame for interreflection.
wood=material('oak',.22)
wood.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.33,.13,.043,1)
part('floor',wood,0,0,-.48,15,14,.18,.01)
part('wall',milk,0,-4,3,14,.1,7,.01)
part('return',milk,4,0,3,.1,14,7,.01)
for o in s.objects:
    if o.name.startswith('arm_'): o.hide_render=True
    if o!=deck: o.visible_camera=False
diffuse=material('receiver',.65)
diffuse.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
deck.data.materials[0]=diffuse
s.world=bpy.data.worlds.new('Studio')
s.world.use_nodes=True
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.15,.143,.14,1)
for pos,energy,size in [((-2,3,3),580,2.15),((4,-1,3),38,3)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    l=bpy.context.object
    l.data.energy=energy
    l.data.size=size
    l.rotation_euler=(Vector((1,-.8,0))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(.26,0,6))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=4.06
s.render.resolution_x=1792
s.render.resolution_y=1536
s.render.resolution_percentage=100
s.view_settings.view_transform='Standard'
s.view_settings.exposure=-.7
s.render.image_settings.color_mode='BW'
layer=s.view_layers[0]
layer.use_pass_diffuse_indirect=True
layer.use_pass_diffuse_direct=True
layer.use_pass_ambient_occlusion=True
s.use_nodes=True
nodes=s.node_tree.nodes
layers=nodes.get("Render Layers")
for key,name in [('DiffInd','indirect'),('DiffDir','direct'),('AO','occlusion')]:
    output=nodes.new('CompositorNodeOutputFile')
    output.base_path=str(out)
    output.file_slots[0].path=name
    output.format.file_format='PNG'
    output.format.color_mode='BW' if key=='AO' else 'RGB'
    s.node_tree.links.new(layers.outputs[key],output.inputs[0])
s.view_settings.exposure=0
s.render.resolution_x=1344
s.render.resolution_y=1152
bpy.ops.render.render()
