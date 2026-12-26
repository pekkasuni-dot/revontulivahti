#!/usr/bin/env node
// Kuvakaappaukset testikoista (ks. CLAUDE.md "Testikoot").
//
//   npm run screenshots                     kaikki testikoot, kaikki tilat
//   npm run screenshots -- --quick          vähimmäissetti: 360x640, 430x932, työpöytä
//   npm run screenshots -- --landscape      lisäksi vaakanäkymä 844x390
//   npm run screenshots -- --sizes=360x640,1440x900 --states=kartta,info
//      tilat: kartta, saa, info, asetukset (oletus) + infovihje, karttapohja, kamera, kaynnistys,
//      lahteet (Tietoja ja lähteet -ikkuna auki), tasot-ei-pohjaa, tuuli,
//      nyt (avaruussäälaatikot), kaavio-bz, kaavio-kp, kaavio-vanha (historiakaaviot),
//      tiheys-keski, tiheys-oikea, tiheys-vasen, bz-saapunut, kp24-nyt, kp3-nyt,
//      kp3-arvio, kp3-ennuste, gw-24h (arvoikkuna), pilvi-nyt (pilvisyyskaavio),
//      viikko, viikko-yo2, viikko-yo5 (7 vrk -lista ja tuntinäkymä), yo-kaavio (Tänä yönä V2),
//      malli-kiinni, malli-auki, malli-pilvi (säämallin pikavalinta)
//      tasot, kerros-valikko, kerros-yla, kerros-tuuli, kerros-ecmwf, kerros-puuttuu (tasovalikko ja pilvikerrokset),
//      sumu-valikko, sumu, sumu-ecmwf (sumutaso)
//   npm run screenshots -- --time=2026-10-19T03:30+03:00   simuloitu kello
//   npm run screenshots -- --states=tuuli --views=25.5,67.5,4/25.5,67.5,6   (lon,lat,zoom)
//   npm run screenshots -- --lang=en        käyttöliittymän kieli (fi, en, zh, es, fr)
//   npm run screenshots -- --offline        synteettinen data, ei verkkoa (ks. alla)
//   npm run screenshots -- --no-safe-area   ilman loven/kotipalkin simulointia
//
// Tallentaa docs/kuvakaappaukset/<päivämäärä>/ (ei repossa, .gitignore):
//   <koko>-<tila>.png  + yhteenveto-<tila>.png (kaikki koot rinnakkain).
//
// Toiminta: palvelee repon juurta paikallisesti ja avaa sen Playwrightin
// Chromiumilla. Oletuksena oikea verkko (pohjakartta, NOAA, CDN); data/-
// tiedostot, joita ei ole paikallisesti (botin data on vain gh-pagesilla),
// haetaan julkaistulta sivulta. --offline korvaa kaiken ulkoisen synteettisellä
// datalla (pohjakartta = tyhjä tausta + maiden nimet) - asettelun tarkistukseen
// ympäristössä, josta ei pääse verkkoon.
//
// Service Worker estetään (ei välimuistia ajojen välillä). Lovi/Dynamic Island ja
// kotipalkki simuloidaan Chromiumin CDP-komennolla Emulation.setSafeAreaInsetsOverride
// (env(safe-area-inset-*) saa arvot SAFE_AREA-taulukosta). Kaikki on simulaatiota:
// kosketuseleet, paikannus ja oikea kotipalkki tarkistetaan oikealla puhelimella.
//
// Ensimmäisellä kerralla omalla koneella: npm install && npx playwright install chromium

import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fx from './screenshots/offline-fixtures.mjs';
import { onPoikkeus } from './napautus-poikkeukset.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES_URL = 'https://pekkasuni-dot.github.io/revontulivahti/';

// Testikoot (pystynäkymä) - sama lista kuin CLAUDE.md:ssä.
// insets = oletettu safe-area asennettuna sovelluksena (pahin tapaus):
// iPhone 14 -luokka 47/34, Dynamic Island 59/34, Android tilapalkki 24 +
// eleviiva 16, iPad 24/20. Selaimen välilehdessä arvot ovat yleensä pienemmät.
const SIZES = [
  {id: 'pieni-puhelin', w: 360,  h: 640,  mobile: true,  insets: {top: 24, bottom: 0,  left: 0, right: 0}},
  {id: 'iphone-mini',   w: 375,  h: 812,  mobile: true,  insets: {top: 50, bottom: 34, left: 0, right: 0}},   // Pekan puhelin (13 mini)
  {id: 'iphone',        w: 390,  h: 844,  mobile: true,  insets: {top: 47, bottom: 34, left: 0, right: 0}},
  {id: 'iso-iphone',    w: 430,  h: 932,  mobile: true,  insets: {top: 59, bottom: 34, left: 0, right: 0}},
  {id: 'android',       w: 412,  h: 915,  mobile: true,  insets: {top: 24, bottom: 16, left: 0, right: 0}},
  {id: 'tabletti',      w: 820,  h: 1180, mobile: true,  insets: {top: 24, bottom: 20, left: 0, right: 0}},
  {id: 'tyopoyta',      w: 1440, h: 900,  mobile: false, insets: {top: 0,  bottom: 0,  left: 0, right: 0}},
];
const LANDSCAPE = {id: 'vaaka', w: 844, h: 390, mobile: true, insets: {top: 0, bottom: 21, left: 47, right: 47}};
const QUICK = ['pieni-puhelin', 'iso-iphone', 'tyopoyta'];

// Tilat: mitä avataan ennen kuvaa. Oletuksena DEFAULT_STATES; lisäksi
// karttapohja (valikko auki), kamera (ensimmäisen kameran kortti) ja
// kaynnistys (OSM-maininta logon alla, kuvataan 1,5 s latauksen alusta).
// Napautuksen ja revontuliraportin toimintatesti (tilat napautus-kysely*; nimi säilytetty).
async function napautusKysely(page, mode){
  // Päätös 60/62: napautus avaa revontuliraportin kartan päälle. Päätös 73 (21.11.2026): revontulikysymys poistettu ->
  // vastausnappeja (#alertAsk, .as-grid, data-ans) ei saa olla DOM:ssa.
  const fail = m => { throw new Error('napautus-kysely ' + mode + ': ' + m); };
  const open = () => page.evaluate(() => $('alertSurveyBackdrop').classList.contains('open'));
  const noAsk = async () => { const n = await page.evaluate(() => [document.getElementById('alertAsk') ? 'alertAsk' : '',
    document.querySelectorAll('.as-grid, [data-ans]').length ? '.as-grid/data-ans' : ''].filter(Boolean).join(','));
    if(n) fail('kyselyn elementit yhä DOM:ssa: ' + n); };
  const rep = () => page.evaluate(() => !$('alertReport').hidden && $('alertReportList').textContent);
  const openAid = () => page.evaluate(() => fb.open && fb.tabs[fb.tabIdx] && fb.tabs[fb.tabIdx].data && fb.tabs[fb.tabIdx].data.aid);
  // Päätös 60: napautus EI avaa infoikkunaa (ennen päätös 42: Nyt-välilehti).
  const noInfo = () => page.evaluate(() => !state.infoOpen);
  const msgShown = () => page.evaluate(() => !$('msg').hidden && /hälytys|Revontul|testi/i.test($('msg').textContent));
  const data = o => ({aid: (o.kind || 'now') + '-' + (o.cell || '313_205') + '-' + o.id, kind: o.kind || 'now', cell: o.cell || '313_205', view: 'now',
    sentAt: new Date(Date.now() - (o.ageMin || 0) * 60e3).toISOString(), sig: 'x',
    r_pct: '62', r_pcc: '88', r_at: new Date(Date.now() - (o.ageMin || 0) * 60e3 + 45 * 60e3).toISOString(), r_cloud: '20', r_ok: '2', r_avail: '3',
    r_bz: '-0.6', r_bzm: '-6.4', r_bt: '8.2', r_kp: '3.7',   // päätös 63: bzm (10 min) näytetään, bz (minuutti) ei
    title: 'Revontulia nyt (testi)', body: 'Pitkä ilmoitusteksti, jota ei saa näyttää ikkunassa.', ...(o.survey ? {survey: '1'} : {})});
  const noAnswer = aid => page.evaluate(aid => { const x = fb.inbox.find(y => y.aid === aid); return !x || !('answer' in x || 'sent' in x || 'asked' in x); }, aid);
  const tap = d => page.evaluate(d => window.__pushEmit('notificationActionPerformed', {actionId: 'tap', notification: {data: d}}), d);
  const noNotifText = async () => { const b = await page.evaluate(() => $('alertSurvey').querySelector('.rv-modal-body').textContent.replace(/\s+/g, ' ').trim());
    if(/Pitkä ilmoitusteksti|Revontulia nyt/.test(b)) fail('ilmoituksen teksti ikkunassa: ' + b); return b; };
  await page.waitForFunction(() => typeof fb !== 'undefined' && fb.loaded, null, {timeout: 10000});
  if(mode === 'kylma'){
    // Kylmäkäynnistys: raportti napautetun hälytyksen päälle (vanha testilippu survey = '1' ei enää vaikuta)
    await page.waitForTimeout(4000);
    if(!await open()) fail('ikkuna ei avautunut kylmäkäynnistyksessä');
    if(await openAid() !== 'now-313_205-2000-01-01') fail('väärä hälytys ikkunassa');
    if(!await noInfo()) fail('infoikkuna avautui (päätös 60)');
    const lk = await rep();
    if(!lk || !lk.includes('88') || !lk.includes('3,7')) fail('raportin luvut puuttuvat: ' + lk);
    await noAsk();
    const foc = await page.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.matches(':focus-visible') ? a.id || a.className : ''; });
    if(foc) fail('kohdistuskehys näkyy: ' + foc);
    await noNotifText();
    await page.screenshot({path: page.__shot ? page.__shot('raportti') : undefined}).catch(() => {});
    await page.click('#alertSurveyClose'); await page.waitForTimeout(300);
    if(await open()) fail('X ei sulkenut');
    if(!await noAnswer('now-313_205-2000-01-01')) fail('X kirjasi vastauksen/ohituksen');
    console.log('napautus-kysely-kylma: OK');
    return;
  }
  // Päätös 42 täsmennetty: sovelluksen avaus ei avaa raporttia (natiivissa postilaatikossa erääntynyt coming-…-old)
  await page.waitForTimeout(3500);
  if(await open()) fail('raportti avautui sovelluksen avauksesta');
  await noAsk();
  // Näkyviin palaaminen (visibilitychange) ei myöskään avaa
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(800);
  if(await open()) fail('raportti avautui näkyviin palatessa');
  // Raportin kohde (2026-11-15): oma sijainti (viimeksi tunnettu ruutu) + hälytykselle valittu paikka samassa ruudussa
  await page.evaluate(() => {
    const c = AuroraCore.parseAlertTopic('al' + AuroraCore.ALERT_CELL.ver + '_en_313_205').center;
    alerts.own = true; state.ownLoc = null; alerts.lastCell = {v: 1, key: '313_205', lat: c.lat, lon: c.lon, at: new Date().toISOString()};
    places.list = [...places.list, {id: 'kohde-testi', name: 'Testipaikka', lat: c.lat, lon: c.lon + 0.01, createdAt: '', updatedAt: ''},
      {id: 'kohde-pois', name: 'Eihälytystä', lat: c.lat, lon: c.lon, createdAt: '', updatedAt: ''}];
    alerts.places = [...alerts.places, 'kohde-testi'];
    // Päätös 62: sivut ilmoituskeskuksen hälytyksistä. Kaksi paikkaa samassa toisessa ruudussa (318_200) -> yksi sivu
    // kahdella nimellä; Helsinki ilman hälytystä ei näy.
    alerts.on = true;
    places.list = [...places.list, {id: 'muu-1', name: 'Kilpisjärvi', lat: 69.05, lon: 20.79, createdAt: '', updatedAt: ''},
      {id: 'muu-2', name: 'Saana', lat: 69.04, lon: 20.85, createdAt: '', updatedAt: ''},
      {id: 'muu-3', name: 'Helsinki', lat: 60.17, lon: 24.94, createdAt: '', updatedAt: ''}];
    alerts.places = [...alerts.places, 'muu-1', 'muu-2', 'muu-3'];
  });
  // Ilmoituskeskus: napautetun kopio (n-a), Kilpisjärven ruutu 30 min ja 5 h sitten (sama aid, eri lähetysaika -> kaksi sivua),
  // oma ruutu 150 min sitten (kyselyikkunassa), Androidin ryhmän yhteenveto (ei hälytys). Pyyhittyä ei ole listassa.
  const dA = data({id: 'a'}), dK = data({id: 'k', kind: 'coming', cell: '318_200', ageMin: 30}),
    dK2 = data({id: 'k', kind: 'coming', cell: '318_200', ageMin: 300}), dO = data({id: 'o', kind: 'coming', ageMin: 150});
  await page.evaluate(L => { window.__delivered = L; window.__removed = []; }, [
    {id: 'n-k', tag: '', data: dK}, {id: 'n-a', tag: '', data: dA}, {id: 'n-k2', tag: '', data: dK2}, {id: 'n-o', tag: '', data: dO},
    {id: '1381302273', tag: 'rv-alerts', data: {'android.title': 'Revontulihälytykset'}}]);
  // Tuore hälytys: pelkkä raportti (ei kyselyä, päätös 73)
  await tap(dA); await page.waitForTimeout(3500);
  if(!await noInfo()) fail('napautus avasi infoikkunan (päätös 60)');
  const foc = await page.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.matches(':focus-visible') ? a.id || a.className : ''; });
  if(foc) fail('kohdistuskehys näkyy napautuksen jälkeen: ' + foc);
  if(!await open() || await openAid() !== 'now-313_205-a') fail('raportti ei avautunut napautuksesta: ' + await openAid());
  await noAsk();
  const list = await rep();
  // Päätös 177: V11 (Dev-oletus) näyttää kalibroidun r_pcc:n ja Nyt-herkkyyden ilman prosenttia.
  for(const want of ['88', '20', 'Bz (10 min)−6,4 nT', '8,2 nT', '3,7']) if(!list.includes(want)) fail('raportista puuttuu ' + want + ': ' + list);
  if(!list.includes('Säämallit2/3 ennustaa selkeää')) fail('Säämallit-rivi puuttuu (päätös 120 kohta 12): ' + list);
  if(list.includes('0,6')) fail('minuuttiarvo näkyy raportissa: ' + list);
  // 21.11.2026: kaikki arvorivit aina samassa järjestyksessä; puuttuva arvo "–" (tässä r_south puuttuu viestistä).
  const labels = await page.evaluate(() => [...document.querySelectorAll('#alertReportList dt')].map(x => x.textContent).join('|'));
  if(labels !== 'Kohde|Mahdollisuus|Arvioitu aika|Pilvisyys (mediaani)|Säämallit|Bz (10 min)|Bz etelässä|Bt|Kp') fail('raportin rivit ' + labels);
  if(!list.includes('Bz etelässä–')) fail('puuttuva Bz etelässä ei viivana: ' + list);
  // Päätös 63: korostus vain Mahdollisuus- ja Bz-rivillä käyttäjän luokan mukaan, yhtenäinen palkki, ei lihavointia.
  const hlOf = () => page.evaluate(() => [...document.querySelectorAll('#alertReportList dt.as-hi')].map(x => x.textContent).join('|'));
  // Päätös 177: versiossa 1.1 (V11) Mahdollisuus-riviä ei korosteta (rajat NOAA:n asteikolla, rivi kalibroitu).
  const v11 = await page.evaluate(() => V11.on()), hx = w => v11 ? w.replace('Mahdollisuus|', '') : w;
  if(await hlOf() !== hx('Mahdollisuus|Bz (10 min)')) fail('korostus (Herkkä, 62 % / −6,4 nT): ' + await hlOf());
  const bar = await page.evaluate(() => { const dt = document.querySelector('#alertReportList dt.as-hi'), dd = dt.nextElementSibling,
    a = dt.getBoundingClientRect(), b = dd.getBoundingClientRect();
    return {gap: Math.round((b.left - a.right) * 10) / 10, top: Math.round(a.top - b.top), h: Math.round(a.height - b.height),
      wdt: getComputedStyle(dt).fontWeight, ddCls: dd.className, bg: getComputedStyle(dt).backgroundColor}; });
  if(bar.gap !== 0 || bar.top !== 0 || bar.h !== 0 || bar.wdt !== '400' || bar.ddCls !== 'as-hi' || bar.bg === 'rgba(0, 0, 0, 0)') fail('palkki ' + JSON.stringify(bar));
  const hlCase = async (lv, r) => { await page.evaluate(([lv, r]) => { alerts.sens = {now: lv, bz: lv};
    fbRenderReport({...r, sentAt: new Date().toISOString()}, fb.tabs[fb.tabIdx]); }, [lv, r]); return hlOf(); };
  const B = 'Bz (10 min)';   // päätös 63 täydennys: korostus 10 min keskiarvosta (bzm), minuuttiarvo (bz) ei vaikuta
  const hcases = [['h', {pct: 18, bzm: -2.9}, 'Mahdollisuus|' + B], ['n', {pct: 18, bzm: -2.9}, B], ['v', {pct: 18, bzm: -2.9}, ''],
    ['h', {pct: 8, bzm: -1.6}, B], ['h', {pct: 12, bzm: -1.0}, 'Mahdollisuus|' + B], ['n', {pct: 24, bzm: -2.1}, ''],
    ['h', {pct: 8, bz: -0.3, bzm: -1.2}, B], ['h', {pct: 8, bz: -5.0}, '']];
  for(const [lv, r, want] of hcases){ const got = await hlCase(lv, {...r, cloud: 20, ok: 2, avail: 3, bt: 6.3, kp: 2.7, south: 17});
    if(got !== hx(want)) fail('korostus ' + lv + ' ' + JSON.stringify(r) + ': ' + got + ' != ' + want); }
  await hlCase('h', {pct: 18, bzm: -2.9, cloud: 20, ok: 2, avail: 3, bt: 6.3, kp: 2.7, south: 17});
  await page.screenshot({path: page.__shot ? page.__shot('korostus') : undefined}).catch(() => {});
  // 21.11.2026: raportissa EI takaisin-nuolta, ja otsikko näkyy kokonaan kaikilla kielillä (ei nuolen tai i-napin alla).
  const headCheck = () => page.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); return getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && r.width > 0; };
    const ti = $('alertSurveyTitle'), rg = document.createRange(); rg.selectNodeContents(ti); const tr = rg.getBoundingClientRect(), back = $('alertGlBack');   // tekstin oma alue
    const over = [back, $('alertInfoBtn'), $('alertSurveyClose')].filter(vis).filter(b => { const r = b.getBoundingClientRect();
      return r.left < tr.right && r.right > tr.left && r.top < tr.bottom && r.bottom > tr.top; }).map(b => b.id);
    return {back: vis(back), over, clipped: ti.scrollWidth > ti.clientWidth + 1, title: ti.textContent};
  });
  for(const lang of ['fi', 'en', 'zh', 'es', 'fr']){
    await page.evaluate(l => { setLanguage(l); fbRenderTab(); }, lang); await page.waitForTimeout(150);
    const h = await headCheck();
    if(h.back || h.over.length || h.clipped) fail('raportin otsikko (' + lang + ') ' + JSON.stringify(h));
  }
  await page.evaluate(() => { setLanguage('fi'); fbRenderTab(); }); await page.waitForTimeout(150);
  // i-nappi (päätös 63 täydennys): Selitysten Bz (10 min) -kohta raportin sisään, raportti pysyy auki; takaisin palauttaa sivun.
  const before = await page.evaluate(() => ({idx: fb.tabIdx, c: map.getCenter().toArray().map(v => v.toFixed(5)).join(',')}));
  await page.click('#alertInfoBtn'); await page.waitForTimeout(200);
  const gv = await page.evaluate(() => ({open: $('alertSurveyBackdrop').classList.contains('open'), gl: !$('alertGl').hidden, rep: !$('alertReport').hidden,
    h: [...document.querySelectorAll('#alertGlBody .gl-sec h3')].map(x => x.textContent).join('|'), txt: $('alertGlBody').textContent,
    same: (d => (d.innerHTML = GLOSSARY.filter(glShown).map(glSectionHTML).join(''), d.innerHTML))(document.createElement('div')) === $('alertGlBody').innerHTML.replace(/ flash/g, ''), exp: $('alertInfoBtn').getAttribute('aria-expanded'),
    btn: (r => [Math.round(r.width), Math.round(r.height), Math.round($('alertSurveyClose').getBoundingClientRect().left - r.right)])($('alertInfoBtn').getBoundingClientRect())}));
  const glIds = await page.evaluate(() => [...document.querySelectorAll('#alertGlBody .gl-sec')].map(x => x.dataset.gl).join(','));
  if(glIds !== await page.evaluate(() => GLOSSARY.filter(glShown).map(g => g.id).join(','))) fail('raportin selitykset eivät ole samat kuin infoikkunan: ' + glIds);
  const glTop = await page.evaluate(() => { const b = $('alertSurvey').querySelector('.rv-modal-body'), el = document.querySelector('#alertGlBody [data-gl="bz10"]');
    return {sh: b.scrollHeight, ch: b.clientHeight, st: b.scrollTop, title: $('alertSurveyTitle').textContent, d: Math.round(el.getBoundingClientRect().top - b.getBoundingClientRect().top), flash: el.classList.contains('flash')}; });
  // 18.12.2026: kohdat avattavia, i-napista vain Bz (10 min) auki
  const glOpen = await page.evaluate(() => [...document.querySelectorAll('#alertGlBody .gl-sec')].filter(x => !x.querySelector('.gl-b').hidden).map(x => x.dataset.gl).join());
  if(glOpen !== 'bz10') fail('avoimet selitykset ' + glOpen);
  const hg = await headCheck();
  if(!hg.back || hg.over.length) fail('Selitykset: takaisin-nuoli puuttuu tai peittää otsikon ' + JSON.stringify(hg));
  if(glTop.title !== 'Selitykset' || glTop.d < -2 || (glTop.d > 40 && glTop.st < glTop.sh - glTop.ch - 1) || !glTop.flash) fail('Selitykset-näkymä ei Bz (10 min) -kohdassa ' + JSON.stringify(glTop));
  if(!gv.open || !gv.gl || gv.rep || !/(^|\|)Bz \(10 min\)(\||$)/.test(gv.h) || !/10 minuutin keskiarvo/.test(gv.txt) || !gv.same || gv.exp !== 'true'
    || gv.btn[0] < 44 || gv.btn[1] < 44 || gv.btn[2] < 0) fail('raportin selite ' + JSON.stringify(gv));
  await page.screenshot({path: page.__shot ? page.__shot('selite') : undefined}).catch(() => {});
  await page.click('#alertGlBack'); await page.waitForTimeout(150);
  if((await headCheck()).back) fail('takaisin-nuoli jäi raporttiin paluun jälkeen');
  const after = await page.evaluate(() => ({idx: fb.tabIdx, c: map.getCenter().toArray().map(v => v.toFixed(5)).join(',')}));
  if(JSON.stringify(after) !== JSON.stringify(before)) fail('paluu ei samalle sivulle / kartta liikkui ' + JSON.stringify({before, after}));
  if(await page.evaluate(() => !$('alertGl').hidden || $('alertReport').hidden || !$('alertSurveyBackdrop').classList.contains('open') || $('alertSurveyTitle').textContent !== 'Revontuliraportti')) fail('takaisin raporttiin');
  // Infoikkunan Selityksissä uusi kohta heti kaavion Bz-kohdan perässä; kaavion Bz-selite ennallaan.
  const gi = await page.evaluate(() => { renderGlossary(); const ids = [...document.querySelectorAll('#glBody .gl-sec')].map(x => x.dataset.gl);
    return {ids: ids.join(','), bz: document.querySelector('#glBody [data-gl="bz"] p').textContent}; });
  if(!/,bz,bz10,bt,/.test(gi.ids) || !/^Aurinkotuulen magneettikentän suunta/.test(gi.bz)) fail('Selitykset ' + JSON.stringify(gi));
  await page.evaluate(() => { alerts.sens = {now: 'h', bz: 'h'}; fbRenderTab(); });
  if(!list.startsWith('KohdeOma sijainti (viimeisin tunnettu), Testipaikka') || list.includes('Eihälytystä')) fail('raportin kohde väärin: ' + list);   // päätös 62: saman ruudun kohteet samalla sivulla
  // Tuore paikannus samassa ruudussa -> "Oma sijainti"; tuore sijainti toisessa ruudussa -> ei omaa sijaintia (vanha ruutu ei kelpaa)
  const tg = await page.evaluate(() => {
    const c = alerts.lastCell, saved = state.ownLoc, r = {};
    state.ownLoc = {lat: c.lat, lon: c.lon}; r.fresh = alertTargets('313_205');
    state.ownLoc = {lat: c.lat - 5, lon: c.lon}; r.moved = alertTargets('313_205');
    state.ownLoc = saved; return r;
  });
  if(tg.fresh.join('|') !== 'Oma sijainti|Testipaikka') fail('tuore sijainti: ' + tg.fresh);
  if(tg.moved.join('|') !== 'Testipaikka') fail('siirtynyt sijainti: ' + tg.moved);
  // Toisen ruudun hälytys: ei kohderiviä
  if(await page.evaluate(() => alertTargets('300_100').length)) fail('kohde vieraassa ruudussa');
  // Päätös 62: sivu hälytysilmoitusta kohti (saman ruudun paikat samalla sivulla), nimet + "1 / 4" yläreunassa, nuolet ja pyyhkäisy.
  // Kartta seuraa (päätös 60): kohde näkyvän osan (raportin yläpuolen) keskellä, padding.bottom = raportin korkeus.
  const tabs = () => page.evaluate(() => ({shown: !$('alertReportTabs').hidden, name: $('asTabName').textContent,
    pos: $('asTabPos').textContent, list: $('alertReportList').textContent, idx: fb.tabIdx, ask: !!document.getElementById('alertAsk'),
    prev: $('asPrev').disabled, next: $('asNext').disabled}));
  const mapFit = () => page.evaluate(() => {
    const pg = fb.tabs[fb.tabIdx], p = map.project([pg.lon, pg.lat]), s = $('alertSurvey').getBoundingClientRect(), pad = map.getPadding();
    const mb = $('menuBtn').getBoundingClientRect();
    return {x: Math.round(p.x), y: Math.round(p.y), w: innerWidth, sheetTop: Math.round(s.top), padB: Math.round(pad.bottom), padT: Math.round(pad.top),
      sheetH: Math.round($('alertSurvey').offsetHeight), visMid: Math.round((pad.top + s.top) / 2), menuBottom: Math.round(mb.bottom), moving: map.isMoving()};
  });
  let focusWant = 1;
  const next = async (sel) => { focusWant = (await page.evaluate(() => fb.focusN || 0)) + 1; await page.click(sel); };
  const checkFit = async (label) => {
    // Odotetaan, että sivun kartan siirto on alkanut (fb.focusN kasvaa, rAF voi viivästyä hitaassa selaimessa) ja päättynyt.
    await page.waitForFunction(n => (fb.focusN || 0) >= n && !map.isMoving(), focusWant, {timeout: 20000}).catch(() => {});
    const f = await mapFit();
    if(f.y >= f.sheetTop - 10 || f.y <= f.menuBottom) fail(label + ': kohde ei näkyvässä osassa ' + JSON.stringify(f));
    if(Math.abs(f.y - f.visMid) > 24 || Math.abs(f.x - f.w / 2) > 4) fail(label + ': kohde ei keskellä näkyvää osaa ' + JSON.stringify(f));
    if(Math.abs(f.padB - (f.sheetH + 12)) > 2) fail(label + ': padding.bottom != raportin korkeus ' + JSON.stringify(f));
    return f;
  };
  let tb = await tabs();
  const names = await page.evaluate(() => fb.tabs.map(x => x.name + '@' + x.data.sentAt.slice(11, 16)).join('|'));
  const hm = d => d.sentAt.slice(11, 16);
  const wantNames = ['Oma sijainti (viimeisin tunnettu), Testipaikka@' + hm(dA), 'Kilpisjärvi, Saana@' + hm(dK), 'Oma sijainti (viimeisin tunnettu), Testipaikka@' + hm(dO),
    'Kilpisjärvi, Saana@' + hm(dK2)].join('|');
  if(names !== wantNames) fail('sivut ' + names + ' != ' + wantNames);
  if(!tb.shown || tb.pos !== '1 / 4' || tb.name !== 'Oma sijainti (viimeisin tunnettu), Testipaikka' || !tb.prev || tb.next || tb.ask) fail('sivu 1 ' + JSON.stringify(tb));
  if(!tb.list.startsWith('KohdeOma sijainti (viimeisin tunnettu), Testipaikka')) fail('sivun 1 kohde ' + tb.list);
  await checkFit('sivu 1');
  if(await page.evaluate(() => state.infoOpen)) fail('infoikkuna auki');
  const removed = () => page.evaluate(() => window.__removed.join(','));
  if(await removed() !== 'n-a') fail('nähty sivu 1 ei poistanut ilmoitusta: ' + await removed());
  await next('#asNext'); await page.waitForTimeout(150);
  tb = await tabs();
  if(tb.idx !== 1 || tb.pos !== '2 / 4' || !tb.list.startsWith('KohdeKilpisjärvi, Saana') || !tb.list.includes('88') || tb.list.includes('Helsinki') || tb.ask)
    fail('sivu 2 (toinen ruutu, kaksi nimeä) ' + JSON.stringify(tb));
  await checkFit('sivu 2');
  if(await removed() !== 'n-a,n-k') fail('sivu 2 ei poistanut: ' + await removed());
  await next('#asNext'); await page.waitForTimeout(150);
  tb = await tabs();
  // Vanha hälytys (150 min, ehdot eivät enää päde): sivu näkyy lähetyshetken luvuilla, ei kyselyä (päätös 73).
  if(tb.idx !== 2 || tb.pos !== '3 / 4' || tb.ask || !tb.list.includes('88')) fail('sivu 3 (vanha) ' + JSON.stringify(tb));
  // Pieni näyttö (360 x 640): raportti peittää lähes koko kartan -> keskitystä ei voi mitata, vain että siirto tehtiin.
  if(await page.evaluate(() => innerHeight - $('alertSurvey').offsetHeight >= 200)) await checkFit('sivu 3');
  else await page.waitForFunction(n => (fb.focusN || 0) >= n, focusWant, {timeout: 5000}).catch(() => fail('sivu 3: kartta ei siirtynyt'));
  await page.screenshot({path: page.__shot ? page.__shot('valilehti') : undefined}).catch(() => {});
  // Vähennetty liike: sivun vaihto hyppää ilman animaatiota (kartta ei liiku heti vaihdon jälkeen, kohde jo paikallaan)
  await page.emulateMedia({reducedMotion: 'reduce'});
  await next('#asNext');
  await page.waitForFunction(n => (fb.focusN || 0) >= n, focusWant, {timeout: 5000}).catch(() => {});
  const fr = await mapFit();
  if(fr.moving) fail('vähennetty liike: kartta animoi ' + JSON.stringify(fr));
  await checkFit('vähennetty liike');
  await page.emulateMedia({reducedMotion: 'no-preference'});
  tb = await tabs();
  if(tb.pos !== '4 / 4' || !tb.list.startsWith('KohdeKilpisjärvi, Saana') || tb.ask || !tb.next) fail('sivu 4 (sama ruutu, eri aika) ' + JSON.stringify(tb));
  // Kaikki nähdyt pois ilmoituskeskuksesta; Androidilla myös ryhmän yhteenveto, kun hälytyksiä ei enää ole.
  await page.waitForTimeout(200);
  const wantRm = 'n-a,n-k,n-o,n-k2' + (mode === 'android' ? ',1381302273' : '');
  if(await removed() !== wantRm) fail('poistetut ' + await removed() + ' != ' + wantRm);
  for(let k = 0; k < 3; k++){ await page.click('#asPrev'); await page.waitForTimeout(120); }
  await page.waitForFunction(() => !map.isMoving(), null, {timeout: 4000}).catch(() => {});
  await page.evaluate(() => { const el = $('alertReport'), T = (x, type) => { const t = new Touch({identifier: 1, target: el, clientX: x, clientY: 300});
    el.dispatchEvent(new TouchEvent(type, {bubbles: true, touches: type === 'touchstart' ? [t] : [], changedTouches: [t]})); };
    T(220, 'touchstart'); T(100, 'touchend'); });   // pyyhkäisy vasemmalle -> seuraava
  if((await tabs()).idx !== 1) fail('pyyhkäisy');
  await page.click('#asPrev'); await page.waitForTimeout(150);
  await page.waitForFunction(() => !map.isMoving(), null, {timeout: 4000}).catch(() => {});
  if((await tabs()).idx !== 0) fail('pyyhkäisy takaisin');
  if(!/Lähetetty klo/.test(await page.evaluate(() => $('alertReportSent').textContent))) fail('lähetysaika puuttuu');
  await noNotifText();
  await page.screenshot({path: page.__shot ? page.__shot('raportti') : undefined}).catch(() => {});
  if(await page.evaluate(() => document.querySelectorAll('.rv-modal-backdrop.open').length) !== 1) fail('useampi ikkuna auki');
  await page.click('#alertSurveyClose'); await page.waitForTimeout(300);
  if(await open()) fail('X ei sulkenut raporttia');
  if(!await noAnswer('now-313_205-a') || !await noAnswer('coming-313_205-o')) fail('X kirjasi vastauksen/ohituksen');
  // Päätös 60: sulkeminen poistaa täytteen liikuttamatta karttaa ruudulla
  const pz = await page.evaluate(() => { const p = map.getPadding(); return p.top + p.bottom + p.left + p.right; });
  if(pz !== 0) fail('täyte jäi sulkemisen jälkeen ' + pz);
  // Bz-arvo puuttuu viestistä (päätös 56): Bz- ja Bt-rivit puuttuvat, muu raportti näkyy. Ilmoituskeskus nyt tyhjä (nähdyt
  // poistettu) -> yksi sivu, ei nuolia eikä indikaattoria (päätös 62).
  await tap((d => { delete d.r_bz; delete d.r_bzm; delete d.r_bt; return d; })(data({id: 'z'}))); await page.waitForTimeout(1500);
  const lz = await rep();
  // Päätös 63 täydennys: vanha hälytys ilman keskiarvoa -> Bz (10 min) "–" ilman korostusta
  if(!lz || !lz.includes('Bz (10 min)–') || (await hlOf()).includes('Bz') || !lz.includes('Bt–') || !lz.includes('88') || await page.evaluate(() => fb.tabs.length !== 1 || !$('alertReportTabs').hidden)) fail('Bz puuttuu / yksi sivu: ' + lz);
  await page.click('#alertSurveyClose'); await page.waitForTimeout(300);
  // Android: ilmoitus sovelluksen ollessa auki ei näytä tekstiä (#msg)
  await page.evaluate(d => window.__pushEmit('notificationReceived', {notification: {title: d.title, body: d.body, data: d}}), data({id: 'r'}));
  await page.waitForTimeout(300);
  if(await msgShown()) fail('ilmoituksen teksti viestilaatikossa');
  // Entinen kyselyn aikaikkuna (Tulossa, 2 h) -> pelkkä raportti
  await tap(data({id: 'b', kind: 'coming', ageMin: 120})); await page.waitForTimeout(1500);
  if(!await open() || await openAid() !== 'coming-313_205-b' || !await rep()) fail('raportti ei avautunut (2 h vanha)');
  await noAsk(); await noNotifText();
  await page.click('#alertSurveyClose'); await page.waitForTimeout(300);
  // Napautus ilman raportin lukuja (r_pct puuttuu) -> ei ikkunaa (ennen pelkkä kysely)
  await tap((d => { for(const k of Object.keys(d)) if(k.startsWith('r_')) delete d[k]; return d; })(data({id: 'e', ageMin: 120})));
  await page.waitForTimeout(1500);
  if(await open()) fail('ikkuna avautui ilman raportin lukuja');
  // Vanha testilippu survey = '1': raportti kuten ennenkin, ei kyselyä
  await tap(data({id: 'c', survey: true})); await page.waitForTimeout(1500);
  if(!await open() || await openAid() !== 'now-313_205-c' || !await rep()) fail('testilipun hälytys ei avannut raporttia');
  await noAsk();
  if(mode === 'android'){
    // Androidin navigointipalkki (SystemBars antaa --safe-area-inset-bottom, env() = 0): raportin viimeinen rivi palkin yläpuolella
    await page.evaluate(() => document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px'));
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({b: Math.max(...[...document.querySelectorAll('#alertReportList dd')].map(x => x.getBoundingClientRect().bottom)),
      h: innerHeight, bar: $('infoBar').getBoundingClientRect().bottom}));
    if(r.b > r.h - 48) fail('raportti navigointipalkin alla ' + JSON.stringify(r));
    await page.screenshot({path: page.__shot ? page.__shot('navpalkki') : undefined}).catch(() => {});
    // 2. korjaus (11.11.): muuttuja ON olemassa mutta arvo 0px (Dev-latain siirsi nollan) ja env() = 0 -> varakorkeus 48 px,
    // koska WebView kattaa koko näytön. Ennen: "muuttuja olemassa" -> --sab 0 -> sisältö palkin alla.
    const btnBottom = () => page.evaluate(() => ({b: Math.max(...[...document.querySelectorAll('#alertReportList dd')].map(x => x.getBoundingClientRect().bottom)),
      h: innerHeight, scr: screen.height, bar: $('infoBar').getBoundingClientRect().bottom, sab: getComputedStyle($('edgeGuard')).height, src: SAB_FIX.src, px: SAB_FIX.px}));
    await page.evaluate(() => { document.documentElement.style.setProperty('--safe-area-inset-bottom', '0px'); sabFix(); });
    await page.waitForTimeout(500);
    let r0 = await btnBottom();
    // Kokoon simuloitu kotipalkki (env > 0) -> env voittaa, varakorkeutta ei käytetä; muuten 48 px.
    const envB = await page.evaluate(() => sabMeasure());
    const want = envB >= 1 ? envB : 48;
    if(r0.src !== (envB >= 1 ? 'muuttuja' : 'vara') || r0.px !== (envB >= 1 ? 0 : 48) || r0.b > r0.h - want || r0.bar > r0.h - want)
      fail('0px-muuttuja: raportti/alapalkki palkin alla ' + JSON.stringify({...r0, envB}));
    // Uusi käännös: natiivi mittaus voittaa (eleviiva 24 px)
    await page.evaluate(() => { appSettingsPlugin.p = {insets: async () => ({overlap: 24, navBottom: 24, sysBottom: 24})}; sabFix(); });
    await page.waitForTimeout(500);
    r0 = await btnBottom();
    if(r0.src !== 'natiivi' || r0.px !== 24 || r0.b > r0.h - 24) fail('natiivi mittaus ei käytössä ' + JSON.stringify(r0));
    // Natiivi: ei peittoa (Capacitor täytti ikkunan reunan) -> ei lisätilaa
    await page.evaluate(() => { appSettingsPlugin.p = {insets: async () => ({overlap: 0, navBottom: 48, sysBottom: 48})}; sabFix(); });
    await page.waitForTimeout(500);
    if((await btnBottom()).px !== 0) fail('natiivi peitto 0 ei nollannut');
    // Vanha käännös ilman insets-metodia + WebView ei kata koko näyttöä -> ei varakorkeutta
    await page.evaluate(() => { appSettingsPlugin.p = null; Object.defineProperty(screen, 'height', {get: () => innerHeight + 48, configurable: true}); sabFix(); });
    await page.waitForTimeout(500);
    if((await btnBottom()).px !== 0) fail('varakorkeus vaikka palkki ei ole sisällön päällä');
    await page.evaluate(() => { delete screen.height; document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px'); sabFix(); });
    await page.waitForTimeout(300);
  }
  await page.click('#alertSurveyClose'); await page.waitForTimeout(300);
  if(await open()) fail('X ei sulkenut lopussa');
  if(await msgShown()) fail('ilmoituksen teksti viestilaatikossa lopussa');
  console.log('napautus-kysely-' + mode + ': OK');
}
// Opastus (päätös 50, 2026-11-13): tervetuloa-alaikkuna avautuu itsestään (ei rv-intro), kuva joka vaiheesta,
// tarkistukset: teksti enintään 2 riviä, kupla ruudulla eikä peitä aukkoa, aukko kohteen kohdalla, viimeisessä
// vaiheessa sijaintilupa (simuloitu 'prompt') ja rv-intro tallentuu. mode 'asetukset': uudelleen Asetusten riviltä.
async function opastus(page, mode){
  const fail = m => { throw new Error('opastus' + (mode ? '-' + mode : '') + ': ' + m); };
  if(mode === 'asetukset'){
    await page.evaluate(() => localStorage.setItem('rv-intro', '1'));
    await openLayers(page); await lmClick(page, 'settings');
    const h = await page.evaluate(() => $('introNavRow').getBoundingClientRect().height);
    if(h < 52) fail('rivi ' + h + ' px');
    await page.screenshot({path: page.__shot('rivi')});
    await page.click('#introNavRow'); await page.waitForTimeout(600);
    if(!await page.evaluate(() => $('introSheetBackdrop').classList.contains('open') && state.openMenu !== 'layerMenu')) fail('tervetuloikkuna ei auennut Asetuksista');
    await page.click('#introSheetShow'); await page.waitForTimeout(600);
    if(!await page.evaluate(() => intro.active && intro.step === 0 && state.openMenu !== 'layerMenu')) fail('kierros ei alkanut Asetuksista');
    // Lupa jo annettu (testin konteksti) -> Valmis-vaiheessa ei korostusta, kupla keskellä, teksti intro.s.done.
    await page.evaluate(() => introShowStep(INTRO_STEPS.length - 1)); await page.waitForTimeout(700);
    const d = await page.evaluate(() => ({empty: $('introHole').classList.contains('empty'), txt: $('introText').textContent, want: t('intro.s.done'), skip: $('introSkip').hidden}));
    if(!d.empty || d.txt !== d.want || !d.skip) fail('Valmis ilman lupakyselyä ' + JSON.stringify(d));
    await page.screenshot({path: page.__shot('valmis')});
    await page.click('#introNext'); await page.waitForTimeout(300);
    if(await page.evaluate(() => intro.active || !$('introTour').hidden)) fail('Valmis ei lopettanut');
    await page.click('#introNavRow', {force: true}).catch(() => {});
    await openLayers(page); await lmClick(page, 'settings'); await page.click('#introNavRow'); await page.waitForTimeout(600); await page.click('#introSheetShow'); await page.waitForTimeout(600);
    await page.click('#introSkip'); await page.waitForTimeout(300);
    if(await page.evaluate(() => intro.active || !$('introTour').hidden)) fail('Ohita ei lopettanut');
    console.log('opastus-asetukset: OK');
    return;
  }
  await page.waitForFunction(() => $('introSheetBackdrop').classList.contains('open'), null, {timeout: 20000}).catch(() => fail('tervetuloa-ikkuna ei avautunut'));
  await page.waitForTimeout(500);
  await page.screenshot({path: page.__shot('0-tervetuloa')});
  // Sijaintilupaa ei ole vielä kysytty -> viimeisessä vaiheessa "Salli sijainti".
  await page.evaluate(() => { const q = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = d => d && d.name === 'geolocation' ? Promise.resolve({state: 'prompt'}) : q(d);
    state.ownLoc = null; if(state.ownMarker) state.ownMarker.remove(); });
  await page.click('#introSheetShow'); await page.waitForTimeout(700);
  const N = await page.evaluate(() => INTRO_STEPS.length);
  for(let i = 0; i < N; i++){
    const r = await page.evaluate(() => {
      const b = $('introBubble').getBoundingClientRect(), h = $('introHole').getBoundingClientRect(), tx = $('introText');
      const lh = parseFloat(getComputedStyle(tx).lineHeight);
      const ov = !(b.bottom <= h.top || b.top >= h.bottom || b.right <= h.left || b.left >= h.right);
      return {step: intro.step, lines: Math.round(tx.getBoundingClientRect().height / lh), b: [b.left, b.top, b.right, b.bottom].map(Math.round),
        hole: [h.width, h.height].map(Math.round), ov, W: innerWidth, H: innerHeight, txt: tx.textContent, next: $('introNext').textContent,
        infoOpen: state.infoOpen,
        ctl: (() => { const bx = el => { if(!el || el.hidden) return null; const q = el.getBoundingClientRect(); return {top: Math.round(q.top + q.height / 2), w: Math.round(q.width), h: Math.round(q.height)}; };
          return {skip: bx($('introSkip')), next: bx($('introNext')), count: bx($('introCount')), countLh: parseFloat(getComputedStyle($('introCount')).lineHeight) || 18}; })()};
    });
    if(r.step !== i) fail('vaihe ' + r.step + ' != ' + i);
    if(r.lines > 3) fail(`vaihe ${i + 1}: ${r.lines} riviä "${r.txt}"`);   // päätös 50: enintään 3 riviä (15.11.)
    // Ohita ja Seuraava samalla rivillä, molemmat >= 44 px (päätös 28); vaihelaskuri yhdellä rivillä.
    if(r.ctl.skip && Math.abs(r.ctl.skip.top - r.ctl.next.top) > 2) fail(`vaihe ${i + 1}: Ohita ja Seuraava eri riveillä`);
    for(const [k, b] of Object.entries(r.ctl)) if(b && (b.w < 44 || b.h < 44) && k !== 'count') fail(`vaihe ${i + 1}: ${k} ${b.w}x${b.h}`);
    if(r.ctl.count.h > r.ctl.countLh * 1.5) fail(`vaihe ${i + 1}: vaihelaskuri katkeaa`);
    if(r.b[0] < 11 || r.b[2] > r.W - 11 || r.b[1] < 0 || r.b[3] > r.H) fail(`vaihe ${i + 1}: kupla ruudun ulkopuolella ${r.b}`);
    if(i < N - 1 && (!r.hole[0] || !r.hole[1])) fail(`vaihe ${i + 1}: ei aukkoa`);
    if(i === N - 1 && r.hole[0]) fail('Valmis-vaiheessa korostus');
    if(i === 2 && r.hole[1] > 80) fail('vaihe 3: aukko ei rajaudu välilehtien riviin (' + r.hole[1] + ' px)');
    if(r.ov && r.hole[0]) fail(`vaihe ${i + 1}: kupla peittää kohteen`);
    if(i === 1 && r.infoOpen) fail('vaihe 2: infoikkuna jo auki');
    if(i === 2 && !r.infoOpen) fail('infoikkuna ei auennut');
    await page.screenshot({path: page.__shot(`${i + 1}`)});
    if(i < N - 1) await page.click('#introNext');
    await page.waitForTimeout(700);
  }
  const last = await page.evaluate(() => $('introNext').textContent);
  if(last !== await page.evaluate(() => t('intro.allowLoc'))) fail('viimeinen nappi ' + last);
  await page.click('#introNext'); await page.waitForTimeout(1500);
  const end = await page.evaluate(() => ({seen: localStorage.getItem('rv-intro'), hidden: $('introTour').hidden, loc: !!state.ownLoc, info: state.infoOpen}));
  if(end.seen !== '1' || !end.hidden || end.info) fail('lopetus ' + JSON.stringify(end));
  if(!end.loc) fail('sijaintia ei haettu Salli sijainti -napista');
  console.log('opastus: OK');
}
const STATES = {
  // Päätös 192: pisaravalikko (lib/menu-drop.js). Valikko peittää napin, nappi piilossa auki ollessa ja takaisin suljettaessa, mikään
  // tilapäinen ei jää. Kuvat myös kasvun ja sulun vaiheista (requestAnimationFrame askelletaan käsin, 1/60 s ruutua kohti).
  'pisaravalikko': async page => {
    const fail = m => { throw new Error('pisaravalikko: ' + m); };
    await page.waitForFunction(() => window.MenuDrop && window.AuroraGlass);
    await page.evaluate(() => {
      setProTestMode('pro'); if($('dbgPanel')) $('dbgPanel').style.display = 'none';
      const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
      let q = null, id = 1e9, t = 0;
      window.requestAnimationFrame = f => { if(!q) return raf(f); q.set(++id, f); return id; };
      window.cancelAnimationFrame = i => { if(q && q.delete(i)) return; caf(i); };
      window.__hold = () => { q = new Map(); t = performance.now(); };
      window.__step = n => { for(let i = 0; i < n; i++){ t += 1000 / 60; const fs = [...q.values()]; q.clear(); fs.forEach(f => f(t)); } };
      window.__free = () => { const fs = q ? [...q.values()] : []; q = null; fs.forEach(f => raf(f)); };
    });
    const film = async (name, steps) => { let n = 0; for(const s of steps){ await page.evaluate(k => __step(k), s - n); n = s; await page.waitForTimeout(60); await page.screenshot({path: page.__shot(name + '-' + String(s).padStart(2, '0'))}); } };
    const check = async (name, open, menu, btn, inset, close) => {
      await page.evaluate(() => __hold()); await open(); await film(name + '-auki', [1, 2, 3, 4, 5, 6, 7, 9, 11, 14]);
      await page.evaluate(() => __free()); await page.waitForTimeout(800); await page.screenshot({path: page.__shot(name)});
      const m = await page.evaluate(([menu, btn, inset]) => {
        const q = document.querySelector(menu), r = q.getBoundingClientRect(), b = document.querySelector(btn), a = layoutRect(b), g = document.querySelector('.md-blob').getBoundingClientRect();
        return {edge: +(r.right - a.right + inset).toFixed(1), covers: r.top <= a.top + inset + 1 && r.bottom >= a.bottom - inset - 1, hidden: getComputedStyle(b).visibility, blob: Math.abs(g.width - r.width) + Math.abs(g.left - r.left) + Math.abs(g.height - r.height),
          left: r.left, top: r.top, bottom: innerHeight - r.bottom, w: r.width, clip: [...q.querySelectorAll('.opt-item')].some(e => e.scrollWidth > e.clientWidth + 1), style: q.style.filter + q.style.clipPath + q.style.transform,
          hit: (() => { const i = q.querySelector('.opt-item').getBoundingClientRect(); return !!document.elementFromPoint(i.left + 40, i.top + 20).closest(menu); })()};
      }, [menu, btn, inset]);
      console.log(name, JSON.stringify(m));
      if(Math.abs(m.edge) > 1 || !m.covers) fail(name + ' ei peitä nappia tai reuna väärin');
      if(m.hidden !== 'hidden') fail(name + ' nappi näkyvissä valikon alla');
      if(m.blob > 1 || m.style || m.clip || !m.hit || m.left < 7 || m.top < 7 || m.bottom < 0) fail(name + ' lepotila');
      await page.evaluate(() => __hold()); await close(); await film(name + '-kiinni', [1, 3, 5, 6]);
      await page.evaluate(() => __free()); await page.waitForTimeout(500);
      const e = await page.evaluate(([menu, btn]) => { const q = document.querySelector(menu), b = document.querySelector(btn); return {blob: document.querySelectorAll('.md-blob').length, shown: q.offsetWidth, cls: q.className, style: q.getAttribute('style'), parent: q.parentNode === document.body, btn: getComputedStyle(b).visibility}; }, [menu, btn]);
      console.log(name + ' kiinni', JSON.stringify(e));
      if(e.blob || e.shown || /md-/.test(e.cls) || e.btn !== 'visible' || (menu !== '#modelQuick' && e.parent)) fail(name + ' jäi jotain sulkeutuessa');
    };
    await cloudsOn(page);
    await check('malli', () => page.evaluate(() => $('modelSrcBtn').click()), '#modelQuick', '#modelSrcBtn', 0, () => page.evaluate(() => setModelQuickOpen(false)));
    await page.evaluate(() => setInfoOpen(true)); await page.waitForTimeout(600);
    await page.click('#tabBtnNight'); await page.waitForTimeout(900);
    await check('yo', () => page.evaluate(() => document.querySelector('#nightSum .nt-src-btn').click()), '#modelQuick', '#nightSum .nt-src-btn', 0, () => page.evaluate(() => setModelQuickOpen(false)));
    await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(500);
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(500);
    await check('kieli', () => page.evaluate(() => $('langPickBtn').click()), '#langList', '#langPickBtn', 0, () => page.evaluate(() => document.querySelector('#langList .opt-item[aria-selected="true"]').click()));
    // Oikea napautus (hiiri) ja valinta: asetusikkuna pysyy auki, kieli vaihtuu. Painetun rivin korostus 10 px valikon reunoista.
    await page.click('#langPickBtn'); await page.waitForTimeout(600);
    const hb = await page.locator('#langList .opt-item').first().boundingBox(), mb = await page.locator('#langList').boundingBox();
    await page.mouse.move(hb.x + 60, hb.y + 20); await page.mouse.down(); await page.waitForTimeout(150); await page.screenshot({path: page.__shot('korostus')});
    const hi = await page.evaluate(() => getComputedStyle(document.querySelector('#langList .opt-item:active') || document.body).backgroundImage);
    await page.mouse.move(5, 300); await page.mouse.up(); await page.waitForTimeout(500);
    if(Math.abs(hb.x - mb.x - 10) > 1 || Math.abs(hb.y - mb.y - 10) > 1 || !/gradient/.test(hi)) fail('rivin korostus ' + JSON.stringify([hb, mb, hi]));
    if(!await page.evaluate(() => $('langList').offsetWidth)) await page.click('#langPickBtn'), await page.waitForTimeout(600); await page.click('#langList .opt-item:not([aria-selected="true"])'); await page.waitForTimeout(700);
    if(!await page.evaluate(() => state.openMenu === 'layerMenu' && $('langPickBtn').offsetWidth > 0 && getComputedStyle($('langPickBtn')).visibility === 'visible')) fail('asetukset sulkeutuivat kielen valinnasta');
    await page.evaluate(() => closeMenu()); await page.waitForTimeout(500);
    await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(1200);
    await check('kamerat', () => page.evaluate(() => $('camSortBtn').click()), '#camSortList', '#camSortBtn', 2, () => page.evaluate(() => closePop(true)));
    // Kytkin pois: päätöksen 188 valikko napin alle.
    await page.evaluate(() => { localStorage.setItem('rv-drop', '0'); $('camSortBtn').click(); }); await page.waitForTimeout(500);
    if(await page.evaluate(() => document.querySelectorAll('.md-blob').length || !$('camSortList').offsetWidth)) fail('kytkin pois ei palauta vanhaa valikkoa');
    console.log('pisaravalikko: OK');
  },
  // Päätös 188: pudotusvalikot lasina. Oikea reuna = napin näkyvä oikea reuna, leveys sisällön mukaan, valintamerkki
  // vasemmalla, mahtuu näyttöön. Ajo: --states=pudotusvalikot (lasi aina päällä), myös --lang ja --sizes=360x640.
  'pudotusvalikot': async page => {
    const fail = m => { throw new Error('pudotusvalikot: ' + m); };
    await page.waitForFunction(() => document.documentElement.classList.contains('glass'));
    await page.evaluate(() => { setProTestMode('pro'); if($('dbgPanel')) $('dbgPanel').style.display = 'none'; });
    const check = async (name, menu, btn, inset = 0) => {
      await page.waitForTimeout(500);
      const m = await page.evaluate(async ([menu, btn, inset]) => {
        const q = document.querySelector(menu); await Promise.all(q.getAnimations().map(a => a.finished));
        const r = q.getBoundingClientRect(), b = layoutRect(document.querySelector(btn));
        const it = [...q.querySelectorAll('.opt-item')], sel = q.querySelector('[aria-selected="true"]');
        const used = Math.max(...it.map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right; }));
        return {w: Math.round(r.width), edge: +(r.right - (b.right - inset)).toFixed(1), left: r.left, top: r.top, bottom: innerHeight - r.bottom, spare: Math.round(r.right - used),
          check: sel.querySelector('.oi-check').getBoundingClientRect().left < sel.querySelector('span').getBoundingClientRect().left,
          clip: it.some(e => e.scrollWidth > e.clientWidth + 1), rows: it.map(e => Math.round(e.getBoundingClientRect().height))};
      }, [menu, btn, inset]);
      console.log(name, JSON.stringify(m));
      await page.screenshot({path: page.__shot(name)});
      if(Math.abs(m.edge) > .6) fail(name + ' oikea reuna ' + m.edge);
      if(m.left < 7 || m.top < 0 || m.bottom < 0 || m.clip) fail(name + ' ei mahdu');
      if(!m.check) fail(name + ' valintamerkki ei vasemmalla');
      if(m.spare > 40) fail(name + ' tarpeettoman leveä ' + m.spare);
    };
    await cloudsOn(page);
    await page.click('#modelSrcBtn'); await check('malli', '#modelQuick', '#modelSrcBtn');
    await page.evaluate(() => { setModelQuickOpen(false); setInfoOpen(true); }); await page.waitForTimeout(600);
    await page.click('#tabBtnNight'); await page.waitForTimeout(900);
    await page.click('#nightSum .nt-src-btn'); await check('yo', '#modelQuick', '#nightSum .nt-src-btn');
    await page.evaluate(() => { setModelQuickOpen(false); setInfoOpen(false); }); await page.waitForTimeout(500);
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(500);
    await page.click('#langPickBtn'); await check('kieli', '#langList', '#langPickBtn');
    await page.click('#langList .opt-item[aria-selected="true"]'); await page.waitForTimeout(200);
    if(await page.evaluate(() => $('langList').offsetWidth)) fail('kielivalikko ei sulkeutunut');
    await page.evaluate(() => closeMenu()); await page.waitForTimeout(500);
    await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(1200);
    await page.click('#camSortBtn'); await check('kamerat', '#camSortList', '#camSortBtn', 2);
    console.log('pudotusvalikot: OK');
  },
  kartta:    async () => {},
  opastus: async page => { await opastus(page); },
  'opastus-asetukset': async page => { await opastus(page, 'asetukset'); },
  // Tasovalikko (2026-10-24, ☰): sama kuin "saa" ja "karttapohja" ennen.
  saa:       async page => { await openLayers(page); },
  tasot:     async page => { await openLayers(page); },
  info:      async page => { await page.click('#infoBar'); },
  'info-koko': async page => { await page.click('#infoBar'); await page.waitForTimeout(400); await page.evaluate(() => document.getElementById('info').classList.add('full')); },
  // Infoikkuna, kytkin ilman valittua pistettä: "Valittu piste" himmeä ja
  // sen napautuksen vihje koordinaattirivillä.
  infovihje: async page => {
    await page.evaluate(() => { if(state.point) clearPoint(); });
    await page.click('#infoBar');
    await page.waitForTimeout(400);
    await page.click('#locPointBtn', {force: true});   // aria-disabled -> force
  },
  asetukset: async page => { await openLayers(page); await lmClick(page, 'settings'); },
  karttapohja: async page => { await openLayers(page); },
  // Tuulianimaatio näkyviin: tuuli päälle, pilvet pois (hiukkaset erottuvat), valikko kiinni.
  tuuli:     async page => { await layersOn(page, {wind: true, clouds: false}); },
  // Tuulilippu näyttää valitun korkeuden ("Tuuli 5,5 km").
  'tuuli-lippu': async page => {
    await openLayers(page); await lmClick(page, 'wind', '500'); await page.click('#menuBtn'); await page.waitForTimeout(800);
    await pointLeft(page);
  },
  lahteet:   async page => { await openLayers(page); await lmClick(page, 'about'); },   // näkymä paneelin sisällä
  // Selite tasovalikon päällä (pilvet), paneeli jää auki.
  // Tietoa tasoista -näkymä otsikon i-napista (2026-10-25).
  'tasot-info': async page => { await openLayers(page); await page.click('#lmInfoBtn'); await page.waitForTimeout(300); },
  // Sama vieritettynä Pilvet ja sumu -osioon (2026-10-25).
  'tasot-info-pilvet': async page => { await openLayers(page); await page.click('#lmInfoBtn'); await page.waitForTimeout(300);
    await page.click('#lmiTog-clouds'); await page.waitForTimeout(200);   // aiheet avattavia (2026-11-20)
    await page.evaluate(() => document.querySelector('.lmi-h[data-lmi="clouds"]').scrollIntoView({block: 'start'})); await page.waitForTimeout(200); },
  // Päätös 103 (29.11.2026): asetus "Näytä pikapalkki" poistettu; vanha tallennettu arvo pois (rv-quickbar = 0, init-skripti)
  // ei piilota pikapalkkia. Kuva: kartta + Asetukset.
  'pikapalkki-pois': async page => {
    if(await page.evaluate(() => $('cloudsBtn').classList.contains('btn-off') || !$('cloudsBtn').getClientRects().length)) throw new Error('pikapalkki piilossa');
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(300);
  },
  // Tasovalikossa ei Pohjakartta-osiota (2026-11-11, päätös 44): yksi pohja, ei ilmakuvaa.
  'tasot-ei-pohjaa': async page => {
    await openLayers(page);
    const r = await page.evaluate(() => ({style: !!document.querySelector('#lmBody [data-act="style"]'),
      groups: layerModel().map(g => g.id).join(), key: (switchMapStyle('satellite'), state.mapStyleKey)}));
    if(r.style || r.groups !== 'aurora,clouds,windToggle,cameras' || r.key !== 'general') throw new Error('tasot-ei-pohjaa: ' + JSON.stringify(r));
    await page.waitForTimeout(1200);
  },
  // Kamerat (2026-10): kolme korttityyppiä, ei-aktiiviset ja kartta (--offline --kameratila).
  'kamera-still': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('longyearbyen-kho')); await page.waitForTimeout(800); },
  'kamera-kuva':  async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('levi')); },
  'kamera-video': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('kilpisjarvi')); },
  'kamera-off':   async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('posio')); },
  'kamera-vanha': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('aikhal')); await page.click('#cameraCardHeavy'); await page.waitForTimeout(800); },
  'kamera-eikuvaa': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('gillam')); await page.waitForTimeout(800); },
  'kamera-abisko': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('abisko-aurora-sky-station')); await page.waitForTimeout(800); },
  'kamera-raskas': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('isle-royale')); await page.waitForTimeout(800); },
  // YouTube-upotus: suora youtube-nocookie-iframe (välisivu poistettu 22.11.2026); vain kelvollinen tunnus hyväksytään.
  // Päätös 66 (20.11.2026): soitin upotetaan heti kortin avautuessa (ei napautusta), mykistettynä ilman ohjaimia.
  'kamera-upotus': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('kilpisjarvi')); await page.waitForTimeout(1200);
    const vw = await page.evaluate(() => { const v = $('cameraCardView'); return {hidden: v.hidden, txt: v.textContent, ok: v.textContent === t('cam.view.N'),
      below: v.getBoundingClientRect().top >= $('cameraCardThumbWrap').getBoundingClientRect().bottom}; });
    if(vw.hidden || !vw.ok || !vw.below) throw new Error('kamera-upotus: suuntarivi ' + JSON.stringify(vw));
    // Välisivu poistettu 22.11.2026 (päätökset 78 ja 79): suora youtube-nocookie-iframe + IFrame API (enablejsapi, origin).
    const inner = await page.evaluate(() => document.querySelector('#cameraCardThumbWrap iframe')?.getAttribute('src') || '');
    if(!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}\?/.test(inner)) throw new Error('kamera-upotus: src ' + inner);
    const q = new URL(inner).searchParams;
    for(const [k, v] of Object.entries({autoplay:'1', mute:'1', controls:'0', playsinline:'1', rel:'0', fs:'0'}))
      if(q.get(k) !== v) throw new Error('kamera-upotus: parametri ' + k + '=' + q.get(k));
    // Rajapinta aina päällä (22.11.2026, päätös 82 kiinteänä): enablejsapi + origin.
    if(q.get('enablejsapi') !== '1' || !q.get('origin')) throw new Error('kamera-upotus: rajapinta puuttuu ' + inner);
    // Varakeino: virhe 153 -> sama kamera uudelleen vanhalla upotuksella (ei enablejsapi/origin), istunnon ajan.
    const fb = await page.evaluate(() => { ytApiFallback(); return document.querySelector('#cameraCardThumbWrap iframe')?.getAttribute('src') || ''; });
    const qo = new URL(fb || 'https://x/').searchParams;
    if(!fb || qo.get('enablejsapi') || qo.get('origin') || qo.get('autoplay') !== '1') throw new Error('kamera-upotus: varakeino ' + fb);
    await page.evaluate(() => { ytApiOn = true; });
    await page.evaluate(() => closeCameraCard());
    if(await page.evaluate(() => !!document.querySelector('#cameraCardThumbWrap iframe'))) throw new Error('kamera-upotus: sulku ei poistanut soitinta');
    await page.evaluate(() => openCameraCard('posio')); await page.waitForTimeout(200);
    if(!(await page.evaluate(() => $('cameraCardView').hidden))) throw new Error('kamera-upotus: suunta ilman tietoa');
    await page.evaluate(() => closeCameraCard());
    // Ei lähetystä -> ei soitinta.
    await page.evaluate(() => openCameraCard('posio')); await page.waitForTimeout(300);
    const offIf = await page.evaluate(() => camNoBroadcast('posio') && !!document.querySelector('#cameraCardThumbWrap iframe'));
    if(offIf) throw new Error('kamera-upotus: soitin ilman lähetystä');
    await page.evaluate(() => closeCameraCard());
    // Ruudukko: ei toistomerkkiä eikä soitinta; kulmamerkki >= 10 px.
    await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(800);
    const g = await page.evaluate(() => ({play: document.querySelectorAll('#cameraGrid .rv-cam-play').length,
      iframes: document.querySelectorAll('#cameraGrid iframe').length,
      fonts: [...document.querySelectorAll('#cameraGrid .rv-cam-type')].map(e => parseFloat(getComputedStyle(e).fontSize))}));
    if(g.play || g.iframes) throw new Error('kamera-upotus: ruudukossa toistomerkki/soitin ' + JSON.stringify(g));
    if(!g.fonts.length || Math.min(...g.fonts) < 10) throw new Error('kamera-upotus: kulmamerkin fontti ' + g.fonts);
    await page.evaluate(() => { ytPreAt = 0; ytPreconnect(); });
    const pre = await page.evaluate(() => [...document.querySelectorAll('link[data-yt-pre]')].map(l => l.rel + ' ' + l.href));
    if(pre.length !== 3 || !pre.every(x => x.startsWith('preconnect https://'))) throw new Error('kamera-upotus: esiyhteys ' + pre);
    console.log('kamera-upotus: OK (automaattinen upotus, parametrit, sulku, esiyhteys 3, ruudukko ' + g.fonts.length + ' merkkiä ' + Math.min(...g.fonts) + ' px)');
    const bad = await page.evaluate(() => camEmbedUrl({id: 'x', type: 'youtube', youtube: {videoId: 'https://evil.example/x'}}));
    if(bad !== null) throw new Error('kamera-upotus: väärä tunnus hyväksyttiin');
  },
  // iPhonen natiivisoitin (päätös 79, simuloitu lisäosa YouTubePlayer): ei iframea, show kortin videoalueen
  // kohdalle vasta liukuman jälkeen näkyväksi, piiloon kun HTML-elementti peittää videon, hide sulkiessa.
  'kamera-natiivi': async page => { await kokeiluCams(page);
    await page.evaluate(() => openCameraCard('kilpisjarvi'));
    const early = await page.evaluate(() => window.__yt.filter(c => c.fn !== 'warm').map(c => c.fn + (c.fn === 'visible' ? ':' + c.arg.on : '')));
    if(!(await page.evaluate(() => window.__yt.some(c => c.fn === 'warm')))) throw new Error('kamera-natiivi: ei esiyhteyttä tason kytkennässä');
    // Liukuman alussa: show ja heti piiloon (ei näkyvää natiivinäkymää liukuvan kortin päällä).
    if(early[0] !== 'show' || early.find(c => c.startsWith('visible')) !== 'visible:false' || early.includes('visible:true'))
      throw new Error('kamera-natiivi: alku ' + early);
    await page.waitForTimeout(1200);
    const st = await page.evaluate(() => {
      const calls = window.__yt, vis = calls.filter(c => c.fn === 'visible').map(c => c.arg.on);
      const show = calls.find(c => c.fn === 'show').arg, mv = calls.filter(c => c.fn === 'move').pop();
      const r = $('cameraCardThumbWrap').getBoundingClientRect(), last = mv ? mv.arg : show;
      return {id: show.id, radius: show.radius, lastVis: vis[vis.length - 1], iframes: document.querySelectorAll('#cameraCardThumbWrap iframe').length,
        native: $('cameraCardThumbWrap').classList.contains('native'),
        dx: Math.abs(last.x - r.left) + Math.abs(last.y - r.top) + Math.abs(last.w - r.width) + Math.abs(last.h - r.height)};
    });
    if(!/^[A-Za-z0-9_-]{11}$/.test(st.id) || st.iframes || !st.native || st.lastVis !== true || st.dx > 1 || !(st.radius > 0))
      throw new Error('kamera-natiivi: näkyvä soitin ' + JSON.stringify(st));
    // Mikä tahansa HTML-elementti videon päällä -> piiloon (ei ikkunalistaa), pois -> takaisin.
    await page.evaluate(() => { const d = document.createElement('div'); d.id = 'ytTestCover';
      d.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.3)'; document.body.appendChild(d); });
    await page.waitForTimeout(400);
    const cov = await page.evaluate(() => window.__yt.filter(c => c.fn === 'visible').pop().arg.on);
    await page.evaluate(() => $('ytTestCover').remove()); await page.waitForTimeout(400);
    const unc = await page.evaluate(() => window.__yt.filter(c => c.fn === 'visible').pop().arg.on);
    if(cov !== false || unc !== true) throw new Error('kamera-natiivi: peitto ' + cov + ' / ' + unc);
    // Oikea päälle avautuva ikkuna: Kaikki kamerat (sama z, myöhemmin DOMissa).
    await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(700);
    const grid = await page.evaluate(() => window.__yt.filter(c => c.fn === 'visible').pop().arg.on);
    if(grid !== false) throw new Error('kamera-natiivi: Kaikki kamerat ei piilottanut soitinta');
    await page.evaluate(() => closeCameraGrid && closeCameraGrid()); await page.waitForTimeout(700);
    await page.evaluate(() => closeCameraCard());
    const end = await page.evaluate(() => ({last: window.__yt[window.__yt.length - 1].fn, native: $('cameraCardThumbWrap').classList.contains('native')}));
    if(end.last !== 'hide' || end.native) throw new Error('kamera-natiivi: sulku ' + JSON.stringify(end));
    await page.evaluate(() => openCameraCard('kilpisjarvi')); await page.waitForTimeout(1200);
    // Rajapinta aina päällä (api:true, päätös 82 kiinteänä).
    if(await page.evaluate(() => window.__yt.find(c => c.fn === 'show').arg.api) !== true) throw new Error('kamera-natiivi: api puuttuu');
    // Päätös 82: toinen kamera avoimessa kortissa -> sama soitin (show reuse, ei hide välissä).
    await page.evaluate(() => { closeCameraCard(); openCameraCard('kilpisjarvi'); }); await page.waitForTimeout(1200);
    const other = await page.evaluate(() => (state.cameras || []).find(c => c.type === 'youtube' && c.id !== 'kilpisjarvi'
      && !camNoBroadcast(c.id) && ytId(c) && ytId(c) !== ytId(state.cameras.find(x => x.id === 'kilpisjarvi')))?.id);
    const n0 = await page.evaluate(() => window.__yt.length);
    await page.evaluate(id => openCameraCard(id), other); await page.waitForTimeout(600);
    const sw = await page.evaluate(n => window.__yt.slice(n).map(c => c.fn + (c.fn === 'show' ? ':' + c.arg.reuse : '')), n0);
    if(!sw.includes('show:true') || sw.includes('hide')) throw new Error('kamera-natiivi: vaihto ' + other + ' ' + sw);
    // Varakeino: soitinsivu ilmoittaa virheen 153 -> sama kamera uudelleen perussivulla (api:false), ja sen jälkeen
    // kameran vaihto tekee uuden soittimen (ei reuse).
    const n1 = await page.evaluate(() => window.__yt.length);
    await page.evaluate(() => window.__ytLis.state({e: 'error153'})); await page.waitForTimeout(300);
    const fb = await page.evaluate(n => window.__yt.slice(n).map(c => c.fn + (c.fn === 'show' ? ':' + c.arg.api : '')), n1);
    if(!fb.includes('hide') || !fb.includes('show:false')) throw new Error('kamera-natiivi: varakeino ' + fb);
    const n2 = await page.evaluate(() => window.__yt.length);
    await page.evaluate(() => openCameraCard('kilpisjarvi')); await page.waitForTimeout(600);
    const sw2 = await page.evaluate(n => window.__yt.slice(n).map(c => c.fn + (c.fn === 'show' ? ':' + c.arg.reuse + ':' + c.arg.api : '')), n2);
    if(!sw2.includes('hide') || !sw2.includes('show:false:false')) throw new Error('kamera-natiivi: vaihto varakeinon jälkeen ' + sw2);
    await page.evaluate(() => { ytApiOn = true; });
    // Päätös 80: esiyhteys kosketuksesta (warm), enintään 8 s välein.
    await page.evaluate(() => { ytPreAt = 0; }); await page.mouse.click(20, 300); await page.mouse.click(25, 300);
    const warms = await page.evaluate(() => window.__yt.filter(c => c.fn === 'warm').length);
    if(warms < 1) throw new Error('kamera-natiivi: esiyhteys ' + warms);
    console.log('kamera-natiivi: OK (show liukuman jälkeen, paikka, kulma ' + st.radius + ' px, peitto, Kaikki kamerat, sulku, vaihto samassa soittimessa, varakeino 153, esiyhteys)');
  },
  // Liukuman sujuvuus (päätös 81, 22.11.2026): kortti avataan ja suljetaan 8 kertaa (soitin luodaan liukuman aikana;
  // vertailu liukuman jälkeen poistettu kytkimen mukana 22.11.2026), CPU hidastettu 6x (vanha puhelin). YouTuben soitin korvataan paikallisella sivulla,
  // joka varaa pääsäiettä YT_BUSY ms (oletus 300) latautuessaan. requestAnimationFrame-välit liukuman ajalta (0-280 ms): pudonneet
  // ruudut = välit / 16,7 ms - 1. HUOM: mittaa pääsäiettä; CSS-liukuma (transform) voi pyöriä koostajassa silti sujuvasti.
  'kamera-liukuma': async page => { await kokeiluCams(page);
    const busy = +(process.env.YT_BUSY ?? 300);
    await page.route(/youtube-nocookie\.com\/embed\//, r => r.fulfill({contentType: 'text/html',
      body: '<html><body style="background:#123"><script>const t=performance.now();while(performance.now()-t<' + busy + '){}</script></body></html>'}));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 6});
    const cam = 'kilpisjarvi', res = {};
    {
      await page.evaluate(() => { ytApiOn = false; });   // ei vaihtoa samassa soittimessa (sama kamera joka kerta)
      const runs = [];
      for(let i = 0; i < 8; i++){
        const r = await page.evaluate(async id => {
          const t = [], t0 = performance.now();
          const done = new Promise(ok => { const f = now => { t.push(now); if(now - t0 < 450) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
          openCameraCard(id); await done;
          // Vain liukuman ajalta (0-280 ms, siirtymä .26 s): välit, jotka alkavat ennen liukuman loppua.
          const d = t.slice(1).map((v, i) => [t[i] - t0, v - t[i]]).filter(([at]) => at < 280).map(([, x]) => x);
          const med = 1000 / 60;
          const out = {n: d.length, drop: d.reduce((s, x) => s + Math.max(0, Math.round(x / med) - 1), 0), max: Math.round(Math.max(...d)), med: 16.7};
          closeCameraCard(); await new Promise(ok => setTimeout(ok, 500));
          return out;
        }, cam);
        runs.push(r);
      }
      res['liukuman aikana'] = runs;
    }
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
    for(const [k, runs] of Object.entries(res)){
      const sum = a => a.reduce((x, y) => x + y, 0);
      console.log('kamera-liukuma [' + (process.env.PW_EXTRA_ARGS || 'eri prosessi') + ', kuorma ' + busy + ' ms] ' + k + ': pudonneita ' + sum(runs.map(r => r.drop)) + ' / ' +
        sum(runs.map(r => r.n)) + ' ruutua (8 liukumaa), pisin väli ' + Math.max(...runs.map(r => r.max)) + ' ms');
    }
  },
  'kamerat-ruudukko': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(1200); },
  'kamerat-kartta': async page => {
    await kokeiluCams(page);
    // Still-kuvien tila (tuore / ei lataudu / vanha) testiä varten: ladataan kerran.
    await page.evaluate(() => Promise.all(state.cameras.filter(c => c.type === 'still').map(c => new Promise(r => loadStill(c, new Image(), r)))));
    if(await page.evaluate(() => state.auroraOn)) await page.evaluate(() => toggleAurora());   // revontulikerros pois, ikonit erottuvat
    await page.evaluate(() => closeMenu());
    await page.evaluate(() => map.jumpTo({center: [25, 67.4], zoom: map.getContainer().clientWidth < 700 ? 4.9 : 5.6}));
    await page.waitForTimeout(1500);
  },
  // Pompahdus (2026-12-07): zoomaus lähemmäs -> kuvake kasvaa pisteestä pienellä ylityksellä ja asettuu (op 1);
  // jatkuva zoom ei aloita animaatiota alusta; vähennetty liike = ei ylitystä. Välikuvat kamera-pompahdus-*.png.
  'kamera-pompahdus': async page => {
    await kokeiluCams(page);
    if(await page.evaluate(() => state.auroraOn)) await page.evaluate(() => toggleAurora());
    await page.evaluate(() => map.jumpTo({center: [25, 67.4], zoom: 3}));
    await page.waitForTimeout(800);
    const r = await page.evaluate(async () => {
      const id = Object.entries(camBigZ).filter(([, z]) => isFinite(z) && z > 3.5 && z < 7).sort((a, b) => a[1] - b[1])[0];
      if(!id) return {err: 'ei kameraa'};
      const [cid, z] = id, samples = [];
      if(camOp[cid] !== 0) return {err: 'alussa ei piste ' + camOp[cid]};
      // Jatkuva zoom rajan yli (8 askelta / 16 ms) - animaatio ei saa alkaa alusta.
      for(let i = 0; i <= 8; i++){ map.jumpTo({zoom: z - 0.2 + i * 0.05}); await new Promise(r => requestAnimationFrame(r)); samples.push(camOp[cid]); }
      const t0 = performance.now();
      while(performance.now() - t0 < 600){ await new Promise(r => requestAnimationFrame(r)); samples.push(camOp[cid]); }
      return {cid, z, max: Math.max(...samples), end: camOp[cid], samples: samples.map(v => +v.toFixed(3))};
    });
    if(r.err) throw new Error('kamera-pompahdus: ' + r.err);
    if(!(r.max > 1.05 && r.max < 1.2) || r.end !== 1) throw new Error('kamera-pompahdus: ' + JSON.stringify(r));
    for(let i = 1; i < r.samples.length; i++) if(r.samples[i] < r.samples[i - 1] - 0.2) throw new Error('kamera-pompahdus: hyppy ' + JSON.stringify(r.samples));
    // Kutistus: takaisin pisteeksi, ei ylitystä alle 0.
    const s2 = await page.evaluate(async z => { map.jumpTo({zoom: z - 0.5}); const out = []; const t0 = performance.now();
      while(performance.now() - t0 < 400){ await new Promise(r => requestAnimationFrame(r)); out.push(Math.min(...Object.values(camOp))); } return out; }, r.z);
    if(Math.min(...s2) < 0) throw new Error('kamera-pompahdus: kutistus alle 0');
    // Vähennetty liike.
    await page.emulateMedia({reducedMotion: 'reduce'});
    const m = await page.evaluate(async ({cid, z}) => { map.jumpTo({zoom: z + 0.3}); let mx = 0; const t0 = performance.now();
      while(performance.now() - t0 < 400){ await new Promise(r => requestAnimationFrame(r)); mx = Math.max(mx, camOp[cid]); } return {mx, end: camOp[cid]}; }, r);
    await page.emulateMedia({reducedMotion: 'no-preference'});
    if(m.mx > 1.0001 || m.end !== 1) throw new Error('kamera-pompahdus: vähennetty liike ' + JSON.stringify(m));
    console.log('  kamera-pompahdus ok:', r.cid, 'raja z', r.z.toFixed(2), 'huippu', r.max.toFixed(3));
    await page.evaluate(z => map.jumpTo({zoom: z + 0.5}), r.z);
    await page.waitForTimeout(800);
  },
  kamera:    async page => {
    await page.waitForFunction(() => typeof state !== 'undefined' && state.cameras && state.cameras.length, null, {timeout: 15000})
      .catch(() => page.click('#camerasBtn'));
    await page.waitForFunction(() => state.cameras && state.cameras.length, null, {timeout: 15000});
    await page.evaluate(() => openCameraCard(state.cameras[0].id));
  },
  // Nyt-välilehti vieritettynä avaruussäähän (kaavion avaavien laatikoiden kuvakkeet).
  nyt:       async page => {
    await page.click('#infoBar');
    await page.waitForTimeout(600);
    await page.evaluate(() => document.getElementById('swGrid').scrollIntoView({block: 'center'}));
  },
  // Avaruussään historiakaaviot (2026-10). kaavio-bz: 6 h, tarkastelu käynnissä
  // (painallus pidetään pohjassa kuvan ajan) ja "Saapunut Maahan" -viiva.
  'kaavio-bz': async page => {
    await openChart(page, 'bz');
    const b = await page.locator('#scChart').boundingBox();
    await page.mouse.move(b.x + b.width*0.55, b.y + b.height*0.5);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.move(b.x + b.width*0.62, b.y + b.height*0.5, {steps: 4});
  },
  // Kp 3 vrk: mitattu ja ennuste eroteltuina "Nyt"-viivalla.
  'kaavio-kp': async page => { await openChart(page, 'kp'); await page.click('#scRange button:nth-child(2)'); },
  // Päätös 67: Kp:n haku epäonnistuu, tallennettu data näkyvissä. 20 min vanha -> ei ilmoitusta; 61 min -> ilmoitus.
  // Bz: viimeisin mittaus 40 min vanha ja etelään (-6 nT) -> alapalkissa himmeä ILMAN vihreää korostusta.
  'yhteys-raja': async page => {
    const fail = m => { throw new Error('yhteys-raja: ' + m); };
    await page.waitForFunction(() => swx.mag && swx.mag.length);
    const r = await page.evaluate(async () => {
      const key = 'https://services.swpc.noaa.gov/json/planetary_k_index_1m.json', s = netSrc('kp');
      s.used = true;
      s.fails.set(key, Date.now() - 20*60e3); renderNetNotice();
      const under = document.getElementById('msg').textContent, timer = !!netNoticeTimer;
      s.fails.set(key, Date.now() - 61*60e3); renderNetNotice();
      const over = document.getElementById('msg').textContent;
      const cut = Date.now() - 40*60e3;
      swx.mag = swx.mag.filter(x => x.t < cut);
      swx.mag[swx.mag.length - 1].bz = -6;
      renderInfoBar();
      const bz = document.getElementById('ibBz');
      return {under, timer, over, bzHi: bz.classList.contains('ib-hi'), bzStale: bz.classList.contains('ib-stale')};
    });
    if(r.under) fail('ilmoitus alle rajan: ' + r.under);
    if(!r.timer) fail('ajastin puuttuu');
    if(!/Kp/.test(r.over)) fail('ilmoitus puuttuu yli rajan: ' + JSON.stringify(r.over));
    if(r.bzHi || !r.bzStale) fail('Bz: ' + JSON.stringify(r));
    console.log('yhteys-raja OK:', r.over);
  },
  // Julkaisutarkistus 2 kohta 4.10 (22.11.2026): yksi palvelin vastaa 503 ilman CORS-otsaketta (selaimelle verkkovirhe).
  // Ennen: koko laite offline-tilaan (yhteyspalkki, tallennettu data piiloon). Nyt: offline vasta kahdesta eri palvelimesta.
  'yhteys-cors': async page => {
    const fail = m => { throw new Error('yhteys-cors: ' + m); };
    // Playwrightin fulfill() ohittaa CORS-tarkistuksen (vastaus luettiin: "→ 503") -> selaimen näkemä tulos toistetaan
    // verkkovirheenä (abort = TypeError: Failed to fetch, sama kuin 503 ilman Access-Control-Allow-Origin -otsaketta).
    const no503 = r => r.abort('failed');
    await page.route('https://services.swpc.noaa.gov/json/cors-testi.json', no503);
    await page.route('https://opendata.fmi.fi/cors-testi.json', no503);
    await page.waitForFunction(() => state.ovation);
    const r = await page.evaluate(async () => {
      const out = {};
      const tryF = async u => { try{ await netFetchText(u, {attempts: 1}); return 'ok'; }catch(e){ return String(e && e.message || e); } };
      out.first = await tryF('https://services.swpc.noaa.gov/json/cors-testi.json');
      out.afterOne = netLooksOffline(); renderNetNotice(); out.barOne = document.body.classList.contains('net-off') || !!document.querySelector('#netBar.off, #netBar.show');
      out.second = await tryF('https://opendata.fmi.fi/cors-testi.json');
      out.afterTwo = netLooksOffline();
      out.ok = await tryF('data/cameras.json');
      out.afterOk = netLooksOffline();
      return out;
    });
    if(r.afterOne) fail('yksi palvelin merkitsi offline-tilaan ' + JSON.stringify(r));
    if(!r.afterTwo) fail('kaksi palvelinta ei merkinnyt offline-tilaan ' + JSON.stringify(r));
    if(r.ok !== 'ok' || r.afterOk) fail('onnistunut haku ei nollannut ' + JSON.stringify(r));
    console.log('yhteys-cors OK:', JSON.stringify(r));
  },
  // 1.0.1 (2.12.2026): 27 vrk:n Kp-ennuste ja 7 vrk -ruudut. Epäonnistunut haku yritetään uudelleen (netSWR:n taustayritys,
  // netRecover), haku uudelleen mallidatan päivityksessä (weekRefresh), epäonnistunut päivitys ei hävitä näkyvää dataa,
  // eikä 7 vrk -näkymän piirto hae mitään uudelleen.
  'viikko-uusinta': async page => {
    const fail = m => { throw new Error('viikko-uusinta: ' + m); };
    const KP27 = '**/27-day-outlook.txt*', E7D = '**/data/e7d-*.json*';
    const cnt = {kp27: 0, e7d: 0};
    page.on('request', q => { const u = q.url(); if(u.includes('27-day-outlook')) cnt.kp27++; else if(/\/data\/e7d-/.test(u)) cnt.e7d++; });
    const abort = r => r.abort('failed');
    await page.waitForFunction(() => week.kp27State === 'ok', null, {timeout: 30000});
    // 1) Kylmä tila ilman tallennettua dataa, molemmat lähteet alhaalla.
    await page.route(KP27, abort); await page.route(E7D, abort);
    await page.evaluate(async () => {
      week.kp27 = kp27Rows = null; week.kp27State = null; week.tiles.clear(); netShown.clear();
      try{ await caches.delete(NET.cacheName); }catch(e){}
    });
    await openWeek(page);
    await page.waitForFunction(() => week.kp27State === 'error' && [...week.tiles.values()].some(v => v === null), null, {timeout: 40000});
    const down = await page.evaluate(() => ({note: !!document.querySelector('#weekFoot .wk-note'),
      retry: [NET_SRC.kp27.retries.size, NET_SRC.e7d.retries.size], msg: $('msg').textContent}));
    if(!down.note) fail('27 vrk:n virherivi puuttuu ' + JSON.stringify(down));
    if(!down.retry[0] || !down.retry[1]) fail('taustayritystä ei ajastettu ' + JSON.stringify(down));
    if(/net\.src\./.test(down.msg)) fail('raaka avain ilmoituksessa: ' + down.msg);
    // 2) Lähteet palaavat: sama ketju kuin muulla datalla (netRecover = online / näkyviin).
    await page.unroute(KP27, abort); await page.unroute(E7D, abort);
    await page.evaluate(() => netRecover());
    await page.waitForFunction(() => week.kp27State === 'ok' && [...week.tiles.values()].length && [...week.tiles.values()].every(v => v && typeof v === 'object'), null, {timeout: 30000});
    await page.waitForTimeout(500);
    const up = await page.evaluate(() => ({note: !!document.querySelector('#weekFoot .wk-note'), rows: document.querySelectorAll('#weekList .wk-row').length,
      kp: week.nights.filter(n => n.kind === 'ok' && n.kpMax != null).length, retry: [NET_SRC.kp27.retries.size, NET_SRC.e7d.retries.size]}));
    if(up.note || up.rows < 7 || up.kp < 7 || up.retry[0] || up.retry[1]) fail('ei palautunut ' + JSON.stringify(up));
    // 3) Piirto ei hae; päivitys hakee kummankin kerran.
    let c0 = {...cnt};
    await page.evaluate(() => { for(let i = 0; i < 5; i++) renderWeek(); });
    await page.waitForTimeout(800);
    if(cnt.kp27 !== c0.kp27 || cnt.e7d !== c0.e7d) fail('piirto haki dataa ' + JSON.stringify([c0, cnt]));
    const tiles = await page.evaluate(() => week.tiles.size);
    await page.evaluate(() => weekRefresh());
    await page.waitForFunction(() => !week.kp27Busy && !week.tileBusy.size, null, {timeout: 30000});
    if(cnt.kp27 !== c0.kp27 + 1 || cnt.e7d !== c0.e7d + tiles) fail('päivitys ei hakenut kerran ' + JSON.stringify([c0, cnt, tiles]));
    // 4) Epäonnistunut päivitys: näkyvä data säilyy, ei virheriviä.
    await page.route(KP27, abort); await page.route(E7D, abort);
    await page.evaluate(() => weekRefresh());
    await page.waitForFunction(() => !week.kp27Busy && !week.tileBusy.size, null, {timeout: 40000});
    const keep = await page.evaluate(() => ({st: week.kp27State, rows: (week.kp27 || []).length, tiles: [...week.tiles.values()].every(v => v && typeof v === 'object'),
      note: !!document.querySelector('#weekFoot .wk-note')}));
    if(keep.st !== 'ok' || !keep.rows || !keep.tiles || keep.note) fail('epäonnistunut päivitys hävitti datan ' + JSON.stringify(keep));
    await page.unroute(KP27, abort); await page.unroute(E7D, abort);
    console.log('viikko-uusinta OK:', JSON.stringify({down, up, cnt}));
  },
  // Julkaisutarkistus 2, kohdat 4.5, 4.8 ja 4.7 (21.11.2026): vanha tai puuttuva OVATION = "Ei dataa" Nyt-välilehdellä,
  // alapalkissa ja lipussa (ei Kp-arviota), karttataso piiloon; escHtml suojaa lainausmerkit.
  'nyt-ovation': async page => {
    // Korjaus 22.11.2026: vanha OVATION + tuore Kp -> Kp-arvio tähdellä; ei OVATIONia eikä Kp:tä -> "Ei dataa" (ei oletus-Kp:tä).
    const fail = m => { throw new Error('nyt-ovation: ' + m); };
    await page.click('#infoBar'); await page.waitForTimeout(600);
    await page.waitForFunction(() => state.ovation && $('fAurora').textContent.includes('%'));
    const ok = await page.evaluate(() => ({a: $('fAurora').textContent, fresh: !!ovNow()}));
    if(!ok.fresh || !/\d+\s?%/.test(ok.a) || /\*/.test(ok.a)) fail('tuore OVATION ei näy ' + JSON.stringify(ok));
    const r = await page.evaluate(() => {
      const out = {};
      // Fixtuurin Kp-ajat ovat simuloidun kellon mukaan; tuore minuuttiarvio varmuuden vuoksi nykyhetkeen.
      state.kpRt = [{t: new Date(Date.now() - 2*60e3), kp: 3}];
      state.ovation.time = new Date(Date.now() - 2*3600e3); renderInfo(); drawOvalOverlay();
      out.est = {a: $('fAurora').textContent, src: $('nowSrc').textContent, bar: state.nowIdx, flag: ovationAt(69, 20),
        layer: map.getLayer('ovation') ? map.getLayoutProperty('ovation', 'visibility') : 'ei tasoa'};
      state.kpRt = []; state.kpObs = null; state.kpObsRows = []; state.kpForecast = []; renderInfo();
      out.none = {a: $('fAurora').textContent, idx: $('idxNum').textContent, src: $('nowSrc').textContent};
      out.esc = escHtml('" onfocus=x \'<b>');
      return out;
    });
    const nd = (await page.evaluate(() => t('noData')));
    if(!/\d+\s?%\s?\*/.test(r.est.a) || !r.est.src || r.est.flag != null) fail('Kp-arvio vanhalla OVATIONilla ' + JSON.stringify(r.est));
    if(r.est.layer !== 'none' && r.est.layer !== 'ei tasoa') fail('karttataso näkyy vanhalla OVATIONilla ' + r.est.layer);
    if(!r.none.a.includes(nd) || !r.none.idx.includes(nd) || /\*/.test(r.none.a) || r.none.src) fail('ei OVATIONia eikä Kp:tä ' + JSON.stringify(r.none));
    if(/["'<>]/.test(r.esc)) fail('escHtml ' + r.esc);
    await page.screenshot({path: page.__shot ? page.__shot('eidataa') : undefined}).catch(() => {});
    console.log('nyt-ovation OK:', JSON.stringify(r));
  },

  // Mittauskatko (fixtuurin aukko) ja vanhentunut data: viimeiset 40 min poistettu.
  'kaavio-vanha': async page => {
    await page.click('#infoBar');
    await page.waitForFunction(() => swx.mag && swx.mag.length);
    await page.evaluate(() => { const cut = Date.now() - 40*60e3; swx.mag = swx.mag.filter(r => r.t < cut); renderSpaceWx(); });
    await page.evaluate(() => openSwChart('bz'));
    await page.click('#scRange button:nth-child(3)');
  },
  // Kaavioiden arvoikkuna (3. kierros): tiheys keskellä ja reunoilla, Bz
  // "Saapunut Maahan" -viivalla, Kp "Nyt"-viivalla / arviojaksolla
  // / ennusteessa, GW 24 h (käytä --time=...T03:30+03:00 nähdäksesi datan alun).
  'tiheys-keski':  async page => { await openChart(page, 'density'); await scrubAt(page, .5); },
  'tiheys-oikea':  async page => { await openChart(page, 'density'); await scrubAt(page, .995); },
  'tiheys-vasen':  async page => { await openChart(page, 'density'); await scrubAt(page, .1, 1); },
  'bz-saapunut':   async page => { await openChart(page, 'bz'); await scrubAt(page, markAt('Saapunut')); },
  // V11 (Pekka 18.12.2026): Kp 24 h = 6 h taakse + 18 h eteen, 3 vrk = 6 h taakse + ennusteen loppuun.
  'kp-v11-24h': async page => { await openChart(page, 'kp'); await kpRangeCheck(page, '24h'); },
  'kp-v11-3d':  async page => { await openChart(page, 'kp'); await page.click('#scRange button:last-of-type'); await page.waitForTimeout(500); await kpRangeCheck(page, '3d'); },
  'kp24-nyt':      async page => { await openChart(page, 'kp'); await scrubAt(page, .999); },
  'kp3-nyt':       async page => { await openChart(page, 'kp', 2); await scrubAt(page, () => document.querySelector('#scChart .ch-mark').getBoundingClientRect().left); },
  'kp3-arvio':     async page => { await openChart(page, 'kp', 2); await scrubAt(page, () => { const r = document.querySelector('#scChart .ch-step.est').getBoundingClientRect(); return r.left + r.width*0.25; }); },
  'kp3-ennuste':   async page => { await openChart(page, 'kp', 2); await scrubAt(page, () => { const r = document.querySelector('#scChart .ch-step.fc').getBoundingClientRect(); return r.left + r.width*0.6; }); },
  // Pilvisyyskaavio (2026-10): Nyt-ruudun Pilvisyys-laatikosta, tarkastelu "Nyt"-viivalla.
  'pilvi-nyt':     async page => {
    await page.click('#infoBar');
    await page.waitForTimeout(800);
    await page.click('#cloudChip');
    await page.waitForTimeout(1200);
    await scrubAt(page, markAt('Nyt'));
  },
  'gw-24h':        async page => { await openChart(page, 'power', 3); },
  // Koko Tänä yönä -välilehti yhtenä kuvana (2026-10-24): infoikkuna koko
  // näytölle, ikkunan korkeutta kasvatetaan niin, ettei sisältöä tarvitse vierittää.
  // Tulostaa vieritettävän osuuden (px) alkuperäisellä näytön korkeudella.
  // Aamu kehyksen jälkeen (Pekka 18.12.2026, V11): ajo --offline --time=2026-12-18T09:37+02:00 --states=yo-aamu.
  // 69,01° N 20,90° E on vielä pimeää ~10.09 asti; Tänä yönä ja 7 vrk:n yö 1 näyttävät silti tulevan yön 16-07.
  'yo-aamu': async page => {
    const fail = m => { throw new Error('yo-aamu: ' + m); };
    await page.evaluate(() => setPoint(69.01, 20.9)); await page.waitForTimeout(400);
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const n = computeNight(69.01, 20.9, new Date()), w = weekWindows(69.01, 20.9, new Date())[0];
      const h = d => d.toLocaleTimeString('fi-FI', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Helsinki'});
      return {n: [h(n.start), h(n.end), n.startsNow], w: [h(w.start), h(w.end), !!w.startsNow]}; });
    console.log('yo-aamu: Tänä yönä ' + r.n.join(' ') + ' · 7 vrk yö 1 ' + r.w.join(' '));
    if(r.n[0] !== '16.00' || r.n[1] !== '07.00' || r.n[2]) fail('Tänä yönä ' + r.n.join(' '));
    if(r.w[0] !== '16.00' || r.w[1] !== '07.00' || r.w[2]) fail('7 vrk ' + r.w.join(' '));
  },
  'yo-koko':       async page => {
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(500);
    const m = await page.evaluate(() => { const b = document.querySelector('#info .is-body');
      return {scroll: b.scrollHeight, client: b.clientHeight, chart: $('nightChart').getBoundingClientRect().height}; });
    console.log('YO-KOKO: sisältö ' + m.scroll + ' px, näkyvissä ' + m.client + ' px, vieritettävää ' + (m.scroll - m.client) + ' px, kaavio ' + Math.round(m.chart) + ' px');
    const vp = page.viewportSize();
    await page.setViewportSize({width: vp.width, height: vp.height + Math.max(0, m.scroll - m.client)});
    await page.waitForTimeout(600);
  },
  // Päätös 64 (2026-11-20): säämallivalikon otsikko + i-nappi, Säämallit-osio Tietoa tasoista -näkymässä.
  // Kuvat: valikko, osio auki (i-napista), osio kiinni (tasovalikon i-napista), osio avattuna nuolesta.
  // Tarkistukset: i-napin ja rivien napautusalue >= 44 px, otsikkorivi ~32 px, osio auki ja näkyvissä,
  // enintään 3 riviä per malli, takaisin = valikko, X = kaikki kiinni, tasovalikosta osio kiinni.
  'saamalli':      async page => {
    const fail = m => { throw new Error('saamalli: ' + m); };
    await cloudsOn(page); await page.click('#modelSrcBtn'); await page.waitForTimeout(300);
    const mq = await page.evaluate(() => {
      const r = e => e.getBoundingClientRect(), q = $('modelQuick'), h = q.querySelector('.mq-head'), i = $('mqInfoBtn');
      const hit = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (e === i || i.contains(e)); };
      const ri = r(i), cx = ri.left + ri.width / 2, cy = ri.top + ri.height / 2;
      let up = 0, dn = 0, lf = 0, rt = 0;
      while(hit(cx, cy - up - 1) && up < 40) up++; while(hit(cx, cy + dn + 1) && dn < 40) dn++;
      while(hit(cx - lf - 1, cy) && lf < 40) lf++; while(hit(cx + rt + 1, cy) && rt < 40) rt++;
      const rows = [...q.querySelectorAll('.opt-item')].map(b => Math.round(r(b).height));
      return {head: Math.round(r(h).height), tapH: up + dn + 1, tapW: lf + rt + 1, rows, title: h.textContent.trim(),
        box: Math.round(r(q).height), right: Math.round(innerWidth - ri.right), top: Math.round(ri.top - r(q).top)};
    });
    console.log('säämallivalikko', JSON.stringify(mq));
    if(mq.tapH < 44 || mq.tapW < 44) fail('i-napin napautusalue alle 44 px ' + JSON.stringify(mq));
    if(mq.rows.some(h => h < 44)) fail('mallirivi alle 44 px');
    if(mq.head > 34) fail('otsikkorivi korkeampi kuin 34 px');
    await page.screenshot({path: page.__shot('valikko')});
    await page.click('#mqInfoBtn'); await page.waitForTimeout(500);
    const op = await page.evaluate(() => {
      const v = $('lmInfoView'), h = document.querySelector('.lmi-h[data-lmi="models"]'), b = $('modelsInfoBody'), rv = v.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(b.querySelector('p')).lineHeight);
      return {view: !v.hidden, open: !b.hidden, exp: $('miToggle').getAttribute('aria-expanded'), mq: document.body.classList.contains('mq-open'),
        visible: h.getBoundingClientRect().top >= rv.top - 1 && h.getBoundingClientRect().top < rv.bottom - 60,
        toggle: Math.round($('miToggle').getBoundingClientRect().height), back: document.querySelector('.panel-head[data-view="lmInfoView"] .lm-back span')?.textContent,
        lines: [...b.querySelectorAll('p[data-mi]')].map(p => [p.dataset.mi, Math.round(p.getBoundingClientRect().height / lh)]),
        ilLines: Math.round(b.querySelector('p[data-mi-how]').getBoundingClientRect().height / lh),
        topics: [...document.querySelectorAll('#lmInfoBody .lmi-h')].map(h => h.dataset.lmi)};
    });
    console.log('säämallit auki', JSON.stringify(op));
    if(!op.view || !op.open || op.exp !== 'true' || op.mq) fail('osio ei auennut i-napista ' + JSON.stringify(op));
    if(!op.visible) fail('osio ei vierittynyt näkyviin');
    if(op.toggle < 44) fail('osion otsikkorivi alle 44 px');
    if(op.lines.length !== 4) fail('mallirivejä ei 4');
    if(op.topics.includes('map')) fail('Karttapohja-aihe yhä näkyvissä');
    // IL-kappale: raportoidaan, ei estetä (Pekka 20.11.: ei lyhennetä omin päin).
    console.log('IL-kappale riviä', op.ilLines, op.ilLines > 3 ? '(yli 3)' : '');
    if(page.viewportSize().width <= 430 && op.lines.some(([, n]) => n > 3)) fail('yli 3 riviä: ' + JSON.stringify(op.lines));
    await page.screenshot({path: page.__shot('osio-auki')});
    // Takaisin = säämallivalikko.
    await page.click('#lmHead .panel-head[data-view="lmInfoView"] .lm-back'); await page.waitForTimeout(400);
    const bk = await page.evaluate(() => ({mq: document.body.classList.contains('mq-open'), lm: state.openMenu}));
    if(!bk.mq || bk.lm) fail('takaisin ei palannut valikkoon ' + JSON.stringify(bk));
    // X = kaikki kiinni.
    await page.click('#mqInfoBtn'); await page.waitForTimeout(500);
    await page.click('#lmClose'); await page.waitForTimeout(500);
    const xx = await page.evaluate(() => ({mq: document.body.classList.contains('mq-open'), lm: state.openMenu}));
    if(xx.mq || xx.lm) fail('X ei sulkenut kaikkea ' + JSON.stringify(xx));
    // Tasovalikon i-napista osio kiinni, nuoli avaa.
    await openLayers(page); await page.click('#lmInfoBtn'); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('.lmi-h[data-lmi="models"]').scrollIntoView({block: 'center'})); await page.waitForTimeout(200);
    const cl = await page.evaluate(() => ({open: !$('modelsInfoBody').hidden, back: document.querySelector('.panel-head[data-view="lmInfoView"] .lm-back span')?.textContent,
      anyOpen: [...document.querySelectorAll('#lmInfoBody .lmi-h:not([hidden]) + div')].filter(d => !d.hidden).map(d => d.id),
      togs: [...document.querySelectorAll('#lmInfoBody .lmi-h:not([hidden]) .lmi-tog')].map(b => Math.round(b.getBoundingClientRect().height))}));
    if(cl.open || cl.anyOpen.length) fail('tasovalikon i-napista aihe auki ' + JSON.stringify(cl));
    if(cl.togs.some(h => h < 44)) fail('aiheen otsikkorivi alle 44 px ' + JSON.stringify(cl.togs));
    await page.evaluate(() => $('lmInfoView').scrollTop = 0); await page.waitForTimeout(150);
    await page.screenshot({path: page.__shot('kaikki-kiinni')});
    await page.click('#lmiTog-aurora'); await page.waitForTimeout(300);
    if(await page.evaluate(() => $('auroraInfoBody').hidden)) fail('Revontulet-aihe ei auennut');
    await page.screenshot({path: page.__shot('revontulet-auki')});
    await page.click('#lmiTog-aurora'); await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('.lmi-h[data-lmi="models"]').scrollIntoView({block: 'center'})); await page.waitForTimeout(200);
    await page.screenshot({path: page.__shot('osio-kiinni')});
    await page.click('#miToggle'); await page.waitForTimeout(300);
    if(await page.evaluate(() => $('modelsInfoBody').hidden)) fail('nuoli ei avannut osiota');
    await page.screenshot({path: page.__shot('osio-avattu')});
    console.log('takaisin-teksti', op.back, '/', cl.back);
  },
  // Säämallin pikavalinta (2026-10-24): kiinni, auki, auki vaalean (100 %) pilven päällä.
  'malli-kiinni':  async page => { await cloudsOn(page); },
  'malli-auki':    async page => { await cloudsOn(page); await page.click('#modelSrcBtn'); await page.waitForTimeout(300); },
  // Valittu piste 72 °N (ICON-EU:n alueen ulkopuolella) -> ICON-EU himmeänä.
  'malli-himmea':  async page => { await cloudsOn(page); await page.evaluate(() => setPoint(72, 25)); await page.waitForTimeout(400);
    await page.click('#modelSrcBtn'); await page.waitForTimeout(300); },
  'malli-pilvi':   async page => {
    await cloudsOn(page);
    // Siirretään kartan vaalein pilvialue valikon alle.
    await page.evaluate(() => map.panBy([-innerWidth * 0.55, -innerHeight * 0.12], {duration: 0}));
    await page.waitForTimeout(800);
    await page.click('#modelSrcBtn'); await page.waitForTimeout(300);
  },
  // Pilvikerrokset (2026-10-24, tasovalikko): HARMONIE valikko auki / yläpilvet + lippu /
  // pilvet + tuuli + korkeusvalitsin / ECMWF yläpilvet / kerrostiedosto puuttuu ("Ei saatavilla").
  // Säämalli (2026-10-27): meteorologien ennuste kartalla (kerrokset, sumu ja ylätuulet "Ei saatavilla"),
  // säämallivalikko Tänä yönä -välilehden ja 7 vrk:n lähdetekstistä.
  'meteorologit-kartta': async page => { await model(page, 'edited'); await cloudsOn(page); await layersOn(page, {wind: true, clouds: true}); await page.waitForTimeout(600); await openLayers(page); await page.waitForTimeout(500); },
  // Lippu ilman rivien nimiä (2026-11-11): pilvet + revontulet + tuuli (IL editoitu -> tuuli 5,5 km "Ei saatavilla"). Mittaa leveyden.
  'lippu-kapea': async page => {
    await model(page, 'edited'); await cloudsOn(page);
    await page.evaluate(() => { if(!state.windOn) setWindOn(true); });
    await page.evaluate(() => lmAction && lmAction('pill', 'wind', '500')).catch(() => {});
    await pointLeft(page); await page.waitForTimeout(500);
    const w = await page.evaluate(() => { const f = document.querySelector('.rv-cloudflag .cf-flag'); return f ? Math.round(f.getBoundingClientRect().width) : null; });
    console.log('lipun leveys px', w);
  },
  'meteorologit-lippu': async page => { await model(page, 'edited'); await cloudsOn(page); await pointLeft(page); },
  'malli-yo':      async page => { await page.click('#infoBar'); await page.waitForTimeout(500); await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    await page.evaluate(() => { $('info').classList.add('full'); document.querySelector('#nightSum .nt-src-btn').scrollIntoView({block: 'center'}); }); await page.waitForTimeout(400);
    await page.click('#nightSum .nt-src-btn'); await page.waitForTimeout(400); },
  'malli-viikko':  async page => { await openWeek(page); await page.evaluate(() => { $('info').classList.add('full'); document.querySelector('#weekSum .nt-src-btn').scrollIntoView({block: 'center'}); });
    await page.waitForTimeout(400); await page.click('#weekSum .nt-src-btn'); await page.waitForTimeout(400); },
  // Puuttuva data (2026-10-28): koko yö ilman pilvidataa (piste HARMONIEn alueen
  // ulkopuolella) ja osittain puuttuva (yön jälkimmäinen puolisko ilman pilvidataa).
  'yo-eidataa':    async page => { await model(page, 'harmonie'); await page.evaluate(() => { state.cloudGrid.lat1 = Math.min(state.cloudGrid.lat1, 73.5); setPoint(74.51, 40.74); }); await page.waitForTimeout(400);
    await page.evaluate(() => { if(!state.infoOpen) setInfoOpen(true); }); await page.waitForTimeout(500); await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    await page.evaluate(() => { $('info').classList.add('full'); $('nightChart').scrollIntoView({block: 'end'}); }); await page.waitForTimeout(500); },
  'nyt-eidataa':   async page => { await model(page, 'harmonie'); await page.evaluate(() => { state.cloudGrid.lat1 = Math.min(state.cloudGrid.lat1, 73.5); setPoint(74.51, 40.74); }); await page.waitForTimeout(400);
    await page.evaluate(() => { if(!state.infoOpen) setInfoOpen(true); $('info').classList.add('full'); }); await page.waitForTimeout(800); },
  'viikko-eidataa': async page => { await model(page, 'harmonie'); await page.evaluate(() => { state.cloudGrid.lat1 = Math.min(state.cloudGrid.lat1, 73.5); setPoint(74.51, 40.74); }); await page.waitForTimeout(400);
    await page.evaluate(() => { if(!state.infoOpen) setInfoOpen(true); $('info').classList.add('full'); }); await page.waitForTimeout(500);
    await page.click('#tabBtn7d'); await page.waitForTimeout(1000); },
  'yo-osittain':   async page => { await page.evaluate(() => { const orig = nightCloud, cut = Date.now() + 4.5*3600e3;
      window.nightCloud = (lat, lon, d) => d.getTime() > cut ? null : orig(lat, lon, d); });
    await page.click('#infoBar'); await page.waitForTimeout(500); await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(500); },
  'kerros-valikko': async page => { await model(page, 'harmonie'); await cloudsOn(page); await openLayers(page); },
  'kerros-yla':     async page => { await model(page, 'harmonie'); await cloudLayer(page, 'high'); await pointLeft(page); },
  'kerros-tuuli':   async page => { await model(page, 'harmonie'); await cloudsOn(page); await layersOn(page, {wind: true, clouds: true}); },
  'kerros-ecmwf':   async page => { await cloudLayer(page, 'high'); await pointLeft(page); },
  'kerros-puuttuu': async page => { await model(page, 'icon_eu'); await cloudsOn(page); await openLayers(page);
    await lmClick(page, 'cloud', 'high'); await page.waitForTimeout(1500); },
  // Sumu (2026-10-25): valintaruudukko, sumu kartalla (molemmat pohjat) + lippu, ECMWF-tila.
  // Omat paikat (2026-10-25): tyhjä lista, lista, tähdet kartalla + tallennettu lippu, tallennus- ja poistodialogi.
  'paikat-tyhja':   async page => { await page.evaluate(() => openPlacesView()); await page.waitForTimeout(600); },
  'paikat-lista':   async page => { await seedPlaces(page); await page.evaluate(() => openPlacesView()); await page.waitForTimeout(600); },
  'paikat-kartta':  async page => { await seedPlaces(page);
                                     await page.evaluate(() => { map.jumpTo({center: [24, 68.4], zoom: map.getContainer().clientWidth < 700 ? 4.6 : 5.4}); setPoint(67.8, 24.8); });
                                     await page.waitForTimeout(1200); },
  'paikat-tallenna': async page => { await page.evaluate(() => { map.jumpTo({center: [24, 66.2], zoom: 5}); setPoint(66.5, 25.7); });
                                     await page.waitForTimeout(500); await page.click('.cf-star'); await page.waitForTimeout(1500); },
  'paikat-poisto':  async page => { await seedPlaces(page); await page.evaluate(() => openPlacesView()); await page.waitForTimeout(500);
                                     await page.click('.pl-row:nth-child(2) [data-act="del"]'); await page.waitForTimeout(500); },
  // Toimintatesti (ei kuvaksi): pitkä painallus -> tallennus -> uudelleenlataus, nimen muutos, poisto, raja 50, viallinen data.
  // WebGL-kontekstin menetys ja palautus (2026-10-25): WEBGL_lose_context simuloi iOS:n
  // taustalta paluuta. Tarkistaa, että pilvet, tuuli ja pohjakartta palautuvat ilman
  // sivun uudelleenlatausta. Kuva otetaan palautuksen jälkeen.
  'webgl-palautus': async page => {
    const fail = m => { throw new Error('webgl-palautus: ' + m); };
    await cloudsOn(page);
    if(!await page.evaluate(() => state.windOn)) await page.evaluate(() => setWindOn(true));
    await page.evaluate(() => { map.jumpTo({center: [24, 66], zoom: 4.6}); window.__noReload = 1; });
    await page.waitForTimeout(2500);
    const snap = () => page.evaluate(() => ({labels: map.queryRenderedFeatures().filter(f => /label/.test(f.layer.id)).length, cwg: CWG.ready, wpg: WPG.ready, wpgCount: WPG.count, prog: !!CWG.program,
      clouds: !!map.getLayer('clouds-webgl'), wind: !!map.getLayer('wind-particles'), tiles: map.areTilesLoaded(),
      lost: map.painter.context.gl.isContextLost(), restores: GL_CTX.restores, alive: window.__noReload === 1}));
    const before = await snap();
    if(!before.cwg || !before.wpg || !before.clouds || !before.wind) fail('lähtötila: ' + JSON.stringify(before));
    await page.screenshot({path: OUT + '/webgl-ennen-' + page.viewportSize().width + '.png'});
    if(process.env.WEBGL_NOFIX) await page.evaluate(() => map.off('webglcontextrestored', recoverGLContext));   // vertailu ilman korjausta
    await page.evaluate(() => { window.__ext = map.painter.context.gl.getExtension('WEBGL_lose_context'); window.__ext.loseContext(); });
    await page.waitForTimeout(800);
    const lost = await snap();
    if(!lost.lost) fail('konteksti ei menetetty');
    await page.screenshot({path: OUT + '/webgl-menetetty-' + page.viewportSize().width + '.png'});
    await page.evaluate(() => window.__ext.restoreContext());
    await page.waitForTimeout(6000);
    const after = await snap();
    console.log('  webgl ennen ' + JSON.stringify(before) + '\n  webgl menetetty ' + JSON.stringify(lost) + '\n  webgl palautettu ' + JSON.stringify(after));
    if(after.lost || !after.alive || after.restores !== 1) fail('palautus: ' + JSON.stringify(after));
    if(!after.cwg || !after.prog || !after.wpg || !after.clouds || !after.wind || !(after.wpgCount > 0) || after.labels < before.labels) fail('tasot eivät palanneet: ' + JSON.stringify(after));
  },
  // Reittiohjeet (2026-10-28): lippu + paikkalista selaimessa (window.open), iPhone-sovellus
  // simuloidulla AppLauncherilla (Google Maps asennettu -> valintaikkuna, valinta muistetaan),
  // Android-sovellus (geo:-linkki). Kuva: reitti-ios = valintaikkuna auki.
  // Paikannimet (2026-11-14): kylät z9- ja pikkupaikat z11- (ennen 11 / 13). Kuvat oikeilla tiilillä (ei --offline):
  // Sodankylä-Levi-Luosto ja Kuusamo-Ruka, zoomit 9-12; "ennen" = vanhat rajat setLayerZoomRange-kutsulla.
  'paikannimet': async page => {
    const shot = async (tag) => { await page.waitForTimeout(2500); await page.screenshot({path: page.__shot('paikannimet-' + tag)}); };
    for(const [nm, c] of [['lappi', [26.6, 67.42]], ['kuusamo', [29.4, 66.1]]]) for(const z of [9, 10, 11, 12]){
      await page.evaluate(([c, z]) => { map.jumpTo({center: c, zoom: z}); map.setLayerZoomRange('vt-label-village', 9, 24); map.setLayerZoomRange('vt-label-hamlet', 11, 24); }, [c, z]);
      await shot(nm + '-z' + z + '-uusi');
      await page.evaluate(() => { map.setLayerZoomRange('vt-label-village', 11, 24); map.setLayerZoomRange('vt-label-hamlet', 13, 24); });
      await shot(nm + '-z' + z + '-vanha');
    }
  },
  // Lippu pinona (päätös 157): työkalut + X ylimpänä, tasot alla; 4. rivistä alkaen tanko lyhenee, lipun yläreuna pysyy.
  'lippu-pino':     async page => { await page.evaluate(() => { map.jumpTo({center: [24.6, 67.6], zoom: 6}); if(state.cloudsOn) toggleClouds(); setWindOn(false); setPoint(67.8, 24.8); }); await page.waitForTimeout(400);
    const geo = () => page.evaluate(() => { const f = document.querySelector('.rv-cloudflag .cf-flag').getBoundingClientRect(), d = document.querySelector('.rv-cloudflag .cf-dot').getBoundingClientRect(),
      tl = document.querySelector('.rv-cloudflag .cf-tools').getBoundingClientRect(), x = document.querySelector('.rv-cloudflag .cf-close').getBoundingClientRect();
      return {top: Math.round(f.top), dot: Math.round(d.top + d.height / 2), toolsTop: Math.round(tl.top), closeTop: Math.round(x.top),
        rows: document.querySelectorAll('.rv-cloudflag .cf-row:not([hidden])').length}; });
    const g1 = await geo(); await page.screenshot({path: page.__shot('1')});
    await page.evaluate(() => toggleClouds()); await page.waitForTimeout(300); const g2 = await geo(); await page.screenshot({path: page.__shot('2')});
    await page.evaluate(() => setWindOn(true)); await page.waitForTimeout(300); const g3 = await geo(); await page.screenshot({path: page.__shot('3')});
    const all = [g1, g2, g3], fail = m => { throw new Error('lippu-pino: ' + m + ' ' + JSON.stringify(all)); };
    if(g1.rows !== 1 || g2.rows !== 2 || g3.rows !== 3) fail('rivimäärä');
    for(const g of all){ if(g.toolsTop !== g.top || g.closeTop - g.top > 2) fail('työkalut eivät ylimpänä'); if(Math.abs(g.dot - g2.dot) > 1) fail('piste siirtyi'); }
    if(g2.top >= g1.top) fail('2 tasoa: lippu ei kasvanut ylöspäin');
    if(Math.abs(g3.top - g2.top) > 1) fail('4. rivi nosti lippua (tangon pitää lyhetä)'); },
  // Tiehaku (nearestRoad) korvataan reitti-tiloissa: oikealla verkolla lähin tie siirtäisi testipistettä.
  'reitti-lippu':   async page => { await seedPlaces(page); await page.evaluate(() => { map.jumpTo({center: [23, 67.8], zoom: 6}); setPoint(67.8, 24.8); }); await page.waitForTimeout(600);
    await page.evaluate(() => { window.nearestRoad = async () => null; window.__open = []; window.open = u => { window.__open.push(u); }; });
    await page.click('.rv-cloudflag .cf-nav'); await page.waitForTimeout(200); const o = await page.evaluate(() => window.__open.filter(u => u !== 'about:blank'));
    if(!o.length || !o[0].startsWith('https://www.google.com/maps/dir/?api=1&destination=67.800000,24.800000')) throw new Error('reitti-lippu: ' + JSON.stringify(o)); },
  // Reitti lähimmälle tielle (2026-11-14): piste kaukana tiestä -> määränpää = tien kohta + ilmoitus etäisyydestä.
  'reitti-tie':     async page => { await seedPlaces(page); await page.evaluate(() => { map.jumpTo({center: [24.5, 68.2], zoom: 8}); setPoint(68.2, 24.5); }); await page.waitForTimeout(600);
    await page.evaluate(() => { window.nearestRoad = () => new Promise(r => setTimeout(() => r({lat: 68.21, lon: 24.52, km: 2.3}), 700));
      window.__open = []; window.open = u => { window.__open.push(u); }; });
    await page.click('.rv-cloudflag .cf-nav'); await page.waitForTimeout(500);
    const f = await page.evaluate(() => ({msg: $('msg').textContent, want: t('nav.finding')}));
    if(f.msg !== f.want) throw new Error('reitti-tie: hakuviesti ' + JSON.stringify(f));
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({o: window.__open.filter(u => u !== 'about:blank'), msg: $('msg').textContent, want: t('nav.snapped', {d: fmtDist(2.3, 1)})}));
    if(!r.o.length || !r.o[0].startsWith('https://www.google.com/maps/dir/?api=1&destination=68.210000,24.520000')) throw new Error('reitti-tie: ' + JSON.stringify(r.o));
    if(r.msg !== r.want) throw new Error('reitti-tie: viesti ' + JSON.stringify(r)); },
  'reitti-lista':   async page => { await seedPlaces(page); await page.evaluate(() => openPlacesView()); await page.waitForTimeout(600); },
  'reitti-android': async page => { await seedPlaces(page); await page.evaluate(() => { window.nearestRoad = async () => null; setPoint(67.8, 24.8); }); await page.waitForTimeout(400);
    await page.click('.rv-cloudflag .cf-nav'); await page.waitForTimeout(200);
    const o = await page.evaluate(() => window.__open);
    if(o.length !== 1 || o[0] !== 'geo:67.800000,24.800000?q=67.800000,24.800000(Levi)') throw new Error('reitti-android: ' + JSON.stringify(o)); },
  'reitti-ios':     async page => {
    const fail = m => { throw new Error('reitti-ios: ' + m); };
    await seedPlaces(page); await page.evaluate(() => { window.nearestRoad = async () => null; setPoint(67.8, 24.8); }); await page.waitForTimeout(400);
    await page.click('.rv-cloudflag .cf-nav'); await page.waitForTimeout(300);
    if(!await page.evaluate(() => document.body.classList.contains('pl-dlg'))) fail('valintaikkuna ei auennut');
    const labels = await page.$$eval('#placeDlgChoices button', bs => bs.map(b => b.textContent));
    if(labels.length !== 2) fail('valinnat ' + labels);
    await page.click('#placeDlgChoices button:nth-child(2)'); await page.waitForTimeout(200);
    let o = await page.evaluate(() => window.__open);
    if(o[0] !== 'comgooglemaps://?daddr=67.800000,24.800000&directionsmode=driving') fail('google ' + JSON.stringify(o));
    if(await page.evaluate(() => localStorage.getItem('rv-nav-app')) !== 'google') fail('ei muistettu');
    await page.click('.rv-cloudflag .cf-nav'); await page.waitForTimeout(300);
    if(await page.evaluate(() => document.body.classList.contains('pl-dlg'))) fail('kysyi uudelleen');
    o = await page.evaluate(() => window.__open);
    if(o.length !== 2) fail('toinen avaus ' + JSON.stringify(o));
    if(await page.evaluate(() => $('navRow').hidden)) fail('asetusrivi piilossa');
    await page.evaluate(() => { localStorage.removeItem('rv-nav-app'); navApp = null; });
    await page.click('.rv-cloudflag .cf-nav'); await page.waitForTimeout(400);
  },
  // Pro-testikytkin (2026-10-28): pro-*-tilat ladataan testikäännöksenä (data-testbuild, kytkin asetuksissa).
  // Asetukset Ilmainen-tilassa: hälytysrivin PRO-siru tekstin perässä samalla rivillä (2026-11-11, karkasi Kieli-riville).
  'pro-asetukset-siru': async page => {
    await page.evaluate(() => setProTestMode('free')); await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const c = $('alertsNavPro').getBoundingClientRect(), row = $('alertsNavRow').getBoundingClientRect(),
      t = document.querySelector('#alertsNavRow [data-i18n="alerts.title"]').getBoundingClientRect();
      return {inRow: c.top >= row.top && c.bottom <= row.bottom, afterText: c.left >= t.right, visible: c.width > 0}; });
    if(!r.inRow || !r.afterText || !r.visible) throw new Error('pro-asetukset-siru: ' + JSON.stringify(r));
    console.log('pro-asetukset-siru: OK');
  },
  // Ilmainen (2026-11-11, puhelinvideo): Sumu ECMWF:llä (lukittu + ei saatavilla) avaa Pro-ikkunan; ☰ ja
  // tasovalikon kosketus sulkevat Pro-ikkunan.
  'pro-sumu-lukittu': async page => {
    const fail = m => { throw new Error('pro-sumu-lukittu: ' + m); };
    const pro = () => page.evaluate(() => document.body.classList.contains('pro-sheet'));
    await page.evaluate(() => { setProTestMode('free'); switchCloudModel('ecmwf'); }); await page.waitForTimeout(600);
    await openLayers(page);
    if(await page.evaluate(() => fogAvailable())) fail('sumu saatavilla ECMWF:llä (testi ei kata tapausta)');
    await page.click('#lmBody [data-act="cloud"][data-v="fog"]'); await page.waitForTimeout(400);
    if(!await pro()) fail('Sumu ei avannut Pro-ikkunaa');
    if(await page.evaluate(() => state.cloudLayer) !== 'total') fail('sumu valittiin');
    await page.click('#menuBtn'); await page.waitForTimeout(500);
    if(await pro()) fail('☰ ei sulkenut Pro-ikkunaa');
    if(await page.evaluate(() => state.openMenu) !== 'layerMenu') fail('tasovalikko ei auennut');
    await page.evaluate(() => openProSheet('fog')); await page.evaluate(() => openMenu('layerMenu')); await page.waitForTimeout(300);
    if(await pro()) fail('openMenu ei sulkenut Pro-ikkunaa');
    await page.evaluate(() => { document.body.classList.add('pro-sheet'); $('proSheetBackdrop').classList.add('open'); });
    await page.dispatchEvent('#lmBody', 'pointerdown');
    if(await pro()) fail('tasovalikon kosketus ei sulkenut Pro-ikkunaa');
    await page.click('#lmBody [data-act="wind"][data-v="500"]'); await page.waitForTimeout(300);
    if(!await pro()) fail('tuulikorkeus ei avannut Pro-ikkunaa');
    await page.evaluate(() => { closeProSheet(); setProTestMode('open'); });
    console.log('pro-sumu-lukittu: OK');
  },
  'pro-asetukset': async page => { await openLayers(page); await lmClick(page, 'settings'); await page.click('#devNavRow'); await page.waitForTimeout(400); },
  // Alapalkin napautus kosketuksella (11.11.2026, puhelintesti Android): infoikkuna avautuu pointerupissa ja alapalkki muuttuu
  // läpinapautettavaksi; selaimen myöhempi click osui karttaan -> lippu. Napautus ei saa valita pistettä.
  'alapalkki-napautus': async page => {
    const fail = m => { throw new Error('alapalkki-napautus: ' + m); };
    await page.evaluate(() => { try{ clearPoint(); }catch(e){} });
    for(let i = 0; i < 5; i++){
      await page.tap('#infoBar'); await page.waitForTimeout(700);
      const r = await page.evaluate(() => ({open: state.infoOpen, point: !!state.point, flag: !!document.querySelector('.rv-cloudflag')}));
      if(!r.open) fail('infoikkuna ei auennut (' + i + ')');
      if(r.point || r.flag) fail('napautus valitsi pisteen kartalta (' + i + ') ' + JSON.stringify(r));
      await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(500);
    }
    console.log('alapalkki-napautus: OK');
  },
  // Asetukset + Kehittäjä-näkymä (11.11.2026): päänäkymässä ei kehitysrivejä eikä Näkymä-otsikkoa; Kehittäjä › viimeisenä
  // (PRO_TEST_UI); alanäkymässä siirretyt rivit, Lähde valintariveinä (simuloitu Dev-latain, 5 haaraa), takaisin = Asetukset,
  // X = kaikki kiinni; rivit >= 44 px; haptiikkatesti kirjaa kutsut.
  // Nopeusmittaus (25.12.2026, lib/aurora-perf.js): kierros läpi, alkutila palautuu, tulosteksti ja kopiointi; nauhoitus.
  // PERF_CPU=4 = hidastettu suoritin. Luvut ovat ohjelmallisen piirron lukuja, eivät puhelimen.
  nopeusmittaus: async page => {
    const fail = m => { throw new Error('nopeusmittaus: ' + m); };
    if(+process.env.PERF_CPU > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: +process.env.PERF_CPU});
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('devView'); $('perfRows').scrollIntoView({block: 'center'}); }); await page.waitForTimeout(700);
    await page.screenshot({path: page.__shot('rivit')});
    // Yhdistetty ennuste (ei tuulta): mittaus vaihtaa mallin ajaksi ja palauttaa sen, tuuli piirtyy.
    await page.evaluate(() => switchCloudModel('median')); await page.waitForTimeout(800);
    const snap = () => page.evaluate(() => JSON.stringify([state.cloudModel, localStorage.getItem('rv-cloud-model'), state.cloudsOn, state.auroraOn, state.windOn, state.hour, map.getZoom().toFixed(3), map.getCenter().lng.toFixed(3), map.getPixelRatio(), hapticsOn, Object.prototype.hasOwnProperty.call(map, '_render'), !!document.querySelector('html.tlglass')]));
    const a = await snap();
    await page.click('#perfRunRow'); await page.waitForSelector('#perfBar'); await page.waitForTimeout(12000);
    await page.screenshot({path: page.__shot('kaynnissa')});
    await page.waitForSelector('#perfResult', {timeout: 400000}); await page.waitForTimeout(1200);
    const txt = await page.textContent('#perfText'), b = await snap();
    console.log(txt);
    if(/KESKEYTYI/.test(txt) || /NaN|undefined|Infinity/.test(txt)) fail('tulos vajaa');
    if((txt.match(/ruutua\/s/g) || []).length < 18) fail('rivejä puuttuu');
    if(/EI PIIRTYNYT/.test(txt) || !/\+ tuuli: .*tuulihiukkasia [1-9]/.test(txt)) fail('tuuli ei piirtynyt');
    if(a !== b) fail('alkutila ei palautunut: ' + a + ' -> ' + b);
    await page.screenshot({path: page.__shot('tulos')});
    await page.click('#perfCopy'); await page.waitForTimeout(300);
    if(await page.textContent('#perfCopy') !== 'Kopioitu') fail('kopiointi');
    await page.click('#perfClose');
    await page.evaluate(() => { window.__rec = AuroraPerf.record(7); }); await page.waitForTimeout(500); await page.screenshot({path: page.__shot('nauhoitus')});
    await page.click('#infoBar'); await page.waitForTimeout(900); await page.click('#tabBtn7d'); await page.waitForTimeout(700); await page.click('#infoClose');
    await page.waitForSelector('#perfResult', {timeout: 30000});
    const rec = (await page.textContent('#perfText')).split('NOPEUSMITTAUS')[0]; console.log(rec);
    if(!/OMAN KÄYTÖN/.test(rec) || /NaN|undefined/.test(rec)) fail('nauhoitus');
    // Keskeytys palauttaa alkutilan
    await page.click('#perfClose'); const c = await snap();
    await page.evaluate(() => { AuroraPerf.run(); }); await page.waitForTimeout(6000); await page.click('#perfBar button');
    await page.waitForSelector('#perfResult', {timeout: 60000}); await page.waitForTimeout(1200);
    if(!/KESKEYTYI: keskeytetty/.test(await page.textContent('#perfText')) || c !== await snap()) fail('keskeytys: ' + c + ' -> ' + await snap());
  },
  kehittaja: async page => {
    const fail = m => { throw new Error('kehittaja: ' + m); };
    page.setDefaultTimeout(8000);
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    const main = await page.evaluate(() => [...$('settingsPanel').children].filter(e => !e.hidden && e.offsetHeight).map(e => e.id || e.className));
    for(const id of ['proTestRow', 'devRow', 'devDebugSwitch', 'viewLabel', 'testLabel'])
      if(main.includes(id)) fail('päänäkymässä ' + id);
    if(main[main.length - 1] !== 'devNavRow') fail('Kehittäjä ei viimeisenä: ' + main.join(','));
    const dh = await page.evaluate(() => $('devNavRow').getBoundingClientRect().height);
    if(dh < 52) fail('Kehittäjä-rivi ' + dh + ' px');
    await page.screenshot({path: page.__shot('asetukset')});
    await page.click('#devNavRow'); await page.waitForTimeout(500);
    if(await page.evaluate(() => $('devView').hidden)) fail('näkymä ei auennut');
    const list = await page.evaluate(() => [...$('devSeg').children].map(b => [b.textContent, b.getAttribute('aria-checked'), Math.round(b.getBoundingClientRect().height)]));
    if(list.length !== 6 || list[0][0] !== 'main') fail('lähderivit: ' + JSON.stringify(list));
    if(list.some(r => r[2] < 44)) fail('lähderivi alle 44 px: ' + JSON.stringify(list));
    if(list.filter(r => r[1] === 'true').map(r => r[0]).join() !== 'claude/esim-c') fail('valittu väärin: ' + JSON.stringify(list));
    const rows = await page.evaluate(() => [...$('devView').querySelectorAll('button')].filter(b => b.offsetHeight && !b.closest('.seg')).map(b => [b.id || b.className, Math.round(b.getBoundingClientRect().height)]));
    if(rows.some(r => r[1] < 44)) fail('rivi alle 44 px: ' + JSON.stringify(rows));
    await page.screenshot({path: page.__shot('nakyma')});
    await page.click('#devSeg .dev-opt:nth-child(2)'); await page.waitForTimeout(200);
    if(await page.evaluate(() => window.__devSet) !== 'claude/esim-a') fail('lähteen vaihto ei kutsunut RV_DEV.set');
    // Android (7.12.2026): haptiikan tapa Auto | Natiivi | 30 ms; testi = varatapa + natiivit rivit (vanha APK: "ei käännöksessä").
    const seg = await page.evaluate(() => $('hapticAndroidRow').hidden ? null : [...$('hapticAndroidSeg').querySelectorAll('button')].map(b => b.textContent + ':' + b.getAttribute('aria-checked')).join());
    if(seg !== 'Auto:true,Natiivi:false,30 ms:false') fail('Android-haptiikan valinta: ' + seg);
    await page.click('#hapticTestRow'); await page.waitForTimeout(11000);
    const hl = await page.evaluate(() => [$('hapticTestLog').textContent, window.__hap.join(',')]);
    if(!/1\/8 nykyinen varatapa: vibrate 30 ms: ok/.test(hl[0]) || !/8\/8 .*: ei käännöksessä/.test(hl[0]) || !/käytössä nyt: vibrate 30 ms/.test(hl[0]) || hl[1] !== 'vibrate') fail('haptiikkatesti: ' + JSON.stringify(hl));
    await page.screenshot({path: page.__shot('haptiikka')});
    // Kehittäjä-näkymän siivous (22.11.2026): ei natiivin tasovalikon, napautusalueiden, turva-alueiden eikä YouTube-keinojen kytkimiä.
    const gone = await page.evaluate(() => ['lmSheetSwitch', 'tap44Switch', 'insetDiag', 'ytOpt_pre', 'ytOpt_early', 'ytOpt_reuse', 'ytOpt_api'].filter(id => document.getElementById(id)));
    if(gone.length) fail('poistettavia rivejä jäljellä: ' + gone.join(','));
    // YouTube-soittimen mittari (päätökset 80-82): näkyy, esimerkkirivi mediaaniksi.
    await page.evaluate(() => { localStorage.setItem('rv-yt-perf', JSON.stringify([{at: 1, cam: 'levi', os: 'android', api: true, reuse: false,
      ev: {iframe: 12, load: 640, playing: 1480}, frames: {n: 16, drop: 1, max: 33}, t0: 1}])); renderYtPerf();
      $('ytPerfDiag').scrollIntoView({block: 'center'}); });
    await page.waitForTimeout(300);
    const yp = await page.evaluate(() => ({vis: !$('ytPerfDiag').hidden, txt: $('ytPerfText').textContent}));
    if(!yp.vis || !/kuva 1480/.test(yp.txt)) fail('YouTube-mittari: ' + JSON.stringify(yp));
    await page.screenshot({path: page.__shot('yt-mittari')});
    await page.click('#lmHead .panel-head[data-view="devView"] .lm-back'); await page.waitForTimeout(400);
    if(await page.evaluate(() => $('settingsPanel').hidden)) fail('takaisin ei Asetuksiin');
    await page.click('#devNavRow'); await page.waitForTimeout(400);
    await page.click('#lmClose'); await page.waitForTimeout(500);
    if(await page.evaluate(() => state.openMenu === 'layerMenu')) fail('X ei sulkenut');
    console.log('kehittaja: OK ' + JSON.stringify(list.map(r => r[0])));
  },
  'pro-ilmainen': async page => {
    await page.evaluate(() => { setProTestMode('free'); if(!state.cloudsOn) toggleClouds(); if(!state.windOn) setWindOn(true); });
    await openLayers(page);
  },
  // Päätös 69 (27.11.2026): mahtuvatko tekstit valitulla kielellä. Käy läpi näkymät, kuvaa jokaisen ja etsii tekstit,
  // jotka leikkautuvat (overflow/ellipsis), menevät näytön yli tai napin/välilehden reunan yli. Tulos konsoliin ja
  // <koko>-kielet-mahtuu-<kieli>.json. Ajo: node scripts/screenshots.mjs --offline --sizes=360x640 --states=kielet-mahtuu --lang=fr
  'kielet-mahtuu': async page => {
    const ev = (f, a) => page.evaluate(f, a);
    const audit = () => ev(() => {
      const out = [], W = innerWidth;
      const vis = el => { const cs = getComputedStyle(el); if(cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
        const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
      for(const el of document.querySelectorAll('body *')){
        if(el.closest('#map, svg, script, style, #dbgMap, .maplibregl-ctrl, [hidden], [aria-hidden="true"]')) continue;
        const txt = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
        if(!txt || !vis(el) || el.clientWidth <= 2) continue;   // ruudunlukijan piilotekstit (sr-only)
        let p = el, ok = true; while(p && p !== document.body){ if(!vis(p)) { ok = false; break; } p = p.parentElement; }
        if(!ok) continue;
        // osuuko päällimmäinen elementti tekstiin (ei toisen ikkunan alla)
        const range = document.createRange(); range.selectNodeContents(el); const tr = range.getBoundingClientRect();
        const cx = Math.min(W - 1, Math.max(0, tr.left + tr.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, tr.top + tr.height / 2));
        const top = document.elementFromPoint(cx, cy); if(top && !el.contains(top) && !top.contains(el)) continue;
        const cs = getComputedStyle(el), sel = (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''));
        const why = [];
        if((/hidden|clip/.test(cs.overflowX) || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) why.push('leikkautuu ' + el.scrollWidth + '>' + el.clientWidth);
        if(tr.right > W + 0.5 || tr.left < -0.5) why.push('näytön yli');
        const box = el.parentElement && el.closest('button, [role=tab], [role=switch], .seg, .lm-pill');
        if(box && box !== el){ const b = box.getBoundingClientRect(); if(tr.right > b.right + 1 || tr.left < b.left - 1) why.push('napin yli'); }
        if(why.length) out.push({sel, txt: txt.slice(0, 80), why: why.join(', ')});
      }
      return out;
    });
    const res = {};
    const step = async (name, f, arg) => {
      try{ await ev(f, arg); await page.waitForTimeout(450); res[name] = await audit(); await page.screenshot({path: page.__shot(name)}); }
      catch(e){ res[name] = [{sel: '-', txt: 'VIRHE: ' + e.message.split('\n')[0], why: ''}]; }
    };
    await page.waitForTimeout(800);
    await step('kartta', () => { closeMenu(); setInfoOpen(false); });
    await step('nyt', () => { setInfoOpen(true, true); selectInfoTab('tabBtnNow'); $('info').classList.add('full'); });
    await step('nyt-alas', () => { const b = $('info').querySelector('.is-body'); if(b) b.scrollTop = b.scrollHeight; });
    await step('yo', () => selectInfoTab('tabBtnNight'));
    await step('viikko', () => selectInfoTab('tabBtn7d'));
    await step('yon-tunnit', () => { const k = (week.nights || []).findIndex(n => n && n.kind === 'ok'); if(k >= 0) openNightDetail(k); });
    await step('selitykset', () => openGlossary());
    await step('kaavio-kp', () => { closeInfoAll(); setInfoOpen(true, true); $('info').classList.add('full'); selectInfoTab('tabBtnNow'); openSwChart('kp'); });
    await step('tasot', () => { closeInfoAll(); openMenu('layerMenu'); setLmView('lmMain'); });
    for(const v of ['settingsPanel', 'aboutPanel', 'lmInfoView', 'placesView', 'alertsView']) await step(v, v => setLmView(v), v);
    await step('pro-nakyma', () => openProView());
    await step('pro-ikkuna', () => { closeMenu(); openProSheet('cloudLayers'); });
    await step('saamalli', () => { closeProSheet(); setModelQuickOpen(true); });
    await step('opastus-0', async () => { setModelQuickOpen(false); await introStart(); });
    for(let i = 1; i < 6; i++) await step('opastus-' + i, i => introShowStep(i), i);
    await ev(() => { try{ introEnd(false); }catch(e){} });
    await step('lippu', () => { setPoint(68.9, 20.8); });
    let n = 0;
    for(const [k, list] of Object.entries(res)) for(const x of list){ n++; console.log(`kielet-mahtuu ${LANG} ${k}: ${x.sel} "${x.txt}" ${x.why}`); }
    fs.writeFileSync(page.__shot('tulos').replace(/\.png$/, '.json'), JSON.stringify(res, null, 1));
    console.log(`kielet-mahtuu ${LANG}: ${n} havaintoa`);
  },
  'pro-ikkuna': async page => {
    await page.evaluate(() => { setProTestMode('free'); if(!state.cloudsOn) toggleClouds(); });
    await openLayers(page); await lmClick(page, 'cloud', 'low'); await page.waitForTimeout(400);
  },
  // Alareunan suojakaista (2026-10-28) väritettynä + tarkistus: kaista ei peitä alapalkkia eikä aikajanaa.
  'suojakaista': async page => {
    await page.evaluate(() => { document.body.classList.add('edge-guard-show'); if(!state.cloudsOn) toggleClouds(); });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const g = document.getElementById('edgeGuard').getBoundingClientRect();
      const hit = id => { const b = document.getElementById(id).getBoundingClientRect();
        const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!el && (el.id === id || !!el.closest('#' + id)); };
      const below = document.elementFromPoint(innerWidth - 20, innerHeight - 4);
      return {h: g.height, bar: hit('infoBar'), tl: hit('timeline'), guard: below && below.id === 'edgeGuard'};
    });
    if(r.h < 20 || !r.bar || !r.tl || !r.guard) throw new Error('suojakaista: ' + JSON.stringify(r));
    // Veto ylös kaistalta (kuten sovellusten vaihtoele) ei liikuta karttaa; sama veto kartalta liikuttaa.
    const vp = page.viewportSize(), center = () => page.evaluate(() => map.getCenter().lat);
    const drag = async (x, y0) => { await page.mouse.move(x, y0); await page.mouse.down();
      for(let i = 1; i <= 8; i++) await page.mouse.move(x, y0 - i * 25); await page.mouse.up(); await page.waitForTimeout(400); };
    const c0 = await center(); await drag(vp.width - 20, vp.height - 6);
    if(Math.abs(await center() - c0) > 1e-6) throw new Error('suojakaista: kartta liikkui kaistalta');
    const c1 = await center(); await drag(vp.width / 2, vp.height / 2);
    if(Math.abs(await center() - c1) < 1e-4) throw new Error('suojakaista: kartta ei liikkunut kartalta (testi ei toimi)');
  },
  // Päätös 102 (29.11.2026), kohta 1: karttanappien suojakaista. Kaista nappien vasemmasta reunasta oikeaan reunaan,
  // ☰:sta alimpaan nappiin; napautus napin oikealla / ylä- tai alapuolella (48 px) = nappi; napautus nappien välissä ja
  // veto kaistalta eivät mene kartalle.
  'napit-kaista': async page => {
    const fail = m => { throw new Error('napit-kaista: ' + m); };
    await page.evaluate(() => document.body.classList.add('edge-guard-show'));
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const g = $('btnGuard').getBoundingClientRect(), m = layoutRect($('menuBtn')), l = layoutRect($('locateBtn')), c = layoutRect($('camerasBtn')), p = layoutRect($('placesBtn'));
      const xs = btnGuardButtons().map(el => layoutRect(el).left);
      return {g: {l: g.left, r: g.right, t: g.top, b: g.bottom}, m, l, c, p, minLeft: Math.min(...xs), W: innerWidth};
    });
    if(Math.abs(r.g.r - r.W) > 1 || Math.abs(r.g.l - r.minLeft) > 1) fail('kaistan vaakarajat ' + JSON.stringify(r.g) + ' / ' + r.minLeft);
    if(r.g.t > r.m.top + 0.5 || r.g.b < r.l.bottom - 0.5) fail('kaista ei kata ☰ - Oma sijainti ' + JSON.stringify(r.g));
    console.log('napit-kaista', JSON.stringify(r.g));
    await page.screenshot({path: page.__shot('napit-kaista')});
    await page.evaluate(() => document.body.classList.remove('edge-guard-show'));
    const pt = () => page.evaluate(() => !!state.point);
    const cam = () => page.evaluate(() => !!state.camerasOn);
    // Napin oikealla puolella (näytön reunassa) ja 2 px alapuolella = nappi.
    const c0 = await cam();
    await page.mouse.click(r.W - 3, (r.c.top + r.c.bottom) / 2); await page.waitForTimeout(400);
    if(await cam() === c0) fail('napautus kamera-napin oikealla puolella ei osunut nappiin');
    const c1 = await cam();
    await page.mouse.click((r.c.left + r.c.right) / 2 + 4, r.c.bottom + 1.5); await page.waitForTimeout(400);
    if(await cam() === c1) fail('napautus 1,5 px kamera-napin alapuolella ei osunut nappiin');
    // Nappien välissä (kosketusalueiden ulkopuolella, ei vasemmalle laajennusta): ei nappia, ei karttapistettä.
    if(await pt()) await page.evaluate(() => clearPoint());
    const gapY = (r.c.bottom + r.p.top) / 2;
    const camBefore = await cam();
    await page.mouse.click(r.c.left + 2, gapY); await page.waitForTimeout(600);
    if(await pt()) fail('napautus nappien välissä valitsi karttapisteen');
    if(await cam() !== camBefore) fail('napautus nappien välissä osui nappiin');
    // Vasemmalla, kaistan ulkopuolella: kartta saa napautuksen (testi toimii).
    await page.mouse.click(r.minLeft - 30, gapY); await page.waitForTimeout(600);
    if(!await pt()) fail('napautus kaistan vasemmalla puolella ei valinnut pistettä (testi ei toimi)');
    // Veto kaistalta ei liikuta karttaa.
    const center = () => page.evaluate(() => map.getCenter().lng);
    await page.waitForTimeout(1500);   // pisteen valinta voi siirtää karttaa (fitFlagClear) -> odota liike loppuun
    const lng0 = await center();
    await page.mouse.move(r.c.left + 4, gapY); await page.mouse.down();
    for(let i = 1; i <= 8; i++) await page.mouse.move(r.c.left + 4 - i * 25, gapY + i * 5);
    await page.mouse.up(); await page.waitForTimeout(400);
    if(Math.abs(await center() - lng0) > 1e-6) fail('veto kaistalta liikutti karttaa');
  },
  // Päätös 102, kohdat 2-5: kuun kuvake (7 vrk + KUU-kortti), päivänäkymä ilman KUU-riviä, selaus, heikon yön teksti.
  // Päätös 103 (29.11.2026): yön tuntinäkymän ja Tänä yönä -näkymän asettelu lukittu. Ajetaan kielittäin (--lang) ja
  // leveyksillä 360/390/430; sisällä 24 h ja 12 h. Epäonnistuu, jos kaavion, vihjeen, päivänvaihtorivin tai laatikoiden
  // y eroaa (> 0 px) Paras aika- ja Ei hyviä -tilan välillä tai kuun vaiheen mukaan, jos arvoikkuna leikkaa otsikkoalueen,
  // jos Kuu-laatikko leikkautuu tai jos pikapalkki ei näy vanhalla tallennetulla arvolla "pois" (rv-quickbar = 0).
  'yo-lukitus': async page => {
    const fail = m => { throw new Error('yo-lukitus ' + LANG + ': ' + m); };
    const qb = await page.evaluate(() => ['cloudsBtn', 'camerasBtn', 'placesBtn', 'locateBtn'].map(id => { const e = $(id);
      return {id, ls: localStorage.getItem('rv-quickbar'), vis: !!e.getClientRects().length && getComputedStyle(e).display !== 'none' && !e.classList.contains('btn-off')}; }));
    console.log('pikapalkki', JSON.stringify(qb));
    if(qb.some(b => !b.vis)) fail('pikapalkki ei näy vanhalla arvolla pois: ' + JSON.stringify(qb));
    if(qb[0].ls !== '0') fail('testin oletus: rv-quickbar = 0 puuttuu');
    if(await page.evaluate(() => !!$('quickbarSwitch'))) fail('Näytä pikapalkki -rivi yhä Asetuksissa');
    await openWeek(page);
    const k0 = await page.evaluate(() => { const i = (week.nights || []).findIndex(n => n && n.kind === 'ok' && n.best && !n.approx); return i; });
    if(k0 < 0) fail('ei yötä, jolla Paras aika');
    await page.evaluate(k => openNightDetail(k), k0); await page.waitForTimeout(700);
    // Mittaus: y-koordinaatit suhteessa vierittävän laatikon yläreunaan (vieritys nollattu).
    const meas = (view) => page.evaluate(view => {
      const V = view === 'nd' ? {box: 'ndBox', sum: 'ndSum', body: 'ndBody', facts: 'ndFacts', nav: 'ndNav'}
                              : {box: null, sum: 'nightSum', body: 'nightBody', facts: 'nightFacts', nav: null};
      const ref = (V.box ? $(V.box) : $('tabNight')).getBoundingClientRect().top;
      const y = el => el ? Math.round((el.getBoundingClientRect().top - ref) * 100) / 100 : null;
      const sum = $(V.sum), body = $(V.body), cells = [...$(V.facts).querySelectorAll('.sw-cell')];
      const bg = body.querySelector('.ch-bg'), hint = body.querySelector('.ch-hint');
      const moonB = $(V.facts).querySelector('.nt-moon-card b');
      const lh = moonB ? parseFloat(getComputedStyle(moonB).lineHeight) : 0;
      const r = {sumH: Math.round(sum.getBoundingClientRect().height * 100) / 100, chart: y(bg), hint: y(hint), nav: V.nav ? y($(V.nav)) : null,
        facts: cells.map(c => y(c)), heights: cells.map(c => Math.round(c.getBoundingClientRect().height * 100) / 100),
        moonLines: moonB ? Math.round(moonB.scrollHeight / lh) : null,
        clip: cells.some(c => c.scrollHeight > c.clientHeight + 1 || [...c.querySelectorAll('small,b,.sw-sub,.nt-moon-pct')].some(e => e.scrollWidth > e.clientWidth + 1))};
      if(V.nav){
        // Nuolet päivämäärätekstin pystykeskellä (ei-tyhjä päiväys), napautusalue >= 44 px.
        r.navOff = [...$(V.nav).querySelectorAll('.nd-nav-btn')].map(b => { const a = b.querySelector('.nd-nav-arr svg').getBoundingClientRect(), d = b.querySelector('.nd-nav-date');
          const dr = d.getBoundingClientRect(), bb = b.getBoundingClientRect();
          return {d: d.textContent ? Math.abs((a.top + a.bottom) / 2 - (dr.top + dr.bottom) / 2) : 0, tap: Math.min(bb.width, bb.height)}; });
      }
      const pill = sum.querySelector('.nt-pill'), tt = sum.querySelector('.nt-head .nt-best');
      if(pill && tt){ const c = e => { const q = e.getBoundingClientRect(); return (q.top + q.bottom) / 2; }; r.pillOff = Math.abs(c(pill) - c(tt)); }
      r.sumTop = y(sum);
      return r;
    }, view);
    const same = (a, b, what) => {
      for(const k of ['chart', 'hint', 'nav']) if(a[k] !== b[k]) fail(what + ': ' + k + ' ' + a[k] + ' != ' + b[k]);
      if(JSON.stringify(a.facts) !== JSON.stringify(b.facts)) fail(what + ': laatikot ' + a.facts + ' != ' + b.facts);
      if(JSON.stringify(a.heights) !== JSON.stringify(b.heights)) fail(what + ': laatikoiden korkeus ' + a.heights + ' != ' + b.heights);
    };
    const PHASES = ['new', 'waxCres', 'firstQ', 'waxGib', 'full', 'waneGib', 'lastQ', 'waneCres'];
    for(const clock of ['24', '12']){
      await page.evaluate(c => { UNITS.clock = c; renderNightDetail(); $('ndBox').scrollTop = 0; }, clock); await page.waitForTimeout(250);
      const good = await meas('nd');
      console.log('yo-lukitus', LANG, clock, 'Paras aika', JSON.stringify(good));
      if(good.sumTop < 11.5) fail('otsikkoalue ei ala 12 px otsikkorivin alapuolelta: ' + good.sumTop);
      if(good.pillOff == null || good.pillOff > 1) fail('pillerin ja tekstin keskikohdat eri korkeudella: ' + good.pillOff);
      if(good.clip) fail('laatikossa leikkautuu teksti');
      if(good.moonLines > 2) fail('vaiheen nimi yli kahden rivin');
      if(good.heights[0] !== good.heights[1]) fail('Pimeää- ja Kuu-laatikko eri korkeita: ' + good.heights);
      if(good.navOff.some(o => o.d > 0.5 || o.tap < 44)) fail('päivänvaihtorivin nuolet: ' + JSON.stringify(good.navOff));
      await page.screenshot({path: page.__shot('yo-lukitus-' + clock + '-paras')});
      // Ei hyviä -tila (< 5 %): sama yö, paras arvo pakotettu alle rajan.
      await page.evaluate(() => { const n = week.nights[week.detail]; n._best = n.best; n.best = {...n.best, max: 3, good: false}; renderNightDetail(); });
      await page.waitForTimeout(200);
      const weak = await meas('nd');
      console.log('yo-lukitus', LANG, clock, 'Ei hyviä', JSON.stringify(weak));
      same(good, weak, clock + ' Paras aika vs Ei hyviä');
      await page.screenshot({path: page.__shot('yo-lukitus-' + clock + '-eihyvia')});
      await page.evaluate(() => { const n = week.nights[week.detail]; n.best = n._best; delete n._best; });
      // Kuun vaihe ja puuttuva nousu/lasku: laatikoiden y ja korkeus samat.
      for(const ph of PHASES){
        const r = await page.evaluate(ph => { window._mpk = window._mpk || moonPhaseKey; moonPhaseKey = () => ph; renderNightDetail(); return 1; }, ph);
        const m = await meas('nd');
        if(m.clip || m.moonLines > 2) fail(clock + ' vaihe ' + ph + ' leikkautuu tai yli 2 riviä: ' + JSON.stringify(m));
        same(good, m, clock + ' vaihe ' + ph);
      }
      await page.evaluate(() => { const n = week.nights[week.detail], d = n.moon.day || (n.moon.day = {}); n._day = {...d}; d.rise = null; renderNightDetail(); });
      const nr = await meas('nd'); same(good, nr, clock + ' kuu ei nouse');
      const evTxt = await page.evaluate(() => $('ndFacts').querySelector('.nt-moon-ev').textContent);
      if(!evTxt.includes('–')) fail('puuttuva nousu ei näy viivana: ' + evTxt);
      await page.evaluate(() => { const n = week.nights[week.detail]; n.moon.day = n._day; delete n._day; moonPhaseKey = window._mpk; renderNightDetail(); });
      // Kuu-laatikon alarivi: nuolikuvakkeet nimillä, ei sanoja nousee/laskee, järjestys aikajärjestys.
      const ev = await page.evaluate(() => { const n = week.nights[week.detail], d = n.moon.day || {}, e = $('ndFacts').querySelector('.nt-moon-ev');
        return {labels: [...e.querySelectorAll('svg[role=img]')].map(s => s.getAttribute('aria-label')), txt: e.textContent,
          riseFirst: !(d.rise && d.set) || d.rise < d.set, card: $('ndFacts').querySelector('.nt-moon-card').textContent}; });
      console.log('kuun alarivi', JSON.stringify(ev));
      const want = await page.evaluate(() => [t('night.moonRiseA'), t('night.moonSetA')]);
      if(JSON.stringify(ev.riseFirst ? ev.labels : [...ev.labels].reverse()) !== JSON.stringify(want)) fail('nuolien nimet/järjestys: ' + JSON.stringify(ev));
      // Arvoikkuna auki: ei leikkaa otsikkoaluetta; väli = arvoikkuna + 12 px.
      const svg = await page.$('#ndChartWrap svg'), bb = await svg.boundingBox();
      await page.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.5); await page.mouse.down();
      await page.mouse.move(bb.x + bb.width * 0.52, bb.y + bb.height * 0.5, {steps: 3}); await page.waitForTimeout(700);
      const ro = await page.evaluate(() => { const r = document.querySelector('#ndBody .ch-readout .ch-tip') || document.querySelector('#ndBody .ch-readout'), s = $('ndSum').getBoundingClientRect(), bg = document.querySelector('#ndBody .ch-bg').getBoundingClientRect();
        const rr = r && r.getBoundingClientRect(); return rr && rr.height ? {h: rr.height, gapTop: rr.top - s.bottom, space: bg.top - s.bottom} : null; });
      console.log('arvoikkuna', JSON.stringify(ro));
      await page.screenshot({path: page.__shot('yo-lukitus-' + clock + '-arvoikkuna')});
      await page.mouse.up();
      if(!ro) fail('arvoikkuna ei avautunut');
      if(ro.gapTop < 0) fail('arvoikkuna leikkaa otsikkoalueen: ' + JSON.stringify(ro));
      if(Math.abs(ro.space - (ro.h + 12)) > 1) fail('otsikkoalueen ja kaavion väli ei ole arvoikkuna + 12 px: ' + JSON.stringify(ro));
      // Tänä yönä -välilehti: sama lukitus.
      await page.evaluate(() => { closeNightDetail(); }); await page.waitForTimeout(400);
      await page.click('#tabBtnNight'); await page.waitForTimeout(600);
      const tg = await page.evaluate(() => { const n = computeNight(infoSubject().lat, infoSubject().lon, new Date()); return n.best ? 1 : 0; });
      if(tg){
        await page.evaluate(() => { renderNight(); });
        const a = await meas('night');
        await page.evaluate(() => { window._cn = window._cn || computeNight; computeNight = (...x) => { const n = window._cn(...x); if(n.best) n.best = {...n.best, max: 3, good: false}; return n; }; renderNight(); });
        const b = await meas('night');
        await page.evaluate(() => { computeNight = window._cn; renderNight(); });
        console.log('Tänä yönä', clock, JSON.stringify(a), JSON.stringify(b));
        same(a, b, clock + ' Tänä yönä');
      } else console.log('Tänä yönä: ei parasta aikaa synteettisellä datalla, ohitettu');
      await page.click('#tabBtn7d'); await page.waitForTimeout(500);
      await page.evaluate(k => openNightDetail(k), k0); await page.waitForTimeout(500);
    }
    await page.evaluate(() => { UNITS.clock = '24'; });
    const gl = await page.evaluate(() => GLOSSARY.some(g => g.id === 'moonEv') && t('gl.moonEv').includes('↑') && t('gl.moonEv').includes('↓'));
    if(!gl) fail('Selityksistä puuttuu ↑/↓-kohta');
    console.log('yo-lukitus ' + LANG + ': OK');
  },
  'paivanakyma-102': async page => {
    const fail = m => { throw new Error('paivanakyma-102: ' + m); };
    await openWeek(page);
    const icons = await page.evaluate(() => document.querySelectorAll('#weekList .wk-moon svg.moon-ico').length);
    if(icons < 5) fail('7 vrk:n kuukuvakkeita ' + icons);
    await page.click('#weekList .wk-row[data-k="0"]'); await page.waitForTimeout(600);
    const st = () => page.evaluate(() => {
      const nav = [...document.querySelectorAll('#ndNav .nd-nav-btn')].map(b => ({dis: b.disabled, txt: b.textContent.trim()}));
      return {k: week.detail, nav, moonLab: [...document.querySelectorAll('#ndBody text')].some(t => t.textContent === window.t('night.chart.moon')),
        moonLine: !!document.querySelector('#ndBody .nt-moon'), card: !!document.querySelector('#ndFacts .nt-moon-card svg.moon-ico'),
        cardTxt: (document.querySelector('#ndFacts .nt-moon-card') || {}).textContent || '', title: $('ndTitle').textContent};
    });
    let s = await st();
    console.log('paivanakyma-102 yö 1', JSON.stringify(s));
    if(s.moonLab || s.moonLine) fail('päivänäkymän kaaviossa on yhä KUU-rivi');
    if(!s.card) fail('KUU-kortista puuttuu kuvake');
    if(!/↑|svg/.test(s.cardTxt) && !await page.evaluate(() => $('ndFacts').querySelectorAll('.nt-moon-ev svg[role=img]').length === 2)) fail('KUU-kortista puuttuu nousu/lasku: ' + s.cardTxt);   // päätös 103: nuolikuvakkeet
    if(!s.nav[0].dis || s.nav[0].txt !== '') fail('ensimmäisellä päivällä ‹ ei himmeä tai päiväys näkyy: ' + JSON.stringify(s.nav[0]));
    if(s.nav[1].dis) fail('› himmeä ensimmäisellä päivällä');
    await page.screenshot({path: page.__shot('paivanakyma-102-eka')});
    const t0 = s.title;
    await page.click('#ndNav .nd-nav-btn.next'); await page.waitForTimeout(500);
    s = await st();
    if(s.k !== 1 || s.title === t0 || s.nav[0].dis) fail('› ei siirtänyt seuraavaan yöhön ' + JSON.stringify(s));
    for(let i = 0; i < 10; i++){ const dis = await page.evaluate(() => $('ndNav').querySelector('.next').disabled); if(dis) break;
      await page.click('#ndNav .nd-nav-btn.next'); await page.waitForTimeout(300); }
    s = await st();
    if(!s.nav[1].dis || s.nav[1].txt !== '') fail('viimeisellä päivällä › ei himmeä tai päiväys näkyy: ' + JSON.stringify(s.nav[1]));
    console.log('paivanakyma-102 viimeinen', s.k, s.title);
    await page.screenshot({path: page.__shot('paivanakyma-102-viimeinen')});
    // Täydennys 29.11.: KUU-rivi pois myös Tänä yönä -kaaviosta.
    if(await page.evaluate(() => { const h = nightChartHTML(week.nights[0], NIGHT_IDS); return h.includes('nt-moon') || h.includes('>' + t('night.chart.moon') + '<'); }))
      fail('Tänä yönä -kaaviossa on yhä KUU-rivi');
    // Heikko yö (< 5 %): "Ei hyviä hetkiä" (päätös 103) ajan sijaan.
    const weak = await page.evaluate(() => { const n = week.nights[week.detail]; return nightBestHeadHTML({...n, best: {...(n.best || {runs: [], good: false}), max: 3}}); });
    if(!weak.includes(await page.evaluate(() => t('night.noGood')))) fail('heikon yön teksti: ' + weak);
    if(/nt-best-time/.test(weak)) fail('heikolla yöllä näkyy yhä aika');
    // Kuvake: valaistu osa oikealla kasvavassa, vasemmalla vähenevässä (rasteroitu).
    const side = await page.evaluate(async () => {
      const draw = (illum, waxing) => new Promise(res => {
        const svg = moonIconSVG({illum, waxing}, 64).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
          .replace('class="m-dark"', 'fill="#000"').replace('class="m-lit"', 'fill="#fff"');
        const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 64;
          const x = c.getContext('2d'); x.drawImage(img, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data;
          let lit = 0, all = 0, sx = 0; for(let i = 0; i < 64*64; i++){ const px = i % 64; if(d[i*4+3] < 128) continue; all++; if(d[i*4] > 128){ lit++; sx += px - 31.5; } }
          res({f: +(lit / all).toFixed(2), side: Math.sign(sx)}); };
        img.src = 'data:image/svg+xml,' + encodeURIComponent(svg); });
      return {w20: await draw(.2, true), w50: await draw(.5, true), w80: await draw(.8, true), n20: await draw(.2, false), n80: await draw(.8, false)};
    });
    console.log('kuukuvake', JSON.stringify(side));
    for(const [k, v] of Object.entries(side)){
      const want = +k.slice(1) / 100;
      if(Math.abs(v.f - want) > 0.06) fail('kuvakkeen valaistu osuus ' + k + ' = ' + v.f);
      if(v.side !== (k[0] === 'w' ? 1 : -1)) fail('kuvakkeen valaistu puoli väärin ' + k);
    }
  },
  // Ostonäkymä (päätös 46): Pro-ikkunan pääpainikkeesta; 3 tuotetta, laskutettava hinta näkyvimpänä.
  'pro-osto': async page => {
    await page.evaluate(() => { setProTestMode('free'); openProSheet('satelliteClouds'); }); await page.waitForTimeout(400);
    await page.click('#proSheetTry'); await page.waitForTimeout(500);
  },
  // Testiosto (Dev): tuotteen napautus -> Pro-tila Pro + "Testiosto, ei veloitusta"; etuluettelo vain live-ominaisuuksista.
  'pro-testiosto': async page => {
    const fail = m => { throw new Error('pro-testiosto: ' + m); };
    const ev = f => page.evaluate(f);
    await ev(() => { setProTestMode('free'); openProSheet('cloudLayers'); }); await page.waitForTimeout(300);
    await page.click('#proSheetTry'); await page.waitForTimeout(400);
    const ben = await ev(() => [...document.querySelectorAll('#psBuyBenefits li')].length);
    const want = await ev(() => Features.proBenefits().length);   // + paikat, - sumu (samalla rivillä pilvien kanssa)
    if(ben !== want) fail('etuja ' + ben + ' / ' + want);
    if(await ev(() => document.querySelector('#psBuyBenefits li').textContent) !== 'Revontulihälytykset') fail('hälytykset eivät ensimmäisenä');
    if(!await ev(() => [...document.querySelectorAll('#psBuyBenefits li')].some(l => l.textContent === 'Ala-, keski- ja yläpilvet sekä sumu'))) fail('pilvet + sumu ei samalla rivillä');
    const pass = await ev(() => document.querySelector('.ps-prod[data-prod="pro_pass_7d"]').textContent);
    if(!/ei jatku itsestään/.test(pass) || !/3,99/.test(pass)) fail('passin teksti: ' + pass);
    await page.click('.ps-prod[data-prod="pro_1y"]'); await page.waitForTimeout(400);
    if(await ev(() => Features.getTestMode()) !== 'pro') fail('Pro-tila ei Pro');
    if(await page.textContent('#psBuyMsg') !== 'Testiosto, ei veloitusta') fail('ilmoitus: ' + await page.textContent('#psBuyMsg'));
    if(await ev(() => document.getElementById('proChip').hidden)) fail('Pro-kyltti ei näy');
    await page.waitForTimeout(300);
    await page.screenshot({path: page.__shot('pro-testiosto-tulos')});
    await ev(() => { closeProSheet(); setProTestMode('free'); });
    if(await ev(() => Features.isPro())) fail('palautus Ilmaiseen ei toiminut');
    console.log('pro-testiosto: OK');
    await ev(() => setProTestMode('open'));
  },
  // Maksut RevenueCatilla (päätös 68, 2026-11-23): simuloitu kauppaversio (data-native, vale-Purchases-lisäosa).
  // Hinnat kaupasta, peruttu osto, iOS-passi (7 vrk ostoajasta, päättyy), palautus, hintojen virhe, hälytysten odotus.
  'maksut-kauppa': async page => {
    const fail = m => { throw new Error('maksut-kauppa: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(500);
    const st = await ev(() => ({on: Features.paywallOn(), pro: Features.isPro(), known: RC.known, cl: Features.canUse('cloudLayers'),
      cfg: window.__rc.calls.filter(c => c.fn === 'configure').length, dev: !$('proTestRow').hidden}));
    if(!st.on || st.pro || !st.known || st.cl || st.cfg !== 1 || st.dev) fail('käynnistys ' + JSON.stringify(st));
    await ev(() => openProSheet('cloudLayers')); await page.waitForTimeout(300);
    await page.click('#proSheetTry'); await page.waitForTimeout(400);
    const prices = await ev(() => [...document.querySelectorAll('.ps-prod .pp-price')].map(e => e.firstChild.textContent));
    if(JSON.stringify(prices) !== JSON.stringify(['4,49 €', '10,99 €', '19,99 €'])) fail('hinnat ' + JSON.stringify(prices));
    if(!/24 tuntia/.test(await page.textContent('#psRenew'))) fail('uusintaehdot puuttuvat');
    await page.screenshot({path: page.__shot('ostonakyma')});
    // peruttu osto: ei virhettä, ei Prota
    await ev(() => { window.__rc.mode = 'cancel'; }); await page.click('.ps-prod[data-prod="pro_pass_7d"]'); await page.waitForTimeout(300);
    if(await ev(() => Features.isPro()) || await page.textContent('#psBuyMsg') !== '') fail('peruttu osto');
    // passi ostetaan
    await ev(() => { window.__rc.mode = 'ok'; }); await page.click('.ps-prod[data-prod="pro_pass_7d"]'); await page.waitForTimeout(400);
    const e1 = await ev(() => ({pro: Features.isPro(), e: Features.getEntitlement(), msg: $('psBuyMsg').textContent, chip: !$('proChip').hidden,
      cache: JSON.parse(localStorage.getItem('rv-pro-ent'))}));
    if(!e1.pro || e1.e.source !== 'pass' || Math.abs(e1.e.expires - Date.now() - 7 * 864e5) > 60e3 || !e1.chip || !e1.cache.pro) fail('passi ' + JSON.stringify(e1));
    if(e1.msg !== 'Kiitos! Pro on nyt käytössä.') fail('viesti ' + e1.msg);
    // virhe 4 (26.11.) + tarkennus 27.11.: kiitosviesti näkyy ikkunassa ~1,5 s, sitten ikkuna sulkeutuu
    if(!await ev(() => document.body.classList.contains('pro-sheet'))) fail('ikkuna sulkeutui ennen kiitosviestiä');
    await page.screenshot({path: page.__shot('ostettu')});
    await page.waitForTimeout(1400);
    if(await ev(() => document.body.classList.contains('pro-sheet'))) fail('ikkuna jäi auki oston jälkeen');
    // passi päättyy (ostoaika 8 vrk sitten, kuuntelija) -> lukitus palaa
    await ev(() => { window.__rc.ci.nonSubscriptionTransactions[0].purchaseDateMillis = Date.now() - 8 * 864e5; window.__rc.emit(); });
    await page.waitForTimeout(200);
    if(await ev(() => Features.isPro() || Features.canUse('cloudLayers'))) fail('passi ei päättynyt');
    // palautus: vuositilaus toiselta laitteelta
    await ev(() => openProBuy()); await page.waitForTimeout(300);
    await page.click('#psRestore'); await page.waitForTimeout(400);
    if(!await ev(() => document.body.classList.contains('pro-sheet'))) fail('palautus: ikkuna sulkeutui ennen viestiä');
    await page.waitForTimeout(1400);
    const e2 = await ev(() => ({pro: Features.isPro(), e: Features.getEntitlement(), msg: $('psBuyMsg').textContent, open: document.body.classList.contains('pro-sheet')}));
    if(!e2.pro || e2.e.product !== 'fi.suni.auroraweather.pro.1y' || e2.msg !== 'Ostot palautettu. Pro on käytössä.' || e2.open) fail('palautus ' + JSON.stringify(e2));
    // hintoja ei saada -> virhe + uusi yritys
    await ev(() => { window.__rc.offFail = true; RC.pkgs = {}; openProSheet('generic'); }); await page.click('#proSheetTry'); await page.waitForTimeout(400);
    if(!/Hintoja ei saatu/.test(await page.textContent('#psProducts')) || !await page.$('#psRetry')) fail('hintavirhe');
    await page.screenshot({path: page.__shot('hintavirhe')});
    await ev(() => { window.__rc.offFail = false; }); await page.click('#psRetry'); await page.waitForTimeout(400);
    if((await page.$$('.ps-prod')).length !== 3) fail('uusi yritys ei tuonut hintoja');
    // hälytysten odotus: ennen RevenueCatin vastausta alertsSync palaa heti
    const g = await ev(async () => { RC.known = false; let ran = false; const orig = AuroraCore.alertTopicDiff;
      AuroraCore.alertTopicDiff = (...a) => { ran = true; return orig(...a); };
      try{ await alertsSync(); }finally{ AuroraCore.alertTopicDiff = orig; RC.known = true; } return ran; });
    if(g) fail('hälytykset eivät odottaneet');
    console.log('maksut-kauppa: OK');
  },
  // V5 (Julkaisutarkastus 3, 3.12.2026): uusiutuva tilaus jakson vaihteessa, palautus ja oikea päättyminen.
  // Simuloitu iOS-kauppaversio: CustomerInfo vaihdetaan kesken (vanha tieto, ei verkkoa, tuore tieto, peruttu tilaus).
  'kauppa-uusiutuminen': async page => {
    const fail = m => { throw new Error('kauppa-uusiutuminen: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(500);
    // sub(jakson loppu suhteessa nyt, haun hetki suhteessa nyt, lisäkentät)
    await ev(() => { window.__sub = (exp, req, o = {}) => ({requestDateMillis: Date.now() + req, nonSubscriptionTransactions: [],
      entitlements: {active: exp > 0 ? {pro: {identifier: 'pro', isActive: true, store: 'APP_STORE', productIdentifier: 'fi.suni.auroraweather.pro.6m',
        willRenew: true, expirationDateMillis: Date.now() + exp, latestPurchaseDateMillis: Date.now() - 30 * 864e5, ...o}} : {},
        all: {pro: {identifier: 'pro', isActive: exp > 0, store: 'APP_STORE', productIdentifier: 'fi.suni.auroraweather.pro.6m',
        willRenew: true, expirationDateMillis: Date.now() + exp, latestPurchaseDateMillis: Date.now() - 30 * 864e5, ...o}}}}); });
    const snap = () => ev(() => ({pro: Features.isPro(), chip: !$('proChip').hidden, model: state.cloudModel, wind: state.windLevel,
      savedModel: localStorage.getItem('rv-cloud-model'), savedWind: localStorage.getItem('rv-wind-level'), cache: JSON.parse(localStorage.getItem('rv-pro-ent') || 'null')}));
    // 1) tilaus voimassa -> Pro-valinnat
    await ev(() => { window.__rc.ci = window.__sub(30 * 864e5, 0); window.__rc.emit(); });
    await ev(() => { switchCloudModel('harmonie'); setWindLevel('500'); });
    await page.waitForTimeout(300);
    let s = await snap();
    if(!s.pro || s.model !== 'harmonie' || s.wind !== '500' || !(s.cache && s.cache.renews)) fail('lähtötila ' + JSON.stringify(s));
    // 2) jakson vaihde, sovellus palaa etualalle ilman verkkoa: tallennettu jakso päättyi minuutti sitten, haku epäonnistuu
    await ev(() => { window.__rc.ciFail = true; const c = JSON.parse(localStorage.getItem('rv-pro-ent'));
      Features.setEntitlement({...c, expires: Date.now() - 60e3, checked: Date.now() - 3600e3});
      document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    s = await snap();
    if(!s.pro || !s.chip || s.model !== 'harmonie' || s.wind !== '500') fail('jakson vaihde ilman verkkoa ' + JSON.stringify(s));
    // 3) SDK:n vanha välimuisti (haettu ennen jakson loppua, oikeus jo "ei aktiivinen") -> yhä Pro
    await ev(() => { window.__rc.ci = window.__sub(-60e3, -3600e3); window.__rc.emit(); });
    s = await snap();
    if(!s.pro || s.model !== 'harmonie') fail('vanha välimuisti ' + JSON.stringify(s));
    // 4) yhteys palaa, kauppa on uusinut tilauksen -> uusi jakso, valinnat ennallaan
    await ev(() => { window.__rc.ciFail = false; window.__rc.ci = window.__sub(182 * 864e5, 0); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    s = await snap();
    if(!s.pro || s.model !== 'harmonie' || s.wind !== '500' || !(s.cache.expires > Date.now() + 100 * 864e5)) fail('uusiutui ' + JSON.stringify(s));
    // 5) tuore tieto jakson lopun jälkeen, uusiutuu yhä (Play uusii päättymishetkellä): 1 h odotus
    await ev(() => { window.__rc.ci = window.__sub(-10 * 60e3, 0); window.__rc.emit(); });
    if(!(await snap()).pro) fail('tuore tieto, odotus 1 h');
    // 6) maksuongelma -> ei odotusta
    await ev(() => { window.__rc.ci = window.__sub(-60e3, 0, {billingIssueDetectedAtMillis: Date.now() - 864e5}); window.__rc.emit(); });
    s = await snap();
    if(s.pro || s.model !== 'ecmwf' || s.savedModel !== 'harmonie') fail('maksuongelma ' + JSON.stringify(s));
    // 7) palautus (Palauta ostot): vuositilaus -> Pro-valinnat palaavat
    await ev(() => openProBuy()); await page.waitForTimeout(300);
    await page.click('#psRestore'); await page.waitForTimeout(1800);
    s = await snap();
    if(!s.pro || s.model !== 'harmonie' || s.wind !== '500') fail('palautus ' + JSON.stringify(s));
    // 8) tilaus oikeasti päättyy: peruttu (willRenew false), tuore tieto jakson lopun jälkeen -> ilmainen, tallennus säilyy
    await ev(() => { window.__rc.ci = window.__sub(-60e3, 0, {willRenew: false, unsubscribeDetectedAtMillis: Date.now() - 10 * 864e5}); window.__rc.emit(); });
    s = await snap();
    if(s.pro || s.chip || s.model !== 'ecmwf' || s.wind !== 'surface' || s.savedModel !== 'harmonie' || s.savedWind !== '500') fail('päättyi ' + JSON.stringify(s));
    // 9) peruttu tilaus jakson lopussa ilman tuoretta tietoa: ei odotusta
    await ev(() => { window.__rc.ci = window.__sub(60e3, 0, {willRenew: false}); window.__rc.emit(); });
    if(!(await snap()).pro) fail('peruttu, jakso vielä voimassa');
    await ev(() => { const c = JSON.parse(localStorage.getItem('rv-pro-ent')); Features.setEntitlement({...c, expires: Date.now() - 1000}); proCheck(); });
    if((await snap()).pro) fail('peruttu tilaus jäi voimaan jakson jälkeen');
    await page.screenshot({path: page.__shot('paattyi')});
    console.log('kauppa-uusiutuminen: OK');
  },
  // Aurora Atlas Pro -näkymä (päätös 95) ja testiostojen virheet 3-5 (26.11.2026), simuloitu iOS-kauppaversio.
  'kauppa-pro-nakyma': async page => {
    const fail = m => { throw new Error('kauppa-pro-nakyma: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(500);
    // ilmainen: Asetusten ylin rivi "Ei käytössä" -> ostoikkuna
    await ev(() => { openMenu('layerMenu'); setLmView('settingsPanel'); }); await page.waitForTimeout(300);
    const r0 = await ev(() => ({first: $('settingsPanel').querySelector('.set-row, .sw-row').id, txt: $('proNavSum').textContent, hid: $('proNavRow').hidden}));
    if(r0.hid || r0.first !== 'proNavRow' || r0.txt !== 'Ei käytössä') fail('rivi ilmaisena ' + JSON.stringify(r0));
    await page.screenshot({path: page.__shot('asetukset-ilmainen')});
    await page.click('#proNavRow'); await page.waitForTimeout(400);
    if(await ev(() => !document.body.classList.contains('pro-sheet') || $('psBuy').hidden)) fail('rivi ei avannut ostoikkunaa');
    await ev(() => closeProSheet());
    // virhe 4: lukittu pilvikerros -> palautus -> ikkuna kiinni ja kerros päälle
    await ev(() => setCloudLayer('low')); await page.waitForTimeout(300);
    if(await ev(() => !document.body.classList.contains('pro-sheet'))) fail('lukittu kerros ei avannut Pro-ikkunaa');
    await page.click('#proSheetRestore'); await page.waitForTimeout(500);
    const r0b = await ev(() => ({open: document.body.classList.contains('pro-sheet'), msg: $('proSheetMsg').textContent, layer: state.cloudLayer}));
    if(!r0b.open || r0b.msg !== 'Ostot palautettu. Pro on käytössä.' || r0b.layer === 'low') fail('kiitosviesti ennen sulkua ' + JSON.stringify(r0b));
    await page.screenshot({path: page.__shot('palautettu')});
    await page.waitForTimeout(1300);
    const r1 = await ev(() => ({open: document.body.classList.contains('pro-sheet'), layer: state.cloudLayer, on: state.cloudsOn, chip: !$('proChip').hidden}));
    if(r1.open || r1.layer !== 'low' || !r1.on || !r1.chip) fail('palautuksen jälkeen ' + JSON.stringify(r1));
    // tilaus: rivi "Uusiutuu", logon napautus avaa näkymän, Hallitse tilausta = StoreKit-lisäosa
    await page.click('#logoBtn'); await page.waitForTimeout(400);
    const r2 = await ev(() => ({view: !$('proView').hidden, sum: $('proNavSum').textContent, body: $('proViewBody').textContent,
      pass: !!document.querySelector('#proViewBody .ps-prod'), manage: !!$('pvManage')}));
    if(!r2.view || !/^Uusiutuu \d/.test(r2.sum) || !r2.manage || r2.pass || !/Pro 1 vuosi/.test(r2.body) || !/Uusiutuu vuosittain, peru milloin tahansa/.test(r2.body)) fail('tilaus ' + JSON.stringify(r2));
    await page.screenshot({path: page.__shot('tilaus')});
    await page.click('#pvManage'); await page.waitForTimeout(300);
    if(!await ev(() => window.__rc.calls.some(c => c.fn === 'manage'))) fail('Hallitse tilausta ei avannut Applen ikkunaa');
    // peruttu tilaus Applen hallinnassa (ei ostotapahtumaa, ei kuuntelijaa): päätös 96 -> tila haetaan etualalle palatessa
    const inv0 = await ev(() => window.__rc.calls.filter(c => c.fn === 'invalidateCustomerInfoCache').length);
    await ev(() => { const e = window.__rc.ci.entitlements.active.pro; e.willRenew = false; e.unsubscribeDetectedAtMillis = Date.now();
      document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    if(await ev(() => window.__rc.calls.filter(c => c.fn === 'invalidateCustomerInfoCache').length) <= inv0) fail('välimuistia ei mitätöity etualalla');
    // näkymän avaus hakee myös
    const g0 = await ev(() => window.__rc.calls.filter(c => c.fn === 'getCustomerInfo').length);
    await ev(() => { setLmView('settingsPanel'); setLmView('proView'); }); await page.waitForTimeout(300);
    if(await ev(() => window.__rc.calls.filter(c => c.fn === 'getCustomerInfo').length) <= g0) fail('näkymän avaus ei hakenut tilaa');
    if(!/^Voimassa \d.* asti$/.test(await page.textContent('#proNavSum')) || !/Peruttu/.test(await page.textContent('#proViewBody'))) fail('peruttu tilaus');
    // passi: Osta lisää päiviä + tilaukset, osto jatkaa päättymistä (päätös 90)
    await ev(() => { const P = 'fi.suni.auroraweather.pro.pass7';
      window.__rc.ci = {entitlements: {active: {}, all: {}}, nonSubscriptionTransactions: [{productIdentifier: P, purchaseDateMillis: Date.now() - 864e5}]}; window.__rc.emit(); });
    await page.waitForTimeout(500);
    const r3 = await ev(() => ({prods: [...document.querySelectorAll('#proViewBody .ps-prod')].map(b => b.dataset.prod), manage: !!$('pvManage'), sum: $('proNavSum').textContent}));
    if(JSON.stringify(r3.prods) !== '["pro_pass_7d","pro_6m","pro_1y"]' || r3.manage || !/^Voimassa/.test(r3.sum)) fail('passi ' + JSON.stringify(r3));
    await page.screenshot({path: page.__shot('passi')});
    await ev(() => { const v = $('proView'); v.scrollTop = v.scrollHeight; }); await page.waitForTimeout(150);
    await page.screenshot({path: page.__shot('passi-ala')});
    await page.click('#proViewBody .ps-prod[data-prod="pro_pass_7d"]'); await page.waitForTimeout(500);
    const r4 = await ev(() => ({x: Features.getEntitlement().expires, view: !$('proView').hidden, msg: $('pvMsg').textContent}));
    if(Math.abs(r4.x - Date.now() - 13 * 864e5) > 60e3 || !r4.view || r4.msg !== 'Kiitos! Pro on nyt käytössä.') fail('lisää päiviä ' + JSON.stringify(r4));
    // 26.11.: passi ja perään 6 kk -tilaus (TestFlightissa tilaus "päättyy" passia aiemmin) -> tilaus näkyy + passin rivi
    await ev(() => { const P = 'fi.suni.auroraweather.pro.pass7';
      window.__rc.ci = {entitlements: {active: {pro: {identifier: 'pro', isActive: true, store: 'APP_STORE', productIdentifier: 'fi.suni.auroraweather.pro.6m',
        willRenew: true, latestPurchaseDateMillis: Date.now(), expirationDateMillis: Date.now() + 864e5}}, all: {}},
        nonSubscriptionTransactions: [{productIdentifier: P, purchaseDateMillis: Date.now() - 3600e3}]}; window.__rc.emit(); });
    await page.waitForTimeout(300);
    const r45 = await ev(() => ({sum: $('proNavSum').textContent, body: $('proViewBody').textContent, manage: !!$('pvManage'),
      prods: document.querySelectorAll('#proViewBody .ps-prod').length}));
    // päätös 98: ryhmät ostoittain, tilaus ensin
    const groups = await ev(() => [...document.querySelectorAll('#proViewBody .pv-item')].map(g => g.querySelector('h4').textContent + '|' + g.querySelector('.pv-renew').textContent));
    if(JSON.stringify(groups) !== JSON.stringify(['Pro 6 kuukautta|Uusiutuu 6 kk välein, peru milloin tahansa', 'Pro 7 päivää|Ei uusiudu'])) fail('ryhmät ' + JSON.stringify(groups));
    if(!/^Uusiutuu/.test(r45.sum) || !r45.manage || r45.prods)
      fail('passi + tilaus ' + JSON.stringify(r45));
    await page.screenshot({path: page.__shot('passi-tilaus')});
    // virhe 5: passi päättyy sovelluksen ollessa auki ilman uutta RevenueCat-vastausta -> kyltti pois, Pro-tasot pois
    await ev(() => { closeMenu(); switchCloudModel('harmonie'); setWindLevel('500');
      window.__rc.ci.entitlements = {active: {}, all: {}};
      window.__rc.ci.nonSubscriptionTransactions = [{productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: Date.now() - 7 * 864e5 + 1500}];
      rcApply(window.__rc.ci); });
    await page.waitForTimeout(300);
    if(await ev(() => !Features.isPro() || state.cloudModel !== 'harmonie' || state.windLevel !== '500')) fail('valmistelu');
    // 27.11.: päättyy tänään -> kellonaika mukaan ("Voimassa tänään klo 15.40 asti")
    const today = await ev(() => $('proNavSum').textContent);
    if(!/^Voimassa tänään klo \d{1,2}[.:]\d{2} asti$/.test(today)) fail('tänään-teksti ' + today);
    await page.waitForTimeout(3000);
    const r5 = await ev(() => ({pro: Features.isPro(), chip: !$('proChip').hidden, model: state.cloudModel, layer: state.cloudLayer, wind: state.windLevel}));
    if(r5.pro || r5.chip || r5.model !== 'ecmwf' || r5.layer !== 'total' || r5.wind !== 'surface') fail('päättyminen ajastimella ' + JSON.stringify(r5));
    // sama etualalle palatessa (ajastin ei lauennut taustalla)
    await ev(() => { window.__rc.ci.nonSubscriptionTransactions[0].purchaseDateMillis = Date.now(); rcApply(window.__rc.ci); setCloudLayer('fog'); });
    await page.waitForTimeout(200);
    await ev(() => { clearTimeout(RC.timer); window.__rc.ci.nonSubscriptionTransactions[0].purchaseDateMillis = Date.now() - 8 * 864e5;
      Features.setEntitlement(Features.entitlementFromCustomerInfo(window.__rc.ci));   // kello kulki, ei uutta vastausta
      document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(200);
    const r6 = await ev(() => ({chip: !$('proChip').hidden, layer: state.cloudLayer, sum: $('proNavSum').textContent}));
    if(r6.chip || r6.layer !== 'total' || r6.sum !== 'Ei käytössä') fail('päättyminen etualalla ' + JSON.stringify(r6));
    // virhe 3: kiinaksi ostoikkunan tekstit kiinaksi
    await ev(() => setLanguage('zh-Hans')); await ev(() => openProSheet('cloudLayers')); await page.waitForTimeout(300);
    const r7 = await ev(() => ({t: $('proSheetTitle').textContent, d: $('proSheetDesc').textContent, r: $('proSheetRestore').textContent}));
    if(r7.t !== '云层' || /[A-Za-z]{4}/.test(r7.d) || r7.r !== '恢复购买') fail('kiina ' + JSON.stringify(r7));
    await page.screenshot({path: page.__shot('kiina')});
    await ev(() => setLanguage('fi'));
    console.log('kauppa-pro-nakyma: OK');
  },
  // Kauppaversio ilman RevenueCatin avainta: maksumuuri pois, kaikki auki (ei lukita ilman ostomahdollisuutta).
  'maksut-ilman-avainta': async page => {
    const st = await page.evaluate(() => ({on: Features.paywallOn(), pro: Features.isPro(), cl: Features.canUse('cloudLayers')}));
    if(st.on || !st.pro || !st.cl) throw new Error('maksut-ilman-avainta: ' + JSON.stringify(st));
    console.log('maksut-ilman-avainta: OK');
  },
  // Omat paikat rajalla 2/2 (Ilmainen, päätös 45): 3. tallennus avaa Pro-ikkunan; yli rajan säilyvät.
  'paikat-raja': async page => {
    const fail = m => { throw new Error('paikat-raja: ' + m); };
    await page.evaluate(() => { setProTestMode('free'); let l = [];
      for(const [name, lat, lon] of [['Kilpisjärvi', 69.05, 20.79], ['Levi', 67.8, 24.8]]) l = AuroraCore.placesAdd(l, {name, lat, lon}).places;
      savePlaces(l); openPlacesView(); });
    await page.waitForTimeout(600);
    if(await page.textContent('#placesCount') !== '2/2') fail('laskuri ' + await page.textContent('#placesCount'));
    const r = await page.evaluate(() => { openPlaceSave(64, 27); const pro = document.body.classList.contains('pro-sheet'); closeProSheet();
      // Pron jälkeen 4 paikkaa: kaikki näkyvät, uutta ei voi lisätä
      let l = places.list; for(const [n, a, o] of [['A', 61, 25], ['B', 62, 25]]) l = AuroraCore.placesAdd(l, {name: n, lat: a, lon: o}).places;
      savePlaces(l); renderPlacesList(); return {pro, rows: document.querySelectorAll('#placesBody .pl-row').length, can: Features.canAddPlace(places.list)}; });
    if(!r.pro || r.rows !== 4 || r.can) fail(JSON.stringify(r));
    await page.evaluate(() => { savePlaces(places.list.slice(0, 2)); openPlacesView(); }); await page.waitForTimeout(400);
    console.log('paikat-raja: OK');
  },
  // Tänä yönä ilmaisversiossa: meteorologien ennuste (M) Tänä yönä -luvuissa, kartan malli ECMWF (päätös 45).
  'pro-yo-ilmainen': async page => {
    await page.evaluate(() => setProTestMode('free')); await page.click('#infoBar'); await page.waitForTimeout(700);
    await page.click('#tabBtnNight'); await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({map: state.cloudModel, night: nightModelId(), grid: state.nightGrid && state.nightGrid.model,
      pill: (document.querySelector('#tabNight .nt-pill') || {}).textContent}));
    console.log('pro-yo-ilmainen: ' + JSON.stringify(r));
    if(r.map !== 'ecmwf' || r.night !== 'edited') throw new Error('pro-yo-ilmainen: ' + JSON.stringify(r));
    // Pilleri ei avaa mallivalikkoa ilmaisversiossa, vaan Pro-ikkunan (muut mallit); Pro: mallivalikko.
    const tap = () => page.evaluate(() => { document.querySelector('#tabNight .nt-pill').click();
      const o = {quick: !!modelQuickOpen, pro: document.body.classList.contains('pro-sheet'), title: $('proSheetTitle').textContent};
      closeProSheet(); if(modelQuickOpen) setModelQuickOpen(false); return o; });
    let t = await tap();
    if(t.quick || !t.pro || t.title !== 'Kaikki säämallit') throw new Error('pro-yo-ilmainen pilleri: ' + JSON.stringify(t));
    await page.click('#tabBtn7d'); await page.waitForTimeout(1500);
    const wk = await page.evaluate(() => (document.querySelector('#tab7d .nt-pill') || {}).textContent);
    await page.evaluate(() => setProTestMode('pro')); await page.click('#tabBtnNight'); await page.waitForTimeout(1200);
    t = await tap();
    if(!t.quick || t.pro) throw new Error('pro-yo-ilmainen Pro-pilleri: ' + JSON.stringify(t));
    await page.evaluate(() => setProTestMode('free')); await page.waitForTimeout(800);
    console.log('pro-yo-ilmainen: OK, 7 vrk pilleri ' + wk);
  },
  // Dev-version testaustila (2026-11-15, päätös 53). Ensikäynnistys: kauppaversion näkymä (Ilmainen, ei kehittäjätyökaluja,
  // latain lisäämä ?debug poistettu), näkyvä Pro-tila (testi) -kytkin; versionumeron 5 napautusta -> Kehittäjätyökalut-kytkin,
  // päälle -> uudelleenlataus, Kehittäjä-näkymä näkyy; tilat säilyvät uudelleenkäynnistyksessä.
  'dev-testaustila': async page => {
    const fail = m => { throw new Error('dev-testaustila: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    const vis = id => ev(i => { const e = document.getElementById(i); return !!e && !e.hidden && e.offsetHeight > 0; }, id);
    if(await ev(() => Features.getTestMode()) !== 'free') fail('Pro-tilan oletus ei ole Ilmainen');
    if(await ev(() => /debug/.test(location.search))) fail('?debug jäi osoitteeseen');
    // Päätös 156 (13.12.2026): kehittäjätyökalut oletuksena päällä, Debug-tila pois (?debug poistettu yllä).
    if(!await ev(() => DEV_TOOLS)) fail('kehittäjätyökalut eivät ole päällä oletuksena');
    if(await ev(() => DEV_DEBUG)) fail('Debug-tila päällä oletuksena');
    if(await ev(() => !!document.getElementById('dbgMap') && document.getElementById('dbgMap').offsetHeight > 0)) fail('kartan testitiedot näkyvät');
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    if(!await vis('devNavRow')) fail('devNavRow ei näy oletuksena');
    // Päätös 156 täydennys: Kehittäjätyökalut-, Pro-tila (testi)- ja Guide-tila (testi) -kytkimet poistettu Asetuksista.
    for(const id of ['devToolsSwitch', 'proTestSwitch', 'guideTestSwitch'])
      if(await ev(i => !!document.getElementById(i), id)) fail(id + ' on yhä olemassa');
    await page.screenshot({path: page.__shot('oletus')});
    await page.click('#devNavRow'); await page.waitForTimeout(400);
    if(!await vis('proTestRow')) fail('Pro-tila-valinta ei näy Kehittäjä-näkymässä');
    if(await ev(() => $('devDebugSwitch').getAttribute('aria-checked')) !== 'false') fail('Debug-kytkin päällä oletuksena');
    if(await ev(() => [...$('proTestSeg').querySelectorAll('button')].map(b => b.getAttribute('aria-checked')).join()) !== await ev(() => Features.TEST_MODES.map(m => String(m === 'free')).join())) fail('valinta ei ole Ilmainen');
    await page.click('#proTestSeg button:nth-of-type(' + (await ev(() => Features.TEST_MODES.indexOf('pro')) + 1) + ')'); await page.waitForTimeout(400);
    if(await ev(() => Features.getTestMode()) !== 'pro') fail('valinta ei asettanut Pro-tilaa');
    if(await ev(() => $('proChip').hidden)) fail('PRO-kyltti ei näy');
    // Vanha tallennettu rv-dev-tools '0' (poistetusta kytkimestä) ei saa enää piilottaa työkaluja.
    await Promise.all([page.waitForEvent('load'), ev(() => { localStorage.setItem('rv-dev-tools', '0'); localStorage.setItem('rv-dev-unlock', '0'); location.reload(); })]);
    await page.waitForFunction(() => typeof DEV_TOOLS !== 'undefined' && window.map && map.loaded && map.loaded(), null, {timeout: 20000});
    if(!await ev(() => DEV_TOOLS)) fail('vanha rv-dev-tools 0 piilotti työkalut');
    if(await ev(() => DEV_DEBUG)) fail('Debug-tila päällä uudelleenlatauksen jälkeen');
    if(await ev(() => Features.getTestMode()) !== 'pro') fail('Pro-tila ei säilynyt');
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    if(!await vis('devNavRow')) fail('Kehittäjä-rivi ei näy uudelleenlatauksen jälkeen');
    // Korjaus 2 (13.12.): Android-puhelimella vanhan lataimen ?debug jäi osoitteeseen (poisto ei tehonnut) -> kartan
    // testityökalut näkyivät, vaikka kytkin oli pois. Simuloidaan: replaceState ei toimi -> työkalut eivät silti saa näkyä.
    await Promise.all([page.waitForEvent('load'), ev(() => { sessionStorage.setItem('rv-test-noreplace', '1'); location.reload(); })]);
    await page.waitForFunction(() => typeof DEV_TOOLS !== 'undefined' && window.map && map.loaded && map.loaded(), null, {timeout: 20000});
    await page.waitForTimeout(800);
    if(!await ev(() => /[?&]debug\b/.test(location.search))) fail('simulaatio: ?debug ei jäänyt osoitteeseen');
    if(await ev(() => DEV_DEBUG || window.RV_DEBUG_UI)) fail('?debug osoitteessa avasi Debug-tilan');
    for(const id of ['dbgMap', 'dbgPanel'])
      if(await ev(i => !!document.getElementById(i), id)) fail(id + ' näkyy, vaikka Debug-tila on pois');
    if(await ev(() => document.body.classList.contains('edge-guard-show'))) fail('suojakaista näkyy, vaikka Debug-tila on pois');
    if(await ev(() => localStorage.getItem('rv-dev-debug')) !== '0') fail('vanhan lataimen avain rv-dev-debug ei ole 0');
    await page.screenshot({path: page.__shot('ei-debugia')});
    console.log('dev-testaustila: OK');
  },
  // Näkyvyystyökalu ja ilmakuva (päätös 149, Guide): paneeli yhdellä rivillä, säätimet, huomautus, siirtoehdotus, ilmakuva,
  // Suomen ulkopuoli, hakuvirhe ja tasovalikon Pohjakartta. Synteettinen maasto (offline-fixtures viewWcsFixture).
  'nakyvyys': async page => {
    const fail = m => { throw new Error('nakyvyys: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    const P = {lat: 66.52, lon: 25.80};
    VIEW_FX.origin = await ev(p => { const f = AuroraCore.viewFrame(p.lat, p.lon); return {e: f.e, n: f.n}; }, P);
    await ev(() => { if(UNITS.dist !== 'km') setUnit('dist', 'km'); });   // metrit (en-US-oletus = mailit); jalat testataan erikseen alempana
    if(await ev(() => Features.canUse('visibilityTool') || Features.canUse('basemapAerial'))) fail('Guide-ominaisuus auki ilman Guide-tasoa');
    await ev(() => setProTestMode('pro'));
    if(await ev(() => Features.canUse('visibilityTool'))) fail('näkyvyystyökalu auki Pro-tasolla');
    // Guide Kehittäjä-näkymän Pro-tila-valinnasta (päätös 156 täydennys: Asetusten Guide-tila (testi) poistettu)
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    await page.click('#devNavRow'); await page.waitForTimeout(400);
    await page.click('#proTestSeg button:nth-of-type(' + (await ev(() => Features.TEST_MODES.indexOf('guide')) + 1) + ')'); await page.waitForTimeout(300);
    if(await ev(() => Features.getTestMode()) !== 'guide') fail('valinta ei asettanut Guide-tilaa');
    await page.screenshot({path: page.__shot('kytkin')});
    await ev(() => closeMenu()); await page.waitForTimeout(300);
    await openLayers(page); await page.waitForTimeout(300);
    if(!await ev(() => !!document.querySelector('#lmBody [data-act="basemap"]'))) fail('Pohjakartta puuttuu tasovalikosta');
    await ev(() => { const e = document.querySelector('#lmBody [data-act="basemap"]'); e.scrollIntoView({block: 'center'}); });
    await page.waitForTimeout(200);
    await page.screenshot({path: page.__shot('tasot')});
    await ev(() => closeMenu());
    // Lippu: avausnappi
    await ev(p => { map.jumpTo({center: [p.lon, p.lat], zoom: 11}); setPoint(p.lat, p.lon); }, P);
    await page.waitForTimeout(600);
    if(!await ev(() => !!document.querySelector('.rv-cloudflag .cf-view'))) fail('lipussa ei avausnappia');
    await page.screenshot({path: page.__shot('lippu')});
    const open = async scene => { VIEW_FX.scene = scene; await ev(p => { closeViewTool(); openViewTool(p.lat, p.lon); }, P);
      await page.waitForFunction(() => view.res || $('viewPanel').classList.contains('msg'), null, {timeout: 15000}); await page.waitForTimeout(1700); };
    VIEW_FX.scene = 'avoin';
    await page.click('.rv-cloudflag .cf-view');
    await page.waitForFunction(() => view.res, null, {timeout: 15000}); await page.waitForTimeout(1300);
    // Paneeli (päätös 152): säätimet rinnakkain, nimi + arvo yhdellä rivillä, korkeus <= 100 px + turva-alue, kosketusalue >= 48 px, i + X
    const g = await ev(() => { const r = id => { const b = $(id).getBoundingClientRect(); return {x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom}; };
      const sab = parseFloat(getComputedStyle($('viewPanel')).paddingBottom) || 0;   // --sab on lauseke, luetaan laskettu arvo
      const heads = [...document.querySelectorAll('#viewPanel .vp-head')].map(h => ({h: h.getBoundingClientRect().height, sw: h.scrollWidth, cw: h.clientWidth,
        nm: h.firstElementChild.scrollWidth <= h.firstElementChild.clientWidth + 0.5}));
      return {panel: r('viewPanel'), a: r('vpAngle'), d: r('vpDist'), x: r('vpClose'), i: r('vpInfo'), av: r('vpAngleVal'), dv: r('vpDistVal'), sab, vw: innerWidth, vh: innerHeight, heads,
        txt: [$('vpAngleVal').textContent, $('vpDistVal').textContent], aria: [$('vpAngle').getAttribute('aria-valuetext'), $('vpDist').getAttribute('aria-valuetext')],
        tip: !$('viewTip').hidden, worker: !!view.worker, perf: view.perf, layers: VIEW_LAYERS.filter(id => map.getLayer(id)).length,
        hidden: ['timeline', 'infoBar'].filter(id => getComputedStyle($(id)).display !== 'none')}; });
    if(g.panel.h - g.sab > 100.5) fail('paneeli liian korkea: ' + (g.panel.h - g.sab));
    if(g.heads.some(h => h.h > 19 || h.sw > h.cw + 0.5 || !h.nm)) fail('säätimen nimi tai arvo rivittyy / ei mahdu: ' + JSON.stringify(g.heads));
    if(g.i.w < 48 || g.i.h < 48 || g.x.w < 48 || g.x.h < 48 || g.i.r > g.vw) fail('i tai X alle 48 px');
    if(Math.abs(g.a.y - g.d.y) > 0.5) fail('säätimet eri riveillä');
    if(g.a.h < 48 || g.d.h < 48) fail('säätimen kosketusalue alle 48 px');
    if(g.a.r > g.d.x || g.d.r > g.x.x + 0.5) fail('säätimet tai X päällekkäin');
    if(g.x.r > g.vw) fail('X ei mahdu');
    if(g.av.x < g.panel.x || g.dv.r > g.x.x || g.av.r > g.d.x) fail('arvoteksti ei mahdu');
    if(Math.abs(g.panel.b - g.vh) > 0.5) fail('paneeli ei ole alareunassa');
    if(g.tip) fail('huomautus näkyy avoimessa paikassa');
    if(g.layers !== 8) fail('karttatasoja ' + g.layers);
    if(g.hidden.length) fail('näkyvissä työkalun aikana: ' + g.hidden);
    if(!/3/.test(g.aria[0]) || !/1[\s,.\u00a0\u202f]?000/.test(g.aria[1]) || g.aria[0].length < 8) fail('ruudunlukijan arvo: ' + g.aria);
    const n0 = await ev(() => AuroraCore.viewFilter(view.res, view.angle, view.dist).map(s => s.width));
    console.log('nakyvyys: sektorit ' + n0.join());
    if(!n0.length || n0.some(w => w < 10)) fail('sektorit ' + n0);
    // Päätös 151: kaikki kolme tyyppiä näkyvissä (koko etäisyys ääriviivalla, aiemmin sulkeutuva täyttönä, alle 100 m ei piirretä).
    const kinds = await ev(() => { const re = AuroraCore.viewReach(view.res, view.angle, view.dist);
      const F = map.getSource('view')._data.features, n = k => F.filter(f => f.properties.k === k).length;
      return {full: re.filter(r => r === view.dist).length, part: re.filter(r => r > 0 && r < view.dist).length, none: re.filter((r, i) => !r && !view.res.noData[i]).length,
        fills: n('fill'), seps: n('sep'), rings: n('ring'), rlab: n('rlab'), slab: n('slab'), sweep: n('sweep')}; });
    console.log('nakyvyys: suunnat ' + JSON.stringify(kinds));
    if(!kinds.full || !kinds.part || !kinds.none || !kinds.fills) fail('kaikki kolme tyyppiä eivät näy: ' + JSON.stringify(kinds));
    // Päätös 152: alue (monikulmio per yhtenäinen jakso), erotinviivat, renkaat 200 m välein (1000 m -> 5), lukemat joka toisessa, pyyhkäisy päättynyt.
    if(kinds.rlab > 3 || !kinds.seps || kinds.rings !== 5 || kinds.sweep) fail('piirto: ' + JSON.stringify(kinds));
    await page.screenshot({path: page.__shot('avoin')});
    // Säätimet: vain suodatus (ei uutta hakua), arvo ei tallennu
    const reqs = page.__requests.filter(u => /paituli/.test(u)).length;
    await ev(() => { const set = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('input', {bubbles: true})); }; set('vpAngle', 1.5); set('vpDist', 1500); });
    await page.waitForTimeout(500);
    if(page.__requests.filter(u => /paituli/.test(u)).length !== reqs) fail('säätimen veto haki aineistoa');
    if((await ev(() => $('vpDistVal').textContent)).replace(/[\s,.]/g, '') !== '1500m') fail('etäisyyden arvo ei päivittynyt');
    await page.screenshot({path: page.__shot('saadetty')});
    if(await ev(() => Object.keys(localStorage).some(k => /view|nakyv/i.test(k)))) fail('säätimen arvo tallentui');
    // Kartan napautus ei valitse uutta pistettä työkalun aikana
    await page.mouse.click(page.__size.w / 2, 200); await page.waitForTimeout(300);
    if(await ev(p => Math.abs(state.point.lat - p.lat) > 1e-9, P)) fail('kartan napautus vaihtoi pisteen');
    // Kamerat (päätös 152): kerrosten tila ennallaan avattaessa ja suljettaessa; kameran napautus avaa kortin työkalun päälle.
    {
      const lay = () => ev(() => JSON.stringify({c: !!state.camerasOn, cl: !!state.cloudsOn, w: !!state.windOn, p: !!state.placesOn, a: !!state.auroraOn}));
      await ev(() => closeViewTool()); const l0 = await lay();
      await ev(p => openViewTool(p.lat, p.lon), P); await page.waitForFunction(() => view.res, null, {timeout: 15000});
      if(await lay() !== l0) fail('kerrosten tila muuttui avattaessa ' + l0 + ' -> ' + await lay());
      await ev(() => closeViewTool()); if(await lay() !== l0) fail('kerrosten tila muuttui suljettaessa');
      await ev(async () => { if(!state.camerasOn) await toggleCameras(); });
      const cam = await ev(async () => { await ensureCamerasLoaded(); const c = state.cameras.find(c => c.lat > 59 && c.lat < 70 && c.lon > 20 && c.lon < 31) || state.cameras[0]; return {id: c.id, lat: c.lat, lon: c.lon}; });
      await ev(c => { openViewTool(c.lat + 0.004, c.lon); }, cam); await page.waitForFunction(() => view.res, null, {timeout: 15000});
      await ev(c => map.jumpTo({center: [c.lon, c.lat], zoom: 12}), cam); await page.waitForTimeout(900);
      const pt = await ev(c => { const q = map.project([c.lon, c.lat]), r = map.getCanvas().getBoundingClientRect(); return {x: r.left + q.x, y: r.top + q.y}; }, cam);
      const pt0 = await ev(() => state.point && state.point.lat);
      await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(900);
      const cc = await ev(() => ({open: !!document.querySelector('#cameraCard:not([hidden])') && getComputedStyle($('cameraCard')).visibility !== 'hidden', on: view.on}));
      if(!cc.on) fail('kameran napautus sulki työkalun');
      if(!cc.open) fail('kameran napautus ei avannut korttia työkalun aikana');
      await page.screenshot({path: page.__shot('kamera')});
      await ev(() => closeCameraCard()); await page.waitForTimeout(400);
      if(!await ev(() => view.on && !!view.res)) fail('työkalu ei jatkunut kortin sulkeuduttua');
      if(await ev(p0 => (state.point && state.point.lat) !== p0, pt0)) fail('kameran napautus vaihtoi pisteen');
      await ev(async () => { if(state.camerasOn) await toggleCameras(); });
    }
    // Jalat (päätös 152): mailiasetus kesken työkalun -> säädin 1500–5000 ft, renkaat 500 ft välein.
    await open('avoin');
    await ev(() => setUnit('dist', 'mi')); await page.waitForTimeout(400);
    { const u = await ev(() => ({min: +$('vpDist').min, max: +$('vpDist').max, st: +$('vpDist').step, v: +$('vpDist').value, txt: $('vpDistVal').textContent,
        ring: map.getSource('view')._data.features.filter(f => f.properties.k === 'ring').length, dist: view.dist, aria: $('vpDist').getAttribute('aria-valuetext')}));
      if(u.min !== 1500 || u.max !== 5000 || u.st !== 250 || !/ft/.test(u.txt) || u.v % 250) fail('jalat: ' + JSON.stringify(u));
      if(u.ring !== Math.floor(u.v / 500)) fail('renkaat jaloissa: ' + JSON.stringify(u));
      await page.screenshot({path: page.__shot('jalat')});
      await open('avoin');
      if(await ev(() => +$('vpDist').value) !== 3000) fail('jalkojen oletus ei 3000 ft');
      await ev(() => openViewHelp()); await page.waitForTimeout(700);
      if(!await ev(() => /100\s?ft/.test(document.querySelector('[data-gl="view"]').textContent) && /5[.,]6\s?ft/.test(document.querySelector('[data-gl="view"]').textContent))) fail('ohjeen jalat');
      await ev(() => closeGlossary()); await page.waitForTimeout(300);
      await ev(() => setUnit('dist', 'km')); await page.waitForTimeout(300);
      if(await ev(() => +$('vpDist').max) !== 1500) fail('takaisin metreihin ei toiminut'); }
    // Ohje (i): Selitykset, Näkyvyystyökalu-osio näkyvissä, kaaviokuva; takaisin palaa työkaluun.
    await open('avoin');
    await page.click('#vpInfo'); await page.waitForTimeout(800);
    { const h = await ev(() => { const s = document.querySelector('#glBody [data-gl="view"]'), b = $('glBody').getBoundingClientRect(), r = s && s.getBoundingClientRect();
        return {gl: gl.open, sec: !!s, svg: s ? s.querySelectorAll('svg.vh-svg').length : 0, vis: r && r.top >= b.top - 1 && r.top < b.bottom, back: $('glBackTxt').textContent}; });
      if(!h.gl || !h.sec || h.svg !== 2 || !h.vis) fail('ohje: ' + JSON.stringify(h));
      await page.screenshot({path: page.__shot('ohje')});
      await ev(() => document.querySelector('#glBody [data-gl="view"] .vh-fig').scrollIntoView({block: 'start'})); await page.waitForTimeout(200);
      await page.screenshot({path: page.__shot('ohje-kuva')});
      await page.click('#glBack'); await page.waitForTimeout(600);
      if(await ev(() => gl.open || state.infoOpen || !view.on)) fail('takaisin ei palannut työkaluun'); }
    // Loitonnus vaiheittain 500 / 1000 / 1500 m: tekstit pienenevät ja katoavat, eivät mene päällekkäin.
    for(const d of [500, 1000, 1500]){
      await ev(dd => { $('vpDist').value = dd; $('vpDist').dispatchEvent(new Event('input', {bubbles: true})); }, d);
      for(const z of [14, 13, 12, 11]){
        await ev(zz => map.jumpTo({center: [view.lon, view.lat + 0.004], zoom: zz}), z); await page.waitForTimeout(500);
        const lab = await ev(() => map.getSource('view')._data.features.filter(f => /lab/.test(f.properties.k)).length);
        console.log('nakyvyys: loitonnus ' + d + ' m z' + z + ' nimiöitä ' + lab);
        await page.screenshot({path: page.__shot('zoom-' + d + '-z' + z)});
      }
    }
    await ev(() => { $('vpDist').value = 1000; $('vpDist').dispatchEvent(new Event('input', {bubbles: true})); viewFit(); }); await page.waitForTimeout(900);
    // Animaatio: kuva kesken pyyhkäisyn; liikkeen vähennyksellä suoraan.
    await ev(() => { VIEW_ANIM.sweepMs = 60000; });
    VIEW_FX.scene = 'avoin'; await ev(p => { closeViewTool(); openViewTool(p.lat, p.lon); }, P);
    await page.waitForFunction(() => view.res, null, {timeout: 15000});
    await ev(() => new Promise(r => { const t0 = performance.now(); const f = () => (view.sweep && view.sweep.deg > -5) || performance.now() - t0 > 40000 ? r() : requestAnimationFrame(f); f(); }));
    { const sw = await ev(() => ({sweep: !!view.sweep, n: map.getSource('view')._data.features.filter(f => f.properties.k === 'sep' || /lab/.test(f.properties.k)).length}));
      if(!sw.sweep || sw.n) fail('pyyhkäisy: ' + JSON.stringify(sw)); }
    await page.screenshot({path: page.__shot('pyyhkaisy')});
    await ev(() => { VIEW_ANIM.sweepMs = 1200; viewSweepStop(); viewRender(); });
    await page.emulateMedia({reducedMotion: 'reduce'});
    await open('avoin');
    if(await ev(() => !!view.sweep || view.fade !== 1)) fail('animaatio liikkeen vähennyksellä');
    await page.emulateMedia({reducedMotion: 'no-preference'});
    // 68° N pohjoispuolella vain puolikiekko (päätös 152)
    { const N = {lat: 68.6, lon: 27.4};
      VIEW_FX.origin = await ev(p => { const f = AuroraCore.viewFrame(p.lat, p.lon); return {e: f.e, n: f.n}; }, N);
      VIEW_FX.scene = 'avoin'; await ev(p => { closeViewTool(); openViewTool(p.lat, p.lon); }, N);
      await page.waitForFunction(() => view.res, null, {timeout: 15000}); await page.waitForTimeout(1500);
      const h = await ev(() => ({full: view.res.full, n: view.res.n, south: map.getSource('view')._data.features.filter(f => f.properties.k === 'fill')
        .some(f => f.geometry.coordinates[0].some(c => c[1] < view.lat - 0.0005))}));
      if(h.full || h.n !== 181 || h.south) fail('68° N: ' + JSON.stringify(h));
      await page.screenshot({path: page.__shot('pohjoinen')});
      VIEW_FX.origin = await ev(p => { const f = AuroraCore.viewFrame(p.lat, p.lon); return {e: f.e, n: f.n}; }, P); }
    // Pekan saaritapaus (päätös 151/152): kulma 0°, 1000 m: vesi piirtyy saaren rantaan asti.
    await open('saari');
    await ev(() => { $('vpAngle').value = 0; $('vpAngle').dispatchEvent(new Event('input', {bubbles: true})); }); await page.waitForTimeout(400);
    { const s = await ev(() => { const re = AuroraCore.viewReach(view.res, 0, view.dist); return {n: re[90], w: re[20], e: re[160]}; });
      if(!(s.n > 400 && s.n < 600) || s.w !== 1000) fail('saari: ' + JSON.stringify(s)); }
    await page.screenshot({path: page.__shot('saari')});
    await open('rajallinen');
    if(await ev(() => view.angle !== 3 || view.dist !== 1000)) fail('työkalu ei auennut oletuksilla');
    // Huono paikka (päätös 152): alue piirretään huomautuksen lisäksi.
    if(!await ev(() => map.getSource('view')._data.features.some(f => f.properties.k === 'fill'))) fail('huonossa paikassa alue puuttuu');
    const tip = await ev(() => { const b = $('viewTip').getBoundingClientRect(), p = $('viewPanel').getBoundingClientRect(); return {hidden: $('viewTip').hidden, x: b.left, r: b.right, b: b.bottom, pt: p.top, btn: !!$('vtMove'), n: $('viewTip').querySelectorAll(V111.on() ? '.vt-h' : 'p').length}; });
    if(tip.hidden || tip.btn || tip.n !== 1) fail('huomautus puuttuu tai väärä ' + JSON.stringify(tip));
    if(tip.x < 0 || tip.r > page.__size.w || tip.b > tip.pt) fail('huomautus ei mahdu paneelin yläpuolelle');
    await page.screenshot({path: page.__shot('huomautus')});
    await open('siirto');
    const mv = await ev(() => { const b = $('vtMove'); if(!b) return null; const r = b.getBoundingClientRect(), t = $('viewTip').getBoundingClientRect(); return {h: r.height, x: t.left, r: t.right, lon: view.lon}; });
    if(!mv) fail('siirtoehdotus puuttuu ' + JSON.stringify(await ev(() => view.res && {w: view.res.fixed.widest, m: view.res.move, lat: view.lat, lon: view.lon})));
    if(mv.h < 44 || mv.x < 0 || mv.r > page.__size.w) fail('siirtoehdotus ei mahdu tai nappi alle 44 px');
    await page.screenshot({path: page.__shot('siirto')});
    await page.click('#vtMove'); await page.waitForFunction(() => view.res, null, {timeout: 15000}); await page.waitForTimeout(600);
    if(await ev(l => !(view.lon > l) || Math.abs(state.point.lon - view.lon) > 1e-9, mv.lon)) fail('hyväksyntä ei siirtänyt pistettä');
    // Ilmakuva
    await ev(() => setBasemap('aerial')); await open('avoin'); await page.waitForTimeout(1500);
    if(!await ev(() => !!map.getLayer('mml-orto') && document.body.classList.contains('aerial'))) fail('ilmakuvataso puuttuu');
    if(!await ev(() => { const e = document.querySelector('#mapCredit .mc-mml'); return getComputedStyle(e).display !== 'none' && getComputedStyle($('mapCredit')).display !== 'none' && e.getBoundingClientRect().bottom < $('viewPanel').getBoundingClientRect().top; })) fail('© Maanmittauslaitos ei näy kartalla');
    if(await ev(() => localStorage.getItem('rv-basemap')) !== 'aerial') fail('pohjakartan valinta ei tallentunut');
    await page.screenshot({path: page.__shot('ilmakuva')});
    await ev(() => closeViewTool()); await page.waitForTimeout(400);
    if(await ev(() => document.body.classList.contains('view-on') || !$('viewPanel').hidden)) fail('X ei sulkenut');
    // Pilvet + revontulet ilmakuvan päällä (luettavuus)
    await ev(async () => { if(!state.cloudsOn) await toggleClouds(); map.jumpTo({zoom: 7.5}); }); await page.waitForTimeout(2500);
    await page.screenshot({path: page.__shot('ilmakuva-tasot')});
    // Suomen raja (14.12.2026): MML:n valkoinen Suomen ulkopuoli läpinäkyväksi (AuroraCore.aerialNoData).
    await ev(async () => { if(state.cloudsOn) await toggleClouds(); map.jumpTo({center: [23.9, 66.3], zoom: 6.5}); }); await page.waitForTimeout(2500);
    { const st = await ev(() => ({...aerialStats})); if(!(st.masked > 0)) fail('ilmakuvan valkoista raja-aluetta ei poistettu ' + JSON.stringify(st)); }
    // Päätös 161: Esri MML:n alla, haetaan vain Suomen ulkopuolelta, maininta näkyy.
    { const es = await ev(() => { const L = map.getStyle().layers.map(l => l.id); return {esri: L.indexOf('esri-img'), mml: L.indexOf('mml-orto'), credit: getComputedStyle(document.querySelector('#mapCredit .mc-esri')).display, src: document.querySelector('#mapCredit .mc-esri-src').textContent}; });
      if(!(es.esri >= 0 && es.esri < es.mml)) fail('Esri-taso puuttuu tai ei ole MML:n alla ' + JSON.stringify(es));
      if(es.credit === 'none' || !/Esri/.test(es.src)) fail('Powered by Esri -maininta puuttuu ' + JSON.stringify(es));
      const inside = await ev(urls => urls.map(u => u.match(/\/esri\/(\d+)\/(\d+)\/(\d+)\.jpg/)).filter(Boolean).filter(m => AuroraCore.tileInsidePoly(+m[1], +m[2], +m[3])).length, page.__requests);
      if(inside) fail('Esriltä haettiin Suomen sisäisiä tiiliä: ' + inside);
      if(!page.__requests.some(u => /\/esri\/\d+\//.test(u))) fail('Esri-tiiliä ei haettu Ruotsin puolelta'); }
    await page.screenshot({path: page.__shot('ilmakuva-raja')});
    await ev(async () => { if(state.cloudsOn) await toggleClouds(); setBasemap('general'); }); await page.waitForTimeout(500);
    if(await ev(() => !!map.getLayer('mml-orto'))) fail('ilmakuva jäi päälle');
    // Suomen ulkopuoli ja hakuvirhe
    await ev(() => openViewTool(69.65, 18.96)); await page.waitForTimeout(500);   // Tromssa: karkean rajan ulkopuolella, ei hakua
    if(!await ev(() => $('viewPanel').classList.contains('msg'))) fail('ulkopuolen viesti puuttuu (ei hakua)');
    VIEW_FX.scene = 'ulkona';                                                     // Kiiruna: aineisto palauttaa pelkkää nollaa
    await ev(() => { closeViewTool(); openViewTool(67.85, 20.22); });
    await page.waitForFunction(() => $('viewPanel').classList.contains('msg'), null, {timeout: 15000}); await page.waitForTimeout(900);
    if(!await ev(() => $('viewPanel').classList.contains('msg') && $('vpText').textContent.length > 5 && $('vpRetry').hidden)) fail('ulkopuolen viesti puuttuu');
    await page.screenshot({path: page.__shot('ulkopuoli')});
    await open('virhe');
    if(!await ev(() => $('viewPanel').classList.contains('msg') && !$('vpRetry').hidden)) fail('virheviesti tai uusi yritys puuttuu');
    const eg = await ev(() => { const a = $('vpText').getBoundingClientRect(), b = $('vpRetry').getBoundingClientRect(), x = $('vpClose').getBoundingClientRect(), p = $('viewPanel').getBoundingClientRect(); return {ok: b.right <= x.left + 0.5 && a.bottom <= p.bottom && b.height >= 44, sw: $('vpText').scrollWidth, cw: $('vpText').clientWidth}; });
    if(!eg.ok) fail('virhetila ei mahdu');
    await page.screenshot({path: page.__shot('virhe')});
    // Omat paikat -rivin nappi + Tietoja-sivun lähteet
    await ev(() => { closeViewTool(); renderAbout(); });
    if(!await ev(() => /Maanmittauslaitos/.test($('aboutList').textContent) && /Luke/.test($('aboutList').textContent))) fail('lähteet puuttuvat Tietoja-sivulta');
    // Guide pois -> kaikki piiloon
    await ev(() => { setBasemap('aerial'); setProTestMode('pro'); }); await page.waitForTimeout(400);
    { const left = await ev(() => [!!map.getLayer('mml-orto') && 'taso', document.body.classList.contains('aerial') && 'aerial', !!document.querySelector('.rv-cloudflag .cf-view') && 'lippu', /Luke/.test($('aboutList').textContent) && 'tietoja', !!state.point, !!state.flagEl].join());
      if(/taso|aerial|lippu|tietoja/.test(left)) fail('Guide-ominaisuus jäi näkyviin Pro-tilassa: ' + left); }
    await ev(() => setProTestMode('guide')); await page.waitForTimeout(600);
    await open('avoin');
    if(process.env.LG_GLASS){   // lasisäädin (23.12. Pekka): painettaessa linssi ja täyttö kuten Pilvianalyysissä
      await page.waitForTimeout(800);
      const r = await ev(() => { const b = $('vpAngle').getBoundingClientRect(); return {x: b.left + b.width * (+$('vpAngle').value / 12), y: b.top + b.height / 2, lg: $('vpAngle').dataset.lgrg}; });
      if(!r.lg) fail('näkyvyystyökalun säädin ei ole lasisäädin');
      await page.mouse.move(r.x, r.y); await page.mouse.down(); await page.waitForTimeout(350);
      await page.mouse.move(r.x + 60, r.y, {steps: 8}); await page.waitForTimeout(300);
      if(!await ev(() => !!document.querySelector('.lg-rng'))) fail('lasisäätimen linssi puuttuu');
      await page.screenshot({path: page.__shot('lasisaadin')});
      await page.mouse.up(); await page.waitForTimeout(700);
      console.log('nakyvyys: lasisäädin ' + await ev(() => $('vpAngle').value + ' ' + $('vpAngleVal').textContent));
    }
    console.log('nakyvyys: OK ' + JSON.stringify({worker: g.worker, perf: g.perf}));
  },
  // Kauppaversio: ei Guide-kytkintä, ei näkyvyystyökalua eikä ilmakuvaa, vaikka vanha valinta olisi tallessa; ei pyyntöjä MML-Workerille.
  'nakyvyys-kauppa': async page => {
    const fail = m => { throw new Error('nakyvyys-kauppa: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { localStorage.setItem('rv-basemap', 'aerial'); localStorage.setItem('rv-pro-test', 'guide'); state.basemap = 'aerial'; aerialSync(); setPoint(66.52, 25.8); openViewTool(66.52, 25.8); });
    await page.waitForTimeout(600);
    if(await ev(() => DEV_BUILD || Features.isGuide() || Features.canUse('visibilityTool') || Features.canUse('basemapAerial'))) fail('Guide auki kauppaversiossa');
    if(await ev(() => !$('proTestRow').hidden)) fail('Pro-tila-valinta näkyy');
    if(await ev(() => view.on || !$('viewPanel').hidden || !!document.querySelector('.cf-view') || !!map.getLayer('mml-orto') || document.body.classList.contains('aerial'))) fail('työkalu tai ilmakuva käytössä');
    await openLayers(page); await page.waitForTimeout(300);
    if(await ev(() => !!document.querySelector('#lmBody [data-act="basemap"]'))) fail('Pohjakartta näkyy tasovalikossa');
    if(page.__requests.some(u => /aurora-mml|paituli|arcgisonline|maanmittauslaitos/.test(u))) fail('pyyntö ilmakuva- tai aineistopalveluun');
    console.log('nakyvyys-kauppa: OK');
  },
  // Kauppaversio (data-native ilman data-dev): ei Pro-kytkintä, ei kehittäjätyökaluja, ?debug ja napautukset eivät avaa niitä.
  'dev-kauppa': async page => {
    const fail = m => { throw new Error('dev-kauppa: ' + m); };
    const ev = (f, a) => page.evaluate(f, a);
    if(await ev(() => DEV_BUILD || DEV_TOOLS || PRO_TEST_UI)) fail('testinäkymä kauppaversiossa');
    if(await ev(() => Features.getTestMode()) !== 'open') fail('Pro-tila ei ole Auki');
    await ev(() => { localStorage.setItem('rv-dev-tools', '1'); localStorage.setItem('rv-dev-unlock', '1'); for(let i = 0; i < 6; i++) $('setVersion').click(); });
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    for(const id of ['proTestRow', 'devNavRow'])
      if(await ev(i => !document.getElementById(i).hidden, id)) fail(id + ' näkyy kauppaversiossa');
    console.log('dev-kauppa: OK');
  },
  'pro-kyltti': async page => { await page.evaluate(() => setProTestMode('pro')); await page.waitForTimeout(300); },
  'pro-mallit': async page => {
    await page.evaluate(() => setProTestMode('free'));
    await page.click('#modelSrcBtn'); await page.waitForTimeout(400);
  },
  'pro-toiminta': async page => {
    const fail = m => { throw new Error('pro-toiminta: ' + m); };
    const ev = f => page.evaluate(f);
    if(!await page.locator('#proTestRow').isVisible().catch(() => false)){
      await openLayers(page); await lmClick(page, 'settings');
      await page.click('#devNavRow'); await page.waitForTimeout(400);   // Pro-tila Kehittäjä-näkymässä (11.11.2026)
    }
    if(await ev(() => document.getElementById('proTestRow').hidden)) fail('kytkin ei näy testikäännöksessä');
    // Dev-käännöksen oletus = kauppaversion näkymä: Ilmainen (2026-11-15, päätös 53). Testi jatkuu Auki-tilasta.
    if(await ev(() => Features.getTestMode()) !== 'free') fail('oletus ei ole Ilmainen');
    await ev(() => setProTestMode('open'));
    // Ilmainen: HARMONIE valittuna -> palaa ECMWF:ään, lukitut avaavat alaikkunan
    await ev(() => switchCloudModel('harmonie')); await page.waitForTimeout(600);
    await page.click('#proTestSeg [role=radio]:nth-of-type(2)'); await page.waitForTimeout(800);
    if(await ev(() => Features.getTestMode()) !== 'free') fail('Ilmainen ei valittunut');
    if(await ev(() => !document.getElementById('proChip').hidden)) fail('Pro-kyltti näkyy Ilmainen-tilassa');
    if(await ev(() => state.cloudModel) !== 'ecmwf') fail('malli ei palannut ECMWF:ään');
    await ev(() => switchCloudModel('harmonie')); await page.waitForTimeout(300);
    if(await ev(() => state.cloudModel) !== 'ecmwf') fail('lukittu malli vaihtui');
    if(!await ev(() => document.body.classList.contains('pro-sheet'))) fail('alaikkuna ei avautunut (malli)');
    // Pääpainike avaa ostonäkymän (testikäännös = Dev, päätös 46): 3 tuotetta, takaisin-nappi, X.
    await page.click('#proSheetTry'); await page.waitForTimeout(300);
    if(await ev(() => document.getElementById('psBuy').hidden)) fail('ostonäkymä ei avautunut');
    if(await ev(() => document.querySelectorAll('#psProducts .ps-prod').length) !== 3) fail('tuotteita ei 3');
    await page.click('#proSheetBack'); await page.waitForTimeout(200);
    if(await ev(() => document.getElementById('psFeature').hidden)) fail('takaisin ei palannut');
    await page.click('#proSheetClose'); await page.waitForTimeout(300);
    if(await ev(() => document.body.classList.contains('pro-sheet'))) fail('X ei sulkenut');
    await ev(() => setCloudLayer('high'));
    if(await ev(() => state.cloudLayer) !== 'total') fail('lukittu pilvikerros valittiin');
    await ev(() => { closeProSheet(); setWindLevel('500'); });
    if(await ev(() => state.windLevel) !== 'surface') fail('lukittu tuulikorkeus valittiin');
    await ev(() => closeProSheet());
    // Paikat: 2 ilmaiseksi (päätös 45), 3. avaa alaikkunan
    await ev(() => { const l = []; for(let i = 0; i < 2; i++) l.push({id: 'p' + i, name: 'P' + i, lat: 60 + i, lon: 25, createdAt: 1, updatedAt: 1}); savePlaces(l); });
    await ev(() => openPlaceSave(64, 27)); await page.waitForTimeout(300);
    if(await ev(() => document.body.classList.contains('pl-dlg'))) fail('3. paikka ei estynyt');
    if(!await ev(() => document.body.classList.contains('pro-sheet'))) fail('alaikkuna ei avautunut (paikat)');
    await ev(() => closeProSheet());
    // Säilyy uudelleenkäynnistyksessä
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000});
    await page.waitForTimeout(1500);
    if(await ev(() => Features.getTestMode()) !== 'free') fail('tila ei säilynyt');
    // Pro: kaikki auki
    await ev(() => setProTestMode('pro'));
    await ev(() => switchCloudModel('harmonie')); await page.waitForTimeout(600);
    if(await ev(() => state.cloudModel) !== 'harmonie') fail('Pro: malli ei vaihtunut');
    if(await ev(() => document.getElementById('proChip').hidden)) fail('Pro-kyltti ei näy Pro-tilassa');
    if(await ev(() => document.body.classList.contains('pro-sheet'))) fail('Pro: alaikkuna avautui');
    await ev(() => { setProTestMode('open'); switchCloudModel('ecmwf'); savePlaces([]); });
    await openLayers(page); await lmClick(page, 'settings');
  },
  // Tähtinappi kuten kameranappi (2026-10-29): napautus piilottaa/näyttää tähdet, päälle kytkettäessä rivi -> lista.
  'paikat-nappi': async page => {
    const fail = m => { throw new Error('paikat-nappi: ' + m); };
    await seedPlaces(page); await page.waitForTimeout(800);
    const vis = () => page.evaluate(() => map.getLayoutProperty('places-star', 'visibility') || 'visible');
    if(await vis() !== 'visible' || !(await page.evaluate(() => $('placesBtn').classList.contains('on')))) fail('oletus: tähdet päällä');
    await page.click('#placesBtn'); await page.waitForTimeout(400);
    if(await vis() !== 'none' || await page.evaluate(() => $('placesMenu').classList.contains('open'))) fail('pois: tähdet piiloon, ei riviä');
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000}); await page.waitForTimeout(1500);
    if(await vis() !== 'none') fail('tila ei säilynyt');
    await page.click('#placesBtn'); await page.waitForTimeout(400);
    if(await vis() !== 'visible' || !(await page.evaluate(() => $('placesMenu').classList.contains('open')))) fail('päälle: tähdet + rivi');
    if(await page.evaluate(() => $('menuBtn').getAttribute('aria-expanded')) === 'true') fail('☰ ruksina vaikka vain rivi auki');
    const rb = await page.locator('#placesMenu').boundingBox(), bb = await page.locator('#placesBtn').boundingBox();
    if(!rb || Math.abs((rb.y + rb.height / 2) - (bb.y + bb.height / 2)) > 3 || rb.x + rb.width > bb.x) fail('rivi ei napin vasemmalla samalla korkeudella ' + JSON.stringify([rb, bb]));
    await page.screenshot({path: OUT + '/paikat-rivi-' + page.viewportSize().width + '.png'});
    await page.click('#placesListOpenBtn'); await page.waitForTimeout(600);
    if(!(await page.evaluate(() => placesViewOpen()))) fail('listanappi ei avannut listaa');
    console.log('paikat-nappi: OK');
  },
  // Kylmäkäynnistys (bugi 22.11.2026): napin tila ja kartan tila täsmäävät käynnistyksen jälkeen kumpaankin suuntaan.
  // Ennen korjausta updateActionStates piirsi napin ennen kuin rv-places-on luettiin -> nappi päällä, tähdet piilossa.
  // Pilvet ja Kamerat: tilaa ei tallenneta (aina pois käynnistyksessä) -> tarkistetaan, että nappi ja taso täsmäävät.
  'paikat-kylma': async page => {
    const fail = m => { throw new Error('paikat-kylma: ' + m); };
    await seedPlaces(page); await page.waitForTimeout(800);
    const read = () => page.evaluate(() => ({
      btn: $('placesBtn').classList.contains('on'), aria: $('placesBtn').getAttribute('aria-pressed'), st: state.placesOn,
      vis: map.getLayer('places-star') ? (map.getLayoutProperty('places-star', 'visibility') || 'visible') : 'ei tasoa',
      clouds: [$('cloudsBtn').classList.contains('on'), state.cloudsOn], cams: [$('camerasBtn').classList.contains('on'), state.camerasOn]}));
    const restart = async () => { await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000}); await page.waitForTimeout(1500); };
    const check = (r, on, tag) => {
      if(r.btn !== on || r.aria !== String(on) || r.st !== on || r.vis !== (on ? 'visible' : 'none')) fail(tag + ': ' + JSON.stringify(r));
      if(r.clouds[0] !== r.clouds[1] || r.cams[0] !== r.cams[1]) fail(tag + ' pilvet/kamerat: ' + JSON.stringify(r));
    };
    // Pois -> käynnistys -> pois
    await page.click('#placesBtn'); await page.waitForTimeout(400);
    check(await read(), false, 'pois ennen käynnistystä');
    await restart(); check(await read(), false, 'pois käynnistyksen jälkeen');
    // Päälle -> käynnistys -> päällä
    await page.click('#placesBtn'); await page.waitForTimeout(400);
    await page.evaluate(() => closeMenu());
    check(await read(), true, 'päällä ennen käynnistystä');
    await restart(); check(await read(), true, 'päällä käynnistyksen jälkeen');
    // Pilvet ja kamerat päälle -> käynnistys -> molemmat pois, napit pois
    await page.click('#cloudsBtn'); await page.waitForTimeout(300); await page.evaluate(() => closeMenu());
    await page.click('#camerasBtn'); await page.waitForTimeout(300); await page.evaluate(() => closeMenu());
    await restart();
    const r = await read();
    if(r.clouds[0] || r.clouds[1] || r.cams[0] || r.cams[1]) fail('pilvet/kamerat käynnistyksessä: ' + JSON.stringify(r));
    console.log('paikat-kylma: OK');
  },
  // Nimiehdotus "Paikka, Kunta" (päätös 59): paikannimi korvataan (tiilet eivät ole verkottomassa tilassa),
  // kunta tulee oikeasta data/kunnat.json-aineistosta. -virhe: aineiston lataus epäonnistuu -> pelkkä paikannimi.
  'paikka-kunta': async page => {
    const fail = m => { throw new Error('paikka-kunta: ' + m); };
    await page.evaluate(() => { window.lookupPlaceName = () => new Promise(r => setTimeout(() => r('Apukka'), 300));
      map.jumpTo({center: [26.0045, 66.5755], zoom: 9}); openPlaceSave(66.5755, 26.0045); });
    await page.waitForFunction(() => $('placeDlgInput').value !== fmtCoordsShort(66.5755, 26.0045), null, {timeout: 15000}).catch(() => {});
    const v = await page.evaluate(() => $('placeDlgInput').value);
    if(v !== 'Apukka, Rovaniemi') fail('ehdotus ' + JSON.stringify(v));
    // Toinen kerta: aineisto muistissa, kirjoitettua tekstiä ei ylikirjoiteta.
    await page.evaluate(() => closePlaceDlg());
    await page.evaluate(() => openPlaceSave(66.5755, 26.0045)); await page.fill('#placeDlgInput', 'Oma nimi'); await page.waitForTimeout(1200);
    if(await page.evaluate(() => $('placeDlgInput').value) !== 'Oma nimi') fail('kirjoitettu teksti ylikirjoitettiin');
    await page.evaluate(() => closePlaceDlg());
    console.log('paikka-kunta: OK');
    await page.evaluate(() => openPlaceSave(66.5755, 26.0045));
    await page.waitForFunction(() => $('placeDlgInput').value === 'Apukka, Rovaniemi', null, {timeout: 10000}).catch(() => fail('toinen avaus: ' + JSON.stringify(v)));
    await page.waitForTimeout(300);
  },
  'paikka-kunta-virhe': async page => {
    const fail = m => { throw new Error('paikka-kunta-virhe: ' + m); };
    await page.route('**/data/kunnat.json', r => r.abort());
    await page.evaluate(async () => { for(const k of await caches.keys()) await caches.delete(k);
      window.lookupPlaceName = () => new Promise(r => setTimeout(() => r('Apukka'), 300)); openPlaceSave(66.5755, 26.0045); });
    await page.waitForFunction(() => $('placeDlgInput').value === 'Apukka', null, {timeout: 30000}).catch(() => {});
    const v = await page.evaluate(() => ({v: $('placeDlgInput').value, hint: $('placeDlgHint').textContent}));
    if(v.v !== 'Apukka' || v.hint) fail(JSON.stringify(v));
    console.log('paikka-kunta-virhe: OK');
  },
  'paikat-toiminta': async page => {
    const fail = m => { throw new Error('paikat-toiminta: ' + m); };
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('rv-places') || 'null'));
    await page.evaluate(() => map.jumpTo({center: [25.7, 66.5], zoom: 6}));
    await page.waitForTimeout(800);
    const r = await page.locator('#map').boundingBox(), cx = r.x + r.width/2, cy = r.y + r.height/2;
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
    await page.waitForTimeout(400);
    if(!await page.evaluate(() => document.body.classList.contains('pl-dlg'))) fail('pitkä painallus ei avannut dialogia');
    await page.fill('#placeDlgInput', 'Testipaikka'); await page.click('#placeDlgOk'); await page.waitForTimeout(300);
    let s = await stored();
    if(!s || s.v !== 1 || s.places.length !== 1 || s.places[0].name !== 'Testipaikka') fail('tallennus: ' + JSON.stringify(s));
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000});
    await page.waitForTimeout(1500);
    if(await page.evaluate(() => places.list.length) !== 1) fail('ei säilynyt uudelleenlatauksessa');
    if(await page.evaluate(() => (map.getSource('places')?._data?.features || []).length) !== 1) fail('tähti puuttuu kartalta');
    // Nimen muutos ja poisto listasta
    await page.evaluate(() => openPlacesView()); await page.waitForTimeout(500);
    await page.click('.pl-row [data-act="rename"]'); await page.waitForTimeout(300);
    await page.fill('#placeDlgInput', 'Uusi nimi'); await page.press('#placeDlgInput', 'Enter'); await page.waitForTimeout(300);
    s = await stored(); if(s.places[0].name !== 'Uusi nimi') fail('nimen muutos');
    await page.click('.pl-row [data-act="del"]'); await page.waitForTimeout(300); await page.click('#placeDlgOk'); await page.waitForTimeout(300);
    s = await stored(); if(s.places.length !== 0) fail('poisto');
    // Raja 50
    await page.evaluate(() => { const l = []; for(let i = 0; i < 50; i++) l.push({id: 'p' + i, name: 'P' + i, lat: 60 + i*0.1, lon: 25, createdAt: 1, updatedAt: 1});
      localStorage.setItem('rv-places', JSON.stringify({v: 1, places: l})); });
    await page.reload(); await page.waitForTimeout(2500);
    await page.evaluate(() => openPlaceSave(64, 27)); await page.waitForTimeout(300);
    if(await page.evaluate(() => document.body.classList.contains('pl-dlg'))) fail('raja 50 ei estänyt');
    // Viallinen data -> varmuuskopio, tyhjä lista, ei kaadu
    await page.evaluate(() => localStorage.setItem('rv-places', '{rikki'));
    await page.reload(); await page.waitForTimeout(2500);
    const bad = await page.evaluate(() => ({len: places.list.length, bak: localStorage.getItem('rv-places-viallinen')}));
    if(bad.len !== 0 || bad.bak !== '{rikki') fail('viallinen data: ' + JSON.stringify(bad));
  },
  // Paikan kuvake (päätös 160): valinta tallennuksessa ja muokkauksessa, merkki kartalla kuvakkeen mukaan.
  // Kuva jää dialogi auki (nuotio valittuna).
  'paikka-kuvake': async page => {
    const fail = m => { throw new Error('paikka-kuvake: ' + m); };
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('rv-places') || 'null'));
    await page.evaluate(() => { localStorage.removeItem('rv-places'); map.jumpTo({center: [25.7, 66.5], zoom: 7}); });
    await page.evaluate(() => openPlaceSave(66.5, 25.7)); await page.waitForTimeout(300);
    const n = await page.locator('#placeDlgIcons button').count();
    if(n !== 3) fail('valintoja ' + n);   // laavu poistettu 14.12.2026
    if(await page.getAttribute('#placeDlgIcons [data-icon="star"]', 'aria-checked') !== 'true') fail('oletus ei tähti');
    await page.click('#placeDlgIcons [data-icon="fire"]');
    await page.fill('#placeDlgInput', 'Nuotiopaikka'); await page.click('#placeDlgOk'); await page.waitForTimeout(400);
    let s = await stored();
    if(!s || s.places[0].icon !== 'fire') fail('tallennus: ' + JSON.stringify(s));
    const ico = await page.evaluate(() => (map.getSource('places')?._data?.features || []).map(f => f.properties.ico).join(','));
    if(ico !== 'fire') fail('kartan merkki: ' + ico);
    for(const k of ['star', 'fire', 'parking'])
      if(!await page.evaluate(k => map.hasImage('place-' + k), k)) fail('kuva puuttuu ' + k);
    await page.evaluate(() => openPlacesView()); await page.waitForTimeout(500);
    await page.click('.pl-row [data-act="rename"]'); await page.waitForTimeout(300);
    if(await page.getAttribute('#placeDlgIcons [data-icon="fire"]', 'aria-checked') !== 'true') fail('muokkaus ei näytä nykyistä');
    await page.click('#placeDlgIcons [data-icon="parking"]'); await page.click('#placeDlgOk'); await page.waitForTimeout(300);
    s = await stored();
    if(s.places[0].icon !== 'parking' || s.places[0].name !== 'Nuotiopaikka') fail('muokkaus: ' + JSON.stringify(s.places[0]));
    await page.click('.pl-row [data-act="rename"]'); await page.waitForTimeout(300);
    await page.click('#placeDlgIcons [data-icon="star"]'); await page.click('#placeDlgOk'); await page.waitForTimeout(300);
    s = await stored(); if('icon' in s.places[0]) fail('tähti ei poistanut kenttää');
    await page.evaluate(() => { closeMenu(); openPlaceSave(66.5, 25.7); }); await page.waitForTimeout(300);
    await page.click('#placeDlgIcons [data-icon="fire"]'); await page.fill('#placeDlgInput', 'Nuotiopaikka');
  },
  // Versio 1.1.1 (21.12.2026, Pekka): kuvakevalinta segmenttivalitsimena (?v111), pilleri liukuu valittuun kuvakkeeseen.
  // Lasinapit (testi), 22.12.2026 (Pekka): Kehittäjä > Lasinapit (testi) -> html.glass + lib/aurora-glass.js. Tarkistaa, että
  // painettu nappi kasvaa linssiksi (kiekko +16 px, kapseli +15 px leveyttä) ja palaa, segmentin linssi liukuu ja valinta vaihtuu.
  // Valovanne (päätös 181): päällä oleva pikanappi lasitilassa, myös painettuna ja latauksen aikana. Pois päältä ennallaan.
  valovanne: async page => {
    const fail = m => { throw new Error('valovanne: ' + m); };
    await page.waitForFunction(() => window.AuroraGlass && document.documentElement.classList.contains('glass'));
    const look = sel => page.evaluate(q => { const b = document.querySelector(q), c = getComputedStyle(b), s = getComputedStyle(b.querySelector(':scope > svg'));
      return {on: b.classList.contains('on'), border: c.borderTopWidth, w: b.offsetWidth, rim: getComputedStyle(b, '::before').backgroundImage.slice(0, 5), stroke: s.stroke, filter: s.filter !== 'none'}; }, sel);
    const off = await look('#camerasBtn');
    if(off.on || off.filter || off.rim === 'conic') fail('pois päältä oleva nappi muuttui ' + JSON.stringify(off));
    await page.click('#cloudsBtn'); await page.waitForTimeout(1500);
    for(const q of ['#cloudsBtn', '#placesBtn']){ const v = await look(q);
      if(!v.on || v.border !== '1px' || v.rim !== 'conic' || !/lgOnGrad/.test(v.stroke) || v.filter || v.w !== off.w) fail(q + ' ' + JSON.stringify(v)); }
    await page.evaluate(() => { document.querySelector('#locateBtn').classList.add('on'); });
    await page.screenshot({path: page.__shot('levossa')});
    const r = await page.evaluate(() => { const q = document.querySelector('#placesBtn').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
    await page.mouse.move(r[0], r[1]); await page.mouse.down(); await page.waitForTimeout(900);
    const l = await page.evaluate(() => { const c = document.querySelector('.lg-lens'), i = c && c.querySelector('.lg-ico-on svg');
      return c && {rim: [...c.children].some(e => /conic/.test(getComputedStyle(e).backgroundImage)), stroke: i && getComputedStyle(i).stroke}; });
    if(!l || !l.rim || !/lgOnGrad/.test(l.stroke || '')) fail('linssi ' + JSON.stringify(l));
    await page.screenshot({path: page.__shot('painettu')});
    await page.mouse.up(); await page.waitForFunction(() => !document.querySelector('.lg-lens'), null, {timeout: 6000});
    if((await look('#placesBtn')).on) fail('napautus ei kytkenyt pois');
    await page.evaluate(() => document.querySelector('#cloudsBtn').classList.add('net-loading')); await page.waitForTimeout(100);
    const sh = await page.evaluate(() => getComputedStyle(document.querySelector('#cloudsBtn'), '::after').boxShadow);
    if(sh !== 'none') fail('latausmerkki sai hehkun ' + sh);
    await page.screenshot({path: page.__shot('lataus')});
    await page.evaluate(() => { document.querySelector('#cloudsBtn').classList.remove('net-loading'); document.documentElement.classList.remove('glass'); });
    const o = await look('#cloudsBtn'); if(o.border !== '2px' || o.filter || /url/.test(o.stroke)) fail('vanha rengas muuttui ' + JSON.stringify(o));
    await page.screenshot({path: page.__shot('ilman-lasia')});
  },
  // Yksi napautus = yksi haptinen isku (Pekka 24.12.2026): lasin linssi ja sovelluksen oma käsittelijä antoivat kumpikin iskun.
  'haptiikka-yksi': async page => {
    const fail = m => { throw new Error('haptiikka-yksi: ' + m); }, bad = [], ok = [];
    await page.waitForFunction(() => window.AuroraGlass && document.documentElement.classList.contains('glass') && map && map.loaded() && typeof places !== 'undefined' && !places.loading, null, {timeout: 20000});
    await page.evaluate(() => { window.__h = []; const c = haptic.call.bind(haptic);
      haptic.call = (f, a) => { if(f !== 'selectionStart' && f !== 'selectionEnd') window.__h.push(f + (a && a.style ? ':' + a.style : '')); return c(f, a); }; });
    const cdp = await page.context().newCDPSession(page);
    const tap = async (sel, name, want = 1) => {
      const b = await page.evaluate(q => { const e = [...document.querySelectorAll(q)].find(x => x.offsetParent); if(!e) return null; e.scrollIntoView({block: 'center'});
        const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
      if(!b) return fail(name + ' ei näkyvissä');
      await page.waitForTimeout(150); await page.evaluate(() => { window.__h.length = 0; });
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: b[0], y: b[1]}]}); await page.waitForTimeout(90);
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(1300);
      const h = await page.evaluate(() => window.__h.join()), n = h ? h.split(',').length : 0;
      (n === want ? ok : bad).push(name + ' ' + (h || '-'));
    };
    await page.evaluate(() => { setProTestMode('guide'); state.ownLoc = {lat: 65.0, lon: 25.5}; drawOwnMarker(); setPoint(66.5, 25.7); setInfoOpen(true); }); await page.waitForTimeout(700);
    await tap('#locOwnBtn', 'info oma sijainti'); await tap('#locPointBtn', 'info valittu piste');
    await tap('#tabBtnNight', 'välilehti');
    await tap('#infoClose', 'info X');
    await page.evaluate(() => { guideOpen(); }); await page.waitForTimeout(800);
    await tap('#guideNightSeg button[aria-checked="false"]', 'guide yö');
    await tap('#guideStartSeg button[aria-checked="false"]', 'guide valitse kartalta');
    await tap('#guidePickOk', 'vahvista lähtöpaikka');
    await page.evaluate(() => { guideCloseSheet(); openMenu('layerMenu'); setLmView('settingsPanel'); }); await page.waitForTimeout(800);
    await tap('#clockSeg button[aria-checked="false"]', 'kellonaika');
    await page.evaluate(() => setLmView('lmMain')); await page.waitForTimeout(400);
    await tap('#lmMain [role="switch"]', 'kytkin');
    await tap('#lmClose', 'tasovalikko X');
    await page.evaluate(() => openIntroSheet()); await page.waitForTimeout(700);
    await tap('#introSheetClose', 'opastus X');
    console.log('haptiikka-yksi: ok ' + ok.join(' | '));
    if(bad.length) fail('väärä määrä: ' + bad.join(' | '));
  },
  lasinapit: async page => {
    const fail = m => { throw new Error('lasinapit: ' + m); };
    page.setDefaultTimeout(8000);
    await page.waitForFunction(() => window.AuroraGlass && document.documentElement.classList.contains('glass'));
    const lensBox = () => page.evaluate(() => { const d = document.querySelector('.lg-lens > div:only-child'); if(d){ const q = d.getBoundingClientRect(); return {x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, h: q.height}; }   // X-tyyppi (discLens)
      const c = document.querySelector('.lg-lens'); if(!c) return null;
      const m = /inset\(([^r]*)round/.exec(c.style.clipPath || ''); if(!m) return null;
      const v = m[1].trim().split(/\s+/).map(parseFloat), t = v[0], rt = v.length > 1 ? v[1] : v[0], r = c.getBoundingClientRect();
      return {w: Math.round(r.width - 2 * rt), h: Math.round(r.height - 2 * t)}; });
    const hold = async (sel, name) => {
      const b = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, sel);
      await page.mouse.move(b[0], b[1]); await page.mouse.down(); await page.waitForTimeout(260);
      await page.waitForFunction(q => { const e = document.querySelector(q); return e.dataset.lg !== 'fab' || e.classList.contains('lg-pressed'); }, sel, {timeout: 3000}).catch(() => {});   // linssi näkyy vasta kartan kopion jälkeen
      const ic = await page.evaluate(s => { const c = document.querySelector('.lg-lens'), e = document.querySelector(s); return e.dataset.lg !== 'fab' ? null : [!!(c && c.querySelector('svg')), (e.querySelector(':scope > svg') || {}).style?.visibility]; }, sel);
      if(ic && (!ic[0] || ic[1] !== 'hidden')) fail(name + ': ikoni ei linssin päällä ' + JSON.stringify(ic));
      if(ic){   // pikavalikon nappi: painettuna sininen lasi, ei kirkastu valkoiseksi (päätös 181 täydennys)
        const sininen = () => page.evaluate(() => [...document.querySelectorAll('.lg-lens *')].some(e => /^rgba\(44, 70, 128, 0\.78/.test(e.style.backgroundColor)));
        let ok = false; for(let i = 0; i < 15 && !(ok = await sininen()); i++) await page.waitForTimeout(80);
        if(!ok) fail(name + ': painettu lasi ei ole sininen');
        // Napin oma taustasumennus pois painettuna: muuten se sumentaa linssin kuvakkeen
        if(await page.evaluate(() => [...document.querySelectorAll('.lg-pressed')].some(e => getComputedStyle(e).backdropFilter !== 'none'))) fail(name + ': napin taustasumennus päällä painettuna'); }
      let lb = await lensBox();
      for(let i = 0; i < 8; i++){ await page.waitForTimeout(80); const l2 = await lensBox(); if(JSON.stringify(l2) === JSON.stringify(lb)) break; lb = l2; }   // hidas ohjelmistopiirto: odotetaan kasvun loppuun if(process.env.LG_DBG) console.log(name, await page.evaluate(s => [document.querySelector(s).dataset.lg, document.querySelector(s).outerHTML.slice(0, 200), !!document.querySelector('.lg-lens'), (document.querySelector('.lg-lens') || {}).style?.clipPath, window.__lgErr], sel));
      await page.screenshot({path: page.__shot(name)});
      await page.mouse.up();
      await page.waitForFunction(() => !document.querySelector('.lg-lens'), null, {timeout: 4000}).catch(() => fail(name + ': linssi jäi'));
      return {b, lb};
    };
    await page.screenshot({path: page.__shot('kartta')});
    let r = await hold('#cloudsBtn', 'pikapalkki-painettu');
    if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 16)) > 2) fail('pikanappi ' + JSON.stringify(r));
    // napin vierestä (8 px ohi reunan) alkava painallus näyttää saman efektin (iOS ohjaa clickin napille)
    { const bb = await page.evaluate(() => { const r = document.querySelector('#cloudsBtn').getBoundingClientRect(); return [r.left - 8, r.top + r.height / 2]; });
      // Hitaalla testikoneella painallus venyy yli 550 ms:n ja kartta tulkitsisi sen pitkäksi painallukseksi (Tallenna paikka)
      await page.evaluate(() => { LONG_PRESS.ms0 = LONG_PRESS.ms; LONG_PRESS.ms = 60000; });
      await page.mouse.move(bb[0], bb[1]); await page.mouse.down(); await page.waitForFunction(() => document.querySelector('#cloudsBtn').classList.contains('lg-pressed'), null, {timeout: 3000}).catch(() => {});
      const ok = await page.evaluate(() => !!document.querySelector('.lg-lens') && document.querySelector('#cloudsBtn').classList.contains('lg-pressed'));
      if(!ok) fail('pikanapin vierestä painettu: ei efektiä');
      await page.screenshot({path: page.__shot('pikapalkki-ohi-painettu')});
      await page.mouse.up();
      await page.waitForFunction(() => !document.querySelector('.lg-lens'), null, {timeout: 4000}).catch(() => fail('ohi-painallus: linssi jäi'));
      await page.evaluate(() => { LONG_PRESS.ms = LONG_PRESS.ms0; }); }
    // click ilman omaa painallusta (iOS:n kosketus kauempana napista) näyttää efektin silti
    { const ok = await page.evaluate(async () => { const b = document.querySelector('#cloudsBtn'); b._lgT = 0; b.click();
        for(let i = 0; i < 60 && !b.classList.contains('lg-pressed'); i++) await new Promise(r => setTimeout(r, 16)); return !!document.querySelector('.lg-lens') && b.classList.contains('lg-pressed'); });
      if(!ok) fail('pelkkä click: ei efektiä');
      await page.waitForFunction(() => !document.querySelector('.lg-lens'), null, {timeout: 4000}).catch(() => fail('click: linssi jäi'));
      await page.evaluate(() => { const b = document.querySelector('#cloudsBtn'); b._lgT = 0; b.click(); });
      await page.waitForFunction(() => !document.querySelector('.lg-lens'), null, {timeout: 4000}).catch(() => fail('click 2: linssi jäi')); await page.waitForTimeout(300); }
    // alivalikko (Kamerat > Kaikki kamerat, Omat paikat > lista) lasitilassa
    await page.click('#camerasBtn'); await page.waitForTimeout(1500);
    await page.screenshot({path: page.__shot('alivalikko-kamerat')});
    await page.click('#camerasBtn'); await page.waitForTimeout(400);
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    await page.screenshot({path: page.__shot('asetukset')});
    // segmentti: paina 12 h, linssi näkyy, vapautus vaihtaa valinnan
    // LG_APPLE_TXT=1: samat tekstit kuin Applen videossa (vertailukuva, Pekka 22.12.)
    if(process.env.LG_APPLE_TXT) await page.evaluate(() => { const b = document.querySelectorAll('#clockSeg button'); b[0].textContent = 'For You'; b[1].textContent = 'Library'; for(const x of b) Object.assign(x.style, {width: '96px', minWidth: '96px', flex: '0 0 96px'}); window.dispatchEvent(new Event('resize')); });
    const seg = '#clockSeg button:not([aria-checked="true"])';
    const want = await page.evaluate(s => document.querySelector(s).textContent, seg);
    const sb = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, seg);
    await page.mouse.move(sb[0], sb[1]); await page.mouse.down(); await page.waitForTimeout(300);
    if(!await page.evaluate(() => !!document.querySelector('.lg-seghost .lg-seglens'))) fail('segmentin linssi puuttuu');
    if(process.env.LG_DBG) console.log(await page.evaluate(() => { const g = $('clockSeg'), c = document.querySelector('.lg-seglens'); return [JSON.stringify(g.getBoundingClientRect()), g.style.transform, c.style.cssText, JSON.stringify(c.getBoundingClientRect()), g.clientLeft, getComputedStyle(g).position]; }));
    await page.screenshot({path: page.__shot('segmentti-painettu')});
    // linssin tekstit: yksi kopio jokaista valintaa kohti (22.12. iPhone: kloonatut napit eivät näkyneet linssin läpi)
    const segCopy = await page.evaluate(() => { const c = document.querySelector('.lg-seghost .lg-seglens'); return c ? [c.querySelectorAll('span').length, [...c.querySelectorAll('span')].map(e => e.textContent).join('|'), c.querySelectorAll('button').length] : null; });
    if(!segCopy || !segCopy[0] || segCopy[0] % 2 || segCopy[2] !== 0) fail('segmentin linssin teksti ' + JSON.stringify(segCopy));
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('.lg-seglens'), null, {timeout: 4000}).catch(() => {});
    const now = await page.evaluate(() => document.querySelector('#clockSeg [aria-checked="true"]').textContent);
    if(now !== want && !process.env.LG_APPLE_TXT) fail('segmentin valinta ' + now + ' != ' + want);
    if(await page.evaluate(() => !!document.querySelector('.lg-seglens'))) fail('segmentin linssi jäi');
    await page.screenshot({path: page.__shot('segmentti-vapautettu')});
    // Ei käytössä oleva valinta (Valittu piste ilman pistettä, Pekka 23.12.): linssi käy enintään puolet matkasta ja palaa.
    { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await page.evaluate(() => { if(typeof clearPoint === 'function') clearPoint(); setInfoOpen(true); }); await page.waitForTimeout(700);
      const g = await page.evaluate(() => { const o = $('locOwnBtn').getBoundingClientRect(), p = $('locPointBtn').getBoundingClientRect(); return {o: o.left + o.width / 2, p: p.left + p.width / 2, y: p.top + p.height / 2, dis: $('locPointBtn').getAttribute('aria-disabled')}; });
      if(g.dis !== 'true') fail('Valittu piste ei himmeä testissä');
      await page.evaluate(() => { window.__segx = []; const f = () => { const c = document.querySelector('.lg-seglens'); if(c){ const r = c.getBoundingClientRect(); window.__segx.push(r.left + r.width / 2); } if(window.__segx.length < 400) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await page.mouse.move(g.p, g.y); await page.mouse.down(); await page.waitForTimeout(250); await page.mouse.up(); await page.waitForTimeout(1600);
      const xs = await page.evaluate(() => window.__segx); const mx = Math.max(...xs), f = (mx - g.o) / (g.p - g.o);
      if(!xs.length) fail('Info-segmentin linssi puuttui'); else if(f > 0.55) fail('linssi meni ei käytössä olevaan valintaan ' + Math.round(f * 100) + ' %');
      else console.log('  ei käytössä oleva valinta: linssi kävi ' + Math.round(f * 100) + ' % matkasta');
      if(await page.evaluate(() => $('locOwnBtn').getAttribute('aria-checked')) !== 'true') fail('valinta vaihtui ei käytössä olevaan');
      await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(400);
      await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400); }
    // Kosketus kuten iPhonella (22.12. Pekka: valinta ei vaihtunut napautuksesta): valinta vaihtuu tasan kerran.
    const cdp = await page.context().newCDPSession(page);
    const touchTap = async (x, y, holdMs = 120, dx = 0) => {
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}); await page.waitForTimeout(holdMs);
      if(dx){ for(let i = 1; i <= 8; i++){ await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x + dx * i / 8, y}]}); await page.waitForTimeout(16); } }
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    };
    for(const round of [1, 2]){
      const tb = await page.evaluate(() => { const b = document.querySelector('#clockSeg button:not([aria-checked="true"])'), r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, b.textContent]; });
      await touchTap(tb[0], tb[1]); await page.waitForTimeout(500);
      const got = await page.evaluate(() => document.querySelector('#clockSeg [aria-checked="true"]').textContent);
      if(got !== tb[2]) fail('kosketus segmentti kierros ' + round + ': ' + got + ' != ' + tb[2]);
    }
    // Kytkin: napautus vaihtaa tasan kerran, lasi näkyy painettaessa, CSS palaa
    await page.evaluate(() => setLmView('lmMain')); await page.waitForTimeout(400);
    if(process.env.LG_DBG) console.log(await page.evaluate(() => [...document.querySelectorAll('#lmMain [role="switch"]')].map(e => e.outerHTML.slice(0, 120))));
    const swSel = '#lmMain [role="switch"]:has(.sw-track)';
    const swInfo = () => page.evaluate(s => { const e = document.querySelector(s), r = e.querySelector('.sw-track').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e.getAttribute('aria-checked'), r.width, r.height]; }, swSel);
    let si = await swInfo();
    if(Math.round(si[3]) !== 63 || Math.round(si[4]) !== 28) fail('kytkimen koko ' + si[3] + 'x' + si[4]);
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: si[0], y: si[1]}]}); await page.waitForTimeout(200);
    const cv = await page.evaluate(() => { const c = document.querySelector('.lg-glcv'); return c && c.style.display === 'block' && !!document.querySelector('.lg-act'); });
    await page.screenshot({path: page.__shot('kytkin-painettu')});
    // Irrotuksen jälkeen lasin pitää näkyä animaation loppuun (22.12.: sovellus piirsi kytkimen uudelleen -> lasi katosi heti)
    await page.evaluate(() => { const t0 = performance.now(), tr = document.querySelector('.lg-act .sw-track'); window.__swVis = null; window.__swDisc = null;
      const f = () => { const c = document.querySelector('.lg-glcv'), dt = performance.now() - t0;
        if(window.__swDisc == null && tr && !tr.isConnected) window.__swDisc = Math.round(dt);
        if(!c || c.style.display !== 'block'){ window.__swVis = Math.round(dt); return; } if(dt < 3000) requestAnimationFrame(f); };
      window.__swGo = () => requestAnimationFrame(f); });
    await page.evaluate(() => window.__swGo());
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(150);
    await page.screenshot({path: page.__shot('kytkin-liuku')});
    await page.waitForTimeout(700);
    if(!cv) fail('kytkimen lasi ei näkynyt ' + await page.evaluate(() => window.__lgErr));
    const vis = await page.evaluate(() => [window.__swVis, window.__swDisc]);
    console.log('lasinapit: kytkimen lasi näkyi irrotuksen jälkeen ' + vis[0] + ' ms, ura irrotettiin DOMista ' + vis[1] + ' ms');
    if(vis[0] != null && vis[0] < 250) fail('kytkimen lasi katosi liian aikaisin (' + vis[0] + ' ms)');
    let si2 = await swInfo();
    if(si2[2] === si[2]) fail('kytkin ei vaihtunut napautuksesta');
    if(await page.evaluate(() => !!document.querySelector('.lg-act') || document.querySelector('.lg-glcv').style.display !== 'none')) fail('kytkimen lasi jäi');
    // veto samaan suuntaan kuin nykyinen tila ei vaihda; veto vastakkaiseen vaihtaa
    await touchTap(si2[0], si2[1], 80, si2[2] === 'true' ? 30 : -30); await page.waitForTimeout(800);
    if((await swInfo())[2] !== si2[2]) fail('veto samaan suuntaan vaihtoi');
    await touchTap(si2[0], si2[1], 80, si2[2] === 'true' ? -30 : 30); await page.waitForTimeout(800);
    if((await swInfo())[2] === si2[2]) fail('veto ei vaihtanut');
    await touchTap(si2[0], si2[1]); await page.waitForTimeout(800);   // takaisin alkuperäiseen
    // Kamerat: sovellus vaihtaa tilan vasta latauksen jälkeen (22.12. Pekka: kytkin ei toiminut oikein). Lasi ei saa palata
    // vanhaan tilaan eikä CSS-nuppi hypätä takaisin: tilan pitää olla uusi heti, kun lasi poistuu.
    await page.evaluate(() => { const o = window.ensureCamerasLoaded; window.ensureCamerasLoaded = () => new Promise(r => setTimeout(() => r(o()), 700)); });
    const camSel = '#lmMain .lm-swbtn[data-act="cameras"]';
    const ci = await page.evaluate(s => { const e = document.querySelector(s); if(!e) return null; e.scrollIntoView({block: 'center'}); const r = e.querySelector('.sw-track').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e.getAttribute('aria-checked')]; }, camSel);
    if(ci && ci[2] === 'false'){
      await page.evaluate(() => { window.__camLog = []; const t0 = performance.now();
        const f = () => { const e = document.querySelector('#lmMain .lm-swbtn[data-act="cameras"]'), c = document.querySelector('.lg-glcv');
          const vis = !!(c && c.style.display === 'block'); window.__camLog.push([Math.round(performance.now() - t0), vis, e && e.getAttribute('aria-checked')]);
          if(performance.now() - t0 < 2500) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await touchTap(ci[0], ci[1]); await page.waitForTimeout(2600);
      const log = await page.evaluate(() => window.__camLog);
      const off = log.findIndex(l => !l[1] && l[0] > 50), atOff = off >= 0 ? log[off] : null;
      console.log('lasinapit: kamerakytkin lasi poistui ' + (atOff ? atOff[0] + ' ms, tila ' + atOff[2] : 'ei'));
      if(!atOff || atOff[2] !== 'true') fail('kamerakytkin: lasi poistui ennen sovelluksen tilaa ' + JSON.stringify(atOff));
      await touchTap(ci[0], ci[1]); await page.waitForTimeout(900);
    } else console.log('lasinapit: kamerakytkintä ei testattu ' + JSON.stringify(ci));
    await page.click('#lmClose').catch(() => {}); await page.waitForTimeout(300);
    // Reittiohjeiden valintaikkuna (22.12. Pekka): Peruuta-linssi napin kohdalla (ei ikkunan keskellä), valinnat lasikapseleina
    await page.evaluate(() => openPlaceDlg({title: 'T', text: 'x', choices: [['apple', 'Apple Maps'], ['google', 'Google Maps']]}, () => {})); await page.waitForTimeout(400);
    for(const sel of ['#placeDlgCancel', '#placeDlgChoices > button']){
      const bb = await page.evaluate(s2 => { const e = document.querySelector(s2), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e.dataset.lg || '']; }, sel);
      if(bb[2] !== 'sec') fail(sel + ': ei lasikapseli ' + bb[2]);
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: bb[0], y: bb[1]}]}); await page.waitForTimeout(150);
      if(process.env.LG_SHOT) await page.waitForTimeout(150), await page.screenshot({path: process.env.LG_SHOT + '-' + (sel.includes('Cancel') ? 'peruuta' : 'valinta') + '.png'});
      const lc = await page.evaluate(s2 => { const l = document.querySelector(s2 + ' > .lg-lens'); if(!l) return null; const r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchCancel', touchPoints: []}); await page.waitForTimeout(450);
      if(!lc || Math.abs(lc[0] - bb[0]) > 2 || Math.abs(lc[1] - bb[1]) > 2) fail(sel + ': linssi väärässä kohdassa ' + JSON.stringify([bb, lc]));
    }
    console.log('lasinapit: reittiohjeiden ikkuna ok');
    await page.evaluate(() => closePlaceDlg()); await page.waitForTimeout(300);
    // Liukusäädin (Guiden pilvisyysraja): lasi painettaessa, arvo ennallaan napautuksesta, lasi poistuu
    await page.evaluate(() => { try { setProTestMode('guide'); guideOpen(); } catch(e){} }); await page.waitForTimeout(900);
    const rg = await page.evaluate(() => { const e = $('guideCloud'); if(!e) return null; e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2, e.value] : null; });
    if(rg){
      await page.waitForTimeout(300);
      const rb = await page.evaluate(() => { const e = $('guideCloud'), r = e.getBoundingClientRect(), p = (e.value - e.min) / (e.max - e.min); return [r.left + 11 + p * (r.width - 22), r.top + r.height / 2, e.value]; });
      // LG_RNG_SERIES=1: linssi eri arvoilla (täyttö linssissä kasvaa arvon mukana)
      if(process.env.LG_RNG_SERIES) for(const v of [0, 20, 45, 70, 90]){
        const pb = await page.evaluate(v => { const e = $('guideCloud'); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); const r = e.getBoundingClientRect(), p = (e.value - e.min) / (e.max - e.min); return [r.left + 11 + p * (r.width - 22), r.top + r.height / 2]; }, v);
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: pb[0], y: pb[1]}]}); await page.waitForTimeout(250);
        await page.screenshot({path: page.__shot('saadin-arvo-' + v)});
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(500);
      }
      // LG_RNG_SWEEP=1: yksi painallus, sormi pykälä kerrallaan 0 -> 90 %, kuva säätimestä joka pykälästä (linssin mittojen tarkistus)
      if(process.env.LG_RNG_SWEEP){
        const g = await page.evaluate(() => { const e = $('guideCloud'); e.value = 0; e.dispatchEvent(new Event('input', {bubbles: true})); const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, +e.min, +e.max, +e.step || 1]; });
        const px = v => g[0] + 11 + (v - g[4]) / (g[5] - g[4]) * (g[2] - 22), py = g[1] + g[3] / 2;
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: px(0), y: py}]}); await page.waitForTimeout(300);
        for(let v = 0; v <= g[5]; v += +(process.env.LG_RNG_SWEEP_STEP || g[6])){
          await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: px(v), y: py}]}); await page.waitForTimeout(350);
          await page.screenshot({path: page.__shot('pyyhkaisy-' + String(v).padStart(2, '0')), clip: {x: g[0] - 20, y: py - 30, width: g[2] + 40, height: 60}});
          console.log('pyyhkaisy', v, JSON.stringify(await page.evaluate(([ox, oy]) => { const h = document.querySelector('.lg-rng'); if(!h) return null; const e = [...h.querySelectorAll('div')].find(d => d.style.boxShadow.includes('150, 220, 255')); const r = e.getBoundingClientRect(); return [r.left - ox, r.top - oy, r.width, r.height]; }, [g[0] - 20, py - 30])));
        }
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(800);
      }
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: rb[0], y: rb[1]}]}); await page.waitForTimeout(200);
      await page.screenshot({path: page.__shot('saadin-painettu')});
      if(process.env.LG_DBG) console.log('rg', rb, await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return [$('guideCloud').dataset.lgrg, !!document.querySelector('.lg-glcv'), e && (e.id || e.className), window.__lgErr]; }, rb));
      const rcv = await page.evaluate(() => !!document.querySelector('.lg-rng') && $('guideCloud').classList.contains('lg-act'));
      await page.screenshot({path: page.__shot('saadin-painettu')});
      // veto: linssi seuraa sormea (Pekka 22.12.)
      for(let i = 1; i <= 6; i++){ await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: rb[0] - i * 7, y: rb[1]}]}); await page.waitForTimeout(40); }
      await page.waitForTimeout(150);
      await page.screenshot({path: page.__shot('saadin-veto')});
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(800);
      if(!rcv) fail('säätimen lasi ei näkynyt ' + await page.evaluate(() => window.__lgErr));
      if(await page.evaluate(() => $('guideCloud').classList.contains('lg-act') || !!document.querySelector('.lg-rng'))) fail('säätimen lasi jäi');
      await page.screenshot({path: page.__shot('saadin-vapautettu')});
      // Kaksikahvainen säädin (aikaikkuna): vertailusivun lasi, veto siirtää alkukahvaa pykälittäin
      const du = await page.evaluate(() => { const z = $('guideWinRange'); z.scrollIntoView({block: 'center'}); const r = z.getBoundingClientRect(), a = $('guideWinA'), b = $('guideWinB');
        const span = a.max - a.min, x = r.left + 11 + (a.value - a.min) / span * (r.width - 22); return [x, r.top + 22, +a.value, +b.value, (r.width - 22) / span]; });
      await page.waitForTimeout(200);
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: du[0], y: du[1]}]}); await page.waitForTimeout(200);
      const dvis = await page.evaluate(() => !!document.querySelector('.lg-rng') && $('guideWinRange').classList.contains('lg-act'));
      for(let i = 1; i <= 8; i++){ await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: du[0] + i * du[4] * 2 / 8, y: du[1]}]}); await page.waitForTimeout(30); }
      await page.waitForTimeout(200);
      await page.screenshot({path: page.__shot('kaksoissaadin-veto')});
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(900);
      const dv = await page.evaluate(() => [+$('guideWinA').value, +$('guideWinB').value, !!document.querySelector('.lg-rng'), $('guideWinRange').classList.contains('lg-act')]);
      if(!dvis) fail('kaksoissäätimen lasi ei näkynyt ' + await page.evaluate(() => window.__lgErr));
      if(dv[0] !== du[2] + 2 || dv[1] !== du[3]) fail('kaksoissäädin arvot ' + JSON.stringify([du, dv]));
      if(dv[2] || dv[3]) fail('kaksoissäätimen lasi jäi');
      await page.screenshot({path: page.__shot('kaksoissaadin-vapautettu')});
      // Analysoi lasikapselina (22.12. Pekka)
      await page.evaluate(() => $('guideRun').scrollIntoView({block: 'center'})); await page.waitForTimeout(200);
      if(await page.evaluate(() => $('guideRun').dataset.lg !== 'sec')) fail('Analysoi ei lasinappi');
      r = await hold('#guideRun', 'analysoi-painettu');
      if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail('Analysoi ' + JSON.stringify(r));
      await page.evaluate(() => { try { guideCloseSheet(); } catch(e){} }); await page.waitForTimeout(300);
    } else console.log('lasinapit: Guide ei auki, säädintä ei testattu');
    await openLayers(page); await lmClick(page, 'settings'); await page.waitForTimeout(400);
    await page.click('#devNavRow'); await page.waitForTimeout(400); await page.waitForTimeout(400);
    const sw = await page.evaluate(() => [$('glassSwitch').hidden, $('glassSwitch').getAttribute('aria-checked')]);
    if(sw[0] || sw[1] !== 'true') fail('kytkin ' + JSON.stringify(sw));
    await page.evaluate(() => $('glassSwitch').scrollIntoView({block: 'center'})); await page.waitForTimeout(200);
    await page.screenshot({path: page.__shot('kehittaja')});
    r = await hold('#lmHead .panel-head[data-view="devView"] .lm-back', 'takaisin-painettu');
    if(!r.lb || Math.abs(r.lb.w - 56) > 2) fail('takaisin ' + JSON.stringify(r));   // 40 px kiekko + 16
    r = await hold('#lmClose', 'x-painettu');
    if(!r.lb || Math.abs(r.lb.w - 56) > 2) fail('X ' + JSON.stringify(r));
    await page.evaluate(() => { closeMenu(); localStorage.removeItem('rv-places'); map.jumpTo({center: [25.7, 66.5], zoom: 7}); openPlaceSave(66.5, 25.7); });
    await page.waitForTimeout(500);
    await page.screenshot({path: page.__shot('tallenna')});
    r = await hold('#placeDlgOk', 'tallenna-painettu');
    if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail('Tallenna ' + JSON.stringify(r));
    // Opastus ja Pro-ikkuna lasikapseleina (23.12. Pekka)
    await page.evaluate(() => { closePlaceDlg && closePlaceDlg(); }).catch(() => {});
    for(const [sel, k] of [['#introSheetSkip', 'sec'], ['#introSheetShow', 'pri']]){
      await page.evaluate(() => openIntroSheet()); await page.waitForTimeout(1500);
      if(await page.evaluate(s => document.querySelector(s).dataset.lg, sel) !== k) fail(sel + ' ei lasinappi');
      r = await hold(sel, 'opastus-' + k + '-painettu');
      if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail(sel + ' ' + JSON.stringify(r));
    }
    // Kierroksen napit (päätös 184, 24.12. Pekka): Seuraava vihreä lasi, Ohita huurrelasi; kupla lasikorttina, korostus valovanteena
    await page.waitForTimeout(400); await page.evaluate(async () => { if(!intro.active) await introStart(); }); await page.waitForTimeout(900);
    const card = await page.evaluate(() => ({f: getComputedStyle($('introBubble')).backdropFilter, r: getComputedStyle($('introBubble')).borderRadius, rim: getComputedStyle($('introHole'), '::after').backgroundImage}));
    if(!/blur/.test(card.f) || card.r !== '24px' || !/conic/.test(card.rim)) fail('opastuksen lasikortti ' + JSON.stringify(card));
    for(const [sel, k] of [['#introNext', 'pri'], ['#introSkip', 'sec']]){
      if(await page.evaluate(s => document.querySelector(s).dataset.lg, sel) !== k) fail(sel + ' ei lasinappi');
      r = await hold(sel, 'kierros-' + k + '-painettu');
      if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail(sel + ' ' + JSON.stringify(r));
      await page.waitForTimeout(700);
    }
    if(await page.evaluate(() => intro.active)) fail('Ohita ei lopettanut kierrosta');
    await page.waitForTimeout(400); await page.evaluate(() => { if(!$('introTour').hidden) $('introSkip').click(); }); await page.waitForTimeout(400);
    await page.evaluate(() => openProSheet('cloudLayers')); await page.waitForTimeout(600);
    if(await page.evaluate(() => !$('proSheetTry').offsetParent)) console.log('lasinapit: Pro-ikkunan nappi piilossa, ei testattu');
    else {
      if(await page.evaluate(() => $('proSheetTry').dataset.lg) !== 'pri') fail('Pro-nappi ei lasinappi');
      r = await hold('#proSheetTry', 'pro-painettu');
      if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail('Pro ' + JSON.stringify(r));
    }
    // Tasovalikon pillerit (23.12. Pekka, B): valittu vihreä lasi, muut huurrelasi; linssi kasvaa +15 px napin omalla kulmasäteellä
    await page.evaluate(() => { try{ closeProSheet(); }catch(e){} document.querySelectorAll('#proSheet').forEach(e => e.hidden = true); });
    await page.waitForTimeout(400); await page.evaluate(() => $('menuBtn').click()); await page.waitForTimeout(900);
    await page.screenshot({path: page.__shot('tasot')});
    const pillBg = await page.evaluate(() => { const e = document.querySelector('#lmMain .lm-pill.sel'); return e && getComputedStyle(e).backgroundImage; });
    if(!pillBg || !/gradient/.test(pillBg)) fail('valittu pilleri ei lasia ' + pillBg);
    for(const [sel, name] of [['#lmMain .lm-pills.grid .lm-pill:not(.sel):not(.dim)', 'pilleri-painettu'], ['#lmMain .lm-pill.sel', 'pilleri-valittu-painettu']]){
      if(!await page.evaluate(s => !!document.querySelector(s)?.dataset.lg, sel)){ fail(name + ': ei lasinappi'); }
      r = await hold(sel, name);
      if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail(name + ' ' + JSON.stringify(r));
      await page.waitForTimeout(500);
    }
    // säämallin pilleri (infoikkuna): huurrelasi, linssi kasvaa
    await page.evaluate(() => { closeMenu(); }); await page.waitForTimeout(500);
    await page.addStyleTag({content: '#dbgPanel{display:none!important}'});   // säätöpaneeli ulottuu alapalkin päälle (aikajanan tyylivalikko logon alla)
    await page.click('#infoBar'); await page.waitForTimeout(900);
    if(!await page.evaluate(() => { const e = [...document.querySelectorAll('#info .nt-pill')].find(e => e.offsetParent); if(e) e.setAttribute('data-lgtest', '1'); return !!e; }))
      console.log('lasinapit: säämallin pilleri piilossa, ei testattu');
    else {
      r = await hold('[data-lgtest]', 'saamalli-painettu');
      if(!r.lb || Math.abs(r.lb.w - (r.b[2] + 15)) > 2) fail('säämallin pilleri ' + JSON.stringify(r));
    }
  },
  // Kaikki kamerat, toistonapin lasi (23.12. Pekka: osassa napeista linssissä siirtynyt neliö): linssi koko näytön
  // kerroksessa ruudukon ulkopuolella, keskellä kolmiota myös vierityksen jälkeen, rajattu vieritysalueeseen.
  // Alapalkki lasina (päätös 181 täydennys 6): levossa läpikuultava, painettuna linssi palkin kohdalla, napautus avaa infoikkunan
  'lasi-alapalkki': async page => {
    const fail = m => { throw new Error('lasi-alapalkki: ' + m); };
    await page.addStyleTag({content: '#dbgPanel{display:none!important}'});   // säätöpaneeli ulottuu alapalkin päälle
    await page.evaluate(() => map.jumpTo({center: [24.8, 67.6], zoom: 5}));
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); }); await page.waitForTimeout(1500);
    const rest = await page.evaluate(() => { const p = document.querySelector('.ib-pill'), c = getComputedStyle(p), r = p.getBoundingClientRect(); return {bg: c.backgroundColor, x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height, tap: $('infoBar').getBoundingClientRect().height}; });
    await page.screenshot({path: page.__shot ? page.__shot('levossa') : undefined}).catch(() => {});
    if(!/0\.8\)/.test(rest.bg)) fail('lepotila ' + JSON.stringify(rest));
    // Joka ruudulla näkyy joko napin oma ulkoasu tai linssi (Pekan video 25.12.: palkki katosi 2–3 ruuduksi painalluksen alussa)
    const watch = () => page.evaluate(() => { const w = window.__lgw = {n: 0, blank: 0, lens: 0, on: true}; const f = () => { if(!w.on) return; w.n++;
      const L = document.querySelector('.lg-fablayer .lg-lens'), seen = !!L && getComputedStyle(L).opacity === '1' && /inset/.test(L.style.clipPath); if(seen) w.lens++;
      const gone = [[$('infoBar'), document.querySelector('.ib-pill')], [$('cloudsBtn'), document.querySelector('#cloudsBtn > svg')]].some(([b, i]) => b.classList.contains('lg-pressed') || i.style.visibility === 'hidden');
      if(gone && !seen) w.blank++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const checkWatch = async name => { const w = await page.evaluate(() => { window.__lgw.on = false; return window.__lgw; }); console.log('  ' + name + ':', JSON.stringify(w)); if(w.blank || !w.lens) fail(name + ' katoaa painettaessa ' + JSON.stringify(w)); };
    await page.locator('#cloudsBtn').scrollIntoViewIfNeeded(); await watch(); await page.click('#cloudsBtn'); await page.waitForTimeout(1200); await checkWatch('pikanappi');
    await page.click('#cloudsBtn'); await page.waitForTimeout(1200);
    await watch(); await page.mouse.move(rest.x, rest.y); await page.mouse.down(); await page.waitForTimeout(700);
    const r = await page.evaluate(() => { const L = document.querySelector('.lg-fablayer .lg-lens'); if(!L) return {err: window.__lgErr}; const q = L.getBoundingClientRect(); return {x: q.left + q.width / 2, y: q.top + q.height / 2, op: getComputedStyle(L).opacity, fs: ['fontSize', 'fontWeight', 'fontFamily'].every(q => getComputedStyle(L.querySelector('.ib-pill'))[q] === getComputedStyle(document.querySelector('#infoBar .ib-pill'))[q]) && L.querySelector('.ib-pill').scrollWidth <= L.querySelector('.ib-pill').clientWidth + 1, txt: L.querySelector('.ib-pill').textContent.trim(), org: document.querySelector('#infoBar .ib-pill').textContent.trim()}; });
    await page.screenshot({path: page.__shot ? page.__shot('painettu') : undefined}).catch(() => {});
    await page.mouse.up(); await page.waitForTimeout(900);
    if(r.x == null || Math.abs(r.x - rest.x) > 1 || Math.abs(r.y - rest.y) > 1 || +r.op !== 1 || !r.fs || r.txt !== r.org) fail('linssi ' + JSON.stringify({r, rest}));
    await checkWatch('alapalkki');
    const end = await page.evaluate(() => ({open: state.infoOpen, left: !!document.querySelector('.lg-fablayer'), vis: document.querySelector('.ib-pill').style.visibility}));
    if(!end.open || end.left || end.vis) fail('lopputila ' + JSON.stringify(end));
    await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(500);
  },
  // Kaikki kamerat -ikkunan X painettuna (Pekan kuva ja video 25.12.): linssissä ei suotimia, clip-pathia eikä maskia, jotka iPhonella
  // piirtyivät neliönä (siirtynyt neliö, sitten musta neliö linssin kasvaessa ja kutistuessa); myös ikkunaa vedettäessä
  'lasi-kamera-x': async page => {
    const fail = m => { throw new Error('lasi-kamera-x: ' + m); };
    await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(1200);
    const b = await page.locator('#cameraGridClose').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(250);
    // Kasvu voi olla hitaalla koneella kesken 250 ms:n kohdalla: odotetaan täyttä kokoa (enintään 1,5 s), raja 56 px tarkistetaan alla
    await page.waitForFunction(() => { const e = document.querySelector('#cameraGridClose .lg-lens > *'); return e && Math.abs(e.getBoundingClientRect().width - 56) <= 1; }, null, {timeout: 1500}).catch(() => {});
    const r = await page.evaluate(() => { const L = document.querySelector('#cameraGridClose .lg-lens'); if(!L) return null; const q = L.getBoundingClientRect();
      return {cx: q.left + q.width / 2, cy: q.top + q.height / 2, w: L.firstElementChild.getBoundingClientRect().width}; });
    await page.screenshot({path: page.__shot ? page.__shot('painettu') : undefined}).catch(() => {});
    // Veto alas joka ruudulla tarkistettuna (linssi kutistuu vedon aikana)
    const bad = page.evaluate(async () => {
      const out = new Set(), t0 = performance.now(); let n = 0;
      while(performance.now() - t0 < 900){ const L = document.querySelector('#cameraGridClose .lg-lens');
        if(L){ n++; for(const e of [L, ...L.querySelectorAll('*')]){ const s = getComputedStyle(e); for(const q of ['filter', 'backdropFilter', 'clipPath', 'maskImage']) if(s[q] && s[q] !== 'none') out.add(q); } }
        await new Promise(f => requestAnimationFrame(f)); }
      return {n, out: [...out], left: !!document.querySelector('#cameraGridClose .lg-lens')}; });
    for(let i = 1; i <= 8; i++){ await page.mouse.move(x - i, y + i * 6); await page.waitForTimeout(16); }
    await page.mouse.up(); const v = await bad;
    if(!r) fail('ei linssiä');
    if(Math.abs(r.cx - x) > 1 || Math.abs(r.cy - y) > 1) fail('linssi ei napin kohdalla ' + JSON.stringify(r));
    if(Math.abs(r.w - 56) > 1) fail('linssin koko ' + r.w);
    if(!v.n || v.out.length || v.left) fail('linssi vedossa ' + JSON.stringify(v));
  },
  // Androidin napautuskorostus (25.12. Pekka: neliö pidetyn napin alueella): ilman estoa Chrome/WebView piirtää napin
  // suorakulmioon rgba(51,181,229,.4). Headless ei piirrä sitä -> tarkistetaan lasketut tyylit KAIKISTA elementeistä.
  'napautuskorostus': async page => {
    const audit = () => page.evaluate(() => [...document.body.querySelectorAll('*')].filter(e => getComputedStyle(e).webkitTapHighlightColor !== 'rgba(0, 0, 0, 0)').map(e => e.id || e.getAttribute('class') || e.tagName));
    let bad = await audit(); if(bad.length) throw new Error('napautuskorostus: ' + bad.length + ' elementtiä: ' + bad.slice(0, 20).join(', '));
    // Kosketuksella avattu ikkuna ei saa näyttää näppäimistökohdistuksen suorakulmiota
    await page.evaluate(() => { const p = document.querySelector('.dbg-panel,#dbgPanel'); if(p) p.style.display = 'none'; });
    for(const id of ['infoBar', 'menuBtn']){
      const b = await page.locator('#' + id).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(900);
      const f = await page.evaluate(() => { const e = document.activeElement; return e && e !== document.body && e.matches(':focus-visible') ? e.id || e.className : ''; });
      if(f) throw new Error('napautuskorostus: kohdistuskehys kosketuksesta: ' + id + ' -> ' + f);
      await page.evaluate(() => { setInfoOpen(false); closeMenu(); }); await page.waitForTimeout(600);
    }
    if(process.env.LG_GLASS){   // PRO-merkki ei saa siirtyä pillerin painalluksessa
      await page.evaluate(() => openMenu('layerMenu')); await page.waitForTimeout(900);
      const pos = () => page.evaluate(() => { const e = document.querySelector('.lm-pill:not(.sel) > .pro-b'); if(!e) return null; const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, a.left, a.top, e.parentElement.classList.contains('lg-pressed')]; });
      const p0 = await pos(); if(!p0) throw new Error('napautuskorostus: ei PRO-merkkiä');
      await page.mouse.move(p0[0], p0[1]); await page.mouse.down(); await page.waitForTimeout(300); const p1 = await pos(); await page.mouse.move(5, 5); await page.mouse.up(); await page.waitForTimeout(500);
      if(!p1[4] || Math.hypot(p1[2] - p0[2], p1[3] - p0[3]) > 1) throw new Error('napautuskorostus: PRO-merkki siirtyi ' + JSON.stringify([p0, p1]));
    }
    bad = await audit(); if(bad.length) throw new Error('napautuskorostus (avattu): ' + bad.join(', '));
    console.log('napautuskorostus: OK');
  },
  'lasi-kamera-play': async page => {
    const fail = m => { throw new Error('lasi-kamera-play: ' + m); };
    await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(1200);
    const n = await page.evaluate(() => document.querySelectorAll('#cameraGrid .rv-cam-live[data-lg="play"]').length);
    if(!n) { console.log('lasi-kamera-play: ei videokameraa ruudukossa, ei testattu'); return; }
    await page.evaluate(() => [...document.querySelectorAll('#cameraGrid .rv-cam-live[data-lg="play"]')].pop().scrollIntoView({block: 'center'})); await page.waitForTimeout(300);
    const pt = await page.evaluate(() => { const t = [...document.querySelectorAll('#cameraGrid .rv-cam-live[data-lg="play"]')].pop(); const r = t.querySelector('.rv-cam-live-cta svg').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.move(pt[0], pt[1]); await page.mouse.down(); await page.waitForTimeout(250);
    const r = await page.evaluate(pt => { const L = [...document.querySelectorAll('.lg-fablayer .lg-lens')].pop(); if(!L || !document.querySelector('.rv-cam-live.lg-pressed')) return {inTile: !!document.querySelector('.rv-cam-live .lg-lens'), err: window.__lgErr, hit: document.elementFromPoint(pt[0], pt[1]) ? document.elementFromPoint(pt[0], pt[1]).className : null};
      const a = L.getBoundingClientRect(), b = document.querySelector('#cameraGrid').closest('.rv-modal-body').getBoundingClientRect();
      return {cx: a.left + a.width / 2, cy: a.top + a.height / 2, clip: L.parentElement.style.clipPath, bt: b.top, z: getComputedStyle(L.parentElement).zIndex}; }, pt);
    await page.screenshot({path: page.__shot ? page.__shot('painettu') : undefined}).catch(() => {});
    await page.mouse.up(); await page.waitForTimeout(500);
    if(r.cx == null) fail('linssi ei koko näytön kerroksessa ' + JSON.stringify(r));
    if(Math.abs(r.cx - pt[0]) > 1 || Math.abs(r.cy - pt[1]) > 1) fail('linssi ei kolmion kohdalla ' + JSON.stringify({r, pt}));
    if(!/inset/.test(r.clip) || +r.z <= 40) fail('kerros ' + JSON.stringify(r));
    await page.waitForTimeout(400);
    if(await page.evaluate(() => !!document.querySelector('.rv-cam-live.lg-pressed') || [...document.querySelectorAll('.lg-fablayer')].some(l => l.style.zIndex === '41'))) fail('kerros jäi');
    // Lista liikkuu painalluksen aikana (24.12. Pekan video): linssi pysyy napin kohdalla ja poistuu vierityksen vietyä kosketuksen
    const sc = await page.evaluate(async () => {
      const raf = () => new Promise(f => requestAnimationFrame(f)), body = document.querySelector('#cameraGrid').closest('.rv-modal-body');
      const t = [...document.querySelectorAll('#cameraGrid .rv-cam-live[data-lg="play"]')].pop(), svg = t.querySelector('.rv-cam-live-cta svg');
      const mid = e => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; };
      const p0 = mid(svg), ev = n => t.dispatchEvent(new PointerEvent(n, {bubbles: true, pointerId: 9, clientX: p0[0], clientY: p0[1]}));
      ev('pointerdown'); for(let i = 0; i < 12; i++) await raf();
      const dir = body.scrollTop > 60 ? -1 : 1; let max = 0;
      const step = async () => { body.scrollTop += dir * 8; await raf(); await raf(); const L = [...document.querySelectorAll('.lg-fablayer .lg-lens')].pop(); if(!L) return; const a = mid(L), b = mid(svg); max = Math.max(max, Math.hypot(a[0] - b[0], a[1] - b[1])); };
      for(let i = 0; i < 6; i++) await step();
      const moved = Math.abs(mid(svg)[1] - p0[1]); ev('pointercancel'); ev('lostpointercapture');
      await step(); await new Promise(f => setTimeout(f, 400));
      return {max, moved, left: !!document.querySelector('.rv-cam-live.lg-pressed')};
    });
    if(sc.moved < 30) fail('lista ei vierinyt ' + JSON.stringify(sc));
    if(sc.max > 1 || sc.left) fail('linssi ei seuraa vieritystä ' + JSON.stringify(sc));
    r.scroll = sc;
    console.log('lasi-kamera-play: OK ' + JSON.stringify(r));
  },
  'paikka-kuvake-seg': async page => {
    const fail = m => { throw new Error('paikka-kuvake-seg: ' + m); };
    await page.evaluate(() => { localStorage.removeItem('rv-places'); map.jumpTo({center: [25.7, 66.5], zoom: 7}); });
    await page.evaluate(() => openPlaceSave(66.5, 25.7)); await page.waitForTimeout(400);
    if(!await page.evaluate(() => $('placeDlgIcons').classList.contains('seg'))) fail('ei segmentti');
    const pill = () => page.evaluate(() => {
      const ind = document.querySelector('#placeDlgIcons .seg-ind'), sel = document.querySelector('#placeDlgIcons [aria-checked="true"]');
      if(!ind || ind.hidden) return null;
      const a = ind.getBoundingClientRect(), b = sel.getBoundingClientRect();
      return {d: Math.abs((a.left + a.width / 2) - (b.left + b.width / 2)), w: a.width, bw: b.width, n: document.querySelectorAll('#placeDlgIcons .seg-ind').length};
    });
    let p = await pill(); if(!p || p.d > 1 || Math.abs(p.w - p.bw) > 1) fail('pilleri ei tähdessä ' + JSON.stringify(p));
    await page.click('#placeDlgIcons [data-icon="parking"]'); await page.waitForTimeout(700);
    p = await pill(); if(!p || p.d > 1) fail('pilleri ei P:ssä ' + JSON.stringify(p));
    await page.click('#placeDlgCancel'); await page.waitForTimeout(200);
    await page.evaluate(() => openPlaceSave(66.5, 25.7)); await page.waitForTimeout(400);
    p = await pill(); if(!p || p.n !== 1 || p.d > 1) fail('uudelleenavaus ' + JSON.stringify(p));
    await page.click('#placeDlgIcons [data-icon="fire"]'); await page.waitForTimeout(700);
    await page.fill('#placeDlgInput', 'Nuotiopaikka');
    console.log('paikka-kuvake-seg: OK');
  },
  // Kartta ja lista neljällä kuvakkeella (kuvaa varten).
  'paikka-kuvake-kartta': async page => {
    await page.evaluate(() => {
      const l = [['star', 'Kotiranta', 66.62, 25.55], ['fire', 'Nuotiopaikka', 66.48, 25.95], ['parking', 'Parkkipaikka', 66.55, 26.2]]
        .map(([icon, name, lat, lon], i) => ({id: 'k' + i, name, lat, lon, icon, createdAt: 1, updatedAt: 1}));
      localStorage.setItem('rv-places', JSON.stringify({v: 1, places: l}));
    });
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000});
    await page.evaluate(() => map.jumpTo({center: [25.8, 66.5], zoom: 8.3})); await page.waitForTimeout(1800);
  },
  'paikka-kuvake-lista': async page => {
    await page.evaluate(() => {
      const l = [['star', 'Kotiranta', 66.62, 25.55], ['fire', 'Nuotiopaikka', 66.48, 25.95], ['parking', 'Parkkipaikka', 66.55, 26.2]]
        .map(([icon, name, lat, lon], i) => ({id: 'k' + i, name, lat, lon, icon, createdAt: 1, updatedAt: 1}));
      localStorage.setItem('rv-places', JSON.stringify({v: 1, places: l}));
    });
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000});
    await page.waitForTimeout(1000); await page.evaluate(() => openPlacesView()); await page.waitForTimeout(700);
  },
  // Omat paikat sovelluksessa (2026-10-27): tallennus Preferencesiin, ei localStorageen;
  // vanhat localStorage-paikat siirtyvät ensimmäisellä käynnistyksellä.
  // Lippu ei jää nappisarakkeen alle (2026-10-27): piste oikeassa reunassa pilvinapin korkeudella.
  'lippu-reuna': async page => {
    await page.waitForTimeout(800);
    const b = await page.locator('#cloudsBtn').boundingBox(), vw = page.viewportSize().width;
    await page.mouse.click(b.x - 20, b.y + b.height / 2); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => { const f = state.flagEl.getBoundingClientRect(); let l = 1e9;
      for(const id of ['menuBtn', ...BTN_STACK.map(x => x.id)]){ const e = document.getElementById(id); const q = e && e.getBoundingClientRect(); if(q && q.width) l = Math.min(l, q.left); }
      const h = document.querySelector('header').getBoundingClientRect();
      return {flagRight: f.right, flagLeft: f.left, flagTop: f.top, btnLeft: l, headBottom: h.bottom, headRight: h.right}; });
    const underHead = r.flagLeft < r.headRight && r.flagTop < r.headBottom + 7;
    if(!(r.btnLeft < vw && r.flagRight <= r.btnLeft - 7 && r.flagLeft >= 0 && !underHead)) throw new Error('lippu-reuna: ' + JSON.stringify(r));
  },
  'paikat-natiivi': async page => {
    const fail = m => { throw new Error('paikat-natiivi: ' + m); };
    if(!await page.evaluate(() => PLACES_STORE.native)) fail('PLACES_STORE ei natiivi');
    await page.evaluate(() => { localStorage.removeItem('cap-pref:rv-places');
      localStorage.setItem('rv-places', JSON.stringify({v: 1, places: [{id: 'a', name: 'Vanha', lat: 66, lon: 25, createdAt: 1, updatedAt: 1}]})); });
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000}); await page.waitForTimeout(1500);
    let st = await page.evaluate(() => ({n: places.list.length, pref: localStorage.getItem('cap-pref:rv-places')}));
    if(st.n !== 1 || !st.pref || !st.pref.includes('Vanha')) fail('siirto: ' + JSON.stringify(st));
    await page.evaluate(() => localStorage.removeItem('rv-places'));
    await page.evaluate(() => openPlaceSave(64, 27)); await page.waitForTimeout(300);
    await page.fill('#placeDlgInput', 'Uusi'); await page.click('#placeDlgOk'); await page.waitForTimeout(400);
    st = await page.evaluate(() => ({pref: JSON.parse(localStorage.getItem('cap-pref:rv-places')), ls: localStorage.getItem('rv-places')}));
    if(st.pref.places.length !== 2 || st.ls !== null) fail('tallennus: ' + JSON.stringify(st));
    await page.reload(); await page.waitForFunction(() => window.map && map.loaded && map.loaded(), null, {timeout: 20000}); await page.waitForTimeout(1500);
    if(await page.evaluate(() => places.list.map(p => p.name).join(',')) !== 'Vanha,Uusi') fail('ei säilynyt');
    await page.evaluate(() => openPlacesView()); await page.waitForTimeout(500);
  },
  'sumu-valikko':   async page => { await model(page, 'harmonie'); await cloudsOn(page); await openLayers(page);
    await lmClick(page, 'cloud', 'fog'); await page.waitForTimeout(1200); },
  'sumu':           async page => { await fogView(page); },
  'sumu-ecmwf':     async page => { await cloudsOn(page); await openLayers(page); },
  // Satelliittitaso (KOKEILU 2026-10-25): valikko ja kartta (infrapuna / pilvimaski), animaatio pysäytetty uusimpaan.
  'sat-valikko':    async page => { await openLayers(page); await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); setCloudLayer('sat'); }); await page.waitForTimeout(2500); },
  'sat-ir':         async page => { await satView(page); },
  // Satelliittitila (2026-10-31): aikajana, ajankohta ja mallivalinta piiloon, kuvan aika aikajanan paikalla,
  // ei mallin aluerajaa; takaisin Pilviin -> aikajana samassa paikassa kuin ennen.
  'sat-tila':       async page => {
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); setCloudLayer('total'); });
    const before = await page.evaluate(() => JSON.stringify(document.getElementById('timeline').getBoundingClientRect()));
    await satView(page);
    const r = await page.evaluate(() => {
      const vis = id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && !e.hidden; };
      const chip = document.getElementById('satChip').getBoundingClientRect(), row = document.getElementById('tlRow').getBoundingClientRect();
      const b = map.getSource('cloud-bounds') && map.getSource('cloud-bounds')._data;
      return {mode: document.body.classList.contains('sat-mode'), tl: vis('timeline'), lbl: vis('timeLbl'), model: vis('modelSrcBtn'), chip: vis('satChip'),
        chipTxt: document.getElementById('satTxt').textContent, chipBottom: chip.bottom, rowBottom: row.bottom, bounds: b ? b.features.length : -1};
    });
    if(!r.mode || r.tl || r.lbl || r.model || !r.chip || r.bounds !== 0 || Math.abs(r.chipBottom - r.rowBottom) > 1)
      throw new Error('sat-tila: ' + JSON.stringify(r));
    console.log('sat-tila: OK ' + r.chipTxt);
    await page.screenshot({path: process.env.SS_PATH_EXTRA || '/dev/null'}).catch(() => {});
    await page.evaluate(() => setCloudLayer('total')); await page.waitForTimeout(400);
    const after = await page.evaluate(() => JSON.stringify(document.getElementById('timeline').getBoundingClientRect()));
    const ok2 = await page.evaluate(() => !document.body.classList.contains('sat-mode') && getComputedStyle(document.getElementById('timeline')).display !== 'none' && document.getElementById('satChip').hidden);
    if(before !== after || !ok2) throw new Error('sat-tila: aikajana ei palannut ' + before + ' -> ' + after);
    console.log('sat-tila: aikajana palasi samaan kohtaan');
    await satView(page);
  },
  // Päätös 85 (vaihe 3, 2026-11-23): kauppaversio (data-native + data-testbuild) EI hae EUMETViewistä. Worker vastaa ->
  // kuva Workerilta; Worker pois -> viimeisin tallennettu kuva aikaleimoineen + lähdekohtainen ilmoitus (päätös 67, 30 min).
  'sat-kauppa-varapolku': async page => {
    SAT_WORKER = 'up';
    await satView(page);
    const t1 = await page.evaluate(() => satImg.frame && satImg.frame.time.toISOString());
    if(!t1) throw new Error('sat-kauppa-varapolku: Workerin kuva ei latautunut');
    SAT_WORKER = 'down';
    await page.evaluate(() => { satClearFrames(); satImg.latest = null; satLoad(); });
    await page.waitForFunction(() => !!satImg.frame || satImg.err, null, {timeout: 60000}).catch(() => {});
    const r = await page.evaluate(() => {
      const s = NET_SRC.sat, entries = s ? [...s.fails].map(([key, at]) => ({id: 'sat', key, at})) : [];
      return {time: satImg.frame && satImg.frame.time.toISOString(), err: satImg.err, chip: document.getElementById('satTxt').textContent,
        fails: entries.length, now: AuroraCore.netNoticeStale(entries, Date.now()).ids, later: AuroraCore.netNoticeStale(entries, Date.now() + 31 * 60e3).ids,
        msg: t('net.partial', {src: t('net.src.sat'), when: '...'})};
    });
    const direct = page.__requests.filter(u => u.includes('view.eumetsat.int'));
    if(r.time !== t1 || !r.fails || r.now.includes('sat') || !r.later.includes('sat') || direct.length)
      throw new Error('sat-kauppa-varapolku: ' + JSON.stringify({...r, t1, direct: direct.length}));
    console.log(`sat-kauppa-varapolku: OK, tallennettu kuva ${r.chip}; ilmoitus 30 min jälkeen: "${r.msg}"; EUMETView-hakuja 0`);
    SAT_WORKER = '';
  },
  // Ruksi kulman ympyrän keskellä (2026-10-31): X:n keskikohta --sheet-r (22 px) ikkunan ylä- ja oikeasta reunasta.
  'ruksi-kamera':   async page => { await kokeiluCams(page); await page.evaluate(() => openCameraCard('levi')); await page.waitForTimeout(600);
    await checkClose(page, '#cameraCard', '#cameraCardClose'); },
  'ruksi-kaavio':   async page => { await page.click('#infoBar'); await page.waitForTimeout(500); await page.evaluate(() => openSwChart('bz')); await page.waitForTimeout(600);
    await checkClose(page, '#info', '#scClose'); },
  'ruksi-selitys':  async page => { await page.click('#infoBar'); await page.waitForTimeout(500); await page.evaluate(() => openGlossary('idx')); await page.waitForTimeout(600);
    await checkClose(page, '#info', '#glClose'); },
  'ruksi-info':     async page => { await glassMap(page); await page.click('#infoBar'); await page.waitForTimeout(700);
    await checkClose(page, '#info', '#infoClose'); },
  'ruksi-tasot':    async page => { await glassMap(page); await page.click('#menuBtn'); await page.waitForTimeout(700);
    await checkClose(page, '#layerMenu', '#lmClose'); },
  'pro-ikkuna-kulma': async page => { await page.evaluate(() => { Features.setTestMode('free'); openProSheet('cloudLayers'); }); await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const b = document.getElementById('proSheet').getBoundingClientRect(); return {r: getComputedStyle(document.getElementById('proSheet')).borderRadius, right: innerWidth - b.right}; });
    console.log('pro-ikkuna-kulma: ' + JSON.stringify(r)); },
  // Koko Fennoskandia kerralla (pohjoisraja näkyviin).
  'sat-ir-laaja':   async page => { await satView(page); await page.evaluate(() => map.jumpTo({center: [22, 67], zoom: 3.2})); await page.waitForTimeout(1200); },
  // Kuvan alueen ulkopuoli viivoitettuna + lippu "Ei satelliittidataa tällä alueella".
  'sat-raja':       async page => { await satView(page); await page.evaluate(() => map.jumpTo({center: [0, 64], zoom: 3.6}));
                                     await page.evaluate(() => setPoint(63, -5)); await page.waitForTimeout(900); },
  // Puuttuva data (2026-10-25): Sumu valittuna, malliksi ECMWF -> valinta säilyy himmeänä, lippu "ei saatavilla".
  'sumu-valittu-ecmwf': async page => { await fogView(page); await model(page, 'ecmwf'); await page.waitForTimeout(1200);
    await page.evaluate(() => updateFlag()); await page.waitForTimeout(300); },
  'sumu-valittu-ecmwf-valikko': async page => { await fogView(page); await model(page, 'ecmwf'); await openLayers(page); },
  // 7 vrk (2026-10): lista ja yön 2 / yön 5 tuntinäkymä.
  'viikko-malli': async page => { await model(page, 'harmonie'); await openWeek(page); await page.evaluate(() => { $('info').classList.add('full'); renderWeek(); }); await page.waitForTimeout(500); },
  // Päätös 185: yhdistetty ennuste koko viikolle, mallien määrä prosentin alla (?debug = DEV_BUILD, muuten median puuttuu).
  'viikko-yhdistetty': async page => {
    const fail = m => { throw new Error('viikko-yhdistetty: ' + m); };
    await page.goto(BASE + 'index.html?debug&v111'); await page.waitForTimeout(3500);
    await page.evaluate(() => { setProTestMode('pro'); $('dbgPanel').style.display = 'none'; });
    await model(page, 'median'); await openWeek(page);
    const read = () => page.evaluate(() => [...document.querySelectorAll('#weekList .wk-row')].map(r => {
      const m = r.querySelector('.wk-src'), c = m && m.getBoundingClientRect(), v = r.querySelector('.wk-vis, .wk-ch');
      return {t: m ? [...m.children].map(x => x.textContent) : null, cl: r.querySelector('.wk-cl') && r.querySelector('.wk-cl').firstChild.textContent, left: c && c.left, h: r.getBoundingClientRect().height};
    }));
    const r = await read(), short = await page.evaluate(() => modelShort(CLOUD_MODELS.median));
    console.log('viikko-yhdistetty', JSON.stringify(r));
    if(r.length !== 7 || r.some(x => !x.t || x.t[0] !== short)) fail('kaikki 7 yötä eivät ole yhdistettyjä');
    if(!/5/.test(r[0].t[1]) || !/3/.test(r[6].t[1])) fail('mallien määrä ' + JSON.stringify([r[0].t, r[6].t]));
    // Vanha ruutu ilman med-kenttää ja muut mallit: ECMWF-jatko kuten ennen.
    await page.evaluate(() => { for(const T of week.tiles.values()) if(T.med){ T.medX = T.med; T.med = null; } renderWeek(); });
    const o = await read(), ec = await page.evaluate(() => modelShort(CLOUD_MODELS.ecmwf));
    if(await page.evaluate(() => $('weekList').querySelectorAll('.wk-row')[5].querySelector('.wk-src').textContent) !== ec) fail('ilman med-kenttää ei ECMWF: ' + JSON.stringify(o[5]));
    await page.evaluate(() => { for(const T of week.tiles.values()) if(T.medX) T.med = T.medX; renderWeek(); });
    await page.waitForTimeout(300);
  },
  // Päätös 186: valittu malli jatkuu niin pitkälle kuin se ulottuu, loput ECMWF; V111 pois = kuten ennen.
  'viikko-mallit': async page => {
    const fail = m => { throw new Error('viikko-mallit: ' + m); };
    const read = () => page.evaluate(() => [...document.querySelectorAll('#weekList .wk-row')].map(r => { const m = r.querySelector('.wk-src');
      return m ? (m.children.length ? [...m.children].map(x => x.textContent).join('+') : m.textContent) : null; }));
    await page.goto(BASE + 'index.html?debug&v111'); await page.waitForTimeout(3500);
    await page.evaluate(() => { setProTestMode('pro'); $('dbgPanel').style.display = 'none'; });
    const res = {}, sh = await page.evaluate(() => Object.fromEntries(Object.values(CLOUD_MODELS).map(m => [m.id, modelShort(m)])));
    await openWeek(page);
    for(const id of ['harmonie', 'icon_eu', 'edited', 'gfs']){
      await model(page, id); await page.evaluate(() => renderWeek()); await page.waitForTimeout(600); res[id] = await read();
    }
    console.log('viikko-mallit', JSON.stringify(res));
    // IL:n testidata loppuu +30 h (oikea karttataso +54 h), ruudun jatko alkaa +36 h -> yö 2 on testissä osin ECMWF.
    for(const id of ['gfs', 'edited']) if(res[id].length !== 7 || res[id].some((x, k) => x !== sh[id] && !(id === 'edited' && k === 1))) fail(id + ' ei jatku koko viikkoa: ' + sh[id] + JSON.stringify(res));
    if(res.icon_eu[3] !== sh.icon_eu || res.icon_eu[6] !== sh.ecmwf) fail('ICON-EU:n jatko');
    if(res.harmonie[6] !== sh.ecmwf) fail('HARMONIEn jälkeen ei ECMWF');
    await page.evaluate(() => { V111.onX = V111.on; V111.on = () => false; renderWeek(); });
    const off = await read();
    if(off[6] !== sh.ecmwf) fail('V111 pois: ' + JSON.stringify(off));
    await page.evaluate(() => { V111.on = V111.onX; renderWeek(); });
    await page.waitForTimeout(300);
  },
  // Päätös 187: mallin vaihto lukee Tänä yönä / 7 vrk -tunnit yhdestä aluetiedostosta, tulos sama kuin askeltiedostoista;
  // paluu edelliseen malliin heti muistista; viallinen aluetiedosto -> askeltiedostot. --data=<kansio>: oikea data ja
  // NET_SIM=1: yhteinen kaista 10 Mbit/s + 80 ms viive (gzip-koot) -> vaihdon kesto vanhalla ja uudella tavalla.
  'mallinvaihto': async page => {
    const fail = m => { throw new Error('mallinvaihto: ' + m); }, DIR = args.data && String(args.data), seen = [], SIZE = 10;
    let bad = false, noTiles = false, free = 0;
    const {gzipSync} = await import('node:zlib');
    await page.route(/\/data\/(clouds|e7d)-/, async route => {
      const f = new URL(route.request().url()).pathname.split('/').pop();
      let body = null; const tm = f.match(/^clouds-(\w+?)-tile-(\d+)-(\d+)\.json$/), me = /^clouds-\w+?-meta\.json$/.test(f);
      if(DIR){ const q = path.join(DIR, f); if(fs.existsSync(q)) body = fs.readFileSync(q, 'utf8'); }
      else if(tm) body = JSON.stringify(fx.cloudsTile(clouds, SIZE, +tm[2], +tm[3]));
      else if(me && !/edited/.test(f)) body = JSON.stringify({...fx.cloudsMetaLayers(clouds), tiles: {lat: SIZE, lon: SIZE}});
      seen.push(f);
      if(body && me && noTiles) body = JSON.stringify({...JSON.parse(body), tiles: undefined});
      if(tm && bad) return route.fulfill({body: '{"t0":1}', contentType: 'application/json'});
      if(!body) return route.fallback();
      if(process.env.NET_SIM){
        const now = Date.now(), ms = gzipSync(body).length / 1250;   // 10 Mbit/s
        free = Math.max(free, now + 80) + ms; await new Promise(r => setTimeout(r, free - now));
      }
      return route.fulfill({body, contentType: 'application/json'});
    });
    const POS = [65.01, 25.47], MODELS = DIR ? ['icon_eu', 'harmonie', 'gfs', 'edited', 'median'] : ['gfs', 'harmonie', 'icon_eu'];
    const start = async tiles => {
      noTiles = !tiles;
      await page.goto(BASE + 'index.html?debug&v111&x=' + tiles); await page.waitForTimeout(3500);
      await page.evaluate(async () => { for(const k of await caches.keys()) await caches.delete(k); setProTestMode('pro'); $('dbgPanel').style.display = 'none'; });
      await openWeek(page); await page.evaluate(p => setPoint(...p), POS); await page.waitForTimeout(1500);
    };
    // Vaihto ja odotus, kunnes jokaisella yöllä on tulos.
    const sw = async id => {
      seen.length = 0;
      const r = await page.evaluate(async id => {
        const t = performance.now(); switchCloudModel(id);
        for(;;){ const n = week.nights || [];
          if(state.cloudModel === id && state.cloudGrid && n.length === 7 && n.every(x => x.kind !== 'ok' || !x.loading) && n.some(x => x.kind === 'ok' && x.srcs.includes(id))) break;
          if(performance.now() - t > 60000) throw new Error('ei valmistunut ' + id);
          await new Promise(requestAnimationFrame); }
        return {ms: Math.round(performance.now() - t), hours: week.nights.map(n => (n.hours || []).map(h => h.cloud ? h.cloud.src + h.cloud.pct : null))};
      }, id);
      await page.waitForTimeout(600);
      return {...r, steps: seen.filter(f => /-step\d/.test(f)).length, tiles: seen.filter(f => /-tile-/.test(f)).length};
    };
    const res = {};
    for(const tiles of [0, 1]){
      await start(tiles); if(await page.evaluate(() => state.cloudModel) !== 'ecmwf') await sw('ecmwf');   // lähtömalli
      for(const id of MODELS) (res[id] ||= []).push(await sw(id));
      await sw('ecmwf');   // tallennettu malli seuraavaan käynnistykseen: mitattavia ei ladata valmiiksi
    }
    for(const [id, [a, b]] of Object.entries(res)){
      console.log('mallinvaihto', id, 'ennen', a.ms, 'ms /', a.steps, 'askelta; nyt', b.ms, 'ms /', b.steps, 'askelta +', b.tiles, 'alue');
      if(JSON.stringify(a.hours) !== JSON.stringify(b.hours)) fail(id + ' eri tulos aluetiedostosta:\n' + JSON.stringify(a.hours) + '\n' + JSON.stringify(b.hours));
      if(b.tiles !== 1 || b.steps > 3) fail(id + ': askeltiedostoja ladattiin yhä ' + b.steps + ', aluetiedostoja ' + b.tiles);
    }
    const ids = Object.keys(res), last = ids[ids.length - 1], back = await sw(last);   // edellinen ennen ECMWF:ää
    console.log('mallinvaihto paluu', last, back.ms, 'ms /', seen.join(' '));
    if(back.steps || back.tiles || JSON.stringify(back.hours) !== JSON.stringify(res[last][1].hours)) fail('paluu edelliseen malliin');
    if(!DIR){   // viallinen aluetiedosto -> askeltiedostot, sama tulos
      await start(1); bad = true;
      const id = ids[0], r = await sw(id);
      if(r.steps < 5 || JSON.stringify(r.hours) !== JSON.stringify(res[id][0].hours)) fail('varapolku: ' + r.steps + ' askelta');
      await page.evaluate(() => { V111.on = () => false; }); bad = false;
      const o = await sw('harmonie'); if(o.tiles) fail('V111 pois: aluetiedosto ladattiin');
    }
  },
  'viikko-malli-vaihtuu':     async page => { await model(page, 'harmonie'); await openWeek(page); await page.evaluate(() => { $('info').classList.add('full'); week.nights[1].e7dShare = 0.4; $('weekList').querySelector('.wk-row[data-k="1"] .wk-cl small').outerHTML = weekSrcMark(week.nights[1]); }); await page.waitForTimeout(300); },
  viikko:          async page => { await openWeek(page); },
  // Tänä yönä V2-kaavio (2026-10-24, selitteet kaavion vasemmassa reunassa).
  // Haptinen palaute (2026-10-27, simuloitu sovellus): naksahdus vain uuteen tuntiin siirryttäessä.
  // HTML-alaikkuna (2026-10-28, Android/verkko): puolikas, veto koko näytölle ja alas kiinni, infoikkuna poissulkeva.
  // Valitun pillerin napautus kytkee ryhmän pois / takaisin (2026-10-30).
  'pilleri-pois': async page => {
    const fail = m => { throw new Error('pilleri-pois: ' + m); };
    const pill = (act, v) => page.evaluate(([a, v]) => { const b = document.querySelector('#lmBody .lm-pill[data-act="' + a + '"][data-v="' + v + '"]'); b.click(); }, [act, v]);
    const st = () => page.evaluate(() => ({co: state.cloudsOn, cl: state.cloudLayer, wo: state.windOn, wl: state.windLevel,
      cloudOff: document.querySelector('#lmBody .lm-pill[data-act="cloud"]').closest('.lm-pills').classList.contains('off'),
      cloudSel: document.querySelector('#lmBody .lm-pill.sel[data-act="cloud"]').dataset.v,
      windOff: document.querySelector('#lmBody .lm-pill[data-act="wind"]').closest('.lm-pills').classList.contains('off')}));
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); if(!state.windOn) setWindOn(true); setCloudLayer('total'); updateActionStates(); });
    await page.click('#menuBtn'); await page.waitForTimeout(1100);
    let s = await st(); if(!s.co || s.cloudOff) fail('alku ' + JSON.stringify(s));
    await pill('cloud', 'total'); await page.waitForTimeout(300); s = await st();
    if(s.co || !s.cloudOff || s.cloudSel !== 'total') fail('valittu pilleri ei kytkenyt pois / valinta ei säilynyt ' + JSON.stringify(s));
    await page.screenshot({path: OUT + '/pilleri-pois-' + page.viewportSize().width + '.png'});
    await pill('cloud', 'total'); await page.waitForTimeout(300); s = await st();
    if(!s.co || s.cloudOff || s.cl !== 'total') fail('himmeä valittu ei kytkenyt takaisin ' + JSON.stringify(s));
    await pill('cloud', 'total'); await page.waitForTimeout(300);
    await pill('cloud', 'low'); await page.waitForTimeout(300); s = await st();
    if(!s.co || s.cl !== 'low') fail('muu pilleri ei kytkenyt päälle + vaihtanut ' + JSON.stringify(s));
    await pill('wind', 'surface'); await page.waitForTimeout(300); s = await st();
    if(s.wo || !s.windOff || s.wl !== 'surface') fail('tuulen valittu pilleri ei kytkenyt pois ' + JSON.stringify(s));
    await pill('wind', 'surface'); await page.waitForTimeout(300); s = await st();
    if(!s.wo || s.windOff) fail('tuuli ei palannut ' + JSON.stringify(s));
    if(!(await page.evaluate(() => $('cloudsBtn').classList.contains('on')))) fail('pikapalkin pilvinappi ei synkassa');
    console.log('pilleri-pois: OK');
  },
  // Lasi-ikkunat (2026-10-30): revontulet + pilvet päällä kartalla, infoikkuna ja tasovalikko puoli-/täyskorkeudella.
  // 2026-10-31: ikkunat avautuvat täyteen korkeuteen; puolikas = .full pois.
  'lasi-info-puoli': async page => { await glassMap(page); await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.remove('full')); await page.waitForTimeout(700); },
  'lasi-info-koko':  async page => { await glassMap(page); await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.click('#tabBtnNight'); await page.waitForTimeout(900); },
  'lasi-tasot-puoli': async page => { await glassMap(page); await page.click('#menuBtn'); await page.waitForTimeout(500);
    await page.evaluate(() => $('layerMenu').classList.remove('full')); await page.waitForTimeout(700); },
  'lasi-tasot-koko': async page => { await glassMap(page); await page.click('#menuBtn'); await page.waitForTimeout(900); },
  // Ikkunauudistus (2026-10-30, päätökset 8 ja 26): kolme ikkunatyyppiä puolikkaana ja täytenä; jokaisessa
  // tarkistetaan geometria (sheetGeom) ja X (checkClose: sama paikka, ei osu sisältöön).
  // Pillerit lasina: vertailukuva (23.12. Pekka), ei muuta sovellusta. Nykyinen / A lasipinta + vihreä reuna / B valittu vihreä lasi.
  'pillerit-malli': async page => {
    await glassMap(page); await openSheet(page, 'tasot', true);
    await page.evaluate(() => { if(!state.windOn) document.querySelector('#lmMain [data-act="wind"]')?.click(); }).catch(() => {});
    await page.waitForTimeout(500);
    const V = {
      A: `.lm-pill{background:linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.06))!important;border-color:transparent!important;
            box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 0 1px rgba(255,255,255,.10),0 2px 6px rgba(0,0,0,.25)!important;-webkit-backdrop-filter:blur(8px) brightness(1.1);backdrop-filter:blur(8px) brightness(1.1)}
          .lm-pill.sel{box-shadow:inset 0 0 0 2px #3DF2A0,inset 0 3px 0 rgba(255,255,255,.18),0 2px 6px rgba(0,0,0,.25)!important;background:linear-gradient(180deg,rgba(61,242,160,.20),rgba(61,242,160,.07))!important}`,
      B: `.lm-pill{background:linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.06))!important;border-color:transparent!important;
            box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 0 1px rgba(255,255,255,.10),0 2px 6px rgba(0,0,0,.25)!important}
          .lm-pill.sel{background:linear-gradient(180deg,#6af7b8,#3DF2A0 45%,#2fd88c)!important;color:#0B1630!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 2px 8px rgba(61,242,160,.35)!important}
          .lm-pill.sel svg{color:#0B1630}`,
    };
    const clip = await page.evaluate(() => { const a = document.querySelector('#lmMain .lm-pills.grid'), b = [...document.querySelectorAll('#lmMain .lm-pills')].pop();
      const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect(); return {x: 0, y: Math.round(r1.top - 70), width: innerWidth, height: Math.round(r2.bottom - r1.top + 86)}; });
    await page.screenshot({path: page.__shot('nyt'), clip});
    for(const k of ['A', 'B']){
      const h = await page.addStyleTag({content: V[k]});
      await page.screenshot({path: page.__shot(k), clip});
      // painettu: linssi kasvaa (kuten Ohita/Tallenna), simuloitu pillerin kasvulla
      await page.evaluate(() => { const e = document.querySelectorAll('#lmMain .lm-pills.grid .lm-pill')[1]; e.style.transform = 'scale(1.07)'; e.style.zIndex = 2;
        e.style.filter = 'brightness(1.25)'; });
      await page.screenshot({path: page.__shot(k + '-painettu'), clip});
      await page.evaluate(h => { h.remove(); const e = document.querySelectorAll('#lmMain .lm-pills.grid .lm-pill')[1]; e.style.transform = e.style.zIndex = e.style.filter = ''; }, h);
    }
  },
  'ikkuna-tasot-koko':  async page => { await glassMap(page); await openSheet(page, 'tasot', true); },
  'ikkuna-nyt-puoli':   async page => { await glassMap(page); await openSheet(page, 'info', false); },
  'ikkuna-nyt-koko':    async page => { await glassMap(page); await openSheet(page, 'info', true); },
  'ikkuna-yo-puoli':    async page => { await glassMap(page); await openSheet(page, 'info', false, '#tabBtnNight'); },
  'ikkuna-yo-koko':     async page => { await glassMap(page); await openSheet(page, 'info', true, '#tabBtnNight'); },
  'ikkuna-viikko-puoli': async page => { await glassMap(page); await openSheet(page, 'info', false, '#tabBtn7d'); },
  'ikkuna-viikko-koko': async page => { await glassMap(page); await openSheet(page, 'info', true, '#tabBtn7d'); },
  // Otsikkorivi samalla korkeudella kaikilla välilehdillä (18.12.2026, Pekka): pilleri ja otsikko.
  'info-otsikko-tasaus': async page => { await glassMap(page); await openSheet(page, 'info', true);
    const pos = {};
    for(const tab of ['#tabBtnNight', '#tabBtn7d', '#tabBtnNow']){
      await page.evaluate(() => { document.querySelector('#info .is-body').scrollTop = 300; });   // vieritys ei saa siirtyä välilehdeltä toiselle
      await page.click(tab); await page.waitForTimeout(700);
      pos[tab] = await page.evaluate(() => {
        const pane = [...document.querySelectorAll('#info .tab-pane, #info [role=tabpanel]')].find(e => e.offsetParent);
        const pill = pane && [...pane.querySelectorAll('.nt-pill')].find(e => e.offsetParent);
        const best = pane && [...pane.querySelectorAll('.nt-best')].find(e => e.offsetParent);
        const r = e => { if(!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top*10)/10, Math.round(b.bottom*10)/10]; };
        return {pill: r(pill), title: r(best), titleText: best && best.textContent.slice(0, 30)};
      });
    }
    console.log('  otsikko-tasaus', JSON.stringify(pos));
    const v = Object.values(pos);
    if(v.some(p => !p.pill || !p.title)) throw new Error('otsikko-tasaus: pilleri tai otsikko puuttuu');
    for(const p of v) if(Math.abs(p.pill[0] - v[0].pill[0]) > 0.5 || Math.abs(p.title[0] - v[0].title[0]) > 0.5)
      throw new Error('otsikko-tasaus: eri korkeus ' + JSON.stringify(pos));
  },
  // Valittu kamera pisarana (päätös 178, ?v111): kärki kameran paikassa, pyöreä merkki piilossa, kortin yläpuolella,
  // vaihto toiseen kameraan, sulku palauttaa pyöreän merkin.
  'kamera-pisara': async page => { await kokeiluCams(page);
    const fail = m => { throw new Error('kamera-pisara: ' + m); };
    if(await page.evaluate(() => state.auroraOn)) await page.evaluate(() => toggleAurora());
    await page.evaluate(() => map.jumpTo({center: [25.5, 66.2], zoom: 5.6}));
    await page.waitForTimeout(900);
    const look = () => page.evaluate(() => { const pins = document.querySelectorAll('.rv-cam-pin');
      if(!pins.length) return {n: 0, sel: state.cameras.filter(c => map.getFeatureState({source: 'cameras', id: c.id}).sel).map(c => c.id)};
      const c = state.cameras.find(x => x.id === state.openCameraId), q = map.project([c.lon, c.lat]), r = pins[0].getBoundingClientRect();
      return {n: pins.length, id: c.id, dx: r.left + r.width / 2 - q.x, dy: r.bottom - q.y, top: r.top, bottom: r.bottom, card: $('cameraCard').getBoundingClientRect().top,
        head: document.querySelector('header').getBoundingClientRect().bottom, z: map.getZoom(), hit: cameraAtPoint({x: q.x, y: q.y - 30}),
        sel: state.cameras.filter(x => map.getFeatureState({source: 'cameras', id: x.id}).sel).map(x => x.id)}; });
    const phone = page.viewportSize().width < 700;
    const check = (r, id) => { if(r.n !== 1 || r.id !== id || r.hit !== id || r.sel.join() !== id) fail(JSON.stringify(r));
      if(Math.abs(r.dx) > 1 || Math.abs(r.dy) > 1) fail('kärki ei kameran paikassa ' + JSON.stringify(r));
      if(phone && (r.bottom > r.card || r.top < r.head)) fail('ei näkyvissä kortin yläpuolella ' + JSON.stringify(r)); };
    const z0 = await page.evaluate(() => map.getZoom());
    // Eteläisin näkymän kamera jäisi kortin alle -> kartta siirtyy; sitten toinen kamera ilman sulkua, lopuksi kaukainen.
    for(const id of ['oulu-nallikari', 'nuuk', 'levi']){
      if(!(await page.evaluate(i => state.cameras.some(c => c.id === i), id))) fail('kamera puuttuu: ' + id);
      if(id === 'levi') await page.evaluate(() => map.jumpTo({center: [25.5, 67.2], zoom: 5.6}));
      await page.evaluate(i => { openCameraCard(i); }, id); await page.waitForTimeout(1200);
      const r = await look(); check(r, id);
      if(Math.abs(r.z - z0) > 1e-6) fail('zoom muuttui');
    }
    // Tyylinvaihdon jälkeen pyöreä merkki pysyy piilossa.
    await page.evaluate(() => { map.removeLayer('cameras-dot'); map.removeLayer('cameras'); map.removeLayer('cameras-off'); map.removeSource('cameras'); renderCameraLayer(); });
    check(await look(), 'levi');
    await page.evaluate(() => closeCameraCard()); await page.waitForTimeout(500);
    const e = await look(); if(e.n || e.sel.length) fail('pisara jäi sulun jälkeen ' + JSON.stringify(e));
    await page.evaluate(() => { openCameraCard('levi'); }); await page.waitForTimeout(1000);
    console.log('  kamera-pisara ok'); },
  // Kamerakortti: sisällön korkuinen (ei vieritystä), ei kahvaa; Kaikki kamerat aina täysi (2026-10-31).
  'ikkuna-kamera': async page => { await kokeiluCams(page); await openSheet(page, 'kamera', false);
    const r = await page.evaluate(() => { const c = $('cameraCard'), b = c.querySelector('.rv-modal-body');
      return {grip: !!c.querySelector('.is-grip-zone'), over: b.scrollHeight - b.clientHeight, cardH: c.offsetHeight, max: sheetMaxH()}; });
    if(r.grip || r.over > 1 || r.cardH > r.max + 1) throw new Error('ikkuna-kamera: ' + JSON.stringify(r));
    await page.mouse.click(100, 140); await page.waitForTimeout(700);
    if(!(await page.evaluate(() => $('cameraCardBackdrop').classList.contains('open')))) throw new Error('ikkuna-kamera: kartan napautus sulki kortin');
    console.log('ikkuna-kamera: OK ' + JSON.stringify(r)); },
  // Kamerakortti ja Kaikki kamerat (2026-10-31): sama lasitausta kuin infoikkunassa, avautuu alhaalta liukuen.
  'ikkuna-kamera-lasi': async page => { await kokeiluCams(page);
    const fail = m => { throw new Error('ikkuna-kamera-lasi: ' + m); };
    const look = sel => page.evaluate(s => { const cs = getComputedStyle(document.querySelector(s));
      return {bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter, border: cs.borderTopColor}; }, sel);
    const info = await look('#info');
    for(const [open, sel] of [[() => openCameraCard('levi'), '#cameraCard'], [() => openCameraGrid(), '#cameraGridSheet']]){
      await page.evaluate(open);
      const t0 = await page.evaluate(s => new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).m42, sel);
      await page.waitForTimeout(900);
      const t1 = await page.evaluate(s => new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).m42, sel);
      const l = await look(sel);
      if(l.bg !== info.bg || l.blur !== info.blur || l.border !== info.border) fail(sel + ' tausta ' + JSON.stringify({l, info}));
      if(!(t0 > 20) || Math.abs(t1) > 0.5) fail(sel + ' ei liukunut: alussa ' + t0 + ', lopussa ' + t1);
      console.log('ikkuna-kamera-lasi: ' + sel + ' OK (siirtymä ' + Math.round(t0) + ' -> ' + t1 + ')');
      await page.evaluate(() => { closeCameraCard(); closeCameraGrid(); }); await page.waitForTimeout(500);
    }
  },
  'ikkuna-ruudukko': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(900);
    if(await page.evaluate(() => innerWidth < 700)) await sheetGeom(page, '#cameraGridSheet', true);
    await checkClose(page, '#cameraGridSheet', '#cameraGridClose');
    await page.click('#cameraGridSheet .is-grip-zone'); await page.waitForTimeout(700);
    if(await page.evaluate(() => $('cameraGridBackdrop').classList.contains('open'))) throw new Error('ikkuna-ruudukko: kahva ei sulkenut');
    console.log('ikkuna-ruudukko: OK'); },
  // Päätös 141 (7.12.2026): videokameroilla (liveImage:false) kansikuva tummennetun verhon takana, päällä "Avaa live".
  'ruudukko-avaa-live': async page => { await kokeiluCams(page); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#cameraGrid .rv-cam-grid-item')];
      const video = items.filter(i => i.dataset.type === 'video');
      return {video: video.length, tiles: video.filter(i => i.querySelector('.rv-cam-live')).length,
        videoImgs: video.filter(i => i.querySelector('.rv-cam-live img')).length,
        scrim: video[0] && getComputedStyle(video[0].querySelector('.rv-cam-live-cta')).backgroundColor,
        otherTiles: items.filter(i => i.dataset.type !== 'video' && i.querySelector('.rv-cam-live')).length,
        text: video[0] && video[0].querySelector('.rv-cam-live span').textContent,
        badge: video[0] && getComputedStyle(video[0].querySelector('.rv-cam-type')).display,
        h: video[0] && video[0].querySelector('.rv-cam-live').getBoundingClientRect().height,
        w: video[0] && video[0].querySelector('.rv-cam-live').getBoundingClientRect().width};
    });
    if(!r.video || r.tiles !== r.video || r.videoImgs !== r.video || r.otherTiles) throw new Error('ruudukko-avaa-live: ' + JSON.stringify(r));
    if(r.text !== await page.evaluate(() => t('cam.openLive')) || r.badge !== 'none') throw new Error('ruudukko-avaa-live: teksti/merkki ' + JSON.stringify(r));
    if(Math.abs(r.w / r.h - 16/9) > .05) throw new Error('ruudukko-avaa-live: mittasuhde ' + JSON.stringify(r));
    console.log('ruudukko-avaa-live: OK ' + JSON.stringify(r)); },
  // Ruudukon järjestys (8.12.2026): lähin ensin omasta sijainnista, ei lähetystä -kamerat lopussa.
  'ruudukko-lahin': async page => { await kokeiluCams(page);
    const check = async (loc) => page.evaluate(async (loc) => {
      localStorage.setItem('rv-cam-sort', 'near'); state.ownLoc = loc; await openCameraGrid();
      const ids = [...document.querySelectorAll('#cameraGrid .rv-cam-grid-item')].map(i => i.dataset.id);
      const cams = ids.map(id => state.cameras.find(c => c.id === id));
      const d = cams.map(c => [camOffline(c) ? 1 : 0, AuroraCore.distKm(loc.lat, loc.lon, c.lat, c.lon)]);
      const ok = d.every((x, i) => !i || d[i-1][0] < x[0] || (d[i-1][0] === x[0] && d[i-1][1] <= x[1]));
      closeCameraGrid(); return {ok, first: ids.slice(0, 3), n: ids.length};
    }, loc);
    for(const loc of [{lat: 60.17, lon: 24.94}, {lat: 69.06, lon: 20.79}, {lat: 64.15, lon: -21.94}]){
      const r = await check(loc);
      if(!r.ok || !r.n) throw new Error('ruudukko-lahin: ' + JSON.stringify({loc, r}));
      console.log('ruudukko-lahin: OK ' + JSON.stringify({loc, first: r.first}));
    }
    // Valikko: Aakkosittain-napautus järjestää nimen mukaan (ei lähetystä -kamerat lopussa), valinta muistetaan.
    await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(600);
    await page.click('#camSortBtn'); await page.waitForTimeout(300);
    await page.screenshot({path: page.__shot ? page.__shot('valikko') : undefined}).catch(() => {});
    await page.click('#camSortList .opt-item:nth-child(2)'); await page.waitForTimeout(900);
    await page.screenshot({path: page.__shot ? page.__shot('aakkoset') : undefined}).catch(() => {});
    const n = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('#cameraGrid .rv-cam-grid-item')].map(i => i.dataset.id);
      const cams = ids.map(id => state.cameras.find(c => c.id === id)), coll = new Intl.Collator(langLocale());
      const ok = cams.every((c, i) => !i || (camOffline(cams[i-1]) ? 1 : 0) < (camOffline(c) ? 1 : 0)
        || ((camOffline(cams[i-1]) ? 1 : 0) === (camOffline(c) ? 1 : 0) && coll.compare(camName(cams[i-1]), camName(c)) <= 0));
      return {ok, saved: localStorage.getItem('rv-cam-sort'), sel: $('camSortBtn').getAttribute('aria-label'), xGap: $('cameraGridClose').getBoundingClientRect().left - $('camSortBtn').getBoundingClientRect().right, open: $('camSortList').classList.contains('open'),
        h: $('camSortBtn').getBoundingClientRect().height, first: cams.slice(0, 3).map(camName)};
    });
    if(!n.ok || n.saved !== 'name' || n.h < 44 || n.open || !n.sel.endsWith(await page.evaluate(() => t('cam.sortName'))) || n.xGap < 0) throw new Error('ruudukko-lahin: aakkoset ' + JSON.stringify(n));
    console.log('ruudukko-lahin: aakkoset OK ' + JSON.stringify(n));
    // Lähin ensin ilman sijaintia: valinta kysyy sijainnin (simuloitu), järjestys päivittyy Kilpisjärven mukaan.
    const q = await page.evaluate(async () => {
      let asked = 0; state.ownLoc = null;
      navigator.geolocation.getCurrentPosition = ok => { asked++; setTimeout(() => ok({coords: {latitude: 69.06, longitude: 20.79}}), 50); };
      $('camSortBtn').click(); await new Promise(r => setTimeout(r, 200));
      $('camSortList').querySelector('.opt-item').click(); await new Promise(r => setTimeout(r, 1500));
      return {asked, mode: localStorage.getItem('rv-cam-sort'), first: $('cameraGrid').querySelector('.rv-cam-grid-item').dataset.id};
    });
    if(q.asked !== 1 || q.mode !== 'near' || q.first !== 'kilpisjarvi') throw new Error('ruudukko-lahin: sijainnin kysely ' + JSON.stringify(q));
    console.log('ruudukko-lahin: sijainnin kysely OK ' + JSON.stringify(q)); },
  // Infoikkunan päälle avautuvat näkymät (2026-10-31): samassa ikkunassa, taaksepäin = edellinen, X = kaikki kiinni.
  // Tasot-sivu (25.12.2026, Pekka): kaikki mahtuu yhdelle sivulle ilman vieritystä myös pisimmillään
  // (Pohjakartta-ryhmä + "Ylätuulet: ei saatavilla" -rivi + "Ei saatavilla" -alarivit), napautusalueet >= 44 px.
  'tasot-mahtuu': async page => {
    const fail = m => { throw new Error('tasot-mahtuu ' + LANG + ': ' + m); };
    await glassMap(page);
    await page.evaluate(() => { setProTestMode('guide'); switchCloudModel('edited'); }); await page.waitForTimeout(800);
    await openLayers(page); await page.waitForTimeout(500);
    // Pienen puhelimen ajossa myös välikoot (iPhone SE, matala Android) samalla sivulla.
    const S = page.__size, sizes = [[S.w, S.h], ...(S.id === 'pieni-puhelin' ? [[375, 667], [360, 740]] : [])];
    for(const [w, hh] of sizes){
    if(hh !== S.h){ await page.setViewportSize({width: w, height: hh}); await page.waitForTimeout(500); }
    const m = await page.evaluate(() => { const v = $('lmMain'), h = e => Math.round(e.getBoundingClientRect().height * 10) / 10;
      return {over: v.scrollHeight - v.clientHeight, free: Math.round(v.getBoundingClientRect().bottom - parseFloat(getComputedStyle(v).paddingBottom) - $('lmBody').getBoundingClientRect().bottom),
        groups: document.querySelectorAll('#lmBody .lm-group').length, note: document.querySelectorAll('#lmBody .lm-na').length, na: document.querySelectorAll('#lmBody .lm-pill-sub').length,
        tap: Math.min(...[...document.querySelectorAll('#lmBody :is(.lm-swbtn,.lm-pill,.lm-foot .lm-row)')].map(h)),
        clip: [...document.querySelectorAll('#lmBody .lm-pills.grid .lm-pill')].filter(e => e.scrollHeight > e.clientHeight + 1).length}; });
    console.log('tasot-mahtuu ' + LANG + ' ' + w + 'x' + hh + ' ' + JSON.stringify(m));
    await page.screenshot({path: page.__shot('sivu-' + hh)});
    if(m.groups !== 5 || m.note !== 1 || m.na < 4) fail('pisin tilanne ei toteutunut ' + JSON.stringify(m));
    if(m.over > 0) fail(w + 'x' + hh + ' ei mahdu, yli ' + m.over + ' px');
    if(m.tap < 44) fail('napautusalue ' + m.tap + ' px');
    if(m.clip) fail('ruudukon teksti leikkautuu');
    }
  },
  // Päätös 180 (24.12.2026): täysleveät ikkunat, vain kytkin kytkee tason, koordinaatit otsikkorivillä, kaikki mahtuu iPhone 13 miniin.
  // Päätös 190 (25.12.2026): Nyt-kohdassa lipun pilvisyys = Nyt-välilehden pilvisyys (sama hetki), seuraava viiva = seuraava tasatunti.
  'nyt-hetki': async page => {
    const fail = m => { throw new Error('nyt-hetki: ' + m); };
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); setPoint(67.92, 21.01); }); await page.waitForTimeout(2000);
    const get = () => page.evaluate(() => { const d = targetTime(), n = new Date(); renderInfo(); update();
      const top = state.cloudGrid && cloudGridPctAt(67.92, 21.01, new Date(Math.floor(n / 3600e3) * 3600e3));
      return {h: state.hour, min: n.getMinutes(), dMin: d.getMinutes(), diff: d - n, flag: document.querySelector('.rv-cloudflag [data-row="cloud"] .cf-pct').textContent.trim(),
        tab: $('fCloud').firstChild.textContent.trim(), tasatunti: top, lbl: $('timeTxt').textContent}; });
    const a = await get(); console.log('Nyt', JSON.stringify(a));
    if(Math.abs(a.diff) > 2000 || parseInt(a.flag) !== parseInt(a.tab) || !/\d/.test(a.flag)) fail('lippu ja Nyt-välilehti eri hetkeltä ' + JSON.stringify(a));
    await page.screenshot({path: page.__shot('nyt-hetki-0')});
    await page.evaluate(() => setHour(1)); await page.waitForTimeout(800);
    const b = await get(); console.log('+1', JSON.stringify(b));
    if(b.dMin !== 0 || b.diff <= 0 || b.diff > 3600e3) fail('seuraava viiva ei ole seuraava tasatunti ' + JSON.stringify(b));
    await page.screenshot({path: page.__shot('nyt-hetki-1')});
  },
  // Päätös 189 (25.12.2026): Nyt-kortti (luku + asteikko + pilvisyys + pimeä aika) ja kartan lipussa NOAA:n oma %.
  'nyt-kortti': async page => {
    const fail = m => { throw new Error('nyt-kortti: ' + m); };
    const flag = await page.evaluate(() => { setPoint(69, 20); updateFlag();
      const r = document.querySelector('.rv-cloudflag [data-row="aurora"] .cf-pct'), raw = ovationAt(69, 20);
      const o = {txt: r && r.textContent, raw, cal: raw == null ? null : AuroraCore.calNow(raw)}; clearPoint(); return o; });
    console.log('lippu', JSON.stringify(flag));
    if(flag.raw == null || flag.txt !== Math.round(flag.raw) + '%') fail('lipussa ei ole NOAA:n luku ' + JSON.stringify(flag));
    await page.evaluate(() => { setInfoOpen(true); $('info').classList.add('full'); }); await page.waitForTimeout(700);
    const heights = new Set();
    // [selkeän taivaan %, pilvisyys %, läpäisy, luokka, asteikon korostettu osa]
    for(const [p, cl, f, cls, on] of [[4, 0, 1, 'vweak', 0], [100, 100, 0, 'vweak', 0], [15, 0, 1, 'weak', 0], [35, 0, 1, 'mid', 1], [80, 50, .4, 'mid', 1], [50, 0, 1, 'good', 2], [100, 0, 1, 'good', 2]]){
      const r = await page.evaluate(([p, cl, f]) => {
        auroraProbAt = () => ({p, raw: p / 3, est: false}); cloudGridPctAt = () => cl; cloudVisibilityFactorAt = () => f;
        renderNow(); const c = $('nowCard'), s = [...$('nowScale').querySelectorAll('span')];
        return {idx: state.nowIdx, num: $('idxNum').textContent, head: ($('nowVerdict').querySelector('b') || {}).textContent, on: s.findIndex(x => x.classList.contains('on')), hi: $('nowScale').classList.contains('hi'),
          fill: [...$('nowScale').querySelectorAll('i b')].map(x => Math.round(parseFloat(x.style.width))), h: Math.round(c.getBoundingClientRect().height),
          cut: [...c.querySelectorAll('.now-verdict,.now-scale span,.now-idx-num b,.lbl,.chip b')].filter(x => x.offsetWidth && x.scrollWidth > x.clientWidth + 1).map(x => x.textContent),
          over: $('tabNow').closest('.is-body').scrollHeight - $('tabNow').closest('.is-body').clientHeight, aur: $('auroraChip').offsetWidth};
      }, [p, cl, f]);
      const want = await page.evaluate(c => t('week.cls.' + c), cls);
      console.log(p, cl, JSON.stringify(r)); heights.add(r.h);
      if(r.head !== want || r.on !== on || r.hi !== (cls === 'good')) fail('luokka ' + p + '/' + cl + ' odotettiin ' + want);
      const hd = await page.evaluate(() => { const T = $('nowTitle'), P = $('nowModelPill').firstElementChild.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(T); return {t: T.textContent, gap: P.left - g.getBoundingClientRect().right, h: T.offsetHeight, l: $('nowCard').querySelector('.now-lbl').textContent}; });
      if(hd.t === hd.l || hd.gap < 8 || hd.h > 40) fail('otsikkorivi ' + JSON.stringify(hd));
      if(r.cut.length) fail('teksti ei mahdu: ' + r.cut); if(r.aur) fail('vanha Revontulet-ruutu näkyy');
      await page.screenshot({path: page.__shot('nyt-kortti-' + r.idx + '-' + cl)});
    }
    if(heights.size > 1) console.warn('nyt-kortti: kortin korkeus vaihtelee', [...heights]);
    if(await page.evaluate(() => { UNITS.clock = '12'; renderNow(); const b = $('fDark'), o = b.scrollWidth > b.clientWidth + 1; UNITS.clock = '24'; return o; })) fail('12 h pimeä aika ei mahdu');
    // Ei sijaintia ja ei dataa: tyhjä asteikko, ei virhettä.
    const nd = await page.evaluate(() => { auroraProbAt = () => ({p: null}); cloudGridPctAt = () => null; renderNow(); return {i: state.nowIdx, on: $('nowScale').querySelectorAll('.on').length, txt: $('idxNum').textContent}; });
    if(nd.i != null || nd.on) fail('ei dataa ' + JSON.stringify(nd));
    await page.screenshot({path: page.__shot('nyt-kortti-eidataa')});
  },
  // Päätös 191 (26.12.2026): jokaisella alaikkunan sivulla sisältö alkaa vähintään 12 px takaisin- ja X-nappien alareunasta.
  // Mitattu näkyvästä yläreunasta: tekstillä ison kirjaimen yläreuna, ruudulla ja napilla reunus.
  'otsikkovali': async page => {
    const fail = m => { throw new Error('otsikkovali: ' + m); };
    const gap = (sel, x) => page.evaluate(([sel, x]) => {
      const root = document.querySelector(sel), btn = document.querySelector(x).getBoundingClientRect(), cv = document.createElement('canvas').getContext('2d');
      let best = {top: Infinity, what: '-'};
      const put = (top, what) => { if(top < best.top) best = {top, what}; };
      const vis = e => e.checkVisibility({visibilityProperty: true, opacityProperty: true});
      for(const e of root.querySelectorAll('*')){ if(!vis(e)) continue;
        const r = e.getBoundingClientRect(), c = getComputedStyle(e); if(r.width < 2 || r.height < 2) continue;
        if(e.tagName === 'svg' || parseFloat(c.borderTopWidth) > 0 && c.borderTopColor !== 'rgba(0, 0, 0, 0)' || !/, 0\)$|transparent/.test(c.backgroundColor)) put(r.top, e.id || e.className || e.tagName);
        for(const n of e.childNodes) if(n.nodeType === 3 && n.textContent.trim()){
          const g = document.createRange(); g.selectNodeContents(n); const q = g.getClientRects()[0]; if(!q) continue;
          cv.font = c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily; const m = cv.measureText('H');
          put(q.top + (q.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent, n.textContent.trim().slice(0, 24)); } }
      return {gap: Math.round((best.top - btn.bottom) * 10) / 10, what: String(best.what && best.what.baseVal || best.what)}; }, [sel, x]);
    const out = [], add = async (n, sel, x) => { await page.waitForTimeout(700); out.push([n, await gap(sel, x)]); await page.screenshot({path: page.__shot(n)}); };
    await page.evaluate(() => { state.ownLoc = {lat: 64.40, lon: 24.10}; setInfoOpen(true); });
    await add('nyt', '#info > .is-body', '#infoClose');
    for(const k of ['kp', 'bz', 'bt', 'speed', 'density', 'power', 'clouds']){ if(!await page.evaluate(k => { if(!SW_CHARTS[k]) return false; openSwChart(k); return true; }, k)) continue;
      await add('kaavio-' + k, '#swChart > .sc-box', '#scClose'); await page.click('#scBack'); await page.waitForTimeout(400); }
    await page.evaluate(() => openGlossary()); await add('selitykset', '#glBody', '#glClose'); await page.click('#glBack'); await page.waitForTimeout(400);
    await page.click('#tabBtn7d'); await page.waitForTimeout(900);
    const k0 = await page.evaluate(() => (week.nights || []).findIndex(n => n && n.kind === 'ok'));
    if(k0 >= 0){ await page.evaluate(k => openNightDetail(k), k0); await add('yo-tunnit', '#ndBox', '#ndClose'); }
    await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(500); await openLayers(page);
    for(const v of await page.evaluate(() => LM_VIEWS)){ await page.evaluate(v => setLmView(v), v); await add('valikko-' + v, '#' + v, '#lmClose'); }
    for(const [n, g] of out) console.log('  ' + n.padEnd(24) + String(g.gap).padStart(6) + ' px  ' + g.what);
    const bad = out.filter(([n, g]) => /^(kaavio|yo|selitykset|valikko-proView)/.test(n) && g.gap < 12);
    if(bad.length) fail('sisältö liian lähellä nappeja: ' + bad.map(([n, g]) => n + ' ' + g.gap));
  },
  'ikkunat-111': async page => {
    const fail = m => { throw new Error('ikkunat-111 ' + LANG + ': ' + m); }, ev = (f, a) => page.evaluate(f, a);
    const phone = page.__size.w < 700, shot = n => page.screenshot({path: page.__shot(n)});
    await kokeiluCams(page);
    const wide = async sel => { const g = await ev(s => { const r = document.querySelector(s).getBoundingClientRect(), c = getComputedStyle(document.querySelector(s)); return {l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, rad: parseFloat(c.borderTopLeftRadius)}; }, sel);
      if(phone && (Math.abs(g.l) > .5 || Math.abs(g.r) > .5 || Math.abs(g.b) > 1 || Math.abs(g.rad - 28) > .5)) fail('ei täysleveä ' + sel + ' ' + JSON.stringify(g)); };
    // Tasovalikko: nimi ei kytke, kytkin kytkee
    await openLayers(page);
    for(const [act, key] of [['aurora', 'auroraOn'], ['clouds', 'cloudsOn'], ['windToggle', 'windOn'], ['cameras', 'camerasOn']]){
      const g = page.locator('#lmBody .lm-group', {has: page.locator('.lm-swbtn[data-act="' + act + '"]')});
      const on = () => g.locator('.lm-swbtn').getAttribute('aria-checked');
      const a = await on(); await g.locator('.lm-grow').click(); await page.waitForTimeout(500);
      if(await on() !== a) fail('otsikko kytki tason ' + key);
      const b = await g.locator('.lm-swbtn').boundingBox(); if(b.width < 44 || b.height < 44) fail('kytkimen alue alle 44 px');
      await g.locator('.lm-swbtn').click(); await page.waitForTimeout(900); if(await on() === a) fail('kytkin ei toimi ' + key);
      await g.locator('.lm-swbtn').click(); await page.waitForTimeout(900);
    }
    await shot('tasot'); await page.click('#lmClose'); await page.waitForTimeout(500);
    await ev(() => { state.ownLoc = {lat: 64.40, lon: 24.10}; renderInfo(); });
    await page.click('#infoBar'); await page.waitForTimeout(800);
    for(const [tab, n] of [['#tabBtnNow', 'nyt'], ['#tabBtnNight', 'yo'], ['#tabBtn7d', 'viikko']]){
      await page.click(tab); await page.waitForTimeout(900);
      const m = await ev(() => { const b = document.querySelector('.is-body'), q = s => document.querySelector(s).getBoundingClientRect(), x = q('#infoClose'), c = q('#infoCoords'), s = q('#infoLocSeg');
        return {over: b.scrollHeight - b.clientHeight, gap: s.top - x.bottom, coordDy: (c.top + c.bottom) / 2 - (x.top + x.bottom) / 2, coordSeg: s.top - c.bottom}; });
      console.log('ikkunat-111 ' + LANG + ' ' + page.__size.w + ' ' + n + ' ' + JSON.stringify(m));
      if(page.__size.id === 'iphone-mini' && m.over > 0) fail(n + ' ei mahdu, yli ' + m.over + ' px');
      if(phone && (m.gap < 7.5 || m.coordSeg < 4 || m.coordSeg > 8)) fail('otsikkorivin välit ' + JSON.stringify(m));
      await shot(n);
    }
    const hint = await ev(() => { showLocHint(); const e = $('infoCoords'); return [e.scrollWidth, e.clientWidth]; });
    if(phone && hint[0] > hint[1]) fail('vihje ei mahdu ' + hint);
    if(phone){ await page.click('#tabBtnNow'); await ev(() => $('info').classList.remove('full')); await page.waitForTimeout(600); await wide('#info'); await shot('info-puoli'); }
    await page.click('#infoClose'); await page.waitForTimeout(500);
    await ev(() => openCameraCard('levi')); await page.waitForTimeout(900); await wide('#cameraCard'); await shot('kamera');
    await page.click('#cameraCardClose'); await page.waitForTimeout(500);
    await ev(() => { setProTestMode('free'); openProSheet('cloudLayers'); }); await page.waitForTimeout(700); await wide('#proSheet'); await shot('pro');
    await ev(() => { document.querySelector('#proSheet .sheet-close').click(); setProTestMode('guide'); }); await page.waitForTimeout(500);
    // Näkyvyystyökalu: huono paikka + ehdotus samassa kortissa (pahin tapaus)
    const P = {lat: 66.52, lon: 25.80};
    VIEW_FX.origin = await ev(p => { const f = AuroraCore.viewFrame(p.lat, p.lon); return {e: f.e, n: f.n}; }, P); VIEW_FX.scene = 'siirto';
    await ev(p => openViewTool(p.lat, p.lon), P); await page.waitForFunction(() => view.res && !view.sweep, null, {timeout: 20000}); await page.waitForTimeout(800);
    await ev(() => { view.res.fixed.ok = false; view.dist0 = view.dist; const v = AuroraCore.viewReach; AuroraCore.viewReach = () => [0]; viewTip(); AuroraCore.viewReach = v; });
    await page.waitForTimeout(300); await wide('#viewPanel');
    const v = await ev(() => { const q = s => document.querySelector(s).getBoundingClientRect(), a = q('#viewTip'), b = q('#vtMove'), h = q('.vt-mh'); return {l: a.left, r: innerWidth - a.right, bh: b.height, dy: (b.top + b.bottom) / 2 - (q('.vt-mt').top + q('.vt-mt').bottom) / 2, ov: h.right > b.left, lines: h.height / 20}; });
    if(v.l < 8 || v.r < 8 || v.bh < 44 || v.ov || Math.abs(v.dy) > 1) fail('huomautuskortti ' + JSON.stringify(v));
    await shot('siirto');
    if(process.env.LG_GLASS){ if(!await ev(() => $('vtMove').dataset.lg)) fail('Siirrä ei ole lasinappi');
      const b = await page.locator('#vtMove').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(300); await shot('siirto-painettu'); await page.mouse.up();
    } else await page.click('#vtMove');
    await page.waitForFunction(l => view.lon !== l, P.lon, {timeout: 5000}); await page.waitForTimeout(1500);
    if(await ev(() => document.querySelectorAll('.lg-lens').length)) fail('linssi jäi näkyviin');
    console.log('ikkunat-111 ' + LANG + ': OK ' + JSON.stringify(v));
  },
  'ikkuna-kaavio': async page => { await glassMap(page); await openSheet(page, 'info', true);
    const fail = m => { throw new Error('ikkuna-kaavio: ' + m); };
    const st = () => page.evaluate(() => ({info: state.infoOpen, chart: !!swc.key, gl: gl.open, sub: $('info').classList.contains('sub-open')}));
    await page.evaluate(() => openSwChart('bz')); await page.waitForTimeout(700);
    const segH = await page.evaluate(() => [Math.round($('scRange').getBoundingClientRect().height), Math.round($('infoLocSeg').getBoundingClientRect().height), document.documentElement.classList.contains('v111')]);
    console.log('  ikkuna-kaavio: 12 h | 24 h ' + segH[0] + ' px, Oma sijainti | Valittu piste ' + segH[1] + ' px, v111 ' + segH[2]);
    if(segH[2] && (segH[0] !== 32 || segH[1] !== 32)) fail('segmentit ' + segH.slice(0, 2) + ' px (V111: 32 px)');
    if(!segH[2] && (segH[0] !== 36 || segH[1] !== 36)) fail('segmentit ilman V111:tä ' + segH.slice(0, 2) + ' px (36 px)');
    await checkClose(page, '#info', '#scClose');
    await page.screenshot({path: page.__shot ? page.__shot('kaavio') : undefined}).catch(() => {});
    await page.click('#scInfo'); await page.waitForTimeout(700);
    await checkClose(page, '#info', '#glClose');
    await page.screenshot({path: page.__shot ? page.__shot('selitys') : undefined}).catch(() => {});
    await page.click('#glBack'); await page.waitForTimeout(600);
    let r = await st(); if(!r.info || !r.chart || r.gl) fail('selitysten taaksepäin ' + JSON.stringify(r));
    await page.click('#scBack'); await page.waitForTimeout(600);
    r = await st(); if(!r.info || r.chart || r.sub) fail('kaavion taaksepäin ' + JSON.stringify(r));
    await page.evaluate(() => openSwChart('kp')); await page.waitForTimeout(500);
    await page.click('#scInfo'); await page.waitForTimeout(500);
    await page.click('#glClose'); await page.waitForTimeout(800);
    r = await st(); if(r.info || r.chart || r.gl) fail('X ei sulkenut kaikkea ' + JSON.stringify(r));
    console.log('ikkuna-kaavio: OK'); },

  // Raahaus: kesken vedon (puolikkaan ja täyden välissä) sivurako ja kulmasäde välissä (SHEET.liveWidth).
  'ikkuna-raahaus': async page => { await glassMap(page); await openSheet(page, 'info', false);
    // Hiiri (ei kosketuksen implisiittistä kaappausta): aloitus otsikkorivin keskeltä, ensimmäiset askeleet rivin sisällä.
    const g = await page.locator('#info .is-head .sheet-head').boundingBox(), H = await page.evaluate(() => innerHeight);
    const x0 = g.x + 70, y0 = g.y + g.height / 2;
    await page.mouse.move(x0, y0); await page.mouse.down();
    for(let i = 1; i <= 30; i++){ await page.mouse.move(x0, y0 - H * 0.2 * i / 30); await page.waitForTimeout(25); }
    await page.waitForTimeout(200);
    const mid = await page.evaluate(() => { const r = $('info').getBoundingClientRect(); return {left: r.left, rad: parseFloat(getComputedStyle($('info')).borderTopLeftRadius)}; });
    await page.screenshot({path: page.__shot ? page.__shot('kesken') : undefined}).catch(() => {});
    await page.mouse.up(); await page.waitForTimeout(800);
    if(!(mid.left > 0.5 && mid.left < 8.5 && mid.rad < 35 && mid.rad > 28)) throw new Error('ikkuna-raahaus: leveys ei seurannut ' + JSON.stringify(mid));
    console.log('ikkuna-raahaus: kesken vedon ' + JSON.stringify(mid)); },
  // Kosketusveto (CDP-kosketustapahtumat kuten puhelimessa): infoikkuna ja tasovalikko täydestä alas -> kiinni.
  'ikkuna-kosketusveto': async page => {
    const fail = m => { throw new Error('ikkuna-kosketusveto: ' + m); };
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (x, y0, y1, steps = 12, ms = 16) => {
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y: y0}]});
      for(let i = 1; i <= steps; i++){ await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x, y: y0 + (y1 - y0) * i / steps}]}); await page.waitForTimeout(ms); }
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(900);
    };
    const H = await page.evaluate(() => innerHeight);
    for(const [name, open, sel, isOpen] of [
      ['info', () => page.evaluate(() => setInfoOpen(true)), '#info', () => page.evaluate(() => state.infoOpen)],
      ['tasot', () => page.click('#menuBtn'), '#layerMenu', () => page.evaluate(() => state.openMenu === 'layerMenu')]]){
      await open(); await page.waitForTimeout(900);
      const hs = sel === '#info' ? '#info .is-head .sheet-head' : sel + ' .sheet-head';
      const g = await page.locator(hs).boundingBox();
      const x = g.x + 80, y = g.y + g.height / 2;
      await swipe(x, y, y + H * 0.85, 14, 30);   // hidas veto lähes alas
      const r1 = await isOpen(), half = await page.evaluate(s => !document.querySelector(s).classList.contains('full'), sel);
      // 2026-10-31: infoikkuna täydestä -> puolikas, puolikkaasta -> kiinni; tasovalikko -> kiinni.
      if(name === 'info'){
        if(!r1 || !half) fail('info: veto täydestä ei vienyt puolikkaaseen');
        const g2 = await page.locator(hs).boundingBox(); await swipe(g2.x + 80, g2.y + 20, g2.y + 20 + H * 0.3, 5, 10);
        if(await isOpen()) fail('info: veto puolikkaasta ei sulkenut');
      } else if(r1) fail(name + ': veto ei sulkenut');
      console.log('ikkuna-kosketusveto: ' + name + ' OK');
    }
  },
  // Lasinapit (Pekka 25.12.2026): infoikkunan veto alas sijaintikytkimen päältä jätti segmentin linssin leijumaan alkuperäiseen kohtaan.
  // Veto alkaa -> linssi pois heti eikä valinta vaihdu; vaakaveto liikuttaa yhä linssiä ja valitsee.
  'lasi-segmentti-veto': async page => {
    const fail = m => { throw new Error('lasi-segmentti-veto: ' + m); };
    await page.waitForFunction(() => window.AuroraGlass && document.documentElement.classList.contains('glass'));
    await page.evaluate(() => { state.point = {lat: 66.5, lon: 25.7}; state.infoMode = 'own'; setInfoOpen(true); renderInfo(); }); await page.waitForTimeout(1200);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
    const box = id => page.locator(id).boundingBox();
    const st = () => page.evaluate(() => ({host: document.querySelectorAll('.lg-seghost').length, mode: state.infoMode, full: $('info').classList.contains('full'),
      ind: getComputedStyle(document.querySelector('#infoLocSeg .seg-ind')).opacity}));
    for(const id of ['#locOwnBtn', '#locPointBtn']){
      await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(700);
      const b = await box(id), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await touch('touchStart', x, y); await page.waitForTimeout(150);
      if((await st()).host !== 1) fail(id + ': linssi ei tullut painalluksesta');
      for(let i = 1; i <= 10; i++){ await touch('touchMove', x + i * 0.5, y + i * 15); await page.waitForTimeout(16); }
      const m = await st(); await page.screenshot({path: `/tmp/segveto-${id.slice(1)}.png`});
      await touch('touchEnd'); await page.waitForTimeout(900);
      const e = await st();
      if(m.host) fail(id + ': linssi jäi leijumaan vedon aikana');
      if(e.host || e.ind !== '1') fail(id + ': linssi tai valinta väärin vedon jälkeen ' + JSON.stringify(e));
      if(e.mode !== 'own') fail(id + ': pystyveto vaihtoi valinnan');
      if(e.full) fail(id + ': ikkuna ei seurannut vetoa');
    }
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(700);
    const a = await box('#locOwnBtn'), c = await box('#locPointBtn'), y = a.y + a.height / 2, x0 = a.x + a.width / 2, x1 = c.x + c.width / 2;
    await touch('touchStart', x0, y);
    for(let i = 1; i <= 10; i++){ await touch('touchMove', x0 + (x1 - x0) * i / 10, y + i * 2); await page.waitForTimeout(16); }
    if((await st()).host !== 1) fail('vaakaveto: linssi katosi');
    await touch('touchEnd'); await page.waitForTimeout(1500);
    const h = await st(); if(h.mode !== 'point' || h.host) fail('vaakaveto ei valinnut ' + JSON.stringify(h));
    console.log('lasi-segmentti-veto: OK');
  },
  // Lasikytkin (Pekka 25.12.2026): vino veto edestakaisin ei muutu listan vieritykseksi, värinä joka värin vaihdossa, irrotus
  // ei anna toista iskua; selvä pystypyyhkäisy kytkimen päältä vierittää listaa eikä vaihda tilaa; napautus = yksi isku.
  'lasi-kytkin-veto': async page => {
    const fail = m => { throw new Error('lasi-kytkin-veto: ' + m); };
    await page.waitForFunction(() => window.AuroraGlass && document.documentElement.classList.contains('glass'));
    const sel = '#lmMain [role=switch][data-act="aurora"]';
    await page.evaluate(() => { openMenu('layerMenu'); $('lmMain').style.maxHeight = '300px'; $('lmMain').style.overflowY = 'auto';
      window.__n = 0; haptic.selection = () => { window.__n++; };
      window.__cancel = 0; addEventListener('pointercancel', () => window.__cancel++, true); });
    await page.waitForTimeout(1200);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y, timestamp) => cdp.send('Input.dispatchTouchEvent', {type, timestamp, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
    const st = () => page.evaluate(s => ({on: document.querySelector(s).getAttribute('aria-checked'), n: window.__n, cancel: window.__cancel,
      top: $('lmMain').scrollTop, room: $('lmMain').scrollHeight - $('lmMain').clientHeight, act: document.querySelectorAll('.lg-act').length}), sel);
    const box = () => page.locator(sel + ' .sw-track').boundingBox();
    const reset = async on => { await page.evaluate(([s, on]) => { if(document.querySelector(s).getAttribute('aria-checked') !== on) document.querySelector(s).click(); $('lmMain').scrollTop = 0; }, [sel, on]);
      await page.waitForTimeout(500); await page.evaluate(() => { window.__n = 0; window.__cancel = 0; }); };
    await reset('false');
    if((await st()).room < 60) fail('lista ei ole vieritettävä, testi ei todista mitään');
    // Vino veto (alku ~51° alas, jolloin selain muuten aloittaa vierityksen): oikealle ja samalla alas, sitten takaisin ja taas oikealle = 3 värin vaihtoa
    let b = await box(), x = b.x + 16, y = b.y + b.height / 2;
    await touch('touchStart', x, y); await page.waitForTimeout(30);
    let i = 0; for(const [a, z] of [[0, 30], [30, 0], [0, 30]]) for(let k = 1; k <= 10; k++){ i++; await touch('touchMove', x + a + (z - a) * k / 10, y + Math.min(44, i * 3.7)); await page.waitForTimeout(16); }
    let s = await st();
    if(s.cancel || s.top) fail('ote irtosi: lista vieri ' + JSON.stringify(s));
    if(s.n !== 3) fail('värinöitä 3 värin vaihdosta: ' + s.n);
    await touch('touchEnd'); await page.waitForTimeout(1500); s = await st();
    if(s.on !== 'true' || s.n !== 3 || s.act) fail('irrotus: ' + JSON.stringify(s));
    // Napautus: yksi isku
    await reset('false'); b = await box();
    await touch('touchStart', b.x + 30, b.y + 14); await page.waitForTimeout(60); await touch('touchEnd'); await page.waitForTimeout(1500); s = await st();
    if(s.on !== 'true' || s.n !== 1) fail('napautus: ' + JSON.stringify(s));
    // Pystypyyhkäisy kytkimen päältä vierittää
    await reset('false'); b = await box(); x = b.x + 30; y = b.y + 14;
    const t0 = Date.now() / 1000;   // tapahtumien omat ajat: hidas testikone ei muuta pyyhkäisyä pidoksi
    await touch('touchStart', x, y, t0); for(let k = 1; k <= 10; k++){ await touch('touchMove', x + k * 0.3, y - k * 8, t0 + k * 0.016); await page.waitForTimeout(16); }
    await touch('touchEnd'); await page.waitForTimeout(1200); s = await st();
    if(s.on !== 'false' || s.n || s.act) fail('pystypyyhkäisy vaihtoi tilan: ' + JSON.stringify(s));
    if(!s.top) fail('pystypyyhkäisy ei vierittänyt');
    console.log('lasi-kytkin-veto: OK');
  },
  // Infoikkuna auki + kartan napautus -> ikkuna pysyy auki ja vaihtuu Valittu piste -tilaan (säilytettävä toiminta).
  'ikkuna-karttanapautus': async page => { await glassMap(page); await openSheet(page, 'info', false);
    await page.evaluate(() => { state.infoMode = 'own'; renderInfo(); });
    await page.mouse.click(120, 160); await page.waitForTimeout(1100);
    const r = await page.evaluate(() => ({open: state.infoOpen, mode: state.infoMode, point: !!state.point}));
    if(!r.open || r.mode !== 'point' || !r.point) throw new Error('ikkuna-karttanapautus: ' + JSON.stringify(r));
    console.log('ikkuna-karttanapautus: OK ' + JSON.stringify(r)); },
  // Yläpalkki (2026-10-31): logonappi PRO-merkillä (testitila Pro) ja ilman.
  // Oman sijainnin ikoni (2026-10-31): pois (sijainti ei tiedossa) ja päällä (simuloitu sijainti).
  'sijainti-ikoni':  async page => { await page.evaluate(() => { state.ownLoc = {lat: 66.5, lon: 25.7}; setOwnLocState('ok'); drawOwnMarker(); }); await page.waitForTimeout(400); },
  'logo-pro':        async page => { await glassMap(page); await page.evaluate(() => { Features.setTestMode('pro'); renderProChip(); }); await page.waitForTimeout(300); },
  // 4.18 / päätös 74 (22.11.2026): Androidin järjestelmän tekstikoko 130 % ja 200 %. Simulaatio: jokaisen elementin
  // fonttikoko kerrotaan (laskettu koko talteen ennen muutosta -> ei kertaantumista; uudet elementit MutationObserverilla),
  // kuten WebView'n textZoom (vain teksti kasvaa, px-asettelu ei). Mittari: leikkautuvat tekstit (scrollWidth/Height >
  // client + 1 ja overflow piilossa) ja yli 44 px:n kiinteät rivit, jotka eivät mahdu. Kuvat jokaisesta näkymästä.
  'tekstikoko-100': page => textZoomCheck(page, 1),
  'tekstikoko-130': page => textZoomCheck(page, 1.3),
  'tekstikoko-200': page => textZoomCheck(page, 2),
  // Vaihe 2 keveys (Julkaisutarkistus 2 kohdat 2.4, 2.5, 2.6, 2.12, 2.13, 2.20; 22.11.2026). Mittaa samalla tavalla ennen ja
  // jälkeen: kartan piirtopuskurin koko ja ruutuaika (CPU 4x hidastettuna), tuulen ruudut peittävien ikkunoiden alla, OVATION-kuvan
  // koko ja muodostusaika sekä kamerakortin käytös taustalla. Tulos konsoliin "KEVYYS {json}". Simuloitu, ei oikea puhelin.
  'kevyys': async page => {
    const out = {};
    const cdp = await page.context().newCDPSession(page);
    await page.waitForFunction(() => window.map && state.ovation && map.getLayer('ovation'), null, {timeout: 20000});
    await page.evaluate(() => { map.jumpTo({center: [22, 66], zoom: 4.2}); setWindOn(true); });
    await page.waitForFunction(() => state.windGrid && WPG.count > 0, null, {timeout: 20000}).catch(() => {});
    await page.waitForTimeout(1500);
    out.canvas = await page.evaluate(() => ({w: map.getCanvas().width, h: map.getCanvas().height, dpr: devicePixelRatio,
      pr: map.getPixelRatio ? map.getPixelRatio() : null}));
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    const frames = sec => page.evaluate(s => new Promise(res => {
      let n = 0, js = 0; const f = () => n++; map.on('render', f);
      const t0 = performance.now();
      setTimeout(() => { map.off('render', f); res({fps: +(n / s).toFixed(1)}); }, s * 1000);
    }), sec);
    out.windOpen = await frames(3);
    // Peittävät ikkunat: hiukkasten paikat ennen ja jälkeen (sama = pysähtynyt), ruudut / s
    const pos = () => page.evaluate(() => WPG.particles ? Array.from(WPG.particles.slice(0, 40)).join(',') : '');
    for(const [k, open, close] of [
      ['tasot', () => openMenu('layerMenu'), () => closeMenu()],
      ['paikat', () => { openMenu('layerMenu'); setLmView('placesView'); }, () => closeMenu()],
      ['ruudukko', () => openCameraGrid(), () => closeCameraGrid()],
      ['info', () => { setInfoOpen(true); }, () => setInfoOpen(false)],
    ]){
      await page.evaluate(open); await page.waitForTimeout(900);
      const p0 = await pos(); const f = await frames(2); const p1 = await pos();
      await page.evaluate(close); await page.waitForTimeout(900);
      const p2 = await pos();
      out['peitto_' + k] = {fps: f.fps, pysahtyi: p0 === p1, jatkui: p1 !== p2};
    }
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
    // OVATION-kuva: muodostusaika ja data-URL:n koko
    out.ovation = await page.evaluate(() => {
      const src = () => map.getSource('ovation'); let url = '';
      const orig = src().updateImage.bind(src()); src().updateImage = o => { url = o.url; return orig(o); };
      const t0 = performance.now(); for(let i = 0; i < 5; i++) drawOvalOverlay(); const ms = (performance.now() - t0) / 5;
      src().updateImage = orig;
      return {ms: +ms.toFixed(1), urlKt: Math.round(url.length / 1024)};
    });
    console.log('KEVYYS ' + JSON.stringify(out));
  },
  // Vaihe 4 (23.11.2026, Julkaisutarkistus 2 kohdat 2.8/2.15/2.16): aikajanan askeleen kesto ja muisti. Aja:
  //   node scripts/screenshots.mjs --offline --mitta --model=harmonie --sizes=360x640 --states=mitta [--mitta-min=10]
  // HARMONIE oikean kokoisena (412 × 801, PNG, kerrokset, sumu, tuuli). SIMULOITU (headless Chromium, CPU 4x / 6x
  // hidastettuna), ei oikea puhelin. Tulos konsoliin "MITTA {json}".
  'mitta': async page => {
    const out = {}, cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable').catch(() => {});
    await cdp.send('Performance.enable');
    await page.waitForFunction(() => window.map && state.cloudGrid && state.cloudGrid.model === 'harmonie', null, {timeout: 30000});
    await page.evaluate(() => { map.jumpTo({center: [25, 65], zoom: 4.6}); if(!state.cloudsOn) toggleClouds(); setWindOn(true);
      window.__m = {move: 0, setData: 0, info: 0, long: 0, longN: 0};
      const mv = map.moveLayer.bind(map); map.moveLayer = (...a) => { __m.move++; return mv(...a); };
      const ri = window.renderInfo; window.renderInfo = (...a) => { __m.info++; return ri(...a); };
      try{ new PerformanceObserver(l => { for(const e of l.getEntries()){ __m.long += e.duration; __m.longN++; } }).observe({entryTypes: ['longtask']}); }catch(e){}
      const src = () => map.getSource('cloud-bounds');
      const wrap = () => { const s = src(); if(s && !s.__w){ const sd = s.setData.bind(s); s.setData = d => { __m.setData++; return sd(d); }; s.__w = 1; } };
      wrap(); window.__wrapBounds = wrap; });
    const slider = h => page.evaluate(h => { const s = $('timeSlider'); s.value = h; s.dispatchEvent(new Event('input', {bubbles: true})); }, h);
    const maxH = await page.evaluate(() => +$('timeSlider').max);
    const steps = Math.min(24, Math.floor(maxH));
    const waitLoaded = () => page.waitForFunction(() => { const g = state.cloudGrid; return g.pending.size === 0 && (!state.windGrid || state.windGrid.pending.size === 0); }, null, {timeout: 60000}).catch(() => {});
    // Kylmä selaus: askeleet ladataan ja puretaan selatessa (pääsäikeen pitkät tehtävät).
    const scrubCold = async (rate) => {
      await cdp.send('Emulation.setCPUThrottlingRate', {rate});
      await page.evaluate(() => { __m.long = 0; __m.longN = 0; });
      const t0 = Date.now();
      for(let h = 0; h <= steps; h++){ await slider(h); await page.waitForTimeout(120); }
      await waitLoaded();
      const r = await page.evaluate(() => ({longMs: Math.round(__m.long), longN: __m.longN}));
      await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
      return {...r, totalMs: Date.now() - t0};
    };
    // Lämmin selaus: kaikki askeleet muistissa. Kesto = input-tapahtumasta seuraavan ruudun piirtoon (2 x rAF).
    const scrubWarm = async (rate) => {
      await cdp.send('Emulation.setCPUThrottlingRate', {rate});
      await page.evaluate(() => { __m.move = 0; __m.setData = 0; __m.info = 0; window.__wrapBounds(); });
      const ms = await page.evaluate(async n => {
        const res = [], js = [], s = $('timeSlider'), raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        for(let k = 0; k < 2; k++) for(let h = 0; h <= n; h++){
          const t = performance.now(); s.value = h; s.dispatchEvent(new Event('input', {bubbles: true})); js.push(performance.now() - t);
          await raf(); res.push(performance.now() - t);
        }
        const st = a => { a.sort((x, y) => x - y); return {med: +a[Math.floor(a.length/2)].toFixed(1), p90: +a[Math.floor(a.length*0.9)].toFixed(1), max: +a[a.length-1].toFixed(1)}; };
        // ruutuun = input -> seuraava piirretty ruutu (sis. kartan piirron, SwiftShader); js = pelkkä käsittelijä (update, renderClouds, windRedraw)
        return {ruutuun: st(res), js: st(js), n: res.length};
      }, steps);
      const c = await page.evaluate(() => ({moveLayer: __m.move, boundsSetData: __m.setData, renderInfo: __m.info}));
      await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
      return {...ms, perStep: {moveLayer: +(c.moveLayer / ms.n).toFixed(1), boundsSetData: +(c.boundsSetData / ms.n).toFixed(2), renderInfo: +(c.renderInfo / ms.n).toFixed(2)}};
    };
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
      await page.waitForTimeout(300);
      const m = (await cdp.send('Performance.getMetrics')).metrics.find(x => x.name === 'JSHeapUsedSize').value;
      const grids = await page.evaluate(() => {
        const bytes = g => { let b = 0, n = 0; if(g && g.steps) for(const s of g.steps.values()){ n++; for(const v of Object.values(s.data || s)) if(v && v.byteLength) b += v.byteLength; } return {n, mt: +(b/1048576).toFixed(1)}; };
        const g = state.cloudGrid || {};
        return {pilvet: bytes(g), kerrokset: bytes(g.layerGrid), sumu: bytes(g.fogGrid), tuuli: bytes(state.windGrid)};
      });
      return {jsHeapMt: +(m/1048576).toFixed(1), ...grids};
    };
    await waitLoaded();
    out.alku = await heap();
    // PNG-purku (2.15): 10 kerrosaskelta (30 PNG:tä) peräkkäin; pääsäikeen pisin jumi = suurin väli 4 ms:n ajastimen
    // lyönneissä purun aikana (tuuli pois, ettei animaatio sekoita). Worker käytössä -> jumi pieni.
    const purku = rate => page.evaluate(async () => {
      const files = []; for(let i = 0; i < 10; i++) files.push(await (await fetch('data/clouds-harmonie-layers-step' + String(i).padStart(2, '0') + '.json')).json());
      const g = state.cloudGrid; let last = performance.now(), gap = 0;
      const hb = setInterval(() => { const t = performance.now(); gap = Math.max(gap, t - last); last = t; }, 4);
      const t0 = performance.now();
      for(const d of files) for(const k of ['valsLow', 'valsMid', 'valsHigh']) await decodePngField(d[k], g.nlat, g.nlon, g.missing);
      const ms = performance.now() - t0; clearInterval(hb);
      return {kokoMs: Math.round(ms), pisinJumiMs: Math.round(gap), worker: typeof PNG_WORKER !== 'undefined' ? PNG_WORKER.done : 'ei'};
    });
    await page.evaluate(() => setWindOn(false)); await page.waitForTimeout(500);
    out.purku1x = await purku();
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    out.purku4x = await purku();
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
    await page.evaluate(() => setWindOn(true)); await page.waitForTimeout(500);
    out.kylma4x = await scrubCold(4);
    out.lammin4x = await scrubWarm(4);
    out.lammin6x = await scrubWarm(6);
    // Kerroksen vaihto: uudet hilat ladataan (kylmä) ja selataan.
    await page.evaluate(() => setCloudLayer('high'));
    out.kerrosKylma4x = await scrubCold(4);
    out.kerrosLammin6x = await scrubWarm(6);
    await page.evaluate(() => setCloudLayer('total'));
    // 10 min käyttö: aikajana edestakaisin, tasot, infoikkunan välilehdet, kamerat.
    const min = +(args['mitta-min'] || 10), until = Date.now() + min * 60e3;
    const layers = ['total', 'low', 'mid', 'high', 'fog', 'total'];
    const cams = await page.evaluate(async () => { if(!state.camerasOn) $('camerasBtn').click(); for(let i = 0; i < 50 && !state.cameras; i++) await new Promise(r => setTimeout(r, 100));
      closeMenu(); return (state.cameras || []).slice(0, 6).map(c => c.id); });
    let k = 0;
    while(Date.now() < until){
      for(let h = 0; h <= steps && Date.now() < until; h += 1){ await slider(h); await page.waitForTimeout(60); }
      await page.evaluate(l => setCloudLayer(l), layers[k % layers.length]);
      await page.evaluate(() => { setInfoOpen(true); selectInfoTab('tabBtnNight'); });
      await page.waitForTimeout(400);
      await page.evaluate(() => { selectInfoTab('tabBtn7d'); });
      await page.waitForTimeout(300);
      await page.evaluate(() => setInfoOpen(false));
      if(cams.length){ await page.evaluate(id => openCameraCard(id), cams[k % cams.length]); await page.waitForTimeout(800); await page.evaluate(() => closeCameraCard()); }
      for(let h = steps; h >= 0 && Date.now() < until; h -= 1){ await slider(h); await page.waitForTimeout(60); }
      k++;
    }
    await page.evaluate(() => setCloudLayer('total'));
    await waitLoaded();
    out.kierroksia = k;
    out.loppu = await heap();
    out.lopuksiLammin6x = await scrubWarm(6);
    console.log('MITTA ' + JSON.stringify(out));
  },
  // Vaihe 4 (2.16) toimintatesti: muistiraja (pieneksi asetettuna), kerroshilan vapautus valinnan vaihtuessa,
  // uudelleenpurku välimuistista ILMAN verkkohakua ja tämän yön tunnit muistissa. --offline --mitta --model=harmonie.
  'muisti-vapautus': async page => {
    const fail = m => { throw new Error('muisti-vapautus: ' + m); };
    const req = []; page.on('request', r => { if(/clouds-harmonie-.*step\d+\.json/.test(r.url())) req.push(r.url()); });
    await page.waitForFunction(() => window.map && state.cloudGrid && state.cloudGrid.model === 'harmonie', null, {timeout: 30000});
    await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); STEP_MEM.cloud = 5; state.cloudGrid.stepCap = 5; });
    const scrub = async () => { const mx = Math.min(24, await page.evaluate(() => +$('timeSlider').max));
      for(let h = 0; h <= mx; h++){ await page.evaluate(h => { const s = $('timeSlider'); s.value = h; s.dispatchEvent(new Event('input', {bubbles: true})); }, h); await page.waitForTimeout(150); }
      await page.waitForFunction(() => { const g = state.cloudGrid; return g.pending.size === 0 && (!g.layerGrid || g.layerGrid.pending.size === 0); }, null, {timeout: 60000}); await page.waitForTimeout(800); };
    await scrub();
    const a = await page.evaluate(() => { const g = state.cloudGrid, night = tonightSteps(g);
      return {n: g.steps.size, night: night ? night.size : 0, nightIn: night ? [...night].every(i => g.steps.has(i) || i >= g.times.length) : null, freed: STEP_MEM.freed}; });
    if(a.freed < 1) fail('muistiraja ei vapauttanut ' + JSON.stringify(a));
    if(a.n > 5 + a.night + 2) fail('liikaa askelia ' + JSON.stringify(a));
    const n1 = req.length;
    await scrub();   // takaisin vapautettuihin: välimuistista, ei verkosta
    const b = {uudetHaut: req.length - n1};
    if(b.uudetHaut) fail('vapautettu askel haettiin verkosta ' + JSON.stringify(req.slice(n1, n1 + 3)));
    await page.evaluate(() => setCloudLayer('high')); await scrub();
    const c = await page.evaluate(() => state.cloudGrid.layerGrid.steps.size);
    await page.evaluate(() => setCloudLayer('total')); await page.waitForTimeout(300);
    const d = await page.evaluate(() => state.cloudGrid.layerGrid.steps.size);
    if(c < 5 || d !== 0) fail('kerroshila ei vapautunut ' + c + ' -> ' + d);
    const n2 = req.length; await page.evaluate(() => setCloudLayer('high')); await scrub();
    if(req.length !== n2) fail('kerrosaskel haettiin verkosta uudelleen');
    await page.screenshot({path: page.__shot('kerros')});
    console.log('muisti-vapautus OK ' + JSON.stringify({...a, ...b, kerrosEnnen: c, kerrosVapautettu: d, worker: await page.evaluate(() => PNG_WORKER.done)}));
  },
  // Kamerakortti taustalla (2.12, 2.13): video ja ajastin pois piilossa, takaisin samaan korttiin näkyviin palatessa.
  'kevyys-tausta': async page => {
    await kokeiluCams(page);
    await page.evaluate(() => openCameraCard('kilpisjarvi')); await page.waitForTimeout(1500);
    const st = () => page.evaluate(() => ({card: state.openCameraId, video: !!$('cameraCardThumbWrap').querySelector('iframe') || (typeof ytN !== 'undefined' && !!ytN.on), timer: !!state.cameraRefreshTimer}));
    const setHidden = h => page.evaluate(h => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h});
      Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => h ? 'hidden' : 'visible'}); document.dispatchEvent(new Event('visibilitychange')); }, h);
    const a = await st(); await setHidden(true); await page.waitForTimeout(300); const b = await st();
    await setHidden(false); await page.waitForTimeout(600); const c = await st();
    // Ajastinvuoto (2.13): kortti suljetaan oEmbed-haun aikana (vastaus viivästetty 1,5 s) -> ajastin ei saa jäädä käyntiin.
    await page.evaluate(() => closeCameraCard());
    await page.route('**/oembed**', async r => { await new Promise(res => setTimeout(res, 1500)); r.fulfill({status: 200, contentType: 'application/json', body: '{"author_name":"x"}'}); });
    await page.evaluate(() => { openCameraCard('levi'); });
    await page.waitForTimeout(300); await page.evaluate(() => closeCameraCard());
    await page.waitForTimeout(2500);
    const vuoto = await page.evaluate(() => !!state.cameraRefreshTimer);
    console.log('KEVYYS-TAUSTA ' + JSON.stringify({auki: a, taustalla: b, palattua: c, ajastinJaiKayntiin: vuoto}));
  },
  // OVATION pikselivertailuun: vain revontulet, kiinteä näkymä (z3 ja z5). Kuvat -ovation-z3/-z5.
  'ovation-pikseli': async page => {
    await page.waitForFunction(() => window.map && state.ovation && map.getLayer('ovation'), null, {timeout: 20000});
    for(const z of [3, 5]){
      await page.evaluate(z => { setWindOn(false); map.jumpTo({center: [20, 67], zoom: z}); }, z);
      await page.evaluate(() => new Promise(r => { map.once('idle', r); setTimeout(r, 3000); })); await page.waitForTimeout(400);
      await page.screenshot({path: page.__shot ? page.__shot('ovation-z' + z) : undefined}).catch(() => {});
    }
  },
  // 4.15 (22.11.2026): lähdemaininnat (ECMWF ©, muutos ja vastuuvapaus, DWD, IRF) ja avoimen lähdekoodin lisenssit.
  'lisenssit': async page => {
    const fail = m => { throw new Error('lisenssit: ' + m); };
    await page.evaluate(() => openAboutView()); await page.waitForTimeout(900);
    const notes = await page.evaluate(() => [...document.querySelectorAll('#aboutList .about-note')].map(e => e.textContent));
    if(!notes.some(n => /ECMWF/.test(n)) || notes.length < 2) fail('maininnat ' + JSON.stringify(notes));
    if(!(await page.evaluate(() => /European Centre for Medium-Range Weather Forecasts/.test($('aboutList').textContent)))) fail('ECMWF ©');
    await page.click('#ossDetails > summary');
    await page.waitForFunction(() => document.querySelectorAll('#ossList .oss-item').length > 50, null, {timeout: 5000}).catch(() => fail('luettelo ei latautunut'));
    await page.evaluate(() => { const d = document.querySelector('#ossList .oss-item'); d.open = true; $('ossDetails').scrollIntoView({block: 'start'}); });
    const n = await page.evaluate(() => document.querySelectorAll('#ossList .oss-item').length);
    await page.waitForTimeout(300);
    console.log('lisenssit OK:', n, 'osaa,', notes.length, 'mainintaa');
  },
  'logo-tietoja':    async page => { await glassMap(page); await page.evaluate(() => openAboutView()); await page.waitForTimeout(900); },
  // Aika-akseli 12 h -muodossa (2026-10-30): merkinnät eivät saa mennä päällekkäin 360 px:ssä.
  'lasi-yo-12h': async page => { await page.evaluate(() => setUnit('clock', '12')); await glassMap(page); await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.click('#tabBtnNight'); await page.waitForTimeout(900);
    const ok = await page.evaluate(() => { const r = [...document.querySelectorAll('#nightChart .ch-axis')].map(e => e.getBoundingClientRect());
      return r.every((a, i) => i === 0 || a.left >= r[i-1].right + 2); });
    if(!ok) throw new Error('lasi-yo-12h: aika-akselin merkinnät päällekkäin'); console.log('lasi-yo-12h: akseli OK'); },
  'alaikkuna-toiminta': async page => {
    const fail = m => { throw new Error('alaikkuna: ' + m); };
    const box = () => page.evaluate(() => { const r = $('layerMenu').getBoundingClientRect(), m = $('menus').getBoundingClientRect(), cs = getComputedStyle($('layerMenu')); return {top: r.top, bottom: r.bottom, h: r.height, H: innerHeight, open: $('layerMenu').classList.contains('open'), tf: cs.transform, mt: m.top, mb: m.bottom, par: $('layerMenu').parentElement.id, pos: cs.position}; });
    await page.click('#infoBar'); await page.waitForTimeout(1100);
    await page.evaluate(() => $('info').classList.remove('full')); await page.waitForTimeout(500);   // puolikas: ☰ näkyy
    await page.click('#menuBtn'); await page.waitForTimeout(1100);   // ☰ avaa tasovalikon, infoikkuna sulkeutuu
    await page.waitForFunction(() => getComputedStyle($('layerMenu')).transform === 'none', null, {timeout: 5000}).catch(() => {});
    let b = await box();
    // 2026-10-30 (päätös 8): avautuu täyteen korkeuteen, ei alarakoa (ikkuna jatkuu näytön alareunaan).
    const gap = b.H - b.bottom;
    if(!b.open || Math.abs(gap) > 1 || !(await page.evaluate(() => $('layerMenu').classList.contains('full')))) fail('ei täyskorkeana ' + JSON.stringify(b));
    if(await page.evaluate(() => state.infoOpen)) fail('infoikkuna jäi auki');
    const g = await page.locator('#lmGrip').boundingBox();
    const drag = async (dy, steps = 8) => { await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down();
      for(let i = 1; i <= steps; i++){ await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + dy * i / steps); await page.waitForTimeout(40); }
      await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1100); };
    // 2026-10-31: tasovalikko aina täysi tai kiinni. Lyhyt hidas veto -> takaisin täyteen, pitkä -> kiinni.
    await drag(b.H * 0.12, 16);
    b = await box();
    if(!b.open || !(await page.evaluate(() => $('layerMenu').classList.contains('full'))) || Math.abs(b.H - b.bottom) > 1) fail('lyhyt veto ei palannut täyteen ' + JSON.stringify(b));
    const g2 = await page.locator('#lmGrip').boundingBox(); Object.assign(g, g2);
    await drag(b.H * 0.4, 16);
    b = await box();
    if(b.open) fail('veto alas ei sulkenut');
    await page.click('#menuBtn'); await page.waitForTimeout(1100);
    await page.click('#lmGrip'); await page.waitForTimeout(900);
    if((await box()).open) fail('kahvan napautus ei sulkenut');
    await page.click('#menuBtn'); await page.waitForTimeout(1100);
    await page.screenshot({path: page.__shot ? page.__shot('x') : undefined}).catch(() => {});
    await page.evaluate(() => setInfoOpen(true)); await page.waitForTimeout(1100);   // alapalkki on alaikkunan alla
    if(await page.evaluate(() => state.openMenu)) fail('infoikkunan avaus ei sulkenut tasovalikkoa');
    await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(300);
    await page.click('#menuBtn'); await page.waitForTimeout(1100);
    if(await page.evaluate(() => getComputedStyle(document.querySelector('#menuBtn .mb-l1')).transform) !== 'none') fail('☰ muuttui X:ksi');
    await page.click('#lmClose'); await page.waitForTimeout(700);
    if(await page.evaluate(() => state.openMenu)) fail('X ei sulkenut');
    console.log('alaikkuna-toiminta: OK');
  },
  // Haptiikka napeissa (2026-10-31, päätös 25): kaikki kytkimet, X, välilehdet ja ikkunan napsahdus -> palaute;
  // pikapalkki, pillerit ja Oma sijainti / Valittu piste -> ei; "haptiikka pois" hiljentää kaiken.
  'haptiikka-napit': async page => {
    const fail = m => { throw new Error('haptiikka-napit: ' + m); };
    const hap = () => page.evaluate(() => { const h = window.__hap.slice(); window.__hap.length = 0; return h; });
    const sel = h => h.filter(x => x === 'selectionChanged').length, imp = h => h.filter(x => x === 'impact').length;
    const expect = async (what, want) => { await page.waitForTimeout(250); const h = await hap();
      const got = want === 'sel' ? sel(h) === 1 && !imp(h) : want === 'imp' ? imp(h) === 1 && !sel(h) : h.length === 0;
      if(!got) fail(what + ': odotettiin ' + want + ', saatiin ' + JSON.stringify(h)); console.log('haptiikka-napit: ' + what + ' OK'); };
    await page.waitForTimeout(400); await hap();
    await page.click('#cloudsBtn'); await expect('pikapalkki', 'none');
    await page.click('#menuBtn'); await page.waitForTimeout(800); await hap();
    for(const act of ['aurora', 'cameras', 'windToggle', 'clouds']){
      await page.click('#lmBody .lm-swbtn[data-act="' + act + '"]'); await expect('kytkin ' + act, 'sel');
      await page.click('#lmBody .lm-row.lm-grow[data-act="' + act + '"]'); await expect('kytkinrivi ' + act, 'sel');
    }
    await page.click('#lmBody .lm-pill[data-act="cloud"]:not(.sel)'); await expect('pilleri', 'none');
    await page.click('#lmBody [data-act="settings"]'); await page.waitForTimeout(400); await hap();
    // Päätös 103: Näytä pikapalkki -kytkin poistettu; asetusikkunan kytkimiä ei tässä tilassa enää ole näkyvissä.
    await page.click('#lmClose'); await expect('X tasovalikko', 'imp');
    await page.evaluate(() => setInfoOpen(true)); await page.waitForTimeout(800); await hap();
    await page.click('#tabBtnNight'); await expect('välilehti', 'sel');
    await page.click('#tabBtnNight'); await expect('sama välilehti', 'none');
    await page.evaluate(() => { setPoint(66, 25); state.infoMode = 'own'; renderInfo(); }); await page.waitForTimeout(300); await hap();
    await page.click('#locPointBtn'); await expect('Oma sijainti / Valittu piste', 'none');
    await page.click('#infoGrip'); await expect('kahva (napsahdus)', 'imp');
    await page.click('#infoClose'); await expect('X infoikkuna', 'imp');
    await page.evaluate(() => { hapticsOn = false; }); await page.click('#menuBtn'); await page.waitForTimeout(700); await hap();
    await page.click('#lmBody .lm-swbtn[data-act="aurora"]'); await page.click('#lmClose'); await expect('haptiikka pois', 'none');
  },
  // Tilakuvat (päätös 27): pikapalkki, X, välilehtien alleviivaus, kytkimet; alleviivaus valitun välilehden kohdalla.
  'napit-ilme': async page => { await glassMap(page); await page.evaluate(() => { if(!state.camerasOn) toggleCameras(); }); await page.waitForTimeout(600);
    await page.click('#infoBar'); await page.waitForTimeout(600); await page.evaluate(() => $('info').classList.remove('full'));
    await page.click('#tabBtnNight'); await page.waitForTimeout(900);
    const r = await page.evaluate(() => { const i = $('tabInd').getBoundingClientRect(), b = $('tabBtnNight').getBoundingClientRect(); return {il: i.left, iw: i.width, bl: b.left, bw: b.width}; });
    if(Math.abs(r.il - r.bl) > 1 || Math.abs(r.iw - r.bw) > 1) throw new Error('napit-ilme: alleviivaus väärässä kohdassa ' + JSON.stringify(r));
    console.log('napit-ilme: alleviivaus OK'); },
  // Kontrasti (päätös 27): pikapalkki valkoisen pilven ja satelliittikuvan päällä, kamerat päällä (aktiivinen rengas).
  'napit-pilvi': async page => { await glassMap(page); await page.evaluate(() => { if(!state.camerasOn) toggleCameras(); map.jumpTo({center: [18, 67], zoom: 4.2}); }); await page.waitForTimeout(1200); },
  'napit-sat': async page => { await satView(page); await page.evaluate(() => { if(!state.camerasOn) toggleCameras(); }); await page.waitForTimeout(800); },
  // Alivalikon napit (rivi pikapalkin vieressä) samalla ilmeellä kuin pikapalkki (päätös 27).
  'napit-alivalikko': async page => { await glassMap(page); await page.click('#camerasBtn'); await page.waitForTimeout(700);
    const r = await page.evaluate(() => { const a = getComputedStyle($('cameraGridOpenBtn')), f = getComputedStyle($('camerasBtn'));
      return {same: a.backgroundImage === f.backgroundImage && a.boxShadow === f.boxShadow, a: a.backgroundImage, f: f.backgroundImage}; });
    if(!r.same) throw new Error('napit-alivalikko: eri ilme ' + JSON.stringify(r));
    console.log('napit-alivalikko: OK'); },
  'napit-kytkimet': async page => { await glassMap(page); await page.click('#menuBtn'); await page.waitForTimeout(900);
    const k = await page.evaluate(() => { const t = document.querySelector('#lmBody .sw-track').getBoundingClientRect(), n = document.querySelector('#lmBody .sw-knob').getBoundingClientRect(); return {tw: t.width, th: t.height, kw: n.width}; });
    if(k.tw !== 51 || k.th !== 31 || k.kw !== 27) throw new Error('napit-kytkimet: koko ' + JSON.stringify(k));
    console.log('napit-kytkimet: koko OK ' + JSON.stringify(k)); },
  // Revontulihälytykset vaihe 1 (2026-11-02, päätökset 29 ja 30): simuloitu FirebaseMessaging (window.__push).
  // Lupa + selitys, tilaukset (oma sijainti Oulu + paikat, sama ruutu = yksi aihe), paikan poisto, kieli,
  // ilmoituksen napautus ja Ilmainen-tila (kaikki perutaan). Lopuksi kuva asetuksista hälytykset päällä.
  'halytykset': async page => {
    const fail = m => { throw new Error('halytykset: ' + m); };
    // Päätös 56: 6 aihetta ruutua kohti (now/bz × h/n/v, oletus Herkkä) -> verrataan kieli + ruutu -osaa
    const topics = () => page.evaluate(() => [...new Set(alerts.topics.map(x => x.replace(/_(now|bz)_[hnv]$/, '')))].sort());
    const settle = () => page.evaluate(() => alerts.chain).then(() => page.waitForTimeout(150));
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('settingsPanel'); }); await page.waitForTimeout(600);
    if(await page.evaluate(() => $('alertsNavRow').hidden)) fail('rivi piilossa sovelluksessa');
    if(await page.evaluate(() => $('alertsSum').textContent) !== 'Pois') fail('yhteenveto pois: ' + await page.evaluate(() => $('alertsSum').textContent));
    await page.click('#alertsNavRow'); await page.waitForTimeout(400);
    if(await page.evaluate(() => $('alertsView').hidden)) fail('näkymä ei auennut');
    if(await page.evaluate(() => $('alertsSwitch').getAttribute('aria-checked')) !== 'false') fail('oletuksena päällä');
    await page.click('#alertsSwitch'); await page.waitForTimeout(300);
    if(!await page.evaluate(() => document.body.classList.contains('pl-dlg'))) fail('lupaselitys ei auennut');
    await page.screenshot({path: page.__shot ? page.__shot('lupa') : undefined}).catch(() => {});
    await page.click('#placeDlgCancel'); await page.waitForTimeout(200);
    if(await page.evaluate(() => alerts.on || window.__push.some(x => x.fn === 'requestPermissions'))) fail('peruutus kytki päälle');
    await page.click('#alertsSwitch'); await page.waitForTimeout(300); await page.click('#placeDlgOk'); await page.waitForTimeout(300); await settle();
    if(!await page.evaluate(() => alerts.on)) fail('ei päällä luvan jälkeen');
    let tp = await topics();
    if(JSON.stringify(tp) !== '["al2_fi_310_205"]') fail('oma sijainti Oulu: ' + JSON.stringify(tp));
    // Paikat: Oulu (sama ruutu kuin oma sijainti) + Kilpisjärvi
    await page.click('#alertsBody [data-alert="p-oulu"]'); await page.click('#alertsBody [data-alert="p-kilpis"]'); await settle();
    tp = await topics();
    if(JSON.stringify(tp) !== '["al2_fi_310_205","al2_fi_318_200"]') fail('paikat: ' + JSON.stringify(tp));
    const subs = await page.evaluate(() => window.__push.filter(x => x.fn === 'subscribeToTopic').map(x => x.arg.topic));
    if(subs.length !== 12 || new Set(subs).size !== 12) fail('tuplatilaus: ' + JSON.stringify(subs));
    if(!await page.evaluate(() => JSON.parse(localStorage.getItem('cap-pref:rv-alerts')).places.length === 2)) fail('tallennus');
    await page.screenshot({path: page.__shot ? page.__shot('paalla') : undefined}).catch(() => {});
    // Päätös 61: nimitaulu ruutu -> nimet natiiville (Preferences rv-alert-names), oma sijainti ensin, listan järjestys
    const names = () => page.evaluate(() => { const r = localStorage.getItem('cap-pref:rv-alert-names'); return r ? JSON.parse(r).cells : null; });
    const pn = await page.evaluate(() => Object.fromEntries(places.list.map(p => [p.id, p.name])));
    let nm = await names();
    if(JSON.stringify(nm) !== JSON.stringify({'310_205': ['Oma sijainti', pn['p-oulu']], '318_200': [pn['p-kilpis']]})) fail('nimitaulu: ' + JSON.stringify(nm));
    // Yli kaksi samassa ruudussa -> "Oma sijainti + 3"; otsikon muoto sama kuin Androidissa
    await page.evaluate(() => { savePlaces(AuroraCore.placesAdd(AuroraCore.placesAdd(places.list, {name: 'Toppila', lat: 65.03, lon: 25.42}).places, {name: 'Hietasaari', lat: 65.02, lon: 25.43}).places);
      alerts.places = [...alerts.places, ...places.list.filter(p => /Toppila|Hietasaari/.test(p.name)).map(p => p.id)]; alertsSave(); alertsSync(); });
    await settle(); nm = await names();
    if(JSON.stringify(nm['310_205']) !== JSON.stringify(['Oma sijainti', pn['p-oulu'], 'Toppila', 'Hietasaari'])) fail('neljä nimeä: ' + JSON.stringify(nm));
    const ttl = await page.evaluate(n => AuroraCore.alertTitleWithNames('Revontulia', n), nm['310_205']);
    if(ttl !== 'Oma sijainti + 3: Revontulia') fail('otsikko ' + ttl);
    await page.evaluate(() => { const ids = places.list.filter(p => /Toppila|Hietasaari/.test(p.name)).map(p => p.id);
      let l = places.list; for(const id of ids) l = AuroraCore.placesRemove(l, id); savePlaces(l); }); await settle();
    // Napautus (päätös 60): ei infoikkunaa; ilman raportin arvoja (vanha viesti) ei ikkunaa eikä kartan siirtoa
    await page.evaluate(() => { closeMenu(); window.__pushEmit('notificationActionPerformed', {actionId: 'tap', notification: {data: {view: 'night', cell: '318_200'}}}); });
    await page.waitForTimeout(1500);
    const tap = await page.evaluate(() => ({open: state.infoOpen, tab: $('tabBtnNow').getAttribute('aria-selected'), pt: state.point}));
    if(tap.open || await page.evaluate(() => $('alertSurveyBackdrop').classList.contains('open'))) fail('napautus: ' + JSON.stringify(tap));
    await page.evaluate(() => setInfoOpen(false));
    // Paikan poisto -> Kilpisjärven aihe pois
    await page.evaluate(() => savePlaces(AuroraCore.placesRemove(places.list, 'p-kilpis'))); await settle();
    tp = await topics(); if(JSON.stringify(tp) !== '["al2_fi_310_205"]') fail('poisto: ' + JSON.stringify(tp));
    nm = await names(); if(JSON.stringify(nm) !== JSON.stringify({'310_205': ['Oma sijainti', pn['p-oulu']]})) fail('nimitaulu poiston jälkeen: ' + JSON.stringify(nm));
    // Kieli -> aiheet englanniksi
    await page.evaluate(() => setLanguage('en')); await settle();
    tp = await topics(); if(JSON.stringify(tp) !== '["al2_en_310_205"]') fail('kieli: ' + JSON.stringify(tp));
    nm = await names(); if(nm['310_205'][0] !== 'Your location') fail('nimitaulu kielellä en: ' + JSON.stringify(nm));
    // es ja fr omina aiheinaan (26.11.2026): en -> es vaihtaa tilauksen, ei tuplia
    await page.evaluate(() => setLanguage('es')); await settle();
    tp = await topics(); if(JSON.stringify(tp) !== '["al2_es_310_205"]') fail('es: ' + JSON.stringify(tp));
    await page.evaluate(() => setLanguage('fr')); await settle();
    tp = await topics(); if(JSON.stringify(tp) !== '["al2_fr_310_205"]') fail('fr: ' + JSON.stringify(tp));
    await page.evaluate(() => setLanguage('zh-Hans')); await settle();
    tp = await topics(); if(JSON.stringify(tp) !== '["al2_zh_310_205"]') fail('zh: ' + JSON.stringify(tp));
    await page.evaluate(() => setLanguage('fi')); await settle();
    // Ilmainen-tila -> kaikki perutaan, PRO-merkki näkyy, kytkin avaa Pro-ikkunan
    await page.evaluate(() => setProTestMode('free')); await settle();
    tp = await topics(); if(tp.length) fail('ilmainen: ' + JSON.stringify(tp));
    if(await page.evaluate(() => $('alertsPro').hidden)) fail('PRO-merkki puuttuu');
    if(await page.evaluate(() => $('alertsNavPro').hidden)) fail('PRO-merkki puuttuu rivistä');
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('alertsView'); }); await page.waitForTimeout(400);
    await page.click('#alertsSwitch'); await page.waitForTimeout(300);
    if(!await page.evaluate(() => document.body.classList.contains('pro-sheet'))) fail('Pro-ikkuna ei auennut');
    await page.evaluate(() => { closeProSheet(); setProTestMode('open'); }); await settle();
    tp = await topics(); if(tp.length !== 1) fail('takaisin auki: ' + JSON.stringify(tp));
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('alertsView'); }); await page.waitForTimeout(500);
    console.log('halytykset: OK');
  },
  // Hälytysasetukset omana näkymänä (päätös 39, 2026-11-10): simuloitu iOS (FirebaseMessaging + AppLauncher).
  // Rivi + yhteenveto, takaisin = Asetukset, X = kiinni, alaosiot piiloon kytkin pois, lupa evätty -> viesti +
  // Avaa asetukset (app-settings:), sijainti puuttuu, kehitystiedot vain testitilassa, rivit >= 44 px.
  // 4.9 (22.11.2026): paikka hälytysalueen ulkopuolella (Reykjavík) -> kytkimen alla ilmoitus, selitys, ei aiheita.
  'halytysalue': async page => {
    const fail = m => { throw new Error('halytysalue: ' + m); };
    await page.waitForFunction(() => typeof alerts !== 'undefined' && alerts.loaded, null, {timeout: 10000});
    await page.evaluate(() => {
      places.list.push({id: 'p-rvk', name: 'Reykjavík', lat: 64.15, lon: -21.94, createdAt: 2, updatedAt: 2});
      alerts.places = [...alerts.places, 'p-rvk']; openMenu('layerMenu'); setLmView('alertsView'); renderAlerts();
    });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => ({rvk: document.querySelector('[data-alert="p-rvk"]').textContent, kil: document.querySelector('[data-alert="p-kilpis"]').textContent,
      note: !!document.querySelector('#alertsBody .al-region'), topics: Object.values(alertsWanted()).flatMap(e => e.ids), sum: $('alertsSum').textContent}));
    if(!/ulkopuolella/.test(r.rvk) || /ulkopuolella/.test(r.kil) || !r.note) fail('näkymä ' + JSON.stringify(r));
    if(r.topics.includes('p-rvk') || !r.topics.includes('p-kilpis')) fail('aiheet ' + JSON.stringify(r.topics));
    console.log('halytysalue OK:', r.rvk, '|', r.sum);
  },
  // Aurora Atlas Guide, versio 2 (§9.9): pikapalkin nappi -> syötteet -> lähtöpaikka (kartalta / oma paikka) -> analyysi ->
  // tulokset kartalla ja vedettävässä paneelissa. Synteettiset kohdepaikat tai oikea tiedosto:
  //   node scripts/screenshots.mjs --offline --sizes=360x640,430x932 --states=guide [--guide-file=kohdepaikat_test.geojson] [--guide=virhe] [--lang=en]
  // Guiden laskenta-aika koko Lapin kokoisella tiedostolla (n. 60 000 paikkaa, päätös 142) hidastetulla suorittimella:
  //   node scripts/screenshots.mjs --offline --sizes=360x640 --states=guide-nopeus --guide=iso
  'guide-nopeus': async page => {
    await page.waitForFunction(() => typeof places !== 'undefined' && !places.loading && state.cloudGrid && map && map.loaded(), null, {timeout: 20000});
    const cdp = await page.context().newCDPSession(page), out = [];
    await page.evaluate(() => { state.ownLoc = {lat: 66.50, lon: 25.73}; haptic.call = () => {}; });
    // viimeinen = yläraja: talvitiesuodatus pois ja KAIKKI lohkot pisteytetään (ei aluetason karsintaa)
    for(const [rate, drive, all] of [[1, 360], [4, 360], [6, 360], [6, 120], [6, 360, true]]){   // yläraja: kaikki lohkot, mutta pisteytettäviä enintään GUIDE.scoreMax
      await page.evaluate(([d, all]) => { AuroraCore.GUIDE.block.top = all ? 999 : 6; guide.o = {driveMin: d, window: [17, 29], places: 'both', order: 'best', allRoads: !!all, start: {kind: 'own'}}; guide.res = null; if(!guide.open) guideOpen(); guideSetMode('form'); guideRender(); }, [drive, all]);
      await cdp.send('Emulation.setCPUThrottlingRate', {rate});
      await page.evaluate(() => guideRun());
      await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 300000});
      await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
      out.push(await page.evaluate(([rate, drive]) => ({hidastus: rate, ajoaikaMin: drive, kaikkiLohkot: AuroraCore.GUIDE.block.top > 6, laskentaMs: Math.round(guide.ms), latausJaLaskentaMs: Math.round(guide.wait), ...guide.res.counts, malleja: guide.res.models}), [rate, drive]));
      console.log('    guide-nopeus: ' + JSON.stringify(out[out.length - 1]));
    }
    if(out[0].pre < 50000) throw new Error('guide-nopeus: aja valinnalla --guide=iso (paikkoja ' + out[0].pre + ')');
    if(out.some(o => o.laskentaMs > 20000)) throw new Error('guide-nopeus: laskenta yli 20 s');
  },
  // Reitti osuuksittain (14.12.2026): koko reitin haku epäonnistuu (piste yli 5 km tiestä) -> osuudet erikseen, epäonnistunut osuus
  // suorana, muut teitä pitkin; kävelymatka tieltä paikalle valkoisena katkoviivana. Reitti-Worker simuloidaan (page.route).
  'guide-reitti': async page => {
    const fail = m => { throw new Error('guide-reitti: ' + m); };
    const calls = [], legs = [], tries = new Map();
    let live = 0, maxLive = 0;
    const ok = (route, a, b) => {
      // tie: mutka lähtöpisteestä, päättyy ~300 m ennen paikkaa (-> kävelyviiva)
      const end = [b[0] - 0.006, b[1] - 0.001], mid = [a[0] + (b[0] - a[0]) * 0.5 + 0.05, a[1] + (b[1] - a[1]) * 0.5];
      return route.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
        body: JSON.stringify({c: [[a[0] + 0.002, a[1]], mid, end], w: [0, 2], km: 40, min: 35, legs: [{km: 40, min: 35}]})});
    };
    const err = (route, st, b) => route.fulfill({status: st, body: b, headers: {'access-control-allow-origin': '*'}});
    // 14.12.2026: osuudet haetaan peräkkäin (ei rinnakkain) ja tilapäinen 503 uusitaan. 1. osuus: 503 ensin, sitten ok; 2. osuus: 422 (ei tietä).
    await page.route('**/reitti?p=*', async route => {
      const q = new URL(route.request().url()).searchParams.get('p'), pts = q.split(';').map(s => s.split(',').map(Number));
      calls.push(pts.length); live++; maxLive = Math.max(maxLive, live);
      await new Promise(r => setTimeout(r, 120)); live--;
      if(pts.length > 2) return err(route, 422, 'upstream 404 2010');
      if(!tries.has(q)){ tries.set(q, 0); legs.push(q); }
      const n = tries.get(q) + 1, li = legs.indexOf(q); tries.set(q, n);
      if(li === 0 && n === 1) return err(route, 503, 'upstream 429');
      if(li === 1) return err(route, 422, 'upstream 404 2010');
      return ok(route, pts[0], pts[1]);
    });
    await page.waitForFunction(() => typeof places !== 'undefined' && !places.loading && state.cloudGrid && map && map.loaded(), null, {timeout: 20000});
    await page.evaluate(() => {
      setProTestMode('guide');
      state.ownLoc = {lat: 66.50, lon: 25.73}; state.infoMode = 'own'; drawOwnMarker();
      guide.o = {driveMin: 90, window: [17, 29], places: 'both', order: 'best', start: {kind: 'own'}};
      map.jumpTo({center: [25.73, 66.5], zoom: 6});
    });
    await page.click('#guideBtn'); await page.waitForTimeout(450);
    await page.click('#guideRun'); await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000});
    await page.waitForFunction(() => !guideAnim, null, {timeout: 8000});
    const nb = await page.evaluate(() => guide.res.plan && !guide.res.plan.none ? guide.res.plan.beads.length : 0);
    if(nb < 2) fail('testidata antoi alle 2 helmeä (' + nb + '), osuuksittaista hakua ei voi testata');
    await page.waitForFunction(() => guide.res.route, null, {timeout: 8000}).catch(() => fail('reittiä ei koottu, haut ' + JSON.stringify(calls)));
    const r = await page.evaluate(() => { const m = guide.res.route.main, f = map.getSource('guide-anim')._data.features;
      return {straight: m.straight, legs: m.legs.length, walks: f.filter(x => x.properties.kind === 'walk').length,
        dash: map.getPaintProperty('guide-walk', 'line-dasharray'), col: map.getPaintProperty('guide-walk', 'line-color'),
        note: document.querySelector('#guideReport .gd-card .gd-tiny').textContent}; });
    if(calls[0] < 3 || r.straight !== 1 || r.legs !== nb) fail(JSON.stringify({calls, r}));
    if(maxLive > 1) fail('osuudet haettiin rinnakkain (' + maxLive + ')');
    if(tries.get(legs[0]) !== 2) fail('1. osuuden 503 ei uusittu ' + JSON.stringify([...tries.values()]));
    if(tries.get(legs[1]) !== 1) fail('422 uusittiin ' + JSON.stringify([...tries.values()]));
    // Pekka 14.12.: näkyvyysanalyysi paikkakortin silmästä ja sulkeminen -> reitti palaa kartalle.
    const routeOn = () => page.evaluate(() => { const f = map.getSource('guide-anim') && map.getSource('guide-anim')._data.features || [];
      return f.filter(x => x.properties.kind === 'view' || x.properties.kind === 'transit').length; });
    await page.evaluate(() => guideViewOpen(guide.res.plan.beads[0])); await page.waitForTimeout(500);
    // Puhelimella tiilet ehtivät latautua -> Guiden sulkeminen tyhjentää nauhan; offline-ilmakuvan tiilet eivät lataudu, joten tyhjennetään itse.
    await page.evaluate(() => { const f = map.isStyleLoaded; map.isStyleLoaded = () => true; guideDebugDraw(); map.isStyleLoaded = f; });
    if(await routeOn()) fail('nauha ei tyhjentynyt Guiden sulkeutuessa');
    // Puhelimella pohjakartan tiilet latautuvat vielä sulkiessa -> isStyleLoaded() false (offline-tiilet ovat heti valmiit, joten simuloidaan).
    await page.evaluate(() => { const f = map.isStyleLoaded; map.isStyleLoaded = () => false; closeViewTool(); setTimeout(() => { map.isStyleLoaded = f; }, 600); });
    await page.waitForTimeout(800);
    if(!(await page.evaluate(() => guide.open))) fail('Guide ei avautunut uudelleen');
    if(!(await routeOn())) fail('reitti katosi näkyvyysanalyysin jälkeen');
    if(!r.walks || String(r.col).toUpperCase() !== '#FFFFFF' || !r.dash) fail('kävelyviiva ' + JSON.stringify(r));
    if(LANG === 'fi' && !/linnuntietä/.test(r.note)) fail('huomautus ' + r.note);
    await page.evaluate(() => { guide.snap = 'small'; guideApplyHeight(guideSnapPx('small')); guideFit && guideFit(); }).catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({path: page.__shot ? page.__shot('koko') : undefined}).catch(() => {});
    // Päätös 163 (15.12.2026): kaikki suunnat pilvessä -> ei paikkoja, merkkejä, nauhaa eikä reittiä; viesti guide.noGap.
    const n0 = calls.length;
    const none = await page.evaluate(async () => {
      const orig = guideCloudsAt; window.__r0 = guide.res;
      guideCloudsAt = (lat, lon, at) => { const v = orig(lat, lon, at); return {...v, vals: v.vals.map(x => x == null ? x : 95)}; };
      try{ guideCompute(); }finally{ guideCloudsAt = orig; }
      guideSetMode('results'); guideSetSnap('half'); renderGuideReport(); guideMarkersDraw(); guidePlanDraw(GUIDE_ANIM_END);
      await new Promise(ok => setTimeout(ok, 600));
      const f = map.getSource('guide-anim')._data.features;
      return {none: guide.res.plan.none, places: guide.res.places.length, mk: guide.markers.length, lines: f.filter(x => x.geometry.type === 'LineString').length,
        items: document.querySelectorAll('#guideReport .gd-item').length, card: !!document.querySelector('#guideReport .gd-card'),
        msg: (document.querySelector('#guideReport .gd-none') || {}).textContent, want: t('guide.noGap', {p: guide.res.cloudMax}), nav: !$('guideNav').hidden};
    }).catch(e => ({err: String(e)}));
    if(!none.none || none.places || none.mk || none.lines || none.items || none.card || none.msg !== none.want || none.nav || calls.length !== n0) fail('plan.none ' + JSON.stringify(none));
    await page.screenshot({path: page.__shot ? page.__shot('ei-aukkoa') : undefined}).catch(() => {});
    await page.evaluate(() => { guide.res = window.__r0; guide.planFor = null; guideSetMode('results'); renderGuideReport(); guideMarkersDraw(); guidePlanDraw(GUIDE_ANIM_END); });
    // Lähikuva: kävelyviiva tieltä paikalle (pääkuva).
    await page.evaluate(() => { const w = map.getSource('guide-anim')._data.features.find(x => x.properties.kind === 'walk').geometry.coordinates;
      map.jumpTo({center: [(w[0][0] + w[1][0]) / 2, (w[0][1] + w[1][1]) / 2 - 0.0015], zoom: 14}); });
    await page.waitForTimeout(600);
  },
  // Päätös 165 (15.12.2026): Guiden Alueet-tila (Kehittäjä > Guide-analyysi: Alueet). Isokroni ja reitti simuloituina.
  'segmentit-32': page => STATES['ikkuna-kaavio'](page),
  // 23.12.2026: Applen 8-säteinen latausmerkki tasonapissa ja näkyvyysanalyysin paneelissa (?v111). Tila pakotetaan luokilla.
  // 23.12.2026 (1.1.1, Pekka): latausmerkki napin sisällä tekstin edessä kyltin tilalla. Nappi ei levene eikä teksti
  // siirry; merkki mahtuu napin sisään (reunaväli 4 px) kaikilla korkeuksilla ja km / jalat. Kyltti vasta 5 s jälkeen.
  // Lasinappien hinta (Pekka 23.12.: tasovalikko tökkää noustessa). Aja kahdesti: ilman ja LG_GLASS=1 (+ LG_CPU=4 = hidas puhelin).
  // Mittaa ruutuvälit napautuksesta 900 ms eteenpäin: pisin ruutu, yli 25 ms ruudut ja pääsäikeen pitkät tehtävät.
  'lasi-mittaus': async page => {
    const cdp = await page.context().newCDPSession(page); const cpu = +(process.env.LG_CPU || 1); if(cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', {rate: cpu});
    if(process.env.LG_WARM) await page.evaluate(() => { window.__warm = []; new MutationObserver(ms => { for(const m of ms){ for(const n of m.addedNodes) if(n.classList && n.classList.contains('lg-fablayer')) window.__warm.push(['+', Math.round(performance.now())]); for(const n of m.removedNodes) if(n.classList && n.classList.contains('lg-fablayer')) window.__warm.push(['-', Math.round(performance.now())]); } }).observe(document.body, {childList: true, subtree: true}); window.__warm.push(['start', Math.round(performance.now())]); });
    await page.waitForTimeout(+(process.env.LG_WAIT || 1500));
    if(process.env.LG_WARM) console.log('  esilämmitys:', JSON.stringify(await page.evaluate(() => window.__warm)));
    const rec = () => page.evaluate(() => { window.__fr = []; window.__lt = 0; let last = performance.now(); const t0 = last;
      try{ if(!window.__ltObs){ window.__ltObs = new PerformanceObserver(l => { for(const e of l.getEntries()) window.__lt += e.duration; }); window.__ltObs.observe({entryTypes: ['longtask']}); } }catch(e){}
      const f = (t) => { window.__fr.push(t - last); last = t; if(t - t0 < 900) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const res = () => page.evaluate(() => { const fr = window.__fr.slice(1); return {max: Math.round(Math.max(...fr)), slow: fr.filter(x => x > 25).length, lt: Math.round(window.__lt), n: fr.length}; });
    const tap = async (sel) => { const b = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); await page.mouse.move(b[0], b[1]); await rec(); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(1000); return res(); };
    const acts = {
      'tasovalikko auki': [async () => tap('#menuBtn'), async () => { await page.evaluate(() => closeMenu()); await page.waitForTimeout(600); }],
      'infoikkuna auki': [async () => tap('#infoBar'), async () => { await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(600); }],
      'asetukset': [async () => { await page.evaluate(() => openMenu('layerMenu')); await page.waitForTimeout(700); return tap('#lmBody [data-act="settings"]'); }, async () => { await page.evaluate(() => closeMenu()); await page.waitForTimeout(600); }],
      'pilvinappi': [async () => tap('#cloudsBtn'), async () => { await page.evaluate(() => { if(state.cloudsOn) toggleClouds(); }); await page.waitForTimeout(600); }],
    };
    if(process.env.LG_REP){ for(let i = 0; i < 3; i++){ await rec(); await page.evaluate(() => map.triggerRepaint()); await page.waitForTimeout(1000); console.log('  pelkkä kartan uudelleenpiirto:', JSON.stringify(await res())); } }
    if(process.env.LG_CHK){ const b = await page.evaluate(() => { const r = $('menuBtn').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await page.mouse.move(b[0], b[1]); await page.mouse.down(); await page.waitForTimeout(400);
      console.log('  ☰-linssi:', JSON.stringify(await page.evaluate(() => { const c = document.querySelector('.lg-fablayer .lg-lens'), cv = c && c.querySelector('canvas'); if(!cv) return null; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0, sum = 0; for(let i = 3; i < d.length; i += 4){ if(d[i] > 0) n++; sum += d[i - 1] + d[i - 2] + d[i - 3]; } return {op: c.style.opacity, filled: Math.round(100 * n / (d.length / 4)), avg: Math.round(sum / (d.length / 4) / 3)}; })));
      await page.mouse.up(); await page.waitForTimeout(800); await page.evaluate(() => closeMenu()); await page.waitForTimeout(500); }
    if(process.env.LG_DI){ await page.evaluate(() => { const mc = map.getCanvas(); window.__gl2 = !!mc.getContext('webgl2'); const o = CanvasRenderingContext2D.prototype.drawImage; window.__di = []; CanvasRenderingContext2D.prototype.drawImage = function(...a){ const t = performance.now(); const r = o.apply(this, a); window.__di.push([Math.round(t), Math.round(performance.now() - t), a[0].tagName + ' ' + a[0].width + 'x' + a[0].height]); return r; }; });
      const t0 = await page.evaluate(() => performance.now()); const r = await acts['tasovalikko auki'][0](); console.log('  gl2', await page.evaluate(() => window.__gl2), 'drawImage:', JSON.stringify(await page.evaluate(t0 => window.__di.filter(d => d[0] > t0).map(d => [d[0] - Math.round(t0), d[1], d[2]]), t0)), JSON.stringify(r)); await acts['tasovalikko auki'][1](); }
    if(process.env.LG_PROF){ await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {interval: 200}); await cdp.send('Profiler.start'); await acts['tasovalikko auki'][0](); const {profile} = await cdp.send('Profiler.stop');
      const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])); const dt = profile.timeDeltas; const cnt = new Map(); for(const id of profile.samples) cnt.set(id, (cnt.get(id) || 0) + 1);
      for(const [id, c] of cnt){ const n = byId.get(id); const k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + c * 0.2); }
      console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => '   ' + v.toFixed(1) + ' ms ' + k).join('\n')); await acts['tasovalikko auki'][1](); }
    // LG_IDLE=1 (Pekka 23.12.: kuluttaako lasi laitetta levossa?): 10 s koskematta suorittimen aika, tyylilaskennat ja
    // ruutujen määrä; lopuksi muisti ja DOM-solmut kaikkien toimintojen jälkeen (vuototarkistus)
    const idle = async (label) => { await cdp.send('Performance.enable'); await page.evaluate(() => window.gc && window.gc()); const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
      await page.evaluate(() => { window.__raf = 0; const f = () => { window.__raf++; if(window.__raf < 1e6) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      const a = await m(); await page.waitForTimeout(10000); const b = await m(); const raf = await page.evaluate(() => { const n = window.__raf; window.__raf = 1e6; return n; });
      console.log('  levossa 10 s (' + label + '): suoritin ' + Math.round(1000 * (b.TaskDuration - a.TaskDuration)) + ' ms, skriptit ' + Math.round(1000 * (b.ScriptDuration - a.ScriptDuration)) + ' ms, tyylit ' + (b.RecalcStyleCount - a.RecalcStyleCount) + ', asettelut ' + (b.LayoutCount - a.LayoutCount) + ', muisti ' + (b.JSHeapUsedSize / 1048576).toFixed(1) + ' Mt, DOM-solmuja ' + b.Nodes + ', kuvaruutuja ' + raf); };
    const on = await page.evaluate(() => document.documentElement.classList.contains('glass'));
    console.log('lasi-mittaus: lasi ' + (on ? 'PÄÄLLÄ' : 'pois') + ', CPU x' + cpu);
    if(process.env.LG_IDLE) await idle('alussa');
    for(const [name, [run, undo]] of Object.entries(acts)){
      const rs = []; for(let i = 0; i < 5; i++){ rs.push(await run()); await undo(); }
      const med = k => rs.map(r => r[k]).sort((a, b) => a - b)[2];
      console.log('  ' + name + ': pisin ruutu ' + med('max') + ' ms, yli 25 ms ruutuja ' + med('slow') + ', pitkät tehtävät ' + med('lt') + ' ms (mediaani 5 ajosta)' + (process.env.LG_FIRST ? ' | 1. ajo ' + JSON.stringify(rs[0]) : ''));
    }
    if(process.env.LG_IDLE) await idle('20 avauksen jälkeen');
  },
  'latausmerkit': async page => {
    const fail = m => { throw new Error('latausmerkit: ' + m); };
    const shot = async n => { await page.screenshot({path: page.__shot ? page.__shot(n) : undefined}).catch(() => {}); };
    await openSheet(page, 'tasot', true);
    for(const dist of ['km', 'mi']){
      const r = await page.evaluate(async dist => {
        setUnit('dist', dist); setWindOn(true); if(!state.cloudsOn) toggleClouds(); await new Promise(r => setTimeout(r, 1500)); renderLayerMenu();
        const out = [];
        const geo = b => { const r = b.getBoundingClientRect(), l = b.querySelector(':scope > span'); return {w: r.width, x: r.left, tx: l ? l.getBoundingClientRect().left : 0}; };
        for(const act of ['wind', 'cloud']){
          const vals = [...$('lmBody').querySelectorAll('.lm-pill[data-act="' + act + '"]')].filter(b => !b.classList.contains('dim')).map(b => b.dataset.v);
          for(const v of vals){
            if(act === 'wind') state.windLevel = v; else state.cloudLayer = v;
            renderLayerMenu();
            const b0 = $('lmBody').querySelector('.lm-pill[data-act="' + act + '"][data-v="' + v + '"]'), g0 = geo(b0);
            const s = netSrc(act === 'wind' ? 'wind' : 'clouds'); s.loading = 1;
            if(act === 'cloud' && v === 'sat'){ satImg.frame = null; satImg.err = null; }
            ldSync();
            const b = $('lmBody').querySelector('.lm-pill[data-act="' + act + '"][data-v="' + v + '"]'), g = geo(b), sp = b.querySelector('.spin8');
            const pr = b.getBoundingClientRect(), r = sp && sp.getBoundingClientRect(), lb = b.querySelector(':scope > span').getBoundingClientRect();
            out.push({act, v, has: !!sp, dw: Math.abs(g.w - g0.w), dtx: Math.abs(g.tx - g0.tx), narrow: b.classList.contains('ld-narrow'),
              txtL: lb.left - pr.left, txtR: pr.right - lb.right, inL: r ? r.left - pr.left : null, inR: r ? pr.right - r.right : null, inT: r ? r.top - pr.top : null, inB: r ? pr.bottom - r.bottom : null});
            s.loading = 0; if(act === 'cloud' && v === 'sat') satImg.err = 'testi'; ldSync(); satImg.err = null;
            if(b.querySelector('.spin8') || b.classList.contains('ld')) out.push({act, v, stuck: true});
          }
        }
        return out;
      }, dist);
      for(const x of r){
        if(x.stuck) fail('merkki jäi ' + JSON.stringify(x));
        if(!x.has) fail('ei merkkiä ' + JSON.stringify(x));
        if(x.dw > 0.5) fail('nappi leveni ' + JSON.stringify(x));
        if(x.act === 'wind' && Math.min(x.txtL, x.txtR) < 4) fail('teksti napin reunalla ' + JSON.stringify(x));
        if(Math.min(x.inL, x.inR, x.inT, x.inB) < 4) fail('merkki napin reunalla ' + JSON.stringify(x));
      }
      console.log('latausmerkit ' + dist + ': ' + r.length + ' nappia OK' + (r.some(x => x.narrow) ? ', tekstin tilalla: ' + r.filter(x => x.narrow).map(x => x.v).join(' ') : ''));
    }
    // Kuva: tuuli 1,5 km latautuu.
    await page.evaluate(() => { setUnit('dist', 'km'); state.windLevel = '850'; state.cloudLayer = 'low'; renderLayerMenu(); netSrc('wind').loading = 1; netSrc('clouds').loading = 1; ldSync(); });
    await page.waitForTimeout(200); await shot('tasot');
    await page.evaluate(() => { netSrc('wind').loading = 0; netSrc('clouds').loading = 0; ldSync(); });
    // Kyltti ei tule heti (noteSlow), säämallin napissa merkki.
    const m = await page.evaluate(() => { closeMenu(); state.cloudLayer = 'total'; populateCloudLayerPanel(); renderClouds(); if(typeof satSync === 'function') satSync(); noteSlow('Testikyltti'); ldModel = true; ldSync(); const sp = $('modelSrcBtn').querySelector('.spin8');
      const r = sp && sp.getBoundingClientRect(); return {msg: !$('msg').hidden, sp: !!sp, x: r ? r.left : -1, w: innerWidth}; });
    if(m.msg) fail('kyltti tuli heti');
    if(!m.sp || m.x < 0 || m.x > m.w) fail('säämallin merkki ' + JSON.stringify(m));
    await page.waitForTimeout(200); await shot('saamalli');
    const m2 = await page.evaluate(async () => { await new Promise(r => setTimeout(r, LD_NOTE_MS + 200)); const v = !$('msg').hidden; noteSlow(''); ldModel = false; ldSync(); return v; });
    if(!m2) fail('kyltti ei tullut 5 s jälkeen');
    // Tekstit: satelliitti, paikannimi.
    await page.evaluate(() => { $('satTxt').innerHTML = spinHTML('in') + escHtml(t('sat.loading')); });
    if(!await page.evaluate(() => !!$('satTxt').querySelector('.spin8'))) fail('satelliitti');
  },
  // Tasovalikon esilämmitys (V111, 23.12.2026): valikko piirretään kerran lähes näkymättömänä joutoaikana -> 1. avaus ei tökkää.
  // .full jää päälle: jos korkeus vaihtuu avauksessa, koko valikko piirretään uudelleen (mitattu: 1. avaus 36 ms -> 3 ms).
  'tasovalikko-esilammitys': async page => {
    await page.evaluate(() => { new MutationObserver(() => { if($('info').classList.contains('lm-warm')) window.__infoWarm = true; }).observe($('info'), {attributes: true}); });
    await page.evaluate(() => { window.__lmw = []; const m = document.getElementById('layerMenu'); let seen = false;
      const f = () => { const w = m.classList.contains('lm-warm'), cs = getComputedStyle(m); if(w) seen = true;
        if(w || seen) window.__lmw.push([Math.round(performance.now()), w, cs.visibility, cs.opacity, Math.round(m.getBoundingClientRect().top)]);
        if(window.__lmw.length < 12) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await page.waitForTimeout(7000);
    const r = await page.evaluate(() => ({done: !!lmWarmUp.done, log: window.__lmw, open: state.openMenu, cls: document.getElementById('layerMenu').className, aria: document.getElementById('layerMenu').getAttribute('aria-hidden')}));
    console.log('  esilämmitys:', JSON.stringify(r));
    // lämmityksen aikana lähes näkymätön, sen jälkeen piilossa (ei näkyvää alasliukumaa)
    const after = r.log.filter(x => !x[1]);
    const ok = r.done && r.log.some(x => x[1] && x[2] === 'visible' && +x[3] < .05) && after.length && after.every(x => x[2] === 'hidden') && !/lm-warm/.test(r.cls) && /\bfull\b/.test(r.cls) && r.aria === null && r.open !== 'layerMenu';
    console.log('  esilämmitys ' + (ok ? 'OK' : 'VIRHE'));
    const h0 = await page.evaluate(() => document.getElementById('layerMenu').offsetHeight);
    await page.evaluate(() => openMenu('layerMenu')); await page.waitForTimeout(700);
    const o = await page.evaluate(() => { const m = document.getElementById('layerMenu'); return {open: m.classList.contains('open'), full: m.classList.contains('full'), vis: getComputedStyle(m).visibility, op: getComputedStyle(m).opacity, h: m.offsetHeight}; });
    console.log('  avaus jälkeen:', JSON.stringify(o), 'korkeus ennen', h0, o.open && o.vis === 'visible' && o.op === '1' && o.h === h0 ? 'OK' : 'VIRHE');
    // Infoikkuna (25.12.2026): sama esilämmitys; avaus ei muuta korkeutta eikä jätä luokkaa
    await page.evaluate(() => closeMenu()); await page.waitForTimeout(400);
    const i0 = await page.evaluate(() => { const e = $('info'), c = getComputedStyle(e); return {seen: window.__infoWarm, cls: e.className, vis: c.visibility, h: e.offsetHeight, open: state.infoOpen}; });
    await page.evaluate(() => setInfoOpen(true)); await page.waitForTimeout(700);
    const i1 = await page.evaluate(() => { const e = $('info'), c = getComputedStyle(e); return {vis: c.visibility, op: c.opacity, h: e.offsetHeight, top: Math.round(e.getBoundingClientRect().bottom - innerHeight)}; });
    const iok = i0.seen && !/lm-warm/.test(i0.cls) && /\bfull\b/.test(i0.cls) && i0.vis === 'hidden' && !i0.open && i1.vis === 'visible' && i1.op === '1' && i1.h === i0.h && i1.top === 0;
    console.log('  infoikkunan esilämmitys:', JSON.stringify([i0, i1]), iok ? 'OK' : 'VIRHE');
    if(!ok || !iok) throw new Error('esilämmitys');
  },
  // Kohdistuskehys (25.12.2026): ikkunan avaus ei näytä vihreää kehystä kahvassa eikä takaisin-napissa; sarkainnäppäin näyttää, kosketus piilottaa.
  'kohdistuskehys': async page => {
    const fail = m => { throw new Error('kohdistuskehys: ' + m); };
    const f = () => page.evaluate(() => { const a = document.activeElement; return {id: a.id, fv: a.matches(':focus-visible'), o: getComputedStyle(a).outlineStyle}; });
    await page.evaluate(() => setInfoOpen(true)); await page.waitForTimeout(700);
    const a = await f(); if(a.id !== 'infoGrip' || !a.fv || a.o !== 'none') fail('kahva ' + JSON.stringify(a));
    await page.evaluate(() => openSwChart('kp')); await page.waitForTimeout(500);
    const b = await f(); if(b.id !== 'scBack' || b.o !== 'none') fail('takaisin-nappi ' + JSON.stringify(b));
    await page.keyboard.press('Tab');
    const c = await f(); if(c.o === 'none') fail('näppäimistöllä ei kehystä ' + JSON.stringify(c));
    await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})));
    const d = await f(); if(d.o !== 'none') fail('kosketus ei piilota ' + JSON.stringify(d));
    console.log('  kohdistuskehys: OK', JSON.stringify([a, b, c, d]));
    await page.evaluate(() => closeSwChart()); await page.waitForTimeout(400);
  },
  // Lasi-aikajana (päätös 182, 24.12.2026): 1.1.1:n ainoa aikajana, rullaus valitsee tunnin, muut elementit eivät liiku.
  'aikajana-lasi': async page => {
    const fail = m => { throw new Error('aikajana-lasi: ' + m); };
    const shot = async n => { await page.screenshot({path: page.__shot ? page.__shot(n) : undefined}).catch(() => {}); };
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { if(!state.cloudsOn) toggleClouds(); });
    await page.waitForTimeout(1500);
    if(await ev(() => !!document.getElementById('tlStyle'))) fail('tyylivalikko yhä sivulla');
    await page.waitForFunction(() => tlGlass && tlGlass.info().gl && tlGlass.info().N > 20, null, {timeout: 20000});
    await page.waitForTimeout(600);
    const geo = () => ev(() => Object.fromEntries(['timeLbl', 'modelSrcBtn', 'infoBar', 'locateBtn'].map(id => { const r = $(id).getBoundingClientRect(); return [id, [Math.round(r.left), Math.round(r.top)]]; })));
    const g0 = await geo(), i0 = await ev(() => tlGlass.info());
    if(i0.bad) fail('lasin piirto kaatui');
    const box = await ev(() => { const s = tlGlass.el.sc.getBoundingClientRect(), b = $('infoBar').getBoundingClientRect(), l = $('timeLbl').getBoundingClientRect(), m = $('modelSrcBtn').getBoundingClientRect(); return {h: s.height, gapBar: b.top - s.bottom, gap: m.left - l.right, x: s.left, w: s.width, y: s.top + s.height / 2}; });
    if(box.h < 44 || box.gapBar < 0 || box.gap < 8) fail('tila ' + JSON.stringify(box));
    const tip = await ev(() => { const l = $('timeLbl').getBoundingClientRect(), r = tlGlass.el.ru.getBoundingClientRect(), h = document.querySelector('.tlg-h').getBoundingClientRect(); return {tip: r.top - l.bottom - tlGlass.cfg.tip, top: h.top - r.top, bottom: r.bottom - h.bottom}; });
    if(tip.tip < 1 || tip.top < 0 || tip.bottom < 0) fail('kupla ja osoitin päällekkäin ' + JSON.stringify(tip));
    await shot('levossa');
    // Kosketusveto vasemmalle -> aika eteenpäin, jana kasvaa
    const c = await page.context().newCDPSession(page), x0 = box.x + box.w * .85;
    await c.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: x0, y: box.y}]});
    for(let i = 1; i <= 12; i++){ await c.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x0 - box.w * .6 * i / 12, y: box.y}]}); await page.waitForTimeout(30); }
    await page.waitForTimeout(300); await c.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await page.waitForTimeout(1200);
    const s1 = await ev(() => ({h: state.hour, sl: +$('timeSlider').value, ...tlGlass.info(), t: $('timeTxt').textContent}));
    if(s1.h < 6 || s1.h !== s1.sl || Math.abs(s1.scroll / s1.PX - s1.h) > .1) fail('rullaus ' + JSON.stringify(s1));
    if(s1.k < .95) fail('jana ei kasvanut ' + s1.k);
    const g1 = await geo(); if(JSON.stringify(g1) !== JSON.stringify(g0)) fail('elementti liikkui ' + JSON.stringify([g0, g1]));
    const gap1 = await ev(() => $('modelSrcBtn').getBoundingClientRect().left - $('timeLbl').getBoundingClientRect().right); if(gap1 < 8) fail('kupla ja malli päällekkäin ' + gap1);
    await shot('rullattu');
    await page.waitForTimeout(3600); if(await ev(() => tlGlass.info().k) > .01) fail('jana ei pienentynyt');
    await page.click('#timeLbl'); await page.waitForTimeout(1500);
    const s2 = await ev(() => ({h: state.hour, s: tlGlass.info().scroll})); if(s2.h !== 0 || s2.s > 1) fail('paluu nykyhetkeen ' + JSON.stringify(s2));
    // Kuplan aika vaihtuu tuntiviivan osuessa osoittimeen, ei viivojen puolivälissä (24.12.2026): hidas veto eteen ja taakse
    await ev(() => { window.__tl = []; $('timeSlider').addEventListener('input', () => { const i = tlGlass.info(); window.__tl.push([+$('timeSlider').value, i.scroll / i.PX]); }); });
    for(const dir of [-1, 1]){
      const xs = box.x + box.w * (dir < 0 ? .8 : .3);
      await c.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: xs, y: box.y}]});
      for(let i = 1; i <= 60; i++){ await c.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: xs + dir * 2 * i, y: box.y}]}); await page.waitForTimeout(16); }
      await page.waitForTimeout(300); await c.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await page.waitForTimeout(900);
      const rest = await ev(() => { const i = tlGlass.info(); return [state.hour, i.scroll / i.PX]; }); if(Math.abs(rest[0] - rest[1]) > .1) fail('kupla ja viiva eri tunnissa ' + rest);
    }
    const tk = await ev(() => window.__tl), off = tk.filter(q => Math.abs(q[0] - q[1]) > .3);
    console.log('  aikajana-lasi ajan vaihdot', JSON.stringify(tk.map(q => [q[0], +q[1].toFixed(2)])));
    if(tk.length < 8 || off.length) fail('aika vaihtuu tuntiviivojen välissä ' + JSON.stringify(off));
    // Piiloon ja takaisin: vieritys samassa kohdassa
    await ev(() => setHour(9)); await page.waitForTimeout(1200);
    await ev(() => toggleClouds()); await page.waitForTimeout(400); await ev(() => toggleClouds()); await page.waitForTimeout(900);
    const s3 = await ev(() => { const i = tlGlass.info(); return i.scroll / i.PX; }); if(Math.abs(s3 - 9) > .1) fail('kohta katosi ' + s3);
    await shot('yhdeksan');
    // Satelliittitila piilottaa janan; paluun jälkeen sama kohta
    await ev(() => { document.body.classList.add('sat-mode'); }); await page.waitForTimeout(300);
    if(await ev(() => { const e = $('timeline'); return innerWidth < 700 && e.getBoundingClientRect().height && getComputedStyle(e).visibility !== 'hidden'; })) fail('jana näkyy satelliittitilassa');
    await ev(() => { document.body.classList.remove('sat-mode'); }); await page.waitForTimeout(500);
    const sSat = await ev(() => { const i = tlGlass.info(); return i.scroll / i.PX; }); if(Math.abs(sSat - 9) > .1) fail('satelliitin jälkeen ' + sSat);
    // Säämallivalikko aukeaa lasipainikkeesta
    await page.click('#modelSrcBtn'); await page.waitForTimeout(400); if(await ev(() => $('modelQuick').hidden || !$('modelQuick').getBoundingClientRect().height)) fail('säämallivalikko ei aukea');
    await shot('malli'); await ev(() => setModelQuickOpen(false));
    // Mahtuminen: kaikki kielet, 24 h ja 12 h, kaikki mallit, pisin ajankohta
    const lang0 = await ev(() => LANG), fit = await ev(async () => {
      const out = [], m0 = $('modelSrc').textContent; setHour(23);
      for(const l of Object.keys(I18N)) for(const c of ['24', '12']){ setUnit('clock', c); setLanguage(l); for(const id of Object.keys(CLOUD_MODELS)){
        $('modelSrc').textContent = modelSrcLabel(CLOUD_MODELS[id]); tlGlass.sync(); const cut = $('modelSrc').scrollWidth > $('modelSrc').clientWidth + 1, pad = $('timeTxt').getBoundingClientRect().left - $('timeLbl').getBoundingClientRect().left; if(cut || pad < 5) out.push([-1, l, c, id, 'ei mahdu kuplaan', cut, Math.round(pad), $('modelSrc').scrollWidth - $('modelSrc').clientWidth]); const g = $('modelSrcBtn').getBoundingClientRect().left - $('timeLbl').getBoundingClientRect().right; out.push([Math.round(g), l, c, id]); } }
      return out.sort((a, b) => a[0] - b[0]).slice(0, 4);
    });
    console.log('  aikajana-lasi pienimmät välit', JSON.stringify(fit)); if(fit[0][0] < 6) fail('ei mahdu ' + JSON.stringify(fit));
    await ev(l => { setUnit('clock', '12'); setLanguage('en'); }, 0); await page.waitForTimeout(300);
    await ev(() => tlGlass.el.sc.dispatchEvent(new PointerEvent('pointerdown', {pointerType: 'touch', bubbles: true}))); await page.waitForTimeout(900); await shot('en-12h');
    await ev(l => { setUnit('clock', '24'); setLanguage(l); setHour(9); }, lang0); await page.waitForTimeout(1200);
    // Kuplat samankokoiset, sama teksti ja sama etäisyys aikajanasta; koko ei muutu rullatessa
    const bub = h => ev(async h => { setHour(h); await new Promise(r => setTimeout(r, 1100));
      const q = id => { const r = $(id).getBoundingClientRect(), c = getComputedStyle($(id)); return [r.width, r.height, tlGlass.el.ru.getBoundingClientRect().top - r.bottom, c.fontFamily, c.fontSize, c.fontWeight, c.color].map(x => typeof x === 'number' ? +x.toFixed(2) : x).join('|'); };
      return [q('timeLbl'), q('modelSrcBtn')]; }, h);
    const b0 = await bub(0), b9 = await bub(9); console.log('  aikajana-lasi kuplat', b0[0].slice(0, 40));
    if(new Set([...b0, ...b9]).size !== 1) fail('kuplat eivät ole samanlaiset ' + JSON.stringify([b0, b9]));
    // Säämallikuplan painallus (25.12.2026): kasvaa ja sinertyy painettaessa, palaa samaan kokoon, valikko avautuu yhä
    const mb = () => ev(() => { const r = $('modelSrcBtn').getBoundingClientRect(); return {w: +r.width.toFixed(2), h: +r.height.toFixed(2), l: r.left, r: r.right, p: tlGlass.info().press, x: r.left + r.width / 2, y: r.top + r.height / 2, lbl: $('timeLbl').getBoundingClientRect().right, vw: innerWidth}; });
    const p0 = await mb(); await page.mouse.move(p0.x, p0.y); await page.mouse.down(); await page.waitForFunction(() => tlGlass.info().press === 1, null, {timeout: 8000}); await page.waitForTimeout(500);
    const p1 = await mb(); await shot('malli-painettu'); await page.mouse.up(); await page.waitForFunction(() => tlGlass.info().press === 0 && !$('modelSrcBtn').style.scale, null, {timeout: 8000});
    const p2 = await mb(), open = await ev(() => $('modelSrcBtn').getAttribute('aria-expanded')); console.log('  aikajana-lasi painallus', JSON.stringify([p0.w, p1.w, p2.w, open]));
    if(Math.abs(p1.w - p0.w - 15) > 1 || p1.l - p1.lbl < 1 || p1.r > p1.vw - 2 || p2.w !== p0.w || open !== 'true') fail('painallus ' + JSON.stringify([p0, p1, p2, open]));
    await ev(() => setModelQuickOpen(false)); await page.waitForTimeout(300);
    // Tuulihiukkaset samassa kontekstissa ja WebGL-kontekstin palautus: lasi piirtyy yhä, ei GL-virheitä
    await ev(() => setWindOn(true)); await page.waitForTimeout(1200);
    const glErr = await ev(() => new Promise(ok => { map.once('render', () => ok(map.painter.context.gl.getError())); map.triggerRepaint(); })); if(glErr) fail('GL-virhe ' + glErr);
    await ev(() => { const x = map.painter.context.gl.getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 300); });
    await page.waitForTimeout(4000); await shot('konteksti');
    const cx = await ev(() => tlGlass.info()); if(cx.bad || !cx.gl) fail('konteksti ' + JSON.stringify(cx));
    await ev(() => setWindOn(false));
  },
  // Kauppaversio ennen 1.1.1:tä (V111 pois, päätös 182): alkuperäinen aikajana, lasitiedostoa ei ladata. Lopuksi 1.1.1, jossa tiedosto ei
  // lataudu: alkuperäinen säädin jää näkyviin ja toimii.
  'aikajana-kauppa': async page => {
    const fail = m => { throw new Error('aikajana-kauppa: ' + m); };
    const check = async (name, v111) => {
      await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); }); await page.waitForTimeout(1500);
      const q = await page.evaluate(() => { const e = $('timeSlider'), r = e.getBoundingClientRect(), c = getComputedStyle(e), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {v111: V111.on(), glass: !!tlGlass || !!document.querySelector('.tlg') || document.documentElement.classList.contains('tlglass'), req: performance.getEntriesByType('resource').some(x => /timeline-glass/.test(x.name)),
          menu: !!document.getElementById('tlStyle'), max: +e.max, o: c.opacity, w: r.width, h: r.height, x: r.left, y: r.top + r.height / 2, hit: top === e, days: $('tlDays').children.length}; });
      console.log('  aikajana-kauppa ' + name, JSON.stringify(q));
      if(q.v111 !== v111 || q.glass || q.menu || q.o !== '1' || !q.hit || q.h < 44 || (v111 ? !q.days : q.req || q.days || q.max > 24)) fail(name + ' ' + JSON.stringify(q));
      const t0 = await page.textContent('#timeTxt');
      await page.mouse.click(q.x + q.w / 2, q.y); await page.waitForTimeout(400);
      const r = await page.evaluate(() => ({h: state.hour, v: +$('timeSlider').value, t: $('timeTxt').textContent}));
      if(!(r.h > 0) || r.h !== r.v || r.t === t0) fail(name + ' säädin ' + JSON.stringify([t0, r]));
      await page.screenshot({path: page.__shot ? page.__shot(name) : undefined}).catch(() => {});
      await page.click('#timeLbl'); await page.waitForTimeout(300); if(await page.evaluate(() => state.hour)) fail(name + ' paluu nykyhetkeen');
    };
    await check('kauppa', false);
    await page.route('**/lib/timeline-glass.js*', r => r.abort());
    const u = new URL(page.url()); u.searchParams.set('v111', ''); await page.goto(u.href);
    await page.waitForFunction(() => typeof map !== 'undefined' && map && map.loaded(), null, {timeout: 20000}); await page.waitForTimeout(1500);
    await check('varalla', true);
  },
  'latausmerkki': async page => {
    const fail = m => { throw new Error('latausmerkki: ' + m); };
    const r = await page.evaluate(() => {
      $('cloudsBtn').classList.add('net-loading');
      const vp = $('viewPanel'); vp.hidden = false; vp.classList.add('busy'); $('vpText').textContent = t('view.loading') || '…';
      const a = getComputedStyle($('cloudsBtn'), '::after'), b = getComputedStyle($('vpSpin'));
      return {mask: (a.maskImage || a.webkitMaskImage || '').slice(0, 20), w: a.width, anim: a.animationTimingFunction, vp: (b.maskImage || b.webkitMaskImage || '').slice(0, 20), vpd: b.display};
    });
    if(!/svg/.test(r.mask) || r.w !== '22px' || !/steps\(8/.test(r.anim)) fail('tasonappi ' + JSON.stringify(r));
    if(!/svg/.test(r.vp) || r.vpd !== 'block') fail('paneeli ' + JSON.stringify(r));
    await page.waitForTimeout(300);
  },   // 23.12.2026: segmentit 32 px (?v111)
  // 24.12.2026: Pilvianalyysin tulos ilman alueita: syy, hakuehdot, vinkit; paneeli sisällön korkuinen, koko teksti näkyvissä
  'guide-ei-alueita': async page => {
    const fail = m => { throw new Error('guide-ei-alueita: ' + m); };
    const lang0 = await page.evaluate(() => LANG);
    await page.waitForFunction(() => typeof places !== 'undefined' && !places.loading && state.cloudGrid && map && map.loaded(), null, {timeout: 20000});
    await page.evaluate(() => { setProTestMode('guide');
      state.ownLoc = {lat: 66.50, lon: 25.73}; state.infoMode = 'own'; drawOwnMarker();
      guide.o = {...guide.o, driveMin: 60, window: [17, 29], cloudMax: 50, start: {kind: 'own'}};
      map.jumpTo({center: [25.73, 66.5], zoom: 6}); guideOpen();
      guide.o.cloudMax = 50; guide.o.driveMin = 60;
      window.guideIsoLoad = guideIsoLoad = async () => null;
      window.guideAreasRouteTimes = guideAreasRouteTimes = async r => { r.areas = []; r.places = []; r.why = 'moving'; }; });
    await page.waitForTimeout(400);
    // Haptiikka (Pekka 24.12.2026): yksi isku napista, toinen kun tulos nousee näkyviin; ei muita (iOS:n onnistumisvärinä on kaksi iskua)
    await page.evaluate(() => { window.__h = []; const c = haptic.call.bind(haptic); haptic.call = (f, a) => { window.__h.push(f + (a && (a.style || a.type) ? ':' + (a.style || a.type) : '') + (guideAnim ? '@skannaus' : '')); return c(f, a); }; });
    await page.click('#guideRun');
    await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 45000});
    const h1 = await page.evaluate(() => [!!guideAnim, window.__h.length, window.__h.join()]);
    if(!h1[0] || h1[1] !== 1) fail('haptiikka ennen skannauksen loppua ' + JSON.stringify(h1));
    await page.waitForFunction(() => !guideAnim, null, {timeout: 15000});
    await page.waitForTimeout(500);
    const h2 = await page.evaluate(() => window.__h.join());
    if(h2 !== 'impact:MEDIUM,impact:MEDIUM') fail('haptiikka ' + h2);
    const geo = () => page.evaluate(() => { const b = $('guideBody'), l = $('guideReport').lastElementChild.getBoundingClientRect(), s = $('guideSheet').getBoundingClientRect();
      const sab = parseFloat(getComputedStyle(b).paddingBottom) || 0;
      return {snap: guide.snap, full: $('guideSheet').classList.contains('full'), hid: b.scrollHeight - b.clientHeight, free: Math.round(s.bottom - sab - l.bottom), wide: b.scrollWidth > b.clientWidth + 1,
        em: document.querySelectorAll('#guideReport .gd-why b').length, own: [...document.querySelectorAll('#guideReport .gd-why2 b')].map(e => e.textContent), raw: /\*\*|\{\w+\}|guide\./.test($('guideReport').textContent)}; });
    const ok = (g, k, tips) => { if(g.full || g.hid > 0 || g.free < 0 || g.free > 30 || g.wide || g.em !== 1 || g.own.length !== 3 + tips || g.raw) fail(k + ' ' + JSON.stringify(g)); };
    ok(await geo(), 'skannauksen jälkeen', 3);
    for(const lang of ['fi', 'en', 'zh-Hans', 'es', 'fr']) for(const why of ['none', 'small', 'moving', 'water', 'road']){
      await page.evaluate(([l, w]) => { if(LANG !== l) setLanguage(l); guide.res.why = w; renderGuideReport(); }, [lang, why]);
      await page.waitForTimeout(350);
      ok(await geo(), lang + ' ' + why, 3);
      if(lang === lang0 || why === 'moving') await page.screenshot({path: page.__shot(lang + '-' + why)});
    }
    // ylärajalla olevia ehtoja ei ehdoteta nostettavaksi
    await page.evaluate(l => { setLanguage(l); guide.res.cloudMax = AuroraCore.GUIDE.cloud.userPct[1]; guide.res.limit = AuroraCore.GUIDE.driveMin[1]; renderGuideReport(); }, lang0);
    await page.waitForTimeout(350);
    ok(await geo(), 'ääriarvot', 1);
  },
  'guide-edistys': page => STATES['guide-alueet'](page),   // 23.12.2026: Pilvianalyysin edistyspalkki (?v111)
  'guide-alueet': async page => {
    const fail = m => { throw new Error('guide-alueet: ' + m); };
    const shot = async n => { await page.screenshot({path: page.__shot ? page.__shot(n) : undefined}).catch(() => {}); };
    const json = (route, body) => route.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(body)});
    const isoQ = [];
    await page.route('**/isokroni?*', route => {
      const u = new URL(route.request().url()); isoQ.push(u.searchParams.get('min'));
      const [x, y] = u.searchParams.get('p').split(',').map(Number), sq = (dx, dy) => [[[x - dx, y - dy], [x + dx, y - dy * 0.8], [x + dx * 0.9, y + dy], [x - dx, y + dy * 1.1], [x - dx, y - dy]]];
      return json(route, {r: [{min: 30, polys: [sq(0.55, 0.22)]}, {min: 60, polys: [sq(1.1, 0.45)]}]});
    });
    await page.route('**/reitti?p=*', route => {
      const pts = new URL(route.request().url()).searchParams.get('p').split(';').map(q => q.split(',').map(Number)), a = pts[0], b = pts[1];
      return json(route, {c: [a, [a[0] + (b[0] - a[0]) * 0.5 + 0.05, (a[1] + b[1]) / 2], [b[0] - 0.01, b[1] - 0.005]], w: [0, 2], km: 40, min: 41, legs: [{km: 40, min: 41}]});
    });
    await page.waitForFunction(() => typeof places !== 'undefined' && !places.loading && state.cloudGrid && map && map.loaded(), null, {timeout: 20000});
    await page.evaluate(() => {
      setProTestMode('guide');
      state.ownLoc = {lat: 66.50, lon: 25.73}; state.infoMode = 'own'; drawOwnMarker();
      guide.o = {driveMin: 60, window: [17, 29], cloudMax: 90, watch: 60, places: 'both', order: 'best', allRoads: false, start: {kind: 'own'}};
      map.jumpTo({center: [25.73, 66.5], zoom: 6});
    });
    // Päätös 172: Kehittäjä-kytkin Paikat | Alueet poistettu, Alueet-tila (Pilvianalyysi) ainoa
    const dev = await page.evaluate(() => ({row: !!document.getElementById('guideModeRow'), areas: guideAreasOn(), need: !!document.getElementById('guideNeedRow')}));
    if(dev.row || !dev.areas || dev.need) fail('Kehittäjä-rivit ' + JSON.stringify(dev));
    await page.click('#guideBtn'); await page.waitForTimeout(450);
    await page.evaluate(() => {
      window.__roadQ = []; window.nearestRoad = async (lat, lon) => { window.__roadQ.push([lat, lon]); return {lat, lon, km: 0}; };   // tie joka kokeilupisteessä
    });
    // 18.12.2026 (Pekka): ei tarkkailuajan valintaa (kiinteä 1 h)
    const form = await page.evaluate(() => ({watch: !!document.getElementById('guideWatchSeg'), places: !$('guidePlacesBox').hidden}));
    if(form.watch || form.places) fail('syötteet ' + JSON.stringify(form));
    await shot('syotteet');
    // 18.12.2026 (Pekka): säde pyörii heti napista koko laskennan ajan (ennen tulosta pelkkä pyyhkäisy), sitten paljastuskierros
    // todellisille pilviaukoille (r.gaps), ei tasavälisiä hilapisteitä
    await page.evaluate(() => { const orig = guideLoadGrids; window.guideLoadGrids = guideLoadGrids = async () => { await new Promise(ok => setTimeout(ok, 1500)); return orig(); }; });
    await page.click('#guideRun'); await page.waitForTimeout(500);
    // V111: tutka näkyy vasta, kun kartta on rajautunut (24.12.2026)
    await page.waitForFunction(() => { const el = document.getElementById('guideSweep'); return !!el && el.classList.contains('on') && !map.isMoving(); }, null, {timeout: 5000}).catch(() => {});
    const pre = await page.evaluate(() => { const f = map.getSource('guide-areas') ? map.getSource('guide-areas')._data.features : [];
      const el = document.getElementById('guideSweep'), w = el ? el.firstChild.getBoundingClientRect().width : 0, seg = $('guideStartSeg').getBoundingClientRect().height;
      if(seg > 0 || !$('guideStatus').textContent) return {startShown: seg, status: $('guideStatus').textContent};   // Pekka 18.12.: lähtöpaikka ei saa vilahtaa
      return {busy: guide.busy, anim: !!guideAnim, css: !!(el && el.classList.contains('on') && w > 50), sweep: f.filter(x => x.properties.kind === 'sweep').length, other: f.length}; });
    // 18.12.2026 (Pekka: tökkäys): laskennan aikana säde on CSS-animaatio (#guideSweep), ei karttataso
    if(!pre.busy || !pre.anim || !pre.css || pre.other) fail('skannaus laskennan aikana ' + JSON.stringify(pre));
    // 24.12.2026 (Pekka: säde pyöri väärässä paikassa): säteen keskipiste lähtöpaikassa myös kartan siirron ja zoomauksen jälkeen; animaatio vain
    // pyörittää vakiokokoista kiekkoa (ei siirtoa eikä koon muutosta animaation aikana)
    const sw = await page.evaluate(() => { const z = map.getZoom(), c = map.getCenter(), el = document.getElementById('guideSweep'), i = el.firstChild, o = guideOrigin(), out = [];
      for(const dz of [0.8, -0.9, 0]){ map.jumpTo({center: [c.lng + dz, c.lat + dz / 2], zoom: z + dz});
        const q = i.getBoundingClientRect(), m = map.project([o.lon, o.lat]), k = map.getCanvas().getBoundingClientRect(); out.push(Math.hypot(q.left + q.width / 2 - k.left - m.x, q.top + q.height / 2 - k.top - m.y)); }
      const kf = i.getAnimations()[0].effect.getKeyframes().map(x => x.transform).join(' ');
      return {off: Math.max(...out), kf, w: getComputedStyle(i).width}; });
    if(!(sw.off < 1.5) || /translate|%/.test(sw.kf) || sw.w !== '800px') fail('säteen paikka ' + JSON.stringify(sw));
    // 23.12.2026 (Pekka, 4B): edistyspalkki laskennan aikana vain V111:llä (guide-edistys = sama tila ?v111:llä)
    const pg = await page.evaluate(() => { const e = $('guideProg'), b = $('guideProgBar');
      return {on: V111.on(), shown: !!e && !e.hidden && e.getBoundingClientRect().height > 0, f: b ? b.style.transform : ''}; });
    if(pg.on !== pg.shown || (pg.on && !/scaleX\(0\.[0-9]/.test(pg.f))) fail('edistyspalkki ' + JSON.stringify(pg));
    // Tutkan koko pikseleinä zoomitasolla 0: sama laskennan aikana (CSS) ja paljastuskierroksella (kartan taso)
    const cssR = await page.evaluate(() => +(new DOMMatrix(getComputedStyle(document.getElementById('guideSweep')).transform).a * 400 / 2 ** map.getZoom()).toFixed(3));
    await shot('skannaus-laskenta');
    await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000});
    await page.waitForTimeout(1300);
    if(await page.evaluate(() => !$('guideProg').hidden)) fail('edistyspalkki jäi näkyviin tuloksen jälkeen');
    const an = await page.evaluate(() => { const f = map.getSource('guide-areas')._data.features;
      return {anim: !!guideAnim, gap: f.filter(x => x.properties.kind === 'gap').length, dot: f.filter(x => x.properties.kind === 'dot').length, sweep: f.filter(x => x.properties.kind === 'sweep').length, edge: f.filter(x => x.properties.kind === 'edge').length, parts: (V111.on() ? GUIDE_RADAR : GUIDE_AREA_ANIM).sweepParts, gaps: guide.res.gaps.length,
        v111: V111.on(), r: (() => { const d = f.find(x => x.properties.kind === 'disc'); if(!d) return null; const q = d.geometry.coordinates[0].map(p => map.project(p)), k = 2 * 2 ** map.getZoom();
          return {x: (Math.max(...q.map(p => p.x)) - Math.min(...q.map(p => p.x))) / k, y: (Math.max(...q.map(p => p.y)) - Math.min(...q.map(p => p.y))) / k}; })(), disc: f.filter(x => x.properties.kind === 'disc').length, ring: f.filter(x => x.properties.kind === 'ring').length, ga: f.filter(x => x.properties.kind === 'gap').map(x => x.properties.a)}; });
    // Tutkamainen skannaus (24.12.2026) vain V111:llä: tummennus + renkaat, aukot himmenevät säteen jälkeen
    if(an.disc !== (an.v111 ? 1 : 0) || an.ring !== (an.v111 ? 1 : 0) || (an.v111 && !(Math.max(...an.ga) - Math.min(...an.ga) > 0.05))) fail('tutkaskannaus ' + JSON.stringify(an));
    if(an.v111 && !(Math.abs(an.r.x / cssR - 1) < 0.01 && Math.abs(an.r.y / cssR - 1) < 0.01)) fail('tutka vaihtaa kokoa ' + JSON.stringify([cssR, an.r]));
    if(!an.anim || !an.gap || an.dot || an.sweep !== an.parts || an.edge !== 1 || !an.gaps) fail('skannaus ' + JSON.stringify(an));
    if(await page.evaluate(() => document.getElementById('guideSweep').classList.contains('on'))) fail('CSS-säde jäi näkyviin tuloksen jälkeen');
    await shot('skannaus');
    await page.waitForFunction(() => !guideAnim, null, {timeout: 6000}).catch(() => fail('animaatio ei päättynyt'));
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const r = guide.res, f = map.getSource('guide-areas') ? map.getSource('guide-areas')._data.features : [];
      return {mode: r.mode, n: r.areas.length, iso: !!r.iso, est: r.est, rows: document.querySelectorAll('#guideReport .gd-item').length, mk: guide.markers.length,
        fill: f.filter(x => x.properties.kind === 'area').length, isoF: f.filter(x => x.properties.kind === 'iso').length,
        over: $('guideBody').scrollWidth > $('guideBody').clientWidth + 1, store: localStorage.getItem('rv-guide-last')}; });
    if(r.mode !== 'areas' || !r.n || !r.iso || r.rows !== r.n || r.mk !== r.n || r.fill !== r.n || r.isoF || r.over) fail('tulos ' + JSON.stringify(r));
    if(await page.evaluate(() => map.getSource('guide-areas')._data.features.some(x => ['gap', 'sweep', 'edge', 'disc', 'ring'].includes(x.properties.kind)))) fail('skannauksen aukot jäivät');
    if(isoQ[0] !== '15,30,45,60') fail('isokronin välit ' + isoQ[0]);
    if(!(await page.evaluate(() => !!guide.land && typeof guideLandFn(guideOrigin()) === 'function'))) fail('maa-aluetta (kuntarajat) ei ladattu');
    // KOKEILU 15.12.2026: mallien mediaanipilvisyys ja yksimielisyys jokaisella alueella; tuntinauhaa ei ole (hylätty)
    const med = await page.evaluate(() => ({ok: guide.res.areas.every(a => a.cloud != null && typeof a.agree === 'boolean'), strip: !!document.getElementById('guideHours')}));
    if(!med.ok || med.strip) fail('mediaani ' + JSON.stringify(med));
    // lähtöpaikka on 1. alueella (täysi pilvettömyys) -> ei reittiä; reitti haetaan, kun alue ei sisällä lähtöpaikkaa
    const here = await page.evaluate(() => guide.res.places[0].area.here);
    if(!here) await page.waitForFunction(() => { const c = guide.res.places[0]; return c.route && c.route.c; }, null, {timeout: 8000}).catch(() => fail('reittiä ei haettu'));
    await page.waitForTimeout(400);
    // 25.12.2026 (Pekka: reitti piirtyi vasta kosketuksesta): paljastuskierros tiereitillä piirtää reitin ja päättyy itsestään
    const rib = await page.evaluate(async () => {
      const c = guide.res.places[0], o = guide.res.origin, keep = {here: c.area.here, route: c.route}, cuts = [];
      c.area.here = false; c.route = {c: [[o.lon, o.lat], [o.lon + .2, o.lat + .05], [o.lon + .4, o.lat + .1]]};
      guideScanResult(guideScanStart(o, 60));
      const end = Date.now() + 9000, n = () => { const x = map.getSource('guide-areas')._data.features.find(q => q.properties.kind === 'route'); return x ? x.geometry.coordinates.at(-1)[0] : null; };
      while(guideAnim && Date.now() < end){ const v = n(); if(v != null) cuts.push(v); await new Promise(ok => setTimeout(ok, 30)); }
      const r = {stuck: !!guideAnim, part: cuts.some(v => v < o.lon + .39), full: Math.abs((n() || 0) - o.lon - .4) < 1e-6};
      guideAnimStop(); Object.assign(c, {route: keep.route}); c.area.here = keep.here; guideAreasDraw(); return r; });
    if(rib.stuck || !rib.part || !rib.full) fail('reitti ei piirtynyt ilman kosketusta ' + JSON.stringify(rib));
    console.log('  reitti piirtyy ilman kosketusta: OK');
    await shot('tulokset');
    await page.evaluate(() => document.querySelector('#guideReport .gd-rowh').click()); await page.waitForTimeout(500);
    const det = await page.evaluate(() => ({rows: document.querySelectorAll('#guideReport .gd-det:not([hidden]) tr').length,
      route: map.getSource('guide-areas')._data.features.filter(x => x.properties.kind === 'route').length}));
    if(det.rows < 5 || det.route !== (here ? 0 : 1)) fail('tiedot ' + JSON.stringify(det));
    // Yksi aikarivi (Pekka 22.12.2026, välilehdet poistettu): ei segmenttiä, aikarivi = koko jakso tai paras aika
    const tb = await page.evaluate(() => { const a = guide.res.places[0].area, ths = [...document.querySelectorAll('#guideReport .gd-det:not([hidden]) th')].map(x => x.textContent);
      return {seg: !!document.querySelector('#guideReport .gd-atabs'), when: ths.some(x => x.startsWith(t('guide.area.t.when')) || x.startsWith(t('guide.area.t.time'))), good: ths.includes(t('guide.area.t.good')),
        sub: (document.querySelector('#guideReport .gd-det:not([hidden]) .gd-sub') || {}).textContent, clear: !!a.clear}; });
    console.log('aikarivi', JSON.stringify(tb));
    if(tb.seg || !tb.when || tb.good) fail('aikarivi ' + JSON.stringify(tb));
    // Säämallit-rivi avautuu pilvisyyteen malleittain (Pekka 15.12.2026)
    await page.evaluate(() => document.querySelector('#guideReport .gd-det:not([hidden]) .gd-mtog').click()); await page.waitForTimeout(200);
    const mvr = await page.evaluate(() => { const tr = document.querySelector('#guideReport .gd-det:not([hidden]) .gd-models');
      return {hidden: tr ? tr.hidden : null, rows: document.querySelectorAll('#guideReport .gd-det:not([hidden]) .gd-msub:not(.gd-mmed):not([hidden])').length, n: guide.modelsNow.length}; });
    if(mvr.hidden !== false || !mvr.rows || mvr.rows !== mvr.n) fail('mallit ' + JSON.stringify(mvr));
    // Pekka 22.12.2026: mediaanirivi = raportin luku; sama aika ei kahdesti aikarivillä
    const cons = await page.evaluate(() => { const c = guide.res.places[guide.sel], a = c.area, d = document.querySelector('#guideReport .gd-det:not([hidden])');
      const mm = d.querySelector('.gd-mmed td'), h0 = Math.floor(Date.now() / 3600e3) * 3600e3, mid = (+a.best.from + +a.best.to) / 2;
      const same = +a.clear.from === +a.best.from && +a.clear.to === +a.best.to, sub = (d.querySelector('.gd-sub') || {}).textContent || '';
      return {med: mm ? mm.textContent : null, want: a.peak == null ? null : t('guide.area.upTo', {p: Math.round(a.peak)}) + (a.cloud == null ? '' : t('guide.area.avgSub', {p: Math.round(a.cloud)})), same, dup: same && sub.includes(fmtClock(a.best.from))}; });
    const ord = await page.evaluate(() => [...document.querySelectorAll('#guideReport .gd-det:not([hidden]) .gd-msub:not(.gd-mmed) td')].map(x => parseFloat(x.textContent)).filter(Number.isFinite));
    if(ord.some((x, k) => k && x < ord[k - 1])) fail('mallirivien järjestys ' + JSON.stringify(ord));
    console.log('johdonmukaisuus', JSON.stringify(cons));
    if(cons.med !== cons.want || cons.dup) fail('johdonmukaisuus ' + JSON.stringify(cons));
    // Pekka 22.12.2026: numeroympyrä painuu kuten X (kasvaa), muualta rivistä painettaessa ei efektiä
    const nb = await page.evaluate(() => { const n = document.querySelector('#guideReport .gd-rowh .gd-num.gd-cls-one'), r = n.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, rx: r.right + 60}; });
    await page.mouse.move(nb.x, nb.y); await page.mouse.down(); await page.waitForTimeout(250);
    const np = await page.evaluate(() => { const n = document.querySelector('#guideReport .gd-rowh .gd-num.gd-cls-one'); return {press: n.classList.contains('gb-press'), w: n.getBoundingClientRect().width}; });
    await page.mouse.up(); await page.waitForTimeout(700);
    await page.mouse.move(nb.rx, nb.y); await page.mouse.down(); await page.waitForTimeout(150);
    const nr = await page.evaluate(() => document.querySelector('#guideReport .gd-rowh .gd-num.gd-cls-one').classList.contains('gb-press'));
    await page.mouse.up(); await page.waitForTimeout(300);
    console.log('numeronappi', JSON.stringify({w0: nb.w, ...np, row: nr}));
    if(!np.press || np.w < nb.w * 1.2 || nr) fail('numeronappi ' + JSON.stringify({w0: nb.w, ...np, row: nr}));
    // painallukset avasivat/sulkivat rivin: valitun paikan tiedot takaisin auki seuraaville tarkistuksille
    await page.evaluate(() => { if(!document.querySelector('#guideReport .gd-det:not([hidden])')) document.querySelector('#guideReport .gd-item.sel .gd-rowh, #guideReport .gd-rowh').click(); }); await page.waitForTimeout(300);
    // Pekka 23.12.2026: tavallinen lippu poistuu alueen napautuksesta (vain yksi lippu) ja liput numeromerkkien päällä
    const one = await page.evaluate(() => { const c = map.getCenter(); setPoint(c.lat, c.lng); const had = !!state.marker, cv = map.getCanvas().getBoundingClientRect();
      let hit = null;
      for(let y = 0; y < cv.height && !hit; y += 8) for(let x = 0; x < cv.width; x += 8){ if(map.queryRenderedFeatures([x, y], {layers: ['guide-area-fill']}).some(f => +f.properties.i === guide.sel)){ hit = {x, y}; break; } }
      const ok = hit ? guideAreaTap(hit, map.unproject([hit.x, hit.y])) : null;
      const z = el => el ? +getComputedStyle(el).zIndex || 0 : null, mk = Math.max(...[...document.querySelectorAll('.gd-mk')].map(z));
      const r = {had, hit: !!hit, ok, marker: !!state.marker, pt: !!(guide.ptFlag), zPt: z(guide.ptFlag && guide.ptFlag.getElement()), mk};
      setPoint(c.lat, c.lng); r.zFlag = z(state.marker && state.marker.getElement()); clearPoint(); return r; });
    console.log('yksi lippu', JSON.stringify(one));
    if(!one.had || !one.ok || one.marker || !one.pt || !(one.zPt > one.mk) || !(one.zFlag > one.mk)) fail('yksi lippu ' + JSON.stringify(one));
    // Päätös 183 (24.12.2026): yövalinnassa viikonpäiväpari, joka ei muutu ikkunaa siirrettäessä; ikkunan rivillä viikonpäivä + aika, ei päivämäärää
    const ny = await page.evaluate(() => { const seg = $('guideNightSeg'), bs = [...seg.querySelectorAll('button')], w = guide.o.window, W = [[17, 29], [24, 29], [22, 26], [17, 22]];
      const vals = d => { guide.o.day = d; return W.map(x => { guideWinSync(x); return {v: $('guideWinVal').textContent, lab: bs.map(b => b.querySelector('.gd-night-d').textContent)}; }); };
      const r = {n: bs.length}; bs[1].click(); r.day = guide.o.day; r.checked = bs[1].getAttribute('aria-checked'); r.tom = vals(1);
      guide.o.day = 1; guideWinSync(w); bs[0].click(); r.back = guide.o.day; r.head = $('guideReport') ? $('guideReport').textContent.slice(0, 120) : ''; return r; });
    console.log('yövalinta', JSON.stringify(ny));
    const nyL = ny.tom.map(x => x.lab.join('|')), nyD = ny.tom[0].lab[1].split('–');
    if(ny.n !== 2 || ny.day !== 1 || ny.checked !== 'true' || ny.back !== 0 || new Set(ny.tom.map(x => x.lab[1])).size !== 1 || nyL.some(x => /\d/.test(x)) || ny.tom[0].lab[0] === ny.tom[0].lab[1]
      || nyD.length !== 2 || !ny.tom[1].v.startsWith(nyD[1] + ' ') || ny.tom[1].v.includes(' – ') || !ny.tom[2].v.startsWith(nyD[0] + ' ') || !ny.tom[2].v.includes(' – ' + nyD[1] + ' ')) fail('yövalinta ' + JSON.stringify(ny));
    // 18.12.2026 (Pekka): taulukko ei saa liikkua sivuttain eikä teksti mennä kortin yli (myös englanniksi pitkät otsikot)
    const ov = await page.evaluate(() => { const b = $('guideBody'), d = document.querySelector('#guideReport .gd-det:not([hidden])'), it = d.closest('.gd-item').getBoundingClientRect();
      const out = [...d.querySelectorAll('th, td, .gd-msub, .gd-navb')].filter(x => { const q = x.getBoundingClientRect(); return q.width && (q.left < it.left - 1 || q.right > it.right + 1); }).map(x => x.textContent.slice(0, 30));
      return {over: b.scrollWidth > b.clientWidth + 1, out}; });
    if(ov.over || ov.out.length) fail('taulukko yli ' + JSON.stringify(ov));
    // 17.12.2026 (Pekka): Pilvisyys + yksimielisyys samalla rivillä (ei erillistä Säämallit-riviä), ajoajassa ei n.-sanaa, Navigate lasinappina
    const row1 = await page.evaluate(() => { const d = document.querySelector('#guideReport .gd-det:not([hidden])'), ths = [...d.querySelectorAll('tr:not(.gd-models) th')].map(x => x.textContent);
      const tr = [...d.querySelectorAll('tr')].find(x => x.querySelector('th') && (x.querySelector('th').textContent.startsWith(t('guide.area.t.time')) || x.querySelector('th').textContent.startsWith(t('guide.area.t.when'))));   // pilvisyys Paras aika -rivillä, nuoli otsikossa (22.12.)
      const nb = d.parentElement.querySelector('.gd-navb'), cs = getComputedStyle(nb);
      return {clear: ths.includes(t('guide.t.clear')), cloud: tr ? tr.querySelector('td').textContent : null, tog: !!(tr && tr.querySelector('.gd-mtog')),
        est: t('guide.area.driveEst', {t: 'X'}), nbH: Math.round(nb.getBoundingClientRect().height), nbBorder: cs.borderTopWidth, v11: document.documentElement.classList.contains('v11')}; });
    if(row1.clear || !row1.tog || !/[ \u00a0]%/.test(row1.cloud || '')   /* 23.12.: alarivi "koko alue enintään p % koko ajan" */ || /^n\.|approx/.test(row1.est)) fail('pilvisyysrivi ' + JSON.stringify(row1));
    if(row1.v11 && (row1.nbH !== 44 || row1.nbBorder !== '0px')) fail('Navigate-lasinappi ' + JSON.stringify(row1));
    // Alueen napautus kartalla valitsee alueen (Pekka 15.12.2026): napautetaan valitsemattoman alueen kohtaa ohi numeromerkin
    const tap = await page.evaluate(() => { const r = guide.res, i = r.places.length > 1 ? 1 : 0, ring = r.places[i].area.poly[0];
      guideSelect(i === 1 ? 0 : 0);
      let x = 0, y = 0; for(const q of ring){ x += q[0]; y += q[1]; } x /= ring.length; y /= ring.length;
      const p = map.project([x, y]), hit = map.queryRenderedFeatures([p.x, p.y], {layers: ['guide-area-fill']}).map(f => +f.properties.i);
      if(!hit.includes(i)) return {skip: true, i};
      guide.sel = -1; guideAreaTap(p); return {i, sel: guide.sel}; });
    if(!tap.skip && tap.sel !== tap.i) fail('alueen napautus ' + JSON.stringify(tap));
    // alue ilman lähtöpaikkaa: reitti haetaan ja piirretään
    const rt = await page.evaluate(async () => { const c = guide.res.places[0]; c.area.here = false; delete c.route; guideAreaRoute(0);
      await new Promise(ok => setTimeout(ok, 1500)); return {min: c.routeMin, e: (guide.res.routeErr || []).join(';'), f: map.getSource('guide-areas')._data.features.filter(x => x.properties.kind === 'route').length}; });
    if(rt.min !== 41 || rt.f !== 1) fail('reitti alueeseen ' + JSON.stringify(rt));
    await shot('alue-auki');
    // 18.12.2026 (Pekka): kohde alueen tieltä; ei tietä alueella tai reunalla -> {none} (alue pois), verkkovirhe -> {err} (linnuntie)
    const rd = await page.evaluate(async () => { const r = guide.res, a = r.places[0].area, nr = window.nearestRoad;
      const cands = AuroraCore.guideAreaRoadCands(a, r.origin.lat, r.origin.lon);
      window.nearestRoad = async () => ({lat: a.poly[0][0][1] + 3, lon: a.poly[0][0][0], km: 3});   // tie kaukana alueesta
      const none = await guideAreaRouteGet(r, a);
      window.nearestRoad = nr;
      const ok = await guideAreaRouteGet(r, a);
      return {cands: cands.length, none: !!none.none, ok: !!(ok.rt && ok.to && AuroraCore.guideGeoPolyKm(ok.to.lat, ok.to.lon, a.poly) <= AuroraCore.GUIDE_AREA.road.edgeKm)}; });
    if(!rd.cands || !rd.none || !rd.ok) fail('reitin kohde tieltä ' + JSON.stringify(rd));
    // Päätös 172: nimi Pilvianalyysi ja i-nappi -> Selitykset (Pilvianalyysi-kohta auki), takaisin palaa tuloksiin
    const nm = await page.evaluate(() => ({btn: $('guideBtn').getAttribute('aria-label'), ttl: t('guide.title'), fi: I18N.fi['guide.title']}));
    if(nm.fi !== 'Pilvianalyysi' || nm.btn !== nm.ttl) fail('nimi ' + JSON.stringify(nm));
    await page.click('#guideInfo'); await page.waitForTimeout(500);
    const hp = await page.evaluate(() => { const sec = document.querySelector('#glBody [data-gl="guide"]');
      return {gl: gl.open, guide: guide.open, sec: !!sec, open: sec && !sec.querySelector('.gl-b').hidden, p: sec ? sec.querySelectorAll('.gl-b p').length : 0, back: $('glBackTxt').textContent}; });
    if(!hp.gl || hp.guide || !hp.sec || !hp.open || hp.p !== 4 || hp.back !== nm.ttl) fail('ohje ' + JSON.stringify(hp));
    await shot('ohje');
    await page.click('#glBack'); await page.waitForTimeout(500);
    const bk = await page.evaluate(() => ({gl: gl.open, info: state.infoOpen, guide: guide.open, mode: guide.mode}));
    if(bk.gl || bk.info || !bk.guide || bk.mode !== 'results') fail('ohjeesta takaisin ' + JSON.stringify(bk));
    // Vyöhykkeet (Pekka 22.12.2026): pilvisyys laskee kohti keskustaa -> vyöhykkeet ≤ 45 % ja ≤ 22 % (raja 90 %), luvut valitulla alueella
    const zn = await page.evaluate(async () => {
      const orig = guideCloudsAt, c0 = {lat: 66.62, lon: 26.05}, w0 = guide.res.win.from.getTime();
      guideCloudsAt = (lat, lon, at) => { const v = orig(lat, lon, at), d = AuroraCore.distKm(lat, lon, c0.lat, c0.lon);
        // Hyvä aika (22.12.): reunarengas 28–36 km kelpaa vain ikkunan kahtena ensimmäisenä tuntina, sisäosa koko illan (myöhemmin hieman pilvisempi)
        const early = new Date(at).getTime() - w0 < 2 * 3600e3;
        const x = d < 14 ? (early ? 5 : 25) : d < 28 ? (early ? 30 : 44) : d < 36 ? (early ? 50 : 98) : 98; return {...v, vals: v.vals.map(q => q == null ? q : x)}; };
      try{ guideCompute(); }finally{ guideCloudsAt = orig; }
      guideSetMode('results'); renderGuideReport(); guideMarkersDraw(); guideSelect(0); guideAreasDraw();
      const a = guide.res.places[0].area, b = AuroraCore.guideAreaBBox ? null : a.poly[0];
      map.fitBounds([[Math.min(...b.map(q => q[0])), Math.min(...b.map(q => q[1]))], [Math.max(...b.map(q => q[0])), Math.max(...b.map(q => q[1]))]], {padding: {top: 80, bottom: innerHeight * 0.5, left: 30, right: 80}, duration: 0});
      await new Promise(ok => setTimeout(ok, 700)); guideZoneLabelsSync();
      const f = map.getSource('guide-areas')._data.features;
      return {zones: a.zones.map(z => z.lim), feat: f.filter(x => x.properties.kind === 'zone').length, labs: [...document.querySelectorAll('.gd-zlab')].map(e => e.textContent),
        rows: [...document.querySelectorAll('#guideReport .gd-atab th')].map(e => e.textContent).filter(x => /≤/.test(x))};
    });
    if(zn.zones.join() !== '45,22' || zn.feat < 2 || zn.labs.length !== 3 || zn.rows.length < 3) fail('vyöhykkeet ' + JSON.stringify(zn));
    await shot('vyohykkeet');
    // Kohdan lippu (Pekka 22.12.2026): napautus alueella -> pilvisyys tunneittain, tiivis lippu
    const pf = await page.evaluate(async () => { const c = guide.res.places[guide.sel], z = c.area.zones[c.area.zones.length - 1], at = z.labs ? z.labs[0] : c.area.center;
      const p = map.project([at.lon, at.lat]); map.fire('click', {point: p, lngLat: map.unproject(p), originalEvent: {}}); await new Promise(ok => setTimeout(ok, 300));
      const el = document.querySelector('.gd-ptf .cf-flag'); if(!el) return {none: true};
      const b = el.getBoundingClientRect(); return {w: Math.round(b.width), bars: el.querySelectorAll('rect').length, title: el.querySelector('.gd-pt-head span').textContent, lim: el.querySelector('.gd-pt-ax.on').textContent, own: String(guide.res.cloudMax)}; });
    console.log('kohdan lippu', JSON.stringify(pf));
    // Pekka 24.12.2026: kapea lippu, ja raja on käyttäjän oma raja myös vyöhykkeen lipussa
    if(pf.none || !pf.bars || pf.w > 185 || pf.lim !== pf.own) fail('kohdan lippu ' + JSON.stringify(pf));
    await shot('kohta');
    await page.evaluate(() => guidePtFlagClear());
    // Pekka 25.12.2026: suositus aikaikkunan lopussa -> kaaviossa myös ikkunan viimeinen hetki, siniset palkit = suositellun ajan alku ja loppu
    const pe = await page.evaluate(async () => {
      const orig = guideCloudsAt, c0 = {lat: 66.62, lon: 26.05}, old = guide.res, sel = guide.sel, end = old.win.to.getTime();
      guideCloudsAt = (lat, lon, at) => { const v = orig(lat, lon, at), x = AuroraCore.distKm(lat, lon, c0.lat, c0.lon) < 28 && new Date(at).getTime() >= end - 3600e3 ? 40 : 98; return {...v, vals: v.vals.map(q => q == null ? q : x)}; };
      try{ guideCompute(); }finally{ guideCloudsAt = orig; }
      guideSetMode('results'); renderGuideReport(); guideMarkersDraw(); guideSelect(0); guideAreasDraw();
      const c = guide.res.places[0]; if(!c) return {none: true};
      guidePtFlag(c.area.center ? c.area.center.lat : c.lat, c.area.center ? c.area.center.lon : c.lon, c);
      await new Promise(ok => setTimeout(ok, 700));
      const rs = [...document.querySelectorAll('.gd-ptf rect')], g = guide.res.grid;
      const out = {time: fmtClock(c.area.clear.from) + '–' + fmtClock(c.area.clear.to), atEnd: +c.area.clear.to === end, blue: rs.filter(x => x.getAttribute('fill') === '#00c8ff').length, want: c.area.clearH[1] - c.area.clearH[0] + 1, bars: rs.length, T: g.T};
      window.__peOld = {old, sel}; return out; });
    console.log('kaavio ikkunan lopussa', JSON.stringify(pe));
    if(pe.none || !pe.atEnd || pe.blue !== pe.want || pe.blue < 2) fail('kaavio ikkunan lopussa ' + JSON.stringify(pe));
    await shot('kohta-loppu');
    await page.evaluate(async () => { guidePtFlagClear(); guide.res = window.__peOld.old; guideSetMode('results'); renderGuideReport(); guideMarkersDraw(); guideSelect(window.__peOld.sel); guideAreasDraw(); await new Promise(ok => setTimeout(ok, 700)); guideZoneLabelsSync(); });
    const vg = await page.evaluate(async () => { const c = guide.res.places[guide.sel], seg = document.querySelector('#guideReport .gd-det:not([hidden]) .gd-atabs');
      if(!seg) return {seg: false, good: !!c.area.good};
      seg.querySelectorAll('button')[1].click(); await new Promise(ok => setTimeout(ok, 400)); return {seg: true, same: !!c.area.good.same, km2: c.area.good.km2, all: c.area.km2}; });
    console.log('vyöhykkeet hyvä aika', JSON.stringify(vg));
    if(vg.seg){ await shot('vyohykkeet-hyva-aika'); await page.evaluate(async () => { document.querySelector('#guideReport .gd-det:not([hidden]) .gd-atabs button').click(); await new Promise(ok => setTimeout(ok, 300)); }); }
    // Luvut eivät koske viivoihin (Pekka 22.12.): näkyvän luvun suorakulmio ei leikkaa alueen eikä vyöhykkeiden reunoja
    const zt = await page.evaluate(() => {
      const cr = map.getContainer().getBoundingClientRect(), f = map.getSource('guide-areas')._data.features.filter(x => x.properties.kind === 'zone' || (x.properties.kind === 'area' && x.properties.sel));
      let hit = [];
      for(const e of document.querySelectorAll('.gd-zl:not(.gd-zoff) .gd-zlab')){
        const r = e.getBoundingClientRect(), b = [r.left - cr.left, r.top - cr.top, r.right - cr.left, r.bottom - cr.top];
        for(const x of f) for(const ring of x.geometry.coordinates){ const R = ring.map(q => map.project(q));
          for(let i = 1; i < R.length; i++) if(guideSegBox(R[i - 1].x, R[i - 1].y, R[i].x, R[i].y, b)){ hit.push(e.textContent); break; } }
      }
      return {hit, vis: document.querySelectorAll('.gd-zl:not(.gd-zoff)').length};
    });
    if(zt.hit.length || zt.vis < 2) fail('luvut viivoilla ' + JSON.stringify(zt));
    // Kauempaa (Pekka 22.12.): luvut pienempinä, päällekkäiset piiloon, ei koskaan kahta näkyvää päällekkäin
    const zo = await page.evaluate(async () => {
      map.jumpTo({zoom: map.getZoom() - 1.6}); await new Promise(ok => setTimeout(ok, 700)); guideZoneLabelsSync(); await new Promise(ok => setTimeout(ok, 600));
      const vis = [...document.querySelectorAll('.gd-zl:not(.gd-zoff) .gd-zlab')].map(e => e.getBoundingClientRect());
      let over = 0; vis.forEach((a, i) => vis.slice(i + 1).forEach(b => { if(a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) over++; }));
      return {vis: vis.length, over, zs: +getComputedStyle(document.querySelector('.gd-zl')).getPropertyValue('--zs')};
    });
    if(zo.over || zo.zs >= 1) fail('luvut kauempaa ' + JSON.stringify(zo));
    await shot('vyohykkeet-kaukaa');
    // Hyvin kaukaa (Pekka 22.12.): vain alueen oma raja, sisävyöhykkeet (täyttö, viiva, luku) piilossa, kunnes zoomataan lähemmäs
    const zf = await page.evaluate(async () => {
      map.jumpTo({zoom: map.getZoom() - 2}); await new Promise(ok => setTimeout(ok, 700)); guideZoneLabelsSync(); await new Promise(ok => setTimeout(ok, 600));
      const z = map.getZoom(), f = map.getSource('guide-areas')._data.features.filter(x => x.properties.kind === 'zone');
      return {z: +z.toFixed(2), mz: f.map(x => x.properties.mz), labs: [...document.querySelectorAll('.gd-zl:not(.gd-zoff) .gd-zlab')].map(e => e.textContent),
        area: '≤ ' + (guide.res.places[0].area.lim != null ? guide.res.places[0].area.lim : guide.res.cloudMax) + ' %'};
    });
    if(zf.mz.some(m => !(m > zf.z)) || zf.labs.some(t => t !== zf.area)) fail('vyöhykkeet hyvin kaukaa ' + JSON.stringify(zf));
    await shot('vyohykkeet-hyvin-kaukaa');
  },
  // Liukunapit (17.12.2026, versio 1.1): Info-ikkunan sijaintivalinta liukuu, Guiden segmentit yhtä kapeita kuin Info,
  // pilleri kohotettu kuten X, Analysoi lasinappina joka painuu kuten X, liukusäätimen täyttö. liukunapit-pois = rv-v11 '0' (1.0:n ilme).
  //   node scripts/screenshots.mjs --offline --sizes=360x640,390x844 --states=liukunapit,liukunapit-pois
  'liukunapit': async page => liukunapit(page, true),
  'liukunapit-pois': async page => liukunapit(page, false),
  'guide': async page => {
    const fail = m => { throw new Error('guide: ' + m); };
    const shot = async n => { await page.screenshot({path: page.__shot ? page.__shot(n) : undefined}).catch(() => {}); };
    const real = !!args['guide-file'], err = args.guide === 'virhe';
    await page.waitForFunction(() => typeof places !== 'undefined' && !places.loading && state.cloudGrid && map && map.loaded(), null, {timeout: 20000});
    // Päätös 150: yksi Guide-taso. Pro-tilassa Guide-nappi, Kehittäjä-rivi ja näkyvyystyökalu piilossa; Guide-tila (testi) avaa kaikki.
    const gv = () => page.evaluate(() => ({btn: !$('guideBtn').hidden, row: !$('guideNavRow').hidden, view: Features.canUse('visibilityTool'), an: Features.canUse('guideAnalysis')}));
    await page.evaluate(() => setProTestMode('pro')); await page.waitForTimeout(200);
    let g = await gv(); if(g.btn || g.row || g.view || g.an) fail('Guide auki Pro-tasolla ' + JSON.stringify(g));
    await page.evaluate(() => setProTestMode('guide')); await page.waitForTimeout(200);
    g = await gv(); if(!g.btn || !g.row || !g.view || !g.an) fail('Guide-tila (testi) ei avannut kaikkea ' + JSON.stringify(g));
    await page.evaluate(() => {
      window.__hap = []; haptic.call = (fn, arg) => { window.__hap.push(fn + (arg && (arg.style || arg.type) ? ':' + (arg.style || arg.type) : '')); };
      state.ownLoc = {lat: 66.50, lon: 25.73}; state.infoMode = 'own'; drawOwnMarker();
      const add = (name, lat, lon) => { const r = AuroraCore.placesAdd(places.list, {name, lat, lon}); if(!r.error) places.list = r.places; };
      add('Oma kota, Norvajärvi', 66.672, 25.63); add('Kilpisjärvi', 69.05, 20.79);
      guide.o = {driveMin: 60, window: [17, 29], places: 'both', order: 'best', start: {kind: 'own'}};
      map.jumpTo({center: [25.73, 66.5], zoom: 6});
    });
    // Tarkat tarkistukset vain puhelinleveydellä ja suomeksi (tekstit); muuten savutesti: avaus, analyysi, kuva.
    if(LANG !== 'fi' || (await page.evaluate(() => innerWidth)) >= 700){
      await page.click('#guideBtn'); await page.waitForTimeout(450); await shot('syotteet');
      await page.click('#guideRun'); await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000});
      await page.waitForFunction(() => !guideAnim, null, {timeout: 8000}); await page.waitForTimeout(350);
      if(await page.evaluate(() => !guide.markers.length || $('guideBody').scrollWidth > $('guideBody').clientWidth + 1)) fail('savutesti');
      await page.evaluate(() => document.querySelector('#guideReport .gd-rowh').click()); await page.waitForTimeout(400);
      return;
    }
    // 1) Nappi pikapalkissa heti Oma sijainti -napin alla, sama koko.
    const btn = await page.evaluate(() => { const g = $('guideBtn').getBoundingClientRect(), l = $('locateBtn').getBoundingClientRect();
      return {vis: !$('guideBtn').hidden && g.width > 0, w: g.width, lw: l.width, dx: Math.abs(g.left - l.left), gap: g.top - l.bottom, step: l.top - $('placesBtn').getBoundingClientRect().bottom}; });
    if(!btn.vis || btn.w !== btn.lw || btn.dx > 0.5 || Math.abs(btn.gap - btn.step) > 0.5) fail('nappi ' + JSON.stringify(btn));
    await shot('nappi');
    await page.click('#guideBtn'); await page.waitForTimeout(450);
    const form = await page.evaluate(() => ({open: $('guideSheet').classList.contains('open'), full: $('guideSheet').classList.contains('full'), start: $('guideStart').textContent,
      veh: !!document.querySelector('#guideVehSeg'), on: $('guideBtn').classList.contains('on')}));
    if(!form.open || !form.full || form.veh || !form.on || form.start !== 'Oma sijainti') fail('syötteet ' + JSON.stringify(form));
    await shot('syotteet');
    // 2) Lähtöpaikka kartalta: paneeli pienenee, tähtäin, napautus + vahvistus.
    await page.click('#guideStartSeg button:nth-of-type(2)'); await page.waitForTimeout(700);
    const pick = await page.evaluate(() => ({mode: guide.mode, h: $('guideSheet').offsetHeight, H: innerHeight, cross: !$('guideCross').hidden, c: $('guideCross').getBoundingClientRect().top + 24}));
    if(pick.mode !== 'pick' || !pick.cross || pick.h > pick.H * 0.4 || pick.c > pick.H - pick.h) fail('valinta kartalta ' + JSON.stringify(pick));
    await shot('kartalta');
    await page.mouse.click(120, 200); await page.waitForTimeout(600);
    const tapped = await page.evaluate(() => { const p = state.point; return {ll: guide.pickLL, flag: !!p}; });
    if(!tapped.ll || tapped.flag) fail('napautus valinnassa ' + JSON.stringify(tapped));
    await page.click('#guidePickOk'); await page.waitForTimeout(400);
    const picked = await page.evaluate(() => ({mode: guide.mode, s: guide.o.start, txt: $('guideStart').textContent}));
    if(picked.mode !== 'form' || picked.s.kind !== 'point' || Math.abs(picked.s.lat - tapped.ll.lat) > 1e-4 || !picked.txt.startsWith('Valittu piste')) fail('vahvistus ' + JSON.stringify(picked));
    // Pekka 24.12.2026: valitun "Valitse kartalta" napautus avaa kohdistuksen uudelleen (myös lasinapeilla), ja uudelleen avattu työkalu alkaa omasta sijainnista
    await page.click('#guideStartSeg button:nth-of-type(2)'); await page.waitForTimeout(900);
    const again = await page.evaluate(() => { const m = guide.mode, ll = guide.pickLL; guidePickOk(); return {m, same: !!ll && Math.abs(ll.lat - guide.o.start.lat) < 1e-4, glass: document.documentElement.classList.contains('glass')}; });
    await page.evaluate(() => { guideCloseSheet(); guideOpen(); }); await page.waitForTimeout(400);
    const reop = await page.evaluate(() => ({mode: guide.mode, s: guide.o.start.kind, txt: $('guideStart').textContent}));
    console.log('    guide lähtöpaikka uudelleen: ' + JSON.stringify({again, reop}));
    if(again.m !== 'pick' || !again.same || reop.mode !== 'form' || reop.s !== 'own' || reop.txt !== 'Oma sijainti') fail('lähtöpaikka uudelleen ' + JSON.stringify({again, reop}));
    await page.evaluate(() => { guide.o.start = {kind: 'point', lat: 67, lon: 25, name: null}; guideRender(); }); await page.waitForTimeout(200);
    // 3) 15.12.2026 (Pekka): ei "Oma paikka" -valintaa; valittu pilleri liukuu (.seg-ind) uuteen valintaan.
    const seg0 = await page.evaluate(() => ({n: $('guideStartSeg').querySelectorAll('button').length, pl: !!$('guideStartPlaces')}));
    if(seg0.n !== 2 || seg0.pl) fail('lähtöpaikan valinnat ' + JSON.stringify(seg0));
    await page.click('#guideStartSeg button:nth-of-type(1)'); await page.waitForTimeout(60);
    const mid = await page.evaluate(() => { const i = $('guideStartSeg').querySelector('.seg-ind'), b = $('guideStartSeg').querySelectorAll('button');
      return {x: new DOMMatrix(getComputedStyle(i).transform).m41, a: b[0].offsetLeft, b: b[1].offsetLeft, anim: !i.classList.contains('no-anim'), bg: getComputedStyle(b[0]).backgroundColor}; });
    if(!(mid.anim && mid.x < mid.b - 1 && mid.x > mid.a + 1)) fail('pilleri ei liu\'u ' + JSON.stringify(mid));
    if(mid.bg !== 'rgba(0, 0, 0, 0)') fail('napin oma tausta ' + JSON.stringify(mid));
    await page.waitForTimeout(600);
    const end = await page.evaluate(() => { const i = $('guideStartSeg').querySelector('.seg-ind'), b = $('guideStartSeg').querySelector('button');
      return {x: new DOMMatrix(getComputedStyle(i).transform).m41, w: i.offsetWidth, a: b.offsetLeft, bw: b.offsetWidth, s: guide.o.start.kind}; });
    if(Math.abs(end.x - end.a) > 0.5 || Math.abs(end.w - end.bw) > 0.5 || end.s !== 'own') fail('pilleri perillä ' + JSON.stringify(end));
    await shot('liukuva-pilleri');
    // 4) Haptiikka: liukusäädin askel kerrallaan, Analysoi isku + onnistumisvärinä.
    await page.evaluate(() => { window.__hap.length = 0; const s = $('guideDrive'); for(const v of [90, 120, 120, 60]){ s.value = v; s.dispatchEvent(new Event('input', {bubbles: true})); }
      s.dispatchEvent(new Event('change', {bubbles: true})); });
    const hap1 = await page.evaluate(() => window.__hap.join());
    if(hap1 !== 'selectionStart,selectionChanged,selectionEnd' && (hap1.match(/selectionChanged/g) || []).length < 1) fail('liukusäätimen haptiikka ' + hap1);
    // 14.12.2026 (Pekka): aikaikkuna kahden kahvan liukusäätimellä 17–05, naksahdus joka tunnilla, kahvat eivät ohita toisiaan.
    const wr0 = await page.evaluate(() => { const r = $('guideWinRange').getBoundingClientRect(); return {x: r.left, w: r.width, y: r.top + r.height / 2, val: $('guideWinVal').textContent, o: guide.o.window.join()}; });
    await page.evaluate(() => { window.__hap.length = 0; });
    const step = (wr0.w - 26) / 12;
    await page.mouse.move(wr0.x + 13, wr0.y); await page.mouse.down(); await page.mouse.move(wr0.x + 13 + step * 3, wr0.y, {steps: 8}); await page.mouse.up();   // alku 17 -> 20
    await page.mouse.move(wr0.x + wr0.w - 13, wr0.y); await page.mouse.down(); await page.mouse.move(wr0.x + wr0.w - 13 - step * 6, wr0.y, {steps: 8}); await page.mouse.up();   // loppu 29 -> 23
    const wr1 = await page.evaluate(() => ({o: guide.o.window.join(), val: $('guideWinVal').textContent, hap: window.__hap.length, saved: JSON.parse(localStorage.getItem('rv-guide')).window.join()}));
    await page.evaluate(() => { const a = $('guideWinA'); a.value = 26; a.dispatchEvent(new Event('input', {bubbles: true})); a.dispatchEvent(new Event('change', {bubbles: true})); });
    const wr2 = await page.evaluate(() => guide.o.window.join());
    console.log('    guide aikaikkuna: ' + JSON.stringify({wr0, wr1, wr2}));
    if(!/^\S+ 17\.00 – \S+ 05\.00$/.test(wr0.val) || wr0.o !== '17,29') fail('aikaikkunan oletus ' + JSON.stringify(wr0));
    if(wr1.o !== '20,23' || !/^\S+ 20\.00–23\.00$/.test(wr1.val) || wr1.saved !== '20,23' || wr1.hap < 6) fail('aikaikkunan veto ' + JSON.stringify(wr1));
    if(wr2 !== '22,23') fail('alku ohitti lopun ' + wr2);
    // Keskiyön ylitys: 22–02 näkyy tekstinä oikein ja tallentuu muodossa [22, 26].
    const wr3 = await page.evaluate(() => { const b = $('guideWinB'); b.value = 26; b.dispatchEvent(new Event('input', {bubbles: true})); b.dispatchEvent(new Event('change', {bubbles: true}));
      return {o: guide.o.window.join(), val: $('guideWinVal').textContent, max: $('guideWinB').getAttribute('aria-valuetext')}; });
    if(wr3.o !== '22,26' || !/^\S+ 22\.00 – \S+ 02\.00$/.test(wr3.val)) fail('keskiyön ylitys ' + JSON.stringify(wr3));
    // Päätös 183: yöparit ja pisin aikaikkunan teksti yhdellä rivillä kaikilla kielillä, myös 12 h kellolla
    const nfit = await page.evaluate(async () => { const L = LANG, c = UNITS.clock, out = [];
      for(const l of ['fi', 'en', 'zh-Hans', 'es', 'fr']) for(const k of ['24', '12']){ setUnit('clock', k); await setLanguage(l); guideWinSync([22, 29]);
        const v = $('guideWinVal'), h = v.parentElement, lab = $('guideWinLabel'), R = document.createRange();
        const one = e => { R.selectNodeContents(e); const q = [...R.getClientRects()].filter(x => x.width); return Math.max(...q.map(x => x.bottom)) - Math.min(...q.map(x => x.top)) < 30; };
        const bad = [...$('guideNightSeg').querySelectorAll('button')].filter(b => { R.selectNodeContents(b); const t = R.getBoundingClientRect(), q = b.getBoundingClientRect(); return !one(b) || t.left < q.left + 2 || t.right > q.right - 2; }).map(b => b.textContent);
        if(bad.length || !one(lab) || h.scrollWidth > h.clientWidth + 1) out.push({l, k, bad, val: v.textContent, lab: one(lab), sw: h.scrollWidth, cw: h.clientWidth}); }
      setUnit('clock', c); await setLanguage(L); guideWinSync(); return out; });
    if(nfit.length) fail('yöparit eivät mahdu ' + JSON.stringify(nfit));
    await shot('aikaikkuna');
    await page.evaluate(() => { guideSet('window', AuroraCore.GUIDE.windowRange.def.slice()); window.__hap.length = 0; });
    await page.click('#guideRun');
    await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000});
    // Päätös 153: skannausanimaatio käynnissä (paneeli pieni, helmet piilossa), sitten lopputila.
    await page.waitForTimeout(400);
    const an = await page.evaluate(() => ({on: !!guideAnim, hid: guide.markers.filter(m => m.getElement().classList.contains('gd-pre')).length, snap: guide.snap, h: $('guideSheet').offsetHeight}));
    console.log('    guide animaatio: ' + JSON.stringify(an));
    if(!an.on || an.hid < 1) fail('animaatio ei käynnistynyt ' + JSON.stringify(an));
    await shot('skannaus');
    await page.waitForFunction(() => !guideAnim, null, {timeout: 8000}); await page.waitForTimeout(350);
    const r = await page.evaluate(() => { const g = guide.res, sh = $('guideSheet').getBoundingClientRect(), mb = $('menuBtn').getBoundingClientRect();
      const mk = guide.markers.map(m => { const b = m.getElement().getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2, t: m.getElement().textContent.trim(), sel: m.getElement().classList.contains('sel'), w: b.width,
        cls: [...m.getElement().classList].find(c => c.startsWith('gd-cls-')), tip: (() => { const p = map.project(m.getLngLat()); return Math.round(b.bottom - p.y); })(), wedge: !!m.getElement().querySelector('.gd-wedge'), star: !!m.getElement().querySelector('.gd-own')}; });
      const ob = guide.originMk.getElement().getBoundingClientRect();
      return {kind: g.kind, n: g.places.length, pre: g.places.filter(c => c.kind === 'pre').length, own: g.places.filter(c => c.kind === 'own').map(c => c.name), far: g.ownFar.map(c => c.name),
        counts: g.counts, ms: Math.round(guide.ms), hap: window.__hap.join(), snap: guide.snap, sheetTop: sh.top, H: innerHeight, W: innerWidth, top: mb.bottom, mk, origin: {x: ob.left + 11, y: ob.top + 11},
        pos: $('guidePos').textContent, nav: !$('guideNav').hidden, dirs: [...document.querySelectorAll('#guideReport .gd-dir h4')].map(x => x.textContent),
        minSep: Math.min(...g.places.flatMap((a, i) => g.places.slice(i + 1).filter(b => a.kind === 'pre' && b.kind === 'pre').map(b => AuroraCore.distKm(a.lat, a.lon, b.lat, b.lon)))),
        maxDrive: Math.max(...g.places.map(c => c.driveMin)), nums: g.places.map(c => c.num), alt: g.places.filter(c => c.alt).length,
        card: (document.querySelector('#guideReport .gd-card') || {}).innerText || '', pre_: guide.markers.filter(m => m.getElement().classList.contains('gd-pre')).length,
        anim: (() => { const d = map.getSource('guide-anim'), q = map.getSource('guide-plan'); const f = d && d._data && d._data.features || [], h = q && q._data && q._data.features || [];
          return {view: f.filter(x => x.properties.kind === 'view').length, transit: f.filter(x => x.properties.kind === 'transit').length, branch: f.filter(x => x.properties.kind === 'branch').length,
            dots: h.filter(x => x.properties.kind === 'dot').length, dim: h.filter(x => x.properties.kind === 'dim').length, sweep: f.filter(x => x.properties.kind === 'sweep').length,
            walk: f.filter(x => x.properties.kind === 'walk').length, viewPts: f.filter(x => x.properties.kind === 'view').reduce((n, x) => n + x.geometry.coordinates.length, 0), route: !!(guide.res && guide.res.route)}; })()}; });
    console.log('    guide: ' + JSON.stringify({...r, mk: r.mk.length}));
    if(!err && r.anim && r.n && (!r.anim.route || r.anim.walk < 1 || r.anim.viewPts < 20)) fail('ajoreitti ei piirtynyt: ' + JSON.stringify(r.anim));
    if(err){ if(r.pre !== 0 || !r.own.length) fail('tiedostovirhe: ' + JSON.stringify(r.counts)); }
    else{
      if(r.kind !== 'ok' || r.pre < 2 || r.pre > 8) fail('tulos ' + JSON.stringify(r.counts));
      if(real && r.counts.pre !== 2848) fail('oikeassa tiedostossa ' + r.counts.pre + ' paikkaa');
      if(r.minSep < 5) fail('paikat alle 5 km toisistaan: ' + r.minSep);
    }
    if(r.maxDrive > 60) fail('ajoaika yli rajan ' + r.maxDrive);
    if(!r.own.includes('Oma kota, Norvajärvi') || r.far.join() !== 'Kilpisjärvi') fail('omat paikat ' + JSON.stringify([r.own, r.far]));
    if(!r.hap.startsWith('impact:MEDIUM') || r.hap.split('impact:MEDIUM').length !== 3 || r.hap.includes('notification')) fail('Analysoi-haptiikka ' + r.hap);
    if(r.snap !== 'half' || Math.abs(r.sheetTop - r.H * 0.5) > 3) fail('paneeli ei puolivälissä ' + r.snap + ' ' + r.sheetTop);
    if(r.mk.length !== r.n || r.mk.map(m => m.t).join() !== r.mk.map((m, i) => i + 1).join() || !r.mk[0].sel || r.mk.filter(m => m.sel).length !== 1) fail('merkit ' + JSON.stringify(r.mk.map(m => [m.t, m.sel])));
    if(r.mk[0].w <= r.mk[1].w) fail('valittu merkki ei ole isompi');
    if(r.nums.join() !== r.nums.map((x, i) => i + 1).join()) fail('numerot eivät ole kokeilujärjestyksessä ' + r.nums);
    if(r.pre_) fail('helmiä piilossa animaation jälkeen ' + r.pre_);
    if(!r.anim.view || r.anim.sweep || r.anim.dots < r.n || r.anim.dim < 5 || (r.alt > 0) !== (r.anim.branch > 0)) fail('reittinauha ' + JSON.stringify(r.anim));
    for(const w of ['Suositus: ', 'mallia ennustaa pilvisyyttä enintään 60 %', 'Viiva on ajoreitti', 'enintään 60 % klo']) if(!r.card.includes(w)) fail('suosituskortista puuttuu "' + w + '": ' + r.card);
    // 14.12.2026 (Pekka): Muut suunnat pois, ylärivi kiinteänä listan yläpuolella, pienennysnappi, reitin ajoajat, nauha teiden päällä ja nimien alla.
    if(r.dirs.some(d => /Muut suunnat/.test(d))) fail('Muut suunnat näkyy');
    const top = await page.evaluate(() => { const t = $('guideTop'), b = $('guideBody').getBoundingClientRect(), tb = t.getBoundingClientRect(), L = map.getStyle().layers.map(l => l.id);
      return {hidden: t.hidden, txt: t.innerText, inBody: $('guideBody').contains(t), above: tb.bottom <= b.top + 1, rep: !!document.querySelector('#guideReport .gd-headline'),
        route: guide.res.plan && guide.res.plan.beads.filter(c => c.routeMin != null).length, walk: guide.res.plan && guide.res.plan.beads.filter(c => c.walkM != null).length,
        note: [...document.querySelectorAll('#guideReport .gd-note')].map(x => x.innerText).join(' '),
        iView: L.indexOf('guide-view'), iRoad: Math.max(L.indexOf('vt-road-major'), L.indexOf('vt-road-minor')), iLab: L.findIndex(id => /^vt-label/.test(id)), run: !!$('guideRun').querySelector('svg')}; });
    console.log('    guide ylärivi: ' + JSON.stringify(top));
    if(top.hidden || !/Kp/.test(top.txt) || top.inBody || !top.above || top.rep) fail('ylärivi ei kiinteä ' + JSON.stringify(top));
    if(top.iView < 0 || top.iView < top.iRoad || (top.iLab >= 0 && top.iView > top.iLab)) fail('nauhan tasojärjestys ' + JSON.stringify(top));
    if(!top.run) fail('Analysoi-napista puuttuu kuvake');
    if(!err && r.anim.route && (!top.route || !/reittihaun tuloksia/.test(top.note))) fail('reitin ajoajat eivät päivittyneet ' + JSON.stringify(top));
    // Päätös 159 täsmennys (14.12.2026, Pekka): nuoli pienentää VAIN tiivistelmäkortin, ikkunan koko ja ylärivi pysyvät.
    if(await page.$('#guideMin')) fail('ylärivin koko ikkunan pienennysnappi yhä olemassa');
    const mn0 = await page.evaluate(() => ({snap: guide.snap, h: $('guideSheet').offsetHeight}));
    if(await page.$('#guideReport .gd-card .gd-min')){
      await page.click('#guideReport .gd-card .gd-min'); await page.waitForTimeout(300);
      const mn = await page.evaluate(() => { const c = document.querySelector('#guideReport .gd-card'), vis = [...c.children].filter(x => x.offsetHeight > 0).map(x => x.className);
        return {snap: guide.snap, h: $('guideSheet').offsetHeight, min: c.classList.contains('min'), exp: c.querySelector('.gd-min').getAttribute('aria-expanded'), vis, title: c.querySelector('h3').innerText, items: document.querySelectorAll('#guideReport .gd-item').length, top: !$('guideTop').hidden}; });
      console.log('    guide kortin pienennys: ' + JSON.stringify(mn));
      if(!mn.min || mn.exp !== 'false' || mn.vis.join() !== 'gd-card-h' || !/Suositus/.test(mn.title) || mn.snap !== mn0.snap || Math.abs(mn.h - mn0.h) > 1 || !mn.items || !mn.top) fail('kortin pienennys ' + JSON.stringify(mn));
      await shot('pienennetty');
      await page.click('#guideReport .gd-card h3'); await page.waitForTimeout(300);
      if(await page.evaluate(() => document.querySelector('#guideReport .gd-card').classList.contains('min') || guide.cardMin)) fail('kortti ei suurentunut otsikosta');
    }
    // 14.12.2026 (Pekka): viimeisin analyysi säilyy (localStorage) ja avautuu Guide-napista laskenta-ajan kanssa; vanhenee seuraavana puoltapäivää.
    const rs = await page.evaluate(async () => {
      const before = {dir: guide.res.plan && guide.res.plan.dir, n: guide.res.places.length, route: !!guide.res.route};
      const size = (localStorage.getItem('rv-guide-last') || '').length;
      guideCloseSheet(); guide.res = null; guideOpen(); await new Promise(r => setTimeout(r, 400));
      const g = guide.res, same = g && g.plan.beads.every(c => g.places.includes(c)) && (!g.plan.backup || g.places.includes(g.plan.backup.place));
      const after = {mode: guide.mode, dir: g && g.plan && g.plan.dir, n: g ? g.places.length : 0, route: !!(g && g.route), mk: guide.markers.length, same,
        top: $('guideTop').innerText, at: g && g.win && g.win.hours[0] instanceof Date};
      const d = JSON.parse(localStorage.getItem('rv-guide-last')); d.at -= 36 * 3600e3; localStorage.setItem('rv-guide-last', JSON.stringify(d));
      guideCloseSheet(); guide.res = null; guideOpen(); await new Promise(r => setTimeout(r, 200));
      const old = {mode: guide.mode, kept: !!localStorage.getItem('rv-guide-last')};
      return {before, after, old, size};
    });
    console.log('    guide tallennus: ' + JSON.stringify(rs));
    if(rs.after.mode !== 'results' || rs.after.dir !== rs.before.dir || rs.after.n !== rs.before.n || rs.after.route !== rs.before.route || rs.after.mk !== rs.after.n || !rs.after.same || !rs.after.at
      || !/Laskettu \d/.test(rs.after.top)) fail('tallennettu analyysi ei palautunut ' + JSON.stringify(rs));
    if(rs.old.mode !== 'form' || rs.old.kept) fail('vanhentunut analyysi avautui ' + JSON.stringify(rs.old));
    if(rs.size > 600e3) fail('tallennus liian iso ' + rs.size);
    await page.click('#guideRun'); await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000});
    await page.waitForFunction(() => !guideAnim, null, {timeout: 8000}); await page.waitForTimeout(400);
    // 8.12.2026: lopputilassa vain nauha (himmennys ja pisteet läpinäkyviä), helmet selkeistä paikoista samalle tunnille, nuppineulan kärki paikassa.
    const fin = await page.evaluate(() => { const p = guide.res.plan, b = p ? p.beads : [];
      return {dim: map.getPaintProperty('guide-dim', 'fill-opacity'), dbg: !!map.getSource('guide-dbg') || !!document.getElementById('guideArea'),
        hours: [...new Set(b.map(c => c.best && c.best.i))], fixed: b.every(c => c.best && c.best.fixed), clear: b.map(c => c.best && c.best.agree ? c.best.agree.k : -1), none: p ? p.none : true}; });
    if(fin.dim !== 0 || fin.dbg) fail('lopputilassa sektoreita ' + JSON.stringify(fin));
    if(!fin.none && (fin.hours.length !== 1 || !fin.fixed || fin.clear.some(k => k < 1))) fail('helmet eivät ole selkeitä samalla tunnilla ' + JSON.stringify(fin));
    if(r.mk.some(m => Math.abs(m.tip) > 3)) fail('nuppineulan kärki ei osu paikkaan ' + JSON.stringify(r.mk.map(m => m.tip)));
    if(r.mk.filter(m => m.star).length !== r.own.length) fail('oman paikan tähti puuttuu');
    if(r.mk.some(m => m.wedge)) fail('kiila (nuppineulassa ei kiilaa, 8.12.2026)');
    for(const m of [...r.mk, r.origin]) if(m.x < 8 || m.x > r.W - 8 || m.y < r.top || m.y > r.sheetTop - 4) fail('merkki paneelin alla tai näkymän ulkopuolella ' + JSON.stringify(m) + ' top ' + r.top + ' sheet ' + r.sheetTop);
    if(!r.nav || r.pos !== '1 / ' + r.n) fail('selaus ' + r.pos);
    await shot('tulokset');
    // 5) Selaus: seuraava-nappi, kartan merkki, vaakapyyhkäisy otsikossa.
    await page.click('#guideNext'); await page.waitForTimeout(650);
    let st = await page.evaluate(() => { const c = guide.res.places[guide.sel], p = map.project([c.lon, c.lat]), sel = document.querySelector('#guideReport .gd-item.sel');
      return {sel: guide.sel, pos: $('guidePos').textContent, y: p.y, x: p.x, sheetTop: $('guideSheet').getBoundingClientRect().top, rowTop: sel ? sel.getBoundingClientRect().top - $('guideBody').getBoundingClientRect().top : null, mkSel: guide.markers.findIndex(m => m.getElement().classList.contains('sel'))}; });
    if(st.sel !== 1 || !st.pos.startsWith('2 /') || st.mkSel !== 1) fail('seuraava ' + JSON.stringify(st));
    if(st.y > st.sheetTop - 20 || st.y < r.top || Math.abs(st.x - r.W / 2) > r.W * 0.25) fail('valittu ei paneelin yläpuolella keskellä ' + JSON.stringify(st));
    if(st.rowTop == null || st.rowTop < -2 || st.rowTop > 160) fail('lista ei vierinyt valittuun ' + st.rowTop);
    if(r.n >= 3){
      await page.evaluate(() => guide.markers[2].getElement().click()); await page.waitForTimeout(650);
      st = await page.evaluate(() => ({sel: guide.sel, point: !!state.point}));
      if(st.sel !== 2 || st.point) fail('merkin napautus ' + JSON.stringify(st));
      const hb = await page.evaluate(() => { const b = $('guidePos').getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
      await page.mouse.move(hb.x, hb.y); await page.mouse.down(); await page.mouse.move(hb.x + 30, hb.y + 2, {steps: 3}); await page.mouse.move(hb.x + 90, hb.y + 3, {steps: 4}); await page.mouse.up();
      await page.waitForTimeout(600);
      if(await page.evaluate(() => guide.sel) !== 1) fail('vaakapyyhkäisy oikealle ei vaihtanut edelliseen');
    }
    // 6) Avattava rivi: yksi auki kerrallaan, tiedot.
    const rows = await page.evaluate(() => { const a = [...document.querySelectorAll('#guideReport .gd-item[data-list="places"]')]; const pre = a.find(x => guide.res.places[+x.dataset.i].kind === 'pre'), other = a.find(x => x !== pre);
      return {pre: pre ? +pre.dataset.i : null, other: other ? +other.dataset.i : null}; });
    const openRow = i => page.evaluate(i => document.querySelector('#guideReport .gd-item[data-list="places"][data-i="' + i + '"] .gd-rowh').click(), i);
    if(rows.other != null){ await openRow(rows.other); await page.waitForTimeout(200); }
    if(rows.pre != null){
      await openRow(rows.pre); await page.waitForTimeout(500);
      const det = await page.evaluate(i => { const it = document.querySelector('#guideReport .gd-item[data-list="places"][data-i="' + i + '"]'), c = guide.res.places[i];
        return {open: [...document.querySelectorAll('#guideReport .gd-rowh[aria-expanded="true"]')].length, txt: it.querySelector('.gd-det').innerText, sel: guide.sel, compass: !!it.querySelector('.gd-compass'), dir: c.sectorDir,
          src: c.src, parkM: c.parkM, glow: c.glow, lit: c.lit, laavuM: c.laavuM,
          small: [...it.querySelectorAll('button')].map(b => [b.textContent.trim().slice(0, 14), Math.round(b.getBoundingClientRect().height)]).filter(([, h]) => h < 44)}; }, rows.pre);
      if(det.open !== 1 || det.sel !== rows.pre) fail('avattava rivi ' + JSON.stringify({open: det.open, sel: det.sel}));
      for(const w of ['Perillä', 'Säämallit', 'Avoin näkymä', 'Maasto', 'Pysäköinti', 'Tie', 'Valosaaste', 'Koordinaatit', 'Navigoi'].concat(det.lit ? ['Katuvalot'] : []))
        if(!det.txt.includes(w)) fail('avatusta rivistä puuttuu "' + w + '": ' + det.txt.replace(/\n/g, ' | '));
      // 14.12.2026 (Pekka): Mahdollisuus- ja Laavu-rivit poistettu.
      if(/Mahdollisuus|Laavu|Lähin varapaikka/.test(det.txt)) fail('poistettu rivi näkyy: ' + det.txt.replace(/\n/g, ' | '));
      // 14.12.2026 (Pekka): ei mahdollisuusprosenttia listan riveillä eikä Paras tunti -rivillä (Säämallit-rivin pilvisyys % sallittu).
      const pctRows = await page.evaluate(() => [...document.querySelectorAll('#guideReport .gd-rowh')].map(b => b.innerText.replace(/enintään \d+ %/g, '')).filter(x => /%/.test(x)));   // päätös 164: pilvisyyden yläraja "alle 60 %" sallittu
      if(pctRows.length) fail('listan rivillä prosentti: ' + pctRows[0]);
      if(/Paras tunti[^\n]*%/.test(det.txt)) fail('Paras tunti -rivillä prosentti: ' + det.txt);
      if(!/tunnettu paikka|päässä|ei tietoa, tarkista/.test(det.txt) || !/talvihoidettu|yksityis- tai metsäautotie/.test(det.txt) || !/tielle/.test(det.txt)
        || !/ei pohjoisessa|lievää kajoa|selvää kajoa pohjoisessa/.test(det.txt)) fail('avatun rivin tiedot ' + det.txt.replace(/\n/g, ' | '));
      if(['parkkipaikka', 'levähdysalue'].includes(det.src) && !/tunnettu paikka/.test(det.txt)) fail('parkkipaikan pysäköinti ' + det.txt);
      if(!/\d+\.\d{5}, \d+\.\d{5}/.test(det.txt)) fail('koordinaatit ' + det.txt);
      if(det.small.length) fail('alle 44 px ' + JSON.stringify(det.small));
      await page.evaluate(() => { $('guideSheet').querySelector('.gd-item .gd-rowh[aria-expanded="true"]').scrollIntoView({block: 'start'}); });
      // Kopiointi (leikepöytä voi puuttua testiselaimesta: riittää, että nappi vastaa).
      await page.evaluate(() => document.querySelector('#guideReport .gd-det:not([hidden]) [data-act="copy"]').click()); await page.waitForTimeout(250);
      if(await page.evaluate(() => document.querySelector('#guideReport .gd-det:not([hidden]) [data-act="copy"]').getAttribute('aria-label')) !== 'Kopioitu') fail('kopiointinappi ei vastannut');
      // 14.12.2026: Säämallit-rivin avaus näyttää pilvisyyden malleittain (yksi rivi mallia kohti).
      const mt = async () => page.evaluate(() => { const d = document.querySelector('#guideReport .gd-det:not([hidden])'), tr = d.querySelector('.gd-models');
        return {hidden: tr ? tr.hidden : null, rows: tr ? tr.querySelectorAll('.gd-mrow').length : 0, n: guide.modelsNow.length, txt: tr ? tr.innerText : '', exp: d.querySelector('.gd-mtog').getAttribute('aria-expanded')}; });
      if((await mt()).hidden !== true) fail('mallirivit näkyvät ennen avausta');
      await page.evaluate(() => document.querySelector('#guideReport .gd-det:not([hidden]) [data-act="models"]').click()); await page.waitForTimeout(200);
      const m1 = await mt();
      if(m1.hidden || m1.exp !== 'true' || m1.rows !== m1.n || !/pilvisyys \d+ %|Ei dataa/.test(m1.txt)) fail('mallirivit ' + JSON.stringify(m1));
      if(m1.hidden === false) await shot('mallit');
      // 6b) Versio 3 (päätökset 142–146): yön otsikko, mallien yksimielisyys, Omat paikat -osio, talvitiesuodatus ja kokeilukerrokset.
      const v3 = () => page.evaluate(() => { const r = guide.res, det = document.querySelector('#guideReport .gd-det:not([hidden])');
        return {head: (document.querySelector('.gd-headline') || {}).textContent || '', models: r.models, blocks: r.blocks.length, used: r.counts.blocks, road: r.counts.road, roadFilter: r.roadFilter,
          ownIn: r.ownIn.map(c => [c.name, c.num]), agree: [...document.querySelectorAll('#guideReport .gd-line')].filter(x => /enintään 60 % \d\/\d/.test(x.textContent)).length, full: document.querySelectorAll('#guideReport .gd-line svg').length, unan: r.places.map(c => c.unanimous ? 1 : 0).join(''), skySw: !!document.getElementById('guideDbgSkySwitch'),
          areaBtn: !!document.getElementById('guideArea'), det: det ? det.innerText : '', sw: $('guideRoadsSwitch').getAttribute('aria-checked'), winterOnly: r.places.filter(c => c.kind === 'pre').every(c => c.winter),
          sections: [...document.querySelectorAll('#guideReport .gd-dir h4')].map(x => x.textContent), wide: $('guideBody').scrollWidth > $('guideBody').clientWidth + 1}; });
      let v = await v3();
      console.log('    guide v3: ' + JSON.stringify({...v, det: undefined}));
      if(!/Kp \d+(,\d)? \(yön huippu\)/.test(v.head) || !/Kuu \d+ %/.test(v.head) || !/Pimeää (\d|koko)/.test(v.head)) fail('yön otsikko "' + v.head + '"');
      if(v.models < 1 || v.agree < 1 || !/Säämallit\s+\d\/\d ennustaa enintään 60 %/.test(v.det)) fail('mallien yksimielisyys ' + JSON.stringify([v.models, v.agree]));
      // päätös 148: täysin yksimieliset merkittyinä (ei suodatin); järjestys on kokeilujärjestys (päätös 153)
      if(v.full !== (v.unan.match(/1/g) || []).length + (await page.evaluate(() => guide.res.ownIn.filter(c => c.unanimous && c.inRange).length))) fail('yksimielisyysmerkki ' + JSON.stringify([v.full, v.unan]));
      if(v.blocks !== 8 || v.used < 1 || v.used > 7) fail('aluetaso ' + JSON.stringify([v.blocks, v.used]));
      if(!v.sections.includes('Paikat kokeilujärjestyksessä') || !v.sections.includes('Omat paikat') || !v.ownIn.some(o => o[0] === 'Oma kota, Norvajärvi')) fail('Omat paikat -osio ' + JSON.stringify([v.sections, v.ownIn]));
      if(!real && (v.road < 1 || !v.roadFilter || !v.winterOnly || v.sw !== 'false')) fail('talvitiesuodatus ' + JSON.stringify([v.road, v.roadFilter, v.winterOnly, v.sw]));
      if(real && v.roadFilter) fail('vanha tiedosto ilman talvitie-kenttää ei saa suodattua');
      if(v.skySw || v.areaBtn || /Pilvisyys katselusuunnassa/.test(v.det)) fail('kokeilukerrokset (aluekartta ja pilvisektori poistettu 8.12.2026) ' + JSON.stringify([v.skySw, v.areaBtn]));
      if(/Lähin varapaikka/.test(v.det)) fail('lähin varapaikka -rivi näkyy (poistettu 14.12.2026)');
      if(v.wide) fail('raportti leveämpi kuin paneeli');
      await shot('taulukko');
      if(!real){   // kytkin "Näytä myös yksityis- ja metsäautotiet": muistetaan ja näyttää kaikki
        await page.click('#guideBack'); await page.waitForTimeout(300);
        await page.click('#guideRoadsSwitch'); await page.waitForTimeout(100);
        const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rv-guide')).allRoads);
        await page.click('#guideRun'); await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000}); await page.waitForFunction(() => !guideAnim, null, {timeout: 8000}); await page.waitForTimeout(350);
        v = await v3();
        if(saved !== true || v.road !== 0 || v.sw !== 'true') fail('talvitiekytkin ' + JSON.stringify([saved, v.road, v.sw]));
      }
    }
    // 7) Kolme pysähdyskohtaa vetämällä otsikkorivistä: puoliväli -> koko -> pieni.
    const drag = async dy => { const hb = await page.evaluate(() => { const b = $('guidePos').getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
      await page.mouse.move(hb.x, hb.y); await page.mouse.down(); for(let k = 1; k <= 8; k++){ await page.mouse.move(hb.x, hb.y + dy * k / 8); await page.waitForTimeout(40); }
      await page.waitForTimeout(250); await page.mouse.up(); await page.waitForTimeout(450);
      return page.evaluate(() => ({snap: guide.snap, h: $('guideSheet').offsetHeight, H: innerHeight, full: $('guideSheet').classList.contains('full'), nav: $('guidePrev').getBoundingClientRect().bottom < innerHeight})); };
    let sn = await drag(-260);
    if(sn.snap !== 'full' || !sn.full) fail('veto ylös -> koko ' + JSON.stringify(sn));
    await shot('koko');
    sn = await drag(600);
    if(sn.snap !== 'small' || Math.abs(sn.h - Math.max(120, Math.round(sn.H * 0.2))) > 3 || !sn.nav) fail('veto alas -> pieni ' + JSON.stringify(sn));
    await shot('pieni');
    sn = await drag(-Math.round(sn.H * 0.3));
    if(sn.snap !== 'half') fail('veto ylös -> puoliväli ' + JSON.stringify(sn));
    const audit = await page.evaluate(() => ({small: [...document.querySelectorAll('#guideSheet button')].filter(b => b.getClientRects().length).map(b => { const q = b.getBoundingClientRect(); return [(b.textContent.trim() || b.id).slice(0, 14), Math.round(q.width), Math.round(q.height)]; }).filter(([, w, h]) => w < 44 || h < 44),
      wide: $('guideBody').scrollWidth > $('guideBody').clientWidth + 1}));
    if(audit.small.length) fail('alle 44 px ' + JSON.stringify(audit.small));
    if(audit.wide) fail('paneeli vierii sivusuunnassa');
    // 8) Takaisin syötteisiin poistaa merkit; sulku ja uusi avaus näyttää tuoreet tulokset uudelleen.
    await page.click('#guideBack'); await page.waitForTimeout(300);
    if(await page.evaluate(() => guide.markers.length || guide.originMk || guide.mode !== 'form')) fail('takaisin syötteisiin');
    await page.click('#guideClose'); await page.waitForTimeout(350);
    if(await page.evaluate(() => $('guideSheet').classList.contains('open') || $('guideBtn').classList.contains('on'))) fail('sulku');
    await page.evaluate(() => { guide.res && (guide.resAt = Date.now()); }); await page.click('#guideBtn'); await page.waitForTimeout(900);
    if(await page.evaluate(() => guide.mode !== 'results' || !guide.markers.length)) fail('uusi avaus ei näyttänyt tuloksia');
    if(rows.pre != null){ await openRow(rows.pre); await page.waitForTimeout(500); }
    if(real || err) return;
    // 9) Päätös 153: kolme tilannetta synteettisillä pilvillä (kaikki mallit samassa järjestyksessä, null = malli puuttuu).
    //    Laaja käytävä luoteessa / kauas ajettava pohjoisessa / pieni aukko idässä + varasuunnitelma luoteesta (sininen).
    await page.evaluate(() => { guide.o.places = 'pre'; guide.o.driveMin = 120; guide.o.allRoads = true; guide.o.start = {kind: 'own'}; guideSave(); });
    const scen = [
      ['kaytava', `(lat, lon) => { const b = AuroraCore.guideBearing(66.5, 25.73, lat, lon); return b > 285 && b < 345 ? [12, 18, 22, 30] : [85, 90, 95, 80]; }`, r => r.dir === 'nw' && r.k === 4 && !r.backup && r.beads >= 2],
      ['kaukana', `(lat, lon) => { const b = AuroraCore.guideBearing(66.5, 25.73, lat, lon), km = AuroraCore.distKm(66.5, 25.73, lat, lon); return (b > 320 || b < 40) && km > 30 ? [10, 15, 20, 70] : [90, 90, 95, 85]; }`, r => r.dir === 'n' && r.far && r.transit],
      ['aukko', `(lat, lon) => { const b = AuroraCore.guideBearing(66.5, 25.73, lat, lon), km = AuroraCore.distKm(66.5, 25.73, lat, lon);
        if(b > 84 && b < 96 && km > 30 && km < 37) return [8, 10, 12, 15]; return b > 285 && b < 345 ? [20, 25, 80, 90] : [90, 92, 95, 88]; }`, r => r.backup && r.branch && r.beads === 1]];
    for(const [name, fn, ok] of scen){
      await page.evaluate(fn => { window.__guideSky = eval(fn); if(!window.__guideCloudsReal) window.__guideCloudsReal = guideCloudsAt;
        guideCloudsAt = (lat, lon) => ({vals: window.__guideSky(lat, lon), loading: false}); }, fn);
      await page.click('#guideBack'); await page.waitForTimeout(250);
      await page.click('#guideRun'); await page.waitForFunction(() => guide.res && !guide.busy && guide.mode === 'results', null, {timeout: 40000});
      await page.waitForTimeout(1300); await shot('tilanne-' + name + '-skannaus');
      await page.waitForFunction(() => !guideAnim, null, {timeout: 8000}); await page.waitForTimeout(350);
      const s = await page.evaluate(() => { const p = guide.res.plan, f = map.getSource('guide-anim')._data.features;
        return p ? {dir: p.dir, k: p.k, n: p.n, ring: p.ring, far: p.far, backup: !!p.backup, beads: p.beads.length, transit: f.some(x => x.properties.kind === 'transit'), branch: f.some(x => x.properties.kind === 'branch'),
          card: document.querySelector('#guideReport .gd-card').innerText.replace(/\n/g, ' | ')} : null; });
      console.log('    guide tilanne ' + name + ': ' + JSON.stringify(s));
      if(!s || !ok(s)) fail('tilanne ' + name + ' ' + JSON.stringify(s));
      await shot('tilanne-' + name);
    }
    await page.evaluate(() => { guideCloudsAt = window.__guideCloudsReal; });
  },
  'halytysasetukset': async page => {
    const fail = m => { throw new Error('halytysasetukset: ' + m); };
    const sum = () => page.evaluate(() => $('alertsSum').textContent);
    await page.waitForFunction(() => typeof alerts !== 'undefined' && alerts.loaded, null, {timeout: 10000});
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('settingsPanel'); }); await page.waitForTimeout(600);
    const rh = await page.evaluate(() => $('alertsNavRow').getBoundingClientRect().height);
    if(rh < 52) fail('rivin korkeus ' + rh);
    await page.waitForFunction(() => state.ownLoc, null, {timeout: 8000}).catch(() => {});
    if(await sum() !== 'Päällä · 2 paikkaa') fail('yhteenveto ' + await sum());
    await page.screenshot({path: page.__shot ? page.__shot('rivi') : undefined}).catch(() => {});
    await page.click('#alertsNavRow'); await page.waitForTimeout(400);
    const v = await page.evaluate(() => ({view: !$('alertsView').hidden, back: document.querySelector('#lmHead .panel-head[data-view="alertsView"] .lm-back').textContent.trim(),
      dev: $('alertsBody').textContent.includes('Tilattuja'), heads: [...document.querySelectorAll('#alertsBody .set-label')].map(x => x.textContent)}));
    if(!v.view || v.back !== 'Asetukset' || v.dev || v.heads.join() !== 'Paikat,Herkkyys') fail('näkymä ' + JSON.stringify(v));
    const small = await page.evaluate(() => [...document.querySelectorAll('#alertsView button')].filter(b => b.offsetParent)
      .map(b => [b.textContent.trim().slice(0, 20), Math.round(b.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
    if(small.length) fail('alle 44 px ' + JSON.stringify(small));
    await page.screenshot({path: page.__shot ? page.__shot('nakyma') : undefined}).catch(() => {});
    // Sijainti puuttuu ja lupa estetty (ei viimeistä ruutua): kytkin päällä (päätös 40), viesti ja Avaa asetukset
    await page.evaluate(() => { state.ownLoc = null; alerts.lastCell = null; alerts.geoPerm = 'denied'; renderAlerts(); }); await page.waitForTimeout(200);
    const own = await page.evaluate(() => ({on: document.querySelector('[data-alert="own"]').getAttribute('aria-checked'),
      txt: document.querySelector('[data-alert="own"]').textContent, btn: !!document.querySelector('[data-alert="__settings"]')}));
    if(own.on !== 'true' || !own.txt.includes('Sijainti ei ole tiedossa') || !own.btn) fail('sijainti ' + JSON.stringify(own));
    if(await sum() !== 'Sijainti puuttuu') fail('yhteenveto sijainti ' + await sum());
    await page.screenshot({path: page.__shot ? page.__shot('sijainti') : undefined}).catch(() => {});
    // Lupa evätty -> viesti + nappi, nappi avaa app-settings:
    await page.evaluate(async () => { window.__perm = 'denied'; await alertsCheckPerm(); }); await page.waitForTimeout(200);
    if(await sum() !== 'Ilmoitukset estetty') fail('yhteenveto estetty ' + await sum());
    if(!await page.evaluate(() => !!document.querySelector('#alertsBody .al-warn'))) fail('lupaviesti puuttuu');
    await page.click('#alertsBody [data-alert="__settings"]'); await page.waitForTimeout(200);
    const urls = await page.evaluate(() => window.__al.filter(x => x.fn === 'openUrl').map(x => x.arg.url));
    if(urls[urls.length - 1] !== 'app-settings:') fail('asetukset ' + JSON.stringify(urls));
    await page.screenshot({path: page.__shot ? page.__shot('estetty') : undefined}).catch(() => {});
    // Kytkin pois -> alaosiot piiloon, yhteenveto Pois; lupaviesti jää
    await page.evaluate(async () => { window.__perm = 'granted'; await alertsCheckPerm(); }); await page.click('#alertsSwitch'); await page.waitForTimeout(300);
    const off = await page.evaluate(() => ({labels: document.querySelectorAll('#alertsBody .set-label').length, rows: document.querySelectorAll('#alertsBody .sw-row').length}));
    if(off.labels || off.rows) fail('pois: alaosiot näkyvät ' + JSON.stringify(off));
    if(await sum() !== 'Pois') fail('yhteenveto pois ' + await sum());
    // Takaisin = Asetukset, X = kaikki kiinni
    await page.click('#lmHead .panel-head[data-view="alertsView"] .lm-back'); await page.waitForTimeout(300);
    if(await page.evaluate(() => $('settingsPanel').hidden)) fail('takaisin ei Asetuksiin');
    await page.click('#alertsNavRow'); await page.waitForTimeout(300); await page.click('#lmClose'); await page.waitForTimeout(400);
    if(await page.evaluate(() => state.openMenu === 'layerMenu')) fail('X ei sulkenut');
    console.log('halytysasetukset: OK');
  },
  // Päätös 40 (2026-11-11): Oma sijainti -valinta ja tilaus säilyvät käynnistysten yli. Käynnistys ilman sijaintia
  // (lupa 'prompt', paikannus ei onnistu): valinta päällä, viimeksi tunnettu ruutu 309_205 pysyy tilattuna, ei
  // perumisia. Onnistunut paikannus (Oulu 310_205) vaihtaa tilauksen ja tallentaa uuden ruudun.
  // Päätös 56: herkkyysliu'ut (Nyt, Bz), luokan teksti, aria, haptiikka portaalla / ääripäässä, aiheiden vaihto, palautus,
  // ei-Pro ei tilaa mitään.
  'herkkyys': async page => {
    const fail = m => { throw new Error('herkkyys: ' + m); };
    const settle = () => page.evaluate(() => alerts.chain).then(() => page.waitForTimeout(200));
    await page.waitForFunction(() => typeof alerts !== 'undefined' && alerts.loaded, null, {timeout: 10000});
    await page.waitForTimeout(1200); await settle();
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('alertsView'); }); await page.waitForTimeout(400);
    const ui = () => page.evaluate(() => ({vals: ['now', 'bz'].map(k => $('sensVal_' + k).textContent.replace(/\u00a0/g, ' ')),
      aria: [...document.querySelectorAll('#alertsBody input[data-sens]')].map(r => r.getAttribute('aria-valuetext')),
      h: [...document.querySelectorAll('#alertsBody input[data-sens]')].map(r => Math.round(r.getBoundingClientRect().height)),
      ends: document.querySelector('#alertsBody .al-sens-ends').textContent, reset: !!document.querySelector('[data-alert="__sensReset"]'),
      sens: {...alerts.sens}, topics: alerts.topics.slice().sort()}));
    let u = await ui();
    if(u.vals.join('|') !== 'Herkkä|Herkkä · −1,0 nT') fail('oletus ' + JSON.stringify(u.vals));
    if(u.h.some(h => h < 44)) fail('kosketusalue ' + u.h);
    if(u.ends !== 'Enemmän hälytyksiäVain selvät' || u.reset) fail('selite/palautus ' + JSON.stringify(u));
    if(!u.aria[0].includes('Herkkä') || u.aria[0].includes('12')) fail('aria ' + u.aria[0]);
    if(u.topics.length !== 12) fail('Herkkä: 6 aihetta paikkaa kohti, 2 paikkaa ' + u.topics.length);
    await page.screenshot({path: page.__shot ? page.__shot('oletus') : undefined}).catch(() => {});
    // Veto: Nyt keskelle (kevyt valinta), Bz ääripäähän (selvempi isku); tallennus vasta change-tapahtumasta
    await page.evaluate(() => { window.__hap.length = 0; });
    const slide = (k, v, fin) => page.evaluate(([k, v, fin]) => { const r = document.querySelector('#alertsBody input[data-sens="' + k + '"]');
      r.dispatchEvent(new Event('pointerdown', {bubbles: true})); r.value = v; r.dispatchEvent(new Event('input', {bubbles: true}));
      if(fin) r.dispatchEvent(new Event('change', {bubbles: true})); }, [k, v, fin]);
    await slide('now', 1, false);
    u = await ui();
    if(u.vals[0] !== 'Normaali' || u.sens.now !== 'h') fail('veto ' + JSON.stringify(u));
    await slide('now', 1, false);   // sama porras: ei uutta palautetta
    const hap1 = await page.evaluate(() => window.__hap.slice());
    if(hap1.filter(x => x === 'selectionChanged').length !== 1 || hap1.includes('impact')) fail('haptiikka portaalla ' + hap1);
    await slide('now', 1, true); await settle();
    await slide('bz', 2, true); await settle();
    u = await ui();
    const hap2 = await page.evaluate(() => window.__hap.slice());
    if(!hap2.includes('impact')) fail('ääripään isku puuttuu ' + hap2);
    if(u.sens.now !== 'n' || u.sens.bz !== 'v' || u.vals.join('|') !== 'Normaali|Varma · −3,5 nT' || !u.reset) fail('tallennus ' + JSON.stringify(u));
    const want = ['now_n', 'now_v', 'bz_v'];
    if(u.topics.length !== 6 || !u.topics.every(x => want.some(w => x.endsWith(w)))) fail('aiheet ' + JSON.stringify(u.topics));
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('cap-pref:rv-alerts')).sens);
    if(JSON.stringify(st) !== '{"now":"n","bz":"v"}') fail('tallennettu ' + JSON.stringify(st));
    await page.screenshot({path: page.__shot ? page.__shot('valittu') : undefined}).catch(() => {});
    // Palaa oletukseen
    await page.click('[data-alert="__sensReset"]'); await settle();
    u = await ui();
    if(u.sens.now !== 'h' || u.sens.bz !== 'h' || u.topics.length !== 12 || u.reset) fail('palautus ' + JSON.stringify(u));
    // Ei-Pro: ei tilaa mitään, osio piilossa
    const nopro = await page.evaluate(async () => { const o = Features.canUse; Features.canUse = () => false;
      alertsSync(); await alerts.chain; renderAlerts(); const r = {topics: alerts.topics.length, sens: !!document.querySelector('#alertsBody input[data-sens]')};
      Features.canUse = o; return r; });
    if(nopro.topics || nopro.sens) fail('ei-Pro ' + JSON.stringify(nopro));
    console.log('herkkyys: OK');
  },
  // Versio 1.1.1 (21.12.2026, Pekka): herkkyys kolmiportaisena valitsimena (?v111) ennen hälytyspaikkoja; valinta tallentuu ja
  // vaihtaa aiheet kuten liu'ut, pilleri liukuu (sama .seg-ind säilyy uudelleenpiirrossa), haptiikka selection, palautus.
  'herkkyys-valitsin': async page => {
    const fail = m => { throw new Error('herkkyys-valitsin: ' + m); };
    const settle = () => page.evaluate(() => alerts.chain).then(() => page.waitForTimeout(500));
    await page.waitForFunction(() => typeof alerts !== 'undefined' && alerts.loaded, null, {timeout: 10000});
    await page.waitForTimeout(1200); await settle();
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('alertsView'); }); await page.waitForTimeout(600);
    const ui = () => page.evaluate(() => {
      const body = $('alertsBody'), labels = [...body.querySelectorAll('.set-label')].map(e => e.textContent);
      const segs = [...body.querySelectorAll('.al-sens-seg')];
      return {labels, sliders: body.querySelectorAll('input[data-sens]').length,
        vals: ['now', 'bz'].map(k => $('sensVal_' + k).textContent.replace(/\u00a0/g, ' ')),
        sel: segs.map(g => (g.querySelector('[aria-checked="true"]') || {}).textContent),
        btns: segs.map(g => [...g.querySelectorAll('button')].map(b => b.textContent).join('|')),
        ind: segs.map(g => { const i = g.querySelector('.seg-ind'), b = g.querySelector('[aria-checked="true"]');
          return i && b ? Math.abs((i.getBoundingClientRect().left + i.getBoundingClientRect().width / 2) - (b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2)) : 99; }),
        reset: !!body.querySelector('[data-alert="__sensReset"]:not([hidden])'), sens: {...alerts.sens}, topics: alerts.topics.slice().sort()};
    });
    let u = await ui();
    const segH = await page.evaluate(() => [...document.querySelectorAll('#alertsBody .al-sens-seg')].map(g => Math.round(g.getBoundingClientRect().height)));
    console.log('  herkkyys-valitsin: segmentin korkeus ' + segH.join(', ') + ' px');
    if(segH.some(h => h !== 32)) fail('segmentin korkeus ' + segH + ' (Apple 32 px, päätös 176 (b))');
    if(u.sliders) fail('liukusäätimiä yhä ' + u.sliders);
    if(u.labels[0] !== 'Herkkyys' || u.labels[1] !== 'Paikat') fail('järjestys ' + JSON.stringify(u.labels));
    if(u.btns.some(b => b !== 'Herkkä|Normaali|Varma')) fail('valinnat ' + JSON.stringify(u.btns));
    if(u.vals.join('|') !== '|−1,0 nT' || u.sel.join('|') !== 'Herkkä|Herkkä' || u.reset) fail('oletus ' + JSON.stringify(u));
    if(u.ind.some(d => d > 1)) fail('pilleri ei valinnan kohdalla ' + u.ind);
    if(u.topics.length !== 12) fail('Herkkä: 12 aihetta ' + u.topics.length);
    await page.screenshot({path: page.__shot ? page.__shot('oletus') : undefined}).catch(() => {});
    const segEl = await page.evaluate(() => { window.__segRef = document.querySelector('.al-sens-seg .seg-ind'); window.__hap.length = 0; return 1; });
    await page.click('[data-sens-seg="now"] [data-sens-lv="n"]'); await settle();
    await page.click('[data-sens-seg="bz"] [data-sens-lv="v"]'); await settle();
    u = await ui();
    const kept = await page.evaluate(() => document.querySelector('.al-sens-seg .seg-ind') === window.__segRef);
    const hap = await page.evaluate(() => window.__hap.slice());
    if(!kept) fail('pilleri luotiin uudelleen (ei liu\'u)');
    if(hap.length < 2) fail('haptiikka ' + hap);
    if(u.sens.now !== 'n' || u.sens.bz !== 'v' || u.vals.join('|') !== '|−3,5 nT' || u.sel.join('|') !== 'Normaali|Varma' || !u.reset) fail('valinta ' + JSON.stringify(u));
    if(u.ind.some(d => d > 1)) fail('pilleri ei uuden valinnan kohdalla ' + u.ind);
    const want = ['now_n', 'now_v', 'bz_v'];
    if(u.topics.length !== 6 || !u.topics.every(x => want.some(w => x.endsWith(w)))) fail('aiheet ' + JSON.stringify(u.topics));
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('cap-pref:rv-alerts')).sens);
    if(JSON.stringify(st) !== '{"now":"n","bz":"v"}') fail('tallennettu ' + JSON.stringify(st));
    await page.screenshot({path: page.__shot ? page.__shot('valittu') : undefined}).catch(() => {});
    await page.click('[data-alert="__sensReset"]'); await settle();
    u = await ui();
    if(u.sens.now !== 'h' || u.sens.bz !== 'h' || u.topics.length !== 12 || u.reset || u.sel.join('|') !== 'Herkkä|Herkkä') fail('palautus ' + JSON.stringify(u));
    console.log('herkkyys-valitsin: OK');
  },
  'halytys-sijainti': async page => {
    const fail = m => { throw new Error('halytys-sijainti: ' + m); };
    const settle = () => page.evaluate(() => alerts.chain).then(() => page.waitForTimeout(200));
    await page.waitForFunction(() => typeof alerts !== 'undefined' && alerts.loaded, null, {timeout: 10000});
    await page.waitForTimeout(1500); await settle();
    const cellsOf = tp => [...new Set(tp.map(x => x.replace(/_(now|bz)_[hnv]$/, '')))];
    const s0 = await page.evaluate(() => ({own: JSON.parse(localStorage.getItem('cap-pref:rv-alerts')).own, topics: alerts.topics.slice(),
      unsub: window.__push.filter(x => x.fn === 'unsubscribeFromTopic').map(x => x.arg.topic), loc: !!state.ownLoc}));
    if(s0.loc) fail('sijainti saatiin, vaikka ei pitänyt');
    if(s0.own !== true) fail('valinta pyyhitty tallennuksesta');
    // Päätös 56: vanha al1-aihe puretaan ja Herkän al2-aiheet (6) tilataan samaan viimeksi tunnettuun ruutuun
    if(JSON.stringify(cellsOf(s0.topics)) !== '["al2_fi_309_205"]' || s0.topics.length !== 6 || JSON.stringify(s0.unsub) !== '["al1_fi_309_205"]')
      fail('tilaus purettu / siirtymä ' + JSON.stringify(s0));
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('alertsView'); }); await page.waitForTimeout(400);
    const row = await page.evaluate(() => { const b = document.querySelector('#alertsBody [data-alert="own"]'); return {on: b.getAttribute('aria-checked'), txt: b.textContent}; });
    if(row.on !== 'true' || !row.txt.includes('Sijainti ei ole tiedossa')) fail('kytkin ' + JSON.stringify(row));
    if(await page.evaluate(() => $('alertsSum').textContent) !== 'Päällä · 1 paikka') fail('yhteenveto ' + await page.evaluate(() => $('alertsSum').textContent));
    await page.screenshot({path: page.__shot ? page.__shot('ei-sijaintia') : undefined}).catch(() => {});
    // Lupa myönnetty + onnistunut paikannus -> tilaus 310_205, viimeinen ruutu päivittyy
    await page.evaluate(() => { window.__geoPerm = 'granted'; window.__geoOk = {latitude: 65.01, longitude: 25.47}; alertsRefreshOwn(true); });
    await page.waitForFunction(() => !!state.ownLoc, null, {timeout: 5000}); await settle();
    const s1 = await page.evaluate(() => ({topics: alerts.topics.slice(), last: JSON.parse(localStorage.getItem('cap-pref:rv-alert-lastcell')).key}));
    if(JSON.stringify(cellsOf(s1.topics)) !== '["al2_fi_310_205"]' || s1.last !== '310_205') fail('vaihto ' + JSON.stringify(s1));
    // Sovelluksessa ilman viimeistä ruutua ja lupa 'prompt' (iOS-WebView): haku yritetään silti (11.11. korjaus)
    await page.evaluate(() => { state.ownLoc = null; alerts.lastCell = null; window.__geoPerm = 'prompt';
      window.__geoOk = {latitude: 66.5, longitude: 25.7}; alertsRefreshOwn(true); });
    await page.waitForFunction(() => !!state.ownLoc, null, {timeout: 5000}).catch(() => {}); await settle();
    const s2 = await page.evaluate(() => ({loc: !!state.ownLoc, last: alerts.lastCell && alerts.lastCell.key, sum: $('alertsSum').textContent}));
    if(!s2.loc || s2.last !== '313_205' || s2.sum !== 'Päällä · 1 paikka') fail('haku ilman viimeistä ruutua ' + JSON.stringify(s2));
    // Lupa estetty -> ei yritetä
    await page.evaluate(() => { state.ownLoc = null; window.__geoPerm = 'denied'; window.__geoCalls = 0; alertsRefreshOwn(true); });
    await page.waitForTimeout(300);
    if(await page.evaluate(() => !!state.ownLoc)) fail('haettiin, vaikka lupa estetty');
    console.log('halytys-sijainti: OK');
  },
  // Android: Avaa asetukset -nappi (päätös 39 täydennys) samoissa kahdessa paikassa kuin iOS:ssä, AppSettings.open().
  'halytysasetukset-android': async page => {
    const fail = m => { throw new Error('halytysasetukset-android: ' + m); };
    await page.waitForFunction(() => typeof alerts !== 'undefined' && alerts.loaded, null, {timeout: 10000});
    await page.evaluate(async () => { openMenu('layerMenu'); setLmView('alertsView'); state.ownLoc = null; alerts.lastCell = null; alerts.geoPerm = 'denied'; window.__perm = 'denied'; await alertsCheckPerm(); renderAlerts(); });
    await page.waitForTimeout(400);
    const b = await page.evaluate(() => ({n: document.querySelectorAll('#alertsBody [data-alert="__settings"]').length,
      h: Math.min(...[...document.querySelectorAll('#alertsBody [data-alert="__settings"]')].map(x => x.getBoundingClientRect().height)),
      help: $('alertsBody').textContent.includes('Sovellukset')}));
    if(b.n !== 2 || b.h < 44 || b.help) fail('napit ' + JSON.stringify(b));
    await page.evaluate(() => { window.__hap.length = 0; });
    await page.click('#alertsBody [data-alert="__settings"]'); await page.waitForTimeout(200);
    const r = await page.evaluate(() => ({open: window.__al.filter(x => x.fn === 'open').length, url: window.__al.filter(x => x.fn === 'openUrl').length, hap: window.__hap.slice()}));
    if(r.open !== 1 || r.url) fail('avaus ' + JSON.stringify(r));
    if(!r.hap.includes('impact')) fail('haptiikka ' + JSON.stringify(r.hap));
    await page.screenshot({path: page.__shot ? page.__shot('napit') : undefined}).catch(() => {});
    console.log('halytysasetukset-android: OK');
  },
  // Hälytysten palaute (päätökset 35 ja 36) poistettu 21.11.2026 (päätös 73): simuloitu iOS (FirebaseMessaging + AlertActions,
  // window.__push / window.__aa). halytykset-palaute tarkistaa, ettei kyselyä, Palaute-osiota eikä palautepyyntöjä ole.
  // Napautus (päätökset 42, 60, 62): raportti vain napautuksesta ja vain luvuilla; ei ilmoituksen tekstiä (#msg).
  // Tilat: napautus-kysely (iOS, sovellus käynnissä/taustalta), -kylma (iOS kylmäkäynnistys), -android.
  'napautus-kysely': async page => napautusKysely(page, 'ios'),
  'napautus-kysely-kylma': async page => napautusKysely(page, 'kylma'),
  'napautus-kysely-android': async page => napautusKysely(page, 'android'),
  'halytykset-palaute': async page => {
    // Päätös 73 (21.11.2026): revontulikysymys ja palautteen lähetys poistettu. Tarkistetaan: ei Palaute-osiota eikä
    // __survey-kytkintä, ei pyyntöjä palaute-Workerille, vanhat avaimet poistuvat laitteesta, raportti vain luvuilla.
    const fail = m => { throw new Error('halytykset-palaute: ' + m); };
    const isOpen = () => page.evaluate(() => $('alertSurveyBackdrop').classList.contains('open'));
    const FB_HOST = 'aurora-palaute.pekka-suni.workers.dev';
    const fbReqs = async () => [...(page.__requests || []), ...await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name))]
      .filter(u => u.includes(FB_HOST));
    const tapData = (aid, kind, h, extra, act) => page.evaluate(([aid, kind, h, extra, act]) => window.__pushEmit('notificationActionPerformed', {actionId: act,
      notification: {data: {aid, kind, cell: '313_205', view: 'now', sentAt: new Date(Date.now() - h * 3600e3).toISOString(), sig: 'x', ...extra}}}),
      [aid, kind, h, extra || {}, act || 'tap']);
    await page.waitForFunction(() => typeof fb !== 'undefined' && fb.loaded, null, {timeout: 10000});
    await page.waitForTimeout(3200);
    // Päätös 42 täsmennetty: sovelluksen avaus EI avaa raporttia (Androidin natiivissa postilaatikossa 2 h vanha hälytys)
    if(await isOpen()) fail('raportti avautui sovelluksen avauksesta');
    if(await page.evaluate(() => fb.inbox.some(x => x.aid === 'now-313_205-a'))) fail('natiivi postilaatikko luettiin');
    // Vanhat avaimet poistettu laitteesta (simuloitu Preferences = localStorage 'cap-pref:<avain>')
    const left = await page.evaluate(() => ['rv-alert-dev', 'rv-alert-survey', 'rv-alert-pending-native', 'rv-alert-answered-native']
      .filter(k => localStorage.getItem('cap-pref:' + k) !== null));
    if(left.length) fail('vanhat avaimet jäivät: ' + left.join(','));
    // Vanhan postilaatikon palautekentät riisuttu, eikä vastattua lähetetä
    const old = await page.evaluate(() => fb.inbox.find(x => x.aid === 'now-313_205-vanha'));
    if(!old || 'answer' in old || 'sent' in old || 'asked' in old) fail('vanha postilaatikon rivi ' + JSON.stringify(old));
    // Napautus 2 h vanhasta hälytyksestä ilman raportin arvoja -> EI ikkunaa (ennen pelkkä kysely)
    await tapData('now-313_205-a', 'now', 2);
    await page.waitForTimeout(2500);
    if(await isOpen()) fail('ikkuna avautui ilman raportin lukuja');
    if(await page.evaluate(() => !!document.getElementById('alertAsk') || document.querySelectorAll('.as-grid, [data-ans]').length)) fail('kyselyn elementit DOM:ssa');
    // Vanhan ilmoituksen painike (iOS actionId) = tavallinen napautus: ilman lukuja ei ikkunaa eikä vastausta
    await tapData('coming-313_205-b', 'coming', 0, null, 'ei_katsonut');
    await page.waitForTimeout(1500);
    if(await isOpen()) fail('vanha painike avasi ikkunan ilman lukuja');
    if(await page.evaluate(() => { const x = fb.inbox.find(y => y.aid === 'coming-313_205-b'); return x && 'answer' in x; })) fail('painike kirjasi vastauksen');
    // Napautus luvuilla -> raportti. Päätös 42: vanha Tänä yönä -tyyppi ei kelpaa postilaatikkoon.
    await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 1); d.setHours(16, 5, 0, 0);
      fbAdd({aid: 'tonight-313_205-old', kind: 'tonight', cell: '313_205', sentAt: d.toISOString(), sig: 'x'}); });
    await tapData('now-313_205-c', 'now', 3, {r_pct: '55', r_kp: '4'});
    await page.waitForTimeout(2500);
    const t2 = await page.evaluate(() => [$('alertSurveyTitle').textContent, fb.open && fb.tabs[fb.tabIdx].data.aid, !$('alertReport').hidden,
      /55/.test($('alertReportList').textContent)]);
    if(JSON.stringify(t2) !== JSON.stringify(['Revontuliraportti', 'now-313_205-c', true, true])) fail('raportti ' + JSON.stringify(t2));
    const xr = await page.evaluate(() => { const r = $('alertSurveyClose').getBoundingClientRect(), s = $('alertSurvey').getBoundingClientRect();
      return [Math.round(r.right - s.right), Math.round(r.top - s.top), Math.round(r.width)]; });
    if(Math.abs(xr[0] + 12) > 1 || Math.abs(xr[1] - 12) > 1 || xr[2] < 44) fail('X ' + JSON.stringify(xr));   // 12 px reunasta (päätös 8), ±1 reunaviiva
    await page.screenshot({path: page.__shot ? page.__shot('raportti') : undefined}).catch(() => {});
    await page.click('#alertSurveyClose'); await page.waitForTimeout(300);
    if(await isOpen()) fail('X ei sulkenut');
    if(await page.evaluate(() => { const x = fb.inbox.find(y => y.aid === 'now-313_205-c'); return !x || 'answer' in x; })) fail('X kirjasi ohituksen');
    if(await page.evaluate(() => fb.inbox.some(x => x.aid === 'tonight-313_205-old'))) fail('vanha Tänä yönä -rivi postilaatikossa');
    // Päätös 58: iOS-kategoriaa (ilmoituksen painikkeet) ei enää rekisteröidä
    if(await page.evaluate(() => (window.__aa || []).length)) fail('iOS-kategoria rekisteröitiin');
    // Natiiville vain kanavan ja ryhmän otsikot, ei palauteosoitetta, tunnistetta eikä vastausnappien otsikoita
    await page.evaluate(() => setLanguage('zh-Hans')); await page.waitForTimeout(400);
    const nat = await page.evaluate(() => JSON.parse(localStorage.getItem('cap-pref:rv-alert-native')));
    if(!nat || !nat.labels || !nat.labels.channel || !nat.labels.group || 'url' in nat || 'dev' in nat || 'seen' in nat.labels) fail('natiivi ' + JSON.stringify(nat));
    await page.evaluate(() => setLanguage('fi')); await page.waitForTimeout(300);
    // Asetukset: ei Palaute-osiota eikä __survey-kytkintä
    await page.evaluate(() => { openMenu('layerMenu'); setLmView('alertsView'); }); await page.waitForTimeout(400);
    const st = await page.evaluate(() => ({sw: !!document.querySelector('#alertsBody [data-alert="__survey"]'),
      labels: [...document.querySelectorAll('#alertsBody .set-label')].map(x => x.textContent.trim())}));
    if(st.sw || st.labels.some(x => /^Palaute/i.test(x))) fail('Palaute-osio asetuksissa ' + JSON.stringify(st));
    await page.screenshot({path: page.__shot ? page.__shot('asetukset') : undefined}).catch(() => {});
    // Päätös 35: Nyt-selitysrivi poistettu, aikajana näyttää valitun ajan
    await page.evaluate(() => { closeMenu(); setHour(3); }); await page.waitForTimeout(300);
    if(await page.evaluate(() => !!document.getElementById('nowNotice'))) fail('selitysrivi yhä');
    const tl = await page.evaluate(() => $('timeLbl').textContent);
    if(!/\d[.:]\d\d/.test(tl) || !/\+3/.test(tl)) fail('aikajana ' + tl);
    // Näkyviin palaaminen ei avaa raporttia eikä lähetä mitään
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(800);
    if(await isOpen()) fail('raportti avautui näkyviin palatessa');
    const rq = await fbReqs();
    if(rq.length) fail('pyyntö palaute-Workerille: ' + rq.join(', '));
    console.log('halytykset-palaute: OK (aikajana "' + tl.trim() + '")');
  },
  'haptiikka': async page => {
    const fail = m => { throw new Error('haptiikka: ' + m); };
    const hap = () => page.evaluate(() => { const h = window.__hap.slice(); window.__hap.length = 0; return h; });
    const count = (h, fn) => h.filter(x => x === fn).length;
    if(await page.evaluate(() => $('hapticsSwitch').hidden)) fail('kytkin piilossa sovelluksessa');
    await hap();
    // Aikajana: 0 -> 0,5 (sama tunti) -> 1 -> 1,4 -> 2 -> change
    await page.evaluate(() => { const sl = $('timeSlider'); sl.step = 'any'; });
    for(const v of [0.5, 1, 1.4, 2]){ await page.evaluate(v => { const sl = $('timeSlider'); sl.value = v; sl.dispatchEvent(new Event('input', {bubbles: true})); }, v); await page.waitForTimeout(60); }
    await page.evaluate(() => $('timeSlider').dispatchEvent(new Event('change', {bubbles: true})));
    let h = await hap();
    if(count(h, 'selectionChanged') !== 2 || count(h, 'selectionStart') !== 1 || count(h, 'selectionEnd') !== 1) fail('aikajana ' + h.join(','));
    // Tänä yönä -kaavio: veto vasemmalta oikealle, sitten liike saman tunnin sisällä.
    await page.click('#infoBar'); await page.waitForTimeout(500); await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    await page.evaluate(() => { $('info').classList.add('full'); $('nightChartWrap').scrollIntoView({block: 'center'}); }); await page.waitForTimeout(400);
    const r = await page.locator('#nightChartWrap svg').boundingBox(), y = r.y + r.height * 0.4;
    await hap();
    await page.mouse.move(r.x + 40, y); await page.mouse.down();
    for(let x = r.x + 40; x <= r.x + r.width - 10; x += 4){ await page.mouse.move(x, y); await page.waitForTimeout(45); }
    h = await hap();
    const hours = await page.evaluate(() => { const n = state.night || null; return n && n.hours ? n.hours.length : null; });
    const ticks = count(h, 'selectionChanged');
    if(ticks < 3) fail('kaavio: liian vähän naksahduksia ' + ticks + ' (tunteja ' + hours + ')');
    for(let k = 0; k < 4; k++){ await page.mouse.move(r.x + r.width - 10 + (k % 2), y); await page.waitForTimeout(45); }
    h = await hap(); if(count(h, 'selectionChanged') !== 0) fail('naksahdus saman tunnin sisällä');
    await page.mouse.up(); await page.waitForTimeout(100);
    h = await hap(); if(count(h, 'selectionEnd') !== 1) fail('ei lopetusta: ' + h.join(','));
    // Kytkin pois -> ei kutsuja.
    await page.evaluate(() => { hapticsOn = false; const sl = $('timeSlider'); sl.value = 5; sl.dispatchEvent(new Event('input', {bubbles: true})); });
    h = await hap(); if(h.length) fail('kytkin pois, silti ' + h.join(','));
  },
  // Päätös 127 (korjattu 7.12.2026): Androidilla kaikki palaute = Haptics vibrate 30 ms (Galaxy A51: järjestelmän palaute
  // ei värissyt, 30 ms Pekan valinta); tikitys enintään 1 / HAPTIC_ANDROID.tickMinMs (80 ms), "haptiikka pois" hiljentää.
  'haptiikka-android': async page => {
    const fail = m => { throw new Error('haptiikka-android: ' + m); };
    const hap = () => page.evaluate(() => { const h = window.__hap.slice(); window.__hap.length = 0; return h; });
    if(!(await page.evaluate(() => haptic.android))) fail('Android-haptiikka ei käytössä');
    await hap();
    await page.evaluate(() => { const sl = $('timeSlider'); sl.step = 'any'; });
    for(const v of [0.5, 1, 1.4, 2]){ await page.evaluate(v => { const sl = $('timeSlider'); sl.value = v; sl.dispatchEvent(new Event('input', {bubbles: true})); }, v); await page.waitForTimeout(100); }
    await page.evaluate(() => $('timeSlider').dispatchEvent(new Event('change', {bubbles: true})));
    let h = await hap();
    if(h.join(',') !== 'vibrate:30,vibrate:30') fail('aikajana ' + h.join(','));
    // Nopea veto: 10 tunnin vaihtoa samassa tehtävässä -> vain yksi värinä (raja 80 ms).
    await page.evaluate(() => { const sl = $('timeSlider'); for(let v = 3; v <= 12; v++){ sl.value = v; sl.dispatchEvent(new Event('input', {bubbles: true})); } });
    h = await hap(); if(h.join(',') !== 'vibrate:30') fail('tiheysraja ' + h.join(','));
    await page.click('#infoBar'); await page.waitForTimeout(600); await hap();
    await page.click('#infoClose'); await page.waitForTimeout(300);
    h = await hap(); if(!h.includes('vibrate:30') || h.some(x => x !== 'vibrate:30')) fail('X ' + h.join(','));
    await page.waitForTimeout(100);
    await page.evaluate(() => haptic.selection()); h = await hap(); if(h.join(',') !== 'vibrate:30') fail('valinta ' + h.join(','));
    await page.evaluate(() => haptic.call('impact', {style: 'MEDIUM'})); h = await hap(); if(h.join(',') !== 'vibrate:30') fail('impact MEDIUM ' + h.join(','));
    await page.evaluate(() => { hapticsOn = false; haptic.last = 0; haptic.tick(); haptic.impact(); haptic.selection(); });
    h = await hap(); if(h.length) fail('kytkin pois, silti ' + h.join(','));
    console.log('haptiikka-android OK');
  },
  // Jatkoparannus 7.12.2026: natiivi kevyt palaute (primitiivi) tukevilla puhelimilla, 30 ms varalla.
  'haptiikka-android-natiivi': async page => {
    const fail = m => { throw new Error('haptiikka-android-natiivi: ' + m); };
    const hap = () => page.evaluate(() => { const h = window.__hap.slice(); window.__hap.length = 0; return h; });
    const tick = () => page.evaluate(() => { haptic.last = 0; haptic.tick(); });
    await page.waitForFunction(() => HAPTIC_ANDROID.caps, null, {timeout: 5000});
    // Auto = 30 ms myös tukevalla puhelimella (7.12. ilta); natiivi vain pakotettuna.
    if(await page.evaluate(() => HAPTIC_ANDROID.mode) !== 'vibrate') fail('Auto ei ole 30 ms');
    await hap();
    await tick(); await page.waitForTimeout(50); let h0 = await hap(); if(h0.join(',') !== 'vibrate:30') fail('auto ' + h0.join(','));
    await page.evaluate(() => { HAPTIC_ANDROID.pref = 'native'; hapticAndroidResolve(); });
    await tick(); await page.evaluate(() => { haptic.impact(); haptic.selection(); haptic.call('impact', {style: 'MEDIUM'}); });
    await page.waitForTimeout(50);
    let h = await hap(); if(h.join(',') !== 'p:TICK,p:CLICK,p:TICK,p:CLICK') fail('natiivi ' + h.join(','));
    // Halpa puhelin: ilmoittaa primitiivit, mutta ei voimakkuuden säätöä -> Auto = 30 ms; pakotus Natiivi -> natiivi.
    await page.evaluate(() => { HAPTIC_ANDROID.pref = 'auto'; HAPTIC_ANDROID.caps = Object.assign({}, window.__caps, {amplitude: false}); hapticAndroidResolve(); });
    await tick(); await page.waitForTimeout(50); h = await hap(); if(h.join(',') !== 'vibrate:30') fail('halpa auto ' + h.join(','));
    await page.evaluate(() => { HAPTIC_ANDROID.pref = 'native'; hapticAndroidResolve(); });
    await tick(); await page.waitForTimeout(50); h = await hap(); if(h.join(',') !== 'p:TICK') fail('pakotus natiivi ' + h.join(','));
    // Pakotus 30 ms tukevallakin puhelimella.
    await page.evaluate(() => { HAPTIC_ANDROID.caps = window.__caps; HAPTIC_ANDROID.pref = 'vibrate'; hapticAndroidResolve(); });
    await tick(); await page.waitForTimeout(50); h = await hap(); if(h.join(',') !== 'vibrate:30') fail('pakotus 30 ms ' + h.join(','));
    // Natiivi ei onnistu (ok false) -> heti 30 ms ja loppuistunto 30 ms.
    await page.evaluate(() => { HAPTIC_ANDROID.pref = 'native'; hapticAndroidResolve(); window.__hapOk = false; });
    await tick(); await page.waitForTimeout(50); h = await hap(); if(h.join(',') !== 'vibrate:30') fail('varalle ' + h.join(','));
    if(await page.evaluate(() => HAPTIC_ANDROID.mode) !== 'vibrate') fail('ei jäänyt varatapaan');
    // Haptiikka pois -> ei mitään.
    await page.evaluate(() => { window.__hapOk = true; HAPTIC_ANDROID.mode = 'native'; hapticsOn = false; haptic.last = 0; haptic.tick(); haptic.impact(); haptic.selection(); });
    await page.waitForTimeout(50); h = await hap(); if(h.length) fail('kytkin pois, silti ' + h.join(','));
    console.log('haptiikka-android-natiivi OK');
  },
  'yo-kaavio':     async page => {
    await page.click('#infoBar');
    await page.waitForTimeout(500);
    await page.click('#tabBtnNight');
    await page.waitForTimeout(800);
    await page.waitForTimeout(800);
    await page.evaluate(() => { $('info').classList.add('full'); });
    await page.waitForTimeout(500);
    await page.evaluate(() => $('nightChartWrap').scrollIntoView({block: 'end'}));
    await page.waitForTimeout(300);
  },
  // Päätös 122 (3.12.2026): Tänä yönä / 7 vrk ilman mahdollisuus-%:ia. Kuvaa Nyt, Tänä yönä (arvoikkuna), 7 vrk -listan
  // (vihreä vain listan paras luokka: kun Hyvä on mukana / kun Kohtalainen on paras) sekä päivänäkymän hyvä / heikko /
  // erittäin heikko yö. Luokat pakotetaan synteettiseen dataan.
  // Päätös 162: versio 1.1 Dev-lipun takana. v11-pois = kauppaversion näkymä (ei ?v11, ei ?debug): Tänä yönä -kaaviossa
  // Mahdollisuus-käyrä, 7 vrk prosentteina, ei Paras aika -selitystä. v11-paalla (?v11) päinvastoin.
  'v11-pois': async page => {
    const fail = m => { throw new Error('v11-pois: ' + m); };
    if(await page.evaluate(() => V11.on())) fail('V11 päällä ilman lippua');
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(400);
    await page.click('#tabBtnNight'); await page.waitForTimeout(1200);
    if(!(await page.evaluate(() => !!document.querySelector('#nightChart .ch-line')))) fail('mahdollisuus-käyrä puuttuu');
    if(await page.evaluate(() => document.querySelector('#nightChart').textContent.includes(t('night.chart.moon')))) fail('KUU-rivi näkyy (1.0: pois)');

    // GFS (1.1): viides malli vain V11:llä. Guiden mallien mediaani (guideLoadGrids) lataa OIKEASTI jokaisen mallin metan.
    const mdl = await page.evaluate(async () => { await guideLoadGrids();
      return {models: Object.keys(CLOUD_MODELS), wind: Object.keys(WIND_SOURCES), guide: Object.keys(CLOUD_MODELS).filter(id => guide.grids[id] || (id === state.cloudModel && state.cloudGrid)),
        about: ABOUT_SOURCES.some(a => a[1] === 'about.noaaGfs'), info: MODEL_INFO.filter(m => CLOUD_MODELS[m.id]).length}; });
    console.log('v11-pois: mallit ' + mdl.models.join(',') + ' · Guide ' + mdl.guide.length + ' mallia (' + mdl.guide.join(',') + ')');
    if(mdl.models.includes('gfs') || mdl.wind.includes('gfs') || mdl.about || mdl.info !== 4) fail('GFS näkyy kauppaversiossa');
    if(mdl.guide.length !== 4) fail('Guide käyttää ' + mdl.guide.length + ' mallia, odotettiin 4');
    await page.screenshot({path: page.__shot('yo')});
    await page.click('#tabBtn7d'); await page.waitForTimeout(1500);
    const wk = await page.evaluate(() => [...document.querySelectorAll('#weekList .wk-vis')].map(e => e.textContent).join(' | '));
    if(!/\d\s*%/.test(wk)) fail('7 vrk ilman prosenttia: ' + wk.slice(0, 120));
    if(await page.evaluate(() => /Kohtalainen|Erittäin heikko/.test($('weekList').textContent))) fail('7 vrk:ssa 1.1:n luokat');
    await page.screenshot({path: page.__shot('viikko')});
    if(await page.evaluate(() => GLOSSARY.filter(glShown).some(g => g.id === 'best'))) fail('Paras aika -selitys näkyy');
    console.log('v11-pois: OK');
  },
  // Pekka 14.12.2026: säämallipillerin leveys ei muutu mallia vaihdettaessa -> 7 vrk- ja Tänä yönä -otsikko ei siirry.
  // Lisäksi 7 vrk -listan Erittäin heikko -yö näyttää parhaan ajan (ei "–"), kun yöllä on paras aika.
  'pilleri-leveys': async page => {
    await openWeek(page); await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(400);
    const fail = m => { throw new Error('pilleri-leveys: ' + m); };
    for(const tab of ['7d', 'Night']){
      await page.click('#tabBtn' + tab); await page.waitForTimeout(1200);
      const r = await page.evaluate(async tab => {
        const sel = tab === '7d' ? '#weekSum' : '#nightSum', out = [];
        for(const id of Object.keys(CLOUD_MODELS)){
          switchCloudModel(id); tab === '7d' ? renderWeek() : renderNight();
          await new Promise(r => setTimeout(r, 150));
          const p = document.querySelector(sel + ' .nt-pill'), h = document.querySelector(sel + ' .nt-head .nt-best');
          if(!p || !h) continue;
          const pr = p.getBoundingClientRect(), hr = h.getBoundingClientRect();
          out.push({id, pw: Math.round(pr.width * 10) / 10, tw: Math.round(hr.width * 10) / 10, txt: p.textContent.trim()});
        }
        return out;
      }, tab);
      console.log('pilleri-leveys ' + tab + ': ' + JSON.stringify(r));
      if(r.length < 2) fail(tab + ': liian vähän malleja');
      if(new Set(r.map(x => x.pw)).size !== 1 || new Set(r.map(x => x.tw)).size !== 1) fail(tab + ': leveys vaihtelee');
      if(r.some(x => !/^\S.*▾$/.test(x.txt) || x.txt.includes('expertis') && LANG !== 'fr')) fail(tab + ': pillerin teksti ' + JSON.stringify(r));
    }
    await page.click('#tabBtn7d'); await page.waitForTimeout(800);
    const w = await page.evaluate(() => (week.nights || []).slice(0, 3).filter(n => n.kind === 'ok' && n.best && n.max != null)
      .map(n => ({cls: weekClass(n.max), time: weekTimeText(n)})));
    console.log('pilleri-leveys paras aika: ' + JSON.stringify(w));
    if(w.some(x => x.time === '–')) fail('paras aika puuttuu: ' + JSON.stringify(w));
    console.log('pilleri-leveys: OK');
  },
  'v11-paalla': async page => {
    const fail = m => { throw new Error('v11-paalla: ' + m); };
    if(!(await page.evaluate(() => V11.on()))) fail('V11 pois ?v11:lla');
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(400);
    await page.click('#tabBtnNight'); await page.waitForTimeout(1200);

    // GFS (1.1): viides malli vain V11:llä. Guiden mallien mediaani (guideLoadGrids) lataa OIKEASTI jokaisen mallin metan.
    const mdl = await page.evaluate(async () => { await guideLoadGrids();
      return {models: Object.keys(CLOUD_MODELS), wind: Object.keys(WIND_SOURCES), guide: Object.keys(CLOUD_MODELS).filter(id => guide.grids[id] || (id === state.cloudModel && state.cloudGrid)),
        about: ABOUT_SOURCES.some(a => a[1] === 'about.noaaGfs'), info: MODEL_INFO.filter(m => CLOUD_MODELS[m.id]).length}; });
    console.log('v11-paalla: mallit ' + mdl.models.join(',') + ' · Guide ' + mdl.guide.length + ' mallia (' + mdl.guide.join(',') + ')');
    if(!mdl.models.includes('gfs') || !mdl.wind.includes('gfs') || !mdl.about || mdl.info !== 5) fail('GFS puuttuu: ' + JSON.stringify(mdl));
    if(mdl.guide.length !== 5 || !mdl.guide.includes('gfs')) fail('Guide käyttää ' + mdl.guide.length + ' mallia, odotettiin 5 (GFS mukana)');
    // Säämallivalikko: viisi riviä mahtuu näytölle (GFS-raportti 4.1).
    await page.evaluate(() => { setInfoOpen(false); }); await page.waitForTimeout(500);
    await page.click('#modelSrcBtn'); await page.waitForTimeout(500);
    const mq = await page.evaluate(() => { const r = [...document.querySelectorAll('#mqList .opt-item')].map(b => b.getBoundingClientRect());
      return {n: r.length, top: Math.min(...r.map(x => x.top)), bottom: Math.max(...r.map(x => x.bottom)), h: innerHeight}; });
    if(mq.n !== 5 || mq.top < 0 || mq.bottom > mq.h) fail('säämallivalikko ei mahdu: ' + JSON.stringify(mq));
    await page.screenshot({path: page.__shot('mallit')});
    await page.click('#mqList .opt-item[data-id="gfs"]'); await page.waitForTimeout(2000);
    const gs = await page.evaluate(() => ({m: state.cloudModel, g: !!(state.cloudGrid && state.cloudGrid.steps && state.cloudGrid.steps.size), src: $('modelSrc').textContent}));
    if(gs.m !== 'gfs' || !gs.g) fail('GFS-hila ei latautunut: ' + JSON.stringify(gs));
    await page.evaluate(() => setInfoOpen(true)); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(300);
    if(await page.evaluate(() => !!document.querySelector('#nightChart .ch-line'))) fail('mahdollisuus-käyrä näkyy');
    await page.click('#tabBtn7d'); await page.waitForTimeout(1500);
    const pc = await page.evaluate(() => [...document.querySelectorAll('#weekList .wk-vis')].map(e => e.textContent).find(x => /\d\s*%/.test(x)) || '');
    if(pc) fail('7 vrk:ssa prosentti: ' + pc);
    if(!(await page.evaluate(() => GLOSSARY.filter(glShown).some(g => g.id === 'best')))) fail('Paras aika -selitys puuttuu');
    console.log('v11-paalla: OK');
  },
  // Päätös 170 (17.12.2026, V11): kalibroidun Mahdollisuuden luokat 10 / 20 / 50 ja Nyt-tulkintalauseet.
  'paatos-170': async page => {
    const fail = m => { throw new Error('paatos-170: ' + m); };
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(300);
    // [selkeän taivaan %, pilvisyys %, pilvien läpäisy, odotettu avain]
    const cases = [[80, 0, 1, 'good'], [35, 0, 1, 'mid'], [80, 50, 0.4, 'midCloudy'], [45, 71, 0.38, 'cloudy'], [12, 0, 1, 'weak'], [50, 0, 1, 'good'], [20, 0, 1, 'mid'], [19, 0, 1, 'weak']];
    for(const [p, cl, f, want] of cases){
      const r = await page.evaluate(([p, cl, f]) => {
        window._ap = window._ap || auroraProbAt; window._cp = window._cp || cloudGridPctAt; window._cf = window._cf || cloudVisibilityFactorAt;
        auroraProbAt = () => ({p, raw: p / 3, est: false}); cloudGridPctAt = () => cl; cloudVisibilityFactorAt = () => f;
        renderNow(); return {idx: state.nowIdx, txt: $('nowVerdict').textContent, lo: $('idxNum').classList.contains('lo')};
      }, [p, cl, f]);
      const exp = await page.evaluate(k => t('info.verdict.' + k), want);
      console.log('Nyt', p, cl, '->', r.idx, '%', want, r.lo ? '' : '[vihreä]'); // raja = CAL_CLASSES.good 50
      if(r.txt !== exp) fail(p + '/' + cl + ': odotettiin ' + want + ', saatiin "' + r.txt + '"');
      if(r.lo !== (r.idx < 50)) fail('vihreä korostus väärin luvulla ' + r.idx);
      if(want === 'cloudy') await page.screenshot({path: page.__shot('nyt-pilvet')});
      if(want === 'midCloudy') await page.screenshot({path: page.__shot('nyt-kohtalainen-pilvet')});
      if(want === 'good' && p === 80) await page.screenshot({path: page.__shot('nyt-hyva')});
    }
  },
  'paatos-122': async page => {
    const fail = m => { throw new Error('paatos-122: ' + m); };
    const scrub = async (sel, frac = 0.45) => {
      const svg = await page.$(sel); if(!svg) fail('kaavio puuttuu ' + sel);
      await svg.scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
      const bb = await svg.boundingBox();
      await page.mouse.move(bb.x + bb.width * frac, bb.y + bb.height * 0.5); await page.mouse.down();
      await page.mouse.move(bb.x + bb.width * (frac + 0.03), bb.y + bb.height * 0.5, {steps: 3}); await page.waitForTimeout(700);
    };
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(400);
    await page.screenshot({path: page.__shot('nyt')});
    await page.click('#tabBtnNight'); await page.waitForTimeout(1200);
    // Päätös 166 (16.12.2026) palautti mahdollisuuskäyrän kalibroidulla prosentilla.
    if(!(await page.evaluate(() => !!document.querySelector('#nightChart .ch-line')))) fail('mahdollisuus-käyrä puuttuu (päätös 166)');
    if(!(await page.evaluate(() => document.querySelector('#nightChart').textContent.includes(t('night.chart.moon'))))) fail('KUU-rivi puuttuu');
    // Pekka 16.12.2026: Tänä yönä -kaavion kuluva hetki = Nyt-välilehden mahdollisuus (calBlendNow).
    const same = await page.evaluate(() => { const s = infoSubject(), n = computeNight(s.lat, s.lon, new Date());
      return {now: state.nowIdx, yo: n.hours && n.hours[0] ? n.hours[0].chance : null}; });
    console.log('Nyt vs Tänä yönä kuluva:', JSON.stringify(same));
    if(same.now != null && same.yo != null && Math.abs(same.now - same.yo) > 1) fail('Nyt ' + same.now + ' % ≠ Tänä yönä kuluva ' + same.yo + ' %');
    await scrub('#nightChart');
    const ro = await page.evaluate(() => (document.querySelector('#nightBody .ch-readout') || {}).textContent || '');
    console.log('Tänä yönä arvoikkuna:', ro);
    if(!ro.includes(await page.evaluate(() => t('night.tip.chance', {p: ''}).trim()))) fail('arvoikkunasta puuttuu mahdollisuus (päätös 166): ' + ro);
    await page.screenshot({path: page.__shot('yo')});
    await page.mouse.up();
    await page.click('#tabBtn7d'); await page.waitForTimeout(1500);
    await page.evaluate(() => {
      window._wc = window._wc || weekCompute;
      window._P = [85, 30, 5, 30, 90, 40, 3];   // päätös 124: ovaalimallin asteikko 15 / 45 / 80
      weekCompute = (...a) => window._wc(...a).map((n, k) => {
        if(!n || n.kind !== 'ok' || !n.hours || !n.hours.length) return n;
        const H = n.hours, i = Math.min(2, H.length - 1), j = Math.min(i + 2, H.length - 1), P = window._P;
        n.max = P[k];
        n.best = {...(n.best || {}), runs: [{from: H[i].t, to: H[j].t}], max: P[k], good: P[k] >= AuroraCore.CAL_CLASSES.good, peaks: [i + 1]};
        return n;
      });
    });
    for(const [name, P, want] of [['hyva-paras', [85, 50, 5, 30, 90, 40, 3], 'good'], ['kohtalainen-paras', [45, 30, 5, 30, 20, 40, 3], null], ['heikko-paras', [30, 20, 5, 30, 18, 40, 3], null], ['heikko-enintaan-hyva', [30, 20, 5, 30, 90, 40, 3], null]]){
      await page.evaluate(P => { window._P = P; renderWeek(); }, P);
      await page.waitForTimeout(300);
      const rows = await page.evaluate(() => [...document.querySelectorAll('#weekList .wk-row[data-k]')].map(r => {
        const e = r.querySelector('.wk-vis'); return {k: +r.dataset.k, txt: e.textContent, hi: !!e.querySelector('.wk-bar i.hi'), cls: weekClass(week.nights[+r.dataset.k].max)}; }));
      console.log('7 vrk', name, JSON.stringify(rows.map(r => r.txt + (r.hi ? ' [hi]' : ''))));
      // Päätös 123: yöt 4-7 (k >= 3) eivät korostu koskaan.
      const bad = rows.filter(r => r.hi !== (r.k < 3 && r.cls === want));
      // Päätös 123 (K5): yöt 4-7 "enintään" (luokka) ja "≤" (Kp), ei aaltoviivaa.
      // Pekka 16.12.2026: palkki + "enintään x %" (week.upTo), rivi ei himmeä.
      const up = await page.evaluate(() => [...document.querySelectorAll('#tab7d .wk-row.approx')].map(r => ({word: I18N[LANG]['week.upToWord'], w: (r.querySelector('.wk-vis small') || {}).textContent, bar: !!r.querySelector('.wk-bar'), op: getComputedStyle(r).opacity, kp: r.querySelector('.wk-kp').textContent, txt: r.textContent})));
      if(!up.length || up.some(r => !r.w.includes(r.word) || !r.bar || r.op !== '1' || !/^≤ /.test(r.kp) || /~/.test(r.txt))) fail('yöt 4-7 ilman enintään-merkintää / palkkia: ' + JSON.stringify(up));
      if(bad.length) fail(name + ': korostus väärin ' + JSON.stringify(bad));
      // Päätös 124 (PR #341 jatko): "Ei hyviä öitä lähipäivinä" täsmälleen silloin, kun mikään yö ei korostu.
      const sumNone = await page.evaluate(() => ($('weekSum').querySelector('.nt-best') || {}).textContent === t('week.none'));
      if(sumNone !== !rows.some(r => r.hi)) fail(name + ': otsikko ' + (sumNone ? 'Ei hyviä öitä, vaikka korostus' : 'Paras yö ilman korostusta'));
      console.log('7 vrk otsikko', name, sumNone ? 'Ei hyviä öitä' : 'Paras yö');
      // Pekka 16.12.2026: Paras aika -riville tila aina varattuna -> taulukon otsikkorivi samassa kohdassa tilasta riippumatta.
      const headY = await page.evaluate(() => Math.round(document.querySelector('#weekList .wk-head').getBoundingClientRect().top - $('weekSum').getBoundingClientRect().top));
      page.__wkHeadY = page.__wkHeadY ?? headY;
      if(Math.abs(headY - page.__wkHeadY) > 1) fail(name + ': taulukko siirtyi otsikon mukaan ' + page.__wkHeadY + ' -> ' + headY);
      await page.evaluate(() => $('tab7d').scrollIntoView({block: 'start'})); await page.screenshot({path: page.__shot('viikko-' + name + '-otsikko')});
      await page.evaluate(() => $('weekList').scrollIntoView({block: 'start'}));
      await page.screenshot({path: page.__shot('viikko-' + name)});
    }
    await page.evaluate(() => { window._P = [85, 30, 5, 30, 90, 40, 3]; renderWeek(); });
    for(const [k, name] of [[0, "hyva"], [1, "heikko"], [2, "erittainheikko"], [4, "enintaan"]]){
      await page.evaluate(k => openNightDetail(k), k); await page.waitForTimeout(700);
      await scrub('#ndChart');
      const r = await page.evaluate(() => (document.querySelector('#ndBody .ch-readout') || {}).textContent || '');
      console.log('päivänäkymä', name, r);
      await page.screenshot({path: page.__shot('paiva-' + name)});
      await page.mouse.up();
      await page.evaluate(() => closeNightDetail()); await page.waitForTimeout(400);
    }
  },
  // Päätös 124 (Toimeksianto 7): ovaalimalli Tänä yönä ja 7 vrk viidellä paikalla hiljaisena (Kp 1,67) ja aktiivisena (Kp 5)
  // yönä + viikko, jonka paras luokka on Heikko (Oulu, Kp 2: ei korostusta). Kp asetetaan vakioksi (nyt, 3 vrk, 27 vrk).
  // Ajo: --offline --time=2026-12-15T13:00:00Z --states=ovaali. Tarkistaa: kuluvan Kp:n arvo = ovalVisibility, korostus.
  'ovaali': async page => {
    const fail = m => { throw new Error('ovaali: ' + m); };
    const setKp = kp => page.evaluate(kp => {
      const H = 3600e3, now = Date.now(), c = Math.floor(now / (3 * H)) * 3 * H, d0 = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
      state.kpRt = [{t: new Date(now - 60e3), kp}]; state.kpObsRows = []; state.kpObs = null;
      state.kpForecast = Array.from({length: 32}, (_, i) => ({t: new Date(c + (i - 4) * 3 * H), kp}));
      week.kp27 = Array.from({length: 27}, (_, i) => ({t: d0 + i * 864e5, kp})); kp27Rows = week.kp27;
    }, kp);
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(300);
    const PL = [['helsinki', 60.17, 24.94], ['oulu', 65.03, 25.41], ['rovaniemi', 66.578, 26.015], ['kilpisjarvi', 69.05, 20.79], ['tromssa', 69.65, 18.96]];
    const runs = [...PL.flatMap(([id, la, lo]) => [[id + '-hiljainen', la, lo, 1.67], [id + '-aktiivinen', la, lo, 5]]), ['oulu-heikko', 65.03, 25.41, 2]];
    for(const [name, la, lo, kp] of runs){
      await setKp(kp);
      await page.evaluate(([la, lo]) => { setPoint(la, lo); week.nights = null; }, [la, lo]); await page.waitForTimeout(500);
      await page.click('#tabBtnNight'); await page.waitForTimeout(900);
      const yo = await page.evaluate(() => { const s = infoSubject(), n = computeNight(s.lat, s.lon, new Date()), g = AuroraCore.ovalGeo(s.lat, s.lon);
        const h = n.hours && n.hours.find(h => h.aur);
        return {ok: n.kind === 'ok', match: !h || Math.abs(h.aur.p - AuroraCore.ovalVisibility(h.aur.kp, g, h.at).p) < 1e-9,
          best: n.best ? {max: n.best.max, cls: AuroraCore.ovalClass(n.best.max), good: n.best.good, times: nightBestTimes(n.best, true)} : null,
          head: (document.querySelector('#tabNight .nt-best') || {}).textContent, noGood: t('night.noGood'), hi: !!document.querySelector('#tabNight .nt-best.hi')}; });
      console.log('Tänä yönä', name, JSON.stringify(yo));
      if(!yo.match) fail(name + ': Tänä yönä ei käytä ovaalimallia');
      // PR #341 jatko: vihreä Kohtalaisesta (45); tyhjä yö (0) ja 1–14 -> sama "Ei hyviä hetkiä".
      if(yo.best && yo.hi !== (yo.best.max >= 45)) fail(name + ': Paras aika -korostus väärin');
      if((!yo.best || yo.best.max < 15) && yo.head !== yo.noGood) fail(name + ': tyhjän yön teksti ' + yo.head);
      await page.screenshot({path: page.__shot('yo-' + name)});
      await page.click('#tabBtn7d'); await page.waitForTimeout(1200);
      await page.evaluate(() => renderWeek()); await page.waitForTimeout(300);
      const wk = await page.evaluate(() => [...document.querySelectorAll('#weekList .wk-row[data-k]')].map(r => {
        const n = week.nights[+r.dataset.k], e = r.querySelector('.wk-vis');
        return {k: +r.dataset.k, cls: weekClass(n.max), max: n.max == null ? null : Math.round(n.max), hi: !!e.querySelector('.wk-bar i.hi'), txt: e.textContent}; }));
      console.log('7 vrk', name, JSON.stringify(wk.map(r => r.k + 1 + ':' + r.txt + ' (' + r.max + ')' + (r.hi ? ' [hi]' : ''))));
      const top = wk.filter(r => r.k < 3).reduce((m, r) => Math.max(m, ['vweak', 'weak', 'mid', 'good'].indexOf(r.cls)), -1);
      const bad = wk.filter(r => r.hi !== (r.k < 3 && top >= 2 && ['vweak', 'weak', 'mid', 'good'].indexOf(r.cls) === top));
      if(bad.length) fail(name + ': 7 vrk -korostus väärin ' + JSON.stringify(bad));
      if(name === 'oulu-heikko' && (top !== 1 || wk.some(r => r.hi))) fail('oulu-heikko: paras luokka ei Heikko tai korostus näkyy ' + top);
      await page.evaluate(() => $('weekList').scrollIntoView({block: 'start'}));
      await page.screenshot({path: page.__shot('viikko-' + name)});
    }
  },
  // Infoikkunan tekstit (2026-11-11): lähdetekstit pois, 7 vrk:n otsikko ja kellonajat, tuntinäkymän mallipilleri.
  'infotekstit':   async page => {
    const fail = m => { throw new Error('infotekstit: ' + m); };
    await page.click('#infoBar'); await page.waitForTimeout(500);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(400);
    if(await page.evaluate(() => /OVATION/.test($('nowSrc').textContent))) fail('Nyt: OVATION-teksti näkyy');
    const nh = await page.evaluate(() => { const h = document.querySelector('#tabNow .now-head'); if(!h) return null;
      const r = x => x.getBoundingClientRect(); return {title: Math.round(r(h.querySelector('.nt-best')).top), pill: Math.round(r(h.querySelector('.nt-pill')).top),
        head: Math.round(r(h).top), cs: getComputedStyle(h).alignItems}; });
    console.log('Nyt-otsikko', JSON.stringify(nh)); if(!nh || Math.abs(nh.title - nh.pill - 4) > 1) fail('Nyt: otsikko ei ole pillerin keskellä kuten muilla välilehdillä (18.12.2026) ' + JSON.stringify(nh));
    const dk = await page.evaluate(() => { const c = $('darkChip'), b = $('fDark'), f = c.parentElement.getBoundingClientRect(), r = c.getBoundingClientRect();
      return {txt: b.textContent, over: b.scrollWidth > b.clientWidth + 1, lines: Math.round(b.firstChild.getBoundingClientRect().height ? (b.getBoundingClientRect().height) : 0), row: Math.abs(r.top - $('cloudChip').getBoundingClientRect().top) < 1, inside: r.right <= f.right + 0.5, labels: [...c.parentElement.querySelectorAll('.chip small')].map(x => Math.round(x.getBoundingClientRect().height)), cut: [...c.parentElement.querySelectorAll('.chip small')].some(x => x.scrollWidth > x.clientWidth + 1)}; });
    console.log('pimeää-laatikko', JSON.stringify(dk));
    if(dk.over || !dk.row || !dk.inside || dk.labels.some(h => h > dk.labels[0] + 2) || dk.cut) fail('Pimeää-laatikko ei mahdu: ' + JSON.stringify(dk));
    await page.screenshot({path: page.__shot('infotekstit-nyt')});
    // 12 h: aikaväli saa jakautua kahdelle riville viivan kohdalta, ei saa vuotaa yli.
    const d12 = await page.evaluate(() => { UNITS.clock = '12'; renderNow(); const b = $('fDark');
      const r = {txt: b.textContent, over: b.scrollWidth > b.clientWidth + 1, h: Math.round(b.getBoundingClientRect().height)}; return r; });
    console.log('pimeää 12 h', JSON.stringify(d12)); if(d12.over) fail('12 h ei mahdu: ' + JSON.stringify(d12));
    await page.screenshot({path: page.__shot('infotekstit-nyt-12h')});
    await page.evaluate(() => { UNITS.clock = '24'; renderNow(); });
    await page.click('#tabBtnNight'); await page.waitForTimeout(800);
    if(await page.evaluate(() => !!document.querySelector('#tabNight [data-i18n="night.src"]'))) fail('Tänä yönä: lähdeteksti näkyy');
    await page.screenshot({path: page.__shot('infotekstit-yo')});
    // Arvoikkuna sormella vedettäessä: ei saa osua kaksiriviseen Paras aika -otsikkoon (2026-11-11).
    const cw = await page.$('#nightChartWrap svg');
    if(cw){
      const bb = await cw.boundingBox();
      await page.mouse.move(bb.x + bb.width * 0.6, bb.y + bb.height * 0.5); await page.mouse.down();
      await page.mouse.move(bb.x + bb.width * 0.62, bb.y + bb.height * 0.5, {steps: 3}); await page.waitForTimeout(700);
      const gap = await page.evaluate(() => { const r = document.querySelector('#tabNight .ch-readout'), h = document.querySelector('#tabNight .nt-best-time');
        if(!r || !h) return null; const rr = r.getBoundingClientRect(); return rr.height ? Math.round(rr.top - h.getBoundingClientRect().bottom) : null; });
      console.log('arvoikkunan väli otsikkoon px', gap);
      await page.screenshot({path: page.__shot('infotekstit-yo-veto')});
      await page.mouse.up();
      if(gap != null && gap < 4) fail('arvoikkuna osuu otsikkoon: ' + gap);
    }
    const tm = await page.evaluate(() => { const d = new Date(2026, 10, 12, 4, 0), n = {startsNow: false}, r = {};
      for(const c of ['24', '12']){ UNITS.clock = c; r[c] = nightReadoutTime({t: d}, 1, n); } UNITS.clock = '24'; return r; });
    console.log('arvoikkunan aika', JSON.stringify(tm));
    if(!/04[:.]00/.test(tm['24'])) fail('24 h: ' + tm['24']);
    const yoBest = await page.evaluate(() => (document.querySelector('#tabNight .nt-best-time') || {}).textContent || '');
    // Päätös 103: otsikon ja pillerin pystykeskikohdat samalla korkeudella (ennen yläreunat, 11.11.).
    const top = await page.evaluate(() => { const h = document.querySelector('#tabNight .nt-head'); if(!h || !h.querySelector('.nt-pill')) return null;
      const c = el => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
      return Math.round(c(h.querySelector('.nt-best')) - c(h.querySelector('.nt-pill'))); });
    console.log('keskikohtien ero px', top); if(top == null || Math.abs(top) > 1) fail('otsikon ja pillerin keskikohdat eri tasolla: ' + top);
    console.log('Tänä yönä', yoBest); if(yoBest && !/\d\d[:.]00/.test(yoBest)) fail('Tänä yönä ilman minuutteja: ' + yoBest);
    await page.click('#tabBtn7d'); await page.waitForTimeout(800);
    const wk = await page.evaluate(() => ({src: document.querySelectorAll('#tab7d .wk-src').length, foot: $('tab7d').textContent,
      head: (document.querySelector('#tab7d .nt-best') || {}).textContent, sub: (document.querySelector('#tab7d .wk-bestsub') || {}).textContent}));
    console.log('7 vrk', wk.head, '|', wk.sub);
    if(wk.src) fail('mallimerkit näkyvät');
    await page.screenshot({path: page.__shot('infotekstit-viikko')});
    await page.evaluate(() => { const i = (week.nights || []).findIndex(n => n && n.kind === 'ok'); openNightDetail(i < 0 ? 0 : i); });
    await page.waitForTimeout(700);
    if(!await page.evaluate(() => !!document.querySelector('#ndSum .nt-src-btn'))) fail('tuntinäkymästä puuttuu mallipilleri');
    if(await page.evaluate(() => /Clouds:|Pilvisyys:/.test($('nightDetail').textContent))) fail('tuntinäkymässä mallijaksorivi');
    console.log('tuntinäkymä', await page.evaluate(() => ($('ndSum').querySelector('.nt-best-time') || {}).textContent));
    await page.screenshot({path: page.__shot('infotekstit-tuntinakyma')});
  },
  'viikko-yo1':    async page => { await openWeek(page); await page.click('#weekList .wk-row[data-k="0"]'); await page.waitForTimeout(600); },
  'viikko-yo2':    async page => { await openWeek(page); await page.click('#weekList .wk-row[data-k="1"]'); await page.waitForTimeout(600); },
  // Päätös 100 (29.11.2026): 3. yö -> Kp-porrasviiva jatkuu 27 vrk:n ennusteella (ei katkosta, ei "suuntaa-antava").
  'viikko-yo3':    async page => {
    const fail = m => { throw new Error('viikko-yo3: ' + m); };
    await openWeek(page); await page.click('#weekList .wk-row[data-k="2"]'); await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const p = document.querySelector('#nightDetail .nt-step'), d = p ? p.getAttribute('d') : '';
      const n = (week.nights || [])[2] || {hours: []};
      const xs = el => ((el && el.getAttribute('d')) || '').match(/-?\d+(\.\d+)?(?=,)/g) || [], mx = el => Math.max(0, ...xs(el).map(Number));
      const stepEnd = mx(p), lineEnd = mx(document.querySelector('#nightDetail .ch-line'));
      return {stepEnd: Math.round(stepEnd), lineEnd: Math.round(lineEnd), noKp: n.hours.filter(h => !h.aur).length, hours: n.hours.length, src27: n.hours.filter(h => h.aur && (h.aur.approx || h.aur.src === '27d')).length, moves: (d.match(/M/g) || []).length, nan: /NaN/.test(d), approxTxt: /~/.test(($('nightDetail').querySelector('svg') || {}).textContent || '')};
    });
    console.log('viikko-yo3 Kp-viiva', JSON.stringify(r));
    if(!r.moves || r.nan) fail('3. yön Kp-viiva puuttuu');
    if(r.stepEnd < r.lineEnd - 1) fail('3. yön Kp-viiva loppuu ennen yön loppua (' + r.stepEnd + ' < ' + r.lineEnd + ')');
    if(r.noKp) fail('3. yöstä puuttuu Kp ' + r.noKp + ' tunnilta');
    if(r.moves > 1) fail('3. yön Kp-viiva katkeaa (' + r.moves + ' osaa)');
    if(r.approxTxt) fail('3. yön kaaviossa ~-merkintä (päätös 100: ei mainintaa)');
  },
  'viikko-yo5':    async page => { await openWeek(page); await page.click('#weekList .wk-row[data-k="4"]'); await page.waitForTimeout(600); },
  // Aikajana (2026-10-22): pilvet päälle, levossa ja vedon aikana (pallo
  // pidetään pohjassa ~40 %:n kohdalla, peukalon paikka).
  aikajana:        async page => { await cloudsOn(page); },
  'aikajana-veto': async page => {
    await cloudsOn(page);
    const b = await page.locator('#timeSlider').boundingBox();
    const y = b.y + b.height/2;
    await page.mouse.move(b.x + 9, y);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width*0.4, y, {steps: 8});
  },
  // Mallin alueen raja ja lipun "ei dataa" (2026-10-23): tuuli päällä (pilvet
  // pois / päällä), piste alueen ulkopuolella. Käytä esim. --model=icon_eu
  // --views=25.8,70.6,6 (Nordkapp ICON-EU:n pohjoisrajan yläpuolella).
  'raja-tuuli':        async page => { await layersOn(page, {wind: true, clouds: false}); await pointAt(page); },
  'raja-tuuli-pilvet': async page => { await layersOn(page, {wind: true, clouds: true}); await pointAt(page); },
  // Napautusalueet (2026-11-01, päätös 28, vaihe 1): kaikki näkymät ja tilat läpi, tapAudit({scroll}) mittaa
  // todellisen alueen osumapisteillä. Tulos: napautus-<koko>.json + taulukko konsoliin; kuvat ?debug=44-näkymästä.
  napautus: async page => {
    const rows = [], size = page.__size;
    const reset = () => page.evaluate(() => { try{ closeInfoAll(); }catch(e){} try{ setInfoOpen(false); }catch(e){}
      try{ closeMenu(); }catch(e){} try{ closeCameraCard(); closeCameraGrid(); }catch(e){} try{ setModelQuickOpen(false); }catch(e){} });
    const audit = async (view, shot) => {
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => tapAudit({scroll: true}).map(({el, box, ...m}) => m));
      for(const m of r) rows.push(Object.assign({view}, m));
      if(shot){ await page.evaluate(() => tapOverlay(true)); await page.waitForTimeout(250);
        await page.screenshot({path: page.__shot('d44-' + view)}); await page.evaluate(() => tapOverlay(false)); }
    };
    const info = async (full, tab, mode) => { await reset(); await page.waitForTimeout(300);
      if(mode === 'point') await page.evaluate(() => setPoint(67.5, 25.0));
      await page.click('#infoBar'); await page.waitForTimeout(700);
      if(tab) { await page.click(tab); await page.waitForTimeout(900); }
      await page.evaluate(f => $('info').classList.toggle('full', f), full); await page.waitForTimeout(700); };
    await seedPlaces(page); await kokeiluCams(page); await cloudsOn(page);
    await reset(); await audit('kartta', true);
    await page.evaluate(() => { const c = map.getCenter(); setPoint(c.lat - 1.5, c.lng - 2); }); await page.waitForTimeout(900); await audit('kartta-lippu', true);
    await page.evaluate(() => clearPoint());
    await page.click('#camerasBtn'); await audit('kartta-kamerat-rivi', true);
    await page.click('#camerasBtn'); await page.click('#placesBtn'); await page.click('#placesBtn'); await audit('kartta-paikat-rivi', false);
    await page.evaluate(() => setHour(3)); await audit('kartta-aika-siirretty', false); await page.evaluate(() => setHour(0));
    await reset(); await page.click('#modelSrcBtn'); await audit('mallivalikko', true);
    await reset(); await page.click('#menuBtn'); await audit('tasovalikko', true);
    await lmClick(page, 'settings'); await audit('asetukset', true);
    if(await page.isVisible('#devNavRow')){ await page.click('#devNavRow'); await audit('kehittaja', true); }
    await reset(); await page.click('#menuBtn'); await lmClick(page, 'about'); await audit('tietoja', false);
    await reset(); await page.click('#menuBtn'); await page.click('#lmInfoBtn'); await audit('tasot-info', false);
    await reset(); await page.evaluate(() => openPlacesView()); await audit('omat-paikat', true);
    // Pro-ikkuna ja ostonäkymä (päätös 46), Ilmainen-tila; tasovalikko Ilmainen-tilassa (PRO-merkit).
    await reset(); await page.evaluate(() => { setProTestMode('free'); if(!state.windOn) setWindOn(true); }); await page.click('#menuBtn'); await audit('tasovalikko-ilmainen', true);
    await reset(); await page.evaluate(() => openProSheet('cloudLayers')); await audit('pro-ikkuna', true);
    await page.click('#proSheetTry'); await audit('pro-osto', true);
    await page.evaluate(() => { closeProSheet(); setProTestMode('open'); });
    for(const [tab, id] of [['nyt', null], ['yo', '#tabBtnNight'], ['viikko', '#tabBtn7d']]){
      for(const full of [false, true]){ await info(full, id, 'own'); await audit('info-' + tab + (full ? '-koko' : '-puoli'), tab === 'nyt' || full); }
      await info(true, id, 'point'); await audit('info-' + tab + '-piste', false);
    }
    await info(true, null, 'own'); await page.evaluate(() => openSwChart('bz')); await audit('kaavio', true);
    await page.click('#scInfo'); await audit('selitykset', true);
    await info(true, '#tabBtn7d', 'own'); await page.evaluate(() => { const i = (week.nights || []).findIndex(n => n && n.kind === 'ok'); openNightDetail(i); });
    await audit('yon-tuntinakyma', true);
    await reset(); await page.evaluate(() => openCameraCard('levi')); await page.waitForTimeout(600); await audit('kamerakortti', true);
    await reset(); await page.evaluate(() => openCameraGrid()); await page.waitForTimeout(900); await audit('kaikki-kamerat', true);
    await reset();
    fs.writeFileSync(page.__shot('tulos').replace(/\.png$/, '.json'), JSON.stringify(rows, null, 1));
    const bad = rows.filter(m => !m.ok);
    console.log(`napautus ${size.id}: ${rows.length} mittausta, alle 44 px: ${bad.length} (poikkeuksia ${bad.filter(onPoikkeus).length})`);
    for(const m of bad) console.log(`  ${onPoikkeus(m) ? '(poikkeus) ' : ''}${m.view.padEnd(22)} ${m.label.padEnd(48)} ${m.w}×${m.h} (näkyvä ${m.vw}×${m.vh})${m.covered ? ' peittää: ' + m.covered : ''}${m.partial ? ' osittain' : ''}`);
  },
  // Nappien ilme v2 (2026-11-02, päätös 27): kiekko levossa, painettuna kasvaa 1,33x, sävy + kiilto, pikapalkissa linssi.
  // Painallus simuloidaan hiirellä (pointerdown); vapautus muualla -> ei klikkausta. Kontrasti: valkoinen kuvake
  // painetun napin pinnan päällä (linssin kopio * 1,1 kirkkaus + sävy). Kuvat: lepo, kartta, pilvi, satelliitti, X, takaisin.
  'napit-v2': async page => {
    const fail = m => { throw new Error('napit-v2: ' + m); };
    const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
      return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
    const contrastWhite = c => 1.05 / (lum(c) + .05);
    const press = async (sel, name, tint) => {
      const b = await page.locator(sel).boundingBox();
      await page.mouse.move(b.x + b.width * .35, b.y + b.height * .35); await page.mouse.down();
      await page.waitForFunction(s => { const el = document.querySelector(s); return el.classList.contains('gb-press')
        && Math.max(new DOMMatrix(getComputedStyle(el).transform).a, new DOMMatrix(getComputedStyle(el, '::before').transform).a) > 1.32; }, sel, {timeout: 3000}).catch(() => {});
      await page.waitForTimeout(250);
      const r = await page.evaluate(s => {
        const el = document.querySelector(s), cs = getComputedStyle(el);
        const sc = new DOMMatrix(cs.transform).a, bf = new DOMMatrix(getComputedStyle(el, '::before').transform).a;
        const cv = el.querySelector('.gb-lens canvas'); let px = null;
        if(cv && cv.width){ const c = cv.getContext('2d'), w = cv.width, d = c.getImageData(w * .3, w * .3, w * .4, w * .4).data;
          let rr = 0, g = 0, bb = 0, n = 0; for(let i = 0; i < d.length; i += 4){ rr += d[i]; g += d[i + 1]; bb += d[i + 2]; n++; }
          px = [rr / n, g / n, bb / n]; }
        // kasvanut nappi ei peitä viereistä (pikapalkki)
        let gap = null; const me = el.getBoundingClientRect();
        if(el.matches('.fab, #menuBtn')) for(const o of document.querySelectorAll('.fab, #menuBtn')){ if(o === el || !o.offsetWidth) continue;
          const q = o.getBoundingClientRect(); if(Math.abs(q.left - me.left) > 30) continue;
          const d = q.top >= me.bottom ? q.top - me.bottom : me.top >= q.bottom ? me.top - q.bottom : -1;
          gap = gap == null ? d : Math.min(gap, d); }
        return {press: el.classList.contains('gb-press'), lens: el.classList.contains('gb-lensing'), scale: +sc.toFixed(3),
          before: +bf.toFixed(3), color: cs.color, px, gap: gap == null ? null : +gap.toFixed(1), lensFail: GBTN.lensFail};
      }, sel);
      await page.screenshot({path: page.__shot(name)});
      await page.mouse.move(8, b.y + 200); await page.mouse.up(); await page.waitForTimeout(700);
      if(await page.evaluate(s => document.querySelector(s).classList.contains('gb-press'), sel)) fail(name + ' jäi painetuksi');
      if(!r.press) fail(name + ' ei painettu');
      if(r.px && tint){ const sur = r.px.map((v, i) => tint[3] * tint[i] + (1 - tint[3]) * Math.min(255, v * 1.1));
        r.contrast = +contrastWhite(sur).toFixed(2); }
      console.log('napit-v2 ' + name + ': ' + JSON.stringify(r));
      return r;
    };
    const LENS_TINT = [70, 110, 220, .78];
    await glassMap(page);
    await page.screenshot({path: page.__shot('lepo')});
    let r = await press('#cloudsBtn', 'kartta', LENS_TINT);
    if(Math.abs(r.scale - 1.33) > .02 || r.color !== 'rgb(255, 255, 255)') fail('kartta ' + JSON.stringify(r));
    if(r.gap != null && r.gap < 0) fail('kasvanut nappi peittää viereisen');
    // Pikainen napautus: klikkaus menee läpi.
    const c0 = await page.evaluate(() => state.camerasOn);
    await page.click('#camerasBtn', {delay: 20}); await page.waitForTimeout(300);
    if(await page.evaluate(() => state.camerasOn) === c0) fail('pikainen napautus ei toiminut');
    await page.evaluate(() => { toggleCameras(); closeMenu(); }); await page.waitForTimeout(400);
    // Valkoinen pilvi napin alle: hilan pilvisin kohta pilvinapin keskelle.
    await page.evaluate(() => {
      let best = null;
      for(let la = 58; la <= 72; la += .5) for(let lo = 5; lo <= 35; lo += .5){ const v = cloudGridPctAt(la, lo, new Date()); if(v != null && (!best || v > best.v)) best = {v, la, lo}; }
      const b = $('cloudsBtn').getBoundingClientRect(), c = map.getContainer().getBoundingClientRect();
      map.jumpTo({center: [best.lo, best.la], zoom: 5});
      map.panBy([c.width / 2 - (b.left + b.width / 2), c.height / 2 - (b.top + b.height / 2)], {duration: 0});
    });
    await page.waitForTimeout(1500);
    await press('#cloudsBtn', 'pilvi', LENS_TINT);
    await satView(page); await page.waitForTimeout(800);
    await press('#cloudsBtn', 'satelliitti', LENS_TINT);
    await page.evaluate(() => { setCloudLayer('total'); }); await page.waitForTimeout(500);
    await page.click('#infoBar'); await page.waitForTimeout(700);
    await page.evaluate(() => $('info').classList.add('full')); await page.waitForTimeout(500);
    r = await press('#infoClose', 'x', null);
    if(Math.abs(r.before - 1.33) > .02 || r.color !== 'rgb(255, 255, 255)') fail('X ' + JSON.stringify(r));
    await page.evaluate(() => openSwChart('bz')); await page.waitForTimeout(700);
    r = await press('#scBack', 'takaisin', null);
    if(Math.abs(r.before - 1.33) > .02) fail('takaisin ' + JSON.stringify(r));
    // Peittävä sävy (X, takaisin) valkoista kuvaketta vasten: lasketaan sävystä paneelin pinnan päällä.
    const panel = [24, 38, 72].map(v => v), tx = [70, 110, 220].map((v, i) => .92 * v + .08 * panel[i]);
    console.log('napit-v2 kontrasti: X/takaisin ' + contrastWhite(tx).toFixed(2) + ':1, linssi valkoisen päällä (laskettu) '
      + contrastWhite([70, 110, 220].map(v => .78 * v + .22 * 255)).toFixed(2) + ':1');
  },
  // Alivalikon tasaus (2026-11-02): pikapalkin alivalikon nappi (Kaikki kamerat, Omat paikat -lista) samalla korkeudella
  // kuin oma nappinsa (keskikohdat +-1 px).
  'alivalikko-tasaus': async page => {
    const out = [];
    for(const [btn, opt] of [['#camerasBtn', '#cameraGridOpenBtn'], ['#placesBtn', '#placesListOpenBtn']]){
      // Pitkähkö painallus: nappi ehtii kasvaa (gb-press), rivi avautuu kun se vielä palaa kokoonsa.
      const hold = async () => { const bb = await page.locator(btn).boundingBox(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
        await page.mouse.down(); await page.waitForTimeout(350);
        await page.waitForFunction(b => new DOMMatrix(getComputedStyle(document.querySelector(b)).transform).a > 1.3, btn, {timeout: 4000});
        await page.evaluate(b => document.querySelector(b).click(), btn);   // klikkaus napin ollessa vielä kasvanut (iPhonen järjestys)
        await page.mouse.move(8, 8); await page.mouse.up(); };
      if(await page.evaluate(b => document.querySelector(b).classList.contains('on'), btn)){ await page.click(btn); await page.waitForTimeout(600); }
      await hold();
      await page.waitForTimeout(40);   // heti napautuksen jälkeen (nappi palaa vielä kokoonsa)
      const early = await page.evaluate(([b, o]) => { const c = document.querySelector(b), g = document.querySelector(o).getBoundingClientRect();
        return +(c.offsetTop + c.offsetHeight / 2 - (g.top + g.height / 2)).toFixed(1); }, [btn, opt]);
      if(Math.abs(early) > 1) throw new Error('alivalikko-tasaus: heti napautuksen jälkeen ' + opt + ' poikkeaa ' + early + ' px');
      await page.waitForTimeout(700);
      const r = await page.evaluate(([b, o]) => { const c = document.querySelector(b).getBoundingClientRect(), g = document.querySelector(o).getBoundingClientRect();
        return {btn: +(c.top + c.height / 2).toFixed(1), opt: +(g.top + g.height / 2).toFixed(1), h: [c.height, g.height]}; }, [btn, opt]);
      out.push(opt + ' ' + JSON.stringify(r));
      await page.screenshot({path: page.__shot(opt.slice(1))});
      if(Math.abs(r.btn - r.opt) > 1) throw new Error('alivalikko-tasaus: ' + opt + ' ' + JSON.stringify(r));
      await page.evaluate(() => closeMenu()); await page.waitForTimeout(300);
    }
    console.log('alivalikko-tasaus: OK ' + out.join(' | '));
  },
  // Käynnistys kuvataan heti latauksen alussa (ks. kuvaussilmukka), ei tilafunktiolla.
  kaynnistys: null,
};
// Tarkastelu: vaakasuora veto aktivoi heti ja pito jää päälle kuvan ajaksi.
// at = osuus kaavion leveydestä tai sivulla ajettava funktio, joka palauttaa x:n.
async function scrubAt(page, at, dir = -1){
  const b = await page.locator('#scChart').boundingBox();
  const x = typeof at === 'number' ? b.x + b.width*at : await page.evaluate(at);
  const y = b.y + b.height*0.6;
  await page.mouse.move(x + dir*20, y);
  await page.mouse.down();
  await page.mouse.move(x, y, {steps: 5});
}
// Merkintäviivan x tekstin alun perusteella (esim. "Saapunut Maahan", "Nyt").
const markAt = label => new Function(`const i = [...document.querySelectorAll('#scChart .ch-marklab')].findIndex(e => e.textContent.startsWith(${JSON.stringify(label)}));
  return document.querySelectorAll('#scChart .ch-mark')[Math.max(0, i)].getBoundingClientRect().left;`);
async function layersOn(page, {wind, clouds}){
  if(await page.evaluate(() => state.cloudsOn) !== clouds) await page.click('#cloudsBtn');
  if(await page.evaluate(() => state.windOn) !== wind){
    await openLayers(page);
    await page.click('#lmBody .lm-swbtn[data-act="windToggle"]'); await page.waitForTimeout(300);
    await page.click('#menuBtn');
  }
  await page.waitForTimeout(1200);
}
// Tasovalikko (2026-10-24): ☰ auki ja rivin napautus (data-act / data-v).
async function openLayers(page){
  if(await page.evaluate(() => state.openMenu !== 'layerMenu')) await page.click('#menuBtn');
  await page.waitForTimeout(400);
}
async function lmClick(page, act, v){
  await page.click('#lmBody [data-act="' + act + '"]' + (v ? '[data-v="' + v + '"]' : '') + ':not(.lm-grow)');
  await page.waitForTimeout(300);
}
async function model(page, id){ await page.evaluate(m => switchCloudModel(m), id); await page.waitForTimeout(600); }
async function cloudLayer(page, l){
  await openLayers(page); await lmClick(page, 'cloud', l); await page.click('#menuBtn'); await page.waitForTimeout(400);
}
async function seedPlaces(page){
  await page.evaluate(() => {
    let l = [];
    for(const [name, lat, lon] of [['Kilpisjärvi', 69.05, 20.79], ['Levi', 67.8, 24.8], ['Utsjoki, Kevo', 69.76, 27.01],
      ['Rovaniemi Apukka', 66.58, 25.98], ['Mökki Pallaksella', 68.06, 24.05]]) l = AuroraCore.placesAdd(l, {name, lat, lon}).places;
    savePlaces(l);
  });
  await page.waitForTimeout(400);
}
async function textZoomCheck(page, f){
  await page.evaluate(f => {
    const scale = el => {
      if(el.nodeType !== 1 || el.dataset.tz) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      el.dataset.tz = '1';
      if(fs) el.style.setProperty('font-size', (fs * f) + 'px', 'important');
    };
    const all = root => { const list = [root, ...root.querySelectorAll('*')]; const sizes = list.map(e => e.nodeType === 1 && !e.dataset.tz ? parseFloat(getComputedStyle(e).fontSize) : 0);
      list.forEach((e, i) => { if(e.nodeType === 1 && !e.dataset.tz){ e.dataset.tz = '1'; if(sizes[i]) e.style.setProperty('font-size', (sizes[i] * f) + 'px', 'important'); } }); };
    all(document.body);
    new MutationObserver(ms => { for(const m of ms) for(const n of m.addedNodes) if(n.nodeType === 1) all(n); }).observe(document.body, {childList: true, subtree: true});
    window.__tzIssues = () => {
      const out = [];
      for(const el of document.querySelectorAll('body *')){
        const r = el.getBoundingClientRect();
        if(!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        if(el.closest('[hidden], .maplibregl-map canvas')) continue;
        const cs = getComputedStyle(el);
        if(cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if(!own) continue;
        const clipX = el.scrollWidth > el.clientWidth + 1 && /hidden|clip/.test(cs.overflowX + cs.textOverflow);
        const clipY = el.scrollHeight > el.clientHeight + 1 && /hidden|clip/.test(cs.overflowY);
        const outX = r.right > innerWidth + 1 || r.left < -1;
        if(clipX || clipY || outX) out.push((el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName)
          + ' "' + el.textContent.trim().slice(0, 24) + '"' + (clipX ? ' leikkautuu vaaka' : '') + (clipY ? ' leikkautuu pysty' : '') + (outX ? ' yli reunan' : ''));
      }
      return [...new Set(out)];
    };
  }, f);
  const report = {};
  const shot = async name => {
    await page.waitForTimeout(500);
    report[name] = await page.evaluate(() => window.__tzIssues());
    await page.screenshot({path: page.__shot ? page.__shot(name) : undefined}).catch(() => {});
  };
  await page.waitForTimeout(800); await shot('kartta');
  await page.click('#infoBar'); await page.waitForTimeout(700); await shot('nyt');
  await page.click('#tabBtnNight'); await page.waitForTimeout(700); await shot('yo');
  await page.click('#tabBtn7d').catch(() => {}); await page.waitForTimeout(700); await shot('viikko');
  await page.evaluate(() => setInfoOpen(false)); await page.waitForTimeout(400);
  await page.click('#menuBtn'); await page.waitForTimeout(700); await shot('tasot');
  await page.evaluate(() => setLmView('settingsPanel')); await page.waitForTimeout(500); await shot('asetukset');
  await page.evaluate(() => setLmView('alertsView')); await page.waitForTimeout(500); await shot('halytykset');
  const n = Object.values(report).reduce((a, b) => a + b.length, 0);
  console.log('tekstikoko ' + Math.round(f * 100) + ' %: ongelmia ' + n);
  for(const [k, v] of Object.entries(report)) if(v.length) console.log('  ' + k + ': ' + v.slice(0, 12).join(' | ') + (v.length > 12 ? ' (+' + (v.length - 12) + ')' : ''));
}
async function glassMap(page){
  await cloudsOn(page);
  await page.evaluate(() => { if(!state.auroraOn) toggleAurora(); map.jumpTo({center: [25, 67.5], zoom: map.getContainer().clientWidth < 700 ? 4.2 : 5}); });
  await page.waitForTimeout(1200);
}
// X (päätös 26, 2026-10-30): keskikohta 1 (reunaviiva) + 12 + 22 = 35 px ikkunan ylä- ja oikeasta reunasta kaikissa alaikkunoissa
// (puhelimella; ei riipu kulmasäteestä eikä koosta), X otsikkorivin sisällä eikä osu mihinkään muuhun näkyvään.
// Muut ikkunat (kaaviot, selitykset): vanha sääntö, keskikohta = kulmasäde.
const SHEET_BOXES = ['#info', '#layerMenu', '#cameraCard', '#cameraGridSheet'];
async function checkClose(page, boxSel, btnSel){
  const r = await page.evaluate(([bs, cs]) => {
    const box = document.querySelector(bs), btn = document.querySelector(cs);
    if(!box || !btn) return {err: 'ei löydy ' + bs + ' / ' + cs};
    const b = box.getBoundingClientRect(), c = btn.getBoundingClientRect();
    const head = btn.closest('.sheet-head'), h = head && head.getBoundingClientRect();
    // Päällekkäisyys: näkyvät lehtielementit ikkunassa, jotka eivät ole X tai otsikkorivin kahva/otsikko.
    const hits = [];
    for(const el of box.querySelectorAll('button, a, input, p, span, h2, h3, h4, svg, img, [role="radio"], [role="tab"]')){
      if(btn.contains(el) || el.contains(btn) || (head && head.contains(el) && el.closest('.is-grip-zone'))) continue;
      const e0 = el.getBoundingClientRect();
      // Vierivän säiliön ulkopuolelle vierinyt osa ei näy: leikataan säiliön alueeseen.
      let sc = el.parentElement; while(sc && sc !== box && !/(auto|scroll|hidden)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      const cr = sc && sc !== box ? sc.getBoundingClientRect() : e0;
      const e = {left: Math.max(e0.left, cr.left), right: Math.min(e0.right, cr.right), top: Math.max(e0.top, cr.top), bottom: Math.min(e0.bottom, cr.bottom)};
      e.width = e.right - e.left; e.height = e.bottom - e.top;
      if(e.width <= 0 || e.height <= 0 || !e0.width || !e0.height || getComputedStyle(el).visibility === 'hidden' || el.closest('[hidden]')) continue;
      const cx = (c.left + c.right) / 2, cy = (c.top + c.bottom) / 2, rr = 18;   // näkyvä ympyrä
      if(e.right > cx - rr && e.left < cx + rr && e.bottom > cy - rr && e.top < cy + rr) hits.push((el.id || el.className.baseVal || el.className || el.tagName) + '');
    }
    return {radius: parseFloat(getComputedStyle(box).borderTopRightRadius), top: (c.top + c.bottom) / 2 - b.top, right: b.right - (c.left + c.right) / 2,
      size: c.width, inHead: !!h && c.top >= h.top - 0.5 && c.bottom <= h.bottom + 0.5, hits};
  }, [boxSel, btnSel]);
  if(r.err) throw new Error('ruksi ' + btnSel + ': ' + r.err);
  const sheet = SHEET_BOXES.includes(boxSel) && (await page.evaluate(() => innerWidth < 700) || boxSel === '#layerMenu');
  if(sheet){
    if(Math.abs(r.top - 35) > 1 || Math.abs(r.right - 35) > 1 || r.size !== 44 || !r.inHead || r.hits.length) throw new Error('ruksi ' + btnSel + ': ' + JSON.stringify(r));
  } else if(Math.abs(r.top - r.radius) > 1 || Math.abs(r.right - r.radius) > 1) throw new Error('ruksi ' + btnSel + ': ' + JSON.stringify(r));
  console.log('ruksi ' + btnSel + ' OK: ' + JSON.stringify(r));
}
// Alaikkunan geometria (päätös 8): puolikas = sivuraot 9 px, ei alarakoa, alakulmat suorat, yläkulmat 35 px;
// täysi = ei rakoja, yläreuna turva-alueen alla, yläkulmat 28 px.
async function sheetGeom(page, sel, full){
  const g = await page.evaluate(s => { const el = document.querySelector(s), r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:env(safe-area-inset-top);left:0;height:0';
    document.body.appendChild(probe); const st = probe.getBoundingClientRect().top; probe.remove();
    return {left: r.left, right: innerWidth - r.right, bottom: innerHeight - r.bottom, top: r.top, safeTop: st,
      rTop: parseFloat(cs.borderTopLeftRadius), rBot: parseFloat(cs.borderBottomLeftRadius), full: el.classList.contains('full')}; }, sel);
  const ok = full ? ((g.full || sel === '#cameraGridSheet') && g.left < 0.5 && g.right < 0.5 && Math.abs(g.bottom) < 1 && Math.abs(g.top - g.safeTop) < 1 && Math.abs(g.rTop - 28) < 0.5 && g.rBot === 0)
                  : (!g.full && Math.abs(g.left - 9) < 0.5 && Math.abs(g.right - 9) < 0.5 && Math.abs(g.bottom) < 1 && Math.abs(g.rTop - 35) < 0.5 && g.rBot === 0);
  if(!ok) throw new Error('geometria ' + sel + (full ? ' täysi: ' : ' puolikas: ') + JSON.stringify(g));
  console.log('geometria ' + sel + (full ? ' täysi' : ' puolikas') + ' OK');
}
async function openSheet(page, kind, full, tab){
  const [sel, x] = {tasot: ['#layerMenu', '#lmClose'], info: ['#info', '#infoClose'], kamera: ['#cameraCard', '#cameraCardClose']}[kind];
  if(kind === 'tasot') await page.click('#menuBtn');
  if(kind === 'info') await page.click('#infoBar');
  if(kind === 'kamera') await page.evaluate(() => openCameraCard('levi'));
  await page.waitForTimeout(700);
  if(tab){ await page.click(tab); await page.waitForTimeout(700); }
  await page.evaluate(([s, f]) => document.querySelector(s).classList.toggle('full', f), [sel, full]);
  await page.waitForTimeout(800);
  if(await page.evaluate(() => innerWidth < 700)) await sheetGeom(page, sel, full);
  await checkClose(page, sel, x);
}
async function satView(page){
  await page.evaluate(() => { if(state.auroraOn) toggleAurora(); });
  await page.evaluate(() => { if(!state.cloudsOn) toggleClouds(); setCloudLayer('sat'); });
  await page.evaluate(() => map.jumpTo({center: [22, 65.5], zoom: map.getContainer().clientWidth < 700 ? 3.9 : 4.6}));
  await page.waitForFunction(() => !!satImg.frame, null, {timeout: 20000}).catch(() => {});
  await page.waitForTimeout(1200);
}
async function fogView(page){
  await model(page, 'harmonie'); await cloudLayer(page, 'fog');
  await page.evaluate(() => map.jumpTo({center: [24, 63.2], zoom: map.getContainer().clientWidth < 700 ? 4.6 : 5.4}));
  await page.waitForTimeout(1500);
  await page.evaluate(() => setPoint(63.4, 21.0));
  await page.waitForTimeout(1200);
}
async function pointLeft(page){
  await page.evaluate(() => { const c = map.getCenter(), b = map.getBounds(); setPoint(c.lat, b.getWest() + (c.lng - b.getWest()) * 0.4); });
  await page.waitForTimeout(900);
}
// Piste: --point=lat,lon (oletus Nordkapp 71,17 N 25,78 E).
async function pointAt(page){
  const [lat, lon] = (typeof args.point === 'string' ? args.point : '71.17,25.78').split(',').map(Number);
  await page.evaluate(([la, lo]) => setPoint(la, lo), [lat, lon]);
  await page.waitForTimeout(600);
}
async function cloudsOn(page){
  if(!await page.evaluate(() => state.cloudsOn)) await page.click('#cloudsBtn');
  await page.waitForTimeout(500);
}
async function openWeek(page){
  await page.click('#infoBar');
  await page.waitForTimeout(500);
  await page.click('#tabBtn7d');
  await page.waitForTimeout(1500);
}
async function kpRangeCheck(page, range){
  const r = await page.evaluate(range => { const now = Date.now(), g = swcKpRange(range, now); return {back: (now - g.from) / 36e5, fwd: (g.to - now) / 36e5}; }, range);
  console.log('kp-v11-' + range + ': taakse ' + r.back.toFixed(1) + ' h, eteen ' + r.fwd.toFixed(1) + ' h');
  if(Math.abs(r.back - 6) > .01) throw new Error('kp-v11: taakse ' + r.back);
  if(range === '24h' ? Math.abs(r.fwd - 18) > .01 : (r.fwd < 24 || r.fwd > 72)) throw new Error('kp-v11: eteen ' + r.fwd);
}
async function openChart(page, key, range){
  await page.click('#infoBar');
  await page.waitForFunction(() => typeof swx !== 'undefined' && swx.mag && swx.mag.length, null, {timeout: 15000});
  await page.waitForTimeout(400);
  await page.evaluate(() => document.getElementById('swGrid').scrollIntoView({block: 'center'}));
  await page.click(`#swGrid [data-chart="${key}"]`);
  await page.waitForTimeout(800);
  if(range){ await page.click(`#scRange button:nth-child(${range})`); await page.waitForTimeout(300); }
}
// Oletuksena kuvattavat tilat (muut: --states=...).
const DEFAULT_STATES = ['kartta', 'saa', 'info', 'asetukset'];

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));
const OFFLINE = !!args.offline;
// --kameratila: offline-tilassa kameroiden tila testiä varten (Posio ja Utsjoki
// ilman lähetystä, Aikhalin kuva 2 h vanha, Porjus ei lataudu).
const KOKEILU = !!args.kameratila;
let SAT_WORKER = '';   // sat-kauppa-varapolku: 'up' = Worker vastaa, 'down' = verkkovirhe, '' = 404 (kuten ennen)
let EDITED_FX_CACHE = null;
const EDITED_FX = {get meta(){ return (EDITED_FX_CACHE ||= fx.editedFixture()).meta; }, step: i => (EDITED_FX_CACHE ||= fx.editedFixture()).step(i)};
// --time=2026-10-19T03:30+03:00 : simuloitu kello (sivu + offline-fixtuurit).
const SIM_TIME = typeof args.time === 'string' ? new Date(args.time) : null;
if(SIM_TIME && isNaN(SIM_TIME)){ console.error('Virheellinen --time'); process.exit(1); }
if(SIM_TIME) fx.setNow(SIM_TIME.getTime());
// --views=lon,lat,zoom/lon,lat,zoom/... : jokaisesta tilasta kuva jokaisesta
// näkymästä (tiedostonimeen -z<zoom>), esim. tuulianimaation zoomitasot.
const VIEWS = typeof args.views === 'string'
  ? args.views.split('/').map(v => { const [lon, lat, zoom] = v.split(',').map(Number); return {lon, lat, zoom}; })
  : [null];
const SAFE_AREA = !args['no-safe-area'];
const LANG = args.lang || 'fi';
// --ilme (2026-10-27) ei enää vaikuta: Suni on ainoa ilme 2026-11-02 (päätös 31).
async function liukunapit(page, on){
  const fail = m => { throw new Error('liukunapit: ' + m); };
  const shot = async n => { await page.screenshot({path: page.__shot(n)}).catch(() => {}); };
  await page.waitForFunction(() => typeof places !== 'undefined' && state.cloudGrid && map && map.loaded(), null, {timeout: 20000});
  if(on !== await page.evaluate(() => document.documentElement.classList.contains('v11'))) fail('html.v11 väärin, odotettiin ' + on);
  await page.evaluate(() => { window.__hap = []; haptic.call = (fn, a) => { window.__hap.push(fn); };
    state.ownLoc = {lat: 66.50, lon: 25.73}; state.infoMode = 'own'; drawOwnMarker(); setPoint(67.1, 24.9); state.infoMode = 'own'; setInfoOpen(true); renderInfo(); });
  await page.waitForTimeout(600);
  await shot('info-oma');
  const ind = sel => page.evaluate(s => { const i = document.querySelector(s + ' .seg-ind'), b = document.querySelector(s + ' [aria-checked="true"]');
    if(!i || i.hidden) return null; const a = i.getBoundingClientRect(), c = b.getBoundingClientRect(); return {dx: Math.round(a.left - c.left), dw: Math.round(a.width - c.width)}; }, sel);
  const h = sel => page.evaluate(s => Math.round(document.querySelector(s).getBoundingClientRect().height), sel);
  if(on){
    const r = await ind('#infoLocSeg'); if(!r || Math.abs(r.dx) > 1 || Math.abs(r.dw) > 1) fail('Info-pilleri ei valinnan kohdalla ' + JSON.stringify(r));
    await page.evaluate(() => { window.__hap = []; }); await page.click('#locPointBtn'); await page.waitForTimeout(120);
    await shot('info-liukuu');
    await page.waitForTimeout(500);
    const r2 = await ind('#infoLocSeg'); if(!r2 || Math.abs(r2.dx) > 1) fail('Info-pilleri ei siirtynyt ' + JSON.stringify(r2));
    if(!(await page.evaluate(() => window.__hap)).length) fail('Info-valinnasta ei haptiikkaa');
    await shot('info-piste');
  } else if(await ind('#infoLocSeg')) fail('1.0:ssa Info-valinnassa liukuva pilleri');
  const infoH = await h('#infoLocSeg');
  await page.evaluate(() => { setInfoOpen(false); setProTestMode('guide'); guide.o = {driveMin: 60, window: [17, 29], places: 'both', order: 'best', cloudMax: 60, start: {kind: 'own'}}; });
  await page.waitForTimeout(300);
  await page.click('#guideBtn'); await page.waitForTimeout(500);
  await shot('guide');
  const gH = await h('#guideStartSeg');
  if(on && gH !== infoH) fail('Guiden segmentti ' + gH + ' px, Info ' + infoH + ' px');
  if(!on && gH <= infoH) fail('1.0:ssa Guiden segmentti ei 50 px (' + gH + ')');
  // Napautusalue >= 44 px myös kapeassa segmentissä (::after).
  const tap = await page.evaluate(() => { const b = document.querySelector('#guideStartSeg button'), r = b.getBoundingClientRect(), y = r.top - 6;   // päätös 172: Alueet-tila ainoa, tarkkailuaika kiinteä
    return document.elementFromPoint(r.left + r.width / 2, y) === b; });
  if(on && !tap) fail('segmentin napautusalue alle 44 px');
  // Täyttö
  const p = await page.evaluate(() => $('guideDrive').style.getPropertyValue('--p'));
  if(on && !p) fail('ajoajan täyttö puuttuu');
  // Analysoi painettuna
  const run = await (await page.$('#guideRun')).boundingBox();
  await page.evaluate(() => { window.__hap = []; });
  await page.mouse.move(run.x + run.width * .4, run.y + run.height / 2); await page.mouse.down(); await page.waitForTimeout(250);
  const pr = await page.evaluate(() => ({press: $('guideRun').classList.contains('gb-press'), tr: getComputedStyle($('guideRun')).transform}));
  await shot('analysoi-painettu');
  await page.mouse.move(5, 5); await page.mouse.up(); await page.waitForTimeout(100);   // irrotus napin ulkopuolella: ei analyysiä
  if(on && (!pr.press || pr.tr === 'none')) fail('Analysoi ei painu ' + JSON.stringify(pr));
  if(!on && pr.press) fail('1.0:ssa Analysoi painuu');
  // Vahvista lähtöpaikka (17.12. ilta): sama lasinappi kuin Analysoi.
  await page.click('#guideStartSeg button:nth-of-type(2)'); await page.waitForTimeout(600);
  if(await page.evaluate(() => $('guidePick').hidden)) fail('kartalta valinta ei auennut');
  const ok = await (await page.$('#guidePickOk')).boundingBox();
  await page.mouse.move(ok.x + ok.width * .5, ok.y + ok.height / 2); await page.mouse.down(); await page.waitForTimeout(250);
  const pk = await page.evaluate(() => ({press: $('guidePickOk').classList.contains('gb-press'), h: Math.round($('guidePickOk').offsetHeight)}));
  await shot('kartalta-painettu');
  await page.evaluate(() => { const b = $('guidePickOk'); b.classList.remove('gb-press'); });
  await page.mouse.move(5, 5); await page.mouse.up();
  if(on && (!pk.press || pk.h !== 44)) fail('Vahvista-nappi ei lasinappi ' + JSON.stringify(pk));
  if(!on && pk.press) fail('1.0:ssa Vahvista-nappi painuu');
  // Isku kuten X (installHaptics click): Analysoi ja Vahvista samassa valitsimessa -> tarkistetaan Vahvista-napin klikkauksella.
  await page.evaluate(() => { window.__hap = []; }); await page.click('#guidePickOk'); await page.waitForTimeout(150);
  if(on && !(await page.evaluate(() => window.__hap)).includes('impact')) fail('Vahvista-napista ei iskua');
  console.log('    liukunapit ' + (on ? 'päällä' : 'pois') + ': info ' + infoH + ' px, guide ' + gH + ' px, painallus ' + JSON.stringify(pr));
}

const V11_STATES = new Set(['yo-aamu', 'kp-v11-24h', 'kp-v11-3d', 'liukunapit', 'viikko-malli-vaihtuu', 'paatos-122', 'paatos-170', 'ovaali', 'v11-paalla', 'pilleri-leveys']);
const V111_STATES = new Set(['otsikkovali', 'guide-ei-alueita', 'haptiikka-yksi', 'guide-edistys', 'herkkyys-valitsin', 'segmentit-32', 'latausmerkki', 'latausmerkit', 'tasovalikko-esilammitys', 'paikka-kuvake-seg', 'kamera-pisara', 'nyt-kortti', 'nyt-hetki', 'ikkunat-111', 'tasot-mahtuu', 'aikajana-lasi']);   // ?v111 (versio 1.1.1 Dev-lipun takana)
const PAGE_QS = args.ilme ? '?ilme=' + encodeURIComponent(args.ilme) : '';

let sizes = SIZES;
if(args.quick) sizes = SIZES.filter(s => QUICK.includes(s.id));
if(typeof args.sizes === 'string'){
  const want = args.sizes.split(',');
  sizes = [...SIZES, LANDSCAPE].filter(s => want.includes(s.id) || want.includes(`${s.w}x${s.h}`));
}
if(args.landscape && !sizes.includes(LANDSCAPE)) sizes = [...sizes, LANDSCAPE];
const states = typeof args.states === 'string' ? args.states.split(',') : DEFAULT_STATES;
for(const s of states) if(!(s in STATES)){ console.error(`Tuntematon tila: ${s} (${Object.keys(STATES).join(', ')})`); process.exit(1); }
if(!sizes.length){ console.error('Ei yhtään kokoa valittuna.'); process.exit(1); }

const day = new Date().toLocaleDateString('sv-SE');   // YYYY-MM-DD paikallista aikaa
const OUT = path.join(ROOT, 'docs', 'kuvakaappaukset', day);
fs.mkdirSync(OUT, {recursive: true});

// --- Paikallinen staattinen palvelin ---
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.css': 'text/css'};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.join(ROOT, rel);
  if(!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// --- Verkkoreititys ---
// --model=icon_eu|harmonie: valittu malli (localStorage) ja offline-testidata
// rajattuna mallin alueelle (alueen raja, "ei dataa").
const MODEL = args.model || null;
if(MODEL && !fx.MODEL_BOX[MODEL]){ console.error('Tuntematon --model: ' + MODEL); process.exit(1); }
const clouds = OFFLINE ? (MODEL && MODEL !== 'ecmwf' ? fx.cropClouds(fx.cloudsFixture(), fx.MODEL_BOX[MODEL]) : fx.cloudsFixture()) : null;
const offlineBodies = OFFLINE ? {
  clouds: JSON.stringify(clouds), wind: JSON.stringify(fx.windFixture(clouds.times, MODEL && MODEL !== 'ecmwf' ? fx.MODEL_BOX[MODEL] : null)),
  ovation: JSON.stringify(fx.ovationFixture()), mag: JSON.stringify(fx.magFixture()),
  sw: JSON.stringify(fx.solarWindFixture()), power: fx.hemiPowerFixture(), kp: JSON.stringify(fx.kpFixture()),
  kpFc: JSON.stringify(fx.kpForecastFixture()), prop: JSON.stringify(fx.propagatedFixture()),
} : null;
async function kokeiluCams(page){
  if(!(await page.evaluate(() => state.camerasOn))) await page.click('#camerasBtn');
  await page.waitForFunction(() => state.cameras && state.cameras.some(c => c.type === 'still'), null, {timeout: 15000});
  await page.evaluate(() => closeMenu());
}
// Synteettinen kaikkitaivaskuva (pyöreä kalansilmä + revontulikaari) still-kameroille.
const STILL_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">' +
  '<rect width="480" height="480" fill="#000"/><defs><radialGradient id="s"><stop offset="0" stop-color="#14233d"/><stop offset="1" stop-color="#05080f"/></radialGradient></defs>' +
  '<circle cx="240" cy="240" r="225" fill="url(#s)"/><path d="M40 300C140 180 330 160 440 250" stroke="#46f0a0" stroke-width="34" fill="none" opacity=".55"/>' +
  '<path d="M60 260C160 150 320 140 420 210" stroke="#b0ffcf" stroke-width="8" fill="none" opacity=".5"/>' +
  '<text x="240" y="420" font-family="sans-serif" font-size="16" fill="#8a9" text-anchor="middle">offline-testikuva (still)</text></svg>';
// Kameroiden tila testiä varten (--kameratila): kaksi YouTube-kameraa ilman lähetystä, Aikhalin kuva 2 h vanha.
function kokeiluStatus(){
  const now = Date.now(), cams = {};
  for(const id of ['posio', 'utsjoki']) cams[id] = {broadcast: 'none', broadcastCheckedAt: now - 10*60e3, lastChecked: now - 5*60e3};
  // Still: palvelinpuolen tarkistuksen muoto (check-camera-thumbnails.py still_status).
  cams['aikhal'] = {type: 'still', lastChecked: now - 5*60e3, imageChangedAt: now - 2*3600e3, placeholder: false, offline: false};
  cams['gillam'] = {type: 'still', lastChecked: now - 5*60e3, imageChangedAt: null, placeholder: true, offline: true};
  return JSON.stringify({cameras: cams, staleThresholdMs: 1800000});
}
// Offline-korvike kameran pikkukuvalle (yötaivas + revontulikaista).
const THUMB_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">' +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1430"/><stop offset="1" stop-color="#1c2b3a"/></linearGradient></defs>' +
  '<rect width="480" height="360" fill="url(#g)"/><path d="M0 150C120 90 260 190 480 110v40C260 230 120 130 0 190z" fill="#3df5a2" opacity=".45"/>' +
  '<rect y="300" width="480" height="60" fill="#0a0f14"/><text x="240" y="345" font-family="sans-serif" font-size="16" fill="#8a9" text-anchor="middle">offline-testikuva</text></svg>';
const ML_DIST = path.join(ROOT, 'node_modules', 'maplibre-gl', 'dist');

async function routeOnline(route){
  const u = new URL(route.request().url());
  if(u.origin + '/' === BASE && u.pathname.startsWith('/data/') && !fs.existsSync(path.join(ROOT, u.pathname))){
    try{
      const resp = await route.fetch({url: PAGES_URL + u.pathname.slice(1)});
      return route.fulfill({response: resp});
    }catch(e){ return route.fulfill({status: 404, body: ''}); }
  }
  return route.continue();
}

// --mitta (vaihe 4, 23.11.2026): HARMONIE oikean kokoisena (fx.bigHarmonie) muisti- ja aikajanamittaukseen.
const BIG = OFFLINE && args.mitta ? fx.bigHarmonie() : null;
const VIEW_FX = {scene: 'avoin', origin: null};
function routeOffline(route){
  const url = route.request().url(), b = offlineBodies;
  // Näkyvyystyökalu (päätös 149): synteettinen maasto / puusto ja ilmakuvatiilet.
  if(/paituli\.csc\.fi/.test(url)){
    if(VIEW_FX.scene === 'virhe') return route.fulfill({status: 500, body: 'virhe'});
    const buf = fx.viewWcsFixture(url, VIEW_FX.scene, VIEW_FX.origin);
    return buf ? route.fulfill({body: buf, contentType: 'image/tiff', headers: {'access-control-allow-origin': '*'}}) : route.fulfill({status: 404, body: ''});
  }
  // Reitti-Worker (8.12.2026): synteettinen ajoreitti, joka mutkittelee pisteiden välillä ja päättyy 200 m paikan viereen (loppumatka ohuena viivana).
  if(/aurora-reitti\./.test(url)){
    const q = decodeURIComponent((url.split('p=')[1] || '')).split(';').map(x => x.split(',').map(Number));
    const c = [q[0]], w = [0];
    for(let i = 1; i < q.length; i++){
      const a = q[i - 1], b = [q[i][0] + 0.004, q[i][1]];
      for(let k = 1; k <= 12; k++){ const f = k / 12; c.push([a[0] + (b[0] - a[0]) * f + Math.sin(f * Math.PI * 3) * 0.01, a[1] + (b[1] - a[1]) * f]); }
      c[c.length - 1] = b; w.push(c.length - 1);
    }
    const legs = w.slice(1).map(() => ({km: 10, min: 17}));
    return route.fulfill({body: JSON.stringify({c, w, km: 10 * legs.length, min: 17 * legs.length, legs}), contentType: 'application/json', headers: {'access-control-allow-origin': '*'}});
  }
  if(/aurora-mml\./.test(url)){
    if(/\/esri\/attr/.test(url)) return route.fulfill({body: 'Esri, Maxar, Earthstar Geographics (testi)', contentType: 'text/plain', headers: {'access-control-allow-origin': '*'}});
    const me = url.match(/\/esri\/(\d+)\/(\d+)\/(\d+)\.jpg/);   // päätös 161: Esri Suomen ulkopuolelle (synteettinen ruskeampi kuvio)
    if(me) return route.fulfill({body: fx.aerialTile(+me[1], +me[2], +me[3], true), contentType: 'image/png', headers: {'access-control-allow-origin': '*'}});
    const m = url.match(/\/orto\/(\d+)\/(\d+)\/(\d+)\.jpg/);
    return m ? route.fulfill({body: fx.aerialTile(+m[1], +m[2], +m[3]), contentType: 'image/png', headers: {'access-control-allow-origin': '*'}}) : route.fulfill({status: 404, body: ''});
  }
  const json = body => route.fulfill({body, contentType: 'application/json'});
  if(BIG){
    if(/\/data\/clouds-harmonie-meta\.json/.test(url)) return json(JSON.stringify(BIG.meta));
    let m = url.match(/\/data\/clouds-harmonie-(layers-|fog-)?step(\d+)\.json/);
    if(m) return json(JSON.stringify(m[1] === 'layers-' ? BIG.layers(+m[2]) : m[1] === 'fog-' ? BIG.fog(+m[2]) : BIG.step(+m[2])));
    if(/\/data\/wind-harmonie-\w+?-meta\.json/.test(url)) return json(JSON.stringify(BIG.windMeta));
    m = url.match(/\/data\/wind-harmonie-\w+?-step(\d+)\.json/);
    if(m) return json(JSON.stringify(BIG.windStep(+m[1])));
  }
  if(url.includes('maplibre-gl') && url.endsWith('.js'))  return route.fulfill({path: path.join(ML_DIST, 'maplibre-gl.js'), contentType: 'text/javascript'});
  if(url.includes('maplibre-gl') && url.endsWith('.css')) return route.fulfill({path: path.join(ML_DIST, 'maplibre-gl.css'), contentType: 'text/css'});
  if(url.startsWith(BASE + 'data/cameras.json')) return route.continue();
  if(url.startsWith(BASE + 'data/kunnat.json')) return route.continue();   // päätös 59: oikea aineisto repossa
  // Editoitu ennuste (2026-10-26): --edited=0 -> puuttuu (Tänä yönä valitulla mallilla).
  if(/\/data\/clouds-edited-/.test(url)){
    if(args.edited === '0') return route.fulfill({status: 404, body: ''});
    const em = url.match(/clouds-edited-step(\d+)\.json/);
    return json(JSON.stringify(em ? EDITED_FX.step(+em[1]) : EDITED_FX.meta));
  }
  if(KOKEILU && url.startsWith(BASE + 'data/camera-status.json')) return json(kokeiluStatus());
  if(KOKEILU && /jokkmokk\.jp/.test(url)) return route.fulfill({status: 404, body: ''});   // ei lataudu
  // Still-kameroiden kuvat: synteettinen kaikkitaivaskuva (ei verkkoa).
  if(/sgo\.fi|ursa\.fi|kho\.unis\.no|jokkmokk\.jp|starvisor\.net|ucalgary\.ca|nps\.gov|jtvnw\.net/.test(url))
    return route.fulfill({body: STILL_SVG, contentType: 'image/svg+xml'});
  const wm = url.match(/\/data\/wind-(?:ecmwf|icon_eu|harmonie|edited|gfs)-\w+?(-meta|-step(\d+))?\.json/);
  if(wm && wm[1] === '-meta'){ const {u, v, ...m} = JSON.parse(b.wind); return json(JSON.stringify(m)); }
  if(wm && wm[2]){ const w = JSON.parse(b.wind), N = w.nlat*w.nlon, i = +wm[2], sl = x => Buffer.from(x, 'base64').subarray(i*N, (i+1)*N).toString('base64');
    return json(JSON.stringify({u: sl(w.u), v: sl(w.v)})); }
  if(/\/data\/wind-(ecmwf|icon_eu|harmonie|edited|gfs)-/.test(url)) return json(b.wind);
  if(/\/data\/clouds-(ecmwf|icon_eu|harmonie)\.json/.test(url)) return json(b.clouds);
  if(/\/data\/clouds-(icon_eu|harmonie)-meta\.json/.test(url)) return json(JSON.stringify(fx.cloudsMetaFog(clouds)));
  if(/\/data\/clouds-median-meta\.json/.test(url)) return json(JSON.stringify({...fx.cloudsMetaLayers(clouds), layerFiles: false}));
  if(/\/data\/clouds-(ecmwf|gfs)-meta\.json/.test(url)) return json(JSON.stringify(fx.cloudsMetaLayers(clouds)));
  const cf = url.match(/\/data\/clouds-(?:icon_eu|harmonie)-fog-step(\d+)\.json/);
  if(cf) return json(JSON.stringify(fx.cloudsFogStep(clouds, +cf[1])));
  // ICON-EU:n kerrostiedostot puuttuvat tarkoituksella (tila kerros-puuttuu: "Ei saatavilla").
  if(/\/data\/clouds-icon_eu-layers-step/.test(url)) return route.fulfill({status: 404, body: ''});
  const cl = url.match(/\/data\/clouds-(?:ecmwf|harmonie|gfs)-layers-step(\d+)\.json/);
  if(cl) return json(JSON.stringify(fx.cloudsLayerStep(clouds, +cl[1])));
  const cs = url.match(/\/data\/clouds-(?:ecmwf|icon_eu|harmonie|gfs|median)-step(\d+)\.json/);
  if(cs) return json(JSON.stringify(fx.cloudsStep(clouds, +cs[1])));
  if(SAT_WORKER && url.includes('auroraawesome-satelliitti.pekka-suni.workers.dev/sat/ir105/')){
    if(SAT_WORKER === 'down') return route.abort('failed');
    const cors = {'access-control-allow-origin': '*'};
    if(url.includes('latest.json')) return route.fulfill({contentType: 'application/json', headers: cors,
      body: JSON.stringify({time: new Date(Math.floor((Date.now() - 20 * 60e3) / 600e3) * 600e3).toISOString()})});
    return route.fulfill({body: fx.satPng('https://view.eumetsat.int/x?layers=mtg_fd:ir105_hrfi&width=1100&height=1070&bbox=-222639,7170156,4675419,11935769&time=2026-11-23T08:00:00Z'), contentType: 'image/png', headers: cors});
  }
  // Satelliittitaso (kokeilu): EUMETView synteettisenä.
  if(url.includes('view.eumetsat.int') && /GetCapabilities/.test(url)) return route.fulfill({body: fx.satCaps(), contentType: 'text/xml', headers: {'access-control-allow-origin': '*'}});
  if(url.includes('view.eumetsat.int') && /GetMap/.test(url)){
    // --satdir=kansio: oikeat EUMETView-kuvat (koehaun tallentamat <taso>.png), muuten synteettinen.
    const real = args.satdir && path.join(String(args.satdir), new URL(url).searchParams.get('layers').replace(':', '_') + '.png');
    const body = real && fs.existsSync(real) ? fs.readFileSync(real) : fx.satPng(url);
    return route.fulfill({body, contentType: 'image/png', headers: {'access-control-allow-origin': '*'}});
  }
  // --guide-file=polku: oikea kohdepaikkatiedosto (ladattu data.suniapps.comista), muuten synteettinen.
  if(url.includes('/guide/kohdepaikat')) return args.guide === 'virhe' ? route.fulfill({status: 404, body: ''})
    : route.fulfill({body: args['guide-file'] ? fs.readFileSync(String(args['guide-file'])) : args.guide === 'iso' ? fx.guidePlacesBig() : fx.guidePlacesFixture(), contentType: 'application/geo+json', headers: {'access-control-allow-origin': '*'}});
  if(url.includes('ovation_aurora_latest')) return json(b.ovation);
  if(url.includes('planetary-k-index-forecast')) return json(b.kpFc);
  if(url.includes('propagated-solar-wind')) return json(b.prop);
  if(url.includes('planetary-k-index')) return json(b.kp);
  if(url.includes('rtsw_mag_1m')) return json(b.mag);
  if(url.includes('rtsw_wind_1m')) return json(b.sw);
  if(url.includes('i.ytimg.com/vi/')) return route.fulfill({body: THUMB_SVG, contentType: 'image/svg+xml'});
  if(url.includes('hemi-power')) return route.fulfill({body: b.power, contentType: 'text/plain'});
  const e7 = url.match(/\/data\/e7d-(\d+)-(\d+)\.json/);
  if(e7) return json(fx.e7dFixture(+e7[1], +e7[2]));
  if(url.includes('27-day-outlook')) return route.fulfill({body: fx.kp27Fixture(), contentType: 'text/plain'});
  if(url.includes('tiles.openfreemap.org/planet') && !url.includes('.pbf'))
    return json(JSON.stringify({tilejson: '2.2.0', tiles: [BASE + '__tiles/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14}));
  const m = url.match(/__tiles\/(\d+)\/(\d+)\/(\d+)\.pbf/);
  if(m){ const t = fx.placeTile(+m[1], +m[2], +m[3]); return t ? route.fulfill({body: t, contentType: 'application/x-protobuf'}) : route.fulfill({status: 204, body: ''}); }
  if(url.startsWith(BASE)) return route.continue();
  return route.fulfill({status: 404, body: ''});
}

// --- Kuvaus ---
// PW_CHROMIUM: valmiiksi asennettu selain (Claude-ympäristö: /opt/pw-browsers/chromium), jos Playwrightin oma puuttuu.
// PW_EXTRA_ARGS: lisäliput (esim. --disable-site-isolation-trials = iframe samassa prosessissa kuten Androidin WebView).
const browser = await chromium.launch({executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
  ...(process.env.PW_EXTRA_ARGS || '').split(' ').filter(Boolean)]});
const LOCALES = {fi: 'fi-FI', en: 'en-GB', zh: 'zh-CN', es: 'es-ES', fr: 'fr-FR'};
const shots = [], problems = [];

for(const size of sizes){
  for(const state of states){
    const ctx = await browser.newContext({
      viewport: {width: size.w, height: size.h}, deviceScaleFactor: process.env.DPR ? +process.env.DPR : size.mobile ? 2 : 1,   // DPR=3: tiheä puhelin
      isMobile: size.mobile, hasTouch: size.mobile, serviceWorkers: 'block',
      locale: LOCALES[LANG] || 'fi-FI', timezoneId: 'Europe/Helsinki',
      permissions: ['geolocation'], geolocation: {latitude: 65.01, longitude: 25.47},   // Oulu
    });
    await ctx.addInitScript(l => { try{ localStorage.setItem('rv-lang', l); }catch(e){} }, LANG);
    // Opastus (päätös 50) vain opastus-tilassa; muut kuvat ilman tervetuloa-ikkunaa.
    if(state !== 'opastus') await ctx.addInitScript(() => { try{ if(!localStorage.getItem('rv-intro')) localStorage.setItem('rv-intro', '1'); }catch(e){} });
    if(state === 'yo-lukitus' || state === 'pikapalkki-pois') await ctx.addInitScript(() => { try{ localStorage.setItem('rv-quickbar', '0'); }catch(e){} });
    if(MODEL) await ctx.addInitScript(m => { try{ localStorage.setItem('rv-cloud-model', m); }catch(e){} }, MODEL);
    // Sovellus (Capacitor) simuloituna: Preferences-plugin tallentaa avaimeen 'cap-pref:<avain>'
    // (eri kuin sivun oma localStorage-avain) -> testi näkee, kumpaan tallennus menee.
    // Haptics-plugin kirjaa kutsut window.__hap-listaan (tila haptiikka).
    // Dev-latain simuloituna (dev-testaustila, dev-kauppa): vanha latain lisää osoitteeseen ?debug (rv-dev-debug oletus päällä ennen päätöstä 156) -> sovellus poistaa sen.
    if(state === 'dev-testaustila' || state === 'dev-kauppa') await ctx.addInitScript(dev => {
      if(dev) window.RV_DEV = {source: 'main', debug: true, list: async () => [], set(){}, setDebug(){}};
      try{ if(!/[?&]debug\b/.test(location.search)) history.replaceState(null, '', location.pathname + '?debug'); }catch(e){}
      // Korjaus 2: simuloi puhelinta, jossa ?debugin poisto ei tehoa (replaceState ei tee mitään).
      try{ if(sessionStorage.getItem('rv-test-noreplace')) history.replaceState = function(){}; }catch(e){}
      // Korjaus 13.12.: vanha avain rv-dev-debug = '1' (aiempi kytkentä) ei saa laittaa Debug-tilaa päälle.
      try{ if(!sessionStorage.getItem('rv-test-olddbg')){ sessionStorage.setItem('rv-test-olddbg', '1'); localStorage.setItem('rv-dev-debug', '1'); } }catch(e){}
    }, state === 'dev-testaustila');
    if(state === 'lasinapit' || state === 'pudotusvalikot' || state === 'pisaravalikko' || state === 'haptiikka-yksi' || state === 'valovanne' || state === 'lasi-segmentti-veto' || state === 'lasi-kytkin-veto' || process.env.LG_GLASS) await ctx.addInitScript(() => {   // LG_GLASS=1: mikä tahansa tila lasinapeilla
      try{ if(!/[?&]debug\b/.test(location.search)) history.replaceState(null, '', location.pathname + '?debug'); }catch(e){}
      try{ localStorage.setItem('rv-glass', '1'); }catch(e){}
    });
    if(state === 'pudotusvalikot') await ctx.addInitScript(() => { try{ localStorage.setItem('rv-drop', '0'); }catch(e){} });
    if(state === 'kehittaja') await ctx.addInitScript(() => {
      // Dev-latain simuloituna: 5 esikatseluhaaraa, valittuna claude/esim-c; Haptics kirjaa kutsut.
      window.__hap = [];
      window.RV_DEV = {source: 'claude/esim-c', debug: true, list: async () => ['claude/esim-a', 'claude/esim-b', 'claude/esim-c', 'claude/esim-d', 'claude/pitka-haaran-nimi-joka-ei-mahdu'],
        set: v => { window.__devSet = v; }, setDebug(){}};
      const rec = new Proxy({}, {get: (o, fn) => async () => { window.__hap.push(fn); }});
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: n => n === 'Haptics',
        Plugins: {Haptics: rec}, registerPlugin: name => name === 'Haptics' ? rec : name !== 'Preferences' ? {} : {
        get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
        set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state === 'haptiikka-android-natiivi') await ctx.addInitScript(() => {
      // Android-sovellus uudella APK:lla: AppSettings.hapticCaps + haptic (natiivi primitiivi). window.__caps / __hapOk säädettävissä.
      window.__hap = []; window.__hapOk = true;
      window.__caps = {sdk: 34, model: 'Test Phone', hasVibrator: true, amplitude: true, primitives: {TICK: true, CLICK: true, LOW_TICK: false}};
      const rec = new Proxy({}, {get: (o, fn) => async arg => { window.__hap.push(fn + ':' + (arg && (arg.style || arg.duration) || '')); }});
      const as = {feedback: async () => ({ok: true}), insets: async () => ({bottom: 0}), hapticCaps: async () => window.__caps,
        haptic: async a => { if(!window.__hapOk) return {ok: false}; window.__hap.push('p:' + a.name); return {ok: true}; }};
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: n => n === 'Haptics' || n === 'AppSettings',
        registerPlugin: name => name === 'Haptics' ? rec : name === 'AppSettings' ? as : name !== 'Preferences' ? {} : {
        get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
        set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state === 'haptiikka-android') await ctx.addInitScript(() => {
      // Android-sovellus simuloituna: Haptics-kutsut nimellään, AppSettings.feedback muodossa fb:<tyyppi>.
      window.__hap = [];
      const rec = new Proxy({}, {get: (o, fn) => async arg => { window.__hap.push(fn + ':' + (arg && (arg.style || arg.duration) || '')); }});
      const as = {feedback: async ({type}) => { window.__hap.push('fb:' + type); return {ok: true}; }, insets: async () => ({bottom: 0})};
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: n => n === 'Haptics' || n === 'AppSettings',
        registerPlugin: name => name === 'Haptics' ? rec : name === 'AppSettings' ? as : name !== 'Preferences' ? {} : {
        get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
        set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state === 'paikat-natiivi' || state === 'haptiikka' || state === 'haptiikka-napit') await ctx.addInitScript(() => {
      window.__hap = [];
      const rec = name => new Proxy({}, {get: (o, fn) => async arg => { window.__hap.push(fn); }});
      window.Capacitor = {isNativePlatform: () => true, registerPlugin: name => name === 'Haptics' ? rec(name) : name !== 'Preferences' ? {} : {
        get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
        set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state.startsWith('napautus-kysely')) await ctx.addInitScript(st => {
      // Napautus + revontuliraportti (11.11.2026; kysely poistettu 21.11.2026, päätös 73): simuloitu FirebaseMessaging. Kylmäkäynnistys: lisäosa säilyttää napautuksen ja
      // antaa sen heti, kun JS rekisteröi kuuntelijan (kuten @capacitor-firebase/messaging).
      const plat = st.endsWith('android') ? 'android' : 'ios', lis = {};
      window.__push = []; window.__aa = [];
      window.__pushEmit = (ev, data) => (lis[ev] || []).forEach(f => f(data));
      const cold = st.endsWith('kylma') ? {actionId: 'tap', notification: {data: {aid: 'now-313_205-2000-01-01', kind: 'now', cell: '313_205',
        view: 'now', sentAt: new Date().toISOString(), sig: 'x', r_pct: '62', r_cloud: '20', r_ok: '2', r_avail: '3', r_kp: '3.7'}}} : null;
      const push = {checkPermissions: async () => ({receive: 'granted'}), requestPermissions: async () => ({receive: 'granted'}),
        getToken: async () => ({token: 'testi'}), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {},
        // Päätös 62: ilmoituskeskus = window.__delivered; poisto kirjataan window.__removed (id, tunniste täsmättävä).
        getDeliveredNotifications: async () => ({notifications: (window.__delivered || []).map(n => ({...n}))}),
        removeDeliveredNotifications: async ({notifications}) => { for(const r of notifications){
          const k = (window.__delivered || []).findIndex(n => String(n.id) === r.id && (n.tag || '') === r.tag);
          if(k >= 0){ window.__delivered.splice(k, 1); (window.__removed = window.__removed || []).push(r.id); } } },
        createChannel: async () => {},
        addListener: (ev, f) => { (lis[ev] = lis[ev] || []).push(f);
          if(ev === 'notificationActionPerformed' && cold) setTimeout(() => f(cold), 0);
          return {remove(){}}; }};
      localStorage.setItem('cap-pref:rv-alerts', JSON.stringify({v: 1, on: true, own: true, places: []}));
      // Erääntynyt hälytys natiivissa postilaatikossa: raportti EI saa avautua sovelluksen avauksesta.
      localStorage.setItem('cap-pref:rv-alert-inbox-native', JSON.stringify([{aid: 'coming-313_205-old', kind: 'coming', cell: '313_205',
        sentAt: new Date(Date.now() - 2 * 3600e3).toISOString(), sig: 'x'}]));
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => plat, isPluginAvailable: n => n === 'AlertActions',
        registerPlugin: name => name === 'FirebaseMessaging' ? push : name === 'AlertActions' && plat === 'ios' ? {setCategory: async a => { window.__aa.push(a); }}
          : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); },
          remove: async ({key}) => { localStorage.removeItem('cap-pref:' + key); }}};
    }, state);
    if(state === 'halytykset-palaute') await ctx.addInitScript(() => {
      window.__push = []; window.__aa = []; const lis = {};
      window.__pushEmit = (ev, data) => (lis[ev] || []).forEach(f => f(data));
      const push = {checkPermissions: async () => ({receive: 'granted'}), requestPermissions: async () => ({receive: 'granted'}),
        getToken: async () => ({token: 'testi'}), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {},
        getDeliveredNotifications: async () => ({notifications: []}),
        addListener: (ev, f) => { (lis[ev] = lis[ev] || []).push(f); return {remove(){}}; }};
      const aa = {setCategory: async arg => { window.__aa.push(arg); }};
      localStorage.setItem('cap-pref:rv-alerts', JSON.stringify({v: 1, on: true, own: true, places: []}));
      localStorage.setItem('cap-pref:rv-alert-inbox-native', JSON.stringify([{aid: 'now-313_205-a', kind: 'now', cell: '313_205',
        sentAt: new Date(Date.now() - 2 * 3600e3).toISOString(), sig: 'x'}]));
      // Päätös 73: vanhan version avaimet + vastattu, lähettämätön rivi postilaatikossa -> avaimet poistuvat, mitään ei lähetetä.
      localStorage.setItem('cap-pref:rv-alert-dev', 'vanhaTunniste123');
      localStorage.setItem('cap-pref:rv-alert-survey', '1');
      localStorage.setItem('cap-pref:rv-alert-pending-native', JSON.stringify({x: {type: 'now', cell: '313_205', sentAt: new Date().toISOString(), answer: 'seen'}}));
      localStorage.setItem('cap-pref:rv-alert-answered-native', JSON.stringify({x: 'seen'}));
      localStorage.setItem('cap-pref:rv-alert-inbox', JSON.stringify([{aid: 'now-313_205-vanha', type: 'now', cell: '313_205',
        sentAt: new Date(Date.now() - 3600e3).toISOString(), sig: 'x', answer: 'seen', sent: false, asked: true, channel: 'sheet'}]));
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: n => n === 'AlertActions',
        registerPlugin: name => name === 'FirebaseMessaging' ? push : name === 'AlertActions' ? aa : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); },
          remove: async ({key}) => { localStorage.removeItem('cap-pref:' + key); }}};
    });
    if(state === 'halytys-sijainti') await ctx.addInitScript(() => {
      window.__push = []; window.__geoPerm = 'prompt'; window.__geoOk = null; const lis = {};
      const log = (fn, arg) => window.__push.push({fn, arg});
      const push = {checkPermissions: async () => ({receive: 'granted'}), requestPermissions: async () => ({receive: 'granted'}),
        getToken: async () => ({token: 'testi'}), subscribeToTopic: async arg => { log('subscribeToTopic', arg); },
        unsubscribeFromTopic: async arg => { log('unsubscribeFromTopic', arg); }, getDeliveredNotifications: async () => ({notifications: []}),
        addListener: (ev, f) => { (lis[ev] = lis[ev] || []).push(f); return {remove(){}}; }};
      // Paikannus hallitusti: lupa window.__geoPerm, sijainti window.__geoOk (null = ei onnistu)
      const q = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = d => d && d.name === 'geolocation' ? Promise.resolve({state: window.__geoPerm}) : q(d);
      const gp = (ok, err) => setTimeout(() => window.__geoOk ? ok({coords: window.__geoOk}) : err({code: 2, message: 'testi'}), 50);
      Object.defineProperty(navigator, 'geolocation', {value: {getCurrentPosition: gp, watchPosition: () => 0, clearWatch: () => {}}});
      localStorage.setItem('cap-pref:rv-alerts', JSON.stringify({v: 1, on: true, own: true, places: []}));
      localStorage.setItem('cap-pref:rv-alert-topics', JSON.stringify(['al1_fi_309_205']));
      localStorage.setItem('cap-pref:rv-alert-lastcell', JSON.stringify({v: 1, key: '309_205', lat: 64.75, lon: 25.5, at: '2026-11-10T20:00:00Z'}));
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: () => false,
        registerPlugin: name => name === 'FirebaseMessaging' ? push : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state === 'halytysasetukset' || state === 'halytysasetukset-android' || state === 'herkkyys' || state === 'herkkyys-valitsin' || state === 'halytysalue') await ctx.addInitScript(plat => {
      window.__al = []; window.__hap = []; window.__perm = 'granted'; const lis = {};
      const push = {checkPermissions: async () => ({receive: window.__perm}), requestPermissions: async () => ({receive: window.__perm}),
        getToken: async () => ({token: 'testi'}), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {},
        getDeliveredNotifications: async () => ({notifications: []}),
        addListener: (ev, f) => { (lis[ev] = lis[ev] || []).push(f); return {remove(){}}; }};
      const launcher = {openUrl: async arg => { window.__al.push({fn: 'openUrl', arg}); return {completed: true}; },
        canOpenUrl: async () => ({value: false})};
      localStorage.setItem('cap-pref:rv-places', JSON.stringify({v: 1, places: [
        {id: 'p-kilpis', name: 'Kilpisjärvi', lat: 69.05, lon: 20.79, createdAt: 1, updatedAt: 1}]}));
      localStorage.setItem('cap-pref:rv-alerts', JSON.stringify({v: 1, on: true, own: true, places: ['p-kilpis']}));
      // Android: paikallinen lisäosa AppSettings (päätös 39), avaa sovelluksen asetussivun.
      const appSettings = {open: async () => { window.__al.push({fn: 'open'}); }};
      const hap = new Proxy({}, {get: (o, fn) => async () => { window.__hap.push(fn); }});
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => plat, isPluginAvailable: n => plat === 'android' && n === 'AppSettings',
        registerPlugin: name => name === 'FirebaseMessaging' ? push : name === 'AppLauncher' ? launcher : name === 'AppSettings' ? appSettings
          : name === 'Haptics' ? hap : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    }, state === 'halytysasetukset-android' ? 'android' : 'ios');
    if(state === 'halytykset') await ctx.addInitScript(() => {
      window.__push = []; const lis = {}; let perm = 'prompt';
      window.__pushEmit = (ev, data) => (lis[ev] || []).forEach(f => f(data));
      const log = (fn, arg) => window.__push.push({fn, arg});
      const push = {
        checkPermissions: async () => { log('checkPermissions'); return {receive: perm}; },
        requestPermissions: async () => { log('requestPermissions'); perm = 'granted'; return {receive: perm}; },
        getToken: async () => { log('getToken'); return {token: 'testi'}; },
        subscribeToTopic: async arg => { log('subscribeToTopic', arg); }, unsubscribeFromTopic: async arg => { log('unsubscribeFromTopic', arg); },
        createChannel: async arg => { log('createChannel', arg); },
        addListener: (ev, f) => { (lis[ev] = lis[ev] || []).push(f); return {remove(){}}; }};
      localStorage.setItem('cap-pref:rv-places', JSON.stringify({v: 1, places: [
        {id: 'p-oulu', name: 'Nallikari', lat: 65.03, lon: 25.42, createdAt: 1, updatedAt: 1},
        {id: 'p-kilpis', name: 'Kilpisjärvi', lat: 69.05, lon: 20.79, createdAt: 1, updatedAt: 1}]}));
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'android',
        registerPlugin: name => name === 'FirebaseMessaging' ? push : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state === 'kamera-natiivi') await ctx.addInitScript(() => {
      window.__yt = [];
      const rec = fn => async arg => { window.__yt.push({fn, arg}); };
      window.__ytLis = {};
      const yt = {show: rec('show'), move: rec('move'), visible: rec('visible'), hide: rec('hide'), warm: rec('warm'),
        addListener: (ev, f) => { window.__ytLis[ev] = f; return {remove(){}}; }};
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: n => n === 'YouTubePlayer',
        registerPlugin: name => name === 'YouTubePlayer' ? yt : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    });
    if(state === 'maksut-kauppa' || state === 'maksut-ilman-avainta' || state === 'kauppa-pro-nakyma' || state === 'kauppa-uusiutuminen') await ctx.addInitScript(withKey => {
      window.__RV_RC_TEST_KEYS = withKey ? {ios: 'appl_testi'} : {ios: '', android: ''};   // ilman avainta: oikeat avaimet tyhjiksi
      const pkg = (id, type, pid, price) => ({identifier: id, packageType: type, product: {identifier: pid, priceString: price}});
      const PASS = 'fi.suni.auroraweather.pro.pass7';
      const free = () => ({entitlements: {active: {}, all: {}}, nonSubscriptionTransactions: []});
      const R = window.__rc = {calls: [], mode: 'ok', offFail: false, ci: free(), lis: null,
        emit(){ R.lis && R.lis(R.ci); }};
      const rec = (fn, f) => async arg => { R.calls.push({fn, arg}); return f ? f(arg) : undefined; };
      const purchases = {
        configure: rec('configure'),
        invalidateCustomerInfoCache: rec('invalidateCustomerInfoCache'),
        addCustomerInfoUpdateListener: async cb => { R.lis = cb; return 'cb1'; },
        getCustomerInfo: rec('getCustomerInfo', () => { if(R.ciFail) throw {code: '10', message: 'offline'}; return {customerInfo: R.ci}; }),
        getOfferings: rec('getOfferings', () => { if(R.offFail) throw {code: '10', message: 'offline'};
          return {current: {identifier: 'default', availablePackages: [pkg('$rc_weekly', 'WEEKLY', PASS, '4,49 €'),
            pkg('$rc_six_month', 'SIX_MONTH', 'fi.suni.auroraweather.pro.6m', '10,99 €'), pkg('$rc_annual', 'ANNUAL', 'fi.suni.auroraweather.pro.1y', '19,99 €')]}}; }),
        purchasePackage: rec('purchasePackage', ({aPackage}) => {
          if(R.mode === 'cancel') throw {code: '1', message: 'cancelled'};
          if(aPackage.product.identifier === PASS) R.ci = {...free(), nonSubscriptionTransactions: [...(R.ci.nonSubscriptionTransactions || []), {productIdentifier: PASS, purchaseDateMillis: Date.now(), transactionIdentifier: 't1'}]};
          return {productIdentifier: aPackage.product.identifier, customerInfo: R.ci}; }),
        restorePurchases: rec('restorePurchases', () => { R.ci = {entitlements: {active: {pro: {identifier: 'pro', isActive: true, store: 'APP_STORE',
          productIdentifier: 'fi.suni.auroraweather.pro.1y', willRenew: true, latestPurchaseDateMillis: Date.now() - 65 * 864e5, expirationDateMillis: Date.now() + 300 * 864e5}}, all: {}}, nonSubscriptionTransactions: []};
          return {customerInfo: R.ci}; }),
      };
      const manage = {show: rec('manage')};   // päätös 95: Applen tilausten hallinta (ManageSubscriptionsPlugin)
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: n => n === 'Purchases' || n === 'ManageSubscriptions',
        registerPlugin: name => name === 'Purchases' ? purchases : name === 'ManageSubscriptions' ? manage : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    }, state === 'maksut-kauppa' || state === 'kauppa-pro-nakyma' || state === 'kauppa-uusiutuminen');
    if(state === 'reitti-ios' || state === 'reitti-android') await ctx.addInitScript(plat => {
      window.__open = [];
      const launcher = {canOpenUrl: async ({url}) => ({value: url.startsWith('comgooglemaps')}),
        openUrl: async ({url}) => { window.__open.push(url); return {completed: true}; }};
      window.Capacitor = {isNativePlatform: () => true, getPlatform: () => plat,
        registerPlugin: name => name === 'AppLauncher' ? launcher : name !== 'Preferences' ? {} : {
          get: async ({key}) => ({value: localStorage.getItem('cap-pref:' + key)}),
          set: async ({key, value}) => { localStorage.setItem('cap-pref:' + key, value); }}};
    }, state === 'reitti-ios' ? 'ios' : 'android');
    if(SIM_TIME) await ctx.clock.install({time: SIM_TIME});
    if(OFFLINE){
      // OpenFreeMapin glyyfit eivät ole saatavilla -> kaikki merkit piirretään paikallisesti.
      await ctx.addInitScript(() => {
        let ml;
        Object.defineProperty(window, 'maplibregl', {configurable: true, get(){ return ml; }, set(v){
          ml = v; const Orig = v.Map;
          v.Map = class extends Orig { constructor(o){ super(Object.assign({localIdeographFontFamily: 'sans-serif'}, o));
            const patch = () => { const gm = this.style && this.style.glyphManager; if(gm) gm._doesCharSupportLocalGlyph = () => true; };
            patch(); this.on('styledata', patch); } };   // myös tyylinvaihdon jälkeen (uusi glyphManager)
        }});
      });
    }
    await ctx.route('**/*', OFFLINE ? routeOffline : routeOnline);
    // Dev-käännös kehittäjätyökaluilla (--testbuild, pro-*-tilat, kehittaja ym.; 2026-11-15 päätös 53: testinäkymä vain
    // Dev-käännöksessä ja kehittäjätyökalut päällä, data-testbuild ei enää riitä). Natiivi = kauppaversio (dev-testaustila).
    const DEV_STATES = ['nopeusmittaus', 'liukunapit', 'liukunapit-pois', 'paikat-raja', 'napautus', 'kehittaja', 'guide', 'guide-nopeus', 'guide-alueet', 'guide-edistys', 'guide-ei-alueita', 'haptiikka-yksi', 'nakyvyys', 'ikkunat-111', 'tasot-mahtuu', 'aikajana-lasi'];
    const asDev = args.testbuild || state.startsWith('pro-') || DEV_STATES.includes(state);
    // Pro-tila Auki kuten ennen (Dev-oletus Ilmainen tarkistetaan pro-toiminnassa ja dev-testaustilassa).
    // Guide-tilat (päätös 150): parhaat paikat -analyysi vain Guide-tasolla -> testitila 'guide' (Guide-tila (testi)).
    const guideTier = state.startsWith('liukunapit') || state === 'guide' || state === 'guide-nopeus' || state === 'guide-alueet' || state === 'guide-edistys' || state === 'guide-ei-alueita';
    // Päätös 172: Paikat-tila pois käytöstä; vanhat Paikat-tilan kuvaustilat ajetaan testilipulla, kunnes koodi poistetaan.
    if(state === 'guide' || state === 'guide-nopeus' || state === 'guide-reitti') await ctx.addInitScript(() => { window.RV_GUIDE_PLACES = true; });
    if(asDev) await ctx.addInitScript(([keepFree, guideTier]) => { try{
      if(!keepFree && localStorage.getItem('rv-pro-test') === null) localStorage.setItem('rv-pro-test', guideTier ? 'guide' : 'open'); }catch(e){} },
      [state === 'pro-toiminta', guideTier]);
    const htmlAttr = asDev ? ' data-testbuild="1" data-dev="claude/esim-c"' : state === 'dev-testaustila' ? ' data-testbuild="1" data-dev="claude/esim-c"'
      : state === 'dev-kauppa' || state === 'sat-kauppa-varapolku' || state === 'nakyvyys-kauppa' ? ' data-native="1" data-testbuild="1"'
      : state === 'maksut-kauppa' || state === 'maksut-ilman-avainta' || state === 'kauppa-pro-nakyma' || state === 'kauppa-uusiutuminen' ? ' data-native="1"' : '';
    if(htmlAttr) await ctx.route(/\/index\.html(\?|$)/, async r => {
      const resp = await r.fetch();
      r.fulfill({response: resp, body: (await resp.text()).replace('<html lang="fi">', '<html lang="fi"' + htmlAttr + '>')});
    });
    if(state === 'liukunapit-pois') await ctx.addInitScript(() => { try{ localStorage.setItem('rv-v11', '0'); }catch(e){} });
    const page = await ctx.newPage();
    page.__size = size;
    page.__shot = n => path.join(OUT, `${size.w}x${size.h}-${size.id}-${state}-${n}.png`);
    page.__requests = []; page.on('request', r => page.__requests.push(r.url()));   // halytykset-palaute: ei palautepyyntöjä
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // MapLibren tyylivirheet (esim. väärä suodatin) näkyvät vain konsolissa.
    page.on('console', m => { if(m.type() === 'error' && /layers\.|style|filter|expression/i.test(m.text())) errors.push('konsoli: ' + m.text().slice(0, 300)); });
    if(SAFE_AREA){
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets: size.insets}).catch(e => problems.push(`safe-area: ${e.message}`));
    }
    if(state === 'kaynnistys'){
      await page.goto(BASE + 'index.html' + PAGE_QS, {waitUntil: 'domcontentloaded'});
      await page.waitForTimeout(1500);
      // Puhelimella OSM-maininta logon alla (leveällä näytöllä pysyvä kulmamaininta).
      const visible = await page.evaluate(() => { const e = document.getElementById('osmIntro'); return !!e && getComputedStyle(e).display !== 'none'; });
      if(size.w < 700 && !visible) problems.push(`${size.id}/kaynnistys: OSM-maininta ei näkynyt 1,5 s kohdalla`);
      const file = path.join(OUT, `${size.w}x${size.h}-${size.id}-${state}.png`);
      await page.screenshot({path: file});
      shots.push({size, state, file});
      console.log(`  ${path.relative(ROOT, file)}`);
      await ctx.close();
      continue;
    }
    // Versio 1.1 (päätös 162): uudet näkymät vain V11-lipulla -> ?v11 (selain); muut tilat kuvaavat kauppaversion (1.0) näkymää.
    await page.goto(BASE + 'index.html' + (V11_STATES.has(state) ? (PAGE_QS ? PAGE_QS + '&v11' : '?v11') : V111_STATES.has(state) ? (PAGE_QS ? PAGE_QS + '&v111' : '?v111') : PAGE_QS));
    await page.waitForFunction(() => document.getElementById('toast')?.classList.contains('hide'), null, {timeout: 30000})
      .catch(() => problems.push(`${size.id}/${state}: latausilmoitus ei poistunut 30 s:ssa`));
    await page.waitForTimeout(1200);
    try{ await STATES[state](page); }catch(e){ problems.push(`${size.id}/${state}: ${(process.env.FULLERR ? e.message : e.message.split('\n')[0])}`); }
    await page.waitForTimeout(1500);
    for(const view of VIEWS){
      const key = view ? `${state}-z${view.zoom}` : state;
      if(view){
        await page.evaluate(v => map.jumpTo({center: [v.lon, v.lat], zoom: v.zoom}), view);
        await page.waitForTimeout(3500);   // hiukkaset ja tiilet asettuvat
      }
      const file = path.join(OUT, `${size.w}x${size.h}-${size.id}-${key}.png`);
      await page.screenshot({path: file});
      shots.push({size, state: key, file});
      console.log(`  ${path.relative(ROOT, file)}`);
    }
    for(const e of errors) problems.push(`${size.id}/${state}: JS-virhe: ${e}`);
    await ctx.close();
  }
}

// --- Yhteenvetokuva per tila: kaikki koot rinnakkain samassa mittakaavassa ---
for(const state of [...new Set(shots.map(s => s.state))]){
  const row = shots.filter(s => s.state === state);
  if(row.length < 2) continue;
  const scale = 0.5, pad = 24;
  const cells = row.map(s => `<figure><img src="data:image/png;base64,${fs.readFileSync(s.file).toString('base64')}"
    style="width:${s.size.w*scale}px;height:${s.size.h*scale}px"><figcaption>${s.size.w} × ${s.size.h} ${s.size.id}</figcaption></figure>`).join('');
  const ctx = await browser.newContext({viewport: {width: 800, height: 600}, deviceScaleFactor: 2});
  const page = await ctx.newPage();
  await page.setContent(`<style>body{margin:0;padding:${pad}px;background:#222;font:14px sans-serif;color:#ddd;display:flex;gap:${pad}px;align-items:flex-start;width:max-content}
    figure{margin:0}img{display:block;outline:1px solid #555}figcaption{margin-top:6px}</style>${cells}`);
  const file = path.join(OUT, `yhteenveto-${state}.png`);
  await page.screenshot({path: file, fullPage: true});
  console.log(`  ${path.relative(ROOT, file)}`);
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${shots.length} kuvaa -> ${path.relative(ROOT, OUT)}/ (${OFFLINE ? 'offline, synteettinen data' : 'oikea verkko'}, kieli ${LANG})`);
if(problems.length){ console.log('\nHuomiot:'); for(const p of [...new Set(problems)]) console.log('  - ' + p); }
