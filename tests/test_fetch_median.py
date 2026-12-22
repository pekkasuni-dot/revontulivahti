"""Mallien mediaani (scripts/fetch-clouds-median.py, päätös 179).
Ajo: python3 -m unittest discover -s tests -p "test_*.py"   (numpy + Pillow)"""
import base64, importlib.util, io, json, os, sys, tempfile, unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
spec = importlib.util.spec_from_file_location('fcm', os.path.join(HERE, '..', 'scripts', 'fetch-clouds-median.py'))
fcm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fcm)
import cloud_png  # noqa: E402

H = 3600_000
T0 = 1_800_000_000_000 // H * H


def model(m, lat0, lat1, lon0, lon1, n, times, value, missing=False):
    nlat, nlon = n
    meta = {'model': m, 'run': times[0], 'generated': times[0] + 1, 'lat0': lat0, 'lat1': lat1, 'lon0': lon0, 'lon1': lon1,
            'nlat': nlat, 'nlon': nlon, 'times': times}
    if missing:
        meta['missing'] = 255
    steps = []
    for k, t in enumerate(times):
        a = np.full((nlat, nlon), value(k), dtype=float)
        if missing:
            a[0:3, -10:] = np.nan   # kaakkoiskulma puuttuu kuten IL:llä
        steps.append({'t0': t, 'vals': cloud_png.encode_masked(a)})
    return meta, steps


def world(prev_sources=None):
    hourly = [T0 + k * H for k in range(10)]
    three = [T0 + k * 3 * H for k in range(4)]
    d = {}
    for name, args in {
        'ecmwf': (55, 85, -30, 60, (121, 361), three, lambda k: 30 * k),   # 0, 30, 60, 90 -> tunneittain 0, 10, 20 ...
        'icon_eu': (55, 70.5, -23.5, 62.5, (63, 345), hourly, lambda k: 50),
        'harmonie': (55, 73.5, -1, 35, (93, 181), hourly, lambda k: 10),
        'edited': (58, 72.6, 4, 36, (74, 161), hourly, lambda k: 90),
        'gfs': (55, 85, -30, 60, (121, 361), hourly, lambda k: 70),
    }.items():
        meta, steps = model(name, *args, missing=(name == 'edited'))
        d[f'clouds-{name}-meta.json'] = meta
        for i, s in enumerate(steps):
            d[f'clouds-{name}-step{i:02d}.json'] = s
    if prev_sources is not None:
        d['clouds-median-meta.json'] = {'sources': prev_sources}
    return d


class MedianTest(unittest.TestCase):
    def run_main(self, files):
        out = tempfile.mkdtemp()
        old = (fcm.get, fcm.OUT)
        fcm.get = lambda url, attempts=3: json.loads(json.dumps(files[url[len(fcm.BASE):]]))
        fcm.OUT = out
        try:
            sys.modules.pop('cloud_png', None)
            fcm.main()
        finally:
            fcm.get, fcm.OUT = old
        return out

    def read(self, out, k):
        st = json.load(open(os.path.join(out, f'clouds-median-step{k:02d}.json')))
        return st['t0'], np.array(Image.open(io.BytesIO(base64.b64decode(st['vals']))))

    def test_median_is_third_of_five_and_ecmwf_interpolated(self):
        out = self.run_main(world())
        meta = json.load(open(os.path.join(out, 'clouds-median-meta.json')))
        self.assertEqual((meta['lat0'], meta['lat1'], meta['lon0'], meta['lon1']), (58.0, 70.5, 4.0, 35.0))
        self.assertEqual(meta['times'], [T0 + k * H for k in range(10)])   # ECMWF loppuu 9 h -> 10 tuntia
        # tunti 0: ECMWF 0, ICON 50, HARMONIE 10, IL 90, GFS 70 -> 3. pienin = 50
        t, a = self.read(out, 0)
        self.assertEqual(t, meta['generated'])   # askeleen t0 = julkaisun tunniste (sovelluksen runKey)
        self.assertEqual(int(a[100, 100]), 50)
        # tunti 7: ECMWF interpoloitu 70 -> 10, 50, 70, 70, 90 -> 70
        _, a = self.read(out, 7)
        self.assertEqual(int(a[100, 100]), 70)
        # IL:n puuttuva kulma -> ei mediaania neljästä vaan ei dataa
        _, a = self.read(out, 0)
        self.assertEqual(int(a[0, -1]), 255)

    def test_same_sources_writes_nothing(self):
        files = world()
        metas = {m: files[f'clouds-{m}-meta.json'] for m in fcm.MODELS}
        src = json.loads(json.dumps(fcm.sources_of(metas)))
        out = self.run_main(world(prev_sources=src))
        self.assertEqual(os.listdir(out), [])

    def test_bracket(self):
        self.assertEqual(fcm.bracket([0, 3, 6], 3), (1, 1, 0.0))
        self.assertEqual(fcm.bracket([0, 3, 6], 4), (1, 2, 1 / 3))
        self.assertIsNone(fcm.bracket([0, 3, 6], 7))


if __name__ == '__main__':
    unittest.main()
