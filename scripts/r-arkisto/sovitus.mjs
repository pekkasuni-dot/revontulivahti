// Päätös 125 askel 4 / päätös 166: sovelluksen revontuliarvion takautuva sovitus R-arkiston vastausavaimiin A ja B.
// Syöte: analyysi.py:n tuntirivit (TUNNIT-CSV: asema, lat, lon, t, kp, kpmax, A, B, R, aamu), pimeät tunnit 2000–2025.
// Jokaiselle tunnille lasketaan se arvio, jonka sovellus olisi näyttänyt, jos Kp-ennuste olisi osunut täsmälleen
// (historiallinen Kp = "täydellinen ennuste"; ennusteen oma virhe on erillinen kysymys):
//   oval   = ovalVisibility(kp)    Tänä yönä ja 7 vrk yöt 1–3 (versio 1.1, päätös 124)
//   oval7  = ovalVisibility(kpmax) 7 vrk yöt 4–7 (vuorokauden suurin Kp, päätös 123)
//   kpvis  = kpVisibility(kp)      versio 1.0 (vertailu)
// Tulos: kalibrointitaulukot (sovelluksen % -> todellinen osuus A:lla ja B:llä) ja uudelleenkalibrointi ovaalin
// syvyydestä δ (logistinen, molemmille avaimille) Brier-pisteineen. Ei muuta sovellusta.
// Käyttö: node scripts/r-arkisto/sovitus.mjs <tunnit.csv> <tulos.json>
import fs from 'node:fs';
import readline from 'node:readline';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../../aurora-core.js');

const [, , IN, OUT] = process.argv;
const P_BINS = [0, 5, 15, 30, 45, 60, 80, 100.001];
const D_LO = -12, D_HI = 10, D_STEP = 0.5;   // δ-taulukko asteina

const rows = [];
const geoCache = new Map();
const rl = readline.createInterface({input: fs.createReadStream(IN)});
let head = null;
for await (const line of rl){
  const c = line.split(',');
  if(!head){ head = Object.fromEntries(c.map((k, i) => [k, i])); continue; }
  const a = c[head.asema], lat = +c[head.lat], lon = +c[head.lon], t = +c[head.t], kp = +c[head.kp], kpmax = +c[head.kpmax];
  if(!geoCache.has(a)) geoCache.set(a, {geo: C.ovalGeo(lat, lon), mlat: C.magLat(lat, lon)});
  const g = geoCache.get(a), at = new Date((t + 1800) * 1000);
  const ov = C.ovalVisibility(kp, g.geo, at), ov7 = C.ovalVisibility(kpmax, g.geo, at);
  rows.push({a, t, A: +c[head.A], B: +c[head.B], aamu: +c[head.aamu], kp,
    oval: ov.p, d: ov.delta, oval7: ov7.p, d7: ov7.delta, kpvis: C.kpVisibility(kp, g.mlat).p});
}
console.log('tunteja', rows.length);

// Kalibrointitaulukko: sovelluksen arvio luokittain -> havaittu osuus.
function calib(key, sel = () => true){
  const out = [];
  for(let i = 0; i < P_BINS.length - 1; i++){
    const r = rows.filter(x => sel(x) && x[key] >= P_BINS[i] && x[key] < P_BINS[i + 1]);
    if(r.length < 30){ out.push({p: `${P_BINS[i]}-${Math.round(P_BINS[i + 1])}`, n: r.length}); continue; }
    const m = f => r.reduce((s, x) => s + f(x), 0) / r.length;
    out.push({p: `${P_BINS[i]}-${Math.round(P_BINS[i + 1])}`, n: r.length, sovellus: +m(x => x[key]).toFixed(1),
      A: +(100 * m(x => x.A)).toFixed(1), B: +(100 * m(x => x.B)).toFixed(1)});
  }
  return out;
}

