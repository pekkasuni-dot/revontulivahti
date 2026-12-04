// Näkyvyystyökalun laskenta (päätös 133, §9.11): keinotekoiset pinnat.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {deflateSync} from 'node:zlib';
const require = createRequire(import.meta.url);
const C = require('../aurora-core.js');
const V = C.VIEW;
const LAT = 66.5, LON = 25.73;

// Rasteri pisteen ympärille: fn(de, dn) = arvo, de / dn = metrit pisteestä hilan itään / pohjoiseen.
function raster(res, fn, Arr = Float32Array, nodata = -9999){
  const f = C.viewFrame(LAT, LON), half = 3400, w = Math.ceil(2 * half / res) + 1, h = w;
  const e0 = Math.round(f.e) - half, n1 = Math.round(f.n) + half, data = new Arr(w * h);
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) data[y * w + x] = fn(e0 + x * res - f.e, n1 - y * res - f.n);
  return {width: w, height: h, data, dx: res, dy: res, e0, n1, nodata};
}
const flat = () => raster(10, () => 100);
const noTrees = () => raster(16, () => V.treeNoForest, Uint16Array, 32767);
const NORTH = 90, EAST = 180;   // suuntaindeksit puolikehällä (181 suuntaa 1°:n välein, päätös 135)
const at = (p, i, dist) => p.prof[i * p.bands + Math.round(dist / V.bandM) - 1];

test('tm35fin: tunnetut pisteet metrin tarkkuudella', () => {
  const a = C.tm35fin(60, 27);   // keskimeridiaani
  assert.ok(Math.abs(a.e - 500000) < 0.01);
  const h = C.tm35fin(60.1699, 24.9384);
  assert.ok(Math.abs(h.e - 385611) < 2 && Math.abs(h.n - 6672118) < 2, JSON.stringify(h));
});

test('tasainen maa: kaikki suunnat auki, yksi 180° sektori', () => {
  const p = C.viewProfile(flat(), noTrees(), LAT, LON);
  assert.equal(p.ok, true);
  const s = C.viewSectors(C.viewOpen(p, 0, 1500));
  assert.equal(s.length, 1);
  assert.equal(s[0].width, 180); assert.equal(s[0].from, -90); assert.equal(s[0].to, 90);
  const fx = C.viewFixed(p);
  assert.equal(fx.ok, true); assert.equal(fx.widest, 180);
});

test('kaarevuus ja refraktio: tasaisen maan horisontti laskee etäisyyden mukana', () => {
  const p = C.viewProfile(flat(), noTrees(), LAT, LON);
  // 20 m:ssä maa on 1,7 m silmän alla: atan(-1,7 / 20) = -4,86° on juokseva maksimi vasta, kun kauempaa ei tule suurempaa.
  // 3000 m:ssä: (-1,7 - 3000² × 0,87 / (2 × 6371000)) / 3000 -> -0,0442°
  const drop = 3000 * 3000 * (1 - V.refraction) / (2 * V.earthR);
  const want = Math.atan((-V.eyeM - drop) / 3000) * 180 / Math.PI;
  assert.ok(Math.abs(at(p, NORTH, 3000) - want) < 1e-4, at(p, NORTH, 3000) + ' vs ' + want);
  assert.ok(drop > 0.6 && drop < 0.63);
  // Ilman kaarevuutta kulma olisi suurempi (lähempänä nollaa).
  assert.ok(want < Math.atan(-V.eyeM / 3000) * 180 / Math.PI);
});

test('seinä pohjoisessa 800 m:ssä: suunta kiinni juuri oikeilla kulman ja etäisyyden arvoilla', () => {
  // 30 m korkea seinä 800–820 m pohjoiseen, leveys ±200 m. Kulma = atan((30 - 1,7 - kaarevuus) / 800) = 2,02°.
  const dem = raster(10, (de, dn) => (dn >= 795 && dn <= 825 && Math.abs(de) <= 200) ? 130 : 100);
  const p = C.viewProfile(dem, noTrees(), LAT, LON);
  const north = NORTH;
  const ang = at(p, north, 900);
  assert.ok(ang > 1.9 && ang < 2.1, 'kulma ' + ang);
  assert.equal(C.viewOpen(p, 2.5, 1000)[north], true, 'kulma 2,5°: auki');
  assert.equal(C.viewOpen(p, 1.5, 1000)[north], false, 'kulma 1,5°: kiinni');
  assert.equal(C.viewOpen(p, 1.5, 700)[north], true, 'etäisyys 700 m: seinä ei vielä mukana');
  assert.equal(C.viewOpen(p, 1.5, 900)[north], false, 'etäisyys 900 m: seinä mukana');
  assert.equal(C.viewOpen(p, 1.5, 3000)[north], false, 'juokseva maksimi säilyy seinän takana');
  // Itä ja länsi eivät näe seinää.
  assert.equal(C.viewOpen(p, 0, 1500)[0], true); assert.equal(C.viewOpen(p, 0, 1500)[EAST], true);
});

test('puusto: metsän reuna nostaa horisonttia, ei metsämaata = 0 m, kuvapeitoton metsä merkitään', () => {
  // 20 m (200 dm) metsä 200 m pohjoiseen: atan((20 - 1,7) / 200) = 5,2°
  const trees = raster(16, (de, dn) => dn > 200 ? 200 : V.treeNoForest, Uint16Array, 32767);
  const p = C.viewProfile(flat(), trees, LAT, LON);
  assert.ok(at(p, NORTH, 300) > 4.5 && at(p, NORTH, 300) < 5.6, String(at(p, NORTH, 300)));
  assert.ok(at(p, NORTH, 100) < 0);
  assert.equal(C.viewFixed(p).ok, true);   // 5,2° < 10° (päätös 129); vanhalla 3°:n säännöllä hylättiin
  assert.equal(p.treeGap, false);
  const gap = raster(16, (de, dn) => dn > 200 ? V.treeNoImage : V.treeNoForest, Uint16Array, 32767);
  assert.equal(C.viewProfile(flat(), gap, LAT, LON).treeGap, true);
});

