"""
YouTube-kameroiden lahetystila YouTube Data API v3:lla (2026-11-21).

Korvaa kanavien /streams-sivujen lukemisen (youtube_live.py), koska YouTuben
Developer Policies kieltaa sivujen kaapimisen ("You and your API Clients must
not ... scrape YouTube Applications") ja vaatii hakemaan API Datan vain
YouTube API Servicesin kautta. Avain vain salaisuuksissa (YOUTUBE_API_KEY),
ei koodissa eika lokissa.

Kiintio (oletus: 10 000 yksikkoa/vrk + oma 100 hakua/vrk search.list:lle):
  - videos.list   1 yks / kutsu (enintaan 50 ID:ta) -> kaikkien kameroiden tila
                  joka ajo: 1 yks x 96 ajoa = 96 yks/vrk
  - playlistItems 1 yks: kanavan latauslistan 50 uusinta, vain kun kameran
                  lahetys ei ole kaynnissa, enintaan kerran tunnissa / kanava
  - search.list   oma 100/vrk-kiintio: eventType=live, vain kun latauslista ei
                  loytanyt lahetysta (esim. Starlapland: kaynnissa olevat
                  lahetykset eivat ole 100 uusimman latauksen joukossa, mitattu
                  21.11.; samoin Holar ja Apukka sija 71); paivabudjetti
                  SEARCH_DAILY_MAX, valit SEARCH_MIN_GAP_MS (1 h). Pahin tapaus:
                  3 kanavaa (Starlapland, Holar, Apukka) poissa koko vrk =
                  3 x 24 = 72 hakua + paattymiset < 90. Jos hakua tarvitsevia
                  kanavia on yli 3, budjetti loppuu ja loput kanavat odottavat
                  latauslistaa (tunnin valein) seuraavaan vrk:hon.
Ks. ARCHITECTURE.md nykytila ja MUISTIO-webkamerat.md.
"""

import json, re, sys, urllib.request, urllib.error, urllib.parse
from datetime import datetime, timezone, timedelta

API = "https://www.googleapis.com/youtube/v3/"
PLAYLIST_INTERVAL_MS = 60 * 60 * 1000     # latauslista enintaan kerran tunnissa / kanava
PLAYLIST_ITEMS = 50                       # 1 yks riippumatta maarasta; 50:lla loytyvat myos Overkalix/Nallikari/AAR (sijat 27-28, mitattu 21.11.)
SEARCH_DAILY_MAX = 90                     # 100/vrk kiintiosta 10 varalle (kasiajot)
SEARCH_MIN_GAP_MS = 60 * 60 * 1000        # sama kanava enintaan 1 h valein (kuten vanha /streams-tahti), heti lahetyksen paatyttya


class ApiError(Exception):
    def __init__(self, status, reason):
        super().__init__(f"HTTP {status} {reason}")
        self.status, self.reason = status, reason


