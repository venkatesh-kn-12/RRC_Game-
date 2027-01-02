"""Run in a disposable Blender background session, from the repository root."""
import bpy
import gzip
import json
import math
import sys
from pathlib import Path
from mathutils import Vector
import numpy as np

if not bpy.app.background:
    raise RuntimeError("Use an isolated background Blender session")
root = Path.cwd()
out = root / 'art_source'
renders = root / 'artifacts' / 'car-review'
for folder in (out, renders, root / 'assets'):
    folder.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
data = gzip.decompress((out / 'rb22.bin').read_bytes())
size = int.from_bytes(data[:4], 'little')
info = json.loads(data[4:4+size])
offset = (size + 7) & ~3


def read(dtype, count):
    global offset
    arr = np.frombuffer(data, dtype, count, offset)
    offset += (arr.nbytes + 3) & ~3
    return arr


def finish(name, rgb, metal=0.0, rough=.38):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    return m, bs


# Original textile, paint and compound detail. No supplied decals or UVs.
def image(name, pixels):
    n = pixels.shape[0]
    im = bpy.data.images.new(name, width=n, height=n, alpha=False)
    im.pixels.foreach_set(np.ascontiguousarray(pixels, dtype=np.float32).ravel())
    im.pack()
    return im


def texture(m, bs, im):
    nt = m.node_tree
    node = nt.nodes.new('ShaderNodeTexImage')
    node.image = im
    node.location.x = bs.location.x - 340
    nt.links.new(node.outputs['Color'], bs.inputs['Base Color'])


def coat():
    x = np.arange(2048)[None, :] / 2048 * 5.2 - 2.6
    z = np.arange(2048)[:, None] / 2048 * 1.3
    img = np.ones((2048, 2048, 4), dtype='f')
    img[:, :, :3] = [.74, .006, .012]
    line = .31 + .08 * np.tanh(2.3 * (x + 1.15)) + .08 * np.maximum(0, -x-1)
    img[z < line, :3] = [.012, .015, .019]
    img[(z >= line) & (z < line + .011), :3] = [1., .39, .05]
    sweep = x - .72 * (z-.8)
    img[(sweep < -.49) & (sweep > -.83) & (z > .59-.35*(x+.8)), :3] = [.86, .87, .83]
    img[(sweep < -.865) & (sweep > -.89) & (z > .59-.35*(x+.8)), :3] = [.85,.18,.015]
    return image('Scarlet lacquer', img)


def tyre():
    y, x = np.indices((1024, 1024))
    r = np.hypot(x-512,y-512) * .72/1024
    img = np.ones((1024,1024,4),dtype='f')
    img[:,:,:3] = [.019,.020,.024]
    img[(r>.272)&(r<.28),:3] = [.75,.45,.058]
    img[(r>.309)&(r<.312),:3] = [.75,.45,.058]
    return image('Compound',img)


def twill():
    y, x = np.indices((1024, 1024))
    u, v = (x+y)/16, (x-y)/16
    mask = (np.floor(u)+np.floor(v))%4 < 2
    t = np.where(mask, u, v)
    a = .008 + .012 * np.sin(t*np.pi)**2 + .003 * np.sin(t*31.416)**2
    return image('Graphite twill', np.stack([a, a*1.1, a*1.24, np.ones_like(a)], axis=2))


palette = [
 ('Carbon',(.016,.017,.021),.34,.35), ('Paint',(.74,.004,.01),.28,.215),
 ('Blade',(.71,.004,.012),.32,.24), ('Halo',(.012,.014,.018),.33,.32),
 ('Sidewall',(.019,.020,.024),.01,.63), ('Tread',(.018,.019,.021),0,.71),
 ('Alloy',(.067,.075,.09),.88,.24), ('Lamp',(.5,.001,.002),.22,.15),
 ('Disc',(.066,.063,.064),.79,.37), ('Harness',(.84,.07,.006),0,.6),
 ('Machined',(.39,.41,.45),.98,.21), ('Weave',(.036,.042,.052),.33,.37),
 ('Control',(.01,.012,.014),.15,.45), ('Glass',(.088,.14,.18),.64,.085)]
mats = []
for i, spec in enumerate(palette):
    mat, bs = finish('S%02d_'%i + spec[0], *spec[1:])
    if i == 1:
        texture(mat, bs, coat())
        bs.inputs['Coat Weight'].default_value = .48
        bs.inputs['Coat Roughness'].default_value = .125
    if i == 0:
        texture(mat, bs, twill())
    if i == 4:
        texture(mat, bs, tyre())
    if i == 7:
        bs.inputs['Emission Color'].default_value = (1,.002,.001,1)
        bs.inputs['Emission Strength'].default_value = .7
    mats.append(mat)
