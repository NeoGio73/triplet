# Triplet: the game

Build steps 1 to 8 of `HANDOFF.md` section 14, and most of step 9: the Blender ship with its signs, the worlds through the windows, and the recorded radio lines. Also in: the asteroid for the walk at Stop 4 and the props (the containers, the twin vial, the scoop), each filling the shelf after its stop. The ship is dressed with CC0 models from BlenderKit and an EVA helmet modelled here (`../art/blender/dress_ship.py`, credited in `CREDITS.md`).

- **Step 1:** the shell from Daughter boots with the quality tiers, a graybox ship, the two clocks from Miller's Planet Lab, and saving at the start of every stop. There is no controller code.
- **Step 2:** the seed function, which gives each student their own numbers from the name typed on the title screen, the reserve, the mission log and the evidence board.
- **Step 3:** Departure, with the throttle and the sky at speed, and Stop 1, with the aim through the window and the drag of the sodium lines. Both are played in full, in 3D and in Flat mode.
- **Step 4:** Stop 2, the plume moon: the period books the pass, the probe camera, the cartridge carried to the GC-MS, and three grains read from their mass spectra. Departure to the end of Stop 2 is the handoff's testing milestone, about 19 minutes of play.

- **Step 5:** Stops 3, 4 and 5: the impactor gun and the dry lake bed, the walk on the Trojan asteroid with the NMR and the polarimeter, and the beacon dropped toward the dark companion.

- **Step 6:** the Return: the trip home, the new voice, the twin vials, the verdict at the board, the mission log and the completion code.
- **Step 7:** every Flat-mode twin of handoff section 5, and a still of the window at every beat.
- **Step 8:** the playthrough test of handoff section 13 (`test/playthrough.mjs`), and the link check (`test/links.mjs`).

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
| `/?flat` | Flat mode: the game with no 3D. It is what a browser with neither WebGPU nor WebGL 2 gets, and what the title screen's Graphics row offers as "Flat (no 3D)" (a choice that is then remembered) |
| `/?fresh` | Ignores the saved game |
| `/?seed=42` | Flies the mission of seed 42, whatever name is typed. For the tests, and for reproducing a problem a student reports: the mission log and the pause screen show the seed |

`npm run build` writes the static site to `dist/` (not committed). GitHub Pages builds and publishes it from `main` (`../.github/workflows/pages.yml`) at https://neogio73.github.io/triplet/.

## Check it

```bash
npm test
```

This runs every check but the links, each of which can also be run on its own:

