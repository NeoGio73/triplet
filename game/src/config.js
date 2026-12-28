// The completion code's prefix (handoff sections 8 and 16).
//
// The code is made in src/code.js from the D2L username, the points and the local date, and shown as TR-XXXX-XXXX.
// Its key is not written out in this repository (changed 2026-12-28, with a new key); it is registered in the instructor's
// private checker (checker.html, entry TR), which must never be published. The points come from
// ../data/constants.json (completion_code_points: 8 for every rating, the recommendation in handoff 7.2).
//
// No imports here, so the tests can read the same values the game uses.

export const CONFIG = {
	codePrefix: 'TR', // Triplet; no other game in the checker uses it
	codeRegistered: true // TR and its key are in the checker, so the code screen shows no warning
};
