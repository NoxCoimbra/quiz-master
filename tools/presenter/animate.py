"""Hand-keyed clips for Doutor Perguntas.

Poses are written in body terms (hips/chest/head angles in degrees, wrist targets,
finger curls, face sliders) and turned into bone transforms by a small FK/IK
solver; the quiff and tie follow through with a damped spring.

Angles are (pitch, roll, yaw): +pitch = bow forward, +roll = tilt to HIS left,
+yaw = turn to HIS left. Hand targets are chest-space rest coordinates of the wrist
(x>0 is his left, -y is forward) - or head-space where `XHead` is 1.
"""
import bpy
import numpy as np
from character import ANKLE, ARM_DIR, ARM_UP, BONES, FINGERS, HIP, KNEE, SHOULDER, WRIST, ELBOW, V
from mathutils import Matrix, Quaternion, Vector

FPS = 24
MORPHS = ('mouthOpen', 'smile', 'frown', 'mouthNarrow', 'blink', 'browsUp', 'browsDown')

IDLE = dict(
    pos=(0, 0, 0), spin=0, hips=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), eyes=(0, 0),
    shrug=(0, 0),
    # left hand: microphone at chest height; right hand: cards by the hip
    L=(0.34, -0.27, 1.00), Lf=(-0.62, -0.72, 0.25), Lt=(-0.25, -0.10, 0.95), Lpole=(0.55, 0.45, -0.7), Lcurl=0.92, Lpoint=0, LHead=0,
    R=(-0.50, -0.10, 0.76), Rf=(0.10, -0.42, -0.90), Rt=(0.30, -0.88, 0.42), Rpole=(-0.7, 0.7, -0.2), Rcurl=0.72, Rpoint=0, RHead=0,
    cards=1, mic=1,
    footL=(0.03, 0, 0), footR=(-0.03, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12),
    **{m: 0 for m in MORPHS}, 
)
IDLE['smile'] = 0.35

# reusable hand shapes: wrist, fingers, thumb
MIC_MOUTH = dict(L=(0.215, -0.475, 1.165), Lf=(-0.80, -0.50, -0.10), Lt=(-0.38, 0.12, 0.90), Lpole=(0.75, 0.2, -0.6))
READ = dict(R=(-0.235, -0.435, 1.13), Rf=(0.92, -0.20, 0.22), Rt=(-0.10, -0.32, 0.94), Rpole=(-0.75, 0.2, -0.6), Rcurl=0.72, Rpoint=0)
POINT_CAM = dict(R=(-0.40, -0.60, 1.18), Rf=(0.12, -0.99, 0.02), Rt=(0.55, 0.05, 0.85), Rpole=(-0.8, 0.1, -0.5), Rcurl=0.95, Rpoint=1)
OPEN_R = dict(R=(-0.60, -0.36, 1.06), Rf=(-0.55, -0.72, 0.42), Rt=(-0.72, 0.62, 0.15), Rpole=(-0.5, 0.5, -0.7))


def k(t, *shapes, **channels):
    out = {}
    for s in shapes:
        out.update(s)
    out.update(channels)
    return t, out


def beat(*pairs):
    return pairs


sin = lambda t, period, phase=0.0: np.sin(2 * np.pi * (t / period + phase))


def window(t, a, b, soft=0.25):
    """0 -> 1 at a, back to 0 at b"""
    return float(np.clip((t - a) / soft, 0, 1) * np.clip((b - t) / soft, 0, 1))


# -- locomotion: the same gait as the contestants' (tools/players/moves.py) --------------
STROLL_UP = dict(R=(-0.47, -0.34, 0.88), Rf=(0.05, -0.72, -0.68), Rt=(0.35, -0.60, 0.70), Rpole=(-0.7, 0.6, -0.3))
STROLL_BACK = dict(R=(-0.55, 0.12, 0.81), Rf=(-0.10, -0.05, -0.98), Rt=(0.30, -0.95, 0.05), Rpole=(-0.6, 0.8, 0.0))
JOG_UP = dict(R=(-0.32, -0.42, 1.12), Rf=(0.35, -0.65, 0.65), Rt=(0.10, 0.70, 0.70), Rpole=(-0.75, 0.40, -0.60))
JOG_BACK = dict(R=(-0.52, 0.12, 0.92), Rf=(-0.05, -0.72, -0.62), Rt=(0.15, -0.60, 0.78), Rpole=(-0.55, 0.85, 0.10))


def cycle(T, contact, front, back, lift, roll, strike, width, *, lean, bob, hip, twist, sway, nod, arms, face, laps=1, top=None):
    """Feet: straight back at constant speed while planted, a tangent-matched arc while they swing."""
    speed = (front + back) / (contact * T)
    swing = (1 - contact) * T

    def foot(phase):
        phase %= 1
        if phase < contact:
            u = phase / contact
            return -front + (front + back) * u, 0.0, strike * (1 - min(1, u / 0.22)) + roll * max(0, (u - 0.62) / 0.38) ** 1.6
        u = (phase - contact) / (1 - contact)
        m = speed * swing
        y = (2 * u**3 - 3 * u**2 + 1) * back + (u**3 - 2 * u**2 + u) * m + (3 * u**2 - 2 * u**3) * -front + (u**3 - u**2) * m
        toe = roll * (1 - u) ** 1.2 * (1 + 1.1 * np.sin(np.pi * min(1, u * 1.7))) + strike * max(0, (u - 0.55) / 0.45)
        return y, lift * np.sin(np.pi * u ** 0.72) ** 1.25, toe

    def pose(t):
        a = t / T
        w = 2 * np.pi * (a - contact * 0.5)  # 0 when the left foot passes under the body
        c = np.cos(2 * np.pi * a)            # 1 when the left foot is in front
        drop, bounce, high = bob
        out = dict(pos=(sway * np.cos(w), 0, drop + bounce * np.cos(2 * (w - high * np.pi))),
                   hips=(lean * 0.4, -hip * np.cos(w), -twist * 0.6 * c), spine=(lean * 0.3, 0, twist * 0.4 * c),
                   chest=(lean * 0.3, hip * 0.6 * np.cos(w), twist * c), head=(-lean * 0.75 + nod * np.sin(2 * w), 0, -twist * 0.7 * c), **face)
        for side, m, phase in (('L', 1, a), ('R', -1, a + 0.5)):
            y, z, toe = foot(phase)
            out[f'foot{side}'], out[f'toe{side}'] = (width * m, y, z), (toe, 0, 6 * m)
        if arms:  # the right arm swings with the left foot; the microphone stays at his chest
            u = 0.5 + 0.5 * np.cos(2 * np.pi * (a - 0.03))
            ahead, behind = arms
            out.update({n: np.asarray(behind[n], float) * (1 - u) + np.asarray(ahead[n], float) * u for n in ahead})
            out['R'] = out['R'] + (-0.07 * np.sin(np.pi * u), 0, 0)
        if top:
            out.update(top(t))
        return out
    return dict(dur=T * laps, loop=True, keys=[k(0)], fn=pose, speed=round(speed, 4))


