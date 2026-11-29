"""Build the small things the student handles, and export them for the game.

Run it in Blender 5.2 (Scripting tab: open this file, then Run Script), or from a shell:

    blender --background --python art/blender/build_props.py                 # build and export
    blender --background --python art/blender/build_props.py -- --render /tmp/props --out art/props.blend

What it makes, each at its real size, standing on its own base with its origin at the middle of the base, so the game
can set it on a shelf or a floor as it is (game/src/art.js loadPropsArt):

  cartridge     the plume probe's collector cartridge (Stop 2): an aluminium cylinder with a honeycomb collector
                face behind a grille, a lifting ring and a yellow label band
  powder_cup    the sealed cup the drop probe brings back from the lake bed (Stop 3): crimped lid, red seal tab
  canister      the grain canister filled on the asteroid (Stop 4): screw lid, bail handle, orange band
  tube_rack     a small rack with the Stop 4 tubes: the NMR tube with its cap, and the polarimeter's sample tube
  vial          the ship's twin vial, on the sample shelf from the start: glass, a label, a sealed cap
  scoop         the sample scoop of the drop test on the asteroid (Stop 4)
  carrier       the tray a returning probe leaves its container in, on the probe bay's drop mark

It writes game/public/models/props.glb. Units are metres; Blender is z up, the game y up.
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix

HERE = os.path.dirname( os.path.abspath( __file__ ) ) if '__file__' in globals() else os.path.join( os.getcwd(), 'art', 'blender' )
GAME = os.path.join( HERE, '..', '..', 'game', 'public' )

MATS = {
	'alu': ( ( 0.70, 0.72, 0.74 ), 0.3, 0.9 ),
	'alu_dark': ( ( 0.32, 0.34, 0.36 ), 0.35, 0.85 ),
	'dark': ( ( 0.04, 0.045, 0.05 ), 0.5, 0.3 ),
	'rubber': ( ( 0.02, 0.02, 0.02 ), 0.8, 0.0 ),
	'white': ( ( 0.80, 0.81, 0.82 ), 0.4, 0.0 ),
	'aerogel': ( ( 0.38, 0.58, 0.92 ), 0.25, 0.0, 0.25 ),
	'label_yellow': ( ( 0.85, 0.62, 0.06 ), 0.5, 0.0 ),
	'label_orange': ( ( 0.90, 0.36, 0.05 ), 0.5, 0.0 ),
	'label_white': ( ( 0.86, 0.86, 0.84 ), 0.6, 0.0 ),
	'seal_red': ( ( 0.70, 0.06, 0.05 ), 0.45, 0.0 ),
	'gold': ( ( 0.80, 0.60, 0.22 ), 0.25, 1.0 ),
	'blue_cap': ( ( 0.06, 0.22, 0.62 ), 0.4, 0.0 ),
	'glass': ( ( 0.78, 0.86, 0.90 ), 0.05, 0.0, 0.0, 0.32 ),
	'liquid': ( ( 0.92, 0.88, 0.70 ), 0.1, 0.0, 0.0, 0.7 ),
	'grains': ( ( 0.06, 0.055, 0.05 ), 0.9, 0.0 ),
}


def args():
	argv = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
	a = { 'out': None, 'render': None, 'glb': os.path.join( GAME, 'models', 'props.glb' ) }
	for i, x in enumerate( argv ):
		if x == '--out': a[ 'out' ] = argv[ i + 1 ]
		if x == '--render': a[ 'render' ] = argv[ i + 1 ]
		if x == '--glb': a[ 'glb' ] = os.path.abspath( argv[ i + 1 ] )
	return a


def materials():
	out = {}
	for name, v in MATS.items():
		color, rough, metal = v[ :3 ]
		emit = v[ 3 ] if len( v ) > 3 else 0.0
		alpha = v[ 4 ] if len( v ) > 4 else 1.0
		m = bpy.data.materials.new( name ); m.use_nodes = True
		b = m.node_tree.nodes[ 'Principled BSDF' ]
		b.inputs[ 'Base Color' ].default_value = ( *color, 1 )
		b.inputs[ 'Roughness' ].default_value = rough
		b.inputs[ 'Metallic' ].default_value = metal
		if emit:
			b.inputs[ 'Emission Color' ].default_value = ( *color, 1 ); b.inputs[ 'Emission Strength' ].default_value = emit
		if alpha < 1:
			b.inputs[ 'Alpha' ].default_value = alpha
			m.surface_render_method = 'BLENDED'
		out[ name ] = m
	return out


class Prop:
	"""One prop: a bmesh in the game's frame (y up, the base at y = 0), with a material per face. Shapes are lathed
	profiles (radius, height) round the y axis, boxes and tori."""

	def __init__( self, name ):
		self.name = name; self.bm = bmesh.new(); self.names = list( MATS )

	def _set( self, faces, mat ):
		i = self.names.index( mat )
		for f in faces: f.material_index = i; f.smooth = True

	def P( self, x, y, z ): return Vector( ( x, - z, y ) )

	def lathe( self, profile, mat, segs = 32, cx = 0.0, cz = 0.0, axis = 'y', base = ( 0, 0, 0 ), close = True ):
		"""A solid of revolution: profile is [(radius, height), ...] from bottom to top. axis 'x' or 'z' lays it down."""
		rings = []
		for ( r, h ) in profile:
			ring = []
			for i in range( segs ):
				a = 2 * math.pi * i / segs
				lx, ly, lz = r * math.cos( a ), h, r * math.sin( a )
				if axis == 'x': lx, ly, lz = h, r * math.cos( a ), r * math.sin( a )
				if axis == 'z': lx, ly, lz = r * math.cos( a ), r * math.sin( a ), h
				ring.append( self.bm.verts.new( self.P( base[ 0 ] + lx + cx, base[ 1 ] + ly, base[ 2 ] + lz + cz ) ) )
			rings.append( ring )
		faces = []
		for ra, rb in zip( rings, rings[ 1: ] ):
			for i in range( segs ):
				j = ( i + 1 ) % segs
				faces.append( self.bm.faces.new( ( ra[ i ], ra[ j ], rb[ j ], rb[ i ] ) ) )
		if close:
			if profile[ 0 ][ 0 ] > 0: faces.append( self.bm.faces.new( list( reversed( rings[ 0 ] ) ) ) )
			if profile[ - 1 ][ 0 ] > 0: faces.append( self.bm.faces.new( rings[ - 1 ] ) )
		self._set( faces, mat )
		return faces

	def box( self, c, size, mat, rot = None ):
		hx, hy, hz = ( s / 2 for s in size )
		R = rot or Matrix.Identity( 3 )
		pts = [ Vector( c ) + R @ Vector( ( sx * hx, sy * hy, sz * hz ) ) for sz in ( - 1, 1 ) for sy in ( - 1, 1 ) for sx in ( - 1, 1 ) ]
		v = [ self.bm.verts.new( self.P( *p ) ) for p in pts ]
		quads = ( ( 0, 2, 3, 1 ), ( 4, 5, 7, 6 ), ( 0, 1, 5, 4 ), ( 2, 6, 7, 3 ), ( 0, 4, 6, 2 ), ( 1, 3, 7, 5 ) )
		faces = [ self.bm.faces.new( [ v[ i ] for i in q ] ) for q in quads ]
		self._set( faces, mat )
		for f in faces: f.smooth = False
		return faces

	def torus( self, c, R, r, mat, plane = 'xz', segs = 24, tube = 8, arc = 2 * math.pi ):
		rings = []
		n = segs + ( 0 if arc >= 2 * math.pi - 1e-6 else 1 )
		for i in range( n ):
			a = arc * i / segs
			ring = []
			for j in range( tube ):
				b = 2 * math.pi * j / tube
				rr = R + r * math.cos( b )
				p = ( rr * math.cos( a ), r * math.sin( b ), rr * math.sin( a ) ) if plane == 'xz' else ( rr * math.cos( a ), rr * math.sin( a ), r * math.sin( b ) )
				ring.append( self.bm.verts.new( self.P( c[ 0 ] + p[ 0 ], c[ 1 ] + p[ 1 ], c[ 2 ] + p[ 2 ] ) ) )
			rings.append( ring )
		faces = []
		pairs = list( zip( rings, rings[ 1: ] ) ) + ( [ ( rings[ - 1 ], rings[ 0 ] ) ] if n == segs else [] )
		for ra, rb in pairs:
			for j in range( tube ):
				k = ( j + 1 ) % tube
				faces.append( self.bm.faces.new( ( ra[ j ], ra[ k ], rb[ k ], rb[ j ] ) ) )
		self._set( faces, mat )
		return faces

	def finish( self, mats, collection ):
		bmesh.ops.recalc_face_normals( self.bm, faces = self.bm.faces )
		# only the materials this prop uses, in the order first used
		used = sorted( { f.material_index for f in self.bm.faces } )
		for f in self.bm.faces: f.material_index = used.index( f.material_index )
		me = bpy.data.meshes.new( self.name ); self.bm.to_mesh( me ); self.bm.free()
		for u in used: me.materials.append( mats[ self.names[ u ] ] )
		ob = bpy.data.objects.new( self.name, me ); collection.objects.link( ob )
		return ob


def chamfered( r, h, c ):
	"""A cylinder's profile with chamfered edges."""
	return [ ( 0, 0 ), ( r - c, 0 ), ( r, c ), ( r, h - c ), ( r - c, h ), ( 0, h ) ]


