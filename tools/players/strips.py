"""Contact strips for judging motion: every frame of a clip side by side, over a ruler that moves with the ground.

    python tools/players/strips.py OUT [Clip ...] [--who chef hippie] [--frames 10] [--view side|quarter] [--samples 8]

Locomotion strips advance the ruler (a tick every 0.2 units) at the clip's documented speed, so a planted foot must stay on
its tick from one frame to the next. Everything else is drawn on the spot. The last frame of a loop repeats the first.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import render as rd  # noqa: E402
from assemble import CATALOG  # noqa: E402
from library import load  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from moves import CLIPS, still  # noqa: E402

GAP = 1.9


def quad(x0, x1, y0, y1, z, mat):
    me = bpy.data.meshes.new('q')
    me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
    me.materials.append(mat)
    ob = bpy.data.objects.new('q', me)
    rd.scene.collection.objects.link(ob)
    return ob


def strip(path, lib, recipe, name, frames, view):
    clip = CLIPS[name]
    turn = np.radians(-90 if view == 'side' else -35)  # side: they face the right of the picture
    c, s = np.cos(turn), np.sin(turn)
    things = []
    ticks = [rd.material('dark', (0.10, 0.20, 0.26)), rd.material('light', (0.95, 0.70, 0.20)), rd.material('floor', (0.18, 0.48, 0.48))]
    for i in range(frames):
        t = clip['dur'] * i / (frames - 1)
        X = i * GAP
        place = Matrix.Translation((X, 0, 0)) @ Matrix.Rotation(-turn if view == 'side' else -turn, 4, 'Z')
        for ob in rd.build(lib, recipe, still(f'{name}:{t}')):
            ob.matrix_world = place
            things.append(ob)
        things.append(quad(X - GAP / 2 + 0.03, X + GAP / 2 - 0.03, -0.7, 1.2, -0.004, ticks[2]))
        ground = clip.get('speed', 0) * t
        if view == 'side':
            for j in range(-60, 60):
                x = j * 0.2 - ground
                if abs(x) < GAP / 2 - 0.06:
                    things.append(quad(X + x - 0.012, X + x + 0.012, -0.55, 0.6, 0.0, ticks[1 if j % 5 == 0 else 0]))
    del c, s
    cam = rd.scene.camera
    cam.data.type = 'ORTHO'
    width, height = frames * GAP, 3.5
    cam.data.ortho_scale = width
    middle = Vector(((frames - 1) * GAP / 2, 0, 1.42))
    cam.location = middle + Vector((0, -9, 2.2))
    cam.rotation_euler = (middle - cam.location).to_track_quat('-Z', 'Y').to_euler()
    rd.scene.render.resolution_x, rd.scene.render.resolution_y = int(190 * frames), int(190 * height / GAP)
    rd.scene.render.filepath = os.path.abspath(path)
    rd.scene.render.image_settings.file_format = 'JPEG'
    bpy.ops.render.render(write_still=True)
    for ob in things:
        me = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
    print('strip', path, flush=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('out')
    ap.add_argument('clips', nargs='*')
    ap.add_argument('--who', nargs='*', default=['chef', 'hippie'])
    ap.add_argument('--frames', type=int, default=10)
    ap.add_argument('--view', nargs='*', default=['side', 'quarter'])
    ap.add_argument('--samples', type=int, default=8)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    presets = {p['id']: p['recipe'] for p in CATALOG['presets']}
    lib = load(only={'base/base'} | {f'{s}/{presets[w][s]}' for w in a.who for s in presets[w] if s not in ('body', 'head', 'colors')})
    rd.stage(a.samples)
    for ob in [o for o in rd.scene.collection.objects if o.type == 'MESH']:
        bpy.data.objects.remove(ob)
    for ob in [o for o in rd.scene.collection.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(ob)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 2.6
    lamp = bpy.data.objects.new('sun', sun)
    lamp.rotation_euler = (0.8, 0.1, -0.5)
    rd.scene.collection.objects.link(lamp)
    rd.scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.45, 0.5, 1)
    for name in a.clips or CLIPS:
        for who in a.who:
            for view in a.view:
                strip(os.path.join(a.out, f'{name}-{who}-{view}.jpg'), lib, presets[who], name, a.frames, view)
