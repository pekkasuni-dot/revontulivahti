// Guide, Alueet-tila (päätös 165, ARCHITECTURE.md §9.13): ääriviivat, tarkkailujakso, mallien raja, ajoajan raja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const A = createRequire(import.meta.url)('../aurora-core.js');

const ROV = {lat: 66.50, lon: 25.73};
const NOW = new Date('2026-12-10T16:00:00Z');   // Rovaniemellä pimeää
// Viisi mallia; cloud(lat, lon, at, m) -> pilvisyys-%.
const src = cloud => ({
  cloudsAt: (lat, lon, at) => ({vals: [0, 1, 2, 3, 4].map(m => cloud(lat, lon, at, m)), loading: false}),
  kpBlockAt: at => ({kp: 4, t: at}),
});
const opts = (o = {}) => ({driveMin: 60, window: [17, 29], cloudMax: 60, watch: 60, ...o});
const NOW2 = new Date(2026, 11, 10, 17, 0);   // puhelimen aikaa klo 17

test('mallien raja: vähintään puolet, vähintään 2; Kehittäjä-näkymän luku', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(n => A.guideAreaNeed(n, 'half')), [1, 2, 2, 2, 3]);
  assert.equal(A.guideAreaNeed(5, 4), 4);
  assert.equal(A.guideAreaNeed(3, 4), 3);
});

test('tarkkailujaksot: 30 min välein, tuntiarvo = tunti ± 30 min, jakso ikkunan sisällä', () => {
  const win = A.guideWindow([20, 23], NOW2, ROV.lat, ROV.lon);
  const s60 = A.guideAreaStarts(win, 60);
  assert.equal(s60[0].s, new Date(2026, 11, 10, 20).getTime());
  assert.equal(s60[s60.length - 1].e, win.to.getTime());
  assert.equal(s60.length, 5);                         // 20.00, 20.30, 21.00, 21.30, 22.00
  assert.deepEqual([s60[0].j0, s60[0].j1], [0, 1]);    // 20–21 = näytteet 20 ja 21
  assert.deepEqual([s60[1].j0, s60[1].j1], [1, 1]);    // 20.30–21.30 = näyte 21
  const s120 = A.guideAreaStarts(win, 120);
  assert.equal(s120.length, 3);
  // Alueet-tila (KOKEILU 15.12.2026): tasatunnit; 1 h jakso kattaa kaksi tuntiarvoa (20.00–21.00 = näytteet 20 ja 21)
  const h60 = A.guideAreaStarts(win, 60, 60);
  assert.deepEqual(h60.map(x => new Date(x.s).getHours()), [20, 21, 22]);
  assert.deepEqual([h60[1].j0, h60[1].j1], [1, 2]);
  assert.equal(A.guideAreaStarts(A.guideWindow([20, 21], NOW2, ROV.lat, ROV.lon), 120).length, 0);
});

test('etäisyysmuunnos: etäisyys lähimpään kelpaamattomaan solmuun, hilan ulkopuoli kelpaamaton', () => {
  const nx = 9, v = new Float32Array(81).fill(1);
  v[4 * nx + 6] = 0;
  const d = A.guideEdt(v, nx, nx);
  assert.equal(d[4 * nx + 6], 0);
  assert.equal(d[4 * nx + 4], 2);                       // 2 solua kelpaamattomaan
  assert.equal(d[0], 1);                                // kulma: ulkopuoli 1 solun päässä
  assert.ok(Math.abs(d[2 * nx + 4] - Math.SQRT2 * 2) < 1e-6);
});

test('ääriviiva: ulkorengas vastapäivään ja reikä myötäpäivään, pinta-ala hilaruutuina', () => {
  const nx = 8, v = new Float32Array(64).fill(0);
  for(let j = 2; j < 5; j++) for(let i = 2; i < 6; i++) v[j * nx + i] = 3;
  v[3 * nx + 3] = 0;
  const rings = A.guideContours(v, nx, nx, 1.5), polys = A.guidePolys(rings);
  assert.equal(polys.length, 1);
  assert.equal(polys[0].length, 2);
  assert.ok(Math.abs(A.guideRingArea(polys[0][0]) - 11.5) < 1e-9);
  assert.ok(Math.abs(A.guideRingArea(polys[0][1]) + 0.5) < 1e-9);
  // reunassa oleva alue sulkeutuu (hilan ulkopuoli = -1)
  const w = new Float32Array(16).fill(2);
  assert.equal(A.guidePolys(A.guideContours(w, 4, 4, 1.5)).length, 1);
});

