// Reitti-Worker (8.12.2026): pisteiden tarkistus, avain vain otsakkeessa, viivan yksinkertaistus, virhetilat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {REITTI, parsePts, upstreamBody, shapeRoute, simplify} from '../workers/reitti/src/reitti.js';
import {handle} from '../workers/reitti/src/index.js';

const req = (p, m = 'GET') => new Request('https://x' + p, {method: m});
const Q = '/reitti?p=25.72941,66.50389;25.8,66.75';
const line = n => Array.from({length: n}, (_, i) => [25.7 + i * 0.001, 66.5 + (i % 2) * 0.00001]);   // lähes suora
const GJ = coords => ({features: [{geometry: {coordinates: coords}, properties: {way_points: [0, coords.length - 1],
  summary: {distance: 12345, duration: 900}, segments: [{distance: 12345, duration: 900}]}}]});

test('pisteet: 2–12, alueen sisällä, pyöristys 4 desimaaliin', () => {
  assert.deepEqual(parsePts('25.72941,66.50389;25.8,66.75'), [[25.7294, 66.5039], [25.8, 66.75]]);
  for(const q of [null, '', '25.7,66.5', '25.7,66.5;2.3,48.8', 'a,b;c,d', '25.7,66.5;25.8,66.7;' + '25.7,66.5;'.repeat(11) + '25.7,66.5'])
    assert.equal(parsePts(q), null, String(q));
  assert.ok(parsePts('18.95,69.65;20.2,67.85'));   // Tromssa -> Kiiruna
});
test('ylävirran pyyntö: pisteet ja tiehaun säde, ei avainta rungossa', () => {
  const b = upstreamBody([[25.7, 66.5], [25.8, 66.7]]);
  assert.deepEqual(b.radiuses, [REITTI.snapM, REITTI.snapM]);
  assert.equal(b.instructions, false);
});
test('yksinkertaistus säilyttää päät ja reittipisteet', () => {
  const c = line(200), s = simplify(c, [0, 80, 199]);
  assert.ok(s.c.length < 20, 'pisteitä ' + s.c.length);
  assert.deepEqual(s.w.map(i => s.c[i]), [0, 80, 199].map(i => c[i].map(v => Math.round(v * 1e5) / 1e5)));
});
test('muoto: km, min, osuudet', () => {
  const r = shapeRoute(GJ(line(50)));
  assert.equal(r.km, 12.3); assert.equal(r.min, 15);
  assert.deepEqual(r.legs, [{km: 12.3, min: 15}]);
  assert.equal(r.w[0], 0); assert.equal(r.w[1], r.c.length - 1);
  assert.equal(shapeRoute({features: []}), null);
});
test('reitti: avain Authorization-otsakkeessa, ei osoitteessa; CORS ja välimuisti', async () => {
  let seen;
  const r = await handle(req(Q), {ORS_API_KEY: 'salainen'}, null, async (u, o) => { seen = {u, o}; return new Response(JSON.stringify(GJ(line(30))), {status: 200}); });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.ok(j.c.length >= 2 && j.km === 12.3);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.match(r.headers.get('cache-control'), /max-age=\d+/);
  assert.ok(!seen.u.includes('salainen') && !seen.o.body.includes('salainen'));
  assert.equal(seen.o.headers.authorization, 'salainen');
  assert.deepEqual(JSON.parse(seen.o.body).coordinates[0], [25.7294, 66.5039]);
});
test('virhetilat: huono pyyntö 400, ei avainta 503, ei tietä 422, kiintiö 503, väärä avain 502', async () => {
  const f = s => async () => new Response('{}', {status: s});
  assert.equal((await handle(req('/reitti?p=1,2'), {ORS_API_KEY: 'k'}, null, f(200))).status, 400);
  assert.equal((await handle(req(Q), {}, null, f(200))).status, 503);
  assert.equal((await handle(req(Q), {ORS_API_KEY: 'k'}, null, f(404))).status, 422);
  assert.equal((await handle(req(Q), {ORS_API_KEY: 'k'}, null, f(429))).status, 503);
  assert.equal((await handle(req(Q), {ORS_API_KEY: 'k'}, null, f(401))).status, 502);
  assert.equal((await handle(req('/x'), {ORS_API_KEY: 'k'}, null, f(200))).status, 404);
  assert.equal(await (await handle(req('/tila'), {}, null, f(200))).text(), 'avain puuttuu');
});
test('Workers Logs pois', () => {
  assert.match(fs.readFileSync(new URL('../workers/reitti/wrangler.toml', import.meta.url), 'utf8'), /\[observability\]\s*\nenabled = false/);
});
test('virheen runkoon ORS:n virhekoodi (14.12.2026), ei muuta', async () => {
  const r = await handle(req(Q), {ORS_API_KEY: 'k'}, null, async () => new Response(JSON.stringify({error: {code: 2010, message: 'Could not find routable point 25.8 66.75'}}), {status: 404}));
  assert.equal(r.status, 422);
  assert.equal(await r.text(), 'upstream 404 2010');
});
