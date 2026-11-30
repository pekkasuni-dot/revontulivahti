#!/bin/bash
UA="kohdepaikat-esilaskenta/0.1 (tutkimus)"
g(){ echo; echo "=== $1"; curl -sS -L -m 90 -A "$UA" -o /tmp/o.bin -w "HTTP %{http_code} %{size_download} %{content_type}\n" "$1" || true; }
D="https://avoinapi.vaylapilvi.fi/vaylatiedot/digiroad/ows?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:3067"
g "$D&typeNames=digiroad:dr_hoitoluokat&count=3&bbox=430000,7360000,450000,7380000,EPSG:3067"; head -c 3000 /tmp/o.bin
g "$D&typeNames=digiroad:dr_hoitoluokat&count=3000&propertyName=hoitoluokka,tyyppi&bbox=400000,7340000,480000,7420000,EPSG:3067"
python3 - <<'P'
import json,collections
try:
    d=json.load(open('/tmp/o.bin')); c=collections.Counter()
    for f in d['features']:
        p=f['properties']; c[tuple(sorted((k,str(v)) for k,v in p.items() if k not in('id','alku_m','loppu_m','muokkauspv','link_id','kuntakoodi')))]+=1
    print(d.get('numberMatched'), d.get('numberReturned')); [print(k,v) for k,v in c.most_common(40)]
except Exception as e: print('ERR',e); print(open('/tmp/o.bin','rb').read(800))
P
g "$D&typeNames=digiroad:dr_palvelu&count=5000&bbox=240000,7240000,740000,7780000,EPSG:3067"
python3 - <<'P'
import json,collections
d=json.load(open('/tmp/o.bin')); c=collections.Counter(f['properties']['tyyppi'] for f in d['features'])
print(d.get('numberMatched'), d.get('numberReturned'), sorted(c.items()))
seen=set()
for f in d['features']:
    t=f['properties']['tyyppi']
    if t in seen: continue
    seen.add(t); print(json.dumps(f['properties'],ensure_ascii=False))
P
g "$D&typeNames=digiroad:dr_valaistu_tie&count=10&startIndex=20&sortBy=id&bbox=430000,7360000,450000,7380000,EPSG:3067"; head -c 300 /tmp/o.bin
L="https://lipas.fi/geoserver/lipas/ows?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:3067"
g "$L&typeNames=lipas:lipas_301_laavu_kota_kammi&count=2"; head -c 3000 /tmp/o.bin
g "$L&typeNames=lipas:lipas_301_laavu_kota_kammi&bbox=240000,7240000,740000,7780000,EPSG:3067"; python3 -c "
import json;d=json.load(open('/tmp/o.bin'));print(d.get('numberMatched'),d.get('numberReturned'),len(d['features']))"
g "$L&typeNames=lipas:lipas_206_ruoanlaittopaikka&count=1"; head -c 1500 /tmp/o.bin
g "https://www.nic.funet.fi/index/geodata/luke/vmi/2023/README-2023.txt"; head -c 6000 /tmp/o.bin
sudo apt-get install -y -qq gdal-bin >/dev/null 2>&1
echo; echo "=== gdalinfo funet"
gdalinfo /vsicurl/https://www.nic.funet.fi/index/geodata/luke/vmi/2023/keskipituus_vmi1x_1923.tif | head -60
curl -sI -A "$UA" https://www.nic.funet.fi/index/geodata/luke/vmi/2023/keskipituus_vmi1x_1923.tif | head -12
echo "=== Luke WCS"
g "https://kartta.luke.fi/geoserver/MVMI/ows?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=MVMI__keskipituus_1923"; head -c 3500 /tmp/o.bin
g "https://kartta.luke.fi/geoserver/MVMI/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=MVMI__keskipituus_1923&subset=E(440000,444000)&subset=N(7374000,7378000)&format=image/tiff"
gdalinfo -stats /tmp/o.bin | head -50
echo "=== Overpass"
curl -sS -m 120 -A "$UA" --data-urlencode 'data=[out:json][timeout:60];(nwr["amenity"="shelter"](66.3,25.3,66.7,26.3);nwr["leisure"="firepit"](66.3,25.3,66.7,26.3);nwr["tourism"="wilderness_hut"](66.3,25.3,66.7,26.3);nwr["amenity"="parking"](66.45,25.6,66.55,25.9);nwr["highway"="rest_area"](66.3,25.3,66.7,26.3););out center tags;' https://overpass-api.de/api/interpreter -o /tmp/o.bin -w "HTTP %{http_code} %{size_download}\n"
python3 - <<'P'
import json,collections
d=json.load(open('/tmp/o.bin')); c=collections.Counter()
for e in d['elements']:
    t=e.get('tags',{}); c[(e['type'],t.get('amenity'),t.get('leisure'),t.get('tourism'),t.get('highway'),t.get('shelter_type'),t.get('access'))]+=1
[print(k,v) for k,v in c.most_common(40)]; print(json.dumps(d['elements'][:2],ensure_ascii=False)[:800])
P
exit 0
