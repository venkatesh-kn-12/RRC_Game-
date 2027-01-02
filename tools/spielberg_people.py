"""Spielberg pilot. Run with Blender 5.3 and MPFB 2.0.18 in a fresh scene."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector
from bl_ext.user_default.mpfb.services import HumanService as HS, TargetService as TS, LocationService as LS

root = Path(__file__).resolve().parents[1]
art = root / "art_source"
cache = root / "artifacts" / "fans"
cache.mkdir(exist_ok=True, parents=True)
data = Path(LS.get_user_data())
sc = bpy.context.scene
people = [
    ("Arun", "Sitting Victory", (1, .59, .61, .70, .56), (.49, .18, .33),
     "middleage_asian_male", "short01", "eyebrow003", "male_casualsuit02", "shoes02",
     (.023, .196, .276), (.66, .46, .34), "brown"),
    ("Imani", "Victory (1)", (0, .47, .60, .46, .43), (.05, .05, .90),
     "young_african_female", "afro01", "eyebrow005", "female_casualsuit01", "shoes02",
     (.89, .39, .041), (1.0, .90, .78), "brownlight"),
    ("Luca", "Victory", (1, .71, .47, .44, .66), (.10, .84, .06),
     "middleage_caucasian_male", "short02", "eyebrow007", "male_casualsuit04", "shoes03",
     (.53, .094, .038), (.94, .81, .72), "green"),
]


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def get_image(folder, suffix):
    return next(p for p in folder.glob("*.png") if p.name.endswith(suffix))


def load_piece(body, category, key):
    folder = data / category / key
    activate(body)
    return HS.add_mhclo_asset(str(next(folder.glob("*.mhclo"))), body,
        asset_type=category, subdiv_levels=0, material_type="NONE", import_subrig=False)


def fit(i):
    name, _, values, ancestry, skin, hair, brow, kit, shoes, shirt, tint, eyes = people[i]
    macro = TS.get_default_macro_info_dict()
    macro.update(dict(zip(["gender", "age", "muscle", "weight", "height"], values)))
    macro["race"].update(dict(zip(["asian", "caucasian", "african"], ancestry)))
    base = HS.create_human(macro_detail_dict=macro)
    base.name = name
    rig = HS.add_builtin_rig(base, "mixamo")
    rig.name = name + ".rig"
    for category, item in [("eyes", "low-poly"), ("eyebrows", brow), ("eyelashes", "eyelashes01"),
                            ("hair", hair), ("clothes", kit), ("clothes", shoes)]:
        piece = load_piece(base, category, item)
        piece.name = name + "." + item
    activate(base)
    bpy.context.view_layer.update()
    print("FIT", name, tuple(round(s,3) for s in base.dimensions), len(rig.pose.bones))

def material(obj, label, image=None, color=(1,1,1), rough=.63, alpha=False, normal=None):
    mat = bpy.data.materials.new(obj.name + " " + label)
    obj.data.materials.append(mat)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    bs = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Base Color"].default_value = (*color, 1)
    if label == "Skin":
        bs.inputs["Subsurface Weight"].default_value = .095
        bs.inputs["Subsurface Scale"].default_value = .009
    if label == "Knit":
        bs.inputs["Sheen Weight"].default_value = .18
    if image:
        tex = nodes.new("ShaderNodeTexImage")
        tex.location = (-640,250)
        tex.image = bpy.data.images.load(str(image), check_existing=True)
        multiply = nodes.new("ShaderNodeMixRGB")
        multiply.blend_type = next(t.identifier for t in multiply.bl_rna.properties['blend_type'].enum_items if t.identifier == 'MULTIPLY')
        multiply.location = (-340,250)
        multiply.inputs[0].default_value = 1.
        multiply.inputs[2].default_value = (*color,1)
        link(tex.outputs['Color'],multiply.inputs[1])
        link(multiply.outputs[0],bs.inputs['Base Color'])
        if alpha:
            link(tex.outputs['Alpha'],bs.inputs['Alpha'])
    if normal and normal.exists():
        detail = nodes.new("ShaderNodeTexImage")
        detail.location = (-650,-230)
        detail.image = bpy.data.images.load(str(normal),check_existing=True)
        detail.image.colorspace_settings.name = 'Non-Color'
        normalmap = nodes.new("ShaderNodeNormalMap")
        normalmap.location = (-340,-230)
        normalmap.inputs['Strength'].default_value = .55
        link(detail.outputs[0],normalmap.inputs['Color'])
        link(normalmap.outputs[0],bs.inputs['Normal'])
    return mat


def dress(i):
    import bmesh
    name, _, _, _, skin, hair, brow, kit, shoes, shirt, tint, eyes = people[i]
    def part(key):
        return sc.objects[name+'.'+key]
    base = sc.objects[name]
    meshes = [base] + [o for o in sc.objects if o.type=='MESH' and o.name.startswith(name+'.')]
    for ob in meshes:
        ob.data.materials.clear()
        for f in ob.data.polygons:
            f.use_smooth=True
    material(base,"Skin",get_image(data/"skins"/skin,'.png'),tint,.5)
    material(part("low-poly"),"Iris",data/"eyes"/"materials"/(eyes+"_eye.png"),rough=.21)
    material(part(brow),"Brows",get_image(data/"eyebrows"/brow,'.png'),(.26,.18,.12),alpha=True)
    material(part("eyelashes01"),"Lashes",get_image(data/"eyelashes"/"eyelashes01",'.png'),(.1,.075,.06),alpha=True)
    material(part(hair),"Hair",get_image(data/"hair"/hair,'diffuse.png'),
        [(1.,.82,.64),(.73,.54,.44),(1.,1.,1.)][i],alpha=True)
    material(part(shoes),"Shoes",get_image(data/"clothes"/shoes,'diffuse.png'))
    suit = part(kit)
    folder = data/"clothes"/kit
    # The jacket/tee and denim islands share an atlas. Keep denim RGB and
    # use only surface normals on the top, replacing the printed emblem.
    material(suit,"Denim",get_image(folder,"diffuse.png"),(.42,.52,.62),normal=get_image(folder,'normal.png'))
    material(suit,"Knit",color=shirt,normal=get_image(folder,"normal.png"))
    bm = bmesh.new()
    bm.from_mesh(suit.data)
    unseen = set(bm.verts)
    split=[]
    while unseen:
        q = [unseen.pop()]
        group = []
        while q:
            v = q.pop()
            group.append(v)
            for edge in v.link_edges:
                other = edge.other_vert(v)
                if other in unseen:
                    unseen.remove(other)
                    q.append(other)
        high = max(v.co.z for v in group)
        top = high > sc.objects[name+".rig"].data.bones["mixamorig:Head"].head_local.z*.75
        split.append((len(group),top))
        for v in group:
            for face in v.link_faces:
                face.material_index = int(top)
    print(name,split[:4])
    bm.to_mesh(suit.data)
    bm.free()
    for ob in (base, suit, part("low-poly")):
        if not any(m.type=='SUBSURF' for m in ob.modifiers):
            sub = ob.modifiers.new("Portrait smoothing", 'SUBSURF')
            sub.levels=0
            sub.render_levels=1


def alignment(src,dst):
    # Transfer world-space limb directions, retaining the destination bone
    # rolls. MPFB has a relaxed bind pose and Mixamo starts from a T-pose.
    forward = Vector((0,1,0))
    fix={}
    world=src.matrix_world.to_quaternion()
    for bone in dst.data.bones:
        a=world @ src.data.bones[bone.name].matrix_local.to_quaternion()
        b=bone.matrix_local.to_quaternion()
        adjusted=(a@forward).rotation_difference(b@forward) @ a
        if bone.name.split(':')[-1] in ('Head','Neck','Hips','Spine','Spine1','Spine2',
                                      'LeftFoot','RightFoot','LeftShoulder','RightShoulder'):
            adjusted=a
        fix[bone.name]=adjusted.inverted() @ b
    return fix


def capture_pose(src,dst,fix):
    world = src.matrix_world.to_quaternion()
    result={}
    absolute = {b.name:world @ b.matrix.to_quaternion() @ fix[b.name] for b in src.pose.bones}
    for b in dst.data.bones:
        rotation=absolute[b.name]
        if b.parent:
            parent=b.parent
            rotation=parent.matrix_local.to_quaternion() @ absolute[parent.name].inverted() @ rotation
        result[b.name]=b.matrix_local.to_quaternion().inverted() @ rotation
    hips='mixamorig:Hips'
    pivot=dst.data.bones[hips]
    scale=pivot.head_local.z / (src.matrix_world@src.data.bones[hips].head_local).z
    pos=src.matrix_world @ src.pose.bones[hips].head
    pos=pos*scale-pivot.head_local
    return pivot.matrix_local.to_quaternion().inverted() @ pos,result


def pose(i,frame):
    name,clip=people[i][:2]
    dst=sc.objects[name+".rig"]
    src=sc.objects["SRC "+clip]
    sc.frame_set(frame)
    loc,rotations=capture_pose(src,dst,alignment(src,dst))
    for pb in dst.pose.bones:
        pb.rotation_mode=next(x.identifier for x in pb.bl_rna.properties['rotation_mode'].enum_items if x.identifier=='QUATERNION')
        pb.rotation_quaternion=rotations[pb.name]
    dst.pose.bones["mixamorig:Hips"].location=loc
    dst.scale=([.98,1.01,.96][i],)*3
    bpy.context.view_layer.update()

def frame_people(angles):
    # Align eyes for portrait review only. The source rigs retain their
    # metric scale and their own hip trajectories.
    for i,(name,*_) in enumerate(people):
        ob=sc.objects[name+'.rig']
        ob.rotation_euler.z=math.radians(angles[i])
        p=ob.rotation_euler.to_quaternion() @ (ob.pose.bones['mixamorig:Head'].head * ob.scale.x)
        ob.location=Vector(((i-1)*.94,0,1.4))-p
    bpy.context.view_layer.update()


def studio():
    def item(name,block):
        ob=bpy.data.objects.new(name,block)
        sc.collection.objects.link(ob)
        return ob
    def aim(ob,target):
        ob.rotation_euler = (Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    cam=item('Portraits',bpy.data.cameras.new('Portraits'))
    cam.data.type=next(k.identifier for k in cam.data.bl_rna.properties['type'].enum_items if k.identifier=='ORTHO')
    cam.data.ortho_scale=2.87
    cam.location=(0,-6,1.49)
    aim(cam,(0,0,1.32))
    sc.camera=cam
    for title,pos,power,size,color in [
        ('Softbox',(-2,-3.3,4.8),375,3.1,(1,.87,.76)),
        ('Bounce',(2.3,-2.2,2.1),170,2.9,(.69,.81,1.)),
        ('Rim',(0,1.8,3.6),470,2.3,(1,.87,.68))]:
        light=item(title,bpy.data.lights.new(title,'AREA'))
        light.location=pos
        light.data.energy=power
        light.data.size=size
        light.data.color=color
        aim(light,(0,0,1.38))
    world=bpy.data.worlds.new("Paddock grey")
    sc.world=world
    world.use_nodes=True
    env=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
    env.inputs[0].default_value=(.135,.184,.228,1.)
    env.inputs[1].default_value=.75
    sc.render.engine="CYCLES"
    sc.cycles.samples=6
    sc.cycles.use_denoising=True
    sc.cycles.max_bounces=4
    sc.cycles.transparent_max_bounces=10
    sc.render.resolution_percentage=100
    sc.render.resolution_x=900
    sc.render.resolution_y=380
    sc.render.use_persistent_data=False


def render_one(key):
    destination=art/"references"/"people"
    destination.mkdir(exist_ok=True)
    sc.render.filepath=str(destination/(key+".png"))
    bpy.ops.render.render(write_still=True)

review_frames = [155, 78, 85]


def refine(i):
    import bmesh
    name, _, _, _, _, hair, brow, kit, _, shirt, _, _ = people[i]
    base = sc.objects[name]
    teeth = load_piece(base, "teeth", "teeth_shape01")
    teeth.name = name + ".teeth"
    material(teeth,"Teeth", data/"teeth"/"teeth_shape01"/"teeth.png", (.8,.75,.69))
    folder = Path(LS.get_mpfb_data())/"targets"/"expression"/"units"/["asian","african","caucasian"][i]
    for part,value in {
        "mouth-corner-puller": .95,
        "mouth-open": [.12,.29,.18][i],
        "mouth-upward-retraction": .30,
        "eye-left-slit": .65,
        "eye-right-slit": .65,
    }.items():
        TS.load_target(base, str(folder/(part+".target.gz")), name="Reaction "+part,weight=value)
    kit_obj = sc.objects[name+"."+kit]
    fabric = kit_obj.data.materials[1]
    def surface(m):
        return next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    bs=surface(fabric)
    bs.inputs['Sheen Weight'].default_value=.045
    tone=[(.012,.131,.227),(.85,.342,.019),(.39,.061,.018)][i]
    bs.inputs['Base Color'].default_value=(*tone,1)
    edge=material(kit_obj,"Ribbed trim",color=tuple(v*.45 for v in tone))
    bm=bmesh.new()
    bm.from_mesh(kit_obj.data)
    for poly in bm.faces:
        if poly.material_index==1 and any(edge.is_boundary for edge in poly.edges):
            poly.material_index=2
    bm.to_mesh(kit_obj.data)
    bm.free()
    for obj in (base,kit_obj):
        for mod in obj.modifiers:
            if mod.type=="ARMATURE":
                mod.use_deform_preserve_volume=True
    # Soften the armpit transition as the clips take the arms overhead.
    smooth=kit_obj.modifiers.new("Fabric relaxation","SMOOTH")
    smooth.factor=.32
    smooth.iterations=2
    face=base.data.materials[0]
    pigment=next(n for n in face.node_tree.nodes if n.type=="MIX_RGB")
    pigment.inputs[2].default_value=[(.54,.357,.247,1),(1,.9,.85,1),(.77,.57,.44,1)][i]
    if i==2:
        cap=sc.objects[name+"."+hair].data.materials[0]
        dye=next(n for n in cap.node_tree.nodes if n.type=="MIX_RGB")
        dye.inputs[2].default_value=(.38,.42,.43,1.)
    skin=surface(face)
    skin.inputs['Roughness'].default_value=.51


def closeups():
    sc.camera.data.ortho_scale=2.52
    sc.render.resolution_x=960
    sc.render.resolution_y=376
    sc.cycles.samples=12
    sc.view_settings.exposure=-.38
    sc.objects["Softbox"].data.energy=345
    sc.objects["Bounce"].data.energy=121
    for i,frame in enumerate(review_frames):
        pose(i,frame)
    frame_people([21,-9,28])

def finish_fabric(i):
    # Sharpen the sleeve / torso split in the interpolated MPFB weights.
    name, _, _, _, _, _, _, kit, _, _, _, _ = people[i]
    outfit = sc.objects[name+"."+kit]
    rig=sc.objects[name+".rig"]
    arm_x=rig.data.bones["mixamorig:LeftArm"].head_local.x
    pivot=rig.data.bones["mixamorig:LeftArm"].head_local.z
    for v in outfit.data.vertices:
        x,_,z=v.co
        if abs(x)<arm_x*.68 or abs(x)>arm_x*1.43 or z<pivot-arm_x or z>pivot+.018:
            continue
        weights={g.group:g.weight for g in v.groups if g.weight>.0001}
        sleeve=[j for j in weights if outfit.vertex_groups[j].name.endswith("Arm")]
        total=sum(weights.values())
        if not sleeve or total<=0: continue
        ratio=sum(weights[j] for j in sleeve)/total
        if not (.001<ratio<.999): continue
        sharpen=ratio**2/(ratio**2+(1.-ratio)**2)
        for j,w in weights.items():
            factor=sharpen/ratio if j in sleeve else (1.-sharpen)/(1.-ratio)
            outfit.vertex_groups[j].add([v.index],w*factor,'REPLACE')
    m=outfit.data.materials[1]
    nt=m.node_tree
    bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    # Ambient occlusion preserves folds without the atlas chest print.
    ao=nt.nodes.new("ShaderNodeTexImage")
    ao.location=(-730,260)
    ao.image=bpy.data.images.load(str(get_image(data/"clothes"/kit,"_ao.png")),check_existing=True)
    mix=nt.nodes.new("ShaderNodeMixRGB")
    mix.blend_type=next(t.identifier for t in mix.bl_rna.properties['blend_type'].enum_items if t.identifier=='MULTIPLY')
    mix.location=(-360,270)
    mix.inputs[0].default_value=1
    mix.inputs[2].default_value=bs.inputs["Base Color"].default_value[:]
    nt.links.new(ao.outputs[0],mix.inputs[1])
    nt.links.new(mix.outputs[0],bs.inputs["Base Color"])
    for key in ("mouth-upward-retraction","eye-left-slit","eye-right-slit"):
        sc.objects[name].data.shape_keys.key_blocks["Reaction "+key].value=.19 if key.startswith("mouth") else .18


def bake_motion(i):
    name,clip=people[i][:2]
    dst=sc.objects[name+".rig"]
    src=sc.objects["SRC "+clip]
    first,last=map(int,src.animation_data.action.frame_range)
    reference=review_frames[i]
    dst.animation_data_clear()
    for pb in dst.pose.bones:
        pb.rotation_mode=next(x.identifier for x in pb.bl_rna.properties['rotation_mode'].enum_items if x.identifier=='QUATERNION')
    # Read the FBX in its own scene, so sampling doesn't evaluate the other skinned people.
    reader=bpy.data.scenes.new("Clip sampling")
    reader.render.fps=sc.render.fps
    reader.collection.objects.link(src)
    fix=alignment(src,dst)
    previous={}
    keys={}
    start=160-reference
    try:
        with bpy.context.temp_override(scene=reader, view_layer=reader.view_layers[0]):
            for f in sorted(set(range(first,last+1,2)) | {last, reference}):
                reader.frame_set(f)
                src_eval=src.evaluated_get(bpy.context.evaluated_depsgraph_get())
                loc,rot=capture_pose(src_eval,dst,fix)
                for key,q in rot.items():
                    if key in previous and q.dot(previous[key]) < 0: q.negate()
                    previous[key]=q.copy()
                keys[f+start]=(loc,rot)
    finally:
        bpy.data.scenes.remove(reader)
    for f,(loc,rot) in keys.items():
        hip=dst.pose.bones["mixamorig:Hips"]
        hip.location=loc
        hip.keyframe_insert(data_path='location',frame=f,group=hip.name)
        for pb in dst.pose.bones:
            pb.rotation_quaternion=rot[pb.name]
            pb.keyframe_insert(data_path='rotation_quaternion',frame=f,group=pb.name)
    act=dst.animation_data.action
    act.name=name+" | "+clip
    dst["Source"]="mixamo/"+clip+".fbx"
    dst["Clip start"]=first+start
    dst["Clip end"]=last+start
    print("Baked",act.name,tuple(act.frame_range))


def animation_review():
    for i in range(3):
        finish_fabric(i)
        bake_motion(i)
    sc.frame_start=1
    sc.frame_end=max(int(sc.objects[p[0]+".rig"]["Clip end"]) for p in people)
    sc.frame_set(160)
    frame_people([24,-21,52])
    sc.camera.data.ortho_scale=3.36
    sc.render.resolution_y=380
    sc.cycles.samples=16
    sc.view_settings.exposure=-.13
    sc.objects["Rim"].data.energy=380

def final_lighting():
    # Keep the same set and lights for all three close-ups.
    sc.camera.location=(0,-6,1.49)
    sc.camera.data.ortho_scale=3.33
    sc.render.resolution_x=960
    sc.render.resolution_y=392
    sc.cycles.samples=15
    sc.view_settings.exposure=-.24
    sc.objects["Rim"].data.energy=250
    sc.objects["Softbox"].data.size=2.35
    sc.objects["Bounce"].data.energy=127
    for i,p in enumerate(people):
        top=sc.objects[p[0]+"."+p[7]]
        # Woven cloth detail, evaluated in Blender. Runtime uses the normals
        # from the clothing pack instead of the studio micro-texture.
        knit=top.data.materials[1]
        nt=knit.node_tree
        bs=next(n for n in nt.nodes if n.type=="BSDF_PRINCIPLED")
        normal=next(n for n in nt.nodes if n.type=="NORMAL_MAP")
        noise=nt.nodes.new('ShaderNodeTexNoise')
        noise.location=(-870,-510)
        noise.inputs["Scale"].default_value=420
        noise.inputs["Detail"].default_value=2
        bump=nt.nodes.new('ShaderNodeBump')
        bump.location=(-180,-460)
        bump.inputs['Strength'].default_value=.32
        bump.inputs['Distance'].default_value=.0006
        nt.links.new(noise.outputs[0],bump.inputs["Height"])
        nt.links.new(normal.outputs[0],bump.inputs["Normal"])
        nt.links.new(bump.outputs[0],bs.inputs["Normal"])
        bare=sc.objects[p[0]]
        skin=next(n for n in bare.data.materials[0].node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        skin.inputs["Subsurface Weight"].default_value=.045
        skin.inputs['Roughness'].default_value=.59
        bare.data.shape_keys.key_blocks["Reaction mouth-open"].value=[.09,.23,.14][i]
    sc.frame_set(160)
    frame_people([24,-20,54])


def close_view(i):
    sc.camera.data.ortho_scale=.52
    sc.camera.location.x=(i-1)*.94
    sc.camera.location.z=1.62
    sc.render.resolution_x=424
    sc.render.resolution_y=452
    sc.cycles.samples=20
    render_one(people[i][0].lower())


def review_view():
    sc.camera.data.ortho_scale=3.33
    sc.camera.location=(0,-6,1.49)
    sc.render.resolution_x=960
    sc.render.resolution_y=392
    sc.cycles.samples=14
    frame_people([24,-20,54])
    sc.frame_set(160)

def save_study():
    review_view()
    output=art/"spielberg-spectators.blend"
    if output.exists():
        raise FileExistsError("Keep existing study and use a new version path")
    study=sc.copy()
    study.name="Spielberg • reactions"
    # A clean scene keeps the donor skeletons and default objects out.
    for col in list(study.collection.children):
        study.collection.children.unlink(col)
    for obj in list(study.collection.objects):
        study.collection.objects.unlink(obj)
    names=[p[0] for p in people]
    for ob in sc.objects:
        if ob.name in ('Portraits','Softbox','Bounce','Rim') or ob.name.split('.')[0] in names:
            study.collection.objects.link(ob)
            if ob.type=='MESH':
                for mat in ob.data.materials:
                    for n in mat.node_tree.nodes:
                        if n.type=='TEX_IMAGE' and n.image and not n.image.packed_file:
                            n.image.pack()
    study.camera=sc.camera
    study['Source']="MPFB 2.0.18, MakeHuman CC0 system pack and user Mixamo files. See ASSETS.md."
    study['Review']="Frame 160 aligns faces for review. Staged elevations are independent of track placement."
    study.timeline_markers.new('Three reactions',frame=160)
    bpy.data.libraries.write(str(output),{study},fake_user=True,compress=True)
    bpy.data.scenes.remove(study)


def export_sample(i):
    # Evaluate the MPFB masks and face keys at bind pose. Keep bone groups,
    # restore the armature and export just the retargeted clip.
    name=people[i][0]
    rig=sc.objects[name+".rig"]
    old=rig.matrix_world.copy()
    start,end,now=sc.frame_start,sc.frame_end,sc.frame_current
    created=[]
    try:
        rig.location=(0,0,0)
        rig.rotation_euler=(0,0,0)
        rig.data.pose_position=next(t.identifier for t in rig.data.bl_rna.properties['pose_position'].enum_items if t.identifier=='REST')
        bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get()
        for ob in list(rig.children):
            if ob.type!='MESH':
                continue
            mesh=bpy.data.meshes.new_from_object(ob.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
            if not mesh.vertices:
                raise ValueError(ob.name+" empty after applying masks")
            copy=ob.copy()
            copy.data=mesh
            copy.modifiers.clear()
            copy.modifiers.new("Clip rig","ARMATURE").object=rig
            sc.collection.objects.link(copy)
            created.append(copy)
        rig.data.pose_position=next(t.identifier for t in rig.data.bl_rna.properties['pose_position'].enum_items if t.identifier=='POSE')
        activate(rig)
        for ob in created:
            ob.select_set(True)
        sc.frame_start,sc.frame_end=rig["Clip start"],rig["Clip end"]
        sc.frame_set(sc.frame_start)
        output=cache/(name.lower()+".glb")
        result=bpy.ops.export_scene.gltf(filepath=str(output),use_selection=True,
            export_animations=True,export_animation_mode="ACTIVE_ACTIONS",export_frame_range=True,
            export_anim_slide_to_zero=True,export_frame_step=2,export_morph=False,
            export_skins=True,export_yup=True,export_rest_position_armature=True)
        if "FINISHED" not in result:
            raise RuntimeError(str(result))
    finally:
        for ob in created:
            mesh=ob.data
            bpy.data.objects.remove(ob,do_unlink=True)
            if not mesh.users: bpy.data.meshes.remove(mesh)
        rig.matrix_world=old
        rig.data.pose_position=next(t.identifier for t in rig.data.bl_rna.properties['pose_position'].enum_items if t.identifier=='POSE')
        sc.frame_start,sc.frame_end=start,end
        sc.frame_set(now)


def build(write_study=True):
    if bpy.data.filepath or bpy.data.is_dirty or any(o.name not in ('Camera','Light','Cube') for o in sc.objects):
        raise RuntimeError("Use a fresh Blender scene")
    if write_study and (art/"spielberg-spectators.blend").exists():
        raise FileExistsError("Archive the existing study before rebuilding")
    sc.render.fps=60
    sc.render.fps_base=1
    for obj in sc.objects:
        obj.hide_set(True)
        obj.hide_render=True
    for name,clip,*_ in people:
        old=set(sc.objects)
        bpy.ops.import_scene.fbx(filepath=str(art/"mixamo"/(clip+".fbx")),use_anim=True,ignore_leaf_bones=True)
        imported=[ob for ob in sc.objects if ob not in old]
        donor=next(ob for ob in imported if ob.type=="ARMATURE")
        donor.name="SRC "+clip
        donor.animation_data.action.name="Mixamo "+clip
        donor.hide_render=True
        for ob in imported:
            if ob!=donor: bpy.data.objects.remove(ob,do_unlink=True)
    sc.frame_set(1)
    for i in range(3):
        fit(i)
        dress(i)
        refine(i)
    studio()
    closeups()
    animation_review()
    final_lighting()
    if not write_study:
        return
    save_study()
    for i in range(3):
        export_sample(i)


def render_review(view):
    # Explicitly choose a single check. Run on the saved study.
    review_view()
    names=[p[0].lower() for p in people]
    if view in names:
        close_view(names.index(view))
        return
    angles={"final-front":[0]*3,"final-side":[90]*3,"three-quarter":[24,-20,54]}
    frame_people(angles[view])
    render_one(view)


if __name__=="__main__":
    if "--" in sys.argv:
        render_review(sys.argv[sys.argv.index("--")+1])
    else:
        build()
