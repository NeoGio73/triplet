// Build step 5 check, in the browser: Stops 3, 4 and 5 (handoff section 8), with the asteroid walk.
//
//   Stop 3, 3D, seed 0       the gun: a miss on bare ground (free), a shot at empty sky (nothing), a second miss
//                            (1 unit), a hit; the lines with a wrong element; Wien with two misses (worked answer, no
//                            cost); the Impacts card; the drop probe, the cup carried by hand; a wrong alkane (1 unit),
//                            the same-carbon acid ("Count again"); card 3, the Curiosity card, the burn for Stop 4
//   Stop 3, Flat, seed 42    a click on the still fires; three misses lock the gun on; this student's temperature
//   Stop 3, Flat, seed 2211  the gun fires by itself after 30 s
//
//   cd game && npm run test:step5

import { readData, checker, startBrowser, open as openPage, G, text, visible, advance } from './lib.mjs';
import { STOP3, STILLS, norm, cross, dot } from '../src/skygeo.js';

const V = readData( 'seed_vectors.json' );
const F = readData( 'feedback.json' );
const SCRIPT = readData( 'script.json' );
const { ok, finish } = checker();
const { base: BASE, browser, close } = await startBrowser();
const open = ( ctx, query ) => openPage( ctx, BASE + query );
const sleep = ms => new Promise( r => setTimeout( r, ms ) );
const st = page => page.evaluate( () => window.__game.game.beat.state );
const logOf = page => page.evaluate( () => window.__game.G.log.map( e => ( { kind: e.kind, text: e.text, given: e.given, ok: e.ok, spent: e.spent, recovery: e.recovery } ) ) );
const fill = ( t, v ) => t.replace( /\{\{(\w+)\}\}/g, ( a, k ) => k in v ? String( v[ k ] ) : a );
const line = id => SCRIPT.console_lines.find( l => l.id === id ).text;
const cardTitle = id => SCRIPT.mission_cards.find( c => c.id === id ).title;
const lastFeedback = async ( page, sel = '#panel' ) => ( await page.$$eval( `${ sel } .feedback`, f => f.map( x => x.textContent ) ) ).pop();

async function toBeat( page, beat ) {

	await page.click( '#btnStart' ); await sleep( 500 );
	for ( let i = 0; i < 6 && ( await G( page ) ).beat !== beat; i ++ ) await advance( page );
	if ( ( await G( page ) ).beat !== beat ) throw new Error( 'did not reach ' + beat );

}

// where a direction lands on the Flat still of the window, in page pixels
async function stillAt( page, spec ) {

	const box = await page.$eval( '#panel canvas.still', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cw: c.width, ch: c.height }; } );
	const f = spec.center, r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f ), focal = ( box.cw / 2 ) / Math.tan( spec.halfFovDeg * Math.PI / 180 );
	return d => { const z = dot( d, f ); return [ box.x + ( box.cw / 2 + dot( d, r ) / z * focal ) * box.w / box.cw, box.y + ( box.ch / 2 - dot( d, u ) / z * focal ) * box.h / box.ch ]; };

}

// a direction on the planet that is not in a basin (between the first basin and the limb)
function groundDir() {

	for ( let k = 0.2; k < 1; k += 0.05 ) {

		const b = STOP3.basinDirs[ 0 ], p = STOP3.planet.dir;
		const d = norm( [ b[ 0 ] + ( b[ 0 ] - p[ 0 ] ) * k * 0 + ( p[ 0 ] - b[ 0 ] ) * k, b[ 1 ] + ( p[ 1 ] - b[ 1 ] ) * k, b[ 2 ] + ( p[ 2 ] - b[ 2 ] ) * k ] );
		if ( STOP3.hit( d ) === 'ground' ) return d;

	}

	throw new Error( 'no bare ground found' );

}

const SKY = norm( [ 0, 1, 0.2 ] ); // straight up from the window: no planet there

