// Flat mode's pictures (handoff section 5), drawn on a 2D canvas with no WebGL, from the same stars and the same
// physics as the 3D sky (src/skygeo.js), so a click on a still lands on the same target as an aim through the window.
//
//   bowView:      the sky ahead at the lever's speed: the forward half of the sky crowds toward the bow and blues
//   windowStill:  the view out of the observation window at a stop, to click a target on

import { makeStars, aberrate, blackbodyRGB, BOW, dot, cross, norm, add, scale, angleDeg } from './skygeo.js';

const STARS = makeStars();
const css = rgb => `rgb(${ rgb.map( v => Math.round( v * 255 ) ).join( ',' ) })`;

/**
 * The sky ahead, as a disc: the bow at the centre, 90° from the bow at the rim (an equidistant projection).
 * The dashed circle is where the forward half of the sky now ends: acos(β) from the bow.
 */
export function bowView( canvas, beta ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, R = Math.min( W, H ) / 2 - 22;
	x.fillStyle = '#020408'; x.fillRect( 0, 0, W, H );
	x.save(); x.beginPath(); x.arc( cx, cy, R, 0, Math.PI * 2 ); x.clip();
	x.fillStyle = '#04070d'; x.fillRect( 0, 0, W, H );
	for ( let i = 0; i < STARS.n; i ++ ) {

		const d = [ STARS.dir[ i * 3 ], STARS.dir[ i * 3 + 1 ], STARS.dir[ i * 3 + 2 ] ];
		const a = aberrate( d, beta );
		const th = angleDeg( a.d, BOW );
		if ( th > 90 ) continue;
		const r = th / 90 * R, phi = Math.atan2( a.d[ 1 ], a.d[ 0 ] ); // right is +x, up is +y, looking along the bow
		const size = 0.5 + Math.min( 2.2, STARS.mag[ i ] * 0.8 );
		x.fillStyle = css( blackbodyRGB( STARS.temp[ i ] * a.D ) );
		x.globalAlpha = Math.min( 1, 0.35 + STARS.mag[ i ] * 0.5 );
		x.beginPath(); x.arc( cx + r * Math.cos( phi ), cy - r * Math.sin( phi ), size, 0, Math.PI * 2 ); x.fill();

	}

	x.restore(); x.globalAlpha = 1;
	x.strokeStyle = '#56636b'; x.lineWidth = 1.5; x.beginPath(); x.arc( cx, cy, R, 0, Math.PI * 2 ); x.stroke();
	const edge = Math.acos( beta ) * 180 / Math.PI / 90 * R;
	x.strokeStyle = '#ffd38a'; x.setLineDash( [ 6, 5 ] ); x.beginPath(); x.arc( cx, cy, edge, 0, Math.PI * 2 ); x.stroke(); x.setLineDash( [] );
	x.fillStyle = '#8e9aa2'; x.font = '12px sans-serif'; x.textAlign = 'center';
	x.fillText( '90° from the bow', cx, cy - R - 6 );
	x.fillStyle = '#ffd38a'; x.fillText( `the forward half ends ${ ( Math.acos( beta ) * 180 / Math.PI ).toFixed( 1 ) }° from the bow`, cx, H - 4 );
	x.fillStyle = '#e8eef2'; x.beginPath(); x.arc( cx, cy, 2, 0, Math.PI * 2 ); x.fill();

}

/** The camera for a window still: looking along spec.center, `halfFovDeg` to each side. */
function stillCamera( spec, W, H ) {

	const f = spec.center;
	const r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f );
	const focal = ( W / 2 ) / Math.tan( spec.halfFovDeg * Math.PI / 180 );
	return { f, r, u, focal, cx: W / 2, cy: H / 2 };

}

const project = ( c, d ) => { const z = dot( d, c.f ); return z <= 0 ? null : [ c.cx + dot( d, c.r ) / z * c.focal, c.cy - dot( d, c.u ) / z * c.focal ]; };

/** The direction under a point of the still (canvas pixels): what a click aims at. */
export function stillDirAt( spec, canvas, px, py ) {

	const c = stillCamera( spec, canvas.width, canvas.height );
	return norm( add( c.f, add( scale( c.r, ( px - c.cx ) / c.focal ), scale( c.u, - ( py - c.cy ) / c.focal ) ) ) );

}

/** Where a direction lands on the still, in canvas pixels (the tests click there). */
export function stillPointOf( spec, canvas, d ) { return project( stillCamera( spec, canvas.width, canvas.height ), d ); }

/**
 * The view out of the observation window at a stop (src/skygeo.js STILLS). marks: { target: bool } rings a target that
 * has waited 20 s. opts.plume: how strong a moon's plume is, from 0 to 1.
 */
