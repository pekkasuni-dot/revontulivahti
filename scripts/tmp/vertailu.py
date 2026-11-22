"""VALIAIKAINEN (poistetaan ennen yhdistamista): Data API vs. vanha /streams-tapa samalla hetkella."""
import json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import youtube_api as ya, youtube_live as yl
cams = json.load(open('data/cameras.json'))['cameras']
try:
    prev = json.load(open('data/camera-status.json'))['cameras']
except Exception:
    prev = {}
now = int(time.time() * 1000)
c = ya.Client(os.environ['YOUTUBE_API_KEY'])
api = ya.resolve_all(cams, prev, now, c, {})
cache, old = {}, {}
for cam in cams:
    if cam.get('type') != 'youtube':
        continue
    yt = cam['youtube']; p = prev.get(cam['id'], {})
    vid = p['videoId'] if (p.get('videoId') and p.get('configVideoId') == yt['videoId']) else yt['videoId']
    if not (yt.get('channelId') and yt.get('titleMatch')):
        old[cam['id']] = {'videoId': vid, 'broadcast': None, 'resolveNote': 'ei kanavaa'}
        continue
    ch = yt['channelId']
    if ch not in cache:
        cache[ch] = yl.channel_streams(ch)
    s = cache[ch]
    old[cam['id']] = yl.resolve_camera_live(s, yt['titleMatch'], vid) if s else {'videoId': vid, 'broadcast': None, 'resolveNote': 'haku epaonnistui'}
rows, diff = [], 0
for cid in api:
    a, o = api[cid], old.get(cid, {})
    same = a['broadcast'] == o.get('broadcast') and a['videoId'] == o.get('videoId')
    diff += not same
    rows.append(f"| {cid} | {a['broadcast']} {a['videoId']} | {o.get('broadcast')} {o.get('videoId')} | {'sama' if same else 'EROAA'} | {a.get('madeForKids')} | {a.get('embeddable')} | {a['resolveNote']} / {o.get('resolveNote')} |")
out = [f"Aika {time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime())} UTC, API {c.units} yks {c.searches} hakua, eroja {diff}/{len(api)}",
       "| kamera | API | vanha /streams | | MFK | upotus | perustelu API / vanha |", "|---|---|---|---|---|---|---|"] + rows
open('out/vertailu.md', 'w').write('\n'.join(out) + '\n')
print('\n'.join(out))
