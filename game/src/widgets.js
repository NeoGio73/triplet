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
