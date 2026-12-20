#!/usr/bin/env python3
"""
Hakee NOAA GFS -tuuliennusteen (U/V) neljälle korkeudelle (10 m, 850 / 500 / 300 hPa) ja kirjoittaa
data/wind-gfs-<taso>-meta.json + data/wind-gfs-<taso>-step<NN>.json (laiska lataus, sama muoto kuin
ICON-EU:n ja HARMONIEn tuulella: U/V tavuina [-80, 80] m/s, base64).

Päätös 120 kohta 6 + Pekan päätös 2.12.2026: GFS:lle myös tuuli, jotta tuuli seuraa valittua mallia.
UUDET tiedostonimet (wind-gfs-*), nykyisiin tiedostoihin ei kosketa.

Sama lähde, alue (55-85 N, 30 W - 60 E, 0,25°), askeleet (0-60 h tunneittain, 2026-12-20; ennen 0-48 h) ja ajon valinta kuin
pilvillä: scripts/gfs_source.py. Kentät (hetkellisarvot): UGRD / VGRD tasoilla "10 m above ground",
"850 mb", "500 mb", "300 mb". Ei harvennusta: hila on jo 0,25° (ICON-EU:n tuuli 0,125°, HARMONIEn ~0,09°).

Jo julkaistu ajo ohitetaan (gh-pagesin wind-gfs-surface-meta.json, FORCE=1 ohittaa).
"""
import base64, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import run_guard
import data_schema   # kenttä schema (päätös 126)
import gfs_source as G
from gfs_source import STEPS

MODEL = "gfs"
OUT_DIR = "data"
VRANGE = (-80.0, 80.0)
LEVELS = {
    "surface": {"label": "Pinta (10 m)", "altitude_text": "10 m", "grib": "10 m above ground"},
    "850": {"label": "850 hPa (~1,5 km)", "altitude_text": "~1,5 km", "grib": "850 mb"},
    "500": {"label": "500 hPa (~5,5 km)", "altitude_text": "~5,5 km", "grib": "500 mb"},
    "300": {"label": "300 hPa (~9 km)", "altitude_text": "~9 km", "grib": "300 mb"},
}
FIELDS = {f"{c}:{k}": (p, cfg["grib"]) for k, cfg in LEVELS.items() for c, p in (("u", "UGRD"), ("v", "VGRD"))}
CLEANUP = [f"{OUT_DIR}/wind-{MODEL}-*.json"]


def quantize(arr):
    frac = np.clip((arr - VRANGE[0]) / (VRANGE[1] - VRANGE[0]), 0, 1)
    return np.round(frac * 255).astype(np.uint8)


def main():
    t_start = time.time()
    run, base, src = G.pick_run(MODEL + " tuuli", CLEANUP)
    if not run:
        print(f"VIRHE: Yhtään GFS-ajoa ei löytynyt lähteistä {G.SOURCE_ORDER}", file=sys.stderr)
        sys.exit(1)
    run_ms = int(run.timestamp() * 1000)
    print(f"Käytetään ajoa {run.isoformat()} lähteestä '{src}'")
    if os.environ.get("FORCE") != "1":
        pub = G.published_run_ms(f"wind-{MODEL}-surface-meta.json")
        if pub is not None and pub >= run_ms:
            run_guard.keep_previous(MODEL + " tuuli", f"ajo {run.isoformat()} on jo julkaistu", CLEANUP)

    t_dl = time.time()
    with ThreadPoolExecutor(G.WORKERS) as ex:
        try:
            got = list(ex.map(lambda s: G.fetch_step(base, run, s, FIELDS), STEPS))
        except Exception as e:
            run_guard.keep_previous(MODEL + " tuuli", f"haku kesken: {e}", CLEANUP)
    dl_s, dl_mb = time.time() - t_dl, sum(n for _, _, n in got) / 1e6
    try:
        run_guard.require_steps(len(got), len(STEPS))
    except run_guard.IncompleteRun as e:
        run_guard.keep_previous(MODEL + " tuuli", str(e), CLEANUP)

    os.makedirs(OUT_DIR, exist_ok=True)
    geom = None
    sizes = {k: [] for k in LEVELS}
    vmax_seen = 0.0
    for i, (step, msgs, _) in enumerate(got):
        for key in LEVELS:
            uv = {}
            for c in ("u", "v"):
                v, lats, lons = G.decode(msgs[f"{c}:{key}"])
                if geom is None:
                    geom = G.crop_geom(lats, lons)
                    print(f"Hila: {len(geom[0])} x {len(geom[1])}, lat {geom[3][0]}-{geom[3][-1]}, lon {geom[4][0]}-{geom[4][-1]}")
                sub = G.crop(v, geom)
                if not np.isfinite(sub).all():
                    run_guard.keep_previous(MODEL + " tuuli", f"askel {step} {c} {key}: puuttuvia arvoja", CLEANUP)
                vmax_seen = max(vmax_seen, float(np.abs(sub).max()))
                uv[c] = base64.b64encode(quantize(sub).tobytes()).decode("ascii")
            p = f"{OUT_DIR}/wind-{MODEL}-{key}-step{i:02d}.json"
            with open(p, "w") as f:
                json.dump({"t0": run_ms, "u": uv["u"], "v": uv["v"]}, f)
            sizes[key].append(os.path.getsize(p))

    li, lo, _, lat_out, lon_out = geom
    for key, cfg in LEVELS.items():
        meta = {
            "schema": data_schema.WIND,
            "generated": int(time.time() * 1000),
            "model": MODEL,
            "source": src,
            "level": key,
            "levelLabel": cfg["label"],
            "altitudeText": cfg["altitude_text"],
            "run": run.isoformat(),
            "lat0": float(lat_out[0]), "lat1": float(lat_out[-1]),
            "lon0": float(lon_out[0]), "lon1": float(lon_out[-1]),
            "nlat": len(li), "nlon": len(lo),
            "dlat": 0.25, "dlon": 0.25,
            "vmin": VRANGE[0], "vmax": VRANGE[1],
            "times": [run_ms + s * 3_600_000 for s in STEPS],
            "stepCount": len(STEPS),
        }
        with open(f"{OUT_DIR}/wind-{MODEL}-{key}-meta.json", "w") as f:
            json.dump(meta, f)
    tot = sum(sum(v) for v in sizes.values())
    print(f"OK: {len(LEVELS)} tasoa x {len(STEPS)} askelta x {len(li)}x{len(lo)}; lataus {dl_mb:.0f} Mt {dl_s:.0f} s, "
          f"koko haku {time.time() - t_start:.0f} s; askel ~{np.mean(sizes['surface']) / 1024:.0f} kt; "
          f"yhteensä {tot / 1e6:.1f} Mt; suurin |u|,|v| {vmax_seen:.0f} m/s")


if __name__ == "__main__":
    main()
