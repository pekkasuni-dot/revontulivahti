// Ominaisuuksien rajaus (features.js, 2026-10-28): maksut pois -> kaikki auki;
// maksumuuri päällä -> ilmainen taso rajattu, Pro avaa kaiken.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const F = createRequire(import.meta.url)('../features.js');

test('maksumuuri pois, kunnes enablePaywall: kaikki auki, rajat Pron', () => {
  assert.equal(F.PAYWALL_ENABLED, true);   // päätös 68: kauppaversiossa maksumuuri
  assert.equal(F.paywallOn(), false);
  assert.equal(F.isPro(), true);
  for(const {id, tier} of F.list()) assert.equal(F.canUse(id), tier !== 'guide', id);   // Guide ei aukea ilman Guide-tasoa (päätös 149)
  for(const m of ['ecmwf', 'harmonie', 'icon_eu', 'edited']) assert.equal(F.canUseModel(m), true, m);
  assert.equal(F.limit('places'), 50);   // sama kuin AuroraCore.PLACES_CFG.max ennen
});

test('maksumuuri päällä, ei tilausta: vain ilmaiset', () => {
  F._setPaywallForTest(true);
  F.setEntitlement({pro: false});
  try{
    assert.equal(F.isPro(), false);
    assert.equal(F.canUse('auroraMap'), true);
    assert.equal(F.canUse('cloudsTotal'), true);
    assert.equal(F.canUse('cloudLayers'), false);
    assert.equal(F.canUse('fog'), false);
    assert.equal(F.canUse('windSurface'), true);
    assert.equal(F.canUse('windLevels'), false);
    assert.equal(F.canUseModel('ecmwf'), true);
    assert.equal(F.canUseModel('harmonie'), false);
    assert.equal(F.canUseModel('edited'), false);
    assert.equal(F.limit('places'), 2);   // päätös 45
    assert.equal(F.canUse('alerts'), false);   // hälytykset Pro (päätös 30)
    assert.equal(F.canUse('alertQuiet'), false);   // hiljaiset tunnit Pro (päätös 45)
    assert.equal(F.canUse('satelliteClouds'), false);
    assert.equal(F.canUse('modelEditedNight'), true);
  }finally{ F._setPaywallForTest(false); F.setEntitlement(null); }
});

test('maksumuuri päällä + Pro: kaikki auki', () => {
  F._setPaywallForTest(true);
  F.setEntitlement({pro: true, source: 'test'});
  try{
    for(const {id, tier} of F.list()) assert.equal(F.canUse(id), tier !== 'guide', id);
    assert.equal(F.limit('places'), 50);
  }finally{ F._setPaywallForTest(false); F.setEntitlement(null); }
});

test('tuntematon tunniste ei lukitse, jokaisella ominaisuudella taso ja tila', () => {
  F._setPaywallForTest(true);
  try{ assert.equal(F.canUse('eiOle'), true); }finally{ F._setPaywallForTest(false); }
  for(const f of F.list()){
    assert.ok(['free', 'pro', 'guide'].includes(f.tier), f.id);
    assert.ok(['live', 'planned', 'fieldtest'].includes(f.status), f.id);
  }
});

test('testitila: free lukitsee, pro ja open avaavat', () => {
  try{
    assert.equal(F.setTestMode('free'), 'free');
    assert.equal(F.isPro(), false);
    assert.equal(F.canUse('cloudLayers'), false);
    assert.equal(F.canUseModel('harmonie'), false);
    assert.equal(F.canUseModel('ecmwf'), true);
    assert.equal(F.limit('places'), 2);
    F.setTestMode('pro');
    assert.equal(F.isPro(), true);
    assert.equal(F.limit('places'), 50);
    F.setTestMode('open');
    assert.equal(F.isPro(), true);
    assert.equal(F.setTestMode('outo'), 'open');
  }finally{ F.setTestMode('open'); }
});

