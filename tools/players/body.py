"""What every contestant has: head (skin, mouth, ears, neck), eyes and hands. Head and body SHAPES are not modelled here:
they are the warps in shared/players/catalog.json, applied to all parts alike."""
import numpy as np
from kit import NB, front, grid, grid_faces, solid, sweep
from rig import ARM_DIR, ARM_UP, EYE, FINGER_R, FINGERS, SIDES, WRIST, head_w, hand_point, rigid
from sdf import V, box, cone, cut, ellipsoid, inter, mirror, polygon, smoothstep as ss, split, tube, union

HEAD = rigid('head')


def cranium(P):
    """head without nose, ears or neck: what hair is fitted to"""
    d = ellipsoid(P, (0, 0.03, 1.94), (0.395, 0.385, 0.40))
    d = union(d, ellipsoid(P, (0, -0.045, 1.67), (0.345, 0.315, 0.265)), 0.14)
    d = union(d, ellipsoid(mirror(P), (0.205, -0.235, 1.715), (0.135, 0.12, 0.115)), 0.09)
    return union(d, ellipsoid(P, (0, -0.255, 1.475), (0.15, 0.105, 0.085)), 0.09)


def skull(P):
    Q = mirror(P)
    d = cut(cranium(P), ellipsoid(Q, (0.150, -0.46, 1.885), (0.115, 0.10, 0.115)), 0.05)
    d = union(d, cone(P, (0, -0.33, 1.93), (0, -0.415, 1.775), 0.040, 0.062), 0.05)
    d = union(d, ellipsoid(P, (0, -0.440, 1.750), (0.082, 0.086, 0.072)), 0.035)
    return union(d, ellipsoid(Q, (0.066, -0.402, 1.734), (0.042, 0.050, 0.042)), 0.025)


def face(P):
    """skin before the mouth is carved"""
    Q = mirror(P)
    ear = ellipsoid(Q, (0.440, 0.035, 1.795), (0.068, 0.085, 0.118))
    ear = cut(ear, ellipsoid(Q, (0.510, 0.000, 1.805), (0.046, 0.045, 0.072)), 0.03)
    return union(union(skull(P), ear, 0.03), cone(P, (0, 0.03, 1.20), (0, 0.02, 1.56), 0.150, 0.145), 0.07)


MOUTH_TOP, MOUTH_BOTTOM, MOUTH_W = 1.606, 1.500, 0.150


def mouth_shape(P, grow=0.0):
    x = np.clip(np.abs(P[:, 0]) / MOUTH_W, 0, 1.4)
    top = MOUTH_TOP + 0.016 * x**2
    bottom = top - (MOUTH_TOP - MOUTH_BOTTOM) * np.clip(1 - x**2, 0, 1) ** 0.6
    d = np.maximum(P[:, 2] - top, bottom - P[:, 2])
    d = np.where(x > 1, np.hypot(np.abs(P[:, 0]) - MOUTH_W, P[:, 2] - top), d)
    return np.maximum(d - grow, P[:, 1] + 0.16)


def head(P):
    return cut(face(P), mouth_shape(P), 0.022)


def face_fields(P):
    """facial morphs as smooth displacement fields, so skin, beards, masks and lipstick all move together"""
    x, y, z = P.T
    ax, sx = np.abs(x), np.sign(x)
    fwd = ss(0.10, -0.16, y) * ss(1.29, 1.39, z)
    line = 1.578 + 0.020 * np.clip(ax / MOUTH_W, 0, 1.6) ** 2
    soft = 0.004 + 0.085 * ss(0.125, 0.24, ax)
    low = ss(soft, -soft, z - line)
    wide = np.exp(-((ax / 0.30) ** 4))
    corner = np.exp(-(((ax - 0.155) / 0.075) ** 2) - ((z - 1.60) / 0.075) ** 2) * fwd
    lip_low = np.exp(-((ax / 0.13) ** 4) - ((z - 1.505) / 0.045) ** 2) * low * fwd
    lip_up = np.exp(-((ax / 0.16) ** 4) - ((z - 1.62) / 0.045) ** 2) * (1 - low) * fwd
    cheek = np.exp(-(((ax - 0.21) / 0.11) ** 2) - ((z - 1.70) / 0.085) ** 2) * fwd
    o = np.zeros_like(x)
    st = lambda a, b, c: np.stack([a, b, c], 1)
    brow = np.exp(-(((ax - 0.15) / 0.12) ** 2) - ((z - 2.06) / 0.06) ** 2) * (y < -0.1)
    return {
        'mouthOpen': st(-0.012 * sx * corner, 0.018 * low * wide * fwd, -0.105 * low * wide * fwd + 0.010 * lip_up),
        'smile': st(sx * (0.030 * corner + 0.012 * cheek), -0.020 * cheek + 0.012 * corner,
                    0.034 * corner + 0.024 * cheek - 0.014 * lip_low + 0.006 * lip_up),
        'frown': st(-0.016 * sx * corner, o, -0.058 * corner + 0.058 * lip_low - 0.004 * lip_up - 0.012 * cheek),
        'browsUp': st(o, o, 0.02 * brow), 'browsDown': st(o, o, -0.02 * brow),
    }


