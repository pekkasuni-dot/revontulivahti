#!/usr/bin/env node
// Toimeksianto 6 (versio 1.1, 3.12.2026): ovaalimallin SELVITYS, ei sovelluksessa. Raportti docs/raportit/OVAALIMALLI-1.md.
// Mallit: vanha (kpVisibility, dipoli), Starkov 1994 (eq + pol), Gussenhoven 1983 (eq, Kp suoraan; pol Starkov),
// kaikki uudet AACGM-leveydellä ja MLT:llä. Tuottaa:
//   1) tuntikäyrät Kp 1/3/5 klo 18–06 paikallista aikaa (6 paikkaa) -> tulos.curves
//   2) korrelaatio ja tasosuhde OVATIONiin kpcal-lokista (Kp nyt, 6 h, 24 h)
//   3) luokkajakaumat pimeistä tunneista ja öistä (väliaikaiset rajat päätös 122 vs. ehdotetut)
//   4) paras aika -esimerkit
// Käyttö: node scripts/ovaali/ovaali1.mjs <kpcal-hakemisto> <aacgm.json> <tulos.json> [--md tulos.md]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {aacgmTable, mlt, ovalScore, classOf, CLASS_NAMES, SCORE_CFG, pearson} from './ovaali.mjs';
import {CAL_PLACES, pairsFrom, aheadPairs} from '../vertailu/kpcal.mjs';
const C = createRequire(import.meta.url)('../../aurora-core.js');
const args = process.argv.slice(2);
const [dir, aacgmFile, outFile] = args;
const mdFile = args.includes('--md') ? args[args.indexOf('--md') + 1] : null;
const geo = aacgmTable(aacgmFile);
const out = [];
const log = s => { out.push(s); console.log(s); };

// Luokkarajat 0–100-asteikolla: [Heikko, Kohtalainen, Hyvä] alarajat.
export const LIM_TEMP = [5, 15, 40];            // päätös 122, väliaikaiset (vanhalle asteikolle)
// Ehdotus uudelle asteikolle (ovaali.mjs SCORE_CFG, 10 %/aste): δ = paikan syvyys ovaalissa (astetta CGM).
//   Hyvä        δ ≥ +2°   ovaalin eteläreuna vähintään 2° paikan eteläpuolella (ovaali levinnyt yli)  -> p ≥ 80
//   Kohtalainen δ ≥ −1,5° reuna enintään 1,5° pohjoisessa (alareuna ≥ 32° korkeudella, 110 km)        -> p ≥ 45
//   Heikko      δ ≥ −4,5° reuna näkyy pohjoistaivaalla vähintään 10° korkeudella                       -> p ≥ 15
//   Erittäin heikko: ennusteen Kp:llä ovaali jää horisontin alle; mahdollinen, jos aktiivisuus ylittää ennusteen.
export const LIM_NEW = [15, 45, 80];

export const MLT_SHIFT = 1.5;   // ehdotettu vaihesiirto (h), sovitettu lokin OVATIONiin, ks. raportti
const SHIFTED = {...SCORE_CFG, mltShift: MLT_SHIFT, kpExt: 5};   // ehdotus: siirto + suuren Kp:n jatko
const MODELS = {
  old: {name: 'vanha', f: (kp, p, t) => C.kpVisibility(kp, C.magLat(p.lat, p.lon)).p},
  starkov: {name: 'Starkov', f: (kp, p, t) => { const g = geo(p.lat, p.lon); return ovalScore('starkov', kp, g.mlat, mlt(g.mlon, t)).p; }},
  starkovS: {name: 'Ehdotus', f: (kp, p, t) => { const g = geo(p.lat, p.lon); return ovalScore('starkov', kp, g.mlat, mlt(g.mlon, t), SHIFTED).p; }},
  guss: {name: 'Gussenhoven', f: (kp, p, t) => { const g = geo(p.lat, p.lon); return ovalScore('guss', kp, g.mlat, mlt(g.mlon, t)).p; }},
};
const MK = Object.keys(MODELS);

