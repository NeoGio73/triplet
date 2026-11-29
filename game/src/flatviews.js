// Flat mode's pictures (handoff section 5), drawn on a 2D canvas with no WebGL, from the same stars and the same
// physics as the 3D sky (src/skygeo.js), so a click on a still lands on the same target as an aim through the window.
//
//   bowView:      the sky ahead at the lever's speed: the forward half of the sky crowds toward the bow and blues
//   windowStill:  the view out of the observation window at Stop 1, to click the star or a basin on

import { makeStars, aberrate, blackbodyRGB, BOW, STOP1, dot, cross, norm, add, scale, angleDeg } from './skygeo.js';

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

/** The camera for the window still: looking between the star and the planet, with a wide view. */
function stillCamera( W, H ) {

	const f = norm( add( STOP1.star.dir, STOP1.planet.dir ) );
	const r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f );
	const focal = ( W / 2 ) / Math.tan( 32 * Math.PI / 180 );
	return { f, r, u, focal, cx: W / 2, cy: H / 2 };

}

const project = ( c, d ) => { const z = dot( d, c.f ); return z <= 0 ? null : [ c.cx + dot( d, c.r ) / z * c.focal, c.cy - dot( d, c.u ) / z * c.focal ]; };

/** The direction under a point of the still (canvas pixels): what a click aims at. */
export function stillDirAt( canvas, px, py ) {

	const c = stillCamera( canvas.width, canvas.height );
	return norm( add( c.f, add( scale( c.r, ( px - c.cx ) / c.focal ), scale( c.u, - ( py - c.cy ) / c.focal ) ) ) );

}

/** The view out of the observation window at Stop 1. marks: { star: bool, basin: bool } rings an outlined target. */
export function windowStill( canvas, { marks = {} } = {} ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height, c = stillCamera( W, H );
	x.fillStyle = '#020408'; x.fillRect( 0, 0, W, H );
	for ( let i = 0; i < STARS.n; i ++ ) {

		const p = project( c, [ STARS.dir[ i * 3 ], STARS.dir[ i * 3 + 1 ], STARS.dir[ i * 3 + 2 ] ] );
		if ( ! p || p[ 0 ] < 0 || p[ 0 ] > W || p[ 1 ] < 0 || p[ 1 ] > H ) continue;
		x.fillStyle = css( blackbodyRGB( STARS.temp[ i ] ) ); x.globalAlpha = Math.min( 1, 0.3 + STARS.mag[ i ] * 0.5 );
		x.fillRect( p[ 0 ], p[ 1 ], 1.2 + STARS.mag[ i ] * 0.4, 1.2 + STARS.mag[ i ] * 0.4 );

	}

	x.globalAlpha = 1;
	// the star
	const sp = project( c, STOP1.star.dir );
	const g = x.createRadialGradient( sp[ 0 ], sp[ 1 ], 0, sp[ 0 ], sp[ 1 ], 22 );
	g.addColorStop( 0, '#fffaf0' ); g.addColorStop( 0.25, 'rgba(255,240,208,.9)' ); g.addColorStop( 1, 'rgba(255,240,208,0)' );
	x.fillStyle = g; x.beginPath(); x.arc( sp[ 0 ], sp[ 1 ], 22, 0, Math.PI * 2 ); x.fill();
	// the planet: each pixel of its disc lit by the star, with the pale basins on the crescent
	const pc = project( c, STOP1.planet.dir ), pr = Math.tan( STOP1.planetAngDeg * Math.PI / 180 ) * c.focal / dot( STOP1.planet.dir, c.f );
	const x0 = Math.floor( pc[ 0 ] - pr ), y0 = Math.floor( pc[ 1 ] - pr ), n = Math.ceil( pr * 2 ) + 1;
	const img = x.getImageData( x0, y0, n, n );
	const toViewer = scale( STOP1.planet.dir, - 1 ), spotCos = Math.cos( STOP1.spotDeg * Math.PI / 180 );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const u = ( x0 + i + 0.5 - pc[ 0 ] ) / pr, v = - ( y0 + j + 0.5 - pc[ 1 ] ) / pr, q = u * u + v * v;
		if ( q > 1 ) continue;
		const nrm = norm( add( add( scale( c.r, u ), scale( c.u, v ) ), scale( toViewer, Math.sqrt( 1 - q ) ) ) );
		const lit = Math.pow( Math.max( 0, dot( nrm, STOP1.star.dir ) ), 0.6 ) + 0.03; // brightened, so the crescent reads on a small picture
		const pale = STOP1.basins.some( b => dot( nrm, b.normal ) > spotCos );
		const alb = pale ? [ 1.0, 0.98, 0.94 ] : [ 0.62, 0.57, 0.5 ];
		const k = ( j * n + i ) * 4;
		for ( let ch = 0; ch < 3; ch ++ ) img.data[ k + ch ] = Math.min( 255, alb[ ch ] * lit * 255 );
		img.data[ k + 3 ] = 255;

	}

	x.putImageData( img, x0, y0 );
	// the basins are small at this size, so each is also drawn as a pale patch where the click lands
	for ( const b of STOP1.basins ) { const bp = project( c, b.dir ); x.fillStyle = 'rgba(240,236,226,.85)'; x.beginPath(); x.ellipse( bp[ 0 ], bp[ 1 ], 3.5, 5, 0, 0, Math.PI * 2 ); x.fill(); }
	// the outline of a target that has waited 20 s
	x.strokeStyle = '#ffd38a'; x.lineWidth = 3;
	if ( marks.star ) { x.beginPath(); x.arc( sp[ 0 ], sp[ 1 ], 26, 0, Math.PI * 2 ); x.stroke(); }
	if ( marks.basin ) { const bp = project( c, STOP1.basins[ 0 ].dir ); x.beginPath(); x.arc( bp[ 0 ], bp[ 1 ], 16, 0, Math.PI * 2 ); x.stroke(); }
	// the window frame
	x.strokeStyle = '#2a3238'; x.lineWidth = 10; x.strokeRect( 5, 5, W - 10, H - 10 );

}
