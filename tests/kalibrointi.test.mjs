// Päätös 166: kalibroitu mahdollisuus (AuroraCore.CAL, calNow, calOval, ovalChance).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const C = createRequire(import.meta.url)('../aurora-core.js');

test('calNow: taulukko, interpolointi, monotoninen, rajat', () => {
  assert.equal(C.calNow(null), null);
  assert.equal(C.calNow(10), C.CAL.nyt.B[10]);
  assert.equal(C.calNow(10.5), (C.CAL.nyt.B[10] + C.CAL.nyt.B[11]) / 2);
  assert.equal(C.calNow(80), C.CAL.nyt.B.at(-1));
  assert.equal(C.calNow(-3), C.CAL.nyt.B[0]);
  for(const k of ['A', 'B']) for(let i = 1; i < C.CAL.nyt[k].length; i++) assert.ok(C.CAL.nyt[k][i] >= C.CAL.nyt[k][i - 1], k + i);
});

test('calOval: sovituksen parametrit = docs/raportit/kalibrointi/sovitus-kp.json', () => {
  const J = JSON.parse(fs.readFileSync(new URL('../docs/raportit/kalibrointi/sovitus-kp.json', import.meta.url))).uusi;
  for(const [n, j] of [['oval', 'oval'], ['oval7', 'oval7']]) for(const k of ['A', 'B']) for(const o of ['ilta', 'aamu']){
    const f = J[`${j}_${k}`][o];
    assert.deepEqual(C.CAL[n][k][o], [f.d50, f.s, f.pmax], `${n} ${k} ${o}`);
  }
});

test('ovalChance: p kasvaa Kp:n mukana, 0..100, ilta/aamu MLT:stä', () => {
  const g = C.ovalGeo(67.37, 26.63), t = new Date('2025-01-10T21:00Z');
  let prev = -1;
  for(const kp of [0, 1, 2, 3, 4, 5, 7, 9]){ const v = C.ovalChance(kp, g, t); assert.ok(v.p >= prev && v.p <= 100 && v.pA >= 0); prev = v.p; assert.equal(v.raw, C.ovalVisibility(kp, g, t).p); }
  assert.equal(C.calOval(0, 6, 'B'), C.calOval(0, 6.5, 'B'));
  assert.notEqual(C.calOval(0, 6, 'B'), C.calOval(0, 22, 'B'));
});

test('calBlendNow: kuluva hetki = Nyt-arvo, liukuu Kp-ennusteeseen CAL.nowBlendH:ssa', () => {
  const now = new Date('2026-12-16T18:00:00Z'), H = 3600e3, aur = {p: 20, pA: 10, kp: 1.7};
  const n = {p: 39, pA: 42};
  assert.equal(C.calBlendNow(aur, n, now, now).p, 39);
  assert.equal(C.calBlendNow(aur, n, now, now).pA, 42);
  const half = C.calBlendNow(aur, n, new Date(now.getTime() + C.CAL.nowBlendH * H / 2), now);
  assert.ok(Math.abs(half.p - 29.5) < 1e-9 && half.kp === 1.7);
  assert.equal(C.calBlendNow(aur, n, new Date(now.getTime() + C.CAL.nowBlendH * H), now).p, 20);
  assert.equal(C.calBlendNow(aur, null, now, now), aur);
  assert.equal(C.calBlendNow(null, n, now, now), null);
});

test('nightFrameClip: pimeä 15:30-08:58 -> 16-07, lyhyt yö ennallaan (Pekka 16.12.2026)', () => {
  const H = 3600e3, d = (h, m = 0) => new Date(Date.UTC(2026, 11, 16, h - 2, m));   // UTC+2
  const a = C.nightFrameClip(d(15, 30), new Date(d(8, 58).getTime() + 24*H), 2);
  assert.equal(a.start.getTime(), d(16).getTime());
  assert.equal(a.end.getTime(), d(7).getTime() + 24*H);
  const b = C.nightFrameClip(d(20), new Date(d(4).getTime() + 24*H), 2);
  assert.equal(b.start.getTime(), d(20).getTime());
  assert.equal(b.end.getTime(), d(4).getTime() + 24*H);
  const c = C.nightFrameClip(d(7, 30), d(8, 58), 2);   // aamu kehyksen jälkeen -> ennallaan
  assert.equal(c.start.getTime(), d(7, 30).getTime());
});

test('weekWindows + kehys: pitkä pimeä (14.40-10.30) päättyy klo 07, ei 06.40 (Pekka 16.12.2026)', () => {
  const now = new Date(Date.UTC(2026, 11, 16, 10));   // klo 12 UTC+2
  const ws = C.weekWindows(68.5, 25.5, now, {nights: 3, maxHours: 16, polarFrom: 16, polarTo: 8, frameOff: 2});
  for(const w of ws.filter(w => !w.none)){
    const loc = new Date(w.end.getTime() + 2*3600e3);
    assert.equal(loc.getUTCHours() * 60 + loc.getUTCMinutes() <= 7*60, true);
    assert.ok(w.end - w.start <= 16*3600e3);
  }
});

test('aamu kehyksen jälkeen: Tänä yönä ja 7 vrk:n yö 1 = tuleva yö 16-07 (Pekka 18.12.2026)', () => {
  // 69,01° N 20,90° E, klo 9.37 UTC+2: pimeää vielä ~10.09 asti -> ennen näkyi vain 9.37-10.09.
  const H = 3600e3, now = new Date(Date.UTC(2026, 11, 18, 7, 37)), loc = d => new Date(d.getTime() + 2*H);
  assert.equal(C.nightFrameNext(now, 2).getTime(), Date.UTC(2026, 11, 18, 14));
  assert.equal(C.nightFrameNext(new Date(Date.UTC(2026, 11, 18, 0)), 2), null);   // klo 2 yöllä: yö käynnissä
  assert.equal(C.nightFrameNext(new Date(Date.UTC(2026, 11, 18, 15)), 2), null);  // klo 17
  const src = {cloudAt: () => null, kpBlockAt: () => null, frameOff: 2};
  const n = C.computeNight(69.01, 20.9, now, src);
  assert.equal(n.kind, 'ok');
  assert.equal(n.startsNow, false);
  assert.equal(loc(n.start).getUTCHours(), 16);
  assert.equal(n.end.getTime(), Date.UTC(2026, 11, 19, 5));   // 07.00 seuraavana aamuna
  const w = C.weekWindows(69.01, 20.9, now, {nights: 2, maxHours: 16, polarFrom: 16, polarTo: 8, frameOff: 2})[0];
  assert.equal(w.startsNow, false);
  assert.equal(w.start.getTime(), n.start.getTime());
  assert.equal(w.end.getTime(), n.end.getTime());
  // Ilman kehystä (versio 1.0) ennallaan: alkaa nyt.
  const v10 = C.computeNight(69.01, 20.9, now, {cloudAt: () => null, kpBlockAt: () => null});
  assert.equal(v10.start.getTime(), now.getTime());
  // Yöllä klo 2 kaavio alkaa yhä nykyhetkestä.
  const night = new Date(Date.UTC(2026, 11, 18, 0));
  const m = C.computeNight(69.01, 20.9, night, src);
  assert.equal(m.startsNow, true);
  assert.equal(m.start.getTime(), night.getTime());
});