test('Pro-tilaus (kyltti): vain Pro-tilassa tai oikealla tilauksella', () => {
  try{
    assert.equal(F.hasProSubscription(), false);   // Auki: kaikki käytössä, mutta ei tilausta
    F.setTestMode('pro'); assert.equal(F.hasProSubscription(), true);
    F.setTestMode('free'); assert.equal(F.hasProSubscription(), false);
    F.setTestMode('open'); F._setPaywallForTest(true); F.setEntitlement({pro: true});
    assert.equal(F.hasProSubscription(), true);
  }finally{ F.setTestMode('open'); F._setPaywallForTest(false); F.setEntitlement(null); }
});

test('päätös 45: rekisteri', () => {
  assert.equal(F.LIMITS.places.free, 2);
  assert.equal(F.FEATURES.alertQuiet.tier, 'pro');
  assert.equal(F.FEATURES.satelliteClouds.status, 'live');
  assert.equal(F.FEATURES.satelliteClouds.tier, 'pro');
  assert.equal(F.FEATURES.history, undefined);
  assert.equal(F.FEATURES.basemapSatellite, undefined);
});

test('Tänä yönä -malli = kartan malli (päätös 120 kohta 4), meteorologien ennuste vain Pro', () => {
  try{
    assert.equal(F.nightModel('ecmwf'), 'ecmwf');   // maksut pois: kartan malli
    assert.equal(F.nightModel('harmonie'), 'harmonie');
    F.setTestMode('free');
    assert.equal(F.nightModel('ecmwf'), 'ecmwf');   // päätös 120 kohta 4: ilmaisversiossa sama malli kuin kartalla
    assert.equal(F.NIGHT_FREE_MODEL, 'edited');
    assert.equal(F.canUseModel('edited'), false);   // kartan malliksi ei
    F.setTestMode('pro');
    assert.equal(F.nightModel('icon_eu'), 'icon_eu');
    assert.equal(F.nightModel('ecmwf'), 'ecmwf');
  }finally{ F.setTestMode('open'); }
});

test('paikkaraja: yli rajan säilyy, tuodut eivät kuulu rajaan', () => {
  const own = n => Array.from({length: n}, (_, i) => ({id: 'p' + i}));
  const imp = n => Array.from({length: n}, (_, i) => ({id: 'i' + i, source: 'import'}));
  try{
    F.setTestMode('free');
    assert.equal(F.canAddPlace(own(1)), true);
    assert.equal(F.canAddPlace(own(2)), false);
    assert.equal(F.canAddPlace(own(5)), false);   // Pron jälkeen 5 paikkaa: säilyvät, uutta ei
    assert.equal(F.placesCounted([...own(1), ...imp(10)]), 1);
    assert.equal(F.canAddPlace([...own(1), ...imp(10)]), true);
    F.setTestMode('pro');
    assert.equal(F.canAddPlace(own(5)), true);
    assert.equal(F.canAddPlace(own(50)), false);
  }finally{ F.setTestMode('open'); }
});

test('päätös 46: tuotteet ja etuluettelo', () => {
  assert.deepEqual(F.PRODUCTS.map(p => [p.period, p.renews]), [['pass7d', false], ['m6', true], ['y1', true]]);
  const b = F.proBenefits();
  for(const id of b){ assert.equal(F.FEATURES[id].tier, 'pro', id); assert.ok(['live', 'fieldtest'].includes(F.FEATURES[id].status), id); }
  assert.equal(b[0], 'alerts');   // fieldtest, ensimmäisenä
  assert.ok(b.includes('satelliteClouds'));
  assert.ok(!b.includes('alertQuiet') && !b.includes('alertThresholds'));   // planned / osa hälytyksiä (päätös 56)
  assert.equal(F.FEATURES.alertThresholds.tier, 'pro');
});

// ── RevenueCat (päätös 68, 2026-11-23) ──
const NOW = Date.parse('2026-12-01T12:00:00Z'), D = 864e5;
const ent = (o) => ({entitlements: {active: {pro: {identifier: 'pro', isActive: true, store: 'APP_STORE', ...o}}, all: {}},
  nonSubscriptionTransactions: []});

