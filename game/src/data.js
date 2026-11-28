// The game's numbers and words come from the repository's data files (handoff section 12), never from code.
// Vite bundles them into the build, so the published page makes no extra requests for them.

import constants from '../../data/constants.json';
import script from '../../data/script.json';
import links from '../../data/nasa_links.json';

export const K = constants;
export const SCRIPT = script;
export const LINKS = links.links;

// Round half up (handoff 7.3). Do not use toFixed for the arithmetic: it rounds ties the other way on some values.
export function roundTo( x, d ) {

	if ( d >= 0 ) { const k = 10 ** d; return Math.floor( x * k + 0.5 ) / k; }
	const m = 10 ** - d;
	return Math.floor( x / m + 0.5 ) * m;

}

// A number for the screen with exactly d decimals (0.900, not 0.9), and optional thousands separators.
export function fmt( x, d = 0, { sep = false } = {} ) {

	const s = roundTo( x, d ).toFixed( Math.max( 0, d ) );
	if ( ! sep ) return s;
	const [ i, f ] = s.split( '.' );
	return i.replace( /\B(?=(\d{3})+(?!\d))/g, ',' ) + ( f ? '.' + f : '' );

}
