// Graybox ship (build step 1): one walkable deck in plain boxes, built with Daughter's level helpers (src/level.js).
// The art pass (step 9) replaces these rooms with baked Blender models. The bow points along -z:
//
//   bridge (forward window)  ->  lab (observation window to port)  ->  probe bay  ->  airlock (starboard)
//
// Every room has the two clocks on a wall. Carries are short: the probe bay to the lab bench is about 7 m, under 5 s.

import * as THREE from 'three/webgpu';
import { Fn, texture, texture3D, vec3, float, mix, uniform, time, screenCoordinate, saturate } from 'three/tsl';
import { bayer16 } from 'three/addons/tsl/math/Bayer.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { consoleById } from './consoles.js';

export const LAYER_VOL = 10;
// the evidence board on the lab's east wall, and the size of a card on it
const BOARD = { x: 4.41, y: 1.55, z: - 6.5, w: 2.8, h: 1.3 };
const CARD_M = [ 0.46, 0.62 ], CARD_PX = [ 460, 620 ];
const WALL_T = 0.2;
// how far in front of a wall the things hung on it sit (signs, clocks, the gauge, the airlock control): clear of the
// Blender ship's rack panels and posts, with a plate or bezel behind each one in the model
const MOUNT = 0.07;
// the modules, for the placards: each has a number and a colour (the colours are in game/tools/build-signs.mjs)
const MODULE = {
	bridge: { code: '01', name: 'BRIDGE', sub: 'FLIGHT DECK', icon: 'helm' },
	lab: { code: '02', name: 'LAB', sub: 'ANALYTICAL LABORATORY', icon: 'flask' },
	bay: { code: '03', name: 'PROBE BAY', sub: 'LAUNCH & RECOVERY', icon: 'probe' },
	airlock: { code: '04', name: 'AIRLOCK', sub: 'EVA ACCESS', icon: 'hatch' }
};
// what each console's placard says under its name, its pictogram and its equipment code (the words come from what
// src/consoles.js says each one is for)
const PLACARD = {
	throttle: { icon: 'lever' },
	nav: { icon: 'compass', sub: 'TRIP LEGS · ORBITS · LAGRANGE', code: 'BRG-01' },
	comms: { icon: 'antenna', sub: 'MESSAGES FROM EARTH', code: 'BRG-02' },
	reserve: { icon: 'gauge', sub: 'SHIP’S RESERVE', code: 'BRG-03' },
	vis: { icon: 'prism', sub: 'ATOMIC LINES', code: 'LAB-01' },
	ir: { icon: 'irtrace', sub: '4000 – 600 cm⁻¹', code: 'LAB-02' },
	gcms: { icon: 'peaks', sub: 'GAS CHROMATOGRAPH · MASS SPECTROMETER', code: 'LAB-03' },
	nmr: { icon: 'triplet', sub: '¹H NUCLEAR MAGNETIC RESONANCE', code: 'LAB-04' },
	polarimeter: { icon: 'polar', sub: 'OPTICAL ROTATION', code: 'LAB-05' },
	gun: { icon: 'target', sub: 'IMPACTOR GUN · STOP 3', code: 'LAB-06' },
	beacon: { icon: 'strobe', sub: 'STROBE AND SPECTRUM · STOP 5', code: 'LAB-07' },
	board: { icon: 'board', sub: 'ONE CARD PER STOP', code: 'LAB-08' },
	shelf: { icon: 'vials', sub: 'RETURNED SAMPLES', code: 'LAB-09' },
	probes: { icon: 'probe', sub: 'RETURNED CONTAINERS', code: 'BAY-01' },
	airlock: { icon: 'keypad' }
};
const FACE = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': - Math.PI / 2 };
const NORMAL = { '+z': new THREE.Vector3( 0, 0, 1 ), '-z': new THREE.Vector3( 0, 0, - 1 ), '+x': new THREE.Vector3( 1, 0, 0 ), '-x': new THREE.Vector3( - 1, 0, 0 ) };

