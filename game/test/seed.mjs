// Build step 2 check: the game's seed function (src/mission.js) gives exactly what the reference gives.
//
//   cd game && npm run test:seed
//
// 1. Against data/seed_vectors.json (written by tools/mission_values.py): the generator, the name hash, the fixed
//    values and the four test seeds, every number to the last digit.
// 2. Against the Python itself, for 600 more seeds and a set of names (accents, other scripts, spaces), so a
//    difference that only shows on some seeds is still caught. Skipped if python3 is not installed.
// 3. Every placeholder in data/script.json is filled for every seed, the same way tools/render_script.py fills it.

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createMissions, mulberry32, seedFromText, fillText, SHUFFLED_LISTS } from '../src/mission.js';

const HERE = path.dirname( fileURLToPath( import.meta.url ) );
const REPO = path.join( HERE, '..', '..' );
const read = f => JSON.parse( readFileSync( path.join( REPO, f ), 'utf8' ) );
const K = read( 'data/constants.json' );
const V = read( 'data/seed_vectors.json' );
const SCRIPT = read( 'data/script.json' );
const M = createMissions( K );

let pass = 0, fail = 0;
const ok = ( name, good, detail = '' ) => { if ( good ) pass ++; else fail ++; if ( ! good || process.env.VERBOSE ) console.log( `${ good ? 'ok  ' : 'FAIL' } ${ name }${ detail ? '  (' + detail + ')' : '' }` ); };

// exact deep equality: the same keys, and numbers that are equal to the last bit
function diff( a, b, where = '' ) {

	if ( typeof a === 'number' && typeof b === 'number' ) return a === b ? null : `${ where }: ${ a } != ${ b }`;
	if ( Array.isArray( a ) || Array.isArray( b ) ) {

		if ( ! Array.isArray( a ) || ! Array.isArray( b ) || a.length !== b.length ) return `${ where }: arrays differ`;
		for ( let i = 0; i < a.length; i ++ ) { const d = diff( a[ i ], b[ i ], `${ where }[${ i }]` ); if ( d ) return d; }
		return null;

	}

	if ( a && b && typeof a === 'object' && typeof b === 'object' ) {

		const ka = Object.keys( a ).sort(), kb = Object.keys( b ).sort();
		if ( ka.join() !== kb.join() ) return `${ where }: keys differ: ${ ka.filter( k => ! kb.includes( k ) ).concat( kb.filter( k => ! ka.includes( k ) ) ).join( ', ' ) }`;
		for ( const k of ka ) { const d = diff( a[ k ], b[ k ], `${ where }.${ k }` ); if ( d ) return d; }
		return null;

	}

	return a === b ? null : `${ where }: ${ JSON.stringify( a ) } != ${ JSON.stringify( b ) }`;

}

// ---------------------------------------------------------------- 1. against data/seed_vectors.json

const r = mulberry32( 1 );
ok( 'mulberry32(1), first three numbers', diff( [ r(), r(), r() ], V.prng_check.mulberry32_seed_1_first_three ) === null );
for ( const [ text, seed ] of Object.entries( V.hash_check ) ) ok( `name to seed: ${ JSON.stringify( text ) }`, seedFromText( text ) === seed, `${ seedFromText( text ) } vs ${ seed }` );
{ const d = diff( M.fixedValues(), V.fixed, 'fixed' ); ok( 'the values that are the same for every student', d === null, d ); }
for ( const [ key, want ] of Object.entries( V.missions ) ) { const d = diff( M.mission( + key ), want, `seed ${ key }` ); ok( `seed ${ key }: every number and range`, d === null, d ); }

// seed 0 is the storyboard run (handoff section 8)
{

	const m = M.mission( 0 );
	const want = [
		[ m.departure.ship_one_way_yr, 5.81 ], [ m.departure.earth_one_way_yr, 13.3 ], [ m.stop1.doppler_factor, 1.0117 ], [ m.stop1[ 'raw_band_cm-1' ], 1735 ],
		[ m.stop2.period_h, 34.5 ], [ m.stop3.flash_temperature_K, 4000 ], [ m.stop4.reference_tube_deg, 5.26 ], [ m.stop5.last_factor, 0.684 ],
		[ m.return.earth_round_trip_yr, 26.7 ], [ m.return.ship_round_trip_yr, 11.6 ], [ m.return.ee_earth_vial_percent, 0.98 ], [ m.return.ee_ship_vial_percent, 13.3 ]
	];
	ok( 'seed 0 gives the storyboard numbers', want.every( ( [ a, b ] ) => a === b ) );
	ok( 'seed 0 shuffles nothing', diff( m.order, SHUFFLED_LISTS ) === null );

}

// ---------------------------------------------------------------- 2. against the Python, for many more seeds and names

const seeds = [ 1, 2, 3, 0x7fffffff, 0x80000000, 0xffffffff ];
const g = mulberry32( 20270112 );
while ( seeds.length < 600 ) seeds.push( Math.floor( g() * 4294967296 ) );
const names = [ 'A Student', '  ada lovelace  ', 'Ada\tLovelace', 'José Martínez', 'Zoë', 'ÉMILE', 'Nguyễn Văn A', '王小明', 'Дарья', 'محمد', '🚀 rocket', 'n00123456', 'student@daytonastate.edu', 'x'.repeat( 80 ) ];