// ── 1) tuntikäyrät ──
const CURVE_PLACES = [
  {id: 'oulu', name: 'Oulu', lat: 65.03, lon: 25.41, tz: 2}, {id: 'rovaniemi', name: 'Rovaniemi', lat: 66.578, lon: 26.015, tz: 2},
  {id: 'kilpisjarvi', name: 'Kilpisjärvi', lat: 69.05, lon: 20.79, tz: 2}, {id: 'tromssa', name: 'Tromssa', lat: 69.65, lon: 18.96, tz: 1},
  {id: 'longyearbyen', name: 'Longyearbyen', lat: 78.22, lon: 15.65, tz: 1}, {id: 'reykjavik', name: 'Reykjavik', lat: 64.15, lon: -21.94, tz: 0}];
const H = 3600e3;
const curves = CURVE_PLACES.map(p => {
  const g = geo(p.lat, p.lon), hours = [];
  for(let lh = 18; lh <= 30; lh++){                 // 15.12. klo 18 – 16.12. klo 06 paikallista aikaa
    const t = new Date(Date.UTC(2026, 11, 15, lh - p.tz)), m = mlt(g.mlon, t);
    const row = {local: lh % 24, t: t.toISOString(), mlt: m, dark: C.darknessFactor(C.sunAltitude(t, p.lat, p.lon))};
    for(const kp of [1, 3, 5]) for(const k of MK) row[k + kp] = MODELS[k].f(kp, p, t);
    hours.push(row);
  }
  return {...p, mlatDipole: C.magLat(p.lat, p.lon), mlatAacgm: g.mlat, hours};
});

// ── kpcal-loki ──
const rows = fs.readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort()
  .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
const PL = Object.fromEntries(CAL_PLACES.map(p => [p.id, p]));
const NAME = {helsinki: 'Helsinki', tampere: 'Tampere', jyvaskyla: 'Jyväskylä', oulu: 'Oulu', rovaniemi: 'Rovaniemi', levi: 'Levi',
  sodankyla: 'Sodankylä', kilpisjarvi: 'Kilpisjärvi', utsjoki: 'Utsjoki', lyngen: 'Lyngen', tromssa: 'Tromssa'};
const span = [rows[0].t, rows.at(-1).t];
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;
const f2 = v => Number.isFinite(v) ? v.toFixed(2).replace('.', ',').replace('-', '−') : '–';
const f1 = v => Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '–';
const f0 = v => Number.isFinite(v) ? v.toFixed(0) : '–';

// ── 2) korrelaatio + tasosuhde ──
const now = pairsFrom(rows), ahead = aheadPairs(rows, [6, 24]);
const sets = {now: [now, x => x.kp], a6: [ahead.filter(x => x.lead === 6), x => x.kpFc], a24: [ahead.filter(x => x.lead === 24), x => x.kpFc]};
const corr = {};
const ids = [...CAL_PLACES.map(p => p.id), 'kaikki'];
for(const id of ids){
  corr[id] = {};
  for(const [sk, [list, kpOf]] of Object.entries(sets)){
    const L = list.filter(x => id === 'kaikki' || x.id === id), ov = L.map(x => x.ov), r = {n: L.length, ov: mean(ov)};
    for(const k of MK){ const v = L.map(x => MODELS[k].f(kpOf(x), PL[x.id], new Date(x.t))); r[k] = {r: pearson(v, ov), m: mean(v)}; }
    corr[id][sk] = r;
  }
}
log(`Loki ${span[0].slice(0, 16)} – ${span[1].slice(0, 16)} UTC, ${rows.length} ajoa. Pimeät tunnit (pimeys ≥ 0,99).\n`);
for(const [sk, title] of [['now', 'Kp nyt (toteutunut)'], ['a6', 'Kp-ennuste 6 h etukäteen'], ['a24', 'Kp-ennuste 24 h etukäteen']]){
  log(`### Korrelaatio ja taso OVATIONiin: ${title}\n`);
  log('| Paikka | n | ' + MK.map(k => 'r ' + MODELS[k].name).join(' | ') + ' | OVATION ka | ' + MK.map(k => MODELS[k].name + ' ka (suhde)').join(' | ') + ' |');
  log('|---|---|' + MK.map(() => '---|---').join('|') + '|---|');
  for(const id of ids){ const c = corr[id][sk];
    log(`| ${NAME[id] || 'Kaikki'} | ${c.n} | ` + MK.map(k => f2(c[k].r)).join(' | ') + ` | ${f1(c.ov)} | ` +
      MK.map(k => `${f0(c[k].m)} (${f1(c[k].m / c.ov)})`).join(' | ') + ' |'); }
  log('');
}

