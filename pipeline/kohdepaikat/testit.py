# -*- coding: utf-8 -*-
"""Testit synteettisellä aineistolla (ei verkkoa): python testit.py

Tarkistaa VIIRS-virtalukijan, kajon, horisontin, harvennuksen ja koko ruudun laskennan pienellä keksityllä maastolla.
"""
import gzip
import json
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
import aja                       # noqa: E402
import vertailu                  # noqa: E402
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
        self.assertEqual(float(viirs.kajopisteet(np.sqrt(5000.0) * 1.001)), 10.0)
        self.assertEqual(float(viirs.kajopisteet(50.0)), round(20 * np.log(50 / 5) / np.log(200)))     # 9, kokonaisluku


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
        self.assertGreaterEqual(lev[0], 120)
        self.assertLess(keski[0], 90)                      # avoin sektori on pohjoisen ja lännen puolella (270–360 tai 0–45)
        dsm[:345, :] = 20.0                                # metsä heti pohjoisessa
        h = laskenta.horisontti(dsm, dem, np.array([350]), np.array([350]))
        self.assertLess(laskenta.sektori(h)[0][0], A.SEKTORI_MIN)

    def test_sektorin_leveys(self):
        h = np.full((3, 37), 20.0, np.float32)
        h[0, 5:30] = 9.9                                   # 25 suuntaa = 120°, horisontti alle 10°
        h[1, 5:29] = 1.0                                   # 24 suuntaa = 115°
        h[2, 0:25] = 1.0                                   # −90…+30°: keskisuunta −30° = 330°
        lev, keski, ka = laskenta.sektori(h)
        self.assertEqual(list(lev), [120, 115, 120])
        self.assertAlmostEqual(keski[0], (-90 + 5 * 17) % 360)
        self.assertAlmostEqual(keski[2], 330.0)
        self.assertAlmostEqual(ka[0], 9.9, 4)
        self.assertEqual(list(lev >= A.SEKTORI_MIN), [True, False, True])

    def test_koko_keha(self):
        """Leveyspiirin 68° N pohjoispuolella sektori saa olla mihin suuntaan tahansa ja jatkua pohjoisen yli."""
        h = np.full((4, 72), 20.0, np.float32)
        h[0, 24:49] = 5.0                                  # 120…240°: avoin etelään, keskisuunta 180°
        h[1, 60:] = 5.0                                    # 300…355° ja
        h[1, :13] = 5.0                                    # 0…60°: yhtenäinen 120° pohjoisen yli, keskisuunta 0°
        h[2, :] = 5.0                                      # koko kehä auki
        h[3, 0:20] = 5.0                                   # 95°: ei riitä
        lev, keski, ka = laskenta.sektori(h, A.SUUNNAT_KEHA, True)
        self.assertEqual(list(lev), [120, 120, 360, 95])
        self.assertAlmostEqual(keski[0], 180.0)
        self.assertAlmostEqual(keski[1], 0.0)
        self.assertAlmostEqual(keski[2], 0.0)

    def test_pohjoisen_raja(self):
        xy = aineistot.wgs_tm35([(27.0, 67.9), (27.0, 68.1), (21.0, 68.5), (25.7, 66.5)])
        poh = laskenta.pohjoisessa(np.array([p[0] for p in xy]), np.array([p[1] for p in xy]))
        self.assertEqual(list(poh), [False, True, True, False])


class Pisteet(unittest.TestCase):
    def test_kaava(self):
        """QGIS v3: sektori 40 × (s − 60) / 120, aukea 25 × kerroin, tie 20 × (1 − d / 300), laavu 15 / 7 / 0, − kajo."""
        K = laskenta.KOODI
        lev = np.array([120, 180, 150, 120, 360])
        typ = np.array([K['vesi'], K['suo'], K['muu'], K[''], K['tunturi']])
        tie = np.array([0.0, 150.0, 300.0, 1e9, 30.0])
        laavu = np.array([300.0, 301.0, 1000.0, 1001.0, 1e9])
        kajo = np.array([1.0, 5.0, 50.0, 1000.0, 1.0])
        ps, pa, pt, pl, pk, summa = laskenta.pisteyta(lev, typ, tie, laavu, kajo)
        np.testing.assert_allclose(ps, [20, 40, 30, 20, 40])
        np.testing.assert_allclose(pa, [25, 17.5, 7.5, 0, 20])
        np.testing.assert_allclose(pt, [20, 10, 0, 0, 18])
        np.testing.assert_allclose(pl, [15, 7, 7, 0, 0])
        np.testing.assert_allclose(pk, [0, 0, 9, 20, 0])
        np.testing.assert_allclose(summa, [80, 75, 36, 0, 78])     # 74,5 -> 75; 35,5 -> 36; alaraja 0

    def test_aukean_tyyppi(self):
        t = np.zeros((40, 40), np.uint8)
        t[10:14, 20] = laskenta.KOODI['pelto']             # pelto 70–100 m pisteen (20, 20) pohjoispuolella
        t[24, 23] = laskenta.KOODI['suo']                  # suo 50 m kaakossa (ei pohjoisessa)
        r, c = np.array([20, 21, 30, 20]), np.array([20, 20, 30, 23])
        np.testing.assert_array_equal(laskenta.aukean_tyyppi(t, r, c),
                                      [laskenta.KOODI['pelto'], laskenta.KOODI['suo'], 0, laskenta.KOODI['suo']])      # 2.: pelto 80 m, suo 42 m


