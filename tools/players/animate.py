"""Contestant clips and portrait poses.

Poses are written in body terms (hips/chest/head angles in degrees, wrist targets, finger curls, face sliders) and turned
into bone transforms by a small FK/IK solver; hair follows through with a damped spring.

Clips made of keys live here; locomotion and the free-standing actions are in moves.py, which adds itself to CLIPS.

Angles are (pitch, roll, yaw): +pitch = bow forward, +roll = tilt to THEIR left, +yaw = turn to THEIR left. Hand targets
are chest-space rest coordinates of the wrist (x>0 is their left, -y is forward), or head-space where `XHead` is 1.
"""
import numpy as np
from kit import MORPHS
from rig import ANKLE, ARM_DIR, ARM_UP, ELBOW, FINGERS, HIP, KNEE, PARENT, REST, SHOULDER, SIDES, V, WRIST

FPS = 24


def rot(axis, deg):
    a = np.asarray(axis, float)
    a = a / (np.linalg.norm(a) + 1e-12)
    r = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(r) * K + (1 - np.cos(r)) * K @ K


def euler(a):
    return rot((0, 0, 1), a[2]) @ rot((0, 1, 0), a[1]) @ rot((1, 0, 0), a[0])


def unit(v):
    return np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)


def swing(a, b):
    a, b = unit(a), unit(b)
    c = np.cross(a, b)
    s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-7 else rot(c, np.degrees(np.arctan2(s, a @ b)))


def basis(f, t):
    f = unit(f)
    t = unit(np.asarray(t) - f * np.dot(t, f))
    return np.stack([f, t, np.cross(f, t)], 1)


def quat(R):
    """rotation matrix -> (x, y, z, w)"""
    m = np.array([[R[0, 0] - R[1, 1] - R[2, 2], 0, 0, 0], [R[0, 1] + R[1, 0], R[1, 1] - R[0, 0] - R[2, 2], 0, 0],
                  [R[0, 2] + R[2, 0], R[1, 2] + R[2, 1], R[2, 2] - R[0, 0] - R[1, 1], 0],
                  [R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], np.trace(R)]]) / 3
    w, v = np.linalg.eigh(m)
    return v[:, -1]


def two_bone(a, target, pole, l1, l2, stretch=1.0):
    d = target - a
    s = np.clip(np.linalg.norm(d) / ((l1 + l2) * 0.995), 1, stretch)
    l1, l2 = l1 * s, l2 * s
    dist = np.clip(np.linalg.norm(d), abs(l1 - l2) + 0.05, (l1 + l2) * 0.995)
    d = unit(d)
    p = unit(pole - d * np.dot(pole, d))
    c = (l1**2 + dist**2 - l2**2) / (2 * l1 * dist)
    return a + l1 * (d * c + p * np.sqrt(max(0, 1 - c * c))), a + d * dist


STILL = {'top': (0, 0), 'low': (0, 0)}


