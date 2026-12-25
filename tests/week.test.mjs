// 7 vrk:n yöt (aurora-core.js weekWindows), 2026-10-22, KATSELMOINTI 1.2 ja
// osa 2 kohdat 3-4. Yö määräytyy PISTEEN pimeän jakson mukaan, ei puhelimen
// kalenteripäivän mukaan; kellonajat näytetään puhelimen aikavyöhykkeellä.
process.env.TZ = 'Europe/Helsinki';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const C = createRequire(import.meta.url)('../aurora-core.js');

const H = 3600e3, MIN = 60e3;
const CFG = {nights: 7, maxHours: 16, polarFrom: 16, polarTo: 8};
const PLACES = {
  Kilpisjarvi: [69.05, 20.79], Oulu: [65.01, 25.47], Tromssa: [69.65, 18.96],
  Reykjavik: [64.15, -21.94], Siperia: [72, 140],
};
const iso = t => t ? new Date(t).toISOString().slice(0, 16) : '-';
const show = ws => ws.map(w => w.none ? (w.day || '?') + ' ei pimeää' : (w.day || '?') + ' ' + iso(w.start) + '-' + iso(w.end) + (w.p && w.p.all ? ' (kaamos)' : '')).join('\n  ');

// Yhtenäisyys: jokainen tavallinen yö alkaa pimeän jakson alusta, ja seuraava
// pimeä jakso edellisen yön jälkeen on seuraava yö (ei ohitettuja öitä).
function assertContinuous(lat, lon, ws, label){
  assert.equal(ws.length, CFG.nights, label + ': öitä');
  for(let k = 1; k < ws.length; k++){
    const a = ws[k - 1], b = ws[k];
    if(a.none || b.none || (a.p && a.p.all) || (b.p && b.p.all)) continue;
    const next = C.darkPeriod(lat, lon, new Date(a.start.getTime() + 6 * H));   // pimeä jakso yön alun jälkeen
    const nextStart = next.now ? C.darkPeriod(lat, lon, new Date(next.to.getTime() + MIN)).from : next.from;
    // ±1 min: darkPeriod pyöristää rajan minuuttiin, ja tulos voi heittää minuutin kyselyhetken mukaan.
    assert.ok(Math.abs(b.start - nextStart) <= MIN, `${label}: yö ${k + 1} ei ole seuraava pimeä jakso (${iso(nextStart)})\n  ${show(ws)}`);
  }
}
// Yön päivämäärä = illan päivä pisteessä: peräkkäiset päivät ilman aukkoja.
function assertDaysConsecutive(ws, label){
  for(let k = 1; k < ws.length; k++){
    const a = Date.parse(ws[k - 1].day + 'T00:00:00Z'), b = Date.parse(ws[k].day + 'T00:00:00Z');
    assert.equal((b - a) / (24 * H), 1, `${label}: päivät ${ws[k - 1].day} -> ${ws[k].day}\n  ${show(ws)}`);
  }
}

/* ── Kohta 3: puuttuva yö, kun pimeä alkaa vasta keskiyön jälkeen ── */
test('Kilpisjärvi huhtikuun lopussa: ei puuttuvaa yötä (pimeä alkaa ~00.05)', () => {
  const [lat, lon] = PLACES.Kilpisjarvi, now = new Date('2026-04-25T17:00:00Z');   // klo 20 Suomen aikaa
  const ws = C.weekWindows(lat, lon, now, CFG);
  assertContinuous(lat, lon, ws, 'Kilpisjärvi 25.4.');
  assertDaysConsecutive(ws, 'Kilpisjärvi 25.4.');
  assert.equal(ws[0].day, '2026-04-25', 'yö 1 on 25.4. illan yö, vaikka pimeä alkaa 26.4. puolella');
});

test('Kilpisjärvi elokuun puolivälissä: ei puuttuvaa yötä', () => {
  const [lat, lon] = PLACES.Kilpisjarvi, now = new Date('2026-08-15T17:00:00Z');
  const ws = C.weekWindows(lat, lon, now, CFG);
  assertContinuous(lat, lon, ws, 'Kilpisjärvi 15.8.');
  assertDaysConsecutive(ws, 'Kilpisjärvi 15.8.');
});

/* ── Kohta 4: yö pisteen pimeän jakson mukaan, ei puhelimen kalenteripäivän ── */
const DATES = ['2026-04-25T09:00:00Z', '2026-08-15T09:00:00Z', '2026-10-23T09:00:00Z', '2026-12-15T09:00:00Z'];
const ZONES = ['Europe/Helsinki', 'America/New_York', 'Asia/Tokyo'];

