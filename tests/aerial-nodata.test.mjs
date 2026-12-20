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
const ROOF = [243, 241, 238];   // vaalea katto / lumi: valkoinen, mutta ei puhdasta 255-valkoista
test('pieni valkoinen katto reunalla ja keskellä säilyy', () => {
  const px = tile((x, y) => (x < 4 && y > 10 && y < 14) || (x > 30 && x < 40 && y > 30 && y < 40) ? ROOF : FOREST);
  assert.equal(aerialNoData(px, W, W), 0);
});
test('ohut valkoinen kaistale ja kulma tiilirajalla poistuvat (14.12.)', () => {
  const px = tile((x, y) => (y < 2 && x > 10 && x < 50) || (x > 56 && y > 56) ? WHITE : FOREST);
  assert.ok(aerialNoData(px, W, W) >= 2 * 39 + 7 * 7);
  assert.equal(alpha(px, 30, 0), 0); assert.equal(alpha(px, 30, 1), 0); assert.equal(alpha(px, 60, 60), 0);
  assert.equal(alpha(px, 30, 10), 255); assert.equal(alpha(px, 5, 0), 255);
});
test('pieni puhdas valkoinen kolmio tiilen reunalla poistuu (18.12., Kautokeinon eteläpuoli)', () => {
  const px = tile((x, y) => y < 6 && Math.abs(x - 30) < 6 - y ? WHITE : FOREST);
  assert.ok(aerialNoData(px, W, W) > 0);
  assert.equal(alpha(px, 30, 0), 0); assert.equal(alpha(px, 30, 3), 0); assert.equal(alpha(px, 30, 10), 255);
});
test('pieni puhdas valkoinen keskellä (ei reunaa) säilyy', () => {
  const px = tile((x, y) => x > 30 && x < 34 && y > 30 && y < 34 ? WHITE : FOREST);
  assert.equal(aerialNoData(px, W, W), 0);
});
test('rajatiilessä erillinen puhdas valkoinen saareke poistuu, Suomen sisällä ei (18.12. korjaus 2)', () => {
  const f = (x, y) => x === 30 || y === 30 ? [150, 150, 150] : x > 31 && x < 40 && y > 31 && y < 36 ? WHITE : FOREST;
  const a = tile(f); assert.equal(aerialNoData(a, W, W), 0);
  const b = tile(f); assert.ok(aerialNoData(b, W, W, undefined, {border: true}) >= 32);
  assert.equal(alpha(b, 35, 33), 0); assert.equal(alpha(b, 10, 10), 255);
  const c = tile((x, y) => x > 31 && x < 40 && y > 31 && y < 36 ? ROOF : FOREST);   // vaalea katto rajatiilessäkin säilyy
  assert.equal(aerialNoData(c, W, W, undefined, {border: true}), 0);
});
test('rajatiilessä pieni sumea valkoinen kolmio reunalla poistuu (18.12. z7/72/30)', () => {
  const f = (x, y) => y < 3 && Math.abs(x - 40) <= 1 ? [243, 244, 241] : FOREST;   // 3 reunapikseliä (64 px tiilessä minEdgeFrac-raja 3,2)
  const a = tile(f); assert.equal(aerialNoData(a, W, W), 0);   // Suomen sisällä säilyy (kuten katto)
  const b = tile(f); assert.ok(aerialNoData(b, W, W, undefined, {border: true}) > 0);
  assert.equal(alpha(b, 40, 0), 0); assert.equal(alpha(b, 40, 10), 255);
});
const PALE = [255, 252, 224];   // JPEG-suikale naapuritiilen valkoisesta alueesta: kellertävä, pienin kanava alle white-rajan
test('rajatiilessä pieni vaalea suikale reunalla poistuu, iso vaalea alue säilyy (20.12. z6/36/15)', () => {
  const sliver = (x, y) => (y === 0 && x >= 29 && x <= 33) || (y === 1 && x >= 30 && x <= 31);
  let px = tile((x, y) => sliver(x, y) ? PALE : FOREST);
  aerialNoData(px, W, W, undefined, {border: true});
  assert.equal(alpha(px, 31, 0), 0); assert.equal(alpha(px, 30, 1), 0); assert.equal(alpha(px, 31, 3), 255);
  px = tile((x, y) => sliver(x, y) ? PALE : FOREST);
  assert.equal(aerialNoData(px, W, W), 0);                                       // Suomen sisällä ei kosketa
  px = tile((x, y) => y < 6 && x > 10 && x < 40 ? PALE : FOREST);               // 174 px > lightMaxFrac
  assert.equal(aerialNoData(px, W, W, undefined, {border: true}), 0);
});
test('rajatiilessä vaalean reunuksen uloke tyhjän alueen vierestä poistuu (20.12. z6/35/14)', () => {
  let px = tile((x, y) => x < 20 ? WHITE : x >= 20 && x <= 25 && y === 30 ? [225, 250, 254] : FOREST);
  aerialNoData(px, W, W, undefined, {border: true});
  assert.equal(alpha(px, 25, 30), 0); assert.equal(alpha(px, 26, 30), 255); assert.equal(alpha(px, 22, 31), 255);
  px = tile((x, y) => x < 20 ? WHITE : x >= 20 && x <= 25 && y === 30 ? [225, 250, 254] : FOREST);
  aerialNoData(px, W, W);
  assert.equal(alpha(px, 21, 30), 0); assert.equal(alpha(px, 25, 30), 255);      // ilman rajatiiltä vain grow 2
});
test('kokonaan valkoinen tiili läpinäkyväksi', () => {
  const px = tile(() => WHITE);
  assert.equal(aerialNoData(px, W, W), W * W);
});

