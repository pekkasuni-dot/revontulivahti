#!/usr/bin/env python3
"""Ovaalimalli-selvitys (Toimeksianto 6, tehtävä 2): korjattu geomagneettinen leveys (AACGM-v2, Shepherd 2014)
vs. sovelluksen dipolimalli (aurora-core.js magLat: napa 80,7° N 72,7° W). Ei vaikutusta sovellukseen.
Vaatii: pip install aacgmv2.  Ajo: python3 scripts/ovaali/aacgm-vertailu.py [korkeus_km] [vvvv-kk-pp]"""
import sys, math, datetime as dt
import aacgmv2

PLACES = [('Oulu', 65.03, 25.41), ('Rovaniemi', 66.578, 26.015), ('Kilpisjärvi', 69.05, 20.79),
          ('Tromssa', 69.65, 18.96), ('Longyearbyen', 78.22, 15.65), ('Reykjavik', 64.15, -21.94)]

def dipole(lat, lon):  # sama kaava kuin aurora-core.js magLat
    r = math.pi / 180; la, lo, lp, op = lat * r, lon * r, 80.7 * r, -72.7 * r
    return math.asin(math.sin(la) * math.sin(lp) + math.cos(la) * math.cos(lp) * math.cos(lo - op)) / r

alt = float(sys.argv[1]) if len(sys.argv) > 1 else 110.0
day = dt.datetime.fromisoformat(sys.argv[2]) if len(sys.argv) > 2 else dt.datetime(2026, 12, 1)
print(f'| Paikka | Maantiet. | Dipoli (nyt) | AACGM-v2 {alt:.0f} km | Ero | MLT-keskiyö (UTC) |')
print('|---|---|---|---|---|---|')
for n, la, lo in PLACES:
    a, mlon, _ = aacgmv2.convert_latlon(la, lo, alt, day, method_code='G2A')
    # MLT = 0 -> UTC-hetki (haetaan 1 min tarkkuudella)
    best = min(range(0, 1440), key=lambda m: abs(((aacgmv2.convert_mlt(mlon, day + dt.timedelta(minutes=m)) + 12) % 24) - 12))
    print(f'| {n} | {la:.2f}° N | {dipole(la, lo):.1f}° | {a:.1f}° | {a - dipole(la, lo):+.1f}° | {best // 60:02d}.{best % 60:02d} |')
