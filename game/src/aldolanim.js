// The computed aldol step on the back of evidence card 4 (handoff section 8, Stop 4: "the card back plays the
// author's computed animation of the aldol step"). The path is data/aldol_path.json, written by tools/aldol_path.py:
// GFN2-xTB with implicit water, a relaxed scan of the new C-C bond as acetaldehyde's enolate adds to acetaldehyde
// (OpenStax Organic Chemistry, Section 23.1). It is drawn twice, side by side: as computed, the enolate reaching the
// aldehyde's lower face, and its mirror image, reaching the upper face. The two faces give the two mirror images of
// 3-hydroxybutanal, which is the card's point. With reduced motion the finished step is shown still.

import { ALDOL } from './data.js';
import { el } from './ui.js';

const COL = { C: '#3a3f44', O: '#c8372d', H: '#f6f6f4' };
const RAD = { C: 0.30, O: 0.30, H: 0.17 }; // Angstrom, for the balls
const COV = { C: 0.76, O: 0.66, H: 0.31 };
const PLAY_S = 3.6, HOLD_S = 1.6;          // the step, then a pause on the product, then again
const NU = ALDOL.roles.nucleophile_C, EL = ALDOL.roles.electrophile_C;

// the computed path, and its mirror image through the aldehyde's plane (z -> -z)
const PATH = ALDOL.frames;
const MIRROR = PATH.map( f => f.map( ( [ x, y, z ] ) => [ x, y, - z ] ) );

/** The configuration each panel ends at: as computed (R), and its mirror image (S); checked by tools/aldol_path.py's
 * geometry and the test of build step 2. */
export const ALDOL_PANELS = [
	{ frames: MIRROR, title: 'From above', product: '(S)-3-hydroxybutanal' },
	{ frames: PATH, title: 'From below', product: '(R)-3-hydroxybutanal' }
];
// each panel is centred on its own path (one centre for all its frames, so the motion is real)
for ( const p of ALDOL_PANELS ) { const all = p.frames.flat(); p.centre = [ 0, 1, 2 ].map( k => all.reduce( ( s, q ) => s + q[ k ], 0 ) / all.length ); }

function view( p, cx, cy, cz ) {

	// look from the side and from above, turned 30 degrees about the vertical, so the approach runs up the panel and
	// the two flat molecules are not seen edge on
	const phi = 30 * Math.PI / 180, th = 38 * Math.PI / 180;
	let x = p[ 0 ] - cx, y = p[ 1 ] - cy, z = p[ 2 ] - cz;
	[ x, y ] = [ x * Math.cos( phi ) - y * Math.sin( phi ), x * Math.sin( phi ) + y * Math.cos( phi ) ];
	[ y, z ] = [ y * Math.cos( th ) - z * Math.sin( th ), y * Math.sin( th ) + z * Math.cos( th ) ];
	return { sx: x, sy: - z, depth: y };

}

// one scale for every frame of both panels, so both panels match
const EXTENT = ( () => { let m = 0; for ( const p of ALDOL_PANELS ) for ( const q of p.frames.flat() ) { const v = view( q, ...p.centre ); m = Math.max( m, Math.abs( v.sx ), Math.abs( v.sy ) ); } return m + 0.35; } )();

function frameAt( frames, t ) {

	const f = Math.max( 0, Math.min( frames.length - 1, t * ( frames.length - 1 ) ) ), i = Math.floor( f ), k = f - i;
	const a = frames[ i ], b = frames[ Math.min( frames.length - 1, i + 1 ) ];
	return a.map( ( p, j ) => [ 0, 1, 2 ].map( c => p[ c ] + ( b[ j ][ c ] - p[ c ] ) * k ) );

}

const dist = ( a, b ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );

