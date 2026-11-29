// Departure (handoff section 8): the throttle, the ship-clock question, and the cruise.
//
// The student pushes the lever from rest to 0.90 c; the sky and both clocks answer it as it moves. At 0.90 c it
// latches. Navigation then shows the leg and Earth's clock for the trip, and asks for the ship's clock. A miss here is
// a free retry (the tutorial): the first miss shows the feedback written for it, the second the worked answer
// (handoff 7.2). Then radio A2, and the cruise as a time-lapse. The throttle is a hands-on action: it is outlined
// after 20 s and pushes itself after 30 s.

import { FEEDBACK, SCRIPT, K } from '../data.js';
import { skyAtSpeed } from '../skygeo.js';
import { numberQuestion } from '../widgets.js';

const CRUISE = K.game.cruise_speed_c;

/** The readouts beside the throttle, as [label, value] pairs (the same in 3D and Flat mode). */
export function throttleReadout( beta ) {

	const t = FEEDBACK.departure.throttle, s = skyAtSpeed( beta );
	return [
		[ t.lever, `${ beta.toFixed( 2 ) } c` ],
		[ t.rate, `${ s.rate.toFixed( 3 ) } (no unit)` ],
		[ t.half, `${ s.halfWithinDeg.toFixed( 1 ) }° of the bow` ],
		[ t.colour, `${ s.bowFactor.toFixed( 2 ) } (no unit)` ]
	];

}

export function createDeparture( ctx ) {

	const { G, T, el } = ctx;
	const st = { lever: 0, latched: false, task: {}, answered: false };

	function lever( beta ) {

		if ( st.latched || G.busy ) return st.lever;
		st.lever = Math.max( 0, Math.min( CRUISE, beta ) );
		G.clocks.beta = st.lever;
		ctx.view.setSpeed( st.lever );
		if ( st.lever >= CRUISE - 1e-9 ) latch( false );
		return st.lever;

	}

	function latch( auto ) {

		if ( st.latched ) return;
		st.latched = true;
		st.lever = CRUISE; G.clocks.beta = CRUISE; ctx.view.setSpeed( CRUISE );
		ctx.stopHandsOn( 'throttle' );
		ctx.log( 'note', auto ? 'The throttle pushed itself to 0.90 c after 30 s' : 'Throttle pushed to 0.90 c' );
		ctx.audio.chime( true );
		ctx.toast( T( auto ? 'departure.throttle.auto' : 'departure.throttle.latched' ), 4000 );
		ctx.view.throttleDone?.();
		ctx.refresh();

	}

	// 30 s without the lever at 0.90 c: it moves there by itself, smoothly, so the sky still shows the change
	function autoPush() {

		const b0 = st.lever, t0 = performance.now();
		const step = () => {

			if ( st.latched ) return;
			const k = Math.min( 1, ( performance.now() - t0 ) / 2500 );
			st.lever = b0 + ( CRUISE - b0 ) * k * k * ( 3 - 2 * k ); G.clocks.beta = st.lever; ctx.view.setSpeed( st.lever );
			if ( k < 1 ) requestAnimationFrame( step ); else latch( true );

		};

		step();

	}

	const m = () => G.m, rangeOk = ( v, r ) => v >= r[ 0 ] - 1e-9 && v <= r[ 1 ] + 1e-9;

	function judge( v ) {

		const d = m().departure;
		if ( rangeOk( v, d.accept_ship_one_way_yr ) ) return { ok: true };
		if ( Math.abs( v - ctx.fctx.derived.earth_one_way_yr ) < 0.06 || v === d.earth_one_way_yr ) return { ok: false, feedback: T( 'departure.nav.feedback_earth' ) };
		if ( rangeOk( v, d.feedback_divided_yr ) ) return { ok: false, feedback: T( 'departure.nav.feedback_divided' ) };
		return { ok: false, feedback: T( 'departure.nav.feedback_formula' ) };

	}

	async function cruise() {

		ctx.closePanel();
		ctx.radio( 'A2' );
		await ctx.leg(); // the time-lapse: both clocks spin, the ship's at the cruise rate
		ctx.toast( ctx.fill( SCRIPT.console_lines.find( l => l.id === 'departure.reply_delay' ).text ), 5000 );
		ctx.next();

	}

	return {
		start() {

			ctx.view.setSpeed( 0 );
			ctx.startHandsOn( 'throttle', autoPush );

		},
		lever,
		get leverValue() { return st.lever; },
		get latched() { return st.latched; },
		objective() { return st.latched ? T( 'departure.objective.nav' ) : T( 'departure.objective.throttle' ); },
		// for the automated tests of later steps: play Departure through with the right answers
		debug: { solve() { lever( CRUISE ); ctx.answer( 'Ship-clock time for the trip', `${ G.m.departure.ship_one_way_yr } yr`, true ); st.task.done = true; st.answered = true; cruise(); } },
		handlers: {

			throttle() { if ( st.latched ) ctx.toast( T( 'departure.throttle.done' ) ); else ctx.view.throttle(); },

			nav( def ) {

				ctx.openPanel( def.label, b => {

					b.append( el( 'p', { text: T( 'departure.nav.leg' ) } ) );
					if ( ! st.latched ) b.append( el( 'p', { class: 'hint', text: T( 'departure.nav.need_throttle' ) } ) );
					else numberQuestion( b, {
						prompt: T( 'departure.nav.prompt' ), unit: T( 'departure.nav.unit' ), state: st.task, judge,
						worked: T( 'departure.nav.worked' ), rightText: T( 'departure.nav.right' ),
						onMiss: v => ctx.answer( 'Ship-clock time for the trip', `${ v } yr`, false ),
						onDone( v, ok ) {

							if ( ok ) ctx.answer( 'Ship-clock time for the trip', `${ v } yr`, true );
							st.answered = true;
							setTimeout( cruise, 2200 );

						}
					} );
					ctx.linksFor( b, 'departure', 'navigation console' );

				}, { id: 'nav' } );

			}

		}
	};

}
