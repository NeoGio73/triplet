// Stop 5: the dark companion (handoff section 8). The shift runs the opposite way from Stop 1, toward lower
// wavenumber.
//
//   the search: sweep the star field through the window for the stars smeared into arcs, and lock on  ->  release the
//   beacon and watch it fall for about a minute (65.6 s on its own clock)  ->  the burst, replayed 100 times slower:
//   the flashes spread apart and redden until they leave the visible  ->  the first IR spectrum: still polystyrene?
//   ->  stretch it back onto the rest marks (0.900)  ->  r = 100 rₛ  ->  the last reading (0.684)  ->  r = 10.0 rₛ,
//   the clock rate there, and why the signal ends  ->  card 5  ->  the Gaia BH1 card  ->  the burn for home
//
// Mistakes (handoff 7.2): a wrong first reading, the factor or the distance from it, loses that reading as the beacon
// falls on; the middle reading is used instead (25 rₛ, bands at 2421, 2280 and 1281 cm⁻¹, factor 0.800), and no
// reserve is spent. The film question, the middle and the last distance cost nothing (feedback, then the worked
// answer). The search and the stretches are hands-on: outlined after 20 s, done by themselves after 30 s.
//
// For a beacon falling freely from far away: received ÷ sent = 1 − √(rₛ/r), its speed is √(rₛ/r) c, its clock runs
// at 1 − rₛ/r of the ship's, and on its own clock r^(3/2) falls as r₀^(3/2) − (3/2) c √rₛ τ.

import { FEEDBACK, K, say, fmt } from '../data.js';
import { STOP5, WORLD_DIR, turn } from '../skygeo.js';
import { numberQuestion, multipleChoice } from '../widgets.js';
import { stretchChart } from '../spectra.js';

const P = K.game.stop5;
const REST = P[ 'polystyrene_rest_cm-1' ];
const RS_KM = P.schwarzschild_radius_shown_km;
const C_KM = K.physics.c_km_per_s;
const FALL_S = ( 2 / 3 ) * ( P.ship_orbit_in_rs * RS_KM ) ** 1.5 / ( C_KM * Math.sqrt( RS_KM ) ); // 65.6 s on the beacon's clock
const MIDDLE = ( () => { const r = P.middle_reading_in_rs, f = 1 - Math.sqrt( 1 / r ); return { r, f, bands: REST.map( v => Math.round( v * f ) ), km: r * RS_KM, v: Math.sqrt( 1 / r ), accept: [ K.accepted_ranges_at_seed_0.fixed.beacon_middle_reading_rs.low, K.accepted_ranges_at_seed_0.fixed.beacon_middle_reading_rs.high ] }; } )();

/** The colour of light at `nm` (an approximation good enough for a screen), or null outside what the eye sees. */
export function wavelengthRGB( nm ) {

	if ( nm < 380 || nm > 700 + 1e-9 ) return null;
	let r = 0, g = 0, b = 0;
	if ( nm < 440 ) { r = ( 440 - nm ) / 60; b = 1; } else if ( nm < 490 ) { g = ( nm - 440 ) / 50; b = 1; } else if ( nm < 510 ) { g = 1; b = ( 510 - nm ) / 20; } else if ( nm < 580 ) { r = ( nm - 510 ) / 70; g = 1; } else if ( nm < 645 ) { r = 1; g = ( 645 - nm ) / 65; } else r = 1;
	const k = nm > 680 ? 0.3 + 0.7 * ( 700 - nm ) / 20 : 1; // the eye loses the deep red
	return [ r, g, b ].map( v => Math.round( 255 * Math.pow( v * k, 0.8 ) ) );

}

