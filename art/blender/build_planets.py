"""Bake the worlds seen through the ship's windows to equirectangular textures (handoff section 5: planets are made in
Blender and baked to image textures). Each world is a procedural material on a UV sphere, baked with Cycles into
game/public/textures/planets/<name>.webp, which src/sky.js wraps round its sphere.

    blender --background --python art/blender/build_planets.py -- [--only earth] [--scale 0.5]

Run it in Blender 5.2. The worlds:

  earth      Natural Earth's land (public domain, from the world-atlas package, rasterized by tools in this file),
             oceans with lighter shallows, land coloured by latitude and dryness, ice caps, and clouds
  moon       Earth's Moon: grey, cratered, with dark maria
  rocky      the cold rocky planet of Stops 1 and 3: rust and khaki rock, ridges, craters, thin polar frost
  giant      the gas giant of Stop 2: tan and rust bands, turbulence, and one storm oval
  icymoon    the plume moon of Stop 2: white ice with blue-grey fractures and the south-pole tiger stripes
  asteroid   the Trojan asteroid of Stop 4: dark, dusty, cratered

The game draws the frost basins and the dry lake beds on top, where its aim targets are, so the textures carry none.
The layout of every texture: x is longitude, starting at -180 degrees on the left; y is latitude, north at the top.
"""

import bpy
import json
import math
import os
import struct
import sys
import zlib

HERE = os.path.dirname( os.path.abspath( __file__ ) ) if '__file__' in globals() else os.path.join( os.getcwd(), 'art', 'blender' )
REPO = os.path.abspath( os.path.join( HERE, '..', '..' ) )
OUT = os.path.join( REPO, 'game', 'public', 'textures', 'planets' )
LAND = os.path.join( REPO, 'art', 'sources', 'land-50m.json' )

SIZES = { 'earth': 2048, 'moon': 1024, 'rocky': 2048, 'giant': 2048, 'icymoon': 1024, 'asteroid': 1024 }


def args():

	argv = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
	a = { 'only': None, 'scale': 1.0, 'out': OUT }
	for i, x in enumerate( argv ):
		if x == '--only': a[ 'only' ] = argv[ i + 1 ].split( ',' )
		if x == '--scale': a[ 'scale' ] = float( argv[ i + 1 ] )
		if x == '--out': a[ 'out' ] = os.path.abspath( argv[ i + 1 ] )
	return a


# ---------------------------------------------------------------- Earth's land, from Natural Earth (TopoJSON)

def land_rings( path ):
	"""The land polygons of a world-atlas TopoJSON file, as rings of (longitude, latitude)."""
	topo = json.load( open( path ) )
	sx, sy = topo[ 'transform' ][ 'scale' ]; tx, ty = topo[ 'transform' ][ 'translate' ]
	arcs = []
	for arc in topo[ 'arcs' ]:
		x = y = 0; pts = []
		for dx, dy in arc:
			x += dx; y += dy
			pts.append( ( x * sx + tx, y * sy + ty ) )
		arcs.append( pts )

	def ring( idx ):
		out = []
		for i in idx:
			pts = arcs[ i ] if i >= 0 else list( reversed( arcs[ ~ i ] ) )
			out.extend( pts if not out else pts[ 1: ] )
		return out

	polys = []
	for g in topo[ 'objects' ][ 'land' ][ 'geometries' ]:
		parts = g[ 'arcs' ] if g[ 'type' ] == 'MultiPolygon' else [ g[ 'arcs' ] ]
		for poly in parts: polys.append( [ ring( r ) for r in poly ] )
	return polys


