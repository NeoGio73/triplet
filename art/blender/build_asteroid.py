"""Build the Trojan asteroid's surface for the walk at Stop 4, and export it for the game.

Run it in Blender 5.2 (Scripting tab: open this file, then Run Script), or from a shell:

    blender --background --python art/blender/build_asteroid.py                    # build, bake and export
    blender --background --python art/blender/build_asteroid.py -- --out art/asteroid.blend --render /tmp/walk
    blender --background --python art/blender/build_asteroid.py -- --draft         # quick, noisy bakes

What it makes, from the walk in art/layout.json ("surface", written by game/tools/dump-layout.mjs):

  the ground     a dark, cratered regolith. Wherever the student can stand (the lit path and the circle round the
                 tether's anchor) it follows the game's own ground, groundHeight() in game/src/surface.js, to the
                 millimetre, so the student's eye height stays right; away from the path it gains small craters,
                 rubble and rolling ground, out to a horizon 250 m away
  rocks          faceted boulders, half buried, kept off the path, and pebbles strewn along it
  the ship       the hull overhead, on its tether, with radiators and navigation lights, and the anchor pad where the
                 tether meets the ground
  regolith       one material for the ground and every rock: a tileable colour and normal texture of dark grains and
                 pale flecks (baked here and packed into the .glb), times a colour per vertex that carries the
                 large-scale tone and the baked ambient occlusion

It writes game/public/models/asteroid.glb. The game (src/art.js) puts it in place of the graybox ground, boulders,
hull and anchor; the path's lamps, the posts, the rings, the tether and the falling scoop stay the game's.

Units are metres. Blender is z up; the walk's frame is the game's (y up, the path running along -z), so a point
(x, y, z) there is (x, -z, y) here.
"""

import bpy
import bmesh
import json
import math
import os
import random
import sys
from mathutils import Vector, Matrix, noise

HERE = os.path.dirname( os.path.abspath( __file__ ) ) if '__file__' in globals() else os.path.join( os.getcwd(), 'art', 'blender' )
LAYOUT = os.path.join( HERE, '..', 'layout.json' )
GAME = os.path.join( HERE, '..', '..', 'game', 'public' )
TILE = 1.6        # metres covered by one repeat of the regolith texture


def args():

	argv = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
	a = { 'out': None, 'render': None, 'draft': False, 'glb': os.path.join( GAME, 'models', 'asteroid.glb' ), 'export': True }
	for i, x in enumerate( argv ):
		if x == '--out': a[ 'out' ] = argv[ i + 1 ]
		if x == '--render': a[ 'render' ] = argv[ i + 1 ]
		if x == '--glb': a[ 'glb' ] = os.path.abspath( argv[ i + 1 ] )
		if x == '--draft': a[ 'draft' ] = True
		if x == '--no-export': a[ 'export' ] = False
	return a


def G( x, y, z ):
	"""A point in the walk's frame (y up) in Blender's (z up)."""
	return Vector( ( x, - z, y ) )


def smoothstep( a, b, x ):
	t = min( 1.0, max( 0.0, ( x - a ) / ( b - a ) ) )
	return t * t * ( 3 - 2 * t )


# ---------------------------------------------------------------- the game's ground, and where the student can stand

class Walk:

	def __init__( self, S ):

		self.S = S
		self.path = [ ( p[ 'x' ], p[ 'z' ] ) for p in S[ 'path' ] ]
		self.hw, self.hr = S[ 'path_half_width' ], S[ 'hatch_radius' ]
		worst = max( abs( self.game_height( x, z ) - h ) for ( x, z, h ) in S[ 'samples' ] )
		if worst > 1e-5: raise RuntimeError( f'this copy of groundHeight() is off by { worst } m: update it from game/src/surface.js' )

	def game_height( self, x, z ):
		"""groundHeight() in game/src/surface.js, line for line."""
		h = 0.35 * math.sin( x * 0.11 + 1.3 ) * math.cos( z * 0.09 ) + 0.18 * math.sin( x * 0.31 - z * 0.23 ) + 0.08 * math.sin( x * 0.9 + z * 0.7 )
		for ( cx, cz, r, d ) in self.S[ 'craters' ]:
			q = math.hypot( x - cx, z - cz ) / r
			if q < 1: h -= d * ( 1 - q * q )
			elif q < 1.5: h += d * 0.25 * math.sin( ( q - 1 ) / 0.5 * math.pi )
		return h

	def outside( self, x, z ):
		"""How far (x, z) is from anywhere the student can stand: 0 or less on the path or round the anchor."""
		best = math.hypot( x - self.path[ 0 ][ 0 ], z - self.path[ 0 ][ 1 ] ) - self.hr
		for ( a, b ) in zip( self.path, self.path[ 1: ] ):
			dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]
			t = max( 0.0, min( 1.0, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) )
			best = min( best, math.hypot( x - a[ 0 ] - t * dx, z - a[ 1 ] - t * dz ) - self.hw )
		return best

	def from_path( self, x, z ):
		"""Distance from the path's centre line (and the anchor)."""
		return self.outside( x, z ) + self.hw


# ---------------------------------------------------------------- relief added away from the path

