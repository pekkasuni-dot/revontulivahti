#!/bin/bash
# Selvitys 3: OMNI2-tuntidatan saatavuus ja Python-portti.
set -u
D=/tmp/ov; mkdir -p $D; cd $D
for u in https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2025.dat http://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2025.dat https://spdf.sci.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2025.dat https://omniweb.gsfc.nasa.gov/ftpbrowser/ https://cdaweb.gsfc.nasa.gov/pub/data/omni/omni_cdaweb/hourly/2026/ https://spdf.gsfc.nasa.gov/pub/data/omni/omni_cdaweb/hourly/2026/; do
  echo "-- $u"; curl -sS -L --max-time 60 -o t.bin -w 'HTTP %{http_code} %{size_download}\n' "$u" 2>&1 | tail -2; done
curl -sS -L --max-time 60 https://cdaweb.gsfc.nasa.gov/pub/data/omni/omni_cdaweb/hourly/2026/ | grep -oE 'omni2_h0_mrg1hr_2026[0-9]*_v[0-9]*\.cdf' | sort -u | tail -3
curl -sS -L --max-time 120 -o o25.dat https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2025.dat 2>&1|tail -1; [ -s o25.dat ] && { wc -l o25.dat; tail -1 o25.dat | cut -c1-80; }
curl -sS -L --max-time 120 -o o26.dat https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2026.dat 2>&1|tail -1; [ -s o26.dat ] && { wc -l o26.dat; awk '$25<9999{l=$0} END{print "viimeinen v:",substr(l,1,40)}' o26.dat; }
echo "== OvationPyme GitHub"
git clone -q --depth 1 https://github.com/lkilcommons/OvationPyme.git op 2>&1 | tail -1 && { ls op; cat op/LICENSE* 2>/dev/null | head -5; grep -rl testdata op | head; ls op/ovationpyme; }
echo "== GDL"
apt-cache policy gnudatalanguage | head -3