test('enablePaywall + vanheneva oikeus: Pro vain voimassa ollessa', () => {
  try{
    assert.equal(F.enablePaywall(), true);
    F.setEntitlement({pro: true, expires: Date.now() + 60e3}); assert.equal(F.isPro(), true);
    assert.equal(F.hasProSubscription(), true);
    F.setEntitlement({pro: true, expires: Date.now() - 1}); assert.equal(F.isPro(), false);
    F.setEntitlement({pro: true}); assert.equal(F.isPro(), true);   // ei päättymisaikaa
    F.setEntitlement(null); assert.equal(F.isPro(), false);
  }finally{ F._setPaywallForTest(false); F.setEntitlement(null); }
});

test('CustomerInfo: uusiutuva tilaus oikeudesta', () => {
  const r = F.entitlementFromCustomerInfo(ent({productIdentifier: 'fi.suni.auroraweather.pro.1y', expirationDateMillis: NOW + 300 * D}), NOW);
  assert.deepEqual(r, {pro: true, expires: NOW + 300 * D, source: 'APP_STORE', product: 'fi.suni.auroraweather.pro.1y'});
  // ISO-aika, kun millisekunnit puuttuvat
  const r2 = F.entitlementFromCustomerInfo(ent({productIdentifier: 'pro:p6m', expirationDate: '2026-12-05T00:00:00Z', store: 'PLAY_STORE'}), NOW);
  assert.equal(r2.expires, Date.parse('2026-12-05T00:00:00Z'));
  // vanhentunut mutta vielä "active"-listassa (välimuisti) -> ei Prota
  assert.equal(F.entitlementFromCustomerInfo(ent({productIdentifier: 'x', expirationDateMillis: NOW - 1}), NOW).pro, false);
  assert.equal(F.entitlementFromCustomerInfo(null, NOW).pro, false);
  assert.equal(F.entitlementFromCustomerInfo({entitlements: {active: {}, all: {}}}, NOW).pro, false);
});

test('CustomerInfo: iOS-passi lasketaan ostoajasta (7 vrk), ei pysyvä', () => {
  const ci = {entitlements: {active: {}, all: {}}, nonSubscriptionTransactions: [
    {productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDate: new Date(NOW - 2 * D).toISOString(), transactionIdentifier: 'a'}]};
  const r = F.entitlementFromCustomerInfo(ci, NOW);
  assert.equal(r.pro, true); assert.equal(r.source, 'pass'); assert.equal(r.expires, NOW + 5 * D);
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW + 5 * D + 1).pro, false);   // päättynyt
  // kaksi passia (päätös 90): jälkimmäinen ostettiin edellisen ollessa voimassa -> jatkuu sen päättymisestä
  ci.nonSubscriptionTransactions.push({productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - D});
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW).expires, NOW + 12 * D);
  // muu kertaosto ei avaa Prota
  assert.equal(F.entitlementFromCustomerInfo({nonSubscriptionTransactions: [{productIdentifier: 'muu', purchaseDateMillis: NOW}]}, NOW).pro, false);
});

test('CustomerInfo: väärin oikeuteen liitetty iOS-passi ei jää voimaan pysyvästi', () => {
  const ci = ent({productIdentifier: 'fi.suni.auroraweather.pro.pass7', expirationDate: null, expirationDateMillis: null});
  ci.nonSubscriptionTransactions = [{productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - 10 * D}];
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW).pro, false);
  ci.nonSubscriptionTransactions[0].purchaseDateMillis = NOW - D;
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW).expires, NOW + 6 * D);
});

test('CustomerInfo: passi + tilaus -> myöhäisempi päättyminen', () => {
  const ci = ent({productIdentifier: 'fi.suni.auroraweather.pro.6m', expirationDateMillis: NOW + 2 * D});
  ci.nonSubscriptionTransactions = [{productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW}];
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW).expires, NOW + 7 * D);
  const life = ent({productIdentifier: 'x', expirationDateMillis: null});
  life.nonSubscriptionTransactions = ci.nonSubscriptionTransactions;
  assert.equal(F.entitlementFromCustomerInfo(life, NOW).expires, null);   // ei päättymisaikaa voittaa
});

