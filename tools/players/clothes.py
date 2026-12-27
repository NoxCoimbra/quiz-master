"""Body-worn slots: tops, bottoms, shoes and accessories.

Layering rule, as growth over the bare trunk (rig.torso): skin -0.034..0, bottoms <= 0.028, tucked tops <= 0.018,
loose tops >= 0.045, accessories >= 0.06. Keep to it and any combination stacks without poking through.
"""
import numpy as np
from faces import star_shape
from kit import ball, front, grid, rope, solid
from rig import (ANKLE, ARM_DIR, ARM_UP, ELBOW, FORE, HIP, KNEE, SHOULDER, SIDES, UPPER, WRIST, along_arm, foot_w, garment_w, leg_w,
                 off_arm, rigid, torso, trunk_w)
from sdf import V, box, cone, cut, ellipsoid, inter, mirror, polygon, segment, smoothstep as ss, spline, tube, union

ARM = UPPER + FORE
CHEST = rigid('chest')
BOX = ((-1.0, -0.46, 0.40), (1.0, 0.46, 1.46))


# -- building blocks ----------------------------------------------------------------------
def sleeve(P, r=(0.128, 0.108, 0.104), end=ARM - 0.035):
    """radius at shoulder, elbow and wrist"""
    Q = mirror(P)
    d = union(cone(Q, SHOULDER - V(0.02, 0, 0), ELBOW, r[0], r[1]), cone(Q, ELBOW, WRIST, r[1], r[2]), 0.04)
    return inter(d, along_arm(P) - end, 0.02)


def arm(P):
    """bare arm: a bit of deltoid, forearm and wrist"""
    Q = mirror(P)
    d = cone(Q, SHOULDER - V(0.02, 0, 0), ELBOW, 0.108, 0.080)
    d = union(d, cone(Q, ELBOW, WRIST, 0.084, 0.062), 0.04)
    d = union(d, ellipsoid(Q, SHOULDER + ARM_DIR * 0.16 + V(0, -0.012, 0), (0.095, 0.092, 0.092)), 0.05)
    return inter(d, along_arm(P) - (ARM - 0.005), 0.01)


def cloth(P, grow, hem, sleeves=None, blend=0.075, neck=0.165):
    d = inter(torso(P, grow), hem - P[:, 2] + 0.03 * P[:, 1], 0.03)
    if sleeves:
        d = union(d, sleeve(P, **sleeves), blend)
    return cut(d, np.maximum(np.hypot(P[:, 0], P[:, 1] - 0.015) - neck, 1.30 - P[:, 2]), 0.02)


def opening(d, P, poly, grow, depth=0.050):
    """cuts a shaped opening into the front, a few centimetres deep"""
    return cut(d, np.maximum(polygon(P, poly), np.maximum(-torso(P, grow) - depth, P[:, 1] + 0.02)), 0.014)


def layer(offset, thick, poly, k=0.012):
    """thin patch on the front of the trunk"""
    return lambda P: inter(np.maximum(np.abs(torso(P) - offset) - thick, P[:, 1] - 0.03), polygon(P, poly), k)


def patch(material, offset, thick, poly, cell=0.0095, ratio=0.18, weights=garment_w, k=0.012, **kw):
    p = np.asarray(poly)
    return solid(material, layer(offset, thick, poly, k), (p[:, 0].min() - 0.04, -0.46, p[:, 1].min() - 0.04), (p[:, 0].max() + 0.04, 0.06, p[:, 1].max() + 0.04),
                 cell, weights, ratio, **kw)


def both(poly):
    """a polygon and its mirror image"""
    return [poly, [(-x, z) for x, z in poly][::-1]]


def wings(material, offset, tip=(0.225, 1.165), inner=0.018):
    """long pointed seventies collar"""
    poly = [(inner, 1.345), (0.050, 1.385), (0.160, 1.385), tip, (tip[0] - 0.02, tip[1] - 0.018)]
    return [patch(material, offset, 0.012, p, 0.0088, 0.16, trunk_w) for p in both(poly)] + [stand(material)]


def stand(material, r=0.168, thick=0.026, z=1.352):
    f = lambda P: np.hypot(np.hypot(P[:, 0], P[:, 1] - 0.018) - r, (P[:, 2] - z - 0.08 * (P[:, 1] - 0.02)) * 0.62) - thick
    return solid(material, f, (-0.27, -0.26, z - 0.10), (0.27, 0.28, z + 0.12), 0.018, CHEST, 0.22)


def bib(material, poly, offset=-0.026, **kw):
    """what shows through an open neck: skin, a tee, a blouse"""
    return patch(material, offset, 0.014, poly, 0.020, 0.3, trunk_w, **kw)


def ty(x, z, lift=0.0):
    return front(torso, x, z) - lift


def buttons(material, spots, lift, r=0.022):
    return [ball(material, (x, ty(x, z, lift), z), (r, r * 0.55, r), trunk_w, 10, 5) for x, z in spots]


# paints, all as level sets over the garment
def band_arm(a, b=9.0):
    return lambda P: np.maximum(np.maximum(a - along_arm(P), along_arm(P) - b), off_arm(P) - 0.19)


def hem_band(z):
    return lambda P: np.maximum(P[:, 2] - z, np.abs(P[:, 0]) - 0.50)


def on_front(g):
    return lambda P: np.maximum(g(P), P[:, 1] + 0.02)


def on_trunk(g, grow):
    """stops where the sleeve leaves the trunk, like a sewn armhole"""
    return lambda P: np.maximum(g(P), torso(P, grow + 0.012))


def neck_v(z, w=0.140):
    return [(-0.165, 1.50), (0.165, 1.50), (w, 1.30), (0.0, z), (-w, 1.30)]


