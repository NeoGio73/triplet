// Build step 2 check, in the browser: the seed from the title screen's name field and from ?seed=N, the student's
// numbers in the game, the reserve and the rating, the mission log, and the evidence board (carry, pin, the 20 s
// outline and the 30 s self-pin, turning cards over, the light question on card 4), in 3D and in Flat mode.
//
//   cd game && npm run test:step2
//
// The game's numbers are compared with data/seed_vectors.json, which tools/mission_values.py writes, so this test
// does not lean on the game's own seed function (handoff 7.3).

import { readData, checker, startBrowser, open as openPage, ready, G, saved, text, visible, advance, finishStop } from './lib.mjs';

const V = readData( 'seed_vectors.json' );
const SCRIPT = readData( 'script.json' );
const K = readData( 'constants.json' );
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const open = ( ctx, query ) => openPage( ctx, BASE + query );
const mission = page => page.evaluate( () => window.__game.G.m );
const same = ( a, b ) => JSON.stringify( sortKeys( a ) ) === JSON.stringify( sortKeys( b ) );
function sortKeys( v ) { if ( Array.isArray( v ) ) return v.map( sortKeys ); if ( v && typeof v === 'object' ) return Object.fromEntries( Object.keys( v ).sort().map( k => [ k, sortKeys( v[ k ] ) ] ) ); return v; }
const near = ( a, b, tol ) => Math.abs( a - b ) <= tol;

