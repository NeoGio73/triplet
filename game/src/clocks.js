// The two clocks on the wall of every room: the ship's and Earth's (handoff sections 1 and 6).
// Formatting and the clock-block layout come from Miller's Planet Lab (src/physics.js fmtYMD, src/panel.js).
// The model is different: Miller's clocks sit near a black hole; here the ship's clock runs slow because the ship
// moves, dτ/dt = √(1 − v²/c²) (handoff section 9). Earth's clock is the reference, rate 1.
//
// The clocks hold story time in years since launch. They tick in real time during play (one real second is one
// second on Earth's clock, times the ship's rate on the ship's), and jump during time-lapses and waits.

import { K, fmt } from './data.js';

export const DAYS_PER_YEAR = 365.25; // Julian year, as in Miller's Planet Lab
const SEC_PER_YEAR = DAYS_PER_YEAR * 86400;
const SEC_PER_MONTH = SEC_PER_YEAR / 12; // 2,629,800 s exactly
const pad2 = n => String( n ).padStart( 2, '0' );

/** Ship clock rate as a fraction of Earth's, at speed beta = v/c. */
export function shipRate( beta ) { return Math.sqrt( Math.max( 0, 1 - beta * beta ) ); }

export function createClocks( from ) {

	return {
		earthYr: from?.earthYr ?? 0,
		shipYr: from?.shipYr ?? 0,
		beta: from?.beta ?? 0, // the ship's speed as a fraction of c
		get rate() { return shipRate( this.beta ); },
		/** Let Earth's clock run for `earthYears`; the ship's runs at its rate. */
		advance( earthYears ) { this.earthYr += earthYears; this.shipYr += earthYears * shipRate( this.beta ); },
		tickSeconds( s ) { this.advance( s / SEC_PER_YEAR ); },
		snapshot() { return { earthYr: this.earthYr, shipYr: this.shipYr, beta: this.beta }; }
	};

}

/** Years as "13 y 4 mo 0 d" and a time of day "00:00:00", counted in whole seconds so nothing rolls over oddly. */
export function fmtYMD( years ) {

	let s = Math.max( 0, Math.floor( years * SEC_PER_YEAR + 1e-6 ) );
	const y = Math.floor( s / SEC_PER_YEAR ); s -= y * SEC_PER_YEAR;
	const mo = Math.floor( s / SEC_PER_MONTH ); s -= mo * SEC_PER_MONTH;
	const d = Math.floor( s / 86400 ); s -= d * 86400;
	const h = Math.floor( s / 3600 ), m = Math.floor( ( s % 3600 ) / 60 ), sec = Math.floor( s % 60 );
	return { date: `${ y } y ${ mo } mo ${ d } d`, time: `${ pad2( h ) }:${ pad2( m ) }:${ pad2( sec ) }` };

}

/** Everything both clock displays (the HUD block and the wall clocks) show, as text. */
export function clockText( c ) {

	const ship = fmtYMD( c.shipYr ), earth = fmtYMD( c.earthYr );
	return {
		ship: { who: 'Ship', date: ship.date, time: ship.time, years: `${ fmt( c.shipYr, 2 ) } yr`, rate: `rate ${ fmt( c.rate, 3 ) } (no unit)` },
		earth: { who: 'Earth', date: earth.date, time: earth.time, years: `${ fmt( c.earthYr, 2 ) } yr`, rate: 'rate 1, the reference' }
	};

}

// The one leg at the reference (seed 0) values, until build step 2 brings the seed function:
// Earth's clock for the trip is the leg ÷ the cruise speed, and the ship's runs at √(1 − 0.90²) of it.
export function referenceLeg() {

	const ly = K.per_student.leg_light_years.reference, beta = K.game.cruise_speed_c;
	const earth = ly / beta;
	return { lightYears: ly, beta, earthYr: earth, shipYr: earth * shipRate( beta ) };

}
