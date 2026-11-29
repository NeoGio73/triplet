// Build step 8: the playthrough test, the checks of handoff section 13, played from the title screen to the
// completion code through each console, as a student would (Flat mode, so a run takes minutes, not an hour; the 3D
// actions are played in test/step3.mjs to test/step6.mjs).
//
//   1. seed 0 and the storyboards     seed 0's typed answers are the storyboard values, read from data/seed_vectors.json
//   2. three other seeds finish       seeds 1, 42 and 2211, every typed answer taken from data/seed_vectors.json
//   3. nothing blocks the code        a run with every answer wrong, the reserve at 0 and every impactor missed
//   4. every action in Flat mode      all five runs are in Flat mode, so every action has completed there
//   5. time                           every hands-on action completes by itself at 30 s (test/step3.mjs to step5.mjs
//                                     leave each one); the stops' time budgets add up to 52 min. A timed run by a
//                                     person is still needed for the 52 ± 5 min of real play.
//   6. saving and resuming            seed 2211 reloads at the start of every beat and goes on with Continue
//   7. captions                       every recorded line, B1 and B2 included, shows as a caption
//   8. no controller                  no gamepad call and no gamepad listener, in any run
//
//   The links are checked by test/links.mjs, which needs the open internet (npm run test:links).
//
//   cd game && npm run test:playthrough

import { readData, checker, startBrowser, open as openPage, G, text } from './lib.mjs';
import { STOP1, STOP2, STOP3, STOP4, STOP5, WORLD_DIR, norm } from '../src/skygeo.js';
import { certCode, dayKey } from '../src/code.js';
import { CONFIG } from '../src/config.js';

const V = readData( 'seed_vectors.json' );
const F = readData( 'feedback.json' );
const SCRIPT = readData( 'script.json' );
const K = readData( 'constants.json' );
const MS = readData( 'mass_spectra.json' ).compounds;
const IRN = readData( 'ir_and_nmr.json' );
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const sleep = ms => new Promise( r => setTimeout( r, ms ) );
const GRAIN = { A: 'methyl_butanoate', B: 'propylbenzene', C: 'butan-1-amine' };
const ALKANES = Object.keys( MS ).filter( k => MS[ k ].stop === 'stop3' );
const carbons = k => + /^C(\d+)/.exec( MS[ k ].formula )[ 1 ];

// record every caption shown, across the whole run
const CAPTIONS = () => { window.__caps = []; addEventListener( 'DOMContentLoaded', () => new MutationObserver( () => { const t = document.getElementById( 'captions' ).textContent.trim(); if ( t && window.__caps.at( - 1 ) !== t ) window.__caps.push( t ); } ).observe( document.getElementById( 'captions' ), { childList: true, subtree: true, characterData: true } ) ); };

// ---------------------------------------------------------------- driving the consoles

