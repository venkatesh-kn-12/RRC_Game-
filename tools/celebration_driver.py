"""Build an independent MPFB victory driver from the approved spectator study.
Run in a blank background Blender process via the Blender MCP. Never save over the input.
"""
import bpy, bmesh, math, sys
from mathutils import Vector
from pathlib import Path
from math import cos, sin, pi, exp, radians

root = Path(__file__).resolve().parents[1]
art = root/'art_source'
cache = root/'artifacts'/'celebration'
cache.mkdir(exist_ok=True,parents=True)
refs = art/'references'/'celebration'
refs.mkdir(exist_ok=True,parents=True)
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
assert bpy.app.background and not bpy.data.filepath
assert (art/'mixamo'/'Victory.fbx').is_file()
sc=bpy.context.scene
for o in list(sc.objects): bpy.data.objects.remove(o,do_unlink=True)
with bpy.data.libraries.load(str(art/'spielberg-spectators.blend'),link=False) as (src,dst):
    dst.objects=[name for name in src.objects if name in
        {'Luca','Luca.rig','Luca.male_casualsuit04','Luca.shoes03'}]
for o in dst.objects: sc.collection.objects.link(o)
rig=sc.objects['Luca.rig']
rig.name='Victory driver'
rig.location=(0,0,0)
rig.rotation_euler=(0,0,0)
rig.scale=(.915,)*3
sc.render.fps=60
sc.frame_start,sc.frame_end=rig['Clip start'],rig['Clip end']
rig.animation_data.action.name='Victory'
def mode(name):
    rig.data.pose_position=next(it.identifier for it in rig.data.bl_rna.properties['pose_position'].enum_items if it.identifier==name)
    bpy.context.view_layer.update()
