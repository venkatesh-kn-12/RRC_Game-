"""ApexLab metric paddock library. Blender 5.3, in a fresh file or via MCP.
X follows the facade, -Y faces the road. Dimensions are in metres.
"""
from pathlib import Path
import math
import random
import sys
import bpy
from mathutils import Vector, Matrix
sys.path.insert(0,str(Path(__file__).parent))
from spielberg_grandstand import Form, surface, study_scene, export_glb, sc, cache, tiers, art
sys.path.pop(0)

chalk=(.73,.75,.74)
silver=(.32,.374,.42)
carbon=(.027,.038,.054)
ink=(.009,.015,.022)
glass=(.045,.103,.154)
floor=(.27,.293,.295)
accent=(.81,.073,.018)
gold=(.92,.51,.038)
pine=(.043,.16,.066)
bark=(.112,.065,.033)

def tint(c,a):
    return tuple(min(1,x*a) for x in c)

def shell(m,at,levels,sides,c,rng=None):
    """Loft offset elliptical rings, with shared edge vertices."""
    bottom=len(m.points)
    x,y,z=at
    for h,rx,ry,dx,dy in levels:
        for i in range(sides):
            u=math.tau*i/sides
            scale=rng.uniform(.78,1.2) if rng else 1
            m.points.append((x+dx+rx*scale*math.cos(u),y+dy+ry*scale*math.sin(u),z+h))
    for row in range(len(levels)-1):
        start=bottom+row*sides
        for j in range(sides):
            a,b=start+j,start+(j+1)%sides
            m.face((a,b,b+sides,a+sides),tint(c,rng.uniform(.72,1.15) if rng else 1.))
    top=bottom+(len(levels)-1)*sides
    m.face([bottom+i for i in reversed(range(sides))],tint(c,.6))
    m.face([top+i for i in range(sides)],c)

def rail(m,x,y,z,length,n):
    for h in (.51,1.03):
        m.bar((x,y,z+h),(x+length,y,z+h),.048,silver)
    for j in range(n):
        xx=x+length*j/n
        m.bar((xx,y,z),(xx,y,z+1.06),.06,silver)

