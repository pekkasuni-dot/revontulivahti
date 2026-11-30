# -*- coding: utf-8 -*-
"""Testit synteettisellä aineistolla (ei verkkoa): python testit.py

Tarkistaa VIIRS-virtalukijan, kajon, horisontin, harvennuksen ja koko ruudun laskennan pienellä keksityllä maastolla.
"""
import gzip
import os
import sys
import tempfile
import unittest

import numpy as np
from osgeo import gdal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import asetukset as A            # noqa: E402
import aineistot                 # noqa: E402
import laskenta                  # noqa: E402
import viirs                     # noqa: E402

gdal.UseExceptions()


def nelio(x0, y0, x1, y1, **props):
    return {'geometry': {'type': 'Polygon', 'coordinates': [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]}, 'properties': props}


def viiva(pisteet, **props):
    return {'geometry': {'type': 'LineString', 'coordinates': pisteet}, 'properties': props}


class Viirs(unittest.TestCase):
    def _kuva(self, kansio, optiot):
        a = (np.arange(400 * 900, dtype=np.float32).reshape(400, 900) % 977) / 7.0
        tif = os.path.join(kansio, 'v.tif')
        ds = gdal.GetDriverByName('GTiff').Create(tif, 900, 400, 1, gdal.GDT_Float32, optiot)
        ds.SetGeoTransform((10.0, 0.05, 0, 75.0, 0, -0.05))
        ds.SetProjection(aineistot.srs(4326).ExportToWkt())
        ds.GetRasterBand(1).WriteArray(a)
        ds = None
        with open(tif, 'rb') as f, gzip.open(tif + '.gz', 'wb', compresslevel=1) as g:
            g.write(f.read())
        os.remove(tif)
        return a, tif + '.gz'

    def _vertaa(self, optiot):
        with tempfile.TemporaryDirectory() as k:
            a, gz = self._kuva(k, optiot)
            ulos = os.path.join(k, 'u.tif')
            viirs.lue_kaistale(gz, 20.0, 64.0, 32.0, 70.5, ulos)
            ds = gdal.Open(ulos)
            b, gt = ds.GetRasterBand(1).ReadAsArray(), ds.GetGeoTransform()
            ds = None
            c0, r0 = int(round((gt[0] - 10.0) / 0.05)), int(round((75.0 - gt[3]) / 0.05))
            self.assertAlmostEqual(gt[0], 20.0, 6)
            self.assertAlmostEqual(gt[3], 70.5, 6)
            self.assertEqual(b.shape, (130, 240))
            np.testing.assert_array_equal(b, a[r0:r0 + 130, c0:c0 + 240])

    def test_pakkaamaton(self):
        self._vertaa([])

    def test_bigtiff(self):
        self._vertaa(['BIGTIFF=YES', 'BLOCKYSIZE=7'])

    def test_deflate(self):
        self._vertaa(['COMPRESS=DEFLATE', 'BLOCKYSIZE=16'])

    def test_lzw_varapolku(self):
        self._vertaa(['COMPRESS=LZW', 'TILED=YES'])

    def test_kajo_vain_pohjoisesta(self):
        v = np.zeros((300, 300), np.float32)
        v[100, 150] = 100.0
        k = viirs.kajo(v)
        self.assertAlmostEqual(k[90, 150], 0, 6)                    # valo on katsojan eteläpuolella
        self.assertAlmostEqual(k[100, 150], 0, 6)                   # oma ruutu ei ole kajoa
        self.assertAlmostEqual(k[120, 150], 100 * 10.0 ** -2.5, 4)       # 10 km suoraan etelään valosta
        odotus = 100 * np.hypot(10, 10) ** -2.5 * np.cos(np.radians(45))
        self.assertAlmostEqual(k[120, 130], odotus, 4)     # valo koillisessa 45°
        self.assertAlmostEqual(k[230, 150], 0, 6)                   # yli 60 km
        # suora summa satunnaisella kentällä
        rng = np.random.default_rng(1)
        v = rng.random((260, 250)).astype(np.float32)
        k, w = viirs.kajo(v), viirs.kajoydin()
        kk = w.shape[0] // 2
        self.assertAlmostEqual(k[130, 125], float((v[130 - kk:130 + kk + 1, 125 - kk:125 + kk + 1] * w).sum()), 2)

    def test_kajopisteet(self):
        np.testing.assert_allclose(viirs.kajopisteet([0, 5, 1000, 5000]), [0, 0, 20, 20])
        self.assertAlmostEqual(float(viirs.kajopisteet(np.sqrt(5000.0))), 10.0, 5)


