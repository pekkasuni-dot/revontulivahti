#!/usr/bin/env python3
"""Mallien mediaani pilvitasona (päätös 179, Pekka 22.12.2026).

Lukee viiden mallin (ECMWF, ICON-EU, HARMONIE, IL (editoitu), GFS) JULKAISTUT pilviaskeleet gh-pagesilta,
näytteistää ne bilineaarisesti yhteiseen ruudukkoon ja laskee jokaiseen pisteeseen ja tuntiin mediaanin
(5 mallista 3. pienin = sama kuin alempi mediaani, päätös 74). Alue = vain se, jonka KAIKKI viisi mallia
kattavat (58–70,5° N, 4–35° E; ICON-EU 70,5° N, IL 58° N / 4° E, HARMONIE 35° E). Jos yksikin malli puuttuu
pisteestä (IL:n vino alue kaakkoiskulmassa), piste = ei dataa (255), ei mediaania neljästä.

Aika-akseli: tasatunnit, jotka KAIKKI mallit kattavat; 3 h askelin julkaistu malli (ECMWF) interpoloidaan
lineaarisesti tuntien väliin. Enintään MAX_STEPS askelta.

Tulos samassa muodossa kuin muut mallit (sovellus: CLOUD_MODELS.median, lazy):
  data/clouds-median-meta.json   (+ sources = lähdeajojen tunnisteet, missing 255)
  data/clouds-median-stepNN.json {t0 = meta.generated, vals: PNG base64}

Ei uutta: jos lähdeajot ovat samat kuin julkaistussa metassa, ei tiedostoja (exit 0) -> ei julkaisua.
  --check  vain stdlib: kirjoittaa GITHUB_OUTPUTiin new=true|false (työnkulku ohittaa riippuvuudet).
Testit tests/test_fetch_median.py.
"""
import datetime
import json
import math
import os
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import data_schema  # noqa: E402  (vain stdlib, --check toimii ilman riippuvuuksia)

BASE = os.environ.get("DATA_BASE", "https://raw.githubusercontent.com/pekkasuni-dot/revontulivahti/gh-pages/data/")
OUT = os.environ.get("OUT_DIR", "data")
UA = {"User-Agent": "revontulivahti (github.com/pekkasuni-dot/revontulivahti)"}
MODELS = ["ecmwf", "icon_eu", "harmonie", "edited", "gfs"]
# Yhteinen alue (kaikkien viiden mallin leikkaus) ja ruudukko (~5 km): leveys 0,05°, pituus 0,1° (65° N:ssa 4,7 km).
AREA = {"lat0": 58.0, "lat1": 70.5, "lon0": 4.0, "lon1": 35.0}
DLAT, DLON = 0.05, 0.1
MAX_STEPS = 55          # 0–54 h kuten HARMONIE ja IL (aikajana 48 h, päätös 174)
MISSING = 255
H = 3600_000