def head_fields(P):
    """the lining of the mouth also sinks back when the lips stretch, so it never pokes through the cheeks"""
    m = face_fields(P)
    lining = ss(0.012, 0.030, -face(P)) * ss(-0.06, -0.14, P[:, 1])
    for name in ('smile', 'mouthOpen', 'frown'):
        m[name][:, 1] += 0.030 * lining
    return m


def head_piece(ratio=0.42, cell=0.0205):
    dark = lambda P: np.maximum.reduce([face(P) + 0.024, np.abs(P[:, 0]) - 0.146, P[:, 1] + 0.10, 1.44 - P[:, 2], P[:, 2] - 1.66])
    piece = solid('Skin', head, (-0.55, -0.62, 1.20), (0.55, 0.50, 2.42), cell, head_w, ratio, [('Mouth', dark)], head_fields,
                  keep=lambda c: c[:, 2] > 1.24)
    # one half, mirrored: thin folds around the mouth decimate alike on both sides
    A, T, M, half = split(piece['A'], piece['T'], piece['M'], lambda P: P[:, 0], 9)
    used, T = np.unique(T[half], return_inverse=True)
    A, T, M = A[used], T.reshape(-1, 3), M[half]
    A[np.abs(A[:, 0]) < 1e-5, 3] = 0
    B = A.copy()
    B[:, [0, 3, *range(6 + NB, B.shape[1], 3)]] *= -1
    return dict(A=np.concatenate([A, B]), T=np.concatenate([T, T[:, ::-1] + len(A)]), M=np.concatenate([M, M]))


def build_mouth():
    def band(offset, thick, z0, z1, half):
        return lambda P: inter(np.abs(face(P) - offset) - thick,
                               np.maximum(box(P, (0, -0.4, (z0 + z1) / 2), (half, 0.3, (z1 - z0) / 2), 0.012), P[:, 1] + 0.1), 0.012)
    jaw = lambda dz: lambda v: {k: np.tile(d, (len(v), 1)) for k, d in
                                (('mouthOpen', (0, 0.018, dz)), ('frown', (0, 0, 0.004)), ('smile', (0, 0, -0.012)))}
    return [
        solid('Teeth', band(-0.040, 0.013, 1.562, 1.64, 0.150), (-0.2, -0.5, 1.53), (0.2, -0.05, 1.67), 0.011, HEAD, 0.25),
        solid('Teeth', band(-0.045, 0.011, 1.445, 1.494, 0.090), (-0.2, -0.5, 1.43), (0.2, -0.05, 1.54), 0.011, HEAD, 0.16, morph=jaw(-0.086)),
        solid('Tongue', lambda P: ellipsoid(P, (0, -0.225, 1.497), (0.088, 0.115, 0.028)), (-0.12, -0.38, 1.44), (0.12, -0.08, 1.55), 0.019, HEAD, 0.5,
              morph=jaw(-0.080)),
    ]


EYE_R = (0.094, 0.050, 0.104)


def lid_grid(side, closed, grow, nu=17, nv=6):
    """upper lid as a patch of an ellipsoid around the eye"""
    top, edge = np.radians(100), np.radians(-40 if closed else 44)
    u = np.radians(np.linspace(-86, 86, nu))
    pts = []
    for j in range(nv):
        el = top + (edge - top) * j / (nv - 1)
        e = el + np.radians(10 if not closed else -6) * np.cos(u) * (j / (nv - 1))
        r = np.array(EYE_R) * grow * (1 + 0.10 * np.sin(np.pi * j / (nv - 1)) * closed)
        pts.append(np.stack([np.sin(u) * r[0], -np.cos(e) * np.cos(u) * r[1] - 0.004, np.sin(e) * np.cos(u) ** 0.35 * r[2]], 1))
    p = np.concatenate(pts)
    p[:, 0] *= side
    return p + EYE * V(side, 1, 1)