test('tuotteet: ei kiinteitä hintoja, tunnukset molemmille kaupoille', () => {
  for(const p of F.PRODUCTS){
    assert.equal(p.price, undefined, p.id); assert.equal(p.currency, undefined, p.id);
    assert.match(p.ios, /^fi\.suni\.auroraweather\.pro\./); assert.match(p.android, /^pro:[a-z0-9-]+$/);
  }
  assert.ok(F.PASS_IDS.includes('fi.suni.auroraweather.pro.pass7'));
});

test('matchPackages: kaupan tunnus, paketin tunnus, puuttuva pois', () => {
  const off = {availablePackages: [
    {identifier: '$rc_annual', product: {identifier: 'pro:p1y', priceString: '17,99 €'}},
    {identifier: 'oma', product: {identifier: 'pro:pass-7d', priceString: '3,99 €'}},
  ]};
  const m = F.matchPackages(off, 'android');
  assert.equal(m.pro_1y.product.priceString, '17,99 €');
  assert.equal(m.pro_pass_7d.identifier, 'oma');
  assert.equal(m.pro_6m, undefined);
  assert.equal(F.matchPackages({availablePackages: [{identifier: '$rc_six_month', product: {identifier: 'zz'}}]}, 'ios').pro_6m.identifier, '$rc_six_month');
  assert.deepEqual(F.matchPackages(null, 'ios'), {});
});

test('ostovirheen laji', () => {
  assert.equal(F.purchaseErrorKind({code: '1'}), 'cancelled');
  assert.equal(F.purchaseErrorKind({userCancelled: true, code: '99'}), 'cancelled');
  assert.equal(F.purchaseErrorKind({data: {code: 20}}), 'pending');
  assert.equal(F.purchaseErrorKind({code: '10'}), 'network');
  assert.equal(F.purchaseErrorKind({code: '6'}), 'already');
  assert.equal(F.purchaseErrorKind({code: '3'}), 'store');
  assert.equal(F.purchaseErrorKind({code: 'UNIMPLEMENTED'}), 'other');
  assert.equal(F.purchaseErrorKind(null), 'other');
});

// Päätös 90 (2026-11-25): passin päättyminen palvelimen ajasta ja peräkkäiset passit.
const PASS = 'fi.suni.auroraweather.pro.pass7';
test('passi: palvelimen aika (requestDate) ratkaisee, laitteen kellon siirto taaksepäin ei pidennä', () => {
  const ci = {requestDate: new Date(NOW).toISOString(), entitlements: {active: {}, all: {}},
    nonSubscriptionTransactions: [{productIdentifier: PASS, purchaseDateMillis: NOW - 8 * D}]};
  // laitteen kello 3 vrk jäljessä: ilman palvelimen aikaa passi näyttäisi voimassa olevalta
  assert.equal(F.entitlementFromCustomerInfo({...ci, requestDate: undefined}, NOW - 3 * D).pro, true);
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW - 3 * D).pro, false);
  // requestDateMillis kelpaa myös; voimassa oleva passi saa serverTime-kentän
  const ok = F.entitlementFromCustomerInfo({...ci, requestDate: undefined, requestDateMillis: NOW,
    nonSubscriptionTransactions: [{productIdentifier: PASS, purchaseDateMillis: NOW - 2 * D}]}, NOW - 3 * D);
  assert.deepEqual(ok, {pro: true, expires: NOW + 5 * D, source: 'pass', product: PASS, serverTime: NOW});
  // vanha requestDate (välimuisti) ei pidennä: laitteen kello on myöhäisempi -> se ratkaisee
  const old = {...ci, requestDate: new Date(NOW - 5 * D).toISOString()};
  assert.equal(F.entitlementFromCustomerInfo(old, NOW).pro, false);
  // ilman requestDatea laitteen kello (ennallaan)
  assert.equal(F.ciServerTime({}), null); assert.equal(F.ciServerTime({requestDate: 'x'}), null);
  assert.equal(F.ciServerTime({requestDate: new Date(NOW).toISOString()}), NOW);
});

