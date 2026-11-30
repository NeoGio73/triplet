#!/usr/bin/env python3
"""Reference function: turn a seed into every per-student value and accepted range.

The game's own function (JavaScript) must return the same numbers for the same
seed. data/seed_vectors.json holds the expected output for seeds 0, 1, 42 and
2211, and the automated playthrough compares the game against that file.

    python3 tools/mission_values.py --seed 0          # the storyboard values
    python3 tools/mission_values.py --name "A Student"
    python3 tools/mission_values.py --write-vectors   # rewrite data/seed_vectors.json

How a seed is made and used
---------------------------
* seed_from_text: FNV-1a (32 bit) of the trimmed, lower-cased name or ID, as
  UTF-8 bytes. An empty name gives seed 0. A name that hashes to 0 gives seed 1.
* Seed 0 is the reference run: storyboard values, nothing shuffled.
* Any other seed: mulberry32(seed) draws the eight numbers, in the order listed
  in data/constants.json ("per_student._draw_order"). Each draw picks a step on
  that quantity's grid: index = floor(random * number_of_steps).
* Each shuffled list has its own generator, mulberry32(seed XOR fnv1a(key)),
  so adding a question later never changes anybody's numbers or other lists.
* Rounding is always "half up": floor(x * 10^d + 0.5) / 10^d. Use the same in
  JavaScript, not toFixed, so the two never disagree on a tie.
"""
import argparse
import json
import math
import os

MASK = 0xFFFFFFFF
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
with open(os.path.join(DATA, "constants.json"), encoding="utf-8") as _fh:
    K = json.load(_fh)

C = K["physics"]["c_km_per_s"]
G = K["physics"]["G_m3_per_kg_s2"]
WIEN = K["physics"]["wien_constant_nm_K"]
GAME = K["game"]
RS_KM = GAME["stop5"]["schwarzschild_radius_shown_km"]
SODIUM = GAME["sodium_rest_vacuum_nm"]
POLYSTYRENE = GAME["stop5"]["polystyrene_rest_cm-1"]
VECTOR_SEEDS = (0, 1, 42, 2211)

# Lists that are shuffled for each student. Keys are the shuffle keys.
SHUFFLED_LISTS = {
    "stop2.grains": ["A", "B", "C"],
    "stop1.compound": ["propan-2-one", "methyl_ethanoate", "propanal", "propanoic_acid"],
    "stop2.grainA": ["methyl_butanoate", "ethyl_propanoate", "pentanoic_acid", "propyl_ethanoate"],
    "stop2.grainB": ["propylbenzene", "isopropylbenzene", "1,3,5-trimethylbenzene", "1-ethyl-4-methylbenzene"],
    "stop2.grainC": ["butan-1-amine", "N-ethylethanamine", "2-methylpropan-2-amine", "butan-2-amine"],
}


def round_to(x, decimals):
    """Round half up. decimals may be negative (-1 rounds to the nearest ten)."""
    if decimals >= 0:
        k = 10 ** decimals
        value = math.floor(x * k + 0.5) / k
    else:
        m = 10 ** (-decimals)
        value = math.floor(x / m + 0.5) * m
    return int(value) if decimals <= 0 else value


def fnv1a(text):
    h = 0x811C9DC5
    for byte in text.encode("utf-8"):
        h ^= byte
        h = (h * 0x01000193) & MASK
    return h


def seed_from_text(text):
    s = text.strip().lower()
    if not s:
        return 0
    return fnv1a(s) or 1


def mulberry32(seed):
    state = seed & MASK

    def rnd():
        nonlocal state
        state = (state + 0x6D2B79F5) & MASK
        t = state
        t = ((t ^ (t >> 15)) * (t | 1)) & MASK
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & MASK)) & MASK
        return ((t ^ (t >> 14)) & MASK) / 4294967296

    return rnd


def order_for(seed, key, items):
    """Fisher-Yates shuffle of one list. Seed 0 leaves the order alone."""
    items = list(items)
    if seed == 0:
        return items
    rnd = mulberry32(seed ^ fnv1a(key))
    for i in range(len(items) - 1, 0, -1):
        j = int(rnd() * (i + 1))
        items[i], items[j] = items[j], items[i]
    return items


def reference_base():
    spec = K["per_student"]
    return {name: spec[name]["reference"] for name in spec["_draw_order"]}


def base_values(seed):
    """The eight drawn quantities for this seed."""
    if seed == 0:
        return reference_base()
    spec = K["per_student"]
    rnd = mulberry32(seed)
    out = {}
    for name in spec["_draw_order"]:
        q = spec[name]
        steps = round_to((q["max"] - q["min"]) / q["step"], 0) + 1
        index = int(rnd() * steps)
        out[name] = round_to(q["min"] + index * q["step"], q["decimals"])
    return out