test('alue: pohjoinen selkeä 3/5 mallissa, etelä pilvessä -> alue pohjoisessa, ajoajan rajaama', () => {
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, src((lat, lon, at, m) => lat > 66.7 && m < 3 ? 10 : 95));
  assert.equal(r.kind, 'ok'); assert.equal(r.mode, 'areas');
  assert.ok(r.areas.length >= 1);
  const a = r.areas[0];
  assert.equal(a.n, 5);
  assert.equal(a.cloud, 10);                                 // mallien (alempi) mediaani: 10, 10, 10, 95, 95 -> 10
  assert.equal(a.agree, false);                              // kaksi mallia pilvessä -> eri mieltä
  assert.ok(a.target.lat > 66.7);
  assert.ok(a.km2 >= Math.PI * (A.GUIDE_AREA.minWidthKm / 2) ** 2);
  assert.ok(a.driveEst);                                     // ilman isokronia ajoaika arviona
  for(const ring of a.poly) for(const q of ring) assert.ok(A.distKm(ROV.lat, ROV.lon, q[1], q[0]) < 60 / 60 * A.GUIDE.kmh / A.GUIDE.detour + 8);
  assert.ok(a.best.to - a.best.from === 3600e3);
  assert.equal(a.mv.length, 5);                               // alueen keskiarvo malleittain
  assert.equal(a.mv.filter(v => v != null && v <= 60).length, 3);
});

test('mediaani: 2/5 mallia -> ei aluetta; 4 mallista 2 -> alue (alempi mediaani = ceil(n/2)); kaikki selkeää -> samaa mieltä', () => {
  assert.equal(A.guideMedianLow([95, 10, 95, 10, 95]), 95);
  assert.equal(A.guideMedianLow([95, 10, 30, 95]), 30);
  assert.equal(A.guideMedianLow([null, 40, 20]), 20);
  assert.equal(A.guideMedianLow([null]), null);
  const c = (lat, lon, at, m) => lat > 66.7 && m < 2 ? 10 : 95;
  assert.equal(A.guideAreasAnalyze(ROV, opts(), NOW2, src(c)).areas.length, 0);
  const four = {cloudsAt: (lat, lon, at) => ({vals: [0, 1, 2, 3].map(m => c(lat, lon, at, m)), loading: false}), kpBlockAt: at => ({kp: 4, t: at})};
  assert.ok(A.guideAreasAnalyze(ROV, opts(), NOW2, four).areas.length >= 1);
  const all = A.guideAreasAnalyze(ROV, opts(), NOW2, src((lat, lon, at, m) => lat > 66.7 ? 20 + m : 95)).areas[0];
  assert.equal(all.agree, true); assert.equal(all.cloud, 22);
});

test('tarkkailuaika: selkeää vain tuntiarvossa 21 (20.30–21.30) -> 1 h kelpaa, 2 h ei', () => {
  const c = (lat, lon, at) => lat > 66.7 && at.getHours() === 21 ? 10 : 95;
  const r1 = A.guideAreasAnalyze(ROV, opts(), NOW2, src(c));
  assert.ok(r1.areas.length >= 1);
  assert.equal(r1.areas[0].best.from.getTime(), new Date(2026, 11, 10, 20, 30).getTime());
  const c2 = (lat, lon, at) => lat > 66.7 && at.getHours() >= 21 && at.getHours() <= 22 ? 10 : 95;   // 20.30–22.30 -> 2 h kelpaa
  assert.ok(A.guideAreasAnalyze(ROV, opts({watch: 120}), NOW2, src(c2)).areas.length >= 1);
  assert.equal(A.guideAreasAnalyze(ROV, opts({watch: 120}), NOW2, src(c)).areas.length, 0);
});

test('kapea suikale (alle 10 km leveä) karsitaan, vaikka pinta-ala on suuri; leveä kelpaa', () => {
  const strip = w => (lat, lon) => Math.abs(lat - 66.85) < w && Math.abs(lon - 25.73) < 0.8 ? 0 : 95;   // ~70 km pitkä
  assert.equal(A.guideAreasAnalyze(ROV, opts(), NOW2, src(strip(0.03))).areas.length, 0);           // ~6,7 km leveä
  assert.ok(A.guideAreasAnalyze(ROV, opts(), NOW2, src(strip(0.09))).areas.length >= 1);           // ~20 km leveä
});

