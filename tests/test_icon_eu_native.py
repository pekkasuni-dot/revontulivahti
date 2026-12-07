"""ICON-EU v1 (2026-12-04): osoitteet ja kolmiohilan interpolointi (scripts/icon_eu_native.py)."""
import datetime
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import icon_eu_native as ie  # noqa: E402


class IconEuNative(unittest.TestCase):
    def test_url(self):
        r = datetime.datetime(2026, 12, 4, 12, tzinfo=datetime.timezone.utc)
        self.assertEqual(ie.url(r, "CLCT", 30),
                         "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p/CLCT/r/2026-12-04T12:00/s/PT030H00M.grib2")
        self.assertEqual(ie.url(r, "V", 5, 850),
                         "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p/V/lvt1/100/lv1/85000/r/2026-12-04T12:00/s/PT005H00M.grib2")
        self.assertTrue(ie.url(r, "U_10M", 0).endswith("/U_10M/r/2026-12-04T12:00/s/PT000H00M.grib2"))

    def test_axes_same_as_published(self):
        # = julkaistu clouds-icon_eu-meta.json ennen DWD:n muutosta (nlat 249, nlon 1377)
        lat, lon = ie.axes()
        self.assertEqual((len(lat), len(lon)), (249, 1377))
        self.assertEqual((lat[0], lat[-1], lon[0], lon[-1]), (55.0, 70.5, -23.5, 62.5))

    def test_regrid_linear_field_exact_and_smooth(self):
        rng = np.random.default_rng(3)
        n = 200_000
        clat = rng.uniform(54.0, 72.0, n)
        clon = rng.uniform(-25.0, 64.0, n)
        rg = ie.Regridder(clat, clon, "u")
        lat, lon = np.meshgrid(rg.lat, rg.lon, indexing="ij")
        # Lineaarinen kenttä projektiossa -> barysentrinen interpolointi tarkka (sama orientaatio: lat nouseva).
        x = (clon - ie.PROJ_LON0) * np.cos(np.radians(clat))
        X = (lon - ie.PROJ_LON0) * np.cos(np.radians(lat))
        out = rg(2.0 * x + 3.0 * clat, "u")
        self.assertLess(np.abs(out - (2.0 * X + 3.0 * lat)).max(), 1e-6)
        # Sileä kenttä: virhe pieni, arvot pysyvät alueen sisällä (ei ylilyöntiä).
        f = lambda a, o: 50 + 50 * np.sin(np.radians(o) * 3) * np.cos(np.radians(a) * 4)
        out = rg(f(clat, clon))
        self.assertLess(np.abs(out - f(lat, lon)).max(), 0.5)
        self.assertGreaterEqual(out.min(), 0.0)
        self.assertLessEqual(out.max(), 100.0)

    def test_wrong_grid_rejected(self):
        rg = ie.Regridder(np.array([55.0, 71.0, 55.0, 71.0, 63.0]), np.array([-24.0, -24.0, 63.0, 63.0, 20.0]), "a")
        with self.assertRaises(RuntimeError):
            rg(np.zeros(4))
        with self.assertRaises(RuntimeError):
            rg(np.zeros(5), "b")


if __name__ == "__main__":
    unittest.main()
