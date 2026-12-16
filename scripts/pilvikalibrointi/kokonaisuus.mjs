#!/usr/bin/env node
// Pilvien läpäisykertoimen kalibrointi (päätös 167 jatko): koko ketju sovelluksen omalla koodilla.
// Jokaiselle pimeälle kameratunnille (lapaisy.py:n tunnit.csv): mahdollisuus = ovalChance(Kp, paikka, hetki).p × läpäisy(havaittu
// pilvisyys) × pimeys, verrattuna siihen, näkyikö kamera revontulia tunnin aikana. Kp = mitattu (GFZ) -> täydellinen Kp-ennuste.
// Käyttö: node kokonaisuus.mjs <tunnit.csv> [ehdokkaat.json] > tulos.json
//   ehdokkaat.json: {"nimi": [[pilvisyys %, kerroin], ...], ...}; aina mukana "nykyinen" (AuroraCore.CLOUD_TRANSMIT).
import fs from 'node:fs';
import {createRequire} from 'node:module';
const C = createRequire(import.meta.url)('../../aurora-core.js');
const [csv, ehd] = process.argv.slice(2);
const cand = {nykyinen: C.CLOUD_TRANSMIT, ...(ehd ? JSON.parse(fs.readFileSync(ehd, 'utf8')) : {})};
const lines = fs.readFileSync(csv, 'utf8').trim().split('\n');
const head = lines[0].split(','), ix = Object.fromEntries(head.map((h, i) => [h, i]));
const interp = (T, x) => { x = Math.min(Math.max(x, T[0][0]), T.at(-1)[0]);
  for(let i = 1; i < T.length; i++) if(x <= T[i][0]){ const [x0, y0] = T[i - 1], [x1, y1] = T[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return T.at(-1)[1]; };
const geo = {};
const rows = [];
for(const l of lines.slice(1)){
  const c = l.split(','), g = k => c[ix[k]];
  const o0 = +g('o0'), o1 = +g('o1'), kp = +g('kp');
  if(!(o0 <= 8 && o1 <= 8) || !Number.isFinite(kp) || g('o0') === '' || g('kp') === '') continue;
  const moon = +g('moon'), ill = +g('moonill');
  if(!(moon < 0 || ill < 0.25)) continue;   // sama kuuton-rajaus kuin lapaisy.py:n päätuloksessa
  const a = g('asema'), lat = +g('lat'), lon = +g('lon'), t = new Date((+g('t') + 1800) * 1000);
  geo[a] ||= C.ovalGeo(lat, lon);
  const ch = C.ovalChance(kp, geo[a], t);
  rows.push({a, okta: (o0 + o1) / 2, p0: ch.p, cloud: (o0 + o1) / 2 * 12.5, dark: C.darknessFactor(+g('sun')), seen: +g('seen')});
}
const BINS = [0, 5, 10, 15, 20, 30, 40, 50, 60, 80, 101];
const out = {tunteja: rows.length, ehdokkaat: {}, selkea: null};
// Selkeät tunnit (havaittu pilvisyys <= 1 okta): pilvet eivät vaikuta, joten tämä tarkistaa kalibroidun prosentin ja luokkarajat
// sellaisenaan (mahdollisuus = ovalChance × pimeys). Luokat sekä VIS_CLASSES (15/40) että OVAL_CLASSES (15/45/80).
const run = (list, T) => {
  let brier = 0;
  const bins = BINS.slice(0, -1).map((b, i) => ({alue: `${b}-${BINS[i + 1]}`, n: 0, ennuste: 0, havaittu: 0}));
  const cls = {heikko: {n: 0, s: 0}, kohtalainen: {n: 0, s: 0}, hyva: {n: 0, s: 0}};
  for(const r of list){
    const p = r.p0 / 100 * interp(T, r.cloud) * r.dark;
    brier += (p - r.seen) ** 2;
    const b = bins[BINS.findIndex((x, i) => 100 * p >= x && 100 * p < BINS[i + 1])];
    b.n++; b.ennuste += p; b.havaittu += r.seen;
    const k = C.visClass(100 * p) === 'good' ? 'hyva' : C.visClass(100 * p) === 'mid' ? 'kohtalainen' : 'heikko';
    cls[k].n++; cls[k].s += r.seen;
  }
  for(const b of bins){ b.ennuste = b.n ? +(100 * b.ennuste / b.n).toFixed(1) : null; b.havaittu = b.n ? +(100 * b.havaittu / b.n).toFixed(1) : null; }
  for(const k of Object.values(cls)) k.osuus = k.n ? +(100 * k.s / k.n).toFixed(1) : null;
  const oc = {};
  for(const r of list){ const p = r.p0 / 100 * interp(T, r.cloud) * r.dark, k = C.ovalClass(100 * p); (oc[k] ||= {n: 0, s: 0}).n++; oc[k].s += r.seen; }
  for(const k of Object.values(oc)) k.osuus = +(100 * k.s / k.n).toFixed(1);
  return {taulukko: T, n: list.length, brier: +(brier / list.length).toFixed(4), luotettavuus: bins, luokat_VIS_CLASSES: cls, luokat_OVAL_CLASSES: oc};
};
for(const [nimi, T] of Object.entries(cand)) out.ehdokkaat[nimi] = run(rows, T);
out.selkea = run(rows.filter(r => r.okta <= 1), cand.nykyinen);
// Asemittain: SOD:n kamerakirkkaudesta puuttuu taustan vähennys (käyrä B sovitettiin vain KIL+ABK:sta) -> KIL on vertailukelpoisin.
for(const a of ['KIL', 'SOD']) out['selkea_' + a] = run(rows.filter(r => r.okta <= 1 && r.a === a), cand.nykyinen);
out.pilvinen_7_8 = run(rows.filter(r => r.okta >= 7), [[0, 1], [100, 1]]);   // jos pilvet eivät vaikuttaisi lainkaan
console.log(JSON.stringify(out, null, 1));