test('sektorit: leveys, piirtorajat ja alle 10°:n karsinta', () => {
  const open = new Array(181).fill(false);
  for(let i = 0; i <= 4; i++) open[i] = true;       // 5° (reunassa) -> ei piirretä
  for(let i = 20; i <= 29; i++) open[i] = true;     // 10° -> piirretään
  for(let i = 50; i <= 84; i++) open[i] = true;     // 35°
  const s = C.viewSectors(open);
  assert.deepEqual(s.map(x => x.width), [5, 10, 35]);
  assert.deepEqual(s.map(x => x.draw), [false, true, true]);
  assert.equal(s[0].from, -90); assert.equal(s[0].to, -85.5);
  assert.equal(s[2].from, -40.5); assert.equal(s[2].to, -5.5);
  assert.equal(C.viewWidest(s), 35);
});

test('kiinteä sääntö = esilaskennan sääntö (päätös 129/134): 124° riittää, 114° ei; horisontti 10°', () => {
  assert.deepEqual([V.fixed.angle, V.fixed.dist, V.fixed.minDeg], [10, 3000, 120]);
  // 300 m korkea seinä 1 km:n päässä (horisontti n. 11°) kaikkialla paitsi aukossa pohjoisen ympärillä.
  const wall = (half, hgt = 400) => raster(10, (de, dn) => {
    const d = Math.hypot(de, dn), b = Math.atan2(de, dn) * 180 / Math.PI;
    return d > 1000 && d < 1040 && Math.abs(b) > half ? hgt : 100;
  });
  const fr = C.viewFrame(LAT, LON);
  assert.ok(Math.abs(fr.north[0]) < 0.03, 'testipiste lähellä keskimeridiaania');
  const a = C.viewFixed(C.viewProfile(wall(62), noTrees(), LAT, LON));   // suunnat −62…+62 = 125 suuntaa (hyväksynnän leveys 124°)
  const b = C.viewFixed(C.viewProfile(wall(57), noTrees(), LAT, LON));   // −57…+57 = 115 suuntaa (114°)
  assert.ok(a.ok && a.widest - V.stepDeg >= 120, 'leveä aukko ' + a.widest);
  assert.ok(!b.ok && b.widest - V.stepDeg < 120, 'kapea aukko ' + b.widest);
  // Matala seinä (n. 8°, alle 10°): koko puoliympyrä auki.
  assert.ok(C.viewFixed(C.viewProfile(wall(10, 240), noTrees(), LAT, LON)).ok, 'alle 10°:n horisontti ei estä');
});

test('siirtoehdotus: kynnys 10° tai hyväksynnän muutos, ei koskaan veteen', () => {
  // Mekanismin testi: keinotekoinen puurivi on mitoitettu lievemmälle säännölle (60° / 3°), joten sääntö vaihdetaan testin ajaksi.
  const keep = {...V.fixed}; Object.assign(V.fixed, {angle: 3, minDeg: 60});
  try{
    // 20 m metsä pisteen kohdalla ja länsipuolella (itään 15 m asti), itäpuoli aukeaa: siirto itään avaa näkymän.
    const trees = raster(16, de => de < 15 ? 200 : V.treeNoForest, Uint16Array, 32767);
    const dem = raster(10, (de, dn) => 100 + de * 0.002 + dn * 0.001);   // loiva rinne (ei vesi)
    const r = C.viewAnalyze(dem, trees, LAT, LON);
    assert.equal(r.ok, true);
    assert.equal(r.fixed.ok, false, 'lähtöpiste: ' + r.fixed.widest);
    assert.ok(r.move, 'ehdotus puuttuu');
    assert.ok(r.move.dist <= 30 && r.move.ok === true && r.move.widest >= 60);
    assert.ok(C.distKm(LAT, LON, r.move.lat, r.move.lon) * 1000 <= 31);
    assert.ok(r.move.lon > LON, 'ehdotus itään');
    // Jo avoin paikka: ei ehdotusta (parannus alle 10°).
    assert.equal(C.viewAnalyze(dem, noTrees(), LAT, LON).move, null);
    // Itäpuoli on vettä (täysin vaakasuora, ei puustoa): veteen osuvia ehdokkaita ei ehdoteta.
    const lake = raster(10, (de, dn) => de >= 15 ? 100 : 100.5 + dn * 0.001 - de * 0.002);
    const f = C.viewFrame(LAT, LON);
    assert.equal(C.viewOnWater(lake, trees, f.e + 30, f.n), true);
    assert.equal(C.viewOnWater(lake, trees, f.e, f.n), false);
    const r2 = C.viewAnalyze(lake, trees, LAT, LON);
    if(r2.move){ const q = C.tm35fin(r2.move.lat, r2.move.lon); assert.equal(C.viewOnWater(lake, trees, q.e, q.n), false); const de = (q.e - f.e) * f.east[0] + (q.n - f.n) * f.east[1];
      assert.ok(de <= 25, 'rantaviivalle (hilaruudun tarkkuus), ei järvelle: itään ' + de); }
  }finally{ Object.assign(V.fixed, keep); }
});

