// The game's numbers and words come from the repository's data files (handoff section 12), never from code.
// Vite bundles them into the build, so the published page makes no extra requests for them.

import constants from '../../data/constants.json';
import script from '../../data/script.json';
import links from '../../data/nasa_links.json';
import { createMissions, roundTo } from './mission.js';

export const K = constants;
export const SCRIPT = script;
export const LINKS = links.links;
export const MISSIONS = createMissions( constants ); // the seed function (src/mission.js)
export { roundTo };

// A number for the screen with exactly d decimals (0.900, not 0.9), and optional thousands separators.
export function fmt( x, d = 0, { sep = false } = {} ) {

	const s = roundTo( x, d ).toFixed( Math.max( 0, d ) );
	if ( ! sep ) return s;
	const [ i, f ] = s.split( '.' );
	return i.replace( /\B(?=(\d{3})+(?!\d))/g, ',' ) + ( f ? '.' + f : '' );

}
