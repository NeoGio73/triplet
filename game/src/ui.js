// Small DOM helpers: the console panel, toasts and captions. From Daughter (src/ui.js), without the nuclear notation.

export const $ = id => document.getElementById( id );

export function el( tag, attrs = {}, ...kids ) {

	const e = document.createElement( tag );
	for ( const k in attrs ) {

		if ( k === 'class' ) e.className = attrs[ k ];
		else if ( k === 'html' ) e.innerHTML = attrs[ k ];
		else if ( k === 'text' ) e.textContent = attrs[ k ];
		else if ( k.startsWith( 'on' ) ) e.addEventListener( k.slice( 2 ), attrs[ k ] );
		else e.setAttribute( k, attrs[ k ] );

	}

	for ( const c of kids ) if ( c != null ) e.append( c );
	return e;

}

// ---------------------------------------------------------------- panel

let onCloseFn = null;

export function openPanel( title, build, { onClose = null, wide = false, id = '' } = {} ) {

	const p = $( 'panel' ), body = $( 'panelBody' );
	p.dataset.id = id || title;
	$( 'panelTitle' ).textContent = title;
	body.innerHTML = '';
	p.classList.toggle( 'wide', wide );
	build( body );
	p.hidden = false;
	onCloseFn = onClose;
	const first = body.querySelector( 'input, select, button' ) || $( 'panelClose' );
	setTimeout( () => first.focus(), 30 );

}

export function closePanel() {

	const p = $( 'panel' );
	if ( p.hidden ) return;
	p.hidden = true;
	const f = onCloseFn; onCloseFn = null;
	f?.();

}

export const panelOpen = () => ! $( 'panel' ).hidden;
/** Which console's panel is open ('' if none): the id given to openPanel, or else its title. */
export const panelId = () => panelOpen() ? $( 'panel' ).dataset.id || '' : '';

export function feedback( body, text, ok ) {

	let f = body.querySelector( '.feedback' );
	if ( ! f ) { f = el( 'div', { class: 'feedback', role: 'status', 'aria-live': 'polite' } ); body.append( f ); }
	f.className = 'feedback ' + ( ok ? 'good' : 'bad' );
	f.textContent = text; // plain text: a message may carry what the student typed

}

// ---------------------------------------------------------------- toasts and captions

let toastT = 0;
export function toast( text, ms = 3200 ) {

	const t = $( 'toast' );
	t.innerHTML = text; t.classList.add( 'show' );
	clearTimeout( toastT ); toastT = setTimeout( () => t.classList.remove( 'show' ), ms );

}

// Every recorded line is shown as a caption (handoff rule 8). Captions cannot be switched off.
let capQueue = [], capBusy = false;
// ms: how long to show it (a voiced radio line passes its clip's length); otherwise it follows the text's length
export function caption( speaker, text, ms ) {

	capQueue.push( { speaker, text, ms } );
	if ( ! capBusy ) nextCaption();

}

function nextCaption() {

	const c = $( 'captions' );
	const item = capQueue.shift();
	if ( ! item ) { capBusy = false; c.classList.remove( 'show' ); return; }
	capBusy = true;
	c.innerHTML = '';
	c.append( el( 'span', { class: 'spk', text: item.speaker } ), ' ', item.text );
	c.classList.add( 'show' );
	setTimeout( nextCaption, item.ms ?? Math.max( 3500, item.text.length * 65 ) );

}

export function clearCaptions() { capQueue = []; capBusy = false; $( 'captions' ).classList.remove( 'show' ); }
