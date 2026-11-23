#!/usr/bin/env python3
"""Onko mallista uusi ajo, jota ei ole vielä julkaistu? (vaihe 3, 2026-11-23, Julkaisutarkistus 2 kohta 3.3)

Ajetaan datatyönkulun alussa ENNEN riippuvuuksien asennusta (vain stdlib). Tulos GITHUB_OUTPUTiin:
new=true|false ja reason. false -> työnkulku lopettaa (ei pip/apt-asennusta, ei hakua, ei julkaisua).

PERIAATE: false VAIN, kun on varmaa, ettei hakuskripti saisi uudempaa ajoa kuin jo julkaistu. Mikä tahansa
epävarmuus (verkkovirhe, tuntematon vastaus, julkaistua metaa ei saatu, osa tiedostoista puuttui viimeksi) ->
true, eli haetaan kuten ennen. Näin datan tuoreus ei voi heiketä: pahimmillaan haetaan turhaan (kuten ennenkin).

Julkaistu ajo luetaan gh-pagesilta raw.githubusercontent.comista. Sen välimuisti (enintään ~5 min) voi näyttää
VANHEMPAA metaa kuin julkaistu -> tulos true (turha haku), ei koskaan väärää false-tulosta.

Uusin saatavilla oleva ajo (yläraja hakuskriptin valinnalle):
  ecmwf / ecmwf7d  ECMWF Open Data: viimeisen askeleen .index-tiedosto (HEAD) ajoille julkaistua uudemmille
                   (oper; 06/18-ajoilla myös scda, kuten ecmwf-opendata-kirjasto). Hakuskripti vaatii KAIKKI
                   askeleet -> jos viimeistä ei ole, se ei voi valita ajoa.
  icon_eu          DWD: viimeisen askeleen tiedosto (HEAD), sama välttämätön ehto kuin run_guard.pick_complete_run.
  harmonie         AINA true (haetaan kuten ennen). Varma yläraja puuttuu: FMI:n /download valitsee ajon itse, eikä
                   ajohakemistoa ole. GRIB-viiteajan esikysely (harmonie_run, HARMONIE_HORIZON_H) on valmiina, mutta
                   pois käytöstä (HARMONIE_SKIP = False): jos palvelimet antaisivat hetkellisesti eri ajon, uusi ajo
                   voisi viivästyä 3 h -> tuoreus voisi heiketä (vaihe 3:n ehto). Päätettävä, MUISTIO-palvelinajot.md.
  edited           FMI /timeseries origintime (sama kysely kuin fetch-clouds-edited.py).
Testit: tests/test_run_check.py.
"""
import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

PAGES_RAW = "https://raw.githubusercontent.com/pekkasuni-dot/revontulivahti/gh-pages/data/"
ECMWF_ROOT = "https://data.ecmwf.int/forecasts"
DWD_BASE = "https://opendata.dwd.de/weather/nwp/icon-eu/grib"
FMI = "https://opendata.fmi.fi"
UA = {"User-Agent": "revontulivahti (github.com/pekkasuni-dot/revontulivahti)"}
HARMONIE_HORIZON_H = 27
HARMONIE_SKIP = False   # ks. docstring: päätettävä
H = 3600_000

# Viimeinen askel (h) = hakuskriptien STEPS[-1] (fetch-clouds.py, fetch-wind-ecmwf.py, fetch-ecmwf-7d.py,
# fetch-*-icon_eu.py). tests/test_run_check.py tarkistaa, että luvut täsmäävät skripteihin.
LAST_STEP = {"ecmwf": 48, "ecmwf7d": 216, "icon_eu": 30}
WIND_LEVELS = ["surface", "850", "500", "300"]
ICON_WIND = {"surface": ("u_10m", "U_10M", None), "850": ("u", "U", 850), "500": ("u", "U", 500), "300": ("u", "U", 300)}
HARMONIE_PRODUCER = {"clouds": ("harmonie_scandinavia_surface", "TotalCloudCover", "0"),
                     "surface": ("harmonie_scandinavia_surface", "WindUMS", "0"),
                     "850": ("harmonie_scandinavia_pressure", "WindUMS", "850"),
                     "500": ("harmonie_scandinavia_pressure", "WindUMS", "500"),
                     "300": ("harmonie_scandinavia_pressure", "WindUMS", "300")}
EDITED_PRODUCER = "pal_skandinavia"
EDITED_PROBES = ["68.0,25.0", "69.7,20.6", "65.0,25.5"]   # = fetch-clouds-edited.py PROBE_POINTS


class Uncertain(Exception):
    """Ei voida päätellä varmasti -> haetaan."""


def utc(ms):
    return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc)


def iso(ms):
    return utc(ms).strftime("%Y-%m-%dT%H:%MZ") if ms is not None else "-"


