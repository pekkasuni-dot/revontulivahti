"""Pienet aluetiedostot (scripts/cloud_tiles.py, päätös 187)."""
import json
import os
import sys
import tempfile
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import cloud_png  # noqa: E402
import cloud_tiles as T  # noqa: E402

META = {"nlat": 63, "nlon": 95, "lat0": 58.0, "lat1": 70.4, "lon0": 4.0, "lon1": 35.96, "times": [0, 3600000, 7200000]}


def data(t0=5):
    rng = np.random.default_rng(1)
    a = rng.integers(0, 101, (3, META["nlat"], META["nlon"])).astype(np.uint8)
    a[:, :4, :4] = 255
    return a, [{"t0": t0, "t0Kind": "run", "vals": cloud_png.encode_raw(x)} for x in a]


class CloudTiles(unittest.TestCase):
    def test_tiles_are_exact_cuts_and_cover_with_margin(self):
        a, steps = data()
        size = {"lat": 5, "lon": 5}
        tiles = T.build(META, steps, size)
        self.assertEqual(len(tiles), 3 * 7)
        dlat, dlon = 12.4 / 62, 31.96 / 94
        for (r, c), d in tiles.items():
            i1, j1 = d["i0"] + d["nlat"], d["j0"] + d["nlon"]
            v = cloud_png.decode(d["vals"]).reshape(d["n"], d["nlat"], d["nlon"])
            np.testing.assert_array_equal(v, a[:, d["i0"]:i1, d["j0"]:j1])
            self.assertEqual((d["t0"], d["t0Kind"]), (5, "run"))
            # Jokaisen ruudun pisteen naapurit row-1 .. row+2 ovat ruudussa tai mallin reunalla.
            for lo, hi, step, n, a0, a1 in ((r * 5, (r + 1) * 5, dlat, 63, d["i0"], i1), (c * 5, (c + 1) * 5, dlon, 95, d["j0"], j1)):
                self.assertLessEqual(a0, max(0, int(lo / step) - 1))
                self.assertGreaterEqual(a1, min(n, int((hi - 1e-6) / step) + 3))

    def test_mixed_runs_rejected(self):
        _, steps = data()
        steps[1]["t0"] = 6
        with self.assertRaises(ValueError):
            T.build(META, steps, T.SIZE)

    def test_main_marks_meta_last(self):
        _, steps = data()
        with tempfile.TemporaryDirectory() as d:
            T.OUT, old = d, T.OUT
            try:
                T.main("gfs")                      # ei dataa -> ei mitään
                self.assertEqual(os.listdir(d), [])
                json.dump(META, open(f"{d}/clouds-gfs-meta.json", "w"))
                for i, s in enumerate(steps[:2]):
                    json.dump(s, open(f"{d}/clouds-gfs-step{i:02d}.json", "w"))
                with self.assertRaises(FileNotFoundError):
                    T.main("gfs")
                self.assertNotIn("tiles", json.load(open(f"{d}/clouds-gfs-meta.json")))
                json.dump(steps[2], open(f"{d}/clouds-gfs-step02.json", "w"))
                T.main("gfs")
                m = json.load(open(f"{d}/clouds-gfs-meta.json"))
                self.assertEqual({**m, "tiles": None}, {**META, "tiles": None})
                self.assertEqual(m["tiles"], {"lat": 10, "lon": 10})
                self.assertTrue(os.path.exists(f"{d}/clouds-gfs-tile-1-3.json"))
            finally:
                T.OUT = old


if __name__ == "__main__":
    unittest.main()
