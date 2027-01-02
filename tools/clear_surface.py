"""Blender 5.3.1. Build the metre-scale Spielberg sample and bake diffuse bounce."""
from pathlib import Path
import bpy, numpy as np, json
from mathutils import Vector

assert bpy.app.background
P=Path.cwd()
out=P/'artifacts'/'clear'
scene=bpy.context.scene
for item in list(scene.objects):
    bpy.data.objects.remove(item,do_unlink=True)
scene.render.engine='CYCLES'
scene.render.threads_mode='FIXED'
scene.render.threads=5
scene.cycles.samples=6
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=2
bpy.context.preferences.filepaths.save_version=0
def source(s):
    img=bpy.data.images.load(str(out/('Asphalt030_1K-JPG_'+s+'.jpg')))
    if s!='Color': img.colorspace_settings.name="Non-Color"
    img.pack()
    return img
def get(img):
    return np.array(img.pixels[:],np.float32).reshape(1024,1024,4)
def packed(values,name,raw):
    img=bpy.data.images.new(name,width=1024,height=1024,alpha=False)
    if raw: img.colorspace_settings.name='Non-Color'
    img.pixels.foreach_set(values.ravel())
    img.pack()
    return img
def mat(name,col,rough=.78):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value=(*col,1)
    bs.inputs['Roughness'].default_value=rough
    return m,bs
def ribbon(name,left,right,h0,h1,m,length=44):
    verts=[(left,-length/2,h0),(right,-length/2,h1),(right,length/2,h1),(left,length/2,h0)]
    g=bpy.data.meshes.new(name)
    g.from_pydata(verts,[],[(0,1,2,3)])
    uv=g.uv_layers.new(name='Surface')
    for k,val in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[k].uv=val
    o=bpy.data.objects.new(name,g)
    scene.collection.objects.link(o)
    g.materials.append(m)
    return o
def texture(m,img):
    node=m.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=img
    return node
sky=bpy.data.images.load(str(out/'kloofendal_48d_partly_cloudy_puresky_2k.hdr'))
sky.pack()
world=scene.world
world.use_nodes=True
env=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image=sky
background=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
world.node_tree.links.new(env.outputs['Color'],background.inputs['Color'])
background.inputs['Strength'].default_value=.45
bpy.ops.object.light_add(type='SUN')
sun=bpy.context.object
sun.data.energy=3.4
sun.rotation_euler=Vector((-130,-65,-150)).to_track_quat('-Z','Y').to_euler()
sun.data.angle=.07
road,bs=mat('Photogrammetry • 2.2 m asphalt',(.095,.09,.085))
tarmac=ribbon('Asphalt030',-7,7,0,0,road)
barrier=mat('Concrete',(.42,.42,.39))[0]
verge=mat('Grass',(.092,.164,.048))[0]
white=mat('Enamel white',(.83,.81,.75))[0]
red=mat('Vermilion',(.59,.016,.009))[0]
# The same rolled cross section is swept along the game centreline.
profile=[(0,.016),(.04,.022),(.12,.033),(.7,.042),(.88,.037),(.98,.024),(1,.019)]
for side in [-1,1]:
    def ledge(name,a,b,z,Z,m):
        return ribbon(name,a if side>0 else -b,b if side>0 else -a,z if side>0 else Z,Z if side>0 else z,m)
    ledge('Verge',7,9.6,-.032,-.032,verge)
    ledge('Wall',9.6,9.62,0,1.12,barrier)
    ledge('Line',6.82,7.01,.016,.016,white)
    for j in range(11):
        for (a,h),(b,k) in zip(profile,profile[1:]):
            o=ledge('Kerb',7+a*.85,7+b*.85,h,k,red if j%2 else white)
            o.scale.y=4/44
            o.location.y=-20+4*j
