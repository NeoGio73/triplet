// Space outside the windows (graybox). A starfield and, for each beat, its world as plain spheres (handoff section 5:
// "build with graybox rooms and plain spheres first"). The baked Blender planets replace the spheres in the art pass.
//
// The whole sky is a group that follows the camera, so it sits at infinity and the ship moves through it without
// parallax. The planets light themselves from one uniform direction toward the star, so no ship light reaches them.
//
// The starfield takes its speed from the throttle (handoff section 8, Departure): each star is moved toward the bow
// by the aberration formula and its colour is shifted by the Doppler factor, both on the GPU. A star's colour is its
// blackbody colour at its temperature times the Doppler factor. Brightness is left alone (uBrighten = 0) until the
// physics reader decides whether the bow should brighten too (handoff section 16).
//
// Loading is staged: prepare( key ) builds a beat's world, and the game calls it for the next beat while the student
// works on the current one. Plain spheres build in a moment; baked art will take longer.

import * as THREE from 'three/webgpu';
import {
	Fn, uniform, vec2, vec3, vec4, float, mix, normalWorld, positionLocal, uv, length, smoothstep, saturate, max, dot, sin,
	sqrt, log, clamp, texture, instancedBufferAttribute, mx_noise_float, positionWorld, cameraPosition, normalize, pow
} from 'three/tsl';
import { makeStars, blackbodyRGB, BB_LOG_MIN, BB_LOG_MAX, WORLD_DIR as WD, STOP1, STOP2, STOP3, STOP4, STOP5, turn as turnArr } from './skygeo.js';

const STAR_R = 900; // stars sit on this sphere around the camera (the camera's far plane is beyond it)

const V = a => new THREE.Vector3( a[ 0 ], a[ 1 ], a[ 2 ] );
export const WORLD_DIR = V( WD );
const turn = ( dir, deg, up = 0 ) => V( turnArr( dir.toArray(), deg, up ) );

