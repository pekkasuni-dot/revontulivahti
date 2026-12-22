#!/usr/bin/env node
/* Datan varajakelun valvonta (Julkaisutarkastus 3, V1; päätös 106). Vertaa GitHub Pagesin ja R2-varaosoitteen
   (data.suniapps.com) metatiedostojen ajoa. R2-kopiointi (.github/actions/publish-pages/r2-mirror.sh) ei koskaan kaada
   julkaisua, joten jälkeen jäänyt R2 ei muuten näy missään - ja sovellus voi lukea koko istunnon varaosoitetta.
   Tulos: exit 1, jos jonkin mallin R2-kopio on Pagesia VANHEMPI vielä uusintatarkistuksen (WAIT_S) jälkeen tai R2 ei
   vastaa. Hetkellinen ero julkaisun aikana on normaali (kopiointi ajetaan julkaisun jälkeen) -> siksi uusinta.
   Käyttö: node scripts/r2-watch.mjs   (ympäristö: PAGES, MIRROR, WAIT_S). Ei kirjoita mitään. */
export const WATCH_FILES = [
  'data/clouds-ecmwf-meta.json', 'data/clouds-icon_eu-meta.json', 'data/clouds-harmonie-meta.json', 'data/clouds-edited-meta.json', 'data/clouds-gfs-meta.json', 'data/clouds-median-meta.json',
  'data/wind-ecmwf-surface-meta.json', 'data/wind-icon_eu-surface-meta.json', 'data/wind-harmonie-surface-meta.json', 'data/wind-gfs-surface-meta.json',
];
// Ajon tunniste millisekunteina: meta.run (ms tai ISO), muuten 1. aika-askel. null = ei tunnistettavissa.
export function metaRun(meta){
  if(!meta || typeof meta !== 'object') return null;
  const pick = v => { if(v == null) return null; const n = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(n) ? n : null; };
  const r = pick(meta.run);
  if(r != null) return r;
  return Array.isArray(meta.times) && meta.times.length ? pick(meta.times[0]) : null;
}
// pages / mirror = {ok, meta} -> {state: 'same'|'behind'|'ahead'|'mirror-missing'|'pages-missing'|'unknown', lagH}
export function compareMeta(pages, mirror){
  if(!pages || !pages.ok) return {state: 'pages-missing'};
  if(!mirror || !mirror.ok) return {state: 'mirror-missing'};
  const a = metaRun(pages.meta), b = metaRun(mirror.meta);
  if(a == null || b == null) return {state: 'unknown'};
  if(a === b) return {state: 'same', lagH: 0};
  return {state: b < a ? 'behind' : 'ahead', lagH: Math.round((a - b) / 36e5 * 10) / 10};
}
export const isBad = st => st === 'behind' || st === 'mirror-missing';

async function get(base, file){
  try{
    const r = await fetch(base.replace(/\/$/, '') + '/' + file + '?t=' + Date.now(), {signal: AbortSignal.timeout(30000), cache: 'no-store'});
    if(!r.ok) return {ok: false, status: r.status};
    return {ok: true, meta: JSON.parse(await r.text())};
  }catch(e){ return {ok: false, status: (e && e.name) || 'virhe'}; }
}
async function round(pagesBase, mirrorBase, files){
  const out = [];
  for(const f of files){
    const [p, m] = await Promise.all([get(pagesBase, f), get(mirrorBase, f)]);
    out.push({file: f, ...compareMeta(p, m), pages: p.ok ? metaRun(p.meta) : p.status, mirror: m.ok ? metaRun(m.meta) : m.status});
  }
  return out;
}
const fmt = v => typeof v === 'number' ? new Date(v).toISOString().slice(0, 16) + 'Z' : String(v);
async function main(){
  const PAGES = process.env.PAGES || 'https://pekkasuni-dot.github.io/revontulivahti';
  const MIRROR = process.env.MIRROR || 'https://data.suniapps.com';
  const waitS = Number(process.env.WAIT_S || 600);
  let res = await round(PAGES, MIRROR, WATCH_FILES);
  const print = t => { console.log(t); for(const r of res) console.log('  ' + r.state.padEnd(15) + r.file + '  Pages ' + fmt(r.pages) + '  R2 ' + fmt(r.mirror)); };
  print('1. tarkistus:');
  if(res.some(r => isBad(r.state)) && waitS > 0){
    console.log('Ero havaittu, uusi tarkistus ' + waitS + ' s päästä (julkaisu voi olla kesken).');
    await new Promise(r => setTimeout(r, waitS * 1000));
    const bad = new Set(res.filter(r => isBad(r.state)).map(r => r.file));
    res = (await round(PAGES, MIRROR, WATCH_FILES)).map(r => isBad(r.state) && !bad.has(r.file) ? {...r, state: 'same*'} : r);   // vain kahdesti jäljessä ollut
    print('2. tarkistus:');
  }
  const bad = res.filter(r => isBad(r.state));
  if(res.every(r => r.state === 'pages-missing')){ console.log('::error::GitHub Pagesin data ei vastaa (kaikki metatiedostot).'); process.exit(1); }
  for(const r of res.filter(x => x.state === 'pages-missing')) console.log('::warning::Pages ei vastaa: ' + r.file + ' (' + r.pages + ')');
  for(const r of bad) console.log('::error::R2-varajakelu jäljessä: ' + r.file + ' (' + (r.state === 'behind' ? r.lagH + ' h Pagesia vanhempi' : 'R2 ei vastaa: ' + r.mirror) + '). Aja r2-varajakelu.yml (täyttö) ja tarkista R2_*-salaisuudet.');
  if(bad.length) process.exit(1);
  console.log('R2-varajakelu ajan tasalla.');
}
if(import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1].endsWith('r2-watch.mjs')) main();
