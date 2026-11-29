# Triplet: credits and licenses

Every third-party model, texture, sound, font or piece of code in the game is listed here with its source and license. Third-party assets go in only when their license is CC0 (handoff section 5).

## Code

| Item | Source | License |
| --- | --- | --- |
| three.js r187 | https://threejs.org | MIT |
| Vite (build tool, not shipped) | https://vite.dev | MIT |
| Renderer, quality tiers, post-processing, benchmark, safety net, walking controls, console panel, captions, radio playback, synthesized sound, storage fallback | Daughter, in the author's repository `NeoGio73/CHM1025` (`daughter/game/src/`) | MIT (the author's own) |
| IR band shape and chart (half Gaussian, half Lorentzian, % transmittance, hover readout) | Dragonfly Field Lab, in the author's repository `NeoGio73/dragonfly-field-lab` (`index.html`, `drawChart`) | MIT (the author's own) |
| Star colours from temperature | Tanner Helland's published fit of blackbody colour, 1,000 to 40,000 K (`src/skygeo.js`) | A formula, written out in code here |
| Clock formatting and the layout of the clock block | Miller's Planet Lab, in the author's repository `NeoGio73/millers-planet-lab` (`src/physics.js`, `src/panel.js`, `styles.css`). Nothing from the film was taken | The author's own; that repository has no license file for its code |

## Assets

Every model and image file in the game is original to this project. The lettering on the signs is Inter, rendered into the images; no font file ships. The radio voices are AI speech made with Fish Audio, credited below.

| Kind | What is used | Source | License |
| --- | --- | --- | --- |
| Models | The ship's rooms, consoles, bench, shelf, board, probe bays and hatch | Built from three.js boxes and planes in `src/ship.js` | Original to this project |
| Models | The styled ship (`public/models/ship.glb`): rack-panel walls, handrails, floors, ceilings, window and door frames, consoles, bench, shelf, board frame, probe cradles and probes, the outer hatch | Built for this project in Blender by `../art/blender/build_ship.py` from the game's own layout | Original to this project |
| Models | The asteroid for the walk at Stop 4 (`public/models/asteroid.glb`): the regolith ground, boulders and pebbles, the ship seen overhead and the tether's anchor | Built for this project in Blender by `../art/blender/build_asteroid.py` from the game's own ground | Original to this project |
| Models | The props (`public/models/props.glb`): the collector cartridge, the powder cup, the grain canister, the tube rack, the twin vial, the scoop and the carrier tray | Built for this project in Blender by `../art/blender/build_props.py` | Original to this project |
| Textures | The asteroid's regolith, colour and normal (packed into `public/models/asteroid.glb`) | Baked for this project in Blender from a procedural material | Original to this project |
| Textures | Baked ambient occlusion, one per room (`public/models/ao/*.webp`) | Rendered for this project in Blender (Cycles) from the model above by `../art/blender/export.py`; greyscale only | Original to this project |
| Worlds | Earth, the Moon, the planets, the gas giant, the asteroid and the stars | Spheres and points in `src/sky.js` | Original to this project |
| Textures | The worlds' surfaces (`public/textures/planets/*.webp`): Earth, the Moon, the cold rocky planet, the gas giant, the icy plume moon, the asteroid | Baked for this project in Blender by `../art/blender/build_planets.py` from procedural materials | Original to this project |
| Data | Earth's coastlines, filled into Earth's land (`../art/sources/land-50m.json`) | Natural Earth 1:50m land, via the npm package `world-atlas` 2.0.2 (Mike Bostock) | Natural Earth: public domain. The package: ISC |
| Textures | Wall panels, deck plates, hazard stripes, the signs' plain stand-ins, the clocks, the reserve gauge, the board | Drawn in code in `src/ship.js` | Original to this project |
| Textures | The signs (`public/textures/signs/*.webp`): placards with their pictograms | Rendered for this project by `tools/build-signs.mjs`; the pictograms are drawn there | Original to this project. The lettering is Inter (The Inter Project Authors, https://github.com/rsms/inter), SIL Open Font License 1.1; the subset used to render the placards is in `../art/fonts/` with its license, and is not part of the game |
| Sounds | Ship hum, vents, footsteps, chime, switch, engine rumble, radio filter | Synthesized with the Web Audio API in `src/audio.js` and `src/voice.js` | Original to this project |
| Voice | The flight director's seven radio lines, A1 to A7 (`public/audio/radio/A*.mp3`) | AI-generated speech: Fish Audio text-to-speech API, model `s2.1-pro` (paid), "Wise Professor", a voice the author trained on Fish Audio (id 99ae0fc334dd4331bd7ec75b6f6f2b30); generated 2026-11-29 on the author's account by `tools/record-radio.mjs`. The radio sound is added in the game (`src/voice.js`) | The author's own voice model, used under Fish Audio's terms (https://fish.audio/terms/) |
| Voice | Mission control on the return: line B1, once for each of the 41 leg lengths (`B1-100.mp3` to `B1-140.mp3`), and line B2 | AI-generated speech: Fish Audio text-to-speech API, model `s2.1-pro` (paid), voice "Exceptionally Deep Bass Narrator" by K. V. Hagen, a Fish Audio licensed voice (id f09bb6b7e2404b39849082708a3d0b75); generated 2026-11-29 on the author's account by `tools/record-radio.mjs` | Used under Fish Audio's terms for paid use (https://fish.audio/terms/) |
| Fonts | The interface uses the player's system fonts; none is downloaded or shipped. Inter appears only as lettering inside the sign images | | Not redistributed |
