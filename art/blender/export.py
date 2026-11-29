"""Export the ship for the game: lightmap UVs, baked ambient occlusion per room, procedural materials baked to
textures, and one .glb, written into game/public/models. Run it on the dressed file (Blender 5.2):

    blender --background your_dressed_ship.blend --python art/blender/export.py -- [--ao 2048] [--samples 64] [--draft]

or open the file and run this script from the Scripting tab. Your .blend is not changed on disk: the script works on
the open file and never saves it.

What it does, room by room (a room is everything in collection SHIP whose centre lies inside that room's walls):

  1. a shared lightmap UV ("lightmap") over every object in the room, packed into one square
  2. ambient occlusion baked with Cycles into ao/<room>.webp, used by the game's Medium and Low tiers (High and Ultra
     compute their own on screen)
  3. any material the glTF exporter cannot carry (procedural textures, as BlenderKit's usually are) baked to a colour
     atlas and a roughness atlas for that room, and swapped for a plain image material in the export only
  4. one ship.glb with every object of collection SHIP, y up, with the lightmap as its first UV set

Plain materials (constant colours, image textures) export as they are. Lights, cameras and GAME_MARKERS are left out:
the game lights the ship itself and draws its own screens, clocks, signs, board and cards.
"""

import bpy
import json
import os
import sys
import time

HERE = os.path.dirname( os.path.abspath( __file__ ) ) if '__file__' in globals() else os.path.join( os.getcwd(), 'art', 'blender' )
REPO = os.path.abspath( os.path.join( HERE, '..', '..' ) )
OUT = os.path.join( REPO, 'game', 'public', 'models' )
LAYOUT = os.path.join( REPO, 'art', 'layout.json' )
AO_DISTANCE = 0.6   # metres: how far a surface can be and still darken another in the baked AO
SIMPLE_NODES = { 'BSDF_PRINCIPLED', 'OUTPUT_MATERIAL', 'TEX_IMAGE', 'NORMAL_MAP', 'UVMAP', 'TEX_COORD', 'MAPPING', 'SEPARATE_COLOR', 'SEPARATE_RGB', 'FRAME', 'REROUTE' }   # frames and reroutes only lay out a node tree


def args():

	argv = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
	a = { 'ao': 2048, 'samples': 64, 'draft': False, 'out': OUT }
	for i, x in enumerate( argv ):
		if x == '--ao': a[ 'ao' ] = int( argv[ i + 1 ] )
		if x == '--samples': a[ 'samples' ] = int( argv[ i + 1 ] )
		if x == '--out': a[ 'out' ] = os.path.abspath( argv[ i + 1 ] )
		if x == '--draft': a[ 'draft' ] = True
	if a[ 'draft' ]: a[ 'ao' ], a[ 'samples' ] = 512, 8
	return a


def log( *m ): print( '[export]', *m, flush = True )


# ---------------------------------------------------------------- which room each object belongs to

def rooms_of( layout ):

	out = { r[ 'name' ]: [] for r in layout[ 'rooms' ] }
	for ob in bpy.data.collections[ 'SHIP' ].all_objects:
		if ob.type != 'MESH' or not ob.data.polygons: continue
		if ob.name.startswith( 'BLOCK_' ): continue   # collision boxes: exported, never baked or shown
		# by name first (<room>_...), then by where its centre is (Blender y is the game's -z)
		room = next( ( r for r in out if ob.name.startswith( r + '_' ) ), None )
		if room is None:
			c = sum( ( ob.matrix_world @ v.co for v in ob.data.vertices ), ob.location * 0 ) / len( ob.data.vertices )
			gx, gz = c.x, - c.y
			room = next( ( r[ 'name' ] for r in layout[ 'rooms' ] if r[ 'x0' ] - 0.3 <= gx <= r[ 'x1' ] + 0.3 and r[ 'zN' ] - 0.3 <= gz <= r[ 'zS' ] + 0.3 ), None )
		if room is None: log( f'warning: { ob.name } is outside every room; it is exported without baked lighting' ); continue
		out[ room ].append( ob )
	return out


def is_simple( mat ):
	"""Can the glTF exporter carry this material as it is?"""
	if not mat or not mat.use_nodes: return True
	return all( n.type in SIMPLE_NODES for n in mat.node_tree.nodes )


# ---------------------------------------------------------------- the steps

