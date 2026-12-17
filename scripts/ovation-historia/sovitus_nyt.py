"""Nyt-välilehden sovitus: NOAA:n OVATION-arvo (%) -> kalibroitu mahdollisuus näkyä (avaimet A ja B, päätös 166).

Syötteet: r-arkisto-tunnit-haaran tunnit.csv.gz (asema, lat, lon, t = tunnin alku epoch-sekunteina, kp, kpmax,
A, B, R, aamu) ja historia.py:n ovation-historia.csv.gz (asema, t ISO, E). NOAA-vastine = a + b * E
(tarkistus_noaa.py). Sovitus: logistinen P(avain | ln(1 + NOAA%)), yläraja pmax vapaa, erikseen kaikki/ilta/aamu.
Vertailu: nykyinen sovellus käyttää NOAA%:ia suoraan todennäköisyytenä -> Brier-pisteet molemmille.
Ajo: python3 sovitus_nyt.py <tunnit.csv.gz> <ovation-historia.csv.gz> <tarkistus-noaa.json> <ulos.json>
"""
import json
import sys

import numpy as np
import pandas as pd
from scipy.optimize import minimize

tunnit, hist, tark, out = sys.argv[1:5]
MLTDIR = sys.argv[5] if len(sys.argv) > 5 else None   # asemat-mlt.mjs:n hakemisto: ilta/aamu sovelluksen MLT:llä
AAMU_MLT = 5.0
v = json.load(open(tark))['vaihtoehdot']['ennusteaika, elektronit + ionit']
A0, B0 = v['a'], v['b']
# NOAA-vastine: monotoninen (isotoninen) kuvaus E -> NOAA pimeiltä riveiltä, pyöristettynä kokonaisluvuksi kuten NOAA
# julkaisee. Lineaarisen sovituksen vakiotermi (~1,8) antaisi jokaiselle tunnille vähintään 1,8 %, vaikka NOAA:n arvo on
# hiljaisina tunteina 0 -> sovelluksen oikeat 0-arvot jäisivät sovitusalueen ulkopuolelle.
ISO = v.get('isotoninen')