test('alueen ulkopuolella: ei laskentaa, puuttuva data ei ole nolla', () => {
  const dem = raster(10, () => -9999);
  assert.deepEqual(C.viewProfile(dem, noTrees(), LAT, LON).ok, false);
  assert.equal(C.viewProfile(dem, noTrees(), LAT, LON).reason, 'outside');
  // Data puuttuu vain koillisesta (raja): ne suunnat eivät ole auki.
  const part = raster(10, (de, dn) => de > 1500 ? -9999 : 100);
  const p = C.viewProfile(part, noTrees(), LAT, LON);
  assert.equal(p.ok, true);
  assert.equal(p.noData[EAST], 1); assert.equal(p.noData[0], 0);
  assert.equal(C.viewOpen(p, 6, 3000)[EAST], false);
  assert.equal(C.viewOpen(p, 6, 1000)[EAST], false, 'datan puute sulkee suunnan kaikilla etäisyyksillä');
});

test('tasan 0 m: meri on dataa, valtakunnanrajan reuna ei', () => {
  // Meri: ranta laskee loivasti nollaan 300 m pohjoiseen -> kaikki auki.
  const sea = raster(10, (de, dn) => dn > 300 ? 0 : Math.max(0.5, 3 - dn * 0.01));
  const a = C.viewProfile(sea, noTrees(), LAT, LON);
  assert.equal(a.ok, true); assert.equal(a.noData[NORTH], 0);
  assert.equal(C.viewOpen(a, 0, 1500)[NORTH], true);
  // Raja: 470 m:n korkeudelta arvo putoaa nollaan (naapurimaan puolella ei aineistoa) -> suunta ilman dataa.
  const border = raster(10, (de, dn) => dn > 300 ? 0 : 470);
  const b = C.viewProfile(border, noTrees(), LAT, LON);
  assert.equal(b.ok, true); assert.equal(b.noData[NORTH], 1);
  assert.equal(C.viewOpen(b, 6, 500)[NORTH], false);
  assert.equal(C.viewFixed(b).ok, false);
  // Piste itse aineiston ulkopuolella.
  assert.equal(C.viewProfile(raster(10, () => 0), noTrees(), LAT, LON).reason, 'outside');
});

test('haettava alue: pohjoinen puolikiekko (68° N pohjoispuolella koko kiekko) + reunus, kattaa kaikki säteet ja siirtoehdokkaat', () => {
  for(const [la, lo] of [[66.5, 25.73], [69.05, 20.8], [60.2, 24.9], [62.6, 31.1]]){
    const bb = C.viewBBox(la, lo), f = C.viewFrame(la, lo);
    assert.ok(bb.e1 - bb.e0 < 6400 && bb.n1 - bb.n0 < (f.full ? 6400 : 3700), la + ' ' + JSON.stringify(bb));
    for(let i = 0; i < C.viewDirCount(f.full); i++) for(const off of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]){
      const b = C.viewDirDeg(i, f.full) * Math.PI / 180;
      const e = f.e + off[0] + 3000 * (Math.sin(b) * f.east[0] + Math.cos(b) * f.north[0]);
      const n = f.n + off[1] + 3000 * (Math.sin(b) * f.east[1] + Math.cos(b) * f.north[1]);
      assert.ok(e > bb.e0 + 10 && e < bb.e1 - 10 && n > bb.n0 + 10 && n < bb.n1 - 10);
    }
  }
});