class Client:
    """Ohut HTTP-kaare. Testit korvaavat get()-metodin."""

    def __init__(self, key, timeout=25):
        self.key, self.timeout = key, timeout
        self.units = 0
        self.searches = 0

    def get(self, method, params):
        q = dict(params, key=self.key)
        url = API + method + "?" + urllib.parse.urlencode(q)
        req = urllib.request.Request(url, headers={"Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            reason = ""
            try:
                reason = json.loads(e.read())["error"]["errors"][0]["reason"]
            except Exception:
                pass
            raise ApiError(e.code, reason)
        except Exception as e:  # verkko
            raise ApiError(None, type(e).__name__)

    def _call(self, method, params):
        if method == "search":
            self.searches += 1
        else:
            self.units += 1
        return self.get(method, params)

    def videos(self, ids):
        """{id: {'live', 'title', 'channelId', 'embeddable', 'madeForKids', 'privacy'}}.
        live = snippet.liveBroadcastContent ('live' / 'upcoming' / 'none').
        Puuttuva ID (poistettu tai yksityinen) ei ole tuloksessa."""
        out = {}
        ids = [i for i in dict.fromkeys(ids) if i]
        for k in range(0, len(ids), 50):
            j = self._call("videos", {"part": "snippet,status", "id": ",".join(ids[k:k + 50]),
                                      "maxResults": 50})
            for it in j.get("items", []):
                sn, st = it.get("snippet", {}), it.get("status", {})
                out[it["id"]] = {"live": sn.get("liveBroadcastContent"), "title": sn.get("title") or "",
                                 "channelId": sn.get("channelId"), "embeddable": st.get("embeddable"),
                                 "madeForKids": st.get("madeForKids"), "privacy": st.get("privacyStatus")}
        return out

    def playlist_recent(self, channel_id, n=PLAYLIST_ITEMS):
        """Kanavan latauslistan (UU...) uusimmat video-ID:t."""
        j = self._call("playlistItems", {"part": "contentDetails", "playlistId": "UU" + channel_id[2:],
                                         "maxResults": n})
        return [it["contentDetails"]["videoId"] for it in j.get("items", []) if it.get("contentDetails")]

    def search_live(self, channel_id):
        """Kanavan kaynnissa olevat lahetykset (search.list, oma kiintio)."""
        j = self._call("search", {"part": "id", "channelId": channel_id, "eventType": "live",
                                  "type": "video", "maxResults": 50})
        return [it["id"]["videoId"] for it in j.get("items", []) if it.get("id", {}).get("videoId")]


def pt_day(now_ms):
    """Kiintion vuorokausi vaihtuu Tyynenmeren aikaa keskiyolla (PST -8 h riittaa
    budjetin laskentaan: kesaaikana raja 1 h aiemmin, budjetissa on varaa)."""
    return (datetime.fromtimestamp(now_ms / 1000, timezone.utc) - timedelta(hours=8)).strftime("%Y-%m-%d")


def _pick(info, ids, rx):
    for v in ids:
        i = info.get(v)
        if i and i["live"] == "live" and rx.search(i["title"]):
            return v, i
    return None, None


def resolve_all(cameras, prev_status, now_ms, client, budget):
    """Ratkaisee jokaiselle YouTube-kameralle nykyisen lahetyksen.

    cameras: cameras.json:n kamerat. prev_status: edellinen camera-status.json
    (cameras-osa). budget: {'day', 'search'} (muokataan paikallaan).
    Palauttaa {kameraId: {'videoId', 'broadcast', 'resolveNote', 'title',
    'embeddable', 'madeForKids', 'playlistAt', 'searchAt'}}.
    broadcast: 'live' / 'none' / None (API-virhe -> tila tuntematon, sovellus
    ei himmenna)."""
    day = pt_day(now_ms)
    if budget.get("day") != day:
        budget.clear()
        budget.update({"day": day, "search": 0})

    cams = [c for c in cameras if c.get("type") == "youtube"]
    cur = {}
    for c in cams:
        yt, prev = c["youtube"], prev_status.get(c["id"], {})
        vid = prev["videoId"] if (prev.get("videoId") and prev.get("configVideoId") == yt["videoId"]) else yt["videoId"]
        cur[c["id"]] = vid

    res = {}
    try:
        info = client.videos(list(cur.values()))
    except ApiError as e:
        print(f"  ::warning::YouTube Data API videos.list epaonnistui ({e}); tila ennallaan", file=sys.stderr)
        for c in cams:
            p = prev_status.get(c["id"], {})
            res[c["id"]] = {"videoId": cur[c["id"]], "broadcast": None, "resolveNote": f"API-virhe: {e}",
                            "embeddable": p.get("embeddable"), "madeForKids": p.get("madeForKids"),
                            "playlistAt": p.get("playlistAt"), "searchAt": p.get("searchAt")}
        return res

    # Kanavat, joilla jonkin kameran lahetys ei ole kaynnissa -> etsitaan uusi.
    need = {}
    for c in cams:
        i = info.get(cur[c["id"]])
        yt = c["youtube"]
        if (not i or i["live"] != "live") and yt.get("channelId") and yt.get("titleMatch"):
            need.setdefault(yt["channelId"], []).append(c)

    found = {}   # kameraId -> (videoId, info)
    chan_meta = {}
    for ch, ccams in need.items():
        prevs = [prev_status.get(c["id"], {}) for c in ccams]
        pl_at = max([p.get("playlistAt") or 0 for p in prevs])
        se_at = max([p.get("searchAt") or 0 for p in prevs])
        # Juuri paattynyt (edellisella ajolla 'live') -> etsitaan heti.
        just_ended = any(p.get("broadcast") == "live" for p in prevs)
        rxs = {c["id"]: re.compile(c["youtube"]["titleMatch"], re.I) for c in ccams}
        meta = {"playlistAt": pl_at or None, "searchAt": se_at or None, "note": None}
        try:
            if just_ended or now_ms - pl_at >= PLAYLIST_INTERVAL_MS:
                ids = client.playlist_recent(ch)
                meta["playlistAt"] = now_ms
                pinfo = client.videos([v for v in ids if v not in info])
                pinfo.update({v: info[v] for v in ids if v in info})
                for c in ccams:
                    v, i = _pick(pinfo, ids, rxs[c["id"]])
                    if v:
                        found[c["id"]] = (v, i)
            missing = [c for c in ccams if c["id"] not in found]
            if missing and budget["search"] < SEARCH_DAILY_MAX and \
                    (just_ended or now_ms - se_at >= SEARCH_MIN_GAP_MS):
                budget["search"] += 1
                meta["searchAt"] = now_ms
                ids = client.search_live(ch)
                sinfo = client.videos(ids)
                for c in missing:
                    v, i = _pick(sinfo, ids, rxs[c["id"]])
                    if v:
                        found[c["id"]] = (v, i)
            elif missing and budget["search"] >= SEARCH_DAILY_MAX:
                meta["note"] = "hakubudjetti kaytetty"
        except ApiError as e:
            print(f"  ::warning::YouTube Data API kanavalle {ch} epaonnistui ({e})", file=sys.stderr)
            meta["note"] = f"API-virhe: {e}"
            meta["error"] = True
        chan_meta[ch] = meta

    for c in cams:
        cid, vid, ch = c["id"], cur[c["id"]], c["youtube"].get("channelId")
        i = info.get(vid)
        m = chan_meta.get(ch, {})
        p = prev_status.get(cid, {})
        if i and i["live"] == "live":
            r = {"videoId": vid, "broadcast": "live", "resolveNote": "nykyinen on kaynnissa", "info": i}
        elif cid in found:
            v, fi = found[cid]
            r = {"videoId": v, "broadcast": "live", "resolveNote": "kanavalla uusi kaynnissa oleva lahetys", "info": fi}
        elif m.get("error"):
            r = {"videoId": vid, "broadcast": None, "resolveNote": m["note"], "info": i}
        else:
            r = {"videoId": vid, "broadcast": "none",
                 "resolveNote": "ei kaynnissa olevaa lahetysta" + (f" ({m['note']})" if m.get("note") else "")
                 + ("" if i else " (video poistettu tai yksityinen)"), "info": i}
        fi = r.pop("info") or {}
        r.update({"title": fi.get("title"),
                  "embeddable": fi.get("embeddable", p.get("embeddable")),
                  "madeForKids": fi.get("madeForKids", p.get("madeForKids")),
                  "playlistAt": m.get("playlistAt", p.get("playlistAt")),
                  "searchAt": m.get("searchAt", p.get("searchAt"))})
        res[cid] = r
    return res
