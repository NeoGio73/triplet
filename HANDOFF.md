# Triplet: A Three-Body Solution — build handoff

Written 2026-11-28 for whoever builds the game. Read this file first, then `data/` and `docs/data-check-log.md`.

## 1. What this is

A browser game for CHM 2211 (Organic Chemistry 2, McMurry / OpenStax 10th edition) at Daytona State College. The student is the mission chemist on a crewed ship sent to another star system and does all the science from the ship's lab, with probes. Each stop gives raw instrument data to interpret. Each chemistry answer is paired with one calculation from another field, and the pair unlocks the next burn. Two clocks, ship time and Earth time, stay on the lab wall for the whole game.

- **Release:** the whole five-stop game at once, Spring 2027. There is no separate two-stop release.
- **Length:** about 49 min. Progress is saved, so it can be played in more than one sitting.
- **Delivery:** one web page on GitHub Pages, linked from the course site (D2L, which students call Falcon Online). It may run inside an iframe.
- **Credit:** a completion code at the end, worth 8 extra-credit points.
- **Paper:** a tool paper with no student data is planned, so accuracy and a clean check log matter.

## 2. Code to start from

Do not start from scratch. Three of the author's repositories already hold most of the machinery.

| Need | Take it from | Notes |
| --- | --- | --- |
| Game shell: renderer, quality tiers, title-screen benchmark, tier buttons, in-play safety net, walking controls, terminals, saving and checkpoints, completion code, radio voice lines, automated playthrough test | `NeoGio73/CHM1025`, folder `daughter/` (`game/src/engine.js`, `main.js`, `code.js`, `voice.js`, `test/playthrough.js`) | three.js r187, `WebGPURenderer` with automatic WebGL 2 fallback. Keep the URL options `?tier=`, `?webgl`, `?fresh` and the storage fallback for the D2L iframe. |
| Clock model, the two on-screen clocks, the formula panel with live numbers, the beat timeline with captions, browser-made sound | `NeoGio73/millers-planet-lab` (`src/physics.js`, `src/panel.js`, `src/director.js`, `src/audio.js`) | Add the speed-based rate and the falling-beacon formulas in section 7. |
| Spectrum drawing from number tables, multiple choice with a reason shown for each wrong answer | `NeoGio73/dragonfly-field-lab` (`index.html`, the `SITES` tables) | Table shapes there: `ir: [wavenumber, depth, width]`, `ms: [m/z, percent]`, `h1: [shift, nH, neighbours, J]`. |

**Do not carry over** anything from the film in Miller's Planet Lab: the names, the Ranger and Endurance models, the Gargantua and Miller's planet art. This game has its own ship, probes and worlds.

## 3. Decisions already made

All made 2026-11-28. Do not reopen them without the author.

- **Title:** Triplet: A Three-Body Solution.
- **Setting:** an invented system, with a card on the real mission at each stop. No film or book material.
- **The ship is the hub.** The student works in a lab with windows onto space and onto the world at each stop.
- **Looks:** full quality by default, stepping down by itself on weaker devices (section 4). Nothing is designed down to the weakest laptop.
- **Walking:** free walking with Daughter's controls.
- **Voice:** mission control speaks in recorded radio lines, as in Daughter, with captions always shown.
- **Mass spectra simply appear.** There is no tuning step.
- **Wavelengths are vacuum values**, because the instruments are in space. The visible spectrograph's reference card says so in one line and gives the air values for sodium (589.00 and 589.59 nm) that students may remember from a flame test.
- **Stop 1 reads a cold surface:** starlight reflected off a frost of the organic compound itself at about 150 K, with no water ice.
- **NASA links at every beat** (section 8).
- **Chapter depth:** Chapters 20 and 25 are taught in depth, and Chapters 21 and 24 are covered. Chapters 22, 23 and 26 get an overview only, so the game shows that chemistry and asks only light questions on it.
- **Points:** 8.
- **Units:** every number shown to a student carries its unit. A pure ratio is labelled "(no unit)".

## 4. Quality tiers

