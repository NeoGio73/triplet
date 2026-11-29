// Build step 6 check, in the browser: the Return, the verdict, the debrief and the completion code (handoff section 8).
//
//   3D, seed 0      the trip home on both clocks, radio B1 (the new voice) with this student's numbers, the twin vials
//                   with misses (worked answers, no cost), the verdict "life" and its NASA line, the wrong two cards,
//                   the mission log with the verdict, the rating and every link, radio B2, the code for a D2L username
//                   (checked against Daughter's code function), and the code again after a reload
//   Flat, seed 42   this student's vials, the expected verdict with cards 3 and 4, and the code
//
//   cd game && npm run test:step6

import { readData, checker, startBrowser, open as openPage, G, text, visible, advance } from './lib.mjs';
import { certCode, dayKey } from '../src/code.js';
import { CONFIG } from '../src/config.js';

const V = readData( 'seed_vectors.json' );
const F = readData( 'feedback.json' );
const SCRIPT = readData( 'script.json' );
const LINKS = readData( 'nasa_links.json' ).links;
const K = readData( 'constants.json' );
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const open = ( ctx, query ) => openPage( ctx, BASE + query );
const sleep = ms => new Promise( r => setTimeout( r, ms ) );
const near = ( a, b, tol ) => Math.abs( a - b ) <= tol;
const logOf = page => page.evaluate( () => window.__game.G.log.map( e => ( { kind: e.kind, text: e.text, given: e.given, ok: e.ok, spent: e.spent } ) ) );
const lastFeedback = async ( page, sel = '#panel' ) => ( await page.$$eval( `${ sel } .feedback`, f => f.map( x => x.textContent ).filter( Boolean ) ) ).pop();
const V2 = SCRIPT.verdict;

async function toReturn( page ) {

	await page.click( '#btnStart' ); await sleep( 500 );
	for ( let i = 0; i < 7 && ( await G( page ) ).beat !== 'return'; i ++ ) await advance( page );
	if ( ( await G( page ) ).beat !== 'return' ) throw new Error( 'did not reach the Return' );

}

