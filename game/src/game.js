// The mission itself, independent of how it is drawn: the student's seed and numbers, the beats, the two clocks, the
// reserve and the mission log, the evidence board, saving at the start of every beat, the consoles, and the title and
// pause screens. The 3D ship (src/view3d.js) and Flat mode (src/flat.js) are two front ends ("views") on this one
// game, so every action works the same in both (handoff section 5, Flat-mode twins).
//
// A view provides: showBeat( key, spawn ), prepare( key ), drawClocks( text ), drawReserve( units, total ),
// drawBoard( question, pinnedStops ), showCards( cards, { pinned } ), holdCard( card | null ), flipCard( stop, back ),
// outline( target, on ), fade( to, seconds ) -> Promise, enter(), leave(), hud( on ), pauseInfo(), and `name`.

import { K, SCRIPT, LINKS, MISSIONS, fmt } from './data.js';
import { seedFromText, fillText } from './mission.js';
import { BEATS, beatByKey, beatName, nextBeat, beatIndex, LEGS } from './beats.js';
import { createClocks, clockText } from './clocks.js';
import { store } from './save.js';
import { consoleById, ROOMS } from './consoles.js';
import { RESERVE, rating, ratingText, entry, renderLog } from './log.js';
import { cardFor, renderBoard } from './board.js';
import { $, el, openPanel, closePanel, panelOpen, toast, caption } from './ui.js';
import { AudioRig } from './audio.js';
import { createRadio } from './voice.js';

const SAVE_VERSION = 2;
// An aimed or hands-on action: after 20 s without success the target is outlined; after 30 s it completes itself
// (handoff 7.2). Counted only while the student is playing, not while paused or reading a console.
const HANDS_ON = { outlineAfterS: 20, completesAfterS: 30 };
// the radio line that plays on arrival at each beat (handoff section 10); A3 plays at the comms console (build step 3)
const ARRIVAL_RADIO = { departure: 'A1', stop2: 'A4', stop3: 'A5', stop4: 'A6', stop5: 'A7', return: 'B1' };
const stopNumber = key => { const m = /^stop(\d)$/.exec( key || '' ); return m ? + m[ 1 ] : null; };

