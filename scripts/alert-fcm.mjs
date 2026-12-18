#!/usr/bin/env node
// Revontulihälytykset ruututasolla, Aurora Dev -testi (päätökset 34 ja 36, 7.11.2026).
// Hakee datan (OVATION, Bz/Bt, Kp, pilvimallit HARMONIE / ICON-EU / ECMWF / IL editoitu), arvioi alueen ruudut
// (alerts/fcm-alerts.js) ja lähettää hälytykset ruutujen FCM-aiheisiin kielillä fi/en/zh/es/fr (alert-texts.js).
// Kolme vaihetta (päätös 38, työnkulku .github/workflows/alert-fcm.yml): laske -> tallenna tila ja pushaa -> lähetä.
//   node scripts/alert-fcm.mjs --out <tila> --gate                 esitarkistus: pimeää tai Tänä yönä -ikkuna?
//                                                                   (GITHUB_OUTPUT run=true|false), ei verkkohakuja
//   node scripts/alert-fcm.mjs --out <tila> [--outbox <tiedosto>] [--now ISO]
//                                                                   laskenta: state.json + logs/ + viestit outboxiin
//   node scripts/alert-fcm.mjs --send-outbox <tiedosto>            lähetys (FCM_SERVICE_ACCOUNT)
// Ilman --outboxia = kuivaharjoitus (viestit tulostetaan). Palautteen allekirjoitus PALAUTE_AVAIN_FCM: puuttuu ->
// varoitus (palaute-Worker hylkää vastaukset). Avaimia ei tulosteta. Tilahakemistoon: state.json (yö- ja
// Bz-tila, lähetysajat ja yön laskuri ruuduittain) ja logs/YYYY-MM-DD.jsonl (ajo: ruututunnisteet, tyypit, luvut; ei käyttäjä- eikä
// sijaintitietoa), lokit LOG_KEEP_DAYS päivää. Outbox ei mene tilahaaraan (sisältää vain viestit, ei avaimia).
// Lähetetään KAIKILLE ehdon täyttäville ruuduille x 3 kieltä: palvelin ei tiedä, onko aiheella tilaajia
// (päätös 29: ei laitetietoja palvelimelle); FCM hyväksyy lähetyksen tilaajattomaan aiheeseen.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../aurora-core.js');
const T = require('../alert-texts.js');
const F = require('../alerts/fcm-alerts.js');
const A = require('../alerts/aurora-alerts.js');
const CM = require('../alerts/cloud-models.js');
const fcm = require('../alerts/fcm.js');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if(a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));
const GHA = !!process.env.GITHUB_ACTIONS;
const warn = msg => console.log((GHA ? '::warning::' : 'VAROITUS: ') + msg);
// Päätös 56: lähetysnopeus rajattu (SEND_RATE viestiä/s), jotta FCM:n samanaikaisten aihejakelujen raja (1 000) ei täyty;
// 3 024 viestiä (pahin tapaus) ~2 min. Ylikuormitus ja tilapäiset virheet yritetään uudelleen (fcm.sendWithRetry).
const LOG_KEEP_DAYS = 14, GFS_KEEP_DAYS = 60, SEND_PARALLEL = 4, SEND_RATE = 25;

