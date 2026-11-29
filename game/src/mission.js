// A different mission for each student (handoff 7.3). This is the game's seed function: a line-for-line port of the
// reference, tools/mission_values.py, and it must give the same output to the last digit. data/seed_vectors.json
// holds the reference output for seeds 0, 1, 42 and 2211, and test/seed.mjs compares this file against it and
// against the Python for many more seeds and names.
//
// It takes the constants (data/constants.json) as an argument and imports nothing, so Node can test it directly.
// One function turns a seed into every displayed number and every accepted range: nothing is typed in twice.

// ---------------------------------------------------------------- the recipe (handoff 7.3, checked against Node 22)

/** FNV-1a, 32 bit, over the UTF-8 bytes. */
export function fnv1a( s ) {

	let h = 0x811c9dc5;
	for ( const b of new TextEncoder().encode( s ) ) { h ^= b; h = Math.imul( h, 0x01000193 ) >>> 0; }
	return h >>> 0;

}

/** Name or ID to seed: trimmed and lower-cased. An empty name is seed 0; a name that hashes to 0 is seed 1. */
export function seedFromText( t ) { const s = String( t ?? '' ).trim().toLowerCase(); return s ? ( fnv1a( s ) || 1 ) : 0; }

/** mulberry32: a 32-bit generator; each call returns a number in [0, 1). */
export function mulberry32( a ) {

	a >>>= 0;
	return function () {

		a = ( a + 0x6D2B79F5 ) >>> 0;
		let t = a;
		t = Math.imul( t ^ ( t >>> 15 ), t | 1 );
		t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}

/** Round half up. d may be negative (-1 rounds to the nearest ten). Never toFixed for the arithmetic. */
export function roundTo( x, d ) {

	if ( d >= 0 ) { const k = 10 ** d; return Math.floor( x * k + 0.5 ) / k; }
	const m = 10 ** - d;
	return Math.floor( x / m + 0.5 ) * m;

}

/** Fisher-Yates shuffle of one list, with its own generator. Seed 0 leaves the order alone. */
export function orderFor( seed, key, items ) {

	items = [ ...items ];
	if ( seed === 0 ) return items;
	const rnd = mulberry32( ( seed ^ fnv1a( key ) ) >>> 0 );
	for ( let i = items.length - 1; i > 0; i -- ) { const j = Math.floor( rnd() * ( i + 1 ) ); [ items[ i ], items[ j ] ] = [ items[ j ], items[ i ] ]; }
	return items;

}

// Lists that are shuffled for each student. The keys are the shuffle keys; adding one never moves anybody's numbers.
export const SHUFFLED_LISTS = {
	'stop2.grains': [ 'A', 'B', 'C' ],
	'stop1.compound': [ 'propan-2-one', 'methyl_ethanoate', 'propanal', 'propanoic_acid' ],
	'stop2.grainA': [ 'methyl_butanoate', 'ethyl_propanoate', 'pentanoic_acid', 'propyl_ethanoate' ],
	'stop2.grainB': [ 'propylbenzene', 'isopropylbenzene', '1,3,5-trimethylbenzene', '1-ethyl-4-methylbenzene' ],
	'stop2.grainC': [ 'butan-1-amine', 'N-ethylethanamine', '2-methylpropan-2-amine', 'butan-2-amine' ]
};

// ---------------------------------------------------------------- the mission

export function createMissions( K ) {

	const C = K.physics.c_km_per_s;
	const G = K.physics.G_m3_per_kg_s2;
	const WIEN = K.physics.wien_constant_nm_K;
	const GAME = K.game;
	const RS_KM = GAME.stop5.schwarzschild_radius_shown_km;
	const SODIUM = GAME.sodium_rest_vacuum_nm;
	const POLYSTYRENE = GAME.stop5[ 'polystyrene_rest_cm-1' ];
	const SPEC = K.per_student;

	function referenceBase() {

		const out = {};
		for ( const name of SPEC._draw_order ) out[ name ] = SPEC[ name ].reference;
		return out;

	}

	/** The eight drawn quantities for this seed. */
	function baseValues( seed ) {

		if ( seed === 0 ) return referenceBase();
		const rnd = mulberry32( seed );
		const out = {};
		for ( const name of SPEC._draw_order ) {

			const q = SPEC[ name ];
			const steps = roundTo( ( q.max - q.min ) / q.step, 0 ) + 1;
			const index = Math.floor( rnd() * steps );
			out[ name ] = roundTo( q.min + index * q.step, q.decimals );

		}

		return out;

	}

	/** Received ÷ sent for light from a beacon falling from rest far away, at n Schwarzschild radii. */
	const fallingFactor = n => 1 - Math.sqrt( 1 / n );

	/** Time on the beacon's own clock to fall from nFrom to nTo Schwarzschild radii, in seconds. */
	const fallTimeS = ( nFrom, nTo ) => ( 2 / 3 ) * ( RS_KM / C ) * ( nFrom * Math.sqrt( nFrom ) - nTo * Math.sqrt( nTo ) );

	/** Round down to one significant figure: 10,528 gives 10,000 and 2,570 gives 2,000. */
	function floorOneFigure( x ) { const p = 10 ** Math.floor( Math.log10( x ) ); return Math.floor( x / p ) * p; }

	/** Stretch along the beacon at n Schwarzschild radii, in Earth gravities per metre. */
	function tidalGPerM( n ) {

		const cm = C * 1e3, rsm = RS_KM * 1e3;
		return cm * cm / ( n ** 3 * rsm * rsm ) / K.physics.earth_gravity_m_per_s2;

	}

	/** Unrounded answers that follow from the eight drawn quantities. */
	function derive( b ) {

		const v = GAME.cruise_speed_c;
		const rate = Math.sqrt( 1 - v * v );
		const earth = b.leg_light_years / v;
		const ship = earth * rate;
		const beta = b.closing_speed_c;
		const f = Math.sqrt( ( 1 + beta ) / ( 1 - beta ) );
		const am = b.moon_orbit_radius_km * 1e3;
		const periodS = 2 * Math.PI * Math.sqrt( am * am * am / ( G * GAME.giant_mass_kg ) );
		const half = b.ee_half_life_yr;
		return {
			rate,
			earth_one_way_yr: earth,
			ship_one_way_yr: ship,
			doppler_factor: f,
			period_s: periodS,
			period_h: periodS / 3600,
			flash_temperature_K: WIEN / b.flash_peak_nm,
			ee_earth_percent: 100 * 0.5 ** ( 2 * earth / half ),
			ee_ship_percent: 100 * 0.5 ** ( 2 * ship / half )
		};

	}

	function window_( name, value, refValue, decimals ) {

		const ref = K.accepted_ranges_at_seed_0[ name ];
		const ratio = value / refValue;
		return [ roundTo( ref.low * ratio, decimals ), roundTo( ref.high * ratio, decimals ) ];

	}

	function strobeRow( n ) {

		const s5 = GAME.stop5;
		const factor = fallingFactor( n );
		const wavelength = s5.strobe_wavelength_nm / factor;
		return {
			at_rs: n,
			replay_spacing_s: roundTo( s5.strobe_period_ms / 1000 * s5.replay_slowdown / factor, 2 ),
			wavelength_nm: roundTo( wavelength, 0 ),
			visible: roundTo( wavelength, 0 ) <= s5.red_edge_of_sight_nm
		};

	}

	/** Displayed numbers that are the same for every student, computed from constants.json. */
	function fixedValues() {

		const s4 = GAME.stop4, s5 = GAME.stop5;
		const g = ( 4 / 3 ) * Math.PI * G * s4.asteroid_density_kg_per_m3 * s4.asteroid_radius_km * 1e3;
		const step = s4.step_speed_m_per_s;
		const mid = s5.middle_reading_in_rs;
		const sky = [ 0.0, 0.50, 0.90 ].map( v => ( {
			speed_c: v,
			ship_clock_rate: roundTo( Math.sqrt( 1 - v * v ), 3 ),
			forward_half_within_deg: roundTo( Math.acos( v ) * ( 180 / Math.PI ), 1 ),
			bow_frequency_factor: roundTo( Math.sqrt( ( 1 + v ) / ( 1 - v ) ), 2 )
		} ) );
		const alpha = ( s4.specific_rotation_equilibrium - s4.specific_rotation_beta ) / ( s4.specific_rotation_alpha - s4.specific_rotation_beta );
		const midRange = K.accepted_ranges_at_seed_0.fixed.beacon_middle_reading_rs;
		return {
			sky_at_speed: sky,
			asteroid: {
				surface_gravity_m_per_s2: roundTo( g, 4 ),
				fraction_of_earth_gravity: roundTo( g / K.physics.earth_gravity_m_per_s2, 4 ),
				unpowered_step_height_m: roundTo( step * step / ( 2 * g ), 0 ),
				unpowered_step_time_s: roundTo( 2 * step / g, 0 ),
				scoop_drop_time_s: roundTo( Math.sqrt( 2 * s4.drop_height_m / g ), 1 ),
				angle_star_to_giant_deg: s4.angle_star_to_giant_deg
			},
			stop4: {
				mass_ratio: roundTo( GAME.star_mass_kg / GAME.giant_mass_kg, - 2 ),
				alpha_percent: roundTo( 100 * alpha, 0 )
			},
			stop5: {
				schwarzschild_radius_km: RS_KM,
				ship_orbit_km: roundTo( s5.ship_orbit_in_rs * RS_KM, 0 ),
				beacon_fall_time_s: roundTo( fallTimeS( s5.ship_orbit_in_rs, mid ), 1 ),
				'rest_bands_shown_cm-1': POLYSTYRENE.map( x => roundTo( x, 0 ) ),
				band_spacing_3027_over_1601: roundTo( POLYSTYRENE[ 0 ] / POLYSTYRENE[ 2 ], 3 ),
				middle_reading: {
					at_rs: mid,
					factor: roundTo( fallingFactor( mid ), 3 ),
					'bands_cm-1': POLYSTYRENE.map( x => roundTo( x * fallingFactor( mid ), 0 ) ),
					accept_rs: [ midRange.low, midRange.high ]
				},
				strobe_check_rows: [ 100, 25, 21.8, 10 ].map( strobeRow )
			},
			stop3: {
				carboxylate_to_acid_ratio: roundTo( 10 ** ( GAME.stop3.lake_pH - GAME.stop3.acid_pKa ), - 2 )
			}
		};

	}

	/** Every displayed number and accepted range for one student. */
	function mission( seed ) { return missionFromBase( seed, baseValues( seed ) ); }

	/** The same, from the eight drawn quantities (the tests use it to try every value on the grids). */
	function missionFromBase( seed, b ) {

		const d = derive( b );
		const r = derive( referenceBase() );
		const fixed = K.accepted_ranges_at_seed_0.fixed;
		const s4 = GAME.stop4, s5 = GAME.stop5;

		const leg = b.leg_light_years;
		const beta = b.closing_speed_c;
		const f = d.doppler_factor;
		const sodiumSeen = SODIUM.map( x => roundTo( x / f, 2 ) );
		const sodiumRest = SODIUM.map( x => roundTo( x, 2 ) );
		const [ fLow, fHigh ] = window_( 'doppler_factor_minus_1', f - 1, r.doppler_factor - 1, 4 );

		const n1 = b.beacon_first_reading_rs;
		const n2 = b.beacon_last_reading_rs;
		const r1 = fallingFactor( n1 ), r2 = fallingFactor( n2 );
		const lastLegMs = 1000 * fallTimeS( n1, n2 );

		const order = {};
		for ( const [ key, items ] of Object.entries( SHUFFLED_LISTS ) ) order[ key ] = orderFor( seed, key, items );

		return {
			seed,
			base: b,
			departure: {
				leg_light_years: leg,
				cruise_speed_c: GAME.cruise_speed_c,
				clock_rate: roundTo( d.rate, 3 ),
				earth_one_way_yr: roundTo( d.earth_one_way_yr, 1 ),
				ship_one_way_yr: roundTo( d.ship_one_way_yr, 2 ),
				accept_ship_one_way_yr: window_( 'ship_time_one_way_yr', d.ship_one_way_yr, r.ship_one_way_yr, 2 ),
				wrong_if_divided_yr: roundTo( d.earth_one_way_yr / d.rate, 1 ),
				feedback_divided_yr: [ roundTo( roundTo( d.earth_one_way_yr, 1 ) / roundTo( d.rate, 3 ), 1 ), roundTo( d.earth_one_way_yr / d.rate, 1 ) ].sort( ( p, q ) => p - q ),
				reply_delay_yr: leg
			},
			stop1: {
				newest_message_sent_yr_after_launch: roundTo( d.earth_one_way_yr - leg, 1 ),
				newest_message_age_yr: leg,
				closing_speed_c: beta,
				closing_speed_km_per_s: roundTo( beta * C, - 1 ),
				short_form_speed_c: roundTo( f - 1, 4 ),
				short_form_speed_km_per_s: roundTo( ( f - 1 ) * C, - 2 ),
				doppler_factor: roundTo( f, 4 ),
				factor_from_readouts: roundTo( sodiumRest[ 0 ] / sodiumSeen[ 0 ], 4 ),
				accept_doppler_factor: [ roundTo( 1 + fLow, 4 ), roundTo( 1 + fHigh, 4 ) ],
				accept_speed_c: window_( 'closing_speed_c', beta, SPEC.closing_speed_c.reference, 4 ),
				sodium_rest_nm: sodiumRest,
				sodium_seen_nm: sodiumSeen,
				'raw_band_cm-1': roundTo( GAME[ 'ketone_band_cm-1' ] * f, 0 ),
				'corrected_band_cm-1': GAME[ 'ketone_band_cm-1' ]
			},
			stop2: {
				moon_orbit_radius_km: b.moon_orbit_radius_km,
				period_s: roundTo( d.period_s, - 2 ),
				period_h: roundTo( d.period_h, 1 ),
				accept_period_h: window_( 'moon_period_h', d.period_h, r.period_h, 1 ),
				wait_one_orbit_h: roundTo( d.period_h, 1 )
			},
			stop3: {
				flash_peak_nm: b.flash_peak_nm,
				flash_temperature_K: roundTo( d.flash_temperature_K, - 1 ),
				accept_temperature_K: window_( 'flash_temperature_K', d.flash_temperature_K, r.flash_temperature_K, - 1 )
			},
			stop4: {
				concentration_g_per_mL: b.concentration_g_per_mL,
				reference_tube_deg: roundTo( s4.specific_rotation_equilibrium * s4.polarimeter_tube_dm * b.concentration_g_per_mL, 2 ),
				sample_deg: s4.sample_rotation_deg,
				accept_mass_ratio: [ fixed.mass_ratio.low, fixed.mass_ratio.high ],
				accept_alpha_percent: [ fixed.alpha_percent.low, fixed.alpha_percent.high ],
				accept_angle_deg: [ fixed.angle_deg.low, fixed.angle_deg.high ]
			},
			stop5: {
				first_reading_rs: n1,
				first_factor: roundTo( r1, 3 ),
				'first_bands_cm-1': POLYSTYRENE.map( x => roundTo( x * r1, 0 ) ),
				first_distance_km: roundTo( n1 * RS_KM, - 1 ),
				first_speed_c: roundTo( Math.sqrt( 1 / n1 ), 3 ),
				accept_first_reading_rs: window_( 'beacon_first_reading_rs', n1, 100, 2 ),
				last_reading_rs: n2,
				last_factor: roundTo( r2, 3 ),
				'last_bands_cm-1': POLYSTYRENE.map( x => roundTo( x * r2, 0 ) ),
				last_distance_km: roundTo( n2 * RS_KM, 0 ),
				last_clock_rate: roundTo( 1 - 1 / n2, 3 ),
				accept_last_reading_rs: window_( 'beacon_last_reading_rs', n2, 10.0, 2 ),
				last_tidal_passes_g_per_m: floorOneFigure( tidalGPerM( n2 ) ),
				last_leg_km: roundTo( ( n1 - n2 ) * RS_KM, - 1 ),
				last_leg_beacon_ms: roundTo( lastLegMs, 0 ),
				strobe_flashes_in_last_leg: roundTo( lastLegMs / s5.strobe_period_ms, 0 ),
				strobe_replay_rows: [ n1, s5.middle_reading_in_rs, 21.8, n2 ].map( strobeRow )
			},
			return: {
				earth_round_trip_yr: roundTo( 2 * d.earth_one_way_yr, 1 ),
				ship_round_trip_yr: roundTo( 2 * d.ship_one_way_yr, 1 ),
				earth_vial_age_yr: roundTo( 2 * d.earth_one_way_yr, 2 ),
				ship_vial_age_yr: roundTo( 2 * d.ship_one_way_yr, 2 ),
				ee_half_life_yr: b.ee_half_life_yr,
				ee_earth_vial_percent: roundTo( d.ee_earth_percent, 2 ),
				ee_ship_vial_percent: roundTo( d.ee_ship_percent, 1 ),
				accept_ee_earth_percent: window_( 'ee_earth_vial_percent', d.ee_earth_percent, r.ee_earth_percent, 2 ),
				accept_ee_ship_percent: window_( 'ee_ship_vial_percent', d.ee_ship_percent, r.ee_ship_percent, 1 )
			},
			order
		};

	}

	/** The unrounded leg, for the clocks: Earth's time for one way and the ship's, in years. */
	function legYears( seed ) { const d = derive( baseValues( seed ) ); return { earthYr: d.earth_one_way_yr, shipYr: d.ship_one_way_yr, beta: GAME.cruise_speed_c, rate: d.rate }; }

	return { mission, missionFromBase, fixedValues, baseValues, derive, legYears };

}

// ---------------------------------------------------------------- placeholders in data/script.json

// {section.name|d} is replaced with the student's value shown with d decimals; {section.name|d,} adds thousands
// separators. The same rule as tools/render_script.py.
const PLACEHOLDER = /\{([A-Za-z0-9_.\-]+)\|(\d+)(,?)\}/g;

export function lookup( m, path ) { let v = m; for ( const part of path.split( '.' ) ) v = v?.[ part ]; return v; }

export function fillText( text, m ) {

	return String( text ).replace( PLACEHOLDER, ( all, path, d, comma ) => {

		const v = lookup( m, path );
		if ( typeof v !== 'number' ) return all;
		const s = v.toFixed( + d );
		if ( ! comma ) return s;
		const [ i, f ] = s.split( '.' );
		return i.replace( /\B(?=(\d{3})+(?!\d))/g, ',' ) + ( f ? '.' + f : '' );

	} );

}
