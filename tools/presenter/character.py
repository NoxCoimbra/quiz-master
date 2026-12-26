"""Doutor Perguntas: every surface of the character, as SDF pieces.

Units: metres-ish, z up, facing -y, feet on z=0, +x is HIS left.
Each piece is a dict: name, material, verts, faces, weights {bone: (n,)},
optional morphs {name: (n, 3) offsets}.
"""
import numpy as np
import variants
from sdf import (V, average, box, cone, cut, ellipsoid, gradient, inter, mirror, neighbours, polygon, segment,
                 smoothstep, sphere, spline, surface, tube, union)

ss = smoothstep
SIDES = (('L', 1), ('R', -1))

LOOK = dict(variants.CLASSIC)


def configure(look):
    """picks the preset (see variants.py) before build()"""
    global LOOK, _T, HAIR_SIDE
    LOOK = look
    rows = np.array(TORSO)
    bulge = LOOK['belly'] * np.exp(-(((rows[:, 0] - 0.80) / 0.17) ** 2))
    if LOOK['belly']:
        rows[:, 1] += 0.45 * bulge
        rows[:, 2] += 0.60 * bulge
        rows[:, 3] -= 0.55 * bulge
    _T = spline(rows, 8)
    HAIR_SIDE = [(y, z) for y, z in _HAIR_SIDE]
    if LOOK['sideburn'] != 1.645:
        HAIR_SIDE[4:6] = [(-0.185, LOOK['sideburn'] + 0.02), (-0.080, LOOK['sideburn'])]

# -- skeleton (rest pose) -----------------------------------------------------
ARM_DIR = V(np.cos(np.radians(38)), 0, -np.sin(np.radians(38)))
ARM_UP = V(np.sin(np.radians(38)), 0, np.cos(np.radians(38)))  # back of the hand
SHOULDER = V(0.335, 0.0, 1.205)
UPPER, FORE = 0.33, 0.31
ELBOW = SHOULDER + ARM_DIR * UPPER
WRIST = ELBOW + ARM_DIR * FORE
HIP, KNEE, ANKLE = V(0.155, 0, 0.58), V(0.16, -0.01, 0.335), V(0.165, 0.01, 0.10)
EYE = V(0.150, -0.355, 1.885)


def hand_point(a, b, c):
    """a: towards the fingertips, b: towards the thumb (front), c: back of the hand"""
    return WRIST + ARM_DIR * a + V(0, -1, 0) * b + ARM_UP * c


# base / knuckle / tip in hand space
FINGERS = {
    'index': [(0.125, 0.066, 0.004), (0.192, 0.076, -0.002), (0.248, 0.080, -0.014)],
    'middle': [(0.135, 0.000, 0.006), (0.208, 0.000, 0.000), (0.268, 0.000, -0.012)],
    'pinky': [(0.122, -0.064, 0.002), (0.182, -0.074, -0.004), (0.230, -0.078, -0.016)],
    'thumb': [(0.035, 0.060, -0.012), (0.090, 0.118, -0.022), (0.140, 0.150, -0.026)],
}
FINGER_R = {'index': 0.0335, 'middle': 0.035, 'pinky': 0.031, 'thumb': 0.037}
GRIP = (0.125, 0.0, -0.062)  # centre of a closed fist, where props sit

BONES = {
    'root': (None, V(0, 0, 0), V(0, 0, 0.2)),
    'hips': ('root', V(0, 0, 0.62), V(0, 0, 0.78)),
    'spine': ('hips', V(0, 0, 0.78), V(0, 0, 0.98)),
    'chest': ('spine', V(0, 0, 0.98), V(0, 0.01, 1.32)),
    'neck': ('chest', V(0, 0.01, 1.32), V(0, 0.01, 1.45)),
    'head': ('neck', V(0, 0.01, 1.45), V(0, 0.01, 2.0)),
    'quiff1': ('head', V(0, -0.22, 2.16), V(0.02, -0.36, 2.32)),
    'quiff2': ('quiff1', V(0.02, -0.36, 2.32), V(0.05, -0.30, 2.48)),
    'tie1': ('chest', V(0, -0.22, 1.27), V(0, -0.29, 1.08)),
    'tie2': ('tie1', V(0, -0.29, 1.08), V(0, -0.31, 0.86)),
}
for s, m in SIDES:
    F = V(m, 1, 1)
    BONES[f'eye_{s}'] = ('head', (EYE + V(0, 0.2, 0)) * F, EYE * F)
    BONES[f'clav_{s}'] = ('chest', V(0.07, 0, 1.24) * F, (SHOULDER - V(0.03, 0, 0)) * F)
    BONES[f'uarm_{s}'] = (f'clav_{s}', SHOULDER * F, ELBOW * F)
    BONES[f'fore_{s}'] = (f'uarm_{s}', ELBOW * F, WRIST * F)
    BONES[f'hand_{s}'] = (f'fore_{s}', WRIST * F, hand_point(0.12, 0, 0) * F)
    for f, (a, b, c) in FINGERS.items():
        BONES[f'{f}1_{s}'] = (f'hand_{s}', hand_point(*a) * F, hand_point(*b) * F)
        BONES[f'{f}2_{s}'] = (f'{f}1_{s}', hand_point(*b) * F, hand_point(*c) * F)
    BONES[f'prop_{s}'] = (f'hand_{s}', hand_point(*GRIP) * F, (hand_point(*GRIP) + V(0, -0.12, 0)) * F)
    BONES[f'thigh_{s}'] = ('hips', HIP * F, KNEE * F)
    BONES[f'shin_{s}'] = (f'thigh_{s}', KNEE * F, ANKLE * F)
    BONES[f'foot_{s}'] = (f'shin_{s}', ANKLE * F, V(0.17, -0.12, 0.045) * F)
    BONES[f'toe_{s}'] = (f'foot_{s}', V(0.17, -0.12, 0.045) * F, V(0.175, -0.25, 0.04) * F)


# -- head ---------------------------------------------------------------------
def skull(P):
    """head without ears or neck"""
    Q = mirror(P)
    d = ellipsoid(P, (0, 0.03, 1.94), (0.395, 0.385, 0.40))
    d = union(d, ellipsoid(P, (0, -0.045, 1.67), (0.345, 0.315, 0.265)), 0.14)
    d = union(d, ellipsoid(Q, (0.205, -0.235, 1.715), (0.135, 0.12, 0.115)), 0.09)
    d = union(d, ellipsoid(P, (0, -0.255, 1.475), (0.15, 0.105, 0.085)), 0.09)
    # sockets
    d = cut(d, ellipsoid(Q, (0.150, -0.46, 1.885), (0.115, 0.10, 0.115)), 0.05)
    # nose: bridge, bulb, wings
    d = union(d, cone(P, (0, -0.33, 1.93), (0, -0.415, 1.775), 0.040, 0.062), 0.05)
    d = union(d, ellipsoid(P, (0, -0.445, 1.745), (0.088, 0.092, 0.076)), 0.035)
    d = union(d, ellipsoid(Q, (0.072, -0.405, 1.728), (0.046, 0.055, 0.045)), 0.025)
    return d


def face(P):
    """skin of head + ears + neck before the mouth is carved"""
    Q = mirror(P)
    d = skull(P)
    ear = ellipsoid(Q, (0.440, 0.035, 1.795), (0.068, 0.085, 0.118))
    ear = cut(ear, ellipsoid(Q, (0.510, 0.000, 1.805), (0.046, 0.045, 0.072)), 0.03)
    d = union(d, ear, 0.03)
    return union(d, cone(P, (0, 0.03, 1.22), (0, 0.02, 1.56), 0.150, 0.145), 0.07)


MOUTH_TOP, MOUTH_BOTTOM, MOUTH_W = 1.606, 1.500, 0.150


