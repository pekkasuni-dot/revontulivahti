// Synteettinen data --offline-tilaan (ympäristöt ilman verkkoa, esim. Claude-
// kehitysympäristö). Tarkoitus on näyttää KÄYTTÖLIITTYMÄN asettelu, ei oikeaa
// säätä: pilvimassa Pohjanlahdella, tasainen länsituuli, revontuliovaali ~69 °N,
// avaruussää ja Kp. Pohjakartta on tyhjä tausta + maiden nimipisteet
// (geojson-vt + vt-pbf tulevat maplibre-gl:n riippuvuuksina).
import { createRequire } from 'node:module';
import zlib from 'node:zlib';
// Simuloitu kello (--time): kaikki fixtuurit lasketaan tästä hetkestä.
let NOW_OVERRIDE = null;
export function setNow(t){ NOW_OVERRIDE = t; }
const nowMs = () => NOW_OVERRIDE ?? Date.now();
const require = createRequire(import.meta.url);

export function cloudsFixture(){
  const now = nowMs();
  const init = Math.floor(now / 10800e3) * 10800e3 - 3 * 3600e3;
  const lat0 = 55, lon0 = -30, d = 0.25, nlat = 121, nlon = 361, steps = 17;   // 55-85 N (model_areas.py)
  const vals = [];
  for(let s = 0; s < steps; s++) for(let i = 0; i < nlat; i++) for(let j = 0; j < nlon; j++){
    const lat = lat0 + i*d, lon = lon0 + j*d;
    const blob = Math.exp(-(((lon-(19+s*0.6))/4)**2 + ((lat-64)/1.8)**2));
    const clearOulu = Math.exp(-(((lon-25.5)/2.5)**2 + ((lat-65)/1.2)**2));
    const v = 100*blob + 35*Math.max(0, Math.sin(lon/3 + lat/2 + s/3)) - 60*clearOulu;
    vals.push(Math.max(0, Math.min(100, Math.round(v))));
  }
  return {generated: now, source: 'offline-test', lat0, lat1: lat0+(nlat-1)*d, lon0, lon1: lon0+(nlon-1)*d,
    nlat, nlon, dlat: d, dlon: d, times: Array.from({length: steps}, (_, s) => init + s*3*3600e3), vals};
}

// ECMWF askeltiedostot (2026-10-22): meta + yksi tiedosto per aika-askel.
export function cloudsMeta(c){ const {vals, ...m} = c; return {...m, run: c.times[0], hasLayers: false, stepCount: c.times.length}; }
export function cloudsStep(c, i){ const N = c.nlat*c.nlon; return {vals: c.vals.slice(i*N, (i+1)*N)}; }
// Aluetiedosto (päätös 187): sama leikkaus kuin scripts/cloud_tiles.py (MARGIN 2), rivit askel kerrallaan.
export function cloudsTile(c, size, r, k){
  const span = (n, d, s, i) => [Math.max(0, Math.floor(i*s/d + 1e-9) - 1), Math.min(n, Math.floor((i + 1)*s/d + 1e-9) + 3)];
  const [i0, i1] = span(c.nlat, c.dlat, size, r), [j0, j1] = span(c.nlon, c.dlon, size, k), n = c.times.length, N = c.nlat*c.nlon, out = [];
  for(let s = 0; s < n; s++) for(let i = i0; i < i1; i++) for(let j = j0; j < j1; j++) out.push(c.vals[s*N + i*c.nlon + j]);
  return {t0: c.times[0], i0, j0, nlat: i1 - i0, nlon: j1 - j0, n, vals: pngGray(j1 - j0, n*(i1 - i0), out).toString('base64')};
}
// Pilvikerrokset (2026-10-24): HARMONIE/ICON-EU -metassa layerFiles, kerrokset
// omissa tiedostoissaan. Synteettiset kentät: matalat = kokonaispilvisyyden
// länsiosa, keskikorkeat = vyö, yläpilvet = laaja harso idempänä.
export function cloudsMetaLayers(c){ return {...cloudsMeta(c), hasLayers: true, layerFiles: true}; }
export function cloudsLayerStep(c, i){
  const N = c.nlat*c.nlon, low = [], mid = [], high = [];
  for(let k = 0; k < N; k++){
    const lat = c.lat0 + Math.floor(k / c.nlon)*c.dlat, lon = c.lon0 + (k % c.nlon)*c.dlon, v = c.vals[i*N + k];
    low.push(lon < 22 ? v : Math.round(v*0.2));
    mid.push(Math.round(80*Math.exp(-(((lat-62-i*0.1)/1.5)**2))));
    high.push(Math.max(0, Math.min(100, Math.round(90*Math.exp(-(((lon-27-i*0.4)/6)**2 + ((lat-66)/3)**2)) + 20*Math.sin(lon/2 - lat/3)))));
  }
  return {t0: c.times[0], valsLow: low, valsMid: mid, valsHigh: high};
}

