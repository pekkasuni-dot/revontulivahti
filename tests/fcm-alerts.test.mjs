// Hälytykset ruututasolla (päätökset 34, 36 ja 42): Nyt, Tulossa, tiheysraja 2 h, pimeys, mallienemmistö, sääraportti.
// Päätös 42 (11.11.2026): Tänä yönä -hälytys poistettu, sama ilmoitus Nyt ja Tulossa.
// Päätös 48 (12.11.2026): IL editoitu Nyt-hälytyksen 4. malliksi, 2/4 riittää; Tulossa 3 mallia.
import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../aurora-core.js';
import T from '../alert-texts.js';
import F from '../alerts/fcm-alerts.js';
import CM from '../alerts/cloud-models.js';

const ROV = C.alertCell(66.5, 25.7);
const cell = {...ROV, tz: C.cellTimeZone(ROV.center.lat, ROV.center.lon), mlat: C.magLat(ROV.center.lat, ROV.center.lon)};
// Hila ruudun ympärille: arvo f(stepIndex) kaikissa pisteissä, tunnin askeleet alkaen t0.
function grid(t0, n, f){
  const g = {lat0: 65, lat1: 68, lon0: 24, lon1: 28, nlat: 61, nlon: 81, dlat: 0.05, dlon: 0.05,
    times: Array.from({length: n}, (_, i) => new Date(t0 + i * 3600e3)), steps: new Map(), run: new Date(t0)};
  for(let i = 0; i < n; i++) g.steps.set(i, {vals: new Float32Array(g.nlat * g.nlon).fill(f(i) / 100)});
  return g;
}
function ovation(p){ const g = new Float32Array(181 * 360); for(let la = 60; la <= 75; la++) for(let lo = 0; lo < 360; lo++) g[(la + 90) * 360 + lo] = p; return {grid: g}; }
const mag = (now, bz, bt) => Array.from({length: 60}, (_, k) => ({t: new Date(now - (59 - k) * 60e3), bz, bt}));
const kp = (now, v) => ({rt: [{t: new Date(now - 60e3), kp: v}], obsRows: [], obs: null,
  forecast: Array.from({length: 12}, (_, k) => ({t: new Date(Math.floor(now / 10800e3) * 10800e3 + k * 10800e3), kp: v}))});
const NIGHT = Date.parse('2026-11-10T20:00:00Z');   // Rovaniemi klo 22, pimeää
const data = (now, opt = {}) => {
  const t0 = Math.floor(now / 3600e3) * 3600e3 - 3600e3;
  const clear = grid(t0, 24, () => 0), cloudy = grid(t0, 24, () => 100);
  return {ovation: ovation(opt.p ?? 60), mag: mag(now, opt.bz ?? 2, opt.bt ?? 4), kp: kp(now, opt.kp ?? 3),
    grids: opt.grids || {harmonie: clear, icon_eu: clear, ecmwf: clear, edited: null}, clear, cloudy};
};

test('mallienemmistö: puolet saatavilla olevista, pyöristys ylös; puuttuva ei ole nolla', () => {
  assert.deepEqual(F.majority({a: 50, b: 30, c: null}), {ok: true, avail: 2, need: 1, value: 50, count: 1});
  assert.equal(F.majority({a: 45, b: 41, c: 39, d: 10}).ok, true);
  assert.equal(F.majority({a: 45, b: 41, c: 39, d: 10}).value, 41);
  assert.equal(F.majority({a: 45, b: 30, c: 20}).ok, false);
  assert.equal(F.majority({a: null}).avail, 0);
});

test('Nyt: lähtee pimeällä; tiheysraja 2 h ruutua kohti (ei alle 2 h, uudelleen 2 h jälkeen)', () => {
  const nowOf = r => r.alerts.filter(a => a.type === 'now');
  let r = F.evaluateCells(C, data(NIGHT), [cell], {}, new Date(NIGHT));
  assert.equal(nowOf(r).length, 1); assert.equal(nowOf(r)[0].pct, 60);
  const t1 = NIGHT + 115 * 60e3;   // 1 h 55 min
  r = F.evaluateCells(C, data(t1), [cell], r.state, new Date(t1));
  assert.equal(r.alerts.length, 0, 'alle 2 h: ei lähde');
  const t2 = NIGHT + 120 * 60e3;   // 2 h
  r = F.evaluateCells(C, data(t2), [cell], r.state, new Date(t2));
  assert.equal(nowOf(r).length, 1, '2 h jälkeen lähtee');
});

test('sääraportti: näkyvyys, arvioitu aika, pilvisyys, mallit ok/avail, Bz, Bt, Kp', () => {
  const d = data(NIGHT, {bz: -3, bt: 7, kp: 4});
  d.grids.ecmwf = null;   // 2 mallia saatavilla -> nimittäjä 2
  const [a] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  assert.deepEqual(a.report, {pct: 60, pcc: Math.round(C.calNow(60)), at: new Date(NIGHT).toISOString(), trig: 'now', cloud: 0, ok: 2, avail: 2, bz: -3, bzm: -3, south: 59, bt: 7, kp: 4, lv: 'v'});   // 21.11.: south myös Nyt-hälytykseen
});

test('päätös 63: raportin bzm = 10 min liukuva keskiarvo (Bz-ehdon luku), bz = viimeisin minuuttiarvo', () => {
  const d = data(NIGHT, {bz: -3, bt: 7, kp: 4});
  // Viimeiset 10 min: 9 x -3 ja viimeisin -0,4 -> keskiarvo -2,74 -> 1 desimaali -2,7; minuuttiarvo -0,4
  d.mag[d.mag.length - 1] = {...d.mag[d.mag.length - 1], bz: -0.4};
  const [a] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(a.report.bz, -0.4);
  assert.equal(a.report.bzm, Math.round(C.bzTrend(d.mag).mean * 10) / 10);
  assert.equal(a.report.bzm, -2.7);
  // Vanha Bz-data (ei tuoretta) -> kumpaakaan ei lähetetä
  const old = data(NIGHT, {bz: -3}); old.mag = old.mag.map(r => ({...r, t: new Date(r.t.getTime() - 3 * 3600e3)}));
  const [b] = F.evaluateCells(C, old, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(b.report.bzm, null); assert.equal(b.report.bz, null); assert.equal(b.report.south, null);
});

test('vanha tila (päätös 36: sent, tonight) siirtyy: viimeisin lähetys = tiheysrajan alku', () => {
  const nk = C.alertNightKey(new Date(NIGHT), cell.tz);
  const prev = {[cell.key]: {night: nk, sent: {now: new Date(NIGHT - 30 * 60e3).toISOString(), tonight: 'x'}, tonight: nk}};
  const r = F.evaluateCells(C, data(NIGHT), [cell], prev, new Date(NIGHT));
  assert.equal(r.alerts.length, 0, 'Nyt lähti 30 min sitten -> ei');
  assert.equal(r.state[cell.key].sent, undefined); assert.equal(r.state[cell.key].tonight, undefined);
  // Päätös 56: vanha lähetys (al1 tavoitti kaikki) -> Varma-luokan aika, estää kaikki luokat 2 h
  assert.equal(r.state[cell.key].last, undefined);
  // Päätös 117: s.lv -> s.lt (molemmat tyypit) + s.la
  assert.equal(r.state[cell.key].lv, undefined);
  assert.equal(r.state[cell.key].lt.now.v, new Date(NIGHT - 30 * 60e3).toISOString());
  assert.equal(r.state[cell.key].lt.bz.v, new Date(NIGHT - 30 * 60e3).toISOString());
  assert.equal(r.state[cell.key].la, new Date(NIGHT - 30 * 60e3).toISOString());
});

test('Nyt: ei päivällä eikä hämärässä (aurinko yli −6°), ei kun 2/3 mallia pilvessä', () => {
  const day = Date.parse('2026-11-10T10:00:00Z');
  assert.equal(F.evaluateCells(C, data(day), [cell], {}, new Date(day)).alerts.length, 0);
  const d = data(NIGHT); d.grids = {harmonie: d.clear, icon_eu: d.cloudy, ecmwf: d.cloudy, edited: null};
  const nowN = dd => F.evaluateCells(C, dd, [cell], {}, new Date(NIGHT)).alerts.filter(a => a.type === 'now').length;
  assert.equal(nowN(d), 0);
  d.grids.icon_eu = d.clear;   // 2/3 selkeää -> lähtee
  assert.equal(nowN(d), 1);
});

test('Tulossa: Bz-siirtymä laukaisee, lähtee kun näkyvyys 30–60 min päästä >= 40 %, kerran siirtymää kohti, 2 h raja', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3;
  // Pilvet: nyt 100 %, tunnin päästä 0 % -> Nyt ei lähde, ennuste +60 min lähtee.
  const g = grid(t0 - 3600e3, 24, i => i <= 1 ? 100 : 0);
  const prev = {[cell.key]: {coming: {on: false}}};
  const d = data(now, {bz: -8, bt: 10, kp: 3, grids: {harmonie: g, icon_eu: g, ecmwf: g, edited: null}});
  let r = F.evaluateCells(C, d, [cell], prev, new Date(now));
  assert.deepEqual(r.alerts.map(a => a.type), ['coming']);
  assert.ok(r.alerts[0].pct >= 40);
  assert.ok(Date.parse(r.alerts[0].report.at) > now, 'arvioitu aika tulevaisuudessa');
  // Päätös 177: raportissa myös kalibroitu luku; lähetyspäätös ja pct ennallaan (NOAA:n asteikko).
  assert.ok(r.alerts[0].report.pcc >= r.alerts[0].report.pct, 'kalibroitu >= NOAA:n asteikko');
  r = F.evaluateCells(C, d, [cell], r.state, new Date(now + 900e3));
  assert.equal(r.alerts.length, 0, 'siirtymä käytetty');
  // Ilman siirtymää (saman yön edellinen tila tuntematon) ei lähde
  const nk = C.alertNightKey(new Date(now), cell.tz);
  assert.equal(F.evaluateCells(C, d, [cell], {[cell.key]: {night: nk}}, new Date(now)).alerts.filter(a => a.type === 'coming').length, 0);
  // Päätös 118: uuden yön ensimmäinen ajo, Bz jo etelässä -> siirtymä (tila nollattu pois päältä)
  assert.equal(F.evaluateCells(C, d, [cell], {}, new Date(now)).alerts.filter(a => a.type === 'coming').length, 1);
  // Hälytys samaan ruutuun alle 2 h sitten -> Tulossa ei lähde
  const prev2 = {[cell.key]: {coming: {on: false}, last: new Date(now - 600e3).toISOString()}};
  assert.equal(F.evaluateCells(C, d, [cell], prev2, new Date(now)).alerts.length, 0);
});

