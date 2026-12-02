"""GFS-hakuskriptin puhtaat osat (scripts/fetch-clouds-gfs.py): .idx-rivien tulkinta ja ajoehdokkaat.
Ajo: python3 -m unittest discover -s tests -p "test_*.py"."""
import datetime, importlib.util, os, sys, unittest

SCRIPTS = os.path.join(os.path.dirname(__file__), '..', 'scripts')
sys.path.insert(0, SCRIPTS)
spec = importlib.util.spec_from_file_location('fetch_clouds_gfs', os.path.join(SCRIPTS, 'fetch-clouds-gfs.py'))
gfs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gfs)

IDX6 = """629:439000000:d=2026120200:SUNSD:surface:6 hour fcst:
630:440181986:d=2026120200:LCDC:low cloud layer:6 hour fcst:
631:440979644:d=2026120200:LCDC:low cloud layer:0-6 hour ave fcst:
632:441854747:d=2026120200:MCDC:middle cloud layer:6 hour fcst:
633:442446054:d=2026120200:MCDC:middle cloud layer:0-6 hour ave fcst:
634:443129283:d=2026120200:HCDC:high cloud layer:6 hour fcst:
635:443868406:d=2026120200:HCDC:high cloud layer:0-6 hour ave fcst:
636:444771059:d=2026120200:TCDC:entire atmosphere:6 hour fcst:
637:445612439:d=2026120200:TCDC:entire atmosphere:0-6 hour ave fcst:
650:459968079:d=2026120200:TCDC:convective cloud layer:6 hour fcst:
198:153289277:d=2026120200:TCDC:50 mb:6 hour fcst:
"""
IDX0 = """608:426810238:d=2026120206:LCDC:low cloud layer:anl:
609:427594414:d=2026120206:MCDC:middle cloud layer:anl:
610:428182855:d=2026120206:HCDC:high cloud layer:anl:
611:428923058:d=2026120206:TCDC:entire atmosphere:anl:
612:429700000:d=2026120206:HLCY:3000-0 m above ground:anl:
"""


class GfsIdx(unittest.TestCase):
    def test_hetkellisarvot_ei_keskiarvoja(self):
        r = gfs.idx_ranges(IDX6, 6)
        self.assertEqual(r['valsLow'], (440181986, 440979643))
        self.assertEqual(r['valsMid'], (441854747, 442446053))
        self.assertEqual(r['valsHigh'], (443129283, 443868405))
        self.assertEqual(r['vals'], (444771059, 445612438))    # entire atmosphere, ei painepinta eikä konvektiivinen

    def test_askel_0_on_analyysi(self):
        r = gfs.idx_ranges(IDX0, 0)
        self.assertEqual(r['vals'], (428923058, 429699999))
        self.assertEqual(set(r), {'vals', 'valsLow', 'valsMid', 'valsHigh'})

    def test_puuttuva_kentta_on_virhe(self):
        with self.assertRaises(RuntimeError):
            gfs.idx_ranges(IDX6.replace('HCDC', 'XXXX'), 6)
        with self.assertRaises(RuntimeError):
            gfs.idx_ranges(IDX6, 7)      # väärä askel

    def test_ajoehdokkaat_ja_osoite(self):
        now = datetime.datetime(2026, 12, 2, 14, 40, tzinfo=datetime.timezone.utc)
        c = gfs.candidate_runs(now)
        self.assertEqual([r.hour for r in c], [12, 6, 0, 18, 12])
        self.assertEqual(c[3].day, 1)
        self.assertEqual(gfs.file_url('B', c[1], 48), 'B/gfs.20261202/06/atmos/gfs.t06z.pgrb2.0p25.f048')

    def test_askeleet_ja_alue(self):
        self.assertEqual(gfs.STEPS, list(range(49)))
        self.assertEqual(gfs.MODEL, 'gfs')


spec2 = importlib.util.spec_from_file_location('fetch_wind_gfs', os.path.join(SCRIPTS, 'fetch-wind-gfs.py'))
wind = importlib.util.module_from_spec(spec2)
spec2.loader.exec_module(wind)
import gfs_source  # noqa: E402

IDXW = """290:219000000:d=2026120206:HGT:300 mb:3 hour fcst:
292:219002360:d=2026120206:UGRD:300 mb:3 hour fcst:
293:219900000:d=2026120206:VGRD:300 mb:3 hour fcst:
294:220800000:d=2026120206:ABSV:300 mb:3 hour fcst:
356:261183999:d=2026120206:UGRD:500 mb:3 hour fcst:
357:262000000:d=2026120206:VGRD:500 mb:3 hour fcst:
358:262900000:d=2026120206:ABSV:500 mb:3 hour fcst:
468:337670237:d=2026120206:UGRD:850 mb:3 hour fcst:
469:338500000:d=2026120206:VGRD:850 mb:3 hour fcst:
470:339400000:d=2026120206:ABSV:850 mb:3 hour fcst:
588:417565761:d=2026120206:UGRD:10 m above ground:3 hour fcst:
589:418400000:d=2026120206:VGRD:10 m above ground:3 hour fcst:
590:419300000:d=2026120206:TMP:2 m above ground:3 hour fcst:
600:425000000:d=2026120206:UGRD:100 m above ground:3 hour fcst:
601:425900000:d=2026120206:UGRD:planetary boundary layer:3 hour fcst:
"""


class GfsWind(unittest.TestCase):
    def test_kahdeksan_kenttaa_oikeilta_tasoilta(self):
        r = gfs_source.idx_ranges(IDXW, 3, wind.FIELDS)
        self.assertEqual(len(r), 8)
        self.assertEqual(r['u:surface'], (417565761, 418399999))     # 10 m, ei 100 m eikä rajakerros
        self.assertEqual(r['v:surface'], (418400000, 419299999))
        self.assertEqual(r['u:300'], (219002360, 219899999))
        self.assertEqual(r['v:850'], (338500000, 339399999))

    def test_tasot_ja_kvantisointi(self):
        self.assertEqual(list(wind.LEVELS), ['surface', '850', '500', '300'])     # = sovelluksen WIND_LEVELS
        import numpy as np
        q = wind.quantize(np.array([-80.0, 0.0, 80.0, 200.0, -200.0]))
        self.assertEqual(q.tolist(), [0, 128, 255, 255, 0])

    def test_pilvet_ja_tuuli_samalla_aika_akselilla_ja_alueella(self):
        self.assertIs(wind.STEPS, gfs_source.STEPS)
        self.assertIs(gfs.STEPS, gfs_source.STEPS)
        self.assertEqual(gfs_source.AREA, (-30.0, 55.0, 60.0, 85.0))


if __name__ == '__main__':
    unittest.main()
