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
ASKELEET: 0-60 h tunnin välein (61 askelta; 2026-12-20, ennen 0-48 h). GFS:ssä on tuntiaskeleet 120 h:iin asti.
AJOT: 00/06/12/18 UTC, askel 48 valmis tyypillisesti ajo + 3 h 46 min (mitattu 82 ajosta
11.11.-2.12.2026, suurin 5 h 13 min).

Jo julkaistu ajo: jos gh-pagesin clouds-gfs-meta.json on sama tai uudempi ajo, ei
kirjoiteta mitään (FORCE=1 ohittaa). Keskeneräinen ajo: run_guard, kuten muilla malleilla.

Lähdemaininta (NOAA pyytää): "NOAA / NCEP Global Forecast System (GFS)". Dataa on muokattu
(alue rajattu, pakattu kuvaksi) -> ei saa esittää alkuperäisenä NOAA:n datana eikä antaa
ymmärtää NOAA:n tukevan sovellusta.

Yhteiset osat (lähteet, .idx, purku, rajaus): scripts/gfs_source.py (myös fetch-wind-gfs.py).
Vaatii: eccodes (tulee cfgrib-riippuvuutena, requirements.txt), numpy, Pillow.
"""
import json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import run_guard
import cloud_png
import data_schema   # kenttä schema (päätös 126)
import gfs_source as G
from gfs_source import AREA, STEPS, file_url, candidate_runs   # testit ja sim-haku.py käyttävät näitä tämän moduulin kautta
ECMWF_LON0, ECMWF_LAT0, ECMWF_LON1, ECMWF_LAT1 = AREA
SOURCES, UA, http, decode = G.SOURCES, G.UA, G.http, G.decode

MODEL = "gfs"
OUT_DIR = "data"
FIELDS = {"vals": ("TCDC", "entire atmosphere"), "valsLow": ("LCDC", "low cloud layer"),
          "valsMid": ("MCDC", "middle cloud layer"), "valsHigh": ("HCDC", "high cloud layer")}
LAYER_KEYS = ("valsLow", "valsMid", "valsHigh")
CLEANUP = [f"{OUT_DIR}/clouds-{MODEL}-*.json"]


def die(msg):
    print(f"VIRHE: {msg}", file=sys.stderr)
    sys.exit(1)


def idx_ranges(idx_text, step):
    """.idx -> {avain: (alku, loppu)} neljälle pilvikentälle (hetkellisarvot)."""
    return G.idx_ranges(idx_text, step, FIELDS)


def fetch_step(base, run, step):
    return G.fetch_step(base, run, step, FIELDS)


def main():
    t_start = time.time()
    run, base, src = G.pick_run(MODEL, CLEANUP)
    if not run:
        die(f"Yhtään GFS-ajoa ei löytynyt lähteistä {G.SOURCE_ORDER}")
    run_ms = int(run.timestamp() * 1000)
    print(f"Käytetään ajoa {run.isoformat()} lähteestä '{src}'")
    if os.environ.get("FORCE") != "1":
        pub = G.published_run_ms(f"clouds-{MODEL}-meta.json")
        if pub is not None and pub >= run_ms:
            run_guard.keep_previous(MODEL, f"ajo {run.isoformat()} on jo julkaistu", CLEANUP)

    t_dl = time.time()
    with ThreadPoolExecutor(G.WORKERS) as ex:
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
                geom = G.crop_geom(lats, lons)
                print(f"Hila: {len(geom[0])} x {len(geom[1])}, lat {geom[3][0]}-{geom[3][-1]}, lon {geom[4][0]}-{geom[4][-1]}")
            sub = G.crop(v, geom)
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
        "schema": data_schema.CLOUDS,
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
