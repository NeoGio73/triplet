// Saving (handoff 7.5). The game saves at the start of every stop: the seed, the reserve, the log, the pinned cards,
// both clocks and the tier. Daughter's storage fallback is kept: inside the D2L iframe localStorage may be blocked or
// may throw on access, so every read and write is guarded, and a copy is kept in memory so the session still works.

const KEY = 'triplet.v1';
let memory = null;
let persistent = null; // true once a write has reached localStorage, false once one has failed

export const store = {

	get() {

		try { const s = localStorage.getItem( KEY ); if ( s != null ) return JSON.parse( s ); } catch ( e ) { /* blocked: use memory */ }
		try { return memory ? JSON.parse( memory ) : null; } catch ( e ) { return null; }

	},

	set( v ) {

		memory = JSON.stringify( v );
		try { localStorage.setItem( KEY, memory ); persistent = true; } catch ( e ) { persistent = false; }

	},

	clear() {

		memory = null;
		try { localStorage.removeItem( KEY ); } catch ( e ) { /* ignore */ }

	},

	/** null until the first write; then whether saves outlive a reload. */
	get persistent() { return persistent; }

};
