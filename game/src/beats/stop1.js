// Stop 1: approach (handoff section 8). A spectrum is wrong until the ship's own speed is taken out of it, and the
// student measures that speed from the star's light.
//
//   comms (radio A3)  ->  aim at the star, then at a pale basin  ->  first look at the raw IR band  ->
//   drag the sodium pair onto its rest marks (the IR band walks with it)  ->  the factor  ->  the speed  ->
//   the compound from the corrected band  ->  the insertion burn  ->  card 1  ->  the Webb card  ->  transfer
//
// Mistakes (handoff 7.2): naming an ester from the raw spectrum is logged and costs nothing; a wrong compound after
// the correction costs 1 unit each (a second exposure); a factor outside its range is used for the insertion burn,
// which leaves a lopsided orbit, and the correction burn costs 1 unit. The aims and the drag are hands-on actions:
// outlined after 20 s, done by themselves after 30 s.

import { SCRIPT, IR_NMR, ATOMIC } from '../data.js';
import { STOP1 } from '../skygeo.js';
import { numberQuestion, singlePick, multipleChoice } from '../widgets.js';
import { irChart, visChart } from '../spectra.js';

const CANDIDATES = IR_NMR.stop1_ir.candidates;
const BAND = { depth: 0.88, width: 22 }; // how the strongest band is drawn (not a measurement)

