# Data check log

Every spectrum value, every real-mission fact on a card and every computed number in the game has a row here. All checks were made on 2026-11-28 unless a row says otherwise. A value marked **Not checked** is a placeholder and must be checked before release.

`python3 tools/verify_numbers.py` recomputes every computed number below and must end with "All checks passed."

## Mass spectra (NIST Chemistry WebBook)

Heights are percent of the tallest peak. The reduced tables are in `data/mass_spectra.json`.

| Compound | Used at | What the game relies on | NIST MS no. | Status |
| --- | --- | --- | --- | --- |
| Methyl butanoate | Stop 2, grain A (answer) | 43 (100%), 74 (76.7%), 71 (55.1%), 59 (26.1%), 87 (19.3%), M⁺ 102 (1.7%) | 118791 | Checked. An earlier draft had 74 as the tallest peak; it is 43 |
| Ethyl propanoate | Stop 2, grain A | 29 (100%), 57 (59.7%), M⁺ 102 (11.7%), 74 (9.5%) | 107280 | Checked. An earlier draft had 57 as the tallest peak; it is 29 |
| Pentanoic acid | Stop 2, grain A | 60 (100%), 73 (35.6%) | 291398 | Checked |
| Propyl ethanoate | Stop 2, grain A | 43 (100%), 61 (26.8%), 73 (13.8%), 74 (0.5%), no 71 | 230707 | Checked |
| Propylbenzene | Stop 2, grain B (answer) | 91 (100%), M⁺ 120 (25.9%), 92 (10.8%) | 228007 | Checked |
| Isopropylbenzene | Stop 2, grain B | Tallest peak 105 | 114201 | Checked |
| 1,3,5-Trimethylbenzene | Stop 2, grain B | Tallest peak 105 | 228343 | Checked |
| 1-Ethyl-4-methylbenzene | Stop 2, grain B | Tallest peak 105 | 228744 | Checked |
| Butan-1-amine | Stop 2, grain C (answer) | 30 (100%), M⁺ 73 (7.3%) | 228817 | Checked |
| N-Ethylethanamine | Stop 2, grain C | 58 (100%), 30 (85.9%) | 238501 | Checked |
| 2-Methylpropan-2-amine | Stop 2, grain C | Tallest peak 58 | 34886 | Checked |
| Butan-2-amine | Stop 2, grain C | Tallest peak 44 | 228231 | Checked |
| Decane | Stop 3 | 57 (100%), 43 (80.3%), 71 (44.4%), 85 (29.4%), M⁺ 142 (7.4%) | 114147 | Checked |
| Undecane | Stop 3 | 57 (100%), 43 (89.8%), 71 (46.6%), 85 (27.4%), M⁺ 156 (3.9%) | 227975 | Checked |
| Dodecane | Stop 3 | 57 (100%), 43 (68.4%), 71 (53.7%), 85 (32.9%), M⁺ 170 (5.3%) | 291499 | Checked |

## Atomic lines (NIST Atomic Spectra Database)

The game uses vacuum wavelengths.

| Element | Used at | Vacuum wavelength | Air wavelength | Status |
| --- | --- | --- | --- | --- |
| Sodium | Stops 1 and 3 | 589.158 nm and 589.756 nm | 588.995 nm and 589.592 nm | Checked |
| Potassium | Stop 3 | 766.701 nm and 770.108 nm | Not looked up | Checked |
| Calcium | Stop 3 | 422.792 nm | Not looked up | Checked |

## IR