def make_single_user( obs ):
	"""Instanced meshes (BlenderKit often links them) cannot hold their own lightmap; give each its own data."""
	for ob in obs:
		if ob.data.users > 1: ob.data = ob.data.copy()


def lightmap_uv( obs, margin = 0.004 ):

	for ob in obs:
		uv = ob.data.uv_layers.get( 'lightmap' ) or ob.data.uv_layers.new( name = 'lightmap' )
		ob.data.uv_layers.active = uv
	bpy.ops.object.select_all( action = 'DESELECT' )
	for ob in obs: ob.select_set( True )
	bpy.context.view_layer.objects.active = obs[ 0 ]
	bpy.ops.object.mode_set( mode = 'EDIT' )
	bpy.ops.mesh.select_all( action = 'SELECT' )
	bpy.ops.uv.smart_project( angle_limit = 1.15, island_margin = margin, area_weight = 0.0, correct_aspect = True, scale_to_bounds = False )
	bpy.ops.uv.pack_islands( margin = margin, rotate = True, shape_method = 'CONCAVE' )
	bpy.ops.object.mode_set( mode = 'OBJECT' )


def bake( obs, image, kind, samples, pass_filter = None ):
	"""Bake `kind` ('AO', 'DIFFUSE', 'ROUGHNESS') for these objects into `image`, through their lightmap UVs."""
	scene = bpy.context.scene
	scene.render.engine = 'CYCLES'
	scene.cycles.device = 'CPU'
	scene.cycles.samples = samples
	# inside a closed room every ray meets a wall within Blender's default 10 m, so AO would be black everywhere:
	# only nearby surfaces should darken a corner or a contact
	world = scene.world or bpy.data.worlds.new( 'World' ); scene.world = world
	world.light_settings.distance = AO_DISTANCE
	nodes_added = []
	for ob in obs:
		for slot in ob.material_slots:
			m = slot.material
			if not m: continue
			m.use_nodes = True
			n = m.node_tree.nodes.new( 'ShaderNodeTexImage' )
			n.image = image; n.name = '_bake_target'
			m.node_tree.nodes.active = n
			nodes_added.append( ( m, n ) )
	bpy.ops.object.select_all( action = 'DESELECT' )
	for ob in obs: ob.select_set( True ); ob.data.uv_layers.active = ob.data.uv_layers[ 'lightmap' ]
	bpy.context.view_layer.objects.active = obs[ 0 ]
	kw = dict( type = kind, margin = 4, use_clear = True, target = 'IMAGE_TEXTURES' )
	if pass_filter: kw[ 'pass_filter' ] = pass_filter
	bpy.ops.object.bake( **kw )
	for m, n in nodes_added: m.node_tree.nodes.remove( n )


def save_webp( image, path, quality = 88 ):

	os.makedirs( os.path.dirname( path ), exist_ok = True )
	image.filepath_raw = path
	image.file_format = 'WEBP'
	scene = bpy.context.scene
	scene.render.image_settings.file_format = 'WEBP'
	scene.render.image_settings.quality = quality
	image.save_render( path, scene = scene )


def bake_procedural( room, obs, size, samples, out_dir ):
	"""Bake every material the exporter cannot carry into a colour and a roughness atlas for this room, and swap them
	for one image material. Returns the swaps, to undo after export."""
	targets = [ ob for ob in obs if any( not is_simple( s.material ) for s in ob.material_slots ) ]
	if not targets: return []
	log( f'{ room }: baking { len( targets ) } object(s) with procedural materials' )
	col = bpy.data.images.new( f'{ room }_color', size, size, alpha = False ); col.colorspace_settings.name = 'sRGB'
	rough = bpy.data.images.new( f'{ room }_rough', size, size, alpha = False ); rough.colorspace_settings.name = 'Non-Color'
	bake( targets, col, 'DIFFUSE', samples, pass_filter = { 'COLOR' } )
	bake( targets, rough, 'ROUGHNESS', samples )
	save_webp( col, os.path.join( out_dir, 'baked', f'{ room }_color.webp' ) )
	save_webp( rough, os.path.join( out_dir, 'baked', f'{ room }_rough.webp' ) )
	m = bpy.data.materials.new( f'baked_{ room }' )
	m.use_nodes = True
	nt = m.node_tree
	bsdf = nt.nodes[ 'Principled BSDF' ]
	uvn = nt.nodes.new( 'ShaderNodeUVMap' ); uvn.uv_map = 'lightmap'
	ci = nt.nodes.new( 'ShaderNodeTexImage' ); ci.image = col
	ri = nt.nodes.new( 'ShaderNodeTexImage' ); ri.image = rough
	nt.links.new( uvn.outputs[ 'UV' ], ci.inputs[ 'Vector' ] ); nt.links.new( uvn.outputs[ 'UV' ], ri.inputs[ 'Vector' ] )
	nt.links.new( ci.outputs[ 'Color' ], bsdf.inputs[ 'Base Color' ] )
	sep = nt.nodes.new( 'ShaderNodeSeparateColor' ); nt.links.new( ri.outputs[ 'Color' ], sep.inputs[ 'Color' ] )
	nt.links.new( sep.outputs[ 'Red' ], bsdf.inputs[ 'Roughness' ] )
	swaps = []
	for ob in targets:
		for slot in ob.material_slots:
			if not is_simple( slot.material ):
				swaps.append( ( slot, slot.material ) ); slot.material = m
	return swaps