test('mediaaniluku ja mallirivit alueen keskiarvoja; kohde vähintään insideKm reunasta', () => {
  // malli 4 pilvessä alueen eteläosassa: keskiarvo välissä 10..95
  const c = (lat, lon, at, m) => Math.abs(lat - 66.85) < 0.15 && Math.abs(lon - 25.73) < 0.6 ? (m === 4 && lat < 66.85 ? 95 : 10) : 95;
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, src(c));
  assert.ok(r.areas.length >= 1);
  for(const a of r.areas){
    assert.equal(a.cloud, 10);
    assert.ok(a.mv[4] > 10 && a.mv[4] < 95 && a.mv[0] === 10, 'keskiarvo ' + a.mv.join());
    const ring = a.poly[0]; let d = Infinity;
    for(let i = 0, j = ring.length - 1; i < ring.length; j = i++){
      for(let t = 0; t <= 1; t += 0.05){ const lo = ring[j][0] + (ring[i][0] - ring[j][0]) * t, la = ring[j][1] + (ring[i][1] - ring[j][1]) * t; d = Math.min(d, A.distKm(a.target.lat, a.target.lon, la, lo)); }
    }
    assert.ok(d >= A.GUIDE_AREA.insideKm - 1.5, 'kohde ' + d.toFixed(1) + ' km reunasta');   // pehmennys siirtää reunaa hieman
  }
});

test('maa-alue: kohde maalla, kokonaan merellä oleva alue pois (Pekka 15.12.2026)', () => {
  const c = (lat, lon) => Math.abs(lat - 66.9) < 0.15 && Math.abs(lon - 25.73) < 0.6 ? 10 : 95;
  const half = {...src(c), land: lat => lat < 66.85};          // alueen eteläosa maata
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, half);
  assert.ok(r.areas.length >= 1);
  for(const a of r.areas) assert.ok(a.target.lat < 66.85, 'kohde maalla');
  assert.equal(A.guideAreasAnalyze(ROV, opts(), NOW2, {...src(c), land: () => false}).areas.length, 0);
});

test('kartan alue = parhaalla jaksolla kelpaava osa (Pekka 15.12.2026)', () => {
  // länsiosa selkeä vain tuntiarvossa 21, itäosa vain 23: sama komponentti, mutta kartalle vain kortin ajan osa
  const c = (lat, lon, at) => Math.abs(lat - 66.85) < 0.15 && Math.abs(lon - 25.73) < 0.9
    ? ((lon < 25.73 ? at.getHours() === 21 : at.getHours() === 23) ? 10 : 95) : 95;
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, src(c));
  assert.ok(r.areas.length >= 1);
  for(const a of r.areas){
    const west = a.best.from.getHours() === 20, lons = a.poly[0].map(q => q[0]);
    if(west) assert.ok(Math.max(...lons) < 25.73 + 0.15, 'länsiosa ' + Math.max(...lons));
    else assert.ok(Math.min(...lons) > 25.73 - 0.15, 'itäosa ' + Math.min(...lons));
  }
});

test('paras aika = pienin alueen mediaanipilvisyys, kellonajasta riippumatta; alle 2 %-yks. ero = tasapeli -> aikaisin', () => {
  // alue kelpaa koko illan; klo 21–22 pilvisyys 40 %, klo 23–00 10 %, muulloin 50 %
  const c = v => (lat, lon, at) => lat > 66.7 ? v(at.getHours()) : 95;
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, src(c(h => h === 23 || h === 0 ? 10 : h === 21 || h === 22 ? 40 : 50)));
  assert.ok(r.areas.length >= 1);
  assert.equal(r.areas[0].best.from.getTime(), new Date(2026, 11, 10, 22, 30).getTime());   // 22.30–23.30 = tuntiarvo 23 (aikaisin 10 %:n jaksoista)
  // Pekka 23.12.2026 (yksi lupaus): luvut koko suositellulta ajalta (tässä koko ilta kelpaa) -> enintään 50, keskimäärin 10–50
  const a0 = r.areas[0], inClear = a0.hmax.slice(a0.clearH[0], a0.clearH[1] + 1);
  assert.equal(a0.peak, 50);
  assert.equal(Math.max(...inClear), a0.peak);
  assert.ok(a0.cloud > 10 && a0.cloud < 50, 'keskimäärin ' + a0.cloud);
  assert.equal(a0.clear.from.getTime() <= a0.best.from.getTime() && a0.clear.to.getTime() >= a0.best.to.getTime(), true);
  // 11 % klo 21–22 ja 10 % klo 23–00: ero alle 2 -> aikaisempi (kuu huomioiden; testipäivänä sama kuun tila)
  const r2 = A.guideAreasAnalyze(ROV, opts(), NOW2, src(c(h => h === 23 || h === 0 ? 10 : h === 21 || h === 22 ? 11 : 50)));
  assert.ok(r2.areas[0].best.from.getTime() < r.areas[0].best.from.getTime());
});

