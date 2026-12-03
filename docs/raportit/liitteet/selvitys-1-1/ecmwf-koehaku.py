"""Koehaku: ECMWF 0,1° vs 0,25° (Toimeksianto 4). Lataa vain tarvittavat GRIB-viestit
tavualueina AWS-peilistä, purkaa ja tallentaa kentät .npy:ksi myöhempää mittausta varten."""
import sys, json, time, urllib.request, numpy as np, eccodes, os
B = 'https://storage.googleapis.com/ecmwf-open-data'
RUN, HH = sys.argv[1], sys.argv[2]          # 20261202 00
RES = sys.argv[3]                           # 0p1 | 0p25
STEPS = list(range(0, 49, 3))
PARAMS = ['tcc', 'lcc', 'mcc', 'hcc', '10u', '10v']
LON0, LAT0, LON1, LAT1 = -30.0, 55.0, 60.0, 85.0
def get(url, rng=None):
    global t_wait, n_retry
    for i in range(40):
        try:
            rq = urllib.request.Request(url, headers={'Range': f'bytes={rng[0]}-{rng[1]}'} if rng else {})
            return urllib.request.urlopen(rq, timeout=120).read()
        except Exception as e:
            w = min(5 + 5 * i, 45); t_wait += w; n_retry += 1; time.sleep(w)
    raise SystemExit('haku epäonnistui ' + url)
suf = 'oper-fc-sfc' if RES == '0p1' else 'oper-fc'
t_wait = n_retry = 0; t_dl = t_dec = 0; nbytes = 0; out = {p: [] for p in PARAMS}; geom = None; pl_bytes = 0
for s in STEPS:
    base = f'{B}/{RUN}/{HH}z/ifs/{RES}/oper/{RUN}{HH}0000-{s}h-{suf}'
    t = time.time()
    idx = [json.loads(l) for l in get(base + '.index').decode().splitlines()]
    msgs = {}
    for p in PARAMS:
        e = next(x for x in idx if x['param'] == p)
        msgs[p] = get(base + '.grib2', (e['_offset'], e['_offset'] + e['_length'] - 1)); nbytes += len(msgs[p])
    t_dl += time.time() - t
    t = time.time()
    for p in PARAMS:
        h = eccodes.codes_new_from_message(msgs[p])
        ni, nj = eccodes.codes_get(h, 'Ni'), eccodes.codes_get(h, 'Nj')
        v = eccodes.codes_get_values(h).reshape(nj, ni)
        if geom is None:
            lats = eccodes.codes_get_array(h, 'distinctLatitudes'); lons = eccodes.codes_get_array(h, 'distinctLongitudes')
            lats = np.sort(lats)[::-1]   # N->S kuten data
            if eccodes.codes_get(h, 'jScansPositively'): lats = lats[::-1]
            ln = ((lons + 180) % 360) - 180
            li = np.where((lats >= LAT0 - 1e-6) & (lats <= LAT1 + 1e-6))[0]
            lo = np.where((ln >= LON0 - 1e-6) & (ln <= LON1 + 1e-6))[0]; lo = lo[np.argsort(ln[lo])]
            geom = (li, lo); print('hila', nj, ni, 'rajaus', len(li), len(lo), 'lat', lats[li][-1], lats[li][0], 'lon', ln[lo][0], ln[lo][-1], 'bits', eccodes.codes_get(h, 'bitsPerValue'), eccodes.codes_get(h, 'packingType'), 'date', eccodes.codes_get(h, 'dataDate'), eccodes.codes_get(h, 'dataTime'))
        sub = v[np.ix_(*geom)][::-1, :]
        out[p].append(sub.astype(np.float32))
        eccodes.codes_release(h)
    t_dec += time.time() - t
    print('step', s, flush=True)
os.makedirs(RES, exist_ok=True)
for p in PARAMS: np.save(f'{RES}/{p}.npy', np.stack(out[p]))
print(json.dumps({'res': RES, 'lataus_MB': round(nbytes / 1e6, 1), 'lataus_s': round(t_dl, 1), 'purku_s': round(t_dec, 1), 'odotus_s': t_wait, 'uusintoja': n_retry, 'lataus_ilman_odotusta_s': round(t_dl - t_wait, 1)}))