CLIPS = {
    # breathing, weight shift, a glance around
    'Idle': dict(dur=4.0, loop=True, keys=[
        k(0, pos=(0.018, 0, 0), hips=(0, 1.6, 2), chest=(0, -2.0, -2), head=(0, 2, 5), eyes=(5, 0)),
        k(1.0, L=(0.345, -0.275, 1.012), head=(-2, 1, 3), browsUp=0.0),
        k(2.0, pos=(-0.018, 0, 0), hips=(0, -1.6, -2), chest=(0, 2.0, 2), head=(1, -3, -6), eyes=(-6, 0), browsUp=0.25),
        k(3.0, L=(0.335, -0.265, 0.995), head=(-1, -1, -3), browsUp=0.05)],
        add=dict(spine=lambda t: (1.2 * sin(t, 2), 0, 0), shrug=lambda t: (1.5 * sin(t, 2, -0.1),) * 2, R=lambda t: (0, 0.006 * sin(t, 2), 0.008 * sin(t, 2, -0.1)))),

    # mic up, free hand punctuating
    'Talk': dict(dur=4.0, loop=True, keys=[
        k(0.0, MIC_MOUTH, OPEN_R, hips=(0, 0, 4), chest=(2, 0, 5), head=(3, -3, 4), smile=0.45, browsUp=0.1, pos=(0.01, 0, 0)),
        k(0.45, R=(-0.60, -0.40, 1.20), head=(-5, 2, 6), browsUp=0.85),
        k(0.65, R=(-0.57, -0.46, 0.99), head=(8, 2, 5), browsUp=0.3, chest=(6, 0, 4)),
        k(1.15, R=(-0.62, -0.36, 1.14), head=(-2, -2, 0), browsUp=0.6, chest=(1, 2, 0)),
        k(1.35, R=(-0.56, -0.46, 0.98), head=(7, -3, -2), chest=(5, 1, -2)),
        k(1.9, R=(-0.36, -0.40, 0.98), Rf=(0.35, -0.9, 0.2), Rt=(-0.4, 0.05, 0.9), hips=(0, 0, -5), chest=(1, -2, -6), head=(-3, 5, -8), browsUp=0.2, pos=(-0.02, 0, 0), smile=0.7),
        k(2.45, R=(-0.72, -0.30, 1.22), Rf=(-0.75, -0.45, 0.45), Rt=(-0.55, 0.75, 0.2), chest=(-3, 3, -9), head=(-7, 6, -4), browsUp=1.0),
        k(2.75, R=(-0.74, -0.28, 1.17), head=(3, 4, -6), browsUp=0.5),
        k(3.3, OPEN_R, R=(-0.56, -0.44, 1.02), chest=(4, 0, 0), head=(6, -2, 3), browsUp=0.0, smile=0.4),
        k(3.6, R=(-0.58, -0.42, 1.08), head=(0, -4, 5))]),

    # crouch, leap into a wide "welcome!", sweep the arm across, settle
    'Intro': dict(dur=3.4, keys=[
        k(0.0),
        k(0.32, footL=(0.03, 0, 0), footR=(-0.03, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12), pos=(0, 0.02, -0.085), spine=(10, 0, 0), chest=(9, 0, 0), head=(12, 0, 0), L=(0.22, -0.34, 0.92), R=(-0.24, -0.34, 0.90), Rf=(0.6, -0.7, -0.3), Rt=(0.2, -0.2, 0.9),
          cards=1, blink=0.5, browsDown=0.4, smile=0.3),
        k(0.62, pos=(0, 0, 0.13), spine=(-7, 0, 0), chest=(-9, 0, 0), head=(-10, 0, 0), L=(0.80, -0.16, 1.56), Lf=(0.45, -0.30, 0.85), Lt=(-0.70, -0.25, 0.65), Lpole=(0.3, 0.6, -0.7),
          R=(-0.80, -0.16, 1.56), Rf=(-0.70, -0.25, 0.68), Rt=(-0.70, 0.25, 0.65), Rpole=(-0.3, 0.6, -0.7), Rcurl=0.35,
          footL=(0.09, 0, 0.10), footR=(-0.09, 0, 0.10), toeL=(28, 0, 14), toeR=(28, 0, -14), browsUp=1, browsDown=0, smile=1, mouthOpen=0.75, blink=0, shrug=(8, 8)),
        k(0.84, pos=(0, 0, -0.05), chest=(-4, 0, 0), head=(-4, 0, 0), footL=(0.09, 0, 0), footR=(-0.09, 0, 0), toeL=(0, 0, 14), toeR=(0, 0, -14)),
        k(1.05, pos=(0, 0, 0.0), spine=(-6, 0, 0), chest=(-8, 0, 4), head=(-8, 5, 5), L=(0.84, -0.18, 1.50), R=(-0.84, -0.18, 1.50), mouthOpen=0.55),
        k(1.45, chest=(-7, 0, -4), head=(-7, -6, -6), L=(0.82, -0.2, 1.55), R=(-0.82, -0.2, 1.55), mouthOpen=0.7),
        k(1.85, chest=(-2, 0, -12), hips=(0, 0, -4), head=(-2, -6, -2), R=(-0.68, -0.30, 1.45), Rf=(-0.6, -0.5, 0.6), L=(0.42, -0.40, 1.12), Lf=(-0.7, -0.65, 0.1), Lt=(-0.3, 0, 0.95), mouthOpen=0.3),
        k(2.30, chest=(7, 0, 12), hips=(0, 0, 6), spine=(5, 0, 0), head=(4, 6, -6), R=(-0.12, -0.58, 1.02), Rf=(0.45, -0.85, 0.2), Rt=(-0.55, -0.25, 0.8), L=(0.36, -0.36, 1.08), mouthOpen=0.45, browsUp=0.7, Rcurl=0.5),
        k(2.60, R=(-0.10, -0.58, 1.00), head=(5, 7, -6), blink=0),
        k(3.4, footL=(0.03, 0, 0), footR=(-0.03, 0, 0))]),

    # reads the card, looks up, points at the audience
    'Ask': dict(dur=3.6, keys=[
        k(0.0),
        k(0.18, READ, R=(-0.40, -0.25, 0.86), head=(-4, 0, 0), browsUp=0.3),
        k(0.50, READ, MIC_MOUTH, R=(-0.235, -0.435, 1.17), chest=(3, 0, -5), head=(17, -3, -9), eyes=(-6, -12), browsUp=0.0, browsDown=0.2, mouthOpen=0.1, smile=0.1),
        k(0.70, R=(-0.235, -0.435, 1.13)),
        k(1.10, head=(18, -3, -4), eyes=(4, -12), mouthOpen=0.25),
        k(1.45, head=(18, -3, -9), eyes=(-6, -14), mouthOpen=0.1, browsDown=0.1),
        k(1.70, R=(-0.32, -0.30, 1.10), Rf=(0.6, -0.7, 0.3), Rt=(-0.2, -0.1, 0.95), Rcurl=0.95, Rpoint=0.4, chest=(-4, 0, -12), head=(-8, 4, 0), eyes=(0, 0), browsUp=0.9, browsDown=0, blink=0.0, smile=0.3),
        k(1.92, POINT_CAM, R=(-0.38, -0.665, 1.20), chest=(8, 0, 9), hips=(0, 0, 5), head=(6, 7, -13), pos=(0, -0.03, -0.02), browsUp=0.75, smile=0.7, mouthOpen=0.35),
        k(2.10, POINT_CAM, chest=(6, 0, 7), head=(4, 7, -11)),
        k(2.70, POINT_CAM, R=(-0.39, -0.61, 1.20), chest=(6, 0, 6), head=(3, 9, -10), hips=(0, 0, 5), pos=(0, -0.03, -0.02), browsUp=0.95, smile=0.8, mouthOpen=0.1),
        k(3.6)]),

    # strokes his chin, then checks the watch
    'Think': dict(dur=6.0, loop=True, keys=[
        k(0.0, R=(-0.125, -0.475, 1.215), Rf=(0.42, 0.10, 0.88), Rt=(-0.82, 0.30, 0.42), Rpole=(-0.6, -0.1, -0.8), Rcurl=0.42, cards=0, RHead=0,
          L=(0.20, -0.36, 0.93), Lf=(-0.85, -0.5, 0.05), Lt=(-0.2, -0.45, 0.85), chest=(2, 2, -5), head=(-5, 8, -10), eyes=(-12, 12), smile=0.05, frown=0.15, browsUp=0.55, browsDown=0.0, hips=(0, 2, 0), pos=(0.02, 0, 0)),
        k(1.6, head=(-7, 9, -5), eyes=(8, 12), browsUp=0.8),
        k(3.0, head=(-5, 7, -10), eyes=(-10, 10), browsUp=0.5, L=(0.20, -0.36, 0.93), Lf=(-0.85, -0.5, 0.05), Lt=(-0.2, -0.45, 0.85), chest=(2, 2, -5), frown=0.15, browsDown=0, mouthNarrow=0.0),
        k(3.45, L=(0.02, -0.50, 1.13), Lf=(-0.95, -0.25, 0.05), Lt=(-0.22, -0.90, 0.25), Lpole=(0.85, 0.1, -0.2), chest=(4, 0, 7), head=(15, -4, 7), eyes=(6, -14), browsUp=0.1, browsDown=0.3, frown=0.35),
        k(4.4, L=(0.02, -0.50, 1.15), head=(17, -3, 8), eyes=(4, -14), browsDown=0.35),
        k(4.75, L=(0.05, -0.47, 1.06), head=(-6, -3, 2), eyes=(0, 4), browsUp=1.0, browsDown=0, mouthNarrow=0.8, frown=0.0),
        k(5.3, head=(-3, 6, -6), browsUp=0.7, mouthNarrow=0.6)],
        add=dict(R=lambda t: (0.012 * sin(t, 1), -0.012 * sin(t, 1), 0.026 * sin(t, 1)), Rcurl=lambda t: 0.10 * sin(t, 1, 0.2), spine=lambda t: (sin(t, 3), 0, 0))),

    # double fist pump
    'Correct': dict(dur=2.6, keys=[
        k(0.0),
        k(0.24, footL=(0.03, 0, 0), footR=(-0.03, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12), pos=(0, 0, -0.10), spine=(9, 0, 0), chest=(8, 0, 10), head=(8, 0, -4), R=(-0.42, -0.30, 0.86), Rf=(0.3, -0.9, 0.1), Rt=(-0.3, 0, 0.9), Rcurl=1, cards=0, L=(0.36, -0.30, 0.92), browsUp=0.8, smile=0.8, mouthOpen=0.3),
        k(0.50, pos=(0, 0, 0.17), spine=(-6, 0, 0), chest=(-8, -6, -10), head=(-10, -6, 0), R=(-0.62, -0.22, 1.74), Rf=(0.10, 0.15, 0.98), Rt=(0.75, -0.55, 0.1), Rpole=(-0.8, -0.2, -0.5), Rcurl=1,
          L=(0.52, -0.30, 1.05), footL=(0.05, 0, 0.17), footR=(-0.05, 0.04, 0.20), toeL=(30, 0, 12), toeR=(38, 0, -12), smile=1, mouthOpen=1, browsUp=1, shrug=(0, 14)),
        k(0.74, pos=(0, 0, -0.07), chest=(3, 0, -2), footL=(0.05, 0, 0), footR=(-0.05, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12), head=(4, 0, 0), R=(-0.46, -0.32, 1.42), mouthOpen=0.6),
        k(0.95, R=(-0.44, -0.40, 1.08), Rf=(0.25, -0.35, 0.9), Rt=(0.6, -0.6, -0.1), pos=(0, 0, -0.03), chest=(6, 0, 8), head=(6, 4, 0), shrug=(0, 0)),
        k(1.18, R=(-0.61, -0.22, 1.71), Rf=(0.10, 0.12, 0.98), Rt=(0.75, -0.55, 0.1), pos=(0, 0, 0.02), chest=(-7, -5, -8), head=(-9, -7, 0), mouthOpen=0.9, shrug=(0, 12)),
        k(1.42, R=(-0.44, -0.40, 1.12), Rf=(0.25, -0.35, 0.9), pos=(0, 0, -0.035), chest=(5, 0, 7), head=(7, 4, 0), shrug=(0, 0)),
        k(1.66, R=(-0.60, -0.24, 1.66), Rf=(0.10, 0.12, 0.98), pos=(0, 0, 0.0), chest=(-6, -4, -8), head=(-8, -8, 0), mouthOpen=0.7),
        k(1.95, R=(-0.58, -0.26, 1.58), cards=0, head=(-4, -8, 2), smile=1, browsUp=0.8, mouthOpen=0.4),
        k(2.6, footL=(0.03, 0, 0), footR=(-0.03, 0, 0), smile=0.7)]),

    # wince, slow head shake, facepalm
    'Wrong': dict(dur=3.4, keys=[
        k(0.0),
        k(0.16, head=(-4, 0, 0), browsUp=0.9, smile=0, mouthOpen=0.35, chest=(-3, 0, 0)),
        k(0.40, pos=(0, 0.04, -0.04), spine=(-3, 0, 0), chest=(8, 0, -8), head=(6, -11, -16), shrug=(16, 16), browsUp=0, browsDown=1, blink=1, frown=0.9, mouthOpen=0.15,
          L=(0.36, -0.30, 1.10), R=(-0.42, -0.30, 1.04), Rf=(-0.2, -0.6, 0.75), Rt=(-0.7, 0.55, 0.3), smile=0),
        k(0.85, shrug=(12, 12), head=(7, -10, -14), blink=0.9),
        k(1.10, head=(9, -2, 15), shrug=(4, 4), blink=0.2, browsUp=0.4, browsDown=0.3, mouthOpen=0),
        k(1.35, head=(10, 2, -15)), k(1.60, head=(11, 0, 12), R=(-0.40, -0.36, 1.10), Rf=(0, -0.3, 0.9), Rt=(-0.8, 0.5, 0.1), cards=0.0, Rcurl=0.3),
        k(1.98, pos=(0, 0, -0.05), chest=(8, 0, 4), spine=(6, 0, 0), head=(23, -3, -4), RHead=1, R=(-0.200, -0.575, 1.790), Rf=(0.50, 0.10, 0.86), Rt=(-0.80, 0.15, 0.50), Rpole=(-0.8, -0.2, -0.6), Rcurl=0.12,
          blink=1, browsUp=0, browsDown=0.6, frown=0.8, shrug=(0, 8), L=(0.40, -0.18, 0.86)),
        k(2.20, head=(25, -3, 3), RHead=1), k(2.40, head=(25, -3, -5)), k(2.62, head=(24, -3, 0), RHead=1, R=(-0.200, -0.575, 1.780), frown=0.7, blink=1, browsDown=0.5, cards=0, shrug=(0, 8), spine=(6, 0, 0), chest=(8, 0, 4)),
        k(3.0, RHead=0, R=(-0.45, -0.38, 1.05), Rf=(0, -0.6, 0.3), Rt=(-0.3, -0.3, 0.8), Rcurl=0.6, cards=0, blink=0.1, head=(8, -3, 2), frown=0.5),
        k(3.4, frown=0.25, smile=0.05)]),

    # one good laugh: throws his head back, doubles over, recovers
    'Laugh': dict(dur=3.2, keys=[
        k(0.0),
        k(0.35, POINT_CAM, R=(-0.44, -0.58, 1.14), cards=0, L=(0.24, -0.37, 0.90), Lf=(-0.85, -0.5, 0), Lt=(-0.4, -0.3, 0.8), spine=(-5, 0, 0), chest=(-7, 0, 8), head=(-9, 7, -8), smile=1, mouthOpen=0.65, browsUp=0.7, blink=0.0),
        k(0.95, R=(-0.43, -0.60, 1.16), Rpoint=1, head=(-12, 4, -4), spine=(-8, 0, 0), chest=(-9, 0, 3), blink=0.7),
        k(1.45, R=(-0.20, -0.36, 0.82), Rf=(0.85, -0.45, 0.0), Rt=(0.3, -0.2, 0.9), Rcurl=0.4, Rpoint=0, cards=0, pos=(0, 0.05, -0.05), spine=(14, 0, 0), chest=(14, 0, -4), head=(6, -5, 4), blink=1, mouthOpen=0.9, L=(0.24, -0.37, 0.90), Lf=(-0.85, -0.5, 0), Lt=(-0.4, -0.3, 0.8)),
        k(2.15, spine=(11, 0, 0), chest=(11, 0, 4), head=(3, 5, -4), blink=0.9, pos=(0, 0.05, -0.045), mouthOpen=0.55, R=(-0.20, -0.36, 0.82), Rf=(0.85, -0.45, 0.0), Rt=(0.3, -0.2, 0.9), cards=0),
        k(3.2, smile=0.7)],
        add=dict(chest=lambda t: (2.0 * sin(t, 0.25) * window(t, 0.3, 2.6), 0, 0), shrug=lambda t: (4 * sin(t, 0.25) * window(t, 0.3, 2.6),) * 2,
                 head=lambda t: (2.0 * sin(t, 0.25, 0.2) * window(t, 0.3, 2.6), 0, 0))),

    # a confidence: leans in with the hand cupped, then opens up
    'Talk2': dict(dur=4.0, loop=True, keys=[
        k(0.0, MIC_MOUTH, R=(-0.40, -0.44, 1.10), Rf=(0.10, -0.80, 0.58), Rt=(-0.70, 0.35, 0.60), Rpole=(-0.6, 0.4, -0.7), Rcurl=0.55, hips=(0, 0, -5), chest=(5, 0, -6), head=(3, 4, -6), smile=0.45, browsUp=0.15, pos=(-0.015, 0, 0)),
        k(0.55, R=(-0.37, -0.50, 1.02), head=(7, 5, -8), chest=(8, 0, -7), browsUp=0.1),
        k(0.95, R=(-0.40, -0.46, 1.12), head=(-1, 5, -5), chest=(5, 0, -6), browsUp=0.6),
        k(1.35, R=(-0.38, -0.50, 1.01), head=(6, 3, -4), browsUp=0.2),
        k(1.95, R=(-0.66, -0.34, 1.12), Rf=(-0.70, -0.55, 0.45), Rt=(-0.60, 0.72, 0.2), Rpole=(-0.5, 0.5, -0.7), Rcurl=0.25, chest=(-3, 0, 4), hips=(0, 0, 3), head=(-6, -5, 6), browsUp=0.95, smile=0.75, pos=(0.015, 0, 0)),
        k(2.35, R=(-0.64, -0.36, 1.04), head=(3, -5, 7), browsUp=0.5),
        k(2.75, R=(-0.67, -0.33, 1.14), head=(-3, -6, 4), browsUp=0.85),
        k(3.35, R=(-0.46, -0.42, 1.02), Rf=(-0.15, -0.85, 0.40), Rt=(-0.75, 0.40, 0.45), Rcurl=0.4, chest=(4, 0, 0), hips=(0, 0, -1), head=(5, 0, 0), browsUp=0.2, smile=0.5)]),

    # hand on heart, then a flourish off to his right
    'Talk3': dict(dur=4.6, loop=True, keys=[
        k(0.0, MIC_MOUTH, R=(-0.225, -0.335, 1.06), Rf=(0.90, -0.10, 0.35), Rt=(-0.30, -0.30, 0.90), Rpole=(-0.75, 0.3, -0.6), Rcurl=0.15, cards=0, hips=(0, 0, 3), chest=(-1, 2, 4), head=(-2, 6, 3), browsUp=0.7, smile=0.6, pos=(0.015, 0, 0)),
        k(0.6, R=(-0.225, -0.340, 1.05), head=(5, 6, 5), browsUp=0.35, chest=(2, 2, 4)),
        k(1.1, R=(-0.225, -0.335, 1.06), head=(-3, 4, 0), browsUp=0.8),
        k(1.75, R=(-0.74, -0.28, 1.14), Rf=(-0.88, -0.35, 0.30), Rt=(-0.35, 0.90, 0.25), Rpole=(-0.4, 0.5, -0.75), Rcurl=0.1, hips=(0, 0, -5), chest=(0, -2, -11), head=(0, -4, -9), browsUp=0.6, smile=0.8, pos=(-0.02, 0, 0)),
        k(2.35, R=(-0.76, -0.24, 1.17), head=(5, -4, -5), browsUp=0.3),
        k(2.85, R=(-0.72, -0.30, 1.10), head=(-3, -2, 0), browsUp=0.7),
        k(3.6, R=(-0.46, -0.44, 1.06), Rf=(-0.10, -0.90, 0.40), Rt=(-0.80, 0.35, 0.45), Rcurl=0.35, hips=(0, 0, 0), chest=(5, 0, 0), head=(6, 2, 2), browsUp=0.15, smile=0.45, pos=(0, 0, 0))]),

    # reads the cue card, moves his lips, nods and puts it away
    'Card': dict(dur=3.4, keys=[
        k(0.0),
        k(0.45, READ, R=(-0.235, -0.435, 1.17), chest=(3, 0, -5), head=(16, -3, -8), eyes=(-6, -12), browsDown=0.25, smile=0.1),
        k(0.70, R=(-0.235, -0.435, 1.13)),
        k(1.15, head=(18, -3, -4), eyes=(6, -13)),
        k(1.55, head=(18, -2, -9), eyes=(-6, -14)),
        k(1.95, READ, R=(-0.235, -0.430, 1.14), head=(17, -2, -5), eyes=(5, -14), browsDown=0.0, browsUp=0.2),
        k(2.30, READ, R=(-0.250, -0.420, 1.12), chest=(1, 0, -3), head=(-4, 3, -2), eyes=(0, 0), browsUp=0.8, smile=0.55),
        k(2.55, head=(7, 2, 0), browsUp=0.4), k(3.4)]),

    # nudges the frame up with a finger
    'Glasses': dict(dur=2.2, keys=[
        k(0.0),
        k(0.55, R=(-0.385, -0.505, 1.630), Rf=(0.50, 0.12, 0.86), Rt=(-0.82, 0.20, 0.50), Rpole=(-0.85, -0.1, -0.5), Rcurl=0.95, Rpoint=1, RHead=1, cards=0, head=(5, 0, 5), chest=(1, 0, 4), blink=0.0, browsDown=0.3, smile=0.2),
        k(0.80, R=(-0.385, -0.505, 1.665), RHead=1, head=(-3, 0, 5), blink=0.9, browsDown=0, browsUp=0.6),
        k(1.10, R=(-0.390, -0.510, 1.660), Rf=(0.50, 0.12, 0.86), Rt=(-0.82, 0.20, 0.50), Rcurl=0.95, Rpoint=1, cards=0, RHead=1, head=(-5, 2, 3), blink=0.1, browsUp=0.8, smile=0.5),
        k(1.55, RHead=0, Rpoint=0, R=(-0.46, -0.30, 1.05), head=(-1, 1, 1)), k(2.2)]),

    # "you!": the arm goes out, stays there with little jabs, comes back
    'Point': dict(dur=2.6, keys=[
        k(0.0),
        k(0.22, R=(-0.38, -0.20, 1.12), Rf=(0.3, -0.9, 0.3), Rt=(-0.1, 0.0, 0.95), Rcurl=0.9, Rpoint=0.4, cards=0, chest=(-4, 0, -8), head=(-3, 0, 3), browsUp=0.6),
        k(0.45, POINT_CAM, R=(-0.38, -0.665, 1.20), cards=0, chest=(6, 0, 9), hips=(0, 0, 5), pos=(0, -0.03, -0.02), head=(3, 4, -9), browsUp=0.8, smile=0.8),
        k(0.70, R=(-0.39, -0.60, 1.18), chest=(4, 0, 6), head=(0, 5, -7)),
        k(1.00, R=(-0.38, -0.655, 1.21), chest=(6, 0, 8), head=(4, 5, -8)),
        k(1.65, POINT_CAM, R=(-0.39, -0.61, 1.19), cards=0, chest=(4, 0, 6), hips=(0, 0, 5), pos=(0, -0.03, -0.02), head=(0, 6, -6), browsUp=0.7, smile=0.8),
        k(2.6)]),

    # warm applause: the free hand pats the hand that holds the microphone
    'Applaud': dict(dur=2.0, loop=True, keys=[
        k(0, cards=0, L=(0.150, -0.460, 1.090), Lf=(-0.45, -0.72, 0.52), Lt=(-0.30, 0.45, 0.80), Lpole=(0.8, 0.3, -0.55), Rf=(0.45, -0.68, 0.56), Rt=(-0.20, 0.40, 0.85), Rpole=(-0.8, 0.3, -0.55), Rcurl=0.12, smile=0.9, browsUp=0.5, chest=(-2, 0, 0))],
        fn=lambda t: dict(R=(-0.200 - 0.125 * (0.5 - 0.5 * np.cos(2 * np.pi * t / 0.4)), -0.455, 1.095 - 0.01 * np.cos(2 * np.pi * t / 0.4)),
                          head=(-3 + 2.5 * sin(t, 1.0), 4 * sin(t, 2.0), 7 * sin(t, 2.0, 0.2)), chest=(-2 + 0.8 * sin(t, 0.4), 0, 4 * sin(t, 2.0, 0.1)), pos=(0.010 * sin(t, 2.0), 0, 0))),

    # weighs up the room: chin out, one side, then the other
    'LookAround': dict(dur=3.6, keys=[
        k(0.0),
        k(0.60, hips=(0, 1.5, 6), chest=(-2, 0, 7), head=(-4, 0, 14), eyes=(10, 0), browsUp=0.5, pos=(0.02, 0, 0)),
        k(1.35, hips=(0, 1.5, 5), chest=(-2, 0, 6), head=(1, 3, 12), eyes=(6, 0), smile=0.6),
        k(2.05, hips=(0, -1.5, -6), chest=(-2, 0, -7), head=(-4, 0, -14), eyes=(-10, 0), pos=(-0.02, 0, 0), browsUp=0.6),
        k(2.75, hips=(0, -1.5, -5), chest=(-1, 0, -6), head=(3, -3, -11), eyes=(-6, 0), smile=0.6, browsUp=0.2),
        k(3.6)]),

    # locomotion; `speed` is for the classic build (DoutorPerguntas.jsx scales it with the legs)
    'Walk': cycle(22 / 24, 0.60, 0.20, 0.22, 0.085, 32, -18, -0.030, lean=2, bob=(-0.028, 0.017, 0), hip=5, twist=8, sway=0.024, nod=1.5, arms=(STROLL_UP, STROLL_BACK), face=dict(smile=0.45)),
    'WalkTalk': cycle(22 / 24, 0.60, 0.20, 0.22, 0.085, 32, -18, -0.030, laps=2, lean=2, bob=(-0.028, 0.017, 0), hip=5, twist=5, sway=0.024, nod=1.5, arms=None, face=dict(smile=0.5),
                      top=lambda t: {**MIC_MOUTH, **OPEN_R, 'R': (-0.60 - 0.05 * sin(t, 44 / 24), -0.38, 1.08 + 0.07 * sin(t, 22 / 24, 0.1)), 'browsUp': 0.4 + 0.35 * sin(t, 44 / 24, 0.3)}),
    'Run': cycle(12 / 24, 0.38, 0.27, 0.32, 0.18, 44, -10, -0.060, lean=13, bob=(-0.045, 0.036, 0.5), hip=5, twist=13, sway=0.016, nod=2.5, arms=(JOG_UP, JOG_BACK), face=dict(smile=0.6, browsUp=0.3)),
    # little steps on the spot while the body turns
    'Turn': dict(dur=14 / 24, loop=True, keys=[k(0)],
                 fn=lambda t: dict(footL=(0.02, 0, 0.065 * max(0, sin(t, 14 / 24))), footR=(-0.02, 0, 0.065 * max(0, -sin(t, 14 / 24))), toeL=(22 * max(0, sin(t, 14 / 24)), 0, 12),
                                   toeR=(22 * max(0, -sin(t, 14 / 24)), 0, -12), pos=(-0.018 * sin(t, 14 / 24), 0, -0.018), hips=(0, -2.5 * sin(t, 14 / 24), 0))),
}


