"""Head-worn slots: face (brows, make-up, freckles), facial hair, eyewear and hair/headwear."""
import functools
import numpy as np
from body import EYE_R, HEAD, cranium, face, face_fields, head_piece, lash_line, mouth_shape
from kit import ball, decal, front, grid, rope, solid
from rig import EYE, SIDES, head_w
from sdf import V, box, cone, cut, ellipsoid, inter, mirror, polygon, smoothstep as ss, sphere, spline, split, tidy, tube, union


@functools.lru_cache
def skin():
    return head_piece()


@functools.lru_cache(None)
def fy(x, z):
    return front(face, abs(x), z)


def on_face(points):
    """(x, z, radius, lift) -> tube control points hugging the face"""
    return [(x, fy(x, z) - lift, z, r) for x, z, r, lift in points]


# -- face ---------------------------------------------------------------------------
def brows(line, lo=(-0.33, -0.56, 1.98), hi=(0.33, -0.12, 2.17), ratio=0.4):
    pts = on_face(line)

    def lift(v):
        t = np.clip((np.abs(v[:, 0]) - 0.05) / 0.21, 0, 1)
        up, down = np.zeros((2, len(v), 3))
        up[:, 2], up[:, 1] = 0.042 + 0.018 * np.sin(t * np.pi), 0.018
        down[:, 2], down[:, 0], down[:, 1] = -0.052 + 0.060 * t, -0.018 * np.sign(v[:, 0]), -0.030
        return {'browsUp': up, 'browsDown': down}
    return solid('Hair', lambda P: tube(mirror(P), pts), lo, hi, 0.0125, HEAD, ratio, morph=lift)


BROW = {
    'soft': [(0.066, 2.046, 0.017, 0.018), (0.120, 2.070, 0.023, 0.020), (0.190, 2.070, 0.021, 0.020), (0.258, 2.026, 0.011, 0.014)],
    'thin': [(0.075, 2.060, 0.010, 0.012), (0.130, 2.092, 0.014, 0.013), (0.200, 2.092, 0.013, 0.013), (0.268, 2.045, 0.007, 0.010)],
    'heavy': [(0.045, 2.028, 0.032, 0.028), (0.115, 2.052, 0.040, 0.030), (0.195, 2.058, 0.036, 0.030), (0.275, 2.018, 0.017, 0.018)],
    'worried': [(0.066, 2.078, 0.020, 0.018), (0.120, 2.082, 0.024, 0.020), (0.190, 2.060, 0.021, 0.020), (0.255, 2.012, 0.011, 0.014)],
}


def discs(spots):
    return lambda P: np.minimum.reduce([np.hypot(P[:, 0] - x, P[:, 2] - z) - r for x, z, r in spots] + [np.full(len(P), 9.0)]) + 9 * (P[:, 1] > -0.05)


BLUSH = discs([(-0.225, 1.715, 0.052), (0.225, 1.715, 0.052)])
FRECKLES = discs([(m * x, z, r) for m in (-1, 1) for x, z, r in ((0.150, 1.735, 0.0125), (0.200, 1.752, 0.0135), (0.248, 1.730, 0.012), (0.176, 1.700, 0.012), (0.226, 1.692, 0.0125))])
LIPS = lambda P: np.maximum(mouth_shape(P, 0.030 - 0.012 * np.clip(np.abs(P[:, 0]) / 0.15, 0, 1.2) ** 2), P[:, 1] + 0.1)


def lashes():
    out = []
    for s, m in SIDES:
        out.append(lash_line(m, 0.018, 'Lash', 0.004))
        for a, l in ((0.066, 0.050), (0.084, 0.052), (0.097, 0.046)):  # flicks at the outer corner
            z = EYE[2] + 0.088 * np.sqrt(max(0, 1 - (a / 0.104) ** 2)) - 0.005
            p = np.array([(m * (EYE[0] + a), -0.392 + a * 0.45, z), (m * (EYE[0] + a + l * 0.6), -0.402 + a * 0.45, z + l * 0.35),
                          (m * (EYE[0] + a + l * 0.95), -0.396 + a * 0.45, z + l * 0.95)])
            q = spline(np.hstack([p, [[0.010], [0.008], [0.0025]]]), 3)
            out.append(rope('Lash', q[:, :3], q[:, 3], HEAD, 5, morph=lambda v, m=m: {'blink': np.tile([0, -0.012, -0.118], (len(v), 1))}))
    return out


def wrinkles():
    g = lambda P: np.minimum.reduce([  # crow's feet and smile lines
        cone(mirror(P) * V(1, 0, 1), (0.300, 0, 1.860), (0.335, 0, 1.880), 0.0055, 0.002),
        cone(mirror(P) * V(1, 0, 1), (0.300, 0, 1.835), (0.335, 0, 1.828), 0.0055, 0.002),
        cone(mirror(P) * V(1, 0, 1), (0.150, 0, 1.730), (0.212, 0, 1.640), 0.006, 0.003)]) + 9 * (P[:, 1] > 0)
    return decal(skin(), 'SkinDark', g, 0.003, 0.010)


