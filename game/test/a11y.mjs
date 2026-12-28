// Accessibility (WCAG 2.1 AA), in headless Chromium.
//
//   1. axe       axe-core (a dev tool, not shipped) finds nothing to fix, at levels A and AA and in its best practices,
//                on every screen: the title in 3D and in Flat mode, the 3D view, and in Flat mode every console's panel
//                at every beat of a whole mission (seed 0), the pause screen with the mission log, the debrief, and the
//                pre-flight briefing on a desktop and on a phone
//   2. Flat      the keyboard and screen-reader way to play is a choice under Graphics, remembered with the save, with
//                a way back to 3D; the 3D view says so to a screen reader; the selected tier is announced
//   3. keyboard  a mission started and played with the keys alone: Tab, Enter and Escape; focus stays in a panel while
//                it is open and goes back to the console that opened it; the pause screen takes focus and gives it
//                back; the window's target is aimed at with the arrow keys and Enter
//   4. charts    the IR and mass-spectrum charts read out with the keys what the mouse reads on hover, and say in
//                words what is printed on them
//   5. reflow    nothing wider than a 320 px screen (WCAG 1.4.10): the title, the deck, a panel and the pause screen
//   6. motion    reduced motion follows the system's setting until the student chooses
//
//   cd game && npm run test:a11y

import { createRequire } from 'node:module';
import { checker, startBrowser, open as openPage, advance, saved } from './lib.mjs';
import { STILLS, STOP1, norm, cross, dot } from '../src/skygeo.js';

const require = createRequire( import.meta.url );
const AXE = require.resolve( 'axe-core/axe.min.js' );
const TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice' ];
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const open = ( ctx, query ) => openPage( ctx, BASE + query );
const sleep = ms => new Promise( r => setTimeout( r, ms ) );
const active = page => page.evaluate( () => { const a = document.activeElement; return { id: a?.id || '', console: a?.dataset?.console || '', tag: a?.tagName || '', inPanel: !! a?.closest( '#panel' ), inPause: !! a?.closest( '#pause' ) }; } );

/** axe's findings on a part of the page, as "rule: where" lines */
async function axe( page, context = 'body' ) {

	if ( ! await page.evaluate( () => !! window.axe ) ) await page.addScriptTag( { path: AXE } );
	return page.evaluate( async ( [ ctx, tags ] ) => {

		const r = await window.axe.run( ctx, { runOnly: { type: 'tag', values: tags } } );
		return r.violations.map( v => `${ v.id }: ${ v.nodes.slice( 0, 2 ).map( n => n.target.join( ' ' ) ).join( ', ' ) }` );

	}, [ context, TAGS ] );

}

/** press Tab (or Shift+Tab) until the test holds, at most n times */
async function tabTo( page, test, { n = 40, back = false } = {} ) {

	for ( let i = 0; i < n; i ++ ) {

		if ( await page.evaluate( test ) ) return true;
		await page.keyboard.press( back ? 'Shift+Tab' : 'Tab' );

	}

	return page.evaluate( test );

}

