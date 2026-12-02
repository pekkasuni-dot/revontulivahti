#!/usr/bin/env python3
"""
Hakee NOAA GFS -pilviennusteen (0,25°) ja kirjoittaa data/clouds-gfs-meta.json +
data/clouds-gfs-step<NN>.json (kokonaispilvisyys) + data/clouds-gfs-layers-step<NN>.json
(ala-, keski- ja yläpilvet). Sama muoto kuin ICON-EU:lla ja HARMONIElla (laiska lataus,
kentät harmaasävy-PNG:nä, scripts/cloud_png.py).

Päätös 120 kohta 6 (2.12.2026): GFS viidenneksi pilvimalliksi. UUDET tiedostonimet
(clouds-gfs-*), nykyisiin tiedostoihin ei kosketa -> kaupan versio 1.0 ei huomaa näitä.

LÄHDE: NOAA Open Data Dissemination (NODD), AWS-säilö noaa-gfs-bdp-pds (ei avainta);
varalla NOAA:n oma NOMADS-palvelin (sama hakemistorakenne). Tiedosto
gfs.<pvm>/<HH>/atmos/gfs.t<HH>z.pgrb2.0p25.f<FFF> on koko maapallo ja kaikki muuttujat
(~500 Mt), joten siitä haetaan VAIN tarvittavat neljä GRIB-viestiä tavualueina
.idx-tiedoston perusteella (~0,8 Mt / kenttä).

KENTÄT (hetkellisarvot, EI jakson keskiarvoja "0-N hour ave"):
  TCDC:entire atmosphere, LCDC:low cloud layer, MCDC:middle cloud layer, HCDC:high cloud layer
  (arvot valmiiksi prosentteina 0-100). Askel 0 on analyysi ("anl").

ALUE: sama kuin ECMWF (model_areas.py ECMWF_*): 55-85 N, 30 W - 60 E, 0,25° = 121 x 361.
ASKELEET: 0-48 h tunnin välein (49 askelta). GFS:ssä on tuntiaskeleet 120 h:iin asti.
AJOT: 00/06/12/18 UTC, askel 48 valmis tyypillisesti ajo + 3 h 46 min (mitattu 82 ajosta
11.11.-2.12.2026, suurin 5 h 13 min).

Jo julkaistu ajo: jos gh-pagesin clouds-gfs-meta.json on sama tai uudempi ajo, ei
kirjoiteta mitään (FORCE=1 ohittaa). Keskeneräinen ajo: run_guard, kuten muilla malleilla.

Lähdemaininta (NOAA pyytää): "NOAA / NCEP Global Forecast System (GFS)". Dataa on muokattu
(alue rajattu, pakattu kuvaksi) -> ei saa esittää alkuperäisenä NOAA:n datana eikä antaa
ymmärtää NOAA:n tukevan sovellusta.

Vaatii: eccodes (tulee cfgrib-riippuvuutena, requirements.txt), numpy, Pillow.
"""
import datetime, json, os, sys, time, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from model_areas import ECMWF_LON0, ECMWF_LAT0, ECMWF_LON1, ECMWF_LAT1   # GFS: sama alue kuin ECMWF
import run_guard
import cloud_png

MODEL = "gfs"
OUT_DIR = "data"
STEPS = list(range(0, 49))          # 0-48 h tunneittain
RUN_EVERY_H = 6
FIELDS = {"vals": ("TCDC", "entire atmosphere"), "valsLow": ("LCDC", "low cloud layer"),
          "valsMid": ("MCDC", "middle cloud layer"), "valsHigh": ("HCDC", "high cloud layer")}
LAYER_KEYS = ("valsLow", "valsMid", "valsHigh")
SOURCES = {
    "aws": "https://noaa-gfs-bdp-pds.s3.amazonaws.com",
    "nomads": "https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod",
}
SOURCE_ORDER = [s for s in os.environ.get("GFS_SOURCES", "aws,nomads").split(",") if s in SOURCES]
PAGES_RAW = "https://raw.githubusercontent.com/pekkasuni-dot/revontulivahti/gh-pages/data/"
UA = {"User-Agent": "revontulivahti (github.com/pekkasuni-dot/revontulivahti)"}
CLEANUP = [f"{OUT_DIR}/clouds-{MODEL}-*.json"]
WORKERS = 6


def die(msg):
    print(f"VIRHE: {msg}", file=sys.stderr)
    sys.exit(1)


def file_url(base, run, step):
    return f"{base}/gfs.{run:%Y%m%d}/{run:%H}/atmos/gfs.t{run:%H}z.pgrb2.0p25.f{step:03d}"


