"""Dress the ship with CC0 models from BlenderKit, and save the dressed file for art/blender/export.py.

    blender --background --python art/blender/dress_ship.py -- --out art/ship_dressed.blend
    blender --background art/ship_dressed.blend --python art/blender/export.py

It builds the base ship (build_ship.py) and adds the things a working ship has lying about: glassware and a
microscope on the lab bench, a plant on the observation window's sill, binoculars and a vacuum flask on the bridge's
window ledge, fire extinguishers by the doors, storage tubs and tools in the probe bay's corners, and a first-aid box
and a searchlight in the airlock. Every one of those is CC0 (checked against BlenderKit as it is fetched,
art/blender/blenderkit.py) and credited in game/CREDITS.md. Modelled here: an EVA helmet on a shelf in the airlock,
and ISS-style cargo bags stacked in the lab's two north corners.

Each piece is reduced to a few thousand triangles and its textures to 512 or 1024 px, named for its room (lab_...)
so the export bakes it with that room, and kept clear of the game's markers and of where the student walks. The tubs
and the cargo bags get BLOCK_ boxes, so the student walks round them.

To change the dressing, edit PLACE below (game coordinates: metres, y up, the bow along -z) and run it again; or open
the saved file in Blender, move things by hand, and export that.
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix

HERE = os.path.dirname( os.path.abspath( __file__ ) ) if '__file__' in globals() else os.path.join( os.getcwd(), 'art', 'blender' )
sys.path.insert( 0, HERE )
import build_ship                       # noqa: E402
import blenderkit                       # noqa: E402

# key: ( BlenderKit asset base id, scale, triangles to keep, texture size )
ASSETS = {
	'extinguisher': ( '19c4abfd-7291-4b19-9735-cff824d2d630', 1.6, 2000, 512 ),    # Fire Extinguisher, PBRPX
	'binoculars': ( '1fc44505-74dd-470e-985c-6f13821c3201', 1.0, 2000, 512 ),      # Binoculars, Poly Haven
	'thermos': ( 'a2bf15d0-ad49-49d2-ad16-f7004468e59b', 1.0, 1500, 512 ),         # Plastic Thermos, Poly Haven
	'microscope': ( 'fe308652-0f7d-482c-a8e5-66d1b6224a47', 1.0, 3500, 1024 ),     # Industrial Microscope, Poly Haven
	'glassware': ( 'a95d42d7-89d1-4a04-8434-fe3840ff71cb', 1.0, 5000, 1024 ),     # Chemistry Set, Poly Haven
	'clipboard': ( 'f988083b-d469-452e-9d7e-9e3984d8bebc', 1.0, 1500, 512 ),       # Clipboard, Poly Haven
	'plant': ( '82617122-e368-4bda-97c7-a2ca03048a88', 1.0, 2500, 512 ),           # Potted Plant 04, Poly Haven
	'tub': ( 'be248a58-1f7b-4c4d-bdd2-2079123d9591', 1.0, 2500, 1024 ),            # Plastic Container, Poly Haven
	'toolbox': ( 'a2099540-6c06-4178-9a6b-ced9ddf0afe0', 1.0, 2500, 1024 ),        # Metal Toolbox, Poly Haven
	'drill': ( '24d54c57-137d-41d9-a310-01cbf6c7c2d2', 1.0, 2926, 512 ),           # Drill 01, Poly Haven
	'first_aid': ( '679b61e7-dafb-4257-932c-f4028c2dc6d8', 1.0, 2500, 1024 ),      # Medical Box, Poly Haven
	'searchlight': ( '3d46add9-8d86-459f-abc7-af4a339bebf6', 1.0, 2000, 512 ),     # Portable Searchlight, Poly Haven
}

# where each piece goes: key, room, the game point its base sits on, which way its front faces (an asset's front is
# its -Y in Blender, the game's +z), more turn in degrees, and extras: tilt (degrees about the wall, for things hung
# on a wall face up), spin (degrees about the thing's own up, before the tilt), block (a BLOCK_ box round it)
FACING = { '+z': 0, '-z': 180, '+x': 90, '-x': - 90 }
PLACE = [
	# bridge: binoculars and the crew's flask on the forward window's ledge, an extinguisher by the door
	( 'binoculars', 'bridge', ( 1.45, 0.875, - 16.93 ), '+z', 90, {} ),
	( 'thermos', 'bridge', ( - 1.7, 0.875, - 16.94 ), '+z', 25, {} ),
	( 'extinguisher', 'bridge', ( 1.3, 0.0, - 11.52 ), '-z', 0, {} ),
	# lab: the glassware along the bench's far edge, the microscope, a clipboard; a plant on the window's sill; an
	# extinguisher by the south door. The middle of the bench stays clear: samples are set down there
	( 'glassware', 'lab', ( 0.22, 0.92, - 6.84 ), '+z', 0, {} ),
	( 'microscope', 'lab', ( - 0.66, 0.92, - 6.74 ), '+z', 8, {} ),
	( 'clipboard', 'lab', ( - 0.6, 0.92, - 5.66 ), '+z', 14, {} ),
	( 'plant', 'lab', ( - 4.4, 0.925, - 4.45 ), '+x', 0, {} ),
	( 'extinguisher', 'lab', ( 1.3, 0.0, - 1.5 ), '-z', 0, {} ),
	# probe bay: tubs in the two north corners, with toolboxes and a drill on top
	( 'tub', 'bay', ( - 2.62, 0.0, - 0.235 ), '+z', 0, { 'block': True } ),
	( 'tub', 'bay', ( - 2.62, 0.43, - 0.235 ), '+z', 0, {} ),
	( 'toolbox', 'bay', ( - 2.6, 0.86, - 0.28 ), '+z', 12, {} ),
	( 'tub', 'bay', ( 2.55, 0.0, - 0.235 ), '+z', 0, { 'block': True } ),
	( 'toolbox', 'bay', ( 2.33, 0.43, - 0.22 ), '+z', - 8, {} ),
	( 'drill', 'bay', ( 2.83, 0.43, - 0.25 ), '+z', 35, {} ),
	# airlock: a first-aid box on the south wall, a searchlight and an extinguisher on the floor
	( 'first_aid', 'airlock', ( 4.35, 1.2, 4.94 ), '-z', 0, { 'tilt': 90, 'spin': 180 } ),
	( 'searchlight', 'airlock', ( 6.05, 0.0, 4.55 ), '-x', 25, {} ),
	( 'extinguisher', 'airlock', ( 4.05, 0.0, 4.62 ), '+x', 0, {} ),
]


def G( x, y, z ): return Vector( ( x, - z, y ) )


def load_template( key, collection ):
	"""Bring an asset in once: its objects, reduced, with its textures shrunk, under one empty whose origin is the middle
	of the asset's base. Returns the empty and the asset's credit."""
	asset_id, scale, keep, tex = ASSETS[ key ]
	path, meta = blenderkit.fetch( asset_id )
	with bpy.data.libraries.load( path, link = False ) as ( src, dst ): dst.objects = src.objects
	obs = [ o for o in dst.objects if o is not None and o.type in ( 'MESH', 'EMPTY' ) ]
	for o in obs: collection.objects.link( o )
	bpy.context.view_layer.update()
	meshes = [ o for o in obs if o.type == 'MESH' ]
	# apply the asset's own modifiers first (a subdivision, say), so the count below is what would be drawn
	def apply_all( o ):
		bpy.context.view_layer.objects.active = o
		for m in list( o.modifiers ):
			try: bpy.ops.object.modifier_apply( modifier = m.name )
			except RuntimeError: o.modifiers.remove( m )
	for o in meshes:
		if o.data.users > 1: o.data = o.data.copy()
		apply_all( o )
	# reduce: one ratio for the whole asset, so its parts keep their proportions of detail
	total = sum( sum( len( p.vertices ) - 2 for p in o.data.polygons ) for o in meshes )
	ratio = min( 1.0, keep / max( 1, total ) )
	if ratio < 0.98:
		for o in meshes:
			mod = o.modifiers.new( 'reduce', 'DECIMATE' ); mod.ratio = ratio; mod.use_collapse_triangulate = True
			apply_all( o )
	# materials the glTF format carries as they are: no displacement (Cycles only), textures no bigger than needed
	for o in meshes:
		for slot in o.material_slots:
			m = slot.material
			if not m or not m.use_nodes: continue
			for n in list( m.node_tree.nodes ):
				if n.type == 'DISPLACEMENT': m.node_tree.nodes.remove( n ); continue
				if n.type == 'TEX_IMAGE' and n.image and max( n.image.size ) > tex:
					n.image.scale( tex, tex )
	# the base's middle, in the asset's own frame
	lo = Vector( ( 1e9, 1e9, 1e9 ) ); hi = - lo
	for o in meshes:
		for c in o.bound_box:
			w = o.matrix_world @ Vector( c ); lo = Vector( map( min, lo, w ) ); hi = Vector( map( max, hi, w ) )
	base = Vector( ( ( lo.x + hi.x ) / 2, ( lo.y + hi.y ) / 2, lo.z ) )
	root = bpy.data.objects.new( f'tpl_{ key }', None ); collection.objects.link( root )
	root.location = base
	bpy.context.view_layer.update()
	for o in obs:
		if o.parent is None:
			mw = o.matrix_world.copy(); o.parent = root; o.matrix_world = mw
	root.scale = ( scale, scale, scale )
	print( f'[dress] { key }: { meta[ "name" ] } by { meta[ "author" ] }, { total } -> { round( total * ratio ) } triangles' )
	return root, meta


def place( root, key, room, pos, face, turn, extra, n, ship ):
	"""A copy of the template's objects, standing at the game point pos, its front turned to `face`, as objects of
	their own named <room>_<key>_<n>_..., in the collection SHIP."""
	yaw = math.radians( FACING[ face ] + turn )
	M = ( Matrix.Translation( G( *pos ) ) @ Matrix.Rotation( yaw, 4, 'Z' ) @ Matrix.Rotation( math.radians( extra.get( 'tilt', 0 ) ), 4, 'X' )
	      @ Matrix.Rotation( math.radians( extra.get( 'spin', 0 ) ), 4, 'Z' ) @ Matrix.Scale( root.scale.x, 4 ) )
	inv = root.matrix_world.inverted()
	out = []
	for o in root.children_recursive:
		if o.type != 'MESH': continue
		c = o.copy()
		c.parent = None
		c.matrix_world = M @ inv @ o.matrix_world   # the piece's place in the asset, then the asset's place here
		c.name = f'{ room }_{ key }_{ n }_{ o.name }'[ :60 ]
		ship.objects.link( c )
		out.append( c )
	if extra.get( 'block' ):
		lo = Vector( ( 1e9, 1e9, 1e9 ) ); hi = - lo
		bpy.context.view_layer.update()
		for c in out:
			for v in c.bound_box:
				w = c.matrix_world @ Vector( v ); lo = Vector( map( min, lo, w ) ); hi = Vector( map( max, hi, w ) )
		me = bpy.data.meshes.new( f'BLOCK_{ room }_{ key }_{ n }' )
		bm = bmesh.new(); bmesh.ops.create_cube( bm, size = 1.0 ); bm.to_mesh( me ); bm.free()
		b = bpy.data.objects.new( me.name, me ); ship.objects.link( b )
		b.location = ( lo + hi ) / 2; b.scale = hi - lo
		b.display_type = 'WIRE'; b.hide_render = True
	return out


def eva_helmet( ship, mats ):
	"""An EVA helmet on a shelf on the airlock's north wall, under the clocks: modelled here, not fetched."""
	B = build_ship.Builder( 'airlock_eva_helmet' )
	x, y, z = 4.62, 1.12, 1.0 + 0.07   # the shelf's top, the wall's face plus the mount
	B.box( G( x - 0.22, y - 0.03, z ), G( x + 0.22, y, z + 0.27 ), 'frame_alu', 0.004 )
	for xx in ( x - 0.17, x + 0.17 ): B.box( G( xx - 0.012, y - 0.16, z ), G( xx + 0.012, y - 0.03, z + 0.02 ), 'frame_alu' )
	hc = G( x, y + 0.2, z + 0.14 )
	bm = B.bm
	ret = bmesh.ops.create_uvsphere( bm, u_segments = 28, v_segments = 16, radius = 0.165 )
	for v in ret[ 'verts' ]: v.co = v.co * Vector( ( 1.0, 1.05, 1.08 ) ) + hc
	for f in { f for v in ret[ 'verts' ] for f in v.link_faces }: f.material_index = build_ship.MAT_NAMES.index( 'white_panel' ); f.smooth = True
	# the visor: a gold dome over the front, toward the room (+z in the game, -y here)
	ret = bmesh.ops.create_uvsphere( bm, u_segments = 24, v_segments = 12, radius = 0.13 )
	vc = hc + Vector( ( 0, - 0.095, 0.02 ) )
	for v in ret[ 'verts' ]: v.co = v.co * Vector( ( 0.95, 0.7, 0.78 ) ) + vc
	for f in { f for v in ret[ 'verts' ] for f in v.link_faces }: f.material_index = build_ship.MAT_NAMES.index( 'gold_foil' ); f.smooth = True
	B.cylinder( hc + Vector( ( 0, 0, - 0.2 ) ), ( 0, 0, 1 ), 0.12, 0.05, 'frame_alu', 24 )
	B.cylinder( hc + Vector( ( 0, 0, - 0.21 ) ), ( 0, 0, 1 ), 0.105, 0.012, 'blue_rail', 24 )
	for s in ( - 1, 1 ): B.cylinder( hc + Vector( ( s * 0.17, 0.0, 0.03 ) ), ( s, 0, 0 ), 0.035, 0.025, 'seam', 12 )
	B.finish( ship, mats )


