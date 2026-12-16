"""OVATION Prime 2010 (Newell ym. 2010) Pythonilla: elektronien energiavuo magneettisessa ruudukossa.

Suora käännös NOAA:n julkaisemasta IDL-koodista (ovation-prime 2.3.0, SourceForge, public domain):
ap_inter_sol.pro (4 h painotettu aurinkotuuli), sol_coup.pro (Ec[19] = Newellin kytkentä),
season_epoch.pro + utilities_season.pro (regressiot, todennäköisyydet, rajaukset, vuodenaikapainot),
draw_je.pro (pohjois- ja eteläpallon yhdistys n_or_s = 3 ja keskiyön kiilan interpolointi).
Tarkistus alkuperäisen koodin testiaineistoa vasten: tarkistus_testdata.py.

Ruudukko: MLT-indeksi i = int(mlt * 4) (0..95), mlat-indeksi j = 80 + int((|mlat| - 50) * 2) pohjoiselle,
j = int((|mlat| - 50) * 2) eteläiselle (0..79). Yksikkö erg/cm²/s (mW/m²).
"""
import math
import os
import numpy as np

NMLT, NMLAT, NDF = 96, 160, 12
SEASONS = ['winter', 'spring', 'summer', 'fall']
ATYPES = ['diff', 'mono', 'wave', 'ions']


# ---------- aurinkotuuli (OMNI2 tuntitiedostot, sama muoto jota ap_inter_sol.pro lukee) ----------

def read_omni2(path):
    """Palauttaa (vuosi, taulukot) tunneittain: mag, bx (GSE), by, bz (GSM), n, v. Puuttuva = 0 kuten IDL:ssä."""
    rows = np.loadtxt(path, usecols=(0, 1, 2, 9, 12, 15, 16, 23, 24))
    year = int(rows[0, 0])
    nrec = 8784 if year % 4 == 0 else 8760
    out = {k: np.zeros(nrec) for k in ('mag', 'bx', 'by', 'bz', 'n', 'v')}
    for yr, dy, hr, mag, bx, by, bz, n, v in rows:
        r = int(hr + 24 * (dy - 1))
        if r >= nrec:
            continue
        if mag >= 999.:
            mag = bx = by = bz = 0.
        if v >= 999.:
            v = n = 0.
        out['mag'][r], out['bx'][r], out['by'][r], out['bz'][r], out['n'][r], out['v'][r] = mag, bx, by, bz, n, v
    return year, out


def coupling(bx, by, bz, v, n):
    """sol_coup.pro: Ec[19] = v^(4/3) * sin(θ/2)^(8/3) * BT^(2/3). 0, jos n*B*v = 0."""
    B = math.sqrt(bx * bx + by * by + bz * bz)
    if n * B * v == 0.:
        return 0.
    BT = math.sqrt(by * by + bz * bz)
    bzt = 0.001 if bz == 0 else bz
    tc = math.atan2(by, bzt)
    if BT * math.cos(tc) * bz < 0:
        tc += 3.14159265
    s = abs(math.sin(tc / 2.))
    return (v ** 1.33333) * (s ** 2.66667) * (BT ** 0.66667)


