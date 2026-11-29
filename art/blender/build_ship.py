"""Build Triplet's ship in Blender from the game's own layout (art/layout.json), in the white sci-fi style of the
author's references: plated floors with blue kick panels, rack-panel walls with blue handrails, chamfered ceiling
edges with light strips, ribbed ceilings with light panels, dark bolted window frames and hatch-style doorways.

Run it in Blender 5.2 (Scripting tab: open this file, then Run Script), or from a shell:

    blender --background --python art/blender/build_ship.py -- --out art/ship_base.blend

It replaces everything in the open file with a fresh ship, so dress a *copy* of the file it writes, never the script's
output itself: run the script again whenever the game's layout changes, then bring your dressing across.

What it makes (the naming contract with game/src/art.js; art/README.md has the whole list):

  collection SHIP            the art the game loads; one object per room, <room>_static, every piece of that room
                             merged, one material slot per surface: walls, floor, ceiling, doors, windows, consoles,
                             furniture, and the plates and bezels the game's signs, clocks and gauges are mounted on
  collection GAME_MARKERS    wireframe stand-ins for what the game draws itself (screens, clocks, signs, the board,
                             the evidence cards, the lever, the reticle, spawn points). Never exported: they show where
                             your dressing must leave room. Keep them visible while you work.

Units are metres. Blender is z up; the game is y up with the bow along -z, so a game point (x, y, z) is (x, -z, y) here.
"""

import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector, Matrix

HERE = os.path.dirname( os.path.abspath( __file__ ) ) if '__file__' in globals() else os.path.join( os.getcwd(), 'art', 'blender' )
LAYOUT = os.path.join( HERE, '..', 'layout.json' )


def args():

	argv = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
	out = { 'out': None, 'render': None }
	for i, a in enumerate( argv ):
		if a == '--out': out[ 'out' ] = argv[ i + 1 ]
		if a == '--render': out[ 'render' ] = argv[ i + 1 ]
	return out


# ---------------------------------------------------------------- frames

def G( x, y, z ):
	"""A game point (y up, bow along -z) in Blender's frame (z up)."""
	return Vector( ( x, - z, y ) )


FACE_ANGLE = { '+z': 0.0, '-z': math.pi, '+x': math.pi / 2, '-x': - math.pi / 2 }


def game_rot_y( a ):
	"""three.js rotation.y by a, as a matrix acting on game coordinates."""
	c, s = math.cos( a ), math.sin( a )
	return Matrix( ( ( c, 0, s ), ( 0, 1, 0 ), ( - s, 0, c ) ) )


# ---------------------------------------------------------------- materials (plain values: they export to glTF as they are)

PALETTE = {
	'white_panel': dict( color = ( 0.80, 0.81, 0.82 ), rough = 0.42, metal = 0.0 ),
	'white_soft':  dict( color = ( 0.70, 0.71, 0.72 ), rough = 0.55, metal = 0.0 ),
	'seam':        dict( color = ( 0.16, 0.17, 0.18 ), rough = 0.7, metal = 0.0 ),
	'frame_alu':   dict( color = ( 0.62, 0.64, 0.66 ), rough = 0.32, metal = 0.75 ),
	'blue_rail':   dict( color = ( 0.04, 0.14, 0.42 ), rough = 0.3, metal = 0.25 ),
	'kick_blue':   dict( color = ( 0.16, 0.23, 0.33 ), rough = 0.45, metal = 0.35 ),
	'dark_frame':  dict( color = ( 0.035, 0.038, 0.042 ), rough = 0.45, metal = 0.4 ),
	'floor_plate': dict( color = ( 0.58, 0.60, 0.62 ), rough = 0.5, metal = 0.3 ),
	'bronze':      dict( color = ( 0.50, 0.33, 0.18 ), rough = 0.35, metal = 0.85 ),
	'gold_foil':   dict( color = ( 0.75, 0.52, 0.16 ), rough = 0.25, metal = 1.0 ),
	'hazard_yellow': dict( color = ( 0.80, 0.58, 0.05 ), rough = 0.5, metal = 0.0 ),
	'hazard_black':  dict( color = ( 0.03, 0.03, 0.03 ), rough = 0.6, metal = 0.0 ),
	'grille':      dict( color = ( 0.06, 0.07, 0.08 ), rough = 0.6, metal = 0.5 ),
	'light_strip': dict( color = ( 0.92, 0.95, 1.0 ), rough = 0.5, metal = 0.0, emit = 2.2 ),
	'light_panel': dict( color = ( 0.92, 0.95, 1.0 ), rough = 0.5, metal = 0.0, emit = 3.0 ),
	'ceiling_light': dict( color = ( 0.92, 0.95, 1.0 ), rough = 0.5, metal = 0.0, emit = 1.6 ),
	'indicator_green': dict( color = ( 0.2, 0.9, 0.4 ), rough = 0.4, metal = 0.0, emit = 3.0 ),
	'indicator_amber': dict( color = ( 1.0, 0.6, 0.1 ), rough = 0.4, metal = 0.0, emit = 3.0 ),
}
MAT_NAMES = list( PALETTE )


def make_materials():

	mats = {}
	for name, p in PALETTE.items():
		m = bpy.data.materials.get( name ) or bpy.data.materials.new( name )
		m.use_nodes = True
		bsdf = m.node_tree.nodes.get( 'Principled BSDF' )
		bsdf.inputs[ 'Base Color' ].default_value = ( *p[ 'color' ], 1 )
		bsdf.inputs[ 'Roughness' ].default_value = p[ 'rough' ]
		bsdf.inputs[ 'Metallic' ].default_value = p[ 'metal' ]
		if p.get( 'emit' ):
			bsdf.inputs[ 'Emission Color' ].default_value = ( *p[ 'color' ], 1 )
			bsdf.inputs[ 'Emission Strength' ].default_value = p[ 'emit' ]
		m.diffuse_color = ( *p[ 'color' ], 1 )
		mats[ name ] = m
	return mats


# ---------------------------------------------------------------- geometry: one bmesh per room

class Builder:
	"""Collects every piece of one room into a single bmesh, with a material index per face."""

	def __init__( self, name ):

		self.name = name
		self.bm = bmesh.new()

	def quad( self, pts, mat ):
		"""A single-sided quad from four Blender points (counter-clockwise seen from the front)."""
		vs = [ self.bm.verts.new( p ) for p in pts ]
		f = self.bm.faces.new( vs )
		f.material_index = MAT_NAMES.index( mat )
		return f

	def box_pts( self, c8, mat, bevel = 0.0 ):
		"""A box from its eight corners: 0-3 the bottom ring, 4-7 the top ring, in the same order."""
		vs = [ self.bm.verts.new( p ) for p in c8 ]
		idx = ( ( 0, 3, 2, 1 ), ( 4, 5, 6, 7 ), ( 0, 1, 5, 4 ), ( 1, 2, 6, 5 ), ( 2, 3, 7, 6 ), ( 3, 0, 4, 7 ) )
		faces = []
		for q in idx:
			f = self.bm.faces.new( [ vs[ i ] for i in q ] )
			f.material_index = MAT_NAMES.index( mat )
			faces.append( f )
		# make sure the normals point out of the box
		bmesh.ops.recalc_face_normals( self.bm, faces = faces )
		if bevel > 0:
			edges = list( { e for f in faces for e in f.edges } )
			bmesh.ops.bevel( self.bm, geom = edges, offset = bevel, segments = 1, affect = 'EDGES', profile = 0.5 )
		return faces

	def box( self, mn, mx, mat, bevel = 0.0 ):
		"""An axis-aligned box from two Blender corners."""
		x0, y0, z0 = mn; x1, y1, z1 = mx
		x0, x1 = min( x0, x1 ), max( x0, x1 ); y0, y1 = min( y0, y1 ), max( y0, y1 ); z0, z1 = min( z0, z1 ), max( z0, z1 )
		if x1 - x0 < 1e-4 or y1 - y0 < 1e-4 or z1 - z0 < 1e-4: return []
		c8 = [ ( x0, y0, z0 ), ( x1, y0, z0 ), ( x1, y1, z0 ), ( x0, y1, z0 ), ( x0, y0, z1 ), ( x1, y0, z1 ), ( x1, y1, z1 ), ( x0, y1, z1 ) ]
		return self.box_pts( [ Vector( p ) for p in c8 ], mat, bevel )

	def cylinder( self, center, axis, radius, depth, mat, segs = 16 ):
		"""A capped cylinder: its base at center, extending `depth` along the unit vector `axis`."""
		axis = Vector( axis ).normalized()
		t = axis.orthogonal().normalized(); b = axis.cross( t )
		ring0, ring1 = [], []
		for i in range( segs ):
			a = 2 * math.pi * i / segs
			p = center + ( t * math.cos( a ) + b * math.sin( a ) ) * radius
			ring0.append( self.bm.verts.new( p ) ); ring1.append( self.bm.verts.new( p + axis * depth ) )
		mi = MAT_NAMES.index( mat )
		for i in range( segs ):
			j = ( i + 1 ) % segs
			self.bm.faces.new( ( ring0[ i ], ring0[ j ], ring1[ j ], ring1[ i ] ) ).material_index = mi
		self.bm.faces.new( list( reversed( ring0 ) ) ).material_index = mi
		self.bm.faces.new( ring1 ).material_index = mi

	def finish( self, collection, mats ):

		bmesh.ops.remove_doubles( self.bm, verts = self.bm.verts, dist = 1e-5 )
		bmesh.ops.recalc_face_normals( self.bm, faces = self.bm.faces )
		me = bpy.data.meshes.new( self.name )
		self.bm.to_mesh( me )
		self.bm.free()
		for n in MAT_NAMES: me.materials.append( mats[ n ] )
		ob = bpy.data.objects.new( self.name, me )
		collection.objects.link( ob )
		# flat shading for the hard-surface look, with the small bevels catching the light
		for p in me.polygons: p.use_smooth = False
		return ob


