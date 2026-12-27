"""Writes the part library the game loads: client/public/models/players/parts.glb

    python tools/players/build.py [--glb out.glb]

Plain glTF 2.0 + KHR_mesh_quantization (built into three.js: no decoder to download). One skin, one mesh node per part
(extras: slot, part), one primitive per material, morph targets only where a part needs them, one animation per clip.
"""
import argparse
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from animate import bake  # noqa: E402
from assemble import CATALOG, ROOT, color  # noqa: E402
from kit import MORPHS, NB  # noqa: E402
from library import load  # noqa: E402
from moves import CLIPS  # noqa: E402
from rig import NAMES, PARENT, REST  # noqa: E402

GLB = os.path.join(ROOT, 'client', 'public', 'models', 'players', 'parts.glb')
UNIT = 3.2  # positions are 16-bit fractions of this; the inverse bind matrices scale them back
yup = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
CTYPE = {'int8': 5120, 'uint8': 5121, 'int16': 5122, 'uint16': 5123, 'float32': 5126}


class Writer:
    def __init__(self):
        self.blobs, self.views, self.accessors, self.size = [], [], [], 0

    def view(self, array, stride=None, target=None):
        data = array.tobytes()
        data += b'\0' * (-len(data) % 4)
        v = {'buffer': 0, 'byteOffset': self.size, 'byteLength': len(data)}
        if stride:
            v['byteStride'] = stride
        if target:
            v['target'] = target
        self.views.append(v)
        self.blobs.append(data)
        self.size += len(data)
        return len(self.views) - 1

    def add(self, array, kind, normalized=False, target=None, bounds=False, **extra):
        a = {'componentType': CTYPE[array.dtype.name], 'count': len(array), 'type': kind, **extra}
        if normalized:
            a['normalized'] = True
        if bounds:
            flat = array.reshape(len(array), -1)
            a['min'], a['max'] = flat.min(0).tolist(), flat.max(0).tolist()
        width = array.dtype.itemsize * (array.shape[1] if array.ndim > 1 else 1)
        if target == 34962 and width % 4:  # vertex data sits on 4-byte steps
            pad = (4 - width % 4) // array.dtype.itemsize
            array = np.hstack([array, np.zeros((len(array), pad), array.dtype)])
            width = array.dtype.itemsize * array.shape[1]
        a['bufferView'] = self.view(array, width if target == 34962 else None, target)
        self.accessors.append(a)
        return len(self.accessors) - 1

    def sparse(self, delta):
        """morph target holding only the vertices that move (floats: some loaders mishandle sparse + normalized)"""
        q = np.where(np.abs(delta) < 1e-4, 0, delta / UNIT).astype(np.float32)
        idx = np.nonzero(q.any(1))[0]
        idx = idx if len(idx) else np.array([0])
        self.accessors.append({'componentType': 5126, 'count': len(q), 'type': 'VEC3', 'min': q.min(0).tolist(), 'max': q.max(0).tolist(),
                               'sparse': {'count': len(idx), 'indices': {'bufferView': self.view(idx.astype(np.uint16)), 'componentType': 5123}, 'values': {'bufferView': self.view(q[idx])}}})
        return len(self.accessors) - 1


def merge(pieces):
    """{material: (attributes, triangles)} with unused vertices dropped"""
    out = {}
    for p in pieces:
        for m in dict.fromkeys(p['M']):
            T = p['T'][p['M'] == m]
            used, T = np.unique(T, return_inverse=True)
            A, F = out.setdefault(m, ([], []))
            F.append(T.reshape(-1, 3) + sum(len(a) for a in A))
            A.append(p['A'][used])
    return {m: (np.concatenate(A), np.concatenate(F)) for m, (A, F) in out.items()}