# -- interpolation: monotone cubic per channel (flat at extremes, no stray overshoot) ----
def sampler(times, values, period=None):
    x, y = np.asarray(times, float), np.atleast_2d(np.asarray(values, float).reshape(len(times), -1))
    if period and len(x) > 1:
        x = np.concatenate([x[-2:] - period, x, x[:2] + period]) if len(x) > 2 else np.concatenate([x - period, x, x + period])
        y = np.concatenate([y[-2:], y, y[:2]]) if len(values) > 2 else np.concatenate([y, y, y])
    if len(x) == 1:
        return lambda t: y[0]
    h = np.diff(x)[:, None]
    d = np.diff(y, axis=0) / h
    m = np.zeros_like(y)
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    same = d[:-1] * d[1:] > 0
    with np.errstate(divide='ignore', invalid='ignore'):
        m[1:-1] = np.where(same, (w1 + w2) / (w1 / d[:-1] + w2 / d[1:]), 0)

    def at(t):
        i = int(np.clip(np.searchsorted(x, t, 'right') - 1, 0, len(x) - 2))
        s = np.clip((t - x[i]) / h[i, 0], 0, 1)
        H = h[i, 0]
        return ((1 + 2 * s) * (1 - s) ** 2) * y[i] + s * (1 - s) ** 2 * H * m[i] + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * H * m[i + 1]
    return at