# ---------------------------------------------------------------- a wall, as a 2D frame: u along the wall, v up, d into the room

class Wall:

	def __init__( self, room, side, off = 0.0 ):

		self.room, self.side, self.off = room, side, off   # off: how far in from the room's edge the wall's face is
		r = room
		self.yN, self.yS = - r[ 'zN' ], - r[ 'zS' ]
		if side in ( 'n', 's' ): self.u0, self.u1 = r[ 'x0' ], r[ 'x1' ]
		else: self.u0, self.u1 = r[ 'zN' ], r[ 'zS' ]
		self.h = r[ 'h' ]
		self.keepout = []   # (u0, u1, v0, v1): something hangs or stands here; no handrails or panel details

	def blocked( self, u0, u1, v0, v1 ):
		return any( u0 < k[ 1 ] and u1 > k[ 0 ] and v0 < k[ 3 ] and v1 > k[ 2 ] for k in self.keepout )

	def P( self, u, v, d ):
		"""Wall coordinates to a Blender point. u is the game coordinate along the wall (x for n/s walls, z for e/w)."""
		r = self.room
		d += self.off
		if self.side == 'n': return Vector( ( u, self.yN - d, v ) )
		if self.side == 's': return Vector( ( u, self.yS + d, v ) )
		if self.side == 'w': return Vector( ( r[ 'x0' ] + d, - u, v ) )
		return Vector( ( r[ 'x1' ] - d, - u, v ) )

	def box( self, B, u0, u1, v0, v1, d0, d1, mat, bevel = 0.0 ):
		a, b = self.P( u0, v0, d0 ), self.P( u1, v1, d1 )
		return B.box( a, b, mat, bevel )

	def quad( self, B, p0, p1, p2, p3, mat ):
		"""A quad from four (u, v, d) points; it is turned to face into the room."""
		pts = [ self.P( *p ) for p in ( p0, p1, p2, p3 ) ]
		n = ( pts[ 1 ] - pts[ 0 ] ).cross( pts[ 3 ] - pts[ 0 ] )
		inward = self.P( 0, 0, 1 ) - self.P( 0, 0, 0 )
		if n.dot( inward ) < 0: pts = list( reversed( pts ) )
		return B.quad( pts, mat )

	@property
	def normal( self ):
		return ( self.P( 0, 0, 1 ) - self.P( 0, 0, 0 ) ).normalized()


def rand( seed ):
	"""A small repeatable generator, so the same layout always gives the same detail."""
	state = [ seed & 0x7fffffff or 1 ]
	def r():
		state[ 0 ] = ( state[ 0 ] * 16807 ) % 2147483647
		return state[ 0 ] / 2147483647
	return r


# ---------------------------------------------------------------- the pieces of the style

CHAMFER = 0.38      # the 45° panel where the wall meets the ceiling
KICK_H, KICK_D = 0.26, 0.24   # the slanted kick panel where the floor meets the wall
POST = 0.035        # half width of a rack post
BAY = 1.1           # rack bay width, roughly


def spans( wall, openings, pad = 0.16 ):
	"""The stretches of a wall between its openings, each opening widened by its frame."""
	cuts = sorted( ( o[ 'at' ] - o[ 'w' ] / 2 - pad, o[ 'at' ] + o[ 'w' ] / 2 + pad ) for o in openings )
	out, a = [], wall.u0 + 0.2
	for c0, c1 in cuts:
		if c0 > a: out.append( ( a, c0 ) )
		a = max( a, c1 )
	if wall.u1 - 0.2 > a: out.append( ( a, wall.u1 - 0.2 ) )
	return out


def rack_bays( B, wall, u0, u1, v0, v1, r, rails = True ):
	"""A run of rack bays: posts, inset white panels, details, and blue handrails on every other post."""
	n = max( 1, round( ( u1 - u0 ) / BAY ) )
	step = ( u1 - u0 ) / n
	for i in range( n + 1 ):
		u = u0 + i * step
		wall.box( B, u - POST, u + POST, v0, v1, 0, 0.055, 'frame_alu', 0.006 )
		if rails and i % 2 == 1 and v1 - v0 > 1.2 and not wall.blocked( u - 0.1, u + 0.15, 0.9, 1.8 ):
			# the ISS-style handrail: a blue bar on two standoffs, beside the post
			ur = u + POST + 0.05
			wall.box( B, ur - 0.018, ur + 0.018, 0.95, 1.75, 0.10, 0.135, 'blue_rail', 0.008 )
			for v in ( 1.0, 1.7 ): wall.box( B, ur - 0.012, ur + 0.012, v - 0.015, v + 0.015, 0.0, 0.10, 'frame_alu' )
	for i in range( n ):
		a, b = u0 + i * step + POST + 0.012, u0 + ( i + 1 ) * step - POST - 0.012
		if b - a < 0.15: continue
		mid = v0 + ( v1 - v0 ) * 0.52
		halves = [ ( v0 + 0.03, mid - 0.02 ), ( mid + 0.02, v1 - 0.03 ) ] if v1 - v0 > 1.0 else [ ( v0 + 0.03, v1 - 0.03 ) ]
		for ( pv0, pv1 ) in halves:
			wall.box( B, a, b, pv0, pv1, 0, 0.032, 'white_panel', 0.01 )
			if not wall.blocked( a, b, pv0, pv1 ): panel_detail( B, wall, a, b, pv0, pv1, r )
			else: r(); r()   # keep the same detail on the other panels whatever hangs here


def panel_detail( B, wall, a, b, v0, v1, r ):
	"""Something on a panel now and then: a round cover, a row of switches, a vent or an indicator strip."""
	k = r()
	cu, cv = ( a + b ) / 2, ( v0 + v1 ) / 2
	w, h = b - a, v1 - v0
	if k < 0.22 and min( w, h ) > 0.42:
		rad = min( w, h ) * 0.32
		B.cylinder( wall.P( cu, cv, 0.032 ), wall.normal, rad, 0.012, 'white_soft', 24 )
		B.cylinder( wall.P( cu, cv, 0.044 ), wall.normal, rad * 0.18, 0.018, 'frame_alu', 12 )
		for ang in ( 0.6, 2.2, 3.8, 5.4 ):
			B.cylinder( wall.P( cu + math.cos( ang ) * rad * 0.82, cv + math.sin( ang ) * rad * 0.82, 0.044 ), wall.normal, 0.012, 0.008, 'frame_alu', 8 )
	elif k < 0.45 and w > 0.35 and h > 0.25:
		rows = 1 if h < 0.5 else 2
		for j in range( rows ):
			vv = cv + ( j - ( rows - 1 ) / 2 ) * 0.12
			nsw = int( ( w - 0.12 ) / 0.075 )
			for s in range( max( 0, nsw ) ):
				uu = a + 0.06 + s * 0.075 + 0.0375
				wall.box( B, uu - 0.022, uu + 0.022, vv - 0.03, vv + 0.03, 0.032, 0.055, 'seam' if s % 3 else 'frame_alu', 0.004 )
			wall.box( B, a + 0.05, a + 0.08, vv + 0.045, vv + 0.06, 0.032, 0.04, 'indicator_green' if j == 0 else 'indicator_amber' )
	elif k < 0.62 and w > 0.3 and h > 0.3:
		gw, gh = w * 0.55, min( h * 0.45, 0.3 )
		wall.box( B, cu - gw / 2, cu + gw / 2, cv - gh / 2, cv + gh / 2, 0.032, 0.036, 'grille', 0.004 )
		for s in range( int( gh / 0.03 ) ):
			vv = cv - gh / 2 + 0.015 + s * 0.03
			wall.box( B, cu - gw / 2 + 0.02, cu + gw / 2 - 0.02, vv - 0.004, vv + 0.004, 0.036, 0.042, 'frame_alu' )
	elif k < 0.75 and w > 0.3:
		wall.box( B, a + 0.05, b - 0.05, v1 - 0.09, v1 - 0.06, 0.032, 0.038, 'seam' )
	# a few placard-sized labels, as real racks have
	if r() < 0.35 and w > 0.3 and h > 0.2:
		wall.box( B, a + 0.04, a + 0.16, v0 + 0.05, v0 + 0.09, 0.032, 0.036, 'blue_rail' if r() < 0.5 else 'white_soft' )


