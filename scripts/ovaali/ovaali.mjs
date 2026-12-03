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