/** The burst: every strobe flash sent between the first and the last reading, as the replay shows it. */
export function burst( rFirst, rLast ) {

	const out = [], k = 1.5 * C_KM * Math.sqrt( RS_KM );
	let t = 0;
	for ( let i = 0; ; i ++ ) {

		const tau = i * P.strobe_period_ms / 1000, r = ( ( rFirst * RS_KM ) ** 1.5 - k * tau ) ** ( 2 / 3 ) / RS_KM;
		if ( ! ( r >= rLast - 1e-9 ) ) break;
		const factor = 1 - Math.sqrt( 1 / r ), spacing = P.strobe_period_ms / 1000 * P.replay_slowdown / factor;
		out.push( { r, nm: P.strobe_wavelength_nm / factor, t } );
		t += spacing;

	}

	// the last reading itself: the fall speeds up so much that the last flash before it is still visible
	const fl = 1 - Math.sqrt( 1 / rLast );
	if ( out.at( - 1 ).r > rLast + 1e-6 ) out.push( { r: rLast, nm: P.strobe_wavelength_nm / fl, t } );
	return out;

}

const colourName = nm => nm > 700.5 ? 'invisible' : nm >= 699.5 ? 'the edge of what the eye sees' : nm >= 680 ? 'deep red' : nm >= 620 ? 'red' : nm >= 590 ? 'orange' : nm >= 570 ? 'yellow' : 'green';

