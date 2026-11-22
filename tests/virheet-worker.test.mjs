// JS-virheiden vastaanotto-Worker (päätös 84): vain neljä kenttää, siistiminen, koostaminen ja rajat.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseReport, sanitize, LIMITS} from '../workers/virheet/src/virhe.js';
import {handle} from '../workers/virheet/src/index.js';

const kv = () => { const m = new Map(), meta = new Map();
  return {m, meta, get: async k => m.get(k) ?? null, put: async (k, v, o) => { m.set(k, v); if(o && o.metadata) meta.set(k, o.metadata); }}; };
const now = Date.parse('2026-11-22T20:00:00Z');
const body = (o = {}) => JSON.stringify({msg: 'TypeError: x is undefined', stack: 'at f (capacitor://localhost/index.html?v=abc:120:5)\nat g', ver: 'v1.408', platform: 'ios', ...o});
const req = (b, ip = '1.2.3.4') => new Request('https://x/v1/virhe', {method: 'POST', body: b, headers: {'cf-connecting-ip': ip}});

test('vain virheteksti, pino, versio ja alusta; muut kentät pois', () => {
  const p = parseReport(body({lat: 66.5, lon: 25.7, dev: 'laite123', place: 'Koti'}));
  assert.equal(p.ok, true);
  assert.deepEqual(Object.keys(p.record).sort(), ['msg', 'platform', 'stack', 'ver']);
  assert.equal(parseReport(body({platform: 'windows'})).error, 'platform');
  assert.equal(parseReport(body({ver: 'x y'})).error, 'ver');
  assert.equal(parseReport(body({msg: ''})).error, 'msg');
  assert.equal(parseReport('{').error, 'json');
});
test('siistiminen: osoitteista tiedostonimi, koordinaatit ja pitkät numerot pois, pituusraja', () => {
  assert.equal(sanitize('at f (capacitor://localhost/index.html?v=abc:120:5)', 200), 'at f (index.html)');
  assert.equal(sanitize('fetch https://pekkasuni-dot.github.io/x/data/e7d-3-4.json?run=2026112200 failed', 200), 'fetch e7d-3-4.json failed');
  assert.equal(sanitize('bad point 66.50321, 25.73000 id 1234567', 200), 'bad point #, # id #');
  assert.equal(sanitize('a'.repeat(500), LIMITS.msgMax).length, LIMITS.msgMax);
});
test('Worker: sama virhe koostetaan, metatiedot listausta varten, IP-raja ja päiväraja', async () => {
  const env = {VIRHEET: kv()};
  assert.equal((await handle(req(body()), env, now)).status, 200);
  assert.equal((await handle(req(body()), env, now + 1000)).status, 200);
  const keys = [...env.VIRHEET.m.keys()].filter(k => k.startsWith('e:'));
  assert.equal(keys.length, 1);
  const rec = JSON.parse(env.VIRHEET.m.get(keys[0]));
  assert.equal(rec.n, 2);
  assert.equal(rec.stack.includes('?v='), false);
  assert.deepEqual(env.VIRHEET.meta.get(keys[0]), {n: 2, msg: 'TypeError: x is undefined', ver: 'v1.408', platform: 'ios'});
  for(let i = 2; i < LIMITS.ipPerDay; i++) await handle(req(body({msg: 'virhe ' + i})), env, now);
  assert.equal((await handle(req(body()), env, now)).status, 429);           // IP-raja
  assert.equal((await handle(req(body(), '5.6.7.8'), env, now)).status, 200);  // toinen IP
  env.VIRHEET.m.set('n:2026-11-22', String(LIMITS.globalPerDay));
  assert.equal((await handle(req(body(), '9.9.9.9'), env, now)).status, 429); // päiväraja
  assert.equal([...env.VIRHEET.m.keys()].some(k => k.includes('1.2.3.4')), false);
  assert.equal((await handle(new Request('https://x/v1/virhe', {method: 'GET'}), env, now)).status, 404);
  assert.equal((await handle(req('x'.repeat(LIMITS.bodyMax + 1)), env, now)).status, 413);
});

// Sovelluksen puoli (aurora-core.js): sama siistiminen kuin Workerissa ja laitekohtaiset rajat.
import {createRequire} from 'node:module';
const C = createRequire(import.meta.url)('../aurora-core.js');
test('sovellus: errSanitize = Workerin sanitize, laiteraja 3 / istunto ja 10 / vrk, sama virhe kerran', () => {
  for(const s of ['at f (capacitor://localhost/index.html?v=abc:120:5)', 'bad point 66.50321, 25.73000 id 1234567', 'x\u0001y', 'a'.repeat(400)])
    assert.equal(C.errSanitize(s, 300), sanitize(s, 300));
  const now = Date.parse('2026-11-22T20:00:00Z'), sent = new Set();
  let st = null;
  const go = m => { const d = C.errReportDecide(m, 'at f', 'v1.408', 'android', st, sent, now); if(d.send){ sent.add(d.key); st = d.st; } return d; };
  const d = go('virhe 1');
  assert.deepEqual(Object.keys(d.body).sort(), ['msg', 'platform', 'stack', 'ver']);
  assert.equal(parseReport(JSON.stringify(d.body)).ok, true);
  assert.equal(go('virhe 1').send, false);   // sama virhe
  go('virhe 2'); go('virhe 3');
  assert.equal(go('virhe 4').send, false);   // istuntoraja 3
  assert.equal(C.errReportDecide('uusi', '', 'v', 'ios', {day: '2026-11-22', n: 10}, new Set(), now).send, false);   // vrk-raja
  assert.equal(C.errReportDecide('uusi', '', 'v', 'ios', {day: '2026-11-21', n: 10}, new Set(), now).send, true);    // uusi päivä
  assert.equal(C.errReportDecide('Script error.', '', 'v', 'ios', null, new Set(), now).send, false);
});

// Roskaviestit eivät kuluta KV:n kirjoituskiintiötä: rajan ylittävä tai viallinen pyyntö = 0 kirjoitusta.
test('Worker: rajan ylittävä ja viallinen pyyntö eivät kirjoita KV:hen, kirjoituksia enintään 3 / ilmoitus', async () => {
  const env = {VIRHEET: kv()};
  let puts = 0; const put = env.VIRHEET.put; env.VIRHEET.put = async (...a) => { puts++; return put(...a); };
  await handle(req(body()), env, now);
  assert.equal(puts, 3);
  for(let i = 1; i < LIMITS.ipPerDay; i++) await handle(req(body({msg: 'r ' + i})), env, now);
  const before = puts;
  for(let i = 0; i < 50; i++) await handle(req(body({msg: 'roska ' + i})), env, now);   // sama IP: raja täynnä
  for(let i = 0; i < 50; i++) await handle(req('{"msg":""}', '7.7.7.' + i), env, now);  // viallinen
  assert.equal(puts, before);
  env.VIRHEET.m.set('n:2026-11-22', String(LIMITS.globalPerDay));
  for(let i = 0; i < 50; i++) await handle(req(body({msg: 'x ' + i}), '8.8.' + i + '.1'), env, now);   // päiväkatto
  assert.equal(puts, before);
  assert.ok(LIMITS.globalPerDay * 3 < 1000);   // KV:n ilmaistaso 1 000 kirjoitusta / vrk
});