test('järjestys: lähin ajoaika ensin, tasapelissä suurin', () => {
  // kaksi aluetta: pieni lähellä pohjoisessa, iso kauempana etelässä
  const c = (lat, lon) => (Math.abs(lat - 66.75) < 0.1 && Math.abs(lon - 25.73) < 0.25) || (Math.abs(lat - 66.1) < 0.12 && Math.abs(lon - 25.73) < 0.5) ? 10 : 95;
  const r = A.guideAreasAnalyze(ROV, opts({driveMin: 90}), NOW2, src(c));
  assert.ok(r.areas.length >= 2);
  assert.ok(r.areas[0].driveMin <= r.areas[1].driveMin);
  assert.ok(r.areas[0].km2 < r.areas[1].km2);
});

test('alle 10 km² palat karsitaan', () => {
  // yksi selkeä 0,02°-ruutu (~2 km) -> korkeintaan yhden hilasolmun alue
  const c = (lat, lon) => Math.abs(lat - 66.8) < 0.011 && Math.abs(lon - 25.73) < 0.021 ? 0 : 95;
  assert.equal(A.guideAreasAnalyze(ROV, opts(), NOW2, src(c)).areas.length, 0);
});

test('isokroni rajaa alueen ja antaa ajoajan; sen ulkopuolelle ei ehdi', () => {
  const sq = d => [[[ROV.lon - d, ROV.lat - d / 2.3], [ROV.lon + d, ROV.lat - d / 2.3], [ROV.lon + d, ROV.lat + d / 2.3], [ROV.lon - d, ROV.lat + d / 2.3], [ROV.lon - d, ROV.lat - d / 2.3]]];
  const iso = [{min: 30, polys: [sq(0.5)]}, {min: 60, polys: [sq(1.0)]}];
  const reach = A.guideIsoReach(60, iso);
  assert.deepEqual(reach(ROV.lat, ROV.lon + 0.3, 13), {min: 30, est: false});
  assert.deepEqual(reach(ROV.lat, ROV.lon + 0.8, 35), {min: 60, est: false});
  assert.equal(reach(ROV.lat + 0.6, ROV.lon, 66), null);
  // pidempi ajoaika kuin isokroni: ulkopuolella arvio, vähintään isokronin yläraja
  assert.deepEqual(A.guideIsoReach(120, iso)(ROV.lat + 0.6, ROV.lon, 66), {min: Math.max(60, A.guideDriveEstMin(66)), est: true});
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, src(() => 0), iso);
  assert.equal(r.areas.length, 1);
  assert.equal(r.areas[0].driveEst, false);
  for(const q of r.areas[0].poly[0]) assert.ok(Math.abs(q[1] - ROV.lat) < 1 / 2.3 + 0.05);
});

test('latautuva malli -> loading', () => {
  const s = {cloudsAt: () => ({vals: [null], loading: true}), kpBlockAt: at => ({kp: 4, t: at})};
  assert.equal(A.guideAreasAnalyze(ROV, opts(), NOW2, s).kind, 'loading');
});

test('ikkuna lyhyempi kuin tarkkailuaika -> tyhjä tulos short', () => {
  const r = A.guideAreasAnalyze(ROV, opts({window: [20, 21], watch: 120}), NOW2, src(() => 0));
  assert.equal(r.kind, 'ok'); assert.ok(r.short); assert.equal(r.areas.length, 0);
});

test('paras jakso: kattavimman jakson tasapelissä aikaisin; lähtöpaikka alueella -> here ja ensimmäisenä', () => {
  const r = A.guideAreasAnalyze(ROV, opts(), NOW2, src(() => 0));
  assert.equal(r.areas.length, 1);
  const a = r.areas[0];
  assert.ok(a.here);
  assert.ok(a.best.from.getHours() < 20, 'paras jakso ' + a.best.from);
});

test('skannauksen pisteet (päätös 172 jatko): suunta pohjoisesta myötäpäivään, selkeät merkitty, harvennus', () => {
  // itä (lon > lähtö) selkeä, länsi pilvessä
  const r = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW2, src((lat, lon) => lon > ROV.lon + 0.1 ? 0 : 100), null);
  assert.equal(r.kind, 'ok');
  assert.ok(r.dots.length > 50 && r.dots.length <= A.GUIDE_AREA.dotMax * 1.3, 'pisteitä ' + r.dots.length);
  assert.ok(r.dotKm >= A.GUIDE_AREA.cellKm);
  for(const d of r.dots){
    assert.ok(d.b >= 0 && d.b < 360);
    if(d.lon > ROV.lon + 0.3) assert.ok(d.b > 0 && d.b < 180, 'itä ' + d.b);
    if(d.lon < ROV.lon - 0.3) assert.ok(d.b > 180, 'länsi ' + d.b);
    if(d.lon < ROV.lon) assert.equal(d.clear, 0);
  }
  assert.ok(r.dots.some(d => d.clear === 1));
  const n = r.dots.find(d => Math.abs(d.lon - ROV.lon) < 0.01 && d.lat > ROV.lat + 0.2);
  if(n) assert.ok(n.b < 1 || n.b > 359, 'pohjoinen ' + n.b);
});