for(const [name, [lat, lon]] of Object.entries(PLACES)){
  test(`${name}: yöt samat puhelimen aikavyöhykkeestä riippumatta ja yhtenäiset`, () => {
    for(const s of DATES){
      const now = new Date(s), runs = [];
      for(const tz of ZONES){
        process.env.TZ = tz;
        const ws = C.weekWindows(lat, lon, now, CFG);
        runs.push(ws.map(w => w.none ? 'none:' + w.day : w.day + ' ' + w.start.getTime() + '-' + w.end.getTime()));
        assertContinuous(lat, lon, ws, `${name} ${s} (${tz})`);
        assertDaysConsecutive(ws, `${name} ${s} (${tz})`);
      }
      process.env.TZ = 'Europe/Helsinki';
      assert.deepEqual(runs[1], runs[0], `${name} ${s}: New York vs Helsinki`);
      assert.deepEqual(runs[2], runs[0], `${name} ${s}: Tokio vs Helsinki`);
    }
  });
}

test('Siperia 72° N 140° E: tavallinen pimeä yö ei ole "kaamos" Helsingin keskipäivän takia', () => {
  // 23.10. pisteessä on vielä päivä: Helsingin keskipäivä (09 UTC) on Siperiassa ilta.
  const [lat, lon] = PLACES.Siperia, ws = C.weekWindows(lat, lon, new Date('2026-10-23T09:00:00Z'), CFG);
  for(const w of ws.slice(1)) assert.ok(!(w.p && w.p.all), 'ei kaamosikkunaa: ' + show(ws));
});

// Kaamos = pimeää (aurinko alle -6°) myös keskipäivällä. Tromssassa joulukuun
// keskipäivän aurinko on n. -3°, joten se EI ole kaamosta tällä määritelmällä.
test('kaamos: yö klo 16-08 PISTEEN aurinkoajassa (Huippuvuoret joulukuu)', () => {
  const [lat, lon] = [78.2, 15.6], ws = C.weekWindows(lat, lon, new Date('2026-12-15T09:00:00Z'), CFG);
  const solar = t => ((t.getUTCHours() + t.getUTCMinutes() / 60 + lon / 15) % 24 + 24) % 24;
  for(const w of ws.slice(1)){
    assert.ok(w.p && w.p.all, 'kaamos');
    assert.ok(Math.abs(solar(w.start) - 16) < 0.02 && Math.abs(solar(w.end) - 8) < 0.02, show(ws));
  }
});

test('Tänä yönä (computeNight) = 7 vrk:n yö 1, sama puhelimen aikavyöhykkeestä riippumatta', () => {
  const src = {cloudAt: () => ({pct: 0, factor: 1}), kpBlockAt: () => null};
  for(const [name, [lat, lon]] of Object.entries(PLACES)) for(const s of DATES){
    const now = new Date(s), seen = new Set();
    for(const tz of ZONES){
      process.env.TZ = tz;
      const n = C.computeNight(lat, lon, now, src), w = C.weekWindows(lat, lon, now, CFG)[0];
      if(n.kind !== 'ok'){ assert.ok(w.none, `${name} ${s}: Tänä yönä ei pimeää, 7 vrk yö 1 ${w.day}`); seen.add('none'); continue; }
      if(!(w.p && w.p.all)) assert.equal(n.start.getTime(), w.start.getTime(), `${name} ${s} (${tz}): alku`);
      seen.add(n.start.getTime() + '-' + n.end.getTime());
    }
    process.env.TZ = 'Europe/Helsinki';
    assert.equal(seen.size, 1, `${name} ${s}: Tänä yönä vaihtelee aikavyöhykkeen mukaan`);
  }
});

