# Triplet: A Three-Body Solution — build handoff

Written 2026-11-28 for whoever builds the game. This file is the one source for the build. It folds in the two storyboards and the play-and-immersion addendum of the same date. Where the storyboards and the addendum disagreed on play, the addendum won. The chemistry and the storyboard numbers did not change.

Read this file first, then `data/`, `docs/script.md` and `docs/data-check-log.md`.

## 1. What this is

A browser game for CHM 2211 (Organic Chemistry 2, McMurry / OpenStax 10th edition) at Daytona State College. The student is the mission chemist on a crewed ship sent to another star system. The mission has one question, posted at departure: **is this system's organic chemistry the work of life, or of chemistry alone?**

The student does the science from the ship's lab, with probes, and handles the samples and instruments by hand. There is one exception to "probes, not landings": at Stop 4 the student walks on an airless asteroid and collects the sample by hand. Every other world is studied from orbit.

Each stop gives raw instrument data to interpret. Each chemistry answer is paired with one calculation from another field. Nothing is locked: a wrong answer costs reserve or data quality, and play goes on. After each stop the student pins one evidence card to a board in the lab, and at the end gives a verdict on the mission question. Two clocks, ship time and Earth time, stay on the wall of every room for the whole game.

- **Release:** the whole five-stop game at once, Spring 2027. There is no separate two-stop release.
- **Length:** about 52 min (section 8 has the budget). Progress is saved at the start of every stop, so it can be played in more than one sitting.
- **Delivery:** one web page on GitHub Pages, linked from the course site (D2L, which students call Falcon Online). It may run inside an iframe.
- **Credit:** a completion code at the end, worth 8 extra-credit points. Every student who reaches the end gets it.
- **Paper:** a tool paper with no student data is planned, so accuracy and a clean check log matter.

## 2. Rules that hold everywhere

A feature that breaks one of these is built differently or dropped.

1. **Nothing blocks completion.** Every student who reaches the end gets the completion code, whatever went wrong on the way. No state may exist in which the student cannot go on.
2. **Keyboard, mouse and touch only.** Students will not have a controller. The game does not ask for one and does not respond to one.
3. **The game saves at the start of every stop**, so a student can leave and come back.
4. **Every action has a Flat-mode twin** (section 5), so a device with no 3D can still finish.
5. **Trade, do not add.** Each physical action replaces a click-through step and takes under 30 s. The whole game stays near 52 min.
6. **The storyboards are the reference run.** Their values are seed 0, and the automated playthrough must reproduce them exactly.
7. **Units.** Every number shown to a student carries its unit. A pure ratio is labelled "(no unit)".
8. **Captions.** Every recorded line is shown as a caption.

## 3. Code to start from

Do not start from scratch. Three of the author's repositories already hold most of the machinery.

| Need | Take it from | Notes |
| --- | --- | --- |
| Game shell: renderer, quality tiers, title-screen benchmark, tier buttons, in-play safety net, walking controls, terminals, saving and checkpoints, completion code, radio voice lines, automated playthrough test | `NeoGio73/CHM1025`, folder `daughter/` (`game/src/engine.js`, `main.js`, `code.js`, `voice.js`, `test/playthrough.js`) | three.js r187, `WebGPURenderer` with automatic WebGL 2 fallback. Keep the URL options `?tier=`, `?webgl`, `?fresh` and the storage fallback for the D2L iframe. Add `?seed=N` for the tests. |
| Clock model, the two on-screen clocks, the formula panel with live numbers, the beat timeline with captions, browser-made sound | `NeoGio73/millers-planet-lab` (`src/physics.js`, `src/panel.js`, `src/director.js`, `src/audio.js`) | Add the formulas in section 9. |
| Spectrum drawing from number tables, multiple choice with a reason shown for each wrong answer | `NeoGio73/dragonfly-field-lab` (`index.html`, the `SITES` tables) | Table shapes there: `ir: [wavenumber, depth, width]`, `ms: [m/z, percent]`, `h1: [shift, nH, neighbours, J]`. |

- **Walking.** Daughter's walking controls are reused on the ship and on the asteroid at Stop 4. If Daughter has no touch walking, add an on-screen stick and a look-drag, because touch must work throughout.
- **No controller.** If any of the three sources reads a gamepad, take that code out.
- **Do not carry over** anything from the film in Miller's Planet Lab: the names, the Ranger and Endurance models, the Gargantua and Miller's planet art. This game has its own ship, probes and worlds.

## 4. Decisions already made

All made 2026-11-28. Do not reopen them without the author.

- **Title:** Triplet: A Three-Body Solution.
- **Setting:** an invented system, with a card on the real mission at each stop. No film or book material.
- **The ship is the hub.** The student works in a lab with windows onto space and onto the world at each stop.
- **Looks:** full quality by default, stepping down by itself on weaker devices (section 5). Nothing is designed down to the weakest laptop.
- **Voice:** mission control speaks in recorded radio lines (Fish Audio), with captions always shown. The voice on return is a different one (section 10).
- **Mass spectra simply appear.** There is no tuning step.
- **Wavelengths are vacuum values**, because the instruments are in space. The visible spectrograph's reference card says so in one line and gives the air values for sodium (589.00 and 589.59 nm) that students may remember from a flame test.
- **Stop 1 reads a cold surface:** starlight reflected off a frost of the organic compound itself at about 150 K, with no water ice.
- **NASA links at every beat** (section 11).
- **Chapter depth:** Chapters 20 and 25 are taught in depth, and Chapters 21 and 24 are covered. Chapters 22, 23 and 26 get an overview only, so the game shows that chemistry and asks only light questions on it.
- **Points:** 8.
- **From the addendum:** one mission question with an evidence board and a verdict; hands on the spectra and the instruments; the window as the instrument; a throttle with a live sky; the asteroid walk; see the physics before measuring it; mistakes that cost reserve and never block; a reserve of 6 units with a rating; a different set of numbers for each student from a seed; a Flat-mode twin for every action.
- **Left out for now:** letting the Doppler shift be heard as a rising pitch at Stop 1. It can be added later without changing anything here.

## 5. Quality tiers and Flat mode

Keep Daughter's system unchanged: start on High with WebGPU or Medium with WebGL 2, time the frames on the title screen, move up or down a tier before Start unlocks, cap WebGL 2 at Medium, show backend, tier and frame rate, offer Auto / Ultra / High / Medium / Low buttons on the title and pause screens, and during play lower the render scale in steps and then drop a tier when the frame rate falls under 30 frames per second.

