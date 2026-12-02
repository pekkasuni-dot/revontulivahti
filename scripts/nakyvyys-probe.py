#!/usr/bin/env python3
"""VÄLIAIKAINEN selvitystyökalu (päätös 121, toimeksiannon kohta 2). Poistetaan ennen mainiin yhdistämistä.
Tulostaa osoitteiden tilan, otsakkeet (CORS, välimuisti, Range) ja rungon alun. Ei avaimia."""
import sys, re, urllib.request, urllib.error

HDRS = ['content-type', 'content-length', 'access-control-allow-origin', 'cache-control', 'accept-ranges',
        'last-modified', 'etag', 'www-authenticate', 'expires']

def probe(url, method='GET', rng=None, grep=None, body=600):
    req = urllib.request.Request(url, method=method, headers={'Origin': 'https://example.org', 'User-Agent': 'probe/1'})
    if rng: req.add_header('Range', rng)
    print('\n===', method, url, rng or '')
    try:
        r = urllib.request.urlopen(req, timeout=60)
    except urllib.error.HTTPError as e:
        r = e
    except Exception as e:
        print('VIRHE', repr(e)); return None
    print('status', r.status if hasattr(r, 'status') else r.code)
    for h in HDRS:
        v = r.headers.get(h)
        if v: print(' ', h + ':', v)
    if method == 'HEAD': return None
    data = r.read(4_000_000)
    ct = r.headers.get('content-type', '')
    if 'text' in ct or 'xml' in ct or 'json' in ct or 'html' in ct:
        txt = data.decode('utf-8', 'replace')
        if grep:
            hits = sorted(set(re.findall(grep, txt)))
            print('  osumia', len(hits)); print('  ' + '\n  '.join(hits[:150]))
        else:
            print(txt[:body])
        return txt
    print('  tavuja', len(data), data[:16])
    return data

HREF = r'href="([^"?][^"]*)"'
for u in sys.argv[1:] or []:
    probe(u, grep=HREF)
