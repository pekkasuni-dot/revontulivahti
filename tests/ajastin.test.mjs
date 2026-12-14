// Cloudflare-ajastimen aikataulu (workers/ajastin/src/schedule.js, 2026-10-23).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {SCHEDULE, dueWorkflows, hasActiveRun, CAMERA_POINTS, CAMERA_DARK_DEG, sunAltitude, cameraAreaDark} from '../workers/ajastin/src/schedule.js';
const require = createRequire(import.meta.url);
const AuroraCore = require('../aurora-core.js');
const camerasJson = require('../data/cameras.json');

const at = s => Date.parse('2026-10-23T' + s + ':00Z');
const day = (wf, d0 = at('00:00')) => { const n = []; for(let t = d0; t < d0 + 864e5; t += 300e3) if(dueWorkflows(t).includes(wf)) n.push(new Date(t).toISOString().slice(11, 16)); return n; };

test('käynnistyskerrat vuorokaudessa vastaavat pyydettyjä välejä', () => {
  assert.equal(day('alert-fcm.yml').length, 48, 'hälytysajo (FCM) 30 min');
  assert.deepEqual(day('alert-fcm.yml').slice(0, 3), ['00:05', '00:35', '01:05']);
  assert.equal(day('alert-dryrun.yml').length, 0, 'ntfy-kuivaharjoitus poistettu (2026-11-11)');
  assert.ok(!SCHEDULE.some(s => s.wf === 'alert-dryrun.yml'));
  assert.equal(day('camera-status.yml').length, 96, 'kamerat 15 min (lokakuussa aina pimeää jollain kameralla)');
  assert.deepEqual(day('pilvidata-ecmwf.yml'), ['01:15', '08:30', '13:15', '20:30'], 'päätös 86');
  assert.deepEqual(day('wind-ecmwf.yml'), ['01:20', '08:35', '13:20', '20:35'], 'päätös 86');
  assert.deepEqual(day('ecmwf-7d.yml'), ['08:25', '20:25']);
  assert.equal(day('wind-icon_eu.yml').length, 16, 'päätös 86 kohta 4: + R+3 h 05 min ja R+3 h 20 min pääajoille');
  assert.deepEqual(day('pilvidata-icon_eu.yml').slice(0, 4), ['02:55', '03:05', '03:20', '05:55']);
  assert.deepEqual(day('pilvidata-harmonie.yml').slice(0, 4), ['00:35', '02:25', '03:35', '05:25'], 'päätös 86: lisähaku R+3 h 35 min');
  assert.equal(day('pilvidata-harmonie.yml').length, 16);
  assert.ok(day('pilvidata-harmonie.yml').includes('23:25'), 'ajon 21 haku säilyy');
  assert.deepEqual(day('wind-harmonie.yml').slice(0, 3), ['00:45', '02:35', '03:45']);
  assert.equal(day('pilvidata-edited.yml').length, 24, 'IL vain xx.25 (päätös 86 kohta 3, xx.50 poistettu 25.11.)');
  assert.deepEqual(day('pilvidata-edited.yml').slice(0, 2), ['00:25', '01:25']);
});

test('välit tasaiset: hälytysajo 30 min, kamerat 15 min (pimeä)', () => {
  const mins = a => a.map(x => +x.slice(0, 2) * 60 + +x.slice(3));
  for(const [wf, iv] of [['alert-fcm.yml', 30], ['camera-status.yml', 15]]){
    const m = mins(day(wf));
    assert.ok(m.slice(1).every((x, i) => x - m[i] === iv), wf);
  }
});

test('kaikki minuutit 5:llä jaollisia (Worker herää */5)', () => {
  for(const s of SCHEDULE) if(!s.every) assert.equal(s.minute % 5, 0, s.wf);
  // Myöhässä herännyt (scheduledTime :07) pyöristyy alas omaan 5 min ikkunaansa.
  assert.ok(dueWorkflows(at('01:17')).includes('pilvidata-ecmwf.yml'));
});