def rasterize_land( path, w, h ):
	"""A land mask (255 on land, 0 at sea), filled even-odd row by row. Each ring is unwrapped across the date line
	first, a ring round a pole (Antarctica) is closed through the pole, and spans that run off one side of the map
	continue on the other, so no row is filled wrongly."""
	polys = land_rings( path )
	events = [ [] for _ in range( h ) ]   # per pixel row: the x of every span end, from every ring
	for poly in polys:
		for r in poly:
			pts = [ list( r[ 0 ] ) ]
			for lon, lat in r[ 1: ]:
				while lon - pts[ - 1 ][ 0 ] > 180: lon -= 360
				while lon - pts[ - 1 ][ 0 ] < - 180: lon += 360
				pts.append( [ lon, lat ] )
			# closing the ring: if it went once round the globe, it surrounds a pole; go round by the pole
			lon0, lat0 = r[ 0 ]
			back = lon0
			while back - pts[ - 1 ][ 0 ] > 180: back -= 360
			while back - pts[ - 1 ][ 0 ] < - 180: back += 360
			if abs( back - pts[ 0 ][ 0 ] ) > 180:
				pole = - 90.0 if sum( q[ 1 ] for q in pts ) / len( pts ) < 0 else 90.0
				pts += [ [ back, lat0 ], [ back, pole ], [ pts[ 0 ][ 0 ], pole ] ]
			per_row = {}
			for ( lo0, la0 ), ( lo1, la1 ) in zip( pts, pts[ 1: ] + pts[ :1 ] ):
				x0, y0 = ( lo0 + 180 ) / 360 * w, ( 90 - la0 ) / 180 * h
				x1, y1 = ( lo1 + 180 ) / 360 * w, ( 90 - la1 ) / 180 * h
				if y0 == y1: continue
				if y0 > y1: x0, y0, x1, y1 = x1, y1, x0, y0
				k = ( x1 - x0 ) / ( y1 - y0 )
				for j in range( max( 0, math.ceil( y0 - 0.5 ) ), min( h, math.ceil( y1 - 0.5 ) ) ):
					per_row.setdefault( j, [] ).append( x0 + ( j + 0.5 - y0 ) * k )
			for j, xs in per_row.items():
				xs.sort()
				for a, b in zip( xs[ 0::2 ], xs[ 1::2 ] ):
					shift = math.floor( a / w ) * w
					a, b = a - shift, b - shift
					if b <= w: events[ j ] += [ a, b ]
					else: events[ j ] += [ a, w, 0.0, b - w ]
	rows = [ bytearray( w ) for _ in range( h ) ]
	for j, xs in enumerate( events ):
		xs.sort()
		for a, b in zip( xs[ 0::2 ], xs[ 1::2 ] ):
			i0, i1 = max( 0, int( a + 0.5 ) ), min( w, int( b + 0.5 ) )
			if i1 > i0: rows[ j ][ i0:i1 ] = b'\xff' * ( i1 - i0 )
	return rows