// Sumu (2026-10-25): HARMONIE/ICON-EU -metassa fogFiles, tiedostossa vis = näkyvyys / 50 m
// (0-100, 100 = yli 5 km). Synteettinen: sumu Pohjanlahdella, utua ympärillä ja Laatokalla.
export function cloudsMetaFog(c){ return {...cloudsMetaLayers(c), fogFiles: true}; }
export function cloudsFogStep(c, i){
  const N = c.nlat*c.nlon, vis = [];
  for(let k = 0; k < N; k++){
    const lat = c.lat0 + Math.floor(k / c.nlon)*c.dlat, lon = c.lon0 + (k % c.nlon)*c.dlon;
    const f = Math.max(Math.exp(-(((lon-21.2-i*0.1)/1.6)**2 + ((lat-63.4)/0.9)**2)), 0.6*Math.exp(-(((lon-31.5)/1.3)**2 + ((lat-61)/0.7)**2)));
    vis.push(Math.max(0, Math.min(100, Math.round(100 - 115*f))));
  }
  return {t0: c.times[0], vis};
}

// Mallien alueet (scripts/model_areas.py; ICON-EU:n pituusasteet DWD:n
// natiivialue). --model=icon_eu/harmonie rajaa testidatan näihin.
export const MODEL_BOX = {
  ecmwf:    {lat0: 55, lat1: 85,   lon0: -30,   lon1: 60},
  icon_eu:  {lat0: 55, lat1: 70.5, lon0: -23.5, lon1: 62.5},
  harmonie: {lat0: 55, lat1: 73.5, lon0: -1,    lon1: 35},
  edited:   {lat0: 58, lat1: 72.6, lon0: 4,     lon1: 36},   // meteorologien ennuste (data EDITED_FX)
  gfs:      {lat0: 55, lat1: 85,   lon0: -30,   lon1: 60},   // GFS (1.1, V11): sama alue kuin ECMWF
};
// Rajaa pilvitestidatan (0,25° ECMWF-hila) mallin alueelle.
export function cropClouds(c, box){
  const i0 = Math.round((box.lat0 - c.lat0) / c.dlat), i1 = Math.round((box.lat1 - c.lat0) / c.dlat);
  const j0 = Math.round((box.lon0 - c.lon0) / c.dlon), j1 = Math.round((box.lon1 - c.lon0) / c.dlon);
  const nlat = i1 - i0 + 1, nlon = j1 - j0 + 1, N = c.nlat*c.nlon, vals = [];
  for(let s = 0; s < c.times.length; s++) for(let i = i0; i <= i1; i++) for(let j = j0; j <= j1; j++) vals.push(c.vals[s*N + i*c.nlon + j]);
  return {...c, lat0: c.lat0 + i0*c.dlat, lat1: c.lat0 + i1*c.dlat, lon0: c.lon0 + j0*c.dlon, lon1: c.lon0 + j1*c.dlon, nlat, nlon, vals};
}

export function windFixture(times, box){
  if(box){   // mallin alue, 0,5° hila
    const d = 0.5, nlat = Math.round((box.lat1 - box.lat0)/d) + 1, nlon = Math.round((box.lon1 - box.lon0)/d) + 1, N = nlat*nlon, steps = times.length;
    const u = Buffer.alloc(N*steps), v = Buffer.alloc(N*steps);
    for(let k = 0; k < N*steps; k++){ const i = Math.floor((k % N) / nlon); u[k] = 128 + 20 + (i % 9) * 3; v[k] = 128 + ((k % nlon) % 11) * 2 - 10; }
    return {lat0: box.lat0, lat1: box.lat0 + (nlat-1)*d, lon0: box.lon0, lon1: box.lon0 + (nlon-1)*d, nlat, nlon, dlat: d, dlon: d, times, vmin: -80, vmax: 80,
      u: u.toString('base64'), v: v.toString('base64')};
  }
  const nlat = 21, nlon = 91, N = nlat*nlon, steps = times.length;
  const u = Buffer.alloc(N*steps), v = Buffer.alloc(N*steps);
  for(let k = 0; k < N*steps; k++){
    const i = Math.floor((k % N) / nlon);
    u[k] = 128 + 30 + (i % 5) * 4; v[k] = 128 + ((k % nlon) % 7) * 3 - 9;
  }
  return {lat0: 55, lat1: 75, lon0: -30, lon1: 60, nlat, nlon, dlat: 1, dlon: 1, times, vmin: -80, vmax: 80,
    u: u.toString('base64'), v: v.toString('base64')};
}

export function ovationFixture(){
  const coords = [];
  for(let lon = 0; lon < 360; lon++) for(let lat = -90; lat <= 90; lat++){
    const p = lat > 0 ? 38*Math.exp(-(((lat-69)/1.6)**2)) : 0;
    coords.push([lon, lat, Math.round(p)]);
  }
  const iso = t => new Date(t).toISOString().slice(0, 19) + 'Z';
  return {'Observation Time': iso(nowMs()), 'Forecast Time': iso(nowMs() + 40*60e3), coordinates: coords};
}