// ── Lähetys (vaihe 3) ──
if(args['send-outbox']){
  const raw = process.env.FCM_SERVICE_ACCOUNT;
  if(!raw){ console.log((GHA ? '::error::' : 'VIRHE: ') + 'FCM_SERVICE_ACCOUNT puuttuu: ei lähetetty'); process.exit(1); }
  const msgs = JSON.parse(fs.readFileSync(args['send-outbox'], 'utf8'));
  if(!msgs.length){ console.log('Ei lähetettävää.'); process.exit(0); }
  const sa = fcm.parseServiceAccount(raw), token = await fcm.accessToken(sa);
  let ok = 0, i = 0, retries = 0, nextAt = Date.now();
  const failed = [];
  const slot = async () => { const t = Math.max(Date.now(), nextAt); nextAt = t + 1000 / SEND_RATE;
    if(t > Date.now()) await new Promise(r => setTimeout(r, t - Date.now())); };
  await Promise.all(Array.from({length: Math.min(SEND_PARALLEL, msgs.length)}, async () => {
    while(i < msgs.length){
      const m = msgs[i++];
      await slot();
      try{ await fcm.sendWithRetry(sa, m, {token, onRetry: () => { retries++; }}); ok++; }
      catch(e){ failed.push({topic: m.message.topic, aid: m.message.data && m.message.data.aid, status: e.status || null, error: e.message}); }
    }
  }));
  // Älä anna hälytyksen kadota hiljaa: jokainen epäonnistunut lähetys lokiin (aihe + tunniste, ei käyttäjätietoja) ja
  // ajo punaiseksi. Tila on jo tallennettu -> seuraava ajo ei lähetä samaa uudelleen (tiheysraja); näkyy Actionsissa.
  for(const f of failed) console.log((GHA ? '::error::' : 'VIRHE: ') + 'Lähetys epäonnistui ' + f.topic + ' (' + f.aid + '): ' + f.error);
  console.log('Lähetetty', ok, '/', msgs.length, '| uudelleenyrityksiä', retries, failed.length ? '| EPÄONNISTUI ' + failed.length : '');
  if(failed.length && args['failed-out']) fs.writeFileSync(args['failed-out'], JSON.stringify(failed, null, 1));
  process.exit(failed.length ? 1 : 0);
}

const OUT = path.resolve(args.out || 'halytys-fcm');
const now = args.now ? new Date(args.now) : new Date();
fs.mkdirSync(path.join(OUT, 'logs'), {recursive: true});
const errors = [];
async function getJSON(url, {tries = 3, timeoutMs = 20000} = {}){
  let err;
  for(let k = 0; k < tries; k++){
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeoutMs);
    try{
      const r = await fetch(url, {signal: ctl.signal, headers: {'cache-control': 'no-cache'}});
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();   // aikakatkaisu kattaa myös rungon lukemisen
    }catch(e){ err = e; if(k < tries - 1) await new Promise(r => setTimeout(r, 2000 * (k + 1))); }
    finally{ clearTimeout(tm); }
  }
  throw new Error(url + ': ' + err.message);
}
// Päätös 118: pilvimallit ensin GitHub Pagesista (1 yritys, 8 s), virheen tai aikakatkaisun jälkeen samalla polulla
// R2-varajakelusta (data.suniapps.com, päätös 106); kun Pages on kerran pettänyt, loput haut varaosoite edellä.
const getData = CM.fallbackGetJSON(getJSON, {onFallback: (e, u) => warn('Pilvimallit: GitHub Pages ei vastaa (' + e.message + ') - käytetään varajakelua ' + CM.BASE_FALLBACK)});
const tryGet = async (name, fn) => { try{ return await fn(); }catch(e){ errors.push(name + ': ' + e.message); return null; } };

const statePath = path.join(OUT, 'state.json');
let prev = {};
try{ prev = JSON.parse(fs.readFileSync(statePath, 'utf8')); }catch(e){}
const cells = F.regionCells(C);
const cfg = F.FCM_ALERT_CFG;
const need = F.runNeed(C, cells, prev, now);
// ── Esitarkistus (vaihe 0): ei pimeää eikä Tänä yönä -ikkunaa missään ruudussa -> ei hakuja, ei tilan tallennusta ──
if(args.gate){
  console.log('Esitarkistus', now.toISOString(), '| pimeitä ruutuja', need.dark, '->', need.run ? 'ajetaan' : 'ei ajoa');
  if(process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'run=' + need.run + '\n');
  process.exit(0);
}
// Päätös 42: vain nykyhetki ja +30..+60 min (Tänä yönä -hälytys poistettu -> ei yön tunteja).
const dates = [now, ...cfg.coming.leadMin.map(m => new Date(now.getTime() + m * 60e3))];

