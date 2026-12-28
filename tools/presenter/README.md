# Doutor Perguntas — 3D host

The character is authored entirely by script (no GUI, no downloaded assets): original work, no third-party meshes,
rigs or motion data.

| File | What it does |
| --- | --- |
| `sdf.py` | small modelling kit: distance-field primitives, smooth booleans, surface-nets mesher |
| `variants.py` | the looks: one preset per man (hair, moustache, glasses, clothes, build, palette) |
| `character.py` | proportions, skeleton, every surface, skin weights, facial morph targets |
| `animate.py` | the clips: key poses, FK/IK solver, spring follow-through for the quiff and tie |
| `build.py` | assembles a look in Blender and exports its GLB to `client/public/models/` |
| `render.py` | Cycles review stills (turnaround, morphs, clip frames) |

## Regenerate

Needs Python 3.13 (what the `bpy` 5.3 wheel targets):

```bash
python3.13 -m venv .venv-presenter && . .venv-presenter/bin/activate
pip install bpy==5.3.1 numpy
python tools/presenter/build.py                    # classic look -> doutor-perguntas.glb, about 30 s
python tools/presenter/build.py --variant disco    # -> doutor-disco.glb
python tools/presenter/build.py --variant disco --blend /tmp/d.blend --out /tmp/d.glb   # keep a .blend, leave the game alone
python tools/presenter/render.py /tmp/d.blend /tmp/out turn
python tools/presenter/render.py /tmp/d.blend /tmp/out morph smile=1 blink=1+mouthOpen=0.5
python tools/presenter/render.py /tmp/d.blend /tmp/out clip Intro:0.6 Applaud:0:0.2
python tools/presenter/render.py /tmp/d.blend /tmp/out look disco body=Intro:1.45 face=Intro:1.05 action=Point:0.5
```

## Looks

The admin picks the look in the lobby (classic, disco or silver) and the server syncs it to every display.
`/display?mode=animated&look=<id>` overrides it on that display only (not remembered; unknown ids fall back to `classic`).

| id | the man |
| --- | --- |
| `classic` | brown quiff, horseshoe moustache, gold aviators, teal suit, mustard tie. Must stay byte-identical: `cmp` a rebuild against the committed GLB after touching the builder |
| `orange` | classic in a burnt-orange suit, darker hair, amber lenses in dark rims. Colours only, so the game recolours the classic GLB (`doutorLooks.js`) instead of loading another file |
| `crooner` | black pompadour, pencil moustache, rose aviators, powder-blue tuxedo, burgundy bow tie, pleated shirt front with studs |
| `shaggy` | collar-length sandy hair, walrus moustache into mutton chops, cream "TV" frames with green lenses, mustard blazer over a brown turtleneck |
| `silver` | silver side-swept quiff, handlebar moustache, heavy black square frames, burgundy jacket, gold cravat with a pin, a little belly |
| `disco` | afro, chevron moustache, round pink lenses, cream suit with flares, open orange collar, medallion on the tie bones, deeper skin, taller and leaner |

A new look is a `look(...)` entry in `variants.py`, a GLB built with `--variant`, a line in
`client/src/display3d/presenters/doutorLooks.js` and its id in `shared/presenters/looks.json` (`offered` = shown in the
admin picker, which also needs a name in `PresenterPicker.jsx` and a thumbnail in `client/public/models/presenters/thumbs/`). Every look keeps the same bones, clips and morphs; a different
build (`build=`) stretches the finished mesh and skeleton, and the clips carry over as rotations.

## What the game relies on

- glTF space: feet at y=0, faces +Z, about 2.5 units tall. No Draco/meshopt, so nothing is fetched at runtime.
- Clips: `Idle` `Talk` `Talk2` `Talk3` `Think` `Applaud` loop; `Intro` `Ask` `Correct` `Wrong` `Laugh` `Card` `Glasses` `Point` `LookAround`
  start and end near the idle pose; `Walk` `WalkTalk` `Run` `Turn` are locomotion. He never dances. `presenters/acting.js` (when to do
  what, and the clip lengths) and `STRIDE` in `DoutorPerguntas.jsx` (metres per step cycle) mirror `animate.py`.
- Morphs: `mouthOpen` `smile` `frown` `mouthNarrow` `blink` `browsUp` `browsDown`.
- Bones used by code: `hips` `neck` `head` `eye_L` `eye_R` `shin_L` `foot_L` (leg length sets the stride).
- One material per part (`Suit`, `Lapel`, `Trousers`, `Shirt`, `Tie`, `Hair`, `Skin`, `Lens`, `Rim`, `Shoes`, `Mic`…); the game takes
  its colours from the GLB.
  Recolour from React, no export needed: `<DoutorPerguntas colors={{ Suit: '#8e3b46', Lapel: '#6d2a35' }} />`.