def channels(clip):
    out = {}
    loop = clip.get('loop')
    for name, rest in IDLE.items():
        keys = [(t, c[name]) for t, c in clip['keys'] if name in c]
        if not loop:  # one-shots leave from and come back to the idle pose
            if not keys or keys[0][0] > 0:
                keys.insert(0, (0.0, rest))
            if keys[-1][0] < clip['dur']:
                keys.append((clip['dur'], rest))
        if not keys:
            keys = [(0.0, rest)]
        end = clip.get('end', {}).get(name)
        if end is not None:
            keys.append((clip['dur'], end))
        out[name] = sampler([a for a, _ in keys], [b for _, b in keys], clip['dur'] if loop and end is None else None)
    return out


# -- solver ----------------------------------------------------------------------
def rot(axis, deg):
    return np.array(Matrix.Rotation(np.radians(deg), 3, Vector(axis)))


def euler(a):
    return rot((0, 0, 1), a[2]) @ rot((0, 1, 0), a[1]) @ rot((1, 0, 0), a[0])


def unit(v):
    return np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)


def swing(a, b):
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())


def basis(f, t):
    f = unit(f)
    t = unit(np.asarray(t) - f * np.dot(t, f))
    return np.stack([f, t, np.cross(f, t)], 1)


def two_bone(a, target, pole, l1, l2, stretch=1.0):
    d = target - a
    dist = np.linalg.norm(d)
    s = np.clip(dist / ((l1 + l2) * 0.995), 1, stretch)
    l1, l2 = l1 * s, l2 * s
    dist = np.clip(dist, abs(l1 - l2) + 0.05, (l1 + l2) * 0.995)
    d = unit(d)
    p = unit(pole - d * np.dot(pole, d))
    c = (l1**2 + dist**2 - l2**2) / (2 * l1 * dist)
    elbow = a + l1 * (d * c + p * np.sqrt(max(0, 1 - c * c)))
    return elbow, a + d * dist


