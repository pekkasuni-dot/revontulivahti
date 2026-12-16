#!/bin/bash
# Vaihe 2: rakenne. Lataa KIL/ABK/SOD/LRV R ja vihreät kamerat, näytä otsakkeet.
set -u
mkdir -p /tmp/z && cd /tmp/z
R=https://zenodo.org/api/records/19051454/files; I=https://zenodo.org/api/records/19365681/files
for s in KIL ABK SOD LRV; do curl -sfL -m 900 "$R/R_$s.7z/content" -o R_$s.7z || echo "EPÄONNISTUI R_$s"; done
for s in KIL ABK SOD; do curl -sfL -m 900 "$I/I_${s}_Green.7z/content" -o I_${s}_Green.7z || echo "EPÄONNISTUI I_$s"; done
ls -la; which 7z 7za
for f in *.7z; do 7z x -y "$f" > /dev/null; done
ls -la
for f in *.csv *.txt; do [ -f "$f" ] || continue; echo "=== $f $(wc -l < "$f") riviä"; head -30 "$f"; echo ...; tail -3 "$f"; done