FACE = {
    'grin': lambda: [brows(BROW['soft'])],
    'lashes': lambda: [brows(BROW['thin'], ratio=0.5), decal(skin(), 'Lip', LIPS, 0.006), decal(skin(), 'Blush', BLUSH, 0.003)] + lashes(),
    'freckles': lambda: [brows(BROW['worried']), decal(skin(), 'Freckle', FRECKLES, 0.003, 0.007), decal(skin(), 'Blush', BLUSH, 0.0015)],
    'grumpy': lambda: [brows(BROW['heavy'])],
    'wise': lambda: [brows(BROW['soft']), wrinkles(), decal(skin(), 'Blush', BLUSH, 0.002)],
    'cool': lambda: [brows(BROW['heavy'])],
}


# -- facial hair ----------------------------------------------------------------------
def whiskers(f, lo, hi, cell, ratio, open_from=0.0):
    def morph(v):
        m = face_fields(v)
        if open_from:  # what hangs off the upper lip hardly follows the jaw
            m['mouthOpen'] = m['mouthOpen'] * ss(open_from, open_from + 0.09, np.abs(v[:, 0]))[:, None] * 0.8
        return {k: m[k] for k in ('mouthOpen', 'smile', 'frown')}
    return solid('Hair', f, lo, hi, cell, head_w, ratio, morph=morph)


def handlebar():
    bar = on_face([(0.000, 1.668, 0.032, 0.018), (0.062, 1.682, 0.052, 0.024), (0.140, 1.672, 0.055, 0.026), (0.215, 1.640, 0.042, 0.026)])
    tip = [(0.215, bar[-1][1], 1.640, 0.042), (0.290, bar[-1][1] + 0.015, 1.632, 0.030), (0.345, bar[-1][1] + 0.035, 1.672, 0.021), (0.352, bar[-1][1] + 0.04, 1.725, 0.013),
           (0.318, bar[-1][1] + 0.03, 1.740, 0.007)]

    def f(P):
        Q = mirror(P)
        return cut(union(tube(Q, bar), tube(Q, tip), 0.012), cone(P, (0, -0.7, 1.72), (0, -0.2, 1.70), 0.016), 0.03)
    return [whiskers(f, (-0.42, -0.62, 1.54), (0.42, -0.12, 1.80), 0.014, 0.4, 0.13)]


def moustache():
    bar = on_face([(0.000, 1.668, 0.030, 0.018), (0.062, 1.676, 0.044, 0.022), (0.130, 1.660, 0.044, 0.020), (0.190, 1.622, 0.026, 0.014)])
    f = lambda P: cut(tube(mirror(P), bar), cone(P, (0, -0.7, 1.70), (0, -0.2, 1.70), 0.012), 0.03)
    return [whiskers(f, (-0.28, -0.60, 1.56), (0.28, -0.12, 1.76), 0.0135, 0.4, 0.13)]


JAWLINE = [(-0.7, 1.30), (0.10, 1.30), (0.115, 1.60), (0.055, 1.90), (-0.055, 1.90), (-0.090, 1.72), (-0.17, 1.665), (-0.30, 1.690), (-0.7, 1.700)]


def beard():
    def f(P):
        Q = mirror(P)
        chin = 0.040 + 0.050 * ss(1.62, 1.42, P[:, 2]) * ss(0.0, -0.25, P[:, 1])
        d = inter(cranium(P) - chin, polygon(P, JAWLINE, (1, 2)), 0.03)
        d = inter(d, 1.352 - P[:, 2], 0.03)
        d += 0.006 * np.cos(np.arctan2(P[:, 0], -P[:, 1] + 0.05) * 26) * ss(-0.02, -0.15, P[:, 1])
        d = union(d, tube(Q, on_face([(0.0, 1.672, 0.026, 0.020), (0.08, 1.678, 0.042, 0.022), (0.17, 1.650, 0.045, 0.022), (0.215, 1.60, 0.045, 0.02)])), 0.02)
        return cut(d, mouth_shape(P, 0.012), 0.02)
    return [whiskers(f, (-0.52, -0.56, 1.30), (0.52, 0.18, 1.96), 0.020, 0.36)]


def goatee():
    tuft = [(0, -0.345, 1.462, 0.045), (0, -0.375, 1.405, 0.052), (0, -0.375, 1.345, 0.032), (0, -0.365, 1.300, 0.008)]
    line = on_face([(0.0, 1.668, 0.020, 0.012), (0.07, 1.672, 0.027, 0.014), (0.15, 1.655, 0.026, 0.014), (0.20, 1.60, 0.022, 0.012), (0.185, 1.52, 0.022, 0.012), (0.11, 1.448, 0.028, 0.012),
                    (0.0, 1.435, 0.030, 0.012)])
    f = lambda P: union(tube(mirror(P), line), tube(P, tuft), 0.03)
    return [whiskers(f, (-0.28, -0.58, 1.26), (0.28, -0.12, 1.74), 0.0135, 0.4)]


def chops():
    """mutton chops: big sideburns"""
    def f(P):
        d = inter(cranium(P) - 0.045, polygon(P, [(0.095, 1.98), (-0.075, 1.98), (-0.10, 1.72), (-0.225, 1.64), (-0.215, 1.50), (-0.05, 1.48), (0.08, 1.62)], (1, 2)), 0.03)
        d = inter(d, 0.17 - np.abs(P[:, 0]), 0.03)
        return d + 0.005 * np.cos(P[:, 2] * 90 + P[:, 1] * 40)
    return [whiskers(f, (-0.52, -0.42, 1.42), (0.52, 0.16, 2.02), 0.019, 0.4)]


