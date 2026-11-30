// The picture on the front of each evidence card (handoff 7.1: "each showing the spectrum or reading that earned it";
// the words of data/script.json front_shows say what each one is). Each is a small SVG drawn from the same data and the
// same band shapes as its stop, with this student's numbers. The board panel shows it as it is; the 3D cards on the
// board, and the card in the student's hand, paint it onto their canvases (src/ship.js drawCard).
//
// The SVG carries its own colours and fonts, because an SVG drawn as an image onto a canvas gets no CSS from the page.

import { MS, K } from './data.js';
import { irTransmittance } from './spectra.js';

export const FIG_W = 300, FIG_H = 140;

const INK = '#1d2226', DIM = '#6a6a62', GRID = '#cfc8b6', TRACE = '#24508f', MARK = '#b03a2e';
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const esc = t => String( t ).replace( /[&<>"]/g, c => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ c ] );
const n1 = v => v.toFixed( 1 );
const txt = ( x, y, t, { size = 11, fill = INK, anchor = 'middle', weight = 400 } = {} ) =>
	`<text x="${ n1( x ) }" y="${ n1( y ) }" font-size="${ size }" fill="${ fill }" text-anchor="${ anchor }" font-weight="${ weight }">${ esc( t ) }</text>`;
const line = ( x1, y1, x2, y2, stroke, w = 1, extra = '' ) => `<line x1="${ n1( x1 ) }" y1="${ n1( y1 ) }" x2="${ n1( x2 ) }" y2="${ n1( y2 ) }" stroke="${ stroke }" stroke-width="${ w }"${ extra }/>`;
const arrowHead = ( x, y, dir, fill ) => `<path d="M${ n1( x ) } ${ n1( y ) } l${ - dir * 6 } -3.5 v7 Z" fill="${ fill }"/>`;

/** An IR trace over [lo, hi] cm⁻¹ (wavenumber falls to the right) inside box { x, y, w, h }. */
function irTrace( bands, lo, hi, box, { stroke = TRACE, dash = '' } = {} ) {

	const X = v => box.x + ( hi - v ) / ( hi - lo ) * box.w, Y = T => box.y + ( 1 - T / 100 ) * box.h;
	const pts = [];
	for ( let i = 0; i <= box.w * 2; i ++ ) { const v = hi - ( hi - lo ) * i / ( box.w * 2 ); pts.push( `${ n1( X( v ) ) },${ n1( Y( irTransmittance( bands, v ) ) ) }` ); }
	return { X, Y, svg: `<polyline points="${ pts.join( ' ' ) }" fill="none" stroke="${ stroke }" stroke-width="1.4"${ dash ? ` stroke-dasharray="${ dash }"` : '' }/>` };

}

/** Card 1: the corrected IR spectrum of the frost, with the C=O band at 1715 cm⁻¹ (as drawn at Stop 1). */
function card1( m ) {

	const box = { x: 18, y: 22, w: 270, h: 88 }, lo = 600, hi = 4000, band = m.stop1[ 'corrected_band_cm-1' ];
	const tr = irTrace( [ [ band, 0.88, 22 ] ], lo, hi, box );
	let s = '';
	for ( const v of [ 4000, 3000, 2000, 1000 ] ) s += line( tr.X( v ), box.y, tr.X( v ), box.y + box.h, GRID ) + txt( tr.X( v ), box.y + box.h + 13, String( v ), { size: 10, fill: DIM } );
	s += line( box.x, box.y + box.h, box.x + box.w, box.y + box.h, DIM );
	s += tr.svg + txt( tr.X( band ), 14, `C=O ${ band } cm⁻¹`, { size: 12, weight: 600, fill: MARK } );
	s += txt( box.x + box.w, FIG_H - 2, 'wavenumber / cm⁻¹', { size: 10, fill: DIM, anchor: 'end' } );
	return s;

}

/** Card 2: three small mass spectra, one per grain, with each one's tallest peak marked. */
function card2() {

	const grains = [ [ 'methyl_butanoate', 'Methyl butanoate' ], [ 'propylbenzene', 'Propylbenzene' ], [ 'butan-1-amine', 'Butan-1-amine' ] ];
	let s = '';
	grains.forEach( ( [ key, name ], i ) => {

		const c = MS[ key ], top = c.molecular_ion_mz, hi = Math.ceil( ( top + 8 ) / 10 ) * 10, lo = 10;
		const box = { x: 6 + i * 98, y: 34, w: 88, h: 76 };
		const X = mz => box.x + ( mz - lo ) / ( hi - lo ) * box.w, Y = p => box.y + ( 1 - p / 100 ) * box.h;
		s += txt( box.x + box.w / 2, 12, name, { size: 10.5, weight: 600 } );
		s += line( box.x, box.y + box.h, box.x + box.w, box.y + box.h, DIM );
		for ( const [ mz, p ] of c.peaks ) if ( p >= 3 || mz === top ) s += line( X( mz ), box.y + box.h, X( mz ), Y( Math.max( p, 1.5 ) ), mz === c.tallest_peak_mz ? MARK : TRACE, 1.6 );
		s += txt( X( c.tallest_peak_mz ), box.y - 4, String( c.tallest_peak_mz ), { size: 10.5, weight: 600, fill: MARK } );
		s += txt( box.x + box.w / 2, box.y + box.h + 13, `M⁺ ${ top }`, { size: 10, fill: DIM } );

	} );
	s += txt( FIG_W / 2, FIG_H - 2, 'm/z (no unit) · red: the tallest peak', { size: 10, fill: DIM } );
	return s;

}

/** Card 3: the three GC peaks of similar size (as drawn at Stop 3), labelled by the acids they came from. */
function card3() {

	const sizes = [ 0.93, 1.0, 0.9 ], box = { x: 10, y: 26, w: 280, h: 86 };
	const at = [ 0.25, 0.5, 0.75 ];
	const y = f => { let a = 0.02; sizes.forEach( ( h, i ) => { const q = ( f - at[ i ] ) / 0.03; a += h * Math.exp( - q * q / 2 ); } ); return a; };
	const pts = [];
	for ( let i = 0; i <= box.w; i ++ ) { const f = i / box.w; pts.push( `${ n1( box.x + f * box.w ) },${ n1( box.y + box.h - Math.min( 1, y( f ) ) * box.h * 0.92 ) }` ); }
	let s = line( box.x, box.y + box.h, box.x + box.w, box.y + box.h, DIM ) + `<polyline points="${ pts.join( ' ' ) }" fill="none" stroke="${ TRACE }" stroke-width="1.4"/>`;
	[ 'C₁₁', 'C₁₂', 'C₁₃' ].forEach( ( label, i ) => { s += txt( box.x + at[ i ] * box.w, box.y + box.h - sizes[ i ] * box.h * 0.92 - 7, label, { size: 12, weight: 600, fill: MARK } ); } );
	s += txt( box.x + box.w, FIG_H - 2, 'retention time →', { size: 10, fill: DIM, anchor: 'end' } );
	return s;

}

/** One polarimeter field of view, dark at its reading, with the analyzer's axis turned to that angle. */
function field( cx, cy, r, deg, title, reading ) {

	const a = ( deg - 90 ) * Math.PI / 180, dx = Math.cos( a ) * ( r + 6 ), dy = Math.sin( a ) * ( r + 6 );
	let s = `<circle cx="${ cx }" cy="${ cy }" r="${ r }" fill="#2b2a24" stroke="${ DIM }" stroke-width="2"/>`;
	s += line( cx, cy - r - 6, cx, cy + r + 6, GRID, 1, ' stroke-dasharray="2 3"' ); // where 0° is
	s += line( cx - dx, cy - dy, cx + dx, cy + dy, '#e0b25a', 1.6 ); // the analyzer's axis
	s += txt( cx, cy + r + 20, title, { size: 10.5, fill: DIM } ) + txt( cx, cy + r + 36, reading, { size: 13, weight: 600 } );
	return s;

}

/** Card 4: the polarimeter dark at 0.00° for the sample, beside the reference tube dark at its own reading. */
function card4( m ) {

	const ref = m.stop4.reference_tube_deg;
	return field( 78, 48, 34, ref, 'Reference tube, D-glucose', `+${ ref.toFixed( 2 ) }°` ) + field( 222, 48, 34, 0, 'Asteroid sample', '0.00°' );

}

/** Card 5: the two corrections side by side: Stop 1's band sliding down to 1715, Stop 5's bands stretching back up. */
function card5( m ) {

	let s = '';
	// Stop 1: the raw band (dashed) and where it belongs (solid), with an arrow between them
	{
		const raw = m.stop1[ 'raw_band_cm-1' ], to = m.stop1[ 'corrected_band_cm-1' ], lo = 1670, hi = 1780, box = { x: 8, y: 30, w: 112, h: 72 };
		const a = irTrace( [ [ raw, 0.8, 12 ] ], lo, hi, box, { stroke: DIM, dash: '3 2' } ), b = irTrace( [ [ to, 0.8, 12 ] ], lo, hi, box );
		s += txt( box.x + box.w / 2, 11, 'Stop 1: corrected down', { size: 10.5, weight: 600 } );
		s += line( box.x, box.y + box.h, box.x + box.w, box.y + box.h, DIM ) + a.svg + b.svg;
		const y = box.y - 4;
		s += line( a.X( raw ), y, b.X( to ) - 6, y, MARK, 1.4 ) + arrowHead( b.X( to ), y, 1, MARK );
		// the raw band sits left of where it belongs, so its label ends at its dip and the corrected one starts at its own
		s += txt( a.X( raw ) + 2, box.y + box.h + 13, String( raw ), { size: 10, fill: DIM, anchor: 'end' } ) + txt( b.X( to ) - 2, box.y + box.h + 13, String( to ), { size: 10.5, weight: 600, anchor: 'start' } );
	}
	// Stop 5: the received bands (dashed) and the rest marks they stretch back to (solid)
	{
		const got = m.stop5[ 'first_bands_cm-1' ], rest = K.game.stop5[ 'polystyrene_rest_cm-1' ].map( Math.round ), lo = 1300, hi = 3200, box = { x: 138, y: 30, w: 154, h: 72 };
		const a = irTrace( got.map( v => [ v, 0.7, 14 ] ), lo, hi, box, { stroke: DIM, dash: '3 2' } ), b = irTrace( rest.map( v => [ v, 0.7, 14 ] ), lo, hi, box );
		s += txt( box.x + box.w / 2, 11, 'Stop 5: stretched back up', { size: 10.5, weight: 600 } );
		s += line( box.x, box.y + box.h, box.x + box.w, box.y + box.h, DIM ) + a.svg + b.svg;
		got.forEach( ( v, i ) => { const y = box.y - 4 - ( i % 2 ) * 7; s += line( a.X( v ), y, b.X( rest[ i ] ) + 6, y, MARK, 1.4 ) + arrowHead( b.X( rest[ i ] ), y, - 1, MARK ); } );
		// the two highest rest bands sit too close to label one by one, so the three rest positions are one line under the axis
		s += txt( box.x + box.w / 2, box.y + box.h + 13, rest.join( ', ' ) + ' cm⁻¹', { size: 10, weight: 600 } );
	}
	s += txt( FIG_W / 2, FIG_H - 2, 'dashed: as received · solid: corrected', { size: 10, fill: DIM } );
	return s;

}

const DRAW = { 1: card1, 2: card2, 3: card3, 4: card4, 5: card5 };

/**
 * The front picture of card `stop` as a self-contained SVG string, with this student's numbers (m: the mission).
 * label: what it shows, for screen readers (data/script.json front_shows). width/height set its size as an image.
 */
export function cardFigure( stop, m, label = '' ) {

	const body = DRAW[ stop ] ? DRAW[ stop ]( m ) : '';
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ FIG_W } ${ FIG_H }" width="${ FIG_W * 2 }" height="${ FIG_H * 2 }" role="img" aria-label="${ esc( label ) }" font-family='${ FONT }'>${ body }</svg>`;

}