def blur_rows( rows, w, h, r ):
	"""A box blur, wrapping round in longitude: how near the coast each pixel is (for shallow seas)."""
	out = []
	for row in rows:
		pre = [ 0 ] * ( w + 1 )
		for i in range( w ): pre[ i + 1 ] = pre[ i ] + row[ i ]
		ext = lambda i: pre[ i % w ] + ( i // w ) * pre[ w ] if i >= 0 else pre[ w + i ] - pre[ w ]
		out.append( [ ( ext( i + r + 1 ) - ext( i - r ) ) / ( 2 * r + 1 ) for i in range( w ) ] )
	cols = []
	for i in range( w ):
		col = [ out[ j ][ i ] for j in range( h ) ]
		pre = [ 0 ] * ( h + 1 )
		for j in range( h ): pre[ j + 1 ] = pre[ j ] + col[ j ]
		cols.append( [ ( pre[ min( h, j + r + 1 ) ] - pre[ max( 0, j - r ) ] ) / ( min( h, j + r + 1 ) - max( 0, j - r ) ) for j in range( h ) ] )
	return [ [ cols[ i ][ j ] for i in range( w ) ] for j in range( h ) ]


def land_image( w, h ):
	"""A Blender image: red = land, green = nearness to land (for the shallows)."""
	rows = rasterize_land( LAND, w, h )
	# the nearness at a quarter of the size, then scaled up, which is plenty for soft shallows
	qw, qh = w // 4, h // 4
	small = [ bytearray( qw ) for _ in range( qh ) ]
	for j in range( qh ):
		for i in range( qw ): small[ j ][ i ] = rows[ j * 4 + 2 ][ i * 4 + 2 ]
	near = blur_rows( small, qw, qh, 4 )
	img = bpy.data.images.new( 'land', w, h, alpha = False )
	img.colorspace_settings.name = 'Non-Color'
	px = [ 0.0 ] * ( w * h * 4 )
	for j in range( h ):
		row, nrow = rows[ h - 1 - j ], near[ min( qh - 1, ( h - 1 - j ) // 4 ) ]   # Blender's images start at the bottom
		base = j * w * 4
		for i in range( w ):
			k = base + i * 4
			px[ k ] = row[ i ] / 255; px[ k + 1 ] = nrow[ i // 4 ] / 255; px[ k + 3 ] = 1.0
	img.pixels.foreach_set( px )
	return img


# ---------------------------------------------------------------- a small language for node trees

class Nodes:

	def __init__( self, mat ):
		self.t = mat.node_tree
		self.t.nodes.clear()
		self.x = 0

	def n( self, kind, **props ):
		node = self.t.nodes.new( kind )
		node.location = ( self.x, 0 ); self.x += 220
		for k, v in props.items():
			if hasattr( node, k ): setattr( node, k, v )
			else: node.inputs[ k ].default_value = v
		return node

	def link( self, out, node, inp ):
		self.t.links.new( out, node.inputs[ inp ] )

	def pos( self ):
		return self.n( 'ShaderNodeTexCoord' ).outputs[ 'Object' ]

	def uv( self ):
		return self.n( 'ShaderNodeTexCoord' ).outputs[ 'UV' ]

	def noise( self, vec, scale, detail = 6.0, rough = 0.55, kind = 'FBM', lac = 2.0, distortion = 0.0, out = 'Fac' ):
		nd = self.n( 'ShaderNodeTexNoise', noise_dimensions = '3D', noise_type = kind, Scale = scale, Detail = detail, Roughness = rough, Lacunarity = lac, Distortion = distortion )
		self.link( vec, nd, 'Vector' )
		return nd.outputs[ out ]

	def voronoi( self, vec, scale, feature = 'F1', out = 'Distance', rand = 1.0 ):
		nd = self.n( 'ShaderNodeTexVoronoi', voronoi_dimensions = '3D', feature = feature, Scale = scale, Randomness = rand )
		self.link( vec, nd, 'Vector' )
		return nd.outputs[ out ]

	def math( self, op, a, b = 0.0, clamp = False ):
		nd = self.n( 'ShaderNodeMath', operation = op, use_clamp = clamp )
		for i, v in enumerate( ( a, b ) ):
			if isinstance( v, ( int, float ) ): nd.inputs[ i ].default_value = v
			else: self.link( v, nd, i )
		return nd.outputs[ 0 ]

	def vmath( self, op, a, b = ( 0, 0, 0 ), out = 0 ):
		nd = self.n( 'ShaderNodeVectorMath', operation = op )
		for i, v in enumerate( ( a, b ) ):
			if isinstance( v, tuple ): nd.inputs[ i ].default_value = v
			else: self.link( v, nd, i )
		return nd.outputs[ out ]

	def ramp( self, fac, stops ):
		nd = self.n( 'ShaderNodeValToRGB' )
		el = nd.color_ramp.elements
		while len( el ) > len( stops ): el.remove( el[ - 1 ] )
		while len( el ) < len( stops ): el.new( 0.5 )
		for e, ( p, c ) in zip( el, stops ):
			e.position = p; e.color = ( *c, 1 )
		self.link( fac, nd, 'Fac' )
		return nd.outputs[ 'Color' ]

	def mix( self, a, b, fac ):
		nd = self.n( 'ShaderNodeMix', data_type = 'RGBA', blend_type = 'MIX' )
		for name, v in ( ( 'A', a ), ( 'B', b ), ( 'Factor', fac ) ):
			sock = next( s for s in nd.inputs if s.name == name and ( name == 'Factor' and s.type == 'VALUE' or name != 'Factor' and s.type == 'RGBA' ) )
			if isinstance( v, ( int, float ) ): sock.default_value = v
			elif isinstance( v, tuple ): sock.default_value = ( *v, 1 )
			else: self.t.links.new( v, sock )
		return next( s for s in nd.outputs if s.type == 'RGBA' )

	def sep( self, vec ):
		nd = self.n( 'ShaderNodeSeparateXYZ' ); self.link( vec, nd, 'Vector' )
		return nd.outputs[ 'X' ], nd.outputs[ 'Y' ], nd.outputs[ 'Z' ]

	def image( self, img, vec ):
		nd = self.n( 'ShaderNodeTexImage', interpolation = 'Linear' ); nd.image = img
		self.link( vec, nd, 'Vector' )
		sep = self.n( 'ShaderNodeSeparateColor' ); self.link( nd.outputs[ 'Color' ], sep, 'Color' )
		return sep.outputs[ 0 ], sep.outputs[ 1 ]

	def emit( self, color ):
		em = self.n( 'ShaderNodeEmission', Strength = 1.0 ); self.link( color, em, 'Color' )
		out = self.n( 'ShaderNodeOutputMaterial' ); self.link( em.outputs[ 0 ], out, 'Surface' )


def craters( N, p, scale, depth = 0.35, seed_offset = ( 0, 0, 0 ) ):
	"""A crater field: dark floors and bright rims, from Voronoi F1 distance. Returns a brightness change, about 0."""
	q = N.vmath( 'ADD', p, seed_offset )
	d = N.voronoi( q, scale, 'F1', 'Distance', 1.0 )
	size = N.math( 'MULTIPLY', N.noise( q, scale * 0.7, 2, 0.5 ), 0.45 )          # craters of different sizes
	floor = N.math( 'MULTIPLY', N.math( 'SUBTRACT', size, d, clamp = True ), 3.0 )  # the dark floor inside the rim
	rim = N.math( 'MULTIPLY', N.math( 'SUBTRACT', 0.05, N.math( 'ABSOLUTE', N.math( 'SUBTRACT', d, size ) ), clamp = True ), 14.0 )
	return N.math( 'SUBTRACT', N.math( 'MULTIPLY', rim, depth ), N.math( 'MULTIPLY', floor, depth ) )


# ---------------------------------------------------------------- the worlds

def earth( N, land ):
	p = N.pos()
	lnd, near = N.image( land, N.uv() )
	_, _, z = N.sep( p )
	alat = N.math( 'ABSOLUTE', z )                                        # sin of the latitude
	# oceans: deep blue, lighter over the shallows near the coasts
	ocean = N.mix( ( 0.006, 0.025, 0.085 ), ( 0.02, 0.11, 0.22 ), N.math( 'POWER', near, 1.6 ) )
	# land: green where it is wet, tan to sand where it is dry; dryness peaks in the subtropics, with noise
	sub = N.math( 'SUBTRACT', 1.0, N.math( 'MULTIPLY', N.math( 'ABSOLUTE', N.math( 'SUBTRACT', alat, 0.42 ) ), 4.0 ), clamp = True )
	dry = N.math( 'ADD', N.math( 'MULTIPLY', sub, 0.7 ), N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.noise( p, 3.0, 6, 0.6 ), 0.5 ), 1.4 ), clamp = True )
	land_c = N.ramp( dry, [ ( 0.0, ( 0.05, 0.12, 0.04 ) ), ( 0.35, ( 0.12, 0.17, 0.07 ) ), ( 0.6, ( 0.33, 0.28, 0.15 ) ), ( 1.0, ( 0.62, 0.48, 0.28 ) ) ] )
	land_c = N.mix( land_c, ( 0.18, 0.15, 0.12 ), N.math( 'MULTIPLY', N.noise( p, 14.0, 4, 0.6, 'RIDGED_MULTIFRACTAL' ), 0.25 ) )
	# tundra toward the north, then ice: all of Antarctica, and the high Arctic
	ragged = N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.noise( p, 6.0, 5, 0.6 ), 0.5 ), 0.06 )
	zr = N.math( 'ADD', z, ragged )
	tundra = N.math( 'MULTIPLY', N.math( 'SUBTRACT', zr, 0.83 ), 12.0, clamp = True )
	land_c = N.mix( land_c, ( 0.26, 0.25, 0.19 ), tundra )
	ice = N.math( 'MAXIMUM', N.math( 'MULTIPLY', N.math( 'SUBTRACT', zr, 0.945 ), 40.0, clamp = True ), N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.math( 'MULTIPLY', zr, - 1.0 ), 0.84 ), 40.0, clamp = True ) )
	land_c = N.mix( land_c, ( 0.84, 0.87, 0.9 ), ice )
	surface = N.mix( ocean, land_c, lnd )
	sea_ice = N.math( 'MAXIMUM', N.math( 'MULTIPLY', N.math( 'SUBTRACT', zr, 0.972 ), 40.0, clamp = True ), N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.math( 'MULTIPLY', zr, - 1.0 ), 0.93 ), 40.0, clamp = True ) )
	surface = N.mix( surface, ( 0.86, 0.9, 0.95 ), sea_ice )
	# clouds: swirled fBm, thicker in the storm belts, thinner over the subtropical highs
	c = N.noise( p, 2.4, 10, 0.62, 'FBM', distortion = 0.6 )
	belt = N.math( 'SUBTRACT', 1.0, N.math( 'MULTIPLY', sub, 0.35 ) )
	cl = N.math( 'MULTIPLY', N.math( 'MULTIPLY', N.math( 'SUBTRACT', c, 0.5 ), 3.2, clamp = True ), belt )
	return N.mix( surface, ( 0.93, 0.95, 0.97 ), N.math( 'MULTIPLY', cl, 0.85 ) )


