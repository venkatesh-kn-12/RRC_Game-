"""Run via Blender --background art_source/rb22.blend --python tools/finish_cockpit.py.
Build the RB22 cockpit fittings and twenty-two conforming, original race graphics.
The dedicated GLB contains local wheel parts plus chassis-space vinyl.
"""
import math
import sys
from math import pi, sin, cos, atan2
from pathlib import Path
import bpy
from mathutils import Vector
import numpy as np

if not bpy.app.background or 'RB_steer' not in bpy.data.objects:
    raise RuntimeError('Open the approved RB22 source in a background process')
scene = bpy.context.scene
root = Path.cwd()
out = root/'artifacts'/'phase2'/'car'
out.mkdir(parents=True, exist_ok=True)
parts = []
steer = bpy.data.objects['RB_steer']
shell = bpy.data.objects['RB_shell']
N = 2048
texels = np.zeros((N, N, 4), dtype=np.float32)
# All atlas coordinates are bottom-up. Letterforms are hand drawn on a 3 by 5 grid.
def rgb(hexcode):
    return (*[int(hexcode[i:i+2], 16)/255 for i in (0, 2, 4)], 1.)
white, ivory, dark, gold, red = 'ffffff','fff8e4','0a101a','ffb815','ff4023'
hues = ['00f4bb','ff4124','588cff','f4b527','ab86ff','64e2ff','a3ef29','ff7c47']
def rectangle(x,y,w,h,c):
    texels[round(y):round(y+h),round(x):round(x+w)]=rgb(c)
def poly(xy,c):
    x,y=zip(*xy)
    x0,x1=math.floor(min(x)),math.ceil(max(x))
    y0,y1=math.floor(min(y)),math.ceil(max(y))
    yy,xx=np.mgrid[y0:y1,x0:x1]
    mask=np.zeros_like(xx,dtype=bool)
    for (a,b),(u,v) in zip(xy,xy[1:]+xy[:1]):
        if v!=b:
            mask ^= ((b>yy)!=(v>yy)) & (xx < (u-a)*(yy-b)/(v-b)+a)
    texels[y0:y1,x0:x1][mask]=rgb(c)
# Chiselled, slightly inclined digits. Both sides read left to right.
for i,segments in enumerate(('abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg')):
    for weight,color in [(6,dark),(0,white)]:
        def bar(x,y,dx,dy):
            x-=weight; y-=weight; dx+=weight*2; dy+=weight*2
            cut=11
            points=[(x,y+cut),(x+cut,y),(x+dx-cut,y),(x+dx,y+cut),
                    (x+dx,y+dy-cut),(x+dx-cut,y+dy),(x+cut,y+dy),(x,y+dy-cut)]
            poly([(200*i+u+(v-165)*.10,v) for u,v in points],color)
        if i==1:
            bar(97,20,57,290)
            poly([(200*i+39,252),(200*i+116,310),(200*i+145,254),(200*i+40,199)],color)
        else:
            for k,seg in zip('abcdefg',[(39,264,122,46),(118,166,45,134),(118,29,45,134),
                    (39,20,122,46),(37,29,45,134),(37,166,45,134),(40,142,120,45)]):
                if k in segments: bar(*seg)
# A cut checker ribbon, three timing bars and an electric isolation warning.
for j in range(3):
    for i in range(7):
        x=26+i*66+j*15; y=368+j*52
        poly([(x,y),(x+59,y),(x+74,y+46),(x+15,y+46)],ivory if (i+j)%2==0 else dark)
poly([(15,352),(471,352),(475,361),(18,361)],gold)
for j in range(3):
    x=604+j*136
    poly([(x,360),(x+93,360),(x+175,530),(x+82,530)],[white,ivory,gold][j])
poly([(1120,355),(1370,355),(1245,546)],dark)
poly([(1139,366),(1351,366),(1245,528)],gold)
poly([(1251,498),(1205,435),(1242,435),(1229,390),(1285,457),(1247,457),(1284,498)],dark)
for i in range(4):
    x=1440+123*i
    poly([(x,365),(x+35,365),(x+114,452),(x+35,532),(x,532),(x+77,452)],ivory if i<3 else gold)