def wall_structure( B, wall, openings, r ):
	"""Everything on one wall: the backing, kick panel, rack bays, chamfer and its light strip, and the openings."""
	h = wall.h
	top = h - CHAMFER
	# the backing: dark, so the gaps between panels read as seams; open where the doors and windows are
	a = wall.u0
	for o in sorted( openings, key = lambda o: o[ 'at' ] ):
		g0, g1 = o[ 'at' ] - o[ 'w' ] / 2, o[ 'at' ] + o[ 'w' ] / 2
		wall.box( B, a, g0, 0, h, - 0.02, 0.0, 'seam' )
		if o[ 'y0' ] > 0.01: wall.box( B, g0, g1, 0, o[ 'y0' ], - 0.02, 0.0, 'seam' )
		wall.box( B, g0, g1, o[ 'y1' ], h, - 0.02, 0.0, 'seam' )
		a = g1
	wall.box( B, a, wall.u1, 0, h, - 0.02, 0.0, 'seam' )
	for ( a, b ) in spans( wall, openings ):
		# the slanted kick panel along the floor, with vent grilles
		wall.quad( B, ( a, 0.0, KICK_D ), ( b, 0.0, KICK_D ), ( b, KICK_H, 0.01 ), ( a, KICK_H, 0.01 ), 'kick_blue' )
		n = max( 1, int( ( b - a ) / 1.4 ) )
		for i in range( n ):
			c = a + ( i + 0.5 ) * ( b - a ) / n
			wall.quad( B, ( c - 0.25, 0.06, KICK_D * 0.77 + 0.004 ), ( c + 0.25, 0.06, KICK_D * 0.77 + 0.004 ), ( c + 0.25, 0.18, KICK_D * 0.31 + 0.004 ), ( c - 0.25, 0.18, KICK_D * 0.31 + 0.004 ), 'grille' )
		rack_bays( B, wall, a, b, KICK_H + 0.04, top - 0.04, r )
	# the chamfer to the ceiling, along the whole wall, with its light strip
	wall.quad( B, ( wall.u0, top, 0.0 ), ( wall.u1, top, 0.0 ), ( wall.u1, h, CHAMFER ), ( wall.u0, h, CHAMFER ), 'white_panel' )
	f = 0.5
	wall.quad( B, ( wall.u0 + 0.3, top + CHAMFER * f - 0.035, CHAMFER * f - 0.035 + 0.006 ), ( wall.u1 - 0.3, top + CHAMFER * f - 0.035, CHAMFER * f - 0.035 + 0.006 ),
	           ( wall.u1 - 0.3, top + CHAMFER * f + 0.035, CHAMFER * f + 0.035 + 0.006 ), ( wall.u0 + 0.3, top + CHAMFER * f + 0.035, CHAMFER * f + 0.035 + 0.006 ), 'light_strip' )
	for o in openings:
		if o[ 'y0' ] > 0.01: window_frame( B, wall, o, r )
		else: door_frame( B, wall, o )


def door_frame( B, wall, o ):
	"""A hatch-style doorway: a thick white frame with cut corners, bronze brackets and a dark reveal."""
	u0, u1, top = o[ 'at' ] - o[ 'w' ] / 2, o[ 'at' ] + o[ 'w' ] / 2, o[ 'y1' ]
	t, depth = 0.14, 0.12
	# reveal through the wall's thickness (on a wall shared with the next room, to the middle: that room does the rest)
	rd = - ( wall.off or 0.22 )
	wall.box( B, u0 - 0.01, u0, 0, top, rd, 0.0, 'frame_alu' )
	wall.box( B, u1, u1 + 0.01, 0, top, rd, 0.0, 'frame_alu' )
	wall.box( B, u0, u1, top, top + 0.01, rd, 0.0, 'frame_alu' )
	# the frame
	wall.box( B, u0 - t, u0, 0, top + t, 0, depth, 'white_panel', 0.012 )
	wall.box( B, u1, u1 + t, 0, top + t, 0, depth, 'white_panel', 0.012 )
	wall.box( B, u0, u1, top, top + t, 0, depth, 'white_panel', 0.012 )
	# cut corners inside the top of the opening
	for s in ( - 1, 1 ):
		uc = u0 if s < 0 else u1
		c = 0.16
		wall.quad( B, ( uc, top - c, depth ), ( uc - s * c, top, depth ), ( uc - s * c, top, 0.0 ), ( uc, top - c, 0.0 ), 'white_soft' )
		# bronze brackets at the frame's corners
		ub = uc + s * t / 2
		wall.box( B, ub - 0.05, ub + 0.05, top + t - 0.11, top + t + 0.02, depth, depth + 0.035, 'bronze', 0.008 )
		wall.box( B, ub - 0.05, ub + 0.05, 0.0, 0.12, depth, depth + 0.035, 'bronze', 0.008 )
	# a hazard edge on the threshold
	for i in range( int( ( u1 - u0 ) / 0.1 ) ):
		uu = u0 + i * 0.1
		wall.box( B, uu, uu + 0.1, 0.0, 0.008, rd, 0.0, 'hazard_yellow' if i % 2 == 0 else 'hazard_black' )
	# the panel over the door, up to the chamfer
	ht = wall.h - CHAMFER
	if ht - ( top + t ) > 0.05:
		wall.box( B, u0 - t, u1 + t, top + t + 0.02, ht - 0.02, 0, 0.03, 'white_panel', 0.008 )


