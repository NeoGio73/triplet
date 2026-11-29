// The polarimeter at Stop 4 (handoff section 8): a 1.00 dm tube, an analyzer dial, and a field of view that goes dark
// when the dial cancels the tube's rotation. The student turns the dial until the field goes dark and reads the angle.
// The Flat-mode twin is the same thing with no 3D in it: the dial, a slider, and the field's brightness as a bar
// (handoff section 5). Brightness ∝ sin²(dial − rotation), shown steeper than it is so that the dark point is clear.
// Within 0.05° of the rotation the dial clicks onto it, as the spectra snap onto their rest marks.

const SNAP = 0.05;
const fmtDeg = v => `${ v > 0.004 ? '+' : v < - 0.004 ? '−' : '' }${ Math.abs( v ).toFixed( 2 ) }°`;
export { fmtDeg };

export function polarimeter( host, { rotation, start = 15, label = 'Analyzer dial', fieldLabel = 'Field of view', keysHint = '', onChange, onDark } ) {

	let deg = start, dark = false, outlined = false;
	const brightness = d => Math.min( 1, 60 * Math.sin( ( d - rotation ) * Math.PI / 180 ) ** 2 );
	const wrap = document.createElement( 'div' );
	wrap.className = 'polar';
	wrap.innerHTML = `<div class="polarRow"><svg class="dial" viewBox="0 0 200 200" tabindex="0" role="slider" aria-label="${ label }"></svg><div class="fieldBox"><div class="field" aria-hidden="true"></div><div class="lbl">${ fieldLabel }</div><div class="bar" aria-hidden="true"><i></i></div></div></div><input type="range" class="dialRange" min="-30" max="30" step="0.01" aria-label="${ label }"><p class="hint">${ keysHint }</p><p class="read"></p>`;
	host.append( wrap );
	const svg = wrap.querySelector( '.dial' ), field = wrap.querySelector( '.field' ), bar = wrap.querySelector( '.bar i' ), range = wrap.querySelector( '.dialRange' ), read = wrap.querySelector( '.read' );

	function draw() {

		const b = brightness( deg );
		let s = `<circle cx="100" cy="100" r="88" fill="#10161b" stroke="${ outlined ? '#ffd38a' : '#56636b' }" stroke-width="${ outlined ? 4 : 2 }"/>`;
		for ( let a = - 30; a <= 30; a += 1 ) {

			const t = ( a * 4 - 90 ) * Math.PI / 180, r1 = 86, r2 = a % 10 ? ( a % 5 ? 80 : 76 ) : 70;
			s += `<line x1="${ ( 100 + Math.cos( t ) * r1 ).toFixed( 1 ) }" y1="${ ( 100 + Math.sin( t ) * r1 ).toFixed( 1 ) }" x2="${ ( 100 + Math.cos( t ) * r2 ).toFixed( 1 ) }" y2="${ ( 100 + Math.sin( t ) * r2 ).toFixed( 1 ) }" stroke="#c9d2d8" stroke-width="${ a % 10 ? 1 : 2 }"/>`;
			if ( a % 10 === 0 ) s += `<text x="${ ( 100 + Math.cos( t ) * 58 ).toFixed( 1 ) }" y="${ ( 104 + Math.sin( t ) * 58 ).toFixed( 1 ) }" fill="#c9d2d8" font-size="12" text-anchor="middle">${ a > 0 ? '+' + a : a }</text>`;

		}

		const t = ( deg * 4 - 90 ) * Math.PI / 180;
		s += `<line x1="100" y1="100" x2="${ ( 100 + Math.cos( t ) * 84 ).toFixed( 1 ) }" y2="${ ( 100 + Math.sin( t ) * 84 ).toFixed( 1 ) }" stroke="#ffd38a" stroke-width="3"/><circle cx="100" cy="100" r="6" fill="#ffd38a"/>`;
		svg.innerHTML = s;
		const g = Math.round( 18 + 220 * b );
		field.style.background = `radial-gradient(circle, rgb(${ g },${ g },${ Math.round( g * 0.9 ) }) 0%, rgb(${ Math.round( g * 0.8 ) },${ Math.round( g * 0.8 ) },${ Math.round( g * 0.7 ) }) 70%, #000 72%)`;
		bar.style.width = `${ ( b * 100 ).toFixed( 1 ) }%`;
		range.value = String( deg );
		read.textContent = `Dial: ${ fmtDeg( deg ) }${ dark ? ' · the field is dark' : '' }`;
		svg.setAttribute( 'aria-valuetext', `${ deg.toFixed( 2 ) } degrees, brightness ${ Math.round( b * 100 ) } percent` );

	}

	function set( v ) {

		if ( dark ) return;
		deg = Math.max( - 30, Math.min( 30, v ) );
		if ( Math.abs( deg - rotation ) <= SNAP + 1e-9 ) { deg = rotation; dark = true; draw(); onChange?.( deg ); onDark?.( deg ); return; }
		draw();
		onChange?.( deg );

	}

	let down = null;
	svg.addEventListener( 'pointerdown', e => { e.preventDefault(); down = { x: e.clientX, y: e.clientY, deg }; try { svg.setPointerCapture( e.pointerId ); } catch ( err ) { /* not capturable */ } } );
	svg.addEventListener( 'pointermove', e => { if ( down ) set( down.deg + ( e.clientX - down.x ) * 0.06 - ( e.clientY - down.y ) * 0.02 ); } );
	const up = () => { down = null; };
	svg.addEventListener( 'pointerup', up ); svg.addEventListener( 'pointercancel', up );
	svg.addEventListener( 'keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? - 1 : 0; if ( ! d ) return; e.preventDefault(); e.stopPropagation(); set( deg + d * ( e.shiftKey ? 0.01 : 0.1 ) ); } );
	range.addEventListener( 'input', () => set( + range.value ) );
	draw();
	return {
		get deg() { return deg; }, get dark() { return dark; },
		set, brightness: () => brightness( deg ),
		outline( on ) { outlined = on; draw(); },
		snap() { if ( ! dark ) { deg = rotation; dark = true; draw(); onChange?.( deg ); onDark?.( deg ); } }
	};

}