def solve(p, spring=STILL):
    """pose dict -> {bone: world rotation}, {bone: world position}"""
    D, X = {}, {}

    def put(name, local=np.eye(3), world=None, at=None):
        par = PARENT[name]
        pd, px, pr = (D[par], X[par], REST[par]) if par else (np.eye(3), np.zeros(3), np.zeros(3))
        X[name] = px + pd @ (REST[name] - pr) if at is None else at
        D[name] = pd @ local if world is None else world

    put('root', rot((0, 0, 1), p['spin'][0]))
    put('hips', euler(p['hips']), at=D['root'] @ (REST['hips'] + p['pos']))
    put('spine', euler(p['spine']))
    put('chest', euler(p['chest']))
    put('neck', euler(p['head'] * 0.35))
    put('head', euler(p['head'] * 0.65))
    put('hairTop', euler((*spring['top'], 0)))
    # long hair hangs: it gives back part of the head's nod so it stays out of the shoulders
    put('hairLow', euler((spring['low'][0] - p['head'][0] * 0.35, spring['low'][1] - p['head'][1] * 0.45, -p['head'][2] * 0.25)))
    for i, (s, m) in enumerate(SIDES):
        put(f'eye_{s}', euler((-p['eyes'][1], 0, p['eyes'][0])))
        F = V(m, 1, 1)
        wrist = p[s]
        place = lambda space: X[space] + D[space] @ (wrist - REST[space])
        w = p[f'{s}Head'][0]
        target = place('chest') * (1 - w) + place('head') * w
        lift = np.clip((wrist[2] - 1.15) * 38, -4, 24) + p['shrug'][i]
        put(f'clav_{s}', rot((0, 1, 0), -m * lift))
        a = X[f'clav_{s}'] + D[f'clav_{s}'] @ ((SHOULDER - V(0.07, 0, 1.24)) * F)
        elbow, wrist_w = two_bone(a, target, D['chest'] @ unit(p[f'{s}pole']), np.linalg.norm(ELBOW - SHOULDER), np.linalg.norm(WRIST - ELBOW), 1.28)
        u0 = ARM_DIR * F
        base = D[f'clav_{s}']
        upper = swing(base @ u0, elbow - a) @ base
        fore = swing(upper @ u0, wrist_w - elbow) @ upper
        frame = D['chest'] if w < 0.5 else D['head']
        hand = frame @ basis(p[f'{s}f'], p[f'{s}t']) @ basis(u0, (0, -1, 0)).T
        # half of the wrist's twist goes into the forearm
        x, y, z, q = quat(fore.T @ hand)
        twist = 2 * np.arctan2(np.dot((x, y, z), u0), q)
        twist = (twist + np.pi) % (2 * np.pi) - np.pi
        put(f'uarm_{s}', world=upper, at=a)
        put(f'fore_{s}', world=fore @ rot(u0, np.degrees(twist) * 0.5), at=elbow)
        put(f'hand_{s}', world=hand, at=wrist_w)
        palm = -ARM_UP * F
        curl = np.clip(p[f'{s}curl'][0], 0, 1)
        hinge = np.cross(u0, palm)
        for n in FINGERS:
            c = curl * (1 - p[f'{s}{n}'][0])  # Lindex=1 keeps that finger straight in a closed hand
            if n == 'thumb':
                d0 = unit(REST[f'thumb2_{s}'] - REST[f'thumb1_{s}'])
                put(f'thumb1_{s}', rot(np.cross(d0, palm), 38 * c) @ rot(hinge, 14 * c))
                put(f'thumb2_{s}', rot(hinge, 48 * c) @ rot(np.cross(d0, palm), 18 * c))
            else:
                put(f'{n}1_{s}', rot(hinge, 74 * c))
                put(f'{n}2_{s}', rot(hinge, 92 * c))
        foot_rot = D['root'] @ euler(p[f'toe{s}'])
        ankle = D['root'] @ (ANKLE * F + p[f'foot{s}'])
        ankle[2] += 0.13 * np.sin(np.radians(max(0, p[f'toe{s}'][0])))  # rolling onto the ball of the foot
        hip = X['hips'] + D['hips'] @ (HIP * F - REST['hips'])
        knee, ank = two_bone(hip, ankle, foot_rot @ V(0, -1, 0.0) + V(0.25 * m, 0, 0), np.linalg.norm(KNEE - HIP), np.linalg.norm(ANKLE - KNEE), 1.25)
        th = swing(D['hips'] @ unit((KNEE - HIP) * F), knee - hip) @ D['hips']
        sh = swing(th @ unit((ANKLE - KNEE) * F), ank - knee) @ th
        put(f'thigh_{s}', world=th, at=hip)
        put(f'shin_{s}', world=sh, at=knee)
        put(f'foot_{s}', world=foot_rot, at=ank)
        put(f'toe_{s}', rot((1, 0, 0), -max(0, p[f'toe{s}'][0])))
    return D, X


# -- pose vocabulary -----------------------------------------------------------------------
def mirrored(shape):
    """a left-hand shape for the right hand"""
    out = {}
    for name, v in shape.items():
        v = np.atleast_1d(np.asarray(v, float))
        out['R' + name[1:]] = v * (-1, 1, 1) if len(v) == 3 else float(v[0])
    return out