# -- tops ------------------------------------------------------------------------------------
def disco_shirt():
    v = neck_v(0.99)
    bell = dict(r=(0.120, 0.092, 0.160))
    f = lambda P: opening(cloth(P, 0.014, 0.70, bell, 0.065), P, v, 0.014)
    zig = lambda P: np.abs(P[:, 2] - 0.90 - 0.55 * np.abs(P[:, 0])) - 0.032
    zig2 = lambda P: np.abs(P[:, 2] - 0.80 - 0.55 * np.abs(P[:, 0])) - 0.016
    return [solid('Top', f, *BOX, 0.0205, garment_w, 0.24, [('TopAccent', on_trunk(zig, 0.014)), ('TopAccent', on_trunk(zig2, 0.014)), ('TopAccent', band_arm(ARM - 0.115)), ('TopAccent', band_arm(ARM - 0.170, ARM - 0.145))], smooth=2),
            bib('Skin', [(-0.19, 1.365), (0.19, 1.365), (0.17, 1.30), (0.0, 0.95), (-0.17, 1.30)])] + wings('TopAccent', 0.036, (0.262, 1.150))


def leather_jacket():
    open_ = [(-0.150, 1.50), (0.150, 1.50), (0.125, 1.20), (0.085, 0.40), (-0.085, 0.40), (-0.125, 1.20)]
    f = lambda P: opening(cloth(P, 0.052, 0.62, dict(r=(0.138, 0.116, 0.108))), P, open_, 0.052, 0.062)
    bolt = lambda P: polygon(P, [(0.025, 1.17), (-0.060, 0.985), (-0.008, 0.990), (-0.035, 0.845), (0.062, 1.030), (0.010, 1.030), (0.065, 1.17)])
    out = [solid('Top', f, *BOX, 0.0205, garment_w, 0.24, [('TopDark', hem_band(0.700)), ('TopDark', band_arm(ARM - 0.095))], smooth=2),
           bib('TopAccent', [(-0.18, 1.365), (0.18, 1.365), (0.17, 1.20), (0.13, 0.64), (-0.13, 0.64), (-0.17, 1.20)], 0.002, paint=[('White', bolt, 0.012)]), stand('TopAccent', 0.160, 0.020, 1.335)]
    for poly in both([(0.105, 1.375), (0.205, 1.345), (0.262, 1.215), (0.215, 1.190), (0.285, 1.150), (0.100, 0.900), (0.092, 0.930)]):
        out.append(patch('TopDark', 0.068, 0.013, poly, 0.0090, 0.16))
    for _, m in SIDES:
        pts = [(m * x, ty(x, z, 0.052), z) for x, z in ((0.094, 0.88), (0.090, 0.76), (0.088, 0.66))]
        out.append(rope('Metal', pts, 0.011, trunk_w, 6))
        out += [ball('Metal', (m * x, ty(x, z, 0.080), z), 0.013, garment_w, 8, 5) for x, z in ((0.218, 1.305), (0.240, 1.255), (0.250, 1.165))]
    pts = [(x, ty(x, z, 0.054), z) for x, z in ((0.150, 0.86), (0.200, 0.885), (0.255, 0.91))]
    return out + [rope('Metal', pts, 0.010, garment_w, 6), rope('Metal', [(-x, y, z) for x, y, z in pts], 0.010, garment_w, 6)]


def cardigan():
    v = neck_v(0.93, 0.150)
    f = lambda P: opening(cloth(P, 0.046, 0.50, dict(r=(0.136, 0.118, 0.106))), P, v, 0.046, 0.058)
    seam = on_front(lambda P: np.maximum(np.abs(P[:, 0]) - 0.036, P[:, 2] - 0.95))
    edge = on_front(lambda P: np.maximum(np.abs(polygon(P, v)) - 0.030, P[:, 2] - 1.42))
    pocket = lambda P: np.maximum(np.maximum(np.abs(np.abs(P[:, 0]) - 0.205) - 0.080, np.abs(P[:, 2] - 0.655) - 0.075), P[:, 1] + 0.02)
    lip = lambda P: np.maximum(pocket(P), 0.700 - P[:, 2])
    dots = lambda P: np.hypot((P[:, 0] + 0.035) % 0.07 - 0.035, (P[:, 2] + 0.035) % 0.07 - 0.035) - 0.0125
    out = [solid('Top', f, *BOX, 0.0205, garment_w, 0.24, [('TopDark', pocket), ('TopAccent', lip), ('TopAccent', edge), ('TopAccent', seam), ('TopAccent', hem_band(0.545)), ('TopAccent', band_arm(ARM - 0.085))], smooth=2),
           bib('White', [(-0.18, 1.365), (0.18, 1.365), (0.17, 1.30), (0.0, 0.88), (-0.17, 1.30)], -0.004, paint=[('TopAccent', dots, 0.010)]), stand('White', 0.160, 0.024)]
    for poly in both([(0.010, 1.345), (0.045, 1.385), (0.150, 1.380), (0.170, 1.300), (0.135, 1.225), (0.070, 1.220), (0.022, 1.270)]):  # round collar
        out.append(patch('White', 0.020, 0.011, poly, 0.0090, 0.18, trunk_w))
    return out + buttons('Gold', [(0, 0.86), (0, 0.745), (0, 0.63)], 0.050, 0.024)


def sweater_vest():
    v = neck_v(1.05)
    shirt = lambda P: cloth(P, 0.006, 0.80, dict(r=(0.126, 0.112, 0.112)))
    holes = lambda P: SHOULDER[0] - 0.005 + 0.02 * np.cos((P[:, 2] - 1.05) * 9) - np.abs(P[:, 0])

    def f(P):
        d = cut(torso(P, 0.046), np.maximum(holes(P), 0.92 - P[:, 2]), 0.02)
        d = inter(d, 0.56 - P[:, 2], 0.03)
        d = cut(d, np.maximum(np.hypot(P[:, 0], P[:, 1] - 0.015) - 0.175, 1.27 - P[:, 2]), 0.02)
        return opening(d, P, v, 0.046, 0.075)
    diamond = lambda P: np.maximum((np.abs((P[:, 0] + 0.105) % 0.21 - 0.105) / 0.62 + np.abs((P[:, 2] - 0.80 + 0.13) % 0.26 - 0.13)) - 0.118,
                                   np.maximum(P[:, 1] + 0.03, np.abs(P[:, 2] - 0.86) - 0.205))
    lines = lambda P: np.maximum(np.minimum(np.abs((P[:, 0] / 0.62 + P[:, 2] - 0.80) % 0.26 - 0.13), np.abs((P[:, 0] / 0.62 - P[:, 2] + 0.80) % 0.26 - 0.13)) - 0.010,
                                 np.maximum(P[:, 1] + 0.03, np.abs(P[:, 2] - 0.86) - 0.205))
    rib = on_front(lambda P: np.maximum(np.abs(polygon(P, v)) - 0.026, P[:, 2] - 1.42))
    ribs = lambda P: np.maximum(0.90 - P[:, 2], np.abs(holes(P)) - 0.028)
    out = [solid('TopAccent', shirt, *BOX, 0.0215, garment_w, 0.24, smooth=2),
           solid('Top', f, (-0.46, -0.40, 0.5), (0.46, 0.42, 1.42), 0.0190, garment_w, 0.28,
                 [('TopDark', diamond), ('White', lines, 0.014), ('TopDark', rib), ('TopDark', ribs), ('TopDark', lambda P: P[:, 2] - 0.615)], smooth=1)]
    return out + wings('TopAccent', 0.052, (0.175, 1.215), 0.012)


