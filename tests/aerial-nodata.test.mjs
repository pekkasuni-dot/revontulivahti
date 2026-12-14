// Ilmakuvan tyhjä (valkoinen) alue läpinäkyväksi (14.12.2026): aurora-core.js aerialNoData.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {aerialNoData} = createRequire(import.meta.url)('../aurora-core.js');
const W = 64;
const tile = f => { const px = new Uint8ClampedArray(W * W * 4); for(let y = 0; y < W; y++) for(let x = 0; x < W; x++){ const c = f(x, y), o = (y * W + x) * 4; px.set([...c, 255], o); } return px; };
const alpha = (px, x, y) => px[(y * W + x) * 4 + 3];
const FOREST = [44, 66, 40], WHITE = [255, 255, 255];

test('maan tiili ilman valkoista: ei muutosta', () => {
  const px = tile(() => FOREST);
  assert.equal(aerialNoData(px, W, W), 0);
});
test('valkoinen raja-alue reunalta: läpinäkyväksi, maa säilyy', () => {
  const px = tile(x => x < 20 ? WHITE : FOREST);
  assert.ok(aerialNoData(px, W, W) >= 20 * W);
  assert.equal(alpha(px, 5, 30), 0); assert.equal(alpha(px, 40, 30), 255);
});
test('JPEG-kohina ja vaalea reunus poistuvat', () => {
  const px = tile((x, y) => x < 20 ? [250 + (x + y) % 5, 252, 249] : x === 20 ? [215, 220, 212] : FOREST);
  aerialNoData(px, W, W);
  assert.equal(alpha(px, 3, 3), 0); assert.equal(alpha(px, 20, 10), 0); assert.equal(alpha(px, 22, 10), 255);
});
test('pieni valkoinen katto reunalla ja keskellä säilyy', () => {
  const px = tile((x, y) => (x < 4 && y > 10 && y < 14) || (x > 30 && x < 40 && y > 30 && y < 40) ? WHITE : FOREST);
  assert.equal(aerialNoData(px, W, W), 0);
});
test('kokonaan valkoinen tiili läpinäkyväksi', () => {
  const px = tile(() => WHITE);
  assert.equal(aerialNoData(px, W, W), W * W);
});
