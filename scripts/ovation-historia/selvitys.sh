#!/bin/bash
# Selvitys: mistä OVATION Prime -koodi ja aurinkotuulihistoria saadaan, ja kuinka pitkälle ne ulottuvat.
set -u
D=/tmp/ov; mkdir -p $D; cd $D
echo "== OVATION Prime (SourceForge, IDL, public domain)"
curl -sL -o op.zip "https://sourceforge.net/projects/ovation-prime/files/latest/download" && ls -l op.zip && unzip -l op.zip | head -80
echo "== ovationpyme (PyPI)"
pip download --no-deps ovationpyme 2>&1 | tail -3; ls -l *.tar.gz *.whl 2>/dev/null
for f in *.tar.gz; do [ -f "$f" ] && tar tzf "$f" | head -60; done
pip show ovationpyme 2>/dev/null
curl -s https://pypi.org/pypi/ovationpyme/json | python3 -c 'import sys,json;d=json.load(sys.stdin)["info"];print(d["version"],d["license"],d["home_page"],d["project_urls"])' || true
echo "== OMNI 1 min: viimeisimmät tiedostot"
curl -s https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/ | grep -o 'omni_min20[0-9]*\.asc' | sort -u | tail -3
curl -s https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/monthly_1min/ | grep -o 'omni_min2026[0-9]*\.asc' | sort -u | tail -4
F=$(curl -s https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/monthly_1min/ | grep -o 'omni_min2026[0-9]*\.asc' | sort -u | tail -1)
if [ -n "$F" ]; then curl -s -o last.asc "https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/monthly_1min/$F"; echo "$F rivejä $(wc -l < last.asc)"; awk '$17<9999' last.asc | tail -2; fi
echo "== NOAA DSCOVR -arkisto (NGDC), joulukuu 2026"
curl -s "https://www.ngdc.noaa.gov/dscovr/data/2026/12/" | grep -o 'oe_[a-z0-9_]*_s2026120[0-9]*[^"]*\.nc\.gz' | sort -u | head -8
curl -s "https://www.ngdc.noaa.gov/dscovr/data/2026/12/" | grep -o 'oe_[a-z0-9_]*_s202612[0-9]*' | sort -u | tail -4
echo "== NGDC OVATION Prime -arkisto"
curl -s -o /dev/null -w '%{http_code}\n' https://www.ngdc.noaa.gov/stp/ovation_prime/data/
curl -s https://www.ngdc.noaa.gov/stp/ovation_prime/data/ | grep -o 'href="[^"]*"' | head -20
