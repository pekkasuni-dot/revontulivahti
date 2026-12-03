#!/usr/bin/env node
// Jälkikäteisen asemavertailun arvio (Toimeksianto 4, jatko). Lukee ennuste-lokin rivit ja
// retro-haku.py:n tulokset, laskee samat tunnusluvut kuin scripts/forecast-report.mjs
// (scripts/vertailu/core.mjs) ja tulostaa Markdown-taulukot.
//   node docs/raportit/liitteet/selvitys-1-1/retro-arvio.mjs <ennuste-loki-hakemisto> tulos-gfs.json tulos-ukmo.json tulos-ecmwf.json
import fs from 'node:fs';
import {readRows} from '../../../../scripts/forecast-report.mjs';
import {PLACES, LEADS, pairs, stats, nightId, cloudClass} from '../../../../scripts/vertailu/core.mjs';

const [dir, ...files] = process.argv.slice(2);
const rows = readRows(dir);
const runOf = new Map();   // rivi|pituus|lähde -> ajo
for(const f of files){
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  for(const r of rows) for(const L of LEADS){
    const o = d.rows[r.t + '|' + L];
    if(!o) continue;
    for(const [src, x] of Object.entries(o)){
      if(!x || !x.v) continue;
      runOf.set(r.t + '|' + L + '|' + src, x.run);
      d.places.forEach((pid, i) => { const p = r.places[pid]; if(p && p.fc) ((p.fc[src] ||= {})[L] = x.v[i]); });
    }
  }
}
// Mediaanit: nykyiset lokin mallit (IL editoitu, HARMONIE, ECMWF; ICON-EU:ta ei ole lokissa eikä arkistossa).
const CUR = ['edited', 'harmonie', 'ecmwf'];
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
for(const r of rows) for(const p of Object.values(r.places || {})){
  const fc = p.fc; if(!fc) continue;
  for(const L of LEADS){
    const cur = CUR.map(s => fc[s] && fc[s][L]).filter(v => v != null);
    const need = L === 72 ? 2 : 3;   // HARMONIE ei ulotu 72 h:iin
    if(cur.length < need) continue;
    const put = (name, extra) => { if(extra.every(v => v != null)) (fc[name] ||= {})[L] = median([...cur, ...extra]); };
    const g = fc.gfs && fc.gfs[L], u = fc.ukmo && fc.ukmo[L];
    put('med', []); put('med_gfs', [g]); put('med_ukmo', [u]); put('med_both', [g, u]);
  }
}
const {pairs: P} = pairs(rows);
const NAME = {edited: 'IL editoitu', harmonie: 'HARMONIE', ecmwf: 'ECMWF (loki)', gfs: 'GFS', ukmo: 'Met Office', e025: 'ECMWF 0,25°', e01: 'ECMWF 0,1°', e01s: 'ECMWF 0,1° sama ajo',
  med: 'Mediaani, nykyiset', med_gfs: 'Mediaani + GFS', med_ukmo: 'Mediaani + Met Office', med_both: 'Mediaani + molemmat'};
