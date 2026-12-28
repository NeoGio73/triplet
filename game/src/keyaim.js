// A keyboard sight for the pictures that are aimed at with a click: the window stills of Flat mode (handoff section 5),
// the sky above the asteroid at Stop 4, and the Lagrange sandbox. The picture takes focus with Tab; the arrow keys move
// a sight over it (Shift for bigger steps), and Enter or Space aims where the sight is, exactly as a click there does.
// The sight shows only while the picture has keyboard focus. A panel that redraws itself after an aim gets a new
// canvas: the sight comes back on it, focused and where it was, so the next aim goes on from there.

import { el } from './ui.js';

/** Steps, in the canvas's own pixels. */
export const KEY_STEP = 8, KEY_STEP_BIG = 40;

let memo = null; // { id, x, y, t }: the last sight, so a redrawn panel can take it back

/**
 * canvas: already on the page. aimAt( x, y ): called with canvas pixels. id: names this picture, so a redrawn panel's
 * new canvas carries the sight on. label: what the picture is, for a screen reader.
 */
export function keyAim( canvas, aimAt, { id = '', label = canvas.getAttribute( 'aria-label' ) || 'Picture' } = {} ) {

	const W = canvas.width, H = canvas.height;
	let x = W / 2, y = H / 2;
	canvas.tabIndex = 0;
	canvas.setAttribute( 'role', 'application' ); // the arrow keys go to the sight, not to a screen reader's reading
	canvas.setAttribute( 'aria-roledescription', 'picture to aim at' );
	canvas.setAttribute( 'aria-label', `${ label }. Arrow keys move the sight, Shift for bigger steps; Enter or Space aims there.` );
	canvas.setAttribute( 'aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Enter Space' );

	// the sight sits over the canvas, in the canvas's parent
	const sight = el( 'div', { class: 'keysight', 'aria-hidden': 'true', hidden: 'hidden' } );
	const parent = canvas.parentNode;
	if ( getComputedStyle( parent ).position === 'static' ) parent.style.position = 'relative';
	canvas.after( sight );

	function place() {

		sight.style.left = `${ canvas.offsetLeft + x / W * canvas.clientWidth }px`;
		sight.style.top = `${ canvas.offsetTop + y / H * canvas.clientHeight }px`;
		sight.dataset.x = String( Math.round( x ) ); sight.dataset.y = String( Math.round( y ) );

	}

	const remember = () => { memo = { id, x, y, t: performance.now() }; };

	canvas.addEventListener( 'focus', () => { if ( canvas.matches( ':focus-visible' ) ) { sight.hidden = false; place(); } } );
	canvas.addEventListener( 'blur', () => { sight.hidden = true; } );
	canvas.addEventListener( 'keydown', e => {

		const s = e.shiftKey ? KEY_STEP_BIG : KEY_STEP;
		const d = { ArrowLeft: [ - s, 0 ], ArrowRight: [ s, 0 ], ArrowUp: [ 0, - s ], ArrowDown: [ 0, s ] }[ e.key ];
		if ( d ) {

			e.preventDefault(); e.stopPropagation();
			x = Math.max( 0, Math.min( W - 1, x + d[ 0 ] ) ); y = Math.max( 0, Math.min( H - 1, y + d[ 1 ] ) );
			sight.hidden = false; place(); remember();
			return;

		}

		if ( e.key === 'Enter' || e.key === ' ' ) { e.preventDefault(); e.stopPropagation(); remember(); aimAt( x, y ); }

	} );

	// a redrawn panel: the same picture again within a moment of an aim takes the sight and the focus back
	if ( id && memo?.id === id && performance.now() - memo.t < 1500 ) {

		x = memo.x; y = memo.y;
		setTimeout( () => { if ( canvas.isConnected ) { canvas.focus( { focusVisible: true } ); sight.hidden = false; place(); } }, 60 );

	}

	return { get x() { return x; }, get y() { return y; }, moveTo( nx, ny ) { x = nx; y = ny; place(); } };

}