const S = A.SOURCES;
// Päätös 118: aurinkotuulen nopeus vain lokiin (diag.sw); puuttuva ei ole virhe eikä vaikuta hälytyksiin.
const WIND_URLS = ['https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json', 'https://services.swpc.noaa.gov/products/solar-wind/plasma-1-day.json'];
const [ovRaw, kpObs, kpForecast, kpRt, magRaw, windRaw] = await Promise.all([
  tryGet('OVATION', () => getJSON(S.ovation)), tryGet('Kp mitattu', () => getJSON(S.kpObs)),
  tryGet('Kp ennuste', () => getJSON(S.kpForecast)), tryGet('Kp reaaliaikainen', () => getJSON(S.kpRt)),
  tryGet('Bz (mag)', async () => { let last; for(const u of S.mag){ try{ return await getJSON(u); }catch(e){ last = e; } } throw last; }),
  (async () => { for(const u of WIND_URLS){ try{ return await getJSON(u, {tries: 2}); }catch(e){} } return null; })(),
]);
const inflate = b => new Uint8Array(zlib.inflateSync(b));
const grids = {};
// Päätös 48/49: IL editoitu kaikkiin ehtoihin (nykyhetki + Bz:n +30..+60 min), kuten HARMONIE ja ICON-EU.
// Vaihe 3 (3.12): myös ECMWF askeltiedostoina (ennen koko clouds-ecmwf.json, 3,3 Mt joka ajolla).
for(const k of ['harmonie', 'icon_eu', 'edited', 'ecmwf'])
  grids[k] = await tryGet(CM.MODELS[k].name, () => CM.loadLazyGrid(C, k, dates, u => getData(u + '?v=' + Math.floor(Date.now() / 600e3)), inflate));
// Vain tuore ajo kelpaa (päätös 36: puuttuva malli ei ole nolla, se jää pois saatavilla olevista).
const modelState = {};
for(const k of Object.keys(grids)){
  const f = CM.gridFresh(grids[k], now, cfg.maxAgeH[k]);
  modelState[k] = f.reason;
  if(!f.ok) grids[k] = null;
}
// GFS varjolaskenta (18.12.2026): ladataan erikseen data.shadow-kenttään, EI grids-olioon -> ei vaikuta päätöksiin,
// vahtiin (dataWatch) eikä viestiin. Virhe ei ole ajon virhe (ei errors-listaan), vain modelState.gfs.
const shadow = {};
for(const k of cfg.shadowModels || []){
  let g = null;
  try{ g = await CM.loadLazyGrid(C, k, dates, u => getData(u + '?v=' + Math.floor(Date.now() / 600e3)), inflate); }
  catch(e){ modelState[k] = 'vain loki: ' + String(e && e.message || e).slice(0, 120); continue; }
  const f = CM.gridFresh(g, now, cfg.maxAgeH[k]);
  modelState[k] = 'vain loki: ' + f.reason;
  shadow[k] = f.ok ? g : null;
}
const kpRows = kpObs ? C.kpRows(kpObs) : [];
const data = {
  // Julkaisutarkistus 2, kohta 4.8 (21.11.2026): yli C.OVATION_MAX_AGE_MIN vanha tai ilman havaintoaikaa = puuttuva
  // (jumittunut NOAA-tiedosto ei laukaise hälytystä vanhalla nowcastilla; puuttuva OVATION estää molemmat tyypit).
  ovation: ovRaw ? (() => { try{
    const ov = C.parseOvation(ovRaw);
    if(C.ovationFresh(ov, now)) return ov;
    errors.push('OVATION: vanha (' + (ov.time ? ov.time.toISOString() : 'ei havaintoaikaa') + ')'); return null;
  }catch(e){ errors.push('OVATION: ' + e.message); return null; } })() : null,
  mag: magRaw ? C.swRows(magRaw, C.SW_FIELDS.mag) : null,
  wind: windRaw ? (() => { try{ return C.swRows(windRaw, C.SW_FIELDS.wind); }catch(e){ return null; } })() : null,   // vain loki (päätös 118)
  kp: {rt: kpRt ? C.kpRtRows(kpRt) : [], obsRows: kpRows, obs: kpRows[kpRows.length - 1] || null, forecast: kpForecast ? C.kpRows(kpForecast) : []},
  grids,
  shadow,   // GFS, vain loki (diag.gfs)
};

