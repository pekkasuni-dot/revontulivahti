#!/usr/bin/env node
// Toimeksianto 6 B (3.12.2026): vanha (kpVisibility, dipoli) vs. uusi (Starkov 1994 + AACGM + MLT) arvio.
// 1) Tuntikäyrät: Oulu, Rovaniemi, Kilpisjärvi, Tromssa, Longyearbyen, Kp 1/3/5, yö 15.–16.12.2026, pilvetön taivas.
// 2) kpcal-loki: korrelaatio OVATIONiin (Kp nyt ja etukäteen 1/3/6/12/24 h) paikoittain.
// Käyttö: node scripts/ovaali/vertailu.mjs <kpcal-hakemisto> <aacgm.json> <tulos.json>
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {aacgmTable, mlt, newScore, pearson, oval} from './ovaali.mjs';
import {CAL_PLACES, pairsFrom, aheadPairs} from '../vertailu/kpcal.mjs';
const C = createRequire(import.meta.url)('../../aurora-core.js');
const [dir, aacgmFile, outFile] = process.argv.slice(2);
const geo = aacgmTable(aacgmFile);

const OLD = (kp, lat, lon) => C.kpVisibility(kp, C.magLat(lat, lon)).p;
const NEW = (kp, lat, lon, t) => { const g = geo(lat, lon); return newScore(kp, g.mlat, mlt(g.mlon, t)).p; };

// ── 1) tuntikäyrät ──
const CURVE_PLACES = [
  {id: 'oulu', name: 'Oulu', lat: 65.03, lon: 25.41}, {id: 'rovaniemi', name: 'Rovaniemi', lat: 66.578, lon: 26.015},
  {id: 'kilpisjarvi', name: 'Kilpisjärvi', lat: 69.05, lon: 20.79}, {id: 'tromssa', name: 'Tromssa', lat: 69.65, lon: 18.96},
  {id: 'longyearbyen', name: 'Longyearbyen', lat: 78.22, lon: 15.65}];
const H = 3600e3, t0 = Date.UTC(2026, 11, 15, 12);   // 15.12. klo 12 UTC -> 30 h
const curves = CURVE_PLACES.map(p => {
  const g = geo(p.lat, p.lon);
  const hours = [];
  for(let k = 0; k <= 30; k++){
    const t = new Date(t0 + k * H), dark = C.darknessFactor(C.sunAltitude(t, p.lat, p.lon)), m = mlt(g.mlon, t);
    const row = {t: t.toISOString(), dark, mlt: m};
    for(const kp of [1, 3, 5]){
      const o = oval(kp, m);
      row['old' + kp] = OLD(kp, p.lat, p.lon) * dark;
      row['new' + kp] = NEW(kp, p.lat, p.lon, t) * dark;
      row['eq' + kp] = o.eq; row['pol' + kp] = o.pol;
    }
    hours.push(row);
  }
  return {...p, mlatDipole: C.magLat(p.lat, p.lon), mlatAacgm: g.mlat, mlon: g.mlon, hours};
});

// ── 2) kpcal-loki ──
const rows = fs.readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort()
  .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
const PL = Object.fromEntries(CAL_PLACES.map(p => [p.id, p]));
// Vertailutaso: uusi malli kiinteällä Kp 2 (vain MLT eli yön aika vaihtelee) -> kuinka paljon r:stä tulee Kp:stä.
const score = (x, kp) => { const p = PL[x.id], t = new Date(x.t);
  return {o: OLD(kp, p.lat, p.lon), n: NEW(kp, p.lat, p.lon, t), m: NEW(2, p.lat, p.lon, t)}; };
const stats = (list, kpOf) => {
  const ov = [], o = [], n = [], mm = [];
  for(const x of list){ const s = score(x, kpOf(x)); ov.push(x.ov); o.push(s.o); n.push(s.n); mm.push(s.m); }
  const m = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  return {n: list.length, rOld: pearson(o, ov), rNew: pearson(n, ov), rMlt: pearson(mm, ov), ov: m(ov), old: m(o), nw: m(n)};
};
const now = pairsFrom(rows), ahead = aheadPairs(rows);
const corr = {};
for(const id of [...CAL_PLACES.map(p => p.id), 'kaikki']){
  const f = x => id === 'kaikki' || x.id === id;
  corr[id] = {now: stats(now.filter(f), x => x.kp)};
  for(const L of [1, 3, 6, 12, 24]) corr[id]['ahead' + L] = stats(ahead.filter(x => f(x) && x.lead === L), x => x.kpFc);
}
const span = [rows[0] && rows[0].t, rows.at(-1) && rows.at(-1).t];
fs.writeFileSync(outFile, JSON.stringify({span, rows: rows.length, curves, corr}, null, 1));
const f2 = v => Number.isFinite(v) ? v.toFixed(2) : '–', f0 = v => Number.isFinite(v) ? v.toFixed(0) : '–';
console.log(`Loki ${span[0]} – ${span[1]}, ${rows.length} ajoa\n`);
console.log('| Paikka | Pareja (Kp nyt) | r vanha | r uusi | r vanha 6 h | r uusi 6 h | r vanha 24 h | r uusi 24 h | r pelkkä MLT (Kp 2) | OVATION ka | vanha ka | uusi ka |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for(const [id, c] of Object.entries(corr))
  console.log(`| ${id} | ${c.now.n} | ${f2(c.now.rOld)} | ${f2(c.now.rNew)} | ${f2(c.ahead6.rOld)} | ${f2(c.ahead6.rNew)} | ${f2(c.ahead24.rOld)} | ${f2(c.ahead24.rNew)} | ${f2(c.now.rMlt)} | ${f0(c.now.ov)} | ${f0(c.now.old)} | ${f0(c.now.nw)} |`);
console.log('\nPaikat (dipoli / AACGM 110 km):');
for(const c of curves) console.log(`  ${c.name}: ${c.mlatDipole.toFixed(2)} / ${c.mlatAacgm.toFixed(2)}`);