def cartridge( P ):
	r, h = 0.045, 0.22
	P.lathe( [ ( 0, 0 ), ( r - 0.004, 0 ), ( r, 0.004 ), ( r, 0.02 ), ( r - 0.002, 0.022 ), ( r - 0.002, 0.028 ), ( r, 0.03 ), ( r, h - 0.03 ), ( r - 0.002, h - 0.028 ), ( r - 0.002, h - 0.022 ), ( r, h - 0.02 ), ( r, h ), ( 0, h ) ], 'alu' )
	P.lathe( [ ( r + 0.0008, 0.08 ), ( r + 0.0008, 0.14 ) ], 'label_yellow', close = False )
	# the collector face: honeycomb aerogel behind a grille, at the top
	P.lathe( [ ( 0, h + 0.0005 ), ( r - 0.006, h + 0.0005 ) ], 'aerogel' )
	for k in range( - 3, 4 ):
		P.box( ( k * 0.011, h + 0.002, 0 ), ( 0.0018, 0.003, 2 * math.sqrt( max( 0, ( r - 0.006 ) ** 2 - ( k * 0.011 ) ** 2 ) ) ), 'alu_dark' )
	P.torus( ( 0, h + 0.003, 0 ), r - 0.004, 0.003, 'alu_dark', segs = 32, tube = 6 )
	# a lifting ring on the base, and four bolts
	P.torus( ( 0, - 0.0, 0 ), 0.022, 0.003, 'alu_dark', segs = 20, tube = 6 )
	for k in range( 4 ):
		a = math.pi / 4 + k * math.pi / 2
		P.lathe( [ ( 0, h ), ( 0.004, h ), ( 0.004, h + 0.004 ), ( 0, h + 0.004 ) ], 'alu_dark', segs = 8, cx = ( r - 0.003 ) * math.cos( a ), cz = ( r - 0.003 ) * math.sin( a ) )