function driver( page ) {

	const ev = ( fn, arg ) => page.evaluate( fn, arg );
	const use = id => ev( id => window.__game.game.use( id ), id );
	const st = () => ev( () => window.__game.game.beat.state );
	const esc = async () => { await page.keyboard.press( 'Escape' ); await sleep( 250 ); };
	const panelOpen = () => ev( () => ! document.getElementById( 'panel' ).hidden );
	const closeAll = async () => { for ( let i = 0; i < 3 && await panelOpen(); i ++ ) await esc(); };
	async function type( value, scope = '#panel' ) {

		const inputs = await page.$$( `${ scope } .numq input.num:not([disabled])` );
		if ( ! inputs.length ) throw new Error( `no number to type ${ value } into` );
		await inputs[ 0 ].fill( String( value ) ); await inputs[ 0 ].press( 'Enter' ); await sleep( 350 );

	}

	// a typed number: right at once, or (wrong) a miss, then a second miss that brings the worked answer
	async function number( value, wrong, scope = '#panel', wait = 900 ) {

		if ( wrong ) { await type( wrong[ 0 ], scope ); await type( wrong[ 1 ], scope ); } else await type( value, scope );
		await sleep( wait );

	}

	const pick = async ( label, scope = '#panel' ) => { await page.click( `${ scope } .choice:not([disabled]):text-is(${ JSON.stringify( label ) })` ); await sleep( 300 ); };
	// a multiple choice: right at once, or (wrong) every wrong choice first, each crossed out
	async function choice( right, all, wrong, scope = '#panel', wait = 900 ) {

		if ( wrong ) for ( const c of all ) if ( c !== right ) await pick( c, scope );
		await pick( right, scope );
		await sleep( wait );

	}

	async function slide( value, sel = '#panel .dialRange, #panel .wide-range' ) {

		await page.evaluate( ( [ s, v ] ) => { const r = document.querySelector( s ); r.value = String( v ); r.dispatchEvent( new Event( 'input' ) ); }, [ sel, value ] );
		await sleep( 250 );

	}

	async function pinAndGo( stop ) {

		await page.waitForFunction( s => window.__game.G.cardReady === s, stop, { timeout: 30000 } );
		await closeAll();
		await use( 'board' ); await sleep( 400 ); // pins the card; its mission card opens
		await closeAll(); await closeAll(); // Stop 4 has two mission cards
		await use( 'nav' ); await sleep( 300 );
		const before = ( await G( page ) ).beat;
		await page.click( '#panel [data-act="go"]' );
		await page.waitForFunction( b => window.__game.G.beat !== b && ! window.__game.G.busy, before, { timeout: 60000 } );
		await sleep( 1200 );

	}

	return { ev, use, st, esc, closeAll, type, number, pick, choice, slide, pinAndGo };

}

// a direction on Stop 3's planet that is bare ground, not a basin
function groundDir() {

	const b = STOP3.basinDirs[ 0 ], p = STOP3.planet.dir;
	for ( let k = 0.2; k < 1; k += 0.05 ) { const d = norm( b.map( ( v, i ) => v + ( p[ i ] - v ) * k ) ); if ( STOP3.hit( d ) === 'ground' ) return d; }
	throw new Error( 'no bare ground' );

}

/**
 * Play one mission from the title screen to the code. wrong: every answer wrong first (typed numbers twice, every
 * wrong choice crossed out), the slow recoveries taken, every impactor missed. resume: reload and Continue at the
 * start of every beat. Returns what the run saw.
 */