def window_frame( B, wall, o, r ):
	"""A dark, bolted frame round a window (the Cupola's), with panels above and below it."""
	u0, u1, y0, y1 = o[ 'at' ] - o[ 'w' ] / 2, o[ 'at' ] + o[ 'w' ] / 2, o[ 'y0' ], o[ 'y1' ]
	t, depth = 0.16, 0.10
	# the reveal through the wall
	wall.box( B, u0 - 0.01, u0, y0, y1, - 0.22, 0.0, 'dark_frame' )
	wall.box( B, u1, u1 + 0.01, y0, y1, - 0.22, 0.0, 'dark_frame' )
	wall.box( B, u0, u1, y1, y1 + 0.01, - 0.22, 0.0, 'dark_frame' )
	wall.box( B, u0, u1, y0 - 0.01, y0, - 0.22, 0.0, 'dark_frame' )
	# the frame ring, thick and dark
	wall.box( B, u0 - t, u0, y0 - t, y1 + t, 0, depth, 'dark_frame', 0.015 )
	wall.box( B, u1, u1 + t, y0 - t, y1 + t, 0, depth, 'dark_frame', 0.015 )
	wall.box( B, u0, u1, y1, y1 + t, 0, depth, 'dark_frame', 0.015 )
	wall.box( B, u0, u1, y0 - t, y0, 0, depth, 'dark_frame', 0.015 )
	# an inner lip
	wall.box( B, u0 + 0.0, u1 - 0.0, y0, y0 + 0.025, 0.0, depth + 0.02, 'frame_alu', 0.005 )
	# bolts all round
	for ( a, b, v ) in ( ( u0 - t / 2, u1 + t / 2, y0 - t / 2 ), ( u0 - t / 2, u1 + t / 2, y1 + t / 2 ) ):
		n = int( ( b - a ) / 0.18 )
		for i in range( n + 1 ): B.cylinder( wall.P( a + i * ( b - a ) / n, v, depth ), wall.normal, 0.014, 0.012, 'frame_alu', 8 )
	for uu in ( u0 - t / 2, u1 + t / 2 ):
		n = int( ( y1 - y0 ) / 0.18 )
		for i in range( 1, n ): B.cylinder( wall.P( uu, y0 + i * ( y1 - y0 ) / n, depth ), wall.normal, 0.014, 0.012, 'frame_alu', 8 )
	# a placard and a handhold under it
	wall.box( B, o[ 'at' ] - 0.12, o[ 'at' ] + 0.12, y0 - t - 0.06, y0 - t - 0.02, depth - 0.03, depth - 0.01, 'white_soft' )
	wall.box( B, u0 + 0.2, u1 - 0.2, y0 - t - 0.16, y0 - t - 0.13, 0.06, 0.1, 'blue_rail', 0.006 )
	for uu in ( u0 + 0.25, u1 - 0.25 ): wall.box( B, uu - 0.012, uu + 0.012, y0 - t - 0.16, y0 - t - 0.13, 0.0, 0.06, 'frame_alu' )
	# panels below and above, between the kick panel and the chamfer
	if y0 - t - 0.2 > KICK_H + 0.1:
		rack_bays( B, wall, u0 - t, u1 + t, KICK_H + 0.04, y0 - t - 0.2, r, rails = False )
		wall.quad( B, ( u0 - t, 0.0, KICK_D ), ( u1 + t, 0.0, KICK_D ), ( u1 + t, KICK_H, 0.01 ), ( u0 - t, KICK_H, 0.01 ), 'kick_blue' )
	ht = wall.h - CHAMFER
	if ht - ( y1 + t ) > 0.08:
		wall.box( B, u0 - t, u1 + t, y1 + t + 0.02, ht - 0.02, 0, 0.03, 'white_panel', 0.008 )


def floor_and_ceiling( B, room, lights, r, off ):
	"""off: how far in each wall's face is ('n', 's', 'e', 'w'), for the ceiling's bays and the corner columns."""

	x0, x1, yS, yN, h = room[ 'x0' ], room[ 'x1' ], - room[ 'zS' ], - room[ 'zN' ], room[ 'h' ]
	# floor: a dark base and beveled plates with seams
	B.box( ( x0, yS, - 0.06 ), ( x1, yN, - 0.03 ), 'seam' )
	nx, ny = max( 1, round( ( x1 - x0 ) / 1.2 ) ), max( 1, round( ( yN - yS ) / 1.2 ) )
	sx, sy = ( x1 - x0 ) / nx, ( yN - yS ) / ny
	for i in range( nx ):
		for j in range( ny ):
			a, b = x0 + i * sx + 0.008, x0 + ( i + 1 ) * sx - 0.008
			c, d = yS + j * sy + 0.008, yS + ( j + 1 ) * sy - 0.008
			B.box( ( a, c, - 0.03 ), ( b, d, 0.0 ), 'floor_plate', 0.006 )
			# now and then a flush handle and an ISS-style blue tape marker
			if r() < 0.3: B.box( ( a + sx * 0.4, c + 0.08, - 0.004 ), ( a + sx * 0.6, c + 0.11, 0.002 ), 'seam' )
			if r() < 0.25: B.box( ( a + 0.1, d - 0.16, 0.0 ), ( a + 0.22, d - 0.12, 0.002 ), 'blue_rail' )
	# ceiling: a backing, ribs across the room, panels, and the light panels where the game's lights are
	B.box( ( x0, yS, h ), ( x1, yN, h + 0.03 ), 'seam' )
	ix0, ix1, iy0, iy1 = x0 + off[ 'w' ] + CHAMFER, x1 - off[ 'e' ] - CHAMFER, yS + off[ 's' ] + CHAMFER, yN - off[ 'n' ] - CHAMFER
	long_y = ( iy1 - iy0 ) >= ( ix1 - ix0 )
	n = max( 1, round( ( ( iy1 - iy0 ) if long_y else ( ix1 - ix0 ) ) / 1.4 ) )
	for i in range( n + 1 ):
		if long_y:
			y = iy0 + i * ( iy1 - iy0 ) / n
			B.box( ( ix0, y - 0.06, h - 0.1 ), ( ix1, y + 0.06, h ), 'white_panel', 0.01 )
		else:
			x = ix0 + i * ( ix1 - ix0 ) / n
			B.box( ( x - 0.06, iy0, h - 0.1 ), ( x + 0.06, iy1, h ), 'white_panel', 0.01 )
	# the bays between the ribs: a white panel, and in each a recessed light panel, as in the references' ceilings
	# (left out where one of the game's own light panels already is)
	game_lights = [ ( L[ 'x' ], - L[ 'z' ], L[ 'size' ][ 0 ] / 2 + 0.15, L[ 'size' ][ 1 ] / 2 + 0.15 ) for L in lights ]
	clash = lambda x0_, x1_, y0_, y1_: any( x0_ < gx + hw and x1_ > gx - hw and y0_ < gy + hd and y1_ > gy - hd for ( gx, gy, hw, hd ) in game_lights )
	for i in range( n ):
		if long_y:
			a, b = iy0 + i * ( iy1 - iy0 ) / n + 0.07, iy0 + ( i + 1 ) * ( iy1 - iy0 ) / n - 0.07
			B.box( ( ix0 + 0.02, a, h - 0.04 ), ( ix1 - 0.02, b, h ), 'white_panel', 0.008 )
			cx_, half_w, half_l = ( ix0 + ix1 ) / 2, ( ix1 - ix0 ) * 0.2, ( b - a ) * 0.32
			lx0, lx1, ly0, ly1 = cx_ - half_w, cx_ + half_w, ( a + b ) / 2 - half_l, ( a + b ) / 2 + half_l
		else:
			a, b = ix0 + i * ( ix1 - ix0 ) / n + 0.07, ix0 + ( i + 1 ) * ( ix1 - ix0 ) / n - 0.07
			B.box( ( a, iy0 + 0.02, h - 0.04 ), ( b, iy1 - 0.02, h ), 'white_panel', 0.008 )
			cy_, half_w, half_l = ( iy0 + iy1 ) / 2, ( iy1 - iy0 ) * 0.2, ( b - a ) * 0.32
			lx0, lx1, ly0, ly1 = ( a + b ) / 2 - half_l, ( a + b ) / 2 + half_l, cy_ - half_w, cy_ + half_w
		if not clash( lx0, lx1, ly0, ly1 ):
			B.box( ( lx0 - 0.04, ly0 - 0.04, h - 0.05 ), ( lx1 + 0.04, ly1 + 0.04, h - 0.04 ), 'frame_alu', 0.004 )
			B.box( ( lx0, ly0, h - 0.055 ), ( lx1, ly1, h - 0.05 ), 'ceiling_light' )
	for L in lights:
		cx, cy = L[ 'x' ], - L[ 'z' ]
		w, d = L[ 'size' ]
		B.box( ( cx - w / 2 - 0.05, cy - d / 2 - 0.05, h - 0.075 ), ( cx + w / 2 + 0.05, cy + d / 2 + 0.05, h - 0.04 ), 'frame_alu', 0.006 )
		B.box( ( cx - w / 2, cy - d / 2, h - 0.085 ), ( cx + w / 2, cy + d / 2, h - 0.07 ), 'light_panel' )
	# corner columns
	cx0, cx1, cyS, cyN = x0 + off[ 'w' ], x1 - off[ 'e' ], yS + off[ 's' ], yN - off[ 'n' ]
	for ( cx, cy, sx_, sy_ ) in ( ( cx0, cyS, 1, 1 ), ( cx1, cyS, - 1, 1 ), ( cx0, cyN, 1, - 1 ), ( cx1, cyN, - 1, - 1 ) ):
		B.box( ( cx, cy, 0 ), ( cx + sx_ * 0.2, cy + sy_ * 0.2, h ), 'white_panel', 0.015 )


# ---------------------------------------------------------------- what hangs on or stands against each wall

SIDE_FACE = { 'n': '+z', 's': '-z', 'w': '+x', 'e': '-x' }   # the way an item on that wall faces


