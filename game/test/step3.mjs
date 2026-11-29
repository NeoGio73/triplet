// Build step 3 check, in the browser: Departure (the throttle, the sky at speed, the ship-clock question, the cruise)
// and Stop 1 (comms, aiming twice through the window, the first look, the drag, the factor, the speed, the compound,
// the insertion burn, card 1, the Webb card, the transfer). 3D on WebGL 2 with seed 0 plays it by hand with the
// mistakes the handoff lists; Flat mode with seed 42 plays the twins and lets every hands-on action finish by itself.
//
//   cd game && npm run test:step3
//
// Numbers are compared with data/seed_vectors.json and words with data/feedback.json and data/script.json.

import { readData, checker, startBrowser, open as openPage, G, text, visible, advance } from './lib.mjs';
import { STOP1, STILLS, norm, cross, dot } from '../src/skygeo.js';

const V = readData( 'seed_vectors.json' );
const F = readData( 'feedback.json' );
const SCRIPT = readData( 'script.json' );
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const open = ( ctx, query ) => openPage( ctx, BASE + query );
const near = ( a, b, tol ) => Math.abs( a - b ) <= tol;
const sleep = ms => new Promise( r => setTimeout( r, ms ) );
const st = page => page.evaluate( () => ( { ...window.__game.game.beat.state, reserve: window.__game.G.reserve } ) );
const logOf = page => page.evaluate( () => window.__game.G.log.map( e => ( { kind: e.kind, text: e.text, given: e.given, ok: e.ok, spent: e.spent } ) ) );
const feedbacks = page => page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) );
async function answerNumber( page, index, value ) { const inputs = await page.$$( '#panel .numq input.num' ); await inputs[ index ].fill( String( value ) ); await inputs[ index ].press( 'Enter' ); await sleep( 200 ); }

