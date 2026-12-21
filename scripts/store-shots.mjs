#!/usr/bin/env node
// Kauppakuvat (tehtävä G, 29.11.2026): App Storen ja Google Playn kuvakaappaukset + Playn ominaisuuskuva.
//
//   npm run store-shots                                kaikki kielet, App Store 6,9" ja 6,3" sekä Google Play
//   npm run store-shots -- --lang=en                   yksi kieli (fi, en, zh, es, fr; useampi pilkulla)
//   npm run store-shots -- --store=appstore --shots=1,4
//   npm run store-shots -- --offline-map               ilman verkkoa: pohjakartta = tyhjä tausta (vain asettelun tarkistus)
//   npm run store-shots -- --feature                   myös vanha ominaisuuskuvaluonnos (en/play/feature-graphic.png)
//
// Tallentaa design/store/<kieli>/<appstore|play>/NN-<nimi>.png ja design/store/en/play/feature-graphic.png
// (ks. design/store/README.md). PNG ilman alfakanavaa (RGB).
//
// Toiminta: sovellus avataan Playwrightilla paikallisesta palvelimesta kuten scripts/screenshots.mjs, mutta KAIKKI
// data on tämän tiedoston synteettistä "hyvän yön" dataa (tammikuun ilta Lapissa, korkea mahdollisuus, osittain selkeää).
// Ainoastaan pohjakartta (OpenFreeMap, maastovarjostus) haetaan verkosta. Kiirunan kamerakuva on IRF:n arkistokuva
// (CC BY 4.0, design/store/assets/), ilmoitus piirretään sovelluksen päälle (järjestelmän ilmoitusta ei voi kuvata).
// Sovellusnäkymä kuvataan ilman puhelimen kehystä ja sommitellaan otsikon alle (compose()).

import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as fx from './screenshots/offline-fixtures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'design', 'store');
const ASSETS = path.join(OUT, 'assets');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v === undefined ? true : v]; }));
const LANGS = typeof args.lang === 'string' ? args.lang.split(',') : ['en', 'fi', 'zh', 'es', 'fr'];
const STORES = typeof args.store === 'string' ? args.store.split(',') : ['appstore', 'appstore-63', 'play'];
const ONLY = typeof args.shots === 'string' ? args.shots.split(',').map(Number) : null;
const OFFLINE_MAP = !!args['offline-map'];

// Simuloitu hetki: torstai 14.1.2027 klo 21.40 Suomen aikaa. Oma sijainti Levillä.
const NOW = new Date('2027-01-14T21:40:00+02:00');
const OWN = {lat: 67.80, lon: 24.80};
fx.setNow(NOW.getTime());
const H = 3600e3;

// ---------- Otsikot (sovelluksen termit, i18n.js) ----------
const TITLES = {
  en: ['Aurora and clouds on one map', 'Tonight’s best time, hour by hour', '7-night forecast', 'Live aurora cameras',
       'Alerts when your chances rise', 'Cloud layers, fog and satellite', 'Space weather: Kp, solar wind and Bz'],
  fi: ['Revontulet ja pilvet samalla kartalla', 'Tämän yön paras aika tunneittain', '7 yön ennuste', 'Revontulikamerat suorana',
       'Hälytys, kun mahdollisuus kasvaa', 'Pilvikerrokset, sumu ja satelliitti', 'Avaruussää: Kp, aurinkotuuli ja Bz'],
  zh: ['极光和云量尽在一张地图', '今晚最佳时间，逐小时查看', '7 晚预报', '极光实时摄像头',
       '机会升高时发送提醒', '云层、雾和卫星云图', '空间天气：Kp、太阳风和 Bz'],
  es: ['Auroras y nubes en un solo mapa', 'El mejor momento de esta noche, hora a hora', 'Previsión de 7 noches', 'Cámaras de auroras en directo',
       'Alertas cuando suben tus posibilidades', 'Capas de nubes, niebla y satélite', 'Clima espacial: Kp, viento solar y Bz'],
  fr: ['Aurores et nuages sur une même carte', 'Le meilleur moment de la nuit, heure par heure', 'Prévisions sur 7 nuits', 'Caméras d’aurores en direct',
       'Des alertes quand vos chances augmentent', 'Couches nuageuses, brouillard et satellite', 'Météo spatiale\u00a0: Kp, vent solaire et Bz'],
};
const SLUGS = ['kartta', 'tana-yona', '7-yota', 'kamerat', 'halytykset', 'pilvikerrokset', 'avaruussaa'];
const PRO = [false, false, false, false, true, true, false];
const LOCALES = {fi: 'fi-FI', en: 'en-GB', zh: 'zh-CN', es: 'es-ES', fr: 'fr-FR'};

// ---------- Kauppakohtaiset mitat ----------
// Sovellus kuvataan 430 CSS px leveänä (iso iPhone); tiheys = kuvan leveys / 430. Otsikkoalue on kiinteä (2 riviä + PRO-merkki),
// joten näkymä alkaa samasta kohdasta kaikissa kuvissa.
const STORE = {
  appstore: {w: 1320, h: 2868, side: 84, top: 640, title: 88, titleTop: 150, pro: 46, radius: 64},
  'appstore-63': {w: 1206, h: 2622, side: 77, top: 585, title: 80, titleTop: 137, pro: 42, radius: 58},   // iPhone 6,1"/6,3" (päätös 104)
  play:     {w: 1080, h: 2160, side: 66, top: 500, title: 70, titleTop: 104, pro: 38, radius: 52},
};
for(const s of Object.values(STORE)){ s.vw = 430; s.dpr = (s.w - 2*s.side) / s.vw; s.vh = Math.round((s.h - s.top) / s.dpr); }

