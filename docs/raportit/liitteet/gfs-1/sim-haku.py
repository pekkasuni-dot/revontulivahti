#!/usr/bin/env python3
"""Hälytyssimulaation GFS-data (Toimeksianto 5, vaihe 2): jokaiselle hälytysajon lokiriville
(haara halytys-fcm-tila, logs/*.jsonl) se GFS-ajo, joka olisi ollut julkaistuna, ja sen
kokonaispilvisyys (alue kuten clouds-gfs-*) lokirivin hetken ympäriltä (askeleet s0..s0+2).

Julkaisusääntö = ehdotettu hakuaikataulu: haku ajo + 3 h 55 min, uusinta ajo + 4 h 25 min;
ajo on käytössä 4 min haun jälkeen, jos askel 48 oli silloin säilössä (Last-Modified).

  python3 sim-haku.py <lokihakemisto> <ulos>      (aja repon juuresta)
"""
import sys, os, json, glob, email.utils, importlib.util, urllib.request, datetime as dt
from concurrent.futures import ThreadPoolExecutor
import numpy as np
sys.path.insert(0, 'scripts')
spec = importlib.util.spec_from_file_location('g', 'scripts/fetch-clouds-gfs.py'); G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)
LOGS, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
H = 3600_000; BASE = G.SOURCES['aws']
utc = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc)
rows = [json.loads(l) for f in sorted(glob.glob(os.path.join(LOGS, '*.jsonl'))) for l in open(f) if l.strip()]
ts = sorted({int(dt.datetime.fromisoformat(r['run'].replace('Z', '+00:00')).timestamp() * 1000) for r in rows})

lm_cache = {}
def published_at(R):
    """Hetki (ms), jolloin ajo R olisi ollut sovelluksen ja hälytysajon käytössä; None = ei kummallakaan haulla."""
    if R not in lm_cache:
        try:
            with urllib.request.urlopen(urllib.request.Request(G.file_url(BASE, utc(R), 48), method='HEAD', headers=G.UA), timeout=30) as r:
                lm = int(email.utils.parsedate_to_datetime(r.headers['Last-Modified']).timestamp() * 1000)
        except Exception:
            lm = None
        lm_cache[R] = lm
    lm = lm_cache[R]
    if lm is None: return None
    for fetch in (R + 235 * 60_000, R + 265 * 60_000):
        if lm <= fetch: return fetch + 4 * 60_000
    return None
def run_for(t):
    R = (t // (6 * H)) * 6 * H
    for _ in range(6):
        p = published_at(R)
        if p is not None and p <= t: return R
        R -= 6 * H
    return None

index, need = {}, set()
for t in ts:
    R = run_for(t)
    index[utc(t).strftime('%Y-%m-%dT%H:%M:%S')] = R
    if R is None: continue
    s0 = (t - R) // H
    for s in (s0, s0 + 1, s0 + 2): need.add((R, int(s)))
print(f'lokiajoja {len(ts)}, GFS-ajoja {len({r for r in index.values() if r})}, tiedostoja {len(need)}', flush=True)

geom = {}
def one(k):
    R, s = k
    p = os.path.join(OUT, f'{R}_{s}.bin')
    if os.path.exists(p): return 0
    url = G.file_url(BASE, utc(R), s)
    rng = G.idx_ranges(G.http(url + '.idx').decode(), s)['vals']
    v, lats, lons = G.decode(G.http(url, rng))
    ln = ((lons + 180) % 360) - 180
    li = np.where((lats >= G.ECMWF_LAT0 - 1e-6) & (lats <= G.ECMWF_LAT1 + 1e-6))[0]
    lo = np.where((ln >= G.ECMWF_LON0 - 1e-6) & (ln <= G.ECMWF_LON1 + 1e-6))[0]; lo = lo[np.argsort(ln[lo])]
    sub = v[np.ix_(li, lo)]
    if lats[li[0]] > lats[li[-1]]: sub = sub[::-1, :]
    np.clip(np.round(sub), 0, 100).astype(np.uint8).tofile(p)
    return 1
with ThreadPoolExecutor(6) as ex: n = sum(ex.map(one, sorted(need)))
json.dump({'grid': {'lat0': G.ECMWF_LAT0, 'lat1': G.ECMWF_LAT1, 'lon0': G.ECMWF_LON0, 'lon1': G.ECMWF_LON1, 'nlat': 121, 'nlon': 361, 'dlat': 0.25, 'dlon': 0.25},
           'runs': index, 'published': {str(R): lm for R, lm in lm_cache.items()}}, open(os.path.join(OUT, 'index.json'), 'w'))
print('haettu', n, 'tiedostoa')
