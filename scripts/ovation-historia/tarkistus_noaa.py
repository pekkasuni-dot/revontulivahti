"""Tarkistus 2: oma OVATION Prime -laskenta (op2010.py, OMNI2-tuntidata) vs. NOAA:n julkaisemat arvot (kpcal-loki).

NOAA:n ovation_aurora_latest.json -arvo paikassa (kirjattu tunneittain 11.11.2026 alkaen) verrataan omaan
elektronien energiavuohon samassa paikassa ja samaan aikaan. NOAA muuntaa energiavuon todennäköisyydeksi
lineaarisella skaalauksella, jota ei ole julkaistu; se sovitetaan tässä samasta aineistosta (ov = a + b * E).
Ajo: python3 tarkistus_noaa.py <premodel-hakemisto> <omni2-hakemisto> <rivit.csv> <tulos.json>
"""
import csv, json, os, sys, datetime as dt
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import op2010

prem, omdir, rows_csv, out = sys.argv[1:5]
model = op2010.Model(prem)
sw = {}
def swy(y):
    if y not in sw:
        sw[y] = op2010.read_omni2(os.path.join(omdir, f'omni2_{y}.dat'))[1]
    return sw[y]

def mlt_bin(m):
    m = m % 24.
    return min(max(int(m * 4), 0), 95)
def mlat_bin(m):
    return min(max(int((m - 50.) * 2), 0), 79)

grid_cache = {}
def flux(t, mlat, mlt, types, realtime):
    y = t.year; doy = t.timetuple().tm_yday; sod = t.hour * 3600 + t.minute * 60 + t.second
    if realtime:   # ap_inter_sol_realtime ei pienennä kuluvan tunnin painoa
        sod = t.hour * 3600 + 3599
    key = (y, doy, sod, types)
    if key not in grid_cache:
        dF = op2010.dfdt(swy(y), y, doy, sod)
        if dF is None:
            grid_cache[key] = None
        else:
            grid_cache[key] = sum(model.grid(op2010.ATYPES.index(a), dF, doy, True) for a in types)
    g = grid_cache[key]
    return None if g is None else float(g[mlt_bin(mlt), mlat_bin(mlat)])

rows = list(csv.DictReader(open(rows_csv)))
omni_end = None
y26 = swy(2026)
last = max(i for i in range(len(y26['v'])) if y26['v'][i] > 0 and y26['mag'][i] > 0)
omni_end = dt.datetime(2026, 1, 1) + dt.timedelta(hours=last)
P = lambda s: dt.datetime.fromisoformat(s.replace('Z', '+00:00')).replace(tzinfo=None)

tulos = {'omni_loppu': omni_end.isoformat(), 'vaihtoehdot': {}}
for name, tkey, mkey, types, rt in [
        ('havaintoaika, elektronit', 'obs', 'mlt_obs', ('diff', 'mono', 'wave'), False),
        ('ennusteaika, elektronit', 'fc', 'mlt_fc', ('diff', 'mono', 'wave'), False),
        ('ennusteaika, elektronit, reaaliaikapaino', 'fc', 'mlt_fc', ('diff', 'mono', 'wave'), True),
        ('ennusteaika, elektronit + ionit', 'fc', 'mlt_fc', ('diff', 'mono', 'wave', 'ions'), False)]:
    E, O, D, PL = [], [], [], []
    for r in rows:
        t = P(r[tkey])
        if t > omni_end - dt.timedelta(hours=1):
            continue
        e = flux(t, float(r['mlat']), float(r[mkey]), types, rt)
        if e is None:
            continue
        E.append(e); O.append(float(r['ov'])); D.append(float(r['dark'])); PL.append(r['place'])
    E, O = np.array(E), np.array(O)
    b, a = np.polyfit(E, O, 1)
    pred = a + b * E
    res = {'n': int(len(E)), 'korrelaatio': float(np.corrcoef(E, O)[0, 1]), 'a': float(a), 'b': float(b),
           'keskivirhe': float(np.mean(np.abs(pred - O))), 'rmse': float(np.sqrt(np.mean((pred - O) ** 2))),
           'noaa_ka': float(O.mean()), 'noaa_max': float(O.max())}
    hi = O >= 10
    res['noaa_vah_10'] = {'n': int(hi.sum()), 'keskivirhe': float(np.mean(np.abs(pred[hi] - O[hi]))) if hi.any() else None}
    paikat = {}
    for p in sorted(set(PL)):
        m = np.array([x == p for x in PL])
        paikat[p] = {'n': int(m.sum()), 'korrelaatio': float(np.corrcoef(E[m], O[m])[0, 1]) if E[m].std() > 0 else None,
                     'keskivirhe': float(np.mean(np.abs(pred[m] - O[m])))}
    res['paikoittain'] = paikat
    tulos['vaihtoehdot'][name] = res
    print(name, {k: (round(v, 3) if isinstance(v, float) else v) for k, v in res.items() if k != 'paikoittain'})
json.dump(tulos, open(out, 'w'), indent=1, ensure_ascii=False)