test('Tänä yönä -hälytystä ei enää lähetetä (päätös 42), klo 16 illalla ei hälytystä ennen pimeää', () => {
  const at = Date.parse('2026-11-10T14:05:00Z');   // Helsinki klo 16.05 (ennen: Tänä yönä -arvioinnin alku)
  const d = data(at, {kp: 4}); d.grids.edited = d.clear;
  const r = F.evaluateCells(C, d, [cell], {}, new Date(at));
  assert.equal(r.alerts.filter(a => a.type === 'tonight').length, 0);
  assert.deepEqual(F.TYPES, ['now', 'coming']);
});

test('alue: ruudut ja aikavyöhykkeet', () => {
  const cells = F.regionCells(C);
  assert.equal(cells.length, 28 * 36);
  assert.equal(cells.find(c => c.key === ROV.key).tz, 'Europe/Helsinki');
});

test('tekstit: Nyt ja Bz (fi/en/zh), päätös 52: ei numeroita; 18.11.: Bz-otsikkoon "pian", ei "Nyt tai pian"', () => {
  const a = {type: 'now', cell, night: '2026-11-10', pct: 62, ok: 2, avail: 3, kp: [2.7, 2.7], best: null};
  const fi = F.alertTexts(T, a, 'fi'), en = F.alertTexts(T, a, 'en'), zh = F.alertTexts(T, a, 'zh-Hans');
  for(const x of [fi, en, zh]) assert.doesNotMatch(x.title + x.body, /\d/, 'ei numeroita: ' + x.title);
  assert.equal(fi.title, 'Revontulia voi näkyä alueellasi');
  assert.equal(fi.body, 'Avaa revontuliraportti napauttamalla.');
  assert.equal(en.body, 'Tap to open the aurora report.');
  assert.equal(F.alertTexts(T, {...a, type: 'coming'}, 'fi').title, 'Revontulia voi näkyä alueellasi pian');
  assert.equal(F.alertTexts(T, {...a, type: 'coming'}, 'en').title, 'The aurora may be visible in your area soon');
  for(const l of ['fi', 'en', 'zh', 'es', 'fr']){
    const c = F.alertTexts(T, {...a, type: 'coming'}, l), n = F.alertTexts(T, a, l);
    assert.equal(c.body, n.body, l); assert.notEqual(c.title, n.title, l);
    assert.doesNotMatch(n.body, /Nyt tai pian|Now or soon|现在或稍后/, l);
  }
  assert.doesNotMatch(fi.title + fi.body, /Bz|Tänä yönä/);
  assert.equal(F.alertTexts(T, a, 'es').title, 'Las auroras podrían verse en tu zona');   // 26.11.2026: es/fr omina
  assert.equal(F.alertTexts(T, {...a, type: 'coming'}, 'fr').title, 'Des aurores pourraient bientôt être visibles dans votre zone');
  assert.equal(F.alertTexts(T, a, 'de').title, en.title, 'tuntematon -> en');
  assert.equal(F.alertId(a), 'now-' + cell.key + '-2026-11-10');
});

test('esitarkistus: päivällä ei ajoa, illalla ja yöllä ajo (vain pimeys, päätös 42)', () => {
  const cells = F.regionCells(C);
  assert.equal(F.runNeed(C, cells, {}, new Date('2026-11-07T10:00:00Z')).run, false);
  assert.ok(F.runNeed(C, cells, {}, new Date('2026-11-07T23:00:00Z')).dark > 900);
  assert.equal(F.runNeed(C, cells, {}, new Date('2026-11-07T23:00:00Z')).tonight, 0);
  assert.equal(F.runNeed(C, cells.filter(c => c.center.lat > 67), {}, new Date('2026-06-21T22:00:00Z')).run, false);   // juhannus Lapissa
});

test('päätös 48: Nyt arvioi 4 mallia (IL mukana); IL:n ikäraja 6 h', () => {
  assert.deepEqual(F.FCM_ALERT_CFG.models.now, ['harmonie', 'icon_eu', 'ecmwf', 'edited']);
  assert.equal(F.FCM_ALERT_CFG.models.coming, undefined, 'päätös 49 täsmennys: Bz käyttää models.now');
  assert.equal(F.FCM_ALERT_CFG.maxAgeH.edited, 6);
  assert.equal(F.needModels(4), 2); assert.equal(F.needModels(3), 2);
});

test('päätös 48: 4 mallia, tasapeli 2/4 riittää; luku = toiseksi suurin malliarvo', () => {
  const d = data(NIGHT), t0 = Math.floor(NIGHT / 3600e3) * 3600e3 - 3600e3, mid = grid(t0, 24, () => 30);
  d.grids = {harmonie: d.clear, icon_eu: mid, ecmwf: d.cloudy, edited: d.cloudy};
  const vMid = F.cellVis(C, d.grids, (m, c) => C.cellGridPoints(d.grids[m], c), cell, 60, new Date(NIGHT), ['icon_eu']).icon_eu;
  assert.ok(vMid >= 40 && vMid < 60, 'välipilvisyys antaa 40..60 % (' + vMid + ')');
  const [a] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(a.type, 'now'); assert.equal(a.ok, 2); assert.equal(a.avail, 4);
  assert.equal(a.pct, vMid, 'toiseksi suurin');
  assert.equal(a.report.avail, 4);
  d.grids.icon_eu = d.cloudy;   // 1/4 -> ei
  assert.equal(F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts.length, 0);
});

test('päätös 48: IL puuttuu (alueen ulkopuolella tai vanha) -> 3 mallia, 2/3', () => {
  const d = data(NIGHT); d.grids = {harmonie: d.clear, icon_eu: d.clear, ecmwf: d.cloudy, edited: null};
  const [a] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(a.ok, 2); assert.equal(a.avail, 3);
  // IL:n hila ei kata ruutua (länsi, < 4 °E): kaikki pisteet NaN -> ei saatavilla
  const t0 = Math.floor(NIGHT / 3600e3) * 3600e3 - 3600e3, nan = grid(t0, 24, () => NaN);
  d.grids.edited = nan;
  const [b] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(b.avail, 3, 'IL NaN ei ole nolla');
  // IL vanhentunut: gridFresh hylkää yli 6 h vanhan ajon (alert-fcm.mjs asettaa hilan nulliksi)
  const old = grid(t0, 24, () => 0); old.run = new Date(NIGHT - 7 * 3600e3);
  assert.equal(CM.gridFresh(old, new Date(NIGHT), F.FCM_ALERT_CFG.maxAgeH.edited).ok, false);
  old.run = new Date(NIGHT - 5 * 3600e3);
  assert.equal(CM.gridFresh(old, new Date(NIGHT), F.FCM_ALERT_CFG.maxAgeH.edited).ok, true);
});

test('päätös 48: IL-erot lokiin (IL:n tulos poikkeaa 3 mallin enemmistöstä), myös ilman hälytystä', () => {
  const d = data(NIGHT); d.grids = {harmonie: d.clear, icon_eu: d.clear, ecmwf: d.clear, edited: d.cloudy};
  let r = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT));
  assert.equal(r.alerts.length, 1);
  assert.equal(r.ilDiff.length, 1);
  assert.deepEqual({cell: r.ilDiff[0].cell, il: r.ilDiff[0].il, ilCloud: r.ilDiff[0].ilCloud, ok3: r.ilDiff[0].ok3, ok4: r.ilDiff[0].ok4, count: r.ilDiff[0].count},
    {cell: cell.key, il: 0, ilCloud: 100, ok3: true, ok4: true, count: 3});
  // IL ainoa selkeä: 3 mallia ei, 4 mallia 1/4 ei -> ero kirjataan, ei hälytystä
  d.grids = {harmonie: d.cloudy, icon_eu: d.cloudy, ecmwf: d.cloudy, edited: d.clear};
  r = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT));
  assert.equal(r.alerts.length, 0); assert.equal(r.ilDiff.length, 1); assert.equal(r.ilDiff[0].ok3, false);
  // Samaa mieltä -> ei kirjausta; IL puuttuu -> ei kirjausta
  d.grids.edited = d.cloudy;
  assert.equal(F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).ilDiff.length, 0);
  d.grids.edited = null;
  assert.equal(F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).ilDiff.length, 0);
});