const iso = t => new Date(t).toISOString().slice(0, 19).replace('T', ' ') + '.000';
// Avaruussää: 24 h minuuttidataa (kuten NOAA:n rtsw_*_1m.json) ja mittauskatko
// 2 h 40 min ... 2 h 15 min sitten (näkyy kaavioissa katkona).
const SW_GAP = [160, 135];   // minuuttia sitten (alku, loppu)
const inGap = k => k <= SW_GAP[0] && k > SW_GAP[1];
export function magFixture(){
  const rows = [], end = Math.floor(nowMs() / 60e3) * 60e3 - 60e3;
  for(let k = 1440; k >= 0; k--){
    if(inGap(k)) continue;
    const bt = 6.5 + 2*Math.sin(k/170) + 0.6*Math.sin(k/13);
    const bz = k <= 32 ? -6.4 + 0.8*Math.sin(k/3) : Math.max(-bt, Math.min(bt, 2.1*Math.sin(k/55) + 1.2*Math.sin(k/9) - 0.4));
    rows.push({time_tag: iso(end - k*60e3), active: true, source: 'SOLAR1', bt: +bt.toFixed(2), bx_gsm: 1, by_gsm: 2, bz_gsm: +bz.toFixed(2)});
  }
  return rows.reverse();
}
export function solarWindFixture(){
  const rows = [], end = Math.floor(nowMs() / 60e3) * 60e3 - 60e3;
  for(let k = 1440; k >= 0; k--){
    if(inGap(k)) continue;
    rows.push({time_tag: iso(end - k*60e3), active: true, source: 'SOLAR1',
      proton_speed: +(470 - 60*Math.cos(k/300) + 8*Math.sin(k/7)).toFixed(1),
      proton_density: +(3.2 + 1.4*Math.sin(k/120) + 0.5*Math.sin(k/11)).toFixed(2), proton_temperature: 1e5});
  }
  return rows.reverse();
}
// NOAA products/geospace/propagated-solar-wind-1-hour.json: viimeinen tunti,
// propagated_time_tag = saapumisaika Maahan (tässä +52 min).
export function propagatedFixture(){
  const end = Math.floor(nowMs() / 60e3) * 60e3 - 60e3, z = t => new Date(t).toISOString().slice(0, 19) + 'Z';
  const rows = [['time_tag', 'speed', 'density', 'temperature', 'bx', 'by', 'bz', 'bt', 'vx', 'vy', 'vz', 'propagated_time_tag']];
  for(let k = 54; k >= 0; k--){ const t = end - k*60e3; rows.push([z(t), 470, 3, 1e5, 1, 2, -3, 6, -470, 0, 0, z(t + 52*60e3)]); }
  return rows;
}
export function hemiPowerFixture(){
  // Kuten NOAA:n tiedosto: vain kuluva UTC-vuorokausi (alkaa 00.00 UTC).
  const f = t => new Date(t).toISOString().slice(0, 16).replace('T', '_');
  let txt = '#Aurora Hemispheric Power Tabular Values\n# Observation        Forecast            North    South\n';
  const end = Math.floor(nowMs() / 300e3) * 300e3, day0 = Math.floor(end / 86400e3) * 86400e3;
  for(let t = day0; t <= end; t += 300e3){ const k = (end - t) / 300e3; txt += `${f(t)}    ${f(t + 52*60e3)}    ${Math.round(24 + 14*Math.sin(k/30) + (k < 12 ? 10 : 0))}    18\n`; }
  return txt;
}
// Kp: mitattu 7 vrk (noaa-planetary-k-index.json) + ennustetiedosto
// (observed/estimated/predicted, kuten NOAA:n uusi muoto).
const KP_SERIES = i => Math.max(0, Math.min(9, Math.round((2.3 + 1.8*Math.sin(i/4.5) + (i % 3 === 0 ? 0.33 : 0)) * 3) / 3));
export function kpFixture(){
  const H = 3600e3, cur = Math.floor(nowMs() / (3*H)) * 3*H, rows = [];
  for(let i = 56; i >= 2; i--) rows.push({time_tag: iso(cur - i*3*H).slice(0, 19).replace(' ', 'T'), Kp: +KP_SERIES(56 - i).toFixed(2), a_running: 10, station_count: 8});
  return rows;
}
export function kpForecastFixture(){
  const H = 3600e3, cur = Math.floor(nowMs() / (3*H)) * 3*H, rows = [];
  // KP_FC_H (env, oletus 72): ennusteen pituus tunteina -> lyhyellä arvolla testataan 27 vrk:n varalähdettä (päätös 100).
  // KP_FC_H=noaa: kuten NOAA:n 3 vrk:n ennuste 29.11.: viimeinen jakso alkaa 3. päivän 00 UTC (7 vrk:n 3. yö katkesi klo 05).
  const d3 = Date.UTC(new Date(nowMs()).getUTCFullYear(), new Date(nowMs()).getUTCMonth(), new Date(nowMs()).getUTCDate() + 3);
  const ahead = process.env.KP_FC_H === 'noaa' ? Math.round((d3 - cur) / (3*H)) : Math.round((+process.env.KP_FC_H || 72) / 3);
  for(let i = 56; i >= -ahead; i--){
    const kind = i >= 2 ? 'observed' : i >= 0 ? 'estimated' : 'predicted';   // päättynyt + kuluva jakso = arvio
    rows.push({time_tag: iso(cur - i*3*H).slice(0, 19).replace(' ', 'T'), kp: +KP_SERIES(56 - i).toFixed(2), observed: kind, noaa_scale: null});
  }
  return rows;
}

