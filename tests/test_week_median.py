"""Yhdistetty ennuste 7 vrk -ruutuihin (scripts/week_median.py, päätös 185)."""
import base64
import importlib.util
import json
import os
import sys
import tempfile
import unittest

import numpy as np

S = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts")
sys.path.insert(0, S)
import week_median as W  # noqa: E402


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), os.path.join(S, name + ".py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


H = W.H
LATS, LONS = np.arange(55, 85.01, .25), np.arange(-30, 60.01, .25)
STEPS = list(range(0, 145, 3)) + list(range(150, 217, 6))


def full(v):
    return np.full((len(LATS), len(LONS)), float(v))


class WeekMedian(unittest.TestCase):
    def test_area_same_as_map(self):
        self.assertEqual(W.AREA, load("fetch-clouds-median").AREA)

    def test_combine_counts_and_missing(self):
        e = np.array([[[10., 10.]], [[10., 10.]], [[10., 10.]]])
        a = {"gfs": {0: np.array([[20., 20.]]), 1: np.array([[20., 20.]])},
             "edited": {0: np.array([[60., np.nan]]), 1: np.array([[60., 60.]])}, "icon_eu": {0: np.array([[90., 90.]])}}
        med, n = W.combine(e, a)
        self.assertEqual(n, [4, 3, 0])                       # 2 mallia puuttuu -> alle MIN_MODELS
        self.assertEqual(med[0].tolist(), [[40, 255]])       # kahden keskimmäisen keskiarvo; puuttuva malli -> ei dataa
        self.assertEqual(med[1].tolist(), [[20, 20]])
        self.assertEqual(med[2].tolist(), [[255, 255]])

    def test_bilinear(self):
        la, lo = np.array([60., 61.]), np.array([10., 11.])
        a = np.array([[0., 100.], [np.nan, 100.]])
        r = W.bilinear(a, la, lo, [60., 60.5, 62.], [10., 10.5, 11.])
        self.assertAlmostEqual(r[0, 0], 0)                   # NaN-naapuri nollapainolla
        self.assertAlmostEqual(r[0, 1], 50)
        self.assertTrue(np.isnan(r[1, 0]) and np.isnan(r[2, 2]))
        self.assertAlmostEqual(r[1, 2], 100)

    def test_build_and_tiles(self):
        times = [s * H for s in STEPS]
        now = 10 * H
        tcc = np.stack([full(50)] * len(STEPS))

        def bad(*a):
            raise RuntimeError("404")
        fetchers = {"gfs": lambda t, la, lo: {k: full(20) for k in range(len(t))},
                    "edited": lambda t, la, lo: {k: full(80) for k in range(len(t))},
                    "icon_eu": lambda t, la, lo: {k: full(70) for k, x in enumerate(t) if x <= 120 * H}}
        r = W.build(tcc, times, LATS, LONS, now, fetchers)
        self.assertEqual(times[r["from"]], 48 * H)
        self.assertEqual(r["n"], [4 if t <= 120 * H else 3 for t in times[r["from"]:]])
        self.assertEqual(int(r["med"][0][40, 200]), 60)      # 65 N, 20 E: 20 50 70 80
        self.assertEqual(int(r["med"][-1][40, 200]), 50)
        self.assertEqual(int(r["med"][0][100, 200]), 255)    # 80 N: alueen ulkopuolella
        # ICON-EU:n haku epäonnistuu -> 3 mallia; kaksi epäonnistuu -> ei yhdistettyä
        self.assertEqual(set(W.build(tcc, times, LATS, LONS, now, {**fetchers, "icon_eu": bad})["n"]), {3})
        two = W.build(tcc, times, LATS, LONS, now, {**fetchers, "gfs": bad, "edited": bad})
        self.assertIsNone(two["med"])
        self.assertEqual(list(two["models"]), ["icon_eu"])   # oma jatko säilyy, vaikka mediaania ei lasketa
        self.assertIsNone(W.build(tcc, times, LATS, LONS, now, {k: bad for k in fetchers}))

        F = load("fetch-ecmwf-7d")
        z = np.zeros(tcc.shape, np.uint8)
        with tempfile.TemporaryDirectory() as d:
            F.write_tiles(z, z, z, LATS, LONS, times, 0, "t", outdir=d, med=r)
            self.assertEqual(len(os.listdir(d)), 432)        # tiedostojen määrä ei kasva
            with open(os.path.join(d, "e7d-4-20.json")) as f:
                t = json.load(f)
            m = base64.b64decode(t["med"])
            self.assertEqual(len(m), len(t["medN"]) * 121)
            self.assertEqual(t["medFrom"] + len(t["medN"]), len(times))
            self.assertEqual(m[0], 60)
            # Mallien oma jatko (päätös 186): ICON-EU loppuu +120 h, muut koko jakson; myös mediaanin alueen ulkopuolella
            own = {k: base64.b64decode(v["tcc"]) for k, v in t["models"].items()}
            self.assertEqual({k: len(v) // 121 for k, v in own.items()}, {"gfs": len(t["medN"]), "edited": len(t["medN"]), "icon_eu": 25})
            self.assertEqual((own["gfs"][0], own["edited"][0], own["icon_eu"][0]), (20, 80, 70))
            self.assertEqual({v["from"] for v in t["models"].values()}, {t["medFrom"]})
        with tempfile.TemporaryDirectory() as d:
            F.write_tiles(z, z, z, LATS, LONS, times, 0, "t", outdir=d, med=two)
            with open(os.path.join(d, "e7d-4-20.json")) as f:
                t = json.load(f)
            self.assertNotIn("med", t)
            self.assertEqual(list(t["models"]), ["icon_eu"])
        r["models"] = {}
        with tempfile.TemporaryDirectory() as d:
            F.write_tiles(z, z, z, LATS, LONS, times, 0, "t", outdir=d, med=r)
            with open(os.path.join(d, "e7d-11-0.json")) as f:
                self.assertNotIn("med", json.load(f))


if __name__ == "__main__":
    unittest.main()
