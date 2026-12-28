// The reserve, the rating and the mission log (handoff 7.2).
//
// The ship starts with 6 units of reserve. Each recovery after a mistake spends 1 unit. At 0 units the game goes on:
// recoveries still happen, and later mistakes are only logged. The mission log records every answer and mistake,
// the reserve, the verdict, the seed, both clocks and all the links, and ends with a rating.

import { K, SCRIPT, LINKS, fmt } from './data.js';
import { beatName, BEATS } from './beats.js';
import { el } from './ui.js';

export const RESERVE = K.game.reserve_units;

/** Clean (6 units left), Recovered (1 to 5) or Rough (0), from data/constants.json. */
export function rating( units ) {

	const r = K.game.rating;
	if ( units >= r.clean_units_left ) return 'Clean';
	if ( units >= r.recovered_units_left[ 0 ] ) return 'Recovered';
	return 'Rough';

}

export const ratingText = units => `${ rating( units ) }: ${ SCRIPT.rating[ rating( units ) ] }`;

/** One line of the log, stamped with the beat, both clocks and the reserve after it. */
export function entry( G, kind, text, extra = {} ) {

	return { beat: G.beat, kind, text, earthYr: + G.clocks.earthYr.toFixed( 6 ), shipYr: + G.clocks.shipYr.toFixed( 6 ), reserve: G.reserve, ...extra };

}

const KIND = { beat: 'Stop', answer: 'Answer', mistake: 'Mistake', card: 'Card', verdict: 'Verdict', note: 'Note' };

/** Seconds as m:ss; with `sign`, a difference such as +1:20 or −0:45. */
export function mmss( sec, sign = false ) {

	const s = Math.round( Math.abs( sec ) ), t = `${ Math.floor( s / 60 ) }:${ String( s % 60 ).padStart( 2, '0' ) }`;
	return sign ? ( s === 0 ? '0:00' : ( sec > 0 ? '+' : '−' ) + t ) : t;

}

/** The time played in each beat beside the plan (data/constants.json, time_budget_min), and the totals. */
function timeTable( G ) {

	const played = G.played || {}, now = BEATS.findIndex( b => b.key === G.beat );
	const t = el( 'table', { class: 'log time' } );
	t.append( el( 'tr', {}, ...[ 'Where', 'Played', 'Planned', 'Difference' ].map( h => el( 'th', { text: h } ) ) ) );
	let sum = 0, plan = 0, all = true;
	BEATS.forEach( ( b, i ) => {

		const p = played[ b.key ], reached = p !== undefined || i <= now, planned = b.min * 60;
		plan += planned;
		if ( reached ) sum += p || 0; else all = false;
		const diff = ( p || 0 ) - planned;
		t.append( el( 'tr', { class: 'beat-' + b.key + ( reached && diff > 0 ? ' over' : '' ) },
			el( 'td', { text: beatName( b.key ).replace( /:.*/, '' ) } ),
			el( 'td', { text: reached ? mmss( p || 0 ) : 'not yet' } ),
			el( 'td', { text: `${ b.min } min` } ),
			el( 'td', { text: reached ? mmss( diff, true ) : '' } ) ) );

	} );
	t.append( el( 'tr', { class: 'total' }, el( 'td', { text: 'Total' } ), el( 'td', { text: mmss( sum ) } ), el( 'td', { text: `${ plan / 60 } min` } ), el( 'td', { text: all ? mmss( sum - plan, true ) : '' } ) ) );
	return t;

}

/** The mission log as a page: the facts at the top, every entry, the rating, and (at the end) all the links. */
export function renderLog( body, G, { links = false, final = false, verdict = '' } = {} ) {

	const facts = el( 'table', { class: 'log facts' } );
	const row = ( k, v ) => facts.append( el( 'tr', {}, el( 'th', { text: k } ), el( 'td', { text: v } ) ) );
	row( 'Seed', `${ G.seed }${ G.seed === 0 ? ' (the reference mission)' : '' }` );
	row( 'Ship clock', `${ fmt( G.clocks.shipYr, 2 ) } yr` );
	row( 'Earth clock', `${ fmt( G.clocks.earthYr, 2 ) } yr` );
	row( 'Reserve', `${ G.reserve } of ${ RESERVE } units` );
	row( final ? 'Rating' : 'Rating so far', ratingText( G.reserve ) );
	if ( verdict ) row( 'Verdict', verdict );
	body.append( facts );

	const t = el( 'table', { class: 'log entries' } );
	t.append( el( 'tr', {}, el( 'th', { text: 'Where' } ), el( 'th', { text: 'Ship clock' } ), el( 'th', { text: 'What happened' } ) ) );
	for ( const e of G.log ) {

		let what = e.text;
		if ( e.kind === 'answer' ) what = `${ e.text }: ${ e.given }${ e.ok === null ? '' : e.ok ? ' (right)' : ' (wrong)' }`;
		if ( e.kind === 'mistake' ) what = `${ e.text }. ${ e.recovery ? e.recovery + '. ' : '' }${ e.spent ? 'Spent 1 unit of reserve.' : 'No reserve spent.' }`;
		t.append( el( 'tr', { class: 'k-' + e.kind }, el( 'td', { text: beatName( e.beat ).replace( /:.*/, '' ) } ), el( 'td', { text: `${ fmt( e.shipYr, 2 ) } yr` } ), el( 'td', {}, el( 'span', { class: 'kind', text: KIND[ e.kind ] || e.kind } ), ' ', what ) ) );

	}

	// the entries scroll in their own box, which takes focus so the arrow keys can scroll it
	body.append( el( 'div', { class: 'logscroll', tabindex: '0', role: 'region', 'aria-label': 'Mission log entries' }, t ) );

	body.append( el( 'h3', { text: 'Time played' } ) );
	body.append( timeTable( G ) );
	body.append( el( 'p', { class: 'hint', text: 'Counted while you play, restarts included. Time on the pause screen or with the tab hidden is left out, and the count stops at the debrief. The plan is a guide, not a limit.' } ) );

	if ( links ) {

		body.append( el( 'h3', { text: 'Read more' } ) );
		for ( const b of BEATS ) {

			const ls = LINKS.filter( l => l.beat === b.key );
			if ( ! ls.length ) continue;
			body.append( el( 'p', { class: 'hint', text: beatName( b.key ) } ) );
			body.append( el( 'ul', { class: 'links-list' }, ...ls.map( l => el( 'li', {}, el( 'a', { href: l.url, target: '_blank', rel: 'noopener', text: l.title } ), l.not_nasa ? ' (European Space Agency)' : '' ) ) ) );

		}

	}

}