def keepouts( room, side, layout, reach = 0.45 ):
	"""Rectangles (u0, u1, v0, v1) on a wall where the game hangs something (board, clocks, signs, the gauge) or where
	furniture and consoles stand against it: no handrails or panel details there."""
	plane = { 'n': ( 'z', room[ 'zN' ] ), 's': ( 'z', room[ 'zS' ] ), 'w': ( 'x', room[ 'x0' ] ), 'e': ( 'x', room[ 'x1' ] ) }[ side ]
	axis, at = plane
	ua = 'x' if axis == 'z' else 'z'
	inside = lambda p: room[ 'x0' ] - 0.3 <= p[ 0 ] <= room[ 'x1' ] + 0.3 and room[ 'zN' ] - 0.3 <= p[ 2 ] <= room[ 'zS' ] + 0.3
	near = lambda p: abs( ( p[ 2 ] if axis == 'z' else p[ 0 ] ) - at ) < reach
	U = lambda p: p[ 0 ] if ua == 'x' else p[ 2 ]
	out = []
	for k in ( 'clocks', 'signs', 'wallThings' ):
		for it in layout[ k ]:
			p = it[ 'pos' ]
			if it[ 'face' ] == SIDE_FACE[ side ] and inside( p ) and near( p ):
				out.append( ( U( p ) - it[ 'w' ] / 2 - 0.08, U( p ) + it[ 'w' ] / 2 + 0.08, p[ 1 ] - it[ 'h' ] / 2 - 0.08, p[ 1 ] + it[ 'h' ] / 2 + 0.08 ) )
	for t in layout[ 'terminals' ]:
		p = t[ 'pos' ]
		if inside( p ) and abs( ( p[ 2 ] if axis == 'z' else p[ 0 ] ) - at ) < 0.75:
			out.append( ( U( p ) - 0.45, U( p ) + 0.45, 0.0, 1.65 ) )
	for pr in layout[ 'props' ]:
		for b in pr[ 'boxes' ]:
			( x0, y0, z0 ), ( x1, y1, z1 ) = b[ 'min' ], b[ 'max' ]
			c = ( ( x0 + x1 ) / 2, 0, ( z0 + z1 ) / 2 )
			lo, hi = ( z0, z1 ) if axis == 'z' else ( x0, x1 )
			if inside( c ) and min( abs( lo - at ), abs( hi - at ) ) < 0.15:
				ua0, ua1 = ( x0, x1 ) if ua == 'x' else ( z0, z1 )
				out.append( ( ua0 - 0.1, ua1 + 0.1, y0, y1 + 0.45 ) )
	return out


# ---------------------------------------------------------------- consoles and furniture

def console( B, t ):
	"""A console in the style: a white cabinet, a dark screen bezel where the game draws its screen, a keyboard ledge."""
	px, py, pz = t[ 'pos' ]
	R = game_rot_y( FACE_ANGLE[ t[ 'face' ] ] )
	base = Vector( ( px, py, pz ) )
	tilt = t[ 'screen' ][ 'tilt' ]

	def P( lx, ly, lz, rx = 0.0, about = ( 0, 0, 0 ) ):
		"""A point in the console's own frame (game axes: y up, +z toward the student), tilted about x by rx round
		`about`, to a Blender point."""
		v = Vector( ( lx, ly, lz ) ) - Vector( about )
		if rx: v = Matrix.Rotation( rx, 3, 'X' ) @ v
		v = v + Vector( about )
		w = R @ v + base
		return G( w.x, w.y, w.z )

	def obox( cx, cy, cz, sx, sy, sz, mat, rx = 0.0, bevel = 0.0 ):
		hx, hy, hz = sx / 2, sy / 2, sz / 2
		about = ( cx, cy, cz )
		c = [ ( cx - hx, cy - hy, cz - hz ), ( cx + hx, cy - hy, cz - hz ), ( cx + hx, cy - hy, cz + hz ), ( cx - hx, cy - hy, cz + hz ),
		      ( cx - hx, cy + hy, cz - hz ), ( cx + hx, cy + hy, cz - hz ), ( cx + hx, cy + hy, cz + hz ), ( cx - hx, cy + hy, cz + hz ) ]
		return B.box_pts( [ P( *p, rx = rx, about = about ) for p in c ], mat, bevel )

	# the cabinet, its kick recess and front panels
	obox( 0, 0.07, -0.01, 0.62, 0.14, 0.38, 'seam' )
	obox( 0, 0.53, 0, 0.7, 0.8, 0.45, 'white_panel', bevel = 0.015 )
	obox( 0, 0.5, 0.228, 0.56, 0.5, 0.01, 'white_soft', bevel = 0.004 )
	obox( 0.2, 0.62, 0.236, 0.08, 0.02, 0.012, 'frame_alu' )
	# the keyboard ledge
	obox( 0, 0.95, 0.06, 0.74, 0.05, 0.42, 'dark_frame', rx = - 0.12, bevel = 0.008 )
	for i in range( 6 ):
		obox( -0.25 + i * 0.1, 0.978, 0.17, 0.07, 0.01, 0.05, 'seam', rx = - 0.12 )
	obox( 0.29, 0.98, 0.17, 0.02, 0.01, 0.02, 'indicator_green', rx = - 0.12 )
	# the neck and the screen housing: the bezel's front sits just behind the game's screen plane
	obox( 0, 1.0, -0.12, 0.16, 0.18, 0.08, 'frame_alu', bevel = 0.006 )
	sy, sz = t[ 'screen' ][ 'y' ], 0.02
	obox( 0, sy, sz - 0.07, 0.74, 0.52, 0.1, 'white_panel', rx = tilt, bevel = 0.015 )
	obox( 0, sy, sz, 0.66, 0.44, 0.06, 'dark_frame', rx = tilt, bevel = 0.006 )


def cone( B, base, axis, r0, r1, depth, mat, segs = 20 ):
	"""A cone or frustum: radius r0 at base, r1 at base + axis * depth (both Blender points/vectors)."""
	axis = Vector( axis ).normalized()
	t = axis.orthogonal().normalized(); b = axis.cross( t )
	mi = MAT_NAMES.index( mat )
	ring = lambda c, r: [ B.bm.verts.new( c + ( t * math.cos( 2 * math.pi * i / segs ) + b * math.sin( 2 * math.pi * i / segs ) ) * r ) for i in range( segs ) ]
	ra, rb = ring( base, r0 ), ring( base + axis * depth, r1 )
	for i in range( segs ):
		j = ( i + 1 ) % segs
		B.bm.faces.new( ( ra[ i ], ra[ j ], rb[ j ], rb[ i ] ) ).material_index = mi
	if r0 > 1e-4: B.bm.faces.new( list( reversed( ra ) ) ).material_index = mi
	if r1 > 1e-4: B.bm.faces.new( rb ).material_index = mi


