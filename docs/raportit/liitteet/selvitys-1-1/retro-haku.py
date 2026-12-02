#!/usr/bin/env python3
"""Jälkikäteinen asemavertailu (Toimeksianto 4, jatko): hakee arkistoista ennusteen samoille
lokiriveille, paikoille ja pituuksille kuin ennuste-loki (scripts/forecast-log.mjs).

Sääntö kuten lokissa: rivin hetkellä t käytetään uusinta ajoa, joka oli silloin julkaistu
(säilön Last-Modified <= t). Arvo kohdetunnille: bilineaarinen paikassa, lineaarinen ajassa.

  python3 retro-haku.py --model gfs|ukmo|ecmwf --log <ennuste-loki-hakemisto> --out tulos.json [--limit N]
Lähteet: gfs (NOAA GFS 0,25°), ukmo (Met Office Global 10 km), ecmwf -> e025, e01 (kumpikin oman
julkaisuaikansa mukaan) ja e01s (0,1° samasta ajosta kuin e025 = pelkkä tarkkuuden vaikutus).
"""
import sys, os, json, glob, time, argparse, threading, datetime as dt, urllib.request, urllib.error, email.utils
from concurrent.futures import ThreadPoolExecutor
import numpy as np

PLACES = [('oulu', 65.03, 25.41), ('rovaniemi', 66.578, 26.015), ('levi', 67.8, 24.8), ('sodankyla', 67.42, 26.6),
          ('kilpisjarvi', 69.05, 20.79), ('utsjoki', 69.908, 27.027), ('lyngen', 69.75, 20.6)]   # = scripts/vertailu/core.mjs
H = 3600_000
ap = argparse.ArgumentParser(); ap.add_argument('--model', required=True); ap.add_argument('--log', required=True)
ap.add_argument('--out', required=True); ap.add_argument('--limit', type=int, default=0); ap.add_argument('--threads', type=int, default=8)
A = ap.parse_args()
DEC = threading.Lock()   # eccodes ja netCDF4/HDF5 eivät ole säieturvallisia
stat = {'get': 0, 'head': 0, 'bytes': 0, 'retry': 0, 'miss': 0}

def http(url, rng=None, head=False, tries=6):
    """-> (data|None, last_modified_ms) tai None (404)."""
    for i in range(tries):
        try:
            rq = urllib.request.Request(url, method='HEAD' if head else 'GET', headers={'Range': f'bytes={rng[0]}-{rng[1]}'} if rng else {})
            with urllib.request.urlopen(rq, timeout=120) as r:
                b = None if head else r.read()
                lm = r.headers.get('Last-Modified')
                stat['head' if head else 'get'] += 1; stat['bytes'] += len(b or b'')
                return b, int(email.utils.parsedate_to_datetime(lm).timestamp() * 1000) if lm else None
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): stat['miss'] += 1; return None
            stat['retry'] += 1; time.sleep(2 + 4 * i)
        except Exception:
            stat['retry'] += 1; time.sleep(2 + 4 * i)
    stat['miss'] += 1
    return None

def bilin(grid_get, lat_first, dlat, lon_first, dlon, nlat, nlon, wrap=True):
    """Arvot paikoille; grid_get(i, j) -> arvo. Hila säännöllinen, indeksi = (koord - first) / d."""
    out = []
    for _, la, lo in PLACES:
        y = (la - lat_first) / dlat; x = ((lo - lon_first) % 360) / dlon
        i0 = min(max(int(np.floor(y)), 0), nlat - 2); j0 = int(np.floor(x)); fy = y - i0; fx = x - j0
        j1 = (j0 + 1) % nlon if wrap else min(j0 + 1, nlon - 1)
        v = (grid_get(i0, j0) * (1 - fx) + grid_get(i0, j1) * fx) * (1 - fy) + (grid_get(i0 + 1, j0) * (1 - fx) + grid_get(i0 + 1, j1) * fx) * fy
        out.append(round(float(v), 1))
    return out

