// Aurora Atlas Guide (ARCHITECTURE.md §9, päätökset 108–130): analyysin puhtaat funktiot.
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
  assert.deepEqual(p.map(c => c.winterField), [false, false]);   // vanha tiedosto: ei talvitie-kenttää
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

test('rajaus ajoajan sisään, ajoaika ja 8 paikkaa >= 5 km välein', () => {
  const list = [];
  for(let i = 0; i < 40; i++) list.push(pre(66.62 + i * 0.01, 25.73, {pts: 50 + i}));   // 1,1 km välein pohjoiseen
  list.push(pre(69.5, 25.73));   // 330 km: ajoajan ulkopuolella
  list.push(pre(66.3, 25.73));   // etelässä pilvistä
  const r = A.guideAnalyze(ROV, [], list, opts({driveMin: 60}), NOW, src());
  assert.equal(r.kind, 'ok');
  assert.equal(r.counts.pre, 42);
  assert.equal(r.counts.crude, list.filter(p => A.guideDriveEstMin(A.distKm(ROV.lat, ROV.lon, p.lat, p.lon)) <= 60).length);
  assert.ok(r.places.length <= 8 && r.places.length >= 2);
  for(const a of r.places) for(const b of r.places) if(a !== b) assert.ok(A.distKm(a.lat, a.lon, b.lat, b.lon) >= 5);
  for(const c of r.places){ assert.ok(c.driveMin <= 60); assert.equal(c.driveEst, true); }
  assert.equal(r.dirs[0].dir, 'n');
  assert.ok(r.dirs[0].best && r.dirs[0].best.from >= NOW && r.dirs[0].best.to <= r.win.to);
  assert.equal(r.allWeak, false);
  // Saapuminen aikaisintaan nyt + ajoaika; ajoaika ei muuta prosenttia.
  for(const c of r.places) assert.ok(c.best.at.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
});

test('aluetaso (päätös 128): 8 suuntaa × 1 h renkaat, paikat vain parhaista lohkoista ja lohkoista, joissa on oma paikka', () => {
  // Selkeää vain koillisessa ja idässä; paikkoja joka suunnassa 45 km:n ja 100 km:n päässä.
  const cloud = (lat, lon) => lon > 26.2 ? 5 : 85;
  const list = [];
  for(let b = 0; b < 360; b += 15) for(const km of [20, 45, 80, 100]){ const p = A.guideDest(ROV.lat, ROV.lon, b, km); list.push(pre(p.lat, p.lon, {tag: b + '/' + km})); }
  const r = A.guideAnalyze(ROV, [], list, opts({driveMin: 120}), NOW, src(cloud));
  assert.equal(r.blocks.length, 16);                       // 2 rengasta × 8 suuntaa
  assert.equal(r.blocks.filter(b => b.used).length, 6);
  assert.equal(r.counts.blocks, 6);
  const ringKm = 70 / 1.3;
  assert.ok(Math.abs(r.blocks[8].k0 - ringKm) < 1e-9 && Math.abs(r.blocks[8].k1 - 2 * ringKm) < 1e-9);
  // Parhaat lohkot ovat itäpuolella (suunnat NE = 1, E = 2, SE = 3), pilviset länsilohkot eivät ole mukana.
  const best = r.blocks.filter(b => b.rank && b.rank <= 3);
  assert.ok(best.every(b => [1, 2, 3].includes(b.dir)), JSON.stringify(best.map(b => [b.ring, b.dir, b.cloud])));
  for(const b of r.blocks) if(b.dir === 6) assert.ok(b.cloud > 80 && b.clear < 20);
  assert.ok(r.counts.scored < list.length);                // vain valittujen lohkojen paikat pisteytettiin
  for(const c of r.places) assert.ok(c.block.used);
  assert.ok(r.places[0].lon > 26.2);
  // Oma paikka pilvisessä lännessä: sen lohko tulee mukaan ja paikka pisteytetään.
  const w = A.guideDest(ROV.lat, ROV.lon, 270, 45);
  const r2 = A.guideAnalyze(ROV, [{id: 'w', name: 'Länsi', lat: w.lat, lon: w.lon}], list, opts({driveMin: 120}), NOW, src(cloud));
  assert.equal(r2.blocks.filter(b => b.used).length, 7);
  assert.ok(r2.blocks.find(b => b.dir === 6 && b.ring === 0).used);
  assert.deepEqual(r2.ownIn.map(c => c.name), ['Länsi']);
  assert.ok(r2.ownIn[0].best && r2.ownIn[0].best.pct != null);
  // 30 min: yksi rengas, katkaistu ajoaikaan.
  const r3 = A.guideAnalyze(ROV, [], list, opts({driveMin: 30}), NOW, src(cloud));
  assert.equal(r3.blocks.length, 8);
  assert.ok(Math.abs(r3.blocks[0].k1 - ringKm / 2) < 1e-9);
});

test('pilvisyys = mallien mediaani ja yksimielisyys x/N (päätös 128)', () => {
  const many = vals => ({cloudsAt: () => ({vals, loading: false}), kpBlockAt: at => ({kp: 4, t: at})});
  const win = A.guideWindow('dark', NOW, ROV.lat, ROV.lon);
  const h = A.guideHours(66.7, 25.7, win, NOW, many([10, 20, 90, 40]));
  assert.equal(h[1].cloud, 30);                            // mediaani (20 + 40) / 2
  assert.deepEqual(h[1].agree, {k: 3, n: 4});              // 3/4 mallia näyttää alle 50 %
  assert.deepEqual(A.guideHours(66.7, 25.7, win, NOW, many([10, 80, 90]))[1].agree, {k: 1, n: 3});   // puuttuva malli pienentää nimittäjää
  assert.equal(A.guideHours(66.7, 25.7, win, NOW, many([10, 80, 90]))[1].cloud, 80);
  assert.equal(A.guideHours(66.7, 25.7, win, NOW, many([]))[1].chance, null);
  const r = A.guideAnalyze(ROV, [], [pre(66.7, 25.73)], opts(), NOW, many([10, 20, 90, 40]));
  assert.deepEqual(r.places[0].best.agree, {k: 3, n: 4});
  assert.equal(r.models, 4);
  // Latautuva malli: loading; partial -> lasketaan saatavilla olevilla.
  const part = {cloudsAt: () => ({vals: [10, 20], loading: true}), kpBlockAt: at => ({kp: 4, t: at})};
  assert.equal(A.guideAnalyze(ROV, [], [pre(66.7, 25.73)], opts(), NOW, part).kind, 'loading');
  assert.deepEqual(A.guideAnalyze(ROV, [], [pre(66.7, 25.73)], opts({partial: true}), NOW, part).places[0].best.agree, {k: 2, n: 2});
});

test('täysi yksimielisyys nostaa paikan etusijalle eikä suodata (päätös 134)', () => {
  // Pohjoisessa mediaani 20 % mutta yksi malli pilvessä (3/4); etelässä mediaani 30 % ja kaikki mallit selkeitä (4/4).
  const s = {cloudsAt: (lat) => ({vals: lat > 66.75 ? [10, 15, 25, 90] : [28, 30, 30, 32], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const r = A.guideAnalyze(ROV, [], [pre(66.9, 25.73, {tag: '3/4'}), pre(66.6, 25.73, {tag: '4/4'})], opts(), NOW, s);
  assert.deepEqual(r.places.map(c => [c.tag, c.unanimous]), [['4/4', true], ['3/4', false]]);   // molemmat mukana, yksimielinen ensin
  assert.ok(r.places[1].best.rank > r.places[0].best.rank);                                  // vaikka toinen on mediaaniltaan selkeämpi
  assert.equal(A.guideUnanimous({k: 3, n: 3}), true);
  assert.equal(A.guideUnanimous({k: 2, n: 3}), false);
  assert.equal(A.guideUnanimous({k: 1, n: 1}), false);     // yksi malli ei ole yksimielisyyttä
  assert.equal(A.guideUnanimous(null), false);
  // Oma paikka ei ohita lähellä olevaa täysin yksimielistä esilaskettua, jos oma ei itse ole yksimielinen.
  const s2 = {cloudsAt: (lat) => ({vals: lat > 66.71 ? [28, 30, 30, 32] : [10, 28, 30, 90], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const r2 = A.guideAnalyze(ROV, [{id: 'o', name: 'Oma', lat: 66.60, lon: 25.73}], [pre(66.9, 25.73)], opts(), NOW, s2);
  assert.deepEqual(r2.places.map(c => c.kind), ['pre', 'own']);
});

test('paikan pilvialue: 1/3 oma ruutu + 2/3 sektori sektori_suunta ± 60°, 30 km (päätös 128)', () => {
  const C = A.GUIDE.cloud;
  assert.ok(Math.abs(C.ownW - 1 / 3) < 1e-9 && Math.abs(C.sectorW - 2 / 3) < 1e-9);
  assert.deepEqual(C.rings, [[0, 5, 0.5], [5, 10, 1], [10, 20, 1], [20, 30, 0.5]]);
  const P = {lat: 66.7, lon: 25.7};
  // Paikalla selkeää, pilvirintama alkaa 12 km pohjoisessa: renkaat 0–5 ja 5–10 selkeitä, 10–20 ja 20–30 pilvessä
  // (keskietäisyydet 15 ja 25 km, kaikki neljä 30°:n sektoria rajan pohjoispuolella vain suoraan pohjoiseen katsottaessa).
  const front = src((lat) => lat > P.lat + 12 / 111.2 ? 100 : 0);
  const sky = A.guideSky(front, [NOW]), pts = A.guideSkyPoints(sky, P.lat, P.lon, 0);
  assert.equal(pts.cells.length, 16);
  const s = A.guidePlaceSky(sky, pts, 0);
  assert.equal(s.own, 0);
  // rengas 10–20 (15 km): sektorit ±15° pohjoisessa rajan takana (15 × cos 15° = 14,5 km), ±45° ei (10,6 km); rengas 20–30: kaikki takana
  const want = (1 * 2 * 100 + 0.5 * 4 * 100) / (4 * (0.5 + 1 + 1 + 0.5));
  assert.ok(Math.abs(s.sector - want) < 1e-9, s.sector + ' vs ' + want);
  assert.ok(Math.abs(s.cloud - (2 / 3) * want) < 1e-9);
  // Sama paikka, sektori etelään: selkeää.
  assert.equal(A.guidePlaceSky(sky, A.guideSkyPoints(sky, P.lat, P.lon, 180), 0).cloud, 0);
  // Pilvisektorin lohkot ovat samat arvot ja lähin pilvireuna 15 km pohjoisessa.
  const d = A.guideSkyDetail(sky, pts, 0);
  assert.equal(d.cells.filter(c => c.pct === 100).length, 6);
  assert.equal(d.sector, Math.round(want));
  assert.equal(d.edge.km, 15);
  assert.ok(d.edge.bearing === 345 || d.edge.bearing === 15);
  // Analyysi: kaksi yhtä selkeää paikkaa, toisen pohjoispuolella pilveä -> selkeän sektorin paikka ensin, vaikka toisella on enemmän pisteitä.
  const a = pre(P.lat, P.lon, {pts: 90, tag: 'pilvi pohjoisessa'}), b = pre(P.lat - 0.2, P.lon, {pts: 10, tag: 'selkeä'});
  const r = A.guideAnalyze(ROV, [], [a, b], opts(), NOW, front);
  assert.deepEqual(r.places.map(c => c.tag), ['selkeä', 'pilvi pohjoisessa']);
  assert.ok(r.places[1].sky.edge && r.places[1].sky.cells.length === 16);
  // sektori_suunta käytössä: sama paikka etelään avautuvalla sektorilla on selkeä.
  const r2 = A.guideAnalyze(ROV, [], [{...a, sectorDir: 180}], opts(), NOW, front);
  assert.equal(r2.places[0].hours[r2.places[0].best.i].cloud, 0);
});

test('järjestys pilvettömyyden mukaan, prosentti kuten ennen; yön otsikko (päätös 128)', () => {
  // Kp vaihtelee tunneittain: selkein paikka on ensin, vaikka Kp ei vaikuta järjestykseen.
  const s = src((lat) => lat > 66.75 ? 10 : 35);
  const r = A.guideAnalyze(ROV, [], [pre(66.7, 25.73), pre(66.8, 25.73)], opts(), NOW, s);
  assert.ok(r.places[0].lat > 66.75);
  const c = r.places[0], h = c.hours[c.best.i], mlat = A.magLat(c.lat, c.lon);
  const want = Math.round(A.visibilityIndex(A.kpVisibility(4, mlat).p, A.cloudTransmit(h.cloud), A.darknessFactor(A.sunAltitude(h.at, c.lat, c.lon))) * A.guideMoonFactor(h.at, c.lat, c.lon));
  assert.ok(Math.abs(c.best.pct - want) <= 1, c.best.pct + ' vs ' + want);
  assert.equal(c.best.clear, Math.round(h.clear));
  assert.ok(r.head.kpPct === Math.round(A.kpVisibility(4, A.magLat(ROV.lat, ROV.lon)).p) && r.head.kp === 4);
  assert.ok(r.head.dark && r.head.dark.to > NOW && r.head.moon >= 0 && r.head.moon <= 100);
});

test('paras aika vain saapumisesta eteenpäin (päätös 128, B5)', () => {
  // Selkeää vain ikkunan ensimmäisen tunnin; sen jälkeen pilvistä. Paikka on 1,5 h ajon päässä.
  const first = A.guideWindow('dark', NOW, ROV.lat, ROV.lon).hours[0].getTime();
  const s = {cloudsAt: (lat, lon, at) => ({vals: [at.getTime() < first + 3600e3 ? 0 : 70], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const p = A.guideDest(ROV.lat, ROV.lon, 0, 75);          // 75 km -> n. 84 min
  const r = A.guideAnalyze(ROV, [], [pre(p.lat, p.lon)], opts({driveMin: 120}), NOW, s);
  const c = r.places[0];
  assert.ok(c.first >= 1);
  assert.ok(c.peak.t.getTime() >= r.win.hours[c.first].getTime());           // paras tunti ei ole tunti, johon ei ehdi
  assert.ok(c.peak.pct < 30);                                                // ensimmäisen tunnin selkeä arvo ei näy
  assert.equal(c.hours[0].chance, null);
  assert.ok(c.best.at.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
  const d = r.dirs[0];
  if(d.best) assert.ok(d.best.from.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
  // Ajoajan ulkopuolinen oma paikka: ei parasta tuntia ajalta, johon ei ehdi (ikkuna "ilta", paikka 5 h päässä).
  const far = A.guideDest(ROV.lat, ROV.lon, 0, 270);
  const now = new Date(2026, 11, 10, 21, 30);
  const r2 = A.guideAnalyze(ROV, [{id: 'f', name: 'Kaukana', lat: far.lat, lon: far.lon}], [], opts({window: 'evening', driveMin: 60}), now, src(() => 0));
  assert.deepEqual(r2.ownFar.map(c => [c.name, c.best, c.peak]), [['Kaukana', null, null]]);
});

test('talvitiesuodatus (päätös 130): oletuksena piilossa, kytkin näyttää, omat aina, vanha tiedosto ilman kenttää ei suodatu', () => {
  const gj = (tv) => ({features: [0, 1, 2].map(i => ({geometry: {type: 'Point', coordinates: [25.73, 66.65 + i * 0.07]},
    properties: {pisteet: 50, tieyhteys: i === 1 ? 'Talvihoidettu tie' : 'Yksityistie tai metsäautotie – aurauksesta ei tietoa', ...(tv ? {talvitie: i === 1 ? 1 : 0} : {})}}))});
  const neu = A.guideParsePlaces(gj(true)), vanha = A.guideParsePlaces(gj(false));
  assert.deepEqual(neu.map(p => [p.winter, p.winterField]), [[false, true], [true, true], [false, true]]);
  const own = [{id: 'o', name: 'Oma metsätien päässä', lat: 66.9, lon: 25.73}];
  const r = A.guideAnalyze(ROV, own, neu, opts(), NOW, src(() => 0));
  assert.equal(r.places.filter(c => c.kind === 'pre').length, 1);
  assert.ok(r.places.filter(c => c.kind === 'pre')[0].winter);
  assert.equal(r.places.filter(c => c.kind === 'own').length, 1);
  assert.equal(r.counts.road, 2);
  assert.equal(r.roadFilter, true);
  const all = A.guideAnalyze(ROV, own, neu, opts({allRoads: true}), NOW, src(() => 0));
  assert.equal(all.places.filter(c => c.kind === 'pre').length, 3);
  assert.equal(all.counts.road, 0);
  const old = A.guideAnalyze(ROV, [], vanha, opts(), NOW, src(() => 0));
  assert.equal(old.places.length, 3);
  assert.equal(old.roadFilter, false);
});

test('omat paikat kilpailevat (päätös 129): katto ja 5 km, tasatilanteessa oma voittaa, omat aina omassa osiossaan', () => {
  const own = [{id: 'a', name: 'Oma', lat: 66.70, lon: 25.73}, {id: 'b', name: 'Kaukana', lat: 68.9, lon: 25.73}, {id: 'c', name: 'Pilvessä', lat: 66.3, lon: 25.73}];
  const list = [pre(66.7018, 25.73, {pts: 99}), pre(66.72, 25.73), pre(66.80, 25.73)];   // 200 m, 2,2 km ja 11 km omasta
  const r = A.guideAnalyze(ROV, own, list, opts(), NOW, src());
  // Sama pilvettömyys -> oma ensin; 200 m piilossa, 2,2 km liian lähellä omaa (< 5 km), 11 km mukana.
  assert.equal(r.places[0].name, 'Oma');
  assert.equal(r.places.filter(c => c.kind === 'pre').length, 1);
  assert.deepEqual(r.ownIn.map(c => c.name), ['Oma', 'Pilvessä']);
  assert.deepEqual(r.ownIn.map(c => c.num), [1, r.places.findIndex(c => c.name === 'Pilvessä') + 1]);
  assert.deepEqual(r.ownFar.map(c => c.name), ['Kaukana']);
  // Vain omat / vain esilasketut.
  assert.ok(A.guideAnalyze(ROV, own, list, opts({places: 'own'}), NOW, src()).places.every(c => c.kind === 'own'));
  const onlyPre = A.guideAnalyze(ROV, own, list, opts({places: 'pre'}), NOW, src());
  assert.ok(onlyPre.places.every(c => c.kind === 'pre') && onlyPre.ownFar.length === 0 && onlyPre.ownIn.length === 0);
  // Esilaskettu 2,2 km:n päässä on 2 %-yks. parempi -> oma voittaa; 10 %-yks. parempi -> esilaskettu voittaa ja oma jää vain omaan osioonsa.
  const flat = (ownPct, prePct) => ({cloudsAt: (lat) => ({vals: [lat > 66.71 ? prePct : ownPct], loading: false}), kpBlockAt: at => ({kp: 4, t: at})});
  const t1 = A.guideAnalyze(ROV, [own[0]], [pre(66.72, 25.73)], opts(), NOW, flat(20, 19));
  assert.deepEqual(t1.places.map(c => c.kind), ['own']);
  assert.ok(Math.round(t1.ownIn[0].best.rank) < 100);
  const t2 = A.guideAnalyze(ROV, [own[0]], [pre(66.72, 25.73)], opts(), NOW, flat(60, 0));
  assert.deepEqual(t2.places.map(c => c.kind), ['pre']);
  assert.deepEqual(t2.ownIn.map(c => [c.name, c.num]), [['Oma', null]]);
  assert.ok(t2.ownIn[0].best && t2.ownIn[0].best.pct != null);                // pisteytetty, vaikka ei kahdeksan joukossa
  // Yli 8 omaa paikkaa 6 km välein: enintään 8 listalla, kaikki omassa osiossaan.
  const many = Array.from({length: 10}, (_, i) => ({id: 'm' + i, name: 'M' + i, lat: 66.2 + i * 0.055, lon: 25.73}));
  const m = A.guideAnalyze(ROV, many, list, opts(), NOW, src(() => 0));
  assert.equal(m.places.length, 8);
  assert.equal(m.ownIn.length, 10);
  // Omat alle 5 km toisistaan: vain toinen listalle.
  const two = A.guideAnalyze(ROV, [{id: 'x', name: 'X', lat: 66.7, lon: 25.73}, {id: 'y', name: 'Y', lat: 66.71, lon: 25.73}], [], opts(), NOW, src(() => 0));
  assert.equal(two.places.length, 1);
  assert.equal(two.ownIn.length, 2);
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
    assert.ok(c.peak && c.peak.pct === Math.max(...c.hours.slice(c.first, -1).map(h => h.chance)));
    assert.ok(c.peak.t >= r.win.hours[c.first] && c.peak.t <= r.win.hours[r.win.hours.length - 1]);
  }
  // Ajoneuvovalintaa ei ole: yksityistien paikka on aina mukana.
  const priv = A.guideAnalyze(ROV, [], [pre(66.7, 25.73, {winter: false})], opts(), NOW, src());
  assert.equal(priv.places.length, 1);
});

test('kaikki Heikkoja -> allWeak; ei dataa -> esilaskettu pois, oma jää; latautuva askel -> loading', () => {
  const list = [pre(66.7, 25.73), pre(66.8, 25.73)];
  assert.equal(A.guideAnalyze(ROV, [], list, opts(), NOW, src(() => 95)).allWeak, true);
  const none = A.guideAnalyze(ROV, [{id: 'a', name: 'Oma', lat: 66.7, lon: 25.9}], list, opts(), NOW, src(() => null));
  assert.deepEqual(none.places, []);                       // ei dataa: ei listalle, mutta oma näkyy omassa osiossaan
  assert.deepEqual(none.ownIn.map(c => [c.kind, c.best]), [['own', null]]);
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

test('suorituskyky: 60 000 paikkaa (koko Lapin arvio), 6 h ja 4 mallia alle 4 s Nodessa', () => {
  // Paikat 500 m:n ruudukossa lähtöpaikan ympärillä; pilvikenttä vaihtelee paikan ja ajan mukaan, 4 mallia.
  const list = [];
  for(let i = 0; i < 245; i++) for(let j = 0; j < 245; j++) list.push(pre(65.4 + i * 0.009, 22.2 + j * 0.03));
  assert.ok(list.length >= 60000);
  const s = {cloudsAt: (lat, lon, at) => { const v = 50 + 50 * Math.sin(lat * 9 + lon * 3 + at.getTime() / 3.6e6); return {vals: [v, v + 5, v - 5, v + 10], loading: false}; }, kpBlockAt: at => ({kp: 4, t: at})};
  const t = Date.now(), r = A.guideAnalyze(ROV, [], list, opts({driveMin: 360}), NOW, s), ms = Date.now() - t;
  assert.equal(r.kind, 'ok');
  assert.equal(r.places.length, 8);
  assert.ok(r.counts.scored < list.length / 2, 'pisteytettiin ' + r.counts.scored);
  assert.ok(ms < 4000, 'kesti ' + ms + ' ms');
  assert.ok(r.counts.scored <= A.GUIDE.scoreMax + 1 && r.counts.thinned > 0);       // laskenta-ajan katto: harvennus ruuduittain
  // hourCloudPct = editedHourCloud(...).pct (yksi näytteistys)
  const g = {lat0: 60, lat1: 70, lon0: 20, lon1: 30, nlat: 3, nlon: 3, dlat: 5, dlon: 5, times: [new Date(NOW.getTime() - 3600e3), new Date(NOW.getTime() + 3600e3)]};
  const st = v => ({data: {vals: Float32Array.from([v, v, v, v, v + 0.2, v, v, v, v])}}), getStep = i => st(i ? 0.6 : 0.2), has = () => true;
  for(const [la, lo] of [[65, 25], [66.3, 24.1], [61, 29]])
    assert.equal(A.hourCloudPct(g, getStep, has, la, lo, NOW), A.editedHourCloud(g, getStep, has, la, lo, NOW).pct);
  assert.equal(A.hourCloudPct(g, getStep, has, 75, 25, NOW), null);
  assert.equal(A.hourCloudPct(g, getStep, () => false, 65, 25, NOW), undefined);
  console.log('    60 025 paikkaa: ' + ms + ' ms, pisteytetty ' + r.counts.scored + ', näytteitä ' + r.counts.samples);
});
