// Ovaalimalli (päätös 124, toteutus 4.12.2026): aurora-core.js ovalGeo / magLocalTime / ovalScore / ovalVisibility / ovalClass.
// Viitearvot: docs/raportit/OVAALIMALLI-1.md (luku 7: klo 23 -taulukko ja luokka Kp:n funktiona) ja ristiintarkistus
// viiteskriptiin scripts/ovaali/ovaali.mjs (Starkov + 1,5 h siirto + Kp > 5 -jatko, AACGM 1° taulukko).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import * as REF from '../scripts/ovaali/ovaali.mjs';
const C = createRequire(import.meta.url)('../aurora-core.js');
const H = 3600e3;
const REF_GEO = REF.aacgmTable(new URL('../docs/raportit/ovaalimalli/aacgm-1deg.json', import.meta.url).pathname);
const REF_CFG = {...REF.SCORE_CFG, mltShift: 1.5, kpExt: 5};
const REPORT = JSON.parse(fs.readFileSync(new URL('../docs/raportit/ovaalimalli/ovaali1.json', import.meta.url), 'utf8'));
const CLS = ['vweak', 'weak', 'mid', 'good'];
const FI_CLS = {'Erittäin heikko': 'vweak', 'Heikko': 'weak', 'Kohtalainen': 'mid', 'Hyvä': 'good'};
const P = {
  helsinki: {lat: 60.17, lon: 24.94, tz: 2}, oulu: {lat: 65.03, lon: 25.41, tz: 2}, rovaniemi: {lat: 66.578, lon: 26.015, tz: 2},
  sodankyla: {lat: 67.42, lon: 26.6, tz: 2}, kilpisjarvi: {lat: 69.05, lon: 20.79, tz: 2}, tromssa: {lat: 69.65, lon: 18.96, tz: 1},
  longyearbyen: {lat: 78.22, lon: 15.65, tz: 1}, reykjavik: {lat: 64.15, lon: -21.94, tz: 0},
};
const at23 = p => new Date(Date.UTC(2026, 11, 15, 23 - p.tz));
const val = (kp, p, t) => C.ovalVisibility(kp, C.ovalGeo(p.lat, p.lon), t).p * C.darknessFactor(C.sunAltitude(t, p.lat, p.lon));

test('ovaalimalli: luokkarajat 15 / 45 / 80', () => {
  assert.deepEqual([0, 14.9, 15, 44.9, 45, 79.9, 80, 100].map(C.ovalClass), ['vweak', 'vweak', 'weak', 'weak', 'mid', 'mid', 'good', 'good']);
  assert.equal(C.ovalClass(null), null);
  assert.deepEqual(C.OVAL_CLASSES, {weak: 15, mid: 45, good: 80});
  assert.deepEqual(C.OVAL_CFG, {zero: -6, full: 4, polarK: 1.5, mltShift: 1.5, kpExt: 5});
});

