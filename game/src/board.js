// The evidence board (handoff 7.1). After each stop the student pins one card. The cards are physical objects in the
// lab, each with a back that can be turned over. Their words are in data/script.json; the numbers on them come from
// the student's mission. The mission question is written across the top of the board.

import { SCRIPT } from './data.js';
import { fillText } from './mission.js';
import { el } from './ui.js';
import { multipleChoice } from './widgets.js';
import { cardFigure } from './cardfigs.js';
import { aldolFigure } from './aldolanim.js';

export const CARD_STOPS = SCRIPT.evidence_cards.map( c => c.stop );

/** Everything on one card, with this student's numbers filled in. */
export function cardFor( stop, m ) {

	const c = SCRIPT.evidence_cards.find( k => k.stop === stop );
	const f = t => fillText( t, m );
	return {
		stop, id: c.id, title: f( c.title ), strongest: !! c.strongest,
		frontShows: f( c.front_shows ), figure: cardFigure( stop, m, f( c.front_shows ) ), frontText: f( c.front_text ), says: f( c.says ),
		back: c.back.map( f ), animation: !! c.back_animation, question: c.back_question || null
	};

}

/**
 * The board as a panel: the question, then every pinned card, front or back.
 * opts: { cards, flipped (Set of stops shown back up), questionState, onFlip( stop ), onAnswer( choice, ok ) }
 */
export function renderBoard( body, { cards, flipped, questionState, onFlip, onAnswer, reduced = false } ) {

	body.append( el( 'p', { class: 'board-q', text: SCRIPT.mission_question } ) );
	if ( ! cards.length ) { body.append( el( 'p', { class: 'hint', text: 'No cards yet. One is pinned here after each stop.' } ) ); return; }
	const grid = el( 'div', { class: 'cards' } );
	for ( const c of cards ) {

		const back = flipped.has( c.stop );
		const card = el( 'article', { class: `ecard${ back ? ' back' : '' }${ c.strongest ? ' strongest' : '' }`, 'data-card': String( c.stop ), 'aria-label': `Card ${ c.stop }: ${ c.title }, ${ back ? 'back' : 'front' }` } );
		card.append( el( 'header', {}, el( 'span', { class: 'lbl', text: `Card ${ c.stop } · Stop ${ c.stop }${ c.strongest ? ' · the strongest card' : '' }` } ), el( 'h4', { text: c.title } ) ) );
		if ( ! back ) {

			// the picture on the front: the spectrum or reading that earned the card (src/cardfigs.js), and what it shows
			const fig = el( 'figure', { class: 'cardfig pic' } );
			fig.innerHTML = c.figure;
			fig.append( el( 'figcaption', { text: c.frontShows } ) );
			card.append( fig );
			card.append( el( 'p', { text: c.frontText } ) );
			card.append( el( 'p', { class: 'says', text: c.says } ) );

		} else {

			for ( const p of c.back ) card.append( el( 'p', { text: p } ) );
			if ( c.animation ) card.append( aldolFigure( { reduced } ) ); // the computed aldol step (src/aldolanim.js)
			if ( c.question ) multipleChoice( card, { prompt: c.question.prompt, choices: c.question.choices, answer: c.question.answer, state: questionState, onPick: onAnswer } );

		}

		card.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'btn ghost flip', type: 'button', text: back ? 'Turn to the front' : 'Turn over', onclick: () => onFlip( c.stop ) } ) ) );
		grid.append( card );

	}

	body.append( grid );

}