| Item | Used at | What the game relies on | Source | Status |
| --- | --- | --- | --- | --- |
| Acetone, gas | Stop 1 (why the sample is a frost) | C=O strongest at 1729 to 1750 cm⁻¹ across three gas spectra | NIST Chemistry WebBook | Checked |
| Acetone, solution | Stop 1 | C=O near 1720 cm⁻¹ (10% in CCl₄) | NIST Chemistry WebBook | Checked. Re-read 2026-11-30 in NIST's two CCl₄ spectra (Western Regional Research, USDA; Dow Chemical): the band is saturated, centred at 1719 and 1720 cm⁻¹ at half height (1708 to 1731 cm⁻¹) |
| Acetone, solid | Stop 1 | C=O at 1711.4 cm⁻¹ (amorphous, 10 K) and 1698.8 to 1715.2 cm⁻¹ (crystalline, 125 K). The game shows the textbook 1715 cm⁻¹ | Hudson, Gerakines and Ferrante, *Spectrochim. Acta A* 2018, 193, 33–39 (NASA Goddard) | Checked |
| Acetone, liquid film | Stop 1 | C=O position | SDBS | **Not checked** |
| Propanal, methyl ethanoate, propanoic acid | Stop 1 (wrong choices) | Group values: 1730, 1735 and 1710 cm⁻¹; aldehyde C–H near 2720 and 2820 cm⁻¹; acid O–H from 2500 to 3300 cm⁻¹ | McMurry's IR table; the acid O–H from Section 20.8 (row below). NIST Chemistry WebBook IR spectra, read 2026-11-30 | Checked against NIST where it has a spectrum to compare. **Methyl ethanoate:** in CCl₄ (Dow Chemical) the C=O band is saturated and centred at 1747 cm⁻¹ at half height (1734 to 1759 cm⁻¹), 28 cm⁻¹ above acetone's 1719 cm⁻¹ in the same solvent: the ester sits above the ketone, as the puzzle needs (the textbook's gap is 20 cm⁻¹). **Propanal:** NIST has the gas only, where the C=O is shifted up to 1753 cm⁻¹; its two aldehyde C–H bands are at 2719 and 2807 cm⁻¹, inside the textbook's ranges (2700–2760 and 2800–2860). **Propanoic acid:** NIST has the gas only, which is the monomer (C=O at 1774 and 1790 cm⁻¹, a sharp free O–H at 3578 cm⁻¹), so the dimer's 1710 cm⁻¹ and broad 2500–3300 cm⁻¹ rest on OpenStax Section 20.8. Gas-phase C=O bands of all four compounds sit 15 to 40 cm⁻¹ above the condensed phase, so only the condensed-phase spectra test the game's values. **SDBS** (liquid film) is still to check by hand |
| Carboxylic acid O–H band, very broad | Stop 1 (the propanoic acid choice and the acid feedback), the pre-flight briefing | 2500 to 3300 cm⁻¹ | OpenStax *Organic Chemistry*, Section 20.8 (text). Table 12.1, in Section 12.7, gives 2500–3100 cm⁻¹ | Checked 2026-11-29. The game and the briefing both use Section 20.8's range, the one given where carboxylic acids are taught. It was 2500 to 3100 cm⁻¹ in the game until then |
| Polystyrene film | Stop 5 | 3026.44, 2850.20 and 1601.38 cm⁻¹, shown as 3026, 2850 and 1601 | NIST SRM 1921b certificate (issued 15 September 2026), Table 2: certified band centroids, in vacuum, at 23 °C | Checked 2026-11-30. The uncertainties are ± 0.09, 0.12 and 0.11 cm⁻¹ (the band minima in Table 4 are 3025.99, 2849.48 and 1601.29 cm⁻¹). Chosen by the author on 2026-11-30 in place of the IUPAC calibration table's 3027.1, 2850.7 and 1601.4 cm⁻¹ (as reprinted in a CRC handbook), whose first two bands sit 0.7 and 0.5 cm⁻¹ above NIST's; every Stop 5 band was recomputed |

## NMR and optical rotation

| Item | Used at | What the game relies on | Source | Status |
| --- | --- | --- | --- | --- |
| D-Glucose, ¹H NMR in D₂O | Stop 4 | H on C1: 5.22 ppm (α) and 4.63 ppm with J = 7.9 Hz (β). The α splitting is quoted from 3.5 to 3.8 Hz and shown as 3.7 Hz | Damager, Engelsen, Blennow, Møller and Motawia, *Chem. Rev.* 2010, 110, 2049–2080, doi:10.1021/cr900227t (PubMed Central PMC2854524), Table 1 and the maltose table | Re-read 2026-11-30 in that table: α-D-glucopyranose 5.22 ppm, J = 3.5 Hz; β-D-glucopyranose 4.63 ppm, J = 7.9 Hz; other α-glucose units in the same tables 3.6 to 3.8 Hz (maltose: α 5.22 ppm, 3.6 Hz; β 4.64 ppm, 8.0 Hz). Matches. **SDBS** still to check by hand |
| (R)-2-Methylcyclohexanone racemizes in acid or base, through its enol | Return (the twin vials) | That a ketone with its chirality centre next to the C=O loses its one-handedness this way. The half-life of the ee is invented (`data/constants.json`) | OpenStax *Organic Chemistry*, Chapter 22, Problem 22-51; Sections 22.1 and 8.12 for the flat enol and the two faces | Checked 2026-11-29. Chosen by the author in place of the placeholder (R)-3-methylpentan-2-one |
| The aldol step on the back of card 4 | Card 4 (back) | Acetaldehyde's enolate adds to acetaldehyde, carbon to carbon, giving the alkoxide of 3-hydroxybutanal; the new chirality centre forms on either face of the flat C=O, so the two faces give the two mirror images | OpenStax *Organic Chemistry*, Section 23.1 (the reaction) and Section 8.12 (either face of a flat carbon); the path computed by `tools/aldol_path.py` (GFN2-xTB, tblite, ALPB water; relaxed scan of the C–C distance from 3.00 to 1.66 Å, then a free optimization) | Computed 2026-11-30, not a measurement or a transition-state search. `tools/verify_numbers.py` checks that the bond forms, only shortens, and that the path as computed ends at (R), so the mirrored panel is (S). In implicit water the scan runs downhill all the way (about −54 kJ/mol); the game does not show energies |
| D-Glucose, specific rotation | Stop 4 | +112.2 (α), +18.7 (β), +52.6 at equilibrium | OpenStax *Organic Chemistry*, section 25.5 | Checked. The rotations give 36.3% α; the textbook rounds the mixture to 37 : 63 |

## Other physical data

| Item | Used at | Value | Source | Status |
| --- | --- | --- | --- | --- |
| Melting or triple points of the four Stop 1 candidates | Stop 1 (all solid at 150 K) | Propan-2-one 178.7 K; methyl ethanoate 175.15 K; propanal 171.32 K (triple point); propanoic acid 252 K | NIST Chemistry WebBook | Checked |
| Solid acetone in a vacuum | Stop 1 (open point) | Sublimes rapidly at 150 K | Hudson, Gerakines and Ferrante 2018 | Checked. Raised with the physics reader |
| Water ice band | Stop 1 (why there is no water ice) | Bending band at 6.0 μm, about 1670 cm⁻¹ | Astronomical literature on interstellar ices | Checked |
| Mars seasonal CO₂ frost | Stop 1 (the model for 150 K) | Near −125 °C (148 K) | NASA/JPL, PIA22546 | Checked |
| L4 stability limit | Stop 4 | Mass ratio above 24.96 | NASA, "What is a Lagrange point?" | Checked |

## Real-mission facts on the cards

| Fact | Source | Status |
| --- | --- | --- |
| Curiosity: decane, undecane and dodecane from the Cumberland mudstone, Gale Crater; traced to undecanoic, dodecanoic and tridecanoic acids (release of March 24, 2025) | NASA/JPL | Checked |
| Bennu: ribose and glucose found; glucose is the first six-carbon sugar in a sample from space (release of Dec. 2, 2025). The release does not mention handedness | NASA | Checked |
| Bennu: chiral non-protein amino acids racemic or nearly so | Glavin et al., *Nature Astronomy* 2025, via NASA | Checked |
| Deep Impact: impactor struck comet Tempel 1 at about 10 km/s (2005) | NASA/JPL | Checked |
| LCROSS: impacted the Moon on Oct. 9, 2009, to look for water | NASA | Checked |
| ChemCam: laser reaches targets up to about 7 m away | NASA/JPL | Checked |
| Cassini: plume flythrough at about 18 km/s; plume about three times brighter when Enceladus is farthest from Saturn | NASA/JPL; Planetary Society | Checked |
| Gaia BH1: Sun-like star with a 9.62 solar-mass dark companion, about 1,560 light-years away | El-Badry et al. 2023 (ESA Gaia data) | Checked |
| Webb: carbon dioxide in the air of WASP-39 b, a hot gas giant about 700 light-years away; the first clear evidence of carbon dioxide on a planet outside the solar system; the feature lies between 4.1 and 4.6 μm; instrument NIRSpec (release of Aug. 25, 2022) | NASA | Checked. The card's 2,440 to 2,170 cm⁻¹ is the same range converted |
| Webb: carbon dioxide on the surface of Europa | NASA, page title and summary | Checked at that level only |
| Cassini: grains analysed by the Cosmic Dust Analyzer's mass spectrometer; data from a 2008 flythrough at about 18 km/s; grains only minutes old; ester and ether families newly found, aromatic, nitrogen-bearing and oxygen-bearing compounds confirmed (release of Nov. 18, 2025; Khawaja et al., *Nature Astronomy*) | NASA/JPL | Checked |
| Curiosity: the Cumberland sample was drilled in May 2013 at Yellowknife Bay, an ancient lake bed; the origin of the molecules is uncertain and could be abiotic or biological | NASA/JPL; Freissinet et al., *PNAS* 2025, doi:10.1073/pnas.2420580122 | Checked |
| Bennu: the sugars "are not evidence of life"; with earlier finds they show that building blocks of biological molecules were widespread in the solar system. The page does not give the date the samples reached Earth, so the card does not either | NASA, release of Dec. 2, 2025 | Checked |
| Lucy: launched Oct. 16, 2021; approaching the L4 swarm, which travels ahead of Jupiter, in October 2026; first Trojan flyby, Eurybates, on Aug. 11, 2027; studying Trojans should help refine how the planets formed about 4.5 billion years ago | NASA Lucy blog, Oct. 28, 2026 | Checked. **Update the card after Aug. 11, 2027** |

## The evidence cards

| Statement on a card | Source | Status |
| --- | --- | --- |
| Common fatty acids have an even number of carbon atoms, because they are built from acetyl CoA two carbons at a time (card 3) | OpenStax *Organic Chemistry*, sections 27.1 and 29.4 | Checked |
| An even-carbon preference in fatty acids is used as a sign of biology, and chemistry without life gives no such preference (card 3) | Dorn, Nealson and Adami, arXiv:1101.1013; arXiv:2604.16249; arXiv:2511.00525 | Checked. It is evidence, not proof, and the card says so |
| Chains of 11 to 13 carbons are near the upper end of what chemistry without life is known to make (the caution on the back of card 3) | NASA/JPL release on the Curiosity alkanes, which says non-biological processes typically make fatty acids with fewer than 12 carbons | Checked. This cuts the other way from the card's front, which is why the caution is there |
| The acids stayed in the mud as calcium salts: [A⁻]/[HA] = 10^(8.0 − 4.8) = 1,600 (no unit) (back of card 3) | Henderson–Hasselbalch, with the invented pH 8.0 and pKₐ 4.8 | Computed |
| The Bennu sugars "are not evidence of life" (the reply to verdict 1) | NASA, release of Dec. 2, 2025 | Checked |
| Glucose with D and L forms in equal amounts, reading 0.00° (card 4) | Invented for the game. NASA's Bennu release says nothing about handedness | The Bennu mission card says so |
| The three GC peaks at Stop 3 have similar sizes (card 3) | Invented for the game | Not a measurement |

## Numbers added by the play addendum

None of these is a measurement. Each is either invented for the game or computed from an invented value by a standard formula.

| Number | Value | Where it comes from | Kind | Status |
| --- | --- | --- | --- | --- |
| Asteroid radius and density | 50 km and 1,000 kg/m³ | Chosen to resemble a large, low-density Trojan | Invented | For the physics reader |
| Surface gravity | 0.0140 m/s², 0.0014 of Earth's (no unit) | g = (4/3)πGρR | Computed | Recomputed |
| Unpowered 1.0 m/s step | 36 m high, 143 s | h = v² ÷ 2g and t = 2v ÷ g | Computed | Recomputed |
| Scoop drop from 1.5 m | 14.6 s | t = √(2h ÷ g) | Computed | Recomputed. The unrounded value is 14.65 s, close to the edge between 14.6 and 14.7 |
| The same drop on Earth | 0.55 s | t = √(2h ÷ g), g = 9.81 m/s² | Computed | Recomputed. Added with the script, for the visor line |
| Angle between star and giant from L4 | 60.0° | Corner of an equilateral triangle | Geometry | Recomputed |
| Sky at 0.90 c | Forward half within 25.8° of the bow; frequency × 4.36 at the bow | Aberration, cos θ = v/c; Doppler, √((1 + v/c) ÷ (1 − v/c)) | Computed | Recomputed |
| Sky at 0.50 c | Within 60°; frequency × 1.73; clock rate 0.866 (no unit) | The same formulas | Computed | Recomputed |
| Messages waiting at Stop 1 | Newest sent 1.3 yr after launch, 12.0 yr old | 13.3 yr − 12.0 yr | Computed | Recomputed |
| Ship's orbit at Stop 5 | 10,000 rₛ, 295,000 km | Chosen so the fall can be watched | Invented | For the physics reader |
| Beacon's fall time | 65.6 s on its own clock | τ = (2/3)(rₛ/c)((r₁/rₛ)^1.5 − (r₂/rₛ)^1.5) | Computed | Recomputed with rₛ = 29.5 km, the value on screen. The unrounded rₛ, 29.53 km, gives 65.7 s. The game uses 29.5 km throughout |
| Strobe | 550 nm, every 5.00 ms | Chosen so the replay shows about 13 flashes at seed 0 | Invented | Across all students the last leg holds 6 to 22 flashes |
| Strobe as received | 0.56 s and 611 nm at 100 rₛ; 0.63 s and 688 nm at 25 rₛ; 0.64 s and 700 nm at 21.8 rₛ; 0.73 s and 804 nm at 10 rₛ | Spacing and wavelength ÷ (1 − √(rₛ/r)), replayed 100 times slower | Computed | Recomputed |
| Middle beacon reading | 25 rₛ, factor 0.800 (no unit), bands 2421, 2280 and 1281 cm⁻¹ | The same formula | Computed | Recomputed |
| Stretch control | 0.900 and 0.684 (no unit) | 1 − √(rₛ/r) at 100 and 10 rₛ | Computed | Recomputed |
| Stretch along the beacon at 295 km | Passes 10,000 g per metre (10,500 g per metre) | 2GM/r³ | Computed | Recomputed. This storyboard number had no check before |
| Reference D-glucose tube | +5.26° at 0.100 g/mL in 1.00 dm | The textbook's equilibrium rotation, +52.6 | Computed | Recomputed |
| Reserve | 6 units | Chosen | Invented |  |
| Time budget | 3 + 8 + 8 + 8 + 12 + 8 + 5 = 52 min | The addendum's table | Sum | Recomputed |

## Per-student ranges

Chosen to keep each puzzle intact. Both ends of every range are recomputed, and every allowed value in between is tested: the answer a student would reach from the numbers on screen must fall inside the accepted range.

| Quantity | Seed 0 | Range | Step | What changes with it | Status |
| --- | --- | --- | --- | --- | --- |
| Length of the leg | 12.0 light-years | 10.0 to 14.0 light-years | 0.1 light-year | Earth time 11.1 to 15.6 yr; ship time 4.84 to 6.78 yr | Recomputed, 41 values |
| Closing speed at Stop 1 | 0.0116 c | 0.0105 to 0.0145 c | 0.0001 c | Raw band 1733 to 1740 cm⁻¹, always nearest the ester value | Recomputed, 41 values |
| Moon's orbit radius | 250,000 km | 230,000 to 270,000 km | 1,000 km | Period 30.4 to 38.7 h | Recomputed, 41 values |
| Peak of the flash | 725 nm | 700 to 750 nm | 1 nm | Temperature 3,860 to 4,140 K | Recomputed, 51 values |
| Concentration in the polarimeter | 0.100 g/mL | 0.080 to 0.120 g/mL | 0.001 g/mL | Reference tube +4.21° to +6.31° | Recomputed, 41 values |
| Beacon's first reading | 100 rₛ | 64 to 144 rₛ | 1 rₛ | Factor 0.875 to 0.917 (no unit) | Recomputed, 81 values |
| Beacon's last reading | 10.0 rₛ | 9.0 to 16.0 rₛ | 0.5 rₛ | Factor 0.667 to 0.750 (no unit); stretch along the beacon 2,600 to 14,400 g per metre | Recomputed, 15 values |
| Half-life of the enantiomeric excess | 4.00 yr | 3.50 to 4.50 yr | 0.05 yr | Both vial readings | Recomputed with every leg length, 861 pairs |

The steps are not in the addendum. They were chosen so that every value has the same number of decimals as its seed-0 value.

## Seeds checked

For each of these four seeds, every number from `tools/mission_values.py` is recomputed by separate formulas in `tools/verify_numbers.py`. Seed 0 must equal the storyboards exactly. The full output for all four is in `data/seed_vectors.json`. The random-number recipe was also run in Node 22 and gives the same numbers as the Python.

| Quantity | Seed 0 | Seed 1 | Seed 42 | Seed 2211 |
| --- | --- | --- | --- | --- |
| Length of the leg (light-years) | 12.0 | 12.5 | 12.4 | 12.5 |
| Earth time, one way (yr) | 13.3 | 13.9 | 13.8 | 13.9 |
| Ship time, one way (yr) | 5.81 | 6.05 | 6.01 | 6.05 |
| Accepted ship time (yr) | 5.70 to 5.90 | 5.94 to 6.15 | 5.89 to 6.10 | 5.94 to 6.15 |
| Closing speed (c) | 0.0116 | 0.0105 | 0.0123 | 0.0124 |
| Sodium lines as observed (nm) | 582.36 and 582.95 | 583.00 and 583.60 | 581.96 and 582.55 | 581.90 and 582.49 |
| Doppler factor (no unit) | 1.0117 | 1.0106 | 1.0124 | 1.0125 |
| Accepted factor (no unit) | 1.0115 to 1.0118 | 1.0104 to 1.0107 | 1.0122 to 1.0125 | 1.0123 to 1.0126 |
| Raw carbonyl band (cm⁻¹) | 1735 | 1733 | 1736 | 1736 |
| Moon's orbit radius (km) | 250,000 | 251,000 | 264,000 | 233,000 |
| Moon's period (h) | 34.5 | 34.7 | 37.4 | 31.0 |
| Accepted period (h) | 34.0 to 35.0 | 34.2 to 35.2 | 36.9 to 38.0 | 30.6 to 31.5 |
| Flash peak (nm) | 725 | 750 | 734 | 740 |
| Flash temperature (K) | 4,000 | 3,860 | 3,950 | 3,920 |
| Polarimeter concentration (g/mL) | 0.100 | 0.119 | 0.087 | 0.088 |
| Reference tube (degrees) | +5.26 | +6.26 | +4.58 | +4.63 |
| Beacon's first reading (rₛ) | 100 | 86 | 106 | 95 |
| First factor (no unit) | 0.900 | 0.892 | 0.903 | 0.897 |
| First bands (cm⁻¹) | 2724, 2565, 1441 | 2700, 2543, 1429 | 2732, 2573, 1446 | 2716, 2558, 1437 |
| Beacon's last reading (rₛ) | 10.0 | 13.5 | 11.0 | 9.5 |
| Last factor (no unit) | 0.684 | 0.728 | 0.698 | 0.676 |
| Last bands (cm⁻¹) | 2069, 1949, 1095 | 2203, 2074, 1166 | 2114, 1991, 1119 | 2045, 1925, 1082 |
| Last leg (km, and ms on the beacon's clock) | 2,660 km, 64 ms | 2,140 km, 49 ms | 2,800 km, 69 ms | 2,520 km, 59 ms |
| Stretch along the beacon passes (g per metre) | 10,000 | 4,000 | 7,000 | 10,000 |
| Half-life of the enantiomeric excess (yr) | 4.00 | 4.25 | 4.15 | 3.85 |
| Earth and ship clocks on return (yr) | 26.7 and 11.6 | 27.8 and 12.1 | 27.6 and 12.0 | 27.8 and 12.1 |
| Earth vial and ship vial (%) | 0.98 and 13.3 | 1.08 and 13.9 | 1.00 and 13.5 | 0.67 and 11.3 |
| Order of the grains | A, B, C | A, C, B | A, C, B | C, A, B |

## Invented game values

These are not data. They live in `data/constants.json`.

Trip of 12.0 light-years at 0.90 c; closing speed 0.0116 c; frost at 150 K; moon orbit 250,000 km around a giant of 6.0 × 10²⁶ kg; orbital speed 3.4 km/s; flash peak 725 nm; lake pH 8.0 and acid pKₐ 4.8; black hole of 10 solar masses; enantiomeric-excess half-life 4.00 yr; polarimeter reading 0.00°.

Added while building the game: the probe camera's grain count, 340 grains on a clean pass and 24 on a thin one (Stop 2).

Also added while building the game (build step 5), all for the picture and none a number the student uses or is graded on:

- Stop 4, the Lagrange sandbox: a star 99 times as heavy as the giant (μ = 0.01), not about 3,300, so the swing about L4 shows in seconds. The sandbox says so on screen. 99 is still above 24.96, so L4 still holds there.
- Stop 4, the NMR chart: a 400 MHz spectrometer (it turns the splittings in hertz into ppm), the heights of the crowd at 3.2 to 3.9 ppm, and the line width.
- Stop 4, the polarimeter: the field's brightness follows sin² of the dial's distance from the dark point, made 60 times steeper so the dark point is easy to find. The dial clicks onto the dark point within 0.05°.
- Stop 4, the wrong-sugar reasons in `data/feedback.json`: mannose settles at about two thirds α; fructose is a ketose with no H on its anomeric carbon; ribose in water takes pyranose and furanose forms, so it shows four anomeric signals. To be checked with the other NMR values.
- Stops 3 and 4, the chromatogram peak heights.
- Stop 5, the burst replay: the flashes are sent every 5.00 ms on the beacon's clock along the free fall from the first reading to the last, each received at 1 − √(rₛ/r) and replayed at 0.5 s ÷ that factor; the strip ends with the last reading itself, because the last flash before it is still visible (about 712 nm at seed 0).

Added by the play addendum: asteroid radius 50 km and density 1,000 kg/m³; walking speed 1.5 m/s; ship's orbit at 10,000 rₛ; strobe at 550 nm every 5.00 ms; replay 100 times slower; reserve of 6 units; the per-student ranges above; a noise floor of 10% of the tallest peak after a thin-plume pass; three GC peaks of similar size at Stop 3.
