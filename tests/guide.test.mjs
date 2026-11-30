// Aurora Atlas Guide (ARCHITECTURE.md §9, päätökset 108–114): analyysin puhtaat funktiot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const A = createRequire(import.meta.url)('../aurora-core.js');

const ROV = {lat: 66.50, lon: 25.73};
const NOW = new Date('2026-12-10T16:00:00Z');   // Rovaniemellä pimeää, kuu lähes uusi
// Pilvet: selkeää pohjoisessa (lat > 66,6), pilvistä muualla; Kp 4.
const src = (cloud = (lat) => lat > 66.6 ? 0 : 90) => ({
  cloudAt: (lat, lon) => { const pct = cloud(lat, lon); return pct == null ? null : {pct, factor: A.cloudTransmit(pct)}; },
  kpBlockAt: at => ({kp: 4, t: at}),
});
const pre = (lat, lon, o = {}) => ({kind: 'pre', lat, lon, name: '', pts: 50, winter: true, lit: false, ...o});
const opts = (o = {}) => ({driveMin: 60, window: 'dark', places: 'both', order: 'best', ...o});

test('suunta: neljä pääsuuntaa ±45°', () => {
  assert.deepEqual([0, 44, 46, 134, 136, 224, 226, 314, 316, 359].map(A.guideDir), ['n', 'n', 'e', 'e', 's', 's', 'w', 'w', 'n', 'n']);
  assert.ok(Math.abs(A.guideBearing(66, 25, 67, 25)) < 0.01);
  assert.ok(Math.abs(A.guideBearing(66, 25, 66, 26) - 90) < 1);
});

test('ajoajan arvio: linnuntie × 1,3 / 70 km/h', () => {
  assert.ok(Math.abs(A.guideDriveEstMin(70) - 78) < 0.01);
});

test('kuukerroin 0,85..1; kuu horisontin alla ei vähennä', () => {
  for(let d = 0; d < 30; d++) for(const h of [0, 6, 12, 18]){
    const t = new Date(Date.UTC(2026, 11, 1 + d, h)), f = A.guideMoonFactor(t, ROV.lat, ROV.lon), m = A.moonPos(t, ROV.lat, ROV.lon);
    assert.ok(f <= 1 && f >= 1 - A.GUIDE.moonMaxCut - 1e-9);
    if(m.alt <= 0) assert.equal(f, 1);
  }
});

test('aikaikkuna: ilta, yö ja koko pimeä aika', () => {
  const now = new Date(2026, 11, 10, 18, 20);   // puhelimen aikaa
  const e = A.guideWindow('evening', now, ROV.lat, ROV.lon);
  assert.equal(e.from.getTime(), now.getTime());
  assert.equal(e.to.getTime(), new Date(2026, 11, 11, 0).getTime());
  assert.equal(e.hours.length, 6);   // 18..23
  assert.equal(e.extra.getTime(), e.to.getTime());
  const n = A.guideWindow('night', now, ROV.lat, ROV.lon);
  assert.equal(n.from.getTime(), new Date(2026, 11, 11, 0).getTime());
  assert.equal(n.hours.length, 5);
  // Klo 02: yö on käynnissä, ilta = seuraava ilta.
  const at2 = new Date(2026, 11, 11, 2, 0);
  assert.equal(A.guideWindow('night', at2, ROV.lat, ROV.lon).hours.length, 3);
  assert.equal(A.guideWindow('evening', at2, ROV.lat, ROV.lon).from.getTime(), new Date(2026, 11, 11, 17).getTime());
  const d = A.guideWindow('dark', NOW, ROV.lat, ROV.lon);
  assert.equal(d.from.getTime(), NOW.getTime());
  assert.ok(d.hours.length <= A.NIGHT_CFG.maxHours + 1);
  // Keskikesä: ei pimeää.
  assert.equal(A.guideWindow('dark', new Date('2026-06-21T12:00:00Z'), ROV.lat, ROV.lon), null);
});

