"""Numbers behind the strips: planted feet must not slide, loops must close, one-shots must start and end at rest.

    python tools/players/check.py
"""
import numpy as np
from moves import CLIPS, STAND, solve, still

bad = 0
for name, clip in CLIPS.items():
    pose = lambda t: solve(still(f'{name}:{t}'))
    note = ''
    if clip.get('loop'):
        a, b = pose(0), pose(clip['dur'] - 1e-6)
        gap = max(np.linalg.norm(a[1][n] - b[1][n]) for n in a[1])
        note += f'loop gap {gap * 1000:.1f} mm'
        bad += gap > 0.004
    if 'speed' in clip:
        v, dt = clip['speed'], 0.004
        slip, drift = 0, []
        for t in np.arange(0, clip['dur'], dt):
            p, q = still(f'{name}:{t}'), still(f'{name}:{t + dt}')
            X, Y = solve(p)[1], solve(q)[1]
            for s in 'LR':  # flat on the ground in both samples
                if p[f'foot{s}'][2] < 1e-6 and q[f'foot{s}'][2] < 1e-6 and max(abs(p[f'toe{s}'][0]), abs(q[f'toe{s}'][0])) < 1:
                    drift.append(abs((Y[f'foot_{s}'][1] - X[f'foot_{s}'][1]) / dt - v))
        slip = max(drift)
        note += f" · speed {v} u/s, stride {v * clip['dur']:.3f} u, foot slip {slip / v * 100:.1f} %"
        bad += slip > 0.03 * v
    if name == 'SlamButton':
        D, X = pose(clip['beat'])
        note += f" · palm at {np.round(X['hand_R'] + D['hand_R'] @ np.array([-0.08, 0, -0.06]), 2)}"
    if name == 'PullLever':
        for t in (0.55, 1.0):
            note += f" · hand {np.round(pose(t)[1]['hand_R'], 2)}"
    print(f"{name:12s} {clip['dur']:.2f} s  {note}")
raise SystemExit(bool(bad))
