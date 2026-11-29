// Build step 4 check, in the browser: Stop 2, the plume moon (handoff section 8), the testing milestone.
//
//   3D, seed 0      a wrong period, a thin plume, the wait of one orbit (1 unit, 34.5 h on both clocks), a clean pass,
//                   the cartridge carried by hand, misses on the grain prompts, a wrong compound, card 2, Cassini
//   Flat, seed 42   a wrong period, and the noisy spectra read as they are: every peak under 10% lost, "not visible"
//                   and "cannot tell" accepted where the molecular ion is lost, and all three grains still named
//   Flat, seed 2211 the right period, a clean pass, and the carry left to finish by itself after 30 s
//
//   cd game && npm run test:step4

import { readData, checker, startBrowser, open as openPage, G, text, visible, advance } from './lib.mjs';
import { STOP2, STILLS, norm, cross, dot } from '../src/skygeo.js';

const V = readData( 'seed_vectors.json' );
const F = readData( 'feedback.json' );
const SCRIPT = readData( 'script.json' );
const MS = readData( 'mass_spectra.json' ).compounds;
const K = readData( 'constants.json' );
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const open = ( ctx, query ) => openPage( ctx, BASE + query );
const sleep = ms => new Promise( r => setTimeout( r, ms ) );
const near = ( a, b, tol ) => Math.abs( a - b ) <= tol;
const st = page => page.evaluate( () => window.__game.game.beat.state );
const logOf = page => page.evaluate( () => window.__game.G.log.map( e => ( { kind: e.kind, text: e.text, given: e.given, ok: e.ok, spent: e.spent } ) ) );
const GRAIN = { A: 'methyl_butanoate', B: 'propylbenzene', C: 'butan-1-amine' };
const fill = ( t, v ) => t.replace( /\{\{(\w+)\}\}/g, ( a, k ) => k in v ? String( v[ k ] ) : a );

// answer one prompt of grain g (the panel must be open on the GC-MS)
const sec = g => `#panel section.grain[data-grain="${ g }"]`;
async function typeIn( page, g, value ) { const ins = await page.$$( `${ sec( g ) } .numq input.num:not([disabled])` ); await ins[ 0 ].fill( String( value ) ); await ins[ 0 ].press( 'Enter' ); await sleep( 700 ); }
async function pick( page, g, label ) { await page.click( `${ sec( g ) } .mc .choice:not([disabled]):text-is("${ label }")` ); await sleep( 700 ); }
const lastFeedback = async ( page, g ) => ( await page.$$eval( `${ sec( g ) } .feedback`, f => f.map( x => x.textContent ) ) ).pop();

async function toStop2( page ) {

	await page.click( '#btnStart' ); await sleep( 500 );
	await advance( page ); await advance( page );
	if ( ( await G( page ) ).beat !== 'stop2' ) throw new Error( 'did not reach Stop 2' );

}