def mouth_shape(P):
    x = np.clip(np.abs(P[:, 0]) / MOUTH_W, 0, 1.4)
    top = MOUTH_TOP + 0.016 * x**2
    bottom = top - (MOUTH_TOP - MOUTH_BOTTOM) * np.clip(1 - x**2, 0, 1) ** 0.6
    d = np.maximum(P[:, 2] - top, bottom - P[:, 2])
    d = np.where(x > 1, np.hypot(np.abs(P[:, 0]) - MOUTH_W, P[:, 2] - top), d)
    return np.maximum(d, P[:, 1] + 0.16)


def head(P):
    return cut(face(P), mouth_shape(P), 0.022)


def front(f, x, z, lo=-0.9, hi=0.0):
    """y of the first surface hit when looking at (x, z) from the front"""
    ys = np.linspace(lo, hi, 600)
    d = f(np.stack([np.full_like(ys, x), ys, np.full_like(ys, z)], 1))
    hit = np.argmax(d < 0)
    return ys[hit] if d[hit] < 0 else hi


def on_face(points):
    """(x, z, radius, lift) -> tube control points hugging the face"""
    return [(x, front(face, abs(x), z) - lift, z, r) for x, z, r, lift in points]


# -- facial morphs: smooth displacement fields shared by all face pieces ----------
def face_fields(P):
    x, y, z = P.T
    ax, sx = np.abs(x), np.sign(x)
    fwd = ss(0.10, -0.16, y) * ss(1.29, 1.39, z)
    # above/below the mouth line; the split softens past the corners
    line = 1.578 + 0.020 * np.clip(ax / MOUTH_W, 0, 1.6) ** 2
    soft = 0.004 + 0.085 * ss(0.125, 0.24, ax)
    low = ss(soft, -soft, z - line)
    wide = np.exp(-((ax / 0.30) ** 4))
    corner = np.exp(-(((ax - 0.155) / 0.075) ** 2) - ((z - 1.60) / 0.075) ** 2) * fwd
    lip_low = np.exp(-((ax / 0.13) ** 4) - ((z - 1.505) / 0.045) ** 2) * low * fwd
    lip_up = np.exp(-((ax / 0.16) ** 4) - ((z - 1.62) / 0.045) ** 2) * (1 - low) * fwd
    cheek = np.exp(-(((ax - 0.21) / 0.11) ** 2) - ((z - 1.70) / 0.085) ** 2) * fwd
    o = np.zeros_like(x)
    stack = lambda a, b, c: np.stack([a, b, c], 1)
    return {
        'mouthOpen': stack(-0.012 * sx * corner, 0.018 * low * wide * fwd, -0.105 * low * wide * fwd + 0.010 * lip_up),
        'smile': stack(sx * (0.030 * corner + 0.012 * cheek), -0.020 * cheek + 0.012 * corner,
                       0.034 * corner + 0.024 * cheek - 0.014 * lip_low + 0.006 * lip_up),
        'frown': stack(-0.016 * sx * corner, o, -0.058 * corner + 0.058 * lip_low - 0.004 * lip_up - 0.012 * cheek),
        'mouthNarrow': stack(-0.062 * sx * corner - 0.10 * x * lip_low - 0.10 * x * lip_up,
                             -0.026 * (corner + lip_low + lip_up), 0.012 * lip_low - 0.010 * lip_up),
    }


# style: (upper tubes, under tubes, centre notch, mesh cell, decimation); a tube point is (x, z, radius, lift)
MOUSTACHES = {
    'horseshoe': ([(0.000, 1.672, 0.034, 0.018), (0.060, 1.680, 0.046, 0.022), (0.130, 1.668, 0.050, 0.020), (0.190, 1.622, 0.047, 0.016),
                   (0.216, 1.550, 0.040, 0.012), (0.214, 1.475, 0.033, 0.010), (0.200, 1.418, 0.017, 0.008)],
                  [(0.022, 1.650, 0.026, 0.026), (0.090, 1.648, 0.034, 0.030), (0.155, 1.622, 0.035, 0.028), (0.184, 1.560, 0.028, 0.022),
                   (0.186, 1.490, 0.018, 0.014)], True, 0.0145, 0.42),
    # thin line over the lip, parted under the nose
    'pencil': ([(0.026, 1.652, 0.012, 0.008), (0.075, 1.652, 0.019, 0.013), (0.140, 1.640, 0.018, 0.012), (0.196, 1.618, 0.012, 0.009),
                (0.226, 1.600, 0.005, 0.006)], None, False, 0.0075, 0.3),
    # heavy and drooping over the corners of the mouth
    'walrus': ([(0.000, 1.670, 0.040, 0.020), (0.065, 1.672, 0.056, 0.026), (0.140, 1.650, 0.062, 0.026), (0.205, 1.596, 0.052, 0.020),
                (0.238, 1.535, 0.032, 0.012), (0.242, 1.488, 0.013, 0.008)],
               [(0.022, 1.640, 0.030, 0.028), (0.095, 1.632, 0.040, 0.032), (0.165, 1.600, 0.038, 0.028), (0.200, 1.545, 0.024, 0.018)],
               False, 0.0145, 0.42),
    # waxed: out past the mouth and up at the tips
    'handlebar': ([(0.000, 1.668, 0.030, 0.016), (0.065, 1.674, 0.044, 0.022), (0.140, 1.662, 0.044, 0.022), (0.210, 1.646, 0.033, 0.020),
                   (0.262, 1.664, 0.021, 0.022), (0.292, 1.708, 0.010, 0.026)], None, True, 0.0125, 0.42),
    # trimmed at the corners of the mouth
    'chevron': ([(0.000, 1.672, 0.034, 0.018), (0.060, 1.678, 0.048, 0.022), (0.130, 1.662, 0.052, 0.020), (0.195, 1.612, 0.044, 0.016),
                 (0.224, 1.560, 0.020, 0.010)],
                [(0.022, 1.650, 0.026, 0.026), (0.090, 1.646, 0.034, 0.030), (0.155, 1.616, 0.030, 0.026)], True, 0.0145, 0.42),
}


def zero_morphs(n):
    return {k: np.zeros((n, 3)) for k in ('mouthOpen', 'smile', 'frown', 'mouthNarrow', 'blink', 'browsUp', 'browsDown')}


def head_weights(P):
    w = ss(1.36, 1.47, P[:, 2] + 0.25 * np.clip(-P[:, 1] - 0.1, 0, 0.3))
    return {'head': w, 'neck': 1 - w}


