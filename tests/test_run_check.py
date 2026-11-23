"""scripts/run_check.py: uusi ajo vai jo julkaistu (vaihe 3, 2026-11-23). Vain stdlib, verkko korvattu."""
import datetime
import json
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import run_check as rc  # noqa: E402

H = 3600_000


def ms(s):
    return int(datetime.datetime.fromisoformat(s).replace(tzinfo=datetime.timezone.utc).timestamp() * 1000)


def grib(y, mo, d, hh, mi=0):
    s0 = b"GRIB" + b"\0\0" + bytes([0, 2]) + (100).to_bytes(8, "big")
    s1 = (21).to_bytes(4, "big") + bytes([1]) + b"\0\x56\0\0" + bytes([2, 1, 1]) + y.to_bytes(2, "big") + bytes([mo, d, hh, mi, 0])
    return s0 + s1 + b"\0" * 10


class Fake:
    def __init__(self, metas, files=(), fail=(), body=None):
        self.metas, self.files, self.fail, self.body, self.asked = metas, set(files), set(fail), body, []

    def get(self, url, timeout=30):
        self.asked.append(url)
        if url.startswith(rc.PAGES_RAW):
            name = url[len(rc.PAGES_RAW):].split("?")[0]
            if name not in self.metas:
                raise OSError("404")
            return json.dumps(self.metas[name]).encode()
        if self.body is None:
            raise OSError("verkko")
        return self.body(url) if callable(self.body) else self.body

    def exists(self, url):
        self.asked.append(url)
        if url in self.fail:
            raise rc.Uncertain("503")
        return url in self.files


