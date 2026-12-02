#!/bin/bash
# VÄLIAIKAINEN (päätös 121). Kierros 2: coverage-tunnisteet ja rajatun alueen haku.
python3 - <<'PY'
import re, time, io, urllib.request, urllib.error
def get(u, n=30_000_000):
    req = urllib.request.Request(u, headers={'Origin': 'https://fi.suni.auroraweather', 'User-Agent': 'probe/2'})
    t = time.time()
    try: r = urllib.request.urlopen(req, timeout=120)
    except urllib.error.HTTPError as e: r = e
    except Exception as e:
        print('VIRHE', u, repr(e)); return None, {}, 0
    d = r.read(n); dt = time.time() - t
    h = {k.lower(): v for k, v in r.headers.items()}
    print('\n===', u); print('status', getattr(r, 'status', None) or r.code, 'tavuja', len(d), 'aika %.2f s' % dt,
          {k: h[k] for k in ('content-type', 'content-encoding', 'access-control-allow-origin', 'cache-control') if k in h})
    return d, h, dt
PA = 'https://paituli.csc.fi/geoserver/ows'
LU = 'https://kartta.luke.fi/geoserver/MVMI/ows'
ids = {}
for name, base in (('paituli', PA), ('luke', LU)):
    d, _, _ = get(base + '?service=WCS&version=2.0.1&request=GetCapabilities')
    t = d.decode('utf-8', 'replace') if d else ''
    all_ids = sorted(set(re.findall(r'<wcs:CoverageId>([^<]+)<', t)))
    hit = [i for i in all_ids if re.search(r'keskipituus|dem|korkeus|height|chm|dsm|orto', i, re.I)]
    print(name, 'coverageja', len(all_ids), '\n  ' + '\n  '.join(hit))
    print('  formaatit', sorted(set(re.findall(r'<wcs:formatSupported>([^<]+)<', t))))
    ids[name] = hit
def describe(base, cid):
    d, _, _ = get(base + '?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=' + cid)
    if d:
        t = d.decode('utf-8', 'replace')
        for pat in (r'srsName="[^"]+"', r'<gml:lowerCorner>[^<]+<', r'<gml:upperCorner>[^<]+<', r'<gml:offsetVector[^>]*>[^<]+<',
                    r'<swe:nilValue[^>]*>[^<]+<', r'<swe:uom code="[^"]*"', r'<swe:interval>[^<]+<', r'<gml:high>[^<]+<', r'axisLabels="[^"]+"'):
            print('  ', sorted(set(re.findall(pat, t)))[:4])
# Rovaniemi, pohjoinen puolikiekko 3 km + reunus: 6,2 x 3,2 km
E0, E1, N0, N1 = 439900, 446100, 7376900, 7380100
def cov(base, cid, fmt='image/tiff', extra=''):
    u = (base + '?service=WCS&version=2.0.1&request=GetCoverage&coverageId=' + cid +
         '&subset=E(%d,%d)&subset=N(%d,%d)&format=%s%s' % (E0, E1, N0, N1, fmt, extra))
    d, h, dt = get(u)
    if d and d[:2] in (b'II', b'MM'):
        try:
            import rasterio, numpy as np, gzip
            with rasterio.MemoryFile(d) as m, m.open() as ds:
                a = ds.read(1)
                print('  tiff', ds.width, 'x', ds.height, ds.dtypes, 'nodata', ds.nodata, 'crs', ds.crs, 'res', ds.res,
                      'pakkaus', ds.profile.get('compress'), 'bounds', tuple(ds.bounds))
                u_, c_ = np.unique(a, return_counts=True)
                print('  min', a.min(), 'max', a.max(), 'erillisiä', len(u_), 'yleisimmät', sorted(zip(c_.tolist(), u_.tolist()), reverse=True)[:6])
                print('  gzip-koko', len(gzip.compress(d, 6)), 'raaka', a.nbytes)
        except Exception as e: print('  rasterio-virhe', repr(e))
    elif d: print('  alku', d[:400])
want = [i for i in ids.get('paituli', []) if re.search(r'keskipituus.*(2021|2023)|dem_?(2m|10m)|dem2m|dem10m|korkeusmalli', i)]
for cid in want[:8]:
    describe(PA, cid); cov(PA, cid)
for cid in [i for i in ids.get('luke', []) if re.search(r'keskipituus_(1721|1923)', i)]:
    describe(LU, cid); cov(LU, cid)
# Suora tiedosto + Range (COG?)
for u in ('https://www.nic.funet.fi/index/geodata/luke/vmi/2023/', 'https://www.nic.funet.fi/index/geodata/mml/dem10m/2019/',
          'https://www.nic.funet.fi/index/geodata/mml/dem2m/2008_latest/'):
    d, _, _ = get(u)
    if d:
        t = d.decode('latin-1')
        rows = re.findall(r'href="([^"?/][^"]*)"[^\n]*?(\d{4}-\d\d-\d\d[^<]*?)\s+([\d.]+[KMG]?)\s*<', t)
        print('  ', len(rows), [r for r in rows if re.search('keskipit|vrt|txt|pdf', r[0])][:20] or rows[:15])
        print('  linkit', re.findall(r'href="([^"?][^"]*)"', t)[:40])
PY
