#!/bin/bash
# Avoimet lähteet oikealla koodilla (MML vaatii avaimen, sitä ei testata täällä).
sudo apt-get update -qq >/dev/null 2>&1; sudo apt-get install -y -qq python3-gdal python3-numpy >/dev/null 2>&1
cd pipeline/kohdepaikat
/usr/bin/python3 testit.py 2>&1 | tail -5
/usr/bin/python3 - <<'P'
import sys, time, logging, collections
sys.path.insert(0, '.')
import numpy as np
import asetukset as A, aineistot
logging.basicConfig(level=logging.INFO, format='%(message)s')
L = aineistot.Lahteet('/tmp/tyo')
r = aineistot.Ruutu(400000, 7350000)
def koe(n, f):
    t = time.time()
    try: print('OK', n, f(), '%.0f s' % (time.time() - t), flush=True)
    except Exception as e: print('VIRHE', n, type(e).__name__, e, flush=True)
def vmi():
    a = L.puusto(r); m = a < A.VMI_EI_TULOSTA
    return a.shape, 'metsämaata %.0f %%, alle 2 m %.0f %% metsämaasta, ka %.1f m, 32766: %d' % (100*m.mean(), 100*(a[m] < 20).mean(), a[m].mean()/10, (a == 32766).sum())
koe('VMI', vmi)
def val():
    ps = L.digiroad_viivat(r, 'valaistu'); return len(ps)
koe('valaistu', val)
def hoito():
    ps = L._wfs(A.DIGIROAD_WFS, A.DIGIROAD_HOITO, r.bbox, ('arvo',), 'Digiroad')
    return len(ps), sorted(collections.Counter(p['properties'].get('arvo') for p in ps).items()), len(L.digiroad_viivat(r, 'talvihoito'))
koe('hoitoluokat', hoito)
def pis():
    P = L.pisteet(); b = (403000, 7337000, 483000, 7417000)
    out = {}
    for k, (xy, nimet) in P.items():
        m = (xy[:,0] >= b[0]) & (xy[:,0] < b[2]) & (xy[:,1] >= b[1]) & (xy[:,1] < b[3])
        out[k] = (len(xy), int(m.sum()))
    return out, 'esim.', [n for n in P['laavu'][1] if n][:5]
koe('pisteet (koko Lappi, Rovaniemen 80 km)', pis)
koe('tarkista', L.tarkista)
P
exit 0