test('päätös 49 täsmennys: Bz arvioi 4 mallia (IL mukana), 2/4 riittää', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3 - 3600e3;
  const later = grid(t0, 24, i => i <= 1 ? 100 : 0), cl = grid(t0, 24, () => 100);   // nyt pilvessä, +60 min selkeää
  const prev = () => ({[cell.key]: {night: C.alertNightKey(new Date(now), cell.tz), coming: {on: false, armed: null}}});
  const run = grids => F.evaluateCells(C, data(now, {bz: -8, bt: 10, kp: 0, grids}), [cell], prev(), new Date(now));
  let r = run({harmonie: later, icon_eu: cl, ecmwf: cl, edited: later});
  assert.equal(r.alerts.filter(a => a.type === 'now').length, 0, 'Nyt pilvessä');
  let c = r.alerts.find(a => a.trig === 'bz');
  assert.ok(c, '2/4 (HARMONIE + IL) riittää'); assert.equal(c.avail, 4); assert.equal(c.ok, 2);
  assert.equal('edited' in c.models, true);
  // IL puuttuu (alueen ulkopuolella / vanha = null) -> 1/3 ei riitä, 2/3 riittää
  assert.equal(run({harmonie: later, icon_eu: cl, ecmwf: cl, edited: null}).alerts.length, 0);
  c = run({harmonie: later, icon_eu: later, ecmwf: cl, edited: null}).alerts[0];
  assert.equal(c.trig, 'bz'); assert.equal(c.avail, 3); assert.equal(c.ok, 2);
  // IL:n hila ei kata ruutua (NaN) -> ei saatavilla
  c = run({harmonie: later, icon_eu: later, ecmwf: cl, edited: grid(t0, 24, () => NaN)}).alerts[0];
  assert.equal(c.avail, 3);
  // 1/4 ei riitä
  assert.equal(run({harmonie: later, icon_eu: cl, ecmwf: cl, edited: cl}).alerts.length, 0);
});

test('päätös 49 täsmennys: pilvikynnys = läpäisykerroin >= 0,40 <=> pilvisyys <= 61,25 % (lineaarinen interpolointi)', () => {
  assert.ok(Math.abs(C.cloudTransmit(61.25) - 0.4) < 1e-12);
  const t0 = Math.floor(NIGHT / 3600e3) * 3600e3 - 3600e3;
  const bzAt = pct => { const g = grid(t0, 24, () => pct), d = data(NIGHT, {p: 8, bz: -8, kp: 0}); d.grids = {harmonie: g, icon_eu: g, ecmwf: g, edited: g};
    return F.evaluateCells(C, d, [cell], {[cell.key]: {coming: {on: false}}}, new Date(NIGHT)).alerts.filter(a => a.trig === 'bz').length; };
  assert.equal(bzAt(61), 1); assert.equal(bzAt(61.5), 0, 'ei pyöristystä kertoimessa');
});

test('päätös 49 täsmennys: seurattavat ruudut lokiin (vain tunnisteet), IL:n ikäraja 6 h', () => {
  assert.deepEqual(F.WATCH_CELLS, ['310_205', '313_205', '318_200', '319_207']);
  const ou = C.alertCell(65.01, 25.47), oc = {...ou, tz: C.cellTimeZone(ou.center.lat, ou.center.lon), mlat: C.magLat(ou.center.lat, ou.center.lon)};
  assert.equal(oc.key, '310_205');
  const t0 = Math.floor(NIGHT / 3600e3) * 3600e3 - 3600e3, g = grid(t0, 24, () => 0);
  g.lat0 = 64; g.lat1 = 67; g.lon0 = 24; g.lon1 = 28;
  const d = data(NIGHT, {kp: 1, grids: {harmonie: g, icon_eu: g, ecmwf: g, edited: null}});
  const w = F.evaluateCells(C, d, [oc], {}, new Date(NIGHT)).diag.watch['310_205'];
  assert.equal(w.dark, true); assert.equal(w.ovation, 60); assert.equal(w.sent, 'now:v');
  assert.deepEqual(Object.keys(w).sort(), ['bzArmed', 'cf', 'cloud', 'cloudRule', 'dark', 'df', 'nc', 'now', 'ovation', 'quiet', 'sent', 'vis']);
  const old = grid(t0, 24, () => 0); old.run = new Date(NIGHT - 6.5 * 3600e3);
  assert.equal(CM.gridFresh(old, new Date(NIGHT), F.FCM_ALERT_CFG.maxAgeH.edited).ok, false, 'IL yli 6 h -> ei saatavilla');
});

// ── Päätös 49: kolme ehtoa (Nyt, Bz, Kp) ──

test('päätös 49: Nyt yksin (Kp alle 2,5, ei Bz-siirtymää) -> trig now', () => {
  const r = F.evaluateCells(C, data(NIGHT, {kp: 1}), [cell], {}, new Date(NIGHT));
  assert.deepEqual(r.alerts.map(a => [a.type, a.trig]), [['now', 'now']]);
  assert.equal(r.alerts[0].report.trig, 'now');
  assert.equal(r.diag.kp, 1); assert.equal(r.diag.dark, 1); assert.equal(r.diag.cloudPass, 1);
});

test('päätös 49: Bz-ehto ilman Kp-ehtoa (Kp 0), pilvisääntö riittää, luku = näkyvyys-% (voi olla alle 40)', () => {
  assert.equal(F.FCM_ALERT_CFG.coming.kpMargin, undefined);
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3, g = grid(t0 - 3600e3, 24, i => i <= 1 ? 100 : 0);
  const d = data(now, {p: 20, bz: -8, bt: 10, kp: 0, grids: {harmonie: g, icon_eu: g, ecmwf: g, edited: null}});
  assert.equal(F.comingTrigger(C, {mag: d.mag}, null, new Date(now)), true, 'ei tarvitse Kp:tä');
  const r = F.evaluateCells(C, d, [cell], {[cell.key]: {coming: {on: false}}}, new Date(now));
  assert.deepEqual(r.alerts.map(a => [a.type, a.trig]), [['coming', 'bz']]);
  assert.equal(r.alerts[0].pct, 20, 'OVATION 20 % × läpäisy 1 × pimeys 1');
  assert.equal(r.alerts[0].ok, 3); assert.equal(r.alerts[0].avail, 3);
  assert.equal(r.diag.bz, true);
  // Pilvessä koko ajan -> Bz ei lähde
  const cl = grid(t0 - 3600e3, 24, () => 100);
  const d2 = data(now, {p: 20, bz: -8, bt: 10, kp: 0, grids: {harmonie: cl, icon_eu: cl, ecmwf: cl, edited: null}});
  assert.equal(F.evaluateCells(C, d2, [cell], {[cell.key]: {coming: {on: false}}}, new Date(now)).alerts.length, 0);
});

test('loki 13.11.: Bz-ehdon osat rajoineen ja Nyt-ehdon paras arvo koko alueelta', () => {
  const ROV2 = C.alertCell(66.5, 26.7), c2 = {...ROV2, tz: C.cellTimeZone(ROV2.center.lat, ROV2.center.lon), mlat: C.magLat(ROV2.center.lat, ROV2.center.lon)};
  const d = data(NIGHT, {bz: -3, bt: 7, kp: 1});
  const r = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT));
  const B = r.diag.bzv;
  assert.equal(B.mean, -3); assert.equal(B.bt, 7); assert.equal(B.fresh, true); assert.ok(B.southMin >= 20);
  assert.deepEqual(B.limits, {bzMax: -1.0, southMin: 15}); assert.deepEqual(B.old, {bzMax: -5, southMin: 20, btMin: 6});
  assert.equal(r.diag.bz, true, '-3 nT 60 min'); assert.equal(r.diag.bzOld, false, 'vanha: -3 > -5');
  assert.deepEqual(r.diag.nowMax, {value: 60, cell: cell.key, count: 3, avail: 3, ovation: 60});
  assert.equal(r.diag.nowNear, 1);
  // Pilvessä: paras arvo 0 %, ei lähellä; tiheysrajan aikanakin arvo kirjataan
  const dc = data(NIGHT, {kp: 1}); dc.grids = {harmonie: dc.cloudy, icon_eu: dc.cloudy, ecmwf: dc.cloudy, edited: null};
  const r2 = F.evaluateCells(C, dc, [cell, c2], {[cell.key]: {lv: {v: new Date(NIGHT - 600e3).toISOString()}}}, new Date(NIGHT));
  assert.equal(r2.diag.nowMax.value, 0); assert.equal(r2.diag.nowNear, 0);
  // 15.11.: Nyt paras -rivin mallimäärä Nyt-rajalla 12 % (ei 40): 15 % kaikissa malleissa -> 3/3
  const r3 = F.evaluateCells(C, data(NIGHT, {p: 15, kp: 1}), [cell], {}, new Date(NIGHT));
  assert.deepEqual([r3.diag.nowMax.value, r3.diag.nowMax.count, r3.diag.nowMax.avail], [15, 3, 3]);
  assert.equal(F.evaluateCells(C, {...d, mag: null}, [cell], {}, new Date(NIGHT)).diag.bzv, null);
});

