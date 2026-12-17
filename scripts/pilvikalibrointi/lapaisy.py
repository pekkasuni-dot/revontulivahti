#!/usr/bin/env python3
"""Pilvien läpäisykerroin havainnoista (päätös 167 jatko, Pekka 16.12.2026).

Kysymys: kun revontulia on (magnetometrien R-luku, pilvistä riippumaton), kuinka usein kamera näkee ne havaitun pilvisyyden
mukaan? Läpäisy T(okta) = havaitut näkymiset / odotetut näkymiset selkeän taivaan käyrällä (epäsuora vakiointi: eri
pilvisyysluokissa R:n jakauma saa olla erilainen).

- Kamera: vihreä 557,7 nm, Zenodo doi 10.5281/zenodo.19365681 (CC BY 4.0), KIL ja SOD. "Näkyy" = jokin tunnin minuutti >= RAJA_R.
- R: Zenodo doi 10.5281/zenodo.19051454 (CC BY 4.0), tunnin suurin 10 s arvo.
- Pilvisyys: Ilmatieteen laitos n_man (fmi-pilvisyys.py), tunnin alun ja lopun havaintojen keskiarvo.
- Kp: GFZ Potsdam (CC BY 4.0) -> tuntiriveille (loppuvertailu tehdään sovelluksen omalla koodilla, kokonaisuus.mjs).

Käyttö: python3 lapaisy.py <datahakemisto> <pilvet.csv> <tulos.json> [tunnit.csv]
"""
import json, math, os, subprocess, sys, time
import numpy as np
import pandas as pd
from scipy.optimize import minimize

T0 = time.time()
DATA, PILVET, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
TUNNIT = sys.argv[4] if len(sys.argv) > 4 else None
RAJA_R = 2300.0
AAMU_MLT = 5.0
PCLEAR_MIN = 0.2            # päätulos: tunnit, joilla selkeällä taivaalla näkyisi vähintään 20 %:n todennäköisyydellä
BOOT = int(os.environ.get('BOOT', 200))
POISTA = os.environ.get('POISTA') == '1'   # levytila Actionsissa: puretut CSV:t pois luennan jälkeen
FIT_MIN = int(os.environ.get('FIT_MIN', 200))   # vähin tuntimäärä selkeän taivaan käyrän sovitukseen
ASEMAT = ['KIL', 'SOD']
rng = np.random.default_rng(1)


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


def pura(nimi):
    p, z = os.path.join(DATA, nimi + '.csv'), os.path.join(DATA, nimi + '.7z')
    if not os.path.exists(p) and os.path.exists(z):
        subprocess.run(['7z', 'x', '-y', '-o' + DATA, z], check=True, stdout=subprocess.DEVNULL)
    return p


def epoch_s(df):
    t = pd.to_datetime(dict(year=df.Y, month=df.M, day=df.D, hour=df.h, minute=df.m, second=df.s))
    return t.values.astype('datetime64[s]').astype(np.int64)


def aurinko(ts, lat, lon):
    d = ts / 86400.0 - 10957.5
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
    """Sama kaava kuin aurora-core.js moonPos: (korkeus astetta, valaistu osuus)."""
    r = math.pi / 180
    d = ts / 86400.0 - 10957.5
    L, M, F = r * (218.316 + 13.176396 * d), r * (134.963 + 13.064993 * d), r * (93.272 + 13.229350 * d)
    l, b, e = L + r * 6.289 * np.sin(M), r * 5.128 * np.sin(F), r * 23.4397
    ra = np.arctan2(np.sin(l) * math.cos(e) - np.tan(b) * math.sin(e), np.cos(l))
    dec = np.arcsin(np.sin(b) * math.cos(e) + np.cos(b) * math.sin(e) * np.sin(l))
    H = r * (280.16 + 360.9856235 * d + lon) - ra
    alt = np.arcsin(math.sin(r * lat) * np.sin(dec) + math.cos(r * lat) * np.cos(dec) * np.cos(H))
    g = r * (357.529 + 0.98560028 * d)
    q = 280.459 + 0.98564736 * d
    Ls = q + 1.915 * np.sin(g) + 0.020 * np.sin(2 * g)
    dl = ((l / r - Ls) % 360 + 360) % 360
    elong = np.arccos(np.cos(b) * np.cos(dl * r))
    return alt / r, (1 - np.cos(elong)) / 2


