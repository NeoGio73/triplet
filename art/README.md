# Triplet: the art pass

Build step 9 of `HANDOFF.md` section 14. The ship is made in Blender, baked, and loaded by the game over the graybox.
The graybox still decides how the game plays: where the student can walk, what they bump into, the consoles' screens,
the clocks, signs, board, cards, lever and reticle. So the art changes how the ship looks, never how the game works, and
if the model is missing the graybox stays.

The style follows the author's references: a bright white ship with ISS-like rack panels and blue handrails, plated
floors with blue kick panels, chamfered ceiling edges with light strips, ribbed ceilings with light panels, dark bolted
window frames like the Cupola's, and hatch-style doorways with bronze brackets. The reference images are iStock
pictures: they show the look, and nothing from them may go into the game.

## The files

| File | What it is |
| --- | --- |
| `layout.json` | The ship as the game builds it: rooms, openings, windows, consoles, wall items, lights, furniture, spawn points. Written by `game/tools/dump-layout.mjs`. Do not edit it: change `game/src/ship.js` and run the tool again |
| `blender/build_ship.py` | Builds the styled ship from `layout.json` into a new file, with every room's walls, floor, ceiling, windows, doors, consoles and furniture |
| `blender/export.py` | Bakes and exports the (dressed) ship into `game/public/models/` |
| `blender/build_planets.py` | Bakes the worlds seen through the windows (Earth, the Moon, the rocky planet, the gas giant, the icy moon, the asteroid) into `game/public/textures/planets/` |
| `sources/` | Earth's coastlines (Natural Earth, public domain), with their source |
| `fonts/` | The Inter subset the sign placards are lettered in (SIL Open Font License, in `fonts/OFL.txt`). Used by `game/tools/build-signs.mjs` only; it never ships with the game |
| `ship_base.blend` | What `build_ship.py` makes. Not in git (`*.blend` is ignored): rebuild it with the script, or ask Claude for a copy |

Both scripts are written for **Blender 5.2 LTS** and are tested with it (the `bpy` 5.2.0 module).

## The workflow

1. **Get the base file.** In Blender 5.2: File > New > General, then the Scripting tab, Open `art/blender/build_ship.py`,
   Run Script. It replaces everything in the open file with the ship. Or from a shell:

   ```bash
   blender --background --python art/blender/build_ship.py -- --out art/ship_base.blend
   ```

