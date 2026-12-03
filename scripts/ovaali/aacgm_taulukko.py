#!/usr/bin/env python3
"""Toimeksianto 6 B (3.12.2026, SELVITYS, ei sovelluksessa): korjattu geomagneettinen leveys (AACGM-v2) taulukoksi
sovelluksen alueelle ja arvio taulukon koosta ja tarkkuudesta.

Riippuvuus: pip install aacgmv2 numpy  (aacgmv2 2.7.1, MIT; IGRF-14, voimassa 2030 asti)
Käyttö: python3 scripts/ovaali/aacgm_taulukko.py [tulos.json]

Tulostaa: taulukon koon eri hilavälillä, bilineaarisen interpoloinnin virheen tiheään hilaan nähden, MLT-kaavan
virheen aacgmv2.convert_mlt:iin nähden ja kirjoittaa 1° taulukon (JSON) annettuun polkuun.
Alue = ECMWF-pilvialue 55–85 °N, 30 °W–60 °E (sovelluksen laajin malli), korkeus 110 km (revontulien alaraja).
"""
import sys, json, gzip, math, datetime as dt
import numpy as np
import aacgmv2

LAT0, LAT1, LON0, LON1 = 55.0, 85.0, -30.0, 60.0
ALT_KM = 110.0
EPOCH = dt.datetime(2027, 1, 1)


def grid(step):
    lats = np.arange(LAT0, LAT1 + 1e-9, step)
    lons = np.arange(LON0, LON1 + 1e-9, step)
    mlat = np.zeros((len(lats), len(lons)))
    mlon = np.zeros_like(mlat)
    for i, la in enumerate(lats):
        a, b, _ = aacgmv2.convert_latlon_arr(np.full(len(lons), la), lons, ALT_KM, EPOCH, method_code='G2A')
        mlat[i], mlon[i] = a, b
    return lats, lons, mlat, mlon


def bilinear(lats, lons, f, la, lo):
    step = lats[1] - lats[0]
    x = (lo - lons[0]) / step
    y = (la - lats[0]) / step
    i = min(int(y), len(lats) - 2)
    j = min(int(x), len(lons) - 2)
    ty, tx = y - i, x - j
    return (f[i, j] * (1 - ty) * (1 - tx) + f[i, j + 1] * (1 - ty) * tx
            + f[i + 1, j] * ty * (1 - tx) + f[i + 1, j + 1] * ty * tx)


def subsolar(t):
    """Auringon alapiste (lat, lon) asteina, NOAA:n yksinkertaistettu kaava."""
    jd = (t - dt.datetime(2000, 1, 1, 12)).total_seconds() / 86400.0
    g = math.radians((357.529 + 0.98560028 * jd) % 360)
    q = (280.459 + 0.98564736 * jd) % 360
    L = math.radians((q + 1.915 * math.sin(g) + 0.020 * math.sin(2 * g)) % 360)
    e = math.radians(23.439 - 0.00000036 * jd)
    dec = math.degrees(math.asin(math.sin(e) * math.sin(L)))
    ra = math.degrees(math.atan2(math.cos(e) * math.sin(L), math.cos(L)))
    gmst = (280.46061837 + 360.98564736629 * jd) % 360
    lon = ((ra - gmst + 180) % 360) - 180
    return dec, lon


# Dipolin pohjoisnapa (IGRF-14, 2026–2027): sama tyyppinen kaava kuin aurora-core.js magLat (80,7 / −72,7).
POLE_LAT, POLE_LON = 80.8, -72.6


def dipole_mlon(la, lo):
    r = math.radians
    lap, lop = r(POLE_LAT), r(POLE_LON)
    la, lo = r(la), r(lo)
    y = math.cos(la) * math.sin(lo - lop)
    x = math.cos(lap) * math.sin(la) - math.sin(lap) * math.cos(la) * math.cos(lo - lop)
    return math.degrees(math.atan2(y, -x))


def mlt_simple(mlon, t):
    """MLT = 12 + (paikan AACGM-pituus − auringon alapisteen dipolipituus) / 15."""
    sla, slo = subsolar(t)
    return (12 + (mlon - dipole_mlon(sla, slo)) / 15) % 24


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else None
    fine = grid(0.25)
    for step in (0.5, 1.0, 2.0):
        lats, lons, mlat, mlon = grid(step)
        n = mlat.size
        raw = n * 2 * 2   # kaksi int16-arvoa (0,01°)
        packed = np.stack([np.round(mlat * 100), np.round(mlon * 100)]).astype('<i2').tobytes()
        gz = len(gzip.compress(packed, 9))
        errs = []
        fl, fo, fm, _ = fine
        for i in range(0, len(fl), 3):
            for j in range(0, len(fo), 3):
                errs.append(abs(bilinear(lats, lons, mlat, fl[i], fo[j]) - fm[i, j]))
        errs = np.array(errs)
        print(f'hila {step}°: {len(lats)} x {len(lons)} = {n} pistettä, int16 {raw/1024:.1f} kt, gzip {gz/1024:.1f} kt, '
              f'interpolointivirhe ka {errs.mean():.3f}°, max {errs.max():.3f}°')
    # MLT-kaavan virhe vs. aacgmv2.convert_mlt (kaikki tunnit, joka 5. päivä, kolme pistettä)
    lats, lons, mlat, mlon = grid(1.0)
    d = []
    for (la, lo) in [(66.5, 25.7), (78.2, 15.6), (60.0, -20.0), (69.6, 19.0), (64.0, 55.0)]:
        _, mo, _ = aacgmv2.get_aacgm_coord(la, lo, ALT_KM, EPOCH)
        for day in range(0, 365, 5):
            for h in range(24):
                t = dt.datetime(2027, 1, 1) + dt.timedelta(days=day, hours=h)
                ref = float(np.atleast_1d(aacgmv2.convert_mlt(mo, t))[0])
                e = (mlt_simple(mo, t) - ref + 12) % 24 - 12
                d.append(abs(e))
    d = np.array(d)
    print(f'MLT-kaava vs. aacgmv2.convert_mlt: ka {d.mean()*60:.1f} min, 95 % {np.percentile(d,95)*60:.1f} min, max {d.max()*60:.1f} min')
    if out:
        json.dump({'note': 'AACGM-v2 (aacgmv2 2.7.1, IGRF-14), 110 km, epookki 2027-01-01; SELVITYS, ei sovelluksessa',
                   'lat0': LAT0, 'lon0': LON0, 'step': 1.0, 'nlat': len(lats), 'nlon': len(lons),
                   'mlat': np.round(mlat, 2).tolist(), 'mlon': np.round(mlon, 2).tolist()}, open(out, 'w'))
        print('->', out)


if __name__ == '__main__':
    main()
