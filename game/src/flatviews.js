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
export function windowStill( canvas, spec, { marks = {}, plume = 1, sight = [] } = {} ) {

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

	// small bright points: the gas giant seen from its Trojan point, as far away as the star
	for ( const pt of spec.points || [] ) { const p = project( c, pt.dir ); if ( p ) { x.fillStyle = pt.color; x.beginPath(); x.arc( p[ 0 ], p[ 1 ], pt.r, 0, Math.PI * 2 ); x.fill(); } }
	// the dark companion: background stars smeared into arcs around a point
	if ( spec.arcs ) {

		const p = project( c, spec.arcs.dir ), rr = Math.tan( spec.arcs.ringDeg * Math.PI / 180 ) * c.focal;
		if ( p ) {

			x.strokeStyle = 'rgba(215,228,255,.85)'; x.lineCap = 'round';
			for ( const [ k, a0, a1, w ] of [ [ 1, 0.3, 1.5, 2.2 ], [ 1, 2.6, 3.4, 1.6 ], [ 1, 4.2, 5.3, 2 ], [ 0.62, 1.0, 2.0, 1.4 ], [ 0.62, 3.9, 4.6, 1.2 ] ] ) { x.lineWidth = w; x.beginPath(); x.arc( p[ 0 ], p[ 1 ], rr * k, a0, a1 ); x.stroke(); }

		}

	}

	// the sighting tool's marks, and the arc between two of them
	if ( sight.length === 2 ) {

		x.strokeStyle = 'rgba(255,211,138,.85)'; x.setLineDash( [ 7, 5 ] ); x.lineWidth = 2; x.beginPath();
		for ( let i = 0; i <= 24; i ++ ) { const d = norm( add( scale( sight[ 0 ].dir, 1 - i / 24 ), scale( sight[ 1 ].dir, i / 24 ) ) ), p = project( c, d ); if ( p ) { if ( i ) x.lineTo( ...p ); else x.moveTo( ...p ); } }
		x.stroke(); x.setLineDash( [] );

	}

	for ( const sm of sight ) { const p = project( c, sm.dir ); if ( p ) { x.strokeStyle = '#ffd38a'; x.lineWidth = 2; x.beginPath(); x.arc( p[ 0 ], p[ 1 ], 14, 0, Math.PI * 2 ); x.stroke(); x.fillStyle = '#ffd38a'; x.font = '13px sans-serif'; x.textAlign = 'left'; x.fillText( sm.label, p[ 0 ] + 17, p[ 1 ] - 10 ); } }

	// the outline of a target that has waited 20 s
	x.strokeStyle = '#ffd38a'; x.lineWidth = 3;
	for ( const [ k, on ] of Object.entries( marks ) ) {

		if ( ! on || ! spec.marks[ k ] ) continue;
		const p = project( c, spec.marks[ k ] );
		if ( p ) { x.beginPath(); x.arc( p[ 0 ], p[ 1 ], 20, 0, Math.PI * 2 ); x.stroke(); }

	}

	// the window frame, or the visor's rim outside
	if ( spec.frame === 'visor' ) { x.strokeStyle = 'rgba(159,224,255,.45)'; x.lineWidth = 2; x.beginPath(); x.ellipse( W / 2, H / 2, W / 2 - 8, H / 2 - 8, 0, 0, Math.PI * 2 ); x.stroke(); }
	else { x.strokeStyle = '#2a3238'; x.lineWidth = 10; x.strokeRect( 5, 5, W - 10, H - 10 ); }

}

// ---------------------------------------------------------------- the walk at Stop 4, as stills (handoff section 5)

/** Where the three marked spots sit on the surface still, as fractions of its size: Flat clicks land on these. */
export const SURFACE_SPOTS = [ [ 0.3, 0.8 ], [ 0.55, 0.7 ], [ 0.74, 0.62 ] ];

/**
 * The surface: dark grains under a black sky, the ship overhead on its tether, the lit path and its posts.
 * opts: { done: [bool, bool, bool] (spots scooped), fall: null or { k: 0..1, t: seconds } (the drop test) }
 */
