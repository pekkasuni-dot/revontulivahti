#!/bin/bash
# VÄLIAIKAINEN (päätös 133). Kierros 3: sovelluksen oma laskenta oikealla aineistolla + ristiintarkistus rasteriolla.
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
echo "--- puuston tarkkuus: miksi välillä 32 m? ---"
for bb in "E(443502,449682)&subset=N(7375228,7378466)" "E(440385,446565)&subset=N(7376501,7379743)" "E(440224,446404)&subset=N(7377129,7380370)"; do
 for x in "" "&scalefactor=1" "&scalesize=i(386),j(203)" "&scalesize=E(386),N(203)" "&scaleaxes=E(1),N(1)" "&interpolation=nearest%20neighbor"; do
  curl -s -o t.tif -w "[$bb$x] status %{http_code} koko %{size_download}\n" "https://paituli.csc.fi/geoserver/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=paituli__luke_vmi_keskipituus_16m_2023&subset=$bb&format=image/tiff&compression=DEFLATE$x"
  python3 -c "
import rasterio
try:
    ds = rasterio.open('t.tif'); print('   ', ds.width, ds.height, ds.res, ds.profile.get('compress'))
except Exception as e: print('   ei tiff:', open('t.tif','rb').read(160))
"
 done
done
