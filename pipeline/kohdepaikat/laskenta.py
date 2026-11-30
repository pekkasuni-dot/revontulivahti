# -*- coding: utf-8 -*-
"""Yhden ruudun laskenta: ehdokkaat, horisontti, poissulut, pihapiirit, pisteet ja harvennus (ARCHITECTURE.md §9.5).

Etäisyydet lasketaan rasterista (gdal.ComputeProximity), ei puskuroimalla.
"""
import json
import logging
import math
import time

import numpy as np
from osgeo import gdal, ogr

import asetukset as A
import viirs
from aineistot import srs

loki = logging.getLogger('kohdepaikat')

# Aukean tyypit rasterissa; suurempi voittaa päällekkäin.
TYYPIT = ['', 'hakkuu', 'muu', 'suo', 'pelto', 'vesi']
KOODI = {n: i for i, n in enumerate(TYYPIT)}
LAJIT = ['aukea', 'levahdysalue', 'parkki', 'laavu']
EI = 1e9


# ---- rasteriapurit ----------------------------------------------------------------------------
def mem(ruutu, tyyppi=gdal.GDT_Byte):
    ds = gdal.GetDriverByName('MEM').Create('', ruutu.nx, ruutu.ny, 1, tyyppi)
    ds.SetGeoTransform(ruutu.gt)
    ds.SetProjection(srs().ExportToWkt())
    return ds


def geometriat(piirteet):
    for p in piirteet:
        g = p.get('geometry')
        if g:
            geom = ogr.CreateGeometryFromJson(json.dumps(g))
            if geom is not None:
                geom.FlattenTo2D()
                yield geom, p.get('properties') or {}


def polta(ds, geomit, arvo=1, kaikki=False):
    """Polttaa geometriat rasteriin. kaikki = True -> jokainen kosketettu pikseli (viivat)."""
    ajuri = ogr.GetDriverByName('Memory') or ogr.GetDriverByName('MEM')     # GDAL 3.11+: MEM
    v = ajuri.CreateDataSource('polta')
    taso = v.CreateLayer('t', srs(), ogr.wkbUnknown)
    maara, maar = 0, taso.GetLayerDefn()
    for g in geomit:
        f = ogr.Feature(maar)
        f.SetGeometry(g)
        taso.CreateFeature(f)
        maara += 1
    if maara:
        gdal.RasterizeLayer(ds, [1], taso, burn_values=[arvo], options=['ALL_TOUCHED=TRUE'] if kaikki else [])
    return maara


def etaisyys(ds, enint):
    """Etäisyys (m) lähimpään poltettuun pikseliin; kauempana kuin enint -> EI."""
    ulos = gdal.GetDriverByName('MEM').Create('', ds.RasterXSize, ds.RasterYSize, 1, gdal.GDT_Float32)
    ulos.SetGeoTransform(ds.GetGeoTransform())
    gdal.ComputeProximity(ds.GetRasterBand(1), ulos.GetRasterBand(1),
                          ['VALUES=1', 'DISTUNITS=GEO', 'MAXDIST=%d' % enint, 'NODATA=%d' % EI])
    return ulos.GetRasterBand(1).ReadAsArray()


def etaisyys_pisteissa(ruutu, geomit, enint, r, c, kaikki=False):
    ds = mem(ruutu)
    if not polta(ds, geomit, 1, kaikki):
        return np.full(len(r), EI, np.float32)
    return etaisyys(ds, enint)[r, c]


def lahin(xy, kohteet):
    """Lähimmän kohteen etäisyys ja indeksi jokaiselle pisteelle (n × 2, m × 2)."""
    n = len(xy)
    d, i = np.full(n, EI), np.full(n, -1, np.int64)
    if n == 0 or len(kohteet) == 0:
        return d, i
    for a in range(0, n, 20000):
        e = np.hypot(xy[a:a + 20000, None, 0] - kohteet[None, :, 0], xy[a:a + 20000, None, 1] - kohteet[None, :, 1])
        i[a:a + 20000] = e.argmin(1)
        d[a:a + 20000] = e.min(1)
    return d, i


def rajaa(taulu, b, vara=0.0):
    xy, nimet = taulu
    m = (xy[:, 0] >= b[0] - vara) & (xy[:, 0] < b[2] + vara) & (xy[:, 1] >= b[1] - vara) & (xy[:, 1] < b[3] + vara) if len(xy) else np.zeros(0, bool)
    return xy[m], [n for n, k in zip(nimet, m) if k]