class Relief:

	def __init__( self, walk, seed = 11 ):

		self.walk = walk
		rnd = random.Random( seed )
		self.craters = []
		while len( self.craters ) < 110:
			r = 0.5 + 7.5 * rnd.random() ** 2.6               # many small craters, a few large ones
			x, z = rnd.uniform( - 120, 120 ), rnd.uniform( - 170, 70 )
			if walk.outside( x, z ) < r * 0.6: continue       # none reaching into the path
			self.craters.append( ( x, z, r, r * rnd.uniform( 0.16, 0.26 ) ) )

	def extra( self, x, z ):
		"""Height added to the game's ground at (x, z): nothing where the student stands, more the further away."""
		out = self.walk.outside( x, z )
		m = smoothstep( 0.35, 3.5, out )
		if m <= 0: return 0.0
		h = 0.0
		for ( cx, cz, r, d ) in self.craters:
			dx, dz = x - cx, z - cz
			if abs( dx ) > 1.7 * r or abs( dz ) > 1.7 * r: continue
			q = math.hypot( dx, dz ) / r
			if q < 1: h -= d * ( 1 - q * q ) ** 1.5 - d * 0.15
			elif q < 1.7: h += d * 0.3 * ( 1 - ( q - 1 ) / 0.7 ) ** 2
		p = Vector( ( x / 7.0, z / 7.0, 0.37 ) )
		h += 0.20 * noise.fractal( p, 0.55, 2.1, 4, noise_basis = 'PERLIN_ORIGINAL' )
		h += 0.05 * noise.noise( Vector( ( x / 1.3, z / 1.3, 2.1 ) ) )
		# far off, the ground rolls and rises into ridges, so the horizon is not a flat line
		far = smoothstep( 25, 110, out )
		if far > 0:
			h += far * ( 3.2 * noise.fractal( Vector( ( x / 55, z / 55, 7.3 ) ), 0.6, 2.0, 3 ) + 2.5 * abs( noise.noise( Vector( ( x / 90, z / 90, 3.1 ) ) ) ) )
		# and the asteroid curves away: 50 km across, so the ground drops 0.6 m at 250 m
		h -= ( x * x + ( z + 20 ) ** 2 ) / ( 2 * 50000 ) * m
		return h * m

	def height( self, x, z ):
		return self.walk.game_height( x, z ) + self.extra( x, z )


# ---------------------------------------------------------------- materials

def principled( name, color, rough, metal = 0.0, emit = 0.0 ):

	m = bpy.data.materials.new( name )
	m.use_nodes = True
	b = m.node_tree.nodes[ 'Principled BSDF' ]
	b.inputs[ 'Base Color' ].default_value = ( *color, 1 )
	b.inputs[ 'Roughness' ].default_value = rough
	b.inputs[ 'Metallic' ].default_value = metal
	if emit:
		b.inputs[ 'Emission Color' ].default_value = ( *color, 1 )
		b.inputs[ 'Emission Strength' ].default_value = emit
	return m


HULL = {
	'hull_white': ( ( 0.62, 0.64, 0.66 ), 0.45, 0.1 ),
	'hull_panel': ( ( 0.42, 0.44, 0.46 ), 0.5, 0.2 ),
	'hull_dark': ( ( 0.05, 0.055, 0.06 ), 0.5, 0.4 ),
	'hull_metal': ( ( 0.55, 0.57, 0.6 ), 0.3, 0.8 ),
	'gold_foil': ( ( 0.75, 0.52, 0.16 ), 0.28, 1.0 ),
	'radiator': ( ( 0.58, 0.60, 0.62 ), 0.55, 0.1 ),   # white, as the ISS's are
	'hazard_yellow': ( ( 0.80, 0.58, 0.05 ), 0.5, 0.0 ),
	'hazard_black': ( ( 0.03, 0.03, 0.03 ), 0.6, 0.0 ),
	'light_red': ( ( 1.0, 0.1, 0.08 ), 0.4, 0.0, 6.0 ),
	'light_green': ( ( 0.1, 1.0, 0.3 ), 0.4, 0.0, 6.0 ),
	'light_white': ( ( 1.0, 0.97, 0.9 ), 0.4, 0.0, 8.0 ),
	'light_flood': ( ( 1.0, 0.9, 0.75 ), 0.4, 0.0, 4.0 ),
	'window_glow': ( ( 0.75, 0.85, 1.0 ), 0.3, 0.0, 1.6 ),
}


def hull_materials():
	return { k: principled( k, *v ) for k, v in HULL.items() }


def torus_coords( nt, scale ):
	"""Texture coordinates that wrap: the plane's UV square mapped onto a torus in 4D, so a 3D+W noise of it tiles."""
	N = nt.nodes
	tc = N.new( 'ShaderNodeTexCoord' )
	sep = N.new( 'ShaderNodeSeparateXYZ' ); nt.links.new( tc.outputs[ 'UV' ], sep.inputs[ 0 ] )
	def trig( src, op ):
		mul = N.new( 'ShaderNodeMath' ); mul.operation = 'MULTIPLY'; mul.inputs[ 1 ].default_value = 2 * math.pi
		nt.links.new( src, mul.inputs[ 0 ] )
		f = N.new( 'ShaderNodeMath' ); f.operation = op; nt.links.new( mul.outputs[ 0 ], f.inputs[ 0 ] )
		s = N.new( 'ShaderNodeMath' ); s.operation = 'MULTIPLY'; s.inputs[ 1 ].default_value = scale
		nt.links.new( f.outputs[ 0 ], s.inputs[ 0 ] )
		return s.outputs[ 0 ]
	cu, su = trig( sep.outputs[ 'X' ], 'COSINE' ), trig( sep.outputs[ 'X' ], 'SINE' )
	cv, sv = trig( sep.outputs[ 'Y' ], 'COSINE' ), trig( sep.outputs[ 'Y' ], 'SINE' )
	comb = N.new( 'ShaderNodeCombineXYZ' )
	for i, o in enumerate( ( cu, su, cv ) ): nt.links.new( o, comb.inputs[ i ] )
	return comb.outputs[ 0 ], sv