const PY = `
import json, sys
sys.path.insert(0, ${ JSON.stringify( path.join( REPO, 'tools' ) ) })
import mission_values as mv
import render_script as rs
args = json.loads(sys.stdin.read())
texts = args["texts"]
out = {"missions": {}, "names": {}, "filled": {}}
for s in args["seeds"]:
    m = mv.mission(s)
    out["missions"][str(s)] = m
    if s in args["fill_seeds"]:
        out["filled"][str(s)] = [rs.fill(t, m) for t in texts]
for n in args["names"]:
    out["names"][n] = mv.seed_from_text(n)
print(json.dumps(out))
`;

// every string in the script that has a placeholder
const texts = [];
( function walk( n ) { if ( typeof n === 'string' ) { if ( /\{[^}]+\|\d+,?\}/.test( n ) ) texts.push( n ); } else if ( n && typeof n === 'object' ) Object.values( n ).forEach( walk ); } )( SCRIPT );
const fillSeeds = [ 0, 1, 42, 2211, ...seeds.slice( 6, 40 ) ];

let py = null;
try {

	py = JSON.parse( execFileSync( 'python3', [ '-c', PY ], { input: JSON.stringify( { seeds: [ ...new Set( [ ...seeds, ...fillSeeds ] ) ], names, texts, fill_seeds: fillSeeds } ), maxBuffer: 1 << 28 } ).toString() );

} catch ( e ) {

	console.log( 'skip the comparison with the Python: ' + e.message.split( '\n' )[ 0 ] );

}

if ( py ) {

	let bad = [];
	for ( const s of seeds ) { const d = diff( M.mission( s ), py.missions[ s ], `seed ${ s }` ); if ( d ) bad.push( d ); }
	ok( `${ seeds.length } more seeds give the same mission as the Python`, bad.length === 0, bad.slice( 0, 3 ).join( ' | ' ) );
	bad = names.filter( n => seedFromText( n ) !== py.names[ n ] );
	ok( `${ names.length } names (accents, other scripts, spaces) give the same seed as the Python`, bad.length === 0, bad.map( n => `${ n }: ${ seedFromText( n ) } vs ${ py.names[ n ] }` ).join( ' | ' ) );
	bad = [];
	for ( const s of fillSeeds ) { const m = M.mission( s ); texts.forEach( ( t, i ) => { const a = fillText( t, m ), b = py.filled[ s ][ i ]; if ( a !== b ) bad.push( `seed ${ s }: ${ a } | ${ b }` ); } ); }
	ok( `the ${ texts.length } script lines with numbers read the same as the Python's, for ${ fillSeeds.length } seeds`, bad.length === 0, bad.slice( 0, 2 ).join( ' || ' ) );

}

// ---------------------------------------------------------------- 3. every placeholder has a value for every seed

{

	const left = [];
	for ( const s of [ 0, 1, 42, 2211, ...seeds.slice( 0, 100 ) ] ) { const m = M.mission( s ); for ( const t of texts ) if ( /\{[^}]+\|\d+,?\}/.test( fillText( t, m ) ) ) left.push( `${ s }: ${ t.slice( 0, 40 ) }` ); }
	ok( 'every placeholder in the script is filled for every seed', left.length === 0, left.slice( 0, 2 ).join( ' | ' ) );
	ok( 'B1 at seed 0 reads as the storyboard does', fillText( SCRIPT.radio.find( l => l.id === 'B1' ).text, M.mission( 0 ) ).includes( 'Your clock says 11.6 years. Ours says 26.7.' ) );

}

// the ranges in the handoff stay true over every allowed value (handoff 7.3, "Range")
{

	const ms = seeds.map( s => M.mission( s ) );
	const span = f => { const v = ms.map( f ); return [ Math.min( ...v ), Math.max( ...v ) ]; };
	const [ b0, b1 ] = span( m => m.stop1[ 'raw_band_cm-1' ] );
	ok( 'the raw carbonyl band stays between 1733 and 1740 cm⁻¹, nearest the ester value', b0 >= 1733 && b1 <= 1740, `${ b0 } to ${ b1 }` );
	const [ p0, p1 ] = span( m => m.stop2.period_h );
	ok( 'the moon\'s period stays within 30.4 to 38.7 h', p0 >= 30.4 && p1 <= 38.7, `${ p0 } to ${ p1 }` );
	ok( 'the sample always reads 0.00°', ms.every( m => m.stop4.sample_deg === 0 ) );
	ok( 'the correct answer is always inside its accepted range', ms.every( m => m.departure.ship_one_way_yr >= m.departure.accept_ship_one_way_yr[ 0 ] && m.departure.ship_one_way_yr <= m.departure.accept_ship_one_way_yr[ 1 ] && m.stop2.period_h >= m.stop2.accept_period_h[ 0 ] && m.stop2.period_h <= m.stop2.accept_period_h[ 1 ] && m.stop3.flash_temperature_K >= m.stop3.accept_temperature_K[ 0 ] && m.stop3.flash_temperature_K <= m.stop3.accept_temperature_K[ 1 ] ) );

}

console.log( `\n${ pass } of ${ pass + fail } checks passed.` );
process.exit( fail ? 1 : 0 );
