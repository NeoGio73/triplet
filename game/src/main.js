// Triplet: A Three-Body Solution. Boot: the game logic first, then a front end for it.
// three.js r187 (pinned), WebGPURenderer with automatic WebGL 2 fallback, TSL post-processing; Flat mode when neither.
//
// URL options:  ?tier=ultra|high|medium|low  start on a tier (skips the automatic check)
//               ?webgl                       force the WebGL 2 backend
//               ?flat                        Flat mode, no 3D (the fallback for a browser with neither backend; also
//                                            chosen under Graphics on the title screen, and then remembered)
//               ?fresh                       ignore the saved game
//               ?seed=N                      fly the mission of seed N (tests, and reproducing a student's report)

import { createGame } from './game.js';
import { $ } from './ui.js';

const params = new URLSearchParams( location.search );
const game = createGame( { params } );

// inside D2L the game may run in an iframe: offer a new tab, which keeps the mouse captured and saving working
const inIframe = ( () => { try { return window.self !== window.top; } catch ( e ) { return true; } } )();
const selfUrl = location.href.split( '#' )[ 0 ];
$( 'btnNewTab' ).href = selfUrl; $( 'newTabLink' ).href = selfUrl;
$( 'btnNewTab' ).hidden = ! inIframe;
$( 'iframeWarn' ).hidden = ! inIframe;

let view = null, reason = '';
if ( ! params.has( 'flat' ) && ! game.options.flat ) {

	try {

		const { initRenderer } = await import( './engine.js' );
		const renderer = await initRenderer( params.has( 'webgl' ) );
		const { createView3D } = await import( './view3d.js' );
		view = await createView3D( game, renderer, params );

	} catch ( e ) {

		console.warn( 'No 3D on this device; using Flat mode.', e );
		document.getElementById( 'view' )?.remove();
		reason = 'This browser has neither WebGPU nor WebGL 2, so the game runs in Flat mode: the same mission, without 3D.';

	}

}

if ( ! view ) {

	const { createFlatView } = await import( './flat.js' );
	view = createFlatView( game, { reason: reason || ( params.has( 'flat' ) ? 'Flat mode (chosen in the address).' : 'Flat mode, as you chose under Graphics.' ), noThreeD: !! reason } );

}

game.attach( view );

// automated tests drive the game through this, on the dev server only (handoff section 13)
if ( import.meta.env.DEV ) window.__game = { game, view, G: game.G };
