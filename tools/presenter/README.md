# Doutor Perguntas — 3D host

The character is authored entirely by script (no GUI, no downloaded assets): original work, no third-party meshes,
rigs or motion data.

| File | What it does |
| --- | --- |
| `sdf.py` | small modelling kit: distance-field primitives, smooth booleans, surface-nets mesher |
| `character.py` | proportions, skeleton, every surface, skin weights, facial morph targets |
| `animate.py` | the clips: key poses, FK/IK solver, spring follow-through for the quiff and tie |
| `build.py` | assembles it in Blender and exports `client/public/models/doutor-perguntas.glb` |
| `render.py` | Cycles review stills (turnaround, morphs, clip frames) |

## Regenerate

Needs Python 3.13 (what the `bpy` 5.3 wheel targets):

```bash
python3.13 -m venv .venv-presenter && . .venv-presenter/bin/activate
pip install bpy==5.3.1 numpy
python tools/presenter/build.py                    # writes the GLB, about 30 s
python tools/presenter/build.py --blend /tmp/d.blend --glb /tmp/d.glb   # keep a .blend, leave the game alone
python tools/presenter/render.py /tmp/d.blend /tmp/out turn
python tools/presenter/render.py /tmp/d.blend /tmp/out morph smile=1 blink=1+mouthOpen=0.5
python tools/presenter/render.py /tmp/d.blend /tmp/out clip Intro:0.6 Celebrate:0:0.5
```

## What the game relies on

- glTF space: feet at y=0, faces +Z, about 2.5 units tall. No Draco/meshopt, so nothing is fetched at runtime.
- Clips: `Idle` `Talk` `Think` `Celebrate` `Taunt` loop; `Intro` `Ask` `Correct` `Wrong` start and end near the idle pose.
- Morphs: `mouthOpen` `smile` `frown` `mouthNarrow` `blink` `browsUp` `browsDown`.
- Bones used by code: `hips` `neck` `head` `eye_L` `eye_R`.
- One material per part (`Suit`, `Lapel`, `Trousers`, `Shirt`, `Tie`, `Hair`, `Skin`, `Lens`, `Rim`, `Shoes`, `Mic`…).
  Recolour from React, no export needed: `<DoutorPerguntas colors={{ Suit: '#8e3b46', Lapel: '#6d2a35' }} />`.
