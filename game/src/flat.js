// Flat mode (handoff section 5): the game with no 3D at all, for a browser with neither WebGPU nor WebGL 2, or with
// ?flat in the URL. It uses no WebGPU or WebGL, only the page itself. Daughter stopped with "This device cannot run
// the game" here; this game goes on, so every student can finish and earn the code.
//
// Flat mode has the deck plan: every room and every console in it, the same consoles the 3D ship has
// (src/consoles.js), each opening the same panel. The hands-on actions have their twins (handoff section 5):
//   the throttle    a slider, with the sky ahead drawn at the lever's speed and both clock rates beside it
//   the aim         a click on a still picture of the window
//   the drag        a slider under the picture of the spectrum (in src/beats/stop1.js)
//   the pin         one button, and the board is a list that grows by one line per stop
// Build step 7 adds the still pictures of every other view.

import { CONSOLES, ROOMS } from './consoles.js';
import { beatByKey } from './beats.js';
import { SCRIPT, K, FEEDBACK } from './data.js';
import { $, el, openPanel, panelId } from './ui.js';
import { bowView, windowStill, stillDirAt } from './flatviews.js';
import { STILLS } from './skygeo.js';
import { throttleReadout } from './beats/departure.js';
import { keyAim } from './keyaim.js';

export function createFlatView( game, { reason = '', noThreeD = false } = {} ) {

	const root = $( 'flat' );
	root.hidden = true;
	document.body.classList.add( 'flatmode' );

	const plan = el( 'div', { class: 'deck', tabindex: '-1', role: 'region', 'aria-label': 'Deck plan: the rooms and their consoles' } );
	for ( const r of ROOMS ) {

		const col = el( 'section', { class: 'room', 'aria-label': r.name }, el( 'h3', { text: r.name } ) );
		if ( r.key === 'lab' ) col.append( el( 'canvas', { width: '480', height: '300', class: 'still small', id: 'flatWindowStill', 'aria-hidden': 'true' } ), el( 'p', { class: 'window', id: 'flatWindow' } ) );
		for ( const c of CONSOLES.filter( k => k.room === r.key ) ) col.append( el( 'button', { class: 'choice', type: 'button', 'data-console': c.id, text: c.label, onclick: () => game.use( c.id ) } ) );
		if ( r.key === 'bridge' ) col.append( el( 'p', { class: 'note', id: 'flatReserve' } ) );
		if ( r.key === 'lab' ) {

			// the Flat twin of carrying a card to the board and pinning it: one button (handoff section 5)
			col.append( el( 'button', { class: 'primary', type: 'button', id: 'flatPin', hidden: 'hidden', onclick: () => game.use( 'board' ) } ) );
			// the twin of carrying a container to its instrument: one Load sample button
			col.append( el( 'button', { class: 'primary', type: 'button', id: 'flatLoad', hidden: 'hidden', onclick: () => game.loadNow() } ) );
			col.append( el( 'ul', { class: 'note', id: 'flatBoard' } ) );

		}
		plan.append( col );

	}

	root.append(
		el( 'header', {}, el( 'button', { class: 'btn ghost', type: 'button', id: 'flatPause', text: 'Pause', onclick: () => game.showPause() } ) ),
		plan
	);

	if ( reason ) $( 'status' ).textContent = reason;
	$( 'tierBarTitle' ).append( el( 'button', { type: 'button', class: 'active', 'aria-pressed': 'true', 'aria-disabled': 'true', 'data-tier': 'flat', text: 'Flat (no 3D)' } ) );
	$( 'tierBarPause' ).append( el( 'button', { type: 'button', class: 'active', 'aria-pressed': 'true', 'aria-disabled': 'true', 'data-tier': 'flat', text: 'Flat (no 3D)' } ) );
	// back to 3D (the title screen only, as it reloads the page), unless Flat mode is here because this device has no 3D
	if ( ! noThreeD ) $( 'tierBarTitle' ).append( el( 'button', { type: 'button', 'data-tier': '3d', text: '3D', title: 'The ship in 3D, played with the mouse or touch', onclick: () => {

		game.setOption( 'flat', false );
		const q = new URLSearchParams( location.search ); q.delete( 'flat' );
		location.search = q.toString().replace( /=(&|$)/g, '$1' ); // ?fresh, not ?fresh=

	} } ) );
	$( 'btnStart' ).disabled = false; $( 'btnStart' ).textContent = 'Start';

	// ---------------------------------------------------------------- the throttle: a slider and the sky ahead

	const CRUISE = K.game.cruise_speed_c;
	let bow = null, slider = null, readout = null, marks = {}, still = null;

	function throttle() {

		openPanel( FEEDBACK.departure.throttle.title, b => {

			b.append( el( 'p', { text: FEEDBACK.departure.throttle.prompt } ) );
			bow = el( 'canvas', { role: 'img', width: '420', height: '420', class: 'still', 'aria-label': 'The sky ahead, through the bow window' } );
			slider = el( 'input', { type: 'range', min: '0', max: String( CRUISE ), step: '0.01', value: String( game.leverValue ), class: 'wide-range', 'aria-label': 'Throttle lever (fraction of c)' } );
			readout = el( 'div', { class: 'readout' } );
			slider.addEventListener( 'input', () => game.lever( + slider.value ) );
			// the three stills of handoff section 5, at rest, at 0.50 c and at 0.90 c
			const three = el( 'div', { class: 'three' } );
			for ( const beta of [ 0, 0.5, CRUISE ] ) {

				const c = el( 'canvas', { role: 'img', width: '220', height: '220', class: 'still', 'aria-label': `The sky ahead at ${ beta.toFixed( 2 ) } c` } );
				bowView( c, beta );
				three.append( el( 'figure', { 'data-beta': String( beta ) }, c, el( 'figcaption', { text: beta ? `${ beta.toFixed( 2 ) } c` : 'at rest' } ) ) );

			}

			b.append( three, bow, slider, readout );
			drawThrottle();

		}, { id: 'throttle', onClose: () => { bow = slider = readout = null; } } );

	}

	function drawThrottle() {

		if ( ! bow ) return;
		const beta = game.leverValue;
		bowView( bow, beta );
		document.querySelectorAll( '#panel .three figure' ).forEach( f => f.classList.toggle( 'near', Math.abs( + f.dataset.beta - beta ) < 0.13 ) );
		slider.value = String( beta );
		slider.disabled = beta >= CRUISE - 1e-9;
		readout.innerHTML = '';
		for ( const [ k, v ] of [ ...throttleReadout( beta ), [ 'Earth clock rate', '1 (the reference)' ] ] ) readout.append( el( 'div', {}, el( 'span', { class: 'lbl', text: k + ' ' } ), v ) );

	}

	// ---------------------------------------------------------------- the window: click the target on a still

	function aim() {

		const spec = STILLS[ game.G.beat ];
		if ( ! spec ) return;
		openPanel( 'Observation window', b => {

			b.append( el( 'p', { class: 'hint', text: 'Click or tap the target on the picture. With the keyboard: Tab to the picture, move the sight with the arrow keys, and press Enter.' } ) );
			still = el( 'canvas', { role: 'img', width: '640', height: '400', class: 'still aimable', 'aria-label': 'The view out of the observation window' } );
			still.dataset.beat = game.G.beat;
			const aimAt = ( x, y ) => { game.aim( stillDirAt( spec, still, x, y ) ); drawStill(); };
			still.addEventListener( 'click', e => { const r = still.getBoundingClientRect(); aimAt( ( e.clientX - r.left ) * still.width / r.width, ( e.clientY - r.top ) * still.height / r.height ); } );
			b.append( still );
			keyAim( still, aimAt, { id: 'window-' + game.G.beat } ); // the keyboard's way: a sight moved with the arrow keys
			drawStill();

		}, { id: 'window', wide: true, onClose: () => { still = null; } } );

	}

	let plumeStrength = 1;
	const drawStill = () => { if ( still && STILLS[ still.dataset.beat ] ) windowStill( still, STILLS[ still.dataset.beat ], { marks, plume: plumeStrength } ); };

	let last = performance.now();
	const loop = now => { game.tick( Math.min( 0.1, ( now - last ) / 1000 ) ); last = now; requestAnimationFrame( loop ); };
	requestAnimationFrame( loop );

	return {
		name: 'Flat',
		showBeat( key ) {

			const b = beatByKey( key );
			$( 'flatWindow' ).textContent = `Through the window: ${ b.view }.`;
			const c = $( 'flatWindowStill' ), spec = STILLS[ key ];
			c.hidden = ! spec;
			if ( spec ) windowStill( c, spec, { plume: key === 'stop2' ? 0.7 : 1 } );

		},
		prepare() {},
		drawClocks() {}, // the clock block on screen is the clock in Flat mode
		drawReserve( units, total ) { $( 'flatReserve' ).textContent = `Reserve: ${ units } of ${ total } units.`; },
		drawBoard() {},
		// the board in Flat mode is a list that grows by one line per stop (handoff section 5)
		showCards( cards ) {

			const ul = $( 'flatBoard' );
			ul.innerHTML = '';
			ul.append( el( 'li', { text: `Board: ${ SCRIPT.mission_question }` } ) );
			for ( const c of cards ) ul.append( el( 'li', { 'data-card': String( c.stop ), text: `Card ${ c.stop }: ${ c.title }` } ) );

		},
		holdCard( card ) {

			const b = $( 'flatPin' );
			b.hidden = ! card;
			if ( card ) b.textContent = `Pin card ${ card.stop } to the board: ${ card.title }`;
			else b.classList.remove( 'outlined' );

		},
		flipCard() {}, // the board panel shows the back; Flat mode has no card object to turn
		showSample( at, label ) {

			const b = $( 'flatLoad' );
			b.hidden = ! at;
			if ( at ) b.textContent = FEEDBACK.carry.flat.replace( '{{item}}', label ); else b.classList.remove( 'outlined' );

		},
		outline( target, on ) {

			if ( target === 'board' ) $( 'flatPin' ).classList.toggle( 'outlined', on );
			if ( target === 'carry' ) $( 'flatLoad' ).classList.toggle( 'outlined', on );
			if ( target === 'walk' || target === 'sight' ) document.querySelector( '#flat [data-console="airlock"]' )?.classList.toggle( 'outlined', on );
			if ( target === 'throttle' ) { document.querySelector( '#flat [data-console="throttle"]' )?.classList.toggle( 'outlined', on ); slider?.classList.toggle( 'outlined', on ); }
			if ( [ 'star', 'basin', 'moon', 'basin3', 'arcs' ].includes( target ) ) { marks[ target ] = on; document.querySelector( '#flat [data-console="window"]' )?.classList.toggle( 'outlined', on ); drawStill(); }

		},
		// the throttle and the window (Departure and Stop 1)
		setSpeed() { drawThrottle(); },
		throttle,
		throttleDone() {},
		aim,
		setPlume( v ) { plumeStrength = v; drawStill(); },
		flash() {},
		burn( goal ) { if ( goal ) $( 'flatWindow' ).textContent = 'Through the window: the planet, close now: the ship is in orbit.'; },
		setPulse( v ) { $( 'flatWindow' ).textContent = v ? 'Through the window: the planet swells and shrinks: the orbit is lopsided.' : 'Through the window: the planet, close now: the ship is in orbit.'; },
		fade( to, s ) { root.style.transition = `opacity ${ s }s`; root.style.opacity = String( Math.max( 0.15, to ) ); return new Promise( r => setTimeout( r, s * 1000 ) ); },
		enter() {

			root.hidden = false;
			// focus on the deck plan when it opens, not lost on the title screen's hidden Start button
			setTimeout( () => { const a = document.activeElement; if ( ! a || a === document.body || a.offsetParent === null ) plan.focus( { preventScroll: true } ); }, 50 );

		},
		leave() {},
		hud() {},
		pauseInfo() { return 'Flat mode (no 3D)'; }
	};

}