# standing at the desk, both hands on it
DESK = dict(L=(0.37, -0.42, 0.955), Lf=(-0.25, -0.95, -0.16), Lt=(-0.95, 0.2, 0.15), Lpole=(0.75, 0.5, -0.35), Lcurl=0.22, Lindex=0, Lmiddle=0, Lpinky=0, Lthumb=0, LHead=0)
SIDE = dict(L=(0.52, -0.10, 0.74), Lf=(0.15, -0.35, -0.92), Lt=(-0.25, -0.92, 0.3), Lpole=(0.6, 0.7, -0.2), Lcurl=0.35)
HIPS = dict(L=(0.45, -0.10, 0.80), Lf=(-0.62, -0.55, -0.50), Lt=(0.30, 0.50, 0.80), Lpole=(0.95, 0.3, 0.15), Lcurl=0.55)
FIST_UP = dict(L=(0.60, -0.20, 1.70), Lf=(0.05, 0.10, 0.99), Lt=(-0.75, -0.55, 0.1), Lpole=(0.8, -0.1, -0.5), Lcurl=1)
OPEN_UP = dict(L=(0.66, -0.18, 1.62), Lf=(0.30, -0.10, 0.95), Lt=(-0.80, -0.45, 0.25), Lpole=(0.8, 0.2, -0.5), Lcurl=0.05)
FOLD_L = dict(L=(-0.085, -0.490, 1.045), Lf=(-0.88, 0.32, 0.30), Lt=(-0.05, 0.1, 0.99), Lpole=(0.9, 0.0, -0.45), Lcurl=0.25)
FOLD_R = dict(R=(0.075, -0.440, 0.960), Rf=(0.88, 0.40, 0.10), Rt=(0.0, 0.1, 0.99), Rpole=(-0.9, 0.0, -0.45), Rcurl=0.5)

IDLE = dict(pos=(0, 0, 0), spin=0, hips=(0, 0, 0), spine=(0, 0, 0), chest=(2, 0, 0), head=(-2, 0, 0), eyes=(0, 0), shrug=(0, 0), **DESK, **mirrored(DESK),
            footL=(0.02, 0, 0), footR=(-0.02, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12), squash=1, **{m: 0 for m in MORPHS})


def k(t, *shapes, **channels):
    out = {}
    for s in shapes:
        out.update(s)
    out.update(channels)
    return t, out


R = mirrored
sin = lambda t, period, phase=0.0: np.sin(2 * np.pi * (t / period + phase))

