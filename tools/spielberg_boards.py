"""Build the first-corner brake marker in a clean, headless Blender session."""
import math
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Run only in background Blender with --factory-startup")
scene=bpy.context.scene
for obj in list(scene.objects):
    bpy.data.objects.remove(obj,do_unlink=True)
base=Path.cwd()
out=base/'artifacts'/'phase2'/'boards'
out.mkdir(parents=True,exist_ok=True)
N=1024
tex=np.ones((N,N,4),dtype=np.float32)
# A single 1K print sheet. Preserve the bottom 96 pixels for the hardware.
rng=np.random.default_rng(12)
y,x=np.mgrid[0:300,0:960]
for i,word in enumerate(('150','100','50')):
    a=110+304*i
    face=tex[a:a+300,32:992,:3]
    face[:]=(.944,.948,.922)
    inset=np.minimum.reduce([x,959-x,y,299-y])
    face[inset<12]=(.08,.10,.128)
    face[(inset>=12)&(inset<16)]=(.62,.64,.67)
    face[(x>18)&(x<109)&(inset>18)]=(.85,.102,.05)
    for k in range(3-i):
        mask=(x>28)&(x<99)&(y-x*.41>63+47*k)&(y-x*.41<90+47*k)
        face[mask]=(.99,.99,.95)
    face[(x>899)&(x<937)&(inset>18)]=(.08,.10,.126)
    face[(x>912)&(x<925)&(y>44)&(y<255)]=(.95,.28,.035)
    for j,d in enumerate(word):
        # Heavy, forward-raked numerals with open counters and chamfered shoulders.
        X=x-(501+(j-(len(word)-1)*.5)*224)-(y-150)*.095
        Y=y-150
        if d=='0':
            u,v=abs(X),abs(Y)
            glyph=(u<94)&(v<112)&(u+v<179)&~((u<39)&(v<63)&(u+v<92))
        elif d=='5':
            glyph=((Y>61)&(Y<112)&(abs(X)<92))|((X>-92)&(X<-38)&(Y>0)&(Y<110))|((Y>-22)&(Y<26)&(X>-92)&(X<82)&(X+Y<89))|((Y<7)&(Y>-105)&(X>37)&(X<94)&(X-Y<178))|((Y<-61)&(Y>-112)&(X>-92)&(X<89)&(X-Y<178))
        else:
            glyph=((X>-14)&(X<49)&(abs(Y)<112))|((Y-X*.78>57)&(Y-X*.78<131)&(X>-80)&(X<23)&(Y<112))
        face[glyph]=(.024,.036,.052)
    # Streaks, recessed seam and baked contact falloff around the rivets.
    face*=1-.27*np.exp(-np.maximum(0,inset-12)[:,:,None]/7)
    for xx in (57,918):
        for yy in (35,265):
            r=np.hypot(x-xx,y-yy)
            face*=1-.64*np.exp(-r[:,:,None]/10)
            face[r<5]=(.56,.59,.60)
    face*=rng.normal(.986,.012,(1,960,1))*rng.normal(.985,.018,(300,960,1))
for i,c in enumerate(((.077,.098,.12),(.36,.4,.43),(.68,.71,.74),(.86,.19,.05),(.16,.19,.21))):
    tex[:94,i*192:(i+1)*192,:3]=c
image=bpy.data.images.new("Braking distance print",width=N,height=N)
image.pixels.foreach_set(np.clip(tex,0,1).ravel())
image.pack()
mat=bpy.data.materials.new("Enamel and zinc")
mat.use_nodes=True
nodes=mat.node_tree.nodes
bs=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
bs.inputs['Roughness'].default_value=.54
bs.inputs['Metallic'].default_value=.17
img=nodes.new("ShaderNodeTexImage")
img.image=image
mat.node_tree.links.new(img.outputs["Color"],bs.inputs["Base Color"])
items=[]
def finish(obj,tone,bevel=0,printed=False):
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=obj.modifiers.new('Rolled edge','BEVEL')
        mod.width=bevel
        mod.segments=2 if printed else 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh=obj.data
    uv=mesh.uv_layers.active or mesh.uv_layers.new()
    mesh.materials.append(mat)
    for p in mesh.polygons:
        for k in p.loop_indices:
            co=mesh.vertices[mesh.loops[k].vertex_index].co
            if printed and p.normal.y<-.997:
                loc=((512+co.x/2.58*958)/N,(260+co.z/.97*298)/N)
            else:
                loc=((tone*192+96)/N,48/N)
            uv.data[k].uv=loc
    items.append(obj)