export function buildShip( scene ) {

	const S = {
		statics: [], mats: {}, walkable: [], blockers: [], interact: [], spawns: {}, rooms: {}, lights: {}, roomLights: [], windows: {},
		// the layout as plain data, for the Blender scripts in ../art (game/tools/dump-layout.mjs writes it out)
		layout: { rooms: [], windows: [], terminals: [], wallThings: [], clocks: [], signs: [], lights: [], props: [], spawns: {} }
	};
	// Graybox pieces the Blender ship replaces (src/art.js hides them when it loads): 'shell' for rooms, window frames
	// and light panels, 'console' for console bodies, 'prop' for furniture. Screens, clocks, signs, the board, the
	// cards, the lever and the reticle have no tag: the game keeps drawing them over the art.
	let artTag = null, artProp = null;
	const v3 = v => [ + v.x.toFixed( 4 ), + v.y.toFixed( 4 ), + v.z.toFixed( 4 ) ];
	/** Build a piece of furniture the art will model, recording its boxes under `name`. */
	function prop( name, build ) {

		artProp = { name, boxes: [] }; artTag = 'prop';
		build();
		S.layout.props.push( artProp );
		artProp = null; artTag = null;

	}
	const { mats, statics } = S;

	// ---------------------------------------------------------------- materials (three variants per surface, swapped by tier)

	function pbr( key, { map = null, tile = [ 1, 1 ], color = 0xffffff, roughness = 1, metalness = 0 } ) {

		const base = { roughness, metalness, color: new THREE.Color( color ) };
		if ( map ) base.map = map;
		const full = new THREE.MeshStandardNodeMaterial( base );
		const med = new THREE.MeshStandardNodeMaterial( base );
		const low = new THREE.MeshLambertNodeMaterial( { map, color: base.color } );
		for ( const m of [ full, med, low ] ) m.shadowSide = THREE.DoubleSide;
		mats[ key ] = { full, med, low, tile };

	}

	function emissive( key, color, intensity ) {

		const m = new THREE.MeshBasicNodeMaterial();
		const c = new THREE.Color( color );
		const k = uniform( intensity );
		m.colorNode = vec3( c.r, c.g, c.b ).mul( k );
		mats[ key ] = { full: m, med: m, low: m, tile: [ 1, 1 ], level: k };

	}

	// a lit screen showing a canvas: the same on every tier
	function display( key, tex, intensity = 1 ) {

		const m = new THREE.MeshBasicNodeMaterial();
		const k = uniform( intensity );
		m.colorNode = texture( tex ).rgb.mul( k );
		mats[ key ] = { full: m, med: m, low: m, tile: [ 1, 1 ], level: k };

	}

	pbr( 'wall', { map: panelTexture(), tile: [ 2.4, 2.4 ], roughness: 0.6, metalness: 0.1 } );
	pbr( 'floor', { map: deckTexture(), tile: [ 2, 2 ], roughness: 0.55, metalness: 0.3 } );
	pbr( 'ceil', { color: 0xb9bec2, roughness: 0.8 } );
	pbr( 'metal', { color: 0x4a4f54, roughness: 0.45, metalness: 0.6 } );
	pbr( 'dark', { color: 0x24272a, roughness: 0.6, metalness: 0.3 } );
	pbr( 'bench', { color: 0x9da3a8, roughness: 0.5 } );
	pbr( 'cork', { color: 0x6b5a45, roughness: 0.95 } );
	pbr( 'glassVial', { color: 0xbfd6e6, roughness: 0.15, metalness: 0.0 } );
	pbr( 'hazard', { map: stripeTexture(), tile: [ 1, 1 ], roughness: 0.7 } );
	emissive( 'lightPanel', 0xeef3ff, 5 );
	emissive( 'screenIdle', 0x7fb0d8, 0.45 );
	emissive( 'screenDone', 0x9fe0b0, 0.5 );
	emissive( 'reticle', 0x9fe0ff, 1.2 );
	emissive( 'knob', 0xc0392b, 0.9 );
	emissive( 'outline', 0xffd38a, 2.5 );

	// ---------------------------------------------------------------- mesh helpers (from Daughter)

	function addMesh( geo, key, { cast = true, receive = true, parent = scene } = {} ) {

		const mesh = new THREE.Mesh( geo, mats[ key ].full );
		mesh.castShadow = cast; mesh.receiveShadow = receive;
		mesh.userData.matKey = key;
		if ( artTag ) mesh.userData.art = artTag;
		parent.add( mesh ); statics.push( mesh );
		return mesh;

	}

	// box from min/max with world-space UVs on every face, so textures tile at a constant scale
	function box( min, max, key, { block = false, cast = true } = {} ) {

		const sx = max[ 0 ] - min[ 0 ], sy = max[ 1 ] - min[ 1 ], sz = max[ 2 ] - min[ 2 ];
		const geo = new THREE.BoxGeometry( sx, sy, sz );
		const tile = mats[ key ].tile;
		const pos = geo.attributes.position, nor = geo.attributes.normal, uvA = geo.attributes.uv;
		const cx = ( min[ 0 ] + max[ 0 ] ) / 2, cy = ( min[ 1 ] + max[ 1 ] ) / 2, cz = ( min[ 2 ] + max[ 2 ] ) / 2;
		for ( let i = 0; i < pos.count; i ++ ) {

			const x = pos.getX( i ) + cx, y = pos.getY( i ) + cy, z = pos.getZ( i ) + cz;
			const ax = Math.abs( nor.getX( i ) ), ay = Math.abs( nor.getY( i ) );
			let a, b;
			if ( ax > 0.5 ) { a = z; b = y; } else if ( ay > 0.5 ) { a = x; b = z; } else { a = x; b = y; }
			uvA.setXY( i, a / tile[ 0 ], b / tile[ 1 ] );

		}

		geo.translate( cx, cy, cz );
		if ( artProp ) artProp.boxes.push( { min, max, key } );
		const mesh = addMesh( geo, key, { cast } );
		if ( block ) S.blockers.push( { x0: min[ 0 ], x1: max[ 0 ], z0: min[ 2 ], z1: max[ 2 ] } );
		return mesh;

	}

	// flat plane facing +x/-x/+z/-z
	function plane( w, h, key, pos, face ) {

		const mesh = addMesh( new THREE.PlaneGeometry( w, h ), key, { cast: false } );
		mesh.position.copy( pos );
		mesh.rotation.y = FACE[ face ];
		return mesh;

	}

	// A sign is a placard: game/tools/build-signs.mjs renders each one ahead of time from what is recorded here, to
	// public/textures/signs/, and the game swaps that image in when it loads. Until then, or if it is missing, a plain
	// canvas stands in.
	//   kind    'door' (over a doorway, naming the module it leads to), 'console', 'label' or 'hazard'
	//   sub     the line under the name;  icon  its pictogram;  module  the module whose colour it wears
	//   code    the equipment code (on a hazard placard, its small print)
	//   back    how far behind the sign its mounting surface is (the Blender ship puts a plate there)
	//   stem    the plate stands on a post, as the labels over the consoles do
	const signCache = {};
	function sign( text, pos, face, { w = 1.6, h = 0.4, sub = '', kind = 'label', icon = '', code = '', module = '', back = MOUNT, stem = false } = {} ) {

		const spec = { text, sub, kind, icon, code, module, w, h };
		const key = 'sign:' + JSON.stringify( spec );
		if ( ! signCache[ key ] ) {

			const tex = signTexture( text, sub, w, h, kind );
			pbr( key, { map: tex, roughness: kind === 'floor' ? 0.7 : 0.55, metalness: kind === 'floor' ? 0 : 0.15 } );
			// the mission patch is round and the floor markings are paint: both show the floor or wall through their image
			if ( kind === 'patch' || kind === 'floor' ) for ( const v of [ 'full', 'med', 'low' ] ) {

				const m = mats[ key ][ v ];
				if ( kind === 'patch' ) m.alphaTest = 0.5;
				else Object.assign( m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } );

			}
			// the placard is a different size from the stand-in, so it comes in as a new texture
			placard( spec, img => {

				const t = new THREE.Texture( img );
				t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
				for ( const v of [ 'full', 'med', 'low' ] ) { mats[ key ][ v ].map = t; mats[ key ][ v ].needsUpdate = true; }   // keeps alphaTest and transparency
				tex.dispose();

			} );
			signCache[ key ] = true;

		}

		S.layout.signs.push( { ...spec, pos: v3( pos ), face, back, stem } );
		const tag = artTag; artTag = null; // a sign is the game's, even on a piece of furniture
		let m;
		if ( face.startsWith( 'up' ) ) {

			// painted on the floor: face 'up+z' and so on, the way a reader facing +z sees it the right way up
			m = addMesh( new THREE.PlaneGeometry( w, h ), key, { cast: false } );
			m.position.copy( pos );
			m.rotation.set( - Math.PI / 2, 0, { '-z': 0, '+x': - Math.PI / 2, '-x': Math.PI / 2, '+z': Math.PI }[ face.slice( 2 ) ], 'YXZ' );

		} else m = plane( w, h, key, pos, face );
		artTag = tag;
		return m;

	}

	// the placard over a doorway, naming the module it leads to, on the doorframe's head
	function door( to, pos, face ) {

		const M = MODULE[ to ];
		return sign( M.name, pos, face, { w: 0.9, h: 0.2, kind: 'door', module: M.code, sub: M.sub, icon: M.icon, back: 0.13 } );

	}

	// painted on the floor near a doorway: an arrow, the module's number and name, read by someone walking toward it
	function floorMark( to, pos, facing ) {

		const M = MODULE[ to ];
		return sign( M.name, pos.clone().setY( 0.004 ), 'up' + facing, { w: 1.3, h: 0.46, kind: 'floor', module: M.code, icon: 'arrow' } );

	}

	// ---------------------------------------------------------------- rooms
	// room( name, x0, x1, zN, zS, h, openings ): zN < zS. openings: [{ side: 'n'|'s'|'e'|'w', at, w, y0 = 0, y1 = 2.2 }]
	// A doorway runs from the floor (y0 = 0); a window has a sill (y0 > 0). Walls are boxes with gaps at the openings.

	function room( name, x0, x1, zN, zS, h, openings = [] ) {

		S.layout.rooms.push( { name, x0, x1, zN, zS, h, openings: openings.map( o => ( { side: o.side, at: o.at, w: o.w, y0: o.y0 ?? 0, y1: o.y1 ?? 2.2 } ) ) } );
		artTag = 'shell';
		box( [ x0, - 0.2, zN ], [ x1, 0, zS ], 'floor', { cast: false } );
		box( [ x0, h, zN ], [ x1, h + 0.2, zS ], 'ceil', { cast: false } );
		const t = WALL_T;
		const sides = {
			n: { fixed: zN, a0: x0, a1: x1, axis: 'z', out: - 1 },
			s: { fixed: zS, a0: x0, a1: x1, axis: 'z', out: 1 },
			w: { fixed: x0, a0: zN, a1: zS, axis: 'x', out: - 1 },
			e: { fixed: x1, a0: zN, a1: zS, axis: 'x', out: 1 }
		};
		for ( const s in sides ) {

			const Sd = sides[ s ];
			const gaps = openings.filter( o => o.side === s ).map( o => [ o.at - o.w / 2, o.at + o.w / 2, o.y0 ?? 0, o.y1 ?? 2.2 ] ).sort( ( p, q ) => p[ 0 ] - q[ 0 ] );
			let a = Sd.a0;
			const seg = ( a0, a1, y0, y1 ) => {

				if ( a1 - a0 < 1e-3 || y1 - y0 < 1e-3 ) return;
				const f0 = Sd.out > 0 ? Sd.fixed : Sd.fixed - t, f1 = Sd.out > 0 ? Sd.fixed + t : Sd.fixed;
				if ( Sd.axis === 'z' ) box( [ a0, y0, f0 ], [ a1, y1, f1 ], 'wall' );
				else box( [ f0, y0, a0 ], [ f1, y1, a1 ], 'wall' );

			};

			for ( const [ g0, g1, gy0, gy1 ] of gaps ) { seg( a, g0, 0, h ); seg( g0, g1, 0, gy0 ); seg( g0, g1, gy1, h ); a = g1; }
			seg( a, Sd.a1, 0, h );

		}

		artTag = null;
		S.walkable.push( { x0, x1, z0: zN, z1: zS, name } );
		S.rooms[ name ] = { x0, x1, zN, zS, h };

	}

	// walkable strip through a doorway in a north/south wall ('ns') or an east/west wall ('ew')
	function passage( side, at, wall, w ) {

		if ( side === 'ns' ) S.walkable.push( { x0: at - w / 2, x1: at + w / 2, z0: wall - 0.7, z1: wall + 0.7 } );
		else S.walkable.push( { x0: wall - 0.7, x1: wall + 0.7, z0: at - w / 2, z1: at + w / 2 } );

	}

	// a window: the opening is made by room(); this adds the frame, the sill and its record
	function windowFrame( name, center, w, y0, y1, face ) {

		const n = NORMAL[ face ]; // points into the room
		const along = new THREE.Vector3( - n.z, 0, n.x ); // along the wall
		const c = center.clone();
		const pts = ( a, b, ya, yb, d0, d1 ) => {

			const p0 = c.clone().addScaledVector( along, a ).addScaledVector( n, d0 ), p1 = c.clone().addScaledVector( along, b ).addScaledVector( n, d1 );
			return [ [ Math.min( p0.x, p1.x ), ya, Math.min( p0.z, p1.z ) ], [ Math.max( p0.x, p1.x ), yb, Math.max( p0.z, p1.z ) ] ];

		};

		S.layout.windows.push( { name, center: v3( c ), w, y0, y1, face } );
		artTag = 'shell';
		const fr = 0.07;
		for ( const [ a, b, ya, yb ] of [ [ - w / 2 - fr, w / 2 + fr, y0 - fr, y0 ], [ - w / 2 - fr, w / 2 + fr, y1, y1 + fr ], [ - w / 2 - fr, - w / 2, y0, y1 ], [ w / 2, w / 2 + fr, y0, y1 ] ] ) {

			const [ mn, mx ] = pts( a, b, ya, yb, - 0.05, 0.08 );
			box( mn, mx, 'dark', { cast: false } );

		}

		const [ mn, mx ] = pts( - w / 2, w / 2, y0 - 0.06, y0, 0, 0.28 ); // the sill ledge
		box( mn, mx, 'metal', { cast: false } );
		artTag = null;
		S.windows[ name ] = { center: c.clone().setY( ( y0 + y1 ) / 2 ), inward: n.clone(), w, h: y1 - y0 };

	}

	// console: a body with an angled screen; using it opens a panel (src/game.js). From Daughter's terminal().
	function terminal( id, pos, face ) {

		const def = consoleById( id );
		const g = new THREE.Group();
		const add = ( geo, key, p, rx = 0 ) => { const m = new THREE.Mesh( geo, mats[ key ].full ); m.userData.matKey = key; m.castShadow = true; m.receiveShadow = true; statics.push( m ); m.position.copy( p ); m.rotation.x = rx; g.add( m ); return m; };
		S.layout.terminals.push( { id, pos: v3( pos ), face, screen: { y: 1.2, tilt: - 0.4, w: 0.56, h: 0.36, out: 0.055 } } );
		add( new THREE.BoxGeometry( 0.7, 1.0, 0.45 ), 'metal', new THREE.Vector3( 0, 0.5, 0 ) ).userData.art = 'console';
		add( new THREE.BoxGeometry( 0.66, 0.44, 0.06 ), 'dark', new THREE.Vector3( 0, 1.2, 0.02 ), - 0.4 ).userData.art = 'console';
		const screen = add( new THREE.PlaneGeometry( 0.56, 0.36 ), 'screenIdle', new THREE.Vector3( 0, 1.2, 0.055 ), - 0.4 );
		screen.castShadow = false;
		g.position.copy( pos );
		g.rotation.y = FACE[ face ];
		scene.add( g );
		const half = 0.36;
		S.blockers.push( { x0: pos.x - half, x1: pos.x + half, z0: pos.z - half, z1: pos.z + half } );
		const it = { id, kind: 'terminal', pos: pos.clone().add( new THREE.Vector3( 0, 1.15, 0 ) ), label: def.label, screen, normal: NORMAL[ face ].clone(), done: false };
		it.setDone = v => { it.done = v; screen.userData.matKey = v ? 'screenDone' : 'screenIdle'; screen.material = mats[ screen.userData.matKey ][ S.variant || 'full' ]; };
		S.interact.push( it );
		const fw = NORMAL[ face ];
		sign( def.label.toUpperCase(), pos.clone().add( new THREE.Vector3( 0, 1.72, 0 ) ).addScaledVector( fw, - 0.12 ), face, { w: 1.1, h: 0.24, kind: 'console', module: MODULE[ def.room ].code, ...PLACARD[ id ], back: 0.03, stem: true } );
		return it;

	}

	// something on a wall that can be used: the reserve gauge, the board, the airlock control
	function wallThing( id, key, w, h, pos, face, { label = true, back = MOUNT } = {} ) {

		const def = consoleById( id );
		const mesh = plane( w, h, key, pos, face );
		S.layout.wallThings.push( { id, pos: v3( pos ), w, h, face, back } );
		const it = { id, kind: 'wall', pos: pos.clone(), label: def.label, normal: NORMAL[ face ].clone(), mesh };
		S.interact.push( it );
		if ( label ) sign( def.label.toUpperCase(), pos.clone().add( new THREE.Vector3( 0, h / 2 + 0.2, 0 ) ), face, { w: Math.min( 1.6, w ), h: 0.22, module: MODULE[ def.room ].code, ...PLACARD[ id ], back } );
		return it;

	}

	function point( name, color, intensity, pos, { distance = 0 } = {} ) {

		const l = new THREE.PointLight( color, intensity, distance, 2 );
		l.position.copy( pos );
		l.userData.base = intensity;
		scene.add( l );
		S.lights[ name ] = l;
		S.roomLights.push( l );
		return l;

	}

	// a ceiling light panel and its light
	function ceilingLight( name, x, z, h, intensity = 9, size = [ 1.2, 0.5 ] ) {

		S.layout.lights.push( { name, x, z, h, size, intensity } );
		artTag = 'shell';
		box( [ x - size[ 0 ] / 2, h - 0.03, z - size[ 1 ] / 2 ], [ x + size[ 0 ] / 2, h, z + size[ 1 ] / 2 ], 'lightPanel', { cast: false } );
		artTag = null;
		return point( name, 0xe8efff, intensity, new THREE.Vector3( x, h - 0.25, z ), { distance: 12 } );

	}

	// ---------------------------------------------------------------- the two clocks, on a wall in every room

	S.clockCanvas = document.createElement( 'canvas' );
	S.clockCanvas.width = 1024; S.clockCanvas.height = 400;
	S.clockTex = new THREE.CanvasTexture( S.clockCanvas );
	S.clockTex.colorSpace = THREE.SRGBColorSpace; S.clockTex.anisotropy = 8;
	display( 'clocks', S.clockTex, 1.1 );
	S.clockMeshes = [];
	function wallClock( pos, face ) {

		const m = plane( 1.6, 0.625, 'clocks', pos, face );
		S.layout.clocks.push( { pos: v3( pos ), face, w: 1.6, h: 0.625, back: MOUNT } );
		S.clockMeshes.push( m );
		return m;

	}

	// the reserve gauge and the evidence board are canvases too
	S.gaugeCanvas = document.createElement( 'canvas' ); S.gaugeCanvas.width = 512; S.gaugeCanvas.height = 256;
	S.gaugeTex = new THREE.CanvasTexture( S.gaugeCanvas ); S.gaugeTex.colorSpace = THREE.SRGBColorSpace;
	display( 'gauge', S.gaugeTex, 1.0 );
	S.boardCanvas = document.createElement( 'canvas' ); S.boardCanvas.width = 1280; S.boardCanvas.height = 640;
	S.boardTex = new THREE.CanvasTexture( S.boardCanvas ); S.boardTex.colorSpace = THREE.SRGBColorSpace; S.boardTex.anisotropy = 8;
	pbr( 'board', { map: S.boardTex, roughness: 0.9 } );

	// ================================================================ the layout

	// --- bridge: the forward window, the throttle, navigation, comms, the reserve gauge
	room( 'bridge', - 3, 3, - 17, - 11, 2.8, [ { side: 'n', at: 0, w: 4.4, y0: 0.85, y1: 2.4 }, { side: 's', at: 0, w: 1.6 } ] );
	windowFrame( 'bow', new THREE.Vector3( 0, 0, - 17 ), 4.4, 0.85, 2.4, '+z' );
	passage( 'ns', 0, - 11, 1.6 );
	ceilingLight( 'bridgeLight', 0, - 13.5, 2.8, 12 );
	// the throttle pedestal, just behind the window
	prop( 'throttle_pedestal', () => box( [ - 0.35, 0, - 14.6 ], [ 0.35, 0.95, - 14.0 ], 'metal', { block: true } ) );
	// the lever turns about its foot: pulled back toward the student at rest, pushed toward the bow at 0.90 c
	const leverPivot = new THREE.Group();
	leverPivot.position.set( 0, 0.95, - 14.32 );
	scene.add( leverPivot );
	const leverArm = addMesh( new THREE.BoxGeometry( 0.06, 0.42, 0.06 ), 'dark', { parent: leverPivot } );
	leverArm.position.y = 0.21;
	const leverKnob = addMesh( new THREE.SphereGeometry( 0.05, 16, 12 ), 'knob', { parent: leverPivot } );
	leverKnob.position.y = 0.44;
	S.throttleLever = leverPivot;
	S.setLever = k => { leverPivot.rotation.x = 0.55 - 1.1 * k; }; // k: 0 at rest, 1 at the cruise speed
	S.setLever( 0 );
	S.outlineLever = on => { leverKnob.userData.matKey = on ? 'outline' : 'knob'; leverKnob.material = mats[ leverKnob.userData.matKey ][ S.variant || 'full' ]; };
	S.interact.push( { id: 'throttle', kind: 'terminal', pos: new THREE.Vector3( 0, 1.15, - 14.3 ), label: 'Throttle', normal: NORMAL[ '+z' ].clone() } );
	sign( 'THROTTLE', new THREE.Vector3( 0, 0.7, - 13.982 ), '+z', { w: 0.6, h: 0.16, module: '01', ...PLACARD.throttle, back: 0.018 } );
	terminal( 'nav', new THREE.Vector3( - 2.6, 0, - 14.2 ), '+x' );
	terminal( 'comms', new THREE.Vector3( 2.6, 0, - 14.2 ), '-x' );
	// the mission patch on the west wall, where the crew sees it from the throttle
	sign( 'TRIPLET', new THREE.Vector3( - 3 + MOUNT, 1.72, - 12.45 ), '+x', { w: 0.56, h: 0.56, kind: 'patch', sub: 'A THREE-BODY SOLUTION', code: 'CHM 2211', back: MOUNT } );
	// the bridge's back wall is the lab's wall: its face is WALL_T in from the room's edge
	wallThing( 'reserve', 'gauge', 0.9, 0.45, new THREE.Vector3( 1.75, 1.55, - 11 - WALL_T - MOUNT ), '-z' );
	wallClock( new THREE.Vector3( - 1.75, 2.1, - 11 - WALL_T - MOUNT ), '-z' );
	door( 'lab', new THREE.Vector3( 0, 2.445, - 11 - WALL_T - 0.13 ), '-z' );
	S.spawns.bridge = { pos: new THREE.Vector3( 0, 1.65, - 12.4 ), yaw: 0 };

	// --- lab: the observation window to port, the instruments, the evidence board and the sample shelf
	room( 'lab', - 4.5, 4.5, - 11, - 1, 2.8, [ { side: 'n', at: 0, w: 1.6 }, { side: 's', at: 0, w: 1.6 }, { side: 'w', at: - 6, w: 3.6, y0: 0.9, y1: 2.3 } ] );
	windowFrame( 'lab', new THREE.Vector3( - 4.5, 0, - 6 ), 3.6, 0.9, 2.3, '+x' );
	ceilingLight( 'labLight1', 0, - 8.2, 2.8, 14 );
	ceilingLight( 'labLight2', 0, - 3.6, 2.8, 14 );
	// the aiming reticle sits on the glass line; using the window aims through it
	const ret = new THREE.Mesh( new THREE.RingGeometry( 0.12, 0.135, 48 ), mats.reticle.full );
	ret.userData.matKey = 'reticle'; ret.position.set( - 4.44, 1.6, - 6 ); ret.rotation.y = Math.PI / 2; scene.add( ret ); statics.push( ret );
	S.reticle = ret;
	S.interact.push( { id: 'window', kind: 'window', pos: new THREE.Vector3( - 4.3, 1.5, - 6 ), label: 'Observation window', normal: NORMAL[ '+x' ].clone() } );
	terminal( 'vis', new THREE.Vector3( - 4.05, 0, - 9.3 ), '+x' );
	terminal( 'ir', new THREE.Vector3( - 4.05, 0, - 2.7 ), '+x' );
	terminal( 'gcms', new THREE.Vector3( - 2.4, 0, - 10.55 ), '+z' );
	terminal( 'nmr', new THREE.Vector3( 2.4, 0, - 10.55 ), '+z' );
	terminal( 'polarimeter', new THREE.Vector3( 4.05, 0, - 2.4 ), '-x' );
	terminal( 'gun', new THREE.Vector3( - 2.6, 0, - 1.45 ), '-z' );
	terminal( 'beacon', new THREE.Vector3( 2.6, 0, - 1.45 ), '-z' );
	// the lab bench in the middle, where samples are set down
	prop( 'bench', () => {

		box( [ - 0.9, 0, - 7.0 ], [ 0.9, 0.88, - 5.4 ], 'metal', { block: true } );
		box( [ - 0.95, 0.88, - 7.05 ], [ 0.95, 0.92, - 5.35 ], 'bench' );

	} );
	S.benchTop = new THREE.Vector3( 0, 0.92, - 6.2 );
	// the evidence board, with the mission question across the top
	prop( 'board_frame', () => box( [ 4.42, 0.86, - 7.95 ], [ 4.5, 2.24, - 5.05 ], 'cork', { cast: false } ) );
	const board = wallThing( 'board', 'board', BOARD.w, BOARD.h, new THREE.Vector3( BOARD.x, BOARD.y, BOARD.z ), '-x', { label: false } );
	S.boardMesh = board.mesh;

	// the evidence cards: physical cards with a front and a back, one per stop, pinned in the board's slots
	S.cards = {};
	for ( let i = 0; i < 5; i ++ ) {

		const stop = i + 1, r = boardSlot( i, S.boardCanvas.width, S.boardCanvas.height );
		const g = new THREE.Group();
		const faces = {};
		for ( const side of [ 'front', 'back' ] ) {

			const canvas = document.createElement( 'canvas' ); canvas.width = CARD_PX[ 0 ]; canvas.height = CARD_PX[ 1 ];
			const tex = new THREE.CanvasTexture( canvas ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
			pbr( `card${ stop }${ side }`, { map: tex, roughness: 0.85 } );
			const m = addMesh( new THREE.PlaneGeometry( CARD_M[ 0 ], CARD_M[ 1 ] ), `card${ stop }${ side }`, { cast: false, parent: g } );
			if ( side === 'back' ) m.rotation.y = Math.PI;
			faces[ side ] = { canvas, tex };

		}

		// slot centre on the board, converted from the board canvas (its left edge is at the board's -z end)
		const u = ( r.x + r.w / 2 ) / S.boardCanvas.width, v = ( r.y + 18 ) / S.boardCanvas.height;
		g.position.set( BOARD.x - 0.025, BOARD.y + BOARD.h / 2 - v * BOARD.h - CARD_M[ 1 ] / 2, BOARD.z - BOARD.w / 2 + u * BOARD.w );
		g.rotation.y = FACE[ '-x' ];
		g.visible = false;
		scene.add( g );
		S.cards[ stop ] = { group: g, faces, flip: 0, flipGoal: 0 };

	}

	// the outline that appears around the board when a card has waited 20 s to be pinned (handoff 7.2)
	S.boardOutline = new THREE.Group();
	const ox = BOARD.x - 0.03, oy0 = BOARD.y - BOARD.h / 2 - 0.06, oy1 = BOARD.y + BOARD.h / 2 + 0.06, oz0 = BOARD.z - BOARD.w / 2 - 0.06, oz1 = BOARD.z + BOARD.w / 2 + 0.06, t = 0.035;
	for ( const [ mn, mx ] of [ [ [ ox, oy0, oz0 ], [ ox + 0.01, oy0 + t, oz1 ] ], [ [ ox, oy1 - t, oz0 ], [ ox + 0.01, oy1, oz1 ] ], [ [ ox, oy0, oz0 ], [ ox + 0.01, oy1, oz0 + t ] ], [ [ ox, oy0, oz1 - t ], [ ox + 0.01, oy1, oz1 ] ] ] ) {

		const m = box( mn, mx, 'outline', { cast: false } );
		scene.remove( m ); S.boardOutline.add( m );

	}

	S.boardOutline.visible = false;
	scene.add( S.boardOutline );
	// the sample shelf beside it; the ship's twin vial is on it from the start (handoff section 6)
	prop( 'shelf', () => {

		box( [ 4.05, 0, - 4.75 ], [ 4.5, 0.06, - 3.45 ], 'metal', { block: true } );
		for ( const y of [ 0.85, 1.3, 1.75 ] ) box( [ 4.05, y - 0.03, - 4.75 ], [ 4.5, y, - 3.45 ], 'metal' );
		for ( const z of [ - 4.75, - 3.48 ] ) box( [ 4.05, 0, z ], [ 4.5, 1.8, z + 0.03 ], 'metal' );

	} );
	const vial = addMesh( new THREE.CylinderGeometry( 0.025, 0.025, 0.11, 16 ), 'glassVial' );
	vial.position.set( 4.25, 1.355, - 4.3 );
	const vialCap = addMesh( new THREE.CylinderGeometry( 0.028, 0.028, 0.03, 16 ), 'dark' );
	vialCap.position.set( 4.25, 1.425, - 4.3 );
	S.shelfSlots = [ new THREE.Vector3( 4.25, 0.85, - 4.4 ), new THREE.Vector3( 4.25, 0.85, - 3.8 ), new THREE.Vector3( 4.25, 1.3, - 3.8 ), new THREE.Vector3( 4.25, 1.75, - 4.1 ) ];
	S.interact.push( { id: 'shelf', kind: 'wall', pos: new THREE.Vector3( 4.2, 1.3, - 4.1 ), label: 'Sample shelf', normal: NORMAL[ '-x' ].clone() } );
	sign( 'SAMPLE SHELF', new THREE.Vector3( 4.5 - MOUNT, 2.05, - 4.1 ), '-x', { w: 1.1, h: 0.2, module: '02', ...PLACARD.shelf } );
	// over the board, level with the front of its frame
	sign( 'EVIDENCE BOARD', new THREE.Vector3( 4.38, 2.425, - 6.5 ), '-x', { w: 1.6, h: 0.2, module: '02', ...PLACARD.board, back: 0.12 } );
	wallClock( new THREE.Vector3( 4.5 - MOUNT, 2.1, - 9.5 ), '-x' );
	door( 'bridge', new THREE.Vector3( 0, 2.445, - 11 + WALL_T + 0.13 ), '+z' );
	door( 'bay', new THREE.Vector3( 0, 2.445, - 1 - WALL_T - 0.13 ), '-z' );
	// painted on the floor by each door: the way to the next module
	floorMark( 'bridge', new THREE.Vector3( 0, 0, - 9.85 ), '-z' );
	floorMark( 'bay', new THREE.Vector3( 0, 0, - 2.15 ), '+z' );
	S.spawns.lab = { pos: new THREE.Vector3( - 1.6, 1.65, - 6.0 ), yaw: Math.PI / 2 };

	// --- probe bay: returning probes leave their containers here
	room( 'bay', - 3.5, 3.5, - 1, 6, 3.2, [ { side: 'n', at: 0, w: 1.6 }, { side: 'e', at: 3, w: 1.4 } ] );
	passage( 'ns', 0, - 1, 1.6 );
	ceilingLight( 'bayLight', 0, 2.6, 3.2, 14, [ 1.6, 0.6 ] );
	for ( const [ x, name, key, P ] of [
		[ - 2.0, 'PLUME PROBE', 'cradle_plume', { icon: 'plume', sub: 'STOP 2 · PLUME MOON', code: 'BAY-02' } ],
		[ 0.0, 'DROP PROBE', 'cradle_drop', { icon: 'drop', sub: 'STOP 3 · DRY LAKE BED', code: 'BAY-03' } ],
		[ 2.0, 'BEACON', 'cradle_beacon', { icon: 'strobe', sub: 'STOP 5 · DARK COMPANION', code: 'BAY-04' } ] ] ) {

		prop( key, () => {

			box( [ x - 0.7, 0, 5.2 ], [ x + 0.7, 1.4, 6 ], 'dark', { block: true } );
			box( [ x - 0.6, 1.4, 5.3 ], [ x + 0.6, 1.46, 5.9 ], 'hazard', { cast: false } );

		} );
		sign( name, new THREE.Vector3( x, 2.0, 6 - MOUNT ), '-z', { w: 1.2, h: 0.22, module: '03', ...P } );

	}

	terminal( 'probes', new THREE.Vector3( - 2.85, 0, 1.6 ), '+x' );
	S.bayDrop = new THREE.Vector3( 0, 0.06, 3.6 ); // where a returned container is set down
	// the container a probe brings back, on the drop mark until the student takes it (Stops 2 and 3)
	const bayItem = new THREE.Group();
	bayItem.position.copy( S.bayDrop );
	const can = addMesh( new THREE.CylinderGeometry( 0.1, 0.1, 0.3, 24 ), 'metal', { parent: bayItem } );
	can.position.y = 0.15;
	const band = addMesh( new THREE.CylinderGeometry( 0.103, 0.103, 0.05, 24 ), 'hazard', { parent: bayItem } );
	band.position.y = 0.22;
	bayItem.visible = false;
	scene.add( bayItem );
	const bayPickup = { id: 'probes', kind: 'pickup', pos: S.bayDrop.clone().add( new THREE.Vector3( 0, 0.4, 0 ) ), label: 'Returned sample', enabled: false };
	S.interact.push( bayPickup );
	// with the Blender props (src/art.js loadPropsArt), the container the probe brought: the collector cartridge or the
	// powder cup; the graybox can otherwise
	const bayModels = {};
	let bayShown = [ can ];
	const propFor = label => /cartridge/i.test( label ) ? 'cartridge' : /cup/i.test( label ) ? 'powder_cup' : /canister/i.test( label ) ? 'canister' : /tube/i.test( label ) ? 'tube_rack' : null;
	S.setBayItem = label => {

		bayItem.visible = !! label; bayPickup.enabled = !! label;
		if ( label ) bayPickup.label = `Take the ${ label }`;
		const kind = label && propFor( label );
		for ( const [ k, m ] of Object.entries( bayModels ) ) m.visible = k === kind;
		const model = bayModels[ kind ];
		can.visible = band.visible = ! model;
		bayShown = model ? meshesOf( model ) : [ can ];

	};
	const meshesOf = o => { const out = []; o.traverse( m => { if ( m.isMesh ) out.push( m ); } ); return out; };

	// the sample shelf (handoff section 6): each container stays there after its stop, and the ship's twin vial is
	// there from the start. Filled from the beat, so a resumed game shows the same shelf.
	const shelfModels = {};
	const SHELF = [ [ 'cartridge', 0, 'stop2' ], [ 'powder_cup', 1, 'stop3' ], [ 'canister', 2, 'stop4' ], [ 'tube_rack', 3, 'stop4' ] ];
	const ORDER = [ 'departure', 'stop1', 'stop2', 'stop3', 'stop4', 'stop5', 'return' ];
	S.setShelf = beat => {

		const now = ORDER.indexOf( beat );
		for ( const [ kind, , after ] of SHELF ) if ( shelfModels[ kind ] ) shelfModels[ kind ].visible = now > ORDER.indexOf( after );

	};

	/** The Blender props: copies on the drop mark, on the shelf, and the twin vial in place of the graybox one. */
	S.useProps = ( models, statics ) => {

		const place = ( kind, parent, pos, rotY = 0 ) => {

			if ( ! models[ kind ] ) return null;
			const o = models[ kind ].clone();
			o.position.copy( pos ); o.rotation.y = rotY;
			parent.add( o );
			for ( const m of meshesOf( o ) ) statics.push( m );
			return o;

		};
		// on the drop mark: the Blender ship's mark is a few millimetres of floor tape, the graybox's a 5 cm slab
		const floorY = S.art?.rooms.includes( 'bay' ) ? 0.006 : 0.05;
		// each in the carrier tray the probe leaves it in, so it shows from across the bay
		for ( const kind of [ 'cartridge', 'powder_cup' ] ) {

			const tray = place( 'carrier', bayItem, new THREE.Vector3( 0, floorY - S.bayDrop.y, 0 ), 0.3 );
			const o = tray && place( kind, tray, new THREE.Vector3( kind === 'cartridge' ? - 0.06 : 0.0, 0.055, 0 ) );
			if ( o ) { tray.visible = false; bayModels[ kind ] = tray; }

		}

		SHELF.forEach( ( [ kind, slot ] ) => { const o = place( kind, scene, S.shelfSlots[ slot ], - Math.PI / 2 ); if ( o ) { o.visible = false; shelfModels[ kind ] = o; } } );
		if ( place( 'vial', scene, new THREE.Vector3( 4.25, 1.3, - 4.3 ), - Math.PI / 2 ) ) vial.visible = vialCap.visible = false;
		if ( S.beat ) S.setShelf( S.beat );

	};

	// an outline in place of a thing's own colour: the container, or the screen of the console it goes in
	S.outlineThing = ( what, on ) => {

		const meshes = what === 'bayItem' ? bayShown : S.interact.filter( i => i.id === what && i.screen ).map( i => i.screen );
		for ( const mesh of meshes ) {

			mesh.userData.baseKey ??= mesh.userData.matKey;
			mesh.userData.matKey = on ? 'outline' : mesh.userData.baseKey;
			mesh.material = mats[ mesh.userData.matKey ][ S.variant || 'full' ];

		}

	};
	prop( 'drop_mark', () => box( [ - 0.5, 0, 3.1 ], [ 0.5, 0.05, 4.1 ], 'hazard', { cast: false } ) );
	wallClock( new THREE.Vector3( - 3.5 + MOUNT, 2.2, 3.6 ), '+x' );
	door( 'lab', new THREE.Vector3( 0, 2.445, - 1 + WALL_T + 0.13 ), '+z' );
	door( 'airlock', new THREE.Vector3( 3.5 - WALL_T - 0.13, 2.445, 3 ), '-x' );
	floorMark( 'lab', new THREE.Vector3( 0, 0, 0.25 ), '-z' );
	floorMark( 'airlock', new THREE.Vector3( 2.35, 0, 3 ), '+x' );
	// and round the drop mark, where the probes set their containers down
	sign( 'PROBE RETURN', new THREE.Vector3( 0, 0.004, 2.84 ), 'up+z', { w: 1.0, h: 0.22, kind: 'floor', sub: 'KEEP CLEAR', module: '03' } );
	S.spawns.bay = { pos: new THREE.Vector3( 0, 1.65, 1.0 ), yaw: Math.PI };

	// --- airlock: used once, at Stop 4
	room( 'airlock', 3.5, 6.5, 1, 5, 2.6, [ { side: 'w', at: 3, w: 1.4 } ] );
	passage( 'ew', 3, 3.5, 1.4 );
	ceilingLight( 'airlockLight', 5, 3, 2.6, 8, [ 0.8, 0.5 ] );
	prop( 'outer_hatch', () => box( [ 6.28, 0, 2.2 ], [ 6.5, 2.2, 3.8 ], 'hazard' ) ); // the outer hatch, closed
	// beside the hatch: the airlock's ceiling is too low for a sign over it
	sign( 'OUTER HATCH', new THREE.Vector3( 6.5 - MOUNT, 1.55, 4.47 ), '-x', { w: 0.75, h: 0.42, kind: 'hazard', module: '04', icon: 'hazard', sub: 'VACUUM BEYOND', code: 'OPEN ONLY FROM THE AIRLOCK CONTROL' } );
	const ac = wallThing( 'airlock', 'screenIdle', 0.4, 0.3, new THREE.Vector3( 6.5 - MOUNT, 1.4, 1.65 ), '-x', { label: false } );
	ac.mesh.userData.matKey = 'screenIdle';
	sign( 'AIRLOCK CONTROL', new THREE.Vector3( 6.5 - MOUNT, 1.75, 1.65 ), '-x', { w: 0.7, h: 0.16, module: '04', ...PLACARD.airlock } );
	// a hazard frame on the floor in front of the outer hatch
	sign( 'KEEP CLEAR', new THREE.Vector3( 5.78, 0.004, 3 ), 'up+x', { w: 1.7, h: 0.9, kind: 'floor', sub: 'OUTER HATCH', icon: 'hazard', module: '04' } );
	wallClock( new THREE.Vector3( 5, 1.95, 1 + MOUNT ), '+z' );
	S.spawns.airlock = { pos: new THREE.Vector3( 4.6, 1.65, 3 ), yaw: - Math.PI / 2 };

	// fill light: the ship is lit, so the corners are never black. Its ground colour is the light bouncing up off the
	// pale deck, so the ceilings, which face down, are not left grey
	S.lights.hemi = new THREE.HemisphereLight( 0xdfe6f0, 0xa4abb2, 1.1 );
	scene.add( S.lights.hemi );

	// ---------------------------------------------------------------- starlight through the lab window, and the light shafts

	const sun = new THREE.SpotLight( 0xfff2dc, 4, 0, 0.3, 0.45, 0 ); // no fall-off: starlight
	sun.shadow.camera.near = 1; sun.shadow.camera.far = 30;
	sun.shadow.bias = - 0.0005; sun.shadow.normalBias = 0.02;
	sun.layers.enable( LAYER_VOL );
	scene.add( sun, sun.target );
	S.lights.sun = sun;

	// a raymarched haze of fine dust in the ship's air, lit only by the starlight (Ultra and High). From Daughter's fog volume.
	const fogTex = fogNoise3D( 48 );
	const dust = uniform( 0.6 );
	const volMat = new THREE.VolumeNodeMaterial();
	volMat.steps = 12;
	volMat.offsetNode = bayer16( screenCoordinate );
	volMat.scatteringNode = Fn( ( { positionRay } ) => {

		const drift = vec3( time.mul( 0.02 ), time.mul( 0.006 ), time.mul( - 0.012 ) );
		const n = texture3D( fogTex, positionRay.mul( 0.21 ).add( drift ).mod( 1 ), 0 ).r;
		return n.mul( 1.4 ).add( 0.35 ).mul( mix( float( 1.1 ), float( 0.8 ), saturate( positionRay.y.div( 3 ) ) ) ).mul( dust );

	} );
	const vol = new THREE.Mesh( new THREE.BoxGeometry( 12.5, 3.2, 24 ), volMat );
	vol.position.set( 1, 1.6, - 5.5 );
	vol.receiveShadow = true;
	vol.layers.disableAll(); vol.layers.enable( LAYER_VOL );
	vol.frustumCulled = false;
	scene.add( vol );
	S.volume = vol; S.volMat = volMat; S.dust = dust;

	/** Aim the starlight along `toStar` (unit vector toward the star). It only enters if the star is on the window's side. */
	S.setStarlight = ( toStar, strength = 1 ) => {

		const w = S.windows.lab;
		const facing = - toStar.dot( w.inward ); // > 0 when the star is outside the window
		sun.visible = facing > 0.15 && strength > 0;
		sun.intensity = 4 * strength * THREE.MathUtils.smoothstep( facing, 0.15, 0.45 );
		sun.position.copy( w.center ).addScaledVector( toStar, 9 );
		sun.target.position.copy( w.center ).addScaledVector( toStar, - 4 );
		sun.target.updateMatrixWorld();

	};

	// ---------------------------------------------------------------- tier variants

	for ( const [ k, sp ] of Object.entries( S.spawns ) ) S.layout.spawns[ k ] = { pos: v3( sp.pos ), yaw: sp.yaw };
	S.layout.interact = S.interact.map( it => ( { id: it.id, kind: it.kind, pos: v3( it.pos ), normal: it.normal ? v3( it.normal ) : null } ) );

	S.applyVariant = variant => {

		S.variant = variant;
		for ( const m of statics ) m.material = mats[ m.userData.matKey ][ variant ];

	};

	S.setShadows = size => {

		for ( const l of [ sun ] ) {

			l.castShadow = size > 0;
			if ( size > 0 && l.shadow.mapSize.x !== size ) {

				l.shadow.mapSize.set( size, size );
				if ( l.shadow.map ) { l.shadow.map.dispose(); l.shadow.map = null; }

			}

		}

	};

	return S;

}

