// The asteroid's surface for the walk at Stop 4 (handoff section 8): the only time the student stands outside.
// A dark, cratered plain under a black sky, the ship parked overhead on its tether, and a lit path with five posts:
// the drop test, three marked spots to scoop grains, and the sighting post. Graybox, like the ship: the Blender
// surface replaces the plain in the art pass.
//
// The surface sits far from the ship (beyond the camera's far plane), in its own frame with y up and the path running
// along -z, so the sky directions of src/skygeo.js STOP4.out apply to it unchanged.

import * as THREE from 'three/webgpu';
import { Fn, vec3, vec4, mix, positionWorld, mx_noise_float, saturate, uniform } from 'three/tsl';
import { STOP4 } from './skygeo.js';

export const SURFACE_ORIGIN = new THREE.Vector3( 6000, 0, 0 );
const EYE = 1.65;

// the stations along the path, in the surface's frame (x, z)
export const STATIONS = [
	{ id: 'drop', x: 0.5, z: - 9 },
	{ id: 'spot1', x: - 4, z: - 18 },
	{ id: 'spot2', x: 3.5, z: - 26 },
	{ id: 'spot3', x: - 2.5, z: - 34 },
	{ id: 'sight', x: 0.5, z: - 43 }
];
const HATCH = { id: 'hatch', x: 0, z: 0 };
const PATH = [ HATCH, ...STATIONS ];

const CRATERS = [ [ 14, - 12, 7, 1.4 ], [ - 15, - 28, 9, 1.8 ], [ 16, - 40, 6, 1.1 ], [ - 10, 6, 5, 0.9 ], [ 7, - 58, 10, 2 ], [ - 26, - 5, 12, 2.2 ], [ 30, - 22, 8, 1.5 ] ];

/** Ground height at (x, z) in the surface's frame: gentle swells, and bowl-shaped craters with a raised rim. */
export function groundHeight( x, z ) {

	let h = 0.35 * Math.sin( x * 0.11 + 1.3 ) * Math.cos( z * 0.09 ) + 0.18 * Math.sin( x * 0.31 - z * 0.23 ) + 0.08 * Math.sin( x * 0.9 + z * 0.7 );
	for ( const [ cx, cz, r, d ] of CRATERS ) {

		const q = Math.hypot( x - cx, z - cz ) / r;
		if ( q < 1 ) h -= d * ( 1 - q * q );
		else if ( q < 1.5 ) h += d * 0.25 * Math.sin( ( q - 1 ) / 0.5 * Math.PI );

	}

	return h;

}

const segDist = ( px, pz, a, b ) => {

	const dx = b.x - a.x, dz = b.z - a.z, t = Math.max( 0, Math.min( 1, ( ( px - a.x ) * dx + ( pz - a.z ) * dz ) / ( dx * dx + dz * dz ) ) );
	return Math.hypot( px - a.x - t * dx, pz - a.z - t * dz );

};

/** Can the student stand here? Within a few metres of the lit path. */
export function onPath( x, z ) {

	for ( let i = 0; i < PATH.length - 1; i ++ ) if ( segDist( x, z, PATH[ i ], PATH[ i + 1 ] ) < 3.2 ) return true;
	return Math.hypot( x - HATCH.x, z - HATCH.z ) < 4;

}