Keep Daughter's system unchanged: start on High with WebGPU or Medium with WebGL 2, time the frames on the title screen, move up or down a tier before Start unlocks, cap WebGL 2 at Medium, show backend, tier and frame rate, offer Auto / Ultra / High / Medium / Low buttons on the title and pause screens, and during play lower the render scale in steps and then drop a tier when the frame rate falls under 30 frames per second.

| Tier | Ship interior | Space outside the window |
| --- | --- | --- |
| Ultra | Screen-space global illumination and reflections, light shafts through the window, bloom, temporal anti-aliasing | Scattering atmosphere, moving cloud layer, night-side lights, ring shadows, the 0.90 c starfield shader |
| High | Ambient occlusion and reflections at half resolution, light shafts, bloom | The same planets with lower-resolution effects |
| Medium | Ambient occlusion baked in Blender, bloom, FXAA | Rim-glow atmosphere, fewer stars |
| Low | Baked lighting only, 0.6 render scale, no post effects | Lit, textured planets |
| Flat (new) | No 3D: the consoles and tasks with a still picture of each view | Still pictures |

**Flat is new.** Daughter stops with "This device cannot run the game" when a browser has neither WebGPU nor WebGL 2. This game falls back to Flat instead, so every student can finish and earn the code.

**Loading is staged.** The lab loads first, and each stop's world loads while the student works on the one before.

**Art.** Planets and the lab are made in Blender and baked to image textures, because Blender's procedural materials do not export. The author supplies the Blender work separately. Build with graybox rooms and plain spheres first, as Daughter does. Third-party assets go in only when their license is CC0, because this repository is public and serves files as they are.

## 5. The lab

One room, walkable. It holds:

- **Windows** onto space and the current world.
- **Two wall clocks**, ship and Earth.
- **Navigation console:** trip legs, orbits, the Lagrange sandbox.
- **Visible spectrograph:** atomic lines, with the reference card.
- **IR spectrograph.**
- **GC-MS console**, **NMR console**, **polarimeter.**
- **Gun console** (Stop 3).
- **Radio:** mission control lines, voiced and captioned. The script is not written yet. Use placeholder captions and keep every line in one file.
- **Mission cards:** shown as the reward at each stop, each with its links.

## 6. Beats

Times are targets. Accepted ranges are for the student's typed answers.

### Departure (2 min)

- **Scene.** The lab, lights low. Earth and the Moon shrink in the window. Mission control sends its last live message.
- **Console.** Navigation shows the leg, 12.0 light-years at 0.90 c, and Earth's clock for the trip, 13.3 yr.
- **Task.** Enter the ship-clock time for the trip.
- **Answer.** Clock rate = √(1 − 0.90²) = 0.436 (no unit). Ship time = 13.33 yr × 0.4359 = 5.81 yr. Accept 5.7 to 5.9 yr.
- **Feedback.** For 13.3 yr: "That is Earth's clock." For 30.5 to 30.6 yr: "You divided. A moving clock runs slow, so the ship shows less time than Earth." Anything else: show the formula with the numbers filled in.
- **Reward.** The cruise plays as a time-lapse. The stars crowd toward the bow and turn blue, and the wall clocks spin to 5.81 yr and 13.3 yr.
- **Story beat.** A reply from Earth now takes 12.0 yr each way, so the crew is on its own.

### Stop 1: approach (8 min) — Chapters 12, 19, 20, 21

A spectrum is wrong until the ship's own speed is taken out of it, and the student measures that speed from the star's light.