// Kp-jakauma lokissa
const kpCls = [0, 0, 0, 0, 0];
for(const r of rows) if(r.kpNow){ const k = r.kpNow.kp; kpCls[k < 1 ? 0 : k < 2 ? 1 : k < 3 ? 2 : k < 4 ? 3 : 4]++; }
const nk = kpCls.reduce((a, b) => a + b, 0);
log(`Kp nyt -jakauma (ajot): ` + ['< 1', '1–2', '2–3', '3–4', '≥ 4'].map((s, i) => `${s} ${f0(100 * kpCls[i] / nk)} %`).join(', ') + '\n');

// ── 3) luokkajakaumat ──
// Tunti = pimeä lokirivi paikassa; Kp: (a) 6 h etukäteen annettu ennuste (mitä käyttäjä näkee), (b) toteutunut Kp nyt.
// Yö = paikan illan päivä (UTC + lon/15 h − 12 h); yön luokka = yön pimeiden tuntien paras luokka; mukana yöt, joissa ≥ 6 pimeää tuntia.
const nightKey = (t, p) => new Date(Date.parse(t) + (p.lon / 15 - 12) * H).toISOString().slice(0, 10);
const distTable = (list, kpOf, k, lim) => {
  const res = {};
  for(const id of CAL_PLACES.map(p => p.id)){
    const L = list.filter(x => x.id === id), hc = [0, 0, 0, 0], nights = new Map();
    for(const x of L){ const c = classOf(MODELS[k].f(kpOf(x), PL[id], new Date(x.t)), lim); hc[c]++;
      const nk = nightKey(x.t, PL[id]), n = nights.get(nk) || {n: 0, best: 0}; n.n++; n.best = Math.max(n.best, c); nights.set(nk, n); }
    const nc = [0, 0, 0, 0]; let nn = 0;
    for(const n of nights.values()) if(n.n >= 6){ nc[n.best]++; nn++; }
    res[id] = {h: hc, hn: L.length, nt: nc, nn};
  }
  return res;
};
const pct = (a, n) => a.map(v => n ? Math.round(100 * v / n) : 0).join(' / ');
const dist = {};
const variants = [
  ['old-temp', 'old', LIM_TEMP, 'Vanha malli, väliaikaiset rajat (päätös 122: 5 / 15 / 40 %)'],
  ['starkov-new', 'starkov', LIM_NEW, `Starkov, ehdotetut rajat (${LIM_NEW.join(' / ')})`],
  ['starkovS-new', 'starkovS', LIM_NEW, `Ehdotus (Starkov + MLT-siirto ${MLT_SHIFT} h + Kp > 5 -jatko), ehdotetut rajat (${LIM_NEW.join(' / ')})`],
  ['guss-new', 'guss', LIM_NEW, `Gussenhoven, ehdotetut rajat (${LIM_NEW.join(' / ')})`],
  ['starkov-temp', 'starkov', LIM_TEMP, 'Starkov, väliaikaiset rajat (5 / 15 / 40) vertailuksi'],
];
for(const [kpName, list, kpOf] of [['ennuste 6 h', sets.a6[0], sets.a6[1]], ['Kp nyt', sets.now[0], sets.now[1]]]){
  log(`### Luokkajakaumat, ${kpName} (osuus %: Erittäin heikko / Heikko / Kohtalainen / Hyvä), pilvetön ja pimeä\n`);
  for(const [vk, k, lim, title] of variants){
    const d = distTable(list, kpOf, k, lim); dist[kpName + ':' + vk] = d;
    log(`**${title}**\n\n| Paikka | Tunteja | Tunnit | Öitä | Yöt (paras tunti) |\n|---|---|---|---|---|`);
    for(const [id, v] of Object.entries(d)) log(`| ${NAME[id]} | ${v.hn} | ${pct(v.h, v.hn)} | ${v.nn} | ${pct(v.nt, v.nn)} |`);
    log('');
  }
}

