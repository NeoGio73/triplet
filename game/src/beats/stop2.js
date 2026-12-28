// Stop 2: the plume moon (handoff section 8).
//
//   the period (Kepler's third law) books the pass  ->  aim the probe at the moon  ->  the pass, on the probe's camera
//   ->  the collector cartridge, carried from the probe bay to the GC-MS  ->  three grains: the molecular ion, odd or
//   even, the tallest peak, then the compound  ->  card 2  ->  the Cassini card  ->  the burn back to the rocky planet
//
// Mistakes (handoff 7.2): a period outside its range books the pass at the wrong time; the probe crosses a thin plume,
// and the student reads the noisy spectra (every peak under 10% lost) or waits one orbit for a clean pass (1 unit, and
// one period on both clocks). A wrong compound costs 1 unit (re-run the grain). The other prompts cost nothing: the
// first miss shows the feedback, the second the worked answer. The aim and the carry follow the 20 s / 30 s rule.

import { FEEDBACK, K, MS, sci, say } from '../data.js';
import { STOP2 } from '../skygeo.js';
import { numberQuestion, multipleChoice } from '../widgets.js';
import { msChart } from '../spectra.js';
import { playPass } from '../probecam.js';

const NOISE = K.game.stop2.noise_floor_percent;
const PASS_S = K.game.stop2.probe_camera_pass_s;
// each grain's compound: the one data/mass_spectra.json marks as that grain's answer
const GRAIN = Object.fromEntries( [ 'A', 'B', 'C' ].map( g => [ g, Object.keys( MS ).find( k => MS[ k ].role === `grain ${ g }, correct` ) ] ) );

