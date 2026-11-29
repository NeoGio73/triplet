// What the author still has to decide for the completion code (handoff sections 8 and 16). Values marked PLACEHOLDER
// are stand-ins so the end of the game works and can be tested.
//
// The code is Daughter's (src/code.js): SHA-256 of secret | D2L username | prefix | half-points | local date, shown as
// PREFIX-XXXX-XXXX. As in the other games, the secret ships in the public page and is registered in the instructor's
// private checker.

import { K } from './data.js';

export const CONFIG = {
	codePrefix: 'TR', // PLACEHOLDER: the author picks the prefix
	codeSecret: 'PLACEHOLDER-set-by-the-author', // PLACEHOLDER: the author generates the secret and registers it
	codeRegistered: false, // true once the prefix and the secret are in the private checker; until then the code screen says so
	points: K.game.completion_code_points // 8, for every rating (the recommendation in handoff 7.2; the author decides)
};