async function play( seed, { wrong = false, resume = false } = {} ) {

	const m = V.missions[ String( seed ) ];
	const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
	const page = await openPage( ctx, `${ BASE }?fresh&flat&seed=${ seed }` );
	await page.addInitScript( CAPTIONS );
	await page.reload(); await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
	const D = driver( page );
	const W = x => wrong ? x : null;
	const seen = { resumed: [], reserveAtZero: false, afterZeroLogged: false };
	const tag = `seed ${ seed }${ wrong ? ', every answer wrong' : '' }`;

	async function checkpoint( beat ) {

		if ( ! resume ) return;
		const before = await G( page );
		await page.goto( `${ BASE }?flat` ); await page.waitForFunction( () => window.__game && ! document.getElementById( 'btnStart' ).disabled, null, { timeout: 60000 } );
		await page.click( '#btnContinue' ); await sleep( 1500 );
		const after = await G( page );
		seen.resumed.push( after.beat === beat && after.reserve === before.reserve && after.cards.join() === before.cards.join() && after.seed === seed );

	}

	await page.click( '#btnStart' ); await sleep( 600 );

	// ---- Departure
	await checkpoint( 'departure' );
	await D.ev( () => window.__game.game.lever( 0.9 ) ); await sleep( 600 );
	await D.use( 'nav' ); await sleep( 300 );
	await D.number( m.departure.ship_one_way_yr, W( [ m.departure.earth_one_way_yr, 99 ] ), '#panel', 300 );
	await page.waitForFunction( () => window.__game.G.beat === 'stop1' && ! window.__game.G.busy, null, { timeout: 60000 } ); await sleep( 1200 );

	// ---- Stop 1
	await checkpoint( 'stop1' );
	await D.use( 'comms' ); await D.closeAll();
	if ( wrong ) await D.ev( d => window.__game.game.aim( d ), WORLD_DIR );
	await D.ev( d => window.__game.game.aim( d ), STOP1.star.dir );
	await D.ev( d => window.__game.game.aim( d ), STOP1.basins[ 0 ].dir );
	await D.use( 'ir' ); await sleep( 300 );
	await D.pick( wrong ? 'Ester' : 'Ketone' ); await D.closeAll();
	await D.use( 'vis' ); await sleep( 300 );
	await D.slide( ( m.stop1.sodium_rest_nm[ 0 ] - m.stop1.sodium_seen_nm[ 0 ] ).toFixed( 2 ), '#panel .wide-range' ); await sleep( 900 );
	await D.type( wrong ? 1.05 : m.stop1.factor_from_readouts ); await sleep( 1000 );
	await D.number( m.stop1.closing_speed_c, W( [ 0.5, 0.6 ] ) );
	await D.closeAll();
	await D.use( 'ir' ); await sleep( 300 );
	const names = m.order[ 'stop1.compound' ].map( id => IRN.stop1_ir.candidates[ id ].name );
	await D.choice( IRN.stop1_ir.candidates[ IRN.stop1_ir.correct ].name, names, wrong );
	await D.pinAndGo( 1 );

	// ---- Stop 2
	await checkpoint( 'stop2' );
	await D.use( 'nav' ); await sleep( 300 );
	await D.type( wrong ? m.stop2.accept_period_h[ 1 ] + 5 : m.stop2.period_h ); await D.closeAll();
	await D.ev( d => window.__game.game.aim( d ), STOP2.moon.dir );
	await page.waitForFunction( () => window.__game.game.beat.state.pass, null, { timeout: 10000 } );
	await D.ev( () => window.__game.game.beat.debug.skipPass() ); await sleep( 400 );
	if ( wrong ) {

		await D.closeAll(); await D.use( 'probes' ); await sleep( 300 );
		await page.click( '#panel [data-act="wait"]' );
		await page.waitForFunction( () => window.__game.game.beat.state.pass?.thick && ! window.__game.G.busy, null, { timeout: 20000 } );
		await D.ev( () => window.__game.game.beat.debug.skipPass() ); await sleep( 400 );

	}

	await D.closeAll();
	await D.ev( () => window.__game.game.loadNow() ); await sleep( 300 );
	await D.use( 'gcms' ); await sleep( 400 );
	for ( const g of [ 'A', 'B', 'C' ] ) {

		const c = MS[ GRAIN[ g ] ], sec = `#panel section.grain[data-grain="${ g }"]`;
		await D.number( c.molecular_ion_mz, W( [ 1, 2 ] ), sec );
		await D.choice( c.molecular_ion_mz % 2 ? 'Odd' : 'Even', [ 'Odd', 'Even' ], wrong, sec );
		await D.number( c.tallest_peak_mz, W( [ 1, 2 ] ), sec );
		const order = m.order[ `stop2.grain${ g }` ].map( k => MS[ k ].name );
		await D.choice( c.name, order, wrong, sec );

	}

	await D.pinAndGo( 2 );

	// ---- Stop 3
	await checkpoint( 'stop3' );
	if ( wrong ) { for ( let i = 0; i < 3; i ++ ) await D.ev( d => window.__game.game.aim( d ), groundDir() ); await sleep( 400 ); await D.ev( d => window.__game.game.aim( d ), groundDir() ); }
	else await D.ev( d => window.__game.game.aim( d ), STOP3.basinDirs[ 0 ] );
	const s3 = await D.st();
	seen.lockedOn = wrong ? s3.hit && s3.misses === 3 : true;
	await D.use( 'vis' ); await sleep( 300 );
	for ( const e of [ 'Calcium', 'Sodium', 'Potassium' ] ) await D.choice( e, [ 'Calcium', 'Sodium', 'Potassium' ], wrong );
	await D.number( m.stop3.flash_temperature_K, W( [ 1, 2 ] ), '#panel', 1800 );
	await D.closeAll();
	await D.use( 'probes' ); await sleep( 300 );
	await page.click( '#panel [data-act="drop"]' ); await sleep( 300 );
	await D.ev( () => window.__game.game.beat.debug.skipDrill() ); await sleep( 300 );
	await D.ev( () => window.__game.game.loadNow() ); await sleep( 300 );
	await D.use( 'gcms' ); await sleep( 400 );
	const A = F.stop3.alkanes;
	for ( const [ i, k ] of ALKANES.entries() ) {

		const cn = carbons( k ), sec = `#panel section.grain[data-compound="${ i + 1 }"]`;
		await D.choice( A.alkane_names[ cn ], Object.values( A.alkane_names ).slice( 0, 5 ), wrong, sec );
		await D.choice( A.acid_names[ cn + 1 ], [ cn - 1, cn, cn + 1, cn + 2 ].map( c => A.acid_names[ c ] ), wrong, sec );

	}

	await D.pinAndGo( 3 );

	// ---- Stop 4
	await checkpoint( 'stop4' );
	await D.use( 'nav' ); await sleep( 400 );
	await D.number( 3300, W( [ 1, 2 ] ) ); await D.closeAll();
	await D.use( 'airlock' ); await sleep( 300 );
	await page.click( '#panel [data-act="out"]' ); await sleep( 300 );
	await D.pick( wrong ? F.stop4.walk.guess_shorter : F.stop4.walk.guess_longer ); await sleep( 300 );
	await D.ev( () => window.__game.game.beat.debug.land() ); await sleep( 400 );
	for ( const n of [ 1, 2, 3 ] ) { await page.click( `#panel [data-act="spot${ n }"]` ); await sleep( 250 ); }
	if ( wrong ) await D.ev( d => window.__game.game.aim( d ), STOP4.out.giant );
	await D.ev( d => window.__game.game.aim( d ), STOP4.out.star ); await sleep( 250 );
	await D.ev( d => window.__game.game.aim( d ), STOP4.out.giant ); await sleep( 400 );
	await D.number( 60, W( [ 10, 20 ] ), '#panel', 1000 );
	await page.click( '#panel [data-act="hatch"]' ); await sleep( 300 );
	await D.ev( () => window.__game.game.loadNow() ); await sleep( 300 );
	await D.use( 'gcms' ); await sleep( 300 );
	await page.click( '#panel [data-act="extract"]' ); await sleep( 300 );
	await page.click( '#panel [data-act="tube"]' ); await sleep( 300 );
	await D.ev( () => window.__game.game.loadNow() ); await sleep( 300 );
	await D.use( 'nmr' ); await sleep( 400 );
	const N = F.stop4.nmr;
	await D.choice( N.t1_choices[ 0 ], N.t1_choices, wrong );
	await D.choice( N.t2_choices[ 0 ], N.t2_choices, wrong );
	await D.choice( N.t3_choices[ 0 ], N.t3_choices, wrong );
	await D.number( 36, W( [ 1, 2 ] ) );
	await D.closeAll();
	await D.use( 'polarimeter' ); await sleep( 400 );
	if ( wrong ) await page.click( '#panel [data-act="take"]' ); // still bright: turned back
	await D.slide( m.stop4.reference_tube_deg, '#panel .dialRange' );
	await page.click( '#panel [data-act="take"]' ); await sleep( 400 );
	await page.click( '#panel [data-act="sample"]' ); await sleep( 300 );
	await D.slide( 0, '#panel .dialRange' );
	await page.click( '#panel [data-act="take"]' ); await sleep( 400 );
	await D.choice( F.stop4.polarimeter.t4_choices[ 0 ], F.stop4.polarimeter.t4_choices, wrong, '#panel', 300 );
	await D.pinAndGo( 4 );

	// ---- Stop 5
	await checkpoint( 'stop5' );
	if ( wrong ) await D.ev( d => window.__game.game.aim( d ), WORLD_DIR );
	await D.ev( d => window.__game.game.aim( d ), STOP5.hole ); await sleep( 300 );
	await D.use( 'beacon' ); await sleep( 300 );
	await page.click( '#panel [data-act="release"]' ); await sleep( 300 );
	await D.ev( () => window.__game.game.beat.debug.skipFall() ); await sleep( 500 );
	await page.click( '#panel [data-act="replay"]' ); await sleep( 400 );
	await D.ev( () => window.__game.game.beat.debug.skipReplay() );
	await D.closeAll(); await D.use( 'beacon' ); await sleep( 400 );
	const fb = m.stop5[ 'first_bands_cm-1' ];
	const film = F.stop5.beacon.film_choices.map( c => c.replace( '{{b1}}', fb[ 0 ] ) );
	await D.choice( film[ 0 ], film, wrong );
	if ( wrong ) {

		await D.slide( 0.95, '#panel .dialRange' ); await page.click( '#panel [data-act="factor"]' ); await sleep( 600 ); // off the marks: the reading is lost
		await D.slide( 0.8, '#panel .dialRange' ); await page.click( '#panel [data-act="factor"]' ); await sleep( 500 );
		await D.number( 25, [ 1, 2 ], '#panel', 1800 );

	} else {

		await D.slide( m.stop5.first_factor, '#panel .dialRange' ); await page.click( '#panel [data-act="factor"]' ); await sleep( 500 );
		await D.number( m.stop5.first_reading_rs, null, '#panel', 1800 );

	}

	await D.slide( m.stop5.last_factor, '#panel .dialRange' ); await page.click( '#panel [data-act="factor"]' ); await sleep( 500 );
	await D.number( m.stop5.last_reading_rs, W( [ 1, 2 ] ), '#panel', 300 );
	seen.lost = ( await D.st() ).lost;
	await D.pinAndGo( 5 );

	// ---- Return
	await checkpoint( 'return' );
	const R = m.return;
	await D.use( 'shelf' ); await sleep( 300 );
	await D.number( R.ee_earth_vial_percent, W( [ 50, 60 ] ), '#panel', 1300 );
	await D.number( R.ee_ship_vial_percent, W( [ 50, 60 ] ), '#panel', 1300 );
	await D.closeAll();
	await D.use( 'board' ); await sleep( 300 );
	const Vd = SCRIPT.verdict;
	await D.pick( Vd.statements[ wrong ? 0 : 1 ].text ); await sleep( 1000 );
	for ( const n of wrong ? [ 1, 2 ] : [ 3, 4 ] ) { await page.click( `#panel [data-card="${ n }"]` ); await sleep( 150 ); }
	await page.click( '#panel [data-act="support"]' ); await sleep( 300 );
	await page.click( '#panel [data-act="debrief"]' ); await sleep( 400 );
	await page.fill( '#d2lInput', `student${ seed }` ); await page.click( '#d2lGo' ); await sleep( 300 );

	const g = await G( page );
	const log = await page.evaluate( () => window.__game.G.log );
	const finishedAt = await page.evaluate( () => window.__game.G.flags.ret.finishedAt );
	seen.code = await text( page, '#codeVal' ).catch( () => '' );
	seen.expectedCode = certCode( CONFIG.codePrefix, CONFIG.codeSecret, `student${ seed }`, K.game.completion_code_points, dayKey( new Date( finishedAt ) ) );
	seen.reserve = g.reserve;
	seen.cards = g.cards;
	seen.typedRight = log.filter( e => e.kind === 'answer' ).every( e => e.ok !== false );
	seen.mistakes = log.filter( e => e.kind === 'mistake' );
	const zero = seen.mistakes.findIndex( ( e, i ) => seen.mistakes.slice( 0, i + 1 ).filter( x => x.spent ).length === K.game.reserve_units );
	seen.reserveAtZero = zero >= 0;
	seen.afterZeroLogged = zero >= 0 && seen.mistakes.slice( zero + 1 ).some( e => ! e.spent );
	await page.waitForFunction( () => window.__caps.some( c => /Thank you for bringing the samples home/.test( c ) ), null, { timeout: 120000 } ).catch( () => {} );
	seen.captions = await page.evaluate( () => window.__caps );
	seen.pad = await page.evaluate( () => ( { calls: window.__padCalls, listeners: window.__padListeners.length } ) );
	seen.errors = page.errors.slice();
	await ctx.close();
	ok( `${ tag }: the mission reaches the completion code`, seen.code === seen.expectedCode, seen.code );
	return seen;

}

