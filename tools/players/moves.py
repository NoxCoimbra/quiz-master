"""Free-standing clips: locomotion, jumps and falls, physical actions, waiting and reactions.

Importing this module adds them to animate.CLIPS. One-shots leave from and return to STAND (arms at the sides), not to the
desk pose. Extra fields end up in the GLB as clip.userData:
  speed  ground speed (units/s at playback rate 1) at which the planted foot does not slide
  beat   the instant the action happens: release, contact, take-off
  loop   it repeats
  exit   where a one-shot may already blend back
"""
import numpy as np
from animate import CLIPS, DESK, FIST_UP, FOLD_L, FOLD_R, HIPS, IDLE, OPEN_UP, k, mirrored, sin, solve, still  # noqa: F401

R = mirrored
FEET = dict(footL=(0.02, 0, 0), footR=(-0.02, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12))
HANG = dict(L=(0.545, -0.06, 0.745), Lf=(0.12, -0.28, -0.95), Lt=(-0.25, -0.93, 0.25), Lpole=(0.55, 0.8, -0.2), Lcurl=0.38)
FISTS = dict(L=(0.35, -0.44, 1.22), Lf=(-0.45, -0.45, 0.75), Lt=(-0.15, 0.6, 0.75), Lpole=(0.75, 0.25, -0.65), Lcurl=1)
OVERHEAD = dict(L=(0.43, -0.20, 1.98), Lf=(-0.62, 0.10, 0.78), Lt=(-0.35, -0.60, -0.70), Lpole=(0.95, 0.0, 0.1), Lcurl=0.25, LHead=0.7)
NIBBLE = dict(L=(0.115, -0.44, 1.255), Lf=(-0.45, 0.10, 0.88), Lt=(-0.45, 0.55, 0.60), Lpole=(0.70, 0.1, -0.75), Lcurl=0.75)
WIDE = dict(L=(0.86, -0.10, 1.26), Lf=(0.93, -0.20, 0.20), Lt=(0.15, -0.95, 0.20), Lpole=(0.2, 0.5, -0.8), Lcurl=0.05)
BACK = dict(L=(0.58, 0.32, 0.86), Lf=(0.15, 0.45, -0.88), Lt=(-0.40, -0.80, -0.30), Lpole=(0.7, 0.6, 0.2), Lcurl=0.6)
STAND = {**IDLE, **HANG, **R(HANG), 'chest': (1, 0, 0), 'head': (-1, 0, 0)}


def at(shape, *xyz):
    """the same hand shape somewhere else"""
    side = next(n for n in shape if n in 'LR')
    return {**shape, side: xyz}


def mix(a, b, u):
    return {n: np.asarray(a[n], float) * (1 - u) + np.asarray(b[n], float) * u for n in a if n in b}


# -- locomotion ------------------------------------------------------------------------------
def gait(T, contact, front, back, lift, roll, strike):
    """One foot's path: straight back at constant speed while planted, a tangent-matched arc while it swings."""
    speed = (front + back) / (contact * T)
    swing = (1 - contact) * T

    def foot(phase):
        phase %= 1
        if phase < contact:
            u = phase / contact
            toe = strike * (1 - min(1, u / 0.22)) + roll * max(0, (u - 0.62) / 0.38) ** 1.6
            return -front + (front + back) * u, 0.0, toe
        u = (phase - contact) / (1 - contact)
        m = speed * swing
        y = (2 * u**3 - 3 * u**2 + 1) * back + (u**3 - 2 * u**2 + u) * m + (3 * u**2 - 2 * u**3) * -front + (u**3 - u**2) * m
        z = lift * np.sin(np.pi * u ** 0.72) ** 1.25
        toe = roll * (1 - u) ** 1.2 * (1 + 1.1 * np.sin(np.pi * min(1, u * 1.7))) + strike * max(0, (u - 0.55) / 0.45)
        return y, z, toe
    return foot, speed


def cycle(T, contact, front, back, lift, roll, strike, width, face, **s):
    """s: lean, bob (height, amplitude, when highest), hip, twist, sway, arms (forward shape, back shape), nod"""
    foot, speed = gait(T, contact, front, back, lift, roll, strike)
    ahead, behind = s['arms']

    def pose(t):
        a = t / T
        w = 2 * np.pi * (a - contact * 0.5)  # 0 when the left foot passes under the body
        c = np.cos(2 * np.pi * a)            # 1 when the left foot is in front
        drop, bounce, high = s['bob']
        out = dict(pos=(s['sway'] * np.cos(w), -s.get('push', 0), drop + bounce * np.cos(2 * (w - high * np.pi))),
                   hips=(s['lean'] * 0.4, -s['hip'] * np.cos(w), -s['twist'] * 0.6 * c),
                   spine=(s['lean'] * 0.3, 0, s['twist'] * 0.4 * c), chest=(s['lean'] * 0.3, s['hip'] * 0.6 * np.cos(w), s['twist'] * c),
                   head=(-s['lean'] * 0.75 + s['nod'] * np.sin(2 * w), 0, -s['twist'] * 0.7 * c), **face)
        for side, m, phase in (('L', 1, a), ('R', -1, a + 0.5)):
            y, z, toe = foot(phase)
            out[f'foot{side}'], out[f'toe{side}'] = (width * m, y, z), (toe, 0, 6 * m)
        swing = 0.5 - 0.5 * np.cos(2 * np.pi * (a - 0.03))  # left arm forward when the right foot is
        for u, put in ((swing, dict), (1 - swing, R)):
            arm = mix(behind, ahead, u)
            arm['L'] = arm['L'] + (0.09 * np.sin(np.pi * u), 0, 0)  # round the belly, not through it
            out.update(put(arm))
        return out
    return dict(dur=T, loop=True, fps=48, keys=[k(0)], fn=pose, base=STAND, speed=round(speed, 4))


JOG_UP = dict(L=(0.30, -0.42, 1.16), Lf=(-0.35, -0.62, 0.70), Lt=(-0.10, 0.70, 0.70), Lpole=(0.75, 0.40, -0.60), Lcurl=1)
JOG_BACK = dict(L=(0.52, 0.14, 0.90), Lf=(0.05, -0.72, -0.62), Lt=(-0.15, -0.60, 0.78), Lpole=(0.55, 0.85, 0.10), Lcurl=1)
STROLL_UP = dict(L=(0.47, -0.36, 0.87), Lf=(-0.05, -0.70, -0.70), Lt=(-0.35, -0.60, 0.70), Lpole=(0.7, 0.6, -0.3), Lcurl=0.5)
STROLL_BACK = dict(L=(0.56, 0.17, 0.80), Lf=(0.12, 0.05, -0.98), Lt=(-0.30, -0.95, 0.0), Lpole=(0.6, 0.8, 0.0), Lcurl=0.5)