def export( a ):

	t0 = time.time()
	layout = json.load( open( LAYOUT ) )
	if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set( mode = 'OBJECT' )
	groups = rooms_of( layout )
	report = { 'rooms': {}, 'warnings': [] }
	all_swaps = []
	for room, obs in groups.items():
		if not obs: continue
		make_single_user( obs )
		lightmap_uv( obs )
		img = bpy.data.images.new( f'ao_{ room }', a[ 'ao' ], a[ 'ao' ], alpha = False ); img.colorspace_settings.name = 'Non-Color'
		log( f'{ room }: baking AO for { len( obs ) } object(s) at { a[ "ao" ] } px, { a[ "samples" ] } samples' )
		bake( obs, img, 'AO', a[ 'samples' ] )
		save_webp( img, os.path.join( a[ 'out' ], 'ao', f'{ room }.webp' ) )
		all_swaps += bake_procedural( room, obs, a[ 'ao' ], a[ 'samples' ], a[ 'out' ] )
		# the lightmap becomes the first UV set in the export; the others are dropped unless a texture needs them
		for ob in obs:
			uvs = ob.data.uv_layers
			uses_image = any( s.material and s.material.use_nodes and any( n.type == 'TEX_IMAGE' for n in s.material.node_tree.nodes ) and not s.material.name.startswith( 'baked_' ) for s in ob.material_slots )
			if not uses_image:
				# plain materials need no UVs of their own: the lightmap is the only set, TEXCOORD_0 in the .glb
				for uv in [ u for u in uvs if u.name != 'lightmap' ]: uvs.remove( uv )
				uvs.active = uvs[ 'lightmap' ]
				uvs[ 'lightmap' ].active_render = True
			# with image textures the object's own UVs stay first and the lightmap (made last) is TEXCOORD_1;
			# the game reads the AO from the second set on such meshes
		report[ 'rooms' ][ room ] = { 'objects': [ ob.name for ob in obs ], 'faces': sum( len( ob.data.polygons ) for ob in obs ) }

	# the export: collection SHIP only
	bpy.ops.object.select_all( action = 'DESELECT' )
	for ob in bpy.data.collections[ 'SHIP' ].all_objects: ob.select_set( ob.type == 'MESH' )
	path = os.path.join( a[ 'out' ], 'ship.glb' )
	bpy.ops.export_scene.gltf( filepath = path, export_format = 'GLB', use_selection = True, export_yup = True, export_apply = True,
		export_texcoords = True, export_normals = True, export_materials = 'EXPORT', export_image_format = 'WEBP',
		export_lights = False, export_cameras = False, export_extras = True )
	for slot, m in all_swaps: slot.material = m
	report[ 'glb_bytes' ] = os.path.getsize( path )
	report[ 'ao_bytes' ] = sum( os.path.getsize( os.path.join( a[ 'out' ], 'ao', f ) ) for f in os.listdir( os.path.join( a[ 'out' ], 'ao' ) ) )
	report[ 'seconds' ] = round( time.time() - t0, 1 )
	with open( os.path.join( a[ 'out' ], 'ship.report.json' ), 'w' ) as f: json.dump( report, f, indent = 1 )
	log( f'wrote { path }: { report[ "glb_bytes" ] / 1e6:.2f} MB, AO { report[ "ao_bytes" ] / 1e6:.2f} MB, in { report[ "seconds" ] } s' )


if __name__ == '__main__':
	export( args() )
