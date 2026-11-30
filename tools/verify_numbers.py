#!/usr/bin/env python3
"""Recompute every number in HANDOFF.md and in the play addendum, and fail if one is off.

Run:  python3 tools/verify_numbers.py          (add -q to print only failures and totals)

What it checks
  1. The storyboard numbers, each from its formula.
  2. The numbers the play addendum added.
  3. Both ends of every per-student range.
  4. Seeds 0, 1, 42 and 2211: every number that tools/mission_values.py gives
     is recomputed here with formulas written separately, and each answer a
     student would reach from the numbers on screen is tested against its
     accepted range. Seed 0 must equal the storyboards exactly.
  5. Every allowed value of every per-student quantity (the whole grid).
  6. The data files, the script and the seed vectors.

Units are given in every message. A pure ratio is labelled (no unit).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mission_values as mv      # noqa: E402
import render_script as rs_tool  # noqa: E402

DATA = os.path.join(HERE, "..", "data")
DOCS = os.path.join(HERE, "..", "docs")
QUIET = "-q" in sys.argv

# Constants typed here on purpose, separately from data/constants.json.
C = 299792.458            # km/s
G = 6.6743e-11            # m^3 kg^-1 s^-2
MSUN = 1.98847e30         # kg
WIEN = 2.897771955e6      # nm K
RS_SHOWN = 29.5           # km, the value on screen
NA = (589.158, 589.756)   # nm, vacuum
PS = (3026.44, 2850.20, 1601.38)  # cm^-1, polystyrene at rest: NIST SRM 1921b certified band centroids (vacuum)
SEEDS = (0, 1, 42, 2211)

failures = []
count = 0


def record(ok, text, label):
    global count
    count += 1
    if not ok:
        failures.append(label)
    if not ok or not QUIET:
        print(f"{'ok  ' if ok else 'FAIL'} {text}")


def check(label, value, low, high, unit):
    """value must lie between low and high."""
    record(low <= value <= high, f"{label}: {value:.6g} {unit}  (expected {low:g} to {high:g})", label)


def half_up(x, decimals):
    if decimals >= 0:
        k = 10 ** decimals
        return math.floor(x * k + 0.5) / k
    m = 10 ** (-decimals)
    return math.floor(x / m + 0.5) * m


def near(label, value, shown, decimals, unit):
    """value, rounded half up to the given decimals, must equal the number shown."""
    got = half_up(value, decimals)
    record(abs(got - shown) < 1e-9, f"{label}: {value:.6g} {unit} rounds to {got:g}  (shown as {shown:g})", label)


def same(label, got, expected, unit=""):
    record(got == expected, f"{label}: {got} {unit} (expected {expected})", label)


def inside(label, value, window, unit):
    record(window[0] <= value <= window[1], f"{label}: {value:.6g} {unit} is inside {window[0]:g} to {window[1]:g}", label)


def section(title):
    if not QUIET:
        print(f"\n== {title} ==")


def falling(n):
    return 1 - math.sqrt(1 / n)


def fall_time(n_from, n_to, rs_km):
    return (2 / 3) * (rs_km / C) * (n_from ** 1.5 - n_to ** 1.5)


# ---------------------------------------------------------------------------
section("1. Storyboard numbers")
rate = math.sqrt(1 - 0.90 ** 2)
earth_one_way = 12.0 / 0.90
check("clock rate at 0.90 c", rate, 0.4355, 0.4363, "(no unit)")
check("Earth time, one way", earth_one_way, 13.3, 13.4, "yr")
check("ship time, one way", earth_one_way * rate, 5.80, 5.82, "yr")
check("Earth time, round trip", 2 * earth_one_way, 26.6, 26.7, "yr")
check("ship time, round trip", 2 * earth_one_way * rate, 11.61, 11.63, "yr")
check("wrong answer from dividing", earth_one_way / rate, 30.5, 30.6, "yr")

beta = 0.0116
f = math.sqrt((1 + beta) / (1 - beta))
check("Doppler factor at 0.0116 c", f, 1.01165, 1.01169, "(no unit)")
check("closing speed", beta * C, 3470, 3485, "km/s")
check("raw carbonyl band", 1715 * f, 1734.5, 1735.5, "cm^-1")
for rest, shown in ((589.158, 582.36), (589.756, 582.95)):
    check(f"sodium {rest} nm as observed", rest / f, shown - 0.006, shown + 0.006, "nm")
f_student = 589.16 / 582.36
check("factor from the two-decimal readouts", f_student, 1.0115, 1.0118, "(no unit)")
check("speed, exact formula", (f_student ** 2 - 1) / (f_student ** 2 + 1), 0.0115, 0.0118, "c")
check("speed, short form", f_student - 1, 0.0115, 0.0118, "c")
check("corrected band", 1735 / 1.0117, 1714.5, 1715.5, "cm^-1")

a = 250_000e3
m_giant = 6.0e26
period = 2 * math.pi * math.sqrt(a ** 3 / (G * m_giant))
check("moon period", period, 123_900, 124_300, "s")
check("moon period", period / 3600, 34.4, 34.6, "h")

check("flash temperature", WIEN / 725, 3950, 4050, "K")
check("sodium shift at 3.4 km/s", 589.158 * 3.4 / C, 0.0060, 0.0075, "nm")
check("carboxylate to acid ratio (now on the back of the Stop 3 card)", 10 ** (8.0 - 4.8), 1500, 1700, "(no unit)")
for n, mass in ((10, 142), (11, 156), (12, 170)):
    check(f"alkane C{n} mass", 14 * n + 2, mass, mass, "(no unit, m/z)")

check("star to giant mass ratio", 1.99e30 / 6.0e26, 3200, 3400, "(no unit)")
alpha = (52.6 - 18.7) / (112.2 - 18.7)
check("alpha fraction from rotations", alpha, 0.36, 0.37, "(no unit)")
check("rotation if all D", 52.6 * 1.00 * 0.100, 5.25, 5.27, "degrees")

rs = 2 * G * 10 * MSUN / (C * 1e3) ** 2 / 1e3
check("Schwarzschild radius, 10 solar masses", rs, 29.4, 29.6, "km")
for n, band in ((100, 1441), (10, 1095)):
    check(f"1601 band at {n} rs", PS[2] * falling(n), band - 0.6, band + 0.6, "cm^-1")
check("3026 band at 100 rs", PS[0] * 0.9, 2723.5, 2724.5, "cm^-1")
check("2850 band at 100 rs", PS[1] * 0.9, 2564.5, 2565.5, "cm^-1")
check("band spacing", PS[0] / PS[2], 1.885, 1.895, "(no unit, shown as 1.89)")
check("clock rate at 10 rs", 1 - 1 / 10, 0.9, 0.9, "(no unit)")
check("distance at 100 rs", 100 * rs, 2940, 2960, "km")
check("distance at 10 rs", 10 * rs, 294, 296, "km")
check("beacon time, 100 rs to 10 rs", fall_time(100, 10, rs) * 1000, 63, 65, "ms")
check("length of that leg", 90 * rs, 2650, 2665, "km")
tidal_295 = 2 * G * 10 * MSUN / 295e3 ** 3 / 9.81
check("stretch along the beacon at 295 km (the storyboard says it passes 10,000)", tidal_295, 10_000, 11_000, "g per metre")

check("ee, Earth vial", 100 * 0.5 ** (26.67 / 4.00), 0.97, 0.99, "%")
check("ee, ship vial", 100 * 0.5 ** (11.62 / 4.00), 13.2, 13.4, "%")

# ---------------------------------------------------------------------------
section("2. Numbers added by the play addendum")
near("ship clock rate with the lever at 0", 1.0, 1.000, 3, "(no unit)")
for v, rate_shown, angle_shown, bow_shown in ((0.50, 0.866, 60.0, 1.73), (0.90, 0.436, 25.8, 4.36)):
    near(f"ship clock rate at {v:.2f} c", math.sqrt(1 - v * v), rate_shown, 3, "(no unit)")
    near(f"forward half of the sky at {v:.2f} c, cos(angle) = v/c", math.degrees(math.acos(v)), angle_shown, 1, "degrees")
    near(f"frequency factor at the bow at {v:.2f} c", math.sqrt((1 + v) / (1 - v)), bow_shown, 2, "(no unit)")

g_ast = (4 / 3) * math.pi * G * 1000 * 50e3
near("asteroid surface gravity, g = (4/3) pi G rho R", g_ast, 0.0140, 4, "m/s^2")
near("that gravity as a fraction of Earth's", g_ast / 9.81, 0.0014, 4, "(no unit)")
near("height of an unpowered 1.0 m/s step, v^2 / 2g", 1.0 ** 2 / (2 * g_ast), 36, 0, "m")
near("time of that step, 2v / g", 2 * 1.0 / g_ast, 143, 0, "s")
near("scoop drop from 1.5 m, sqrt(2h / g)", math.sqrt(2 * 1.5 / g_ast), 14.6, 1, "s")
near("the same drop on Earth", math.sqrt(2 * 1.5 / 9.81), 0.55, 2, "s")
near("angle at the corner of an equilateral triangle", math.degrees(math.acos(0.5)), 60.0, 1, "degrees")
near("newest message at Stop 1, sent after launch", 12.0 / 0.90 - 12.0, 1.3, 1, "yr")
near("ship orbit at 10,000 rs, with rs shown as 29.5 km", 10_000 * RS_SHOWN, 295_000, 0, "km")
near("beacon fall from 10,000 rs, with rs shown as 29.5 km", fall_time(10_000, 25, RS_SHOWN), 65.6, 1, "s")
check("the same fall with the unrounded rs (29.53 km): 65.7 s, see the check log", fall_time(10_000, 25, rs), 65.6, 65.8, "s")
for n, spacing_shown, wavelength_shown in ((100, 0.56, 611), (25, 0.63, 688), (21.8, 0.64, 700), (10, 0.73, 804)):
    near(f"strobe spacing in the replay at {n} rs", 5.00e-3 * 100 / falling(n), spacing_shown, 2, "s")
    near(f"strobe colour received at {n} rs", 550 / falling(n), wavelength_shown, 0, "nm")
check("strobe flashes in the last leg, 64 ms / 5.00 ms", fall_time(100, 10, RS_SHOWN) * 1000 / 5.00, 12, 14, "flashes")
near("middle reading at 25 rs, factor", falling(25), 0.800, 3, "(no unit)")
for rest, shown in zip(PS, (2421, 2280, 1281)):
    near(f"middle reading, {rest} band", rest * falling(25), shown, 0, "cm^-1")
near("stretch control, first spectrum", falling(100), 0.900, 3, "(no unit)")
near("stretch control, last spectrum", falling(10), 0.684, 3, "(no unit)")
near("reference D-glucose tube, 52.6 x 1.00 dm x 0.100 g/mL", 52.6 * 1.00 * 0.100, 5.26, 2, "degrees")
near("Webb card, 4.1 micrometres as a wavenumber", 1e4 / 4.1, 2440, -1, "cm^-1")
near("Webb card, 4.6 micrometres as a wavenumber", 1e4 / 4.6, 2170, -1, "cm^-1")
near("Stop 3 card, carboxylate to acid ratio", 10 ** (8.0 - 4.8), 1600, -2, "(no unit)")

# ---------------------------------------------------------------------------
section("3. Ends of the per-student ranges")
for leg, earth_shown, ship_shown in ((10.0, 11.1, 4.84), (14.0, 15.6, 6.78)):
    near(f"Earth time for a {leg} light-year leg", leg / 0.90, earth_shown, 1, "yr")
    near(f"ship time for a {leg} light-year leg", leg / 0.90 * rate, ship_shown, 2, "yr")
for b_end, band_shown in ((0.0105, 1733), (0.0145, 1740)):
    near(f"raw band at {b_end} c", 1715 * math.sqrt((1 + b_end) / (1 - b_end)), band_shown, 0, "cm^-1")
for a_km, hours_shown in ((230_000, 30.4), (270_000, 38.7)):
    near(f"moon period at {a_km} km", 2 * math.pi * math.sqrt((a_km * 1e3) ** 3 / (G * m_giant)) / 3600, hours_shown, 1, "h")
for peak, kelvin_shown in ((700, 4140), (750, 3860)):
    near(f"flash temperature for a {peak} nm peak", WIEN / peak, kelvin_shown, -1, "K")
for conc, degrees_shown in ((0.080, 4.21), (0.120, 6.31)):
    near(f"reference tube at {conc} g/mL", 52.6 * 1.00 * conc, degrees_shown, 2, "degrees")
for n, factor_shown in ((64, 0.875), (144, 0.917), (9.0, 0.667), (16.0, 0.750)):
    near(f"beacon factor at {n} rs", falling(n), factor_shown, 3, "(no unit)")

# ---------------------------------------------------------------------------
STORYBOARD = {
    "departure": {"leg_light_years": 12.0, "cruise_speed_c": 0.90, "clock_rate": 0.436, "earth_one_way_yr": 13.3,
                  "ship_one_way_yr": 5.81, "accept_ship_one_way_yr": [5.7, 5.9], "wrong_if_divided_yr": 30.6,
                  "feedback_divided_yr": [30.5, 30.6], "reply_delay_yr": 12.0},
    "stop1": {"newest_message_sent_yr_after_launch": 1.3, "newest_message_age_yr": 12.0, "closing_speed_c": 0.0116,
              "closing_speed_km_per_s": 3480, "short_form_speed_c": 0.0117, "short_form_speed_km_per_s": 3500,
              "doppler_factor": 1.0117, "factor_from_readouts": 1.0117, "accept_doppler_factor": [1.0115, 1.0118],
              "accept_speed_c": [0.0115, 0.0118], "sodium_rest_nm": [589.16, 589.76], "sodium_seen_nm": [582.36, 582.95],
              "raw_band_cm-1": 1735, "corrected_band_cm-1": 1715},
    "stop2": {"moon_orbit_radius_km": 250000, "period_s": 124100, "period_h": 34.5, "accept_period_h": [34.0, 35.0],
              "wait_one_orbit_h": 34.5},
    "stop3": {"flash_peak_nm": 725, "flash_temperature_K": 4000, "accept_temperature_K": [3900, 4100]},
    "stop4": {"concentration_g_per_mL": 0.100, "reference_tube_deg": 5.26, "sample_deg": 0.00,
              "accept_mass_ratio": [3200, 3400], "accept_alpha_percent": [36, 37], "accept_angle_deg": [59, 61]},
    "stop5": {"first_reading_rs": 100, "first_factor": 0.900, "first_bands_cm-1": [2724, 2565, 1441],
              "first_distance_km": 2950, "first_speed_c": 0.100, "accept_first_reading_rs": [95, 105],
              "last_reading_rs": 10.0, "last_factor": 0.684, "last_bands_cm-1": [2069, 1949, 1095],
              "last_distance_km": 295, "last_clock_rate": 0.900, "accept_last_reading_rs": [9.5, 10.5],
              "last_tidal_passes_g_per_m": 10000,
              "last_leg_km": 2660, "last_leg_beacon_ms": 64, "strobe_flashes_in_last_leg": 13},
    "return": {"earth_round_trip_yr": 26.7, "ship_round_trip_yr": 11.6, "earth_vial_age_yr": 26.67,
               "ship_vial_age_yr": 11.62, "ee_half_life_yr": 4.00, "ee_earth_vial_percent": 0.98,
               "ee_ship_vial_percent": 13.3, "accept_ee_earth_percent": [0.9, 1.1], "accept_ee_ship_percent": [13.0, 14.0]},
}

with open(os.path.join(DATA, "constants.json"), encoding="utf-8") as fh:
    CONST = json.load(fh)
SPEC = {k: v for k, v in CONST["per_student"].items() if not k.startswith("_")}


def shown(label, displayed, exact, decimals, unit):
    """The number on screen must be the exact value rounded to its decimals."""
    tol = 0.5 * 10 ** (-decimals) * (1 + 1e-9) + 1e-12
    record(abs(displayed - exact) <= tol, f"{label}: shown {displayed:g} {unit}, recomputed {exact:.6g} {unit}", label)


def student_ee(age_yr, half_yr):
    return 100 * 0.5 ** (age_yr / half_yr)


def check_seed(seed):
    section(f"4. Seed {seed}")
    m = mv.mission(seed)
    b = m["base"]
    t = f"seed {seed}: "

    for name, q in SPEC.items():
        steps = (b[name] - q["min"]) / q["step"]
        on_grid = q["min"] - 1e-9 <= b[name] <= q["max"] + 1e-9 and abs(steps - round(steps)) < 1e-6
        record(on_grid, f"{t}{name} = {b[name]:g} {q['unit']} is on its grid ({q['min']:g} to {q['max']:g})", t + name)

    if seed == 0:
        for part, values in STORYBOARD.items():
            for key, expected in values.items():
                same(f"{t}{part}.{key} equals the storyboard", m[part][key], expected)
        for key, items in mv.SHUFFLED_LISTS.items():
            same(f"{t}order of {key} is the storyboard's", m["order"][key], items)

    # Departure and return
    leg = b["leg_light_years"]
    v = 0.90
    r = math.sqrt(1 - v * v)
    earth = leg / v
    ship = earth * r
    d = m["departure"]
    shown(t + "clock rate", d["clock_rate"], r, 3, "(no unit)")
    shown(t + "Earth time, one way", d["earth_one_way_yr"], earth, 1, "yr")
    shown(t + "ship time, one way", d["ship_one_way_yr"], ship, 2, "yr")
    shown(t + "wrong answer from dividing", d["wrong_if_divided_yr"], earth / r, 1, "yr")
    inside(t + "student: Earth time on screen x 0.436", d["earth_one_way_yr"] * 0.436, d["accept_ship_one_way_yr"], "yr")
    inside(t + "student: exact ship time", ship, d["accept_ship_one_way_yr"], "yr")
    record(not (d["accept_ship_one_way_yr"][0] <= d["earth_one_way_yr"] <= d["accept_ship_one_way_yr"][1]),
           f"{t}Earth's clock ({d['earth_one_way_yr']:g} yr) is not accepted as the ship time", t + "Earth clock rejected")

    # Stop 1
    s1 = m["stop1"]
    bta = b["closing_speed_c"]
    fac = math.sqrt((1 + bta) / (1 - bta))
    shown(t + "newest message sent after launch", s1["newest_message_sent_yr_after_launch"], earth - leg, 1, "yr")
    shown(t + "Doppler factor", s1["doppler_factor"], fac, 4, "(no unit)")
    shown(t + "closing speed", s1["closing_speed_km_per_s"], bta * C, -1, "km/s")
    shown(t + "short-form speed", s1["short_form_speed_c"], fac - 1, 4, "c")
    for rest, seen in zip(NA, s1["sodium_seen_nm"]):
        shown(t + f"sodium {rest} nm as observed", seen, rest / fac, 2, "nm")
    shown(t + "raw carbonyl band", s1["raw_band_cm-1"], 1715 * fac, 0, "cm^-1")
    for rest2, seen in zip(s1["sodium_rest_nm"], s1["sodium_seen_nm"]):
        fs = rest2 / seen
        inside(t + f"student: factor {rest2} / {seen}", fs, s1["accept_doppler_factor"], "(no unit)")
        inside(t + "student: speed, exact formula", (fs * fs - 1) / (fs * fs + 1), s1["accept_speed_c"], "c")
        inside(t + "student: speed, short form", fs - 1, s1["accept_speed_c"], "c")
        check(t + "student: corrected band", s1["raw_band_cm-1"] / fs, 1714.4, 1715.6, "cm^-1")
    check(t + "raw band reads as an ester (nearer 1735 than 1730 or 1715)", s1["raw_band_cm-1"], 1733, 1740, "cm^-1")

    # Stop 2
    s2 = m["stop2"]
    a_m = b["moon_orbit_radius_km"] * 1e3
    per = 2 * math.pi * math.sqrt(a_m ** 3 / (G * 6.0e26))
    shown(t + "moon period", s2["period_s"], per, -2, "s")
    shown(t + "moon period", s2["period_h"], per / 3600, 1, "h")
    inside(t + "student: period with G = 6.67e-11", 2 * math.pi * math.sqrt(a_m ** 3 / (6.67e-11 * 6.0e26)) / 3600, s2["accept_period_h"], "h")
    inside(t + "student: period from the seconds on screen", s2["period_s"] / 3600, s2["accept_period_h"], "h")

    # Stop 3
    s3 = m["stop3"]
    shown(t + "flash temperature", s3["flash_temperature_K"], WIEN / b["flash_peak_nm"], -1, "K")
    inside(t + "student: 2.898e6 nm K / peak", 2.898e6 / b["flash_peak_nm"], s3["accept_temperature_K"], "K")

    # Stop 4
    s4 = m["stop4"]
    shown(t + "reference tube", s4["reference_tube_deg"], 52.6 * 1.00 * b["concentration_g_per_mL"], 2, "degrees")
    same(t + "asteroid sample", s4["sample_deg"], 0.0, "degrees")
    inside(t + "student: mass ratio", 1.99e30 / 6.0e26, s4["accept_mass_ratio"], "(no unit)")
    inside(t + "student: percent alpha", 100 * alpha, s4["accept_alpha_percent"], "%")
    inside(t + "student: angle", 60.0, s4["accept_angle_deg"], "degrees")

    # Stop 5
    s5 = m["stop5"]
    for which, n in (("first", b["beacon_first_reading_rs"]), ("last", b["beacon_last_reading_rs"])):
        fct = falling(n)
        shown(t + f"{which} factor", s5[f"{which}_factor"], fct, 3, "(no unit)")
        for rest, band in zip(PS, s5[f"{which}_bands_cm-1"]):
            shown(t + f"{which} reading, {rest} band", band, rest * fct, 0, "cm^-1")
        window = s5[f"accept_{which}_reading_rs"]
        inside(t + f"student: {which} distance from the stretch control", 1 / (1 - s5[f'{which}_factor']) ** 2, window, "rs")
        inside(t + f"student: {which} distance from the 1601 band", 1 / (1 - s5[f'{which}_bands_cm-1'][2] / 1601) ** 2, window, "rs")
        check(t + f"{which} reading keeps the polystyrene spacing", s5[f"{which}_bands_cm-1"][0] / s5[f"{which}_bands_cm-1"][2], 1.885, 1.895, "(no unit)")
    n1, n2 = b["beacon_first_reading_rs"], b["beacon_last_reading_rs"]
    shown(t + "first distance", s5["first_distance_km"], n1 * RS_SHOWN, -1, "km")
    shown(t + "first speed", s5["first_speed_c"], math.sqrt(1 / n1), 3, "c")
    shown(t + "last distance", s5["last_distance_km"], n2 * RS_SHOWN, 0, "km")
    shown(t + "beacon clock rate at the last reading", s5["last_clock_rate"], 1 - 1 / n2, 3, "(no unit)")
    shown(t + "last leg", s5["last_leg_km"], (n1 - n2) * RS_SHOWN, -1, "km")
    shown(t + "last leg on the beacon's clock", s5["last_leg_beacon_ms"], 1000 * fall_time(n1, n2, RS_SHOWN), 0, "ms")
    tidal = 2 * G * 10 * MSUN / (n2 * RS_SHOWN * 1e3) ** 3 / 9.81
    passes = s5["last_tidal_passes_g_per_m"]
    step = 10 ** math.floor(math.log10(passes))
    record(passes <= tidal < passes + step and passes % step == 0,
           f"{t}stretch at the last reading: {tidal:.5g} g per metre passes {passes:g} g per metre", t + "tidal stretch")
    inside(t + "student: divided instead of multiplied, from the numbers on screen", d["earth_one_way_yr"] / 0.436, [d["feedback_divided_yr"][0] - 0.05, d["feedback_divided_yr"][1] + 0.05], "yr")
    record(n1 > 25 > n2, f"{t}the middle reading (25 rs) lies between the first ({n1:g} rs) and the last ({n2:g} rs)", t + "middle reading")
    for row in s5["strobe_replay_rows"]:
        shown(t + f"strobe spacing at {row['at_rs']:g} rs", row["replay_spacing_s"], 0.5 / falling(row["at_rs"]), 2, "s")
        shown(t + f"strobe colour at {row['at_rs']:g} rs", row["wavelength_nm"], 550 / falling(row["at_rs"]), 0, "nm")

    # Return
    rt = m["return"]
    half = b["ee_half_life_yr"]
    shown(t + "Earth time, round trip", rt["earth_round_trip_yr"], 2 * earth, 1, "yr")
    shown(t + "ship time, round trip", rt["ship_round_trip_yr"], 2 * ship, 1, "yr")
    shown(t + "Earth vial age", rt["earth_vial_age_yr"], 2 * earth, 2, "yr")
    shown(t + "ship vial age", rt["ship_vial_age_yr"], 2 * ship, 2, "yr")
    shown(t + "ee, Earth vial", rt["ee_earth_vial_percent"], student_ee(2 * earth, half), 2, "%")
    shown(t + "ee, ship vial", rt["ee_ship_vial_percent"], student_ee(2 * ship, half), 1, "%")
    inside(t + "student: ee, Earth vial, from the age on screen", student_ee(rt["earth_vial_age_yr"], half), rt["accept_ee_earth_percent"], "%")
    inside(t + "student: ee, ship vial, from the age on screen", student_ee(rt["ship_vial_age_yr"], half), rt["accept_ee_ship_percent"], "%")

    for key, items in mv.SHUFFLED_LISTS.items():
        same(t + f"order of {key} is a reshuffle of the same items", sorted(m["order"][key]), sorted(items))
    return m


missions = {seed: check_seed(seed) for seed in SEEDS}

# ---------------------------------------------------------------------------
section("5. Every allowed value (the whole grid)")


def grid(name):
    q = SPEC[name]
    n = int(round((q["max"] - q["min"]) / q["step"])) + 1
    return [round(q["min"] + i * q["step"], q["decimals"]) for i in range(n)]


def scaled(name, value, ref_value):
    w = CONST["accepted_ranges_at_seed_0"][name]
    return [w["low"] * value / ref_value, w["high"] * value / ref_value]


bad = 0
legs = grid("leg_light_years")
for leg in legs:
    earth = leg / 0.90
    ship = earth * rate
    w = scaled("ship_time_one_way_yr", ship, 12.0 / 0.90 * rate)
    if not (w[0] <= half_up(earth, 1) * 0.436 <= w[1]) or w[0] <= earth <= w[1]:
        bad += 1
record(bad == 0, f"all {len(legs)} leg lengths: the student's ship time is accepted and Earth's clock is not", "grid: leg")

bad = 0
speeds = grid("closing_speed_c")
f_ref = math.sqrt((1 + 0.0116) / (1 - 0.0116))
for bta in speeds:
    fac = math.sqrt((1 + bta) / (1 - bta))
    raw = half_up(1715 * fac, 0)
    wf = [1 + x for x in scaled("doppler_factor_minus_1", fac - 1, f_ref - 1)]
    ws = scaled("closing_speed_c", bta, 0.0116)
    for rest in NA:
        fs = half_up(rest, 2) / half_up(rest / fac, 2)
        ok = wf[0] <= fs <= wf[1] and ws[0] <= (fs * fs - 1) / (fs * fs + 1) <= ws[1] and ws[0] <= fs - 1 <= ws[1]
        ok = ok and abs(raw / fs - 1715) <= 0.6
        if not ok:
            bad += 1
    if not (1733 <= raw <= 1740 and abs(raw - 1735) < abs(raw - 1730) and abs(raw - 1735) < abs(raw - 1715)):
        bad += 1
record(bad == 0, f"all {len(speeds)} closing speeds: factor and both speed forms accepted; raw band 1733 to 1740 cm^-1, nearest the ester value", "grid: speed")

bad = 0
orbits = grid("moon_orbit_radius_km")
t_ref = 2 * math.pi * math.sqrt(250_000e3 ** 3 / (G * 6.0e26)) / 3600
for a_km in orbits:
    hours = 2 * math.pi * math.sqrt((a_km * 1e3) ** 3 / (G * 6.0e26)) / 3600
    w = scaled("moon_period_h", hours, t_ref)
    student = 2 * math.pi * math.sqrt((a_km * 1e3) ** 3 / (6.67e-11 * 6.0e26)) / 3600
    if not (w[0] <= student <= w[1] and 30.35 <= hours <= 38.75):
        bad += 1
record(bad == 0, f"all {len(orbits)} orbit radii: period 30.4 to 38.7 h and the student's value accepted", "grid: orbit")

bad = 0
peaks = grid("flash_peak_nm")
for peak in peaks:
    w = scaled("flash_temperature_K", WIEN / peak, WIEN / 725)
    if not (w[0] <= 2.898e6 / peak <= w[1] and 3855 <= WIEN / peak <= 4145):
        bad += 1
record(bad == 0, f"all {len(peaks)} flash peaks: temperature 3,860 to 4,140 K and the student's value accepted", "grid: flash")

bad = 0
concs = grid("concentration_g_per_mL")
for conc in concs:
    if not 4.205 <= 52.6 * conc <= 6.315:
        bad += 1
record(bad == 0, f"all {len(concs)} concentrations: reference tube +4.21 to +6.31 degrees", "grid: concentration")

bad = 0
firsts, lasts = grid("beacon_first_reading_rs"), grid("beacon_last_reading_rs")
for name, values, ref_n, low_f, high_f in (("beacon_first_reading_rs", firsts, 100, 0.8745, 0.9175), ("beacon_last_reading_rs", lasts, 10.0, 0.6665, 0.7505)):
    for n in values:
        fct = falling(n)
        w = scaled(name, n, ref_n)
        from_control = 1 / (1 - half_up(fct, 3)) ** 2
        from_band = 1 / (1 - half_up(PS[2] * fct, 0) / 1601) ** 2
        if not (w[0] <= from_control <= w[1] and w[0] <= from_band <= w[1] and low_f <= fct <= high_f):
            bad += 1
record(bad == 0, f"all {len(firsts)} first and {len(lasts)} last beacon readings: factors 0.875 to 0.917 and 0.667 to 0.750, and the student's distance accepted", "grid: beacon")
record(min(firsts) > 25 > max(lasts), "the middle reading at 25 rs always lies between the first and last readings", "grid: middle reading")
bad = 0
for n in lasts:
    exact = 2 * G * 10 * MSUN / (n * RS_SHOWN * 1e3) ** 3 / 9.81
    if mv.floor_one_figure(exact) != mv.floor_one_figure(mv.tidal_g_per_m(n)) or not 2_000 <= exact <= 15_000:
        bad += 1
record(bad == 0, f"all {len(lasts)} last readings: the stretch along the beacon, 2,600 to 14,400 g per metre, rounds down the same way from either formula", "grid: tidal")
flashes = [fall_time(n1, n2, RS_SHOWN) * 1000 / 5.00 for n1 in firsts for n2 in lasts]
check("fewest strobe flashes in any student's last leg", min(flashes), 5, 30, "flashes")
check("most strobe flashes in any student's last leg", max(flashes), 5, 30, "flashes")

bad = 0
halves = grid("ee_half_life_yr")
e_ref = student_ee(2 * 12.0 / 0.90, 4.00)
s_ref = student_ee(2 * 12.0 / 0.90 * rate, 4.00)
for leg in legs:
    for half in halves:
        e_age, s_age = 2 * leg / 0.90, 2 * leg / 0.90 * rate
        we = scaled("ee_earth_vial_percent", student_ee(e_age, half), e_ref)
        ws = scaled("ee_ship_vial_percent", student_ee(s_age, half), s_ref)
        ok = we[0] <= student_ee(half_up(e_age, 2), half) <= we[1] and ws[0] <= student_ee(half_up(s_age, 2), half) <= ws[1]
        ok = ok and student_ee(e_age, half) >= 0.1 and student_ee(s_age, half) > 5 * student_ee(e_age, half)
        if not ok:
            bad += 1
record(bad == 0, f"all {len(legs) * len(halves)} pairs of leg and half-life: both vial answers accepted, and the ship's vial clearly ahead", "grid: vials")

# ---------------------------------------------------------------------------
section("6. Data files, script and seed vectors")
for name in ("mass_spectra.json", "atomic_lines.json", "ir_and_nmr.json", "nasa_links.json", "constants.json", "script.json", "seed_vectors.json", "aldol_path.json"):
    with open(os.path.join(DATA, name), encoding="utf-8") as fh:
        json.load(fh)
    record(True, f"{name} parses", name)

# the computed aldol step on the back of card 4 (tools/aldol_path.py): the new C-C bond forms, and the path as
# computed ends at (R)-3-hydroxybutanal (its alkoxide), so its mirror image, drawn beside it, is (S)
with open(os.path.join(DATA, "aldol_path.json"), encoding="utf-8") as fh:
    ald = json.load(fh)
nu, el_c = ald["roles"]["nucleophile_C"], ald["roles"]["electrophile_C"]
first, last = ald["frames"][0], ald["frames"][-1]
check("aldol path: new C-C at the start", math.dist(first[nu], first[el_c]), 2.9, 3.1, "Angstrom")
check("aldol path: new C-C in the product", math.dist(last[nu], last[el_c]), 1.45, 1.75, "Angstrom")
record(all(math.dist(a[nu], a[el_c]) >= math.dist(b[nu], b[el_c]) - 1e-9 for a, b in zip(ald["frames"], ald["frames"][1:])),
       "aldol path: the new C-C bond only ever shortens", "aldol path")
near_atoms = sorted(range(len(last)), key=lambda j: math.dist(last[j], last[el_c]))[1:5]   # the stereocentre's four neighbours
sym = ald["atoms"]
o_ = next(j for j in near_atoms if sym[j] == "O"); h_ = next(j for j in near_atoms if sym[j] == "H")
me = next(j for j in near_atoms if sym[j] == "C" and j != nu)
vec = lambda j: [last[j][k] - last[h_][k] for k in range(3)]
a_, b_, c_ = vec(o_), vec(nu), vec(me)   # CIP order: O > CH2CHO > CH3, viewed with H away
triple = (a_[1] * b_[2] - a_[2] * b_[1]) * c_[0] + (a_[2] * b_[0] - a_[0] * b_[2]) * c_[1] + (a_[0] * b_[1] - a_[1] * b_[0]) * c_[2]
record(triple < 0, "aldol path: the computed product is (R), its mirror image (S)", "aldol path")

with open(os.path.join(DATA, "mass_spectra.json"), encoding="utf-8") as fh:
    ms = json.load(fh)["compounds"]
expected_tallest = {
    "methyl_butanoate": 43, "ethyl_propanoate": 29, "pentanoic_acid": 60, "propyl_ethanoate": 43,
    "propylbenzene": 91, "isopropylbenzene": 105, "1,3,5-trimethylbenzene": 105, "1-ethyl-4-methylbenzene": 105,
    "butan-1-amine": 30, "N-ethylethanamine": 58, "2-methylpropan-2-amine": 58, "butan-2-amine": 44,
    "decane": 57, "undecane": 57, "dodecane": 57,
}
for key, mz in expected_tallest.items():
    got = max(ms[key]["peaks"], key=lambda p: p[1])[0]
    check(f"tallest peak of {key}", got, mz, mz, "(no unit, m/z)")


def noisy(key):
    """The spectrum after a thin-plume pass: peaks under 10% of the tallest are lost."""
    return {mz: pct for mz, pct in ms[key]["peaks"] if pct >= 10}


n_a, n_b, n_c = noisy("methyl_butanoate"), noisy("propylbenzene"), noisy("butan-1-amine")
record(74 in n_a and 71 in n_a and 74 not in noisy("propyl_ethanoate") and 71 not in noisy("propyl_ethanoate"),
       "noisy grain A: 74 and 71 survive for methyl butanoate and are absent for propyl ethanoate", "noisy A")
record(max(n_b, key=n_b.get) == 91 and all(max(noisy(k), key=noisy(k).get) == 105 for k in ("isopropylbenzene", "1,3,5-trimethylbenzene", "1-ethyl-4-methylbenzene")),
       "noisy grain B: 91 is still the tallest peak, against 105 for the other three", "noisy B")
record(73 not in n_c and max(n_c, key=n_c.get) == 30 and all(max(noisy(k), key=noisy(k).get) != 30 for k in ("N-ethylethanamine", "2-methylpropan-2-amine", "butan-2-amine")),
       "noisy grain C: the molecular ion at 73 is lost, and 30 is the tallest peak only for butan-1-amine", "noisy C")

with open(os.path.join(DATA, "nasa_links.json"), encoding="utf-8") as fh:
    links = json.load(fh)["links"]
urls = {l["url"] for l in links}
for beat in ("departure", "stop1", "stop2", "stop3", "stop4", "stop5"):
    check(f"links for {beat}", sum(1 for l in links if l["beat"] == beat), 1, 99, "links")

with open(os.path.join(DATA, "script.json"), encoding="utf-8") as fh:
    script = json.load(fh)
radio = {line["id"]: line for line in script["radio"]}
same("radio line ids are unique", len(radio), len(script["radio"]))
record(all(line["voice"] in ("A", "B") and line["text"].strip() for line in script["radio"]), "every radio line has a voice and words to caption", "radio lines")
record(any(line["beat"] == "stop1" for line in script["radio"]), "there is a radio line on arrival at Stop 1", "stop 1 radio")
b1 = radio["B1"]
record(b1["voice"] == "B" and b1["beat"] == "return" and all(radio[k]["voice"] == "A" for k in radio if k.startswith("A")),
       "the return line is in voice B and every outward line is in voice A", "voices")
consoles = {line["id"]: line for line in script["console_lines"]}
seed0 = missions[0]
same("return line at seed 0 gives both clocks", ("11.6 years" in rs_tool.fill(b1["text"], seed0), "26.7" in rs_tool.fill(b1["text"], seed0)), (True, True))
comms0 = rs_tool.fill(consoles["stop1.comms"]["text"], seed0)
same("Stop 1 comms line at seed 0 gives the delay", ("1.3 yr after launch" in comms0, "12.0 yr old" in comms0), (True, True))
fixed = mv.fixed_values()
quoted = {
    "stop4.thrusters": ["0.0140 m/s²", "0.0014", f"{fixed['asteroid']['unpowered_step_height_m']} m", f"{fixed['asteroid']['unpowered_step_time_s']} s"],
    "stop4.drop_result": [f"{fixed['asteroid']['scoop_drop_time_s']} s", "0.55 s"],
    "stop4.triangle": ["60.0°"],
    "stop5.strobe": ["550 nm", "5.00 ms", "100 times"],
    "stop5.lost_reading": [str(x) for x in fixed["stop5"]["middle_reading"]["bands_cm-1"]],
}
for key, pieces in quoted.items():
    record(all(p in consoles[key]["text"] for p in pieces), f"console line {key} quotes the computed numbers", "console " + key)
cards = script["evidence_cards"]
same("five evidence cards, one for each stop", [c["stop"] for c in cards], [1, 2, 3, 4, 5])
record(all(c["title"] and c["front_text"] and c["says"] and c["back"] for c in cards), "every evidence card has a front, a reading and a back", "evidence cards")
record(any("calcium" in p for p in cards[2]["back"]), "the back of the Stop 3 card carries the calcium-salt sentence", "card 3 back")
record("aldol" in " ".join(cards[3]["back"]).lower() and "back_animation" in cards[3] and cards[3]["back_question"]["answer"] in cards[3]["back_question"]["choices"],
       "the back of the Stop 4 card carries the aldol step, its animation and the light question", "card 4 back")
verdict = script["verdict"]
same("three verdict statements, the second expected, cards 3 and 4 in support", (len(verdict["statements"]), verdict["expected"], verdict["supporting_cards"]), (3, 2, [3, 4]))
record("not evidence of life" in verdict["responses"]["1"], "choosing 'life' gets NASA's line on the Bennu sugars", "verdict 1")
card_beats = {c["beat"] for c in script["mission_cards"]}
same("mission cards cover all five stops", sorted(card_beats), ["stop1", "stop2", "stop3", "stop4", "stop5"])
record(all(u in urls for c in script["mission_cards"] for u in c["links"]), "every link on a mission card is in nasa_links.json", "card links")
missing = []
for text in rs_tool.all_texts(script):
    for path in rs_tool.placeholders(text):
        for seed in SEEDS:
            try:
                rs_tool.lookup(missions[seed], path)
            except (KeyError, TypeError):
                missing.append(path)
same("every placeholder in the script has a value for every seed", sorted(set(missing)), [])

game = CONST["game"]
same("time budget", sum(game["time_budget_min"].values()), 52, "min")
same("reserve at the start", game["reserve_units"], 6, "units")
same("completion code", game["completion_code_points"], 8, "points")

prng = mv.mulberry32(1)
same("mulberry32(1), first three numbers, as JavaScript gives them", [prng(), prng(), prng()], [0.6270739405881613, 0.002735721180215478, 0.5274470399599522])
same("name to seed, as JavaScript gives it", (mv.seed_from_text(" A Student "), mv.seed_from_text("")), (2178437119, 0))

with open(os.path.join(DATA, "seed_vectors.json"), encoding="utf-8") as fh:
    record(fh.read() == mv.vectors_text(), "data/seed_vectors.json is up to date (else run tools/mission_values.py --write-vectors)", "seed vectors")
with open(os.path.join(DOCS, "script.md"), encoding="utf-8") as fh:
    record(fh.read() == rs_tool.render(0), "docs/script.md is up to date (else run tools/render_script.py --write)", "script page")
with open(os.path.join(HERE, "..", "HANDOFF.md"), encoding="utf-8") as fh:
    handoff = fh.read()
record("unlocks the next burn" not in handoff and "52 min" in handoff, "HANDOFF.md carries the addendum (nothing is locked; 52 min)", "handoff text")

print()
if failures:
    print(f"{len(failures)} of {count} checks failed: " + "; ".join(failures))
    sys.exit(1)
print(f"All checks passed. ({count} checks)")