const GROUPS = [['Kaikki yöt', p => true], ['Selkeät ja puolipilviset yöt', p => p.cls === 'selkea' || p.cls === 'puoli'], ['Pilviset yöt', p => p.cls === 'pilvi']];
const f1 = v => v == null ? '–' : v.toFixed(1).replace('.', ','), f0 = v => v == null ? '–' : (v > 0 ? '+' : '') + v.toFixed(0);
const key = p => p.place + '|' + p.target + '|' + p.lead;
const cell = s => s.n ? `${f1(s.mae)} · ${f0(s.bias)} · ${s.hit.toFixed(0)} %` : '–';
const out = [];
// Yhteinen otos: vain parit, joissa kaikki annetut lähteet ovat mukana.
function common(srcs, filt = () => true){
  const by = new Map();
  for(const p of P) if(srcs.includes(p.src) && filt(p)) (by.get(key(p)) || by.set(key(p), {}).get(key(p)))[p.src] = p;
  return [...by.values()].filter(o => srcs.every(s => o[s]));
}
function table(title, srcs, note){
  out.push(`### ${title}`, '');
  if(note) out.push(note, '');
  for(const [gn, gf] of GROUPS){
    out.push(`**${gn}** (keskivirhe %-yks. · harha · luokkaosuma)`, '', '| Pituus | n | ' + srcs.map(s => NAME[s]).join(' | ') + ' |', '|---|---|' + srcs.map(() => '---').join('|') + '|');
    for(const L of [...LEADS, 0]){
      const c = common(srcs, p => gf(p) && (L === 0 || p.lead === L));
      if(!c.length){ out.push(`| ${L ? L + ' h' : 'Kaikki'} | 0 | ` + srcs.map(() => '–').join(' | ') + ' |'); continue; }
      out.push(`| ${L ? L + ' h' : '**Kaikki**'} | ${c.length} | ` + srcs.map(s => cell(stats(c.map(o => o[s])))).join(' | ') + ' |');
    }
    out.push('');
  }
}
// Klusteroitu bootstrap öittäin: MAE(a) - MAE(b), 90 %:n väli.
function boot(c, a, b, B = 4000){
  const byN = new Map();
  for(const o of c){ const n = o[a].night; (byN.get(n) || byN.set(n, []).get(n)).push(Math.abs(o[a].f - o[a].o) - Math.abs(o[b].f - o[b].o)); }
  const ns = [...byN.values()]; let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const ds = [];
  for(let i = 0; i < B; i++){ let s = 0, n = 0; for(let k = 0; k < ns.length; k++){ const x = ns[Math.floor(rnd() * ns.length)]; for(const v of x){ s += v; n++; } } ds.push(s / n); }
  ds.sort((x, y) => x - y);
  const all = c.map(o => Math.abs(o[a].f - o[a].o) - Math.abs(o[b].f - o[b].o));
  return {d: all.reduce((x, y) => x + y, 0) / all.length, lo: ds[Math.floor(B * 0.05)], hi: ds[Math.floor(B * 0.95)], nights: ns.length};
}
function medTable(title, add){
  out.push(`### ${title}`, '', '| Yöt | Pituus | n | Nykyisten mediaani | Mediaani + uusi | Uusi malli yksin | Muutos (keskivirhe) | 90 %:n väli (öittäin) | Raja 61,25 %: oikein ennen → jälkeen |', '|---|---|---|---|---|---|---|---|---|');
  for(const [gn, gf] of GROUPS) for(const L of [...LEADS, 0]){
    const srcs = ['med', 'med_' + add, add], c = common(srcs, p => gf(p) && (L === 0 || p.lead === L));
    if(!c.length) continue;
    const b = boot(c, 'med_' + add, 'med');
    const acc = s => 100 * c.filter(o => (o[s].f <= 61.25) === (o[s].o <= 61.25)).length / c.length;
    out.push(`| ${gn} | ${L ? L + ' h' : '**Kaikki**'} | ${c.length} | ${cell(stats(c.map(o => o.med)))} | ${cell(stats(c.map(o => o['med_' + add])))} | ${cell(stats(c.map(o => o[add])))} | ${b.d > 0 ? '+' : ''}${f1(b.d)} | ${f1(b.lo)} … ${f1(b.hi)} | ${acc('med').toFixed(0)} % → ${acc('med_' + add).toFixed(0)} % |`);
  }
  out.push('');
}
out.push(`Lokirivejä ${rows.length}, ${rows[0].t.slice(0, 10)} – ${rows[rows.length - 1].t.slice(0, 10)}. Ennuste–havainto-pareja: ` +
  ['edited', 'harmonie', 'ecmwf', 'gfs', 'ukmo', 'e025', 'e01'].map(s => `${NAME[s]} ${P.filter(p => p.src === s).length}`).join(', ') + '.', '');