def build_face(out):
    v, f = surface(head, (-0.55, -0.62, 1.24), (0.55, 0.50, 2.42), 0.0205)

    def paint(v, faces):  # inside of the mouth
        c = np.array([v[list(q)].mean(0) for q in faces])
        dark = (face(c) < -0.024) & (np.abs(c[:, 0]) < 0.19) & (c[:, 1] < -0.10) & (c[:, 2] > 1.44) & (c[:, 2] < 1.66)
        return np.where(dark, 'Mouth', 'Skin').tolist()

    morphs = {**zero_morphs(len(v)), **face_fields(v)}
    # brow skin follows the brows a little
    brow = np.exp(-(((np.abs(v[:, 0]) - 0.15) / 0.12) ** 2) - ((v[:, 2] - 2.06) / 0.06) ** 2) * (v[:, 1] < -0.1)
    morphs['browsUp'][:, 2] = 0.02 * brow
    morphs['browsDown'][:, 2] = -0.02 * brow
    c = v[f].mean(1)
    # never seen: neck end inside the collar, scalp under the hair
    keep = (c[:, 2] > 1.27) & ~((np.abs(skull(c)) < 0.006) & (polygon(c, HAIR_SIDE, (1, 2)) < -0.07))
    out.append(dict(name='face', material=paint, verts=v, faces=f[keep], weights=head_weights(v), morphs=morphs, ratio=0.48))

    def band(offset, thick, z0, z1, half):
        return lambda P: inter(np.abs(face(P) - offset) - thick,
                               np.maximum(box(P, (0, -0.4, (z0 + z1) / 2), (half, 0.3, (z1 - z0) / 2), 0.012), P[:, 1] + 0.1), 0.012)

    def face_piece(name, material, sdf, lo, hi, cell, ratio=1.0, scale=1.0, **extra):
        v, f = surface(sdf, lo, hi, cell)
        m = zero_morphs(len(v))
        if scale:
            m.update({k: d * scale for k, d in face_fields(v).items()})
        for k, fn in extra.items():
            m[k] = fn(v)
        out.append(dict(name=name, material=material, verts=v, faces=f, weights={'head': np.ones(len(v))}, morphs=m, ratio=ratio))

    face_piece('teeth', 'Teeth', band(-0.040, 0.013, 1.562, 1.64, 0.150), (-0.2, -0.5, 1.53), (0.2, -0.05, 1.67), 0.011, 0.35, 0)
    # the lower row and tongue ride the jaw rigidly
    jaw = lambda dz: {'mouthOpen': lambda v: np.tile([0, 0.018, dz], (len(v), 1)),
                      'frown': lambda v: np.tile([0, 0.0, 0.004], (len(v), 1)),
                      'smile': lambda v: np.tile([0, 0.0, -0.012], (len(v), 1))}
    face_piece('teethLow', 'Teeth', band(-0.045, 0.011, 1.445, 1.494, 0.090), (-0.2, -0.5, 1.43), (0.2, -0.05, 1.54), 0.011, 0.3, 0, **jaw(-0.086))
    face_piece('tongue', 'Tongue', lambda P: ellipsoid(P, (0, -0.225, 1.497), (0.088, 0.115, 0.028)),
               (-0.12, -0.38, 1.44), (0.12, -0.08, 1.55), 0.017, 1, 0, **jaw(-0.080))

    # moustache: tubes laid on the face, two per side (+ centre notch); classic is a thick horseshoe
    upper, under, notch, cell, ratio = MOUSTACHES[LOOK['moustache']]
    bar = on_face(upper)
    bar2 = on_face(under) if under else None

    def moustache(P):
        Q = mirror(P)
        d = union(tube(Q, bar), tube(Q, bar2), 0.016) if bar2 else tube(Q, bar)
        return cut(d, cone(P, (0, -0.7, 1.70), (0, -0.2, 1.70), 0.014), 0.03) if notch else d

    v, f = surface(moustache, (-0.34, -0.60, 1.34), (0.34, -0.10, 1.80), cell)
    fields = face_fields(v)
    fields['mouthOpen'] *= ss(0.13, 0.22, np.abs(v[:, 0]))[:, None] * 0.8
    out.append(dict(name='moustache', material='Moustache', verts=v, faces=f, weights={'head': np.ones(len(v))},
                    morphs={**zero_morphs(len(v)), **fields}, ratio=ratio))

    if LOOK['chops']:  # mutton chops: down the jaw from the sideburn towards the moustache
        chop = [(-0.055, 1.84), (-0.215, 1.82), (-0.300, 1.665), (-0.312, 1.565), (-0.235, 1.505), (-0.105, 1.565)]
        fn = lambda P: inter(inter(np.abs(face(P) - 0.002) - 0.026, polygon(P, chop, (1, 2)), 0.03), 0.13 - np.abs(P[:, 0]), 0.02)
        v, f = surface(fn, (-0.48, -0.42, 1.44), (0.48, 0.0, 1.88), 0.016)
        out.append(dict(name='chops', material='Moustache', verts=v, faces=f, weights={'head': np.ones(len(v))},
                        morphs={**zero_morphs(len(v)), **face_fields(v)}, ratio=0.25))

    b = LOOK['brow']
    brow_line = on_face([(x, z, r * b, lift * b) for x, z, r, lift in
                         ((0.058, 2.048, 0.021, 0.022), (0.115, 2.070, 0.028, 0.024), (0.190, 2.070, 0.026, 0.024), (0.266, 2.022, 0.013, 0.016))])

    def lift(sign):
        def fn(v):
            t = np.clip((np.abs(v[:, 0]) - 0.05) / 0.21, 0, 1)
            m = np.zeros((len(v), 3))
            if sign > 0:
                m[:, 2] = 0.042 + 0.018 * np.sin(t * np.pi)
                m[:, 1] = 0.018
            else:
                m[:, 2] = -0.052 + 0.060 * t
                m[:, 0] = -0.018 * np.sign(v[:, 0])
                m[:, 1] = -0.030
            return m
        return fn

    face_piece('brows', LOOK['brow_material'], lambda P: tube(mirror(P), brow_line), (-0.32, -0.52, 1.99), (0.32, -0.12, 2.13), 0.0125, 0.45, 0,
               browsUp=lift(1), browsDown=lift(-1))


def lid_grid(side, closed, grow, nu=17, nv=7):
    """upper lid as a patch of an ellipsoid around the eye"""
    top, edge = np.radians(100), np.radians(-40 if closed else 44)
    u = np.radians(np.linspace(-86, 86, nu))
    pts = []
    for j in range(nv):
        el = top + (edge - top) * j / (nv - 1)
        sag = np.radians(10 if not closed else -6) * np.cos(u) * (j / (nv - 1))
        e = el + sag
        r = np.array(EYE_R) * grow * (1 + 0.10 * np.sin(np.pi * j / (nv - 1)) * closed)
        pts.append(np.stack([np.sin(u) * r[0], -np.cos(e) * np.cos(u) * r[1] - 0.004, np.sin(e) * np.cos(u) ** 0.35 * r[2]], 1))
    p = np.concatenate(pts)
    p[:, 0] *= side
    return p + EYE * V(side, 1, 1)


EYE_R = (0.094, 0.050, 0.104)


def grid_faces(nu, nv):
    i = np.arange(nu * nv).reshape(nv, nu)
    return np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)


def sweep(points, radius, sides=8, closed=False, ref=None):
    """tube along an explicit polyline"""
    p = np.asarray(points, float)
    n = len(p)
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    if not closed:
        t[0], t[-1] = p[1] - p[0], p[-1] - p[-2]
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    ref = ref if ref is not None else V(0, 1, 0) if np.abs(t[:, 1]).mean() < 0.7 else V(0, 0, 1)
    a = np.cross(t, ref)
    a /= np.linalg.norm(a, axis=1, keepdims=True)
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


def flip_for(side, faces):
    return faces if side > 0 else faces[:, ::-1]


