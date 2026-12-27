"""Cycles stills of assembled characters.

    python tools/players/render.py OUT presets [id ...]      full-body portraits, <id>.png
    python tools/players/render.py OUT clip Idle:0.5 Buzz:0.3 [--who id]
    python tools/players/render.py OUT recipes file.json     [{name, recipe, pose}]
    python tools/players/render.py OUT thumbs                square 256 px head shots for the phone picker (.webp)
Options: --samples N, --size WxH, --view front|side|back|face
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from moves import solve, still  # noqa: E402
from assemble import CATALOG, assemble, color, rest_face  # noqa: E402
from kit import MORPHS, NB  # noqa: E402
from library import load  # noqa: E402
from mathutils import Vector  # noqa: E402
from rig import NAMES, REST  # noqa: E402

scene = None


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def material(name, rgb, gloss=0.0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*linear(np.asarray(rgb)), 1)
    b.inputs['Roughness'].default_value = 0.78 - 0.55 * gloss
    if glow:
        b.inputs['Emission Color'].default_value = (*linear(np.asarray(rgb)), 1)
        b.inputs['Emission Strength'].default_value = glow
    return m


def light(loc, energy, tint, size=3, target=(0, 0, 1.4)):
    data = bpy.data.lights.new('l', 'AREA')
    data.energy, data.color, data.size = energy, tint, size
    ob = bpy.data.objects.new('l', data)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(ob)


def stage(samples):
    """same light as the host's stills, on a curved backdrop with a retro sun"""
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    light((-2.5, -4, 4), 270, (1, 0.94, 0.85))
    light((3.5, -3.4, 2), 105, (0.75, 0.9, 1))
    light((2.5, 2.6, 3.6), 260, (1, 0.8, 0.5), 2)
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.10, 0.17, 0.20, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1.5
    scene.world = world
    # floor sweeping up into the wall
    n = 24
    prof = [(-9, 0), (2.6, 0)] + [(2.6 + 3 * np.sin(a), 3 - 3 * np.cos(a)) for a in np.linspace(0.1, np.pi / 2, n)] + [(5.6, 14)]
    v = [(x, y, z) for x in (-14, 14) for y, z in prof]
    f = [(i, i + 1, len(prof) + i + 1, len(prof) + i) for i in range(len(prof) - 1)]
    me = bpy.data.meshes.new('cyc')
    me.from_pydata(v, [], f)
    me.materials.append(material('cyc', (0.16, 0.50, 0.50)))
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    scene.collection.objects.link(bpy.data.objects.new('cyc', me))
    for i, (r, hexa) in enumerate(((1.62, '#e4572e'), (1.40, '#f2b134'), (1.18, '#f6ecd4'))):
        a = np.arange(96) / 96 * 2 * np.pi
        me = bpy.data.meshes.new('sun')
        me.from_pydata([(r * np.cos(t) + 0.36, 2.5 - i * 0.02, 1.68 + r * np.sin(t)) for t in a], [], [tuple(range(96))])
        me.materials.append(material('sun', [int(hexa[j:j + 2], 16) / 255 for j in (1, 3, 5)], 0, 0.12))
        ob = bpy.data.objects.new('sun', me)
        ob.visible_shadow = False
        scene.collection.objects.link(ob)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.use_persistent_data = False
    scene.view_settings.view_transform = 'Standard'


VIEWS = {'front': ((-1.35, -7.0, 1.75), (0, 0, 1.40), 72), 'side': ((-7.4, -0.6, 1.6), (0, 0, 1.36), 62), 'back': ((3.0, 6.9, 2.0), (0, 0, 1.36), 62),
         'face': ((-0.95, -4.1, 2.05), (0, -0.05, 1.92), 62), 'thumb': ((-0.75, -5.2, 2.05), (0, 0, 1.88), 80)}


