# Triplet: radio script, mission cards and evidence cards

Written out from `data/script.json` with the numbers of seed 0 (the storyboard run).
Do not edit this page. Edit `data/script.json`, then run `python3 tools/render_script.py --write`.
The wording is a draft for the author to rewrite. Where a number changes with each student, this page shows the value for this seed.

## The mission question

> Is this system's organic chemistry the work of life, or of chemistry alone?

## Title screen

- Type your name or student ID. It sets the numbers for your mission, so use the same one every time you play.
- The name stays on this device. It is only turned into the seed.

## Voices

- **Voice A.** The flight director who signs the crew off. Heard at departure and in everything recorded before or soon after launch. A Fish Audio voice, still to be chosen by the author.
- **Voice B.** Mission control on return, 26.7 yr later at seed 0. A different person. A second Fish Audio voice, clearly different from A in age and tone. Still to be chosen by the author.
- **Why no line is live after departure.** After departure a reply takes the length of the leg in years each way, so nothing mission control says on the outward stops can be live. Each line there is either the newest message chasing the ship (Stop 1) or a briefing recorded before launch (Stops 2 to 5).

## Radio lines

Each line is recorded, and its words are shown as a caption.

**A1 · departure · voice A · live**

When: The scene opens, before the throttle.

> Triplet, Mission Control. You are go for departure. One question goes with you. Is that system's organic chemistry the work of life, or of chemistry alone? Bring us a verdict.

**A2 · departure · voice A · live**

When: After the ship-clock answer, as the cruise begins.

> Triplet, Mission Control. This is our last live call. From here a reply takes years each way, so every decision is yours. Check each instrument before you trust it. Good flight.

**A3 · stop1 · voice A · newest message from Earth**

When: The student opens the comms console on arrival.

> Triplet, Mission Control. If you are hearing this, you have arrived, and this message is older than your whole flight felt to you. We cannot advise you in time. Decide, and then tell us what you decided.

**A4 · stop2 · voice A · briefing recorded before launch**

When: Arrival at the gas giant.

> Briefing for the gas giant, recorded before launch. If one of its moons has a plume, fly the probe through it, as Cassini did at Enceladus. There, the plume is strongest when the moon is farthest from its planet. Expect the same here, and work out the orbit before you book the pass.

**A5 · stop3 · voice A · briefing recorded before launch**

When: Arrival in orbit around the cold planet.

> Briefing for the dry lake beds, recorded before launch. You carry two impactors. A flash tells you which elements are in the ground. It cannot tell you which molecules. For those, send the drop probe and heat what it drills, as Curiosity does on Mars.

**A6 · stop4 · voice A · briefing recorded before launch**

When: Arrival at the Trojan asteroid.

> Briefing for the Trojan asteroid, recorded before launch. This is your one walk outside. Collect the grains by hand and bring them back to the lab. Before you read the sample in the polarimeter, read the reference tube, so you know the instrument is honest.

**A7 · stop5 · voice A · briefing recorded before launch**

When: Arrival near the dark companion, before the search.

> Briefing for the dark companion, recorded before launch. It gives off no light, so find it by what it does to the stars behind it. Do not go close. Drop the beacon and read what it sends. Its film is polystyrene, so you know what its spectrum should be.

**B1 · return · voice B · live**

When: Earth grows in the window, just before the twin vials.

> Triplet, this is Mission Control. You will not know my voice. The flight director who signed you off retired years ago. Your clock says 11.6 years. Ours says 26.7. Welcome home.

Recording note: The two numbers depend only on the length of the leg, which has 41 possible values. Because the voice is synthetic, generate the line once for each leg length.

**B2 · debrief · voice B · live**

When: After the verdict, as the completion code appears.

> Triplet, Mission Control. Your verdict and your evidence are in the log. Your completion code is on the screen. Thank you for bringing the samples home.

## Console lines added by the play addendum

These are text on a screen or visor, not recorded.