// Pakkaamaton GeoTIFF (nauhat tai tiilet), kuten GeoServerin WCS palauttaa.
function tiff({w, h, type, vals, tiles, big, nodata, matrix, deflate}){
  const bps = type === 'f32' ? 32 : type === 'u8' ? 8 : 16, fmt = type === 'f32' ? 3 : type === 'i16' ? 2 : 1, le = !big;
  const px = new DataView(new ArrayBuffer(w * h * bps / 8));
  const put = (dv, o, v) => type === 'f32' ? dv.setFloat32(o, v, le) : type === 'u8' ? dv.setUint8(o, v) : type === 'i16' ? dv.setInt16(o, v, le) : dv.setUint16(o, v, le);
  let img, offs, counts, extra = [];
  if(tiles){
    const tw = 16, th = 16, ax = Math.ceil(w / tw), ay = Math.ceil(h / th);
    img = new DataView(new ArrayBuffer(ax * ay * tw * th * bps / 8)); offs = []; counts = [];
    for(let ty = 0; ty < ay; ty++) for(let tx = 0; tx < ax; tx++){
      const base = (ty * ax + tx) * tw * th * bps / 8; offs.push(base); counts.push(tw * th * bps / 8);
      for(let y = 0; y < th; y++) for(let x = 0; x < tw; x++){
        const X = tx * tw + x, Y = ty * th + y;
        put(img, base + (y * tw + x) * bps / 8, X < w && Y < h ? vals[Y * w + X] : 0);
      }
    }
    extra = [[322, 3, [tw]], [323, 3, [th]], [324, 4, offs], [325, 4, counts]];
  }else{
    for(let i = 0; i < w * h; i++) put(px, i * bps / 8, vals[i]);
    img = px; const rps = 7; offs = []; counts = [];
    for(let y = 0; y < h; y += rps){ offs.push(y * w * bps / 8); counts.push(Math.min(rps, h - y) * w * bps / 8); }
    extra = [[273, 4, offs], [278, 3, [rps]], [279, 4, counts]];
  }
  if(deflate){   // jokainen pala erikseen (zlib), kuten GeoServer
    const raw = new Uint8Array(img.buffer), parts = offs.map((o, i) => deflateSync(raw.subarray(o, o + counts[i])));
    const tot = parts.reduce((a, p) => a + p.length, 0), packed = new Uint8Array(tot);
    let o = 0; offs = []; counts = [];
    for(const p of parts){ packed.set(p, o); offs.push(o); counts.push(p.length); o += p.length; }
    img = new DataView(packed.buffer);
    for(const e of extra){ if(e[0] === 273 || e[0] === 324) e[2] = offs; if(e[0] === 279 || e[0] === 325) e[2] = counts; }
  }
  const nd = String(nodata) + '\0';
  const entries = [[256, 3, [w]], [257, 3, [h]], [258, 3, [bps]], [259, 3, [deflate ? 8 : 1]], [277, 3, [1]], [339, 3, [fmt]], ...extra,
    ...(matrix ? [[34264, 12, [16, 0, 0, 439904, 0, -16, 0, 7380096, 0, 0, 0, 0, 0, 0, 0, 1]]] : [[33550, 12, [16, 16, 0]], [33922, 12, [0, 0, 0, 439904, 7380096, 0]]]), [34735, 3, [1, 1, 0, 1, 1025, 0, 1, 1]],
    [42113, 2, [...nd].map(c => c.charCodeAt(0))]].sort((a, b) => a[0] - b[0]);
  const SZ = {2: 1, 3: 2, 4: 4, 12: 8};
  const head = 8, ifdLen = 2 + entries.length * 12 + 4;
  let ext = head + ifdLen; const extOff = [];
  for(const [, t, v] of entries){ const s = SZ[t] * v.length; extOff.push(s > 4 ? ext : 0); if(s > 4) ext += s + (s % 2); }
  const imgOff = ext, out = new DataView(new ArrayBuffer(imgOff + img.byteLength));
  out.setUint16(0, le ? 0x4949 : 0x4D4D); out.setUint16(2, 42, le); out.setUint32(4, head, le);
  out.setUint16(head, entries.length, le);
  entries.forEach(([tag, t, v], i) => {
    const p = head + 2 + i * 12, isOff = tag === 273 || tag === 324, vv = isOff ? v.map(o => o + imgOff) : v;
    out.setUint16(p, tag, le); out.setUint16(p + 2, t, le); out.setUint32(p + 4, v.length, le);
    const w1 = (o, x) => t === 3 ? out.setUint16(o, x, le) : t === 4 ? out.setUint32(o, x, le) : t === 12 ? out.setFloat64(o, x, le) : out.setUint8(o, x);
    const base = SZ[t] * v.length > 4 ? (out.setUint32(p + 8, extOff[i], le), extOff[i]) : p + 8;
    vv.forEach((x, k) => w1(base + k * SZ[t], x));
  });
  new Uint8Array(out.buffer).set(new Uint8Array(img.buffer), imgOff);
  return out.buffer;
}
test('GeoTIFF: nauhat ja tiilet, tavujärjestykset, tyypit, sijainti ja nodata', () => {
  const w = 37, h = 20, vals = Array.from({length: w * h}, (_, i) => (i * 7) % 250);
  for(const type of ['u8', 'u16', 'i16', 'f32']) for(const tiles of [false, true]) for(const big of [false, true]) for(const matrix of [false, true]){
    const r = C.parseGeoTiff(tiff({w, h, type, vals, tiles, big, matrix, nodata: type === 'f32' ? -9999 : 32767}));
    assert.equal(r.width, w); assert.equal(r.height, h);
    assert.deepEqual(Array.from(r.data), vals, type + ' ' + tiles + ' ' + big);
    assert.equal(r.dx, 16); assert.equal(r.e0, 439912); assert.equal(r.n1, 7380088);   // vasemman yläruudun keskipiste
    assert.equal(r.nodata, type === 'f32' ? -9999 : 32767);
  }
  assert.throws(() => C.parseGeoTiff(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer), /TIFF/);
});

test('GeoTIFF: DEFLATE-pakatut palat (Paitulin WCS compression=DEFLATE)', async () => {
  const w = 37, h = 20, vals = Array.from({length: w * h}, (_, i) => (i * 7) % 250);
  for(const type of ['u16', 'f32']) for(const tiles of [false, true]){
    const buf = tiff({w, h, type, vals, tiles, matrix: true, deflate: true, nodata: -9999});
    assert.throws(() => C.parseGeoTiff(buf), /parseGeoTiffAsync/);
    const r = await C.parseGeoTiffAsync(buf);
    assert.deepEqual(Array.from(r.data), vals, type + ' ' + tiles);
    assert.equal(r.e0, 439912);
  }
  // Pakkaamaton kulkee saman funktion läpi.
  const r = await C.parseGeoTiffAsync(tiff({w, h, type: 'u8', vals, nodata: 255}));
  assert.deepEqual(Array.from(r.data), vals);
});

test('piirto: sektorin monikulmio ja puolirengas oikealla etäisyydellä', () => {
  const ring = C.viewSectorRing(LAT, LON, -42.5, -7.5, 1000);
  assert.deepEqual(ring[0], [LON, LAT]); assert.deepEqual(ring[ring.length - 1], [LON, LAT]);
  for(const [lo, la] of ring.slice(1, -1)) assert.ok(Math.abs(C.distKm(LAT, LON, la, lo) - 1) < 0.005);
  const arc = C.viewArc(LAT, LON, 500);
  assert.equal(arc.length, 73);
  assert.ok(arc[0][0] < LON && arc[72][0] > LON && arc[36][1] > LAT);
});

