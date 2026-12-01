# -*- coding: utf-8 -*-
"""Tuloksen vertailu Rovaniemen QGIS-laskentaan (aurora_rovaniemi.gpkg / ehdokaspaikat_v3 tai kohdepaikat_v3.geojson).

Raportoi (toimeksianto A7): määrät lähteittäin, osuus vertailupisteistä, joille löytyy skriptin piste alle 100 m:n
päästä, pisteiden erotus (mediaani ja 90. persentiili), talvitie-jakauma ja omien revontulipaikkojen osumat.
"""
import collections
import json
import logging

import numpy as np
from osgeo import ogr, osr

from aineistot import srs
from laskenta import lahin

loki = logging.getLogger('kohdepaikat')
SALLITTU_ERO = 0.25      # määrien pitää olla samaa luokkaa: enintään 25 % ero
OSUMA_M = 100            # vertailupiste "löytyy", jos skriptin piste on alle tämän päässä
OMA_OSUMA_M = 300        # oma revontulipaikka "osuu", jos ehdokas on alle tämän päässä
OMA_TASO = 'omat_paikat'    # omat revontulipaikat GeoPackagessa (Pekka 1.12.2026)
OMAT_TASOT = ('revontuli', 'omat')   # varalla: taso, jonka nimessä on jompikumpi


def _taso(tiedosto, taso=None, vihjeet=None):
    """Avaa tason nimellä tai nimen osalla (vihjeet). Jos tiedostossa on vain yksi taso (GeoJSON), käytetään sitä."""
    ds = ogr.Open(tiedosto)
    if ds is None:
        raise RuntimeError('Tiedostoa ei voi avata: ' + tiedosto)
    nimet = [ds.GetLayer(i).GetName() for i in range(ds.GetLayerCount())]
    t = ds.GetLayerByName(taso) if taso else None
    if t is None and vihjeet:
        osumat = [n for n in nimet if any(v in n.lower() for v in vihjeet)]
        t = ds.GetLayerByName(osumat[0]) if osumat else None
    if t is None and len(nimet) == 1:
        t = ds.GetLayer(0)
    if t is None:
        raise RuntimeError('Tasoa %s ei ole tiedostossa %s. Tasot: %s' % (taso or vihjeet, tiedosto, nimet))
    return ds, t


def _muunnos(t):
    s = t.GetSpatialRef()
    if s is None:
        return None
    s = s.Clone()
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return None if s.IsSame(srs()) else osr.CoordinateTransformation(s, srs())


def _pisteet(tiedosto, taso=None, vihjeet=None):
    """Tason pisteet ETRS-TM35FIN-tasossa: (xy n × 2, ominaisuudet, kenttien nimet)."""
    ds, t = _taso(tiedosto, taso, vihjeet)
    ct, maar = _muunnos(t), t.GetLayerDefn()
    kentat = [maar.GetFieldDefn(i).GetName() for i in range(maar.GetFieldCount())]
    xy, props = [], []
    for f in t:
        g = f.GetGeometryRef()
        if g is None:
            continue
        g = g.Centroid()
        xy.append(ct.TransformPoint(g.GetX(), g.GetY())[:2] if ct else (g.GetX(), g.GetY()))
        props.append({k: f.GetField(k) for k in kentat})
    return np.array(xy, float).reshape(-1, 2), props, kentat


def ulottuvuus(tiedosto, taso):
    """Vertailutason ulottuvuus ETRS-TM35FIN-tasossa, pyöristettynä ulospäin 500 m:iin."""
    xy, _, _ = _pisteet(tiedosto, taso)
    H = 500.0
    return (np.floor(xy[:, 0].min() / H) * H, np.floor(xy[:, 1].min() / H) * H,
            np.ceil(xy[:, 0].max() / H) * H + H, np.ceil(xy[:, 1].max() / H) * H + H)


def omat_paikat(tiedosto, taso=None):
    """Omat revontulipaikat: [(nimi, x, y), ...] ETRS-TM35FIN-tasossa.

    GeoPackagesta luetaan taso omat_paikat (tai --omat-taso); jos sitä ei ole, taso jonka nimessä on "revontuli" tai "omat".
    """
    xy, props, _ = _pisteet(tiedosto, taso or OMA_TASO, None if taso else OMAT_TASOT)
    ulos = []
    for i, (p, pr) in enumerate(zip(xy, props)):
        nimi = next((str(pr[k]) for k in ('nimi', 'name', 'Nimi', 'Name') if pr.get(k)), 'paikka %d' % (i + 1))
        ulos.append((nimi, float(p[0]), float(p[1])))
    return ulos