try {

	// ================================================================ 1. axe on every screen
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&flat&seed=0' );
		ok( 'axe: the title screen in Flat mode', ( await axe( page ) ).length === 0, ( await axe( page ) ).join( ' | ' ) );
		await page.click( '#btnStart' ); await sleep( 1500 );
		ok( 'axe: the deck plan', ( await axe( page ) ).length === 0, ( await axe( page ) ).join( ' | ' ) );
		const panels = [], pauses = [], bad = [];
		for ( const beat of [ 'departure', 'stop1', 'stop2', 'stop3', 'stop4', 'stop5', 'return' ] ) {

			for ( const id of await page.$$eval( '#flat [data-console]', bs => bs.map( b => b.dataset.console ) ) ) {

				if ( id === 'board' && beat === 'return' ) continue; // the verdict: kept for the end
				await page.click( `#flat [data-console="${ id }"]` ).catch( () => {} );
				await sleep( 200 );
				if ( ! await page.$eval( '#panel', p => ! p.hidden ) ) continue;
				panels.push( `${ beat }/${ id }` );
				for ( const v of await axe( page, '#panel' ) ) bad.push( `${ beat }/${ id } ${ v }` );
				await page.keyboard.press( 'Escape' ); await sleep( 100 );

			}

			await page.evaluate( () => window.__game.game.showPause() );
			await page.click( '#btnLog' );
			pauses.push( beat );
			for ( const v of await axe( page, '#pause' ) ) bad.push( `${ beat }/pause ${ v }` );
			await page.click( '#btnResume' );
			if ( beat !== 'return' ) await advance( page );

		}

		ok( `axe: every console's panel at every beat of a whole mission (${ panels.length } panels)`, bad.length === 0 && panels.length > 80, bad.slice( 0, 3 ).join( ' | ' ) );
		ok( `axe: the pause screen with the mission log, at all seven beats`, pauses.length === 7 && ! bad.some( b => b.includes( '/pause' ) ) );
		await page.evaluate( () => window.__game.game.beat.debug.solve() );
		await page.waitForFunction( () => document.querySelector( '#panel:not([hidden])' )?.dataset.id === 'debrief', null, { timeout: 30000 } );
		ok( 'axe: the debrief, with the log and the completion code', ( await axe( page, '#panel' ) ).length === 0, ( await axe( page, '#panel' ) ).join( ' | ' ) );
		await ctx.close();

		const c3 = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const p3 = await open( c3, '?fresh&tier=low&seed=0' );
		ok( 'axe: the title screen in 3D', ( await axe( p3 ) ).length === 0, ( await axe( p3 ) ).join( ' | ' ) );
		await p3.click( '#btnStart' ); await sleep( 2000 );
		ok( 'axe: the 3D view while playing', ( await axe( p3 ) ).length === 0, ( await axe( p3 ) ).join( ' | ' ) );
		await c3.close();

		for ( const [ name, vp ] of [ [ 'a desktop', { width: 1280, height: 800 } ], [ 'a 375 px phone', { width: 375, height: 740 } ] ] ) {

			const cb = await browser.newContext( { viewport: vp } );
			const pb = await cb.newPage();
			await pb.goto( BASE + 'prelab/index.html', { waitUntil: 'load' } );
			ok( `axe: the pre-flight briefing on ${ name }`, ( await axe( pb ) ).length === 0, ( await axe( pb ) ).join( ' | ' ) );
			await cb.close();

		}

	}

	// ================================================================ 2. Flat mode as a choice, and back
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&tier=low' );
		const pressed = await page.$$eval( '#tierBarTitle button', bs => bs.map( b => [ b.dataset.tier, b.getAttribute( 'aria-pressed' ) ] ) );
		ok( '3D: the Graphics buttons say which tier is chosen (aria-pressed), one at a time', pressed.filter( p => p[ 1 ] === 'true' ).length === 1 && pressed.filter( p => p[ 0 ] !== 'flat' ).every( p => p[ 1 ] === 'true' || p[ 1 ] === 'false' ), JSON.stringify( pressed ) );
		ok( '3D: the view tells a screen reader that Flat mode is the keyboard\'s way', await page.$eval( '#view', c => c.getAttribute( 'role' ) === 'img' && /Flat under Graphics/.test( c.getAttribute( 'aria-label' ) ) ) );
		ok( '3D: the title screen says so too', /Keyboard alone, or a screen reader: choose Flat under Graphics/.test( await page.textContent( '#title' ) ) );
		ok( '3D: Graphics offers Flat (no 3D)', await page.$( '#tierBarTitle [data-tier="flat"]' ) !== null );
		await Promise.all( [ page.waitForNavigation( { waitUntil: 'load' } ), page.click( '#tierBarTitle [data-tier="flat"]' ) ] );
		await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
		ok( 'choosing Flat reloads the game in Flat mode', await page.evaluate( () => document.body.classList.contains( 'flatmode' ) && ! document.getElementById( 'view' ) && /flat/.test( location.search ) ) );
		await page.goto( BASE, { waitUntil: 'load' } );
		await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
		ok( 'the choice is remembered: the game opens in Flat mode again with nothing in the address', await page.evaluate( () => document.body.classList.contains( 'flatmode' ) ) && ( await saved( page ) )?.options?.flat === true );
		ok( 'Flat: its button shows as chosen', await page.$eval( '#tierBarTitle [data-tier="flat"]', b => b.getAttribute( 'aria-pressed' ) === 'true' ) );
		await Promise.all( [ page.waitForNavigation( { waitUntil: 'load' } ), page.click( '#tierBarTitle [data-tier="3d"]' ) ] );
		await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
		ok( 'and 3D takes it back to the 3D view, remembered too', await page.evaluate( () => ! document.body.classList.contains( 'flatmode' ) && !! document.getElementById( 'view' ) ) && ( await saved( page ) )?.options?.flat === false );
		await ctx.close();

	}

	// ================================================================ 3. the keys alone
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&flat&seed=0' );
		ok( 'keys: Tab reaches the name field', await tabTo( page, () => document.activeElement?.id === 'nameInput' ) );
		await page.keyboard.type( 'Ada' );
		ok( 'keys: and the Start button', await tabTo( page, () => document.activeElement?.id === 'btnStart' ) );
		await page.keyboard.press( 'Enter' ); await sleep( 1500 );
		ok( 'keys: Enter starts the mission', await page.evaluate( () => window.__game.G.playing && document.getElementById( 'title' ).hidden ) );
		await sleep( 300 );
		const clear = () => page.evaluate( () => { const hud = document.getElementById( 'hudTL' ).getBoundingClientRect().bottom, a = document.activeElement; return { deck: document.querySelector( '#flat .deck' ).getBoundingClientRect().top >= hud, focus: a === document.body || a.getBoundingClientRect().top >= hud || a.classList.contains( 'deck' ) }; } );
		ok( 'keys: the deck plan takes focus and sits clear of the HUD, not scrolled under it', ( await clear() ).deck && ( await active( page ) ).tag === 'DIV' );
		ok( 'keys: Tab reaches a console on the deck plan', await tabTo( page, () => document.activeElement?.dataset?.console === 'nav' ) );
		ok( 'keys: the focused console is not hidden under the HUD (WCAG 2.4.11)', ( await clear() ).focus && ( await clear() ).deck );
		await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'keys: Enter opens its panel, with focus inside it', await page.$eval( '#panel', p => ! p.hidden ) && ( await active( page ) ).inPanel );
		let inside = true;
		for ( let i = 0; i < 24; i ++ ) { await page.keyboard.press( 'Tab' ); inside &&= ( await active( page ) ).inPanel; }
		for ( let i = 0; i < 24; i ++ ) { await page.keyboard.press( 'Shift+Tab' ); inside &&= ( await active( page ) ).inPanel; }
		ok( 'keys: Tab and Shift+Tab stay inside the open panel', inside );
		await page.keyboard.press( 'Escape' ); await sleep( 150 );
		ok( 'keys: Escape closes it, and focus goes back to the console that opened it', await page.$eval( '#panel', p => p.hidden ) && ( await active( page ) ).console === 'nav' );
		ok( 'keys: Shift+Tab reaches the Pause button', await tabTo( page, () => document.activeElement?.id === 'flatPause', { back: true } ) );
		await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'keys: the pause screen is a dialog, and Resume takes focus', await page.$eval( '#pause', p => ! p.hidden && p.getAttribute( 'role' ) === 'dialog' ) && ( await active( page ) ).id === 'btnResume' );
		inside = true;
		for ( let i = 0; i < 16; i ++ ) { await page.keyboard.press( 'Tab' ); inside &&= ( await active( page ) ).inPause; }
		ok( 'keys: Tab stays inside the pause screen', inside );
		await tabTo( page, () => document.activeElement?.id === 'btnLog' );
		await page.keyboard.press( 'Enter' ); await sleep( 100 );
		ok( 'keys: the mission log\'s entries scroll in a box that takes focus', await page.$eval( '#pauseLog .logscroll', e => e.tabIndex === 0 && e.getAttribute( 'role' ) === 'region' && !! e.getAttribute( 'aria-label' ) ) );
		await tabTo( page, () => document.activeElement?.id === 'btnResume' );
		await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'keys: Resume gives focus back to the Pause button', await page.$eval( '#pause', p => p.hidden ) && ( await active( page ) ).id === 'flatPause' );

		// the window at Stop 1: the star, aimed at with the arrow keys and Enter
		await advance( page );
		await tabTo( page, () => document.activeElement?.dataset?.console === 'window' );
		await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'keys: the window\'s picture takes focus, and says how to aim', await tabTo( page, () => document.activeElement?.matches?.( '#panel canvas.still' ) ) && /Arrow keys move the sight/.test( await page.$eval( '#panel canvas.still', c => c.getAttribute( 'aria-label' ) ) ) );
		ok( 'keys: the sight shows on the picture while it has focus', await page.$eval( '#panel .keysight', s => ! s.hidden ) );
		const size = await page.$eval( '#panel canvas.still', c => [ c.width, c.height ] );
		const f = STILLS.stop1.center, r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f ), focal = ( size[ 0 ] / 2 ) / Math.tan( STILLS.stop1.halfFovDeg * Math.PI / 180 );
		const d = STOP1.star.dir, z = dot( d, f ), tx = size[ 0 ] / 2 + dot( d, r ) / z * focal, ty = size[ 1 ] / 2 - dot( d, u ) / z * focal;
		for ( const [ delta, plus, minus ] of [ [ tx - size[ 0 ] / 2, 'ArrowRight', 'ArrowLeft' ], [ ty - size[ 1 ] / 2, 'ArrowDown', 'ArrowUp' ] ] ) {

			const key = delta > 0 ? plus : minus, big = Math.floor( Math.abs( delta ) / 40 ), small = Math.round( ( Math.abs( delta ) - big * 40 ) / 8 );
			for ( let i = 0; i < big; i ++ ) await page.keyboard.press( 'Shift+' + key );
			for ( let i = 0; i < small; i ++ ) await page.keyboard.press( key );

		}

		const at = await page.$eval( '#panel .keysight', s => [ + s.dataset.x, + s.dataset.y ] );
		ok( 'keys: the arrow keys move the sight onto the star', Math.hypot( at[ 0 ] - tx, at[ 1 ] - ty ) <= 6, `${ at } vs ${ tx.toFixed( 0 ) },${ ty.toFixed( 0 ) }` );
		await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'keys: Enter aims there and takes the star\'s light, as a click does', await page.evaluate( () => window.__game.game.beat.state.star ) );
		ok( 'keys: no errors on the page', page.errors.length === 0, page.errors.slice( 0, 2 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ 4. the charts read with the keys
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&flat&seed=0' );
		await page.evaluate( async () => {

			const S = await import( '/src/spectra.js' );
			const box = id => { const d = document.createElement( 'div' ); d.id = id; document.getElementById( 'main' ).append( d ); return d; };
			S.irChart( box( 'irT' ), { label: 'Test IR' } ).draw( [ [ 1715, 0.8, 20 ], [ 2950, 0.5, 30 ] ], [ [ 1715, '1715' ] ] );
			S.msChart( box( 'msT' ), { peaks: [ [ 43, 100 ], [ 58, 25 ], [ 15, 10 ] ], label: 'Test MS' } );
			S.stretchChart( box( 'stT' ), { received: [ 2400, 2200, 1300 ], rest: [ 3026.44, 2850.2, 1601.38 ], snapF: 0.8 } );
			window.__T = S.irTransmittance;

		} );
		const val = sel => page.$eval( sel, e => [ + e.getAttribute( 'aria-valuenow' ), e.getAttribute( 'aria-valuetext' ), e.querySelector( '.read' )?.textContent || '' ] );
		ok( 'IR chart: a slider with a label that gives its axes and the number printed on it', await page.$eval( '#irT', e => e.getAttribute( 'role' ) === 'slider' && e.tabIndex === 0 && /% transmittance against wavenumber, 4000 to 600 cm⁻¹; marked at 1715 cm⁻¹/.test( e.getAttribute( 'aria-label' ) ) ) );
		await page.focus( '#irT' );
		ok( 'IR chart: focus puts the cursor on the first band', ( await val( '#irT' ) )[ 0 ] === 2950 );
		await page.keyboard.press( 'PageDown' );
		const T1715 = Math.round( await page.evaluate( () => window.__T( [ [ 1715, 0.8, 20 ], [ 2950, 0.5, 30 ] ], 1715 ) ) );
		let v = await val( '#irT' );
		ok( 'IR chart: Page Down jumps to the next band, read as the hover readout reads it', v[ 0 ] === 1715 && v[ 1 ] === `1715 per centimetre, ${ T1715 } percent transmittance` && v[ 2 ] === `1715 cm⁻¹ · ${ T1715 } %T`, v.join( ' / ' ) );
		await page.keyboard.press( 'ArrowLeft' ); const a = ( await val( '#irT' ) )[ 0 ];
		await page.keyboard.press( 'Shift+ArrowLeft' ); const b = ( await val( '#irT' ) )[ 0 ];
		await page.keyboard.press( 'End' ); const c = ( await val( '#irT' ) )[ 0 ];
		ok( 'IR chart: the arrows step 10 cm⁻¹ (100 with Shift), leftward to higher wavenumber; End goes to the end', a === 1725 && b === 1825 && c === 600, `${ a } ${ b } ${ c }` );
		ok( 'IR chart: the cursor goes when the chart loses focus', await page.evaluate( () => { document.getElementById( 'irT' ).blur(); return document.querySelector( '#irT .cross' ).getAttribute( 'visibility' ) === 'hidden'; } ) );
		ok( 'mass spectrum: a slider whose label names its labelled peaks', await page.$eval( '#msT', e => e.getAttribute( 'role' ) === 'slider' && /labelled at m\/z 43, 58/.test( e.getAttribute( 'aria-label' ) ) ) );
		await page.focus( '#msT' );
		v = await val( '#msT' );
		ok( 'mass spectrum: focus reads the tallest peak', v[ 0 ] === 43 && v[ 1 ] === 'm/z 43, 100 percent of the tallest peak' && v[ 2 ] === 'm/z 43 · 100%', v.join( ' / ' ) );
		await page.keyboard.press( 'ArrowRight' ); const n1 = ( await val( '#msT' ) )[ 0 ];
		await page.keyboard.press( 'Home' ); const n2 = ( await val( '#msT' ) )[ 0 ];
		ok( 'mass spectrum: the arrows step from peak to peak, Home to the first', n1 === 58 && n2 === 15, `${ n1 } ${ n2 }` );
		ok( 'the stretch chart stays one slider (its IR chart adds no second one)', await page.$$eval( '#stT [role="slider"]', s => s.length ) === 1 && /^The received IR spectrum/.test( await page.$eval( '#stT [role="slider"]', e => e.getAttribute( 'aria-label' ) ) ) );
		await ctx.close();

	}

	// ================================================================ 5. reflow at 320 px, and 6. reduced motion
	{

		const ctx = await browser.newContext( { viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' } );
		const page = await open( ctx, '?fresh&flat&seed=0' );
		const fits = sel => page.$eval( sel, e => e.scrollWidth <= e.clientWidth + 1 );
		ok( '320 px: the title screen fits, with no sideways scrolling', await fits( '#title' ) );
		ok( 'reduced motion starts on when the system asks for it', await page.$eval( '#optMotion', b => b.checked ) );
		await page.click( '#btnStart' ); await sleep( 1500 );
		ok( '320 px: the deck plan fits', await fits( '#flat' ) );
		let all = true;
		for ( const id of [ 'nav', 'throttle', 'comms', 'board' ] ) { await page.click( `#flat [data-console="${ id }"]` ); await sleep( 200 ); all &&= await fits( '#panel' ); await page.keyboard.press( 'Escape' ); }
		ok( '320 px: the panels fit (navigation, throttle, comms, board)', all );
		await page.evaluate( () => window.__game.game.showPause() ); await page.click( '#btnLog' );
		ok( '320 px: the pause screen with the mission log fits', await fits( '#pause' ) );
		await ctx.close();

		const c2 = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const p2 = await open( c2, '?fresh&flat' );
		ok( 'reduced motion starts off when the system does not ask for it', ! await p2.$eval( '#optMotion', b => b.checked ) );
		await c2.close();

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 8 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