FACIAL_HAIR = {'none': list, 'handlebar': handlebar, 'moustache': moustache, 'beard': beard, 'goatee': goatee, 'chops': chops}


# -- eyewear ---------------------------------------------------------------------------
def glasses_y(x):
    return -0.462 + 1.0 * np.asarray(x) ** 2


def closed_spline(loop, n=4):
    p = np.asarray(loop, float)
    out = []
    for i in range(len(p)):
        a, b, c, d = (p[(i + k) % len(p)] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out)


def frames(loop, rim=0.0135, lens=None, bridge=1.930, hinge=(0.300, 1.940), smooth=True, wings=None):
    out = []
    ring2 = closed_spline(loop) if smooth else np.concatenate([np.linspace(loop[i], loop[(i + 1) % len(loop)], 3, endpoint=False) for i in range(len(loop))])
    ring = np.stack([ring2[:, 0], glasses_y(ring2[:, 0]), ring2[:, 1]], 1)
    centre = ring2.mean(0)
    for s, m in SIDES:
        F = V(m, 1, 1)
        out.append(rope('Eyewear', ring * F, rim, HEAD, 7, closed=True))
        if lens:
            rows = [np.stack([centre[0] + (ring2[:, 0] - centre[0]) * k, np.zeros(len(ring2)), centre[1] + (ring2[:, 1] - centre[1]) * k], 1) for k in (1.0, 0.66, 0.33)]
            v = np.concatenate(rows + [[(centre[0], 0, centre[1])]])
            v[:, 1] = glasses_y(v[:, 0]) - 0.004
            n = len(ring)
            q = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(2) for i in range(n)]
            q += [(2 * n + i, 2 * n + (i + 1) % n, 3 * n, 3 * n) for i in range(n)]
            out.append(grid(lens, v * F, np.array(q), HEAD, towards=V(0, -1, 0)))
            shine = np.array([(centre[0] - 0.052, centre[1] + 0.020), (centre[0] - 0.020, centre[1] + 0.052), (centre[0] + 0.002, centre[1] + 0.052), (centre[0] - 0.052, centre[1] - 0.004)])
            v = np.stack([shine[:, 0], glasses_y(shine[:, 0]) - 0.008, shine[:, 1]], 1)
            v[:, 0] = v[:, 0] if m > 0 else -(2 * centre[0] - v[:, 0])
            out.append(grid('White', v, np.array([(0, 1, 2, 3)]), HEAD, towards=V(0, -1, 0)))
        hx, hz = hinge
        arm = spline([(hx, float(glasses_y(hx)), hz, 0), (0.372, -0.280, hz, 0), (0.425, -0.150, hz - 0.01, 0), (0.455, 0.0, hz - 0.03, 0), (0.455, 0.09, hz - 0.09, 0)], 3)[:, :3]
        out.append(rope('Eyewear', arm * F, 0.0125, HEAD, 6))
        if wings:
            out.append(wings(m))
    inner = ring2[:, 0].min()
    x = np.linspace(-inner - 0.004, inner + 0.004, 7)
    t = 1 - (x / x[-1]) ** 2
    out.append(rope('Eyewear', np.stack([x, glasses_y(x) - 0.012 * t, bridge + 0.014 * t], 1), rim * 0.95, HEAD, 7))
    return out


def cateye():
    loop = [(0.050, 1.925), (0.110, 1.956), (0.200, 1.970), (0.300, 2.000), (0.312, 1.915), (0.280, 1.830), (0.215, 1.780), (0.140, 1.780), (0.078, 1.825)]

    def wing(m):
        f = lambda P: tube(P, [(m * 0.285, float(glasses_y(0.285)) - 0.002, 1.975, 0.022), (m * 0.330, float(glasses_y(0.330)), 2.010, 0.018), (m * 0.366, float(glasses_y(0.366)), 2.050, 0.007)])
        return solid('Eyewear', f, (min(m * .24, m * .40), -0.50, 1.93), (max(m * .24, m * .40), -0.28, 2.08), 0.0125, HEAD, 0.6)
    return frames(loop, 0.0165, hinge=(0.312, 1.965), wings=wing)


def star():
    c = np.array([0.172, 1.880])
    loop = [tuple(c + r * np.array([np.sin(a), np.cos(a)])) for a, r in zip(np.arange(10) * np.pi / 5, [0.168, 0.092] * 5)]
    loop = [(max(x, 0.030), z) for x, z in loop]
    return frames(loop, 0.0150, lens='LensPink', bridge=1.905, hinge=(0.322, 1.925), smooth=False)


EYEWEAR = {
    'none': list,
    'cateye': cateye,
    'round': lambda: frames([(0.172 + 0.128 * np.cos(a), 1.880 + 0.128 * np.sin(a)) for a in np.arange(10) * np.pi / 5], 0.0175, bridge=1.900, hinge=(0.296, 1.915)),
    'shades': lambda: frames([(0.040, 1.955), (0.110, 1.972), (0.200, 1.976), (0.298, 1.962), (0.318, 1.900), (0.292, 1.815), (0.225, 1.762), (0.150, 1.760), (0.085, 1.800), (0.050, 1.870)], 0.0150,
                             lens='LensDark', bridge=1.945),
    'star': star,
}