// 7 vrk (2026-10): ECMWF-ruutu data/e7d-<r>-<c>.json (ks. scripts/fetch-ecmwf-7d.py).
// Pilvisyys vaihtelee öittäin (CLOUD_BY_NIGHT), lämpötila ja tuuli vuorokausirytmissä.
const CLOUD_BY_NIGHT = [70, 15, 50, 20, 60, 30, 85, 40];
export function e7dFixture(r, c){
  const H = 3600e3, now = nowMs(), run = Math.floor(now / (12*H)) * 12*H - 12*H;
  const steps = [...Array.from({length: 49}, (_, i) => i*3), ...Array.from({length: 12}, (_, i) => 150 + i*6)];
  const n = 11, N = n*n, S = steps.length, tcc = Buffer.alloc(S*N), t2m = Buffer.alloc(S*N), ws = Buffer.alloc(S*N);
  steps.forEach((h, s) => {
    const t = run + h*H, night = Math.floor((t - now + 12*H) / (24*H)), hr = new Date(t).getUTCHours();
    tcc.fill(CLOUD_BY_NIGHT[((night % 8) + 8) % 8], s*N, (s+1)*N);
    t2m.fill(Math.round((-4 + 5*Math.cos((hr - 13)/24*2*Math.PI) + 60) * 2), s*N, (s+1)*N);
    ws.fill(Math.round((4 + (night % 4)*1.5) * 4), s*N, (s+1)*N);
  });
  // Yhdistetty ennuste (päätös 185): +36 h alkaen, ECMWF:stä poikkeava arvo (+7), 4 mallia 120 h asti, sitten 3
  const medFrom = steps.findIndex(h => run + h*H >= now + 36*H), med = Buffer.from(tcc.subarray(medFrom*N).map(v => v + 7));
  const medN = steps.slice(medFrom).map(h => h <= 120 ? 4 : 3);
  // Mallien oma jatko (päätös 186): ECMWF:stä poikkeavat arvot, ICON-EU 120 h asti
  const own = (d, end) => ({from: medFrom, tcc: Buffer.from(tcc.subarray(medFrom*N, steps.filter(h => h <= end).length*N).map(v => v + d)).toString('base64')});
  const models = {gfs: own(3, 999), edited: own(5, 999), icon_eu: own(9, 120)};
  return JSON.stringify({models, medFrom, medN, med: med.toString('base64'), run, generated: now, source: 'offline-test', lat0: 55 + r*2.5, lon0: -30 + c*2.5, d: 0.25, n,
    times: steps.map(h => run + h*H), t2mOff: 60, t2mScale: 2, wsScale: 4,
    tcc: tcc.toString('base64'), t2m: t2m.toString('base64'), ws: ws.toString('base64')});
}
// NOAA 27 vrk:n ennuste (text/27-day-outlook.txt), vuorokauden suurin Kp.
export function kp27Fixture(){
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], KP = [5, 5, 4, 3, 2, 4, 3, 3], d0 = new Date(nowMs());
  let txt = ':Product: 27-day Space Weather Outlook Table 27DO.txt\n#   UTC      Radio Flux   Planetary   Largest\n#  Date       10.7 cm      A Index    Kp Index\n';
  for(let i = 0; i < 27; i++){
    const d = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate() + i));
    txt += `${d.getUTCFullYear()} ${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}     100          10          ${KP[i % KP.length]}\n`;
  }
  return txt;
}

// Maiden nimipisteet OpenMapTiles-skeeman place-tasona.
const COUNTRIES = [
  ['Finland','Suomi',26,64.5],['Sweden','Ruotsi',16,62.5],['Norway','Norja',9,61.5],['Denmark','Tanska',9.5,56],
  ['Estonia','Viro',25.5,58.7],['Latvia','Latvia',25,56.9],['Lithuania','Liettua',24,55.3],['Poland','Puola',19.5,52],
  ['Germany','Saksa',10.5,51],['United Kingdom','Yhdistynyt kuningaskunta',-2,53.5],['Iceland','Islanti',-18.5,64.9],
  ['Russia','Venäjä',60,60],['Belarus','Valko-Venäjä',28,53.6],
];
let tileIndex = null;
export function placeTile(z, x, y){
  if(!tileIndex){
    const geojsonvt = require('geojson-vt');
    tileIndex = geojsonvt({type: 'FeatureCollection', features: COUNTRIES.map(([en, fi, lon, lat], i) => ({type: 'Feature',
      properties: {class: 'country', rank: 1 + (i % 3), name: en, 'name:en': en, 'name:fi': fi},
      geometry: {type: 'Point', coordinates: [lon, lat]}}))}, {maxZoom: 14, indexMaxZoom: 4, buffer: 64});
  }
  const t = tileIndex.getTile(z, x, y);
  if(!t) return null;
  const vtpbf = require('vt-pbf');
  return Buffer.from(vtpbf.fromGeojsonVt({place: t}, {version: 2}));
}