class RunCheckTest(unittest.TestCase):
    def test_last_steps_match_fetch_scripts(self):
        root = os.path.join(os.path.dirname(__file__), "..", "scripts")
        src = lambda f: open(os.path.join(root, f), encoding="utf-8").read()
        self.assertIn("STEPS = list(range(0, 49, 3))", src("fetch-clouds.py"))            # 48
        self.assertIn("STEPS = list(range(0, 49, 3))", src("fetch-wind-ecmwf.py"))
        self.assertIn("list(range(150, 217, 6))", src("fetch-ecmwf-7d.py"))                # 216
        self.assertIn("STEPS = list(range(0, 31))", src("fetch-clouds-icon_eu.py"))        # 30
        self.assertIn("STEPS = list(range(0, 31))", src("fetch-wind-icon_eu.py"))
        self.assertEqual(rc.LAST_STEP, {"ecmwf": 48, "ecmwf7d": 216, "icon_eu": 30})
        self.assertIn('PROBE_POINTS = ["68.0,25.0", "69.7,20.6", "65.0,25.5"]', src("fetch-clouds-edited.py"))
        self.assertIn('PRODUCER = "pal_skandinavia"', src("fetch-clouds-edited.py"))

    def test_ecmwf_urls_scda_for_06_18(self):
        self.assertEqual(rc.ecmwf_urls(ms("2026-11-23T00:00"), 48),
                         ["https://data.ecmwf.int/forecasts/20261123/00z/ifs/0p25/oper/20261123000000-48h-oper-fc.index"])
        u = rc.ecmwf_urls(ms("2026-11-23T18:00"), 48)
        self.assertEqual(len(u), 2)
        self.assertTrue(u[1].endswith("/18z/ifs/0p25/scda/20261123180000-48h-scda-fc.index"))

    def test_ecmwf_no_new_run(self):
        now = ms("2026-11-23T05:00")
        f = Fake({"clouds-ecmwf-meta.json": {"run": ms("2026-11-22T18:00"), "layerFiles": True}})
        new, why = rc.check("ecmwf", "clouds", now, f.get, f.exists)
        self.assertFalse(new, why)
        self.assertTrue(any("/20261123/00z/" in u for u in f.asked))      # 00z tarkistettiin

    def test_ecmwf_new_run(self):
        now = ms("2026-11-23T08:10")
        url = rc.ecmwf_urls(ms("2026-11-23T00:00"), 48)[0]
        f = Fake({"clouds-ecmwf-meta.json": {"run": ms("2026-11-22T18:00")}}, files=[url])
        self.assertTrue(rc.check("ecmwf", "clouds", now, f.get, f.exists)[0])

    def test_uncertain_means_fetch(self):
        now = ms("2026-11-23T08:10")
        url = rc.ecmwf_urls(ms("2026-11-23T06:00"), 48)[0]
        f = Fake({"clouds-ecmwf-meta.json": {"run": ms("2026-11-23T00:00")}}, fail=[url])
        new, why = rc.check("ecmwf", "clouds", now, f.get, f.exists)
        self.assertTrue(new); self.assertIn("epävarma", why)
        # julkaistua metaa ei saatu -> haetaan
        self.assertTrue(rc.check("ecmwf", "clouds", now, Fake({}).get, f.exists)[0])
        # run puuttuu -> haetaan
        self.assertTrue(rc.check("icon_eu", "clouds", now, Fake({"clouds-icon_eu-meta.json": {}}).get, f.exists)[0])

    def test_ecmwf_wind_uses_first_time_and_all_levels(self):
        now = ms("2026-11-23T05:00")
        metas = {f"wind-ecmwf-{lv}-meta.json": {"times": [ms("2026-11-22T18:00"), 0]} for lv in rc.WIND_LEVELS}
        self.assertFalse(rc.check("ecmwf", "wind", now, Fake(metas).get, Fake({}).exists)[0])
        metas["wind-ecmwf-300-meta.json"] = {"times": [ms("2026-11-22T12:00")]}
        url = rc.ecmwf_urls(ms("2026-11-22T18:00"), 48)[0]
        self.assertTrue(rc.check("ecmwf", "wind", now, Fake(metas).get, Fake({}, files=[url]).exists)[0])

    def test_e7d_only_00_12_runs_have_216(self):
        now = ms("2026-11-23T10:00")
        f = Fake({"e7d-0-0.json": {"run": ms("2026-11-23T00:00")}})
        self.assertFalse(rc.check("ecmwf7d", "clouds", now, f.get, f.exists)[0])
        self.assertTrue(any("-216h-" in u for u in f.asked))

    def test_icon_eu(self):
        now = ms("2026-11-23T08:55")
        pub = "2026-11-23T03:00:00+00:00"
        metas = {"clouds-icon_eu-meta.json": {"run": pub, "layerFiles": True, "fogFiles": True}}
        f = Fake(metas)
        self.assertFalse(rc.check("icon_eu", "clouds", now, f.get, f.exists)[0])
        self.assertIn(rc.icon_url(ms("2026-11-23T06:00"), "clouds"), f.asked)
        self.assertTrue(rc.icon_url(ms("2026-11-23T06:00"), "clouds").endswith(
            "/06/clct/icon-eu_europe_regular-lat-lon_single-level_2026112306_030_CLCT.grib2.bz2"))
        f2 = Fake(metas, files=[rc.icon_url(ms("2026-11-23T06:00"), "clouds")])
        self.assertTrue(rc.check("icon_eu", "clouds", now, f2.get, f2.exists)[0])
        # sumu puuttui viimeksi -> haetaan uudelleen
        metas2 = {"clouds-icon_eu-meta.json": {"run": pub, "layerFiles": True, "fogFiles": False}}
        self.assertTrue(rc.check("icon_eu", "clouds", now, Fake(metas2).get, f.exists)[0])

    def test_icon_wind_urls_match_fetch_script(self):
        u = rc.icon_url(ms("2026-11-23T06:00"), "wind", "850")
        self.assertTrue(u.endswith("/06/u/icon-eu_europe_regular-lat-lon_pressure-level_2026112306_030_850_U.grib2.bz2"), u)
        u = rc.icon_url(ms("2026-11-23T06:00"), "wind", "surface")
        self.assertTrue(u.endswith("/06/u_10m/icon-eu_europe_regular-lat-lon_single-level_2026112306_030_U_10M.grib2.bz2"), u)

    def test_grib2_reftime(self):
        self.assertEqual(rc.grib2_reftime_ms(b"xx" + grib(2026, 11, 22, 15)), ms("2026-11-22T15:00"))
        with self.assertRaises(rc.Uncertain):
            rc.grib2_reftime_ms(b"<ExceptionReport/>")

    def test_harmonie_always_fetch(self):
        f = Fake({"clouds-harmonie-meta.json": {"run": "2026-11-22T15:00:00+00:00", "times": [0, ms("2026-11-30T00:00")]}},
                 body=grib(2026, 11, 22, 15))
        new, why = rc.check("harmonie", "clouds", ms("2026-11-22T20:25"), f.get, f.exists)
        self.assertTrue(new); self.assertIn("aina", why)
        self.assertFalse(any("opendata.fmi.fi" in u for u in f.asked))

    def setUp(self):
        self._skip = rc.HARMONIE_SKIP

    def tearDown(self):
        rc.HARMONIE_SKIP = self._skip

    def test_harmonie_same_run_and_horizon(self):
        rc.HARMONIE_SKIP = True   # esikysely (pois käytöstä tuotannossa) toimii, jos se otetaan käyttöön
        now = ms("2026-11-22T20:25")
        pub = {"run": "2026-11-22T15:00:00+00:00", "times": [ms("2026-11-22T20:00"), ms("2026-11-24T02:00")],
               "layerFiles": True, "fogFiles": True}
        f = Fake({"clouds-harmonie-meta.json": pub}, body=grib(2026, 11, 22, 15))
        self.assertFalse(rc.check("harmonie", "clouds", now, f.get, f.exists)[0])     # 24.11. 02.00 >= 20.25 + 27 h
        self.assertTrue(any("producer=harmonie_scandinavia_surface" in u and "TotalCloudCover" in u for u in f.asked))
        pub2 = dict(pub, times=[0, ms("2026-11-23T22:00")])                                # ennuste lyhenisi
        self.assertTrue(rc.check("harmonie", "clouds", now, Fake({"clouds-harmonie-meta.json": pub2}, body=grib(2026, 11, 22, 15)).get, f.exists)[0])
        f3 = Fake({"clouds-harmonie-meta.json": pub}, body=grib(2026, 11, 22, 18))           # uusi ajo
        self.assertTrue(rc.check("harmonie", "clouds", now, f3.get, f3.exists)[0])

    def test_harmonie_wind_per_level_producer(self):
        rc.HARMONIE_SKIP = True
        now = ms("2026-11-22T20:35")
        metas = {f"wind-harmonie-{lv}-meta.json": {"run": ms("2026-11-22T15:00"), "times": [0, ms("2026-11-24T02:00")]}
                 for lv in rc.WIND_LEVELS}
        f = Fake(metas, body=lambda u: grib(2026, 11, 22, 18 if "pressure" in u and "levels=500" in u else 15))
        self.assertTrue(rc.check("harmonie", "wind", now, f.get, f.exists)[0])
        self.assertTrue(any("harmonie_scandinavia_pressure" in u for u in f.asked))
        # vanha meta ilman run-kenttää -> haetaan
        old = {f"wind-harmonie-{lv}-meta.json": {"times": [0, ms("2026-11-24T02:00")]} for lv in rc.WIND_LEVELS}
        self.assertTrue(rc.check("harmonie", "wind", now, Fake(old, body=grib(2026, 11, 22, 15)).get, f.exists)[0])

    def test_edited(self):
        now = ms("2026-11-23T01:25")
        body = json.dumps([{"origintime": "20261123T000000"}]).encode()
        f = Fake({"clouds-edited-meta.json": {"run": ms("2026-11-23T00:00"), "hasLayers": False, "layerFiles": False, "fogFiles": False}}, body=body)
        self.assertFalse(rc.check("edited", "clouds", now, f.get, f.exists)[0])
        f2 = Fake({"clouds-edited-meta.json": {"run": ms("2026-11-22T23:00")}}, body=body)
        self.assertTrue(rc.check("edited", "clouds", now, f2.get, f2.exists)[0])

    def test_workflows_use_check_before_dependencies(self):
        root = os.path.join(os.path.dirname(__file__), "..", ".github", "workflows")
        for wf, arg in [("pilvidata-ecmwf.yml", "ecmwf clouds"), ("wind-ecmwf.yml", "ecmwf wind"),
                        ("ecmwf-7d.yml", "ecmwf7d clouds"), ("pilvidata-icon_eu.yml", "icon_eu clouds"),
                        ("wind-icon_eu.yml", "icon_eu wind"), ("pilvidata-harmonie.yml", "harmonie clouds"),
                        ("wind-harmonie.yml", "harmonie wind"), ("pilvidata-edited.yml", "edited clouds")]:
            s = open(os.path.join(root, wf), encoding="utf-8").read()
            i, j = s.find("scripts/run_check.py " + arg), s.find("pip install")
            self.assertTrue(0 < i < j, wf)
            self.assertNotRegex(s, r"apt-get install", wf)
            self.assertRegex(s, r"needs\.fetch\.outputs\.data == 'true'", wf)


if __name__ == "__main__":
    unittest.main()