def pit(level):
    m=Form()
    # Three drive-through bays with recessed roller doors, soffits and a gallery.
    m.block((0,4.49,.04),(20,8.3,.14),floor)
    m.block((0,7,2),(20,3.48,4),carbon)
    for sign in (-1,1):
        m.block((sign*9.91,4.32,2.04),(.16,1.97,3.95),silver)
        m.block((sign*9.96,4.36,2.86),(.06,1.5,.82),carbon)
        for h in range(level*3):
            m.block((sign*9.97,4.36,2.51+.69*h/(level*3)),(.06,1.39,.037),silver)
    m.block((0,4,4.16),(20,9,.34),silver)
    m.block((0,4.9,5.82),(20,7.53,2.93),glass)
    m.block((0,4.08,7.416),(20,9.14,.264),chalk)
    m.block((0,-.573,4.142),(20,.157,.59),carbon)
    m.block((0,-.674,4.39),(20,.062,.084),accent)
    m.block((0,-.524,7.424),(20,.126,.145),silver)
    for k in range(3):
        x=20*(k-1)/3
        m.block((x,3.22,2.06),(6.36,.18,3.91),ink)
        m.block((x,3.11,2.02),(5.91,.13,3.7),tint(silver,.6+.1*k))
        m.block((x,1.68,3.66),(5.97,2.93,.13),carbon)
        m.block((x,.137,3.65),(5.98,.19,.44),accent)
        m.block((x,.025,3.67),(2.32,.05,.21),chalk)
        for sign in (-1,1):
            xx=x+sign*3.06
            m.block((xx,1.84,2.045),(.42,3.12,4.09),tint(chalk,.66))
            m.block((xx,.221,1.98),(.36,.142,3.91),silver)
            m.block((xx,.12,.47),(.363,.1,.63),carbon)
            m.block((xx,.099,.81),(.364,.155,.095),gold)
        for h in range([3,6,10,18][level]):
            m.block((x,3.028,.26+3.41*h/[3,6,10,18][level]),(5.91,.05,.041),carbon)
        for j in range(k+1):
            m.block((x-.15*k+.3*j,-.668,4.095),(.16,.035,.27),chalk,Matrix.Rotation(.27,3,"Y"))
        if level:
            for dx in [-2.56,2.56]:
                m.block((x+dx,2,1.06),(.39,1.17,1.95),carbon)
                m.block((x+dx,1.39,1.24),(.294,.066,.5),silver)
            m.block((x,1.41,3.57),(4.12,.184,.056),chalk)
            m.block((x,5.3,7.853),(3.5,2.53,.63),silver)
            for j in range(4*level):
                m.block((x-1.45+3*j/(4*level),4.02,7.835),(.111,.069,.39),carbon)
    # Balcony, vertical mullions, shade blades and folded canopy.
    rail(m,-10,-.34,4.33,20,6+level*3)
    for j in range(12):
        x=-10+20*j/12
        m.block((x+.049,1.084,5.84),(.1,.172,2.9),chalk)
        if level:
            m.bar((x+.08,1.03,6.74),(x+.08,-.44,7.29),.076,silver)
            m.block((x+.836,.969,6.62),(1.585,.201,.061),silver)
            m.block((x+.836,1.069,5.1),(1.57,.155,.10),silver)
    for k in range(6+level*6):
        x=-9.57+19*k/(6+level*6)
        m.block((x,4.03,7.236),(.115,8.88,.131),carbon)
    if level>=2:
        for i in range(26):
            m.block((-9.6+i*.765,-.32,4.73),(.042,.039,.79),silver)
        for side in (-1,1):
            for i in range(4):
                m.block((side*9.94,1.8+i*1.94,5.89),(.113,.14,2.84),silver)
    if level==3:
        for i in range(12):
            for j in range(6):
                m.block((-9.17+i*20/12,.84-j*.199,7.015+j*.043),(1.58,.113,.035),silver)
    return m

def marshal(level):
    m=Form()
    # Raised booth with a cantilevered visor, access steps, signal housing and rails.
    m.block((0,.12,.51),(2.62,1.96,1.01),floor)
    m.block((0,.08,1.41),(2.53,1.87,.84),accent)
    m.block((0,.944,2.24),(2.4,.144,1.76),carbon)
    for x in (-1.19,1.19):
        for y in (-.804,.88): m.bar((x,y,1.77),(x,y,3.25),.093,chalk)
    m.block((0,0,3.22),(2.96,2.51,.142),chalk,Matrix.Rotation(.083,3,"X"))
    m.block((0,-1.23,3.08),(2.97,.116,.194),carbon)
    m.block((0,-.891,1.814),(2.61,.186,.099),chalk)
    m.block((.753,-.999,2.29),(.622,.127,.394),ink)
    for i,c in enumerate([accent,gold,(.049,.615,.219)]):
        m.block((.558+.192*i,-1.071,2.3),(.137,.028,.144),c)
    for j in range(5):
        m.block((-1.44-j*.257,.388,.489-j*.1),(.27,1,.994-j*.2),floor)
    if level:
        for s in (-.08,.858):
            m.bar((-1.27,s,1.95),(-2.57,s,.908),.052,silver)
            m.bar((-2.55,s,.14),(-2.55,s,.942),.052,silver)
        m.bar((1.055,.73,3.17),(1.055,.73,4.49),.041,carbon)
        for h in range(2+level*2):
            m.block((0,-.877,1.094+h*.62/(2+level*2)),(2.27,.037,.032),chalk)
    return m