def regolith_bake_material():
	"""The regolith up close, as a procedural material on a 1 m plane, from which the tileable textures are baked:
	dark carbon-rich grains, pebbles of every size, and pale flecks, as in a carbonaceous chondrite."""
	m = bpy.data.materials.new( 'regolith_bake' )
	m.use_nodes = True
	nt = m.node_tree; N = nt.nodes; L = nt.links
	bsdf = N[ 'Principled BSDF' ]
	def noise4( vec, w, scale, detail = 4.0, rough = 0.55 ):
		n = N.new( 'ShaderNodeTexNoise' ); n.noise_dimensions = '4D'
		n.inputs[ 'Scale' ].default_value = scale; n.inputs[ 'Detail' ].default_value = detail; n.inputs[ 'Roughness' ].default_value = rough
		L.new( vec, n.inputs[ 'Vector' ] ); L.new( w, n.inputs[ 'W' ] )
		return n.outputs[ 'Fac' ]
	def vor4( vec, w, scale, rnd = 1.0, feature = 'F1' ):
		v = N.new( 'ShaderNodeTexVoronoi' ); v.voronoi_dimensions = '4D'; v.feature = feature
		v.inputs[ 'Scale' ].default_value = scale; v.inputs[ 'Randomness' ].default_value = rnd
		L.new( vec, v.inputs[ 'Vector' ] ); L.new( w, v.inputs[ 'W' ] )
		return v
	def math( op, a, b = None, c = None ):
		n = N.new( 'ShaderNodeMath' ); n.operation = op
		for i, x in enumerate( ( a, b, c ) ):
			if x is None: continue
			if isinstance( x, ( int, float ) ): n.inputs[ i ].default_value = x
			else: L.new( x, n.inputs[ i ] )
		return n.outputs[ 0 ]
	def ramp( fac, stops ):
		r = N.new( 'ShaderNodeValToRGB' ); L.new( fac, r.inputs[ 'Fac' ] )
		els = r.color_ramp.elements
		while len( els ) > 2: els.remove( els[ - 1 ] )
		for i, ( pos, col ) in enumerate( stops ):
			e = els[ i ] if i < 2 else els.new( pos )
			e.position = pos; e.color = ( *col, 1 )
		return r.outputs[ 'Color' ]

	vec, w = torus_coords( nt, 1.0 )
	# pebbles at three sizes: the distance to the nearest cell centre, turned into rounded bumps
	big = vor4( vec, w, 2.6 ); mid = vor4( vec, w, 6.5 ); small = vor4( vec, w, 16.0 )
	bump_of = lambda v, k: math( 'POWER', math( 'MAXIMUM', math( 'SUBTRACT', 1.0, math( 'MULTIPLY', v.outputs[ 'Distance' ], k ) ), 0.0 ), 0.7 )
	pebbles = math( 'ADD', math( 'ADD', math( 'MULTIPLY', bump_of( big, 1.6 ), 0.9 ), math( 'MULTIPLY', bump_of( mid, 1.5 ), 0.55 ) ), math( 'MULTIPLY', bump_of( small, 1.4 ), 0.3 ) )
	grain = noise4( vec, w, 40.0, 6.0, 0.6 )
	height = math( 'ADD', pebbles, math( 'MULTIPLY', grain, 0.35 ) )
	bump = N.new( 'ShaderNodeBump' ); bump.inputs[ 'Strength' ].default_value = 1.0; bump.inputs[ 'Distance' ].default_value = 0.006
	L.new( height, bump.inputs[ 'Height' ] ); L.new( bump.outputs[ 'Normal' ], bsdf.inputs[ 'Normal' ] )
	# colour: near-black grains, browner and greyer patches, each pebble a slightly different tone, pale flecks
	tone = noise4( vec, w, 3.0, 3.0, 0.5 )
	base = ramp( tone, [ ( 0.25, ( 0.052, 0.046, 0.040 ) ), ( 0.75, ( 0.098, 0.088, 0.078 ) ) ] )
	pebble_tone = ramp( big.outputs[ 'Color' ], [ ( 0.0, ( 0.80, 0.80, 0.82 ) ), ( 1.0, ( 1.25, 1.20, 1.12 ) ) ] )
	mix1 = N.new( 'ShaderNodeMix' ); mix1.data_type = 'RGBA'; mix1.blend_type = 'MULTIPLY'; mix1.inputs[ 'Factor' ].default_value = 0.7
	L.new( base, mix1.inputs[ 6 ] ); L.new( pebble_tone, mix1.inputs[ 7 ] )
	fleck_v = vor4( vec, w, 34.0 )
	fleck = math( 'LESS_THAN', fleck_v.outputs[ 'Distance' ], 0.07 )
	fleck = math( 'MULTIPLY', fleck, math( 'GREATER_THAN', noise4( vec, w, 9.0, 2.0 ), 0.55 ) )
	mix2 = N.new( 'ShaderNodeMix' ); mix2.data_type = 'RGBA'; mix2.blend_type = 'MIX'
	L.new( fleck, mix2.inputs[ 'Factor' ] ); L.new( mix1.outputs[ 2 ], mix2.inputs[ 6 ] ); mix2.inputs[ 7 ].default_value = ( 0.36, 0.33, 0.28, 1 )
	# the hollows between pebbles a little darker
	cav = ramp( height, [ ( 0.05, ( 0.62, 0.62, 0.62 ) ), ( 0.6, ( 1.0, 1.0, 1.0 ) ) ] )
	mix3 = N.new( 'ShaderNodeMix' ); mix3.data_type = 'RGBA'; mix3.blend_type = 'MULTIPLY'; mix3.inputs[ 'Factor' ].default_value = 1.0
	L.new( mix2.outputs[ 2 ], mix3.inputs[ 6 ] ); L.new( cav, mix3.inputs[ 7 ] )
	L.new( mix3.outputs[ 2 ], bsdf.inputs[ 'Base Color' ] )
	bsdf.inputs[ 'Roughness' ].default_value = 0.95
	return m