test('Selkeää-aika (Pekka 18.12.2026): parhaan tunnin ympärillä koko selkeä jakso', () => {
  // selkeää klo 20–24 puhelimen aikaa, muuten pilvessä
  const c = (lat, lon, at) => { const h = (new Date(at).getHours() + 24 - 12) % 24 + 12; return h >= 20 && h < 24 ? 0 : 100; };
  const r = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW2, src(c), null);
  assert.ok(r.areas.length >= 1);
  const a = r.areas[0], mins = (a.clear.to - a.clear.from) / 60e3;
  assert.ok(a.clear.from <= a.best.from && a.clear.to >= a.best.to);
  assert.ok(mins >= 150 && mins <= 240, 'selkeää ' + mins + ' min');
});

test('skannauksen pilviaukot (18.12.2026): todelliset selkeät alueet, myös pienet; sektorirajaus', () => {
  // itä selkeä, lisäksi pieni aukko lännessä
  const c = (lat, lon) => lon > ROV.lon + 0.1 || (Math.abs(lon - (ROV.lon - 0.6)) < 0.05 && Math.abs(lat - ROV.lat) < 0.03) ? 0 : 100;
  const r = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW2, src(c), null);
  assert.ok(r.gaps.length >= 2, 'aukkoja ' + r.gaps.length);
  const west = r.gaps.filter(p => p[0].every(q => q[0] < ROV.lon));
  assert.ok(west.length >= 1, 'pieni läntinen aukko puuttuu');
  for(const p of r.gaps) assert.deepEqual(p[0][0], p[0][p[0].length - 1]);
  // sektori 0–180° (itä) ottaa itäisen aukon, ei läntistä; 180–360° päinvastoin; >= 360° kaikki sellaisenaan
  const east = A.guideClipSector(r.gaps, ROV.lat, ROV.lon, 0, 180);
  assert.ok(east.length >= 1 && east.every(p => p[0].every(q => q[0] >= ROV.lon - 1e-3)), 'itä');
  const w = A.guideClipSector(r.gaps, ROV.lat, ROV.lon, 180, 360);
  assert.ok(w.length >= 1 && w.every(p => p[0].every(q => q[0] <= ROV.lon + 1e-3)), 'länsi');
  assert.equal(A.guideClipSector(r.gaps, ROV.lat, ROV.lon, 30, 390), r.gaps);
  assert.deepEqual(A.guideClipSector(r.gaps, ROV.lat, ROV.lon, 40, 40), []);
  // yli 360°:n kulmat (toinen kierros) toimivat kuten 0–360
  const e2 = A.guideClipSector(r.gaps, ROV.lat, ROV.lon, 360, 540);
  assert.equal(e2.length, east.length);
  // neliö sektorin reunalla: puolet jää
  const sq = [[[ROV.lon - 0.2, ROV.lat + 0.1], [ROV.lon + 0.2, ROV.lat + 0.1], [ROV.lon + 0.2, ROV.lat + 0.3], [ROV.lon - 0.2, ROV.lat + 0.3], [ROV.lon - 0.2, ROV.lat + 0.1]]];
  const half = A.guideClipSector([sq], ROV.lat, ROV.lon, 0, 90)[0][0];
  assert.ok(half.every(q => q[0] >= ROV.lon - 1e-4) && half.some(q => q[0] > ROV.lon + 0.15), 'neliö ' + JSON.stringify(half));
});

test('reitti katkeaa alueen rajalle (21.12.2026)', () => {
  const C = A;
  const sq = [[[25, 68], [26, 68], [26, 69], [25, 69], [25, 68]]];
  // lähtö idässä, reitti kulkee alueen läpi länteen: katkeaa rajalle lon 26
  const cut = C.guideRouteClipArea([[27, 68.5], [26.5, 68.5], [25.5, 68.5], [25.2, 68.6]], sq);
  assert.ok(cut);
  assert.equal(cut.c.length, 3);
  assert.ok(Math.abs(cut.at[0] - 26) < 1e-9 && Math.abs(cut.at[1] - 68.5) < 1e-9);
  assert.ok(cut.f > 0.4 && cut.f < 0.6, String(cut.f));
  // ei mene alueelle -> null; alkaa alueelta -> null
  assert.equal(C.guideRouteClipArea([[27, 68.5], [26.2, 68.5]], sq), null);
  assert.equal(C.guideRouteClipArea([[25.5, 68.5], [27, 68.5]], sq), null);
  // reikä: ensimmäinen ylitys on ulkoreuna
  const holed = [sq[0], [[25.3, 68.3], [25.7, 68.3], [25.7, 68.7], [25.3, 68.7], [25.3, 68.3]]];
  assert.ok(Math.abs(C.guideRouteClipArea([[27, 68.5], [25.5, 68.5]], holed).at[0] - 26) < 1e-9);
});

