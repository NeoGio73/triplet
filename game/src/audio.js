// All sound is synthesized with Web Audio (no audio files, nothing to license). From Daughter (src/audio.js),
// with the Geiger counter and the creak taken out and the room tone turned into a ship's life support:
// a low hull hum, air through the vents, footsteps on a metal deck, the console chime and the switch.

export class AudioRig {

	constructor() { this.ctx = null; }

	start() {

		if ( this.ctx ) { this.ctx.resume(); return; }
		const AC = window.AudioContext || window.webkitAudioContext;
		if ( ! AC ) return;
		const ctx = this.ctx = new AC();
		const comp = ctx.createDynamicsCompressor();
		comp.threshold.value = - 14; comp.ratio.value = 3;
		this.master = ctx.createGain(); this.master.gain.value = 0.9;
		this.master.connect( comp ).connect( ctx.destination );
		this.listener = ctx.listener;
		this._shipTone();

	}

	_noiseBuffer( seconds, brown = false ) {

		const ctx = this.ctx, n = Math.floor( ctx.sampleRate * seconds ), buf = ctx.createBuffer( 1, n, ctx.sampleRate ), d = buf.getChannelData( 0 );
		let last = 0;
		for ( let i = 0; i < n; i ++ ) {

			const w = Math.random() * 2 - 1;
			if ( brown ) { last = ( last + 0.02 * w ) / 1.02; d[ i ] = last * 3.5; } else d[ i ] = w;

		}

		// crossfade the loop point
		const f = Math.min( 2000, n >> 4 );
		for ( let i = 0; i < f; i ++ ) { const t = i / f; d[ n - f + i ] = d[ n - f + i ] * ( 1 - t ) + d[ i ] * t; }
		return buf;

	}

	_shipTone() {

		const ctx = this.ctx;
		const bus = ctx.createGain(); bus.gain.value = 1; bus.connect( this.master );
		// hull hum: brown noise under a low pass, swelling slowly
		const rumble = ctx.createBufferSource(); rumble.buffer = this._noiseBuffer( 6, true ); rumble.loop = true;
		const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 120;
		const rg = ctx.createGain(); rg.gain.value = 0.3;
		rumble.connect( lp ).connect( rg ).connect( bus ); rumble.start();
		const lfo = ctx.createOscillator(); lfo.frequency.value = 0.03; const lg = ctx.createGain(); lg.gain.value = 0.08;
		lfo.connect( lg ).connect( rg.gain ); lfo.start();
		// air through the vents
		const air = ctx.createBufferSource(); air.buffer = this._noiseBuffer( 5 ); air.loop = true;
		const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.5;
		const ag = ctx.createGain(); ag.gain.value = 0.01;
		air.connect( bp ).connect( ag ).connect( bus ); air.start();
		// machinery: a soft fundamental and two overtones
		for ( const [ f, g ] of [ [ 55, 0.01 ], [ 110, 0.006 ], [ 165, 0.002 ] ] ) {

			const o = ctx.createOscillator(); o.frequency.value = f; const og = ctx.createGain(); og.gain.value = g;
			o.connect( og ).connect( bus ); o.start();

		}

	}

	footstep( intensity = 1 ) {

		const ctx = this.ctx; if ( ! ctx ) return;
		const t = ctx.currentTime;
		const s = ctx.createBufferSource(); s.buffer = this._stepBuf || ( this._stepBuf = this._noiseBuffer( 0.25 ) );
		const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 300; bp.Q.value = 2.2;
		const g = ctx.createGain();
		g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( 0.12 * intensity, t + 0.006 ); g.gain.exponentialRampToValueAtTime( 0.001, t + 0.12 );
		s.connect( bp ).connect( g ).connect( this.master ); s.start( t ); s.stop( t + 0.25 );
		// the deck plate rings a little
		const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 310 + Math.random() * 40;
		const og = ctx.createGain(); og.gain.setValueAtTime( 0.012 * intensity, t ); og.gain.exponentialRampToValueAtTime( 0.0005, t + 0.18 );
		o.connect( og ).connect( this.master ); o.start( t ); o.stop( t + 0.2 );

	}

	// soft confirmation: two quiet sine notes
	chime( up = true ) {

		const ctx = this.ctx; if ( ! ctx ) return;
		const t = ctx.currentTime;
		( up ? [ 660, 990 ] : [ 520, 390 ] ).forEach( ( f, i ) => {

			const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
			const g = ctx.createGain(); const t0 = t + i * 0.09;
			g.gain.setValueAtTime( 0, t0 ); g.gain.linearRampToValueAtTime( 0.05, t0 + 0.02 ); g.gain.exponentialRampToValueAtTime( 0.0005, t0 + 0.5 );
			o.connect( g ).connect( this.master ); o.start( t0 ); o.stop( t0 + 0.55 );

		} );

	}

	// engines or a heavy mechanism: filtered noise swell
	rumble( dur = 1.2, level = 0.25 ) {

		const ctx = this.ctx; if ( ! ctx ) return;
		const t = ctx.currentTime;
		const s = ctx.createBufferSource(); s.buffer = this._rumbleBuf || ( this._rumbleBuf = this._noiseBuffer( 3, true ) );
		const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
		const g = ctx.createGain();
		g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( level, t + 0.15 ); g.gain.setValueAtTime( level, t + dur * 0.7 ); g.gain.linearRampToValueAtTime( 0, t + dur );
		s.connect( lp ).connect( g ).connect( this.master ); s.start( t ); s.stop( t + dur + 0.05 );

	}

	setMasterLevel( v, time = 0.5 ) { if ( this.ctx ) this.master.gain.setTargetAtTime( v, this.ctx.currentTime, time ); }

	switchClick() {

		const ctx = this.ctx; if ( ! ctx ) return;
		const t = ctx.currentTime;
		for ( const [ dt, f ] of [ [ 0, 1800 ], [ 0.035, 1300 ] ] ) {

			const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
			const g = ctx.createGain(); g.gain.setValueAtTime( 0.05, t + dt ); g.gain.exponentialRampToValueAtTime( 0.0005, t + dt + 0.02 );
			o.connect( g ).connect( this.master ); o.start( t + dt ); o.stop( t + dt + 0.03 );

		}

	}

	updateListener( camera ) {

		const ctx = this.ctx; if ( ! ctx ) return;
		const l = this.listener, e = camera.matrixWorld.elements, t = ctx.currentTime, p = camera.position;
		if ( l.positionX ) {

			l.positionX.setValueAtTime( p.x, t ); l.positionY.setValueAtTime( p.y, t ); l.positionZ.setValueAtTime( p.z, t );
			l.forwardX.setValueAtTime( - e[ 8 ], t ); l.forwardY.setValueAtTime( - e[ 9 ], t ); l.forwardZ.setValueAtTime( - e[ 10 ], t );
			l.upX.setValueAtTime( e[ 4 ], t ); l.upY.setValueAtTime( e[ 5 ], t ); l.upZ.setValueAtTime( e[ 6 ], t );

		} else {

			l.setPosition( p.x, p.y, p.z ); l.setOrientation( - e[ 8 ], - e[ 9 ], - e[ 10 ], e[ 4 ], e[ 5 ], e[ 6 ] );

		}

	}

}
