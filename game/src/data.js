// The game's numbers and words come from the repository's data files (handoff section 12), never from code.
// Vite bundles them into the build, so the published page makes no extra requests for them.

import constants from '../../data/constants.json';
import script from '../../data/script.json';
import feedback from '../../data/feedback.json';
import links from '../../data/nasa_links.json';
import atomic from '../../data/atomic_lines.json';
import irnmr from '../../data/ir_and_nmr.json';
import { createMissions, roundTo, fillText } from './mission.js';

export const K = constants;
export const SCRIPT = script;
export const FEEDBACK = feedback;
export const LINKS = links.links;
export const ATOMIC = atomic;
export const IR_NMR = irnmr;
export const MISSIONS = createMissions( constants ); // the seed function (src/mission.js)
export { roundTo };

// {atomic.*} in data/feedback.json: the air wavelengths of sodium, for the reference card
const ATOMIC_CTX = { na_air: atomic.lines.filter( l => l.element === 'Na' ).map( l => l.air_nm ) };

/** Everything a placeholder may name for one student: the mission, derive()'s unrounded values, and atomic data. */
export function fillContext( m ) { return { ...m, derived: MISSIONS.derive( m.base ), atomic: ATOMIC_CTX }; }

/** A line of words with the student's numbers in it; {{value}} is replaced with `value` when given. */
export function say( text, ctx, value ) {

	let t = fillText( text, ctx );
	if ( value !== undefined ) t = t.replace( /\{\{value\}\}/g, String( value ) );
	return t;

}

// A number for the screen with exactly d decimals (0.900, not 0.9), and optional thousands separators.
export function fmt( x, d = 0, { sep = false } = {} ) {

	const s = roundTo( x, d ).toFixed( Math.max( 0, d ) );
	if ( ! sep ) return s;
	const [ i, f ] = s.split( '.' );
	return i.replace( /\B(?=(\d{3})+(?!\d))/g, ',' ) + ( f ? '.' + f : '' );

}