test('päätös 51: Nyt-raja 12 % (nowMin), oma vakio; pilvisääntö yhä 40 (goodMin)', () => {
  assert.equal(F.FCM_ALERT_CFG.nowMin, 12); assert.equal(F.FCM_ALERT_CFG.goodMin, 40);
  const nowAt = p => F.evaluateCells(C, data(NIGHT, {p, kp: 1}), [cell], {}, new Date(NIGHT)).alerts.filter(a => a.trig === 'now');
  assert.equal(nowAt(11).length, 0, '11 % ei');
  const [a] = nowAt(12);
  assert.ok(a, '12 % lähtee'); assert.equal(a.pct, 12); assert.equal(a.ok, 3);
  // Mallisääntö ennallaan: 1/3 mallia >= 12 ei riitä
  const d = data(NIGHT, {p: 20, kp: 1}); d.grids = {harmonie: d.clear, icon_eu: d.cloudy, ecmwf: d.cloudy, edited: null};
  assert.equal(F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts.length, 0);
});

// ── Päätös 52: Kp-hälytys pois, Bz-ehto −1,2 nT / 15 min ilman Bt:tä ──
const magRows = (now, south, bzS, bzN = 3, bt = 2) => Array.from({length: 90}, (_, k) => ({t: new Date(now - (89 - k) * 60e3), bz: k >= 90 - south ? bzS : bzN, bt}));
const bzData = (now, rows, opt = {}) => { const d = data(now, {p: 8, kp: 0, ...opt}); d.mag = rows; return d; };   // p 8: Herkän OVATION-raja (päätös 116), alle Nyt-rajan 12

test('päätös 52/56: herkin Bz-raja tarkalleen −1,0 nT laukaisee, −0,9 ei; Bt-arvo ei estä', () => {
  assert.deepEqual([F.FCM_ALERT_CFG.coming.bzMax, F.FCM_ALERT_CFG.coming.southMin], [-1.0, 15]);
  assert.equal(F.FCM_ALERT_CFG.coming.btMin, undefined); assert.equal(F.FCM_ALERT_CFG.kp, undefined);
  const trig = (bz, bt) => F.comingTrigger(C, {mag: mag(NIGHT, bz, bt)}, null, new Date(NIGHT));
  assert.equal(trig(-1.0, 1), true, 'Bt 1 nT ei estä'); assert.equal(trig(-0.9, 1), false);
  assert.equal(trig(-1.2, 1), true); assert.equal(trig(-1.1, 1), true, 'ennen −1,2: nyt Herkkä');
  assert.equal(F.comingTriggerOld(C, {mag: mag(NIGHT, -6, 7)}, new Date(NIGHT)), true);
  assert.equal(F.comingTriggerOld(C, {mag: mag(NIGHT, -6, 5)}, new Date(NIGHT)), false, 'vanha: Bt 5 < 6');
});

test('päätös 52: kesto 14 min ei, 15 min laukaisee (Bz etelässä yhtäjaksoisesti)', () => {
  // Haetaan rivimäärät, joilla bzTrend antaa etelässä-ajaksi 14 ja 15 min (10 min liukuva keskiarvo).
  const at = n => C.bzTrend(magRows(NIGHT, n, -8)).southMin;
  const n14 = [...Array(40).keys()].find(n => at(n) === 14), n15 = [...Array(40).keys()].find(n => at(n) === 15);
  assert.ok(n14 != null && n15 != null);
  const trig = n => F.comingTrigger(C, {mag: magRows(NIGHT, n, -8)}, null, new Date(NIGHT));
  assert.equal(trig(n14), false); assert.equal(trig(n15), true);
});

test('päätös 52: Bz-hälytys siirtymästä (−1,5 nT, Bt 2), luku näkyvyys-%; Kp 5 ei laukaise mitään', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3, g = grid(t0 - 3600e3, 24, i => i <= 1 ? 100 : 0);
  const d = bzData(now, mag(now, -1.5, 2), {grids: {harmonie: g, icon_eu: g, ecmwf: g, edited: g}});
  let r = F.evaluateCells(C, d, [cell], {[cell.key]: {coming: {on: false}}}, new Date(now));
  assert.deepEqual(r.alerts.map(a => [a.type, a.trig]), [['coming', 'bz']]);
  assert.equal(r.diag.bzOld, false);
  r = F.evaluateCells(C, d, [cell], r.state, new Date(now + 900e3));
  assert.equal(r.alerts.length, 0, 'ei toistu ilman uutta siirtymää');
  // Kp 5, selkeää, OVATION 5 %, Bz pohjoisessa -> ei Nyt (5 < 12), ei Kp-hälytystä
  const k = data(NIGHT, {p: 5, kp: 5});
  const rk = F.evaluateCells(C, k, [cell], {}, new Date(NIGHT));
  assert.equal(rk.alerts.length, 0); assert.equal(rk.diag.kp, 5); assert.equal('kpOn' in rk.diag, false);
});

test('päätös 52: vanha tila (kpc, sent, tonight) ei hajoa, kpc poistuu', () => {
  const nk = C.alertNightKey(new Date(NIGHT), cell.tz);
  const old = {[cell.key]: {night: nk, kpc: {on: true}, sent: {now: new Date(NIGHT - 3 * 3600e3).toISOString()}, tonight: nk, coming: {on: false, armed: null}}};
  const r = F.evaluateCells(C, data(NIGHT, {kp: 1}), [cell], old, new Date(NIGHT));
  assert.equal(r.state[cell.key].kpc, undefined); assert.equal(r.state[cell.key].sent, undefined);
  assert.deepEqual(r.alerts.map(a => a.trig), ['now']);
  const iso = new Date(NIGHT).toISOString();
  assert.deepEqual(F.migrateCell({kpc: {on: false}, last: iso}), {lt: {now: {v: iso}, bz: {v: iso}}, la: iso});
  assert.deepEqual(F.migrateCell({coming: {on: true, armed: 'y'}}), {coming: {h: {on: true, armed: 'y'}}});
});