| Tier | Ship interior | Space outside the window |
| --- | --- | --- |
| Ultra | Screen-space global illumination and reflections, light shafts through the window, bloom, temporal anti-aliasing | Scattering atmosphere, moving cloud layer, night-side lights, ring shadows, the starfield shader |
| High | Ambient occlusion and reflections at half resolution, light shafts, bloom | The same planets with lower-resolution effects |
| Medium | Ambient occlusion baked in Blender, bloom, FXAA | Rim-glow atmosphere, fewer stars |
| Low | Baked lighting only, 0.6 render scale, no post effects | Lit, textured planets |
| Flat (new) | No 3D: the consoles and tasks with a still picture of each view | Still pictures |

**Flat is new.** Daughter stops with "This device cannot run the game" when a browser has neither WebGPU nor WebGL 2. This game falls back to Flat instead, so every student can finish and earn the code. Flat may use 2D canvas and CSS. It must not need WebGPU or WebGL.

**Flat-mode twins.** Every action has a version that needs no 3D. The mistakes, the reserve, the per-student numbers and the verdict work identically in Flat mode.

| Action in 3D | Flat-mode twin |
| --- | --- |
| Drag or stretch a spectrum onto its rest marks | A slider under a still picture of the spectrum |
| Aim the spectrograph or the gun | Click the target on a still picture |
| Find the dark companion | Click the region of a still star field where the arcs are |
| Push the throttle | A slider with three stills, at 0, 0.50 c and 0.90 c, and both clock rates beside it |
| Carry and load a sample | One "Load sample" button |
| Turn the polarimeter dial | A slider, with the field's brightness shown as a bar |
| Walk on the asteroid | Three stills: the surface, the scoop falling with a 14.6 s timer, and the sky |
| Measure the 60° angle | Mark the star and the giant on the sky still, and the angle is drawn |
| Watch the plume pass | A still of the plume with the grain count |
| Watch the strobe replay | A strip of dots spaced as the flashes are, coloured as received |
| Pin a card to the board | A list that grows by one line per stop |

**Loading is staged.** The ship loads first, and each stop's world loads while the student works on the one before.

**Art.** Planets and the ship are made in Blender and baked to image textures, because Blender's procedural materials do not export. The author supplies the Blender work separately. Build with graybox rooms and plain spheres first, as Daughter does. Third-party assets go in only when their license is CC0, because this repository is public and serves files as they are.

## 6. The ship

One small deck, walkable, with no loading between its parts. It may be a single room with zones if that is easier. What matters is that the student carries things a short way, and that each carry takes under 30 s.

- **Bridge:** the forward window, the throttle lever, the navigation console (trip legs, orbits, the Lagrange sandbox), the comms console, and the reserve gauge.
- **Lab:** the observation window with the aiming reticle; the visible spectrograph with its reference card; the IR spectrograph; the GC-MS with an inlet for the cartridge and an oven for the powder cup; the NMR; the polarimeter with its dial and two tubes; the gun console (Stop 3); the beacon console (Stop 5).
- **Probe bay:** where returning probes leave their containers (Stops 2 and 3).
- **Airlock:** used once, at Stop 4.
- **Both clocks, ship and Earth, on the wall of every room.**
- **The evidence board** on the lab wall, with the mission question across the top (section 7.1).
- **The sample shelf** beside it. Each container stays there after its stop: the plume cartridge, the powder cup, the asteroid canister and tubes. The ship's twin vial sits there from the start (see Return).
- **Radio:** mission control lines, voiced and captioned (section 10).
- **Mission cards:** shown as the reward at each stop, each with its links.

## 7. Systems that run through every stop

### 7.1 The mission question and the evidence board

The question is posted at departure and written across the top of the board: **Is this system's organic chemistry the work of life, or of chemistry alone?**

After each stop the student pins one card. The cards are physical objects in the lab, each showing the spectrum or reading that earned it. Each has a back that can be turned over. The full text of all five, front and back, is in `data/script.json` and `docs/script.md`.

| Stop | Card pinned | What it says about the question | On the back |
| --- | --- | --- | --- |
| 1 | A ketone frost | Small carbonyl compounds form without life. It decides nothing. | The band read as an ester until the ship's speed was taken out |
| 2 | An ester, an alkylbenzene and an amine in ocean grains | A varied organic chemistry in liquid water. Promising, and not proof. | Three families, and the place they were found |
| 3 | Three fatty acids, C₁₁, C₁₂ and C₁₃, in similar amounts | Life on Earth builds fatty acids two carbons at a time, so even chains dominate. No even preference points to chemistry alone. | The calcium-salt sentence that replaces the old Task 3, and a caution about chain length |
| 4 | Glucose that reads 0.00° | Both mirror images in equal amounts. Life on Earth uses one hand. This is the strongest card. | The aldol step, with the computed animation and one light question |
| 5 | The method card | No chemistry evidence. Every spectrum had to be corrected for motion or gravity before it could be trusted. | The two corrections side by side |

**The verdict.** In the debrief the student stands at the board and chooses one of three statements:

1. The samples show life.
2. The samples show a rich chemistry with no sign of life.
3. The samples cannot decide it either way.

The expected answer is the second. The student then picks the two cards that support it most, which are the cards from Stops 3 and 4. Choosing "life" gets the line NASA used for the Bennu sugars: they are not evidence of life. The verdict and the two cards are logged. Neither gates the code.

The 0.00° reading at Stop 4 is therefore the climax of the mission, not a twist inside one task.

### 7.2 Mistakes, reserve and rating

A wrong answer never stops the student at a locked console. It costs reserve or data quality, the game shows the feedback written for that answer in section 8, and play goes on.

**Reserve.** The ship starts with 6 units of reserve, shown on the bridge. Each recovery in the table spends 1 unit. At 0 units the game continues: recoveries still happen, and later mistakes are only logged.

| Stop | Mistake | What the student sees | Recovery |
| --- | --- | --- | --- |
| Departure | Wrong ship-clock time | The feedback in section 8 | Free retry. This is the tutorial. |
| 1 | Factor outside its accepted range (1.0115 to 1.0118 at seed 0) | The insertion burn leaves a lopsided orbit, and the planet swells and shrinks in the window | A correction burn, 1 unit |
| 1 | Names an ester from the raw spectrum | The line about the sodium lines | None needed. It is logged. |
| 1 | Wrong compound after the correction | The band that rules the choice out | A second exposure, 1 unit |
| 2 | Period outside its accepted range (34 to 35 h at seed 0) | The probe crosses a thin plume. Peaks under 10% of the tallest are lost in noise. | Read the noisy spectra, or wait one orbit for a clean pass: 1 unit, and one period (34.5 h at seed 0) on both clocks |
| 2 | Wrong compound | The peak that rules it out | Re-run the grain, 1 unit |
| 3 | The impactor misses the basin | A faint flash with no readable lines | The second impactor is free. A third costs 1 unit. |
| 3 | Wrong alkane or wrong acid | The feedback in section 8 | Re-run, 1 unit |
| 4 | Wrong anomer or wrong sugar | The feedback in section 8 | Re-run, 1 unit |
| 5 | Wrong answer on the first spectrum: the factor, or the distance worked out from it | That reading is lost as the beacon falls on | A middle reading is used instead: 25 rₛ, bands at 2421, 2280 and 1281 cm⁻¹, factor 0.800 (no unit). No reserve is spent. |