def run_ms(v):
    """Metan run-kenttä (ms tai ISO-merkkijono) -> ms, tai None."""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return int(v)
    try:
        d = datetime.datetime.fromisoformat(str(v).replace("Z", "+00:00"))
        if d.tzinfo is None:
            d = d.replace(tzinfo=datetime.timezone.utc)
        return int(d.timestamp() * 1000)
    except ValueError:
        return None


# --- verkko (testeissä korvataan) -------------------------------------------------------------------------------
def http_get(url, timeout=30):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def http_exists(url, timeout=20):
    """True = 200, False = 404 (tai 403 DWD:llä ei käytetä), muu -> Uncertain."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers=UA), timeout=timeout) as r:
            return r.status == 200
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return False
        raise Uncertain(f"HTTP {e.code}: {url}")
    except Exception as e:
        raise Uncertain(f"{type(e).__name__}: {url}")


def published_meta(name, get=http_get):
    try:
        return json.loads(get(PAGES_RAW + name + "?t=" + str(int(time.time()))))
    except Exception as e:
        raise Uncertain(f"julkaistua metaa {name} ei saatu ({type(e).__name__})")


# --- ajojen yläraja ------------------------------------------------------------------------------------------------
def candidates(after_ms, now_ms, every_h):
    """Ajot (ms) uusimmasta vanhimpaan: julkaistua uudemmat, enintään nyt, every_h tasavälein UTC:stä."""
    step = every_h * H
    t = now_ms // step * step
    out = []
    while t > after_ms:
        out.append(t)
        t -= step
    return out


def ecmwf_urls(run, step):
    d = utc(run)
    ymd, hh = d.strftime("%Y%m%d"), d.strftime("%H")
    streams = ["oper"] + (["scda"] if d.hour in (6, 18) else [])
    return [f"{ECMWF_ROOT}/{ymd}/{hh}z/ifs/0p25/{s}/{ymd}{hh}0000-{step}h-{s}-fc.index" for s in streams]


def icon_url(run, kind, level=None):
    d = utc(run)
    hh, ts = d.strftime("%H"), d.strftime("%Y%m%d%H")
    step = LAST_STEP["icon_eu"]
    if kind == "clouds":
        return f"{DWD_BASE}/{hh}/clct/icon-eu_europe_regular-lat-lon_single-level_{ts}_{step:03d}_CLCT.grib2.bz2"
    dir_, code, hpa = ICON_WIND[level]
    if hpa is None:
        return f"{DWD_BASE}/{hh}/{dir_}/icon-eu_europe_regular-lat-lon_single-level_{ts}_{step:03d}_{code}.grib2.bz2"
    return f"{DWD_BASE}/{hh}/{dir_}/icon-eu_europe_regular-lat-lon_pressure-level_{ts}_{step:03d}_{hpa}_{code}.grib2.bz2"


def newer_available(published, now_ms, every_h, urls_for, exists=http_exists):
    """Uusin julkaistua uudempi ajo, jonka viimeinen askel on olemassa, tai None (ei uudempaa)."""
    for run in candidates(published, now_ms, every_h):
        if any(exists(u) for u in urls_for(run)):
            return run
    return None


def grib2_reftime_ms(buf):
    """GRIB2-viestin osan 1 viiteaika (vuosi, kk, pv, h, min, s) -> ms. Ei GRIB2 -> Uncertain."""
    i = buf.find(b"GRIB")
    if i < 0 or len(buf) < i + 16 + 19 or buf[i + 7] != 2:
        raise Uncertain("ei GRIB2-vastausta")
    s1 = i + 16
    if buf[s1 + 4] != 1:
        raise Uncertain("GRIB2-osa 1 puuttuu")
    y = int.from_bytes(buf[s1 + 12:s1 + 14], "big")
    mo, d, hh, mi, ss = buf[s1 + 14:s1 + 19]
    try:
        return int(datetime.datetime(y, mo, d, hh, mi, ss, tzinfo=datetime.timezone.utc).timestamp() * 1000)
    except ValueError:
        raise Uncertain("GRIB2-viiteaika virheellinen")


def harmonie_run(which, now_ms, get=http_get):
    producer, param, levels = HARMONIE_PRODUCER[which]
    t = utc(now_ms // H * H).strftime("%Y-%m-%dT%H:%M:%SZ")
    q = urllib.parse.urlencode({"producer": producer, "param": param, "bbox": "25,65,25.2,65.2", "starttime": t,
                                "endtime": t, "format": "grib2", "projection": "EPSG:4326", "levels": levels,
                                "timestep": 60})
    try:
        buf = get(f"{FMI}/download?{q}", 60)
    except Exception as e:
        raise Uncertain(f"FMI /download: {type(e).__name__}")
    return grib2_reftime_ms(buf)


def edited_origin(get=http_get):
    seen = []
    for p in EDITED_PROBES:
        q = urllib.parse.urlencode({"producer": EDITED_PRODUCER, "param": "origintime", "latlon": p, "format": "json",
                                    "tz": "UTC", "timesteps": 1})
        try:
            s = str(json.loads(get(f"{FMI}/timeseries?{q}"))[0]["origintime"]).strip()
            s = s.replace("-", "").replace(":", "").replace("Z", "")
            seen.append(int(datetime.datetime.strptime(s[:15], "%Y%m%dT%H%M%S")
                            .replace(tzinfo=datetime.timezone.utc).timestamp() * 1000))
        except Exception:
            pass
    if not seen:
        raise Uncertain("origintime-kysely epäonnistui")
    return max(seen)


# --- päätös --------------------------------------------------------------------------------------------------------
def metas_for(model, kind):
    if model == "ecmwf7d":
        return ["e7d-0-0.json"]
    if kind == "clouds":
        return [f"clouds-{model}-meta.json"]
    if model == "edited":
        return ["wind-edited-surface-meta.json"]
    return [f"wind-{model}-{lv}-meta.json" for lv in WIND_LEVELS]


def published_run(model, meta):
    """Julkaistun ajon tunniste. ECMWF:n tuulimetasta puuttuu run -> 1. aika-askel (askel 0 = ajo)."""
    r = run_ms(meta.get("run"))
    if r is None and model in ("ecmwf",) and meta.get("times"):
        r = int(meta["times"][0])
    if r is None:
        raise Uncertain("julkaistussa metassa ei ajon tunnistetta")
    return r


def complete(meta, kind, model=None):
    """Edellinen julkaisu täydellinen? Puuttuvat kerros-/sumutiedostot -> haetaan uudelleen (voivat tulla nyt).
    Vain malleille, joilla kerrokset/sumu on (IL:llä niitä ei ole koskaan: meta false aina)."""
    if kind != "clouds" or model not in ("icon_eu", "harmonie", "ecmwf"):
        return True
    return all(meta.get(k) is not False for k in ("layerFiles", "fogFiles", "hasLayers"))


def check(model, kind, now_ms=None, get=http_get, exists=http_exists):
    """-> (new: bool, reason: str). Uncertain -> (True, syy)."""
    now_ms = now_ms if now_ms is not None else int(time.time() * 1000)
    try:
        for name in metas_for(model, kind):
            meta = published_meta(name, get)
            pub = published_run(model, meta)
            if not complete(meta, kind, model):
                return True, f"{name}: edellinen julkaisu ilman kerroksia/sumua -> haetaan"
            level = name.split("-")[2] if kind == "wind" and model != "edited" else None
            if model in ("ecmwf", "ecmwf7d"):
                last = LAST_STEP[model]
                new = newer_available(pub, now_ms, 6, lambda r: ecmwf_urls(r, last), exists)
            elif model == "icon_eu":
                new = newer_available(pub, now_ms, 3, lambda r: [icon_url(r, kind, level)], exists)
            elif model == "harmonie":
                if not HARMONIE_SKIP:
                    return True, "HARMONIE haetaan aina (esikysely pois käytöstä, MUISTIO-palvelinajot.md)"
                avail = harmonie_run("clouds" if kind == "clouds" else level, now_ms, get)
                new = avail if avail > pub else None
                if new is None:
                    end = int((meta.get("times") or [0])[-1])
                    if end < now_ms + HARMONIE_HORIZON_H * H:
                        return True, f"{name}: sama ajo {iso(pub)}, mutta ennuste vain {iso(end)} asti -> haetaan"
            elif model == "edited":
                avail = edited_origin(get)
                new = avail if avail > pub else None
            else:
                raise Uncertain("tuntematon malli " + model)
            if new is not None:
                return True, f"{name}: uusi ajo {iso(new)} (julkaistu {iso(pub)})"
        return False, f"{model} {kind}: uusin ajo on jo julkaistu ({iso(pub)})"
    except Uncertain as e:
        return True, f"epävarma ({e}) -> haetaan"


def main(argv):
    if len(argv) != 3 or argv[1] not in ("ecmwf", "ecmwf7d", "icon_eu", "harmonie", "edited") or argv[2] not in ("clouds", "wind"):
        print("Käyttö: run_check.py <ecmwf|ecmwf7d|icon_eu|harmonie|edited> <clouds|wind>", file=sys.stderr)
        return 2
    new, reason = check(argv[1], argv[2])
    print(("::notice title=Uusi ajo::" if new else "::notice title=Ei uutta ajoa::") + reason)
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write(f"new={'true' if new else 'false'}\nreason={reason}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