// ---------- Synteettinen data: hyvä revontuliyö ----------
function ovation(){
  const coords = [];
  for(let lon = 0; lon < 360; lon++) for(let lat = -90; lat <= 90; lat++){
    if(lat <= 0){ coords.push([lon, lat, 0]); continue; }
    // Ovaali kallistuu geomagneettisen navan mukaan: Pohjolan yläpuolella keskellä ~67 °N.
    const c = 65.6 + 2.2*Math.cos((lon - 22)/180*Math.PI) + 0.5*Math.sin(lon/9);
    const w = 2.3 + 0.4*Math.sin(lon/13);
    const amp = 50 + 9*Math.sin(lon/11 + 1) + 5*Math.sin(lon/4);
    coords.push([lon, lat, Math.max(0, Math.round(amp*Math.exp(-(((lat - c)/w)**2))))]);
  }
  const iso = t => new Date(t).toISOString().slice(0, 19) + 'Z';
  return {'Observation Time': iso(NOW - 2*60e3), 'Forecast Time': iso(+NOW + 38*60e3), coordinates: coords};
}
// Pilvet (ECMWF-hila 0,25°, 3 h askeleet): pilvivyö Ruotsin ja Norjan rannikolla ja etelässä, Lappi enimmäkseen selkeä.
function lapCloud(sh){   // sh = tuntia klo 21.40:stä
  const P = [[-30, 60], [-1.7, 45], [1.3, 4], [4.3, 14], [7.3, 58], [10.3, 80], [40, 80]];
  for(let k = 1; k < P.length; k++) if(sh <= P[k][0]){ const [x0, y0] = P[k-1], [x1, y1] = P[k]; return y0 + (y1 - y0)*(sh - x0)/(x1 - x0); }
  return 80;
}
function clouds(){
  const init = Math.floor(NOW / (12*H)) * 12*H - 6*H;
  const lat0 = 55, lon0 = -30, d = 0.25, nlat = 121, nlon = 361, steps = 17, vals = [];
  for(let s = 0; s < steps; s++){
    const sh = (init + s*3*H - NOW) / H;   // tuntia nykyhetkestä
    for(let i = 0; i < nlat; i++) for(let j = 0; j < nlon; j++){
      const lat = lat0 + i*d, lon = lon0 + j*d;
      const coast = Math.exp(-(((lon - (12.5 + lat*0.0 + 0.08*sh) - (lat - 66)*0.9)/2.6)**2)) * (lat > 62 && lat < 71 ? 1 : 0.4);
      const south = 1/(1 + Math.exp(-(62.5 - lat - 0.03*sh)*1.6));
      const gulf = 0.8*Math.exp(-(((lon - 21 - 0.1*sh)/2.2)**2 + ((lat - 64.2)/1)**2));
      const east = 0.7*Math.exp(-(((lon - 33)/3)**2 + ((lat - 67.5)/1.6)**2));
      const tex = 0.18*Math.sin(lon/1.3 + lat*1.7 + s) + 0.12*Math.sin(lon*0.7 - lat*2.3);
      // Lapin yllä illan pilvet väistyvät klo 22 jälkeen ja aamuyöllä tulee uusi pilvivyö (LAP_CLOUD paikallisen kellon mukaan).
      const lap = Math.exp(-(((lon - 24.5)/4.5)**2 + ((lat - 68.2)/1.5)**2));
      const v = (100*(Math.max(coast, south, gulf, east) + tex))*(1 - lap) + lap*(lapCloud(sh) + 12*tex);
      vals.push(Math.max(0, Math.min(100, Math.round(v))));
    }
  }
  return {generated: +NOW, source: 'store', lat0, lat1: lat0 + (nlat-1)*d, lon0, lon1: lon0 + (nlon-1)*d,
    nlat, nlon, dlat: d, dlon: d, times: Array.from({length: steps}, (_, s) => init + s*3*H), vals};
}
const CL = clouds();
// HARMONIE (pilvikerrokset): ECMWF-hila rajattuna, kerroksille omat kentät.
const CL_H = fx.cropClouds(CL, fx.MODEL_BOX.harmonie);
function layerStep(c, i){
  const N = c.nlat*c.nlon, low = [], mid = [], high = [];
  for(let k = 0; k < N; k++){
    const lat = c.lat0 + Math.floor(k / c.nlon)*c.dlat, lon = c.lon0 + (k % c.nlon)*c.dlon, v = c.vals[i*N + k];
    low.push(Math.round(v * (lat < 64 ? 0.9 : 0.5)));
    mid.push(Math.round(Math.max(0, 75*Math.exp(-(((lat - 63.5 - i*0.05)/1.4)**2)) + 15*Math.sin(lon/2))));
    high.push(Math.max(0, Math.min(100, Math.round(85*Math.exp(-(((lon - 17 - i*0.3 - (lat - 66)*0.8)/3.2)**2 + ((lat - 67)/4)**2))
      + 18*Math.sin(lon/1.6 - lat/1.1) + 10*Math.sin(lon*0.9 + lat*1.3)))));
  }
  return {t0: c.times[0], valsLow: low, valsMid: mid, valsHigh: high};
}
// Kp: aktiivinen ilta, kuluva jakso ~4,7, illan huippu 5,3.
const KP = [4.67, 5.33, 4.67, 4.0, 3.33, 3.0, 3.33, 3.67, 4.0, 3.33, 2.67, 3.0, 3.67, 4.33, 4.0, 3.33, 3.0, 2.67, 3.0, 3.33, 2.67, 2.33, 2.67, 2.33, 2.0];
function kpRows(kind){
  const cur = Math.floor(NOW / (3*H)) * 3*H, rows = [], iso = t => new Date(t).toISOString().slice(0, 19);
  for(let i = -56; i <= 24; i++){
    const t = cur + i*3*H, kp = i < 0 ? +(2 + 1.3*Math.sin(i/3.3) + (i % 4 === 0 ? 0.7 : 0)).toFixed(2) : KP[i] ?? 2.7;
    const v = i < -13 ? Math.max(0.3, Math.min(4.3, kp)) : i < 0 ? [3.0, 2.7, 3.3, 2.3, 2.0, 3.0, 3.7, 3.3, 2.7, 3.3, 3.7, 4.0, 4.3][i + 13] : kp;
    if(kind === 'obs' && i < -1) rows.push({time_tag: iso(t), Kp: v, a_running: 20, station_count: 8});
    if(kind === 'fc' && i <= 21) rows.push({time_tag: iso(t), kp: v, observed: i < -1 ? 'observed' : i <= 0 ? 'estimated' : 'predicted', noaa_scale: v >= 5 ? 'G1' : null});
  }
  return rows;
}
function kp1m(){
  const rows = [], end = Math.floor(NOW / 60e3) * 60e3 - 60e3, iso = t => new Date(t).toISOString().slice(0, 19);
  for(let k = 180; k >= 0; k--) rows.push({time_tag: iso(end - k*60e3), kp_index: 4, estimated_kp: +(4.33 + 0.33*Math.sin(k/25)).toFixed(2), kp: '4P'});
  return rows;
}
// Aurinkotuuli: Bz painunut etelään viimeisen tunnin, nopeus ~560 km/s.
function mag(){
  const rows = [], end = Math.floor(NOW / 60e3) * 60e3 - 60e3, iso = t => new Date(t).toISOString().slice(0, 19).replace('T', ' ') + '.000';
  for(let k = 1440; k >= 0; k--){
    const st = 1/(1 + Math.exp((k - 100)/9));   // myrsky alkaa ~100 min sitten
    const bt = 8.2 + 1.6*Math.sin(k/170) + 0.6*Math.sin(k/13) + 3.4*st;
    const quiet = 3.0*Math.sin(k/55) + 1.6*Math.sin(k/9) - 1.0, storm = -8.0 + 1.5*Math.sin(k/6) + 0.8*Math.sin(k/2.3);
    const bz = Math.max(-bt, Math.min(bt, (1 - st)*quiet + st*storm));
    rows.push({time_tag: iso(end - k*60e3), active: true, source: 'SOLAR1', bt: +bt.toFixed(2), bx_gsm: 1, by_gsm: 2, bz_gsm: +bz.toFixed(2)});
  }
  return rows.reverse();
}
function wind(){
  const rows = [], end = Math.floor(NOW / 60e3) * 60e3 - 60e3, iso = t => new Date(t).toISOString().slice(0, 19).replace('T', ' ') + '.000';
  for(let k = 1440; k >= 0; k--) rows.push({time_tag: iso(end - k*60e3), active: true, source: 'SOLAR1',
    proton_speed: +(470 + 90/(1 + Math.exp((k - 300)/60)) + 10*Math.sin(k/7)).toFixed(1),
    proton_density: +(4 + 6*Math.exp(-(((k - 260)/80)**2)) + 0.7*Math.sin(k/11)).toFixed(2), proton_temperature: 1e5});
  return rows.reverse();
}
function propagated(){
  const end = Math.floor(NOW / 60e3) * 60e3 - 60e3, z = t => new Date(t).toISOString().slice(0, 19) + 'Z';
  const rows = [['time_tag', 'speed', 'density', 'temperature', 'bx', 'by', 'bz', 'bt', 'vx', 'vy', 'vz', 'propagated_time_tag']];
  for(let k = 54; k >= 0; k--){ const t = end - k*60e3; rows.push([z(t), 560, 4, 1e5, 1, 2, -7, 11, -560, 0, 0, z(t + 44*60e3)]); }
  return rows;
}
function hemiPower(){
  const f = t => new Date(t).toISOString().slice(0, 16).replace('T', '_');
  let txt = '#Aurora Hemispheric Power Tabular Values\n# Observation        Forecast            North    South\n';
  const end = Math.floor(NOW / 300e3) * 300e3, day0 = Math.floor(end / 86400e3) * 86400e3;
  for(let t = day0; t <= end; t += 300e3){ const k = (end - t) / 300e3; txt += `${f(t)}    ${f(t + 44*60e3)}    ${Math.round(38 + 16*Math.sin(k/30) + (k < 24 ? 30 - k : 0))}    30\n`; }
  return txt;
}
// 7 vrk: ECMWF-ruudut; pilvisyys öittäin (tämä yö selkeä, muutama pilvinen yö).
const CLOUD_BY_NIGHT = [12, 30, 75, 20, 45, 15, 60, 35];
function e7d(r, c){
  const run = Math.floor(NOW / (12*H)) * 12*H - 12*H;
  const steps = [...Array.from({length: 49}, (_, i) => i*3), ...Array.from({length: 12}, (_, i) => 150 + i*6)];
  const n = 11, N = n*n, S = steps.length, tcc = Buffer.alloc(S*N), t2m = Buffer.alloc(S*N), ws = Buffer.alloc(S*N);
  steps.forEach((h, s) => {
    const t = run + h*H, night = Math.floor((t - NOW + 12*H) / (24*H)), hr = new Date(t).getUTCHours();
    tcc.fill(CLOUD_BY_NIGHT[((night % 8) + 8) % 8] + (hr % 6), s*N, (s+1)*N);
    t2m.fill(Math.round((-16 + 4*Math.cos((hr - 13)/24*2*Math.PI) + 60) * 2), s*N, (s+1)*N);
    ws.fill(Math.round((3 + (night % 3)) * 4), s*N, (s+1)*N);
  });
  return JSON.stringify({run, generated: +NOW, source: 'store', lat0: 55 + r*2.5, lon0: -30 + c*2.5, d: 0.25, n,
    times: steps.map(h => run + h*H), t2mOff: 60, t2mScale: 2, wsScale: 4, tcc: tcc.toString('base64'), t2m: t2m.toString('base64'), ws: ws.toString('base64')});
}
function kp27(){
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], K = [5, 5, 4, 4, 3, 5, 4, 3];
  let txt = ':Product: 27-day Space Weather Outlook Table 27DO.txt\n#   UTC      Radio Flux   Planetary   Largest\n#  Date       10.7 cm      A Index    Kp Index\n';
  for(let i = 0; i < 27; i++){ const d = new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth(), NOW.getUTCDate() + i));
    txt += `${d.getUTCFullYear()} ${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}     150          18          ${K[i % K.length]}\n`; }
  return txt;
}
// Kameroiden tila: kaikki toiminnassa, Kiirunan kuva juuri päivittynyt.
function camStatus(){
  const now = +NOW, cams = {};
  for(const c of JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cameras.json'), 'utf8')).cameras || [])
    cams[c.id] = c.type === 'still' ? {type: 'still', lastChecked: now - 3*60e3, imageChangedAt: now - 60e3, placeholder: false, offline: false}
      : {broadcast: 'live', broadcastCheckedAt: now - 5*60e3, lastChecked: now - 5*60e3, lastChanged: now - 2*60e3};
  return JSON.stringify({generated: now, cameras: cams, staleThresholdMs: 1800000});
}

const BODY = {ovation: JSON.stringify(ovation()), mag: JSON.stringify(mag()), wind: JSON.stringify(wind()), prop: JSON.stringify(propagated()),
  power: hemiPower(), kp: JSON.stringify(kpRows('obs')), kpFc: JSON.stringify(kpRows('fc')), kp1m: JSON.stringify(kp1m()),
  windEc: JSON.stringify(fx.windFixture(CL.times)), windH: JSON.stringify(fx.windFixture(CL_H.times, fx.MODEL_BOX.harmonie)), cam: camStatus()};

// ---------- Palvelin ja reititys ----------
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.join(ROOT, rel);
  if(!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const KIRUNA_JPG = path.join(ASSETS, 'kiruna-irf-aurora.jpg');

function windRoute(route, w){
  const url = route.request().url(), json = b => route.fulfill({body: b, contentType: 'application/json'});
  const m = url.match(/-step(\d+)\.json/);
  if(/-meta\.json/.test(url)){ const {u, v, ...rest} = JSON.parse(w); return json(JSON.stringify(rest)); }
  if(m){ const o = JSON.parse(w), N = o.nlat*o.nlon, i = +m[1], sl = x => Buffer.from(x, 'base64').subarray(i*N, (i+1)*N).toString('base64');
    return json(JSON.stringify({u: sl(o.u), v: sl(o.v)})); }
  return json(w);
}
async function route(r){
  const url = r.request().url(), json = b => r.fulfill({body: b, contentType: 'application/json'});
  const cors = {'access-control-allow-origin': '*'};
  if(url.startsWith(BASE + 'data/cameras.json') || url.startsWith(BASE + 'data/kunnat.json')) return r.continue();
  if(/\/camera(-status)?[/.]/.test(url) && /status\.json/.test(url)) return r.fulfill({body: BODY.cam, contentType: 'application/json', headers: cors});
  if(/irf\.se\/alis/.test(url)) return fs.existsSync(KIRUNA_JPG) ? r.fulfill({path: KIRUNA_JPG, contentType: 'image/jpeg', headers: cors}) : r.fulfill({status: 404, body: ''});
  if(/\/data\/wind-harmonie-/.test(url)) return windRoute(r, BODY.windH);
  if(/\/data\/wind-(ecmwf|icon_eu|edited)-/.test(url)) return windRoute(r, BODY.windEc);
  if(/\/data\/clouds-ecmwf\.json/.test(url)) return json(JSON.stringify(CL));
  if(/\/data\/clouds-ecmwf-meta\.json/.test(url)) return json(JSON.stringify(fx.cloudsMetaLayers(CL)));
  if(/\/data\/clouds-harmonie-meta\.json/.test(url)) return json(JSON.stringify(fx.cloudsMetaFog(CL_H)));
  let f = url.match(/\/data\/clouds-harmonie-fog-step(\d+)\.json/);
  if(f) return json(JSON.stringify(fx.cloudsFogStep(CL_H, +f[1])));
  let m = url.match(/\/data\/clouds-(ecmwf|harmonie)-layers-step(\d+)\.json/);
  if(m) return json(JSON.stringify(layerStep(m[1] === 'ecmwf' ? CL : CL_H, +m[2])));
  m = url.match(/\/data\/clouds-(ecmwf|harmonie)-step(\d+)\.json/);
  if(m) return json(JSON.stringify(fx.cloudsStep(m[1] === 'ecmwf' ? CL : CL_H, +m[2])));
  if(/\/data\/clouds-/.test(url)) return r.fulfill({status: 404, body: ''});   // ICON-EU, IL: ei käytössä kuvissa
  if(url.includes('ovation_aurora_latest')) return json(BODY.ovation);
  if(url.includes('planetary_k_index_1m')) return json(BODY.kp1m);
  if(url.includes('planetary-k-index-forecast')) return json(BODY.kpFc);
  if(url.includes('propagated-solar-wind')) return json(BODY.prop);
  if(url.includes('planetary-k-index')) return json(BODY.kp);
  if(url.includes('rtsw_mag_1m')) return json(BODY.mag);
  if(url.includes('rtsw_wind_1m')) return json(BODY.wind);
  if(url.includes('hemi-power')) return r.fulfill({body: BODY.power, contentType: 'text/plain'});
  if(url.includes('27-day-outlook')) return r.fulfill({body: kp27(), contentType: 'text/plain'});
  m = url.match(/\/data\/e7d-(\d+)-(\d+)\.json/);
  if(m) return json(e7d(+m[1], +m[2]));
  // Pohjakartta: OpenFreeMap + maastovarjostus verkosta; --offline-map: tyhjä tausta + maiden nimet.
  if(OFFLINE_MAP){
    if(url.includes('tiles.openfreemap.org/planet') && !url.includes('.pbf'))
      return json(JSON.stringify({tilejson: '2.2.0', tiles: [BASE + '__tiles/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14}));
    m = url.match(/__tiles\/(\d+)\/(\d+)\/(\d+)\.pbf/);
    if(m){ const t = fx.placeTile(+m[1], +m[2], +m[3]); return t ? r.fulfill({body: t, contentType: 'application/x-protobuf'}) : r.fulfill({status: 204, body: ''}); }
  } else if(/tiles\.openfreemap\.org|elevation-tiles-prod|s3\.amazonaws\.com/.test(url)) return r.continue();
  if(url.startsWith(BASE)) return r.continue();
  return r.fulfill({status: 404, body: ''});
}

// ---------- Sovellusnäkymät ----------
const PLACES = [['Kilpisjärvi', 69.05, 20.79], ['Abisko', 68.35, 18.83], ['Tromsø', 69.65, 18.96], ['Inari', 68.91, 27.03], ['Rovaniemi', 66.50, 25.73]];
const wait = (p, ms) => p.waitForTimeout(ms);
async function openInfo(page, tab){
  await page.click('#infoBar'); await wait(page, 900);
  // Välilehti varmistetaan: kuvassa 03 alleviivaus ja aktiivinen nimi jäivät joskus Nyt-välilehdelle (30.11.2026).
  if(tab) for(let k = 0; k < 3; k++){
    await page.evaluate(id => selectInfoTab(id), tab.slice(1)); await wait(page, 1200);
    if(await page.evaluate(id => document.getElementById(id).getAttribute('aria-selected') === 'true', tab.slice(1))) break;
  }
  await page.evaluate(() => $('info').classList.add('full')); await wait(page, 900);
  await page.evaluate(() => placeTabInd(false)); await wait(page, 300);
  await hideMap(page);
}
// Täysi ikkuna: kartta piiloon, ettei sen kaistale näy ikkunan pyöristettyjen kulmien takana.
async function hideMap(page){ await page.addStyleTag({content: '#map,.fab,#menuBtn,header,#infoBar,#tlRow,#timeline{visibility:hidden!important}'}); }
const SCENES = [
  // 1. Kartta: OVATION + pilvet, Kilpisjärven lippu
  async page => {
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); if(!state.auroraOn) toggleAurora(); });
    await page.evaluate(() => map.jumpTo({center: [19, 65.2], zoom: 3.35}));
    await wait(page, 2500);
    await page.evaluate(() => setPoint(69.05, 20.79)); await wait(page, 1500);
  },
  // 2. Tänä yönä: kortit (Pimeää, Kuu) näkyviin vierittämällä
  async page => { await openInfo(page, '#tabBtnNight');
    await page.evaluate(() => { const b = document.querySelector('#info .is-body'), h = b && b.querySelector('#tabNight .nt-head, .nt-head');
      if(h) b.scrollTop += h.getBoundingClientRect().top - b.getBoundingClientRect().top - 4; }); await wait(page, 500); },
  // 3. 7 vrk
  async page => { await openInfo(page, '#tabBtn7d'); },
  // 4. Kiirunan kamera
  async page => {
    await page.evaluate(() => { if(!state.camerasOn) toggleCameras(); map.jumpTo({center: [20.4, 67.3], zoom: 5.2}); });
    await page.waitForFunction(() => state.cameras && state.cameras.some(c => c.id === 'kiruna-irf'), null, {timeout: 15000});
    await wait(page, 1200);
    await page.evaluate(() => openCameraCard('kiruna-irf'));
    await page.waitForFunction(() => { const i = document.querySelector('#cameraCard img'); return i && i.complete && i.naturalWidth > 0; }, null, {timeout: 15000}).catch(() => {});
    await wait(page, 1500);
  },
  // 5. Hälytys: revontuliraportti napautetusta ilmoituksesta + ilmoitus päällä (banner())
  async page => {
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); if(!state.auroraOn) toggleAurora(); });
    await page.waitForFunction(() => typeof fb !== 'undefined' && fb.loaded, null, {timeout: 10000});
    const d = await page.evaluate(() => {
      const cell = AuroraCore.alertCell(69.05, 20.79).key, now = Date.now();
      return {aid: 'now-' + cell + '-a', kind: 'now', cell, view: 'now', sentAt: new Date(now - 3*60e3).toISOString(), sig: 'x',
        r_pct: '64', r_pcc: '89', r_at: new Date(now + 40*60e3).toISOString(), r_cloud: '8', r_ok: '3', r_avail: '3',
        r_bz: '-7.9', r_bzm: '-7.4', r_bt: '11.6', r_kp: '4.7', r_south: '52'};
    });
    await page.evaluate(d => { window.__delivered = [{id: 'n1', tag: '', data: d}];
      window.__pushEmit('notificationActionPerformed', {actionId: 'tap', notification: {data: d}}); }, d);
    await page.waitForFunction(() => $('alertSurveyBackdrop').classList.contains('open'), null, {timeout: 10000});
    await wait(page, 2200);
  },
  // 6. Tasovalikko: HARMONIE, Yläpilvet valittuna, tuuli 1,5 km (kaikki Pro-säävalinnat näkyvissä)
  async page => {
    await page.evaluate(() => { switchCloudModel('harmonie'); if(!state.cloudsOn) toggleClouds(); if(!state.auroraOn) toggleAurora(); setCloudLayer('high');
      setWindOn(true); setWindLevel('850'); });
    await wait(page, 1500);
    await page.evaluate(() => { map.jumpTo({center: [21.5, 66.2], zoom: 4.6}); openMenu('layerMenu'); }); await wait(page, 1500);
    await hideMap(page);
  },
  // 7. Avaruussää: Bz-kaavio
  async page => {
    await page.click('#infoBar'); await wait(page, 900);
    await page.evaluate(() => $('info').classList.add('full')); await wait(page, 600);
    await page.evaluate(() => document.getElementById('swGrid').scrollIntoView({block: 'center'}));
    await page.click('#swGrid [data-chart="bz"]'); await wait(page, 1500); await hideMap(page);
  },
];