def build(library, recipe, pose):
    D, X = solve(pose)
    face = rest_face(recipe)
    weights = {m: float(np.clip(max(face[m] if pose['mouthOpen'][0] < 0.3 or m not in ('mouthOpen',) else 0, pose[m][0]), 0, 1)) for m in MORPHS}
    if weights['frown'] > 0.05:
        weights['smile'] *= 1 - weights['frown']
    R = np.stack([D[n] for n in NAMES])
    x = np.stack([X[n] - D[n] @ REST[n] for n in NAMES])
    sx, sz = CATALOG['shapes']['body'][recipe['body']]['scale']
    mats, objects = {}, []
    for A, T, M in assemble(library, recipe):
        if not len(T):
            continue
        P, N, W = A[:, :3].copy(), A[:, 3:6], A[:, 6:6 + NB]
        for i, m in enumerate(MORPHS):
            P += A[:, 6 + NB + 3 * i:9 + NB + 3 * i] * weights[m]
        B, t = np.einsum('vb,bij->vij', W, R), W @ x
        P = np.einsum('vij,vj->vi', B, P) + t
        N = np.einsum('vij,vj->vi', B, N)
        tall = float(pose['squash'][0])
        P *= (sx * tall ** -0.5, sx * tall ** -0.5, sz * tall)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        me = bpy.data.meshes.new('part')
        me.from_pydata(P.tolist(), [], T.tolist())
        names = list(dict.fromkeys(M))
        for n in names:
            mats[n] = mats.get(n) or material(n, color(n, recipe), CATALOG['materials'][n].get('gloss', 0))
            me.materials.append(mats[n])
        me.polygons.foreach_set('material_index', [names.index(n) for n in M])
        me.polygons.foreach_set('use_smooth', [True] * len(T))
        me.normals_split_custom_set_from_vertices(N.tolist())
        ob = bpy.data.objects.new('part', me)
        scene.collection.objects.link(ob)
        objects.append(ob)
    return objects


def shoot(path, library, recipe, pose, view='front', size=(600, 760)):
    objects = build(library, recipe, pose)
    loc, target, lens = VIEWS[view]
    cam = scene.camera
    tall = CATALOG['shapes']['body'][recipe['body']]['scale'][1]
    if view in ('thumb', 'face'):  # frame the face whatever the height
        loc, target = (loc[0], loc[1], loc[2] * tall), (0, 0, target[2] * tall)
    cam.location, cam.data.lens = loc, lens
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.abspath(path)
    webp = path.endswith('.webp')
    scene.render.image_settings.file_format = 'WEBP' if webp else 'PNG'
    scene.render.image_settings.quality = 88
    bpy.ops.render.render(write_still=True)
    for ob in objects:
        me = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
    print('rendered', path, flush=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('mode', choices=('presets', 'clip', 'recipes', 'thumbs'))
    ap.add_argument('names', nargs='*')
    ap.add_argument('--who', default='bookworm')
    ap.add_argument('--samples', type=int, default=24)
    ap.add_argument('--size', default='600x760')
    ap.add_argument('--view', default='front')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    size = tuple(int(x) for x in a.size.split('x'))
    presets = {p['id']: p['recipe'] for p in CATALOG['presets']}
    jobs = []
    tag = '' if a.view == 'front' else f'-{a.view}'
    if a.mode == 'presets':
        jobs = [(f'{n}{tag}.png', presets[n], n, a.view, size) for n in a.names or presets]
    elif a.mode == 'clip':
        jobs = [(f"clip-{s.replace(':', '-')}-{a.who}{tag}.png", presets[a.who], s, a.view, size) for s in a.names]
    elif a.mode == 'recipes':
        jobs = [(f"{r['name']}{tag}.png", r['recipe'], r['pose'], a.view, size) for r in json.load(open(a.names[0]))]
    else:
        jobs = [(f'{n}.webp', presets[n], n, 'thumb', (256, 256)) for n in a.names or presets]
    used = {'base/base'} | {f'{s}/{j[1][s]}' for j in jobs for s in j[1] if s not in ('body', 'head', 'colors')}
    lib = load(only=used)
    stage(a.samples)
    for name, recipe, pose, view, wh in jobs:
        shoot(os.path.join(a.out, name), lib, recipe, still(pose), view, wh)