| Command | What it checks |
| --- | --- |
| `npm run test:seed` | The seed function in `src/mission.js` against `../data/seed_vectors.json` (seeds 0, 1, 42 and 2211, the generator and the name hash), then against `../tools/mission_values.py` itself for 600 more seeds, 14 names (accents, other scripts, spaces), every script and feedback line with a number, and both vial readings for all 861 leg and half-life pairs. Node only, about a second |
| `npm run test:shell` | Build step 1 in headless Chromium (89 checks) |
| `npm run test:step2` | Build step 2 in headless Chromium (79 checks), with the game's numbers compared with `../data/seed_vectors.json`, not with the game's own function, and the picture on each card's front, on the board panel and on the 3D card, and the time played in each beat: in the log beside the plan, not counted while paused, and kept through a reload |
| `npm run test:step4` | Build step 4 in headless Chromium (55 checks): Stop 2 in 3D with a wrong period and the wait of one orbit, in Flat mode with the noisy spectra (all three grains still named), and with the carry left to finish by itself |
| `npm run test:step3` | Build step 3 in headless Chromium (76 checks): Departure and Stop 1 played by hand in 3D (seed 0, with the mistakes of handoff 7.2) and in Flat mode (seed 42, with every hands-on action left to finish by itself) |
| `npm run test:step5` | Build step 5 in headless Chromium (160 checks): Stops 3, 4 and 5 played by hand in 3D at seed 0 with the mistakes of handoff 7.2, and in Flat mode at seeds 42 and 2211 with this student's numbers and the hands-on actions left to finish by themselves |
| `npm run test:step6` | Build step 6 in headless Chromium (36 checks): the Return in 3D at seed 0 with wrong vials, the verdict "life" and the wrong cards, the log, B1 and B2, the code checked against the code function in `src/code.js` and kept after a reload; and in Flat mode at seed 42 |
| `npm run test:playthrough` | Build step 8, the checks of handoff section 13 (26 checks): whole missions from the title to the code in Flat mode, at seeds 0, 1 and 42 with every answer from `../data/seed_vectors.json`, at seed 2211 with a reload and Continue at the start of every beat, and at seed 0 with every answer wrong, the reserve at 0 and every impactor missed. Also every caption, and no controller |
| `npm run test:prelab` | The pre-flight briefing (`public/prelab/`) in headless Chromium (120 checks) on a desktop, a 375 px phone and with reduced motion: every explorer driven to a known answer, every citation numbered and pointing to a source, the self-check answered, both "Board the ship" buttons and the title screen's link, nothing wider than the screen and every table inside its column, no text in the explorers under 12 px (canvas text included), 44 px touch targets on the phone (buttons and the bond cutter's bonds, with a real tap), none of the game's surprises given away (the ketone in explorer 6 is only ever "at" or "no longer at" 1715 cm⁻¹, never named as another group), no file fetched but the page, and no errors |
| `npm run test:a11y` | Accessibility, WCAG 2.1 AA, in headless Chromium (51 checks): axe-core finds nothing at levels A and AA or in its best practices on the title in 3D and in Flat mode, the 3D view, every console's panel at every beat of a whole Flat mission (108 panels), the pause screen with the log at all seven beats, the debrief, and the briefing on a desktop and a phone; Flat mode chosen under Graphics, remembered, and left again for 3D; a mission started and played with the keys alone (the deck plan focused and clear of the HUD, focus kept in an open panel and given back to its console, the pause screen likewise, the star at Stop 1 aimed at with the arrow keys and Enter); the IR and mass-spectrum charts read with the keys; nothing wider than a 320 px screen; reduced motion from the system's setting |
| `npm run test:links` | Every link in `../data/nasa_links.json` still opens. It needs the open internet, so it is not part of `npm test`. JPL's site refuses automated requests, so its six links are listed to open in a browser. Last run 2026-12-28: the 13 the script can check all work; the six JPL pages were last opened by hand on 2026-11-29 |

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

## The pre-flight briefing (`public/prelab/`)

`public/prelab/index.html` is a page to read before playing, built like Daughter's pre-game review (`daughter/prelab/` in `NeoGio73/CHM1025`) but dressed as the ship: the mission patch, a hazard stripe, section headers drawn as the consoles' placards (module colour, pictogram and equipment code), explorers drawn as the game's console panels, and "On the ship" notes as yellow floor markings. It is one self-contained file: system fonts, no images, no scripts from elsewhere.

It opens with a recorded message from the flight director and the route, then has one section for each stop, each with an explorer:

- **Stop 1, infrared spectroscopy** (Chapters 12, 19, 20, 21): the IR band table, and an explorer that draws each family's spectrum from the textbook's band positions, then shows an unknown to name, saying why each wrong family is ruled out.
- **Stop 2, mass spectrometry** (Chapters 12, 15, 21, 24): the molecular ion, the nitrogen rule, the base peak, α cleavage and the McLafferty rearrangement, and a bond cutter for hexane, pentan-2-one and *N*-ethylpropylamine that marks where each ion lands.
- **Stop 3, alkanes and carboxylic acids** (Chapters 12 and 20): 14*n* + 2, the Henderson–Hasselbalch equation with an explorer, and counting carbons when CO₂ leaves.
- **Stop 4, NMR, sugars and mirror images** (Chapters 13 and 25; 23 and 26 as an overview): chemical shift, area and the *n* + 1 rule with a splitting explorer (neighbours, *J* and field strength), anomers and mutarotation, and a polarimeter to turn until the field goes dark, with D-glucose, its two anomers and its mirror image.
- **Stop 5, a spectrum that moved** (Chapter 12): every band multiplied by one factor, with an explorer to move a spectrum or find the factor.
- **The trip home, two vials and two clocks** (Chapter 22 as an overview): keto–enol tautomerism, racemization through the flat enol, and the enantiomeric excess in two vials aged on two clocks.

