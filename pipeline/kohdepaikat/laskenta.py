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
from aineistot import srs, tm35_wgs

loki = logging.getLogger('kohdepaikat')

# Aukean tyypit rasterissa; suurempi voittaa päällekkäin.
TYYPIT = ['', 'hakkuu', 'tunturi', 'muu', 'niitty', 'suo', 'pelto', 'vesi']
KOODI = {n: i for i, n in enumerate(TYYPIT)}
# Vientikenttien tekstit ovat samat kuin QGIS-viennissä (sovellus lukee nämä).
AUKEA_NIMI = {'': '-', 'hakkuu': 'hakkuuaukio', 'tunturi': 'tunturi', 'muu': 'muu avoin alue', 'niitty': 'niitty',
              'suo': 'avosuo', 'pelto': 'pelto', 'vesi': 'vesistö'}
LAJIT = ['aukean reuna', 'levähdysalue', 'parkkipaikka', 'laavu', 'näköalapaikka']
L_NAKOALA = 4
TIE_TALVI = 'Talvihoidettu tie'
TIE_MUU = 'Yksityistie tai metsäautotie – aurauksesta ei tietoa'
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
    xy, nimet = taulu[0], taulu[1]
    m = (xy[:, 0] >= b[0] - vara) & (xy[:, 0] < b[2] + vara) & (xy[:, 1] >= b[1] - vara) & (xy[:, 1] < b[3] + vara) if len(xy) else np.zeros(0, bool)
    return xy[m], [n for n, k in zip(nimet, m) if k]


# ---- horisontti -------------------------------------------------------------------------------
def horisontti(dsm, dem, r, c, suunnat=None, pala=100000):
    """Horisonttikulma (astetta) annettuihin suuntiin (oletus 37 suuntaa −90…+90°).

    Silmä = maanpinta + 1,7 m, este = pintamalli 20–3000 m päässä.
    """
    suunnat = A.SUUNNAT if suunnat is None else suunnat
    n, ny, nx = len(r), dsm.shape[0], dsm.shape[1]
    ulos = np.empty((n, len(suunnat)), np.float32)
    et = np.array(A.ETAISYYDET, np.float32)
    for a in range(0, n, pala):
        rr, cc = r[a:a + pala].astype(np.float32), c[a:a + pala].astype(np.float32)
        silma = dem[r[a:a + pala], c[a:a + pala]] + A.SILMA_M
        for j, suunta in enumerate(suunnat):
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


def sektori(hor, suunnat=None, keha=False):
    """Levein yhtenäinen sektori, jossa horisontti <= HORISONTTI_MAX.

    Leveys = (pisin yhtenäinen avoin jakso − 1) × 5°. keha = True: suunnat kattavat koko kehän ja jakso saa
    jatkua 355° -> 0° yli (täysin avoin kehä = 360°, keskisuunta 0).
    Palauttaa (leveys°, keskisuunta° 0–360 myötäpäivään pohjoisesta, sektorin keskihorisontti°).
    """
    suunnat = A.SUUNNAT if suunnat is None else suunnat
    n, m = hor.shape
    askel = suunnat[1] - suunnat[0]
    h = np.where(np.isfinite(hor), hor, -90.0)
    if keha:
        h = np.concatenate([h, h], 1)
    ok = h <= A.HORISONTTI_MAX
    jakso, paras, loppu = np.zeros(n, np.int32), np.zeros(n, np.int32), np.zeros(n, np.int32)
    for j in range(h.shape[1]):
        jakso = np.minimum((jakso + 1) * ok[:, j], m)
        parempi = jakso > paras
        paras[parempi], loppu[parempi] = jakso[parempi], j
    leveys = np.maximum(paras - 1, 0) * askel
    keski = (suunnat[0] + askel * (loppu - (paras - 1) / 2.0)) % 360.0
    if keha:
        taysi = paras >= m
        leveys[taysi], keski[taysi] = 360, 0.0
    summa = np.cumsum(np.concatenate([np.zeros((n, 1)), h], 1), 1)
    i = np.arange(n)
    ka = np.where(paras > 0, (summa[i, loppu + 1] - summa[i, loppu + 1 - paras]) / np.maximum(paras, 1), np.nan)
    return leveys.astype(np.int32), np.where(paras > 0, keski, np.nan), ka