// Ilmoitus (iOS-tyylinen) sovelluksen päälle kuvassa 5: otsikko paikan nimellä kuten AlertMessagingService/NotificationService.
async function banner(page, lang){
  await page.evaluate(lang => {
    const title = AuroraCore.alertTitleWithNames(AlertTexts.text(lang, 'title'), ['Kilpisjärvi']);
    const body = AlertTexts.text(lang, 'body');
    const now = {fi: 'nyt', en: 'now', zh: '现在', es: 'ahora', fr: 'maintenant'}[lang];
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;z-index:9999;left:10px;right:10px;top:12px;padding:12px 14px;border-radius:22px;display:flex;gap:11px;align-items:flex-start;'
      + 'background:rgba(36,40,54,.86);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:0 10px 34px rgba(0,0,0,.45);'
      + 'font-family:-apple-system,"SF Pro Text",Sora,system-ui,sans-serif;color:#fff';
    el.innerHTML = '<img src="icons/logo.png" style="width:38px;height:38px;border-radius:9px;flex:none;margin-top:1px">'
      + '<div style="flex:1;min-width:0;font-size:15px;line-height:20px"><div style="display:flex;gap:8px;align-items:baseline">'
      + '<b style="font-weight:600;flex:1"></b><span style="color:rgba(235,235,245,.6);font-size:13px;flex:none"></span></div>'
      + '<div class="bd" style="color:rgba(255,255,255,.92)"></div></div>';
    el.querySelector('b').textContent = title; el.querySelector('span').textContent = now; el.querySelector('.bd').textContent = body;
    document.body.appendChild(el);
  }, lang);
  await wait(page, 600);
}

