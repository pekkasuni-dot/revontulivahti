// Toimeksianto 6 B (3.12.2026): ovaalimallin SELVITYS. Ei sovelluksessa (päätös 120 kohta 1: toteutus päätetään
// vertailukäyrien perusteella). Puhtaat funktiot: AACGM-taulukko, MLT, Starkovin (1994) ovaalin rajat ja ehdotettu
// arvio 0–100. Kertoimet: scripts/ovaali/starkov-kertoimet.json (lähde ja lisenssi tiedostossa).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
export const STARKOV = JSON.parse(fs.readFileSync(path.join(DIR, 'starkov-kertoimet.json'), 'utf8'));

// ── AACGM-taulukko (aacgm_taulukko.py) bilineaarisesti ──
export function aacgmTable(file){
  const T = JSON.parse(fs.readFileSync(file, 'utf8'));
  const at = (f, la, lo) => {
    const y = (la - T.lat0) / T.step, x = (lo - T.lon0) / T.step;
    const i = Math.max(0, Math.min(T.nlat - 2, Math.floor(y))), j = Math.max(0, Math.min(T.nlon - 2, Math.floor(x)));
    const ty = y - i, tx = x - j;
    return f[i][j] * (1 - ty) * (1 - tx) + f[i][j + 1] * (1 - ty) * tx + f[i + 1][j] * ty * (1 - tx) + f[i + 1][j + 1] * ty * tx;
  };
  return (la, lo) => ({mlat: at(T.mlat, la, lo), mlon: at(T.mlon, la, lo)});
}

