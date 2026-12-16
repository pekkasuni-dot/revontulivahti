#!/usr/bin/env node
// Pilvisyyden kalibrointi, osa 1 (päätös 167 jatko, Pekka 16.12.2026): ennustettu pilvisyys -> havaittu pilvisyys.
// Lukee ennuste-loki-haaran lokit (scripts/vertailu/core.mjs pairs) ja tulostaa JSON-taulukon:
// ennusteluokka (0–10, 10–30, … %) × malli × pituus -> havaittujen okta-arvojen jakauma ja P(havaittu <= k/8).
// Käyttö: node scripts/pilvikalibrointi/ennuste-havainto.mjs <ennuste-loki-hakemisto> > tulos.json
import {readRows} from '../forecast-report.mjs';
import {pairs} from '../vertailu/core.mjs';
const dir = process.argv[2];
if(!dir){ console.error('käyttö: ennuste-havainto.mjs <hakemisto>'); process.exit(1); }
const {pairs: P} = pairs(readRows(dir));
const BINS = [0, 10, 30, 50, 70, 90, 100.01];
const binOf = v => BINS.findIndex((b, i) => v >= b && v < BINS[i + 1]);
const okta = v => Math.round(v / 12.5);   // havainto % -> 0..8
const out = {lahde: 'ennuste-loki', n: P.length, binit: BINS, ryhmat: {}};
const add = (key, p) => {
  const g = out.ryhmat[key] ||= BINS.slice(0, -1).map(() => ({n: 0, okta: Array(9).fill(0)}));
  const b = binOf(p.f); if(b < 0) return;
  g[b].n++; g[b].okta[okta(p.o)]++;
};
for(const p of P){
  if(p.f == null || p.o == null || p.src === 'app7d') continue;
  // Vain pimeät tunnit klo 18–06 paikallista (UTC+2): revontulien kannalta merkitykselliset.
  const hh = (new Date(p.target).getUTCHours() + 2) % 24;
  if(hh > 6 && hh < 18) continue;
  const lead = p.lead <= 6 ? 'lyhyt' : p.lead <= 30 ? '24h' : 'pitka';
  add('kaikki', p); add(p.src, p); add(p.src + '|' + lead, p); add('kaikki|' + lead, p);
}
// P(havaittu <= k/8) jokaiselle ryhmälle ja binille.
for(const g of Object.values(out.ryhmat)) for(const c of g){
  let s = 0; c.cdf = c.okta.map(x => (s += x, c.n ? +(s / c.n).toFixed(3) : null));
}
console.log(JSON.stringify(out, null, 1));
