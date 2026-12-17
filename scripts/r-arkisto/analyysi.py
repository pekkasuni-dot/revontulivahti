#!/usr/bin/env python3
"""Päätös 166: kaksi vastausavainta R-luvusta ja niiden vertailu.

(A) jyrkkä raja: tunti "näkyy", jos R >= aseman heikkojen revontulien kynnys jossain tunnin 10 s näytteessä
    (HAN 63, MUO 75, KEV 55, muut oletus 60; van de Kamp ym. 2026).
(B) liukuva käyrä P(näkyy | R) kameroiden kalibroidusta vihreästä kirkkaudesta (557,7 nm): osuus minuuteista,
    joilla vihreä >= RAJA_R (oletus 2300 R ~ heikot revontulet maaseudun taivaalla), logistinen sovitus ln R:n
    funktiona (yläraja pmax vapaa), erikseen ennen ja jälkeen klo 05 MLT. Tunnin arvo = P(tunnin suurin R).

Lähteet (CC BY 4.0): R-arkisto Zenodo doi 10.5281/zenodo.19051454, kamerakirkkaus doi 10.5281/zenodo.19365681,
Kp GFZ Potsdam (CC BY 4.0). Raakadata EI repoon: skripti lukee hakemiston, johon ajo.sh on purkanut tiedostot.

Käyttö: python3 analyysi.py <datahakemisto> <tuloshakemisto>
"""
import json, math, os, subprocess, sys, time
import numpy as np
import pandas as pd
from scipy.optimize import minimize

T0 = time.time()
DATA, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
RAJA_R = float(os.environ.get('RAJA_R', 2300))      # vihreän kirkkauden raja, Rayleigh
RAJA_ALT = [2700, 1000]                              # herkkyystarkastelu
KYNNYS = {'HAN': 63, 'MUO': 75, 'KEV': 55}           # julkaisun heikkojen kynnykset (50 % esiintyvyys)
KYNNYS_OLETUS = 60
AAMU_MLT = 5.0
AURINKO_PIMEA = -6.0                                 # sama raja kuin sovelluksen SUN_DARK_DEG
KAMERAT = ['KIL', 'ABK', 'SOD']
KAYRA_ASEMAT = os.environ.get('KAYRA_ASEMAT', 'KIL ABK').split()                        # SOD:n kirkkaudesta puuttuu taustan vähennys -> vain vertailuun
NOLLA_KATKO_H = 12
KUUTON = bool(os.environ.get('KUUTON'))                # käyrän sovitus vain kuuttomista minuuteista
TUNNIT = os.environ.get('TUNNIT')                    # polku: tuntirivit CSV:ksi (ei repoon)


def log(*a):
    print(f'[{time.time() - T0:6.0f} s]', *a, flush=True)


def otsake(polku):
    h, n = {}, 0
    with open(polku, encoding='latin-1') as f:
        for rivi in f:
            if not rivi.startswith('#'):
                break
            n += 1
            if ':' in rivi:
                k, v = rivi[1:].split(':', 1)
                h[k.strip()] = v.strip()
    return h, n


def epoch_s(df):
    t = pd.to_datetime(dict(year=df.Y, month=df.M, day=df.D, hour=df.h, minute=df.m, second=df.s))
    return (t.values.astype('datetime64[s]').astype(np.int64))


def pura(nimi):
    """Purkaa <nimi>.7z:n tarvittaessa (levytila: CSV poistetaan luennan jälkeen, ks. POISTA)."""
    p = os.path.join(DATA, nimi + '.csv')
    z = os.path.join(DATA, nimi + '.7z')
    if not os.path.exists(p) and os.path.exists(z):
        subprocess.run(['7z', 'x', '-y', '-o' + DATA, z], check=True, stdout=subprocess.DEVNULL)
    return p


POISTA = os.environ.get('POISTA') == '1'


def on_data(nimi):
    return any(os.path.exists(os.path.join(DATA, nimi + e)) for e in ('.csv', '.7z'))