// Luokka Kp:n funktiona magneettisella keskiyöllä (tai sitä lähimpänä pimeänä tuntina) 15.–16.12.2026: erottelukyky lokin ulkopuolella
const KPMODEL = 'starkovS';
log(`### Luokka yön parhaana tuntina Kp:n funktiona (pilvetön, 15.–16.12.2026, ehdotetut rajat, ${MODELS[KPMODEL].name})\n`);
const KPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
log('| Paikka | ' + KPS.map(k => 'Kp ' + k).join(' | ') + ' |\n|---|' + KPS.map(() => '---').join('|') + '|');
const kpTable = {};
for(const p of [...CAL_PLACES.filter(p => ['helsinki', 'oulu', 'rovaniemi', 'sodankyla', 'kilpisjarvi', 'tromssa'].includes(p.id)),
  {id: 'longyearbyen', lat: 78.22, lon: 15.65}, {id: 'reykjavik', lat: 64.15, lon: -21.94}]){
  const cells = [];
  for(const kp of KPS){
    let best = 0, bp = 0, bt = null;
    for(let k = 0; k < 24; k++){
      const t = new Date(Date.UTC(2026, 11, 15, 12) + k * H), dark = C.darknessFactor(C.sunAltitude(t, p.lat, p.lon));
      const v = MODELS[KPMODEL].f(kp, p, t) * dark; if(v > bp){ bp = v; bt = t; }
    }
    best = classOf(bp, LIM_NEW); cells.push(CLASS_NAMES[best] + ` (${f0(bp)})`);
  }
  kpTable[p.id] = cells;
  log(`| ${NAME[p.id] || p.id[0].toUpperCase() + p.id.slice(1)} | ${cells.join(' | ')} |`);
}
log('');

// ── 4) paras aika -esimerkit: lokin yöt, 6 h etukäteen annettu Kp-ennuste, pilvetön ──
// Tunnin arvo kuten computeNight: Kp-jakso tunnin alussa, pimeys, (pilvikerroin 1). nightBest = huippu ± 1 h.
const examples = [];
const rowByHour = new Map(rows.map(r => [Math.floor(Date.parse(r.t) / H) * H, r]));
function exampleNight(id, eveningUTC, issueLeadH = 6){
  const p = PL[id], r0 = rowByHour.get(eveningUTC - issueLeadH * H);   // ennuste annettu ennen illan alkua
  if(!r0 || !r0.kpFc) return null;
  const hrs = [];
  for(let k = 0; k <= 14; k++){
    const t = new Date(eveningUTC + k * H), dark = C.darknessFactor(C.sunAltitude(t, p.lat, p.lon));
    if(dark <= 0) continue;
    const blk = r0.kpFc.find(([s]) => t.getTime() >= Date.parse(s) && t.getTime() < Date.parse(s) + 3 * H);
    if(!blk) continue;
    const g = geo(p.lat, p.lon), real = rowByHour.get(t.getTime());
    hrs.push({t, kp: blk[1], mlt: mlt(g.mlon, t), dark, ov: real && real.places[id] ? real.places[id].ov : null,
      old: Math.round(MODELS.old.f(blk[1], p, t) * dark), starkov: Math.round(MODELS.starkov.f(blk[1], p, t) * dark),
      starkovS: Math.round(MODELS.starkovS.f(blk[1], p, t) * dark)});
  }
  const best = k => C.nightBest(hrs.map(h => ({t: h.t, chance: h[k]})));
  return {id, hrs, bestOld: best('old'), bestNew: best('starkov'), bestNewS: best('starkovS'), bestOv: best('ov')};
}
const hhmm = (t, tz) => String((t.getUTCHours() + tz) % 24).padStart(2, '0');
for(const [id, day] of [['rovaniemi', '2026-11-20'], ['kilpisjarvi', '2026-11-20'], ['rovaniemi', '2026-11-25'], ['oulu', '2026-11-28']]){
  const e = exampleNight(id, Date.parse(day + 'T13:00:00Z'));
  if(!e) { log(`(esimerkkiyö ${id} ${day}: ei ennustetta lokissa)\n`); continue; }
  examples.push({...e, day});
  const runs = b => b ? b.runs.map(r => hhmm(r.from, 2) + '–' + hhmm(r.to, 2)).join(', ') : '–';
  log(`**${NAME[id]} ${day}** (Kp-ennuste annettu klo ${hhmm(new Date(Date.parse(day + 'T07:00:00Z')), 2)}): paras aika vanha ${runs(e.bestOld)}, Starkov ${runs(e.bestNew)}, ehdotus ${runs(e.bestNewS)}, toteutunut OVATION ${runs(e.bestOv)}\n`);
  log('| Klo | ' + e.hrs.map(h => hhmm(h.t, 2)).join(' | ') + ' |\n|---|' + e.hrs.map(() => '---').join('|') + '|');
  log('| Kp-ennuste | ' + e.hrs.map(h => f1(h.kp)).join(' | ') + ' |');
  log('| MLT | ' + e.hrs.map(h => f1(h.mlt)).join(' | ') + ' |');
  log('| Vanha | ' + e.hrs.map(h => h.old).join(' | ') + ' |');
  log('| Starkov | ' + e.hrs.map(h => h.starkov).join(' | ') + ' |');
  log(`| Ehdotus | ` + e.hrs.map(h => h.starkovS).join(' | ') + ' |');
  log('| OVATION (toteutui) | ' + e.hrs.map(h => h.ov == null ? '–' : h.ov).join(' | ') + ' |\n');
}