def cradle_probe( B, name, x0, x1, y, cz ):
	"""The three probes of the probe bay, lying along x across their cradles: the plume probe with a collector funnel
	at its nose (Stop 2), the drop probe with a drill (Stop 3), the beacon with a strobe dome and a polystyrene film
	panel (Stop 5)."""
	X = ( 1, 0, 0 )
	if name == 'cradle_beacon':
		# shorter and squat: a body, a dome that flashes green, an antenna, and the film panel on its side
		B.cylinder( G( x0 + 0.2, y, cz ), X, 0.16, x1 - x0 - 0.5, 'white_panel', 20 )
		B.cylinder( G( x0 + 0.35, y, cz ), X, 0.165, 0.3, 'gold_foil', 20 )
		cone( B, G( x1 - 0.3, y, cz ), X, 0.16, 0.1, 0.08, 'frame_alu' )
		cone( B, G( x1 - 0.22, y, cz ), X, 0.1, 0.0, 0.1, 'indicator_green', 16 )
		B.box( G( x0 + 0.75, y + 0.1, cz - 0.16 ), G( x0 + 1.0, y + 0.3, cz - 0.11 ), 'frame_alu', 0.004 )
		B.box( G( x0 + 0.77, y + 0.12, cz - 0.11 ), G( x0 + 0.98, y + 0.28, cz - 0.105 ), 'grille' )
		B.cylinder( G( x0 + 0.5, y + 0.16, cz ), ( 0, 0, 1 ), 0.008, 0.35, 'frame_alu', 6 )
		return
	B.cylinder( G( x0 + 0.08, y, cz ), X, 0.17, x1 - x0 - 0.36, 'white_panel', 20 )
	B.cylinder( G( ( x0 + x1 ) / 2 - 0.22, y, cz ), X, 0.175, 0.44, 'gold_foil', 20 )
	B.cylinder( G( x0 + 0.04, y, cz ), X, 0.1, 0.04, 'dark_frame', 12 )   # the engine at the back
	if name == 'cradle_plume':
		# a funnel opening forward into the collector, ringed with a grille
		cone( B, G( x1 - 0.28, y, cz ), X, 0.17, 0.13, 0.1, 'frame_alu' )
		cone( B, G( x1 - 0.18, y, cz ), X, 0.13, 0.19, 0.1, 'frame_alu' )
		B.cylinder( G( x1 - 0.081, y, cz ), X, 0.17, 0.004, 'grille', 20 )
		for k in range( 4 ):
			a = k * math.pi / 2 + math.pi / 4
			B.box( G( x0 + 0.1, y + 0.17 * math.sin( a ) - 0.012, cz + 0.17 * math.cos( a ) - 0.012 ), G( x0 + 0.32, y + ( 0.17 + 0.08 ) * math.sin( a ) + 0.012, cz + ( 0.17 + 0.08 ) * math.cos( a ) + 0.012 ), 'blue_rail', 0.004 )
	else:
		# a drill bit at the nose, and three folded legs
		cone( B, G( x1 - 0.28, y, cz ), X, 0.17, 0.07, 0.12, 'frame_alu' )
		cone( B, G( x1 - 0.16, y, cz ), X, 0.045, 0.0, 0.16, 'dark_frame', 12 )
		for k in range( 3 ):
			B.cylinder( G( x1 - 0.15 + k * 0.045, y, cz ), X, 0.05 - k * 0.012, 0.012, 'frame_alu', 12 )
		for k in range( 3 ):
			a = k * 2 * math.pi / 3 + 0.3
			B.box( G( x0 + 0.15, y + 0.175 * math.sin( a ) - 0.015, cz + 0.175 * math.cos( a ) - 0.015 ), G( x0 + 0.62, y + 0.175 * math.sin( a ) + 0.015, cz + 0.175 * math.cos( a ) + 0.015 ), 'dark_frame', 0.004 )


def props( B_of, layout ):
	"""Furniture, each built round the game's own boxes so the walls the player bumps into stay where they are."""
	P = { p[ 'name' ]: p for p in layout[ 'props' ] }

	def bb( name, i = 0 ):
		b = P[ name ][ 'boxes' ][ i ]
		( x0, y0, z0 ), ( x1, y1, z1 ) = b[ 'min' ], b[ 'max' ]
		return x0, x1, y0, y1, z0, z1

	# the throttle pedestal (bridge)
	B = B_of( 'bridge' )
	x0, x1, y0, y1, z0, z1 = bb( 'throttle_pedestal' )
	B.box( G( x0 + 0.04, 0, z0 + 0.04 ), G( x1 - 0.04, 0.12, z1 - 0.04 ), 'seam' )
	B.box( G( x0, 0.12, z0 ), G( x1, y1 - 0.05, z1 ), 'white_panel', 0.02 )
	B.box( G( x0 - 0.02, y1 - 0.05, z0 - 0.02 ), G( x1 + 0.02, y1, z1 + 0.02 ), 'dark_frame', 0.01 )
	B.box( G( - 0.05, y1, - 14.5 ), G( 0.05, y1 + 0.006, - 14.14 ), 'seam' )      # the lever's slot
	for k, xx in enumerate( ( - 0.22, 0.22 ) ): B.box( G( xx - 0.03, y1, - 14.2 ), G( xx + 0.03, y1 + 0.01, - 14.15 ), 'indicator_green' if k else 'indicator_amber' )
	B.box( G( x0 + 0.06, 0.3, z1 ), G( x1 - 0.06, 0.6, z1 + 0.01 ), 'white_soft', 0.004 )

	# the lab bench: a white cabinet with drawers and a dark worktop
	B = B_of( 'lab' )
	x0, x1, y0, y1, z0, z1 = bb( 'bench' )
	B.box( G( x0 + 0.05, 0, z0 + 0.05 ), G( x1 - 0.05, 0.1, z1 - 0.05 ), 'seam' )
	B.box( G( x0, 0.1, z0 ), G( x1, y1, z1 ), 'white_panel', 0.02 )
	t0 = bb( 'bench', 1 )
	B.box( G( t0[ 0 ], t0[ 2 ], t0[ 4 ] ), G( t0[ 1 ], t0[ 3 ], t0[ 5 ] ), 'dark_frame', 0.008 )
	for side_z, sgn in ( ( z0, - 1 ), ( z1, 1 ) ):
		for i in range( 3 ):
			xa = x0 + 0.08 + i * ( x1 - x0 - 0.16 ) / 3
			xb = xa + ( x1 - x0 - 0.16 ) / 3 - 0.04
			for ( ya, yb ) in ( ( 0.16, 0.48 ), ( 0.52, 0.82 ) ):
				B.box( G( xa, ya, side_z ), G( xb, yb, side_z + sgn * 0.012 ), 'white_soft', 0.004 )
				B.box( G( ( xa + xb ) / 2 - 0.08, yb - 0.06, side_z + sgn * 0.012 ), G( ( xa + xb ) / 2 + 0.08, yb - 0.04, side_z + sgn * 0.03 ), 'frame_alu' )

	# the evidence board's frame: dark, round the area the game draws the board in
	x0, x1, y0, y1, z0, z1 = bb( 'board_frame' )
	B.box( G( x0 + 0.02, y0, z0 ), G( x1, y1, z1 ), 'dark_frame' )
	for ( a, b, c, d ) in ( ( y0 - 0.06, y0, z0 - 0.06, z1 + 0.06 ), ( y1, y1 + 0.06, z0 - 0.06, z1 + 0.06 ), ( y0, y1, z0 - 0.06, z0 ), ( y0, y1, z1, z1 + 0.06 ) ):
		B.box( G( x0 - 0.03, a, c ), G( x1, b, d ), 'frame_alu', 0.006 )

	# the sample shelf: white sides, aluminium shelves with front lips
	x0, x1, y0, y1, z0, z1 = bb( 'shelf' )
	B.box( G( x0, 0, z0 ), G( x1, 0.08, z1 ), 'seam' )
	for i in range( 1, 4 ):
		s = bb( 'shelf', i )
		B.box( G( s[ 0 ], s[ 2 ], s[ 4 ] ), G( s[ 1 ], s[ 3 ], s[ 5 ] ), 'frame_alu', 0.004 )
		B.box( G( s[ 0 ], s[ 3 ], s[ 4 ] ), G( s[ 0 ] + 0.015, s[ 3 ] + 0.035, s[ 5 ] ), 'blue_rail' )
	for i in ( 4, 5 ):
		s = bb( 'shelf', i )
		B.box( G( s[ 0 ], s[ 2 ], s[ 4 ] ), G( s[ 1 ], s[ 3 ], s[ 5 ] ), 'white_panel', 0.006 )

	# the probe bay's three cradles, each with a probe in it, and the drop mark
	B = B_of( 'bay' )
	for name in ( 'cradle_plume', 'cradle_drop', 'cradle_beacon' ):
		x0, x1, y0, y1, z0, z1 = bb( name )
		cx = ( x0 + x1 ) / 2
		B.box( G( x0, 0, z0 ), G( x1, 0.5, z1 ), 'white_panel', 0.02 )
		B.box( G( x0 + 0.04, 0.5, z0 + 0.05 ), G( x1 - 0.04, y1 - 0.12, z1 - 0.05 ), 'seam' )
		for xx in ( x0 + 0.15, x1 - 0.15 ):
			B.box( G( xx - 0.06, 0.5, z0 + 0.08 ), G( xx + 0.06, y1 - 0.06, z1 - 0.08 ), 'dark_frame', 0.01 )
		for i in range( 12 ):
			xa = x0 + i * ( x1 - x0 ) / 12
			B.box( G( xa, y1 - 0.06, z0 ), G( xa + ( x1 - x0 ) / 12, y1, z1 ), 'hazard_yellow' if i % 2 == 0 else 'hazard_black' )
		# the probe lying across the cradle, each its own: a white body with a gold-foil band, and what it is for
		cz = ( z0 + z1 ) / 2
		cradle_probe( B, name, x0, x1, y1 + 0.17, cz )
	x0, x1, y0, y1, z0, z1 = bb( 'drop_mark' )
	for i in range( 10 ):
		za = z0 + i * ( z1 - z0 ) / 10
		B.box( G( x0, 0.0, za ), G( x1, 0.004, za + ( z1 - z0 ) / 10 ), 'hazard_yellow' if i % 2 == 0 else 'hazard_black' )
	B.box( G( x0 + 0.08, 0.0, z0 + 0.08 ), G( x1 - 0.08, 0.006, z1 - 0.08 ), 'floor_plate' )

	# the outer hatch: a round-cornered white hatch with a porthole and a handle (the references' hatch)
	B = B_of( 'airlock' )
	x0, x1, y0, y1, z0, z1 = bb( 'outer_hatch' )
	cz, cy, half = ( z0 + z1 ) / 2, ( y0 + y1 ) / 2 + 0.05, ( z1 - z0 ) / 2
	B.box( G( x0 + 0.06, y0, z0 - 0.15 ), G( x1, y1 + 0.15, z1 + 0.15 ), 'white_soft', 0.02 )
	B.cylinder( G( x0 + 0.06, cy, cz ), ( - 1, 0, 0 ), half * 0.98, 0.08, 'white_panel', 40 )
	B.cylinder( G( x0 - 0.02, cy + 0.25, cz ), ( - 1, 0, 0 ), 0.16, 0.03, 'frame_alu', 24 )
	B.cylinder( G( x0 - 0.05, cy + 0.25, cz ), ( - 1, 0, 0 ), 0.12, 0.01, 'dark_frame', 24 )
	B.box( G( x0 - 0.1, cy - 0.32, cz - 0.4 ), G( x0 - 0.02, cy - 0.26, cz + 0.4 ), 'frame_alu', 0.01 )
	B.box( G( x0 - 0.08, cy - 0.5, cz - 0.03 ), G( x0 - 0.02, cy + 0.0, cz + 0.03 ), 'bronze', 0.008 )


