#!/bin/bash
# VÄLIAIKAINEN (päätös 121). Kierros 3: sovelluksen oma laskenta oikealla aineistolla + ristiintarkistus rasteriolla.
node --version
node scripts/nakyvyys-vertailu.mjs --save=probe-out $PISTEET
python3 - <<'PY'
import glob, rasterio, numpy as np
for f in sorted(glob.glob('probe-out/*.tif')):
    with rasterio.open(f) as ds:
        a = ds.read(1)
        print(f, ds.width, ds.height, ds.dtypes[0], 'vasen ylä keskipiste', ds.xy(0, 0), 'summa', float(a.astype('float64').sum()),
              'tiled', ds.profile.get('tiled'), 'blocks', ds.block_shapes[0])
PY
echo "--- gzip-siirto (Accept-Encoding) ---"
for c in paituli__mml_korkeusmalli_10m_2019 paituli__luke_vmi_keskipituus_16m_2023; do
  curl -s -o /dev/null -H 'Accept-Encoding: gzip, br' -w "$c koko %{size_download} aika %{time_total} s\n" -D - \
    "https://paituli.csc.fi/geoserver/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=$c&subset=E(440366,446620)&subset=N(7376100,7379400)&format=image/tiff" | grep -i -E "content-encoding|content-length|koko|HTTP"
done