def grib_points(msg, scale):
    import eccodes
    DEC.acquire(); h = eccodes.codes_new_from_message(msg)
    try:
        ni, nj = eccodes.codes_get(h, 'Ni'), eccodes.codes_get(h, 'Nj')
        la0 = eccodes.codes_get(h, 'latitudeOfFirstGridPointInDegrees'); la1 = eccodes.codes_get(h, 'latitudeOfLastGridPointInDegrees')
        lo0 = eccodes.codes_get(h, 'longitudeOfFirstGridPointInDegrees')
        v = eccodes.codes_get_values(h).reshape(nj, ni)
        return bilin(lambda i, j: v[i, j] * scale, la0, (la1 - la0) / (nj - 1), lo0, 360.0 / ni, nj, ni)
    finally:
        eccodes.codes_release(h); DEC.release()

ymd = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc)

class GFS:
    name = 'gfs'; cycle = 6
    B = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com'
    def steps(self, run): return list(range(1, 121)) + list(range(123, 385, 3))
    def url(self, run, s): d = ymd(run); return f'{self.B}/gfs.{d:%Y%m%d}/{d:%H}/atmos/gfs.t{d:%H}z.pgrb2.0p25.f{s:03d}'
    def avail(self, run, s):
        r = http(self.url(run, s), head=True); return r and r[1]
    def value(self, run, s):
        r = http(self.url(run, s) + '.idx')
        if not r: return None
        L = r[0].decode().splitlines()
        for k, l in enumerate(L):
            if f':TCDC:entire atmosphere:{s} hour fcst:' in l:
                a = int(l.split(':')[1]); b = int(L[k + 1].split(':')[1]) - 1 if k + 1 < len(L) else a + 3_000_000
                m = http(self.url(run, s), (a, b))
                return m and grib_points(m[0], 1.0)
        return None

class UKMO:
    name = 'ukmo'; cycle = 6
    B = 'https://met-office-atmospheric-model-data.s3.eu-west-2.amazonaws.com/global-deterministic-10km'
    def steps(self, run):
        mx = 168 if ymd(run).hour in (0, 12) else 69
        return [s for s in list(range(0, 55)) + list(range(57, 145, 3)) + list(range(150, 169, 6)) if s <= mx]
    def url(self, run, s): return f'{self.B}/{ymd(run):%Y%m%dT%H00Z}/{ymd(run + s * H):%Y%m%dT%H00Z}-PT{s:04d}H00M-cloud_amount_of_total_cloud.nc'
    def avail(self, run, s):
        r = http(self.url(run, s), head=True); return r and r[1]
    def value(self, run, s):
        import netCDF4
        r = http(self.url(run, s))
        if not r: return None
        DEC.acquire(); d = netCDF4.Dataset('m', memory=r[0])
        try:
            la = d['latitude'][:]; lo = d['longitude'][:]; v = d['cloud_area_fraction']
            cache = {}
            def g(i, j):
                if (i, j) not in cache: cache[(i, j)] = float(v[i, j]) * 100
                return cache[(i, j)]
            return bilin(g, float(la[0]), float(la[1] - la[0]), float(lo[0]), float(lo[1] - lo[0]), len(la), len(lo))
        finally:
            d.close(); DEC.release()

class ECMWF:
    cycle = 6
    BS = ['https://storage.googleapis.com/ecmwf-open-data', 'https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com']
    def __init__(self, res): self.res = res; self.name = 'e' + res.replace('0p', '0'); self.idx = {}
    def steps(self, run): return list(range(0, 145, 3))
    def urls(self, run, s):
        d = ymd(run); suf = 'oper-fc-sfc' if self.res == '0p1' else 'oper-fc'
        return [f'{b}/{d:%Y%m%d}/{d:%H}z/ifs/{self.res}/{st}/{d:%Y%m%d%H}0000-{s}h-{suf}' for b in self.BS for st in ('oper', 'scda')]
    def index(self, run, s):
        k = (run, s)
        if k not in self.idx:
            self.idx[k] = None
            for u in self.urls(run, s):
                r = http(u + '.index', tries=3)
                if r: self.idx[k] = (u, r[0], r[1]); break
        return self.idx[k]
    def avail(self, run, s):
        r = self.index(run, s); return r and r[2]
    def value(self, run, s):
        r = self.index(run, s)
        if not r: return None
        for l in r[1].decode().splitlines():
            e = json.loads(l)
            if e['param'] == 'tcc':
                m = http(r[0] + '.grib2', (e['_offset'], e['_offset'] + e['_length'] - 1))
                return m and grib_points(m[0], 100.0)
        return None