export function createStop5( ctx ) {

	const { G, T, el } = ctx;
	const m = () => G.m;
	const F = FEEDBACK.stop5, B = F.beacon;
	const st = {
		found: false, released: false, fallT0: 0, fell: false, replayed: false, replaying: false,
		film: { crossed: [] },
		reading: 'first', // 'first', then 'middle' if the first is lost, then 'last'
		lost: false, firstDone: false, middleDone: false,
		stretch: { first: null, middle: null, last: null }, calc: { first: {}, middle: {}, last: {} },
		pinned: false
	};

	// ---------------------------------------------------------------- the search

	function aim( dir ) {

		if ( st.found ) { ctx.toast( F.search.done ); return 'done'; }
		const hit = STOP5.hit( dir );
		if ( hit !== 'arcs' ) { ctx.toast( F.search.nothing ); return null; }
		found( false );
		return hit;

	}

	function found( auto ) {

		if ( st.found ) return;
		st.found = true;
		ctx.stopHandsOn( 'arcs' );
		ctx.log( 'note', auto ? 'The window locked onto the arcs after 30 s' : 'Found the dark companion: stars smeared into arcs' );
		ctx.toast( auto ? F.search.auto : F.search.found, 5000 );
		ctx.refresh();

	}

	// ---------------------------------------------------------------- the beacon console

	const reading = () => {

		const s = m().stop5;
		if ( st.reading === 'first' ) return { key: 'first', bands: s[ 'first_bands_cm-1' ], f: s.first_factor, r: s.first_reading_rs, km: s.first_distance_km, v: s.first_speed_c, accept: s.accept_first_reading_rs };
		if ( st.reading === 'middle' ) return { key: 'middle', bands: MIDDLE.bands, f: + MIDDLE.f.toFixed( 3 ), r: MIDDLE.r, km: MIDDLE.km, v: MIDDLE.v, accept: MIDDLE.accept };
		return { key: 'last', bands: s[ 'last_bands_cm-1' ], f: s.last_factor, r: s.last_reading_rs, km: s.last_distance_km, rate: s.last_clock_rate, accept: s.accept_last_reading_rs };

	};

	let fallRaf = 0, replayTimers = [];
	function beaconPanel( def ) {

		cancelAnimationFrame( fallRaf );
		ctx.openPanel( def.label, b => {

			if ( ! st.found ) { b.append( el( 'p', { text: F.search.need_search } ) ); return; }
			b.append( el( 'p', { class: 'hint', text: say( B.orbit, G.fctx, { orbit: fmt( P.ship_orbit_in_rs, 0, { sep: true } ), orbit_km: fmt( P.ship_orbit_in_rs * RS_KM, 0, { sep: true } ) } ) } ) );
			if ( ! st.released ) { b.append( el( 'p', { class: 'hint', text: B.film_rest } ), el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'release', text: B.release, onclick: release } ) ) ); return; }

			// the fall: the beacon drops away toward the arcs, its own clock running
			const cv = el( 'canvas', { role: 'img', width: '640', height: '260', class: 'still', 'data-still': 'fall', 'aria-label': 'The beacon falling toward the dark companion' } );
			b.append( cv );
			const draw = () => {

				if ( ! cv.isConnected ) return;
				const t = st.fell ? FALL_S : Math.min( FALL_S, ( performance.now() - st.fallT0 ) / 1000 );
				fallView( cv, t / FALL_S, t );
				if ( ! st.fell ) fallRaf = requestAnimationFrame( draw );

			};

			draw();
			if ( ! st.fell ) return;
			b.append( el( 'p', { text: say( B.fell, G.fctx, { t: fmt( FALL_S, 1 ) } ) } ) );

			// the burst, replayed 100 times slower
			b.append( el( 'p', { class: 'q', text: ctx.fill( ctx.scriptLine( 'stop5.strobe' ) ) } ) );
			const strip = el( 'canvas', { role: 'img', width: '640', height: '90', class: 'strip', 'aria-label': B.strip } );
			b.append( strip, el( 'p', { class: 'hint', text: B.strip } ) );
			const flashes = burst( m().stop5.first_reading_rs, m().stop5.last_reading_rs );
			drawStrip( strip, flashes, st.replayed ? flashes.length : 0 );
			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: st.replayed ? 'choice sm' : 'primary', 'data-act': 'replay', text: st.replayed ? B.replay_again : B.replay, onclick: () => replay( strip, flashes ) } ) ) );
			if ( ! st.replayed ) return;
			const rows = m().stop5.strobe_replay_rows;
			b.append( el( 'table', { class: 'log' },
				el( 'tr', {}, ...B.rows.map( h => el( 'th', { text: h } ) ) ),
				...rows.map( r => el( 'tr', {}, el( 'td', { text: `${ fmt( r.at_rs, r.at_rs % 1 ? 1 : 0 ) } rₛ` } ), el( 'td', { text: `${ fmt( r.replay_spacing_s, 2 ) } s` } ), el( 'td', { text: `${ fmt( r.wavelength_nm, 0 ) } nm, ${ colourName( r.wavelength_nm ) }` } ) ) ) ) );

			// the first spectrum: is the film still polystyrene?
			const s = m().stop5, fb = s[ 'first_bands_cm-1' ];
			const v = { b1: fb[ 0 ], b3: fb[ 2 ], ratio: fmt( fb[ 0 ] / fb[ 2 ], 2 ) };
			const choices = B.film_choices.map( c => say( c, G.fctx, v ) );
			const reasons = Object.fromEntries( Object.entries( B.film_reasons ).map( ( [ k, t ] ) => [ say( k, G.fctx, v ), say( t, G.fctx, v ) ] ) );
			b.append( el( 'p', { class: 'hint', text: `First reading: bands at ${ fb.join( ', ' ) } cm⁻¹.` } ) );
			multipleChoice( b, { prompt: B.film_prompt, choices, answer: choices[ 0 ], reasons, state: st.film, onPick( c, ok ) { ctx.answer( 'The beacon\'s film: what is it now?', c, ok ); if ( ok ) setTimeout( () => beaconPanel( def ), 700 ); } } );
			if ( ! st.film.solved ) return;

			// the readings: first (or middle, if the first is lost), then last
			if ( st.lost ) b.append( el( 'p', { class: 'feedback bad', text: ctx.scriptLine( 'stop5.lost_reading' ) } ) );
			if ( st.firstDone || st.middleDone ) b.append( el( 'p', { class: 'done', text: st.firstDone ? doneText( 'first' ) : doneText( 'middle' ) } ) );
			const R = reading();
			if ( R.key === 'last' ) b.append( el( 'p', { class: 'q', text: say( B.last_intro, G.fctx, { b: R.bands[ 2 ] } ) } ) );
			else if ( R.key === 'middle' ) b.append( el( 'p', { class: 'hint', text: `Middle reading: bands at ${ R.bands.join( ', ' ) } cm⁻¹.` } ) );
			readingSection( b, R, def );

		}, { id: 'beacon', wide: true, onClose: () => cancelAnimationFrame( fallRaf ) } );

	}

	const doneText = key => {

		const s = m().stop5;
		if ( key === 'first' ) return say( B.calc1_right, G.fctx, { s: fmt( 1 - s.first_factor, 3 ), r: fmt( s.first_reading_rs, 0 ), km: fmt( s.first_distance_km, 0, { sep: true } ), v: fmt( s.first_speed_c, 3 ) } );
		if ( key === 'middle' ) return say( B.middle_right, G.fctx, { s: fmt( 1 - MIDDLE.f, 3 ), r: fmt( MIDDLE.r, 0 ), km: fmt( MIDDLE.km, 0, { sep: true } ), v: fmt( MIDDLE.v, 3 ) } );
		return `${ say( B.calc2_right, G.fctx, { r: fmt( s.last_reading_rs, 1 ), km: fmt( s.last_distance_km, 0, { sep: true } ), rate: fmt( s.last_clock_rate, 3 ) } ) } ${ say( B.tidal, G.fctx, { km: fmt( s.last_distance_km, 0, { sep: true } ), g: fmt( s.last_tidal_passes_g_per_m, 0, { sep: true } ) } ) }`;

	};

	function readingSection( b, R, def ) {

		const sState = st.stretch;
		b.append( el( 'p', { class: 'hint', text: B.stretch_how } ) );
		const host = el( 'div' );
		b.append( host );
		const fb = el( 'p', { class: 'feedback' } );
		const snapped = sState[ R.key ];
		const chart = stretchChart( host, { received: R.bands, rest: REST, snapF: R.f, snapCm: P[ 'stretch_snap_cm-1' ], onSnap() { ctx.stopHandsOn( 'stretch' ); } } );
		if ( snapped ) chart.snap();
		else ctx.startHandsOn( 'stretch', () => chart.snap(), { panel: 'beacon', onOutline: on => chart.outline( on ) } );
		if ( ! snapped ) {

			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', type: 'button', 'data-act': 'factor', text: B.lock, onclick: () => {

				if ( chart.locked ) { sState[ R.key ] = R.f; ctx.answer( `Beacon, ${ R.key } reading: the factor`, R.f.toFixed( 3 ), true ); beaconPanel( def ); return; }
				ctx.answer( `Beacon, ${ R.key } reading: the factor`, chart.f.toFixed( 3 ), false );
				if ( R.key === 'first' ) { lose( 'The first reading\'s factor was off the rest marks' ); beaconPanel( def ); return; }
				fb.textContent = B.off_marks; fb.className = 'feedback bad';

			} } ) ), fb );
			return;

		}

		// the distance worked out from the factor
		const f = fmt( R.f, 3 ), s = fmt( 1 - R.f, 3 );
		const C = st.calc[ R.key ];
		numberQuestion( b, {
			prompt: say( B.calc_prompt, G.fctx, { f } ), unit: B.calc_unit, state: C,
			judge: v => ( { ok: v >= R.accept[ 0 ] && v <= R.accept[ 1 ], feedback: say( B.calc_feedback, G.fctx, { f } ) } ),
			worked: say( B.calc_worked, G.fctx, { f, s, r: fmt( R.r, R.key === 'last' ? 1 : 0 ) } ),
			rightText: doneText( R.key ),
			onMiss( v ) {

				ctx.answer( `Beacon, ${ R.key } reading: the distance`, `${ v } rₛ`, false );
				if ( R.key === 'first' ) { C.done = true; lose( 'The first distance was outside its accepted range' ); setTimeout( () => beaconPanel( def ), 1200 ); }

			},
			onDone( v, ok ) {

				if ( R.key === 'first' && ! ok ) return; // handled in onMiss: the reading is lost
				if ( ok ) ctx.answer( `Beacon, ${ R.key } reading: the distance`, `${ v } rₛ`, true );
				if ( R.key === 'first' ) st.firstDone = true;
				if ( R.key === 'middle' ) st.middleDone = true;
				if ( R.key === 'last' ) { st.lastDone = true; ctx.log( 'note', 'The beacon\'s signal ended' ); setTimeout( () => { ctx.closePanel(); ctx.cardReady( 5 ); }, 4500 ); return; }
				st.reading = 'last';
				setTimeout( () => beaconPanel( def ), 1500 );
				ctx.refresh();

			}
		} );

	}

	// the first reading is lost as the beacon falls on: the middle one is used, and no reserve is spent
	function lose( what ) {

		if ( st.lost ) return;
		st.lost = true;
		st.reading = 'middle';
		ctx.mistake( { what, recovery: 'The middle reading is used instead', cost: 0 } );
		ctx.refresh();

	}

	function release() {

		if ( st.released ) return;
		st.released = true;
		st.fallT0 = performance.now();
		ctx.log( 'note', 'Released the beacon' );
		ctx.audio.rumble( 0.8, 0.15 );
		beaconPanel( { label: 'Beacon console' } );
		ctx.refresh();

	}

	function replay( strip, flashes ) {

		replayTimers.forEach( clearTimeout );
		replayTimers = [];
		st.replaying = true;
		drawStrip( strip, flashes, 0 );
		flashes.forEach( ( fl, i ) => replayTimers.push( setTimeout( () => { if ( strip.isConnected ) drawStrip( strip, flashes, i + 1, true ); if ( wavelengthRGB( fl.nm ) ) ctx.audio.switchClick(); }, fl.t * 1000 ) ) );
		replayTimers.push( setTimeout( () => {

			st.replaying = false;
			if ( ! st.replayed ) { st.replayed = true; ctx.log( 'note', 'Watched the burst replay' ); ctx.refresh(); if ( ctx.panelId() === 'beacon' ) beaconPanel( { label: 'Beacon console' } ); }

		}, ( flashes.at( - 1 ).t + 1.2 ) * 1000 ) );

	}

	// ---------------------------------------------------------------- what to do next

	function objective() {

		const o = k => T( `stop5.objective.${ k }` );
		if ( st.pinned ) return o( 'transfer' );
		if ( ! st.found ) return o( 'search' );
		if ( ! st.released ) return o( 'release' );
		if ( ! st.fell ) return o( 'fall' );
		if ( ! st.replayed ) return o( 'replay' );
		if ( ! st.film.solved ) return o( 'film' );
		const R = reading();
		if ( ! st.stretch[ R.key ] ) return R.key === 'last' ? o( 'last' ) : o( 'stretch' );
		return R.key === 'last' ? o( 'calc2' ) : o( 'calc1' );

	}

	return {
		start() { ctx.startHandsOn( 'arcs', () => found( true ) ); },
		aim,
		get aimDone() { return st.found; },
		aimStart: turn( WORLD_DIR, 14, 2 ), // the search starts away from the arcs
		aimWords: { ...F.search, title: 'Observation window' },
		objective,
		state: st,
		tick() {

			if ( st.released && ! st.fell && ( performance.now() - st.fallT0 ) / 1000 >= FALL_S ) {

				st.fell = true;
				ctx.log( 'note', `The beacon fell for ${ fmt( FALL_S, 1 ) } s on its own clock` );
				ctx.refresh();
				if ( ctx.panelId() === 'beacon' ) beaconPanel( { label: 'Beacon console' } );

			}

		},
		onPinned( stop ) { if ( stop === 5 ) { st.pinned = true; ctx.missionCard( 'stop5.gaia_bh1' ); ctx.refresh(); } },
		handlers: {
			window() { if ( st.found ) ctx.toast( F.search.done ); else ctx.view.aim(); },
			beacon: beaconPanel,
			nav( def ) {

				ctx.openPanel( def.label, b => {

					if ( st.pinned ) b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'go', text: 'Burn for home: go on to Return and debrief', onclick: () => ctx.advance() } ) ) );
					else b.append( el( 'p', { class: 'hint', text: objective() } ) );

				}, { id: 'nav' } );

			}
		},
		debug: {
			FALL_S, MIDDLE, burst,
			skipFall() { if ( st.released ) st.fallT0 = performance.now() - FALL_S * 1000 - 1; },
			skipReplay() { replayTimers.forEach( clearTimeout ); replayTimers = []; st.replaying = false; st.replayed = true; ctx.refresh(); },
			solve() {

				st.found = st.released = st.fell = st.replayed = true;
				st.film.solved = true;
				st.stretch.first = st.stretch.last = 1;
				st.firstDone = st.lastDone = true; st.reading = 'last';
				for ( const t of [ 'arcs', 'stretch' ] ) ctx.stopHandsOn( t );
				ctx.closePanel();
				ctx.cardReady( 5 );

			}
		}
	};

}