CLIPS = {
    # breathing, weight shift, a glance at the rivals
    'Idle': dict(dur=4.0, loop=True, keys=[
        k(0, pos=(0.014, 0, 0), hips=(0, 1.5, 2), chest=(2, -2.0, -2), head=(-2, 2, 6), eyes=(6, 0)),
        k(1.1, head=(-1, 1, 5), browsUp=0.0),
        k(2.0, pos=(-0.014, 0, 0), hips=(0, -1.5, -2), chest=(2, 2.0, 2), head=(-1, -3, -8), eyes=(-8, 0), browsUp=0.35),
        k(3.1, head=(-3, -1, -5), browsUp=0.05)],
        add=dict(spine=lambda t: (1.3 * sin(t, 2), 0, 0), shrug=lambda t: (2.0 * sin(t, 2, -0.1),) * 2)),

    # locked in: arms folded, chin up, a smug little nod
    'Answered': dict(dur=4.0, loop=True, keys=[
        k(0, FOLD_L, FOLD_R, chest=(-5, 0, 5), spine=(-3, 0, 0), head=(-7, 5, 8), smile=0.75, browsUp=0.2, eyes=(-6, -3), pos=(0.012, 0, 0)),
        k(1.0, head=(-3, 5, 7), browsUp=0.7), k(1.3, head=(-9, 6, 8), browsUp=0.5), k(1.6, head=(-4, 5, 7)),
        k(2.4, chest=(-5, 0, -5), head=(-7, -5, -9), eyes=(6, -3), browsUp=0.1, pos=(-0.012, 0, 0)),
        k(3.2, head=(-7, -4, -8), eyes=(6, -3), browsUp=0.25)],
        add=dict(spine=lambda t: (1.1 * sin(t, 2), 0, 0), shrug=lambda t: (1.6 * sin(t, 2, -0.1),) * 2)),

    # wind up, slam the desk, glare
    'Buzz': dict(dur=1.6, keys=[
        k(0.0),
        k(0.16, R=(-0.44, -0.12, 1.66), Rf=(-0.05, -0.55, 0.83), Rt=(0.9, 0.2, 0.2), Rpole=(-0.8, 0.3, -0.5), Rcurl=0.1, chest=(-9, -6, -14), spine=(-5, 0, 0), head=(-6, 0, 8), pos=(0, 0.03, 0.05), browsUp=1, mouthOpen=0.45, toeL=(18, 0, 12), toeR=(18, 0, -12)),
        k(0.30, R=(-0.235, -0.560, 0.965), Rf=(0.18, -0.96, -0.12), Rt=(0.98, 0.15, 0.1), Rpole=(-0.75, 0.4, 0.5), Rcurl=0.0, chest=(17, 4, 12), spine=(9, 0, 0), head=(-12, 0, -8), pos=(0, -0.05, -0.07), browsUp=0, browsDown=1, mouthOpen=0.85, toeL=(0, 0, 12), toeR=(0, 0, -12)),
        k(0.42, R=(-0.235, -0.560, 0.995), chest=(12, 3, 11), pos=(0, -0.045, -0.035)),
        k(0.55, R=(-0.235, -0.560, 0.965), chest=(14, 3, 11), spine=(7, 0, 0), head=(-13, 3, -9), browsDown=0.7, mouthOpen=0.35, smile=0.7),
        k(1.05, R=(-0.235, -0.560, 0.965), Rf=(0.18, -0.96, -0.12), Rt=(0.98, 0.15, 0.1), Rcurl=0.0, chest=(13, 3, 10), spine=(6, 0, 0), head=(-12, 5, -8), browsDown=0.5, smile=0.8, mouthOpen=0.1, pos=(0, -0.045, -0.035)),
        k(1.6)]),

    # both arms up, two hops
    'Correct': dict(dur=2.4, keys=[
        k(0.0),
        k(0.20, pos=(0, 0, -0.10), spine=(9, 0, 0), chest=(9, 0, 0), head=(6, 0, 0), L=(0.34, -0.32, 0.98), Lcurl=1, R=(-0.34, -0.32, 0.98), Rcurl=1, browsUp=0.6, mouthOpen=0.2, smile=0.7, footL=(0.02, 0, 0), footR=(-0.02, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12)),
        k(0.44, FIST_UP, R(FIST_UP), pos=(0, 0, 0.17), spine=(-6, 0, 0), chest=(-8, 0, 0), head=(-10, 0, 0), smile=1, mouthOpen=1, browsUp=1, shrug=(10, 10), footL=(0.05, 0, 0.16), footR=(-0.05, 0, 0.16), toeL=(32, 0, 12), toeR=(32, 0, -12)),
        k(0.66, pos=(0, 0, -0.07), chest=(4, 0, 0), head=(3, 0, 0), L=(0.50, -0.34, 1.36), R=(-0.50, -0.34, 1.36), footL=(0.05, 0, 0), footR=(-0.05, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12), mouthOpen=0.6),
        k(0.92, FIST_UP, R(FIST_UP), pos=(0, 0, 0.14), spine=(-6, 0, 0), chest=(-8, 5, 8), head=(-10, 6, 0), footL=(0.05, 0, 0.13), footR=(-0.05, 0, 0.13), toeL=(30, 0, 12), toeR=(30, 0, -12), mouthOpen=1),
        k(1.14, pos=(0, 0, -0.05), chest=(3, 0, 0), L=(0.52, -0.32, 1.42), R=(-0.52, -0.32, 1.42), footL=(0.05, 0, 0), footR=(-0.05, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12), mouthOpen=0.6),
        k(1.40, FIST_UP, R(FIST_UP), L=(0.62, -0.16, 1.66), R=(-0.62, -0.16, 1.66), pos=(0, 0, 0.02), chest=(-7, -5, -8), head=(-9, -6, 0), mouthOpen=0.9),
        k(1.75, L=(0.60, -0.20, 1.62), R=(-0.60, -0.20, 1.62), Lcurl=0.9, Rcurl=0.9, chest=(-6, 4, 6), head=(-8, 6, 0), smile=1, browsUp=0.8, mouthOpen=0.6, shrug=(6, 6)),
        k(2.4, smile=0.7)]),

    # hands to the head, then everything sags
    'Wrong': dict(dur=2.8, keys=[
        k(0.0),
        k(0.16, head=(-6, 0, 0), chest=(-4, 0, 0), browsUp=1, mouthOpen=0.5),
        k(0.45, L=(0.375, -0.10, 2.06), Lf=(-0.45, 0.10, 0.88), Lt=(-0.45, -0.85, 0.1), Lpole=(0.9, -0.1, -0.2), Lcurl=0.25, LHead=1, R=(-0.375, -0.10, 2.06), Rf=(0.45, 0.10, 0.88), Rt=(0.45, -0.85, 0.1), Rpole=(-0.9, -0.1, -0.2), Rcurl=0.25, RHead=1,
          chest=(6, 0, 0), spine=(4, 0, 0), head=(6, 0, 0), pos=(0, 0, -0.04), browsUp=0.6, browsDown=0.0, frown=0.9, mouthOpen=0.7, blink=0.0, shrug=(10, 10)),
        k(0.80, head=(9, 0, 12), blink=1, mouthOpen=0.45), k(1.10, head=(10, 0, -12), mouthOpen=0.3), k(1.35, head=(12, 0, 0), L=(0.375, -0.10, 2.06), LHead=1, R=(-0.375, -0.10, 2.06), RHead=1, blink=1, shrug=(8, 8), chest=(8, 0, 0)),
        k(1.80, LHead=0, RHead=0, L=(0.44, -0.28, 0.93), Lf=(0.05, -0.55, -0.83), Lt=(-0.6, -0.6, 0.4), Lcurl=0.3, R=(-0.44, -0.28, 0.93), Rf=(-0.05, -0.55, -0.83), Rt=(0.6, -0.6, 0.4), Rcurl=0.3, chest=(18, 0, 0), spine=(10, 0, 0), head=(16, 0, 0), pos=(0, 0, -0.07), shrug=(-10, -10), browsUp=0.5, mouthOpen=0, frown=1, blink=0.5),
        k(2.20, chest=(17, 0, 0), spine=(9, 0, 0), head=(17, 4, 0), pos=(0, 0, -0.065), shrug=(-9, -9), frown=0.9, blink=0.4, browsUp=0.4),
        k(2.8, frown=0.3)]),

    # disco: point up, point across, both arms, swap sides
    'Win': dict(dur=4.0, loop=True, keys=[
        k(0.0, R(FIST_UP), HIPS, R=(-0.66, -0.26, 1.68), Rf=(-0.55, -0.18, 0.82), Rt=(0.55, -0.70, 0.3), Rindex=1, pos=(0.05, 0, 0), hips=(0, 8, 6), chest=(-4, -9, -10), head=(-9, -4, -14), smile=1, mouthOpen=0.8, browsUp=0.9, footL=(0.08, 0, 0), footR=(-0.08, 0, 0), toeL=(0, 0, 16), toeR=(0, 0, -16)),
        k(0.5, R=(0.00, -0.46, 1.00), Rf=(0.70, -0.42, -0.50), Rt=(0.2, -0.75, 0.6), pos=(-0.05, 0, -0.03), hips=(0, -8, -4), chest=(8, 6, 12), head=(6, 4, 8), mouthOpen=0.4),
        k(1.0, R=(-0.66, -0.26, 1.68), Rf=(-0.55, -0.18, 0.82), Rt=(0.55, -0.70, 0.3), pos=(0.05, 0, 0), hips=(0, 8, 6), chest=(-4, -9, -10), head=(-9, -4, -14), mouthOpen=0.8),
        k(1.5, R(FIST_UP), FIST_UP, pos=(-0.05, 0, -0.03), hips=(0, -7, 0), chest=(-6, 7, 0), head=(-8, -8, 0), Rindex=0, mouthOpen=0.9),
        k(2.0, HIPS, R(HIPS), FIST_UP, L=(0.66, -0.26, 1.68), Lf=(0.55, -0.18, 0.82), Lt=(-0.55, -0.70, 0.3), Lindex=1, pos=(-0.05, 0, 0), hips=(0, -8, -6), chest=(-4, 9, 10), head=(-9, 4, 14), mouthOpen=0.8),
        k(2.5, L=(0.00, -0.46, 1.00), Lf=(-0.70, -0.42, -0.50), Lt=(-0.2, -0.75, 0.6), pos=(0.05, 0, -0.03), hips=(0, 8, 4), chest=(8, -6, -12), head=(6, -4, -8), mouthOpen=0.4),
        k(3.0, L=(0.66, -0.26, 1.68), Lf=(0.55, -0.18, 0.82), Lt=(-0.55, -0.70, 0.3), pos=(-0.05, 0, 0), hips=(0, -8, -6), chest=(-4, 9, 10), head=(-9, 4, 14), mouthOpen=0.8),
        k(3.5, FIST_UP, R(FIST_UP), pos=(0.05, 0, -0.03), hips=(0, 7, 0), chest=(-6, -7, 0), head=(-8, 8, 0), Lindex=0, mouthOpen=0.9)],
        add=dict(pos=lambda t: (0, 0, -0.022 * abs(np.sin(2 * np.pi * t))))),

    # cheek in hand on the desk, big sighs, sideways looks at the winner
    'Lose': dict(dur=4.0, loop=True, keys=[
        k(0.0, R=(-0.245, -0.395, 1.265), Rf=(0.30, 0.42, 0.85), Rt=(-0.20, -0.75, 0.55), Rpole=(-0.45, -0.55, -0.75), Rcurl=0.75, chest=(13, -7, -5), spine=(7, 0, 0), head=(4, -13, 6), eyes=(10, -4), frown=0.85, blink=0.32, browsUp=0.45, pos=(-0.01, 0, -0.04), shrug=(-8, 6)),
        k(1.3, chest=(10, -7, -5), head=(0, -13, 5), eyes=(12, 8), browsUp=0.7, blink=0.15),
        k(1.9, chest=(16, -7, -5), head=(7, -12, 5), eyes=(0, -8), blink=0.6, mouthOpen=0.22, browsUp=0.3),
        k(2.6, chest=(14, -7, -5), head=(5, -13, 9), eyes=(-10, -2), mouthOpen=0.0, blink=0.35)]),
}