colors=[dark,'363c46','747e8b','141821',white,ivory,gold,red,*hues]
# One atlas, one draw. Fit five new die-cut designs above the palette.
# Scored twin ribbons with a brass leading edge and a broken tail.
poly([(7,570),(358,572),(602,591),(602,701),(98,691)],dark)
for j,c in enumerate([gold,ivory,ivory]):
    y=574+j*41
    poly([(14,y),(367,y+10),(515,y+30),(120,y+27)],c)
    for i in range(3):
        x=476+39*i
        poly([(x,y+5),(x+21,y+5),(x+41,y+29),(x+20,y+29)],c)
# Braking-zone stripes stepping down into a fine line.
for i in range(9):
    x=635+i*42
    y=574+i*8
    poly([(x,y),(x+23,y),(x+55,701),(x+32,701)],ivory if i%3 else gold)
poly([(628,566),(1025,566),(1003,585),(641,575)],dark)
# A small lift-ring stencil. Stagger the chevrons on each side of it.
for radius,c in [(66,dark),(57,ivory),(44,dark),(34,gold)]:
    poly([(1125+radius*cos(i*pi/24),635+radius*sin(i*pi/24)) for i in range(48)],c)
poly([(1097,630),(1116,630),(1116,605),(1135,605),(1135,630),(1154,630),(1125,669)],dark)
for i in range(5):
    x=1222+i*68
    poly([(x,583),(x+33,583),(x+81,688),(x+48,688)],dark if i%2 else ivory)
# A long split stripe to follow the taper of the nose.
poly([(1600,691),(1996,660),(2030,586),(1767,629)],dark)
poly([(1597,699),(2007,676),(2030,646),(1828,658)],ivory)
poly([(1750,628),(2025,605),(2039,576),(1917,593)],gold)
for i,c in enumerate(colors):rectangle(i*128,724,128,34,c)
def tone(c):
    return ((64+colors.index(c)*128)/N,741/N)
# Photographic-scale twill and stitched fabric. Original procedural materials.
y,x=np.indices((1280,N),dtype=np.float32)
a,b=(x+y)/34,(x-y)/34
thread=np.where((np.floor(a)+np.floor(b))%4<2,a,b)
w=.094+.104*np.sin(thread*pi)**2+.029*np.sin(thread*pi*5)**2
texels[768:,:,:3]=w[:,:,None]*np.array([.91,.97,1.06])
texels[768:,:,3]=1
# Glove knit strip, 176px wide. UVs stop before the printed controls.
knit=.095+.04*np.sin(.9*x[:,:176]+.5*y[:,:176])**2+.03*np.cos(.36*y[:,:176])**2
texels[768:,:176,:3]=knit[:,:,None]*np.array([.81,.91,1.14])
font = dict(zip('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',[
'75557','26227','71747','71717','55711','74717','74757','71111','75757','75717',
'25755','65656','74447','65556','74647','74644','74557','55755','72227','11152',
'55655','44447','57755','57775','25552','75744','25573','75655','74717','72222',
'55557','55552','55775','55255','55222','71247']))
def label(x,y,txt,c=white,size=6):
    for i,ch in enumerate(txt):
        for j,bits in enumerate(font[ch]):
            for k in range(3):
                if int(bits)&(4>>k):
                    rectangle(1024+8*x+size*(i*4+k-2*len(txt)+.5),1344+8*y+(1.5-j)*size,size,size,c)
def ring(x,y,r0,r1,c):
    cx,cy=round(1024+x*8),round(1344+y*8)
    k=math.ceil(r1*8)+2
    Y,X=np.mgrid[-k:k,-k:k]
    r=np.hypot(X,Y)/8
    texels[cy-k:cy+k,cx-k:cx+k][(r>=r0)&(r<=r1)]=rgb(c)
