#!/usr/bin/env python3
"""
2026-12-04 (DWD:n hakemistomuutos): vanha weather/nwp/icon-eu/grib/ poistettiin (viimeinen ajo
2026-12-03 00 UTC). Data haetaan nyt v1-hakemistosta, jossa ICON-EU on VAIN mallin omassa kolmiohilassa;
icon_eu_native.py interpoloi sen samaan 0,0625°-ruudukkoon kuin entinen regular-lat-lon-tuote ->
julkaistu data ennallaan. Alla olevat tiedostonimikuvaukset ovat historiaa.

Hakee DWD ICON-EU -tuuliennusteen (U/V-komponentit) NELJALLE korkeudelle
(pinta 10 m, 850/500/300 hPa) SUORAAN DWD:n avoimesta datasta
(opendata.dwd.de, GRIB2) ja kirjoittaa per taso
data/wind-icon_eu-<taso>-meta.json + data/wind-icon_eu-<taso>-step00..30.json.

Vahvistettu OIKEALLA hakemistolistauksella (ei oletettu):
- Pinta: hakemistot u_10m/v_10m, tiedostot
  icon-eu_europe_regular-lat-lon_single-level_<run>_<step>_U_10M.grib2.bz2
  (ja _V_10M) - sama "single-level"-rakenne kuin pilvien CLCT.
- Painepinnat: hakemistot u/v SISALTAVAT SEKA "model-level" (hybridipinnat,
  EI haluttuja) etta "pressure-level" (hPa-tasot, NAMA halutaan) -tiedostoja
  SAMASSA hakemistossa - tiedostonimi sisaltaa tyypin ("pressure-level")
  ja hPa-arvon: icon-eu_europe_regular-lat-lon_pressure-level_<run>_<step>_
  <hPa>_U.grib2.bz2. Todennettu etta 850/500/300 hPa ovat kaikki saatavilla,
  tunneittain 0-78 h asti (sama kuin CLCT).

ALUE: model_areas.py:n ICON_EU_LAT0/LAT1 (55-70,5 N, sama kuin pilvi-ICON-EU),
pituusaste = DWD:n koko natiivialue (ei rajata, sama kuin pilvi-ICON-EU) -
TASMALLEEN sama alue kuin fetch-clouds-icon_eu.py.

HORISONTTI: 0-30 h tunneittain (31 askelta), sama kuin pilvi-ICON-EU.

TIEDOSTOMUOTO: meta + per-askel-tiedostot, sama periaate kuin pilvi-
ICON-EU:ssa (ks. fetch-clouds-icon_eu.py:n docstring) - selain lataa
vain 1-2 askelta kerrallaan.

Vaatii: eccodes, scipy, numpy (requirements.txt).
"""

import base64, datetime, json, os, sys, time
import urllib.request
import numpy as np
from model_areas import ICON_EU_LAT0, ICON_EU_LAT1
import run_guard   # keskeneräinen ajo (KATSELMOINTI 1.13)
from grid_resample import Resampler   # keskitetty harvennus (2026-10-23)
import icon_eu_native   # DWD:n v1-hakemisto + kolmiohilan interpolointi (2026-12-04)
import data_schema   # kenttä schema (päätös 126)
STEPS = list(range(0, 61))         # 0-60 h tunneittain, sama kuin pilvi-ICON-EU (2026-12-20)
RUN_HOURS = [0, 6, 12, 18]   # 2026-12-20: vain pääajot (+120 h), väliajot ulottuvat vain 30 h:iin

TARGET_LAT0, TARGET_LAT1 = ICON_EU_LAT0, ICON_EU_LAT1
# RESOLUUTIO (2026-10, muutos samassa yhteydessa kuin pilvi-ICON-EU:n
# noston natiiviin ~7 km:iin, ks. fetch-clouds-icon_eu.py): tuuli
# jatetaan TARKOITUKSELLA karkeammaksi kuin pilvi - "~10-15 km riittaa"
# (kayttajan pyynto) - STRIDE=2 = natiivi 0,0625 deg * 2 = 0,125 deg
# (~13,9 km), karkeampi kuin pilvien STRIDE=1 mutta tarkempi kuin
# vanha yhteinen STRIDE=4 (~28 km).
STRIDE = 2
VRANGE = (-80.0, 80.0)
OUT_DIR = "data"
MODEL = "icon_eu"