// ── MLT: 12 + (paikan AACGM-pituus − auringon alapisteen dipolipituus) / 15 (virhe ka 4 min, max 25 min) ──
const R = Math.PI / 180, POLE_LAT = 80.8, POLE_LON = -72.6;
function subsolar(t){
  const jd = (t.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const g = R * ((357.529 + 0.98560028 * jd) % 360), q = (280.459 + 0.98564736 * jd) % 360;
  const L = R * ((q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) % 360), e = R * (23.439 - 0.00000036 * jd);
  const dec = Math.asin(Math.sin(e) * Math.sin(L)) / R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R;
  const gmst = (280.46061837 + 360.98564736629 * jd) % 360;
  return {lat: dec, lon: (((ra - gmst + 180) % 360) + 360) % 360 - 180};
}
function dipoleMlon(la, lo){
  const lap = POLE_LAT * R, lop = POLE_LON * R; la *= R; lo *= R;
  const y = Math.cos(la) * Math.sin(lo - lop);
  const x = Math.cos(lap) * Math.sin(la) - Math.sin(lap) * Math.cos(la) * Math.cos(lo - lop);
  return Math.atan2(y, -x) / R;
}
export function mlt(mlon, t){
  const s = subsolar(t);
  return (((12 + (mlon - dipoleMlon(s.lat, s.lon)) / 15) % 24) + 24) % 24;
}

// ── Starkov (1994): rajan leveys (CGM) MLT:n ja AL:n funktiona ──
export const kpToAL = kp => STARKOV.kpToAL.c.reduce((s, c, i) => s + c * kp ** i, 0);
export function starkovBoundary(name, kp, mltH){
  const B = STARKOV.boundaries[name], x = Math.log10(Math.abs(kpToAL(kp)));
  const poly = c => c[0] + c[1] * x + c[2] * x * x + c[3] * x * x * x;
  const A = B.A.map(poly), a = B.alpha.map(poly);   // A0..A3, alpha1..alpha3
  let th = A[0];
  for(let k = 1; k <= 3; k++) th += A[k] * Math.cos(R * 15 * (k * mltH + a[k - 1]));
  return STARKOV.colatitude ? 90 - th : th;
}
export function oval(kp, mltH){
  return {eq: starkovBoundary('equatorward', kp, mltH), pol: starkovBoundary('poleward', kp, mltH),
    diffuse: STARKOV.boundaries.diffuse ? starkovBoundary('diffuse', kp, mltH) : null};
}

/* ── Ehdotettu arvio 0–100 (EHDOTUS, kalibroimaton) ──
   Ovaalin sisällä (eq ≤ mlat ≤ pol) 100. Ekvaattorin puolella revontulet näkyvät pohjoistaivaalla: arvio laskee
   lineaarisesti nollaan etäisyydellä VIS_DEG (110 km korkeus, 10° korkeuskulma ≈ 4,5° leveyttä). Napapuolella samoin
   etelätaivaalla, mutta napalakin revontulet ovat harvinaisempia -> POLAR_DEG. Kp vaikuttaa vain rajojen kautta. */
export const NEW_CFG = {visDeg: 4.5, polarDeg: 3.0};
export function newScore(kp, mlat, mltH, cfg = NEW_CFG){
  const o = oval(kp, mltH);
  if(mlat >= o.eq && mlat <= o.pol) return {p: 100, ...o};
  if(mlat < o.eq) return {p: Math.max(0, 100 * (1 - (o.eq - mlat) / cfg.visDeg)), ...o};
  return {p: Math.max(0, 100 * (1 - (mlat - o.pol) / cfg.polarDeg)), ...o};
}

export const pearson = (a, b) => {
  const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for(let i = 0; i < n; i++){ const x = a[i] - ma, y = b[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : NaN;
};

/* ── Toimeksianto 6 (versio 1.1, 3.12.2026): toinen vertailumalli ja luokat ── */
// Gussenhoven, Hardy ja Heinemann (1983), JGR 88(A7), 5692–5708: diffuusin revontulen ekvaattorinpuoleinen raja (DMSP),
// CGM-leveys = offset + slope × Kp MLT-tunneittain. Kertoimet ocbpy 0.7.0:sta (ocbpy/boundaries/models.py,
// gussenhoven_colatitudes; BSD 3-Clause). Tunnit 2, 3, 13, 14 puuttuvat -> lineaarinen interpolointi MLT:ssä (kiertyvä;
// ocbpy käyttää ympyräsovitusta). Kp suoraan, ei AL-muunnosta. Napapuolen rajaa mallissa ei ole.
export const GUSS = {
  offset: {0: 66.1, 1: 65.1, 4: 67.7, 5: 67.8, 6: 68.2, 7: 68.9, 8: 69.3, 9: 69.5, 10: 69.6, 11: 70.1, 12: 69.4, 15: 70.9,
    16: 71.6, 17: 71.1, 18: 71.2, 19: 70.4, 20: 69.4, 21: 68.6, 22: 67.9, 23: 67.8},
  slope: {0: -1.99, 1: -1.55, 4: -1.48, 5: -1.87, 6: -1.90, 7: -1.91, 8: -1.87, 9: -1.67, 10: -1.41, 11: -1.25, 12: -0.84,
    15: -0.81, 16: -1.28, 17: -1.31, 18: -1.74, 19: -1.83, 20: -1.89, 21: -1.86, 22: -1.78, 23: -2.07},
};
const GH = Object.keys(GUSS.offset).map(Number).sort((a, b) => a - b);
export function gussenhovenEq(kp, mltH){
  const val = h => GUSS.offset[h] + GUSS.slope[h] * kp;
  const m = ((mltH % 24) + 24) % 24;
  // bin h kattaa tunnin [h, h+1) -> keskipiste h + 0,5 (ocbpy: floor(mlt))
  const x = m - 0.5, xs = GH, n = xs.length;
  for(let i = 0; i < n; i++){
    const a = xs[i], b = i + 1 < n ? xs[i + 1] : xs[0] + 24;
    const xx = x < xs[0] ? x + 24 : x;
    if(xx >= a && xx <= b) return val(a) + (val(b % 24) - val(a)) * (xx - a) / (b - a);
  }
  return val(xs[0]);
}

/* Etäisyys ovaaliin (astetta CGM): 0 ovaalin sisällä, > 0 ekvaattorin puolella, < 0 napapuolella (itseisarvo = etäisyys).
   model 'starkov' (eq + pol Starkov) | 'guss' (eq Gussenhoven, pol Starkov). */
export function ovalDistance(model, kp, mlat, mltH){
  const pol = starkovBoundary('poleward', kp, mltH);
  const eq = model === 'guss' ? gussenhovenEq(kp, mltH) : starkovBoundary('equatorward', kp, mltH);
  if(mlat < eq) return {d: eq - mlat, eq, pol};
  if(mlat > pol) return {d: -(mlat - pol), eq, pol};
  return {d: 0, eq, pol};
}
/* Arvio 0–100 (EHDOTUS, kalibroimaton): suunnattu etäisyys δ (astetta CGM) = kuinka syvällä paikka on ovaalissa.
   δ = min(mlat − eq, polarK × (pol − mlat)): > 0 ovaalin sisällä, < 0 ulkopuolella (ekvaattorin puolella revontulet
   pohjoistaivaalla, napapuolella etelätaivaalla; napapuolen etäisyys painotetaan polarK:lla, koska napalakissa yöpuolen
   ovaali on harvemmin näkyvissä). p = 100 × (δ − zero) / (full − zero) rajattuna 0..100 -> 10 %/aste.
   Luokat (LIM_NEW 15 / 45 / 80) vastaavat δ = −4,5° / −1,5° / +2°. */
// mltShift (h): rajat lasketaan hetkellä MLT + mltShift (> 0 siirtää huippua aikaisemmaksi). 0 = Starkov sellaisenaan.
// kpExt: Kp:n yläpuolella Starkovin eteläreuna jatkaa Gussenhovenin Kp-kulmakertoimella (Kp→AL-kuutiokaava tasaantuu
// Kp 6:n jälkeen: |AL| 491 / 579 / 636 / 653 nT Kp 6–9 -> reuna jäisi ~61°:een). null = ei jatkoa.
export const SCORE_CFG = {zero: -6, full: 4, polarK: 1.5, mltShift: 0, kpExt: null};
export function ovalScore(model, kp, mlat, mltIn, cfg = SCORE_CFG){
  const mltH = mltIn + (cfg.mltShift || 0);
  const ext = model !== 'guss' && cfg.kpExt != null && kp > cfg.kpExt, kb = ext ? cfg.kpExt : kp;
  const pol = starkovBoundary('poleward', kb, mltH);
  let eq = model === 'guss' ? gussenhovenEq(kp, mltH) : starkovBoundary('equatorward', kb, mltH);
  if(ext) eq += gussenhovenEq(kp, mltH) - gussenhovenEq(kb, mltH);
  const delta = Math.min(mlat - eq, cfg.polarK * (pol - mlat));
  const p = 100 * Math.max(0, Math.min(1, (delta - cfg.zero) / (cfg.full - cfg.zero)));
  return {p, delta, eq, pol};
}
// Korkeuskulma (°), jolla korkeudella h (km) oleva revontuli näkyy d asteen (maapallon keskuskulma) päästä.
export function elevation(dDeg, hKm = 110){
  const Re = 6371, t = dDeg * R;
  return Math.atan2((Re + hKm) * Math.cos(t) - Re, (Re + hKm) * Math.sin(t)) / R;
}
// Neljä luokkaa: 0 Erittäin heikko, 1 Heikko, 2 Kohtalainen, 3 Hyvä. lim = [heikko, kohtalainen, hyvä] (alarajat).
export const CLASS_NAMES = ['Erittäin heikko', 'Heikko', 'Kohtalainen', 'Hyvä'];
export const classOf = (p, lim) => p >= lim[2] ? 3 : p >= lim[1] ? 2 : p >= lim[0] ? 1 : 0;