class Horisontti(unittest.TestCase):
    def test_seina_ja_sektori(self):
        dem = np.zeros((700, 700), np.float32)
        dsm = dem.copy()
        dsm[:, 400:] = 20.0                                # metsä idässä 500 m päässä pisteestä (350, 350)
        h = laskenta.horisontti(dsm, dem, np.array([350]), np.array([350]))
        i = {s: j for j, s in enumerate(A.SUUNNAT)}
        self.assertLess(h[0, i[0]], 0)                     # pohjoiseen tasaista
        self.assertAlmostEqual(h[0, i[90]], np.degrees(np.arctan(18.3 / 500.0)), 1)
        lev, keski, ka = laskenta.sektori(h)
        self.assertGreaterEqual(lev[0], 90)
        dsm[:345, :] = 20.0                                # metsä heti pohjoisessa
        h = laskenta.horisontti(dsm, dem, np.array([350]), np.array([350]))
        self.assertLess(laskenta.sektori(h)[0][0], A.SEKTORI_MIN)

    def test_sektorin_leveys(self):
        h = np.full((2, 37), 10.0, np.float32)
        h[0, 5:18] = 1.0                                   # 13 suuntaa = 60°
        h[1, 5:17] = 1.0                                   # 12 suuntaa = 55°
        lev, keski, ka = laskenta.sektori(h)
        self.assertEqual(list(lev), [60, 55])
        self.assertAlmostEqual(keski[0], -90 + 5 * 11)
        self.assertAlmostEqual(ka[0], 1.0)


class Harvennus(unittest.TestCase):
    def test_saannot(self):
        xy = np.array([[100, 100], [300, 300], [1100, 100], [1200, 100], [2100, 100], [2400, 400]], float)
        pist = np.array([50, 60, 70, 40, 30, 80], float)
        pys = np.array([0, 0, 0, 1, 0, 0], bool)
        laavut = np.array([[2110, 100]], float)
        pida = set(laskenta.harvenna(xy, pist, pys, laavut))
        self.assertEqual(pida, {1, 3, 4, 5})   # 1 voittaa 0:n; pysähdyspaikka 3 ohittaa 2:n (100 m); 4 säilyy laavun takia


class Keksitty:
    """Keksitty maasto: tasainen metsä (15 m), jossa pelto, järvi, tie, laavu, parkkipaikka ja talo."""

    def __init__(self, ruutu):
        self.r = ruutu
        e, n = ruutu.e0, ruutu.n0
        self.pelto = (e + 400, n + 400, e + 1000, n + 900)
        self.jarvi = (e + 1200, n + 1000, e + 1700, n + 1500)
        self.piirteet = {
            'pelto': [nelio(*self.pelto, kohdeluokka=32611)],
            'jarvi': [nelio(*self.jarvi, kohdeluokka=36200)],
            'tieviiva': [viiva([[e - 2000, n + 350], [e + 4000, n + 350]], kohdeluokka=12131)],
            'rakennus': [nelio(e + 420, n + 405, e + 435, n + 420, kayttotarkoitus=1)],
        }
        self.palsta = nelio(e + 400, n + 400, e + 500, n + 500)      # 1 ha, talo sisällä
        self.haettu_palstat = 0

    def dem(self, ruutu):
        return np.full((ruutu.ny, ruutu.nx), 100.0, np.float32)

    def puusto(self, ruutu):
        a = np.full((ruutu.ny, ruutu.nx), 150, np.uint16)
        for b in (self.pelto, self.jarvi):
            (r0, c0), (r1, c1) = ruutu.rc(b[0], b[3]), ruutu.rc(b[2], b[1])
            a[int(r0):int(r1), int(c0):int(c1)] = A.VMI_EI_METSAA
        return a

    def mtk(self, ruutu, kokoelma):
        return self.piirteet.get(kokoelma, [])

    def digiroad_viivat(self, ruutu, laji):
        return self.piirteet['tieviiva'] if laji == 'talvihoito' else []

    def palstat(self, lx, ly):
        self.haettu_palstat += 1
        return [self.palsta]

    def pisteet(self):
        e, n = self.r.e0, self.r.n0
        tyhja = (np.zeros((0, 2)), [])
        return {'laavu': (np.array([[e + 1450.0, n + 980.0]]), ['Testilaavu']), 'levahdys': tyhja,
                'parkki': (np.array([[e + 800.0, n + 360.0]]), ['P']), 'parkki_digiroad': tyhja}

    def valo(self):
        v = np.zeros((40, 40), np.float32)
        return v, v + 50.0, (self.r.x0 - 1000, 500, 0, self.r.y1 + 1000, 0, -500)


