// Stop 3: the dry lake bed (handoff section 8).
//
//   fire the impactor gun at a pale basin (through the window)  ->  the flash's bright lines: calcium, sodium and
//   potassium, with no Doppler correction needed  ->  the glow's peak gives the temperature (Wien)  ->  the Impacts
//   card  ->  the drop probe drills the mudstone  ->  the powder cup, carried to the GC-MS oven  ->  three alkanes,
//   named from their mass spectra, and the acid each was before the oven  ->  card 3  ->  the Curiosity card  ->
//   the burn for the gas giant's Trojan point
//
// Mistakes (handoff 7.2): a shot that misses the basin gives a faint flash with no lines; the second impactor is free
// and each one after it costs 1 unit; after three misses the gun locks on and the next shot hits. A wrong alkane or
// acid costs 1 unit (re-run). The temperature costs nothing: the first miss shows the formula, the second the worked
// answer. The gun is an aimed action: outlined after 20 s, and it fires on a basin by itself after 30 s.

import { FEEDBACK, K, MS, ATOMIC, sci, say, fmt } from '../data.js';
import { STOP3 } from '../skygeo.js';
import { numberQuestion, multipleChoice } from '../widgets.js';
import { flashChart, chromatogram, msChart } from '../spectra.js';

const DRILL_S = 8; // how long the drop probe takes to drill and come back (a pacing value, not a number shown)
const WIEN = K.physics.wien_constant_nm_K;
const ALKANES = Object.keys( MS ).filter( k => MS[ k ].stop === 'stop3' ); // decane, undecane, dodecane, in GC order
const carbons = k => + /^C(\d+)/.exec( MS[ k ].formula )[ 1 ];
// the lines the flash shows, grouped by element, from data/atomic_lines.json
const ELEMENTS = [ 'Ca', 'Na', 'K' ].map( el => ( { el, name: ATOMIC.lines.find( l => l.element === el ).name, lines: ATOMIC.lines.filter( l => l.element === el && l.used_at.includes( 'stop3' ) ) } ) );
const cap = s => s[ 0 ].toUpperCase() + s.slice( 1 );