MOVES = {
    'Walk': cycle(0.75, 0.58, 0.215, 0.235, 0.10, 34, -20, -0.035, dict(smile=0.35), lean=4, bob=(-0.030, 0.020, 0), hip=5, twist=9, sway=0.022, nod=1.5, arms=(STROLL_UP, STROLL_BACK)),
    'Run': cycle(0.5, 0.36, 0.27, 0.33, 0.21, 46, -10, -0.065, dict(browsUp=0.35, mouthOpen=0.35, smile=0.4), lean=20, bob=(-0.050, 0.042, 0.5), hip=5, twist=16, sway=0.016, nod=3, push=0.03, arms=(JOG_UP, JOG_BACK)),

    # little steps on the spot while the body turns
    'Turn': dict(dur=0.5, loop=True, base=STAND, keys=[k(0, at(HANG, 0.60, -0.10, 0.82), at(R(HANG), -0.60, -0.10, 0.82))],
                 fn=lambda t: dict(footL=(-0.01, 0, 0.075 * max(0, sin(t, 0.5))), footR=(0.01, 0, 0.075 * max(0, -sin(t, 0.5))), toeL=(24 * max(0, sin(t, 0.5)), 0, 10),
                                   toeR=(24 * max(0, -sin(t, 0.5)), 0, -10), pos=(-0.02 * sin(t, 0.5), 0, -0.02 - 0.012 * sin(t, 0.25)), hips=(0, -3 * sin(t, 0.5), 0))),

    # -- in the air ----------------------------------------------------------------------------
    # crouch, swing the arms, leave the ground at `beat`
    'JumpStart': dict(dur=0.42, hold=True, base=STAND, beat=0.42, keys=[
        k(0.0),
        k(0.20, BACK, R(BACK), pos=(0, 0.05, -0.17), hips=(14, 0, 0), spine=(12, 0, 0), chest=(16, 0, 0), head=(-26, 0, 0), squash=0.90, browsDown=0.6, eyes=(0, 6), **FEET),
        k(0.27, BACK, R(BACK), pos=(0, 0.05, -0.18), squash=0.89, head=(-27, 0, 0), chest=(16, 0, 0), toeL=(0, 0, 12), toeR=(0, 0, -12)),
        k(0.42, at(OPEN_UP, 0.58, -0.30, 1.66), at(R(OPEN_UP), -0.58, -0.30, 1.66), pos=(0, -0.04, 0.09), hips=(2, 0, 0), spine=(-3, 0, 0), chest=(-6, 0, 0), head=(-6, 0, 0), squash=1.10, browsDown=0, browsUp=0.8, mouthOpen=0.7, smile=0.6,
          toeL=(48, 0, 8), toeR=(48, 0, -8))]),
    # arms out, knees tucked and paddling
    'JumpAir': dict(dur=0.7, loop=True, base=STAND, keys=[
        k(0.0, at(WIDE, 0.80, -0.16, 1.44), at(R(WIDE), -0.80, -0.16, 1.44), pos=(0, 0, 0.03), hips=(4, 0, 0), spine=(4, 0, 0), chest=(2, 5, 0), head=(-6, -4, 0), squash=1.05, footL=(0.03, -0.20, 0.20), footR=(-0.03, 0.12, 0.10), toeL=(12, 0, 8), toeR=(40, 0, -8), browsUp=0.8, mouthOpen=0.8, smile=0.7),
        k(0.35, at(WIDE, 0.80, -0.16, 1.32), at(R(WIDE), -0.80, -0.16, 1.32), chest=(2, -5, 0), head=(-6, 4, 0), footL=(0.03, 0.12, 0.10), footR=(-0.03, -0.20, 0.20), toeL=(40, 0, 8), toeR=(12, 0, -8), mouthOpen=0.6)]),
    # feet first, a deep squash, one overshoot
    'Land': dict(dur=0.62, base=STAND, beat=0.0, exit=0.42, keys=[
        k(0.0, at(WIDE, 0.80, -0.16, 1.46), at(R(WIDE), -0.80, -0.16, 1.46), pos=(0, 0, 0.02), squash=1.06, head=(4, 0, 0), toeL=(18, 0, 10), toeR=(18, 0, -10), browsUp=0.6, mouthOpen=0.5),
        k(0.10, at(WIDE, 0.70, -0.32, 0.96), at(R(WIDE), -0.70, -0.32, 0.96), pos=(0, 0.04, -0.20), hips=(12, 0, 0), spine=(12, 0, 0), chest=(14, 0, 0), head=(-18, 0, 0), squash=0.86, footL=(0.06, 0, 0), footR=(-0.06, 0, 0), toeL=(0, 0, 18), toeR=(0, 0, -18), blink=0.7, mouthOpen=0.15),
        k(0.20, pos=(0, 0.04, -0.16), squash=0.92, chest=(12, 0, 0), blink=0.2),
        k(0.38, at(HANG, 0.60, -0.10, 0.84), at(R(HANG), -0.60, -0.10, 0.84), pos=(0, 0, 0.015), hips=(0, 0, 0), spine=(-2, 0, 0), chest=(-3, 0, 0), head=(-2, 0, 0), squash=1.035, smile=0.6, blink=0),
        k(0.62, smile=0.4)]),
    # windmilling arms, pedalling legs, all mouth
    'Fall': dict(dur=0.6, loop=True, fps=30, base=STAND, keys=[
        k(0, hips=(-12, 0, 0), spine=(-6, 0, 0), chest=(-6, 0, 0), head=(4, 0, 0), pos=(0, 0, 0.02), squash=1.07, mouthOpen=1, browsUp=1, frown=0.35)],
        fn=lambda t: {
            **{n: v for s, m, p in (('L', 1, 0), ('R', -1, 0.42)) for n, v in {
                s: (m * (0.72 + 0.08 * sin(t, 0.6, p)), -0.10 + 0.30 * sin(t, 0.6, p), 1.52 + 0.26 * np.cos(2 * np.pi * (t / 0.6 + p))),
                f'{s}f': (m * 0.55, 0.35 * sin(t, 0.6, p + 0.12), 0.75), f'{s}t': (-m * 0.6, -0.7, 0.3), f'{s}pole': (m * 0.6, 0.3, -0.7), f'{s}curl': 0.05}.items()},
            **{n: v for s, m, p in (('L', 1, 0.0), ('R', -1, 0.5)) for n, v in {
                f'foot{s}': (m * 0.07, -0.12 + 0.24 * sin(t, 0.6, p), 0.10 + 0.13 * np.cos(2 * np.pi * (t / 0.6 + p))), f'toe{s}': (24 + 20 * sin(t, 0.6, p + 0.2), 0, m * 14)}.items()},
            'head': (4, 7 * sin(t, 0.6), 0), 'hips': (-12, 6 * sin(t, 0.6, 0.25), 0)}),
    # on the floor, shakes it off, stands up
    'GetUp': dict(dur=1.5, base=STAND, exit=1.3, keys=[
        k(0.0, at(HANG, 0.55, 0.14, 0.72), at(R(HANG), -0.55, 0.14, 0.72), pos=(0, 0.16, -0.40), hips=(-14, 0, 0), spine=(6, 0, 0), chest=(8, 0, 0), head=(10, 10, 0), footL=(0.10, -0.40, 0.02), footR=(-0.10, -0.40, 0.02), toeL=(-55, 0, 22), toeR=(-55, 0, -22), blink=0.8, mouthOpen=0.4, frown=0.5, squash=0.96, eyes=(0, 0)),
        k(0.25, head=(4, -12, 0), blink=0.3), k(0.45, head=(6, 12, 0)), k(0.60, head=(2, -6, 0), pos=(0, 0.16, -0.40), hips=(-14, 0, 0), chest=(8, 0, 0), footL=(0.10, -0.40, 0.02), footR=(-0.10, -0.40, 0.02), toeL=(-55, 0, 22), toeR=(-55, 0, -22), browsUp=0.8, blink=0),
        k(0.90, at(HANG, 0.40, -0.44, 0.80), at(R(HANG), -0.40, -0.44, 0.80), pos=(0, 0.05, -0.24), hips=(24, 0, 0), spine=(18, 0, 0), chest=(16, 0, 0), head=(-20, 0, 0), footL=(0.05, -0.02, 0), footR=(-0.05, -0.02, 0), toeL=(0, 0, 14), toeR=(0, 0, -14), mouthOpen=0.1),
        k(1.18, pos=(0, 0, 0.01), hips=(-2, 0, 0), spine=(-3, 0, 0), chest=(-4, 0, 0), head=(-4, 0, 0), squash=1.03, footL=(0.02, 0, 0), footR=(-0.02, 0, 0), frown=0.2),
        k(1.5)]),
    'Dizzy': dict(dur=1.6, loop=True, base=STAND, keys=[k(0, at(HANG, 0.56, -0.16, 0.76), at(R(HANG), -0.56, -0.16, 0.76), mouthOpen=0.3, frown=0.45, browsUp=0.6, blink=0.35)],
                  fn=lambda t: dict(head=(9 + 9 * np.cos(2 * np.pi * t / 1.6), 13 * sin(t, 1.6), 0), chest=(6 + 4 * sin(t, 1.6, 0.4), 6 * sin(t, 1.6, -0.1), 0), pos=(0.035 * sin(t, 1.6, -0.15), 0.02 * sin(t, 1.6, 0.1), -0.045),
                                    eyes=(20 * sin(t, 0.8), 16 * np.cos(2 * np.pi * t / 0.8)), footL=(0.07, 0, 0), footR=(-0.07, 0, 0), toeL=(0, 0, 20), toeR=(0, 0, -20))),

    # -- physical actions ------------------------------------------------------------------------
    # over the right shoulder; the hand opens at `beat`
    'Throw': dict(dur=1.15, base=STAND, beat=0.50, exit=0.95, keys=[
        k(0.0),
        k(0.32, R=(-0.50, 0.24, 1.62), Rf=(0.10, 0.75, 0.62), Rt=(0.75, -0.35, 0.50), Rpole=(-0.85, 0.35, 0.10), Rcurl=0.9, L=(0.36, -0.62, 1.36), Lf=(-0.10, -0.95, 0.20), Lt=(-0.55, 0.0, 0.80), Lpole=(0.6, 0.0, -0.8), Lcurl=0.1,
          chest=(-10, -5, -30), spine=(-6, 0, -8), hips=(-4, 0, -14), head=(4, 0, 34), pos=(-0.03, 0.11, -0.04), footL=(0.03, -0.06, 0.13), footR=(-0.04, 0.05, 0), toeL=(-14, 0, 8), toeR=(0, 0, -30), browsDown=0.8, eyes=(0, 4)),
        k(0.40, R=(-0.50, 0.20, 1.68), chest=(-10, -5, -30), pos=(-0.03, 0.09, -0.05), Rcurl=0.9),
        k(0.50, R=(-0.42, -0.46, 1.72), Rf=(0.10, -0.85, 0.50), Rt=(0.90, 0.0, 0.30), Rpole=(-0.8, 0.2, 0.0), Rcurl=0.15, L=(0.52, -0.18, 1.02), Lf=(0.0, -0.6, -0.7), Lcurl=0.6, chest=(12, 3, 14), spine=(6, 0, 6), hips=(6, 0, 6), head=(-8, 0, -14), pos=(0.02, -0.10, -0.05), footL=(0.05, -0.22, 0), footR=(-0.04, 0.05, 0), toeL=(0, 0, 8), toeR=(26, 0, -20), mouthOpen=0.7, squash=1.04),
        k(0.66, R=(-0.06, -0.50, 0.82), Rf=(0.60, -0.55, -0.60), Rt=(0.35, 0.2, 0.90), Rcurl=0.2, L=(0.56, 0.12, 0.84), chest=(24, 6, 26), spine=(12, 0, 8), hips=(10, 0, 8), head=(-24, -4, -20), pos=(0.03, -0.13, -0.08), footL=(0.05, -0.22, 0), footR=(-0.04, 0.05, 0), toeR=(38, 0, -20), mouthOpen=0.4, squash=0.98),
        k(0.86, chest=(8, 0, 6), spine=(3, 0, 0), head=(-6, 0, -4), pos=(0.01, -0.06, -0.02), footL=(0.04, -0.10, 0.03), footR=(-0.03, 0.02, 0), toeR=(8, 0, -12), browsUp=0.6),
        k(1.15)]),
    # keeps something bouncing on the head: touches it at t = 0
    'Juggle': dict(dur=0.85, loop=True, base=STAND, beat=0.0, keys=[
        k(0.0, at(WIDE, 0.78, -0.20, 1.16), at(R(WIDE), -0.78, -0.20, 1.16), pos=(0, 0, 0.045), chest=(-5, 0, 0), spine=(-3, 0, 0), head=(-10, 0, 0), eyes=(0, 22), squash=1.03, toeL=(26, 0, 12), toeR=(26, 0, -12), browsUp=0.9, mouthOpen=0.5, footL=(0.05, 0, 0), footR=(-0.05, 0, 0)),
        k(0.13, pos=(0, 0, -0.07), chest=(6, 0, 0), spine=(4, 0, 0), head=(-12, 0, 0), squash=0.95, toeL=(0, 0, 14), toeR=(0, 0, -14), blink=0.5, mouthOpen=0.2, L=(0.74, -0.22, 0.98), R=(-0.74, -0.22, 0.98)),
        k(0.38, pos=(0.02, 0, -0.03), chest=(0, 4, 0), head=(-20, -6, 0), blink=0, browsUp=0.8, L=(0.78, -0.18, 1.12), R=(-0.78, -0.18, 1.08), squash=1.0),
        k(0.62, pos=(-0.01, 0.01, -0.09), chest=(2, -2, 0), head=(-18, 3, 0), squash=0.96, L=(0.74, -0.10, 0.96), R=(-0.74, -0.10, 0.98))]),
    # dips under it and sends it away
    'Header': dict(dur=0.95, base=STAND, beat=0.30, exit=0.72, keys=[
        k(0.0, WIDE, R(WIDE), eyes=(0, 20), head=(-14, 0, 0)),
        k(0.17, BACK, R(BACK), pos=(0, 0.06, -0.17), hips=(6, 0, 0), spine=(-4, 0, 0), chest=(-10, 0, 0), head=(-26, 0, 0), squash=0.89, browsDown=0.8, eyes=(0, 18), toeL=(0, 0, 12), toeR=(0, 0, -12), footL=(0.05, 0, 0), footR=(-0.05, 0, 0)),
        k(0.30, at(WIDE, 0.70, 0.12, 1.05), at(R(WIDE), -0.70, 0.12, 1.05), pos=(0, -0.05, 0.20), hips=(4, 0, 0), spine=(6, 0, 0), chest=(8, 0, 0), head=(12, 0, 0), squash=1.10, blink=0.6, mouthOpen=0.3, footL=(0.04, 0.03, 0.14), footR=(-0.04, 0.03, 0.14), toeL=(48, 0, 10), toeR=(48, 0, -10)),
        k(0.44, pos=(0, -0.05, 0.12), head=(20, 0, 0), chest=(12, 0, 0), footL=(0.05, 0.0, 0.10), footR=(-0.05, 0.0, 0.10), toeL=(24, 0, 10), toeR=(24, 0, -10), squash=1.03),
        k(0.56, at(WIDE, 0.70, -0.20, 0.96), at(R(WIDE), -0.70, -0.20, 0.96), pos=(0, 0, -0.11), chest=(10, 0, 0), spine=(8, 0, 0), head=(-10, 0, 0), squash=0.92, blink=0, footL=(0.05, 0, 0), footR=(-0.05, 0, 0), toeL=(0, 0, 14), toeR=(0, 0, -14), smile=0.5, eyes=(0, 6)),
        k(0.74, pos=(0, 0, 0.01), chest=(-2, 0, 0), spine=(0, 0, 0), head=(-4, 0, 0), squash=1.02, smile=0.9, browsUp=0.5),
        k(0.95, smile=0.8)]),
    # both hands up on a lever in front of them, all their weight on it; it starts to come down at `beat`
    'PullLever': dict(dur=1.7, base=STAND, beat=0.55, exit=1.45, keys=[
        k(0.0),
        k(0.38, L=(0.13, -0.56, 1.72), Lf=(-0.25, -0.35, 0.90), Lt=(-0.80, 0.35, 0.10), Lpole=(0.85, 0.0, -0.5), Lcurl=0.2, R=(-0.13, -0.56, 1.60), Rf=(0.25, -0.35, 0.90), Rt=(0.80, 0.35, 0.10), Rpole=(-0.85, 0.0, -0.5), Rcurl=0.2, chest=(-4, 0, 0), spine=(-4, 0, 0), head=(-12, 0, 0), pos=(0, -0.22, 0.05), footL=(0.05, -0.26, 0), footR=(-0.05, -0.06, 0), toeL=(16, 0, 10), toeR=(40, 0, -10), eyes=(0, 14), browsUp=0.8, squash=1.05),
        k(0.55, L=(0.13, -0.56, 1.70), Lcurl=1, R=(-0.13, -0.56, 1.58), Rcurl=1, pos=(0, -0.22, 0.03), footL=(0.05, -0.26, 0), footR=(-0.05, -0.06, 0), browsUp=0, browsDown=0.9, chest=(-3, 0, 0), squash=1.05),
        k(0.92, L=(0.13, -0.62, 1.10), Lf=(-0.35, -0.85, 0.30), Lt=(-0.75, 0.30, 0.40), R=(-0.13, -0.62, 1.00), Rf=(0.35, -0.85, 0.30), Rt=(0.75, 0.30, 0.40), chest=(16, 0, 0), spine=(8, 0, 0), hips=(6, 0, 0), head=(-20, 0, 0), pos=(0, -0.02, -0.20), squash=0.92, toeL=(0, 0, 14), toeR=(0, 0, -14), mouthOpen=0.7, footL=(0.08, -0.26, 0), footR=(-0.08, -0.06, 0), eyes=(0, 0)),
        k(1.06, L=(0.13, -0.60, 1.06), R=(-0.13, -0.60, 0.96), pos=(0, -0.02, -0.21), chest=(17, 0, 0), squash=0.93, footL=(0.08, -0.26, 0), footR=(-0.08, -0.06, 0), Lcurl=1, Rcurl=1),
        k(1.32, at(OPEN_UP, 0.62, -0.26, 1.30), at(R(OPEN_UP), -0.62, -0.26, 1.30), pos=(0, 0, 0.02), chest=(-5, 0, 0), spine=(-3, 0, 0), hips=(0, 0, 0), head=(-10, 0, 0), eyes=(0, 14), smile=0.9, browsDown=0, browsUp=0.9, mouthOpen=0.6, squash=1.03, footL=(0.03, 0, 0), footR=(-0.03, 0, 0)),
        k(1.7, smile=0.7)]),
    # steps in and flattens a button at arm's length, a little below the chest
    'SlamButton': dict(dur=1.25, base=STAND, beat=0.26, exit=1.0, keys=[
        k(0.0),
        k(0.14, R=(-0.44, 0.02, 1.76), Rf=(0.0, -0.10, 0.99), Rt=(0.9, 0.2, 0.1), Rpole=(-0.8, 0.4, -0.3), Rcurl=0.1, L=(0.56, 0.12, 0.90), chest=(-14, -6, -18), spine=(-8, 0, 0), hips=(-3, 0, -8), head=(2, 0, 14), pos=(0, 0.05, 0.05), toeL=(24, 0, 12), toeR=(24, 0, -12), squash=1.07, browsUp=0.9, mouthOpen=0.7),
        k(0.26, R=(-0.36, -0.62, 1.70), Rf=(0.12, -0.96, -0.22), Rt=(0.98, 0.12, 0.10), Rpole=(-0.75, 0.3, 0.6), Rcurl=0.0, L=(0.58, 0.28, 0.98), chest=(13, 4, 12), spine=(9, 0, 3), hips=(9, 0, 4), head=(-24, 0, -12), pos=(0, -0.20, -0.09), footL=(0.05, -0.18, 0), footR=(-0.04, 0.04, 0), toeL=(0, 0, 10), toeR=(28, 0, -12), squash=0.93, browsUp=0, browsDown=1, mouthOpen=0.9),
        k(0.36, chest=(10, 3, 12), pos=(0, -0.19, -0.06), squash=1.02, R=(-0.36, -0.62, 1.74), mouthOpen=0.7),
        k(0.62, R=(-0.36, -0.62, 1.71), Rf=(0.12, -0.96, -0.22), Rt=(0.98, 0.12, 0.10), Rcurl=0.0, chest=(12, 3, 12), spine=(8, 0, 3), hips=(8, 0, 4), head=(-23, 4, -10), pos=(0, -0.19, -0.07), footL=(0.05, -0.18, 0), footR=(-0.04, 0.04, 0), toeR=(26, 0, -12), squash=1, browsDown=0.6, smile=0.8, mouthOpen=0.3),
        k(0.92, pos=(0, -0.03, 0.01), chest=(0, 0, 2), spine=(0, 0, 0), hips=(0, 0, 0), head=(-4, 0, 0), footL=(0.03, -0.06, 0.03), footR=(-0.02, 0, 0), toeR=(0, 0, -12)),
        k(1.25, smile=0.5)]),
    'Point': dict(dur=1.7, base=STAND, beat=0.34, exit=1.35, keys=[
        k(0.0),
        k(0.18, R=(-0.40, 0.02, 1.30), Rf=(0.05, -0.55, 0.80), Rt=(0.7, 0.5, 0.4), Rpole=(-0.8, 0.4, -0.2), Rcurl=1, Rindex=0.6, chest=(-4, 0, -16), pos=(0, 0.03, 0.01), browsDown=0.6, head=(-2, 0, 10)),
        k(0.34, R=(-0.34, -0.70, 1.34), Rf=(0.04, -0.99, 0.08), Rt=(0.60, 0.0, 0.80), Rpole=(-0.8, 0.1, -0.5), Rcurl=1, Rindex=1, L=(0.45, -0.10, 0.80), Lf=(-0.62, -0.55, -0.50), Lt=(0.30, 0.50, 0.80), Lpole=(0.95, 0.3, 0.15), chest=(8, 0, 14), spine=(3, 0, 4), head=(-6, 0, -12), pos=(0, -0.05, -0.02), squash=1.02, mouthOpen=0.8, browsDown=0.9),
        k(0.55, R=(-0.34, -0.67, 1.30), chest=(6, 0, 12), mouthOpen=0.4), k(0.80, R=(-0.34, -0.70, 1.35), mouthOpen=0.7), k(1.15, R=(-0.34, -0.68, 1.32), Rcurl=1, Rindex=1, chest=(6, 0, 12), spine=(3, 0, 4), head=(-5, 4, -10), pos=(0, -0.04, -0.02), browsDown=0.7, mouthOpen=0.1, smile=0.5, L=(0.45, -0.10, 0.80)),
        k(1.7)]),
    'Wave': dict(dur=2.0, base=STAND, exit=1.6, keys=[
        k(0.0),
        k(0.28, R=(-0.60, -0.26, 1.60), Rf=(0.10, -0.06, 0.98), Rt=(0.95, -0.2, 0.0), Rpole=(-0.7, 0.2, -0.7), Rcurl=0.05, chest=(-3, -5, -4), hips=(0, 5, 0), head=(-5, -9, -4), smile=1, browsUp=0.9, mouthOpen=0.5, pos=(0.02, 0, 0)),
        k(0.48, R=(-0.72, -0.24, 1.54), Rf=(-0.55, -0.06, 0.83), Rt=(0.8, -0.2, 0.5)), k(0.68, R=(-0.54, -0.26, 1.61), Rf=(0.32, -0.06, 0.94), Rt=(0.93, -0.2, -0.3)), k(0.88, R=(-0.72, -0.24, 1.54), Rf=(-0.55, -0.06, 0.83), Rt=(0.8, -0.2, 0.5)),
        k(1.08, R=(-0.54, -0.26, 1.61), Rf=(0.32, -0.06, 0.94), Rt=(0.93, -0.2, -0.3)), k(1.35, R=(-0.66, -0.25, 1.56), Rf=(-0.30, -0.06, 0.93), Rt=(0.9, -0.2, 0.3), chest=(-3, -5, -4), hips=(0, 5, 0), head=(-4, -10, -4), smile=1, mouthOpen=0.4, pos=(0.02, 0, 0)),
        k(2.0, smile=0.6)]),
    'Shrug': dict(dur=1.6, base=STAND, exit=1.25, keys=[
        k(0.0), k(0.14, pos=(0, 0, -0.03), shrug=(-6, -6), chest=(4, 0, 0)),
        k(0.38, L=(0.68, -0.34, 1.06), Lf=(0.75, -0.55, 0.30), Lt=(0.45, 0.35, -0.80), Lpole=(0.45, 0.5, -0.75), Lcurl=0.1, R=(-0.68, -0.34, 1.06), Rf=(-0.75, -0.55, 0.30), Rt=(-0.45, 0.35, -0.80), Rpole=(-0.45, 0.5, -0.75), Rcurl=0.1, shrug=(22, 22), head=(-2, 14, 4), chest=(-3, 0, 0), pos=(0, 0, 0.02), browsUp=1, frown=0.5, eyes=(6, 6)),
        k(0.95, L=(0.68, -0.34, 1.04), R=(-0.68, -0.34, 1.04), shrug=(18, 18), head=(-2, 12, -6), browsUp=0.9, frown=0.6, chest=(-3, 0, 0), eyes=(-6, 6)),
        k(1.6)]),
    # hop back with the hands up; something just blew up
    'Startle': dict(dur=0.95, base=STAND, beat=0.0, exit=0.72, keys=[
        k(0.0),
        k(0.10, at(OPEN_UP, 0.60, -0.40, 1.46), at(R(OPEN_UP), -0.60, -0.40, 1.46), pos=(0, 0.08, 0.13), hips=(-6, 0, 0), spine=(-6, 0, 0), chest=(-8, 0, 0), head=(10, 0, 0), squash=1.09, footL=(0.09, -0.02, 0.10), footR=(-0.09, -0.02, 0.10), toeL=(20, 0, 24), toeR=(20, 0, -24), browsUp=1, mouthOpen=1, shrug=(14, 14)),
        k(0.24, pos=(0, 0.08, -0.12), chest=(2, 0, 0), spine=(4, 0, 0), head=(-2, 0, 0), squash=0.91, footL=(0.09, 0.02, 0), footR=(-0.09, 0.02, 0), toeL=(0, 0, 24), toeR=(0, 0, -24), blink=0.8),
        k(0.50, at(OPEN_UP, 0.52, -0.40, 1.34), at(R(OPEN_UP), -0.52, -0.40, 1.34), pos=(0, 0.03, -0.02), chest=(0, 0, 0), squash=1.02, blink=0, browsUp=0.9, mouthOpen=0.6, shrug=(8, 8)),
        k(0.95, browsUp=0.4)]),
    # hands work while they talk
    'Talk': dict(dur=3.2, loop=True, base=STAND, keys=[
        k(0.0, L=(0.46, -0.42, 1.14), Lf=(0.10, -0.85, 0.50), Lt=(0.35, 0.40, 0.80), Lpole=(0.75, 0.3, -0.6), Lcurl=0.15, R=(-0.50, -0.16, 0.84), Rf=(-0.05, -0.7, -0.7), Rcurl=0.35, chest=(5, 0, 6), head=(-3, 5, 4), mouthOpen=0.6, browsUp=0.5),
        k(0.35, L=(0.56, -0.40, 1.24), chest=(3, 3, 8), head=(-7, 6, 5), mouthOpen=0.15), k(0.6, mouthOpen=0.75, head=(0, 3, 3)), k(0.85, mouthOpen=0.2),
        k(1.1, L=(0.44, -0.42, 1.10), R=(-0.46, -0.42, 1.14), Rf=(-0.10, -0.85, 0.50), Rt=(-0.35, 0.40, 0.80), Rpole=(-0.75, 0.3, -0.6), Rcurl=0.15, chest=(6, 0, 0), head=(-2, 0, 0), mouthOpen=0.8, browsUp=0.9, pos=(0, -0.02, -0.02)),
        k(1.4, L=(0.62, -0.34, 1.22), R=(-0.62, -0.34, 1.22), mouthOpen=0.3, head=(-8, 0, 0), chest=(0, 0, 0), pos=(0, 0, 0.01)), k(1.7, mouthOpen=0.8),
        k(2.0, L=(0.52, -0.18, 0.86), Lf=(0.05, -0.7, -0.7), Lt=(-0.3, -0.6, 0.6), Lcurl=0.35, R=(-0.54, -0.40, 1.26), chest=(4, -3, -8), head=(-6, -6, -5), mouthOpen=0.2, browsUp=0.4),
        k(2.3, R=(-0.44, -0.44, 1.10), head=(1, -4, -4), mouthOpen=0.7), k(2.6, R=(-0.56, -0.40, 1.24), mouthOpen=0.25, head=(-6, -5, -5)), k(2.9, mouthOpen=0.7)]),

    # -- waiting ---------------------------------------------------------------------------------
    'Stand': dict(dur=4.0, loop=True, base=STAND, keys=[
        k(0.0, pos=(0.020, 0, 0), hips=(0, 2.5, 3), chest=(1, -3.5, -2), head=(-1, 2, 7), eyes=(6, 0), L=(0.550, -0.05, 0.755), R=(-0.545, -0.09, 0.745), smile=0.2),
        k(1.2, head=(0, 1, 5)), k(2.0, pos=(-0.020, 0, 0), hips=(0, -2.5, -3), chest=(1, 3.5, 2), head=(-1, -3, -8), eyes=(-8, 0), browsUp=0.35, L=(0.545, -0.09, 0.745), R=(-0.550, -0.05, 0.755)), k(3.2, head=(-2, -1, -4), browsUp=0.05)],
        add=dict(spine=lambda t: (1.4 * sin(t, 2), 0, 0), shrug=lambda t: (2.0 * sin(t, 2, -0.1),) * 2)),
    'LookAround': dict(dur=2.6, base=STAND, exit=2.2, keys=[
        k(0.0), k(0.35, head=(-2, 4, 38), eyes=(16, 0), chest=(1, 0, 12), browsUp=0.4), k(0.95, head=(0, 5, 40), eyes=(14, 0), chest=(1, 0, 13), browsUp=0.6),
        k(1.35, head=(5, -3, -34), eyes=(-16, 0), chest=(1, 0, -12), blink=0, browsUp=0.2), k(1.15, blink=0.9), k(1.95, head=(0, -5, -40), eyes=(-14, 4), chest=(1, 0, -14), browsUp=0.8), k(2.6)]),
    # scratches the head, thinking
    'Scratch': dict(dur=2.6, base=STAND, exit=2.2, keys=[
        k(0.0), k(0.40, R=(-0.45, -0.20, 1.90), Rf=(0.50, 0.05, 0.86), Rt=(0.45, -0.85, 0.1), Rpole=(-0.95, 0.0, -0.1), Rcurl=0.45, RHead=1, head=(4, -10, 6), eyes=(6, 14), browsUp=0.6, chest=(0, 3, 4), hips=(0, -4, 0), pos=(-0.02, 0, 0)),
        k(0.60, R=(-0.43, -0.18, 1.96)), k(0.78, R=(-0.46, -0.20, 1.89)), k(0.96, R=(-0.43, -0.18, 1.96)), k(1.14, R=(-0.46, -0.20, 1.89)), k(1.32, R=(-0.43, -0.18, 1.96)),
        k(1.70, R=(-0.45, -0.20, 1.90), Rf=(0.50, 0.05, 0.86), Rt=(0.45, -0.85, 0.1), Rcurl=0.45, RHead=1, head=(3, -12, 4), eyes=(-6, 14), browsUp=0.8, chest=(0, 3, 4), hips=(0, -4, 0), pos=(-0.02, 0, 0)), k(1.95, RHead=1), k(2.6, RHead=0)]),
    # hands on hips, rocks from heels to toes, taps a foot
    'Fidget': dict(dur=2.8, base=STAND, exit=2.4, keys=[
        k(0.0), k(0.40, HIPS, R(HIPS), chest=(-3, 0, 0), head=(-4, 0, 0)), k(0.62, pos=(0, -0.03, 0.05), toeL=(28, 0, 12), toeR=(28, 0, -12), hips=(3, 0, 0)), k(0.92, pos=(0, 0.02, -0.01), toeL=(0, 0, 12), toeR=(0, 0, -12), hips=(-2, 0, 0)),
        k(1.10, toeR=(-24, 0, -20), pos=(0.03, 0, 0), hips=(0, 4, 0), head=(-2, 8, -8), eyes=(-10, 6)), k(1.24, toeR=(0, 0, -20)), k(1.40, toeR=(-24, 0, -20)), k(1.54, toeR=(0, 0, -20)), k(1.70, toeR=(-24, 0, -20)), k(1.84, toeR=(0, 0, -20)),
        k(2.10, HIPS, R(HIPS), chest=(-3, 0, 0), pos=(0.02, 0, 0), hips=(0, 3, 0), head=(-3, 6, -6)), k(2.8)]),
    # bouncing on the toes, fists up: your turn
    'Ready': dict(dur=1.0, loop=True, base=STAND, keys=[
        k(0.0, FISTS, R(FISTS), pos=(0.03, -0.02, -0.075), hips=(6, 3, 0), spine=(5, 0, 0), chest=(8, -3, 8), head=(-14, 2, -6), toeL=(4, 0, 14), toeR=(10, 0, -14), footL=(0.07, -0.05, 0), footR=(-0.07, 0.05, 0), browsDown=0.55, smile=0.6, squash=0.98),
        k(0.25, pos=(0.0, -0.02, 0.01), toeL=(24, 0, 14), toeR=(28, 0, -14), squash=1.02, L=(0.36, -0.46, 1.28), R=(-0.34, -0.42, 1.20)),
        k(0.50, pos=(-0.03, -0.02, -0.075), hips=(6, -3, 0), chest=(8, 3, 4), head=(-14, -2, -2), toeL=(10, 0, 14), toeR=(4, 0, -14), squash=0.98, L=(0.35, -0.44, 1.22), R=(-0.35, -0.44, 1.22)),
        k(0.75, pos=(0.0, -0.02, 0.01), toeL=(28, 0, 14), toeR=(24, 0, -14), squash=1.02, L=(0.34, -0.42, 1.20), R=(-0.36, -0.46, 1.28))]),
    # on tiptoe, nibbling the nails, eyes on the floor
    'Nervous': dict(dur=2.4, loop=True, base=STAND, keys=[
        k(0.0, NIBBLE, R(NIBBLE), pos=(0.02, 0, 0.0), hips=(4, 3, 0), spine=(5, 0, 0), chest=(9, -2, 5), head=(9, 3, 12), eyes=(8, -20), toeL=(22, 0, -4), toeR=(22, 0, 4), footL=(-0.035, 0, 0), footR=(0.035, 0, 0), browsUp=0.9, frown=0.45, mouthOpen=0.12, shrug=(14, 14)),
        k(0.5, pos=(0.02, 0, 0.02), head=(12, 3, 10), eyes=(4, -24)), k(0.8, head=(2, 4, 26), eyes=(18, 0), browsUp=1.0), k(1.15, head=(2, 3, 24), eyes=(16, 0)), k(1.05, blink=0), k(1.2, blink=1, pos=(-0.02, 0, 0.0), hips=(4, -3, 0)), k(1.3, blink=0),
        k(1.45, head=(10, -3, -14), eyes=(-6, -22), chest=(9, 2, -5)), k(1.8, head=(2, -4, -28), eyes=(-18, 0), pos=(-0.02, 0, 0.02)), k(2.15, head=(2, -3, -25), eyes=(-16, 0), browsUp=1.0)],
        add=dict(pos=lambda t: (0.007 * sin(t, 0.12), 0, 0.006 * sin(t, 0.24)), hips=lambda t: (0, 0, 2.2 * sin(t, 0.12)))),
    # ducks under both arms, trembling
    'Cower': dict(dur=1.2, loop=True, base=STAND, keys=[
        k(0.0, OVERHEAD, R(OVERHEAD), pos=(0, 0.05, -0.20), hips=(10, 0, 0), spine=(7, 0, 0), chest=(8, 0, 0), head=(-3, 4, 0), footL=(-0.02, 0, 0), footR=(0.02, 0, 0), toeL=(0, 0, -8), toeR=(0, 0, 8), blink=0.9, frown=0.8, mouthOpen=0.35, browsUp=0.8, shrug=(18, 18), squash=0.95),
        k(0.55, head=(1, -4, 0), blink=0.9), k(0.70, blink=0.15, eyes=(8, -10)), k(0.95, blink=0.15, eyes=(-8, -10), head=(-2, 0, 0)), k(1.08, blink=0.9)],
        add=dict(pos=lambda t: (0.010 * sin(t, 0.1), 0, 0), chest=lambda t: (0, 1.4 * sin(t, 0.1, 0.25), 0))),

    # -- reactions -------------------------------------------------------------------------------
    # yes! elbow down, knee up, twice
    'Cheer': dict(dur=1.9, base=STAND, exit=1.6, keys=[
        k(0.0),
        k(0.20, FIST_UP, R(FIST_UP), L=(0.44, -0.24, 1.72), R=(-0.44, -0.24, 1.72), pos=(0, 0, 0.05), toeL=(28, 0, 12), toeR=(28, 0, -12), chest=(-9, 0, 0), head=(-12, 0, 0), browsUp=0.8, mouthOpen=0.4, squash=1.06),
        k(0.38, R=(-0.40, -0.26, 1.02), Rf=(0.0, -0.80, 0.60), Rt=(0.2, 0.55, 0.80), Rpole=(-0.55, 0.8, -0.1), Rcurl=1, L=(0.62, -0.20, 1.40), pos=(0.03, 0, -0.05), hips=(4, 5, 6), spine=(8, 0, 0), chest=(16, -7, -12), head=(-14, 6, 6), footR=(0.0, -0.18, 0.22), toeR=(-6, 0, -10), footL=(-0.05, 0, 0), toeL=(0, 0, 12), mouthOpen=1, smile=1, browsDown=0.6, browsUp=0, blink=0.4, squash=0.95),
        k(0.56, R=(-0.40, -0.26, 1.04), pos=(0.03, 0, -0.03), chest=(14, -7, -12), footR=(0.0, -0.16, 0.18), footL=(-0.05, 0, 0)),
        k(0.80, FIST_UP, R(FIST_UP), L=(0.44, -0.24, 1.72), R=(-0.44, -0.24, 1.72), pos=(0, 0, 0.18), hips=(0, 0, 0), spine=(-5, 0, 0), chest=(-9, 0, 0), head=(-12, 0, 0), footL=(0.05, 0, 0.16), footR=(-0.05, 0, 0.16), toeL=(36, 0, 12), toeR=(36, 0, -12), browsDown=0, browsUp=1, blink=0, squash=1.07),
        k(1.02, L=(0.40, -0.26, 1.02), Lf=(0.0, -0.80, 0.60), Lt=(-0.2, 0.55, 0.80), Lpole=(0.55, 0.8, -0.1), Lcurl=1, R=(-0.62, -0.20, 1.40), pos=(-0.03, 0, -0.06), hips=(4, -5, -6), spine=(8, 0, 0), chest=(16, 7, 12), head=(-14, -6, -6), footL=(0.0, -0.18, 0.22), toeL=(-6, 0, 10), footR=(0.05, 0, 0), toeR=(0, 0, -12), browsDown=0.6, browsUp=0, blink=0.4, squash=0.94),
        k(1.20, L=(0.40, -0.26, 1.04), pos=(-0.03, 0, -0.03), chest=(14, 7, 12), footL=(0.0, -0.16, 0.18), footR=(0.05, 0, 0), mouthOpen=0.9, squash=1),
        k(1.50, FISTS, R(FISTS), chest=(2, 0, 0), spine=(0, 0, 0), hips=(0, 0, 0), head=(-6, 0, 0), pos=(0, 0, 0), footL=(0.02, 0, 0), footR=(-0.02, 0, 0), toeL=(0, 0, 12), browsDown=0, browsUp=0.6, blink=0, smile=1, mouthOpen=0.5),
        k(1.9, smile=0.8)]),
    # raise the roof, stepping side to side
    'Dance': dict(dur=2.0, loop=True, fps=24, base=STAND, keys=[k(0, smile=1, browsUp=0.7)], fn=lambda t: (lambda b, s: {
        **{n: v for side, m in (('L', 1), ('R', -1)) for n, v in {
            side: (m * (0.56 + 0.05 * b), -0.26, 1.60 + 0.17 * b), f'{side}f': (m * 0.35, 0.35, 0.85), f'{side}t': (-m * 0.85, 0.45, 0.1), f'{side}pole': (m * 0.9, 0.0, -0.4), f'{side}curl': 0.08}.items()},
        'pos': (0.075 * s, 0, -0.055 + 0.05 * b), 'hips': (0, 7 * s, 8 * s), 'chest': (-3 - 4 * b, -9 * s, -10 * s), 'head': (-7 + 5 * b, 9 * s, 6 * s), 'mouthOpen': 0.55 + 0.35 * b, 'squash': 1 + 0.025 * b,
        'footL': (0.05 + 0.02 * s, 0, 0.09 * max(0, -s) ** 1.5), 'footR': (-0.05 + 0.02 * s, 0, 0.09 * max(0, s) ** 1.5), 'toeL': (18 * max(0, -s), 0, 16), 'toeR': (18 * max(0, s), 0, -16),
        'shrug': (10 * b, 10 * b)})(np.cos(2 * np.pi * (t / 0.5 - 0.35)), sin(t, 1.0))),
    # stamps, throws the arms down, droops
    'Slump': dict(dur=2.6, base=STAND, exit=2.2, keys=[
        k(0.0), k(0.18, FIST_UP, R(FIST_UP), L=(0.50, -0.30, 1.44), R=(-0.50, -0.30, 1.44), footR=(-0.02, -0.08, 0.20), toeR=(10, 0, -12), pos=(0.03, 0, 0.03), chest=(-7, 0, 0), head=(-8, 0, 0), browsDown=1, frown=1, mouthOpen=0.8, blink=0.5, squash=1.05),
        k(0.34, L=(0.56, -0.24, 0.72), Lf=(0.1, -0.35, -0.93), Lcurl=1, R=(-0.56, -0.24, 0.72), Rf=(-0.1, -0.35, -0.93), Rcurl=1, footR=(-0.02, 0, 0), toeR=(0, 0, -12), pos=(0, 0, -0.10), chest=(18, 0, 0), spine=(10, 0, 0), head=(-6, 0, 0), squash=0.93, mouthOpen=0.5),
        k(0.50, pos=(0, 0, -0.05), squash=1.02, chest=(12, 0, 0), spine=(6, 0, 0)),
        k(0.75, head=(12, 6, 14), browsDown=0.6, blink=0.8, mouthOpen=0.1), k(1.00, head=(12, -4, -14)), k(1.25, head=(12, 4, 10)),
        k(1.60, L=(0.50, -0.26, 0.70), Lcurl=0.4, R=(-0.50, -0.26, 0.70), Rcurl=0.4, shrug=(-10, -10), head=(13, 0, 0), chest=(15, 0, 0), spine=(9, 0, 0), pos=(0, 0, -0.07), browsDown=0, browsUp=0.6, frown=1, blink=0.5, squash=0.97),
        k(2.05, shrug=(-9, -9), head=(13, 3, 0), chest=(14, 0, 0), spine=(10, 0, 0), pos=(0, 0, -0.065), frown=0.9, blink=0.4), k(2.6, frown=0.4)]),
    # droops with nothing to lean on: big sighs, a kick at the floor
    'Sulk': dict(dur=4.8, loop=True, base=STAND, keys=[
        k(0.0, L=(0.46, -0.24, 0.72), R=(-0.46, -0.24, 0.72), chest=(16, 0, 0), spine=(9, 0, 0), head=(14, 5, 6), eyes=(4, -14), frown=0.9, browsUp=0.6, blink=0.35, pos=(0.01, 0, -0.05), shrug=(-10, -10), footL=(0, 0, 0), footR=(0, 0, 0), toeR=(0, 0, -8)),
        k(0.9, chest=(8, 0, 0), spine=(4, 0, 0), head=(6, 5, 6), shrug=(6, 6), mouthOpen=0.0, pos=(0.01, 0, -0.03)), k(1.5, chest=(18, 0, 0), spine=(10, 0, 0), head=(17, 4, 4), shrug=(-12, -12), mouthOpen=0.35, blink=0.7, pos=(0.01, 0, -0.06)), k(2.0, mouthOpen=0),
        k(2.6, head=(14, -4, -8), eyes=(-6, -14), blink=0.3, footR=(0, 0, 0), toeR=(0, 0, -8), pos=(0.03, 0, -0.05)), k(2.85, footR=(0.01, 0.12, 0.05), toeR=(20, 0, -8), pos=(0.035, 0, -0.045)), k(3.05, footR=(0.01, -0.16, 0.06), toeR=(-14, 0, -8), hips=(0, 3, -6)),
        k(3.4, footR=(0, 0, 0), toeR=(0, 0, -8), hips=(0, 0, 0), pos=(0.01, 0, -0.05)), k(4.1, head=(9, -6, -22), eyes=(-14, 0), browsUp=0.8)]),
}
CLIPS.update(MOVES)
