# Triplet: the game

Build step 1 of `HANDOFF.md` section 14: the shell from Daughter boots with the quality tiers, a graybox ship, the two clocks from Miller's Planet Lab, and saving at the start of every stop. There is no controller code. The stops have no tasks yet: each console opens a stub that names the build step that brings its task, and a graybox button on the navigation console goes on to the next stop.

## Run it

```bash
cd game
npm install
npm run dev
```

Then open http://localhost:5180/.

| URL | What it does |
| --- | --- |
| `/` | Auto: picks a quality tier, then the title screen |
| `/?tier=ultra` (or `high`, `medium`, `low`) | Starts on that tier. WebGL 2 is capped at Medium |
| `/?webgl` | Forces the WebGL 2 backend |
| `/?flat` | Flat mode: the game with no 3D. It is what a browser with neither WebGPU nor WebGL 2 gets |
| `/?fresh` | Ignores the saved game |

`?seed=N` for the tests comes with the seed function in build step 2.

`npm run build` writes the static site to `dist/` (not committed). The copy to serve on GitHub Pages will be made at release.

## Check it

```bash
npm run test:shell
```

`test/shell.mjs` starts its own dev server and plays the shell in headless Chromium through Playwright. It checks 85 things, among them:

- the tiers and the WebGL 2 cap
- both clocks, and the clock values after each leg
- saving and resuming at the start of all seven beats
- "Restart this stop", and a tier chosen by hand being kept
- blocked storage, as inside the D2L iframe
- Flat mode with every console
- touch walking, looking and using
- no controller use, in the running page or in the source

Headless Chromium has no WebGPU, so the High and Ultra tiers still need a check in a real browser, as Daughter's did.

## Controls

- **Keyboard and mouse:** WASD or the arrow keys move, the mouse looks (pointer lock, or drag with the button held when an iframe blocks the lock), E uses, and Esc pauses.
- **Touch:** the stick moves, a drag anywhere else looks, and the Use button uses. The controls appear on a touch screen, or the first time the screen is touched.

## The ship

One deck, with the bow along −z:

| Room | What is in it |
| --- | --- |
| Bridge | The forward window, the throttle, navigation, comms, the reserve gauge |
| Lab | The observation window (to port) with the aiming reticle, and the instruments: visible spectrograph, IR spectrograph, GC-MS, NMR, polarimeter, gun console and beacon console. Also the lab bench, the evidence board and the sample shelf, with the ship's twin vial on it |
| Probe bay | Three probe bays and the drop mark where returned containers are set down |
| Airlock | The outer hatch and its control |

Both clocks hang on a wall in every room and also sit in the corner of the screen. Departure starts on the bridge. Every stop starts in the lab, at the window.

## Files

| File | What is in it |
| --- | --- |
| `src/main.js` | Boot: the game, then the 3D view, or Flat mode if there is no 3D |
| `src/game.js` | The mission without any drawing: beats, clocks, reserve, log, cards, saving, consoles, the title and pause screens |
| `src/view3d.js` | The 3D front end: tiers, benchmark, safety net, walking, looking, using (from Daughter's `main.js`) |
| `src/flat.js` | Flat mode: the deck plan, with every console the 3D ship has |
| `src/engine.js` | Renderer, tiers and post-processing (from Daughter, with a lit ship's look) |
| `src/ship.js` | The graybox ship, the wall clocks, the reserve gauge and the evidence board |
| `src/sky.js` | The starfield, and each beat's world as plain spheres, prepared one beat ahead |
| `src/clocks.js` | The ship and Earth clocks and their formatting (from Miller's Planet Lab) |
| `src/consoles.js` | Every room and console, shared by the 3D ship and Flat mode |
| `src/beats.js` | The seven beats and what the windows show at each |
| `src/save.js` | Saving, with Daughter's fallback for blocked storage |
| `src/voice.js`, `src/audio.js`, `src/ui.js` | Radio lines with captions, synthesized ship sound, the console panel (from Daughter) |
| `src/touch.js` | The touch stick, look-drag and Use button |
| `src/data.js` | Reads `../data/*.json`, and the half-up rounding of handoff 7.3 |

Every number and every line of words comes from `../data/`, never from code.

## Saving

The game saves at the start of every beat. The save holds the seed, the name, the reserve, the log, the pinned cards, both clocks and the tier. Continue and "Restart this stop" both go back to that point, so work done since the start of the stop is not kept. If the browser blocks storage, the game keeps the save in memory, and the pause screen says that progress will not outlast the page.

The tier is restored on Continue only if the student chose it by hand. A tier chosen by Auto is measured again, because the device may have changed.

## Pinned versions

three.js 0.187.0 (r187), Vite 8.3.8, the same as Daughter.