mode('REST')
def mat(name,colour,rough=.6,metal=0,tex=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value=(*colour,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if tex:
        n=m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image=tex
        m.node_tree.links.new(n.outputs[0],bs.inputs['Base Color'])
    return m
import numpy as np
warp=np.indices((512,512))
thread=np.where((warp[0]+warp[1])%4<2,.95,.78)
weave=np.ones((512,512,4),dtype=np.float32)
weave[:,:,:3]=thread[:,:,None]
surface=bpy.data.images.new('Twill',512,512,alpha=False)
surface.pixels.foreach_set(weave.flatten())
surface.pack()
graph=mat('Race twill',(.012,.019,.031),.61)
node=next(n for n in graph.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
cloth=graph.node_tree.nodes.new('ShaderNodeTexImage')
cloth.image=surface
surface.colorspace_settings.name='Non-Color'
graph.node_tree.links.new(cloth.outputs[0],node.inputs['Roughness'])
patch=mat('Stretch panels',(.004,.006,.012),.78)
accent=mat('Team panels',(.006,.45,.62),.53)
ivory=mat('Ivory piping',(.86,.86,.78),.44)
rubber=mat('Visor gasket',(.003,.006,.009),.45)
shell=mat('Team enamel',(.004,.48,.7),.21,.27)
visor=mat('Blue mirror',(.01,.102,.225),.115,.86)
silver=mat('Titanium',(.34,.38,.46),.27,.82)
ink=mat('Helmet graphite',(.008,.014,.035),.21,.46)
gold=mat('Champagne alloy',(.88,.53,.1),.21,.84)
throat=mat('Nomex collar',(.021,.022,.035),.76)
shapes=[]
def solid(name,verts,faces,materials,ids=None,bone='Head',attach=True):
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    me.update()
    for m in materials: me.materials.append(m)
    for i,p in enumerate(me.polygons):
        p.use_smooth=True
        if ids: p.material_index=ids[i]
    obj=bpy.data.objects.new(name,me)
    sc.collection.objects.link(obj)
    if attach:
        obj.parent=rig
        obj.vertex_groups.new(name='mixamorig:'+bone).add(list(range(len(verts))),1,'REPLACE')
        obj.modifiers.new('Deform','ARMATURE').object=rig
        shapes.append(obj)
    return obj

def band(name,rows,n,mats,paint=lambda j,a:0,bone='Head',arc=pi,offset=0,attach=True):
    # Each row gives height, half width, forward radius and centre Y.
    verts=[];faces=[];ids=[]
    closed=arc==pi
    stride=n if closed else n+1
    for j,(z,rx,ry,y) in enumerate(rows):
        for i in range(stride):
            a=(i/n*2-1)*arc+offset
            v=Vector((rx*sin(a),y-ry*cos(a),z))
            verts.append(v)
            if j and i<n:
                q=(j-1)*stride+i
                b=(j-1)*stride+(i+1)%stride
                faces.append((q,b,b+stride,q+stride))
                ids.append(paint(j-1,a+arc/n))
    return solid(name,verts,faces,mats,ids,bone,attach)

def prepared(o):
    dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    o.modifiers.clear()
    o.data=me
    o.modifiers.new("Victory skin","ARMATURE").object=rig
    return me

# Retain the weighted hands and arms. Never ship head or face geometry,
# facial accessories, facial shape keys or skin maps under the closed shell.
for obj in list(rig.children):
    if obj.type!='MESH':continue
    me=prepared(obj)
    shapes.append(obj)
    if 'casualsuit' in obj.name:
        obj.name='Driver overalls'
        me.materials.clear()
        for m in (graph,patch,accent,ivory):me.materials.append(m)
        for v in me.vertices:
            x,y,z=v.co
            if z<1.06:
                # Small compression folds at the knees and ankle cuffs.
                freq=sin(z*143+x*21)*(.0045*exp(-((z-.55)/.12)**2)+.004*exp(-((z-.24)/.09)**2))
                v.co+=v.normal*freq
        me.update()
        for p in me.polygons:
            x,y,z=p.center
            ax=abs(x)
            k=0
            if 1.056<z<1.12:k=1
            if 1.11<z<1.135:k=2
            if z<1.06:
                # Outboard side tape following the stance of each leg.
                edge=.215+.05*max(0,min(1,(.93-z)/.48))
                if ax>edge-.025 and y<.055:k=1
                if .45<z<.59 and y<-.07:k=1
            elif z>1.13:
                if ax>.13 and z<1.48:k=1
                if y<-.11 and ax<.008:k=1
                if ax>.145 and z>1.554:k=2
                if ax>.15 and 1.523<z<=1.554:k=3
                if y<-.105 and 1.38<z<1.43 and ax<.122:k=1
            p.material_index=k
    elif 'shoes' in obj.name:
        obj.name='Race boots'
        me.materials.clear()
        for m in (rubber,graph,accent,ivory):me.materials.append(m)
        for p in me.polygons:
            x,y,z=p.center
            p.material_index=0 if z<.014 else 2 if z>.139 or y<-.19 else 3 if -.148<y<-.129 and z>.05 else 1
    elif obj.name=='Luca':
        obj.name='Sleeves and gauntlets'
        bm=bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>1.68],context='VERTS')
        bm.to_mesh(me)
        bm.free()
        me.materials.clear()
        me.materials.append(throat)
        for m in (graph,accent,patch,ivory):me.materials.append(m)
        # Construct fitted sleeves and gloves directly on the skinned arm
        # surface. Preserve every Mixamo finger influence at the knuckles.
        for v in me.vertices:
            x,y,z=v.co
            if abs(x)>.235 and z> .94 and z<1.62:
                fn=min(1,max(0,(abs(x)-.235)*14))
                bulk=.0024 if abs(x)>.504 or y<-.199 else .016+.0045*sin(128*z+41*x)
                v.co+=v.normal*bulk*fn
        me.update()
        for p in me.polygons:
            x,y,z=p.center
            ax=abs(x)
            if ax>.217 and .94<z<1.62:
                p.material_index=1
                if ax>.49 or (y<-.145 and ax>.42): p.material_index=2
                if ax>.52 and p.normal.y<-.2:p.material_index=3
                if .458<ax<.476:p.material_index=4
                if ax<.39 and z>1.36 and y<-.032:p.material_index=3
    else:
        raise RuntimeError('Unexpected accessory '+obj.name)
# Fit straps, zip and angled piping to the actual fabric. Each strip takes
# the barycentric skin weights at the point it touches, including crossed joints.
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
suit=sc.objects['Driver overalls']
fabric=suit.data
fabric.calc_loop_triangles()
tris=[tuple(t.vertices) for t in fabric.loop_triangles]
bvh=BVHTree.FromPolygons([v.co for v in fabric.vertices],tris,all_triangles=True)
def tape(name,route,width,material):
    verts=[]; weights=[]; faces=[]
    for j,(x,z) in enumerate(route):
        for side in (-1,1):
            point,normal,idx,_=bvh.ray_cast(Vector((x+width*side/2,-.5,z)),Vector((0,1,0)),.8)
            if point is None:break
            tri=[fabric.vertices[i] for i in tris[idx]]
            co=barycentric_transform(point,*(v.co for v in tri),Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1)))
            groups={}
            for v,bw in zip(tri,co):
                for g in v.groups:
                    key=suit.vertex_groups[g.group].name
                    if key in rig.data.bones:
                        groups[key]=groups.get(key,0)+g.weight*bw
            verts.append(point+normal*.0032)
            weights.append(groups)
        if len(verts)!=2*j+2:
            if len(verts)%2:verts.pop();weights.pop()
            break
        if j:faces.append((2*j-2,2*j-1,2*j+1,2*j))
    if not faces:return
    ob=solid(name,verts,faces,[material],attach=False)
    ob.parent=rig
    ob.modifiers.new('Panel skin','ARMATURE').object=rig
    for i,groups in enumerate(weights):
        for key,val in groups.items():
            if val>.0001:
                vg=ob.vertex_groups.get(key) or ob.vertex_groups.new(name=key)
                vg.add([i],val,'REPLACE')
    shapes.append(ob)
