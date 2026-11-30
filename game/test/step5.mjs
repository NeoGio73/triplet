// Build step 5 check, in the browser: Stops 3, 4 and 5 (handoff section 8), with the asteroid walk.
//
//   Stop 3, 3D, seed 0       the gun: a miss on bare ground (free), a shot at empty sky (nothing), a second miss
//                            (1 unit), a hit; the lines with a wrong element; Wien with two misses (worked answer, no
//                            cost); the Impacts card; the drop probe, the cup carried by hand; a wrong alkane (1 unit),
//                            the same-carbon acid ("Count again"); card 3, the Curiosity card, the burn for Stop 4
//   Stop 3, Flat, seed 42    a click on the still fires; three misses lock the gun on; this student's temperature
//   Stop 3, Flat, seed 2211  the gun fires by itself after 30 s
//   Stop 4, 3D, seed 0       the sandbox (L4 holds, a far point does not), the mass ratio with a miss, the walk
//                            outside: the thrusters line, the drop test (a wrong guess costs nothing), three spots, the
//                            sighting tool (giant before star refused), the angle with a miss, the triangle; the
//                            canister and the NMR tube carried by hand; NMR Tasks 1 to 3 (a wrong anomer and a wrong
//                            sugar cost 1 unit each), the rotations; the polarimeter, the reference tube then 0.00°,
//                            Task 4; card 4, Bennu then Lucy, the burn for Stop 5
//   Stop 4, 3D, seed 2211    after 30 s the thrusters carry the student to the next post
//   Stop 4, Flat, seed 42    the walk as stills, this student's reference tube, the dial outlined at 20 s and turned
//                            at 30 s
//   Stop 5, 3D, seed 0       the search, the fall (65.6 s), the replay and its rows, the film question, a first
//                            stretch off the marks loses the reading (no reserve), the middle reading, the last
//                            reading with a miss, the clock rate and the tidal line; card 5, Gaia BH1, the burn home
//   Stop 5, Flat, seed 42    a click on the arcs, this student's two readings by the slider, the stretch done by
//                            itself after 30 s
//
//   cd game && npm run test:step5

