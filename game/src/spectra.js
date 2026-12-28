// Spectra drawn from number tables, as SVG. The IR chart and its band shape come from Dragonfly Field Lab
// (index.html drawChart: ir: [wavenumber, depth 0-1, width cm-1], half Gaussian and half Lorentzian, % transmittance,
// with the hover readout). The visible chart is new: a star's continuum with dark atomic lines, fixed rest marks, and
// a drag that moves the observed lines by one factor (handoff section 8, Stop 1).

const NS = 'http://www.w3.org/2000/svg';
const esc = t => String( t ).replace( /[&<>"]/g, c => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ c ] );

function niceStep( range, maxTicks ) {

	for ( const s of [ 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000 ] ) if ( range / s <= maxTicks ) return s;
	return 1000;

}

const tickText = ( v, step ) => v.toFixed( step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3 );

/**
 * The keyboard's twin of a chart's hover readout (WCAG 2.1.1): the chart takes focus with Tab and is a slider whose
 * value is the cursor's place, read out as the hover readout reads it. move( key, shift ) returns the cursor's new place
 * or null for a key it does not use; show( v ) draws the cursor and returns [ the readout's text, the spoken text ].
 */
function keyCursor( host, { label, min, max, start, move, show, hide } ) {

	let v = null;
	host.tabIndex = 0;
	host.setAttribute( 'role', 'slider' );
	host.setAttribute( 'aria-orientation', 'horizontal' );
	host.setAttribute( 'aria-valuemin', String( Math.min( min, max ) ) ); host.setAttribute( 'aria-valuemax', String( Math.max( min, max ) ) );
	const render = () => { const [ , spoken ] = show( v ); host.setAttribute( 'aria-valuenow', String( Math.round( v ) ) ); host.setAttribute( 'aria-valuetext', spoken ); };
	const api = {
		setLabel( t ) { host.setAttribute( 'aria-label', t ); },
		/** after a redraw: put the cursor back if the chart has focus */
		refresh() { if ( v !== null && document.activeElement === host ) render(); },
		get value() { return v; }
	};
	api.setLabel( label );
	host.addEventListener( 'focus', () => { if ( v === null ) v = start(); render(); } );
	host.addEventListener( 'blur', () => hide() );
	host.addEventListener( 'keydown', e => {

		const nv = move( e.key, e.shiftKey, v ?? start() );
		if ( nv === null || nv === undefined ) return;
		e.preventDefault(); e.stopPropagation();
		v = nv; render();

	} );
	return api;

}

/** % transmittance at wavenumber v for IR bands [[wavenumber, depth, width], ...] (Dragonfly's band shape). */
export function irTransmittance( bands, v ) {

	let a = 0;
	for ( const b of bands ) { const q = 2 * ( v - b[ 0 ] ) / b[ 2 ]; a += - Math.log( 1 - b[ 1 ] ) * ( 0.5 * Math.exp( - 0.6931 * q * q ) + 0.5 / ( 1 + q * q ) ); }
	return 96 * Math.exp( - a );

}

/**
 * An IR spectrum from 4000 to 600 cm⁻¹ (wavenumber falls to the right, as printed). draw( bands ) redraws it.
 * opts: { label, lo = 600, hi = 4000, flat = false (a featureless trace, for bare rock), marks: [[wavenumber, text]] }
 */
export function irChart( host, opts = {} ) {

	const lo = opts.lo ?? 600, hi = opts.hi ?? 4000;
	let bands = [], marks = opts.marks || [];
	const W = 620, H = 230, m = { l: 42, r: 12, t: 22, b: 36 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
	const X = v => m.l + ( 1 - ( v - lo ) / ( hi - lo ) ) * pw, Xinv = px => lo + ( 1 - ( px - m.l ) / pw ) * ( hi - lo );
	const Y = T => m.t + ( 1 - T / 100 ) * ph;
	host.classList.add( 'chart' );
	const T = v => opts.flat ? 96 : irTransmittance( bands, v );
	// what the chart says in words: its axes and every number printed on it
	const described = () => `${ opts.label || 'IR spectrum' }: % transmittance against wavenumber, ${ hi } to ${ lo } cm⁻¹${ marks.length ? `; marked at ${ marks.map( k => k[ 1 ] ).join( ', ' ) } cm⁻¹` : '' }`;
	const cursor = opts.cursor === false ? null : keyCursor( host, {
		label: described(), min: lo, max: hi,
		start: () => bands.length ? [ ...bands ].sort( ( a, b ) => b[ 0 ] - a[ 0 ] )[ 0 ][ 0 ] : ( lo + hi ) / 2,
		move( key, big, v ) {

			const c = bands.map( q => q[ 0 ] );
			if ( key === 'ArrowLeft' ) return Math.min( hi, v + ( big ? 100 : 10 ) );  // left is higher wavenumber
			if ( key === 'ArrowRight' ) return Math.max( lo, v - ( big ? 100 : 10 ) );
			if ( key === 'Home' ) return hi;
			if ( key === 'End' ) return lo;
			if ( key === 'PageUp' ) { const up = c.filter( x => x > v + 1 ); return up.length ? Math.min( ...up ) : v; }   // the next band to the left
			if ( key === 'PageDown' ) { const dn = c.filter( x => x < v - 1 ); return dn.length ? Math.max( ...dn ) : v; } // the next band to the right
			return null;

		},
		show( v ) {

			const svg = host.querySelector( 'svg' ), cx = svg.querySelector( '.cross' ), rd = svg.querySelector( '.read' ), x = X( v );
			cx.setAttribute( 'x1', x ); cx.setAttribute( 'x2', x ); cx.setAttribute( 'visibility', 'visible' );
			rd.textContent = `${ Math.round( v ) } cm⁻¹ · ${ Math.round( T( v ) ) } %T`;
			return [ rd.textContent, `${ Math.round( v ) } per centimetre, ${ Math.round( T( v ) ) } percent transmittance` ];

		},
		hide() { const svg = host.querySelector( 'svg' ); svg?.querySelector( '.cross' )?.setAttribute( 'visibility', 'hidden' ); const rd = svg?.querySelector( '.read' ); if ( rd ) rd.textContent = ''; }
	} );
	if ( cursor ) cursor.setLabel( `${ described() }. Arrow keys move a cursor that reads the trace; Page Up and Page Down jump between bands.` );

	function draw( b = bands, mk = marks ) {

		bands = b; marks = mk;
		let s = `<svg viewBox="0 0 ${ W } ${ H }" role="img" aria-label="${ esc( described() ) }" preserveAspectRatio="xMidYMid meet">`;
		const step = niceStep( hi - lo, 8 );
		for ( let t = Math.ceil( lo / step ) * step; t <= hi + 1e-9; t += step ) { const x = X( t ).toFixed( 1 ); s += `<line class="gr" x1="${ x }" x2="${ x }" y1="${ m.t }" y2="${ m.t + ph }"/><text x="${ x }" y="${ m.t + ph + 15 }" text-anchor="middle">${ tickText( t, step ) }</text>`; }
		for ( const T of [ 0, 50, 100 ] ) s += `<line class="gr" x1="${ m.l }" x2="${ m.l + pw }" y1="${ Y( T ) }" y2="${ Y( T ) }"/><text x="${ m.l - 6 }" y="${ Y( T ) + 4 }" text-anchor="end">${ T }</text>`;
		s += `<text x="${ m.l + pw / 2 }" y="${ H - 4 }" text-anchor="middle">wavenumber / cm⁻¹</text>`;
		s += `<text x="12" y="${ m.t + ph / 2 }" text-anchor="middle" transform="rotate(-90 12 ${ m.t + ph / 2 })">% transmittance</text>`;
		const pts = [];
		for ( let i = 0; i <= pw * 2; i ++ ) { const v = lo + ( hi - lo ) * i / ( pw * 2 ); pts.push( `${ X( v ).toFixed( 2 ) },${ Y( opts.flat ? 96 : irTransmittance( bands, v ) ).toFixed( 2 ) }` ); }
		s += `<line class="ax" x1="${ m.l }" x2="${ m.l + pw }" y1="${ m.t + ph }" y2="${ m.t + ph }"/><line class="ax" x1="${ m.l }" x2="${ m.l }" y1="${ m.t }" y2="${ m.t + ph }"/>`;
		s += `<polyline class="tr" points="${ pts.join( ' ' ) }"/>`;
		for ( const [ v, text ] of marks ) { const x = X( v ).toFixed( 1 ); s += `<text class="lab" x="${ x }" y="${ m.t - 6 }" text-anchor="middle">${ esc( text ) }</text>`; }
		s += `<line class="cross" x1="0" x2="0" y1="${ m.t }" y2="${ m.t + ph }" visibility="hidden"/><text class="read" x="${ m.l + 4 }" y="13"></text></svg>`;
		host.innerHTML = s;
		const svg = host.firstChild, cx = svg.querySelector( '.cross' ), rd = svg.querySelector( '.read' );
		svg.addEventListener( 'pointermove', e => {

			const r = svg.getBoundingClientRect(), x = Math.max( m.l, Math.min( m.l + pw, ( e.clientX - r.left ) * W / r.width ) ), v = Xinv( x );
			cx.setAttribute( 'x1', x ); cx.setAttribute( 'x2', x ); cx.setAttribute( 'visibility', 'visible' );
			rd.textContent = `${ Math.round( v ) } cm⁻¹ · ${ Math.round( opts.flat ? 96 : irTransmittance( bands, v ) ) } %T`;

		} );
		svg.addEventListener( 'pointerleave', () => { cx.setAttribute( 'visibility', 'hidden' ); rd.textContent = ''; } );
		if ( cursor ) { cursor.setLabel( `${ described() }. Arrow keys move a cursor that reads the trace; Page Up and Page Down jump between bands.` ); cursor.refresh(); }

	}

	draw();
	return { draw };

}

/**
 * The star's sodium lines on the visible spectrograph, with their rest marks. The observed lines sit at seen[i] × f;
 * dragging changes f. Within `snapNm` of the marks the pair snaps to f = snapF and onSnap() is called.
 * opts: { seen: [nm, nm], rest: [nm, nm], f = 1, snapF, snapNm = 0.02, lo, hi, locked, outline, onChange( f ), onSnap() }
 */
export function visChart( host, opts ) {

	const lo = opts.lo ?? 579, hi = opts.hi ?? 592;
	const W = 620, H = 200, m = { l: 14, r: 14, t: 34, b: 52 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
	const X = nm => m.l + ( nm - lo ) / ( hi - lo ) * pw;
	let f = opts.f ?? 1, locked = !! opts.locked;
	host.classList.add( 'chart', 'vis' );
	host.tabIndex = 0;
	host.setAttribute( 'role', 'slider' );
	host.setAttribute( 'aria-label', 'The star\'s two sodium lines. Drag them, or use the arrow keys, to move them onto the rest marks.' );

	// the continuum is the colour of the light at that wavelength; the lines are dark dips in it
	const hue = nm => `hsl(${ Math.max( 0, 60 - ( nm - 570 ) * 2.6 ).toFixed( 0 ) } 95% 55%)`;
	const intensity = nm => { let a = 1; for ( const s of opts.seen ) { const q = ( nm - s * f ) / 0.07; a -= 0.82 / ( 1 + q * q ); } return Math.max( 0.04, a ); };

	function draw() {

		let s = `<svg viewBox="0 0 ${ W } ${ H }" role="img" aria-label="Sodium lines" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="vg" x1="0" x2="1">`;
		for ( let i = 0; i <= 10; i ++ ) s += `<stop offset="${ i / 10 }" stop-color="${ hue( lo + ( hi - lo ) * i / 10 ) }"/>`;
		s += `</linearGradient></defs>`;
		// the colour strip, darkened at the observed lines
		s += `<rect x="${ m.l }" y="${ m.t + ph + 8 }" width="${ pw }" height="14" fill="url(#vg)"/>`;
		for ( const sn of opts.seen ) s += `<rect x="${ ( X( sn * f ) - 1.5 ).toFixed( 1 ) }" y="${ m.t + ph + 8 }" width="3" height="14" fill="#000"/>`;
		const step = 1;
		for ( let t = Math.ceil( lo ); t <= hi; t += step ) { const x = X( t ).toFixed( 1 ); s += `<line class="gr" x1="${ x }" x2="${ x }" y1="${ m.t }" y2="${ m.t + ph }"/>${ t % 2 ? '' : `<text x="${ x }" y="${ H - 14 }" text-anchor="middle">${ t }</text>` }`; }
		s += `<text x="${ m.l + pw / 2 }" y="${ H - 1 }" text-anchor="middle">wavelength / nm (vacuum)</text>`;
		// the rest marks
		opts.rest.forEach( ( r, i ) => { const x = X( r ).toFixed( 1 ); s += `<line class="rest${ opts.outline ? ' outlined' : '' }" x1="${ x }" x2="${ x }" y1="${ m.t - 4 }" y2="${ m.t + ph }"/><text class="lab" x="${ x }" y="${ m.t - 8 - i * 12 }" text-anchor="middle">${ r.toFixed( 2 ) }</text>`; } );
		// the trace
		const pts = [];
		for ( let i = 0; i <= pw * 3; i ++ ) { const nm = lo + ( hi - lo ) * i / ( pw * 3 ); pts.push( `${ X( nm ).toFixed( 2 ) },${ ( m.t + ( 1 - intensity( nm ) * 0.92 ) * ph ).toFixed( 2 ) }` ); }
		s += `<polyline class="tr" points="${ pts.join( ' ' ) }"/>`;
		const a = ( opts.seen[ 0 ] * f ).toFixed( 2 ), b = ( opts.seen[ 1 ] * f ).toFixed( 2 );
		s += `<text class="read" x="${ m.l + 4 }" y="13">Lines at ${ a } and ${ b } nm</text></svg>`;
		host.innerHTML = s;
		host.setAttribute( 'aria-valuetext', `Lines at ${ a } and ${ b } nanometres` );

	}

	function set( nf, { fromUser = true } = {} ) {

		if ( locked ) return;
		f = Math.max( 0.995, Math.min( 1.03, nf ) );
		if ( opts.snapF && Math.abs( opts.seen[ 0 ] * f - opts.rest[ 0 ] ) <= ( opts.snapNm ?? 0.02 ) + 1e-9 ) { f = opts.snapF; locked = true; draw(); opts.onChange?.( f ); opts.onSnap?.(); return; }
		draw();
		if ( fromUser ) opts.onChange?.( f );

	}

	// drag with mouse or touch: the pair moves with the pointer
	let down = null;
	host.addEventListener( 'pointerdown', e => { if ( locked ) return; e.preventDefault(); down = { x: e.clientX, f }; try { host.setPointerCapture( e.pointerId ); } catch ( err ) { /* not capturable */ } } );
	host.addEventListener( 'pointermove', e => { if ( ! down ) return; const r = host.getBoundingClientRect(); const dNm = ( e.clientX - down.x ) * W / r.width / pw * ( hi - lo ); set( down.f + dNm / opts.seen[ 0 ] ); } );
	const up = () => { down = null; };
	host.addEventListener( 'pointerup', up ); host.addEventListener( 'pointercancel', up );
	// fine steps with the arrow keys: 0.01 nm, or 0.1 nm with Shift
	host.addEventListener( 'keydown', e => {

		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? - 1 : 0;
		if ( ! d ) return;
		e.preventDefault(); e.stopPropagation();
		set( f + d * ( e.shiftKey ? 0.1 : 0.01 ) / opts.seen[ 0 ] );

	} );

	draw();
	return {
		get f() { return f; },
		get locked() { return locked; },
		/** move the pair so the first line sits `shiftNm` above its observed place (the Flat slider) */
		shiftTo( shiftNm ) { set( ( opts.seen[ 0 ] + shiftNm ) / opts.seen[ 0 ] ); },
		set,
		outline( on ) { opts.outline = on; draw(); },
		snap() { if ( ! locked ) { f = opts.snapF; locked = true; draw(); opts.onChange?.( f ); opts.onSnap?.(); } }
	};

}

/**
 * A mass spectrum as sticks, from [[m/z, percent of the tallest], ...] (Dragonfly Field Lab's MS chart): the tallest
 * peaks are labelled, and the hover readout gives the m/z and height of the nearest peak.
 * opts.noiseFloor (percent): a thin-plume pass. Every peak under it is lost, and a ragged floor of noise up to it is
 * drawn instead, so what is lost cannot be read (handoff 7.2).
 */
export function msChart( host, { peaks, label = 'Mass spectrum', noiseFloor = 0, seed = 1, hi = null } ) {

	const shown = noiseFloor ? peaks.filter( p => p[ 1 ] >= noiseFloor ) : peaks;
	const top = Math.max( ...peaks.map( p => p[ 0 ] ) );
	const lo = 10, xhi = hi ?? Math.ceil( ( top + 12 ) / 10 ) * 10;
	const W = 620, H = 230, m = { l: 42, r: 12, t: 22, b: 36 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
	const X = v => m.l + ( v - lo ) / ( xhi - lo ) * pw, Xinv = px => lo + ( px - m.l ) / pw * ( xhi - lo );
	const Y = p => m.t + ( 1 - p / 108 ) * ph;
	host.classList.add( 'chart' );
	let s = `<svg viewBox="0 0 ${ W } ${ H }" role="img" aria-label="__DESC__" preserveAspectRatio="xMidYMid meet">`;
	const step = niceStep( xhi - lo, 10 );
	for ( let t = Math.ceil( lo / step ) * step; t <= xhi; t += step ) { const x = X( t ).toFixed( 1 ); s += `<line class="gr" x1="${ x }" x2="${ x }" y1="${ m.t }" y2="${ m.t + ph }"/><text x="${ x }" y="${ m.t + ph + 15 }" text-anchor="middle">${ t }</text>`; }
	for ( const T of [ 0, 50, 100 ] ) s += `<line class="gr" x1="${ m.l }" x2="${ m.l + pw }" y1="${ Y( T ) }" y2="${ Y( T ) }"/><text x="${ m.l - 6 }" y="${ Y( T ) + 4 }" text-anchor="end">${ T }</text>`;
	s += `<text x="${ m.l + pw / 2 }" y="${ H - 4 }" text-anchor="middle">m/z (no unit)</text>`;
	s += `<text x="12" y="${ m.t + ph / 2 }" text-anchor="middle" transform="rotate(-90 12 ${ m.t + ph / 2 })">% of the tallest peak</text>`;
	s += `<line class="ax" x1="${ m.l }" x2="${ m.l + pw }" y1="${ m.t + ph }" y2="${ m.t + ph }"/><line class="ax" x1="${ m.l }" x2="${ m.l }" y1="${ m.t }" y2="${ m.t + ph }"/>`;
	if ( noiseFloor ) {

		// a ragged floor at every m/z, the same each time for this spectrum
		let a = seed >>> 0;
		const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul( a ^ a >>> 15, 1 | a ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };
		for ( let mz = lo; mz <= xhi; mz ++ ) { const h = noiseFloor * ( 0.25 + 0.75 * r() ) * ( r() < 0.35 ? 1 : 0.5 ); s += `<line class="noise" x1="${ X( mz ).toFixed( 1 ) }" x2="${ X( mz ).toFixed( 1 ) }" y1="${ m.t + ph }" y2="${ Y( h ).toFixed( 1 ) }"/>`; }

	}

	const placed = [], labelled = [];
	for ( const p of [ ...shown ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ) ) {

		const x = X( p[ 0 ] );
		s += `<line class="st" x1="${ x.toFixed( 1 ) }" x2="${ x.toFixed( 1 ) }" y1="${ m.t + ph }" y2="${ Y( p[ 1 ] ).toFixed( 1 ) }"/>`;
		if ( p[ 1 ] >= 15 && ! placed.some( q => Math.abs( q - x ) < 19 ) ) { placed.push( x ); labelled.push( p[ 0 ] ); s += `<text class="lab" x="${ x.toFixed( 1 ) }" y="${ ( Y( p[ 1 ] ) - 5 ).toFixed( 1 ) }" text-anchor="middle">${ p[ 0 ] }</text>`; }

	}

	s += `<line class="cross" x1="0" x2="0" y1="${ m.t }" y2="${ m.t + ph }" visibility="hidden"/><text class="read" x="${ m.l + 4 }" y="13"></text></svg>`;
	// in words: the axes and the m/z printed over the tallest peaks
	labelled.sort( ( a, b ) => a - b );
	const described = `${ label }: peaks as sticks, height as % of the tallest, against m/z from ${ lo } to ${ xhi }${ labelled.length ? `; labelled at m/z ${ labelled.join( ', ' ) }` : '' }${ noiseFloor ? '; a ragged floor of noise along the bottom' : '' }`;
	host.innerHTML = s.replace( '__DESC__', esc( described ) );
	const svg = host.firstChild, cx = svg.querySelector( '.cross' ), rd = svg.querySelector( '.read' );
	// the keyboard's twin of the hover readout: the arrow keys step from peak to peak
	const order = [ ...shown ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
	if ( order.length ) keyCursor( host, {
		label: `${ described }. Arrow keys step from peak to peak and read each one.`, min: lo, max: xhi,
		start: () => order.reduce( ( a, b ) => b[ 1 ] > a[ 1 ] ? b : a )[ 0 ],
		move( key, big, v ) {

			const i = order.findIndex( p => p[ 0 ] === v );
			if ( key === 'ArrowRight' ) return order[ Math.min( order.length - 1, i + ( big ? 5 : 1 ) ) ][ 0 ];
			if ( key === 'ArrowLeft' ) return order[ Math.max( 0, i - ( big ? 5 : 1 ) ) ][ 0 ];
			if ( key === 'Home' ) return order[ 0 ][ 0 ];
			if ( key === 'End' ) return order.at( - 1 )[ 0 ];
			return null;

		},
		show( v ) {

			const p = order.find( q => q[ 0 ] === v ), x = X( v );
			cx.setAttribute( 'x1', x ); cx.setAttribute( 'x2', x ); cx.setAttribute( 'visibility', 'visible' );
			rd.textContent = `m/z ${ p[ 0 ] } · ${ p[ 1 ] }%`;
			return [ rd.textContent, `m/z ${ p[ 0 ] }, ${ p[ 1 ] } percent of the tallest peak` ];

		},
		hide() { cx.setAttribute( 'visibility', 'hidden' ); rd.textContent = ''; }
	} );
	svg.addEventListener( 'pointermove', e => {

		const r = svg.getBoundingClientRect(), px = ( e.clientX - r.left ) * W / r.width, v = Xinv( px );
		let best = null;
		for ( const p of shown ) if ( ! best || Math.abs( p[ 0 ] - v ) < Math.abs( best[ 0 ] - v ) ) best = p;
		let x = Math.max( m.l, Math.min( m.l + pw, px ) ), txt = `m/z ${ Math.round( v ) }`;
		if ( best && Math.abs( best[ 0 ] - v ) <= 1.5 ) { x = X( best[ 0 ] ); txt = `m/z ${ best[ 0 ] } · ${ best[ 1 ] }%`; }
		cx.setAttribute( 'x1', x ); cx.setAttribute( 'x2', x ); cx.setAttribute( 'visibility', 'visible' ); rd.textContent = txt;

	} );
	svg.addEventListener( 'pointerleave', () => { cx.setAttribute( 'visibility', 'hidden' ); rd.textContent = ''; } );
	return { shown };

}

/**
 * The impact flash on the visible spectrograph (Stop 3): the glow of a hot body, peaking at `peakNm`, with bright
 * atomic lines on it. The glow is Planck's law at the temperature Wien's law gives for that peak, so the drawn
 * curve really peaks there. lines: [{ nm, label }]. Without `peakNm` the flash is faint and has no lines (a miss).
 */
export function flashChart( host, { lines = [], peakNm = null, wien = 2.897771955e6, label = 'The flash\'s spectrum' } ) {

	const lo = 380, hi = 900, W = 620, H = 230, m = { l: 14, r: 14, t: 30, b: 40 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
	const X = nm => m.l + ( nm - lo ) / ( hi - lo ) * pw;
	host.classList.add( 'chart' );
	const T = peakNm ? wien / peakNm : 2500;
	const planck = nm => { const l = nm * 1e-9; return 1 / ( l ** 5 * ( Math.exp( 0.0143877735 / ( l * T ) ) - 1 ) ); };
	const top = peakNm ? planck( peakNm ) : planck( hi ) * 3;
	const glow = nm => planck( nm ) / top * ( peakNm ? 0.42 : 0.08 );
	const line = nm => { let a = 0; for ( const L of lines ) { const q = ( nm - L.nm ) / 0.6; a += 0.55 / ( 1 + q * q ); } return a; };
	const described = `${ label }: brightness against wavelength, ${ lo } to ${ hi } nm${ lines.length ? `; bright lines labelled ${ lines.map( L => L.label ).join( ', ' ) } nm` : '; no lines' }`;
	let s = `<svg viewBox="0 0 ${ W } ${ H }" role="img" aria-label="${ esc( described ) }" preserveAspectRatio="xMidYMid meet">`;
	for ( let t = 400; t <= hi; t += 50 ) { const x = X( t ).toFixed( 1 ); s += `<line class="gr" x1="${ x }" x2="${ x }" y1="${ m.t }" y2="${ m.t + ph }"/>${ t % 100 ? '' : `<text x="${ x }" y="${ m.t + ph + 15 }" text-anchor="middle">${ t }</text>` }`; }
	s += `<text x="${ m.l + pw / 2 }" y="${ H - 4 }" text-anchor="middle">wavelength / nm (vacuum)</text>`;
	s += `<line class="ax" x1="${ m.l }" x2="${ m.l + pw }" y1="${ m.t + ph }" y2="${ m.t + ph }"/>`;
	const pts = [];
	for ( let i = 0; i <= pw * 3; i ++ ) { const nm = lo + ( hi - lo ) * i / ( pw * 3 ); pts.push( `${ X( nm ).toFixed( 2 ) },${ ( m.t + ph - Math.min( 1.05, glow( nm ) + line( nm ) ) * ph * 0.92 ).toFixed( 2 ) }` ); }
	s += `<polyline class="tr" points="${ pts.join( ' ' ) }"/>`;
	const placed = [];
	for ( const L of lines ) { const x = X( L.nm ); const dy = placed.filter( p => Math.abs( p - x ) < 40 ).length * 12; placed.push( x ); s += `<text class="lab" x="${ x.toFixed( 1 ) }" y="${ m.t - 8 - dy }" text-anchor="middle">${ L.label }</text>`; }
	s += `</svg>`;
	host.innerHTML = s;

}

/** A gas chromatogram: one peak per compound, in order, of the given relative sizes (Stop 3: three of similar size). */
export function chromatogram( host, { sizes, label = 'Gas chromatogram' } ) {

	const W = 620, H = 150, m = { l: 14, r: 14, t: 14, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
	host.classList.add( 'chart' );
	const at = sizes.map( ( _, i ) => 0.25 + 0.5 * i / Math.max( 1, sizes.length - 1 ) );
	const y = f => { let a = 0.02; sizes.forEach( ( h, i ) => { const q = ( f - at[ i ] ) / 0.018; a += h * Math.exp( - q * q / 2 ); } ); return a; };
	const pts = [];
	for ( let i = 0; i <= pw; i ++ ) { const f = i / pw; pts.push( `${ ( m.l + f * pw ).toFixed( 1 ) },${ ( m.t + ph - Math.min( 1, y( f ) ) * ph * 0.9 ).toFixed( 1 ) }` ); }
	let s = `<svg viewBox="0 0 ${ W } ${ H }" role="img" aria-label="${ esc( `${ label }: ${ sizes.length } peaks along retention time, numbered 1 to ${ sizes.length } in the order they come out` ) }" preserveAspectRatio="xMidYMid meet">`;
	s += `<line class="ax" x1="${ m.l }" x2="${ m.l + pw }" y1="${ m.t + ph }" y2="${ m.t + ph }"/><polyline class="tr" points="${ pts.join( ' ' ) }"/>`;
	at.forEach( ( f, i ) => { s += `<text class="lab gcpeak" x="${ ( m.l + f * pw ).toFixed( 1 ) }" y="${ ( m.t + ph - sizes[ i ] * ph * 0.9 - 6 ).toFixed( 1 ) }" text-anchor="middle">${ i + 1 }</text>`; } );
	s += `<text x="${ m.l + pw / 2 }" y="${ H - 6 }" text-anchor="middle">retention time →</text></svg>`;
	host.innerHTML = s;

}

/**
 * A ¹H NMR spectrum in D₂O (Stop 4): chemical shift from `hi` ppm on the left to `lo` on the right, lines as narrow
 * Lorentzians. lines: [[ppm, height]]. doublets: [{ ppm, J (Hz), area, label }] are drawn with their integrals, and
 * each gets a zoomed box below in hertz, so its splitting can be read. MHz: the spectrometer's frequency.
 */
export function nmrChart( host, { lines = [], doublets = [], MHz = 400, lo = 3.0, hi = 6.0, label = '¹H NMR spectrum' } ) {

	const W = 620, H = 220, m = { l: 14, r: 14, t: 26, b: 34 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
	const X = p => m.l + ( hi - p ) / ( hi - lo ) * pw;
	const w = 0.0035; // half width at half height, ppm
	const all = [ ...lines ];
	for ( const d of doublets ) { const half = d.J / MHz / 2; all.push( [ d.ppm + half, d.area / 2 * 9 ], [ d.ppm - half, d.area / 2 * 9 ] ); }
	const y = p => { let a = 0; for ( const [ c, h ] of all ) { const q = ( p - c ) / w; a += h / ( 1 + q * q ); } return a; };
	const top = Math.max( ...Array.from( { length: 600 }, ( _, i ) => y( lo + ( hi - lo ) * i / 599 ) ) ) * 1.1;
	host.classList.add( 'chart' );
	const described = `${ label }: chemical shift from ${ hi.toFixed( 1 ) } ppm on the left to ${ lo.toFixed( 1 ) } ppm${ doublets.length ? `; ${ doublets.map( d => `a doublet labelled ${ d.ppm.toFixed( 2 ) } ppm, integral ${ d.area.toFixed( 2 ) }` ).join( '; ' ) }, each zoomed below in hertz` : '' }`;
	let s = `<svg viewBox="0 0 ${ W } ${ H }" role="img" aria-label="${ esc( described ) }" preserveAspectRatio="xMidYMid meet">`;
	for ( let t = Math.ceil( lo * 2 ) / 2; t <= hi + 1e-9; t += 0.5 ) { const x = X( t ).toFixed( 1 ); s += `<line class="gr" x1="${ x }" x2="${ x }" y1="${ m.t }" y2="${ m.t + ph }"/><text x="${ x }" y="${ m.t + ph + 15 }" text-anchor="middle">${ t.toFixed( 1 ) }</text>`; }
	s += `<text x="${ m.l + pw / 2 }" y="${ H - 3 }" text-anchor="middle">chemical shift / ppm</text>`;
	s += `<line class="ax" x1="${ m.l }" x2="${ m.l + pw }" y1="${ m.t + ph }" y2="${ m.t + ph }"/>`;
	const pts = [];
	for ( let i = 0; i <= pw * 4; i ++ ) { const p = hi - ( hi - lo ) * i / ( pw * 4 ); pts.push( `${ X( p ).toFixed( 2 ) },${ ( m.t + ph - y( p ) / top * ph ).toFixed( 2 ) }` ); }
	s += `<polyline class="tr" points="${ pts.join( ' ' ) }"/>`;
	for ( const d of doublets ) s += `<text class="lab" x="${ X( d.ppm ).toFixed( 1 ) }" y="${ ( m.t + ph - y( d.ppm + d.J / MHz / 2 ) / top * ph - 8 ).toFixed( 1 ) }" text-anchor="middle">${ d.ppm.toFixed( 2 ) }</text><text class="integral" x="${ X( d.ppm ).toFixed( 1 ) }" y="${ m.t + ph - 4 }" text-anchor="middle">${ d.area.toFixed( 2 ) }</text>`;
	s += '</svg>';
	// the zoomed boxes: ±12 Hz around each doublet
	let z = '<div class="zooms">';
	for ( const d of doublets ) {

		const ZW = 300, ZH = 150, zm = { l: 10, r: 10, t: 22, b: 32 }, zpw = ZW - zm.l - zm.r, zph = ZH - zm.t - zm.b, span = 12;
		const ZX = hz => zm.l + ( span - hz ) / ( 2 * span ) * zpw; // higher shift on the left
		const yz = hz => y( d.ppm + hz / MHz );
		const zt = Math.max( ...Array.from( { length: 200 }, ( _, i ) => yz( - span + 2 * span * i / 199 ) ) ) * 1.15;
		let q = `<svg viewBox="0 0 ${ ZW } ${ ZH }" role="img" aria-label="${ esc( `The doublet at ${ d.ppm.toFixed( 2 ) } ppm, zoomed: hertz from ${ d.ppm.toFixed( 2 ) } ppm, −12 to +12` ) }"><text class="read" x="${ zm.l }" y="14">${ d.ppm.toFixed( 2 ) } ppm, zoomed</text>`;
		for ( let hz = - span; hz <= span; hz += 2 ) { const x = ZX( hz ).toFixed( 1 ); q += `<line class="gr" x1="${ x }" x2="${ x }" y1="${ zm.t }" y2="${ zm.t + zph }"/>${ hz % 4 ? '' : `<text x="${ x }" y="${ zm.t + zph + 13 }" text-anchor="middle">${ hz > 0 ? '+' + hz : hz }</text>` }`; }
		q += `<text x="${ zm.l + zpw / 2 }" y="${ ZH - 3 }" text-anchor="middle">Hz from ${ d.ppm.toFixed( 2 ) } ppm</text>`;
		const zp = [];
		for ( let i = 0; i <= zpw * 2; i ++ ) { const hz = span - 2 * span * i / ( zpw * 2 ); zp.push( `${ ZX( hz ).toFixed( 2 ) },${ ( zm.t + zph - yz( hz ) / zt * zph ).toFixed( 2 ) }` ); }
		q += `<polyline class="tr" points="${ zp.join( ' ' ) }"/></svg>`;
		z += `<div class="zoom">${ q }</div>`;

	}

	host.innerHTML = s + z + '</div>';

}

/**
 * The beacon's film at Stop 5: the received IR bands, stretched back onto the polystyrene rest marks. The control f
 * is received ÷ sent (no unit): the bands are drawn at received ÷ f, so f = 1 shows them where they arrive. Within
 * `snapCm` of the marks the stretch clicks onto snapF. A slider under the chart is the Flat-mode twin (handoff 5).
 * opts: { received: [cm⁻¹], rest: [cm⁻¹], snapF, snapCm = 2, onChange( f ), onSnap() }
 */
export function stretchChart( host, opts ) {

	const lo = 600, hi = 3600, depth = [ 0.55, 0.42, 0.6 ], width = [ 22, 18, 12 ];
	let f = 1, locked = false, outlined = false;
	host.classList.add( 'stretch' );
	const chartBox = document.createElement( 'div' );
	chartBox.tabIndex = 0;
	chartBox.setAttribute( 'role', 'slider' );
	chartBox.setAttribute( 'aria-label', 'The received IR spectrum. Drag it, or use the arrow keys, to stretch the bands onto the rest marks.' );
	const range = document.createElement( 'input' );
	Object.assign( range, { type: 'range', min: '0.6', max: '1', step: '0.001', className: 'dialRange' } );
	range.setAttribute( 'aria-label', 'Stretch (no unit)' );
	const read = document.createElement( 'p' );
	read.className = 'read';
	host.append( chartBox, range, read );
	const chart = irChart( chartBox, { lo, hi, label: 'The beacon film\'s IR spectrum', cursor: false } );

	function draw() {

		const bands = opts.received.map( ( v, i ) => [ v / f, depth[ i ], width[ i ] ] );
		chart.draw( bands, opts.rest.map( v => [ v, String( Math.round( v ) ) ] ) );
		// the rest marks as dashed lines, over the trace
		const svg = chartBox.querySelector( 'svg' ), W = 620, m = { l: 42, r: 12, t: 22, b: 36 }, pw = W - m.l - m.r, ph = 230 - m.t - m.b;
		const X = v => m.l + ( 1 - ( v - lo ) / ( hi - lo ) ) * pw;
		for ( const v of opts.rest ) {

			const ln = document.createElementNS( 'http://www.w3.org/2000/svg', 'line' );
			for ( const [ k, val ] of Object.entries( { x1: X( v ), x2: X( v ), y1: m.t, y2: m.t + ph } ) ) ln.setAttribute( k, val );
			ln.setAttribute( 'class', 'rest' + ( outlined ? ' outlined' : '' ) );
			svg.append( ln );

		}

		range.value = String( f );
		read.textContent = `Stretch: ${ f.toFixed( 3 ) } (no unit) · bands at ${ opts.received.map( v => Math.round( v / f ) ).join( ', ' ) } cm⁻¹${ locked ? ' · on the rest marks' : '' }`;
		chartBox.setAttribute( 'aria-valuetext', read.textContent );

	}

	function set( nf ) {

		if ( locked ) return;
		f = Math.max( 0.6, Math.min( 1, nf ) );
		const last = opts.received.length - 1;
		if ( Math.abs( opts.received[ last ] / f - opts.rest[ last ] ) <= ( opts.snapCm ?? 2 ) + 1e-9 ) { f = opts.snapF; locked = true; draw(); opts.onChange?.( f ); opts.onSnap?.( f ); return; }
		draw();
		opts.onChange?.( f );

	}

	// a drag moves the lowest band by the pointer's movement; the others follow by the same factor
	let down = null;
	const W = 620, pw = W - 54;
	chartBox.addEventListener( 'pointerdown', e => { if ( locked ) return; e.preventDefault(); down = { x: e.clientX, v: opts.received.at( - 1 ) / f }; try { chartBox.setPointerCapture( e.pointerId ); } catch ( err ) { /* not capturable */ } } );
	chartBox.addEventListener( 'pointermove', e => { if ( ! down ) return; const r = chartBox.getBoundingClientRect(); const dv = - ( e.clientX - down.x ) * W / r.width / pw * ( hi - lo ); set( opts.received.at( - 1 ) / Math.max( 1, down.v + dv ) ); } );
	const up = () => { down = null; };
	chartBox.addEventListener( 'pointerup', up ); chartBox.addEventListener( 'pointercancel', up );
	chartBox.addEventListener( 'keydown', e => {

		const d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? - 1 : 0; // left: toward higher wavenumber
		if ( ! d ) return;
		e.preventDefault(); e.stopPropagation();
		set( opts.received.at( - 1 ) / ( opts.received.at( - 1 ) / f + d * ( e.shiftKey ? 1 : 10 ) ) );

	} );
	range.addEventListener( 'input', () => set( + range.value ) );
	draw();
	return {
		get f() { return f; }, get locked() { return locked; },
		set, outline( on ) { outlined = on; draw(); },
		snap() { if ( ! locked ) { f = opts.snapF; locked = true; draw(); opts.onChange?.( f ); opts.onSnap?.( f ); } }
	};

}