def build_eyes(out):
    for s, m in SIDES:
        c = EYE * V(m, 1, 1)
        eye = lambda P: ellipsoid(P, c, EYE_R)
        v, f = surface(eye, c - 0.13, c + 0.13, 0.019)
        front_only = v[f].mean(1)[:, 1] < c[1] + 0.02
        out.append(dict(name=f'eye{s}', material='EyeWhite', verts=v, faces=f[front_only], weights={'head': np.ones(len(v))}))
        # iris, pupil and glint are domes laid on the eyeball
        def dome(cx, cz, radius, lift, rings=4, n=20):
            pts = [(cx, cz, 1.0)]
            for k in range(1, rings + 1):
                t = k / rings
                pts += [(cx + radius * t * np.cos(a), cz + radius * t * np.sin(a), 1.0) for a in np.arange(n) / n * 2 * np.pi]
            q = np.array(pts)
            depth = np.sqrt(np.clip(1 - (q[:, 0] / EYE_R[0]) ** 2 - (q[:, 1] / EYE_R[2]) ** 2, 0.02, 1))
            v = np.stack([q[:, 0], -EYE_R[1] * depth - lift, q[:, 1]], 1)
            v[-n:, 1] += lift * 0.7
            tri = [(0, 1 + i, 1 + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]
            for k in range(rings - 1):
                o, p = 1 + k * n, 1 + (k + 1) * n
                tri += [(o + i, p + i, p + (i + 1) % n, o + (i + 1) % n) for i in range(n)]
            return v + c, np.array(tri)

        x = -0.012 * m
        for name, mat, args in (('iris', 'Iris', (x, 0, 0.054, 0.0045)), ('pupil', 'Pupil', (x, 0, 0.034, 0.0075)),
                                ('glint', 'EyeWhite', (x + 0.018, 0.022, 0.0125, 0.011, 2, 10))):
            v, f = dome(*args)
            out.append(dict(name=name + s, material=mat, verts=v, faces=f, weights={f'eye_{s}': np.ones(len(v))}, orient=V(0, -1, 0)))

        open_, shut = lid_grid(m, False, 1.10), lid_grid(m, True, 1.14)
        morphs = zero_morphs(len(open_))
        morphs['blink'] = shut - open_
        morphs['smile'][:, 2] = -0.004
        out.append(dict(name='lid' + s, material='Lid', verts=open_, faces=flip_for(m, grid_faces(17, 7)),
                        weights={'head': np.ones(len(open_))}, morphs=morphs))
        lash_r = 0.0105 * np.sin(np.linspace(0.25, np.pi - 0.25, 17))
        a, f = sweep(open_[-17:], lash_r, 6)
        b, _ = sweep(shut[-17:], lash_r, 6)
        morphs = zero_morphs(len(a))
        morphs['blink'] = b - a
        out.append(dict(name='lash' + s, material=LOOK['lash_material'], verts=a, faces=f, weights={'head': np.ones(len(a))}, morphs=morphs))


def glasses_y(x):
    return -0.462 + 1.0 * x**2


# shape: lens outline (x, z), rim radius, temple radius, bridges (z, arch, radius), how far the frame sits off the face
GLASSES = {
    'aviator': ([(0.046, 1.945), (0.110, 1.972), (0.200, 1.976), (0.288, 1.956), (0.314, 1.895), (0.290, 1.818), (0.225, 1.758),
                 (0.150, 1.752), (0.082, 1.796), (0.046, 1.868)], 0.0135, 0.0125, ((1.955, 0.010, 0.0115), (1.888, 0.016, 0.0115)), 0.0),
    # heavy acetate squares
    'square': ([(0.062, 1.975), (0.178, 1.984), (0.292, 1.975), (0.316, 1.950), (0.320, 1.872), (0.312, 1.796), (0.288, 1.770),
                (0.178, 1.762), (0.070, 1.770), (0.046, 1.796), (0.040, 1.872), (0.042, 1.950)], 0.024, 0.021, ((1.930, 0.006, 0.022),), 0.012),
    # big soft-cornered "television" frames
    'tv': ([(0.052, 1.958), (0.115, 1.990), (0.240, 1.990), (0.306, 1.958), (0.324, 1.875), (0.302, 1.790), (0.236, 1.750),
            (0.120, 1.750), (0.058, 1.790), (0.038, 1.875)], 0.019, 0.017, ((1.925, 0.008, 0.018),), 0.008),
    # round wire
    'round': ([(0.178 + 0.136 * np.cos(a), 1.872 + 0.132 * np.sin(a)) for a in np.radians(np.arange(0, 360, 30))], 0.0115, 0.011,
              ((1.915, 0.022, 0.011),), 0.0),
}


def build_glasses(out):
    head_w = lambda v: {'head': np.ones(len(v))}
    loop, rim, temple, bridges, off = GLASSES[LOOK['glasses']]
    depth = lambda x: glasses_y(x) - off if off else glasses_y(x)
    pts = np.array([(x, 0, z, 0) for x, z in loop])
    ring = []
    for i in range(len(pts)):
        a, b, c, d = (pts[(i + k) % len(pts)] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, 4, endpoint=False):
            ring.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    ring = np.array(ring)[:, :3]
    ring[:, 1] = depth(ring[:, 0])
    centre = V(0.178, 0, 1.868)
    for s, m in SIDES:
        F = V(m, 1, 1)
        v, f = sweep(ring * F, rim, 8, closed=True)
        out.append(dict(name='rim' + s, material='Rim', verts=v, faces=f, weights=head_w(v)))
        rows = []
        for k in (1.0, 0.72, 0.42, 0.14):
            p = centre + (ring - centre) * V(k, 0, k)
            p[:, 1] = depth(p[:, 0]) - 0.012 * (1 - k * k)
            rows.append(p * F)
        n = len(ring)
        v = np.concatenate(rows + [[(centre + V(0, depth(centre[0]) - 0.012, 0)) * F]])
        quads = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(3) for i in range(n)]
        quads += [(3 * n + i, 3 * n + (i + 1) % n, 4 * n, 4 * n) for i in range(n)]
        out.append(dict(name='lens' + s, material='Lens', verts=v, faces=flip_for(-m, np.array(quads)), weights=head_w(v), orient=V(0, -1, 0)))
        arm = spline([(0.300, depth(0.300), 1.945, 0), (0.352, -0.300, 1.945, 0), (0.408, -0.160, 1.935, 0), (0.448, 0.0, 1.915, 0), (0.450, 0.09, 1.85, 0)], 4)[:, :3]
        v, f = sweep(arm * F, temple, 7)
        out.append(dict(name='temple' + s, material='Rim', verts=v, faces=f, weights=head_w(v)))
    for z, up, r in bridges:
        x = np.linspace(-0.055, 0.055, 9)
        p = np.stack([x, depth(x) - 0.012 * (1 - (x / 0.055) ** 2) - (0.012 if z < 1.9 else 0), z + up * (1 - (x / 0.055) ** 2)], 1)
        v, f = sweep(p, r, 7)
        out.append(dict(name='bridge', material='Rim', verts=v, faces=f, weights=head_w(v)))


# hair region in profile (y, z)
_HAIR_SIDE = [(-0.30, 2.17), (-0.20, 2.10), (-0.165, 1.98), (-0.160, 1.85), (-0.185, 1.665), (-0.080, 1.645), (-0.065, 1.90), (0.055, 1.935),
             (0.120, 1.86), (0.130, 1.60), (0.17, 1.46), (0.7, 1.44), (0.7, 2.7), (-0.30, 2.7)]
HAIR_SIDE = _HAIR_SIDE