for s in [-1,1]:
    for delta,width,colour in [(0,.018,accent),(-.015,.005,ivory)]:
        route=[]
        for j in range(38):
            z=1.135+j*.012
            x=.082+min(1,(z-1.135)*4)*.054
            if z>1.49:x+=min(.036,(z-1.49)*.37)
            route.append((s*(x+delta),z))
        tape('Suit seam',route,width,colour)
        tape('Outer leg tape',[(s*(.126+.098*(1.0-z)+delta),z) for z in [.22+j*.016 for j in range(54)]],width,colour)
tape('Centre zip',[(0,1.1+j*.014) for j in range(37)],.009,silver)
for s in (-1,1):
    tape('Chest marking',[(s*.058,1.43+j*.005) for j in range(5)],.06,ivory)
# Flexible seal on the neck and an original composite racing helmet.
band('Neck seal',[(1.596,.129,.123,-.021),(1.63,.122,.129,-.026),(1.667,.112,.11,-.028),(1.684,.103,.11,-.028),(1.704,.099,.104,-.023),(1.746,.097,.104,-.023)],40,[throat,accent,patch],lambda j,a:[2,0,1,0,2][j],bone='Neck')
profiles=[
 (1.658,.085,.121,-.061),(1.666,.108,.153,-.063),(1.682,.122,.171,-.061),
 (1.695,.127,.178,-.057),(1.705,.13,.175,-.055),(1.728,.138,.166,-.054),
 (1.752,.144,.164,-.049),(1.775,.147,.161,-.046),(1.791,.148,.16,-.043),
 (1.825,.146,.16,-.041),(1.854,.14,.155,-.04),(1.87,.135,.151,-.038),
 (1.881,.13,.148,-.037),(1.902,.121,.14,-.036),(1.93,.101,.122,-.036),
 (1.951,.078,.093,-.035),(1.966,.045,.055,-.035),(1.973,.017,.022,-.035),(1.974,.001,.001,-.035)]