# (dir, tiedostotyyppi, hPa-arvo tai None pinnalle)
LEVELS = {
    "surface": {"label": "Pinta (10 m)", "altitude_text": "10 m",
                "u_dir": "u_10m", "v_dir": "v_10m", "u_code": "U_10M", "v_code": "V_10M",
                "kind": "single-level", "hpa": None},
    "850": {"label": "850 hPa (~1,5 km)", "altitude_text": "~1,5 km",
            "u_dir": "u", "v_dir": "v", "u_code": "U", "v_code": "V",
            "kind": "pressure-level", "hpa": 850},
    "500": {"label": "500 hPa (~5,5 km)", "altitude_text": "~5,5 km",
            "u_dir": "u", "v_dir": "v", "u_code": "U", "v_code": "V",
            "kind": "pressure-level", "hpa": 500},
    "300": {"label": "300 hPa (~9 km)", "altitude_text": "~9 km",
            "u_dir": "u", "v_dir": "v", "u_code": "U", "v_code": "V",
            "kind": "pressure-level", "hpa": 300},
}


def die(msg):
    print(f"VIRHE: {msg}", file=sys.stderr)
    sys.exit(1)


if len(sys.argv) != 2 or sys.argv[1] not in LEVELS:
    die(f"Kaytto: python3 {sys.argv[0]} <{'|'.join(LEVELS)}>")

level_key = sys.argv[1]
cfg = LEVELS[level_key]
CLEANUP = [f"{OUT_DIR}/wind-{MODEL}-{level_key}-*.json"]   # keskeneräinen ajo -> ei osittaisia tiedostoja


def url_for(run_dt, field_dir, field_code, step, hpa):
    # 2026-12-04: DWD:n v1-hakemisto (vanha icon-eu/grib/ poistettu), ks. icon_eu_native.py.
    # field_dir ei enää käytössä (v1: hakemisto = suureen koodi).
    return icon_eu_native.url(run_dt, field_code, step, hpa if cfg["kind"] == "pressure-level" else None)


def url_exists(url):
    try:
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except Exception:
        return False


def candidate_runs():
    now = datetime.datetime.now(datetime.timezone.utc).replace(
        minute=0, second=0, microsecond=0)
    out = []
    for back in range(0, 8):
        cand = now - datetime.timedelta(hours=now.hour % 3) - datetime.timedelta(hours=3 * back)
        if cand.hour in RUN_HOURS:
            out.append(cand)
    return out


def run_urls(run_dt):
    """Tämän tason KAIKKI tiedostot (u ja v, jokainen askel)."""
    return [url_for(run_dt, d, c, s, cfg["hpa"]) for s in STEPS
            for d, c in ((cfg["u_dir"], cfg["u_code"]), (cfg["v_dir"], cfg["v_code"]))]


def pick_latest_run():
    """Uusin ajo, jonka tämän tason KAIKKI u/v-askeleet on julkaistu (2026-10-22,
       KATSELMOINTI 1.13: ennen tarkistettiin vain pilvien CLCT-askel 000)."""
    try:
        return run_guard.pick_complete_run(candidate_runs(), run_urls, url_exists)
    except run_guard.IncompleteRun as e:
        run_guard.keep_previous(f"{MODEL} {level_key}", str(e), CLEANUP)
    except LookupError:
        die("Yhtakaan ICON-EU-ajoa ei loytynyt viimeisen 24 h ajalta")


