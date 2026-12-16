"""Tarkistus 1: oma Python-versio (op2010.py) vs. alkuperäisen IDL-koodin testiaineisto.

Paketin ovation-prime 2.3.0 hakemisto testdata/ sisältää alkuperäisellä JHU-koodilla lasketut energiavuoruudukot
24.10.2011 klo 14 – 25.10.2011 klo 03 UT (voimakas myrsky). Ajo: python3 tarkistus_testdata.py <ovation-prime_2.3.0>
"""
import glob
import json
import os
import re
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import op2010  # noqa: E402

root = sys.argv[1]
model = op2010.Model(os.path.join(root, 'premodel'))
year, sw = op2010.read_omni2(os.path.join(root, 'omni2', 'omni2_2011.dat'))

tulos = []
for path in sorted(glob.glob(os.path.join(root, 'testdata', 'ov_*_Eflux_2011_*.txt'))):
    m = re.search(r'ov_(\w+)_Eflux_2011_(\d\d)(\d\d)_(\d\d)(\d\d)\.txt', path)
    an, mo, dd, hh, mi = m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5))
    a = op2010.ATYPES.index(an)
    import datetime as dt
    t = dt.datetime(2011, mo, dd, hh, mi)
    doy = t.timetuple().tm_yday
    sod = hh * 3600 + mi * 60
    dF = op2010.dfdt(sw, 2011, doy, sod)
    ref = np.zeros((96, 80))
    for line in open(path):
        p = line.split()
        if len(p) != 3:
            continue
        try:
            mlt, mlat, v = float(p[0]), float(p[1]), float(p[2])
        except ValueError:
            continue
        i, j = int(round((mlt - 0.001) / 0.25)), int(round((mlat - 50.0) / 0.5))
        if 0 <= i < 96 and 0 <= j < 80:
            ref[i, j] = v
    r = {'tiedosto': os.path.basename(path), 'dF': dF}
    for interp in (False, True):
        g = model.grid(a, dF, doy, interpolate=interp) if dF is not None else np.zeros((96, 80))
        g = np.round(g, 2)
        d = np.abs(g - ref)
        r['interp' if interp else 'ilman'] = {'max_ero': float(d.max()), 'eri_ruutuja': int((d > 0.011).sum()),
                                              'summa_oma': float(g.sum()), 'summa_ref': float(ref.sum())}
    tulos.append(r)
    print(r['tiedosto'], f"dF={dF:.0f}" if dF else 'dF=None',
          'ilman', r['ilman']['max_ero'], r['ilman']['eri_ruutuja'],
          'interp', r['interp']['max_ero'], r['interp']['eri_ruutuja'],
          'summat', round(r['interp']['summa_oma'], 1), round(r['interp']['summa_ref'], 1))
json.dump(tulos, open(sys.argv[2], 'w') if len(sys.argv) > 2 else sys.stdout, indent=1)