2. **Save a copy to dress**, for example `art/ship_dressed.blend`. Dress the copy, never the base file: running the script
   again rebuilds the base from scratch (it does so whenever the game's layout changes), and your dressing would be lost.

3. **Dress it** with BlenderKit models and materials. Put everything you add in the collection `SHIP` (or a collection
   inside it): only `SHIP` is exported.
   - **CC0 only.** Set BlenderKit's license filter to CC0. This repository is public and serves its files as they are
     (handoff section 5), so a "Royalty Free" asset cannot go in. Add a line to `game/CREDITS.md` for each asset you use:
     its name, author, link and license.
   - **Leave the game's things clear.** The collection `GAME_MARKERS` shows, as wire planes and empties, where the game
     draws its own screens, clocks, signs, the evidence board and its cards, the reserve gauge and the airlock control,
     the lever and the spawn points. Do not cover them.
   - **Mind where the student walks.** Furniture you add does not stop the student by itself. Keep the middle of each
     room and the lanes between the doors and the consoles clear, or add a box named `BLOCK_<anything>` round the new
     piece: the game turns it into an invisible wall.
   - **Any material.** Procedural materials, as BlenderKit's usually are, are baked to textures by the export.
   - **Keep it light.** The whole ship should stay under about 150,000 faces and `ship.glb` under about 15 MB, so school
     Chromebooks can run it. The export writes the numbers to `game/public/models/ship.report.json`.

4. **Export.** With the dressed file open, Scripting tab, Open `art/blender/export.py`, Run Script. Or:

   ```bash
   blender --background art/ship_dressed.blend --python art/blender/export.py
   ```

   Add `-- --draft` for a quick check (small, noisy bakes). The full export takes a few minutes per room on a CPU. It
   writes `game/public/models/ship.glb`, `ao/<room>.webp` and, if there were procedural materials,
   `baked/<room>_color.webp` and `baked/<room>_rough.webp`. It does not save your .blend.

5. **Look at it in the game**: `cd game && npm run dev`, then http://localhost:5180/. Add `?tier=medium` or `?tier=low`
   to see the baked lighting the slower tiers use, and `?graybox` to compare with the graybox.

## What the export does

Room by room (a room is every object in `SHIP` whose name starts with the room's name, `lab_`, or whose centre is in that
room):

1. a shared lightmap UV, `lightmap`, over all the room's objects
2. ambient occlusion baked with Cycles into `ao/<room>.webp` (2048 px, 64 samples; occlusion reaches 0.6 m). The game's
   Medium and Low tiers multiply it in; High and Ultra compute their own on screen
3. every material the glTF format cannot carry baked to a colour and a roughness atlas for the room, swapped in for the
   export only
4. one `ship.glb`, y up. Plain materials (constant colours, image textures) go in as they are; glowing materials keep
   their glow. Lights, cameras and `GAME_MARKERS` stay out: the game lights the ship itself

## The signs, clocks and gauges

The game draws its signs, clocks, the reserve gauge and the airlock control itself, 7 cm in front of the wall, clear of the
rack panels and posts (the door plates stand 13 cm out, level with the door frames). `build_ship.py` mounts each one: a
dark plate behind every sign, on a recessed block back to the wall or, over a console, on a post; a dark bezel round
each clock, the gauge and the airlock control. Where two rooms meet, the game's walls are WALL_T (0.2 m) thick on each
side, so the script puts the face of a shared wall 0.2 m in from the room's edge, where the game hangs things on it.

The placards themselves are pictures, rendered by `game/tools/build-signs.mjs` from what `game/src/ship.js` says on each
sign (its words, kind, pictogram, module and size), lettered in Inter from `fonts/`:

```bash
cd game && node tools/dump-layout.mjs && node tools/build-signs.mjs --sheet /tmp/signs.png
```

Dressing: keep the plates, blocks and bezels, or replace them with something that fills the same place; nothing may sit
in front of a `SIGN_` or `CLOCK_` marker.

## The worlds through the windows

`blender/build_planets.py` bakes each world from a procedural material on a sphere into an equirectangular WebP
(longitude across, north at the top), 420 KB for all six. Earth's land comes from Natural Earth's coastlines; its colours,
ice and clouds are procedural. The game wraps each texture round its sphere, lights it from the stop's star, and adds a
rim of air to Earth (and a faint one to the rocky planet and the gas giant). The basins the student aims at are drawn by
the game on top, at their exact places, so the textures carry none. Rebake after changing a material:

```bash
blender --background --python art/blender/build_planets.py           # all six
blender --background --python art/blender/build_planets.py -- --only giant,moon
```

## The contract with the game (`game/src/art.js`)

| In the .glb | What the game does with it |
| --- | --- |
| any mesh | Shown in the room its name starts with, or else the room its centre is in, with that room's baked AO on Medium and Low. A mesh outside every room (a hull, say) is shown with no baked AO |
| `BLOCK_<name>` | Hidden, and turned into a box the student cannot walk through |
| first UV set | The lightmap for the baked AO. On a mesh with image textures of its own, the lightmap is the second set |
| a glowing material | Glows on every tier, and casts no shadow |

When the model loads, the graybox walls, floors, ceilings, window frames, console bodies and furniture in the rooms it
covers are hidden (`userData.art` in `game/src/ship.js` marks them).

## Still to come

- The hull seen overhead during the walk at Stop 4, and the asteroid's surface and rocks (CC0 rocks from BlenderKit
  would suit it).
- The small props: the cartridge, the powder cup, the canister, the NMR tube, the vials, the scoop, the beacon.
- The recorded radio lines (Fish Audio), for which the author chooses the two voices.
