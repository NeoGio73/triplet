// Space outside the windows (build step 1: graybox). A starfield and, for each beat, its world as plain spheres
// (handoff section 5: "build with graybox rooms and plain spheres first"). The baked Blender planets replace the
// spheres in the art pass.
//
// The whole sky is a group that follows the camera, so it sits at infinity and the ship moves through it without
// parallax. The planets light themselves from one uniform direction toward the star, so no ship light reaches them.
//
// Loading is staged (handoff section 5): prepare( key ) builds a beat's world, and the game calls it for the next
// beat while the student works on the current one. Plain spheres build in a moment; baked art will take longer.

import * as THREE from 'three/webgpu';
import {
	Fn, uniform, vec3, vec4, float, mix, normalWorld, positionLocal, uv, length, smoothstep, saturate, max, dot, sin,
	instancedBufferAttribute, mx_noise_float
} from 'three/tsl';

const STAR_R = 900;   // stars sit on this sphere around the camera (the camera's far plane is beyond it)
const N_STARS = 6000;

// Where the worlds appear: off the port side, a little ahead, so the lab's observation window frames them.
export const WORLD_DIR = new THREE.Vector3( - 0.94, 0.05, - 0.34 ).normalize();

function rng( seed ) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul( a ^ a >>> 15, 1 | a ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; }; }

// a direction turned from `dir` by `deg` degrees about the vertical, then raised by `up` degrees
function turn( dir, deg, up = 0 ) {

	const v = dir.clone().applyAxisAngle( new THREE.Vector3( 0, 1, 0 ), THREE.MathUtils.degToRad( deg ) );
	const side = new THREE.Vector3().crossVectors( v, new THREE.Vector3( 0, 1, 0 ) ).normalize();
	return v.applyAxisAngle( side, THREE.MathUtils.degToRad( up ) ).normalize();

}

