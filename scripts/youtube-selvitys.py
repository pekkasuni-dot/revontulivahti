#!/usr/bin/env python3
"""VALIAIKAINEN tutkimus (poistetaan ennen yhdistamista): YouTuben ehtosivut
tekstina + utsjoki-2-kanavan sisalto + uploads-soittolistan tarkistus
(nakyvatko kaynnissa olevat lahetykset kanavan UU-soittolistassa, jota Data
API:n playlistItems.list lukisi). Ei avainta, ei julkaisua."""
import html, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
import youtube_live as yl

OUT = sys.argv[1] if len(sys.argv) > 1 else "selvitys-out"
os.makedirs(OUT + "/kuvat", exist_ok=True)

PAGES = {
    "player_parameters": "https://developers.google.com/youtube/player_parameters",
    "iframe_api_reference": "https://developers.google.com/youtube/iframe_api_reference",
    "developer_policies": "https://developers.google.com/youtube/terms/developer-policies",
    "required_minimum_functionality": "https://developers.google.com/youtube/terms/required-minimum-functionality",
    "api_services_terms": "https://developers.google.com/youtube/terms/api-services-terms-of-service",
    "developer_policies_guide": "https://developers.google.com/youtube/terms/developer-policies-guide",
    "quota_calculator": "https://developers.google.com/youtube/v3/determine_quota_cost",
    "videos_list": "https://developers.google.com/youtube/v3/docs/videos/list",
    "playlistitems_list": "https://developers.google.com/youtube/v3/docs/playlistItems/list",
    "search_list": "https://developers.google.com/youtube/v3/docs/search/list",
}


def to_text(raw):
    s = raw.decode("utf-8", "replace")
    m = re.search(r"<article.*?</article>", s, re.S) or re.search(r"<main.*?</main>", s, re.S)
    s = m.group(0) if m else s
    s = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", s, flags=re.S)
    s = re.sub(r"<(h[1-6])[^>]*>", lambda m: "\n\n## ", s)
    s = re.sub(r"<(li)[^>]*>", "\n- ", s)
    s = re.sub(r"<(p|br|tr|div|dt|dd|section)[^>]*>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n\s*\n+", "\n\n", s)
    return s.strip()


os.makedirs(OUT + "/ehdot", exist_ok=True)
for name, url in PAGES.items():
    raw, st, _ = yl.get(url + "?hl=en")
    print(f"sivu {name}: HTTP {st} {len(raw or b'')} t")
    if raw:
        open(f"{OUT}/ehdot/{name}.txt", "w", encoding="utf-8").write(url + "\n\n" + to_text(raw))

rep = {}