REST = {n: np.asarray(b[1], float) for n, b in BONES.items()}
PARENT = {n: b[0] for n, b in BONES.items()}


def solve(p, spring):
    """pose dict -> {bone: (world delta rotation, world head position, scale)}"""
    D, X, S = {}, {}, {}

    def put(name, local=np.eye(3), world=None, at=None, scale=1.0):
        par = PARENT[name]
        pd, px, pr = (D[par], X[par], REST[par]) if par else (np.eye(3), np.zeros(3), np.zeros(3))
        X[name] = px + pd @ (REST[name] - pr) if at is None else at
        D[name] = pd @ local if world is None else world
        S[name] = scale

    put('root', rot((0, 0, 1), p['spin'][0]))
    put('hips', euler(p['hips']), at=D['root'] @ (REST['hips'] + p['pos']))
    put('spine', euler(p['spine']))
    put('chest', euler(p['chest']))
    # the head counter-rotates part of the torso so he keeps facing the room
    put('neck', euler(p['neck'] + p['head'] * 0.35))
    put('head', euler(p['head'] * 0.65))
    q, tie = spring['quiff'], spring['tie']
    put('quiff1', euler((q[0] * 0.5, q[1] * 0.5, 0)))
    put('quiff2', euler((q[0], q[1], 0)))
    put('tie1', euler((-abs(tie[0]) * 0.5, tie[1] * 0.5, 0)))
    put('tie2', euler((-abs(tie[0]), tie[1], 0)))
    for i, (s, m) in enumerate((('L', 1), ('R', -1))):
        put(f'eye_{s}', euler((-p['eyes'][1], 0, p['eyes'][0])))
        F = V(m, 1, 1)
        wrist = p[s]
        def place(space):
            return X[space] + D[space] @ (wrist - REST[space])
        w = p[f'{s}Head'][0]
        target = place('chest') * (1 - w) + place('head') * w
        lift = np.clip((wrist[2] - 1.15) * 38, -4, 24) + p['shrug'][i]
        put(f'clav_{s}', rot((0, 1, 0), -m * lift))
        a = X[f'clav_{s}'] + D[f'clav_{s}'] @ ((SHOULDER - V(0.07, 0, 1.24)) * F)
        pole = D['chest'] @ unit(p[f'{s}pole'])
        elbow, wrist_w = two_bone(a, target, pole, np.linalg.norm(ELBOW - SHOULDER), np.linalg.norm(WRIST - ELBOW), 1.28)
        u0 = ARM_DIR * F
        base = D[f'clav_{s}']
        upper = swing(base @ u0, elbow - a) @ base
        fore = swing(upper @ u0, wrist_w - elbow) @ upper
        frame = D['chest'] if w < 0.5 else D['head']
        hand = frame @ basis(p[f'{s}f'], p[f'{s}t']) @ basis(u0, (0, -1, 0)).T
        # half of the wrist's twist goes into the forearm
        rel = Quaternion(Matrix((fore.T @ hand).tolist()).to_quaternion())
        ax = Vector(u0)
        proj = Vector((rel.x, rel.y, rel.z)).dot(ax)
        twist = 2 * np.arctan2(proj, rel.w)
        twist = (twist + np.pi) % (2 * np.pi) - np.pi
        fore = fore @ rot(u0, np.degrees(twist) * 0.5)
        put(f'uarm_{s}', world=upper, at=a)
        put(f'fore_{s}', world=fore, at=elbow)
        put(f'hand_{s}', world=hand, at=wrist_w)
        f0, palm = u0, -ARM_UP * F
        curl, point = np.clip(p[f'{s}curl'][0], 0, 1), p[f'{s}point'][0]
        hinge = np.cross(f0, palm)
        for n in FINGERS:
            c = curl * (1 - point) if n == 'index' else curl
            if n == 'thumb':
                d0 = unit(REST[f'thumb2_{s}'] - REST[f'thumb1_{s}'])
                put(f'thumb1_{s}', rot(unit(np.cross(d0, palm)), 38 * c) @ rot(hinge, 14 * c))
                put(f'thumb2_{s}', rot(hinge, 48 * c) @ rot(unit(np.cross(d0, palm)), 18 * c))
            else:
                put(f'{n}1_{s}', rot(hinge, 74 * c))
                put(f'{n}2_{s}', rot(hinge, 92 * c))
        put(f'prop_{s}', scale=max(0.001, p['mic' if s == 'L' else 'cards'][0]))
        # legs
        foot_rot = D['root'] @ euler(p[f'toe{s}'])
        ankle = D['root'] @ (ANKLE * F + p[f'foot{s}'])
        # rolling onto the ball of the foot lifts the ankle
        ankle[2] += 0.13 * np.sin(np.radians(max(0, p[f'toe{s}'][0])))
        hip = X['hips'] + D['hips'] @ (HIP * F - REST['hips'])
        knee, ank = two_bone(hip, ankle, foot_rot @ V(0, -1, 0.0) + V(0.25 * m, 0, 0), np.linalg.norm(KNEE - HIP), np.linalg.norm(ANKLE - KNEE), 1.25)
        th = swing(D['hips'] @ unit((KNEE - HIP) * F), knee - hip) @ D['hips']
        sh = swing(th @ unit((ANKLE - KNEE) * F), ank - knee) @ th
        put(f'thigh_{s}', world=th, at=hip)
        put(f'shin_{s}', world=sh, at=knee)
        put(f'foot_{s}', world=foot_rot, at=ank)
        bend = p[f'toe{s}'][0]
        put(f'toe_{s}', rot((1, 0, 0), -max(0, bend)))
    return D, X, S


