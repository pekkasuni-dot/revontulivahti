# -*- coding: utf-8 -*-
"""Aurora Atlas Guide: pilviennusteen jälkitarkistus (ARCHITECTURE.md päätös 147, toimeksianto B0).

Ei kuulu sovellukseen. Kaksi vaihetta:

  python3 pipeline/guide_backtest.py hae --malli icon_eu --ulos <kansio>
      Hakee Open-Meteosta kauden 2025-26 (1.9.-31.3.) tuntipilvisyyden hilaan Rovaniemen testialueen ympäriltä.
      Mallit: era5 (toteutunut, archive-api) ja ennustemallit (historical-forecast-api). Vain Pythonin vakiokirjasto.
      Haku jatkuu siitä mihin jäi (erät välimuistissa) ja odottaa, jos pyyntöraja tulee vastaan.

  python3 pipeline/guide_backtest.py analysoi --data <kansio> --raportti docs/raportit/GUIDE-JALKITARKISTUS.md
      Laskee virheet ja valintatarkistuksen (numpy) ja kirjoittaa raportin taulukot.

Hila: tarkat mallit 0,1° x 0,25° (n. 11 km), ECMWF ja ERA5 omassa 0,25°:n hilassaan. Arvo pisteessä = bilineaarinen
interpolointi haetusta hilasta. Yön tunnit puhelimen aikaa (Europe/Helsinki): 20, 21, 22, 23, 0, 1, 2 (+ 3 saapumisen
jälkeistä tuntia varten).
"""
import argparse
import datetime
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ALKU, LOPPU = '2025-09-01', '2026-04-01'           # yöt 1.9.2025 - 31.3.2026 (yön loppu seuraavan päivän puolella)
TUNNIT = (20, 21, 22, 23, 0, 1, 2, 3)              # paikallista aikaa; 3 vain "tunnin päästä" -arvoa varten
TARKKA = {'lat': [round(66.1 + 0.1 * i, 2) for i in range(13)], 'lon': [round(24.0 + 0.25 * i, 2) for i in range(15)]}
KARKEA = {'lat': [round(66.0 + 0.25 * i, 2) for i in range(7)], 'lon': [round(24.0 + 0.25 * i, 2) for i in range(15)]}
MALLIT = {                                         # nimi -> (palvelin, Open-Meteon mallitunnus, hila, nimi raportissa)
    'era5': ('https://archive-api.open-meteo.com/v1/archive', 'era5', KARKEA, 'ERA5 (toteutunut)'),
    'ecmwf_ifs025': ('https://historical-forecast-api.open-meteo.com/v1/forecast', 'ecmwf_ifs025', KARKEA, 'ECMWF IFS 0,25°'),
    'icon_eu': ('https://historical-forecast-api.open-meteo.com/v1/forecast', 'icon_eu', TARKKA, 'ICON-EU 7 km'),
    'metno_nordic': ('https://historical-forecast-api.open-meteo.com/v1/forecast', 'metno_nordic', TARKKA, 'MET Nordic (MetCoOp/HARMONIE) 1 km'),
    'dmi_harmonie_arome_europe': ('https://historical-forecast-api.open-meteo.com/v1/forecast', 'dmi_harmonie_arome_europe', TARKKA, 'DMI HARMONIE 2 km'),
}
ENNUSTEMALLIT = [m for m in MALLIT if m != 'era5']
ERA = 30                 # paikkoja pyyntöä kohden (Open-Meteon ilmaisraja: 600 / min, 5 000 / h, 10 000 / vrk painotettuna)
TAUKO_S = 65


def yot():
    a, b = datetime.date.fromisoformat(ALKU), datetime.date.fromisoformat(LOPPU)
    return [(a + datetime.timedelta(days=i)).isoformat() for i in range((b - a).days)]


