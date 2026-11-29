# Triplet: A Three-Body Solution

A browser game for Organic Chemistry 2 (CHM 2211, Daytona State College). The student is the mission chemist on a ship sent to another star system. At each of five stops they interpret real kinds of instrument data (IR, mass spectrometry, NMR, atomic spectra, polarimetry) and pair each chemistry answer with one calculation from physics or astronomy. One question runs through the mission: is this system's organic chemistry the work of life, or of chemistry alone?

**Status:** in development. Planned release: Spring 2027.

## What is here now

- `HANDOFF.md`: the full build brief, with every task, answer and accepted range.
- `game/`: the game itself, at build step 3 of the handoff's build order. The shell boots with the quality tiers, a graybox ship, the two clocks and saving at every stop, with touch controls and a Flat mode for devices without 3D. Each student flies their own numbers from a seed, and the reserve, mission log and evidence board work. Departure (the throttle and the sky at speed) and Stop 1 (the aim and the drag) are played in full. See `game/README.md`.
- `data/`: spectra as number tables, atomic lines, links, constants, the script and cards, the consoles' feedback (`feedback.json`), and the expected numbers for four test seeds.
- `docs/script.md`: the radio script, mission cards and evidence cards, written out for reading.
- `docs/data-check-log.md`: what was checked against which source.
- `tools/verify_numbers.py`: recomputes every number in the brief. Run `python3 tools/verify_numbers.py`.
- `tools/mission_values.py`: gives each student their own set of numbers from a seed.

## Where the data come from

Spectra are drawn by the game from number tables. The values are based on reference data and are checked compound by compound:

- Mass spectra against the NIST Chemistry WebBook.
- Atomic lines against the NIST Atomic Spectra Database.
- NMR and IR values against SDBS (Spectral Database for Organic Compounds, AIST, Japan). This check is still in progress, and `docs/data-check-log.md` marks every value that is not yet checked.

## Real science behind each stop

Each stop is modelled on a real mission or result, and the game links to it: JWST, Cassini at Enceladus, Curiosity on Mars, Deep Impact and LCROSS, OSIRIS-REx at Bennu, Lucy, and the European Space Agency's Gaia. The star system itself is invented.

## License

To be added before release. The plan is MIT for the code and CC BY 4.0 for the content.

## Author

Prof. John Picione, Daytona State College.