def http(url, rng=None, head=False, timeout=60, tries=3):
    """-> tavut (GET) / True (HEAD) / None (404). Muu virhe uusitaan, lopuksi poikkeus."""
    last = None
    for i in range(tries):
        try:
            h = dict(UA)
            if rng:
                h["Range"] = f"bytes={rng[0]}-{rng[1]}"
            with urllib.request.urlopen(urllib.request.Request(url, headers=h, method="HEAD" if head else "GET"), timeout=timeout) as r:
                return True if head else r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return None
            last = e
        except Exception as e:
            last = e
        time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url}: {last}")


def idx_ranges(idx_text, step):
    """.idx -> {avain: (alku, loppu)} neljälle kentälle. Rivi: n:offset:d=...:PARAM:taso:aika:"""
    when = "anl" if step == 0 else f"{step} hour fcst"
    lines = [l.split(":") for l in idx_text.splitlines() if l.strip()]
    out = {}
    for k, p in enumerate(lines):
        for key, (param, level) in FIELDS.items():
            if len(p) > 5 and p[3] == param and p[4] == level and p[5] == when:
                if k + 1 >= len(lines):
                    raise RuntimeError(f"kenttä {param} on tiedoston viimeinen viesti (askel {step})")
                out[key] = (int(p[1]), int(lines[k + 1][1]) - 1)
    missing = [k for k in FIELDS if k not in out]
    if missing:
        raise RuntimeError(f"askel {step}: kentät puuttuvat .idx:stä: {missing}")
    return out


def candidate_runs(now=None):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    base = now.replace(minute=0, second=0, microsecond=0)
    base -= datetime.timedelta(hours=base.hour % RUN_EVERY_H)
    return [base - datetime.timedelta(hours=RUN_EVERY_H * k) for k in range(0, 5)]


def published_run_ms():
    """gh-pagesilla jo julkaistun ajon aika (ms) tai None."""
    try:
        m = json.loads(http(PAGES_RAW + f"clouds-{MODEL}-meta.json", timeout=20, tries=1) or b"null")
        r = m and m.get("run")
        if isinstance(r, str):
            return int(datetime.datetime.fromisoformat(r).timestamp() * 1000)
        return int(r) if r else None
    except Exception:
        return None


def pick_run(base):
    try:
        return run_guard.pick_complete_run(
            candidate_runs(), lambda r: [file_url(base, r, s) + ".idx" for s in STEPS],
            lambda u: bool(http(u, head=True, timeout=20, tries=2)))
    except run_guard.IncompleteRun as e:
        run_guard.keep_previous(MODEL, str(e), CLEANUP)
    except LookupError:
        return None


_dec = threading.Lock()   # eccodes ei ole säieturvallinen


def decode(msg):
    """GRIB2-viesti -> (2D-taulukko N->S x 0..360, lats, lons)."""
    import eccodes
    with _dec:
        h = eccodes.codes_new_from_message(msg)
        try:
            ni, nj = eccodes.codes_get(h, "Ni"), eccodes.codes_get(h, "Nj")
            v = eccodes.codes_get_values(h).reshape(nj, ni)
            la0 = eccodes.codes_get(h, "latitudeOfFirstGridPointInDegrees")
            la1 = eccodes.codes_get(h, "latitudeOfLastGridPointInDegrees")
            lo0 = eccodes.codes_get(h, "longitudeOfFirstGridPointInDegrees")
            lats = np.linspace(la0, la1, nj)
            lons = lo0 + np.arange(ni) * (360.0 / ni)
            return v, lats, lons
        finally:
            eccodes.codes_release(h)


def fetch_step(base, run, step):
    url = file_url(base, run, step)
    idx = http(url + ".idx")
    if idx is None:
        raise RuntimeError(f"askel {step}: .idx puuttuu")
    out, n = {}, 0
    for key, rng in idx_ranges(idx.decode(), step).items():
        b = http(url, rng)
        if b is None or b[:4] != b"GRIB":
            raise RuntimeError(f"askel {step} {key}: tavualuehaku epäonnistui")
        out[key] = b
        n += len(b)
    return step, out, n


