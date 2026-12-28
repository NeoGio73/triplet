// The mission itself, independent of how it is drawn: the student's seed and numbers, the beats, the two clocks, the
// reserve and the mission log, the evidence board, saving at the start of every beat, the consoles, and the title and
// pause screens. The 3D ship (src/view3d.js) and Flat mode (src/flat.js) are two front ends ("views") on this one
// game, so every action works the same in both (handoff section 5, Flat-mode twins).
//
// A view provides: showBeat( key, spawn ), prepare( key ), drawClocks( text ), drawReserve( units, total ),
// drawBoard( question, pinnedStops ), showCards( cards, { pinned } ), holdCard( card | null ), flipCard( stop, back ),
// outline( target, on ), fade( to, seconds ) -> Promise, enter(), leave(), hud( on ), pauseInfo(), and `name`.

import { K, SCRIPT, FEEDBACK, LINKS, MISSIONS, fmt, fillContext, say } from './data.js';
import { seedFromText } from './mission.js';
import { BEATS, beatByKey, beatName, nextBeat, beatIndex, LEGS } from './beats.js';
import { createClocks, clockText } from './clocks.js';
import { store } from './save.js';
import { consoleById, ROOMS } from './consoles.js';
import { RESERVE, rating, ratingText, entry, renderLog } from './log.js';
import { cardFor, renderBoard } from './board.js';
import { $, el, openPanel, closePanel, panelOpen, panelId, toast, caption, trapFocus } from './ui.js';
import { AudioRig } from './audio.js';
import { createRadio } from './voice.js';
import { createDeparture } from './beats/departure.js';
import { createStop1 } from './beats/stop1.js';
import { createStop2 } from './beats/stop2.js';
import { createStop3 } from './beats/stop3.js';
import { createStop4 } from './beats/stop4.js';
import { createStop5 } from './beats/stop5.js';
import { createReturn } from './beats/return.js';

// the beats that have their tasks; the others are still graybox (build steps 5 and 6)
const CONTROLLERS = { departure: createDeparture, stop1: createStop1, stop2: createStop2, stop3: createStop3, stop4: createStop4, stop5: createStop5, return: createReturn };
// the instruments a container could be put in by mistake
const INSTRUMENTS = [ 'vis', 'ir', 'gcms', 'nmr', 'polarimeter' ];

const SAVE_VERSION = 2;
// An aimed or hands-on action: after 20 s without success the target is outlined; after 30 s it completes itself
// (handoff 7.2). Counted only while the student is playing, not while paused or reading another console.
const HANDS_ON = { outlineAfterS: 20, completesAfterS: 30 };
// the console where each hands-on action happens in Flat mode
const ACTION_PANEL = { throttle: 'throttle', star: 'window', basin: 'window', moon: 'window', basin3: 'window', arcs: 'window', walk: 'walk', sight: 'walk' };
// the radio line that plays on arrival at each beat (handoff section 10); A3 plays at the comms console (build step 3)
const ARRIVAL_RADIO = { departure: 'A1', stop2: 'A4', stop3: 'A5', stop4: 'A6', stop5: 'A7', return: 'B1' };
const stopNumber = key => { const m = /^stop(\d)$/.exec( key || '' ); return m ? + m[ 1 ] : null; };

// the saved seconds per beat, kept only for known beats and finite, non-negative numbers
function playedFrom( p ) {

	const out = {};
	if ( p && typeof p === 'object' ) for ( const b of BEATS ) if ( Number.isFinite( p[ b.key ] ) && p[ b.key ] >= 0 ) out[ b.key ] = p[ b.key ];
	return out;

}