| Beat | Where | Text |
| --- | --- | --- |
| departure | Top of the evidence board | MISSION QUESTION: Is this system's organic chemistry the work of life, or of chemistry alone? |
| departure | Navigation console, as the cruise begins | A reply from Earth now takes 12.0 yr each way. The crew decides alone. |
| stop1 | Comms console, on arrival | Messages from Earth are waiting. The newest was sent 1.3 yr after launch and is already 12.0 yr old. Anything Earth has said since is still on its way. |
| stop1 | IR spectrograph, when aimed at bare rock | Bare rock. The spectrum is flat, with no bands. Aim at a pale basin. |
| stop2 | Probe console, after a pass at the wrong time | The probe crossed a thin plume. Peaks under 10% of the tallest are lost in the noise. Read these spectra, or wait one orbit (34.5 h) for a clean pass. Waiting costs 1 unit of reserve. |
| stop3 | Gun console, after a miss | A faint flash, with no readable lines. The impactor missed the basin. |
| stop4 | Visor, on stepping out | Surface gravity here is 0.0140 m/s², about 0.0014 of Earth's (no unit). Your thrusters are holding you down. With them off, a step at 1.0 m/s would lift you 36 m and take 143 s to bring you back. |
| stop4 | Visor, before the drop test | You are about to let go of the scoop from 1.5 m. Will it take longer or shorter to land than on Earth? |
| stop4 | Visor, when the scoop lands | 14.6 s. On Earth the same drop takes 0.55 s. |
| stop4 | Visor, looking up | The gas giant is only a bright point, because it is as far from you as the star is. That is what an equilateral triangle means. |
| stop4 | Visor, after both bodies are marked | Angle between the star and the gas giant: 60.0°. You are standing on the third corner of the triangle. |
| stop4 | Polarimeter, after the reference tube | Reference tube, D-glucose at 0.100 g/mL in a 1.00 dm tube: +5.26°. The instrument works. Now load the asteroid sample. |
| stop5 | Beacon console, before the replay | The beacon's strobe flashes green, at 550 nm, every 5.00 ms on its own clock. The last 2,660 km took the beacon 64 ms, so its signals reached you in one burst. This replay is 100 times slower. |
| stop5 | Beacon console, after a wrong first distance | That reading is gone: the beacon has fallen on. Use the middle reading instead, with bands at 2421, 2280 and 1281 cm⁻¹. |

## Mission cards

### Webb reads a planet's air (stop1)

In 2022 the James Webb Space Telescope found carbon dioxide in the air of WASP-39 b, a hot gas giant about 700 light-years from Earth. It was the first clear evidence of carbon dioxide on a planet outside the solar system. Webb read it the way you read the frost: a compound takes out infrared light at its own wavelengths, here between 4.1 and 4.6 μm (about 2,440 to 2,170 cm⁻¹). Webb has also found carbon dioxide on the icy surface of Jupiter's moon Europa. Your reading needed one more step: taking your own speed out first.

- https://science.nasa.gov/missions/webb/nasas-webb-detects-carbon-dioxide-in-exoplanet-atmosphere
- https://science.nasa.gov/missions/webb/nasas-webb-finds-carbon-source-on-surface-of-jupiters-moon-europa

### Cassini flies through a plume (stop2)

In 2008 the Cassini spacecraft flew through the plume of Saturn's moon Enceladus at about 18 km/s. Ice grains only minutes old struck its Cosmic Dust Analyzer, which read each grain with a mass spectrometer, as your probe did. A 2025 study of those grains found esters and ethers, beside the aromatic, nitrogen-bearing and oxygen-bearing compounds seen before. The plume is about three times brighter when Enceladus is farthest from Saturn, which is why you timed your pass.

- https://www.jpl.nasa.gov/news/nasa-cassini-study-finds-organics-fresh-from-ocean-of-enceladus/
- https://www.jpl.nasa.gov/news/nasas-cassini-sees-forces-controlling-enceladus-jets/

### Impacts as experiments (stop3)

In 2005 NASA's Deep Impact sent an impactor into comet Tempel 1 at about 10 km/s while its spectrometers watched. In 2009 LCROSS struck the Moon to look for water. On Mars, the ChemCam laser on the Curiosity rover fires at rocks up to about 7 m away and reads the elements in the spark. Your gun works most like ChemCam: its flash is hot enough to break molecules into atoms, so it reports elements only.

