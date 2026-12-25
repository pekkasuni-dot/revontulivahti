"""Yhdistetty ennuste (mallien mediaani) 7 vrk -ruutuihin (päätös 185, 25.12.2026).

fetch-ecmwf-7d.py kutsuu tätä: samoihin ruututiedostoihin (data/e7d-*.json) lisätään kentät medFrom, medN ja med,
joten julkaistavien tiedostojen määrä (R2-kirjoitukset) ei kasva. Karttatason mediaani (fetch-clouds-median.py,
päätös 179: aina 5 mallia) ulottuu noin 50 h; tämä jatkaa siitä eteenpäin niillä malleilla, joilla tunti on:
  ECMWF (tämän haun oma tcc), GFS (384 h) ja IL (n. 9 vrk) koko jakson, ICON-EU 120 h ajon alusta.
HARMONIE (+66 h) ei ole mukana: se loppuisi kesken kolmannen yön.

Mediaani = np.median: 3 mallia -> keskimmäinen, 4 mallia -> kahden keskimmäisen keskiarvo.
Askel lasketaan vain, kun malleja on vähintään MIN_MODELS (medN muuten 0 -> sovellus näyttää ECMWF:n kuten ennen).
Mallimäärä on sama koko askeleella: jos askeleen malli puuttuu pisteestä (IL:n vino alue), piste = MISSING.
Yhden mallin haun virhe EI kaada 7 vrk -hakua: malli jää pois ja lokiin tulee ::warning.

Samat haetut kentät tallennetaan myös malleittain (päätös 186): ruudun kenttä models = {malli: {from, tcc}}, jotta
valittu säämalli jatkuu 7 vrk -välilehdellä niin pitkälle kuin se ulottuu. Ei uusia hakuja eikä uusia tiedostoja.

Testit tests/test_week_median.py.
"""
import datetime
import glob
import os
import tempfile
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np

H = 3600_000
MISSING = 255
MIN_MODELS = 3
FROM_H = 36              # ensimmäinen askel aikaisintaan 36 h päässä: karttataso kattaa ~50 h ja päivittyy tunneittain
ICON_LAST_H = 120        # pääajot 00/06/12/18: 0-78 h tunneittain, 81-120 h 3 h välein
# = fetch-clouds-median.py AREA (testi vertaa): sovellus näyttää yhdistetyn ennusteen vain tällä alueella
AREA = {"lat0": 58.0, "lat1": 70.5, "lon0": 4.0, "lon1": 35.0}
UA = {"User-Agent": "revontulivahti (github.com/pekkasuni-dot/revontulivahti)"}


def dt(ms):
    return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc)


def first_step(times_ms, now_ms):
    """Ensimmäinen laskettava askel (indeksi)."""
    return next((i for i, t in enumerate(times_ms) if t >= now_ms + FROM_H * H), len(times_ms))


def bilinear(a, lats, lons, lat_out, lon_out):
    """Nouseva säännöllinen hila -> kohdepisteet; hilan ulkopuoli ja NaN-naapurit NaN."""
    fi = (np.asarray(lat_out) - lats[0]) / (lats[-1] - lats[0]) * (len(lats) - 1)
    fj = (np.asarray(lon_out) - lons[0]) / (lons[-1] - lons[0]) * (len(lons) - 1)
    ok = np.outer((fi >= -1e-6) & (fi <= len(lats) - 1 + 1e-6), (fj >= -1e-6) & (fj <= len(lons) - 1 + 1e-6))
    i0 = np.clip(np.floor(fi + 1e-9).astype(int), 0, len(lats) - 2)
    j0 = np.clip(np.floor(fj + 1e-9).astype(int), 0, len(lons) - 2)
    ti = np.clip(fi - i0, 0, 1)[:, None]
    tj = np.clip(fj - j0, 0, 1)[None, :]
    out = np.zeros(ok.shape)
    # Nollapainoinen naapuri ei saa levittää NaN:ia (kohdepiste täsmälleen hilapisteessä).
    for ii, wi in ((i0, 1 - ti), (i0 + 1, ti)):
        for jj, wj in ((j0, 1 - tj), (j0 + 1, tj)):
            w = np.where(wi * wj < 1e-6, 0, wi * wj)
            out += np.where(w > 0, a[np.ix_(ii, jj)] * w, 0)
    out[~ok] = np.nan
    return out


