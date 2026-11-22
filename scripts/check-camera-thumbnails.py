#!/usr/bin/env python3
"""
Tarkistaa data/cameras.json:ssa listattujen YouTube-kameroiden live-
pikkukuvat ja paivittaa data/camera-status.json:in, jossa per kamera:
onko striimi tallan hetkella live, milloin kuva viimeksi TARKISTETTIIN,
ja milloin se viimeksi OIKEASTI MUUTTUI (tiivisteen - SHA-256 - vertailu
edelliseen tunnettuun tiivisteeseen).

MIKSI TAMA TARVITAAN (ei vain client-puolen JS-vertailu): i.ytimg.com EI
laheta Access-Control-Allow-Origin-otsaketta (todennettu oikealla HTTP-
kutsulla), joten selaimen JS EI VOI lukea kuvan tavuja/otsakkeita cross-
origin-rajoituksen takia (`fetch()` epaonnistuisi tai palauttaisi
lapinakymattoman/"opaque"-vastauksen, eika `<canvas>`-piirtokaan toimisi
ilman etta canvas "tahriintuu" turvasyista). Palvelinpuolen (tai taman
skriptin, joka EI ole selain) HTTP-kutsu EI ole CORS-rajoitettu - CORS on
puhtaasti SELAIMEN oma turvamekanismi. Talla ratkaisulla:
1. Selain nayttaa AINA suoran, tuoreen live-kuvan suoraan YouTubelta
   (EI kaappausta/tallennusta - kuvan TAVUJA ei koskaan tallenneta tahan
   repoon, vain pieni SHA-256-tiiviste + aikaleimat).
2. "Kuva muuttui viimeksi X sitten" -teksti selaimessa perustuu TAMAN
   skriptin OIKEASTI havaitsemaan muutokseen (data/camera-status.json:ista),
   ei pelkkaan olettamukseen paivitysvalista.

MUKAUTETUN (ei-live) PIKKUKUVAN TUNNISTUS (2026-10, OSA 2): osa kanavista
asettaa striiminsa "_live"-pikkukuvan tilalle KIINTEAN, kasin valitun
mainoskuvan (esim. Posio: teksti "LIVE from Lapland") - tallainen kuva ei
koskaan muutu, vaikka striimi olisi oikeasti kaynnissa, ja on oppaalle
hyodyton/harhaanjohtava taivaan tilan arviointiin.

HUOM - KORJATTU VIRHEARVIO (havaittu OIKEASTI pitkaaikaisseurannassa,
EI koodikatselmoinnilla): alunperin `hqdefault_live.jpg`=`hqdefault.jpg`
(VALITON yhden hetken vertailu) riitti yksinaan merkitsemaan kameran
mukautetuksi. Tama antoi VAARAN POSITIIVISEN Starlapland Sodankyla
-kameralle: ensimmainen tarkistus osui hetkeen jolloin molemmat
osoitteet sattuivat palauttamaan saman (todennakoisesti tuore, molemmat
ajoittain synkassa) kuvan, mutta ~10 min myohemmin live-versio OLI
muuttunut eika enaa tasmannyt ei-live-versioon - kamera on siis
OIKEASTI live, ei mukautettu. Johtopaatos: yhden hetken "samat tavut"
EI riita, koska YouTube voi silloin talloin generoida molemmat
versiot samasta tuoreesta kehyksesta ilman etta kanava on asettanut
kiintean ohituskuvaa.

HUOM 2026-11-22: signaali 2 (live==ei-live) POISTETTU kaytosta - YouTube antaa
nykyaan saman kuvan molempiin osoitteisiin myos eläville lähetyksille. Kaytossa
vain signaali 1. Alkuperainen kuvaus:
Tunnistus perustui KAHTEEN signaaliin, MOLEMMAT vaativat PYSYVYYTTA
ajan yli (ei yhden hetken tarkistusta):
1. PITKITTAINEN (ensisijainen): live-pikkukuvan OMA tiiviste ei ole
   muuttunut vahintaan CUSTOM_THUMBNAIL_MIN_OBSERVATION_MS ajan siita
   kun kameraa alettiin seurata.
2. TUKEVA: live==ei-live on pysynyt SAMANA jatkuvasti vahintaan
   CUSTOM_THUMBNAIL_MIN_OBSERVATION_MS ajan (`liveEqualsNonLiveSinceMs`-
   kentta nollataan heti kun ne eroavat edes kerran) - EI yksittaista
   tarkistushetkea.
Jompikumpi PYSYVA signaali riittaa merkitsemaan `isCustomThumbnail:true`.

LAHETYSTILA (2026-11-21): jos ymparistomuuttuja YOUTUBE_API_KEY on asetettu
(GitHub-salaisuus), lahetyksen tila ja uusi video-ID haetaan YouTube Data
API:lla (youtube_api.py) JOKA AJOLLA, eika kanavien /streams-sivuja lueta
(Developer Policies kieltaa kaapimisen). Ilman avainta vanha tapa
(youtube_live.py, kerran tunnissa) ja varoitus lokiin.

Kaytto: python3 scripts/check-camera-thumbnails.py
Ajetaan saannollisesti GitHub Actionsilla (ks. .github/workflows/
camera-status.yml) - EI vaadi API-avainta, kayttaa vain julkisia
i.ytimg.com-pikkukuvaosoitteita.
"""

