"""Build the two podium actions on a private copy of the finished MPFB driver."""
from pathlib import Path
import bpy, sys, math
from mathutils import Vector, Matrix, Quaternion

root = Path(__file__).resolve().parents[1]
art = root / 'art_source'
out = root / 'artifacts' / 'celebration'
assert bpy.app.background and not bpy.data.filepath
assert (art / 'mixamo' / 'Victory.fbx').is_file()
assert (art / 'references' / 'celebration' / 'podium.png').is_file()
bpy.ops.wm.open_mainfile(filepath=str(art / 'celebration-driver.blend'), load_ui=False)
sc = bpy.context.scene
rig = sc.objects['Victory driver']
source = rig.animation_data.action
source.name = 'Victory'
source.use_fake_user = True
sc.frame_set(sc.frame_start + 32)
bones = rig.pose.bones
def joint(name):
    return bones['mixamorig:' + name]

if 'measure' in sys.argv:
    print('MEASURE',sc.frame_start,sc.frame_end,rig.scale[:],list(bpy.data.actions.keys()),flush=True)
    for names in [('LeftArm','LeftForeArm','LeftHand'),('LeftHandIndex1','LeftHandMiddle1','LeftHandPinky1')]:
        print('MEASURE',[(name,tuple(round(f,4) for f in rig.matrix_world@joint(name).head),tuple(round(f,4) for f in rig.matrix_world@joint(name).tail)) for name in names],flush=True)
    print('MEASURE',[(n,tuple(round(f,4) for f in joint(n).bone.head_local)) for n in ['LeftHand','LeftHandMiddle1','LeftHandPinky1','LeftHandIndex1']],flush=True)

else:
    # Use the original planted stance, keeping the face-free helmet and gloves.
    # World distances are in metres. Blender faces the audience along -Y.
    from math import sin, cos, pi, sqrt
    start = sc.frame_start
    scale = rig.scale.x
    pose = {b.name:b.matrix.copy() for b in bones}
    neutral = {b.name:b.matrix_basis.copy() for b in bones}
    rig.animation_data.action = None
    def frame(forward, across):
        f = forward.normalized()
        n = f.cross(across).normalized()
        return Matrix((f, n.cross(f), n)).transposed()

    def action(name, duration):
        clip = bpy.data.actions.new(name)
        clip.use_fake_user = True
        rig.animation_data.action = clip
        previous = {}
        steps = range(0, duration+1, 2)
        for tick in steps:
            f = start+tick
            # The lift starts immediately, settles gently, then holds.
            u = min(1., tick/68.)
            lift = u*u*(3.-2.*u)
            arc = sin(pi*lift)
            beat = .5-.5*cos(2*pi*tick/duration)
            for bone in bones:
                bone.matrix_basis = neutral[bone.name]
            matrices = pose.copy()
            def point(b, pos, rot):
                m = rot.to_4x4()
                m.translation = pos
                parent = matrices[b.parent.name] @ b.parent.bone.matrix_local.inverted()
                basis = (parent @ b.bone.matrix_local).inverted() @ m
                b.rotation_quaternion = basis.to_quaternion()
                matrices[b.name] = m

            def aim(b, here, target):
                rest = b.bone
                change = (rest.tail_local-rest.head_local).rotation_difference(target-here)
                point(b,here,change.to_matrix() @ rest.matrix_local.to_3x3())

            for side,prefix in [(1,'Left'),(-1,'Right')]:
                upper,lower,hand = [joint(prefix+suffix) for suffix in ('Arm','ForeArm','Hand')]
                rest = hand.bone.head_local
                mid = joint(prefix+'HandMiddle1').bone.head_local
                across = joint(prefix+'HandIndex1').bone.head_local-joint(prefix+'HandPinky1').bone.head_local
                if name=='Lift':
                    # The two vertical grips are 340 mm apart. Bring the cup clear
                    # of the visor on the way up, then settle above the brow.
                    high = 1.248+.653*lift+.016*sin(max(0,tick-68)*pi/16)*max(0,1-(tick-68)/28)
                    forward = .372-.062*lift+.105*arc
                    knuckle = Vector((side*.193,-forward,high))
                    direction = Vector((-side*.20,-1,.04+.93*lift))
                    thumb = Vector((0,0,1))
                else:
                    # Each hand covers half the clap. Both palm planes meet
                    # in front of the sternum at the loop boundary.
                    knuckle = Vector((side*(.022+.148*beat),-.377+.046*beat,1.383+.025*beat+side*.01))
                    direction = Vector((-side*(.32-.22*beat),-.71,1))
                    thumb = Vector((0,-1,0))
                rotation = frame(direction,thumb) @ frame(mid-rest,across).transposed()
                wrist = knuckle/scale - rotation @ (mid-rest)
                shoulder = pose[upper.name].translation
                a,b = upper.bone.length,lower.bone.length
                delta = wrist-shoulder
                span = min(delta.length,a+b-.0001)
                axis = delta.normalized()
                wrist = shoulder+axis*span
                pole = Vector((.9*side,.5,-1))
                hinge = (pole-axis*pole.dot(axis)).normalized()
                along = (a*a-b*b+span*span)/(2*span)
                elbow = shoulder+axis*along+hinge*sqrt(max(0,a*a-along*along))
                aim(upper,shoulder,elbow)
                aim(lower,elbow,wrist)
                point(hand,wrist,rotation @ hand.bone.matrix_local.to_3x3())
                for finger in ('Thumb','Index','Middle','Ring','Pinky'):
                    for n in (1,2,3):
                        digit = joint(prefix+'Hand'+finger+str(n))
                        parent = digit.parent
                        here = (matrices[parent.name] @ parent.bone.matrix_local.inverted()) @ digit.bone.head_local
                        direct = rotation @ (digit.bone.tail_local-digit.bone.head_local).normalized()
                        if name=='Lift':
                            tangent = direction.normalized()
                            if finger=='Thumb':
                                direct=Vector((-side*.68,-.58,-.25))
                            else:
                                angle=(.55,1.64,2.62)[n-1]
                                direct=tangent*cos(angle)+Vector((-side,0,0))*sin(angle)
                        aim(digit,here,here+direct)
            head=joint('Head')
            nod = -.19*lift if name=='Lift' else .032*beat
            point(head, pose[head.name].translation,Matrix.Rotation(nod,3,'X')@pose[head.name].to_3x3())
            for b in bones:
                if not tick:
                    for field in ('location','scale'):
                        b.keyframe_insert(data_path=field,frame=f,group=b.name)
                elif 'Hand' not in b.name and not b.name.endswith(('Arm','Head')):
                    continue
                q = b.rotation_quaternion.copy()
                if b.name in previous and q.dot(previous[b.name])<0:
                    q.negate()
                    b.rotation_quaternion=q
                previous[b.name]=q
                b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
        return clip

    lift=action('Lift',96)
    clap=action('Applause',28)
    rig.animation_data.action=lift
    sc.frame_set(start+68)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(art/'celebration-awards.blend'),compress=True)
    for o in sc.objects: o.select_set(False)
    rig.select_set(True)
    for o in rig.children:
        if o.type=='MESH': o.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=str(out/'awards.glb'),use_selection=True,
        export_yup=True,export_animations=True,export_animation_mode='ACTIONS',
        export_anim_single_armature=True,export_frame_range=True,export_anim_slide_to_zero=True,
        export_frame_step=2,export_morph=False,export_skins=True,export_rest_position_armature=True)
    print("PASS",flush=True)