- **Scene.** The target star grows, then the rocky planet shows as a crescent. The ship is still closing fast, and navigation has not posted the speed yet.
- **Console.** The planet is cold. Its dry lake basins hold a pale frost of organic compounds at about 150 K, with no water ice. The IR spectrograph records starlight reflected off that frost. The spectrum on screen is raw and runs from 4000 to 600 cm⁻¹.
- **First look.** The strongest band sits at 1735 cm⁻¹. Asked for the functional group, most students will say ester. Answering "ester" from the raw spectrum gets: "That is what the raw band says. Check the star's sodium lines before you trust it."
- **The catch.** The visible spectrograph shows the star's spectrum. Sodium's two lines sit at 582.36 and 582.95 nm. At rest they belong at 589.16 and 589.76 nm.
- **Measurement.** Rest ÷ observed: 589.16 nm ÷ 582.36 nm = 1.0117 (no unit). That one factor applies to every line and band. Accept 1.0115 to 1.0118.
- **Speed.** The factor f gives the closing speed: 0.0116 c (3,480 km/s) by v/c = (f² − 1)/(f² + 1), or 0.0117 c (3,500 km/s) by the short form v/c = f − 1. Accept 0.0115 to 0.0118 c. Navigation then confirms 0.0116 c.
- **Correction.** The student applies the factor and the whole IR spectrum slides down: 1735 cm⁻¹ ÷ 1.0117 = 1715 cm⁻¹.
- **Second look.** The band is now at 1715 cm⁻¹. The student picks the compound from four.

| Choice | Result | Reason shown |
| --- | --- | --- |
| Propan-2-one (acetone) | Correct | C=O at 1715 cm⁻¹ is the ketone value, and nothing else in the spectrum asks for another group. |
| Methyl ethanoate | Wrong | An ester C=O sits near 1735 cm⁻¹. That was the raw reading, before the correction. |
| Propanal | Wrong | An aldehyde C=O sits near 1730 cm⁻¹ and brings two C–H bands near 2720 and 2820 cm⁻¹. Neither is here. |
| Propanoic acid | Wrong | An acid shows a very broad O–H band from 2500 to 3100 cm⁻¹. It is missing. |

- **Reward.** The orbit insertion burn, the JWST card, then the transfer to the gas giant.

The acid and the aldehyde are there on purpose: ruling them out makes the student read the whole spectrum, not only the carbonyl position.

### Stop 2: plume moon (8 min) — Chapters 12, 15, 21, 24

- **Scene.** The gas giant fills the window. A small moon crosses it, with its plume lit from behind.
- **Timing (physics).** The plume is strongest once per orbit, when the moon is farthest from the giant, as at Enceladus. The student needs the orbital period to book the next pass.
- **Answer.** Kepler's third law with a = 250,000 km and M = 6.0 × 10²⁶ kg gives T = 124,100 s = 34.5 h. Accept 34 to 35 h.
- **The pass.** The probe crosses the plume and catches ice grains. The mass spectrometer analyses three of them, and each spectrum appears on the console.
- **Reading each spectrum.** Three prompts come first: find the molecular ion, say whether its mass is odd or even, and name the tallest peak. Then the student picks from four compounds of the same mass.

| Grain | Answer | Peaks that decide it (percent of the tallest peak) | The three wrong choices |
| --- | --- | --- | --- |
| A | Methyl butanoate, C₅H₁₀O₂, mass 102 | 74 (77%) from the McLafferty rearrangement; 71 (55%) from loss of OCH₃; 59 (26%). The tallest peak is 43 and M⁺ is only 1.7% | Ethyl propanoate (tallest 29, then 57); pentanoic acid (tallest 60); propyl ethanoate (tallest 43 with 61 and 73, but 74 is only 0.5% and 71 is absent) |
| B | Propylbenzene, C₉H₁₂, mass 120 | 91 (100%) from loss of C₂H₅, leaving C₇H₇⁺; M⁺ 26%; 92 (11%) | Isopropylbenzene, 1,3,5-trimethylbenzene and 1-ethyl-4-methylbenzene all lose CH₃ instead, so their tallest peak is 105 |
| C | Butan-1-amine, C₄H₁₁N, mass 73 | Odd M⁺ (7%), so one nitrogen; 30 (100%), which is CH₂=NH₂⁺ | N-Ethylethanamine (tallest 58, with 30 at 86%); 2-methylpropan-2-amine (tallest 58); butan-2-amine (tallest 44) |

- **Feedback.** Each wrong choice shows the peak that rules it out, as Dragonfly Field Lab does. All twelve spectra are in `data/mass_spectra.json`.
- **Reward.** The Cassini card, then the burn back to the rocky planet.

**Build milestone.** Departure plus Stops 1 and 2, about 18 min of play, is the first thing to get working end to end. It is for testing only.

### Stop 3: the dry lake bed (9 min) — Chapters 12 and 20

