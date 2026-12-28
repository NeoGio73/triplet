// Stop 4: the Trojan asteroid (handoff section 8). The one walk outside.
//
//   the Lagrange sandbox and the mass ratio (navigation)  ->  the airlock  ->  the walk, in four beats: step out (the
//   thrusters line), the drop test (a guess, then 14.6 s), three spots scooped into a canister, the sighting tool (star,
//   then giant, the angle read on the visor's scale, the triangle)  ->  back through the airlock with the canister  ->
//   the water extract on the GC-MS, fraction 3 into an NMR tube  ->  NMR: Tasks 1 to 3 and the rotations  ->  the
//   polarimeter: the reference tube, then the sample at 0.00°, and Task 4  ->  card 4  ->  Bennu, Lucy  ->  the burn
//
// Mistakes (handoff 7.2): a wrong anomer (Task 2) or a wrong sugar (Task 3) costs 1 unit (re-run). The mass ratio, the
// angle, Task 1, the rotations and Task 4 cost nothing: a typed number shows the feedback, then the worked answer; a
// wrong choice is crossed out. The drop-test guess is logged and costs nothing. The walk's steps and the dial are
// hands-on actions: after 20 s the next post is lit brighter (or the dial outlined), after 30 s they finish themselves.
//
// In 3D the student goes outside (src/surface.js). In Flat mode the airlock opens the walk as stills (handoff
// section 5): the surface, the scoop falling with its timer, and the sky to mark.

import { FEEDBACK, K, say, fmt } from '../data.js';
import { STOP4, STILLS } from '../skygeo.js';
import { numberQuestion, multipleChoice } from '../widgets.js';
import { chromatogram, nmrChart } from '../spectra.js';
import { lagrangeSandbox, SANDBOX_MU } from '../lagrange.js';
import { keyAim } from '../keyaim.js';
import { polarimeter, fmtDeg } from '../polarimeter.js';
import { surfaceStill, windowStill, stillDirAt, sightDial, triangleSketch, SURFACE_SPOTS } from '../flatviews.js';
import { angleDeg } from '../skygeo.js';

const P = K.game.stop4;
const G_SURF = 4 / 3 * Math.PI * K.physics.G_m3_per_kg_s2 * P.asteroid_density_kg_per_m3 * P.asteroid_radius_km * 1000; // 0.0140 m/s²
const FALL_S = 14.6; // the drop from 1.5 m, as the visor line says (√(2 × 1.5 m ÷ 0.0140 m/s²))
const MASS_RATIO = K.game.star_mass_kg / K.game.giant_mass_kg;
const NMR = { MHz: 400, alpha: { ppm: 5.22, J: 3.7, area: 0.36 }, beta: { ppm: 4.63, J: 7.9, area: 0.64 } };