class Harvennus(unittest.TestCase):
    def test_saannot(self):
        xy = np.array([[100, 100], [300, 300], [1100, 100], [1200, 100], [2100, 100], [2400, 400]], float)
        pist = np.array([50, 60, 70, 40, 30, 80], float)
        pys = np.array([0, 0, 0, 1, 0, 0], bool)
        laavut = np.array([[2110, 100]], float)
        pida = set(laskenta.harvenna(xy, pist, pys, laavut))
        self.assertEqual(pida, {1, 3, 4, 5})   # 1 voittaa 0:n; pysähdyspaikka 3 ohittaa 2:n (100 m); 4 säilyy laavun takia
        # pysähdyspaikat säilyvät aina, vaikka samassa 500 m:n ruudussa olisi parempi reunapiste tai toinen pysähdyspaikka
        xy = np.array([[100, 100], [400, 400], [420, 100], [3000, 3000], [3010, 3300]], float)
        pida = set(laskenta.harvenna(xy, np.array([90, 10, 20, 50, 60.0]), np.array([0, 1, 1, 0, 0], bool), np.array([[3000, 3050]], float)))
        self.assertEqual(pida, {0, 1, 2, 3, 4})            # 3 = laavun lähin reunapiste, 4 = ruudun paras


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
        return [self.piirteet['tieviiva'][0]] if laji == 'talvihoito' else []

    def palstat(self, lx, ly):
        self.haettu_palstat += 1
        return [self.palsta]

    def pisteet(self):
        e, n = self.r.e0, self.r.n0
        tyhja = (np.zeros((0, 2)), [])
        return {'laavu': (np.array([[e + 1450.0, n + 980.0]]), ['Testilaavu'], ['kota']), 'levahdys': tyhja,
                'parkki': (np.array([[e + 800.0, n + 360.0]]), ['P']), 'parkki_digiroad': tyhja,
                'nakoala': (np.array([[e + 700.0, n + 500.0], [e + 1450.0, n + 1700.0]]), ['Näköala', 'Kaukana tiestä'])}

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
        aukeat = [p for p in piirteet if p['properties']['lahde'] == 'aukean reuna']
        self.assertTrue(aukeat)
        for p in aukeat:                                   # kaikki aukean pisteet ovat aukean eteläreunalla
            pr = p['properties']
            self.assertIn(pr['aukea'], ('pelto', 'vesistö'))
            if pr['aukea'] == 'pelto':
                self.assertAlmostEqual(p['y'], n + 405, delta=0.1)
                self.assertGreater(p['x'], e + 500)        # pihapalstan (400–500) pisteet karsittu
                self.assertEqual(pr['talvitie'], 1)        # talvihoidettu tie 55 m päässä
                self.assertEqual(pr['tieyhteys'], 'Talvihoidettu tie')
            else:
                self.assertAlmostEqual(p['y'], n + 995, delta=0.1)      # ranta, ei vesi
                self.assertEqual(pr['talvitie'], 0)        # tie yli 300 m päässä
                self.assertTrue(pr['tieyhteys'].startswith('Yksityistie'))
            self.assertGreaterEqual(pr['sektori_deg'], 120)
            self.assertTrue(0 <= pr['sektori_suunta'] < 360)
            self.assertTrue(pr['sektori_suunta'] <= 90 or pr['sektori_suunta'] >= 270)     # etelässä sektori on pohjoispuolella
            self.assertEqual(pr['kajo'], 50.0)
            self.assertEqual(pr['kajo_vahennys'], 9)
            self.assertAlmostEqual(pr['pisteet'], max(0, pr['p_sektori'] + pr['p_aukea'] + pr['p_tie'] + pr['p_laavu'] - pr['kajo_vahennys']), delta=0.51)
            self.assertIsInstance(pr['pisteet'], int)
        self.assertEqual(L.haettu_palstat, 1)
        self.assertGreater(til['pihapiiri'], 0)
        self.assertEqual(til['pohjoisen_saanto'], 0)
        lahteet = {p['properties']['lahde'] for p in piirteet}
        self.assertIn('parkkipaikka', lahteet)             # parkkipaikan paras kohta pellolta
        self.assertIn('kota', lahteet)                     # laavun alatyyppi vientiin
        laavu = [p for p in piirteet if p['properties']['lahde'] == 'kota'][0]
        self.assertLessEqual(np.hypot(laavu['x'] - (e + 1450), laavu['y'] - (n + 980)), 100.01)
        self.assertEqual(laavu['properties']['p_laavu'], 15)
        self.assertEqual(laavu['properties']['laavu_nimi'], 'Testilaavu')
        self.assertLessEqual(laavu['properties']['laavu_m'], 100)
        parkki = [p for p in piirteet if p['properties']['lahde'] == 'parkkipaikka'][0]
        self.assertLessEqual(parkki['properties']['pysakointi_m'], 100)
        self.assertEqual(parkki['properties']['aukea'], 'pelto')        # tyyppi pisteen pohjoispuolelta
        nako = [p for p in piirteet if p['properties']['lahde'] == 'näköalapaikka']
        self.assertEqual([p['properties']['nimi'] for p in nako], ['Näköala'])      # toinen on yli 300 m tiestä
        for p in aukeat:                                   # pysähdyspaikka ohittaa aukean pisteet alle 150 m päässä
            for s_ in [laavu, parkki] + nako:
                self.assertGreaterEqual(np.hypot(p['x'] - s_['x'], p['y'] - s_['y']), 150)
        solut = [(p['x'] // 500, p['y'] // 500) for p in aukeat]
        self.assertEqual(len(solut), len(set(solut)))      # yksi reunapiste 500 m ruutua kohden (ei suojattuja päällekkäin tässä)
        self.assertEqual(til['pysahdyspaikat'], 4)
        self.assertEqual(til['pysahdys_hyvaksytty'], 3)
        for k in aja.SOVELLUS_KENTAT:                      # sovelluksen kentät ovat jokaisessa piirteessä
            self.assertIn(k, piirteet[0]['properties'])

    def test_pohjoinen_tunturi_ja_seuranta(self):
        """Pohjoisen sääntö: metsä pohjoisessa ja avoin tunturi etelässä kelpaa 68° N pohjoispuolella, ei etelässä."""
        vanha = (A.RUUTU_M, A.POHJOINEN_LEV)
        A.RUUTU_M = 2000
        try:
            ruutu = aineistot.Ruutu(440000, 7370000)
            e, n = ruutu.e0, ruutu.n0

            class Tunturi(Keksitty):
                def __init__(self, r):
                    super().__init__(r)
                    self.piirteet = {'tieviiva': [viiva([[e - 2000, n + 1100], [e + 4000, n + 1100]], kohdeluokka=12131)]}

                def dem(self, r):
                    a = np.full((r.ny, r.nx), 450.0, np.float32)
                    a[:int(r.rc(e, n + 1000)[0]), :] = 550.0                  # rinne ja metsä pohjoisessa
                    return a

                def puusto(self, r):
                    a = np.full((r.ny, r.nx), 150, np.uint16)                 # 15 m metsä
                    (r0, c0), (r1, c1) = r.rc(e - 3000, n + 1000), r.rc(e + 5000, n - 3000)
                    a[int(r0):int(r1), :] = 5                                 # puuton paljakka (0,5 m) rivistä n + 1000 etelään
                    return a

                def pisteet(self):
                    t = (np.zeros((0, 2)), [])
                    return {'laavu': t + ([],), 'levahdys': t, 'parkki': t, 'parkki_digiroad': t,
                            'nakoala': (np.array([[e + 1000.0, n + 900.0]]), ['Huippu'])}

            seuraa = [('oma', e + 1000.0, n + 900.0)]
            tulos = {}
            for lev in (60.0, 80.0):                     # ruutu on n. 66,4° N: raja 60 -> pohjoisen sääntö, 80 -> etelän sääntö
                A.POHJOINEN_LEV = lev
                tulos[lev] = laskenta.laske_ruutu(ruutu, Tunturi(ruutu), aineistot.bbox_geom(ruutu.bbox), seuraa)
        finally:
            A.RUUTU_M, A.POHJOINEN_LEV = vanha
        piirteet, til = tulos[60.0]
        nako = [p['properties'] for p in piirteet if p['properties']['lahde'] == 'näköalapaikka']
        self.assertEqual(len(nako), 1)
        self.assertGreaterEqual(nako[0]['sektori_deg'], 120)
        self.assertTrue(90 < nako[0]['sektori_suunta'] < 270)               # avoin etelään
        self.assertEqual(nako[0]['aukea'], 'tunturi')
        self.assertEqual(nako[0]['pohjoinen'], 1)
        self.assertGreater(til['pohjoisen_saanto'], 0)
        s_ = til['seuraa']['oma']
        self.assertEqual(s_['aukean_tyyppi'], 'tunturi')
        self.assertEqual(s_['korkeus_m'], 450.0)
        self.assertLess(s_['lahin_m'], 100)
        self.assertIn('horisontti', s_)
        piirteet, til = tulos[80.0]                        # sama maasto etelän säännöllä: metsä pohjoisessa -> ei kelpaa
        self.assertFalse([p for p in piirteet if p['properties']['lahde'] == 'näköalapaikka'])
        self.assertEqual(til['pohjoisen_saanto'], 0)


class Vertailu(unittest.TestCase):
    def test_geojson_vertailu(self):
        """vertaa() lukee vertailun myös GeoJSONista ja laskee A7:n luvut."""
        def fc(pisteet):
            ll = aineistot.tm35_wgs([(p[0], p[1]) for p in pisteet])
            return {'type': 'FeatureCollection', 'features': [
                {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': list(c)}, 'properties': p[2]}
                for p, c in zip(pisteet, ll)]}
        e, n = 440000.0, 7370000.0
        qgis = [(e, n, {'pisteet': 50, 'lahde': 'aukean reuna', 'talvitie': 1}),
                (e + 1000, n, {'pisteet': 70, 'lahde': 'laavu', 'talvitie': 0}),
                (e + 5000, n, {'pisteet': 30, 'lahde': 'aukean reuna', 'talvitie': 0})]
        oma = [(e + 30, n, {'pisteet': 54, 'lahde': 'aukean reuna', 'talvitie': 1}),
               (e + 1000, n + 60, {'pisteet': 69, 'lahde': 'laavu', 'talvitie': 1})]
        paikat = [(e + 100, n + 100, {'nimi': 'Lähellä'}), (e + 5000, n + 100, {'nimi': 'Vain QGIS'})]
        with tempfile.TemporaryDirectory() as k:
            polut = []
            for nimi, d in (('q', qgis), ('o', oma), ('p', paikat)):
                polut.append(os.path.join(k, nimi + '.geojson'))
                with open(polut[-1], 'w', encoding='utf-8') as f:
                    json.dump(fc(d), f)
            T = vertailu.vertaa(polut[1], polut[0], omat=polut[2])
        self.assertEqual((T['skripti'], T['qgis'], T['skripti_reuna'], T['qgis_reuna']), (2, 3, 1, 2))
        self.assertAlmostEqual(T['qgis_loytyy_100m'], 2 / 3)
        self.assertAlmostEqual(T['pisteero_mediaani'], 2.5)
        self.assertEqual(T['skripti_talvitie'], (2, 0))
        self.assertEqual(T['qgis_talvitie'], (1, 2))
        self.assertEqual(T['omat'], (1, 2, 2))
        self.assertFalse(T['ok'])

    def test_omat_paikat_tasosta(self):
        """Omat revontulipaikat luetaan GeoPackagen tasosta omat_paikat, vaikka tiedostossa olisi muita tasoja."""
        from osgeo import ogr
        with tempfile.TemporaryDirectory() as k:
            polku = os.path.join(k, 'a.gpkg')
            ds = ogr.GetDriverByName('GPKG').CreateDataSource(polku)
            for taso, pisteet in (('ehdokaspaikat_v3', [(440000, 7370000, 'ehdokas')]), ('omat_vanha', [(1, 1, 'väärä')]),
                                  ('omat_paikat', [(440100, 7370100, 'Perunkajärventie'), (441000, 7371000, 'Toinen')])):
                t = ds.CreateLayer(taso, aineistot.srs(), ogr.wkbPoint)
                t.CreateField(ogr.FieldDefn('nimi', ogr.OFTString))
                for x, y, nimi in pisteet:
                    f = ogr.Feature(t.GetLayerDefn())
                    g = ogr.Geometry(ogr.wkbPoint)
                    g.AddPoint_2D(x, y)
                    f.SetGeometry(g)
                    f.SetField('nimi', nimi)
                    t.CreateFeature(f)
            ds = None
            omat = vertailu.omat_paikat(polku)
            self.assertEqual([p[0] for p in omat], ['Perunkajärventie', 'Toinen'])
            self.assertAlmostEqual(omat[0][1], 440100, 1)
            self.assertEqual([p[0] for p in vertailu.omat_paikat(polku, 'omat_vanha')], ['väärä'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