// OVAALIMALLI-1 luku 7 "Luokka klo 23 paikallista aikaa" (15.12.2026, pilvetön): arvot (pyöristetty) ja luokat Kp 1–9.
const T23 = {
  helsinki:     {mlt: 22.8, v: [0, 0, 0, 3, 14, 34, 54, 74, 95]},
  oulu:         {mlt: 22.9, v: [5, 30, 42, 54, 65, 85, 100, 100, 100]},
  rovaniemi:    {mlt: 23.0, v: [21, 46, 58, 70, 81, 100, 100, 100, 100]},
  kilpisjarvi:  {mlt: 22.8, v: [47, 72, 84, 96, 100, 100, 100, 100, 100]},
  tromssa:      {mlt: 23.7, v: [55, 79, 92, 100, 100, 100, 100, 100, 100]},
  longyearbyen: {mlt: 0.1, v: [0, 0, 5, 14, 21, 21, 21, 21, 21]},
};
const T23_CLS = {   // raportin taulukon lyhenteet: EH, H, K, Hy
  helsinki: 'EH EH EH EH EH H K K Hy', oulu: 'EH H H K K Hy Hy Hy Hy', rovaniemi: 'H K K K Hy Hy Hy Hy Hy',
  kilpisjarvi: 'K K Hy Hy Hy Hy Hy Hy Hy', tromssa: 'K K Hy Hy Hy Hy Hy Hy Hy', longyearbyen: 'EH EH EH EH H H H H H',
};
const ABBR = {EH: 'vweak', H: 'weak', K: 'mid', Hy: 'good'};
for(const [id, ref] of Object.entries(T23)) test(`ovaalimalli: klo 23 -taulukko, ${id}`, () => {
  const p = P[id], t = at23(p), g = C.ovalGeo(p.lat, p.lon);
  assert.equal(g.src, 'aacgm');
  assert.ok(Math.abs(C.magLocalTime(g.mlon, t) - ref.mlt) <= 0.05 + 1e-9, 'MLT ' + C.magLocalTime(g.mlon, t));
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(kp => val(kp, p, t));
  assert.deepEqual(v.map(Math.round), ref.v, 'arvot');
  assert.deepEqual(v.map(C.ovalClass), T23_CLS[id].split(' ').map(a => ABBR[a]), 'luokat');
});
test('ovaalimalli: Hyvä alkaa klo 23 (päätös 124): Helsinki 9, Oulu 6, Rovaniemi 5, Kilpisjärvi 3, Tromssa 3', () => {
  for(const [id, kpGood] of [['helsinki', 9], ['oulu', 6], ['rovaniemi', 5], ['kilpisjarvi', 3], ['tromssa', 3]]){
    const p = P[id], t = at23(p);
    assert.equal(C.ovalClass(val(kpGood, p, t)), 'good', id + ' Kp ' + kpGood);
    assert.notEqual(C.ovalClass(val(kpGood - 1, p, t)), 'good', id + ' Kp ' + (kpGood - 1));
  }
});

// Luku 7 "Luokka yön parhaana tuntina Kp:n funktiona" (Kp 0–9, 24 tuntia 15.12. klo 12 UTC alkaen, arvo × pimeys).
for(const [id, cells] of Object.entries(REPORT.kpTable)) test(`ovaalimalli: yön paras tunti Kp 0–9, ${id}`, () => {
  const p = P[id];
  cells.forEach((cell, kp) => {
    let best = 0;
    for(let k = 0; k < 24; k++) best = Math.max(best, val(kp, p, new Date(Date.UTC(2026, 11, 15, 12) + k * H)));
    const [, name, num] = cell.match(/^(.*) \((\d+)\)$/);
    assert.equal(C.ovalClass(best), FI_CLS[name], `Kp ${kp}: ${best}`);
    assert.ok(Math.abs(best - Number(num)) <= 0.51, `Kp ${kp}: ${best} vs ${num}`);
  });
});

test('ovaalimalli: rajat ja arvio = viiteskripti (scripts/ovaali/ovaali.mjs)', () => {
  for(const kp of [0, 0.3, 1, 2.33, 3, 4.67, 5, 6, 7.5, 9]) for(let m = 0; m < 24; m += 0.75){
    assert.ok(Math.abs(C.starkovBoundary('equatorward', kp, m) - REF.starkovBoundary('equatorward', kp, m)) < 1e-9);
    assert.ok(Math.abs(C.starkovBoundary('poleward', kp, m) - REF.starkovBoundary('poleward', kp, m)) < 1e-9);
    assert.ok(Math.abs(C.gussenhovenEq(kp, m) - REF.gussenhovenEq(kp, m)) < 1e-9);
    for(const mlat of [55, 60, 63.9, 66.6, 70, 76]) {
      const a = C.ovalScore(kp, mlat, m), b = REF.ovalScore('starkov', kp, mlat, m, REF_CFG);
      assert.ok(Math.abs(a.p - b.p) < 1e-9 && Math.abs(a.delta - b.delta) < 1e-9, `kp ${kp} mlt ${m} mlat ${mlat}`);
    }
  }
  // Paikka + aika: oma taulukko (sentiasteina) vs. viiteskriptin 1° JSON -> ero vain pyöristyksestä.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for(let i = 0; i < 400; i++){
    const lat = 55 + 30 * rnd(), lon = -30 + 90 * rnd(), kp = 9 * rnd(), t = new Date(Date.UTC(2026, 11, 1) + rnd() * 30 * 24 * H);
    const g = C.ovalGeo(lat, lon), r = REF_GEO(lat, lon);
    assert.ok(Math.abs(g.mlat - r.mlat) < 0.006 && Math.abs(g.mlon - r.mlon) < 0.006, `${lat},${lon}`);
    assert.ok(Math.abs(C.magLocalTime(g.mlon, t) - REF.mlt(r.mlon, t)) < 0.001);
    const pa = C.ovalVisibility(kp, g, t).p, pb = REF.ovalScore('starkov', kp, r.mlat, REF.mlt(r.mlon, t), REF_CFG).p;
    assert.ok(Math.abs(pa - pb) < 0.1, `${lat},${lon} kp ${kp}: ${pa} vs ${pb}`);
  }
});