for j,x in enumerate((-49,0,49)):
    label(x,-61,['ENTRY','PHASE','EXIT'][j],size=6)
    ring(x,-33,0,21.6,dark)
    ring(x,-33,20.1,20.5,ivory)
    for k in range(12):
        ang=k*pi/6
        label(x+16.9*sin(ang),-33+16.9*cos(ang),str(k+1),hues[(k//3+j)%8],5)
        ring(x+13.6*sin(ang),-33+13.6*cos(ang),0,.6,ivory)
button_pos=[(75,53),(99,41),(75,28),(93,65)]
for s in (-1,1):
    for j,(x,y) in enumerate(button_pos):
        ring(s*x,y,8.4,9.6,ivory if j==0 else '788491')
        label(s*x,y-12.8,('RAD','PIT','DIF','OK','LIM','BAL','MAP','ACK')[j+(s>0)*4],size=5)
    label(s*74,-5,'TRQ' if s>0 else 'MIX',size=6)
label(0,2,'LIFT',size=5)
# Opaque atlas for controls. Only the vinyl material uses its coverage channel.
img=bpy.data.images.new('RB22 detail atlas',width=N,height=N,alpha=True)
img.pixels.foreach_set(texels.ravel())
img.pack()
def finish(name,metal,rough,cut=False):
    m=bpy.data.materials.new(name)
    if not m.use_nodes: m.use_nodes=True
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    node=m.node_tree.nodes.new('ShaderNodeTexImage')
    node.location.x=bs.location.x-350
    node.image=img
    m.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
    if cut:
        m.node_tree.links.new(node.outputs['Alpha'],bs.inputs['Alpha'])
    return m
panel=finish('Carbon console',.30,.365)
fabric=finish('Glove knit',.02,.81)
vinyl=finish('Cut vinyl',.14,.25,True)
screen=bpy.data.materials.new('Telemetry')
screen.diffuse_color=(.004,.007,.011,1)
vertices=[]; faces=[]; uvs=[]; smoothing=[]
def face(points,uv,smooth=False):
    faces.append(list(range(len(vertices),len(vertices)+len(points))))
    vertices.extend(points)
    uvs.extend([tone(uv)]*len(points) if isinstance(uv,str) else uv)
    smoothing.append(smooth)
def build(name,mat):
    # Weld coincident coordinates at each patch while retaining per-loop UVs.
    ids={}; indices=[]
    for v in vertices:
        key=tuple(round(k,7) for k in v)
        indices.append(ids.setdefault(key,len(ids)))
    m=bpy.data.meshes.new(name)
    m.from_pydata(list(ids),[],[[indices[i] for i in f] for f in faces])
    m.update()
    m.materials.append(mat)
    layer=m.uv_layers.new(name='Atlas')
    layer.data.foreach_set('uv',np.asarray(uvs,dtype='f').ravel())
    m.polygons.foreach_set('use_smooth',np.asarray(smoothing,dtype=bool))
    m.validate(clean_customdata=False)
    m.update()
    assert not m.validate(clean_customdata=False),name
    o=bpy.data.objects.new(name,m)
    scene.collection.objects.link(o)
    parts.append(o)
    print(name,'triangles',sum(len(f)-2 for f in faces),flush=True)
    vertices.clear(); faces.clear(); uvs.clear(); smoothing.clear()
    return o
# Clip each design against real shell triangles in its own projection. This
# follows the exact curvature without a stack of transparent floating planes.
triangles=[]
for p in shell.data.polygons:
    if p.material_index!=1:continue
    points=[shell.data.vertices[i].co.copy() for i in p.vertices]
    triangles.append((p.center.copy(),p.normal.copy(),points))
def patch(center,right,up,size,region,depth):
    center=Vector(center);right=Vector(right);up=Vector(up)
    normal=right.cross(up)
    w,h=size; u,v,W,H=region
    def clip(points,axis,bound,sgn):
        result=[]
        for a,b in zip(points,points[1:]+points[:1]):
            p=sgn*((a-center).dot(axis)-bound)
            q=sgn*((b-center).dot(axis)-bound)
            if p>=0:result.append(a)
            if (p>=0)!=(q>=0):result.append(a.lerp(b,p/(p-q)))
        return result
    count=0
    for c,n,points in triangles:
        if n.dot(normal)<.24 or abs((c-center).dot(normal))>depth: continue
        if abs((c-center).dot(right))>w/2+.22 or abs((c-center).dot(up))>h/2+.22:continue
        for axis,ex in ((right,w/2),(up,h/2)):
            points=clip(clip(points,axis,-ex,1),axis,ex,-1)
        # Clip vertices on shared triangle edges can coincide.
        points=list({tuple(round(k,6) for k in a):a for a in points}.values())
        if len(points)<3:continue
        uv=[((u+W*(.5+(a-center).dot(right)/w))/N,(v+H*(.5+(a-center).dot(up)/h))/N) for a in points]
        face([a+normal*.0013 for a in points],uv)
        count+=1
    assert count, (center,region)
def mark(center,w,h,region,side=0,depth=.075):
    right=(-side,0,0) if side else (0,1,0)
    up=(0,0,1) if side else (-1,0,0)
    if region=='12':
        for i in range(2):
            patch(Vector(center)+Vector(right)*((i-.5)*w*.5),right,up,(w*.5,h),(201+i*200,0,198,330),depth)
    else:
        patch(center,right,up,(w,h),region,depth)
checker=(0,345,560,200); bars=(585,345,480,200)
bolt=(1110,350,270,204); arrow=(1420,355,575,185)
for s in (-1,1):
    mark((-.314,.13*s,.906),.228,.149,'12',s)
    mark((.112,.612*s,.501),.40,.098,checker,s)
    mark((.92,.25*s,.573),.174,.080,bars,s)
    mark((.718,.292*s,.679),.069,.141,arrow)
    # The two sides follow the same rearward sweep. Mirror only abstract art.
    def sweep(center,w,h,region,depth):
        u,v,du,dv=region
        mark(center,w,h,(u+du,v,-du,dv) if s<0 else region,s,depth)
    sweep((-1.052,.192*s,.745),.67,.122,(0,558,610,154),.136)
    sweep((.082,.607*s,.405),.52,.053,(617,559,418,151),.086)
    mark((.447,.613*s,.543),.083,.083,(1050,561,151,149),s)
    sweep((-.364,.475*s,.496),.212,.079,(1212,565,377,135),.10)
    sweep((1.44,.214*s,.622),.568,.084,(1590,566,456,146),.086)
mark((1.905,0,.664),.204,.279,'12')
mark((1.454,0,.730),.19,.068,checker)
mark((2.225,0,.524),.118,.053,bars)
mark((1.246,0,.73),.081,.067,bolt)
graphics=build('RaceMarks',vinyl)
graphics['design']='22 independent patches. The first two atlas columns in use represent the 1 and 2 glyphs.'
# Coordinates in mm, horizontal, vertical and depth towards the driver.
def pt(x,y,d):
    return (-d*.001,-x*.001,y*.001)
def panel_uv(x,y):
    return ((1024+8*x)/N,(1344+8*y)/N)
def outline(w,h,r,x=0,y=0):
    return [(x+sx*(w/2-r)+r*cos(a),y+sy*(h/2-r)+r*sin(a))
        for j,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1)))
        for a in [(j+k/4)*pi/2 for k in range(5)]]