export function createSky( scene ) {

	const group = new THREE.Group();
	group.name = 'sky';
	scene.add( group );

	// ---------------------------------------------------------------- stars

	const r = rng( 2211 );
	const pos = new Float32Array( N_STARS * 3 ), col = new Float32Array( N_STARS * 3 ), size = new Float32Array( N_STARS );
	const tint = [ [ 0.75, 0.82, 1.0 ], [ 0.9, 0.93, 1.0 ], [ 1.0, 1.0, 1.0 ], [ 1.0, 0.94, 0.82 ], [ 1.0, 0.82, 0.62 ] ];
	for ( let i = 0; i < N_STARS; i ++ ) {

		const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt( 1 - z * z );
		pos.set( [ Math.cos( a ) * s * STAR_R, z * STAR_R, Math.sin( a ) * s * STAR_R ], i * 3 );
		const b = Math.pow( r(), 6 ) * 3 + 0.25; // a few bright stars, many faint ones
		const c = tint[ Math.floor( r() * tint.length ) ];
		col.set( [ c[ 0 ] * b, c[ 1 ] * b, c[ 2 ] * b ], i * 3 );
		size[ i ] = 1.4 + Math.min( 2.6, b * 0.9 );

	}

	const starMat = new THREE.PointsNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false } );
	starMat.positionNode = instancedBufferAttribute( new THREE.InstancedBufferAttribute( pos, 3 ) );
	starMat.sizeNode = instancedBufferAttribute( new THREE.InstancedBufferAttribute( size, 1 ) );
	const starCol = instancedBufferAttribute( new THREE.InstancedBufferAttribute( col, 3 ) );
	starMat.colorNode = Fn( () => {

		const d = length( uv().sub( 0.5 ) ).mul( 2 );
		return vec4( starCol.mul( smoothstep( 1, 0.15, d ) ), 1 );

	} )();
	const stars = new THREE.Sprite( starMat );
	stars.count = N_STARS;
	stars.frustumCulled = false;
	stars.renderOrder = - 10;
	group.add( stars );

	// ---------------------------------------------------------------- planets

	const toStar = uniform( new THREE.Vector3( - 0.6, 0.5, - 0.6 ).normalize() );

	// a self-lit sphere: albedo × (Lambert from the star + a little ambient), with an optional pattern
	function planetMat( { color, color2 = null, bands = 0, noise = 0, ambient = 0.02 } ) {

		const m = new THREE.MeshBasicNodeMaterial();
		const c1 = new THREE.Color( color ), c2 = new THREE.Color( color2 ?? color );
		m.colorNode = Fn( () => {

			let k = float( 0 );
			if ( bands ) k = sin( positionLocal.y.mul( bands ) ).mul( 0.5 ).add( 0.5 );
			if ( noise ) k = saturate( mx_noise_float( positionLocal.mul( noise ) ).mul( 1.6 ).add( 0.5 ) );
			const albedo = mix( vec3( c1.r, c1.g, c1.b ), vec3( c2.r, c2.g, c2.b ), k );
			const lambert = max( dot( normalWorld, toStar ), 0 );
			return vec4( albedo.mul( lambert.add( ambient ) ), 1 );

		} )();
		return m;

	}

	function starMesh( radius, color, glow = 8 ) {

		const m = new THREE.MeshBasicNodeMaterial();
		const c = new THREE.Color( color );
		m.colorNode = vec4( vec3( c.r, c.g, c.b ).mul( glow ), 1 );
		return new THREE.Mesh( new THREE.SphereGeometry( radius, 24, 16 ), m );

	}

	const sphere = ( radius, mat, segs = 64 ) => new THREE.Mesh( new THREE.SphereGeometry( radius, segs, segs / 2 ), mat );
	const at = ( mesh, dir, dist ) => { mesh.position.copy( dir ).multiplyScalar( dist ); return mesh; };

	// what the window shows at each beat; `star` is the direction toward the star from the ship
	const RECIPES = {
		departure: () => {

			const g = new THREE.Group();
			g.add( at( sphere( 46, planetMat( { color: 0x1d4f8f, color2: 0x4f7a3a, noise: 0.06 } ) ), WORLD_DIR, 260 ) );
			g.add( at( sphere( 12, planetMat( { color: 0x8a8a86 } ) ), turn( WORLD_DIR, - 14, 6 ), 330 ) );
			return { group: g, star: turn( WORLD_DIR, 80, 20 ), what: 'Earth and the Moon' };

		},
		stop1: () => {

			const g = new THREE.Group();
			const star = turn( WORLD_DIR, - 9, 3 );
			g.add( at( starMesh( 7, 0xfff0d0 ), star, 820 ) );
			g.add( at( sphere( 34, planetMat( { color: 0x8c8172, color2: 0xd8d2c4, noise: 0.05 } ) ), WORLD_DIR, 300 ) );
			return { group: g, star, what: 'the target star and the rocky planet, a crescent' };

		},
		stop2: () => {

			const g = new THREE.Group();
			g.add( at( sphere( 95, planetMat( { color: 0xc9a77c, color2: 0x8f6b4a, bands: 0.18 } ) ), WORLD_DIR, 420 ) );
			g.add( at( sphere( 4, planetMat( { color: 0xe6edf0 } ) ), turn( WORLD_DIR, 6, - 3 ), 300 ) );
			return { group: g, star: turn( WORLD_DIR, 80, 20 ), what: 'the gas giant and a small moon' };

		},
		stop3: () => {

			const g = new THREE.Group();
			g.add( at( sphere( 150, planetMat( { color: 0x7d7366, color2: 0xe3ddcf, noise: 0.03 } ) ), WORLD_DIR, 230 ) );
			return { group: g, star: turn( WORLD_DIR, 85, 25 ), what: 'the cold planet below, with its pale basins' };

		},
		stop4: () => {

			const g = new THREE.Group();
			const star = turn( WORLD_DIR, 35, 10 ), giant = turn( WORLD_DIR, - 25, 8 ); // 60° apart, as seen from L4
			g.add( at( starMesh( 4, 0xfff0d0 ), star, 820 ) );
			g.add( at( starMesh( 1.6, 0xf3d6a8, 3 ), giant, 820 ) );
			g.add( at( sphere( 22, planetMat( { color: 0x2b2826, color2: 0x47423d, noise: 0.25 } ), 32 ), WORLD_DIR, 120 ) );
			return { group: g, star, what: 'the dark asteroid, with the star and the gas giant 60° apart' };

		},
		stop5: () => ( { group: new THREE.Group(), star: turn( WORLD_DIR, 120, 30 ), what: 'only stars: nothing marks the dark companion' } ),
		return: () => {

			const g = new THREE.Group();
			g.add( at( sphere( 30, planetMat( { color: 0x1d4f8f, color2: 0x4f7a3a, noise: 0.06 } ) ), WORLD_DIR, 300 ) );
			return { group: g, star: turn( WORLD_DIR, 75, 20 ), what: 'Earth, growing' };

		}
	};

	const built = {};
	let current = null;

	function prepare( key ) {

		if ( ! built[ key ] && RECIPES[ key ] ) { built[ key ] = RECIPES[ key ](); built[ key ].group.visible = false; group.add( built[ key ].group ); }
		return built[ key ];

	}

	function show( key ) {

		const w = prepare( key );
		for ( const k in built ) built[ k ].group.visible = k === key;
		current = key;
		if ( w ) toStar.value.copy( w.star );
		return w;

	}

	return {
		group, stars, prepare, show,
		get current() { return current; },
		get toStar() { return toStar.value; },
		setStarDensity( f ) { stars.count = Math.max( 1, Math.round( N_STARS * f ) ); },
		follow( camera ) { group.position.copy( camera.position ); }
	};

}