def folded(loc,dims,tone,bevel=.009,printed=False):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    obj=bpy.context.object
    obj.dimensions=dims
    finish(obj,tone,bevel,printed)
def rail(p,q,w,tone):
    v=Vector(q)-Vector(p)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(Vector(q)+Vector(p))*.5)
    obj=bpy.context.object
    obj.dimensions=(w,w,v.length)
    obj.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    finish(obj,tone,w*.15)
def fixing(x,y,z,r,depth,tone):
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r,depth=depth,location=(x,y,z),rotation=(math.pi/2,0,0))
    finish(bpy.context.object,tone,.002)
# Cantilevered from the outboard side of the fence. Bottom edge clears 3.18 m.
folded((0,0,.12),(.39,.39,.24),0,.022)
folded((0,0,.275),(.33,.33,.07),2)
for s in (-1,1):
    folded((0,s*.083,2.38),(.176,.026,4.2),1)
folded((0,0,2.38),(.032,.16,4.2),4)
for z in (.41,2.32,3.31,4.34):
    folded((0,0,z),(.195,.214,.113),2)
    fixing(0,-.12,z,.035,.042,0)
folded((0,0,4.51),(.221,.235,.074),0)
for z in (3.65,4.24):
    folded((1.59,0,z),(3.18,.098,.096),1)
    folded((1.59,-.04,z+.035),(3.18,.042,.032),2)
for j in range(6):
    rail((.06+j*.516,.02,3.65+(j%2)*.59),(.576+j*.516,.02,4.24-(j%2)*.59),.034,1)
rail((0,0,2.45),(1.31,0,3.65),.084,1)
rail((0,0,3.0),(.8,0,3.65),.045,2)
folded((1.91,-.112,3.945),(2.68,.10,1.07),0,.042)
folded((1.91,-.169,3.945),(2.613,.038,1.003),2,.016)
folded((1.91,-.192,3.945),(2.58,.012,.97),0,.004,True)
for x0 in (.774,3.032):
    for z in (3.572,4.318):
        fixing(x0,-.205,z,.022,.021,2)
        fixing(x0,-.217,z,.013,.008,4)
for x0 in (.85,1.88,2.91):
    folded((x0,-.051,3.945),(.047,.093,1.015),2)
bpy.ops.object.select_all(action='DESELECT')
for obj in items:obj.select_set(True)
bpy.context.view_layer.objects.active=items[0]
bpy.ops.object.join()
board=items[0]
bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
board.name='BrakeBoard'
board.data.calc_loop_triangles()
print('BrakeBoard triangles',len(board.data.loop_triangles),flush=True)
assert len(board.data.loop_triangles)<12000
bpy.ops.export_scene.gltf(filepath=str(out/'board.glb'),export_format='GLB',export_yup=True,use_selection=True,export_animations=False)
# Independent studio render; keep the kit at its physical size and pivot.
scene.render.engine='CYCLES'
scene.cycles.samples=4
scene.render.resolution_x,scene.render.resolution_y=900,850
scene.render.resolution_percentage=100
scene.render.threads_mode='FIXED'
scene.render.threads=5
scene.world.color=(.23,.27,.33)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.003))
def aim(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
for p,power in [((3,-4,7),560),((-2,2,5),320)]:
    bpy.ops.object.light_add(type='AREA',location=p)
    light=bpy.context.object
    light.data.energy=power
    light.data.size=5
    aim(light,(1,0,3))
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.lens=56
bpy.context.preferences.filepaths.save_version=0
for name,loc in [('three-quarter',(7,-7,5.3)),('side',(10.4,-1.6,3.6)),('back',(-4,7,4.8)),('front',(1.6,-8.6,3))]:
    cam.location=loc
    aim(cam,(1.48,0,2.3))
    if name=='three-quarter':
        bpy.ops.wm.save_as_mainfile(filepath=str(base/'art_source'/'spielberg-boards.blend'),compress=True)
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
