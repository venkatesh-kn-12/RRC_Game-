"""Build the podium kit, with the linked RB22 and driver reserved for a local Blender review."""
from pathlib import Path
from math import pi,sin,cos
import sys,bpy
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
art=root/'art_source'
out=root/'artifacts'/'celebration'
assert bpy.app.background and not bpy.data.filepath
sc=bpy.context.scene
for ob in list(sc.objects):bpy.data.objects.remove(ob,do_unlink=True)
def material(name,rgb,metal=0,rough=.56):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*rgb,1)
    b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal
    return m
dark=material('Carbon plinth',(.012,.018,.022),.38)
metal=material('Anodised rim',(.14,.19,.22),.83,.24)
ground=material('Apron',(.055,.067,.078))
green=material('Emerald wall',(.004,.062,.047))
stripe=material('LED ribbon',(.006,.101,.067))
lawn=material('Podium green',(.016,.18,.084))
white=material('Rank enamel',(.89,.91,.84))
bottle=material('Green glass',(.005,.022,.009),.1,.15)
gold=material('Foil',(.91,.51,.09),.65,.24)
tones=[((.012,.028,.089),(.85,.061,.016)),((.004,.008,.012),(.008,.46,.64)),((.71,.008,.008),(.018,.018,.025))]
sidings=[material("Band"+str(i+1),c[1]) for i,c in enumerate(tones)]
heights=[1.26,1.02,.95]
locations=[0,-1.68,1.68]
stage=[]
def start():
    global v,f,idx,slots,shaded
    v=[];f=[];idx=[];slots=[];shaded=[]
def face(indices,m,smooth=False):
    if m not in slots:slots.append(m)
    idx.append(slots.index(m));f.append(indices);shaded.append(smooth)
def panel(points,y,depth,m):
    k=len(v);n=len(points)
    for dy in [0,depth]:
        for x,z in points:v.append((x,y+dy,z))
    face(tuple(range(k,k+n)),m)
    face(tuple(reversed(range(k+n,k+n*2))),m)
    for i in range(n):
        a=k+i;b=k+(i+1)%n
        face((a,a+n,b+n,b),m)
def bar(x,y,z,w,d,h,m):
    panel([(x-w/2,z),(x+w/2,z),(x+w/2,z+h),(x-w/2,z+h)],y,d,m)
def lathe(x,y,z,profile,n):
    base=len(v)
    for j,(h,r,m) in enumerate(profile):
        for i in range(n):
            a=2*pi*i/n
            v.append((x+r*sin(a),y-r*cos(a),z+h))
        if j:
            for i in range(n):
                a=base+(j-1)*n+i;b=base+(j-1)*n+(i+1)%n
                face((a,b,b+n,a+n),m,profile[j-1][0]!=h)
    face(tuple(range(len(v)-n,len(v))),profile[-1][2])
def commit(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v,[],f);mesh.update()
    for m in slots:mesh.materials.append(m)
    for i,p in enumerate(mesh.polygons):
        p.material_index=idx[i];p.use_smooth=shaded[i]
    obj=bpy.data.objects.new(name,mesh)
    sc.collection.objects.link(obj)
    stage.append(obj)
    start()