def build_hair(out):
    style, Q = LOOK['hair'], LOOK['quiff']
    rise, fwd, lean_k = Q['rise'], Q['forward'], Q['lean']
    # swept locks: hairline -> forward bulge -> crest -> crown, leaning to his left
    locks = []
    for x, h, lean in ((-0.285, -0.10, 0.02), (-0.185, -0.035, 0.05), (-0.070, 0.015, 0.075), (0.050, 0.045, 0.095), (0.165, 0.040, 0.10), (0.270, -0.02, 0.075)):
        if Q['locks']:
            x, h = Q['locks'][len(locks)]
        lean = lean * lean_k
        y0 = front(face, x, 2.14)
        locks.append([(x * 0.95, y0 + 0.03, 2.180, 0.046), (x + lean * 0.3, -0.425 + 0.55 * x * x * 2 + fwd, 2.275 + h * 0.4 + rise * 0.5, 0.074),
                      (x + lean * 0.8, -0.385 + 0.5 * x * x * 2 + fwd, 2.385 + h + rise, 0.090), (x * 0.95 + lean, -0.215, 2.445 + h + rise, 0.088),
                      (x * 0.85 + lean * 0.9, 0.02, 2.400 + h * 0.6 + rise * 0.6, 0.075), (x * 0.7 + lean * 0.5, 0.22, 2.255, 0.045)])
    curl = [(0.215, -0.36, 2.30, 0.045), (0.330, -0.335, 2.375, 0.050), (0.375, -0.275, 2.455, 0.036), (0.345, -0.23, 2.515, 0.012)]

    def cap(P):  # close crop that hugs the skull: sides, back and sideburns
        d = inter(skull(P) - 0.042, polygon(P, HAIR_SIDE, (1, 2)), 0.035)
        return np.maximum(d, 1.45 - P[:, 2])

    def hair(P):
        d = cap(P)
        locks_d = np.full(len(P), 9.0)
        for l in locks:
            locks_d = union(locks_d, tube(P, l, 6), Q['blend'])
        if Q['curl']:
            locks_d = union(locks_d, tube(P, curl, 6), 0.02)
        # fill under the locks so no scalp shows
        d = union(d, ellipsoid(P, (0.03, -0.08, 2.28 + rise * 0.6), (0.33, 0.28, 0.155)), 0.05)
        d = union(d, locks_d, 0.03)
        # combed grooves at the back and sides
        groove = 0.007 * np.cos(np.arctan2(P[:, 0], P[:, 1]) * 22) * ss(0.03, 0.16, P[:, 1]) * ss(2.36, 2.15, P[:, 2])
        return d + groove

    # collar-length layers: strands fall from the crown past the ears, curtains part in the middle and frame the face
    strands = []
    for deg in (0, 33, -33, 64, -64, 92, -92):  # around the head, 0 = straight back
        pts = []
        for r0, z, r, turn in ((0.20, 2.30, 0.110, 0), (0.385, 2.10, 0.125, 2), (0.445, 1.86, 0.115, 5), (0.440, 1.66, 0.090, 9), (0.468, 1.535, 0.046, 13)):
            a = np.radians(deg + turn * np.sign(deg or 1))
            pts.append((r0 * np.sin(a), 0.03 + r0 * np.cos(a), z, r))
        strands.append(pts)
    for m in (1, -1):
        for back, grow in ((0.0, 1.0), (0.13, 1.08)):
            pts = [(0.035 * m, -0.17 + back, 2.335, 0.085)]
            for x, z, r, y in ((0.190, 2.300, 0.082, None), (0.335, 2.170, 0.076, None), (0.405, 1.950, 0.076, -0.125), (0.428, 1.720, 0.070, -0.125),
                               (0.458, 1.560, 0.040, -0.105)):
                pts.append((x * m * grow, (front(face, x, z) - 0.048 if y is None else y) + back * 1.2, z, r))
            strands.append(pts)

    def shaggy(P):
        d = union(cap(P), ellipsoid(P, (0, 0.105, 2.15), (0.415, 0.40, 0.265)), 0.05)
        for l in strands:
            d = union(d, tube(P, l, 6), 0.026)
        return d

    # round afro: a lumpy ball, clear of the face below the hairline

    def afro(P):
        x, y, z = P.T
        ball = ellipsoid(P, (0, 0.045, 2.11), (0.565, 0.530, 0.505))
        ball += 0.017 * np.sin(33 * x + 1.0) * np.sin(31 * y + 2.0) * np.sin(32 * z) + 0.008 * np.sin(57 * x) * np.sin(61 * y + 1.0) * np.sin(59 * z + 2.0)
        clear = ellipsoid(P, (0, -0.66, 1.84), (0.455, 0.52, 0.37))  # arched hairline, open around the glasses
        return union(cap(P), cut(ball, clear, 0.06), 0.03)

    if style == 'quiff' and Q['rise'] <= 0:
        v, f = surface(hair, (-0.62, -0.66, 1.40), (0.62, 0.60, 2.68), 0.022, 5)
    else:
        v, f = surface(dict(quiff=hair, shaggy=shaggy, afro=afro)[style], (-0.70, -0.68, 1.40), (0.70, 0.70, 2.80), 0.022, 5)
    # the front of the top follows the spring bones
    q = ss(-0.02, -0.30, v[:, 1]) * ss(2.14, 2.26, v[:, 2])
    if style == 'afro':
        q = q * 0.5
    q2 = ss(2.28, 2.46, v[:, 2]) * q
    out.append(dict(name='hair', material='Hair', verts=v, faces=f, ratio=min(0.27, 2900 / len(f)) if style != 'quiff' else 0.27,
                    weights={'head': 1 - q, 'quiff1': q - q2, 'quiff2': q2}))


# -- torso ----------------------------------------------------------------------
#       z     rx     ry     cy
TORSO = [(0.40, 0.400, 0.300, 0.000), (0.50, 0.385, 0.292, 0.000), (0.62, 0.362, 0.282, -0.008), (0.76, 0.332, 0.282, -0.026), (0.90, 0.345, 0.282, -0.024),
         (1.04, 0.368, 0.268, -0.004), (1.16, 0.372, 0.250, 0.002), (1.25, 0.330, 0.222, 0.008), (1.32, 0.235, 0.190, 0.012), (1.38, 0.160, 0.160, 0.015), (1.46, 0.120, 0.130, 0.015)]
_T = spline(np.array(TORSO), 8)


def torso(P, grow=0.0, p=2.35):
    rx, ry, cy = (np.interp(P[:, 2], _T[:, 0], _T[:, i]) for i in (1, 2, 3))
    q = ((np.abs(P[:, 0]) / rx) ** p + (np.abs(P[:, 1] - cy) / ry) ** p) ** (1 / p)
    return (q - 1) * np.minimum(rx, ry) * 0.96 - grow


def torso_weights(P):
    z = P[:, 2]
    chest = ss(0.86, 1.06, z)
    hips = 1 - ss(0.62, 0.86, z)
    return {'hips': hips, 'spine': 1 - hips - chest, 'chest': chest}


def arm_param(P):
    """signed distance along the arm from the shoulder joint, on the |x| side"""
    return (mirror(P) - SHOULDER) @ ARM_DIR


def sleeve(P):
    Q = mirror(P)
    d = cone(Q, SHOULDER - V(0.02, 0, 0), ELBOW, 0.132, 0.112)
    d = union(d, cone(Q, ELBOW, WRIST - ARM_DIR * 0.045, 0.108, 0.112), 0.04)
    end = (Q - (WRIST - ARM_DIR * 0.035)) @ ARM_DIR
    return -union(-d, -end, 0.02)


V_NECK = [(-0.165, 1.50), (0.165, 1.50), (0.140, 1.30), (0.0, 0.80), (-0.140, 1.30)]


def jacket_solid(P):
    body = torso(P)
    hem = 0.455 - P[:, 2] + 0.05 * P[:, 1]
    body = inter(body, hem, 0.035)
    return union(body, sleeve(P), 0.075)


def jacket(P):
    Q = mirror(P)
    d = jacket_solid(P)
    front_ = np.maximum(-torso(P) - 0.045, P[:, 1] + 0.02)
    d = cut(d, np.maximum(polygon(P, V_NECK), front_), 0.014)
    # front edge: closing line and the cutaway below the button
    line = cone(P, (0.012, front(torso, 0, 0.80), 0.80), (0.012, front(torso, 0, 0.70) , 0.66), 0.006)
    d = cut(d, line, 0.016)
    d = cut(d, np.maximum(polygon(P, [(0.012, 0.70), (0.095, 0.38), (-0.075, 0.38)]), np.maximum(-torso(P) - 0.07, P[:, 1] + 0.05)), 0.03)
    collar_hole = np.maximum(np.hypot(P[:, 0], P[:, 1] - 0.015) - 0.165, 1.30 - P[:, 2])
    return cut(d, collar_hole, 0.02)


def arm_split(P):
    """0 on the trunk, 1 on the sleeve"""
    s = arm_param(P)
    d_arm, d_body = sleeve(P), torso(P)
    side = ss(-0.03, 0.045, d_body - np.maximum(d_arm, -0.05))
    return ss(-0.10, 0.09, s) * side


def jacket_weights(P):
    A = arm_split(P)
    s = arm_param(P)
    fore = ss(UPPER - 0.095, UPPER + 0.095, s)
    T = torso_weights(P)
    clav = (1 - A) * ss(0.20, 0.36, np.abs(P[:, 0])) * ss(1.02, 1.22, P[:, 2]) * 0.7
    w = {k: x * (1 - A - clav) for k, x in T.items()}
    for n, m in SIDES:
        on = (P[:, 0] * m > 0)
        w[f'clav_{n}'] = clav * on
        w[f'uarm_{n}'] = A * (1 - fore) * on
        w[f'fore_{n}'] = A * fore * on
    return w


def shell(offset, thick, poly, k=0.012, solid=None):
    base = solid or torso
    return lambda P: inter(np.maximum(np.abs(base(P) - offset) - thick, P[:, 1] - 0.03), polygon(P, poly), k)