import hashlib, json, os, sys, time
import urllib.request, urllib.error
from email.utils import parsedate_to_datetime

import youtube_live as yl
import youtube_api as ya

CAMERAS_FILE = "data/cameras.json"
STATUS_FILE = "data/camera-status.json"
STALE_THRESHOLD_MS = 30 * 60 * 1000  # 30 min - sama raja kuin UI:ssa "Kamera ei paivity"
CUSTOM_THUMBNAIL_MIN_OBSERVATION_MS = 20 * 60 * 1000  # 20 min - ks. yllaoleva PITKITTAINEN-signaali
# Video-ID:n automaattinen paivitys (2026-10): kanavat aloittavat ajoittain
# uuden lahetyksen uudella ID:lla (Posio iOmco6eIa-0 -> HuCjMGI8fKg), ja
# paattyneen lahetyksen pikkukuva ei muutu enaa koskaan - se naytti
# "kiintealta kansikuvalta". Kameroille, joilla on cameras.json:issa
# youtube.channelId + youtube.titleMatch, nykyinen ID haetaan kanavan
# /streams-sivulta (ks. youtube_live.resolve_camera) kerran tunnissa
# (tyonkulku ajaa 10 min valein - turha kuormitus ja 429-riski ilman tata).
RESOLVE_INTERVAL_MS = 60 * 60 * 1000
# Lahetyksen tila (2026-10-21): kanavan /streams-sivun LIVE-merkki kertoo,
# onko kameran lahetys kaynnissa (youtube_live.resolve_camera_live).
# camera-status.json: broadcast = 'live' / 'none' / null (tuntematon) ja
# broadcastCheckedAt. Sovellus himmentaa kameran, kun broadcast = 'none'.


def die(msg):
    print(f"VIRHE: {msg}", file=sys.stderr)
    sys.exit(1)