def falling_factor(n):
    """Received / sent for light from a beacon falling from rest far away, at n Schwarzschild radii."""
    return 1 - math.sqrt(1 / n)


def fall_time_s(n_from, n_to):
    """Time on the beacon's own clock to fall from n_from to n_to Schwarzschild radii."""
    return (2 / 3) * (RS_KM / C) * (n_from * math.sqrt(n_from) - n_to * math.sqrt(n_to))


def floor_one_figure(x):
    """Round down to one significant figure: 10,528 gives 10,000 and 2,570 gives 2,000."""
    p = 10 ** math.floor(math.log10(x))
    return int(math.floor(x / p) * p)


def tidal_g_per_m(n):
    """Stretch along the beacon at n Schwarzschild radii, in Earth gravities per metre: c^2 / (n^3 rs^2) / g."""
    c_m = C * 1e3
    rs_m = RS_KM * 1e3
    return c_m * c_m / (n ** 3 * rs_m * rs_m) / K["physics"]["earth_gravity_m_per_s2"]


def derive(b):
    """Unrounded answers that follow from the eight drawn quantities."""
    v = GAME["cruise_speed_c"]
    rate = math.sqrt(1 - v * v)
    earth = b["leg_light_years"] / v
    ship = earth * rate
    beta = b["closing_speed_c"]
    f = math.sqrt((1 + beta) / (1 - beta))
    a_m = b["moon_orbit_radius_km"] * 1e3
    period_s = 2 * math.pi * math.sqrt(a_m * a_m * a_m / (G * GAME["giant_mass_kg"]))
    half = b["ee_half_life_yr"]
    return {
        "rate": rate,
        "earth_one_way_yr": earth,
        "ship_one_way_yr": ship,
        "doppler_factor": f,
        "period_s": period_s,
        "period_h": period_s / 3600,
        "flash_temperature_K": WIEN / b["flash_peak_nm"],
        "ee_earth_percent": 100 * 0.5 ** (2 * earth / half),
        "ee_ship_percent": 100 * 0.5 ** (2 * ship / half),
    }


def _window(name, value, ref_value, decimals):
    ref = K["accepted_ranges_at_seed_0"][name]
    ratio = value / ref_value
    return [round_to(ref["low"] * ratio, decimals), round_to(ref["high"] * ratio, decimals)]


def _strobe_row(n):
    s5 = GAME["stop5"]
    factor = falling_factor(n)
    wavelength = s5["strobe_wavelength_nm"] / factor
    return {
        "at_rs": n,
        "replay_spacing_s": round_to(s5["strobe_period_ms"] / 1000 * s5["replay_slowdown"] / factor, 2),
        "wavelength_nm": round_to(wavelength, 0),
        "visible": round_to(wavelength, 0) <= s5["red_edge_of_sight_nm"],
    }


def fixed_values():
    """Displayed numbers that are the same for every student, computed from constants.json."""
    s4, s5 = GAME["stop4"], GAME["stop5"]
    g = (4 / 3) * math.pi * G * s4["asteroid_density_kg_per_m3"] * s4["asteroid_radius_km"] * 1e3
    step = s4["step_speed_m_per_s"]
    mid = s5["middle_reading_in_rs"]
    sky = []
    for v in (0.0, 0.50, 0.90):
        sky.append({
            "speed_c": v,
            "ship_clock_rate": round_to(math.sqrt(1 - v * v), 3),
            "forward_half_within_deg": round_to(math.degrees(math.acos(v)), 1),
            "bow_frequency_factor": round_to(math.sqrt((1 + v) / (1 - v)), 2),
        })
    alpha = (s4["specific_rotation_equilibrium"] - s4["specific_rotation_beta"]) / (
        s4["specific_rotation_alpha"] - s4["specific_rotation_beta"])
    return {
        "sky_at_speed": sky,
        "asteroid": {
            "surface_gravity_m_per_s2": round_to(g, 4),
            "fraction_of_earth_gravity": round_to(g / K["physics"]["earth_gravity_m_per_s2"], 4),
            "unpowered_step_height_m": round_to(step * step / (2 * g), 0),
            "unpowered_step_time_s": round_to(2 * step / g, 0),
            "scoop_drop_time_s": round_to(math.sqrt(2 * s4["drop_height_m"] / g), 1),
            "angle_star_to_giant_deg": s4["angle_star_to_giant_deg"],
        },
        "stop4": {
            "mass_ratio": round_to(GAME["star_mass_kg"] / GAME["giant_mass_kg"], -2),
            "alpha_percent": round_to(100 * alpha, 0),
        },
        "stop5": {
            "schwarzschild_radius_km": RS_KM,
            "ship_orbit_km": round_to(s5["ship_orbit_in_rs"] * RS_KM, 0),
            "beacon_fall_time_s": round_to(fall_time_s(s5["ship_orbit_in_rs"], mid), 1),
            "rest_bands_shown_cm-1": [round_to(x, 0) for x in POLYSTYRENE],
            "band_spacing_3026_over_1601": round_to(POLYSTYRENE[0] / POLYSTYRENE[2], 3),
            "middle_reading": {
                "at_rs": mid,
                "factor": round_to(falling_factor(mid), 3),
                "bands_cm-1": [round_to(x * falling_factor(mid), 0) for x in POLYSTYRENE],
                "accept_rs": [K["accepted_ranges_at_seed_0"]["fixed"]["beacon_middle_reading_rs"]["low"],
                              K["accepted_ranges_at_seed_0"]["fixed"]["beacon_middle_reading_rs"]["high"]],
            },
            "strobe_check_rows": [_strobe_row(n) for n in (100, 25, 21.8, 10)],
        },
        "stop3": {
            "carboxylate_to_acid_ratio": round_to(10 ** (GAME["stop3"]["lake_pH"] - GAME["stop3"]["acid_pKa"]), -2),
        },
    }


