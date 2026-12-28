# Triplet: A Three-Body Solution

A browser game for Organic Chemistry 2 (CHM 2211, Daytona State College). The student is the mission chemist on a ship sent to another star system. At each of five stops they interpret real kinds of instrument data (IR, mass spectrometry, NMR, atomic spectra, polarimetry) and pair each chemistry answer with one calculation from physics or astronomy. One question runs through the mission: is this system's organic chemistry the work of life, or of chemistry alone?

**Status:** in development. Planned release: Spring 2027.

## What is here now

- `HANDOFF.md`: the full build brief, with every task, answer and accepted range.
- `game/`: the game itself. Every beat is played, from the throttle at Departure to the verdict and the completion code, in 3D and in Flat mode for devices without 3D, with touch controls. Each student flies their own numbers from a seed. It is in the last step of the handoff's build order, the art pass: the ship is modelled in Blender (a bright, ISS-like interior with baked lighting), the signs are spacecraft placards, the worlds seen through the windows are baked textures, the asteroid for the walk at Stop 4 and the props are modelled, the ship is dressed with CC0 models from BlenderKit, and mission control's radio lines are recorded (Fish Audio). Each evidence card shows the spectrum or reading that earned it, and the back of card 4 plays the computed aldol step. Flat mode, chosen under Graphics, plays the whole mission with the keyboard alone or a screen reader; the game is checked against WCAG 2.1 AA. See `game/README.md`.
- `game/public/prelab/`: the pre-flight briefing, a review page to read before playing, dressed as the ship: the chemistry behind each stop with an interactive explorer for each, and an ungraded self-check. It is online at https://neogio73.github.io/triplet/prelab/, and the title screen links to it.
- `art/`: the Blender scripts that build, dress, bake and export the ship, the asteroid, the props and the worlds. See `art/README.md`.
- `data/`: spectra as number tables, atomic lines, links, constants, the script and cards, the consoles' feedback (`feedback.json`), the computed path of the aldol step on the back of card 4 (`aldol_path.json`), and the expected numbers for four test seeds.
- `docs/script.md`: the radio script, mission cards and evidence cards, written out for reading.
- `docs/data-check-log.md`: what was checked against which source.
- `tools/verify_numbers.py`: recomputes every number in the brief. Run `python3 tools/verify_numbers.py`.
- `tools/mission_values.py`: gives each student their own set of numbers from a seed.
- `tools/render_script.py`: writes `docs/script.md` from `data/script.json`.
- `tools/aldol_path.py`: computes the aldol step for card 4 (GFN2-xTB in implicit water) into `data/aldol_path.json`.

## Where the data come from

Spectra are drawn by the game from number tables. The values are based on reference data and are checked compound by compound:

- Mass spectra against the NIST Chemistry WebBook.
- Atomic lines against the NIST Atomic Spectra Database.
- The Stop 1 IR bands against the NIST Chemistry WebBook's IR spectra, where it has one to compare.
- The polystyrene calibration bands at Stop 5: the certified values of NIST SRM 1921b.
- The glucose ¹H NMR values at Stop 4: re-read in their source (Damager et al., *Chem. Rev.* 2010).
- NMR and IR values against SDBS (Spectral Database for Organic Compounds, AIST, Japan). This check is still to do by hand, and `docs/data-check-log.md` marks every value that is not yet checked.

## Real science behind each stop

Each stop is modelled on a real mission or result, and the game links to it: JWST, Cassini at Enceladus, Curiosity on Mars, Deep Impact and LCROSS, OSIRIS-REx at Bennu, Lucy, and the European Space Agency's Gaia. The star system itself is invented.

## License

The code is under the MIT License (`LICENSE`). The writing, the game's words, the invented values and the art made for the game are under CC BY 4.0 (`LICENSE-CONTENT.md`). The recorded radio voices (Fish Audio), the values taken from NIST, the CC0 models, the Inter font files and the Natural Earth coastlines keep their own terms; `LICENSE-CONTENT.md` lists them, and `game/CREDITS.md` gives each source.

## Author

Prof. John Picione, Daytona State College.
