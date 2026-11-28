// Flat mode (handoff section 5): the game with no 3D at all, for a browser with neither WebGPU nor WebGL 2, or with
// ?flat in the URL. It uses no WebGPU or WebGL, only the page itself. Daughter stopped with "This device cannot run
// the game" here; this game goes on, so every student can finish and earn the code.
//
// Build step 1 gives Flat mode the deck plan: every room and every console in it, the same consoles the 3D ship has
// (src/consoles.js), each opening the same panel. Build step 7 adds the still pictures and the twin of every action.

import { CONSOLES, ROOMS } from './consoles.js';
import { beatByKey } from './beats.js';
import { SCRIPT } from './data.js';
import { $, el } from './ui.js';

export function createFlatView( game, { reason = '' } = {} ) {

	const root = $( 'flat' );
	root.hidden = true;
	document.body.classList.add( 'flatmode' );

	const plan = el( 'div', { class: 'deck' } );
	for ( const r of ROOMS ) {

		const col = el( 'section', { class: 'room', 'aria-label': r.name }, el( 'h3', { text: r.name } ) );
		if ( r.key === 'lab' ) col.append( el( 'p', { class: 'window', id: 'flatWindow' } ) );
		for ( const c of CONSOLES.filter( k => k.room === r.key ) ) col.append( el( 'button', { class: 'choice', type: 'button', 'data-console': c.id, text: c.label, onclick: () => game.use( c.id ) } ) );
		if ( r.key === 'bridge' ) col.append( el( 'p', { class: 'note', id: 'flatReserve' } ) );
		if ( r.key === 'lab' ) {

			// the Flat twin of carrying a card to the board and pinning it: one button (handoff section 5)
			col.append( el( 'button', { class: 'primary', type: 'button', id: 'flatPin', hidden: 'hidden', onclick: () => game.use( 'board' ) } ) );
			col.append( el( 'ul', { class: 'note', id: 'flatBoard' } ) );

		}
		plan.append( col );

	}

	root.append(
		el( 'header', {}, el( 'button', { class: 'btn ghost', type: 'button', id: 'flatPause', text: 'Pause', onclick: () => game.showPause() } ) ),
		plan
	);

	if ( reason ) $( 'status' ).textContent = reason;
	$( 'tierBarTitle' ).append( el( 'button', { type: 'button', class: 'active', text: 'Flat', disabled: 'disabled' } ) );
	$( 'tierBarPause' ).append( el( 'button', { type: 'button', class: 'active', text: 'Flat', disabled: 'disabled' } ) );
	$( 'btnStart' ).disabled = false; $( 'btnStart' ).textContent = 'Start';

	let last = performance.now();
	const loop = now => { game.tick( Math.min( 0.1, ( now - last ) / 1000 ) ); last = now; requestAnimationFrame( loop ); };
	requestAnimationFrame( loop );

	return {
		name: 'Flat',
		showBeat( key ) { const b = beatByKey( key ); $( 'flatWindow' ).textContent = `Through the window: ${ b.view }.`; },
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
		outline( target, on ) { if ( target === 'board' ) $( 'flatPin' ).classList.toggle( 'outlined', on ); },
		fade( to, s ) { root.style.transition = `opacity ${ s }s`; root.style.opacity = String( Math.max( 0.15, to ) ); return new Promise( r => setTimeout( r, s * 1000 ) ); },
		enter() { root.hidden = false; },
		leave() {},
		hud() {},
		pauseInfo() { return 'Flat mode (no 3D)'; }
	};

}
