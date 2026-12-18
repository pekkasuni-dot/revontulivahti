// MML-ortokuva-Worker (päätös 149): osoitteen tarkistus, aluerajaus, avain vain otsakkeessa, virhetilat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ORTO, parseTilePath, tileAllowed, upstreamUrl} from '../workers/mml/src/orto.js';
import {handle} from '../workers/mml/src/index.js';

const req = (p, m = 'GET') => new Request('https://x' + p, {method: m});
// Rovaniemi z12: x 2341, y 1099 (66,5 N 25,7 E)
const ROV = '/orto/12/2340/1100.jpg';

test('polku: vain /orto/z/x/y.jpg', () => {
  assert.deepEqual(parseTilePath(ROV), {z: 12, x: 2340, y: 1100});
  for(const p of ['/orto/12/2340/1100.png', '/orto/12/2340', '/orto/a/b/c.jpg', '/orto/12/2340/1100.jpg/x', '/muu/12/1/1.jpg']) assert.equal(parseTilePath(p), null, p);
});
test('alue: vain Suomi ja zoomit 3-18 (14.12.2026)', () => {
  assert.equal(tileAllowed(parseTilePath(ROV)), true);
  assert.equal(tileAllowed({z: 12, x: 2200, y: 1100}), false);   // Norjan rannikko
  assert.equal(tileAllowed({z: 12, x: 2340, y: 1400}), false);   // Keski-Eurooppa
  assert.equal(tileAllowed({z: 2, x: 2, y: 1}), false);   // alle 3: ei
  assert.equal(tileAllowed({z: 3, x: 4, y: 2}), true);
  assert.equal(tileAllowed({z: 3, x: 5, y: 2}), false);   // Venäjä
  assert.equal(tileAllowed({z: 4, x: 9, y: 4}), true);
  assert.equal(tileAllowed({z: 19, x: 299600, y: 140700}), false);
  assert.equal(tileAllowed({z: 5, x: 18, y: 8}), true);
});
test('MML:n osoite on z/y/x (rivi ennen saraketta), ei avainta osoitteessa', () => {
  assert.equal(upstreamUrl({z: 12, x: 2340, y: 1100}), ORTO.upstream + '/12/1100/2340.jpg');
});
test('tiili: avain Basic-otsakkeessa, vastaus välimuistiin kelpaava, CORS', async () => {
  let seen;
  const r = await handle(req(ROV), {MML_API_KEY: 'salainen'}, null, async (u, o) => { seen = {u, o}; return new Response('JPG', {status: 200, headers: {'content-type': 'image/jpeg'}}); });
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'JPG');
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.match(r.headers.get('cache-control'), /max-age=\d{6,}/);
  assert.ok(!seen.u.includes('salainen'));
  assert.equal(seen.o.headers.authorization, 'Basic ' + btoa('salainen:'));
});
test('virhetilat: ei avainta 503, alueen ulkopuoli 404 ilman hakua, MML:n 401 -> 502 ilman välimuistia', async () => {
  let n = 0; const f = async () => { n++; return new Response('', {status: 401}); };
  assert.equal((await handle(req(ROV), {}, null, f)).status, 503);
  assert.equal((await handle(req('/orto/12/2200/1100.jpg'), {MML_API_KEY: 'k'}, null, f)).status, 404);
  assert.equal(n, 0);
  const r = await handle(req(ROV), {MML_API_KEY: 'k'}, null, f);
  assert.equal(r.status, 502); assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal((await handle(req(ROV, 'POST'), {MML_API_KEY: 'k'}, null, f)).status, 405);
  assert.equal(await (await handle(req('/tila'), {}, null, f)).text(), 'avain puuttuu');
});
test('repossa ei ole MML:n avainta eikä Esrin osoitetta sovelluksessa', () => {
  const app = ['index.html', 'i18n.js', 'aurora-core.js', 'features.js', 'sw.js'].map(f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  assert.ok(!/arcgisonline|ibasemaps-api|arcgis\.com/i.test(app), 'Esri suoraan sovelluksesta (vain Workerin kautta, päätös 161)');
  assert.ok(!/api-key=[A-Za-z0-9-]{8,}/.test(app), 'api-key osoitteessa');
  assert.ok(!/avoin-karttakuva\.maanmittauslaitos\.fi/.test(app), 'sovellus ei kutsu MML:ää suoraan');
  const toml = fs.readFileSync(new URL('../workers/mml/wrangler.toml', import.meta.url), 'utf8');
  assert.ok(!/(MML|ESRI)_API_KEY\s*=/.test(toml));
});

// Esri World Imagery (päätös 161, 14.12.2026)
import {ESRI, parseEsriPath, esriAllowed, esriUrl} from '../workers/mml/src/orto.js';
const TROMSO = '/esri/12/2263/928.jpg';   // 69,65 N 18,96 E
test('Esri: polku, alue (koko maapallo) ja osoite z/y/x', () => {
  assert.deepEqual(parseEsriPath(TROMSO), {z: 12, x: 2263, y: 928});
  assert.equal(parseEsriPath('/esri/12/1/1.png'), null);
  assert.equal(esriAllowed(parseEsriPath(TROMSO)), true);
  assert.equal(esriAllowed({z: 12, x: 2340, y: 1400}), true);    // Keski-Eurooppa (koko maapallo 18.12.2026)
  assert.equal(esriAllowed({z: 0, x: 0, y: 0}), true);           // kaikki zoomaustasot
  assert.equal(esriAllowed({z: 2, x: 4, y: 0}), false);          // tiili ruudukon ulkopuolella
  assert.equal(esriAllowed({z: 18, x: 144000, y: 70000}), false); // yli maxZoom
  assert.equal(esriUrl({z: 12, x: 2263, y: 928}), ESRI.upstream + '/tile/12/928/2263');
});
test('Esri: avain vain Workerin omassa haussa (token), ei vastauksessa, JSON-virhe tilalla 200 ei kelpaa, ei avainta 503', async () => {
  let seen;
  const ok = async (u, o) => { seen = {u, o}; return new Response('JPG', {status: 200, headers: {'content-type': 'image/jpeg'}}); };
  const r = await handle(req(TROMSO), {ESRI_API_KEY: 'salainen'}, null, ok);
  assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.ok(seen.u.endsWith('/tile/12/928/2263?token=salainen'), seen.u); assert.ok(!(await r.clone().text()).includes('salainen'));
  const tokErr = async () => new Response('{"error":{"code":499}}', {status: 200, headers: {'content-type': 'text/plain'}});
  const te = await handle(req(TROMSO), {ESRI_API_KEY: 'salainen'}, null, tokErr);
  assert.equal(te.status, 502); assert.ok(!(await te.text()).includes('salainen'));
  const jsonErr = async () => new Response('{"error":{"code":498}}', {status: 200, headers: {'content-type': 'application/json'}});
  const e = await handle(req(TROMSO), {ESRI_API_KEY: 'k'}, null, jsonErr);
  assert.equal(e.status, 502); assert.equal(e.headers.get('cache-control'), 'no-store');
  assert.equal((await handle(req(TROMSO), {}, null, ok)).status, 503);
  assert.equal(await (await handle(req('/esri/tila'), {}, null, ok)).text(), 'avain puuttuu');
  const a = await handle(req('/esri/attr'), {ESRI_API_KEY: 'k'}, null, async () => new Response('{"copyrightText":"Esri, Maxar, Earthstar Geographics"}', {status: 200, headers: {'content-type': 'application/json'}}));
  assert.equal(await a.text(), 'Esri, Maxar, Earthstar Geographics');
});
