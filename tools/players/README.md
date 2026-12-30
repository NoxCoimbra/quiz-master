# Contestants — modular player characters

Every contestant is a **recipe**: one part per slot plus ten colours. Parts are authored entirely by script (original work,
no downloaded meshes, rigs or motion data), share one skeleton and one set of clips, and mix freely.

```json
{ "body": "stocky", "head": "round", "hair": "afro", "face": "lashes", "facialHair": "none", "eyewear": "cateye",
  "top": "disco-shirt", "bottom": "flares", "shoes": "platforms", "accessory": "boa",
  "colors": { "skin": "#8a5233", "hair": "#4a2440", "hat": "…", "hatAccent": "…", "eyewear": "…", "top": "…",
              "topAccent": "…", "bottom": "…", "shoes": "…", "accessory": "…" } }
```

`shared/players/catalog.json` is the single source of truth, read by the server, the phones, the TV and these scripts: slots and
part ids, colour keys, materials (which colour, shade, gloss), body/head shapes, per-part extras, and the presets.

| File | What it does |
| --- | --- |
| `sdf.py` | distance-field modelling, surface-nets mesher, painting by cutting along level sets, sliver clean-up |
| `rig.py` | skeleton, trunk profile, skin-weight recipes |
| `kit.py` | turns fields and small grids into pieces (triangles, weights, morphs, material names) |
| `body.py` `faces.py` `clothes.py` | the parts |
| `animate.py` | FK/IK solver, desk clips, portrait poses, spring follow-through for hair |
| `moves.py` | free-standing clips: locomotion, jumps, falls, physical actions, waiting, reactions |
| `strips.py` `check.py` | judging motion: contact strips over a moving ruler; foot slip, loop closure and contact points in numbers |
| `library.py` | builds all parts in parallel, cached in `.cache/` |
| `assemble.py` | recipe → character for the renders; mirrored by `client/src/display3d/players/assemble.js` |
| `build.py` | writes `client/public/models/players/parts.glb` |
| `render.py` `sheets.py` | Cycles stills, thumbnails, art sheets |

## Regenerate

Python 3.13 (what the `bpy` 5.3 wheel targets):

```bash
python3.13 -m venv .venv-players && . .venv-players/bin/activate
pip install bpy==5.3.1 numpy pillow
python tools/players/build.py                                                   # parts.glb, about 2 min cold
python tools/players/render.py client/public/models/players/thumbs thumbs       # phone picker
python tools/players/sheets.py /tmp/players                                     # sheet-presets.png, sheet-mix.png
python tools/players/check.py                                                   # fails if a planted foot slides or a loop pops
python tools/players/strips.py /tmp/strips Run Fall --who chef hippie           # every frame side by side, side and 3/4 view
python tools/players/render.py /tmp/players clip Buzz:0.3 Lose:0 --who granny   # any clip frame on any preset
```

## Add a part

1. Write a function returning a list of pieces in `faces.py` (hair, face, facialHair, eyewear) or `clothes.py` (top, bottom, shoes,
   accessory) and add it to that file's table. Use the existing material names, so tinting works by itself.
