"""ICON-EU DWD:n uudesta v1-hakemistosta (2026-12-04).

DWD poisti vanhan hakemiston weather/nwp/icon-eu/grib/ (viimeinen ajo 2026-12-03 00 UTC, sen jälkeen 404).
Uusi rakenne (todennettu content.log.bz2:sta ja hakemistolistauksista 4.12.2026):
  https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p/<SUURE>[/lvt1/100/lv1/<Pa>]/r/<YYYY-MM-DDTHH:MM>/s/PT<HHH>H00M.grib2
  - pakkaamaton GRIB2 (ei .bz2), pakkaus grid_ccsds (eccodes-pyörä purkaa)
  - VAIN mallin oma kolmiohila (gridType unstructured_grid, 768 608 pistettä), EI enää valmista
    lat/lon-ruudukkoa. Pisteiden koordinaatit (asteina) tiedostoissa CLAT / CLON (askel PT000H00M,
    jokaisella ajolla); hilan tunniste uuidOfHGrid täsmättävä datan kanssa.
  - painepinta lvt1 100 = isobaarinen, lv1 = paine pascaleina (850 hPa -> 85000)

Interpolointi: samaan 0,0625°-ruudukkoon kuin DWD:n entinen regular-lat-lon-tuote (lon -23,5..62,5, lat
ICON_EU_LAT0..LAT1), jotta julkaistu data (meta, hila, sovellus) pysyy täsmälleen ennallaan. Tapa:
lineaarinen (barysentrinen) interpolointi pisteiden Delaunay-kolmioinnissa, painot lasketaan kerran;
kolmioinnin ulkopuolelle jäävät ruudut (mallialueen reunat) lähimmästä pisteestä.
"""
import time
import urllib.request

import numpy as np
import eccodes
from scipy.spatial import Delaunay, cKDTree

from model_areas import ICON_EU_LAT0, ICON_EU_LAT1

V1 = "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p"
DLAT = DLON = 0.0625
LON0, LON1 = -23.5, 62.5          # = entinen regular-lat-lon-tuote (julkaistu meta lon0/lon1)
PROJ_LON0 = 20.0                  # kolmioinnin projektio x = (lon - 20) * cos(lat), y = lat


def url(run_dt, param, step, hpa=None):
    """Tiedoston osoite. hpa = painepinta (hPa) tai None (pinta-/yksitasoinen suure)."""
    lv = f"/lvt1/100/lv1/{int(hpa) * 100}" if hpa else ""
    return f"{V1}/{param}{lv}/r/{run_dt.strftime('%Y-%m-%dT%H:%M')}/s/PT{int(step):03d}H00M.grib2"


def axes():
    """Kohderuudukon akselit (nousevat)."""
    nlat = int(round((ICON_EU_LAT1 - ICON_EU_LAT0) / DLAT)) + 1
    nlon = int(round((LON1 - LON0) / DLON)) + 1
    return ICON_EU_LAT0 + DLAT * np.arange(nlat), LON0 + DLON * np.arange(nlon)


def read_values(raw):
    """GRIB2-viesti -> (arvot 1D float64, hilan uuid). Puuttuvat (bitmap) -> NaN."""
    g = eccodes.codes_new_from_message(raw)
    try:
        if eccodes.codes_get(g, "gridType") != "unstructured_grid":
            raise RuntimeError(f"odotettiin unstructured_grid, saatiin {eccodes.codes_get(g, 'gridType')}")
        vals = eccodes.codes_get_values(g).astype(np.float64)
        if eccodes.codes_get(g, "bitmapPresent"):
            vals[vals == eccodes.codes_get(g, "missingValue")] = np.nan
        uuid = eccodes.codes_get_string(g, "uuidOfHGrid") if eccodes.codes_is_defined(g, "uuidOfHGrid") else None
        return vals, uuid
    finally:
        eccodes.codes_release(g)


def _xy(lat, lon):
    return np.column_stack(((np.asarray(lon) - PROJ_LON0) * np.cos(np.radians(lat)), np.asarray(lat)))


class Regridder:
    """Kolmiohila (clat, clon asteina) -> axes()-ruudukko. __call__(arvot 1D) -> 2D (nlat, nlon)."""

    def __init__(self, clat, clon, uuid=None):
        self.uuid = uuid
        self.n = len(clat)
        self.lat, self.lon = axes()
        # Vain kohdealueen lähellä olevat pisteet (nopeampi kolmiointi); 0,5° marginaali.
        sel = np.nonzero((clat >= self.lat[0] - 0.5) & (clat <= self.lat[-1] + 0.5) &
                         (clon >= self.lon[0] - 0.5) & (clon <= self.lon[-1] + 0.5))[0]
        pts = _xy(clat[sel], clon[sel])
        glat, glon = np.meshgrid(self.lat, self.lon, indexing="ij")
        tgt = _xy(glat.ravel(), glon.ravel())
        tri = Delaunay(pts)
        simp = tri.find_simplex(tgt)
        inside = simp >= 0
        T = tri.transform[simp[inside]]                       # (m, 3, 2)
        b = np.einsum("mij,mj->mi", T[:, :2, :], tgt[inside] - T[:, 2, :])
        w = np.column_stack((b, 1.0 - b.sum(axis=1)))
        idx = np.empty((len(tgt), 3), dtype=np.int64)
        wts = np.zeros((len(tgt), 3))
        idx[inside] = sel[tri.simplices[simp[inside]]]
        wts[inside] = np.clip(w, 0.0, 1.0)
        wts[inside] /= wts[inside].sum(axis=1, keepdims=True)
        self.outside = int((~inside).sum())
        if self.outside:
            _, nn = cKDTree(pts).query(tgt[~inside])
            idx[~inside] = sel[nn][:, None]
            wts[~inside] = (1.0, 0.0, 0.0)
        self.idx, self.wts = idx, wts
        self.shape = (len(self.lat), len(self.lon))

    def __call__(self, vals, uuid=None):
        if len(vals) != self.n:
            raise RuntimeError(f"pisteitä {len(vals)}, hilassa {self.n}")
        if uuid and self.uuid and uuid != self.uuid:
            raise RuntimeError(f"eri hila (uuid {uuid} != {self.uuid})")
        return (vals[self.idx] * self.wts).sum(axis=1).reshape(self.shape)


def _get(u, timeout=60, tries=3):
    for a in range(tries):
        try:
            with urllib.request.urlopen(u, timeout=timeout) as r:
                return r.read()
        except Exception:
            if a == tries - 1:
                raise
            time.sleep(3 * (a + 1))


def regridder_for(run_dt, fallback_runs=()):
    """Regridder ajon CLAT/CLON-tiedostoista (varalla aiempien ajojen, sama hila)."""
    last = None
    for r in [run_dt, *fallback_runs]:
        try:
            clat, u1 = read_values(_get(url(r, "CLAT", 0)))
            clon, u2 = read_values(_get(url(r, "CLON", 0)))
            if u1 != u2:
                raise RuntimeError("CLAT/CLON eri hila")
            rg = Regridder(clat, clon, u1)
            print(f"  ICON-EU-hila: {rg.n} pistettä -> {rg.shape[0]} x {rg.shape[1]} "
                  f"(koordinaatit ajosta {r.isoformat()}, reunalla lähin piste {rg.outside} ruudussa)")
            return rg
        except Exception as e:
            last = e
    raise RuntimeError(f"CLAT/CLON ei saatu: {last}")