# ---------------------------------------------------------------- shared walls

WALL_T = 0.2   # the game's wall thickness (src/ship.js)


def wall_offsets( layout ):
	"""Where two rooms meet, the game builds each room's wall outward from its edge, so from inside a room the wall it
	shares with the next one has its face WALL_T in from the edge: the art puts that wall's face there too, so what
	hangs on it (clocks, the gauge, the door plates) sits on it, as in the game."""
	R = layout[ 'rooms' ]
	over = lambda a0, a1, b0, b1: a0 < b1 - 1e-6 and a1 > b0 + 1e-6
	out = {}
	for a in R:
		o = {}
		for side in 'nsew':
			o[ side ] = 0.0
			for b in R:
				if b is a: continue
				if ( side == 'n' and abs( b[ 'zS' ] - a[ 'zN' ] ) < 1e-6 and over( a[ 'x0' ], a[ 'x1' ], b[ 'x0' ], b[ 'x1' ] ) or
				     side == 's' and abs( b[ 'zN' ] - a[ 'zS' ] ) < 1e-6 and over( a[ 'x0' ], a[ 'x1' ], b[ 'x0' ], b[ 'x1' ] ) or
				     side == 'w' and abs( b[ 'x1' ] - a[ 'x0' ] ) < 1e-6 and over( a[ 'zN' ], a[ 'zS' ], b[ 'zN' ], b[ 'zS' ] ) or
				     side == 'e' and abs( b[ 'x0' ] - a[ 'x1' ] ) < 1e-6 and over( a[ 'zN' ], a[ 'zS' ], b[ 'zN' ], b[ 'zS' ] ) ):
					o[ side ] = WALL_T
		out[ a[ 'name' ] ] = o
	return out


# ---------------------------------------------------------------- what the game's signs, clocks and gauges are mounted on

NORMALS = { '+z': Vector( ( 0, 0, 1 ) ), '-z': Vector( ( 0, 0, - 1 ) ), '+x': Vector( ( 1, 0, 0 ) ), '-x': Vector( ( - 1, 0, 0 ) ) }


def room_at( layout, p, m = 0.35 ):
	return next( r[ 'name' ] for r in layout[ 'rooms' ] if r[ 'x0' ] - m <= p[ 0 ] <= r[ 'x1' ] + m and r[ 'zN' ] - m <= p[ 2 ] <= r[ 'zS' ] + m )


def facing_box( B, centre, face, w, h, d0, d1, mat, bevel = 0.0, dy = 0.0 ):
	"""A box on a plane the game draws (centre and face as in layout.json): w across, h up, from d0 to d1 along the
	plane's normal (negative: behind it), its middle dy above the plane's centre."""
	n = NORMALS[ face ]
	a = Vector( ( - n.z, 0, n.x ) )   # across the plane
	c = Vector( centre ) + Vector( ( 0, dy, 0 ) )
	ring = lambda d: [ c + n * d + a * sx * w / 2 + Vector( ( 0, sy * h / 2, 0 ) ) for ( sx, sy ) in ( ( - 1, - 1 ), ( 1, - 1 ), ( 1, 1 ), ( - 1, 1 ) ) ]
	pts = ring( d0 ) + ring( d1 )
	return B.box_pts( [ G( p.x, p.y, p.z ) for p in pts ], mat, bevel )


def mounts( B_of, layout ):
	"""A plate behind every sign (the game draws the placard on its front), standing off the wall on a recessed block, or
	on a post over a console; a bezel round each clock, the reserve gauge and the airlock control."""
	PLATE = 0.014
	for s in layout[ 'signs' ]:
		if s[ 'kind' ] == 'floor': continue   # paint on the floor: nothing to mount
		B = B_of( room_at( layout, s[ 'pos' ] ) )
		w, h, back = s[ 'w' ], s[ 'h' ], s[ 'back' ]
		if s[ 'kind' ] == 'patch':
			# the round mission patch: an aluminium disc behind it, back to the wall
			n = NORMALS[ s[ 'face' ] ]
			base = Vector( s[ 'pos' ] ) - n * back
			B.cylinder( G( base.x, base.y, base.z ), ( n.x, - n.z, n.y ), w / 2 + 0.014, back - 0.002, 'frame_alu', 48 )
			continue
		depth = min( PLATE, back - 0.002 )
		facing_box( B, s[ 'pos' ], s[ 'face' ], w, h, - 0.002 - depth, - 0.002, 'dark_frame', 0.003 )
		if s.get( 'stem' ):
			# a post down into the console's screen housing
			facing_box( B, s[ 'pos' ], s[ 'face' ], 0.05, 0.26, - 0.002 - depth - 0.02, - 0.002 - depth, 'frame_alu', 0.004, dy = - h / 2 - 0.08 )
		elif back - depth > 0.006:
			# a block, set in from the plate's edges, from the wall to the plate
			facing_box( B, s[ 'pos' ], s[ 'face' ], max( 0.05, w - 0.07 ), max( 0.04, h - 0.06 ), - back - 0.01, - 0.002 - depth, 'frame_alu', 0.004 )
	bezels = [ ( c[ 'pos' ], c[ 'face' ], c[ 'w' ], c[ 'h' ], c[ 'back' ] ) for c in layout[ 'clocks' ] ]
	bezels += [ ( t[ 'pos' ], t[ 'face' ], t[ 'w' ], t[ 'h' ], t[ 'back' ] ) for t in layout[ 'wallThings' ] if t[ 'id' ] != 'board' ]   # the board has its frame
	for ( pos, face, w, h, back ) in bezels:
		B = B_of( room_at( layout, pos ) )
		facing_box( B, pos, face, w + 0.05, h + 0.05, - back - 0.01, - 0.003, 'dark_frame', 0.008 )


# ---------------------------------------------------------------- markers for what the game draws itself