class Cache:
    """Säieturvallinen muisti: sama (ajo, askel) haetaan vain kerran."""
    def __init__(self, fn): self.fn = fn; self.d = {}; self.lk = threading.Lock(); self.kl = {}
    def __call__(self, *k):
        with self.lk:
            if k in self.d: return self.d[k]
            l = self.kl.setdefault(k, threading.Lock())
        with l:
            with self.lk:
                if k in self.d: return self.d[k]
            v = self.fn(*k)
            with self.lk: self.d[k] = v
            return v

class Src:
    def __init__(self, m): self.m = m; self.avail = Cache(m.avail); self.val = Cache(m.value)
    def bracket(self, run, T):
        s = (T - run) / H; st = self.m.steps(run)
        if s < st[0] or s > st[-1]: return None
        if s in st: return [int(s)]
        a = max(x for x in st if x < s); b = min(x for x in st if x > s); return [a, b]
    def at(self, run, T):
        br = self.bracket(run, T)
        if not br: return None
        vs = [self.val(run, s) for s in br]
        if any(v is None for v in vs): return None
        if len(br) == 1: return vs[0]
        f = ((T - run) / H - br[0]) / (br[1] - br[0])
        return [round(a + (b - a) * f, 1) for a, b in zip(*vs)]
    def pick(self, t, T):
        """Uusin ajo, jonka tarvittavat askeleet olivat julkaistu hetkellä t."""
        c = self.m.cycle * H; run = (t // c) * c
        for _ in range(10):
            br = self.bracket(run, T)
            if br:
                av = [self.avail(run, s) for s in br]
                if all(a is not None and a <= t for a in av):
                    v = self.at(run, T)
                    if v is not None: return run, v
            run -= c
        return None, None

rows = []
for f in sorted(glob.glob(os.path.join(A.log, 'logs', '*.jsonl'))):
    for l in open(f):
        if l.strip(): rows.append(json.loads(l))
tasks = []
for r in rows:
    leads = sorted({int(L) for p in r.get('places', {}).values() for by in (p.get('fc') or {}).values() for L in by})
    t = int(dt.datetime.fromisoformat(r['t'].replace('Z', '+00:00')).timestamp() * 1000)
    for L in leads: tasks.append((r['t'], t, L, (t // H) * H + L * H))
if A.limit: tasks = tasks[::max(1, len(tasks) // A.limit)][:A.limit]
print(f'{A.model}: rivejä {len(rows)}, (rivi, pituus) -pareja {len(tasks)}', flush=True)

iso = lambda ms: ymd(ms).strftime('%Y-%m-%dT%H:%MZ') if ms is not None else None
if A.model == 'ecmwf':
    e25, e01 = Src(ECMWF('0p25')), Src(ECMWF('0p1'))
    def work(k):
        rt, t, L, T = k
        r25, v25 = e25.pick(t, T); r01, v01 = e01.pick(t, T)
        o = {'e025': {'run': iso(r25), 'v': v25}, 'e01': {'run': iso(r01), 'v': v01}}
        if r25 is not None: o['e01s'] = {'run': iso(r25), 'v': v01 if r01 == r25 else e01.at(r25, T)}
        return o
else:
    S = Src({'gfs': GFS, 'ukmo': UKMO}[A.model]())
    def work(k):
        rt, t, L, T = k
        run, v = S.pick(t, T); return {S.m.name: {'run': iso(run), 'v': v}}
out = {}; done = 0; t0 = time.time()
def run1(k):
    try: return k, work(k)
    except Exception as e: return k, {'err': repr(e)[:200]}
with ThreadPoolExecutor(A.threads) as ex:
    for k, o in ex.map(run1, tasks):
        out[f'{k[0]}|{k[2]}'] = o; done += 1
        if done % 100 == 0: print(f'  {done}/{len(tasks)}  {time.time() - t0:.0f} s  {stat}', flush=True)
errs = sum(1 for o in out.values() if 'err' in o); nul = sum(1 for o in out.values() for s in o.values() if isinstance(s, dict) and s.get('v') is None)
print(f'valmis {time.time() - t0:.0f} s, virheitä {errs}, puuttuvia {nul}, {stat}', flush=True)
json.dump({'model': A.model, 'places': [p[0] for p in PLACES], 'stat': stat, 'rows': out}, open(A.out, 'w'), separators=(',', ':'))
