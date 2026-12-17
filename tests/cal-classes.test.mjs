// Kalibroidun Mahdollisuuden luokat (päätös 170, 17.12.2026): aurora-core.js CAL_CLASSES / calClass.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const C = createRequire(import.meta.url)('../aurora-core.js');

test('calClass: rajat 10 / 20 / 50', () => {
  assert.deepEqual(C.CAL_CLASSES, {weak: 10, mid: 20, good: 50});
  assert.deepEqual([0, 9.9, 10, 19.9, 20, 49.9, 50, 100].map(C.calClass),
    ['vweak', 'vweak', 'weak', 'weak', 'mid', 'mid', 'good', 'good']);
  assert.equal(C.calClass(null), null);
  assert.equal(C.calClass(NaN), null);
});