// ---------------------------------------------------------------- canvas drawings

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "Cascadia Mono", Consolas, "SF Mono", Menlo, monospace';

/** Draw the two clocks: ship on the left, Earth on the right (the text comes from src/clocks.js clockText). */
export function drawClocks( canvas, t ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
	x.fillStyle = '#05080b'; x.fillRect( 0, 0, W, H );
	x.strokeStyle = '#2f4250'; x.lineWidth = 6; x.strokeRect( 6, 6, W - 12, H - 12 );
	x.beginPath(); x.moveTo( W / 2, 30 ); x.lineTo( W / 2, H - 30 ); x.stroke();
	[ t.ship, t.earth ].forEach( ( c, i ) => {

		const cx = W / 4 + i * W / 2;
		x.textAlign = 'center'; x.textBaseline = 'alphabetic';
		x.fillStyle = i ? '#9cc7ff' : '#ffd38a';
		x.font = `600 44px ${ FONT }`; x.fillText( c.who.toUpperCase(), cx, 72 );
		x.fillStyle = '#e8eef2';
		x.font = `500 50px ${ MONO }`; x.fillText( c.date, cx, 156 );
		x.font = `400 46px ${ MONO }`; x.fillText( c.time, cx, 222 );
		x.fillStyle = '#a9b6bf';
		x.font = `400 36px ${ MONO }`; x.fillText( c.years, cx, 290 );
		x.font = `400 30px ${ FONT }`; x.fillText( c.rate, cx, 350 );

	} );

}

