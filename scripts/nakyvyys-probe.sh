#!/bin/bash
# VÄLIAIKAINEN (päätös 121). Kierros 1: hakemistot ja palvelujen vastaukset ilman avainta.
P="python3 scripts/nakyvyys-probe.py"
$P https://www.nic.funet.fi/index/geodata/ https://www.nic.funet.fi/index/geodata/luke/ \
   https://www.nic.funet.fi/index/geodata/luke/vmi/ https://www.nic.funet.fi/index/geodata/mml/ \
   https://www.nic.funet.fi/index/geodata/mml/dem10m/ https://www.nic.funet.fi/index/geodata/mml/dem2m/
for u in \
  "https://paituli.csc.fi/geoserver/ows?service=WCS&version=2.0.1&request=GetCapabilities" \
  "https://paituli.csc.fi/geoserver/ogc/stac/v1/collections" \
  "https://kartta.luke.fi/geoserver/MVMI/ows?service=WCS&version=2.0.1&request=GetCapabilities" \
  "https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/WMTSCapabilities.xml" \
  "https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/ortokuva/default/WGS84_Pseudo-Mercator/10/277/583.jpg" \
  "https://avoin-paikkatieto.maanmittauslaitos.fi/ortokuvat-ja-korkeusmallit/wcs/v2?service=WCS&version=2.0.1&request=GetCapabilities" ; do
  python3 - "$u" <<'PY'
import sys, re
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('p', 'scripts/nakyvyys-probe.py'); m = importlib.util.module_from_spec(spec)
sys.argv = [sys.argv[0]] + sys.argv[1:]
u = sys.argv[1]; sys.argv = sys.argv[:1]
spec.loader.exec_module(m)
t = m.probe(u, body=1500)
if isinstance(t, str):
    ids = sorted(set(re.findall(r'(?:CoverageId|ows:Identifier|"id")\W+([\w:.\-]+)', t)))
    keep = [i for i in ids if re.search(r'vmi|keskipit|pituus|dem|korkeus|orto|height', i, re.I)]
    print('  tunnisteita', len(ids), 'osuvat:', keep[:80])
PY
done