test('passi: uusi passi jatkuu edellisen päättymisestä, päättyneen jälkeen alkaa ostosta', () => {
  const tx = ats => ({entitlements: {active: {}, all: {}}, nonSubscriptionTransactions: ats.map(a => ({productIdentifier: PASS, purchaseDateMillis: a}))});
  // kolme peräkkäistä, järjestys taulukossa sekaisin
  assert.equal(F.entitlementFromCustomerInfo(tx([NOW - D, NOW - 3 * D, NOW]), NOW).expires, NOW - 3 * D + 21 * D);
  // edellinen päättyi ennen uutta ostoa -> uusi alkaa ostohetkestä
  assert.equal(F.entitlementFromCustomerInfo(tx([NOW - 20 * D, NOW - D]), NOW).expires, NOW + 6 * D);
  // ketju päättynyt
  assert.equal(F.entitlementFromCustomerInfo(tx([NOW - 20 * D, NOW - 15 * D]), NOW).pro, false);
});

test('isPro: palvelimen aika on alaraja laitteen kellolle', () => {
  try{
    F._setPaywallForTest(true);
    const now = Date.now();
    F.setEntitlement({pro: true, expires: now + 60e3, serverTime: now + 120e3});   // kello jäljessä palvelimesta
    assert.equal(F.isPro(), false);
    F.setEntitlement({pro: true, expires: now + 60e3, serverTime: now - 120e3});
    assert.equal(F.isPro(), true);
  }finally{ F._setPaywallForTest(false); F.setEntitlement(null); }
});

// Päätös 95 (2026-11-26): Aurora Atlas Pro -näkymän tiedot CustomerInfosta.
test('Pro-näkymä: uusiutuva iOS-tilaus, peruttu tilaus ja Google Play', () => {
  const s = F.proStatusFromCustomerInfo(ent({productIdentifier: 'fi.suni.auroraweather.pro.1y', willRenew: true,
    latestPurchaseDateMillis: NOW - 10 * D, expirationDateMillis: NOW + 355 * D}), NOW);
  assert.deepEqual(s, {pro: true, kind: 'sub', product: 'pro_1y', purchased: NOW - 10 * D, expires: NOW + 355 * D,
    willRenew: true, sku: null, store: 'APP_STORE', passUntil: null,
    items: [{product: 'pro_1y', purchased: NOW - 10 * D, expires: NOW + 355 * D, renews: true, willRenew: true}]});
  const c = F.proStatusFromCustomerInfo(ent({productIdentifier: 'fi.suni.auroraweather.pro.6m', willRenew: false,
    unsubscribeDetectedAtMillis: NOW - D, latestPurchaseDateMillis: NOW - 20 * D, expirationDateMillis: NOW + 160 * D}), NOW);
  assert.equal(c.kind, 'sub'); assert.equal(c.product, 'pro_6m'); assert.equal(c.willRenew, false);
  // willRenew true mutta perumisaika tiedossa -> peruttu
  assert.equal(F.proStatusFromCustomerInfo(ent({productIdentifier: 'fi.suni.auroraweather.pro.6m', willRenew: true,
    unsubscribeDetectedAt: '2026-11-30T00:00:00Z', expirationDateMillis: NOW + D}), NOW).willRenew, false);
  // Google Play: tilaus + perussuunnitelma erikseen, sku = tilaustunnus Hallitse tilausta -linkkiin
  const g = F.proStatusFromCustomerInfo(ent({productIdentifier: 'pro', productPlanIdentifier: 'p1y', store: 'PLAY_STORE',
    willRenew: true, latestPurchaseDate: '2026-11-26T08:00:00Z', expirationDateMillis: NOW + 300 * D}), NOW);
  assert.equal(g.product, 'pro_1y'); assert.equal(g.sku, 'pro'); assert.equal(g.purchased, Date.parse('2026-11-26T08:00:00Z'));
  assert.equal(F.proStatusFromCustomerInfo(ent({productIdentifier: 'pro:p6m', store: 'PLAY_STORE', willRenew: true,
    expirationDateMillis: NOW + D}), NOW).sku, 'pro');
});