# ---- horisontti -------------------------------------------------------------------------------
def horisontti(dsm, dem, r, c, pala=100000):
    """Horisonttikulma (astetta) 37 suuntaan. Silmä = maanpinta + 1,7 m, este = pintamalli 20–3000 m päässä."""
    n, ny, nx = len(r), dsm.shape[0], dsm.shape[1]
    ulos = np.empty((n, len(A.SUUNNAT)), np.float32)
    et = np.array(A.ETAISYYDET, np.float32)
    for a in range(0, n, pala):
        rr, cc = r[a:a + pala].astype(np.float32), c[a:a + pala].astype(np.float32)
        silma = dem[r[a:a + pala], c[a:a + pala]] + A.SILMA_M
        for j, suunta in enumerate(A.SUUNNAT):
            dc, dr = math.sin(math.radians(suunta)) / A.PIX, -math.cos(math.radians(suunta)) / A.PIX
            suurin = np.full(len(rr), -np.inf, np.float32)
            for d in et:
                ri, ci = np.rint(rr + dr * d).astype(np.int32), np.rint(cc + dc * d).astype(np.int32)
                ok = (ri >= 0) & (ri < ny) & (ci >= 0) & (ci < nx)
                h = dsm[np.where(ok, ri, 0), np.where(ok, ci, 0)]
                t = (h - silma) / d
                t[~ok | np.isnan(t)] = -np.inf
                np.maximum(suurin, t, out=suurin)
            ulos[a:a + pala, j] = np.degrees(np.arctan(suurin))
    return ulos


def sektori(hor):
    """Levein yhtenäinen sektori, jossa horisontti <= 3°. Palauttaa (leveys°, keskisuunta°, sektorin keskihorisontti°)."""
    n = hor.shape[0]
    ok = hor <= A.HORISONTTI_MAX
    askel = A.SUUNNAT[1] - A.SUUNNAT[0]
    jakso, paras, loppu = np.zeros(n, np.int32), np.zeros(n, np.int32), np.zeros(n, np.int32)
    for j in range(hor.shape[1]):
        jakso = (jakso + 1) * ok[:, j]
        parempi = jakso > paras
        paras[parempi], loppu[parempi] = jakso[parempi], j
    leveys = np.maximum(paras - 1, 0) * askel
    keski = A.SUUNNAT[0] + askel * (loppu - (paras - 1) / 2.0)
    summa = np.cumsum(np.concatenate([np.zeros((n, 1)), np.where(np.isfinite(hor), hor, -90.0)], 1), 1)
    i = np.arange(n)
    ka = np.where(paras > 0, (summa[i, loppu + 1] - summa[i, loppu + 1 - paras]) / np.maximum(paras, 1), np.nan)
    return leveys.astype(np.int32), np.where(paras > 0, keski, np.nan), ka


# ---- pihapiirit -------------------------------------------------------------------------------
def pihapalstalla(xy, palstat, rakennukset):
    """True pisteille, jotka ovat alle 2 ha:n palstalla, jolla on asuin- tai lomarakennus."""
    ulos = np.zeros(len(xy), bool)
    pg = [g for g, _ in geometriat(palstat)]
    pg = [g for g in pg if g.GetArea() < A.PIHA_PALSTA_MAX_M2]
    rg = [g for g, _ in geometriat(rakennukset)]
    if not pg or not rg or not len(xy):
        return ulos
    pe = np.array([g.GetEnvelope() for g in pg])       # x0, x1, y0, y1
    re = np.array([g.GetEnvelope() for g in rg])
    on_rak = {}
    for k, (x, y) in enumerate(xy):
        piste = ogr.Geometry(ogr.wkbPoint)
        piste.AddPoint_2D(float(x), float(y))
        for i in np.nonzero((pe[:, 0] <= x) & (pe[:, 1] >= x) & (pe[:, 2] <= y) & (pe[:, 3] >= y))[0]:
            if not pg[i].Contains(piste):
                continue
            if i not in on_rak:
                e = pe[i]
                lahella = np.nonzero((re[:, 0] <= e[1]) & (re[:, 1] >= e[0]) & (re[:, 2] <= e[3]) & (re[:, 3] >= e[2]))[0]
                on_rak[i] = any(pg[i].Intersects(rg[j]) for j in lahella)
            if on_rak[i]:
                ulos[k] = True
                break
    return ulos