**How play goes on after a mistake.** These rules are what make rule 1 true. They were added while folding in the addendum (section 15).

- **Multiple choice:** a wrong choice is crossed out and cannot be picked again, so the right one is always reached.
- **A typed number:** the first miss shows the feedback and costs what the table says. The second miss shows the worked answer, and play goes on with the correct value.
- **A question that is not in the table** (the speed at Stop 1, the temperature at Stop 3, the mass ratio and the tasks at Stop 4, the last distance at Stop 5, the vials on Return, the light question on the back of card 4): the same two rules, with no reserve spent.
- **An aimed or hands-on action:** after 20 s without success the target is outlined. After 30 s the action completes itself.
- **The gun:** after three misses it locks on, and the next shot hits.

**Noisy spectra at Stop 2.** The game drops every peak under 10% of the tallest. This matters for the chemistry: butan-1-amine's molecular ion at 7% disappears, and with it the odd-mass clue. The compound can still be named from the tallest peak at 30, but it is harder. In a noisy spectrum the "find the molecular ion" prompt accepts "not visible" for grains A and C. `tools/verify_numbers.py` checks that all three grains can still be named.

**The mission log** records every answer and mistake, the reserve, the verdict, the seed, both clocks and all the links. It ends with a rating:

| Rating | Reserve left |
| --- | --- |
| Clean | 6 units |
| Recovered | 1 to 5 units |
| Rough | 0 units |

Recommended: every rating earns the same completion code, worth 8 points, so the rating is for pride only. The author decides.

### 7.3 A different mission for each student

Each student flies with their own numbers, so a list of answers passed around is of no use. The compounds, the spectra and every real-mission value stay the same for everyone.

| Quantity | Seed 0 (the storyboards) | Range | What changes with it |
| --- | --- | --- | --- |
| Length of the leg | 12.0 light-years | 10.0 to 14.0 light-years | Earth time 11.1 to 15.6 yr, ship time 4.84 to 6.78 yr, the twin-vial ages, the message delay |
| Closing speed at Stop 1 | 0.0116 c | 0.0105 to 0.0145 c | The observed sodium lines, the factor, and the raw band, which stays between 1733 and 1740 cm⁻¹ and so always reads as an ester |
| Moon's orbit radius at Stop 2 | 250,000 km | 230,000 to 270,000 km | The period, 30.4 to 38.7 h |
| Order of the grains and of the four choices | As in section 8 | Shuffled | Nothing else |
| Peak of the flash at Stop 3 | 725 nm | 700 to 750 nm | The temperature, 3,860 to 4,140 K |
| Concentration in the polarimeter | 0.100 g/mL | 0.080 to 0.120 g/mL | The reference reading, +4.21° to +6.31°. The sample always reads 0.00°. |
| Beacon's first reading at Stop 5 | 100 rₛ | 64 to 144 rₛ | The factor, 0.875 to 0.917 (no unit), all three band positions, the distance and the speed |
| Beacon's last reading | 10.0 rₛ | 9.0 to 16.0 rₛ | The factor, 0.667 to 0.750 (no unit), the distance, the clock rate, the stretch per metre |
| Half-life of the enantiomeric excess | 4.00 yr | 3.50 to 4.50 yr | Both vial readings |

The cruise speed stays at 0.90 c for everyone, because the starfield and the story are built on it. The gas giant's mass stays at 6.0 × 10²⁶ kg, because Stops 2 and 4 both use it.

**How it is built**

