"""The one skeleton every contestant shares, and the skin-weight recipes.

Same proportions and axes as the host (tools/presenter): metres-ish, z up, facing -y, feet on z=0, +x is THEIR left.
Bones carry a position only; their rest orientation is the world's, which keeps the runtime and the exporter trivial.
"""
import numpy as np
from sdf import V, mirror, smoothstep as ss, spline

SIDES = (('L', 1), ('R', -1))
ARM_DIR = V(np.cos(np.radians(38)), 0, -np.sin(np.radians(38)))
ARM_UP = V(np.sin(np.radians(38)), 0, np.cos(np.radians(38)))  # back of the hand
SHOULDER = V(0.335, 0.0, 1.205)
UPPER, FORE = 0.33, 0.31
ELBOW = SHOULDER + ARM_DIR * UPPER
WRIST = ELBOW + ARM_DIR * FORE
HIP, KNEE, ANKLE = V(0.155, 0, 0.58), V(0.16, -0.01, 0.335), V(0.165, 0.01, 0.10)
EYE = V(0.150, -0.355, 1.885)
NECK_TOP = V(0, 0.01, 1.45)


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

BONES = {  # name: (parent, rest position)
    'root': (None, V(0, 0, 0)), 'hips': ('root', V(0, 0, 0.62)), 'spine': ('hips', V(0, 0, 0.78)),
    'chest': ('spine', V(0, 0, 0.98)), 'neck': ('chest', V(0, 0.01, 1.32)), 'head': ('neck', NECK_TOP),
    'hairTop': ('head', V(0, 0.02, 2.22)),   # springy: tall hair, plumes, antennas
    'hairLow': ('head', V(0, 0.16, 1.86)),   # springy: long hair, tails
}
for s, m in SIDES:
    F = V(m, 1, 1)
    BONES[f'eye_{s}'] = ('head', (EYE + V(0, 0.2, 0)) * F)
    BONES[f'clav_{s}'] = ('chest', V(0.07, 0, 1.24) * F)
    BONES[f'uarm_{s}'] = (f'clav_{s}', SHOULDER * F)
    BONES[f'fore_{s}'] = (f'uarm_{s}', ELBOW * F)
    BONES[f'hand_{s}'] = (f'fore_{s}', WRIST * F)
    for f, (a, b, _) in FINGERS.items():
        BONES[f'{f}1_{s}'] = (f'hand_{s}', hand_point(*a) * F)
        BONES[f'{f}2_{s}'] = (f'{f}1_{s}', hand_point(*b) * F)
    BONES[f'thigh_{s}'] = ('hips', HIP * F)
    BONES[f'shin_{s}'] = (f'thigh_{s}', KNEE * F)
    BONES[f'foot_{s}'] = (f'shin_{s}', ANKLE * F)
    BONES[f'toe_{s}'] = (f'foot_{s}', V(0.17, -0.12, 0.045) * F)
NAMES = list(BONES)
PARENT = {n: b[0] for n, b in BONES.items()}
REST = {n: b[1] for n, b in BONES.items()}

# -- trunk profile: every top and bottom is this surface grown by a few centimetres -------
#        z     rx     ry     cy
TRUNK = spline(np.array([(0.36, 0.270, 0.215, 0.000), (0.46, 0.312, 0.238, 0.000), (0.58, 0.322, 0.250, 0.000), (0.70, 0.312, 0.252, -0.010),
                         (0.80, 0.310, 0.254, -0.016), (0.92, 0.326, 0.256, -0.014), (1.05, 0.346, 0.250, -0.004), (1.16, 0.350, 0.235, 0.002),
                         (1.25, 0.312, 0.210, 0.008), (1.32, 0.230, 0.185, 0.012), (1.38, 0.160, 0.160, 0.015), (1.46, 0.120, 0.130, 0.015)]), 8)


def torso(P, grow=0.0, p=2.35):
    rx, ry, cy = (np.interp(P[:, 2], TRUNK[:, 0], TRUNK[:, i]) for i in (1, 2, 3))
    q = ((np.abs(P[:, 0]) / rx) ** p + (np.abs(P[:, 1] - cy) / ry) ** p) ** (1 / p)
    return (q - 1) * np.minimum(rx, ry) * 0.96 - grow


# -- weights ---------------------------------------------------------------------------
def rigid(bone):
    return lambda P: {bone: np.ones(len(P))}


def trunk_w(P):
    z = P[:, 2]
    chest = ss(0.86, 1.06, z)
    hips = 1 - ss(0.62, 0.86, z)
    return {'hips': hips, 'spine': 1 - hips - chest, 'chest': chest}


def along_arm(P):
    return (mirror(P) - SHOULDER) @ ARM_DIR


def off_arm(P):
    """distance to the arm's axis"""
    q = mirror(P) - SHOULDER
    s = np.clip(q @ ARM_DIR, 0, UPPER + FORE)
    return np.linalg.norm(q - s[:, None] * ARM_DIR, axis=1)


def garment_w(P):
    s = along_arm(P)
    side = ss(-0.02, 0.055, torso(P, 0.03) - np.maximum(off_arm(P) - 0.12, -0.05))
    A = ss(-0.10, 0.09, s) * side
    fore = ss(UPPER - 0.095, UPPER + 0.095, s)
    clav = (1 - A) * ss(0.20, 0.36, np.abs(P[:, 0])) * ss(1.02, 1.22, P[:, 2]) * 0.7
    w = {k: x * (1 - A - clav) for k, x in trunk_w(P).items()}
    for n, m in SIDES:
        on = P[:, 0] * m > 0
        w[f'clav_{n}'], w[f'uarm_{n}'], w[f'fore_{n}'] = clav * on, A * (1 - fore) * on, A * fore * on
    return w


def leg_w(P):
    z = P[:, 2]
    hips = ss(0.44, 0.62, z)
    shin = ss(KNEE[2] + 0.06, KNEE[2] - 0.07, z)
    w = {'hips': hips}
    for n, m in SIDES:
        on = ss(-0.03, 0.03, P[:, 0] * m)
        w[f'thigh_{n}'], w[f'shin_{n}'] = (1 - hips) * (1 - shin) * on, (1 - hips) * shin * on
    return w


def foot_w(P):
    toe = ss(-0.07, -0.16, P[:, 1])
    shin = ss(0.13, 0.20, P[:, 2])
    w = {}
    for n, m in SIDES:
        on = (P[:, 0] * m > 0).astype(float)
        w[f'foot_{n}'], w[f'toe_{n}'], w[f'shin_{n}'] = on * (1 - toe) * (1 - shin), on * toe * (1 - shin), on * shin
    return w


def head_w(P):
    w = ss(1.36, 1.47, P[:, 2] + 0.25 * np.clip(-P[:, 1] - 0.1, 0, 0.3))
    return {'head': w, 'neck': 1 - w}
