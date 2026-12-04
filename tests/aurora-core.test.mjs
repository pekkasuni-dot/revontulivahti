// Yksikkötestit: aurora-core.js (2026-10-22, KATSELMOINTI osa 2).
// Ajo: npm test  (node --test tests/). Ei riippuvuuksia.
process.env.TZ = 'Europe/Helsinki';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const C = createRequire(import.meta.url)('../aurora-core.js');

const H = 3600e3, MIN = 60e3;
const d = s => new Date(s);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (sallittu ±${tol})`);

/* ── Näkyvyys ── */
test('visibilityIndex: tulo, pyöristys ja puuttuva tieto', () => {
  assert.equal(C.visibilityIndex(80, 0.5, 1), 40);
  assert.equal(C.visibilityIndex(100, 1, 1), 100);
  assert.equal(C.visibilityIndex(50, 1, 0), 0);
  assert.equal(C.visibilityIndex(33, 0.333, 1), 11);
  // Puuttuva pilvikerroin = "ei dataa", EI pilvetöntä (korjattu 2026-10-22).
  assert.equal(C.visibilityIndex(80, null, 1), null);
  assert.equal(C.visibilityIndex(null, 1, 1), null);
  assert.equal(C.visibilityIndex(80, 1, null), null);
});

test('darknessFactor: -6° ... -12° lineaarinen', () => {
  assert.equal(C.darknessFactor(0), 0);
  assert.equal(C.darknessFactor(-6), 0);
  assert.equal(C.darknessFactor(-9), 0.5);
  assert.equal(C.darknessFactor(-12), 1);
  assert.equal(C.darknessFactor(-30), 1);
});

/* ── Pimeys ── */
test('sunAltitude: Helsinki keskipäivällä kesä- ja joulukuussa', () => {
  near(C.sunAltitude(d('2026-06-21T10:20:00Z'), 60.17, 24.94), 53.3, 0.5, 'kesäkuu');
  near(C.sunAltitude(d('2026-12-21T10:20:00Z'), 60.17, 24.94), 6.4, 0.5, 'joulukuu');
});

test('darkPeriod: tavallinen yö, ei pimeää, kaamos', () => {
  // Oulu 22.10. klo 12 Suomen aikaa: pimeä alkaa illalla ja loppuu aamulla.
  const p = C.darkPeriod(65.01, 25.47, d('2026-10-22T09:00:00Z'));
  assert.equal(p.now, false);
  assert.ok(p.from > d('2026-10-22T14:00:00Z') && p.from < d('2026-10-22T17:00:00Z'), 'alku illalla ' + p.from.toISOString());
  assert.ok(p.to > d('2026-10-23T02:00:00Z') && p.to < d('2026-10-23T06:00:00Z'), 'loppu aamulla ' + p.to.toISOString());
  // Rajat minuutin tarkkuudella (sama arvo kaikkialla).
  assert.equal(p.from.getTime() % MIN, 0);
  // Kesäkuu 69 °N: ei pimeää.
  assert.equal(C.darkPeriod(69.05, 20.8, d('2026-06-21T12:00:00Z')).none, true);
  // Joulukuu 78 °N (Huippuvuoret): pimeää koko tarkastelujakson.
  assert.equal(C.darkPeriod(78.2, 15.6, d('2026-12-21T12:00:00Z')).all, true);
});

test('darkPeriod: pimeällä kysyttäessä now=true ja loppu tulevaisuudessa', () => {
  const now = d('2026-10-22T21:00:00Z');
  const p = C.darkPeriod(60.17, 24.94, now);
  assert.equal(p.now, true);
  assert.ok(p.from < now && p.to > now);
});

test('kesäaikasiirtymä 25.10.2026: pimeä jakso jatkuu yhtenäisenä', () => {
  // Helsinki, ilta 24.10.: yö kattaa siirtymän (klo 4 -> 3). Jakso on UTC-ajassa
  // yhtenäinen ja kesto järkevä (ei tunnin aukkoa tai päällekkäisyyttä).
  const p = C.darkPeriod(60.17, 24.94, d('2026-10-24T12:00:00Z'));
  const hours = (p.to - p.from) / H;
  assert.ok(hours > 11 && hours < 14, 'kesto ' + hours);
  // Seuraavan illan jakso alkaa ~23,9 h myöhemmin (aurinkoaika ei siirry).
  const q = C.darkPeriod(60.17, 24.94, d('2026-10-25T12:00:00Z'));
  near((q.from - p.from) / MIN, 24*60 - 4, 5, 'peräkkäisten iltojen ero (min)');
});

/* ── Kuu ── */
test('moonPos: täysikuu 26.10.2026 ja uusikuu 10.10.2026', () => {
  assert.ok(C.moonPos(d('2026-10-26T04:12:00Z'), 60, 25).illum > 0.98);
  assert.ok(C.moonPos(d('2026-10-10T15:50:00Z'), 60, 25).illum < 0.02);
  assert.equal(C.moonPos(d('2026-10-20T12:00:00Z'), 60, 25).waxing, true);
  assert.equal(C.moonPos(d('2026-10-30T12:00:00Z'), 60, 25).waxing, false);
});

test('moonEvents: nousu ja lasku löytyvät vuorokaudessa', () => {
  const ev = C.moonEvents(60.17, 24.94, d('2026-10-22T00:00:00Z'), d('2026-10-23T00:00:00Z'));
  assert.ok(ev.rise || ev.set, 'ainakin toinen tapahtuma');
  for(const t of [ev.rise, ev.set].filter(Boolean)) near(C.moonPos(t, 60.17, 24.94).alt, C.NIGHT_CFG.moonHorizon, 0.5, 'korkeus tapahtumassa');
});

// Vertailuarvot PyEphem 4.x:llä (yläreuna, refraktio -0:34, topo; 2026-10-27).
// Utsjoki 2.11.2026: laskee 14.23Z (16.23 Suomen aikaa), nousee 19.59Z (21.59).
test('moonEvents: Utsjoki 2.11.2026 laskee ja nousee aikajärjestyksessä', () => {
  const lat = 69.908, lon = 27.027, p = C.darkPeriod(lat, lon, d('2026-11-02T12:00:00Z'));
  const ev = C.moonEvents(lat, lon, p.from, p.to);
  assert.deepEqual(ev.events.map(e => e.type), ['set', 'rise']);
  near((ev.events[0].t - d('2026-11-02T14:23:23Z')) / MIN, 0, 5, 'lasku (min)');
  near((ev.events[1].t - d('2026-11-02T19:58:46Z')) / MIN, 0, 5, 'nousu (min)');
});
test('moonEvents: nousee ja laskee yön aikana (Helsinki 22.-23.10.2026)', () => {
  const ev = C.moonEvents(60.17, 24.94, d('2026-10-22T12:00:00Z'), d('2026-10-23T03:00:00Z'));
  assert.deepEqual(ev.events.map(e => e.type), ['rise', 'set']);
  near((ev.events[0].t - d('2026-10-22T13:44:28Z')) / MIN, 0, 5, 'nousu (min)');
  near((ev.events[1].t - d('2026-10-23T01:22:30Z')) / MIN, 0, 5, 'lasku (min)');
});
test('moonEvents: koko yön taivaalla / ei taivaalla (Utsjoki)', () => {
  const lat = 69.908, lon = 27.027;
  const night = day => { const p = C.darkPeriod(lat, lon, d(day + 'T12:00:00Z')); return C.moonEvents(lat, lon, p.from, p.to); };
  const a = night('2026-10-27');   // PyEphem: korkeus 10-45° koko yön
  assert.equal(a.events.length, 0); assert.equal(a.upAll, true);
  const b = night('2026-11-09');   // PyEphem: korkeus -44...-12° koko yön
  assert.equal(b.events.length, 0); assert.equal(b.upAll, false);
});

/* ── Kp-jaksot ── */
test('kpBlockStart: NOAA:n jaksot alkavat 00, 03, ... UTC', () => {
  assert.equal(C.kpBlockStart(Date.parse('2026-10-22T04:59:00Z')), Date.parse('2026-10-22T03:00:00Z'));
  assert.equal(C.kpBlockStart(Date.parse('2026-10-22T03:00:00Z')), Date.parse('2026-10-22T03:00:00Z'));
  // Kesäaikasiirtymä ei vaikuta (UTC).
  assert.equal(C.kpBlockStart(Date.parse('2026-10-25T01:30:00Z')), Date.parse('2026-10-25T00:00:00Z'));
});

test('kpRows: uusi olio- ja vanha taulukkomuoto, aikaleima ilman vyöhykettä = UTC', () => {
  const a = C.kpRows([{time_tag: '2026-10-22T03:00:00', Kp: 2.33}]);
  const b = C.kpRows([['time_tag', 'Kp'], ['2026-10-22 03:00:00.000', '2.33']]);
  assert.equal(a[0].t.toISOString(), '2026-10-22T03:00:00.000Z');
  assert.equal(b[0].t.toISOString(), '2026-10-22T03:00:00.000Z');
  assert.equal(a[0].kp, 2.33); assert.equal(b[0].kp, 2.33);
});

test('kpNowInfo: tuore minuuttiarvio, jakson vaihde ja vanhentunut arvio', () => {
  const t = s => d(s);
  const now = Date.parse('2026-10-22T10:30:00Z');   // jakso 09-12, 90 min alusta
  const kp = {rt: [{t: t('2026-10-22T10:29:00Z'), kp: 3.0}], obs: {t: t('2026-10-22T06:00:00Z'), kp: 2}, obsRows: []};
  assert.deepEqual([C.kpNowInfo(kp, now).kp, C.kpNowInfo(kp, now).kind], [3.0, 'estimated']);
  // Jakson alussa (alle 90 min, 1.0.1; ennen 60): suurempi edellisen jakson arvo voittaa.
  assert.equal(C.KP_RT.carryMin, 90);
  const early = Date.parse('2026-10-22T09:20:00Z');
  const kp2 = {rt: [{t: t('2026-10-22T08:50:00Z'), kp: 4.0}, {t: t('2026-10-22T09:19:00Z'), kp: 1.0}], obsRows: [], obs: null};
  assert.equal(C.kpNowInfo(kp2, early).kp, 4.0);
  // 89 min jakson alusta: suoja vielä voimassa; 90 min: uusin minuuttiarvio (Kp:n lasku näkyy, ei koko jaksoa).
  const mk = iso => ({rt: [{t: t('2026-10-22T08:50:00Z'), kp: 4.0}, {t: t(iso), kp: 1.0}], obsRows: [], obs: null});
  assert.equal(C.kpNowInfo(mk('2026-10-22T10:28:00Z'), Date.parse('2026-10-22T10:29:00Z')).kp, 4.0);
  assert.equal(C.kpNowInfo(mk('2026-10-22T10:29:00Z'), Date.parse('2026-10-22T10:30:00Z')).kp, 1.0);
  // Suoja ei koskaan laske arvoa: kuluvan jakson suurempi arvio voittaa edellisen jakson.
  const up = {rt: [{t: t('2026-10-22T08:50:00Z'), kp: 2.0}, {t: t('2026-10-22T10:00:00Z'), kp: 5.0}], obsRows: [], obs: null};
  assert.equal(C.kpNowInfo(up, Date.parse('2026-10-22T10:01:00Z')).kp, 5.0);
  // Yli 20 min vanha minuuttiarvio -> mitattu jakso varalla.
  const late = Date.parse('2026-10-22T11:00:00Z');
  assert.equal(C.kpNowInfo(kp, late).kind, 'observed');
});

test('kpBlockAt: kuluva jakso = Kp nyt, tulevat ennusteesta', () => {
  const now = Date.parse('2026-10-22T10:30:00Z');
  const kp = {rt: [{t: d('2026-10-22T10:29:00Z'), kp: 3.3}], obsRows: [],
              forecast: [{t: d('2026-10-22T09:00:00Z'), kp: 1}, {t: d('2026-10-22T12:00:00Z'), kp: 5}]};
  assert.equal(C.kpBlockAt(kp, d('2026-10-22T11:00:00Z'), now).kp, 3.3);
  assert.equal(C.kpBlockAt(kp, d('2026-10-22T13:00:00Z'), now).kp, 5);
  assert.equal(C.kpBlockAt(kp, d('2026-10-23T13:00:00Z'), now), null);
});

test('kpBlockOrOutlook (päätös 100): 3 vrk:n ennusteen jälkeen 27 vrk:n Kp 3 h jaksoina', () => {
  const now = Date.parse('2026-11-29T10:30:00Z');
  const kp = {rt: [], obsRows: [], forecast: [{t: d('2026-12-01T21:00:00Z'), kp: 4}, {t: d('2026-12-02T00:00:00Z'), kp: 3.67}]};
  const kp27 = [{t: Date.UTC(2026, 11, 2), kp: 2}, {t: Date.UTC(2026, 11, 3), kp: 5}];
  // Ennuste kattaa -> ennuste.
  assert.equal(C.kpBlockOrOutlook(kp, kp27, d('2026-12-02T01:00:00Z'), now).kp, 3.67);
  // 7 vrk:n 3. yö klo 05 Suomen aikaa (03 UTC): ennuste loppunut -> 27 vrk, jakso alkaa 03 UTC (ei 00 UTC,
  // joka on viimeisen ennustejakson alku ja poistettiin kaaviossa päällekkäisenä -> viiva katkesi).
  const b = C.kpBlockOrOutlook(kp, kp27, d('2026-12-02T03:30:00Z'), now);
  assert.equal(b.kp, 2); assert.equal(b.src, '27d'); assert.equal(b.t.toISOString(), '2026-12-02T03:00:00.000Z');
  assert.equal(C.kpBlockOrOutlook(kp, kp27, d('2026-12-03T22:00:00Z'), now).kp, 5);
  // Ei kumpaakaan -> null (Ei dataa); ilman 27 vrk:n dataa ennallaan.
  assert.equal(C.kpBlockOrOutlook(kp, kp27, d('2026-12-05T01:00:00Z'), now), null);
  assert.equal(C.kpBlockOrOutlook(kp, null, d('2026-12-02T03:30:00Z'), now), null);
});

test('computeNight (päätös 100): ei "Ei dataa" Kp:n puuttumisen takia, kun 27 vrk:n arvo on olemassa', () => {
  const now = new Date('2026-11-29T16:00:00Z');
  const kp = {rt: [], obsRows: [], forecast: [{t: d('2026-11-29T15:00:00Z'), kp: 3}, {t: d('2026-11-29T18:00:00Z'), kp: 3}]};
  const kp27 = [{t: Date.UTC(2026, 10, 29), kp: 2}, {t: Date.UTC(2026, 10, 30), kp: 2}];
  const src = {cloudAt: () => ({pct: 0, factor: 1}), kpBlockAt: at => C.kpBlockOrOutlook(kp, kp27, at, now.getTime())};
  const n = C.computeNight(69.05, 20.8, now, src);
  assert.equal(n.kind, 'ok');
  assert.ok(n.hours.length > 6);
  assert.ok(n.hours.every(h => h.aur && h.chance != null));
  const ilman = C.computeNight(69.05, 20.8, now, {...src, kpBlockAt: at => C.kpBlockAt(kp, at, now.getTime())});
  assert.ok(ilman.hours.some(h => h.chance == null));
});

/* ── Bz ── */
const bzRows = (vals, t0 = Date.parse('2026-10-22T20:00:00Z')) => vals.map((bz, i) => ({t: new Date(t0 + i*MIN), bz, bt: 10}));

test('bzTrend: etelään-jakson kesto ja liukuva keskiarvo', () => {
  const r = C.bzTrend(bzRows([...Array(10).fill(3), ...Array(30).fill(-8)]));
  assert.ok(r.southMin >= 24 && r.southMin <= 30, 'etelään ' + r.southMin);
  assert.equal(r.mean, -8);
  // Yksittäinen positiivinen piikki ei katkaise jaksoa.
  const s = C.bzTrend(bzRows([...Array(20).fill(-8), 5, ...Array(10).fill(-8)]));
  assert.ok(s.southMin >= 29, 'piikki ei katkaise: ' + s.southMin);
  // Yli 15 min katko katkaisee.
  const rows = bzRows(Array(20).fill(-8)).concat(bzRows(Array(5).fill(-8), Date.parse('2026-10-22T20:40:00Z')));
  assert.ok(C.bzTrend(rows).southMin <= 5, 'katko katkaisee');
  assert.equal(C.bzTrend([]), null);
});

test('bzHint: trendi, uusimmat rivit ja tuoreus (rajat poistettu 15.11.)', () => {
  const rows = bzRows(Array(30).fill(-8));
  const last = rows[rows.length - 1].t.getTime();
  const h = C.bzHint(rows, last + MIN);
  assert.equal(h.fresh, true); assert.equal(h.trend.mean, -8); assert.ok(h.btRow);
  assert.equal('show' in h, false); assert.equal(C.BZ.hint, undefined);
  assert.equal(C.bzHint(rows, last + (C.BZ.staleMin + 1) * MIN).fresh, false, 'vanha data');
});

/* ── Hilan geometria (2026-10-23): arvo hilapisteessä, väli rajoista ── */
test('gridGeom: väli rajoista (ei metan pyöristetystä dlat-kentästä), viimeinen piste = lat1', () => {
  // HARMONIE-tuuli keskitetyn harvennuksen jälkeen: 207 pistettä 55-73,5 N; meta dlat pyöristettynä.
  const g = C.gridGeom({lat0: 55, lat1: 73.5, lon0: -1, lon1: 35, nlat: 207, nlon: 401, dlat: 0.09, dlon: 0.09});
  near(g.lat0 + (g.nlat - 1) * g.dlat, 73.5, 1e-9, 'viimeinen rivi');
  near(g.lon0 + (g.nlon - 1) * g.dlon, 35, 1e-9, 'viimeinen sarake');
});

test('sampleGridField: tunnettu arvo tunnetussa hilapisteessä, myös viimeisellä rivillä', () => {
  // 5 x 4 hila, arvo = rivi*10 + sarake (%), väli "pyöristetty" metassa.
  const nlat = 5, nlon = 4, vals = [];
  for(let i = 0; i < nlat; i++) for(let j = 0; j < nlon; j++) vals.push(i*10 + j);
  const g = C.buildCloudGridFull({lat0: 60, lat1: 61, lon0: 20, lon1: 21.5, nlat, nlon, dlat: 0.2501, dlon: 0.5001,
    times: [Date.parse('2026-10-23T00:00:00Z')], vals});
  const at = (lat, lon) => C.sampleGridField(g, i => ({data: g.steps.get(i)}), 'vals', lat, lon, new Date('2026-10-23T00:00:00Z')) * 100;
  near(at(60.5, 20.5), 21, 1e-6, 'piste (2,1)');
  near(at(61, 21.5), 43, 1e-6, 'viimeinen piste (4,3) = lat1/lon1');
  near(at(60, 20), 0, 1e-6, 'ensimmäinen piste');
  assert.equal(C.sampleGridField(g, i => ({data: g.steps.get(i)}), 'vals', 61.01, 21, new Date('2026-10-23T00:00:00Z')), null, 'rajan ulkopuolella ei dataa');
});

// ── Päätös 34 (7.11.2026): sanaluokat, pilvikäyrä, Kp-kyllästyminen; päätös 36: ruudun apufunktiot ──
test('sanaluokat: Heikko 0–14, Kohtalainen 15–39, Hyvä >= 40', () => {
  assert.equal(C.visClass(0), 'weak'); assert.equal(C.visClass(14), 'weak'); assert.equal(C.visClass(15), 'mid');
  assert.equal(C.visClass(39), 'mid'); assert.equal(C.visClass(40), 'good'); assert.equal(C.visClass(null), null);
  assert.equal(C.NIGHT_CFG.goodMin, C.VIS_CLASSES.good);
});
test('pilvisyyden läpäisykäyrä: lähtöarvot ja välit', () => {
  for(const [x, y] of [[0, 1], [30, 0.9], [80, 0.1], [90, 0.02], [100, 0]]) assert.ok(Math.abs(C.cloudTransmit(x) - y) < 1e-9, x);
  assert.ok(Math.abs(C.cloudTransmit(15) - 0.95) < 1e-9); assert.ok(Math.abs(C.cloudTransmit(55) - 0.5) < 1e-9);
  assert.equal(C.cloudTransmit(null), null);
});
test('Kp-kyllästyminen: Rovaniemi Kp 3,0; etelämpänä korkeampi, pohjoisempana matalampi', () => {
  const m = lat => C.magLat(lat, 25.7);
  assert.ok(Math.abs(C.kpSaturation(m(66.5)) - 3.0) < 1e-9);
  assert.ok(C.kpSaturation(m(64)) > 3.0 && C.kpSaturation(m(69)) < 3.0);
  const p = C.kpVisibility(6, m(66.5)).p;
  assert.equal(C.kpVisibility(3, m(66.5)).p, p, 'Kp yli kyllästymisen ei nosta arviota');
  assert.ok(p > 80 && p < 86);
});
test('ruudun aikavyöhyke ja yön tunniste (klo 15–07)', () => {
  assert.equal(C.cellTimeZone(66.5, 25.7), 'Europe/Helsinki'); assert.equal(C.cellTimeZone(60.2, 24.9), 'Europe/Helsinki');
  assert.equal(C.cellTimeZone(67.85, 20.2), 'Europe/Stockholm'); assert.equal(C.cellTimeZone(69.65, 18.95), 'Europe/Stockholm');
  assert.equal(C.cellTimeZone(68.97, 33.1), 'Europe/Moscow'); assert.equal(C.cellTimeZone(59.4, 24.7), 'Europe/Tallinn');
  assert.equal(C.cellTimeZone(69.05, 20.79), 'Europe/Helsinki');   // Kilpisjärvi
  const tz = 'Europe/Helsinki';
  assert.equal(C.alertNightKey(new Date('2026-11-10T14:00:00Z'), tz), '2026-11-10');   // klo 16
  assert.equal(C.alertNightKey(new Date('2026-11-11T03:00:00Z'), tz), '2026-11-10');   // klo 05
  assert.equal(C.alertNightKey(new Date('2026-11-11T08:00:00Z'), tz), null);           // klo 10
});
test('ruudun pilvisyys: 25. persentiili hilapisteistä, NaN ohitetaan', () => {
  const g = {lat0: 66, lat1: 67, lon0: 25, lon1: 26, nlat: 11, nlon: 11, dlat: 0.1, dlon: 0.1,
    times: [new Date(0), new Date(3600e3)], steps: new Map()};
  const v = new Float32Array(121).map((_, k) => (k % 11) / 10);   // pituusasteen mukaan 0..100 %
  v[0] = NaN;
  g.steps.set(0, {vals: v}); g.steps.set(1, {vals: v});
  const cell = C.alertCell(66.2, 25.2), pts = C.cellGridPoints(g, cell);
  assert.ok(pts.length > 0);
  const p25 = C.cellCloudPct(g, pts, new Date(1800e3));
  assert.ok(p25 >= 20 && p25 <= 30, String(p25));
  assert.equal(C.cellCloudPct(g, [], new Date(0)), null);
  assert.equal(C.percentile([1, 2, 3, 4], 0.5), 2.5);
});
test('kysely: Nyt/Tulossa 90 min – 15 h, ei vastattuun; päätös 58: uudelleen ikkunan sisällä, X ei estä', () => {
  const s = Date.parse('2026-11-10T19:00:00Z');
  const it = {type: 'now', sentAt: new Date(s).toISOString()};
  assert.equal(C.alertSurveyDue(it, s + 60 * 60e3), false);
  assert.equal(C.alertSurveyDue(it, s + 91 * 60e3), true);
  assert.equal(C.alertSurveyDue(it, s + 16 * 3600e3), false);
  assert.equal(C.alertSurveyDue({...it, asked: true}, s + 91 * 60e3), true, 'palaa raporttiin ikkunan sisällä');
  assert.equal(C.alertSurveyDue({...it, asked: true, answer: 'skipped'}, s + 91 * 60e3), true, 'X ei estä');
  for(const a of ['seen', 'notSeen', 'ei_katsonut']) assert.equal(C.alertSurveyDue({...it, answer: a}, s + 91 * 60e3), false, a);
  assert.equal(C.alertSurveyDue({...it, answer: 'skipped'}, s + 15 * 3600e3), false, 'ikkunan jälkeen ei');
  // X:n ohitus lähetetään vasta ikkunan jälkeen (yksi vastaus hälytystä kohti Workerissa)
  assert.equal(C.alertSkipSendable({...it, answer: 'skipped'}, s + 14 * 3600e3), false);
  assert.equal(C.alertSkipSendable({...it, answer: 'skipped'}, s + 15 * 3600e3), true);
  assert.equal(C.alertSkipSendable({...it, answer: 'seen'}, s + 16 * 3600e3), false);
  const d = new Date(2026, 10, 10, 16, 5), tn = {type: 'tonight', sentAt: d.toISOString()};
  assert.equal(C.alertSurveyDue(tn, new Date(2026, 10, 10, 22, 0).getTime()), false);
  assert.equal(C.alertSurveyDue({...it, type: 'coming'}, s + 91 * 60e3), true);
});
test('napautus: kysely vain sääntöjen mukaan, pakotuslippu ohittaa aikaikkunan ja aiemman kysymisen', () => {
  const s = Date.parse('2026-11-10T19:00:00Z');
  const it = {type: 'now', sentAt: new Date(s).toISOString()};
  assert.equal(C.alertSurveyOnTap(it, s + 10 * 60e3), false);          // ennen aikaikkunaa: ei kyselyä
  assert.equal(C.alertSurveyOnTap(it, s + 91 * 60e3), true);
  assert.equal(C.alertSurveyOnTap(it, s + 10 * 60e3, true), true);     // pakotus
  assert.equal(C.alertSurveyOnTap({...it, asked: true, answer: 'seen'}, s, true), true);
  assert.equal(C.alertSurveyOnTap(null, s, true), false);
  const co = {type: 'coming', sentAt: new Date(s).toISOString()};
  assert.equal(C.alertSurveyOnTap(co, s + 30 * 60e3), false);
  assert.equal(C.alertSurveyOnTap(co, s + 30 * 60e3, true), true);
});

// Julkaisutarkistus 2, kohta 4.8 (21.11.2026): OVATIONin oma havaintoaika ratkaisee, kelpaako data nykyhetkeksi.
test('OVATION: tyhjä = virhe, ilman havaintoaikaa tai yli 60 min vanha = ei tuore', () => {
  const C = AuroraCore;
  assert.throws(() => C.parseOvation({coordinates: []}), /tyhjä/);
  const raw = t => ({'Observation Time': t, 'Forecast Time': '2026-11-21T20:40:00Z', coordinates: [[20, 69, 30]]});
  const now = new Date('2026-11-21T20:00:00Z');
  const ok = C.parseOvation(raw('2026-11-21T19:55:00Z'));
  assert.equal(ok.grid[(69 + 90) * 360 + 20], 30);
  assert.ok(C.ovationFresh(ok, now));
  assert.ok(C.ovationFresh(C.parseOvation(raw('2026-11-21T19:00:00Z')), now), 'tasan 60 min kelpaa');
  assert.ok(!C.ovationFresh(C.parseOvation(raw('2026-11-21T18:59:00Z')), now), 'yli 60 min ei');
  const noTime = C.parseOvation({coordinates: [[20, 69, 30]]});
  assert.equal(noTime.time, null);
  assert.ok(!C.ovationFresh(noTime, now), 'ei havaintoaikaa = ei tuore (ennen Date.now())');
  assert.ok(!C.ovationFresh(null, now));
});

// Korjaus 22.11.2026: Nyt-välilehden Kp-arvio vain tuoreesta oikeasta Kp-datasta, ei oletusta (ennen Kp 2).
test('kpNowFresh: reaaliaikainen, tuore mitattu, ennusteen kuluva jakso; vanha tai puuttuva = null', () => {
  const C = AuroraCore, now = Date.parse('2026-11-21T20:10:00Z'), d = s => new Date(s);
  assert.equal(C.kpNowFresh(null, now), null);
  assert.equal(C.kpNowFresh({rt: [], obsRows: [], obs: null, forecast: []}, now), null, 'ei dataa = null, ei oletusta');
  const rt = [{t: d('2026-11-21T20:05:00Z'), kp: 3.33}];
  assert.deepEqual(C.kpNowFresh({rt, obs: null, forecast: []}, now), {kp: 3.33, src: 'rt'});
  // Reaaliaikainen vanha (40 min) -> mitattu edellinen jakso 15-18 UTC kelpaa
  const old = [{t: d('2026-11-21T19:30:00Z'), kp: 5}];
  assert.deepEqual(C.kpNowFresh({rt: old, obs: {t: d('2026-11-21T15:00:00Z'), kp: 2.67}, forecast: []}, now), {kp: 2.67, src: 'obs'});
  // Mitattu jakso kuuden tunnin takaa ei kelpaa; ennusteen kuluva jakso (18-21 UTC) kelpaa
  const obsOld = {t: d('2026-11-21T09:00:00Z'), kp: 2};
  assert.equal(C.kpNowFresh({rt: old, obs: obsOld, forecast: []}, now), null);
  assert.deepEqual(C.kpNowFresh({rt: old, obs: obsOld, forecast: [{t: d('2026-11-21T18:00:00Z'), kp: 4}]}, now), {kp: 4, src: 'forecast'});
  // Ennuste, joka ei kata nykyhetkeä, ei kelpaa
  assert.equal(C.kpNowFresh({rt: [], obs: null, forecast: [{t: d('2026-11-20T18:00:00Z'), kp: 4}]}, now), null);
});

/* ── Päätös 102: kuun vaihekuvake ja vuorokauden nousu/lasku ── */
test('moonLitPath: uusikuu tyhjä, täysikuu full, puolikas puoliympyrä oikealla/vasemmalla', () => {
  assert.equal(C.moonLitPath(0, true), '');
  assert.equal(C.moonLitPath(1, false), 'full');
  // Kasvava puolikas: ulkokaari oikealta (sweep 1), terminaattori suora (rx 0).
  assert.equal(C.moonLitPath(0.5, true), 'M0,-7A7,7 0 0 1 0,7A0,7 0 0 1 0,-7Z');
  assert.equal(C.moonLitPath(0.5, false), 'M0,-7A7,7 0 0 0 0,7A0,7 0 0 0 0,-7Z');
});
test('moonLitPath: valaistu pinta-ala kasvaa osuuden mukana ja on oikealla puolella kasvavassa', () => {
  // Pinta-ala ruudukolla: piste valaistu, jos se on ulkokaaren ja terminaattorin välissä (sama geometria kuin polku).
  const area = (k, wax) => {
    let lit = 0, sx = 0, n = 0;
    const rx = Math.abs(1 - 2*k) * 7;
    for(let x = -7; x <= 7; x += 0.05) for(let y = -7; y <= 7; y += 0.05){
      if(x*x + y*y > 49) continue;
      n++;
      const xs = wax ? x : -x, tx = rx * Math.sqrt(Math.max(0, 1 - y*y/49));
      const on = k < 0.5 ? xs > tx : xs > -tx;
      if(on){ lit++; sx += x; }
    }
    return {f: lit / n, side: Math.sign(sx)};
  };
  for(const k of [0.1, 0.3, 0.5, 0.7, 0.9]){
    const a = area(k, true), b = area(k, false);
    assert.ok(Math.abs(a.f - k) < 0.02, k + ': ' + a.f);
    assert.equal(a.side, 1); assert.equal(b.side, -1);
    assert.match(C.moonLitPath(k, true), /^M0,-7A7,7 0 0 1 0,7A[\d.]+,7 0 0 [01] 0,-7Z$/);
  }
  // Sirppi (alle puolet): terminaattori kaartuu valaistulle puolelle (sweep 0 kasvavassa), kupera yli puolen (1).
  assert.match(C.moonLitPath(0.2, true), / 0 0 0 0,-7Z$/);
  assert.match(C.moonLitPath(0.8, true), / 0 0 1 0,-7Z$/);
});
test('moonDay: nousu ja lasku 24 h:n jaksolta yön keskikohdasta, puuttuva = null', () => {
  const s = new Date('2026-12-01T14:00:00Z'), e = new Date('2026-12-02T06:00:00Z');
  const m = C.moonDay(65.0, 25.5, s, e);
  const mid = (s.getTime() + e.getTime()) / 2;
  for(const k of ['rise', 'set']) if(m[k]) assert.ok(Math.abs(m[k].getTime() - mid) <= 12*3600e3);
  assert.ok(m.rise || m.set || m.upAll !== undefined);
  // Napapiirin pohjoispuolella kuu voi olla koko vuorokauden ylhäällä tai alhaalla -> ei nousua eikä laskua.
  let none = 0;
  for(let d = 0; d < 30; d++){
    const a = new Date(Date.UTC(2026, 11, 1 + d, 14)), b = new Date(a.getTime() + 16*3600e3);
    const r = C.moonDay(78.2, 15.6, a, b);   // Longyearbyen
    if(!r.rise && !r.set) none++;
  }
  assert.ok(none > 0, 'Huippuvuorilla pitäisi olla vuorokausia ilman nousua ja laskua');
});
