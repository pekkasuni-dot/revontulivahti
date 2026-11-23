// Vaihe 4 (23.11.2026, Julkaisutarkistus 2 kohta 2.16): askeleet tavuina (Uint8Array + hakutaulu) Float32Arrayn sijaan.
// Todistaa, että luetut arvot, lipun pilvisyys ja mahdollisuus-% ovat BITILLEEN samat kuin ennen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const A = createRequire(import.meta.url)('../aurora-core.js');

// Entinen purku (index.html decodePngField ennen vaihetta 4) ja sumu (ensureFogStepLoaded).
const oldCloud = (bytes, missing) => { const o = new Float32Array(bytes.length);
  for(let i = 0; i < o.length; i++) o[i] = missing != null && bytes[i] > 100 ? NaN : Math.min(bytes[i], 100) / 100; return o; };
const oldFog = bytes => { const vis = oldCloud(bytes), f = new Float32Array(vis.length);
  for(let i = 0; i < vis.length; i++) f[i] = 1 - Math.min(1, Math.max(0, vis[i])); return f; };
const same = (a, b) => Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b));

test('jokainen tavuarvo: sama luku kuin entinen Float32Array (pilvet, missing, sumu)', () => {
  const all = Uint8Array.from({length: 256}, (_, i) => i);
  for(const missing of [undefined, 255]){
    const old = oldCloud(all, missing), neu = A.fieldFromGray(all.slice(), missing, 'cloud');
    for(let i = 0; i < 256; i++) assert.ok(same(A.fieldAt(neu, i), old[i]), 'pilvi ' + i + ' missing=' + missing);
  }
  const of = oldFog(all), nf = A.fieldFromGray(all.slice(), undefined, 'fog');
  for(let i = 0; i < 256; i++) assert.ok(same(A.fieldAt(nf, i), of[i]), 'sumu ' + i);
});

// Satunnainen hila: sama näytteistys, pilvikerroin, Tänä yönä -tunnin pilvi ja mahdollisuus-% molemmilla muodoilla.
function grids(missing){
  const nlat = 37, nlon = 53, N = nlat*nlon, steps = 6, t0 = Date.UTC(2026, 10, 23, 15);
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const geo = A.gridGeom({lat0: 60, lat1: 60 + (nlat-1)*0.1, lon0: 20, lon1: 20 + (nlon-1)*0.1, nlat, nlon});
  const times = Array.from({length: steps}, (_, s) => new Date(t0 + s*3600e3));
  const mk = () => ({...geo, times, steps: new Map()});
  const gOld = mk(), gNew = mk();
  for(let s = 0; s < steps; s++){
    const b = Uint8Array.from({length: N}, () => { const r = rnd(); return missing && r < 0.004 ? 255 : Math.round(rnd()*100); });
    gOld.steps.set(s, {vals: oldCloud(b, missing)});
    gNew.steps.set(s, {vals: A.fieldFromGray(b.slice(), missing)});
  }
  return {gOld, gNew};
}
for(const missing of [undefined, 255]) test('sampleGridField, pilvikerroin ja mahdollisuus-% samat (missing=' + missing + ')', () => {
  const {gOld, gNew} = grids(missing);
  const get = g => i => A.resolveStep(g, i), has = g => i => g.steps.has(i);
  let n = 0;
  for(let k = 0; k < 400; k++){
    const lat = 60 + (k * 0.0917) % 3.6, lon = 20 + (k * 0.1371) % 5.2, date = new Date(gOld.times[0].getTime() + (k * 613e3) % (5*3600e3));
    const a = A.sampleGridField(gOld, get(gOld), 'vals', lat, lon, date), b = A.sampleGridField(gNew, get(gNew), 'vals', lat, lon, date);
    assert.ok(same(a, b), 'näyte ' + k);
    const ca = A.editedHourCloud(gOld, get(gOld), has(gOld), lat, lon, date), cb = A.editedHourCloud(gNew, get(gNew), has(gNew), lat, lon, date);
    assert.deepEqual(cb, ca, 'tunnin pilvi ' + k);
    const fa = A.cloudVisibilityFactor(gOld, get(gOld), lat, lon, date), fb = A.cloudVisibilityFactor(gNew, get(gNew), lat, lon, date);
    assert.ok(same(fa, fb), 'kerroin ' + k);
    const ia = A.visibilityIndex(37, fa, 1), ib = A.visibilityIndex(37, fb, 1);
    assert.ok(same(ia, ib), 'mahdollisuus ' + k);
    if(Number.isFinite(a)) n++;
  }
  assert.ok(n > (missing ? 100 : 300), "näytteitä " + n);
});

test('ruudun pilvisyys (cellCloudPct) sama tavuina', () => {
  const {gOld, gNew} = grids(255);
  const pts = Array.from({length: 200}, (_, i) => i * 7);
  const d = new Date(gOld.times[2].getTime() + 1234e3);
  for(const g of [gOld, gNew]) for(const [k, v] of g.steps) g.steps.set(k, v);
  const old = A.cellCloudPct({...gOld, steps: new Map([...gOld.steps].map(([k, v]) => [k, v]))}, pts, d);
  const neu = A.cellCloudPct({...gNew, steps: new Map([...gNew.steps].map(([k, v]) => [k, v]))}, pts, d);
  assert.equal(neu, old);
});
