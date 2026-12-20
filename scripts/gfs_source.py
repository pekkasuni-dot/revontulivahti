"""NOAA GFS 0,25°: yhteiset osat pilvi- ja tuulihaulle (fetch-clouds-gfs.py, fetch-wind-gfs.py).

Lähde: NOAA Open Data Dissemination, AWS-säilö noaa-gfs-bdp-pds; varalla NOMADS (sama rakenne).
Tiedostosta gfs.<pvm>/<HH>/atmos/gfs.t<HH>z.pgrb2.0p25.f<FFF> haetaan vain tarvittavat GRIB-viestit
tavualueina .idx-tiedoston perusteella. ALUE ja ASKELEET ovat tässä YHDESSÄ paikassa, jotta pilvet
ja tuuli pysyvät samalla hilalla ja samalla aika-akselilla (CLAUDE.md: mallin alue yhdestä paikasta).
"""
import datetime, json, os, sys, time, threading, urllib.request, urllib.error
import numpy as np
from model_areas import ECMWF_LON0, ECMWF_LAT0, ECMWF_LON1, ECMWF_LAT1
import run_guard

AREA = (ECMWF_LON0, ECMWF_LAT0, ECMWF_LON1, ECMWF_LAT1)   # GFS: sama alue kuin ECMWF (55-85 N, 30 W - 60 E)
STEPS = list(range(0, 61))                                 # 0-60 h tunneittain (2026-12-20: aikajana 48 h + ajon ikä ~10 h)
RUN_EVERY_H = 6
SOURCES = {
    "aws": "https://noaa-gfs-bdp-pds.s3.amazonaws.com",
    "nomads": "https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod",
}
SOURCE_ORDER = [s for s in os.environ.get("GFS_SOURCES", "aws,nomads").split(",") if s in SOURCES]
PAGES_RAW = "https://raw.githubusercontent.com/pekkasuni-dot/revontulivahti/gh-pages/data/"
UA = {"User-Agent": "revontulivahti (github.com/pekkasuni-dot/revontulivahti)"}
WORKERS = 6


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


def idx_ranges(idx_text, step, fields):
    """.idx -> {avain: (alku, loppu)}. fields = {avain: (PARAM, taso)}. Vain hetkellisarvot:
    askel 0 = "anl", muuten "<N> hour fcst" (EI "0-N hour ave"). Rivi: n:offset:d=...:PARAM:taso:aika:"""
    when = "anl" if step == 0 else f"{step} hour fcst"
    lines = [l.split(":") for l in idx_text.splitlines() if l.strip()]
    out = {}
    for k, p in enumerate(lines):
        for key, (param, level) in fields.items():
            if len(p) > 5 and p[3] == param and p[4] == level and p[5] == when:
                if k + 1 >= len(lines):
                    raise RuntimeError(f"kenttä {param} on tiedoston viimeinen viesti (askel {step})")
                out[key] = (int(p[1]), int(lines[k + 1][1]) - 1)
    missing = [k for k in fields if k not in out]
    if missing:
        raise RuntimeError(f"askel {step}: kentät puuttuvat .idx:stä: {missing}")
    return out


def candidate_runs(now=None):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    base = now.replace(minute=0, second=0, microsecond=0)
    base -= datetime.timedelta(hours=base.hour % RUN_EVERY_H)
    return [base - datetime.timedelta(hours=RUN_EVERY_H * k) for k in range(0, 5)]


def published_run_ms(meta_name):
    """gh-pagesilla jo julkaistun ajon aika (ms) tai None."""
    try:
        m = json.loads(http(PAGES_RAW + meta_name, timeout=20, tries=1) or b"null")
        r = m and m.get("run")
        if isinstance(r, str):
            return int(datetime.datetime.fromisoformat(r).timestamp() * 1000)
        return int(r) if r else None
    except Exception:
        return None


def pick_run(model, cleanup):
    """Uusin ajo, jonka kaikkien askelten .idx on julkaistu -> (ajo, osoite, lähde) tai (None, None, None)."""
    for s in SOURCE_ORDER:
        base = SOURCES[s]
        try:
            run = run_guard.pick_complete_run(
                candidate_runs(), lambda r: [file_url(base, r, st) + ".idx" for st in STEPS],
                lambda u: bool(http(u, head=True, timeout=20, tries=2)))
            return run, base, s
        except run_guard.IncompleteRun as e:
            run_guard.keep_previous(model, str(e), cleanup)
        except LookupError:
            pass
        except Exception as e:
            print(f"Lähde '{s}' ei vastaa: {e}", file=sys.stderr)
    return None, None, None


_dec = threading.Lock()   # eccodes ei ole säieturvallinen


def decode(msg):
    """GRIB2-viesti -> (2D-taulukko, lats, lons) tiedoston omassa järjestyksessä."""
    import eccodes
    with _dec:
        h = eccodes.codes_new_from_message(msg)
        try:
            ni, nj = eccodes.codes_get(h, "Ni"), eccodes.codes_get(h, "Nj")
            v = eccodes.codes_get_values(h).reshape(nj, ni)
            la0 = eccodes.codes_get(h, "latitudeOfFirstGridPointInDegrees")
            la1 = eccodes.codes_get(h, "latitudeOfLastGridPointInDegrees")
            lo0 = eccodes.codes_get(h, "longitudeOfFirstGridPointInDegrees")
            return v, np.linspace(la0, la1, nj), lo0 + np.arange(ni) * (360.0 / ni)
        finally:
            eccodes.codes_release(h)


def crop_geom(lats, lons):
    """-> (lat-indeksit, lon-indeksit W->E, etelä ensin?, lat S->N, lon W->E). Pituusasteet normalisoidaan
    -180..180 ennen rajausta (konventio vaihtelee, CLAUDE.md)."""
    ln = ((lons + 180.0) % 360.0) - 180.0
    li = np.where((lats >= AREA[1] - 1e-6) & (lats <= AREA[3] + 1e-6))[0]
    lo = np.where((ln >= AREA[0] - 1e-6) & (ln <= AREA[2] + 1e-6))[0]
    lo = lo[np.argsort(ln[lo])]
    return li, lo, bool(lats[li[0]] < lats[li[-1]]), np.sort(lats[li]), ln[lo]


def crop(v, geom):
    """Rajattu kenttä, rivit etelästä pohjoiseen."""
    li, lo, south_first = geom[0], geom[1], geom[2]
    sub = v[np.ix_(li, lo)]
    return sub if south_first else sub[::-1, :]


def fetch_step(base, run, step, fields):
    """-> (askel, {avain: GRIB-viesti}, tavuja)."""
    url = file_url(base, run, step)
    idx = http(url + ".idx")
    if idx is None:
        raise RuntimeError(f"askel {step}: .idx puuttuu")
    out, n = {}, 0
    for key, rng in idx_ranges(idx.decode(), step, fields).items():
        b = http(url, rng)
        if b is None or b[:4] != b"GRIB":
            raise RuntimeError(f"askel {step} {key}: tavualuehaku epäonnistui")
        out[key] = b
        n += len(b)
    return step, out, n