// ── Päätös 56: herkkyysluokat, luokittainen tiheysraja ja Bz-siirtymä ──
const lvSeq = (pcts, stepMin = 30) => {   // Nyt-hälytykset peräkkäisissä ajoissa: [[aika, luokka|null]]
  let st = {}; const out = [];
  pcts.forEach((p, k) => { const t = NIGHT + k * stepMin * 60e3;
    const r = F.evaluateCells(C, data(t, {p, kp: 1}), [cell], st, new Date(t)); st = r.state;
    out.push(r.alerts.length ? r.alerts[0].lv : null); });
  return {out, st};
};
test('päätös 56: Nyt lähtee tiukimman ylittyneen luokan aiheeseen; raja täsmälleen', () => {
  const lvAt = p => (F.evaluateCells(C, data(NIGHT, {p, kp: 1}), [cell], {}, new Date(NIGHT)).alerts[0] || {}).lv || null;
  assert.deepEqual([11, 12, 24, 25, 39, 40].map(lvAt), [null, 'h', 'h', 'n', 'n', 'v']);
});
test('päätös 56/117: luokittainen tiheysraja saman tyypin sisällä: h -> v sallittu, v -> h estetty, n -> v sallittu, v -> n estetty', () => {
  // 60 min askel: päätöksen 117 yleinen 60 min väli ei estä, vain luokkasääntö
  assert.deepEqual(lvSeq([15, 45], 60).out, ['h', 'v'], 'h sitten v');
  assert.deepEqual(lvSeq([45, 15], 60).out, ['v', null], 'v sitten h');
  assert.deepEqual(lvSeq([30, 45], 60).out, ['n', 'v'], 'n sitten v');
  assert.deepEqual(lvSeq([45, 30], 60).out, ['v', null], 'v sitten n');
  assert.deepEqual(lvSeq([15, 15, 15, 15, 15]).out, ['h', null, null, null, 'h'], 'sama luokka: 2 h raja');
  assert.deepEqual(lvSeq([15, 30, 45, 45], 60).out, ['h', 'n', 'v', null], 'voimistuminen h -> n -> v');
  // Kaksi luokkaa samassa ruudussa: tila pitää kummankin ajan
  const {st} = lvSeq([15, 45], 60);
  const lt = st[cell.key].lt.now;
  assert.ok(lt.h && lt.v && !lt.n); assert.equal(st[cell.key].lt.bz, undefined); assert.equal(st[cell.key].nc, 1, 'Varma ei kasvata yön laskuria');
  assert.equal(F.levelQuiet(C, st[cell.key], 'h', 'now', NIGHT + 120 * 60e3, 2 * 3600e3), true, 'v estää h:n');
  assert.equal(F.levelQuiet(C, st[cell.key], 'h', 'bz', NIGHT + 120 * 60e3, 2 * 3600e3), false, 'toinen tyyppi ei estä');
  assert.equal(F.levelQuiet(C, {lt: {now: {h: new Date(NIGHT).toISOString()}}}, 'n', 'now', NIGHT + 60e3, 2 * 3600e3), false, 'h ei estä n:ää');
});
// ── Päätös 117 (2.12.2026): 60 min väli kaikkien ilmoitusten kesken, 2 h tyypin sisällä, yökatto 4 ──
test('päätös 117: voimistumisilmoitus aikaisintaan 60 min edellisestä (30 min: ei, 60 min: lähtee)', () => {
  assert.deepEqual(lvSeq([15, 45, 45]).out, ['h', null, 'v'], '30 min askel: v odottaa 60 min');
  assert.deepEqual(lvSeq([15, 30, 30, 45, 45]).out, ['h', null, 'n', null, 'v'], 'h -> n -> v tunnin välein');
  assert.deepEqual([F.FCM_ALERT_CFG.anyGapMin, F.FCM_ALERT_CFG.minGapH], [60, 2]);
  const r = F.evaluateCells(C, data(NIGHT + 1800e3, {p: 45, kp: 1}), [cell], lvSeq([15]).st, new Date(NIGHT + 1800e3));
  assert.equal(r.diag.blocked.gap, 1, 'esto lokiin');
  const iso = new Date(NIGHT).toISOString();
  assert.equal(F.sendBlock(C, {la: iso}, 'v', 'now', NIGHT + 59 * 60e3), 'gap');
  assert.equal(F.sendBlock(C, {la: iso}, 'v', 'now', NIGHT + 60 * 60e3), '');
  assert.equal(F.sendBlock(C, {la: iso, lt: {now: {v: iso}}}, 'h', 'now', NIGHT + 119 * 60e3), 'same');
  assert.equal(F.sendBlock(C, {la: iso, lt: {now: {v: iso}}}, 'h', 'now', NIGHT + 120 * 60e3), '');
});
test('päätös 117: Nyt saa lähteä 60 min Bz-hälytyksen jälkeen (ei 2 h), ei aiemmin; Bz kuluu Nyt-lähetyksestä', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3;
  const later = grid(t0 - 3600e3, 24, i => i <= 1 ? 100 : 0);   // nyt pilvessä, tunnin päästä selkeää
  const G = {harmonie: later, icon_eu: later, ecmwf: later, edited: later};
  let r = F.evaluateCells(C, bzData(now, mag(now, -1.5, 2), {p: 30, grids: G}), [cell], {}, new Date(now));
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'h']]);
  const clear = () => data(0, {}).clear, at = (min, st) => { const t = now + min * 60e3, c = grid(Math.floor(t / 3600e3) * 3600e3 - 3600e3, 24, () => 0);
    return F.evaluateCells(C, bzData(t, mag(t, -1.5, 2), {p: 30, grids: {harmonie: c, icon_eu: c, ecmwf: c, edited: c}}), [cell], st, new Date(t)); };
  const r30 = at(30, r.state);
  assert.equal(r30.alerts.length, 0, 'Nyt 30 min Bz:n jälkeen: ei'); assert.equal(r30.diag.blocked.gap, 1);
  const r60 = at(60, r30.state);
  assert.deepEqual(r60.alerts.map(a => [a.trig, a.lv]), [['now', 'n']], 'Nyt 60 min Bz:n jälkeen lähtee (ennen 2 h)');
  // Saman tyypin 2 h raja säilyy: Nyt n uudelleen 60 min päästä -> ei
  const r120 = at(120, r60.state);
  assert.equal(r120.alerts.length, 0); assert.equal(r120.diag.blocked.same, 1);
});
test('päätös 117: yökatto 4 Herkkä- ja Normaali-lähetystä ruutua kohti yössä; Varma ei kuulu kattoon; nollautuu yön vaihtuessa', () => {
  assert.deepEqual(F.FCM_ALERT_CFG.nightMax, {h: 4, n: 4});
  const EVE = Date.parse('2026-11-10T16:00:00Z');   // Rovaniemi klo 18, pimeää; yö jatkuu klo 07 asti
  let st = {}; const out = [];
  for(let k = 0; k < 13; k++){ const t = EVE + k * 3600e3;
    const r = F.evaluateCells(C, data(t, {p: k === 9 ? 60 : 15, kp: 1}), [cell], st, new Date(t)); st = r.state;
    out.push(r.alerts.length ? r.alerts[0].lv : r.diag.blocked.cap.h ? 'cap-h' : r.diag.blocked.cap.v ? 'cap-v' : null); }
  // h klo 18, 20, 22, 24 = 4 kpl; sen jälkeen katto estää Herkän, mutta Varma (k = 9) lähtee eikä kasvata laskuria
  assert.deepEqual(out, ['h', null, 'h', null, 'h', null, 'h', 'cap-h', 'cap-h', 'v', 'cap-h', 'cap-h', 'cap-h']);
  assert.equal(st[cell.key].nc, 4, 'Varma-lähetystä ei lasketa kattoon');
  // Seuraava yö: laskuri nollautuu
  const t = EVE + 24 * 3600e3, r = F.evaluateCells(C, data(t, {p: 15, kp: 1}), [cell], st, new Date(t));
  assert.equal(r.alerts.length, 1); assert.equal(r.state[cell.key].nc, 1);
  // Neljä Normaali-lähetystä, sen jälkeen Varma lähtee (Nyt) ja Normaali estyy
  const full = {[cell.key]: {night: C.alertNightKey(new Date(NIGHT), cell.tz), nc: 4, coming: {h: {on: false}, n: {on: false}, v: {on: false}}}};
  let rc = F.evaluateCells(C, data(NIGHT, {p: 30, kp: 1}), [cell], full, new Date(NIGHT));
  assert.equal(rc.alerts.length, 0); assert.equal(rc.diag.blocked.cap.n, 1);
  rc = F.evaluateCells(C, data(NIGHT, {p: 45, kp: 1}), [cell], full, new Date(NIGHT));
  assert.deepEqual(rc.alerts.map(a => [a.trig, a.lv]), [['now', 'v']]); assert.equal(rc.state[cell.key].nc, 4);
  // Sama Bz-hälytykselle: katto täynnä, Bz Varma (−4 nT, OVATION 30 %) lähtee; Bz Normaali (−2,5 nT) estyy
  const bzAt = bz => F.evaluateCells(C, bzData(NIGHT, mag(NIGHT, bz, 2), {p: 30, grids: laterG(NIGHT)}), [cell], full, new Date(NIGHT));
  assert.deepEqual(bzAt(-4).alerts.map(a => [a.trig, a.lv]), [['bz', 'v']]); assert.equal(bzAt(-4).state[cell.key].nc, 4);
  rc = bzAt(-2.5); assert.equal(rc.alerts.length, 0); assert.equal(rc.diag.blocked.cap.n, 1);
  assert.ok(rc.state[cell.key].coming.n.armed, 'katon estämä Bz ei kuluta siirtymää');
  // Varman 2 h raja saman tyypin sisällä ja 60 min väli koskevat Varmaa kuten ennenkin
  const iso = new Date(NIGHT).toISOString();
  assert.equal(F.sendBlock(C, {nc: 9, la: iso, lt: {now: {v: iso}}}, 'v', 'now', NIGHT + 90 * 60e3), 'same');
  assert.equal(F.sendBlock(C, {nc: 9, la: iso}, 'v', 'bz', NIGHT + 30 * 60e3), 'gap');
  assert.equal(F.sendBlock(C, {nc: 9, la: iso, lt: {now: {v: iso}}}, 'v', 'now', NIGHT + 120 * 60e3), '');
  // Luokittainen katto asetuksesta (varaus tiukemmille): h 2 -> kolmas h estyy, v lähtee
  const cfg = {...F.FCM_ALERT_CFG, nightMax: {h: 2, n: 3, v: 4}};
  const s2 = {[cell.key]: {night: C.alertNightKey(new Date(NIGHT), cell.tz), nc: 2}};
  assert.equal(F.evaluateCells(C, data(NIGHT, {p: 15, kp: 1}), [cell], s2, new Date(NIGHT), cfg).alerts.length, 0);
  assert.equal(F.evaluateCells(C, data(NIGHT, {p: 45, kp: 1}), [cell], s2, new Date(NIGHT), cfg).alerts[0].lv, 'v');
});
test('päätös 117: yökatto ja 60 min väli eivät kuluta Bz-siirtymää (lähtee, kun väli täyttyy)', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3;
  const later = t => grid(Math.floor(t / 3600e3) * 3600e3 - 3600e3, 24, i => i <= 1 ? 100 : 0);
  const step = (t, bz, st) => { const g = later(t); return F.evaluateCells(C, bzData(t, mag(t, bz, 2), {p: 30, grids: {harmonie: g, icon_eu: g, ecmwf: g, edited: g}}), [cell], st, new Date(t)); };
  let r = step(now, -1.5, {});                      // h lähtee
  assert.deepEqual(r.alerts.map(a => a.lv), ['h']);
  r = step(now + 1800e3, -3.0, r.state);            // n aseistuu, mutta 30 min edellisestä
  assert.equal(r.alerts.length, 0); assert.ok(r.state[cell.key].coming.n.armed, 'aseistus säilyy');
  r = step(now + 3600e3, -3.0, r.state);            // 60 min -> n lähtee
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'n']]);
});
// ── Päätös 118 (2.12.2026): Bz-tila nollataan yön vaihtuessa; Nyt vaatii kaksi mallia ──
test('päätös 118 (K1): aamulla −4 nT, päivällä +3 nT, illalla −4…−6 nT -> illalla lähtee Bz-hälytys', () => {
  const later = t => grid(Math.floor(t / 3600e3) * 3600e3 - 3600e3, 30, i => i <= 1 ? 100 : 0);
  const step = (iso, bz, st, p = 30) => { const t = Date.parse(iso), g = later(t);
    return F.evaluateCells(C, bzData(t, mag(t, bz, 6), {p, grids: {harmonie: g, icon_eu: g, ecmwf: g, edited: g}}), [cell], st, new Date(t)); };
  // Edellinen yö: Bz kääntyy etelään aamuyöllä -> hälytys, tila jää päälle (on = true)
  let r = step('2026-11-10T02:00:00Z', 2, {});
  r = step('2026-11-10T03:00:00Z', -4, r.state);
  assert.deepEqual(r.alerts.map(a => a.trig), ['bz']);
  r = step('2026-11-10T04:30:00Z', -4, r.state);    // klo 06.30: yhä etelässä, yö päättyy klo 07
  assert.equal(r.state[cell.key].coming.h.on, true);
  // Päivä (klo 07–15 paikallista): Rovaniemellä valoisaa, ajo arvioi vain muita ruutuja -> tämän ruudun tila ei päivity
  r = step('2026-11-10T10:00:00Z', 3, r.state);
  assert.equal(r.alerts.length, 0); assert.equal(r.state[cell.key].coming.h.on, true, 'päivällä tila ei päivity (vanha vika: jäi päälle)');
  // Ilta: Bz −4 … −6 nT. Ennen korjausta ei siirtymää (on oli jo true) -> ei hälytystä koko yönä.
  r = step('2026-11-10T16:00:00Z', -4, r.state);
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'v']], 'illan ensimmäinen pimeä ajo: Bz-hälytys');
  assert.equal(r.state[cell.key].night, '2026-11-10');
  r = step('2026-11-10T16:30:00Z', -6, r.state);
  assert.equal(r.alerts.length, 0, 'ei toistu samasta siirtymästä');
  // Sama ilman päiväajoa (syksyllä päivällä ei ajoja lainkaan): aamun tila suoraan iltaan
  let q = step('2026-11-10T03:00:00Z', -4, step('2026-11-10T02:00:00Z', 2, {}).state);
  q = step('2026-11-10T16:00:00Z', -5, q.state);
  assert.deepEqual(q.alerts.map(a => a.trig), ['bz']);
  // Saman yön sisällä tila säilyy: ei uutta hälytystä ilman siirtymää
  assert.equal(step('2026-11-10T19:00:00Z', -5, q.state).alerts.length, 0);
});
test('päätös 118 (K6): Nyt-hälytys vaatii vähintään kaksi saatavilla olevaa mallia', () => {
  assert.equal(F.FCM_ALERT_CFG.minModels, F.CLOUD_MIN_MODELS);
  const d = data(NIGHT, {kp: 1}); d.grids = {harmonie: d.clear, icon_eu: null, ecmwf: null, edited: null};
  let r = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT));
  assert.equal(r.alerts.length, 0, 'yksi malli: ei lähde'); assert.equal(r.diag.blocked.models, 1);
  d.grids.ecmwf = d.clear;
  r = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT));
  assert.deepEqual(r.alerts.map(a => [a.trig, a.avail]), [['now', 2]], 'kaksi mallia: lähtee');
});
test('päätös 118: lokiin aurinkotuulen nopeus, v × Bs ja OVATIONin havaintoaika (vain diagnostiikka)', () => {
  const now = NIGHT, wind = [{t: new Date(now - 120e3), speed: 520.4, density: 4}];
  const d = data(now, {bz: -4, p: 5}); d.wind = wind; d.ovation.time = new Date(now - 600e3);
  const r = F.evaluateCells(C, d, [cell], {[cell.key]: {night: C.alertNightKey(new Date(now), cell.tz)}}, new Date(now));
  assert.deepEqual(r.diag.sw, {v: 520, bs: 4, vbs: 2.08, ovTime: new Date(now - 600e3).toISOString()});
  // Bz pohjoisessa -> Bs 0; nopeus vanha tai puuttuu -> null; ei vaikuta hälytyksiin
  assert.deepEqual(F.swDiag(C, {mag: mag(now, 3, 4), wind: [{t: new Date(now - 3600e3), speed: 500}], ovation: null}, new Date(now)), {v: null, bs: 0, vbs: null, ovTime: null});
  const a = F.evaluateCells(C, data(now), [cell], {}, new Date(now)), b = F.evaluateCells(C, {...data(now), wind}, [cell], {}, new Date(now));
  assert.deepEqual(a.alerts, b.alerts);
});
test('päätös 56: Bz-luokat −1,0 / −2,2 / −3,5 nT; siirtymä luokittain, voimistuminen sallitaan', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3, g = grid(t0 - 3600e3, 24, i => i <= 1 ? 100 : 0);
  const G = {harmonie: g, icon_eu: g, ecmwf: g, edited: g};
  const lvOf = bz => F.comingLevel(C, {mag: mag(now, bz, 2)}, new Date(now));
  assert.deepEqual([-0.9, -1.0, -2.19, -2.2, -3.49, -3.5].map(lvOf), ['', 'h', 'h', 'n', 'n', 'v']);
  assert.equal(F.comingLevel(C, {mag: magRows(now, 5, -8)}, new Date(now)), '', 'etelässä alle 15 min: ei luokkaa');
  assert.equal(F.comingLevel(C, {mag: []}, new Date(now)), null, 'ei tuoretta Bz:aa: tuntematon');
  // Bz pohjoisessa (tila tunnettu) -> Herkkä-siirtymä -> h; voimistuu -3,6 -> n- ja v-siirtymä -> v (sallittu, tiukempi)
  let st = {}, r;
  r = F.evaluateCells(C, bzData(now - 1800e3, mag(now - 1800e3, 2, 2), {grids: G}), [cell], st, new Date(now - 1800e3)); st = r.state;
  const G2 = t => { const gg = grid(Math.floor(t / 3600e3) * 3600e3 - 3600e3, 24, i => i <= 1 ? 100 : 0); return {harmonie: gg, icon_eu: gg, ecmwf: gg, edited: gg}; };
  const stepB = (min, bz) => { const t = now + min * 60e3; r = F.evaluateCells(C, bzData(t, mag(t, bz, 2), {p: 30, grids: G2(t)}), [cell], st, new Date(t)); st = r.state; return r; };
  stepB(0, -1.5);
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'h']]);
  assert.equal(r.alerts[0].report.south >= 15, true); assert.equal(r.alerts[0].report.lv, 'h');
  stepB(60, -3.6);   // päätös 117: voimistuminen aikaisintaan 60 min päästä
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'v']], 'voimistuminen Varmaan lähtee 2 h sisällä (60 min jälkeen)');
  // Laantuu -1,5:een ja voimistuu uudelleen -3,6:een: v-siirtymä, mutta v lähti alle 2 h sitten -> estetty
  stepB(90, -1.5); stepB(120, -3.6);
  assert.equal(r.alerts.length, 0, 'sama luokka 2 h sisällä'); assert.equal(r.diag.blocked.same, 1);
  assert.deepEqual(r.diag.sentLv, {h: 0, n: 0, v: 0});
});
test('päätös 56: Bz suoraan Varmaan: kaikki luokat aseistuvat, yksi viesti v-aiheeseen, aseistus kuluu kaikilta', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3, g = grid(t0 - 3600e3, 24, i => i <= 1 ? 100 : 0);
  const G = {harmonie: g, icon_eu: g, ecmwf: g, edited: g};
  const prev = {[cell.key]: {coming: {h: {on: false}, n: {on: false}, v: {on: false}}}};
  const r = F.evaluateCells(C, bzData(now, mag(now, -5, 2), {p: 26, grids: G}), [cell], prev, new Date(now));
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'v']]);
  const c = r.state[cell.key].coming;
  assert.deepEqual([c.h.armed, c.n.armed, c.v.armed], [null, null, null]);
  assert.deepEqual(r.diag.sentLv, {h: 0, n: 0, v: 1});
});