def bloom(cx, cy, cz, r, turn):
    """a five-petal flower painted through the cloth around a point"""
    c = V(cx, cy, cz)

    def g(P):
        q = P - c
        out = V(cx, cy * 1.6, 0) / (np.linalg.norm([cx, cy * 1.6]) + 1e-9)
        u = V(-out[1], out[0], 0)
        a, b, depth = q @ u, q[:, 2], q @ out
        ang = np.arctan2(b, a) + turn
        rad = np.hypot(a, b)
        return np.maximum(rad - r * (0.62 + 0.38 * np.abs(np.cos(ang * 2.5))), np.abs(depth) - 0.09), np.maximum(rad - r * 0.24, np.abs(depth) - 0.09)
    return g


def hawaiian():
    v = neck_v(1.06)
    f = lambda P: opening(cloth(P, 0.050, 0.52, dict(r=(0.140, 0.158, 0.16), end=0.235)), P, v, 0.050, 0.060)
    spots = [(-0.20, -0.27, 1.05, 0.078, 0.2), (0.21, -0.27, 0.88, 0.085, 0.9), (-0.19, -0.29, 0.73, 0.088, 1.5), (0.10, -0.31, 0.62, 0.066, 0.4), (0.245, -0.24, 1.135, 0.060, 0.1),
             (-0.02, -0.31, 0.88, 0.056, 0.7), (0.0, 0.30, 1.02, 0.095, 0.3), (0.22, 0.27, 0.76, 0.09, 1.0), (-0.22, 0.27, 0.80, 0.09, 0.6), (-0.37, -0.05, 0.68, 0.07, 0.4), (0.37, 0.0, 0.66, 0.07, 1.2),
             (0.46, -0.10, 1.17, 0.07, 0.5), (-0.46, -0.10, 1.15, 0.07, 1.1)]
    paint = []
    for s in spots:
        g = bloom(*s)
        paint += [('TopAccent', lambda P, g=g: g(P)[0], 0.014), ('White', lambda P, g=g: g(P)[1], 0.010)]
    return [solid('Top', f, *BOX, 0.0205, garment_w, 0.26, paint, smooth=2),
            solid('Skin', arm, (-0.96, -0.14, 0.70), (0.96, 0.14, 1.36), 0.0215, garment_w, 0.36, keep=lambda c: along_arm(c) > 0.12, smooth=1),
            bib('Skin', [(-0.19, 1.365), (0.19, 1.365), (0.17, 1.30), (0.0, 1.00), (-0.17, 1.30)], -0.020)] + wings('Top', 0.066, (0.225, 1.180)) + buttons('White', [(0, 0.98), (0, 0.80), (0, 0.68)], 0.050, 0.017)


def chef_coat():
    f = lambda P: cloth(P, 0.046, 0.48, dict(r=(0.136, 0.116, 0.112)))
    flap = on_front(lambda P: np.abs(np.abs(P[:, 0]) - 0.155 - 0.10 * ss(1.05, 1.30, P[:, 2])) - 0.0055)
    pocket = on_front(lambda P: np.maximum(np.abs(P[:, 0] - 0.225) - 0.052, np.abs(P[:, 2] - 1.045) - 0.010))
    out = [solid('Top', f, *BOX, 0.0205, garment_w, 0.24, [('TopAccent', flap, 0.014), ('TopAccent', pocket, 0.014), ('TopAccent', band_arm(ARM - 0.095))], smooth=2), stand('TopAccent', 0.170, 0.034, 1.360)]
    return out + buttons('TopAccent', [(m * x, z) for m in (-1, 1) for x, z in ((0.100, 1.13), (0.088, 0.985), (0.085, 0.84), (0.085, 0.695))], 0.050, 0.026)


def singlet():
    def f(P):
        d = union(inter(torso(P, 0.008), 0.62 - P[:, 2], 0.03), arm(P), 0.07)
        for m in (-1, 1):  # pecs
            d = union(d, ellipsoid(P, (m * 0.135, -0.155, 1.115), (0.135, 0.095, 0.095)), 0.05)
        return cut(d, np.maximum(np.hypot(P[:, 0], P[:, 1] - 0.015) - 0.10, 1.38 - P[:, 2]), 0.02)
    # straps: below a scooped neck, inside the armholes
    scoop = lambda P: np.where(P[:, 1] < 0, -(ellipsoid(P * V(1, 0, 1), (0, 0, 1.36), (0.165, 9, 0.330))), P[:, 2] - 1.30)
    holes = lambda P: np.where(P[:, 2] > 0.86, np.abs(P[:, 0]) - 0.285 + 0.10 * ss(0.95, 1.32, P[:, 2]), -0.1)
    suit = lambda P: np.maximum(np.maximum(scoop(P), holes(P)), torso(P, 0.045))
    trim = lambda P: np.maximum(np.abs(suit(P)) - 0.017, P[:, 2] - 1.36)
    badge = on_front(star_shape(0, 0.86, 0.135))
    bands = band_arm(ARM - 0.13, ARM - 0.02)
    return [solid('Skin', f, *BOX, 0.0200, garment_w, 0.30, [('Top', suit, 0.016), ('TopAccent', trim, 0.014), ('TopAccent', badge, 0.014), ('TopAccent', bands)], smooth=4)]


