"""One Spielberg grandstand. Use Blender 5.3, MPFB 2.0.18 and the three local clips.
Run in the live authoring scene after spielberg_people.build(), or see prepare().
Each check is a single explicit call to photograph() or sheet().
"""
import bpy
import math
import sys
import random
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix

sys.path.insert(0,str(Path(__file__).parent))
import spielberg_people as pilot
sys.path.pop(0)
sc=pilot.sc
art=pilot.art
cache=pilot.cache.parent/"grandstand"
cache.mkdir(exist_ok=True,parents=True)
extra=[
    ("Nora","Victory",(0,.45,.49,.52,.44),(.11,.81,.08),
     "young_caucasian_female","ponytail01","eyebrow003","female_sportsuit01","shoes02",(.86,.2,.04),(1,.86,.77),"blue"),
    ("Dev","Sitting Victory",(1,.52,.71,.59,.68),(.73,.14,.13),
     "young_asian_male","short03","eyebrow005","male_casualsuit01","shoes03",(.72,.74,.73),(.88,.68,.51),"brown"),
    ("Rae","Victory (1)",(0,.69,.48,.60,.48),(.73,.16,.11),
     "middleage_asian_female","bob01","eyebrow007","female_casualsuit02","shoes02",(.5,.024,.048),(.88,.62,.48),"grey"),
    ("Eli","Victory",(1,.45,.68,.47,.70),(.09,.06,.85),
     "young_african_male","short04","eyebrow005","male_casualsuit03","shoes03",(.012,.085,.24),(1,.9,.85),"brown"),
    ("Mira","Sitting Victory",(0,.54,.54,.52,.55),(.06,.82,.12),
     "young_caucasian_female","long01","eyebrow003","female_casualsuit01","shoes02",(.92,.32,.02),(.92,.79,.68),"green"),
]
specs=pilot.people+extra
size=[.98,1.01,.96,1.08,1.,1,.965,1.01]
skin=[(.37,.163,.083),(.235,.108,.071),(.7,.39,.248),(.64,.353,.204),(.45,.25,.133),(.555,.281,.17),(.166,.072,.044),(.72,.422,.29)]
hair=[(.038,.023,.016),(.019,.013,.012),(.125,.073,.05),(.245,.134,.064),(.014,.009,.009),(.048,.022,.009),(.017,.012,.009),(.19,.071,.035)]
names=[s[0] for s in specs]

def additional_bases():
    for i,s in enumerate(extra):
        name=s[0]
        if sc.objects.get(name+".rig"): continue
        k=[1,0,1,2,1][i]
        old=pilot.people[k]
        try:
            pilot.people[k]=s
            pilot.fit(k)
            pilot.dress(k)
            pilot.refine(k)
            pilot.finish_fabric(k)
            sc.objects[name+".rig"].scale=(size[i+3],)*3
        finally:
            pilot.people[k]=old
    sc.frame_set(160)

def prepare():
    if not sc.objects.get("Arun.rig"):
        pilot.build(write_study=False)
    additional_bases()

def aim_bone(rig,side,limb,direction):
    bone=rig.pose.bones["mixamorig:"+side+limb]
    rot=(bone.tail-bone.head).rotation_difference(Vector(direction))
    bone.matrix=Matrix.Translation(bone.head) @ rot.to_matrix().to_4x4() @ Matrix.Translation(-bone.head) @ bone.matrix
    bpy.context.view_layer.update()

def reach(rig,side,wrist):
    # Two-link arm IK with the elbow pole down and out from the ribs.
    a=rig.pose.bones["mixamorig:"+side+"Arm"]
    b=rig.pose.bones["mixamorig:"+side+"ForeArm"]
    v=Vector(wrist)-a.head
    d=min(v.length,a.length+b.length-.002)
    pole=Vector((.42 if side=="Left" else -.42,.08,-1))
    u=v.normalized()
    offset=(a.length*a.length-b.length*b.length+d*d)/(2*d)
    elbow=u*offset+(pole-u.dot(pole)*u).normalized()*math.sqrt(max(0,a.length*a.length-offset*offset))
    aim_bone(rig,side,"Arm",elbow)
    aim_bone(rig,side,"ForeArm",v-elbow)
    aim_bone(rig,side,"Hand",v-elbow)

