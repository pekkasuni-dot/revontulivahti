#!/usr/bin/env node
// R-lukuloki (päätös 125, 2026-12-06): FMI:n R-luku ja RX -> <out>/rindeksi/VVVV-KK-PP.jsonl (rivi vain, kun
// lähteen arvo päivittyi), asemien koordinaatit stations.json, raakatiedostot kerran vuorokaudessa raw/.
// Ajo: rindeksi-loki.yml (ajastin 10 min, vain kun jollain asemalla on pimeää). Ei vaikutusta sovellukseen.
//   node scripts/rindeksi-log.mjs --out DIR [--dry]
import fs from 'node:fs';
import path from 'node:path';
import {R_URL, RX_URL, compact, isNew} from './vertailu/rindeksi.mjs';
const args = process.argv.slice(2), OUT = args[args.indexOf('--out') + 1] || 'rindeksi-loki', DRY = args.includes('--dry');
const UA = {'User-Agent': 'revontulivahti (github.com/pekkasuni-dot/revontulivahti)'};
async function get(url){
  for(let i = 1; ; i++){
    try{ const r = await fetch(url, {headers: UA, signal: AbortSignal.timeout(30e3)}); if(!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    catch(e){ if(i >= 3) throw new Error(url + ': ' + e.message); await new Promise(res => setTimeout(res, 3000 * i)); }
  }
}
const now = Date.now(), day = new Date(now).toISOString().slice(0, 10);
const dir = path.join(OUT, 'rindeksi'), rawDir = path.join(OUT, 'raw');
const file = path.join(dir, day + '.jsonl');
const lastOf = src => {   // edellinen saman lähteen rivi (tämän tai edellisen päivän tiedostosta)
  for(const f of [file, path.join(dir, new Date(now - 864e5).toISOString().slice(0, 10) + '.jsonl')]){
    if(!fs.existsSync(f)) continue;
    const rows = fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(r => r.src === src);
    if(rows.length) return rows[rows.length - 1];
  }
  return null;
};
let fails = 0, added = 0;
for(const [src, url] of [['r', R_URL], ['rx', RX_URL]]){
  let json;
  try{ json = await get(url); } catch(e){ console.log('::warning::' + e.message); fails++; continue; }
  const {row, coords} = compact(src, json, now);
  if(!Object.keys(row.st).length){ console.log('::warning::' + src + ': ei asemakohtaisia numeroarvoja (rakenne muuttunut?)'); fails++; }
  if(DRY){ console.log(JSON.stringify(row).slice(0, 1500)); continue; }
  fs.mkdirSync(dir, {recursive: true}); fs.mkdirSync(rawDir, {recursive: true});
  const raw = path.join(rawDir, day + '-' + src + '.json');
  if(!fs.existsSync(raw)) fs.writeFileSync(raw, JSON.stringify(json));
  const stf = path.join(OUT, 'stations.json');
  const stations = fs.existsSync(stf) ? JSON.parse(fs.readFileSync(stf, 'utf8')) : {};
  if(Object.keys(coords).length && JSON.stringify({...stations, ...coords}) !== JSON.stringify(stations)) fs.writeFileSync(stf, JSON.stringify({...stations, ...coords}, null, 1));
  if(Object.keys(row.st).length && isNew(row, lastOf(src))){ fs.appendFileSync(file, JSON.stringify(row) + '\n'); added++; }
}
console.log('R-lukuloki: ' + added + ' uutta riviä' + (fails ? ', ' + fails + ' lähdettä epäonnistui' : ''));
if(fails === 2) process.exit(1);
