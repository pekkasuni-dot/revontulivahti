#!/usr/bin/env node
/* Näkyvyystyökalun vertailu oikealla aineistolla (päätös 147, §9.11). Hakee samat aineistot kuin sovellus
   (Paitulin WCS: MML:n korkeusmalli 10 m + Luke VMI puuston keskipituus 16 m) ja tulostaa pisteiden sektorit.
   Käyttö: node scripts/nakyvyys-vertailu.mjs "nimi,lat,lon" ...   (ilman pisteitä: oletuspisteet Rovaniemeltä)
   Vaatii verkon (ei toimi Claude-ympäristössä -> ajetaan Actionsissa). --save=<kansio> tallentaa TIFFit. */
import {createRequire} from 'node:module';
import {writeFileSync, mkdirSync} from 'node:fs';
const require = createRequire(import.meta.url);
const C = require('../aurora-core.js');
const WCS = 'https://paituli.csc.fi/geoserver/ows', DEM = 'paituli__mml_korkeusmalli_10m_2019', TREES = 'paituli__luke_vmi_keskipituus_16m_2023';
const args = process.argv.slice(2), save = (args.find(a => a.startsWith('--save=')) || '').slice(7);
let pts = args.filter(a => !a.startsWith('--')).map(a => { const [name, lat, lon] = a.split(','); return {name, lat: +lat, lon: +lon}; });
if(!pts.length) pts = [
  {name: 'Rovaniemi keskusta (Lordin aukio)', lat: 66.5039, lon: 25.7294},
  {name: 'Ounasvaara, laki (metsää)', lat: 66.4930, lon: 25.8000},
  {name: 'Arktikum, ranta (Ounasjoki pohjoiseen)', lat: 66.5095, lon: 25.7255},
  {name: 'Norvajärvi, etelärannan tie', lat: 66.6480, lon: 25.6400},
  {name: 'Kilpisjärvi (raja lähellä)', lat: 69.0440, lon: 20.8030},
  {name: 'Kiiruna (Suomen ulkopuolella)', lat: 67.8558, lon: 20.2253},
];
async function get(url){
  const t = performance.now(), r = await fetch(url, {headers: {Origin: 'https://fi.suni.auroraweather'}});
  const buf = await r.arrayBuffer();
  return {status: r.status, buf, ms: performance.now() - t, enc: r.headers.get('content-encoding'), type: r.headers.get('content-type'),
    cors: r.headers.get('access-control-allow-origin'), cache: r.headers.get('cache-control')};
}
const fmt = s => s.map(x => x.from + '…' + x.to + '° (' + x.width + '°)').join(', ') || 'ei sektoreita';
for(const p of pts){
  console.log('\n## ' + p.name + ' ' + p.lat + ', ' + p.lon);
  const bb = C.viewBBox(p.lat, p.lon), tm = C.tm35fin(p.lat, p.lon);
  console.log('TM35FIN', tm.e.toFixed(1), tm.n.toFixed(1), 'alue', JSON.stringify(bb), (bb.e1 - bb.e0) + ' x ' + (bb.n1 - bb.n0) + ' m');
  try{
    const [d, t] = await Promise.all([get(C.viewWcsUrl(WCS, DEM, bb)), get(C.viewWcsUrl(WCS, TREES, bb))]);
    for(const [n, x] of [['korkeusmalli', d], ['puusto', t]])
      console.log(n, 'status', x.status, x.type, 'tavuja', x.buf.byteLength, 'haku', x.ms.toFixed(0) + ' ms', 'encoding', x.enc, 'cors', x.cors, 'cache', x.cache);
    if(save){ mkdirSync(save, {recursive: true}); const k = p.name.replace(/[^a-z0-9]+/gi, '_');
      writeFileSync(save + '/' + k + '-dem.tif', Buffer.from(d.buf)); writeFileSync(save + '/' + k + '-puusto.tif', Buffer.from(t.buf)); }
    if(d.status !== 200 || !/tiff/.test(d.type || '')){ console.log('korkeusmalli: ei dataa ->', Buffer.from(d.buf).toString('utf8').slice(0, 300)); continue; }
    const t0 = performance.now();
    const dem = await C.parseGeoTiffAsync(d.buf);
    const trees = t.status === 200 && /tiff/.test(t.type || '') ? await C.parseGeoTiffAsync(t.buf) : null;
    const t1 = performance.now();
    const sum = a => { let s = 0; for(let i = 0; i < a.length; i++) s += a[i]; return s; };
    console.log('dem', dem.width + 'x' + dem.height, dem.data.constructor.name, 'e0', dem.e0, 'n1', dem.n1, 'dx', dem.dx, 'nodata', dem.nodata, 'summa', sum(dem.data).toFixed(1));
    if(trees) console.log('puusto', trees.width + 'x' + trees.height, trees.data.constructor.name, 'e0', trees.e0, 'n1', trees.n1, 'dx', trees.dx, 'nodata', trees.nodata, 'summa', sum(trees.data));
    const p1 = C.viewProfile(dem, trees, p.lat, p.lon); const t2 = performance.now();
    const r = C.viewAnalyze(dem, trees, p.lat, p.lon); const t3 = performance.now();
    console.log('ajat: purku', (t1 - t0).toFixed(1), 'ms, profiili', (t2 - t1).toFixed(1), 'ms, koko analyysi (siirtoehdokkaat)', (t3 - t2).toFixed(1), 'ms');
    if(!r.ok){ console.log('TULOS: ei laskentaa (' + r.reason + ')'); continue; }
    console.log('maanpinta', r.ground.toFixed(1), 'm; puuston tietoaukko', r.treeGap, '; suuntia ilman maanpintaa', r.noData.reduce((a, b) => a + b, 0));
    console.log('kiinteä sääntö (3°, 3000 m):', r.fixed.ok ? 'TÄYTTYY' : 'ei täyty', 'levein', r.fixed.widest + '°', 'keskihorisontti', r.fixed.mean.toFixed(2) + '°', '|', fmt(r.fixed.sectors));
    console.log('oletus (3°, 1000 m):', fmt(C.viewFilter(r, 3, 1000)));
    console.log('0° / 500 m:', fmt(C.viewFilter(r, 0, 500)), '| 6° / 1500 m:', fmt(C.viewFilter(r, 6, 1500)));
    console.log('horisontti 1000 m / 3000 m suunnittain (°):');
    console.log('  ' + Array.from({length: r.n || 37}, (_, i) => C.viewDirDeg(i, r.full) + ':' + r.prof[i * r.bands + 9].toFixed(1) + '/' + r.prof[i * r.bands + 29].toFixed(1)).join(' '));
    console.log('siirtoehdotus:', r.move ? JSON.stringify(r.move) : 'ei');
  }catch(e){ console.log('VIRHE', e && e.message); }
}
