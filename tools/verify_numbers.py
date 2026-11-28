#!/usr/bin/env python3
"""Recompute every number quoted in HANDOFF.md and fail if one is off.

Run:  python3 tools/verify_numbers.py
Units are given in every message. A pure ratio is labelled (no unit).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")

C = 299792.458            # km/s
G = 6.6743e-11            # m^3 kg^-1 s^-2
MSUN = 1.98847e30         # kg
WIEN = 2.897771955e6      # nm K

failures = []


def check(label, value, low, high, unit):
    ok = low <= value <= high
    print(f"{'ok  ' if ok else 'FAIL'} {label}: {value:.6g} {unit}  (expected {low:g} to {high:g})")
    if not ok:
        failures.append(label)


# ---- Departure and return -------------------------------------------------
rate = math.sqrt(1 - 0.90 ** 2)
earth_one_way = 12.0 / 0.90
check("clock rate at 0.90 c", rate, 0.4355, 0.4363, "(no unit)")
check("Earth time, one way", earth_one_way, 13.3, 13.4, "yr")
check("ship time, one way", earth_one_way * rate, 5.80, 5.82, "yr")
check("Earth time, round trip", 2 * earth_one_way, 26.6, 26.7, "yr")
check("ship time, round trip", 2 * earth_one_way * rate, 11.61, 11.63, "yr")
check("wrong answer from dividing", earth_one_way / rate, 30.5, 30.6, "yr")

# ---- Stop 1 ---------------------------------------------------------------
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

# ---- Stop 2 ---------------------------------------------------------------
a = 250_000e3
m_giant = 6.0e26
period = 2 * math.pi * math.sqrt(a ** 3 / (G * m_giant))
check("moon period", period, 123_900, 124_300, "s")
check("moon period", period / 3600, 34.4, 34.6, "h")

# ---- Stop 3 ---------------------------------------------------------------
check("flash temperature", WIEN / 725, 3950, 4050, "K")
check("sodium shift at 3.4 km/s", 589.158 * 3.4 / C, 0.0060, 0.0075, "nm")
check("carboxylate to acid ratio", 10 ** (8.0 - 4.8), 1500, 1700, "(no unit)")
for n, mass in ((10, 142), (11, 156), (12, 170)):
    check(f"alkane C{n} mass", 14 * n + 2, mass, mass, "(no unit, m/z)")

# ---- Stop 4 ---------------------------------------------------------------
check("star to giant mass ratio", 1.99e30 / 6.0e26, 3200, 3400, "(no unit)")
alpha = (52.6 - 18.7) / (112.2 - 18.7)
check("alpha fraction from rotations", alpha, 0.36, 0.37, "(no unit)")
check("rotation if all D", 52.6 * 1.00 * 0.100, 5.25, 5.27, "degrees")

# ---- Stop 5 ---------------------------------------------------------------
rs = 2 * G * 10 * MSUN / (C * 1e3) ** 2 / 1e3
check("Schwarzschild radius, 10 solar masses", rs, 29.4, 29.6, "km")
for n, band in ((100, 1441), (10, 1095)):
    ratio = 1 - math.sqrt(1 / n)
    check(f"1601 band at {n} rs", 1601.4 * ratio, band - 0.6, band + 0.6, "cm^-1")
check("3027 band at 100 rs", 3027.1 * 0.9, 2723.5, 2725.0, "cm^-1")
check("2851 band at 100 rs", 2850.7 * 0.9, 2565.0, 2566.5, "cm^-1")
check("band spacing", 3027.1 / 1601.4, 1.889, 1.891, "(no unit)")
check("clock rate at 10 rs", 1 - 1 / 10, 0.9, 0.9, "(no unit)")
check("distance at 100 rs", 100 * rs, 2940, 2960, "km")
check("distance at 10 rs", 10 * rs, 294, 296, "km")
r1, r2 = 100 * rs, 10 * rs
dtau = (2 / (3 * C * math.sqrt(rs))) * (r1 ** 1.5 - r2 ** 1.5)
check("beacon time, 100 rs to 10 rs", dtau * 1000, 63, 65, "ms")
check("length of that leg", r1 - r2, 2650, 2665, "km")

# ---- Return ---------------------------------------------------------------
check("ee, Earth vial", 100 * 0.5 ** (26.67 / 4.00), 0.97, 0.99, "%")
check("ee, ship vial", 100 * 0.5 ** (11.62 / 4.00), 13.2, 13.4, "%")

# ---- Data files -----------------------------------------------------------
for name in ("mass_spectra.json", "atomic_lines.json", "ir_and_nmr.json", "nasa_links.json", "constants.json"):
    with open(os.path.join(DATA, name), encoding="utf-8") as fh:
        json.load(fh)
    print(f"ok   {name} parses")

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

with open(os.path.join(DATA, "nasa_links.json"), encoding="utf-8") as fh:
    links = json.load(fh)["links"]
beats = {l["beat"] for l in links}
for beat in ("departure", "stop1", "stop2", "stop3", "stop4", "stop5"):
    check(f"links for {beat}", sum(1 for l in links if l["beat"] == beat), 1, 99, "links")

print()
if failures:
    print(f"{len(failures)} check(s) failed: " + "; ".join(failures))
    sys.exit(1)
print("All checks passed.")
