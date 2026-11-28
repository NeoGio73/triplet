# Data check log

Every spectrum value in the game has a row here. All checks were made on 2026-11-28 unless a row says otherwise. A value marked **Not checked** is a placeholder and must be checked before release.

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
| Acetone, solution | Stop 1 | C=O near 1720 cm⁻¹ (10% in CCl₄) | NIST Chemistry WebBook | Checked |
| Acetone, solid | Stop 1 | C=O at 1711.4 cm⁻¹ (amorphous, 10 K) and 1698.8 to 1715.2 cm⁻¹ (crystalline, 125 K). The game shows the textbook 1715 cm⁻¹ | Hudson, Gerakines and Ferrante, *Spectrochim. Acta A* 2018, 193, 33–39 (NASA Goddard) | Checked |
| Acetone, liquid film | Stop 1 | C=O position | SDBS | **Not checked** |
| Propanal, methyl ethanoate, propanoic acid | Stop 1 (wrong choices) | Group values: 1730, 1735 and 1710 cm⁻¹; aldehyde C–H near 2720 and 2820 cm⁻¹; acid O–H from 2500 to 3100 cm⁻¹ | McMurry's IR table | **Not checked** against SDBS |
| Polystyrene film | Stop 5 | 3027.1, 2850.7 and 1601.4 cm⁻¹ | IUPAC calibration table, as reprinted in a CRC handbook | Checked against that reprint. The NIST SRM 1921 certificate is still to read |

## NMR and optical rotation

| Item | Used at | What the game relies on | Source | Status |
| --- | --- | --- | --- | --- |
| D-Glucose, ¹H NMR in D₂O | Stop 4 | H on C1: 5.22 ppm (α) and 4.63 ppm with J = 7.9 Hz (β). The α splitting is quoted from 3.5 to 3.8 Hz and shown as 3.7 Hz | A published data table on PubMed Central (PMC2854524) | Found in the literature. **Not checked** against SDBS |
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

## Invented game values

These are not data. They live in `data/constants.json`.

Trip of 12.0 light-years at 0.90 c; closing speed 0.0116 c; frost at 150 K; moon orbit 250,000 km around a giant of 6.0 × 10²⁶ kg; orbital speed 3.4 km/s; flash peak 725 nm; lake pH 8.0 and acid pKₐ 4.8; black hole of 10 solar masses; enantiomeric-excess half-life 4.00 yr; polarimeter reading 0.00°.