table('Mallit yksin, yhteinen otos (ilman HARMONIEta, jotta 72 h on mukana)', ['edited', 'ecmwf', 'gfs', 'ukmo']);
table('Mallit yksin, yhteinen otos HARMONIEn kanssa (1–48 h)', ['edited', 'harmonie', 'ecmwf', 'gfs', 'ukmo']);
medTable('Mediaani: nykyiset mallit vastaan nykyiset + GFS', 'gfs');
medTable('Mediaani: nykyiset mallit vastaan nykyiset + Met Office', 'ukmo');
{ // molemmat
  out.push('### Mediaani: nykyiset + molemmat', '', '| Yöt | n | Nykyiset | + GFS | + Met Office | + molemmat |', '|---|---|---|---|---|---|');
  for(const [gn, gf] of GROUPS){ const s = ['med', 'med_gfs', 'med_ukmo', 'med_both'], c = common(s, gf); if(c.length) out.push(`| ${gn} | ${c.length} | ` + s.map(x => cell(stats(c.map(o => o[x])))).join(' | ') + ' |'); }
  out.push('');
}
table('ECMWF 0,1° vastaan 0,25°', ['e025', 'e01', 'e01s'], '"ECMWF 0,25°" ja "ECMWF 0,1°" = uusin ajo, joka oli kyseisellä tarkkuudella julkaistu lokirivin hetkellä. "Sama ajo" = 0,1° samasta ajosta kuin 0,25° (pelkkä tarkkuuden vaikutus, ei viivettä).');
{ // tuoreempi 0,25° vastaan 2 h vanhempi 0,1°
  const c = common(['e025', 'e01', 'e01s']);
  const runKey = (o, s) => runOf.get(new Date(o[s].target - o[s].lead * 3600e3).toISOString().slice(0, 13));
  const rowT = new Map(rows.map(r => [Math.floor(Date.parse(r.t) / 3600e3) * 3600e3, r.t]));
  const run = (o, s) => runOf.get(rowT.get(o[s].target - o[s].lead * 3600e3) + '|' + o[s].lead + '|' + s);
  out.push('### Kuinka usein 0,25°:n tuoreempi ajo oli parempi kuin 0,1°:n vanhempi', '', '| Yöt | Pituus | Pareja | Eri ajo (0,25° tuoreempi) | Niistä: 0,25° parempi | Yhtä hyvä (ero < 5 %-yks.) | 0,1° parempi | Keskivirhe 0,25° / 0,1° eri ajon tapauksissa |', '|---|---|---|---|---|---|---|---|');
  for(const [gn, gf] of GROUPS) for(const L of [...LEADS, 0]){
    const cc = c.filter(o => gf(o.e025) && (L === 0 || o.e025.lead === L)); if(!cc.length) continue;
    const diff = cc.filter(o => run(o, 'e025') !== run(o, 'e01'));
    let a = 0, t = 0, b = 0;
    for(const o of diff){ const d = Math.abs(o.e025.f - o.e025.o) - Math.abs(o.e01.f - o.e01.o); if(Math.abs(d) < 5) t++; else if(d < 0) a++; else b++; }
    const pc = n => diff.length ? (100 * n / diff.length).toFixed(0) + ' %' : '–';
    out.push(`| ${gn} | ${L ? L + ' h' : '**Kaikki**'} | ${cc.length} | ${diff.length} (${(100 * diff.length / cc.length).toFixed(0)} %) | ${pc(a)} | ${pc(t)} | ${pc(b)} | ${diff.length ? f1(stats(diff.map(o => o.e025)).mae) + ' / ' + f1(stats(diff.map(o => o.e01)).mae) : '–'} |`);
  }
  out.push('');
}
{ // paikoittain
  const s = ['edited', 'ecmwf', 'gfs', 'ukmo', 'e025', 'e01s'];
  out.push('### Paikoittain (keskivirhe, kaikki pituudet, yhteinen otos)', '', '| Paikka | n | ' + s.map(x => NAME[x]).join(' | ') + ' |', '|---|---|' + s.map(() => '---').join('|') + '|');
  for(const pl of PLACES){ const c = common(s, p => p.place === pl.id); if(c.length) out.push(`| ${pl.name} | ${c.length} | ` + s.map(x => f1(stats(c.map(o => o[x])).mae)).join(' | ') + ' |'); }
  out.push('');
}
console.log(out.join('\n'));