def _luku(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _tilasto(arvot):
    a = np.array([v for v in arvot if _luku(v)], float)
    return 'ei arvoja' if not len(a) else 'n=%d min %.1f, mediaani %.1f, ka %.1f, max %.1f' % (len(a), a.min(), np.median(a), a.mean(), a.max())


def _jakauma(arvot):
    return dict(sorted(collections.Counter('' if v is None else str(v) for v in arvot).items()))


def vertaa(tulos_geojson, vertailu, taso='ehdokaspaikat_v3', omat=None, omat_taso=None, rivit=None):
    """Tulostaa vertailun lokiin ja palauttaa luvut sanakirjana (avain 'ok': määrät samaa luokkaa).

    rivit = ruutujen tilastot (til-sanakirjat); niistä luetaan omien paikkojen karsintavaiheet (til['seuraa']).
    """
    with open(tulos_geojson, encoding='utf-8') as f:
        omat_f = json.load(f)['features']
    vxy, vprops, kentat = _pisteet(vertailu, taso)
    ct2 = osr.CoordinateTransformation(srs(4326), srs())
    oxy = np.array([p[:2] for p in ct2.TransformPoints([f['geometry']['coordinates'] for f in omat_f])]).reshape(-1, 2) if omat_f else np.zeros((0, 2))
    if len(vxy):                         # verrataan vain vertailutason ulottuvuuden sisältä
        b = (vxy[:, 0].min() - 500, vxy[:, 1].min() - 500, vxy[:, 0].max() + 500, vxy[:, 1].max() + 500)
        sis = (oxy[:, 0] >= b[0]) & (oxy[:, 0] <= b[2]) & (oxy[:, 1] >= b[1]) & (oxy[:, 1] <= b[3]) if len(oxy) else np.zeros(0, bool)
        oxy, omat_f = oxy[sis], [f for f, s in zip(omat_f, sis) if s]
    oprops = [f['properties'] for f in omat_f]
    n_o, n_v = len(oxy), len(vxy)
    T = {'skripti': n_o, 'qgis': n_v}
    loki.info('=== VERTAILU: %s / %s ===', vertailu, taso)
    loki.info('1) Määrät: skripti %d, QGIS %d (ero %+.0f %%)', n_o, n_v, 100.0 * (n_o - n_v) / max(n_v, 1))
    loki.info('   lähteittäin, skripti: %s', _jakauma(p.get('lahde') for p in oprops))
    loki.info('   lähteittäin, QGIS:    %s', _jakauma(p.get('lahde') for p in vprops))
    reuna = 'aukean reuna'
    T['skripti_reuna'] = sum(p.get('lahde') == reuna for p in oprops)
    T['qgis_reuna'] = sum(p.get('lahde') == reuna for p in vprops)
    loki.info('   aukean reunaa / pysähdyspaikkoja: skripti %d / %d, QGIS %d / %d',
              T['skripti_reuna'], n_o - T['skripti_reuna'], T['qgis_reuna'], n_v - T['qgis_reuna'])
    if n_o and n_v:
        d1, i1 = lahin(vxy, oxy)
        d2, _ = lahin(oxy, vxy)
        T['qgis_loytyy_100m'] = float((d1 < OSUMA_M).mean())
        for raja in (OSUMA_M, 300, 500):
            loki.info('2) alle %d m: %.1f %% QGIS-pisteistä on lähellä skriptin pistettä; %.1f %% skriptin pisteistä lähellä QGIS-pistettä',
                      raja, 100.0 * (d1 < raja).mean(), 100.0 * (d2 < raja).mean())
        parit = np.nonzero(d1 < OSUMA_M)[0]
        ero = np.array([oprops[i1[k]].get('pisteet') - vprops[k].get('pisteet') for k in parit
                        if _luku(oprops[i1[k]].get('pisteet')) and _luku(vprops[k].get('pisteet'))], float)
        if len(ero):
            T['pisteero_mediaani'], T['pisteero_p90'] = float(np.median(np.abs(ero))), float(np.percentile(np.abs(ero), 90))
            loki.info('3) Pisteiden erotus (skripti − QGIS, %d paria alle %d m): mediaani %+.1f, itseisarvon mediaani %.1f, 90. persentiili %.1f',
                      len(ero), OSUMA_M, np.median(ero), T['pisteero_mediaani'], T['pisteero_p90'])
        for k in ('sektori_deg', 'sektori_suunta', 'tie_m', 'kajo', 'kajo_vahennys'):
            e = np.array([oprops[i1[j]].get(k) - vprops[j].get(k) for j in parit
                          if _luku(oprops[i1[j]].get(k)) and _luku(vprops[j].get(k))], float)
            if len(e):
                if k == 'sektori_suunta':
                    e = (e + 180) % 360 - 180
                loki.info('   %-14s erotus: mediaani %+.1f, itseisarvon 90. persentiili %.1f', k, np.median(e), np.percentile(np.abs(e), 90))
        for k in ('aukea', 'lahde'):
            sama = [oprops[i1[j]].get(k) == vprops[j].get(k) for j in parit if vprops[j].get(k) is not None]
            if sama:
                loki.info('   %-14s sama arvo %.0f %% pareista', k, 100.0 * np.mean(sama))
    for nimi, props in (('skripti', oprops), ('qgis', vprops)):
        tv = [p.get('talvitie') for p in props]
        if any(v is not None for v in tv):
            T[nimi + '_talvitie'] = (sum(1 for v in tv if v == 1), sum(1 for v in tv if v == 0))
            loki.info('4) talvitie, %-8s 1: %d, 0: %d', nimi + ':', *T[nimi + '_talvitie'])
        loki.info('   >= 70 pistettä, %s: %d', nimi, sum(1 for p in props if _luku(p.get('pisteet')) and p['pisteet'] >= 70))
    paikat = []
    try:                                 # omat revontulipaikat: --omat tai vertailun GeoPackage, taso omat_paikat
        if omat or vertailu.lower().endswith('.gpkg'):
            paikat = omat_paikat(omat or vertailu, omat_taso)
    except Exception as e:
        loki.warning('5) Omia revontulipaikkoja ei saatu luettua (%s). Anna tiedosto valinnalla --omat.', e)
    if paikat:
        pxy = np.array([(p[1], p[2]) for p in paikat])
        do = lahin(pxy, oxy)[0] if n_o else np.full(len(pxy), np.inf)
        dv = lahin(pxy, vxy)[0] if n_v else np.full(len(pxy), np.inf)
        T['omat'] = (int((do < OMA_OSUMA_M).sum()), int((dv < OMA_OSUMA_M).sum()), len(paikat))
        loki.info('5) Omat revontulipaikat alle %d m ehdokkaasta: skripti %d/%d, QGIS %d/%d', OMA_OSUMA_M, T['omat'][0], len(paikat), T['omat'][1], len(paikat))
        seur = {}
        for r in rivit or []:
            seur.update(r.get('seuraa') or {})
        for (nimi, _, _), a, b in zip(paikat, do, dv):
            loki.info('   %-32s skripti %5.0f m, QGIS %5.0f m%s', nimi[:32], a, b, '' if a < OMA_OSUMA_M else '   <-- EI LÖYDY')
            if a >= OMA_OSUMA_M and nimi in seur:
                loki.info('      maasto ja ehdokkaat 300 m:n säteellä vaiheittain: %s', json.dumps(seur[nimi], ensure_ascii=False))
    okentat = sorted(oprops[0]) if oprops else []
    loki.info('Kentät vain QGIS:ssä: %s', ', '.join(k for k in kentat if k not in okentat) or '–')
    loki.info('Kentät vain skriptissä: %s', ', '.join(k for k in okentat if k not in kentat) or '–')
    for nimi, props, ks in (('QGIS', vprops, kentat), ('skripti', oprops, okentat)):
        for k in ks:
            arvot = [p.get(k) for p in props]
            if any(_luku(v) for v in arvot):
                loki.info('  %-7s %-14s %s', nimi, k, _tilasto(arvot))
            elif k in ('lahde', 'aukea', 'tieyhteys'):
                loki.info('  %-7s %-14s %s', nimi, k, _jakauma(arvot))
    T['ok'] = n_v > 0 and abs(n_o - n_v) <= SALLITTU_ERO * n_v
    loki.info('TULOS: määrät %s (raja ±%d %%). Suuret erot selvitetään ennen koko Lapin ajoa; koko Lappi ajetaan vasta Pekan luvalla.',
              'ovat samaa luokkaa' if T['ok'] else 'EROAVAT', int(SALLITTU_ERO * 100))
    return T
