// The art pass (build step 9): the ship modelled in Blender (art/blender/build_ship.py, dressed by the author, exported
// by art/blender/export.py to public/models/ship.glb) replaces the graybox walls, floors, ceilings, window frames,
// console bodies and furniture. Everything the student uses still comes from src/ship.js: where they can walk, what
// blocks them, the consoles' screens, the clocks, signs, board, cards, lever and reticle. So the art never changes how
// the game plays, and if the model fails to load the graybox simply stays.
//
// The contract with the .glb (art/README.md has it in full):
//   any mesh             belongs to the room its name starts with (lab_...), or else to the room its centre is in;
//                        anything outside every room (the hull, say) is added too, with no baked AO
//   BLOCK_<name>         an invisible box the student cannot walk through (new furniture does not collide by itself)
//   first UV set         the room's lightmap, for its baked ambient occlusion (models/ao/<room>.webp), which the
//                        Medium and Low tiers multiply in; High and Ultra compute their own on screen
// Graybox meshes tagged userData.art ('shell', 'console', 'prop') are hidden once the model is in.
//
// ?graybox in the URL skips the art, to compare or to test.

import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = import.meta.env.BASE_URL + 'models/';

/** Three variants of a material, as src/ship.js makes for its own: full, med (with the baked AO) and low (Lambert,
 *  with the baked AO). Glowing materials stay as they are on every tier. */
function variants( S, src, room, ao ) {

	const key = `art:${ room }:${ ao ? ao.channel : '-' }:${ src.name || src.uuid }`;
	if ( S.mats[ key ] ) return key;
	const glows = src.emissive && ( src.emissive.r + src.emissive.g + src.emissive.b ) > 0.01 && ( src.emissiveIntensity ?? 1 ) > 0;
	const full = src;
	full.shadowSide = THREE.DoubleSide;
	let med = full, low = full;
	if ( ! glows ) {

		med = src.clone();
		if ( ao ) { med.aoMap = ao; med.aoMapIntensity = 0.85; }
		low = new THREE.MeshLambertMaterial( { map: src.map || null, normalMap: src.normalMap || null, vertexColors: !! src.vertexColors, transparent: src.transparent, opacity: src.opacity, depthWrite: src.depthWrite, color: src.color.clone().multiplyScalar( 1 - 0.45 * ( src.metalness || 0 ) ) } );
		if ( ao ) { low.aoMap = ao; low.aoMapIntensity = 0.9; }

	}

	S.mats[ key ] = { full, med, low, tile: [ 1, 1 ] };
	return key;

}

async function loadAO( room ) {

	try {

		const tex = await new THREE.TextureLoader().loadAsync( `${ BASE }ao/${ room }.webp` );
		tex.channel = 0; // the lightmap is the .glb's first UV set
		tex.colorSpace = THREE.NoColorSpace;
		tex.flipY = false;
		return tex;

	} catch ( e ) {

		return null;

	}

}

/**
 * Load the Blender ship over the graybox. Resolves to the rooms that were replaced (an empty list if there is no model
 * or it failed: the graybox stays, and the game plays the same).
 */
export async function loadShipArt( S, scene, { variant = 'full', params = new URLSearchParams(), onProgress = null } = {} ) {

	if ( params.has( 'graybox' ) ) return [];
	let gltf;
	try {

		gltf = await new GLTFLoader().loadAsync( `${ BASE }ship.glb`, e => { if ( onProgress && e.total ) onProgress( e.loaded / e.total ); } );

	} catch ( e ) {

		console.info( 'No Blender ship (models/ship.glb); the graybox stays.', e?.message || '' );
		return [];

	}

	// every mesh belongs to a room: by its name (<room>_...) or by where its centre is, the same rule as
	// art/blender/export.py, so each one gets the AO baked for that room. BLOCK_ boxes become walls the student bumps into.
	gltf.scene.updateMatrixWorld( true );
	const named = o => { for ( let n = o; n; n = n.parent ) if ( n.name && n !== gltf.scene ) { const k = n.name; if ( /^BLOCK_/.test( k ) || Object.keys( S.rooms ).some( r => k.startsWith( r + '_' ) ) ) return k; } return ''; };
	const bb = new THREE.Box3(), mid = new THREE.Vector3();
	const inside = ( r, p, m = 0.3 ) => p.x > r.x0 - m && p.x < r.x1 + m && p.z > r.zN - m && p.z < r.zS + m;
	const byRoom = {};
	gltf.scene.traverse( m => {

		if ( ! m.isMesh ) return;
		const name = named( m );
		bb.setFromObject( m );
		if ( name.startsWith( 'BLOCK_' ) ) {

			S.blockers.push( { x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z } );
			m.visible = false;
			return;

		}

		bb.getCenter( mid );
		const room = Object.keys( S.rooms ).find( r => name.startsWith( r + '_' ) ) || Object.keys( S.rooms ).find( r => inside( S.rooms[ r ], mid ) ) || 'outside';
		( byRoom[ room ] ??= [] ).push( m );

	} );

	const rooms = [];
	for ( const [ room, meshes ] of Object.entries( byRoom ) ) {

		const ao0 = room === 'outside' ? null : await loadAO( room );
		let ao1 = null;
		for ( const m of meshes ) {

			// the lightmap is the first UV set, or the second on meshes with image textures of their own
			let ao = ao0;
			if ( ao0 && m.geometry.attributes.uv1 ) { ao1 ??= Object.assign( ao0.clone(), { channel: 1 } ); ao = ao1; }
			m.userData.matKey = variants( S, m.material, room, ao );
			m.material = S.mats[ m.userData.matKey ][ variant ];
			const glow = S.mats[ m.userData.matKey ].med === S.mats[ m.userData.matKey ].full;
			m.castShadow = ! glow; m.receiveShadow = ! glow;
			S.statics.push( m );

		}

		if ( room !== 'outside' ) rooms.push( room );

	}

	if ( ! rooms.length ) { console.warn( 'models/ship.glb has no <room>_static objects; the graybox stays.' ); return []; }
	scene.add( gltf.scene );
	// the graybox pieces the art replaces, in the rooms it replaces (each room builds its own walls, so 0.3 m of margin
	// takes in the walls round it and nothing of the next room)
	scene.updateMatrixWorld( true );
	const box = new THREE.Box3(), c = new THREE.Vector3();
	const inRoom = ( r, p ) => p.x > r.x0 - 0.3 && p.x < r.x1 + 0.3 && p.z > r.zN - 0.3 && p.z < r.zS + 0.3;
	for ( const m of S.statics ) {

		if ( ! m.userData.art ) continue;
		box.setFromObject( m ).getCenter( c );
		if ( rooms.some( r => inRoom( S.rooms[ r ], c ) ) ) { m.visible = false; m.userData.artHidden = true; }

	}
	S.art = { rooms, root: gltf.scene };
	return rooms;

}

