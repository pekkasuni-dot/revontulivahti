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
