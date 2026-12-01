# -*- coding: utf-8 -*-
"""VIIRS-yövalo: Lapin kaistale suoraan .tif.gz-virrasta ja taivaan kajo (päätös 113).

Koko maailman kuva on purettuna noin 11,6 Gt. Sitä ei pureta levylle: gzip-virtaa luetaan eteenpäin,
TIFF-otsake jäsennetään itse ja talteen otetaan vain tarvittavat rivit ja sarakkeet.
Jos tiedosto on pakattu tavalla, jota tämä lukija ei osaa (esim. LZW), käytetään GDALin /vsigzip/-lukua.
"""
import gzip
import logging
import math
import struct
import zlib

import numpy as np
from osgeo import gdal, osr

import asetukset as A

loki = logging.getLogger('kohdepaikat')

# VNL V2 -kuvien tunnettu hila, jos georeferointia ei löydy otsakkeesta.
VNL_X0, VNL_Y0, VNL_ASKEL = -180.00208333335, 75.00208333335, 1.0 / 240.0


class Virta:
    """Eteenpäin luettava gzip-virta. Taaksepäin siirtyminen avaa virran alusta."""

    def __init__(self, polku):
        self.polku, self.f, self.pos, self.avaukset = polku, None, 0, 0
        self._avaa()

    def _avaa(self):
        if self.f:
            self.f.close()
        self.f, self.pos = gzip.open(self.polku, 'rb'), 0
        self.avaukset += 1

    def lue(self, offset, n):
        if offset < self.pos:
            self._avaa()
        ohita = offset - self.pos
        while ohita > 0:
            pala = self.f.read(min(ohita, 1 << 24))
            if not pala:
                raise EOFError('gzip-virta loppui kesken (offset %d)' % offset)
            ohita -= len(pala)
            self.pos += len(pala)
        data = self.f.read(n)
        self.pos += len(data)
        if len(data) != n:
            raise EOFError('gzip-virta loppui kesken (offset %d, pyydetty %d)' % (offset, n))
        return data

    def sulje(self):
        if self.f:
            self.f.close()
            self.f = None


_TYYPIT = {1: 'B', 2: 'c', 3: 'H', 4: 'I', 5: 'II', 6: 'b', 8: 'h', 9: 'i', 11: 'f', 12: 'd', 16: 'Q', 17: 'q', 18: 'Q'}


def _otsake(v):
    """Jäsentää TIFF/BigTIFF-otsakkeen ensimmäisen IFD:n. Palauttaa (tavujärjestys, tagit, laiskat)."""
    alku = v.lue(0, 16)
    bo = {b'II': '<', b'MM': '>'}.get(alku[:2])
    if not bo:
        raise ValueError('ei TIFF-tiedosto')
    versio = struct.unpack(bo + 'H', alku[2:4])[0]
    iso = versio == 43
    if versio not in (42, 43):
        raise ValueError('tuntematon TIFF-versio %d' % versio)
    ifd = struct.unpack(bo + 'Q', alku[8:16])[0] if iso else struct.unpack(bo + 'I', alku[4:8])[0]
    if iso:
        n = struct.unpack(bo + 'Q', v.lue(ifd, 8))[0]
        raaka, koko, inline = v.lue(ifd + 8, n * 20), 20, 8
    else:
        n = struct.unpack(bo + 'H', v.lue(ifd, 2))[0]
        raaka, koko, inline = v.lue(ifd + 2, n * 12), 12, 4
    tagit, laiskat = {}, {}
    for i in range(n):
        e = raaka[i * koko:(i + 1) * koko]
        tag, typ = struct.unpack(bo + 'HH', e[:4])
        lkm = struct.unpack(bo + ('Q' if iso else 'I'), e[4:4 + inline])[0]
        arvo = e[4 + inline:]
        if typ not in _TYYPIT:
            continue
        fmt = _TYYPIT[typ]
        tavua = struct.calcsize('=' + fmt) * lkm
        if tavua <= inline:
            tagit[tag] = _pura(bo, fmt, lkm, arvo[:tavua])
        else:
            off = struct.unpack(bo + ('Q' if iso else 'I'), arvo)[0]
            laiskat[tag] = (off, fmt, lkm, tavua)
    return bo, tagit, laiskat


def _pura(bo, fmt, lkm, data):
    if fmt == 'c':
        return data
    if fmt == 'II':
        a = struct.unpack(bo + 'I' * (2 * lkm), data)
        return tuple(a[i] / a[i + 1] if a[i + 1] else 0.0 for i in range(0, len(a), 2))
    return np.frombuffer(data, dtype=np.dtype(bo + fmt), count=lkm)


