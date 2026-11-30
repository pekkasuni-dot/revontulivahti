// Datan varajakelun valvonta (Julkaisutarkastus 3, V1): ajon tunniste ja vertailu.
import test from 'node:test';
import assert from 'node:assert/strict';
import {metaRun, compareMeta, isBad, WATCH_FILES} from '../scripts/r2-watch.mjs';

test('metaRun: run ms, run ISO, muuten 1. aika-askel', () => {
  assert.equal(metaRun({run: 1764500000000, times: ['2026-11-30T00:00:00Z']}), 1764500000000);
  assert.equal(metaRun({run: '2026-11-30T06:00:00Z'}), Date.parse('2026-11-30T06:00:00Z'));
  assert.equal(metaRun({times: ['2026-11-30T03:00:00Z', '2026-11-30T04:00:00Z']}), Date.parse('2026-11-30T03:00:00Z'));
  assert.equal(metaRun({}), null); assert.equal(metaRun(null), null); assert.equal(metaRun({run: 'roskaa'}), null);
});
test('compareMeta: sama, jäljessä, edellä, puuttuu', () => {
  const m = iso => ({ok: true, meta: {run: iso}});
  assert.equal(compareMeta(m('2026-11-30T06:00:00Z'), m('2026-11-30T06:00:00Z')).state, 'same');
  const b = compareMeta(m('2026-11-30T12:00:00Z'), m('2026-11-30T06:00:00Z'));
  assert.equal(b.state, 'behind'); assert.equal(b.lagH, 6);
  assert.equal(compareMeta(m('2026-11-30T06:00:00Z'), m('2026-11-30T12:00:00Z')).state, 'ahead');
  assert.equal(compareMeta(m('2026-11-30T06:00:00Z'), {ok: false, status: 404}).state, 'mirror-missing');
  assert.equal(compareMeta({ok: false, status: 503}, m('2026-11-30T06:00:00Z')).state, 'pages-missing');
  assert.equal(compareMeta({ok: true, meta: {}}, m('2026-11-30T06:00:00Z')).state, 'unknown');
});
test('vain jäljessä oleva tai puuttuva R2 on virhe', () => {
  assert.ok(isBad('behind')); assert.ok(isBad('mirror-missing'));
  for(const s of ['same', 'ahead', 'pages-missing', 'unknown']) assert.ok(!isBad(s), s);
  assert.ok(WATCH_FILES.length >= 7 && WATCH_FILES.every(f => /^data\/.+-meta\.json$/.test(f)));
});