try {

	// 1, 2 and 4: seeds 0, 1, 42 and 2211, every answer right, in Flat mode
	for ( const seed of [ 0, 1, 42 ] ) {

		const s = await play( seed );
		ok( `seed ${ seed }: every typed answer from seed_vectors.json is taken as right`, s.typedRight );
		ok( `seed ${ seed }: no mistakes, all five cards, a Clean rating`, s.mistakes.length === 0 && s.cards.join() === '1,2,3,4,5' && s.reserve === K.game.reserve_units );
		ok( `seed ${ seed }: no errors on the page`, s.errors.length === 0, s.errors.slice( 0, 2 ).join( ' | ' ) );
		if ( seed === 0 ) {

			// 7: every recorded line shows as a caption
			const lines = SCRIPT.radio.map( r => r.id );
			const shown = id => { const r = SCRIPT.radio.find( x => x.id === id ); const words = r.text.replace( /\{[^}]+\}/g, '' ).split( /\s+/ ).slice( 0, 6 ).join( ' ' ); return s.captions.some( c => c.includes( words ) ); };
			ok( `every recorded line shows as a caption (${ lines.join( ', ' ) })`, lines.every( shown ), lines.filter( id => ! shown( id ) ).join( ', ' ) );
			ok( 'B1 shows this student\'s two clocks', s.captions.some( c => c.includes( 'Your clock says 11.6 years. Ours says 26.7.' ) ) );
			// 8: no controller
			ok( 'no gamepad call and no gamepad listener in a whole run', s.pad.calls === 0 && s.pad.listeners === 0 );

		}

	}

	// 6: seed 2211, reloading and continuing at the start of every beat
	{

		const s = await play( 2211, { resume: true } );
		ok( 'seed 2211: saving and resuming works at the start of all seven beats', s.resumed.length === 7 && s.resumed.every( Boolean ), s.resumed.join() );
		ok( 'seed 2211: every typed answer from seed_vectors.json is taken as right', s.typedRight );
		ok( 'seed 2211: no errors on the page', s.errors.length === 0, s.errors.slice( 0, 2 ).join( ' | ' ) );

	}

	// 3: every answer wrong, the reserve at 0, every impactor missed: the code still comes
	{

		const s = await play( 0, { wrong: true } );
		ok( 'every answer wrong: the reserve reaches 0', s.reserve === 0 && s.reserveAtZero );
		ok( 'and the mistakes after that are only logged', s.afterZeroLogged );
		ok( 'every impactor missed: the gun locks on after three', s.lockedOn );
		ok( 'the first beacon reading is lost, and the middle one used', s.lost === true );
		ok( 'every answer wrong: no errors on the page', s.errors.length === 0, s.errors.slice( 0, 2 ).join( ' | ' ) );

	}

	// 5: time
	const budget = K.game.time_budget_min;
	const total = Object.values( budget ).reduce( ( a, b ) => a + b, 0 );
	ok( 'the time budgets of the seven beats add up to 52 min', total === 52, total );

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 12 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