/**
 * The asteroid for the walk at Stop 4 (art/blender/build_asteroid.py, public/models/asteroid.glb): the ground, the
 * rocks, the ship overhead and the tether's anchor, in place of the graybox ones in src/surface.js (userData.art).
 * The ground follows the game's own groundHeight() wherever the student can stand, so walking is unchanged. Resolves
 * to true when it is in; false (and the graybox stays) without it.
 */
export async function loadSurfaceArt( S, SF, { variant = 'full', params = new URLSearchParams() } = {} ) {

	if ( params.has( 'graybox' ) ) return false;
	let gltf;
	try {

		gltf = await new GLTFLoader().loadAsync( `${ BASE }asteroid.glb` );

	} catch ( e ) {

		console.info( 'No Blender asteroid (models/asteroid.glb); the graybox stays.', e?.message || '' );
		return false;

	}

	gltf.scene.traverse( m => {

		if ( ! m.isMesh ) return;
		m.userData.matKey = variants( S, m.material, 'asteroid', null );
		m.material = S.mats[ m.userData.matKey ][ variant ];
		const glow = S.mats[ m.userData.matKey ].med === S.mats[ m.userData.matKey ].full;
		const ground = /ground/.test( m.name ) || /ground/.test( m.parent?.name || '' );
		m.castShadow = ! glow && ! ground; m.receiveShadow = ! glow;
		S.statics.push( m );

	} );
	SF.group.add( gltf.scene );
	SF.group.traverse( m => { if ( m.userData.art ) m.visible = false; } );
	SF.art = gltf.scene;
	return true;

}

/**
 * The small things the student handles (art/blender/build_props.py, public/models/props.glb): the collector cartridge,
 * the powder cup, the grain canister, the tube rack, the twin vial and the scoop. Each is a node named so, standing on
 * its base at the origin. src/ship.js puts copies on the drop mark, the sample shelf and in place of the graybox vial;
 * src/surface.js uses the scoop for the drop test. Without the file, the graybox ones stay.
 */
export async function loadPropsArt( S, SF, { variant = 'full', params = new URLSearchParams() } = {} ) {

	if ( params.has( 'graybox' ) ) return false;
	let gltf;
	try {

		gltf = await new GLTFLoader().loadAsync( `${ BASE }props.glb` );

	} catch ( e ) {

		console.info( 'No Blender props (models/props.glb); the graybox ones stay.', e?.message || '' );
		return false;

	}

	const models = {};
	for ( const node of gltf.scene.children ) {

		node.traverse( m => {

			if ( ! m.isMesh ) return;
			m.userData.matKey = variants( S, m.material, 'props', null );
			m.material = S.mats[ m.userData.matKey ][ variant ];
			m.castShadow = ! m.material.transparent; m.receiveShadow = true;

		} );
		node.position.set( 0, 0, 0 );
		models[ node.name ] = node;

	}

	S.useProps( models, S.statics );
	if ( models.scoop ) { const sc = models.scoop.clone(); sc.traverse( m => { if ( m.isMesh ) S.statics.push( m ); } ); SF.useScoop( sc ); }
	return Object.keys( models );

}