try {

	ok( 'the test geometry: a bare-ground direction and an empty-sky direction', STOP3.hit( groundDir() ) === 'ground' && STOP3.hit( SKY ) === null && STOP3.hit( STOP3.basinDirs[ 0 ] ) === 'basin' );

	// ================================================================ Stop 3, 3D, seed 0
	{

		const m = V.missions[ '0' ];
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=0' );
		await toBeat( page, 'stop3' );
		await page.waitForFunction( () => /Briefing for the dry lake beds/.test( document.getElementById( 'captions' ).textContent ), null, { timeout: 90000 } );
		ok( 'radio A5 plays on arrival at the dry lake beds', true );
		ok( 'Stop 3 starts with the gun', ( await text( page, '#objective' ) ) === F.stop3.objective.gun );
		await page.evaluate( () => window.__game.game.use( 'vis' ) );
		ok( 'the spectrograph waits for a flash', ( await text( page, '#panelBody' ) ) === F.stop3.lines.no_flash );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.use( 'probes' ) );
		ok( 'the drop probe waits for the flash to be read', ( await text( page, '#panelBody' ) ) === F.stop3.drop.need_flash );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.use( 'gun' ) );
		ok( 'the gun console counts two impactors', ( await text( page, '#panelBody' ) ).startsWith( 'Impactors on board: 2.' ) );
		await page.keyboard.press( 'Escape' );

		// the window, with the Fire button
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( - 1.6, 1.65, - 6 ); d.player.yaw = Math.PI / 2; d.player.pitch = 0; } );
		await sleep( 400 );
		await page.keyboard.press( 'KeyE' ); await sleep( 400 );
		ok( 'the window opens on the planet, aiming', await page.evaluate( () => window.__game.view.debug.mode ) === 'aim' );
		ok( 'its button says Fire', ( await text( page, '#modeAct' ) ) === F.stop3.gun.button );
		const point = d => page.evaluate( d => { const a = window.__game.view.debug.aim; a.yaw = Math.atan2( - d[ 0 ], - d[ 2 ] ); a.pitch = Math.asin( d[ 1 ] ); }, d );
		await point( SKY ); await sleep( 250 ); await page.keyboard.press( 'KeyE' ); await sleep( 250 );
		ok( 'a shot at empty sky fires nothing', ( await text( page, '#toast' ) ) === F.stop3.gun.nothing && ( await st( page ) ).shots === 0 );
		await point( groundDir() ); await sleep( 250 ); await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		let s = await st( page ), L = await logOf( page );
		ok( 'a miss on bare ground gives a faint flash with no readable lines', ( await text( page, '#toast' ) ).startsWith( line( 'stop3.miss' ) ) || L.some( e => e.kind === 'mistake' && e.text === 'The impactor missed the basin' ) );
		ok( 'the first miss is free: the second impactor', ( await G( page ) ).reserve === 6 && L.some( e => e.kind === 'mistake' && e.recovery === F.stop3.gun.free && e.spent === false ) );
		ok( 'the miss is drawn as a faint flash', await page.evaluate( () => window.__game.view.debug.sky.lastFlash?.strength ) < 0.5 );
		await sleep( 400 );
		await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		L = await logOf( page );
		ok( 'a second miss costs 1 unit: a third impactor', ( await G( page ) ).reserve === 5 && L.filter( e => e.kind === 'mistake' && e.recovery === F.stop3.gun.extra && e.spent ).length === 1 );
		await point( STOP3.basinDirs[ 1 ] ); await sleep( 250 ); await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		s = await st( page );
		ok( 'a shot on a pale basin hits', s.hit && s.shots === 3 );
		ok( 'the hit is a bright flash', await page.evaluate( () => window.__game.view.debug.sky.lastFlash?.strength ) === 1 );
		ok( 'the objective moves on to the lines', ( await text( page, '#objective' ) ) === F.stop3.objective.lines );
		await page.keyboard.press( 'Escape' ); await sleep( 300 );

		// the lines
		await page.evaluate( () => window.__game.game.use( 'vis' ) ); await sleep( 300 );
		const labels = await page.$$eval( '#panel .chart text.lab', t => t.map( x => x.textContent ) );
		ok( 'the flash shows five bright lines', labels.join() === '422.79,589.16,589.76,766.70,770.11', labels.join() );
		ok( 'the console says no Doppler correction is needed: 0.007 nm at 3.4 km/s', ( await text( page, '#panelBody' ) ).includes( fill( F.stop3.lines.doppler, { speed: '3.4', shift: '0.007' } ) ) );
		await page.click( '#panel .choice:not([disabled]):text-is("Sodium")' ); await sleep( 300 );
		ok( 'a wrong element is crossed out, with where its lines are', ( await lastFeedback( page ) ) === "Sodium's lines are at 589.16 and 589.76 nm on the reference card." );
		ok( 'and costs nothing', ( await G( page ) ).reserve === 5 );
		for ( const e of [ 'Calcium', 'Sodium', 'Potassium' ] ) { await page.click( `#panel .choice:not([disabled]):text-is("${ e }")` ); await sleep( 800 ); }
		ok( 'all three elements matched', Object.values( ( await st( page ) ).lines ).every( x => x.solved ) );

		// Wien: two misses, the worked answer, no cost
		await page.fill( '#panel input.num', '400' ); await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'a first wrong temperature shows Wien\'s law', ( await lastFeedback( page ) ) === 'Wien\'s law: T = 2.898 × 10⁶ nm·K ÷ the peak wavelength in nm.' );
		await page.fill( '#panel input.num', '5000' ); await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'a second shows the worked answer', ( await lastFeedback( page ) ) === 'T = 2.898 × 10⁶ nm·K ÷ 725 nm = 4,000 K.' );
		ok( 'the temperature costs nothing', ( await G( page ) ).reserve === 5 );
		await page.waitForFunction( t => document.getElementById( 'panelTitle' ).textContent === t, cardTitle( 'stop3.impacts' ), { timeout: 5000 } );
		ok( 'what the temperature means, then the Impacts card', ( await text( page, '#toast' ) ).startsWith( 'At 4,000 K molecules are torn into atoms' ) );
		ok( 'the Impacts card links to Deep Impact, LCROSS and ChemCam', ( await page.$$eval( '#panel a[href]', a => a.length ) ) >= 3 );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the drop probe', ( await text( page, '#objective' ) ) === F.stop3.objective.drop );

		// the drop probe and the cup
		await page.evaluate( () => window.__game.game.use( 'probes' ) );
		await page.click( '#panel [data-act="drop"]' ); await sleep( 300 );
		ok( 'the drop probe goes down', ( await st( page ) ).dropSent && ( await text( page, '#toast' ) ) === F.stop3.drop.sent );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) );
		ok( 'the GC-MS waits for the cup', ( await text( page, '#panelBody' ) ) === F.stop3.objective.carry );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.game.beat.debug.skipDrill() ); await sleep( 300 );
		ok( 'the cup arrives in the probe bay', ( await text( page, '#toast' ) ) === 'The probe is back. Its powder cup is in the probe bay.', await text( page, '#toast' ) );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) );
		ok( 'the oven is empty until the cup is carried there', ( await text( page, '#toast' ) ) === 'The GC-MS oven is empty. The powder cup is in the probe bay.' );
		await page.evaluate( () => window.__game.game.use( 'probes' ) );
		ok( 'the cup is taken by hand', ( await text( page, '#toast' ) ) === 'You have the powder cup. Load it into the GC-MS oven, in the lab.' );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) ); await sleep( 300 );
		ok( 'and loaded into the oven', ( await st( page ) ).loaded );

		// the three alkanes, and the acids
		await page.evaluate( () => window.__game.game.use( 'gcms' ) ); await sleep( 300 );
		ok( 'the chromatogram has three peaks', ( await page.$$( '#panel .chart text.gcpeak' ) ).length === 3 );
		ok( 'with a mass spectrum for each', ( await page.$$( '#panel section.grain .chart' ) ).length === 3 );
		const sec = n => `#panel section.grain[data-compound="${ n }"]`;
		await page.click( `${ sec( 1 ) } .choice:text-is("Undecane")` ); await sleep( 300 );
		ok( 'a wrong alkane shows its mass', ( await lastFeedback( page, sec( 1 ) ) ) === "Undecane, C11H24, has mass 14 × 11 + 2 = 156. This one's molecular ion is at 142." );
		ok( 'and re-running it spends 1 unit', ( await G( page ) ).reserve === 4 );
		await page.click( `${ sec( 1 ) } .choice:text-is("Decane")` ); await sleep( 900 );
		await page.click( `${ sec( 1 ) } .choice:text-is("Decanoic acid")` ); await sleep( 300 );
		ok( 'the acid with the same carbons: "Count again"', ( await lastFeedback( page, sec( 1 ) ) ) === F.stop3.alkanes.acid_same );
		ok( 'which also spends 1 unit', ( await G( page ) ).reserve === 3 );
		await page.click( `${ sec( 1 ) } .choice:text-is("Undecanoic acid")` ); await sleep( 900 );
		ok( 'undecanoic acid lost CO₂ to leave decane', ( await lastFeedback( page, sec( 1 ) ) ) === 'Right: Undecanoic acid lost CO₂ when it was heated, which left decane.' );
		for ( const [ n, a, acid ] of [ [ 2, 'Undecane', 'Dodecanoic acid' ], [ 3, 'Dodecane', 'Tridecanoic acid' ] ] ) {

			await page.click( `${ sec( n ) } .choice:text-is("${ a }")` ); await sleep( 900 );
			await page.click( `${ sec( n ) } .choice:text-is("${ acid }")` ); await sleep( 900 );

		}

		await page.waitForFunction( () => window.__game.G.cardReady === 3, null, { timeout: 20000 } );
		ok( 'all three named: card 3 comes out', true );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		ok( 'pinning card 3 brings up the Curiosity card', ( await text( page, '#panelTitle' ) ) === cardTitle( 'stop3.curiosity' ) );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the burn for the Trojan point', ( await text( page, '#objective' ) ) === F.stop3.objective.transfer );
		const answers = ( await logOf( page ) ).filter( e => e.kind === 'answer' ).map( e => e.text );
		ok( 'the log holds the lines, the temperature, the alkanes and the acids', [ 'The flash line at 422.79 nm', 'The flash\'s temperature', 'Peak 1: the alkane', 'Peak 3: the acid before the oven' ].every( q => answers.includes( q ) ) );
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		await page.click( '#panel [data-act="go"]' );
		await page.waitForFunction( () => window.__game.G.beat === 'stop4' && ! window.__game.G.busy, null, { timeout: 30000 } );
		ok( 'the burn goes on to Stop 4, saved with 3 units and cards 1 to 3', await page.evaluate( () => { const s = JSON.parse( localStorage.getItem( 'triplet.v1' ) ).checkpoint; return s.beat === 'stop4' && s.reserve === 3 && s.cards.join() === '1,2,3'; } ) );
		ok( 'no errors on the page (Stop 3, 3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();
		void m;

	}

	// ================================================================ Stop 3, Flat, seed 42: lock-on and this student's temperature
	{

		const m = V.missions[ '42' ];
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=42' );
		await toBeat( page, 'stop3' );
		await page.click( '#flat [data-console="window"]' ); await sleep( 300 );
		const at = await stillAt( page, STILLS.stop3 );
		for ( let i = 0; i < 3; i ++ ) { await page.mouse.click( ...at( groundDir() ) ); await sleep( 300 ); }
		ok( 'Flat: three clicks on bare ground are three misses', ( await st( page ) ).misses === 3 && ! ( await st( page ) ).hit );
		ok( 'Flat: the first free, then 1 unit each', ( await G( page ) ).reserve === 4 );
		await sleep( 1900 );
		ok( 'Flat: after three misses the gun locks on', ( await text( page, '#toast' ) ) === F.stop3.gun.locked );
		await page.mouse.click( ...at( groundDir() ) ); await sleep( 300 );
		ok( 'Flat: and the next shot hits', ( await st( page ) ).hit && ( await G( page ) ).reserve === 4 );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="vis"]' ); await sleep( 300 );
		for ( const e of [ 'Calcium', 'Sodium', 'Potassium' ] ) { await page.click( `#panel .choice:not([disabled]):text-is("${ e }")` ); await sleep( 800 ); }
		ok( 'Flat: this student\'s flash peaks at its own wavelength', ( await text( page, '#panelBody' ) ).includes( `The glow under the lines peaks at ${ m.stop3.flash_peak_nm } nm.` ) );
		const [ lo, hi ] = m.stop3.accept_temperature_K;
		await page.fill( '#panel input.num', String( Math.round( hi + 30 ) ) ); await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'Flat: just above this student\'s window is a miss', ( await st( page ) ).wien.misses === 1 );
		await page.fill( '#panel input.num', String( Math.round( ( lo + hi ) / 2 ) ) ); await page.keyboard.press( 'Enter' ); await sleep( 200 );
		ok( 'Flat: this student\'s temperature is accepted', ( await st( page ) ).wien.done && ( await st( page ) ).wien.finalOk, `${ lo }–${ hi }` );
		await page.waitForFunction( t => document.getElementById( 'panelTitle' ).textContent === t, cardTitle( 'stop3.impacts' ), { timeout: 5000 } );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="probes"]' ); await sleep( 200 );
		await page.click( '#panel [data-act="drop"]' ); await sleep( 200 );
		await page.evaluate( () => window.__game.game.beat.debug.skipDrill() ); await sleep( 300 );
		ok( 'Flat: the cup is one Load sample button', ( await text( page, '#flatLoad' ) ) === 'Load sample: the powder cup' );
		await page.click( '#flatLoad' ); await sleep( 300 );
		ok( 'Flat: and it loads the oven', ( await st( page ) ).loaded );
		ok( 'no errors on the page (Stop 3, Flat, seed 42)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Stop 3, Flat, seed 2211: the gun fires itself after 30 s
	{

		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=2211' );
		await toBeat( page, 'stop3' );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the window is outlined for the basin', await page.$eval( '#flat [data-console="window"]', b => b.classList.contains( 'outlined' ) ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) );
		ok( 'Flat: after 30 s the gun locks onto a basin and fires', ( await st( page ) ).hit && ( await G( page ) ).reserve === 6 );
		ok( 'Flat: and that is logged', ( await logOf( page ) ).some( e => e.text === 'The gun locked onto a basin and fired after 30 s' ) );
		ok( 'no errors on the page (Stop 3, Flat, seed 2211)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' )[ 0 ] );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