// Editoitu ennuste (2026-10-26, FMI pal_skandinavia): meta + PNG-askeleet, 255 = ei dataa.
// Synteettinen: selkeä alue Oulun ympärillä, pilvivyö etelässä; luoteiskulma puuttuu
// (kuten oikean mallin vino alue). Tunnin askeleet edellisestä tasatunnista 19 h eteen.
function pngGray(w, h, bytes){
  const zlib = require('node:zlib');
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = buf => { let c = -1; for(const b of buf) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  const raw = Buffer.alloc((w + 1) * h);
  for(let y = 0; y < h; y++){ raw[y*(w+1)] = 0; for(let x = 0; x < w; x++) raw[y*(w+1)+1+x] = bytes[y*w+x]; }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
export function editedFixture(){
  const now = nowMs(), run = Math.floor(now / 3600e3) * 3600e3 - 3600e3 + 40*60e3;
  const t0 = Math.floor(now / 3600e3) * 3600e3 - 3600e3;
  const lat0 = 58, lon0 = 4, d = 0.1, nlat = 147, nlon = 321, steps = 32;   // 30 h (2026-10-27)
  const meta = {generated: now, model: 'edited', producer: 'pal_skandinavia', run, lat0, lat1: lat0 + (nlat-1)*d,
    lon0, lon1: lon0 + (nlon-1)*d, nlat, nlon, dlat: d, dlon: d, missing: 255, hasLayers: false, layerFiles: false, fogFiles: false, windFiles: true,
    times: Array.from({length: steps}, (_, s) => t0 + s*3600e3), stepCount: steps};
  const step = s => { const b = new Uint8Array(nlat*nlon);
    for(let i = 0; i < nlat; i++) for(let j = 0; j < nlon; j++){
      const lat = lat0 + i*d, lon = lon0 + j*d;
      if(lat - 58 > (lon - 4) * 0.9 + 6) { b[i*nlon+j] = 255; continue; }   // luoteiskulma puuttuu
      const clear = Math.exp(-(((lon-25.5)/3)**2 + ((lat-65)/1.5)**2));
      const band = Math.exp(-(((lat-(61.5+s*0.05))/1.2)**2));
      b[i*nlon+j] = Math.max(0, Math.min(100, Math.round(25 + 70*band - 25*clear + 10*Math.sin(lon/2 + s/4))));
    }
    return {t0: run, vals: pngGray(nlon, nlat, b)}; };
  return {meta, step};
}
// Satelliittitaso (2026-10-25): synteettinen EUMETView-vastaus. GetCapabilities = aikaulottuvuus,
// GetMap = PNG kuten oikea palvelu (IR harmaasävy, kylmä vaalea; pilvimaski valkoinen/vihreä/sininen).
export function satCaps(){
  const now = nowMs(), end10 = new Date(Math.floor((now - 25*60e3) / 600e3) * 600e3).toISOString(),
    end15 = new Date(Math.floor((now - 25*60e3) / 900e3) * 900e3).toISOString();
  return `<WMS_Capabilities><Layer><Layer queryable="1"><Name>mtg_fd:ir105_hrfi</Name><Title>IR</Title>
<Dimension name="time" default="current" units="ISO8601">2024-09-23T00:00:00.000Z/${end10}/PT10M</Dimension></Layer>
<Layer queryable="1"><Name>msg_fes:clm</Name><Title>CLM</Title>
<Dimension name="time" default="current" units="ISO8601">2020-09-01T00:00:00.000Z/${end15}/PT15M</Dimension></Layer>
<Layer queryable="1"><Name>mtg_fd:rgb_fog</Name><Title>Fog / Low Clouds RGB</Title>
<Dimension name="time" default="current" units="ISO8601">2024-09-23T00:00:00.000Z/${end10}/PT10M</Dimension></Layer></Layer></WMS_Capabilities>`;
}
function png(w, h, rgba){
  const raw = Buffer.alloc((w*4 + 1) * h);
  for(let y = 0; y < h; y++){ raw[y*(w*4+1)] = 0; rgba.copy(raw, y*(w*4+1) + 1, y*w*4, (y+1)*w*4); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export function satPng(url){
  const q = new URL(url).searchParams, w = +q.get('width') || 512, h = +q.get('height') || 512;
  const [x0, y0, x1, y1] = q.get('bbox').split(',').map(Number), mask = /clm/.test(q.get('layers')), rgb = /rgb_fog/.test(q.get('layers'));
  const tShift = ((Date.parse(q.get('time')) || 0) / 3600e3) % 24;   // pilvet liikkuvat ajan mukana
  const out = Buffer.alloc(w*h*4), R = 6378137;
  for(let j = 0; j < h; j++){
    const lat = (2*Math.atan(Math.exp((y1 - (j+0.5)/h*(y1-y0))/R)) - Math.PI/2) * 180/Math.PI;
    for(let i = 0; i < w; i++){
      const lon = (x0 + (i+0.5)/w*(x1-x0)) / R * 180/Math.PI;
      const c = Math.max(Math.exp(-(((lon-16-tShift*0.8)/5)**2 + ((lat-66)/2.2)**2)),
        0.8*Math.exp(-(((lon-28)/3)**2 + ((lat-69.5)/1.2)**2)), 0.6*Math.exp(-(((lon-8)/6)**2 + ((lat-60)/2)**2)));
      const k = (j*w + i) * 4;
      if(rgb){
        // Night Microphysics -tyyliset värit: korkea pilvi punertava/tumma, matala pilvi vihertävä, selkeä sinivioletti.
        const low = 0.7*Math.exp(-(((lon-24)/4)**2 + ((lat-62.5)/1.2)**2));
        const [r, g, b] = c > 0.45 ? [150, 40, 50] : low > 0.3 ? [120, 200, 170] : [70, 60, 130];
        out[k] = r; out[k+1] = g; out[k+2] = b; out[k+3] = 255;
      } else if(mask){
        const sea = lon < 10 && lat > 62 || lon < 20 && lat < 59;
        const [r, g, b] = c > 0.35 ? [255, 255, 255] : sea ? [0, 0, 255] : [0, 192, 0];
        out[k] = r; out[k+1] = g; out[k+2] = b; out[k+3] = 255;
      } else {
        const v = Math.round(95 + 120*c); out[k] = out[k+1] = out[k+2] = v; out[k+3] = 255;
      }
    }
  }
  return png(w, h, out);
}

// Vaihe 4 (23.11.2026, Julkaisutarkistus 2 kohdat 2.8/2.15/2.16): HARMONIE oikean kokoisena (412 × 801 pistettä, 31 tuntiaskelta,
// PNG-kentät kuten oikeassa datassa, kerrokset, sumu ja tuuli 206 × 401) muisti- ja askelmittaukseen (--mitta).
// Kentät sileitä liikkuvia kuvioita -> PNG pakkautuu suunnilleen kuten oikea sääkenttä. Askeleet muistiin, kun tehty.
export function bigHarmonie(){
  const now = nowMs(), run = Math.floor(now / (3*3600e3)) * 3*3600e3 - 3*3600e3;
  const lat0 = 55, lon0 = -1, d = 0.045, nlat = 412, nlon = 801, steps = 31, N = nlat*nlon;
  const geo = {lat0, lat1: +(lat0 + (nlat-1)*d).toFixed(4), lon0, lon1: +(lon0 + (nlon-1)*d).toFixed(4), nlat, nlon, dlat: d, dlon: d};
  const times = Array.from({length: steps}, (_, s) => run + s*3600e3);
  const meta = {generated: now, model: 'harmonie', run: new Date(run).toISOString(), ...geo, times, stepCount: steps,
    hasLayers: true, layerFiles: true, fogFiles: true};
  const memo = new Map();
  const field = (kind, s) => {
    const k = kind + s; if(memo.has(k)) return memo.get(k);
    const b = new Uint8Array(N);
    for(let i = 0; i < nlat; i++) for(let j = 0; j < nlon; j++){
      const lat = lat0 + i*d, lon = lon0 + j*d;
      const base = 50 + 45*Math.sin(lon/3 + s/5 + kind.length) * Math.cos(lat/2 - s/7);
      let v = base;
      if(kind === 'low') v = base * (lon < 20 ? 1 : 0.3);
      if(kind === 'mid') v = 80*Math.exp(-(((lat-62-s*0.1)/1.5)**2));
      if(kind === 'high') v = 90*Math.exp(-(((lon-20-s*0.4)/6)**2 + ((lat-66)/3)**2));
      if(kind === 'vis') v = 100 - 115*Math.exp(-(((lon-21.2-s*0.1)/1.6)**2 + ((lat-63.4)/0.9)**2));
      b[i*nlon+j] = Math.max(0, Math.min(100, Math.round(v)));
    }
    const png = pngGray(nlon, nlat, b); memo.set(k, png); return png;
  };
  const t0 = run;   // HARMONIE: t0 = ajo (t0Kind 'run')
  const step = s => ({t0, t0Kind: 'run', vals: field('tot', s)});
  const layers = s => ({t0, t0Kind: 'run', valsLow: field('low', s), valsMid: field('mid', s), valsHigh: field('high', s)});
  const fog = s => ({t0, t0Kind: 'run', vis: field('vis', s)});
  const wd = 0.09, wnlat = 206, wnlon = 401, WN = wnlat*wnlon;
  const windMeta = {lat0, lat1: +(lat0 + (wnlat-1)*wd).toFixed(4), lon0, lon1: +(lon0 + (wnlon-1)*wd).toFixed(4), nlat: wnlat, nlon: wnlon,
    dlat: wd, dlon: wd, times, vmin: -80, vmax: 80, run: meta.run, stepCount: steps};
  const windStep = s => { const u = Buffer.alloc(WN), v = Buffer.alloc(WN);
    for(let k = 0; k < WN; k++){ const i = Math.floor(k / wnlon), j = k % wnlon; u[k] = 128 + Math.round(30*Math.sin(j/40 + s/6)); v[k] = 128 + Math.round(25*Math.cos(i/30 - s/8)); }
    return {t0: run, u: u.toString('base64'), v: v.toString('base64')}; };   // tuulella ei runKeytä -> t0 = 1. aika-askel
  return {meta, step, layers, fog, windMeta, windStep};
}

// Aurora Atlas Guide (30.11.2026): SYNTEETTISET kohdepaikat Rovaniemen ympärille (ei oikeaa aineistoa; kentät kuten
// GeoPackagen tasossa ehdokaspaikat_v2). Tasainen ruudukko ~3 km välein + muutama nimetty pysähdyspaikka.
// Koko Lapin kokoinen synteettinen tiedosto (n. 60 000 paikkaa, 1,7 km välein 65,8–70 N / 21–30 E) laskenta-ajan mittaukseen.
export function guidePlacesBig(){
  const f = [];
  let k = 0;
  for(let lat = 65.8; lat < 70; lat += 0.0157) for(let lon = 21; lon < 30; lon += 0.04, k++)
    f.push({type: 'Feature', geometry: {type: 'Point', coordinates: [+lon.toFixed(5), +lat.toFixed(5)]}, properties: {pisteet: 20 + (k * 37) % 70, lahde: 'aukean reuna', nimi: '',
      sektori_deg: 120 + (k * 11) % 60, sektori_suunta: (k * 23) % 61 + (k % 2 ? 0 : 300), aukea: k % 3 ? 'avosuo' : 'vesistö', tie_m: (k * 17) % 300,
      tieyhteys: k % 4 ? 'Yksityistie tai metsäautotie – aurauksesta ei tietoa' : 'Talvihoidettu tie', talvitie: k % 4 ? 0 : 1, laavu_m: 3000, pysakointi_m: 3000, asunto_m: 2000, katuvaloalue: 0, kajo: 1, kajo_vahennys: 0}});
  return JSON.stringify({type: 'FeatureCollection', name: 'kohdepaikat_lappi_synteettinen', features: f});
}
export function guidePlacesFixture(){
  const f = [], pt = (lat, lon, p) => f.push({type: 'Feature', geometry: {type: 'Point', coordinates: [+lon.toFixed(5), +lat.toFixed(5)]}, properties: p});
  let k = 0;
  for(let i = -14; i <= 14; i++) for(let j = -14; j <= 14; j++, k++){
    if((i * 7 + j * 13) % 5 === 0) continue;
    pt(66.5 + i * 0.027, 25.73 + j * 0.068, {pisteet: 40 + (k * 37) % 55, lahde: 'aukean reuna', nimi: '', sektori_deg: 60 + (k * 11) % 120, aukea: k % 3 ? 'avosuo' : 'pelto',
      tie_m: (k * 17) % 300, tieyhteys: k % 4 ? 'Talvihoidettu tie' : 'Yksityistie tai metsäautotie – aurauksesta ei tietoa', laavu_m: k % 9 ? 3000 : 120 + (k * 7) % 600,
      pysakointi_m: k % 6 ? 3000 : (k * 5) % 140, katuvaloalue: k % 11 === 0 ? 1 : 0, kajo_vahennys: k % 17,
      talvitie: k % 4 ? 1 : 0,   // v3 (päätös 144): joka neljäs paikka ilman talvihoidettua tietä
      ...(k % 3 ? {sektori_suunta: (k * 23) % 121 - 60} : {})});   // sektori_suunta puuttuu osalta (kuten 1. testitiedostosta kokonaan)
  }
  pt(66.83, 25.95, {pisteet: 88, lahde: 'levähdysalue', nimi: 'Vikajärven levähdysalue', sektori_deg: 140, sektori_suunta: 340, aukea: '-', tie_m: 20, tieyhteys: 'Talvihoidettu tie', talvitie: 1, laavu_m: 80, pysakointi_m: 10, katuvaloalue: 1, kajo_vahennys: 2});
  pt(66.62, 26.40, {pisteet: 76, lahde: 'laavu', nimi: 'Olkkajärven laavu', sektori_deg: 95, sektori_suunta: 30, aukea: 'vesistö', tie_m: 240, tieyhteys: 'Yksityistie tai metsäautotie – aurauksesta ei tietoa', talvitie: 0, laavu_m: 40, pysakointi_m: 220, katuvaloalue: 0, kajo_vahennys: 4});
  return JSON.stringify({type: 'FeatureCollection', name: 'ehdokaspaikat_v2', features: f});
}
// ── Näkyvyystyökalu (päätös 149): synteettinen maasto ja puusto WCS-vastauksena (pakkaamaton GeoTIFF, yksi nauha) ──
// Kohtaukset: 'avoin' (leveä avoin sektori), 'rajallinen' (alle 120° -> huomautus), 'siirto' (puurivi vieressä -> siirtoehdotus).
function geoTiff(w, h, type, vals, e0, n1, px){
  const f32 = type === 'f32', bytes = f32 ? 4 : 2, img = Buffer.alloc(w * h * bytes);
  for(let i = 0; i < w * h; i++) f32 ? img.writeFloatLE(vals[i], i * 4) : img.writeUInt16LE(vals[i], i * 2);
  const nd = (f32 ? '-9999' : '32767') + '\0';
  const E = [[256, 3, [w]], [257, 3, [h]], [258, 3, [bytes * 8]], [259, 3, [1]], [273, 4, [0]], [277, 3, [1]], [278, 3, [h]], [279, 4, [img.length]],
    [339, 3, [f32 ? 3 : 1]], [33550, 12, [px, px, 0]], [33922, 12, [0, 0, 0, e0, n1, 0]], [42113, 2, [...nd].map(c => c.charCodeAt(0))]];
  const SZ = {2: 1, 3: 2, 4: 4, 12: 8}, head = 8, ifd = 2 + E.length * 12 + 4;
  let ext = head + ifd; const off = E.map(([, t, v]) => { const s = SZ[t] * v.length; if(s <= 4) return 0; const o = ext; ext += s + (s % 2); return o; });
  const out = Buffer.alloc(ext + img.length); out.write('II'); out.writeUInt16LE(42, 2); out.writeUInt32LE(head, 4); out.writeUInt16LE(E.length, head);
  E.forEach(([tag, t, v], i) => {
    const p = head + 2 + i * 12, vv = tag === 273 ? [ext] : v, wr = (o, x) => t === 3 ? out.writeUInt16LE(x, o) : t === 4 ? out.writeUInt32LE(x, o) : t === 12 ? out.writeDoubleLE(x, o) : out.writeUInt8(x, o);
    out.writeUInt16LE(tag, p); out.writeUInt16LE(t, p + 2); out.writeUInt32LE(v.length, p + 4);
    if(off[i]) out.writeUInt32LE(off[i], p + 8);
    vv.forEach((x, k) => wr((off[i] || p + 8) + k * SZ[t], x));
  });
  img.copy(out, ext);
  return out;
}
export function viewWcsFixture(url, scene, origin){
  const m = /subset=E\(([\d.]+),([\d.]+)\).*subset=N\(([\d.]+),([\d.]+)\)/.exec(decodeURIComponent(url)); if(!m) return null;
  const [e0, e1, n0, n1] = m.slice(1).map(Number), trees = /keskipituus/.test(url), px = trees ? 16 : 10;
  const w = Math.floor((e1 - e0) / px) + 1, h = Math.floor((n1 - n0) / px) + 1, vals = new Array(w * h);
  const O = origin || {e: (e0 + e1) / 2, n: n0 + 90};
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){
    const de = e0 + (x + 0.5) * px - O.e, dn = n1 - (y + 0.5) * px - O.n, d = Math.hypot(de, dn), brg = Math.atan2(de, dn) * 180 / Math.PI;
    let v;
    if(scene === 'ulkona') v = trees ? 32767 : 0;   // aineiston ulkopuolella WCS palauttaa nollaa
    else if(!trees){   // maanpinta: loiva aaltoilu + vaara koillisessa
      v = 100 + 3 * Math.sin(de / 400) + 2 * Math.cos(dn / 300);
      if(brg > 22 && brg < 78 && d > 450) v += 70 * Math.min(1, (d - 450) / 300) * Math.sin((brg - 22) / 56 * Math.PI);
      // Päätös 145/150: kiinteä raja 10° -> rajallinen kohtaus tarvitsee korkeamman esteen: harju pohjoisessa 300–900 m:n päässä
      // (n. 15°), kumpikin avoin puoli jää alle 120°:n eikä 30 m:n siirto muuta sitä (ei siirtoehdotusta).
      if(scene === 'rajallinen' && brg > -30 && brg < 18 && d > 300 && d < 900) v += 80;
      // Päätös 152: Pekan saaritapaus - paikka järven rannalla, saari 500–700 m pohjoisessa (maa +2 m), muuten tasainen vesi.
      if(scene === 'saari') v = (brg > -15 && brg < 15 && d > 500 && d < 700) ? 102 : 100;
    }else{         // puusto (dm): metsä luoteessa, kohtauksen mukaan lisää
      v = 32767;
      if(brg > -78 && brg < -42 && d > 140 && d < 1400) v = 170;
      if(scene !== 'avoin' && brg > -24 && brg < 12 && d > 110 && d < 900) v = 190;
      if(scene === 'avoin' && brg > 80 && brg < 89 && d > 45 && d < 85) v = 70;       // matala (7 m) puuryhmä idässä: sulkee 3°:ssa alle 100 m:ssä (ei piirretä, päätös 151), ei 10°:n sääntöä
      if(scene === 'siirto' && de > -70 && de < 26 && dn > 18 && dn < 70) v = 210;   // puurivi heti pohjoispuolella, itäpää 26 m
      if(scene === 'siirto' && brg > -24 && brg < 12 && d > 110) v = 32767;          // takana aukeaa
      if(scene === 'saari') v = (brg > -15 && brg < 15 && d > 500 && d < 700) ? 150 : (d > 40 && Math.abs(brg) > 100 ? 180 : 32767);   // saaressa 15 m puut, takana metsä
    }
    vals[y * w + x] = v;
  }
  return geoTiff(w, h, trees ? 'u16' : 'f32', vals, e0, n1, px);
}
// Ilmakuvatiili (synteettinen): metsää, peltoa ja vettä, jotta tasojen luettavuutta voi arvioida. PNG (selain tunnistaa sisällöstä).
export function aerialTile(z, x, y, esri = false){
  const S = 256, raw = Buffer.alloc(S * (S * 3 + 1)), n = 2 ** z;
  const hash = (a, b) => { let v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (u, v) => { const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, s = t => t * t * (3 - 2 * t);
    const a = hash(iu, iv), b = hash(iu + 1, iv), c = hash(iu, iv + 1), d = hash(iu + 1, iv + 1);
    return a + (b - a) * s(fu) + (c - a) * s(fv) + (a - b - c + d) * s(fu) * s(fv); };
  for(let py = 0; py < S; py++){
    raw[py * (S * 3 + 1)] = 0;
    for(let px = 0; px < S; px++){
      const gx = (x + px / S) / n * 4096 * 16, gy = (y + py / S) / n * 4096 * 16;   // maailmankoordinaatti: kuvio jatkuu tiilestä toiseen
      const big = noise(gx / 9, gy / 9), mid = noise(gx / 2.2, gy / 2.2), fine = hash(Math.floor(gx * 40), Math.floor(gy * 40));
      let r, g, b;
      // MML antaa Suomen ulkopuolelle valkoista (14.12.2026): karkea raja Tornionjoen kohdalla (länsi + pohjoinen = Ruotsi).
      const lon = (x + px / S) / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py / S) / n))) * 180 / Math.PI;
      if(esri){ const k = 0.8 + mid * 0.4; r = 90 * k; g = 80 * k; b = 50 * k; }   // Esri (päätös 161): ruskea, erottuu MML:stä
      else if(lon < 23.65 && lat > 65.75){ r = g = b = 255 - (fine > 0.9 ? 3 : 0); }
      else if(big < 0.3){ r = 28; g = 44; b = 52; }                                          // vesi
      else if(mid > 0.66 && big > 0.45){ r = 150 + fine * 30; g = 152 + fine * 26; b = 98 + fine * 20; }   // pelto
      else { const k = 0.75 + mid * 0.5 + fine * 0.25; r = 44 * k; g = 66 * k; b = 40 * k; }               // metsä
      const o = py * (S * 3 + 1) + 1 + px * 3; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