# -- hair / headwear -------------------------------------------------------------------
# region that hair may cover, in profile (y, z); low = how far down the back it goes
def cap_side(fringe=2.17, low=1.46, burn=1.70):
    return [(-0.32, fringe), (-0.21, fringe - 0.05), (-0.165, 1.99), (-0.155, 1.86), (-0.165, burn), (-0.080, burn - 0.02), (-0.065, 1.90), (0.055, 1.935),
            (0.120, 1.86), (0.130, 1.62), (0.17, low), (0.7, low - 0.02), (0.7, 2.9), (-0.32, 2.9)]


def cap(P, thick=0.042, **kw):
    return np.maximum(inter(cranium(P) - thick, polygon(P, cap_side(**kw), (1, 2)), 0.035), kw.get('low', 1.46) - 0.01 - P[:, 2])


def hair_w(top=(2.30, 2.62, 0.0), low=(1.80, 1.50, 0.0)):
    """rigid to the head, handing over to the springy bones towards the ends"""
    def w(P):
        a = ss(top[0], top[1], P[:, 2]) * top[2]
        b = ss(low[0], low[1], P[:, 2]) * low[2]
        return {'head': 1 - a - b, 'hairTop': a, 'hairLow': b}
    return w


def hair(f, lo, hi, cell=0.024, ratio=0.27, weights=HEAD, material='Hair', relax=5, **kw):
    return solid(material, f, lo, hi, cell, weights, ratio, relax=relax, **kw)


def curls(P, k, amp):
    return amp * (np.sin(P[:, 0] * k + 1.3) * np.sin(P[:, 1] * k + 0.4) * np.sin(P[:, 2] * k) * 1.8)


def afro():
    def f(P):
        d = ellipsoid(P, (0, 0.10, 2.10), (0.63, 0.56, 0.56))
        d = cut(d, ellipsoid(P, (0, -0.62, 1.74), (0.355, 0.52, 0.47)), 0.07)
        d = inter(d, 1.56 - P[:, 2] - 0.35 * np.clip(P[:, 1], 0, 1) + 0.10, 0.10)
        return d + curls(P, 27, 0.020)
    return [hair(f, (-0.72, -0.60, 1.40), (0.72, 0.74, 2.74), 0.027, 0.34, hair_w((2.0, 2.6, 0.75)), relax=4)]


def shag():
    """seventies rocker: feathered crown, long at the back and sides"""
    locks = []
    for a in np.radians(np.linspace(62, 298, 13)):  # around the back, 0 = front
        s, c = np.sin(a), -np.cos(a)
        sway = 0.03 * np.sin(a * 5)
        locks.append([(s * 0.30, 0.03 + c * 0.28, 2.18, 0.075), (s * 0.435, 0.04 + c * 0.41, 1.95, 0.085), (s * 0.455 + sway, 0.05 + c * 0.42, 1.68, 0.080),
                      (s * 0.445 - sway, 0.07 + c * 0.40, 1.46, 0.062), (s * 0.50 + sway, 0.10 + c * 0.44, 1.30, 0.018)])
    for x, tip, dz in ((-0.26, -0.33, 0.0), (-0.14, -0.20, 0.02), (-0.02, -0.03, 0.03), (0.10, 0.17, 0.02), (0.22, 0.30, 0.0), (0.27, 0.37, -0.03), (-0.27, -0.38, -0.03)):  # fringe
        locks.append([(x * 0.6, -0.10, 2.36 + dz, 0.080), (x, -0.31 + 0.6 * x * x, 2.27, 0.082), (tip, -0.385 + 0.9 * tip * tip, 2.11, 0.026)])

    def f(P):
        d = ellipsoid(P, (0, 0.04, 2.05), (0.43, 0.42, 0.385))
        d = cut(d, ellipsoid(P, (0, -0.62, 1.80), (0.34, 0.48, 0.42)), 0.05)
        d = np.maximum(d, 1.62 - P[:, 2])
        for l in locks:
            d = union(d, tube(P, l, 5), 0.030)
        return d
    return [hair(f, (-0.66, -0.56, 1.24), (0.66, 0.66, 2.52), 0.024, 0.30, hair_w(low=(1.85, 1.45, 0.8)))]


