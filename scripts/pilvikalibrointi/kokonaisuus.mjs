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
  // Korjaus 17.12.: tyhjä kenttä (+'' = 0) luettiin selkeäksi -> kaikki kolme vaaditaan.
  if(g('o0') === '' || g('o1') === '' || g('kp') === '' || !(o0 <= 8 && o1 <= 8) || !Number.isFinite(kp)) continue;
  const moon = +g('moon'), ill = +g('moonill');
  if(!(moon < 0 || ill < 0.25)) continue;   // sama kuuton-rajaus kuin lapaisy.py:n päätuloksessa
  const a = g('asema'), lat = +g('lat'), lon = +g('lon'), t = new Date((+g('t') + 1800) * 1000);
  geo[a] ||= C.ovalGeo(lat, lon);
  const ch = C.ovalChance(kp, geo[a], t);
  rows.push({a, t0: +g('t'), okta: (o0 + o1) / 2, Rmax: +g('Rmax'), mlt: +g('mlt'), seen1000: +g('seen1000'), Imax: +g('Imax'), sun: +g('sun'), kp, p0: ch.p, cloud: (o0 + o1) / 2 * 12.5, dark: C.darknessFactor(+g('sun')), seen: +g('seen')});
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

// Vastausavain B itse (Pekka 17.12.): käyrä B tunnin suurimmalla R:llä (kuten Kp-sovituksessa) vs. näkyikö jokin minuutti, selkeät
// kuuttomat tunnit. Rajat 2300 R (B_ilta / B_aamu) ja 1000 R (herkkyys '1000', ei ilta/aamu-jakoa). Lisäksi sovelluksen prosentti vs. 1000 R.
const RT = JSON.parse(fs.readFileSync(new URL('../../docs/raportit/r-arkisto/tulokset.json', import.meta.url)));
const logi = (f, R) => f.pmax / (1 + Math.exp(-(Math.log(Math.max(R, 0.5)) - Math.log(f.R50)) / f.leveys_ln));
const rel = (list, pf, of) => {
  const bins = BINS.slice(0, -1).map((b, i) => ({alue: `${b}-${BINS[i + 1]}`, n: 0, ennuste: 0, havaittu: 0}));
  let brier = 0;
  for(const r of list){ const p = pf(r), o = of(r); brier += (p - o) ** 2;
    const b = bins[BINS.findIndex((x, i) => 100 * p >= x && 100 * p < BINS[i + 1])]; b.n++; b.ennuste += p; b.havaittu += o; }
  for(const b of bins){ b.ennuste = b.n ? +(100 * b.ennuste / b.n).toFixed(1) : null; b.havaittu = b.n ? +(100 * b.havaittu / b.n).toFixed(1) : null; }
  return {n: list.length, brier: +(brier / list.length).toFixed(4), luotettavuus: bins};
};
out.avain_B = {};
for(const a of ['KIL', 'SOD']){
  const L = rows.filter(r => r.okta <= 1 && r.a === a && Number.isFinite(r.Rmax));
  out.avain_B[a] = {
    B_2300: rel(L, r => logi(RT.kayrat[r.mlt >= 5 && r.mlt < 12 ? 'B_aamu' : 'B_ilta'], r.Rmax), r => r.seen),
    B_1000: rel(L, r => logi(RT.herkkyys['1000'], r.Rmax), r => r.seen1000),
    sovellus_1000: rel(L, r => r.p0 / 100 * r.dark, r => r.seen1000),
  };
  // Pekan päätös 17.12.: 1000 R. Ilta/aamu-käyrät rajalla 1000 R (analyysi.py VAIN_KAYRAT), kuun kanssa ja kuuttomista minuuteista.
  for(const [nimi, f] of [['B1000_kuu_mukana', 'tulokset-kuu-mukana.json'], ['B1000_kuuton', 'tulokset.json']]){
    const u = new URL('../../docs/raportit/r-arkisto-1000/' + f, import.meta.url);
    if(!fs.existsSync(u)) continue;
    const K = JSON.parse(fs.readFileSync(u)).kayrat;
    out.avain_B[a][nimi] = rel(L, r => logi(K[r.mlt >= 5 && r.mlt < 12 ? 'B_aamu' : 'B_ilta'], r.Rmax), r => r.seen1000);
    if(K.Bh_ilta) out.avain_B[a][nimi.replace('B', 'Bh')] = rel(L, r => logi(K[r.mlt >= 5 && r.mlt < 12 ? 'Bh_aamu' : 'Bh_ilta'], r.Rmax), r => r.seen1000);
  }
}
// Taustataso (Pekka 17.12.): "revontulia on taivaalla" = kamera erottaa ne taustasta. Kilpisjärvi (tausta vähennetty lähdedatassa),
// selkeät kuuttomat hiljaiset tunnit (tunnin suurin R < raja): tunnin suurimman minuuttikirkkauden jakauma. Ehdotettu raja = 95. persentiili
// rajalla R < 15 (hiljaisessa tunnissa "näkyy" väärin enintään 5 %:ssa), ja sovelluksen prosentti vs. kamera tällä rajalla.
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(q / 100 * s.length))].toFixed(0) : null; };
const KC = rows.filter(r => r.a === 'KIL' && r.okta <= 1 && Number.isFinite(r.Rmax) && Number.isFinite(r.Imax));
out.tausta_KIL = {};
for(const lim of [5, 10, 15, 20]){
  const q = KC.filter(r => r.Rmax < lim).map(r => r.Imax);
  out.tausta_KIL['R<' + lim] = {n: q.length, p50: pct(q, 50), p90: pct(q, 90), p95: pct(q, 95), p99: pct(q, 99)};
}
const raja = out.tausta_KIL['R<15'].p95;
out.tausta_raja = raja;
for(const th of [raja, 500, 1000, 2300]) out['sovellus_KIL_' + th] = rel(KC, r => r.p0 / 100 * r.dark, r => +(r.Imax >= th));
// Lisäys 17.12. (Pekka): sama tiukemmalla pimeydellä (aurinko alle -12° ja -18°), ja heikkojen tasaisten revontulien arvio
// hiljaisilla tunneilla: tausta magneettisen keskiyön ympärillä (MLT 21-03) vs. muut, ja Kp < 1 vs. Kp >= 1.
const bg = L => ({n: L.length, p50: pct(L, 50), p90: pct(L, 90), p95: pct(L, 95)});
out.pimeys = {};
for(const s of [-6, -12, -18]){
  const K = KC.filter(r => r.sun < s), Q = K.filter(r => r.Rmax < 15);
  const raja2 = pct(Q.map(r => r.Imax), 95);
  const v = {tunteja: K.length, tausta_R15: bg(Q.map(r => r.Imax)), raja95: raja2};
  for(const th of [1000, raja2, 2300]) v['sovellus_' + th] = rel(K, r => r.p0 / 100 * r.dark, r => +(r.Imax >= th));
  out.pimeys['aurinko<' + s] = v;
}
const Q18 = KC.filter(r => r.sun < -12 && r.Rmax < 15);
const yo = r => r.mlt >= 21 || r.mlt < 3;
out.heikot = {
  mlt_21_03: bg(Q18.filter(yo).map(r => r.Imax)), mlt_muu: bg(Q18.filter(r => !yo(r)).map(r => r.Imax)),
  kp_alle1: bg(Q18.filter(r => r.kp < 1).map(r => r.Imax)), kp_1_tai_yli: bg(Q18.filter(r => r.kp >= 1).map(r => r.Imax)),
  R_0_5: bg(Q18.filter(r => r.Rmax < 5).map(r => r.Imax)), R_5_15: bg(Q18.filter(r => r.Rmax >= 5).map(r => r.Imax)),
};
// Nyt-välilehti (Pekka 17.12.): kalibroitu OVATION (CAL.nyt, calNow) vs. kamera 1000 R, selkeät kuuttomat tunnit.
// NOAA-% = itse laskettu OVATION Prime 2010 -historia (scripts/ovation-historia/, isotoninen muunnos NOAA:n asteikolle).
{
  const zlib = await import('node:zlib');
  const u = new URL('../../docs/raportit/pilvikalibrointi/ovation-kil-sod.csv.gz', import.meta.url);
  if(fs.existsSync(u)){
    const ov = new Map();
    for(const l of zlib.gunzipSync(fs.readFileSync(u)).toString().trim().split('\n').slice(1)){ const [a, t, n] = l.split(','); ov.set(a + t, +n); }
    out.nyt = {};
    for(const a of ['KIL', 'SOD']){
      const L = rows.filter(r => r.a === a && r.okta <= 1 && ov.has(a + r.t0)).map(r => ({...r, noaa: ov.get(a + r.t0)}));
      out.nyt[a] = {
        kalibroitu_1000: rel(L, r => C.calNow(r.noaa) / 100 * r.dark, r => r.seen1000),
        noaa_suoraan_1000: rel(L, r => r.noaa / 100 * r.dark, r => r.seen1000),
        tanaan_yona_1000: rel(L, r => r.p0 / 100 * r.dark, r => r.seen1000),
      };
    }
  }
}
console.log(JSON.stringify(out, null, 1));