def hae(malli, ulos, tauko=TAUKO_S):
    palvelin, tunnus, hila, _ = MALLIT[malli]
    pisteet = [(la, lo) for la in hila['lat'] for lo in hila['lon']]
    os.makedirs(os.path.join(ulos, 'erat'), exist_ok=True)
    nights = yot()
    data = []
    for e in range(0, len(pisteet), ERA):
        era = pisteet[e:e + ERA]
        polku = os.path.join(ulos, 'erat', '%s_%03d.json' % (malli, e))
        if not os.path.exists(polku):
            q = urllib.parse.urlencode({
                'latitude': ','.join('%.2f' % p[0] for p in era), 'longitude': ','.join('%.2f' % p[1] for p in era),
                'start_date': ALKU, 'end_date': LOPPU, 'hourly': 'cloud_cover', 'models': tunnus, 'timezone': 'Europe/Helsinki'})
            for yritys in range(40):
                try:
                    req = urllib.request.Request(palvelin + '?' + q, headers={'User-Agent': 'guide-backtest/1.0'})
                    with urllib.request.urlopen(req, timeout=180) as r:
                        d = json.loads(r.read().decode('utf-8'))
                    if isinstance(d, dict) and d.get('error'):
                        raise RuntimeError(d.get('reason'))
                    d = d if isinstance(d, list) else [d]
                    if len(d) != len(era):
                        raise RuntimeError('vastauksessa %d paikkaa, pyydettiin %d' % (len(d), len(era)))
                    break
                except urllib.error.HTTPError as x:
                    viesti = '%s %s' % (x.code, x.read().decode('utf-8', 'replace')[:200])
                except Exception as x:
                    viesti = str(x)
                odotus = 3700 if 'Hourly' in viesti else (90 if 'Minutely' in viesti else min(30 + 30 * yritys, 600))
                if 'Daily' in viesti and yritys >= 8:
                    print('%s: vuorokausiraja täynnä, lopetetaan (haetut erät säilyvät)' % malli, flush=True)
                    return False
                print('%s erä %d: %s -> uusi yritys %d s kuluttua' % (malli, e, viesti[:160], odotus), flush=True)
                time.sleep(odotus)
            else:
                return False
            rivit = []
            for p in d:
                t = {k: v for k, v in zip(p['hourly']['time'], p['hourly']['cloud_cover'])}
                r = []
                for n in nights:
                    seur = (datetime.date.fromisoformat(n) + datetime.timedelta(days=1)).isoformat()
                    for h in TUNNIT:
                        v = t.get('%sT%02d:00' % (n if h >= 12 else seur, h))
                        r.append(-1 if v is None else int(round(v)))
                rivit.append(r)
            with open(polku + '.osa', 'w') as f:
                json.dump(rivit, f, separators=(',', ':'))
            os.replace(polku + '.osa', polku)
            print('%s: erä %d/%d haettu' % (malli, e // ERA + 1, math.ceil(len(pisteet) / ERA)), flush=True)
            if e + ERA < len(pisteet):
                time.sleep(tauko)
        with open(polku) as f:
            data += json.load(f)
    with open(os.path.join(ulos, malli + '.json'), 'w') as f:
        json.dump({'malli': malli, 'lat': hila['lat'], 'lon': hila['lon'], 'yot': [nights[0], nights[-1]], 'tunnit': TUNNIT,
                   'data': data}, f, separators=(',', ':'))
    puuttuu = sum(v < 0 for r in data for v in r) / float(sum(len(r) for r in data))
    print('%s valmis: %d hilapistettä, %d yötä, puuttuvia arvoja %.1f %%' % (malli, len(data), len(nights), 100 * puuttuu), flush=True)
    return True


# ---- analyysi -----------------------------------------------------------------------------------------------------
def analysoi(kansio, pisteet_polku, raportti):
    import numpy as np

    def lue(malli):
        with open(os.path.join(kansio, malli + '.json')) as f:
            d = json.load(f)
        a = np.array(d['data'], np.float32).reshape(len(d['lat']), len(d['lon']), -1, len(TUNNIT))
        a[a < 0] = np.nan
        return np.array(d['lat']), np.array(d['lon']), a

    def nayte(hila, lat, lon):
        """Bilineaarinen arvo pisteissä (n) -> (n, yöt, tunnit)."""
        la, lo, a = hila
        fi = np.clip((np.asarray(lat) - la[0]) / (la[1] - la[0]), 0, len(la) - 1.0001)
        fj = np.clip((np.asarray(lon) - lo[0]) / (lo[1] - lo[0]), 0, len(lo) - 1.0001)
        i, j = fi.astype(int), fj.astype(int)
        u, v = (fi - i)[:, None, None], (fj - j)[:, None, None]
        return a[i, j] * (1 - u) * (1 - v) + a[i + 1, j] * u * (1 - v) + a[i, j + 1] * (1 - u) * v + a[i + 1, j + 1] * u * v

    with open(pisteet_polku) as f:
        P = json.load(f)
    plat, plon = np.array([p[0] for p in P['pisteet']]), np.array([p[1] for p in P['pisteet']])
    psuunta = np.array([p[2] if len(p) > 2 and p[2] is not None else 0.0 for p in P['pisteet']])
    n = len(plat)
    mallit = [m for m in ENNUSTEMALLIT if os.path.exists(os.path.join(kansio, m + '.json'))]
    hilat = {m: lue(m) for m in mallit + ['era5']}

    RENKAAT = ((0, 5, 0.5), (5, 10, 1.0), (10, 20, 1.0), (20, 30, 0.5))       # km (30 km:n säteelle), paino
    KULMAT = (-45, -15, 15, 45)                                               # 30°:n sektorien keskikohdat, ±60°

    def naytteet(hila, sade):
        """Sektorin näytteet: 4 rengasta x 4 sektoria, säde skaalattu (30 km = toimeksiannon renkaat). [(paino, arvot)]."""
        ulos = []
        for r0, r1, w in RENKAAT:
            d = (r0 + r1) / 2.0 * sade / 30.0
            for k in KULMAT:
                az = np.radians(psuunta + k)
                la = plat + d * np.cos(az) / 111.2
                lo = plon + d * np.sin(az) / (111.2 * np.cos(np.radians(plat)))
                ulos.append((w, nayte(hila, la, lo)))
        return ulos

    def painotettu(ns):
        return sum(w * a for w, a in ns) / sum(w for w, _ in ns)

    def sektori(hila, sade):
        return painotettu(naytteet(hila, sade))

    SATEET = (20, 30, 40)
    # ennusteet: tapa -> malli -> (n, yöt, tunnit)
    E = {}
    for m in mallit:
        oma = nayte(hilat[m], plat, plon)
        E[('a', 0, m)] = oma
        for s in SATEET:
            sek = sektori(hilat[m], s)
            E[('b', s, m)] = sek
            E[('c', s, m)] = (2 * sek + oma) / 3.0
    tavat = [('a', 0)] + [(t, s) for t in 'bc' for s in SATEET]
    # Mallien mediaani lasketaan näytteittäin (oma ruutu ja jokainen sektorin lohko erikseen) ja yhdistetään vasta sitten,
    # kuten sovelluksessa (aurora-core.js guideSky / guidePlaceSky).
    med = lambda taulut: np.nanmedian(np.stack(taulut), axis=0)
    oma_med = med([E[('a', 0, m)] for m in mallit])
    E[('a', 0, 'mediaani')] = oma_med
    for s in SATEET:
        nm = [naytteet(hilat[m], s) for m in mallit]
        sek = painotettu([(nm[0][k][0], med([x[k][1] for x in nm])) for k in range(len(nm[0]))])
        E[('b', s, 'mediaani')] = sek
        E[('c', s, 'mediaani')] = (2 * sek + oma_med) / 3.0
    T_oma = nayte(hilat['era5'], plat, plon)
    T_nako = (2 * sektori(hilat['era5'], 30) + T_oma) / 3.0
    H = slice(0, 7)                                                           # tunnit 20-02
    nimet = {m: MALLIT[m][3] for m in mallit}
    nimet['mediaani'] = 'Mallien mediaani (%d mallia)' % len(mallit)
    tapanimi = lambda t, s: {'a': '(a) paikan oma ruutu', 'b': '(b) sektori %d km ilman paikkaa' % s, 'c': '(c) 2/3 sektori %d km + 1/3 paikka' % s}[t]

    def valinta(ennuste, totuus):
        """Valintatarkistus: jokaiselle yölle ja saapumistunnille (20-01, arvo = saapumistunti + seuraava tunti)
        valitaan ennusteen selkein paikka. Osuus tapauksista, joissa se on toteutuneesti selkeimmän neljänneksen joukossa.
        Mukana vain tapaukset, joissa toteutuneen pilvisyyden vaihtelu alueella on vähintään 20 %-yks. (muuten ei valinnanvaraa)."""
        osumat, haitta, hyoty, tapauksia, sattuma = [], [], [], 0, []
        for h in range(6):
            e = (ennuste[:, :, h] + ennuste[:, :, h + 1]) / 2
            t = (totuus[:, :, h] + totuus[:, :, h + 1]) / 2
            for y in range(e.shape[1]):
                ey, ty = e[:, y], t[:, y]
                if np.isnan(ey).any() or np.isnan(ty).any() or ty.max() - ty.min() < 20:
                    continue
                tapauksia += 1
                k = int(np.argmin(ey))
                osumat.append(ty[k] <= np.percentile(ty, 25))
                sattuma.append((ty <= np.percentile(ty, 25)).mean())       # satunnaisen valinnan osumatodennäköisyys (tasatilanteet mukana)
                haitta.append(ty[k] - ty.min())
                hyoty.append(ty.mean() - ty[k])
        valinta.sattuma = 100 * float(np.mean(sattuma))
        return tapauksia, 100 * np.mean(osumat), float(np.mean(haitta)), float(np.mean(hyoty))

    rivit = ['## Tulokset', '',
             'Testipisteitä %d, öitä %d, mallit: %s.' % (n, T_oma.shape[1], ', '.join(nimet[m] for m in mallit)), '']
    for tot_nimi, T in (('paikan oma ruutu (ERA5)', T_oma), ('katselusuunnan pilvisyys (ERA5: 2/3 sektori 30 km + 1/3 paikka)', T_nako)):
        rivit += ['### Toteutunut = %s' % tot_nimi, '',
                  '| Tapa | Malli | Virhe (MAE, %-yks.) | Harha | Selkeä/pilvinen oikein (raja 50 %) | Valinta: paras neljännes | Valinnan pilvisyys − alueen paras | Alueen keskiarvo − valinta |',
                  '|---|---|---|---|---|---|---|---|']
        for t, s in tavat:
            for m in mallit + ['mediaani']:
                e = E[(t, s, m)]
                ero = (e - T)[:, :, H]
                ok = np.isfinite(ero)
                luokka = ((e[:, :, H] < 50) == (T[:, :, H] < 50))[ok].mean()
                tap, osuus, haitta, hyoty = valinta(e, T)
                rivit.append('| %s | %s | %.1f | %+.1f | %.0f %% | %.0f %% (n = %d) | %.1f | %.1f |' % (
                    tapanimi(t, s), nimet[m], np.abs(ero[ok]).mean(), ero[ok].mean(), 100 * luokka, osuus, tap, haitta, hyoty))
        rivit += ['', 'Vertailu: satunnainen valinta osuu parhaaseen neljännekseen %.0f %%:ssa näistä tapauksista (tasatilanteet mukana).' % valinta.sattuma, '']
    # yksimielisyys (B2): kuinka usein toteutunut on selkeä (< 50 %), kun k / N mallia ennustaa selkeää paikan ruudussa
    N = len(mallit)
    selkea = np.stack([E[('a', 0, m)][:, :, H] < 50 for m in mallit]).sum(0)
    kaikki = np.all(np.stack([np.isfinite(E[('a', 0, m)][:, :, H]) for m in mallit]), 0) & np.isfinite(T_oma[:, :, H])
    rivit += ['### Mallien yksimielisyys (päätös 142: "x/N mallia" näyttää pilvisyyttä alle 50 %)', '',
              '| Malleja, jotka ennustavat alle 50 % | Osuus tapauksista | Toteutunut alle 50 % | Toteutunut pilvisyys keskimäärin |', '|---|---|---|---|']
    for k in range(N + 1):
        mk = kaikki & (selkea == k)
        if mk.any():
            rivit.append('| %d / %d | %.0f %% | %.0f %% | %.0f %% |' % (k, N, 100 * mk.sum() / kaikki.sum(), 100 * (T_oma[:, :, H][mk] < 50).mean(), T_oma[:, :, H][mk].mean()))
    rivit.append('')
    # 2/3 + 1/3 -painon herkkyys (mediaani, 30 km)
    rivit += ['### Sektorin painon herkkyys (mallien mediaani, säde 30 km)', '',
              '| Sektorin paino | Virhe, toteutunut = oma ruutu | Virhe, toteutunut = katselusuunta | Valinta (oma ruutu) | Valinta (katselusuunta) |', '|---|---|---|---|---|']
    oma, sek = E[('a', 0, 'mediaani')], E[('b', 30, 'mediaani')]
    for w in (0, 1 / 3.0, 0.5, 2 / 3.0, 1):
        e = w * sek + (1 - w) * oma
        rivit.append('| %.2f | %.1f | %.1f | %.0f %% | %.0f %% |' % (w, np.nanmean(np.abs(e - T_oma)[:, :, H]), np.nanmean(np.abs(e - T_nako)[:, :, H]),
                                                                    valinta(e, T_oma)[1], valinta(e, T_nako)[1]))
    rivit.append('')
    teksti = '\n'.join(rivit)
    print(teksti)
    if raportti:
        with open(raportti, encoding='utf-8') as f:
            vanha = f.read()
        a, b = '<!-- TULOKSET-ALKU -->', '<!-- TULOKSET-LOPPU -->'
        if a not in vanha or b not in vanha:
            raise SystemExit('Raportista puuttuvat merkit %s ja %s' % (a, b))
        with open(raportti, 'w', encoding='utf-8') as f:
            f.write(vanha[:vanha.index(a) + len(a)] + '\n' + teksti + '\n' + vanha[vanha.index(b):])


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('komento', choices=['hae', 'analysoi'])
    p.add_argument('--malli', choices=sorted(MALLIT), help='hae: haettava malli')
    p.add_argument('--ulos', '--data', dest='data', default='guide-backtest-data')
    p.add_argument('--pisteet', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guide_backtest_pisteet.json'))
    p.add_argument('--raportti')
    p.add_argument('--tauko', type=int, default=TAUKO_S)
    a = p.parse_args()
    if a.komento == 'hae':
        return 0 if hae(a.malli, a.data, a.tauko) else 1
    analysoi(a.data, a.pisteet, a.raportti)
    return 0


if __name__ == '__main__':
    sys.exit(main())