def combine(ecmwf, others):
    """ecmwf (askel, lat, lon) %, others = {malli: {askel: (lat, lon) %}} -> (med uint8, medN lista)."""
    med = np.full(ecmwf.shape, MISSING, np.uint8)
    counts = []
    for k in range(len(ecmwf)):
        layers = [ecmwf[k]] + [o[k] for o in others.values() if k in o]
        if len(layers) < MIN_MODELS:
            counts.append(0)
            continue
        m = np.median(np.stack(layers), axis=0)      # NaN, jos yksikin askeleen malli puuttuu pisteestä
        ok = np.isfinite(m)
        med[k][ok] = np.clip(np.round(m[ok]), 0, 100).astype(np.uint8)
        counts.append(len(layers))
    return med, counts


def model_layers(others, shape):
    """{malli: {askel: (lat, lon) %}} -> {malli: uint8 (askel, lat, lon)}, viimeiseen askeleeseen asti; puuttuva = MISSING."""
    out = {}
    for name, o in others.items():
        if not o:
            continue
        a = np.full((max(o) + 1,) + tuple(shape), MISSING, np.uint8)
        for k, v in o.items():
            ok = np.isfinite(v)
            a[k][ok] = np.clip(np.round(v[ok]), 0, 100).astype(np.uint8)
        out[name] = a
    return out