test('vyöhykkeet: ≤ puolet ja ≤ neljäsosa rajasta, vain jos 10 km:n ympyrä mahtuu (22.12.2026)', () => {
  const c = {lat: 66.5, lon: 26.4};
  const km = (lat, lon) => A.distKm(lat, lon, c.lat, c.lon);
  const ring = (lat, lon) => { const d = km(lat, lon); return d < 12 ? 5 : d < 24 ? 20 : d < 36 ? 40 : 100; };
  const r = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW, src((lat, lon) => ring(lat, lon)));
  assert.equal(r.kind, 'ok');
  const a = r.areas.find(x => km(x.center.lat, x.center.lon) < 30);
  assert.ok(a, 'alue');
  assert.equal(a.lim, 50);
  assert.deepEqual(a.zones.map(z => z.lim), [25, 12]);
  assert.ok(a.zones[0].km2 > a.zones[1].km2 && a.zones[1].km2 >= Math.PI * 25);
  assert.ok(km(a.zones[1].at.lat, a.zones[1].at.lon) < 12);
  // pieni sisäosa (alle 10 km:n ympyrä) ei ole vyöhyke
  const r2 = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW, src((lat, lon) => { const d = km(lat, lon); return d < 3 ? 5 : d < 36 ? 40 : 100; }));
  const b = r2.areas.find(x => km(x.center.lat, x.center.lon) < 30);
  assert.ok(b);
  assert.equal(b.zones.length, 0);
  // koko alue ≤ 25 % -> alueen luokka 25, ei päällekkäistä vyöhykettä
  const r3 = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW, src((lat, lon) => km(lat, lon) < 36 ? 20 : 100));
  const d = r3.areas.find(x => km(x.center.lat, x.center.lon) < 30);
  assert.equal(d.lim, 25);
  assert.equal(d.zones.length, 0);
  // kaksi erillistä ≤ 25 % -palaa samassa alueessa -> kaksi polygonia, luku kumpaankin omalle palalleen (Pekka 22.12.)
  const c1 = {lat: 66.5, lon: 26.0}, c2 = {lat: 66.5, lon: 26.8};
  const two = (lat, lon) => { const d1 = A.distKm(lat, lon, c1.lat, c1.lon), d2 = A.distKm(lat, lon, c2.lat, c2.lon);
    return Math.min(d1, d2) < 13 ? 10 : km(lat, lon) < 50 ? 40 : 100; };
  const r4 = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW, src(two));
  const e = r4.areas.find(x => km(x.center.lat, x.center.lon) < 40);
  assert.ok(e, 'alue');
  const z = e.zones.find(q => q.lim === 25);
  assert.ok(z && z.polys.length === 2 && z.labs.length === 2, JSON.stringify(e.zones.map(q => [q.lim, q.polys.length])));
  const near = z.labs.map(l => A.distKm(l.lat, l.lon, c1.lat, c1.lon) < 15 ? 1 : A.distKm(l.lat, l.lon, c2.lat, c2.lon) < 15 ? 2 : 0).sort();
  assert.deepEqual(near, [1, 2]);
});

test('Aika-jakso koko alueella (22.12.2026): jakso jatkuu vain, kun raja täyttyy koko näkyvällä alueella', () => {
  const c = {lat: 66.5, lon: 26.4}, km = (lat, lon) => A.distKm(lat, lon, c.lat, c.lon);
  const hr = at => (new Date(at).getHours() + 24 - 12) % 24 + 12;
  // sisäosa (alle 28 km) selkeä klo 20–24, reunarengas (28–40 km) vain klo 20–21 -> alue = 40 km, jakso vain paras tunti
  const f = (lat, lon, at) => { const d = km(lat, lon), h = hr(at); if(d < 28) return h >= 20 && h < 24 ? 15 : 100; if(d < 40) return h === 20 ? 0 : 100; return 100; };
  const r = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW2, src(f), null);
  const a = r.areas.find(x => km(x.center.lat, x.center.lon) < 30);
  assert.ok(a && a.clear, 'alue');
  assert.equal(a.clear.from.getTime(), a.best.from.getTime());
  assert.ok((a.clear.to - a.clear.from) / 60e3 <= 90, 'jakso ' + (a.clear.to - a.clear.from) / 60e3);
  // koko alue selkeä 20–24 -> jakso vähintään 3 h
  const r2 = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW2, src((lat, lon, at) => km(lat, lon) < 36 && hr(at) >= 20 && hr(at) < 24 ? 5 : 100), null);
  const b = r2.areas.find(x => km(x.center.lat, x.center.lon) < 30);
  assert.ok(b && (b.clear.to - b.clear.from) / 60e3 >= 180, 'jakso 2');
});

