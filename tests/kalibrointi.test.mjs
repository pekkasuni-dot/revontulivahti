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
  for(const k of ['B', 'vanha']) for(let i = 1; i < C.CAL.nyt[k].length; i++) assert.ok(C.CAL.nyt[k][i] >= C.CAL.nyt[k][i - 1], k + i);
});

test('calOval + calNow: arvot = sovitukset (B: kalibrointi-1000, 1000 R; vanha: kalibrointi, 2300 R)', () => {
  const lue = f => JSON.parse(fs.readFileSync(new URL('../docs/raportit/' + f, import.meta.url)));
  for(const [k, dir] of [['B', 'kalibrointi-1000'], ['vanha', 'kalibrointi']]){
    const J = lue(dir + '/sovitus-kp.json').uusi;
    for(const n of ['oval', 'oval7']) for(const o of ['ilta', 'aamu']){
      const f = J[`${n}_B`][o];
      assert.deepEqual(C.CAL[n][k][o], [f.d50, f.s, f.pmax], `${n} ${k} ${o}`);
    }
  }
  assert.deepEqual(C.CAL.nyt.B, lue('kalibrointi-1000/sovitus-nyt.json').cal_nyt.B);
});

test('ovalChance: p kasvaa Kp:n mukana, 0..100, ilta/aamu MLT:stä', () => {
  const g = C.ovalGeo(67.37, 26.63), t = new Date('2025-01-10T21:00Z');
  let prev = -1;
  for(const kp of [0, 1, 2, 3, 4, 5, 7, 9]){ const v = C.ovalChance(kp, g, t); assert.ok(v.p >= prev && v.p <= 100 && v.pOld >= 0); prev = v.p; assert.equal(v.raw, C.ovalVisibility(kp, g, t).p); }
  assert.equal(C.calOval(0, 6, 'B'), C.calOval(0, 6.5, 'B'));
  assert.notEqual(C.calOval(0, 6, 'B'), C.calOval(0, 22, 'B'));
});

test('calBlendNow: kuluva hetki = Nyt-arvo, liukuu Kp-ennusteeseen CAL.nowBlendH:ssa', () => {
  const now = new Date('2026-12-16T18:00:00Z'), H = 3600e3, aur = {p: 20, pOld: 10, kp: 1.7};
  const n = {p: 39, pOld: 42};
  assert.equal(C.calBlendNow(aur, n, now, now).p, 39);
  assert.equal(C.calBlendNow(aur, n, now, now).pOld, 42);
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