# --- mallien haut: {askeleen indeksi: (lat, lon) %} kohdehilassa ------------------------------------------------
def fetch_gfs(times, lats, lons):
    import gfs_source as G
    fields = {"tcc": ("TCDC", "entire atmosphere")}
    for s in G.SOURCE_ORDER:
        base = G.SOURCES[s]
        for run in G.candidate_runs():
            r0 = int(run.timestamp() * 1000)
            steps = [(t - r0) // H for t in times]
            if not G.http(G.file_url(base, run, steps[-1]) + ".idx", head=True, timeout=20, tries=2):
                continue
            print(f"  GFS-ajo {run:%Y-%m-%dT%H}Z ({s}), askeleet {steps[0]}-{steps[-1]} h")
            with ThreadPoolExecutor(G.WORKERS) as ex:
                msgs = list(ex.map(lambda st: G.fetch_step(base, run, st, fields)[1]["tcc"], steps))
            out = {}
            for k, msg in enumerate(msgs):
                v, la, lo = G.decode(msg)
                geom = G.crop_geom(la, lo)
                out[k] = bilinear(G.crop(v, geom), geom[3], geom[4], lats, lons)
            return out
    raise RuntimeError("täydellistä GFS-ajoa ei löytynyt")


def fetch_icon(times, lats, lons):
    import icon_eu_native as I

    def exists(u):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, method="HEAD", headers=UA), timeout=20) as r:
                return r.status == 200
        except Exception:
            return False
    now = datetime.datetime.now(datetime.timezone.utc).replace(minute=0, second=0, microsecond=0)
    runs = [now - datetime.timedelta(hours=now.hour % 6 + 6 * k) for k in range(5)]
    run = next((r for r in runs if exists(I.url(r, "CLCT", ICON_LAST_H))), None)
    if run is None:
        raise RuntimeError("ICON-EU:n pääajoa (+120 h) ei löytynyt")
    r0 = int(run.timestamp() * 1000)
    todo = [(k, (t - r0) // H) for k, t in enumerate(times) if (t - r0) // H <= ICON_LAST_H]
    print(f"  ICON-EU-ajo {run:%Y-%m-%dT%H}Z, {len(todo)} askelta")
    if not todo:
        return {}
    rg = I.regridder_for(run, [r for r in runs if r < run])
    out = {}
    for k, st in todo:
        vals, uuid = I.read_values(I._get(I.url(run, "CLCT", st)))
        out[k] = bilinear(rg(vals, uuid), rg.lat, rg.lon, lats, lons)
    return out


def fetch_il(times, lats, lons):
    """Ilmatieteen laitoksen editoitu ennuste (sama tuote kuin fetch-clouds-edited.py)."""
    import cfgrib
    from model_areas import EDITED_BBOX
    iso = lambda ms: dt(ms).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731
    url = "https://opendata.fmi.fi/download?" + urllib.parse.urlencode({
        "producer": "pal_skandinavia", "param": "TotalCloudCover", "bbox": EDITED_BBOX,
        "starttime": iso(times[0]), "endtime": iso(times[-1]), "timestep": 180, "format": "grib2",
        "projection": "EPSG:4326"})
    tmp = tempfile.mktemp(suffix=".grib2")
    try:
        for a in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(tmp, "wb") as f:
                    f.write(r.read())
                break
            except Exception:
                if a == 2:
                    raise
                time.sleep(5)
        ds = cfgrib.open_datasets(tmp, backend_kwargs={"indexpath": ""})
        da = next(d[n] for d in ds for n in d.data_vars).load()
    finally:
        for f in [tmp] + glob.glob(tmp + ".*.idx"):
            if os.path.exists(f):
                os.unlink(f)
    la, lo = da.latitude.values, da.longitude.values
    v = np.asarray(da.values, dtype=float)
    if la[0] > la[-1]:
        la, v = la[::-1], v[:, ::-1, :]
    v[(v < -0.5) | (v > 100.5)] = np.nan
    valid = [int(x) for x in np.atleast_1d(da.valid_time.values).astype("datetime64[ms]").astype("int64")]
    print(f"  IL {iso(valid[0])} - {iso(valid[-1])}, {len(valid)} askelta, hila {v.shape[1:]}")
    # GRIBin viiteaika voi poiketa tasatunnista (editointihetki) -> lähin askel, enintään 30 min
    out = {}
    for k, t in enumerate(times):
        j = min(range(len(valid)), key=lambda i: abs(valid[i] - t))
        if abs(valid[j] - t) <= H // 2:
            out[k] = bilinear(v[j], la, lo, lats, lons)
    return out


FETCHERS = {"gfs": fetch_gfs, "edited": fetch_il, "icon_eu": fetch_icon}


def build(tcc_pct, times_ms, lats, lons, now_ms=None, fetchers=None):
    """tcc_pct (askel, lat S->N, lon W->E) % -> {"from", "n", "med"(askel - from, lat, lon),
    "models" {malli: (askel - from, lat, lon)}} tai None. Alle MIN_MODELS mallia: "med" None, mallit silti mukana."""
    now_ms = now_ms or int(time.time() * 1000)
    k0 = first_step(times_ms, now_ms)
    times = times_ms[k0:]
    if not times:
        return None
    others = {}
    for name, fn in (fetchers or FETCHERS).items():
        t0 = time.time()
        try:
            others[name] = fn(times, lats, lons)
            print(f"  {name}: {len(others[name])}/{len(times)} askelta, {time.time() - t0:.0f} s")
        except Exception as e:
            print(f"::warning title=Yhdistetty ennuste 7 vrk::{name} jää pois: {type(e).__name__}: {str(e)[:200]}")
    models = model_layers(others, tcc_pct.shape[1:])
    if not models:
        return None
    med, n = combine(tcc_pct[k0:], others)
    # Alueen ulkopuolella ei yhdistettyä ennustetta (sama alue kuin kartalla).
    la, lo = np.asarray(lats), np.asarray(lons)
    med[:, (la < AREA["lat0"] - 1e-6) | (la > AREA["lat1"] + 1e-6), :] = MISSING
    med[:, :, (lo < AREA["lon0"] - 1e-6) | (lo > AREA["lon1"] + 1e-6)] = MISSING
    if not any(n):
        return {"from": k0, "n": None, "med": None, "models": models}
    print(f"Yhdistetty ennuste: {dt(times[0]):%d.%m. %H}Z - {dt(times[-1]):%d.%m. %H}Z, mallien määrä askelittain {n}")
    return {"from": k0, "n": n, "med": med, "models": models}