def powder_cup( P ):
	r, h = 0.042, 0.055
	P.lathe( [ ( 0, 0 ), ( r - 0.006, 0 ), ( r - 0.002, 0.003 ), ( r, h - 0.012 ), ( 0, h - 0.012 ) ], 'alu_dark' )
	# the crimped lid: a lip with ridges round it
	P.lathe( [ ( 0, h - 0.013 ), ( r + 0.003, h - 0.013 ), ( r + 0.003, h - 0.004 ), ( r, h ), ( 0, h ) ], 'alu', segs = 48 )
	for k in range( 24 ):
		a = 2 * math.pi * k / 24
		P.box( ( ( r + 0.0035 ) * math.cos( a ), h - 0.0085, ( r + 0.0035 ) * math.sin( a ) ), ( 0.002, 0.008, 0.004 ), 'alu', rot = Matrix.Rotation( - a, 3, 'Y' ) )
	P.box( ( 0, h + 0.0012, 0 ), ( 0.05, 0.0024, 0.012 ), 'seal_red' )
	P.box( ( r + 0.008, h - 0.002, 0 ), ( 0.014, 0.002, 0.012 ), 'seal_red' )
	P.lathe( [ ( r - 0.0012, 0.012 ), ( r - 0.0005, 0.03 ) ], 'label_white', close = False, segs = 32 )


