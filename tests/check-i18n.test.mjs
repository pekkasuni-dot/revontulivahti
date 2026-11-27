// Päätös 69 (27.11.2026): käännösten tarkistus osana npm testiä (puuttuvat, tyhjät, englanniksi jääneet,
// tarkistusmerkinnät, vanhat sovellusnimet, iOS InfoPlist.strings ja Android strings.xml).
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('check-i18n: kaikki kielet ja natiivitekstit kunnossa', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/check-i18n.mjs', import.meta.url))], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^OK: fi\/en\/zh-Hans\/es\/fr/m);
});
