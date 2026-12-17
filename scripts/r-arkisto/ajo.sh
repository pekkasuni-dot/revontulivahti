#!/bin/bash
# Päätös 166: lataa R-arkiston ja kamerakirkkauden Zenodosta (CC BY 4.0) + Kp GFZ:ltä ja ajaa analyysi.py:n.
# Raakadata (~1,5 Gt pakattuna) jää ajon väliaikaiseen hakemistoon, EI repoon. Tulos: docs/raportit/r-arkisto/tulokset.json
set -eu
D=/tmp/z; mkdir -p $D
R=https://zenodo.org/api/records/19051454/files; I=https://zenodo.org/api/records/19365681/files
ASEMAT=${ASEMAT:-"KIL ABK SOD MUO KEV HAN LRV OUJ PEL IVA NUR"}
hae(){ for k in 1 2 3; do curl -sfL -m 1500 "$1" -o "$2" && return 0; sleep 20; done; echo "HAKU EPÄONNISTUI $1"; return 1; }
for s in KIL ABK SOD; do hae "$I/I_${s}_Green.7z/content" $D/I_${s}_Green.7z || true; done
for s in $ASEMAT; do hae "$R/R_$s.7z/content" $D/R_$s.7z || true; done
hae https://kp.gfz-potsdam.de/app/files/Kp_ap_since_1932.txt $D/Kp_ap_since_1932.txt || true
df -h /tmp | tail -1
rm -f $D/tunnit.csv
ASEMAT="$ASEMAT" POISTA=1 TUNNIT=$D/tunnit.csv python3 -u scripts/r-arkisto/analyysi.py $D ${OUT_DIR:-docs/raportit/r-arkisto}