// Logistinen P(avain | δ) = 1 / (1 + exp(-(δ - d50) / s)); suurin uskottavuus (B: murto-osainen vaste), Nelder–Mead.
function nelderMead(f, x0, iters = 600){
  let S = [x0, [x0[0] + 1, x0[1]], [x0[0], x0[1] * 1.5]].map(p => ({p, v: f(p)}));
  for(let k = 0; k < iters; k++){
    S.sort((u, w) => u.v - w.v);
    const c = [0, 1].map(i => (S[0].p[i] + S[1].p[i]) / 2), w = S[2];
    const pt = t => [0, 1].map(i => c[i] + t * (w.p[i] - c[i]));
    const r = {p: pt(-1)}; r.v = f(r.p);
    if(r.v < S[0].v){ const e = {p: pt(-2)}; e.v = f(e.p); S[2] = e.v < r.v ? e : r; }
    else if(r.v < S[1].v) S[2] = r;
    else { const k2 = {p: pt(0.5)}; k2.v = f(k2.p); if(k2.v < w.v) S[2] = k2; else S = S.map(s => ({p: s.p.map((x, i) => (x + S[0].p[i]) / 2), v: 0})).map(s => ({p: s.p, v: f(s.p)})); }
  }
  S.sort((u, w) => u.v - w.v);
  return S[0].p;
}
const logi = (d, d50, s) => 1 / (1 + Math.exp(-(d - d50) / s));
function fitDelta(dk, yk, sel = () => true){
  // koonti 0,1° luokkiin nopeuden vuoksi
  const bins = new Map();
  for(const x of rows){ if(!sel(x)) continue; const b = Math.round(x[dk] * 10) / 10, e = bins.get(b) || [0, 0]; e[0]++; e[1] += x[yk]; bins.set(b, e); }
  const L = [...bins].map(([d, [n, k]]) => [d, n, k]);
  const nll = ([d50, s]) => { if(s <= 0.05 || s > 10 || Math.abs(d50) > 15) return 1e18; let v = 0; for(const [d, n, k] of L){ const p = Math.min(1 - 1e-9, Math.max(1e-9, logi(d, d50, s))); v -= k * Math.log(p) + (n - k) * Math.log(1 - p); } return v; };
  const [d50, s] = nelderMead(nll, [-2, 1.5]);
  return {d50: +d50.toFixed(2), s: +s.toFixed(3)};
}
const brier = (pred, yk, sel = () => true) => { let v = 0, n = 0; for(const x of rows){ if(!sel(x)) continue; const p = pred(x); v += (p - x[yk]) ** 2; n++; } return +(v / n).toFixed(4); };
const deltaTable = f => { const t = []; for(let d = D_LO; d <= D_HI + 1e-9; d += D_STEP) t.push([+d.toFixed(1), +(100 * logi(d, f.d50, f.s)).toFixed(1)]); return t; };

const tulos = {tunteja: rows.length, asemat: [...geoCache].map(([a, g]) => ({asema: a, aacgm: +g.geo.mlat.toFixed(2), src: g.geo.src || 'aacgm'})),
  kalibrointi: {oval: calib('oval'), oval7: calib('oval7'), kpvis: calib('kpvis'),
    oval_ilta: calib('oval', x => !x.aamu), oval_aamu: calib('oval', x => x.aamu)},
  asemittain: {}, uusi: {}, brier: {}};
for(const a of geoCache.keys()) tulos.asemittain[a] = calib('oval', x => x.a === a);

for(const [nimi, dk] of [['oval', 'd'], ['oval7', 'd7']]){
  for(const yk of ['A', 'B']){
    const base = rows.reduce((s, x) => s + x[yk], 0) / rows.length;  // kerran (ennen: joka rivillä -> O(n²), 90 min)
    const f = fitDelta(dk, yk), fi = fitDelta(dk, yk, x => !x.aamu), fa = fitDelta(dk, yk, x => x.aamu);
    tulos.uusi[`${nimi}_${yk}`] = {...f, ilta: fi, aamu: fa, taulukko: deltaTable(f)};
    tulos.brier[`${nimi}_${yk}`] = {
      nykyinen: brier(x => x[nimi] / 100, yk),
      uusi: brier(x => logi(x[dk], f.d50, f.s), yk),
      uusi_ilta_aamu: brier(x => x.aamu ? logi(x[dk], fa.d50, fa.s) : logi(x[dk], fi.d50, fi.s), yk),
      perustaso: brier(() => base, yk),
    };
    // Ristiintarkistus: sovitus parittomista vuosista, Brier parillisista ja päinvastoin (ylisovituksen tarkistus)
    const odd = x => new Date(x.t * 1000).getUTCFullYear() % 2 === 1;
    tulos.brier[`${nimi}_${yk}`].ristiin = [[odd, x => !odd(x)], [x => !odd(x), odd]].map(([tr, te]) => {
      const g = fitDelta(dk, yk, tr); return {uusi: brier(x => logi(x[dk], g.d50, g.s), yk, te), nykyinen: brier(x => x[nimi] / 100, yk, te)};
    });
    // uusi kalibrointi asemittain: tarkistus, kattaako δ leveyden (ennuste vs. havaittu keskiarvo)
    const as = {};
    for(const a of geoCache.keys()){
      const r = rows.filter(x => x.a === a);
      as[a] = {ennuste: +(100 * r.reduce((s, x) => s + logi(x[dk], f.d50, f.s), 0) / r.length).toFixed(1),
        havaittu: +(100 * r.reduce((s, x) => s + x[yk], 0) / r.length).toFixed(1)};
    }
    tulos.uusi[`${nimi}_${yk}`].asemittain = as;
    console.log(nimi, yk, f, tulos.brier[`${nimi}_${yk}`]);
  }
}
fs.writeFileSync(OUT, JSON.stringify(tulos, null, 1));