def canister( P ):
	r, h = 0.05, 0.16
	P.lathe( chamfered( r, h - 0.03, 0.005 ), 'alu' )
	P.lathe( [ ( r + 0.0008, 0.05 ), ( r + 0.0008, 0.075 ) ], 'label_orange', close = False )
	P.lathe( [ ( r + 0.0008, 0.085 ), ( r + 0.0008, 0.105 ) ], 'label_white', close = False )
	# the screw lid, knurled
	P.lathe( [ ( 0, h - 0.032 ), ( r + 0.004, h - 0.032 ), ( r + 0.004, h - 0.004 ), ( r, h ), ( 0, h ) ], 'dark', segs = 40 )
	for k in range( 30 ):
		a = 2 * math.pi * k / 30
		P.box( ( ( r + 0.0045 ) * math.cos( a ), h - 0.018, ( r + 0.0045 ) * math.sin( a ) ), ( 0.0016, 0.024, 0.003 ), 'dark', rot = Matrix.Rotation( - a, 3, 'Y' ) )
	# the bail handle, folded over the lid
	for s in ( - 1, 1 ):
		P.lathe( [ ( 0, 0 ), ( 0.006, 0 ), ( 0.006, 0.01 ), ( 0, 0.01 ) ], 'alu_dark', segs = 10, base = ( s * ( r + 0.006 ), h - 0.05, 0 ), axis = 'x' )
	P.torus( ( 0, h - 0.045, 0 ), r + 0.011, 0.0025, 'alu', plane = 'xy', segs = 24, tube = 6, arc = math.pi )


def tube_rack( P ):
	# a small block with two holes' worth of collars, holding the NMR tube (5 mm, 18 cm) and the polarimeter tube
	P.box( ( 0, 0.018, 0 ), ( 0.11, 0.036, 0.045 ), 'white' )
	P.box( ( 0, 0.0365, 0 ), ( 0.1, 0.002, 0.035 ), 'label_white' )
	# NMR tube: thin glass with a blue cap, the sample a short liquid column at the bottom
	nx = - 0.028
	P.lathe( [ ( 0, 0.006 ), ( 0.0025, 0.006 ), ( 0.0025, 0.19 ), ( 0, 0.19 ) ], 'glass', segs = 12, cx = nx )
	P.lathe( [ ( 0, 0.008 ), ( 0.0019, 0.008 ), ( 0.0019, 0.05 ), ( 0, 0.05 ) ], 'liquid', segs = 10, cx = nx )
	P.lathe( [ ( 0, 0.19 ), ( 0.0032, 0.19 ), ( 0.0032, 0.205 ), ( 0.002, 0.209 ), ( 0, 0.209 ) ], 'blue_cap', segs = 12, cx = nx )
	# the polarimeter tube: glass, 10 cm, with metal end caps, standing in its collar
	px = 0.025
	P.lathe( [ ( 0, 0.004 ), ( 0.009, 0.004 ), ( 0.009, 0.016 ), ( 0, 0.016 ) ], 'alu', segs = 20, cx = px )
	P.lathe( [ ( 0, 0.016 ), ( 0.0075, 0.016 ), ( 0.0075, 0.106 ), ( 0, 0.106 ) ], 'glass', segs = 20, cx = px )
	P.lathe( [ ( 0, 0.02 ), ( 0.0062, 0.02 ), ( 0.0062, 0.1 ), ( 0, 0.1 ) ], 'liquid', segs = 16, cx = px )
	P.lathe( [ ( 0, 0.106 ), ( 0.009, 0.106 ), ( 0.009, 0.118 ), ( 0, 0.118 ) ], 'alu', segs = 20, cx = px )
	for x in ( nx, px ):
		P.lathe( [ ( 0.012, 0.036 ), ( 0.012, 0.046 ), ( 0.006, 0.046 ) ], 'alu_dark', segs = 16, cx = x, close = False )