def bun():
    """granny: set waves, side rolls and a proud bun with a pin"""
    def f(P):
        Q = mirror(P)
        d = cap(P, 0.050, fringe=2.20, low=1.52, burn=1.86)
        a = np.arctan2(P[:, 0], -P[:, 1])
        d = d + 0.012 * np.cos(P[:, 2] * 42 + np.cos(a * 3) * 1.2) * ss(1.5, 1.7, P[:, 2])
        for x, y, z, r in ((0.10, -0.315, 2.245, 0.085), (0.235, -0.245, 2.200, 0.085), (0.345, -0.130, 2.100, 0.080), (0.395, -0.020, 1.980, 0.066)):
            d = union(d, sphere(Q, (x, y, z), r), 0.03)
        b = ellipsoid(P, (0, 0.08, 2.46), (0.215, 0.205, 0.165))
        twist = np.arctan2(P[:, 0], P[:, 1] - 0.08) + (P[:, 2] - 2.4) * 9
        return union(d, b + 0.010 * np.cos(twist * 4), 0.02)
    w = hair_w((2.32, 2.50, 0.6))
    return [hair(f, (-0.56, -0.48, 1.44), (0.56, 0.56, 2.68), 0.023, 0.28, w),
            rope('Accessory', [(-0.30, 0.02, 2.56), (0.30, 0.10, 2.38)], 0.014, w, 6),
            ball('Accessory', (-0.31, 0.02, 2.565), 0.035, w), ball('Accessory', (0.31, 0.10, 2.375), 0.035, w)]


def side_part():
    """neatly combed, with one antenna that refuses"""
    sweep_ = []
    for i, (z0, y0) in enumerate(((2.10, -0.20), (2.17, -0.27), (2.235, -0.285), (2.29, -0.25))):
        sweep_.append([(0.20, y0 + 0.02, z0 + 0.10, 0.050), (0.02, y0 - 0.085, z0 + 0.075, 0.066), (-0.18, y0 - 0.035, z0 + 0.030, 0.066), (-0.335, y0 + 0.10, z0 - 0.075, 0.046)])
    lick = [(0.03, 0.16, 2.32, 0.035), (0.05, 0.20, 2.45, 0.030), (0.02, 0.17, 2.54, 0.020), (-0.05, 0.13, 2.57, 0.006)]

    def f(P):
        d = cap(P, 0.048, fringe=2.18, low=1.50, burn=1.78)
        for l in sweep_:
            d = union(d, tube(P, l, 5), 0.022)
        part = cone(P, (0.215, -0.34, 2.24), (0.185, 0.15, 2.40), 0.010)
        return union(cut(d, part, 0.03), tube(P, lick, 6), 0.03)
    return [hair(f, (-0.54, -0.50, 1.42), (0.54, 0.54, 2.62), 0.0225, 0.28, hair_w((2.36, 2.52, 0.9)))]


def mane(P, sides=1.33, back=1.06, wave=1.5, locks=11):
    """long hair with a middle parting: a cap, plus a sheet around everything but the face"""
    y = (P[:, 1] - 0.045) / 0.95
    r, z = np.hypot(P[:, 0], y), P[:, 2]
    a = np.arctan2(np.abs(P[:, 0]), -y)  # 0 = front, pi = back
    flow = np.cos(a * 2 * locks + wave * np.sin(z * 11))
    out = 0.445 + 0.045 * ss(1.95, 1.45, z) + 0.012 * wave * np.sin(z * 15 + a * 2) * ss(2.0, 1.7, z)
    end = sides + (back - sides) * ss(1.7, 2.5, a) + 0.035 * flow
    sheet = inter(np.abs(r - out + 0.06) - 0.06, np.maximum(end - z, z - 2.06), 0.05)
    sheet = inter(sheet, (0.98 - a) * 0.40, 0.04)
    top = np.maximum(ellipsoid(P, (0, 0.045, 2.03), (0.450, 0.430, 0.405)), 1.93 - z)
    d = cut(union(top, sheet, 0.06), ellipsoid(P, (0, -0.63, 1.83), (0.325, 0.47, 0.41)), 0.045)
    d = cut(d, cone(P, (0, -0.44, 2.39), (0, 0.15, 2.47), 0.010), 0.045)
    return d + 0.009 * flow * ss(2.42, 2.25, z) * ss(0.7, 1.15, a)


def long_waves():
    return [hair(lambda P: mane(P, 1.30, 1.10, 1.8, 9), (-0.62, -0.50, 0.98), (0.62, 0.62, 2.50), 0.0245, 0.27, hair_w(low=(1.80, 1.35, 0.8)))]


