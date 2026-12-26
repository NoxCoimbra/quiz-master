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
| `animate.py` | clips, portrait poses, FK/IK solver, spring follow-through for hair |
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
thumbnail. No GLB build needed. The server test checks that every preset is valid.

## What the game relies on

- glTF space: feet at y=0, faces +Z, about 2.5 units tall. Quantized with `KHR_mesh_quantization`, which three.js reads without a
  decoder, so nothing is fetched at runtime. Morph deltas stay float: the loader bundled with drei mis-scales sparse 16-bit ones.
- Clips: `Idle` `Answered` `Win` `Lose` loop; `Buzz` `Correct` `Wrong` start and end at the idle pose, hands on the desk.
- Morphs: `mouthOpen` `smile` `frown` `blink` `browsUp` `browsDown`.
- `<PlayerCharacter recipe mood dimmed />` merges the chosen parts into two skinned meshes with vertex colours: two draw calls per
  contestant whatever the mix. Identical recipes share geometry.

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