Then "Before you launch" (mistakes and the reserve, points, each student's own numbers, keys, the physics on the consoles, what the game needs) and 15 ungraded self-check questions. Every fact is cited to a section of the course textbook (McMurry, *Organic Chemistry*, OpenStax) or to NASA; the citations number themselves in the order they appear. All 24 OpenStax links opened on 2026-11-29, and the four NASA and JPL pages are among the game's own links (`npm run test:links`). The page gives the method for each stop, not its answers, and keeps the game's two surprises to itself: that the frost spectrum at Stop 1 needs correcting first, and what the polarimeter reads at Stop 4.

On GitHub Pages it is at https://neogio73.github.io/triplet/prelab/, and its "Board the ship" buttons go to `../`, the game. The title screen links to it (`#prelabLink` in `index.html`, `prelab/index.html` in a new tab, so the game stays open; the file name is spelled out because the dev server would answer `prelab/` with the game).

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

## Stop 3 (handoff section 8)

- **The gun:** through the observation window, at a pale basin on the planet below. A shot on bare ground is a faint flash with no lines: the second impactor is free, each one after it costs 1 unit, and after three misses the gun locks on. A shot at empty sky fires nothing. The gun fires on a basin by itself after 30 s.
- **The lines:** the flash on the visible spectrograph, with the glow under its five bright lines. Each pair is matched to calcium, sodium or potassium from the reference card (a wrong element is crossed out, at no cost). The console works out the 0.007 nm shift at 3.4 km/s to say why no correction is needed.
- **Wien's law:** the temperature from the peak, with this student's peak; a miss shows the formula, a second the worked answer, at no cost. Then what 4,000 K means, and the Impacts card.
- **The drop probe and the powder cup:** the probe drills the basin and the cup is carried to the GC-MS oven (the carry of Stop 2).
- **The alkanes:** three peaks of similar size on the chromatogram, each with its mass spectrum. Each is named (a wrong alkane shows its own mass, 14n + 2), and then the acid it was before the oven; the acid with the same number of carbons gets "Count again". A wrong alkane or acid costs 1 unit.
- **The end:** card 3, the Curiosity card, and the burn for the Trojan point.

## Stop 4 (handoff section 8)

- **The sandbox (bridge, navigation):** the restricted three-body problem in the frame that turns with the gas giant (`src/lagrange.js`). A click puts the asteroid anywhere at rest; Nudge it kicks it near L4, where it circles back. The real giant would take about 150 orbits to swing once about L4, so the sandbox uses a star 99 times as heavy as the giant and says so: still above 24.96, so L4 still holds. Then the mass ratio, 3,300, at no cost.
- **The walk (`src/surface.js`):** the airlock opens onto a dark plain with the ship overhead on its tether and a lit path with five posts. The visor (top of the screen) carries the lines. The thrusters hold the walk at 1.5 m/s.
  1. **Step out:** the gravity and thrusters line.
  2. **The drop test:** at the first post, a guess (longer or shorter than on Earth: logged, no cost), then the scoop falls from 1.5 m for 14.6 s, timed on the visor.
  3. **Collect:** E at each of the three marked posts.
  4. **The triangle:** the sighting post gives a sighting tool (the aim mode, outside): the star first, then the gas giant. The visor joins the marks and shows its scale, and the student reads the angle (accept 59 to 61°, no cost). The visor then draws the equal-sided triangle.
  After 30 s at any step the suit's thrusters carry the student to the next post; at the sighting post the tool marks both bodies.
- **Back in the lab:** the canister is in hand at the airlock and goes to the GC-MS. The water extract, the chromatogram, fraction 3 into an NMR tube, and the tube into the NMR.
- **NMR:** the crowd at 3.2 to 3.9 ppm and the two doublets, with their integrals, and a zoomed box in hertz under each so that J can be read. Task 1 (no cost), Task 2 with the axial rule (a wrong anomer costs 1 unit), Task 3 (a wrong sugar costs 1 unit), and the rotations (36 to 37%, no cost).
- **The polarimeter (`src/polarimeter.js`):** a dial, the field of view and its brightness bar, and a slider under them (the Flat twin). The dial clicks onto the dark point within 0.05°; a reading taken while the field is still bright is turned back. The reference tube first (this student's +5.26°), then the sample at 0.00°, then Task 4 (no cost). The dial is outlined after 20 s and turns itself to the dark point after 30 s.
- **The end:** card 4, the Bennu card and then the Lucy card, and the burn for the dark companion.

Flat mode walks as stills (handoff section 5): the airlock opens a still of the surface, the scoop falls on it with a timer, the spots are clicked on it, and the sky still takes the two marks and draws the angle.

Invented for the picture, not numbers the student uses: the sandbox's mass ratio of 99, the NMR crowd's heights and the 400 MHz field that turns J into ppm, the chromatogram peak heights, and the polarimeter's brightness curve (sin² of the dial's distance from the dark point, made steeper so the dark point is easy to see).

## Stop 5 (handoff section 8)

- **The search:** nothing marks the dark companion but the stars smeared into arcs around it. The student sweeps the window and locks on there (Lock on); elsewhere "Ordinary stars there". It locks on by itself after 30 s.
- **The beacon console:** the ship's orbit (10,000 rₛ), then Release the beacon: it falls toward the arcs for 65.6 s of real time, the beacon's own clock running on the screen.
- **The burst:** the strobe line, then the replay 100 times slower: a strip of flashes spaced as they arrive and coloured as received, ending in the infrared (the Flat twin is the same strip). The four rows of the handoff's table follow, with this student's values.
- **The film:** what is it now? The aldehyde idea is checked by the spacing, at no cost.
- **The readings (`stretchChart`):** the received bands are stretched back onto the rest marks by a drag, the arrow keys or the slider under the chart, and click on within 2 cm⁻¹; then Read the factor. A first factor off the marks, or a wrong first distance, loses the reading: the middle reading (25 rₛ, 0.800) is used instead, with no reserve spent. The last reading (0.684) gives r, the beacon's clock rate there, and why the signal ends. The stretch clicks onto the marks by itself after 30 s.
- **The end:** card 5, the Gaia BH1 card crediting ESA, and the burn for home.

## The Return and the debrief (handoff section 8)

- **The trip home:** the time-lapse of the second leg, then radio B1, the new voice, with this student's two clocks.
- **The twin vials (sample shelf):** the ketone, (R)-2-methylcyclohexanone (the textbook's Problem 22-51), a still scheme of the enol step and why each vial racemizes, then the ee of each vial with this student's half-life (no cost: feedback, then the worked answer), and the point: the two vials are the two clocks.
- **The verdict (evidence board):** the mission question, the three statements with the response written for each, then the two cards that support it most (no more than two can be picked). Both are logged; neither gates anything.
- **The debrief:** the mission log with the seed, both clocks, every answer and mistake, the reserve, the rating, the verdict and every link, then radio B2 and the completion code.

## The completion code

`src/code.js` makes the code from the D2L username, the points and the local date, and shows it as `TR-XXXX-XXXX`. The student types the D2L username on the debrief screen (the name from the title screen is filled in to start with). Every rating earns the same 8 points (`../data/constants.json`, the recommendation in handoff 7.2).

`src/config.js` holds the prefix, `TR`. The code's key is not written out in this repository (changed 2026-12-28, with a new key, so codes made before that date no longer check out); it is registered in the instructor's private checker (`checker.html`, entry TR), which must never be published. To change the prefix or the key, change the game and the checker at once.

A finished mission stays saved: the title screen offers Continue, which goes straight back to the log and the same code.

## Flat mode's twins (handoff section 5)

| Action in 3D | In Flat mode |
| --- | --- |
| Drag or stretch a spectrum | A slider under the spectrum (Stop 1's sodium lines, Stop 5's film) |
| Aim the spectrograph, the probe or the gun | A click on a still of the window |
| Find the dark companion | A click on the arcs in a still of the star field |
| Push the throttle | A slider, three stills at rest, 0.50 c and 0.90 c, the sky at the lever's speed, and both clock rates |
| Carry and load a sample | One Load sample button |
| Turn the polarimeter dial | A slider, with the field's brightness as a bar |
| Walk on the asteroid | Stills: the surface (Step out, the spots to click), the scoop falling with its timer, and the sky |
| Measure the 60° angle | A click on the star and the giant in the sky still; the angle and the triangle are drawn |
| Watch the plume pass | A still of the plume with the grain count, redrawn once a second |
| Watch the strobe replay | The strip of flashes, spaced and coloured as received |
| Pin a card | One button, and the board is a list |

The deck plan also shows a still of the window at every beat.

## The art (build step 9)

The ship's look comes from Blender: `../art/blender/build_ship.py` builds a white, ISS-like ship from the game's own layout
(`../art/layout.json`, written by `tools/dump-layout.mjs`), the author dresses a copy of it with CC0 BlenderKit assets, and
`../art/blender/export.py` bakes it into `public/models/ship.glb` and `public/models/ao/`. `src/art.js` loads it over the
graybox: the graybox still decides where the student walks and draws the screens, clocks, signs, board, cards and lever.
Without the model, or with `?graybox` in the URL, the graybox shows. `../art/README.md` has the workflow and the rules.

The signs are placards rendered ahead of time by `tools/build-signs.mjs` (Inter lettering, pictograms, a colour per module:
01 bridge blue, 02 lab teal, 03 probe bay amber, 04 airlock red) into `public/textures/signs/`, so they look the same on
every device and no font ships. `src/ship.js` records what each sign says (`sign()` and `door()`, with the `MODULE` and
`PLACARD` tables) and swaps the image in when it loads; a plain canvas stands in until then, or if an image is missing.
Over each doorway a module plate names where the door leads, and arrows painted on the floor point the same way; a
hazard frame is painted in front of the outer hatch, and the crew's mission patch hangs on the bridge (both rendered
the same way, with transparent backgrounds). After changing a sign:
`node tools/dump-layout.mjs && node tools/build-signs.mjs`.

The title screen's Start button waits for the ship's model as well as the graphics check, and shows how much of it
has loaded ("Loading the ship… 60%"), so nobody starts in the graybox on a slow network; after a minute it lets them
start anyway. After the ship, two more models load in the background (`src/art.js`): the asteroid for the walk at Stop 4
(`public/models/asteroid.glb`, `loadSurfaceArt`), whose ground keeps to `groundHeight()` in `src/surface.js` wherever
the student can stand, and the props (`public/models/props.glb`, `loadPropsArt`). The probe bay then shows the container
a probe brings back in its carrier tray, the sample shelf fills with each stop's container after the stop (cartridge,
powder cup, canister, tubes) beside the twin vial, and the drop test drops the real scoop. Without either file the
graybox ones stay.

