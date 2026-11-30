# -*- coding: utf-8 -*-
"""Tuloksen vertailu Rovaniemen QGIS-testiin (aurora_rovaniemi.gpkg / ehdokaspaikat_v2)."""
import json
import logging

import numpy as np
from osgeo import ogr, osr

import asetukset as A
from aineistot import srs
from laskenta import lahin

loki = logging.getLogger('kohdepaikat')
SALLITTU_ERO = 0.25      # määrien pitää olla samaa luokkaa: enintään 25 % ero


def _taso(gpkg, taso):
    ds = ogr.Open(gpkg)
    if ds is None:
        raise RuntimeError('Vertailutiedostoa ei voi avata: ' + gpkg)
    t = ds.GetLayerByName(taso)
    if t is None:
        raise RuntimeError('Tasoa %s ei ole tiedostossa %s. Tasot: %s' % (taso, gpkg, [ds.GetLayer(i).GetName() for i in range(ds.GetLayerCount())]))
    return ds, t


def _muunnos(t):
    s = t.GetSpatialRef()
    if s is None:
        return None
    s = s.Clone()
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return None if s.IsSame(srs()) else osr.CoordinateTransformation(s, srs())


def ulottuvuus(gpkg, taso):
    """Vertailutason ulottuvuus ETRS-TM35FIN-tasossa, pyöristettynä ulospäin 500 m:iin."""
    ds, t = _taso(gpkg, taso)
    x0, x1, y0, y1 = t.GetExtent()
    ct = _muunnos(t)
    if ct:
        ps = [p[:2] for p in ct.TransformPoints([[x0, y0], [x1, y0], [x0, y1], [x1, y1]])]
        x0, x1, y0, y1 = min(p[0] for p in ps), max(p[0] for p in ps), min(p[1] for p in ps), max(p[1] for p in ps)
    H = 500.0
    return (np.floor(x0 / H) * H, np.floor(y0 / H) * H, np.ceil(x1 / H) * H + H, np.ceil(y1 / H) * H + H)


def _tilasto(arvot):
    a = np.array([v for v in arvot if isinstance(v, (int, float)) and v is not None], float)
    return 'ei arvoja' if not len(a) else 'n=%d min %.1f, mediaani %.1f, ka %.1f, max %.1f' % (len(a), a.min(), np.median(a), a.mean(), a.max())


def vertaa(tulos_geojson, gpkg, taso='ehdokaspaikat_v2'):
    """Tulostaa vertailun lokiin. Palauttaa True, jos määrät ovat samaa luokkaa."""
    with open(tulos_geojson, encoding='utf-8') as f:
        omat = json.load(f)['features']
    ds, t = _taso(gpkg, taso)
    ct, maar = _muunnos(t), t.GetLayerDefn()
    kentat = [maar.GetFieldDefn(i).GetName() for i in range(maar.GetFieldCount())]
    vxy, vprops = [], []
    for f in t:
        g = f.GetGeometryRef()
        if g is None:
            continue
        g = g.Centroid()
        p = ct.TransformPoint(g.GetX(), g.GetY())[:2] if ct else (g.GetX(), g.GetY())
        vxy.append(p)
        vprops.append({k: f.GetField(k) for k in kentat})
    vxy = np.array(vxy).reshape(-1, 2)
    ct2 = osr.CoordinateTransformation(srs(4326), srs())
    oxy = np.array([p[:2] for p in ct2.TransformPoints([f['geometry']['coordinates'] for f in omat])]).reshape(-1, 2) if omat else np.zeros((0, 2))
    if len(vxy):                         # verrataan vain vertailutason ulottuvuuden sisältä
        b = (vxy[:, 0].min() - 500, vxy[:, 1].min() - 500, vxy[:, 0].max() + 500, vxy[:, 1].max() + 500)
        sis = (oxy[:, 0] >= b[0]) & (oxy[:, 0] <= b[2]) & (oxy[:, 1] >= b[1]) & (oxy[:, 1] <= b[3]) if len(oxy) else np.zeros(0, bool)
        oxy, omat = oxy[sis], [f for f, s in zip(omat, sis) if s]
    n_o, n_v = len(oxy), len(vxy)
    loki.info('=== VERTAILU: %s / %s ===', gpkg, taso)
    loki.info('Ehdokkaita: skripti %d, QGIS-testi %d (ero %+.0f %%)', n_o, n_v, 100.0 * (n_o - n_v) / max(n_v, 1))
    if n_o and n_v:
        for raja in (100, 300, 500):
            d1, _ = lahin(vxy, oxy)
            d2, _ = lahin(oxy, vxy)
            loki.info('  alle %d m: %.0f %% testin pisteistä on lähellä skriptin pistettä, %.0f %% skriptin pisteistä lähellä testin pistettä',
                      raja, 100.0 * (d1 < raja).mean(), 100.0 * (d2 < raja).mean())
    okentat = sorted(omat[0]['properties']) if omat else []
    loki.info('Kentät, skripti:    %s', ', '.join(okentat))
    loki.info('Kentät, QGIS-testi: %s', ', '.join(kentat))
    loki.info('  vain testissä: %s', ', '.join(k for k in kentat if k not in okentat) or '–')
    loki.info('  vain skriptissä: %s', ', '.join(k for k in okentat if k not in kentat) or '–')
    for k in kentat:
        arvot = [p[k] for p in vprops]
        if any(isinstance(v, (int, float)) for v in arvot):
            loki.info('  testi   %-14s %s', k, _tilasto(arvot))
        else:
            eri = sorted({str(v) for v in arvot})
            if len(eri) <= 12:
                loki.info('  testi   %-14s %s', k, {e: sum(1 for v in arvot if str(v) == e) for e in eri})
    for k in okentat:
        arvot = [f['properties'][k] for f in omat]
        if any(isinstance(v, (int, float)) and not isinstance(v, bool) for v in arvot):
            loki.info('  skripti %-14s %s', k, _tilasto(arvot))
        elif k in ('lahde', 'aukea', 'tieyhteys'):
            loki.info('  skripti %-14s %s', k, {e: sum(1 for v in arvot if v == e) for e in sorted(set(arvot))})
    ok = n_v > 0 and abs(n_o - n_v) <= SALLITTU_ERO * n_v
    loki.info('TULOS: määrät %s (raja ±%d %%). %s', 'ovat samaa luokkaa' if ok else 'EROAVAT', SALLITTU_ERO * 100,
              'Koko Lapin ajon voi käynnistää.' if ok else 'Älä aja koko Lappia ennen kuin ero on selvitetty (asetukset.py, OLETUS-rivit).')
    return ok