import { readData, checker, startBrowser, open as openPage, G, text, visible, advance } from './lib.mjs';
import { STOP3, STOP4, STOP5, STILLS, norm, cross, dot } from '../src/skygeo.js';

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
		await page.waitForFunction( () => window.__game.G.heard.some( h => /Briefing for the dry lake beds/.test( h.text ) ), null, { timeout: 20000 } ); // played, and queued as a caption (the hands-on clocks run meanwhile)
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
		// the window lets go by itself once the reading it was needed for is in (an Esc now would pause the game)
		await page.waitForFunction( () => window.__game.view.debug.mode === null, null, { timeout: 8000 } );
		ok( 'after the hit the window steps back by itself', true );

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
		ok( 'the drop probe goes down', ( await st( page ) ).dropSent && ( await logOf( page ) ).some( e => e.text === 'Sent the drop probe to the basin' ) );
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

	// ================================================================ Stop 4, 3D, seed 0
	{

		const m = V.missions[ '0' ], F4 = F.stop4, W = F4.walk;
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=0' );
		await toBeat( page, 'stop4' );
		await page.waitForFunction( () => window.__game.G.heard.some( h => /Briefing for the Trojan asteroid/.test( h.text ) ), null, { timeout: 20000 } ); // played, and queued as a caption (the hands-on clocks run meanwhile)
		ok( 'radio A6 plays on arrival at the Trojan asteroid', true );
		ok( 'Stop 4 starts with the sandbox', ( await text( page, '#objective' ) ) === F4.objective.sandbox );
		await page.evaluate( () => window.__game.game.use( 'airlock' ) ); await sleep( 300 );
		ok( 'the airlock waits for the sandbox', ! await page.evaluate( () => window.__game.view.outside ) );

		// the sandbox and the mass ratio
		await page.evaluate( () => window.__game.game.use( 'nav' ) ); await sleep( 300 );
		ok( 'the navigation console shows the sandbox', await visible( page, '#panel canvas.sandbox' ) && ( await text( page, '#panelBody' ) ).includes( F4.sandbox.intro ) );
		await page.click( '#panel [data-act="nudge"]' );
		const nudged = await page.evaluate( () => window.__game.game.beat.state.sandbox.run( 60 ) );
		ok( 'nudged at L4, the asteroid circles back', ! nudged.ended && nudged.far < 0.3, nudged.far.toFixed( 3 ) );
		const far = await page.evaluate( () => { const s = window.__game.game.beat.state.sandbox; s.place( 0.2, 0.45 ); return s.run( 60 ); } );
		ok( 'let go far from L4, its path does not come back', !! far.ended || far.far > 0.6, far.ended );
		await page.click( '#panel [data-act="reset"]' );
		await page.fill( '#panel input.num', '330' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'a wrong mass ratio shows how to get it', ( await lastFeedback( page ) ) === F4.sandbox.feedback );
		await page.fill( '#panel input.num', '3300' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( '3,300 is right, and costs nothing', ( await lastFeedback( page ) ) === F4.sandbox.right && ( await G( page ) ).reserve === 6 );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the airlock', ( await text( page, '#objective' ) ) === F4.objective.airlock );

		// outside
		await page.evaluate( () => window.__game.game.use( 'airlock' ) );
		await page.waitForFunction( () => window.__game.view.outside, null, { timeout: 10000 } ); await sleep( 1200 );
		ok( 'the airlock opens onto the surface', true );
		ok( 'the visor gives the gravity and why the thrusters hold you', ( await text( page, '#visorText' ) ) === line( 'stop4.thrusters' ) );
		await page.evaluate( () => { window.__game.view.debug.player.yaw = 0; } );
		const w0 = await page.evaluate( () => window.__game.view.debug.player.pos.toArray() );
		await page.keyboard.down( 'KeyW' ); await sleep( 1000 ); await page.keyboard.up( 'KeyW' );
		const w1 = await page.evaluate( () => window.__game.view.debug.player.pos.toArray() );
		ok( 'W walks along the path outside', w1[ 2 ] < w0[ 2 ] - 0.4, `${ w0[ 2 ].toFixed( 2 ) } -> ${ w1[ 2 ].toFixed( 2 ) }` );
		await page.evaluate( () => window.__game.game.walk( 'hatch' ) ); await sleep( 200 );
		ok( 'the hatch says what is left to do outside', ( await text( page, '#toast' ) ).startsWith( 'Finish outside first:' ) );
		await page.evaluate( () => window.__game.game.walk( 'spot1' ) ); await sleep( 200 );
		ok( 'the spots wait for the drop test', ( await text( page, '#toast' ) ) === W.not_yet );
		await page.evaluate( () => window.__game.view.moveTo( 'drop' ) ); await sleep( 1300 );
		ok( 'at the first post, E uses the drop test', await page.evaluate( () => window.__game.view.debug.target?.id ) === 'drop' );
		await page.keyboard.press( 'KeyE' ); await sleep( 400 );
		ok( 'the drop test asks for a guess first', ( await text( page, '#panelBody' ) ).includes( line( 'stop4.drop_guess' ) ) );
		await page.click( '#panel .choice:text-is("Shorter than on Earth")' ); await sleep( 2200 );
		ok( 'a wrong guess is logged and costs nothing', ( await G( page ) ).reserve === 6 && ( await logOf( page ) ).some( e => e.kind === 'answer' && e.given === 'Shorter than on Earth' && e.ok === false ) );
		ok( 'the scoop falls slowly, timed on the visor', /^The scoop is falling: \d+\.\d s$/.test( await text( page, '#visorText' ) ) && parseFloat( ( await text( page, '#visorText' ) ).slice( 22 ) ) < 14.6, await text( page, '#visorText' ) );
		await page.evaluate( () => window.__game.game.beat.debug.land() ); await sleep( 300 );
		ok( 'it lands after 14.6 s, against 0.55 s on Earth', ( await text( page, '#visorText' ) ) === line( 'stop4.drop_result' ) );
		for ( const n of [ 1, 2, 3 ] ) { await page.evaluate( n => window.__game.view.moveTo( 'spot' + n ), n ); await sleep( 1100 ); await page.keyboard.press( 'KeyE' ); await sleep( 300 ); }
		ok( 'three spots scooped into the canister', ( await text( page, '#visorText' ) ) === W.full && ( await text( page, '#objective' ) ) === F4.objective.sight );

		// the sighting tool
		await page.evaluate( () => window.__game.view.moveTo( 'sight' ) ); await sleep( 1100 );
		await page.keyboard.press( 'KeyE' ); await sleep( 500 );
		ok( 'the sighting post opens the sighting tool', await page.evaluate( () => window.__game.view.debug.mode ) === 'aim' && ( await text( page, '#modeTitle' ) ) === W.sight_title && ( await text( page, '#modeAct' ) ) === W.sight_button );
		const point = d => page.evaluate( d => { const a = window.__game.view.debug.aim; a.yaw = Math.atan2( - d[ 0 ], - d[ 2 ] ); a.pitch = Math.asin( d[ 1 ] ); }, d );
		await point( STOP4.out.giant ); await page.keyboard.press( 'KeyE' ); await sleep( 250 );
		ok( 'the star comes first', ( await text( page, '#toast' ) ) === W.star_first );
		await point( norm( [ 0, 1, 0.01 ] ) ); await page.keyboard.press( 'KeyE' ); await sleep( 250 );
		ok( 'empty sky has nothing to mark', ( await text( page, '#toast' ) ) === W.nothing );
		await point( STOP4.out.star ); await page.keyboard.press( 'KeyE' ); await sleep( 250 );
		ok( 'the star is marked', ( await text( page, '#visorText' ) ) === W.marked_star && await page.$$eval( '#sightSvg circle', c => c.length ) === 1 );
		await point( STOP4.out.giant ); await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		ok( 'then the gas giant, and the visor says why it is only a point', ( await text( page, '#visorText' ) ).endsWith( line( 'stop4.sky' ) ) );
		await page.waitForFunction( t => document.getElementById( 'panelTitle' ).textContent === t && ! document.getElementById( 'panel' ).hidden, W.sight_title, { timeout: 6000 } );
		ok( 'the visor\'s scale shows the angle between the marks', await visible( page, '#panel svg.sightDial' ) );
		await page.fill( '#panel input.num', '45' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'a misread angle shows how to read the scale', ( await lastFeedback( page ) ) === W.angle_feedback );
		await page.fill( '#panel input.num', '60' ); await page.keyboard.press( 'Enter' ); await sleep( 800 );
		ok( '60° is right: the third corner of the triangle', ( await lastFeedback( page ) ) === line( 'stop4.triangle' ) );
		ok( 'the visor draws the triangle', ( await page.$$( '#panel svg polygon' ) ).length === 1 );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => window.__game.view.moveTo( 'hatch' ) ); await sleep( 1100 );
		await page.keyboard.press( 'KeyE' );
		await page.waitForFunction( () => ! window.__game.view.outside, null, { timeout: 10000 } ); await sleep( 1200 );
		ok( 'back through the airlock with the canister in hand', ( await text( page, '#toast' ) ) === 'You have the grain canister. Load it into the GC-MS, in the lab.' );

		// the lab
		await page.evaluate( () => window.__game.game.use( 'nmr' ) ); await sleep( 200 );
		ok( 'the canister does not go in the NMR', ( await text( page, '#toast' ) ) === 'The grain canister goes in the GC-MS.' );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) ); await sleep( 200 );
		await page.evaluate( () => window.__game.game.use( 'gcms' ) ); await sleep( 200 );
		await page.click( '#panel [data-act="extract"]' ); await sleep( 200 );
		ok( 'the water extract on the GC-MS: fraction 3 holds the sugars', ( await text( page, '#panelBody' ) ).includes( F4.lab.extract_done ) );
		await page.click( '#panel [data-act="tube"]' ); await sleep( 200 );
		await page.evaluate( () => window.__game.game.use( 'nmr' ) ); await sleep( 200 );
		await page.evaluate( () => window.__game.game.use( 'nmr' ) ); await sleep( 400 );
		ok( 'the NMR shows two doublets, each zoomed in hertz', ( await page.$$( '#panel .zooms .zoom' ) ).length === 2 && ( await page.$$eval( '#panel .chart text.integral', t => t.map( x => x.textContent ).join() ) ) === '0.36,0.64' );
		const N = F4.nmr;
		await page.click( '#panel .choice:text-is("Two OH protons")' ); await sleep( 200 );
		ok( 'Task 1: OH protons swap with deuterium, at no cost', ( await lastFeedback( page ) ) === N.t1_reasons[ 'Two OH protons' ] && ( await G( page ) ).reserve === 6 );
		await page.click( '#panel .choice:text-is("The H on C1 of the α and β anomers")' ); await sleep( 900 );
		await page.click( '#panel .choice:text-is("5.22 ppm, J = 3.7 Hz")' ); await sleep( 300 );
		ok( 'Task 2: the wrong anomer costs 1 unit', ( await G( page ) ).reserve === 5 && ( await lastFeedback( page ) ) === N.t2_reasons[ '5.22 ppm, J = 3.7 Hz' ] );
		await page.click( '#panel .choice:text-is("4.63 ppm, J = 7.9 Hz")' ); await sleep( 900 );
		await page.click( '#panel .choice:text-is("Fructose")' ); await sleep( 300 );
		ok( 'Task 3: the wrong sugar costs 1 unit', ( await G( page ) ).reserve === 4 && ( await lastFeedback( page ) ) === N.t3_reasons.Fructose );
		await page.click( '#panel .choice:text-is("Glucose")' ); await sleep( 900 );
		await page.fill( '#panel input.num', '50' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'the rotations: a miss shows the formula, at no cost', ( await lastFeedback( page ) ) === N.rot_feedback && ( await G( page ) ).reserve === 4 );
		await page.fill( '#panel input.num', '36' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( '36% α confirms glucose', ( await lastFeedback( page ) ) === N.rot_right );
		await page.keyboard.press( 'Escape' );

		// the polarimeter
		const Q = F4.polarimeter;
		await page.evaluate( () => window.__game.game.use( 'polarimeter' ) ); await sleep( 300 );
		ok( 'the reference tube comes first', ( await text( page, '#panel h3' ) ) === 'Reference tube: D-glucose at 0.100 g/mL' );
		await page.click( '#panel [data-act="take"]' ); await sleep( 150 );
		ok( 'a reading with the field still bright is turned back', ( await text( page, '#panel .feedback' ) ) === Q.not_dark );
		const dial = v => page.evaluate( v => { const r = document.querySelector( '#panel .dialRange' ); r.value = String( v ); r.dispatchEvent( new Event( 'input' ) ); }, v );
		await dial( - 5 );
		const bright = await page.$eval( '#panel .bar i', i => parseFloat( i.style.width ) );
		await dial( 5.24 );
		ok( 'near +5.26° the field goes dark, and the dial clicks onto it', bright > 5 && ( await text( page, '#panel p.read' ) ) === 'Dial: +5.26° · the field is dark' );
		await page.click( '#panel [data-act="take"]' ); await sleep( 300 );
		ok( 'the reference tube reads +5.26°: the instrument works', ( await page.$$eval( '#panel p.done', p => p.map( x => x.textContent ) ) )[ 0 ] === 'Reference tube, D-glucose at 0.100 g/mL in a 1.00 dm tube: +5.26°. The instrument works. Now load the asteroid sample.' );
		await page.click( '#panel [data-act="sample"]' ); await sleep( 200 );
		await dial( - 0.04 ); await page.click( '#panel [data-act="take"]' ); await sleep( 300 );
		ok( 'the asteroid sample reads 0.00°', ( await page.$$eval( '#panel p.done', p => p.map( x => x.textContent ) ) ).includes( 'Asteroid sample at 0.100 g/mL in a 1.00 dm tube: 0.00°.' ) );
		await page.click( '#panel .choice:text-is("The polarimeter is broken")' ); await sleep( 200 );
		ok( 'Task 4: the reference tube shows the instrument works, at no cost', ( await lastFeedback( page ) ) === 'The reference tube read +5.26° a moment ago, so the instrument works.' && ( await G( page ) ).reserve === 4 );
		await page.click( '#panel .choice:text-is("Equal amounts of D- and L-glucose")' );
		await page.waitForFunction( () => window.__game.G.cardReady === 4, null, { timeout: 10000 } );
		ok( 'equal amounts of D- and L-glucose: card 4 comes out', true );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		ok( 'pinning card 4 brings up the Bennu card', ( await text( page, '#panelTitle' ) ) === cardTitle( 'stop4.bennu' ) );
		await page.keyboard.press( 'Escape' ); await sleep( 500 );
		ok( 'then the Lucy card', ( await text( page, '#panelTitle' ) ) === cardTitle( 'stop4.lucy' ) && await visible( page, '#panel' ) );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the burn for the dark companion', ( await text( page, '#objective' ) ) === F4.objective.transfer );
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		await page.click( '#panel [data-act="go"]' );
		await page.waitForFunction( () => window.__game.G.beat === 'stop5' && ! window.__game.G.busy, null, { timeout: 30000 } );
		ok( 'the burn goes on to Stop 5, saved with 4 units and cards 1 to 4', await page.evaluate( () => { const s = JSON.parse( localStorage.getItem( 'triplet.v1' ) ).checkpoint; return s.beat === 'stop5' && s.reserve === 4 && s.cards.join() === '1,2,3,4'; } ) );
		ok( 'no errors on the page (Stop 4, 3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();
		void m;

	}

	// ================================================================ Stop 4, 3D, seed 2211: the thrusters carry you after 30 s
	{

		const ctx = await browser.newContext( { viewport: { width: 1100, height: 760 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=2211' );
		await page.click( '#btnStart' ); await sleep( 500 );
		await page.evaluate( () => window.__game.game.debug.beginBeat( 'stop4' ) ); await sleep( 1500 );
		await page.evaluate( () => { window.__game.game.beat.state.mass.done = true; window.__game.game.use( 'airlock' ); } );
		await page.waitForFunction( () => window.__game.game.debug.handsOn.some( h => h.target === 'walk' ), null, { timeout: 10000 } );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 31 ) );
		await page.waitForFunction( t => document.getElementById( 'panelTitle' ).textContent === t && ! document.getElementById( 'panel' ).hidden, F.stop4.walk.drop_title, { timeout: 6000 } );
		ok( 'after 30 s the thrusters carry the student to the drop test', await page.evaluate( () => window.__game.view.debug.player.pos.distanceTo( window.__game.view.debug.SF.stationPos( 'drop' ) ) ) < 0.5 );
		ok( 'no errors on the page (Stop 4, 3D, seed 2211)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Stop 4, Flat, seed 42: the walk as stills
	{

		const m = V.missions[ '42' ], W = F.stop4.walk;
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=42' );
		await page.click( '#btnStart' ); await sleep( 500 );
		await page.evaluate( () => window.__game.game.debug.beginBeat( 'stop4' ) ); await sleep( 1200 );
		await page.click( '#flat [data-console="nav"]' );
		await page.fill( '#panel input.num', '3317' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="airlock"]' ); await sleep( 300 );
		ok( 'Flat: the airlock opens on a still of the surface', ( await page.$( '#panel canvas[data-still="surface"]' ) ) !== null );
		await page.click( '#panel [data-act="out"]' ); await sleep( 300 );
		await page.click( '#panel .choice:text-is("Longer than on Earth")' ); await sleep( 1500 );
		ok( 'Flat: the scoop falls on the still, with its timer', ( await st( page ) ).walk.step === 'falling' && ( await page.$( '#panel canvas[data-still="surface"]' ) ) !== null );
		await page.evaluate( () => window.__game.game.beat.debug.land() ); await sleep( 300 );
		ok( 'Flat: the visor line says 14.6 s', ( await text( page, '#panel .visorbox' ) ) === line( 'stop4.drop_result' ) );
		const box = await page.$eval( '#panel canvas.still', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } );
		await page.mouse.click( box.x + box.w * 0.3, box.y + box.h * 0.8 ); await sleep( 200 );
		ok( 'Flat: a click on a marked spot scoops it', ( await st( page ) ).walk.scooped[ 0 ] === true );
		await page.click( '#panel [data-act="spot2"]' ); await sleep( 200 );
		await page.click( '#panel [data-act="spot3"]' ); await sleep( 300 );
		ok( 'Flat: then the sky still', ( await page.$( '#panel canvas[data-still="sky"]' ) ) !== null );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the airlock is outlined', await page.$eval( '#flat [data-console="airlock"]', b => b.classList.contains( 'outlined' ) ) );
		await page.mouse.click( ...( await stillAt( page, STILLS.stop4sky ) )( STOP4.out.star ) ); await sleep( 200 );
		await page.mouse.click( ...( await stillAt( page, STILLS.stop4sky ) )( STOP4.out.giant ) ); await sleep( 400 );
		ok( 'Flat: the star and the giant are marked, and the angle is drawn', ( await st( page ) ).walk.marks.length === 2 && await visible( page, '#panel svg.sightDial' ) );
		await page.fill( '#panel input.num', '60' ); await page.keyboard.press( 'Enter' ); await sleep( 800 );
		await page.click( '#panel [data-act="hatch"]' ); await sleep( 300 );
		ok( 'Flat: back inside, the canister is a Load sample button', ( await text( page, '#flatLoad' ) ) === 'Load sample: the grain canister' );
		await page.click( '#flatLoad' ); await sleep( 200 );
		await page.click( '#flat [data-console="gcms"]' ); await sleep( 200 );
		await page.click( '#panel [data-act="extract"]' ); await sleep( 200 );
		await page.click( '#panel [data-act="tube"]' ); await sleep( 200 );
		await page.click( '#flatLoad' ); await sleep( 200 );
		await page.evaluate( () => { const s = window.__game.game.beat.state.nmr; s.t1.solved = s.t2.solved = s.t3.solved = true; Object.assign( s.rot, { done: true, value: 36 } ); } );
		await page.click( '#flat [data-console="polarimeter"]' ); await sleep( 300 );
		ok( 'Flat: this student\'s reference tube', ( await text( page, '#panel h3' ) ) === `Reference tube: D-glucose at ${ m.stop4.concentration_g_per_mL.toFixed( 3 ) } g/mL` );
		ok( 'Flat: the dial is a slider, with the brightness as a bar', await visible( page, '#panel .dialRange' ) && await visible( page, '#panel .bar' ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 21 ) );
		ok( 'Flat: after 20 s the dial is outlined', await page.$eval( '#panel svg.dial circle', c => c.getAttribute( 'stroke' ) === '#ffd38a' ) );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 10 ) ); await sleep( 200 );
		ok( 'Flat: after 30 s the dial turns to the dark position', ( await text( page, '#panel p.read' ) ) === `Dial: +${ m.stop4.reference_tube_deg.toFixed( 2 ) }° · the field is dark` );
		await page.click( '#panel [data-act="take"]' ); await sleep( 300 );
		ok( 'Flat: and the reading is this student\'s', ( await page.$$eval( '#panel p.done', p => p.map( x => x.textContent ) ) )[ 0 ].includes( `+${ m.stop4.reference_tube_deg.toFixed( 2 ) }°` ) );
		ok( 'no errors on the page (Stop 4, Flat, seed 42)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

	// ================================================================ Stop 5, 3D, seed 0
	{

		const m = V.missions[ '0' ], F5 = F.stop5, B = F5.beacon;
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const page = await open( ctx, '?fresh&tier=low&seed=0' );
		await toBeat( page, 'stop5' );
		await page.waitForFunction( () => window.__game.G.heard.some( h => /Briefing for the dark companion/.test( h.text ) ), null, { timeout: 20000 } ); // played, and queued as a caption (the hands-on clocks run meanwhile)
		ok( 'radio A7 plays on arrival near the dark companion', true );
		ok( 'Stop 5 starts with the search', ( await text( page, '#objective' ) ) === F5.objective.search );
		await page.evaluate( () => window.__game.game.use( 'beacon' ) );
		ok( 'the beacon waits for the search', ( await text( page, '#panelBody' ) ) === F5.search.need_search );
		await page.keyboard.press( 'Escape' );
		await page.evaluate( () => { const d = window.__game.view.debug; d.player.pos.set( - 1.6, 1.65, - 6 ); d.player.yaw = Math.PI / 2; d.player.pitch = 0; } );
		await sleep( 400 );
		await page.keyboard.press( 'KeyE' ); await sleep( 400 );
		ok( 'the window\'s button says Lock on', ( await text( page, '#modeAct' ) ) === F5.search.button );
		await page.keyboard.press( 'KeyE' ); await sleep( 250 );
		ok( 'ordinary stars where the search starts', ( await text( page, '#toast' ) ) === F5.search.nothing && ! ( await st( page ) ).found );
		const point = d => page.evaluate( d => { const a = window.__game.view.debug.aim; a.yaw = Math.atan2( - d[ 0 ], - d[ 2 ] ); a.pitch = Math.asin( d[ 1 ] ); }, d );
		await point( STOP5.hole ); await sleep( 250 ); await page.keyboard.press( 'KeyE' ); await sleep( 300 );
		ok( 'the arcs lock on', ( await st( page ) ).found && ( await text( page, '#objective' ) ) === F5.objective.release );
		await sleep( 1500 );

		// the beacon
		await page.evaluate( () => window.__game.game.use( 'beacon' ) ); await sleep( 200 );
		ok( 'the console gives the ship\'s orbit: 10,000 rₛ, 295,000 km', ( await text( page, '#panelBody' ) ).includes( '10,000 rₛ (295,000 km)' ) );
		await page.click( '#panel [data-act="release"]' ); await sleep( 2200 );
		ok( 'the beacon falls, its own clock running', ( await st( page ) ).released && ! ( await st( page ) ).fell && await visible( page, '#panel canvas[data-still="fall"]' ) );
		await page.evaluate( () => window.__game.game.beat.debug.skipFall() ); await sleep( 400 );
		ok( 'the fall took 65.6 s on the beacon\'s clock', ( await text( page, '#panelBody' ) ).includes( 'The fall took 65.6 s on the beacon\'s own clock.' ) );
		ok( 'the strobe line, with this student\'s last leg', ( await text( page, '#panelBody' ) ).includes( 'The last 2,660 km took the beacon 64 ms' ) );
		await page.click( '#panel [data-act="replay"]' ); await sleep( 1500 );
		await page.evaluate( () => window.__game.game.beat.debug.skipReplay() );
		await page.evaluate( () => window.__game.game.use( 'beacon' ) ); await sleep( 300 );
		const rows = await page.$$eval( '#panel table tr', r => r.slice( 1 ).map( x => [ ...x.children ].map( c => c.textContent ) ) );
		ok( 'the replay\'s rows: 611, 688, 700 and 804 nm', rows.map( r => r[ 2 ] ).join( ' | ' ) === '611 nm, orange | 688 nm, deep red | 700 nm, the edge of what the eye sees | 804 nm, invisible', rows.map( r => r.join( ' ' ) ).join( ' | ' ) );
		ok( 'spaced 0.56 to 0.73 s', rows.map( r => r[ 1 ] ).join() === '0.56 s,0.63 s,0.64 s,0.73 s' );
		await page.click( '#panel .choice:has-text("An aldehyde")' ); await sleep( 200 );
		ok( 'the aldehyde idea is checked by the spacing, at no cost', ( await lastFeedback( page ) ).includes( '2724 ÷ 1441 = 1.89 (no unit)' ) && ( await G( page ) ).reserve === 6 );
		await page.click( '#panel .choice:has-text("Still polystyrene")' ); await sleep( 900 );
		const slide = v => page.evaluate( v => { const r = document.querySelector( '#panel .dialRange' ); r.value = String( v ); r.dispatchEvent( new Event( 'input' ) ); }, v );
		await slide( 0.95 ); await page.click( '#panel [data-act="factor"]' ); await sleep( 500 );
		const L = await logOf( page );
		ok( 'a first stretch off the marks loses the reading', ( await text( page, '#panelBody' ) ).includes( line( 'stop5.lost_reading' ) ) );
		ok( 'and spends no reserve', ( await G( page ) ).reserve === 6 && L.some( e => e.kind === 'mistake' && e.spent === false ) );
		await slide( 0.8 );
		ok( 'the middle reading stretches onto the marks at 0.800', ( await text( page, '#panel p.read' ) ).startsWith( 'Stretch: 0.800 (no unit)' ) && ( await text( page, '#panel p.read' ) ).endsWith( 'on the rest marks' ) );
		await page.click( '#panel [data-act="factor"]' ); await sleep( 400 );
		await page.fill( '#panel input.num', '25' ); await page.keyboard.press( 'Enter' ); await sleep( 1800 );
		ok( 'r = 25 rₛ from the middle reading', ( await page.$$eval( '#panel p.done', p => p.map( x => x.textContent ) ) ).includes( 'Right: √(rₛ/r) = 0.200, so r = 25 rₛ, 738 km out, falling at 0.200 c.' ) );
		ok( 'the last reading: 1601 arrives at 1095', ( await text( page, '#panelBody' ) ).includes( 'The last reading: the 1601 cm⁻¹ band arrives at 1095 cm⁻¹.' ) );
		await slide( 0.684 ); await page.click( '#panel [data-act="factor"]' ); await sleep( 400 );
		await page.fill( '#panel input.num', '12' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'a wrong last distance shows the formula, at no cost', ( await lastFeedback( page ) ) === '1 − √(rₛ/r) = 0.684, so √(rₛ/r) = 1 − 0.684, and r = 1 ÷ (1 − 0.684)² rₛ.' && ( await G( page ) ).reserve === 6 );
		await page.fill( '#panel input.num', '10' ); await page.keyboard.press( 'Enter' ); await sleep( 150 );
		ok( 'r = 10.0 rₛ, the clock rate there, and why the signal ends', ( await lastFeedback( page ) ) === 'Right: r = 10.0 rₛ = 295 km. The beacon\'s clock there runs at 1 − rₛ/r = 0.900 (no unit) of the ship\'s rate. Why the signal ends: at 295 km the stretch along the beacon passes 10,000 g per metre.' );
		await page.waitForFunction( () => window.__game.G.cardReady === 5, null, { timeout: 10000 } );
		ok( 'card 5 comes out', true );
		await page.evaluate( () => window.__game.game.use( 'board' ) );
		ok( 'pinning card 5 brings up the Gaia BH1 card, crediting ESA', ( await text( page, '#panelTitle' ) ) === cardTitle( 'stop5.gaia_bh1' ) && ( await text( page, '#panelBody' ) ).includes( 'Credit: European Space Agency (Gaia)' ) );
		await page.keyboard.press( 'Escape' );
		ok( 'the objective is the burn for home', ( await text( page, '#objective' ) ) === F5.objective.transfer );
		await page.evaluate( () => window.__game.game.use( 'nav' ) );
		await page.click( '#panel [data-act="go"]' );
		await page.waitForFunction( () => window.__game.G.beat === 'return' && ! window.__game.G.busy, null, { timeout: 30000 } );
		ok( 'the burn goes on to the Return, saved with cards 1 to 5', await page.evaluate( () => JSON.parse( localStorage.getItem( 'triplet.v1' ) ).checkpoint.cards.join() === '1,2,3,4,5' ) );
		ok( 'no errors on the page (Stop 5, 3D)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();
		void m;

	}

	// ================================================================ Stop 5, Flat, seed 42: this student's two readings
	{

		const m = V.missions[ '42' ];
		const ctx = await browser.newContext( { viewport: { width: 1100, height: 900 } } );
		const page = await open( ctx, '?fresh&flat&seed=42' );
		await page.click( '#btnStart' ); await sleep( 500 );
		await page.evaluate( () => window.__game.game.debug.beginBeat( 'stop5' ) ); await sleep( 1200 );
		await page.click( '#flat [data-console="window"]' ); await sleep( 300 );
		const at = await stillAt( page, STILLS.stop5 );
		await page.mouse.click( ...at( STOP5.hole ) ); await sleep( 300 );
		ok( 'Flat: a click on the arcs finds the dark companion', ( await st( page ) ).found );
		await page.keyboard.press( 'Escape' );
		await page.click( '#flat [data-console="beacon"]' ); await sleep( 200 );
		await page.click( '#panel [data-act="release"]' ); await sleep( 300 );
		await page.evaluate( () => window.__game.game.beat.debug.skipFall() ); await sleep( 400 );
		await page.evaluate( () => window.__game.game.beat.debug.skipReplay() );
		await page.keyboard.press( 'Escape' ); await sleep( 200 );
		await page.click( '#flat [data-console="beacon"]' ); await sleep( 300 );
		ok( 'Flat: the replay is a strip of dots', await visible( page, '#panel canvas.strip' ) );
		const fb = m.stop5[ 'first_bands_cm-1' ];
		ok( 'Flat: this student\'s first bands', ( await text( page, '#panelBody' ) ).includes( `First reading: bands at ${ fb.join( ', ' ) } cm⁻¹.` ) );
		await page.click( '#panel .choice:has-text("Still polystyrene")' ); await sleep( 900 );
		await page.evaluate( () => window.__game.game.debug.skipHandsOn( 31 ) ); await sleep( 200 );
		ok( 'Flat: after 30 s the stretch clicks onto the marks by itself', ( await text( page, '#panel p.read' ) ).startsWith( `Stretch: ${ m.stop5.first_factor.toFixed( 3 ) }` ) );
		await page.click( '#panel [data-act="factor"]' ); await sleep( 400 );
		await page.fill( '#panel input.num', String( m.stop5.first_reading_rs ) ); await page.keyboard.press( 'Enter' ); await sleep( 1800 );
		ok( 'Flat: this student\'s first distance', ( await st( page ) ).firstDone && ( await page.$$eval( '#panel p.done', p => p.map( x => x.textContent ) ) )[ 0 ].includes( `r = ${ m.stop5.first_reading_rs } rₛ` ) );
		await page.evaluate( f => { const r = document.querySelector( '#panel .dialRange' ); r.value = String( f ); r.dispatchEvent( new Event( 'input' ) ); }, m.stop5.last_factor );
		await page.click( '#panel [data-act="factor"]' ); await sleep( 400 );
		await page.fill( '#panel input.num', String( m.stop5.last_reading_rs ) ); await page.keyboard.press( 'Enter' ); await sleep( 300 );
		ok( 'Flat: this student\'s last distance', ( await lastFeedback( page ) ).startsWith( `Right: r = ${ m.stop5.last_reading_rs.toFixed( 1 ) } rₛ` ), await lastFeedback( page ) );
		await page.waitForFunction( () => window.__game.G.cardReady === 5, null, { timeout: 10000 } );
		await page.click( '#flatPin' ); await sleep( 300 );
		ok( 'Flat: card 5 is pinned', ( await page.$$eval( '#flatBoard li', l => l.length ) ) >= 2 );
		ok( 'no errors on the page (Stop 5, Flat, seed 42)', page.errors.length === 0, page.errors.slice( 0, 3 ).join( ' | ' ) );
		await ctx.close();

	}

} catch ( e ) {

	ok( 'the test ran to the end', false, e.message.split( '\n' ).slice( 0, 12 ).join( ' / ' ) );

} finally {

	await close();

}

process.exit( finish() ? 1 : 0 );