/** The reserve gauge: one lamp per unit. */
export function drawGauge( canvas, units, total ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
	x.fillStyle = '#06090b'; x.fillRect( 0, 0, W, H );
	x.strokeStyle = '#3b4a52'; x.lineWidth = 6; x.strokeRect( 6, 6, W - 12, H - 12 );
	x.fillStyle = '#cfd8dd'; x.textAlign = 'center'; x.font = `600 40px ${ FONT }`; x.fillText( 'RESERVE', W / 2, 60 );
	const gap = 14, w = ( W - 60 - gap * ( total - 1 ) ) / total;
	for ( let i = 0; i < total; i ++ ) {

		x.fillStyle = i < units ? '#7fe0a0' : '#1f2a2e';
		x.fillRect( 30 + i * ( w + gap ), 95, w, 70 );

	}

	x.fillStyle = '#cfd8dd'; x.font = `400 36px ${ FONT }`; x.fillText( `${ units } of ${ total } units`, W / 2, 222 );

}

/** Where card i sits on the board's canvas, in pixels. The 3D cards are placed from the same numbers. */
export function boardSlot( i, W, H ) {

	const n = 5, gap = 22, w = ( W - 60 - gap * ( n - 1 ) ) / n, top = 150;
	return { x: 30 + i * ( w + gap ), y: top, w, h: H - top - 40 };

}

