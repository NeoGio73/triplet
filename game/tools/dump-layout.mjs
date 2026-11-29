// Write the ship's layout, as the game builds it (src/ship.js S.layout), to ../art/layout.json for the Blender scripts.
// Run it after any change to the ship's layout:   cd game && node tools/dump-layout.mjs
//
// Coordinates are the game's: metres, y up, the bow along -z. The Blender scripts turn them into Blender's z-up frame.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { startBrowser, open, ROOT } from '../test/lib.mjs';

const { base, browser, close } = await startBrowser();
try {

	const ctx = await browser.newContext( { viewport: { width: 800, height: 600 } } );
	const page = await open( ctx, base + '?fresh&tier=low' );
	const layout = await page.evaluate( () => ( { ...window.__game.view.debug.S.layout, surface: window.__game.view.debug.SF.layout } ) );
	layout._about = 'The ship as src/ship.js builds it, written by game/tools/dump-layout.mjs. Metres; three.js frame (y up, bow along -z). Do not edit: change src/ship.js and run the tool again.';
	const out = path.join( ROOT, '..', 'art', 'layout.json' );
	writeFileSync( out, JSON.stringify( layout, null, 1 ) + '\n' );
	console.log( `wrote ${ out }: ${ layout.rooms.length } rooms, ${ layout.terminals.length } consoles, ${ layout.props.length } props, ${ layout.signs.length } signs, and the walk at Stop 4 (${ layout.surface.samples.length } ground samples)` );

} finally {

	await close();

}
