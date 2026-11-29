// Return and debrief (handoff section 8): the trip home has been flown as a time-lapse (src/game.js advance), and
// radio B1, the new voice, plays as Earth grows in the window.
//
//   the twin vials on the sample shelf: why each racemizes (shown), the ee of each (no cost: feedback, then the worked
//   answer), and the point: the two vials are the two clocks  ->  the verdict at the board: one of three statements,
//   then the two cards that support it most (both logged, neither gates anything)  ->  the mission log with the
//   rating and every link, radio B2, and the completion code (Daughter's code.js), worth 8 points for every rating
//
// Nothing here can stop the student: every answer is taken, and the code needs only a D2L username.

import { FEEDBACK, SCRIPT, K, say, fmt } from '../data.js';
import { numberQuestion, singlePick } from '../widgets.js';
import { renderLog } from '../log.js';
import { certCode, dayKey, normalizeUser } from '../code.js';
import { CONFIG } from '../config.js';

const POINTS = K.game.completion_code_points; // 8, for every rating

export function createReturn( ctx ) {

	const { G, T, el } = ctx;
	const m = () => G.m;
	const F = FEEDBACK.return, V = SCRIPT.verdict;
	G.flags.ret ??= { earth: {}, ship: {}, verdict: null, support: [], supportDone: false, d2l: '' };
	const st = G.flags.ret;

	// ---------------------------------------------------------------- the twin vials

	function vialsPanel( def ) {

		ctx.openPanel( F.vials.title, b => {

			const R = m().return, f = F.vials;
			b.append( el( 'p', { text: f.intro } ), el( 'p', { class: 'hint', text: f.placeholder } ) );
			b.append( racemizeScheme(), el( 'p', { text: f.why } ), el( 'p', { class: 'q', text: ctx.fill( f.half ) } ) );
			const half = ( age ) => fmt( age / R.ee_half_life_yr, 2 );
			numberQuestion( b, {
				prompt: ctx.fill( f.earth_prompt ), unit: f.unit, state: st.earth,
				judge: v => ( { ok: v >= R.accept_ee_earth_percent[ 0 ] && v <= R.accept_ee_earth_percent[ 1 ], feedback: ctx.fill( f.feedback ) } ),
				worked: say( f.earth_worked, G.fctx, { n: half( R.earth_vial_age_yr ) } ), rightText: ctx.fill( f.earth_right ),
				onMiss: v => ctx.answer( 'The Earth vial\'s ee', `${ v }%`, false ),
				onDone( v, ok ) { if ( ok ) ctx.answer( 'The Earth vial\'s ee', `${ v }%`, true ); setTimeout( () => vialsPanel( def ), 900 ); }
			} );
			if ( ! st.earth.done ) return;
			numberQuestion( b, {
				prompt: ctx.fill( f.ship_prompt ), unit: f.unit, state: st.ship,
				judge: v => ( { ok: v >= R.accept_ee_ship_percent[ 0 ] && v <= R.accept_ee_ship_percent[ 1 ], feedback: ctx.fill( f.feedback ) } ),
				worked: say( f.ship_worked, G.fctx, { n: half( R.ship_vial_age_yr ) } ), rightText: ctx.fill( f.ship_right ),
				onMiss: v => ctx.answer( 'The ship\'s vial\'s ee', `${ v }%`, false ),
				onDone( v, ok ) { if ( ok ) ctx.answer( 'The ship\'s vial\'s ee', `${ v }%`, true ); ctx.log( 'note', f.point ); setTimeout( () => vialsPanel( def ), 900 ); ctx.refresh(); }
			} );
			if ( st.ship.done ) b.append( el( 'p', { class: 'done', text: f.point } ) );

		}, { id: 'shelf', wide: true } );

	}

	// the keto-enol step that racemizes each vial, as a still scheme
	function racemizeScheme() {

		const d = el( 'div', { class: 'scheme' } );
		d.innerHTML = `<svg viewBox="0 0 600 110" width="100%" role="img" aria-label="The (R) ketone and its enol, which is flat at the stereocentre; the ketone re-forms as (R) or (S)"><g fill="#c9d2d8" font-size="14" text-anchor="middle"><text x="80" y="50">(R) ketone</text><text x="80" y="72" font-size="12" fill="#8e9aa2">H on the stereocentre</text><text x="300" y="50">enol</text><text x="300" y="72" font-size="12" fill="#8e9aa2">C=C: flat at that carbon</text><text x="520" y="38">(R) ketone</text><text x="520" y="78">(S) ketone</text></g><g stroke="#ffd38a" stroke-width="2" fill="none"><path d="M150 44 H230 M230 44 l-8 -5 M230 44 l-8 5"/><path d="M230 58 H150 M150 58 l8 -5 M150 58 l8 5"/><path d="M370 44 L440 34 M440 34 l-9 -2 M440 34 l-6 7"/><path d="M370 58 L440 74 M440 74 l-9 1 M440 74 l-5 -7"/></g></svg>`;
		return d;

	}

	// ---------------------------------------------------------------- the verdict at the board

	function verdictPanel() {

		ctx.openPanel( F.verdict.title, b => {

			b.append( el( 'p', { class: 'q', text: SCRIPT.mission_question } ) );
			const picked = st.verdict ? V.statements.find( s => s.n === st.verdict ).text : undefined;
			const state = { picked };
			singlePick( b, {
				prompt: V.prompt, choices: V.statements.map( s => s.text ), state,
				reasons: Object.fromEntries( V.statements.map( s => [ s.text, V.responses[ s.n ] ] ) ),
				onPick( c ) {

					const s = V.statements.find( x => x.text === c );
					st.verdict = s.n;
					ctx.answer( 'The verdict', c, s.n === V.expected );
					setTimeout( verdictPanel, 900 );
					ctx.refresh();

				}
			} );
			if ( ! st.verdict ) return;

			// the two cards that support it most
			b.append( el( 'p', { class: 'q', text: V.support_prompt } ) );
			const cards = G.cards.slice().sort();
			const list = el( 'div', { class: 'choices col', role: 'group', 'aria-label': V.support_prompt } );
			const fb = el( 'p', { class: 'feedback' } );
			for ( const n of cards ) {

				const card = SCRIPT.evidence_cards.find( c => c.stop === n );
				const on = st.support.includes( n );
				const btn = el( 'button', { class: 'choice' + ( on ? ' on' : '' ), type: 'button', 'data-card': String( n ), 'aria-pressed': String( on ), text: `Card ${ n }: ${ ctx.fill( card.title ) }` } );
				if ( st.supportDone ) btn.disabled = true;
				btn.addEventListener( 'click', () => {

					if ( st.supportDone ) return;
					if ( on ) st.support = st.support.filter( x => x !== n ); else if ( st.support.length < 2 ) st.support.push( n );
					verdictPanel();

				} );
				list.append( btn );

			}

			b.append( list );
			const right = () => V.supporting_cards.every( n => st.support.includes( n ) );
			if ( ! st.supportDone ) {

				b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', type: 'button', 'data-act': 'support', text: F.verdict.support_button, onclick: () => {

					if ( st.support.length !== 2 ) { fb.textContent = F.verdict.pick_two; fb.className = 'feedback bad'; return; }
					st.supportDone = true;
					ctx.answer( 'The two cards that support the verdict most', st.support.slice().sort().map( n => `card ${ n }` ).join( ' and ' ), right() );
					ctx.log( 'note', `Verdict: ${ V.statements.find( s => s.n === st.verdict ).text }` );
					ctx.save();
					verdictPanel();
					ctx.refresh();

				} } ) ), fb );
				return;

			}

			b.append( el( 'p', { class: right() ? 'feedback good' : 'feedback', text: right() ? V.support_responses.right : V.support_responses.other } ) );
			b.append( el( 'p', { class: 'hint', text: F.verdict.logged } ) );
			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'primary', type: 'button', 'data-act': 'debrief', text: F.verdict.to_debrief, onclick: () => debrief() } ) ) );

		}, { id: 'verdict', wide: true } );

	}

	// ---------------------------------------------------------------- the debrief: the log, B2, the code

	function debrief() {

		G.ended = true;
		if ( ! st.b2 ) { st.b2 = true; ctx.radio( 'B2' ); ctx.log( 'note', 'Mission complete' ); ctx.save(); ctx.refresh(); } // a reload comes back here
		ctx.openPanel( F.debrief.title, b => {

			renderLog( b, G, { links: true, final: true, verdict: st.verdict ? V.statements.find( s => s.n === st.verdict ).text : '' } );
			const D = F.debrief;
			b.append( el( 'h3', { text: D.code_title } ) );
			b.append( el( 'p', { class: 'hint', text: SCRIPT.rating.rule } ) );
			const input = el( 'input', { type: 'text', class: 'num wide', id: 'd2lInput', autocomplete: 'off', spellcheck: 'false', 'aria-label': D.code_prompt } );
			input.value = st.d2l || G.name || '';
			const err = el( 'p', { class: 'feedback bad', id: 'd2lErr' } );
			const out = el( 'div', { id: 'codeOut' } );
			const show = () => {

				const user = normalizeUser( input.value );
				if ( user.length < 2 ) { err.textContent = D.code_err; out.replaceChildren(); return; }
				err.textContent = '';
				st.d2l = input.value.trim();
				st.finishedAt ??= Date.now(); // the code carries the day the mission ended
				const when = new Date( st.finishedAt );
				const code = certCode( CONFIG.codePrefix, CONFIG.codeSecret, user, POINTS, dayKey( when ) );
				out.replaceChildren( el( 'div', { class: 'code', id: 'codeVal', text: code } ), el( 'p', { class: 'hint', text: say( D.code_for, G.fctx, { user, points: POINTS } ) } ) );
				if ( ! CONFIG.codeRegistered ) out.append( el( 'p', { class: 'feedback bad', text: D.unregistered } ) );
				ctx.save();

			};
			b.append( el( 'p', { text: D.code_prompt } ), el( 'div', { class: 'numrow' }, input, el( 'button', { class: 'primary', type: 'button', id: 'd2lGo', text: D.code_button, onclick: show } ) ), err, out );
			input.addEventListener( 'keydown', e => { if ( e.key === 'Enter' ) { e.preventDefault(); show(); } } );
			if ( st.d2l ) show();
			b.append( el( 'div', { class: 'actions' }, el( 'button', { class: 'choice sm', type: 'button', text: D.back, onclick: () => location.reload() } ) ) );

		}, { id: 'debrief', wide: true } );

	}

	// ---------------------------------------------------------------- what to do next

	function objective() {

		const o = k => T( `return.objective.${ k }` );
		if ( ! st.ship.done ) return o( 'vials' );
		if ( ! st.supportDone ) return o( 'verdict' );
		return o( 'debrief' );

	}

	return {
		// a finished mission, opened again from the title screen, goes straight back to the log and the code
		start() { if ( st.supportDone ) setTimeout( debrief, 1600 ); },
		objective,
		state: st,
		handlers: {
			shelf: vialsPanel,
			board() { if ( st.ship.done && ! st.supportDone ) verdictPanel(); else ctx.openBoard(); },
			nav( def ) {

				if ( st.supportDone ) { debrief(); return; }
				ctx.openPanel( def.label, b => b.append( el( 'p', { class: 'hint', text: objective() } ) ), { id: 'nav' } );

			}
		},
		debug: {
			solve() {

				const R = m().return;
				Object.assign( st.earth, { done: true, value: R.ee_earth_vial_percent } );
				Object.assign( st.ship, { done: true, value: R.ee_ship_vial_percent } );
				st.verdict = V.expected; st.support = V.supporting_cards.slice(); st.supportDone = true;
				ctx.closePanel();
				debrief();

			},
			debrief
		}
	};

}
