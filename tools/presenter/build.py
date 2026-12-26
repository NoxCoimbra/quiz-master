"""Assembles Doutor Perguntas in Blender (bpy module, no GUI).

    python tools/presenter/build.py [--variant id] [--out out.glb] [--blend out.blend] [--no-anim]

Looks live in variants.py. Without --out, `classic` writes the game's default model and any other
look writes doutor-<id>.glb next to it.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import character  # noqa: E402
from variants import VARIANTS  # noqa: E402
from sdf import average, neighbours  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
MODELS = os.path.join(ROOT, 'client', 'public', 'models')

# name: (hex, roughness, metalness, alpha)
MATERIALS = {
    'Suit': ('#2a9d8f', 0.75, 0, 1), 'Lapel': ('#1f7a70', 0.6, 0, 1), 'Trousers': ('#1f7a70', 0.75, 0, 1),
    'Shirt': ('#f6ecd4', 0.8, 0, 1), 'Tie': ('#f2b134', 0.6, 0, 1), 'PocketSquare': ('#f2b134', 0.7, 0, 1),
    'Button': ('#f2b134', 0.35, 0, 1), 'Hair': ('#5a3420', 0.55, 0, 1), 'Moustache': ('#5a3420', 0.6, 0, 1),
    'Skin': ('#d99a6c', 0.65, 0, 1), 'Lid': ('#c98858', 0.65, 0, 1), 'Lens': ('#e4572e', 0.15, 0, 0.42),
    'Rim': ('#f2b134', 0.3, 0.3, 1), 'EyeWhite': ('#ffffff', 0.3, 0, 1), 'Iris': ('#6b3d1e', 0.3, 0, 1),
    'Pupil': ('#1a0e0a', 0.2, 0, 1), 'Mouth': ('#4a1220', 0.8, 0, 1), 'Teeth': ('#fffaf0', 0.3, 0, 1),
    'Tongue': ('#d8606a', 0.6, 0, 1), 'Shoes': ('#f6ecd4', 0.4, 0, 1), 'Sole': ('#8a4b2a', 0.7, 0, 1),
    'Mic': ('#b9d3d6', 0.3, 0.4, 1), 'MicHead': ('#f6ecd4', 0.7, 0, 1), 'Cards': ('#fffaf0', 0.8, 0, 1),
}


def linear(hex_):
    c = np.array([int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def palette(look):
    """the classic materials with the look's colours (and finishes) on top"""
    out = dict(MATERIALS)
    for name, value in look['colors'].items():
        out[name] = value if isinstance(value, tuple) else (value, *out[name][1:])
    return out


