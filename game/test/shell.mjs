// Build step 1 check: the shell boots with the tiers, the graybox ship, the two clocks and saving at every beat,
// with touch walking, the Flat fallback and no controller code. It starts its own Vite dev server and drives
// Chromium through Playwright (installed with the browser, not a dependency of the game).
//
//   cd game && npm run test:shell
//
// Headless Chromium has no WebGPU, so this covers the WebGL 2 path, Flat mode and the logic both share. The WebGPU
// tiers (High and Ultra) need a check in a real browser, as Daughter's were.

import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';

const require = createRequire( import.meta.url );
const { chromium } = require( 'playwright' );
const HERE = path.dirname( fileURLToPath( import.meta.url ) );
const ROOT = path.join( HERE, '..' );
const K = JSON.parse( readFileSync( path.join( ROOT, '..', 'data', 'constants.json' ), 'utf8' ) );

const results = [];
const ok = ( name, pass, detail = '' ) => { results.push( { pass: !! pass, name, detail: String( detail ) } ); console.log( `${ pass ? 'ok  ' : 'FAIL' } ${ name }${ detail !== '' ? '  (' + detail + ')' : '' }` ); };
const near = ( a, b, tol ) => Math.abs( a - b ) <= tol;

// the reference leg (seed 0): Earth's clock 12.0 / 0.90 yr, the ship's √(1 − 0.90²) of it
const LEG_LY = K.per_student.leg_light_years.reference, BETA = K.game.cruise_speed_c;
const EARTH_LEG = LEG_LY / BETA, SHIP_LEG = EARTH_LEG * Math.sqrt( 1 - BETA * BETA );
const BEATS = [ 'departure', 'stop1', 'stop2', 'stop3', 'stop4', 'stop5', 'return' ];
const SLACK = 600 / ( 365.25 * 86400 ); // the clocks tick in real time; allow ten minutes of play, in years

const server = await createServer( { root: ROOT, logLevel: 'error', server: { port: 5199, strictPort: false, host: '127.0.0.1' } } );
await server.listen();
const BASE = server.resolvedUrls.local[ 0 ];
const browser = await chromium.launch( { args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] } );

// every page records errors and any use of a controller
const WATCH = () => {

	window.__padCalls = 0; window.__padListeners = [];
	if ( navigator.getGamepads ) { const g = navigator.getGamepads.bind( navigator ); navigator.getGamepads = () => { window.__padCalls ++; return g(); }; }
	const add = EventTarget.prototype.addEventListener;
	EventTarget.prototype.addEventListener = function ( type, ...rest ) { if ( /gamepad/i.test( type ) ) window.__padListeners.push( type ); return add.call( this, type, ...rest ); };

};

async function open( ctx, query ) {

	const page = await ctx.newPage();
	page.errors = [];
	page.on( 'pageerror', e => page.errors.push( e.message ) );
	page.on( 'console', m => { if ( m.type() === 'error' && ! /favicon|audio\/radio|404/.test( m.text() ) ) page.errors.push( m.text() ); } );
	await page.addInitScript( WATCH );
	await page.goto( BASE + query, { waitUntil: 'load' } );
	await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
	return page;

}

const G = page => page.evaluate( () => { const g = window.__game.G; return { beat: g.beat, reserve: g.reserve, earth: g.clocks.earthYr, ship: g.clocks.shipYr, busy: g.busy, cards: g.cards.length, log: g.log.length }; } );
const saved = page => page.evaluate( () => { try { return JSON.parse( localStorage.getItem( 'triplet.v1' ) ); } catch ( e ) { return 'blocked'; } } );
const text = ( page, sel ) => page.$eval( sel, e => e.textContent.trim() );
const visible = ( page, sel ) => page.$eval( sel, e => ! e.hidden && getComputedStyle( e ).display !== 'none' );

// go on to the next beat through the navigation console's graybox button, as a student would
async function advance( page ) {

	await page.evaluate( () => window.__game.game.use( 'nav' ) );
	await page.waitForSelector( '#panel:not([hidden]) .actions .primary' );
	const before = ( await G( page ) ).beat;
	await page.click( '#panel .actions .primary' );
	await page.waitForFunction( b => window.__game.G.beat !== b && ! window.__game.G.busy, before, { timeout: 30000 } );
	await page.waitForTimeout( 1200 ); // the fade back in

}