export function createStop2( ctx ) {

	const { G, T, el } = ctx;
	const m = () => G.m;
	const W = FEEDBACK.stop2.grains;
	const st = {
		period: {}, periodOk: null, launched: false, pass: null, choice: null, noisy: false, loaded: false,
		grains: Object.fromEntries( [ 'A', 'B', 'C' ].map( g => [ g, { ion: {}, parity: { crossed: [] }, tallest: {}, compound: { crossed: [] } } ] ) ),
		pinned: false
	};
	let cam = null;

	// ---------------------------------------------------------------- the period books the pass

	function periodPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( st.pinned ) {

				b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'go', text: 'Burn back to the rocky planet: go on to Stop 3: The dry lake bed', onclick: () => ctx.advance() } ) ) );
				return;

			}

			numberQuestion( b, {
				prompt: T( 'stop2.period.prompt' ),
				note: T( 'stop2.period.note', { giant: sci( K.game.giant_mass_kg, 1 ), G: sci( K.physics.G_m3_per_kg_s2, 3 ) } ),
				unit: T( 'stop2.period.unit' ), state: st.period, once: true,
				judge: v => v > 1000 ? { retry: T( 'stop2.period.seconds' ) } : {},
				onDone( v ) {

					const r = m().stop2.accept_period_h;
					st.periodOk = v >= r[ 0 ] - 1e-9 && v <= r[ 1 ] + 1e-9;
					ctx.answer( 'The moon\'s orbital period, to book the pass', `${ v } h`, st.periodOk );
					ctx.startHandsOn( 'moon', () => launch( true ) );
					ctx.refresh();
					return T( 'stop2.period.logged', v );

				}
			} );
			ctx.linksFor( b, 'stop2', 'navigation console' );

		}, { id: 'nav' } );

	}

	// ---------------------------------------------------------------- the aim sends the probe

	function aim( dir ) {

		const hit = STOP2.hit( dir );
		if ( hit === 'moon' ) launch( false );
		else ctx.toast( T( hit === 'giant' ? 'stop2.aim.giant' : 'stop2.aim.nothing' ) );
		return hit;

	}

	function launch( auto ) {

		if ( st.launched ) { ctx.toast( T( 'stop2.aim.again' ) ); return; }
		st.launched = true;
		ctx.stopHandsOn( 'moon' );
		ctx.log( 'note', auto ? 'The probe locked onto the moon after 30 s' : 'Aimed the probe at the moon' );
		ctx.audio.rumble( 1.4, 0.2 );
		ctx.toast( T( auto ? 'stop2.aim.auto' : 'stop2.aim.moon' ), 3500 );
		// the window confirms the timing: a full plume near the far point of the orbit, a thin one elsewhere
		ctx.view.setPlume( st.periodOk ? 1 : 0.15 );
		setTimeout( () => startPass( !! st.periodOk ), 1800 );
		ctx.refresh();

	}

	// ---------------------------------------------------------------- the pass, through the probe's camera

	function startPass( thick ) {

		const k = K.game.stop2;
		st.pass = { startedAt: performance.now(), thick, seconds: PASS_S, total: thick ? k.grains_clean_pass : k.grains_thin_pass, done: false };
		clearTimeout( st.passTimer );
		st.passTimer = setTimeout( passDone, PASS_S * 1000 );
		if ( ! ctx.panelId() ) camPanel(); // show it at once unless the student is busy at a console
		ctx.refresh();

	}

	function passDone() {

		if ( ! st.pass || st.pass.done ) return;
		clearTimeout( st.passTimer );
		st.pass.done = true;
		ctx.log( 'note', st.pass.thick ? 'A clean pass through the full plume' : 'The probe crossed a thin plume' );
		if ( st.pass.thick ) { ctx.toast( T( 'stop2.pass.clean' ), 4500 ); cartridgeHome(); } else {

			ctx.toast( ctx.fill( ctx.scriptLine( 'stop2.thin_plume' ) ), 7000 );
			if ( ctx.panelId() === 'probes' ) camPanel();

		}

		ctx.refresh();

	}

	function choose( which ) {

		if ( st.choice ) return;
		st.choice = which;
		if ( which === 'noisy' ) {

			st.noisy = true;
			ctx.mistake( { what: 'Period outside its accepted range', recovery: T( 'stop2.pass.recovery_noisy' ), cost: 0 } );
			ctx.closePanel();
			cartridgeHome();

		} else {

			ctx.mistake( { what: 'Period outside its accepted range', recovery: T( 'stop2.pass.recovery_wait' ) } );
			ctx.closePanel();
			ctx.toast( T( 'stop2.pass.waiting' ), 3000 );
			G.busy = true;
			ctx.view.setPlume( 1 );
			ctx.wait( m().stop2.wait_one_orbit_h ).then( () => { G.busy = false; startPass( true ); } );

		}

	}

	function cartridgeHome() {

		const s = FEEDBACK.stop2.sample;
		ctx.sampleArrives( { item: s.item, dest: 'gcms', destName: s.dest, onLoaded() { st.loaded = true; ctx.toast( s.seated, 3500 ); ctx.refresh(); } } );

	}

	function camPanel() {

		ctx.openPanel( T( 'stop2.pass.title' ), b => {

			if ( ! st.pass ) { b.append( el( 'p', { class: 'hint', text: T( 'stop2.objective.period' ) } ) ); return; }
			b.append( el( 'p', { class: 'hint', text: T( 'stop2.pass.watching' ) } ) );
			const c = el( 'canvas', { role: 'img', width: '640', height: '360', class: 'still', 'aria-label': 'The probe camera' } );
			b.append( c );
			cam?.stop();
			cam = playPass( c, { ...st.pass, label: T( 'stop2.pass.count' ), unit: T( 'stop2.pass.unit' ), stills: ctx.view.name === 'Flat' } ); // Flat: a still with the grain count
			if ( st.pass.done && ! st.pass.thick && ! st.choice ) {

				b.append( el( 'p', { text: ctx.fill( ctx.scriptLine( 'stop2.thin_plume' ) ) } ) );
				b.append( el( 'div', { class: 'actions' },
					el( 'button', { class: 'primary', 'data-act': 'noisy', text: T( 'stop2.pass.read_noisy' ), onclick: () => choose( 'noisy' ) } ),
					el( 'button', { class: 'btn ghost', 'data-act': 'wait', text: T( 'stop2.pass.wait' ), onclick: () => choose( 'wait' ) } ) ) );

			} else if ( st.pass.done && st.pass.thick ) b.append( el( 'p', { class: 'done', text: T( 'stop2.pass.clean' ) } ) );

		}, { id: 'probes', wide: true, onClose: () => { cam?.stop(); cam = null; } } );

	}

	// ---------------------------------------------------------------- the three grains on the GC-MS

	function grainPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.loaded ) { b.append( el( 'p', { text: T( 'stop2.objective.carry' ) } ) ); return; }
			if ( st.noisy ) b.append( el( 'p', { class: 'hint', text: T( 'stop2.grains.noisy' ) } ) );
			m().order[ 'stop2.grains' ].forEach( ( g, i ) => grain( b, g, i + 1 ) );
			ctx.linksFor( b, 'stop2', 'GC-MS' );

		}, { id: 'gcms', wide: true } );

	}

	function grain( body, g, n ) {

		const id = GRAIN[ g ], c = MS[ id ], gs = st.grains[ g ];
		const M = c.molecular_ion_mz, pct = c.molecular_ion_percent, tallest = c.tallest_peak_mz;
		const lost = st.noisy && pct < NOISE;
		const v = { M, pct, tallest, grain: n };
		const sec = el( 'section', { class: 'grain', 'data-grain': g } );
		sec.append( el( 'h3', { text: `Grain ${ n }` } ) );
		const host = el( 'div' );
		sec.append( host );
		msChart( host, { peaks: c.peaks, label: `Mass spectrum of grain ${ n }`, noiseFloor: st.noisy ? NOISE : 0, seed: n * 7919 } );
		body.append( sec );
		const again = () => grainPanel( { label: 'GC-MS' } );

		numberQuestion( sec, {
			prompt: W.ion_prompt, state: gs.ion,
			judge: x => x === M ? { ok: true } : { ok: false, feedback: W.ion_feedback },
			rightText: say( W.ion_right, G.fctx, v ), worked: say( lost ? W.ion_worked_lost : W.ion_worked, G.fctx, v ),
			alt: { label: W.ion_not_visible, judge: () => lost ? { ok: true, rightText: say( W.ion_right_lost, G.fctx, v ) } : { ok: false, feedback: W.ion_visible } },
			onMiss: x => ctx.answer( `Grain ${ n }: the molecular ion`, x, false ),
			onDone: ( x, ok ) => { if ( ok ) ctx.answer( `Grain ${ n }: the molecular ion`, x, true ); setTimeout( again, 500 ); }
		} );
		if ( ! gs.ion.done ) return;

		const parity = M % 2 ? 'Odd' : 'Even';
		const choices = st.noisy ? W.parity : W.parity.slice( 0, 2 );
		const R = W.parity_reasons;
		const reasons = {
			Odd: parity === 'Odd' ? R.Odd : say( R.wrong_odd, G.fctx, v ),
			Even: parity === 'Even' ? R.Even : say( R.wrong_even, G.fctx, v ),
			'Cannot tell': lost ? R[ 'Cannot tell' ] : say( R.wrong_cannot, G.fctx, v )
		};
		multipleChoice( sec, { prompt: W.parity_prompt, choices, answer: lost ? [ parity, 'Cannot tell' ] : parity, reasons, state: gs.parity, onPick( ch, ok ) { ctx.answer( `Grain ${ n }: odd or even`, ch, ok ); if ( ok ) setTimeout( again, 500 ); } } );
		if ( ! gs.parity.solved ) return;

		numberQuestion( sec, {
			prompt: W.tallest_prompt, state: gs.tallest,
			judge: x => x === tallest ? { ok: true } : { ok: false, feedback: W.tallest_feedback },
			rightText: 'Right.', worked: say( W.tallest_worked, G.fctx, v ),
			onMiss: x => ctx.answer( `Grain ${ n }: the tallest peak`, x, false ),
			onDone: ( x, ok ) => { if ( ok ) ctx.answer( `Grain ${ n }: the tallest peak`, x, true ); setTimeout( again, 500 ); }
		} );
		if ( ! gs.tallest.done ) return;

		const order = m().order[ `stop2.grain${ g }` ];
		const name = k => MS[ k ].name;
		multipleChoice( sec, {
			prompt: say( W.compound_prompt, G.fctx, v ), choices: order.map( name ), answer: name( id ),
			reasons: Object.fromEntries( order.map( k => [ name( k ), ctx.fill( W.reasons[ k ] ) ] ) ), state: gs.compound,
			onPick( ch, ok ) {

				ctx.answer( `Grain ${ n }: the compound`, ch, ok );
				if ( ! ok ) ctx.mistake( { what: `Grain ${ n }: wrong compound, ${ ch }`, recovery: W.recovery } );
				else { ctx.refresh(); if ( [ 'A', 'B', 'C' ].every( x => st.grains[ x ].compound.solved ) ) setTimeout( () => { ctx.closePanel(); ctx.toast( W.done ); ctx.cardReady( 2 ); }, 1800 ); }

			}
		} );

	}

	// ---------------------------------------------------------------- what to do next

	function objective() {

		const o = k => T( `stop2.objective.${ k }` );
		if ( st.pinned ) return o( 'transfer' );
		if ( ! st.period.done ) return o( 'period' );
		if ( ! st.launched ) return o( 'aim' );
		if ( st.pass && ! st.pass.done ) return o( 'pass' );
		if ( st.pass?.done && ! st.pass.thick && ! st.choice ) return o( 'choose' );
		if ( ! st.loaded ) return o( 'carry' );
		return o( 'grains' );

	}

	return {
		start() { ctx.view.setPlume( 0.6 ); },
		aim,
		get aimDone() { return st.launched; },
		aimStart: STOP2.moon.dir,
		aimWords: FEEDBACK.stop2.aim,
		objective,
		state: st,
		onPinned( stop ) { if ( stop === 2 ) { st.pinned = true; ctx.missionCard( 'stop2.cassini' ); ctx.refresh(); } },
		handlers: {
			nav: periodPanel,
			window() { if ( ! st.period.done ) ctx.toast( T( 'stop2.aim.need_period' ) ); else if ( st.launched ) ctx.toast( T( 'stop2.aim.again' ) ); else ctx.view.aim(); },
			probes: camPanel,
			gcms: grainPanel
		},
		// for the automated tests of later steps: play Stop 2 through with the right answers
		debug: {
			solve() {

				const r = m().stop2;
				Object.assign( st.period, { done: true, value: r.period_h } ); st.periodOk = true;
				st.launched = true; st.pass = { startedAt: 0, thick: true, seconds: 0, total: 0, done: true };
				st.loaded = true;
				for ( const g of [ 'A', 'B', 'C' ] ) { const gs = st.grains[ g ]; gs.ion.done = gs.tallest.done = true; gs.parity.solved = gs.compound.solved = true; }
				ctx.closePanel();
				ctx.cardReady( 2 );

			},
			skipPass() { if ( st.pass && ! st.pass.done ) { st.pass.startedAt -= PASS_S * 1000; passDone(); } }
		}
	};

}
