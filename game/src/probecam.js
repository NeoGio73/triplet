// The pass through the probe's own camera (handoff section 8, Stop 2): the backlit plume rises from the moon's limb
// ahead, ice grains streak past toward the collector, and a counter runs. A pass at the wrong time crosses a thin
// plume and the counter stays low. Drawn on a 2D canvas, so Flat mode shows the same pass; its twin is the last frame,
// a still of the plume with the grain count (handoff section 5).

/**
 * Play the pass on `canvas`: it began at `startedAt` (performance.now()) and lasts `seconds`, ending at `total` grains,
 * so a camera opened halfway through shows the pass halfway through. thick: the full plume or a thin one.
 * still: draw only the last frame. stills: Flat mode's twin, a still picture redrawn once a second with the count.
 * Returns { stop() }. The beat keeps its own time; the camera only shows it.
 */
export function playPass( canvas, { thick, seconds, total, label, unit, startedAt = performance.now(), still = false, stills = false } ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
	let a = thick ? 11 : 7;
	const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul( a ^ a >>> 15, 1 | a ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };
	// the plume's particles: born along the vents on the limb, rising and spreading
	const vents = [ - 0.18, - 0.06, 0.05, 0.16 ];
	const parts = Array.from( { length: thick ? 900 : 110 }, () => ( { v: vents[ Math.floor( r() * vents.length ) ], h: r(), s: ( r() - 0.5 ) * 0.5, b: 0.4 + r() * 0.6 } ) );
	const grains = Array.from( { length: thick ? 140 : 14 }, () => ( { ang: r() * Math.PI * 2, t0: r(), sp: 0.6 + r() * 0.8 } ) );
	let raf = 0, stopped = false;

	function draw( k ) {

		x.fillStyle = '#010204'; x.fillRect( 0, 0, W, H );
		const cx = W / 2, limbY = H * 0.86, R = W * 1.4;
		// the moon's limb, below the probe's path
		x.fillStyle = '#c9d2d8'; x.beginPath(); x.arc( cx, limbY + R, R, 0, Math.PI * 2 ); x.fill();
		// the plume, lit from behind: brighter where it is denser
		x.globalCompositeOperation = 'lighter';
		for ( const p of parts ) {

			const h = ( p.h + k * 0.35 ) % 1;
			const px = cx + ( p.v + p.s * h ) * W, py = limbY - h * H * 0.85;
			x.fillStyle = `rgba(200,225,255,${ ( 0.05 + 0.12 * p.b ) * ( 1 - h ) * ( thick ? 1 : 0.8 ) })`;
			x.beginPath(); x.arc( px, py, 2 + h * 9, 0, Math.PI * 2 ); x.fill();

		}

		// grains streaking past toward the collector, more of them as the probe goes deeper
		const n = Math.floor( grains.length * Math.min( 1, k * 1.2 ) );
		for ( let i = 0; i < n; i ++ ) {

			const g = grains[ i ], f = ( ( k * 3 * g.sp + g.t0 ) % 1 );
			const d = f * f * Math.hypot( W, H ) * 0.6, ex = cx + Math.cos( g.ang ) * d, ey = H * 0.45 + Math.sin( g.ang ) * d;
			x.strokeStyle = `rgba(235,245,255,${ 0.25 + 0.6 * f })`; x.lineWidth = 1 + f * 2;
			x.beginPath(); x.moveTo( cx + Math.cos( g.ang ) * d * 0.8, H * 0.45 + Math.sin( g.ang ) * d * 0.8 ); x.lineTo( ex, ey ); x.stroke();

		}

		x.globalCompositeOperation = 'source-over';
		// the counter and the camera's frame marks
		x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect( 12, 12, 250, 34 );
		x.fillStyle = '#e8eef2'; x.font = '600 18px ui-monospace, Consolas, monospace';
		x.fillText( `${ label }: ${ Math.round( total * Math.min( 1, k ) ) } ${ unit }`, 22, 35 );
		x.strokeStyle = 'rgba(159,224,255,.6)'; x.lineWidth = 2;
		for ( const [ ax, ay, dx, dy ] of [ [ 20, 60, 1, 1 ], [ W - 20, 60, - 1, 1 ], [ 20, H - 20, 1, - 1 ], [ W - 20, H - 20, - 1, - 1 ] ] ) { x.beginPath(); x.moveTo( ax, ay + dy * 24 ); x.lineTo( ax, ay ); x.lineTo( ax + dx * 24, ay ); x.stroke(); }

	}

	if ( still ) { draw( 1 ); return { stop() {} }; }

	let timer = 0;
	function frame() {

		if ( stopped ) return;
		const k = Math.min( 1, ( performance.now() - startedAt ) / ( seconds * 1000 ) );
		if ( ! canvas.isConnected ) return;
		draw( k );
		if ( k < 1 ) { if ( stills ) timer = setTimeout( frame, 1000 ); else raf = requestAnimationFrame( frame ); }

	}

	frame();
	return { stop() { stopped = true; cancelAnimationFrame( raf ); clearTimeout( timer ); } };

}