test('GeoJSON-kentät luetaan väljästi', () => {
  const p = A.guideParsePlaces({features: [
    {geometry: {type: 'Point', coordinates: [25.7, 66.6]}, properties: {pisteet: 82.5, lahde: 'aukea', nimi: null, sektori_deg: 120, aukea: 'suo',
      tie_m: 40, tieyhteys: 'Talvihoidettu tie', laavu_m: 350, pysakointi_m: null, katuvaloalue: 0, kajo_vahennys: 3.2}},
    {geometry: {type: 'Point', coordinates: [25.8, 66.7]}, properties: {pisteet: '71', nimi: 'Laavu', tieyhteys: 'Yksityistie tai metsäautotie', katuvaloalue: 1, pysakointi_m: 20}},
    {geometry: {type: 'LineString', coordinates: []}, properties: {}},
    {geometry: {type: 'Point', coordinates: [999, 66]}, properties: {}},
  ]});
  assert.equal(p.length, 2);
  assert.deepEqual([p[0].pts, p[0].winter, p[0].laavuM, p[0].parkM, p[0].lit, p[0].sector], [82.5, true, 350, null, false, 120]);
  assert.deepEqual([p[1].pts, p[1].winter, p[1].lit, p[1].parkM, p[1].name], [71, false, true, 20, 'Laavu']);
});

test('pisteytys = Kp-% × pilvikerroin × pimeys × kuu (sama kuin computeNight + kuu)', () => {
  const win = A.guideWindow('dark', NOW, ROV.lat, ROV.lon), h = A.guideHours(67, 25.7, win, NOW, src());
  assert.equal(h.length, win.hours.length + 1);
  const x = h[2], mlat = A.magLat(67, 25.7);
  const want = Math.round(A.visibilityIndex(A.kpVisibility(4, mlat).p, 1, A.darknessFactor(A.sunAltitude(x.at, 67, 25.7))) * A.guideMoonFactor(x.at, 67, 25.7));
  assert.equal(x.chance, want);
  assert.ok(x.chance > 40);
  assert.ok(A.guideHours(66.3, 25.7, win, NOW, src())[2].chance < 15);   // pilvistä -> Heikko
});