// ── 5) lisäykset Pekan pyynnöstä 3.12.2026 ──
// (a) Luokka Kp 1–9 klo 23 paikallista aikaa (15.12.2026, Ehdotus, pimeys huomioitu = sovelluksen tunnin arvo ilman pilviä).
const P23 = [{id: 'helsinki', tz: 2}, {id: 'oulu', tz: 2}, {id: 'rovaniemi', tz: 2}, {id: 'kilpisjarvi', tz: 2}, {id: 'tromssa', tz: 1}]
  .map(q => ({...PL[q.id], name: NAME[q.id], tz: q.tz})).concat([{id: 'longyearbyen', name: 'Longyearbyen', lat: 78.22, lon: 15.65, tz: 1}]);
const K19 = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const at23 = {};
log(`### Luokka klo 23 paikallista aikaa Kp:n funktiona (15.12.2026, ${MODELS.starkovS.name}, ehdotetut rajat, pilvetön)\n`);
log('| Paikka | MLT | Pimeys | ' + K19.map(k => 'Kp ' + k).join(' | ') + ' |\n|---|---|---|' + K19.map(() => '---').join('|') + '|');
for(const p of P23){
  const t = new Date(Date.UTC(2026, 11, 15, 23 - p.tz)), g = geo(p.lat, p.lon), dark = C.darknessFactor(C.sunAltitude(t, p.lat, p.lon));
  const cells = K19.map(kp => { const v = MODELS.starkovS.f(kp, p, t) * dark; return {c: classOf(v, LIM_NEW), v}; });
  at23[p.id] = {mlt: mlt(g.mlon, t), dark, cells};
  log(`| ${p.name} | ${f1(mlt(g.mlon, t))} | ${f2(dark)} | ` + cells.map(x => `${CLASS_NAMES[x.c]} (${f0(x.v)})`).join(' | ') + ' |');
}
log('');