def stretch(P, build):
    """taller, leaner build: longer legs and trunk, narrower between ankles and neck; the head keeps its size"""
    z = P[..., 2]
    knots = [0, 0.10, 0.62, 1.30, 4.0]
    grown = np.concatenate([[0], np.cumsum(np.diff(knots) * [1, build['legs'], build['torso'], 1])])
    t = lambda a, b: np.clip((z - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((z - a) / (b - a), 0, 1))
    k = 1 + (build['slim'] - 1) * t(0.08, 0.22) * (1 - t(1.26, 1.40))
    return np.stack([P[..., 0] * k, P[..., 1] * k, np.interp(z, knots, grown)], -1)


def make_materials(look):
    out = {}
    for name, (hex_, rough, metal, alpha) in palette(look).items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*linear(hex_), 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        b.inputs['Alpha'].default_value = alpha
        if alpha < 1:
            m.surface_render_method = 'BLENDED'
        else:
            m.use_backface_culling = True
        out[name] = m
    return out


def decimate(verts, faces, ratio):
    me = bpy.data.meshes.new('tmp')
    me.from_pydata(verts.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = ratio
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    v = np.array([x.co[:] for x in ev.vertices])
    f = [tuple(p.vertices) for p in ev.polygons]
    bpy.data.objects.remove(ob)
    return v, f


def finalize(piece):
    """decimates a piece, re-sampling weights/morphs at the new vertices"""
    v, f = piece['verts'], piece['faces']
    faces = [tuple(dict.fromkeys(q)) for q in np.asarray(f).tolist()]
    names = list(piece['weights'])
    W = np.stack([piece['weights'][n] for n in names], 1)
    if piece.get('smooth'):
        nb = neighbours(np.asarray(f), len(v))
        for _ in range(piece['smooth']):
            W = 0.5 * W + 0.5 * average(W, nb)
    morphs = piece.get('morphs')
    if piece.get('ratio', 1) < 1:
        v2, faces = decimate(v, np.asarray(f), piece['ratio'])
        from mathutils.kdtree import KDTree
        tree = KDTree(len(v))
        for i, p in enumerate(v):
            tree.insert(p, i)
        tree.balance()
        idx, wt = [], []
        for p in v2:
            hits = tree.find_n(p, 3)
            d = np.array([h[2] for h in hits]) + 1e-6
            idx.append([h[1] for h in hits])
            wt.append((1 / d) / (1 / d).sum())
        idx, wt = np.array(idx), np.array(wt)
        take = lambda A: (A[idx] * wt[..., None]).sum(1)
        W = take(W)
        if morphs:
            morphs = {k: take(m) for k, m in morphs.items()}
        v = v2
    W = np.clip(W, 0, None)
    if W.shape[1] > 4:
        W = np.where(W >= -np.sort(-W, 1)[:, 3:4], W, 0)
    W /= W.sum(1, keepdims=True) + 1e-12
    mats = piece['material']
    mats = mats(v, faces) if callable(mats) else [mats] * len(faces)
    # drop unused vertices
    used = np.unique(np.concatenate([np.array(q) for q in faces]))
    remap = -np.ones(len(v), int)
    remap[used] = np.arange(len(used))
    faces = [tuple(int(remap[i]) for i in q) for q in faces]
    return dict(piece, verts=v[used], faces=faces, mats=mats, names=names, W=W[used],
                morphs={k: m[used] for k, m in morphs.items()} if morphs else None)


def make_armature(build=None):
    arm = bpy.data.armatures.new('Rig')
    ob = bpy.data.objects.new('DoutorPerguntas', arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, a, b) in character.BONES.items():
        e = arm.edit_bones.new(name)
        e.head, e.tail = (stretch(a, build), stretch(b, build)) if build else (a, b)
        if parent:
            e.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def make_object(name, pieces, materials, rig):
    verts, faces, mats, flat, base = [], [], [], [], 0
    slots = []
    for p in pieces:
        verts.append(p['verts'])
        for q, m in zip(p['faces'], p['mats']):
            faces.append(tuple(i + base for i in q))
            if m not in slots:
                slots.append(m)
            mats.append(slots.index(m))
            flat.append(bool(p.get('flat')))
        base += len(p['verts'])
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.concatenate(verts).tolist(), [], faces)
    for m in slots:
        me.materials.append(materials[m])
    me.polygons.foreach_set('material_index', mats)
    me.polygons.foreach_set('use_smooth', [not x for x in flat])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    # weights
    groups = {}
    start = 0
    for p in pieces:
        for j, bone in enumerate(p['names']):
            g = groups.get(bone) or groups.setdefault(bone, ob.vertex_groups.new(name=bone))
            for i in np.nonzero(p['W'][:, j] > 0.004)[0]:
                g.add([int(i) + start], float(p['W'][i, j]), 'REPLACE')
        start += len(p['verts'])
    if pieces[0]['morphs']:
        ob.shape_key_add(name='Basis')
        for k in pieces[0]['morphs']:
            key = ob.shape_key_add(name=k, from_mix=False)
            key.value = 0
            co = np.concatenate([p['verts'] + p['morphs'][k] for p in pieces])
            key.points.foreach_set('co', co.ravel())
    ob.parent = rig
    ob.modifiers.new('Armature', 'ARMATURE').object = rig
    return ob


def fix_winding(piece):
    """hand-made strips: make faces point away from the piece's centre / requested side"""
    if piece.get('orient') is None and not piece.get('fix_normals'):
        return piece
    v, f = np.asarray(piece['verts']), np.asarray(piece['faces'])
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if piece.get('orient') is not None:
        bad = n @ piece['orient'] < 0
        f = np.where(bad[:, None], f[:, ::-1], f)
    return dict(piece, faces=f)


def assemble(variant='classic', animate=True):
    look = VARIANTS[variant]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = make_materials(look)
    character.configure(look)
    pieces = [finalize(fix_winding(p)) for p in character.build()]
    if look['build']:  # clips are keyed on the classic skeleton and carry over as rotations
        for p in pieces:
            v = p['verts']
            if p['morphs']:
                p['morphs'] = {k: stretch(v + m, look['build']) - stretch(v, look['build']) for k, m in p['morphs'].items()}
            p['verts'] = stretch(v, look['build'])
    for p in pieces:
        print(f"  {p['name']:<11}{sum(len(q) - 2 for q in p['faces']):>6} tris")
    rig = make_armature(look['build'])
    head = make_object('Head', [p for p in pieces if p['morphs']], materials, rig)
    body = make_object('Body', [p for p in pieces if not p['morphs']], materials, rig)
    for ob in (head, body):  # consistent outward normals for the swept/hand-made bits
        ob.data.validate()
    if animate:
        import animate as anim
        anim.bake(rig, head)
    return rig, head, body


def export(path):
    path = os.path.abspath(path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False, export_attributes=False,
        export_materials='EXPORT', export_skins=True, export_morph=True, export_morph_normal=False, export_try_sparse_sk=True,
        export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False, export_morph_animation=True,
        export_reset_pose_bones=True, export_rest_position_armature=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--variant', default='classic', choices=list(VARIANTS))
    ap.add_argument('--blend')
    ap.add_argument('--out', '--glb', dest='out', help="GLB path; '' to skip the export")
    ap.add_argument('--no-anim', action='store_true')
    args = ap.parse_args()
    if args.out is None:
        args.out = os.path.join(MODELS, 'doutor-perguntas.glb' if args.variant == 'classic' else f'doutor-{args.variant}.glb')
    assemble(args.variant, not args.no_anim)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
    if args.out:
        export(args.out)
        print('GLB', os.path.getsize(args.out) // 1024, 'KB')