test('Pro-näkymä: passit (iOS ostoista, Google prepaid) ja ilmainen', () => {
  const ci = {entitlements: {active: {}, all: {}}, nonSubscriptionTransactions: [
    {productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - 2 * D},
    {productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - D}]};
  const p = F.proStatusFromCustomerInfo(ci, NOW);
  assert.equal(p.kind, 'pass'); assert.equal(p.product, 'pro_pass_7d'); assert.equal(p.purchased, NOW - D);
  assert.equal(p.expires, NOW - 2 * D + 14 * D);   // päätös 90: toinen passi jatkuu ensimmäisen päättymisestä
  assert.equal(p.willRenew, false);
  const a = F.proStatusFromCustomerInfo(ent({productIdentifier: 'pro:pass-7d', store: 'PLAY_STORE', willRenew: false,
    expirationDateMillis: NOW + 3 * D}), NOW);
  assert.equal(a.kind, 'pass'); assert.equal(a.product, 'pro_pass_7d'); assert.equal(a.willRenew, false);
  const f = F.proStatusFromCustomerInfo({entitlements: {active: {}, all: {}}}, NOW);
  assert.equal(f.pro, false); assert.equal(f.kind, null);
  assert.equal(F.proStatusFromCustomerInfo(null, NOW).pro, false);
});

// 26.11.2026: passi + 6 kk ostettuna peräkkäin -> näkymä näyttää tilauksen (uusiutuu, hallinta) ja passin päivät erikseen,
// vaikka passi päättyy myöhemmin (TestFlightin nopeutettu tilaus).
test('Pro-näkymä: tilaus ensisijaisesti, kun myös passi on voimassa', () => {
  const ci = ent({productIdentifier: 'fi.suni.auroraweather.pro.6m', willRenew: true, latestPurchaseDateMillis: NOW - 60e3,
    expirationDateMillis: NOW + D});
  ci.nonSubscriptionTransactions = [{productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - 3600e3}];
  const s = F.proStatusFromCustomerInfo(ci, NOW);
  assert.equal(s.kind, 'sub'); assert.equal(s.product, 'pro_6m'); assert.equal(s.willRenew, true);
  assert.equal(s.expires, NOW + D); assert.equal(s.passUntil, NOW - 3600e3 + 7 * D);
  // Pro-oikeus kestää silti pidempään voimassa olevan mukaan
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW).expires, NOW - 3600e3 + 7 * D);
  // ilman passia passUntil puuttuu
  assert.equal(F.proStatusFromCustomerInfo(ent({productIdentifier: 'fi.suni.auroraweather.pro.6m', willRenew: true,
    expirationDateMillis: NOW + D}), NOW).passUntil, null);
});