def moon( N ):
	p = N.pos()
	base = N.ramp( N.noise( p, 2.2, 6, 0.55 ), [ ( 0.35, ( 0.2, 0.2, 0.21 ) ), ( 0.5, ( 0.42, 0.42, 0.41 ) ), ( 0.7, ( 0.55, 0.55, 0.53 ) ) ] )
	c = N.math( 'ADD', craters( N, p, 7.0, 0.8 ), N.math( 'MULTIPLY', craters( N, p, 22.0, 0.6, ( 3.1, 1.7, 0.4 ) ), 0.8 ) )
	lit = N.mix( base, ( 0.78, 0.78, 0.76 ), N.math( 'MAXIMUM', c, 0.0 ) )
	return N.mix( lit, ( 0.12, 0.12, 0.13 ), N.math( 'MAXIMUM', N.math( 'MULTIPLY', c, - 1.0 ), 0.0 ) )


def rocky( N ):
	p = N.pos()
	_, _, z = N.sep( p )
	regions = N.noise( p, 1.4, 8, 0.62, 'FBM', distortion = 0.5 )
	base = N.ramp( regions, [ ( 0.28, ( 0.18, 0.12, 0.09 ) ), ( 0.42, ( 0.36, 0.24, 0.16 ) ), ( 0.52, ( 0.5, 0.4, 0.3 ) ), ( 0.62, ( 0.58, 0.52, 0.44 ) ), ( 0.75, ( 0.3, 0.26, 0.23 ) ) ] )
	ridges = N.noise( p, 5.0, 8, 0.6, 'RIDGED_MULTIFRACTAL' )
	base = N.mix( base, ( 0.13, 0.1, 0.08 ), N.math( 'MULTIPLY', N.math( 'POWER', ridges, 2.0 ), 0.6 ) )
	c = N.math( 'ADD', craters( N, p, 6.0, 0.7 ), N.math( 'MULTIPLY', craters( N, p, 20.0, 0.5, ( 1.3, 4.2, 2.2 ) ), 0.8 ) )
	base = N.mix( base, ( 0.72, 0.66, 0.58 ), N.math( 'MAXIMUM', c, 0.0 ) )
	base = N.mix( base, ( 0.1, 0.08, 0.07 ), N.math( 'MAXIMUM', N.math( 'MULTIPLY', c, - 1.0 ), 0.0 ) )
	frost = N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.math( 'ABSOLUTE', z ), 0.9 ), 16.0, clamp = True )
	return N.mix( base, ( 0.82, 0.83, 0.85 ), N.math( 'MULTIPLY', frost, N.noise( p, 8.0, 4, 0.6 ) ) )


