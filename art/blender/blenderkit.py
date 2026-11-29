"""Fetch CC0 models from BlenderKit for dressing the ship (art/blender/dress_ship.py).

Each asset is checked to be CC0 before it is used: this repository is public and serves its files as they are, so a
"Royalty Free" asset cannot go in. Downloads are cached in art/assets_cache/ (not in git), so a rebuild fetches nothing
new. The API key is read from BLENDERKIT_API_KEY (your BlenderKit profile, API key); where a network proxy adds the
key itself, set it to anything.

    python art/blender/blenderkit.py <assetBaseId> ...     prints each asset's name, author, licence and link
"""

import json
import os
import ssl
import sys
import urllib.parse
import urllib.request

API = 'https://www.blenderkit.com/api/v1/'
HERE = os.path.dirname( os.path.abspath( __file__ ) )
CACHE = os.path.join( HERE, '..', 'assets_cache' )
SCENE = 'a3d1e7c2-0000-4000-8000-7269706c6574'   # any uuid: BlenderKit asks which scene a download is for


def _get( url, binary = False ):
	headers = { 'User-Agent': 'triplet-art/1.0' }
	key = os.environ.get( 'BLENDERKIT_API_KEY' )
	if key: headers[ 'Authorization' ] = f'Bearer { key }'
	ctx = ssl.create_default_context( cafile = os.environ.get( 'SSL_CERT_FILE' ) or None )
	with urllib.request.urlopen( urllib.request.Request( url, headers = headers ), context = ctx, timeout = 120 ) as r:
		data = r.read()
	return data if binary else json.loads( data )


def info( asset_base_id ):
	"""The asset's record: name, author, licence, its page, and its files. Raises unless it is CC0."""
	q = urllib.parse.urlencode( { 'query': f'asset_base_id:{ asset_base_id }' } )
	res = _get( f'{ API }search/?{ q }' ).get( 'results', [] )
	if not res: raise LookupError( f'no BlenderKit asset { asset_base_id }' )
	a = res[ 0 ]
	if a.get( 'license' ) != 'cc_zero':
		raise PermissionError( f'{ a[ "name" ] } is "{ a.get( "license" ) }", not CC0: it cannot go in this public repository' )
	return {
		'id': asset_base_id, 'name': a[ 'name' ], 'author': a[ 'author' ].get( 'fullName' ), 'license': 'CC0',
		'page': f'https://www.blenderkit.com/asset-gallery-detail/{ a[ "id" ] }/',
		'files': { f[ 'fileType' ]: f[ 'downloadUrl' ] for f in a.get( 'files', [] ) },
	}


def fetch( asset_base_id, kind = 'resolution_1K' ):
	"""The asset's .blend, downloaded once into art/assets_cache/<id>/. Falls back to the full-size file if there is no
	reduced one. Returns (path, info)."""
	meta = info( asset_base_id )
	folder = os.path.join( CACHE, asset_base_id ); os.makedirs( folder, exist_ok = True )
	path = os.path.join( folder, f'{ kind }.blend' )
	if not os.path.exists( path ):
		url = meta[ 'files' ].get( kind ) or meta[ 'files' ][ 'blend' ]
		signed = _get( f'{ url }?scene_uuid={ SCENE }' )[ 'filePath' ]
		data = _get( signed, binary = True )
		with open( path + '.part', 'wb' ) as f: f.write( data )
		os.replace( path + '.part', path )
	with open( os.path.join( folder, 'info.json' ), 'w' ) as f: json.dump( { k: v for k, v in meta.items() if k != 'files' }, f, indent = 1 )
	return path, meta


if __name__ == '__main__':
	for a in sys.argv[ 1: ]:
		m = info( a )
		print( f'{ m[ "name" ] } | { m[ "author" ] } | { m[ "license" ] } | { m[ "page" ] }' )