- **Scene.** The ship is in orbit around the cold planet from Stop 1. The basins that held the frost are dry lake beds.
- **The gun.** The student fires an impactor at a pale basin. The flash comes back as bright lines on the visible spectrograph: 422.79 nm, 589.16 and 589.76 nm, 766.70 and 770.11 nm.
- **Reading the lines.** With the reference card the student matches them to calcium, sodium and potassium. No Doppler correction is needed this time: at an orbital speed of 3.4 km/s the sodium line moves by only 0.007 nm. The console says so.
- **Calculation (physics).** The glow under the lines peaks at 725 nm. Wien's law: 2.898 × 10⁶ nm·K ÷ 725 nm = 4,000 K. Accept 3,900 to 4,100 K.
- **What that means (shown).** At 4,000 K molecules are torn into atoms, so the gun reports elements only. Sodium, potassium and calcium mean salts left behind when water dried up. To find compounds, a probe has to go down.
- **The drop probe.** It lands on the basin, drills the mudstone and heats the powder in its oven. The GC-MS separates three compounds, and each mass spectrum appears.

| Compound | Molecular ion | Other peaks (percent of the tallest) | Answer |
| --- | --- | --- | --- |
| 1 | 142 (7%) | 57 (100%), 43 (80%), 71 (44%), 85 (29%) | Decane, C₁₀H₂₂ |
| 2 | 156 (4%) | 57 (100%), 43 (90%), 71 (47%), 85 (27%) | Undecane, C₁₁H₂₄ |
| 3 | 170 (5%) | 57 (100%), 43 (68%), 71 (54%), 85 (33%) | Dodecane, C₁₂H₂₆ |

- **Task 1.** Name each compound. A straight-chain alkane CₙH₂ₙ₊₂ has a mass of 14n + 2, so 142, 156 and 170 give n = 10, 11 and 12. The run of peaks 14 apart (43, 57, 71, 85) is the mark of an alkane chain.
- **Task 2.** Alkanes this size would have evaporated from the lake bed long ago, so something that does not evaporate held the carbon. The student picks what each alkane was before the oven: the carboxylic acid with one more carbon, which loses CO₂ when heated. Decane came from undecanoic acid, undecane from dodecanoic acid, dodecane from tridecanoic acid. Choosing the acid with the same number of carbons gets: "Count again. The CO₂ that left took one carbon with it."
- **Task 3.** Why the acids stayed. In lake water at pH 8.0, an acid with pKₐ 4.8 is almost all carboxylate: [A⁻]/[HA] = 10^(8.0 − 4.8) = 1,600 (no unit). Accept 1,500 to 1,700. The carboxylate pairs with the calcium the gun found, and that salt stays in the mud. This task is the first to cut if the stop runs long, so keep it removable.
- **Reward.** The Curiosity card, then the burn for the gas giant's Trojan point.

### Stop 4: the Trojan asteroid (10 min) — Chapters 13 and 25 in depth; 23 and 26 as an overview

