// Päätös 101 (29.11.2026): verkkoversio pois julkisesta käytöstä. Pagesin juuressa ei sovellusta (publish-pages.test.mjs),
// Dev-latain hakee mainin sovelluksen kansiosta dev/, kopiot noindex, juuren robots.txt kieltää dev/ ja esikatselu/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('index.html: robots noindex (dev/- ja esikatselu/-kopiot)', () => {
  assert.match(read('index.html'), /<meta name="robots" content="noindex[^"]*">/);
});
test('Dev-latain: main = Pagesin dev/, esikatselu ennallaan', () => {
  const l = read('scripts/app-dev-loader.html');
  assert.match(l, /src === 'main' \? PAGES \+ 'dev\/'/);
  assert.match(l, /PAGES \+ 'esikatselu\/' \+ src \+ '\/'/);
});
test('pages/robots.txt kieltää dev/ ja esikatselu/; pages/sw.js poistaa itsensä', () => {
  const r = read('pages/robots.txt');
  for(const p of ['/revontulivahti/dev/', '/revontulivahti/esikatselu/']) assert.ok(r.includes('Disallow: ' + p), p);
  const sw = read('pages/sw.js');
  assert.match(sw, /registration\.unregister\(\)/);
  assert.match(sw, /caches\.delete/);
});
test('publish.sh: ei omaa 404-sivua eikä sovellusta juuressa', () => {
  const s = read('.github/actions/publish-pages/publish.sh');
  assert.match(s, /GONE="[^"]*\b404\.html\b[^"]*\bindex\.html\b/);
  assert.ok(!/ROOT_FILES="[^"]*index\.html/.test(s));
});
test('julkaisevat työnkulut hakevat publish-pagesin mainista (ref: main)', () => {
  const dir = new URL('../.github/workflows/', import.meta.url);
  for(const f of fs.readdirSync(dir)){
    const y = fs.readFileSync(new URL(f, dir), 'utf8');
    if(!y.includes('uses: ./.github/actions/publish-pages')) continue;
    assert.match(y, /sparse-checkout: \.github\/actions\n(?:.*\n){0,4}?\s+ref: main\n/, f);
  }
});