# ---- pisteet ja harvennus ---------------------------------------------------------------------
def pisteyta(leveys, tyyppi, tie_m, laavu_m, kajo):
    p_sek = A.P_SEKTORI * np.clip(leveys / 180.0, 0, 1)
    p_auk = np.array([A.P_AUKEA[TYYPIT[t]] for t in tyyppi], np.float64)
    p_tie = A.P_TIE * np.clip((A.TIE_MAX_M - tie_m) / float(A.TIE_MAX_M - A.P_TIE_TAYSI_M), 0, 1)
    p_laa = A.P_LAAVU * np.clip((A.P_LAAVU_NOLLA_M - laavu_m) / float(A.P_LAAVU_NOLLA_M - A.P_LAAVU_TAYSI_M), 0, 1)
    p_kajo = viirs.kajopisteet(kajo)
    return p_sek, p_auk, p_tie, p_laa, p_kajo, p_sek + p_auk + p_tie + p_laa - p_kajo


def harvenna(xy, pisteet, pysahdys, laavut):
    """Palauttaa säilytettävien indeksit.

    1) pysähdyspaikan piste ohittaa aukean pisteen alle 150 m:n etäisyydellä
    2) laavun lähin piste säilyy aina
    3) muuten paras piste 500 m:n ruutua kohden
    """
    n = len(xy)
    if n == 0:
        return np.zeros(0, np.int64)
    elossa = np.ones(n, bool)
    if pysahdys.any() and (~pysahdys).any():
        d, _ = lahin(xy[~pysahdys], xy[pysahdys])
        elossa[np.nonzero(~pysahdys)[0][d < A.OHITUS_M]] = False
    idx = np.nonzero(elossa)[0]
    suojattu = np.zeros(n, bool)
    if len(laavut) and len(idx):
        d, i = lahin(laavut, xy[idx])
        suojattu[idx[i[d <= A.LAAVU_SAILYY_M]]] = True
    solu = np.floor(xy[idx] / A.HARVENNUS_M).astype(np.int64)
    jarj = np.lexsort((~pysahdys[idx], -pisteet[idx], solu[:, 1], solu[:, 0]))
    s = solu[jarj]
    eka = np.ones(len(jarj), bool)
    eka[1:] = (s[1:, 0] != s[:-1, 0]) | (s[1:, 1] != s[:-1, 1])
    pida = np.zeros(n, bool)
    pida[idx[jarj[eka]]] = True
    pida |= suojattu
    return np.nonzero(pida)[0]