test('karkea rajaus, ajoaika ja 8 paikkaa >= 5 km välein', () => {
  const list = [];
  for(let i = 0; i < 40; i++) list.push(pre(66.62 + i * 0.01, 25.73, {pts: 50 + i}));   // 1,1 km välein pohjoiseen
  list.push(pre(69.5, 25.73));   // 330 km: karkea rajaus pudottaa
  list.push(pre(66.3, 25.73));   // etelässä pilvistä
  const r = A.guideAnalyze(ROV, [], list, opts({driveMin: 60}), NOW, src());
  assert.equal(r.kind, 'ok');
  assert.equal(r.counts.pre, 42);
  assert.equal(r.counts.crude, 41);
  assert.ok(r.places.length <= 8 && r.places.length >= 2);
  for(const a of r.places) for(const b of r.places) if(a !== b) assert.ok(A.distKm(a.lat, a.lon, b.lat, b.lon) >= 5);
  for(const c of r.places){ assert.ok(c.driveMin <= 60); assert.equal(c.driveEst, true); }
  assert.equal(r.dirs[0].dir, 'n');
  assert.ok(r.dirs[0].best && r.dirs[0].best.from >= NOW && r.dirs[0].best.to <= r.win.to);
  assert.equal(r.allWeak, false);
  // Saapuminen aikaisintaan nyt + ajoaika; ajoaika ei muuta prosenttia.
  for(const c of r.places) assert.ok(c.best.at.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
});

test('omat paikat: pisteytetään aina, lähellä oleva esilaskettu piiloon, ajoajan ulkopuoliset omana listanaan', () => {
  const own = [{id: 'a', name: 'Oma', lat: 66.70, lon: 25.73}, {id: 'b', name: 'Kaukana', lat: 68.9, lon: 25.73}, {id: 'c', name: 'Pilvessä', lat: 66.3, lon: 25.73}];
  const list = [pre(66.7018, 25.73, {pts: 99}), pre(66.72, 25.73), pre(66.80, 25.73)];   // 200 m, 2,2 km ja 11 km omasta
  const r = A.guideAnalyze(ROV, own, list, opts(), NOW, src());
  const names = r.places.map(c => c.name || c.kind);
  assert.ok(names.includes('Oma') && names.includes('Pilvessä'));
  assert.equal(r.places.filter(c => c.kind === 'pre').length, 1);   // 200 m piilossa, 2,2 km liian lähellä (< 5 km), 11 km mukana
  assert.deepEqual(r.ownFar.map(c => c.name), ['Kaukana']);
  assert.ok(r.ownFar[0].best && r.ownFar[0].best.pct != null);
  // Vain omat / vain esilasketut.
  assert.ok(A.guideAnalyze(ROV, own, list, opts({places: 'own'}), NOW, src()).places.every(c => c.kind === 'own'));
  const onlyPre = A.guideAnalyze(ROV, own, list, opts({places: 'pre'}), NOW, src());
  assert.ok(onlyPre.places.every(c => c.kind === 'pre') && onlyPre.ownFar.length === 0);
  // Yli 8 omaa paikkaa: kaikki näkyvät.
  const many = Array.from({length: 10}, (_, i) => ({id: 'm' + i, name: 'M' + i, lat: 66.61 + i * 0.002, lon: 25.73}));
  assert.equal(A.guideAnalyze(ROV, many, list, opts(), NOW, src()).places.filter(c => c.kind === 'own').length, 10);
});

test('pysäköinti, kajo, sektorin suunta ja paras tunti (versio 2, oikean aineiston arvot)', () => {
  const p = A.guideParsePlaces({features: [
    {geometry: {type: 'Point', coordinates: [25.7, 66.7]}, properties: {lahde: 'levähdysalue', nimi: 'Vikajärvi', aukea: '-', pysakointi_m: 3000, laavu_m: 3000, kajo_vahennys: 0, sektori_deg: 120, sektori_suunta: -30}},
    {geometry: {type: 'Point', coordinates: [25.7, 66.8]}, properties: {lahde: 'aukean reuna', nimi: '', aukea: 'avosuo', pysakointi_m: 90, kajo_vahennys: 4, sektori_deg: 75}},
    {geometry: {type: 'Point', coordinates: [25.7, 66.9]}, properties: {lahde: 'laavu', aukea: 'vesistö', pysakointi_m: 400, kajo_vahennys: 12, sektori_suunta: 20}},
  ]});
  assert.deepEqual(p.map(A.guideParking), ['yes', {m: 90}, null]);
  assert.deepEqual(p.map(c => A.guideGlowClass(c.glow)), ['none', 'mild', 'strong']);
  assert.deepEqual(p.map(c => c.sectorDir), [330, null, 20]);
  assert.deepEqual(p.map(c => c.open), ['', 'avosuo', 'vesistö']);
  const r = A.guideAnalyze(ROV, [], p, opts({driveMin: 120}), NOW, src());
  for(const c of r.places){
    assert.ok(c.peak && c.peak.pct === Math.max(...c.hours.slice(0, -1).map(h => h.chance)));
    assert.ok(c.peak.t >= r.win.hours[0] && c.peak.t <= r.win.hours[r.win.hours.length - 1]);
  }
  // Ajoneuvovalintaa ei ole: yksityistien paikka on aina mukana.
  const priv = A.guideAnalyze(ROV, [], [pre(66.7, 25.73, {winter: false})], opts(), NOW, src());
  assert.equal(priv.places.length, 1);
});

test('kaikki Heikkoja -> allWeak; ei dataa -> esilaskettu pois, oma jää; latautuva askel -> loading', () => {
  const list = [pre(66.7, 25.73), pre(66.8, 25.73)];
  assert.equal(A.guideAnalyze(ROV, [], list, opts(), NOW, src(() => 95)).allWeak, true);
  const none = A.guideAnalyze(ROV, [{id: 'a', name: 'Oma', lat: 66.7, lon: 25.9}], list, opts(), NOW, src(() => null));
  assert.deepEqual(none.places.map(c => c.kind), ['own']);
  assert.equal(none.places[0].best, null);
  const s = src(); s.cloudAt = () => undefined;
  assert.equal(A.guideAnalyze(ROV, [], list, opts(), NOW, s).kind, 'loading');
});

test('järjestys: paras / ajoaika; suunnat vain jos paikkoja', () => {
  const list = [pre(66.65, 25.73), pre(66.95, 25.73), pre(66.65, 26.6)];   // lähellä N, kaukana N, itä
  const clear = src(lat => lat > 66.9 ? 0 : 40);
  const b = A.guideAnalyze(ROV, [], list, opts({driveMin: 120}), NOW, clear);
  assert.equal(b.dirs[0].dir, 'n');
  assert.ok(b.dirs[0].places[0].lat > 66.9);
  const d = A.guideAnalyze(ROV, [], list, opts({driveMin: 120, order: 'drive'}), NOW, clear);
  assert.ok(d.dirs[0].places[0].lat < 66.7);
  assert.deepEqual(b.dirs.map(x => x.dir).sort(), ['e', 'n']);
});

test('suorituskyky: 3000 paikkaa × 16 h alle 2 s (ilman hilanäytteistystä)', () => {
  const list = Array.from({length: 3000}, (_, i) => pre(66.2 + (i % 60) * 0.012, 24.9 + Math.floor(i / 60) * 0.035));
  const t = Date.now(), r = A.guideAnalyze(ROV, [], list, opts({driveMin: 360}), NOW, src());
  assert.equal(r.kind, 'ok');
  assert.ok(Date.now() - t < 2000, 'kesti ' + (Date.now() - t) + ' ms');
});