def build_suit(out):
    v, f = surface(jacket, (-1.0, -0.42, 0.36), (1.0, 0.42, 1.46), 0.0205)
    out.append(dict(name='jacket', material='Suit', verts=v, faces=f, weights=jacket_weights(v), smooth=5, ratio=0.23))

    chest_piece = lambda name, mat, f_, lo, hi, cell, ratio=1.0, weights=None: (
        lambda vf: out.append(dict(name=name, material=mat, verts=vf[0], faces=vf[1], ratio=ratio,
                                   weights=(weights or torso_weights)(vf[0]))))(surface(f_, lo, hi, cell))

    shirt_poly = [(-0.19, 1.365), (0.19, 1.365), (0.17, 1.30), (0.0, 0.76), (-0.17, 1.30)]
    shirt_box = (-0.26, -0.36, 0.72), (0.26, 0.1, 1.44)
    if LOOK['shirt'] == 'plain':
        chest_piece('shirt', 'Shirt', shell(-0.034, 0.012, shirt_poly), *shirt_box, 0.022, 0.25)
    elif LOOK['shirt'] == 'knit':  # nothing worn over it: thicker, so the jacket lining never shows through when he moves
        chest_piece('shirt', 'Shirt', shell(-0.026, 0.018, shirt_poly), *shirt_box, 0.018, 0.25)
    elif LOOK['shirt'] == 'ruffle':  # pleated dress front with studs down the placket
        def ruffled(P):
            x, z = P[:, 0], P[:, 2]
            pleat = (0.5 + 0.5 * np.cos(2 * np.pi * x / 0.062)) * (0.72 + 0.28 * np.cos(2 * np.pi * (z + 0.3 * np.abs(x)) / 0.05))
            band = np.abs(torso(P) + 0.040 - 0.022 * pleat * ss(0.150, 0.118, np.abs(x))) - 0.012
            return inter(np.maximum(band, P[:, 1] - 0.03), polygon(P, shirt_poly), 0.012)

        chest_piece('shirt', 'Shirt', ruffled, *shirt_box, 0.011, 0.2)
        for z in (1.175, 1.075, 0.975):
            y = front(ruffled, 0, z)
            chest_piece('stud', 'Button', lambda P, c=(0, y - 0.002, z): ellipsoid(P, c, (0.017, 0.012, 0.017)),
                        (-0.04, y - 0.04, z - 0.04), (0.04, y + 0.04, z + 0.04), 0.0085)
    else:  # open to mid-chest: the shirt parts in a narrow V over bare skin
        gap = [(-0.112, 1.42), (0.112, 1.42), (0.0, 1.035)]
        chest_piece('shirt', 'Shirt', lambda P: cut(shell(-0.034, 0.012, shirt_poly)(P), polygon(P, gap), 0.008), *shirt_box, 0.016, 0.3)
        chest_piece('chest', 'Skin', shell(-0.052, 0.012, [(x * 1.25, z + (0.03 if z > 1.2 else -0.04)) for x, z in gap]),
                    (-0.2, -0.36, 0.96), (0.2, 0.1, 1.44), 0.018, 0.4)

    # peaked wide lapels
    for s, m in SIDES:
        poly = [(x * m, z) for x, z in ((0.120, 1.355), (0.205, 1.325), (0.232, 1.215), (0.200, 1.195), (0.292, 1.180), (0.262, 1.045), (0.010, 0.775), (-0.012 * 1, 0.80))]
        if m < 0:
            poly = poly[::-1]
        chest_piece('lapel' + s, 'Lapel', shell(0.013 + (0.004 if m > 0 else 0), 0.013, poly, 0.012),
                    (min(0, 0.34 * m) - 0.03, -0.38, 0.73), (max(0, 0.34 * m) + 0.03, 0.05, 1.40), 0.0090, 0.15, jacket_weights)
        # long pointed shirt collar, worn over the lapels (short: dress wings that leave room for a bow)
        if LOOK['collar'] == 'none':
            continue
        points = ((0.018, 1.345), (0.050, 1.385), (0.160, 1.385), (0.235, 1.165), (0.215, 1.150))
        if LOOK['collar'] == 'short':
            points = ((0.020, 1.335), (0.050, 1.385), (0.160, 1.385), (0.196, 1.262), (0.172, 1.248))
        elif LOOK['stand'] == 'open':  # spread flat, away from the throat
            points = ((0.072, 1.345), (0.085, 1.390), (0.170, 1.390), (0.262, 1.170), (0.238, 1.150))
        wing = [(x * m, z) for x, z in points]
        if m < 0:
            wing = wing[::-1]
        chest_piece('collar' + s, 'Shirt', shell(0.034, 0.012, wing, 0.012),
                    (min(0, 0.27 * m) - 0.03, -0.38, 1.10), (max(0, 0.27 * m) + 0.03, 0.05, 1.46), 0.0085, 0.15)
    # collar stand around the neck
    ring = lambda P: np.hypot(np.hypot(P[:, 0], P[:, 1] - 0.018) - 0.168, (P[:, 2] - 1.352 - 0.08 * (P[:, 1] - 0.02)) * 0.62) - 0.026
    if LOOK['stand'] == 'closed':
        chest_piece('stand', 'Shirt', ring, (-0.25, -0.24, 1.26), (0.25, 0.26, 1.46), 0.018, 0.25, lambda P: {'chest': np.ones(len(P))})
    elif LOOK['stand'] == 'open':  # unbuttoned: the band stops either side of the throat
        chest_piece('stand', 'Shirt', lambda P: cut(ring(P), np.maximum(np.abs(P[:, 0]) - 0.075, P[:, 1] + 0.03), 0.02),
                    (-0.25, -0.24, 1.26), (0.25, 0.26, 1.46), 0.018, 0.25, lambda P: {'chest': np.ones(len(P))})
    else:  # turtleneck: a tall rolled collar, lower under the chin, that gives a little with the neck
        roll = lambda P: np.hypot(np.hypot(P[:, 0], P[:, 1] - 0.018) - 0.166, (P[:, 2] - 1.348 - 0.19 * (P[:, 1] - 0.02)) * 0.37) - 0.031

        def roll_w(P):
            n = 0.5 * ss(1.36, 1.46, P[:, 2])
            return {'chest': 1 - n, 'neck': n}

        chest_piece('stand', 'Shirt', roll, (-0.27, -0.26, 1.22), (0.27, 0.28, 1.50), 0.016, 0.2, roll_w)

    # tie: fat knot and wide blade
    blade = [(-0.036, 1.275), (0.036, 1.275), (0.084, 1.02), (0.088, 0.945), (0.0, 0.850), (-0.088, 0.945), (-0.084, 1.02)]
    knot = [(-0.066, 1.345), (0.066, 1.345), (0.042, 1.240), (-0.042, 1.240)]

    def tie(P):
        # drapes over the lapels towards the tip
        lift = 0.004 + 0.034 * ss(1.26, 1.05, P[:, 2])
        d = inter(np.maximum(np.abs(torso(P) - lift) - 0.013, P[:, 1] - 0.03), polygon(P, blade), 0.016)
        return union(d, shell(0.020, 0.030, knot, 0.03)(P), 0.012)

    def tie_w(P):
        a = ss(1.27, 1.16, P[:, 2])
        b = ss(1.14, 0.98, P[:, 2])
        return {'chest': 1 - a, 'tie1': a - a * b, 'tie2': a * b}

    if LOOK['neck'] == 'tie':
        chest_piece('tie', 'Tie', tie, (-0.14, -0.42, 0.82), (0.14, -0.05, 1.38), 0.0085, 0.18, tie_w)
    elif LOOK['neck'] == 'bow':  # big butterfly bow: two puffed wings pinched by a knot
        y0 = front(torso, 0, 1.30) - 0.062
        wings = [(-0.205, 1.215), (-0.022, 1.282), (0.022, 1.282), (0.205, 1.215), (0.222, 1.300), (0.205, 1.385), (0.022, 1.318), (-0.022, 1.318),
                 (-0.205, 1.385), (-0.222, 1.300)]

        def bow(P):
            ax = np.abs(P[:, 0])
            fold = 0.006 * np.cos((P[:, 2] - 1.30) / (0.03 + 0.25 * ax) * 2.6) * ss(0.03, 0.10, ax)
            slab = np.abs(P[:, 1] - y0 - 0.55 * ax**2) - (0.014 + 0.105 * ax - 0.10 * ax**2) - fold
            d = inter(polygon(P, wings), slab, 0.022)
            return union(d, ellipsoid(P, (0, y0 - 0.012, 1.300), (0.040, 0.040, 0.050)), 0.012)

        chest_piece('tie', 'Tie', bow, (-0.26, y0 - 0.08, 1.18), (0.26, y0 + 0.10, 1.42), 0.0095, 0.3)
    elif LOOK['neck'] == 'cravat':  # ascot: soft folds puffed out between the lapels, pinned
        puff = [(-0.150, 1.345), (0.150, 1.345), (0.132, 1.215), (0.0, 0.985), (-0.132, 1.215)]

        def cravat(P):
            z = P[:, 2]
            ax = np.abs(P[:, 0])
            free = ss(0.0, -0.06, ax - (0.018 + 1.01 * (1.345 - z)))  # it tucks under the collar wings
            fold = 0.007 * np.cos(2 * np.pi * (z + 0.5 * ax) / 0.095)
            lift = 0.002 + (0.042 * ss(0.98, 1.15, z) * ss(1.42, 1.25, z) + fold) * free
            d = inter(np.maximum(np.abs(torso(P) - lift) - 0.016, P[:, 1] - 0.03), polygon(P, puff), 0.02)
            return union(d, shell(0.020, 0.030, knot, 0.03)(P), 0.02)

        chest_piece('tie', 'Tie', cravat, (-0.19, -0.44, 0.95), (0.19, -0.05, 1.40), 0.0095, 0.22)
        y = front(cravat, 0, 1.19)
        chest_piece('pin', 'Button', lambda P: ellipsoid(P, (0, y - 0.002, 1.19), (0.020, 0.014, 0.020)),
                    (-0.04, y - 0.04, 1.15), (0.04, y + 0.04, 1.23), 0.0085)
    elif LOOK['neck'] == 'medallion':  # on a chain, swinging with the tie bones
        skin = lambda x, z: front(torso, abs(x), z) + 0.040
        t = np.linspace(0, 1, 13)
        half = np.stack([0.118 * (1 - t) ** 0.85, t * 0, 1.392 - 0.245 * t**1.15], 1)
        chain = np.concatenate([half, (half * V(-1, 1, 1))[-2::-1]])
        chain[:, 1] = [skin(x, z) - 0.010 for x, _, z in chain]
        swing = lambda v: (lambda a: {'chest': 1 - a, 'tie1': a})(ss(1.27, 1.17, v[:, 2]))
        v, f = sweep(chain, 0.0075, 6, ref=V(0, 1, 0))
        out.append(dict(name='chain', material='Gold', verts=v, faces=f, weights=swing(v)))
        c = V(0, skin(0, 1.115) - 0.016, 1.115)
        disc = lambda P: cut(ellipsoid(P, c, (0.056, 0.017, 0.056)), ellipsoid(P, c - V(0, 0.040, 0), (0.036, 0.030, 0.036)), 0.008)
        v, f = surface(disc, c - 0.08, c + 0.08, 0.0095)
        out.append(dict(name='medallion', material='Gold', verts=v, faces=f, weights=swing(v), ratio=0.5))

    y = front(torso, 0.012, 0.745)
    chest_piece('button', 'Button', lambda P: ellipsoid(P, (0.012, y - 0.008, 0.745), (0.030, 0.016, 0.030)),
                (-0.05, y - 0.06, 0.70), (0.07, y + 0.05, 0.79), 0.012)
    square = [(0.165, 1.085), (0.255, 1.090), (0.262, 1.135), (0.232, 1.120), (0.212, 1.152), (0.192, 1.118), (0.168, 1.138)]
    square = [(x + 0.035, z - 0.10) for x, z in square]
    chest_piece('square', 'PocketSquare', shell(0.006, 0.012, square, 0.008), (0.17, -0.36, 0.95), (0.33, -0.05, 1.08), 0.0105, 0.5, jacket_weights)

    # pocket flaps
    for s, m in SIDES:
        flap = [(x * m, z) for x, z in ((0.165, 0.668), (0.315, 0.655), (0.312, 0.588), (0.170, 0.600))]
        chest_piece('flap' + s, 'Lapel', shell(0.004, 0.012, flap[::m], 0.014),
                    (min(0.13 * m, 0.35 * m), -0.36, 0.56), (max(0.13 * m, 0.35 * m), 0.05, 0.70), 0.0095, 0.3)

    # shirt cuffs
    def cuff(P):
        Q = mirror(P)
        return union(cone(Q, WRIST - ARM_DIR * 0.07, WRIST - ARM_DIR * 0.012, 0.088, 0.090) , cone(Q, WRIST - ARM_DIR * 0.02, WRIST - ARM_DIR * 0.008, 0.088), 0.01)

    v, f = surface(cuff, (-1.05, -0.14, 0.66), (1.05, 0.14, 0.98), 0.014)
    out.append(dict(name='cuffs', material='Shirt', verts=v, faces=f, ratio=0.18,
                    weights={f'fore_{n}': (v[:, 0] * m > 0).astype(float) for n, m in SIDES}))


    # wristwatch, over his left cuff
    c = WRIST - ARM_DIR * 0.030
    band = sweep([c + 0.093 * (np.cos(a) * ARM_UP + np.sin(a) * V(0, 1, 0)) for a in np.arange(20) / 20 * 2 * np.pi], 0.014, 6, closed=True, ref=ARM_DIR)
    out.append(dict(name='watch', material='Rim', verts=band[0], faces=band[1], weights={'fore_L': np.ones(len(band[0]))}))
    d = c + ARM_UP * 0.102
    for name, mat, r, lift in (('watchCase', 'Rim', 0.046, 0.0), ('watchDial', 'Shirt', 0.036, 0.010)):
        fn = lambda P: ellipsoid(np.stack([(P - d) @ ARM_DIR, P[:, 1], (P - d) @ ARM_UP], 1), (0, 0, lift), (r, r, 0.016))
        v, f = surface(fn, d - 0.08, d + 0.08, 0.0125)
        out.append(dict(name=name, material=mat, verts=v, faces=f, weights={'fore_L': np.ones(len(v))}))