test('huomisyö (Pekka 23.12.2026): sama kellonaikaväli vuorokautta myöhemmin, myös keskiyön jälkeen', () => {
  const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
  const n0 = new Date(2026, 11, 23, 0, 30);   // ke klo 0.30: tämä yö = ti 22.12. 17–05 (kesken)
  const t0 = A.guideWindow([17, 29], n0, ROV.lat, ROV.lon), t1 = A.guideWindow([17, 29], n0, ROV.lat, ROV.lon, 1);
  assert.equal(t0.from.getTime(), n0.getTime()); assert.equal(t0.to.getTime(), at(23, 5));
  assert.equal(t1.from.getTime(), at(23, 17)); assert.equal(t1.to.getTime(), at(24, 5)); assert.equal(t1.hours.length, 12);
  assert.equal(t0.start.getTime(), at(22, 17)); assert.equal(t1.start.getTime(), at(23, 17));   // yön päivä raportin yläriville
  // ilta 17–22 klo 0.30: tämän illan ikkuna on ohi -> tämä yö = ke 23.12., huomisyö = to 24.12.
  assert.equal(A.guideWindow([17, 22], n0, ROV.lat, ROV.lon).from.getTime(), at(23, 17));
  assert.equal(A.guideWindow([17, 22], n0, ROV.lat, ROV.lon, 1).from.getTime(), at(24, 17));
  // päivällä klo 12: tämä yö alkaa 17, huomisyö seuraavana iltana kokonaisena
  const n1 = new Date(2026, 11, 22, 12, 0);
  assert.equal(A.guideWindow([17, 29], n1, ROV.lat, ROV.lon, 1).from.getTime(), at(23, 17));
  // analyysi: tulos kertoo päivän, otsikon pimeä jakso huomisyöltä
  const r = A.guideAreasAnalyze(ROV, opts({day: 1}), n0, src(() => 10));
  assert.equal(r.day, 1); assert.equal(r.win.from.getTime(), at(23, 17));
  assert.ok(r.head.dark && r.head.dark.from && r.head.dark.from.getTime() > at(23, 12));
});

test('pienet pilvisemmät reiät täytetään (24.12.2026): vain piirto ja pinta-ala, iso reikä jää, luvut ennallaan', () => {
  const km = (lat, lon, la, lo) => Math.hypot((lat - la) * 111.2, (lon - lo) * 111.2 * Math.cos(la * Math.PI / 180));
  // selkeä alue pohjoisessa: pieni reikä (säde 3 km) ja iso reikä (säde 9 km)
  const c = (lat, lon) => lat < 66.62 || km(lat, lon, 66.72, 25.2) < 3 || km(lat, lon, 66.79, 25.9) < 9 ? 95 : 10;
  const run = fillHoles => A.guideAreasAnalyze(ROV, opts({fillHoles}), NOW2, src(c)).areas[0];
  const a = run(false), b = run(true);
  assert.equal(a.poly.length - 1, 2); assert.equal(a.filled, 0);
  assert.equal(b.poly.length - 1, 1); assert.equal(b.filled, 1);
  assert.ok(b.km2 > a.km2 && b.km2 < a.km2 + 80);
  assert.deepEqual([b.peak, b.cloud], [a.peak, a.cloud]);
  assert.ok(!A.guideGeoInPoly(66.79, 25.9, b.poly) && A.guideGeoInPoly(66.72, 25.2, b.poly));
});

test('enemmistö (24.12.2026): kun malli puuttuu kohdasta, yli puolet muista malleista täyttää rajan', () => {
  assert.deepEqual([[10, 20, 30, 40, 50], [10, 20, 30, 40, null], [10, 20, 30, null, null], [10, 20, null, null, null], [10, null, null, null, null], [null]].map(A.guideMedianMaj), [30, 30, 20, 20, 10, null]);
  // yksi malli loppuu 66,7° N:iin; pohjoisessa 2/4 mallia selkeä -> ei aluetta, 3/4 -> alue ja mallien vähimmäismäärä 4
  const c = k => (lat, lon, at, m) => lat <= 66.7 ? 95 : m === 4 ? null : m < k ? 10 : 95;
  const run = (k, majority) => A.guideAreasAnalyze(ROV, opts({majority}), NOW2, src(c(k))).areas;
  assert.ok(run(2, false).length >= 1);
  assert.equal(run(2, true).length, 0);
  assert.equal(run(3, true)[0].nMin, 4);
});