export function createGame( { params } ) {

	const audio = new AudioRig();
	const radioVoice = createRadio( { audio, base: './audio/radio/', caption } );
	const saved = params.has( 'fresh' ) ? null : store.get();
	const options = Object.assign( { motion: false }, saved?.options || {} );
	// ?seed=N, for the tests and for reproducing a problem a student reports (the mission log shows the seed)
	const urlSeed = ( () => { const s = params.get( 'seed' ); return s !== null && /^\d{1,10}$/.test( s ) && + s <= 0xffffffff ? + s : null; } )();

	const G = {
		seed: 0, name: '', m: MISSIONS.mission( 0 ),
		beat: null,
		reserve: RESERVE,
		log: [],
		cards: [],          // the stops whose card is pinned
		flags: {},          // small answers to keep, such as the light question on the back of card 4
		cardReady: null,    // the stop whose card is in the student's hand, waiting to be pinned
		clocks: createClocks(),
		tier: saved?.tier || null, // { key, auto } from the 3D view; Flat mode leaves it as it was
		// kept from the saved game, so saving a preference on the title screen never loses it
		checkpoint: saved?.checkpoint || null, ended: !! saved?.ended,
		playing: false, paused: false, busy: false
	};

	let view = null;
	const setSeed = seed => { G.seed = seed; G.m = MISSIONS.mission( seed ); };

	// ---------------------------------------------------------------- saving (handoff 7.5)

	const record = () => ( { v: SAVE_VERSION, options, tier: G.tier, ended: G.ended, checkpoint: G.checkpoint || null } );
	const savePrefs = () => store.set( record() );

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
	function answer( question, given, ok ) { log( 'answer', question, { given: String( given ), ok: !! ok } ); }

	// ---------------------------------------------------------------- hands-on actions (handoff 7.2)

	let handsOn = null;

	function startHandsOn( target, done ) { stopHandsOn(); handsOn = { target, t: 0, outlined: false, done }; }
	function stopHandsOn() { if ( handsOn?.outlined ) view.outline( handsOn.target, false ); handsOn = null; }

	function tickHandsOn( dt ) {

		if ( ! handsOn || ! G.playing || G.paused || G.busy || panelOpen() ) return;
		handsOn.t += dt;
		if ( ! handsOn.outlined && handsOn.t >= HANDS_ON.outlineAfterS ) { handsOn.outlined = true; view.outline( handsOn.target, true ); }
		if ( handsOn.t >= HANDS_ON.completesAfterS ) { const h = handsOn; stopHandsOn(); h.done( true ); }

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
		toast( `Card ${ stop }, "${ c.title }", is in your hand. Pin it to the evidence board in the lab.`, 5000 );
		refresh();

	}

	function pinCard( auto = false ) {

		const stop = G.cardReady;
		if ( ! stop ) return;
		stopHandsOn();
		G.cardReady = null;
		G.cards.push( stop ); G.cards.sort( ( a, b ) => a - b );
		const c = cardFor( stop, G.m );
		log( 'card', `Card ${ stop } pinned: ${ c.title }${ auto ? ' (it pinned itself after 30 s)' : '' }` );
		view.holdCard( null );
		view.showCards( cardsList(), { pinned: stop } );
		audio.chime( true );
		toast( `Card ${ stop } pinned: ${ c.title }. ${ c.says }`, 6500 );
		refresh();

	}

	function openBoard() {

		G.flags.aldol ??= { crossed: [], solved: false };
		openPanel( 'Evidence board', b => renderBoard( b, {
			cards: cardsList(), flipped, questionState: G.flags.aldol,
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
		G.cardReady = null; stopHandsOn(); flipped.clear();
		if ( ! resumed ) log( 'beat', `Start of ${ beatName( key ) }` );
		takeCheckpoint();
		view.showBeat( key, spawnFor( key ) );
		view.holdCard( null );
		view.showCards( cardsList(), {} );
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
		radioVoice.say( file, `${ who }${ r.kind === 'live' ? '' : ' (recorded)' }:`, fillText( r.text, G.m ) );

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
		if ( LEGS[ G.beat ] ) {

			const leg = MISSIONS.legYears( G.seed );
			G.clocks.beta = leg.beta;
			toast( `Cruise at ${ fmt( leg.beta, 2 ) } c: ${ fmt( G.m.departure.leg_light_years, 1 ) } light-years.`, 3000 );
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

			openPanel( def.label, b => {

				const nb = nextBeat( G.beat ), stop = stopNumber( G.beat );
				b.append( el( 'p', { html: `Now: <b>${ beatName( G.beat ) }</b>.` } ) );
				b.append( el( 'p', { class: 'hint', text: `The leg: ${ fmt( G.m.departure.leg_light_years, 1 ) } light-years at ${ fmt( G.m.departure.cruise_speed_c, 2 ) } c. The trip legs, orbits and the Lagrange sandbox come in build steps 3 to 5.` } ) );
				const actions = el( 'div', { class: 'actions' } );
				if ( stop && ! G.cards.includes( stop ) ) {

					if ( G.cardReady === stop ) b.append( el( 'p', { text: `Card ${ stop } is in your hand. Pin it to the evidence board in the lab; after 30 s it pins itself.` } ) );
					else actions.append( el( 'button', { class: 'primary', 'data-act': 'finish', text: `Graybox: finish Stop ${ stop } and take its evidence card`, onclick: () => { closePanel(); cardReady( stop ); } } ) );

				} else actions.append( el( 'button', { class: 'primary', 'data-act': 'go', text: nb ? `Graybox: go on to ${ beatName( nb.key ) }` : 'Graybox: finish the mission', onclick: () => advance() } ) );
				b.append( actions );
				b.append( el( 'p', { class: 'hint', text: 'The game saves at the start of every stop.' } ) );
				linksFor( b, 'departure', 'navigation console' );

			} );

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

	function objective() {

		if ( ! G.beat ) return '';
		if ( G.cardReady ) return `Pin card ${ G.cardReady } to the evidence board in the lab.`;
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
		G.reserve = RESERVE; G.log = []; G.cards = []; G.flags = {}; G.clocks = createClocks(); G.ended = false;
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
		$( 'pauseInfo' ).textContent = `${ beatName( G.beat ) } · reserve ${ G.reserve } of ${ RESERVE } units · seed ${ G.seed } · ${ view.pauseInfo() }`;
		$( 'pauseSave' ).textContent = where;
		$( 'pauseLog' ).hidden = true; $( 'btnLog' ).textContent = 'Mission log';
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
		if ( ck && ! saved.ended && beatIndex( ck.beat ) >= 0 ) {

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
		tickHandsOn( dt );

	}

	return {
		G, options, audio, BEATS, ROOMS,
		attach( v ) { view = v; wireScreens(); refresh(); },
		use, advance, showPause, hidePause, tick, refresh, radio, mistake, answer, cardReady, pinCard,
		rating: () => rating( G.reserve ),
		setTier( key, auto ) { G.tier = { key, auto }; savePrefs(); },
		get saved() { return saved; },
		get active() { return G.playing && ! G.paused && ! G.busy && ! panelOpen() && $( 'title' ).hidden; },
		// for the automated tests (dev server only)
		debug: { store, takeCheckpoint, restore, beginBeat, spin, get handsOn() { return handsOn; }, skipHandsOn( s ) { tickHandsOn( s ); } }
	};

}