2. Add the id to `slots` in the catalogue. Optional extras go under `parts` (`materials` renames, `hides`, a face's `nose` and `rest`).
3. Run `build.py` and look at it on several bodies.

Clothes layer by growth over `rig.torso`: bottoms ≤ 0.028, tucked tops ≤ 0.018, loose tops ≥ 0.045, accessories ≥ 0.06. Hair fits
`body.cranium`. A new **body or head shape** needs no modelling: it is a warp profile under `shapes` in the catalogue
(`[height, width ×, depth ×, shift]`), applied to every part when the character is assembled.

## Add a preset

Add it to `presets` in the catalogue (id, name in pt and en, recipe), give it a portrait in `POSES` in `animate.py`, render its
thumbnail. Names are short archetypes (A Diva, O Chef). No GLB build needed. The server test checks that every preset is valid.

## What the game relies on

- glTF space: feet at y=0, faces +Z, about 2.5 units tall. Quantized with `KHR_mesh_quantization`, which three.js reads without a
  decoder, so nothing is fetched at runtime. Morph deltas stay float: the loader bundled with drei mis-scales sparse 16-bit ones.
- Clips: see below. Every clip keeps its name; stages and moods refer to them.
- Morphs: `mouthOpen` `smile` `frown` `blink` `browsUp` `browsDown`.
- `<PlayerCharacter recipe mood stance motion dimmed />` merges the chosen parts into two skinned meshes with vertex colours: two draw calls per
  contestant whatever the mix. Identical recipes share geometry.

## Clips

24 fps baked keys (locomotion 48, `Fall` 30). Rest pose: *desk* = hands on a podium, *free* = arms at the sides (`STAND`).
Extra fields travel in the GLB (`animations[].extras`): `loop`, `speed`, `beat` (the instant it happens), `exit` (may blend out).

| Kind | Clips |
| --- | --- |
| Desk | `Idle` `Answered` `Win` `Lose` loop; `Buzz` `Correct` `Wrong` once |
| Locomotion | `Walk` 0.75 s, stride 0.776, **1.03 u/s**; `Run` 0.5 s, stride 1.667, **3.33 u/s**; `Turn` little steps on the spot |
| Air | `JumpStart` (leaves the ground at 0.42 s) → `JumpAir` loop → `Land`; `Fall` loop; `GetUp` from sitting |
| Actions | `Throw` (hand opens at 0.50 s), `Header` (contact 0.30), `Juggle` loop (contact at 0), `PullLever` (starts down 0.55), `SlamButton` (contact 0.26), `Point`, `Wave`, `Shrug`, `Startle`, `Talk` loop |
| Waiting | `Stand` loop; `LookAround` `Scratch` `Fidget` now and then; `Ready` (your turn), `Nervous` (tiptoe, nails), `Cower`, `Dizzy` loops |
| Reactions | `Cheer` once, `Dance` loop; `Slump` once, `Sulk` loop |

Speeds are model units per second at playback rate 1, for the average body. The game never sets a playback rate: it advances the
walk/run cycle by the distance covered (divided by the character's scale), so feet stay planted at any speed.

In the game (`client/src/display3d`):

- `players/cast.js` says which clip each mood plays, at a desk and free-standing. Several clips for one mood = each character picks one.
- `players/PlayerCharacter.jsx` layers them: action > locomotion > mood, with per-character pace, phase and fidgets. It listens to a
  *motion* ref (`makeMotion()`): `{ speed, turning, action: { name, time, hold }, look }`, written every frame by whoever moves it.
- `players/arms.js` poses the arms by IK on top of any clip: `motion.carry` holds a ball in both hands (the bomb), mood `clap` claps.
- `players/moods.js` `standingsMoods()` decides who dances in the standings: only first place (mood `dance`).
- `rounds/motion.jsx` `<Mover target turn via within leap fall action look clock from …>` is how a stage moves a character: it runs,
  walks, jumps or falls there and turns back to the camera. `rounds/travel.js` is the maths, pure functions of elapsed time.
- `node server/scripts/stage/film.mjs <round> <folder>` films key moves frame by frame in game time.

## Future: player-built characters

Already in place:

- **Protocol**: `player:join` carries a full recipe, and state sync sends it back out. A custom recipe needs no protocol change.
- **Validator**: `server/src/players/recipe.js` rejects unknown slots, parts and colour keys and anything that is not `#rrggbb`.
  An invalid recipe never blocks a join; the team keeps its previous or default character.
- **Runtime assembly and tinting**: any combination renders on the TV in all moods.

Missing:

- **Builder UI**, with a live preview. `PlayerCharacter` can draw it, but phones load no three.js today: decide between shipping it
  to phones and showing the preview on the TV. Custom recipes also have no thumbnail, so avatars fall back to the initial.
- **Changing character after joining**: only `player:join` sets it.
- **Curation**: colours are free, so low-contrast or tasteless choices are possible (suggest palettes instead of a free picker). Team
  names are not moderated either.
- **Persistence**: a character lives as long as the server's game. Keeping a wardrobe needs storage on the phone or an account.
- **Hats and hair share a slot** on purpose, so nothing clips; splitting them needs hat-safe hair variants.
