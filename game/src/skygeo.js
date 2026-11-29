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

// Stop 2: the gas giant fills the window and a small moon crosses in front of it, its plume rising above it.
export const STOP2 = ( () => {

	const giant = { dir: WORLD_DIR, dist: 420, radius: 95, bands: 0.18 };
	const moon = { dir: turn( WORLD_DIR, 8, - 5 ), dist: 300, radius: 4 };
	const star = turn( WORLD_DIR, 80, 20 );
	const giantAngDeg = Math.asin( giant.radius / giant.dist ) * 180 / Math.PI;
	return {
		giant, moon, star, giantAngDeg,
		hit( dir ) {

			if ( angleDeg( dir, moon.dir ) < 2.0 ) return 'moon';
			if ( angleDeg( dir, giant.dir ) < giantAngDeg ) return 'giant';
			return null;

		}
	};

} )();

/** What the window shows at a stop, for Flat mode's still: where it looks, and what to draw. */
export const STILLS = {
	stop1: {
		center: norm( add( STOP1.star.dir, STOP1.planet.dir ) ), halfFovDeg: 32,
		star: STOP1.star.dir,
		bodies: [ { dir: STOP1.planet.dir, angDeg: STOP1.planetAngDeg, toStar: STOP1.star.dir, albedo: [ 0.62, 0.57, 0.5 ], spots: STOP1.basins.map( b => b.normal ), spotDeg: STOP1.spotDeg, spotDirs: STOP1.basins.map( b => b.dir ) } ],
		marks: { star: STOP1.star.dir, basin: STOP1.basins[ 0 ].dir }
	},
	stop2: {
		center: STOP2.giant.dir, halfFovDeg: 24,
		bodies: [
			{ dir: STOP2.giant.dir, angDeg: STOP2.giantAngDeg, toStar: STOP2.star, albedo: [ 0.79, 0.65, 0.49 ], albedo2: [ 0.56, 0.42, 0.29 ], bands: STOP2.giant.bands * STOP2.giant.radius },
			{ dir: STOP2.moon.dir, angDeg: Math.asin( STOP2.moon.radius / STOP2.moon.dist ) * 180 / Math.PI, toStar: STOP2.star, albedo: [ 0.9, 0.93, 0.94 ], plume: true }
		],
		marks: { moon: STOP2.moon.dir }
	}
};

// Stop 3: in orbit over the cold planet, which fills the window below; pale basins (dry lake beds) on its lit face.
// A shot is judged where the ray meets the planet: on a basin, on bare ground, or past the planet into the sky.
export const STOP3 = ( () => {

	const planet = { dir: turn( WORLD_DIR, 0, - 12 ), dist: 230, radius: 150 };
	const star = turn( WORLD_DIR, 70, 35 );
	const toViewer = scale( planet.dir, - 1 );
	const mid = norm( add( scale( toViewer, 1.6 ), star ) );
	const basins = [ [ 0, 0 ], [ 14, 6 ], [ - 12, - 7 ] ].map( ( [ a, b ] ) => norm( rotate( rotate( mid, [ 0, 1, 0 ], a ), norm( cross( mid, [ 0, 1, 0 ] ) ), b ) ) );
	const spotDeg = 5;
	const C = scale( planet.dir, planet.dist );
	const angDeg = Math.asin( planet.radius / planet.dist ) * 180 / Math.PI;
	// where a ray from the ship along d meets the planet: the surface normal there, or null
	function surface( d ) {

		const b = dot( d, C ), disc = b * b - ( dot( C, C ) - planet.radius * planet.radius );
		if ( disc < 0 ) return null;
		const t = b - Math.sqrt( disc );
		return norm( add( scale( d, t ), scale( C, - 1 ) ) );

	}

	const basinDirs = basins.map( n => norm( add( C, scale( n, planet.radius ) ) ) );
	return {
		planet, star, basins, basinDirs, spotDeg, angDeg,
		hit( d ) {

			const n = surface( norm( d ) );
			if ( ! n ) return null;
			return basins.some( b => dot( n, b ) > Math.cos( spotDeg * Math.PI / 180 ) ) ? 'basin' : 'ground';

		}
	};

} )();

STILLS.stop3 = {
	center: norm( add( STOP3.planet.dir, [ 0, 0.25, 0 ] ) ), halfFovDeg: 44,
	bodies: [ { dir: STOP3.planet.dir, angDeg: STOP3.angDeg, toStar: STOP3.star, albedo: [ 0.49, 0.45, 0.4 ], spots: STOP3.basins, spotDeg: STOP3.spotDeg } ],
	marks: { basin3: STOP3.basinDirs[ 0 ] }
};