# ---- ruutu ------------------------------------------------------------------------------------
def laske_ruutu(ruutu, L, alue=None):
    """Laskee ruudun. L = aineistot.Lahteet (tai vastaava), alue = ogr-geometria, jonka sisältä pisteet otetaan.

    Palauttaa (piirteet, tilasto). Piirteiden koordinaatit ovat ETRS-TM35FIN-tasossa (x, y).
    """
    t0 = time.time()
    til = {'ruutu': ruutu.tunnus}
    dem = L.dem(ruutu)
    vmi = L.puusto(ruutu)
    metsa = vmi < A.VMI_EI_TULOSTA
    puu = np.where(metsa, vmi, 0).astype(np.float32) * A.VMI_YKSIKKO_M
    dsm = dem + puu

    # -- avoimet alueet --------------------------------------------------------------------------
    tds = mem(ruutu)
    for nimi in ('muu', 'suo', 'pelto', 'vesi'):
        for kok, (rooli, _) in A.MTK.items():
            if rooli == nimi:
                polta(tds, (g for g, _ in geometriat(L.mtk(ruutu, kok))), KOODI[nimi])
    tyyppi = tds.GetRasterBand(1).ReadAsArray()
    hakkuu = metsa & (puu < A.HAKKUU_MAX_PITUUS_M) & (tyyppi == 0)
    tyyppi[hakkuu] = KOODI['hakkuu']
    del hakkuu, vmi, metsa
    ads = mem(ruutu)
    ads.GetRasterBand(1).WriteArray((tyyppi > 0).astype(np.uint8))
    gdal.SieveFilter(ads.GetRasterBand(1), None, ads.GetRasterBand(1), int(A.AUKEA_MIN_HA * 10000 / (A.PIX * A.PIX)), 4)
    auki = ads.GetRasterBand(1).ReadAsArray().astype(bool)
    tyyppi[~auki] = 0
    tyyppi[auki & (tyyppi == 0)] = KOODI['hakkuu']       # siivouksen täyttämät pienet kolot
    vesi = tyyppi == KOODI['vesi']

    # -- ehdokkaat: aukean eteläreuna 50 m välein ------------------------------------------------
    y = ruutu.ydin
    lisa = A.YDIN_LISA_M
    r0, c0 = ruutu.rc(y[0] - lisa, y[3] + lisa)
    r1, c1 = ruutu.rc(y[2] + lisa, y[1] - lisa)
    r0, c0, r1, c1 = max(int(r0), 0), max(int(c0), 0), min(int(r1), ruutu.ny - 1), min(int(c1), ruutu.nx)
    reuna = auki[r0:r1, c0:c1] & ~auki[r0 + 1:r1 + 1, c0:c1]       # avoin pikseli, jonka eteläpuoli ei ole avoin
    er, ec = np.nonzero(reuna)
    er, ec = er + r0, ec + c0
    askel = A.REUNA_VALI_M // A.PIX
    m = ((ruutu.x0 // A.PIX + ec) % askel) == 0
    er, ec = er[m], ec[m]
    et = tyyppi[er, ec]
    er = np.where(et == KOODI['vesi'], er + 1, er)                 # vesistön reunalla seistään rannalla
    del reuna
    til['reunapisteet'] = int(len(er))

    # -- pysähdyspaikat: pisteet 100 m säteeltä --------------------------------------------------
    P = L.pisteet()
    yb = (y[0] - lisa, y[1] - lisa, y[2] + lisa, y[3] + lisa)
    paikat, pnimet, plajit = [], [], []
    for laji, avain in ((1, 'levahdys'), (2, 'parkki'), (3, 'laavu')):
        xy, nimet = rajaa(P[avain], yb)
        paikat.append(xy)
        pnimet += nimet
        plajit += [laji] * len(xy)
    paikat = np.concatenate(paikat) if paikat else np.zeros((0, 2))
    plajit = np.array(plajit, np.int8)
    til['pysahdyspaikat'] = int(len(paikat))
    k = int(A.PYSAHDYS_SADE_M // A.PYSAHDYS_HILA_M)
    oy, ox = np.mgrid[-k:k + 1, -k:k + 1] * A.PYSAHDYS_HILA_M
    sis = np.hypot(ox, oy) <= A.PYSAHDYS_SADE_M
    ox, oy = ox[sis].astype(np.float64), oy[sis].astype(np.float64)
    sx = (paikat[:, None, 0] + ox[None, :]).ravel()
    sy = (paikat[:, None, 1] + oy[None, :]).ravel()
    spaikka = np.repeat(np.arange(len(paikat)), len(ox))
    sr, sc = ruutu.rc(sx, sy)
    ok = (sr >= 0) & (sr < ruutu.ny) & (sc >= 0) & (sc < ruutu.nx)
    sr, sc, spaikka, sx, sy = sr[ok], sc[ok], spaikka[ok], sx[ok], sy[ok]
    ok = ~vesi[sr, sc]
    sr, sc, spaikka, sx, sy = sr[ok], sc[ok], spaikka[ok], sx[ok], sy[ok]

    # -- yhteinen pistetaulu ---------------------------------------------------------------------
    ne = len(er)
    r = np.concatenate([er, sr]).astype(np.int64)
    c = np.concatenate([ec, sc]).astype(np.int64)
    ex, ey = ruutu.xy(er, ec)
    x, yk = np.concatenate([ex, sx]), np.concatenate([ey, sy])
    laji = np.concatenate([np.zeros(ne, np.int8), plajit[spaikka]])
    paikka = np.concatenate([np.full(ne, -1, np.int64), spaikka])
    typ = np.concatenate([et, tyyppi[sr, sc]])
    del auki, vesi

    def karsi(pida, nimi):
        nonlocal r, c, x, yk, laji, paikka, typ
        til[nimi] = int(len(r) - pida.sum())
        r, c, x, yk, laji, paikka, typ = r[pida], c[pida], x[pida], yk[pida], laji[pida], paikka[pida], typ[pida]
        return pida

    karsi(np.isfinite(dem[r, c]), 'ei_korkeutta')

    # tie <= 300 m ja taajaman ulkopuolella (vain aukean reunapisteet)
    tiet = L.mtk(ruutu, 'tieviiva')
    ds = mem(ruutu)
    polta(ds, (g for g, _ in geometriat(tiet)), 1, True)
    tie_et = etaisyys(ds, 1000)
    tie_m = tie_et[r, c]
    del tie_et
    ds = mem(ruutu)
    polta(ds, (g for g, _ in geometriat(L.mtk(ruutu, 'taajaanrakennettualue'))))
    taajama = ds.GetRasterBand(1).ReadAsArray()[r, c] > 0
    pida = karsi((laji > 0) | ((tie_m <= A.TIE_MAX_M) & ~taajama), 'tie_tai_taajama')
    tie_m = tie_m[pida]

    # poissulku: lentokenttä + 1,5 km; varasto-, kaatopaikka- ja urheilualueet >= 1 ha + 300 m; paikallinen yövalo
    pois = np.zeros(len(r), bool)
    lk = [g for kok, (rooli, _) in A.MTK.items() if rooli == 'lentokentta' for g, _ in geometriat(L.mtk(ruutu, kok))]
    pois |= etaisyys_pisteissa(ruutu, lk, A.LENTOKENTTA_M, r, c) <= A.LENTOKENTTA_M
    al = [g for kok, (rooli, _) in A.MTK.items() if rooli == 'alue' for g, _ in geometriat(L.mtk(ruutu, kok))
          if g.GetArea() >= A.ALUE_MIN_M2]
    pois |= etaisyys_pisteissa(ruutu, al, A.ALUE_M, r, c) <= A.ALUE_M
    valo, kajo, vgt = L.valo()
    vr = np.clip(np.floor((vgt[3] - yk) / -vgt[5]).astype(np.int64), 0, valo.shape[0] - 1)
    vc = np.clip(np.floor((x - vgt[0]) / vgt[1]).astype(np.int64), 0, valo.shape[1] - 1)
    pida = karsi(~pois, 'poissulkualue')
    tie_m, vr, vc = tie_m[pida], vr[pida], vc[pida]
    pida = karsi(valo[vr, vc] <= A.VIIRS_MAX, 'yovalo')
    tie_m, vr, vc = tie_m[pida], vr[pida], vc[pida]
    til['horisonttiin'] = int(len(r))

    # -- horisontti ja sektori -------------------------------------------------------------------
    hor = horisontti(dsm, dem, r, c)
    lev, suunta, hka = sektori(hor)
    del hor
    hyv = lev >= A.SEKTORI_MIN
    # pysähdyspaikalle paras kohta: levein sektori, sitten matalin horisontti, sitten lähin
    valitse = hyv & (laji == 0)
    si = np.nonzero(hyv & (laji > 0))[0]
    if len(si):
        dp = np.hypot(x[si] - paikat[paikka[si], 0], yk[si] - paikat[paikka[si], 1])
        j = np.lexsort((dp, hka[si], -lev[si], paikka[si]))
        eka = np.ones(len(j), bool)
        eka[1:] = paikka[si][j][1:] != paikka[si][j][:-1]
        valitse[si[j[eka]]] = True
    til['sektori_hylatty'] = int(((laji == 0) & ~hyv).sum())
    pida = karsi(valitse, 'horisontti')
    tie_m, vr, vc, lev, suunta, hka = tie_m[pida], vr[pida], vc[pida], lev[pida], suunta[pida], hka[pida]
    xy = np.column_stack([x, yk])

    # -- pysäköinti, laavut, pihapiirit ----------------------------------------------------------
    laavut, lnimet = rajaa(P['laavu'], ruutu.bbox)
    parkit = np.concatenate([rajaa(P[a], ruutu.bbox)[0] for a in ('parkki', 'parkki_digiroad', 'levahdys')])
    laavu_m, laavu_i = lahin(xy, laavut)
    parkki_m, _ = lahin(xy, parkit)
    rakennukset = L.mtk(ruutu, 'rakennus')
    rak_m = etaisyys_pisteissa(ruutu, (g for g, _ in geometriat(rakennukset)), A.PIHA_RAKENNUS_M + 50, r, c)
    epaily = np.nonzero((rak_m < A.PIHA_RAKENNUS_M) & (np.minimum(laavu_m, parkki_m) > A.PIHA_VAPAUTUS_M))[0]
    piha = np.zeros(len(r), bool)
    til['palstalohkot'] = 0
    if len(epaily):
        B = A.PALSTA_LOHKO_M
        lohkot = np.unique(np.floor(xy[epaily] / B).astype(np.int64), axis=0)
        til['palstalohkot'] = int(len(lohkot))
        for lx, ly in lohkot:
            omat = epaily[(np.floor(xy[epaily, 0] / B) == lx) & (np.floor(xy[epaily, 1] / B) == ly)]
            piha[omat] = pihapalstalla(xy[omat], L.palstat(int(lx) * B, int(ly) * B), rakennukset)
    pida = karsi(~piha, 'pihapiiri')
    tie_m, vr, vc, lev, suunta, hka = tie_m[pida], vr[pida], vc[pida], lev[pida], suunta[pida], hka[pida]
    laavu_m, laavu_i, parkki_m, xy = laavu_m[pida], laavu_i[pida], parkki_m[pida], xy[pida]
    til['pysahdys_hyvaksytty'] = int((laji > 0).sum())

    # -- huomautukset ja pisteet -----------------------------------------------------------------
    valaistu_m = etaisyys_pisteissa(ruutu, (g for g, _ in geometriat(L.digiroad_viivat(ruutu, 'valaistu'))), A.KATUVALO_M, r, c, True)
    talvi_m = etaisyys_pisteissa(ruutu, (g for g, _ in geometriat(L.digiroad_viivat(ruutu, 'talvihoito'))), A.TALVIHOITO_M, r, c, True)
    kajo_p, valo_p = kajo[vr, vc], valo[vr, vc]
    p_sek, p_auk, p_tie, p_laa, p_kajo, pist = pisteyta(lev, typ, tie_m, laavu_m, kajo_p)
    til['ennen_harvennusta'] = int(len(r))

    # -- harvennus ja rajaus ytimeen -------------------------------------------------------------
    pida = harvenna(xy, pist, laji > 0, laavut)
    ytimessa = (xy[pida, 0] >= y[0]) & (xy[pida, 0] < y[2]) & (xy[pida, 1] >= y[1]) & (xy[pida, 1] < y[3])
    pida = pida[ytimessa]
    piirteet = []
    for i in pida:
        if alue is not None:
            pt = ogr.Geometry(ogr.wkbPoint)
            pt.AddPoint_2D(float(xy[i, 0]), float(xy[i, 1]))
            if not alue.Contains(pt):
                continue
        on_laavu = laavu_m[i] <= A.LAAVU_LAHELLA_M
        piirteet.append({'x': round(float(xy[i, 0]), 1), 'y': round(float(xy[i, 1]), 1), 'properties': {
            'id': 'kp_%d_%d' % (round(xy[i, 0]), round(xy[i, 1])),
            'lahde': LAJIT[laji[i]],
            'nimi': pnimet[paikka[i]] if paikka[i] >= 0 else '',
            'aukea': TYYPIT[typ[i]],
            'sektori': int(lev[i]),
            'suunta': round(float(suunta[i]), 1),
            'horisontti': round(float(hka[i]), 2),
            'tie_m': int(round(tie_m[i])) if tie_m[i] < EI else None,
            'tieyhteys': 'talvihoidettu' if talvi_m[i] <= A.TALVIHOITO_M else 'ei_tietoa',
            'katuvalo': int(valaistu_m[i] <= A.KATUVALO_M),
            'pysakointi': int(parkki_m[i] <= A.PYSAKOINTI_M),
            'laavu_m': int(round(laavu_m[i])) if on_laavu else None,
            'laavu_nimi': lnimet[laavu_i[i]] if on_laavu else '',
            'viirs': round(float(valo_p[i]), 2),
            'kajo': round(float(kajo_p[i]), 1),
            'p_sektori': round(float(p_sek[i]), 1), 'p_aukea': round(float(p_auk[i]), 1), 'p_tie': round(float(p_tie[i]), 1),
            'p_laavu': round(float(p_laa[i]), 1), 'p_kajo': round(float(p_kajo[i]), 1),
            'pisteet': round(float(pist[i]), 1),
            'ruutu': ruutu.tunnus,
        }})
    til['ehdokkaat'] = len(piirteet)
    til['pisteet_70'] = sum(1 for p in piirteet if p['properties']['pisteet'] >= 70)
    til['pysahdys_tuloksessa'] = sum(1 for p in piirteet if p['properties']['lahde'] != 'aukea')
    til['kesto_s'] = round(time.time() - t0, 1)
    return piirteet, til