def build_legs(out):
    def trousers(P):
        Q = mirror(P)
        d = ellipsoid(P, (0, 0.0, 0.60), (0.325, 0.235, 0.17))
        leg = union(cone(Q, HIP, KNEE, 0.160, 0.128), cone(Q, KNEE, ANKLE - V(0, 0, 0.03), 0.126, LOOK['flare']), 0.06)
        leg = inter(leg, 0.052 - P[:, 2], 0.02)
        leg = cut(leg, np.maximum(np.hypot(Q[:, 0] - 0.165, P[:, 1] - 0.01) - 0.135, P[:, 2] - 0.08), 0.02)
        d = union(d, leg, 0.03)
        # keep a clear gap between the legs
        return cut(d, box(P, (0, 0, 0.18), (0.008, 0.4, 0.21)), 0.03)

    v, f = surface(trousers, (-0.42, -0.30, 0.02), (0.42, 0.30, 0.82), 0.021)
    z = v[:, 2]
    hips = ss(0.44, 0.62, z)
    shin = ss(KNEE[2] + 0.06, KNEE[2] - 0.07, z)
    w = {'hips': hips}
    for n, m in SIDES:
        on = ss(-0.03, 0.03, v[:, 0] * m)
        w[f'thigh_{n}'] = (1 - hips) * (1 - shin) * on
        w[f'shin_{n}'] = (1 - hips) * shin * on
    out.append(dict(name='trousers', material='Trousers', verts=v, faces=f, weights=w, smooth=4, ratio=0.22))

    outline = lambda Q, g: tube(np.stack([Q[:, 0], Q[:, 1], np.zeros(len(Q))], 1),
                                [(0.165, 0.095, 0, 0.088 + g), (0.168, 0.0, 0, 0.086 + g), (0.180, -0.14, 0, 0.108 + g), (0.186, -0.235, 0, 0.106 + g)])

    def shoe(P):
        Q = mirror(P)
        d = ellipsoid(Q, (0.184, -0.185, 0.055), (0.116, 0.160, 0.092))
        d = union(d, ellipsoid(Q, (0.166, 0.03, 0.075), (0.096, 0.135, 0.105)), 0.07)
        d = np.maximum(d, outline(Q, 0.004))
        d = inter(d, 0.038 - P[:, 2], 0.01)
        # toe-cap seam
        seam = np.abs(P[:, 1] + 0.205 + 0.6 * (Q[:, 0] - 0.18) ** 2) - 0.002
        return cut(d, np.maximum(seam, -d - 0.004), 0.008)

    def sole(P):
        Q = mirror(P)
        heel = ss(-0.03, 0.0, P[:, 1])
        d = inter(outline(Q, 0.010), np.maximum(P[:, 2] - 0.046, (0.012 * (1 - heel) + 0.0) - P[:, 2]), 0.012)
        return d

    def foot_w(P):
        toe = ss(-0.07, -0.16, P[:, 1])
        w = {}
        for n, m in SIDES:
            on = (P[:, 0] * m > 0).astype(float)
            w[f'foot_{n}'], w[f'toe_{n}'] = on * (1 - toe), on * toe
        return w

    for name, mat, fn, cell, q in (('shoes', 'Shoes', shoe, 0.021, 0.42), ('soles', 'Sole', sole, 0.013, 0.13)):
        v, f = surface(fn, (-0.35, -0.40, -0.03), (0.35, 0.22, 0.21), cell)
        out.append(dict(name=name, material=mat, verts=v, faces=f, weights=foot_w(v), ratio=q))