def markers( col, layout ):

	def plane( name, center_g, w, h, face ):
		n = { '+z': Vector( ( 0, 0, 1 ) ), '-z': Vector( ( 0, 0, - 1 ) ), '+x': Vector( ( 1, 0, 0 ) ), '-x': Vector( ( - 1, 0, 0 ) ) }[ face ]
		along = Vector( ( - n.z, 0, n.x ) )
		c = Vector( center_g )
		pts = [ c + along * sx * w / 2 + Vector( ( 0, sy * h / 2, 0 ) ) for ( sx, sy ) in ( ( - 1, - 1 ), ( 1, - 1 ), ( 1, 1 ), ( - 1, 1 ) ) ]
		me = bpy.data.meshes.new( name )
		me.from_pydata( [ G( *p ) for p in pts ], [], [ ( 0, 1, 2, 3 ) ] )
		ob = bpy.data.objects.new( name, me )
		ob.display_type = 'WIRE'; ob.hide_render = True
		col.objects.link( ob )
		return ob

	for i, c in enumerate( layout[ 'clocks' ] ): plane( f'CLOCK_{ i }', c[ 'pos' ], c[ 'w' ], c[ 'h' ], c[ 'face' ] )
	for i, s in enumerate( layout[ 'signs' ] ):
		name = f'SIGN_{ i }_{ s[ "text" ].replace( " ", "_" ) }'
		if s[ 'face' ].startswith( 'up' ):
			# painted on the floor: a flat marker (the long side across the reader's way for 'up+z' and 'up-z')
			x, y, z = s[ 'pos' ]; along_x = s[ 'face' ] in ( 'up+z', 'up-z' )
			hw, hd = ( s[ 'w' ] / 2, s[ 'h' ] / 2 ) if along_x else ( s[ 'h' ] / 2, s[ 'w' ] / 2 )
			me = bpy.data.meshes.new( name )
			me.from_pydata( [ G( x - hw, y, z - hd ), G( x + hw, y, z - hd ), G( x + hw, y, z + hd ), G( x - hw, y, z + hd ) ], [], [ ( 0, 1, 2, 3 ) ] )
			ob = bpy.data.objects.new( name, me ); ob.display_type = 'WIRE'; ob.hide_render = True; col.objects.link( ob )
		else: plane( name, s[ 'pos' ], s[ 'w' ], s[ 'h' ], s[ 'face' ] )
	for w in layout[ 'wallThings' ]: plane( f'WALL_{ w[ "id" ] }', w[ 'pos' ], w[ 'w' ], w[ 'h' ], w[ 'face' ] )
	for t in layout[ 'terminals' ]:
		e = bpy.data.objects.new( f'SCREEN_{ t[ "id" ] }', None ); e.empty_display_type = 'ARROWS'; e.empty_display_size = 0.3
		e.location = G( t[ 'pos' ][ 0 ], t[ 'screen' ][ 'y' ], t[ 'pos' ][ 2 ] ); col.objects.link( e )
	for k, sp in layout[ 'spawns' ].items():
		e = bpy.data.objects.new( f'SPAWN_{ k }', None ); e.empty_display_type = 'SINGLE_ARROW'; e.empty_display_size = 0.5
		e.location = G( *sp[ 'pos' ] ); col.objects.link( e )
	e = bpy.data.objects.new( 'LEVER', None ); e.empty_display_type = 'CUBE'; e.empty_display_size = 0.25
	e.location = G( 0, 0.95 + 0.25, - 14.32 ); col.objects.link( e )


# ---------------------------------------------------------------- the whole ship

def build():

	layout = json.load( open( LAYOUT ) )
	# a clean file
	bpy.ops.wm.read_factory_settings( use_empty = True )
	scene = bpy.context.scene
	scene.unit_settings.system = 'METRIC'
	mats = make_materials()
	ship = bpy.data.collections.new( 'SHIP' ); scene.collection.children.link( ship )
	mk = bpy.data.collections.new( 'GAME_MARKERS' ); scene.collection.children.link( mk )

	builders = {}
	def B_of( name ):
		if name not in builders: builders[ name ] = Builder( f'{ name }_static' )
		return builders[ name ]

	off = wall_offsets( layout )
	for room in layout[ 'rooms' ]:
		B = B_of( room[ 'name' ] )
		r = rand( sum( ord( ch ) for ch in room[ 'name' ] ) * 97 )
		lights = [ L for L in layout[ 'lights' ] if room[ 'x0' ] <= L[ 'x' ] <= room[ 'x1' ] and room[ 'zN' ] <= L[ 'z' ] <= room[ 'zS' ] ]
		floor_and_ceiling( B, room, lights, r, off[ room[ 'name' ] ] )
		for side in ( 'n', 's', 'e', 'w' ):
			wall = Wall( room, side, off[ room[ 'name' ] ][ side ] )
			wall.keepout = keepouts( room, side, layout )
			wall_structure( B, wall, [ o for o in room[ 'openings' ] if o[ 'side' ] == side ], r )

	# consoles go in the room they stand in
	for t in layout[ 'terminals' ]:
		x, z = t[ 'pos' ][ 0 ], t[ 'pos' ][ 2 ]
		room = next( rr for rr in layout[ 'rooms' ] if rr[ 'x0' ] <= x <= rr[ 'x1' ] and rr[ 'zN' ] <= z <= rr[ 'zS' ] )
		console( B_of( room[ 'name' ] ), t )
	props( B_of, layout )
	mounts( B_of, layout )

	for B in builders.values(): B.finish( ship, mats )
	markers( mk, layout )
	return layout


def preview_lights( layout ):
	"""Lights for preview renders only, where the game puts its own (they are not exported)."""
	col = bpy.data.collections.new( 'PREVIEW_ONLY' ); bpy.context.scene.collection.children.link( col )
	for L in layout[ 'lights' ]:
		ld = bpy.data.lights.new( L[ 'name' ], 'AREA' ); ld.energy = 140 * L[ 'intensity' ] / 12; ld.size = L[ 'size' ][ 0 ]; ld.size_y = L[ 'size' ][ 1 ]; ld.shape = 'RECTANGLE'
		ld.color = ( 0.93, 0.95, 1.0 )
		ob = bpy.data.objects.new( L[ 'name' ], ld ); ob.location = G( L[ 'x' ], L[ 'h' ] - 0.1, L[ 'z' ] ); col.objects.link( ob )
	w = bpy.context.scene.world or bpy.data.worlds.new( 'World' ); bpy.context.scene.world = w
	w.use_nodes = True; w.node_tree.nodes[ 'Background' ].inputs[ 1 ].default_value = 0.0
	return col


def render_views( layout, out_dir, samples = 48, res = ( 960, 540 ) ):
	"""Cycles previews from where the student stands: each room's spawn point, looking the way the game does."""
	scene = bpy.context.scene
	scene.render.engine = 'CYCLES'
	scene.cycles.device = 'CPU'; scene.cycles.samples = samples; scene.cycles.use_denoising = True
	scene.render.resolution_x, scene.render.resolution_y = res
	scene.view_settings.view_transform = 'AgX'
	cam_d = bpy.data.cameras.new( 'cam' ); cam_d.lens_unit = 'FOV'; cam_d.angle = math.radians( 92 )
	cam = bpy.data.objects.new( 'PREVIEW_CAM', cam_d ); scene.collection.objects.link( cam ); scene.camera = cam
	views = {
		'lab_window': ( layout[ 'spawns' ][ 'lab' ][ 'pos' ], layout[ 'spawns' ][ 'lab' ][ 'yaw' ], - 0.05 ),
		'lab_board': ( ( - 1.0, 1.65, - 6.0 ), - math.pi / 2, - 0.1 ),
		'lab_long': ( ( 0.0, 1.65, - 1.6 ), 0.0, - 0.12 ),
		'bridge': ( layout[ 'spawns' ][ 'bridge' ][ 'pos' ], layout[ 'spawns' ][ 'bridge' ][ 'yaw' ], - 0.1 ),
		'bay': ( ( 0.0, 1.65, 0.0 ), math.pi, - 0.15 ),
		'airlock': ( layout[ 'spawns' ][ 'airlock' ][ 'pos' ], layout[ 'spawns' ][ 'airlock' ][ 'yaw' ], - 0.05 ),
	}
	os.makedirs( out_dir, exist_ok = True )
	for name, ( pos, yaw, pitch ) in views.items():
		cam.location = G( *pos )
		# game yaw: 0 looks along -z (Blender +y); a Blender camera looks down its -z, so tip it up 90° first
		cam.rotation_euler = ( math.pi / 2 + pitch, 0, yaw )
		scene.render.filepath = os.path.join( out_dir, f'{ name }.png' )
		bpy.ops.render.render( write_still = True )
		print( 'rendered', scene.render.filepath )


if __name__ == '__main__':

	a = args()
	layout = build()
	if a[ 'out' ]:
		bpy.ops.wm.save_as_mainfile( filepath = os.path.abspath( a[ 'out' ] ) )
		print( 'saved', a[ 'out' ] )
	if a[ 'render' ]:
		preview_lights( layout )
		render_views( layout, os.path.abspath( a[ 'render' ] ) )