## The radio voices

Mission control's nine lines (`../data/script.json`, "radio") are AI speech from Fish Audio, model `s2.1-pro`, MP3 at
64 kbps, made by `tools/record-radio.mjs` into `public/audio/radio/`. The flight director (A1 to A7) is the author's
trained voice "Wise Professor"; mission control on the return (B1, B2) is a different, deeper and older voice, the
licensed "Exceptionally Deep Bass Narrator". B1 says this student's two clocks, which depend only on the leg, so it is
recorded once for each of the 41 leg lengths (`B1-100.mp3` to `B1-140.mp3`); a student downloads only their own. The
game adds the radio sound as it plays them (`src/voice.js`), and any line without a clip is a caption only.

After rewording a line, run the tool again: `public/audio/radio/radio.json` keeps the words of every clip, so only the
changed lines are recorded again (`--dry` lists them first and spends nothing). It reads the key from `FISH_API_KEY`.

## Each student's mission (handoff 7.3)

The title screen turns the name or ID into a seed (FNV-1a), and shows it as it is typed. With no name, the student flies seed 0, the storyboard run. `src/mission.js` turns the seed into every displayed number and accepted range. It is a line-for-line port of `tools/mission_values.py`, and `npm run test:seed` holds the two to the last digit. Card text and radio lines fill their `{section.name|d}` placeholders from it exactly as `tools/render_script.py` does. Line B1 has its own clip for each leg length: `public/audio/radio/B1-<leg in tenths of a light-year>.mp3`, for example `B1-120.mp3` at 12.0 light-years.