def giant( N ):
	p = N.pos()
	_, _, z = N.sep( p )
	# bands: latitude bent by turbulence, through a ramp of tans, creams and rusts
	turb = N.noise( p, 4.0, 8, 0.6, 'FBM' )
	lat = N.math( 'ADD', z, N.math( 'MULTIPLY', N.math( 'SUBTRACT', turb, 0.5 ), 0.09 ) )
	bands = N.math( 'ADD', N.math( 'MULTIPLY', N.math( 'SINE', N.math( 'MULTIPLY', lat, 17.0 ) ), 0.5 ), 0.5 )
	fine = N.math( 'ADD', N.math( 'MULTIPLY', N.math( 'SINE', N.math( 'MULTIPLY', lat, 61.0 ) ), 0.12 ), 0.0 )
	f = N.math( 'ADD', bands, fine, clamp = True )
	col = N.ramp( f, [ ( 0.0, ( 0.42, 0.27, 0.15 ) ), ( 0.3, ( 0.62, 0.45, 0.28 ) ), ( 0.55, ( 0.82, 0.7, 0.52 ) ), ( 0.8, ( 0.9, 0.82, 0.66 ) ), ( 1.0, ( 0.72, 0.55, 0.38 ) ) ] )
	# the storm oval, in the southern belt
	so = N.vmath( 'SUBTRACT', p, ( 0.66, 0.66, - 0.36 ) )
	so = N.vmath( 'MULTIPLY', so, ( 0.75, 0.75, 1.8 ) )
	d = N.n( 'ShaderNodeVectorMath', operation = 'LENGTH' )
	N.link( so, d, 0 )
	storm = N.math( 'MULTIPLY', N.math( 'SUBTRACT', 0.2, d.outputs[ 'Value' ] ), 9.0, clamp = True )
	swirl = N.math( 'ADD', N.math( 'MULTIPLY', N.noise( so, 18.0, 4, 0.5 ), 0.5 ), 0.5 )
	col = N.mix( col, ( 0.95, 0.85, 0.7 ), N.math( 'MULTIPLY', N.math( 'MULTIPLY', N.math( 'SUBTRACT', 0.26, d.outputs[ 'Value' ] ), 8.0, clamp = True ), 0.7 ) )
	col = N.mix( col, ( 0.66, 0.27, 0.14 ), N.math( 'MULTIPLY', storm, swirl ) )
	return N.mix( col, ( 0.95, 0.88, 0.75 ), N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.noise( p, 9.0, 6, 0.6 ), 0.62 ), 1.5, clamp = True ) )