// Tarkistus: kuvassa ei saa näkyä puuttuvaa dataa, heikkoja mahdollisuuksia, kehitys- tai testitekstejä.
async function audit(page, n, lang){
  const bad = await page.evaluate(() => {
    const keys = ['noData', 'info.verdict.none.title', 'note.outsideArea', 'lm.layersNone'];
    const words = keys.map(k => { try{ return t(k); }catch(e){ return ''; } }).filter(w => w && w.length > 3);
    const txt = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return r.width && r.height && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden' && +cs.opacity > 0 && !e.closest('[hidden]'); })
      .map(e => [...e.childNodes].filter(x => x.nodeType === 3).map(x => x.textContent).join(' ')).join(' ');
    return [...words.filter(w => txt.includes(w)), ...(/\b(testi|test|offline|debug|Dev)\b/i.test(txt) ? [txt.match(/\b(testi|test|offline|debug|Dev)\b/i)[0]] : [])];
  });
  if(bad.length) console.warn(`  ! ${lang} kuva ${n + 1}: näkyvissä ${bad.join(', ')}`);
}

// ---------- Sommittelu ----------
// PNG ilman alfakanavaa: kuvakaappauksen pikselit -> RGB-PNG (color type 2).
function pngRGB(w, h, rgba){
  const raw = Buffer.alloc((w*3 + 1) * h);
  for(let y = 0; y < h; y++){ const o = y*(w*3 + 1); raw[o] = 0;
    for(let x = 0; x < w; x++){ const s = (y*w + x)*4, d = o + 1 + x*3; raw[d] = rgba[s]; raw[d+1] = rgba[s+1]; raw[d+2] = rgba[s+2]; } }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
const FONT = BASE + 'vendor/suni-ui/fonts/sora-latin-wght-normal.woff2', FONT_EXT = BASE + 'vendor/suni-ui/fonts/sora-latin-ext-wght-normal.woff2';
const CSS_BASE = `@font-face{font-family:Sora;src:url(${FONT}) format('woff2');font-weight:100 800}
@font-face{font-family:Sora;src:url(${FONT_EXT}) format('woff2');font-weight:100 800;unicode-range:U+0100-02AF,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
html,body{margin:0;background:#070E20}*{box-sizing:border-box}`;
// Kiinan otsikot: laitteen kiinalainen fontti (Sorassa ei kiinan merkkejä).
const ZH_FONT = '"Noto Sans CJK SC","Noto Sans SC","PingFang SC","Source Han Sans SC","Microsoft YaHei",sans-serif';
async function render(browser, w, h, html){
  const ctx = await browser.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1});
  const page = await ctx.newPage();
  await page.goto(BASE + 'manifest.webmanifest');   // sama alkuperä fonteille ja kuville
  await page.setContent(html, {waitUntil: 'load'});
  await page.evaluate(() => document.fonts.ready);
  await wait(page, 300);
  const info = await page.evaluate(() => { const t = document.querySelector('.t'); if(!t) return null;
    const lh = parseFloat(getComputedStyle(t).lineHeight); return {lines: Math.round(t.getBoundingClientRect().height / lh)}; });
  const png = await page.screenshot({type: 'png'});
  // Pikselit takaisin kanvaasilta (luotettava RGBA-purku ilman omaa PNG-dekooderia).
  const b64 = png.toString('base64');
  const rgba = await page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = ''; const CH = 0x8000;
    for(let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return btoa(s);
  }, b64);
  await ctx.close();
  return {png: pngRGB(w, h, Buffer.from(rgba, 'base64')), info};
}
function composeHTML(S, lang, title, pro, shotB64){
  const font = lang === 'zh' ? ZH_FONT : 'Sora,sans-serif';
  const zone = S.top - S.titleTop - 64;   // otsikolle + PRO-merkille varattu korkeus
  return `<!doctype html><meta charset="utf-8"><style>${CSS_BASE}
  body{width:${S.w}px;height:${S.h}px;overflow:hidden;position:relative;
    background:radial-gradient(120% 60% at 50% 0%,#0F2147 0%,#070E20 62%)}
  .head{position:absolute;left:${S.side}px;right:${S.side}px;top:${S.titleTop}px;height:${zone}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(S.pro*0.55)}px}
  .t{font-family:${font};font-weight:600;font-size:${S.title}px;line-height:1.16;color:#F4F7FF;text-align:center;letter-spacing:-.01em;text-wrap:balance;max-width:100%}
  .pro{font-family:Sora,sans-serif;font-weight:700;font-size:${S.pro}px;line-height:1;letter-spacing:.08em;color:#070E20;background:#3DF2A0;padding:${Math.round(S.pro*.32)}px ${Math.round(S.pro*.62)}px;border-radius:${Math.round(S.pro*.5)}px}
  .shot{position:absolute;left:${S.side}px;top:${S.top}px;width:${S.w - 2*S.side}px;border-radius:${S.radius}px ${S.radius}px 0 0;overflow:hidden;
    box-shadow:0 0 0 2px rgba(163,175,203,.16),0 -10px 60px rgba(61,242,160,.08)}
  .shot img{display:block;width:100%}
  </style><div class="head"><div class="t">${title}</div>${pro ? '<div class="pro">PRO</div>' : ''}</div>
  <div class="shot"><img src="data:image/png;base64,${shotB64}"></div>`;
}
function featureHTML(){
  const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'design', 'icon', 'aurora_atlas_master.png')).toString('base64');
  return `<!doctype html><meta charset="utf-8"><style>${CSS_BASE}
  body{width:1024px;height:500px;overflow:hidden;position:relative;background:#070E20}
  .glow{position:absolute;inset:0;background:
    radial-gradient(60% 55% at 30% 18%,rgba(61,242,160,.34),transparent 70%),
    radial-gradient(45% 40% at 72% 8%,rgba(61,242,160,.20),transparent 70%),
    radial-gradient(40% 35% at 86% 30%,rgba(183,156,255,.14),transparent 70%),
    linear-gradient(180deg,#0B1630 0%,#070E20 75%)}
  .band{position:absolute;left:-10%;right:-10%;top:-30px;height:240px;filter:blur(28px);opacity:.55;
    background:linear-gradient(100deg,transparent 0%,rgba(61,242,160,.0) 10%,rgba(61,242,160,.55) 32%,rgba(30,143,104,.35) 52%,rgba(61,242,160,.45) 70%,transparent 92%);
    clip-path:path('M0 150 C 200 60, 380 190, 560 110 S 900 40, 1300 120 L 1300 230 C 900 160, 760 260, 560 210 S 200 160, 0 250 Z')}
  .stars{position:absolute;inset:0;background-image:radial-gradient(1.2px 1.2px at 12% 70%,#fff8,transparent),radial-gradient(1px 1px at 22% 52%,#fff6,transparent),
    radial-gradient(1.3px 1.3px at 64% 64%,#fff8,transparent),radial-gradient(1px 1px at 80% 78%,#fff6,transparent),radial-gradient(1.1px 1.1px at 90% 56%,#fff7,transparent),
    radial-gradient(1px 1px at 48% 82%,#fff5,transparent),radial-gradient(1px 1px at 36% 90%,#fff5,transparent)}
  .c{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:40px}
  .c img{width:184px;height:184px;border-radius:42px;box-shadow:0 14px 44px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.08)}
  h1{margin:0;font-family:Sora,sans-serif;font-weight:600;font-size:70px;line-height:1.05;color:#F4F7FF;letter-spacing:-.015em}
  p{margin:14px 0 0;font-family:Sora,sans-serif;font-weight:400;font-size:29px;color:#A3AFCB}
  </style><div class="glow"></div><div class="band"></div><div class="stars"></div>
  <div class="c"><img src="${icon}"><div><h1>Aurora Atlas</h1><p>Aurora forecast &amp; cloud map</p></div></div>`;
}

