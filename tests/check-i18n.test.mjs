// Päätös 69 (27.11.2026): käännösten tarkistus osana npm testiä (puuttuvat, tyhjät, englanniksi jääneet,
// tarkistusmerkinnät, vanhat sovellusnimet, iOS InfoPlist.strings ja Android strings.xml).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('check-i18n: kaikki kielet ja natiivitekstit kunnossa', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/check-i18n.mjs', import.meta.url))], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^OK: fi\/en\/zh-Hans\/es\/fr/m);
});

// Mallin nimi kootaan ajossa ('model.name.' + id), joten check-i18n ei näe puuttuvaa avainta (25.12.2026: median ja gfs puuttuivat).
test('jokaisella säämallilla on nimi model.name.* kaikilla kielillä', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), i18n = readFileSync(new URL('../i18n.js', import.meta.url), 'utf8');
  const start = html.indexOf('const CLOUD_MODELS = {'), ids = [...html.slice(start, html.indexOf('\n};', start)).matchAll(/^    id:'(\w+)'/gm)].map(m => m[1]);
  assert.ok(ids.length >= 6, 'mallit: ' + ids);
  for(const id of ids) assert.equal(i18n.split("'model.name." + id + "':").length - 1, 5, id);
});
