"""Kenttä schema (päätös 126): jokainen pilvi- ja tuuliennusteen tuottaja kirjoittaa sopimuksen tunnuksen
meta-, koko- ja 7 vrk -tiedostoihin (suni-data docs/sopimukset/aurora/). Hakuskriptejä ei voi ajaa ilman verkkoa,
joten testi tarkistaa lähdekoodin."""
import pathlib
import sys
import unittest

S = pathlib.Path(__file__).resolve().parent.parent / "scripts"
sys.path.insert(0, str(S))
import data_schema  # noqa: E402

ODOTETUT = {
    "fetch-clouds.py": ["CLOUDS"],              # clouds-ecmwf.json -> myös meta
    "fetch-clouds-icon_eu.py": ["CLOUDS"],
    "fetch-clouds-harmonie.py": ["CLOUDS"],
    "fetch-clouds-edited.py": ["CLOUDS", "WIND"],   # pilvimeta + pintatuulen meta
    "fetch-ecmwf-7d.py": ["CLOUDS"],
    "fetch-wind-ecmwf.py": ["WIND"],            # wind-ecmwf-<taso>.json -> myös meta
    "fetch-wind-icon_eu.py": ["WIND"],
    "fetch-wind-harmonie.py": ["WIND"],
    "fetch-clouds-gfs.py": ["CLOUDS"],
    "fetch-wind-gfs.py": ["WIND"],
    "fetch-clouds-median.py": ["CLOUDS"],   # mallien mediaani (päätös 179)
}


class DataSchema(unittest.TestCase):
    def test_tunnukset(self):
        self.assertEqual(data_schema.CLOUDS, "suni.clouds/1")
        self.assertEqual(data_schema.WIND, "suni.wind/1")

    def test_tuottajat_kirjoittavat_kentan(self):
        for nimi, lajit in ODOTETUT.items():
            src = (S / nimi).read_text(encoding="utf-8")
            for laji in lajit:
                with self.subTest(nimi=nimi, laji=laji):
                    self.assertIn(f'"schema": data_schema.{laji}', src)

    def test_kaikki_tuottajat_mukana(self):
        kaikki = {p.name for p in S.glob("fetch-clouds*.py")} | {p.name for p in S.glob("fetch-wind-*.py")} | {"fetch-ecmwf-7d.py"}
        self.assertEqual(kaikki, set(ODOTETUT))


if __name__ == "__main__":
    unittest.main()