export function createSky( scene ) {

	const group = new THREE.Group();
	group.name = 'sky';
	scene.add( group );

	// ---------------------------------------------------------------- stars, aberrated and Doppler-shifted on the GPU

	const S = makeStars();
	const uBeta = uniform( 0 ), uBrighten = uniform( 0 );
	const bbData = new Uint8Array( 256 * 4 );
	for ( let i = 0; i < 256; i ++ ) {

		const rgb = blackbodyRGB( Math.exp( BB_LOG_MIN + ( BB_LOG_MAX - BB_LOG_MIN ) * i / 255 ) );
		bbData.set( [ rgb[ 0 ] * 255, rgb[ 1 ] * 255, rgb[ 2 ] * 255, 255 ], i * 4 );

	}

	const bbTex = new THREE.DataTexture( bbData, 256, 1 );
	bbTex.colorSpace = THREE.SRGBColorSpace; bbTex.magFilter = bbTex.minFilter = THREE.LinearFilter; bbTex.needsUpdate = true;

	const dirA = instancedBufferAttribute( new THREE.InstancedBufferAttribute( S.dir, 3 ) );
	const tempA = instancedBufferAttribute( new THREE.InstancedBufferAttribute( S.temp, 1 ) );
	const magA = instancedBufferAttribute( new THREE.InstancedBufferAttribute( S.mag, 1 ) );
	const size = new Float32Array( S.n );
	for ( let i = 0; i < S.n; i ++ ) size[ i ] = 1.4 + Math.min( 2.6, S.mag[ i ] * 0.9 );
	const sizeA = instancedBufferAttribute( new THREE.InstancedBufferAttribute( size, 1 ) );

	// cos θ' = (cos θ + β) / (1 + β cos θ); the new direction keeps the star's bearing around the bow
	const bow = vec3( 0, 0, - 1 );
	const cosT = dot( dirA, bow );
	const cosP = cosT.add( uBeta ).div( uBeta.mul( cosT ).add( 1 ) );
	const perp = dirA.sub( bow.mul( cosT ) );
	const sinP = sqrt( max( float( 1 ).sub( cosP.mul( cosP ) ), 0 ) );
	const seen = bow.mul( cosP ).add( perp.div( max( length( perp ), 1e-5 ) ).mul( sinP ) );
	// frequency × 1 / (γ (1 − β cos θ'))
	const gamma = float( 1 ).div( sqrt( float( 1 ).sub( uBeta.mul( uBeta ) ) ) );
	const doppler = float( 1 ).div( gamma.mul( float( 1 ).sub( uBeta.mul( cosP ) ) ) );

	const starMat = new THREE.PointsNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false } );
	starMat.positionNode = seen.mul( STAR_R );
	starMat.sizeNode = sizeA;
	starMat.colorNode = Fn( () => {

		const u = clamp( log( tempA.mul( doppler ) ).sub( BB_LOG_MIN ).div( BB_LOG_MAX - BB_LOG_MIN ), 0, 1 );
		const rgb = texture( bbTex, vec2( u, 0.5 ) ).rgb;
		const bright = magA.mul( mix( float( 1 ), clamp( doppler, 0.15, 3 ), uBrighten ) );
		const d = length( uv().sub( 0.5 ) ).mul( 2 );
		return vec4( rgb.mul( bright ).mul( smoothstep( 1, 0.15, d ) ), 1 );

	} )();
	const stars = new THREE.Sprite( starMat );
	stars.count = S.n;
	stars.frustumCulled = false;
	stars.renderOrder = - 10;
	group.add( stars );

	// ---------------------------------------------------------------- planets

	const toStar = uniform( new THREE.Vector3( - 0.6, 0.5, - 0.6 ).normalize() );
	const plumeLevel = uniform( 1 );

	// the baked worlds (art/blender/build_planets.py): each texture is wrapped round its sphere once it has loaded;
	// until then, or if it cannot load, the sphere keeps the plain colours below
	const PLANETS = import.meta.env.BASE_URL + 'textures/planets/';
	const texLoader = new THREE.TextureLoader();
	const planetTextures = {};
	function planetTexture( name ) {

		if ( planetTextures[ name ] ) return planetTextures[ name ];
		const ready = uniform( 0 );
		const tex = texLoader.load( `${ PLANETS }${ name }.webp`, () => { ready.value = 1; }, undefined, () => { ready.value = 0; } );
		tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
		return ( planetTextures[ name ] = { tex, ready } );

	}

	// a self-lit sphere: albedo × (Lambert from the star + a little ambient), with an optional pattern and pale spots.
	// map: one of the baked worlds. atmo: [r, g, b, strength], a rim of air lit on the day side (Earth's blue edge)
	function planetMat( { color, color2 = null, bands = 0, noise = 0, ambient = 0.02, spots = [], spotDeg = 9, spotColor = 0xeae6dc, map = null, atmo = null } ) {

		const m = new THREE.MeshBasicNodeMaterial();
		const c1 = new THREE.Color( color ), c2 = new THREE.Color( color2 ?? color ), cs = new THREE.Color( spotColor );
		const spotCos = Math.cos( spotDeg * Math.PI / 180 );
		const baked = map ? planetTexture( map ) : null;
		m.colorNode = Fn( () => {

			let k = float( 0 );
			if ( bands ) k = sin( positionLocal.y.mul( bands ) ).mul( 0.5 ).add( 0.5 );
			if ( noise ) k = saturate( mx_noise_float( positionLocal.mul( noise ) ).mul( 1.6 ).add( 0.5 ) );
			let albedo = mix( vec3( c1.r, c1.g, c1.b ), vec3( c2.r, c2.g, c2.b ), k );
			if ( baked ) albedo = mix( albedo, texture( baked.tex, uv() ).rgb, baked.ready );
			for ( const n of spots ) {

				const s = smoothstep( spotCos - 0.004, spotCos + 0.004, dot( normalWorld, vec3( n[ 0 ], n[ 1 ], n[ 2 ] ) ) );
				albedo = mix( albedo, vec3( cs.r, cs.g, cs.b ), s );

			}

			const lambert = max( dot( normalWorld, toStar ), 0 );
			let col = albedo.mul( lambert.add( ambient ) );
			if ( atmo ) {

				const toEye = normalize( cameraPosition.sub( positionWorld ) );
				const rim = pow( float( 1 ).sub( saturate( dot( normalWorld, toEye ) ) ), 3 );
				const day = saturate( dot( normalWorld, toStar ).add( 0.25 ) );
				col = col.add( vec3( atmo[ 0 ], atmo[ 1 ], atmo[ 2 ] ).mul( rim.mul( day ).mul( atmo[ 3 ] ) ) );

			}

			return vec4( col, 1 );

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
			const earth = new THREE.Group(); // shrinks as the lever goes up
			earth.add( at( sphere( 46, planetMat( { color: 0x1d4f8f, color2: 0x4f7a3a, noise: 0.06, map: 'earth', atmo: [ 0.3, 0.55, 1.0, 1.4 ] } ) ), WORLD_DIR, 260 ) );
			earth.add( at( sphere( 12, planetMat( { color: 0x8a8a86, map: 'moon' } ) ), turn( WORLD_DIR, - 14, 6 ), 330 ) );
			g.add( earth );
			return { group: g, star: turn( WORLD_DIR, 80, 20 ), earth };

		},
		stop1: () => {

			const g = new THREE.Group();
			g.add( at( starMesh( STOP1.star.radius, 0xfff0d0 ), V( STOP1.star.dir ), STOP1.star.dist ) );
			const planet = at( sphere( STOP1.planet.radius, planetMat( { color: 0x8c8172, color2: 0x6f665b, noise: 0.05, spots: STOP1.basins.map( b => b.normal ), spotDeg: STOP1.spotDeg, map: 'rocky', atmo: [ 0.6, 0.5, 0.4, 0.35 ] } ) ), V( STOP1.planet.dir ), STOP1.planet.dist );
			g.add( planet );
			return { group: g, star: V( STOP1.star.dir ), planet };

		},
		stop2: () => {

			const g = new THREE.Group();
			g.add( at( sphere( STOP2.giant.radius, planetMat( { color: 0xc9a77c, color2: 0x8f6b4a, bands: STOP2.giant.bands, map: 'giant', atmo: [ 0.9, 0.8, 0.6, 0.45 ] } ) ), V( STOP2.giant.dir ), STOP2.giant.dist ) );
			const moon = at( sphere( STOP2.moon.radius, planetMat( { color: 0xe6edf0, ambient: 0.08, map: 'icymoon' } ), 32 ), V( STOP2.moon.dir ), STOP2.moon.dist );
			g.add( moon );
			// the plume: a pale fan of ice above the moon, as bright as the pass is strong (src/beats/stop2.js)
			const pm = new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } );
			pm.colorNode = Fn( () => {

				const p = uv().sub( vec2( 0.5, 0 ) );
				const fan = smoothstep( 0.5, 0.1, p.x.abs().div( p.y.mul( 0.8 ).add( 0.08 ) ) ).mul( smoothstep( 1, 0.2, p.y ) ).mul( smoothstep( 0, 0.06, p.y ) );
				return vec4( vec3( 0.85, 0.92, 1.0 ).mul( fan ).mul( plumeLevel ), 1 );

			} )();
			const plume = new THREE.Sprite( pm );
			plume.center.set( 0.5, 0 );
			plume.position.copy( moon.position ).add( new THREE.Vector3( 0, STOP2.moon.radius * 0.6, 0 ) );
			plume.scale.set( STOP2.moon.radius * 7, STOP2.moon.radius * 9, 1 );
			g.add( plume );
			return { group: g, star: V( STOP2.star ) };

		},
		stop3: () => {

			const g = new THREE.Group();
			g.add( at( sphere( STOP3.planet.radius, planetMat( { color: 0x7d7366, color2: 0x6a6157, noise: 0.03, spots: STOP3.basins, spotDeg: STOP3.spotDeg, map: 'rocky', atmo: [ 0.6, 0.5, 0.4, 0.35 ] } ), 96 ), V( STOP3.planet.dir ), STOP3.planet.dist ) );
			return { group: g, star: V( STOP3.star ) };

		},
		stop4: () => {

			const g = new THREE.Group();
			g.add( at( starMesh( 4, 0xfff0d0 ), V( STOP4.star ), 820 ) );
			g.add( at( starMesh( 1.6, 0xf3d6a8, 3 ), V( STOP4.giant ), 820 ) ); // a bright point, as far as the star
			g.add( at( sphere( STOP4.asteroid.radius, planetMat( { color: 0x2b2826, color2: 0x47423d, noise: 0.25, map: 'asteroid' } ), 48 ), V( STOP4.asteroid.dir ), STOP4.asteroid.dist ) );
			return { group: g, star: V( STOP4.star ) };

		},
		// outside, on the asteroid: a small, sharp star and the gas giant as a point, in the walk's frame (y up)
		stop4out: () => {

			const g = new THREE.Group();
			g.add( at( starMesh( 2.6, 0xfff4e0, 14 ), V( STOP4.out.star ), 820 ) );
			g.add( at( starMesh( 1.4, 0xf3d6a8, 4 ), V( STOP4.out.giant ), 820 ) );
			return { group: g, star: V( STOP4.out.star ) };

		},
		// the dark companion: no disc and no glow, only the background stars smeared into arcs around it
		stop5: () => {

			const g = new THREE.Group();
			const am = new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } );
			am.colorNode = Fn( () => {

				const p = uv().sub( 0.5 ).mul( 2 );
				const r = length( p );
				const ang = p.y.atan( p.x );
				// two broken rings of smeared starlight, brighter in a few arcs
				const ring1 = smoothstep( 0.05, 0.0, r.sub( 0.62 ).abs() ).mul( sin( ang.mul( 3 ).add( 0.7 ) ).mul( 0.5 ).add( 0.5 ).pow( 3 ) );
				const ring2 = smoothstep( 0.035, 0.0, r.sub( 0.4 ).abs() ).mul( sin( ang.mul( 2 ).add( 2.4 ) ).mul( 0.5 ).add( 0.5 ).pow( 4 ) ).mul( 0.7 );
				return vec4( vec3( 0.85, 0.9, 1.0 ).mul( ring1.add( ring2 ) ).mul( 1.6 ), 1 );

			} )();
			const arcs = new THREE.Sprite( am );
			const d = 800, size = 2 * d * Math.tan( STOP5.ringDeg / 0.62 * Math.PI / 180 );
			at( arcs, V( STOP5.hole ), d ).scale.set( size, size, 1 );
			g.add( arcs );
			return { group: g, star: V( STOP5.star ) };

		},
		return: () => {

			const g = new THREE.Group();
			g.add( at( sphere( 30, planetMat( { color: 0x1d4f8f, color2: 0x4f7a3a, noise: 0.06, map: 'earth', atmo: [ 0.3, 0.55, 1.0, 1.4 ] } ) ), WORLD_DIR, 300 ) );
			return { group: g, star: turn( WORLD_DIR, 75, 20 ) };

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
		if ( w?.planet ) w.planet.scale.setScalar( 1 );
		approach = approachGoal = pulse = 0;
		return w;

	}

	// ---------------------------------------------------------------- markers: the outline of an aim target after 20 s

	const ringMat = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, depthTest: false } );
	const ringLevel = uniform( 2 );
	ringMat.colorNode = vec4( vec3( 1.0, 0.83, 0.54 ).mul( ringLevel ), 1 );
	const ring = new THREE.Mesh( new THREE.RingGeometry( 0.9, 1.0, 64 ), ringMat );
	// an impact flash where a shot lands (Stop 3): bright on a basin, faint on bare ground
	const flashMat = new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } );
	const flashLevel = uniform( 0 );
	flashMat.colorNode = Fn( () => { const d = length( uv().sub( 0.5 ) ).mul( 2 ); return vec4( vec3( 1.0, 0.86, 0.62 ).mul( smoothstep( 1, 0, d ).pow( 2 ) ).mul( flashLevel ), 1 ); } )();
	const flash = new THREE.Sprite( flashMat );
	flash.visible = false; flash.renderOrder = 25;
	group.add( flash );
	let flashT = 0, flashPeak = 0;
	ring.visible = false; ring.renderOrder = 30;
	group.add( ring );

	// ---------------------------------------------------------------- motion: the insertion burn and a lopsided orbit

	let approach = 0, approachGoal = 0, pulse = 0, beta = 0;

	return {
		group, stars, prepare, show,
		get current() { return current; },
		get toStar() { return toStar.value; },
		setStarDensity( f ) { stars.count = Math.max( 1, Math.round( S.n * f ) ); },
		/** the ship's speed as a fraction of c: the sky aberrates and shifts colour, and Earth shrinks behind */
		setSpeed( b ) { beta = b; uBeta.value = b; const e = built.departure?.earth; if ( e ) e.scale.setScalar( 1 - 0.85 * Math.min( 1, b / 0.9 ) ); },
		get speed() { return beta; },
		set brighten( v ) { uBrighten.value = v; },
		/** outline a target: a ring around a direction (degrees across), or null to hide it */
		mark( dirArr, deg = 3 ) {

			ring.visible = !! dirArr;
			if ( ! dirArr ) return;
			const d = 600;
			ring.position.set( dirArr[ 0 ] * d, dirArr[ 1 ] * d, dirArr[ 2 ] * d );
			ring.scale.setScalar( d * Math.tan( deg * Math.PI / 180 ) );
			ring.lookAt( 0, 0, 0 );

		},
		/** the orbit insertion: the planet comes closer (1); with a lopsided orbit it swells and shrinks (pulse 1) */
		burn( goal ) { approachGoal = goal; },
		setPulse( v ) { pulse = v; },
		setPlume( v ) { plumeLevel.value = v; },
		/** an impact flash `dist` along dir, bright or faint */
		flash( dirArr, dist, strength ) { flash.position.set( dirArr[ 0 ] * dist, dirArr[ 1 ] * dist, dirArr[ 2 ] * dist ); flash.scale.setScalar( dist * 0.08 ); flash.visible = true; flashT = 0; flashPeak = strength; this.lastFlash = { strength }; },
		lastFlash: null,
		get plume() { return plumeLevel.value; },
		update( dt, t, camera ) {

			group.position.copy( camera.position );
			if ( ring.visible ) { ringLevel.value = 1.5 + Math.sin( t * 5 ) * 0.8; ring.quaternion.copy( camera.quaternion ); }
			if ( flash.visible ) { flashT += dt; flashLevel.value = flashPeak * 12 * Math.exp( - flashT * 2.2 ); if ( flashT > 3 ) flash.visible = false; }
			const w = built[ current ];
			if ( w?.planet ) {

				approach += ( approachGoal - approach ) * Math.min( 1, dt * 0.8 );
				const s = 1 + 0.9 * approach + pulse * 0.35 * Math.sin( t * 2.2 );
				w.planet.scale.setScalar( s );

			}

		}
	};

}