def sample(i,f):
    name,clip=specs[i][:2]
    rig=sc.objects[name+".rig"]
    src=sc.objects["SRC "+clip]
    # Use the uploaded poses as the basis for each action, preserving finger joints.
    source=[155,78,85,115,177,108,132,148][i]+[0,9,19,28][f]
    sc.frame_set(source)
    loc,q=pilot.capture_pose(src,rig,pilot.alignment(src,rig))
    for key,rot in q.items():
        pb=rig.pose.bones[key]
        pb.rotation_mode='QUATERNION'
        pb.rotation_quaternion=rot
    bone=lambda key:rig.pose.bones["mixamorig:"+key]
    hip=bone("Hips")
    hip.location=loc
    bpy.context.view_layer.update()
    shoulder=bone("LeftArm").head.copy()
    head=bone("Head").head.copy()
    root=hip.head.copy()
    if i==4: # filming with a two handed, horizontal grip
        center=head+Vector((0,-.35,.033+.016*f))
        for sign,side in [(1,"Left"),(-1,"Right")]:
            reach(rig,side,center+Vector((sign*.103,0,-.036)))
            aim_bone(rig,side,"Hand",(-sign*.55,-.12,.76))
    elif i in (0,5) and f>0: # hands approach and separate
        for sign,side in [(1,"Left"),(-1,"Right")]:
            reach(rig,side,(sign*(.048 if f==2 else .195),shoulder.y-.32,shoulder.z-.12))
            aim_bone(rig,side,"Hand",(-sign*.22,-.32,1))
    elif i in (3,7) and f>0:
        a=bone("RightArm").head.copy()
        reach(rig,"Right",a+Vector(([-.22,-.23,.11,-.23][f],-.12,.47)))
        aim_bone(rig,"Right","Hand",(-.36 if f!=2 else .36,-.1,1))
        reach(rig,"Left",root+Vector((.25,-.21,.07)))
    elif f==0 or f==3:
        for sign,side in [(1,"Left"),(-1,"Right")]:
            reach(rig,side,root+Vector((sign*.193,-.247 if clip!="Victory" else -.13,.065 if clip!="Victory" else -.08)))
    elif i in (1,2,6):
        for sign,side in [(1,"Left"),(-1,"Right")]:
            # Keep elbows inside the seat pitch.
            reach(rig,side,shoulder+Vector((sign*.25-shoulder.x,-.19,.31+.14*(f-1))))
    scale=size[i]
    foot=min(bone(s+"Foot").head.z for s in ["Right","Left"])
    offset=Vector((-root.x,-root.y,.084/scale-foot))
    if i==6 and f in (1,2): offset.z+=.064 if f==1 else .23
    return scale,offset, (center if i==4 else None)


def surface(name,metal=0,rough=.75):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nt=m.node_tree
    p=next(n for n in nt.nodes if n.type=="BSDF_PRINCIPLED")
    p.inputs["Metallic"].default_value=metal
    p.inputs["Roughness"].default_value=rough
    col=nt.nodes.new('ShaderNodeVertexColor')
    col.layer_name='Color'
    nt.links.new(col.outputs[0],p.inputs['Base Color'])
    return m

class Form:
    def __init__(self):
        self.points=[]
        self.polys=[]
        self.colors=[]
    def face(self,ids,c):
        self.polys.append(ids)
        self.colors.extend([(*c,1.)]*len(ids))
    def block(self,at,ext,c,rot=None):
        base=len(self.points)
        for z in (-1,1):
            for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                v=Vector((x*ext[0]/2,y*ext[1]/2,z*ext[2]/2))
                self.points.append(Vector(at)+(rot@v if rot else v))
        for j,f in enumerate(((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))):
            self.face([base+i for i in f],tuple(a*[.58,1,.86,.8,.78,.9][j] for a in c))
    def bar(self,a,b,d,c):
        a,b=Vector(a),Vector(b)
        self.block((a+b)*.5,(d,d,(b-a).length),c,(b-a).to_track_quat('Z','Y').to_matrix())
    def create(self,title,mat,smooth=False):
        mesh=bpy.data.meshes.new(title)
        mesh.from_pydata(self.points,[],self.polys)
        mesh.update()
        mesh.materials.append(mat)
        attr=mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="CORNER")
        attr.data.foreach_set("color",np.array(self.colors,dtype=np.float32).ravel())
        mesh.color_attributes.render_color_index=0
        if smooth: mesh.shade_smooth()
        ob=bpy.data.objects.new(title,mesh)
        sc.collection.objects.link(ob)
        return ob