// Stop 4: the Trojan asteroid, 60° ahead of the gas giant on its orbit. From the ship the dark asteroid fills the
// window; the star and the gas giant (a bright point, as far away as the star) stand 60° apart.
// Outside, on the surface, directions are in the walk's own frame: y up, the lit path running along -z.
const azEl = ( az, el ) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [ Math.sin( a ) * Math.cos( e ), Math.sin( e ), - Math.cos( a ) * Math.cos( e ) ]; };
// a direction at elevation `el`, `deg` degrees from `from`, on the side of increasing azimuth
function apart( from, deg, el, side = 1 ) {

	const e1 = Math.asin( from[ 1 ] ), e2 = el * Math.PI / 180, a1 = Math.atan2( from[ 0 ], - from[ 2 ] );
	const cd = ( Math.cos( deg * Math.PI / 180 ) - Math.sin( e1 ) * Math.sin( e2 ) ) / ( Math.cos( e1 ) * Math.cos( e2 ) );
	return azEl( ( a1 + side * Math.acos( cd ) ) * 180 / Math.PI, el );

}

export const STOP4 = ( () => {

	const star = turn( WORLD_DIR, 38, 10 );
	const giant = apart( star, 60, 4 );
	const asteroid = { dir: turn( WORLD_DIR, 0, - 10 ), dist: 120, radius: 34 };
	const outStar = azEl( - 40, 18 ), outGiant = apart( outStar, 60, 36 );
	return {
		star, giant, asteroid, triangleDeg: 60,
		out: { star: outStar, giant: outGiant },
		// the sighting tool marks a bright body when the reticle is within 2.5° of it
		mark( d ) { if ( angleDeg( d, outStar ) < 2.5 ) return 'star'; if ( angleDeg( d, outGiant ) < 2.5 ) return 'giant'; return null; }
	};

} )();

STILLS.stop4sky = { // Flat: the sky above the asteroid, for the sighting tool
	center: norm( add( STOP4.out.star, STOP4.out.giant ) ), halfFovDeg: 50, frame: 'visor',
	star: STOP4.out.star, points: [ { dir: STOP4.out.giant, color: '#f3d6a8', r: 3.5 } ],
	bodies: [], marks: { star: STOP4.out.star, giant: STOP4.out.giant }
};

// Stop 5: nothing marks the dark companion but the background stars smeared into arcs around it.
export const STOP5 = ( () => {

	const hole = turn( WORLD_DIR, - 16, 7 );
	const ringDeg = 1.8; // the arcs' angular radius in the window
	return {
		hole, ringDeg, star: turn( WORLD_DIR, 120, 30 ),
		hit( d ) { return angleDeg( d, hole ) < 3.2 ? 'arcs' : null; }
	};

} )();

STILLS.stop5 = {
	center: turn( WORLD_DIR, 0, 2 ), halfFovDeg: 34,
	bodies: [], arcs: { dir: STOP5.hole, ringDeg: STOP5.ringDeg },
	marks: { arcs: STOP5.hole }
};

// Flat mode's window stills for the beats with nothing to aim at (handoff section 5: "Still pictures")
STILLS.departure = {
	center: WORLD_DIR, halfFovDeg: 40,
	bodies: [
		{ dir: WORLD_DIR, angDeg: Math.asin( 46 / 260 ) * 180 / Math.PI, toStar: turn( WORLD_DIR, 80, 20 ), albedo: [ 0.16, 0.34, 0.6 ], albedo2: [ 0.3, 0.48, 0.25 ], bands: 9 },
		{ dir: turn( WORLD_DIR, - 14, 6 ), angDeg: Math.asin( 12 / 330 ) * 180 / Math.PI, toStar: turn( WORLD_DIR, 80, 20 ), albedo: [ 0.56, 0.56, 0.54 ] }
	],
	marks: {}
};
STILLS.stop4 = {
	center: norm( add( STOP4.asteroid.dir, [ 0, 0.18, 0 ] ) ), halfFovDeg: 48,
	star: STOP4.star, points: [ { dir: STOP4.giant, color: '#f3d6a8', r: 3 } ],
	bodies: [ { dir: STOP4.asteroid.dir, angDeg: Math.asin( STOP4.asteroid.radius / STOP4.asteroid.dist ) * 180 / Math.PI, toStar: STOP4.star, albedo: [ 0.22, 0.2, 0.19 ] } ],
	marks: {}
};
STILLS.return = {
	center: WORLD_DIR, halfFovDeg: 40,
	bodies: [ { dir: WORLD_DIR, angDeg: Math.asin( 30 / 300 ) * 180 / Math.PI, toStar: turn( WORLD_DIR, 75, 20 ), albedo: [ 0.16, 0.34, 0.6 ], albedo2: [ 0.3, 0.48, 0.25 ], bands: 9 } ],
	marks: {}
};