test('laskenta-aika: profiili ja siirtoehdokkaat alle sekunnin (tavoite 3 s puhelimessa)', () => {
  const dem = raster(10, (de, dn) => 100 + 20 * Math.sin(de / 300) * Math.cos(dn / 400));
  const trees = raster(16, (de, dn) => (Math.sin(de / 90) + Math.cos(dn / 70) > 0.3) ? 150 : V.treeNoForest, Uint16Array, 32767);
  const t0 = performance.now();
  const r = C.viewAnalyze(dem, trees, LAT, LON);
  const ms = performance.now() - t0;
  assert.equal(r.ok, true);
  assert.ok(ms < 1000, 'kesti ' + ms.toFixed(0) + ' ms');
  console.log('viewAnalyze (profiili + 28 siirtoehdokasta): ' + ms.toFixed(1) + ' ms');
});

// Pohjoinen (päätös 129, työkaluun päätöksellä 134): 68° N pohjoispuolella koko kehä 360 suuntaa (1°, päätös 135), sektori mihin suuntaan tahansa.
function rasterAt(lat, lon, res, fn, Arr = Float32Array, nodata = -9999){
  const f = C.viewFrame(lat, lon), half = 3400, w = Math.ceil(2 * half / res) + 1, h = w;
  const e0 = Math.round(f.e) - half, n1 = Math.round(f.n) + half, data = new Arr(w * h);
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) data[y * w + x] = fn(e0 + x * res - f.e, n1 - y * res - f.n);
  return {width: w, height: h, data, dx: res, dy: res, e0, n1, nodata};
}
test('pohjoinen >= 68° N: koko kehä, etelään avautuva sektori kelpaa; etelämpänä puolikehä', () => {
  const N = 69.05, E = 20.8;   // Kilpisjärvi
  assert.equal(C.viewFrame(N, E).full, true); assert.equal(C.viewFrame(67.99, E).full, false);
  // Korkea seinä 1 km:n päässä kaikkialla paitsi etelässä 180° ± 72° (1°:n suunnat, n. 145°).
  const dem = rasterAt(N, E, 10, (de, dn) => {
    const d = Math.hypot(de, dn), b = (Math.atan2(de, dn) * 180 / Math.PI + 360) % 360;
    return d > 1000 && d < 1040 && Math.abs(b - 180) > 72 ? 400 : 100;
  });
  const trees = rasterAt(N, E, 16, () => V.treeNoForest, Uint16Array, 32767);
  const p = C.viewProfile(dem, trees, N, E);
  assert.equal(p.full, true); assert.equal(p.n, 360);
  const fx = C.viewFixed(p);
  assert.ok(fx.ok && fx.widest >= 140, 'etelän sektori ' + fx.widest);
  const s = fx.sectors.find(x => x.width === fx.widest);
  assert.ok(s.from > 100 && s.to < 260, JSON.stringify(s));
  // Sama paikka puolikehällä (pakotettu): etelä ei näy -> ei hyväksytä.
  const half = C.viewProfile(dem, trees, N, E, {...C.viewFrame(N, E), full: false});
  assert.equal(half.n, 181); assert.equal(C.viewFixed(half).ok, false);
  // Rajausalue: koko kehä -> myös etelään 3 km.
  const bb = C.viewBBox(N, E), f = C.viewFrame(N, E);
  assert.ok(f.n - bb.n0 > 3000 && bb.n1 - f.n > 3000);
  // Kaari: koko kehä 0…360.
  assert.equal(C.viewArc(N, E, 500, true).length, 145); assert.equal(C.viewArc(N, E, 500).length, 73);
});
test('koko kehän sektorit kiertävät 359° -> 0° ja kaikki auki = 360°', () => {
  assert.deepEqual(C.viewSectorsFull(new Array(360).fill(true)).map(x => [x.from, x.to, x.width]), [[0, 360, 360]]);
  const open = Array.from({length: 360}, (_, i) => i <= 20 || i >= 340);   // 340…20°
  const s = C.viewSectorsFull(open);
  assert.equal(s.length, 1); assert.deepEqual([s[0].from, s[0].to, s[0].width], [339.5, 380.5, 41]);
});

// ── Jatko 1 (päätös 135, 4.12.2026): 1°:n suunnat ja sulkeutumisetäisyys ──
// Tosi suunta hilan siirtymästä (karttapohjoisen kiertymä ~1° testipisteessä huomioitu).
const FR = C.viewFrame(LAT, LON), CONV = Math.atan2(FR.north[0], FR.north[1]) * 180 / Math.PI;
const brg = (de, dn) => Math.atan2(de, dn) * 180 / Math.PI - CONV;
const ki = k => C.viewAngles().indexOf(k);
const closeAt = (p, i, k) => p.close[i * p.nk + ki(k)];

test('kulmat: 25 säätimen arvoa 0–12°, sulkeutumisetäisyys jokaiselle', () => {
  assert.deepEqual(C.viewAngles(), Array.from({length: 25}, (_, k) => k / 2));
  const p = C.viewProfile(flat(), noTrees(), LAT, LON);
  assert.equal(p.close.length, V.dirs * 25);
  assert.ok(Array.prototype.every.call(p.close, c => c === C.VIEW_OPEN_M), 'tasainen maa ei sulkeudu');
  assert.deepEqual(C.viewReach(p, 3, 1000), new Array(V.dirs).fill(1000));
});

