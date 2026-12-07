// VÄLIAIKAINEN (poistetaan ennen yhdistämistä): listaa OpenFreeMapin place-kohteet Lapin alueelta tasoittain.
import {createRequire} from 'module';
import zlib from 'zlib';
const AC = createRequire(import.meta.url)('../../aurora-core.js');
const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json();
const url = tj.tiles[0];
const BB = {w: 19, e: 31, s: 64.5, n: 70.2};
const tx = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const ty = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
const first = {};
for(let z = 3; z <= 10; z++){
  for(let x = tx(BB.w, z); x <= tx(BB.e, z); x++) for(let y = ty(BB.n, z); y <= ty(BB.s, z); y++){
    let buf = Buffer.from(await (await fetch(url.replace('{z}', z).replace('{x}', x).replace('{y}', y))).arrayBuffer());
    if(buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
    for(const p of AC.mvtLayerPoints(new Uint8Array(buf), 'place', z, x, y)){
      if(p.lon < BB.w || p.lon > BB.e || p.lat < BB.s || p.lat > BB.n) continue;
      const k = p.props.name + '|' + p.props.class;
      if(!first[k]) first[k] = {name: p.props.name, cls: p.props.class, rank: p.props.rank, z, lat: +p.lat.toFixed(4), lon: +p.lon.toFixed(4), en: p.props['name:en'], zh: p.props['name:zh']};
    }
  }
}
const rows = Object.values(first).filter(r => ['city', 'town', 'village'].includes(r.cls) || r.z <= 9).sort((a, b) => a.z - b.z || (a.rank ?? 99) - (b.rank ?? 99));
for(const r of rows) console.log(JSON.stringify(r));