/** The evidence board: the mission question across the top and one slot per stop. Pinned cards are 3D cards. */
export function drawBoard( canvas, question, pinned ) {

	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
	x.fillStyle = '#7a6850'; x.fillRect( 0, 0, W, H );
	x.fillStyle = '#efe9dc'; x.fillRect( 30, 24, W - 60, 92 );
	x.fillStyle = '#1d2226'; x.textAlign = 'center'; x.textBaseline = 'middle';
	let s = 40;
	do { x.font = `600 ${ s }px ${ FONT }`; s -= 2; } while ( x.measureText( question ).width > W - 100 && s > 18 );
	x.fillText( question, W / 2, 70 );
	for ( let i = 0; i < 5; i ++ ) {

		const r = boardSlot( i, W, H );
		x.strokeStyle = 'rgba(240,235,220,.55)'; x.lineWidth = 3; x.setLineDash( [ 12, 10 ] ); x.strokeRect( r.x, r.y, r.w, r.h ); x.setLineDash( [] );
		x.fillStyle = 'rgba(240,235,220,.8)'; x.font = `500 24px ${ FONT }`; x.fillText( `Stop ${ i + 1 }`, r.x + r.w / 2, r.y + r.h - 30 );
		if ( pinned.includes( i + 1 ) ) { x.fillStyle = '#b03a2e'; x.beginPath(); x.arc( r.x + r.w / 2, r.y + 14, 9, 0, Math.PI * 2 ); x.fill(); }

	}

}

