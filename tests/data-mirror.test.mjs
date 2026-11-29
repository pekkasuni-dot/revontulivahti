// Datan varajakelu (päätös 106): AuroraCore.dataFetchPlan / dataPrimaryDown.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const A = createRequire(import.meta.url)('../aurora-core.js');
const P = 'https://pekkasuni-dot.github.io/revontulivahti/', M = A.DATA_MIRROR.base;
const urls = plan => plan.map(x => x.url);

test('varaosoite: data.suniapps.com, aikakatkaisu 5-8 s', () => {
  assert.equal(M, 'https://data.suniapps.com/');
  assert.ok(A.DATA_MIRROR.primaryTimeoutMs >= 5000 && A.DATA_MIRROR.primaryTimeoutMs <= 8000);
});
test('pääosoite ensin, sitten sama polku varaosoitteesta', () => {
  assert.deepEqual(urls(A.dataFetchPlan('data/clouds-ecmwf-meta.json', {base: P, mirror: M})),
    [P + 'data/clouds-ecmwf-meta.json', M + 'data/clouds-ecmwf-meta.json']);
  const q = 'data/clouds-harmonie-step03.json?run=2026113006';
  assert.deepEqual(urls(A.dataFetchPlan(q, {base: P, mirror: M})), [P + q, M + q]);
});
test('pääosoite alhaalla istunnossa -> varaosoite ensin', () => {
  const p = A.dataFetchPlan('data/e7d-3-4.json', {base: P, mirror: M, primaryDown: true});
  assert.deepEqual(p.map(x => x.mirror), [true, false]);
});
test('Dev-testi: pääosoite estetty -> vain varaosoite', () => {
  assert.deepEqual(urls(A.dataFetchPlan('data/cameras.json', {base: P, mirror: M, blockPrimary: true})), [M + 'data/cameras.json']);
});
test('ei varaosoitetta: muut kuin data/-polut, ei DATA_BASEa (paikallinen kehitys), ei varaosoitetta', () => {
  const noaa = 'https://services.swpc.noaa.gov/x.json';
  assert.deepEqual(urls(A.dataFetchPlan(noaa, {base: P, mirror: M})), [noaa]);
  assert.deepEqual(urls(A.dataFetchPlan('lib/oss-licenses.json', {base: P, mirror: M})), ['lib/oss-licenses.json']);
  assert.deepEqual(urls(A.dataFetchPlan('data/x.json', {base: '', mirror: M})), ['data/x.json']);
  assert.deepEqual(urls(A.dataFetchPlan('data/x.json', {base: P, mirror: ''})), [P + 'data/x.json']);
});
test('pääosoite alhaalla: verkkovirhe, aikakatkaisu, 5xx; ei 404', () => {
  for(const k of ['network', 'timeout', 500, 502, 503, 408, 429]) assert.equal(A.dataPrimaryDown(k), true, String(k));
  for(const k of [404, 403, 400]) assert.equal(A.dataPrimaryDown(k), false, String(k));
});
