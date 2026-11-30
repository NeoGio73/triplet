// The game's numbers and words come from the repository's data files (handoff section 12), never from code.
// Vite bundles them into the build, so the published page makes no extra requests for them.

import constants from '../../data/constants.json';
import script from '../../data/script.json';
import feedback from '../../data/feedback.json';
import links from '../../data/nasa_links.json';
import atomic from '../../data/atomic_lines.json';
import irnmr from '../../data/ir_and_nmr.json';
import massSpectra from '../../data/mass_spectra.json';
import aldolPath from '../../data/aldol_path.json';
import { createMissions, roundTo, fillText } from './mission.js';

export const K = constants;
export const SCRIPT = script;
export const FEEDBACK = feedback;
export const LINKS = links.links;
export const ATOMIC = atomic;
export const IR_NMR = irnmr;
export const MS = massSpectra.compounds;
export const ALDOL = aldolPath; // the computed aldol step on the back of card 4 (tools/aldol_path.py)
export const MISSIONS = createMissions( constants ); // the seed function (src/mission.js)
export { roundTo };

// {atomic.*} in data/feedback.json: the air wavelengths of sodium, for the reference card
const ATOMIC_CTX = { na_air: atomic.lines.filter( l => l.element === 'Na' ).map( l => l.air_nm ) };
// {ms.<compound>.*}: a compound's mass-spectrum fields, with peak.<m/z> its height in percent of the tallest
export const MS_CTX = Object.fromEntries( Object.entries( massSpectra.compounds ).map( ( [ k, c ] ) => [ k, { ...c, peak: Object.fromEntries( c.peaks.map( ( [ mz, pct ] ) => [ mz, pct ] ) ) } ] ) );

/** Everything a placeholder may name for one student: the mission, derive()'s unrounded values, atomic and MS data. */
export function fillContext( m ) { return { ...m, derived: MISSIONS.derive( m.base ), atomic: ATOMIC_CTX, ms: MS_CTX }; }

/**
 * A line of words with the student's numbers in it. `values` fills {{name}} from an object, or {{value}} when it is
 * a single number or string (what the student typed, say).
 */
export function say( text, ctx, values ) {

	let t = fillText( text, ctx );
	if ( values === undefined ) return t;
	const v = typeof values === 'object' ? values : { value: values };
	return t.replace( /\{\{(\w+)\}\}/g, ( all, k ) => k in v ? String( v[ k ] ) : all );

}

/** A number in scientific notation for the screen: 6.0 × 10²⁶. */
export function sci( x, d = 1 ) {

	const e = Math.floor( Math.log10( Math.abs( x ) ) ), m = x / 10 ** e;
	const sup = String( e ).replace( '-', '⁻' ).replace( /\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[ c ] );
	return `${ m.toFixed( d ) } × 10${ sup }`;

}

// A number for the screen with exactly d decimals (0.900, not 0.9), and optional thousands separators.
export function fmt( x, d = 0, { sep = false } = {} ) {

	const s = roundTo( x, d ).toFixed( Math.max( 0, d ) );
	if ( ! sep ) return s;
	const [ i, f ] = s.split( '.' );
	return i.replace( /\B(?=(\d{3})+(?!\d))/g, ',' ) + ( f ? '.' + f : '' );

}