// the card pictures (src/cardfigs.js) as images, one per distinct SVG, decoded once
const figImages = new Map();
function figureImage( svg, onLoad ) {

	let img = figImages.get( svg );
	if ( ! img ) {

		img = new Image();
		figImages.set( svg, img );
		img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent( svg );

	}

	if ( img.complete && img.naturalWidth ) return img;
	img.addEventListener( 'load', onLoad, { once: true } );
	return null;

}

/**
 * One side of an evidence card (the words come from data/script.json through src/board.js cardFor, the front's
 * picture from src/cardfigs.js). The picture is an image that may still be decoding: then the card is drawn without
 * it, drawn again when it arrives, and onRedraw() is called so the caller can update its texture.
 */
export function drawCard( canvas, card, side, onRedraw ) {

	canvas.__card = card;
	const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
	x.fillStyle = side === 'front' ? '#f6f3ea' : '#e9e3d2'; x.fillRect( 0, 0, W, H );
	if ( card.strongest ) { x.strokeStyle = '#c79a3a'; x.lineWidth = 10; x.strokeRect( 5, 5, W - 10, H - 10 ); }
	x.fillStyle = '#b03a2e'; x.beginPath(); x.arc( W / 2, 22, 10, 0, Math.PI * 2 ); x.fill();
	x.textAlign = 'center'; x.textBaseline = 'alphabetic';
	x.fillStyle = '#6a6a62'; x.font = `500 22px ${ FONT }`; x.fillText( `CARD ${ card.stop } · STOP ${ card.stop }${ side === 'back' ? ' · BACK' : '' }`, W / 2, 62 );
	x.fillStyle = '#1d2226'; x.font = `700 32px ${ FONT }`;
	let y = wrap( x, card.title, W / 2, 104, W - 40, 36 ) + 20;
	x.textAlign = 'left';
	const para = ( t, font, lh, gapAfter = 10 ) => { x.font = font; y = wrapLeft( x, t, 22, y, W - 44, lh ) + gapAfter; };
	if ( side === 'front' ) {

		// the picture: the spectrum or reading that earned the card, full width under the title
		const fw = W - 40, fh = Math.round( fw * 140 / 300 );
		x.fillStyle = '#f8f5ec'; x.fillRect( 20, y - 6, fw, fh + 12 );
		x.strokeStyle = '#d6d0bf'; x.lineWidth = 2; x.strokeRect( 20, y - 6, fw, fh + 12 );
		// (a picture that arrives after this canvas has moved on to another card is not painted over it)
		const img = card.figure ? figureImage( card.figure, () => { if ( canvas.__card !== card ) return; drawCard( canvas, card, side, onRedraw ); onRedraw?.(); } ) : null;
		if ( img ) x.drawImage( img, 20, y, fw, fh );
		y += fh + 32;
		x.fillStyle = '#1d2226'; para( card.frontText, `400 21px ${ FONT }`, 26, 14 );
		para( card.says, `600 21px ${ FONT }`, 26 );

	} else {

		x.fillStyle = '#1d2226';
		for ( const p of card.back ) { if ( y > H - 30 ) break; para( p, `400 17px ${ FONT }`, 21 ); }

	}

}