export function createStop3( ctx ) {

	const { G, T, el } = ctx;
	const m = () => G.m;
	const F = FEEDBACK.stop3;
	const st = {
		shots: 0, misses: 0, hit: false, lines: Object.fromEntries( ELEMENTS.map( e => [ e.el, { crossed: [] } ] ) ), wien: {},
		cardShown: false, dropSent: false, loaded: false,
		alkanes: Object.fromEntries( ALKANES.map( k => [ k, { name: { crossed: [] }, acid: { crossed: [] } } ] ) ),
		pinned: false
	};

	// ---------------------------------------------------------------- the gun

	function aim( dir ) {

		if ( st.hit ) { ctx.toast( F.gun.done ); return 'done'; }
		let hit = STOP3.hit( dir );
		if ( ! hit ) { ctx.toast( F.gun.nothing ); return null; }
		if ( st.misses >= 3 ) hit = 'basin'; // locked on
		fire( hit === 'basin', dir, false );
		return hit;

	}

	function fire( onBasin, dir, auto ) {

		st.shots ++;
		const dist = STOP3.planet.dist - STOP3.planet.radius;
		ctx.view.flash( dir, dist, onBasin ? 1 : 0.15 );
		ctx.audio.rumble( 0.8, onBasin ? 0.3 : 0.12 );
		if ( onBasin ) {

			st.hit = true;
			ctx.stopHandsOn( 'basin3' );
			ctx.log( 'note', auto ? 'The gun locked onto a basin and fired after 30 s' : `Impactor ${ st.shots } hit a pale basin` );
			ctx.toast( auto ? F.gun.auto : F.gun.hit, 4000 );

		} else {

			st.misses ++;
			ctx.toast( ctx.scriptLine( 'stop3.miss' ), 3500 );
			ctx.mistake( { what: 'The impactor missed the basin', recovery: st.misses === 1 ? F.gun.free : F.gun.extra, cost: st.misses === 1 ? 0 : 1 } );
			if ( st.misses === 3 ) setTimeout( () => ctx.toast( F.gun.locked, 4000 ), 1800 );

		}

		ctx.refresh();

	}

	// ---------------------------------------------------------------- the visible spectrograph: lines and temperature

	function visPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.hit ) { b.append( el( 'p', { text: F.lines.no_flash } ) ); if ( st.shots ) { const h = el( 'div' ); b.append( h ); flashChart( h, { label: 'A faint flash' } ); } return; }
			b.append( el( 'p', { class: 'q', text: F.lines.title } ) );
			const h = el( 'div' );
			b.append( h );
			flashChart( h, { peakNm: m().stop3.flash_peak_nm, wien: WIEN, lines: ELEMENTS.flatMap( e => e.lines.map( l => ( { nm: l.shown_nm, label: l.shown_nm.toFixed( 2 ) } ) ) ) } );
			const card = el( 'div', { class: 'refcard' } );
			card.append( el( 'table', { class: 'log' }, ...ATOMIC.lines.map( l => el( 'tr', {}, el( 'th', { text: l.name } ), el( 'td', { text: `${ l.shown_nm.toFixed( 2 ) } nm` } ) ) ) ) );
			b.append( el( 'details', {}, el( 'summary', { text: 'Reference card: atomic lines in vacuum' } ), card ) );
			const shift = K.game.sodium_rest_vacuum_nm[ 0 ] * K.game.stop3.orbital_speed_km_per_s / K.physics.c_km_per_s;
			b.append( el( 'p', { class: 'hint', text: say( F.lines.doppler, G.fctx, { speed: fmt( K.game.stop3.orbital_speed_km_per_s, 1 ), shift: fmt( shift, 3 ) } ) } ) );
			let allMatched = true;
			for ( const e of ELEMENTS ) {

				const s = st.lines[ e.el ];
				const v = { lines: e.lines.map( l => l.shown_nm.toFixed( 2 ) ).join( ' and ' ), element: cap( e.name ) };
				const reasons = Object.fromEntries( F.lines.elements.map( name => {

					const other = ELEMENTS.find( x => cap( x.name ) === name );
					return [ name, name === cap( e.name ) ? say( F.lines.right, G.fctx, v ) : say( F.lines.wrong, G.fctx, { element: name, at: other.lines.map( l => l.shown_nm.toFixed( 2 ) ).join( ' and ' ) } ) ];

				} ) );
				multipleChoice( b, { prompt: say( F.lines.prompt, G.fctx, v ), choices: F.lines.elements, answer: cap( e.name ), reasons, state: s, onPick( c, ok ) { ctx.answer( `The flash line at ${ v.lines } nm`, c, ok ); if ( ok ) setTimeout( () => visPanel( def ), 600 ); } } );
				if ( ! s.solved ) { allMatched = false; break; }

			}

			if ( allMatched ) numberQuestion( b, {
				prompt: T( 'stop3.wien.prompt' ), unit: T( 'stop3.wien.unit' ), state: st.wien,
				judge: v => ( { ok: v >= m().stop3.accept_temperature_K[ 0 ] - 1e-9 && v <= m().stop3.accept_temperature_K[ 1 ] + 1e-9, feedback: T( 'stop3.wien.feedback', { wien: sci( WIEN, 3 ) } ) } ),
				worked: T( 'stop3.wien.worked', { wien: sci( WIEN, 3 ) } ), rightText: T( 'stop3.wien.right' ),
				onMiss: v => ctx.answer( 'The flash\'s temperature', `${ v } K`, false ),
				onDone( v, ok ) { if ( ok ) ctx.answer( 'The flash\'s temperature', `${ v } K`, true ); setTimeout( meaning, 1500 ); }
			} );
			if ( st.wien.done ) b.append( el( 'p', { class: 'done', text: T( 'stop3.wien.meaning' ) } ) );
			ctx.linksFor( b, 'stop3', 'visible spectrograph' );

		}, { id: 'vis', wide: true } );

	}

	// what the temperature means, then the Impacts card (shown after the flash is read, before the drop probe)
	function meaning() {

		if ( st.cardShown ) return;
		st.cardShown = true;
		ctx.toast( T( 'stop3.wien.meaning' ), 7000 );
		ctx.missionCard( 'stop3.impacts' );
		ctx.refresh();

	}

	// ---------------------------------------------------------------- the drop probe and the powder cup

	function probesPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.wien.done ) { b.append( el( 'p', { text: F.drop.need_flash } ) ); return; }
			if ( st.dropSent ) { b.append( el( 'p', { text: st.loaded ? F.sample.loaded : F.drop.drilling } ) ); return; }
			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'drop', text: F.drop.launch, onclick: () => sendDrop() } ) ) );

		}, { id: 'probes' } );

	}

	function sendDrop() {

		if ( st.dropSent ) return;
		st.dropSent = true;
		ctx.closePanel();
		ctx.audio.rumble( 1.4, 0.22 );
		ctx.toast( F.drop.sent, 3000 );
		ctx.log( 'note', 'Sent the drop probe to the basin' );
		st.drillTimer = setTimeout( () => ctx.toast( F.drop.drilling, 3000 ), 3000 );
		st.dropTimer = setTimeout( cupHome, DRILL_S * 1000 );
		ctx.refresh();

	}

	function cupHome() {

		if ( st.cupHome ) return;
		st.cupHome = true;
		clearTimeout( st.drillTimer );
		ctx.sampleArrives( { item: F.sample.item, dest: 'gcms', destName: F.sample.dest, onLoaded() { st.loaded = true; ctx.toast( F.sample.loaded, 4000 ); ctx.refresh(); } } );

	}

	// ---------------------------------------------------------------- the GC-MS: three alkanes, and the acids they came from

	function gcmsPanel( def ) {

		ctx.openPanel( def.label, b => {

			if ( ! st.loaded ) { b.append( el( 'p', { text: T( 'stop3.objective.carry' ) } ) ); return; }
			b.append( el( 'p', { class: 'hint', text: F.alkanes.chromatogram } ) );
			const h = el( 'div' );
			b.append( h );
			chromatogram( h, { sizes: [ 0.93, 1.0, 0.9 ] } ); // similar sizes (invented for the game: no even-chain preference)
			ALKANES.forEach( ( k, i ) => alkane( b, k, i + 1, def ) );

		}, { id: 'gcms', wide: true } );

	}

	function alkane( body, k, n, def ) {

		const c = MS[ k ], s = st.alkanes[ k ], cn = carbons( k ), M = c.molecular_ion_mz;
		const sec = el( 'section', { class: 'grain', 'data-compound': String( n ) } );
		sec.append( el( 'h3', { text: `Peak ${ n }` } ) );
		const h = el( 'div' );
		sec.append( h );
		msChart( h, { peaks: c.peaks, label: `Mass spectrum of peak ${ n }` } );
		body.append( sec );
		const A = F.alkanes, names = A.alkane_names, acids = A.acid_names;
		const nameChoices = Object.values( names ).slice( 0, 5 );
		const nameReasons = Object.fromEntries( Object.entries( names ).map( ( [ cc, nm ] ) => [ nm, + cc === cn ? say( A.name_right, G.fctx, { M, carbons: cn } ) : say( A.name_wrong, G.fctx, { name: nm, c: cc, h: 2 * cc + 2, mass: 14 * cc + 2, M } ) ] ) );
		multipleChoice( sec, {
			prompt: say( A.name_prompt, G.fctx, { n } ), choices: nameChoices, answer: names[ cn ], reasons: nameReasons, state: s.name,
			onPick( ch, ok ) { ctx.answer( `Peak ${ n }: the alkane`, ch, ok ); if ( ! ok ) ctx.mistake( { what: `Peak ${ n }: wrong alkane, ${ ch }`, recovery: A.recovery } ); else setTimeout( () => gcmsPanel( def ), 600 ); }
		} );
		if ( ! s.name.solved ) return;

		const acidCarbons = [ cn - 1, cn, cn + 1, cn + 2 ];
		const v = { alkane: names[ cn ].toLowerCase() };
		const acidReasons = Object.fromEntries( acidCarbons.map( cc => {

			const acid = acids[ cc ];
			const t = cc === cn + 1 ? say( A.acid_right, G.fctx, { ...v, acid } ) : cc === cn ? A.acid_same : cc < cn ? say( A.acid_fewer, G.fctx, { ...v, acid } ) : A.acid_two;
			return [ acid, t ];

		} ) );
		multipleChoice( sec, {
			prompt: say( A.acid_prompt, G.fctx, v ), choices: acidCarbons.map( cc => acids[ cc ] ), answer: acids[ cn + 1 ], reasons: acidReasons, state: s.acid,
			onPick( ch, ok ) {

				ctx.answer( `Peak ${ n }: the acid before the oven`, ch, ok );
				if ( ! ok ) ctx.mistake( { what: `Peak ${ n }: wrong acid, ${ ch }`, recovery: A.recovery } );
				else if ( ALKANES.every( x => st.alkanes[ x ].acid.solved ) ) setTimeout( () => { ctx.closePanel(); ctx.cardReady( 3 ); }, 1800 );
				else setTimeout( () => gcmsPanel( def ), 600 );

			}
		} );

	}

	// ---------------------------------------------------------------- what to do next

	function objective() {

		const o = k => T( `stop3.objective.${ k }` );
		if ( st.pinned ) return o( 'transfer' );
		if ( ! st.hit ) return o( 'gun' );
		if ( ELEMENTS.some( e => ! st.lines[ e.el ].solved ) ) return o( 'lines' );
		if ( ! st.wien.done ) return o( 'wien' );
		if ( ! st.dropSent ) return o( 'drop' );
		if ( ! st.cupHome ) return o( 'drilling' );
		if ( ! st.loaded ) return o( 'carry' );
		return o( 'alkanes' );

	}

	const gunPanel = def => ctx.openPanel( def.label, b => {

		b.append( el( 'p', { text: say( F.gun.status, G.fctx, { left: Math.max( 0, 2 - st.shots ) } ) } ) );
		b.append( el( 'p', { class: 'hint', text: st.hit ? F.gun.done : T( 'stop3.objective.gun' ) } ) );
		ctx.linksFor( b, 'stop3', 'gun console' );

	}, { id: 'gun' } );

	return {
		start() { ctx.startHandsOn( 'basin3', () => fire( true, STOP3.basinDirs[ 0 ], true ) ); },
		aim,
		get aimDone() { return st.hit; },
		aimStart: STOP3.basinDirs[ 0 ],
		aimWords: F.gun,
		objective,
		state: st,
		onPinned( stop ) { if ( stop === 3 ) { st.pinned = true; ctx.missionCard( 'stop3.curiosity' ); ctx.refresh(); } },
		handlers: {
			window() { if ( st.hit ) ctx.toast( F.gun.done ); else ctx.view.aim(); },
			gun: gunPanel,
			vis: visPanel,
			probes: probesPanel,
			gcms: gcmsPanel,
			nav( def ) {

				ctx.openPanel( def.label, b => {

					if ( st.pinned ) b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', 'data-act': 'go', text: 'Burn for the Trojan point: go on to Stop 4: The Trojan asteroid', onclick: () => ctx.advance() } ) ) );
					else b.append( el( 'p', { class: 'hint', text: objective() } ) );

				}, { id: 'nav' } );

			}
		},
		debug: {
			solve() {

				st.hit = true; st.shots = Math.max( 1, st.shots ); ctx.stopHandsOn( 'basin3' );
				for ( const e of ELEMENTS ) st.lines[ e.el ].solved = true;
				Object.assign( st.wien, { done: true, value: m().stop3.flash_temperature_K } );
				st.cardShown = st.dropSent = st.cupHome = st.loaded = true;
				for ( const k of ALKANES ) { st.alkanes[ k ].name.solved = true; st.alkanes[ k ].acid.solved = true; }
				ctx.closePanel();
				ctx.cardReady( 3 );

			},
			skipDrill() { clearTimeout( st.dropTimer ); cupHome(); }
		}
	};

}