# Portraits for the art sheets and thumbnails: one still per preset, never exported.
WAVE = dict(L=(0.62, -0.26, 1.50), Lf=(0.22, -0.08, 0.97), Lt=(-0.95, -0.2, 0.2), Lpole=(0.7, 0.2, -0.7), Lcurl=0.05)
POSES = {
    'disco-diva': k(0, R(FIST_UP), HIPS, R=(-0.66, -0.24, 1.66), Rf=(-0.50, -0.20, 0.84), Rt=(0.55, -0.70, 0.3), Rindex=1, pos=(0.05, 0, 0), hips=(0, 9, 6), chest=(-3, -9, -8), head=(-5, -6, -8), smile=1, mouthOpen=0.45, browsUp=0.6, footL=(0.09, 0, 0), footR=(-0.07, 0, 0), toeR=(14, 0, -22)),
    'rocker': k(0, FIST_UP, R(HIPS), L=(0.60, -0.30, 1.58), Lf=(0.10, -0.12, 0.98), Lt=(-0.95, 0.2, 0.1), Lindex=1, Lpinky=1, chest=(-6, 7, 6), hips=(0, -7, -4), head=(-6, 8, 4), smile=0.9, mouthOpen=0.7, footL=(0.12, 0, 0), footR=(-0.10, 0, 0)),
    'granny': k(0, WAVE, R(HIPS), chest=(2, 4, 3), hips=(0, -4, 0), head=(-2, 9, 2), smile=1, mouthOpen=0.25, browsUp=0.5),
    'bookworm': k(0, FIST_UP, R(HIPS), L=(0.44, -0.34, 1.40), Lf=(0.05, -0.05, 0.99), Lt=(-0.9, 0.3, 0.1), Lpole=(0.75, 0.1, -0.7), Lindex=1, R=(-0.32, -0.36, 1.00), Rf=(0.85, -0.5, 0.05), Rt=(-0.1, -0.1, 0.98), Rcurl=0.6, chest=(-4, 0, 3), head=(-5, 6, 3), smile=0.8, mouthOpen=0.4, browsUp=0.9),
    'surfer': k(0, R(SIDE), L=(0.60, -0.34, 1.40), Lf=(-0.30, -0.10, 0.94), Lt=(0.90, 0.1, 0.35), Lpole=(0.7, 0.2, -0.7), Lcurl=1, Lpinky=1, Lthumb=1, chest=(-3, 6, 5), hips=(0, -7, 0), head=(-3, 9, 4), smile=1, mouthOpen=0.5, browsUp=0.4, footL=(0.08, 0, 0)),
    'wrestler': k(0, L=(0.60, -0.08, 1.52), Lf=(-0.75, 0.10, 0.62), Lt=(-0.3, 0.9, -0.2), Lpole=(0.9, 0.0, -0.25), Lcurl=1, R=(-0.60, -0.08, 1.52), Rf=(0.75, 0.10, 0.62), Rt=(0.3, 0.9, -0.2), Rpole=(-0.9, 0.0, -0.25), Rcurl=1, chest=(-5, 0, 5), head=(2, 0, -4), smile=0.9, mouthOpen=0.4, footL=(0.13, 0, 0), footR=(-0.13, 0, 0), toeL=(0, 0, 22), toeR=(0, 0, -22), pos=(0, 0, -0.03)),
    'chef': k(0, HIPS, R=(-0.40, -0.46, 1.34), Rf=(0.12, -0.10, 0.98), Rt=(0.85, -0.40, 0.2), Rpole=(-0.8, 0.0, -0.6), Rcurl=0.25, Rindex=0, Rthumb=0, chest=(-3, -5, -4), hips=(0, 5, 0), head=(-4, -9, -5), smile=1, mouthOpen=0.35, blink=0.7, browsUp=0.7),
    'cowboy': k(0, HIPS, R(HIPS), L=(0.42, -0.20, 0.78), R=(-0.42, -0.20, 0.78), Lthumb=1, Rthumb=1, Lcurl=0.8, Rcurl=0.8, chest=(-6, 5, 6), hips=(0, -7, -4), head=(1, 6, -4), smile=0.3, footL=(0.13, 0, 0), footR=(-0.08, 0, 0), toeL=(0, 0, 28)),
    'punk': k(0, FIST_UP, R(HIPS), L=(0.64, -0.26, 1.64), chest=(-4, 8, 8), hips=(0, -8, -4), head=(-5, 6, 8), smile=0.9, mouthOpen=0.45, browsDown=0.5, footL=(0.12, 0, 0), footR=(-0.08, 0, 0)),
    'astronaut': k(0, SIDE, R=(-0.485, -0.42, 1.80), Rf=(0.80, 0.0, 0.58), Rt=(-0.1, -0.9, -0.1), Rpole=(-0.95, 0.0, -0.2), Rcurl=0.05, RHead=1, L=(0.50, -0.02, 0.72), chest=(-6, 0, 0), head=(-3, 0, 3), smile=1, mouthOpen=0.4, browsUp=0.6, footL=(-0.03, 0, 0), footR=(0.03, 0, 0)),
    'hippie': k(0, R(HIPS), L=(0.52, -0.36, 1.44), Lf=(0.08, -0.12, 0.98), Lt=(-0.9, 0.3, 0.2), Lpole=(0.7, 0.1, -0.7), Lcurl=1, Lindex=1, Lmiddle=1, chest=(-2, 6, 4), hips=(0, -8, 0), head=(-3, 11, 3), smile=1, mouthOpen=0.3, browsUp=0.4, footL=(0.08, 0, 0), toeR=(10, 0, -18)),
    'coach': k(0, HIPS, R=(-0.40, -0.62, 1.16), Rf=(0.22, -0.97, 0.02), Rt=(0.55, 0.05, 0.85), Rpole=(-0.8, 0.1, -0.5), Rcurl=1, Rindex=1, chest=(7, 0, 10), hips=(0, 4, 4), head=(3, 5, -8), mouthOpen=0.85, browsDown=0.7, footL=(0.11, 0, 0), footR=(-0.09, 0, 0)),
}
MIX_POSES = ['Answered:0.4', 'Correct:0.92', 'Win:0', 'Win:1.5', 'granny', 'surfer', 'bookworm', 'wrestler']


