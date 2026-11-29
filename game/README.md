# Triplet: the game

Build steps 1 to 4 of `HANDOFF.md` section 14.

- **Step 1:** the shell from Daughter boots with the quality tiers, a graybox ship, the two clocks from Miller's Planet Lab, and saving at the start of every stop. There is no controller code.
- **Step 2:** the seed function, which gives each student their own numbers from the name typed on the title screen, the reserve, the mission log and the evidence board.
- **Step 3:** Departure, with the throttle and the sky at speed, and Stop 1, with the aim through the window and the drag of the sodium lines. Both are played in full, in 3D and in Flat mode.
- **Step 4:** Stop 2, the plume moon: the period books the pass, the probe camera, the cartridge carried to the GC-MS, and three grains read from their mass spectra. Departure to the end of Stop 2 is the handoff's testing milestone, about 19 minutes of play.

Stops 3 to 5 have no tasks yet. Their consoles open stubs that name the build step that brings each task. A graybox button on the navigation console finishes such a stop, hands the student its evidence card to pin, and goes on to the next stop.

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
| `npm run test:seed` | The seed function in `src/mission.js` against `../data/seed_vectors.json` (seeds 0, 1, 42 and 2211, the generator and the name hash), then against `../tools/mission_values.py` itself for 600 more seeds, 14 names (accents, other scripts, spaces), every script and feedback line with a number, and both vial readings for all 861 leg and half-life pairs. Node only, about a second |
| `npm run test:shell` | Build step 1 in headless Chromium (88 checks) |
| `npm run test:step2` | Build step 2 in headless Chromium (63 checks), with the game's numbers compared with `../data/seed_vectors.json`, not with the game's own function |
| `npm run test:step4` | Build step 4 in headless Chromium (55 checks): Stop 2 in 3D with a wrong period and the wait of one orbit, in Flat mode with the noisy spectra (all three grains still named), and with the carry left to finish by itself |
| `npm run test:step3` | Build step 3 in headless Chromium (76 checks): Departure and Stop 1 played by hand in 3D (seed 0, with the mistakes of handoff 7.2) and in Flat mode (seed 42, with every hands-on action left to finish by itself) |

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

## Departure (handoff section 8)

The bridge is lit low. Using the throttle takes the controls: the view stays on the bow window, and W and S, the arrow keys, a mouse drag or a touch drag move the lever. The starfield takes its speed from the lever on the GPU (`src/sky.js`). Each star moves toward the bow by the aberration formula, and its colour follows its blackbody temperature times the Doppler factor. Beside the lever are the readouts: the ship's clock rate, where the forward half of the sky now ends, and the colour factor at the bow. They match the handoff's table at 0, 0.50 and 0.90 c.

The ship's clock ticks at that rate, visibly slower than Earth's. At 0.90 c the lever latches. Navigation then shows the leg and Earth's clock and asks for the ship's clock. A miss costs nothing: the first shows the feedback written for it (Earth's clock, a division, or the formula with this student's numbers), and the second the worked answer. Then come radio A2, the cruise as a time-lapse at this student's leg, and the line on the reply delay.

## Stop 1 (handoff section 8)

- **Comms:** the waiting messages, with this student's numbers, and radio A3.
- **The window as the instrument:** using the observation window stands the student at the glass with a narrow view and a reticle; E, a click or Take reading takes a reading where it points. The star gives the visible spectrograph its light, a pale basin on the crescent gives the IR spectrograph the frost, bare rock gives a flat spectrum, and empty sky nothing. The targets come from `src/skygeo.js`, shared with Flat mode.
- **The first look:** the raw IR band (1735 cm⁻¹ at seed 0) and the functional group. "Ester" gets the storyboard's line about the sodium lines and is logged at no cost.
- **The drag:** the visible spectrograph shows the star's sodium pair, the rest marks and the reference card. Dragging the pair (mouse, touch, or the arrow keys for 0.01 nm steps) moves the IR band with it, and within 0.02 nm the pair snaps.
- **The numbers:** the factor is taken once and used for the insertion burn. Then the speed, by the full formula or by f − 1. A speed in km/s is turned back without counting as a miss.
- **The second look:** the compound from four, in this student's order. Each wrong one is crossed out with its reason and costs 1 unit (a second exposure).
- **The end:** the insertion burn brings the planet closer. With a factor out of range the orbit is lopsided (the planet swells and shrinks), and the correction burn costs 1 unit and shows the factor worked out. Card 1 comes out, and pinning it brings up the Webb card. The transfer to the gas giant is on the navigation console.

The spectra are drawn from number tables by `src/spectra.js`, which ports Dragonfly Field Lab's IR chart. The IR spectrum holds only the bands the puzzle relies on, from `../data/ir_and_nmr.json`, until the SDBS check. The console says so.

### The hands-on actions and their twins

The throttle, both aims and the drag follow handoff 7.2: after 20 s without success the target is outlined, and after 30 s the action completes itself. Each action has its own timer. A timer counts while no console is open, or while the console of that very action is open. In Flat mode the throttle is a slider under a drawing of the sky ahead, with both clock rates beside it; the aim is a click on a still of the window; and the drag is a slider under the spectrum. `src/flatviews.js` draws them on a 2D canvas from the same stars and physics as the 3D sky.

