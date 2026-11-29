// Touch walking (handoff 3, "Walking"): Daughter has keyboard and mouse only, so this adds an on-screen stick,
// look by dragging anywhere else on the view, and a Use button. Keyboard, mouse and touch work side by side; the
// controls appear on a touch screen, or the first time the screen is touched. No controller is read anywhere.

import { $ } from './ui.js';

export function createTouch( { canvas, onLook, onUse, onPause, active } ) {

	const root = $( 'touch' ), stick = $( 'stick' ), knob = $( 'knob' ), useBtn = $( 'touchUse' ), pauseBtn = $( 'touchPause' );
	const move = { x: 0, y: 0 };
	let stickId = null, lookId = null, lastX = 0, lastY = 0, shown = false, wanted = false;
	let lastTouch = - 1e9;
	const R = 46; // px the knob can travel

	const coarse = matchMedia( '(pointer: coarse)' ).matches;

	function setShown( v ) { shown = v; root.hidden = ! ( v && wanted ); }
	function want( v ) { wanted = v; root.hidden = ! ( shown && wanted ); }
	if ( coarse ) shown = true;

	function setStick( e ) {

		const r = stick.getBoundingClientRect();
		let dx = e.clientX - ( r.left + r.width / 2 ), dy = e.clientY - ( r.top + r.height / 2 );
		const l = Math.hypot( dx, dy );
		if ( l > R ) { dx *= R / l; dy *= R / l; }
		knob.style.transform = `translate(${ dx }px, ${ dy }px)`;
		move.x = dx / R; move.y = dy / R;

	}

	stick.addEventListener( 'pointerdown', e => { e.preventDefault(); lastTouch = performance.now(); stickId = e.pointerId; try { stick.setPointerCapture( e.pointerId ); } catch ( err ) { /* not capturable */ } setStick( e ); } );
	stick.addEventListener( 'pointermove', e => { if ( e.pointerId === stickId ) setStick( e ); } );
	const endStick = e => { if ( e.pointerId !== stickId ) return; stickId = null; move.x = move.y = 0; knob.style.transform = ''; };
	stick.addEventListener( 'pointerup', endStick ); stick.addEventListener( 'pointercancel', endStick );

	// look: a touch drag on the view itself
	canvas.addEventListener( 'pointerdown', e => {

		if ( e.pointerType !== 'touch' ) return;
		e.preventDefault(); // no emulated mouse events, so the mouse code does not try to lock the pointer
		lastTouch = performance.now();
		if ( ! shown ) setShown( true );
		if ( lookId !== null || ! active() ) return;
		lookId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
		try { canvas.setPointerCapture( e.pointerId ); } catch ( err ) { /* not capturable */ }

	} );
	canvas.addEventListener( 'pointermove', e => {

		if ( e.pointerId !== lookId ) return;
		onLook( e.clientX - lastX, e.clientY - lastY );
		lastX = e.clientX; lastY = e.clientY;

	} );
	const endLook = e => { if ( e.pointerId === lookId ) lookId = null; };
	canvas.addEventListener( 'pointerup', endLook ); canvas.addEventListener( 'pointercancel', endLook );

	useBtn.addEventListener( 'click', () => onUse() );
	pauseBtn.addEventListener( 'click', () => onPause() );
	addEventListener( 'touchstart', () => { lastTouch = performance.now(); if ( ! shown ) setShown( true ); }, { passive: true } );

	return {
		move,
		/** show the controls while playing; hide them on the title, pause and console screens */
		show: want,
		setUse( label ) { useBtn.hidden = ! label; if ( label ) useBtn.textContent = `Use · ${ label }`; },
		/** hide the stick while a hands-on mode has the controls (nobody walks at the throttle or the window) */
		setStick( on ) { stick.hidden = ! on; if ( ! on ) { stickId = null; move.x = move.y = 0; knob.style.transform = ''; } },
		/** a touch screen, or a touch just now: the hints speak of tapping, not of keys */
		get usingTouch() { return coarse || performance.now() - lastTouch < 60000; },
		/** true just after a touch, so the mouse handlers can ignore the browser's emulated mouse events */
		get recentTouch() { return performance.now() - lastTouch < 900; },
		reset() { stickId = lookId = null; move.x = move.y = 0; knob.style.transform = ''; }
	};

}