def main():
    t_start = time.time()
    run = base = src = None
    for s in SOURCE_ORDER:
        try:
            run = pick_run(SOURCES[s])
        except Exception as e:
            print(f"Lähde '{s}' ei vastaa: {e}", file=sys.stderr)
            run = None
        if run:
            base, src = SOURCES[s], s
            break
    if not run:
        die(f"Yhtään GFS-ajoa ei löytynyt lähteistä {SOURCE_ORDER}")
    run_ms = int(run.timestamp() * 1000)
    print(f"Käytetään ajoa {run.isoformat()} lähteestä '{src}'")
    if os.environ.get("FORCE") != "1":
        pub = published_run_ms()
        if pub is not None and pub >= run_ms:
            run_guard.keep_previous(MODEL, f"ajo {run.isoformat()} on jo julkaistu", CLEANUP)

    t_dl = time.time()
    with ThreadPoolExecutor(WORKERS) as ex:
        try:
            got = list(ex.map(lambda s: fetch_step(base, run, s), STEPS))
        except Exception as e:
            run_guard.keep_previous(MODEL, f"haku kesken: {e}", CLEANUP)
    dl_s, dl_mb = time.time() - t_dl, sum(n for _, _, n in got) / 1e6
    try:
        run_guard.require_steps(len(got), len(STEPS))
    except run_guard.IncompleteRun as e:
        run_guard.keep_previous(MODEL, str(e), CLEANUP)

    os.makedirs(OUT_DIR, exist_ok=True)
    geom = None
    sizes = {"step": [], "layers": []}
    for i, (step, msgs, _) in enumerate(got):
        enc = {}
        for key, msg in msgs.items():
            v, lats, lons = decode(msg)
            if geom is None:
                # Pituusasteet normalisoidaan -180..180 ennen rajausta (konventio vaihtelee, CLAUDE.md).
                ln = ((lons + 180.0) % 360.0) - 180.0
                li = np.where((lats >= ECMWF_LAT0 - 1e-6) & (lats <= ECMWF_LAT1 + 1e-6))[0]
                lo = np.where((ln >= ECMWF_LON0 - 1e-6) & (ln <= ECMWF_LON1 + 1e-6))[0]
                lo = lo[np.argsort(ln[lo])]
                south_first = lats[li[0]] < lats[li[-1]]
                lat_out = np.sort(lats[li])
                geom = (li, lo, south_first, lat_out, ln[lo])
                print(f"Hila: {len(li)} x {len(lo)}, lat {lat_out[0]}-{lat_out[-1]}, lon {ln[lo][0]}-{ln[lo][-1]}")
            li, lo, south_first, lat_out, lon_out = geom
            sub = v[np.ix_(li, lo)]
            if not south_first:
                sub = sub[::-1, :]          # rivit etelästä pohjoiseen
            if not np.isfinite(sub).all():
                run_guard.keep_previous(MODEL, f"askel {step} {key}: puuttuvia arvoja", CLEANUP)
            enc[key] = cloud_png.encode(np.clip(np.round(sub), 0, 100).astype(np.uint8))
        p = f"{OUT_DIR}/clouds-{MODEL}-step{i:02d}.json"
        with open(p, "w") as f:
            json.dump({"t0": run_ms, "vals": enc["vals"]}, f)
        sizes["step"].append(os.path.getsize(p))
        p = f"{OUT_DIR}/clouds-{MODEL}-layers-step{i:02d}.json"
        with open(p, "w") as f:
            json.dump({"t0": run_ms, **{k: enc[k] for k in LAYER_KEYS}}, f)
        sizes["layers"].append(os.path.getsize(p))

    li, lo, _, lat_out, lon_out = geom
    meta = {
        "generated": int(time.time() * 1000),
        "model": MODEL,
        "source": src,
        "run": run.isoformat(),
        "lat0": float(lat_out[0]), "lat1": float(lat_out[-1]),
        "lon0": float(lon_out[0]), "lon1": float(lon_out[-1]),
        "nlat": len(li), "nlon": len(lo),
        "dlat": 0.25, "dlon": 0.25,
        "hasLayers": True,
        "layerFiles": True,
        "fogFiles": False,
        "times": [run_ms + s * 3_600_000 for s in STEPS],
        "stepCount": len(STEPS),
    }
    with open(f"{OUT_DIR}/clouds-{MODEL}-meta.json", "w") as f:
        json.dump(meta, f)
    age_min = (time.time() - run.timestamp()) / 60
    print(f"OK: {len(STEPS)} askelta x {meta['nlat']}x{meta['nlon']}; lataus {dl_mb:.0f} Mt {dl_s:.0f} s, "
          f"koko haku {time.time() - t_start:.0f} s; askel ~{np.mean(sizes['step']) / 1024:.0f} kt, "
          f"kerrokset ~{np.mean(sizes['layers']) / 1024:.0f} kt; yhteensä {(sum(sizes['step']) + sum(sizes['layers'])) / 1e6:.2f} Mt; "
          f"ajon ikä hakuhetkellä {age_min:.0f} min")


if __name__ == "__main__":
    main()