def livery(j,a):
    if j<2:return 1
    if j==3:return 2
    if j==4 and abs(a)<.58:return 1
    if 5<=j<8 and abs(abs(a)-1.58-.21*(j-5))<.25:return 1
    if j==11:return 1
    if j>=12 and abs(a)<.24:return 1
    if 12<=j<=15 and .24<=abs(a)<.345:return 2
    if abs(a)>2.32 and j<14:return 1
    return 0
helmet=[]
helmet.append(band('Helmet shell',profiles,64,[shell,ink,ivory],livery))
def swell(rows,r,dz=0):return [(z+dz,x+r,y+r,o) for z,x,y,o in rows]
helmet.append(band('Shield surround',swell(profiles[6:12],.004),48,[rubber],arc=1.62))
helmet.append(band('Mirrored visor',swell(profiles[7:11],.008),48,[visor,ink],lambda j,a: int(abs(a)>1.28),arc=1.56))
helmet.append(band('Visor brow',swell(profiles[10:12],.008),48,[ink],arc=1.54))
helmet.append(band('Chin air duct',swell(profiles[4:6],.003),16,[rubber],arc=.26))
helmet.append(band('Upper aero lip',swell(profiles[12:14],.007),36,[ink],arc=1.12,offset=pi))
for side in [-1,1]:
    obj=band('Shield pivot',[(0,.024,.024,0),(.004,.024,.024,0),(.006,.018,.018,0),(.007,.015,.015,0),(.008,.008,.008,0),(.009,.001,.001,0)],20,[ink,silver,rubber],lambda j,a:[0,0,1,2,1][j])
    for v in obj.data.vertices:
        x,y,z=v.co
        v.co=(side*(.15+z),-.065+y,1.815-side*x)
    helmet.append(obj)
    obj=band('Rear exhaust',swell(profiles[8:10],.003),8,[ink],arc=.105,offset=side*2.48)
    helmet.append(obj)
for o in helmet:
    o.name='Visor '+o.name
# Calibrate the shoe contact plane for the retargeted clip (standing Victory).
rig.location.z=.052
mode('POSE')
for obj_ in shapes:obj_.hide_viewport=True
# Rework the middle beat into a wide salute. The clip continues to drive the
# weight transfer and the timing of the shoulder lift. Sample all original
# keys before editing so interpolation cannot leak back into the input.
from mathutils import Matrix, Quaternion
def salute():
    pb=rig.pose.bones
    frames=range(sc.frame_start,sc.frame_end+1,2)
    def smooth(v):
        v=max(0,min(1,v))
        return v*v*(3-2*v)
    def direct(bone,goal,w):
        v=(bone.tail-bone.head).normalized()
        delta=v.rotation_difference(Vector(goal).normalized())
        old=bone.matrix.copy()
        mod=Quaternion().slerp(delta,w).to_matrix().to_4x4() @ old
        mod.translation=old.translation
        bone.matrix=mod
        bpy.context.view_layer.update()
    result=[]
    for f in frames:
        sc.frame_set(f)
        w=smooth((f-146)/42)*smooth((438-f)/40)
        axis=pb['mixamorig:LeftArm'].head-pb['mixamorig:RightArm'].head
        turn=-math.atan2(axis.y,axis.x)
        hips=pb['mixamorig:Hips']
        m=hips.matrix.copy()
        mod=Matrix.Rotation(turn,4,'Z')@m
        mod.translation=m.translation
        hips.matrix=mod
        bpy.context.view_layer.update()
        for side,prefix in [(1,'Left'),(-1,'Right')]:
            base='mixamorig:'+prefix
            span=.09*sin(f*.065+side)
            upper=Vector((side*.15,.48,-1)).lerp(Vector((side,.01,.055+span)),w)
            lower=Vector((-side*.81,.22,-.52)).lerp(Vector((side,-.27,.25+span)),w)
            hand=Vector((-side,.07,-.3)).lerp(Vector((side,-.27,.35)),w)
            direct(pb[base+'Arm'],upper,.94)
            direct(pb[base+'ForeArm'],lower,.93)
            direct(pb[base+'Hand'],hand,.88)
            for bone in pb:
                if bone.name.startswith(base+'Hand') and bone.name!=base+'Hand':
                    bone.rotation_quaternion=bone.rotation_quaternion.slerp(Quaternion(),.9*w)
        head=pb['mixamorig:Head']
        m=head.matrix.copy()
        face=m.to_3x3() @ head.bone.matrix_local.to_3x3().inverted() @ Vector((0,-1,0))
        turn=(-math.atan2(face.x,-face.y)+.09*sin(f*.032))*.89
        mod=Matrix.Rotation(turn,4,'Z')@m
        mod.translation=m.translation
        head.matrix=mod
        bpy.context.view_layer.update()
        result.append((f,[(b.name,b.rotation_quaternion.copy()) for b in pb if 'Hand' in b.name or b.name.endswith(('Arm','Head','Hips'))]))
    previous={}
    for f,items in result:
        for name,q in items:
            b=pb[name]
            if name in previous and q.dot(previous[name])<0:q.negate()
            previous[name]=q
            b.rotation_quaternion=q
            b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=name)