## The reserve and the mission log (handoff 7.2)

`game.mistake( { what, recovery, cost } )` logs a mistake and spends 1 unit of reserve while there is any. At 0 units the recovery still happens and the mistake is only logged. `game.answer( question, given, ok )` logs an answer. Steps 3 to 5 call these from each console. The rating is Clean at 6 units, Recovered at 1 to 5 and Rough at 0, taken from `../data/constants.json`.

The mission log is on the pause screen (Mission log). It shows the seed, both clocks, the reserve, the rating so far and every entry. In the debrief (step 6) it also lists all the links.

Under the entries, "Time played" gives the minutes and seconds spent in each beat beside its planned minutes (`time_budget_min` in `../data/constants.json`: Departure 3, Stops 1 to 3 and 5 8 each, Stop 4 12, Return and debrief 5, 52 in all) and the difference, shown in yellow when over; beats not reached say "not yet". The count (`G.played`, seconds per beat) runs while the student plays, the time-lapses and any restarts of a stop included, and stops on the pause screen, while the tab is hidden and at the debrief. It is saved with the game, not with the checkpoint, so neither "Restart this stop" nor a reload takes time back: it is written at the start of each beat, on the pause screen, and when the tab is hidden or closed. A timed play-through can read each stop's time from the log, on the pause screen or in the debrief.