# utsjoki-2 + vertailuksi utsjoki (Aurora Holidays)
for key, ch in (("utsjoki-2", "UCrEfDv09Q2suoiSDt1hZIlg"), ("utsjoki", "UC7sG1cQ5TFIJarNQa2SSfGw")):
    r = {"channel": ch}
    for tab in ("streams", "videos", "featured"):
        raw, st, _ = yl.get(f"https://www.youtube.com/channel/{ch}/{tab}")
        d = yl.initial_data(raw) if raw else None
        vids = []
        if d:
            seen = set()
            for o in yl._walk(d):
                vid = o.get("videoId") if isinstance(o.get("videoId"), str) else None
                if not vid and o.get("contentType") == "LOCKUP_CONTENT_TYPE_VIDEO":
                    vid = o.get("contentId")
                if not vid or vid in seen or len(vid) != 11:
                    continue
                if not ("thumbnail" in o or "contentImage" in o or "title" in o):
                    continue
                seen.add(vid)
                txt = json.dumps(o, ensure_ascii=False)
                vids.append({"videoId": vid, "marks": [m for m in yl.LIVE_MARKERS if m in txt][:4]})
                if len(vids) >= 40:
                    break
            if tab == "featured":
                md = None
                for o in yl._walk(d):
                    if "channelMetadataRenderer" in o:
                        md = o["channelMetadataRenderer"]
                        break
                if md:
                    r["meta"] = {k: md.get(k) for k in ("title", "description", "vanityChannelUrl", "keywords", "isFamilySafe", "availableCountryCodes") if k != "availableCountryCodes"}
        r[tab] = {"status": st, "count": len(vids), "videos": vids}
    # otsikot ja tekijat oEmbedilla (streams)
    for v in r["streams"]["videos"][:40]:
        o = yl.oembed(v["videoId"])
        v["title"] = o.get("title"); v["author"] = o.get("author"); v["err"] = o.get("error")
    for v in r["videos"]["videos"][:15]:
        o = yl.oembed(v["videoId"])
        v["title"] = o.get("title"); v["author"] = o.get("author")
    # pikkukuvat kaynnissa olevista (katsotaan silmalla, mita kuvaavat)
    n = 0
    for v in r["streams"]["videos"]:
        live = any("LIVE" in m or "watching" in m for m in v["marks"])
        if live or n < 6:
            for nm in ("hqdefault_live", "maxresdefault_live", "hqdefault"):
                st, data = yl.thumb_status(v["videoId"], nm)
                if st == 200 and data:
                    open(f"{OUT}/kuvat/{key}-{v['videoId']}-{nm}.jpg", "wb").write(data)
                    break
            n += 1
        if n >= 12:
            break
    # uploads-soittolista UU<id>: listaako kaynnissa olevat lahetykset?
    up = "UU" + ch[2:]
    raw, st, _ = yl.get(f"https://www.youtube.com/playlist?list={up}")
    ids = []
    if raw:
        for m in re.finditer(r'"videoId":"([\w-]{11})"', raw.decode("utf-8", "replace")):
            if m.group(1) not in ids:
                ids.append(m.group(1))
    r["uploads"] = {"status": st, "ids": ids[:60]}
    live_ids = [v["videoId"] for v in r["streams"]["videos"] if any("LIVE" in m for m in v["marks"])]
    r["liveInUploads"] = {vid: (vid in ids) for vid in live_ids}
    raw, st, _ = yl.get(f"https://www.youtube.com/channel/{ch}/about")
    r["aboutStatus"] = st
    if raw:
        s = raw.decode("utf-8", "replace")
        m = re.search(r'"description":\{"simpleText":"(.*?)"\}', s)
        r["aboutDescription"] = m.group(1)[:3000] if m else None
        links = re.findall(r'"(?:url|webCommandMetadata)":\{?"url":"(https?://[^"]+)"', s)
        r["aboutLinks"] = sorted(set(l for l in links if "youtube.com" not in l and "google" not in l))[:30]
    rep[key] = r

# Uploads-tarkistus kaikille kameroiden kanaville: onko nykyinen live-lahetys UU-listassa
cams = json.load(open("data/cameras.json"))["cameras"]
chk = {}
for c in cams:
    y = c.get("youtube") or {}
    ch = y.get("channelId")
    if not ch or ch in chk:
        continue
    flags = yl.streams_live_flags(ch, limit=20)
    live_ids = [v for v, marks, _ in flags.get("videos", [])
                if "THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE" in marks or "BADGE_STYLE_TYPE_LIVE_NOW" in marks]
    raw, st, _ = yl.get(f"https://www.youtube.com/playlist?list=UU{ch[2:]}")
    ids = []
    if raw:
        for m in re.finditer(r'"videoId":"([\w-]{11})"', raw.decode("utf-8", "replace")):
            if m.group(1) not in ids:
                ids.append(m.group(1))
    pos = {v: (ids.index(v) if v in ids else None) for v in live_ids}
    chk[ch] = {"cams": [x["id"] for x in cams if (x.get("youtube") or {}).get("channelId") == ch],
               "streamsStatus": flags.get("status"), "live": live_ids, "uploadsStatus": st,
               "uploadsCount": len(ids), "liveIndexInUploads": pos}
    print(ch, chk[ch])
rep["uploadsCheck"] = chk

json.dump(rep, open(f"{OUT}/raportti.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in rep.items() if k != "uploadsCheck"}, ensure_ascii=False, indent=1)[:20000])
