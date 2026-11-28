// The seven beats of the mission, in order (handoff section 8). The game saves at the start of each one.
// `view` says what the windows show; Flat mode prints it until the still pictures arrive (build step 7).

import { K } from './data.js';

const budget = K.game.time_budget_min;

export const BEATS = [
	{ key: 'departure', label: 'Departure', title: 'Departure', min: budget.departure, view: 'Earth and the Moon' },
	{ key: 'stop1', label: 'Stop 1', title: 'Approach', min: budget.stop1, view: 'The target star, and the rocky planet as a crescent' },
	{ key: 'stop2', label: 'Stop 2', title: 'Plume moon', min: budget.stop2, view: 'The gas giant, with a small moon crossing it' },
	{ key: 'stop3', label: 'Stop 3', title: 'The dry lake bed', min: budget.stop3, view: 'The cold planet below, with its pale basins' },
	{ key: 'stop4', label: 'Stop 4', title: 'The Trojan asteroid', min: budget.stop4, view: 'The dark asteroid, with the star and the gas giant 60° apart' },
	{ key: 'stop5', label: 'Stop 5', title: 'The dark companion', min: budget.stop5, view: 'Only stars: nothing marks the dark companion' },
	{ key: 'return', label: 'Return', title: 'Return and debrief', min: budget.return_and_debrief, view: 'Earth, growing' }
];

export const beatIndex = key => BEATS.findIndex( b => b.key === key );
export const beatByKey = key => BEATS[ beatIndex( key ) ];
export const nextBeat = key => BEATS[ beatIndex( key ) + 1 ] || null;
export const beatName = key => { const b = beatByKey( key ); return b ? ( b.label === b.title ? b.label : `${ b.label }: ${ b.title }` ) : ''; };

// The legs that cross interstellar space: the clocks run at the cruise rate during these time-lapses.
export const LEGS = { departure: 'out', stop5: 'home' };