def dfdt(sw, year, doy, sod, nh=4, wh=0.65):
    """ap_inter_sol.pro: painotettu keskiarvo 4 tunnin kytkennästä. None, jos alle 3 kelvollista tuntia
    (IDL palauttaa mag = 0 ja season_epoch lopettaa: 'No IMF data available')."""
    hour = int(sod // 3600)
    nrec = len(sw['v'])
    r1 = min(hour + 24 * (doy - 1), nrec - 1)
    w = np.zeros(nh)
    ec = np.zeros(nh)
    ng = 0
    for i in range(nh):
        ri = max(r1 - i, 0)
        ec[i] = coupling(sw['bx'][ri], sw['by'][ri], sw['bz'][ri], sw['v'][ri], sw['n'][ri])
        w[i] = wh ** i
        ng += 1
        if sw['mag'][ri] == 0. or sw['v'][ri] == 0. or sw['n'][ri] == 0.:
            w[i] = 0.
            ng -= 1
    a = (float(sod) - 3600. * hour) / 3600.
    w[0] = math.sqrt(a) * w[0]
    if ng < 3:
        return None
    return float(np.sum(w * ec) / np.sum(w))


# ---------- mallin kertoimet ----------

class Model:
    def __init__(self, premodel_dir, tabulated_prob=False):
        self.tabulated_prob = tabulated_prob  # True = OvationPymen tapa (ei IDL:n mukainen)
        self.b1a = np.zeros((4, 4, NMLT, NMLAT), np.float32)  # [atype, season, i, j]; float32 kuten IDL
        self.b2a = np.zeros_like(self.b1a)
        self.b1p = np.zeros_like(self.b1a)
        self.b2p = np.zeros_like(self.b1a)
        self.prob = np.zeros((4, 3, NDF, NMLT, NMLAT), np.float32)  # [season, atype, dF, i, j]
        for a, an in enumerate(ATYPES):
            for s, sn in enumerate(SEASONS):
                if a <= 2:
                    tok = np.array(open(os.path.join(premodel_dir, f'{sn}_prob_b_{an}.txt')).read().split(), float)[6:]
                    nb = NMLT * NMLAT
                    b = tok[:2 * nb].reshape(NMLT, NMLAT, 2)
                    self.b1p[a, s], self.b2p[a, s] = b[..., 0], b[..., 1]
                    p = tok[2 * nb:2 * nb + NDF * nb].reshape(NMLT, NMLAT, NDF)
                    self.prob[s, a] = np.moveaxis(p, 2, 0)
                d = np.loadtxt(os.path.join(premodel_dir, f'{sn}_{an}.txt'), skiprows=1)
                ii, jj = d[:, 0].astype(int), d[:, 1].astype(int)
                self.b1a[a, s, ii, jj] = d[:, 2]
                self.b2a[a, s, ii, jj] = d[:, 3]

    def _prob(self, a, s, dF):
        # IDL laskee float32-luvuilla; b1 + b2*dF on usein lähes kumoutuva erotus, joten tarkkuus vaikuttaa tulokseen.
        dF = np.float32(dF)
        b1, b2 = self.b1p[a, s], self.b2p[a, s]
        p = np.clip(b1 + b2 * dF, np.float32(0.), np.float32(1.))
        # Taulukoitu varatodennäköisyys (b1 = b2 = 0) on IDL-versiossa aina 0: fill_arrays lukee sen lauseella
        # readf,20,Prob_all(iseason,atype,0:ndF-1,i,j), ja IDL ei tallenna readf-lukua alitaulukkolausekkeeseen.
        # Taulukko jää nollaksi, joten prob_estimate palauttaa 0 (tarkistettu GDL-ajolla ja testiaineistolla).
        # Sama käytös tässä, koska tavoite on laskea samoin kuin NOAA:n IDL-koodi.
        if self.tabulated_prob:
            use_tab = (b1 == 0.) & (b2 == 0.)
            k = min(max(int(dF / (4421. / 8.)), 0), NDF - 1)
            P = self.prob[s, a]
            km1 = k - 1 if k - 1 >= 0 else k + 2
            kp1 = k + 1 if k + 1 <= NDF - 1 else k - 2
            tab = np.where(P[k] != 0., P[k], (P[km1] + P[kp1]) / 2.)
            p = np.where(use_tab, tab, p)
        else:
            p = np.where((b1 == 0.) & (b2 == 0.), 0., p)
        return p

    def season_grid(self, a, s, dF):
        """season_epoch.pro silmukan sisus yhdelle vuodenajalle: je[i, j], energiavuo (jtype 1 / ioneille 2)."""
        p = self._prob(a, s, dF) if a <= 2 else np.ones((NMLT, NMLAT), np.float32)
        je = (np.float32(dF) * self.b2a[a, s] + self.b1a[a, s]) * p
        je = np.where(p > 0., je, 0.)
        je[je < 0.] = 0.
        if a <= 2:
            je = np.where(je > 10., 0.5, je)
            je = np.where(je > 5., 5., je)
        else:
            je = np.where(je > 4., 0.25, je)
            je = np.where(je > 2., 2., je)
        return je

    def grid(self, a, dF, doy, interpolate=True):
        """Vuodenajoilla painotettu ruudukko, pallonpuoliskot yhdistettynä (n_or_s = 3) ja kiila interpoloituna.
        Palauttaa pohjoisen ruudukon [96, 80] (mlat 50.0 + 0.5 * k)."""
        w = season_weights(doy)
        je = sum(w[s] * self.season_grid(a, s, dF) for s in range(4) if w[s] != 0.)
        if isinstance(je, (int, float)):
            je = np.zeros((NMLT, NMLAT))
        n, s_ = je[:, 80:], je[:, :80]
        ave = (n + s_) / 2.
        ave = np.where(n * s_ == 0., n + s_, ave)
        full = np.zeros((NMLT, NMLAT))
        full[:, 80:] = ave
        if interpolate:
            interpolation1(full)
        return full[:, 80:]


def season_weights(doy):
    """season_weights.pro: [winter, spring, summer, fall]."""
    if 79 <= doy < 171:
        su = 1. - float(171 - doy) / 92.
        return [0., 1. - su, su, 0.]
    if 171 <= doy < 263:
        fa = 1. - float(263 - doy) / 92.
        return [0., 0., 1. - fa, fa]
    if 263 <= doy < 354:
        wi = 1. - float(354 - doy) / 91.
        return [wi, 0., 0., 1. - wi]
    doy0 = doy - 365 if doy >= 354 else doy
    sp = 1. - float(79 - doy0) / 90.
    return [1. - sp, sp, 0., 0.]


def _ifix(x):
    """IDL fix(): katkaisu kohti nollaa."""
    return int(x)


def interpolation1(je, nmlt_total=NMLT):
    """draw_je.pro ov_interpolation1: lineaarinen interpolointi keskiyön kiilassa (MLT −1..4, mlat 50..67)."""
    dhr, dlat, offset = 0.25, 0.5, 80
    x_mlt_min, x_mlt_max, x_mlat_min, x_mlat_max = -1.0, 4.0, 50.0, 67.0
    n_mlat = _ifix((x_mlat_max - x_mlat_min) / dlat) + 1
    n_mlt = _ifix((x_mlt_max - x_mlt_min) / dhr) + 1
    mlt_min = _ifix(x_mlt_min / dhr)
    mlt_max = _ifix(x_mlt_max / dhr)
    mlat_min = _ifix((x_mlat_min - 50.0) / dlat)
    f = np.float32  # IDL float32: rajojen katkaisu (fix) riippuu pyöristyksestä, esim. rivillä 17 (mlat 58,5)
    slope_left = f(n_mlat - 1) / (f(n_mlt - 1) / f(2.0))
    slope_right = -slope_left
    icpt_left = f(mlat_min) - slope_left * f(mlt_min)
    icpt_right = f(mlat_min) - slope_right * f(mlt_max)
    for imlat in range(n_mlat):
        ml = _ifix((f(imlat) - icpt_left) / slope_left)
        mr = _ifix((f(imlat) - icpt_right) / slope_right)
        mlp = ml + nmlt_total if ml < 0 else ml
        row = imlat + offset
        dj = je[mr, row] - je[mlp, row]
        dm = mr - ml
        if dm > 1:
            base = je[mlp, row]
            if ml <= -2:
                for imlt in range(mlp + 1, nmlt_total):
                    je[imlt, row] = base + dj * (float(imlt - mlp) / dm)
            for imlt in range(ml + 1, mr):
                if imlt >= 0:
                    je[imlt, row] = base + dj * (float(imlt - ml) / dm)