// Päätös 57 (16.11.2026): Bz-hälytys vain, kun OVATION ruudussa >= coming.ovationMin. Päätös 116 (2.12.2026): raja luokittain
// Herkkä 8 %, Normaali 15 %, Varma 26 % (ennen 5 % kaikille); hälytys tiukimpaan täyttyneeseen luokkaan.
const laterG = t => { const g = grid(Math.floor(t / 3600e3) * 3600e3 - 3600e3, 24, i => i <= 1 ? 100 : 0); return {harmonie: g, icon_eu: g, ecmwf: g, edited: g}; };
test('päätös 116: OVATION-raja luokittain 8 / 15 / 26 %, tarkalleen raja lähtee, alle ei; estetty lokiin', () => {
  assert.deepEqual(F.FCM_ALERT_CFG.coming.ovationMin, {h: 8, n: 15, v: 26});
  assert.deepEqual([C.ALERT_SENS.now, C.ALERT_SENS.bz], [{h: 12, n: 25, v: 40}, {h: -1.0, n: -2.2, v: -3.5}], 'ALERT_SENS ennallaan (näkyy sovelluksen liu\'ussa)');
  assert.deepEqual([7.9, 8, 14.9, 15, 25.9, 26].map(p => F.ovationLevel(C, p)), ['', 'h', 'h', 'n', 'n', 'v']);
  const now = NIGHT;
  const run = (p, bz) => { const d = bzData(now, mag(now, bz, 2), {grids: laterG(now)}); d.ovation = ovation(p);
    return F.evaluateCells(C, d, [cell], {}, new Date(now)); };
  const lv = (p, bz) => { const r = run(p, bz); return r.alerts.length ? r.alerts[0].trig + ':' + r.alerts[0].lv : r.diag.bzOvationMin.blocked ? 'estetty' : null; };
  // Bz Herkkä (−1,5 nT)
  assert.deepEqual([7.9, 8, 30].map(p => lv(p, -1.5)), ['estetty', 'bz:h', 'bz:h']);
  // Bz Normaali (−2,5 nT): OVATION 8–14,9 -> Herkkä-aiheeseen, 15 -> Normaali
  assert.deepEqual([7.9, 8, 14.9, 15, 30].map(p => lv(p, -2.5)), ['estetty', 'bz:h', 'bz:h', 'bz:n', 'bz:n']);
  // Bz Varma (−4 nT): tiukin luokka, jonka OVATION-raja täyttyy
  assert.deepEqual([7.9, 8, 15, 25.9, 26].map(p => lv(p, -4)), ['estetty', 'bz:h', 'bz:n', 'bz:n', 'bz:v']);
  const r = run(8, -1.5);
  assert.equal(r.alerts[0].ov, 8); assert.deepEqual(r.diag.bzOvationMin, {min: {h: 8, n: 15, v: 26}, blocked: 0});
  assert.equal(run(7.9, -4).diag.bzOvationMin.blocked, 1);
});
test('päätös 57/116: raja estää -> siirtymä ei kulu luokittain; hälytys lähtee, kun OVATION nousee Bz-ehdon ollessa voimassa', () => {
  const now = NIGHT;
  const step = (t, p, bz, st) => { const d = bzData(t, mag(t, bz, 2), {grids: laterG(t)}); d.ovation = ovation(p);
    return F.evaluateCells(C, d, [cell], st, new Date(t)); };
  let r = step(now - 1800e3, 3, 2, {});
  r = step(now, 3, -1.5, r.state);
  assert.equal(r.alerts.length, 0); assert.ok(r.state[cell.key].coming.h.armed, 'aseistus säilyy');
  r = step(now + 1800e3, 9, -1.5, r.state);
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv, a.ov]), [['bz', 'h', 9]]);
  assert.equal(r.state[cell.key].coming.h.armed, null, 'lähetys kuluttaa');
  // Bz-ehto päättyy ennen kuin OVATION nousee -> ei hälytystä
  let s = step(now - 1800e3, 3, 2, {}).state;
  s = step(now, 3, -1.5, s).state;
  s = step(now + 1800e3, 3, 2, s).state;
  assert.equal(step(now + 3600e3, 30, 2, s).alerts.length, 0);
  // Bz Varma, OVATION 10 %: lähtee Herkkä-aiheeseen, n ja v jäävät aseistetuiksi; OVATION nousee 30 %:iin -> v (60 min jälkeen)
  r = step(now, 10, -4, step(now - 1800e3, 3, 2, {}).state);
  assert.deepEqual(r.alerts.map(a => a.lv), ['h']);
  const c = r.state[cell.key].coming;
  assert.deepEqual([c.h.armed, !!c.n.armed, !!c.v.armed], [null, true, true]);
  r = step(now + 1800e3, 30, -4, r.state);
  assert.equal(r.alerts.length, 0, '30 min: päätöksen 117 väli');
  r = step(now + 3600e3, 30, -4, r.state);
  assert.deepEqual(r.alerts.map(a => [a.lv, a.ov]), [['v', 30]]);
});
test('päätös 154: Bz-katkon aikana ei Bz-hälytystä vanhalla tilalla; tila säilyy ja lähtee, kun tuore Bz palaa', () => {
  const now = NIGHT;
  const step = (t, p, bz, st, staleMin = 0) => { const d = bzData(t, mag(t, bz, 2), {grids: laterG(t)}); d.ovation = ovation(p);
    if(staleMin) d.mag = d.mag.map(r => ({...r, t: new Date(r.t.getTime() - staleMin * 60e3)}));
    return F.evaluateCells(C, d, [cell], st, new Date(t)); };
  let r = step(now - 1800e3, 3, 2, {});
  r = step(now, 3, -1.5, r.state);                       // aseistuu, OVATION alle rajan
  assert.equal(r.alerts.length, 0); assert.ok(r.state[cell.key].coming.h.armed);
  r = step(now + 1800e3, 9, -1.5, r.state, 20);           // Bz 20 min vanha: OVATION täyttyy, mutta ei lähetä
  assert.equal(r.alerts.length, 0, 'vanha Bz ei lähetä');
  assert.equal(r.diag.bz, null); assert.ok(r.state[cell.key].coming.h.armed, 'aseistus säilyy katkon yli');
  assert.ok(r.diag.bzv.bzAt && r.diag.bzv.btAt, 'uusimman rivin aika lokissa');
  assert.equal(new Date(r.diag.bzv.bzAt).getTime(), now + 1800e3 - 20 * 60e3);
  r = step(now + 3600e3, 9, -1.5, r.state);               // tuore Bz palaa, ehto yhä voimassa -> lähtee
  assert.deepEqual(r.alerts.map(a => [a.trig, a.lv]), [['bz', 'h']]);
  assert.equal(r.alerts[0].report.south, C.bzTrend(mag(now + 3600e3, -1.5, 2)).southMin);
});

