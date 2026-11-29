// gh-pagesin julkaisu (.github/actions/publish-pages/publish.sh, vaihe 3 / Julkaisutarkistus 2 kohdat 3.1, 3.3, 3.5):
// paikallinen bare-repo file://-osoitteessa (uploadpack.allowFilter = kuten GitHub). Tarkistaa:
// - vain puurakenne haetaan (julkaisijan repoon ei tule gh-pagesin vanhoja datablobeja),
// - sovelluskoodi mainista, vanha data säilyy, uusi data päälle, poistuneet sovellushakemiston tiedostot häviävät,
// - sama sisältö -> ei uutta commitia,
// - kaksi samanaikaista julkaisua: kummankin data päätyy gh-pagesille (lease + uusinta, ei concurrency-ryhmää),
// - gh-pages on aina yksi orpokommitti.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = path.resolve('.github/actions/publish-pages/publish.sh');
// Kuten GitHubin ajokone: ei kehittäjän omia git-asetuksia (allekirjoitus, push.negotiate).
const ENV = {...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1'};
const git = (cwd, ...a) => execFileSync('git', a, {cwd, encoding: 'utf8', env: ENV, stdio: ['ignore', 'pipe', 'pipe']}).trim();
const write = (f, s) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, s); };

function setup(){
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-'));
  const bare = path.join(root, 'remote.git');
  git(root, 'init', '-q', '--bare', '-b', 'main', bare);
  git(bare, 'config', 'uploadpack.allowFilter', 'true');
  git(bare, 'config', 'uploadpack.allowAnySHA1InWant', 'true');
  const seed = path.join(root, 'seed');
  git(root, 'init', '-q', '-b', 'main', seed);
  for(const f of ['index.html', 'i18n.js', 'alert-texts.js', 'aurora-core.js', 'features.js', 'sw.js', 'manifest.webmanifest',
    'icons/a.png', 'lib/x.js', 'vendor/v.css', 'data/cameras.json', 'data/kunnat.json', 'pages/sw.js', 'pages/robots.txt', 'ios/big.bin']) write(path.join(seed, f), f + ' v2\n');
  git(seed, 'add', '-A'); git(seed, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'main');
  git(seed, 'push', '-q', bare, 'main');
  // Vanha gh-pages: vanha sovellus + data + poistettava tiedosto icons/vanha.png ja embed/.
  const pages = path.join(root, 'pages');
  git(root, 'init', '-q', '-b', 'gh-pages', pages);
  for(const f of ['index.html', '404.html', 'i18n.js', 'lib/x.js', 'icons/vanha.png', 'embed/youtube.html', 'dev/vanha.js', 'esikatselu/haara/index.html']) write(path.join(pages, f), f + ' v1\n');
  write(path.join(pages, 'data/clouds-ecmwf-meta.json'), '{"run":1}\n');
  write(path.join(pages, 'data/big-old.json'), 'x'.repeat(200000));
  git(pages, 'add', '-A'); git(pages, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'pages');
  git(pages, 'push', '-q', bare, 'gh-pages');
  // Julkaisija: kuten actions/checkout (main, token) - tässä tavallinen klooni.
  const work = path.join(root, 'work');
  git(root, 'clone', '-q', '--depth=1', 'file://' + bare, work);
  return {root, bare, work};
}
function publish(work, src, label = 'Testi'){
  return new Promise((res, rej) => {
    const p = spawn('bash', [SCRIPT], {cwd: work, env: {...ENV, PUBLISH_TEST: '1', LABEL: label, SRC: src}});
    let out = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', c => c === 0 ? res(out) : rej(new Error('exit ' + c + '\n' + out)));
  });
}
const show = (bare, p) => git(bare, 'show', 'gh-pages:' + p);

