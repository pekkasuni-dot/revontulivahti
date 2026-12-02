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
echo "--- GeoTIFF-kirjoitusvalinnat (koko) ---"
B="https://paituli.csc.fi/geoserver/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=paituli__mml_korkeusmalli_10m_2019&subset=E(440385,446565)&subset=N(7376501,7379743)&format=image/tiff"
for x in "" "&geotiff:compression=DEFLATE" "&geotiff:compression=LZW" "&geotiff:tiling=false" "&geotiff:compression=DEFLATE&geotiff:predictor=3" "&geotiff:tilewidth=256&geotiff:tileheight=256" "&compression=DEFLATE" "&scalefactor=0.625"; do
  curl -s -o t.tif -w "[$x] status %{http_code} koko %{size_download} aika %{time_total} s\n" "$B$x"
  python3 -c "
import rasterio
try:
    ds = rasterio.open('t.tif'); print('   ', ds.width, ds.height, ds.profile.get('compress'), ds.profile.get('tiled'), ds.block_shapes[0], ds.tags(ns='IMAGE_STRUCTURE'))
except Exception as e: print('   ei tiff:', open('t.tif','rb').read(200))
"
done
echo "--- meri ja raja: korkeusmallin arvot ---"
python3 - <<'PY'
import urllib.request, rasterio, numpy as np
def cov(name, e0, e1, n0, n1):
    u = "https://paituli.csc.fi/geoserver/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=paituli__mml_korkeusmalli_10m_2019&subset=E(%d,%d)&subset=N(%d,%d)&format=image/tiff" % (e0, e1, n0, n1)
    d = urllib.request.urlopen(u, timeout=60).read()
    with rasterio.MemoryFile(d) as m, m.open() as ds:
        a = ds.read(1); print(name, a.shape, 'nodata', ds.nodata, 'min', a.min(), 'max', a.max(), 'tasan 0:', int((a == 0).sum()), '-9999:', int((a == -9999).sum()), 'välillä (0, 0.5):', int(((a > 0) & (a < 0.5)).sum()), 'alle 0:', int((a < 0).sum()))
        r = a[a.shape[0] // 2]; print('   keskirivi (joka 20.):', np.round(r[::20], 2).tolist())
cov('Helsinki, Kaivopuiston ranta ja meri', 385000, 388000, 6669500, 6671500)
cov('Hailuoto länsiranta', 380000, 384000, 7212000, 7214000)
cov('Kilpisjärvi (raja järvessä)', 249935, 256101, 7671364, 7674847)
cov('Tornio-Haaparanta', 370000, 376000, 7300000, 7303000)
PY