- https://www.jpl.nasa.gov/missions/deep-impact
- https://science.nasa.gov/mission/lcross/
- https://www.jpl.nasa.gov/news/laser-instrument-on-nasa-mars-rover-tops-100000-zaps/

### Curiosity finds long carbon chains (stop3)

NASA's Curiosity rover drilled the Cumberland mudstone in Gale Crater, an ancient lake bed on Mars, and heated the powder in its onboard lab. In March 2025 the team reported decane, undecane and dodecane, the largest organic molecules found on Mars so far. They are thought to be fragments of three fatty acids, undecanoic, dodecanoic and tridecanoic acid: the same three you found. The team could not tell whether life or chemistry without life had made them.

- https://www.jpl.nasa.gov/news/nasas-curiosity-rover-detects-largest-organic-molecules-found-on-mars/

### Sugars from an asteroid (stop4)

NASA's OSIRIS-REx mission delivered samples of the asteroid Bennu to Earth. In December 2025 the team reported the sugars ribose and glucose in them, the first time glucose had been found in a sample from space. NASA was careful to say that the sugars are not evidence of life. What they show is that building blocks of biological molecules were widespread in the solar system. Amino acids in the Bennu samples came in both mirror-image forms, in nearly equal amounts. The 0.00° you measured is this game's invention: the Bennu report does not say which hand its sugars have.

- https://www.nasa.gov/missions/osiris-rex/sugars-gum-stardust-found-in-nasas-asteroid-bennu-samples/
- https://www.nasa.gov/news-release/nasas-asteroid-bennu-sample-reveals-mix-of-lifes-ingredients/

### Lucy among the Trojans (stop4)

NASA's Lucy spacecraft, launched on October 16, 2021, is on its way to Jupiter's Trojan asteroids, which share Jupiter's orbit around its L4 and L5 points. In October 2026 Lucy reached the region of the L4 swarm, the one that travels ahead of Jupiter, as your asteroid travels ahead of the gas giant. Its first Trojan flyby, of the asteroid Eurybates, is planned for August 11, 2027. Seeing Trojans up close should help show how the planets formed about 4.5 billion years ago.

Update this card after 2027-08-11.

- https://science.nasa.gov/blogs/lucy/2026/10/28/nasas-lucy-reaches-trojan-asteroid-region-5-years-after-launch/
- https://science.nasa.gov/resource/what-is-a-lagrange-point

### A real dark companion (stop5)

Gaia BH1 is a Sun-like star about 1,560 light-years away that circles something dark with 9.62 times the Sun's mass. The dark object shows no light of its own. It was found from the star's motion, in data from the European Space Agency's Gaia mission (El-Badry and co-workers, 2023). Your dark companion is modelled on it, rounded to 10 solar masses.

Credit: European Space Agency (Gaia). This one is not a NASA result.

- https://ar5iv.labs.arxiv.org/html/2209.06833
- https://science.nasa.gov/universe/what-happens-when-something-gets-too-close-to-a-black-hole

## Evidence cards

### Card 1: A ketone frost

- **Front shows:** The corrected IR spectrum, with the C=O band at 1715 cm⁻¹.
- **Front text:** Propan-2-one (acetone) frost in the planet's cold basins.
- **What it says about the question:** Small carbonyl compounds form without life. This card decides nothing.
- **Back:**
  - The band read 1735 cm⁻¹, an ester's value, until your own closing speed of 0.0116 c was taken out of it.
  - A three-carbon ketone needs no living thing to make it, so the card tells you carbon chemistry is going on here and nothing more.

### Card 2: Organics in ocean grains

- **Front shows:** Three small mass spectra: methyl butanoate, propylbenzene and butan-1-amine.
- **Front text:** An ester, an alkylbenzene and an amine in ice grains from the moon's ocean.
- **What it says about the question:** A varied organic chemistry in liquid water. Promising, and not proof.
- **Back:**
  - Three families in one plume: oxygen in the ester, a benzene ring, nitrogen in the amine.
  - Each family can form without life. What the card adds is the place: liquid water with all of this dissolved in it.