def western_shirt():
    f = lambda P: opening(cloth(P, 0.016, 0.70, dict(r=(0.124, 0.106, 0.100)), 0.065), P, neck_v(1.20, 0.10), 0.016, 0.04)
    yoke_z = lambda P: 1.085 - 0.42 * np.abs(np.abs(P[:, 0]) - 0.17)
    yoke = on_trunk(lambda P: yoke_z(P) - P[:, 2], 0.016)
    piping = on_trunk(lambda P: np.abs(P[:, 2] - yoke_z(P)) - 0.010, 0.016)
    placket = on_front(lambda P: np.maximum(np.abs(P[:, 0]) - 0.030, P[:, 2] - 1.22))
    out = [solid('Top', f, *BOX, 0.0205, garment_w, 0.24, [('TopAccent', yoke), ('White', piping, 0.014), ('TopAccent', placket), ('TopAccent', band_arm(ARM - 0.125)), ('White', band_arm(ARM - 0.140, ARM - 0.125), 0.014)], smooth=2),
           bib('Skin', [(-0.17, 1.365), (0.17, 1.365), (0.15, 1.30), (0.0, 1.16), (-0.15, 1.30)])] + wings('TopAccent', 0.036, (0.215, 1.190))
    fringe = []
    for _, m in SIDES:  # sleeve fringe
        for s in np.arange(0.10, ARM - 0.16, 0.052):
            p = (SHOULDER + ARM_DIR * s - ARM_UP * 0.098) * V(m, 1, 1)
            q = p - ARM_UP * V(m, 1, 1) * 0.085
            fringe.append(rope('TopAccent', [p, (p + q) / 2, q], (0.017, 0.015, 0.009), garment_w, 5))
    return out + fringe + buttons('White', [(0, 1.12), (0, 1.0), (0, 0.88), (0, 0.78)], 0.020, 0.018)


def punk_vest():
    open_ = [(-0.140, 1.50), (0.140, 1.50), (0.120, 1.15), (0.105, 0.40), (-0.105, 0.40), (-0.120, 1.15)]

    def f(P):
        d = cut(torso(P, 0.052), np.maximum(0.350 - np.abs(P[:, 0]), 0.98 - P[:, 2]), 0.03)
        d = union(d, ellipsoid(mirror(P), (0.330, 0.0, 1.245), (0.095, 0.125, 0.075)), 0.04)
        d = inter(d, 0.60 + 0.018 * np.sign(np.sin(P[:, 0] * 45)) * np.abs(np.sin(P[:, 0] * 45)) - P[:, 2], 0.02)
        d = cut(d, np.maximum(np.hypot(P[:, 0], P[:, 1] - 0.015) - 0.175, 1.28 - P[:, 2]), 0.02)
        return opening(d, P, open_, 0.052, 0.060)
    tee = lambda P: union(inter(torso(P, 0.004), 0.66 - P[:, 2], 0.03), arm(P), 0.06)
    skin = lambda P: np.maximum(0.055 - along_arm(P), off_arm(P) - 0.125)
    stripes = on_trunk(lambda P: np.abs(P[:, 2] % 0.13 - 0.065) - 0.030, 0.004)
    patch1 = on_front(lambda P: box(P * V(1, 0, 1), (0.215, 0, 0.815), (0.062, 9, 0.055), 0.01))
    patch2 = on_front(star_shape(-0.215, 1.085, 0.058))
    out = [solid('Top', f, (-0.50, -0.42, 0.54), (0.50, 0.42, 1.42), 0.0200, garment_w, 0.27, [('TopAccent', patch1, 0.014), ('White', patch2, 0.012)], smooth=1),
           solid('TopAccent', tee, *BOX, 0.0210, garment_w, 0.28, [('Dark', stripes), ('Skin', skin), ('Dark', band_arm(ARM - 0.115, ARM - 0.035))],
                 keep=lambda c: ~((torso(c) > -0.02) & (np.abs(c[:, 0]) > 0.2) & (along_arm(c) < -0.10)), smooth=4)]
    for _, m in SIDES:
        F = V(m, 1, 1)
        for y in (-0.085, 0.0, 0.085):
            for x, z in ((0.285, 1.300), (0.360, 1.300)):
                c = V(x, y, z + 0.014 - abs(y) * 0.18)
                out.append(rope('Metal', [c * F, (c + V(0.012, 0, 0.022)) * F, (c + V(0.024, 0, 0.052)) * F], (0.020, 0.013, 0.002), garment_w, 6))
        for a in np.arange(7) / 7 * 2 * np.pi:
            c = WRIST - ARM_DIR * 0.072
            d = np.cos(a) * ARM_UP + np.sin(a) * V(0, 1, 0)
            out.append(rope('Metal', [(c + d * 0.068) * F, (c + d * 0.090) * F, (c + d * 0.114) * F], (0.016, 0.010, 0.002), garment_w, 5))
    return out + [stand('TopAccent', 0.158, 0.018, 1.330)]


def flight_suit():
    f = lambda P: cloth(P, 0.046, 0.52, dict(r=(0.138, 0.124, 0.120)))
    stripes = lambda P: np.minimum(band_arm(0.17, 0.215)(P), band_arm(0.245, 0.29)(P))
    zip_ = on_front(lambda P: np.maximum(np.abs(P[:, 0]) - 0.012, P[:, 2] - 1.27))
    sash = on_trunk(lambda P: np.abs(P[:, 2] - 0.655) - 0.036, 0.046)
    badge = on_front(lambda P: np.hypot(P[:, 0] + 0.20, P[:, 2] - 1.08) - 0.066)
    planet = on_front(lambda P: np.hypot(P[:, 0] + 0.20, P[:, 2] - 1.08) - 0.036)
    ring = on_front(lambda P: np.maximum(np.abs(P[:, 2] - 1.08 - 0.45 * (P[:, 0] + 0.20)) - 0.007, np.hypot(P[:, 0] + 0.20, P[:, 2] - 1.08) - 0.058))
    out = [solid('Top', f, *BOX, 0.0205, garment_w, 0.25, [('TopAccent', stripes), ('TopAccent', sash), ('Metal', zip_, 0.012), ('TopAccent', badge, 0.014), ('White', planet, 0.010), ('Gold', ring, 0.010),
                                                          ('TopAccent', band_arm(ARM - 0.085))], smooth=2),
           stand('Metal', 0.190, 0.040, 1.372)]
    pack = lambda P: box(P, (0.185, ty(0.185, 1.03, 0.055), 1.03), (0.085, 0.032, 0.062), 0.02)
    y = ty(0.185, 1.03, 0.055) - 0.034
    out.append(solid('White', pack, (0.06, y - 0.05, 0.93), (0.31, y + 0.12, 1.13), 0.0135, garment_w, 0.35))
    return out + [ball(c, (x, y, z), (r, 0.012, r), garment_w, 9, 5) for c, x, z, r in (('TopAccent', 0.145, 1.050, 0.020), ('Gold', 0.200, 1.050, 0.020), ('Accessory', 0.170, 1.000, 0.018), ('Dark', 0.225, 1.000, 0.018))] \
        + [ball('Gold', (0.0, ty(0, 0.655, 0.056), 0.655), (0.052, 0.018, 0.040), trunk_w, 12, 6)]