def main(path):
    lib = load()
    w = Writer()
    nodes, meshes, materials, morph_node = [], [], {}, None
    for n in NAMES:
        nodes.append({'name': n, 'translation': yup(REST[n] - (REST[PARENT[n]] if PARENT[n] else 0)).tolist(), 'children': [NAMES.index(c) for c in NAMES if PARENT[c] == n]})
        if not nodes[-1]['children']:
            del nodes[-1]['children']
    sizes = {}
    for key, pieces in lib.items():
        if not pieces:
            continue
        slot, part = key.split('/')
        groups, prims, before = merge(pieces), [], w.size
        moving = any(np.abs(A[:, 6 + NB:]).max() > 1e-6 for A, _ in groups.values())
        for m, (A, T) in groups.items():
            W = A[:, 6:6 + NB]
            top = np.argsort(-W, 1)[:, :4]
            weight = np.take_along_axis(W, top, 1)
            weight = weight / weight.sum(1, keepdims=True)
            q = np.floor(weight * 255).astype(int)
            q[:, 0] += 255 - q.sum(1)
            top = np.where(q > 0, top, 0)
            prim = {
                'attributes': {
                    'POSITION': w.add(np.round(yup(A[:, :3]) / UNIT * 32767).astype(np.int16), 'VEC3', True, 34962, True),
                    'NORMAL': w.add(np.round(yup(A[:, 3:6]) * 127).astype(np.int8), 'VEC3', True, 34962),
                    'JOINTS_0': w.add(top.astype(np.uint8), 'VEC4', target=34962),
                    'WEIGHTS_0': w.add(q.astype(np.uint8), 'VEC4', True, 34962)},
                'indices': w.add(T.reshape(-1).astype(np.uint16), 'SCALAR', target=34963),
                'material': materials.setdefault(m, len(materials))}
            assert len(A) < 65536
            if moving:
                M = A[:, 6 + NB:].reshape(len(A), len(MORPHS), 3)
                prim['targets'] = [{'POSITION': w.sparse(yup(M[:, i]))} for i in range(len(MORPHS))]
            prims.append(prim)
        mesh = {'name': f'{slot}_{part}', 'primitives': prims}
        if moving:
            mesh.update(weights=[0] * len(MORPHS), extras={'targetNames': list(MORPHS)})
        if key == 'base/base':
            morph_node = len(nodes)
        nodes.append({'name': f'{slot}_{part}', 'mesh': len(meshes), 'skin': 0, 'extras': {'slot': slot, 'part': part}})
        meshes.append(mesh)
        sizes[key] = w.size - before
    ibm = np.tile(np.eye(4, dtype=np.float32), (NB, 1, 1))
    for i, n in enumerate(NAMES):  # column-major: scale up from fractions, then move to the bone's space
        ibm[i, :3, :3] *= UNIT
        ibm[i, 3, :3] = -yup(REST[n])
    skin = {'joints': list(range(NB)), 'skeleton': 0, 'inverseBindMatrices': w.add(ibm.reshape(-1, 16), 'MAT4')}
    animations, before = [], w.size
    for name in CLIPS:
        times, rots, locs, face, squash = bake(name)
        clock = w.add(times.astype(np.float32), 'SCALAR', bounds=True)
        first = w.add(times[:1].astype(np.float32), 'SCALAR', bounds=True)
        samplers, chans = [], []

        def track(node, prop, values, kind, normalized=False, moving=True):
            samplers.append({'input': clock if moving else first, 'output': w.add(values if moving else values[:len(values) // len(times)], kind, normalized)})
            chans.append({'sampler': len(samplers) - 1, 'target': {'node': node, 'path': prop}})
        for b, q in rots.items():
            q = np.concatenate([yup(q[:, :3]), q[:, 3:]], 1)
            still = np.abs(q - q[0]).max() < 1e-4
            if still and abs(q[0, 3]) > 0.99999:
                continue
            track(NAMES.index(b), 'rotation', np.round(q * 32767).astype(np.int16), 'VEC4', True, not still)
        for b, p in locs.items():
            p = yup(p).astype(np.float32)
            track(NAMES.index(b), 'translation', p, 'VEC3', moving=np.abs(p - p[0]).max() > 1e-4)
        if np.abs(squash - 1).max() > 1e-3:  # squash and stretch: the whole body about the ground, volume kept
            wide = squash ** -0.5
            track(0, 'scale', np.stack([wide, squash, wide], 1).astype(np.float32), 'VEC3')
        track(morph_node, 'weights', face.astype(np.float32).reshape(-1), 'SCALAR')
        animations.append({'name': name, 'samplers': samplers, 'channels': chans,
                           'extras': {x: CLIPS[name][x] for x in ('loop', 'speed', 'beat', 'exit') if x in CLIPS[name]}})
    sizes['clips'] = w.size - before
    mats = []
    for m in materials:
        gloss = CATALOG['materials'][m].get('gloss', 0)
        c = color(m, CATALOG['presets'][0]['recipe'])
        mats.append({'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [*np.round(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4), 4).tolist(), 1], 'metallicFactor': 0, 'roughnessFactor': round(0.8 - 0.5 * gloss, 2)}})
    gltf = {'asset': {'version': '2.0', 'generator': 'tools/players'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
            'scene': 0, 'scenes': [{'name': 'Players', 'nodes': [0, *range(NB, len(nodes))], 'extras': {'unit': UNIT}}],
            'nodes': nodes, 'meshes': meshes, 'materials': mats, 'skins': [skin], 'animations': animations,
            'accessors': w.accessors, 'bufferViews': w.views, 'buffers': [{'byteLength': w.size}]}
    head = json.dumps(gltf, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    body = b''.join(w.blobs)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(body)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(body), b'BIN\0') + body)
    by_slot = {}
    for key, n in sizes.items():
        by_slot[key.split('/')[0]] = by_slot.get(key.split('/')[0], 0) + n
    print({k: f'{v // 1024} KB' for k, v in by_slot.items()}, 'json', len(head) // 1024, 'KB')
    print(path, round(os.path.getsize(path) / 1e6, 2), 'MB', len(sizes) - 1, 'parts')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--glb', default=GLB)
    main(ap.parse_args().glb)