T = pd.read_csv(tunnit)
H = pd.read_csv(hist)
# epoch-sekunnit yksiköstä riippumatta (pandas voi palauttaa datetime64[us]; astype('int64') // 1e9 antoi väärän arvon)
H['t'] = ((pd.to_datetime(H['t'], utc=True) - pd.Timestamp('1970-01-01', tz='UTC')) // pd.Timedelta(seconds=1)).astype('int64')
T['t'] = T['t'].astype('int64')
D = T.merge(H[['asema', 't', 'E']], on=['asema', 't'], how='inner')
print(f'yhdistetty {len(D)} / {len(T)} tuntiriviä', file=sys.stderr)
if len(D) < 0.5 * len(T):
    sys.exit('liian vähän yhdistettyjä rivejä: tarkista aikaleimat')
if ISO:
    D['noaa'] = np.round(np.interp(D['E'], ISO['E'], ISO['noaa']))
else:
    D['noaa'] = np.clip(A0 + B0 * D['E'], 0, 100)
puuttuu = set(T['asema']) - set(D['asema'])
if puuttuu:
    sys.exit(f'OVATION-historia puuttuu asemilta {sorted(puuttuu)}')
if MLTDIR:   # sama MLT kuin sovelluksessa (AACGM, magLocalTime); analyysi.py:n aamu on likiarvo (UT + lon/15 + 1)
    meta = json.load(open(f'{MLTDIR}/meta.json'))
    i = ((D['t'] - 946684800) // 3600).to_numpy()
    mlt = np.empty(len(D))
    for a in D['asema'].unique():
        m = (D['asema'] == a).to_numpy()
        mlt[m] = np.fromfile(f'{MLTDIR}/{a}-mlt.f32', np.float32)[i[m]]
    D['aamu_analyysi'] = D['aamu']
    D['aamu'] = ((mlt >= AAMU_MLT) & (mlt < 12)).astype(int)
x_all = np.log1p(D['noaa'].to_numpy())

BINS = [0, 2, 5, 10, 15, 20, 30, 50, 101]


def taulu(d):
    rows = []
    for lo, hi in zip(BINS[:-1], BINS[1:]):
        m = (d['noaa'] >= lo) & (d['noaa'] < hi)
        if m.sum() >= 30:
            rows.append(dict(noaa=f'{lo}–{hi - 1 if hi == 101 else hi}', n=int(m.sum()),
                             A=round(float(d.loc[m, 'A'].mean()), 3), B=round(float(d.loc[m, 'B'].mean()), 3)))
    return rows


def logist(x, k, x50, pmax):
    return pmax / (1 + np.exp(-k * (x - x50)))


def sovita(x, y):
    def nll(p):
        k, x50, pm = p
        if k <= 0 or k > 20 or not (0.05 < pm <= 1) or not (-1 < x50 < 6):
            return 1e18
        q = np.clip(logist(x, k, x50, pm), 1e-6, 1 - 1e-6)
        return -np.sum(y * np.log(q) + (1 - y) * np.log(1 - q))
    best = min((minimize(nll, p0, method='Nelder-Mead', options=dict(maxiter=4000, xatol=1e-6, fatol=1e-6))
                for p0 in ([2, 2, 0.9], [1, 2.5, 1.0], [3, 1.5, 0.8])), key=lambda r: r.fun)
    k, x50, pm = best.x
    return dict(k=float(k), x50=float(x50), pmax=float(pm), noaa50=float(np.expm1(x50)))


def brier(p, y):
    return float(np.mean((p - y) ** 2))


tulos = {'n': int(len(D)), 'asemat': sorted(D['asema'].unique().tolist()), 'muunnos': {'a': A0, 'b': B0, 'isotoninen': bool(ISO)},
         'aamu_mlt': 'AACGM' if MLTDIR else 'likiarvo',
         'taulu': {'kaikki': taulu(D), 'ilta': taulu(D[D['aamu'] == 0]), 'aamu': taulu(D[D['aamu'] == 1])},
         'asemittain': {a: taulu(D[D['asema'] == a]) for a in sorted(D['asema'].unique())},
         'sovitus': {}, 'brier': {}}
for avain in ('A', 'B'):
    y = D[avain].to_numpy(dtype=float)
    for osa, m in (('kaikki', np.ones(len(D), bool)), ('ilta', D['aamu'].to_numpy() == 0), ('aamu', D['aamu'].to_numpy() == 1)):
        tulos['sovitus'][f'{avain}_{osa}'] = sovita(x_all[m], y[m])
    s = tulos['sovitus']
    p_new = logist(x_all, **{k: s[f'{avain}_kaikki'][k] for k in ('k', 'x50', 'pmax')})
    am = D['aamu'].to_numpy() == 1
    p_split = np.where(am, logist(x_all, **{k: s[f'{avain}_aamu'][k] for k in ('k', 'x50', 'pmax')}),
                       logist(x_all, **{k: s[f'{avain}_ilta'][k] for k in ('k', 'x50', 'pmax')}))
    tulos['brier'][avain] = dict(nykyinen_noaa_suoraan=brier(D['noaa'].to_numpy() / 100, y), uusi=brier(p_new, y),
                                 uusi_ilta_aamu=brier(p_split, y), perustaso=brier(np.full(len(y), y.mean()), y))
    # Ristiintarkistus: sovitus parittomista vuosista, Brier parillisista (ja päinvastoin) -> ei ylisovitusta
    vuosi = pd.to_datetime(D['t'], unit='s', utc=True).dt.year.to_numpy()
    cv = []
    for opp, tst in ((vuosi % 2 == 1, vuosi % 2 == 0), (vuosi % 2 == 0, vuosi % 2 == 1)):
        f = sovita(x_all[opp], y[opp])
        cv.append(brier(logist(x_all[tst], f['k'], f['x50'], f['pmax']), y[tst]) - brier(np.full(tst.sum(), y[opp].mean()), y[tst]))
    tulos['brier'][avain]['ristiin_parannus_perustasosta'] = [round(c, 4) for c in cv]
    tulos['brier'][avain]['otos_parannus_perustasosta'] = round(tulos['brier'][avain]['uusi'] - tulos['brier'][avain]['perustaso'], 4)
    tulos['kayra_' + avain] = [dict(noaa=n, p=round(float(logist(np.log1p(n), **{k: s[f'{avain}_kaikki'][k] for k in ('k', 'x50', 'pmax')})), 3),
                                    ilta=round(float(logist(np.log1p(n), **{k: s[f'{avain}_ilta'][k] for k in ('k', 'x50', 'pmax')})), 3),
                                    aamu=round(float(logist(np.log1p(n), **{k: s[f'{avain}_aamu'][k] for k in ('k', 'x50', 'pmax')})), 3))
                               for n in (0, 1, 2, 3, 5, 7, 10, 15, 20, 30, 50)]
# CAL.nyt-taulukko (aurora-core.js): havaittu osuus jokaiselle NOAA-kokonaisluvulle 2..26 (26 = 26 tai yli), %.
# 0 ja 1 = OLETUS 0,5 ja 0,75 × arvo 2 %:ssa (historiamuunnos ei tuota alle 2 %:ia). Monotonisuus pakotetaan (PAVA).
def pava(v, w):
    v, w = list(map(float, v)), list(map(float, w)); blk = [[v[0], w[0], 1]]
    for a, b in zip(v[1:], w[1:]):
        blk.append([a, b, 1])
        while len(blk) > 1 and blk[-2][0] > blk[-1][0]:
            x, y = blk.pop(), blk.pop(); blk.append([(x[0] * x[1] + y[0] * y[1]) / (x[1] + y[1]), x[1] + y[1], x[2] + y[2]])
    return [b[0] for b in blk for _ in range(b[2])]
nv = np.minimum(D['noaa'].to_numpy(), 26)
tulos['cal_nyt'] = {}
for avain in ('A', 'B'):
    y = D[avain].to_numpy(dtype=float)
    ka, n = [y[nv == k].mean() for k in range(2, 27)], [int((nv == k).sum()) for k in range(2, 27)]
    m = pava(ka, n)
    tulos['cal_nyt'][avain] = [round(100 * m[0] * 0.5, 1), round(100 * m[0] * 0.75, 1)] + [round(100 * x, 1) for x in m]
    tulos['cal_nyt'][avain + '_n'] = n
json.dump(tulos, open(out, 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: tulos[k] for k in ('n', 'brier', 'kayra_A', 'kayra_B')}, ensure_ascii=False)[:3000])