// (b) Kp-harhan herkkyys: 6 h ennuste sellaisenaan vs. ennuste − 1 (rajattu ≥ 0). Ei korjausta, vain luvut.
const bias = {};
log('### Kp-harhan herkkyys: luokkajakauma 6 h ennusteella sellaisenaan ja ennuste − 1 (osuus %: Erittäin heikko / Heikko / Kohtalainen / Hyvä)\n');
for(const [vk, k, lim, title] of [['starkovS-new', 'starkovS', LIM_NEW, `Ehdotus, ehdotetut rajat (${LIM_NEW.join(' / ')})`],
                                   ['old-temp', 'old', LIM_TEMP, 'Vanha malli, väliaikaiset rajat (5 / 15 / 40)']]){
  const d0 = distTable(sets.a6[0], sets.a6[1], k, lim), d1 = distTable(sets.a6[0], x => Math.max(0, x.kpFc - 1), k, lim);
  const dn = distTable(sets.now[0], sets.now[1], k, lim);
  bias[vk] = {fc: d0, fcMinus1: d1, now: dn};
  log(`**${title}**\n\n| Paikka | Tunnit: ennuste | Tunnit: ennuste − 1 | Yöt: ennuste | Yöt: ennuste − 1 | Yöt: toteutunut Kp |\n|---|---|---|---|---|---|`);
  for(const id of Object.keys(d0)) log(`| ${NAME[id]} | ${pct(d0[id].h, d0[id].hn)} | ${pct(d1[id].h, d1[id].hn)} | ${pct(d0[id].nt, d0[id].nn)} | ${pct(d1[id].nt, d1[id].nn)} | ${pct(dn[id].nt, dn[id].nn)} |`);
  log('');
}
const biasMean = mean(sets.a6[0].map(x => x.kpFc - (x.kpNow ?? NaN)).filter(Number.isFinite));
if(Number.isFinite(biasMean)) log(`Ennusteen keskimääräinen harha näissä pareissa (ennuste − toteutunut): ${f2(biasMean)} Kp-yksikköä\n`);

// (c) Longyearbyen kaamoksessa: arvo tunneittain 15.12.2026 (paikallista aikaa UTC+1), Kp 1 / 3 / 5 / 7, pimeys mukana.
const LYB = {id: 'longyearbyen', lat: 78.22, lon: 15.65}, lyb = [];
log('### Longyearbyen 15.12.2026 tunneittain (paikallista aikaa UTC+1, Ehdotus × pimeys, pilvetön)\n');
log('| Klo | MLT | Aurinko | Pimeys | Kp 1 | Kp 3 | Kp 5 | Kp 7 | δ Kp 3 |\n|---|---|---|---|---|---|---|---|---|');
for(let lh = 0; lh < 24; lh++){
  const t = new Date(Date.UTC(2026, 11, 15, lh - 1)), g = geo(LYB.lat, LYB.lon), alt = C.sunAltitude(t, LYB.lat, LYB.lon), dark = C.darknessFactor(alt);
  const m = mlt(g.mlon, t), v = [1, 3, 5, 7].map(kp => MODELS.starkovS.f(kp, LYB, t) * dark);
  const d3 = ovalScore('starkov', 3, g.mlat, m, SHIFTED).delta;
  lyb.push({local: lh, mlt: m, alt, dark, v, d3});
  log(`| ${String(lh).padStart(2, '0')} | ${f1(m)} | ${f1(alt)}° | ${f2(dark)} | ` + v.map(x => `${f0(x)} ${CLASS_NAMES[classOf(x, LIM_NEW)].split(' ').map(w => w[0]).join('')}`).join(' | ') + ` | ${f1(d3)} |`);
}
// Sovelluksen yöikkunat: Tänä yönä (darkPeriod -> all:true -> nykyhetki + 16 h) ja 7 vrk (kaamos klo 16–08 aurinkoaikaa).
const lybDp = C.darkPeriod(LYB.lat, LYB.lon, new Date(Date.UTC(2026, 11, 15, 11)));
const lybWk = C.weekWindows(LYB.lat, LYB.lon, new Date(Date.UTC(2026, 11, 15, 17)), {nights: 3, maxHours: 16, polarFrom: 16, polarTo: 8});
log(`\ndarkPeriod keskipäivällä: ${JSON.stringify(lybDp)}; 7 vrk -ikkunat: ` + lybWk.map(w => `${w.start.toISOString().slice(5, 16)}–${w.end.toISOString().slice(5, 16)} UTC`).join(', ') + '\n');

fs.writeFileSync(outFile, JSON.stringify({span, rows: rows.length, scoreCfg: SCORE_CFG, limTemp: LIM_TEMP, limNew: LIM_NEW,
  curves, corr, dist, kpTable, examples, at23, bias, lyb}, null, 1));
if(mdFile) fs.writeFileSync(mdFile, out.join('\n') + '\n');