class KokoRuutu(unittest.TestCase):
    def test_ruutu(self):
        vanha = A.RUUTU_M
        A.RUUTU_M = 2000
        try:
            ruutu = aineistot.Ruutu(440000, 7370000)
            L = Keksitty(ruutu)
            piirteet, til = laskenta.laske_ruutu(ruutu, L, aineistot.bbox_geom(ruutu.bbox))
        finally:
            A.RUUTU_M = vanha
        e, n = ruutu.e0, ruutu.n0
        self.assertTrue(piirteet)
        aukeat = [p for p in piirteet if p['properties']['lahde'] == 'aukea']
        for p in aukeat:                                   # kaikki aukean pisteet ovat aukean eteläreunalla
            pr = p['properties']
            self.assertIn(pr['aukea'], ('pelto', 'vesi'))
            if pr['aukea'] == 'pelto':
                self.assertAlmostEqual(p['y'], n + 405, delta=0.1)
                self.assertGreater(p['x'], e + 500)        # pihapalstan (400–500) pisteet karsittu
            else:
                self.assertAlmostEqual(p['y'], n + 995, delta=0.1)      # ranta, ei vesi
            self.assertGreaterEqual(pr['sektori'], 60)
            self.assertEqual(pr['tieyhteys'], 'talvihoidettu')
            self.assertEqual(pr['kajo'], 50.0)
            self.assertAlmostEqual(pr['p_kajo'], float(viirs.kajopisteet(50.0)), 1)
            self.assertAlmostEqual(pr['pisteet'], pr['p_sektori'] + pr['p_aukea'] + pr['p_tie'] + pr['p_laavu'] - pr['p_kajo'], 0)
        self.assertEqual(L.haettu_palstat, 1)
        self.assertGreater(til['pihapiiri'], 0)
        lahteet = {p['properties']['lahde'] for p in piirteet}
        self.assertIn('parkki', lahteet)                   # parkkipaikan paras kohta pellolta
        self.assertIn('laavu', lahteet)
        laavu = [p for p in piirteet if p['properties']['lahde'] == 'laavu'][0]
        self.assertLessEqual(np.hypot(laavu['x'] - (e + 1450), laavu['y'] - (n + 980)), 100.01)
        self.assertEqual(laavu['properties']['p_laavu'], 15)
        self.assertEqual(laavu['properties']['laavu_nimi'], 'Testilaavu')
        parkki = [p for p in piirteet if p['properties']['lahde'] == 'parkki'][0]
        self.assertEqual(parkki['properties']['pysakointi'], 1)
        for p in aukeat:                                   # pysähdyspaikka ohittaa aukean pisteet alle 150 m päässä
            for s in (laavu, parkki):
                self.assertGreaterEqual(np.hypot(p['x'] - s['x'], p['y'] - s['y']), 150)
        solut = [(p['x'] // 500, p['y'] // 500) for p in piirteet]
        self.assertEqual(len(solut), len(set(solut)))      # yksi piste 500 m ruutua kohden (ei suojattuja päällekkäin tässä)
        self.assertEqual(til['pysahdyspaikat'], 2)
        self.assertEqual(til['pysahdys_hyvaksytty'], 2)


if __name__ == '__main__':
    unittest.main(verbosity=2)
