// The mission itself, independent of how it is drawn: the beats, the two clocks, the reserve, the log, the cards,
// saving at the start of every beat, the consoles, and the title and pause screens. The 3D ship (src/view3d.js) and
// Flat mode (src/flat.js) are two front ends ("views") on this one game, so every action works the same in both
// (handoff section 5, Flat-mode twins).
//
// A view provides: showBeat( key, spawn ), prepare( key ), drawClocks( text ), drawReserve( units, total ),
// drawBoard( question, cards ), fade( to, seconds ) -> Promise, enter(), leave(), pauseInfo(), and `name`.

import { K, SCRIPT, LINKS } from './data.js';
import { BEATS, beatByKey, beatName, nextBeat, beatIndex, LEGS } from './beats.js';
import { createClocks, clockText, referenceLeg } from './clocks.js';
import { store } from './save.js';
import { consoleById, ROOMS } from './consoles.js';
import { $, el, openPanel, closePanel, panelOpen, toast, caption } from './ui.js';
import { AudioRig } from './audio.js';
import { createRadio } from './voice.js';

const RESERVE = K.game.reserve_units;
const SAVE_VERSION = 1;

export function createGame( { params } ) {

	const audio = new AudioRig();
	const radioVoice = createRadio( { audio, base: './audio/radio/', caption } );
	const saved = params.has( 'fresh' ) ? null : store.get();
	const options = Object.assign( { motion: false }, saved?.options || {} );

	const G = {
		seed: 0, name: '',         // build step 2 turns the name typed on the title screen into the seed
		beat: null,
		reserve: RESERVE,
		log: [], cards: [],
		clocks: createClocks(),
		tier: saved?.tier || null, // { key, auto } from the 3D view; Flat mode leaves it as it was
		// kept from the saved game, so saving a preference on the title screen never loses it
		checkpoint: saved?.checkpoint || null, ended: !! saved?.ended,
		playing: false, paused: false, busy: false
	};

	let view = null;

	// ---------------------------------------------------------------- saving (handoff 7.5)

	function record() {

		return {
			v: SAVE_VERSION, options, tier: G.tier, ended: G.ended,
			checkpoint: G.checkpoint || null
		};

	}

	// the snapshot taken at the start of a beat: what Continue and "restart this stop" go back to
	function takeCheckpoint() {

		G.checkpoint = {
			beat: G.beat, savedAt: Date.now(),
			seed: G.seed, name: G.name,
			reserve: G.reserve,
			log: G.log.slice(), cards: G.cards.slice(),
			clocks: G.clocks.snapshot(),
			tier: G.tier
		};
		store.set( record() );

	}

	function restore( cp ) {

		G.beat = cp.beat; G.seed = cp.seed ?? 0; G.name = cp.name ?? '';
		G.reserve = cp.reserve ?? RESERVE;
		G.log = ( cp.log || [] ).slice(); G.cards = ( cp.cards || [] ).slice();
		G.clocks = createClocks( cp.clocks );
		G.checkpoint = cp;

	}

	const savePrefs = () => store.set( record() );

	function logEntry( kind, text, extra = {} ) {

		G.log.push( { beat: G.beat, kind, text, earthYr: + G.clocks.earthYr.toFixed( 6 ), shipYr: + G.clocks.shipYr.toFixed( 6 ), reserve: G.reserve, ...extra } );

	}

	// ---------------------------------------------------------------- beats

	// the spawn point for a beat: departure starts on the bridge; every stop starts in the lab at the window
	const spawnFor = key => key === 'departure' ? 'bridge' : 'lab';

	function beginBeat( key, { resumed = false } = {} ) {

		G.beat = key;
		G.clocks.beta = 0;
		if ( ! resumed ) logEntry( 'beat', `Start of ${ beatName( key ) }` );
		takeCheckpoint();
		view.showBeat( key, spawnFor( key ) );
		// staged loading: the next beat's world is built while this one is played
		const nb = nextBeat( key );
		if ( nb ) setTimeout( () => view.prepare( nb.key ), 1500 );
		refresh();
		arrivalRadio( key );

	}

	// the radio line that plays on arrival (handoff section 10). Lines with numbers from the seed wait for build step 2.
	function arrivalRadio( key ) {

		const line = SCRIPT.radio.find( r => r.beat === key && ! /\{/.test( r.text ) && ( key === 'departure' ? r.id === 'A1' : true ) && r.id !== 'A3' );
		if ( line ) setTimeout( () => radio( line.id ), 1200 );

	}

	function radio( id ) {

		const r = SCRIPT.radio.find( x => x.id === id );
		if ( ! r ) return;
		const who = r.voice === 'B' ? 'MISSION CONTROL' : 'FLIGHT DIRECTOR';
		radioVoice.say( `${ id }.mp3`, `${ who }${ r.kind === 'live' ? '' : ' (recorded)' }:`, r.text );

	}

	const sleep = ms => new Promise( r => setTimeout( r, ms ) );

	// Graybox (until build steps 3 to 6 give each beat its tasks): go on to the next beat. The two interstellar legs
	// play as a time-lapse: both clocks spin, the ship's at the cruise rate.
	async function advance() {

		if ( G.busy ) return;
		const nb = nextBeat( G.beat );
		closePanel();
		if ( ! nb ) { finishGraybox(); return; }
		G.busy = true;
		await view.fade( 0, 0.6 );
		if ( LEGS[ G.beat ] ) {

			const leg = referenceLeg();
			G.clocks.beta = leg.beta;
			toast( `Cruise at ${ leg.beta.toFixed( 2 ) } c: ${ leg.lightYears.toFixed( 1 ) } light-years.`, 3000 );
			audio.rumble( 3.2, 0.25 );
			await view.fade( 0.35, 0.4 );
			await spin( leg.earthYr, 3000 );

		}

		G.busy = false;
		beginBeat( nb.key );
		await view.fade( 1, 0.9 );

	}

	// let Earth's clock run `years` over `ms` of real time (the ship's runs at its rate)
	function spin( years, ms ) {

		return new Promise( res => {

			let done = 0;
			const t0 = performance.now();
			const step = () => {

				const k = Math.min( 1, ( performance.now() - t0 ) / ms );
				const e = k * k * ( 3 - 2 * k );
				G.clocks.advance( years * e - done ); done = years * e;
				refreshClocks();
				if ( k < 1 ) requestAnimationFrame( step ); else res();

			};

			step();

		} );

	}

	function finishGraybox() {

		G.ended = true; savePrefs();
		openPanel( 'Mission complete (graybox)', b => {

			b.append( el( 'p', { text: 'This is where the verdict at the board, the debrief, the mission log and the completion code go (build step 6).' } ) );
			b.append( el( 'p', { class: 'hint', text: `Ship clock ${ G.clocks.shipYr.toFixed( 2 ) } yr, Earth clock ${ G.clocks.earthYr.toFixed( 2 ) } yr.` } ) );
			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', text: 'Back to the title screen', onclick: () => location.reload() } ) ) );

		} );

	}

	// ---------------------------------------------------------------- consoles (stubs until their build step)

	function use( id ) {

		if ( ! G.playing || G.busy ) return;
		const def = consoleById( id );
		if ( ! def ) return;
		audio.switchClick();
		const H = HANDLERS[ id ];
		if ( H ) H( def ); else stub( def );

	}

	function stub( def ) {

		openPanel( def.label, b => {

			b.append( el( 'p', { text: def.what } ) );
			b.append( el( 'p', { class: 'hint', text: `Graybox: this console gets its task in build step ${ def.step }.` } ) );

		} );

	}

	const HANDLERS = {

		nav( def ) {

			const nb = nextBeat( G.beat );
			openPanel( def.label, b => {

				const leg = referenceLeg();
				b.append( el( 'p', { html: `Now: <b>${ beatName( G.beat ) }</b>.` } ) );
				b.append( el( 'p', { class: 'hint', text: `The leg: ${ leg.lightYears.toFixed( 1 ) } light-years at ${ leg.beta.toFixed( 2 ) } c. The trip legs, orbits and the Lagrange sandbox come in build steps 3 to 5.` } ) );
				const go = el( 'button', { class: 'primary', text: nb ? `Graybox: go on to ${ beatName( nb.key ) }` : 'Graybox: finish the mission', onclick: () => advance() } );
				b.append( el( 'div', { class: 'actions' }, go ) );
				b.append( el( 'p', { class: 'hint', text: 'The game saves at the start of every stop.' } ) );
				linksFor( b, 'departure', 'navigation console' );

			} );

		},

		reserve( def ) {

			openPanel( def.label, b => {

				b.append( el( 'p', { class: 'big', text: `${ G.reserve } of ${ RESERVE } units` } ) );
				b.append( el( 'p', { text: def.what } ) );

			} );

		},

		board( def ) {

			openPanel( def.label, b => {

				b.append( el( 'p', { class: 'q', text: SCRIPT.mission_question } ) );
				if ( ! G.cards.length ) b.append( el( 'p', { class: 'hint', text: 'No cards yet. One is pinned here after each stop.' } ) );
				else b.append( el( 'ul', {}, ...G.cards.map( c => el( 'li', { text: `Stop ${ c.stop }: ${ c.title }` } ) ) ) );

			}, { wide: true } );

		},

		shelf( def ) {

			openPanel( def.label, b => {

				b.append( el( 'p', { text: def.what } ) );
				b.append( el( 'ul', {}, el( 'li', { text: 'The ship\'s twin vial, sealed before launch. Its twin stayed on Earth.' } ) ) );

			} );

		}

	};

	function linksFor( body, beat, where ) {

		const ls = LINKS.filter( l => l.beat === beat && l.where === where );
		if ( ! ls.length ) return;
		body.append( el( 'div', { class: 'links' }, ...ls.map( l => el( 'a', { href: l.url, target: '_blank', rel: 'noopener', class: 'btn ghost', text: l.not_nasa ? 'Read more (ESA)' : 'Read more at NASA' } ) ) ) );

	}

	// ---------------------------------------------------------------- HUD

	const cache = new Map();
	const setText = ( id, t ) => { if ( cache.get( id ) === t ) return; cache.set( id, t ); const e = $( id ); if ( e ) e.textContent = t; };
	let lastClock = '';

	function refreshClocks() {

		const t = clockText( G.clocks );
		setText( 'ckShipDate', t.ship.date ); setText( 'ckShipTime', t.ship.time ); setText( 'ckShipYr', t.ship.years ); setText( 'ckShipRate', t.ship.rate );
		setText( 'ckEarthDate', t.earth.date ); setText( 'ckEarthTime', t.earth.time ); setText( 'ckEarthYr', t.earth.years ); setText( 'ckEarthRate', t.earth.rate );
		const key = t.ship.time + t.earth.time + t.ship.rate;
		if ( key !== lastClock ) { lastClock = key; view?.drawClocks( t ); }

	}

	function refresh() {

		const b = beatByKey( G.beat );
		setText( 'beat', b ? beatName( b.key ) : '' );
		setText( 'objective', G.beat ? `Graybox: walk the ship; the navigation console on the bridge goes on to the next stop.` : '' );
		view?.drawReserve( G.reserve, RESERVE );
		view?.drawBoard( SCRIPT.mission_question, G.cards );
		refreshClocks();

	}

	// ---------------------------------------------------------------- title, pause

	function hudVisible( on ) { for ( const id of [ 'hudTL', 'hudClocks' ] ) $( id ).hidden = ! on; view?.hud?.( on ); }

	function enter() {

		audio.start();
		$( 'title' ).hidden = true; $( 'pause' ).hidden = true;
		G.playing = true; G.paused = false;
		hudVisible( true );
		view.enter();

	}

	function start() {

		G.seed = 0; G.name = ( $( 'nameInput' )?.value || '' ).trim(); // the seed function arrives in build step 2
		G.reserve = RESERVE; G.log = []; G.cards = []; G.clocks = createClocks(); G.ended = false;
		enter();
		beginBeat( 'departure' );

	}

	function resume() {

		restore( saved.checkpoint );
		enter();
		beginBeat( G.beat, { resumed: true } );
		toast( `Resumed at the start of ${ beatName( G.beat ) }.`, 3500 );

	}

	function showPause() {

		if ( ! G.playing || G.paused ) return;
		G.paused = true;
		const where = store.persistent === false ? 'This browser is not letting the game save, so progress lasts only until the page is closed. Opening the game in a new tab may help.' : 'The game saves in this browser at the start of every stop.';
		$( 'pauseInfo' ).textContent = `${ beatName( G.beat ) } · reserve ${ G.reserve } of ${ RESERVE } units · ${ view.pauseInfo() }`;
		$( 'pauseSave' ).textContent = where;
		$( 'pause' ).hidden = false;
		view.leave();

	}

	function hidePause() { $( 'pause' ).hidden = true; G.paused = false; view.enter(); }

	function restartBeat() {

		$( 'pause' ).hidden = true; G.paused = false;
		restore( G.checkpoint );
		view.enter();
		beginBeat( G.beat, { resumed: true } );

	}

	function wireScreens() {

		$( 'titleQuestion' ).textContent = SCRIPT.mission_question;
		$( 'namePrompt' ).textContent = `${ SCRIPT.title_screen.name_prompt } ${ SCRIPT.title_screen.note }`;
		const ck = saved?.checkpoint;
		if ( ck && ! saved.ended && beatIndex( ck.beat ) >= 0 ) {

			$( 'btnContinue' ).hidden = false;
			$( 'btnContinue' ).textContent = `Continue (${ beatName( ck.beat ) })`;
			if ( ck.name && $( 'nameInput' ) ) $( 'nameInput' ).value = ck.name;

		}

		$( 'btnStart' ).addEventListener( 'click', start );
		$( 'btnContinue' ).addEventListener( 'click', resume );
		$( 'btnResume' ).addEventListener( 'click', hidePause );
		$( 'btnRestartBeat' ).addEventListener( 'click', restartBeat );
		$( 'panelClose' ).addEventListener( 'click', () => closePanel() );
		for ( const id of [ 'optMotion', 'pMotion' ] ) {

			const box = $( id );
			box.checked = options.motion;
			box.addEventListener( 'change', () => { options.motion = box.checked; for ( const o of [ 'optMotion', 'pMotion' ] ) $( o ).checked = options.motion; savePrefs(); } );

		}

		addEventListener( 'keydown', e => {

			if ( panelOpen() && e.code === 'Escape' ) { e.preventDefault(); closePanel(); return; }
			// Esc only ever opens the pause screen: when it also releases the pointer lock, the browser may deliver it too
			if ( e.code === 'Escape' && G.playing && ! panelOpen() && ! G.paused ) showPause();

		} );

	}

	// ---------------------------------------------------------------- the clock tick

	function tick( dt ) {

		if ( G.playing && ! G.paused && ! G.busy ) { G.clocks.tickSeconds( dt ); refreshClocks(); }

	}

	return {
		G, options, audio, BEATS, ROOMS,
		attach( v ) { view = v; wireScreens(); refresh(); },
		use, advance, showPause, hidePause, tick, refresh, radio,
		setTier( key, auto ) { G.tier = { key, auto }; savePrefs(); },
		get saved() { return saved; },
		get active() { return G.playing && ! G.paused && ! G.busy && ! panelOpen() && $( 'title' ).hidden; },
		// for the automated tests (dev server only)
		debug: { store, takeCheckpoint, restore, beginBeat, spin }
	};

}