try {

	// ================================================================ 3D on WebGL 2, Auto tier
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 720 } } );
		const page = await open( ctx, '?fresh' );
		const status = await text( page, '#status' );
		ok( 'boots on the WebGL 2 fallback', /WebGL 2/.test( status ), status );
		const tiers = await page.$$eval( '#tierBarTitle button', bs => bs.map( b => ( { t: b.textContent, d: b.disabled } ) ) );
		ok( 'tier buttons Auto, Ultra, High, Medium, Low on the title', tiers.map( t => t.t ).join() === 'Auto,Ultra,High,Medium,Low', tiers.map( t => t.t ).join() );
		ok( 'WebGL 2 is capped at Medium', tiers.filter( t => t.d ).map( t => t.t ).join() === 'Ultra,High' );
		ok( 'the automatic check settles on a tier before Start unlocks', /fps measured|could not measure/.test( status ), status );
		const tier = await page.evaluate( () => window.__game.view.debug.tier );
		ok( 'Auto never goes above Medium on WebGL 2', [ 'low', 'medium' ].includes( tier ), tier );
		ok( 'title hides the HUD and the clocks', ! ( await visible( page, '#hudClocks' ) ) && ! ( await visible( page, '#hudTL' ) ) );
		ok( 'no Continue button with ?fresh', ! ( await visible( page, '#btnContinue' ) ) );
		ok( 'the mission question is on the title screen, from data/script.json', ( await text( page, '#titleQuestion' ) ) === JSON.parse( readFileSync( path.join( ROOT, '..', 'data', 'script.json' ), 'utf8' ) ).mission_question );
		await page.fill( '#nameInput', 'A Student' );
		await page.click( '#btnStart' );
		await page.waitForTimeout( 2500 );
		let g = await G( page );
		ok( 'Start begins at Departure', g.beat === 'departure', g.beat );
		ok( 'reserve starts at 6 units', g.reserve === K.game.reserve_units, g.reserve );
		ok( 'the two clocks are on screen', await visible( page, '#hudClocks' ) );
		ok( 'the ship clock shows its rate with "(no unit)"', /rate 1\.000 \(no unit\)/.test( await text( page, '#ckShipRate' ) ) );
		const cap = await text( page, '#captions' );
		ok( 'radio A1 plays with its caption', /You are go for departure/.test( cap ), cap.slice( 0, 60 ) );
		let s = await saved( page );
		ok( 'saved at the start of Departure', s?.checkpoint?.beat === 'departure' && s.checkpoint.reserve === 6 && s.checkpoint.clocks );
		ok( 'the saved game holds the tier', s?.checkpoint?.tier?.key && typeof s.checkpoint.tier.auto === 'boolean', JSON.stringify( s?.checkpoint?.tier ) );
		ok( 'the name stays on this device, with the save', s?.checkpoint?.name === 'A Student' );
		const t0 = ( await G( page ) ).earth;
		await page.waitForTimeout( 2000 );
		const t1 = ( await G( page ) ).earth;
		ok( 'the clocks tick in real time', t1 > t0 );
		const wall = await page.evaluate( () => window.__game.view.debug.S.clockMeshes.length );
		ok( 'both clocks hang on a wall in every room (4 rooms)', wall === 4, wall );

		// walking with the keyboard
		const p0 = await page.evaluate( () => window.__game.view.debug.player.pos.toArray() );
		await page.keyboard.down( 'KeyW' ); await page.waitForTimeout( 900 ); await page.keyboard.up( 'KeyW' );
		const p1 = await page.evaluate( () => window.__game.view.debug.player.pos.toArray() );
		ok( 'W walks forward', p1[ 2 ] < p0[ 2 ] - 0.3, `${ p0[ 2 ].toFixed( 2 ) } -> ${ p1[ 2 ].toFixed( 2 ) }` );
		// every room is reachable on foot, and the walls hold
		const reach = await page.evaluate( () => { const d = window.__game.view.debug; return [ [ 0, - 13 ], [ 0, - 6 + 1.5 ], [ 0, 2 ], [ 5, 3 ], [ 0, - 11 ], [ 0, - 1 ], [ 3.5, 3 ] ].every( ( [ x, z ] ) => d.walkable( x, z ) ) && ! d.walkable( - 5, - 6 ) && ! d.walkable( 0, - 18 ); } );
		ok( 'bridge, lab, probe bay and airlock join up, and the walls hold', reach );
		// using a console with E
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( 0, 1.65, - 12.4 ); d.player.yaw = 0; d.player.pitch = - 0.25; } );
		await page.waitForTimeout( 500 );
		const tgt = await page.evaluate( () => window.__game.view.debug.target?.id );
		await page.keyboard.press( 'KeyE' );
		await page.waitForTimeout( 300 );
		ok( 'E uses the console in view (the throttle, a stub until step 3)', tgt === 'throttle' && await visible( page, '#panel' ), tgt );
		await page.keyboard.press( 'Escape' );
		ok( 'Esc closes the console', ! ( await visible( page, '#panel' ) ) );

		// every beat: advance, check the clocks, reload, Continue, check it resumes at the start of that beat
		for ( let i = 1; i < BEATS.length; i ++ ) {

			await advance( page );
			g = await G( page );
			s = await saved( page );
			const legsDone = i >= 6 ? 2 : 1;
			ok( `go on to ${ BEATS[ i ] }`, g.beat === BEATS[ i ], g.beat );
			ok( `${ BEATS[ i ] }: clocks after ${ legsDone } leg(s): Earth ${ ( EARTH_LEG * legsDone ).toFixed( 2 ) } yr, ship ${ ( SHIP_LEG * legsDone ).toFixed( 2 ) } yr`, near( g.earth, EARTH_LEG * legsDone, SLACK ) && near( g.ship, SHIP_LEG * legsDone, SLACK ), `${ g.earth.toFixed( 4 ) }, ${ g.ship.toFixed( 4 ) }` );
			ok( `${ BEATS[ i ] }: saved at its start`, s.checkpoint.beat === BEATS[ i ] && near( s.checkpoint.clocks.earthYr, g.earth, SLACK ) );
			await page.goto( BASE, { waitUntil: 'load' } ); // a reload, without ?fresh
			await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
			const cont = await text( page, '#btnContinue' );
			ok( `${ BEATS[ i ] }: after a reload, Continue names it`, await visible( page, '#btnContinue' ) && cont.includes( { stop1: 'Stop 1', stop2: 'Stop 2', stop3: 'Stop 3', stop4: 'Stop 4', stop5: 'Stop 5', return: 'Return' }[ BEATS[ i ] ] ), cont );
			ok( `${ BEATS[ i ] }: a tier chosen by Auto is checked again, not reused`, ( await text( page, '#status' ) ).includes( 'measured' ) || ( await text( page, '#status' ) ).includes( 'could not' ) );
			await page.click( '#btnContinue' );
			await page.waitForTimeout( 1500 );
			const r = await G( page );
			ok( `${ BEATS[ i ] }: Continue resumes at its start with the saved clocks and reserve`, r.beat === BEATS[ i ] && near( r.earth, s.checkpoint.clocks.earthYr, SLACK ) && r.reserve === s.checkpoint.reserve, `${ r.beat } ${ r.earth.toFixed( 4 ) }` );

		}

		// the pause screen and "Restart this stop"
		await page.evaluate( () => window.__game.game.showPause() );
		ok( 'the pause screen shows the beat, the reserve and the tier', /Return: Return and debrief · reserve 6 of 6 units · graphics/.test( await text( page, '#pauseInfo' ) ), await text( page, '#pauseInfo' ) );
		ok( 'the pause screen has the tier buttons', ( await page.$$( '#tierBarPause button' ) ).length === 5 );
		await page.click( '#btnRestartBeat' );
		await page.waitForTimeout( 500 );
		ok( 'Restart this stop goes back to its start', ( await G( page ) ).beat === 'return' && ! ( await visible( page, '#pause' ) ) );
		// choosing a tier by hand is remembered with the save
		await page.evaluate( () => window.__game.game.showPause() );
		await page.click( '#tierBarPause button[data-tier="low"]' );
		await page.waitForTimeout( 800 );
		await page.click( '#btnResume' );
		await page.goto( BASE, { waitUntil: 'load' } );
		await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
		ok( 'a tier chosen by hand is kept after a reload', ( await page.evaluate( () => window.__game.view.debug.tier ) ) === 'low' && /chosen last time/.test( await text( page, '#status' ) ), await text( page, '#status' ) );
		ok( 'no errors on the page (3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		ok( 'nothing reads a controller (3D)', await page.evaluate( () => window.__padCalls === 0 && window.__padListeners.length === 0 ) );
		await ctx.close();

	}

	// ================================================================ storage blocked, as it can be inside the D2L iframe
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 720 } } );
		await ctx.addInitScript( () => { Object.defineProperty( window, 'localStorage', { get() { throw new DOMException( 'blocked', 'SecurityError' ); } } ); } );
		const page = await open( ctx, '?tier=low' );
		await page.click( '#btnStart' );
		await page.waitForTimeout( 1000 );
		await advance( page );
		const g = await G( page );
		ok( 'with storage blocked the game still runs and goes on', g.beat === 'stop1' );
		await page.evaluate( () => window.__game.game.showPause() );
		ok( 'the pause screen says progress is not being saved', /not letting the game save/.test( await text( page, '#pauseSave' ) ) );
		await page.click( '#btnRestartBeat' );
		ok( 'Restart this stop works from memory', ( await G( page ) ).beat === 'stop1' );
		ok( 'no errors on the page (storage blocked)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Flat mode: no 3D at all
	{

		const ctx = await browser.newContext( { viewport: { width: 1024, height: 768 } } );
		const page = await open( ctx, '?fresh&flat' );
		ok( 'Flat mode starts with no WebGL canvas', ( await page.$( 'canvas#view' ) ) === null );
		await page.click( '#btnStart' );
		await page.waitForTimeout( 800 );
		ok( 'Flat mode shows the deck plan and the clocks', await visible( page, '#flat' ) && await visible( page, '#hudClocks' ) );
		const ids = await page.$$eval( '#flat [data-console]', bs => bs.map( b => b.dataset.console ) );
		const all = ( await import( path.join( ROOT, 'src', 'consoles.js' ) ) ).CONSOLES.map( c => c.id );
		ok( 'every console of the 3D ship is in Flat mode', all.every( id => ids.includes( id ) ), `${ ids.length } of ${ all.length }` );
		ok( 'Flat mode shows the reserve and the board', /6 of 6 units/.test( await text( page, '#flatReserve' ) ) && ( await text( page, '#flatBoard' ) ).includes( 'work of life' ) );
		await page.click( '#flat [data-console="nav"]' );
		await page.click( '#panel .actions .primary' );
		await page.waitForFunction( () => window.__game.G.beat === 'stop1' && ! window.__game.G.busy, null, { timeout: 30000 } );
		const g = await G( page );
		ok( 'Flat mode goes on through the same navigation console, with the same clocks', near( g.earth, EARTH_LEG, SLACK ) && near( g.ship, SHIP_LEG, SLACK ) );
		ok( 'Flat mode saves at the start of the stop', ( await saved( page ) ).checkpoint.beat === 'stop1' );
		ok( 'Flat mode shows what the window shows', /rocky planet/.test( await text( page, '#flatWindow' ) ) );
		ok( 'no errors on the page (Flat)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ touch: the stick walks, a drag looks, Use uses
	{

		const ctx = await browser.newContext( { viewport: { width: 900, height: 600 }, hasTouch: true, isMobile: true } );
		const page = await open( ctx, '?fresh&tier=low' );
		await page.tap( '#btnStart' );
		await page.waitForTimeout( 1200 );
		ok( 'on a touch screen the stick and Pause appear in play', await visible( page, '#stick' ) && await visible( page, '#touchPause' ) );
		const cdp = await ctx.newCDPSession( page );
		const touch = ( type, x, y ) => cdp.send( 'Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [ { x, y } ] } );
		const box = await page.$eval( '#stick', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } );
		const p0 = await page.evaluate( () => window.__game.view.debug.player.pos.toArray() );
		await touch( 'touchStart', box.x, box.y ); await touch( 'touchMove', box.x, box.y - 40 );
		await page.waitForTimeout( 900 );
		await touch( 'touchEnd' );
		const p1 = await page.evaluate( () => window.__game.view.debug.player.pos.toArray() );
		ok( 'pushing the stick up walks forward', p1[ 2 ] < p0[ 2 ] - 0.3, `${ p0[ 2 ].toFixed( 2 ) } -> ${ p1[ 2 ].toFixed( 2 ) }` );
		const y0 = await page.evaluate( () => window.__game.view.debug.player.yaw );
		await touch( 'touchStart', 600, 300 ); await touch( 'touchMove', 560, 300 ); await touch( 'touchMove', 520, 300 ); await touch( 'touchEnd' );
		await page.waitForTimeout( 200 );
		const y1 = await page.evaluate( () => window.__game.view.debug.player.yaw );
		ok( 'dragging on the view turns to look', y1 > y0 + 0.1, `${ y0.toFixed( 2 ) } -> ${ y1.toFixed( 2 ) }` );
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( 0, 1.65, - 12.4 ); d.player.yaw = 0; d.player.pitch = - 0.25; } );
		await page.waitForTimeout( 500 );
		ok( 'the Use button names what is in view', /Use · Throttle/.test( await text( page, '#touchUse' ) ) && await visible( page, '#touchUse' ) );
		await page.tap( '#touchUse' );
		await page.waitForTimeout( 300 );
		ok( 'tapping Use opens the console', await visible( page, '#panel' ) );
		await page.tap( '#panelClose' );
		await page.tap( '#touchPause' );
		ok( 'the Pause button pauses', await visible( page, '#pause' ) );
		ok( 'no errors on the page (touch)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		ok( 'nothing reads a controller (touch)', await page.evaluate( () => window.__padCalls === 0 && window.__padListeners.length === 0 ) );
		await ctx.close();

	}

	// ================================================================ the source: no controller code at all (handoff rule 2)
	{

		const src = path.join( ROOT, 'src' );
		const hits = readdirSync( src ).filter( f => /gamepad/i.test( readFileSync( path.join( src, f ), 'utf8' ) ) );
		ok( 'no file in game/src mentions a gamepad', hits.length === 0, hits.join( ', ' ) );

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' )[ 0 ] );

} finally {

	await browser.close();
	await server.close();

}

const failed = results.filter( r => ! r.pass );
console.log( `\n${ results.length - failed.length } of ${ results.length } checks passed.` );
process.exit( failed.length ? 1 : 0 );