def fetch_bytes(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": "revontulivahti-camera-check/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read(), r.status
    except urllib.error.HTTPError as e:
        return None, e.code
    except Exception as e:
        print(f"  Haku epaonnistui ({url}): {e}", file=sys.stderr)
        return None, None


# Still-kamerat (2026-10-24): kuva haetaan omistajan palvelimelta. Kuorman
# vähentämiseksi pyydetään vain alkuosa (Range, STILL_HEAD_BYTES) - JPEGin
# alku muuttuu aina kun kuva muuttuu. Jos palvelin ei tue Rangea, luetaan silti
# vain alkuosa ja yhteys suljetaan. Koko saadaan Content-Range/-Length-otsakkeesta.
STILL_HEAD_BYTES = 65536


def fetch_still_head(url, timeout=25):
    """Palauttaa dict: status, hash (alkuosan sha256), total (koko tavuina tai None),
    lastModified (ms tai None). Virheessa status = HTTP-koodi tai None."""
    req = urllib.request.Request(url, headers={
        "User-Agent": "revontulivahti-camera-check/1.0 (+https://github.com/pekkasuni-dot/revontulivahti)",
        "Range": f"bytes=0-{STILL_HEAD_BYTES - 1}"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = r.read(STILL_HEAD_BYTES)
            total = None
            cr = r.headers.get("Content-Range")   # "bytes 0-65535/1159038"
            if cr and "/" in cr and cr.rsplit("/", 1)[1].isdigit():
                total = int(cr.rsplit("/", 1)[1])
            elif r.status == 200 and r.headers.get("Content-Length", "").isdigit():
                total = int(r.headers["Content-Length"])
            lm = None
            if r.headers.get("Last-Modified"):
                try:
                    lm = int(parsedate_to_datetime(r.headers["Last-Modified"]).timestamp() * 1000)
                except Exception:
                    lm = None
            ctype = r.headers.get("Content-Type", "")
            final = r.geturl()
            if not data or not ctype.startswith("image/"):
                return {"status": r.status, "hash": None, "total": total, "lastModified": lm, "finalUrl": final}
            return {"status": r.status, "hash": hashlib.sha256(data).hexdigest(), "total": total,
                    "lastModified": lm, "finalUrl": final}
    except urllib.error.HTTPError as e:
        return {"status": e.code, "hash": None, "total": None, "lastModified": None, "finalUrl": None}
    except Exception as e:
        print(f"  Haku epaonnistui ({url}): {e}", file=sys.stderr)
        return {"status": None, "hash": None, "total": None, "lastModified": None, "finalUrl": None}


def still_status(cam, prev, now_ms):
    """Still-kameran tila camera-status.json:iin.
    imageChangedAt = milloin kuvan sisalto viimeksi muuttui (tiiviste). Muutoshetkena
    kaytetaan Last-Modifiedia, jos se osuu edellisen tarkistuksen ja nykyhetken valiin,
    muuten tarkistushetkea. Pelkka Last-Modified ei riita: KHO paivitti sita vaikka kuva
    pysyi samana (yoseuranta 24.10.).
    offline = kameran 'ei kaynnissa' -kuva tai haku epaonnistuu. 'Ei kaynnissa' -kuva
    tunnistetaan cameras.json:in image-kentista: offlineBytes (koko, esim. Starvisorin
    68 626 tavua) tai offlineUrlMatch (uudelleenohjauksen kohde, esim. Twitchin
    "404_preview", kun lahetys ei ole kaynnissa)."""
    img = cam.get("image") or {}
    r = fetch_still_head(img["url"])
    placeholder = (r["total"] is not None and r["total"] in (img.get("offlineBytes") or [])) or \
        bool(img.get("offlineUrlMatch") and r.get("finalUrl") and img["offlineUrlMatch"] in r["finalUrl"])
    ok = r["hash"] is not None
    changed_at = prev.get("imageChangedAt")
    if ok and not placeholder:
        if r["hash"] != prev.get("hash") or changed_at is None:
            lm, prev_chk = r["lastModified"], prev.get("lastChecked")
            if lm is not None and lm <= now_ms and (prev_chk is None or lm > prev_chk - 60000):
                changed_at = lm
            else:
                changed_at = now_ms
    fails = 0 if ok else (prev.get("fails") or 0) + 1
    return {
        "type": "still",
        "lastChecked": now_ms,
        "httpStatus": r["status"],
        "hash": r["hash"] if ok else prev.get("hash"),
        "sizeBytes": r["total"],
        "lastModified": r["lastModified"],
        "imageChangedAt": None if placeholder else changed_at,
        "placeholder": placeholder,
        "fails": fails,
        # Kaksi perattaista epaonnistumista (20 min) -> ei kaynnissa; yksi 503 ei harmaannuta.
        "offline": placeholder or fails >= 2,
    }


def check_youtube_camera(video_id):
    """Palauttaa (live: bool, sha256-tiiviste tai None, koko tai None,
    live_equals_nonlive: bool tai None jos ei-live-kuvaa ei saatu haettua)."""
    live_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault_live.jpg"
    nonlive_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
    data, status = fetch_bytes(live_url)
    data2, status2 = fetch_bytes(nonlive_url)
    nonlive_hash = hashlib.sha256(data2).hexdigest() if (data2 is not None and status2 == 200) else None

    if data is not None and status == 200:
        live_hash = hashlib.sha256(data).hexdigest()
        live_equals_nonlive = (nonlive_hash is not None and live_hash == nonlive_hash)
        return True, live_hash, len(data), live_equals_nonlive
    # Varapolku: ei-live-pikkukuva (nain erotamme "striimi ei kaynnissa" -tilan -
    # HUOM: tama on PAATELTY kaytos (ks. MUISTIO), ei virallisesti dokumentoitu
    # YouTuben toimesta - "_live"-pikkukuvavariantin oletetaan haviavan/palaavan
    # 404:aan kun striimi ei ole aktiivinen.
    if nonlive_hash is not None:
        return False, nonlive_hash, len(data2), None
    return False, None, None, None


def main():
    if not os.path.exists(CAMERAS_FILE):
        die(f"{CAMERAS_FILE} puuttuu")
    with open(CAMERAS_FILE, encoding="utf-8") as f:
        cameras = json.load(f)["cameras"]

    prev_status = {}
    if os.path.exists(STATUS_FILE):
        try:
            with open(STATUS_FILE, encoding="utf-8") as f:
                prev_status = json.load(f).get("cameras", {})
        except Exception as e:
            print(f"VAROITUS: edellista {STATUS_FILE}:aa ei voitu lukea ({e}), aloitetaan tyhjasta", file=sys.stderr)

    now_ms = int(time.time() * 1000)
    new_status = {}
    api_res, api_budget, api_client = None, {}, None
    key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if key:
        try:
            with open(STATUS_FILE, encoding="utf-8") as f:
                api_budget = json.load(f).get("ytApi") or {}
        except Exception:
            api_budget = {}
        api_client = ya.Client(key)
        api_res = ya.resolve_all(cameras, prev_status, now_ms, api_client, api_budget)
        print(f"YouTube Data API: {api_client.units} yks, {api_client.searches} hakua "
              f"(vrk {api_budget.get('day')}: hakuja {api_budget.get('search')}/{ya.SEARCH_DAILY_MAX})")
    else:
        print("::warning::YOUTUBE_API_KEY puuttuu - lahetystila kanavien /streams-sivuilta (vanha tapa)")
    channel_cache = {}  # kanava -> [(videoId, otsikko)], haetaan kerran per ajo

    for cam in cameras:
        cid = cam["id"]
        if cam.get("type") == "still":
            prev = prev_status.get(cid, {})
            if prev.get("type") != "still" or prev.get("url") != cam["image"]["url"]:
                prev = {}   # uusi kamera tai vaihtunut osoite -> seuranta alusta
            st = still_status(cam, prev, now_ms)
            st["url"] = cam["image"]["url"]
            new_status[cid] = st
            age = (now_ms - st["imageChangedAt"]) / 60000 if st["imageChangedAt"] else None
            print(f"Still {cid}: http={st['httpStatus']} koko={st['sizeBytes']} "
                  f"muuttui_min={'-' if age is None else f'{age:.0f}'} offline={st['offline']} placeholder={st['placeholder']}")
            continue
        if cam.get("type") != "youtube":
            continue  # muun tyyppiset eivat kayta tata tarkistusta
        yt = cam["youtube"]
        prev = prev_status.get(cid, {})
        # Edellinen ratkaistu ID on voimassa, ellei cameras.json:in ID ole
        # sen jalkeen muutettu kasin (silloin kasin annettu voittaa).
        vid = yt["videoId"]
        resolved_at = None
        if prev.get("videoId") and prev.get("configVideoId") == yt["videoId"]:
            vid = prev["videoId"]
            resolved_at = prev.get("videoResolvedAt")
        resolve_note = prev.get("resolveNote") if resolved_at else None
        broadcast = prev.get("broadcast") if resolved_at else None
        broadcast_at = prev.get("broadcastCheckedAt") if resolved_at else None
        api = api_res.get(cid) if api_res is not None else None
        if api is not None:
            if api["videoId"] and api["videoId"] != vid:
                print(f"  {cid}: video-ID {vid} -> {api['videoId']} ({api['resolveNote']}: {api.get('title')})")
                vid = api["videoId"]
            resolve_note, resolved_at = api["resolveNote"], now_ms
            broadcast, broadcast_at = api["broadcast"], now_ms
            if api.get("madeForKids") is True:
                # Developer Policies III.E.4.j: MFK-videolle seuranta pois. Sovelluksessa ei omaa
                # seurantaa, upotus youtube-nocookie.comista -> tieto lokiin tarkistusta varten.
                print(f"::warning::{cid}: video on merkitty lastensisalloksi (madeForKids=true)")
            if api.get("embeddable") is False:
                print(f"::warning::{cid}: omistaja on estanyt upotuksen (embeddable=false) - poista kamera (paatos 76)")
        elif yt.get("channelId") and yt.get("titleMatch") and \
                (resolved_at is None or now_ms - resolved_at >= RESOLVE_INTERVAL_MS):
            ch = yt["channelId"]
            if ch not in channel_cache:
                channel_cache[ch] = yl.channel_streams(ch)
                if channel_cache[ch] is None:   # merkit eivat jasentyneet -> vanha tapa
                    channel_cache[ch] = [{"videoId": v, "title": t, "live": None} for v, t in yl.channel_titles(ch)]
            if channel_cache[ch]:
                r = yl.resolve_camera_live(channel_cache[ch], yt["titleMatch"], vid)
                resolve_note = r["reason"]
                broadcast, broadcast_at = r.get("broadcast"), now_ms
                if r["videoId"] and r["videoId"] != vid:
                    print(f"  {cid}: video-ID {vid} -> {r['videoId']} ({r['reason']}: {r.get('title')})")
                    vid = r["videoId"]
                resolved_at = now_ms
            else:
                resolve_note = "kanavan /streams-haku epaonnistui"
        print(f"Tarkistetaan {cid} ({vid}) ...")
        live, sha, size, live_equals_nonlive = check_youtube_camera(vid)

        # Uusi video-ID = uusi lahetys: pysyvyysseuranta alkaa alusta, jottei
        # vanhan (paattyneen) lahetyksen historia leimaa uutta staattiseksi.
        if prev.get("videoId", yt["videoId"]) != vid:
            prev = {}
        changed = (sha is not None) and (sha != prev.get("hash"))
        last_changed = now_ms if (changed or "lastChanged" not in prev) else prev["lastChanged"]
        # firstSeenAt puuttuu vanhasta (ennen OSA 2:ta kirjoitetusta) tiedostosta -
        # kayta silloin edellista lastChecked:ia parempana arviona kuin now_ms,
        # jotta skeeman paivitys ei nollaa pitkittaista havaintoikkunaa turhaan.
        first_seen = prev.get("firstSeenAt", prev.get("lastChecked", now_ms))

        # live==nonlive -signaali: nollaa heti kun ne eroavat edes kerran -
        # vain YHTAJAKSOINEN tasmaaminen riittavan pitkaan lasketaan merkiksi.
        if live_equals_nonlive:
            live_equals_nonlive_since = prev.get("liveEqualsNonLiveSinceMs") or now_ms
        else:
            live_equals_nonlive_since = None

        unchanged_duration_ms = now_ms - last_changed
        observed_long_enough = (now_ms - first_seen) >= CUSTOM_THUMBNAIL_MIN_OBSERVATION_MS
        longitudinal_static = observed_long_enough and unchanged_duration_ms >= CUSTOM_THUMBNAIL_MIN_OBSERVATION_MS
        # 2026-11-22: live==ei-live EI enaa merkitse kiinteaa kuvaa. YouTube antaa nykyaan saman kuvan
        # hqdefault.jpg- ja hqdefault_live.jpg-osoitteille myos oikeasti eläville lähetyksille (todettu
        # 20.11. kameratarkistuksessa ja 22.11. ajossa: Levi, Sodankylä muuttuivat, silti live==ei-live)
        # -> kaikki kamerat saivat vaaran "Ei muutu (kiintea kuva?)". Vain pitkittainen signaali.
        # liveEqualsNonLive* jaa tiedostoon diagnostiikaksi.
        is_custom_thumbnail = longitudinal_static

        new_status[cid] = {
            "videoId": vid,
            "configVideoId": yt["videoId"],
            "videoResolvedAt": resolved_at,
            "resolveNote": resolve_note,
            "broadcast": broadcast,
            "broadcastCheckedAt": broadcast_at,
            "lastChecked": now_ms,
            "lastChanged": last_changed,
            "firstSeenAt": first_seen,
            "hash": sha,
            "live": live,
            "sizeBytes": size,
            "liveEqualsNonLive": live_equals_nonlive,
            "liveEqualsNonLiveSinceMs": live_equals_nonlive_since,
            "isCustomThumbnail": is_custom_thumbnail,
        }
        if api is not None:
            new_status[cid].update({k: api.get(k) for k in ("embeddable", "madeForKids", "playlistAt", "searchAt")})
            new_status[cid]["source"] = "api"
        age_min = (now_ms - last_changed) / 60000
        print(f"  lahetys={broadcast} live={live} muuttui={changed} ika_min={age_min:.1f} koko={size} "
              f"live==nonlive={live_equals_nonlive} mukautettu_kuva={is_custom_thumbnail}")

    result = {"generated": now_ms, "staleThresholdMs": STALE_THRESHOLD_MS, "cameras": new_status}
    if api_client is not None:
        result["ytApi"] = api_budget
    os.makedirs("data", exist_ok=True)
    with open(STATUS_FILE, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=0)
    print(f"OK: {STATUS_FILE} paivitetty ({len(new_status)} kameraa)")


if __name__ == "__main__":
    main()