def vial( P ):
	# 5 cm across, 11 cm tall overall, as the vial the game has stood on the shelf since build step 2
	r = 0.025
	P.lathe( [ ( 0, 0 ), ( r - 0.003, 0 ), ( r, 0.003 ), ( r, 0.072 ), ( r - 0.008, 0.08 ), ( 0.012, 0.085 ), ( 0.012, 0.088 ), ( 0, 0.088 ) ], 'glass', segs = 32 )
	P.lathe( [ ( 0, 0.004 ), ( r - 0.003, 0.004 ), ( r - 0.0025, 0.045 ), ( 0, 0.045 ) ], 'liquid', segs = 28 )
	P.lathe( [ ( r + 0.0006, 0.02 ), ( r + 0.0006, 0.058 ) ], 'label_white', segs = 32, close = False )
	P.lathe( [ ( r + 0.0007, 0.024 ), ( r + 0.0007, 0.028 ) ], 'label_yellow', segs = 32, close = False )
	# the crimp seal and its cap
	P.lathe( [ ( 0, 0.084 ), ( 0.0145, 0.084 ), ( 0.0145, 0.098 ), ( 0.013, 0.1 ), ( 0, 0.1 ) ], 'gold', segs = 32 )
	P.lathe( [ ( 0, 0.1 ), ( 0.009, 0.1 ), ( 0.009, 0.11 ), ( 0, 0.11 ) ], 'rubber', segs = 24 )


def scoop( P ):
	# a hand scoop: a half-round blade 22 cm wide, a grip behind it; it lies with the blade along +z
	segs = 16
	w, L = 0.11, 0.2
	bm = P.bm
	rings = []
	for k in range( 6 ):
		z = - 0.02 + L * k / 5
		depth = 0.05 * ( 1 - ( k / 5 ) ** 3 * 0.6 )
		ring = []
		for i in range( segs + 1 ):
			a = math.pi * i / segs
			ring.append( bm.verts.new( P.P( - w * math.cos( a ), depth * ( 1 - math.sin( a ) ), z ) ) )
		rings.append( ring )
	faces = []
	for ra, rb in zip( rings, rings[ 1: ] ):
		for i in range( segs ):
			faces.append( bm.faces.new( ( ra[ i ], ra[ i + 1 ], rb[ i + 1 ], rb[ i ] ) ) )
	back = rings[ 0 ]
	faces.append( bm.faces.new( back ) )
	P._set( faces, 'white' )   # painted white, to stand out on the dark ground
	sol = bmesh.ops.solidify( bm, geom = faces, thickness = 0.003 ) if hasattr( bmesh.ops, 'solidify' ) else None
	# the grip, tilted up behind the blade, with a rubber sleeve
	tilt = Matrix.Rotation( math.radians( 18 ), 3, 'X' )
	P.box( ( 0, 0.06, - 0.06 ), ( 0.022, 0.02, 0.09 ), 'alu_dark', rot = tilt )
	P.lathe( [ ( 0, 0 ), ( 0.014, 0 ), ( 0.014, 0.12 ), ( 0.012, 0.125 ), ( 0, 0.125 ) ], 'rubber', segs = 14, base = ( 0, 0.075, - 0.24 ), axis = 'z' )
	P.box( ( 0, 0.072, - 0.11 ), ( 0.016, 0.014, 0.04 ), 'alu_dark' )