# -- interpolation: monotone cubic per channel (flat at extremes, no stray overshoot) ------------
def sampler(times, values, period=None):
    x, y = np.asarray(times, float), np.asarray(values, float).reshape(len(times), -1)
    if len(x) == 1:
        return lambda t: y[0]
    if period:
        x, y = np.concatenate([x - period, x, x + period]), np.concatenate([y, y, y])
    h = np.diff(x)[:, None]
    d = np.diff(y, axis=0) / h
    m = np.zeros_like(y)
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    with np.errstate(divide='ignore', invalid='ignore'):
        m[1:-1] = np.where(d[:-1] * d[1:] > 0, (w1 + w2) / (w1 / d[:-1] + w2 / d[1:]), 0)

    def at(t):
        i = int(np.clip(np.searchsorted(x, t, 'right') - 1, 0, len(x) - 2))
        s, H = np.clip((t - x[i]) / h[i, 0], 0, 1), h[i, 0]
        return ((1 + 2 * s) * (1 - s) ** 2) * y[i] + s * (1 - s) ** 2 * H * m[i] + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * H * m[i + 1]
    return at


def channels(clip):
    """`base` is the pose a one-shot leaves from and returns to (default: at the desk); `hold` keeps its last key instead"""
    out = {}
    for name, rest in clip.get('base', IDLE).items():
        keys = [(t, c[name]) for t, c in clip['keys'] if name in c]
        if not clip.get('loop'):
            if not keys or keys[0][0] > 0:
                keys.insert(0, (0.0, rest))
            if keys[-1][0] < clip['dur'] and not clip.get('hold'):
                keys.append((clip['dur'], rest))
        keys = keys or [(0.0, rest)]
        out[name] = sampler([a for a, _ in keys], [b for _, b in keys], clip['dur'] if clip.get('loop') else None)
    return out