def tower(level):
    m=Form()
    n=6+level*2
    shell(m,(0,0,0),[(0,.42,.42,0,0),(.5,.42,.42,0,0),(.69,.18,.18,0,0),(12,.108,.108,0,0)],n,silver)
    m.block((0,0,11.77),(3.23,.27,.23),carbon)
    for j in range(3):
        x=(j-1)*1.1
        rot=Matrix.Rotation(.466,3,"X")
        m.block((x,0,12.22),(1,.27,.691),carbon,rot)
        m.block((x,-.137,12.15),(.925,.055,.587),chalk,rot)
        if level:
            for i in range(2+level):
                m.block((x-.435+i*.864/(1+level),-.169,12.141),(.024,.032,.58),silver,rot)
    if level>=2:
        for h in range(26): m.bar((-.151,.22,1.3+h*.39),(.151,.22,1.3+h*.39),.031,silver)
        for x in [-.15,.15]: m.bar((x,.22,1.3),(x,.22,11.2),.032,silver)
    return m

def canopy(level):
    m=Form()
    # Ridge tent with stitched contrasting valances.
    for s in (-1,1):
        rot=Matrix.Rotation(-s*.36,3,"Y")
        m.block((-s*1.21,0,3.05),(2.64,4.64,.083),chalk,rot)
        for d in (-1,1):
            m.bar((s*2.31,d*2.16,0),(s*2.31,d*2.16,2.64),.067,silver)
            if level: m.bar((0,d*2.16,3.49),(s*2.34,d*2.16,2.59),.078,carbon)
        m.block((s*2.4,0,2.48),(.098,4.63,.241),accent)
        m.block((0,s*2.28,2.48),(4.86,.096,.241),accent)
        if level>=2:
            for j in range(level*3):
                m.bar((s*2.4,-2.27+j*1.5/level,2.63),(0,-2.27+j*1.5/level,3.534),.035,silver)
    return m


def guard(level):
    m=Form()
    for h in (.21,.51,.81):
        for sign in (-1,1):
            m.block((0,0,h+sign*.057),(4,.058,.169),silver,Matrix.Rotation(-sign*.46,3,"X"))
    for x in (-1.9,0):
        m.block((x,.115,.53),(.104,.146,1.06),carbon)
        if level:
            for h in (.21,.51,.81): m.block((x,-.064,h),(.063,.03,.063),chalk)
    if level>=2:
        m.block((1.28,-.052,.51),(.25,.059,.156),gold)
    if level==3:
        for h in (.21,.51,.81): m.block((1.58,-.064,h),(.063,.03,.063),chalk)
    return m

def cypress(level):
    m=Form()
    rng=random.Random(821)
    shell(m,(0,0,0),[(0,.22,.2,0,0),(4.6,.155,.15,.063,0),(7.89,.05,.06,0,0)],5+level,bark,rng)
    for i in reversed(range(4+level)):
        t=i/(4+level)
        h=1.95+5.94*t
        w=1.92-1.41*t
        shell(m,(0,0,h),[(0,.33,.34,0,0),(.37,w,w*.87,.1,-.11),(1.27,w*.74,.76*w,0,.02),(2.32,.105,.1,.18,0)],6+level*3,tint(pine,.59+t*.67),rng)
        for k in range(level*3):
            a=k*math.tau/(level*3)+i*1.381
            s,c=math.sin(a),math.cos(a)
            shell(m,(s*w*.63,c*w*.63,h+.34),[(0,.154,.16,s*w*.48,c*w*.48),(.33,.52*w,.48*w,0,0),(1.036,.05,.048,-s*.48,-c*.48)],5,tint(pine,.602+rng.random()*.8),rng)
    return m