test('julkaisu: vain puu haetaan, sovellus mainista, data päälle, vanhat sovellustiedostot pois', async () => {
  const {bare, work, root} = setup();
  const src = path.join(root, 'out1'); write(path.join(src, 'clouds-ecmwf-meta.json'), '{"run":2}\n');
  const out = await publish(work, src);
  assert.match(out, /Julkaistu: gh-pages/);
  assert.equal(show(bare, 'data/clouds-ecmwf-meta.json'), '{"run":2}');
  // Päätös 101: sovellus vain dev/-kansiossa, juuressa ei sovellusta; juuren sw.js = pages/sw.js (poistaa itsensä).
  assert.equal(show(bare, 'dev/index.html'), 'index.html v2');
  assert.equal(show(bare, 'dev/lib/x.js'), 'lib/x.js v2');
  assert.equal(show(bare, 'dev/icons/a.png'), 'icons/a.png v2');
  assert.equal(show(bare, 'sw.js'), 'pages/sw.js v2');
  assert.equal(show(bare, 'robots.txt'), 'pages/robots.txt v2');
  assert.equal(show(bare, 'data/kunnat.json'), 'data/kunnat.json v2');
  assert.equal(show(bare, 'data/cameras.json'), 'data/cameras.json v2');
  assert.equal(show(bare, 'esikatselu/haara/index.html'), 'esikatselu/haara/index.html v1');   // esikatselu säilyy
  assert.equal(git(bare, 'show', 'gh-pages:data/big-old.json').length, 200000);               // vanha data säilyy
  const files = git(bare, 'ls-tree', '-r', '--name-only', 'gh-pages').split('\n');
  assert.ok(!files.includes('icons/vanha.png') && !files.some(f => f.startsWith('embed/')) && !files.includes('ios/big.bin'));
  for(const f of ['index.html', '404.html', 'i18n.js', 'lib/x.js', 'manifest.webmanifest', 'dev/vanha.js', 'dev/sw.js', 'pages/sw.js', 'dev/data/cameras.json'])
    assert.ok(!files.includes(f), f + ' ei saa olla gh-pagesilla');
  assert.equal(git(bare, 'rev-list', '--count', 'gh-pages'), '1');                            // orpokommitti
  // Vanhaa isoa datablobia ei ladattu julkaisijalle (blob:none).
  const big = git(bare, 'rev-parse', 'gh-pages:data/big-old.json');
  const missing = git(work, 'rev-list', '--objects', '--missing=print', 'refs/remotes/origin/main', 'FETCH_HEAD').split('\n');
  assert.ok(missing.includes('?' + big), 'vanha datablob ladattiin julkaisijalle');
});

test('sama sisältö -> ei uutta commitia; tyhjä data -> ei julkaisua', async () => {
  const {bare, work, root} = setup();
  const src = path.join(root, 'out1'); write(path.join(src, 'a.json'), '{}\n');
  await publish(work, src);
  const tip = git(bare, 'rev-parse', 'gh-pages');
  assert.match(await publish(work, src), /Ei muutoksia/);
  assert.equal(git(bare, 'rev-parse', 'gh-pages'), tip);
  const empty = path.join(root, 'empty'); fs.mkdirSync(empty);
  assert.match(await publish(work, empty), /Ei uutta dataa/);
  assert.equal(git(bare, 'rev-parse', 'gh-pages'), tip);
});

test('kaksi samanaikaista julkaisua: kummankin data päätyy gh-pagesille', async () => {
  const {bare, work, root} = setup();
  const work2 = path.join(root, 'work2');
  git(root, 'clone', '-q', '--depth=1', 'file://' + bare, work2);
  const s1 = path.join(root, 'o1'), s2 = path.join(root, 'o2');
  for(let i = 0; i < 20; i++){ write(path.join(s1, `wind-${i}.json`), `{"a":${i}}\n`); write(path.join(s2, `clouds-${i}.json`), `{"b":${i}}\n`); }
  await Promise.all([publish(work, s1, 'A'), publish(work2, s2, 'B')]);
  for(let i = 0; i < 20; i++){
    assert.equal(show(bare, `data/wind-${i}.json`), `{"a":${i}}`);
    assert.equal(show(bare, `data/clouds-${i}.json`), `{"b":${i}}`);
  }
  assert.equal(git(bare, 'rev-list', '--count', 'gh-pages'), '1');
});