test('seinä suunnassa 30° ja etäisyydellä 700 m: sulkeutumisetäisyys ±10 m', () => {
  // 30 m korkea seinä 700–740 m, suunnat 20–40°. Kulma 0–2° sulkeutuu seinän etureunassa, 2,5° ei koskaan (atan(28,3/740) = 2,19°).
  const dem = raster(5, (de, dn) => { const d = Math.hypot(de, dn), b = brg(de, dn); return d >= 700 && d <= 740 && b >= 20 && b <= 40 ? 130 : 100; });
  const p = C.viewProfile(dem, noTrees(), LAT, LON), i = 90 + 30;
  for(const k of [0, 1, 2]) assert.ok(Math.abs(closeAt(p, i, k) - 700) <= 10, k + '°: ' + closeAt(p, i, k));
  assert.equal(closeAt(p, i, 2.5), C.VIEW_OPEN_M);
  assert.equal(closeAt(p, 90, 0), C.VIEW_OPEN_M, 'pohjoinen ei näe seinää');
  const r = C.viewReach(p, 0, 1000);
  assert.ok(Math.abs(r[i] - 700) <= 10 && r[90] === 1000);
  // Johdonmukaisuus: koko etäisyyden avoin (viewOpen, 100 m:n portaat) = sulkeutuu vasta etäisyyden jälkeen.
  for(const k of C.viewAngles()) for(const e of [500, 700, 800, 1000, 1500, 3000]){
    const o = C.viewOpen(p, k, e);
    for(let j = 0; j < V.dirs; j++) assert.equal(o[j], !p.noData[j] && closeAt(p, j, k) > e, k + '° ' + e + ' m suunta ' + j);
  }
});

test('aukot seinässä: 3° aukko näkyy täyttönä, 9° aukko ei muodosta ääriviivallista sektoria', () => {
  const wall = half => raster(5, (de, dn) => { const d = Math.hypot(de, dn); return d > 1000 && d < 1040 && Math.abs(brg(de, dn)) > half ? 200 : 100; });
  for(const [half, n] of [[1.5, 3], [4.5, 9]]){
    const p = C.viewProfile(wall(half), noTrees(), LAT, LON), reach = C.viewReach(p, 3, 1500);
    const full = reach.filter(r => r === 1500).length;
    assert.equal(full, n, half + ': koko matkan auki ' + full);
    assert.ok(reach[90] === 1500 && reach[90 - Math.ceil(half)] >= 990 && reach[90 - Math.ceil(half)] <= 1010);
    assert.deepEqual(C.viewFilter(p, 3, 1500), [], 'ei ääriviivallista sektoria (alle 10°)');
    const s = C.viewSectors(C.viewOpen(p, 3, 1500)).find(x => x.i0 <= 90 && x.i1 >= 90);
    assert.equal(s.width, n, 'leveys = suuntien määrä × 1°');
    assert.equal(C.viewReachRings(LAT, LON, reach).length, 1, 'kaikki suunnat yhtenä täyttöalueena');
  }
});

test('alle 100 m:ssä sulkeutuva suunta ei piirry', () => {
  // 20 m puusto 40–80 m pohjoiseen, leveys ±30 m: pohjoisen suunnat sulkeutuvat 40–50 m:ssä.
  const trees = raster(16, (de, dn) => dn >= 40 && dn <= 80 && Math.abs(de) <= 30 ? 200 : V.treeNoForest, Uint16Array, 32767);
  const p = C.viewProfile(flat(), trees, LAT, LON), reach = C.viewReach(p, 3, 1000);
  assert.ok(closeAt(p, 90, 3) < 100 && closeAt(p, 90, 3) >= 20);
  assert.equal(reach[90], 0); assert.equal(reach[0], 1000); assert.equal(reach[180], 1000);
  const rings = C.viewReachRings(LAT, LON, reach);
  assert.equal(rings.length, 2, 'aukko pohjoisessa jakaa täytön kahteen osaan');
});

test('Pekan tapaus 4.12.: puustoinen saari 500–600 m päässä vedellä, 0° / 1000 m -> täyttö rantaan asti, ei ääriviivaa', () => {
  // Järvi 80 m (vaakasuora, ei puustoa), saari suunnissa −15…+15° 500–600 m, maanpinta 81 m + puusto 16 m.
  const isl = (de, dn) => { const d = Math.hypot(de, dn); return d >= 500 && d <= 600 && Math.abs(brg(de, dn)) <= 15; };
  const dem = raster(10, (de, dn) => isl(de, dn) ? 81 : 80);
  const trees = raster(16, (de, dn) => isl(de, dn) ? 160 : V.treeNoForest, Uint16Array, 32767);
  const p = C.viewProfile(dem, trees, LAT, LON), reach = C.viewReach(p, 0, 1000);
  assert.ok(reach[90] >= 480 && reach[90] <= 520, 'saaren suunta: ' + reach[90]);
  assert.equal(reach[0], 1000); assert.equal(reach[180], 1000);
  const secs = C.viewFilter(p, 0, 1000);
  assert.ok(secs.length === 2 && secs.every(s => s.i1 < 90 || s.i0 > 90), 'saaren suunnat eivät kuulu ääriviivallisiin sektoreihin');
  assert.ok(secs.every(s => s.width >= 70), JSON.stringify(secs.map(s => s.width)));
  // Ennen (päätös 133): saaren suuntaan ei syntynyt mitään. Nyt yksi yhtenäinen täyttöalue, jonka ulkoreuna käy rannassa.
  const rings = C.viewReachRings(LAT, LON, reach);
  assert.equal(rings.length, 1);
  const q = rings[0][1 + 2 * 90];   // suunnan 0° alkukulma (−0,5°)
  assert.ok(Math.abs(C.distKm(LAT, LON, q[1], q[0]) * 1000 - reach[90]) < 2);
});