def get(url, attempts=3):
    for k in range(attempts):
        try:
            sep = "&" if "?" in url else "?"
            req = urllib.request.Request(url + sep + "t=" + str(int(time.time())), headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:   # verkkovirhe -> uusinta
            if k == attempts - 1:
                raise
            print(f"Uusinta ({e}): {url}", file=sys.stderr)
            time.sleep(3 * (k + 1))


def run_id(meta):
    """Lähdeajon tunniste: run (ms tai ISO) tai generated."""
    r = meta.get("run")
    if isinstance(r, (int, float)):
        return int(r)
    if isinstance(r, str):
        try:
            return int(datetime.datetime.fromisoformat(r.replace("Z", "+00:00")).timestamp() * 1000)
        except ValueError:
            pass
    return int(meta.get("generated") or 0)


def sources_of(metas):
    return {m: [run_id(metas[m]), int(metas[m].get("generated") or 0)] for m in MODELS}


def time_axis(metas):
    """Tasatunnit, jotka kaikki mallit kattavat (alku = myöhäisin ensimmäinen aika, loppu = aikaisin viimeinen)."""
    t0 = max(metas[m]["times"][0] for m in MODELS)
    t1 = min(metas[m]["times"][-1] for m in MODELS)
    t = int(math.ceil(t0 / H) * H)
    out = []
    while t <= t1 and len(out) < MAX_STEPS:
        out.append(t)
        t += H
    return out


def bracket(times, t):
    """(i, j, w): arvo = (1-w)*askel i + w*askel j. None, jos t ei ole aikojen sisällä."""
    if t in times:
        i = times.index(t)
        return i, i, 0.0
    for i in range(len(times) - 1):
        if times[i] < t < times[i + 1]:
            return i, i + 1, (t - times[i]) / (times[i + 1] - times[i])
    return None


def prev_sources():
    try:
        return get(BASE + "clouds-median-meta.json", attempts=1).get("sources")
    except Exception:
        return None


def check_only():
    try:
        metas = {m: get(BASE + f"clouds-{m}-meta.json") for m in MODELS}
        new = os.environ.get("FORCE") == "1" or prev_sources() != sources_of(metas)
    except Exception as e:   # epävarma -> lasketaan (main kertoo virheen)
        print(f"Tarkistus epäonnistui ({e})")
        new = True
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write(f"new={'true' if new else 'false'}\n")
    print("Uusi lähdeajo" if new else "Lähdeajot samat kuin julkaistussa - ei laskentaa")


def main():
    import numpy as np
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import cloud_png
    from PIL import Image
    import base64
    import io

    metas = {m: get(BASE + f"clouds-{m}-meta.json") for m in MODELS}
    src = sources_of(metas)
    if os.environ.get("FORCE") != "1" and prev_sources() == src:
        print("Lähdeajot samat kuin julkaistussa - ei uusia tiedostoja.")
        return
    axis = time_axis(metas)
    if len(axis) < 2:
        print(f"::notice title=Mallien mediaani::Yhteinen aika-akseli liian lyhyt ({len(axis)}), edellinen säilyy.")
        return

    lats = AREA["lat0"] + np.arange(int(round((AREA["lat1"] - AREA["lat0"]) / DLAT)) + 1) * DLAT
    lons = AREA["lon0"] + np.arange(int(round((AREA["lon1"] - AREA["lon0"]) / DLON)) + 1) * DLON
    LAT, LON = np.meshgrid(lats, lons, indexing="ij")

    def sampler(me):
        """Bilineaarinen näytteistys mallin hilasta (piste k = lat0 + k*dlat, AuroraCore.gridGeom); ulkopuoli NaN."""
        nlat, nlon = me["nlat"], me["nlon"]
        fi = (LAT - me["lat0"]) / (me["lat1"] - me["lat0"]) * (nlat - 1)
        fj = (LON - me["lon0"]) / (me["lon1"] - me["lon0"]) * (nlon - 1)
        ok = (fi >= -1e-9) & (fi <= nlat - 1 + 1e-9) & (fj >= -1e-9) & (fj <= nlon - 1 + 1e-9)
        i0 = np.clip(np.floor(fi).astype(int), 0, nlat - 2)
        j0 = np.clip(np.floor(fj).astype(int), 0, nlon - 2)
        ti = np.clip(fi - i0, 0, 1)
        tj = np.clip(fj - j0, 0, 1)

        def f(a):
            v = (a[i0, j0] * (1 - ti) * (1 - tj) + a[i0 + 1, j0] * ti * (1 - tj)
                 + a[i0, j0 + 1] * (1 - ti) * tj + a[i0 + 1, j0 + 1] * ti * tj)
            v[~ok] = np.nan
            return v
        return f

    samplers = {m: sampler(metas[m]) for m in MODELS}
    cache = {}

    def field(m, i):
        if (m, i) not in cache:
            st = get(BASE + f"clouds-{m}-step{i:02d}.json")
            v = st["vals"]
            if isinstance(v, str):
                a = np.array(Image.open(io.BytesIO(base64.b64decode(v))), dtype=float)
            else:
                a = np.array(v, dtype=float).reshape(metas[m]["nlat"], metas[m]["nlon"])
            miss = metas[m].get("missing")
            a[a > 100] = np.nan if miss is not None else 100
            cache[(m, i)] = samplers[m](a)
        return cache[(m, i)]

    os.makedirs(OUT, exist_ok=True)
    # Askeleen t0 = julkaisun tunniste (generated): sama tuntiakseli voi saada uudet arvot, kun jokin lähde päivittyy ->
    # sovellus (cloudGridMetaBase runKey = meta.generated) hylkää välimuistin vanhan askeleen.
    gen = int(time.time() * 1000)
    written = []
    for k, t in enumerate(axis):
        layers = []
        for m in MODELS:
            b = bracket(metas[m]["times"], t)
            i, j, w = b
            v = field(m, i) if w == 0 else field(m, i) * (1 - w) + field(m, j) * w
            layers.append(v)
        # vanhat askeleet pois muistista
        for key in [key for key in cache if metas[key[0]]["times"][key[1]] < t - 3 * H]:
            del cache[key]
        s = np.stack(layers)
        med = np.median(s, axis=0)          # 5 mallia -> 3. pienin; NaN jos yksikin puuttuu
        name = f"clouds-median-step{k:02d}.json"
        with open(os.path.join(OUT, name), "w") as f:
            json.dump({"t0": gen, "vals": cloud_png.encode_masked(med)}, f, separators=(",", ":"))
        written.append(name)

    meta = {
        "schema": data_schema.CLOUDS, "generated": gen, "model": "median",
        "run": max(v[0] for v in src.values()),
        "lat0": float(lats[0]), "lat1": float(lats[-1]), "lon0": float(lons[0]), "lon1": float(lons[-1]),
        "nlat": len(lats), "nlon": len(lons), "dlat": DLAT, "dlon": DLON,
        "missing": MISSING, "times": axis, "stepCount": len(axis),
        "hasLayers": False, "layerFiles": False, "fogFiles": False, "sources": src,
    }
    with open(os.path.join(OUT, "clouds-median-meta.json"), "w") as f:
        json.dump(meta, f, separators=(",", ":"))
    print(f"Mallien mediaani: {len(written)} askelta, {len(lats)} x {len(lons)} pistettä, lähteet {src}")


if __name__ == "__main__":
    if "--check" in sys.argv:
        check_only()
    else:
        main()
