// The link check of handoff section 13: every link in data/nasa_links.json still opens. It needs the open internet,
// so it is separate from the browser tests (a test machine behind a closed proxy cannot reach NASA's sites).
//
//   cd game && npm run test:links
//
// A link passes when it answers 200 to 399 after redirects. Some sites refuse HEAD, so a GET is tried after a failed
// HEAD. A link that cannot be reached at all (no network) is reported as unreachable, and the check fails.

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

const results = await Promise.all( LINKS.map( async l => ( { l, r: await probe( l.url ) } ) ) );
for ( const { l, r } of results ) ok( `${ l.beat }: ${ l.title }`, r.pass, `${ r.status } ${ l.url }` );
process.exit( finish() ? 1 : 0 );