test('laskenta-aika 181 suunnalla siirtoehdokkaineen (tavoite < 3 s)', t => {
  // Kumpuileva maasto + laikuttainen metsä (pahin tapaus: kaikki ehdokkaat lasketaan).
  const dem = raster(10, (de, dn) => 100 + 8 * Math.sin(de / 230) * Math.cos(dn / 170));
  const trees = raster(16, (de, dn) => (Math.sin(de / 90) + Math.cos(dn / 70)) > 0.6 ? 150 : V.treeNoForest, Uint16Array, 32767);
  C.viewAnalyze(dem, trees, LAT, LON);   // lämmittely
  const t0 = performance.now(), r = C.viewAnalyze(dem, trees, LAT, LON), ms = performance.now() - t0;
  t.diagnostic('viewAnalyze 181 suuntaa + ehdokkaat: ' + ms.toFixed(0) + ' ms');
  assert.equal(r.ok, true);
  assert.ok(ms < 3000, ms + ' ms');
});

test('koko kehä (>= 68° N): 360 suuntaa, täyttö kiertää 359° -> 0° yhtenä alueena', () => {
  const N = 69.05, E = 20.8;
  // Korkea seinä 1 km:n päässä suunnissa 90…270° (etelän puoli kiinni), pohjoisen puoli auki 0…360 kierron yli.
  const dem = rasterAt(N, E, 10, (de, dn) => {
    const d = Math.hypot(de, dn), b = (Math.atan2(de, dn) * 180 / Math.PI + 360) % 360;
    return d > 1000 && d < 1040 && b > 100 && b < 260 ? 400 : 100;
  });
  const trees = rasterAt(N, E, 16, () => V.treeNoForest, Uint16Array, 32767);
  const p = C.viewProfile(dem, trees, N, E);
  assert.equal(p.n, 360); assert.equal(p.close.length, 360 * 25);
  const reach = C.viewReach(p, 3, 1500);
  assert.equal(reach[0], 1500); assert.ok(reach[180] >= 990 && reach[180] <= 1010, 'etelä seinään: ' + reach[180]);
  assert.equal(C.viewReachRings(N, E, reach, true).length, 1, 'kaikki suunnat yhtenä alueena');
  // Kaikki auki: yksi rengas koko kehän ympäri.
  const all = C.viewReach(C.viewProfile(rasterAt(N, E, 10, () => 100), trees, N, E), 3, 1000);
  const rings = C.viewReachRings(N, E, all, true);
  assert.equal(rings.length, 1); assert.equal(rings[0].length, 2 + 2 * 360);
  // Kaksi erillistä aukkoa (pohjoinen ja etelä): kaksi aluetta, myös kun toinen kiertää 0°:n yli.
  const two = new Array(360).fill(0); for(let i = -20; i <= 20; i++) two[(i + 360) % 360] = 800; for(let i = 170; i <= 190; i++) two[i] = 800;
  assert.equal(C.viewReachRings(N, E, two, true).length, 2);
});

test('laskenta-aika koko kehällä (360 suuntaa) siirtoehdokkaineen (tavoite < 3 s)', t => {
  const N = 69.05, E = 20.8;
  const dem = rasterAt(N, E, 10, (de, dn) => 100 + 8 * Math.sin(de / 230) * Math.cos(dn / 170));
  const trees = rasterAt(N, E, 16, (de, dn) => (Math.sin(de / 90) + Math.cos(dn / 70)) > 0.6 ? 150 : V.treeNoForest, Uint16Array, 32767);
  C.viewAnalyze(dem, trees, N, E);
  const t0 = performance.now(), r = C.viewAnalyze(dem, trees, N, E), ms = performance.now() - t0;
  t.diagnostic('viewAnalyze 360 suuntaa + ehdokkaat: ' + ms.toFixed(0) + ' ms');
  assert.equal(r.ok, true);
  assert.ok(ms < 3000, ms + ' ms');
});

// ── Päätös 136: yksi alue, erotinviivat, renkaat, työkalu aina 180° ──
test('päätös 136: alue yhtenä monikulmiona (myös aukkojen kanssa ja koko kehällä)', () => {
  const N = 181, reach = new Array(N).fill(1000);
  for(let i = 85; i <= 95; i++) reach[i] = 0;   // aukko pohjoisessa: ennen kaksi aluetta
  const poly = C.viewReachPolygon(LAT, LON, reach, false);
  assert.ok(Array.isArray(poly) && poly.length > 4);
  assert.deepEqual(poly[0], [LON, LAT]); assert.deepEqual(poly[poly.length - 1], poly[0], 'suljettu kehä');
  // Aukon kohdalla kehä käy kärjessä: kärki esiintyy alussa, aukossa ja lopussa.
  assert.equal(poly.filter(q => q[0] === LON && q[1] === LAT).length, 3);
  assert.equal(C.viewReachPolygon(LAT, LON, new Array(N).fill(0), false), null, 'ei mitään piirrettävää');
  // Koko kehä, kaikki auki: ympyrä ilman kärkeä.
  const full = C.viewReachPolygon(69.05, 20.8, new Array(360).fill(800), true);
  assert.equal(full.length, 360 + 1, 'vierekkäisten suuntien yhteiset kulmapisteet kerran'); assert.ok(!full.some(q => q[0] === 20.8 && q[1] === 69.05));
  // Koko kehä, kaksi aukkoa: silti yksi monikulmio.
  const two = new Array(360).fill(0); for(let i = -20; i <= 20; i++) two[(i + 360) % 360] = 800; for(let i = 170; i <= 190; i++) two[i] = 800;
  const p2 = C.viewReachPolygon(69.05, 20.8, two, true);
  assert.ok(p2 && p2.filter(q => q[0] === 20.8 && q[1] === 69.05).length >= 2);
});