rig = []
for part in info['sections']:
    n, ni, name, lod = (part[k] for k in ['count', 'indices', 'name', 'level'])
    xyz = read('<i2', n*3).reshape(-1,3).astype('f') * .0001
    normals = read('i1', n*3).reshape(-1,3).astype('f') / 127.
    ids = read('u1', n)
    tri = read('<u4' if n>65535 else '<u2', ni).reshape(-1,3).astype('i')
    if lod: continue
    def axes(a):
        return np.column_stack([a[:,0],-a[:,2],a[:,1]])
    key = 'RB_' + name
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata(axes(xyz).tolist(), [], tri.tolist())
    mesh.update()
    obj = bpy.data.objects.new(key, mesh)
    scene.collection.objects.link(obj)
    rig.append(obj)
    if name.startswith(('rotor','hub')):
        slot = int(name[-1])
        obj.location = (1.9008 if slot<2 else -1.6192, .82 if slot%2==0 else -.82, .354)
    if name == 'steer':
        obj.location = (.815,0,.63)
    if name == 'empty':
        obj.hide_render = True
    for m in mats:
        mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index', ids[tri[:,0]].astype('i'))
    mesh.polygons.foreach_set('use_smooth', np.ones(len(tri), dtype=bool))

    x, y, z = xyz.T
    uv = np.column_stack([(x+2.6)/5.2, y/1.3])
    uv[ids==0] = np.column_stack([x*4+z*1.3,y*4-z*2.2])[ids==0]
    uv[ids==4] = np.column_stack([x/.72+.5, y/.72+.5])[ids==4]
    attr = mesh.uv_layers.new(name='Finish')
    attr.data.foreach_set('uv', np.ascontiguousarray(uv[tri.ravel()], dtype='f').ravel())
    mesh.update()
    mesh.validate(clean_customdata=False)
    mesh.update()
    vid = np.zeros(len(mesh.loops),dtype='i')
    mesh.loops.foreach_get('vertex_index',vid)
    custom = axes(normals)[vid]
    custom /= np.maximum(1.e-7,np.linalg.norm(custom,axis=1)[:,None])
    print(name,len(tri),len(mesh.polygons),flush=True)
    mesh.normals_split_custom_set(custom.tolist())
assert offset == len(data)
bpy.ops.object.select_all(action='DESELECT')
for o in rig: o.select_set(True)
scene['credit'] = '2026 Redbull RB22 by Dave Love (@Tyler_Dave), CC BY 4.0, modified. See ASSETS.md.'
bpy.ops.export_scene.gltf(filepath=str(renders/'studio.glb'), export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_copyright=scene['credit'])
# The studio floor, photographic softboxes and cameras stay out of the GLB.
world = bpy.data.worlds.new('Daylight')
scene.world = world
world.color = (.36,.39,.46)
bpy.ops.mesh.primitive_plane_add(size=600,location=(0,0,-.003))
floor = bpy.context.object
floor.data.materials.append(finish('Studio',(.25,.275,.31),.14,.34)[0])
def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
for pos, energy, width, length, rgb in [
 ((1,-3,5.9),590,5.7,1.25,(.96,.98,1.)), ((-1,3,4.4),930,5.9,.65,(.91,.95,1.)),
 ((-4,-1,2.7),345,3,1.6,(1.,.8,.67)), ((5,1,3.6),460,2,3,(1.,.95,.92))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    obj=bpy.context.object
    obj.data.energy=energy
    obj.data.shape='RECTANGLE'
    obj.data.size=width
    obj.data.size_y=length
    obj.data.color=rgb
    aim(obj,(0,0,.45))
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.lens=65
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.render.resolution_x,scene.render.resolution_y=1440,846
scene.render.image_settings.file_format='PNG'
scene.render.threads_mode='FIXED'
scene.render.threads=6
scene.view_settings.look='AgX - Medium High Contrast'
shots={'three-quarter':(7,-7.8,3.15),'side':(0,-11.35,1.35),'front':(8.25,0,1.44),'right':(0,11.35,1.35)}
cam.location=shots['three-quarter']
aim(cam,(0,0,.51))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'rb22.blend'),compress=True)
for label,pos in shots.items():
    cam.location=pos
    aim(cam,(0,0,.51))
    scene.render.filepath=str(renders/(label+'.png'))
    bpy.ops.render.render(write_still=True)