def texel_colors(mesh,mat):
    image=next(n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image)
    w,h=image.size
    pixels=np.empty(w*h*4,dtype=np.float32)
    image.pixels.foreach_get(pixels)
    uv=np.empty(len(mesh.loops)*2,dtype=np.float32)
    mesh.uv_layers.active.data.foreach_get("uv",uv)
    xy=(uv.reshape((-1,2))*[w,h]).astype(np.int32)
    return pixels.reshape((h,w,4))[xy[:,1]%h,xy[:,0]%w]

def actor(i):
    name=names[i]
    rig=sc.objects[name+".rig"]
    action=rig.animation_data.action if rig.animation_data else None
    if action: rig.animation_data.action=None
    frames=[]
    try:
        for f in range(4):
            scale,offset,phone=sample(i,f)
            form=Form()
            dg=bpy.context.evaluated_depsgraph_get()
            for ob in sorted(rig.children,key=lambda o:o.name):
                if ob.type!="MESH" or ob.name.endswith((".teeth",".eyelashes01")): continue
                mesh=ob.evaluated_get(dg).data
                start=len(form.points)
                form.points.extend([(v.co+offset)*scale for v in mesh.vertices])
                if f: continue
                palette={"Skin":skin[i],"Hair":hair[i],"Brows":hair[i],
                   "Shoes":(.067,.066,.065),"Denim":[(.045,.092,.152),(.1,.126,.134),(.07,.112,.173)][i%3],
                   "Iris":(.064,.04,.028),"Knit":specs[i][9],"trim":tuple(x*.4 for x in specs[i][9])}
                colors=[palette[m.name.split(' ')[-1]] for m in mesh.materials]
                label=mesh.materials[0].name.split(' ')[-1]
                tex=texel_colors(mesh,mesh.materials[0]) if label in ["Skin","Iris","Hair","Brows"] else None
                for poly in mesh.polygons:
                    c=colors[poly.material_index]
                    if i==4 and label=="Denim" and poly.center.z < 1.01:
                        c=(.044,.072,.11)
                    if tex is not None:
                        t=tex[poly.loop_start]
                        if label in ("Hair","Brows") and t[3]<.28: continue
                        if label=="Skin":
                            c=tuple(.45*c[k]+.55*t[k]*specs[i][10][k] for k in range(3))
                        elif label=="Iris": c=tuple(t[:3])
                        elif label=="Hair": c=tuple(v*(.72+1.6*t[0]) for v in c)
                    form.face([start+j for j in poly.vertices],c)
            if phone is not None:
                center=(phone+offset)*scale
                form.block(center,(.162,.012,.079),(.016,.019,.023))
                form.block(center+Vector((0,.006,0)),(.149,.002,.068),(.077,.24,.31))
                for x in [-.064,-.042]: form.block(center+Vector((x,-.007,.02)),(.016,.004,.016),(.065,.074,.084))
            if f==0: sole=min(p.z for p in form.points)
            for p in form.points: p.z-=sole
            frames.append(form)
        out=frames[0].create("Fan"+str(i),surface("Crowd cloth"),True)
        out.shape_key_add(name="Watch")
        for label,form in zip(["Lift","Peak","Recover"],frames[1:]):
            assert len(form.points)==len(out.data.vertices)
            key=out.shape_key_add(name=label)
            key.data.foreach_set("co",np.asarray(form.points,dtype=np.float32).ravel())
        out["Role"]=name
        out["Clip"]=specs[i][1]
        out.hide_render=True
        out.hide_set(True)
    finally:
        if action: rig.animation_data.action=action
        sc.frame_set(160)

def bake_bases():
    for i in range(len(specs)):
        if not sc.objects.get("Fan"+str(i)):
            actor(i)

def export_glb(tag,objects):
    bpy.ops.object.select_all(action='DESELECT')
    old=[]
    for ob in objects:
        old.append((ob,ob.hide_get(),ob.hide_render))
        ob.hide_set(False)
        ob.hide_render=False
        ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    try:
        result=bpy.ops.export_scene.gltf(filepath=str(cache/(tag+".glb")),use_selection=True,use_active_scene=True,
            export_animations=False,export_morph=True,export_morph_normal=False,export_yup=True,
            export_skins=False,export_vertex_color="MATERIAL")
        assert "FINISHED" in result
    finally:
        for ob,h,r in old:
            ob.hide_set(h)
            ob.hide_render=r