const res = F.evaluateCells(C, data, cells, prev, now);
const sentAt = now.toISOString();
const key = process.env.PALAUTE_AVAIN_FCM || '';
if(!key) warn('PALAUTE_AVAIN_FCM puuttuu: hälytykset lähtevät ilman allekirjoitusta, palaute-Worker hylkää vastaukset (403).');
const msgs = [];
for(const a of res.alerts){
  // Sama rakennus kuin testilähetyksessä (fcm.alertMessages, scripts/fcm-test.mjs).
  msgs.push(...await fcm.alertMessages({core: C, texts: T, alerts: F, alert: a, sentAt, key}));
}
// Lähetys erillisessä vaiheessa VASTA kun tila on tallennettu ja pushattu (ei tuplia; push epäonnistuu -> ei lähetetä).
if(args.outbox) fs.writeFileSync(args.outbox, JSON.stringify(msgs));
// Päätös 74: Bz-hälytysriville clouds = {cl: pilvisyys %, cf: läpäisykerroin × 100, at: valittu hetki min, med: mediaani}.
// Päätös 118: dataSrc = pilvimallien haut lähteittäin (pages / r2); r2 > 0 = varajakelu oli käytössä tässä ajossa.
const record = {run: sentAt, models: modelState, dataSrc: {pages: getData.state.used.primary, r2: getData.state.used.fallback}, errors, dark: need.dark, messages: msgs.length,
  alerts: res.alerts.map(a => ({type: a.type, trig: a.trig, lv: a.lv, cell: a.cell.key, sentAt, night: a.night, pct: a.pct, ok: a.ok, avail: a.avail,
    ov: a.ov, models: a.models, ...(a.clouds ? {clouds: a.clouds} : {}), report: a.report})), diag: res.diag, ilDiff: res.ilDiff, mode: args.outbox ? 'lähetysjono' : 'kuivaharjoitus'};
fs.appendFileSync(path.join(OUT, 'logs', sentAt.slice(0, 10) + '.jsonl'), JSON.stringify(record) + '\n');
fs.writeFileSync(statePath, JSON.stringify(res.state));
// GFS varjolaskennan tiivis loki omaan kansioonsa (säilyy GFS_KEEP_DAYS, pidempään kuin logs/): simulointia varten.
if(res.diag.gfs){
  fs.mkdirSync(path.join(OUT, 'gfs'), {recursive: true});
  fs.appendFileSync(path.join(OUT, 'gfs', sentAt.slice(0, 10) + '.jsonl'), JSON.stringify({run: sentAt, models: modelState, dark: need.dark,
    sent: res.alerts.map(a => a.trig + ':' + a.lv + ':' + a.cell.key), gfs: res.diag.gfs}) + '\n');
}
// Vanhat lokit pois (tilahaara korvataan joka ajolla, joten se ei kasva).
const keepFrom = new Date(now.getTime() - LOG_KEEP_DAYS * 864e5).toISOString().slice(0, 10);
for(const f of fs.readdirSync(path.join(OUT, 'logs'))) if(/^\d{4}-\d\d-\d\d\.jsonl$/.test(f) && f.slice(0, 10) < keepFrom) fs.rmSync(path.join(OUT, 'logs', f));
const gfsKeepFrom = new Date(now.getTime() - GFS_KEEP_DAYS * 864e5).toISOString().slice(0, 10);
if(fs.existsSync(path.join(OUT, 'gfs'))) for(const f of fs.readdirSync(path.join(OUT, 'gfs')))
  if(/^\d{4}-\d\d-\d\d\.jsonl$/.test(f) && f.slice(0, 10) < gfsKeepFrom) fs.rmSync(path.join(OUT, 'gfs', f));
// 4.14: vahti - pimeällä kaikki mallit tai OVATION vanhoja -> työnkulun viimeinen vaihe punaiseksi (tila ja loki tallentuvat silti).
const watch = F.dataWatch({dark: need.dark, grids, ovation: data.ovation});
if(watch){
  console.log((GHA ? '::error::' : 'VIRHE: ') + 'Vahti: pimeää ' + need.dark + ' ruudussa, mutta ' + watch + ' - hälytyksiä ei voi lähteä.');
  if(process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'vahti=' + watch + '\n');
}
console.log('Ajo', sentAt, '| ruutuja', cells.length, '| mallit', JSON.stringify(modelState), '| virheet', errors.length ? errors.join('; ') : 'ei');
const D = res.diag;   // päätös 49: ehtojen tila ajossa
console.log('Ehdot | Kp nyt (vain seuranta)', D.kp, '| Bz-ehto', D.bz == null ? 'ei tiedossa' : D.bz ? 'kyllä' : 'ei',
  '| vanha Bz-ehto (-5 nT, 20 min, Bt 6)', D.bzOld == null ? 'ei tiedossa' : D.bzOld ? 'kyllä' : 'ei', '| pimeitä', D.dark,
  '| pimeä + pilvisääntö', D.cloudPass, '| lähti Nyt/Bz', D.sent.now + '/' + D.sent.bz,
  '| luokittain h/n/v', D.sentLv.h + '/' + D.sentLv.n + '/' + D.sentLv.v, '| Bz-luokka', D.bzLv == null ? 'ei tiedossa' : D.bzLv || '–');
