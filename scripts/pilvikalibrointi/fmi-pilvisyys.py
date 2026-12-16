#!/usr/bin/env python3
"""Pilvien läpäisykertoimen kalibrointi (päätös 167 jatko, 16.12.2026): havaittu kokonaispilvisyys n_man (oktaa 0–8, 9 = taivas
ei näy) Ilmatieteen laitoksen avoimesta datasta (CC BY 4.0) kamera-asemien lähimmiltä havaintoasemilta, tunneittain.

Käyttö: python3 fmi-pilvisyys.py <tulos.csv>   (sarakkeet asema,t,okta; t = UTC epoch s, tasatunti)
Haku viikko kerrallaan (FMI:n raja 168 h), vain pimeä kausi elo–huhtikuu kameroiden jaksolla.
"""
import csv, datetime as dt, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ASEMAT = {'KIL': 102016, 'SOD': 101932}   # Kilpisjärvi kyläkeskus, Sodankylä Tähtelä
ALKU, LOPPU = dt.datetime(2012, 8, 20), dt.datetime(2024, 4, 25)
URL = 'https://opendata.fmi.fi/wfs'
RE = re.compile(r'<BsWfs:Location>.*?<gml:pos>([\d.]+) ([\d.]+)\s*</gml:pos>.*?<BsWfs:Time>([^<]+)</BsWfs:Time>.*?'
                r'<BsWfs:ParameterValue>([^<]+)</BsWfs:ParameterValue>', re.S)


def viikot():
    t = ALKU
    while t < LOPPU:
        if t.month not in (5, 6, 7) and not (t.month == 8 and t.day < 10):
            yield t
        t += dt.timedelta(days=7)


def hae(t0):
    t1 = t0 + dt.timedelta(hours=167)
    q = [('service', 'WFS'), ('version', '2.0.0'), ('request', 'getFeature'),
         ('storedquery_id', 'fmi::observations::weather::simple'), ('parameters', 'n_man'), ('timestep', '60'),
         ('starttime', t0.strftime('%Y-%m-%dT%H:%M:%SZ')), ('endtime', t1.strftime('%Y-%m-%dT%H:%M:%SZ'))]
    q += [('fmisid', str(f)) for f in ASEMAT.values()]
    u = URL + '?' + urllib.parse.urlencode(q)
    for k in range(5):
        try:
            with urllib.request.urlopen(u, timeout=120) as r:
                x = r.read().decode('utf-8')
            break
        except Exception as e:  # noqa: BLE001
            time.sleep(5 * (k + 1))
    else:
        print('HAKU EPÄONNISTUI', t0, flush=True)
        return []
    return RE.findall(x)


def main():
    out = sys.argv[1]
    # Asemat erotetaan koordinaateista (simple-muodossa ei fmisid:tä): Kilpisjärvi lon < 23.
    rivit = []
    vv = list(viikot())
    with ThreadPoolExecutor(4) as ex:
        for i, res in enumerate(ex.map(hae, vv)):
            for lat, lon, t, v in res:
                if v == 'NaN':
                    continue
                a = 'KIL' if float(lon) < 23 else 'SOD'
                ts = int(dt.datetime.strptime(t, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc).timestamp())
                rivit.append((a, ts, int(round(float(v)))))
            if i % 50 == 0:
                print(f'{i}/{len(vv)} viikkoa, {len(rivit)} riviä', flush=True)
    rivit = sorted(set(rivit))
    with open(out, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['asema', 't', 'okta'])
        w.writerows(rivit)
    print('valmis', len(rivit), 'riviä', flush=True)


if __name__ == '__main__':
    main()
