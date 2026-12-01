# -*- coding: utf-8 -*-
"""Aineistojen haku ja välimuisti. Jokainen haku tallentuu levylle; valmis tiedosto luetaan sieltä.

Tiedosto kirjoitetaan ensin nimellä *.osa ja nimetään valmiina uudelleen, joten keskeytynyt haku ei jätä
rikkinäistä välimuistitiedostoa.
"""
import base64
import json
import logging
import math
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request

import numpy as np
from osgeo import gdal, ogr, osr

import asetukset as A
import viirs

loki = logging.getLogger('kohdepaikat')
gdal.UseExceptions()


class Ruutu:
    """50 × 50 km ruutu + reunavara. ydin = alue, jolta ehdokkaat otetaan tulokseen (x0, y0, x1, y1)."""

    def __init__(self, e0, n0, ydin=None):
        self.e0, self.n0 = int(e0), int(n0)
        self.tunnus = 'E%03d_N%04d' % (self.e0 // 1000, self.n0 // 1000)
        self.x0, self.y0 = self.e0 - A.REUNA_M, self.n0 - A.REUNA_M
        self.x1, self.y1 = self.e0 + A.RUUTU_M + A.REUNA_M, self.n0 + A.RUUTU_M + A.REUNA_M
        self.nx, self.ny = (self.x1 - self.x0) // A.PIX, (self.y1 - self.y0) // A.PIX
        self.gt = (self.x0, A.PIX, 0, self.y1, 0, -A.PIX)
        solu = (self.e0, self.n0, self.e0 + A.RUUTU_M, self.n0 + A.RUUTU_M)
        self.ydin = solu if ydin is None else (max(solu[0], ydin[0]), max(solu[1], ydin[1]),
                                               min(solu[2], ydin[2]), min(solu[3], ydin[3]))

    @property
    def bbox(self):
        return (self.x0, self.y0, self.x1, self.y1)

    def xy(self, rivi, sarake):
        return self.x0 + (np.asarray(sarake) + 0.5) * A.PIX, self.y1 - (np.asarray(rivi) + 0.5) * A.PIX

    def rc(self, x, y):
        return (np.floor((self.y1 - np.asarray(y)) / A.PIX).astype(np.int64),
                np.floor((np.asarray(x) - self.x0) / A.PIX).astype(np.int64))


def srs(epsg=A.EPSG):
    s = osr.SpatialReference()
    s.ImportFromEPSG(epsg)
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return s


def wgs_tm35(lonlat):
    """[(lon, lat), ...] -> [(x, y), ...]"""
    ct = osr.CoordinateTransformation(srs(4326), srs())
    return [p[:2] for p in ct.TransformPoints([list(p) for p in lonlat])] if len(lonlat) else []


def tm35_wgs(xy):
    ct = osr.CoordinateTransformation(srs(), srs(4326))
    return [p[:2] for p in ct.TransformPoints([list(p) for p in xy])] if len(xy) else []


def lappi_geom():
    """Lapin maakunta kuntarajoista (data/kunnat.json, Tilastokeskus 1:1 000 000), ETRS-TM35FIN."""
    with open(A.KUNNAT_JSON, encoding='utf-8') as f:
        d = json.load(f)
    q = float(d['q'])
    nimet = set(A.LAPIN_KUNNAT)
    loydetyt, alue = set(), ogr.Geometry(ogr.wkbMultiPolygon)
    for m in d['m']:
        if m.get('c') != 'FI' or m['n'] not in nimet:
            continue
        loydetyt.add(m['n'])
        for r in m['r']:
            x, y, pisteet = r[0], r[1], [(r[0] / q, r[1] / q)]
            for i in range(2, len(r) - 1, 2):
                x += r[i]
                y += r[i + 1]
                pisteet.append((x / q, y / q))
            rengas = ogr.Geometry(ogr.wkbLinearRing)
            for (px, py) in wgs_tm35(pisteet):
                rengas.AddPoint_2D(px, py)
            rengas.CloseRings()
            p = ogr.Geometry(ogr.wkbPolygon)
            p.AddGeometry(rengas)
            alue.AddGeometry(p.Buffer(0) if not p.IsValid() else p)
    if loydetyt != nimet:
        raise RuntimeError('Lapin kuntia puuttuu tiedostosta kunnat.json: %s' % sorted(nimet - loydetyt))
    return alue.UnionCascaded()


def bbox_geom(b):
    g = ogr.CreateGeometryFromWkt('POLYGON((%f %f,%f %f,%f %f,%f %f,%f %f))' % (
        b[0], b[1], b[2], b[1], b[2], b[3], b[0], b[3], b[0], b[1]))
    return g


def ruudukko(alue, rajaus=None):
    """50 km ruudut, jotka osuvat alueeseen (ogr-geometria). rajaus = bbox, jolla ytimet leikataan (testialue)."""
    x0, x1, y0, y1 = alue.GetEnvelope()
    R, ruudut = A.RUUTU_M, []
    for e in range(int(math.floor(x0 / R)) * R, int(math.ceil(x1 / R)) * R, R):
        for n in range(int(math.floor(y0 / R)) * R, int(math.ceil(y1 / R)) * R, R):
            if alue.Intersects(bbox_geom((e, n, e + R, n + R))):
                ruudut.append(Ruutu(e, n, rajaus))
    return ruudut


class HttpVirhe(Exception):
    def __init__(self, koodi, viesti):
        Exception.__init__(self, 'HTTP %s: %s' % (koodi, viesti))
        self.koodi = koodi


def http(url, otsakkeet=None, data=None, yritykset=None, aikakatkaisu=None, nimi=None):
    """GET/POST uusintayrityksin. 4xx (paitsi 408 ja 429) ei uusita. Avainta ei kirjoiteta lokiin."""
    nimi = nimi or url.split('?')[0]
    h = {'User-Agent': A.USER_AGENT, 'Accept-Encoding': 'identity'}
    h.update(otsakkeet or {})
    yritykset = yritykset or A.HTTP_YRITYKSET
    for i in range(yritykset):
        try:
            req = urllib.request.Request(url, data=data, headers=h)
            with urllib.request.urlopen(req, timeout=aikakatkaisu or A.HTTP_AIKAKATKAISU_S) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            teksti = e.read(400).decode('utf-8', 'replace').replace('\n', ' ')
            if e.code < 500 and e.code not in (408, 429):
                raise HttpVirhe(e.code, '%s %s' % (nimi, teksti))
            virhe = 'HTTP %d %s' % (e.code, teksti[:120])
        except Exception as e:      # verkkovirhe, aikakatkaisu, katkennut yhteys
            virhe = '%s: %s' % (type(e).__name__, e)
        if i == yritykset - 1:
            raise RuntimeError('%s: ei onnistunut %d yrityksellä (%s)' % (nimi, yritykset, virhe))
        odotus = A.HTTP_ODOTUS_S[min(i, len(A.HTTP_ODOTUS_S) - 1)] * (0.8 + 0.4 * random.random())
        loki.warning('%s: %s -> uusi yritys %d/%d %.0f s kuluttua', nimi, virhe, i + 2, yritykset, odotus)
        time.sleep(odotus)


def _kirjoita(polku, data):
    os.makedirs(os.path.dirname(polku), exist_ok=True)
    osa = polku + '.osa'
    with open(osa, 'wb' if isinstance(data, bytes) else 'w', **({} if isinstance(data, bytes) else {'encoding': 'utf-8'})) as f:
        f.write(data)
    os.replace(osa, polku)


def _lue_rivit(polku):
    with open(polku, encoding='utf-8') as f:
        return [json.loads(r) for r in f if r.strip()]


def _rivit(piirteet):
    return ''.join(json.dumps(p, ensure_ascii=False, separators=(',', ':')) + '\n' for p in piirteet)


def _karsi(p, kentat):
    props = p.get('properties') or {}
    return {'geometry': p.get('geometry'), 'properties': {k: props.get(k) for k in kentat if k in props}}


CRS_URI = 'http://www.opengis.net/def/crs/EPSG/0/%d' % A.EPSG
MML_ACCEPT = 'application/geo+json, application/json;q=0.9, image/tiff, */*;q=0.5'


class Lahteet:
    """Kaikki aineistohaut. tyo = työkansio (välimuisti + tulokset)."""

    def __init__(self, tyo, viirs_polku=None, avain=None):
        self.tyo = tyo
        self.vm = os.path.join(tyo, 'valimuisti')
        self.viirs_polku = viirs_polku or A.VIIRS_OLETUS
        self.avain = avain if avain is not None else os.environ.get('MML_API_KEY', '').strip()
        self.avain_parametrina = False
        self.ogc_limit = A.OGC_LIMIT
        self._valo = None
        self._pisteet = None
        self._lappi = None
        os.makedirs(self.vm, exist_ok=True)
        for k, v in (('GDAL_HTTP_USERAGENT', A.USER_AGENT), ('GDAL_HTTP_MAX_RETRY', '6'), ('GDAL_HTTP_RETRY_DELAY', '15'),
                     ('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR'), ('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif')):
            gdal.SetConfigOption(k, v)

    # ---- alue ---------------------------------------------------------------------------------
    def lappi(self):
        if self._lappi is None:
            self._lappi = lappi_geom()
        return self._lappi

    def lappi_bbox(self):
        x0, x1, y0, y1 = self.lappi().GetEnvelope()
        return (x0, y0, x1, y1)

    # ---- MML ----------------------------------------------------------------------------------
    def _mml(self, url, nimi):
        if not self.avain:
            raise RuntimeError('Ympäristömuuttuja MML_API_KEY puuttuu (MML:n avoimen rajapinnan API-avain).')
        if not self.avain_parametrina:
            try:
                tunnus = base64.b64encode((self.avain + ':').encode()).decode()
                return http(url, {'Authorization': 'Basic ' + tunnus, 'Accept': MML_ACCEPT}, nimi=nimi)
            except HttpVirhe as e:
                if e.koodi != 401:
                    raise
                loki.info('MML: Basic-tunnistus ei kelvannut, kokeillaan api-key-parametria')
                self.avain_parametrina = True
        return http(url + ('&' if '?' in url else '?') + 'api-key=' + urllib.parse.quote(self.avain), {'Accept': MML_ACCEPT}, nimi=nimi)

    def mml_kokoelmat(self, pohja=A.MML_FEATURES):
        d = json.loads(self._mml(pohja + '/collections', 'MML collections'))
        return [c['id'] for c in d.get('collections', [])]

    def _ogc(self, pohja, kokoelma, bbox, kentat, suodin=None):
        def osoite(limit):
            return '%s/collections/%s/items?limit=%d&bbox=%s&bbox-crs=%s&crs=%s' % (
                pohja, kokoelma, limit, ','.join('%d' % v for v in bbox),
                urllib.parse.quote(CRS_URI, safe=''), urllib.parse.quote(CRS_URI, safe=''))

        url = osoite(self.ogc_limit)
        ulos, sivu = [], 0
        while url:
            sivu += 1
            try:
                d = json.loads(self._mml(url, 'MML %s (sivu %d)' % (kokoelma, sivu)))
            except HttpVirhe as e:
                if e.koodi == 400 and sivu == 1 and self.ogc_limit > 1000:     # palvelin ei hyväksy näin suurta sivukokoa
                    loki.warning('MML %s: %s -> kokeillaan sivukokoa 1000', kokoelma, e)
                    self.ogc_limit, sivu = 1000, 0
                    url = osoite(1000)
                    continue
                raise
            for p in d.get('features', []):
                if suodin is None or suodin(p.get('properties') or {}):
                    ulos.append(_karsi(p, kentat))
            url = next((l['href'] for l in d.get('links', []) if l.get('rel') == 'next'), None)
            if url and 'api-key=' in url:        # palvelin voi toistaa avaimen linkissä: lisätään se itse
                url = '&'.join(x for x in url.split('&') if not x.startswith('api-key='))
        return ulos

    def mtk(self, ruutu, kokoelma):
        polku = os.path.join(self.vm, 'mtk', ruutu.tunnus, kokoelma + '.geojsonl')
        if not os.path.exists(polku):
            suodin = None
            if kokoelma == 'suo':
                suodin = lambda p: p.get('kohdeluokka') in A.SUO_AVOIN
            elif kokoelma == 'tieviiva':
                suodin = lambda p: p.get('kohdeluokka') in A.TIE_LUOKAT
            elif kokoelma == 'rakennus':
                suodin = lambda p: p.get('kayttotarkoitus') in A.PIHA_KAYTTO
            try:
                piirteet = self._ogc(A.MML_FEATURES, kokoelma, ruutu.bbox, ('kohdeluokka', 'kayttotarkoitus'), suodin)
            except HttpVirhe as e:
                if e.koodi == 404 and not A.MTK[kokoelma][1]:
                    loki.warning('MML: kokoelmaa %s ei ole (404), ohitetaan (ei pakollinen)', kokoelma)
                    piirteet = []
                else:
                    raise
            _kirjoita(polku, _rivit(piirteet))
            loki.info('%s: MML %s haettu, %d kohdetta', ruutu.tunnus, kokoelma, len(piirteet))
        return _lue_rivit(polku)

    def palstat(self, lx, ly):
        """Kiinteistöpalstat lohkolle, jonka vasen alakulma on (lx, ly)."""
        polku = os.path.join(self.vm, 'palstat', 'E%04d_N%05d.geojsonl' % (lx // 100, ly // 100))
        if not os.path.exists(polku):
            b = (lx, ly, lx + A.PALSTA_LOHKO_M, ly + A.PALSTA_LOHKO_M)
            _kirjoita(polku, _rivit(self._ogc(A.MML_KIINTEISTO, A.MML_PALSTA_KOKOELMA, b, ('kiinteistotunnus',))))
        return _lue_rivit(polku)

    def dem(self, ruutu):
        """Korkeusmalli 10 m ruudun hilaan (float32, NaN = ei dataa). Haetaan WCS:stä 20 km lohkoina."""
        L, lohkot, tyhjia, uudet_tyhjat = A.DEM_LOHKO_M, [], 0, []
        for lx in range(ruutu.x0 // L * L, ruutu.x1, L):
            for ly in range(ruutu.y0 // L * L, ruutu.y1, L):
                polku = os.path.join(self.vm, 'dem', 'E%03d_N%04d.tif' % (lx // 1000, ly // 1000))
                if os.path.exists(polku + '.tyhja'):
                    tyhjia += 1
                    continue
                if not os.path.exists(polku):
                    url = ('%s?service=WCS&version=2.0.1&request=GetCoverage&CoverageID=%s&SUBSET=E(%d,%d)&SUBSET=N(%d,%d)'
                           '&format=image/tiff' % (A.MML_WCS, A.MML_DEM_COVERAGE, lx, lx + L, ly, ly + L))
                    try:
                        data = self._mml(url, 'MML korkeusmalli %d,%d' % (lx, ly))
                    except HttpVirhe as e:
                        if e.koodi in (400, 404):      # lohko kokonaan aineiston ulkopuolella (naapurimaa, meri)
                            loki.warning('Korkeusmalli: lohko %d,%d ei saatavilla (%s) -> ei dataa', lx, ly, e)
                            uudet_tyhjat.append((polku + '.tyhja', str(e)))
                            tyhjia += 1
                            continue
                        raise
                    if data[:2] not in (b'II', b'MM'):
                        raise RuntimeError('Korkeusmalli: vastaus ei ole TIFF: %r' % data[:200])
                    _kirjoita(polku, data)
                lohkot.append(polku)
        if not lohkot:
            raise RuntimeError('Korkeusmalli: ruudulle %s ei saatu yhtään lohkoa (%d tyhjää)' % (ruutu.tunnus, tyhjia))
        for polku, viesti in uudet_tyhjat:      # merkitään tyhjäksi vasta, kun samasta ruudusta on saatu dataa (pyyntö siis toimii)
            _kirjoita(polku, viesti)
        vrt = gdal.BuildVRT('', lohkot)
        ds = gdal.Warp('', vrt, format='MEM', outputBounds=ruutu.bbox, xRes=A.PIX, yRes=A.PIX, dstSRS='EPSG:%d' % A.EPSG,
                       resampleAlg='near', outputType=gdal.GDT_Float32, dstNodata=float('nan'))
        a = ds.GetRasterBand(1).ReadAsArray()
        a[(a < -500) | (a > 3000)] = np.nan
        return a

    # ---- Luke ---------------------------------------------------------------------------------
    def puusto(self, ruutu):
        """VMI 2023 puuston keskipituus raaka-arvoina (dm; 32766/32767 = ei arvoa) ruudun hilaan."""
        polku = os.path.join(self.vm, 'vmi', ruutu.tunnus + '.tif')
        if not os.path.exists(polku):
            paikallinen = os.path.join(self.vm, os.path.basename(A.LUKE_VMI))
            lahde = paikallinen if os.path.exists(paikallinen) else '/vsicurl/' + A.LUKE_VMI
            os.makedirs(os.path.dirname(polku), exist_ok=True)
            for i in range(4):
                try:
                    ds = gdal.Warp(polku + '.osa', lahde, format='GTiff', outputBounds=ruutu.bbox, xRes=A.PIX, yRes=A.PIX,
                                   dstSRS='EPSG:%d' % A.EPSG, resampleAlg='near', outputType=gdal.GDT_UInt16,
                                   srcNodata=A.VMI_EI_METSAA, dstNodata=A.VMI_EI_METSAA, creationOptions=['COMPRESS=DEFLATE', 'TILED=YES'])
                    ds = None
                    break
                except Exception as e:
                    if i == 3:
                        raise RuntimeError('Luke VMI: luku epäonnistui (%s)' % e)
                    loki.warning('Luke VMI: %s -> uusi yritys', e)
                    time.sleep(30 * (i + 1))
            os.replace(polku + '.osa', polku)
        ds = gdal.Open(polku)                     # viite talteen: kanava ei elä ilman tiedostoa
        return ds.GetRasterBand(1).ReadAsArray()

    # ---- WFS (Digiroad, Lipas) ----------------------------------------------------------------
    def _wfs(self, pohja, taso, bbox, kentat, nimi):
        ulos, alku = [], 0
        while True:
            url = ('%s?service=WFS&version=2.0.0&request=GetFeature&typeNames=%s&outputFormat=application/json&srsName=EPSG:%d'
                   '&bbox=%s,EPSG:%d&count=%d&startIndex=%d&sortBy=id' % (
                       pohja, taso, A.EPSG, ','.join('%d' % v for v in bbox), A.EPSG, A.OGC_LIMIT, alku))
            d = json.loads(http(url, nimi='%s %s' % (nimi, taso)))
            ps = d.get('features', [])
            ulos += [_karsi(p, kentat) for p in ps]
            if len(ps) < A.OGC_LIMIT:
                return ulos
            alku += len(ps)

    def digiroad_viivat(self, ruutu, laji):
        """laji = 'valaistu' tai 'talvihoito' (vain talvihoidetut autotiet, asetukset.talvihoidettu)."""
        # hoitoluokat tallennetaan kaikki arvoineen ja suodatetaan luettaessa: säännön muutos ei vaadi uutta hakua
        polku = os.path.join(self.vm, 'digiroad', ruutu.tunnus, ('valaistu' if laji == 'valaistu' else 'hoitoluokat') + '.geojsonl')
        if not os.path.exists(polku):
            if laji == 'valaistu':
                ps = self._wfs(A.DIGIROAD_WFS, A.DIGIROAD_VALAISTU, ruutu.bbox, (), 'Digiroad')
            else:
                ps = self._wfs(A.DIGIROAD_WFS, A.DIGIROAD_HOITO, ruutu.bbox, ('arvo',), 'Digiroad')
            _kirjoita(polku, _rivit(ps))
            loki.info('%s: Digiroad %s haettu, %d viivaa', ruutu.tunnus, laji, len(ps))
        ps = _lue_rivit(polku)
        return ps if laji == 'valaistu' else [p for p in ps if A.talvihoidettu((p.get('properties') or {}).get('arvo'))]

    # ---- pisteaineistot koko alueelle (haetaan kerran) ----------------------------------------
    def _alue_bbox(self):
        b = self.lappi_bbox()
        return (int(b[0]) - 5000, int(b[1]) - 5000, int(b[2]) + 5000, int(b[3]) + 5000)

    def _osm(self):
        polku = os.path.join(self.vm, 'pisteet', 'osm_v3.json')
        if os.path.exists(polku):
            with open(polku, encoding='utf-8') as f:
                return json.load(f)
        b = self._alue_bbox()
        kulmat = tm35_wgs([(b[0], b[1]), (b[2], b[1]), (b[0], b[3]), (b[2], b[3])])
        lon0, lon1 = min(p[0] for p in kulmat), max(p[0] for p in kulmat)
        lat0, lat1 = min(p[1] for p in kulmat), max(p[1] for p in kulmat)
        elementit = {}
        palat = [(la, lo) for la in range(int(math.floor(lat0)), int(math.ceil(lat1)))
                 for lo in range(int(math.floor(lon0 / A.OSM_PALA_LON)) * A.OSM_PALA_LON, int(math.ceil(lon1)), A.OSM_PALA_LON)]
        # Kaksi hakua palaa kohden: vanha (pysäköinti, laavut) ja näköalapaikat (lisätty 1.12.2026 omana hakunaan,
        # jotta jo haettuja paloja ei tarvitse hakea uudelleen).
        haut = [('osm', 'nwr["amenity"="parking"]%s;nwr["highway"="rest_area"]%s;nwr["amenity"="shelter"]%s;'
                        'nwr["tourism"="wilderness_hut"]%s;nwr["leisure"="firepit"]%s;'),
                ('osmv', 'nwr["tourism"="viewpoint"]%s;')]
        tyot = [(la, lo, etu, malli) for (la, lo) in palat for etu, malli in haut]
        for n, (lat, lon, etu, malli) in enumerate(tyot):          # pala kerrallaan, jokainen omaan välimuistiin
            osa = os.path.join(self.vm, 'pisteet', '%s_%02d_%02d.json' % (etu, lat, lon))
            if not os.path.exists(osa):
                bb = '(%.4f,%.4f,%.4f,%.4f)' % (max(lat, lat0), max(lon, lon0), min(lat + 1, lat1), min(lon + A.OSM_PALA_LON, lon1))
                q = '[out:json][timeout:120];(' + malli.replace('%s', bb) + ');out center tags;'
                data, virhe = None, None
                for i in range(A.OSM_YRITYKSET):
                    palvelin = A.OVERPASS[i % len(A.OVERPASS)]
                    try:
                        data = http(palvelin, data=urllib.parse.urlencode({'data': q}).encode(), yritykset=1,
                                    aikakatkaisu=150, nimi='Overpass %d° %d°' % (lat, lon))
                        json.loads(data)['elements']
                        break
                    except Exception as e:
                        data, virhe = None, e
                        odotus = A.HTTP_ODOTUS_S[min(i // len(A.OVERPASS), len(A.HTTP_ODOTUS_S) - 1)]
                        loki.warning('Overpass %d° %d° (%s): %s -> uusi yritys %.0f s kuluttua', lat, lon, palvelin.split('/')[2],
                                     str(e)[:160], odotus)
                        time.sleep(odotus)
                if data is None:
                    raise RuntimeError('Overpass: pala %d° %d° ei onnistunut (%s)' % (lat, lon, virhe))
                _kirjoita(osa, data)
                loki.info('OSM: haku %d/%d valmis', n + 1, len(tyot))
            with open(osa, encoding='utf-8') as f:
                for e in json.load(f)['elements']:
                    elementit['%s/%s' % (e['type'], e['id'])] = e
        ulos = {'laavut': [], 'parkit': [], 'nakoalat': []}
        for e in elementit.values():
            t = e.get('tags') or {}
            c = e.get('center') or e
            if 'lat' not in c:
                continue
            if t.get('tourism') == 'viewpoint':
                if t.get('access') not in ('private', 'no'):
                    ulos['nakoalat'].append([c['lon'], c['lat'], t.get('name', '')])
            elif t.get('amenity') == 'parking' or t.get('highway') == 'rest_area':
                if t.get('access') in ('private', 'no', 'permit', 'residents') or t.get('parking') in ('underground', 'multi-storey'):
                    continue
                ulos['parkit'].append([c['lon'], c['lat'], t.get('name', '')])
            elif t.get('amenity') == 'shelter' and t.get('shelter_type') == 'public_transport':
                continue
            elif t.get('access') in ('private', 'no'):
                continue
            else:
                # alatyyppi vientikenttään lahde (OLETUS: QGIS-viennin luokat laavu / kota / tulipaikka / katos)
                if t.get('leisure') == 'firepit':
                    laji = 'tulipaikka'
                elif t.get('tourism') == 'wilderness_hut':
                    laji = 'kota'
                elif t.get('shelter_type') in (None, 'lean_to', 'basic_hut', 'weather_shelter'):
                    laji = 'laavu'
                else:
                    laji = 'katos'
                ulos['laavut'].append([c['lon'], c['lat'], t.get('name', ''), laji])
        for k in ulos:
            xy = wgs_tm35([(p[0], p[1]) for p in ulos[k]])
            ulos[k] = [[round(x, 1), round(y, 1)] + list(p[2:]) for (x, y), p in zip(xy, ulos[k])]
        _kirjoita(polku, json.dumps(ulos, ensure_ascii=False))
        loki.info('OSM: %d pysäköintipaikkaa, %d laavua/kotaa/tulipaikkaa, %d näköalapaikkaa', len(ulos['parkit']), len(ulos['laavut']), len(ulos['nakoalat']))
        return ulos

    def _pistetaso(self, tiedosto, pohja, taso, kentat, otsake):
        polku = os.path.join(self.vm, 'pisteet', tiedosto)
        if not os.path.exists(polku):
            _kirjoita(polku, _rivit(self._wfs(pohja, taso, self._alue_bbox(), kentat, otsake)))
        return [p for p in _lue_rivit(polku) if (p.get('geometry') or {}).get('type') == 'Point']

    def pisteet(self):
        """Pysähdyspaikat ja laavut koko alueelta: dict nimi -> (xy-taulukko n × 2, nimet[, lajit])."""
        if self._pisteet is not None:
            return self._pisteet
        osm = self._osm()
        laavut = [(p[0], p[1], p[2], p[3] if len(p) > 3 else 'laavu') for p in osm['laavut']]
        lipas = []
        for taso in A.LIPAS_TASOT:
            for p in self._pistetaso(taso.split(':')[1] + '.geojsonl', A.LIPAS_WFS, taso, ('nimi_fi', 'tyyppikoodi'), 'Lipas'):
                c = p['geometry']['coordinates']
                lipas.append((c[0], c[1], p['properties'].get('nimi_fi') or '', 'tulipaikka' if '206' in taso else 'laavu'))
        # Lipas ensin (nimi on yleensä parempi); OSM-laavu alle 50 m:n päässä Lipaksen laavusta on sama kohde
        if lipas and laavut:
            lx = np.array([(p[0], p[1]) for p in lipas])
            laavut = [p for p in laavut if np.min(np.hypot(lx[:, 0] - p[0], lx[:, 1] - p[1])) >= A.OSM_YHDISTA_M]
        laavut = lipas + laavut
        palvelut = self._pistetaso('digiroad_palvelu.geojsonl', A.DIGIROAD_WFS, A.DIGIROAD_PALVELU, ('tyyppi', 'nimi'), 'Digiroad')
        lev = [(p['geometry']['coordinates'][0], p['geometry']['coordinates'][1], p['properties'].get('nimi') or '')
               for p in palvelut if p['properties'].get('tyyppi') in A.DIGIROAD_LEVAHDYS]
        dpark = [(p['geometry']['coordinates'][0], p['geometry']['coordinates'][1], p['properties'].get('nimi') or '')
                 for p in palvelut if p['properties'].get('tyyppi') in A.DIGIROAD_PYSAKOINTI]

        def taulu(lista):
            return (np.array([(p[0], p[1]) for p in lista], np.float64).reshape(-1, 2), [p[2] for p in lista])

        self._pisteet = {'laavu': taulu(laavut) + ([p[3] for p in laavut],), 'levahdys': taulu(lev),
                         'parkki': taulu([tuple(p) for p in osm['parkit']]), 'parkki_digiroad': taulu(dpark),
                         'nakoala': taulu([tuple(p) for p in osm.get('nakoalat', [])])}
        loki.info('Pisteaineistot: %d laavua (Lipas %d), %d levähdysaluetta, %d OSM-pysäköintiä, %d Digiroad-pysäköintiä, %d näköalapaikkaa',
                  len(laavut), len(lipas), len(lev), len(osm['parkit']), len(dpark), len(osm.get('nakoalat', [])))
        return self._pisteet

    # ---- VIIRS --------------------------------------------------------------------------------
    def valo(self):
        """Palauttaa (viirs 500 m, kajo, geotransform). Lasketaan kerran koko Lapille, 60 km reunavaralla."""
        if self._valo is not None:
            return self._valo
        hila = os.path.join(self.vm, 'viirs', 'viirs500.tif')
        kajo = os.path.join(self.vm, 'viirs', 'kajo500.tif')
        if not (os.path.exists(hila) and os.path.exists(kajo)):
            os.makedirs(os.path.dirname(hila), exist_ok=True)
            b, H, vara = self.lappi_bbox(), A.VIIRS_HILA_M, (A.KAJO_SADE_KM + 5) * 1000
            bbox = (math.floor((b[0] - vara) / H) * H, math.floor((b[1] - vara) / H) * H,
                    math.ceil((b[2] + vara) / H) * H, math.ceil((b[3] + vara) / H) * H)
            wgs = os.path.join(self.vm, 'viirs', 'viirs_wgs84.tif')
            if not os.path.exists(wgs):
                if not os.path.exists(self.viirs_polku):
                    raise RuntimeError('VIIRS-tiedostoa ei löydy: %s (anna polku valinnalla --viirs)' % self.viirs_polku)
                n = 12
                reuna = [(bbox[0] + (bbox[2] - bbox[0]) * i / n, y) for i in range(n + 1) for y in (bbox[1], bbox[3])]
                reuna += [(x, bbox[1] + (bbox[3] - bbox[1]) * i / n) for i in range(n + 1) for x in (bbox[0], bbox[2])]
                ll = tm35_wgs(reuna)
                viirs.lue_kaistale(self.viirs_polku, min(p[0] for p in ll) - 0.05, min(p[1] for p in ll) - 0.05,
                                   max(p[0] for p in ll) + 0.05, max(p[1] for p in ll) + 0.05, wgs + '.osa.tif')
                os.replace(wgs + '.osa.tif', wgs)
            viirs.hilaan(wgs, bbox, hila + '.osa.tif')
            ds = gdal.Open(hila + '.osa.tif')
            v = ds.GetRasterBand(1).ReadAsArray()
            k = viirs.kajo(v)
            ulos = gdal.GetDriverByName('GTiff').Create(kajo + '.osa.tif', ds.RasterXSize, ds.RasterYSize, 1, gdal.GDT_Float32,
                                                        ['COMPRESS=DEFLATE'])
            ulos.SetGeoTransform(ds.GetGeoTransform())
            ulos.SetProjection(ds.GetProjection())
            ulos.GetRasterBand(1).WriteArray(k)
            ulos = ds = None
            os.replace(kajo + '.osa.tif', kajo)
            os.replace(hila + '.osa.tif', hila)
            loki.info('VIIRS: 500 m hila ja kajo laskettu (kajo enintään %.0f)', float(k.max()))
        ds, kds = gdal.Open(hila), gdal.Open(kajo)
        self._valo = (np.nan_to_num(ds.GetRasterBand(1).ReadAsArray()), kds.GetRasterBand(1).ReadAsArray(), ds.GetGeoTransform())
        return self._valo

    # ---- esitarkistus -------------------------------------------------------------------------
    def tarkista(self):
        """Kokeilee jokaista lähdettä pienellä pyynnöllä. Palauttaa virheiden määrän."""
        virheet = 0

        def koe(nimi, f):
            nonlocal virheet
            try:
                loki.info('OK   %-28s %s', nimi, f())
            except Exception as e:
                virheet += 1
                loki.error('VIRHE %-27s %s', nimi, e)

        b = (440000, 7374000, 442000, 7376000)      # 2 × 2 km Rovaniemellä

        def mtk():
            on = set(self.mml_kokoelmat())
            puuttuu = [k for k in A.MTK if k not in on]
            pak = [k for k in puuttuu if A.MTK[k][1]]
            if pak:
                import difflib
                raise RuntimeError('pakollisia kokoelmia puuttuu: %s' % {k: difflib.get_close_matches(k, on, 3) for k in pak})
            return '%d kokoelmaa%s' % (len(on), (', ei löydy (ei pakollisia): %s' % puuttuu) if puuttuu else '')

        def rakennus():
            ps = self._ogc(A.MML_FEATURES, 'rakennus', b, ('kohdeluokka', 'kayttotarkoitus'))
            if ps and not any('kayttotarkoitus' in p['properties'] for p in ps):
                raise RuntimeError('rakennuksilla ei kenttää kayttotarkoitus')
            return '%d rakennusta, käyttötarkoitukset %s' % (len(ps), sorted({p['properties'].get('kayttotarkoitus') for p in ps}))

        def tiet():
            ps = self._ogc(A.MML_FEATURES, 'tieviiva', b, ('kohdeluokka',))
            return '%d tieviivaa, kohdeluokat %s' % (len(ps), sorted({p['properties'].get('kohdeluokka') for p in ps}))

        def palstat():
            on = self.mml_kokoelmat(A.MML_KIINTEISTO)
            if A.MML_PALSTA_KOKOELMA not in on:
                raise RuntimeError('kokoelmaa %s ei ole; tarjolla %s' % (A.MML_PALSTA_KOKOELMA, on))
            return '%d palstaa' % len(self._ogc(A.MML_KIINTEISTO, A.MML_PALSTA_KOKOELMA, (441000, 7375000, 441500, 7375500), ()))

        def dem():
            url = ('%s?service=WCS&version=2.0.1&request=GetCoverage&CoverageID=%s&SUBSET=E(%d,%d)&SUBSET=N(%d,%d)&format=image/tiff'
                   % (A.MML_WCS, A.MML_DEM_COVERAGE, b[0], b[2], b[1], b[3]))
            data = self._mml(url, 'MML korkeusmalli')
            gdal.FileFromMemBuffer('/vsimem/koe.tif', data)
            ds = gdal.Open('/vsimem/koe.tif')
            a = ds.GetRasterBand(1).ReadAsArray()
            return '%d × %d px, %.0f–%.0f m, pikseli %.0f m' % (ds.RasterXSize, ds.RasterYSize, np.nanmin(a), np.nanmax(a), ds.GetGeoTransform()[1])

        def vmi():
            ds = gdal.Warp('', '/vsicurl/' + A.LUKE_VMI, format='MEM', outputBounds=b, xRes=16, yRes=16)
            a = ds.GetRasterBand(1).ReadAsArray()
            return 'keskipituus enintään %.1f m' % (a[a < A.VMI_EI_TULOSTA].max() * A.VMI_YKSIKKO_M)

        def hoito():
            ps = self._wfs(A.DIGIROAD_WFS, A.DIGIROAD_HOITO, (430000, 7364000, 452000, 7386000), ('arvo',), 'Digiroad')
            arvot = sorted({p['properties'].get('arvo') for p in ps})
            return '%d viivaa, arvot %s' % (len(ps), arvot)

        koe('MML maastotietokanta', mtk)
        koe('MML rakennukset', rakennus)
        koe('MML tieviivat', tiet)
        koe('MML kiinteistöpalstat', palstat)
        koe('MML korkeusmalli 10 m', dem)
        koe('Luke VMI keskipituus 2023', vmi)
        koe('Digiroad valaistut tiet', lambda: '%d viivaa' % len(self._wfs(A.DIGIROAD_WFS, A.DIGIROAD_VALAISTU, b, (), 'Digiroad')))
        koe('Digiroad talvihoitoluokat', hoito)
        koe('Digiroad palvelupisteet', lambda: '%d pistettä' % len(self._wfs(A.DIGIROAD_WFS, A.DIGIROAD_PALVELU, (400000, 7340000, 480000, 7420000), ('tyyppi',), 'Digiroad')))
        koe('Lipas laavut', lambda: '%d pistettä' % len(self._wfs(A.LIPAS_WFS, A.LIPAS_TASOT[0], (400000, 7340000, 480000, 7420000), ('nimi_fi',), 'Lipas')))
        koe('Overpass', lambda: http(A.OVERPASS[0].replace('interpreter', 'status'), yritykset=2).decode()[:60].replace('\n', ' '))
        koe('VIIRS-tiedosto', lambda: '%s, %.1f Gt' % (self.viirs_polku, os.path.getsize(self.viirs_polku) / 1e9))
        koe('Lapin maakunnan raja', lambda: '%.0f km²' % (self.lappi().GetArea() / 1e6))
        return virheet