try {

	// ================================================================ 3D, seed 0: everything by hand
	{

		const m = V.missions[ '0' ], fixed = V.fixed;
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 720 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=0' );
		await page.click( '#btnStart' ); await sleep( 1000 );

		// ---- Departure: the throttle
		ok( 'Departure asks for the throttle first', ( await text( page, '#objective' ) ) === F.departure.objective.throttle );
		ok( 'the bridge lights are low at departure', await page.evaluate( () => { const l = window.__game.view.debug.S.lights.bridgeLight; return l.intensity < l.userData.base * 0.5; } ) );
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( 0, 1.65, - 12.6 ); d.player.yaw = 0; d.player.pitch = - 0.3; } );
		await sleep( 500 );
		await page.keyboard.press( 'KeyE' ); await sleep( 400 );
		ok( 'E at the throttle takes the lever (the view stays on the bow window)', await page.evaluate( () => window.__game.view.debug.mode ) === 'throttle' && await visible( page, '#modeHud' ) );
		await page.keyboard.down( 'KeyW' ); await sleep( 900 ); await page.keyboard.up( 'KeyW' );
		const l1 = await page.evaluate( () => window.__game.game.leverValue );
		ok( 'W pushes the lever forward', l1 > 0 && l1 < 0.9, l1 );
		for ( const row of fixed.sky_at_speed ) {

			await page.evaluate( b => window.__game.game.lever( b ), row.speed_c );
			await sleep( 400 );
			const r = await text( page, '#modeRead' );
			if ( row.speed_c < 0.9 ) ok( `at ${ row.speed_c.toFixed( 2 ) } c the readout gives rate ${ row.ship_clock_rate.toFixed( 3 ) }, ${ row.forward_half_within_deg.toFixed( 1 ) }° and × ${ row.bow_frequency_factor.toFixed( 2 ) }`, r.includes( `${ row.ship_clock_rate.toFixed( 3 ) } (no unit)` ) && r.includes( `${ row.forward_half_within_deg.toFixed( 1 ) }° of the bow` ) && r.includes( `× ${ row.bow_frequency_factor.toFixed( 2 ) } (no unit)` ), r );
			ok( `at ${ row.speed_c.toFixed( 2 ) } c the starfield takes its speed from the lever`, await page.evaluate( () => window.__game.view.debug.sky.speed ) === row.speed_c );

		}

		const g = await G( page );
		ok( 'at 0.90 c the lever latches and lets go', await page.evaluate( () => window.__game.game.beat.latched ) && near( g.reserve, 6, 0 ) );
		await sleep( 1600 );
		ok( 'the controls come back after the latch', await page.evaluate( () => window.__game.view.debug.mode ) === null );
		ok( 'the ship\'s clock rate reads 0.436 on screen', ( await text( page, '#ckShipRate' ) ) === 'rate 0.436 (no unit)' );
		const c0 = await page.evaluate( () => [ window.__game.G.clocks.earthYr, window.__game.G.clocks.shipYr ] );
		await sleep( 2500 );
		const c1 = await page.evaluate( () => [ window.__game.G.clocks.earthYr, window.__game.G.clocks.shipYr ] );
		ok( 'the ship\'s clock runs at 0.436 of Earth\'s', near( ( c1[ 1 ] - c0[ 1 ] ) / ( c1[ 0 ] - c0[ 0 ] ), 0.4359, 0.001 ) );
		ok( 'the objective moves to navigation', ( await text( page, '#objective' ) ) === F.departure.objective.nav );

		// ---- Departure: the question (free retries; the worked answer after the second miss is checked in Flat mode)
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		ok( 'navigation shows the leg and Earth\'s clock', ( await text( page, '#panelBody' ) ).includes( `The leg: ${ m.departure.leg_light_years.toFixed( 1 ) } light-years at 0.90 c. Earth's clock for the trip: ${ m.departure.earth_one_way_yr.toFixed( 1 ) } yr.` ) );
		ok( 'navigation has a Read more at NASA button', ( await text( page, '#panel details.readmore summary' ) ) === 'Read more at NASA' );
		await answerNumber( page, 0, m.departure.earth_one_way_yr );
		ok( '13.3 yr gets "That is Earth\'s clock."', ( await feedbacks( page ) )[ 0 ] === F.departure.nav.feedback_earth );
		ok( 'a miss at departure spends no reserve', ( await G( page ) ).reserve === 6 );
		await answerNumber( page, 0, m.departure.ship_one_way_yr );
		ok( 'the right answer is accepted', ( await feedbacks( page ) )[ 0 ] === `Right: ${ m.departure.ship_one_way_yr.toFixed( 2 ) } yr on the ship's clock against ${ m.departure.earth_one_way_yr.toFixed( 1 ) } yr on Earth's.` );
		await page.waitForFunction( () => /This is our last live call/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 20000 } );
		ok( 'radio A2 plays as the cruise begins', true );
		await page.waitForFunction( () => window.__game.G.beat === 'stop1' && ! window.__game.G.busy, null, { timeout: 30000 } );
		await sleep( 1000 );
		const a = await G( page );
		ok( 'the cruise brings both clocks to 13.3 and 5.81 yr', near( a.earth, m.departure.earth_one_way_yr, 0.05 ) && Math.round( a.ship * 100 ) / 100 === m.departure.ship_one_way_yr, `${ a.earth.toFixed( 3 ) }, ${ a.ship.toFixed( 3 ) }` );
		ok( 'the sky is back at rest on arrival', await page.evaluate( () => window.__game.view.debug.sky.speed ) === 0 );
		ok( 'the miss is in the mission log', ( await logOf( page ) ).some( e => e.kind === 'answer' && e.ok === false && e.given === `${ m.departure.earth_one_way_yr } yr` ) );

		// ---- Stop 1: comms and A3
		ok( 'Stop 1 points to the comms console first', ( await text( page, '#objective' ) ).startsWith( F.stop1.objective.comms ) );
		await page.evaluate( () => window.__game.game.use( 'comms' ) );
		const comms = await text( page, '#panelBody' );
		ok( 'comms: the newest message was sent 1.3 yr after launch and is 12.0 yr old', comms.includes( `sent ${ m.stop1.newest_message_sent_yr_after_launch.toFixed( 1 ) } yr after launch and is already ${ m.stop1.newest_message_age_yr.toFixed( 1 ) } yr old` ) );
		await page.keyboard.press( 'Escape' );
		await page.waitForFunction( () => /older than your whole flight/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 60000 } );
		ok( 'opening comms plays radio A3', true );

		// ---- Stop 1: aiming twice through the window
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( - 1.6, 1.65, - 6 ); d.player.yaw = Math.PI / 2; d.player.pitch = 0; } );
		await sleep( 500 );
		await page.keyboard.press( 'KeyE' ); await sleep( 500 );
		ok( 'E at the observation window stands at the glass to aim', await page.evaluate( () => window.__game.view.debug.mode ) === 'aim' && await visible( page, '#aimRet' ) );
		const point = d => page.evaluate( d => { const a = window.__game.view.debug.aim; a.yaw = Math.atan2( - d[ 0 ], - d[ 2 ] ); a.pitch = Math.asin( d[ 1 ] ); }, d );
		await point( [ 0.1, 0.99, - 0.1 ] ); await sleep( 300 ); await page.keyboard.press( 'KeyE' ); await sleep( 200 );
		ok( 'empty sky reads nothing', ( await text( page, '#toast' ) ) === F.stop1.aim.nothing );
		await point( STOP1.planet.dir ); await sleep( 300 ); await page.keyboard.press( 'KeyE' ); await sleep( 200 );
		ok( 'bare rock gives a flat spectrum', ( await text( page, '#toast' ) ) === SCRIPT.console_lines.find( l => l.id === 'stop1.bare_rock' ).text );
		await point( STOP1.star.dir ); await sleep( 300 ); await page.keyboard.press( 'KeyE' ); await sleep( 200 );
		ok( 'the star gives the visible spectrograph its light', ( await st( page ) ).star && ( await text( page, '#toast' ) ).includes( 'two dark lines near 582 nm' ) );
		await point( STOP1.basins[ 2 ].dir ); await sleep( 300 ); await page.keyboard.press( 'KeyE' ); await sleep( 1800 );
		ok( 'a pale basin gives the IR spectrograph the frost', ( await st( page ) ).basin );
		ok( 'with both readings in, the window lets go', await page.evaluate( () => window.__game.view.debug.mode ) === null );

		// ---- Stop 1: the first look, from the raw band
		await page.evaluate( () => window.__game.game.use( 'ir' ) );
		ok( 'the raw IR band sits at 1735 cm⁻¹', ( await page.$$eval( '#panel .chart svg text.lab', t => t.map( x => x.textContent ) ) ).includes( String( m.stop1[ 'raw_band_cm-1' ] ) ) );
		await page.click( '#panel .choice:text-is("Ester")' );
		ok( 'naming an ester from the raw band gets the line about the sodium lines', ( await feedbacks( page ) )[ 0 ] === F.stop1.first_look.reasons.Ester );
		ok( 'it is logged and costs nothing', ( await logOf( page ) ).some( e => e.kind === 'mistake' && /ester from the raw/.test( e.text ) && e.spent === false ) && ( await G( page ) ).reserve === 6 );
		await page.keyboard.press( 'Escape' );

		// ---- Stop 1: the drag
		await page.evaluate( () => window.__game.game.use( 'vis' ) );
		ok( 'the visible spectrograph shows the lines at 582.36 and 582.95 nm', ( await page.$eval( '#panel .chart.vis', e => e.getAttribute( 'aria-valuetext' ) ) ) === `Lines at ${ m.stop1.sodium_seen_nm[ 0 ].toFixed( 2 ) } and ${ m.stop1.sodium_seen_nm[ 1 ].toFixed( 2 ) } nanometres` );
		ok( 'the rest marks sit at 589.16 and 589.76 nm', ( await page.$$eval( '#panel .chart.vis svg text.lab', t => t.map( x => x.textContent ) ) ).join() === m.stop1.sodium_rest_nm.map( x => x.toFixed( 2 ) ).join() );
		ok( 'the reference card says the wavelengths are vacuum values and gives sodium in air', ( await text( page, '#panel .refcard' ) ).includes( '589.00 and 589.59 nm' ) );
		const box = await page.$eval( '#panel .chart.vis', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } );
		await page.mouse.move( box.x + box.w * 0.3, box.y + box.h * 0.4 ); await page.mouse.down();
		await page.mouse.move( box.x + box.w * 0.6, box.y + box.h * 0.4, { steps: 6 } ); await page.mouse.up();
		const mid = await st( page );
		const irMark = await page.$$eval( '#panel .chart:not(.vis) svg text.lab', t => t.map( x => + x.textContent ) );
		ok( 'dragging moves the pair, and the IR band walks down with it', mid.f > 1.003 && ! mid.snapped && irMark[ 0 ] < m.stop1[ 'raw_band_cm-1' ] && irMark[ 0 ] > 1715, `f ${ mid.f.toFixed( 5 ) }, band ${ irMark[ 0 ] }` );
		for ( let i = 0; i < 600 && ! ( await st( page ) ).snapped; i ++ ) {

			const f = ( await st( page ) ).f, pos = m.stop1.sodium_seen_nm[ 0 ] * f, rest = m.stop1.sodium_rest_nm[ 0 ];
			await page.focus( '#panel .chart.vis' );
			await page.keyboard.press( ( Math.abs( rest - pos ) > 0.15 ? 'Shift+' : '' ) + ( pos < rest ? 'ArrowRight' : 'ArrowLeft' ) );

		}

		const sn = await st( page );
		ok( 'the arrow keys finish it, and the pair snaps onto the marks', sn.snapped && near( sn.f, m.stop1.sodium_rest_nm[ 0 ] / m.stop1.sodium_seen_nm[ 0 ], 1e-12 ) );
		await sleep( 900 );
		ok( 'the corrected band sits at 1715 cm⁻¹', ( await page.$$eval( '#panel .chart:not(.vis) svg text.lab', t => t.map( x => x.textContent ) ) ).includes( '1715' ) );
		ok( 'the console then asks for the factor, with both wavelengths', ( await text( page, '#panelBody' ) ).includes( `Rest ${ m.stop1.sodium_rest_nm[ 0 ].toFixed( 2 ) } nm, observed ${ m.stop1.sodium_seen_nm[ 0 ].toFixed( 2 ) } nm.` ) );

		// ---- Stop 1: a factor outside its range, then the speed
		await answerNumber( page, 0, 0.9884 );
		ok( 'any factor is taken, to be used for the insertion burn', ( await feedbacks( page ) )[ 0 ] === 'Factor 0.9884 (no unit). Navigation will use it for the orbit insertion burn.' );
		await sleep( 1200 );
		await answerNumber( page, 1, 3480 );
		ok( 'a speed in km/s is turned back without counting as a miss', ( await feedbacks( page ) )[ 1 ] === F.stop1.speed.kms && ( await st( page ) ).speed.misses === 0 );
		await answerNumber( page, 1, 0.02 );
		ok( 'a wrong speed gets the formula with this student\'s factor', ( await feedbacks( page ) )[ 1 ] === `v/c = (f² − 1) ÷ (f² + 1), or for a small speed v/c ≈ f − 1, with f = ${ m.stop1.factor_from_readouts.toFixed( 4 ) } (no unit).` );
		await answerNumber( page, 1, m.stop1.short_form_speed_c );
		ok( 'the short form f − 1 is accepted too, and navigation confirms the speed', ( await feedbacks( page ) )[ 1 ].includes( `Navigation confirms the closing speed: ${ m.stop1.closing_speed_c.toFixed( 4 ) } c (3,480 km/s).` ) );
		await page.keyboard.press( 'Escape' );

		// ---- Stop 1: the compound, in this student's order
		await page.evaluate( () => window.__game.game.use( 'ir' ) );
		const names = { 'propan-2-one': 'Propan-2-one (acetone)', methyl_ethanoate: 'Methyl ethanoate', propanal: 'Propanal', propanoic_acid: 'Propanoic acid' };
		ok( 'the four compounds come in this student\'s order', ( await page.$$eval( '#panel .mc .choice', b => b.map( x => x.textContent ) ) ).join() === m.order[ 'stop1.compound' ].map( k => names[ k ] ).join() );
		await page.click( '#panel .choice:text-is("Methyl ethanoate")' );
		ok( 'a wrong compound shows the band that rules it out', ( await text( page, '#panel .mc .feedback' ) ) === F.stop1.compound.reasons.methyl_ethanoate );
		ok( 'and a second exposure spends 1 unit', ( await G( page ) ).reserve === 5 && ( await logOf( page ) ).some( e => e.kind === 'mistake' && e.text === 'Wrong compound after the correction: Methyl ethanoate' && e.spent ) );
		await page.click( '#panel .choice:text-is("Propan-2-one (acetone)")' );
		ok( 'propan-2-one is accepted, with its reason', ( await text( page, '#panel .mc .feedback' ) ) === F.stop1.compound.reasons[ 'propan-2-one' ] );

		// ---- Stop 1: the insertion burn with the wrong factor
		await page.waitForFunction( () => /lopsided/.test( document.getElementById( 'toast' ).textContent ), null, { timeout: 20000 } );
		ok( 'the burn with the wrong factor leaves a lopsided orbit', ( await text( page, '#toast' ) ) === 'The insertion burn used a factor of 0.9884 (no unit). The orbit is lopsided: the planet swells and shrinks in the window.' );
		await page.waitForFunction( () => window.__game.G.cardReady === 1, null, { timeout: 30000 } );
		ok( 'the correction burn spends 1 unit', ( await G( page ) ).reserve === 4 && ( await logOf( page ) ).some( e => e.kind === 'mistake' && e.text === 'Factor outside its accepted range' && e.spent ) );
		ok( 'card 1 comes out after the burn', ( await G( page ) ).cardReady === 1 );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		ok( 'pinning card 1 brings up the Webb card, with its links', ( await text( page, '#panelTitle' ) ) === SCRIPT.mission_cards.find( c => c.id === 'stop1.webb' ).title && ( await page.$$( '#panel details.readmore a' ) ).length === 2 );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the transfer', ( await text( page, '#objective' ) ) === F.stop1.objective.transfer );
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		await page.click( '#panel [data-act="go"]' );
		await page.waitForFunction( () => window.__game.G.beat === 'stop2' && ! window.__game.G.busy, null, { timeout: 30000 } );
		ok( 'the transfer burn goes on to Stop 2, saved with 4 units and card 1', await page.evaluate( () => { const s = JSON.parse( localStorage.getItem( 'triplet.v1' ) ).checkpoint; return s.beat === 'stop2' && s.reserve === 4 && s.cards.join() === '1'; } ) );
		ok( 'no errors on the page (3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Flat mode, seed 42: the twins, and the 30 s rule
	{

		const m = V.missions[ '42' ];
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 800 } } );
		const page = await open( ctx, '?fresh&flat&seed=42' );
		await page.click( '#btnStart' ); await sleep( 400 );

		// the throttle: a slider with the sky ahead drawn beside both clock rates
		await page.click( '#flat [data-console="throttle"]' );
		ok( 'Flat: the throttle is a slider under a picture of the sky ahead', await visible( page, '#panel canvas.still' ) && await visible( page, '#panel input[type=range]' ) );
		await page.$eval( '#panel input[type=range]', e => { e.value = '0.5'; e.dispatchEvent( new Event( 'input' ) ); } );
		ok( 'Flat: at 0.50 c both clock rates are beside it', /Ship clock rate 0\.866 \(no unit\)/.test( await text( page, '#panel .readout' ) ) && /Earth clock rate 1/.test( await text( page, '#panel .readout' ) ) );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the throttle is outlined', await page.$eval( '#flat [data-console="throttle"]', b => b.classList.contains( 'outlined' ) ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) );
		await page.waitForFunction( () => window.__game.game.beat.latched, null, { timeout: 10000 } );
		ok( 'Flat: after 30 s the lever pushes itself to 0.90 c', await page.evaluate( () => window.__game.game.leverValue ) === 0.9 && ( await logOf( page ) ).some( e => /pushed itself/.test( e.text ) ) );

		// the question: two misses show the worked answer, and play goes on
		await page.click( '#flat [data-console="nav"]' );
		await answerNumber( page, 0, 7 );
		ok( 'Flat: an odd answer gets the formula with this student\'s numbers', ( await feedbacks( page ) )[ 0 ] === `Ship time = Earth time × √(1 − v²/c²) = 13.78 yr × √(1 − 0.90²).` );
		await answerNumber( page, 0, 31.6 );
		ok( 'Flat: the second miss shows the worked answer', ( await feedbacks( page ) )[ 0 ] === `Clock rate = √(1 − 0.90²) = 0.436 (no unit). Ship time = 13.78 yr × 0.4359 = ${ m.departure.ship_one_way_yr.toFixed( 2 ) } yr.` );
		await page.waitForFunction( () => window.__game.G.beat === 'stop1' && ! window.__game.G.busy, null, { timeout: 30000 } );
		ok( 'Flat: and play goes on to Stop 1, with no reserve spent', ( await G( page ) ).reserve === 6 );

		// the aim: click the star on the still; the basin finds itself after 30 s
		await page.click( '#flat [data-console="window"]' );
		const box = await page.$eval( '#panel canvas.still', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cw: c.width, ch: c.height }; } );
		const f = STILLS.stop1.center, r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f ), focal = ( box.cw / 2 ) / Math.tan( STILLS.stop1.halfFovDeg * Math.PI / 180 );
		const at = d => { const z = dot( d, f ); return [ box.x + ( box.cw / 2 + dot( d, r ) / z * focal ) * box.w / box.cw, box.y + ( box.ch / 2 - dot( d, u ) / z * focal ) * box.h / box.ch ]; };
		await page.mouse.click( ...at( STOP1.star.dir ) ); await sleep( 200 );
		ok( 'Flat: clicking the star on the still takes its light', ( await st( page ) ).star );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) ); await sleep( 100 );
		ok( 'Flat: after 20 s with the window open, the basin is outlined', await page.evaluate( () => window.__game.game.debug.handsOn.find( h => h.target === 'basin' )?.outlined ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) );
		ok( 'Flat: after 30 s the spectrographs lock onto a basin', ( await st( page ) ).basin );
		await page.keyboard.press( 'Escape' );

		// the drag: a slider under the spectrum, outlined at 20 s, done by itself at 30 s
		await page.click( '#flat [data-console="ir"]' );
		await page.click( '#panel .choice:text-is("Ketone")' );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="vis"]' );
		ok( 'Flat: this student\'s lines sit at 581.96 and 582.55 nm', ( await page.$eval( '#panel .chart.vis', e => e.getAttribute( 'aria-valuetext' ) ) ) === `Lines at ${ m.stop1.sodium_seen_nm[ 0 ].toFixed( 2 ) } and ${ m.stop1.sodium_seen_nm[ 1 ].toFixed( 2 ) } nanometres` );
		await page.$eval( '#panel input.wide-range', e => { e.value = '3'; e.dispatchEvent( new Event( 'input' ) ); } );
		ok( 'Flat: the slider moves the pair', near( ( await st( page ) ).f, ( m.stop1.sodium_seen_nm[ 0 ] + 3 ) / m.stop1.sodium_seen_nm[ 0 ], 1e-9 ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) ); await sleep( 100 );
		ok( 'Flat: after 20 s on the console the rest marks are outlined', ( await page.$$( '#panel .chart.vis line.rest.outlined' ) ).length === 2 );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) ); await sleep( 900 );
		ok( 'Flat: after 30 s the pair is set on the marks', ( await st( page ) ).snapped );

		// the factor (right this time), the speed and the compound; a clean orbit
		await page.waitForSelector( '#panel .numq input.num' );
		await answerNumber( page, 0, m.stop1.doppler_factor ); await sleep( 1200 );
		await answerNumber( page, 1, m.stop1.closing_speed_c );
		ok( 'Flat: this student\'s speed is accepted', ( await feedbacks( page ) )[ 1 ].includes( `${ m.stop1.closing_speed_c.toFixed( 4 ) } c` ) );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="ir"]' );
		await page.click( '#panel .choice:text-is("Propan-2-one (acetone)")' );
		await page.waitForFunction( () => window.__game.G.log.some( e => e.text === 'Orbit insertion: a clean, round orbit' ), null, { timeout: 20000 } );
		ok( 'Flat: a factor in range gives a clean orbit and spends nothing', ( await text( page, '#toast' ) ) === F.stop1.burn.good && ( await G( page ) ).reserve === 6 );
		await page.waitForFunction( () => window.__game.G.cardReady === 1, null, { timeout: 20000 } );
		await page.click( '#flatPin' );
		ok( 'Flat: card 1 is pinned and the Webb card opens', ( await G( page ) ).cards.join() === '1' && ( await text( page, '#panelTitle' ) ) === 'Webb reads a planet\'s air' );
		await page.keyboard.press( 'Escape' );
		await advance( page );
		ok( 'Flat: the transfer goes on to Stop 2', ( await G( page ) ).beat === 'stop2' );
		ok( 'no errors on the page (Flat)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 12 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