def tracksuit():
    v = [(-0.11, 1.50), (0.11, 1.50), (0.075, 1.32), (0.0, 1.08), (-0.075, 1.32)]
    f = lambda P: opening(cloth(P, 0.046, 0.55, dict(r=(0.134, 0.118, 0.110)), neck=0.150), P, v, 0.046, 0.055)
    top_side = lambda P: (mirror(P) - SHOULDER) @ ARM_UP
    lane = lambda a, b: lambda P: np.maximum(np.abs(P[:, 1] - (a + b) / 2) - (b - a) / 2, np.maximum(-top_side(P), -along_arm(P)))
    stripes = lambda P: np.minimum(lane(-0.056, -0.022)(P), lane(0.010, 0.044)(P))
    zip_ = on_front(lambda P: np.maximum(np.abs(P[:, 0]) - 0.010, P[:, 2] - 1.10))
    out = [solid('Top', f, *BOX, 0.0205, garment_w, 0.25, [('TopAccent', stripes, 0.016), ('Metal', zip_, 0.012), ('TopAccent', hem_band(0.605)), ('TopAccent', band_arm(ARM - 0.090))], smooth=2),
           bib('White', [(-0.17, 1.365), (0.17, 1.365), (0.13, 1.30), (0.0, 1.03), (-0.13, 1.30)], -0.012)]
    collar = lambda P: cut(np.hypot(np.hypot(P[:, 0], P[:, 1] - 0.022) - 0.176, (P[:, 2] - 1.372) * 0.45) - 0.026, np.maximum(polygon(P, [(-0.16, 1.55), (0.16, 1.55), (0.05, 1.28), (-0.05, 1.28)]), P[:, 1]), 0.02)
    return out + [solid('TopAccent', collar, (-0.27, -0.26, 1.26), (0.27, 0.28, 1.50), 0.0165, CHEST, 0.24)]


def tie_dye():
    f = lambda P: cloth(P, 0.048, 0.50, dict(r=(0.138, 0.150, 0.15), end=0.260), neck=0.172)
    c = V(0.03, -0.30, 0.93)

    def swirl(P):
        q = P - c
        r = np.linalg.norm(q * V(1, 0.7, 1), axis=1)
        wob = r + 0.022 * np.sin(np.arctan2(q[:, 2], q[:, 0]) * 9 + r * 14)
        return np.abs((wob + 0.035) % 0.17 - 0.085) - 0.038, np.abs((wob + 0.120) % 0.17 - 0.085) - 0.013
    return [solid('Top', f, *BOX, 0.0205, garment_w, 0.27, [('TopAccent', lambda P: swirl(P)[0], 0.032), ('White', lambda P: swirl(P)[1], 0.028)], smooth=2),
            solid('Skin', arm, (-0.96, -0.14, 0.70), (0.96, 0.14, 1.36), 0.0215, garment_w, 0.36, keep=lambda p: along_arm(p) > 0.15, smooth=1), stand('TopAccent', 0.166, 0.022, 1.330)]


TOPS = {'disco-shirt': disco_shirt, 'leather-jacket': leather_jacket, 'cardigan': cardigan, 'sweater-vest': sweater_vest, 'hawaiian': hawaiian, 'chef-coat': chef_coat,
        'singlet': singlet, 'western-shirt': western_shirt, 'punk-vest': punk_vest, 'flight-suit': flight_suit, 'tracksuit': tracksuit, 'tie-dye': tie_dye}


# -- bottoms -----------------------------------------------------------------------------------
LEG_BOX = ((-0.46, -0.34, 0.02), (0.46, 0.34, 0.84))


def pelvis(P, grow=0.026, waist=0.800):
    d = inter(torso(P, grow), P[:, 2] - waist, 0.015)
    return union(inter(d, 0.545 - P[:, 2], 0.05), ellipsoid(P, (0, 0, 0.575), (0.315, 0.235, 0.135)), 0.05)


def legs(P, r, hem=0.052, hollow=0.0):
    """radii at hip, knee and hem"""
    Q = mirror(P)
    d = union(cone(Q, HIP, KNEE, r[0], r[1]), cone(Q, KNEE, ANKLE - V(0, 0, 0.03), r[1], r[2]), 0.06)
    d = inter(d, hem - P[:, 2], 0.02)
    if hollow:
        d = cut(d, np.maximum(np.hypot(Q[:, 0] - 0.165, P[:, 1] - 0.005) - hollow, P[:, 2] - hem - 0.03), 0.02)
    return d


def bottom(material, r, hem=0.052, hollow=0.0, waist=0.800, paint=(), ratio=0.24, extra=None):
    def f(P):
        d = cut(union(pelvis(P, waist=waist), legs(P, r, hem, hollow), 0.03), box(P, (0, 0, 0.18), (0.008, 0.4, 0.22)), 0.03)
        return union(d, extra(P), 0.01) if extra else d
    belt = lambda P: 0.748 - P[:, 2]
    return solid(material, f, *LEG_BOX, 0.0205, leg_w, ratio, [('BottomDark', belt), *paint], smooth=2)


