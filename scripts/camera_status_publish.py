#!/usr/bin/env python3
"""Julkaistaanko kameratila myös GitHub Pagesiin? (vaihe 3, 2026-11-23, Julkaisutarkistus 2 kohdat 3.2 ja 3.4)

Kameratila tallennetaan ensisijaisesti satelliitti-Workerin R2:een (PUT /camera/status.json, camera-status.yml),
ja sovellus lukee sen Workerilta. Pagesin data/camera-status.json on varakopio (sovellus käyttää sitä vain, jos Worker
ei vastaa eikä viimeksi saatua tilaa ole tallessa). Pagesiin julkaistaan vain, kun jonkin kameran TILA muuttui:

  tila = live, broadcast, videoId, offline, placeholder, isCustomThumbnail, embeddable sekä onko kuva pysähtynyt
         (lastChanged / imageChangedAt vanhempi kuin staleThresholdMs) ja kameralista.

Pelkkä tarkistusaika (lastChecked, generated) tai kuvan tiiviste ei ole tilan muutos. Jos Worker ei ottanut tilaa
vastaan, Pagesiin julkaistaan lisäksi, kun Pagesin kopio on yli PAGES_MAX_AGE_MIN vanha: sovellus pitää yli 35 min
vanhaa tarkistusta epävarmana (MONITORING_STALE_THRESHOLD_MS), joten varapolulla tuoreus säilyy.

Käyttö: camera_status_publish.py <uusi.json> <pagesin kopio.json|-> <worker-ok: true|false>  -> publish=true|false
Testit: tests/test_camera_status_publish.py.
"""
import json
import os
import sys

FIELDS = ("live", "broadcast", "videoId", "offline", "placeholder", "isCustomThumbnail", "embeddable")
PAGES_MAX_AGE_MIN = 25
DEFAULT_STALE_MS = 30 * 60e3


def signature(status):
    """Käyttäjälle näkyvä tila kameroittain (ks. docstring)."""
    if not status or not isinstance(status.get("cameras"), dict):
        return None
    gen = status.get("generated") or 0
    stale_ms = status.get("staleThresholdMs") or DEFAULT_STALE_MS
    out = {}
    for cid, c in sorted(status["cameras"].items()):
        c = c or {}
        sig = {k: c.get(k) for k in FIELDS}
        for k in ("lastChanged", "imageChangedAt"):
            t = c.get(k)
            sig[k + "Stale"] = None if not t else gen - t > c.get("staleThresholdMs", stale_ms)
        out[cid] = sig
    return out


def decide(new, pages, worker_ok, now_ms=None):
    """-> (publish: bool, syy)."""
    if not new:
        return False, "ei uutta tilaa"
    if not pages:
        return True, "Pagesissa ei kameratilaa"
    a, b = signature(new), signature(pages)
    if a != b:
        changed = sorted(k for k in set(a or {}) | set(b or {}) if (a or {}).get(k) != (b or {}).get(k))
        return True, "tila muuttui: " + ", ".join(changed[:8]) + (" ..." if len(changed) > 8 else "")
    if not worker_ok:
        now_ms = now_ms if now_ms is not None else new.get("generated") or 0
        age = (now_ms - (pages.get("generated") or 0)) / 60e3
        if age > PAGES_MAX_AGE_MIN:
            return True, f"Worker ei vastaanottanut, Pagesin kopio {age:.0f} min vanha"
        return False, f"Worker ei vastaanottanut, Pagesin kopio vain {age:.0f} min vanha ja tila ennallaan"
    return False, "tila ennallaan (Worker/R2 ajan tasalla)"


def load(p):
    if not p or p == "-" or not os.path.exists(p):
        return None
    try:
        with open(p) as f:
            return json.load(f)
    except Exception:
        return None


def main(argv):
    if len(argv) != 4:
        print(__doc__.split("\n\n")[-2], file=sys.stderr)
        return 2
    pub, why = decide(load(argv[1]), load(argv[2]), argv[3] == "true")
    print(f"::notice title=Kameratila Pagesiin: {'kyllä' if pub else 'ei'}::{why}")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write(f"publish={'true' if pub else 'false'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