def flower_crown():
    """long hair, two braids and a crown of daisies"""
    w = hair_w(low=(1.75, 1.25, 0.6))
    out = [hair(lambda P: mane(P, 1.42, 1.02, 0.5, 11), (-0.62, -0.50, 0.90), (0.62, 0.62, 2.50), 0.0245, 0.25, hair_w(low=(1.75, 1.25, 0.85)))]
    path = spline(np.array([(0.395, -0.20, 1.68, 0.062), (0.375, -0.315, 1.46, 0.066), (0.315, -0.395, 1.24, 0.062), (0.275, -0.415, 1.05, 0.054), (0.265, -0.41, 0.93, 0.040)]), 6)
    for _, m in SIDES:
        F = V(m, 1, 1)
        for i, p in enumerate(path[:-1:2]):  # plaited look: overlapping beads leaning left and right
            lean = 0.020 * (1 if i % 2 else -1)
            out.append(ball('Hair', (p[:3] + V(lean, 0, 0)) * F, (p[3], p[3] * 0.85, p[3] * 0.95), w, 9, 6))
        q = path[-1]
        out.append(ball('Accessory', q[:3] * F, (0.036, 0.036, 0.022), w, 9, 5))
        out.append(rope('Hair', [q[:3] * F, (q[:3] - V(0, 0, 0.05)) * F, (q[:3] - V(-0.01, 0, 0.12)) * F], (0.026, 0.040, 0.006), w, 8))
    ring = []
    for a in np.arange(24) / 24 * 2 * np.pi:
        d = V(np.sin(a), -np.cos(a), 0)
        ring.append(V(0, 0.035, 2.195 + 0.035 * np.cos(a)) + d * V(0.440, 0.420, 1))
    out.append(rope('Leaf', ring, 0.026, HEAD, 6, closed=True, ref=V(0, 0, 1)))
    for i, a in enumerate(np.radians([-72, -36, 0, 36, 72, 125, 180, 235])):
        d = V(np.sin(a), -np.cos(a), 0.10)
        c = V(0, 0.035, 2.200 + 0.035 * np.cos(a)) + d * V(0.462, 0.440, 1)
        d /= np.linalg.norm(d)
        u = np.cross(V(0, 0, 1), d)
        u /= np.linalg.norm(u)
        w_ = np.cross(d, u)
        size = 0.074 if i % 2 else 0.088
        for b in np.arange(5) / 5 * 2 * np.pi:
            p = c + (np.cos(b) * u + np.sin(b) * w_) * size * 0.62 + d * 0.012
            out.append(ball('Accessory' if i % 2 == 0 else 'White', p, np.abs(u) * size * 0.46 + np.abs(w_) * size * 0.46 + np.abs(d) * 0.016 + 0.004, HEAD, 7, 4))
        out.append(ball('Gold', c + d * 0.022, size * 0.34, HEAD, 8, 5))
    return out


def mohawk():
    spikes = []
    for i, a in enumerate(np.radians(np.linspace(-46, 118, 8))):
        d = V(0, np.sin(a), np.cos(a))
        base = V(0, 0.03, 1.94) + d * V(0, 0.34, 0.36)
        h = (0.38, 0.50, 0.58, 0.60, 0.56, 0.48, 0.40, 0.30)[i]
        spikes.append((base, base + d * h * 0.55, base + d * h + V(0, 0.035, 0)))

    def f(P):
        d = np.full(len(P), 9.0)
        for a, b, c in spikes:
            d = union(d, union(cone(P * V(1.25, 1, 1), a, b, 0.092, 0.070), cone(P * V(1.25, 1, 1), b, c, 0.070, 0.006), 0.03), 0.018)
        return d * 0.85
    shaved = decal(skin(), 'Stubble', lambda P: np.maximum(polygon(P, cap_side(2.20, 1.56, 1.80), (1, 2)), np.abs(face(P)) - 0.03), 0.006, 0.02)
    return [shaved, hair(f, (-0.22, -0.60, 1.62), (0.22, 0.98, 2.96), 0.0215, 0.36, hair_w((2.28, 2.75, 0.9)))]


def pigtails():
    puff = V(0.50, 0.08, 2.20)

    def f(P):
        Q = mirror(P)
        d = cap(P, 0.046, fringe=2.14, low=1.54, burn=1.80)
        for x in (-0.24, -0.12, 0.0, 0.12, 0.24):
            d = union(d, tube(P, [(x * 0.8, -0.24, 2.32, 0.05), (x, -0.375 + 0.75 * x * x, 2.20, 0.060), (x * 1.05, -0.392 + 0.85 * x * x, 2.10, 0.034)], 5), 0.016)
        d = cut(d, cone(P, (0, 0.06, 2.42), (0, 0.50, 1.80), 0.008), 0.03)
        tail = tube(Q, [(0.40, 0.08, 2.16, 0.06), (0.55, 0.07, 2.27, 0.125), (0.655, 0.05, 2.18, 0.130), (0.700, 0.02, 2.02, 0.095), (0.665, 0.0, 1.90, 0.02)], 6)
        return union(d, tail + 0.010 * np.cos(np.arctan2(P[:, 1] - 0.05, Q[:, 2] - 2.15) * 9), 0.02)
    w = lambda P: (lambda s: {'head': 1 - s, 'hairLow': s})(ss(0.46, 0.68, np.abs(P[:, 0])) * 0.7)
    out = [hair(f, (-0.84, -0.50, 1.46), (0.84, 0.54, 2.50), 0.0235, 0.28, w)]
    for _, m in SIDES:
        d = V(m * 0.80, 0, 0.60)
        u, k = V(0, 1, 0), V(-m * 0.60, 0, 0.80)
        c = V(m * 0.452, 0.08, 2.205)
        out.append(rope('Accessory', [c + (np.cos(a) * u + np.sin(a) * k) * 0.088 for a in np.arange(14) / 14 * 2 * np.pi], 0.030, HEAD, 7, closed=True, ref=d))
    return out