def bake_regolith( out_dir, size, samples ):
	"""Bake the tileable regolith colour and normal maps from the procedural material, on a 1 m plane."""
	bpy.ops.mesh.primitive_plane_add( size = 1.0, location = ( 0, 0, - 50 ) )
	plane = bpy.context.active_object; plane.name = 'BAKE_regolith'
	mat = regolith_bake_material(); plane.data.materials.append( mat )
	sc = bpy.context.scene
	sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
	results = {}
	for kind, pass_type in ( ( 'color', 'DIFFUSE' ), ( 'normal', 'NORMAL' ) ):
		img = bpy.data.images.new( f'regolith_{ kind }', size, size, alpha = False, float_buffer = False )
		img.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'
		node = mat.node_tree.nodes.new( 'ShaderNodeTexImage' ); node.image = img
		mat.node_tree.nodes.active = node
		for o in list( bpy.context.view_layer.objects ):
			if o is not None: o.select_set( False )
		plane.select_set( True ); bpy.context.view_layer.objects.active = plane
		if pass_type == 'DIFFUSE':
			bpy.ops.object.bake( type = 'DIFFUSE', pass_filter = { 'COLOR' }, margin = 0, use_clear = True )
		else:
			bpy.ops.object.bake( type = 'NORMAL', normal_space = 'TANGENT', margin = 0, use_clear = True )
		mat.node_tree.nodes.remove( node )
		path = os.path.join( out_dir, f'regolith_{ kind }.webp' )
		img.filepath_raw = path; img.file_format = 'WEBP'
		img.save()   # as stored: no view transform on the colour, none at all on the normals
		results[ kind ] = img
		print( f'[asteroid] baked { path }' )
	bpy.data.objects.remove( plane )
	return results


def regolith_material( maps ):
	"""What the ground and the rocks wear: the tileable maps, times the colour per vertex (tone and baked AO)."""
	m = bpy.data.materials.new( 'regolith' )
	m.use_nodes = True
	nt = m.node_tree; N = nt.nodes; L = nt.links
	b = N[ 'Principled BSDF' ]
	tex = N.new( 'ShaderNodeTexImage' ); tex.image = maps[ 'color' ]
	ca = N.new( 'ShaderNodeVertexColor' ); ca.layer_name = 'tone'
	mul = N.new( 'ShaderNodeMix' ); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[ 'Factor' ].default_value = 1.0
	L.new( tex.outputs[ 'Color' ], mul.inputs[ 6 ] ); L.new( ca.outputs[ 'Color' ], mul.inputs[ 7 ] )
	L.new( mul.outputs[ 2 ], b.inputs[ 'Base Color' ] )
	nm = N.new( 'ShaderNodeNormalMap' ); ntex = N.new( 'ShaderNodeTexImage' ); ntex.image = maps[ 'normal' ]
	ntex.image.colorspace_settings.name = 'Non-Color'
	L.new( ntex.outputs[ 'Color' ], nm.inputs[ 'Color' ] ); L.new( nm.outputs[ 'Normal' ], b.inputs[ 'Normal' ] )
	b.inputs[ 'Roughness' ].default_value = 0.95
	return m


# ---------------------------------------------------------------- the ground

def axis( lo_far, lo_mid, lo_in, hi_in, hi_mid, hi_far, fine, mid, coarse ):
	"""Grid lines along one axis: fine in the middle, coarser, then coarse out to the horizon."""
	def run( a, b, step ):
		n = max( 1, round( ( b - a ) / step ) )
		return [ a + ( b - a ) * i / n for i in range( n ) ]
	return run( lo_far, lo_mid, coarse ) + run( lo_mid, lo_in, mid ) + run( lo_in, hi_in, fine ) + run( hi_in, hi_mid, mid ) + run( hi_mid, hi_far, coarse ) + [ hi_far ]


def build_ground( relief, mat, draft ):

	f = 1.2 if draft else 0.75
	xs = axis( - 250, - 60, - 36, 36, 60, 250, f, 2.0, 10.0 )
	zs = axis( - 280, - 86, - 62, 14, 38, 230, f, 2.0, 10.0 )
	bm = bmesh.new()
	uvl = bm.loops.layers.uv.new( 'UVMap' )
	grid = [ [ bm.verts.new( G( x, relief.height( x, z ), z ) ) for x in xs ] for z in zs ]
	for j in range( len( zs ) - 1 ):
		for i in range( len( xs ) - 1 ):
			face = bm.faces.new( ( grid[ j ][ i ], grid[ j ][ i + 1 ], grid[ j + 1 ][ i + 1 ], grid[ j + 1 ][ i ] ) )
			for loop in face.loops:
				co = loop.vert.co
				loop[ uvl ].uv = ( co.x / TILE, co.y / TILE )
	bmesh.ops.recalc_face_normals( bm, faces = bm.faces )
	# split the quads along the diagonal that follows the ground best
	bmesh.ops.triangulate( bm, faces = bm.faces, quad_method = 'BEAUTY' )
	me = bpy.data.meshes.new( 'asteroid_ground' )
	bm.to_mesh( me ); bm.free()
	for p in me.polygons: p.use_smooth = True
	me.materials.append( mat )
	ob = bpy.data.objects.new( 'asteroid_ground', me )
	print( f'[asteroid] ground: { len( me.vertices ) } vertices, { len( me.polygons ) } triangles' )
	return ob


# ---------------------------------------------------------------- rocks

def rock_mesh( name, rnd, radius, subdiv, squash, cuts ):
	"""A faceted rock: a lumpy sphere, chipped by flat cuts, with a flat underside where it sits in the ground."""
	bm = bmesh.new()
	bmesh.ops.create_icosphere( bm, subdivisions = subdiv, radius = 1.0 )
	off = Vector( ( rnd.uniform( - 50, 50 ), rnd.uniform( - 50, 50 ), rnd.uniform( - 50, 50 ) ) )
	planes = []
	for _ in range( cuts ):
		n = Vector( ( rnd.gauss( 0, 1 ), rnd.gauss( 0, 1 ), rnd.gauss( 0, 1 ) * 0.7 ) ).normalized()
		planes.append( ( n, rnd.uniform( 0.62, 0.9 ) ) )
	for v in bm.verts:
		n = v.co.normalized()
		d = 1.0 + 0.28 * noise.fractal( n * 1.2 + off, 0.6, 2.0, 3 ) + 0.06 * noise.noise( n * 4.0 + off )
		p = n * d
		for ( pn, c ) in planes:
			k = p.dot( pn )
			if k > c: p -= pn * ( k - c )
		p.x *= squash[ 0 ]; p.y *= squash[ 1 ]; p.z *= squash[ 2 ]
		p.z = max( p.z, - 0.35 * squash[ 2 ] )
		v.co = p * radius
	bmesh.ops.recalc_face_normals( bm, faces = bm.faces )
	me = bpy.data.meshes.new( name ); bm.to_mesh( me ); bm.free()
	ob = bpy.data.objects.new( name, me )
	return ob


