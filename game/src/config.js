// The completion code's prefix and secret (handoff sections 8 and 16).
//
// The code is Daughter's (src/code.js): SHA-256 of secret | D2L username | prefix | half-points | local date, shown as
// PREFIX-XXXX-XXXX. As in the other games, the secret ships in the public page; it is registered in the instructor's
// private checker (checker.html, entry TR), which must never be published. The points come from
// ../data/constants.json (completion_code_points: 8 for every rating, the recommendation in handoff 7.2).
//
// No imports here, so the tests can read the same values the game uses.

export const CONFIG = {
	codePrefix: 'TR', // Triplet; no other game in the checker uses it (STS, LM, RR, DA, SL)
	codeSecret: 'Y682hdfv3vA16652XQAg8xTu', // generated 2026-11-29, 24 random letters and digits like the other games'
	codeRegistered: true // TR and this secret are in the checker (added 2026-11-29), so the code screen shows no warning
};