def fans():
    return [sc.objects["Fan"+str(i)] for i in range(len(specs))]


def study_scene(name):
    scene=bpy.data.scenes.new(name)
    scene.render.engine='CYCLES'
    scene.cycles.samples=4
    scene.cycles.max_bounces=1
    scene.cycles.use_denoising=True
    scene.world=bpy.data.worlds.new("Alpine daylight")
    scene.world.use_nodes=True
    bg=next(n for n in scene.world.node_tree.nodes if n.type=="BACKGROUND")
    bg.inputs[0].default_value=(.42,.57,.79,1.)
    bg.inputs[1].default_value=1.17
    light=bpy.data.objects.new("Daylight",bpy.data.lights.new("Daylight","SUN"))
    scene.collection.objects.link(light)
    light.rotation_euler=(.82,-.3,-.43)
    light.data.energy=3.15
    light.data.angle=.12
    cam=bpy.data.objects.new("Driver viewpoint",bpy.data.cameras.new("Stand review"))
    scene.collection.objects.link(cam)
    scene.camera=cam
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    return scene

def render(scene,tag):
    scene.render.filepath=str(cache/(tag+".png"))
    bpy.ops.render.render(scene=scene.name,write_still=True)

def copy_pose(ob,f):
    new=ob.copy()
    new.data=ob.data.copy()
    new.hide_render=False
    for j,key in enumerate(new.data.shape_keys.key_blocks):
        if j: key.value=float(f==j)
    return new

def sheet():
    scene=study_scene("Silhouettes")
    scene.render.film_transparent=True
    scene.render.resolution_x=1024
    scene.render.resolution_y=768
    cam=scene.camera
    cam.data.type='ORTHO'
    cam.data.ortho_scale=13.44
    cam.location=(0,-9,5.04)
    cam.rotation_euler=(math.pi/2,0,0)
    scene.view_settings.view_transform="Standard"
    clones=[]
    for i,ob in enumerate(fans()):
        for j in range(4):
            clone=copy_pose(ob,j)
            clone.location=((i-3.5)*1.68,0,(3-j)*2.52+.055)
            scene.collection.objects.link(clone)
            clones.append(clone)
    render(scene,"atlas")
    for ob in clones:
        mesh=ob.data
        bpy.data.objects.remove(ob,do_unlink=True)
        bpy.data.meshes.remove(mesh)
    bpy.data.scenes.remove(scene)


# The origin is the midpoint of the first row. +Y points away from the track.
tiers=["low","medium","high","ultra"]
rail=(.33,.4,.435)
slab=(.285,.325,.33)
steel=(.065,.096,.125)
trim=(.72,.76,.75)
paint=(.88,.135,.025)
def places():
    for row in range(10):
        for side in (-1,1):
            for k in range(17):
                yield side*(1.12+.638*k),row,1.6+.5*row

def branding(m):
    # An original, stencil-like fascia facing the straight.
    letters=[(5,5,5,5,2),(7,4,6,4,7),(4,4,4,4,7),(7,5,5,5,7),(6,5,6,5,5),(2,5,7,5,5)]
    for x0 in [-6,6]:
        for i,rows in enumerate(letters):
            for j,row in enumerate(rows):
                for col in range(3):
                    if row&(4>>col):
                        m.block((x0+(4*i+col-11)*.114,-3.492,10.8-j*.103),(.115,.014,.104),trim)
        for j in range(3):
            m.block((x0-1.73-.205*j,-3.494,10.6),(.13,.013,.53),paint,Matrix.Rotation(.36,3,'Y'))