def verge(level,stone):
    m=Form()
    rng=random.Random(301)
    if stone:
        for x,y,r in [(0,0,.91),(1.135,.26,.55),(-.96,-.26,.432),(.128,-.72,.3)]:
            shell(m,(x,y,-.082),[(0,r,r*.68,0,0),(r*.39,.95*r,.74*r,0,.037),(r*.735,.64*r,.51*r,.052,.105),(r*.8,.29*r,.32*r,.182,.151)],5+level*2,(.337,.274,.21),rng)
    else:
        for _ in range(20+level*22):
            x,y=rng.uniform(-.88,.88),rng.uniform(-.44,.44)
            for _ in range(3):
                a=rng.random()*math.tau
                h=rng.uniform(.14,.44)
                dx,dy=math.sin(a),math.cos(a)
                j=len(m.points)
                m.points.extend([(x-.03*dy,y+.03*dx,-.006),(x+.03*dy,y-.03*dx,-.006),(x+dx*h*.51,y+dy*h*.51,h)])
                m.face((j,j+1,j+2),tint((.192,.28,.078),rng.uniform(.53,1.46)))
    return m

parts={"PitBlock":pit,"Tower":tower,"Post":marshal,"Tent":canopy,"Guard":guard,
       "Fir":cypress,"Tussock":lambda l:verge(l,False),"Stones":lambda l:verge(l,True)}
def assemble():
    target=art/"circuit-kit.blend"
    if target.exists(): raise FileExistsError(target)
    scene=study_scene("Paddock study")
    scene.render.resolution_x=896
    scene.render.resolution_y=448
    scene.cycles.samples=6
    scene.view_settings.exposure=.3
    layouts={"PitBlock":(0,0,0),"Tower":(-11,2,0),"Post":(13,.1,0),"Tent":(-14.62,3,0),
              "Guard":(12,-2.45,0),"Fir":(-17.67,8,0),"Tussock":(-10.74,-1.09,0),"Stones":(-12.6,-.85,0)}
    for i,tier in enumerate(tiers):
        objects=[]
        for name,fn in parts.items():
            mat=surface("Paddock metal",.36,.42) if name in ("Guard","Tower") else surface("Paddock facade",.21,.56) if name in ("PitBlock","Post") else surface("Paddock matte",0,.86)
            ob=fn(i).create(name,mat)
            objects.append(ob)
        export_glb("kit-"+tier,objects)
        collection=bpy.data.collections.new("Kit "+tier)
        scene.collection.children.link(collection)
        collection.hide_render=i!=3
        collection.hide_viewport=i!=3
        for ob in objects:
            ob.location=layouts[ob.name]
            ob.name+=" "+tier
            sc.collection.objects.unlink(ob)
            collection.objects.link(ob)
    ground=Form()
    ground.block((0,0,-.145),(140,100,.24),(.114,.121,.128))
    ground.block((0,-3.55,0),(140,.105,.007),chalk)
    base=ground.create("Study apron",surface("Paddock matte"))
    sc.collection.objects.unlink(base)
    scene.collection.objects.link(base)
    scene["Units"]="Metres. Original assets. Road at -Y. Master frontage 20 m."
    scene["Levels"]="One collection for each quality setting. Enable one at a time."
    view("quarter",False)

def view(angle,render=True):
    scene=bpy.data.scenes["Paddock study"]
    cam=scene.camera
    eye,focus,lens={
        "front":((0,-45,4.72),(0,1,4.72),42),
        "side":((37,-4,6.6),(0,2.8,4.16),29),
        "quarter":((-22,-32,6.23),(-2,2,4.6),31)
    }[angle]
    cam.data.lens=lens
    cam.location=eye
    cam.rotation_euler=(Vector(focus)-Vector(eye)).to_track_quat("-Z","Y").to_euler()
    if render:
        scene.render.filepath=str(cache/("kit-"+angle+".png"))
        bpy.ops.render.render(scene=scene.name,write_still=True)

def save():
    scene=bpy.data.scenes["Paddock study"]
    target=art/"circuit-kit.blend"
    if target.exists(): raise FileExistsError(target)
    view("quarter",False)
    bpy.data.libraries.write(str(target),{scene},fake_user=True,compress=True)

if __name__=="__main__":
    if "--" in sys.argv: view(sys.argv[sys.argv.index("--")+1])
    else:
        assemble()
        save()