def lue_kamera(a):
    p = pura(f'I_{a}_Green')
    h, n = otsake(p)
    df = pd.read_csv(p, skiprows=n, header=None, names=['Y', 'M', 'D', 'h', 'm', 's', 'I'], engine='pyarrow')
    ts = epoch_s(df)
    g = pd.DataFrame(dict(mi=ts // 60, I=df.I.to_numpy(np.float64))).groupby('mi').I.median()
    del df
    if POISTA:
        os.remove(p)
    mins = g.index.to_numpy(np.int64) * 60
    Im = g.to_numpy()
    if a == 'SOD':   # sama taustan vähennys kuin scripts/r-arkisto/analyysi.py (yön 5. persentiili)
        yo = (mins - 12 * 3600) // 86400
        Im = Im - pd.Series(Im).groupby(yo).transform(lambda s: s.quantile(0.05)).to_numpy()
    return mins, np.maximum(Im, 0)


def lue_r(a):
    p = pura(f'R_{a}')
    h, n = otsake(p)
    df = pd.read_csv(p, skiprows=n, header=None, names=['Y', 'M', 'D', 'h', 'm', 's', 'R'], engine='pyarrow',
                     dtype={'Y': 'int16', 'M': 'int8', 'D': 'int8', 'h': 'int8', 'm': 'int8', 's': 'int8', 'R': 'float32'})
    t = epoch_s(df.iloc[[0, -1]])
    alku = int(t[0])
    r = df.R.to_numpy(np.float32).copy()
    if (int(t[1]) - alku) // 10 + 1 != len(r):
        ts = epoch_s(df)
        r2 = np.full((int(t[1]) - alku) // 10 + 1, np.nan, np.float32)
        r2[(ts - alku) // 10] = r
        r = r2
    del df
    if POISTA:
        os.remove(p)
    r[r < 0] = np.nan
    z = np.concatenate([[0], (r == 0).astype(np.int8), [0]])
    d = np.diff(z)
    for a0, l0 in zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1)):
        if l0 - a0 >= 12 * 360:
            r[a0:l0] = np.nan
    glat, glon = float(h['GEO latitude (deg)']), float(h['GEO longitude (deg)'])
    return alku, r, glat, (glon - 360 if glon > 180 else glon)


def lue_kp(polku):
    rows = []
    with open(polku) as f:
        for s in f:
            if s.startswith('#') or not s.strip():
                continue
            p = s.split()
            t = dt_epoch(int(p[0]), int(p[1]), int(p[2]), float(p[3]))
            rows.append((t, float(p[7])))
    return pd.Series([k for _, k in rows], index=[t for t, _ in rows])


def dt_epoch(y, m, d, hh):
    return int(np.datetime64(f'{y:04d}-{m:02d}-{d:02d}', 's').astype(np.int64)) + int(hh * 3600)


# ---------- tuntirivit ----------
pil = pd.read_csv(PILVET)
kp = lue_kp(os.path.join(DATA, 'Kp_ap_since_1932.txt')) if os.path.exists(os.path.join(DATA, 'Kp_ap_since_1932.txt')) else None
H = []
for a in ASEMAT:
    mins, Im = lue_kamera(a)
    alku, r, glat, glon = lue_r(a)
    log(a, 'kameraminuutteja', len(mins))
    # Tunnit, joille kameraa >= 45 min.
    hr = mins // 3600
    d = pd.DataFrame(dict(h=hr, seen=Im >= RAJA_R, s1000=Im >= 1000, I=Im)).groupby('h').agg(n=('I', 'size'), seen=('seen', 'max'),
                                                                         seen1000=('s1000', 'max'),
                                                                         frac=('seen', 'mean'), Imax=('I', 'max'))
    d = d[d.n >= 45]
    hs = d.index.to_numpy(np.int64) * 3600
    j0 = (hs - alku) // 10
    ok = (j0 >= 0) & (j0 + 360 <= len(r))
    Rmax = np.full(len(hs), np.nan)
    blk = np.stack([r[j0[ok] + q] for q in range(360)])
    good = np.isfinite(blk).mean(axis=0) >= 0.8
    rm = np.nanmax(np.where(np.isfinite(blk), blk, -1), axis=0)
    rm[~good] = np.nan
    Rmax[ok] = rm
    mid = hs + 1800
    sun = aurinko(mid.astype(float), glat, glon)
    malt, mill = kuu(mid.astype(float), glat, glon)
    c = pil[pil.asema == a].set_index('t').okta
    o0 = c.reindex(hs).to_numpy(float)
    o1 = c.reindex(hs + 3600).to_numpy(float)
    mltv = ((mid % 86400) / 3600.0 + glon / 15.0 + 1.0) % 24
    kpv = kp.reindex((mid // 10800) * 10800).to_numpy(float) if kp is not None else np.full(len(hs), np.nan)
    H.append(pd.DataFrame(dict(asema=a, t=hs, lat=glat, lon=glon, n=d.n.to_numpy(), seen=d.seen.to_numpy().astype(int),
                               frac=d.frac.to_numpy(), seen1000=d.seen1000.to_numpy().astype(int), Imax=d.Imax.to_numpy(), Rmax=Rmax, sun=sun, moon=malt, moonill=mill, o0=o0, o1=o1,
                               mlt=mltv, kp=kpv)))
    del mins, Im, r, blk
H = pd.concat(H, ignore_index=True)
H = H[(H.sun < -6) & np.isfinite(H.Rmax)]
H['aamu'] = (H.mlt >= AAMU_MLT) & (H.mlt < 12)
H['okta'] = np.where((H.o0 <= 8) & (H.o1 <= 8), np.round((H.o0 + H.o1) / 2 + 1e-9), np.nan)   # .5 pyöristyy ylös
H['vakaa'] = H.o0 == H.o1
H['kuuton'] = (H.moon < 0) | (H.moonill < 0.25)
H['yo'] = (H.t - 12 * 3600) // 86400
log('pimeitä tunteja', len(H), 'pilvihavainnolla', int(H.okta.notna().sum()))
if TUNNIT:
    H.to_csv(TUNNIT, index=False)


# ---------- selkeän taivaan käyrä ja läpäisy ----------
def logistinen(x, x50, s, pmax):
    return pmax / (1 + np.exp(-(x - x50) / s))


def sovita(lnr, y):
    reunat = np.linspace(-1, 9, 201)
    i = np.clip(np.digitize(lnr, reunat) - 1, 0, len(reunat) - 2)
    n = np.bincount(i, minlength=len(reunat) - 1).astype(float)
    k = np.bincount(i, weights=y.astype(float), minlength=len(reunat) - 1)
    x = (reunat[:-1] + reunat[1:]) / 2
    m = n > 0
    x, n, k = x[m], n[m], k[m]

    def nll(p):
        pr = np.clip(logistinen(x, p[0], math.exp(p[1]), 1 / (1 + math.exp(-p[2]))), 1e-9, 1 - 1e-9)
        return -(k * np.log(pr) + (n - k) * np.log(1 - pr)).sum()
    best = None
    for x0 in (3.5, 4.5, 5.5):
        r = minimize(nll, [x0, math.log(0.5), 2.0], method='Nelder-Mead', options=dict(maxiter=4000, xatol=1e-4, fatol=1e-4))
        if best is None or r.fun < best.fun:
            best = r
    return best.x[0], math.exp(best.x[1]), 1 / (1 + math.exp(-best.x[2]))


def p_clear(d, sel_fit, col='seen'):
    """Selkeän taivaan todennäköisyys jokaiselle riville: käyrä asemittain ja ilta/aamu, sovitettu riveistä sel_fit."""
    p = np.full(len(d), np.nan)
    kayrat = {}
    for a in ASEMAT:
        for aamu in (False, True):
            f = sel_fit & (d.asema == a) & (d.aamu == aamu)
            m = (d.asema == a) & (d.aamu == aamu)
            if f.sum() < FIT_MIN:
                continue
            x50, s, pm = sovita(np.log(np.maximum(d.Rmax[f].to_numpy(), 0.5)), d[col][f].to_numpy())
            kayrat[f'{a}_{"aamu" if aamu else "ilta"}'] = dict(R50=round(math.exp(x50), 1), leveys=round(s, 3), pmax=round(pm, 3),
                                                               n=int(f.sum()))
            p[m.to_numpy()] = logistinen(np.log(np.maximum(d.Rmax[m].to_numpy(), 0.5)), x50, s, pm)
    return p, kayrat


def lapaisy(d, pc, maski, col='seen'):
    out = []
    for k in range(9):
        m = maski & (d.okta == k)
        e = pc[m.to_numpy()].sum()
        o = d[col][m].sum()
        out.append(dict(okta=k, tunteja=int(m.sum()), havaittu=round(float(o), 1), odotettu=round(float(e), 1),
                        T=round(float(o / e), 3) if e >= 5 else None))
    return out


def ajo(nimi, d, fit_mask=None, pmin=PCLEAR_MIN, boot=True, col='seen'):
    fit = (d.okta == 0) if fit_mask is None else fit_mask
    pc, kayrat = p_clear(d, fit, col)
    pc_s, _ = p_clear(d, fit) if col != 'seen' else (pc, None)   # rajaus aina tunnin näkymisen käyrästä
    mk = pd.Series(pc_s >= pmin, index=d.index) & d.okta.notna()
    res = dict(kayrat=kayrat, T=lapaisy(d, pc, mk, col))
    if boot and BOOT:
        yot = d.yo.unique()
        TT = []
        for b in range(BOOT):
            valitut = rng.choice(yot, len(yot))
            cnt = pd.Series(valitut).value_counts()
            w = d.yo.map(cnt).fillna(0).to_numpy()
            dd = d.loc[np.repeat(d.index.to_numpy(), w.astype(int))].reset_index(drop=True)
            pc_b, _ = p_clear(dd, dd.okta == 0)
            mkb = pd.Series(pc_b >= pmin) & dd.okta.notna()
            TT.append([x['T'] if x['T'] is not None else np.nan for x in lapaisy(dd, pc_b, mkb)])
        TT = np.array(TT, float)
        for k, x in enumerate(res['T']):
            v = TT[:, k][np.isfinite(TT[:, k])]
            x['T_95'] = [round(float(np.percentile(v, 2.5)), 3), round(float(np.percentile(v, 97.5)), 3)] if len(v) > 20 else None
    log(nimi, ' '.join(f"{x['okta']}:{x['T']}({x['tunteja']})" for x in res['T']), res['kayrat'])
    return res


tulos = dict(asetukset=dict(RAJA_R=RAJA_R, PCLEAR_MIN=PCLEAR_MIN, BOOT=BOOT, aamu_mlt=AAMU_MLT), aineisto={}, ajot={})
P = H[H.okta.notna()]
for a in ASEMAT:
    x = H[H.asema == a]
    tulos['aineisto'][a] = dict(pimeat_kameratunnit=int(len(x)), pilvihavainnolla=int(x.okta.notna().sum()),
                                okta_jakauma={int(k): int(v) for k, v in x.okta.value_counts().sort_index().items()},
                                jakso=[str(np.datetime64(int(x.t.min()), 's')), str(np.datetime64(int(x.t.max()), 's'))])
# Päätulos: kuuton (kuu laskenut tai alle 25 % valaistu), molemmat asemat.
K = P[P.kuuton]
tulos['ajot']['paa'] = ajo('pää (kuuton)', K)
tulos['ajot']['KIL'] = ajo('KIL', K[K.asema == 'KIL'], boot=False)
tulos['ajot']['SOD'] = ajo('SOD', K[K.asema == 'SOD'], boot=False)
tulos['ajot']['vakaa'] = ajo('vakaa pilvisyys', K[K.vakaa], boot=False)
tulos['ajot']['ilta'] = ajo('ilta', K[~K.aamu], boot=False)
tulos['ajot']['aamu'] = ajo('aamu', K[K.aamu], boot=False)
tulos['ajot']['kuu_mukana'] = ajo('kuu mukana', P, boot=False)
tulos['ajot']['pmin_0'] = ajo('kaikki tunnit (pmin 0)', K, pmin=0.0, boot=False)
tulos['ajot']['pmin_05'] = ajo('pmin 0,5', K, pmin=0.5, boot=False)
tulos['ajot']['minuutti'] = ajo('minuuttitaso (osuus minuuteista)', K, boot=False, col='frac')
tulos['ajot']['selkea_0_1'] = ajo('selkeä = okta 0–1', K, fit_mask=K.okta <= 1, boot=False)
# Minuuttiosuus (kuinka suuri osa tunnista näkyy) samalla vakioinnilla: osuus / selkeän taivaan osuus.
tulos['minuuttiosuus'] = [dict(okta=k, osuus=round(float(K.frac[K.okta == k].mean()), 4)) for k in range(9)]
# Kaksinkertaisen laskennan tarkistus: käyrä B (kaikki pilvisyydet) vs. vain selkeä.
pc_all, k_all = p_clear(K, K.okta.notna())
pc_cl, k_cl = p_clear(K, K.okta == 0)
tulos['b_kaikki_vs_selkea'] = dict(kaikki=k_all, selkea=k_cl,
                                   suhde_keskiarvo_pc_gt_02=round(float(np.nanmean(pc_all[pc_cl >= 0.2] / pc_cl[pc_cl >= 0.2])), 3))
with open(OUT, 'w') as f:
    json.dump(tulos, f, ensure_ascii=False, indent=1)
log('valmis')