def build_bay(tier):
    level=tiers.index(tier)
    m=Form()
    # Stepped concrete deck and a split stair with yellow nosings.
    m.block((0,-.11,.61),(24,1.43,1.23),slab)
    for r in range(10):
        y,z=r,1.6+.5*r
        for sign in (-1,1):
            m.block((6.41*sign,y-.19,z-.31),(11.18,1.005,.62),slab)
            m.block((6.41*sign,y+.045,z+.265),(11.04,.09,.15),steel)
        for j in (0,1):
            m.block((0,y-.44+j*.5,z-.47+j*.25),(1.64,.50,.44),slab)
            m.block((0,y-.631+j*.5,z-.242+j*.25),(1.64,.085,.013),(.78,.49,.065))
    m.block((0,9.68,3.47),(24,.48,7),slab)
    m.block((0,9.6,7.93),(24,.15,1.94),(.043,.095,.138))
    for k in range(2+level*2):
        m.block((-12+(k+.5)*24/(2+level*2),9.47,7.95),(.11,.13,2.08),rail)
    for x,y,z in places():
        c=[(.73,.103,.037),(.8,.173,.049),(.69,.075,.028),(.124,.177,.2)][(int(abs(x)*10)+y)%4]
        if level==0:
            # Four open faces describe the contoured shell from racing distance.
            start=len(m.points)
            for yy,zz in [(-.23,.409),(.17,.422),(.248,.81)]:
                for dx in [-.238,.238]: m.points.append((x+dx,y+yy,z+zz))
            for j in [start,start+2]: m.face([j,j+1,j+3,j+2],c)
        else:
            # Tapered seat back, rolled top lip and individual curved side returns.
            section=[(-.255,.395,.223),(-.2,.428,.24),(.14,.409,.222),(.204,.5,.249),(.24,.738,.226),(.24,.778,.19)]
            if level>=2: section.extend([(.26,.795,.182),(.284,.766,.196),(.244,.46,.236)])
            if level==3: section.extend([(.184,.391,.208),(-.207,.37,.224),(-.255,.395,.223)])
            start=len(m.points)
            for yy,zz,width in section:
                for dx in [-width,0,width]:
                    m.points.append((x+dx,y+yy+(.02 if dx==0 else 0),z+zz+(.012 if dx else 0)))
            for j in range(len(section)-1):
                for k in range(2):
                    a=start+3*j+k
                    m.face((a,a+1,a+4,a+3),c)
            if level>=2: m.block((x,y+.05,z+.205),(.075,.08,.41),steel)
    # Front parapet, stainless rails and handrails alongside the central stairs.
    m.block((0,-.856,.65),(24,.16,1.32),slab)
    for h in ([1.81,2.4] if level==0 else [1.58,1.79,2.05,2.4]):
        m.bar((-12,-.875,h),(12,-.875,h),.049,rail)
    for i in range(-12,12,2): m.bar((i,-.875,1.2),(i,-.875,2.41),.064,steel)
    for x in [-.789,.789]:
        for h in [.45,.97]: m.bar((x,-.71,1.48+h),(x,9.3,6.48+h),.051,rail)
        for r in range(0,10,2): m.bar((x,r,1.49+r*.5),(x,r,2.82+r*.5),.051,rail)
    # Folded canopy, lip, rear tie, underside seams and triangular cantilever webs.
    rake=Matrix.Rotation(-.066,3,'X')
    m.block((0,3.3,10.15),(24,13.5,.25),(.36,.427,.476),rake)
    m.block((0,-3.406,10.6),(24,.148,.765),(.049,.086,.119))
    for h in (10.226,10.977): m.block((0,-3.421,h),(24,.185,.072),trim)
    m.block((0,-3.35,10.11),(24,.145,.078),paint)
    for k in range([7,16,28,50][level]):
        m.block((-12+24*k/[7,16,28,50][level],3.3,10.),(.056,13.36,.14),steel,rake)
    for x in [-11.8,.0]:
        m.bar((x,9.97,.2),(x,8.67,9.77),.32,steel)
        m.bar((x,8.67,9.68),(x,-3.35,10.37),.167,steel)
        m.bar((x,8.67,8.19),(x,-3.35,10.37),.164,rail)
        m.bar((x,9.7,4.1),(x,7.58,8.4),.13,steel)
        for k in range(8):
            a=-3.35+1.5*k
            m.bar((x,a,10.36-k*.27),(x,a+1.5,10.32-(k+1)*.083),.074,rail)
            m.bar((x,a+1.5,10.32-(k+1)*.083),(x,a+1.5,10.36-(k+1)*.27),.062,rail)
    for a in [-2.85,.11,3.4,6.2]:
        m.block((0,a,10.04-(a-1.6)*.067),(24,.116,.164),rail)
    if level: branding(m)
    # Safety return on the existing catch fence. No extra collision surface.
    for i in range(-12,12,4):
        m.bar((i,-6.4,1.12),(i,-6.4,3.19),.061,rail)
        m.bar((i,-6.4,3.19),(i,-6.72,3.64),.061,rail)
    for y,z in [(-6.4,3.15),(-6.56,3.42),(-6.72,3.62)]:
        m.bar((-12,y,z),(12,y,z),.025,rail)
    obj=m.create("Bay",surface("Brushed silver and precast",.22,.64))
    obj.hide_set(True)
    obj.hide_render=True
    return obj

