#!/bin/bash
# Vaihe 1: metatiedot ja tiedostolistat Zenodosta.
set -u
mkdir -p /tmp/z
for r in 19051454 19365681; do
  curl -sfL -m 60 "https://zenodo.org/api/records/$r" -o /tmp/z/$r.json || echo "HAKU EPÄONNISTUI $r"
  python3 - "$r" <<'PY'
import json,sys
d=json.load(open('/tmp/z/%s.json'%sys.argv[1])); m=d['metadata']
print('==',m['title']); print('LISENSSI', m.get('license')); print('VERSIO', m.get('version'), m.get('publication_date'))
print(m.get('description','')[:4000])
for f in d['files']: print('TIEDOSTO', f['key'], f['size'], f['links']['self'])
PY
done