def pose_at(clip, ch, t):
    if clip.get('loop'):
        t = t % clip['dur']
    p = {n: np.array(f(t), float) for n, f in ch.items()}
    for n, f in clip.get('add', {}).items():
        p[n] = p[n] + np.atleast_1d(f(t))
    if 'fn' in clip:  # locomotion: the feet follow an exact path instead of keys
        p.update({n: np.atleast_1d(np.asarray(v, float)) for n, v in clip['fn'](t).items()})
    return p


def follow_through(clip, ch, frames):
    pts = {'top': ('head', V(0, 0.05, 2.60)), 'low': ('head', V(0, 0.25, 1.40))}
    tracks = {n: [] for n in pts}
    for t in frames:
        D, X = solve(pose_at(clip, ch, t))
        for n, (b, q) in pts.items():
            tracks[n].append((X[b] + D[b] @ (q - REST[b]), D[b]))
    out = [dict() for _ in frames]
    loop, fps = clip.get('loop'), clip.get('fps', FPS)
    for n, tr in tracks.items():
        N = len(tr) - 1 if loop else len(tr)
        pos = np.array([a for a, _ in tr[:N]])
        x, v = np.zeros(3), np.zeros(3)
        stiff, damp, gain, lim = (240, 9, 90, 11) if n == 'top' else (110, 7, 75, 12)
        for _lap in range(3 if loop else 1):
            for i in range(N):
                a, b, c = (pos[(i + o) % N] if loop else pos[int(np.clip(i + o, 0, N - 1))] for o in (-1, 0, 1))
                acc = np.clip((a - 2 * b + c) * fps * fps, -40, 40)
                for _ in range(8):
                    v += (-stiff * x - damp * v - acc) / fps / 8
                    x += v / fps / 8
                loc = tr[i][1].T @ x * gain
                sign = 1 if n == 'top' else -1  # tall hair stands, long hair hangs
                out[i][n] = np.clip((-loc[1] * sign, loc[0] * sign), -lim, lim)
        for i in range(N, len(tr)):
            out[i][n] = out[0][n]
    return out