export function createStop4( ctx ) {

	const { G, T, el } = ctx;
	const m = () => G.m;
	const F = FEEDBACK.stop4, W = F.walk;
	const flat = () => ctx.view.name === 'Flat';
	const st = {
		mass: {}, sandbox: null,
		walk: { step: 'out', guess: null, scooped: [ false, false, false ], marks: [], angle: {}, visor: '', fallT0: 0 },
		lab: { canister: false, extract: false, tube: false, nmr: false },
		nmr: { t1: { crossed: [] }, t2: { crossed: [] }, t3: { crossed: [] }, rot: {} },
		pol: { ref: false, sampleIn: false, sample: false, t4: { crossed: [] }, widget: null },
		pinned: false
	};

	// ---------------------------------------------------------------- the Lagrange sandbox and the mass ratio (bridge)

	function navPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( st.pinned ) { b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'go', text: 'Burn for the dark companion: go on to Stop 5: The dark companion', onclick: () => ctx.advance() } ) ) ); return; }
			b.append( el( 'p', { text: F.sandbox.intro } ) );
			const cv = el( 'canvas', { role: 'img', width: '560', height: '420', class: 'sandbox', 'aria-label': 'The Lagrange sandbox: the star, the gas giant and the asteroid at L4' } );
			b.append( cv );
			st.sandbox?.stop();
			st.sandbox = lagrangeSandbox( cv, { onEvent( kind, d ) { if ( kind === 'placed' ) ctx.log( 'note', d < 0.06 ? 'Sandbox: put the asteroid near L4' : 'Sandbox: put the asteroid away from L4' ); } } );
			b.append( el( 'div', { class: 'actions' },
				el( 'button', { class: 'choice sm', type: 'button', 'data-act': 'nudge', text: F.sandbox.nudge, onclick: () => st.sandbox.nudge() } ),
				el( 'button', { class: 'choice sm', type: 'button', 'data-act': 'reset', text: F.sandbox.reset, onclick: () => st.sandbox.reset() } ) ) );
			b.append( el( 'p', { class: 'hint', text: F.sandbox.how } ) );
			b.append( el( 'p', { class: 'hint', text: `In the sandbox the gas giant is drawn heavier than it is: the star is ${ Math.round( ( 1 - SANDBOX_MU ) / SANDBOX_MU ) } times as heavy, not about 3,300, so the slow swing about L4 shows in seconds. 99 is still more than 24.96, so L4 still holds.` } ) );
			numberQuestion( b, {
				prompt: F.sandbox.prompt, unit: F.sandbox.unit, state: st.mass,
				judge: v => ( { ok: v >= m().stop4.accept_mass_ratio[ 0 ] && v <= m().stop4.accept_mass_ratio[ 1 ], feedback: F.sandbox.feedback } ),
				worked: F.sandbox.worked, rightText: F.sandbox.right,
				onMiss: v => ctx.answer( 'The star-to-giant mass ratio', v, false ),
				onDone( v, ok ) { if ( ok ) ctx.answer( 'The star-to-giant mass ratio', v, true ); ctx.refresh(); }
			} );
			if ( st.mass.done ) b.append( el( 'p', { class: 'hint', text: T( 'stop4.objective.airlock' ) } ) );
			ctx.linksFor( b, 'stop4', 'navigation console' );

		}, { id: 'nav', wide: true, onClose: () => { st.sandbox?.stop(); st.sandbox = null; } } );

	}

	// ---------------------------------------------------------------- the walk

	function visor( text ) { st.walk.visor = text; ctx.view.visor?.( text ); if ( flat() && ctx.panelId() === 'walk' ) walkPanel(); }
	const station = ( id, state ) => ctx.view.setStation?.( id, state );

	function airlock() {

		if ( ! st.mass.done ) { ctx.toast( T( 'stop4.objective.sandbox' ) ); return; }
		if ( st.walk.step === 'done' ) { ctx.toast( W.back_inside ); return; }
		if ( flat() ) walkPanel(); // the walk as stills, starting at the open airlock
		else if ( st.walk.step === 'out' ) stepOut();

	}

	async function stepOut() {

		st.walk.step = 'drop';
		ctx.log( 'note', 'Stepped out onto the asteroid' );
		if ( ! flat() ) { await ctx.view.goOutside(); station( 'drop', 'next' ); }
		visor( ctx.scriptLine( 'stop4.thrusters' ) );
		ctx.startHandsOn( 'walk', autoWalk );
		if ( flat() ) walkPanel();
		ctx.refresh();

	}

	// after 30 s without reaching the next post, the suit's thrusters carry the student there
	async function autoWalk() {

		const w = st.walk;
		if ( w.step === 'drop' ) { if ( ! flat() ) await ctx.view.moveTo( 'drop' ); ctx.toast( W.auto_walk, 3500 ); dropPanel(); return; }
		if ( w.step === 'collect' ) { const n = w.scooped.indexOf( false ) + 1; if ( ! flat() ) await ctx.view.moveTo( 'spot' + n ); ctx.toast( W.auto_walk, 3500 ); scoop( n ); return; }
		if ( w.step === 'back' ) { ctx.toast( W.auto_walk, 3500 ); backInside(); }

	}

	function walk( id ) {

		const w = st.walk;
		if ( id === 'hatch' ) { if ( w.step === 'back' ) backInside(); else ctx.toast( say( W.hatch_early, G.fctx, { what: objective() } ) ); return; }
		if ( id === 'drop' ) { if ( w.step === 'drop' ) dropPanel(); else if ( w.step !== 'falling' ) ctx.toast( ctx.scriptLine( 'stop4.drop_result' ) ); return; }
		if ( /^spot\d$/.test( id ) ) {

			const n = + id.slice( 4 );
			if ( w.step === 'drop' || w.step === 'falling' ) ctx.toast( W.not_yet );
			else if ( w.step === 'collect' && ! w.scooped[ n - 1 ] ) scoop( n );
			else ctx.toast( say( W.scooped, G.fctx, { n: w.scooped.filter( Boolean ).length } ) );
			return;

		}

		if ( id === 'sight' ) { if ( w.step === 'sight' ) ctx.view.aim(); else if ( w.step === 'angle' ) anglePanel(); else ctx.toast( objective() ); }

	}

	// the drop test: a guess with one click (logged, costs nothing), then the scoop falls for 14.6 s
	function dropPanel() {

		ctx.stopHandsOn( 'walk' );
		ctx.openPanel( W.drop_title, b => {

			b.append( el( 'p', { class: 'q', text: ctx.scriptLine( 'stop4.drop_guess' ) } ) );
			b.append( el( 'div', { class: 'choices col' }, ...[ W.guess_longer, W.guess_shorter ].map( g => el( 'button', { class: 'choice', type: 'button', text: g, onclick: () => guess( g ) } ) ) ) );

		}, { id: flat() ? 'walk' : 'drop' } );

	}

	function guess( g ) {

		if ( st.walk.step !== 'drop' ) return;
		st.walk.guess = g;
		ctx.answer( 'The drop test: longer or shorter than on Earth?', g, g === W.guess_longer );
		ctx.toast( W.guess_logged, 2500 );
		st.walk.step = 'falling';
		st.walk.fallT0 = performance.now();
		ctx.view.dropScoop?.( FALL_S, P.drop_height_m );
		if ( flat() ) walkPanel(); else ctx.closePanel();
		ctx.refresh();

	}

	function landed() {

		st.walk.step = 'collect';
		ctx.log( 'note', `The scoop took ${ fmt( FALL_S, 1 ) } s to fall ${ fmt( P.drop_height_m, 1 ) } m` );
		visor( ctx.scriptLine( 'stop4.drop_result' ) );
		station( 'drop', 'done' ); station( 'spot1', 'next' ); station( 'spot2', 'next' ); station( 'spot3', 'next' );
		ctx.startHandsOn( 'walk', autoWalk );
		ctx.refresh();

	}

	function scoop( n ) {

		const w = st.walk;
		if ( w.step !== 'collect' || w.scooped[ n - 1 ] ) return;
		w.scooped[ n - 1 ] = true;
		ctx.audio.switchClick();
		station( 'spot' + n, 'done' );
		const k = w.scooped.filter( Boolean ).length;
		ctx.log( 'note', `Scooped grains at spot ${ n }` );
		if ( k < 3 ) { visor( say( W.scooped, G.fctx, { n: k } ) ); ctx.startHandsOn( 'walk', autoWalk ); }
		else {

			ctx.stopHandsOn( 'walk' );
			w.step = 'sight';
			visor( W.full );
			station( 'sight', 'next' );
			ctx.startHandsOn( 'sight', autoSight );

		}

		ctx.refresh();

	}

	// the sighting tool: the star first, then the gas giant
	function aim( dir ) {

		const w = st.walk;
		if ( w.step !== 'sight' ) return null;
		const hit = STOP4.mark( dir );
		if ( ! hit ) { ctx.toast( W.nothing ); return null; }
		if ( hit === 'giant' && ! w.marks.length ) { ctx.toast( W.star_first ); return 'star-first'; }
		if ( hit === 'star' && w.marks.length ) return 'star';
		mark( hit );
		return hit;

	}

	function mark( which ) {

		const w = st.walk;
		w.marks.push( { dir: which === 'star' ? STOP4.out.star : STOP4.out.giant, label: which === 'star' ? 'star' : 'gas giant' } );
		ctx.view.sightMarks?.( w.marks );
		ctx.log( 'note', `Sighting tool: marked the ${ which === 'star' ? 'star' : 'gas giant' }` );
		if ( which === 'star' ) { visor( W.marked_star ); return; }
		ctx.stopHandsOn( 'sight' );
		w.step = 'angle';
		visor( `${ W.marked_giant } ${ ctx.scriptLine( 'stop4.sky' ) }` );
		station( 'sight', 'done' );
		if ( ! flat() ) setTimeout( anglePanel, 1700 ); // the view leaves the tool first (aimDone)
		ctx.refresh();

	}

	async function autoSight() {

		if ( st.walk.step !== 'sight' ) return;
		if ( ! flat() ) await ctx.view.moveTo( 'sight' );
		ctx.toast( W.auto_mark, 3500 );
		if ( ! st.walk.marks.length ) mark( 'star' );
		mark( 'giant' );

	}

	function measured() { const [ a, b ] = st.walk.marks; return a && b ? angleDeg( a.dir, b.dir ) : null; }

	function angleSection( b ) {

		const dial = el( 'div', { class: 'dialBox' } );
		b.append( el( 'p', { class: 'hint', text: W.scale } ), dial );
		sightDial( dial, measured(), W.scale );
		numberQuestion( b, {
			prompt: W.angle_prompt, unit: W.angle_unit, state: st.walk.angle,
			judge: v => ( { ok: v >= m().stop4.accept_angle_deg[ 0 ] && v <= m().stop4.accept_angle_deg[ 1 ], feedback: W.angle_feedback } ),
			worked: W.angle_worked, rightText: ctx.scriptLine( 'stop4.triangle' ),
			onMiss: v => ctx.answer( 'The angle between the star and the gas giant', `${ v }°`, false ),
			onDone( v, ok ) { if ( ok ) ctx.answer( 'The angle between the star and the gas giant', `${ v }°`, true ); setTimeout( angleRead, 400 ); }
		} );
		if ( st.walk.angle.done ) { const t = el( 'div' ); b.append( t ); triangleSketch( t ); }

	}

	function anglePanel() { ctx.openPanel( W.sight_title, b => angleSection( b ), { id: 'walk' } ); }

	function angleRead() {

		const w = st.walk;
		if ( w.step !== 'angle' ) return;
		w.step = 'back';
		visor( `${ ctx.scriptLine( 'stop4.triangle' ) } ${ T( 'stop4.objective.back' ) }` );
		station( 'hatch', 'next' );
		ctx.startHandsOn( 'walk', autoWalk );
		if ( flat() || ctx.panelId() === 'walk' ) { if ( flat() ) walkPanel(); else anglePanel(); }
		ctx.refresh();

	}

	async function backInside() {

		const w = st.walk;
		if ( w.step !== 'back' ) return;
		ctx.stopHandsOn( 'walk' );
		w.step = 'done';
		ctx.log( 'note', 'Back through the airlock with the canister' );
		if ( flat() ) ctx.closePanel(); else await ctx.view.comeInside();
		ctx.sampleArrives( { item: F.lab.item, dest: 'gcms', destName: F.lab.dest, where: F.lab.where, at: 'hand', onLoaded() { st.lab.canister = true; ctx.refresh(); } } );
		ctx.refresh();

	}

	// ---------------------------------------------------------------- the walk as stills (Flat mode)

	let fallRaf = 0;
	function walkPanel() {

		cancelAnimationFrame( fallRaf );
		ctx.openPanel( 'Airlock: the walk', b => {

			const w = st.walk;
			if ( w.visor ) b.append( el( 'p', { class: 'visorbox', text: w.visor } ) );
			if ( w.step === 'sight' || w.step === 'angle' || ( w.step === 'back' && w.marks.length === 2 ) ) {

				b.append( el( 'p', { class: 'hint', text: W.flat_sky } ) );
				const cv = el( 'canvas', { role: 'img', width: '640', height: '400', class: 'still aimable', 'data-still': 'sky', 'aria-label': 'The sky above the asteroid' } );
				b.append( cv );
				windowStill( cv, STILLS.stop4sky, { sight: w.marks, marks: { star: ctx.handsOnOutlined( 'sight' ) && ! w.marks.length, giant: ctx.handsOnOutlined( 'sight' ) && w.marks.length === 1 } } );
				cv.addEventListener( 'click', e => { const r = cv.getBoundingClientRect(); aim( stillDirAt( STILLS.stop4sky, cv, ( e.clientX - r.left ) * cv.width / r.width, ( e.clientY - r.top ) * cv.height / r.height ) ); } );
				keyAim( cv, ( x, y ) => aim( stillDirAt( STILLS.stop4sky, cv, x, y ) ), { id: 'sky' } );
				if ( w.step !== 'sight' ) angleSection( b );
				if ( w.step === 'back' ) b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'hatch', text: W.hatch, onclick: () => backInside() } ) ) );
				return;

			}

			b.append( el( 'p', { class: 'hint', text: W.flat_surface } ) );
			const cv = el( 'canvas', { role: 'img', width: '640', height: '400', class: 'still', 'data-still': 'surface', 'aria-label': 'The asteroid\'s surface' } );
			b.append( cv );
			if ( w.step === 'out' ) { surfaceStill( cv ); b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'out', text: W.step_out, onclick: () => stepOut() } ) ) ); return; }
			if ( w.step === 'drop' ) {

				surfaceStill( cv );
				b.append( el( 'p', { class: 'q', text: ctx.scriptLine( 'stop4.drop_guess' ) } ) );
				b.append( el( 'div', { class: 'choices col' }, ...[ W.guess_longer, W.guess_shorter ].map( g => el( 'button', { class: 'choice', type: 'button', text: g, onclick: () => guess( g ) } ) ) ) );
				return;

			}

			if ( w.step === 'falling' ) {

				const tick = () => { if ( ! cv.isConnected ) return; const t = Math.min( FALL_S, ( performance.now() - w.fallT0 ) / 1000 ); surfaceStill( cv, { fall: { k: t / FALL_S, t } } ); if ( t < FALL_S ) fallRaf = requestAnimationFrame( tick ); };
				tick();
				return;

			}

			surfaceStill( cv, { done: w.scooped } );
			cv.classList.add( 'aimable' );
			cv.addEventListener( 'click', e => {

				const r = cv.getBoundingClientRect(), px = ( e.clientX - r.left ) / r.width, py = ( e.clientY - r.top ) / r.height;
				const n = SURFACE_SPOTS.findIndex( ( [ sx, sy ] ) => Math.hypot( ( px - sx ) * 4, ( py - sy ) * 6 ) < 0.35 ) + 1;
				if ( n ) scoop( n );

			} );
			b.append( el( 'div', { class: 'actions' }, ...SURFACE_SPOTS.map( ( _, i ) => el( 'button', { class: 'choice sm', type: 'button', 'data-act': 'spot' + ( i + 1 ), text: `${ W.scoop }: spot ${ i + 1 }`, ...( w.scooped[ i ] ? { disabled: 'disabled' } : {} ), onclick: () => scoop( i + 1 ) } ) ) ) );

		}, { id: 'walk', wide: true, onClose: () => cancelAnimationFrame( fallRaf ) } );

	}

	// ---------------------------------------------------------------- the lab: the extract, NMR, the polarimeter

	function gcmsPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.lab.canister ) { b.append( el( 'p', { text: st.walk.step === 'done' ? T( 'stop4.objective.carry' ) : objective() } ) ); return; }
			if ( ! st.lab.extract ) { b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'extract', text: F.lab.extract, onclick: () => { st.lab.extract = true; ctx.log( 'note', 'Made the water extract' ); ctx.audio.switchClick(); gcmsPanel( def ); ctx.refresh(); } } ) ) ); return; }
			const h = el( 'div' );
			b.append( h );
			chromatogram( h, { sizes: [ 0.42, 0.66, 1.0, 0.3 ] } );
			b.append( el( 'p', { text: F.lab.extract_done } ) );
			if ( ! st.lab.tube ) b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'tube', text: F.lab.fill_tube, onclick: () => fillTube() } ) ) );

		}, { id: 'gcms', wide: true } );

	}

	function fillTube() {

		if ( st.lab.tube ) return;
		st.lab.tube = true;
		ctx.closePanel();
		ctx.log( 'note', 'Filled an NMR tube with fraction 3' );
		ctx.sampleArrives( { item: F.lab.tube_item, dest: 'nmr', destName: F.lab.tube_dest, where: F.lab.tube_where, at: 'hand', onLoaded() { st.lab.nmr = true; ctx.refresh(); } } );
		ctx.refresh();

	}

	function nmrPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.lab.nmr ) { b.append( el( 'p', { text: F.nmr.wait } ) ); return; }
			const N = F.nmr, s = st.nmr;
			b.append( el( 'p', { class: 'hint', text: N.intro } ) );
			const h = el( 'div' );
			b.append( h );
			// the crowd at 3.2 to 3.9 ppm: the other ring H atoms of both anomers (heights invented for the picture)
			let a = 5;
			const r = () => { a = a * 16807 % 2147483647; return a / 2147483647; };
			const crowd = Array.from( { length: 34 }, () => [ 3.22 + r() * 0.66, 0.25 + r() * 0.9 ] );
			nmrChart( h, { MHz: NMR.MHz, lines: crowd, doublets: [ { ...NMR.alpha }, { ...NMR.beta } ] } );
			const again = () => setTimeout( () => nmrPanel( def ), 700 );
			multipleChoice( b, { prompt: N.t1_prompt, choices: N.t1_choices, answer: N.t1_choices[ 0 ], reasons: N.t1_reasons, state: s.t1, onPick( c, ok ) { ctx.answer( 'NMR Task 1: the two doublets', c, ok ); if ( ok ) again(); } } );
			if ( ! s.t1.solved ) return;
			b.append( el( 'p', { class: 'hint', text: N.t2_rule } ) );
			multipleChoice( b, { prompt: N.t2_prompt, choices: N.t2_choices, answer: N.t2_choices[ 0 ], reasons: N.t2_reasons, state: s.t2, onPick( c, ok ) { ctx.answer( 'NMR Task 2: the β anomer', c, ok ); if ( ! ok ) ctx.mistake( { what: 'Wrong anomer', recovery: N.recovery } ); else again(); } } );
			if ( ! s.t2.solved ) return;
			multipleChoice( b, { prompt: N.t3_prompt, choices: N.t3_choices, answer: N.t3_choices[ 0 ], reasons: N.t3_reasons, state: s.t3, onPick( c, ok ) { ctx.answer( 'NMR Task 3: the sugar', c, ok ); if ( ! ok ) ctx.mistake( { what: `Wrong sugar, ${ c }`, recovery: N.recovery } ); else again(); } } );
			if ( ! s.t3.solved ) return;
			numberQuestion( b, {
				prompt: N.rot_prompt, unit: N.rot_unit, state: s.rot,
				judge: v => ( { ok: v >= m().stop4.accept_alpha_percent[ 0 ] && v <= m().stop4.accept_alpha_percent[ 1 ], feedback: N.rot_feedback } ),
				worked: N.rot_worked, rightText: N.rot_right,
				onMiss: v => ctx.answer( 'Percent α from the rotations', `${ v }%`, false ),
				onDone( v, ok ) { if ( ok ) ctx.answer( 'Percent α from the rotations', `${ v }%`, true ); ctx.refresh(); }
			} );

		}, { id: 'nmr', wide: true } );

	}

	function polPanel( def ) {

		ctx.openPanel( def.label, b => {

			const Q = F.polarimeter, p = st.pol;
			if ( ! st.nmr.rot.done ) { b.append( el( 'p', { text: Q.wait } ) ); return; }
			b.append( el( 'p', { class: 'hint', text: Q.intro } ) );
			const refDeg = m().stop4.reference_tube_deg, sampleDeg = m().stop4.sample_deg;
			const tube = ( which ) => {

				const isRef = which === 'ref';
				b.append( el( 'h3', { text: ctx.fill( isRef ? Q.ref_tube : Q.sample_tube ) } ) );
				const host = el( 'div' );
				b.append( host );
				const take = el( 'button', { class: 'primary', type: 'button', 'data-act': 'take', text: Q.take } );
				const fb = el( 'p', { class: 'feedback' } );
				p.widget = polarimeter( host, { rotation: isRef ? refDeg : sampleDeg, start: isRef ? 15 : - 12, label: Q.dial, fieldLabel: Q.field, keysHint: Q.keys, onDark() { ctx.stopHandsOn( 'dial' ); } } );
				take.addEventListener( 'click', () => {

					if ( ! p.widget.dark ) { fb.textContent = Q.not_dark; fb.className = 'feedback bad'; return; }
					reading( which );

				} );
				b.append( el( 'div', { class: 'actions' }, take ), fb );
				ctx.startHandsOn( 'dial', () => { p.widget?.snap(); ctx.toast( Q.auto, 3500 ); }, { panel: 'polarimeter', onOutline: on => p.widget?.outline( on ) } );

			};

			if ( ! p.ref ) { tube( 'ref' ); return; }
			b.append( el( 'p', { class: 'done', text: ctx.fill( ctx.scriptLine( 'stop4.reference_tube' ) ) } ) );
			if ( ! p.sampleIn ) { b.append( el( 'p', { class: 'hint', text: Q.why_ref } ), el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'sample', text: Q.load_sample, onclick: () => { p.sampleIn = true; ctx.log( 'note', 'Loaded the asteroid sample into the polarimeter' ); polPanel( def ); } } ) ) ); return; }
			if ( ! p.sample ) { tube( 'sample' ); return; }
			b.append( el( 'p', { class: 'done', text: ctx.fill( Q.sample_read ) } ) );
			ctx.linksFor( b, 'stop4', 'polarimeter' );
			const reasons = Object.fromEntries( Object.entries( Q.t4_reasons ).map( ( [ k, v ] ) => [ k, ctx.fill( v ) ] ) );
			multipleChoice( b, { prompt: Q.t4_prompt, choices: Q.t4_choices, answer: Q.t4_choices[ 0 ], reasons, state: p.t4, onPick( c, ok ) {

				ctx.answer( 'Task 4: what 0.00° means', c, ok );
				if ( ok ) setTimeout( () => { ctx.closePanel(); ctx.cardReady( 4 ); }, 2200 );

			} } );

		}, { id: 'polarimeter', wide: true } );

	}

	function reading( which ) {

		const p = st.pol;
		ctx.stopHandsOn( 'dial' );
		if ( which === 'ref' ) { p.ref = true; ctx.log( 'note', `Polarimeter, reference tube: ${ fmtDeg( m().stop4.reference_tube_deg ) }` ); }
		else { p.sample = true; ctx.log( 'note', `Polarimeter, asteroid sample: ${ fmtDeg( m().stop4.sample_deg ) }` ); }
		ctx.audio.chime( true );
		polPanel( { label: 'Polarimeter' } );
		ctx.refresh();

	}

	// ---------------------------------------------------------------- what to do next

	function objective() {

		const o = ( k, v ) => T( `stop4.objective.${ k }`, v );
		const w = st.walk;
		if ( st.pinned ) return o( 'transfer' );
		if ( ! st.mass.done ) return o( 'sandbox' );
		if ( w.step === 'out' ) return o( 'airlock' );
		if ( w.step === 'drop' || w.step === 'falling' ) return o( 'drop' );
		if ( w.step === 'collect' ) return o( 'collect', { n: w.scooped.filter( Boolean ).length } );
		if ( w.step === 'sight' ) return o( 'sight' );
		if ( w.step === 'angle' ) return o( 'angle' );
		if ( w.step === 'back' ) return o( 'back' );
		if ( ! st.lab.canister ) return o( 'carry' );
		if ( ! st.lab.tube ) return o( 'extract' );
		if ( ! st.lab.nmr ) return o( 'tube' );
		if ( ! st.nmr.rot.done ) return o( 'nmr' );
		if ( ! st.pol.sample ) return o( 'polarimeter' );
		return o( 'meaning' );

	}

	return {
		start() {},
		aim, walk,
		get aimDone() { return st.walk.marks.length === 2; },
		get aimStart() { return STOP4.out.star; },
		get aimWords() { return { title: W.sight_title, hint: W.sight_hint, touch: W.sight_touch, button: W.sight_button, leave: W.sight_leave }; },
		objective,
		state: st,
		tick() {

			const w = st.walk;
			if ( w.step === 'falling' ) {

				const t = ( performance.now() - w.fallT0 ) / 1000;
				if ( t >= FALL_S ) landed();
				else if ( ! flat() ) ctx.view.visor?.( say( W.falling, G.fctx, { t: t.toFixed( 1 ) } ) );

			}

		},
		onPinned( stop ) { if ( stop === 4 ) { st.pinned = true; ctx.missionCard( 'stop4.bennu', { then: () => ctx.missionCard( 'stop4.lucy' ) } ); ctx.refresh(); } },
		handlers: {
			window() { ctx.toast( F.window, 5000 ); },
			nav: navPanel,
			airlock,
			gcms: gcmsPanel,
			nmr: nmrPanel,
			polarimeter: polPanel
		},
		debug: {
			G_SURF, MASS_RATIO,
			/** play the stop through with the right answers */
			solve() {

				Object.assign( st.mass, { done: true, value: Math.round( MASS_RATIO / 100 ) * 100 } );
				Object.assign( st.walk, { step: 'done', guess: W.guess_longer, scooped: [ true, true, true ], marks: [ { dir: STOP4.out.star, label: 'star' }, { dir: STOP4.out.giant, label: 'gas giant' } ] } );
				Object.assign( st.walk.angle, { done: true, value: 60 } );
				Object.assign( st.lab, { canister: true, extract: true, tube: true, nmr: true } );
				for ( const k of [ 't1', 't2', 't3' ] ) st.nmr[ k ].solved = true;
				Object.assign( st.nmr.rot, { done: true, value: 36 } );
				Object.assign( st.pol, { ref: true, sampleIn: true, sample: true } );
				st.pol.t4.solved = true;
				for ( const t of [ 'walk', 'sight', 'dial' ] ) ctx.stopHandsOn( t );
				if ( ctx.view.outside ) ctx.view.comeInside();
				ctx.closePanel();
				ctx.cardReady( 4 );

			},
			/** the scoop lands now (the tests do not wait 14.6 s) */
			land() { if ( st.walk.step === 'falling' ) { st.walk.fallT0 = performance.now() - FALL_S * 1000; } }
		}
	};

}