### The words

The prompts, feedback, worked answers and reasons are in `../data/feedback.json`, filled with each student's numbers like `script.json`. It can also name `derive()`'s unrounded values (13.33 yr and 0.4359 in the Departure worked answer) and `atomic_lines.json`. Its `added_by_build` list names the lines the storyboard did not word, for the author to check.

## Stop 2 (handoff section 8)

- **The period:** Kepler's third law, with a, M and G on the console. The number is taken once and books the pass (a period in seconds is turned back). Out of its range, the pass comes at the wrong time.
- **The aim:** through the window at the small moon in front of the giant (the giant itself is not the target). It sends the probe. The plume in the window is full or thin with the booking.
- **The pass:** on the probe console's camera, about 20 s, with a grain counter (`src/probecam.js`, a 2D canvas shared with Flat mode). After a thin pass the console offers the two recoveries of handoff 7.2: read the noisy spectra (no cost), or wait one orbit (1 unit, and one period on both clocks) for a clean pass.
- **The carry:** the collector cartridge waits on the probe bay's drop mark. E takes it into the hand, and the GC-MS seats it (another instrument says where it goes). It is outlined after 20 s and loads itself after 30 s. In Flat mode it is one Load sample button. The same code carries the containers at Stops 3 and 4.
- **The grains:** three, in this student's order, each with its mass spectrum (`msChart`, from Dragonfly Field Lab's MS chart). For each: the molecular ion (a number, or "Not visible"), odd or even, the tallest peak, then the compound from four. A wrong compound shows the peak that rules it out and costs 1 unit (re-run the grain). After a thin pass, every peak under 10% is lost in a drawn noise floor; "not visible" and "cannot tell" are right for grains A and C, whose molecular ions are lost.
- **The end:** card 2, the Cassini card, and the burn back to the rocky planet.

The probe camera's grain counts (340 on a clean pass, 24 on a thin one) are invented and are in `../data/constants.json`, with a line in the check log.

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
- **At the throttle:** W and S, the arrow keys, or a drag up and down move the lever; E, Esc or Let go hands the controls back.
- **At the window:** the mouse, a drag or the arrow keys aim; E, a click or Take reading takes a reading; Esc, Q or Leave the window steps back.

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
| `src/widgets.js` | Multiple choice with wrong choices crossed out, a typed number with the two-miss rule, and a single pick (handoff 7.2) |
| `src/beats/departure.js`, `src/beats/stop1.js`, `src/beats/stop2.js` | Departure, Stop 1 and Stop 2: each beat's consoles, answers, mistakes and ending |
| `src/probecam.js` | The probe camera's pass, on a 2D canvas |
| `src/skygeo.js` | The sky as plain numbers: the stars, aberration and Doppler colour, the throttle readouts, and Stop 1's targets |
| `src/spectra.js` | IR and visible spectra as SVG, with the drag (from Dragonfly Field Lab's charts) |
| `src/flatviews.js` | Flat mode's pictures: the sky ahead at speed, and the window still to click on |
| `src/view3d.js` | The 3D front end: tiers, benchmark, safety net, walking, looking, using (from Daughter's `main.js`), and the throttle and aim modes |
| `src/flat.js` | Flat mode: the deck plan, with every console the 3D ship has |
| `src/engine.js` | Renderer, tiers and post-processing (from Daughter, with a lit ship's look) |
| `src/ship.js` | The graybox ship, the wall clocks, the reserve gauge, the evidence board and its cards |
| `src/sky.js` | The starfield, aberrated and Doppler-shifted on the GPU, and each beat's world as plain spheres, prepared one beat ahead |
| `src/clocks.js` | The ship and Earth clocks and their formatting (from Miller's Planet Lab) |
| `src/consoles.js` | Every room and console, shared by the 3D ship and Flat mode |
| `src/beats.js` | The seven beats and what the windows show at each |
| `src/save.js` | Saving, with Daughter's fallback for blocked storage |
| `src/voice.js`, `src/audio.js`, `src/ui.js` | Radio lines with captions, synthesized ship sound, the console panel (from Daughter) |
| `src/touch.js` | The touch stick, look-drag and Use button |
| `src/data.js` | Reads `../data/*.json`, builds the missions and each student's fill context, and formats numbers with half-up rounding |

Every number and every line of words comes from `../data/`, never from code.

## Saving

The game saves at the start of every beat. The save holds the seed, the name, the reserve, the log, the pinned cards, the answer to card 4's question, both clocks and the tier. Continue restores the saved seed, whatever name is in the field. Continue and "Restart this stop" both go back to that point, so work done since the start of the stop is not kept. If the browser blocks storage, the game keeps the save in memory, and the pause screen says that progress will not outlast the page.

The tier is restored on Continue only if the student chose it by hand. A tier chosen by Auto is measured again, because the device may have changed.

## Pinned versions

three.js 0.187.0 (r187), Vite 8.3.8, the same as Daughter.