def bake(name):
    """-> times, {bone: (n, 4) local quaternions}, {bone: (n, 3) local translations that move}, (n, morphs), (n,) squash"""
    clip = CLIPS[name]
    ch = channels(clip)
    fps = clip.get('fps', FPS)
    frames = [i / fps for i in range(round(clip['dur'] * fps) + 1)]
    springs = follow_through(clip, ch, frames)
    rots, locs, face, squash = {}, {}, [], []
    for t, s in zip(frames, springs):
        p = pose_at(clip, ch, t)
        D, X = solve(p, s)
        for b, par in PARENT.items():
            pd, px, pr = (D[par], X[par], REST[par]) if par else (np.eye(3), np.zeros(3), np.zeros(3))
            q = quat(pd.T @ D[b])
            track = rots.setdefault(b, [])
            track.append(-q if track and q @ track[-1] < 0 else q)
            locs.setdefault(b, []).append(pd.T @ (X[b] - px))
        face.append([float(np.clip(p[m][0], 0, 1.1)) for m in MORPHS])
        squash.append(float(p['squash'][0]))
    locs = {b: np.array(v) for b, v in locs.items() if np.abs(np.array(v) - v[0]).max() > 1e-4 or np.abs(v[0] - (REST[b] - (REST[PARENT[b]] if PARENT[b] else 0))).max() > 1e-4}
    return np.array(frames), {b: np.array(v) for b, v in rots.items()}, locs, np.array(face), np.array(squash)


def still(spec):
    """'Clip:seconds' or a portrait name -> pose"""
    if ':' in spec:
        name, t = spec.split(':')
        return pose_at(CLIPS[name], channels(CLIPS[name]), float(t))
    return {n: np.atleast_1d(np.asarray(v, float)) for n, v in {**IDLE, **POSES[spec][1]}.items()}
