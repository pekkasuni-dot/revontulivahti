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
