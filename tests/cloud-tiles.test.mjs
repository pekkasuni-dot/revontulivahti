// Aluetiedosto (päätös 187): sama pilvisyys kuin koko mallin hilasta, myös ruutujen rajoilla ja mallin reunalla.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {cloudsTile} from '../scripts/screenshots/offline-fixtures.mjs';
const C = createRequire(import.meta.url)('../aurora-core.js');

const H = 3600e3, nlat = 63, nlon = 95, n = 3;
const c = {nlat, nlon, lat0: 58, lat1: 70.4, lon0: 4, lon1: 35.96, dlat: 12.4/62, dlon: 31.96/94, times: [0, H, 2*H], vals: []};
for(let k = 0, x = 7; k < n*nlat*nlon; k++){ x = (x*1103515245 + 12345) % 2147483648; c.vals.push(x % 101); }
const field = a => C.fieldTag(Uint8Array.from(a));
const g = {...C.gridGeom(c), times: c.times.map(t => new Date(t)), tiles: {lat: 5, lon: 5}, model: 'x', steps: new Map()};
for(let i = 0; i < n; i++) g.steps.set(i, {vals: field(c.vals.slice(i*nlat*nlon, (i + 1)*nlat*nlon))});
const cut = key => { const [r, k] = key.split('-').map(Number), d = cloudsTile(c, 5, r, k), out = [];
  for(let s = 0; s < n; s++) for(let i = 0; i < d.nlat; i++) for(let j = 0; j < d.nlon; j++) out.push(c.vals[s*nlat*nlon + (d.i0 + i)*nlon + d.j0 + j]);
  return [d, field(out)]; };
const hour = (q, lat, lon, t) => C.editedHourCloud(q, i => C.resolveStep(q, i), i => q.steps.has(i), lat, lon, new Date(t));

test('aluetiedosto antaa saman arvon kuin koko hila', () => {
  const tiles = new Map(); let m = 0;
  const las = [58, 62.999, 63, 63.001, 68, 70.39, 70.4], los = [4, 8.9999, 9, 9.0001, 24, 33.99, 34, 35.96];
  for(let k = 0; k < 40; k++){ las.push(58 + 12.4*((k*0.618) % 1)); los.push(4 + 31.96*((k*0.755) % 1)); }
  for(const lat of las) for(const lon of los) for(const t of [0, 0.4*H, 2*H]){
    const key = C.cloudTileKey(g, lat, lon);
    if(!tiles.has(key)) tiles.set(key, C.cloudTileGrid(g, ...cut(key)));
    const a = hour(g, lat, lon, t), b = hour(tiles.get(key), lat, lon, t);
    assert.ok(a && b, key + ' ' + lat + ' ' + lon);
    assert.ok(Math.abs(a.pct - b.pct) <= 0 || Math.abs(a.factor - b.factor) < 1e-9, `${lat} ${lon}: ${a.pct} ${b.pct}`);
    assert.ok(Math.abs(a.factor - b.factor) < 1e-9); m++;
  }
  assert.ok(m > 6000 && tiles.size === 21);
});

test('avain null ilman tiles-kenttää ja alueen ulkopuolella, väärä koko hylätään', () => {
  assert.equal(C.cloudTileKey({...g, tiles: null}, 65, 25), null);
  assert.equal(C.cloudTileKey(g, 71, 25), null);
  assert.equal(C.cloudTileKey(g, 70.4, 35.96), '2-6');
  const [d, f] = cut('1-4');
  assert.equal(C.cloudTileGrid(g, d, f.subarray(1)), null);
  assert.equal(C.cloudTileGrid(g, {...d, n: 2}, f), null);
});