def download_grib(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()   # v1: pakkaamaton GRIB2
        except Exception as e:
            if getattr(e, "code", None) == 404:   # ajo keskeneräinen (KATSELMOINTI 1.13)
                run_guard.keep_previous(f"{MODEL} {level_key}", f"tiedosto puuttuu ({url})", CLEANUP)
            if attempt == 2:
                die(f"Lataus epaonnistui ({url}): {e}")
            time.sleep(3 * (attempt + 1))


REGRID = None


def parse_grib(raw_bytes):
    """GRIB2 (kolmiohila) -> (data 2D, lat 1D, lon 1D) 0,0625°-ruudukossa (icon_eu_native.py)."""
    vals, uuid = icon_eu_native.read_values(raw_bytes)
    return REGRID(vals, uuid), REGRID.lat, REGRID.lon


run = pick_latest_run()
print(f"Kaytetaan ajoa: {run.isoformat()}")
REGRID = icon_eu_native.regridder_for(run, [r for r in candidate_runs() if r < run])

grid_computed = False
lat_out = lon_out = None
nlat = nlon = None
lat_block0 = n_lat_native = n_lon_native = None
RS = None

os.makedirs(OUT_DIR, exist_ok=True)


step_sizes_kb = []
for step_idx, step in enumerate(STEPS):
    print(f"Askel {step:03d} h ...")
    field_bytes = {}
    for comp, field_dir, field_code in (("u", cfg["u_dir"], cfg["u_code"]),
                                          ("v", cfg["v_dir"], cfg["v_code"])):
        raw = download_grib(url_for(run, field_dir, field_code, step, cfg["hpa"]))
        data, lat_native, lon_native = parse_grib(raw)

        if not grid_computed:
            lat_native_idx = [i for i, v in enumerate(lat_native)
                               if TARGET_LAT0 - 1e-6 <= v <= TARGET_LAT1 + 1e-6]
            lat_block0 = lat_native_idx[0]
            n_lat_native = len(lat_native_idx)
            n_lon_native = len(lon_native)
            # Harvennus keskitetysti (grid_resample.py): arvo hilapisteen
            # kohdalla, hila natiivin päästä päähän (ennen: lohkon keskiarvo
            # lohkon lounaiskulmassa).
            RS = Resampler(lat_native[lat_block0:lat_block0 + n_lat_native], lon_native, STRIDE)
            lat_out, lon_out = RS.lat, RS.lon
            nlat, nlon = len(lat_out), len(lon_out)
            print(f"  Hila: {nlat} x {nlon} (keskitetty, askel {STRIDE}), "
                  f"lat {lat_out[0]}-{lat_out[-1]}, lon {lon_out[0]}-{lon_out[-1]}")
            grid_computed = True

        frac = (RS(data[lat_block0:lat_block0 + n_lat_native, :]) - VRANGE[0]) / (VRANGE[1] - VRANGE[0])
        field_bytes[comp] = np.clip(np.round(frac * 255), 0, 255).astype(np.uint8).tobytes()

    step_path = f"{OUT_DIR}/wind-{MODEL}-{level_key}-step{step_idx:02d}.json"
    with open(step_path, "w") as f:
        json.dump({"t0": int(run.timestamp() * 1000) + STEPS[0] * 3_600_000,   # ajon tunniste = metan times[0]
                   "u": base64.b64encode(field_bytes["u"]).decode("ascii"),
                    "v": base64.b64encode(field_bytes["v"]).decode("ascii")}, f)
    step_sizes_kb.append(os.path.getsize(step_path) / 1024)

times_ms = [int(run.timestamp() * 1000) + s * 3_600_000 for s in STEPS]

meta = {
    "schema": data_schema.WIND,
    "generated": int(time.time() * 1000),
    "model": MODEL,
    "level": level_key,
    "levelLabel": cfg["label"],
    "altitudeText": cfg["altitude_text"],
    "run": run.isoformat(),
    **RS.meta(),   # lat0/lat1/lon0/lon1, nlat/nlon, dlat = (lat1-lat0)/(nlat-1) tarkasti
    "vmin": VRANGE[0], "vmax": VRANGE[1],
    "times": times_ms,
    "stepCount": len(STEPS),
}
meta_path = f"{OUT_DIR}/wind-{MODEL}-{level_key}-meta.json"
with open(meta_path, "w") as f:
    json.dump(meta, f)

total_kb = sum(step_sizes_kb) + os.path.getsize(meta_path) / 1024
print(f"OK: {level_key}: {len(STEPS)} askelta x {nlat}x{nlon} -> {meta_path} + {len(STEPS)} step-tiedostoa "
      f"(yht. ~{total_kb:.0f} KB, keskim. ~{total_kb/len(STEPS):.0f} KB/askel)")