SIDE_SEAM = lambda P: np.maximum(np.abs(P[:, 1]) - 0.022, 0.20 - np.abs(P[:, 0]))
buckle = lambda mat='Gold': ball(mat, (0, ty(0, 0.775, 0.030), 0.775), (0.046, 0.016, 0.034), rigid('hips'), 12, 6)


def bare_legs(top=0.60):
    f = lambda P: union(cone(mirror(P), HIP, KNEE, 0.118, 0.086), cone(mirror(P), KNEE, ANKLE - V(0, 0, 0.02), 0.090, 0.066), 0.04)
    return solid('Skin', f, (-0.34, -0.2, 0.03), (0.34, 0.2, 0.74), 0.0215, leg_w, 0.34, keep=lambda c: c[:, 2] < top, smooth=1)


def skirt():
    def f(P):
        a = np.arctan2(P[:, 0], P[:, 1])
        z = P[:, 2]
        r = 0.322 + 0.46 * np.clip(0.54 - z, 0, 1) + 0.012 * np.cos(a * 10) * ss(0.50, 0.36, z)  # stays inside loose tops down to their hem
        cone_ = np.hypot(P[:, 0], P[:, 1] / 0.86) - r
        d = inter(cone_, 0.255 - z, 0.035)
        d = np.maximum(d, z - 0.62)
        d = union(inter(torso(P, 0.026), z - 0.80, 0.015) + 9 * (z < 0.5), d, 0.09)
        return cut(d, np.maximum(cone_ + 0.060, z - 0.29), 0.01)

    def w(P):
        soft = 0.45 * ss(0.62, 0.30, P[:, 2])
        out = {'hips': 1 - soft}
        for n, m in SIDES:
            out[f'thigh_{n}'] = soft * ss(-0.16, 0.16, P[:, 0] * m)
        return out
    band = lambda P: P[:, 2] - 0.318
    return [solid('Bottom', f, (-0.50, -0.46, 0.21), (0.50, 0.46, 0.84), 0.0205, w, 0.34, [('BottomDark', lambda P: 0.752 - P[:, 2]), ('BottomDark', band)]), bare_legs(0.44)]


def shorts():
    hem = 0.335

    def f(P):
        return cut(union(pelvis(P), legs(P, (0.158, 0.168, 0.17), hem, 0.128), 0.03), box(P, (0, 0, 0.30), (0.008, 0.4, 0.22)), 0.03)
    return [solid('Bottom', f, (-0.46, -0.34, 0.30), (0.46, 0.34, 0.84), 0.0205, leg_w, 0.27, [('White', SIDE_SEAM), ('White', lambda P: P[:, 2] - 0.372), ('BottomDark', lambda P: 0.752 - P[:, 2])], smooth=1),
            bare_legs(0.42)] + [rope('White', [(m * 0.012, ty(0, 0.76, 0.030), 0.765), (m * 0.045, ty(0, 0.72, 0.036), 0.725), (m * 0.038, ty(0, 0.66, 0.036), 0.665)], 0.009, rigid('hips'), 5) for m in (-1, 1)]


BOTTOMS = {
    'flares': lambda: [bottom('Bottom', (0.158, 0.118, 0.164), 0.040, 0.0), buckle()],
    'jeans': lambda: [bottom('Bottom', (0.156, 0.126, 0.118), 0.075, 0.0, paint=[('BottomLight', lambda P: P[:, 2] - 0.148),
                                                                                ('BottomDark', lambda P: np.maximum(np.abs(np.abs(P[:, 0]) - 0.20) - 0.075, np.maximum(np.abs(P[:, 2] - 0.60 + 0.18 * (np.abs(P[:, 0]) - 0.2)) - 0.007, P[:, 1])))],
                             extra=lambda P: np.maximum(np.hypot(mirror(P)[:, 0] - 0.165, P[:, 1] - 0.008) - 0.140, np.abs(P[:, 2] - 0.105) - 0.036)), buckle('Metal')],
    'joggers': lambda: [bottom('Bottom', (0.158, 0.130, 0.110), 0.078, paint=[('White', SIDE_SEAM), ('BottomDark', lambda P: P[:, 2] - 0.120)])],
    'tights': lambda: [bottom('Bottom', (0.146, 0.098, 0.066), 0.052, paint=[('BottomLight', lambda P: np.maximum(np.abs(P[:, 1]) - 0.020, 0.10 - np.abs(P[:, 0])))])],
    'shorts': shorts, 'skirt': skirt,
}


# -- shoes --------------------------------------------------------------------------------------
def outline(Q, g):
    return tube(np.stack([Q[:, 0], Q[:, 1], np.zeros(len(Q))], 1), [(0.165, 0.095, 0, 0.088 + g), (0.168, 0.0, 0, 0.086 + g), (0.180, -0.14, 0, 0.108 + g), (0.186, -0.235, 0, 0.106 + g)])


def upper(P, sole=0.038, high=0.0):
    Q = mirror(P)
    d = union(ellipsoid(Q, (0.184, -0.185, 0.055), (0.116, 0.160, 0.092)), ellipsoid(Q, (0.166, 0.03, 0.075), (0.096, 0.135, 0.105)), 0.07)
    d = np.maximum(d, outline(Q, 0.004))
    if high:
        d = union(d, inter(cone(Q, ANKLE + V(0, 0.005, -0.03), (0.163, 0.005, high + 0.1), 0.092, 0.122), P[:, 2] - high, 0.015), 0.05)
    return inter(d, sole - P[:, 2], 0.01)


SHOE_BOX = ((-0.36, -0.42, -0.03), (0.36, 0.24, 0.24))


def sole(material, height=0.046, grow=0.010, heel=0.012, cell=0.0135):
    f = lambda P: inter(outline(mirror(P), grow), np.maximum(P[:, 2] - height, heel * (1 - ss(-0.03, 0.0, P[:, 1])) - P[:, 2]), 0.012)
    return solid(material, f, (-0.36, -0.42, -0.03), (0.36, 0.24, height + 0.04), cell, foot_w, 0.14)