def scatter_rocks( relief, mat, rnd, draft ):
	"""Boulders off the path and pebbles along it, each a copy of one of a few rock shapes, joined into one mesh each
	(so the game draws all the boulders, and all the pebbles, in one go). Texture coordinates are in metres."""
	col = bpy.context.scene.collection
	def place( items, faceted ):
		# smooth shading, with the edges sharper than 38 degrees kept sharp: the chipped faces stay crisp, and the
		# vertices are shared everywhere else (flat shading would triple them, and the file with them)
		bm = bmesh.new()
		for ( proto, M ) in items:
			tmp = bmesh.new(); tmp.from_mesh( proto.data ); bmesh.ops.transform( tmp, matrix = M, verts = tmp.verts )
			me = bpy.data.meshes.new( 'tmp' ); tmp.to_mesh( me ); tmp.free()
			bm.from_mesh( me ); bpy.data.meshes.remove( me )
		bm.normal_update()
		uvl = bm.loops.layers.uv.new( 'UVMap' )
		for f in bm.faces:
			f.smooth = True
			if faceted:   # boulders: the texture projected along each face's main axis
				n = f.normal
				ax = max( range( 3 ), key = lambda i: abs( n[ i ] ) )
				u, v = [ i for i in range( 3 ) if i != ax ]
			else: u, v = 0, 1   # pebbles: from above, so their vertices stay shared
			for loop in f.loops: loop[ uvl ].uv = ( loop.vert.co[ u ] / TILE, loop.vert.co[ v ] / TILE )
		for e in bm.edges:
			if faceted and len( e.link_faces ) == 2 and e.calc_face_angle( 0 ) > math.radians( 38 ): e.smooth = False
		return bm
	protos = [ rock_mesh( f'rock_proto_{ i }', rnd, 1.0, 4 if not draft else 3, ( rnd.uniform( 0.8, 1.2 ), rnd.uniform( 0.8, 1.2 ), rnd.uniform( 0.55, 0.85 ) ), rnd.randint( 4, 8 ) ) for i in range( 7 ) ]
	pebs = [ rock_mesh( f'pebble_proto_{ i }', rnd, 1.0, 2, ( 1, rnd.uniform( 0.7, 1.0 ), rnd.uniform( 0.5, 0.8 ) ), 3 ) for i in range( 5 ) ]
	for p in protos + pebs:
		mod = p.modifiers.new( 'd', 'DECIMATE' ); mod.ratio = 0.16 if p in protos else 0.55
		col.objects.link( p )
		bpy.context.view_layer.objects.active = p
		bpy.ops.object.modifier_apply( modifier = 'd' )
		col.objects.unlink( p )
	boulders, pebbles = [], []
	tries = 0
	while len( boulders ) < 96 and tries < 20000:
		tries += 1
		if len( boulders ) % 3:   # two in three within 16 m of the path, where they give the walk its scale
			x, z = rnd.uniform( - 22, 22 ), rnd.uniform( - 60, 12 )
			if relief.walk.outside( x, z ) > 16: continue
		else: x, z = rnd.uniform( - 80, 80 ), rnd.uniform( - 130, 45 )
		r = 0.2 + 2.2 * rnd.random() ** 2.4
		if relief.walk.outside( x, z ) < r + 0.5: continue
		if any( math.hypot( x - bx, z - bz ) < r + br + 0.4 for ( bx, bz, br ) in [ ( b[ 2 ], b[ 3 ], b[ 4 ] ) for b in boulders ] ): continue
		y = relief.height( x, z ) - r * rnd.uniform( 0.05, 0.3 )
		M = Matrix.Translation( G( x, y, z ) ) @ Matrix.Rotation( rnd.uniform( 0, 6.28 ), 4, 'Z' ) @ Matrix.Rotation( rnd.uniform( - 0.25, 0.25 ), 4, 'X' ) @ Matrix.Scale( r, 4 )
		boulders.append( ( rnd.choice( protos ), M, x, z, r ) )
	while len( pebbles ) < ( 180 if draft else 300 ):
		x, z = rnd.uniform( - 22, 22 ), rnd.uniform( - 62, 14 )
		out = relief.walk.outside( x, z )
		if out > 14 or rnd.random() < 0.35 and out < 0: continue
		r = 0.03 + 0.16 * rnd.random() ** 2.5 * ( 0.5 if out < 0 else 1.0 )
		y = relief.height( x, z ) - r * 0.3
		M = Matrix.Translation( G( x, y, z ) ) @ Matrix.Rotation( rnd.uniform( 0, 6.28 ), 4, 'Z' ) @ Matrix.Scale( r, 4 )
		pebbles.append( ( rnd.choice( pebs ), M ) )
	out = []
	for name, items, faceted in ( ( 'asteroid_boulders', [ ( b[ 0 ], b[ 1 ] ) for b in boulders ], True ), ( 'asteroid_pebbles', pebbles, False ) ):
		bm = place( items, faceted )
		me = bpy.data.meshes.new( name ); bm.to_mesh( me ); bm.free()
		me.materials.append( mat )
		out.append( bpy.data.objects.new( name, me ) )
		print( f'[asteroid] { name }: { len( items ) } rocks, { len( me.polygons ) } faces' )
	for p in protos + pebs: bpy.data.meshes.remove( p.data )
	return out, [ ( b[ 2 ], b[ 3 ], b[ 4 ] ) for b in boulders ]