export function createStop1( ctx ) {

	const { G, T, el } = ctx;
	const m = () => G.m;
	const st = {
		comms: false, star: false, basin: false, look: {}, f: 1, snapped: false,
		factor: {}, factorOk: null, speed: {}, compound: { crossed: [] }, burned: false, pinned: false, cardShown: false
	};
	let chart = null; // the visible spectrograph's chart, while its panel is open

	const KETONE = m()[ 'stop1' ][ 'corrected_band_cm-1' ]; // 1715 cm⁻¹, the ketone value (data/constants.json)
	const snapF = () => m().stop1.sodium_rest_nm[ 0 ] / m().stop1.sodium_seen_nm[ 0 ];
	// the strongest IR band as the instrument shows it: 1715 cm⁻¹ times the Doppler factor, divided by the factor applied
	const band = () => st.snapped ? KETONE : KETONE * ctx.fctx.derived.doppler_factor / st.f;

	// ---------------------------------------------------------------- aiming through the window

	function nextAim() {

		if ( ! st.star ) ctx.startHandsOn( 'star', () => aimResult( 'star', true ) );
		else if ( ! st.basin ) ctx.startHandsOn( 'basin', () => aimResult( 'basin', true ) );

	}

	/** The student took a reading along `dir` (from the 3D window or the Flat still). Returns what was hit. */
	function aim( dir ) {

		const hit = STOP1.hit( dir );
		aimResult( hit, false );
		return hit;

	}

	function aimResult( hit, auto ) {

		if ( hit === 'star' || hit === 'basin' ) {

			if ( st[ hit ] ) { ctx.toast( T( `stop1.aim.again_${ hit }` ) ); return; }
			st[ hit ] = true;
			ctx.stopHandsOn( hit );
			ctx.log( 'note', auto ? `The spectrographs locked onto the ${ hit === 'star' ? 'star' : 'basin' } after 30 s` : `Aimed at the ${ hit === 'star' ? 'star' : 'pale basin' }` );
			ctx.audio.chime( true );
			ctx.toast( T( auto ? `stop1.aim.auto_${ hit }` : `stop1.aim.${ hit }` ), 4000 );
			nextAim();
			ctx.refresh();

		} else if ( hit === 'rock' ) ctx.toast( SCRIPT.console_lines.find( l => l.id === 'stop1.bare_rock' ).text, 4000 );
		else ctx.toast( T( 'stop1.aim.nothing' ) );

	}

	// ---------------------------------------------------------------- the end of the stop

	function maybeFinish() {

		if ( st.burned || ! st.compound.solved || ! st.factor.done || ! st.speed.done ) return;
		st.burned = true;
		burn();

	}

	async function burn() {

		ctx.closePanel();
		G.busy = true;
		const sleep = ms => new Promise( r => setTimeout( r, ms ) );
		ctx.audio.rumble( 3, 0.3 );
		ctx.view.burn( 1 );
		await sleep( 3200 );
		if ( st.factorOk ) {

			ctx.toast( T( 'stop1.burn.good' ), 4000 );
			ctx.log( 'note', 'Orbit insertion: a clean, round orbit' );
			await sleep( 2800 ); // time to read it before the card comes out

		} else {

			ctx.view.setPulse( 1 );
			ctx.toast( T( 'stop1.burn.lopsided', st.factor.value ), 6000 );
			await sleep( 5500 );
			ctx.audio.rumble( 1.6, 0.25 );
			G.busy = false;
			ctx.mistake( { what: 'Factor outside its accepted range', recovery: T( 'stop1.burn.recovery' ) } );
			ctx.view.setPulse( 0 );
			ctx.toast( T( 'stop1.burn.correction' ), 6000 );
			await sleep( 1500 );

		}

		G.busy = false;
		ctx.cardReady( 1 );

	}

	// ---------------------------------------------------------------- consoles

	function irBands() { return [ [ band(), BAND.depth, BAND.width ] ]; }

	function visPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.star ) { b.append( el( 'p', { text: T( 'stop1.vis.no_target' ) } ) ); return; }
			b.append( el( 'p', { class: 'q', text: T( 'stop1.vis.title' ) } ) );
			const card = el( 'div', { class: 'refcard' } );
			card.append( el( 'p', { class: 'hint', text: T( 'stop1.vis.reference_note' ) } ) );
			card.append( el( 'table', { class: 'log' }, ...ATOMIC.lines.map( l => el( 'tr', {}, el( 'th', { text: l.name } ), el( 'td', { text: `${ l.shown_nm.toFixed( 2 ) } nm` } ) ) ) ) );
			b.append( el( 'details', {}, el( 'summary', { text: 'Reference card: atomic lines in vacuum' } ), card ) );

			const visHost = el( 'div' ), irHost = el( 'div' );
			let ir = null;
			if ( ! st.snapped ) b.append( el( 'p', { text: T( 'stop1.vis.drag' ) } ), el( 'p', { class: 'hint', text: T( 'stop1.vis.drag_keys' ) } ) );
			b.append( visHost );
			let slider = null;
			chart = visChart( visHost, {
				seen: m().stop1.sodium_seen_nm, rest: m().stop1.sodium_rest_nm, f: st.snapped ? snapF() : st.f, snapF: snapF(), locked: st.snapped,
				outline: ctx.handsOnOutlined( 'drag' ),
				onChange( f ) { st.f = f; ir?.draw( irBands(), [ [ band(), `${ Math.round( band() ) }` ] ] ); if ( slider ) slider.value = String( ( m().stop1.sodium_seen_nm[ 0 ] * ( f - 1 ) ).toFixed( 2 ) ); },
				onSnap: () => snapped( false )
			} );
			// Flat mode's twin of the drag: a slider under the picture of the spectrum (handoff section 5)
			if ( ctx.view.name === 'Flat' && ! st.snapped ) {

				slider = el( 'input', { type: 'range', min: '-1', max: '9', step: '0.01', value: String( ( m().stop1.sodium_seen_nm[ 0 ] * ( st.f - 1 ) ).toFixed( 2 ) ), class: 'wide-range', 'aria-label': 'Move the sodium lines (nm)' } );
				slider.addEventListener( 'input', () => chart.shiftTo( + slider.value ) );
				b.append( slider );

			}

			if ( st.basin ) { b.append( el( 'p', { class: 'hint', text: 'The frost\'s IR spectrum, tied to the same factor:' } ), irHost ); ir = irChart( irHost, { label: 'IR spectrum of the frost' } ); ir.draw( irBands(), [ [ band(), `${ Math.round( band() ) }` ] ] ); }
			if ( st.snapped ) {

				b.append( el( 'p', { class: 'done', text: T( 'stop1.vis.snapped' ) } ) );
				numberQuestion( b, {
					prompt: T( 'stop1.factor.prompt' ), note: T( 'stop1.factor.shown' ), unit: T( 'stop1.factor.unit' ), state: st.factor, once: true,
					onDone( v ) {

						const r = m().stop1.accept_doppler_factor;
						st.factorOk = v >= r[ 0 ] - 1e-9 && v <= r[ 1 ] + 1e-9;
						ctx.answer( 'The factor applied to the sodium lines', `${ v } (no unit)`, st.factorOk );
						setTimeout( () => visPanel( def ), 900 );
						return T( 'stop1.factor.logged', v );

					}
				} );
				if ( st.factor.done ) numberQuestion( b, {
					prompt: T( 'stop1.speed.prompt' ), unit: T( 'stop1.speed.unit' ), state: st.speed,
					judge: v => v > 1 ? { retry: T( 'stop1.speed.kms' ) } : { ok: v >= m().stop1.accept_speed_c[ 0 ] - 1e-9 && v <= m().stop1.accept_speed_c[ 1 ] + 1e-9, feedback: T( 'stop1.speed.feedback' ) },
					worked: T( 'stop1.speed.worked' ), rightText: `${ T( 'stop1.speed.right' ) } ${ T( 'stop1.speed.confirmed' ) }`,
					onMiss: v => ctx.answer( 'The closing speed', `${ v } c`, false ),
					onDone( v, ok ) { if ( ok ) ctx.answer( 'The closing speed', `${ v } c`, true ); ctx.toast( T( 'stop1.speed.confirmed' ), 4500 ); ctx.refresh(); maybeFinish(); }
				} );

			} else ctx.startHandsOn( 'drag', () => chart?.snap() ?? snapped( true ), { panel: 'vis', onOutline: on => chart?.outline( on ) } );
			ctx.linksFor( b, 'stop1', 'visible spectrograph' );

		}, { id: 'vis', wide: true, onClose: () => { chart = null; } } );

	}

	function snapped( auto ) {

		if ( st.snapped ) return;
		st.snapped = true; st.f = snapF();
		ctx.stopHandsOn( 'drag' );
		ctx.log( 'note', auto ? 'The sodium lines were set on their rest marks after 30 s' : 'Dragged the sodium lines onto their rest marks' );
		ctx.audio.chime( true );
		ctx.toast( T( auto ? 'stop1.vis.auto' : 'stop1.vis.snapped' ), 4000 );
		ctx.refresh();
		if ( ctx.panelId() === 'vis' ) setTimeout( () => visPanel( { label: 'Visible spectrograph' } ), 600 );

	}

	function irPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.basin ) { b.append( el( 'p', { text: T( 'stop1.ir.no_sample' ) } ) ); return; }
			b.append( el( 'p', { class: 'q', text: st.snapped ? T( 'stop1.ir.corrected' ) : T( 'stop1.ir.raw' ) } ) );
			const host = el( 'div' );
			b.append( host );
			irChart( host, { label: 'IR spectrum of the frost' } ).draw( irBands(), [ [ band(), `${ Math.round( band() ) }` ] ] );
			b.append( el( 'p', { class: 'hint', text: T( 'stop1.ir.draft' ) } ) );
			const fl = FEEDBACK_FIRST_LOOK( T );
			if ( ! st.snapped && ! st.look.picked ) {

				singlePick( b, { prompt: T( 'stop1.first_look.prompt' ), choices: fl.choices, reasons: fl.reasons, state: st.look, onPick( c ) {

					ctx.answer( 'First look at the raw band: the functional group', c, null );
					if ( c === 'Ester' ) ctx.mistake( { what: 'Named an ester from the raw spectrum', recovery: 'None needed', cost: 0 } );
					ctx.refresh();

				} } );

			} else if ( ! st.snapped ) {

				singlePick( b, { prompt: T( 'stop1.first_look.prompt' ), choices: fl.choices, reasons: fl.reasons, state: st.look } );
				b.append( el( 'p', { text: T( 'stop1.compound.need_drag' ) } ) );

			} else {

				const order = m().order[ 'stop1.compound' ];
				const name = id => CANDIDATES[ id ].name;
				const reasons = Object.fromEntries( order.map( id => [ name( id ), T( `stop1.compound.reasons.${ id }` ) ] ) );
				multipleChoice( b, {
					prompt: T( 'stop1.compound.prompt' ), choices: order.map( name ), answer: name( IR_NMR.stop1_ir.correct ), reasons, state: st.compound,
					onPick( c, ok ) {

						ctx.answer( 'The compound in the frost', c, ok );
						if ( ! ok ) ctx.mistake( { what: `Wrong compound after the correction: ${ c }`, recovery: T( 'stop1.compound.recovery' ) } );
						if ( ok ) { ctx.refresh(); setTimeout( maybeFinish, 1800 ); }

					}
				} );

			}

			ctx.linksFor( b, 'stop1', 'IR spectrograph' );

		}, { id: 'ir', wide: true } );

	}

	function commsPanel( def ) {

		const first = ! st.comms;
		st.comms = true;
		ctx.openPanel( def.label, b => {

			b.append( el( 'p', { text: ctx.fill( SCRIPT.console_lines.find( l => l.id === 'stop1.comms' ).text ) } ) );
			const a3 = SCRIPT.radio.find( r => r.id === 'A3' );
			b.append( el( 'blockquote', { text: a3.text } ) );

		}, { id: 'comms' } );
		if ( first ) { ctx.radio( 'A3' ); ctx.log( 'note', 'Opened the newest message from Earth' ); ctx.refresh(); }

	}

	// ---------------------------------------------------------------- what to do next

	function objective() {

		const o = k => T( `stop1.objective.${ k }` );
		if ( st.pinned ) return o( 'transfer' );
		if ( st.burned ) return o( 'pin' );
		if ( ! st.comms && ! st.star ) return `${ o( 'comms' ) } ${ o( 'aim_star' ) }`;
		if ( ! st.star ) return o( 'aim_star' );
		if ( ! st.basin ) return o( 'aim_basin' );
		if ( ! st.look.picked && ! st.snapped ) return o( 'first_look' );
		if ( ! st.snapped ) return o( 'drag' );
		if ( ! st.factor.done ) return o( 'factor' );
		if ( ! st.speed.done ) return o( 'speed' );
		return o( 'compound' );

	}

	return {
		start() { ctx.view.setSpeed( 0 ); nextAim(); },
		aim,
		get aimDone() { return st.star && st.basin; },
		objective,
		// for the automated tests of later steps: play Stop 1 through with the right answers (the factor may be wrong)
		debug: {
			solve( { factor = null } = {} ) {

				aimResult( 'star', false ); aimResult( 'basin', false );
				st.look.picked = 'Ketone'; snapped( false );
				const v = factor ?? m().stop1.doppler_factor;
				const r = m().stop1.accept_doppler_factor;
				Object.assign( st.factor, { done: true, value: v } ); st.factorOk = v >= r[ 0 ] - 1e-9 && v <= r[ 1 ] + 1e-9;
				Object.assign( st.speed, { done: true, value: m().stop1.closing_speed_c } );
				st.compound.solved = true;
				ctx.closePanel();
				maybeFinish();

			}
		},
		onPinned( stop ) { if ( stop === 1 ) { st.pinned = true; ctx.missionCard( 'stop1.webb' ); ctx.refresh(); } },
		state: st,
		handlers: {
			comms: commsPanel,
			window() { ctx.view.aim(); },
			vis: visPanel,
			ir: irPanel,
			nav( def ) {

				ctx.openPanel( def.label, b => {

					b.append( el( 'p', { text: st.speed.done ? T( 'stop1.speed.confirmed' ) : T( 'stop1.speed.pending' ) } ) );
					if ( st.pinned ) b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'go', text: 'Transfer burn: go on to Stop 2: Plume moon', onclick: () => ctx.advance() } ) ) );
					else b.append( el( 'p', { class: 'hint', text: objective() } ) );

				}, { id: 'nav' } );

			}
		}
	};

}

// the first look's four choices and the reason shown for each, from data/feedback.json
function FEEDBACK_FIRST_LOOK( T ) {

	const choices = T.raw( 'stop1.first_look.choices' );
	return { choices, reasons: Object.fromEntries( choices.map( c => [ c, T( `stop1.first_look.reasons.${ c }` ) ] ) ) };

}