def icymoon( N ):
	p = N.pos()
	_, _, z = N.sep( p )
	base = N.ramp( N.noise( p, 3.0, 6, 0.5 ), [ ( 0.3, ( 0.78, 0.82, 0.86 ) ), ( 0.6, ( 0.93, 0.95, 0.97 ) ) ] )
	warp = N.n( 'ShaderNodeTexNoise', noise_dimensions = '3D', Scale = 2.5, Detail = 4.0 )
	N.link( p, warp, 'Vector' )
	q = N.vmath( 'ADD', p, N.vmath( 'MULTIPLY', warp.outputs[ 'Color' ], ( 0.35, 0.35, 0.35 ) ) )
	edge = N.voronoi( q, 3.2, 'DISTANCE_TO_EDGE' )
	fade = N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.noise( p, 2.0, 2, 0.5 ), 0.42 ), 5.0, clamp = True )   # only some cracks show
	cracks = N.math( 'MULTIPLY', N.math( 'MULTIPLY', N.math( 'SUBTRACT', 0.018, edge, clamp = True ), 55.0 ), fade )
	base = N.mix( base, ( 0.45, 0.56, 0.68 ), N.math( 'MULTIPLY', cracks, 0.8 ) )
	# the tiger stripes: four bluish rifts across the south pole
	_, y, _ = N.sep( p )
	stripes = N.math( 'ADD', N.math( 'MULTIPLY', N.math( 'SINE', N.math( 'MULTIPLY', N.math( 'ADD', y, N.math( 'MULTIPLY', N.noise( p, 6.0, 3, 0.5 ), 0.05 ) ), 22.0 ) ), 0.5 ), 0.5 )
	pole = N.math( 'MULTIPLY', N.math( 'SUBTRACT', N.math( 'MULTIPLY', z, - 1.0 ), 0.72 ), 6.0, clamp = True )
	band = N.math( 'MULTIPLY', N.math( 'POWER', stripes, 18.0 ), pole )
	return N.mix( base, ( 0.32, 0.45, 0.58 ), band )