# ---------------------------------------------------------------- the ship overhead, and the anchor

class Parts:
	"""One bmesh with a material index per face, in the walk's frame (y up)."""

	def __init__( self, names ):
		self.bm = bmesh.new(); self.names = names

	def _mat( self, faces, mat ):
		i = self.names.index( mat )
		for f in faces: f.material_index = i

	def cyl( self, c, axis_, r0, r1, length, mat, segs = 24, caps = True ):
		"""A cylinder (or cone, r0 to r1) from the game point c, along the unit vector axis_, `length` long."""
		a = Vector( axis_ ).normalized(); t = a.orthogonal().normalized(); b = a.cross( t )
		c = Vector( c )
		ring = lambda cc, r: [ self.bm.verts.new( G( *( cc + ( t * math.cos( 2 * math.pi * i / segs ) + b * math.sin( 2 * math.pi * i / segs ) ) * r ) ) ) for i in range( segs ) ]
		r_a, r_b = ring( c, r0 ), ring( c + a * length, r1 )
		faces = [ self.bm.faces.new( ( r_a[ i ], r_a[ ( i + 1 ) % segs ], r_b[ ( i + 1 ) % segs ], r_b[ i ] ) ) for i in range( segs ) ]
		if caps:
			if r0 > 0: faces.append( self.bm.faces.new( list( reversed( r_a ) ) ) )
			if r1 > 0: faces.append( self.bm.faces.new( r_b ) )
		self._mat( faces, mat )
		return faces

	def box( self, c, size, mat, rot = None ):
		hx, hy, hz = ( s / 2 for s in size )
		R = rot or Matrix.Identity( 3 )
		pts = [ Vector( c ) + R @ Vector( ( sx * hx, sy * hy, sz * hz ) ) for sz in ( - 1, 1 ) for sy in ( - 1, 1 ) for sx in ( - 1, 1 ) ]
		v = [ self.bm.verts.new( G( *p ) ) for p in pts ]
		quads = ( ( 0, 2, 3, 1 ), ( 4, 5, 7, 6 ), ( 0, 1, 5, 4 ), ( 2, 6, 7, 3 ), ( 0, 4, 6, 2 ), ( 1, 3, 7, 5 ) )
		faces = [ self.bm.faces.new( [ v[ i ] for i in q ] ) for q in quads ]
		self._mat( faces, mat )
		return faces

	def finish( self, name, mats ):
		bmesh.ops.recalc_face_normals( self.bm, faces = self.bm.faces )
		me = bpy.data.meshes.new( name ); self.bm.to_mesh( me ); self.bm.free()
		for n in self.names: me.materials.append( mats[ n ] )
		for p in me.polygons: p.use_smooth = False
		return bpy.data.objects.new( name, me )


