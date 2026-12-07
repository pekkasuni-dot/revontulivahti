// VÄLIAIKAINEN: kylien sijainnit tiilistä (z10).
import {createRequire} from 'module';
import zlib from 'zlib';
const AC = createRequire(import.meta.url)('../../aurora-core.js');
const url = (await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0];
const want = {Jukkasjärvi:[20.61,67.85], Lyngseidet:[20.22,69.58], Skibotn:[20.27,69.39], Andenes:[16.12,69.31], Reine:[13.09,67.93]};
const z = 10, tx = lon => Math.floor((lon + 180) / 360 * 2 ** z), ty = lat => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
for(const [n, [lon, lat]] of Object.entries(want)){
  const x = tx(lon), y = ty(lat);
  let buf = Buffer.from(await (await fetch(url.replace('{z}', z).replace('{x}', x).replace('{y}', y))).arrayBuffer());
  if(buf[0] === 0x1f) buf = zlib.gunzipSync(buf);
  for(const p of AC.mvtLayerPoints(new Uint8Array(buf), 'place', z, x, y)) if(p.props.name && p.props.name.includes(n)) console.log('KYLA', JSON.stringify({n, name: p.props.name, cls: p.props.class, lon: +p.lon.toFixed(4), lat: +p.lat.toFixed(4), zh: p.props['name:zh']}));
}