test('kesken oleva ajo estää uuden käynnistyksen', () => {
  assert.equal(hasActiveRun({workflow_runs: [{status: 'completed'}]}), false);
  assert.equal(hasActiveRun({workflow_runs: [{status: 'completed'}, {status: 'in_progress'}]}), true);
  assert.equal(hasActiveRun({workflow_runs: [{status: 'queued'}]}), true);
  assert.equal(hasActiveRun({}), false);
  // päätös 155: haamuajo (jonossa yli 3 h) ei estä käynnistystä
  const now = Date.parse('2026-12-11T17:45:00Z');
  assert.equal(hasActiveRun({workflow_runs: [{status: 'queued', created_at: '2026-12-07T19:15:11Z'}]}, now), false);
  assert.equal(hasActiveRun({workflow_runs: [{status: 'queued', created_at: '2026-12-11T17:40:00Z'}]}, now), true);
  assert.equal(hasActiveRun({workflow_runs: [{status: 'in_progress', created_at: '2026-12-11T15:00:00Z'}]}, now), true);
});

// Päätös 55 (2026-11-15): kameratahti auringon korkeuden mukaan.
const dayAt = (iso, wf = 'camera-status.yml') => day(wf, Date.parse(iso + 'T00:00:00Z'));

test('kamerapisteet = data/cameras.json (uusi kamera -> CAMERA_POINTS)', () => {
  const cams = camerasJson.cameras || camerasJson;
  const key = p => p[0].toFixed(4) + ',' + p[1].toFixed(4);
  assert.deepEqual(CAMERA_POINTS.map(key).sort(), cams.map(c => key([c.lat, c.lon])).sort());
  assert.equal(CAMERA_DARK_DEG, -6);
});

test('auringon korkeus = aurora-core.js sunAltitude', () => {
  for(let t = Date.parse('2026-01-01T00:00Z'); t < Date.parse('2027-01-01T00:00Z'); t += 7 * 3600e3 + 13 * 60e3)
    for(const [lat, lon] of CAMERA_POINTS) assert.ok(Math.abs(sunAltitude(t, lat, lon) - AuroraCore.sunAltitude(t, lat, lon)) < 1e-9);
});

test('kamerat: pimeässä 15 min, valoisassa tasatunnein, vain 15 min ruudukolla', () => {
  for(const d of ['2026-03-20', '2026-06-21', '2026-09-01', '2026-11-16', '2026-12-21']){
    const runs = dayAt(d);
    for(const hm of runs){
      const m = +hm.slice(3), t = Date.parse(d + 'T' + hm + ':00Z');
      assert.equal(m % 15, 0, d + ' ' + hm);
      if(m !== 0) assert.ok(cameraAreaDark(t), d + ' ' + hm + ' ajo ei-tasatunnilla vain pimeässä');
    }
    // Jokainen pimeä 15 min ruutu ajetaan, jokainen tasatunti ajetaan aina.
    for(let t = Date.parse(d + 'T00:00Z'); t < Date.parse(d + 'T00:00Z') + 864e5; t += 900e3){
      const hm = new Date(t).toISOString().slice(11, 16);
      if(cameraAreaDark(t) || hm.endsWith(':00')) assert.ok(runs.includes(hm), d + ' ' + hm);
    }
  }
  assert.equal(dayAt('2026-11-16').length, 96, 'marraskuu: pimeää aina jollain kameralla');
  const summer = dayAt('2026-06-21').length;
  assert.ok(summer > 24 && summer < 60, 'juhannus: ' + summer);
});

test('kamerat: heräämisen viive ei muuta tahtia (nimellisaika pyöristyy 5 min)', () => {
  const t = Date.parse('2026-06-21T12:00:00Z');
  assert.equal(cameraAreaDark(t), false, 'juhannuksen keskipäivä UTC valoisa kaikilla kameroilla');
  assert.ok(dueWorkflows(t + 3 * 60e3).includes('camera-status.yml'));
  assert.ok(!dueWorkflows(Date.parse('2026-06-21T12:15:00Z')).includes('camera-status.yml'));
});

// Vaihe 3 (2026-11-23, 3.1): Pagesiin julkaisevia käynnistyksiä enintään PAGES_MAX_PER_HOUR (päätös 86: 13) tunnissa koko vuoden jokaisena tuntina.
import {PAGES_PUBLISHERS, PAGES_MAX_PER_HOUR} from '../workers/ajastin/src/schedule.js';
test('Pages-julkaisijoita enintään PAGES_MAX_PER_HOUR tunnissa (myös pimeällä 15 min kameratahdilla)', () => {
  let worst = 0;
  for(let d = 0; d < 366; d += 5) for(let h = 0; h < 24; h++){
    let n = 0;
    for(let m = 0; m < 60; m += 5) n += dueWorkflows(Date.UTC(2026, 0, 1 + d, h, m)).filter(w => PAGES_PUBLISHERS.includes(w)).length;
    worst = Math.max(worst, n);
  }
  assert.ok(worst <= PAGES_MAX_PER_HOUR, 'pahin tunti ' + worst);
  for(const w of PAGES_PUBLISHERS) assert.ok(SCHEDULE.some(s => s.wf === w), w);
});