export function createGame( { params } ) {

	const audio = new AudioRig();
	const radioVoice = createRadio( { audio, base: './audio/radio/', caption } );
	const saved = params.has( 'fresh' ) ? null : store.get();
	// reduced motion starts from the system's setting until the student chooses; flat: Flat mode chosen under Graphics
	const options = Object.assign( { motion: matchMedia( '(prefers-reduced-motion: reduce)' ).matches, flat: false }, saved?.options || {} );
	// ?seed=N, for the tests and for reproducing a problem a student reports (the mission log shows the seed)
	const urlSeed = ( () => { const s = params.get( 'seed' ); return s !== null && /^\d{1,10}$/.test( s ) && + s <= 0xffffffff ? + s : null; } )();

	const G = {
		seed: 0, name: '', m: MISSIONS.mission( 0 ), fctx: fillContext( MISSIONS.mission( 0 ) ),
		beat: null,
		reserve: RESERVE,
		log: [],
		cards: [],          // the stops whose card is pinned
		flags: {},          // small answers to keep, such as the light question on the back of card 4
		cardReady: null,    // the stop whose card is in the student's hand, waiting to be pinned
		heard: [],          // the radio lines played in this beat, for the comms console
		sample: null,       // a container on its way from where it arrives to the instrument that reads it
		clocks: createClocks(),
		tier: saved?.tier || null, // { key, auto } from the 3D view; Flat mode leaves it as it was
		// kept from the saved game, so saving a preference on the title screen never loses it
		checkpoint: saved?.checkpoint || null, ended: !! saved?.ended,
		// seconds of play in each beat, for the mission log's "Time played" (kept outside the checkpoint, so restarting a
		// stop or reloading the page never takes time back)
		played: playedFrom( saved?.played ),
		playing: false, paused: false, busy: false
	};

	let view = null, beat = null; // beat: the controller of the current beat, if it has its tasks yet
	const setSeed = seed => { G.seed = seed; G.m = MISSIONS.mission( seed ); G.fctx = fillContext( G.m ); };

	// ---------------------------------------------------------------- saving (handoff 7.5)

	const record = () => ( { v: SAVE_VERSION, options, tier: G.tier, ended: G.ended, checkpoint: G.checkpoint || null, played: G.played } );
	const savePrefs = () => store.set( record() );
	// the time played so far is saved when the tab is hidden or closed, not only at the start of each beat
	const keepPlayed = () => { if ( G.playing ) savePrefs(); };
	document.addEventListener( 'visibilitychange', () => { if ( document.hidden ) keepPlayed(); } );
	addEventListener( 'pagehide', keepPlayed );

	// the snapshot taken at the start of a beat: what Continue and "Restart this stop" go back to
	function takeCheckpoint() {

		G.checkpoint = {
			beat: G.beat, savedAt: Date.now(),
			seed: G.seed, name: G.name,
			reserve: G.reserve,
			log: G.log.slice(), cards: G.cards.slice(), flags: JSON.parse( JSON.stringify( G.flags ) ),
			clocks: G.clocks.snapshot(),
			tier: G.tier
		};
		store.set( record() );

	}

	function restore( cp ) {

		G.beat = cp.beat; setSeed( cp.seed ?? 0 ); G.name = cp.name ?? '';
		G.reserve = cp.reserve ?? RESERVE;
		G.log = ( cp.log || [] ).slice();
		G.cards = ( cp.cards || [] ).filter( c => typeof c === 'number' );
		G.flags = JSON.parse( JSON.stringify( cp.flags || {} ) );
		G.clocks = createClocks( cp.clocks );
		G.checkpoint = cp;

	}

	const log = ( kind, text, extra ) => G.log.push( entry( G, kind, text, extra ) );

	// ---------------------------------------------------------------- the reserve (handoff 7.2)

	/**
	 * A mistake: it is logged, and its recovery spends 1 unit of reserve while there is any. At 0 units the recovery
	 * still happens and the mistake is only logged. cost 0 is for a mistake whose cost is something else (the lost
	 * reading at Stop 5, a free retry). Returns true if a unit was spent.
	 */
	function mistake( { what, recovery = '', cost = 1 } ) {

		const spent = cost > 0 && G.reserve > 0;
		if ( spent ) G.reserve -= 1;
		log( 'mistake', what, { recovery, spent } );
		audio.chime( false );
		if ( spent ) toast( `${ recovery ? recovery + '. ' : '' }1 unit of reserve spent: ${ G.reserve } of ${ RESERVE } left.`, 4200 );
		else if ( cost > 0 ) toast( `${ recovery ? recovery + '. ' : '' }The reserve is empty, so this is only logged.`, 4200 );
		refresh();
		return spent;

	}

	/** An answer, right or wrong, for the log. Wrong answers that cost something also call mistake(). */
	function answer( question, given, ok ) { log( 'answer', question, { given: String( given ), ok: ok === null ? null : !! ok } ); }

	// ---------------------------------------------------------------- hands-on actions (handoff 7.2)

	// One timer per target, so an aim waiting in the window keeps its time while the student drags a spectrum.
	// A timer with `panel` counts only while that console is open (the drag happens on its screen); the others count
	// only while no console is open. onOutline( on ) outlines a target the view does not own (a chart's rest marks).
	const handsOn = new Map();

	function startHandsOn( target, done, { panel = null, onOutline = null } = {} ) {

		const h = handsOn.get( target );
		if ( h ) { Object.assign( h, { done, panel, onOutline } ); if ( h.outlined ) ( onOutline || ( on => view.outline( target, on ) ) )( true ); return; }
		handsOn.set( target, { target, t: 0, outlined: false, done, panel, onOutline } );

	}

	function stopHandsOn( target ) {

		for ( const h of target ? [ handsOn.get( target ) ].filter( Boolean ) : [ ...handsOn.values() ] ) {

			if ( h.outlined ) ( h.onOutline || ( on => view.outline( h.target, on ) ) )( false );
			handsOn.delete( h.target );

		}

	}

	function tickHandsOn( dt ) {

		if ( ! G.playing || G.paused || G.busy ) return;
		for ( const h of [ ...handsOn.values() ] ) {

			// counts with no console open, or with the console of this very action open (Flat mode's twins are consoles)
			if ( h.panel ? panelId() !== h.panel : panelOpen() && panelId() !== ACTION_PANEL[ h.target ] ) continue;
			h.t += dt;
			if ( ! h.outlined && h.t >= HANDS_ON.outlineAfterS ) { h.outlined = true; ( h.onOutline || ( on => view.outline( h.target, on ) ) )( true ); }
			if ( h.t >= HANDS_ON.completesAfterS ) { stopHandsOn( h.target ); h.done( true ); }

		}

	}

	// ---------------------------------------------------------------- carrying a sample (handoff 7.4: pick up, walk, set down)
	// A container arrives (the probe bay, or the airlock at Stop 4); the student picks it up, carries it to the
	// instrument that reads it and loads it. It is a hands-on action: outlined after 20 s, done by itself after 30 s.
	// In Flat mode it is one "Load sample" button (handoff section 5).

	const carryWords = () => ( { item: G.sample.item, dest: G.sample.destName, where: G.sample.where } );
	const C = key => say( FEEDBACK.carry[ key ], G.fctx, carryWords() );

	function sampleArrives( { item, dest, destName, where = 'probe bay', at = 'bay', onLoaded } ) {

		G.sample = { item, dest, destName, where, at, onLoaded };
		view.showSample( at, item );
		startHandsOn( 'carry', () => loadSample( true ) );
		if ( at !== 'hand' ) audio.rumble( 1.0, 0.18 );
		toast( C( at === 'hand' ? 'taken' : 'arrived' ), 4500 ); // a container filled in the student's hands, or one that arrives
		refresh();

	}

	function pickUp() {

		if ( ! G.sample || G.sample.at === 'hand' ) return;
		G.sample.at = 'hand';
		view.showSample( 'hand', G.sample.item );
		audio.switchClick();
		toast( C( 'taken' ), 4000 );
		refresh();

	}

	function loadSample( auto = false ) {

		const smp = G.sample;
		if ( ! smp ) return;
		stopHandsOn( 'carry' );
		G.sample = null;
		view.showSample( null );
		log( 'note', auto ? `The ${ smp.item } was loaded after 30 s` : `Loaded the ${ smp.item } into the ${ smp.destName }` );
		audio.chime( true );
		toast( say( FEEDBACK.carry[ auto ? 'auto' : 'loaded' ], G.fctx, { item: smp.item, dest: smp.destName, where: smp.where } ), 4000 );
		smp.onLoaded?.( auto );
		refresh();

	}

	/** Using a console while a container is about: take it, load it, or say where it goes. True if that was all. */
	function carryUse( id ) {

		const smp = G.sample;
		if ( ! smp ) return false;
		if ( smp.at !== 'hand' && ( ( smp.at === 'bay' && id === 'probes' ) || ( smp.at === 'airlock' && id === 'airlock' ) ) ) { pickUp(); return true; }
		if ( smp.at === 'hand' && id === smp.dest ) { loadSample( false ); return true; }
		if ( smp.at === 'hand' && INSTRUMENTS.includes( id ) ) { toast( C( 'not_here' ) ); return true; }
		if ( smp.at !== 'hand' && id === smp.dest ) { toast( C( 'empty' ) ); return true; }
		return false;

	}

	// ---------------------------------------------------------------- the evidence board (handoff 7.1)

	const cardsList = () => G.cards.map( s => cardFor( s, G.m ) );
	const flipped = new Set();

	/** The end of a stop: its card comes out, and the student carries it to the board. */
	function cardReady( stop ) {

		if ( G.cards.includes( stop ) || G.cardReady ) return;
		G.cardReady = stop;
		const c = cardFor( stop, G.m );
		view.holdCard( c );
		startHandsOn( 'board', () => pinCard( true ) );
		audio.switchClick();
		closePanel();
		toast( `Card ${ stop }, "${ c.title }", is in your hand. Pin it to the evidence board in the lab.`, 5000 );
		refresh();

	}

	function pinCard( auto = false ) {

		const stop = G.cardReady;
		if ( ! stop ) return;
		stopHandsOn( 'board' );
		G.cardReady = null;
		G.cards.push( stop ); G.cards.sort( ( a, b ) => a - b );
		const c = cardFor( stop, G.m );
		log( 'card', `Card ${ stop } pinned: ${ c.title }${ auto ? ' (it pinned itself after 30 s)' : '' }` );
		view.holdCard( null );
		view.showCards( cardsList(), { pinned: stop } );
		audio.chime( true );
		toast( `Card ${ stop } pinned: ${ c.title }. ${ c.says }`, 6500 );
		refresh();
		beat?.onPinned?.( stop );

	}

	/** A mission card (handoff section 10): the real mission behind the stop, with its links. */
	function missionCard( id, { then = null } = {} ) {

		const c = SCRIPT.mission_cards.find( k => k.id === id );
		if ( ! c ) return;
		log( 'note', `Mission card: ${ c.title }` );
		openPanel( c.title, b => {

			b.append( el( 'p', { text: c.body } ) );
			if ( c.credit ) b.append( el( 'p', { class: 'hint', text: `Credit: ${ c.credit }` } ) );
			readMore( b, c.links.map( u => LINKS.find( l => l.url === u ) ).filter( Boolean ) );

		}, { id: 'card:' + id, onClose: then ? () => setTimeout( then, 250 ) : null } );

	}

	function openBoard() {

		G.flags.aldol ??= { crossed: [], solved: false };
		openPanel( 'Evidence board', b => renderBoard( b, {
			cards: cardsList(), flipped, questionState: G.flags.aldol,
			reduced: options.motion || matchMedia( '(prefers-reduced-motion: reduce)' ).matches,
			onFlip( stop ) { if ( flipped.has( stop ) ) flipped.delete( stop ); else flipped.add( stop ); view.flipCard( stop, flipped.has( stop ) ); audio.switchClick(); openBoard(); },
			// the light question: logged, costs no reserve, never blocks
			onAnswer( choice, ok ) { answer( 'Card 4: the reaction that joins the two aldehydes', choice, ok ); }
		} ), { wide: true } );

	}

	// ---------------------------------------------------------------- beats

	// the spawn point for a beat: departure starts on the bridge; every stop starts in the lab at the window
	const spawnFor = key => key === 'departure' ? 'bridge' : 'lab';

	function beginBeat( key, { resumed = false } = {} ) {

		G.beat = key;
		G.clocks.beta = 0;
		G.cardReady = null; stopHandsOn(); flipped.clear(); G.heard = []; G.sample = null;
		if ( ! resumed ) log( 'beat', `Start of ${ beatName( key ) }` );
		takeCheckpoint();
		view.showBeat( key, spawnFor( key ) );
		view.holdCard( null );
		view.showSample( null );
		view.showCards( cardsList(), {} );
		beat = CONTROLLERS[ key ]?.( ctx ) || null;
		beat?.start?.();
		// staged loading: the next beat's world is built while this one is played
		const nb = nextBeat( key );
		if ( nb ) setTimeout( () => view.prepare( nb.key ), 1500 );
		refresh();
		if ( ARRIVAL_RADIO[ key ] ) setTimeout( () => radio( ARRIVAL_RADIO[ key ] ), 1200 );

	}

	function radio( id ) {

		const r = SCRIPT.radio.find( x => x.id === id );
		if ( ! r ) return;
		const who = r.voice === 'B' ? 'MISSION CONTROL' : 'FLIGHT DIRECTOR';
		// B1 carries two numbers that depend only on the leg, so it is recorded once for each leg length (handoff 10)
		const file = r.numbers_from_seed ? `${ id }-${ Math.round( G.m.departure.leg_light_years * 10 ) }.mp3` : `${ id }.mp3`;
		const text = say( r.text, G.fctx );
		G.heard.push( { id, who, text } );
		radioVoice.say( file, `${ who }${ r.kind === 'live' ? '' : ' (recorded)' }:`, text );

	}

	// Graybox (until build steps 3 to 6 give each beat its tasks): go on to the next beat. The two interstellar legs
	// play as a time-lapse: both clocks spin, the ship's at the cruise rate, for this student's leg.
	async function advance() {

		if ( G.busy ) return;
		const nb = nextBeat( G.beat );
		closePanel();
		if ( ! nb ) { finishGraybox(); return; }
		G.busy = true;
		await view.fade( 0, 0.6 );
		if ( LEGS[ G.beat ] ) await flyLeg( false );
		G.busy = false;
		beginBeat( nb.key );
		view.setSpeed?.( 0 );
		await view.fade( 1, 0.9 );

	}

	// one interstellar leg as a time-lapse: the sky stays at the cruise speed while both clocks spin
	async function flyLeg( fadeOut = true ) {

		const leg = MISSIONS.legYears( G.seed );
		G.busy = true;
		if ( fadeOut ) await view.fade( 0.35, 0.8 );
		G.clocks.beta = leg.beta;
		view.setSpeed?.( leg.beta );
		toast( say( G.beat === 'stop5' ? FEEDBACK.return.cruise : FEEDBACK.departure.nav.cruise, G.fctx ), 3000 );
		audio.rumble( 3.2, 0.25 );
		await view.fade( 0.35, 0.4 );
		await spin( leg.earthYr, 3000 );

	}

	// the next beat after a controller's ending (Departure's cruise): the sky slows, then the beat begins
	async function nextAfterLeg() {

		const nb = nextBeat( G.beat );
		await view.fade( 0, 0.6 );
		G.busy = false;
		beginBeat( nb.key );
		view.setSpeed?.( 0 );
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

			b.append( el( 'p', { text: 'This is where the verdict at the board, the debrief and the completion code go (build step 6). The mission log so far:' } ) );
			renderLog( b, G, { links: true } );
			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', text: 'Back to the title screen', onclick: () => location.reload() } ) ) );

		}, { wide: true } );

	}

	// ---------------------------------------------------------------- consoles (stubs until their build step)

	function use( id ) {

		if ( ! G.playing || G.busy ) return;
		const def = consoleById( id );
		if ( ! def ) return;
		audio.switchClick();
		if ( carryUse( id ) ) return;
		const H = beat?.handlers?.[ id ] || HANDLERS[ id ];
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

			openPanel( def.label, b => {

				const nb = nextBeat( G.beat ), stop = stopNumber( G.beat ); // stops without their tasks yet
				b.append( el( 'p', { html: `Now: <b>${ beatName( G.beat ) }</b>.` } ) );
				b.append( el( 'p', { class: 'hint', text: `The leg: ${ fmt( G.m.departure.leg_light_years, 1 ) } light-years at ${ fmt( G.m.departure.cruise_speed_c, 2 ) } c. The trip legs, orbits and the Lagrange sandbox come in build steps 3 to 5.` } ) );
				const actions = el( 'div', { class: 'actions' } );
				if ( stop && ! G.cards.includes( stop ) ) {

					if ( G.cardReady === stop ) b.append( el( 'p', { text: `Card ${ stop } is in your hand. Pin it to the evidence board in the lab; after 30 s it pins itself.` } ) );
					else actions.append( el( 'button', { class: 'primary', 'data-act': 'finish', text: `Graybox: finish Stop ${ stop } and take its evidence card`, onclick: () => { closePanel(); cardReady( stop ); } } ) );

				} else actions.append( el( 'button', { class: 'primary', 'data-act': 'go', text: nb ? `Graybox: go on to ${ beatName( nb.key ) }` : 'Graybox: finish the mission', onclick: () => advance() } ) );
				b.append( actions );
				b.append( el( 'p', { class: 'hint', text: 'The game saves at the start of every stop.' } ) );
			} );

		},

		// every radio line played in this beat, to read again
		comms( def ) {

			openPanel( def.label, b => {

				if ( ! G.heard.length ) b.append( el( 'p', { class: 'hint', text: 'No messages in this part of the mission.' } ) );
				for ( const h of G.heard ) b.append( el( 'p', {}, el( 'b', { text: `${ h.who }: ` } ), h.text ) );

			}, { id: 'comms' } );

		},

		reserve( def ) {

			openPanel( def.label, b => {

				b.append( el( 'p', { class: 'big', text: `${ G.reserve } of ${ RESERVE } units` } ) );
				b.append( el( 'p', { text: def.what } ) );
				b.append( el( 'p', { class: 'hint', text: `Rating so far: ${ ratingText( G.reserve ) }` } ) );

			} );

		},

		// using the board pins the card in hand (the hands-on action), or else shows the board
		board() { if ( G.cardReady ) pinCard( false ); else openBoard(); },

		shelf( def ) {

			openPanel( def.label, b => {

				b.append( el( 'p', { text: def.what } ) );
				b.append( el( 'ul', {}, el( 'li', { text: 'The ship\'s twin vial, sealed before launch. Its twin stayed on Earth.' } ) ) );

			} );

		}

	};

	// one "Read more at NASA" button on each console and mission card (handoff section 11); each link opens a new tab
	function linksFor( body, beatKey, where ) { readMore( body, LINKS.filter( l => l.beat === beatKey && l.where === where ) ); }

	function readMore( body, ls ) {

		if ( ! ls.length ) return;
		const allEsa = ls.every( l => l.not_nasa );
		body.append( el( 'details', { class: 'readmore' }, el( 'summary', { class: 'btn ghost', text: allEsa ? 'Read more (European Space Agency)' : 'Read more at NASA' } ),
			el( 'ul', { class: 'links-list' }, ...ls.map( l => el( 'li', {}, el( 'a', { href: l.url, target: '_blank', rel: 'noopener', text: l.title } ), l.not_nasa ? ' (European Space Agency)' : '' ) ) ) ) );

	}

	// ---------------------------------------------------------------- what a beat's controller can use

	const T = ( path, value ) => say( path.split( '.' ).reduce( ( o, k ) => o?.[ k ], FEEDBACK ) ?? `[${ path }]`, G.fctx, value );
	T.raw = path => path.split( '.' ).reduce( ( o, k ) => o?.[ k ], FEEDBACK );
	const ctx = {
		G, audio, T, el, toast, openPanel, closePanel, panelId, log, answer, mistake, startHandsOn, stopHandsOn, cardReady, radio, linksFor, missionCard,
		openBoard: () => openBoard(),
		/** save now, mid-beat (the end of the mission: the verdict and the D2L username survive a reload) */
		save: () => takeCheckpoint(),
		get view() { return view; },
		get fctx() { return G.fctx; },
		fill: text => say( text, G.fctx ),
		scriptLine: id => SCRIPT.console_lines.find( l => l.id === id ).text,
		refresh: () => refresh(),
		advance: () => advance(),
		leg: () => flyLeg( true ),
		sampleArrives,
		get sample() { return G.sample; },
		/** a wait on both clocks (the ship at rest): `hours` of story time, shown as the clocks spinning */
		wait: hours => spin( hours / ( 365.25 * 24 ), 2500 ),
		next: () => nextAfterLeg(),
		handsOnOutlined: target => !! handsOn.get( target )?.outlined
	};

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

	function objective() {

		if ( ! G.beat ) return '';
		if ( G.cardReady ) return `Pin card ${ G.cardReady } to the evidence board in the lab.`;
		if ( G.sample ) return G.sample.at === 'hand' ? C( 'taken' ) : C( 'arrived' );
		if ( beat?.objective ) return beat.objective();
		const stop = stopNumber( G.beat );
		if ( stop && ! G.cards.includes( stop ) ) return `Graybox: Stop ${ stop }'s tasks arrive in build steps 3 to 5. The navigation console on the bridge finishes the stop.`;
		return 'Graybox: the navigation console on the bridge goes on to the next stop.';

	}

	function refresh() {

		const b = beatByKey( G.beat );
		setText( 'beat', b ? beatName( b.key ) : '' );
		setText( 'objective', objective() );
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

	// the seed comes from the name or ID typed on the title screen; ?seed=N overrides it (handoff 7.3)
	const titleSeed = () => urlSeed ?? seedFromText( $( 'nameInput' ).value );

	function showSeed() {

		const s = titleSeed(), typed = $( 'nameInput' ).value.trim();
		$( 'seedInfo' ).textContent = urlSeed !== null ? `Mission seed ${ s }, set in the address for testing.`
			: typed ? `Mission seed ${ s }. The same name always gives the same numbers.`
				: 'No name yet: with none, you fly the reference mission (seed 0), the same for everyone.';

	}

	function start() {

		setSeed( titleSeed() );
		G.name = $( 'nameInput' ).value.trim();
		G.reserve = RESERVE; G.log = []; G.cards = []; G.flags = {}; G.clocks = createClocks(); G.ended = false; G.played = {};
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
		savePrefs(); // keeps the time played so far
		const where = store.persistent === false ? 'This browser is not letting the game save, so progress lasts only until the page is closed. Opening the game in a new tab may help.' : 'The game saves in this browser at the start of every stop.';
		$( 'pauseInfo' ).textContent = `${ beatName( G.beat ) } · reserve ${ G.reserve } of ${ RESERVE } units · seed ${ G.seed } · ${ view.pauseInfo() }`;
		$( 'pauseSave' ).textContent = where;
		$( 'pauseLog' ).hidden = true; $( 'btnLog' ).textContent = 'Mission log';
		pauseOpener = document.activeElement;
		$( 'pause' ).hidden = false;
		view.leave();
		setTimeout( () => { if ( ! $( 'pause' ).hidden ) $( 'btnResume' ).focus(); }, 30 );

	}

	// focus goes back where it was before the pause (Flat mode's Pause button; in 3D, the view)
	let pauseOpener = null;
	const focusBack = () => { if ( pauseOpener?.isConnected && pauseOpener.offsetParent !== null ) pauseOpener.focus(); pauseOpener = null; };

	function hidePause() { $( 'pause' ).hidden = true; G.paused = false; view.enter(); focusBack(); }

	function restartBeat() {

		$( 'pause' ).hidden = true; G.paused = false;
		restore( G.checkpoint );
		view.enter();
		beginBeat( G.beat, { resumed: true } );
		focusBack();

	}

	function toggleLog() {

		const box = $( 'pauseLog' );
		box.hidden = ! box.hidden;
		$( 'btnLog' ).textContent = box.hidden ? 'Mission log' : 'Hide the mission log';
		if ( ! box.hidden ) { box.innerHTML = ''; renderLog( box, G ); }

	}

	function wireScreens() {

		$( 'titleQuestion' ).textContent = SCRIPT.mission_question;
		$( 'namePrompt' ).textContent = `${ SCRIPT.title_screen.name_prompt } ${ SCRIPT.title_screen.note }`;
		const ck = saved?.checkpoint;
		if ( ck && ( ! saved.ended || ck.beat === 'return' ) && beatIndex( ck.beat ) >= 0 ) { // a finished mission reopens at its code

			$( 'btnContinue' ).hidden = false;
			$( 'btnContinue' ).textContent = `Continue (${ beatName( ck.beat ) })`;
			if ( ck.name ) $( 'nameInput' ).value = ck.name;

		}

		showSeed();
		$( 'nameInput' ).addEventListener( 'input', showSeed );
		$( 'nameInput' ).addEventListener( 'keydown', e => { if ( e.key === 'Enter' && ! $( 'btnStart' ).disabled ) start(); } );
		$( 'btnStart' ).addEventListener( 'click', start );
		$( 'btnContinue' ).addEventListener( 'click', resume );
		$( 'btnResume' ).addEventListener( 'click', hidePause );
		$( 'btnRestartBeat' ).addEventListener( 'click', restartBeat );
		$( 'btnLog' ).addEventListener( 'click', toggleLog );
		$( 'panelClose' ).addEventListener( 'click', () => closePanel() );
		trapFocus( $( 'pause' ) );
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
		// time played: everything but the pause screen and a hidden tab, the time-lapses included; it stops at the debrief
		if ( G.playing && ! G.paused && ! G.ended && G.beat && ! document.hidden ) G.played[ G.beat ] = ( G.played[ G.beat ] || 0 ) + dt;
		tickHandsOn( dt );
		beat?.tick?.( dt );

	}

	return {
		G, options, audio, BEATS, ROOMS,
		attach( v ) { view = v; wireScreens(); refresh(); },
		use, advance, showPause, hidePause, tick, refresh, radio, mistake, answer, cardReady, pinCard, missionCard,
		// the hands-on actions the views drive: the throttle at Departure, an aim through the window at Stop 1
		lever: beta => beat?.lever?.( beta ),
		// Flat mode's twin of carrying a sample: take it and load it in one go
		loadNow() { if ( G.sample ) { pickUp(); loadSample( false ); } },
		get leverValue() { return beat?.leverValue ?? 0; },
		aim: dir => beat?.aim?.( dir ) ?? null,
		// a post on the asteroid's surface (Stop 4): the drop test, the marked spots, the sighting post, the hatch
		walk( id ) { if ( G.playing && ! G.busy ) beat?.walk?.( id ); },
		get beat() { return beat; },
		rating: () => rating( G.reserve ),
		setTier( key, auto ) { G.tier = { key, auto }; savePrefs(); },
		/** change a remembered option (Flat mode, chosen on the title screen) and save it */
		setOption( k, v ) { options[ k ] = v; savePrefs(); },
		get saved() { return saved; },
		get active() { return G.playing && ! G.paused && ! G.busy && ! panelOpen() && $( 'title' ).hidden; },
		// for the automated tests (dev server only)
		debug: { store, takeCheckpoint, restore, beginBeat, spin, get handsOn() { return [ ...handsOn.values() ].map( h => ( { target: h.target, t: h.t, outlined: h.outlined } ) ); }, skipHandsOn( s ) { tickHandsOn( s ); } }
	};

}
