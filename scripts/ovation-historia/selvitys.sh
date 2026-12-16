#!/bin/bash
# Selvitys 2: aurinkotuuliarkistojen kattavuus ja OVATION Prime -koodin syötteet.
set -u
D=/tmp/ov; mkdir -p $D; cd $D
echo "== OMNI hakemistot"
for u in https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/ https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/monthly_1min/ https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/; do
  echo "-- $u"; curl -sL -w '\nHTTP %{http_code}\n' "$u" | grep -oE 'href="[^"]+"|HTTP [0-9]+' | tail -8; done
echo "== OMNI 1 min 2026 (vuositiedosto)"
curl -sL -o m26.asc https://spdf.gsfc.nasa.gov/pub/data/omni/high_res_omni/omni_min2026.asc -w 'HTTP %{http_code}\n'; [ -s m26.asc ] && { wc -l m26.asc; awk '$22<9999 && $15<9999{l=$0} END{print "viimeinen kelvollinen:",l}' m26.asc | cut -c1-120; }
echo "== DSCOVR NGDC"
for u in https://www.ngdc.noaa.gov/dscovr/data/ https://www.ngdc.noaa.gov/dscovr/data/2026/ https://www.ngdc.noaa.gov/dscovr/data/2026/12/; do
  echo "-- $u"; curl -sL -w '\nHTTP %{http_code}\n' "$u" | grep -oE 'href="[^"]+"|HTTP [0-9]+' | tail -6; done
echo "== OVATION Prime syötteet"
curl -sL -o op.zip "https://sourceforge.net/projects/ovation-prime/files/latest/download" && unzip -q op.zip
cd ovation-prime_2.3.0
sudo apt-get install -qq -y poppler-utils >/dev/null 2>&1; pdftotext README.pdf - | head -150
echo "-- ov_realtime.pro"; sed -n 1,140p ov_realtime.pro
echo "-- ap_inter_sol.pro"; cat ap_inter_sol.pro
echo "-- fast_get_jea.pro"; cat fast_get_jea.pro
echo "-- season_weights.pro"; cat season_weights.pro
head -5 premodel/winter_diff.txt; head -5 premodel/winter_prob_b_diff.txt
