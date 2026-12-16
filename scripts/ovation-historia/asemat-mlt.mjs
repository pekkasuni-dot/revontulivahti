// Asemien AACGM-leveys sekä MLT ja auringon korkeus jokaisen tunnin puolivälissä 2000–2025 (sovelluksen omat kaavat).
// Ajo: node asemat-mlt.mjs <tulokset.json> <ulos-hakemisto>
// Asemat: tulokset.json:n .tunnit (kaikki R-asemat) ja .asemat (kamera-asemat) yhdistettynä, {id: {glat, glon}}.
import fs from 'fs'; import {createRequire} from 'module';
const C = createRequire(import.meta.url)('../../aurora-core.js');
const [, , tulokset, outDir] = process.argv;
const J = JSON.parse(fs.readFileSync(tulokset, 'utf8')), asemat = {...(J.asemat || {}), ...(J.tunnit || {})};
if (!Object.keys(asemat).length) throw new Error('ei asemia (.tunnit / .asemat)');
console.log('asemat', Object.keys(asemat).join(' '));
const t0 = Date.UTC(2000, 0, 1), n = (Date.UTC(2026, 0, 1) - t0) / 3600e3;
const meta = {t0: '2000-01-01T00:30:00Z', tunteja: n, asemat: {}};
for (const [id, a] of Object.entries(asemat)) {
  const g = C.ovalGeo(a.glat, a.glon), mlt = new Float32Array(n), sun = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = new Date(t0 + i * 3600e3 + 1800e3); mlt[i] = C.magLocalTime(g.mlon, t); sun[i] = C.sunAltitude(t, a.glat, a.glon); }
  fs.writeFileSync(`${outDir}/${id}-mlt.f32`, Buffer.from(mlt.buffer)); fs.writeFileSync(`${outDir}/${id}-sun.f32`, Buffer.from(sun.buffer));
  meta.asemat[id] = {glat: a.glat, glon: a.glon, mlat: g.mlat, mlon: g.mlon};
}
fs.writeFileSync(`${outDir}/meta.json`, JSON.stringify(meta, null, 1));
console.log(Object.keys(meta.asemat).join(' '), n);
