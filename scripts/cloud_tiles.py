#!/usr/bin/env python3
"""Pienet aluetiedostot Tänä yönä- ja 7 vrk -välilehdille (päätös 187, 25.12.2026).

  python3 scripts/cloud_tiles.py <malli>        (hakuskriptin jälkeen samassa työnkulussa)

Askeltiedosto = koko mallin alue yhdeltä tunnilta, joten yhden paikan yöt vaativat noin 36 tiedostoa (ICON-EU ~3 Mt).
Tämä leikkaa juuri haetuista askelista (data/clouds-<malli>-stepNN.json) ruudut, joissa on KAIKKI tunnit pieneltä
alueelta: data/clouds-<malli>-tile-<r>-<c>.json
  {t0, t0Kind?, i0, j0, nlat, nlon, n, vals}   vals = harmaasävy-PNG (n * nlat riviä, nlon saraketta), askeleet
                                               peräkkäin, samat tavut kuin askeltiedostoissa (255 = ei dataa)
Ruutu (r, c) kattaa lat0 + r*lat .. + lat ja lon0 + c*lon .. + lon (asteina metan kulmasta) ja lisäksi MARGIN
hilapistettä joka suuntaan: bikubinen näytteistys (AuroraCore.sampleGridField) antaa saman arvon kuin koko hilasta.
Hila ei muutu eikä mitään interpoloida.

Metaan lisätään lopuksi tiles = {lat, lon}. Ilman kenttää sovellus lukee askeltiedostot kuten ennen, joten virhe
täällä ei estä datan julkaisua (työnkulku: ::warning). Ruutujen määrä pidetään pienenä (R2-kirjoitukset).
Testit tests/test_cloud_tiles.py.
"""
import glob
import json
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cloud_png  # noqa: E402

OUT = os.environ.get("OUT_DIR", "data")
MARGIN = 2                     # catmullRom: rivit row-1 .. row+2
SIZE = {"lat": 5, "lon": 5}
SIZES = {"ecmwf": {"lat": 10, "lon": 10}, "gfs": {"lat": 10, "lon": 10}}   # 0,25° hila: isompi ruutu on silti pieni


def spans(n, step, size):
    """Akselin ruudut: [(alku, loppu)] hilaindekseinä (loppu ei mukana), reunapisteet mukana."""
    count = max(1, math.ceil((n - 1) * step / size - 1e-9))
    return [(max(0, math.floor(k * size / step + 1e-9) - (MARGIN - 1)),
             min(n, math.floor((k + 1) * size / step + 1e-9) + MARGIN + 1)) for k in range(count)]


def build(meta, steps, size):
    """steps = [askeltiedoston sisältö] -> {(r, c): ruudun sisältö}."""
    nlat, nlon = meta["nlat"], meta["nlon"]
    a = np.stack([cloud_png.decode(s["vals"]) for s in steps])
    if a.shape != (len(meta["times"]), nlat, nlon):
        raise ValueError(f"askelten koko {a.shape} ei täsmää metaan")
    if len({(s["t0"], s.get("t0Kind")) for s in steps}) != 1:
        raise ValueError("askeleet eri ajoista")
    head = {k: steps[0][k] for k in ("t0", "t0Kind") if k in steps[0]}
    out = {}
    for r, (i0, i1) in enumerate(spans(nlat, (meta["lat1"] - meta["lat0"]) / (nlat - 1), size["lat"])):
        for c, (j0, j1) in enumerate(spans(nlon, (meta["lon1"] - meta["lon0"]) / (nlon - 1), size["lon"])):
            b = a[:, i0:i1, j0:j1]
            out[(r, c)] = {**head, "i0": i0, "j0": j0, "nlat": i1 - i0, "nlon": j1 - j0, "n": len(b),
                           "vals": cloud_png.encode_raw(b.reshape(-1, b.shape[2]))}
    return out


def main(model):
    base = os.path.join(OUT, f"clouds-{model}")
    if not os.path.exists(base + "-meta.json"):
        print("Ei uutta dataa - ei aluetiedostoja.")
        return
    with open(base + "-meta.json") as f:
        meta = json.load(f)
    steps = []
    for i in range(len(meta["times"])):
        with open(f"{base}-step{i:02d}.json") as f:
            steps.append(json.load(f))
    size = SIZES.get(model, SIZE)
    for old in glob.glob(base + "-tile-*.json"):
        os.unlink(old)
    tiles = build(meta, steps, size)
    total = 0
    for (r, c), d in tiles.items():
        s = json.dumps(d, separators=(",", ":"))
        total += len(s)
        with open(f"{base}-tile-{r}-{c}.json", "w") as f:
            f.write(s)
    meta["tiles"] = size       # vasta kun kaikki ruudut on kirjoitettu
    with open(base + "-meta.json", "w") as f:
        json.dump(meta, f, separators=(",", ":"))
    print(f"Aluetiedostot {model}: {len(tiles)} kpl, yhteensä {total / 1e6:.1f} Mt, keskimäärin {total / len(tiles) / 1e3:.0f} kt")


if __name__ == "__main__":
    main(sys.argv[1])