try {

	// ================================================================ 3D, seed 0
	{

		const m = V.missions[ '0' ];
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=0' );
		await toStop2( page );
		await page.waitForFunction( () => /Briefing for the gas giant/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 60000 } );
		ok( 'radio A4 plays on arrival at the gas giant', true );
		ok( 'Stop 2 starts with the period', ( await text( page, '#objective' ) ) === F.stop2.objective.period );
		await page.evaluate( () => window.__game.game.use( 'window' ) );
		ok( 'the probe cannot be sent before the pass is booked', ( await text( page, '#toast' ) ) === F.stop2.aim.need_period );

		// the period, with a number in seconds turned back, then a wrong one that books the pass
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		ok( 'the period prompt gives a, M and G', ( await text( page, '#panelBody' ) ).includes( 'Orbit radius a = 250,000 km. Giant\'s mass M = 6.0 × 10²⁶ kg.' ) );
		await page.fill( '#panel input.num', String( m.stop2.period_s ) ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'a period in seconds is turned back without counting', ( await text( page, '#panel .feedback' ) ) === F.stop2.period.seconds && ! ( await st( page ) ).period.done );
		await page.fill( '#panel input.num', '40' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'a period of 40 h books the pass', ( await text( page, '#panel .feedback' ) ) === 'Pass booked with a period of 40 h. Now aim the probe at the moon, through the observation window.' );
		await page.keyboard.press( 'Escape' );

		// the aim: the giant is not the target; the moon sends the probe
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( - 1.6, 1.65, - 6 ); d.player.yaw = Math.PI / 2; d.player.pitch = 0; } );
		await sleep( 400 );
		await page.keyboard.press( 'KeyE' ); await sleep( 400 );
		const point = d => page.evaluate( d => { const a = window.__game.view.debug.aim; a.yaw = Math.atan2( - d[ 0 ], - d[ 2 ] ); a.pitch = Math.asin( d[ 1 ] ); }, d );
		ok( 'the window starts on the moon', await page.evaluate( () => window.__game.view.debug.mode ) === 'aim' );
		await point( STOP2.giant.dir ); await sleep( 300 ); await page.keyboard.press( 'KeyE' ); await sleep( 200 );
		ok( 'the giant is not the target', ( await text( page, '#toast' ) ) === F.stop2.aim.giant );
		await point( STOP2.moon.dir ); await sleep( 300 ); await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		ok( 'the moon sends the probe', ( await st( page ) ).launched );
		ok( 'with the wrong period the plume in the window is thin', await page.evaluate( () => window.__game.view.debug.sky.plume ) < 0.3 );
		await page.waitForFunction( () => document.getElementById( 'panelTitle' ).textContent === 'Probe camera' && ! document.getElementById( 'panel' ).hidden, null, { timeout: 20000 } );
		ok( 'the pass plays on the probe camera', await visible( page, '#panel canvas.still' ) );
		await sleep( 3000 );
		await page.evaluate( () => window.__game.game.beat.debug.skipPass() );
		await sleep( 500 );
		ok( 'the thin plume gives a low count', ( await st( page ) ).pass.total === K.game.stop2.grains_thin_pass );
		await page.evaluate( () => window.__game.game.use( 'probes' ) );
		ok( 'the probe console says the plume was thin, with the period worked out', ( await text( page, '#panelBody' ) ).includes( SCRIPT.console_lines.find( l => l.id === 'stop2.thin_plume' ).text.replace( '{stop2.wait_one_orbit_h|1}', m.stop2.wait_one_orbit_h.toFixed( 1 ) ) ) );

		// wait one orbit: 1 unit and 34.5 h on both clocks, then a clean pass
		const c0 = await G( page );
		await page.click( '#panel [data-act="wait"]' );
		await page.waitForFunction( () => window.__game.game.beat.state.pass && ! window.__game.G.busy && window.__game.game.beat.state.pass.thick, null, { timeout: 20000 } );
		const c1 = await G( page );
		ok( 'waiting one orbit spends 1 unit', c1.reserve === 5 && ( await logOf( page ) ).some( e => e.kind === 'mistake' && e.text === 'Period outside its accepted range' && e.spent ) );
		const hours = h => h / ( 365.25 * 24 );
		ok( 'and puts one period on both clocks', near( c1.earth - c0.earth, hours( m.stop2.wait_one_orbit_h ), hours( 0.1 ) ) && near( c1.ship - c0.ship, hours( m.stop2.wait_one_orbit_h ), hours( 0.1 ) ) );
		await page.evaluate( () => window.__game.game.beat.debug.skipPass() );
		await sleep( 400 );
		ok( 'the clean pass gives the full count', ( await st( page ) ).pass.total === K.game.stop2.grains_clean_pass );

		// the carry: take the cartridge in the bay, try the wrong instrument, seat it in the GC-MS
		ok( 'the cartridge waits in the probe bay', await page.evaluate( () => window.__game.G.sample?.at === 'bay' && window.__game.view.debug.S.interact.some( i => i.kind === 'pickup' && i.enabled ) ) );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) );
		ok( 'the GC-MS says its inlet is empty', ( await text( page, '#toast' ) ) === 'The GC-MS inlet is empty. The collector cartridge is in the probe bay.' );
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( 0, 1.65, 2.4 ); d.player.yaw = Math.PI; d.player.pitch = - 0.6; } );
		await sleep( 500 );
		ok( 'in the bay the prompt offers the cartridge', ( await page.evaluate( () => window.__game.view.debug.target?.label ) ) === 'Take the collector cartridge' );
		await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		ok( 'E takes it into the hand', await page.evaluate( () => window.__game.G.sample?.at === 'hand' && window.__game.view.debug.handCard.visible ) );
		await page.evaluate( () => window.__game.game.use( 'nmr' ) );
		ok( 'the NMR does not take it', ( await text( page, '#toast' ) ) === 'The collector cartridge goes in the GC-MS inlet.' );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) ); await sleep( 300 );
		ok( 'the GC-MS seats it', ( await st( page ) ).loaded && ( await G( page ) ).reserve === 5 );

		// the grains, in this student's order
		await page.evaluate( () => window.__game.game.use( 'gcms' ) ); await sleep( 400 );
		ok( 'three grains, in this student\'s order, with clean spectra', ( await page.$$eval( '#panel section.grain', s => s.map( x => x.dataset.grain ) ) ).join() === m.order[ 'stop2.grains' ].join() && ! ( await page.$( '#panel .chart line.noise' ) ) );
		const A = MS[ GRAIN.A ];
		await typeIn( page, 'A', 43 );
		ok( 'a wrong molecular ion gets the feedback', ( await lastFeedback( page, 'A' ) ) === F.stop2.grains.ion_feedback );
		await typeIn( page, 'A', 87 );
		ok( 'the second miss gives the worked answer', ( await lastFeedback( page, 'A' ) ) === fill( F.stop2.grains.ion_worked, { M: 102, pct: A.molecular_ion_percent } ) );
		await pick( page, 'A', 'Odd' );
		ok( 'odd for an even mass is crossed out', ( await lastFeedback( page, 'A' ) ) === '102 is even.' );
		await pick( page, 'A', 'Even' );
		await typeIn( page, 'A', 43 );
		const namesA = m.order[ 'stop2.grainA' ].map( k => MS[ k ].name );
		ok( 'the compounds for grain A come in this student\'s order', ( await page.$$eval( `${ sec( 'A' ) } .mc:last-of-type .choice`, b => b.map( x => x.textContent ) ) ).join() === namesA.join() );
		await pick( page, 'A', 'Propyl ethanoate' );
		ok( 'a wrong compound shows the peak that rules it out', ( await lastFeedback( page, 'A' ) ) === 'Propyl ethanoate also peaks at 43, with 61 and 73, but its 74 is only 0.5% and it has no 71. Here 74 is 77% and 71 is 55%.' );
		ok( 'and re-running the grain spends 1 unit', ( await G( page ) ).reserve === 4 );
		await pick( page, 'A', 'Methyl butanoate' );
		for ( const g of [ 'B', 'C' ] ) {

			const c = MS[ GRAIN[ g ] ];
			await typeIn( page, g, c.molecular_ion_mz );
			await pick( page, g, c.molecular_ion_mz % 2 ? 'Odd' : 'Even' );
			await typeIn( page, g, c.tallest_peak_mz );
			await pick( page, g, c.name );

		}

		ok( 'butan-1-amine is named by its odd mass and its peak at 30', ( await lastFeedback( page, 'C' ) ) === F.stop2.grains.reasons[ 'butan-1-amine' ] );
		await page.waitForFunction( () => window.__game.G.cardReady === 2, null, { timeout: 20000 } );
		ok( 'all three grains named: card 2 comes out', true );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		ok( 'pinning card 2 brings up the Cassini card', ( await text( page, '#panelTitle' ) ) === SCRIPT.mission_cards.find( c => c.id === 'stop2.cassini' ).title );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the burn back', ( await text( page, '#objective' ) ) === F.stop2.objective.transfer );
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		await page.click( '#panel [data-act="go"]' );
		await page.waitForFunction( () => window.__game.G.beat === 'stop3' && ! window.__game.G.busy, null, { timeout: 30000 } );
		ok( 'the burn goes on to Stop 3, saved with 4 units and cards 1 and 2', await page.evaluate( () => { const s = JSON.parse( localStorage.getItem( 'triplet.v1' ) ).checkpoint; return s.beat === 'stop3' && s.reserve === 4 && s.cards.join() === '1,2'; } ) );
		ok( 'no errors on the page (3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Flat, seed 42: the noisy spectra
	{

		const m = V.missions[ '42' ];
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=42' );
		await toStop2( page );
		await page.click( '#flat [data-console="nav"]' );
		await page.fill( '#panel input.num', String( m.stop2.accept_period_h[ 1 ] + 3 ) ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="window"]' );
		const box = await page.$eval( '#panel canvas.still', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cw: c.width, ch: c.height }; } );
		const sp = STILLS.stop2, f = sp.center, r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f ), focal = ( box.cw / 2 ) / Math.tan( sp.halfFovDeg * Math.PI / 180 );
		const at = d => { const z = dot( d, f ); return [ box.x + ( box.cw / 2 + dot( d, r ) / z * focal ) * box.w / box.cw, box.y + ( box.ch / 2 - dot( d, u ) / z * focal ) * box.h / box.ch ]; };
		await page.mouse.click( ...at( STOP2.moon.dir ) ); await sleep( 300 );
		ok( 'Flat: clicking the moon on the still sends the probe', ( await st( page ) ).launched );
		await page.waitForFunction( () => window.__game.game.beat.state.pass, null, { timeout: 10000 } );
		await page.evaluate( () => window.__game.game.beat.debug.skipPass() ); await sleep( 300 );
		await page.evaluate( () => window.__game.game.use( 'probes' ) );
		await page.click( '#panel [data-act="noisy"]' ); await sleep( 300 );
		ok( 'Flat: reading the noisy spectra spends nothing, and is logged', ( await G( page ) ).reserve === 6 && ( await logOf( page ) ).some( e => e.kind === 'mistake' && e.text === 'Period outside its accepted range' && e.spent === false ) );
		ok( 'Flat: the cartridge is one Load sample button', await visible( page, '#flatLoad' ) && ( await text( page, '#flatLoad' ) ) === 'Load sample: the collector cartridge' );
		await page.click( '#flatLoad' ); await sleep( 300 );
		await page.click( '#flat [data-console="gcms"]' ); await sleep( 300 );
		const sticks = g => page.$$eval( `${ sec( g ) } .chart line.st`, l => l.length );
		for ( const g of [ 'A', 'B', 'C' ] ) ok( `Flat: grain ${ g } shows only its peaks of 10% or more`, ( await sticks( g ) ) === MS[ GRAIN[ g ] ].peaks.filter( p => p[ 1 ] >= 10 ).length );
		ok( 'Flat: the noise floor is drawn', ( await page.$$( '#panel .chart line.noise' ) ).length > 50 );
		// A and C lose their molecular ion; B keeps it
		await page.click( `${ sec( 'A' ) } .numq button.choice:text-is("Not visible")` ); await sleep( 700 );
		ok( 'Flat: "not visible" is right for grain A', ( await lastFeedback( page, 'A' ) ) === fill( F.stop2.grains.ion_right_lost, { pct: MS[ GRAIN.A ].molecular_ion_percent } ) );
		await pick( page, 'A', 'Cannot tell' );
		ok( 'Flat: "cannot tell" is right for grain A\'s mass', ( await page.$eval( `${ sec( 'A' ) } .mc .choice:text-is("Cannot tell")`, b => b.classList.contains( 'right' ) ) ) );
		await typeIn( page, 'A', 43 );
		await pick( page, 'A', 'Methyl butanoate' );
		await page.click( `${ sec( 'B' ) } .numq button.choice:text-is("Not visible")` ); await sleep( 700 );
		ok( 'Flat: grain B\'s molecular ion is still visible, so "not visible" is a miss', ( await lastFeedback( page, 'B' ) ) === F.stop2.grains.ion_visible );
		await typeIn( page, 'B', 120 ); await pick( page, 'B', 'Even' ); await typeIn( page, 'B', 91 ); await pick( page, 'B', 'Propylbenzene' );
		await page.click( `${ sec( 'C' ) } .numq button.choice:text-is("Not visible")` ); await sleep( 700 );
		await pick( page, 'C', 'Cannot tell' );
		await typeIn( page, 'C', 30 );
		await pick( page, 'C', 'Butan-1-amine' );
		await page.waitForFunction( () => window.__game.G.cardReady === 2, null, { timeout: 20000 } );
		ok( 'Flat: all three grains can still be named from the noisy spectra, at no cost', ( await G( page ) ).reserve === 6 );
		await page.click( '#flatPin' ); await sleep( 300 );
		ok( 'Flat: card 2 is pinned; the board list grows', ( await page.$$eval( '#flatBoard li', l => l.length ) ) === 3 );
		ok( 'no errors on the page (Flat, seed 42)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Flat, seed 2211: the right period, and the 30 s carry
	{

		const m = V.missions[ '2211' ];
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=2211' );
		await toStop2( page );
		await page.click( '#flat [data-console="nav"]' );
		await page.fill( '#panel input.num', String( m.stop2.period_h ) ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'Flat: this student\'s period is the one booked', ( await st( page ) ).periodOk === true );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the window is outlined for the moon', await page.$eval( '#flat [data-console="window"]', b => b.classList.contains( 'outlined' ) ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) );
		ok( 'Flat: after 30 s the probe goes by itself', ( await st( page ) ).launched );
		await page.waitForFunction( () => window.__game.game.beat.state.pass, null, { timeout: 10000 } );
		await page.evaluate( () => window.__game.game.beat.debug.skipPass() ); await sleep( 300 );
		ok( 'Flat: the right period gives a clean pass straight away', ( await st( page ) ).pass.thick && ( await G( page ) ).reserve === 6 );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the Load sample button is outlined', await page.$eval( '#flatLoad', b => b.classList.contains( 'outlined' ) ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) );
		ok( 'Flat: after 30 s the cartridge loads itself', ( await st( page ) ).loaded && ! ( await visible( page, '#flatLoad' ) ) );
		ok( 'no errors on the page (Flat, seed 2211)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 12 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
