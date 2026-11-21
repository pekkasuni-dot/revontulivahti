// Julkaisutarkistus 2 kohta 4.15 (22.11.2026): avoimen lähdekoodin lisenssit (lib/oss-licenses.json, scripts/build-licenses.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const J = JSON.parse(fs.readFileSync(new URL('../lib/oss-licenses.json', import.meta.url), 'utf8'));
const DEPS = Object.keys(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).dependencies);

test('lisenssit: jokaisella osalla teksti, mukana sovelluksen riippuvuudet ja käsin listatut osat', () => {
  const names = J.packages.map(p => p.name);
  for(const n of [...DEPS, 'maplibre-gl', 'Sora', 'Lucide', 'Feather', 'Firebase Apple SDK (Cloud Messaging)', 'Firebase Android SDK (firebase-messaging)', 'AndroidX'])
    assert.ok(names.includes(n), 'puuttuu ' + n);
  for(const p of J.packages){
    assert.ok(p.license, 'lisenssi puuttuu ' + p.name);
    assert.ok(J.texts[p.text] && J.texts[p.text].length > 100, 'teksti puuttuu ' + p.name);
  }
  assert.ok(!names.some(n => n.startsWith('@types/')));
});
// Ajan tasalla riippuvuuksiin nähden (vain kun node_modules on asennettu; CI:ssä ei npm installia).
test('lisenssit: lib/oss-licenses.json ajan tasalla', {skip: !fs.existsSync(new URL('../node_modules/maplibre-gl', import.meta.url))}, () => {
  execFileSync(process.execPath, [new URL('../scripts/build-licenses.mjs', import.meta.url).pathname, '--check'], {stdio: 'pipe'});
});