// the beacon falling away toward the arcs, with its own clock
function fallView( cv, k, t ) {

	const x = cv.getContext( '2d' ), W = cv.width, H = cv.height;
	x.fillStyle = '#020408'; x.fillRect( 0, 0, W, H );
	let a = 31;
	const r = () => { a = a * 16807 % 2147483647; return a / 2147483647; };
	for ( let i = 0; i < 220; i ++ ) { x.fillStyle = `rgba(230,236,255,${ 0.25 + r() * 0.6 })`; x.fillRect( r() * W, r() * H, 1.2, 1.2 ); }
	const hx = W * 0.72, hy = H * 0.5;
	x.strokeStyle = 'rgba(215,228,255,.8)'; x.lineCap = 'round';
	for ( const [ rr, a0, a1, w ] of [ [ 26, 0.3, 1.5, 2 ], [ 26, 2.6, 3.4, 1.5 ], [ 26, 4.2, 5.3, 1.8 ], [ 16, 1.0, 2.0, 1.2 ] ] ) { x.lineWidth = w; x.beginPath(); x.arc( hx, hy, rr, a0, a1 ); x.stroke(); }
	// the beacon: from beside the ship toward the hole, faster and fainter as it goes
	const e = Math.min( 1, k ) ** 3, bx = W * 0.12 + ( hx - W * 0.12 ) * e, by = H * 0.3 + ( hy - H * 0.3 ) * e;
	if ( k < 1 ) { x.fillStyle = `rgba(120,255,150,${ 0.9 - 0.6 * e })`; x.beginPath(); x.arc( bx, by, 4 - 2.5 * e, 0, Math.PI * 2 ); x.fill(); }
	x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect( 12, 12, 230, 32 );
	x.fillStyle = '#e8eef2'; x.font = '600 17px ui-monospace, Consolas, monospace'; x.fillText( `Beacon clock: ${ t.toFixed( 1 ) } s`, 22, 34 );

}