test('ei alueita: syy (24.12.2026)', () => {
  const why = (c, s = {}) => { const r = A.guideAreasAnalyze(ROV, opts({cloudMax: 50}), NOW2, {...src(c), ...s}, null); return [r.areas.length, r.why]; };
  assert.deepEqual(why(() => 100), [0, 'none']);
  assert.deepEqual(why((lat, lon) => Math.abs(lon - (ROV.lon - 0.6)) < 0.05 && Math.abs(lat - ROV.lat) < 0.03 ? 0 : 100), [0, 'small']);
  assert.deepEqual(why(() => 0, {land: () => false}), [0, 'water']);
  // kapea (n. 6 km) kaista siirtyy tunnissa n. 4,5 km itään: eri kohdat alittavat rajan eri tunteina
  const h = at => (new Date(at).getHours() + 24 - 12) % 24;
  assert.deepEqual(why((lat, lon, at) => Math.abs((lon - ROV.lon) * 44.3 + 25 - (h(at) - 5) * 4.5) < 5.5 ? 0 : 100), [0, 'moving']);
  assert.equal(why(() => 0)[1], null);
});

// 25.12.2026 (Xperia: Analysoi jumitti pääsäikeen): laskenta paloina, valmisteltu näytteistys ja askelten ennakkotarkistus.
test('valmisteltu pilvinäytteistys = hourCloudPct, myös reunoilla ja puuttuvassa datassa', () => {
  const times = [0, 1, 2, 3].map(h => new Date(NOW2.getTime() + h * 3600e3)), nlat = 23, nlon = 31, steps = new Map();
  times.forEach((t, k) => { if(k === 3) return; const b = new Uint8Array(nlat * nlon); for(let i = 0; i < b.length; i++) b[i] = (i * 37 + k * 11) % 101; b[200] = 255; steps.set(k, {vals: A.fieldFromGray(b, 255)}); });
  const g = {times, steps, nlat, nlon, lat0: 65, lat1: 67.2, lon0: 24, lon1: 27, dlat: 0.1, dlon: 0.1};
  const get = i => A.resolveStep(g, i), has = i => steps.has(i), seen = new Set();
  for(const m of [-10, 0, 25, 90, 119, 150, 200]){
    const at = new Date(NOW2.getTime() + m * 60e3), f = A.hourCloudSampler(g, get, has, at);
    for(let la = 64.9; la < 67.4; la += 0.037) for(let lo = 23.9; lo < 27.2; lo += 0.041){ const v = f(la, lo); assert.ok(Object.is(v, A.hourCloudPct(g, get, has, la, lo, at)), [m, la, lo] + ''); seen.add(v == null ? String(v) : 'n'); }
    for(const q of [[65, 24], [67.2, 27], [65, 27], [67.2, 24]]) assert.ok(Object.is(f(...q), A.hourCloudPct(g, get, has, ...q, at)));
  }
  assert.deepEqual([...seen].sort(), ['n', 'null', 'undefined']);
});

test('paloittainen laskenta = guideAreasAnalyze ja palasia on paljon', () => {
  const s = src((lat, lon, at, m) => 50 + 45 * Math.sin(lat * 5 + m * 0.1) * Math.cos(lon * 2)), o = opts({driveMin: 120, fillHoles: true, majority: true});
  const it = A.guideAreasSteps(ROV, o, NOW2, s);
  let n = 0, x; while(!(x = it.next()).done) n++;
  assert.ok(n > 500, 'paloja ' + n);
  assert.ok(x.value.areas.length > 0);
  assert.deepEqual(x.value, A.guideAreasAnalyze(ROV, o, NOW2, s));
});

test('askelten ennakkotarkistus: käy jokaisen tunnin läpi ja vain ajosäteen sisällä', () => {
  const at = new Set(); let far = 0, n = 0;
  const s = load => ({cloudsAt: (lat, lon, t) => { n++; at.add(+t); far = Math.max(far, A.distKm(ROV.lat, ROV.lon, lat, lon)); return {vals: [10], loading: load(t)}; }});
  assert.equal(A.guideAreasReady(ROV, opts(), NOW2, s(() => false)), true);
  assert.equal(at.size, 13);
  assert.ok(n < 1500 && far <= 60 / 60 * A.GUIDE.crudeKmh * 1.02, n + ' ' + far);
  assert.equal(A.guideAreasReady(ROV, opts(), NOW2, s(t => +t === Math.max(...at))), false);
});