def surround(x,y,rings,cap):
    prev=None
    for w,h,r,d,c in rings:
        a=outline(w,h,r,x,y)
        b=[pt(u,v,d) for u,v in a]
        if prev:
            for i in range(len(b)): face([prev[i-1],prev[i],b[i],b[i-1]],c,True)
        prev=b
    face(b,[panel_uv(u,v) for u,v in a] if cap=='weave' else cap)
def dial(x,y,rings,count=20):
    prev=None
    for r,d,c in rings:
        b=[pt(x+r*cos(i*2*pi/count),y+r*sin(i*2*pi/count),d) for i in range(count)]
        if prev:
            for i in range(count): face([prev[i-1],prev[i],b[i],b[i-1]],c,True)
        prev=b
    face(b,c)
surround(0,7,[(178,144,18,4,dark),(178,144,18,9,'141821'),(175,141,18,10,'363c46')],'weave')
# Printed extensions wrap the shoulders of the original handles.
for s in [-1,1]:
    surround(s*89,48,[(47,57,11,3,dark),(46,56,11,9.0,dark),(44,54,11,10.5,'363c46')],'weave')
    for i,(x,y) in enumerate(button_pos):
        c=hues[i+(4 if s>0 else 0)]
        dial(s*x,y,[(8,10,dark),(8,12,'747e8b'),(7.2,13,'363c46'),(6.8,13.5,dark),(6.1,15,c),(5.5,16,c)],18)
        if i==0:
            dial(s*x,y,[(2.6,16,dark),(2.3,16.5,dark)],10)
    for i in range(4):
        dial(s*76,11+i*4,[(1.55,10,dark),(1.28,12,hues[i])],8)
    for i in range(7):
        y=-15-i*3.6
        surround(s*75,y,[(10,3,1,10,dark),(9,2.6,.8,15,'363c46')],gold if i==2 else '747e8b')
    for x,y in [(62,68),(62,5),(80,-48),(25,-55)]:
        dial(s*x,y,[(2.6,10,dark),(2.1,11.6,'747e8b'),(1.3,11.65,dark)],8)
