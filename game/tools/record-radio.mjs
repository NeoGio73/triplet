// Record mission control's radio lines (data/script.json, "radio") with Fish Audio text-to-speech, into
// public/audio/radio/, where src/voice.js looks for them. A line without a clip stays a caption only.
//
//     FISH_API_KEY=... node tools/record-radio.mjs            records the lines that are missing or have changed
//     node tools/record-radio.mjs --only A1,B2                 just these lines
//     node tools/record-radio.mjs --force                      records everything again
//     node tools/record-radio.mjs --dry                        lists what it would record, and spends nothing
//
// Voice A, the flight director, is the author's own trained voice; voice B, mission control on the return, is a Fish
// Audio licensed voice (game/CREDITS.md). Line B1 carries two numbers that depend only on the length of the leg, so it
// is recorded once for each of the 41 legs, as B1-<leg in tenths of a light-year>.mp3 (handoff section 10).
//
// public/audio/radio/radio.json records the words, voice and settings of every clip, so a reworded line is recorded
// again the next time this runs, and nothing else is. The key is read from FISH_API_KEY. In a cloud session where the
// network proxy adds the key itself, run it with FISH_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 (Node's fetch only
// goes through an HTTPS proxy when told to).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createMissions, fillText } from '../src/mission.js';

const ROOT = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const REPO = path.join( ROOT, '..' );
const OUT = path.join( ROOT, 'public', 'audio', 'radio' );
const read = f => JSON.parse( readFileSync( path.join( REPO, f ), 'utf8' ) );

const VOICES = {
	A: { id: '99ae0fc334dd4331bd7ec75b6f6f2b30', name: 'Wise Professor (the author\'s trained voice)' },
	B: { id: 'f09bb6b7e2404b39849082708a3d0b75', name: 'Exceptionally Deep Bass Narrator (K. V. Hagen, Fish Audio licensed voice)' }
};
const SETTINGS = { model: 's2.1-pro', format: 'mp3', mp3_bitrate: 64, normalize: true, latency: 'normal', prosody: { speed: 0.95, volume: 0 } };

const argv = process.argv.slice( 2 );
const only = argv.includes( '--only' ) ? argv[ argv.indexOf( '--only' ) + 1 ].split( ',' ) : null;
const force = argv.includes( '--force' ), dry = argv.includes( '--dry' );
const KEY = process.env.FISH_API_KEY;
if ( ! KEY && ! dry ) { console.error( 'Set FISH_API_KEY (or FISH_API_KEY=proxy-injected where a proxy adds the key).' ); process.exit( 1 ); }

// every clip: its file, voice and words, with B1 filled in for each leg (the same filling as the game, src/data.js)
const K = read( 'data/constants.json' );
const SCRIPT = read( 'data/script.json' );
const M = createMissions( K );
const LEG = K.per_student.leg_light_years;
const clips = [];
for ( const r of SCRIPT.radio ) {

	if ( only && ! only.includes( r.id ) ) continue;
	if ( ! r.numbers_from_seed ) { clips.push( { file: `${ r.id }.mp3`, id: r.id, voice: r.voice, text: r.text } ); continue; }
	const n = Math.round( ( LEG.max - LEG.min ) / LEG.step ) + 1;
	for ( let i = 0; i < n; i ++ ) {

		const leg = Math.round( ( LEG.min + i * LEG.step ) * 10 ) / 10;
		const m = M.missionFromBase( 0, { ...M.baseValues( 0 ), leg_light_years: leg } );
		const text = fillText( r.text, m );
		if ( /\{[^}]*\|/.test( text ) ) throw new Error( `${ r.id }: a placeholder is left in "${ text }"` );
		clips.push( { file: `${ r.id }-${ Math.round( leg * 10 ) }.mp3`, id: r.id, voice: r.voice, text } );

	}

}

mkdirSync( OUT, { recursive: true } );
const indexPath = path.join( OUT, 'radio.json' );
const index = existsSync( indexPath ) ? JSON.parse( readFileSync( indexPath, 'utf8' ) ) : {};
const same = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );
const todo = clips.filter( c => force || ! existsSync( path.join( OUT, c.file ) ) || ! same( index[ c.file ], { voice: VOICES[ c.voice ].id, text: c.text, settings: SETTINGS } ) );
console.log( `${ clips.length } clips, ${ todo.length } to record (${ todo.reduce( ( s, c ) => s + c.text.length, 0 ) } characters)` );
if ( dry ) { for ( const c of todo ) console.log( `  ${ c.file }  [${ c.voice }]  ${ c.text }` ); process.exit( 0 ); }

const { model, ...body } = SETTINGS;
for ( const c of todo ) {

	let buf = null;
	for ( let attempt = 1; attempt <= 4 && ! buf; attempt ++ ) {

		const res = await fetch( 'https://api.fish.audio/v1/tts', {
			method: 'POST',
			headers: { Authorization: `Bearer ${ KEY }`, 'Content-Type': 'application/json', model },
			body: JSON.stringify( { text: c.text, reference_id: VOICES[ c.voice ].id, ...body } )
		} ).catch( e => ( { ok: false, status: 0, text: async () => e.message } ) );
		if ( res.ok ) { buf = Buffer.from( await res.arrayBuffer() ); break; }
		const why = ( await res.text() ).slice( 0, 200 );
		if ( res.status === 401 || res.status === 402 || res.status === 400 ) { console.error( `${ c.file }: HTTP ${ res.status } ${ why }` ); process.exit( 1 ); }
		console.warn( `${ c.file }: HTTP ${ res.status } ${ why }; trying again` );
		await new Promise( r => setTimeout( r, 2000 * attempt ) );

	}

	if ( ! buf ) { console.error( `${ c.file }: gave up` ); process.exit( 1 ); }
	writeFileSync( path.join( OUT, c.file ), buf );
	index[ c.file ] = { voice: VOICES[ c.voice ].id, text: c.text, settings: SETTINGS };
	writeFileSync( indexPath, JSON.stringify( index, null, 1 ) + '\n' );
	console.log( `${ c.file }  ${ ( buf.length / 1024 ).toFixed( 0 ) } KB  [${ c.voice }]` );

}

console.log( 'done' );