- The seed comes from the name or ID the student types on the title screen. The name stays on the device.
- One function turns the seed into every displayed number and every accepted range. Nothing is typed in by hand in two places. The grids and the storyboard windows are in `data/constants.json`.
- Accepted ranges keep the same relative width as in the storyboards: each window is multiplied by (the student's correct value ÷ the seed-0 correct value).
- Seed 0 reproduces the storyboards exactly and shuffles nothing.
- **The reference is `tools/mission_values.py`.** The game's JavaScript function must give the same output. `data/seed_vectors.json` holds the expected output for seeds 0, 1, 42 and 2211, and the automated playthrough compares the game against that file. This keeps the test independent of the game's own function.
- The mission log shows the seed, so a problem a student reports can be reproduced with `?seed=N`.

The recipe, checked against Node 22 so that Python and JavaScript agree to the last digit:

```js
// Name or ID to seed: FNV-1a, 32 bit. An empty name is seed 0.
function fnv1a(s) { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
function seedFromText(t) { const s = t.trim().toLowerCase(); return s ? (fnv1a(s) || 1) : 0; }

// Random numbers: mulberry32.
function mulberry32(a) { return function () { let t = (a += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Rounding: always half up. Do not use toFixed for the arithmetic.
function roundTo(x, d) { if (d >= 0) { const k = 10 ** d; return Math.floor(x * k + 0.5) / k; } const m = 10 ** -d; return Math.floor(x / m + 0.5) * m; }

// The eight numbers, drawn in the order of per_student._draw_order in constants.json.
//   const rnd = mulberry32(seed);
//   steps = roundTo((max - min) / step, 0) + 1;  index = Math.floor(rnd() * steps);
//   value = roundTo(min + index * step, decimals);

// Each shuffled list has its own generator, so a new question never moves anyone's numbers.
function orderFor(seed, key, items) { items = [...items]; if (seed === 0) return items; const rnd = mulberry32((seed ^ fnv1a(key)) >>> 0); for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; } return items; }
```

The output has one section for each beat (`departure`, `stop1` to `stop5`, `return`) and one for the shuffled lists (`order`). Numbers that are the same for every student but computed, such as the asteroid's gravity and the strobe table, are under `fixed` in `data/seed_vectors.json`. Show each number with the decimals used in section 8 (0.900, not 0.9).

### 7.4 Controls and hands-on actions

- **Walking:** Daughter's controls, with keyboard and mouse, or touch.
- **Aiming:** a reticle in the observation window, moved with the mouse or with a touch drag. Each aim replaces one console step and none adds a calculation.
- **Dragging a spectrum:** mouse or touch drag, and the arrow keys for fine steps.
- **Carrying:** pick up, walk, set down. One key or tap for each.
- **The throttle** is the only control that exists nowhere else.

### 7.5 Saving

The game saves at the start of every stop: the seed, the reserve, the log, the pinned cards, both clocks and the tier. Use Daughter's saving and its storage fallback for the D2L iframe.

## 8. Beats

Times are targets. Accepted ranges are for the student's typed answers.

**Numbers marked † change with the student.** They are shown here at seed 0, and each has a field in the output of `tools/mission_values.py`.

| Beat | Storyboards (min) | Now (min) | What changed |
| --- | --- | --- | --- |
| Departure | 2 | 3 | The throttle |
| Stop 1 | 8 | 8 | The drag replaces the typed correction. Aiming replaces a console step. |
| Stop 2 | 8 | 8 | The cartridge and the probe camera replace the wait for the spectra |
| Stop 3 | 9 | 8 | Task 3, the pH and pKₐ ratio, is removed. Aiming the gun is added. |
| Stop 4 | 10 | 12 | The walk adds 3 min. The sandbox is cut to 1 min and the overview console is removed. |
| Stop 5 | 8 | 8 | The search and the strobe replay replace the wait. The stretch replaces a typed division. |
| Return and debrief | 4 | 5 | The new voice and the verdict at the board |
| **Total** | **49** | **52** |  |

### Departure (3 min)

- **Scene.** The bridge, lights low. Earth and the Moon shrink in the window. The mission question is on the board. Mission control sends its last live messages (radio A1, then A2).
- **The throttle.** The student pushes a lever from rest to 0.90 c. The sky and both wall clocks answer the lever as it moves. The starfield shader takes its speed from the lever, so the stars crowd toward the bow and turn blue. The ship's clock visibly slows against Earth's, and a readout shows the ship's rate as a fraction of Earth's.

| Lever | Ship clock rate (no unit) | Where the forward half of the sky ends up | Colour at the bow |
| --- | --- | --- | --- |
| 0 | 1.000 | Within 90° of the bow | Unshifted |
| 0.50 c | 0.866 | Within 60° of the bow | Frequency × 1.73 |
| 0.90 c | 0.436 | Within 25.8° of the bow | Frequency × 4.36 |

- **Console.** Navigation shows the leg, 12.0† light-years at 0.90 c, and Earth's clock for the trip, 13.3† yr.
- **Task.** With the lever at 0.90 c, enter the ship-clock time for the trip. The student is now computing something they caused.
- **Answer.** Clock rate = √(1 − 0.90²) = 0.436 (no unit). Ship time = 13.33 yr × 0.4359 = 5.81† yr. Accept 5.7† to 5.9† yr.
- **Feedback.** For 13.3† yr: "That is Earth's clock." For 30.5† to 30.6† yr: "You divided. A moving clock runs slow, so the ship shows less time than Earth." Anything else: show the formula with the numbers filled in. A miss here is a free retry.
- **Reward.** The cruise plays as a time-lapse. The wall clocks spin to 5.81† yr and 13.3† yr.
- **Story beat.** A reply from Earth now takes 12.0† yr each way, so the crew is on its own. The navigation console says so in one line.

### Stop 1: approach (8 min) — Chapters 12, 19, 20, 21

A spectrum is wrong until the ship's own speed is taken out of it, and the student measures that speed from the star's light.

- **Scene.** The target star grows, then the rocky planet shows as a crescent. The ship is still closing fast, and navigation has not posted the speed yet.
- **Comms.** The comms console shows the messages waiting from Earth. The newest was sent 1.3† yr after launch and is already 12.0† yr old. Anything Earth has said since is still on its way. Opening it plays radio A3. This sets up why the crew decides everything alone.
- **Aim, twice.** Through the observation window the student aims the spectrographs at the star, then at a frost basin on the planet's crescent. The star gives the sodium lines. The basin gives the IR spectrum. Bare rock gives a flat spectrum with no bands.
- **What the basin is.** The planet is cold. Its dry lake basins hold a pale frost of organic compounds at about 150 K, with no water ice. The IR spectrograph records starlight reflected off that frost. The spectrum is raw and runs from 4000 to 600 cm⁻¹.
- **First look.** The strongest band sits at 1735† cm⁻¹. Asked for the functional group, most students will say ester. Answering "ester" from the raw spectrum gets: "That is what the raw band says. Check the star's sodium lines before you trust it." It is logged and costs nothing.
- **The catch.** On the visible spectrograph, sodium's two lines sit at 582.36† and 582.95† nm. Fixed rest marks show where they belong: 589.16 and 589.76 nm.
- **The drag.** The student drags the observed sodium pair onto the rest marks. The IR spectrum is tied to the same drag, so the carbonyl band walks from 1735† to 1715 cm⁻¹ as they pull. The pair snaps when it is within 0.02 nm.
- **Then the number.** The console asks for the factor they just applied, with both wavelengths on screen: 589.16 nm ÷ 582.36† nm = 1.0117† (no unit). Accept 1.0115† to 1.0118†. A wrong factor is used for the insertion burn at the end of the stop (section 7.2).
- **Speed.** The factor f gives the closing speed: 0.0116† c (3,480† km/s) by v/c = (f² − 1)/(f² + 1), or 0.0117† c (3,500† km/s) by the short form v/c = f − 1. Accept 0.0115† to 0.0118† c. Navigation then confirms 0.0116† c.
- **Second look.** The band is now at 1715 cm⁻¹. The student picks the compound from four, in shuffled order.

| Choice | Result | Reason shown |
| --- | --- | --- |
| Propan-2-one (acetone) | Correct | C=O at 1715 cm⁻¹ is the ketone value, and nothing else in the spectrum asks for another group. |
| Methyl ethanoate | Wrong | An ester C=O sits near 1735 cm⁻¹. That was the raw reading, before the correction. |
| Propanal | Wrong | An aldehyde C=O sits near 1730 cm⁻¹ and brings two C–H bands near 2720 and 2820 cm⁻¹. Neither is here. |
| Propanoic acid | Wrong | An acid shows a very broad O–H band from 2500 to 3300 cm⁻¹. It is missing. |

- **Reward.** The orbit insertion burn, card 1 pinned to the board, the Webb card, then the transfer to the gas giant.

The acid and the aldehyde are there on purpose: ruling them out makes the student read the whole spectrum, not only the carbonyl position.

### Stop 2: plume moon (8 min) — Chapters 12, 15, 21, 24

- **Scene.** The gas giant fills the window. A small moon crosses it. Radio A4 plays.
- **Timing (physics).** The plume is strongest once per orbit, when the moon is farthest from the giant, as at Enceladus. The student needs the orbital period to book the next pass.
- **Answer.** Kepler's third law with a = 250,000† km and M = 6.0 × 10²⁶ kg gives T = 124,100† s = 34.5† h. Accept 34† to 35† h.
- **Aim.** The student aims at the moon against the gas giant. The backlit plume is visible only near the far point of the orbit, which confirms the timing they calculated.
- **See it first: the pass.** The pass plays through the probe's own camera for about 20 s. The backlit plume rises ahead, ice grains strike the collector, and a counter runs. A pass at the wrong time visibly crosses a thin plume and the counter stays low (section 7.2).
- **Hands on.** The student takes the collector cartridge from the probe bay, carries it to the lab and seats it in the mass spectrometer's inlet. The spectra of three grains then appear, in shuffled order.
- **Reading each spectrum.** Three prompts come first: find the molecular ion, say whether its mass is odd or even, and name the tallest peak. Then the student picks from four compounds of the same mass, in shuffled order.

| Grain | Answer | Peaks that decide it (percent of the tallest peak) | The three wrong choices |
| --- | --- | --- | --- |
| A | Methyl butanoate, C₅H₁₀O₂, mass 102 | 74 (77%) from the McLafferty rearrangement; 71 (55%) from loss of OCH₃; 59 (26%). The tallest peak is 43 and M⁺ is only 1.7% | Ethyl propanoate (tallest 29, then 57); pentanoic acid (tallest 60); propyl ethanoate (tallest 43 with 61 and 73, but 74 is only 0.5% and 71 is absent) |
| B | Propylbenzene, C₉H₁₂, mass 120 | 91 (100%) from loss of C₂H₅, leaving C₇H₇⁺; M⁺ 26%; 92 (11%) | Isopropylbenzene, 1,3,5-trimethylbenzene and 1-ethyl-4-methylbenzene all lose CH₃ instead, so their tallest peak is 105 |
| C | Butan-1-amine, C₄H₁₁N, mass 73 | Odd M⁺ (7%), so one nitrogen; 30 (100%), which is CH₂=NH₂⁺ | N-Ethylethanamine (tallest 58, with 30 at 86%); 2-methylpropan-2-amine (tallest 58); butan-2-amine (tallest 44) |

- **Feedback.** Each wrong choice shows the peak that rules it out, as Dragonfly Field Lab does. All twelve spectra are in `data/mass_spectra.json`.
- **Reward.** Card 2 pinned, the Cassini card, then the burn back to the rocky planet.

**Build milestone.** Departure plus Stops 1 and 2, about 19 min of play, is the first thing to get working end to end. It is for testing only.

### Stop 3: the dry lake bed (8 min) — Chapters 12 and 20

- **Scene.** The ship is in orbit around the cold planet from Stop 1. The basins that held the frost are dry lake beds. Radio A5 plays.
- **The gun.** The student aims the impactor gun at a pale basin and fires. A hit comes back as bright lines on the visible spectrograph: 422.79 nm, 589.16 and 589.76 nm, 766.70 and 770.11 nm. A miss gives a faint flash with no readable lines. Two impactors are on board (section 7.2).
- **Reading the lines.** With the reference card the student matches them to calcium, sodium and potassium. No Doppler correction is needed this time: at an orbital speed of 3.4 km/s the sodium line moves by only 0.007 nm. The console says so.
- **Calculation (physics).** The glow under the lines peaks at 725† nm. Wien's law: 2.898 × 10⁶ nm·K ÷ 725† nm = 4,000† K. Accept 3,900† to 4,100† K.
- **What that means (shown).** At 4,000† K molecules are torn into atoms, so the gun reports elements only. Sodium, potassium and calcium mean salts left behind when water dried up. The impacts card is shown here. To find compounds, a probe has to go down.
- **The drop probe.** It lands on the basin, drills the mudstone and returns a sealed cup of powder to the probe bay.
- **Hands on.** The student carries the cup to the lab and loads it into the oven. The GC-MS then separates three compounds, drawn as three peaks of similar size, and each mass spectrum appears.

| Compound | Molecular ion | Other peaks (percent of the tallest) | Answer |
| --- | --- | --- | --- |
| 1 | 142 (7%) | 57 (100%), 43 (80%), 71 (44%), 85 (29%) | Decane, C₁₀H₂₂ |
| 2 | 156 (4%) | 57 (100%), 43 (90%), 71 (47%), 85 (27%) | Undecane, C₁₁H₂₄ |
| 3 | 170 (5%) | 57 (100%), 43 (68%), 71 (54%), 85 (33%) | Dodecane, C₁₂H₂₆ |

- **Task 1.** Name each compound. A straight-chain alkane CₙH₂ₙ₊₂ has a mass of 14n + 2, so 142, 156 and 170 give n = 10, 11 and 12. The run of peaks 14 apart (43, 57, 71, 85) is the mark of an alkane chain.
- **Task 2.** Alkanes this size would have evaporated from the lake bed long ago, so something that does not evaporate held the carbon. The student picks what each alkane was before the oven: the carboxylic acid with one more carbon, which loses CO₂ when heated. Decane came from undecanoic acid, undecane from dodecanoic acid, dodecane from tridecanoic acid. Choosing the acid with the same number of carbons gets: "Count again. The CO₂ that left took one carbon with it."
- **Removed.** The old Task 3, the pH and pKₐ ratio, is gone. Its point is one sentence on the back of card 3: at pH 8.0 an acid with pKₐ 4.8 is almost all carboxylate, about 1,600 to 1 (no unit), and the carboxylate pairs with the calcium the gun found, so the salt stays in the mud.
- **Reward.** Card 3 pinned, the Curiosity card, then the burn for the gas giant's Trojan point.

### Stop 4: the Trojan asteroid (12 min) — Chapters 13 and 25 in depth; 23 and 26 as an overview

The student leaves the ship, collects the grains by hand, and sees the three-body triangle from one of its corners. This is the only time in the game they stand outside. The lab work is unchanged from the storyboard.

- **Scene.** A dark asteroid shares the gas giant's orbit, 60° ahead of it. The star, the giant and the asteroid sit at the corners of an equilateral triangle. Radio A6 plays.
- **The three-body problem (1 min, on the bridge).** Three bodies pulling on one another have no general solution, but Lagrange found special ones. This corner, L4, is one of them. A small live sandbox lets the student nudge the asteroid: near L4 it circles back, and elsewhere its path turns chaotic.
- **Calculation.** L4 holds only if the star is more than 24.96 times as heavy as the planet. 1.99 × 10³⁰ kg ÷ 6.0 × 10²⁶ kg = 3,300 (no unit). Accept 3,200 to 3,400. The corner is stable.

**The walk, about 3 min in four beats**

- **The place.** A dark, cratered surface under a black sky, with the ship parked overhead on a tether. The asteroid has a radius of 50 km and a density of 1,000 kg/m³, which makes its surface gravity 0.0140 m/s², about 0.0014 of Earth's (no unit).
- **Moving.** Gravity this weak rules out ordinary walking, and the game says so. The suit's thrusters hold the student near the ground, and Daughter's walking controls move them at about 1.5 m/s along a lit path. A line on the visor explains why: a 1.0 m/s step with the thrusters off would lift them 36 m and take 143 s to come back down.

1. **Step out.** The airlock opens onto the surface. The star is small and sharp, and there is no sound but the suit.
2. **The drop test.** The student lets go of the sample scoop at 1.5 m. It takes 14.6 s to reach the ground, against 0.55 s on Earth. Before letting go they guess, with one click, whether it will take longer or shorter than on Earth. The guess is logged and costs nothing.
3. **Collect.** They scoop dark grains at three marked spots into a canister.
4. **Measure the triangle.** With a sighting tool in the visor they mark the star, then the gas giant, and read the angle between them: 60.0°. Accept 59 to 61°. The visor then draws the triangle with equal sides, and the student is standing on its third corner.

- **What the sky shows.** The gas giant is a bright point, not a disc, because it is as far from the asteroid as the star is. That is the meaning of an equilateral triangle, and the visor says it in one line.

**Back in the lab**

- **Hands on.** The canister goes back through the airlock to the lab bench. The student makes the water extract, and the GC-MS sorts it. One fraction goes into an NMR tube, which the student loads.
- **NMR.** In D₂O the ¹H spectrum shows two doublets standing apart from the crowd at 3.2 to 3.9 ppm: 5.22 ppm with J = 3.7 Hz, and 4.63 ppm with J = 7.9 Hz. Their areas are 0.36 and 0.64.
- **Task 1.** What are the two doublets? The H on C1 of the α and β anomers of a pyranose. Only the anomeric H sits this far downfield, because its carbon is bonded to two oxygens.
- **Task 2.** Which is which? The console gives one rule: a splitting near 8 Hz means the two neighbouring H atoms are both axial. So 4.63 ppm is the β anomer, with the OH on C1 equatorial, and 5.22 ppm is the α anomer.
- **Task 3.** Which sugar? An α to β ratio of 36 to 64 is the equilibrium mixture of glucose. The student confirms it from the textbook rotations: (52.6° − 18.7°) ÷ (112.2° − 18.7°) = 0.36 (no unit), or 36% α. Accept 36 to 37%.
- **The polarimeter.** The student fills a 1.00 dm tube, turns the analyzer dial until the field of view goes dark, and reads the angle. They do it twice:
  1. First with the ship's own reference tube of D-glucose at 0.100† g/mL, which goes dark at +5.26†°. This shows the instrument works.
  2. Then with the asteroid sample at the same concentration, which goes dark at 0.00°.
- **Why the reference tube.** It makes the zero a finding and not a faulty instrument.
- **Task 4.** What does 0.00° mean? Equal amounts of D- and L-glucose. NMR cannot tell mirror images apart, and the polarimeter can.
- **The overview, now on the back of card 4.** The overview console is removed. How such a sugar is built: small aldehydes joined carbon to carbon by aldol reactions, which make both mirror images in equal amounts. The card back plays the author's computed animation of the aldol step and asks one light question, the reaction type. A closing line notes that life on Earth uses D-sugars and L-amino acids, so a one-handed sample would have been the surprise. The animation shows acetaldehyde's enolate adding to acetaldehyde (Section 23.1), computed with GFN2-xTB in implicit water by `tools/aldol_path.py` (`data/aldol_path.json`), from above and from below the C=O, ending as (S)- and (R)-3-hydroxybutanal.
- **Reward.** Card 4 pinned, the Bennu and Lucy cards, then the burn for the dark companion.

The 0.00° reading is invented. NASA's release on the Bennu sugars does not say whether they are one-handed. The mission card says so, and must not claim otherwise.

### Stop 5: the dark companion (8 min) — Chapter 12

The shift here runs the opposite way from Stop 1, toward lower wavenumber.

- **Scene.** No disk and no glow. Radio A7 plays.
- **The search.** Nothing marks the dark companion. The student sweeps the star field through the window and finds the place where the background stars smear into arcs. Locking on starts the stop.
- **The beacon.** The ship keeps a wide orbit at 10,000 rₛ (295,000 km). Nothing can hover close in, so the crew drops a beacon. It falls freely and keeps sending two things: the flashes of a green strobe, at 550 nm every 5.00 ms on its own clock, and the IR spectrum of a polystyrene film, the film used to calibrate IR instruments. At rest the film's marker bands sit at 3026, 2850 and 1601 cm⁻¹ (NIST SRM 1921b certified centroids: 3026.44, 2850.20 and 1601.38 cm⁻¹).
- **See it first: the fall.** The student releases the beacon and watches it drop away for about a minute. The fall takes 65.6 s on the beacon's clock.
- **The burst.** The last 2,660† km take 64† ms on the beacon's clock, so everything from that stretch arrives at once. The console replays the burst 100 times slower. The flashes spread apart and change colour as the beacon falls, until the light leaves the visible range.

| Beacon at | Flash spacing in the replay | Strobe colour received |
| --- | --- | --- |
| 100† rₛ | 0.56† s | 611† nm, orange |
| 25 rₛ | 0.63 s | 688 nm, deep red |
| 21.8 rₛ | 0.64 s | 700 nm, the edge of what the eye sees |
| 10.0† rₛ | 0.73† s | 804† nm, invisible |

- **First reading.** The IR spectrum arrives with bands at 2724†, 2565† and 1441† cm⁻¹. Asked what the film is now, a student may see the first band and think of an aldehyde C–H. The check is the spacing: 2724† cm⁻¹ ÷ 1441† cm⁻¹ = 1.89 (no unit), the same as 3026 cm⁻¹ ÷ 1601 cm⁻¹. It is still polystyrene, with every band multiplied by one factor.
- **The stretch.** The student stretches the received bands back onto the rest marks. The control reads 0.900† (no unit).
- **Calculation 1.** For a falling beacon, received ÷ sent = 1 − √(rₛ/r). So √(rₛ/r) = 0.100† and r = 100† rₛ. With rₛ = 29.5 km for 10 solar masses, the beacon is 2,950† km out and falling at 0.100† c. Accept 95† to 105† rₛ. A wrong answer loses this reading (section 7.2).
- **Last reading.** The 1601 cm⁻¹ band arrives at 1095† cm⁻¹. The stretch control reads 0.684† (no unit).
- **Calculation 2.** √(rₛ/r) = 0.316† and r = 10.0† rₛ = 295† km. The beacon's clock there runs at 1 − rₛ/r = 0.900† (no unit) of the ship's rate. Accept 9.5† to 10.5† rₛ.
- **Why the signal ends (shown).** At 295† km the stretch along the beacon passes 10,000† g per metre.
- **Reward.** Card 5 pinned, the black hole card, which credits the European Space Agency's Gaia for the real system, then the burn for home.

### Return and debrief (5 min) — Chapter 22 as an overview

- **The trip home.** A time-lapse: 12.0† light-years at 0.90 c again.
- **The new voice.** As Earth grows in the window, mission control calls, and it is a different person (radio B1): "Triplet, this is Mission Control. You will not know my voice. The flight director who signed you off retired years ago. Your clock says 11.6† years. Ours says 26.7†. Welcome home." The vials then explain with molecules what the voice has just made personal.
- **Twin vials (shown).** Before launch the crew sealed two vials of one enantiomer of a ketone whose stereocentre sits next to the C=O. One stayed on Earth. The other has sat on the sample shelf all along. The console shows why each slowly racemizes: the enol form is flat at that carbon, and the ketone re-forms from either face. The student is not asked for the mechanism. The compound is (R)-2-methylcyclohexanone, the textbook's own case of this racemization (OpenStax *Organic Chemistry*, Problem 22-51).
- **Calculation.** The enantiomeric excess halves every 4.00† yr. The Earth vial aged 26.67† yr (6.67 half-lives) and holds 0.98†%. The ship's vial aged 11.62† yr (2.91 half-lives) and holds 13.3†%. Accept 0.9† to 1.1†% and 13† to 14†%.
- **The point (shown).** The two vials are the two clocks. Molecules keep the time of the path they travelled.
- **The verdict.** At the evidence board (section 7.1).
- **Mission log.** Ship clock 11.6† yr, Earth clock 26.7† yr, the answers given at all five stops, the reserve and the rating, the verdict, the seed, and the full list of links. Radio B2 plays.
- **Completion code.** The same code system as Daughter (`code.js`), worth 8 points.

## 9. Physics and formulas

| Case | Formula | Check value |
| --- | --- | --- |
| Ship at speed v | dτ/dt = √(1 − v²/c²) | 0.436 (no unit) at 0.90 c; 0.866 at 0.50 c |
| Doppler factor, approaching at v | f = √((1 + v/c)/(1 − v/c)) | 1.0117 (no unit) at 0.0116 c; 4.36 at 0.90 c |
| Where a star appears from the moving ship | cos θ′ = (cos θ + v/c)/(1 + (v/c) cos θ), angles from the bow | The forward half of the sky lies within 25.8° at 0.90 c |
| Colour of that star | frequency × 1/(γ(1 − (v/c) cos θ′)), with γ = 1/√(1 − v²/c²) | × 4.36 at the bow at 0.90 c |
| Period of a small moon | T = 2π√(a³/GM) | 34.5 h for 250,000 km around 6.0 × 10²⁶ kg |
| Peak of a hot glow | λ × T = 2.898 × 10⁶ nm·K | 4,000 K for 725 nm |
| Surface gravity of a uniform sphere | g = (4/3)πGρR | 0.0140 m/s² for 50 km and 1,000 kg/m³ |
| A drop and a step in that gravity | t = √(2h/g); height v²/2g; time 2v/g | 14.6 s from 1.5 m; 36 m and 143 s for 1.0 m/s |
| Polarimeter reading | rotation = specific rotation × length in dm × concentration in g/mL | +5.26° for 52.6, 1.00 dm and 0.100 g/mL |
| Brightness of the polarimeter field | proportional to sin²(dial − rotation) | Dark when the dial equals the rotation |
| Schwarzschild radius | rₛ = 2GM/c² | 29.5 km for 10 solar masses |
| Beacon falling from rest far away, at distance r | dτ/dt = 1 − rₛ/r | 0.900 (no unit) at 10 rₛ |
| Light from that beacon | received ÷ sent = 1 − √(rₛ/r) | 0.900 at 100 rₛ; 0.800 at 25 rₛ; 0.684 at 10 rₛ |
| Strobe as received | spacing and wavelength, each ÷ (1 − √(rₛ/r)) | 611 nm at 100 rₛ; 804 nm at 10 rₛ |
| Fall time on the beacon's clock | τ = (2/3)(rₛ/c)((r₁/rₛ)^1.5 − (r₂/rₛ)^1.5) | 65.6 s from 10,000 rₛ; 64 ms from 100 to 10 rₛ |
| Stretch along the beacon | 2GM/r³, in g per metre | Passes 10,000 g per metre at 295 km |
| Enantiomeric excess after time t | ee = 100% × 0.5^(t ÷ half-life) | 0.98% after 26.67 yr; 13.3% after 11.62 yr |

The game uses rₛ = 29.5 km, the value on screen, in every Stop 5 calculation, so the student's numbers match the console's.

Run `python3 tools/verify_numbers.py` after any change to a number. It recomputes every figure in this file and in the addendum, for seed 0 and three other seeds, and fails if one is off.

## 10. Radio script and cards

Everything the game says outside the task feedback is in `data/script.json`. `docs/script.md` is the same text written out at seed 0, for reading and for recording. The wording is a draft for the author to rewrite.

- **Nine recorded lines.** Seven in voice A, the flight director who signs the crew off. Two in voice B, a clearly different person, on return. Both are Fish Audio voices the author still has to choose.
- **No line after departure is live.** A reply takes the length of the leg in years, so the outward lines are either the newest message chasing the ship (Stop 1) or briefings recorded before launch (Stops 2 to 5).
- **Line B1 carries two numbers from the student's seed.** They depend only on the length of the leg, which has 41 possible values. Because the voice is synthetic, generate that line once for each leg length.
- **Console lines** added by the addendum, including the comms line on arrival at Stop 1.
- **Seven mission cards**, one or two for each stop, each with its links. Every fact on them is in the check log. The Lucy card needs updating after its first Trojan flyby on August 11, 2027.
- **Five evidence cards**, front and back, and the verdict texts.

Edit the JSON, then run `python3 tools/render_script.py --write` to rebuild the readable page.

## 11. Links

All links are in `data/nasa_links.json`. Each opens in a new browser tab so the game keeps its place inside the course site. Put one "Read more at NASA" button on each console and mission card, and the full list in the debrief. The links are optional and no answer depends on them. The automated test checks that each one still opens. Gaia BH1 is a European Space Agency result, so that card credits ESA.

## 12. Data files and tools

| File | Holds |
| --- | --- |
| `data/constants.json` | Physical constants, the invented game values, the per-student grids and the storyboard's accepted ranges |
| `data/seed_vectors.json` | The expected output of the seed function for seeds 0, 1, 42 and 2211. Written by a tool; do not edit by hand |
| `data/script.json` | Radio lines, console lines, mission cards, evidence cards, the verdict and the rating |
| `data/mass_spectra.json` | Fifteen mass spectra as `[m/z, percent]` tables: twelve for Stop 2, three for Stop 3 |
| `data/atomic_lines.json` | Sodium, potassium and calcium lines in vacuum, and the shifted sodium lines for Stop 1 at seed 0 |
| `data/ir_and_nmr.json` | IR bands for Stops 1 and 5, glucose NMR signals and rotations, each with its check status |
| `data/nasa_links.json` | Every outside link, by beat |
| `docs/script.md` | The script written out at seed 0 |
| `docs/data-check-log.md` | What was checked against which source, and what is still unchecked |
| `tools/mission_values.py` | The reference seed function. `--seed N`, `--name "..."`, `--write-vectors` |
| `tools/verify_numbers.py` | Recomputes every number. Must end with "All checks passed." |
| `tools/render_script.py` | Writes `docs/script.md` from `data/script.json` |

**Rule:** a spectrum value or a real-mission fact goes into the game only if it has a row in the check log. Keep values in these files, not in code, because the physics reader may change some.

**Still draft:** the IR band tables for the four Stop 1 candidates hold only the bands the puzzle relies on, from textbook group values. Full tables follow the SDBS check. The glucose NMR values are from the literature and also await the SDBS check. On 2026-11-30 the Stop 1 bands were checked against the NIST Chemistry WebBook where it has a spectrum to compare, the glucose values re-read in their source, and the polystyrene bands moved to the NIST SRM 1921b certificate's values (the check log has the results).

## 13. Checks before release

Extend Daughter's automated playthrough test to prove these eight things.

- [x] Seed 0 reproduces every number in the two storyboards.
- [x] Three other seeds (1, 42 and 2211) finish, with every answer matching `data/seed_vectors.json`, which is computed independently of the game's own function.
- [x] No state exists in which the student cannot reach the completion code. The test plays one run with every answer wrong, the reserve at 0 and all impactors missed.
- [x] Every action completes in Flat mode.
- [x] Each physical action takes under 30 s in the test run: each one completes by itself at 30 s.
- [ ] The whole run takes 52 min, give or take 5 min. This needs a person playing it; the mission log's "Time played" gives each stop's time beside its budget.
- [x] Saving and resuming works at the start of every stop.
- [x] Every recorded line, including the new voice on return, shows captions.
- [x] No part of the game asks for or responds to a controller.

The test also checks that every link still opens, and the repository's own check, `python3 tools/verify_numbers.py`, must pass.

**Status on 2026-12-28.** `npm run test:playthrough` proves the ticked items (26 checks), with each build step's own test behind it (`game/README.md` lists them all). Links: the 13 a script can open all work; JPL's six refuse automated requests and were last opened by hand on 2026-11-29. `python3 tools/verify_numbers.py`: all 579 checks pass. Checked beyond the eight: accessibility to WCAG 2.1 AA (`npm run test:a11y`, 51 checks), with a pass by a real screen reader still to do.

## 14. Build order

1. Shell from Daughter boots with the tiers, a graybox ship, the two clocks from Miller's Planet Lab, and saving at each stop. No controller code.
2. The seed function in JavaScript, matching `data/seed_vectors.json`, with the title-screen name field. The reserve, the mission log and the evidence board.
3. Departure, with the throttle, and Stop 1, with the aim and the drag.
4. Stop 2. This is the testing milestone, about 19 min of play.
5. Stops 3, 4 and 5, with the asteroid walk.
6. Return, the verdict, the debrief and the completion code.
7. Flat mode, with every twin in section 5.
8. The automated playthrough test: the eight checks in section 13, plus the link check.
9. Art pass with the baked Blender assets, and the recorded lines.

## 15. Choices made while folding in the addendum

The addendum was silent on these points, and the build needs an answer. Each is a default the author can change. None changes the chemistry or a storyboard number.

1. **How play goes on after a mistake** (section 7.2): wrong choices are crossed out, a typed number shows the worked answer after the second miss, an action completes itself after 30 s, and the gun locks on after three misses. Without these, "nothing blocks completion" could not be tested.
2. **The speed question at Stop 1 stays.** The addendum's mistake table does not list it, so it costs no reserve.
3. **The powder cup at Stop 3.** The addendum has the student load the cup into the oven, and the storyboard had the probe heat the powder itself. Here the drop probe returns a sealed cup to the probe bay, as the plume probe returns its cartridge.
4. **The light aldol question stays**, on the back of card 4. It is logged and costs nothing.
5. **The outward radio lines are recordings**, because no live call is possible after departure.
6. **Line B1 is generated once for each leg length**, 41 times, because its two numbers change.
7. **A wrong answer on the first spectrum at Stop 5 costs no reserve.** The lost reading is the cost. The middle reading is accepted from 23.75 to 26.25 rₛ, the same ±5% as the others.
8. **The noisy-spectrum prompt** at Stop 2 accepts "not visible" for a molecular ion that the noise has removed.
9. **Seed-proof wording.** Two storyboard lines named a number that now changes with the student: the "you divided" feedback at Departure and the stretch per metre at Stop 5. Each now takes its number from the seed function, and each still reads exactly as the storyboard does at seed 0.
10. **The ship's twin vial sits on the sample shelf** from the start of the game.
11. **A caution on the back of card 3**, that chains of 11 to 13 carbons are near the upper end of what chemistry without life is known to make. See the check log.
12. **One new number on a visor line:** the same 1.5 m drop takes 0.55 s on Earth.
13. **Snap for the Stop 5 stretch:** within 2 cm⁻¹ of the 1601 cm⁻¹ mark. This is a tuning value, not a student-facing number.

## 16. Open points

None of these blocks the build. Build with the current values.

**For the author**

- **The mission question and the three verdict statements.** The wording is a draft.
- **The Stop 3 evidence card.** The even-carbon argument is now checked against sources (check log). It holds as a statement about biology. It is evidence, not proof, and the card says so.
- **The rating and the points.** Recommended: all three ratings earn the same 8 points.
- **The two voices,** and the final wording of every line in `data/script.json`.
- **The choices in section 15.**

**For the physics reader**

- Whether starlight reflected off a 150 K frost is a plausible reading, and whether a frost that sublimes quickly at 150 K in a vacuum can last under the planet's air (Stop 1).
- How far the dark companion sits from the star. It must leave the planets and the L4 point undisturbed.
- Whether a 4,000 K flash showing sodium, potassium and calcium lines is a fair picture of a high-speed impact (Stop 3).
- The asteroid: whether a radius of 50 km and a density of 1,000 kg/m³ are fair for a Trojan, and whether thruster-held movement is the right way to show gravity of 0.0140 m/s² (Stop 4).
- The sky from L4: that the star and the giant sit 60.0° apart, and that the giant shows as a point (Stop 4).
- The falling-beacon formulas, the orbit at 10,000 rₛ, the 65.6 s fall and the replay table. All assume a straight fall from rest far away. A beacon released from orbit would not fall straight in (Stop 5).
- The sky at speed: the 25.8° cone and the factor of 4.36 at 0.90 c, and whether the shader should also brighten the bow (Departure).

**Not written yet**

- The full IR tables, and the SDBS checks of the Stop 1 bands and the glucose NMR values.
