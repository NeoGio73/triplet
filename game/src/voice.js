// Mission control's radio lines (handoff section 10). From Daughter (src/voice.js), with the old-tape wobble taken out:
// these are radio messages, so they keep the narrow radio band, a little saturation, hiss and a click at each end.
//
// Each line in data/script.json can have a recorded clip in public/audio/radio/<id>.mp3 (B1 has one per leg length:
// B1-<leg in tenths of a light-year>.mp3, made in build step 9). A line without a clip is a caption only, so the game
// works with any or none of the clips present. Captions follow the clip's length when there is one.

export function createRadio( { audio, base, caption } ) {

	const raw = new Map();     // file -> Promise<ArrayBuffer | null>
	const decoded = new Map(); // file -> AudioBuffer | null
	const queue = [];
	let busy = false, playing = [];

	function fetchClip( file ) {

		if ( ! raw.has( file ) ) raw.set( file, fetch( base + file ).then( r => ( r.ok && ! ( r.headers.get( 'content-type' ) || '' ).includes( 'text/html' ) ) ? r.arrayBuffer() : null ).catch( () => null ) );
		return raw.get( file );

	}

	async function clip( file ) {

		if ( decoded.has( file ) ) return decoded.get( file );
		const data = await fetchClip( file );
		let buf = null;
		if ( data && audio.ctx ) try { buf = await audio.ctx.decodeAudioData( data.slice( 0 ) ); } catch ( e ) { buf = null; }
		if ( audio.ctx ) decoded.set( file, buf );
		return buf;

	}

	function play( buf ) {

		const ctx = audio.ctx, t = ctx.currentTime + 0.18, end = t + buf.duration;
		const nodes = [];
		const keep = n => { nodes.push( n ); return n; };

		const src = keep( ctx.createBufferSource() ); src.buffer = buf;
		const hp = keep( ctx.createBiquadFilter() ); hp.type = 'highpass'; hp.frequency.value = 300; hp.Q.value = 0.7;
		const lp = keep( ctx.createBiquadFilter() ); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.7;
		const pk = keep( ctx.createBiquadFilter() ); pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 3; pk.Q.value = 1;
		const sat = keep( ctx.createWaveShaper() );
		const curve = new Float32Array( 1024 );
		for ( let i = 0; i < 1024; i ++ ) { const x = i / 511.5 - 1; curve[ i ] = Math.tanh( 1.5 * x ) / Math.tanh( 1.5 ); }
		sat.curve = curve;
		const vg = keep( ctx.createGain() ); vg.gain.value = 0.85;
		src.connect( hp ).connect( lp ).connect( pk ).connect( sat ).connect( vg ).connect( audio.master );

		// hiss under the whole message, and a click at each end
		const hiss = keep( ctx.createBufferSource() ); hiss.buffer = audio._noiseBuffer( 2 ); hiss.loop = true;
		const hb = keep( ctx.createBiquadFilter() ); hb.type = 'bandpass'; hb.frequency.value = 4500; hb.Q.value = 0.6;
		const hg = keep( ctx.createGain() ); hg.gain.setValueAtTime( 0, t - 0.15 );
		hg.gain.linearRampToValueAtTime( 0.01, t - 0.05 ); hg.gain.setValueAtTime( 0.01, end + 0.25 ); hg.gain.linearRampToValueAtTime( 0, end + 0.4 );
		hiss.connect( hb ).connect( hg ).connect( audio.master );
		for ( const at of [ t - 0.16, end + 0.38 ] ) {

			const c = keep( ctx.createBufferSource() ); c.buffer = audio._noiseBuffer( 0.03 );
			const cf = keep( ctx.createBiquadFilter() ); cf.type = 'highpass'; cf.frequency.value = 900;
			const cg = keep( ctx.createGain() ); cg.gain.setValueAtTime( 0.07, at ); cg.gain.exponentialRampToValueAtTime( 0.0005, at + 0.03 );
			c.connect( cf ).connect( cg ).connect( audio.master ); c.start( at ); c.stop( at + 0.04 );

		}

		src.start( t ); hiss.start( t - 0.15 );
		const stopAt = end + 0.45;
		src.stop( stopAt ); hiss.stop( stopAt );
		const entry = { stop() { for ( const n of nodes ) { try { n.stop?.(); } catch ( e ) { /* not started or already stopped */ } try { n.disconnect(); } catch ( e ) { /* already disconnected */ } } } };
		playing.push( entry );
		src.onended = () => { playing = playing.filter( p => p !== entry ); setTimeout( () => entry.stop(), 600 ); };
		return buf.duration + 0.6; // seconds, clicks included

	}

	async function next() {

		const item = queue.shift();
		if ( ! item ) { busy = false; return; }
		busy = true;
		const buf = audio.ctx ? await clip( item.file ) : null;
		const secs = buf ? play( buf ) : 0;
		const ms = secs ? secs * 1000 + 400 : Math.max( 3500, item.text.length * 65 );
		caption( item.speaker, item.text, ms );
		setTimeout( next, ms + 250 );

	}

	/** Queue one line: its clip file, the speaker label for the caption, and the words (placeholders already filled). */
	function say( file, speaker, text ) {

		queue.push( { file, speaker, text } );
		if ( ! busy ) next();

	}

	function preload( files ) { for ( const f of files ) fetchClip( f ); }

	function stop() { queue.length = 0; for ( const p of playing ) p.stop(); playing = []; }

	// resolves when every queued line has finished (or after maxMs, so nothing can hang on it)
	function whenDone( maxMs = 20000 ) {

		const t0 = performance.now();
		return new Promise( res => { const check = () => ( ! busy || performance.now() - t0 > maxMs ) ? res() : setTimeout( check, 100 ); check(); } );

	}

	return { say, preload, stop, whenDone, get busy() { return busy; } };

}
