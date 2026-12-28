// The Lagrange sandbox at Stop 4 (handoff section 8): the restricted three-body problem, drawn in the frame that turns
// with the gas giant, so the star and the giant stand still and L4 is a fixed point 60° ahead of the giant.
//
//   ẍ − 2ẏ = ∂Ω/∂x,  ÿ + 2ẋ = ∂Ω/∂y,  Ω = (x² + y²)/2 + (1 − μ)/r₁ + μ/r₂
//
// in units where the star–giant distance, the total mass and the orbital rate are all 1. μ is the giant's share of
// the mass. The real giant (μ = 3.0 × 10⁻⁴) swings about L4 once in about 150 orbits, far too slowly to watch, so the
// sandbox uses μ = 0.01, a star 99 times as heavy as the giant: still above 24.96, so L4 still holds, and the swing
// takes a few seconds. The sandbox says so.

import { keyAim } from './keyaim.js';

export const SANDBOX_MU = 0.01;

export function lagrangeSandbox( canvas, { mu = SANDBOX_MU, onEvent } = {} ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
	const L4 = [ 0.5 - mu, Math.sqrt( 3 ) / 2 ];
	const S1 = [ - mu, 0 ], S2 = [ 1 - mu, 0 ];
	const scale = Math.min( W / 2.7, H / 2.25 ), ox = W / 2 - 0.25 * scale, oy = H * 0.74;
	const P = ( px, py ) => [ ox + px * scale, oy - py * scale ];
	const Pinv = ( sx, sy ) => [ ( sx - ox ) / scale, ( oy - sy ) / scale ];
	let s = null, trail = [], raf = 0, last = 0, ended = '', stopped = false;

	function acc( q ) {

		const [ px, py, vx, vy ] = q;
		const d1 = Math.hypot( px - S1[ 0 ], py ), d2 = Math.hypot( px - S2[ 0 ], py );
		const ax = 2 * vy + px - ( 1 - mu ) * ( px - S1[ 0 ] ) / d1 ** 3 - mu * ( px - S2[ 0 ] ) / d2 ** 3;
		const ay = - 2 * vx + py - ( 1 - mu ) * py / d1 ** 3 - mu * py / d2 ** 3;
		return [ vx, vy, ax, ay ];

	}

	function rk4( q, h ) {

		const add = ( a, b, k ) => a.map( ( v, i ) => v + b[ i ] * k );
		const k1 = acc( q ), k2 = acc( add( q, k1, h / 2 ) ), k3 = acc( add( q, k2, h / 2 ) ), k4 = acc( add( q, k3, h ) );
		return q.map( ( v, i ) => v + h / 6 * ( k1[ i ] + 2 * k2[ i ] + 2 * k3[ i ] + k4[ i ] ) );

	}

	function place( px, py, vx = 0, vy = 0 ) { s = [ px, py, vx, vy ]; trail = [ [ px, py ] ]; ended = ''; }

	function step( dt ) {

		if ( ! s || ended ) return;
		const n = Math.ceil( dt / 0.004 );
		for ( let i = 0; i < n; i ++ ) {

			s = rk4( s, dt / n );
			const d1 = Math.hypot( s[ 0 ] - S1[ 0 ], s[ 1 ] ), d2 = Math.hypot( s[ 0 ] - S2[ 0 ], s[ 1 ] );
			if ( d1 < 0.06 ) { ended = 'star'; break; }
			if ( d2 < 0.025 ) { ended = 'giant'; break; }
			if ( Math.hypot( s[ 0 ], s[ 1 ] ) > 2.4 ) { ended = 'away'; break; }

		}

		trail.push( [ s[ 0 ], s[ 1 ] ] );
		if ( trail.length > 1400 ) trail.shift();
		if ( ended ) onEvent?.( ended );

	}

	function draw() {

		x.fillStyle = '#05080b'; x.fillRect( 0, 0, W, H );
		// the triangle: star, giant and L4, all sides equal
		x.strokeStyle = 'rgba(255,211,138,.35)'; x.setLineDash( [ 5, 5 ] ); x.lineWidth = 1;
		x.beginPath(); x.moveTo( ...P( ...S1 ) ); x.lineTo( ...P( ...S2 ) ); x.lineTo( ...P( ...L4 ) ); x.closePath(); x.stroke(); x.setLineDash( [] );
		// the giant's orbit
		x.strokeStyle = 'rgba(142,154,162,.25)'; x.beginPath(); x.arc( ...P( 0, 0 ), scale, 0, Math.PI * 2 ); x.stroke();
		x.fillStyle = '#fff0d0'; x.beginPath(); x.arc( ...P( ...S1 ), 9, 0, Math.PI * 2 ); x.fill();
		x.fillStyle = '#d9b48a'; x.beginPath(); x.arc( ...P( ...S2 ), 5, 0, Math.PI * 2 ); x.fill();
		x.strokeStyle = '#ffd38a'; x.lineWidth = 1.5; x.beginPath(); x.arc( ...P( ...L4 ), 6, 0, Math.PI * 2 ); x.stroke();
		x.font = '12px sans-serif'; x.fillStyle = '#c9d2d8'; x.textAlign = 'center';
		x.fillText( 'star', P( ...S1 )[ 0 ], P( ...S1 )[ 1 ] + 24 ); x.fillText( 'gas giant', P( ...S2 )[ 0 ], P( ...S2 )[ 1 ] + 20 ); x.fillText( 'L4', P( ...L4 )[ 0 ] + 18, P( ...L4 )[ 1 ] - 8 );
		// the asteroid's path
		if ( trail.length > 1 ) {

			x.strokeStyle = 'rgba(159,224,255,.7)'; x.lineWidth = 1.2; x.beginPath();
			trail.forEach( ( q, i ) => { const p = P( ...q ); if ( i ) x.lineTo( ...p ); else x.moveTo( ...p ); } );
			x.stroke();

		}

		if ( s ) { x.fillStyle = '#e8eef2'; x.beginPath(); x.arc( ...P( s[ 0 ], s[ 1 ] ), 3.5, 0, Math.PI * 2 ); x.fill(); }
		x.textAlign = 'left'; x.fillStyle = '#8e9aa2';
		x.fillText( 'This frame turns with the gas giant.', 10, 18 );

	}

	function frame( now ) {

		if ( stopped || ! canvas.isConnected ) return;
		const dt = Math.min( 0.05, ( now - last ) / 1000 ); last = now;
		step( dt * 1.6 ); // 1.6 time units per second: one orbit in about 4 s
		draw();
		raf = requestAnimationFrame( frame );

	}

	// a click puts the asteroid there; with the keyboard, a sight moved with the arrow keys and Enter (src/keyaim.js)
	const putAt = ( cx, cy ) => {

		const [ px, py ] = Pinv( cx, cy );
		place( px, py );
		onEvent?.( 'placed', Math.hypot( px - L4[ 0 ], py - L4[ 1 ] ) );

	};
	canvas.addEventListener( 'click', e => { const r = canvas.getBoundingClientRect(); putAt( ( e.clientX - r.left ) * W / r.width, ( e.clientY - r.top ) * H / r.height ); } );
	if ( canvas.isConnected ) keyAim( canvas, putAt, { id: 'sandbox', label: 'The Lagrange sandbox: the star, the gas giant and the asteroid at L4. Put the asteroid somewhere else and watch where it goes' } );

	place( ...L4 );
	last = performance.now();
	raf = requestAnimationFrame( frame );
	return {
		L4,
		get state() { return s; },
		get ended() { return ended; },
		reset() { place( ...L4 ); },
		nudge( k = 0.02 ) { const a = s ? Math.atan2( s[ 3 ], s[ 2 ] ) + 1.3 : 0.7; place( ...( ended ? L4 : [ s[ 0 ], s[ 1 ] ] ), ( s && ! ended ? s[ 2 ] : 0 ) + Math.cos( a ) * k, ( s && ! ended ? s[ 3 ] : 0 ) + Math.sin( a ) * k ); },
		place,
		/** run the model forward without drawing (the tests check that L4 holds and a far point does not) */
		run( t ) { const n = Math.ceil( t / 0.05 ); let far = 0; for ( let i = 0; i < n && ! ended; i ++ ) { step( 0.05 ); far = Math.max( far, Math.hypot( s[ 0 ] - L4[ 0 ], s[ 1 ] - L4[ 1 ] ) ); } return { far, ended }; },
		stop() { stopped = true; cancelAnimationFrame( raf ); }
	};

}