// 1.0.1 (2.12.2026): 7 vrk -ruudun (e7d) pilvikerroin samalta läpäisykäyrältä kuin mallin askeleen (päätös 34).
test('tileCloud: sama pilvisyys antaa saman kertoimen mallin askeleesta ja 7 vrk -ruudusta', async () => {
  const {readFileSync} = await import('node:fs');
  const T0 = Date.parse('2026-12-02T18:00:00Z'), n = 6;
  for(const pct of [0, 15, 30, 40, 55, 80, 85, 90, 100]){
    const vals = new Float32Array(n * n).fill(pct / 100);
    const g = {...C.gridGeom({lat0: 65, lat1: 70, lon0: 20, lon1: 25, nlat: n, nlon: n, dlat: 1, dlon: 1}),
               times: [new Date(T0), new Date(T0 + 3600e3)], steps: new Map([[0, {vals}], [1, {vals}]])};
    const step = C.hourCloud(g, i => ({data: g.steps.get(i)}), i => g.steps.has(i), 67, 22, new Date(T0 + 1800e3));
    const tile = C.tileCloud(pct);
    assert.equal(tile.pct, step.pct, pct + ' %: prosentti');
    assert.ok(Math.abs(tile.factor - step.factor) < 1e-6, pct + ' %: kerroin ' + tile.factor + ' vs ' + step.factor);
    assert.ok(Math.abs(tile.factor - C.cloudTransmit(pct)) < 1e-12);
  }
  assert.ok(Math.abs(C.tileCloud(40).factor - 0.74) < 1e-9, 'ei enää 1 - pilvisyys (0,60)');
  assert.equal(C.tileCloud(null), null); assert.equal(C.tileCloud(NaN), null);
  // Sovellus käyttää samaa funktiota (index.html:ää ei voi yksikkötestata): vanha kaava ei saa palata.
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const fn = html.slice(html.indexOf('function weekCloud('), html.indexOf('/* ── NOAA 27 vrk'));
  assert.match(fn, /AuroraCore\.tileCloud\(/);
  assert.doesNotMatch(fn, /1 - v\/100/);
});

// Päätös 185 (25.12.2026): yhdistetty ennuste koko viikolle ruudun mediaanista.
test('tileMedian: paikka, aika, mallien määrä ja puuttuva data', () => {
  const H = 3600e3, n = 2, T = {lat0: 65, lon0: 25, d: 0.25, n, times: [0, 3*H, 6*H, 9*H, 15*H], medFrom: 1, medN: [4, 4, 3, 0],
    med: Uint8Array.from([0, 40, 80, 100,  20, 20, 20, 20,  60, 60, 60, 255,  9, 9, 9, 9])};
  assert.equal(C.tileMedian(T, 65, 25, 0), null, 'ennen ensimmäistä askelta');
  assert.deepEqual(C.tileMedian(T, 65, 25.25, 3*H), {pct: 40, n: 4});
  assert.equal(C.tileMedian(T, 65.125, 25.125, 3*H).pct, 55);
  assert.equal(C.tileMedian(T, 65, 25, 4.5*H).pct, 10);
  const m = C.tileMedian(T, 65, 25, 7.5*H); assert.equal(m.pct, 40); assert.equal(m.n, 3, 'pienempi mallimäärä');
  assert.equal(C.tileMedian(T, 65.25, 25.25, 9*H), null, 'puuttuva piste');
  assert.deepEqual(C.tileMedian(T, 65, 25, 9*H), {pct: 60, n: 3}, 'nollapainoinen puuttuva piste ei haittaa');
  assert.equal(C.tileMedian(T, 65, 25, 12*H), null, 'seuraava askel laskematta');
  assert.equal(C.tileMedian(T, 65, 25, 16*H), null);
  assert.equal(C.tileMedian({...T, med: undefined}, 65, 25, 3*H), null, 'vanha ruutu');
});

// Päätös 186 (25.12.2026): valittu säämalli jatkuu ruudusta niin pitkälle kuin se ulottuu.
test('tileModel: mallin oma jatko, loppu, puuttuva malli ja piste', () => {
  const H = 3600e3, n = 2, T = {lat0: 65, lon0: 25, d: 0.25, n, times: [0, 3*H, 6*H, 9*H, 15*H],
    models: {icon_eu: {from: 1, tcc: Uint8Array.from([0, 40, 80, 100,  20, 20, 20, 255])}}};
  const at = (lat, lon, h, m = 'icon_eu') => C.tileModel(T, m, lat, lon, h*H);
  assert.equal(at(65, 25, 1), null); assert.equal(at(65, 25.25, 3), 40); assert.equal(at(65, 25, 4.5), 10);
  assert.equal(at(65, 25, 6), 20, 'viimeinen askel'); assert.equal(at(65, 25, 6.5), null, 'malli loppunut');
  assert.equal(at(65.2, 25.2, 6), null, 'puuttuva piste');
  assert.equal(at(65, 25, 3, 'gfs'), null); assert.equal(C.tileModel({...T, models: undefined}, 'gfs', 65, 25, 3*H), null, 'vanha ruutu');
});

test('27 vrk:n ennuste ja 7 vrk -ruudut: haku netSWR:llä ja mukana mallidatan päivityksessä (1.0.1)', async () => {
  const {readFileSync} = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const part = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  assert.match(part('function loadKp27(', 'function kp27At('), /netSWR\('kp27', WEEK\.kp27Url/);
  assert.doesNotMatch(part('function loadKp27(', 'function kp27At('), /await fetch\(/);
  assert.match(part('function weekTileLoad(', 'function weekRefresh('), /netSWR\('e7d'/);
  assert.match(part('const refreshModelData', 'setInterval('), /weekRefresh\(\)/);
  // Ei omaa "ei yhteyttä" -ilmoitusta (ei uusia tekstejä): raja null.
  assert.equal(C.netNoticeLimitMin('kp27', 'x'), null); assert.equal(C.netNoticeLimitMin('e7d', 'x'), null);
  assert.deepEqual(C.netNoticeStale([{id: 'e7d', key: 'x', at: 1}, {id: 'kp27', key: 'y', at: 1}], 1e12).ids, []);
});