function wrapLeft( x, text, left, y, maxW, lh ) {

	const words = text.split( ' ' ); let line = '';
	for ( const w of words ) {

		const t = line ? line + ' ' + w : w;
		if ( x.measureText( t ).width > maxW && line ) { x.fillText( line, left, y ); line = w; y += lh; } else line = t;

	}

	if ( line ) { x.fillText( line, left, y ); y += lh; }
	return y;

}

function wrap( x, text, cx, y, maxW, lh ) {

	const words = text.split( ' ' ); let line = '';
	for ( const w of words ) {

		const t = line ? line + ' ' + w : w;
		if ( x.measureText( t ).width > maxW && line ) { x.fillText( line, cx, y ); line = w; y += lh; } else line = t;

	}

	if ( line ) x.fillText( line, cx, y );
	return y;

}

function canvasTex( w, h, draw, srgb = true ) {

	const c = document.createElement( 'canvas' ); c.width = w; c.height = h;
	draw( c.getContext( '2d' ), w, h );
	const t = new THREE.CanvasTexture( c );
	if ( srgb ) t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
	return t;

}

// wall panels: two by two per tile, with seams and fasteners (one tile is 2.4 m)
function panelTexture() {

	return canvasTex( 512, 512, ( x, W, H ) => {

		x.fillStyle = '#a7adb2'; x.fillRect( 0, 0, W, H );
		for ( let i = 0; i < 2500; i ++ ) { x.fillStyle = `rgba(${ Math.random() < 0.5 ? '0,0,0' : '255,255,255' },${ Math.random() * 0.035 })`; x.fillRect( Math.random() * W, Math.random() * H, 3, 3 ); }
		x.strokeStyle = '#6f767c'; x.lineWidth = 4;
		for ( const p of [ 0, W / 2 ] ) { x.strokeRect( p + 2, 2, W / 2 - 4, H / 2 - 4 ); x.strokeRect( p + 2, H / 2 + 2, W / 2 - 4, H / 2 - 4 ); }
		x.fillStyle = '#80878d';
		for ( const px of [ 14, W / 2 - 14, W / 2 + 14, W - 14 ] ) for ( const py of [ 14, H / 2 - 14, H / 2 + 14, H - 14 ] ) { x.beginPath(); x.arc( px, py, 4, 0, Math.PI * 2 ); x.fill(); }

	} );

}