def cargo_bag( B, x, y, z, w, d, h, yaw ):
	"""A cargo transfer bag, as the ISS's: a soft off-white box with rounded edges, dark straps round it, a label pocket
	and a handle on top. (x, y, z) is the middle of its base, in the game's frame; w across, d deep, h tall."""
	R = Matrix.Rotation( math.radians( yaw ), 3, 'Z' )
	c = G( x, y, z )
	def box( cx, cy, cz, sx, sy, sz, mat, bevel = 0.0 ):
		pts = [ c + R @ Vector( ( cx + a * sx / 2, cy + b * sy / 2, cz + e * sz / 2 ) ) for e in ( - 1, 1 ) for b in ( - 1, 1 ) for a in ( - 1, 1 ) ]
		order = [ 0, 1, 3, 2, 4, 5, 7, 6 ]
		return B.box_pts( [ pts[ i ] for i in order ], mat, bevel )
	box( 0, 0, h / 2, w, d, h, 'white_soft', 0.035 )
	for k in ( - 1, 1 ):
		box( k * w * 0.27, 0, h / 2, 0.045, d + 0.012, h + 0.012, 'seam' )          # straps over the top and down the sides
	box( 0, - d / 2 - 0.004, h * 0.55, w * 0.34, 0.01, h * 0.34, 'white_panel', 0.004 )   # the label pocket
	box( w * 0.06, - d / 2 - 0.009, h * 0.6, w * 0.16, 0.004, h * 0.08, 'blue_rail' )
	box( 0, 0, h + 0.012, w * 0.3, 0.035, 0.022, 'seam', 0.006 )                   # the handle


