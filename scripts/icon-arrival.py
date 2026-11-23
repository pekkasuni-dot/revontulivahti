#!/usr/bin/env python3
"""ICON-EU-tiedostojen saapumisajat DWD:n hakemistolistauksista (päätös 86, kohta 4, 2026-11-23, väliaikainen).

Kunkin ajotunnin hakemisto (00..21) sisältää viimeisimmän saman tunnin ajon -> yksi ajo kattaa ~24 h.
Ajon 'valmis' = viimeisen sovelluksen tarvitseman tiedoston (askeleet 0-30) aikaleima listauksessa.
Tarvitaan: pilvet clct/clcl/clcm/clch, sumu vis, tuuli u_10m/v_10m ja u/v 850/500/300 hPa.
Tuloste: markdown-taulukko (stdout + $GITHUB_STEP_SUMMARY). Vain stdlib.
"""
import datetime as dt, os, re, sys, urllib.request

BASE = "https://opendata.dwd.de/weather/nwp/icon-eu/grib"
STEPS = set(range(0, 31))
SINGLE = ["clct", "clcl", "clcm", "clch", "vis", "u_10m", "v_10m"]
PRESSURE = {"u": (850, 500, 300), "v": (850, 500, 300)}
ROW = re.compile(r'href="([^"]+\.grib2\.bz2)".*?(\d{2}-[A-Za-z]{3}-\d{4} \d{2}:\d{2})')

def listing(hh, var):
    url = f"{BASE}/{hh:02d}/{var}/"
    with urllib.request.urlopen(url, timeout=60) as r:
        html = r.read().decode("utf-8", "replace")
    out = []
    for m in ROW.finditer(html):
        name, ts = m.group(1), m.group(2)
        out.append((name, dt.datetime.strptime(ts, "%d-%b-%Y %H:%M").replace(tzinfo=dt.timezone.utc)))
    return out

def wanted(name, var):
    m = re.search(r"_(\d{10})_(\d{3})_", name)
    if not m or int(m.group(2)) not in STEPS: return None
    if var in PRESSURE:
        p = re.search(r"pressure-level_\d{10}_\d{3}_(\d+)_", name)
        if not p or int(p.group(1)) not in PRESSURE[var]: return None
    elif "single-level" not in name:
        return None
    return m.group(1)

def main():
    rows = []
    for hh in range(0, 24, 3):
        times, run, n = {}, None, 0
        for var in SINGLE + list(PRESSURE):
            try:
                items = listing(hh, var)
            except Exception as e:
                print(f"::warning::{hh:02d}/{var}: {e}"); continue
            for name, t in items:
                r = wanted(name, var)
                if not r: continue
                run = run or r
                if r != run: continue
                times.setdefault(var, []).append(t); n += 1
        if not run: rows.append((hh, None)); continue
        rdt = dt.datetime.strptime(run, "%Y%m%d%H").replace(tzinfo=dt.timezone.utc)
        h = lambda t: (t - rdt).total_seconds() / 3600
        clouds = max(max(times.get(v, [rdt])) for v in ["clct", "clcl", "clcm", "clch"])
        clct = max(times.get("clct", [rdt]))
        wind = max(max(times.get(v, [rdt])) for v in ["u_10m", "v_10m", "u", "v"])
        first = min(min(v) for v in times.values())
        need = 31 * 7 + 31 * 6
        rows.append((hh, dict(run=rdt, n=n, need=need, first=h(first), clct=h(clct), clouds=h(clouds), wind=h(wind),
                              done=h(max(clouds, wind, max(times.get("vis", [rdt])))))))
    fmt = lambda x: f"{int(x)} h {round((x % 1) * 60):02d} min"
    lines = ["| Ajo (UTC) | Pää-/väliajo | Tiedostoja | Ensimmäinen | CLCT 0-30 h | Pilvet | Tuuli | Kaikki |",
             "|---|---|---|---|---|---|---|---|"]
    for hh, d in sorted(rows, key=lambda x: (x[1] or {}).get("run") or dt.datetime.min.replace(tzinfo=dt.timezone.utc)):
        if not d: lines.append(f"| {hh:02d} | - | ei listausta | | | | | |"); continue
        kind = "pää" if hh % 6 == 0 else "väli"
        lines.append(f"| {d['run']:%d.%m. %H} | {kind} | {d['n']}/{d['need']} | {fmt(d['first'])} | {fmt(d['clct'])} | "
                     f"{fmt(d['clouds'])} | {fmt(d['wind'])} | {fmt(d['done'])} |")
    text = f"Mitattu {dt.datetime.now(dt.timezone.utc):%d.%m.%Y %H:%M} UTC (ajat ajon alusta, listauksen minuuttitarkkuus)\n\n" + "\n".join(lines)
    print(text)
    s = os.environ.get("GITHUB_STEP_SUMMARY")
    if s: open(s, "a").write(text + "\n")

if __name__ == "__main__":
    sys.exit(main())
