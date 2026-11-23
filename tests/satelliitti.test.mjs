import test from 'node:test';
import assert from 'node:assert/strict';
import {geom, latestTime, pickTime, wmsUrl} from '../workers/satelliitti/src/sat.js';

test('latestTime lukee aikaulottuvuuden viimeisen jakson lopun', () => {
  const caps = '<Layer><Name>mtg_fd:ir105_hrfi</Name><Dimension name="time" units="ISO8601">2024-09-23T00:00:00.000Z/2026-10-30T07:50:00.000Z/PT10M</Dimension></Layer>';
  assert.equal(latestTime(caps, 'mtg_fd:ir105_hrfi').toISOString(), '2026-10-30T07:50:00.000Z');
  assert.equal(latestTime(caps, 'muu'), null);
});
test('pickTime: tuorein 10 min jakso, ei tulevaisuudesta', () => {
  const avail = Date.parse('2026-10-30T07:50:00Z');
  assert.equal(pickTime(avail, Date.parse('2026-10-30T08:03:00Z')).toISOString(), '2026-10-30T07:50:00.000Z');
  assert.equal(pickTime(Date.parse('2026-10-30T09:00:00Z'), Date.parse('2026-10-30T08:03:00Z')).toISOString(), '2026-10-30T08:00:00.000Z');
});
test('geom ja wmsUrl vastaavat sovelluksen SAT-asetuksia', () => {
  const g = geom([-2, 54, 42, 72.5], 1100);
  assert.equal(g.width, 1100); assert.equal(g.height, 1070);
  assert.equal(g.bbox.split(',').length, 4);
  const u = wmsUrl('mtg_fd:ir105_hrfi', new Date('2026-10-30T07:50:00Z'), g);
  assert.match(u, /crs=EPSG:3857&bbox=-222639,7170156,4675419,11935769&width=1100&height=\d+&format=image\/png&transparent=true&time=2026-10-30T07:50:00Z$/);
});

// --- Vaihe 3 (2026-11-23): herätyksen ohitus, tasokohtainen GetCapabilities, kameratila R2:een ---
import {freshEnough, layerCapsUrl} from '../workers/satelliitti/src/sat.js';
import {cameraKeyOk, validCameraStatus} from '../workers/satelliitti/src/camera.js';
import worker from '../workers/satelliitti/src/index.js';

function bucket(init = {}){
  const m = new Map(Object.entries(init));
  return {m, async get(k){ if(!m.has(k)) return null; const v = m.get(k);
      return {json: async () => JSON.parse(v), text: async () => v, arrayBuffer: async () => new TextEncoder().encode(v).buffer,
        httpMetadata: {contentType: 'application/json'}, uploaded: new Date(0)}; },
    async put(k, v){ m.set(k, typeof v === 'string' ? v : 'png'); }};
}
const ENV = b => ({SAT_BUCKET: b, SAT_LAYER: 'mtg_fd:ir105_hrfi', SAT_BBOX: '-2,54,42,72.5', SAT_WIDTH: '1100', KAMERA_AVAIN: 'salainen'});
const CTX = {waitUntil(){}};

test('freshEnough: alle 10 min vanha kuva -> ohitus', () => {
  const now = Date.parse('2026-11-23T08:09:00Z');
  assert.equal(freshEnough('2026-11-23T08:00:00.000Z', now), true);
  assert.equal(freshEnough('2026-11-23T07:59:00.000Z', now), false);
  assert.equal(freshEnough(undefined, now), false);
});
test('tasokohtainen GetCapabilities ja nimi ilman työtilaa', () => {
  assert.equal(layerCapsUrl('mtg_fd:ir105_hrfi'), 'https://view.eumetsat.int/geoserver/mtg_fd/ir105_hrfi/ows?service=WMS&version=1.3.0&request=GetCapabilities');
  const caps = '<Layer><Name>ir105_hrfi</Name><Dimension name="time">2024-09-23T00:00:00Z/2026-10-30T07:50:00Z/PT10M</Dimension></Layer>';
  assert.equal(latestTime(caps, 'mtg_fd:ir105_hrfi').toISOString(), '2026-10-30T07:50:00.000Z');
});
test('scheduled: tuore kuva -> ei yhtään verkkohakua', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async u => { calls.push(String(u)); throw new Error('ei saa hakea'); });
  const b = bucket({'ir105/latest.json': JSON.stringify({time: new Date(Date.now() - 4 * 60e3).toISOString()})});
  const logs = []; t.mock.method(console, 'log', s => logs.push(s));
  await worker.scheduled({scheduledTime: Date.now()}, ENV(b));
  assert.equal(calls.length, 0);
  assert.match(logs[0], /ohitettu/);
});
test('scheduled: vanha kuva -> tasokohtainen GetCapabilities, varalla koko CAPS, uusi kuva R2:een', async (t) => {
  const now = Date.now(), slot = new Date(Math.floor((now - 20 * 60e3) / 600e3) * 600e3).toISOString();
  const calls = [];
  t.mock.method(globalThis, 'fetch', async u => {
    u = String(u); calls.push(u);
    if(u.includes('/mtg_fd/ir105_hrfi/ows')) return new Response('virhe', {status: 500});
    if(u.includes('GetCapabilities')) return new Response(`<Name>mtg_fd:ir105_hrfi</Name><Dimension name="time">2024-01-01T00:00:00Z/${slot}/PT10M</Dimension>`);
    return new Response(new Uint8Array(5000), {headers: {'content-type': 'image/png'}});
  });
  const b = bucket({'ir105/latest.json': JSON.stringify({time: new Date(now - 60 * 60e3).toISOString()})});
  t.mock.method(console, 'log', () => {});
  await worker.scheduled({scheduledTime: now}, ENV(b));
  assert.ok(calls[0].includes('/mtg_fd/ir105_hrfi/ows') && calls[1].includes('/geoserver/ows?'));
  assert.equal(JSON.parse(b.m.get('ir105/latest.json')).time, slot);
});
test('kameratila: PUT vain avaimella ja oikealla muodolla, GET palauttaa', async () => {
  const b = bucket(), env = ENV(b), u = 'https://w.example/camera/status.json';
  const body = JSON.stringify({generated: 1, cameras: {levi: {live: true}}});
  assert.equal((await worker.fetch(new Request(u, {method: 'PUT', body}), env, CTX)).status, 403);
  assert.equal((await worker.fetch(new Request(u, {method: 'PUT', body, headers: {Authorization: 'Bearer väärä'}}), env, CTX)).status, 403);
  assert.equal((await worker.fetch(new Request(u, {method: 'PUT', body: '{"x":1}', headers: {Authorization: 'Bearer salainen'}}), env, CTX)).status, 400);
  assert.equal((await worker.fetch(new Request(u, {method: 'GET'}), env, CTX)).status, 404);
  assert.equal((await worker.fetch(new Request(u, {method: 'PUT', body, headers: {Authorization: 'Bearer salainen'}}), env, CTX)).status, 200);
  const r = await worker.fetch(new Request(u + '?t=1'), env, CTX);
  assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.deepEqual(await r.json(), JSON.parse(body));
  assert.equal((await worker.fetch(new Request('https://w.example/muu'), env, CTX)).status, 404);
  // avain puuttuu Workerilta -> aina 403
  assert.equal(cameraKeyOk('Bearer x', undefined), false);
  assert.equal(validCameraStatus({generated: 1, cameras: {}}), false);
});