def make(n):
    start()
    bar(0,-5,-.11,24,8,.11,ground)
    bar(0,-.94,0,11,3.5,.68,dark)
    bar(0,-.96,.61,11,3.53,.11,lawn)
    bar(0,-.961,.53,11,.05,.032,metal)
    bar(0,1.35,.53,13,.18,5.5,green)
    for j in range(18):
        bar(0,1.34,.76+j*.285,12.9,.02,.018,stripe)
    for sign in (-1,1):
        for j in range(7):
            x=sign*(2.7+.27*j)
            panel([(x,3.12),(x+sign*.16,3.12),(x+sign*1.08,4.36),(x+sign*.92,4.36)],1.31,.04,stripe)
    bar(0,1.296,4.1,10,.04,.045,metal)
    bar(0,1.29,4.16,10,.04,.015,white)
    commit("Stage")
    for i,x in enumerate(locations):
        top=heights[i];h=top-.72;m=sidings[i]
        lathe(x,0,.72,[(0,.66,dark),(.018,.708,metal),(.045,.714,metal),(.05,.704,dark),(h-.05,.704,dark),(h-.035,.714,m),(h-.016,.717,m),(h,.7,metal),(h,.658,dark)],n)
        # Slanted enamel numerals on the fascia. No sponsor art or event logos.
        digit=[[(0,0),(.28,0),(.28,1),(-.22,.8),(-.22,.58),(0,.69)],
               [(-.37,0),(.37,0),(.37,.19),(-.13,.19),(-.13,.4),(.37,.4),(.37,1),(-.37,1),(-.37,.81),(.12,.81),(.12,.6),(-.37,.6)],
               [(-.37,0),(.37,0),(.37,1),(-.37,1),(-.37,.81),(.14,.81),(.14,.6),(-.24,.6),(-.24,.4),(.14,.4),(.14,.19),(-.37,.19)]][i]
        panel([(x+(a+b*.14-.07)*h*.53,.72+h*(.2+b*.54)) for a,b in digit],-.715,.025,white)
        # Three overhead driver panels, with matching helmet colours.
        bar(x,1.27,3.47,1.18,.06,.39,dark)
        for j in range(3):
            a=x-.526+j*.33
            panel([(a,3.51),(a+.29,3.51),(a+.43,3.82),(a+.14,3.82)],1.25,.025,m if j!=1 else metal)
        lathe(x+.38,-.35,top,[(0,.061,bottle),(.02,.078,bottle),(.095,.078,bottle),(.159,.078,white),(.26,.078,bottle),(.297,.067,bottle),(.333,.036,bottle),(.47,.027,bottle),(.485,.031,gold),(.507,.028,gold)],max(10,n//3))
        commit('Step'+str(i+1))
for tier,n in [('low',20),('medium',32),('high',48),('ultra',72)]:
    for item in stage:bpy.data.objects.remove(item,do_unlink=True)
    stage=[]
    make(n)
    bpy.ops.export_scene.gltf(filepath=str(out/('podium-'+tier+'.glb')),export_animations=False,export_yup=True)
sc.render.fps=60
# The review uses posed mesh snapshots. The running game clones one skinned GLB.
with bpy.data.libraries.load(str(art/'celebration-driver.blend'),link=True) as (src,dst):
    dst.scenes=['Scene']
study=dst.scenes[0]
with bpy.context.temp_override(scene=study,view_layer=study.view_layers[0]):
    for i,x in enumerate(locations):
        study.frame_set(100+12*i)
        dg=bpy.context.evaluated_depsgraph_get()
        for o in study.objects['Victory driver'].children:
            ev=o.evaluated_get(dg)
            mesh=bpy.data.meshes.new_from_object(ev,depsgraph=dg)
            snap=bpy.data.objects.new('Driver '+str(i+1)+' '+o.name,mesh)
            sc.collection.objects.link(snap)
            snap.matrix_world=ev.matrix_world.copy()
            snap.location+=Vector((x,0,heights[i]))
            for j,m in enumerate(mesh.materials):
                if m.name in ['Race twill','Team panels','Team enamel']:
                    mesh.materials[j]=material('Uniform '+str(i+1),tones[i][int(m.name!='Race twill')],.24 if m.name=='Team enamel' else 0,.19 if m.name=='Team enamel' else .59)
with bpy.data.libraries.load(str(art/'rb22.blend'),link=True) as (src,dst):
    dst.objects=[s for s in src.objects if s.startswith('RB_') and s not in ['RB_belt']]
for source in dst.objects:
    ob=source.copy()
    ob.hide_render=False
    ob.rotation_euler.z=pi
    ob.location=(-ob.location.x,-2.29-ob.location.y,ob.location.z)
    sc.collection.objects.link(ob)
def point(ob,to):
    ob.rotation_euler=(Vector(to)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(p,w,size,colour):
    d=bpy.data.lights.new('Soft light','AREA')
    obj=bpy.data.objects.new(d.name,d)
    sc.collection.objects.link(obj);obj.location=p
    d.energy=w;d.size=size;d.color=colour;point(obj,(0,0,1.6))
light((-3,-4,6),690,3.4,(1,.92,.85))
light((4,-3,4),375,3.5,(.78,.91,1))
light((0,1,5),280,3.6,(.64,.87,1))
cam=bpy.data.objects.new('Review',bpy.data.cameras.new('Review'))
sc.collection.objects.link(cam);sc.camera=cam
cam.location=(0,-14,2.15)
point(cam,(0,0,1.74));cam.data.lens=61
sc.render.engine="CYCLES"
sc.cycles.samples=6
sc.cycles.max_bounces=3
sc.cycles.use_denoising=True
sc.render.resolution_percentage=100
sc.render.resolution_x=640;sc.render.resolution_y=410
sc.render.filepath=str(art/'references'/'celebration'/'podium.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(art/'celebration-podium.blend'),compress=True,relative_remap=True)
bpy.ops.render.render(write_still=True)
print("PASS",flush=True)