def lue_kaistale(polku, lon0, lat0, lon1, lat1, ulos):
    """Lukee alueen (WGS84) gzip-pakatusta maailmanlaajuisesta GeoTIFFistä ja kirjoittaa sen tiedostoon `ulos`."""
    try:
        _lue_virrasta(polku, lon0, lat0, lon1, lat1, ulos)
    except NotImplementedError as e:
        loki.warning('VIIRS: oma virtalukija ei osaa tiedostoa (%s) -> luetaan GDALin /vsigzip/-ajurilla (hitaampi)', e)
        ds = gdal.Translate(ulos, '/vsigzip/' + polku.replace('\\', '/'), projWin=[lon0, lat1, lon1, lat0],
                            creationOptions=['COMPRESS=DEFLATE', 'TILED=YES'])
        if ds is None:
            raise RuntimeError('VIIRS-tiedoston luku epäonnistui: ' + polku)
        ds = None


def _lue_virrasta(polku, lon0, lat0, lon1, lat1, ulos):
    v = Virta(polku)
    try:
        bo, tagit, laiskat = _otsake(v)
        tarpeen = (273, 279, 33550, 33922)
        for tag in sorted((t for t in laiskat if t in tarpeen), key=lambda t: laiskat[t][0]):
            off, fmt, lkm, tavua = laiskat[tag]
            tagit[tag] = _pura(bo, fmt, lkm, v.lue(off, tavua))

        def yksi(tag, oletus=None):
            a = tagit.get(tag)
            return oletus if a is None else int(a[0])

        lev, kork = yksi(256), yksi(257)
        if yksi(259, 1) not in (1, 8, 32946):
            raise NotImplementedError('pakkaus %s' % yksi(259))
        if yksi(317, 1) != 1:
            raise NotImplementedError('predictor %s' % yksi(317))
        if 322 in tagit or 324 in laiskat or 324 in tagit:
            raise NotImplementedError('tiilitetty TIFF')
        if yksi(277, 1) != 1 or 273 not in tagit:
            raise NotImplementedError('useita kanavia tai ei kaistoja')
        bitit, muoto = yksi(258, 8), yksi(339, 1)
        dt = {(32, 3): 'f4', (64, 3): 'f8', (16, 1): 'u2', (16, 2): 'i2', (8, 1): 'u1', (32, 1): 'u4', (32, 2): 'i4'}.get((bitit, muoto))
        if not dt:
            raise NotImplementedError('pikselityyppi %d/%d' % (bitit, muoto))
        dt = np.dtype(bo + dt)
        if 33550 in tagit and 33922 in tagit:
            sx, sy = float(tagit[33550][0]), float(tagit[33550][1])
            tp = tagit[33922]
            x0, y0 = float(tp[3]) - float(tp[0]) * sx, float(tp[4]) + float(tp[1]) * sy
        else:
            loki.warning('VIIRS: georeferointia ei löytynyt otsakkeesta, käytetään VNL V2:n tunnettua hilaa')
            x0, y0, sx, sy = VNL_X0, VNL_Y0, VNL_ASKEL, VNL_ASKEL
        c0 = max(0, int(math.floor((lon0 - x0) / sx)))
        c1 = min(lev, int(math.ceil((lon1 - x0) / sx)))
        r0 = max(0, int(math.floor((y0 - lat1) / sy)))
        r1 = min(kork, int(math.ceil((y0 - lat0) / sy)))
        if c1 <= c0 or r1 <= r0:
            raise ValueError('pyydetty alue ei osu VIIRS-kuvaan')
        rps = yksi(278, kork)
        offsetit, pituudet = tagit[273], tagit.get(279)
        pakattu = yksi(259, 1) != 1
        rivitavut = lev * dt.itemsize
        kuva = np.zeros((r1 - r0, c1 - c0), np.float32)
        loki.info('VIIRS: kuva %d × %d, luetaan rivit %d–%d ja sarakkeet %d–%d gzip-virrasta (%s)',
                  lev, kork, r0, r1, c0, c1, 'deflate' if pakattu else 'pakkaamaton')
        if pakattu:
            for s in range(r0 // rps, (r1 - 1) // rps + 1):
                raaka = zlib.decompress(v.lue(int(offsetit[s]), int(pituudet[s])))
                rivit = np.frombuffer(raaka, dt).reshape(-1, lev)
                a, b = max(r0, s * rps), min(r1, s * rps + rivit.shape[0])
                kuva[a - r0:b - r0] = rivit[a - s * rps:b - s * rps, c0:c1]
        else:
            for r in range(r0, r1):                      # rivi kerrallaan, vain tarvittavat sarakkeet
                s = r // rps
                off = int(offsetit[s]) + (r - s * rps) * rivitavut + c0 * dt.itemsize
                kuva[r - r0] = np.frombuffer(v.lue(off, (c1 - c0) * dt.itemsize), dt)
                if (r - r0) % 500 == 0:
                    loki.info('VIIRS: rivi %d / %d', r - r0, r1 - r0)
        loki.info('VIIRS: valmis, gzip-virta avattu %d kertaa', v.avaukset)
    finally:
        v.sulje()
    ds = gdal.GetDriverByName('GTiff').Create(ulos, kuva.shape[1], kuva.shape[0], 1, gdal.GDT_Float32,
                                              ['COMPRESS=DEFLATE', 'TILED=YES'])
    srs = osr.SpatialReference()
    srs.ImportFromEPSG(4326)
    srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    ds.SetProjection(srs.ExportToWkt())
    ds.SetGeoTransform((x0 + c0 * sx, sx, 0, y0 - r0 * sy, 0, -sy))
    ds.GetRasterBand(1).WriteArray(kuva)
    ds = None


def hilaan(wgs_tif, bbox, ulos):
    """Näytteistää VIIRS-kaistaleen ETRS-TM35FIN-hilaan (500 m, keskiarvo). bbox = (x0, y0, x1, y1)."""
    ds = gdal.Warp(ulos, wgs_tif, dstSRS='EPSG:%d' % A.EPSG, outputBounds=bbox, xRes=A.VIIRS_HILA_M, yRes=A.VIIRS_HILA_M,
                   resampleAlg='average', outputType=gdal.GDT_Float32, dstNodata=0,
                   creationOptions=['COMPRESS=DEFLATE'])
    if ds is None:
        raise RuntimeError('VIIRS-hilan teko epäonnistui')
    ds = None


def kajoydin(hila_m=None):
    """Kajon painot: etäisyys^-2,5 × cos(atsimuutti), säde 60 km, vain pohjoinen puolisko.

    ydin[i, j] on paino valolle, joka on (j - k) hilaväliä itään ja (k - i) hilaväliä pohjoiseen katsojasta.
    """
    h = (hila_m or A.VIIRS_HILA_M) / 1000.0
    k = int(round(A.KAJO_SADE_KM / h))
    dy, dx = np.mgrid[k:-k - 1:-1, -k:k + 1].astype(np.float64) * h     # dy pohjoiseen, dx itään (km)
    d = np.hypot(dx, dy)
    with np.errstate(divide='ignore', invalid='ignore'):
        w = np.where((dy > 0) & (d <= A.KAJO_SADE_KM) & (d >= A.KAJO_MIN_KM), d ** A.KAJO_POTENSSI * (dy / d), 0.0)
    return w


def kajo(valo, hila_m=None):
    """Taivaan kajo jokaiselle hilapisteelle: valojen painotettu summa (FFT-konvoluutio)."""
    w = kajoydin(hila_m)
    k = w.shape[0] // 2
    valo = np.where(np.isfinite(valo) & (valo > 0), valo, 0).astype(np.float64)
    ny, nx = valo.shape
    sy, sx = ny + 2 * k, nx + 2 * k
    # korrelaatio: kajo[r, c] = sum valo[r + i - k, c + j - k] * w[i, j]
    F = np.fft.rfft2(valo, (sy, sx)) * np.conj(np.fft.rfft2(w, (sy, sx)))
    tulos = np.fft.irfft2(F, (sy, sx))
    tulos = np.roll(tulos, (k, k), axis=(0, 1))[:ny, :nx]        # kajo[r, c] = korrelaatio[r - k, c - k]
    return np.maximum(tulos, 0).astype(np.float32)


def kajopisteet(k):
    """Pistevähennys 0–20 logaritmisesti kokonaislukuna: round(clamp(20 × ln(kajo / 5) / ln(200), 0, 20))."""
    k = np.asarray(k, np.float64)
    p = A.KAJO_PISTEET * np.log(np.maximum(k, 1e-9) / A.KAJO_NOLLA) / math.log(A.KAJO_TAYSI / A.KAJO_NOLLA)
    return np.floor(np.clip(p, 0, A.KAJO_PISTEET) + 0.5)