def build_hands(out):
    names = list(FINGERS)

    def finger(P, n):
        a, b, c = (hand_point(*p) for p in FINGERS[n])
        r = FINGER_R[n]
        return union(cone(P, a, b, r * 0.98, r), cone(P, b, c, r, r * 0.95), 0.008)

    def hand(P):
        a, b, c = (P - WRIST) @ ARM_DIR, -(P[:, 1] - WRIST[1]), (P - WRIST) @ ARM_UP
        L = np.stack([a, b, c], 1)
        d = ellipsoid(L, (0.075, -0.004, 0.0), (0.095, 0.098, 0.052))
        d = union(d, cone(L, (-0.05, 0, 0), (0.05, 0, 0), 0.058, 0.060), 0.04)
        d = union(d, ellipsoid(L, (0.055, 0.050, -0.020), (0.052, 0.040, 0.036)), 0.03)  # thumb pad
        for n in names:
            d = union(d, finger(P, n), 0.020)
        return d

    c = hand_point(0.09, 0, 0)
    v, f = surface(hand, c - V(0.26, 0.22, 0.26), c + V(0.24, 0.16, 0.24), 0.0155)
    fingers = np.stack([finger(v, n) for n in names], 1)
    who = np.exp(-np.clip(fingers, 0, None) / 0.007)
    who /= who.sum(1, keepdims=True) + 1e-9
    w = {}
    total = np.zeros(len(v))
    for i, n in enumerate(names):
        a, b, _ = (hand_point(*p) for p in FINGERS[n])
        ax = (b - a) / np.linalg.norm(b - a)
        s = (v - a) @ ax
        on = ss(-0.022, 0.020, s) * who[:, i] * ss(0.03, 0.006, fingers[:, i])
        L = np.linalg.norm(b - a)
        second = ss(L - 0.020, L + 0.020, s)
        w[f'{n}1'], w[f'{n}2'] = on * (1 - second), on * second
        total += on
    w['hand'] = np.clip(1 - total, 0, 1)
    for s, m in SIDES:
        out.append(dict(name='hand' + s, material='Skin', verts=v * V(m, 1, 1), faces=flip_for(m, f), weights={f'{k}_{s}': x for k, x in w.items()}, smooth=1, ratio=0.5))


def build_props(out):
    g = hand_point(*GRIP)
    rigid = lambda s, v: {f'prop_{s}': np.ones(len(v))}
    # microphone, his left hand, pointing out of the thumb side (-y in the rest pose)
    at = lambda b: g + V(0, -b, 0)
    piece = lambda name, mat, fn, lo, hi, cell, ratio, s: (
        lambda vf: out.append(dict(name=name, material=mat, verts=vf[0], faces=vf[1], ratio=ratio, weights=rigid(s, vf[0]))))(surface(fn, lo, hi, cell))
    span = V(0.1, 0, 0.1)
    piece('micBody', 'Mic', lambda P: union(cone(P, at(-0.16), at(0.20), 0.025, 0.033), cone(P, at(0.205), at(0.215), 0.050), 0.015),
          at(0.29) - span, at(-0.20) + span, 0.0125, 0.45, 'L')
    piece('micHead', 'MicHead', lambda P: ellipsoid(P, at(0.278), (0.076, 0.084, 0.076)), at(0.38) - span, at(0.15) + span, 0.018, 0.8, 'L')

    # cue cards, his right hand: a fanned stack standing out of the fist
    g = g * V(-1, 1, 1)
    n = ARM_UP * V(-1, 1, 1)  # card normal
    u = ARM_DIR * V(-1, 1, 1)
    for i, (rot, lift) in enumerate(((-0.10, -0.010), (0.0, 0.0), (0.10, 0.010))):
        ca, sa = np.cos(rot), np.sin(rot)
        long_ = V(0, -1, 0) * ca + u * sa
        wide = u * ca - V(0, -1, 0) * sa
        c = g + long_ * 0.110 + wide * 0.02 + n * lift

        def card(P, c=c, long_=long_, wide=wide):
            q = np.stack([(P - c) @ wide, (P - c) @ long_, (P - c) @ n], 1)
            return box(q, (0, 0, 0), (0.105, 0.150, 0.0045), 0.004)

        # exact box is cheaper and crisper than meshing a thin slab
        r = 0.022
        ring = []
        for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for a in np.radians([a0, a0 + 45, a0 + 90]):
                ring.append((cx * (0.105 - r) + r * np.cos(a), cy * (0.150 - r) + r * np.sin(a)))
        ring = np.array(ring)
        k = len(ring)
        top = c + ring[:, :1] * wide + ring[:, 1:] * long_ + n * 0.004
        bot = top - n * 0.008
        v = np.concatenate([top, bot, [top.mean(0)], [bot.mean(0)]])
        faces = [(j, (j + 1) % k, 2 * k, 2 * k) for j in range(k)] + [(k + (j + 1) % k, k + j, 2 * k + 1, 2 * k + 1) for j in range(k)]
        faces += [((j + 1) % k, j, k + j, k + (j + 1) % k) for j in range(k)]
        out.append(dict(name=f'card{i}', material='Cards', verts=v, faces=np.array(faces), weights=rigid('R', v), flat=True, fix_normals=True))
        if i in (0, 2):  # printed question mark on the outer faces
            sign = 1 if i == 2 else -1
            arc = [(-0.034, 0.045), (-0.030, 0.075), (0.0, 0.090), (0.032, 0.074), (0.030, 0.042), (0.004, 0.018), (0.0, -0.012)]
            p2 = spline([(x, y, 0, 0) for x, y in arc], 4)[:, :2]
            base = c + n * sign * 0.0045
            vq, fq = sweep(base + p2[:, :1] * wide * sign + p2[:, 1:] * long_, 0.010, 6)
            vq = vq - ((vq - base) @ n)[:, None] * n * 0.65
            out.append(dict(name='mark', material='Trousers', verts=vq, faces=fq, weights=rigid('R', vq), fix_normals=True))
            dot = base + long_ * -0.048
            vq, fq = surface(lambda P: ellipsoid(P, dot, (0.013, 0.013, 0.013)), dot - 0.03, dot + 0.03, 0.009)
            vq = vq - ((vq - base) @ n)[:, None] * n * 0.65
            out.append(dict(name='dot', material='Trousers', verts=vq, faces=fq, weights=rigid('R', vq)))


def build():
    out = []
    for step in (build_face, build_eyes, build_glasses, build_hair, build_suit, build_legs, build_hands, build_props):
        step(out)
    return out
