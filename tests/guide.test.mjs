// Aurora Atlas Guide (ARCHITECTURE.md §9, päätökset 108–130 ja 153): analyysin puhtaat funktiot.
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

test('rajaus ajoajan sisään, ajoaika ja enintään 8 paikkaa >= 5 km välein suositellulla alueella (päätös 153)', () => {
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
  for(const c of r.places){ assert.ok(c.driveMin <= 60); assert.equal(c.driveEst, true); assert.equal(c.block, r.plan.region); }
  assert.equal(r.plan.dir, 'n');
  assert.deepEqual(r.places.map(c => c.num), r.places.map((c, i) => i + 1));
  assert.ok(r.plan.window.from >= NOW && r.plan.window.to <= r.win.to && r.plan.window.to > r.plan.window.from);
  assert.equal(r.allWeak, false);
  // Saapuminen aikaisintaan nyt + ajoaika; ajoaika ei muuta prosenttia.
  for(const c of r.places) assert.ok(c.best.at.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
});

test('aluetaso (päätös 142): 8 suuntaa × 1 h renkaat; suunta valitaan selkeältä alueelta (päätös 153)', () => {
  // Selkeää vain koillisessa ja idässä; paikkoja joka suunnassa 20, 45, 80 ja 100 km:n päässä.
  const cloud = (lat, lon) => lon > 26.2 ? 5 : 85;
  const list = [];
  for(let b = 0; b < 360; b += 15) for(const km of [20, 45, 80, 100]){ const p = A.guideDest(ROV.lat, ROV.lon, b, km); list.push(pre(p.lat, p.lon, {tag: b + '/' + km})); }
  const r = A.guideAnalyze(ROV, [], list, opts({driveMin: 120}), NOW, src(cloud));
  assert.equal(r.blocks.length, 16);                       // 2 rengasta × 8 suuntaa
  const ringKm = 70 / 1.3;
  assert.ok(Math.abs(r.blocks[8].k0 - ringKm) < 1e-9 && Math.abs(r.blocks[8].k1 - 2 * ringKm) < 1e-9);
  assert.ok([1, 2, 3].includes(r.plan.region.dir), JSON.stringify([r.plan.dir, r.plan.ring]));
  assert.equal(r.plan.k, 1);
  assert.ok([0, 1].includes(r.plan.ring));
  for(const b of r.blocks) if(b.dir === 6) assert.ok(b.cloud > 80 && b.clear < 20);
  for(const c of r.places) assert.ok(c.lon > 26.2 && c.block.used);
  assert.ok(r.plan.keepDirs.includes(r.plan.region.dir));
  // Oma paikka pilvisessä lännessä pisteytetään omassa osiossaan.
  const w = A.guideDest(ROV.lat, ROV.lon, 270, 45);
  const r2 = A.guideAnalyze(ROV, [{id: 'w', name: 'Länsi', lat: w.lat, lon: w.lon}], list, opts({driveMin: 120}), NOW, src(cloud));
  assert.deepEqual(r2.ownIn.map(c => c.name), ['Länsi']);
  assert.ok(r2.ownIn[0].best && r2.ownIn[0].best.pct != null && r2.ownIn[0].num == null);
  // 30 min: yksi rengas, katkaistu ajoaikaan.
  const r3 = A.guideAnalyze(ROV, [], list, opts({driveMin: 30}), NOW, src(cloud));
  assert.equal(r3.blocks.length, 8);
  assert.ok(Math.abs(r3.blocks[0].k1 - ringKm / 2) < 1e-9);
});

test('pilvisyys = mallien mediaani ja yksimielisyys x/N (päätös 142)', () => {
  const many = vals => ({cloudsAt: () => ({vals, loading: false}), kpBlockAt: at => ({kp: 4, t: at})});
  const win = A.guideWindow('dark', NOW, ROV.lat, ROV.lon);
  const h = A.guideHours(66.7, 25.7, win, NOW, many([10, 20, 90, 40]));
  assert.equal(h[1].cloud, 30);                            // mediaani (20 + 40) / 2
  assert.deepEqual(h[1].agree, {k: 3, n: 4, mv: [10, 20, 90, 40]});   // 3/4 mallia näyttää alle 50 %; mv = pilvisyys malleittain (14.12.)
  assert.deepEqual(A.guideHours(66.7, 25.7, win, NOW, many([10, 80, 90]))[1].agree, {k: 1, n: 3, mv: [10, 80, 90]});   // puuttuva malli pienentää nimittäjää
  assert.equal(A.guideHours(66.7, 25.7, win, NOW, many([10, 80, 90]))[1].cloud, 80);
  assert.equal(A.guideHours(66.7, 25.7, win, NOW, many([]))[1].chance, null);
  const r = A.guideAnalyze(ROV, [], [pre(66.7, 25.73)], opts(), NOW, many([10, 20, 90, 40]));
  assert.deepEqual(r.places[0].best.agree, {k: 3, n: 4, mv: [10, 20, 90, 40]});
  assert.equal(r.models, 4);
  // Latautuva malli: loading; partial -> lasketaan saatavilla olevilla.
  const part = {cloudsAt: () => ({vals: [10, 20], loading: true}), kpBlockAt: at => ({kp: 4, t: at})};
  assert.equal(A.guideAnalyze(ROV, [], [pre(66.7, 25.73)], opts(), NOW, part).kind, 'loading');
  assert.deepEqual(A.guideAnalyze(ROV, [], [pre(66.7, 25.73)], opts({partial: true}), NOW, part).places[0].best.agree, {k: 2, n: 2, mv: [10, 20]});
});

test('täysi yksimielisyys merkitään eikä suodata (päätös 148)', () => {
  // Pohjoisessa mediaani 20 % mutta yksi malli pilvessä (3/4); etelämpänä mediaani 30 % ja kaikki mallit selkeitä (4/4).
  const s = {cloudsAt: (lat) => ({vals: lat > 66.75 ? [10, 15, 25, 90] : [28, 30, 30, 32], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const r = A.guideAnalyze(ROV, [], [pre(66.9, 25.73, {tag: '3/4'}), pre(66.6, 25.73, {tag: '4/4'})], opts(), NOW, s);
  assert.deepEqual(r.places.map(c => [c.tag, c.unanimous]).sort(), [['3/4', false], ['4/4', true]]);   // molemmat mukana
  assert.equal(A.guideUnanimous({k: 3, n: 3}), true);
  assert.equal(A.guideUnanimous({k: 2, n: 3}), false);
  assert.equal(A.guideUnanimous({k: 1, n: 1}), false);     // yksi malli ei ole yksimielisyyttä
  assert.equal(A.guideUnanimous(null), false);
});

test('varapaikat: vain >= 15 km toisistaan, malleittain, katto 3; pilvisyys = paikan oma ruutu (päätös 153)', () => {
  const P = A.GUIDE.plan;
  assert.equal(P.sepKm, 15); assert.equal(P.cap, 3);
  const win = A.guideWindow('dark', NOW, ROV.lat, ROV.lon), times = A.guideTimes(win, NOW);
  // Neljä mallia; malli 4 näkee kaiken pilvessä.
  const s = {cloudsAt: () => ({vals: [10, 20, 30, 90], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const sky = A.guideSky(s, times);
  const at = (lat, lon) => ({lat, lon, pts: 50, firstH: 0, ij: sky.ij(lat, lon)});
  const near = [at(66.7, 25.7), at(66.71, 25.7), at(66.72, 25.7)];                     // 1,1 km välein: yksi erillinen
  let e = A.guideRegionHour(near, 0, sky);
  assert.deepEqual([e.k, e.n, e.cnt, e.per], [3, 4, 1, [1, 1, 1, 0]]);
  const apart = [at(66.7, 25.7), at(66.9, 25.7), at(67.1, 25.7), at(67.3, 25.7), at(67.5, 25.7)];   // 22 km välein
  e = A.guideRegionHour(apart, 0, sky);
  assert.deepEqual(e.per, [3, 3, 3, 0]);                    // katto 3
  assert.equal(e.cnt, 3);
  // Paikka, johon ei ehdi tunnille 0, ei laske.
  e = A.guideRegionHour([{...apart[0], firstH: 1}], 0, sky);
  assert.equal(e, null);
  // Paikan pilvisyys on oma ruutu (sektoria ei enää ole).
  assert.equal(A.guideSkyPoints, undefined);
  const ps = A.guidePlaceSky(sky, sky.ij(66.7, 25.7), 0);
  assert.deepEqual({cloud: ps.cloud, agree: {k: ps.agree.k, n: ps.agree.n}}, {cloud: 25, agree: {k: 3, n: 4}});
  assert.equal(ps.agree.mv.length, 4);
});

test('tilanteet (päätös 153): laaja käytävä, kauas ajettava, pieni aukko + varasuunnitelma, huono sää', () => {
  const M = fn => ({cloudsAt: (lat, lon, at) => ({vals: fn(lat, lon, at), loading: false}), kpBlockAt: at => ({kp: 4, t: at})});
  const ring = (driveMax, step = 6) => { const L = []; for(let b = 0; b < 360; b += 10) for(let km = 8; A.guideDriveEstMin(km) <= driveMax; km += step){ const p = A.guideDest(ROV.lat, ROV.lon, b, km); L.push(pre(p.lat, p.lon, {pts: 50 + ((b + km) % 40), b, km})); } return L; };
  const br = (lat, lon) => A.guideBearing(ROV.lat, ROV.lon, lat, lon), kmOf = (lat, lon) => A.distKm(ROV.lat, ROV.lon, lat, lon);
  // 1) Laaja käytävä luoteeseen: selkeää 290–340°, muualla pilvessä.
  const wide = A.guideAnalyze(ROV, [], ring(60), opts({driveMin: 60}), NOW, M((lat, lon) => { const b = br(lat, lon); return b > 290 && b < 340 ? [10, 15, 20, 25] : [85, 90, 95, 80]; }));
  assert.equal(wide.plan.dir, 'nw');
  assert.equal(wide.plan.k, 4);
  assert.ok(wide.plan.cnt >= 2 && !wide.plan.backup && !wide.plan.none);
  assert.ok(wide.places.length >= 2);
  const top = Math.max(...wide.places.map(c => c.pts));
  assert.equal(wide.places[0].pts, top);                   // kokeilujärjestys: paras laatu ensin ...
  const b1 = wide.places[0], d = c => A.distKm(b1.lat, b1.lon, c.lat, c.lon);
  assert.equal(wide.places[1], wide.places.slice(1).reduce((m, c) => d(c) < d(m) ? c : m));   // ... sitten lähin
  assert.ok(wide.plan.maxStepMin > 0 && wide.plan.dots.length > 50 && wide.plan.dots.some(x => x.clear) && wide.plan.dots.some(x => !x.clear));
  // 2) Kauas ajettava: selkeää vain yli 70 km:n päässä pohjoisessa.
  const farR = A.guideAnalyze(ROV, [], ring(120, 8), opts({driveMin: 120}), NOW, M((lat, lon) => { const b = br(lat, lon); return (b > 340 || b < 20) && kmOf(lat, lon) > 70 ? [10, 15, 20, 70] : [90, 90, 95, 85]; }));
  assert.equal(farR.plan.dir, 'n');
  assert.equal(farR.plan.ring, 1);
  assert.ok(farR.plan.far && farR.plan.transitMin >= 60, JSON.stringify([farR.plan.transitMin]));
  assert.ok(farR.plan.window.from.getTime() >= NOW.getTime() + farR.plan.transitMin * 60e3 - 1);
  // 3) Pieni aukko idässä (kaikki mallit), luoteessa laaja mutta epävarma (2/4 mallia) -> aukko voittaa, varasuunnitelma luoteesta.
  const gap = A.guideDest(ROV.lat, ROV.lon, 90, 35);
  const small = A.guideAnalyze(ROV, [], ring(60), opts({driveMin: 60}), NOW, M((lat, lon) => {
    if(A.distKm(lat, lon, gap.lat, gap.lon) < 6) return [5, 10, 10, 15];
    const b = br(lat, lon); return b > 290 && b < 340 ? [20, 30, 80, 90] : [90, 85, 95, 90]; }));
  assert.equal(small.plan.dir, 'e');
  assert.equal(small.plan.k, 4);
  assert.equal(small.plan.cnt, 1);
  assert.ok(small.plan.backup && small.plan.backup.dir === 'nw' && small.plan.backup.k === 2, JSON.stringify(small.plan.backup && [small.plan.backup.dir, small.plan.backup.k]));
  assert.deepEqual(small.plan.either, {k: 4, n: 4});
  const alt = small.places[small.places.length - 1];
  assert.ok(alt.alt && alt === small.plan.backup.place && alt.num === small.places.length);
  assert.deepEqual(small.plan.keepDirs.sort(), [2, 7]);
  // Vertailu: paras yksittäinen paikka on suositellulla alueella.
  assert.ok(small.plan.single && small.plan.single.here);
  // 4) Huono sää kaikkialla: paras löytynyt, ei hyviä tuloksia.
  const bad = A.guideAnalyze(ROV, [], ring(60), opts({driveMin: 60}), NOW, M(() => [90, 95, 85, 99]));
  assert.ok(bad.plan.none && bad.allWeak);
  // Päätös 163: ei aukkoa millekään suunnalle -> ei paikkoja, helmiä, omia listoja eikä varattuja suuntia (tutka himmentää kaikki).
  assert.equal(bad.places.length, 0); assert.equal(bad.plan.beads.length, 0); assert.equal(bad.ownIn.length, 0);
  assert.deepEqual(bad.plan.keepDirs, []); assert.equal(bad.plan.single, null);
});

test('vertailu parhaaseen yksittäiseen paikkaan, kun suositus on muualla (päätös 153)', () => {
  // Luoteessa monta erillistä selkeää paikkaa 3/4 mallilla; pohjoisessa yksi paikka 4/4 mutta ei varapaikkoja.
  const one = A.guideDest(ROV.lat, ROV.lon, 0, 30);
  const L = [pre(one.lat, one.lon, {tag: 'yksi'})];
  for(const km of [10, 28, 46]) for(const b of [305, 325]){ const p = A.guideDest(ROV.lat, ROV.lon, b, km); L.push(pre(p.lat, p.lon)); }
  const s = {cloudsAt: (lat, lon) => ({vals: A.distKm(lat, lon, one.lat, one.lon) < 3 ? [5, 5, 5, 5] : A.guideBearing(ROV.lat, ROV.lon, lat, lon) > 290 ? [10, 15, 20, 90] : [90, 90, 90, 90], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  // 14.12.2026: varasuunnitelman paikka vähintään backupMinKm (50 km) nauhan paikoista -> luoteen paikat (alle 50 km) eivät kelpaa.
  assert.equal(A.GUIDE.plan.backupMinKm, 50);
  assert.equal(A.guideAnalyze(ROV, [], L, opts(), NOW, s).plan.backup, null);
  const keep = A.GUIDE.plan.backupMinKm;
  A.GUIDE.plan.backupMinKm = 15;
  const r = A.guideAnalyze(ROV, [], L, opts(), NOW, s);
  A.GUIDE.plan.backupMinKm = keep;
  // 4/4 yhdellä paikalla voittaa (mallien määrä ensin), mutta alle 2 varapaikkaa -> varasuunnitelma luoteesta (raja 15 km).
  assert.equal(r.plan.dir, 'n');
  assert.equal(r.plan.backup.dir, 'nw');
  assert.ok(r.plan.beads.every(q => A.distKm(q.lat, q.lon, r.plan.backup.place.lat, r.plan.backup.place.lon) >= 15));
  assert.equal(r.plan.single.place.tag, 'yksi');
  assert.equal(r.plan.single.here, true);
  // Kun pohjoisen paikka on 3/4 ja pilvisempi, luode voittaa ja yksittäinen paikka on vertailu muualla.
  const s2 = {cloudsAt: (lat, lon) => ({vals: A.distKm(lat, lon, one.lat, one.lon) < 3 ? [1, 1, 1, 99] : A.guideBearing(ROV.lat, ROV.lon, lat, lon) > 290 ? [10, 15, 20, 90] : [90, 90, 90, 90], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const r2 = A.guideAnalyze(ROV, [], L, opts(), NOW, s2);
  assert.equal(r2.plan.dir, 'nw');
  assert.ok(r2.plan.cnt >= 2 && !r2.plan.backup);
  assert.equal(r2.plan.single.here, false);
  assert.equal(r2.plan.single.dir, 'n');
  assert.ok(r2.plan.others.some(o => o.dir === 'n'));
});

test('järjestys pilvettömyyden mukaan, prosentti kuten ennen; yön otsikko (päätös 142)', () => {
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

test('paras aika vain saapumisesta eteenpäin (päätös 142, B5)', () => {
  // Selkeää vain ikkunan ensimmäisen tunnin; sen jälkeen lähes puolipilvistä (49 % = aukko vielä, päätös 163). Paikka on 1,5 h ajon päässä.
  const first = A.guideWindow('dark', NOW, ROV.lat, ROV.lon).hours[0].getTime();
  const s = {cloudsAt: (lat, lon, at) => ({vals: [at.getTime() < first + 3600e3 ? 0 : 49], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const p = A.guideDest(ROV.lat, ROV.lon, 0, 75);          // 75 km -> n. 84 min
  const r = A.guideAnalyze(ROV, [], [pre(p.lat, p.lon)], opts({driveMin: 120}), NOW, s);
  const c = r.places[0];
  assert.ok(c.first >= 1);
  assert.ok(c.peak.t.getTime() >= r.win.hours[c.first].getTime());           // paras tunti ei ole tunti, johon ei ehdi
  const clear = A.guideAnalyze(ROV, [], [pre(p.lat, p.lon)], opts({driveMin: 120}), NOW, {...s, cloudsAt: () => ({vals: [0], loading: false})}).places[0];
  assert.ok(c.peak.pct < clear.peak.pct);                                    // ensimmäisen tunnin selkeä arvo ei näy
  assert.equal(c.hours[0].chance, null);
  assert.ok(c.best.at.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
  assert.ok(r.plan.window.from.getTime() >= NOW.getTime() + c.driveMin * 60e3 - 1);
  // Ajoajan ulkopuolinen oma paikka: ei parasta tuntia ajalta, johon ei ehdi (ikkuna "ilta", paikka 5 h päässä).
  const far = A.guideDest(ROV.lat, ROV.lon, 0, 270);
  const now = new Date(2026, 11, 10, 21, 30);
  const r2 = A.guideAnalyze(ROV, [{id: 'f', name: 'Kaukana', lat: far.lat, lon: far.lon}], [], opts({window: 'evening', driveMin: 60}), now, src(() => 0));
  assert.deepEqual(r2.ownFar.map(c => [c.name, c.best, c.peak]), [['Kaukana', null, null]]);
});

test('talvitiesuodatus (päätös 144): oletuksena piilossa, kytkin näyttää, omat aina, vanha tiedosto ilman kenttää ei suodatu', () => {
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

test('omat paikat (päätös 143, 153): suositellulla alueella kärkeen, aina omassa osiossaan', () => {
  const own = [{id: 'a', name: 'Oma', lat: 66.70, lon: 25.73}, {id: 'b', name: 'Kaukana', lat: 68.9, lon: 25.73}, {id: 'c', name: 'Pilvessä', lat: 66.3, lon: 25.73}];
  const list = [pre(66.7018, 25.73, {pts: 99}), pre(66.72, 25.73), pre(66.80, 25.73)];   // 200 m, 2,2 km ja 11 km omasta
  const r = A.guideAnalyze(ROV, own, list, opts(), NOW, src());
  // Oma paikka suositellulla alueella kärkeen; 200 m piilossa, 2,2 km liian lähellä omaa (< 5 km), 11 km mukana.
  assert.equal(r.places[0].name, 'Oma');
  assert.equal(r.places.filter(c => c.kind === 'pre').length, 1);
  assert.deepEqual(r.ownIn.map(c => c.name), ['Oma', 'Pilvessä']);
  assert.deepEqual(r.ownIn.map(c => c.num), [1, null]);
  assert.deepEqual(r.ownFar.map(c => c.name), ['Kaukana']);
  // Vain omat / vain esilasketut.
  assert.ok(A.guideAnalyze(ROV, own, list, opts({places: 'own'}), NOW, src()).places.every(c => c.kind === 'own'));
  const onlyPre = A.guideAnalyze(ROV, own, list, opts({places: 'pre'}), NOW, src());
  assert.ok(onlyPre.places.every(c => c.kind === 'pre') && onlyPre.ownFar.length === 0 && onlyPre.ownIn.length === 0);
  // Oma paikka on yli 10 %-yks. aluetta pilvisempi -> pois nauhalta, mutta pisteytettynä omassa osiossaan.
  const flat = (ownPct, prePct) => ({cloudsAt: (lat) => ({vals: [lat > 66.71 ? prePct : ownPct], loading: false}), kpBlockAt: at => ({kp: 4, t: at})});
  const t2 = A.guideAnalyze(ROV, [own[0]], [pre(66.72, 25.73)], opts(), NOW, flat(40, 0));
  assert.deepEqual(t2.places.map(c => c.kind), ['pre']);
  assert.deepEqual(t2.ownIn.map(c => [c.name, c.num]), [['Oma', null]]);
  assert.ok(t2.ownIn[0].best && t2.ownIn[0].best.pct != null);
  // Yli 8 omaa paikkaa: enintään 8 nauhalla, kaikki omassa osiossaan.
  const many = Array.from({length: 12}, (_, i) => ({id: 'm' + i, name: 'M' + i, lat: 66.6 + i * 0.03, lon: 25.73}));
  const m = A.guideAnalyze(ROV, many, list, opts(), NOW, src(() => 0));
  assert.ok(m.places.length <= 8);
  assert.equal(m.ownIn.length, 12);
  // Omat alle 5 km toisistaan: vain toinen nauhalle.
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

test('kokeilujärjestys ja lähin varapaikka (päätös 153)', () => {
  const list = [pre(66.65, 25.73, {pts: 60}), pre(66.80, 25.73, {pts: 90}), pre(66.72, 25.73, {pts: 55}), pre(66.88, 25.73, {pts: 70})];
  const r = A.guideAnalyze(ROV, [], list, opts({driveMin: 120}), NOW, src(() => 10));
  assert.deepEqual(r.places.map(c => c.pts), [90, 70, 55, 60]);   // paras ensin, sitten aina lähin jäljellä oleva
  assert.equal(r.places[0].nearest.num, 4 - 2);                  // 66.80:n lähin on 66.88 (8,9 km) -> numero 2
  assert.ok(r.places.every(c => c.nearest && c.nearest.min > 0));
});

test('suorituskyky: 60 000 paikkaa (koko Lapin arvio), 6 h ja 4 mallia alle 4 s Nodessa', () => {
  // Paikat 500 m:n ruudukossa lähtöpaikan ympärillä; pilvikenttä vaihtelee paikan ja ajan mukaan, 4 mallia.
  const list = [];
  for(let i = 0; i < 245; i++) for(let j = 0; j < 245; j++) list.push(pre(65.4 + i * 0.009, 22.2 + j * 0.03));
  assert.ok(list.length >= 60000);
  const s = {cloudsAt: (lat, lon, at) => { const v = 50 + 50 * Math.sin(lat * 9 + lon * 3 + at.getTime() / 3.6e6); return {vals: [v, v + 5, v - 5, v + 10], loading: false}; }, kpBlockAt: at => ({kp: 4, t: at})};
  const t = Date.now(), r = A.guideAnalyze(ROV, [], list, opts({driveMin: 360}), NOW, s), ms = Date.now() - t;
  assert.equal(r.kind, 'ok');
  assert.equal(r.places.length, A.GUIDE.maxPlaces);   // 14.12.2026: enintään 4 ehdotusta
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

test('helmet (korjaus 8.12.2026): vain malleissa selkeät paikat, kaikki samalle aukon tunnille', () => {
  // A: paras laatu, mutta yksikään malli ei näytä selkeää (52/55/58 %); B: heikompi laatu, yksi malli selkeä (40 %). Mediaanit 55 ja 60 -> molemmat cloudMarginin sisällä.
  const a = pre(66.75, 25.73, {pts: 99}), b = pre(66.75, 25.95, {pts: 50});
  const s = {cloudsAt: (lat, lon) => ({vals: lat > 66.6 ? (lon < 25.8 ? [52, 55, 58] : [40, 60, 65]) : [95, 95, 95], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const r = A.guideAnalyze(ROV, [], [a, b], opts({places: 'pre', cloudMax: 50}), NOW, s);
  const beads = r.places.filter(c => !c.alt);
  assert.ok(r.plan && !r.plan.none);
  assert.deepEqual(beads.map(c => c.pts), [50]);
  // Päätös 164: käyttäjän raja 60 % -> A:n mallit 52 % ja 55 % ovat enintään rajan, A (paras laatu) mukaan.
  const r60 = A.guideAnalyze(ROV, [], [a, b], opts({places: 'pre', cloudMax: 60}), NOW, s);
  assert.equal(r60.cloudMax, 60);
  assert.ok(r60.places.some(c => c.pts === 99));
  assert.ok(beads.every(c => c.best.fixed && c.best.i === r.plan.hi && c.best.agree.k >= 1));
});

// Reitti osuuksittain (14.12.2026): yksi epäonnistunut osuus ei kaada koko reittiä.
test('guideRouteStitch: osuudet kootaan, puuttuva osuus suorana', () => {
  const pts = [[25, 66], [25.5, 66.5], [26, 67]];
  const leg0 = {c: [[25.001, 66], [25.2, 66.2], [25.49, 66.5]], w: [0, 2], km: 60, min: 50};
  const s = A.guideRouteStitch(pts, [leg0, null]);
  assert.equal(s.c[0][0], 25.001);                 // alkaa reitityspalvelun tiepisteestä
  assert.deepEqual(s.w, [0, 2, 3]);
  assert.deepEqual(s.c[s.w[2]], [26, 67]);         // suora osuus päättyy pisteeseen itseensä
  assert.equal(s.straight, 1);
  assert.equal(s.min, null);
  assert.equal(s.legs[0].min, 50);
  assert.ok(s.legs[1].straight && s.legs[1].km > 50);
  const s2 = A.guideRouteStitch(pts, [null, {c: [[25.51, 66.5], [26, 66.99]], w: [0, 1], km: 58, min: 45}]);
  assert.deepEqual(s2.c[0], [25, 66]);             // ensimmäinen osuus suorana lähtöpisteestä
  assert.deepEqual(s2.w, [0, 1, 3]);
  assert.equal(A.guideRouteStitch(pts, [null, null]), null);
  assert.equal(A.guideRouteStitch(pts, [leg0]), null);
});

test('aikaikkuna liukusäätimeltä: [alku, loppu] tunteina 17..29 (14.12.2026)', () => {
  const now = new Date(2026, 11, 10, 16, 0);
  const w = A.guideWindow([20, 23], now, ROV.lat, ROV.lon);
  assert.equal(w.from.getTime(), new Date(2026, 11, 10, 20).getTime());
  assert.equal(w.to.getTime(), new Date(2026, 11, 10, 23).getTime());
  assert.equal(w.hours.length, 3);
  const all = A.guideWindow(A.GUIDE.windowRange.def, now, ROV.lat, ROV.lon);
  assert.equal(all.to.getTime(), new Date(2026, 11, 11, 5).getTime());   // 29 = seuraavan päivän 05
  assert.equal(all.hours.length, 12);
  // Klo 02: koko väli käynnissä -> nykyhetkestä klo 05:een; 22–24 on mennyt -> seuraava ilta.
  const at2 = new Date(2026, 11, 11, 2, 30);
  const a2 = A.guideWindow([17, 29], at2, ROV.lat, ROV.lon);
  assert.equal(a2.from.getTime(), at2.getTime());
  assert.equal(a2.hours.length, 3);   // 02, 03, 04
  assert.equal(A.guideWindow([22, 24], at2, ROV.lat, ROV.lon).from.getTime(), new Date(2026, 11, 11, 22).getTime());
  for(const bad of [[16, 20], [20, 30], [21, 21], [23, 20], [20.5, 22], 'x']) assert.equal(A.guideWindowRange(bad), null, String(bad));
  const r = A.guideAnalyze(ROV, [], [], opts({window: [20, 23]}), now, src(() => 0));
  assert.equal(r.win.hours.length, 3);
});

test('aikaikkuna yli keskiyön: 00–05 kuuluu seuraavaan päivään, data luetaan oikeista aikaleimoista (14.12.2026)', () => {
  const D = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
  const at16 = new Date(2026, 11, 10, 16, 0);
  // [alku, loppu, odotettu from, odotettu to, tuntien määrä] klo 16.00
  const cases = [
    [[17, 24], D(10, 17), D(11, 0), 7],     // 17–24
    [[22, 26], D(10, 22), D(11, 2), 4],     // 22–02
    [[24, 29], D(11, 0), D(11, 5), 5],      // 0–5
    [[17, 29], D(10, 17), D(11, 5), 12],    // 17–05
  ];
  for(const [w, from, to, n] of cases){
    const win = A.guideWindow(w, at16, ROV.lat, ROV.lon);
    assert.equal(win.from.getTime(), from, 'from ' + w);
    assert.equal(win.to.getTime(), to, 'to ' + w);
    assert.equal(win.hours.length, n, 'tunnit ' + w);
    for(const h of win.hours) assert.equal(h.getDate(), h.getHours() < 12 ? 11 : 10, 'päivä ' + w + ' ' + h);
    // Analyysi kysyy pilvet ja Kp:n juuri näiltä aikaleimoilta (ei saman päivän 00–05:ltä).
    const asked = new Set();
    const s = {cloudAt: (lat, lon, t) => { asked.add(t.getTime()); return {pct: 0, factor: 1}; },
      kpBlockAt: t => { asked.add(t.getTime()); return {kp: 4, t}; }};
    const r = A.guideAnalyze(ROV, [], [], opts({window: w}), at16, s);
    assert.deepEqual(r.win.hours.map(t => t.getTime()), win.hours.map(t => t.getTime()));
    for(const h of win.hours) assert.ok(asked.has(h.getTime()), 'kysytty ' + w + ' ' + h);
    for(const t of asked) assert.ok(t >= from && t <= to, 'ei ikkunan ulkopuolelta ' + w + ' ' + new Date(t));
  }
  // Keskiyön jälkeen: klo 01 väli 22–02 on käynnissä -> nykyhetkestä klo 02:een; klo 03 se on ohi -> tämän illan 22–02.
  const at1 = new Date(2026, 11, 11, 1, 0), at3 = new Date(2026, 11, 11, 3, 0);
  const w1 = A.guideWindow([22, 26], at1, ROV.lat, ROV.lon);
  assert.equal(w1.from.getTime(), at1.getTime()); assert.equal(w1.to.getTime(), D(11, 2)); assert.equal(w1.hours.length, 1);
  const w3 = A.guideWindow([22, 26], at3, ROV.lat, ROV.lon);
  assert.equal(w3.from.getTime(), D(11, 22)); assert.equal(w3.to.getTime(), D(12, 2));
  // klo 01: 0–5 käynnissä (sama yö), 17–24 ohi -> tämän päivän ilta
  assert.equal(A.guideWindow([24, 29], at1, ROV.lat, ROV.lon).to.getTime(), D(11, 5));
  assert.equal(A.guideWindow([17, 24], at1, ROV.lat, ROV.lon).from.getTime(), D(11, 17));
  // kuun valaistus ja pimeys luetaan ikkunan aikaleimoilla: 0–5 = seuraavan päivän kuu
  const r05 = A.guideAnalyze(ROV, [], [], opts({window: [24, 29]}), at16, src(() => 0));
  const mid = r05.win.hours[Math.floor(r05.win.hours.length / 2)];
  assert.equal(r05.head.moon, Math.round(A.moonPos(mid, ROV.lat, ROV.lon).illum * 100));
  assert.equal(mid.getDate(), 11);
  // kesäaikasiirtymä (29.3.2026 klo 03 -> 04): 22–05 on silti oikeat kellonajat, yksi tunti vähemmän
  const tz = process.env.TZ;
  try{
    process.env.TZ = 'Europe/Helsinki';
    const dst = A.guideWindow([22, 29], new Date(2026, 2, 28, 16), ROV.lat, ROV.lon);
    assert.equal(dst.from.getHours(), 22); assert.equal(dst.to.getHours(), 5); assert.equal(dst.to.getDate(), 29);
    assert.equal(dst.hours.length, 6);
    // sama ikkuna Helsingin ajassa tavallisena yönä: 00–05 seuraavalle päivälle
    const h = A.guideWindow([22, 26], new Date(2026, 11, 10, 16), ROV.lat, ROV.lon);
    assert.deepEqual(h.hours.map(t => t.getDate() + '/' + t.getHours()), ['10/22', '10/23', '11/0', '11/1']);
  }finally{ if(tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
});
test('guideRouteRetry: tilapäiset virheet uusitaan kasvavalla odotuksella, 422 ja 400 ei (14.12.2026)', () => {
  const R = A.GUIDE_ROUTE_RETRY;
  for(const st of [0, 502, 503]){
    assert.equal(A.guideRouteRetry(st, 1), R.baseMs);
    assert.equal(A.guideRouteRetry(st, 2), R.baseMs * 2);
    assert.equal(A.guideRouteRetry(st, R.max + 1), -1);
  }
  for(const st of [400, 404, 422]) assert.equal(A.guideRouteRetry(st, 1), -1);
});

test('pilvisyysraja (päätös 164): 5 %:n askel, rajat ja oletus 60 %', () => {
  assert.equal(A.guideCloudMax(undefined), 60);
  assert.equal(A.guideCloudMax(null), 60);
  assert.equal(A.guideCloudMax(62), 60);
  assert.equal(A.guideCloudMax(63), 65);
  assert.equal(A.guideCloudMax(0), 0);
  assert.equal(A.guideCloudMax(-5), 0);
  assert.equal(A.guideCloudMax(100), 90);
  assert.equal(A.guideCloudMax('45'), 45);
});

test('pilvisyyden yläraja 0 % (päätös 164): ehto <=, täysin pilvetön täyttää rajan', () => {
  const s = {cloudsAt: (lat, lon) => ({vals: [0, 0, 10], loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  const L = []; for(let b = 0; b < 360; b += 30) for(const km of [10, 30]){ const p = A.guideDest(ROV.lat, ROV.lon, b, km); L.push(pre(p.lat, p.lon)); }
  const r = A.guideAnalyze(ROV, [], L, opts({driveMin: 60, cloudMax: 0}), NOW, s);
  assert.ok(r.plan && !r.plan.none && r.plan.k === 2 && r.cloudMax === 0);
});

test('guideReachKm: tutkaympyrä = ajoaika-arvion raja, kasvaa ajoajan mukana', () => {
  const R = AuroraCore.guideReachKm, reach = AuroraCore.guideIsoReach(360, null);
  assert.ok(Math.abs(R(360) - 323.1) < 0.2, String(R(360)));
  assert.ok(reach(66, 25, R(360) - 1) && !reach(66, 25, R(360) + 1));
  assert.equal(R(60), 90);   // haun yläraja: moottoritien suunnassa isokroni ei ylitä ympyrää
  assert.equal(R(30), 45);
  for(let m = 60; m <= 360; m += 30){
    assert.ok(R(m) > R(m - 30), String(m));
    assert.ok(R(m) >= m / 60 * AuroraCore.GUIDE.kmh / AuroraCore.GUIDE.detour - 1e-9, 'kattaa haun ' + m);
  }
});