def atlas_card():
    mesh=bpy.data.meshes.new("Coverage")
    mesh.from_pydata([(-.84,0,-.055),(.84,0,-.055),(.84,0,2.465),(-.84,0,2.465)],[],[(0,1,2,3)])
    layer=mesh.uv_layers.new()
    for vert,uv in zip(layer.data,[(0,0),(1,0),(1,1),(0,1)]): vert.uv=uv
    m=bpy.data.materials.new("Atlas")
    m.use_nodes=True
    nt=m.node_tree
    img=nt.nodes.new("ShaderNodeTexImage")
    img.image=bpy.data.images.load(str(cache/"atlas.png"))
    img.image.pack()
    main=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    nt.links.new(img.outputs[0],main.inputs["Base Color"])
    nt.links.new(img.outputs[1],main.inputs["Alpha"])
    m.surface_render_method='DITHERED'
    mesh.materials.append(m)
    card=bpy.data.objects.new('Silhouettes',mesh)
    sc.collection.objects.link(card)
    card.hide_set(True)
    card.hide_render=True
    return card

def build_levels():
    card=atlas_card()
    for tier in tiers:
        bay=build_bay(tier)
        export_glb("bay-"+tier,[bay,card])
        bay.name="Grandstand "+tier


def review_scene():
    scene=study_scene("Spielberg start straight")
    scene.render.resolution_x=896
    scene.render.resolution_y=448
    scene.cycles.samples=5
    env=scene.world.node_tree
    sky=env.nodes.new('ShaderNodeTexEnvironment')
    sky.image=bpy.data.images.load(str(pilot.root/"assets"/"spielberg-sun-ultra.hdr"),check_existing=True)
    sky.image.pack()
    bg=next(n for n in env.nodes if n.type=="BACKGROUND")
    env.links.new(sky.outputs[0],bg.inputs[0])
    bg.inputs[1].default_value=.56
    scene.view_settings.exposure=.37
    bay=sc.objects["Grandstand ultra"]
    copy=bay.copy()
    copy.hide_render=False
    scene.collection.objects.link(copy)
    copy.name="Spielberg spectator section"
    for x in (-24,24):
        linked=copy.copy()
        linked.location.x=x
        scene.collection.objects.link(linked)
    poses=[[copy_pose(o,f) for f in range(4)] for o in fans()]
    rng=random.Random(79)
    for block in [-24,0,24]:
        for x,y,z in places():
            if rng.random()<.13: continue
            i=rng.choice([0,1,4,5,7] if y<6 else [0,1,2,3,5,6,7])
            f=rng.choices([0,1,2,3],[.53,.23,.14,.1])[0]
            clone=poses[i][f].copy()
            clone.location=(x+block,y-(.39 if i in (2,3,6) else 0),z+.004)
            clone.rotation_euler.z=rng.uniform(-.14,.14)
            s=rng.uniform(.966,1.025)
            clone.scale=(s,s,s)
            scene.collection.objects.link(clone)
    for variants in poses:
        for ob in variants: bpy.data.objects.remove(ob,do_unlink=True)
    g=Form()
    g.block((0,3,-.19),(300,24,.3),(.146,.244,.049))
    g.block((0,-16,-.118),(300,18.72,.22),(.067,.071,.074))
    g.block((0,-8.04,-.01),(300,1.72,.02),(.086,.222,.051))
    g.block((0,-9,.002),(300,.152,.004),trim)
    g.block((0,-6.415,.55),(250,.31,1.12),slab)
    for h in [.24,.52,.8]: g.block((0,-6.611,h),(150,.12,.165),rail)
    for x in range(-36,37,4): g.block((x,-6.73,.53),(.124,.115,1.06),steel)
    for x in range(-180,180):
        g.bar((x*.2,-6.388,1.1),(x*.2,-6.388,3.19),.006,steel)
    for k in range(12): g.bar((-36,-6.388,1.1+k*.18),(36,-6.388,1.1+k*.18),.007,steel)
    context=g.create("Road and fence for review",surface("Ground"))
    sc.collection.objects.unlink(context)
    scene.collection.objects.link(context)
    scene["Notes"]="Static study, 24 m module repeated with links. Driver eye 0.824 m. +X racing direction. Review road is excluded from game exports."
    return scene