// deck plates (one tile is 2 m)
function deckTexture() {

	return canvasTex( 512, 512, ( x, W, H ) => {

		x.fillStyle = '#4c5257'; x.fillRect( 0, 0, W, H );
		x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 2;
		for ( let i = - H; i < W; i += 16 ) { x.beginPath(); x.moveTo( i, 0 ); x.lineTo( i + H, H ); x.stroke(); }
		x.strokeStyle = '#2b2f33'; x.lineWidth = 6; x.strokeRect( 3, 3, W - 6, H - 6 );
		x.beginPath(); x.moveTo( W / 2, 0 ); x.lineTo( W / 2, H ); x.moveTo( 0, H / 2 ); x.lineTo( W, H / 2 ); x.stroke();

	} );

}

function stripeTexture() {

	return canvasTex( 256, 256, ( x, W, H ) => {

		x.fillStyle = '#2a2b2c'; x.fillRect( 0, 0, W, H );
		x.fillStyle = '#c9a23a';
		for ( let i = - H; i < W + H; i += 64 ) { x.beginPath(); x.moveTo( i, 0 ); x.lineTo( i + 32, 0 ); x.lineTo( i + 32 + H, H ); x.lineTo( i + H, H ); x.closePath(); x.fill(); }

	} );

}

// the pre-rendered placards (game/tools/build-signs.mjs): a manifest from each sign's spec to its image
const SIGNS = import.meta.env.BASE_URL + 'textures/signs/';
let signIndex = null;
function placard( spec, done ) {

	signIndex ??= fetch( SIGNS + 'signs.json' ).then( r => r.ok ? r.json() : {} ).catch( () => ( {} ) );
	signIndex.then( index => {

		const file = index[ JSON.stringify( spec ) ];
		if ( ! file ) { console.info( `No placard for the sign ${ spec.text } (run game/tools/build-signs.mjs); a plain one stands in.` ); return; }
		const img = new Image();
		img.onload = () => done( img );
		img.src = SIGNS + file;

	} );

}

// sign texture: a title line and an optional smaller second line (from Daughter's level.js). The stand-in for a placard

function signTexture( text, sub, w, h, kind = '' ) {

	const px = 128, cw = Math.round( px * w / h * 0.5 ) * 2, ch = px;
	const c = document.createElement( 'canvas' ); c.width = Math.min( 2048, cw ); c.height = ch;
	const x = c.getContext( '2d' );
	if ( kind === 'patch' ) { x.fillStyle = '#1b2632'; x.beginPath(); x.arc( c.width / 2, ch / 2, ch / 2 - 2, 0, Math.PI * 2 ); x.fill(); }
	else if ( kind !== 'floor' ) { x.fillStyle = '#1b2126'; x.fillRect( 0, 0, c.width, ch ); }
	x.fillStyle = kind === 'floor' ? 'rgba(230,200,90,.8)' : '#d7e0e6'; x.textAlign = 'center'; x.textBaseline = 'middle';
	const fit = ( t, size, y, weight ) => {

		let s = size;
		do { x.font = `${ weight } ${ s }px ${ FONT }`; s -= 2; } while ( x.measureText( t ).width > c.width - 24 && s > 10 );
		x.fillText( t, c.width / 2, y );

	};

	if ( sub ) { fit( text, ch * 0.42, ch * 0.4, '600' ); fit( sub, ch * 0.2, ch * 0.76, '400' ); } else fit( text, ch * 0.6, ch * 0.54, '600' );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}

// tileable 3D noise for the dust in the light shafts (from Daughter's textures.js)
function fogNoise3D( size = 48 ) {

	const data = new Uint8Array( size * size * size ), perlin = new ImprovedNoise();
	let i = 0;
	for ( let z = 0; z < size; z ++ ) for ( let y = 0; y < size; y ++ ) for ( let x = 0; x < size; x ++ ) {

		const s = 4 / size;
		const n = perlin.noise( x * s, y * s, z * s ) * 0.65 + perlin.noise( x * s * 2.3, y * s * 2.3, z * s * 2.3 ) * 0.35;
		data[ i ++ ] = 128 + 127 * Math.max( - 1, Math.min( 1, n * 1.6 ) );

	}

	const t = new THREE.Data3DTexture( data, size, size, size );
	t.format = THREE.RedFormat;
	t.minFilter = t.magFilter = THREE.LinearFilter;
	t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
	t.unpackAlignment = 1;
	t.needsUpdate = true;
	return t;

}