def boots():
    high = 0.262
    f = lambda P: cut(upper(P, 0.038, high), cone(mirror(P), (0.163, -0.13, high + 0.045), (0.163, 0.14, high + 0.045), 0.055), 0.03)
    stitch = lambda P: np.maximum(np.abs(P[:, 2] - 0.215 - 0.05 * np.cos((mirror(P)[:, 0] - 0.163) * 30)) - 0.008, 0.10 - P[:, 2])
    toe = lambda P: P[:, 1] + 0.225 + 1.2 * (mirror(P)[:, 0] - 0.184) ** 2
    return [solid('Shoes', f, (-0.36, -0.42, -0.03), (0.36, 0.24, 0.32), 0.0205, foot_w, 0.36, [('White', stitch, 0.016), ('ShoesDark', toe)]), sole('Sole', 0.046, 0.008, 0.026)]


def sandals():
    def foot(P):
        Q = mirror(P)
        d = union(ellipsoid(Q, (0.172, 0.02, 0.085), (0.070, 0.115, 0.080)), ellipsoid(Q, (0.180, -0.14, 0.066), (0.088, 0.130, 0.050)), 0.06)
        for i, x in enumerate((0.108, 0.150, 0.188, 0.222, 0.250)):
            d = union(d, ellipsoid(Q, (x, -0.272 + 0.020 * i, 0.058), (0.026 - 0.002 * i, 0.044, 0.026)), 0.010)
        return inter(d, 0.040 - P[:, 2], 0.01)
    strap = lambda P: np.maximum(np.maximum(np.abs(ellipsoid(mirror(P), (0.180, -0.14, 0.066), (0.088, 0.130, 0.050)) - 0.012) - 0.011, np.abs(P[:, 1] + 0.125) - 0.045), 0.03 - P[:, 2])
    return [solid('Skin', foot, *SHOE_BOX, 0.0175, foot_w, 0.38), solid('Shoes', strap, (-0.32, -0.24, 0.01), (0.32, 0.0, 0.18), 0.0115, foot_w, 0.24), sole('Shoes', 0.044, 0.004)]


SHOES = {
    'platforms': lambda: [solid('Shoes', lambda P: upper(P, 0.075), *SHOE_BOX, 0.0205, foot_w, 0.42), sole('Sole', 0.088, 0.012, 0.0), sole('Gold', 0.030, 0.016, 0.0)],
    'sneakers': lambda: [solid('Shoes', upper, *SHOE_BOX, 0.0205, foot_w, 0.42, [('White', lambda P: P[:, 1] + 0.245 + 1.3 * (mirror(P)[:, 0] - 0.184) ** 2),
                                                                                ('White', lambda P: np.maximum(np.maximum(np.abs((P[:, 1] + 0.02) % 0.045 - 0.0225) - 0.008, np.abs(mirror(P)[:, 0] - 0.176) - 0.045), np.maximum(P[:, 1] + 0.055, 0.095 - P[:, 2])), 0.012)]),
                         sole('White', 0.056, 0.012, 0.0)],
    'boots': boots, 'sandals': sandals,
    'loafers': lambda: [solid('Shoes', upper, *SHOE_BOX, 0.0205, foot_w, 0.42, [('ShoesDark', lambda P: np.abs(P[:, 1] + 0.125) - 0.028)]), sole('Sole', 0.046, 0.010),
                        *[ball('Gold', (m * 0.180, -0.150, 0.138), (0.034, 0.022, 0.016), foot_w, 9, 5) for m in (-1, 1)]],
}


# -- accessories -----------------------------------------------------------------------------------
def necklace(low, lift=0.066, half=0.165, n=11, power=1.7):
    """closed loop: down the chest at `lift` over the trunk, round the back of the neck"""
    xs = np.linspace(-half, half, n)
    front_ = [(x, ty(x, z, lift), z) for x in xs for z in [low + (1.335 - low) * abs(x / half) ** power]]
    back = [(half * 1.12 * np.cos(a), 0.03 + 0.185 * np.sin(a), 1.375 + 0.03 * np.sin(a)) for a in np.radians(np.linspace(0, 180, 7))]
    return np.array(front_ + back)


def medallion():
    c = V(0, ty(0, 0.955, 0.074), 0.955)
    disc = solid('Accessory', lambda P: ellipsoid(P, c, (0.082, 0.020, 0.082)), c - V(0.11, 0.05, 0.11), c + V(0.11, 0.05, 0.11), 0.0135, CHEST, 0.6, [('Dark', lambda P: np.maximum(np.abs(np.hypot(P[:, 0], P[:, 2] - 0.955) - 0.062) - 0.005, P[:, 1] - c[1])),
                                                                                                                                                 ('Dark', lambda P: np.maximum(star_shape(0, 0.955, 0.046)(P), P[:, 1] - c[1]), 0.010)])
    return [rope('Accessory', necklace(1.03), 0.0125, trunk_w, 6, closed=True), disc]