// Päätös 98 (27.11.2026): Pro-näkymä ostoittain (items).
test('Pro-näkymä: ostot omina ryhminään (tilaus ensin, passi perässä)', () => {
  const ci = ent({productIdentifier: 'fi.suni.auroraweather.pro.6m', willRenew: false, unsubscribeDetectedAtMillis: NOW - 1,
    latestPurchaseDateMillis: NOW - 60e3, expirationDateMillis: NOW + D});
  ci.nonSubscriptionTransactions = [{productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - 3600e3}];
  assert.deepEqual(F.proStatusFromCustomerInfo(ci, NOW).items, [
    {product: 'pro_6m', purchased: NOW - 60e3, expires: NOW + D, renews: true, willRenew: false},
    {product: 'pro_pass_7d', purchased: NOW - 3600e3, expires: NOW - 3600e3 + 7 * D, renews: false, willRenew: false}]);
  // pelkkä iOS-passi ja Googlen passi: yksi ryhmä
  const p = F.proStatusFromCustomerInfo({entitlements: {active: {}, all: {}},
    nonSubscriptionTransactions: [{productIdentifier: 'fi.suni.auroraweather.pro.pass7', purchaseDateMillis: NOW - D}]}, NOW);
  assert.deepEqual(p.items, [{product: 'pro_pass_7d', purchased: NOW - D, expires: NOW + 6 * D, renews: false, willRenew: false}]);
  const g = F.proStatusFromCustomerInfo(ent({productIdentifier: 'pro:pass-7d', store: 'PLAY_STORE', latestPurchaseDateMillis: NOW - D,
    expirationDateMillis: NOW + 6 * D}), NOW);
  assert.equal(g.items.length, 1); assert.equal(g.items[0].product, 'pro_pass_7d');
  assert.deepEqual(F.proStatusFromCustomerInfo(null, NOW).items, []);
});

// Guide-taso (päätös 149, 3.12.2026): sisältää Pron, ei koskaan auki oletuksena (kaupoissa ei vielä Guide-tuotetta).
test('Guide: vain testitilassa guide tai oikeudella; sisältää Pron; kauppaversiossa kiinni', () => {
  const G = ['guideAnalysis', 'visibilityTool', 'basemapAerial'];
  try{
    for(const id of G) assert.equal(F.tierOf(id), 'guide');
    // Maksut pois (verkko, testit): Pro auki, Guide kiinni.
    assert.equal(F.isPro(), true); assert.equal(F.isGuide(), false);
    for(const id of G) assert.equal(F.canUse(id), false, id);
    // Dev-version testitilat.
    F.setTestMode('free'); assert.equal(F.isGuide(), false); assert.equal(F.isPro(), false);
    F.setTestMode('pro'); assert.equal(F.isGuide(), false); assert.equal(F.isPro(), true);
    for(const id of G) assert.equal(F.canUse(id), false, id);
    assert.equal(F.setTestMode('guide'), 'guide');
    assert.equal(F.isGuide(), true); assert.equal(F.isPro(), true); assert.equal(F.hasProSubscription(), true);
    for(const {id} of F.list()) assert.equal(F.canUse(id), true, id);
    assert.equal(F.limit('places'), 50);
    // Kauppaversio (maksumuuri päällä, ei testitilaa): Pro-oikeus ei avaa Guidea.
    F.setTestMode('open'); F._setPaywallForTest(true);
    F.setEntitlement({pro: true, source: 'test'});
    assert.equal(F.isPro(), true); assert.equal(F.isGuide(), false);
    for(const id of G) assert.equal(F.canUse(id), false, id);
    F.setEntitlement({pro: false, guide: true});
    assert.equal(F.isGuide(), false, 'guide ilman voimassa olevaa oikeutta');
    F.setEntitlement({pro: true, guide: true, expires: Date.now() - 1000});
    assert.equal(F.isGuide(), false, 'päättynyt');
    F.setEntitlement({pro: true, guide: true, source: 'test'});
    assert.equal(F.isGuide(), true);
    // Guide-ominaisuudet eivät näy Pron etuluettelossa.
    for(const id of G) assert.equal(F.proBenefits().includes(id), false);
  }finally{ F.setTestMode('open'); F._setPaywallForTest(false); F.setEntitlement(null); }
});

// ── V5 (Julkaisutarkastus 3, 3.12.2026): uusiutuva tilaus jakson vaihteessa ──
const subAt = (exp, o = {}) => ({requestDateMillis: o.req != null ? o.req : NOW, nonSubscriptionTransactions: [],
  entitlements: {active: {}, all: {pro: {identifier: 'pro', isActive: exp > NOW, store: 'APP_STORE',
    productIdentifier: 'fi.suni.auroraweather.pro.6m', willRenew: true, expirationDateMillis: exp, ...o.ent}}}});

