"""OVATION Prime -historia asemille: energiavuo E (elektronit + ionit, erg/cm²/s) jokaisen pimeän tunnin puolivälissä.

Syötteet: premodel-hakemisto (ovation-prime 2.3.0), OMNI2-tuntitiedostot, asemat-mlt.mjs:n tulos (MLT ja auringon
korkeus tunneittain). Arvo E vastaa NOAA:n OVATION-arvoa lineaarisesti: NOAA ≈ a + b * E (tarkistus_noaa.py,
11.–21.11.2026 a = 1,76, b = 8,03). Tunti lasketaan, kun aurinko on asemalla alle −6°.
Ajo: python3 historia.py <premodel> <omni2-hakemisto> <mlt-hakemisto> <ulos.csv.gz> [vuosi_alku vuosi_loppu]
"""
import datetime as dt
import gzip
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import op2010  # noqa: E402

prem, omdir, mltdir, out = sys.argv[1:5]
y0, y1 = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (2000, 2025)
model = op2010.Model(prem)
meta = json.load(open(os.path.join(mltdir, 'meta.json')))
T0 = dt.datetime(2000, 1, 1)
asemat = {}
for k, a in meta['asemat'].items():
    asemat[k] = (min(max(int((a['mlat'] - 50.) * 2), 0), 79),
                 np.fromfile(os.path.join(mltdir, f'{k}-mlt.f32'), np.float32),
                 np.fromfile(os.path.join(mltdir, f'{k}-sun.f32'), np.float32))

types = [op2010.ATYPES.index(a) for a in ('diff', 'mono', 'wave', 'ions')]
n_out = n_none = 0
with gzip.open(out, 'wt') as f:
    f.write('asema,t,E,dF\n')
    for y in range(y0, y1 + 1):
        _, sw = op2010.read_omni2(os.path.join(omdir, f'omni2_{y}.dat'))
        ystart = int((dt.datetime(y, 1, 1) - T0).total_seconds() // 3600)
        nh = 8784 if y % 4 == 0 else 8760
        for h in range(nh):
            i = ystart + h
            dark = [k for k, (_, _, sun) in asemat.items() if sun[i] < -6.]
            if not dark:
                continue
            doy, hour = h // 24 + 1, h % 24
            dF = op2010.dfdt(sw, y, doy, hour * 3600 + 1800)
            t = (T0 + dt.timedelta(hours=i)).strftime('%Y-%m-%dT%H:00')
            if dF is None:
                n_none += len(dark)
                continue
            g = sum(model.grid(a, dF, doy, True) for a in types)
            for k in dark:
                j, mlt, _ = asemat[k]
                ib = min(max(int((float(mlt[i]) % 24.) * 4), 0), 95)
                f.write(f'{k},{t},{g[ib, j]:.3f},{dF:.0f}\n')
                n_out += 1
        print(y, n_out, n_none, flush=True)