def dress():

	layout = build_ship.build()
	mats = { n: bpy.data.materials[ n ] for n in build_ship.MAT_NAMES }
	ship = bpy.data.collections[ 'SHIP' ]
	stash = bpy.data.collections.new( 'DRESS_TEMPLATES' ); bpy.context.scene.collection.children.link( stash )
	roots, credits = {}, {}
	for key in dict.fromkeys( p[ 0 ] for p in PLACE ):
		roots[ key ], credits[ key ] = load_template( key, stash )
	bpy.context.view_layer.update()
	count = {}
	for ( key, room, pos, face, turn, extra ) in PLACE:
		count[ key ] = count.get( key, 0 ) + 1
		place( roots[ key ], key, room, pos, face, turn, extra, count[ key ], ship )
	eva_helmet( ship, mats )
	# cargo bags stacked in the lab's two north corners, beside the GC-MS and the NMR, walked round
	for name, x in ( ( 'lab_cargo_bags_w', - 3.98 ), ( 'lab_cargo_bags_e', 3.98 ) ):
		B = build_ship.Builder( name )
		cargo_bag( B, x, 0.0, - 10.33, 0.52, 0.42, 0.3, 4 )
		cargo_bag( B, x + 0.03, 0.3, - 10.35, 0.44, 0.38, 0.24, - 9 if x < 0 else 11 )
		cargo_bag( B, x - 0.02, 0.54, - 10.34, 0.36, 0.32, 0.2, 6 )
		B.finish( ship, mats )
		me = bpy.data.meshes.new( f'BLOCK_{ name }' )
		bm = bmesh.new(); bmesh.ops.create_cube( bm, size = 1.0 ); bm.to_mesh( me ); bm.free()
		b = bpy.data.objects.new( me.name, me ); ship.objects.link( b )
		b.location = G( x, 0.4, - 10.33 ); b.scale = ( 0.6, 0.5, 0.8 ); b.display_type = 'WIRE'; b.hide_render = True
	# the templates are not needed in the file
	for o in list( stash.all_objects ): bpy.data.objects.remove( o )
	bpy.data.collections.remove( stash )
	faces = sum( len( o.data.polygons ) for o in ship.all_objects if o.type == 'MESH' and not o.name.startswith( 'BLOCK_' ) )
	print( f'[dress] the dressed ship: { faces } faces' )
	print( '[dress] credits:' )
	for key, m in credits.items(): print( f'  { key }: { m[ "name" ] } | { m[ "author" ] } | { m[ "page" ] } | CC0' )
	return layout


if __name__ == '__main__':
	argv = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
	out = argv[ argv.index( '--out' ) + 1 ] if '--out' in argv else os.path.join( HERE, '..', 'ship_dressed.blend' )
	dress()
	bpy.ops.wm.save_as_mainfile( filepath = os.path.abspath( out ) )
	print( 'saved', out )