- **Scene.** A dark asteroid shares the gas giant's orbit, 60° ahead of it. The star, the giant and the asteroid sit at the corners of an equilateral triangle.
- **The three-body problem.** Three bodies pulling on one another have no general solution, but Lagrange found special ones. This corner, L4, is one of them. A small live sandbox lets the student nudge the asteroid: near L4 it circles back, and elsewhere its path turns chaotic.
- **Calculation.** L4 holds only if the star is more than 24.96 times as heavy as the planet. 1.99 × 10³⁰ kg ÷ 6.0 × 10²⁶ kg = 3,300 (no unit). Accept 3,200 to 3,400. The corner is stable.
- **Sample return.** A probe brings back dark grains. The lab makes a water extract and the GC-MS sorts it. One fraction goes to the NMR and the polarimeter.
- **NMR.** In D₂O the ¹H spectrum shows two doublets standing apart from the crowd at 3.2 to 3.9 ppm: 5.22 ppm with J = 3.7 Hz, and 4.63 ppm with J = 7.9 Hz. Their areas are 0.36 and 0.64.
- **Task 1.** What are the two doublets? The H on C1 of the α and β anomers of a pyranose. Only the anomeric H sits this far downfield, because its carbon is bonded to two oxygens.
- **Task 2.** Which is which? The console gives one rule: a splitting near 8 Hz means the two neighbouring H atoms are both axial. So 4.63 ppm is the β anomer, with the OH on C1 equatorial, and 5.22 ppm is the α anomer.
- **Task 3.** Which sugar? An α to β ratio of 36 to 64 is the equilibrium mixture of glucose. The student confirms it from the textbook rotations: (52.6° − 18.7°) ÷ (112.2° − 18.7°) = 0.36 (no unit), or 36% α. Accept 36 to 37%.
- **Polarimeter.** A 0.100 g/mL solution in a 1.00 dm tube should read +5.26° if this were D-glucose at equilibrium. It reads 0.00°.
- **Task 4.** What does 0.00° mean? Equal amounts of D- and L-glucose. NMR cannot tell mirror images apart, and the polarimeter can.
- **Overview beats (shown, with one light question).** How such a sugar is built: small aldehydes joined carbon to carbon by aldol reactions, which make both mirror images in equal amounts. The question asks only for the reaction type. A closing line notes that life on Earth uses D-sugars and L-amino acids, so a one-handed sample would have been the surprise.
- **Reward.** The Bennu and Lucy cards, then the burn for the dark companion.

The 0.00° reading is invented. NASA's release on the Bennu sugars does not say whether they are one-handed. The mission card must not claim that it does.

### Stop 5: the dark companion (8 min) — Chapter 12

The shift here runs the opposite way from Stop 1, toward lower wavenumber.

- **Scene.** No disk and no glow, only a patch of sky where the background stars are bent into arcs. The ship keeps a wide orbit. Nothing can hover close in, so the crew drops a beacon.
- **The beacon.** It falls freely and keeps sending the IR spectrum of a polystyrene film, the film used to calibrate IR instruments. At rest its marker bands sit at 3027, 2851 and 1601 cm⁻¹.
- **First reading.** The spectrum arrives with bands at 2724, 2566 and 1441 cm⁻¹. Asked what the film is now, a student may see 2724 cm⁻¹ and think of an aldehyde C–H. The check is the spacing: 2724 cm⁻¹ ÷ 1441 cm⁻¹ = 1.890 (no unit), the same as 3027 cm⁻¹ ÷ 1601 cm⁻¹. It is still polystyrene, with every band multiplied by one factor.
- **Calculation 1.** The factor is 1441 cm⁻¹ ÷ 1601 cm⁻¹ = 0.900 (no unit). For a falling beacon, received ÷ sent = 1 − √(rₛ/r). So √(rₛ/r) = 0.100 and r = 100 rₛ. With rₛ = 29.5 km for 10 solar masses, the beacon is 2,950 km out and falling at 0.100 c. Accept 95 to 105 rₛ.
- **Last reading.** The 1601 cm⁻¹ band arrives at 1095 cm⁻¹.
- **Calculation 2.** 1095 cm⁻¹ ÷ 1601 cm⁻¹ = 0.684 (no unit), so √(rₛ/r) = 0.316 and r = 10.0 rₛ = 295 km. The beacon's clock there runs at 1 − rₛ/r = 0.900 (no unit) of the ship's rate. Accept 9.5 to 10.5 rₛ.
- **Why the signal ends (shown).** The last 2,660 km took 64 ms on the beacon's clock, so the readings arrive in one burst. At 295 km the stretch along the beacon passes 10,000 g per metre.
- **Reward.** The black hole card, which credits the European Space Agency's Gaia for the real system, then the burn for home.

### Return and debrief (4 min) — Chapter 22 as an overview