def asteroid( N ):
	p = N.pos()
	base = N.ramp( N.noise( p, 3.0, 8, 0.6 ), [ ( 0.3, ( 0.07, 0.065, 0.06 ) ), ( 0.55, ( 0.15, 0.14, 0.13 ) ), ( 0.75, ( 0.22, 0.2, 0.18 ) ) ] )
	c = N.math( 'ADD', craters( N, p, 6.0, 0.25 ), N.math( 'MULTIPLY', craters( N, p, 18.0, 0.18, ( 2.2, 0.3, 1.1 ) ), 0.6 ) )
	return N.mix( base, ( 0.3, 0.28, 0.25 ), N.math( 'MULTIPLY', c, 0.7, clamp = True ) )


WORLDS = { 'earth': earth, 'moon': moon, 'rocky': rocky, 'giant': giant, 'icymoon': icymoon, 'asteroid': asteroid }


# ---------------------------------------------------------------- baking

def bake_world( name, size, out_dir, land = None ):

	w, h = size, size // 2
	bpy.ops.mesh.primitive_uv_sphere_add( segments = 256, ring_count = 128, radius = 1.0 )
	ob = bpy.context.active_object
	ob.name = name
	mat = bpy.data.materials.new( name ); mat.use_nodes = True
	ob.data.materials.append( mat )
	N = Nodes( mat )
	color = WORLDS[ name ]( N, land ) if name == 'earth' else WORLDS[ name ]( N )
	N.emit( color )
	img = bpy.data.images.new( f'{ name }_tex', w, h, alpha = False )
	tgt = N.n( 'ShaderNodeTexImage' ); tgt.image = img
	mat.node_tree.nodes.active = tgt
	scene = bpy.context.scene
	scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 4
	bpy.ops.object.select_all( action = 'DESELECT' ); ob.select_set( True ); bpy.context.view_layer.objects.active = ob
	bpy.ops.object.bake( type = 'EMIT', margin = 8, use_clear = True )
	os.makedirs( out_dir, exist_ok = True )
	path = os.path.join( out_dir, f'{ name }.webp' )
	scene.render.image_settings.file_format = 'WEBP'; scene.render.image_settings.quality = 86
	scene.view_settings.view_transform = 'Standard'
	img.save_render( path, scene = scene )
	print( 'baked', path, os.path.getsize( path ), 'bytes' )
	bpy.data.objects.remove( ob )


def main():

	a = args()
	bpy.ops.wm.read_factory_settings( use_empty = True )
	names = a[ 'only' ] or list( WORLDS )
	land = None
	if 'earth' in names:
		w = int( SIZES[ 'earth' ] * a[ 'scale' ] )
		land = land_image( w, w // 2 )
	for name in names: bake_world( name, int( SIZES[ name ] * a[ 'scale' ] ), a[ 'out' ], land )


if __name__ == '__main__':
	main()
