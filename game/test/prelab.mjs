// The pre-flight briefing (public/prelab/index.html) in headless Chromium: on a desktop, on a 375 px phone and with
// reduced motion. The page is one self-contained file. Every explorer is driven to a known answer, the citations and
// sources are checked, the self-check is answered, and the links between the page and the game are followed. No errors
// may reach the console.
//
//   node test/prelab.mjs            (SHOTS=<folder> also saves a full-page screenshot of each run)

import { startBrowser, checker } from './lib.mjs';

const { ok, finish } = checker();
const env = await startBrowser();
const PAGE = env.base + 'prelab/index.html';

const RUNS = [
	{ name: 'desktop', opt: { viewport: { width: 1280, height: 900 } } },
	{ name: 'phone', opt: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
	{ name: 'reduced motion', opt: { viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' } }
];

for ( const run of RUNS ) {

	const ctx = await env.browser.newContext( { deviceScaleFactor: 1, ...run.opt } );
	const page = await ctx.newPage();
	const errors = [];
	page.on( 'pageerror', e => errors.push( e.message ) );
	page.on( 'console', m => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
	const fetched = [];
	page.on( 'request', r => { if ( ! r.url().startsWith( 'data:' ) ) fetched.push( r.url() ); } );
	const res = await page.goto( PAGE, { waitUntil: 'load' } );
	await page.evaluate( () => document.fonts.ready );
	const tag = s => `${ run.name }: ${ s }`;
	const out = id => page.$eval( '#' + id, e => e.textContent.replace( /\s+/g, ' ' ).trim() );
	const click = sel => page.click( sel );
	const setRange = ( id, v ) => page.$eval( '#' + id, ( e, v ) => { e.value = v; e.dispatchEvent( new Event( 'input', { bubbles: true } ) ); }, v );

	ok( tag( 'the page loads' ), res.ok() && ( await page.title() ) === 'Triplet: pre-flight briefing' );
	ok( tag( 'only the page itself is downloaded: no font, image or script file' ), fetched.length === 1 && /prelab\/index\.html$/.test( fetched[ 0 ] ), fetched.join( ' ' ) );
	if ( run.opt.reducedMotion ) ok( tag( 'the browser reports reduced motion' ), await page.evaluate( () => matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) );

	// nothing wider than the screen
	const wide = await page.evaluate( () => ( { page: document.documentElement.scrollWidth - innerWidth,
		boxes: [ ...document.querySelectorAll( '.explorer, .stage canvas, .stage svg, .placard, .route a' ) ].filter( e => e.getBoundingClientRect().right > innerWidth + 0.5 ).length } ) );
	ok( tag( 'no sideways scroll, and every explorer fits the screen' ), wide.page <= 0 && wide.boxes === 0, JSON.stringify( wide ) );

	// citations and sources
	const cites = await page.evaluate( () => {
		const sups = [ ...document.querySelectorAll( 'sup.cite' ) ];
		const items = [ ...document.querySelectorAll( '#sources li' ) ];
		const links = items.map( li => li.querySelector( 'a' ).href );
		return { sups: sups.length, unnumbered: sups.filter( s => ! /^\[\d+(, \d+)*\]$/.test( s.textContent ) ).length,
			broken: [ ...document.querySelectorAll( 'sup.cite a' ) ].filter( a => ! document.getElementById( a.hash.slice( 1 ) ) ).length,
			items: items.length, hosts: [ ...new Set( links.map( u => new URL( u ).host ) ) ].sort(), https: links.every( u => u.startsWith( 'https://' ) ) };
	} );
	ok( tag( 'every citation is numbered and points to a source' ), cites.sups > 40 && cites.unnumbered === 0 && cites.broken === 0, `${ cites.sups } citations` );
	ok( tag( 'the sources are the textbook (OpenStax) and NASA, all https' ), cites.items === 30 && cites.https && cites.hosts.join() === 'openstax.org,science.nasa.gov,spaceplace.nasa.gov,www.jpl.nasa.gov,www.nasa.gov', cites.hosts.join() );

	// explorer 1: browse, then an unknown named by elimination
	ok( tag( 'IR explorer opens on the ketone, C=O at 1715' ), /Ketone: C=O at 1715/.test( await out( 'ir-out' ) ) );
	await click( '[data-ir-fam="acid"]' );
	ok( tag( 'IR explorer: the acid has its broad O–H' ), /2500 to 3300/.test( await out( 'ir-out' ) ) );
	await click( '[data-ir-mode="test"]' );
	let solved = false, wrongs = 0, firstWrong = '';
	for ( const k of [ 'alkane', 'alcohol', 'amine', 'aldehyde', 'ketone', 'ester', 'acid' ] ) {
		await click( `[data-ir-fam="${ k }"]` );
		const t = await out( 'ir-out' );
		if ( /^Right/.test( t ) ) { solved = true; break; }
		wrongs ++; if ( ! firstWrong ) firstWrong = t;
	}
	ok( tag( 'IR explorer: an unknown is named, and each wrong guess says why' ), solved && ( wrongs === 0 || /^Not (a|an) .+\. \S/.test( firstWrong ) ), firstWrong.slice( 0, 90 ) );

	// explorer 2: the bond cutter
	const bond = async i => { await ( await page.$$( '#ms-mol .bond' ) )[ i ].focus(); await page.keyboard.press( 'Enter' ); };
	const bonds = async () => page.$$eval( '#ms-mol .bond', b => b.length );
	ok( tag( 'bond cutter: hexane has five bonds to cut' ), await bonds() === 5 );
	await bond( 1 );
	ok( tag( 'bond cutter: hexane cut between C2 and C3 gives 29 and 57' ), /m\/z 29.*m\/z 57/.test( await out( 'ms-out' ) ) );
	ok( tag( 'bond cutter: the chart marks 57' ), ( await page.$$eval( '#ms-chart text', t => t.map( x => x.textContent ) ) ).includes( '57' ) );
	await click( '[data-ms-mol="ketone"]' );
	await click( '#ms-mcl' );
	ok( tag( 'bond cutter: McLafferty of pentan-2-one gives 58' ), /86 − 28 = 58/.test( await out( 'ms-out' ) ) );
	await bond( 1 );
	ok( tag( 'bond cutter: α cleavage of pentan-2-one gives CH₃CO⁺ at 43' ), /α cleavage.*CH₃CO.*= 43/.test( await out( 'ms-out' ) ) );
	await click( '[data-ms-mol="amine"]' );
	ok( tag( 'bond cutter: the amine’s odd M⁺ 87 is read by the nitrogen rule' ), /87 is odd/.test( await out( 'ms-out' ) ) );
	await bond( 0 ); const a72 = await out( 'ms-out' );
	await bond( 3 ); const a58 = await out( 'ms-out' );
	ok( tag( 'bond cutter: N-ethylpropylamine’s two α cleavages give 72 and 58' ), /= 72/.test( a72 ) && /= 58/.test( a58 ) );
	const cutText = await page.$$eval( '#ms-mol text', t => Math.min( ...t.map( x => x.getBoundingClientRect().height ).filter( h => h > 0 ) ) );
	ok( tag( 'bond cutter: its smallest text is still readable' ), cutText >= 10, cutText.toFixed( 1 ) + ' px' );

	// explorer 3: Henderson–Hasselbalch
	await click( '[data-hh="cell"]' );
	ok( tag( 'acetic acid at pH 7.3 is 347 to 1 carboxylate' ), /= 347 \(no unit\)/.test( await out( 'hh-out' ) ) );
	await click( '[data-hh="equal"]' );
	ok( tag( 'at pH = pKa the two forms are equal' ), /two forms are equal/.test( await out( 'hh-out' ) ) );

	// explorer 4: splitting
	await click( '#nmr-n button:nth-of-type(4)' );
	ok( tag( 'NMR: three neighbours make a 1 : 3 : 3 : 1 quartet' ), /4 lines, a quartet, in the ratio 1 : 3 : 3 : 1/.test( await out( 'nmr-out' ) ) );
	await click( '[data-mhz="600"]' );
	ok( tag( 'NMR: at 600 MHz J stays 7.0 Hz, 0.0117 ppm' ), /7\.0 Hz apart, which at 600 MHz is 0\.0117 ppm/.test( await out( 'nmr-out' ) ) );

	// explorer 5: the polarimeter
	await setRange( 'pol-d', 5.25 );
	ok( tag( 'polarimeter: the equilibrium glucose tube goes dark near +5.26°' ), /^Dark\..*\+52\.6 × 1\.00 dm × 0\.100 g\/mL = \+5\.26°/.test( await out( 'pol-out' ) ) );
	await setRange( 'pol-d', 10 );
	ok( tag( 'polarimeter: away from it the field is bright' ), /Turn the dial/.test( await out( 'pol-out' ) ) );
	await click( '#pol-s button:nth-of-type(5)' );
	await setRange( 'pol-d', 0 );
	ok( tag( 'polarimeter: the racemic sample is dark at 0.00°' ), /^Dark\. The dial reads 0\.00°.*racemic/.test( await out( 'pol-out' ) ) );

	// explorer 6: a spectrum that moved
	await setRange( 'sh-f', 0.9 );
	ok( tag( 'the polystyrene film at 0.900 arrives at 2724, 2566 and 1441' ), /arrive at 2724, 2566, 1441 cm⁻¹.*1\.891 \(no unit\), the same as at rest/.test( await out( 'sh-out' ) ) );
	await click( '[data-sh-ref="ketone"]' );
	await setRange( 'sh-f', 1.012 ); // the slider moves in steps of 0.001
	ok( tag( 'a ketone seen from a closing ship reads as an ester' ), /arrives at 1736 cm⁻¹. Read raw, that is the table value for an ester/.test( await out( 'sh-out' ) ) );
	await click( '[data-sh-mode="find"]' );
	const lockedAt = await page.evaluate( () => {
		const f = document.getElementById( 'sh-f' ), o = document.getElementById( 'sh-out' );
		for ( let v = 600; v <= 1100; v ++ ) { f.value = ( v / 1000 ).toFixed( 3 ); f.dispatchEvent( new Event( 'input' ) ); if ( /Locked on/.test( o.textContent ) ) return Number( f.value ); }
		return null;
	} );
	ok( tag( 'find the factor: sweeping the slider locks on' ), lockedAt !== null, String( lockedAt ) );

	// explorer 7: two vials
	ok( tag( 'twin vials: 20.0 yr at 0.80 c with a 5.0 yr half-life gives 6.25% and 18.9%' ), /ee = 6\.25%.*0\.600 of Earth’s.*12\.0 yr.*ee = 18\.9%/.test( await out( 'vial-out' ) ) );

	// the self-check: one wrong answer, then every right one
	const quiz = await page.evaluate( () => window.__prelab );
	const answers = await page.$$eval( '#quiz > li', l => l.length );
	ok( tag( 'the self-check has 15 questions' ), quiz.quiz === 15 && answers === 15 );
	// click each question's options in order until the feedback says Right
	let firstTry = 0;
	for ( let q = 1; q <= 15; q ++ ) {
		const opts = await page.$$( `#quiz > li:nth-child(${ q }) .options button` );
		for ( const [ i, b ] of opts.entries() ) {
			await b.click();
			const fb = await page.$eval( `#quiz > li:nth-child(${ q }) .feedback`, e => e.textContent );
			if ( /^Right/.test( fb ) ) { if ( i === 0 ) firstTry ++; break; }
			if ( ! /^Not quite\. \S/.test( fb ) ) { ok( tag( `self-check ${ q }: a wrong answer explains itself` ), false, fb ); break; }
		}
	}
	const score = await page.$eval( '#score', e => e.textContent );
	ok( tag( 'every question answered, and the score counts first tries' ), new RegExp( `All 15 answered · right first time: ${ firstTry } of 15` ).test( score ), score );
	ok( tag( 'the right answers are not always first' ), firstTry < 5, `${ firstTry } of 15 first` );

	// the way back to the game
	const boards = await page.$$eval( 'a.go', a => a.map( x => x.href === new URL( '../', location.href ).href ) );
	ok( tag( 'both Board the ship buttons go to the game' ), boards.length === 2 && boards.every( Boolean ) );

	ok( tag( 'no errors on the page' ), errors.length === 0, errors.join( ' | ' ) );
	if ( process.env.SHOTS ) await page.screenshot( { path: `${ process.env.SHOTS }/prelab-${ run.name.replace( / /g, '-' ) }.png`, fullPage: true } );
	await ctx.close();

}

// the game's title screen links to the briefing, in a new tab
const game = await ( await fetch( env.base ) ).text();
const link = game.match( /<a id="prelabLink" href="([^"]+)" target="_blank" rel="noopener"/ );
ok( 'the title screen links to the briefing in a new tab', !! link && link[ 1 ] === 'prelab/index.html' );
const linked = await fetch( new URL( link ? link[ 1 ] : 'x', env.base ) );
ok( 'that link opens the briefing', linked.ok && /<title>Triplet: pre-flight briefing<\/title>/.test( await linked.text() ) );

await env.close();
process.exit( finish() ? 1 : 0 );