## The evidence board (handoff 7.1)

When a stop is finished, its card comes out into the student's hand, shown at the lower right of the view. Using the board pins it. The board is outlined after 20 s of play without a pin, and the card pins itself after 30 s. Time spent paused or reading a console does not count. These are the rules of handoff 7.2 for every hands-on action, and steps 3 to 5 reuse them.

Using the board with no card in hand opens it as a panel: the mission question, then every pinned card. "Turn over" shows a card's back, and the 3D card on the board turns over with it. Card 4's back holds the light question on the aldol step. A wrong choice is crossed out, and the question is logged and costs no reserve. In Flat mode the pin is one button and the board is a list that grows by one line per stop.

Each card's front shows the spectrum or reading that earned it (`src/cardfigs.js`), drawn from the same data and band shapes as its stop, with this student's numbers: card 1 the corrected IR spectrum with the C=O band at 1715 cm⁻¹; card 2 the three grains' mass spectra, each with its tallest peak in red; card 3 the three GC peaks, labelled C₁₁, C₁₂ and C₁₃; card 4 the polarimeter dark at 0.00° beside the reference tube dark at its own reading; card 5 the two corrections, the Stop 1 band sliding down to 1715 cm⁻¹ and the Stop 5 bands stretching back to 3026, 2850 and 1601 cm⁻¹. Each picture is one SVG: the board panel shows it with the words of `front_shows` as its caption, and the 3D card on the board and the card in the student's hand paint it onto their textures (`drawCard` in `src/ship.js`), redrawing once the image has decoded. The back of card 4 plays the computed aldol step (`src/aldolanim.js`): acetaldehyde's enolate adding to a second acetaldehyde (OpenStax 23.1), computed by `../tools/aldol_path.py` (GFN2-xTB in implicit water, a relaxed scan of the new C–C bond) into `../data/aldol_path.json`. It is drawn twice, side by side, reaching the flat C=O from above and from below, ending as (S)- and (R)-3-hydroxybutanal; the dashed bond turns solid as it forms, and double bonds are drawn from the bond lengths. With reduced motion it shows the finished step, still.

## Controls

- **Keyboard and mouse:** WASD or the arrow keys move, the mouse looks (pointer lock, or drag with the button held when an iframe blocks the lock), E uses, and Esc pauses. The lock asks for raw mouse movement where the browser offers it (no operating-system acceleration), and a single movement reading far larger than the ones just before it, which Chrome sometimes reports and which used to make the view jump, is dropped.
- **Touch:** the stick moves, a drag anywhere else looks, and the Use button uses. The controls appear on a touch screen, or the first time the screen is touched.
- **At the throttle:** W and S, the arrow keys, or a drag up and down move the lever; E, Esc or Let go hands the controls back.
- **At the window:** the mouse, a drag or the arrow keys aim; E, a click or the button (Take reading, Fire, Lock on) acts; Esc, Q or Leave the window steps back.
- **Outside (Stop 4):** walk as in the ship; E uses the post in view. At the sighting post the sighting tool works like the window, with Mark.
- **Keyboard alone, or a screen reader:** Flat mode, chosen under Graphics on the title screen (below).

## Accessibility

The aim is WCAG 2.1 AA, checked by `npm run test:a11y`.