// ---------- Ajo ----------
const browser = await chromium.launch({executablePath: process.env.PW_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const report = [];
for(const lang of LANGS){
  for(const st of STORES){
    const S = STORE[st], dir = path.join(OUT, lang, st);
    fs.mkdirSync(dir, {recursive: true});
    for(let n = 0; n < SCENES.length; n++){
      if(ONLY && !ONLY.includes(n + 1)) continue;
      const ctx = await browser.newContext({viewport: {width: S.vw, height: S.vh}, deviceScaleFactor: S.dpr, isMobile: true, hasTouch: true,
        serviceWorkers: 'block', locale: LOCALES[lang], timezoneId: 'Europe/Helsinki', permissions: ['geolocation'], geolocation: {latitude: OWN.lat, longitude: OWN.lon}});
      await ctx.clock.install({time: NOW});
      await ctx.addInitScript(([l, places]) => {
        try{ localStorage.setItem('rv-lang', l); localStorage.setItem('rv-intro', '99'); localStorage.setItem('rv-clock', '24'); localStorage.setItem('rv-dist', 'km');
          localStorage.setItem('rv-places', JSON.stringify({v: 1, places: places.map(([name, lat, lon], i) => ({id: 'p' + i, name, lat, lon, createdAt: '2026-12-01T18:00:00Z', updatedAt: '2026-12-01T18:00:00Z'}))}));
        }catch(e){}
      }, [lang, PLACES]);
      if(n === 4) await ctx.addInitScript(places => {
        // Simuloitu FirebaseMessaging (kuten screenshots.mjs napautus-kysely): hälytykset päällä, Kilpisjärvi hälytyspaikkana.
        const lis = {};
        window.__pushEmit = (ev, data) => (lis[ev] || []).forEach(f => f(data));
        const push = {checkPermissions: async () => ({receive: 'granted'}), requestPermissions: async () => ({receive: 'granted'}),
          getToken: async () => ({token: 'x'}), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {},
          getDeliveredNotifications: async () => ({notifications: (window.__delivered || []).map(n => ({...n}))}),
          removeDeliveredNotifications: async () => {}, createChannel: async () => {},
          addListener: (ev, f) => { (lis[ev] = lis[ev] || []).push(f); return {remove(){}}; }};
        const pl = {v: 1, places: places.map(([name, lat, lon], i) => ({id: 'p' + i, name, lat, lon, createdAt: '2026-12-01T18:00:00Z', updatedAt: '2026-12-01T18:00:00Z'}))};
        localStorage.setItem('cap-pref:rv-places', JSON.stringify(pl));
        localStorage.setItem('cap-pref:rv-alerts', JSON.stringify({v: 1, on: true, own: false, places: ['p0']}));
        window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: () => false,
          registerPlugin: name => name === 'FirebaseMessaging' ? push : name !== 'Preferences' ? {} : {
            get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
            set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); },
            remove: async ({key}) => { localStorage.removeItem('cap-pref:' + key); }}};
      }, PLACES);
      if(OFFLINE_MAP) await ctx.addInitScript(() => {
        let ml; Object.defineProperty(window, 'maplibregl', {configurable: true, get(){ return ml; }, set(v){ ml = v; const O = v.Map;
          v.Map = class extends O { constructor(o){ super(Object.assign({localIdeographFontFamily: 'sans-serif'}, o));
            const p = () => { const gm = this.style && this.style.glyphManager; if(gm) gm._doesCharSupportLocalGlyph = () => true; }; p(); this.on('styledata', p); } }; }});
      });
      await ctx.route('**/*', route);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets: {top: 14, bottom: 0, left: 0, right: 0}}).catch(() => {});
      page.on('pageerror', e => console.warn('  JS-virhe: ' + e.message));
      await page.goto(BASE + 'index.html');
      await page.waitForFunction(() => document.getElementById('toast')?.classList.contains('hide'), null, {timeout: 40000}).catch(() => console.warn('  lataus kesken'));
      await page.evaluate(() => { document.body.classList.remove('osm-intro', 'osm-fade'); });
      await wait(page, 1500);
      try{ await SCENES[n](page); }catch(e){ console.warn(`  ! ${lang}/${st} kuva ${n + 1}: ${e.message.split('\n')[0]}`); }
      await page.evaluate(() => { document.body.classList.remove('osm-intro', 'osm-fade'); const m = $('msg'); if(m) m.hidden = true; });
      if(n === 4) await banner(page, lang);
      await wait(page, OFFLINE_MAP ? 600 : 2500);
      await audit(page, n, lang);
      // Kartta valmiiksi (tiilet ladattu), sitten kuva. Ohjelmistopiirto (swiftshader) on hidas -> pitkä aikaraja.
      await page.evaluate(() => new Promise(res => { if(!window.map || map.areTilesLoaded()) return res(); map.once('idle', res); setTimeout(res, 20000); })).catch(() => {});
      let shot = null;
      for(let k = 0; k < 2 && !shot; k++) shot = await page.screenshot({type: 'png', timeout: 120000}).catch(e => { console.warn(`  ! ${lang}/${st} kuva ${n + 1}: ${e.message.split('\n')[0]}`); return null; });
      await ctx.close();
      if(!shot) continue;
      const {png, info} = await render(browser, S.w, S.h, composeHTML(S, lang, TITLES[lang][n], PRO[n], shot.toString('base64')));
      if(info && info.lines > 2) console.warn(`  ! ${lang}/${st} otsikko ${n + 1} on ${info.lines} rivillä: ${TITLES[lang][n]}`);
      const file = path.join(dir, `${String(n + 1).padStart(2, '0')}-${SLUGS[n]}.png`);
      fs.writeFileSync(file, png);
      report.push({lang, st, n: n + 1, lines: info && info.lines, file: path.relative(ROOT, file)});
      console.log(`  ${path.relative(ROOT, file)} (${S.w} × ${S.h}, otsikko ${info && info.lines} riviä)`);
    }
  }
}
// Ominaisuuskuva vain --feature-valinnalla: käytössä oleva kuva on Pekan tekemä (ChatGPT-maisema + kuvake + Sora, päätös 104),
// tämä on vanha luonnos eikä saa korvata sitä vahingossa.
if(args.feature && LANGS.includes('en')){
  const dir = path.join(OUT, 'en', 'play'); fs.mkdirSync(dir, {recursive: true});
  const {png} = await render(browser, 1024, 500, featureHTML());
  fs.writeFileSync(path.join(dir, 'feature-graphic.png'), png);
  console.log('  design/store/en/play/feature-graphic.png (1024 × 500)');
}
await browser.close();
server.close();
console.log(`\n${report.length} kuvaa${OFFLINE_MAP ? ' (pohjakartta ilman verkkoa: vain asettelun tarkistus)' : ''}.`);