def build_eyes():
    out = []
    for s, m in SIDES:
        c = EYE * V(m, 1, 1)
        out.append(solid('EyeWhite', lambda P: ellipsoid(P, c, EYE_R), c - 0.13, c + 0.13, 0.021, HEAD, 0.8, keep=lambda q: q[:, 1] < c[1] + 0.02))

        def dome(cx, cz, radius, lift, rings=3, n=16):
            pts = [(cx, cz)] + [(cx + radius * k / rings * np.cos(a), cz + radius * k / rings * np.sin(a))
                                for k in range(1, rings + 1) for a in np.arange(n) / n * 2 * np.pi]
            q = np.array(pts)
            depth = np.sqrt(np.clip(1 - (q[:, 0] / EYE_R[0]) ** 2 - (q[:, 1] / EYE_R[2]) ** 2, 0.02, 1))
            v = np.stack([q[:, 0], -EYE_R[1] * depth - lift, q[:, 1]], 1)
            v[-n:, 1] += lift * 0.7
            tri = [(0, 1 + i, 1 + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]
            for k in range(rings - 1):
                a, b = 1 + k * n, 1 + (k + 1) * n
                tri += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
            return v + c, np.array(tri)

        x = -0.012 * m
        for mat, args in (('Iris', (x, 0, 0.056, 0.0045)), ('Pupil', (x, 0, 0.036, 0.0075)), ('EyeWhite', (x + 0.018, 0.022, 0.0135, 0.011, 2, 9))):
            v, f = dome(*args)
            out.append(grid(mat, v, f, rigid(f'eye_{s}'), towards=V(0, -1, 0)))
        open_, shut = lid_grid(m, False, 1.10), lid_grid(m, True, 1.14)
        out.append(grid('Lid', open_, grid_faces(17, 6), HEAD, lambda v: {'blink': shut - open_, 'smile': np.tile([0, 0, -0.004], (len(v), 1))}, flip=m < 0))
        out.append(lash_line(m, 0.0105, 'Lash'))
    return out


def lash_line(m, radius, material, lift=0.0):
    r = radius * np.sin(np.linspace(0.25, np.pi - 0.25, 17))
    a, f = sweep(lid_grid(m, False, 1.10)[-17:] + V(0, -lift, 0), r, 6)
    b, _ = sweep(lid_grid(m, True, 1.14)[-17:] + V(0, -lift, 0), r, 6)
    return grid(material, a, f, HEAD, lambda v: {'blink': b - a})


def build_hands():
    names = list(FINGERS)

    def finger(P, n):
        a, b, c = (hand_point(*p) for p in FINGERS[n])
        r = FINGER_R[n]
        return union(cone(P, a, b, r * 0.98, r), cone(P, b, c, r, r * 0.95), 0.008)

    def hand(P):
        L = np.stack([(P - WRIST) @ ARM_DIR, -(P[:, 1] - WRIST[1]), (P - WRIST) @ ARM_UP], 1)
        d = ellipsoid(L, (0.075, -0.004, 0.0), (0.095, 0.098, 0.052))
        d = union(d, cone(L, (-0.05, 0, 0), (0.05, 0, 0), 0.058, 0.060), 0.04)
        d = union(d, ellipsoid(L, (0.055, 0.050, -0.020), (0.052, 0.040, 0.036)), 0.03)
        for n in names:
            d = union(d, finger(P, n), 0.020)
        return d

    def weights(v, s):
        f = np.stack([finger(v, n) for n in names], 1)
        who = np.exp(-np.clip(f, 0, None) / 0.007)
        who /= who.sum(1, keepdims=True) + 1e-9
        w, total = {}, np.zeros(len(v))
        for i, n in enumerate(names):
            a, b, _ = (hand_point(*p) for p in FINGERS[n])
            L = np.linalg.norm(b - a)
            t = (v - a) @ ((b - a) / L)
            on = ss(-0.022, 0.020, t) * who[:, i] * ss(0.03, 0.006, f[:, i])
            second = ss(L - 0.020, L + 0.020, t)
            w[f'{n}1_{s}'], w[f'{n}2_{s}'] = on * (1 - second), on * second
            total += on
        w[f'hand_{s}'] = np.clip(1 - total, 0, 1)
        return w

    c = hand_point(0.09, 0, 0)
    piece = solid('Hand', hand, c - V(0.26, 0.22, 0.26), c + V(0.24, 0.16, 0.24), 0.0155, lambda v: weights(v, 'L'), 0.34, smooth=1)
    other = dict(piece, A=piece['A'].copy(), T=piece['T'][:, ::-1])
    other['A'][:, [0, 3]] *= -1
    from rig import NAMES
    swap = [NAMES.index(n[:-1] + 'R') if n.endswith('_L') else NAMES.index(n[:-1] + 'L') if n.endswith('_R') else i for i, n in enumerate(NAMES)]
    other['A'][:, 6:6 + len(NAMES)] = other['A'][:, 6:6 + len(NAMES)][:, swap]
    return [piece, other]