for i,x in enumerate([-49,0,49]):
    dial(x,-33,[(13,10,dark),(13,12,'747e8b'),(11.7,13,'141821'),(11,16,'363c46'),(9.6,20,dark)],24)
    ang=[-.55,.17,1.22][i]
    a=[(x+u*cos(ang)+v*sin(ang),-33+v*cos(ang)-u*sin(ang)) for u,v in [(-2.8,-8),(2.8,-8),(2.8,6),(0,11),(-2.8,6)]]
    face([pt(u,v,20.3) for u,v in a],[red,gold,'64e2ff'][i])
surround(0,42,[(128,67,7,10,dark),(127,66,6,13,'363c46'),(125,64,5,14,dark)],dark)
console=build('WheelTrim',panel)
# One screen carries the live instruments and shift bar. The texture is
# updated from simulation telemetry in the browser, never from the reference.
face([pt(x,y,14.35) for x,y in [(-60,12),(60,12),(60,72),(-60,72)]],[(0,0),(1,0),(1,1),(0,1)])
lcd=build('WheelDisplay',screen)
# Tailored gauntlets. Section tables follow the back of the glove over the
# knuckles and taper around the grips. The cuffs slide into the suit.
for s in (-1,1):
    def loft(rows,mat='knit',n=16):
        prev=None
        for j,(x,y,d,w,t) in enumerate(rows):
            loop=[]
            for i in range(n):
                a=i*2*pi/n
                u,v=cos(a),sin(a)
                u=math.copysign(abs(u)**.78,u)
                v=math.copysign(abs(v)**.82,v)
                loop.append(pt(s*(x+w*u),y,t*v+d))
            if j==0:face(loop if s<0 else loop[::-1],dark)
            if prev:
                for i in range(n):
                    quad=[prev[i-1],prev[i],loop[i],loop[i-1]]
                    uv=[((8+160*k/n)/N,(778+1214*y0/(len(rows)-1))/N)
                        for k,y0 in [(i,j-1),(i+1,j-1),(i+1,j),(i,j)]]
                    if s==1:quad.reverse();uv.reverse()
                    face(quad,uv if mat=='knit' else mat,True)
            prev=loop
        face(loop if s>0 else loop[::-1],dark)
    def seam(path,color,r=.57):
        prev=None
        for j,(x,y,d) in enumerate(path):
            tangent=Vector(path[min(len(path)-1,j+1)])-Vector(path[max(0,j-1)])
            u=tangent.cross(Vector((0,0,1))).normalized()*r
            v=u.cross(tangent.normalized())
            ring=[]
            for i in range(5):
                vec=Vector((x,y,d))+u*cos(i*2*pi/5)+v*sin(i*2*pi/5)
                ring.append(pt(s*vec.x,vec.y,vec.z))
            if prev:
                for i in range(5):
                    q=[prev[i-1],prev[i],ring[i],ring[i-1]]
                    face(q if s>0 else q[::-1],color,True)
            prev=ring
    loft([(141,-129,58,34,28),(140,-105,50,30,26),(137,-86,44,29,24),
          (136,-81,41,27,22),(136,-74,39,28,22),(133,-68,36,25,21),
          (131,-58,33,26,22),(128,-46,30,28,24),(126,-29,28,30,25),
          (125,-15,24,30,24),(125,1,20,30,22),(124,12,18,28,20),
          (123,21,17,24,18),(123,28,15,18,12),(122,31,14,9,6)])
    loft([(139,-103,50,32,27),(138,-98,49,33,28),(136,-84,43,32,27),
          (136,-81,42,31,25)],dark)
    loft([(139,-104,51,32,28),(139,-101,50,32.5,28)],ivory)
    loft([(137,-88,45,33,28),(136,-85,44,33,27)],red)
    for j in range(4):
        y=23-18*j
        loft([(134,y-11,-3,9,10),(137,y-7,-3,15,17),(138,y,-4,17,19),
              (137,y+6,-6,16,18),(132,y+9,-9,12,13)],'141821',10)
        seam([(152,y-5,4),(153,y,2),(152,y+4,-1),(149,y+7,-4)],'747e8b',.53)
    loft([(115,-33,32,7,7),(111,-21,32,15,12),(105,-7,31,16,14),
          (101,3,28,14,13),(96,9,26,12,11),(92,14,21,10,11),
          (91,19,17,8,8),(91,22,15,4,5)],'knit',12)
    seam([(115,-21,44),(108,-7,45),(103,3,41),(96,10,37),(90,18,26)],'747e8b')
    seam([(147,9,33),(148,-6,39),(148,-23,46),(147,-44,50),
          (144,-53,53),(143,-67,57),(145,-80,64)],'747e8b',.7)
    seam([(115,-15,47),(115,-27,51),(118,-35,52),(123,-47,54),(126,-61,56),(128,-76,61)],dark,1.2)
    for k in range(3):
        seam([(124,-39-k*6,55+k),(132,-36-k*6,53.7+k),(139,-29-k*6,52+k)],red if k==0 else ivory,.86)
    loft([(205,-326,369,50,44),(181,-244,239,47,38),(163,-183,153,41,38),
          (153,-151,101,38,34),(145,-137,79,38,33),(143,-128,67,36,30),
          (141,-116,57,33,26)])