test('päätös 136: erotinviivat vain koko etäisyyden >= 10° sektoreille, sama reuna kerran, ei puolikehän rajoilla', () => {
  // Seinä 1 km:n päässä suunnissa −30…+5°; aukko 3° kohdassa +40°.
  const dem = raster(5, (de, dn) => { const d = Math.hypot(de, dn), b = brg(de, dn); return d > 600 && d < 640 && ((b > -30 && b < 5) || (b > 38.5 && b < 80)) ? 200 : 100; });
  const p = C.viewProfile(dem, noTrees(), LAT, LON), secs = C.viewFilter(p, 3, 1000);
  assert.ok(secs.every(s => s.width >= 10));
  const seps = C.viewSeparators(LAT, LON, secs, 1000, false);
  // Sektorit: −90…−30, +5…+38,5, +80…+90: reunat −30, +5, +38,5 (alle 10° oleva 80…90 ei), puolikehän rajat pois.
  const b = seps.map(s => Math.round(s.bearing)).sort((x, y) => x - y);
  assert.ok(!b.includes(-90) && !b.includes(90), 'puolikehän rajoilla ei viivaa: ' + b);
  assert.equal(new Set(b).size, b.length, 'sama reuna kerran');
  for(const s of seps){ assert.deepEqual(s.line[0], [LON, LAT]); assert.ok(Math.abs(C.distKm(LAT, LON, s.line[1][1], s.line[1][0]) * 1000 - 1000) < 1); }
  // Sama reuna kahdesti (keinotekoiset vierekkäiset sektorit) -> yksi viiva.
  const dup = C.viewSeparators(LAT, LON, [{from: -60, to: -20, width: 40}, {from: -20, to: 10, width: 30}], 1000, false);
  assert.deepEqual(dup.map(s => s.bearing), [-60, -20, 10]);
  // Koko kehä: 360°:n sektorille ei viivoja, 0°/360° sama reuna.
  assert.equal(C.viewSeparators(69, 20, [{from: 0, to: 360, width: 360}], 1000, true).length, 0);
  assert.equal(C.viewSeparators(69, 20, [{from: 350, to: 360, width: 10}, {from: 0, to: 40, width: 40}], 1000, true).length, 3);
});

test('päätös 136: renkaat 200 m välein, lukemat suoraan pohjoisessa; jalat 500 ft välein', () => {
  const r = C.viewRingLines(LAT, LON, 1000, 200, false);
  assert.deepEqual(r.map(x => x.d), [200, 400, 600, 800, 1000]);
  for(const x of r){
    assert.ok(Math.abs(x.lab[0] - LON) < 1e-9, 'lukema pohjoislinjalla');
    assert.ok(Math.abs(C.distKm(LAT, LON, x.lab[1], x.lab[0]) * 1000 - x.d) < 0.5);
    assert.equal(x.line.length, 73, 'puolikaari −90…+90');
  }
  assert.deepEqual(C.viewRingLines(LAT, LON, 1500, 200, false).map(x => x.d), [200, 400, 600, 800, 1000, 1200, 1400]);
  const ft = C.viewRingLines(LAT, LON, 3000 * 0.3048, 500 * 0.3048, false);
  assert.equal(ft.length, 6); assert.ok(Math.abs(ft[5].d - 914.4) < 1e-6);
});

test('päätös 136: viewFilter sulkeutumisetäisyyksistä = viewOpen metreinä; toimii jaloilla', () => {
  const dem = raster(5, (de, dn) => { const d = Math.hypot(de, dn), b = brg(de, dn); return d > 700 && d < 740 && b > -40 && b < 20 ? 140 : 100; });
  const p = C.viewProfile(dem, noTrees(), LAT, LON);
  for(const k of [0, 3, 6]) for(const e of [500, 700, 1000, 1500])
    assert.deepEqual(C.viewFilter(p, k, e), C.viewSectors(C.viewOpen(p, k, e)).filter(s => s.draw), k + '° ' + e + ' m');
  // 2250 ft = 685,8 m (seinää ennen): pohjoinen auki; 2500 ft = 762 m: kiinni.
  assert.ok(C.viewFilter(p, 3, 2250 * 0.3048).some(s => s.from <= 0 && s.to >= 0));
  assert.ok(!C.viewFilter(p, 3, 2500 * 0.3048).some(s => s.from <= 0 && s.to >= 0));
});

test('päätös 136: työkalu laskee 68° N pohjoispuolellakin puolikehän (full = false)', () => {
  const N = 69.05, E = 20.8;
  assert.equal(C.viewFrame(N, E).full, true, 'oletus (esilaskennan sääntö) ennallaan');
  assert.equal(C.viewFrame(N, E, false).full, false);
  const dem = rasterAt(N, E, 10, () => 100), trees = rasterAt(N, E, 16, () => V.treeNoForest, Uint16Array, 32767);
  const r = C.viewAnalyze(dem, trees, N, E, false);
  assert.equal(r.full, false); assert.equal(r.n, 181); assert.equal(r.fixed.widest, 180);
  const bb = C.viewBBox(N, E, false), bf = C.viewBBox(N, E);
  assert.ok(bb.n0 > bf.n0 + 2000, 'haku vain pohjoispuolelta');
});
