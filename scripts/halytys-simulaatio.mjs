// Hälytyssimulaatio 1 (2.12.2026, päätökset 116–118): uudet säännöt haaran halytys-fcm-tila lokia vasten.
// Käyttö: git fetch origin halytys-fcm-tila && git archive FETCH_HEAD | tar -x -C <hak> ; node scripts/halytys-simulaatio.mjs "$PWD" <hak>/logs
// A = koko alue: lokin lähetykset ehdokkaina uusien sääntöjen läpi. B = seurantaruudut: tilakone ajo ajolta lokin diag.watch-arvoista.
// Rajoitukset ja tulokset: docs/raportit/HALYTYSSIMULAATIO-1.md. Vain lukee; ei osa hälytysajoa.
import fs from 'node:fs'; import path from 'node:path'; import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const REPO = process.argv[2], LOGS = process.argv[3];
const C = require(REPO + '/aurora-core.js'); const F = require(REPO + '/alerts/fcm-alerts.js');
const rows = fs.readdirSync(LOGS).sort().flatMap(f => fs.readFileSync(path.join(LOGS, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
const LV = ['h', 'n', 'v'], ix = l => LV.indexOf(l);
const OV = {h: 8, n: 15, v: 26};
const ovLevel = p => { let o = null; for(const l of LV) if(p != null && p >= OV[l]) o = l; return o; };
const latOf = key => +key.split('_')[0] * 0.5 - 90;
const region = key => { const la = latOf(key); return la >= 66 ? 'lappi' : la < 62 ? 'etela' : 'keski'; };
const q = (a, p) => { if(!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const stat = a => ({n: a.length, med: q(a, .5), p90: q(a, .9), max: Math.max(0, ...a), nonzero: a.filter(x => x > 0).length});
console.log('Ajoja', rows.length, rows[0].run, '…', rows.at(-1).run, '| lähetystila', rows.filter(r => r.mode === 'lähetysjono').length);
const cells = F.regionCells(C); const nights = [...new Set(rows.flatMap(r => r.alerts.map(a => a.night)))].sort();
console.log('Ruutuja', cells.length, '| öitä', nights.length, nights[0], '…', nights.at(-1));
const all = rows.flatMap(r => r.alerts.map(a => ({...a, t: Date.parse(r.run)})));
const cnt = (ev, f) => ev.filter(f).length;
console.log('Lokin hälytykset', all.length, '| Nyt', cnt(all, a => a.trig === 'now'), '| Bz', cnt(all, a => a.trig === 'bz'),
  '| Bz luokittain', LV.map(l => l + ' ' + cnt(all, a => a.trig === 'bz' && a.lv === l)).join(', '),
  '| Nyt luokittain', LV.map(l => l + ' ' + cnt(all, a => a.trig === 'now' && a.lv === l)).join(', '));
console.log('Bz-ehto voimassa ajoista', (100 * rows.filter(r => r.diag.bz).length / rows.length).toFixed(0) + ' %',
  '| Bz ov-jakauma: <8', cnt(all, a => a.trig === 'bz' && a.ov < 8), '8-14', cnt(all, a => a.trig === 'bz' && a.ov >= 8 && a.ov < 15), '15-25', cnt(all, a => a.trig === 'bz' && a.ov >= 15 && a.ov < 26), '>=26', cnt(all, a => a.trig === 'bz' && a.ov >= 26));
console.log('Nyt avail<2:', cnt(all, a => a.trig === 'now' && a.avail < 2));

// ---- A: koko alue, lokin hälytykset ehdokkaina uusien sääntöjen läpi ----
function replayA(opt){
  const byCell = new Map(); for(const a of all){ if(!byCell.has(a.cell)) byCell.set(a.cell, []); byCell.get(a.cell).push(a); }
  const out = [], blocked = {ov: 0, ovDown: 0, models: 0, gap: 0, same: 0, cap: {h: 0, n: 0, v: 0}};
  for(const [cell, ev] of byCell){
    ev.sort((a, b) => a.t - b.t);
    let la = -Infinity, lt = {now: {}, bz: {}}, nc = 0, night = null;
    for(const a of ev){
      if(a.night !== night){ night = a.night; nc = 0; }
      let lv = a.lv;
      if(a.trig === 'bz' && opt.ov){ const o = ovLevel(a.ov); if(!o){ blocked.ov++; continue; } if(ix(o) < ix(lv)){ lv = o; blocked.ovDown++; } }
      if(a.trig === 'now' && opt.models && a.avail < 2){ blocked.models++; continue; }
      if(opt.gaps){
        if(opt.cap[lv] != null && nc >= opt.cap[lv]){ blocked.cap[lv]++; continue; }   // luokka ilman arvoa (Varma): ei kattoa
        if(a.t - la < 60 * 60e3 - 90e3){ blocked.gap++; continue; }   // 90 s: ajojen aloitusaika heiluu
        if(LV.some(l => ix(l) >= ix(lv) && lt[a.trig][l] != null && a.t - lt[a.trig][l] < 2 * 3600e3 - 90e3)){ blocked.same++; continue; }
      }
      la = a.t; lt[a.trig][lv] = a.t; if(!opt.cap || opt.cap[lv] != null) nc++;
      out.push({...a, lv});
    }
  }
  return {out, blocked};
}
// Käyttäjän saamat ilmoitukset ruutu × yö: luokan L tilaaja saa luokat >= L. trig: 'bz' | 'all'.
function perNight(ev, trig, L, reg){
  const m = new Map();
  for(const c of cells) if(!reg || region(c.key) === reg) for(const n of nights) m.set(c.key + '|' + n, 0);
  for(const a of ev){ if(trig !== 'all' && a.trig !== trig) continue; if(ix(a.lv) < ix(L)) continue; const k = a.cell + '|' + a.night; if(m.has(k)) m.set(k, m.get(k) + 1); }
  return stat([...m.values()]);
}
const fmt = s => `mediaani ${s.med}, 90 % ${s.p90}, suurin ${s.max}, öitä joissa ≥1: ${s.nonzero}/${s.n} (${(100 * s.nonzero / s.n).toFixed(0)} %)`;
const NAMES = {h: 'Herkkä', n: 'Normaali', v: 'Varma'};
function table(title, ev){
  console.log('\n== ' + title + ' | lähetyksiä', ev.length, '| Bz', cnt(ev, a => a.trig === 'bz'), LV.map(l => l + ' ' + cnt(ev, a => a.trig === 'bz' && a.lv === l)).join('/'), '| Nyt', cnt(ev, a => a.trig === 'now'));
  for(const reg of [null, 'lappi', 'etela']){
    console.log(' Alue:', reg || 'koko alue');
    for(const L of LV) console.log('  Bz, ' + NAMES[L] + '-tilaaja:', fmt(perNight(ev, 'bz', L, reg)));
    for(const L of LV) console.log('  Kaikki, ' + NAMES[L] + '-tilaaja:', fmt(perNight(ev, 'all', L, reg)));
  }
  // vain ruutuyöt, joissa >=1 Bz-ilmoitus (Herkkä)
  for(const reg of [null, 'lappi', 'etela']){
    const m = new Map(); for(const a of ev){ if(a.trig !== 'bz') continue; if(reg && region(a.cell) !== reg) continue; const k = a.cell + '|' + a.night; m.set(k, (m.get(k) || 0) + 1); }
    const s = stat([...m.values()]); console.log('  Bz Herkkä, vain ruutuyöt joissa ≥1 (' + (reg || 'koko') + '): n', s.n, 'mediaani', s.med, '90 %', s.p90, 'suurin', s.max);
  }
}
table('ENNEN (loki sellaisenaan)', all);
const capFlat = {h: 4, n: 4}, capAll = {h: 4, n: 4, v: 4}, capTier = {h: 2, n: 3, v: 4};   // käytössä capFlat: Varma ei kuulu kattoon (2.12.2026)
const A1 = replayA({ov: true}); table('JÄLKEEN A1: vain OVATION-rajat 8/15/26', A1.out); console.log(' estot', JSON.stringify(A1.blocked));
const A2 = replayA({ov: true, models: true, gaps: true, cap: capFlat}); table('JÄLKEEN A2: OVATION + 2 mallia + 60 min + 2 h/tyyppi + yökatto 4 (h ja n; Varma ei kuulu kattoon)', A2.out); console.log(' estot', JSON.stringify(A2.blocked));
const A4 = replayA({ov: true, models: true, gaps: true, cap: capAll}); console.log('\nA4 katto 4 myös Varmalle (hylätty): lähetyksiä', A4.out.length, 'estot', JSON.stringify(A4.blocked));
const A3 = replayA({ov: true, models: true, gaps: true, cap: capTier}); console.log('\nA3 porrastettu katto h2/n3/v4: lähetyksiä', A3.out.length, 'estot', JSON.stringify(A3.blocked));
const A0 = replayA({models: true, gaps: true, cap: capFlat}); console.log('A0 (ilman OVATION-rajoja, vain tiheys + katto 4): lähetyksiä', A0.out.length, 'estot', JSON.stringify(A0.blocked));
// 3 ilmoitusta 90 minuutissa, max per yö (Herkkä)
function bursts(ev){ const by = new Map(); for(const a of ev){ const k = a.cell; if(!by.has(k)) by.set(k, []); by.get(k).push(a.t); }
  let n = 0; for(const ts of by.values()){ ts.sort((a, b) => a - b); for(let i = 2; i < ts.length; i++) if(ts[i] - ts[i - 2] <= 91 * 60e3) n++; } return n; }
console.log('3 ilmoitusta 90 min sisällä: ennen', bursts(all), 'jälkeen', bursts(A2.out));
// Hiljaiset yöt etelässä: Bz-hälytykset alle 62 N
console.log('Bz-hälytykset alle 62° N: ennen', cnt(all, a => a.trig === 'bz' && region(a.cell) === 'etela'), 'jälkeen A1', cnt(A1.out, a => a.trig === 'bz' && region(a.cell) === 'etela'), 'A2', cnt(A2.out, a => a.trig === 'bz' && region(a.cell) === 'etela'));

// ---- B: seurantaruudut, koko tilakone ajo ajolta ----
const WATCH = {'313_205': 'Rovaniemi', '318_200': 'Kilpisjärvi', '319_207': 'Utsjoki', '310_205': 'Oulu'};
const cellByKey = Object.fromEntries(cells.map(c => [c.key, c]));
function simB(key, mode){   // mode: 'old' | 'new' | 'newTier'
  const cell = cellByKey[key], sends = [], blk = {ov: 0, gap: 0, same: 0, cap: {h: 0, n: 0, v: 0}, models: 0, ovRuns: 0};
  const cap = mode === 'newTier' ? capTier : capFlat;
  let s = {coming: {}, lv: {}, lt: {now: {}, bz: {}}, la: -Infinity, nc: 0, night: undefined};
  for(const r of rows){
    const w = r.diag.watch && r.diag.watch[key]; const t = Date.parse(r.run), now = new Date(t);
    const night = C.alertNightKey(now, cell.tz);
    if(mode !== 'old' && night && s.night !== night){ s.coming = {h: {on: false, armed: null}, n: {on: false, armed: null}, v: {on: false, armed: null}}; s.nc = 0; }
    if(night) s.night = night;
    if(!night || !w) continue;
    const dark = w.dark, p = w.ovation, bzLv = r.diag.bzLv;
    const oldQuiet = lv => LV.some(l => ix(l) >= ix(lv) && s.lv[l] != null && t - s.lv[l] < 2 * 3600e3 - 90e3);
    const newBlock = (lv, trig) => cap[lv] != null && s.nc >= cap[lv] ? 'cap' : t - s.la < 3600e3 - 90e3 ? 'gap' : LV.some(l => ix(l) >= ix(lv) && s.lt[trig][l] != null && t - s.lt[trig][l] < 2 * 3600e3 - 90e3) ? 'same' : '';
    const mark = (lv, trig) => { s.lv[lv] = t; s.lt[trig][lv] = t; s.la = t; if(mode === 'old' || cap[lv] != null) s.nc++; for(const l of LV) if(ix(l) <= ix(lv) && s.coming[l]) s.coming[l].armed = null; sends.push({t, night, trig, lv, ov: p}); };
    let sent = false;
    if(dark && p != null && w.vis){
      const mj = F.majority(w.vis, 12); let lv = mj.ok ? C.nowLevel(mj.value) : null;
      if(mode === 'old'){ if(lv && !oldQuiet(lv)){ mark(lv, 'now'); sent = true; } }
      else { if(lv && mj.avail < 2){ blk.models++; lv = null; } const why = lv ? newBlock(lv, 'now') : ''; if(why){ if(why === 'cap') blk.cap[lv]++; else blk[why]++; } if(lv && !why){ mark(lv, 'now'); sent = true; } }
    }
    if(bzLv != null) for(const l of LV){ const c = s.coming[l] || (s.coming[l] = {}), on = !!bzLv && ix(bzLv) >= ix(l), was = c.on; c.on = on; if(on && was === false) c.armed = t; if(!on) c.armed = null; }
    const armed = LV.filter(l => s.coming[l] && s.coming[l].armed && s.coming[l].on);
    const cloudOk = w.cloudRule && w.cloudRule.ok;   // HUOM: nykyhetken pilvet, ei +30..+60 min
    if(dark && !sent && armed.length && p != null && cloudOk){
      if(mode === 'old'){ const lv = armed.at(-1); if(!oldQuiet(lv)){ if(p >= 5) mark(lv, 'bz'); else blk.ov++; } }
      else { const o = ovLevel(p); let lv = null; for(const l of armed) if(o && ix(o) >= ix(l)) lv = l;
        if(!lv) blk.ov++; else { const why = newBlock(lv, 'bz'); if(why){ if(why === 'cap') blk.cap[lv]++; else blk[why]++; } else mark(lv, 'bz'); } }
    }
  }
  return {sends, blk};
}
const nightsAll = [...new Set(rows.map(r => C.alertNightKey(new Date(r.run), 'Europe/Helsinki')).filter(Boolean))].sort();
console.log('\n== B: seurantaruudut, tilakone ajo ajolta (öitä ' + nightsAll.length + ': ' + nightsAll[0] + ' … ' + nightsAll.at(-1) + ') ==');
for(const [key, name] of Object.entries(WATCH)){
  const logged = all.filter(a => a.cell === key);
  const o = simB(key, 'old'), n = simB(key, 'new'), nt = simB(key, 'newTier');
  const bzN = ev => new Set(ev.filter(a => a.trig === 'bz').map(a => a.night));
  const per = (ev, L, trig) => nightsAll.map(nn => ev.filter(a => a.night === nn && (trig === 'all' || a.trig === trig) && ix(a.lv) >= ix(L)).length);
  const line = (lab, ev) => console.log('  ' + lab.padEnd(26), 'Nyt', cnt(ev, a => a.trig === 'now'), '| Bz', cnt(ev, a => a.trig === 'bz'), '(' + LV.map(l => l + cnt(ev, a => a.trig === 'bz' && a.lv === l)).join(' ') + ')',
    '| öitä ilman Bz-hälytystä', nightsAll.length - bzN(ev).size, '/', nightsAll.length, '| öitä ilman mitään', nightsAll.length - new Set(ev.map(a => a.night)).size,
    '| Herkkä/yö kaikki: suurin', Math.max(...per(ev, 'h', 'all')), 'Bz per yö h:', per(ev, 'h', 'bz').join(''), 'n:', per(ev, 'n', 'bz').join(''), 'v:', per(ev, 'v', 'bz').join(''));
  console.log(name, key);
  line('loki (todellinen)', logged); line('simuloitu vanha sääntö', o.sends); line('simuloitu uusi (katto 4)', n.sends); line('simuloitu uusi (h2/n3/v4)', nt.sends);
  console.log('   uuden estot', JSON.stringify(n.blk), '| porrastettu', JSON.stringify(nt.blk.cap));
}
