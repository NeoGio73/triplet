// The 3D front end: the walkable graybox ship, the sky outside it, the quality tiers, and keyboard, mouse and touch
// controls. Ported from Daughter (src/main.js): the renderer and tier system, the title-screen benchmark, the in-play
// safety net, pointer-lock look with drag-to-look when the iframe blocks the lock, walking and the use prompt.
// Left out: the flashlight, dose, Geiger counter and glimpses, which belong to Daughter's story.

import * as THREE from 'three/webgpu';
import { createPipeline, TIERS, ORDER } from './engine.js';
import { buildShip, drawClocks, drawGauge, drawBoard, drawCard } from './ship.js';
import { createSky } from './sky.js';
import { createTouch } from './touch.js';
import { $, panelOpen } from './ui.js';
import { STOP1, STOP2, STOP3, STOP5, WORLD_DIR } from './skygeo.js';
import { buildSurface } from './surface.js';
import { loadShipArt, loadSurfaceArt, loadPropsArt } from './art.js';
import { throttleReadout } from './beats/departure.js';
import { FEEDBACK, K } from './data.js';

export async function createView3D( game, renderer, params ) {

	const isWebGPU = !! renderer.backend.isWebGPUBackend;
	const backendName = isWebGPU ? 'WebGPU' : 'WebGL 2';
	renderer.setSize( innerWidth, innerHeight );
	document.getElementById( 'main' ).prepend( renderer.domElement );
	const canvas = renderer.domElement;
	canvas.id = 'view';
	// the 3D view is played with the mouse or touch; Flat mode (chosen under Graphics) is the keyboard and screen-reader way
	canvas.setAttribute( 'role', 'img' );
	canvas.setAttribute( 'aria-label', 'The ship, in 3D. To play with the keyboard alone or with a screen reader, choose Flat under Graphics on the title screen.' );

	// ---------------------------------------------------------------- scene: the ship loads first (staged loading)

	const scene = new THREE.Scene();
	scene.background = new THREE.Color( 0x000000 );
	const camera = new THREE.PerspectiveCamera( 75, innerWidth / innerHeight, 0.05, 1200 );
	const hFov = 92;
	function updateFov() {

		camera.aspect = innerWidth / innerHeight;
		// hold the horizontal field of view, but never let a portrait phone screen stretch the vertical one past 80°
		camera.fov = Math.min( 80, THREE.MathUtils.radToDeg( 2 * Math.atan( Math.tan( THREE.MathUtils.degToRad( hFov ) / 2 ) / camera.aspect ) ) );
		camera.updateProjectionMatrix();

	}

	updateFov();
	$( 'status' ).textContent = 'Building the ship…';
	await new Promise( r => setTimeout( r, 30 ) );
	const S = buildShip( scene );
	const sky = createSky( scene );
	sky.show( 'departure' ); // the title backdrop
	const SF = buildSurface( scene ); // the asteroid's surface, for the walk at Stop 4
	let outside = false;

	const { pipeline, U, build } = createPipeline( renderer, scene, camera, S );
	// the Blender ship, over the graybox, when there is one (build step 9; staged: the graybox is playable meanwhile)
	let artRooms = [];
	// the Start button waits for the ship's model as well as the graphics check, showing how much of it has come, so
	// nobody starts in the graybox and sees the ship appear round them; after a minute it lets them start anyway
	const shipLoad = { done: false, frac: 0 };
	let benchDone = false;
	function startReady() {

		const btn = $( 'btnStart' ), cont = $( 'btnContinue' );
		if ( ! benchDone ) return;
		if ( shipLoad.done ) { btn.disabled = false; cont.disabled = false; btn.textContent = 'Start'; return; }
		btn.disabled = true; cont.disabled = true;
		btn.textContent = `Loading the ship… ${ Math.round( 100 * shipLoad.frac ) }%`;

	}

	setTimeout( () => { shipLoad.done = true; startReady(); }, 60000 );
	const artReady = loadShipArt( S, scene, { variant: 'full', params, onProgress: f => { shipLoad.frac = f; startReady(); } } ).then( rooms => { artRooms = rooms; for ( const m of S.statics ) if ( m.userData.matKey?.startsWith( 'art:' ) ) m.material = S.mats[ m.userData.matKey ][ S.variant || 'full' ]; shipLoad.done = true; startReady(); return rooms; } );
	// the asteroid for the walk at Stop 4 comes in after the ship, in the background, on the tier in use by then
	const surfaceReady = artReady.then( () => loadSurfaceArt( S, SF, { variant: S.variant || 'full', params } ) ).then( ok => { if ( ok ) for ( const m of S.statics ) if ( m.userData.matKey?.startsWith( 'art:asteroid' ) ) m.material = S.mats[ m.userData.matKey ][ S.variant || 'full' ]; return ok; } );
	// and the props: the containers, the twin vial, the scoop
	const propsReady = artReady.then( () => loadPropsArt( S, SF, { variant: S.variant || 'full', params } ) ).then( ok => { for ( const m of S.statics ) if ( m.userData.matKey?.startsWith( 'art:props' ) ) m.material = S.mats[ m.userData.matKey ][ S.variant || 'full' ]; return ok; } );

	// the card in the student's hand, between finishing a stop and pinning its card (lower right of the view)
	scene.add( camera );
	const handCanvas = document.createElement( 'canvas' ); handCanvas.width = 460; handCanvas.height = 620;
	const handTex = new THREE.CanvasTexture( handCanvas ); handTex.colorSpace = THREE.SRGBColorSpace;
	const handCard = new THREE.Mesh( new THREE.PlaneGeometry( 0.115, 0.155 ), new THREE.MeshBasicNodeMaterial( { map: handTex } ) );
	handCard.position.set( 0.2, - 0.15, - 0.42 ); handCard.rotation.set( - 0.15, - 0.35, - 0.08 );
	handCard.visible = false; handCard.renderOrder = 20;
	camera.add( handCard );

	// ---------------------------------------------------------------- tiers (Daughter's system, unchanged)

	let tierKey = null, renderScale = 1, auto = true, busy = false;

	async function setTier( key ) {

		if ( busy ) return; busy = true;
		const T = TIERS[ key ];
		tierKey = key;
		renderScale = T.scale;
		S.applyVariant( T.variant );
		S.setShadows( T.shadow );
		SF.sun.castShadow = T.shadow > 0;
		S.volume.visible = !! T.volume;
		sky.setStarDensity( T.stars );
		applySize();
		build( T );
		refreshTierButtons();
		game.setTier( key, auto );
		busy = false;

	}

	function applySize() {

		const T = TIERS[ tierKey ];
		renderer.setPixelRatio( Math.min( devicePixelRatio, T.maxDpr ) * renderScale );
		renderer.setSize( innerWidth, innerHeight );
		updateFov();

	}

	addEventListener( 'resize', () => tierKey && applySize() );

	function refreshTierButtons() {

		for ( const id of [ 'tierBarTitle', 'tierBarPause' ] ) {

			const bar = $( id );
			if ( ! bar.childElementCount ) {

				for ( const k of [ 'auto', 'ultra', 'high', 'medium', 'low' ] ) {

					const b = document.createElement( 'button' );
					b.type = 'button'; b.dataset.tier = k; b.textContent = k === 'auto' ? 'Auto' : TIERS[ k ].label;
					// WebGL 2 is capped at Medium (handoff section 5)
					if ( ! isWebGPU && ( k === 'ultra' || k === 'high' ) ) { b.disabled = true; b.title = 'Needs WebGPU'; }
					b.addEventListener( 'click', () => pickTier( k ) );
					bar.append( b );

				}

				// Flat mode as a choice (title screen only: it reloads the page): the way to play with the keyboard alone
				// or with a screen reader, since the 3D view needs a mouse or touch to look around
				if ( id === 'tierBarTitle' ) {

					const f = document.createElement( 'button' );
					f.type = 'button'; f.dataset.tier = 'flat'; f.textContent = 'Flat (no 3D)';
					f.title = 'The same mission as a deck plan of buttons: every task works with the keyboard and with a screen reader';
					f.addEventListener( 'click', () => { game.setOption( 'flat', true ); location.search = withParam( 'flat' ); } );
					bar.append( f );

				}

			}

			bar.querySelectorAll( 'button' ).forEach( b => {

				if ( b.dataset.tier === 'flat' ) return;
				const on = b.dataset.tier === ( auto ? 'auto' : tierKey ) || ( auto && b.dataset.tier === tierKey );
				b.classList.toggle( 'active', on ); b.setAttribute( 'aria-pressed', String( on ) );

			} );

		}

	}

	// the page's query with one more flag in it (kept as it is otherwise, so ?fresh and ?seed=N stay)
	const withParam = k => { const q = location.search.replace( /^\?/, '' ); return '?' + ( q ? q + '&' : '' ) + k; };

	function pickTier( k ) {

		if ( k === 'auto' ) { auto = true; setTier( isWebGPU ? 'high' : 'medium' ).then( () => runBenchmark( false ) ); return; }
		auto = false;
		setTier( k );

	}

	// ---------------------------------------------------------------- player

	const player = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, speed: 1.55 };
	const keys = {};
	let locked = false, playing = false, stepPhase = 0;

	function walkable( x, z ) {

		if ( outside ) return SF.walkable( x, z );
		const r = 0.3;
		if ( ! S.walkable.some( w => x > w.x0 + r && x < w.x1 - r && z > w.z0 + r && z < w.z1 - r ) ) return false;
		for ( const b of S.blockers ) if ( ! b.disabled && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r ) return false;
		return true;

	}

	function roomAt( x, z ) {

		for ( const w of S.walkable ) if ( w.name && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 ) return w.name;
		return null;

	}

	function spawnAt( key ) {

		const s = S.spawns[ key ];
		player.pos.copy( s.pos ); player.yaw = s.yaw; player.pitch = 0;

	}

	const typing = e => e.target && ( e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' );

	// ---------------------------------------------------------------- hands-on modes: the throttle and the window
	// In a mode the student does not walk. The throttle mode looks out of the bow window and moves the lever; the aim
	// mode stands at the observation window with a narrow view and a reticle, and takes a reading where it points.

	let mode = null;
	const AIM_WINDOW = new THREE.Vector3( - 4.12, 1.6, - 6.0 );
	const aim = { yaw: 0, pitch: 0, pos: AIM_WINDOW.clone(), downX: 0, downY: 0, moved: 0 };
	const CRUISE = K.game.cruise_speed_c;
	const tF = FEEDBACK.departure.throttle, aF = FEEDBACK.stop1.aim;

	function enterMode( m ) {

		mode = m;
		for ( const k in keys ) keys[ k ] = false;
		$( 'modeHud' ).hidden = false;
		$( 'cross' ).hidden = m === 'aim';
		$( 'aimRet' ).hidden = m !== 'aim';
		$( 'modeAct' ).hidden = m !== 'aim';
		$( 'modeAct' ).textContent = game.beat?.aimWords?.button || 'Take reading';
		$( 'modeLeave' ).textContent = m === 'aim' ? ( game.beat?.aimWords?.leave || 'Leave the window' ) : 'Let go';
		$( 'modeTitle' ).textContent = m === 'aim' ? ( game.beat?.aimWords?.title || 'Observation window' ) : tF.title;
		const aimWords = game.beat?.aimWords || aF;
		$( 'modeHint' ).textContent = m === 'aim' ? ( touch.usingTouch ? aimWords.touch : aimWords.hint ) : `${ tF.prompt } ${ touch.usingTouch ? tF.touch : tF.keys }`;
		$( 'modeRead' ).textContent = '';
		touch.setUse( null ); touch.setStick( false );
		document.body.classList.add( 'inmode' );
		if ( m === 'aim' ) {

			const d = game.beat?.aimStart || WORLD_DIR; // start looking at the world
			aim.yaw = Math.atan2( - d[ 0 ], - d[ 2 ] ); aim.pitch = Math.asin( d[ 1 ] );
			aim.pos.copy( outside ? player.pos : AIM_WINDOW ); // outside, the sighting tool is in the visor
			camera.fov = 32; camera.updateProjectionMatrix();

		} else tweenLook( 0, 0 );
		lock();

	}

	function leaveMode() {

		if ( ! mode ) return;
		const was = mode;
		mode = null;
		modeLeftAt = performance.now();
		$( 'modeHud' ).hidden = true; $( 'aimRet' ).hidden = true; $( 'cross' ).hidden = ! playing;
		touch.setStick( true );
		document.body.classList.remove( 'inmode' );
		if ( was === 'aim' ) updateFov();

	}

	function tweenLook( yaw, pitch ) { const y0 = player.yaw, p0 = player.pitch, dy = Math.atan2( Math.sin( yaw - y0 ), Math.cos( yaw - y0 ) ); tween( k => { player.yaw = y0 + dy * k; player.pitch = p0 + ( pitch - p0 ) * k; }, 0, 1, 500 ); }

	function moveLever( d ) { game.lever( Math.max( 0, Math.min( CRUISE, game.leverValue + d ) ) ); }

	function lookAim( dx, dy, k ) {

		aim.yaw = outside ? aim.yaw - dx * k : THREE.MathUtils.clamp( aim.yaw - dx * k, Math.PI / 2 - 1.3, Math.PI / 2 + 1.3 );
		aim.pitch = THREE.MathUtils.clamp( aim.pitch - dy * k, outside ? - 0.3 : - 1.0, outside ? 1.45 : 1.0 );

	}

	function fire() {

		const d = new THREE.Vector3(); camera.getWorldDirection( d );
		const hit = game.aim( d.toArray() );
		const r = $( 'aimRet' );
		r.className = [ 'star', 'basin', 'moon', 'giant', 'arcs' ].includes( hit ) ? 'good' : 'bad';
		setTimeout( () => { r.className = ''; }, 500 );
		if ( game.beat?.aimDone ) setTimeout( leaveMode, 1400 ); // the readings this window was needed for are in

	}

	$( 'modeAct' ).addEventListener( 'click', () => { if ( mode === 'aim' ) fire(); } );
	$( 'modeLeave' ).addEventListener( 'click', () => leaveMode() );

	// Esc in a mode only leaves the mode: this listener runs before the game's, and stops it seeing the key, also just
	// after a mode ended by losing the pointer lock to the same Esc
	let modeLeftAt = - 1e9;
	addEventListener( 'keydown', e => {

		if ( panelOpen() || typing( e ) ) return;
		if ( ! mode && e.code === 'Escape' && performance.now() - modeLeftAt < 400 ) { e.stopImmediatePropagation(); return; }
		if ( mode ) {

			if ( e.code === 'KeyE' ) { if ( mode === 'aim' ) fire(); else leaveMode(); }
			if ( e.code === 'Escape' || e.code === 'KeyQ' ) { e.stopImmediatePropagation(); quietUntil = performance.now() + QUIET_MS; leaveMode(); }
			keys[ e.code ] = true;
			return;

		}

		keys[ e.code ] = true;
		if ( playing && e.code === 'KeyE' ) useTarget();

	} );
	addEventListener( 'keyup', e => { keys[ e.code ] = false; } );
	addEventListener( 'blur', () => { for ( const k in keys ) keys[ k ] = false; } );

	// mouse look: pointer lock, or drag with the button held when the iframe blocks pointer lock
	let dragging = false;
	const look = ( dx, dy, k = 0.0022 ) => {

		player.yaw -= dx * k;
		player.pitch = THREE.MathUtils.clamp( player.pitch - dy * k, - 1.35, 1.35 );

	};
	// Chrome now and then reports, with the pointer locked, a movement of hundreds of pixels that never happened (most
	// often on Windows, and on the first event after the lock), and the view jumps. One reading far larger than those
	// just before it is dropped; a fast move is a run of large readings, and those pass from the second one on.
	let recentMove = 0, lockedAt = 0;
	function spike( dx, dy ) {

		const m = Math.hypot( dx, dy );
		if ( performance.now() - lockedAt < 80 || m > 600 ) return true;
		const jump = m > 100 && m > 6 * recentMove + 40;
		recentMove = jump ? 0.5 * recentMove + 0.5 * m : 0.8 * recentMove + 0.2 * m;
		return jump;

	}

	document.addEventListener( 'mousemove', e => {

		if ( ! game.active || touch.recentTouch ) return;
		if ( ! locked && ! dragging ) return;
		if ( locked && spike( e.movementX, e.movementY ) ) return;
		if ( mode === 'throttle' ) moveLever( - e.movementY * 0.0015 );
		else if ( mode === 'aim' ) { lookAim( e.movementX, e.movementY, 0.0008 ); aim.moved += Math.abs( e.movementX ) + Math.abs( e.movementY ); }
		else look( e.movementX, e.movementY );

	} );
	canvas.addEventListener( 'mousedown', () => {

		if ( ! game.active || touch.recentTouch ) return;
		if ( mode === 'aim' && locked ) { fire(); return; } // with the pointer locked, a click takes the reading
		aim.moved = 0; dragging = true; lock();

	} );
	addEventListener( 'mouseup', () => { if ( dragging && mode === 'aim' && ! locked && aim.moved < 4 ) fire(); dragging = false; } );

	// A pointer lock lost just after leaving a mode or opening a console is not a request to pause: on a slow device
	// the browser can report it well after the key or the click that caused it.
	const QUIET_MS = 1500;
	let quietUntil = 0;
	// raw mouse movement where the browser offers it (no pointer acceleration, so a quick move turns as far as a slow
	// one); the plain lock otherwise. A browser that refuses raw movement says so a moment later, by when a console may
	// have opened: the plain lock is asked for only if the student is still walking about.
	let rawMouse = true;
	function lock() {

		if ( touch.recentTouch ) return;
		const plain = () => { try { canvas.requestPointerLock()?.catch?.( () => {} ); } catch ( e ) { /* blocked: drag to look */ } };
		if ( ! rawMouse ) { plain(); return; }
		try {

			const p = canvas.requestPointerLock( { unadjustedMovement: true } );
			p?.catch?.( e => {

				if ( e?.name !== 'NotSupportedError' ) return;   // blocked (an iframe, say): drag to look
				rawMouse = false;
				if ( playing && ! mode && ! panelOpen() && ! game.G.busy && performance.now() > quietUntil && document.pointerLockElement !== canvas ) plain();

			} );

		} catch ( e ) { rawMouse = false; plain(); }

	}
	function unlockQuiet() { quietUntil = performance.now() + QUIET_MS; if ( document.pointerLockElement ) document.exitPointerLock(); }
	document.addEventListener( 'pointerlockchange', () => {

		locked = document.pointerLockElement === canvas;
		if ( locked ) { lockedAt = performance.now(); recentMove = 0; }
		const quiet = performance.now() < quietUntil || performance.now() - modeLeftAt < QUIET_MS;
		if ( ! locked && playing && ! quiet && ! panelOpen() && ! game.G.busy ) { if ( mode ) leaveMode(); else game.showPause(); }

	} );

	const touch = createTouch( {
		canvas,
		onLook: ( dx, dy ) => { if ( mode === 'throttle' ) moveLever( - dy * 0.003 ); else if ( mode === 'aim' ) lookAim( dx, dy, 0.0025 ); else look( dx, dy, 0.005 ); },
		onUse: () => useTarget(),
		onPause: () => game.showPause(),
		active: () => game.active
	} );

	// a console panel frees the mouse; closing it goes back to the game
	new MutationObserver( () => {

		if ( ! $( 'panel' ).hidden ) { unlockQuiet(); touch.show( false ); for ( const k in keys ) keys[ k ] = false; }
		else if ( playing && ! game.G.paused ) { lock(); touch.show( true ); }

	} ).observe( $( 'panel' ), { attributes: true, attributeFilter: [ 'hidden' ] } );

	// ---------------------------------------------------------------- interaction

	const camDir = new THREE.Vector3(), toIt = new THREE.Vector3();
	let target = null;

	function findTarget() {

		camera.getWorldDirection( camDir );
		let best = null, bestScore = Infinity;
		for ( const it of outside ? SF.interact : S.interact ) {

			if ( it.enabled === false ) continue;
			toIt.subVectors( it.pos, camera.position );
			const d = toIt.length();
			if ( d > ( it.kind === 'window' ? 3.4 : it.kind === 'post' ? 3.0 : 2.3 ) ) continue;
			toIt.divideScalar( d );
			const ang = Math.acos( THREE.MathUtils.clamp( toIt.dot( camDir ), - 1, 1 ) );
			if ( ang > 0.5 ) continue;
			if ( it.normal && toIt.dot( it.normal ) > 0.2 ) continue; // used from the front
			const score = ang + d * 0.1;
			if ( score < bestScore ) { bestScore = score; best = it; }

		}

		return best;

	}

	function useTarget() { if ( target && game.active ) { if ( target.walk ) game.walk( target.id ); else game.use( target.id ); } }

	// ---------------------------------------------------------------- fades

	function tween( fn, a, b, ms ) {

		return new Promise( res => {

			const t0 = performance.now();
			const step = () => { const k = Math.min( 1, ( performance.now() - t0 ) / ms ); fn( a + ( b - a ) * k * k * ( 3 - 2 * k ) ); if ( k < 1 ) requestAnimationFrame( step ); else res(); };
			step();

		} );

	}

	// ---------------------------------------------------------------- benchmark (Daughter, handoff section 5)

	const frameTimes = [];
	let benchmarking = false;
	const sleep = ms => new Promise( r => setTimeout( r, ms ) );

	async function measure( frames ) {

		frameTimes.length = 0;
		benchmarking = true;
		const t0 = performance.now();
		while ( frameTimes.length < frames ) { if ( performance.now() - t0 > 6000 ) { benchmarking = false; return null; } await sleep( 50 ); }
		benchmarking = false;
		const s = [ ...frameTimes ].sort( ( a, b ) => a - b );
		return s[ Math.floor( s.length * 0.5 ) ] * 0.5 + s.reduce( ( a, b ) => a + b, 0 ) / s.length * 0.5;

	}

	async function runBenchmark( first ) {

		const btn = $( 'btnStart' ), cont = $( 'btnContinue' );
		if ( first ) { btn.disabled = true; cont.disabled = true; btn.textContent = 'Checking graphics…'; }
		$( 'status' ).textContent = `Backend: ${ backendName }. Measuring ${ TIERS[ tierKey ].label }…`;
		await sleep( 700 );
		let ms = await measure( 90 );
		if ( ms !== null ) {

			const idx = ORDER.indexOf( tierKey );
			const top = isWebGPU ? 3 : 1;
			if ( ms < 18.5 && idx < top ) {

				const prev = tierKey;
				await setTier( ORDER[ idx + 1 ] );
				await sleep( 900 );
				const ms2 = await measure( 90 );
				if ( ms2 === null || ms2 > 19.5 ) await setTier( prev ); else ms = ms2;

			} else if ( ms > 34 && idx > 0 ) {

				await setTier( ORDER[ idx - 1 ] );
				await sleep( 900 );
				const ms2 = await measure( 90 ); // so the title shows the speed of the tier it settled on
				if ( ms2 !== null ) ms = ms2;

			}

		}

		$( 'status' ).textContent = ms === null ? `Backend: ${ backendName } · ${ TIERS[ tierKey ].label } (could not measure)` : `Backend: ${ backendName } · ${ TIERS[ tierKey ].label } (${ ( 1000 / ms ).toFixed( 0 ) } fps measured)`;
		benchDone = true; startReady();

	}

	// ---------------------------------------------------------------- loop

	const timer = new THREE.Timer();
	let fpsAcc = 0, fpsN = 0, fpsShow = 0, lowSince = 0, hudT = 0;
	const e = new THREE.Euler( 0, 0, 0, 'YXZ' );
	const noise1 = t => Math.sin( t * 1.7 ) * 0.5 + Math.sin( t * 2.9 + 1.3 ) * 0.3 + Math.sin( t * 5.3 + 4.1 ) * 0.2;
	const debug = { frames: 0 };

	spawnAt( 'bridge' );

	function frame() {

		timer.update();
		const dt = Math.min( timer.getDelta(), 0.1 ), t = timer.getElapsed();
		if ( benchmarking ) frameTimes.push( dt * 1000 );
		const active = playing && game.active;
		game.tick( dt );

		// --- movement: keys and the touch stick together
		let mx = 0, mz = 0;
		if ( active ) {

			if ( keys.KeyW || keys.ArrowUp ) mz -= 1; if ( keys.KeyS || keys.ArrowDown ) mz += 1;
			if ( keys.KeyA || keys.ArrowLeft ) mx -= 1; if ( keys.KeyD || keys.ArrowRight ) mx += 1;
			mx += touch.move.x; mz += touch.move.y;

		}

		if ( mode ) {

			if ( mode === 'throttle' && mz ) moveLever( - mz * 0.3 * dt );
			if ( mode === 'aim' ) lookAim( mx * 0.45 * dt, mz * 0.45 * dt, 1 ); // A/D turn, W/S tilt, 0.45 rad/s
			mx = mz = 0;

		}

		const len = Math.hypot( mx, mz ), moving = len > 0.08;
		if ( moving ) {

			const k = Math.min( 1, len ) / len; mx *= k; mz *= k;
			const s = Math.sin( player.yaw ), c = Math.cos( player.yaw );
			const speed = outside ? WALK_OUT : player.speed; // outside, the suit's thrusters hold a steady 1.5 m/s
			const dx = ( mx * c + mz * s ) * speed * dt, dz = ( - mx * s + mz * c ) * speed * dt;
			const p = player.pos;
			if ( walkable( p.x + dx, p.z + dz ) ) { p.x += dx; p.z += dz; } else if ( walkable( p.x + dx, p.z ) ) p.x += dx; else if ( walkable( p.x, p.z + dz ) ) p.z += dz;
			if ( outside ) p.y = SF.eye( p.x, p.z );
			const before = Math.floor( stepPhase / Math.PI );
			stepPhase += dt * 7.2 * Math.min( 1, len );
			if ( Math.floor( stepPhase / Math.PI ) !== before ) game.audio.footstep( 0.8 + Math.random() * 0.4 );

		}

		if ( ! playing ) player.yaw = Math.sin( t * 0.08 ) * 0.25; // title backdrop: a slow look out of the bow window

		// --- camera, with a little sway (none with reduced motion, and none while aiming)
		const sway = game.options.motion || mode === 'aim' ? 0 : 1, bob = moving ? 1 : 0;
		if ( mode === 'aim' ) { camera.position.copy( aim.pos ); e.set( aim.pitch, aim.yaw, 0 ); } else {

			camera.position.copy( player.pos );
			camera.position.y += sway * ( Math.abs( Math.sin( stepPhase ) ) * 0.03 * bob - 0.015 * bob );
			e.set( player.pitch + sway * noise1( t * 0.3 ) * 0.002, player.yaw + sway * noise1( t * 0.23 + 9 ) * 0.002, 0 );

		}

		camera.quaternion.setFromEuler( e );
		camera.updateMatrixWorld();
		sky.update( dt, t, camera );
		if ( outside ) { SF.update( t, game.options.motion ); drawSight(); }
		if ( mode === 'throttle' ) $( 'modeRead' ).innerHTML = throttleReadout( game.leverValue ).map( ( [ k, v ] ) => `<div><span class="lbl">${ k }</span> ${ v }</div>` ).join( '' );
		S.reticle.visible = mode !== 'aim'; // at the glass the screen's reticle takes over
		S.reticle.scale.setScalar( 1 + ( game.options.motion ? 0 : 0.04 * Math.sin( t * 3 ) ) );
		// cards turning over on the board, and the board's outline when a card has waited too long
		for ( const c of Object.values( S.cards ) ) {

			if ( c.flip === c.flipGoal ) continue;
			c.flip += Math.sign( c.flipGoal - c.flip ) * Math.min( Math.abs( c.flipGoal - c.flip ), dt / 0.45 );
			c.group.rotation.y = - Math.PI / 2 + Math.PI * c.flip * c.flip * ( 3 - 2 * c.flip );

		}

		for ( const c of Object.values( S.cards ) ) if ( c.pop < 1 ) { c.pop = Math.min( 1, c.pop + dt / 0.35 ); c.group.scale.setScalar( 0.6 + 0.4 * c.pop ); }
		if ( S.boardOutline.visible ) S.mats.outline.level.value = game.options.motion ? 2.5 : 1.6 + 1.2 * ( 0.5 + 0.5 * Math.sin( t * 5 ) );
		game.audio.updateListener( camera );

		// --- use prompt
		target = active && ! mode ? findTarget() : null;
		const pr = $( 'prompt' );
		if ( target && ! touch.recentTouch ) { pr.innerHTML = `<kbd>E</kbd>Use · ${ target.label }`; pr.style.display = 'block'; } else pr.style.display = 'none';
		if ( ! mode ) touch.setUse( active && target ? target.label : null );

		pipeline.render();
		debug.frames ++;

		// --- perf, the in-play safety net (Daughter), HUD
		fpsAcc += dt; fpsN ++;
		if ( fpsAcc > 0.5 ) { fpsShow = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
		if ( auto && playing && ! benchmarking && ! busy ) {

			if ( fpsShow > 0 && fpsShow < 30 ) lowSince += dt; else lowSince = 0;
			if ( lowSince > 4 ) {

				lowSince = 0;
				const T = TIERS[ tierKey ];
				if ( renderScale - 0.1 >= T.minScale - 1e-6 ) { renderScale -= 0.1; applySize(); }
				else if ( ORDER.indexOf( tierKey ) > 0 ) setTier( ORDER[ ORDER.indexOf( tierKey ) - 1 ] );

			}

		}

		hudT -= dt;
		if ( hudT < 0 ) {

			hudT = 0.25;
			$( 'tierInfo' ).textContent = `${ TIERS[ tierKey ].label }${ auto ? ' (auto)' : '' } · ${ backendName }`;
			$( 'perfInfo' ).textContent = `${ fpsShow.toFixed( 0 ) } fps · scale ${ renderScale.toFixed( 2 ) }`;

		}

	}

	// ---------------------------------------------------------------- outside (Stop 4): the visor and the sighting marks

	const WALK_OUT = K.game.stop4.walk_speed_m_per_s;
	let sight = []; // the sighting tool's marks: [{ dir: [x, y, z], label }]
	const svgNS = 'http://www.w3.org/2000/svg', sightSvg = $( 'sightSvg' ), pv = new THREE.Vector3(), cdir = new THREE.Vector3();
	function screenOf( d ) {

		camera.getWorldDirection( cdir );
		if ( cdir.x * d[ 0 ] + cdir.y * d[ 1 ] + cdir.z * d[ 2 ] < 0.05 ) return null;
		pv.set( d[ 0 ], d[ 1 ], d[ 2 ] ).multiplyScalar( 500 ).add( camera.position ).project( camera );
		return [ ( pv.x + 1 ) / 2 * innerWidth, ( 1 - pv.y ) / 2 * innerHeight ];

	}

	function drawSight() {

		if ( ! sight.length ) { if ( sightSvg.childElementCount ) sightSvg.replaceChildren(); return; }
		const parts = [];
		if ( sight.length === 2 ) {

			// the arc between the marks, drawn through the directions between them
			const a = new THREE.Vector3( ...sight[ 0 ].dir ), b = new THREE.Vector3( ...sight[ 1 ].dir ), pts = [];
			for ( let i = 0; i <= 24; i ++ ) { const d = a.clone().lerp( b, i / 24 ).normalize(); const p = screenOf( d.toArray() ); if ( p ) pts.push( p.map( v => v.toFixed( 1 ) ).join( ',' ) ); }
			if ( pts.length > 1 ) parts.push( `<polyline points="${ pts.join( ' ' ) }" fill="none" stroke="rgba(255,211,138,.85)" stroke-width="2" stroke-dasharray="7 5"/>` );

		}

		for ( const m of sight ) {

			const p = screenOf( m.dir );
			if ( p ) parts.push( `<circle cx="${ p[ 0 ].toFixed( 1 ) }" cy="${ p[ 1 ].toFixed( 1 ) }" r="16" fill="none" stroke="#ffd38a" stroke-width="2"/><text x="${ ( p[ 0 ] + 20 ).toFixed( 1 ) }" y="${ ( p[ 1 ] - 12 ).toFixed( 1 ) }" fill="#ffd38a" font-size="14">${ m.label }</text>` );

		}

		sightSvg.innerHTML = parts.join( '' );

	}

	const hemiBase = S.lights.hemi.intensity;
	async function goOutside() {

		await view.fade( 0, 0.6 );
		leaveMode();
		outside = true;
		SF.group.visible = true;
		sky.show( 'stop4out' );
		S.lights.hemi.intensity = 0.04; // no air to scatter light: the shadows are black
		S.lights.sun.visible = false;
		player.pos.copy( SF.spawn.pos ); player.yaw = SF.spawn.yaw; player.pitch = 0.05;
		$( 'visor' ).hidden = false;
		await view.fade( 1, 0.9 );

	}

	async function comeInside() {

		await view.fade( 0, 0.6 );
		leaveMode();
		outside = false;
		SF.group.visible = false;
		SF.hideScoop();
		sight = []; drawSight();
		const w = sky.show( game.G.beat );
		if ( w ) S.setStarlight( w.star );
		S.lights.hemi.intensity = hemiBase;
		$( 'visor' ).hidden = true;
		spawnAt( 'airlock' );
		await view.fade( 1, 0.9 );

	}

	// a container in the hand: its name on a tag
	function drawSampleLabel( canvas, label ) {

		const x = canvas.getContext( '2d' ), W = canvas.width, H = canvas.height;
		x.clearRect( 0, 0, W, H );
		x.fillStyle = '#5a6168'; x.fillRect( W * 0.2, H * 0.12, W * 0.6, H * 0.62 );
		x.fillStyle = '#c9a23a'; x.fillRect( W * 0.2, H * 0.3, W * 0.6, H * 0.08 );
		x.fillStyle = '#f3efe4'; x.fillRect( 0, H * 0.78, W, H * 0.22 );
		x.fillStyle = '#1d2226'; x.textAlign = 'center'; x.font = '600 40px sans-serif';
		x.fillText( label.toUpperCase(), W / 2, H * 0.9, W - 20 );

	}

	// ---------------------------------------------------------------- the view interface (src/game.js)

	let markFor = null;
	const view = {
		name: '3D',
		showBeat( key, spawn ) {

			leaveMode();
			const w = sky.show( key );
			if ( w ) S.setStarlight( w.star );
			S.lights.bridgeLight.intensity = S.lights.bridgeLight.userData.base * ( key === 'departure' ? 0.35 : 1 ); // lights low at departure
			spawnAt( spawn );
			S.beat = key; S.setShelf( key );

		},
		// the throttle and the sky at speed (Departure), and the window as the instrument (Stop 1)
		setSpeed( beta ) { sky.setSpeed( beta ); S.setLever( beta / CRUISE ); },
		throttle() { if ( playing ) enterMode( 'throttle' ); },
		throttleDone() { setTimeout( () => { if ( mode === 'throttle' ) leaveMode(); }, 1300 ); },
		aim() { if ( playing ) enterMode( 'aim' ); },
		burn( goal ) { sky.burn( goal ); },
		setPlume( v ) { sky.setPlume( v ); },
		flash( dirArr, dist, strength ) { sky.flash( dirArr, dist, strength ); },
		setPulse( v ) { sky.setPulse( v ); },
		prepare( key ) { sky.prepare( key ); },
		drawClocks( text ) { drawClocks( S.clockCanvas, text ); S.clockTex.needsUpdate = true; },
		drawReserve( units, total ) { drawGauge( S.gaugeCanvas, units, total ); S.gaugeTex.needsUpdate = true; },
		drawBoard( question, pinned ) { drawBoard( S.boardCanvas, question, pinned ); S.boardTex.needsUpdate = true; },
		showCards( cards, { pinned } = {} ) {

			const shown = new Set( cards.map( c => c.stop ) );
			for ( const [ stop, c ] of Object.entries( S.cards ) ) {

				const card = cards.find( k => k.stop === + stop );
				if ( card && ! c.drawn ) { for ( const side of [ 'front', 'back' ] ) { const face = c.faces[ side ]; drawCard( face.canvas, card, side, () => { face.tex.needsUpdate = true; } ); face.tex.needsUpdate = true; } c.drawn = true; }
				if ( ! card ) { c.drawn = false; c.flip = c.flipGoal = 0; c.group.rotation.y = - Math.PI / 2; }
				c.group.visible = shown.has( + stop );
				c.pop = + stop === pinned ? 0 : 1;
				if ( c.pop === 1 ) c.group.scale.setScalar( 1 );

			}

		},
		holdCard( card ) {

			handCard.visible = !! card;
			if ( card ) { drawCard( handCanvas, card, 'front', () => { handTex.needsUpdate = true; } ); handTex.needsUpdate = true; }

		},
		// a container: on the probe bay's drop mark, in the student's hand, or put away (null)
		showSample( at, label ) {

			S.setBayItem( at === 'bay' ? label : null );
			S.outlineThing( 'bayItem', false );
			if ( at === 'hand' ) { drawSampleLabel( handCanvas, label ); handTex.needsUpdate = true; handCard.visible = true; } else if ( ! game.G.cardReady ) handCard.visible = false;

		},
		flipCard( stop, back ) { const c = S.cards[ stop ]; if ( c ) c.flipGoal = back ? 1 : 0; },
		outline( target, on ) {

			if ( target === 'board' ) S.boardOutline.visible = on;
			if ( target === 'throttle' ) S.outlineLever( on );
			if ( target === 'carry' ) { const smp = game.G.sample; S.outlineThing( 'bayItem', on && smp?.at === 'bay' ); if ( smp?.dest ) S.outlineThing( smp.dest, on && smp.at === 'hand' ); if ( ! on ) for ( const id of [ 'gcms', 'nmr', 'polarimeter' ] ) S.outlineThing( id, false ); }
			const MARKS = { star: [ STOP1.star.dir, 2.6 ], basin: [ STOP1.basins[ 0 ].dir, 2 ], moon: [ STOP2.moon.dir, 2.2 ], basin3: [ STOP3.basinDirs[ 0 ], 4 ], arcs: [ STOP5.hole, 3 ] };
			if ( MARKS[ target ] ) { if ( on ) { sky.mark( ...MARKS[ target ] ); markFor = target; } else if ( markFor === target ) { sky.mark( null ); markFor = null; } }

		},
		fade( to, s ) { return tween( v => { U.fade.value = v; }, U.fade.value, to, s * 1000 ); },
		// the walk at Stop 4
		goOutside, comeInside,
		get outside() { return outside; },
		visor( text ) { $( 'visorText' ).textContent = text || ''; },
		setStation( id, state ) { SF.setStation( id, state ); },
		dropScoop( seconds, height ) { SF.dropScoop( seconds, height ); },
		/** the suit's thrusters carry the student to a post (a hands-on action left for 30 s) */
		async moveTo( id ) { await view.fade( 0, 0.4 ); player.pos.copy( SF.stationPos( id ) ); player.pitch = - 0.2; await view.fade( 1, 0.5 ); },
		sightMarks( list ) { sight = list; drawSight(); },
		enter() { playing = true; touch.show( true ); lock(); },
		leave() { leaveMode(); unlockQuiet(); touch.show( false ); touch.reset(); for ( const k in keys ) keys[ k ] = false; },
		hud( on ) { for ( const id of [ 'hudTR', 'cross' ] ) $( id ).hidden = ! on; if ( ! on ) $( 'prompt' ).style.display = 'none'; },
		pauseInfo() { return `graphics ${ TIERS[ tierKey ].label }${ auto ? ' (auto)' : '' }, ${ backendName }`; }
	};

	// ---------------------------------------------------------------- go

	// the tier: ?tier= first; then a tier the student chose by hand last time (it is saved with the game); else Auto
	const capped = k => ( ! isWebGPU && ( k === 'ultra' || k === 'high' ) ) ? 'medium' : k;
	const savedTier = game.saved?.tier;
	let startKey = isWebGPU ? 'high' : 'medium';
	if ( TIERS[ params.get( 'tier' ) ] ) { startKey = capped( params.get( 'tier' ) ); auto = false; } else if ( savedTier && ! savedTier.auto && TIERS[ savedTier.key ] ) { startKey = capped( savedTier.key ); auto = false; }

	await setTier( startKey );
	renderer.setAnimationLoop( frame );
	if ( auto ) runBenchmark( true );
	else { benchDone = true; startReady(); $( 'status' ).textContent = `Backend: ${ backendName } · ${ TIERS[ tierKey ].label } (${ params.get( 'tier' ) ? 'chosen in the URL' : 'chosen last time' })`; }

	Object.assign( debug, { artReady, surfaceReady, propsReady, S, SF, sky, handCard, player, enterMode, leaveMode, fire, aim, walkable, roomAt, spawnAt, setTier, TIERS, renderer, camera, scene, U, use: id => game.use( id ), step: ( n = 1 ) => { for ( let i = 0; i < n; i ++ ) frame(); } } );
	// live values (Object.assign would copy a getter's value once, so these are defined as getters)
	Object.defineProperties( debug, { art: { get: () => artRooms }, tier: { get: () => tierKey }, auto: { get: () => auto }, target: { get: () => target }, mode: { get: () => mode } } );
	view.debug = debug;
	return view;

}