test('V5: jakson vaihde, tieto haettu ennen jakson loppua -> Pro 72 h', () => {
  const ci = subAt(NOW - 60e3, {req: NOW - 3600e3});   // SDK:n vanha välimuisti
  const r = F.entitlementFromCustomerInfo(ci, NOW);
  assert.equal(r.pro, true); assert.equal(r.renews, true); assert.equal(r.expires, NOW - 60e3);
  assert.equal(F.entitlementFromCustomerInfo(ci, NOW - 60e3 + 72 * 3600e3 + 1).pro, false);   // odotus loppuu
  const s = F.proStatusFromCustomerInfo(ci, NOW);
  assert.equal(s.kind, 'sub'); assert.equal(s.product, 'pro_6m');
});

test('V5: tuore tieto jakson lopun jälkeen -> odotus 1 h, sitten ilmainen', () => {
  assert.equal(F.entitlementFromCustomerInfo(subAt(NOW - 10 * 60e3), NOW).pro, true);
  assert.equal(F.entitlementFromCustomerInfo(subAt(NOW - 2 * 3600e3), NOW).pro, false);
});

test('V5: uusiutunut jakso (palautus / uusi tieto) -> uusi päättymisaika', () => {
  const r = F.entitlementFromCustomerInfo(subAt(NOW + 182 * D), NOW);
  assert.equal(r.pro, true); assert.equal(r.expires, NOW + 182 * D); assert.equal(r.renews, true);
});

test('V5: tilaus oikeasti päättyy -> ei odotusta', () => {
  // peruttu
  assert.equal(F.entitlementFromCustomerInfo(subAt(NOW - 60e3, {req: NOW - 3600e3, ent: {willRenew: false}}), NOW).pro, false);
  assert.equal(F.entitlementFromCustomerInfo(subAt(NOW - 60e3, {req: NOW - 3600e3, ent: {unsubscribeDetectedAtMillis: NOW - D}}), NOW).pro, false);
  // maksuongelma
  assert.equal(F.entitlementFromCustomerInfo(subAt(NOW - 60e3, {req: NOW - 3600e3, ent: {billingIssueDetectedAt: '2026-11-30T00:00:00Z'}}), NOW).pro, false);
  // Googlen passi (prepaid) ei uusiudu
  assert.equal(F.entitlementFromCustomerInfo(subAt(NOW - 60e3, {req: NOW - 3600e3, ent: {productIdentifier: 'pro:pass-7d', store: 'PLAY_STORE'}}), NOW).pro, false);
});

test('V5: tallennettu oikeus (setEntitlement) pysyy uusiutuessa voimassa, päättyy perutulla', () => {
  try{
    F.enablePaywall();
    const t = Date.now();
    F.setEntitlement({pro: true, expires: t - 60e3, source: 'APP_STORE', renews: true, checked: t - 3600e3});
    assert.equal(F.isPro(), true);
    assert.equal(F.entTimes().end, t - 60e3 + 72 * 3600e3);
    F.setEntitlement({pro: true, expires: t - 60e3, source: 'APP_STORE', renews: true, checked: t});
    assert.equal(F.isPro(), true);   // tuore tieto: 1 h
    F.setEntitlement({pro: true, expires: t - 2 * 3600e3, source: 'APP_STORE', renews: true, checked: t});
    assert.equal(F.isPro(), false);
    F.setEntitlement({pro: true, expires: t - 60e3, source: 'APP_STORE', renews: false, checked: t - 3600e3});
    assert.equal(F.isPro(), false);   // peruttu
    F.setEntitlement({pro: true, expires: t - 60e3, source: 'pass', renews: true, checked: t - 3600e3});
    assert.equal(F.isPro(), false);   // passi ei uusiudu
    F.setEntitlement({pro: true, expires: t - 60e3, source: 'APP_STORE', renews: true});   // vanha välimuisti ilman hakuaikaa
    assert.equal(F.isPro(), true);
  }finally{ F._setPaywallForTest(false); F.setEntitlement(null); }
});