def mission(seed):
    """Every displayed number and accepted range for one student."""
    b = base_values(seed)
    d = derive(b)
    r = derive(reference_base())
    fixed = K["accepted_ranges_at_seed_0"]["fixed"]
    s4, s5 = GAME["stop4"], GAME["stop5"]

    leg = b["leg_light_years"]
    beta = b["closing_speed_c"]
    f = d["doppler_factor"]
    sodium_seen = [round_to(x / f, 2) for x in SODIUM]
    sodium_rest = [round_to(x, 2) for x in SODIUM]
    f_low, f_high = _window("doppler_factor_minus_1", f - 1, r["doppler_factor"] - 1, 4)

    n1 = b["beacon_first_reading_rs"]
    n2 = b["beacon_last_reading_rs"]
    r1, r2 = falling_factor(n1), falling_factor(n2)
    last_leg_ms = 1000 * fall_time_s(n1, n2)

    return {
        "seed": seed,
        "base": b,
        "departure": {
            "leg_light_years": leg,
            "cruise_speed_c": GAME["cruise_speed_c"],
            "clock_rate": round_to(d["rate"], 3),
            "earth_one_way_yr": round_to(d["earth_one_way_yr"], 1),
            "ship_one_way_yr": round_to(d["ship_one_way_yr"], 2),
            "accept_ship_one_way_yr": _window("ship_time_one_way_yr", d["ship_one_way_yr"], r["ship_one_way_yr"], 2),
            "wrong_if_divided_yr": round_to(d["earth_one_way_yr"] / d["rate"], 1),
            "feedback_divided_yr": sorted([round_to(round_to(d["earth_one_way_yr"], 1) / round_to(d["rate"], 3), 1),
                                           round_to(d["earth_one_way_yr"] / d["rate"], 1)]),
            "reply_delay_yr": leg,
        },
        "stop1": {
            "newest_message_sent_yr_after_launch": round_to(d["earth_one_way_yr"] - leg, 1),
            "newest_message_age_yr": leg,
            "closing_speed_c": beta,
            "closing_speed_km_per_s": round_to(beta * C, -1),
            "short_form_speed_c": round_to(f - 1, 4),
            "short_form_speed_km_per_s": round_to((f - 1) * C, -2),
            "doppler_factor": round_to(f, 4),
            "factor_from_readouts": round_to(sodium_rest[0] / sodium_seen[0], 4),
            "accept_doppler_factor": [round_to(1 + f_low, 4), round_to(1 + f_high, 4)],
            "accept_speed_c": _window("closing_speed_c", beta, K["per_student"]["closing_speed_c"]["reference"], 4),
            "sodium_rest_nm": sodium_rest,
            "sodium_seen_nm": sodium_seen,
            "raw_band_cm-1": round_to(GAME["ketone_band_cm-1"] * f, 0),
            "corrected_band_cm-1": GAME["ketone_band_cm-1"],
        },
        "stop2": {
            "moon_orbit_radius_km": b["moon_orbit_radius_km"],
            "period_s": round_to(d["period_s"], -2),
            "period_h": round_to(d["period_h"], 1),
            "accept_period_h": _window("moon_period_h", d["period_h"], r["period_h"], 1),
            "wait_one_orbit_h": round_to(d["period_h"], 1),
        },
        "stop3": {
            "flash_peak_nm": b["flash_peak_nm"],
            "flash_temperature_K": round_to(d["flash_temperature_K"], -1),
            "accept_temperature_K": _window("flash_temperature_K", d["flash_temperature_K"], r["flash_temperature_K"], -1),
        },
        "stop4": {
            "concentration_g_per_mL": b["concentration_g_per_mL"],
            "reference_tube_deg": round_to(
                s4["specific_rotation_equilibrium"] * s4["polarimeter_tube_dm"] * b["concentration_g_per_mL"], 2),
            "sample_deg": s4["sample_rotation_deg"],
            "accept_mass_ratio": [fixed["mass_ratio"]["low"], fixed["mass_ratio"]["high"]],
            "accept_alpha_percent": [fixed["alpha_percent"]["low"], fixed["alpha_percent"]["high"]],
            "accept_angle_deg": [fixed["angle_deg"]["low"], fixed["angle_deg"]["high"]],
        },
        "stop5": {
            "first_reading_rs": n1,
            "first_factor": round_to(r1, 3),
            "first_bands_cm-1": [round_to(x * r1, 0) for x in POLYSTYRENE],
            "first_distance_km": round_to(n1 * RS_KM, -1),
            "first_speed_c": round_to(math.sqrt(1 / n1), 3),
            "accept_first_reading_rs": _window("beacon_first_reading_rs", n1, 100, 2),
            "last_reading_rs": n2,
            "last_factor": round_to(r2, 3),
            "last_bands_cm-1": [round_to(x * r2, 0) for x in POLYSTYRENE],
            "last_distance_km": round_to(n2 * RS_KM, 0),
            "last_clock_rate": round_to(1 - 1 / n2, 3),
            "accept_last_reading_rs": _window("beacon_last_reading_rs", n2, 10.0, 2),
            "last_tidal_passes_g_per_m": floor_one_figure(tidal_g_per_m(n2)),
            "last_leg_km": round_to((n1 - n2) * RS_KM, -1),
            "last_leg_beacon_ms": round_to(last_leg_ms, 0),
            "strobe_flashes_in_last_leg": round_to(last_leg_ms / s5["strobe_period_ms"], 0),
            "strobe_replay_rows": [_strobe_row(n) for n in (n1, s5["middle_reading_in_rs"], 21.8, n2)],
        },
        "return": {
            "earth_round_trip_yr": round_to(2 * d["earth_one_way_yr"], 1),
            "ship_round_trip_yr": round_to(2 * d["ship_one_way_yr"], 1),
            "earth_vial_age_yr": round_to(2 * d["earth_one_way_yr"], 2),
            "ship_vial_age_yr": round_to(2 * d["ship_one_way_yr"], 2),
            "ee_half_life_yr": b["ee_half_life_yr"],
            "ee_earth_vial_percent": round_to(d["ee_earth_percent"], 2),
            "ee_ship_vial_percent": round_to(d["ee_ship_percent"], 1),
            "accept_ee_earth_percent": _window("ee_earth_vial_percent", d["ee_earth_percent"], r["ee_earth_percent"], 2),
            "accept_ee_ship_percent": _window("ee_ship_vial_percent", d["ee_ship_percent"], r["ee_ship_percent"], 1),
        },
        "order": {key: order_for(seed, key, items) for key, items in SHUFFLED_LISTS.items()},
    }


def vectors():
    prng = mulberry32(1)
    return {
        "_about": "Written by tools/mission_values.py --write-vectors. Do not edit by hand. The game's own seed function must reproduce every value here; tools/verify_numbers.py fails if this file is out of date.",
        "prng_check": {"mulberry32_seed_1_first_three": [prng(), prng(), prng()]},
        "hash_check": {text: seed_from_text(text) for text in ("", "  ", "A Student", "a student", "20270112", "Ada Lovelace")},
        "fixed": fixed_values(),
        "missions": {str(seed): mission(seed) for seed in VECTOR_SEEDS},
    }


def vectors_text():
    return json.dumps(vectors(), indent=1, ensure_ascii=False) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Per-student values for Triplet")
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--name", type=str, default=None)
    parser.add_argument("--write-vectors", action="store_true")
    args = parser.parse_args()
    if args.write_vectors:
        with open(os.path.join(DATA, "seed_vectors.json"), "w", encoding="utf-8") as fh:
            fh.write(vectors_text())
        print("wrote data/seed_vectors.json")
    else:
        the_seed = args.seed if args.seed is not None else seed_from_text(args.name or "")
        print(json.dumps(mission(the_seed), indent=1, ensure_ascii=False))
