// Hälytysten jaettu tekstitiedosto (päätös 36): kielet, avaimet, paikkamerkit, prosenttimuoto, i18n-liitos.
import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../alert-texts.js';
import C from '../aurora-core.js';

test('kielet = ALERT_CELL.langs; es/fr omina (26.11.2026), tuntematon -> en; zh-Hans -> zh', () => {
  assert.deepEqual(T.LANGS, C.ALERT_CELL.langs);
  assert.equal(T.alertLangOf('zh-Hans'), 'zh'); assert.equal(T.alertLangOf('es'), 'es'); assert.equal(T.alertLangOf('fr-FR'), 'fr'); assert.equal(T.alertLangOf('de'), 'en');
  assert.equal(C.alertLang('zh-Hans'), 'zh'); assert.equal(C.alertLang('es'), 'es'); assert.equal(C.alertLang('fr-FR'), 'fr'); assert.equal(C.alertLang('sv'), 'en');
});
test('jokaisella kielellä samat avaimet ja paikkamerkit kuin englanniksi', () => {
  const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  for(const l of T.LANGS){
    assert.deepEqual(Object.keys(T.TEXTS[l]).sort(), Object.keys(T.TEXTS.en).sort(), l);
    for(const k of Object.keys(T.TEXTS.en)) assert.equal(vars(T.TEXTS[l][k]), vars(T.TEXTS.en[k]), l + ' ' + k);
  }
});
test('vain "hyvä": ei vahvempia sanoja', () => {
  const all = Object.values(T.TEXTS.fi).join(' ') + Object.values(T.TEXTS.en).join(' ');
  assert.doesNotMatch(all, /erinomai|loistav|excellent|great|amazing/i);
});
test('prosentti, Kp-haarukka ja mallisanat', () => {
  assert.equal(T.pct('fi', 62), '62 %'); assert.equal(T.pct('en', 61.6), '62%'); assert.equal(T.pct('zh-Hans', 5), '5%'); assert.equal(T.pct('es', 40), '40\u00a0%'); assert.equal(T.pct('fr', 40), '40\u00a0%');
  assert.equal(T.kpRange(2.7, 2.7), '2–3'); assert.equal(T.kpRange(3, 3), '3'); assert.equal(T.kpRange(1.3, 4.7), '1–5');
  assert.equal(T.modelsKey(3, 3), 'models.all'); assert.equal(T.modelsKey(2, 3), 'models.most'); assert.equal(T.modelsKey(2, 4), 'models.half');
});
test('i18n-liitos: alert.*-avaimet kaikille sovelluksen kielille, es/fr omilla teksteillä', () => {
  const I = {fi: {}, en: {}, 'zh-Hans': {}, es: {}, fr: {}};
  T.mergeInto(I);
  assert.equal(I.fi['alert.report.title'], 'Revontuliraportti'); assert.ok(I['zh-Hans']['alert.report.title']);
  assert.equal(I.es['alert.title'], T.TEXTS.es.title); assert.notEqual(I.es['alert.title'], I.en['alert.title']); assert.equal(I.fr['alert.report.title'], 'Rapport d’aurores'); assert.equal(I.fi['alert.survey.tonight'], undefined);
  assert.equal(I.fi['alert.answer.seen'], undefined); assert.equal(I.fi['alert.survey.now'], undefined);   // päätös 73
});
// Päätös 73 (21.11.2026): revontulikysymys poistettu sovelluksesta ja natiivista. Palvelin ei lähetä iOS-kategoriaa
// (päätös 58), Androidin ilmoituksessa ei painikkeita, palaute-Worker jää palvelimelle vanhoja Dev-vastauksia varten.
test('päätös 73: ei palautetta sovelluksessa, Androidissa eikä iOS:ssä; ryhmä ennallaan', async () => {
  const fs = await import('node:fs');
  const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const html = read('index.html');
  assert.ok(!/FB_BUTTONS|data-ans=|aurora-palaute|fbAnswer|fbSend\b/.test(html), 'sovellus: ei palautenappeja eikä lähetystä');
  assert.ok(!fs.existsSync(new URL('../android/app/src/main/java/fi/suni/auroraweather/AlertActionReceiver.java', import.meta.url)), 'Android: AlertActionReceiver poistettu');
  assert.ok(!/AlertActionReceiver/.test(read('android/app/src/main/AndroidManifest.xml')), 'Android: ei vastaanotinta manifestissa');
  const java = read('android/app/src/main/java/fi/suni/auroraweather/AlertMessagingService.java');
  assert.ok(!/addAction\(/.test(java), 'Android: ei painikkeita ilmoituksessa');
  // Päätös 60: Androidin ryhmäavain = iOS:n thread-id, yhteenvetoilmoitus
  const fcm = (await import('../alerts/fcm.js')).default || globalThis.AuroraFcm;
  assert.equal(java.match(/String GROUP = "([^"]+)"/)[1], fcm.ALERT_THREAD);
  assert.ok(/\.setGroup\(GROUP\)/.test(java) && /\.setGroupSummary\(true\)/.test(java), 'ryhmä + yhteenveto');
  assert.ok(!/category/.test(read('alerts/fcm.js').replace(/\/\/.*$/gm, '')), 'palvelin ei lähetä iOS-kategoriaa');
  const swift = read('ios/App/App/AlertActionsPlugin.swift');
  assert.ok(!/UNNotificationAction|RV_FEEDBACK"|setCategory"/.test(swift), 'iOS: ei palautekategoriaa');
  for(const l of ['fi', 'en', 'zh']) assert.equal(T.TEXTS[l]['answer.seen'], undefined, l);
});
// 26.11.2026: Androidin hälytyskanavan varanimi (res/values*/strings.xml alert_channel) = alert-texts.js 'channel' jokaisella kielellä.
test('Androidin kanavan varanimi kaikilla hälytyskielillä', async () => {
  const fs = await import('node:fs');
  const dir = {fi: 'values-fi', en: 'values', zh: 'values-b+zh+Hans', es: 'values-es', fr: 'values-fr'};
  for(const l of T.LANGS){
    const xml = fs.readFileSync(new URL('../android/app/src/main/res/' + dir[l] + '/strings.xml', import.meta.url), 'utf8');
    assert.equal(/<string name="alert_channel">([^<]*)<\/string>/.exec(xml)?.[1], T.TEXTS[l].channel, l);
  }
  const java = fs.readFileSync(new URL('../android/app/src/main/java/fi/suni/auroraweather/AlertMessagingService.java', import.meta.url), 'utf8');
  assert.match(java, /getString\(R\.string\.alert_channel\)/); assert.doesNotMatch(java, /"Aurora alerts"/);
});
