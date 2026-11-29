// The sky as plain numbers, shared by the 3D view (src/sky.js) and Flat mode (src/flat.js), so both show the same
// stars and the same targets, and an aim in either lands on the same thing. No three.js here: Flat mode must not
// need WebGL. Directions are unit vectors [x, y, z] in the ship's frame, with the bow along -z.
//
// Physics (handoff section 9), for a ship moving toward the bow at v = beta c:
//   where a star appears:  cos θ' = (cos θ + β) / (1 + β cos θ), angles from the bow
//   its colour:            frequency × 1 / (γ (1 − β cos θ')), γ = 1 / √(1 − β²)
//   the ship's clock:      dτ/dt = √(1 − β²)

export const BOW = [ 0, 0, - 1 ];
export const STAR_COUNT = 6000;

// ---------------------------------------------------------------- vectors

export const dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const add = ( a, b ) => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
export const scale = ( a, k ) => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
export const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const norm = a => { const l = Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; };
export const angleDeg = ( a, b ) => Math.acos( Math.max( - 1, Math.min( 1, dot( norm( a ), norm( b ) ) ) ) ) * 180 / Math.PI;

/** Turn v about the unit axis k by deg degrees (Rodrigues). */
export function rotate( v, k, deg ) {

	const t = deg * Math.PI / 180, c = Math.cos( t ), s = Math.sin( t ), kv = cross( k, v ), d = dot( k, v );
	return [ v[ 0 ] * c + kv[ 0 ] * s + k[ 0 ] * d * ( 1 - c ), v[ 1 ] * c + kv[ 1 ] * s + k[ 1 ] * d * ( 1 - c ), v[ 2 ] * c + kv[ 2 ] * s + k[ 2 ] * d * ( 1 - c ) ];

}

/** A direction turned from `dir` by `deg` about the vertical, then raised by `up` degrees. */
export function turn( dir, deg, up = 0 ) {

	const v = rotate( dir, [ 0, 1, 0 ], deg );
	const side = norm( cross( v, [ 0, 1, 0 ] ) );
	return norm( rotate( v, side, up ) );

}

// ---------------------------------------------------------------- the sky at speed

/** Where a star at rest-frame direction d appears from a ship moving toward the bow at beta, and its Doppler factor. */
export function aberrate( d, beta, bow = BOW ) {

	const c = dot( d, bow );
	const cp = ( c + beta ) / ( 1 + beta * c );
	const perp = add( d, scale( bow, - c ) ), pl = Math.hypot( ...perp );
	const sp = Math.sqrt( Math.max( 0, 1 - cp * cp ) );
	const nd = pl < 1e-9 ? ( c > 0 ? bow : scale( bow, - 1 ) ) : add( scale( bow, cp ), scale( perp, sp / pl ) );
	const gamma = 1 / Math.sqrt( 1 - beta * beta );
	return { d: nd, D: 1 / ( gamma * ( 1 - beta * cp ) ) };

}

/** The readouts beside the throttle (handoff section 8, Departure): clock rate, the forward half's cone, the bow's colour. */
export function skyAtSpeed( beta ) {

	return {
		rate: Math.sqrt( 1 - beta * beta ),
		halfWithinDeg: Math.acos( beta ) * 180 / Math.PI,
		bowFactor: Math.sqrt( ( 1 + beta ) / ( 1 - beta ) )
	};

}

// ---------------------------------------------------------------- stars

function rng( seed ) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul( a ^ a >>> 15, 1 | a ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; }; }

/** The same 6,000 stars every time: a direction, a surface temperature (K) and a brightness for each. */
export function makeStars( n = STAR_COUNT ) {

	const r = rng( 2211 );
	const dir = new Float32Array( n * 3 ), temp = new Float32Array( n ), mag = new Float32Array( n );
	for ( let i = 0; i < n; i ++ ) {

		const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt( 1 - z * z );
		dir.set( [ Math.cos( a ) * s, z, Math.sin( a ) * s ], i * 3 );
		// mostly cool stars, a few hot ones
		const u = r();
		temp[ i ] = u < 0.55 ? 3200 + r() * 1800 : u < 0.85 ? 5000 + r() * 1500 : u < 0.97 ? 6500 + r() * 3500 : 10000 + r() * 15000;
		mag[ i ] = Math.pow( r(), 6 ) * 3 + 0.25; // a few bright stars, many faint ones

	}

	return { dir, temp, mag, n };

}

/** The colour of a glowing body at temperature T (K), as sRGB from 0 to 1 (Tanner Helland's fit, 1,000 to 40,000 K). */
export function blackbodyRGB( T ) {

	const t = Math.max( 1000, Math.min( 40000, T ) ) / 100;
	const r = t <= 66 ? 255 : 329.698727446 * Math.pow( t - 60, - 0.1332047592 );
	const g = t <= 66 ? 99.4708025861 * Math.log( t ) - 161.1195681661 : 288.1221695283 * Math.pow( t - 60, - 0.0755148492 );
	const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log( t - 10 ) - 305.0447927307;
	const c = v => Math.max( 0, Math.min( 255, v ) ) / 255;
	return [ c( r ), c( g ), c( b ) ];

}

export const BB_LOG_MIN = Math.log( 1000 ), BB_LOG_MAX = Math.log( 40000 );

// ---------------------------------------------------------------- the worlds and what can be aimed at

// Where the worlds appear: off the port side, a little ahead, so the lab's observation window frames them.
export const WORLD_DIR = norm( [ - 0.94, 0.05, - 0.34 ] );

// Stop 1: the target star ahead of the ship and the rocky planet as a crescent, with pale frost basins on its lit side.
export const STOP1 = ( () => {

	const planet = { dir: WORLD_DIR, dist: 300, radius: 34 };
	const star = { dir: turn( WORLD_DIR, - 45, 10 ), dist: 820, radius: 7 };
	// the basins sit where the planet is both lit and turned toward the ship: around the middle of the crescent
	const mid = norm( add( star.dir, scale( WORLD_DIR, - 1 ) ) );
	const basins = [ 0, - 24, 22 ].map( deg => norm( rotate( mid, WORLD_DIR, deg ) ) )
		.filter( n => dot( n, star.dir ) > 0.12 && dot( n, scale( WORLD_DIR, - 1 ) ) > 0.12 )
		.map( n => ( { normal: n, dir: norm( add( scale( planet.dir, planet.dist ), scale( n, planet.radius ) ) ) } ) );
	const planetAngDeg = Math.asin( planet.radius / planet.dist ) * 180 / Math.PI;

	return {
		planet, star, basins, planetAngDeg,
		spotDeg: 9, // a basin's size on the planet's surface
		// what the spectrographs read when aimed along dir: 'star', 'basin', 'rock' (bare rock) or null (empty sky)
		hit( dir ) {

			if ( angleDeg( dir, star.dir ) < 2.0 ) return 'star';
			if ( basins.some( b => angleDeg( dir, b.dir ) < 1.4 ) ) return 'basin';
			if ( angleDeg( dir, planet.dir ) < planetAngDeg ) return 'rock';
			return null;

		}
	};

} )();
