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

The game so far has no model, texture, image, sound or font files.

| Kind | What is used | Source | License |
| --- | --- | --- | --- |
| Models | The ship's rooms, consoles, bench, shelf, board, probe bays and hatch | Built from three.js boxes and planes in `src/ship.js` | Original to this project |
| Worlds | Earth, the Moon, the planets, the gas giant, the asteroid and the stars | Plain spheres and points in `src/sky.js` | Original to this project |
| Textures | Wall panels, deck plates, hazard stripes, signs, the clocks, the reserve gauge, the board | Drawn in code in `src/ship.js` | Original to this project |
| Sounds | Ship hum, vents, footsteps, chime, switch, engine rumble, radio filter | Synthesized with the Web Audio API in `src/audio.js` and `src/voice.js` | Original to this project |
| Fonts | The player's system fonts; none is downloaded or shipped | | Not redistributed |