function drawPanel( g, x0, w, h, panel, t ) {

	const pos = frameAt( panel.frames, t ), sym = ALDOL.atoms;
	const s = Math.min( w, h - 34 ) / ( 2 * EXTENT ), ox = x0 + w / 2, oy = ( h - 34 ) / 2 + 4;
	const P = pos.map( p => { const v = view( p, ...panel.centre ); return { x: ox + v.sx * s, y: oy + v.sy * s, d: v.depth }; } );
	// bonds: from the distances in this frame; the bond being made is dashed until it is short enough to count
	const lines = [];
	for ( let i = 0; i < pos.length; i ++ ) for ( let j = i + 1; j < pos.length; j ++ ) {

		if ( sym[ i ] === 'H' && sym[ j ] === 'H' ) continue;
		const d = dist( pos[ i ], pos[ j ] ), lim = 1.2 * ( COV[ sym[ i ] ] + COV[ sym[ j ] ] );
		const forming = ( i === NU && j === EL ) || ( i === EL && j === NU );
		if ( d <= lim ) {

			const pair = sym[ i ] + sym[ j ], dbl = ( pair === 'CC' && d < 1.40 ) || ( ( pair === 'CO' || pair === 'OC' ) && d < 1.29 );
			lines.push( { i, j, dbl, dash: false, d: ( P[ i ].d + P[ j ].d ) / 2 } );

		} else if ( forming && d < 3.05 ) lines.push( { i, j, dbl: false, dash: true, d: ( P[ i ].d + P[ j ].d ) / 2 } );

	}

	// back to front: bonds and atoms together, by depth
	const items = [ ...lines.map( l => ( { kind: 'bond', ...l } ) ), ...P.map( ( p, i ) => ( { kind: 'atom', i, d: p.d } ) ) ];
	items.sort( ( a, b ) => b.d - a.d );
	for ( const it of items ) {

		if ( it.kind === 'bond' ) {

			const a = P[ it.i ], b = P[ it.j ];
			g.strokeStyle = it.dash ? '#c98a1a' : '#5a5e62'; g.lineWidth = it.dash ? 2 : 2.4;
			g.setLineDash( it.dash ? [ 4, 4 ] : [] );
			if ( it.dbl ) {

				const nx = - ( b.y - a.y ), ny = b.x - a.x, n = Math.hypot( nx, ny ) || 1, o = 2.2;
				for ( const sgn of [ - 1, 1 ] ) { g.beginPath(); g.moveTo( a.x + sgn * nx / n * o, a.y + sgn * ny / n * o ); g.lineTo( b.x + sgn * nx / n * o, b.y + sgn * ny / n * o ); g.stroke(); }

			} else { g.beginPath(); g.moveTo( a.x, a.y ); g.lineTo( b.x, b.y ); g.stroke(); }
			g.setLineDash( [] );

		} else {

			const e = sym[ it.i ], p = P[ it.i ];
			g.fillStyle = COL[ e ]; g.strokeStyle = e === 'H' ? '#8a8a84' : '#1d2226'; g.lineWidth = 1;
			g.beginPath(); g.arc( p.x, p.y, RAD[ e ] * s, 0, 2 * Math.PI ); g.fill(); g.stroke();

		}

	}

	// what this panel shows, and how far the new bond has come
	const dcc = dist( pos[ NU ], pos[ EL ] );
	g.textAlign = 'center'; g.fillStyle = '#1d2226'; g.font = '600 12px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
	g.fillText( panel.title, ox, h - 20 );
	g.fillStyle = '#5a5a52'; g.font = '11.5px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
	g.fillText( t >= 1 ? panel.product : `new C–C ${ dcc.toFixed( 2 ) } Å`, ox, h - 5 );

}

/**
 * The figure for the back of card 4: a canvas that plays both panels in a loop, and a caption. The loop stops by
 * itself once the card leaves the page.
 */
export function aldolFigure( { reduced = false } = {} ) {

	const fig = el( 'figure', { class: 'cardfig anim' } );
	const cv = el( 'canvas', { role: 'img', 'aria-label': 'Computed animation: the enolate of acetaldehyde bonds to the C=O carbon of a second acetaldehyde, once from above and once from below the flat C=O, giving the two mirror images of 3-hydroxybutanal.' } );
	fig.append( cv, el( 'figcaption', { text: 'Computed (GFN2-xTB, in water): the enolate\'s CH₂ carbon bonds to the C=O carbon of a second acetaldehyde, and the dashed bond becomes a real one. The C=O is flat, so the enolate reaches it from above as often as from below: one face gives (S), the other (R). Then water adds H⁺ to the O⁻.' } ) );
	let start = null, raf = 0;
	const H = 190;
	function draw( now ) {

		// the card was closed or turned over: stop (a first call before the card is on the page still draws once)
		if ( ! cv.isConnected && start !== null ) { cancelAnimationFrame( raf ); return; }
		const w = cv.parentNode?.clientWidth || 300, dpr = Math.min( window.devicePixelRatio || 1, 2 );
		if ( cv.width !== Math.round( w * dpr ) ) { cv.width = Math.round( w * dpr ); cv.height = Math.round( H * dpr ); cv.style.width = w + 'px'; cv.style.height = H + 'px'; }
		const g = cv.getContext( '2d' );
		g.setTransform( dpr, 0, 0, dpr, 0, 0 );
		g.clearRect( 0, 0, w, H );
		let t = 1;
		if ( ! reduced ) {

			if ( start === null ) start = now;
			const c = ( ( now - start ) / 1000 ) % ( PLAY_S + HOLD_S );
			const u = Math.min( 1, c / PLAY_S );
			t = u < 1 ? u * u * ( 3 - 2 * u ) : 1; // ease in and out

		}
		ALDOL_PANELS.forEach( ( p, k ) => drawPanel( g, k * w / 2, w / 2, H, p, t ) );
		g.strokeStyle = '#d6d0bf'; g.lineWidth = 1; g.beginPath(); g.moveTo( w / 2, 8 ); g.lineTo( w / 2, H - 36 ); g.stroke();
		if ( ! reduced ) raf = requestAnimationFrame( draw );

	}

	// draw once the figure is on the page (it has no width before), then keep playing while it stays there
	requestAnimationFrame( draw );
	return fig;

}