// ── Hälytysajon pysähtymisen valvonta (päätös 118, 2.12.2026) ──
import {ALERT_REGION, ALERT_CELL, ALERT_WATCH, alertAreaDark, watchDecide, watchMailText, mimeMessage} from '../workers/ajastin/src/schedule.js';
const FcmAlerts = require('../alerts/fcm-alerts.js');

test('valvonta: alue ja ruutukoko = aurora-core.js; pimeys = hälytysajon esitarkistus (runNeed)', () => {
  assert.deepEqual(ALERT_REGION, AuroraCore.ALERT_REGION);
  assert.deepEqual(ALERT_CELL, {dLat: AuroraCore.ALERT_CELL.dLat, dLon: AuroraCore.ALERT_CELL.dLon});
  assert.equal(ALERT_WATCH.branch, 'halytys-fcm-tila'); assert.equal(ALERT_WATCH.maxAgeMin, 60);
  const cells = FcmAlerts.regionCells(AuroraCore);
  for(const day of ['2026-12-02', '2026-09-22', '2026-06-21', '2026-03-05'])
    for(let h = 0; h < 24; h += 0.5){
      const t = Date.parse(day + 'T00:00:00Z') + h * 3600e3;
      assert.equal(alertAreaDark(t), FcmAlerts.runNeed(AuroraCore, cells, {}, new Date(t)).run, day + ' ' + h);
    }
  assert.equal(alertAreaDark(Date.parse('2026-06-21T12:00:00Z')), false, 'kesäpäivällä ei pimeää missään');
});

test('valvonta: yksi viesti katkon alkaessa, yksi ajojen palatessa; ei viestiä valoisalla eikä illan alussa', () => {
  const T = Date.parse('2026-12-02T20:00:00Z'), min = 60e3;   // pimeää ollut tunteja
  // Tuore tila -> ei mitään
  let d = watchDecide({nowMs: T, commitMs: T - 25 * min, prev: null});
  assert.deepEqual([d.mail, d.state.down, d.changed], [null, false, false]);
  // Tasan 60 min ei vielä, 61 min -> katko alkaa
  assert.equal(watchDecide({nowMs: T, commitMs: T - 60 * min, prev: null}).mail, null);
  d = watchDecide({nowMs: T, commitMs: T - 61 * min, prev: null});
  assert.deepEqual([d.mail, d.why, d.state.down, d.state.since, d.changed], ['down', 'age', true, T, true]);
  // Katko jatkuu -> ei toista viestiä (5 min välein koko yön, myös aamulla valoisalla)
  let st = d.state;
  for(let k = 1; k <= 200; k++){ const r = watchDecide({nowMs: T + k * 5 * min, commitMs: T - 61 * min, prev: st}); assert.equal(r.mail, null); assert.equal(r.changed, false); st = r.state; }
  // Ajot palaavat: uusi commit katkon alkamisen jälkeen -> yksi viesti, sitten hiljaista
  d = watchDecide({nowMs: T + 300 * min, commitMs: T + 298 * min, prev: st});
  assert.deepEqual([d.mail, d.state.down, d.state.since], ['up', false, null]);
  assert.equal(watchDecide({nowMs: T + 305 * min, commitMs: T + 298 * min, prev: d.state}).mail, null);
  // Valoisa: kesällä tila saa olla kuinka vanha tahansa
  const day = Date.parse('2026-06-21T12:00:00Z');
  assert.equal(watchDecide({nowMs: day, commitMs: day - 30 * 24 * 3600e3, prev: null}).mail, null);
  // Illan alku: pimeää alle 75 min -> edellisen aamun commit ei ole katko
  const sep = Date.parse('2026-09-22T00:00:00Z'); let dusk = null;
  for(let t = sep + 12 * 3600e3; t < sep + 24 * 3600e3; t += 5 * min) if(alertAreaDark(t)){ dusk = t; break; }
  assert.ok(dusk);
  assert.equal(watchDecide({nowMs: dusk + 70 * min, commitMs: dusk - 10 * 3600e3, prev: null}).mail, null, 'pimeää 70 min: ei vielä');
  assert.equal(watchDecide({nowMs: dusk + 80 * min, commitMs: dusk - 10 * 3600e3, prev: null}).mail, 'down', 'pimeää 80 min eikä yhtään ajoa');
  assert.equal(watchDecide({nowMs: dusk + 80 * min, commitMs: dusk + 40 * min, prev: null}).mail, null, 'illan ajo tuli');
});

