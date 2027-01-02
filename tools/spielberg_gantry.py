"""Blender 5.3, launched in a separate factory session. One review angle per call."""
import bpy, math, sys
import numpy as np
from mathutils import Vector
from pathlib import Path

if not bpy.app.background or bpy.data.filepath or '--factory-startup' not in sys.argv:
    raise RuntimeError('Run in a new background Blender session with --factory-startup')

root = Path(__file__).resolve().parents[1]
work = root / 'artifacts' / 'gantry'
preview = root / 'art_source' / 'references' / 'gantry'
work.mkdir(exist_ok=True, parents=True)
preview.mkdir(exist_ok=True, parents=True)
view = sys.argv[sys.argv.index('--')+1]
sc = bpy.context.scene
sc.unit_settings.system = 'METRIC'
sc.render.engine = 'CYCLES'
sc.cycles.samples = 5
sc.cycles.max_bounces = 2
sc.cycles.use_denoising = True
sc.render.resolution_percentage = 100
sc.render.resolution_x, sc.render.resolution_y = (640, 290)
sc.render.image_settings.file_format = 'PNG'
sc.render.film_transparent = False
sc.render.fps = 60
bpy.context.preferences.filepaths.save_version = 0

def finish(name, rgb, metal=0, rough=.45, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    if glow:
        bs.inputs['Emission Color'].default_value = (*rgb, 1)
        bs.inputs['Emission Strength'].default_value = glow
    return m

steel = finish('Galvanised', (.39,.46,.52), .72,.34)
black = finish('Signal graphite', (.024,.032,.046), .44,.38)
rubber = finish('Lens shroud', (.004,.006,.01), .10,.59)
red = finish('Austrian red', (.64,.016,.012), .27,.29)
concrete = finish('Plinths', (.30,.31,.31), 0,.85)
leds = [finish('Start'+str(i+1),(.98,.004,.002),.15,.19,3.3) for i in range(5)]
board = finish('Fascia', (1,1,1), .07,.41)
clock = finish('Timing', (1,1,1),0,.42)

# Original pixel lettering. Artwork is authored here without reference pixels.
alphabet = {
 'A':(14,17,17,31,17,17,17),'P':(30,17,17,30,16,16,16),
 'E':(31,16,16,30,16,16,31),'X':(17,17,10,4,10,17,17),
 'L':(16,16,16,16,16,16,31),'B':(30,17,17,30,17,17,30),
 'S':(15,16,16,14,1,1,30),'I':(31,4,4,4,4,4,31),
 'R':(30,17,17,30,20,18,17),'G':(15,16,16,23,17,17,15),
 '0':(14,17,17,17,17,17,14),'1':(4,12,4,4,4,4,14),
 '2':(30,1,1,14,16,16,31),'3':(30,1,1,14,1,1,30),
 '5':(31,16,16,30,1,1,30),':':(0,0,4,0,4,0,0)
}
def label(tex, text, x, y, dx, dy, rgb, skew=0):
    for i,c in enumerate(text):
        for row, line in enumerate(alphabet[c]):
            for col in range(5):
                if line & (16>>col):
                    a=x+dx*(i*6+col)+(6-row)*skew
                    b=y+dy*(6-row)
                    tex[b:b+dy,a:a+dx,:3]=rgb

def print_texture(mat, name, tex):
    h,w=tex.shape[:2]
    img=bpy.data.images.new(name,w,h,alpha=False)
    img.pixels.foreach_set(tex.astype('float32').ravel())
    img.pack()
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    sampler=mat.node_tree.nodes.new('ShaderNodeTexImage')
    sampler.image=img
    mat.node_tree.links.new(sampler.outputs['Color'],bs.inputs['Base Color'])
    if mat == clock:
        mat.node_tree.links.new(sampler.outputs['Color'],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=1.4

tex=np.ones((128,1024,4))
tex[:,:,:3]=(.045,.069,.112)
v,u=np.indices((128,1024))
for off, col in [(0,(.95,.09,.06)),(44,(1,.98,.91)),(88,(.95,.09,.06))]:
    mask=(u-.48*v>off)&(u-.48*v<off+36)
    tex[mask,:3]=col
tex[(v<8)|(v>119),:3]=(.35,.39,.42)
label(tex,'APEXLAB',189,32,10,10,(1,.98,.96),3)
tex[22:106,643:648,:3]=(.97,.17,.09)
label(tex,'SPIELBERG',688,44,6,6,(.82,.9,.96))
print_texture(board,'Raceway print',tex)
tex=np.ones((64,384,4))
tex[:,:,:3]=(.016,.019,.025)
label(tex,'12:15:51',27,8,7,7,(1,.80,.18))
print_texture(clock,'Timing preview',tex)

# The local approach is +X, image left is +Y, Z is height.
def face(points, mat, uv=None):
    coords,polys,loops = pieces.setdefault(mat,([],[],[]))
    polys.append(list(range(len(coords),len(coords)+len(points))))
    coords.extend(points)
    if uv: loops.extend(uv)

def solid(p, a, b, c, mat):
    p=Vector(p)
    vs=[p+a*x+b*y+c*z for z in (-.5,.5) for y in (-.5,.5) for x in (-.5,.5)]
    for ids in ((0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)):
        face([vs[i] for i in ids],mat)

def panel(x,y,z,l,w,h,m):
    solid((x,y,z),Vector((l,0,0)),Vector((0,w,0)),Vector((0,0,h)),m)

def beam(start,end,width,mat):
    a,b=Vector(start),Vector(end)
    d=b-a
    n=d.orthogonal().normalized()*width
    solid((a+b)/2,n,d.normalized().cross(n),d,mat)

def banner(x,y,z,w,h,mat,back=False):
    points=[(x,y+(-1 if back else 1)*a*w,z+b*h) for a,b in ((.5,-.5),(-.5,-.5),(-.5,.5),(.5,.5))]
    face(points,mat,[(0,0),(1,0),(1,1),(0,1)])

def ring(x,y,z,r,n):
    return [(x,y+r*math.cos(i*math.tau/n),z+r*math.sin(i*math.tau/n)) for i in range(n)]
def connect(a,b,m):
    for i in range(len(a)):
        face([a[i-1],b[i-1],b[i],a[i]],m)

def build(tier):
    for s in (-1,1):
        y=s*10.34
        panel(0,y,.4,1.3,1.1,.98,concrete)
        panel(0,y,.95,1.18,.89,.12,steel)
        panel(0,y,3.96,.75,.45,5.9,steel)
        for x in (-.42,.42):
            panel(x,y,3.94,.10,.72,5.89,steel)
            if tier:
                panel(x*1.16,y,3.75,.04,.38,4.85,black)
        beam((0,y,4.44),(0,y-s*1.72,6.5),.25,steel)
        if tier>=2:
            for t in (-1,1):
                beam((.34*t,y,4.28),(.34*t,y-s*2.14,6.43),.11,steel)
            for j in range(4):
                panel(-.49,y,1.18+.31*j,.04,.7,.12,red)
    # Box truss, two-sided cladding, rear walk and guardrails.
    panel(0,0,7.22,1.14,21.48,1.62,black)
    for side in (-1,1):
        for z in (6.405,8.04):
            panel(.55*side,0,z,.16,21.6,.09,steel)
        for y in (-5.29,5.29):
            banner(.581*side,y,7.22,10.49,1.53,board,side==1)
    panel(.94,0,6.4,.76,21.46,.12,steel)
    if tier:
        for z in (6.94,7.51):
            panel(1.28,0,z,.047,21.43,.048,steel)
        for i in range(-6,7):
            panel(1.28,1.77*i,6.96,.06,.061,1.12,steel)
        for side in (-1,1):
            panel(0,side*10.77,7.22,1.13,.12,1.58,red)
            panel(-.61,side*10.67,7.22,.08,.12,1.55,red)
            if tier>=2:
                for j in range(5):
                    panel(0,side*10.85,6.78+.19*j,.76,.06,.063,black)
                for x in (-.46,.46):
                    for y in (-.31,.31):
                        panel(x,side*10.34+y,1.06,.095,.095,.12,black)
    if tier>=2:
        for j in range(16):
            y=-10.56+j*1.32
            beam((-.42,y,6.34),(.86,y+1.32,6.34),.095,steel)
        for x in (-.44,.87):
            panel(x,0,6.33,.11,21.24,.115,steel)
        for i in range(-8,9):
            panel(1.29,i*1.22,6.26,.08,.08,.29,black)
    if tier==3:
        for i in range(-10,11):
            panel(.95,i,6.52,.68,.04,.07,black)
        for s in (-1,1):
            for i in range(19):
                panel(.04,10.73*s,1.28+i*.28,.55,.045,.046,steel)
            for x in (-.3,.3):
                panel(x,10.73*s,3.83,.059,.07,5.53,steel)
    # A repeater on each side of the halo. Both banks share the same
    # five circuits, so the extra lenses do not require extra draws.
    for axis in (-5.24,5.24):
        signal_bank(tier,axis)
    # Keep the clock outside the left bank and forward of its wall brace.
    panel(-.80,8.55,5.84,.42,2.66,.90,black)
    banner(-1.02,8.55,5.84,2.55,.70,clock)
    for y in (7.56,9.54):
        panel(-.77,y,6.32,.16,.16,.36,steel)
        panel(-.56,y,6.42,.62,.16,.12,steel)
    if tier:
        for z in (5.41,6.27):
            panel(-1.02,8.55,z,.075,2.66,.042,steel)
    assemble()

def signal_bank(tier,axis):
    panel(-.22,axis,6.17,.38,4.05,.18,black)
    for side in (-1,1):
        panel(-.18,axis+side*1.28,6.33,.23,.18,.32,steel)
    for j in range(5):
        y=axis+(2-j)*.775
        panel(-.21,y,5.515,.57,.72,1.29,rubber)
        if tier:
            panel(-.18,y,6.25,.16,.16,.34,steel)
        for z in (5.225,5.825):
            n=[8,10,12,24][tier]
            front=ring(-.51,y,z,.228,n)
            face(front[::-1],leds[j])
            if tier:
                rim=ring(-.515,y,z,.28,n)
                connect(rim,front,black)
                if tier>=2:
                    connect(ring(-.49,y,z,.28,n),rim,black)
                    lip=ring(-.525,y,z,.29,n)[:n//2+1]
                    for k in range(1,len(lip)):
                        a,b=lip[k-1],lip[k]
                        face([a,b,(-.71,*b[1:]),(-.71,*a[1:])],rubber)
            else: face(ring(-.5,y,z,.275,n)[::-1],black)

def assemble():
    for mat,(coords,polys,loops) in pieces.items():
        geo=bpy.data.meshes.new(mat.name)
        geo.from_pydata(coords,[],polys)
        if loops:
            layer=geo.uv_layers.new(name='Print')
            for loop,uv in zip(layer.data,loops):
                loop.uv=uv
        geo.materials.append(mat)
        geo.update()
        obj=bpy.data.objects.new(mat.name,geo)
        sc.collection.objects.link(obj)

for i,tier in enumerate(('low','medium','high','ultra')):
    for obj in list(sc.objects): bpy.data.objects.remove(obj,do_unlink=True)
    pieces={}
    build(i)
    bpy.ops.export_scene.gltf(filepath=str(work/(tier+'.glb')),export_animations=False,export_yup=True)

def aim(obj,p):
    obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
sc.world.use_nodes=True
sky=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
sky.inputs[0].default_value=(.46,.62,.85,1)
sky.inputs[1].default_value=.88
bpy.ops.object.light_add(type='SUN',location=(-6,-8,14))
sun=bpy.context.object
sun.data.energy=3.7
sun.data.angle=.22
aim(sun,(1,0,0))
bpy.ops.object.camera_add()
cam=sc.camera=bpy.context.object
pos,target,lens={
    'front':((-27,0,4.6),(0,0,4.1),39),
    'side':((.38,-24,4.7),(0,0,4.1),38),
    'quarter':((-20,-17,7.5),(0,0,4.1),35),
    'driver':((-26,-2,1.01),(0,0,4.3),37),
}[view]
cam.location=pos
cam.data.lens=lens
aim(cam,target)
if view=='side':
    sc.render.resolution_x=256
    sc.render.resolution_y=384
if view=='front':
    sc.render.filepath='//references/gantry/front.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art_source'/'spielberg-gantry.blend'))
# Studio floor for contact shadows only, excluded from the asset.
bpy.ops.mesh.primitive_plane_add(size=100)
bpy.context.object.data.materials.append(finish('Apron',(.105,.12,.14),0,.88))
sc.render.filepath=str(preview/(view+'.png'))
bpy.ops.render.render(write_still=True)