def bob():
    """glossy bob with a straight fringe"""
    def f(P):
        flare = 0.05 * ss(1.85, 1.52, P[:, 2])
        d = ellipsoid(P, (0, 0.04, 2.00), (0.455, 0.435, 0.43))
        skirt = np.maximum(np.maximum(np.hypot(P[:, 0] / 1.05, P[:, 1] - 0.035) - 0.415 - flare, P[:, 2] - 2.0), 1.50 - P[:, 2])
        d = union(d, skirt, 0.05)
        d = cut(d, np.maximum(np.maximum(np.abs(P[:, 0]) - 0.285, P[:, 1] + 0.10), P[:, 2] - 2.095), 0.03)
        inner = np.maximum(np.hypot(P[:, 0], P[:, 1] - 0.03) - 0.36, P[:, 2] - 1.72)
        return cut(d, inner, 0.02) + 0.004 * np.cos(np.arctan2(P[:, 0], -P[:, 1]) * 30)
    return [hair(f, (-0.60, -0.54, 1.44), (0.60, 0.60, 2.50), 0.023, 0.26, hair_w(low=(1.75, 1.5, 0.45)))]


def headband(z=2.115, tilt=-0.05, grow=0.018, h=0.045, material='Accessory', thick=0.022):
    g = lambda P: -union(-(np.abs(cranium(P) - grow) - thick), -(np.abs(P[:, 2] - z - tilt * P[:, 1]) - h), 0.02)
    return solid(material, g, (-0.50, -0.48, z - 0.12), (0.50, 0.50, z + 0.12), 0.0135, HEAD, 0.16)


def sweatband():
    """bald on top, tufts at the sides, towelling band"""
    def f(P):
        d = inter(cranium(P) - 0.050, polygon(P, [(-0.10, 2.02), (-0.105, 1.80), (-0.06, 1.79), (-0.05, 1.92), (0.06, 1.95), (0.125, 1.86), (0.13, 1.62), (0.17, 1.50), (0.7, 1.50), (0.7, 2.06)], (1, 2)), 0.04)
        return d + curls(P, 44, 0.010)
    return [hair(f, (-0.52, -0.22, 1.46), (0.52, 0.56, 2.14), 0.021, 0.36), headband(2.135, -0.04)]


def brim_hat():
    """cowboy hat over short sides"""
    def top(P):
        x, y = P[:, 0], P[:, 1] - 0.02
        z = P[:, 2]
        r = np.hypot(x / 0.76, y / 0.64)
        curl = 2.180 + 0.46 * np.clip(np.abs(x) - 0.30, 0, 1) ** 1.35 - 0.16 * y * y
        brim = -union(-(np.abs(z - curl) - 0.020), -(r - 1) * 0.6, 0.02) * 0.80
        c = np.maximum(np.hypot(x / 1.0, y / 0.94) - (0.418 - 0.12 * np.clip(z - 2.18, 0, 1)), z - 2.66 + 0.05 * np.cos(y * 6))
        c = inter(c, z - 2.665, 0.09)
        c = cut(c, ellipsoid(P, (0, 0.02, 2.735), (0.085, 0.34, 0.135)), 0.06)
        c = cut(c, ellipsoid(mirror(P), (0.27, -0.36, 2.60), (0.09, 0.12, 0.13)), 0.07)
        return union(brim, np.maximum(c, 2.15 - z), 0.045)
    band = lambda P: np.maximum(np.maximum(2.225 - P[:, 2], P[:, 2] - 2.300), np.hypot(P[:, 0], P[:, 1]) - 0.47)
    out = [solid('Hat', top, (-0.82, -0.70, 2.08), (0.82, 0.74, 2.74), 0.0205, HEAD, 0.36, [('HatBand', band)]),
           hair(lambda P: np.maximum(cap(P, 0.046, low=1.54, burn=1.74), P[:, 2] - 2.21), (-0.50, -0.42, 1.48), (0.50, 0.52, 2.26), 0.0235, 0.26)]
    out.append(ball('Gold', (0, -0.412, 2.262), (0.045, 0.016, 0.045), HEAD, 10, 6))
    return out


def chef_hat():
    puffs = [(V(np.sin(a) * 0.26, 0.03 - np.cos(a) * 0.25, 2.62 + 0.03 * np.sin(a * 3)), 0.215) for a in np.arange(7) / 7 * 2 * np.pi]

    def f(P):
        q = P[:, 2]
        base = -union(-(np.hypot(P[:, 0], (P[:, 1] - 0.03) / 0.97) - 0.420 - 0.02 * ss(2.1, 2.4, q)), -np.maximum(2.10 - q, q - 2.46), 0.02)
        d = ellipsoid(P, (0, 0.03, 2.66), (0.38, 0.37, 0.25))
        for c, r in puffs:
            d = union(d, sphere(P, c, r), 0.05)
        return union(base, d, 0.05)
    pleat = lambda P: np.maximum(np.abs(P[:, 2] - 2.135) - 0.022, 0.40 - np.hypot(P[:, 0], P[:, 1] - 0.03))
    return [solid('Hat', f, (-0.60, -0.56, 2.04), (0.60, 0.62, 2.98), 0.0255, hair_w((2.42, 2.75, 0.7)), 0.30, [('HatBand', pleat)]),
            hair(lambda P: np.maximum(cap(P, 0.044, low=1.54, burn=1.72), P[:, 2] - 2.16), (-0.50, -0.42, 1.48), (0.50, 0.52, 2.20), 0.0235, 0.26)]


def star_shape(cx, cz, r, inner=0.45, n=5, turn=0.0):
    pts = [(cx + (r if i % 2 == 0 else r * inner) * np.sin(a + turn), cz + (r if i % 2 == 0 else r * inner) * np.cos(a + turn)) for i, a in enumerate(np.arange(2 * n) * np.pi / n)]
    return lambda P: polygon(P, pts)


