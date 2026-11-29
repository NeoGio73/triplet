// Shared by the browser tests: a Vite dev server, headless Chromium through Playwright (installed with the browser,
// not a dependency of the game), and helpers that drive the game the way a student would.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';

const require = createRequire( import.meta.url );

export const ROOT = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
export const readData = f => JSON.parse( readFileSync( path.join( ROOT, '..', 'data', f ), 'utf8' ) );

export function checker() {

	const results = [];
	const ok = ( name, pass, detail = '' ) => { results.push( { pass: !! pass, name } ); console.log( `${ pass ? 'ok  ' : 'FAIL' } ${ name }${ detail !== '' ? '  (' + detail + ')' : '' }` ); };
	const finish = () => { const failed = results.filter( r => ! r.pass ).length; console.log( `\n${ results.length - failed } of ${ results.length } checks passed.` ); return failed; };
	return { ok, finish };

}

export async function startBrowser() {

	// Playwright is loaded here, not at the top, so the link check (which only needs Node) runs without it
	const { chromium } = require( 'playwright' );
	// no file watching and no hot reload: an edit made while the tests run must not reload the page under them
	const server = await createServer( { root: ROOT, logLevel: 'error', server: { port: 5199, strictPort: false, host: '127.0.0.1', hmr: false, watch: { ignored: [ '**/*' ] } } } );
	await server.listen();
	const base = server.resolvedUrls.local[ 0 ];
	const browser = await chromium.launch( { args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] } );
	return { base, browser, async close() { await browser.close(); await server.close(); } };

}

// every page records errors and any use of a controller
const WATCH = () => {

	window.__padCalls = 0; window.__padListeners = [];
	if ( navigator.getGamepads ) { const g = navigator.getGamepads.bind( navigator ); navigator.getGamepads = () => { window.__padCalls ++; return g(); }; }
	const add = EventTarget.prototype.addEventListener;
	EventTarget.prototype.addEventListener = function ( type, ...rest ) { if ( /gamepad/i.test( type ) ) window.__padListeners.push( type ); return add.call( this, type, ...rest ); };

};

export async function open( ctx, url ) {

	const page = await ctx.newPage();
	page.errors = [];
	page.on( 'pageerror', e => page.errors.push( e.message ) );
	page.on( 'console', m => { if ( m.type() === 'error' && ! /favicon|audio\/radio|404/.test( m.text() ) ) page.errors.push( m.text() ); } );
	await page.addInitScript( WATCH );
	await page.goto( url, { waitUntil: 'load' } );
	await ready( page );
	return page;

}

export const ready = page => page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );

export const G = page => page.evaluate( () => { const g = window.__game.G; return { seed: g.seed, beat: g.beat, reserve: g.reserve, earth: g.clocks.earthYr, ship: g.clocks.shipYr, busy: g.busy, cards: g.cards.slice(), cardReady: g.cardReady, log: g.log.length }; } );
export const saved = page => page.evaluate( () => { try { return JSON.parse( localStorage.getItem( 'triplet.v1' ) ); } catch ( e ) { return 'blocked'; } } );
export const text = ( page, sel ) => page.$eval( sel, e => e.textContent.trim() );
export const visible = ( page, sel ) => page.$eval( sel, e => ! e.hidden && getComputedStyle( e ).display !== 'none' );

// the stops whose tasks are built: the tests of other steps play them through with the right answers
export const PLAYED = { stop1: 1, stop2: 2, stop3: 3, stop4: 4, stop5: 5 };

/** Open the navigation console and return which graybox button it offers: 'finish' (a stop's card) or 'go'. */
export async function navAction( page ) {

	await page.evaluate( () => window.__game.game.use( 'nav' ) );
	await page.waitForSelector( '#panel:not([hidden]) .actions .primary' );
	return page.getAttribute( '#panel .actions .primary', 'data-act' );

}

/** Finish the current stop through the graybox button: its card comes out into the student's hand. */
export async function finishStop( page ) {

	if ( PLAYED[ ( await G( page ) ).beat ] ) { // a stop with its tasks: play them through
		await page.evaluate( () => window.__game.game.beat.debug.solve() );
		await page.waitForFunction( () => window.__game.G.cardReady !== null, null, { timeout: 30000 } );
		return;
	}

	if ( await navAction( page ) !== 'finish' ) throw new Error( 'no stop to finish here' );
	await page.click( '#panel .actions .primary' );
	await page.waitForFunction( () => window.__game.G.cardReady !== null );

}

/** Go on to the next beat as a student would: at a stop, finish it and pin its card at the board first.
 *  Departure and Stop 1 have their tasks (build step 3): they are played through with the right answers. */
export async function advance( page, { factor = null } = {} ) {

	const beat = ( await G( page ) ).beat;
	if ( beat === 'departure' ) {

		await page.evaluate( () => window.__game.game.beat.debug.solve() );
		await page.waitForFunction( () => window.__game.G.beat === 'stop1' && ! window.__game.G.busy, null, { timeout: 30000 } );
		await page.waitForTimeout( 1200 );
		return;

	}

	const stop = PLAYED[ beat ];
	if ( stop && ! ( await G( page ) ).cards.includes( stop ) ) {

		await page.evaluate( f => window.__game.game.beat.debug.solve( { factor: f } ), factor );
		await page.waitForFunction( s => window.__game.G.cardReady === s, stop, { timeout: 30000 } );
		await page.evaluate( () => window.__game.game.use( 'board' ) ); // pins the card; its mission card opens
		await page.waitForFunction( () => window.__game.G.cardReady === null );

	}

	let act = await navAction( page );
	if ( act === 'finish' ) {

		await page.click( '#panel .actions .primary' );
		await page.waitForFunction( () => window.__game.G.cardReady !== null );
		await page.evaluate( () => window.__game.game.use( 'board' ) ); // using the board pins the card in hand
		await page.waitForFunction( () => window.__game.G.cardReady === null );
		act = await navAction( page );

	}

	const before = ( await G( page ) ).beat;
	await page.click( '#panel .actions .primary' );
	await page.waitForFunction( b => window.__game.G.beat !== b && ! window.__game.G.busy, before, { timeout: 30000 } );
	await page.waitForTimeout( 1200 ); // the fade back in

}