def pohjoisessa(x, y):
    """True pisteille leveyspiirin POHJOINEN_LEV pohjoispuolella (päätös 118: sektori mihin suuntaan tahansa)."""
    x, y = np.asarray(x, np.float64), np.asarray(y, np.float64)
    if not len(x):
        return np.zeros(0, bool)
    kulmat = tm35_wgs([(x.min(), y.min()), (x.max(), y.min()), (x.min(), y.max()), (x.max(), y.max())])
    lat = [k[1] for k in kulmat]
    if max(lat) < A.POHJOINEN_LEV:
        return np.zeros(len(x), bool)
    if min(lat) >= A.POHJOINEN_LEV:
        return np.ones(len(x), bool)
    return np.array([p[1] for p in tm35_wgs(list(zip(x.tolist(), y.tolist())))]) >= A.POHJOINEN_LEV


def aukean_tyyppi(tyyppi, r, c):
    """Aukean tyyppi pisteelle: lähin aukea pisteen pohjoispuolelta (0–70 m), muuten lähin aukea 50 m:n säteeltä."""
    ny, nx = tyyppi.shape
    ulos = np.zeros(len(r), tyyppi.dtype)
    for k in range(0, int(A.AUKEA_POHJOINEN_M // A.PIX) + 1):
        rr = np.clip(r - k, 0, ny - 1)
        t = tyyppi[rr, c]
        ulos = np.where((ulos == 0) & (r - k >= 0), t, ulos)
    k = int(A.AUKEA_LAHIN_M // A.PIX)
    dy, dx = np.mgrid[-k:k + 1, -k:k + 1]
    d = np.hypot(dx, dy).ravel()
    for j in np.argsort(d, kind='stable'):
        if d[j] * A.PIX > A.AUKEA_LAHIN_M or not (ulos == 0).any():
            break
        rr, cc = r + dy.ravel()[j], c + dx.ravel()[j]
        ok = (rr >= 0) & (rr < ny) & (cc >= 0) & (cc < nx)
        t = tyyppi[np.where(ok, rr, 0), np.where(ok, cc, 0)]
        ulos = np.where((ulos == 0) & ok, t, ulos)
    return ulos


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
    """Seulontapisteet QGIS-laskennan v3 mukaan. Palauttaa osat ja summan (kokonaisluku, alaraja 0)."""
    p_sek = A.P_SEKTORI * np.clip((np.asarray(leveys, np.float64) - A.P_SEKTORI_NOLLA) / A.P_SEKTORI_VALI, 0, 1)
    p_auk = A.P_AUKEA * np.array([A.AUKEA_KERROIN[TYYPIT[t]] for t in tyyppi], np.float64)
    p_tie = A.P_TIE * np.clip(1 - np.asarray(tie_m, np.float64) / A.TIE_MAX_M, 0, 1)
    laavu_m = np.asarray(laavu_m, np.float64)
    p_laa = np.zeros(len(laavu_m))
    for raja, p in sorted(A.P_LAAVU, reverse=True):
        p_laa[laavu_m <= raja] = p
    p_kajo = viirs.kajopisteet(kajo)
    summa = np.maximum(np.floor(p_sek + p_auk + p_tie + p_laa - p_kajo + 0.5), 0)
    return p_sek, p_auk, p_tie, p_laa, p_kajo, summa


def harvenna(xy, pisteet, pysahdys, laavut):
    """Palauttaa säilytettävien indeksit (QGIS v3).

    1) pysähdyspaikat säilyvät aina ja poistavat aukean reunan pisteet 150 m:n säteeltä
    2) jäljelle jäävistä reunapisteistä paras 500 m:n ruutua kohden
    3) lisäksi jokaisen laavun lähin reunapiste, jos se on enintään 500 m:n päässä
    """
    n = len(xy)
    if n == 0:
        return np.zeros(0, np.int64)
    elossa = ~pysahdys
    if pysahdys.any() and (~pysahdys).any():
        d, _ = lahin(xy[~pysahdys], xy[pysahdys])
        elossa[np.nonzero(~pysahdys)[0][d < A.OHITUS_M]] = False
    idx = np.nonzero(elossa)[0]
    pida = pysahdys.copy()
    if len(idx):
        if len(laavut):
            d, i = lahin(laavut, xy[idx])
            pida[idx[i[d <= A.LAAVU_SAILYY_M]]] = True
        solu = np.floor(xy[idx] / A.HARVENNUS_M).astype(np.int64)
        jarj = np.lexsort((-pisteet[idx], solu[:, 1], solu[:, 0]))
        s = solu[jarj]
        eka = np.ones(len(jarj), bool)
        eka[1:] = (s[1:, 0] != s[:-1, 0]) | (s[1:, 1] != s[:-1, 1])
        pida[idx[jarj[eka]]] = True
    return np.nonzero(pida)[0]


# ---- ruutu ------------------------------------------------------------------------------------
def laske_ruutu(ruutu, L, alue=None, seuraa=None):
    """Laskee ruudun. L = aineistot.Lahteet (tai vastaava), alue = ogr-geometria, jonka sisältä pisteet otetaan.

    seuraa = [(nimi, x, y), ...]: tunnetut paikat, joille kirjataan tilastoon (til['seuraa']) maaston tiedot ja
    300 m:n säteellä olevien ehdokkaiden määrä jokaisen karsintavaiheen jälkeen (miksi paikka ei löytynyt).
    Palauttaa (piirteet, tilasto). Piirteiden koordinaatit ovat ETRS-TM35FIN-tasossa (x, y).
    """
    t0 = time.time()
    til = {'ruutu': ruutu.tunnus}
    seur = [(nimi, sx_, sy_) for nimi, sx_, sy_ in (seuraa or [])
            if ruutu.ydin[0] <= sx_ < ruutu.ydin[2] and ruutu.ydin[1] <= sy_ < ruutu.ydin[3]]
    til['seuraa'] = {nimi: {} for nimi, _, _ in seur}

    def kirjaa(vaihe, px, py):
        for nimi, sx_, sy_ in seur:
            til['seuraa'][nimi][vaihe] = int((np.hypot(np.asarray(px) - sx_, np.asarray(py) - sy_) <= 300).sum())
    dem = L.dem(ruutu)
    vmi = L.puusto(ruutu)
    metsa = vmi < A.VMI_EI_TULOSTA
    puu = np.where(metsa, vmi, 0).astype(np.float32) * A.VMI_YKSIKKO_M
    dsm = dem + puu

    # -- avoimet alueet --------------------------------------------------------------------------
    tds = mem(ruutu)
    for nimi in ('muu', 'niitty', 'suo', 'pelto', 'vesi'):
        for kok, (rooli, _) in A.MTK.items():
            if rooli == nimi:
                polta(tds, (g for g, _ in geometriat(L.mtk(ruutu, kok))), KOODI[nimi])
    tyyppi = tds.GetRasterBand(1).ReadAsArray()
    # puuton metsämaa (keskipituus < 2 m) on aukea: tunturipaljakka yli 400 m:n korkeudessa, muuten hakkuuaukio
    hakkuu = metsa & (puu < A.HAKKUU_MAX_PITUUS_M) & (tyyppi == 0)
    korkea = np.nan_to_num(dem, nan=0.0) > A.TUNTURI_MIN_KORKEUS_M
    tyyppi[hakkuu & ~korkea] = KOODI['hakkuu']
    tyyppi[hakkuu & korkea] = KOODI['tunturi']
    for nimi, sx_, sy_ in seur:
        rr, cc = (int(v) for v in ruutu.rc(sx_, sy_))
        ik = (slice(max(rr - 10, 0), rr + 11), slice(max(cc - 10, 0), cc + 11))        # 200 × 200 m
        til['seuraa'][nimi].update({
            'korkeus_m': round(float(dem[rr, cc]), 1), 'metsamaata': bool(metsa[rr, cc]),
            'puusto_m': round(float(puu[rr, cc]), 1), 'puusto_alle_2m_osuus_200m': round(float((metsa[ik] & (puu[ik] < A.HAKKUU_MAX_PITUUS_M)).mean()), 2),
            'aukean_tyyppi': TYYPIT[int(tyyppi[rr, cc])]})
    del hakkuu, korkea, vmi, metsa
    ads = mem(ruutu)
    ads.GetRasterBand(1).WriteArray((tyyppi > 0).astype(np.uint8))
    gdal.SieveFilter(ads.GetRasterBand(1), None, ads.GetRasterBand(1), int(A.AUKEA_MIN_HA * 10000 / (A.PIX * A.PIX)), 4)
    auki = ads.GetRasterBand(1).ReadAsArray().astype(bool)
    tyyppi[~auki] = 0
    tyyppi[auki & (tyyppi == 0)] = KOODI['hakkuu']       # siivouksen täyttämät pienet kolot
    vesi = tyyppi == KOODI['vesi']
    for nimi, sx_, sy_ in seur:
        rr, cc = (int(v) for v in ruutu.rc(sx_, sy_))
        til['seuraa'][nimi]['aukeaa_200m_osuus'] = round(float(auki[max(rr - 10, 0):rr + 11, max(cc - 10, 0):cc + 11].mean()), 2)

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
    kirjaa('reunapisteet', *ruutu.xy(er, ec))

    # -- pysähdyspaikat: pisteet 100 m säteeltä --------------------------------------------------
    P = L.pisteet()
    yb = (y[0] - lisa, y[1] - lisa, y[2] + lisa, y[3] + lisa)
    paikat, pnimet, plajit = [], [], []
    plahde = []                                                    # vientikentän lahde teksti paikoittain
    tyhja = (np.zeros((0, 2)), [])
    for laji, avain in ((1, 'levahdys'), (2, 'parkki'), (3, 'laavu'), (L_NAKOALA, 'nakoala')):
        taulu = P.get(avain, tyhja)
        xy, nimet = rajaa(taulu, yb)
        if len(taulu) > 2:                                         # laavun alatyyppi: laavu / kota / tulipaikka / katos
            plahde += rajaa((taulu[0], taulu[2]), yb)[1]
        else:
            plahde += [LAJIT[laji]] * len(xy)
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
    typ = aukean_tyyppi(tyyppi, r, c)
    del auki, vesi, et

    def karsi(pida, nimi):
        nonlocal r, c, x, yk, laji, paikka, typ
        til[nimi] = int(len(r) - pida.sum())
        r, c, x, yk, laji, paikka, typ = r[pida], c[pida], x[pida], yk[pida], laji[pida], paikka[pida], typ[pida]
        kirjaa(nimi, x, yk)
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
    # pysähdyspaikoilta ei vaadita tietä, paitsi näköalapaikoilta (päätös 118: kuten levähdysalueet, tie <= 300 m)
    pida = karsi(((laji > 0) & (laji != L_NAKOALA)) | ((laji == L_NAKOALA) & (tie_m <= A.NAKOALA_TIE_MAX_M))
                 | ((laji == 0) & (tie_m <= A.TIE_MAX_M) & ~taajama), 'tie_tai_taajama')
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
    # etelässä 37 suuntaa −90…+90° pohjoisesta; leveyspiirin 68° N pohjoispuolella koko kehä (72 suuntaa)
    poh = pohjoisessa(x, yk)
    til['pohjoisen_saanto'] = int(poh.sum())
    lev, suunta, hka = np.zeros(len(r), np.int32), np.full(len(r), np.nan), np.full(len(r), np.nan)
    for maski, suunnat, keha in ((~poh, A.SUUNNAT, False), (poh, A.SUUNNAT_KEHA, True)):
        if maski.any():
            hor = horisontti(dsm, dem, r[maski], c[maski], suunnat)
            lev[maski], suunta[maski], hka[maski] = sektori(hor, suunnat, keha)
            del hor
    hyv = lev >= A.SEKTORI_MIN
    # pysähdyspaikalle paras kohta 100 m:n säteeltä: levein sektori, tasatilanteessa lähin
    valitse = hyv & (laji == 0)
    si = np.nonzero(hyv & (laji > 0))[0]
    if len(si):
        dp = np.hypot(x[si] - paikat[paikka[si], 0], yk[si] - paikat[paikka[si], 1])
        j = np.lexsort((dp, -lev[si], paikka[si]))
        eka = np.ones(len(j), bool)
        eka[1:] = paikka[si][j][1:] != paikka[si][j][:-1]
        valitse[si[j[eka]]] = True
    til['sektori_hylatty'] = int(((laji == 0) & ~hyv).sum())
    pida = karsi(valitse, 'horisontti')
    tie_m, vr, vc, lev, suunta, hka, poh = tie_m[pida], vr[pida], vc[pida], lev[pida], suunta[pida], hka[pida], poh[pida]
    xy = np.column_stack([x, yk])

    # -- pysäköinti, laavut, pihapiirit ----------------------------------------------------------
    laavut, lnimet = rajaa(P['laavu'], ruutu.bbox)
    parkit = np.concatenate([rajaa(P[a], ruutu.bbox)[0] for a in ('parkki', 'parkki_digiroad', 'levahdys')])
    laavu_m, laavu_i = lahin(xy, laavut)
    parkki_m, _ = lahin(xy, parkit)
    rakennukset = L.mtk(ruutu, 'rakennus')
    rak_m = etaisyys_pisteissa(ruutu, (g for g, _ in geometriat(rakennukset)), A.ASUNTO_MAX_M, r, c)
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
    tie_m, vr, vc, lev, suunta, hka, poh = tie_m[pida], vr[pida], vc[pida], lev[pida], suunta[pida], hka[pida], poh[pida]
    laavu_m, laavu_i, parkki_m, xy, rak_m = laavu_m[pida], laavu_i[pida], parkki_m[pida], xy[pida], rak_m[pida]
    til['pysahdys_hyvaksytty'] = int((laji > 0).sum())

    # -- huomautukset ja pisteet -----------------------------------------------------------------
    valaistu_m = etaisyys_pisteissa(ruutu, (g for g, _ in geometriat(L.digiroad_viivat(ruutu, 'valaistu'))), A.KATUVALO_M, r, c, True)
    talvi_m = etaisyys_pisteissa(ruutu, (g for g, _ in geometriat(L.digiroad_viivat(ruutu, 'talvihoito'))), A.TALVIHOITO_M, r, c, True)
    kajo_p, valo_p = kajo[vr, vc], valo[vr, vc]
    p_sek, p_auk, p_tie, p_laa, p_kajo, pist = pisteyta(lev, typ, tie_m, laavu_m, kajo_p)
    talvitie = (talvi_m <= A.TALVIHOITO_M) & (talvi_m <= tie_m + A.TALVIHOITO_LISA_M)
    til['ennen_harvennusta'] = int(len(r))

    # -- harvennus ja rajaus ytimeen -------------------------------------------------------------
    pida = harvenna(xy, pist, laji > 0, laavut)
    ytimessa = (xy[pida, 0] >= y[0]) & (xy[pida, 0] < y[2]) & (xy[pida, 1] >= y[1]) & (xy[pida, 1] < y[3])
    pida = pida[ytimessa]
    kirjaa('harvennus', xy[pida, 0], xy[pida, 1])
    for nimi, sx_, sy_ in seur:
        til['seuraa'][nimi]['lahin_m'] = int(round(np.hypot(xy[pida, 0] - sx_, xy[pida, 1] - sy_).min())) if len(pida) else None
    piirteet = []
    for i in pida:
        if alue is not None:
            pt = ogr.Geometry(ogr.wkbPoint)
            pt.AddPoint_2D(float(xy[i, 0]), float(xy[i, 1]))
            if not alue.Contains(pt):
                continue
        on_laavu = laavu_m[i] <= A.LAAVU_LAHELLA_M
        ei = A.EI_LOYDY_M
        piirteet.append({'x': round(float(xy[i, 0]), 1), 'y': round(float(xy[i, 1]), 1), 'properties': {
            # sovelluksen lukemat kentät (samat nimet ja tekstit kuin QGIS-viennissä)
            'pisteet': int(pist[i]),
            'lahde': plahde[paikka[i]] if paikka[i] >= 0 else LAJIT[0],
            'nimi': pnimet[paikka[i]] if paikka[i] >= 0 else '',
            'sektori_deg': int(lev[i]),
            'sektori_suunta': int(round(float(suunta[i]))) % 360,
            'aukea': AUKEA_NIMI[TYYPIT[typ[i]]],
            'tie_m': int(round(min(tie_m[i], ei))),
            'tieyhteys': TIE_TALVI if talvitie[i] else TIE_MUU,
            'talvitie': int(talvitie[i]),
            'laavu_m': int(round(min(laavu_m[i], ei))),
            'pysakointi_m': int(round(min(parkki_m[i], ei))),
            'asunto_m': int(round(min(rak_m[i], A.ASUNTO_MAX_M))),
            'katuvaloalue': int(valaistu_m[i] <= A.KATUVALO_M),
            'kajo': round(float(kajo_p[i]), 1),
            'kajo_vahennys': int(p_kajo[i]),
            # tarkistuskentät (jäävät pois sovelluksen tiedostosta, ks. aja.py SOVELLUS_KENTAT)
            'id': 'kp_%d_%d' % (round(xy[i, 0]), round(xy[i, 1])),
            'laavu_nimi': lnimet[laavu_i[i]] if on_laavu else '',
            'horisontti': round(float(hka[i]), 2),
            'viirs': round(float(valo_p[i]), 2),
            'p_sektori': round(float(p_sek[i]), 1), 'p_aukea': round(float(p_auk[i]), 1), 'p_tie': round(float(p_tie[i]), 1),
            'p_laavu': round(float(p_laa[i]), 1),
            'pohjoinen': int(poh[i]),
            'ruutu': ruutu.tunnus,
        }})
    til['ehdokkaat'] = len(piirteet)
    til['pisteet_70'] = sum(1 for p in piirteet if p['properties']['pisteet'] >= 70)
    til['pysahdys_tuloksessa'] = sum(1 for p in piirteet if p['properties']['lahde'] != LAJIT[0])
    til['talvitie'] = sum(p['properties']['talvitie'] for p in piirteet)
    til['kesto_s'] = round(time.time() - t0, 1)
    return piirteet, til
