// The link check of handoff section 13: every link in data/nasa_links.json still opens. It needs the open internet,
// so it is separate from the browser tests (a test machine behind a closed proxy cannot reach NASA's sites).
//
//   cd game && npm run test:links
//
// A link passes when it answers 200 to 399 after redirects. Some sites refuse HEAD, so a GET is tried after a failed
// HEAD. A link that cannot be reached at all (no network) is reported as unreachable, and the check fails.
//
// JPL's site (www.jpl.nasa.gov) answers 403 to every automated request, working page or not, so its links are listed
// at the end to open in a browser instead of failing the check. The last full check, on 2026-11-29: the other 13
// links answered 200, and the author opened the six JPL pages by hand; all worked.
//
// Behind an HTTPS proxy (a cloud session), run it as NODE_USE_ENV_PROXY=1 npm run test:links.

import { readData, checker } from './lib.mjs';

const { ok, finish } = checker();
const LINKS = readData( 'nasa_links.json' ).links;

async function probe( url ) {

	for ( const method of [ 'HEAD', 'GET' ] ) {

		try {

			const r = await fetch( url, { method, redirect: 'follow', signal: AbortSignal.timeout( 20000 ), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } } );
			if ( r.status >= 200 && r.status < 400 ) return { pass: true, status: r.status };
			if ( method === 'GET' ) return { pass: false, status: r.status };

		} catch ( e ) {

			if ( method === 'GET' ) return { pass: false, status: e.cause?.code || e.name };

		}

	}

}

const BY_HAND = new Set( [ 'www.jpl.nasa.gov' ] );   // sites that refuse automated checks
const results = await Promise.all( LINKS.map( async l => ( { l, r: await probe( l.url ) } ) ) );
const byHand = [];
for ( const { l, r } of results ) {

	if ( ! r.pass && r.status === 403 && BY_HAND.has( new URL( l.url ).hostname ) ) { byHand.push( l ); continue; }
	ok( `${ l.beat }: ${ l.title }`, r.pass, `${ r.status } ${ l.url }` );

}

if ( byHand.length ) console.log( `\nThese ${ byHand.length } refuse automated checks: open each in a browser.\n${ byHand.map( l => `  ${ l.beat }: ${ l.title }  ${ l.url }` ).join( '\n' ) }` );
process.exit( finish() ? 1 : 0 );