test('päätös 154: raportin etelässä-rivi vain tuoreesta datasta myös Nyt-hälytyksessä', () => {
  const d = data(NIGHT, {bz: -3, bt: 7}); d.mag = d.mag.map(r => ({...r, t: new Date(r.t.getTime() - 20 * 60e3)}));
  const [a] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(a.type, 'now'); assert.equal(a.report.south, null); assert.equal(a.report.bzm, null); assert.equal(a.report.bt, null);
});

test('päätös 57: raja ei koske Nyt-ehtoa; OVATION jokaisella hälytysrivillä', () => {
  const r = F.evaluateCells(C, data(NIGHT, {p: 14}), [cell], {}, new Date(NIGHT));
  assert.deepEqual(r.alerts.map(a => [a.trig, a.ov]), [['now', 14]]);
});

test('21.11.2026: Bz etelässä Nyt-hälytyksessäkin; Bz ei etelässä -> 0; Bz-hälytyksen arvo ennallaan', () => {
  const north = data(NIGHT, {bz: 2});
  const [a] = F.evaluateCells(C, north, [cell], {}, new Date(NIGHT)).alerts;
  assert.equal(a.type, 'now'); assert.equal(a.report.south, 0);
  const d = data(NIGHT, {bz: -8, bt: 10, kp: 0});
  const r = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  for(const x of r) assert.equal(x.report.south, C.bzTrend(d.mag).southMin);
});

// ── Päätös 74 (22.11.2026): Bz-hälytyksen pilvisääntö = mallien parhaiden hetkien pilvisyyksien mediaani ──

test('päätös 74: cloudMedianRule - 4/3/2/1 mallia, raja 61,25 %', () => {
  const R = x => F.cloudMedianRule(C, x);
  // 21.11. Kilpisjärvi: kaksi selkeää, kaksi pilvistä -> mediaani 70 % > 61,25 -> ei läpäise (2/4 olisi läpäissyt)
  let r = R({harmonie: 58, icon_eu: 35, ecmwf: 82, edited: 84});
  assert.equal(r.ok, false); assert.equal(r.value, 70); assert.equal(r.avail, 4); assert.equal(r.count, 2);
  assert.equal(F.majority({a: C.cloudTransmit(58) * 100, b: C.cloudTransmit(35) * 100, c: 6, d: 4}).ok, true, 'vanha 2/4 läpäisi');
  assert.equal(R({a: 20, b: 50, c: 70, d: 90}).ok, true, 'mediaani 60');
  // 3 mallia: keskimmäinen = sama tulos kuin 2/3
  assert.deepEqual([R({a: 10, b: 61, c: 100}).ok, R({a: 10, b: 62, c: 100}).ok], [true, false]);
  // 2 mallia: keskiarvo (1/2 ei enää riitä)
  r = R({a: 20, b: 100}); assert.equal(r.value, 60); assert.equal(r.ok, true);
  assert.equal(R({a: 30, b: 100}).ok, false, 'keskiarvo 65');
  // 1 malli: ei hälytystä vaikka selkeää; null/NaN ei ole malli
  assert.equal(R({a: 0, b: null, c: NaN}).ok, false); assert.equal(R({a: 0, b: null}).avail, 1);
  assert.equal(R({}).ok, false);
  // tasan raja
  assert.equal(R({a: 61.25, b: 61.25}).ok, true);
});