export function buildSurface( scene ) {

	const group = new THREE.Group();
	group.name = 'surface';
	group.position.copy( SURFACE_ORIGIN );
	group.visible = false;
	scene.add( group );

	// ---------------------------------------------------------------- the ground
	const geo = new THREE.PlaneGeometry( 220, 220, 180, 180 );
	geo.rotateX( - Math.PI / 2 );
	const p = geo.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) p.setY( i, groundHeight( p.getX( i ), p.getZ( i ) ) );
	geo.computeVertexNormals();
	const groundMat = new THREE.MeshStandardNodeMaterial( { roughness: 1, metalness: 0 } );
	groundMat.colorNode = Fn( () => {

		const n = saturate( mx_noise_float( positionWorld.mul( 0.35 ) ).mul( 0.9 ).add( 0.5 ) );
		const fine = saturate( mx_noise_float( positionWorld.mul( 3.1 ) ).mul( 0.6 ).add( 0.5 ) );
		return vec4( mix( vec3( 0.075, 0.07, 0.066 ), vec3( 0.16, 0.15, 0.14 ), n.mul( 0.7 ).add( fine.mul( 0.3 ) ) ), 1 );

	} )();
	const ground = new THREE.Mesh( geo, groundMat );
	ground.receiveShadow = true;
	group.add( ground );

	// boulders, scattered off the path
	const rockGeo = new THREE.IcosahedronGeometry( 1, 1 );
	const rockMat = new THREE.MeshStandardNodeMaterial( { color: 0x2c2926, roughness: 1, flatShading: true } );
	let a = 7;
	const rnd = () => { a = a * 16807 % 2147483647; return a / 2147483647; };
	for ( let i = 0; i < 70; i ++ ) {

		const x = ( rnd() - 0.5 ) * 120, z = 10 - rnd() * 90;
		if ( onPath( x, z ) ) continue;
		const r = new THREE.Mesh( rockGeo, rockMat );
		const s = 0.3 + rnd() * rnd() * 2.2;
		r.scale.set( s * ( 0.8 + rnd() * 0.5 ), s * ( 0.5 + rnd() * 0.4 ), s * ( 0.8 + rnd() * 0.5 ) );
		r.rotation.set( rnd() * 3, rnd() * 3, rnd() * 3 );
		r.position.set( x, groundHeight( x, z ) + s * 0.2, z );
		r.castShadow = true;
		group.add( r );

	}

	// ---------------------------------------------------------------- the ship overhead, on its tether, and the hatch
	const hull = new THREE.Mesh( new THREE.CapsuleGeometry( 4, 18, 6, 16 ), new THREE.MeshStandardNodeMaterial( { color: 0x8c949b, roughness: 0.5, metalness: 0.6 } ) );
	hull.rotation.x = Math.PI / 2;
	hull.position.set( 0, 34, 6 );
	group.add( hull );
	const tether = new THREE.Mesh( new THREE.CylinderGeometry( 0.04, 0.04, 31, 6 ), new THREE.MeshBasicNodeMaterial( { color: 0xc9cdd1 } ) );
	tether.position.set( 0, 17 + groundHeight( 0, 0 ) / 2, 0.6 );
	group.add( tether );
	const hatch = new THREE.Mesh( new THREE.CylinderGeometry( 1.1, 1.3, 0.5, 20 ), new THREE.MeshStandardNodeMaterial( { color: 0x5a6168, roughness: 0.6, metalness: 0.4 } ) );
	hatch.position.set( 0, groundHeight( 0, 0 ) + 0.25, 0.6 );
	group.add( hatch );

	// ---------------------------------------------------------------- the lit path and its posts
	const lampMat = new THREE.MeshBasicNodeMaterial();
	lampMat.colorNode = vec4( vec3( 1.0, 0.82, 0.5 ).mul( 2.2 ), 1 );
	const lampGeo = new THREE.SphereGeometry( 0.07, 8, 6 );
	for ( let i = 0; i < PATH.length - 1; i ++ ) {

		const A = PATH[ i ], B = PATH[ i + 1 ], len = Math.hypot( B.x - A.x, B.z - A.z ), n = Math.floor( len / 2.2 );
		const nx = - ( B.z - A.z ) / len, nz = ( B.x - A.x ) / len;
		for ( let k = 1; k < n; k ++ ) for ( const side of [ - 1, 1 ] ) {

			const x = A.x + ( B.x - A.x ) * k / n + nx * side * 1.4, z = A.z + ( B.z - A.z ) * k / n + nz * side * 1.4;
			const l = new THREE.Mesh( lampGeo, lampMat );
			l.position.set( x, groundHeight( x, z ) + 0.08, z );
			group.add( l );

		}

	}

	// each station: a post with a lamp on top, and a ring on the ground. state: 'next' pulses, 'done' is green
	const posts = {};
	for ( const s of [ HATCH, ...STATIONS ] ) {

		const y0 = groundHeight( s.x, s.z );
		const post = new THREE.Mesh( new THREE.CylinderGeometry( 0.05, 0.05, 1.1, 8 ), new THREE.MeshStandardNodeMaterial( { color: 0x9aa3aa, roughness: 0.5 } ) );
		post.position.set( s.x + 0.9, y0 + 0.55, s.z );
		const level = uniform( 0.4 ), col = uniform( new THREE.Color( 1.0, 0.82, 0.5 ) );
		const m = new THREE.MeshBasicNodeMaterial();
		m.colorNode = vec4( col.mul( level ), 1 );
		const lamp = new THREE.Mesh( new THREE.SphereGeometry( 0.12, 12, 8 ), m );
		lamp.position.set( s.x + 0.9, y0 + 1.15, s.z );
		const ring = new THREE.Mesh( new THREE.RingGeometry( 0.7, 0.85, 40 ), m );
		ring.rotation.x = - Math.PI / 2;
		ring.position.set( s.x, y0 + 0.04, s.z );
		group.add( post, lamp, ring );
		posts[ s.id ] = { level, col, state: 'later' };

	}

	function setStation( id, state ) {

		const st = posts[ id ];
		if ( ! st ) return;
		st.state = state;
		st.col.value.set( state === 'done' ? 0x6fdc8c : 0xffd18a );

	}

	// the scoop, for the drop test: it hangs at 1.5 m and falls at 0.0140 m/s²
	const scoop = new THREE.Mesh( new THREE.BoxGeometry( 0.22, 0.06, 0.32 ), new THREE.MeshStandardNodeMaterial( { color: 0xd8dde2, roughness: 0.4, metalness: 0.5 } ) );
	scoop.visible = false;
	group.add( scoop );
	const drop = STATIONS[ 0 ], dropY = groundHeight( drop.x, drop.z );
	let fall = null; // { t0, seconds, height }

	// ---------------------------------------------------------------- light: the star, small and sharp; almost no fill
	const sun = new THREE.DirectionalLight( 0xfff4e6, 2.2 );
	sun.position.set( ...STOP4.out.star.map( v => v * 80 ) );
	sun.target.position.set( 0, 0, - 20 );
	sun.castShadow = true;
	sun.shadow.mapSize.set( 1024, 1024 );
	Object.assign( sun.shadow.camera, { left: - 40, right: 40, top: 40, bottom: - 40, near: 1, far: 220 } );
	group.add( sun, sun.target );

	// the posts the student uses, in world coordinates, for the view's use prompt
	const interact = [ HATCH, ...STATIONS ].map( s => ( {
		id: s.id, walk: true, kind: 'post',
		label: s.id === 'hatch' ? 'Airlock hatch' : s.id === 'drop' ? 'Drop test' : s.id === 'sight' ? 'Sighting post' : `Marked spot ${ s.id.slice( 4 ) }`,
		pos: new THREE.Vector3( s.x, groundHeight( s.x, s.z ) + 0.9, s.z ).add( SURFACE_ORIGIN )
	} ) );

	return {
		group, interact, sun,
		spawn: { pos: new THREE.Vector3( 0, groundHeight( 0, - 2 ) + EYE, - 2 ).add( SURFACE_ORIGIN ), yaw: 0 },
		stationPos( id ) { const s = [ HATCH, ...STATIONS ].find( k => k.id === id ); return new THREE.Vector3( s.x, groundHeight( s.x, s.z + 1.6 ) + EYE, s.z + 1.6 ).add( SURFACE_ORIGIN ); },
		setStation,
		/** world position -> can the student stand there, and at what eye height */
		walkable( x, z ) { return onPath( x - SURFACE_ORIGIN.x, z - SURFACE_ORIGIN.z ); },
		eye( x, z ) { return groundHeight( x - SURFACE_ORIGIN.x, z - SURFACE_ORIGIN.z ) + EYE + SURFACE_ORIGIN.y; },
		dropScoop( seconds, height ) { fall = { t0: performance.now(), seconds, height }; scoop.visible = true; },
		hideScoop() { fall = null; scoop.visible = false; },
		update( t, motion ) {

			for ( const st of Object.values( posts ) ) st.level.value = st.state === 'next' ? ( motion ? 2.4 : 1.4 + 1.1 * ( 0.5 + 0.5 * Math.sin( t * 4 ) ) ) : st.state === 'done' ? 1.2 : 0.35;
			if ( fall ) {

				const k = Math.min( 1, ( performance.now() - fall.t0 ) / ( fall.seconds * 1000 ) );
				scoop.position.set( drop.x - 0.5, dropY + 0.03 + fall.height * ( 1 - k * k ), drop.z - 0.6 );
				scoop.rotation.y = 0.4;

			}

		}
	};

}