def pose_at(clip, ch, t):
    p = {n: np.array(f(t), float) for n, f in ch.items()}
    for n, f in clip.get('add', {}).items():
        p[n] = p[n] + np.atleast_1d(f(t))
    if 'fn' in clip:  # exact paths instead of keys
        p.update({n: np.atleast_1d(np.asarray(v, float)) for n, v in clip['fn'](t).items()})
    return p


STILL = dict(quiff=(0, 0), tie=(0, 0))


def follow_through(clip, ch, frames):
    """spring offsets for the quiff and tie, driven by head/chest acceleration"""
    pts = {'quiff': ('head', V(0, -0.30, 2.40)), 'tie': ('chest', V(0, -0.30, 0.90))}
    tracks = {n: [] for n in pts}
    for t in frames:
        D, X, _ = solve(pose_at(clip, ch, t), STILL)
        for n, (b, q) in pts.items():
            tracks[n].append((X[b] + D[b] @ (q - REST[b]), D[b]))
    out = [dict() for _ in frames]
    for n, tr in tracks.items():
        N = len(tr) - 1 if clip.get('loop') else len(tr)
        pos = np.array([a for a, _ in tr[:N]])
        x, v = np.zeros(3), np.zeros(3)
        stiff, damp, gain, lim = (260, 9, 120, 15) if n == 'quiff' else (110, 7, 70, 9)
        for lap in range(3 if clip.get('loop') else 1):
            for i in range(N):
                a, b, c = (pos[(i + o) % N] if clip.get('loop') else pos[int(np.clip(i + o, 0, N - 1))] for o in (-1, 0, 1))
                acc = np.clip((a - 2 * b + c) * FPS * FPS, -40, 40)
                for _ in range(8):
                    v += (-stiff * x - damp * v - acc) / FPS / 8
                    x += v / FPS / 8
                loc = tr[i][1].T @ x * gain
                sign = 1 if n == 'quiff' else -1  # the tie hangs, the quiff stands
                out[i][n] = np.clip((-loc[1] * sign - (loc[2] * 0.6 if n == 'quiff' else 0), loc[0] * sign), -lim, lim)
        for i in range(N, len(tr)):
            out[i][n] = out[0][n]
    return out