- **Flat mode is the keyboard's way and the screen reader's way.** The 3D view needs a mouse or touch to look around, so the title screen's Graphics row offers "Flat (no 3D)": the same mission as a deck plan of buttons. The choice reloads the page, is saved with the game (`options.flat`), and holds on later visits with nothing in the address; in Flat mode a "3D" button goes back, unless Flat mode is there because the device has no 3D. The title screen's note says so, and so does the 3D view's label to a screen reader.
- **Every task in Flat mode works with Tab, Enter, Escape and the arrow keys.** The drags already had their keys and sliders (the sodium lines, the film's stretch, the polarimeter's dial, the throttle). The pictures that are aimed at with a click (the window's stills, the sky above the asteroid, the Lagrange sandbox) take focus and show a sight that the arrow keys move (Shift for larger steps); Enter or Space aims where it is, as a click there does (`src/keyaim.js`). A panel that redraws itself after an aim puts the sight and the focus back on its new picture.
- **Focus.** A console's panel is a dialog: focus moves into it, Tab and Shift+Tab stay inside it while it is open, and Escape gives focus back to the console that opened it. The pause screen is a dialog too: Resume takes focus, and focus goes back where it was. Flat mode puts focus on the deck plan when a mission starts, and whatever takes focus is scrolled clear of the HUD and the clocks, never under them. Everything that takes focus shows a blue outline.
- **The charts.** The IR and mass-spectrum charts read with the keys what the mouse reads on hover: each is a slider whose value is the cursor (IR: 10 cm⁻¹ a step, 100 with Shift, Page Up and Page Down to the next band; mass spectrum: from peak to peak), spoken as "1715 per centimetre, 19 percent transmittance" or "m/z 43, 100 percent of the tallest peak". Every chart's description also gives its axes and every number printed on it: the IR marks, the labelled m/z values, the flash's line labels, the GC peak numbers, the NMR doublets and their integrals.
- **Names and structure.** The page has a main region and a labelled status region (the HUD); the panel's title is a heading and the evidence cards' titles are headings under it; the Graphics buttons say which tier is chosen (`aria-pressed`); the mission log's entries scroll in a box that takes focus; feedback, toasts and captions are live regions, so a screen reader reads them as they come.
- **Captions** are always on, and every radio line heard in a beat can be read again at the comms console.
- **Motion.** Reduced motion starts from the system's setting (`prefers-reduced-motion`) until the student chooses on the title or pause screen; it stops the camera sway, the pulsing outlines and the aldol animation's loop. The one flash in the game, the impact at Stop 3, is a single burst that fades over 3 s.
- **Small screens and zoom.** Nothing is wider than a 320 px screen (a page zoomed to 400 %): the title, the deck plan, the panels and the pause screen with the log.

What the tests cannot settle, and is left to a person:

- A pass with a real screen reader (NVDA on Windows, VoiceOver on a Mac or an iPhone) through one stop in Flat mode.
- Reading a spectrum is the exercise itself, so a screen reader gets the chart's description and the cursor's readings, not the chart's shape; the same goes for finding a target in a picture. WCAG allows this for a test or exercise that would mean something else in words (1.1.1). Every hands-on action still completes itself after 30 s (handoff 7.2), so no student is stopped by one.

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
| `src/keyaim.js` | The keyboard's sight for the pictures that are aimed at with a click |
| `src/aldolanim.js` | The computed aldol step on the back of card 4, from `../data/aldol_path.json` |
| `src/cardfigs.js` | The picture on each card's front, as an SVG with its own colours and fonts (so it can also be painted onto a canvas) |
| `src/widgets.js` | Multiple choice with wrong choices crossed out, a typed number with the two-miss rule, and a single pick (handoff 7.2) |
| `src/beats/departure.js`, `src/beats/stop1.js` to `src/beats/stop5.js`, `src/beats/return.js` | Departure, Stops 1 to 5 and the Return: each beat's consoles, answers, mistakes and ending |
| `src/art.js` | Loads the Blender ship over the graybox, with its baked AO on Medium and Low, and `BLOCK_` boxes as walls |
| `tools/dump-layout.mjs` | Writes the ship's layout to `../art/layout.json` for the Blender scripts |
| `tools/build-signs.mjs` | Renders every sign in `../art/layout.json` as a placard into `public/textures/signs/` (`--sheet <file.png>` for a contact sheet) |
| `tools/record-radio.mjs` | Records mission control's radio lines with Fish Audio into `public/audio/radio/` (only new or reworded lines; `--dry`, `--only A1,B2`, `--force`) |
| `src/code.js`, `src/config.js` | The completion code and its prefix; the code's key is registered in the private checker |
| `src/surface.js` | The asteroid's surface for the walk at Stop 4: the ground, the path, the posts, the falling scoop |
| `src/lagrange.js` | The Lagrange sandbox: the restricted three-body problem, integrated live |
| `src/polarimeter.js` | The polarimeter's dial, field of view and brightness bar |
| `src/probecam.js` | The probe camera's pass, on a 2D canvas |
| `src/skygeo.js` | The sky as plain numbers: the stars, aberration and Doppler colour, the throttle readouts, and each stop's targets |
| `src/spectra.js` | IR, visible, mass and NMR spectra and chromatograms as SVG, with the drag and the stretch (from Dragonfly Field Lab's charts) |
| `src/flatviews.js` | Pictures without 3D: the sky ahead at speed, the window stills, the surface and the visor's scale and triangle |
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