export function windowStill( canvas, spec, { marks = {}, plume = 1 } = {} ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height, c = stillCamera( spec, W, H );
	x.fillStyle = '#020408'; x.fillRect( 0, 0, W, H );
	for ( let i = 0; i < STARS.n; i ++ ) {

		const p = project( c, [ STARS.dir[ i * 3 ], STARS.dir[ i * 3 + 1 ], STARS.dir[ i * 3 + 2 ] ] );
		if ( ! p || p[ 0 ] < 0 || p[ 0 ] > W || p[ 1 ] < 0 || p[ 1 ] > H ) continue;
		x.fillStyle = css( blackbodyRGB( STARS.temp[ i ] ) ); x.globalAlpha = Math.min( 1, 0.3 + STARS.mag[ i ] * 0.5 );
		x.fillRect( p[ 0 ], p[ 1 ], 1.2 + STARS.mag[ i ] * 0.4, 1.2 + STARS.mag[ i ] * 0.4 );

	}

	x.globalAlpha = 1;
	if ( spec.star ) {

		const sp = project( c, spec.star );
		if ( sp ) { const g = x.createRadialGradient( sp[ 0 ], sp[ 1 ], 0, sp[ 0 ], sp[ 1 ], 22 ); g.addColorStop( 0, '#fffaf0' ); g.addColorStop( 0.25, 'rgba(255,240,208,.9)' ); g.addColorStop( 1, 'rgba(255,240,208,0)' ); x.fillStyle = g; x.beginPath(); x.arc( sp[ 0 ], sp[ 1 ], 22, 0, Math.PI * 2 ); x.fill(); }

	}

	// each body: every pixel of its disc lit by the star, with bands or pale spots where it has them
	for ( const b of spec.bodies ) {

		const pc = project( c, b.dir );
		if ( ! pc ) continue;
		const pr = Math.max( 2, Math.tan( b.angDeg * Math.PI / 180 ) * c.focal / dot( b.dir, c.f ) );
		const x0 = Math.floor( pc[ 0 ] - pr ), y0 = Math.floor( pc[ 1 ] - pr ), n = Math.ceil( pr * 2 ) + 1;
		const img = x.getImageData( x0, y0, n, n );
		const toViewer = scale( b.dir, - 1 ), spotCos = Math.cos( ( b.spotDeg || 0 ) * Math.PI / 180 );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const u = ( x0 + i + 0.5 - pc[ 0 ] ) / pr, v = - ( y0 + j + 0.5 - pc[ 1 ] ) / pr, q = u * u + v * v;
			if ( q > 1 ) continue;
			const nrm = norm( add( add( scale( c.r, u ), scale( c.u, v ) ), scale( toViewer, Math.sqrt( 1 - q ) ) ) );
			const lit = Math.pow( Math.max( 0, dot( nrm, b.toStar ) ), 0.6 ) + 0.03; // brightened, so it reads on a small picture
			let alb = b.albedo;
			if ( b.bands ) { const k = Math.sin( nrm[ 1 ] * b.bands ) * 0.5 + 0.5; alb = alb.map( ( a, ch ) => a + ( b.albedo2[ ch ] - a ) * k ); }
			if ( b.spots && b.spots.some( s => dot( nrm, s ) > spotCos ) ) alb = [ 1.0, 0.98, 0.94 ];
			const k = ( j * n + i ) * 4;
			for ( let ch = 0; ch < 3; ch ++ ) img.data[ k + ch ] = Math.min( 255, alb[ ch ] * lit * 255 );
			img.data[ k + 3 ] = 255;

		}

		x.putImageData( img, x0, y0 );
		// small pale spots are also drawn as patches where a click lands
		for ( const d of b.spotDirs || [] ) { const bp = project( c, d ); x.fillStyle = 'rgba(240,236,226,.85)'; x.beginPath(); x.ellipse( bp[ 0 ], bp[ 1 ], 3.5, 5, 0, 0, Math.PI * 2 ); x.fill(); }
		// a moon's plume: a pale fan rising from it, as bright as the pass is strong
		if ( b.plume && plume > 0 ) {

			const len = pr * 9, g = x.createLinearGradient( pc[ 0 ], pc[ 1 ], pc[ 0 ], pc[ 1 ] - len );
			g.addColorStop( 0, `rgba(225,238,255,${ 0.75 * plume })` ); g.addColorStop( 1, 'rgba(225,238,255,0)' );
			x.fillStyle = g; x.beginPath(); x.moveTo( pc[ 0 ] - pr * 0.6, pc[ 1 ] - pr * 0.7 ); x.lineTo( pc[ 0 ] - pr * 3.2, pc[ 1 ] - len ); x.lineTo( pc[ 0 ] + pr * 3.2, pc[ 1 ] - len ); x.lineTo( pc[ 0 ] + pr * 0.6, pc[ 1 ] - pr * 0.7 ); x.closePath(); x.fill();

		}

	}

	// the outline of a target that has waited 20 s
	x.strokeStyle = '#ffd38a'; x.lineWidth = 3;
	for ( const [ k, on ] of Object.entries( marks ) ) {

		if ( ! on || ! spec.marks[ k ] ) continue;
		const p = project( c, spec.marks[ k ] );
		if ( p ) { x.beginPath(); x.arc( p[ 0 ], p[ 1 ], 20, 0, Math.PI * 2 ); x.stroke(); }

	}

	// the window frame
	x.strokeStyle = '#2a3238'; x.lineWidth = 10; x.strokeRect( 5, 5, W - 10, H - 10 );

}