def lue_r(asema):
    """R tasavälisenä 10 s ruudukkona: (alku_s, float32-taulukko, otsake, laatutiedot)."""
    p = pura(f'R_{asema}')
    h, n = otsake(p)
    df = pd.read_csv(p, skiprows=n, header=None, names=['Y', 'M', 'D', 'h', 'm', 's', 'R'], engine='pyarrow',
                     dtype={'Y': 'int16', 'M': 'int8', 'D': 'int8', 'h': 'int8', 'm': 'int8', 's': 'int8', 'R': 'float32'})
    t = epoch_s(df.iloc[[0, -1]])
    alku, loppu = int(t[0]), int(t[1])
    r = df.R.to_numpy(np.float32).copy()
    tasavali = (loppu - alku) // 10 + 1 == len(r)
    if not tasavali:  # varapolku: sijoitetaan aikaleiman mukaan
        ts = epoch_s(df)
        r2 = np.full((loppu - alku) // 10 + 1, np.nan, np.float32)
        r2[(ts - alku) // 10] = r
        r = r2
    laatu = dict(rivit=int(len(df)), tasavali=bool(tasavali), alku=str(np.datetime64(alku, 's')),
                 loppu=str(np.datetime64(loppu, 's')), nan=int(np.isnan(r).sum()), nolla=int((r == 0).sum()),
                 negatiivinen=int((r < 0).sum()), p50=float(np.nanmedian(r)), p99=float(np.nanpercentile(r, 99)))
    del df
    if POISTA:
        os.remove(p)
    r[r < 0] = np.nan
    # Katkot: arkistossa ei ole NaN-arvoja, mutta pitkät yhtäjaksoiset nollat ovat todennäköisesti mittauskatkoja
    # (melunpoisto voi nollata myös hiljaisen hetken, siksi vain >= NOLLA_KATKO_H tunnin jaksot).
    z = np.concatenate([[0], (r == 0).astype(np.int8), [0]])
    d = np.diff(z)
    alut, loput = np.flatnonzero(d == 1), np.flatnonzero(d == -1)
    pitkat = (loput - alut) >= NOLLA_KATKO_H * 360
    for a0, l0 in zip(alut[pitkat], loput[pitkat]):
        r[a0:l0] = np.nan
    laatu['nolla_katkot'] = int(pitkat.sum())
    laatu['nolla_katko_osuus'] = round(float((loput[pitkat] - alut[pitkat]).sum() / len(r)), 4)
    return alku, r, h, laatu


def aurinko_korkeus(ts, lat, lon):
    """Auringon korkeus asteina (NOAA:n likikaava, tarkkuus ~0,5 deg riittää -6 deg rajaan)."""
    d = ts / 86400.0 - 10957.5  # päiviä J2000:sta
    g = np.radians((357.529 + 0.98560028 * d) % 360)
    q = (280.459 + 0.98564736 * d) % 360
    L = np.radians((q + 1.915 * np.sin(g) + 0.020 * np.sin(2 * g)) % 360)
    e = np.radians(23.439 - 0.00000036 * d)
    ra = np.arctan2(np.cos(e) * np.sin(L), np.cos(L))
    dec = np.arcsin(np.sin(e) * np.sin(L))
    gmst = (18.697374558 + 24.06570982441908 * d) % 24
    ha = np.radians(gmst * 15 + lon) - ra
    la = math.radians(lat)
    return np.degrees(np.arcsin(np.sin(la) * np.sin(dec) + math.cos(la) * np.cos(dec) * np.cos(ha)))


def kuu(ts, lat, lon):
    """Kuun korkeus (astetta) ja valaistu osuus, sama kaava kuin aurora-core.js moonPos."""
    r = math.pi / 180
    d = ts / 86400.0 - 10957.5
    L, M, F = r * (218.316 + 13.176396 * d), r * (134.963 + 13.064993 * d), r * (93.272 + 13.229350 * d)
    l, b, e = L + r * 6.289 * np.sin(M), r * 5.128 * np.sin(F), r * 23.4397
    ra = np.arctan2(np.sin(l) * math.cos(e) - np.tan(b) * math.sin(e), np.cos(l))
    dec = np.arcsin(np.sin(b) * math.cos(e) + np.cos(b) * math.sin(e) * np.sin(l))
    H = r * (280.16 + 360.9856235 * d + lon) - ra
    alt = np.arcsin(math.sin(r * lat) * np.sin(dec) + math.cos(r * lat) * np.cos(dec) * np.cos(H))
    g = r * (357.529 + 0.98560028 * d)
    Ls = 280.459 + 0.98564736 * d + 1.915 * np.sin(g) + 0.020 * np.sin(2 * g)
    dl = ((l / r - Ls) % 360 + 360) % 360
    return alt / r, (1 - np.cos(np.arccos(np.cos(b) * np.cos(dl * r)))) / 2


def mlt(ts, glon):
    """Magneettinen paikallisaika, likiarvo Fennoskandialle: MLT ~ paikallinen aurinkoaika + 1 h
    (magneettinen keskiyö ~21.30 UT Kilpisjärvellä). Tarkkuus ~0,5 h riittää ilta/aamu-jakoon."""
    return ((ts % 86400) / 3600.0 + glon / 15.0 + 1.0) % 24


def logistinen(x, x50, s, pmax):
    return pmax / (1 + np.exp(-(x - x50) / s))


def sovita(lnr, y):
    """Suurimman uskottavuuden logistinen sovitus (binomi), syöte koottuna hienoihin ln R -luokkiin."""
    reunat = np.linspace(-1, 8.5, 381)
    i = np.clip(np.digitize(lnr, reunat) - 1, 0, len(reunat) - 2)
    n = np.bincount(i, minlength=len(reunat) - 1).astype(float)
    k = np.bincount(i, weights=y.astype(float), minlength=len(reunat) - 1)
    x = (reunat[:-1] + reunat[1:]) / 2
    m = n > 0
    x, n, k = x[m], n[m], k[m]

    def nll(p):
        x50, ls, lp = p
        pr = np.clip(logistinen(x, x50, math.exp(ls), 1 / (1 + math.exp(-lp))), 1e-9, 1 - 1e-9)
        return -(k * np.log(pr) + (n - k) * np.log(1 - pr)).sum()
    best = None
    for x0 in (3.5, 4.5, 5.5):
        r = minimize(nll, [x0, math.log(0.5), 2.0], method='Nelder-Mead', options=dict(maxiter=4000, xatol=1e-4, fatol=1e-3))
        if best is None or r.fun < best.fun:
            best = r
    x50, ls, lp = best.x
    return dict(R50=round(math.exp(x50), 1), leveys_ln=round(math.exp(ls), 3), pmax=round(1 / (1 + math.exp(-lp)), 3),
                n=int(n.sum()))


def kayra_arvo(f, R):
    return logistinen(np.log(np.maximum(R, 0.5)), math.log(f['R50']), f['leveys_ln'], f['pmax'])


LUOKAT = [0, 5, 10, 15, 20, 30, 40, 50, 60, 75, 100, 130, 170, 220, 300, 400, 550, 800, 1200, 5000]


def luokittain(R, y):
    out = []
    for a, b in zip(LUOKAT[:-1], LUOKAT[1:]):
        m = (R >= a) & (R < b)
        n = int(m.sum())
        out.append(dict(R=f'{a}-{b}', n=n, osuus=round(float(y[m].mean()), 3) if n >= 30 else None))
    return out


# ---------- 1. Kamerat -> liukuva käyrä (B) ----------
kamera_min = []
kamera_h = []
asemat = {}
r_cache = {}
for a in KAMERAT:
    if not on_data(f'I_{a}_Green') or not on_data(f'R_{a}'):
        log('puuttuu', a)
        continue
    p = pura(f'I_{a}_Green')
    h, n = otsake(p)
    df = pd.read_csv(p, skiprows=n, header=None, names=['Y', 'M', 'D', 'h', 'm', 's', 'I'], engine='pyarrow')
    ts = epoch_s(df)
    I = df.I.to_numpy(np.float64)
    mi = ts // 60
    g = pd.DataFrame(dict(mi=mi, I=I)).groupby('mi').I.median()
    mins = g.index.to_numpy(np.int64) * 60
    Im = g.to_numpy()
    alku, r, hr, laatu = lue_r(a)
    r_cache[a] = (alku, r, hr, laatu)
    j = (mins - alku) // 10
    ok = (j >= 0) & (j + 6 <= len(r))
    Rm = np.full(len(mins), np.nan)
    Rm[ok] = np.nanmean(np.stack([r[j[ok] + q] for q in range(6)]), axis=0)
    glat, glon = float(hr['GEO latitude (deg)']), float(hr['GEO longitude (deg)'])
    if glon > 180:
        glon -= 360
    tausta = None
    if a == 'SOD':  # SOD:n kirkkaudesta EI ole vähennetty taustaa (Zenodo-kuvaus): vähennetään yön 5. persentiili
        yo = (mins - 12 * 3600) // 86400
        q5 = pd.Series(Im).groupby(yo).transform(lambda s: s.quantile(0.05)).to_numpy()
        tausta = float(np.nanmedian(q5))
        Im = Im - q5
    Im = np.maximum(Im, 0)
    m = np.isfinite(Rm) & np.isfinite(Im)
    if KUUTON:  # vain kuuttomat minuutit (kuu laskenut tai alle 25 % valaistu): kuunvalo nostaa kirkkautta lähellä 1000 R:ää
        malt, mill = kuu(mins.astype(float), glat, glon)
        m &= (malt < 0) | (mill < 0.25)
    kamera_min.append(pd.DataFrame(dict(asema=a, t=mins[m], R=Rm[m], I=Im[m], mlt=mlt(mins[m], glon))))
    # Tuntiavain (17.12.2026): näkyikö jokin kuuton kameraminuutti tunnissa >= RAJA_R, vs. tunnin suurin 10 s R samalla tavalla
    # kuin tuntiriveissä (alla, kattavuus >= 80 %). Minuuttikäyrä tunnin suurimmalla R:llä yliarvioi (10 s huippu > minuutin R).
    a0 = alku - alku % 3600
    rr = np.concatenate([np.full((alku - a0) // 10, np.nan, np.float32), r])
    nh = len(rr) // 360
    Hh = rr[:nh * 360].reshape(nh, 360)
    hk = np.isfinite(Hh).mean(axis=1) >= 0.8
    hRmax = np.nanmax(np.where(np.isfinite(Hh), Hh, -1), axis=1)
    hi = (mins[m] - a0) // 3600
    okh = (hi >= 0) & (hi < nh)
    cnt = np.bincount(hi[okh], minlength=nh)
    yes = np.bincount(hi[okh], weights=(Im[m][okh] >= RAJA_R).astype(float), minlength=nh)
    sel = hk & (cnt >= 45)
    th0 = a0 + np.arange(nh)[sel] * 3600
    kamera_h.append(pd.DataFrame(dict(asema=a, t=th0, R=hRmax[sel].astype(float), y=yes[sel] > 0, mlt=mlt(th0 + 1800, glon))))
    asemat[a] = dict(glat=glat, glon=glon, maglat=float(hr.get('MAG latitude (deg)', 'nan')), kamera_minuutit=int(m.sum()),
                     kamera_jakso=f"{np.datetime64(int(mins[0]), 's')} - {np.datetime64(int(mins[-1]), 's')}",
                     sod_tausta_mediaani_R=tausta, r_laatu=laatu)
    log(a, 'kameraminuutteja', int(m.sum()))
    del df

K = pd.concat(kamera_min, ignore_index=True)
K['aamu'] = (K.mlt >= AAMU_MLT) & (K.mlt < 12)
tulos = dict(asetukset=dict(RAJA_R=RAJA_R, kuuton=KUUTON, kynnys=KYNNYS, kynnys_oletus=KYNNYS_OLETUS, aamu_mlt=AAMU_MLT,
                            aurinko_pimea=AURINKO_PIMEA), asemat=asemat, kayrat={}, luokittain={}, herkkyys={})


def kayra_ryhma(nimi, d, raja=RAJA_R):
    y = (d.I.to_numpy() >= raja)
    lnr = np.log(np.maximum(d.R.to_numpy(), 0.5))
    f = sovita(lnr, y)
    f['P_R60'] = round(float(kayra_arvo(f, 60)), 3)
    f['P_R100'] = round(float(kayra_arvo(f, 100)), 3)
    f['P_R30'] = round(float(kayra_arvo(f, 30)), 3)
    log('käyrä', nimi, raja, f)
    return f, y


ryhmat = {'kaikki': K, 'ilta': K[~K.aamu], 'aamu': K[K.aamu]}
for a in K.asema.unique():
    ryhmat[a] = K[K.asema == a]
    ryhmat[a + '_ilta'] = K[(K.asema == a) & ~K.aamu]
    ryhmat[a + '_aamu'] = K[(K.asema == a) & K.aamu]
for nimi, d in ryhmat.items():
    if len(d) < 1000:
        continue
    f, y = kayra_ryhma(nimi, d)
    tulos['kayrat'][nimi] = f
    if nimi in ('kaikki', 'ilta', 'aamu', 'KIL', 'ABK', 'SOD'):
        tulos['luokittain'][nimi] = luokittain(d.R.to_numpy(), y)

KB = K[K.asema.isin(KAYRA_ASEMAT)]
for nimi, d in (('B', KB), ('B_ilta', KB[~KB.aamu]), ('B_aamu', KB[KB.aamu])):
    f, y = kayra_ryhma(nimi, d)
    tulos['kayrat'][nimi] = f
    tulos['luokittain'][nimi] = luokittain(d.R.to_numpy(), y)
KH = pd.concat(kamera_h, ignore_index=True)
KH['aamu'] = (KH.mlt >= AAMU_MLT) & (KH.mlt < 12)
KHB = KH[KH.asema.isin(KAYRA_ASEMAT)]
for nimi, d in (('Bh', KHB), ('Bh_ilta', KHB[~KHB.aamu]), ('Bh_aamu', KHB[KHB.aamu])):
    f = sovita(np.log(np.maximum(d.R.to_numpy(), 0.5)), d.y.to_numpy())
    tulos['kayrat'][nimi] = f
    tulos['luokittain'][nimi] = luokittain(d.R.to_numpy(), d.y.to_numpy())
    log('tuntikäyrä', nimi, f)
for raja in RAJA_ALT:
    tulos['herkkyys'][str(raja)] = kayra_ryhma('B', KB, raja)[0]
KAYRA_ILTA, KAYRA_AAMU = tulos['kayrat']['B_ilta'], tulos['kayrat']['B_aamu']
if os.environ.get('VAIN_KAYRAT'):  # vain käyrät (esim. RAJA_R=1000, päätös 17.12.2026): tuntirivit lasketaan valmiista R:stä
    with open(os.path.join(OUT, 'tulokset.json'), 'w') as f:
        json.dump(tulos, f, ensure_ascii=False, indent=1)
    log('valmis (vain käyrät)')
    sys.exit(0)

# ---------- 2. Tuntivertailu A vs. B asemittain ----------
asema_lista = os.environ.get('ASEMAT', 'KIL ABK SOD MUO KEV HAN').split()


def kp_sarja():
    p = os.path.join(DATA, 'Kp_ap_since_1932.txt')
    if not os.path.exists(p):
        return None
    rows = []
    with open(p) as f:
        for l in f:
            if l.startswith('#'):
                continue
            s = l.split()
            if len(s) >= 8:
                rows.append((int(s[0]), int(s[1]), int(s[2]), float(s[3]), float(s[7])))
    d = pd.DataFrame(rows, columns=['Y', 'M', 'D', 'hh', 'Kp'])
    d = d[(d.Y >= 2000) & (d.Kp >= 0)]  # -1 = puuttuva (tuoreimmat jaksot)
    t = pd.to_datetime(dict(year=d.Y, month=d.M, day=d.D)).values.astype('datetime64[s]').astype(np.int64) + (d.hh * 3600).astype(np.int64).to_numpy()
    return pd.Series(d.Kp.to_numpy(), index=t)


kp = kp_sarja()
tulos['tunnit'] = {}
tulos['kp'] = {}
for a in asema_lista:
    if a in r_cache:
        alku, r, hr, laatu = r_cache.pop(a)
    elif on_data(f'R_{a}'):
        alku, r, hr, laatu = lue_r(a)
    else:
        log('ei R-dataa', a)
        continue
    glat, glon = float(hr['GEO latitude (deg)']), float(hr['GEO longitude (deg)'])
    if glon > 180:
        glon -= 360
    a0 = alku - alku % 3600
    pad = (alku - a0) // 10
    rr = np.concatenate([np.full(pad, np.nan, np.float32), r])
    nh = len(rr) // 360
    H = rr[:nh * 360].reshape(nh, 360)
    kattavuus = np.isfinite(H).mean(axis=1)
    Rmax = np.nanmax(np.where(np.isfinite(H), H, -1), axis=1)
    th = a0 + np.arange(nh) * 3600
    alt = aurinko_korkeus(th + 1800, glat, glon)
    m = (kattavuus >= 0.8) & (alt < AURINKO_PIMEA)
    th, Rmax = th[m], Rmax[m].astype(float)
    kyn = KYNNYS.get(a, KYNNYS_OLETUS)
    A = Rmax >= kyn
    aamu = (mlt(th + 1800, glon) >= AAMU_MLT) & (mlt(th + 1800, glon) < 12)
    B = np.where(aamu, kayra_arvo(KAYRA_AAMU, Rmax), kayra_arvo(KAYRA_ILTA, Rmax))
    B1 = kayra_arvo(tulos['kayrat']['B'], Rmax)
    o = dict(glat=glat, glon=glon, maglat=float(hr.get('MAG latitude (deg)', 'nan')), kynnys=kyn, laatu=laatu,
             pimeat_tunnit=int(m.sum()), A_osuus=round(float(A.mean()), 4), B_keskiarvo=round(float(B.mean()), 4),
             B_ilman_mlt_jakoa=round(float(B1.mean()), 4), korrelaatio=round(float(np.corrcoef(A, B)[0, 1]), 3),
             B_kun_A1=round(float(B[A].mean()), 3) if A.any() else None,
             B_kun_A0=round(float(B[~A].mean()), 3),
             osuus_B_yli_05_kun_A0=round(float((B[~A] >= 0.5).mean()), 4),
             osuus_B_alle_05_kun_A1=round(float((B[A] < 0.5).mean()), 4) if A.any() else None,
             aamu_A=round(float(A[aamu].mean()), 4), aamu_B=round(float(B[aamu].mean()), 4),
             ilta_A=round(float(A[~aamu].mean()), 4), ilta_B=round(float(B[~aamu].mean()), 4))
    tulos['tunnit'][a] = o
    log('tunnit', a, o)
    if kp is not None:
        blk = th - th % (3 * 3600)
        kpv = kp.reindex(blk).to_numpy()
        if TUNNIT:  # tuntirivit sovitukseen (sovitus.mjs laskee niille sovelluksen arvion aurora-core.js:llä)
            paiva = th - th % 86400
            kpmax = pd.Series(kp.to_numpy(), index=kp.index - kp.index % 86400).groupby(level=0).max().reindex(paiva).to_numpy()
            pd.DataFrame(dict(asema=a, lat=glat, lon=glon, t=th, kp=kpv, kpmax=kpmax, A=A.astype(int), B=np.round(B, 4),
                              R=np.round(Rmax, 1), aamu=aamu.astype(int))).dropna().to_csv(
                TUNNIT, mode='a', header=not os.path.exists(TUNNIT), index=False)
        rows = []
        for k0 in range(0, 9):
            mm = (kpv >= k0 - 0.34) & (kpv < k0 + 0.66)
            if mm.sum() >= 50:
                rows.append(dict(Kp=k0, n=int(mm.sum()), A=round(float(A[mm].mean()), 3), B=round(float(B[mm].mean()), 3)))
        tulos['kp'][a] = rows
    del r, rr, H

with open(os.path.join(OUT, 'tulokset.json'), 'w') as f:
    json.dump(tulos, f, ensure_ascii=False, indent=1)
log('valmis')