gloves=build('Gauntlets',fabric)
for o in [console,lcd,gloves]:
    o.location=steer.location
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
# gltfpack strips TEXCOORD_0 on an untextured material. Use the existing
# atlas binding for export, then supply the live canvas on this mesh in-game.
lcd.data.materials[0]=panel
bpy.ops.export_scene.gltf(filepath=str(out/'equipment.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_copyright=scene['credit'])
lcd.data.materials[0]=screen
if '--export-only' in sys.argv:
    sys.exit(0)
# Keep the exported pivot for artwork in the studio. The runtime parents
# instruments to the animated shaft using these same local coordinates.
# Sample data for the Blender stills. The game binds its own live texture.
texels=np.zeros((256,512,4),dtype=np.float32)
rectangle(0,0,512,256,'030910')
def readout(x,y,text,scale,c=white):
    label((x-1024)/8,(y-1344)/8,text,c,scale)
for i in range(17):
    rectangle(13+i*29,228,21,16,'3ef995' if i<7 else red if i<13 else '57a9ef' if i<15 else '23313e')
readout(256,150,'6',24)
readout(80,188,'LAP2',6,'ace6ef')
readout(80,132,'248',10)
readout(80,84,'KMH',4,'ace6ef')
readout(424,180,'11500',6,hues[0])
readout(424,132,'RPM',4,'ace6ef')
readout(424,86,'09184',5)
readout(256,51,'FUEL87',4,gold)
for i in (0,1):
    readout(55+i*402,51,str(88+i),4)
    readout(55+i*402,21,str(91-i),4)
rectangle(130,26,252,10,'273642')
rectangle(130,26,220,10,gold)
sim=bpy.data.images.new('Telemetry preview',width=512,height=256)
sim.pixels.foreach_set(texels.ravel())
sim.pack()
screen.use_nodes=True
node=screen.node_tree.nodes.new('ShaderNodeTexImage')
node.image=sim
bs=next(n for n in screen.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
bs.inputs['Base Color'].default_value=(.001,.002,.004,1)
bs.inputs['Roughness'].default_value=.55
bs.inputs['Emission Strength'].default_value=1.8
screen.node_tree.links.new(node.outputs['Color'],bs.inputs['Emission Color'])
cam=scene.camera
def aim(p):
    cam.rotation_euler=(Vector(p)-cam.location).to_track_quat('-Z','Y').to_euler()
scene.cycles.samples=4
scene.render.resolution_x,scene.render.resolution_y=1280,752
scene.render.threads=6
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art_source'/'rb22-cockpit.blend'),compress=True)
def render(name,loc,target,lens=65):
    cam.data.lens=lens
    cam.location=loc
    aim(target)
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
for name,p in {'side':(0,-11.35,1.35),'right':(0,11.35,1.35),'front':(8.25,0,1.44),
    'three-quarter':(7,-7.8,3.15),'overhead':(0,-.01,11.4)}.items():
    render(name,p,(0,0,.51))
graphics.hide_render=True
for obj in scene.objects:
    if obj.type=='MESH' and obj not in [gloves,console,lcd,steer] and obj.name.startswith('RB_'):
        obj.hide_render=True
# Isolate the steering assembly for orthogonal inspection under softboxes.
for ob in scene.objects:
    if ob.type=='LIGHT':ob.data.energy*=.85
cam.data.clip_start=.004
for name,loc in {'front':(.061,0,.63),'side':(.63,-.76,.66),'three-quarter':(.22,-.365,.80)}.items():
    render('wheel-'+name,loc,(.815,0,.63),60)