// Päätös 161: Esri vain Suomen ulkopuolelle (tiili kokonaan Suomen sisällä -> ei hakua).
const {tileInsidePoly} = createRequire(import.meta.url)('../aurora-core.js');
const tileOf = (lat, lon, z) => { const n = 2 ** z, r = lat * Math.PI / 180; return [z, Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n)]; };
test('tileInsidePoly: Suomen sisä vs. raja ja Ruotsi', () => {
  assert.equal(tileInsidePoly(...tileOf(66.5, 25.73, 10)), true);    // Rovaniemi
  assert.equal(tileInsidePoly(...tileOf(62.6, 26.0, 8)), true);      // Keski-Suomi
  assert.equal(tileInsidePoly(...tileOf(65.85, 24.15, 10)), false);  // Tornio (raja)
  assert.equal(tileInsidePoly(...tileOf(67.86, 20.22, 10)), false);  // Kiiruna
  assert.equal(tileInsidePoly(...tileOf(66.5, 25.73, 4)), false);    // iso tiili ulottuu rajan yli
});

// Meri pois MML-kuvasta (14.12.2026): ocean-renkaat MML-tiilen pikseleinä.
const {aerialOceanTile, oceanRingsPx, ringsHitTile} = createRequire(import.meta.url)('../aurora-core.js');
test('aerialOceanTile: isä tasolla z-1, enintään 14', () => {
  assert.deepEqual(aerialOceanTile(10, 577, 280), {z: 9, x: 288, y: 140});
  assert.deepEqual(aerialOceanTile(16, 36219, 14851), {z: 14, x: 9054, y: 3712});
});
test('oceanRingsPx: vain ocean, pikseleinä; ringsHitTile', () => {
  // Tiili z1 (0,0) = lon -180..0, lat 0..85; rengas lon -90..-45, lat 0..~66.5 -> px 128..192
  const latOf = py => Math.atan(Math.sinh(Math.PI * (1 - 2 * py))) * 180 / Math.PI;
  const ring = [[-90, latOf(0.25)], [-45, latOf(0.25)], [-45, latOf(0.5)], [-90, latOf(0.5)], [-90, latOf(0.25)]].map(([lon, lat]) => ({lon, lat}));
  const feats = [{type: 3, props: {class: 'ocean'}, parts: [ring]}, {type: 3, props: {class: 'lake'}, parts: [ring]}];
  const r = oceanRingsPx(feats, 1, 0, 0, 256);
  assert.equal(r.length, 1);
  assert.ok(Math.abs(r[0][0][0] - 128) < 1e-6 && Math.abs(r[0][0][1] - 128) < 1e-6 && Math.abs(r[0][2][1] - 256) < 1e-6);
  assert.equal(ringsHitTile(r, 256), true);
  assert.equal(ringsHitTile(oceanRingsPx(feats, 1, 1, 0, 256), 256), false);   // naapuritiilen ulkopuolella
  assert.equal(ringsHitTile([], 256), false);
});