test('ovaalimalli: Kp > 5 eteläreuna jatkaa Gussenhovenin kulmakertoimella, napapuolen raja pysyy', () => {
  for(const m of [21, 22.5, 0]){
    const e5 = C.ovalScore(5, 60, m).eq, e9 = C.ovalScore(9, 60, m).eq, s = m + 1.5;
    assert.ok(Math.abs((e5 - e9) - (C.gussenhovenEq(5, s) - C.gussenhovenEq(9, s))) < 1e-9);
    assert.ok(e5 - e9 > 6, 'reuna siirtyy Kp 5 -> 9 yli 6°');
    assert.equal(C.ovalScore(9, 60, m).pol, C.ovalScore(5, 60, m).pol);
  }
  assert.ok(C.ovalScore(4.9, 60, 22).eq > C.ovalScore(5.1, 60, 22).eq);   // jatkuva ja laskeva rajalla
});

test('ovaalimalli: taulukon ulkopuolella dipoli, Reykjavik AACGM (64,2° eikä dipolin 68,9°)', () => {
  const r = C.ovalGeo(64.15, -21.94);
  assert.equal(r.src, 'aacgm'); assert.ok(Math.abs(r.mlat - 64.2) < 0.1);
  const f = C.ovalGeo(64.8, -147.7);   // Fairbanks
  assert.equal(f.src, 'dipole'); assert.ok(Math.abs(f.mlat - C.magLat(64.8, -147.7)) < 1e-12);
  assert.ok(C.ovalVisibility(3, f, new Date(Date.UTC(2026, 11, 15, 9))).p >= 0);
});

test('computeNight käyttää ovaalimallia (päätös 124, src.oval = V11), Paras aika -korostus Kohtalaisesta (45)', () => {
  const p = P.rovaniemi, now = new Date(Date.UTC(2026, 11, 15, 15)), geo = C.ovalGeo(p.lat, p.lon);
  for(const kp of [1, 3, 6]){
    const n = C.computeNight(p.lat, p.lon, now, {cloudAt: () => ({factor: 1, pct: 0}), kpBlockAt: d => ({t: new Date(C.kpBlockStart(d.getTime())), kp}), oval: true});
    assert.equal(n.kind, 'ok');
    for(const h of n.hours) assert.equal(h.aur.p, C.ovalVisibility(kp, geo, h.at).p);
    assert.equal(n.best.good, n.best.max >= 45);
    const peak = n.hours[n.best.peaks[0]].t;   // paras hetki illalla klo 22–00 Suomen aikaa (20–22 UTC)
    assert.ok(kp >= 6 || (peak.getUTCHours() >= 20 && peak.getUTCHours() <= 22), 'huippu ' + peak.toISOString());
  }
});

test('computeNight ilman src.oval = versio 1.0 (kpVisibility, korostus 40 %); kauppaversio ja hälytysajo', () => {
  const p = P.rovaniemi, now = new Date(Date.UTC(2026, 11, 15, 15)), mlat = C.magLat(p.lat, p.lon);
  for(const kp of [1, 3, 6]){
    const n = C.computeNight(p.lat, p.lon, now, {cloudAt: () => ({factor: 1, pct: 0}), kpBlockAt: d => ({t: new Date(C.kpBlockStart(d.getTime())), kp})});
    assert.equal(n.kind, 'ok');
    for(const h of n.hours) assert.equal(h.aur.p, C.kpVisibility(kp, mlat).p);
    assert.equal(n.best.good, n.best.max >= C.NIGHT_CFG.goodMin);
  }
});
