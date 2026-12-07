// R-lukuloki (päätös 125): FMI:n R- ja RX-tiedostojen yleinen luku, vain muuttuneet rivit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compact, isNew, stationsOf} from '../scripts/vertailu/rindeksi.mjs';

// RX_latest_fi.json -muoto (haettu 23.11.2026), lyhennetty kahteen asemaan.
const RX = {info: {kuvaus: 'x', 'tekijänoikeus': 'Ilmatieteen laitos. Lisenssi Creative Commons BY 4.0', issued: '2026-11-23T17:05:12+0000'},
  data: {KEV: {aika: '2026-11-23T17:05:12+0000', RX: {arvo: 59, aktiivisuustaso: 'matala'}, RXmin: {arvo: 2, aktiivisuustaso: 'matala'},
    RXmax: {arvo: 31, aktiivisuustaso: 'matala'}, asema: 'Kevo'},
    MAS: {aika: '2026-11-23T17:05:12+0000', RX: {arvo: null, aktiivisuustaso: 'Null'}, RXmin: {arvo: 2, aktiivisuustaso: 'matala'},
      RXmax: {arvo: 31, aktiivisuustaso: 'matala'}, asema: 'Maasi'}}};

test('RX: arvot polkuineen, aktiivisuustaso tekstinä, null säilyy, issued infosta', () => {
  const {row} = compact('rx', RX, Date.parse('2026-11-23T17:10:00Z'));
  assert.equal(row.issued, '2026-11-23T17:05:12+0000');
  assert.deepEqual(row.st.KEV.n, {'RX.arvo': 59, 'RXmin.arvo': 2, 'RXmax.arvo': 31});
  assert.equal(row.st.KEV.x['RX.aktiivisuustaso'], 'matala');
  assert.equal(row.st.MAS.n['RX.arvo'], null);
});

test('R-luku: tuntematon muoto luetaan yleisesti, koordinaatit erikseen', () => {
  const R = {data: {KEV: {nimi: 'Kevo', lat: 69.76, lon: 27.01, R: 13, alempi_raja: 55, ylempi_raja: 165, arvio: 'Revontulet epätodennäköisiä', aika: '2026-11-23T21:05:00Z'},
    NUR: {nimi: 'Nurmijärvi', lat: '60.51', lon: '24.66', R: '3', alempi_raja: 60, ylempi_raja: 120}}};
  const {row, coords} = compact('r', R, 0);
  assert.deepEqual(row.st.KEV.n, {R: 13, alempi_raja: 55, ylempi_raja: 165});
  assert.equal(row.st.NUR.n.R, 3);
  assert.deepEqual(coords.NUR, {lat: 60.51, lon: 24.66});
  assert.equal(row.issued, '2026-11-23T21:05:00.000Z');
  assert.equal(row.st.KEV.x.arvio, 'Revontulet epätodennäköisiä');
});

test('taulukkomuoto ja tyhjä syöte', () => {
  assert.deepEqual(stationsOf([{asema: 'Kevo', R: 1}]).map(([id]) => id), ['Kevo']);
  assert.deepEqual(stationsOf(null), []);
  assert.deepEqual(compact('r', {}, 0).row.st, {});
});

test('uusi rivi vain, kun lähteen aika tai arvot muuttuvat', () => {
  const a = {issued: 'A', st: {K: {n: {R: 1}}}};
  assert.equal(isNew(a, null), true);
  assert.equal(isNew(a, {issued: 'A', st: {K: {n: {R: 2}}}}), false);
  assert.equal(isNew({...a, issued: 'B'}, a), true);
  assert.equal(isNew({issued: null, st: {K: {n: {R: 1}}}}, {issued: null, st: {K: {n: {R: 1}}}}), false);
  assert.equal(isNew({issued: null, st: {K: {n: {R: 2}}}}, {issued: null, st: {K: {n: {R: 1}}}}), true);
});
