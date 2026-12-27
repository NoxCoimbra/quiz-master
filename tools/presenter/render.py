"""Review stills with Cycles (CPU).

    python tools/presenter/render.py file.blend outdir turn
    python tools/presenter/render.py file.blend outdir clip Idle:0.5 Talk:0.5:1.9 ...
    python tools/presenter/render.py file.blend outdir close Correct:0.5 ...   (upper body)
    python tools/presenter/render.py file.blend outdir look shaggy body=Intro:1.45 face=Talk:2.45 action=Celebrate:2
        -> shaggy-body.png ...: comparison shots for variants.py, neutral backdrop, camera follows the head/hips
"""
import os
import sys

import bpy
from mathutils import Vector

blend, outdir, mode, *rest = sys.argv[1:]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend))
scene = bpy.context.scene
rig = bpy.data.objects['DoutorPerguntas']
os.makedirs(outdir, exist_ok=True)


def light(kind, loc, energy, color, size=3, target=(0, 0, 1.4)):
    data = bpy.data.lights.new('l', kind)
    data.energy, data.color = energy, color
    if kind == 'AREA':
        data.size = size
    ob = bpy.data.objects.new('l', data)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(ob)


light('AREA', (-2.5, -4, 4), 260, (1, 0.94, 0.85))
light('AREA', (3.5, -3, 2), 90, (0.75, 0.9, 1))
light('AREA', (2.5, 3.5, 3.5), 300, (1, 0.8, 0.5), 2)
world = bpy.data.worlds.new('w')
world.use_nodes = True
NEUTRAL = mode == 'look'  # a plum-grey studio that no suit colour disappears into
world.node_tree.nodes['Background'].inputs[0].default_value = (0.055, 0.045, 0.075, 1) if NEUTRAL else (0.05, 0.14, 0.19, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 1.6
scene.world = world
bpy.ops.mesh.primitive_plane_add(size=30)
mat = bpy.data.materials.new('floor')
mat.use_nodes = True
mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.07, 0.05, 0.085, 1) if NEUTRAL else (0.02, 0.09, 0.12, 1)
bpy.context.object.data.materials.append(mat)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.lens = 70
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = 'CYCLES'
scene.cycles.samples = 20
scene.cycles.use_denoising = True
scene.view_settings.view_transform = 'Standard'


def shot(name, loc, target, w=560, h=720):
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.filepath = os.path.join(os.path.abspath(outdir), name)
    bpy.ops.render.render(write_still=True)


VIEWS = {
    'front': ((0, -7.2, 1.5), (0, 0, 1.27)), 'three-quarter': ((-4.6, -5.6, 1.9), (0, 0, 1.27)),
    'side': ((-7.2, 0, 1.5), (0, 0, 1.27)), 'back': ((3.5, 6.2, 1.9), (0, 0, 1.27)),
    'face': ((-0.75, -3.0, 1.95), (0, -0.1, 1.86)), 'hands': ((-2.2, -2.4, 0.9), (-0.85, 0, 0.75)),
}


def play(name):
    action = bpy.data.actions[name]
    for owner in (rig, bpy.data.objects['Head'].data.shape_keys):
        owner.animation_data_create()
        owner.animation_data.action = action
        owner.animation_data.action_slot = next(s for s in action.slots if s.target_id_type == owner.id_type)


if mode == 'turn':
    for name in rest or VIEWS:
        shot(f'turn-{name}.png', *VIEWS[name])
elif mode == 'morph':
    keys = bpy.data.objects['Head'].data.shape_keys
    keys.animation_data_clear()
    for spec in rest:
        for k in keys.key_blocks:
            k.value = 0
        for part in spec.split('+'):
            name, value = part.split('=')
            keys.key_blocks[name].value = float(value)
        shot(f'morph-{spec}.png', (-0.5, -3.0, 1.85), (0, -0.1, 1.84), 420, 480)
elif mode == 'look':
    prefix, *shots = rest
    for spec in shots:
        kind, pose = spec.split('=')
        name, t = pose.split(':')
        play(name)
        scene.frame_set(round(float(t) * scene.render.fps))
        bpy.context.view_layer.update()
        at = lambda bone: rig.matrix_world @ rig.pose.bones[bone].head
        if kind == 'face':
            h = at('head')
            shot(f'{prefix}-face.png', h + Vector((-0.95, -3.75, 0.52)), h + Vector((0, -0.08, 0.50)), 640, 800)
        else:
            c = Vector((at('hips').x * 0.5, 0, at('head').z * 0.5 + 0.66))
            shot(f'{prefix}-{kind}.png', c + Vector((-2.9, -6.6, 0.5)), c, 640, 800)
else:
    for spec in rest:
        name, *times = spec.split(':')
        play(name)
        for t in times:
            scene.frame_set(round(float(t) * scene.render.fps))
            if mode == 'close':
                shot(f'close-{name}-{t}.png', (-0.8, -4.6, 1.35), (0, 0, 1.6), 600, 600)
            else:
                shot(f'clip-{name}-{t}.png', (-1.6, -7.4, 1.6), (0, 0, 1.3), 480, 600)