try {

	// ================================================================ 3D, seed 0
	{

		const m = V.missions[ '0' ], R = m.return, FR = F.return;
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 860 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=0' );
		await toReturn( page );
		const g = await G( page );
		ok( 'home: Earth\'s clock reads the round trip', near( g.earth, R.earth_vial_age_yr, 0.006 ) && near( g.ship, R.ship_vial_age_yr, 0.006 ), `${ g.earth.toFixed( 3 ) } and ${ g.ship.toFixed( 3 ) }` );
		await page.waitForFunction( () => /You will not know my voice/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 90000 } );
		const cap = await text( page, '#captions' );
		ok( 'radio B1, the new voice, with this student\'s clocks', cap.includes( 'MISSION CONTROL' ) && cap.includes( 'Your clock says 11.6 years. Ours says 26.7.' ) );
		ok( 'the Return starts with the twin vials', ( await text( page, '#objective' ) ) === FR.objective.vials );
		await page.evaluate( () => window.__game.game.use( 'board' ) ); await sleep( 200 );
		ok( 'before the vials, the board is the board', ( await text( page, '#panelTitle' ) ) === 'Evidence board' );
		await page.keyboard.press( 'Escape' );

		// the vials
		await page.evaluate( () => window.__game.game.use( 'shelf' ) ); await sleep( 300 );
		const body = await text( page, '#panelBody' );
		ok( 'the vials: the placeholder ketone, and why each racemizes', body.includes( '(R)-3-methylpentan-2-one' ) && body.includes( FR.vials.placeholder ) && body.includes( 'The enol form is flat at that carbon' ) );
		ok( 'the scheme of the enol step is drawn', await visible( page, '#panel .scheme svg' ) );
		await page.fill( '#panel input.num', '5' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'a wrong Earth vial: count the half-lives', ( await lastFeedback( page ) ) === 'Count the half-lives first: age ÷ 4.00 yr. Then ee = 100% × (1/2) to the power of that number.' );
		await page.fill( '#panel input.num', '7' ); await page.keyboard.press( 'Enter' ); await sleep( 1200 );
		ok( 'a second miss gives the worked answer: 6.67 half-lives, 0.98%', ( await page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) ) )[ 0 ] === '26.67 yr ÷ 4.00 yr = 6.67 half-lives, and 100% × (1/2)^6.67 = 0.98%.' );
		ok( 'and costs nothing', ( await G( page ) ).reserve === 6 );
		await page.fill( '#panel .numq:last-of-type input.num', '13.5' ); await page.keyboard.press( 'Enter' ); await sleep( 1200 );
		ok( 'the ship\'s vial: about 13.3%', ( await lastFeedback( page ) ) === FR.vials.point || ( await page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) ) ).includes( 'Right: about 13.3%. The ship\'s vial is still clearly one-handed.' ) );
		ok( 'the point: the two vials are the two clocks', ( await text( page, '#panel p.done' ) ) === FR.vials.point );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the verdict', ( await text( page, '#objective' ) ) === FR.objective.verdict );

		// the verdict
		await page.evaluate( () => window.__game.game.use( 'board' ) ); await sleep( 300 );
		ok( 'the board asks for the verdict', ( await text( page, '#panelTitle' ) ) === FR.verdict.title && ( await text( page, '#panelBody' ) ).includes( V2.prompt ) );
		ok( 'with the three statements', ( await page.$$eval( '#panel .mc .choice', b => b.map( x => x.textContent ) ) ).join( '|' ) === V2.statements.map( s => s.text ).join( '|' ) );
		await page.click( `#panel .choice:text-is("${ V2.statements[ 0 ].text }")` ); await sleep( 1200 );
		ok( '"Life" gets NASA\'s line on the Bennu sugars', ( await page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) ) )[ 0 ] === V2.responses[ '1' ] );
		await page.click( '#panel [data-act="support"]' ); await sleep( 150 );
		ok( 'two cards are needed', ( await lastFeedback( page ) ) === F.return.verdict.pick_two );
		for ( const n of [ 1, 2, 4 ] ) { await page.click( `#panel [data-card="${ n }"]` ); await sleep( 150 ); }
		ok( 'no more than two can be picked', ( await page.$$eval( '#panel [data-card][aria-pressed="true"]', b => b.map( x => x.dataset.card ) ) ).join() === '1,2' );
		await page.click( '#panel [data-card="2"]' ); await sleep( 150 );
		await page.click( '#panel [data-card="4"]' ); await sleep( 150 );
		await page.click( '#panel [data-act="support"]' ); await sleep( 300 );
		ok( 'cards 1 and 4: the strongest two are 3 and 4', ( await page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) ) ).includes( V2.support_responses.other ) );
		const L = await logOf( page );
		ok( 'the verdict and the two cards are logged, and spend nothing', L.some( e => e.text === 'The verdict' && e.given === V2.statements[ 0 ].text && e.ok === false ) && L.some( e => e.text === 'The two cards that support the verdict most' && e.given === 'card 1 and card 4' && e.ok === false ) && ( await G( page ) ).reserve === 6 );

		// the debrief and the code
		await page.click( '#panel [data-act="debrief"]' ); await sleep( 400 );
		ok( 'the debrief: the mission log', ( await text( page, '#panelTitle' ) ) === F.return.debrief.title );
		const facts = await page.$$eval( '#panel table.facts tr', r => Object.fromEntries( r.map( x => [ x.children[ 0 ].textContent, x.children[ 1 ].textContent ] ) ) );
		ok( 'with both clocks, the seed, the rating and the verdict', facts.Seed.startsWith( '0' ) && facts[ 'Ship clock' ] === '11.62 yr' && facts[ 'Earth clock' ] === '26.67 yr' && facts.Rating === 'Clean: 6 units of reserve left.' && facts.Verdict === V2.statements[ 0 ].text, JSON.stringify( facts ) );
		ok( 'and every link', ( await page.$$( '#panel ul.links-list a[target="_blank"]' ) ).length === LINKS.length );
		await page.waitForFunction( () => /Thank you for bringing the samples home/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 60000 } );
		ok( 'radio B2 plays, with its caption', true );
		await page.click( '#d2lGo' ); await sleep( 150 );
		ok( 'the code needs a D2L username', ( await text( page, '#d2lErr' ) ) === F.return.debrief.code_err );
		await page.fill( '#d2lInput', 'J.Doe@college.edu' ); await page.click( '#d2lGo' ); await sleep( 200 );
		const finishedAt = await page.evaluate( () => window.__game.G.flags.ret.finishedAt );
		const expected = certCode( CONFIG.codePrefix, CONFIG.codeSecret, 'j.doe', K.game.completion_code_points, dayKey( new Date( finishedAt ) ) );
		ok( 'the code is Daughter\'s, for this username, 8 points and the day', ( await text( page, '#codeVal' ) ) === expected, expected );
		ok( 'the code starts with TR-, and carries no placeholder warning', ( await text( page, '#codeVal' ) ).startsWith( 'TR-' ) && ! ( await text( page, '#codeOut' ) ).includes( F.return.debrief.unregistered ) );
		ok( 'worth 8 points', ( await text( page, '#codeOut' ) ).includes( 'Code for j.doe, worth 8 points.' ) );

		// a reload goes back to the code
		await page.goto( BASE + '?tier=low' ); await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
		ok( 'after a reload the title offers the finished mission', await visible( page, '#btnContinue' ) );
		await page.click( '#btnContinue' );
		await page.waitForFunction( t => document.getElementById( 'panelTitle' ).textContent === t && ! document.getElementById( 'panel' ).hidden, F.return.debrief.title, { timeout: 15000 } );
		await sleep( 300 );
		ok( 'and the same code', ( await text( page, '#codeVal' ) ) === expected );
		ok( 'no errors on the page (3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Flat, seed 42
	{

		const m = V.missions[ '42' ], R = m.return;
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=42' );
		await toReturn( page );
		await page.click( '#flat [data-console="shelf"]' ); await sleep( 300 );
		ok( 'Flat: this student\'s half-life and ages', ( await text( page, '#panelBody' ) ).includes( `halves every ${ R.ee_half_life_yr.toFixed( 2 ) } yr` ) && ( await text( page, '#panelBody' ) ).includes( `aged ${ R.earth_vial_age_yr.toFixed( 2 ) } yr` ) );
		await page.fill( '#panel input.num', String( R.ee_earth_vial_percent ) ); await page.keyboard.press( 'Enter' ); await sleep( 1200 );
		await page.fill( '#panel .numq:last-of-type input.num', String( R.ee_ship_vial_percent ) ); await page.keyboard.press( 'Enter' ); await sleep( 1200 );
		ok( 'Flat: this student\'s vials are right', await page.evaluate( () => { const s = window.__game.G.flags.ret; return s.earth.finalOk && s.ship.finalOk; } ) );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="board"]' ); await sleep( 300 );
		await page.click( `#panel .choice:text-is("${ V2.statements[ 1 ].text }")` ); await sleep( 1200 );
		ok( 'Flat: the expected verdict', ( await page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) ) )[ 0 ] === V2.responses[ '2' ] );
		await page.click( '#panel [data-card="3"]' ); await sleep( 150 );
		await page.click( '#panel [data-card="4"]' ); await sleep( 150 );
		await page.click( '#panel [data-act="support"]' ); await sleep( 300 );
		ok( 'Flat: cards 3 and 4', ( await page.$$eval( '#panel .feedback', f => f.map( x => x.textContent ) ) ).includes( V2.support_responses.right ) );
		await page.click( '#panel [data-act="debrief"]' ); await sleep( 300 );
		await page.fill( '#d2lInput', 'student42' ); await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'Flat: the code', /^TR-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test( await text( page, '#codeVal' ) ) );
		ok( 'no errors on the page (Flat, seed 42)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 12 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