// the flashes, spaced as they arrive in the replay and coloured as received; the last ones are infrared, not seen
function drawStrip( cv, flashes, shown, live = false ) {

	const x = cv.getContext( '2d' ), W = cv.width, H = cv.height, end = flashes.at( - 1 ).t || 1;
	x.fillStyle = '#05080b'; x.fillRect( 0, 0, W, H );
	const X = t => 24 + t / end * ( W - 48 );
	x.strokeStyle = '#2a3238'; x.beginPath(); x.moveTo( 16, H * 0.5 ); x.lineTo( W - 16, H * 0.5 ); x.stroke();
	flashes.slice( 0, shown ).forEach( ( fl, i ) => {

		const rgb = wavelengthRGB( fl.nm ), px = X( fl.t );
		if ( rgb ) { x.fillStyle = `rgb(${ rgb.join( ',' ) })`; x.beginPath(); x.arc( px, H * 0.5, live && i === shown - 1 ? 12 : 8, 0, Math.PI * 2 ); x.fill(); }
		else { x.strokeStyle = 'rgba(160,60,60,.7)'; x.lineWidth = 1.5; x.beginPath(); x.arc( px, H * 0.5, 8, 0, Math.PI * 2 ); x.stroke(); }
		if ( i === 0 || i === flashes.length - 1 ) { x.fillStyle = '#c9d2d8'; x.font = '12px sans-serif'; x.textAlign = 'center'; x.fillText( `${ Math.round( fl.nm ) } nm`, px, H * 0.5 + 28 ); }

	} );
	x.fillStyle = '#8e9aa2'; x.font = '12px sans-serif'; x.textAlign = 'left';
	x.fillText( 'replay time →', 16, 16 );

}
