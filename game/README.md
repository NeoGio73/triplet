# Triplet: the game

Build steps 1 and 2 of `HANDOFF.md` section 14.

- **Step 1:** the shell from Daughter boots with the quality tiers, a graybox ship, the two clocks from Miller's Planet Lab, and saving at the start of every stop. There is no controller code.
- **Step 2:** the seed function, which gives each student their own numbers from the name typed on the title screen, the reserve, the mission log and the evidence board.

The stops have no tasks yet. Each console opens a stub that names the build step that brings its task. A graybox button on the navigation console finishes a stop, which hands the student that stop's evidence card to pin, and then goes on to the next stop.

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
| `/?seed=42` | Flies the mission of seed 42, whatever name is typed. For the tests, and for reproducing a problem a student reports: the mission log and the pause screen show the seed |

`npm run build` writes the static site to `dist/` (not committed). The copy to serve on GitHub Pages will be made at release.

## Check it

```bash
npm test
```

This runs three checks, each of which can also be run on its own:

| Command | What it checks |
| --- | --- |
| `npm run test:seed` | The seed function in `src/mission.js` against `../data/seed_vectors.json` (seeds 0, 1, 42 and 2211, the generator and the name hash), then against `../tools/mission_values.py` itself for 600 more seeds, 14 names (accents, other scripts, spaces) and every script line with a number. Node only, under a second |
| `npm run test:shell` | Build step 1 in headless Chromium (85 checks) |
| `npm run test:step2` | Build step 2 in headless Chromium (62 checks), with the game's numbers compared with `../data/seed_vectors.json`, not with the game's own function |

The two browser checks start their own dev server and drive Chromium through Playwright (`test/lib.mjs`). `test/shell.mjs` checks, among other things:

- the tiers and the WebGL 2 cap
- both clocks, and the clock values after each leg
- saving and resuming at the start of all seven beats
- "Restart this stop", and a tier chosen by hand being kept
- blocked storage, as inside the D2L iframe
- Flat mode with every console
- touch walking, looking and using
- no controller use, in the running page or in the source

`test/step2.mjs` checks:

- the name field, `?seed=N` and an empty name (seed 0)
- each student's leg on the clocks and on line B1
- the reserve down to 0 and past it, the rating, and the mission log
- carrying and pinning a card, the 20 s outline and the 30 s self-pin
- turning cards over, with the student's numbers on their backs
- card 4's light question
- a reload keeping the cards
- the Flat twins

Headless Chromium has no WebGPU, so the High and Ultra tiers still need a check in a real browser, as Daughter's did.

## Each student's mission (handoff 7.3)

The title screen turns the name or ID into a seed (FNV-1a), and shows it as it is typed. With no name, the student flies seed 0, the storyboard run. `src/mission.js` turns the seed into every displayed number and accepted range. It is a line-for-line port of `tools/mission_values.py`, and `npm run test:seed` holds the two to the last digit. Card text and radio lines fill their `{section.name|d}` placeholders from it exactly as `tools/render_script.py` does. Line B1 has its own clip for each leg length: `public/audio/radio/B1-<leg in tenths of a light-year>.mp3`, for example `B1-120.mp3` at 12.0 light-years.

## The reserve and the mission log (handoff 7.2)

`game.mistake( { what, recovery, cost } )` logs a mistake and spends 1 unit of reserve while there is any. At 0 units the recovery still happens and the mistake is only logged. `game.answer( question, given, ok )` logs an answer. Steps 3 to 5 call these from each console. The rating is Clean at 6 units, Recovered at 1 to 5 and Rough at 0, taken from `../data/constants.json`.

The mission log is on the pause screen (Mission log). It shows the seed, both clocks, the reserve, the rating so far and every entry. In the debrief (step 6) it also lists all the links.

## The evidence board (handoff 7.1)

When a stop is finished, its card comes out into the student's hand, shown at the lower right of the view. Using the board pins it. The board is outlined after 20 s of play without a pin, and the card pins itself after 30 s. Time spent paused or reading a console does not count. These are the rules of handoff 7.2 for every hands-on action, and steps 3 to 5 reuse them.

Using the board with no card in hand opens it as a panel: the mission question, then every pinned card. "Turn over" shows a card's back, and the 3D card on the board turns over with it. Card 4's back holds the light question on the aldol step. A wrong choice is crossed out, and the question is logged and costs no reserve. In Flat mode the pin is one button and the board is a list that grows by one line per stop.

Until each stop is built, a card's front shows the words of `front_shows` in a dashed box where its spectrum or reading will go. The aldol animation is a marked placeholder until the author's file arrives.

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
| `src/game.js` | The mission without any drawing: the seed, beats, clocks, reserve, log, cards, hands-on timing, saving, consoles, the title and pause screens |
| `src/mission.js` | The seed function: a port of `tools/mission_values.py`, and the script's placeholder filling |
| `src/log.js` | The reserve, the rating and the mission log |
| `src/board.js` | The evidence cards, with each student's numbers, and the board panel |
| `src/widgets.js` | Multiple choice with wrong choices crossed out (handoff 7.2) |
| `src/view3d.js` | The 3D front end: tiers, benchmark, safety net, walking, looking, using (from Daughter's `main.js`) |
| `src/flat.js` | Flat mode: the deck plan, with every console the 3D ship has |
| `src/engine.js` | Renderer, tiers and post-processing (from Daughter, with a lit ship's look) |
| `src/ship.js` | The graybox ship, the wall clocks, the reserve gauge, the evidence board and its cards |
| `src/sky.js` | The starfield, and each beat's world as plain spheres, prepared one beat ahead |
| `src/clocks.js` | The ship and Earth clocks and their formatting (from Miller's Planet Lab) |
| `src/consoles.js` | Every room and console, shared by the 3D ship and Flat mode |
| `src/beats.js` | The seven beats and what the windows show at each |
| `src/save.js` | Saving, with Daughter's fallback for blocked storage |
| `src/voice.js`, `src/audio.js`, `src/ui.js` | Radio lines with captions, synthesized ship sound, the console panel (from Daughter) |
| `src/touch.js` | The touch stick, look-drag and Use button |
| `src/data.js` | Reads `../data/*.json`, builds the missions, and formats numbers with half-up rounding |

Every number and every line of words comes from `../data/`, never from code.

## Saving

The game saves at the start of every beat. The save holds the seed, the name, the reserve, the log, the pinned cards, the answer to card 4's question, both clocks and the tier. Continue restores the saved seed, whatever name is in the field. Continue and "Restart this stop" both go back to that point, so work done since the start of the stop is not kept. If the browser blocks storage, the game keeps the save in memory, and the pause screen says that progress will not outlast the page.

The tier is restored on Continue only if the student chose it by hand. A tier chosen by Auto is measured again, because the device may have changed.

## Pinned versions

three.js 0.187.0 (r187), Vite 8.3.8, the same as Daughter.