def carrier( P ):
	"""The tray a probe sets its container down in on the probe bay's drop mark: white, with a dark foam insert and
	two handles. The container stands on the foam, 5.5 cm up."""
	P.box( ( 0, 0.025, 0 ), ( 0.36, 0.05, 0.27 ), 'white' )
	P.box( ( 0, 0.0525, 0 ), ( 0.32, 0.005, 0.23 ), 'dark' )
	for s in ( - 1, 1 ):
		P.box( ( s * 0.19, 0.04, 0 ), ( 0.02, 0.012, 0.16 ), 'alu' )
		for z in ( - 0.07, 0.07 ): P.box( ( s * 0.185, 0.04, z ), ( 0.012, 0.012, 0.012 ), 'alu_dark' )
	P.box( ( 0.12, 0.0515, - 0.11 ), ( 0.08, 0.003, 0.012 ), 'label_yellow' )
	for x in ( - 0.17, 0.17 ):
		for z in ( - 0.125, 0.125 ): P.box( ( x, 0.003, z ), ( 0.03, 0.006, 0.03 ), 'rubber' )


BUILD = { 'carrier': carrier, 'cartridge': cartridge, 'powder_cup': powder_cup, 'canister': canister, 'tube_rack': tube_rack, 'vial': vial, 'scoop': scoop }


def build():
	bpy.ops.wm.read_factory_settings( use_empty = True )
	mats = materials()
	col = bpy.data.collections.new( 'PROPS' ); bpy.context.scene.collection.children.link( col )
	obs = []
	for i, ( name, fn ) in enumerate( BUILD.items() ):
		P = Prop( name )
		fn( P )
		ob = P.finish( mats, col )
		ob.location.x = i * 0.3   # side by side in the file; the game takes each by name and places it itself
		obs.append( ob )
		print( f'[props] { name }: { len( ob.data.polygons ) } faces' )
	return col, obs


def export( col, path ):
	bpy.context.view_layer.update()
	for o in list( bpy.context.view_layer.objects ):
		if o is not None: o.select_set( o.name in col.objects )
	# each prop exported at the origin: the game places them
	saved = { o.name: o.location.copy() for o in col.objects }
	for o in col.objects: o.location = ( 0, 0, 0 )
	bpy.ops.export_scene.gltf( filepath = path, export_format = 'GLB', use_selection = True, export_yup = True, export_apply = True,
		export_lights = False, export_cameras = False, export_materials = 'EXPORT' )
	for o in col.objects: o.location = saved[ o.name ]
	print( f'[props] wrote { path }: { os.path.getsize( path ) / 1024:.0f} KB' )


def render( out_dir ):
	sc = bpy.context.scene
	sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.render.resolution_x, sc.render.resolution_y = 1200, 500
	sc.world = bpy.data.worlds.new( 'W' ); sc.world.use_nodes = True
	sc.world.node_tree.nodes[ 'Background' ].inputs[ 'Color' ].default_value = ( 0.6, 0.62, 0.65, 1 )
	sc.world.node_tree.nodes[ 'Background' ].inputs[ 'Strength' ].default_value = 0.6
	sun = bpy.data.lights.new( 'sun', 'SUN' ); sun.energy = 3; so = bpy.data.objects.new( 'sun', sun ); sc.collection.objects.link( so )
	so.rotation_euler = ( 0.8, 0.2, 0.6 )
	bpy.ops.mesh.primitive_plane_add( size = 4, location = ( 0.75, 0, 0 ) )
	cam = bpy.data.cameras.new( 'cam' ); cam.lens = 55; co = bpy.data.objects.new( 'cam', cam ); sc.collection.objects.link( co ); sc.camera = co
	co.location = ( 0.75, - 2.3, 0.62 ); co.rotation_euler = ( math.radians( 78 ), 0, 0 )
	sc.render.filepath = os.path.join( out_dir, 'props.png' )
	bpy.ops.render.render( write_still = True )
	print( '[props] rendered', sc.render.filepath )


if __name__ == '__main__':
	a = args()
	col, obs = build()
	export( col, a[ 'glb' ] )
	if a[ 'out' ]: bpy.ops.wm.save_as_mainfile( filepath = os.path.abspath( a[ 'out' ] ) )
	if a[ 'render' ]: os.makedirs( a[ 'render' ], exist_ok = True ); render( a[ 'render' ] )