test('valvonta: tilaa ei voi lukea -> katko vasta tunnin jälkeen (12 lukua), paluu kun luku onnistuu ja tila on tuore', () => {
  const T = Date.parse('2026-12-02T20:00:00Z'), min = 60e3; let st = null, mails = [];
  for(let k = 0; k < 14; k++){ const r = watchDecide({nowMs: T + k * 5 * min, commitMs: null, prev: st}); st = r.state; if(r.mail) mails.push([k, r.mail, r.why]); }
  assert.deepEqual(mails, [[11, 'down', 'read']]);
  const r = watchDecide({nowMs: T + 75 * min, commitMs: T + 65 * min, prev: st});
  assert.deepEqual([r.mail, r.state.fails], ['up', 0]);
  // Yksittäinen lukuvirhe ei tee mitään; valoisalla laskuri ei kasva
  assert.equal(watchDecide({nowMs: T, commitMs: null, prev: {down: false, since: null, fails: 3}}).state.fails, 4);
  assert.equal(watchDecide({nowMs: Date.parse('2026-06-21T12:00:00Z'), commitMs: null, prev: {fails: 5}}).state.fails, 0);
});

test('valvonta: viestin teksti ja MIME (UTF-8-otsikko, ei osoitteita tekstissä)', () => {
  const T = Date.parse('2026-12-02T20:05:00Z');
  const dn = watchMailText('down', {nowMs: T, commitMs: T - 90 * 60e3, why: 'age', repo: 'o/r'});
  assert.match(dn.subject, /pysähtyneet/); assert.match(dn.text, /2026-12-02 18:35 UTC/); assert.match(dn.text, /github\.com\/o\/r\/actions/);
  assert.match(watchMailText('down', {nowMs: T, commitMs: null, why: 'read', repo: 'o/r'}).text, /ei ole voitu lukea/);
  assert.match(watchMailText('up', {nowMs: T, commitMs: T, since: T - 3600e3, repo: 'o/r'}).subject, /palasivat/);
  const raw = mimeMessage({from: 'valvonta@example.com', to: 'joku@example.org', ...dn, nowMs: T, id: 'down-1'});
  const [head, body] = raw.split('\r\n\r\n');
  assert.match(head, /^From: Aurora Atlas -valvonta <valvonta@example\.com>\r\nTo: <joku@example\.org>\r\nSubject: =\?UTF-8\?B\?/);
  assert.match(head, /Message-ID: <down-1@example\.com>/); assert.match(head, /Date: Wed, 02 Dec 2026 20:05:00 \+0000/);
  assert.equal(Buffer.from(/Subject: =\?UTF-8\?B\?(.+)\?=/.exec(head)[1], 'base64').toString('utf8'), dn.subject);
  assert.equal(Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString('utf8'), dn.text);
  assert.ok(body.split('\r\n').every(l => l.length <= 76));
  assert.ok(!/[^\x00-\x7f]/.test(raw), 'vain ASCII-merkkejä raakaviestissä');
});

// Päätös 125 (2026-12-06): R-lukuloki 10 min välein vain, kun jollain R-asemalla on pimeää.
import {R_POINTS} from '../workers/ajastin/src/schedule.js';
test('R-lukuloki: 10 min pimeällä, keskikesällä lähes ei lainkaan', () => {
  const runs = d => { const out = []; for(let m = 0; m < 1440; m += 5) if(dueWorkflows(Date.parse(d + 'T00:00:00Z') + m * 60e3).includes('rindeksi-loki.yml')) out.push(m); return out; };
  const dec = runs('2026-12-21');
  assert.ok(dec.every(m => m % 10 === 0));
  assert.ok(dec.length >= 100, 'joulukuu: ' + dec.length);
  assert.ok(dec.includes(21 * 60), 'klo 21 UTC ajetaan');
  assert.ok(runs('2026-06-21').length < 24, 'juhannus: vain Tarton lyhyt hämärä');
  for(const t of [Date.parse('2026-12-21T21:00:00Z')]) assert.ok(R_POINTS.some(([a, o]) => sunAltitude(t, a, o) < CAMERA_DARK_DEG));
});