def wrestling_mask():
    """laced mask that emotes with the face: a lifted copy of the skin with holes"""
    hole = lambda P, grow=0.0: np.minimum(np.minimum(
        ellipsoid(mirror(P) * V(1, 0, 1) , (0.158, 0, 1.885), (0.128 + grow, 9, 0.128 + grow)),
        ellipsoid(P * V(1, 0, 1), (0, 0, 1.560), (0.205 + grow, 9, 0.120 + grow))),
        ellipsoid(P * V(1, 0, 1), (0, 0, 1.750), (0.088 + grow, 9, 0.095 + grow))) + 9 * (P[:, 1] > -0.05)
    cover = lambda P: np.maximum(-hole(P), 1.405 - P[:, 2])
    base = decal(skin(), 'Hat', cover, 0.019, 0.02)
    flame = lambda P: np.maximum(np.minimum(  # eye flames and a crest over the forehead
        polygon(mirror(P), [(0.02, 1.98), (0.10, 2.075), (0.30, 2.23), (0.27, 2.08), (0.44, 2.10), (0.35, 1.97), (0.46, 1.92), (0.30, 1.75), (0.13, 1.74), (0.05, 1.80)]),
        polygon(mirror(P), [(0.0, 2.05), (0.055, 2.20), (0.035, 2.42), (0.0, 2.42)])), -hole(P)) + 9 * (P[:, 1] > 0.02)
    A, T, M, inside = split(base['A'], base['T'], base['M'], flame, 0.018)
    M = np.where(inside, 'HatBand', M)
    trim = lambda P: np.maximum(hole(P, 0.020), -hole(P))
    A, T, M, inside = split(A, T, M, trim, 0.014)
    M = np.where(inside, 'White', M)
    A, T, M = tidy(A, T, M, 0.030, 0.06, 0.0025)  # it hugs the skin: keep it fine
    out = [dict(A=A, T=T, M=M)]
    for i in range(6):  # laces down the back
        z = 2.26 - i * 0.125
        for m in (-1, 1):
            pts = []
            for t in np.linspace(0, 1, 5):
                x, zz = m * (0.07 - 0.14 * t), z - 0.105 * t
                ys = np.linspace(0.60, 0.0, 400)
                y = ys[np.argmax(face(np.stack([np.full(400, x), ys, np.full(400, zz)], 1)) < 0)]
                pts.append((x, y + 0.024, zz))
            out.append(rope('White', pts, 0.010, HEAD, 5))
    return out


def space_helmet():
    c = V(0, 0.05, 1.93)

    def shell(P):
        d = np.abs(ellipsoid(P, c, (0.575, 0.565, 0.575))) - 0.030
        window = ellipsoid(P, (0, -0.52, 1.89), (0.445, 0.46, 0.375))
        d = cut(d, window, 0.02)
        return inter(d, 1.47 - P[:, 2], 0.02)
    stripe = lambda P: np.maximum(np.abs(P[:, 0]) - 0.070, 2.10 - P[:, 2])
    out = [solid('Hat', shell, (-0.64, -0.58, 1.42), (0.64, 0.68, 2.56), 0.0255, HEAD, 0.24, [('HatBand', stripe)])]
    ring = []
    for a in np.arange(36) / 36 * 2 * np.pi:  # padded window rim, on the shell
        x, z = 0.425 * np.cos(a), 1.89 + 0.352 * np.sin(a)
        q = 1 - (x / 0.585) ** 2 - ((z - c[2]) / 0.585) ** 2
        ring.append((x, c[1] - 0.575 * np.sqrt(max(q, 0.02)), z))
    out.append(rope('HatBand', ring, 0.036, HEAD, 8, closed=True))
    out.append(solid('HatBand', lambda P: ellipsoid(mirror(P), (0.585, 0.08, 1.90), (0.060, 0.135, 0.135)), (-0.68, -0.10, 1.72), (0.68, 0.26, 2.08), 0.026, HEAD, 0.6))
    w = hair_w((2.40, 2.75, 0.9))
    out.append(rope('Metal', [(0.24, 0.10, 2.42), (0.29, 0.11, 2.60), (0.33, 0.12, 2.76)], (0.020, 0.013, 0.010), w, 7))
    out.append(ball('Accessory', (0.335, 0.12, 2.80), 0.062, w))
    out.append(hair(lambda P: cap(P, 0.036, fringe=2.16, low=1.56, burn=1.74), (-0.50, -0.42, 1.48), (0.50, 0.52, 2.40), 0.026, 0.22, keep=lambda q: q[:, 1] < 0.15))
    return out


HAIR = {
    'bald': list, 'afro': afro, 'shag': shag, 'bun': bun, 'side-part': side_part, 'long-waves': long_waves, 'flower-crown': flower_crown, 'mohawk': mohawk,
    'pigtails': pigtails, 'bob': bob, 'sweatband': sweatband, 'cowboy-hat': brim_hat, 'chef-hat': chef_hat, 'wrestling-mask': wrestling_mask, 'space-helmet': space_helmet,
}