def photograph(tag):
    scene=bpy.data.scenes.get("Spielberg start straight") or review_scene()
    cam=scene.camera
    at,target,lens={
        "driver":((-23,-16,.824),(0,-2,3.77),23),
        "front":((0,-34,5),(0,0,5),43),
        "side":((-45,-.6,5),(-24,2.6,5.4),32),
        "quarter":((-23,-23,8.2),(0,1,5.3),42)
    }[tag]
    cam.location=at
    cam.rotation_euler=(Vector(target)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    render(scene,tag)


def finish_review():
    scene=bpy.data.scenes['Spielberg start straight']
    # Freeze just the review instances. 32 shared static meshes keep Cycles
    # from evaluating the same dense shape keys per seat on a laptop.
    done=set()
    for ob in scene.objects:
        if ob.type!="MESH" or not ob.data.shape_keys or ob.data in done: continue
        done.add(ob.data)
        keys=ob.data.shape_keys.key_blocks
        key=next((key for key in list(keys)[1:] if key.value>.5),keys[0])
        coords=np.empty(len(ob.data.vertices)*3,dtype=np.float32)
        key.data.foreach_get("co",coords)
        ob.shape_key_clear()
        ob.data.vertices.foreach_set("co",coords)
        ob.data.update()
    ground=scene.objects["Road and fence for review"].data
    road=bpy.data.materials.new("Asphalt030 review")
    road.use_nodes=True
    nodes=road.node_tree.nodes
    p=next(n for n in nodes if n.type=="BSDF_PRINCIPLED")
    p.inputs["Roughness"].default_value=.83
    tex=nodes.new("ShaderNodeTexImage")
    tex.image=bpy.data.images.load(str(cache.parent/"clear"/"Asphalt030_1K-JPG_Color.jpg"))
    tex.image.pack()
    road.node_tree.links.new(tex.outputs["Color"],p.inputs["Base Color"])
    layer=ground.uv_layers.new()
    ground.materials.append(road)
    for f in list(ground.polygons)[6:12]:
        f.material_index=1
        for j in f.loop_indices:
            v=ground.vertices[ground.loops[j].vertex_index].co
            layer.data[j].uv=v.xy/2.2
    for t in tiers:
        bay=sc.objects["Grandstand "+t]
        mesh=bay.data
        for f in mesh.polygons:
            if f.center.y < -6.2:
                for j in f.loop_indices: mesh.color_attributes["Color"].data[j].color=(.131,.168,.18,1.)
        # Use a local export alias without changing the named review instances.
        bay.name="Bay"
        export_glb("bay-"+t,[bay,sc.objects["Silhouettes"]])
        bay.name="Grandstand "+t

def save_source():
    scene=bpy.data.scenes['Spielberg start straight']
    source=art/"spielberg-grandstand.blend"
    if source.exists(): raise FileExistsError(str(source))
    # Keep source rigs and level variants separate from the review camera.
    author=bpy.data.scenes.new('Audience sources')
    for name in names:
        rig=sc.objects[name+".rig"]
        for o in [rig]+list(rig.children):
            author.collection.objects.link(o)
            if o.type!='MESH': continue
            for m in o.data.materials:
                for node in m.node_tree.nodes:
                    if node.type=='TEX_IMAGE' and node.image and not node.image.packed_file: node.image.pack()
    for obj in fans()+[sc.objects["Grandstand "+t] for t in tiers]+[sc.objects["Silhouettes"]]:
        author.collection.objects.link(obj)
    author.render.fps=60
    author.frame_end=588
    author.frame_set(160)
    bpy.data.libraries.write(str(source),{scene,author},fake_user=True,compress=True)
    bpy.data.scenes.remove(author)

def build():
    if (art/"spielberg-grandstand.blend").exists():
        raise FileExistsError("Archive the current stand study before rebuilding")
    prepare()
    bake_bases()
    export_glb("spectators",fans())
    sheet()
    build_levels()
    scene=review_scene()
    finish_review()
    scene.camera.location=(-23,-16,.824)
    scene.camera.rotation_euler=(Vector((0,-2,3.77))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=23
    save_source()

if __name__=="__main__":
    if "--" in sys.argv:
        photograph(sys.argv[sys.argv.index("--")+1])
    else:
        build()