# Sample indirect irradiance over the width of the corridor. Average the
# centre 22 metres so the strip can repeat without longitudinal seams.
ind=bpy.data.images.new("Indirect irradiance",width=128,height=32,float_buffer=True)
dest=texture(road,ind)
road.node_tree.nodes.active=dest
bpy.ops.object.select_all(action='DESELECT')
tarmac.select_set(True)
bpy.context.view_layer.objects.active=tarmac
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'INDIRECT'},margin=0)
bounce=np.array(ind.pixels[:],np.float32).reshape(32,128,4)[8:24,:,:3].mean(axis=0)
ind.pack()
print('Indirect light',bounce.min(),bounce.max(),flush=True)
assert np.isfinite(bounce).all() and bounce.max()>0
profile_light=np.array([np.convolve(np.pad(row,(3,3),mode='edge'),np.ones(7)/7,mode='valid') for row in bounce.T]).T
data=dict(bounce=np.round(profile_light,5).tolist(),kerb=profile)
(P/'assets'/'spielberg-light.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
# Pack linear AO into the diffuse and height / roughness into R / G.
base=get(source('Color'))
base[:,:,:3]*=np.array([.285,.292,.365])*get(source('AmbientOcclusion'))[:,:,:1]
base[:,:,:3]=np.clip((base[:,:,:3]-.09)*1.62+.087,.013,.26)
# Compress the sky to a lighting probe and preserve its high range.
probe=sky.copy()
probe.scale(512,256)
probe.file_format='HDR'
probe.filepath_raw=str(P/'assets'/'spielberg-sun.hdr')
probe.save()
detail=get(source('Displacement'))
detail[:,:,1]=get(source('Roughness'))[:,:,0]
detail[:,:,2]=detail[:,:,0]  # glTF preserves blue alongside roughness
color=texture(road,packed(base,'Aggregate',False))
orm=texture(road,packed(detail,'Height roughness',True))
normal=texture(road,source('NormalGL'))
# Keep a sharp 2K cloud layer for the dome in the same compressed GLB.
skyPixels=np.array(sky.pixels[:],np.float32).reshape(1024,2048,4)
skyPixels[:,:,:3]=skyPixels[:,:,:3]/(.58+skyPixels[:,:,:3])
skyPixels[:,:,3]=1
skyImage=bpy.data.images.new('Clouds',width=2048,height=1024,alpha=False)
skyImage.pixels.foreach_set(skyPixels.ravel())
skyImage.pack()
clouds,cb=mat('Dome',(.5,.5,.5))
ct=texture(clouds,skyImage)
clouds.node_tree.links.new(ct.outputs['Color'],cb.inputs['Base Color'])
dome=ribbon('Clouds',-1,1,-1,-1,clouds,2)
dome.select_set(True)
dome.hide_render=True
nodes=road.node_tree.nodes
link=road.node_tree.links.new
split=nodes.new('ShaderNodeSeparateColor')
nm=nodes.new('ShaderNodeNormalMap')
nm.inputs['Strength'].default_value=.62
link(normal.outputs[0],nm.inputs['Color'])
link(nm.outputs[0],bs.inputs['Normal'])
link(color.outputs[0],bs.inputs['Base Color'])
link(orm.outputs[0],split.inputs[0])
link(split.outputs[1],bs.inputs['Roughness'])
link(split.outputs[2],bs.inputs['Metallic'])
for v in tarmac.data.uv_layers[0].data:
    v.uv.x*=14/2.2
    v.uv.y*=20
bpy.ops.export_scene.gltf(filepath=str(out/'surface.glb'),export_format='GLB',export_yup=True,use_selection=True,export_animations=False,export_copyright="Asphalt 030, ambientCG, CC0, adapted for ApexLab")
road.node_tree.links.remove(bs.inputs['Metallic'].links[0])
bs.inputs['Metallic'].default_value=0
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
scene.render.resolution_x=940
scene.render.resolution_y=560
scene.render.resolution_percentage=100
cam.data.lens=32
for name,loc,focus in [('front',(0,-15,1.9),(0,0,0)),('side',(5.8,1,1.1),(7.2,1,0)),('three-quarter',(6,-5,.72),(7,0,0))]:
    cam.location=loc
    cam.rotation_euler=(Vector(focus)-cam.location).to_track_quat('-Z','Y').to_euler()
    if name=='front':
        bpy.ops.wm.save_as_mainfile(filepath=str(P/'art_source'/'spielberg-clear.blend'),compress=True)
    scene.render.filepath=str(out/('strip-'+name+'.png'))
    bpy.ops.render.render(write_still=True)