try {

	// ================================================================ the name field and the seed
	{

		const ctx = await browser.newContext( { viewport: { width: 1280, height: 720 } } );
		const page = await open( ctx, '?fresh&flat' );
		ok( 'with no name typed, the title says it is the reference mission', /reference mission \(seed 0\)/.test( await text( page, '#seedInfo' ) ) );
		await page.fill( '#nameInput', '  a STUDENT ' );
		const want = V.hash_check[ 'A Student' ];
		ok( 'typing a name shows its seed (case and spaces do not matter)', ( await text( page, '#seedInfo' ) ).includes( String( want ) ), await text( page, '#seedInfo' ) );
		await page.click( '#btnStart' ); await page.waitForTimeout( 400 );
		const g = await G( page );
		ok( 'Start flies the mission of the typed name', g.seed === want, g.seed );
		const s = await saved( page );
		ok( 'the seed and the name are saved on this device', s.checkpoint.seed === want && s.checkpoint.name === 'a STUDENT' );
		await ctx.close();

	}

	for ( const seed of Object.keys( V.missions ) ) {

		const ctx = await browser.newContext();
		const page = await open( ctx, `?fresh&flat&seed=${ seed }` );
		ok( `?seed=${ seed } shows on the title`, ( await text( page, '#seedInfo' ) ).includes( `seed ${ seed }, set in the address` ) );
		await page.fill( '#nameInput', 'Somebody Else' ); // ?seed= wins over the name
		await page.click( '#btnStart' ); await page.waitForTimeout( 300 );
		const m = await mission( page );
		ok( `seed ${ seed }: every number in the game equals data/seed_vectors.json`, same( m, V.missions[ seed ] ) );
		await ctx.close();

	}

	{

		const ctx = await browser.newContext();
		const page = await open( ctx, '?fresh&flat' );
		await page.click( '#btnStart' ); await page.waitForTimeout( 300 );
		ok( 'an empty name flies seed 0, the storyboard run', ( await G( page ) ).seed === 0 && same( await mission( page ), V.missions[ '0' ] ) );
		await ctx.close();

	}

	// ================================================================ one mission in 3D: seed 42
	{

		const m = V.missions[ '42' ];
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 720 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=42' );
		await page.click( '#btnStart' ); await page.waitForTimeout( 1000 );
		ok( 'the navigation console names this student\'s leg', ( await page.evaluate( () => { window.__game.game.use( 'nav' ); return document.getElementById( 'panelBody' ).textContent; } ) ).includes( `${ m.departure.leg_light_years.toFixed( 1 ) } light-years at 0.90 c` ) );
		await page.keyboard.press( 'Escape' );
		await advance( page );
		let g = await G( page );
		ok( 'after the outward leg the clocks read this student\'s trip', near( g.earth, m.departure.earth_one_way_yr, 0.05 ) && Math.round( g.ship * 100 ) / 100 === m.departure.ship_one_way_yr, `${ g.earth.toFixed( 3 ) } and ${ g.ship.toFixed( 3 ) } yr` );

		// ---- the reserve: a recovery spends 1 unit; at 0 the game goes on and mistakes are only logged
		ok( 'the reserve starts at 6 units, rated Clean', g.reserve === 6 && await page.evaluate( () => window.__game.game.rating() ) === 'Clean' );
		await page.evaluate( () => window.__game.game.mistake( { what: 'Wrong compound after the correction', recovery: 'A second exposure' } ) );
		ok( 'a recovery spends 1 unit, rated Recovered', ( await G( page ) ).reserve === 5 && await page.evaluate( () => window.__game.game.rating() ) === 'Recovered' );
		ok( 'a mistake that costs nothing spends nothing', await page.evaluate( () => { const r = window.__game.G.reserve; window.__game.game.mistake( { what: 'Lost the first beacon reading', cost: 0 } ); return window.__game.G.reserve === r; } ) );
		for ( let i = 0; i < 6; i ++ ) await page.evaluate( () => window.__game.game.mistake( { what: 'Factor outside its accepted range', recovery: 'A correction burn' } ) );
		g = await G( page );
		ok( 'the reserve stops at 0 units and play goes on, rated Rough', g.reserve === 0 && g.beat === 'stop1' && await page.evaluate( () => window.__game.game.rating() ) === 'Rough' );
		const spent = await page.evaluate( () => window.__game.G.log.filter( e => e.kind === 'mistake' ).map( e => e.spent ) );
		ok( 'every mistake is logged; only those with reserve left spent a unit', spent.length === 8 && spent.filter( Boolean ).length === 6 && spent[ 7 ] === false, spent.join() );
		await page.evaluate( () => window.__game.game.answer( 'Functional group from the raw spectrum', 'ester', false ) );
		ok( 'answers are logged, right or wrong', await page.evaluate( () => window.__game.G.log.some( e => e.kind === 'answer' && e.given === 'ester' && e.ok === false ) ) );
		ok( 'the gauge on the bridge shows the reserve', await page.evaluate( () => { window.__game.game.use( 'reserve' ); return /0 of 6 units/.test( document.getElementById( 'panelBody' ).textContent ) && /Rough/.test( document.getElementById( 'panelBody' ).textContent ); } ) );
		await page.keyboard.press( 'Escape' );

		// ---- the mission log
		await page.evaluate( () => window.__game.game.showPause() );
		await page.click( '#btnLog' );
		const logText = await text( page, '#pauseLog' );
		ok( 'the mission log shows the seed, both clocks, the reserve and the rating', logText.includes( '42' ) && /Ship clock\s*\d/.test( logText ) && /Earth clock\s*\d/.test( logText ) && /0 of 6 units/.test( logText ) && /Rough/.test( logText ) );
		ok( 'the mission log lists the mistakes, the recoveries and the answers', /A correction burn/.test( logText ) && /Spent 1 unit/.test( logText ) && /No reserve spent/.test( logText ) && /ester \(wrong\)/.test( logText ) );

		// ---- time played: per beat, beside the plan, not counted while paused, kept in the save
		const played = () => page.evaluate( () => ( { ...window.__game.G.played } ) );
		const p1 = await played();
		ok( 'time played is counted for each beat reached', p1.departure > 0 && p1.stop1 > 0 && p1.stop2 === undefined, JSON.stringify( p1 ) );
		await page.waitForTimeout( 700 );
		ok( 'time on the pause screen is not counted', ( await played() ).stop1 === p1.stop1 );
		ok( 'pausing saves the time played so far', ( await saved( page ) ).played?.stop1 === p1.stop1 );
		const rows = await page.$$eval( '#pauseLog table.time tr', trs => trs.map( tr => [ ...tr.children ].map( c => c.textContent.trim() ) ) );
		const budget = K.game.time_budget_min, plan = { Departure: budget.departure, 'Stop 1': budget.stop1, 'Stop 2': budget.stop2, 'Stop 3': budget.stop3, 'Stop 4': budget.stop4, 'Stop 5': budget.stop5, Return: budget.return_and_debrief };
		const byName = Object.fromEntries( rows.slice( 1 ).map( r => [ r[ 0 ], r ] ) );
		const mm = sec => { const s = Math.round( sec ); return `${ Math.floor( s / 60 ) }:${ String( s % 60 ).padStart( 2, '0' ) }`; };
		ok( 'the log\'s "Time played" lists every beat beside its planned minutes, from data/constants.json', /Time played/.test( logText ) && rows.length === 9 && Object.entries( plan ).every( ( [ k, v ] ) => byName[ k ]?.[ 2 ] === `${ v } min` ) && byName.Total?.[ 2 ] === `${ Object.values( budget ).reduce( ( a, b ) => a + b, 0 ) } min`, JSON.stringify( rows ) );
		ok( 'beats played show m:ss and the difference from the plan; the rest say "not yet"', byName.Departure[ 1 ] === mm( p1.departure ) && byName[ 'Stop 1' ][ 1 ] === mm( p1.stop1 ) && /^\u2212\d+:\d\d$/.test( byName[ 'Stop 1' ][ 3 ] ) && byName[ 'Stop 2' ][ 1 ] === 'not yet' && byName.Return[ 1 ] === 'not yet' && byName.Total[ 1 ] === mm( p1.departure + p1.stop1 ), JSON.stringify( rows ) );
		await page.click( '#btnResume' );
		await page.waitForTimeout( 400 );
		ok( 'the count goes on after the pause', ( await played() ).stop1 > p1.stop1 );

		// ---- the evidence board: the card comes out, is carried, and is pinned at the board
		await finishStop( page );
		ok( 'finishing a stop puts its card in the student\'s hand', ( await G( page ) ).cardReady === 1 && await page.evaluate( () => window.__game.view.debug.handCard.visible ) );
		ok( 'the objective says to pin it', /Pin card 1 to the evidence board/.test( await text( page, '#objective' ) ) );
		await page.waitForTimeout( 300 );
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( 2.9, 1.65, - 6.5 ); d.player.yaw = - Math.PI / 2; d.player.pitch = - 0.05; } );
		await page.waitForTimeout( 500 );
		ok( 'the board is the thing in view', await page.evaluate( () => window.__game.view.debug.target?.id ) === 'board' );
		await page.keyboard.press( 'KeyE' );
		await page.waitForTimeout( 400 );
		g = await G( page );
		ok( 'E at the board pins the card', g.cards.join() === '1' && g.cardReady === null && ! ( await page.evaluate( () => window.__game.view.debug.handCard.visible ) ) );
		ok( 'pinning card 1 brings up the Webb mission card', ( await text( page, '#panelTitle' ) ) === 'Webb reads a planet\'s air' );
		await page.keyboard.press( 'Escape' );
		ok( 'the pinned card hangs on the board in 3D', await page.evaluate( () => window.__game.view.debug.S.cards[ 1 ].group.visible && ! window.__game.view.debug.S.cards[ 2 ].group.visible ) );
		ok( 'pinning is logged', await page.evaluate( () => window.__game.G.log.some( e => e.kind === 'card' && /Card 1 pinned: A ketone frost/.test( e.text ) ) ) );

		// ---- turning a card over: its back carries this student's numbers
		await page.keyboard.press( 'KeyE' );
		await page.waitForSelector( '#panel .ecard[data-card="1"]' );
		await page.click( '#panel .ecard[data-card="1"] .flip' );
		const back = await text( page, '#panel .ecard[data-card="1"]' );
		ok( 'card 1\'s back gives this student\'s raw band and speed', back.includes( `${ m.stop1[ 'raw_band_cm-1' ] } cm⁻¹` ) && back.includes( `${ m.stop1.closing_speed_c.toFixed( 4 ) } c` ), back.slice( 0, 90 ) );
		await page.waitForTimeout( 700 );
		ok( 'the card turns over on the board too', await page.evaluate( () => window.__game.view.debug.S.cards[ 1 ].flipGoal === 1 ) );
		await page.keyboard.press( 'Escape' );
		await advance( page ); // on to Stop 2

		// ---- the 20 s outline and the 30 s self-pin (handoff 7.2), counted only in play
		await finishStop( page );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 18 ) );
		ok( 'after 18 s the board is not outlined yet', ! ( await page.evaluate( () => window.__game.view.debug.S.boardOutline.visible ) ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 2.5 ) );
		ok( 'after 20 s the board is outlined', await page.evaluate( () => window.__game.view.debug.S.boardOutline.visible ) );
		await page.evaluate( () => window.__game.game.use( 'reserve' ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 60 ) );
		ok( 'the clock stops while a console is open', ( await G( page ) ).cardReady === 2 );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) );
		g = await G( page );
		ok( 'after 30 s the card pins itself', g.cards.join() === '1,2' && g.cardReady === null && ! ( await page.evaluate( () => window.__game.view.debug.S.boardOutline.visible ) ) );
		ok( 'the self-pin is logged as such', await page.evaluate( () => window.__game.G.log.some( e => e.kind === 'card' && /pinned itself after 30 s/.test( e.text ) ) ) );

		// ---- a reload keeps the reserve, the log and the cards from the start of the stop
		await advance( page ); // on to Stop 3: the game saves
		const s = await saved( page );
		ok( 'the save at Stop 3 holds the seed, the reserve, the cards and the log', s.checkpoint.seed === 42 && s.checkpoint.reserve === 0 && s.checkpoint.cards.join() === '1,2' && s.checkpoint.log.length > 10 );
		await page.goto( BASE, { waitUntil: 'load' } ); await ready( page );
		ok( 'Continue keeps the saved seed, whatever name is typed', ( await text( page, '#seedInfo' ) ) !== '' );
		await page.fill( '#nameInput', 'Somebody Else' );
		await page.click( '#btnContinue' ); await page.waitForTimeout( 1200 );
		g = await G( page );
		ok( 'after a reload: the same seed, reserve and cards', g.seed === 42 && g.reserve === 0 && g.cards.join() === '1,2' );
		ok( 'after a reload the cards hang on the board again', await page.evaluate( () => window.__game.view.debug.S.cards[ 1 ].group.visible && window.__game.view.debug.S.cards[ 2 ].group.visible ) );
		ok( 'after a reload the time played is kept', await page.evaluate( p => [ 'departure', 'stop1', 'stop2' ].every( k => window.__game.G.played[ k ] === p[ k ] ) && window.__game.G.played.stop3 >= ( p.stop3 || 0 ), s.played ) && s.played.stop2 > 0 );

		// ---- card 4 and its light question: logged, costs nothing, crossed out when wrong
		await advance( page ); // Stop 4
		await finishStop( page );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		await page.waitForSelector( '#panel .ecard[data-card="4"]' );
		ok( 'card 4 is marked as the strongest card', ( await text( page, '#panel .ecard[data-card="4"] header' ) ).includes( 'the strongest card' ) );
		ok( 'card 4\'s front gives this student\'s reference tube', ( await text( page, '#panel .ecard[data-card="4"]' ) ).includes( `+${ m.stop4.reference_tube_deg.toFixed( 2 ) }°` ) );

		// ---- the pictures on the fronts (src/cardfigs.js): the spectrum or reading that earned each card
		const figs = await page.$$eval( '#panel .ecard:not(.back)', cards => Object.fromEntries( cards.map( c => {
			const svg = c.querySelector( 'figure.cardfig.pic svg' ), cap = c.querySelector( 'figure.cardfig.pic figcaption' );
			return [ c.dataset.card, { svg: !! svg, words: svg ? [ ...svg.querySelectorAll( 'text' ) ].map( t => t.textContent ) : [], label: svg?.getAttribute( 'aria-label' ), cap: cap?.textContent, wide: svg ? svg.getBoundingClientRect().width : 0 } ];
		} ) ) );
		ok( 'cards 1 to 4 each have a picture, described by its caption', [ 1, 2, 3, 4 ].every( s => figs[ s ]?.svg && figs[ s ].cap && figs[ s ].label === figs[ s ].cap ), JSON.stringify( Object.keys( figs ) ) );
		ok( 'the pictures are drawn large enough to read', [ 1, 2, 3, 4 ].every( s => figs[ s ].wide >= 280 ), [ 1, 2, 3, 4 ].map( s => Math.round( figs[ s ].wide ) ).join() );
		ok( 'card 1: the corrected IR spectrum, C=O at 1715', figs[ 1 ].words.includes( 'C=O 1715 cm⁻¹' ) );
		ok( 'card 2: three mass spectra with tallest peaks 43, 91 and 30', [ '43', '91', '30', 'M⁺ 102', 'M⁺ 120', 'M⁺ 73' ].every( w => figs[ 2 ].words.includes( w ) ) );
		ok( 'card 3: three GC peaks, C₁₁, C₁₂ and C₁₃', [ 'C₁₁', 'C₁₂', 'C₁₃' ].every( w => figs[ 3 ].words.includes( w ) ) );
		ok( 'card 4: the sample at 0.00° beside this student\'s reference tube', figs[ 4 ].words.includes( '0.00°' ) && figs[ 4 ].words.includes( `+${ m.stop4.reference_tube_deg.toFixed( 2 ) }°` ) );
		// the 3D card carries the same picture: card 4's two dark fields of view are painted on its front texture
		await page.waitForTimeout( 500 );
		const dark = await page.evaluate( () => {
			const cv = window.__game.view.debug.S.cards[ 4 ].faces.front.canvas, d = cv.getContext( '2d' ).getImageData( 0, 120, cv.width, 240 ).data;
			let n = 0; for ( let i = 0; i < d.length; i += 4 ) if ( d[ i ] < 70 && d[ i + 1 ] < 70 && d[ i + 2 ] < 70 ) n ++;
			return n;
		} );
		ok( 'the 3D card 4 shows its picture too', dark > 5000, `${ dark } dark pixels` );
		await page.click( '#panel .ecard[data-card="4"] .flip' );
		// the computed aldol step on the back (src/aldolanim.js): drawn, and moving
		const aldolShot = () => page.$eval( '#panel .ecard[data-card="4"] figure.cardfig.anim canvas', c => {
			const d = c.getContext( '2d' ).getImageData( 0, 0, c.width, c.height ).data; let n = 0, h = 0;
			for ( let i = 0; i < d.length; i += 4 ) if ( d[ i + 3 ] > 0 ) { n ++; h = ( h * 31 + d[ i ] + 7 * d[ i + 1 ] + 13 * d[ i + 2 ] + i ) % 1000000007; }
			return { n, h };
		} );
		await page.waitForTimeout( 300 );
		const shotA = await aldolShot(); await page.waitForTimeout( 700 ); const shotB = await aldolShot();
		const back4 = await text( page, '#panel .ecard[data-card="4"]' );
		ok( 'card 4\'s back plays the computed aldol step, not a placeholder', shotA.n > 5000 && shotA.h !== shotB.h && ! /Graybox/.test( back4 ) && /GFN2-xTB/.test( back4 ), `${ shotA.n } pixels drawn` );
		const q = SCRIPT.evidence_cards.find( c => c.stop === 4 ).back_question;
		const wrongChoice = q.choices.find( c => c !== q.answer );
		const reserveBefore = ( await G( page ) ).reserve;
		await page.click( `#panel .ecard[data-card="4"] .choice:text-is("${ wrongChoice }")` );
		ok( 'a wrong choice is crossed out and cannot be picked again', await page.$eval( `#panel .ecard[data-card="4"] .choice:text-is("${ wrongChoice }")`, b => b.disabled && b.classList.contains( 'wrong' ) ) );
		ok( 'the light question costs no reserve', ( await G( page ) ).reserve === reserveBefore );
		await page.click( `#panel .ecard[data-card="4"] .choice:text-is("${ q.answer }")` );
		ok( 'the right choice is accepted', await page.$eval( `#panel .ecard[data-card="4"] .choice:text-is("${ q.answer }")`, b => b.classList.contains( 'right' ) ) );
		ok( 'both answers are in the log', await page.evaluate( a => window.__game.G.log.filter( e => e.kind === 'answer' && /Card 4/.test( e.text ) ).map( e => e.ok ).join() === 'false,true', q.answer ) );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		ok( 'a card stays turned over when the board is opened again', await page.$eval( '#panel .ecard[data-card="4"]', c => c.classList.contains( 'back' ) ) );
		ok( 'the answer stays answered when the board is opened again', await page.$eval( `#panel .ecard[data-card="4"] .choice:text-is("${ wrongChoice }")`, b => b.classList.contains( 'wrong' ) ) && await page.$$eval( '#panel .ecard[data-card="4"] .choice', bs => bs.every( b => b.disabled ) ) );
		await page.keyboard.press( 'Escape' );

		// ---- card 5 and the return line, with this student's numbers
		await advance( page ); // Stop 5
		await finishStop( page );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		const fig5 = await page.$$eval( '#panel .ecard[data-card="5"] figure.cardfig.pic svg text', t => t.map( x => x.textContent ) );
		ok( 'card 5: both corrections, with this student\'s raw band', fig5.includes( String( m.stop1[ 'raw_band_cm-1' ] ) ) && fig5.includes( '1715' ) && fig5.includes( '3026, 2850, 1601 cm⁻¹' ), fig5.join( ' | ' ) );
		await page.click( '#panel .ecard[data-card="5"] .flip' );
		const back5 = await text( page, '#panel .ecard[data-card="5"]' );
		ok( 'card 5\'s back gives this student\'s three factors', back5.includes( m.stop1.doppler_factor.toFixed( 4 ) ) && back5.includes( m.stop5.first_factor.toFixed( 3 ) ) && back5.includes( m.stop5.last_factor.toFixed( 3 ) ) );
		await page.keyboard.press( 'Escape' );
		ok( 'all five cards hang on the board', await page.evaluate( () => [ 1, 2, 3, 4, 5 ].every( s => window.__game.view.debug.S.cards[ s ].group.visible ) ) );
		await advance( page ); // Return
		g = await G( page );
		ok( 'on return the clocks read this student\'s round trip', near( g.earth, m.return.earth_vial_age_yr, 0.006 ) && near( g.ship, m.return.ship_vial_age_yr, 0.006 ), `${ g.earth.toFixed( 3 ) } and ${ g.ship.toFixed( 3 ) } yr` );
		// the test races through Stops 4 and 5, so their briefings are still queued ahead of B1: every line is shown
		await page.waitForFunction( () => /You will not know my voice/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 90000 } );
		const b1 = await text( page, '#captions' );
		ok( 'radio B1 plays in voice B with this student\'s two clocks', b1.startsWith( 'MISSION CONTROL' ) && b1.includes( `Your clock says ${ m.return.ship_round_trip_yr.toFixed( 1 ) } years. Ours says ${ m.return.earth_round_trip_yr.toFixed( 1 ) }.` ), b1.slice( 0, 140 ) );
		ok( 'no errors on the page (3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Flat mode: the pin is one button, the board a list
	{

		const ctx = await browser.newContext( { viewport: { width: 1024, height: 768 } } );
		const page = await open( ctx, '?fresh&flat&seed=2211' );
		await page.click( '#btnStart' ); await page.waitForTimeout( 300 );
		await advance( page );
		ok( 'Flat: the board starts with only the question', await page.$$eval( '#flatBoard li', l => l.length ) === 1 );
		await finishStop( page );
		ok( 'Flat: a finished stop shows a "Pin card" button', await visible( page, '#flatPin' ) && /Pin card 1/.test( await text( page, '#flatPin' ) ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the button is outlined', await page.$eval( '#flatPin', b => b.classList.contains( 'outlined' ) ) );
		await page.click( '#flatPin' );
		ok( 'Flat: the button pins the card and the list grows by one line', ( await G( page ) ).cards.join() === '1' && await page.$$eval( '#flatBoard li', l => l.length ) === 2 && ! ( await visible( page, '#flatPin' ) ) );
		await page.keyboard.press( 'Escape' ); // the Webb mission card
		await advance( page );
		await finishStop( page );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 31 ) );
		ok( 'Flat: the card pins itself after 30 s, and the list grows again', ( await G( page ) ).cards.join() === '1,2' && await page.$$eval( '#flatBoard li', l => l.length ) === 3 );
		await page.click( '#flat [data-console="board"]' );
		await page.click( '#panel .ecard[data-card="1"] .flip' );
		const m = V.missions[ '2211' ];
		ok( 'Flat: the board panel turns cards over too, with this student\'s numbers', ( await text( page, '#panel .ecard[data-card="1"]' ) ).includes( `${ m.stop1[ 'raw_band_cm-1' ] } cm⁻¹` ) );
		ok( 'no errors on the page (Flat)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	ok( 'the reserve in the game is the 6 units of data/constants.json', K.game.reserve_units === 6 );

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 12 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
