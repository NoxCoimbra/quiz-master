"""Turns distance fields and small hand-made grids into 'pieces': triangles, normals, weights, morphs, one material name per triangle."""
import numpy as np
from rig import NAMES
from sdf import V, average, decimate, gradient, neighbours, project, split, surface, tidy

MORPHS = ('mouthOpen', 'smile', 'frown', 'blink', 'browsUp', 'browsDown')
NB = len(NAMES)
DENSITY = 0.70  # one knob for the file size: scales every `ratio` below, except for what emotes


def _attributes(v, n, weights, morph, tris=None, smooth=0):
    W = np.zeros((len(v), NB))
    for bone, w in weights(v).items():
        W[:, NAMES.index(bone)] = np.clip(w, 0, None)
    if smooth:
        nb = neighbours(tris, len(v))
        for _ in range(smooth):
            W = 0.5 * W + 0.5 * average(W, nb)
    W /= W.sum(1, keepdims=True) + 1e-12
    M = np.zeros((len(v), len(MORPHS), 3))
    for name, d in (morph(v) if morph else {}).items():
        M[:, MORPHS.index(name)] = d
    return np.hstack([v, n, W, M.reshape(len(v), -1)])


def _paint(A, T, M, paint):
    for material, g, *fine in paint:
        A, T, M, inside = split(A, T, M, g, *fine)
        M = np.where(inside, material, M)
    return tidy(A, T, M) if paint else (A, T, M)


def solid(material, f, lo, hi, cell, weights, ratio=0.3, paint=(), morph=None, keep=None, smooth=0, relax=8):
    """a distance field -> piece. paint = [(material, g)]: triangles are cut along g=0 and the inside takes the material"""
    v, q = surface(f, lo, hi, cell, relax)
    if keep is not None:
        q = q[keep(v[q].mean(1))]
    v, t = decimate(v, q, ratio if morph else ratio * DENSITY)
    v = project(f, v, 2)
    n = gradient(f, v)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    A = _attributes(v, n, weights, morph, t, smooth)
    A, T, M = _paint(A, t, np.full(len(t), material, object), paint)
    return dict(A=A, T=T, M=M)


def grid(material, v, faces, weights, morph=None, towards=None, flip=False):
    """hand-made quads -> piece; `towards` orients the faces along a direction"""
    f = np.asarray(faces)
    t = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]) if f.shape[1] == 4 else f
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    if flip:
        t = t[:, ::-1]
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if towards is not None:
        bad = c @ towards < 0
        t[bad] = t[bad][:, ::-1]
        c[bad] *= -1
    n = np.zeros_like(v)
    for i in range(3):
        np.add.at(n, t[:, i], c)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return dict(A=_attributes(v, n, weights, morph), T=t, M=np.full(len(t), material, object))


def decal(piece, material, g, lift=0.004, fine=0.02):
    """a patch copied from another piece's surface: it bends and emotes exactly like what is under it"""
    A, T, M, inside = split(piece['A'], piece['T'], piece['M'], g, fine)
    T = T[inside]
    used, T = np.unique(T, return_inverse=True)
    A = A[used].copy()
    A[:, :3] += A[:, 3:6] * lift
    return dict(A=A, T=T.reshape(-1, 3), M=np.full(len(T.reshape(-1, 3)), material, object))


def sweep(points, radius, sides=8, closed=False, ref=None):
    """tube along an explicit polyline -> verts, quads"""
    p = np.asarray(points, float)
    n = len(p)
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    if not closed:
        t[0], t[-1] = p[1] - p[0], p[-1] - p[-2]
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    ref = ref if ref is not None else V(0, 1, 0) if np.abs(t[:, 1]).mean() < 0.7 else V(0, 0, 1)
    a = np.cross(t, ref)
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(t, a)
    ang = np.arange(sides) / sides * 2 * np.pi
    r = np.broadcast_to(radius, n)
    v = (p[:, None] + r[:, None, None] * (np.cos(ang)[None, :, None] * a[:, None] + np.sin(ang)[None, :, None] * b[:, None])).reshape(-1, 3)
    faces = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(sides):
            l = (k + 1) % sides
            faces.append((i * sides + k, i * sides + l, j * sides + l, j * sides + k))
    return v, np.array(faces)


def rope(material, points, radius, weights, sides=8, closed=False, morph=None, ref=None):
    v, f = sweep(points, radius, sides, closed, ref)
    return grid(material, v, f, weights, morph)


def ball(material, c, r, weights, seg=12, rings=8):
    """cheap ellipsoid for buttons, beads and studs"""
    th = np.linspace(0, np.pi, rings + 1)
    ph = np.arange(seg) / seg * 2 * np.pi
    d = np.array([[np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)] for a in th for b in ph])
    f = [(i * seg + k, (i + 1) * seg + k, (i + 1) * seg + (k + 1) % seg, i * seg + (k + 1) % seg) for i in range(rings) for k in range(seg)]
    piece = grid(material, np.asarray(c) + d * r, np.array(f), weights)
    n = d / r
    piece['A'][:, 3:6] = n / np.linalg.norm(n, axis=1, keepdims=True)
    return piece


def grid_faces(nu, nv):
    i = np.arange(nu * nv).reshape(nv, nu)
    return np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)


def front(f, x, z, lo=-0.9, hi=0.0):
    """y of the first surface hit when looking at (x, z) from the front"""
    ys = np.linspace(lo, hi, 600)
    d = f(np.stack([np.full_like(ys, x), ys, np.full_like(ys, z)], 1))
    hit = np.argmax(d < 0)
    return ys[hit] if d[hit] < 0 else hi
