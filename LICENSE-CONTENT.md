# Triplet: licenses

Triplet: A Three-Body Solution is © 2026 John Picione. It is released under two licenses, one for its code and one for
everything else made for it, with the exceptions listed at the end.

## Code: MIT

The source code is under the MIT License (`LICENSE`): every JavaScript, Python, HTML and CSS file, the build and test
scripts, the Blender scripts in `art/blender/` and the workflow in `.github/`.

## Content: CC BY 4.0

Everything else made for this project is under the Creative Commons Attribution 4.0 International License
(https://creativecommons.org/licenses/by/4.0/; legal code at https://creativecommons.org/licenses/by/4.0/legalcode):

- the writing: `README.md`, `HANDOFF.md`, `docs/`, the game's words in `data/script.json` and `data/feedback.json`,
  and the words on the game's and the pre-flight briefing's pages, even where they sit in a code file;
- the invented game values and the computed tables in `data/` (except as noted below);
- the models, textures, images and Blender files made for the game: the ship, the asteroid, the props, the baked
  textures, the signs and the mission patch, and the pictures drawn in code.

To credit it: "Triplet: A Three-Body Solution, by John Picione, Daytona State College, CC BY 4.0", with a link to the
repository.

## Not covered by either license

These keep their own terms, listed with their sources in `game/CREDITS.md`:

- **The recorded radio voices** (`game/public/audio/radio/*.mp3`) are AI speech made with Fish Audio and are used under
  Fish Audio's terms (https://fish.audio/terms/). They are not licensed here.
- **Values taken from NIST** (the mass spectra in `data/mass_spectra.json` and the atomic lines in
  `data/atomic_lines.json`, from the NIST Chemistry WebBook and the NIST Atomic Spectra Database) remain subject to
  NIST's terms for its Standard Reference Data. Credit NIST when you reuse them.
- **The CC0 models** the ship is dressed with (from BlenderKit, each credited in `game/CREDITS.md`) stay CC0.
- **The Inter font files** in `art/fonts/` are under the SIL Open Font License 1.1 (`art/fonts/OFL.txt`).
- **Earth's coastlines** (`art/sources/land-50m.json`, Natural Earth) are in the public domain.
- **Third-party code** installed by npm (three.js, Vite) keeps its own license (MIT).
- **Facts from NASA, ESA, OpenStax and the scientific papers** cited in the game are credited where they are used; the
  sources' own pages keep their own terms.