def beads(material, low, r, gap, lift=0.070):
    p = necklace(low, lift, n=25)
    p = np.vstack([p, p[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, s[-1], int(s[-1] / gap), endpoint=False)
    return [ball(material if isinstance(material, str) else material[i % len(material)], [np.interp(x, s, p[:, k]) for k in range(3)], r, trunk_w, 8, 5) for i, x in enumerate(t)]


def lei():
    out = []
    p = necklace(0.93, 0.072, 0.195, 21, 1.5)
    p = np.vstack([p, p[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    for i, x in enumerate(np.linspace(0, s[-1], 18, endpoint=False)):
        c = V(*[np.interp(x, s, p[:, k]) for k in range(3)])
        o = c - V(0, 0.02, c[2])
        o /= np.linalg.norm(o) + 1e-9
        u = np.cross(V(0, 0, 1), o)
        for b in np.arange(5) / 5 * 2 * np.pi + i:
            d = np.cos(b) * u + np.sin(b) * V(0, 0, 1)
            out.append(ball(('Accessory', 'White', 'Accessory', 'Gold')[i % 4], c + d * 0.034 + o * 0.008, np.abs(d) * 0.018 + np.abs(o) * 0.004 + 0.016, trunk_w, 6, 4))
        out.append(ball('Gold' if i % 4 != 3 else 'White', c + o * 0.024, 0.016, trunk_w, 6, 4))
    return out


def boa():
    """feather boa over the shoulders, ends down the front"""
    path = spline(np.array([(-0.205, ty(0.205, 0.70, 0.10), 0.70, 0.060), (-0.215, ty(0.215, 0.88, 0.10), 0.88, 0.078), (-0.225, ty(0.225, 1.06, 0.095), 1.06, 0.084), (-0.255, -0.20, 1.24, 0.086), (-0.245, -0.03, 1.375, 0.086),
                            (-0.13, 0.19, 1.365, 0.086), (0.0, 0.245, 1.335, 0.086), (0.13, 0.19, 1.365, 0.086), (0.245, -0.03, 1.375, 0.086), (0.255, -0.20, 1.24, 0.086),
                            (0.235, ty(0.235, 1.06, 0.095), 1.06, 0.084), (0.215, ty(0.215, 0.90, 0.10), 0.90, 0.076), (0.200, ty(0.200, 0.76, 0.10), 0.76, 0.050)]), 5)

    def f(P):
        d = np.full(len(P), 9.0)
        along = np.zeros(len(P))
        for i, (a, b) in enumerate(zip(path[:-1], path[1:])):
            e, t = segment(P, a[:3], b[:3])
            e = e - (a[3] + (b[3] - a[3]) * t)
            along = np.where(e < d, i + t, along)
            d = np.minimum(d, e)
        return (d + 0.017 * np.sin(along * 4.2) * np.sin(P[:, 0] * 40) + 0.013 * np.cos(P[:, 2] * 46 + P[:, 1] * 36)) * 0.8
    return [solid('Accessory', f, (-0.42, -0.50, 0.58), (0.42, 0.42, 1.54), 0.0185, trunk_w, 0.32, relax=3)]


def neckerchief():
    knot = V(0, ty(0, 1.265, 0.075), 1.265)
    tri = lambda P: inter(np.maximum(np.abs(torso(P, 0.066)) - 0.014, P[:, 1]), polygon(P, [(-0.225, 1.335), (0.225, 1.335), (0.025, 1.060), (-0.025, 1.060)]), 0.02)
    roll = lambda P: np.hypot(np.hypot(P[:, 0] / 1.06, P[:, 1] - 0.005) - 0.205, (P[:, 2] - 1.352 - 0.16 * P[:, 1]) * 0.9) - 0.040
    f = lambda P: union(union(tri(P), roll(P), 0.03), ellipsoid(P, knot + V(0, 0, 0.055), (0.045, 0.038, 0.036)), 0.015)
    dots = lambda P: np.hypot((P[:, 0] + 0.034) % 0.068 - 0.034, (P[:, 2] * 1.0 + 0.034 + 0.034 * (np.floor((P[:, 0] + 0.034) / 0.068) % 2)) % 0.068 - 0.034) - 0.0115
    return [solid('Accessory', f, (-0.32, -0.42, 1.02), (0.32, 0.30, 1.48), 0.0145, trunk_w, 0.25, [('White', on_front(dots), 0.010)])]


def bow_tie():
    c = V(0, ty(0, 1.300, 0.066), 1.300)

    def bow(P):
        q = mirror(P) - c
        bulge = 0.030 * np.sqrt(np.clip(1 - ((np.abs(q[:, 0]) - 0.09) / 0.10) ** 2, 0.05, 1))
        return inter(polygon(q, [(0.0, -0.020), (0.0, 0.020), (0.135, 0.070), (0.150, 0.0), (0.135, -0.070)]), np.abs(q[:, 1]) - bulge, 0.02)
    f = lambda P: union(bow(P), ellipsoid(P, c, (0.034, 0.034, 0.036)), 0.008)
    dots = lambda P: np.hypot((P[:, 0] + 0.028) % 0.056 - 0.028, (P[:, 2] - 1.300 + 0.028) % 0.056 - 0.028) - 0.010
    return [solid('Accessory', f, c - V(0.20, 0.08, 0.11), c + V(0.20, 0.08, 0.11), 0.0115, CHEST, 0.4, [('White', dots, 0.009)])]


def champion_belt():
    strap = lambda P: -union(-(np.abs(torso(P, 0.062)) - 0.014), -(np.abs(P[:, 2] - 0.700 - 0.05 * P[:, 1]) - 0.066), 0.012)
    y = ty(0, 0.705, 0.078)
    plate = lambda P: ellipsoid(P, (0, y, 0.705), (0.165, 0.034, 0.128))
    star = lambda P: np.maximum(star_shape(0, 0.705, 0.088)(P), P[:, 1] - y)
    rim = lambda P: np.maximum(np.abs(np.hypot(P[:, 0] / 1.28, P[:, 2] - 0.705) - 0.106) - 0.006, P[:, 1] - y)
    out = [solid('Accessory', strap, (-0.46, -0.42, 0.58), (0.46, 0.42, 0.82), 0.0135, trunk_w, 0.14), solid('Gold', plate, (-0.20, y - 0.07, 0.54), (0.20, y + 0.07, 0.87), 0.0145, trunk_w, 0.6, [('Accessory', star, 0.014), ('Dark', rim, 0.012)])]
    return out + [ball('Gold', (m * 0.235, ty(0.235, 0.70, 0.078), 0.70), (0.052, 0.030, 0.058), trunk_w, 10, 6) for m in (-1, 1)]


def whistle():
    c = V(0.0, ty(0, 0.985, 0.080), 0.985)
    f = lambda P: union(np.hypot(P[:, 0], P[:, 2] - c[2]) - 0.046, box(P, c + V(0.060, 0, 0.026), (0.050, 0.024, 0.018), 0.008), 0.008)
    g = lambda P: np.maximum(f(P), np.abs(P[:, 1] - c[1]) - 0.026)
    return [rope('Accessory', necklace(1.035), 0.0135, trunk_w, 6, closed=True), solid('Metal', g, c - V(0.08, 0.05, 0.08), c + V(0.15, 0.05, 0.08), 0.0115, CHEST, 0.5)]


ACCESSORIES = {'none': list, 'medallion': medallion, 'pearls': lambda: beads('Accessory', 1.130, 0.026, 0.050), 'love-beads': lambda: beads(('Accessory', 'White', 'Gold'), 0.900, 0.021, 0.047), 'lei': lei, 'boa': boa,
               'neckerchief': neckerchief, 'bow-tie': bow_tie, 'champion-belt': champion_belt, 'whistle': whistle}