def build_ship( mats, anchor_y ):
	"""The ship holding station overhead, bow along -z, as the game's graybox capsule (centre (0, 34, 6), 4 m round)."""
	P = Parts( list( HULL ) )
	cx, cy, cz = 0.0, 34.0, 6.0
	Z = ( 0, 0, 1 )
	# the pressure hull: a bow cone with the bridge window, then panelled rings, then the drive section
	P.cyl( ( cx, cy, cz - 13 ), Z, 0.0, 2.6, 3.0, 'hull_white', 32 )
	P.cyl( ( cx, cy, cz - 10 ), Z, 2.6, 3.7, 2.0, 'hull_white', 32 )
	for k in range( 6 ):
		z0 = cz - 8 + k * 3.0
		P.cyl( ( cx, cy, z0 ), Z, 3.7, 3.7, 2.86, 'hull_white' if k % 2 == 0 else 'hull_panel', 32, caps = False )
		P.cyl( ( cx, cy, z0 + 2.86 ), Z, 3.78, 3.78, 0.14, 'hull_metal', 32 )
	P.cyl( ( cx, cy, cz + 10 ), Z, 3.7, 2.4, 2.0, 'gold_foil', 32 )
	P.cyl( ( cx, cy, cz + 12 ), Z, 2.4, 2.4, 2.5, 'hull_dark', 24 )
	P.cyl( ( cx, cy, cz + 14.5 ), Z, 1.2, 2.6, 2.6, 'hull_metal', 32 )          # the drive's bell
	P.cyl( ( cx, cy, cz + 17.0 ), Z, 2.2, 2.2, 0.06, 'light_flood', 32 )
	# the bridge window band at the bow, and the lab's observation window to port (-x)
	P.cyl( ( cx, cy, cz - 9.6 ), Z, 2.86, 3.08, 0.4, 'window_glow', 32, caps = False )
	P.box( ( cx - 3.72, cy, cz - 2 ), ( 0.08, 1.2, 3.4 ), 'window_glow' )
	# lit portholes along both lower flanks, so the hull's length reads at night
	for s in ( - 1, 1 ):
		for k in range( 9 ):
			z = cz - 6.5 + k * 1.6
			if s < 0 and abs( z - ( cz - 2 ) ) < 2.0: continue   # the lab's window is there
			a = math.radians( 38 )
			n = Vector( ( s * math.cos( a ), - math.sin( a ), 0 ) )
			P.cyl( Vector( ( cx, cy, z ) ) + n * 3.69, n, 0.13, 0.13, 0.05, 'window_glow', 12 )
	# radiators: two long finned panels out to each side, and a truss carrying them
	for s in ( - 1, 1 ):
		P.box( ( cx + s * 4.6, cy, cz + 3 ), ( 1.8, 0.35, 0.35 ), 'hull_metal' )
		P.box( ( cx + s * 10.5, cy, cz + 3 ), ( 10.5, 0.08, 5.0 ), 'radiator' )
		for k in range( 9 ):
			P.box( ( cx + s * ( 5.8 + k * 1.15 ), cy - 0.06, cz + 3 ), ( 0.06, 0.06, 5.0 ), 'hull_metal' )
		P.box( ( cx + s * 15.9, cy, cz + 0.6 ), ( 0.3, 0.3, 0.3 ), 'light_red' if s < 0 else 'light_green' )
	# gold-foil modules on the flanks, and a dish on top
	for ( x, z ) in ( ( - 3.9, cz - 5 ), ( 3.9, cz - 5 ), ( 3.9, cz + 6 ) ):
		P.box( ( x, cy - 0.6, z ), ( 0.6, 1.6, 2.2 ), 'gold_foil' )
	P.cyl( ( cx, cy + 3.6, cz + 7 ), ( 0, 1, 0 ), 0.12, 0.12, 1.4, 'hull_metal', 10 )
	P.cyl( ( cx, cy + 5.0, cz + 7 ), ( 0, 1, 0 ), 0.2, 1.6, 0.5, 'hull_white', 24 )
	P.box( ( cx, cy, cz + 17.3 ), ( 0.25, 0.25, 0.25 ), 'light_white' )
	# the belly: the airlock pod the tether hangs from, with floodlights and a ring of lights
	P.cyl( ( 0, cy - 3.4, 0.6 ), ( 0, - 1, 0 ), 1.4, 1.2, 1.3, 'hull_white', 24 )
	P.cyl( ( 0, cy - 4.7, 0.6 ), ( 0, - 1, 0 ), 1.2, 0.5, 0.4, 'hull_metal', 24 )
	P.cyl( ( 0, cy - 4.75, 0.6 ), ( 0, - 1, 0 ), 1.22, 1.22, 0.08, 'light_white', 24, caps = False )
	for ( x, z ) in ( ( - 2.2, - 3.5 ), ( 2.2, - 3.5 ), ( 0, 9.0 ) ):
		P.cyl( ( x, cy - 3.55, z ), ( 0, - 1, 0 ), 0.45, 0.45, 0.25, 'hull_dark', 16 )
		P.cyl( ( x, cy - 3.81, z ), ( 0, - 1, 0 ), 0.36, 0.36, 0.02, 'light_flood', 16 )
	ship = P.finish( 'asteroid_ship', mats )

	# the anchor where the tether meets the ground: a low pad with a hazard ring, three anchors and a winch
	A = Parts( list( HULL ) )
	ax_, az = 0.0, 0.6
	A.cyl( ( ax_, anchor_y - 0.2, az ), ( 0, 1, 0 ), 1.3, 1.25, 0.32, 'hull_metal', 32 )
	for i in range( 16 ):
		a0 = 2 * math.pi * i / 16
		A.box( ( ax_ + 1.08 * math.cos( a0 ), anchor_y + 0.125, az + 1.08 * math.sin( a0 ) ), ( 0.18, 0.02, 0.32 ), 'hazard_yellow' if i % 2 == 0 else 'hazard_black', rot = Matrix.Rotation( - a0, 3, 'Y' ) )
	A.cyl( ( ax_, anchor_y + 0.12, az ), ( 0, 1, 0 ), 0.55, 0.5, 0.45, 'hull_white', 24 )
	A.cyl( ( ax_, anchor_y + 0.57, az ), ( 0, 1, 0 ), 0.26, 0.2, 0.25, 'hull_dark', 16 )
	for i in range( 3 ):
		a0 = 2 * math.pi * i / 3 + 0.5
		A.box( ( ax_ + 1.6 * math.cos( a0 ), anchor_y - 0.05, az + 1.6 * math.sin( a0 ) ), ( 0.9, 0.12, 0.16 ), 'hull_metal', rot = Matrix.Rotation( - a0, 3, 'Y' ) )
	for i in range( 6 ):
		a0 = 2 * math.pi * i / 6
		A.box( ( ax_ + 1.24 * math.cos( a0 ), anchor_y + 0.14, az + 1.24 * math.sin( a0 ) ), ( 0.07, 0.04, 0.07 ), 'light_white' )
	anchor = A.finish( 'asteroid_anchor', mats )
	return ship, anchor


# ---------------------------------------------------------------- colour per vertex: tone and ambient occlusion

def tone_attribute( ob, relief, rock = False, rnd = None ):
	"""The large-scale tone: patches lighter and darker, crater floors darker, rocks a little greyer, each its own."""
	me = ob.data
	ca = me.color_attributes.new( 'tone', 'FLOAT_COLOR', 'POINT' )
	for v in me.vertices:
		x, z = v.co.x, - v.co.y
		k = 1.0 + 0.22 * noise.noise( Vector( ( x / 11, z / 11, 5.5 ) ) ) + 0.10 * noise.noise( Vector( ( x / 3.1, z / 3.1, 1.3 ) ) )
		if not rock:
			for ( cx, cz, r, d ) in relief.craters[ :60 ] + [ tuple( c ) for c in relief.walk.S[ 'craters' ] ]:
				q = math.hypot( x - cx, z - cz ) / r
				if q < 1.0: k *= 0.88 + 0.12 * q
				elif q < 1.6: k *= 1.0 + 0.08 * ( 1 - ( q - 1 ) / 0.6 )
		ca.data[ v.index ].color = ( k, k * 0.985, k * 0.965, 1.0 )
	me.color_attributes.active_color = ca
	return ca


