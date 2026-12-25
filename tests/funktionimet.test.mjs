// Kaksi samannimistä ylätason funktiota index.html:ssä: jälkimmäinen korvaa edellisen ilman virheilmoitusta (25.12.2026: guideSlice, Pilvianalyysin
// reitti ei piirtynyt ennen kuin ruutuun koski).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('index.html: jokainen ylätason funktio on määritelty vain kerran', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const names = [...html.matchAll(/^(?:async )?function\*? ?([\w$]+)/gm)].map(m => m[1]);
  assert.ok(names.length > 500);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});
