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

// Isokronit (päätös 165, Guiden Alueet-tila).
import {ISO, parseIso, isoBody, shapeIso} from '../workers/reitti/src/reitti.js';
test('isokroni: parametrit, enintään 60 min ja 10 väliä', () => {
  assert.deepEqual(parseIso('25.72941,66.50389', '30,15,60'), {pt: [25.7294, 66.5039], mins: [15, 30, 60]});
  for(const [p, m] of [['25.7,66.5', '90'], ['25.7,66.5', '0'], ['25.7,66.5', 'x'], ['2.3,48.8', '30'], [null, '30'], ['25.7,66.5', null], ['25.7,66.5', '1,2,3,4,5,6,7,8,9,10,11']])
    assert.equal(parseIso(p, m), null, p + ' ' + m);
  assert.deepEqual(isoBody({pt: [25.7, 66.5], mins: [15, 60]}), {locations: [[25.7, 66.5]], range: [900, 3600], range_type: 'time'});
  assert.ok(ISO.maxMin === 60);
});
test('isokroni: muoto nousevassa järjestyksessä, MultiPolygon, rikkinäinen = null', () => {
  const ring = n => Array.from({length: n}, (_, i) => [25.7 + Math.cos(i / n * 6.283) * 0.3, 66.5 + Math.sin(i / n * 6.283) * 0.1]).concat([[25.7 + 0.3, 66.5]]);
  const out = shapeIso({features: [
    {geometry: {type: 'Polygon', coordinates: [ring(200)]}, properties: {value: 3600}},
    {geometry: {type: 'MultiPolygon', coordinates: [[ring(40)], [ring(10)]]}, properties: {value: 900}}]});
  assert.deepEqual(out.r.map(x => x.min), [15, 60]);
  assert.equal(out.r[0].polys.length, 2);
  assert.ok(out.r[1].polys[0][0].length < 200);
  assert.equal(shapeIso({features: []}), null);
  assert.equal(shapeIso(null), null);
});
test('isokroni: Worker ilman avainta 503, väärät parametrit 400, avain otsakkeessa', async () => {
  assert.equal((await handle(req('/isokroni?p=25.7,66.5&min=30'), {})).status, 503);
  assert.equal((await handle(req('/isokroni?p=25.7,66.5&min=120'), {ORS_API_KEY: 'k'})).status, 400);
  let seen = null;
  const f = async (u, o) => { seen = {u, o}; return new Response(JSON.stringify({features: [{geometry: {type: 'Polygon', coordinates: [[[25, 66], [26, 66], [26, 67], [25, 66]]]}, properties: {value: 1800}}]}), {status: 200}); };
  const res = await handle(req('/isokroni?p=25.7,66.5&min=30'), {ORS_API_KEY: 'salainen'}, null, f);
  assert.equal(res.status, 200);
  assert.equal(seen.o.headers.authorization, 'salainen');
  assert.ok(!seen.u.includes('salainen') && !seen.o.body.includes('salainen'));
  assert.deepEqual((await res.json()).r[0].min, 30);
  const bad = await handle(req('/isokroni?p=25.7,66.5&min=30'), {ORS_API_KEY: 'k'}, null, async () => new Response('{"error":{"code":3002}}', {status: 429}));
  assert.equal(bad.status, 503);
});