test('päätös 74: Bz-hälytys mediaanilla; raportin pilvisyys = ehdon mediaani; loki; Nyt ennallaan', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3 - 3600e3;
  const g = pct => grid(t0, 24, () => pct);
  const prev = () => ({[cell.key]: {night: C.alertNightKey(new Date(now), cell.tz), coming: {on: false, armed: null}}});
  const run = grids => F.evaluateCells(C, data(now, {p: 8, bz: -8, bt: 10, kp: 0, grids}), [cell], prev(), new Date(now)).alerts.filter(a => a.trig === 'bz');   // p 8: Nyt ei lähde (alle 12), Herkän OVATION-raja täyttyy
  // Kilpisjärven kaltainen: 35, 58, 82, 84 -> 70 % -> ei Bz-hälytystä
  assert.equal(run({harmonie: g(58), icon_eu: g(35), ecmwf: g(82), edited: g(84)}).length, 0);
  // 35, 58, 60, 84 -> 59 % -> hälytys, raportin pilvisyys 59 = sama kuin ehdossa
  const [a] = run({harmonie: g(58), icon_eu: g(35), ecmwf: g(60), edited: g(84)});
  assert.ok(a); assert.equal(a.report.cloud, 59); assert.equal(a.clouds.med, 59);
  assert.deepEqual(a.clouds.cl, {harmonie: 58, icon_eu: 35, ecmwf: 60, edited: 84});
  assert.deepEqual(Object.keys(a.clouds).sort(), ['at', 'cf', 'cl', 'med']);
  assert.equal(a.clouds.at.harmonie, 30); assert.equal(a.avail, 4); assert.equal(a.ok, 3);
  assert.ok(a.report.at, 'arvioitu aika (lead-malli) yhä olemassa');
  // Paras hetki mallikohtaisesti: nyt pilvessä, +60 min selkeää -> mediaani parhailta hetkiltä
  const later = grid(t0, 24, i => i <= 1 ? 100 : 0);
  const [b] = run({harmonie: later, icon_eu: later, ecmwf: g(100), edited: g(100)});
  assert.equal(b.clouds.at.harmonie, 60); assert.equal(b.report.cloud, 50);
  // Yksi malli saatavilla -> ei hälytystä
  assert.equal(run({harmonie: g(0), icon_eu: null, ecmwf: null, edited: null}).length, 0);
  // Nyt-hälytys ei muutu: ei pilvisääntöä, raportin pilvisyys = lähetyshetken mediaani, ei clouds-kenttää
  const n = F.evaluateCells(C, data(now, {kp: 1, grids: {harmonie: g(0), icon_eu: g(0), ecmwf: g(100), edited: g(100)}}), [cell], {}, new Date(now)).alerts;
  assert.equal(n.length, 1); assert.equal(n[0].trig, 'now'); assert.equal(n[0].report.cloud, 50); assert.equal(n[0].clouds, undefined);
});

// Julkaisutarkistus 2 kohta 4.14 (22.11.2026): hälytysajon vahti.
test('vahti: pimeällä kaikki mallit tai OVATION vanhoja -> virhe, valoisalla ei', () => {
  const g = {harmonie: null, icon_eu: null, ecmwf: {}, edited: null}, none = {harmonie: null, icon_eu: null, ecmwf: null, edited: null};
  assert.equal(F.dataWatch({dark: 12, grids: g, ovation: {}}), '');
  assert.match(F.dataWatch({dark: 12, grids: none, ovation: {}}), /pilvimallit/);
  assert.match(F.dataWatch({dark: 12, grids: g, ovation: null}), /OVATION/);
  assert.match(F.dataWatch({dark: 1, grids: none, ovation: null}), /pilvimallit.*OVATION/);
  assert.equal(F.dataWatch({dark: 0, grids: none, ovation: null}), '');
});

// GFS varjolaskenta (18.12.2026): GFS vain lokiin (diag.gfs), ei vaikuta hälytyksiin, tilaan eikä raporttiin.
test('GFS varjo: 4 vs. 5 mallin erot lokiin, hälytykset ja tila ennallaan', () => {
  const now = NIGHT, t0 = Math.floor(now / 3600e3) * 3600e3 - 3600e3;
  const g = pct => grid(t0, 24, () => pct);
  const grids = () => ({harmonie: g(0), icon_eu: g(0), ecmwf: g(100), edited: g(100)});
  const run = (shadow, opt = {}, prev = {}) => { const d = data(now, {kp: 1, grids: grids(), ...opt}); if(shadow) d.shadow = shadow;
    return F.evaluateCells(C, d, [cell], prev, new Date(now)); };
  const base = run(null), withGfs = run({gfs: g(100)});
  // Päätös ennallaan: sama hälytys, sama tila, sama raportti; GFS ei näy hälytyksessä
  assert.deepEqual(withGfs.alerts, base.alerts); assert.deepEqual(withGfs.state, base.state);
  assert.equal(base.alerts.length, 1); assert.equal(base.alerts[0].avail, 4);
  assert.equal(base.diag.gfs, undefined, 'ilman GFS:ää ei kenttää');
  // 4 mallia: 60, 60, 0, 0 -> 2/4 riittää (v). 5 mallia (+ GFS pilvessä): 3/5 tarvitaan -> ei luokkaa
  const G = withGfs.diag.gfs;
  assert.deepEqual(G.models, ['gfs']); assert.equal(G.cells, 1);
  assert.equal(G.now.diff, 1); assert.equal(G.now.down, 1); assert.equal(G.now.up, 0);
  assert.deepEqual(G.now.list[0], {cell: cell.key, lv4: 'v', lv5: null, v4: 60, v5: 0, k4: '2/4', k5: '2/5', gfs: 0, ov: 60});
  // Pilvisääntö nyt: mediaani 50 (ok) -> 100 (ei)
  assert.equal(G.cloud.diff, 1); assert.deepEqual(G.cloud.list[0], {cell: cell.key, ok4: true, ok5: false, med4: 50, med5: 100, gfs: 100});
  // GFS selkeää -> sama päätös, ei eroja
  const same = run({gfs: g(0)}).diag.gfs;
  assert.equal(same.now.diff, 0); assert.equal(same.cloud.diff, 0);
  // GFS puuttuu (null) -> ei varjokenttää
  assert.equal(run({gfs: null}).diag.gfs, undefined);
  // Bz: pilvisääntö 5 mallilla lokiin, hälytys ennallaan
  const prev = () => ({[cell.key]: {night: C.alertNightKey(new Date(now), cell.tz), coming: {on: false, armed: null}}});
  const bzOpt = {p: 8, bz: -8, bt: 10, kp: 0};
  const b4 = run(null, bzOpt, prev()), b5 = run({gfs: g(100)}, bzOpt, prev());
  assert.deepEqual(b5.alerts, b4.alerts); assert.deepEqual(b5.state, b4.state);
  assert.equal(b4.alerts.filter(a => a.trig === 'bz').length, 1);
  assert.equal(b5.diag.gfs.bz.evaluated, 1); assert.equal(b5.diag.gfs.bz.diff, 1);
  assert.equal(b5.diag.gfs.bz.list[0].ok4, true); assert.equal(b5.diag.gfs.bz.list[0].ok5, false);
});

test('GFS varjo: malli on cloud-models-rekisterissä, ei käytössä olevissa malleissa', () => {
  assert.ok(CM.MODELS.gfs); assert.ok(!F.FCM_ALERT_CFG.models.now.includes('gfs'));
  assert.deepEqual(F.FCM_ALERT_CFG.shadowModels, ['gfs']);
});

test('päätös 177: pcc = mallisäännön arvo kalibroidulla OVATION-%:lla (sama kaava kuin sovelluksen Nyt), pct ennallaan', () => {
  const d = data(NIGHT, {bz: -3, bt: 7, kp: 4});
  const [a] = F.evaluateCells(C, d, [cell], {}, new Date(NIGHT)).alerts;
  const p = C.ovationProbAt(d.ovation.grid, cell.center.lat, cell.center.lon);
  const df = C.darknessFactor(C.sunAltitude(new Date(NIGHT), cell.center.lat, cell.center.lon));
  assert.equal(a.pct, C.visibilityIndex(p, C.cloudTransmit(0), df));   // lähetyksen luku ennallaan (NOAA:n asteikko)
  assert.equal(a.report.pcc, C.visibilityIndex(Math.round(C.calNow(p)), C.cloudTransmit(0), df));
  assert.ok(a.report.pcc > a.report.pct);
});