salute()
for obj_ in shapes:obj_.hide_viewport=False
sc.frame_set(108 if 'stand' in args else 220)
# The technical plate is independent of background and road assets.
studio=[]
def obj(name,d):
    o=bpy.data.objects.new(name,d)
    sc.collection.objects.link(o)
    studio.append(o)
    return o
def aim(o,pos):
    o.rotation_euler=(Vector(pos)-o.location).to_track_quat('-Z','Y').to_euler()
cam=obj("Driver review",bpy.data.cameras.new("Driver review"))
cam.data.lens=62
sc.camera=cam
def illumination(name,pos,power,size,c):
    field=bpy.data.lights.new(name,'AREA')
    light=obj(name,field)
    light.location=pos
    field.energy=power
    field.size=size
    field.color=c
    aim(light,(0,0,1.24))
illumination("Portrait key",(-2,-3,4),380,2.2,(1,.94,.88))
illumination("Sky fill",(2,-1.6,2.3),188,2.7,(.68,.8,1.))
illumination("Helmet edge",(.4,1.9,3.3),430,1.5,(.84,.92,1.))
sc.world=bpy.data.worlds.new('Podium studio')
sc.world.use_nodes=True
env=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
env.inputs[0].default_value=(.079,.116,.158,1)
env.inputs[1].default_value=.72
floor=solid("Review floor",[(-10,-10,-.003),(10,-10,-.003),(10,10,-.003),(-10,10,-.003)],[(0,1,2,3)],[mat('Slate',(.072,.101,.132))],attach=False)
sc.render.engine="CYCLES"
sc.cycles.samples=5
sc.cycles.use_denoising=True
sc.cycles.max_bounces=3
sc.render.resolution_percentage=100
sc.render.resolution_x=448
sc.render.resolution_y=512
sc.render.use_persistent_data=False
def view(which):
    a={'front':0,'side':90,'three-quarter':36}[which]
    cam.location=(4.9*sin(radians(a)),-4.9*cos(radians(a)),1.26)
    aim(cam,(0,0,.99))
    sc.render.filepath=str(refs/(which+'.png'))
    bpy.ops.render.render(write_still=True)

def save_driver():
    bpy.ops.wm.save_as_mainfile(filepath=str(art/'celebration-driver.blend'),compress=True)
    for o in sc.objects:o.select_set(False)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    for o in shapes:o.select_set(True)
    sc.frame_set(sc.frame_start)
    bpy.ops.export_scene.gltf(filepath=str(cache/'driver.glb'),use_selection=True,
        export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
        export_anim_slide_to_zero=True,export_frame_step=2,export_morph=False,
        export_skins=True,export_yup=True,export_rest_position_armature=True)
if args and args[0] in ['front','side','three-quarter']:view(args[0])
if 'save' in args:save_driver()
print('PASS',flush=True)