const B = D.bzv;
console.log('Bz-ehto', B ? 'Bz 10 min ' + B.mean + ' nT (raja <= ' + B.limits.bzMax + ') | etelässä ' + B.southMin + ' min (>= ' + B.limits.southMin +
  ') | Bt ' + B.bt + ' nT (vain seuranta)' + (B.fresh ? '' : ' | EI TUORE') +
  ' | uusin Bz ' + (B.bzAt || '–') + ' Bt ' + (B.btAt || '–') : 'ei dataa',
  '| Nyt paras', D.nowMax ? D.nowMax.value + ' % ruutu ' + D.nowMax.cell + ' (' + D.nowMax.count + '/' + D.nowMax.avail + ' mallia >= ' + F.FCM_ALERT_CFG.nowMin + ' %, OVATION ' + D.nowMax.ovation + ' %)' : '–',
  '| ruutuja >= 30 %', D.nowNear,
  '| Bz OVATION-raja h/n/v', D.bzOvationMin ? Object.values(D.bzOvationMin.min).join('/') + ' % (estetty ' + D.bzOvationMin.blocked + ' ruutua)' : '–');
console.log('Estot (päätös 117/118) | alle 60 min', D.blocked.gap, '| saman tyypin 2 h', D.blocked.same, '| yökatto h/n/v', Object.values(D.blocked.cap).join('/'),
  '| Nyt alle 2 mallia', D.blocked.models, '| aurinkotuuli', D.sw.v, 'km/s, v × Bs', D.sw.vbs, 'mV/m | OVATION havaittu', D.sw.ovTime || '–',
  '| pilvimallien haut Pages/R2', getData.state.used.primary + '/' + getData.state.used.fallback);
for(const [k, w] of Object.entries(D.watch)) console.log('  seuranta', k, '| pimeä', w.dark, 'df', w.df, '| OVATION', w.ovation,
  '| näkyvyys', JSON.stringify(w.vis), '| pilvet', JSON.stringify(w.cloud), '| Nyt', w.now ? w.now.count + '/' + w.now.avail : '–',
  '| pilvisääntö', w.cloudRule ? w.cloudRule.count + '/' + w.cloudRule.avail : '–', '| lähti', w.sent || '–');
for(const a of res.alerts) console.log(' ', (a.type + '/' + a.trig + '/' + a.lv).padEnd(14), a.cell.key, a.cell.tz, a.pct + ' %', a.ok + '/' + a.avail, 'mallia',
  '| pilvet', a.report.cloud, '% | Bz', a.report.bz, '| Bt', a.report.bt, '| Kp', a.report.kp);
const G = D.gfs;   // GFS varjolaskenta (vain loki)
console.log('GFS (vain loki)', G ? 'ruutuja ' + G.cells + ' | Nyt-luokka eroaa ' + G.now.diff + ' (5 mallia tiukempi ' + G.now.up + ', löysempi ' + G.now.down +
  ') | pilvisääntö nyt eroaa ' + G.cloud.diff + ' | Bz-pilvisääntö eroaa ' + G.bz.diff + '/' + G.bz.evaluated : 'ei käytössä (' + (modelState.gfs || '–') + ')');
console.log('IL eroaa muista malleista', res.ilDiff.length, 'ruudussa' + (res.ilDiff.length ? ':' : ''),
  res.ilDiff.slice(0, 12).map(d => d.cell + ' IL ' + d.il + ' % (' + (d.ok3 ? '3 mallia ok' : '3 mallia ei') + ', 4: ' + d.count + '/' + d.avail + ')').join('; '));
console.log('Viestejä', msgs.length, args.outbox ? '-> ' + args.outbox : '(kuivaharjoitus, ei lähetetä)');
if(!args.outbox) for(const m of msgs.slice(0, 6)) console.log('  [' + m.message.topic + '] ' + m.message.data.title + ' | ' + m.message.data.body);
