// Answer widgets shared by every console (handoff 7.2, "How play goes on after a mistake").
//
// Multiple choice: a wrong choice is crossed out, shows the reason written for it, and cannot be picked again, so the
// right one is always reached. The state object { crossed: [], solved } is kept by the caller, so closing and opening
// the console again keeps what is crossed out.

import { el, feedback } from './ui.js';

export function multipleChoice( body, { prompt, choices, answer, reasons = {}, state, onPick, solvedText = '' } ) {

	state.crossed ??= [];
	const wrap = el( 'div', { class: 'mc' } );
	if ( prompt ) wrap.append( el( 'p', { class: 'q', text: prompt } ) );
	const list = el( 'div', { class: 'choices col', role: 'group', 'aria-label': prompt || 'Choices' } );
	const buttons = choices.map( c => {

		const b = el( 'button', { class: 'choice', type: 'button', text: c } );
		const crossed = state.crossed.includes( c );
		if ( crossed ) { b.classList.add( 'wrong' ); b.disabled = true; b.setAttribute( 'aria-label', `${ c } (ruled out)` ); }
		if ( state.solved && c === answer ) b.classList.add( 'right' );
		if ( state.solved ) b.disabled = true;
		b.addEventListener( 'click', () => pick( c ) );
		list.append( b );
		return b;

	} );
	wrap.append( list );
	body.append( wrap );
	if ( state.solved ) feedback( wrap, solvedText || reasons[ answer ] || 'Correct.', true );

	function pick( c ) {

		if ( state.solved || state.crossed.includes( c ) ) return;
		const ok = c === answer;
		const b = buttons[ choices.indexOf( c ) ];
		if ( ok ) {

			state.solved = true;
			b.classList.add( 'right' );
			for ( const x of buttons ) x.disabled = true;
			feedback( wrap, reasons[ c ] || solvedText || 'Correct.', true );

		} else {

			state.crossed.push( c );
			b.classList.add( 'wrong' ); b.disabled = true; b.setAttribute( 'aria-label', `${ c } (ruled out)` );
			feedback( wrap, reasons[ c ] || 'Not this one. It is crossed out.', false );

		}

		onPick?.( c, ok );

	}

	return { pick };

}

/** Read a typed number: a comma works as the decimal point, and a unit typed after it is ignored. NaN if none. */
export function readNumber( raw ) {

	let s = String( raw ).trim().replace( /\s+/g, '' ).replace( /[−–]/g, '-' );
	if ( /^-?\d+,\d+$/.test( s ) ) s = s.replace( ',', '.' ); // 5,81
	else s = s.replace( /,(?=\d{3}(\D|$))/g, '' );           // 3,480
	const m = /^-?(\d+\.?\d*|\.\d+)([eE]-?\d+)?/.exec( s );
	return m ? parseFloat( m[ 0 ] ) : NaN;

}

/**
 * A typed number (handoff 7.2): the first miss shows the feedback for it; the second shows the worked answer, and play
 * goes on with the correct value. `judge( value )` returns { ok } or { ok: false, feedback } or { retry: text } for an
 * answer that does not count as a miss (a speed in km/s, say). `once: true` takes any number once and judges nothing
 * (the factor at Stop 1, which is judged later by the insertion burn).
 * state: { misses, done, value } is kept by the caller.
 */
export function numberQuestion( body, { prompt, note = '', unit = '', state, judge, worked = '', rightText = '', once = false, onMiss, onDone } ) {

	state.misses ??= 0;
	const wrap = el( 'div', { class: 'numq' } );
	if ( prompt ) wrap.append( el( 'p', { class: 'q', text: prompt } ) );
	if ( note ) wrap.append( el( 'p', { class: 'hint', text: note } ) );
	const input = el( 'input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', class: 'num wide', 'aria-label': prompt || 'Your answer' } );
	const btn = el( 'button', { class: 'primary', type: 'button', text: 'Check' } );
	wrap.append( el( 'div', { class: 'numrow' }, input, unit ? el( 'span', { class: 'unitlbl', text: unit } ) : null, btn ) );
	body.append( wrap );

	function finish() { input.disabled = true; btn.disabled = true; if ( state.value !== undefined ) input.value = String( state.value ); }
	if ( state.done ) { finish(); feedback( wrap, state.finalText || '', state.finalOk !== false ); }

	function check() {

		if ( state.done ) return;
		const v = readNumber( input.value );
		if ( ! Number.isFinite( v ) ) { feedback( wrap, 'Type a number.', false ); return; }
		if ( once ) { state.done = true; state.value = v; state.finalOk = true; state.finalText = onDone?.( v, true ) || ''; finish(); feedback( wrap, state.finalText, true ); return; }
		const r = judge( v );
		if ( r.retry ) { feedback( wrap, r.retry, false ); return; }
		if ( r.ok ) { state.done = true; state.value = v; state.finalOk = true; state.finalText = rightText; onDone?.( v, true ); finish(); feedback( wrap, rightText, true ); return; }
		state.misses ++;
		onMiss?.( v, state.misses );
		if ( state.misses >= 2 ) { state.done = true; state.value = v; state.finalOk = false; state.finalText = worked; onDone?.( v, false ); finish(); feedback( wrap, worked, false ); return; }
		feedback( wrap, r.feedback || worked, false );
		input.select();

	}

	btn.addEventListener( 'click', check );
	input.addEventListener( 'keydown', e => { if ( e.key === 'Enter' ) { e.preventDefault(); check(); } } );
	return { input, check };

}

/** One pick, judged and logged, with no second try: the first look at Stop 1. */
export function singlePick( body, { prompt, choices, reasons = {}, state, onPick } ) {

	const wrap = el( 'div', { class: 'mc' } );
	if ( prompt ) wrap.append( el( 'p', { class: 'q', text: prompt } ) );
	const list = el( 'div', { class: 'choices col', role: 'group', 'aria-label': prompt || 'Choices' } );
	for ( const c of choices ) {

		const b = el( 'button', { class: 'choice' + ( state.picked === c ? ' on' : '' ), type: 'button', text: c } );
		if ( state.picked ) b.disabled = true;
		b.addEventListener( 'click', () => { if ( state.picked ) return; state.picked = c; list.querySelectorAll( 'button' ).forEach( x => { x.disabled = true; } ); b.classList.add( 'on' ); feedback( wrap, reasons[ c ] || '', true ); onPick?.( c ); } );
		list.append( b );

	}

	wrap.append( list );
	body.append( wrap );
	if ( state.picked ) feedback( wrap, reasons[ state.picked ] || '', true );

}