def bake(rig, head):
    scene = bpy.context.scene
    scene.render.fps = FPS
    keys = head.data.shape_keys
    rig.animation_data_create()
    keys.animation_data_create()
    rest = {b.name: np.array(b.matrix_local.to_3x3()) for b in rig.data.bones}
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    for name, clip in CLIPS.items():
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        ch = channels(clip)
        n = round(clip['dur'] * FPS)
        frames = [i / FPS for i in range(n + 1)]
        springs = follow_through(clip, ch, frames)
        curves = {}
        prev = {}
        for i, t in enumerate(frames):
            p = pose_at(clip, ch, t if not (clip.get('loop') and i == n and 'end' not in clip) else 0.0)
            D, X, S = solve(p, springs[i])
            for b, par in PARENT.items():
                pd, px, pr = (D[par], X[par], REST[par]) if par else (np.eye(3), np.zeros(3), np.zeros(3))
                R = rest[b]
                q = Matrix((R.T @ pd.T @ D[b] @ R).tolist()).to_quaternion()
                if b in prev and q.dot(prev[b]) < 0:
                    q.negate()
                prev[b] = q
                loc = R.T @ (pd.T @ (X[b] - px) - (REST[b] - pr))
                curves.setdefault((b, 'rotation_quaternion'), []).append(tuple(q))
                curves.setdefault((b, 'location'), []).append(tuple(loc))
                if b.startswith('prop'):
                    curves.setdefault((b, 'scale'), []).append((S[b],) * 3)
            for m in MORPHS:
                curves.setdefault((None, m), []).append((float(np.clip(p[m][0], 0, 1.1)),))
        # write everything as fcurves in one action: a slot for the rig, one for the face
        layer = action.layers.new('Layer')
        strip = layer.strips.new(type='KEYFRAME')
        slot_rig = action.slots.new('OBJECT', 'Rig')
        slot_key = action.slots.new('KEY', 'Face')
        bags = {True: strip.channelbag(slot_key, ensure=True), False: strip.channelbag(slot_rig, ensure=True)}
        for (b, prop), values in curves.items():
            data = np.array(values)
            if prop == 'location' and np.abs(data).max() < 1e-4:
                continue
            path = f'key_blocks["{prop}"].value' if b is None else f'pose.bones["{b}"].{prop}'
            for axis in range(data.shape[1]):
                fc = bags[b is None].fcurves.new(path, index=axis)
                fc.keyframe_points.add(len(data))
                co = np.stack([np.arange(len(data)), data[:, axis]], 1)
                fc.keyframe_points.foreach_set('co', co.ravel())
                fc.keyframe_points.foreach_set('interpolation', [1] * len(data))
                fc.update()
        # one muted NLA track per clip is how the glTF exporter finds the face half
        for owner, slot in ((rig, slot_rig), (keys, slot_key)):
            track = owner.animation_data.nla_tracks.new()
            track.name = name
            strip_ = track.strips.new(name, 0, action)
            strip_.action_slot = slot
            track.mute = True
    rig.animation_data.action = bpy.data.actions['Idle']
    rig.animation_data.action_slot = next(s for s in bpy.data.actions['Idle'].slots if s.target_id_type == 'OBJECT')
    keys.animation_data.action = bpy.data.actions['Idle']
    keys.animation_data.action_slot = next(s for s in bpy.data.actions['Idle'].slots if s.target_id_type == 'KEY')