export function surfaceStill( canvas, { done = [], fall = null } = {} ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height, hz = H * 0.42;
	x.fillStyle = '#000'; x.fillRect( 0, 0, W, H );
	let a = 99;
	const r = () => { a = a * 16807 % 2147483647; return a / 2147483647; };
	for ( let i = 0; i < 160; i ++ ) { x.fillStyle = `rgba(230,236,255,${ 0.3 + r() * 0.6 })`; x.fillRect( r() * W, r() * hz, 1.3, 1.3 ); }
	// the star, small and sharp, low over the horizon
	x.fillStyle = '#fffaf0'; x.beginPath(); x.arc( W * 0.16, hz * 0.62, 4, 0, Math.PI * 2 ); x.fill();
	x.fillStyle = 'rgba(255,240,208,.25)'; x.beginPath(); x.arc( W * 0.16, hz * 0.62, 10, 0, Math.PI * 2 ); x.fill();
	// the ship overhead and its tether to the hatch
	x.strokeStyle = '#c9cdd1'; x.lineWidth = 1; x.beginPath(); x.moveTo( W * 0.5, H * 0.13 ); x.lineTo( W * 0.5, H * 0.95 ); x.stroke();
	x.fillStyle = '#8c949b'; x.beginPath(); x.ellipse( W * 0.5, H * 0.1, W * 0.2, H * 0.045, 0, 0, Math.PI * 2 ); x.fill();
	// the ground: dark, with crater rims lit from the star's side
	const g = x.createLinearGradient( 0, hz, 0, H ); g.addColorStop( 0, '#1b1916' ); g.addColorStop( 1, '#2c2925' );
	x.fillStyle = g; x.beginPath(); x.moveTo( 0, hz + 6 );
	for ( let i = 0; i <= 40; i ++ ) x.lineTo( W * i / 40, hz + 4 * Math.sin( i * 0.9 ) + 3 * Math.sin( i * 2.3 ) );
	x.lineTo( W, H ); x.lineTo( 0, H ); x.closePath(); x.fill();
	for ( const [ cx, cy, rw ] of [ [ 0.2, 0.55, 0.09 ], [ 0.82, 0.5, 0.06 ], [ 0.62, 0.9, 0.12 ], [ 0.08, 0.86, 0.07 ] ] ) {

		x.fillStyle = '#121110'; x.beginPath(); x.ellipse( W * cx, H * cy, W * rw, H * rw * 0.28, 0, 0, Math.PI * 2 ); x.fill();
		x.strokeStyle = 'rgba(120,112,100,.6)'; x.lineWidth = 2; x.beginPath(); x.ellipse( W * cx, H * cy, W * rw, H * rw * 0.28, 0, Math.PI, Math.PI * 1.9 ); x.stroke();

	}

	// the lit path, from the hatch to the posts
	const path = [ [ 0.5, 0.95 ], [ 0.42, 0.88 ], ...SURFACE_SPOTS, [ 0.82, 0.55 ] ];
	x.fillStyle = '#ffd18a';
	for ( let i = 0; i < path.length - 1; i ++ ) for ( let k = 0; k < 6; k ++ ) { const t = k / 6, px = path[ i ][ 0 ] + ( path[ i + 1 ][ 0 ] - path[ i ][ 0 ] ) * t, py = path[ i ][ 1 ] + ( path[ i + 1 ][ 1 ] - path[ i ][ 1 ] ) * t; x.beginPath(); x.arc( W * px, H * py, 1.6, 0, Math.PI * 2 ); x.fill(); }
	SURFACE_SPOTS.forEach( ( [ sx, sy ], i ) => {

		x.strokeStyle = done[ i ] ? '#6fdc8c' : '#ffd18a'; x.lineWidth = 2.5;
		x.beginPath(); x.ellipse( W * sx, H * sy, 22, 7, 0, 0, Math.PI * 2 ); x.stroke();
		x.fillStyle = x.strokeStyle; x.font = '13px sans-serif'; x.textAlign = 'center'; x.fillText( done[ i ] ? `spot ${ i + 1 }: done` : `spot ${ i + 1 }`, W * sx, H * sy - 14 );

	} );
	// the drop test: the scoop falling beside the first post, with the timer
	if ( fall ) {

		const gx = W * 0.4, gy = H * 0.88, top = gy - H * 0.3, sy = top + ( gy - top ) * fall.k * fall.k;
		x.strokeStyle = 'rgba(159,224,255,.5)'; x.setLineDash( [ 3, 4 ] ); x.beginPath(); x.moveTo( gx - 30, top ); x.lineTo( gx - 30, gy ); x.stroke(); x.setLineDash( [] );
		x.fillStyle = '#9fe0ff'; x.font = '12px sans-serif'; x.textAlign = 'right'; x.fillText( '1.5 m', gx - 36, ( top + gy ) / 2 );
		x.fillStyle = '#d8dde2'; x.fillRect( gx - 10, sy - 4, 20, 6 );
		x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect( W - 190, 12, 176, 34 );
		x.fillStyle = '#e8eef2'; x.font = '600 18px ui-monospace, Consolas, monospace'; x.textAlign = 'left'; x.fillText( `${ fall.t.toFixed( 1 ) } s`, W - 178, 36 );

	}

}

