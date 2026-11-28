# Triplet: A Three-Body Solution

A browser game for Organic Chemistry 2 (CHM 2211, Daytona State College). The student is the mission chemist on a ship sent to another star system. At each of five stops they interpret real kinds of instrument data (IR, mass spectrometry, NMR, atomic spectra, polarimetry) and pair each chemistry answer with one calculation from physics or astronomy.

**Status:** in development. Planned release: Spring 2027.

## What is here now

- `HANDOFF.md`: the full build brief, with every task, answer and accepted range.
- `data/`: spectra as number tables, atomic lines, links and constants.
- `docs/data-check-log.md`: what was checked against which database.
- `tools/verify_numbers.py`: recomputes every number in the brief.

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