### Card 3: Three fatty acids

- **Front shows:** The three GC peaks of similar size, labelled C₁₁, C₁₂ and C₁₃.
- **Front text:** Undecanoic, dodecanoic and tridecanoic acid in similar amounts, read from the alkanes they gave in the oven.
- **What it says about the question:** Life on Earth builds fatty acids two carbons at a time, so chains with an even number of carbons dominate. Here odd and even chains are equally common. That points to chemistry alone.
- **Back:**
  - Why the acids were still there: in lake water at pH 8.0 an acid with pKₐ 4.8 is almost all carboxylate, about 1,600 ions for each acid molecule (no unit), and the carboxylate paired with the calcium your impactor found, so the salt stayed in the mud.
  - A caution: chains this long are near the upper end of what chemistry without life is known to make. This card leans toward chemistry alone. It does not prove it.
  - In your textbook: why common fatty acids have an even number of carbons, McMurry sections 27.1 and 29.4.

### Card 4: Glucose that reads 0.00° (the strongest card)

- **Front shows:** The polarimeter at 0.00°, beside the reference tube at +5.26°.
- **Front text:** Glucose in the asteroid grains, with D-glucose and L-glucose in equal amounts.
- **What it says about the question:** Both mirror images in equal amounts. Life on Earth uses one hand. This is the strongest card.
- **Back:**
  - How a sugar like this is built without life: small aldehydes join carbon to carbon by aldol reactions. Nothing in that step is handed, so it makes both mirror images in equal amounts.
  - Life on Earth uses D-sugars and L-amino acids, so a one-handed sample would have been the surprise.
  - Animation: The author's computed aldol step, from the separate Sugars from an Asteroid calculations. The file is not in this repository yet. Until it arrives, show a still scheme of two small aldehydes joining.
  - Question: What type of reaction joins the two aldehydes? Choices: Aldol reaction; Claisen condensation; Fischer esterification; Diels–Alder reaction. Answer: Aldol reaction. Light question. It is logged, costs no reserve and never blocks.

### Card 5: The method card

- **Front shows:** Two small spectra with arrows: the Stop 1 band sliding down to 1715 cm⁻¹, and the Stop 5 bands stretching back up to 3026, 2850 and 1601 cm⁻¹.
- **Front text:** No chemistry evidence. Every spectrum on this board had to be corrected before it could be trusted.
- **What it says about the question:** It answers a different question: can the other four cards be believed? Yes, because each correction was measured, not assumed.
- **Back:**
  - Stop 1: your own speed pushed every band up by a factor of 1.0117 (no unit). You measured it from the star's sodium lines.
  - Stop 5: gravity and the beacon's fall pulled every band down, to 0.900 and then 0.684 of its rest value (no unit). You measured it from a polystyrene film.
  - The same check worked both times: one factor for every band, taken from a line whose rest position is known.

## The verdict

Stand at the board. Which statement do the five cards support?

1. The samples show life.
2. The samples show a rich chemistry with no sign of life. (expected)
3. The samples cannot decide it either way.

| Chosen | Response |
| --- | --- |
| 1 | Not on this evidence. NASA said the same of the sugars in the Bennu samples: they are not evidence of life. Your glucose has both mirror images in equal amounts, and your fatty acids show no preference for even chains. |
| 2 | That is what the board supports. |
| 3 | A careful answer, and no single card is proof. But two of the cards point the same way. |

Then: Pick the two cards that say the most about the question.

- If cards 3 and 4 are picked: Cards 3 and 4. Fatty acids with no even-chain preference, and glucose in both mirror-image forms: each is what chemistry without life makes.
- Otherwise: The strongest two are cards 3 and 4. Card 1 decides nothing, card 2 is promising and not proof, and card 5 is about the method.
- The verdict and the two cards are written to the mission log. Neither one gates the completion code.

## Rating in the mission log

- **Clean:** 6 units of reserve left.
- **Recovered:** 1 to 5 units of reserve left.
- **Rough:** 0 units of reserve left.
- Recommended: every rating earns the same completion code, worth 8 points. The author decides.