/** The scale in the visor (Stop 4): a half dial from 0 to 180°, ticks every 5°, numbers every 30°, and the needle. */
export function sightDial( host, deg, label = 'The angle between your marks' ) {

	const cx = 150, cy = 120, R = 100, pt = ( a, r ) => [ cx - Math.cos( a * Math.PI / 180 ) * r, cy - Math.sin( a * Math.PI / 180 ) * r ];
	let s = `<svg class="sightDial" viewBox="0 0 300 140" width="100%" role="img" aria-label="${ label }"><path d="M ${ cx - R } ${ cy } A ${ R } ${ R } 0 0 1 ${ cx + R } ${ cy }" fill="none" stroke="#8e9aa2" stroke-width="1.5"/>`;
	for ( let a = 0; a <= 180; a += 5 ) {

		const [ x1, y1 ] = pt( a, R ), [ x2, y2 ] = pt( a, R - ( a % 30 ? 7 : 14 ) );
		s += `<line x1="${ x1.toFixed( 1 ) }" y1="${ y1.toFixed( 1 ) }" x2="${ x2.toFixed( 1 ) }" y2="${ y2.toFixed( 1 ) }" stroke="#c9d2d8" stroke-width="${ a % 30 ? 1 : 2 }"/>`;
		if ( a % 30 === 0 ) { const [ tx, ty ] = pt( a, R + 13 ); s += `<text x="${ tx.toFixed( 1 ) }" y="${ ( ty + 4 ).toFixed( 1 ) }" fill="#c9d2d8" font-size="12" text-anchor="middle">${ a }</text>`; }

	}

	if ( deg !== null ) { const [ nx, ny ] = pt( deg, R - 4 ); s += `<line x1="${ cx }" y1="${ cy }" x2="${ nx.toFixed( 1 ) }" y2="${ ny.toFixed( 1 ) }" stroke="#ffd38a" stroke-width="3"/><circle cx="${ cx }" cy="${ cy }" r="5" fill="#ffd38a"/>`; }
	host.innerHTML = s + '</svg>';

}

/** The triangle the visor draws once the angle is read: star, gas giant and the student, all sides equal. */
export function triangleSketch( host ) {

	const A = [ 60, 190 ], B = [ 240, 190 ], C = [ 150, 190 - 180 * Math.sqrt( 3 ) / 2 ];
	host.innerHTML = `<svg viewBox="0 0 300 215" width="100%" role="img" aria-label="An equilateral triangle: the star, the gas giant, and you at the third corner"><polygon points="${ [ A, B, C ].map( p => p.map( v => v.toFixed( 1 ) ).join( ',' ) ).join( ' ' ) }" fill="none" stroke="#ffd38a" stroke-width="2"/><circle cx="${ A[ 0 ] }" cy="${ A[ 1 ] }" r="7" fill="#fff0d0"/><circle cx="${ B[ 0 ] }" cy="${ B[ 1 ] }" r="4" fill="#d9b48a"/><circle cx="${ C[ 0 ] }" cy="${ C[ 1 ].toFixed( 1 ) }" r="4" fill="#9fe0ff"/><text x="${ A[ 0 ] }" y="208" fill="#c9d2d8" font-size="12" text-anchor="middle">star</text><text x="${ B[ 0 ] }" y="208" fill="#c9d2d8" font-size="12" text-anchor="middle">gas giant</text><text x="${ C[ 0 ] + 12 }" y="${ ( C[ 1 ] + 4 ).toFixed( 1 ) }" fill="#9fe0ff" font-size="12">you, at L4</text><text x="150" y="160" fill="#9fe0b0" font-size="12" text-anchor="middle">all three sides equal</text><text x="150" y="${ ( C[ 1 ] + 30 ).toFixed( 1 ) }" fill="#ffd38a" font-size="12" text-anchor="middle">60°</text></svg>`;
}