- **The trip home.** A time-lapse: 12.0 light-years at 0.90 c again.
- **Twin vials (shown).** Before launch the crew sealed two vials of one enantiomer of a ketone whose stereocentre sits next to the C=O. One stayed on Earth. The console shows why it slowly racemizes: the enol form is flat at that carbon, and the ketone re-forms from either face. The student is not asked for the mechanism. The named compound is not chosen yet. Use (R)-3-methylpentan-2-one as a placeholder.
- **Calculation.** The enantiomeric excess halves every 4.00 yr. The Earth vial aged 26.67 yr (6.67 half-lives) and holds 0.98%. The ship's vial aged 11.62 yr (2.91 half-lives) and holds 13.3%. Accept 0.9 to 1.1% and 13 to 14%.
- **The point (shown).** The two vials are the two clocks. Molecules keep the time of the path they travelled.
- **Mission log.** Ship clock 11.6 yr, Earth clock 26.7 yr, the answers given at all five stops, and the full list of links.
- **Completion code.** The same code system as Daughter (`code.js`), worth 8 points.

## 7. Physics to add to the clock model

| Case | Formula | Check value |
| --- | --- | --- |
| Ship at speed v | dτ/dt = √(1 − v²/c²) | 0.436 (no unit) at 0.90 c |
| Doppler factor, approaching at v | f = √((1 + v/c)/(1 − v/c)) | 1.0117 (no unit) at 0.0116 c |
| Beacon falling from rest far away, at distance r | dτ/dt = 1 − rₛ/r | 0.900 (no unit) at 10 rₛ |
| Light from that beacon | received ÷ sent = 1 − √(rₛ/r) | 0.900 at 100 rₛ; 0.684 at 10 rₛ |
| Schwarzschild radius | rₛ = 2GM/c² | 29.5 km for 10 solar masses |

Run `python3 tools/verify_numbers.py` after any change to a number. It recomputes every figure in this file and fails if one is off.

## 8. Links

All links are in `data/nasa_links.json`. Each opens in a new browser tab so the game keeps its place inside the course site. Put one "Read more at NASA" button on each console and mission card, and the full list in the debrief. The links are optional and no answer depends on them. The automated test checks that each one still opens. Gaia BH1 is a European Space Agency result, so that card credits ESA.

## 9. Data files

| File | Holds |
| --- | --- |
| `data/mass_spectra.json` | Fifteen mass spectra as `[m/z, percent]` tables: twelve for Stop 2, three for Stop 3 |
| `data/atomic_lines.json` | Sodium, potassium and calcium lines in vacuum, and the shifted sodium lines for Stop 1 |
| `data/ir_and_nmr.json` | IR bands for Stops 1 and 5, glucose NMR signals and rotations, each with its check status |
| `data/nasa_links.json` | Every outside link, by beat |
| `data/constants.json` | Physical constants and the invented game values |
| `docs/data-check-log.md` | What was checked against which database, and what is still unchecked |

**Rule:** a spectrum value goes into the game only if it has a row in the check log. Keep values in these files, not in code, because the physics reader may change some.

**Still draft:** the IR band tables for the four Stop 1 candidates hold only the bands the puzzle relies on, from textbook group values. Full tables follow the SDBS check. The glucose NMR values are from the literature and also await the SDBS check.

## 10. Build order

1. Shell from Daughter boots with the tiers, a graybox lab, the two clocks from Miller's Planet Lab, and saving.
2. Departure and Stop 1.
3. Stop 2. This is the testing milestone, about 18 min of play.
4. Stops 3, 4 and 5.
5. Return, debrief and the completion code.
6. Flat mode.
7. The automated playthrough test covering all beats, plus the link check.
8. Art pass with the baked Blender assets, and the recorded radio lines.

## 11. Open points

None of these blocks the build. Build with the current values.

- **Physics reader:** whether starlight reflected off a 150 K frost is a plausible reading, and whether a frost that sublimes quickly at 150 K in a vacuum can last under the planet's air (Stop 1).
- **Physics reader:** how far the dark companion sits from the star. It must leave the planets and the L4 point undisturbed.
- **Physics reader:** whether a 4,000 K flash showing sodium, potassium and calcium lines is a fair picture of a high-speed impact (Stop 3).
- **Physics reader:** the two falling-beacon formulas (Stop 5).
- **Author:** the Stop 4 polarimeter reading (0.00° recommended), the twin-vial compound, whether to keep Stop 3 Task 3, and whether 49 min is the right length.
- **Not written yet:** the radio script, the mission card texts, and the full IR tables.