def bake_ao( objects, target, samples, distance ):
	"""Ambient occlusion, baked into the target's vertex colours (the other objects occlude it), then multiplied in."""
	sc = bpy.context.scene
	sc.render.engine = 'CYCLES'; sc.cycles.samples = samples
	bpy.context.scene.world.light_settings.distance = distance
	me = target.data
	ao = me.color_attributes.new( 'ao', 'FLOAT_COLOR', 'POINT' )
	me.color_attributes.active_color = ao
	for o in list( bpy.context.view_layer.objects ):
		if o is not None: o.select_set( False )
	target.select_set( True ); bpy.context.view_layer.objects.active = target
	bpy.ops.object.bake( type = 'AO', target = 'VERTEX_COLORS' )
	tone = me.color_attributes[ 'tone' ]
	for i in range( len( me.vertices ) ):
		a = ao.data[ i ].color[ 0 ] ** 0.85
		c = tone.data[ i ].color
		tone.data[ i ].color = ( c[ 0 ] * a, c[ 1 ] * a, c[ 2 ] * a, 1.0 )
	me.color_attributes.remove( ao )
	me.color_attributes.active_color = me.color_attributes[ 'tone' ]
	me.color_attributes.render_color_index = 0


# ---------------------------------------------------------------- preview renders

def preview( layout_s, out_dir, samples = 32 ):
	"""A few views as the student sees them, lit by the star, for checking the art before the game."""
	sc = bpy.context.scene
	sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.render.resolution_x, sc.render.resolution_y = 960, 540
	sc.world.use_nodes = True
	bg = sc.world.node_tree.nodes[ 'Background' ]; bg.inputs[ 'Color' ].default_value = ( 0.0, 0.0, 0.0, 1 ); bg.inputs[ 'Strength' ].default_value = 0
	sun_d = Vector( layout_s[ 'sun' ] )
	sun = bpy.data.lights.new( 'star', 'SUN' ); sun.energy = 3.2; sun.angle = 0.004
	so = bpy.data.objects.new( 'star', sun ); sc.collection.objects.link( so )
	so.rotation_euler = ( - G( *sun_d ) ).to_track_quat( '-Z', 'Y' ).to_euler()
	fill = bpy.data.lights.new( 'fill', 'SUN' ); fill.energy = 0.25
	fo = bpy.data.objects.new( 'fill', fill ); sc.collection.objects.link( fo ); fo.rotation_euler = ( 0, 0, 0 )
	cam = bpy.data.cameras.new( 'cam' ); cam.lens = 18; cam.clip_end = 600
	co = bpy.data.objects.new( 'cam', cam ); sc.collection.objects.link( co ); sc.camera = co
	views = { 'start': ( 0, - 2, 0.0, - 0.08 ), 'path': ( - 2, - 14, 0.2, - 0.15 ), 'spot': ( - 3.2, - 16.5, 0.4, - 0.55 ), 'back_up': ( 0, - 12, math.pi, 0.55 ), 'side': ( 1, - 30, - math.pi / 2, - 0.1 ) }
	walk = Walk( layout_s )
	for name, ( x, z, yaw, pitch ) in views.items():
		y = walk.game_height( x, z ) + layout_s[ 'eye' ]
		co.location = G( x, y, z )
		# the game's yaw 0 looks along -z, which is +y here; pitch up is positive
		co.rotation_euler = ( math.pi / 2 + pitch, 0, yaw )
		sc.render.filepath = os.path.join( out_dir, f'asteroid_{ name }.png' )
		bpy.ops.render.render( write_still = True )
		print( '[asteroid] rendered', sc.render.filepath )


# ---------------------------------------------------------------- the whole surface

def build( a ):

	layout = json.load( open( LAYOUT ) )
	S = layout[ 'surface' ]
	walk = Walk( S )
	relief = Relief( walk )
	bpy.ops.wm.read_factory_settings( use_empty = True )
	sc = bpy.context.scene
	sc.unit_settings.system = 'METRIC'
	sc.world = bpy.data.worlds.new( 'World' )
	tex_dir = os.path.join( bpy.app.tempdir or '/tmp', 'asteroid_textures' ); os.makedirs( tex_dir, exist_ok = True )   # packed into the .glb
	maps = bake_regolith( tex_dir, 512 if a[ 'draft' ] else 1024, 8 if a[ 'draft' ] else 32 )
	reg = regolith_material( maps )
	col = bpy.data.collections.new( 'ASTEROID' ); sc.collection.children.link( col )
	ground = build_ground( relief, reg, a[ 'draft' ] ); col.objects.link( ground )
	rnd = random.Random( 5 )
	( boulders, pebbles ), _ = scatter_rocks( relief, reg, rnd, a[ 'draft' ] )
	col.objects.link( boulders ); col.objects.link( pebbles )
	mats = hull_materials()
	ship, anchor = build_ship( mats, walk.game_height( 0, 0.6 ) )
	col.objects.link( ship ); col.objects.link( anchor )
	tone_attribute( ground, relief )
	tone_attribute( boulders, relief, rock = True ); tone_attribute( pebbles, relief, rock = True )
	samples = 8 if a[ 'draft' ] else 48
	for target in ( ground, boulders, pebbles ):
		bake_ao( [ ground, boulders, pebbles, anchor ], target, samples, 1.6 if target is ground else 0.8 )
		print( f'[asteroid] baked AO into { target.name }' )
	return layout, S, col


def export( col, path ):

	for o in bpy.context.view_layer.objects: o.select_set( o.name in col.objects )
	bpy.ops.export_scene.gltf(
		filepath = path, export_format = 'GLB', use_selection = True, export_yup = True, export_apply = True,
		export_image_format = 'WEBP', export_vertex_color = 'ACTIVE', export_normals = True, export_tangents = False,
		export_lights = False, export_cameras = False, export_materials = 'EXPORT' )
	print( f'[asteroid] wrote { path }: { os.path.getsize( path ) / 1048576:.2f} MB' )


if __name__ == '__main__':

	a = args()
	layout, S, col = build( a )
	if a[ 'export' ]: export( col, a[ 'glb' ] )
	if a[ 'out' ]: bpy.ops.wm.save_as_mainfile( filepath = os.path.abspath( a[ 'out' ] ) ); print( 'saved', a[ 'out' ] )
	if a[ 'render' ]: os.makedirs( a[ 'render' ], exist_ok = True ); preview( S, a[ 'render' ], 16 if a[ 'draft' ] else 48 )
