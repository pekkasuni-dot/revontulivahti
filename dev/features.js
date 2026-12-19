/* ══════════════════════════════════════════════════════════════
   FEATURES (2026-10-28): ilmaisen ja Pro-version rajaus YHDESSÄ paikassa
   ──────────────────────────────────────────────────────────────
   Jokainen rajattava ominaisuus on rekisterissä FEATURES (taso free|pro,
   tila live|planned|fieldtest) ja määrärajat LIMITS (free/pro).
   Sovellus kysyy VAIN näiltä funktioilta: isPro(), canUse(id),
   canUseModel(malli), nightModel(malli), limit(id), canAddPlace(lista).
   ÄLÄ kirjoita "if pro" -ehtoja muualle.
   Jako: ARCHITECTURE.md päätös 45 (2026-11-11), tuotteet ja hinnat päätös 46 (PRODUCTS).

   MAKSUT (2026-11-23, päätös 68): PAYWALL_ENABLED = true = kauppaversiossa on maksumuuri.
   Maksumuuri on kuitenkin pois, kunnes index.html kutsuu enablePaywall() (vain kauppaversio ja
   RevenueCatin julkinen avain olemassa). Siihen asti isPro() = true ja kaikki auki (verkko, testit).
   RevenueCatin CustomerInfo -> entitlementFromCustomerInfo() -> setEntitlement({pro, source, expires}).
   iOS:n 7 päivän passi (uusiutumaton tilaus) EI ole oikeudessa 'pro': sen päättyminen lasketaan
   ostoajasta (PASS_DAYS), ks. MUISTIO-pro.md "Maksut RevenueCatilla".

   Lataus: selain <script src="features.js"> (globalThis.Features),
   Node require() (module.exports). Ei riippuvuuksia.
   ══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';

const PAYWALL_ENABLED = true;
// RevenueCatin oikeus (entitlement), jonka kaikki Pro-tuotteet avaavat.
const ENTITLEMENT_ID = 'pro';
const DAY_MS = 864e5;

// Ilmaisversion oletusmalli (sama kuin index.html DEFAULT_CLOUD_MODEL).
const FREE_MODELS = ['ecmwf'];
// Meteorologien ennuste (IL editoitu, 'edited') Tänä yönä -välilehdellä ja 7 vrk:n 1. yöllä myös ilmaisversiossa
// (päätökset 12 ja 45). Kartan malliksi se on Pro (modelsAll). Ks. nightModel().
const NIGHT_FREE_MODEL = 'edited';

/* Rekisteri. group = näkymä/osa (vain dokumentaatioksi ja Pro-ikkunan
   ryhmittelyyn), status: live = sovelluksessa nyt, planned = tuleva,
   fieldtest = kokeilussa (hälytysten kenttätesti). Perustelut MUISTIO-pro.md. */
const FEATURES = {
  // Kartta
  auroraMap:       {tier: 'free', status: 'live',    group: 'map'},   // OVATION-kenttä
  cloudsTotal:     {tier: 'free', status: 'live',    group: 'map'},   // kokonaispilvisyys
  cloudLayers:     {tier: 'pro',  status: 'live',    group: 'map'},   // ala-/keski-/yläpilvet
  fog:             {tier: 'pro',  status: 'live',    group: 'map'},   // sumu
  windSurface:     {tier: 'free', status: 'live',    group: 'map'},   // tuuli 10 m
  windLevels:      {tier: 'pro',  status: 'live',    group: 'map'},   // tuuli 1,5 / 5,5 / 9 km
  cameras:         {tier: 'free', status: 'live',    group: 'map'},   // kamerat + kaikki kamerat
  timeline:        {tier: 'free', status: 'live',    group: 'map'},   // aikajana 24 h
  satelliteClouds: {tier: 'pro',  status: 'live',    group: 'map'},   // pilvien satelliittikuva (Worker + R2 käytössä 30.10.)
  // Säämallit
  modelDefault:    {tier: 'free', status: 'live',    group: 'models'},   // ECMWF
  modelsAll:       {tier: 'pro',  status: 'live',    group: 'models'},   // kartan malliksi HARMONIE, ICON-EU, IL (editoitu), GFS (1.1, V11)
  modelEditedNight:{tier: 'free', status: 'live',    group: 'models'},   // Tänä yönä + 7 vrk 1. yö meteorologien ennusteella (päätös 12)
  modelCompare:    {tier: 'pro',  status: 'planned', group: 'models'},   // mallit rinnakkain
  // Infoikkuna
  nowTab:          {tier: 'free', status: 'live',    group: 'info'},
  tonight:         {tier: 'free', status: 'live',    group: 'info'},
  week:            {tier: 'free', status: 'live',    group: 'info'},
  spaceWeather:    {tier: 'free', status: 'live',    group: 'info'},   // Kp, Bz, aurinkotuuli + kaaviot
  tonightAllPlaces:{tier: 'pro',  status: 'planned', group: 'info'},   // Tänä yönä kaikille paikoille
  nearestClear:    {tier: 'pro',  status: 'planned', group: 'info'},   // lähin selkeä paikka
  // Paikat ja reitit
  places:          {tier: 'free', status: 'live',    group: 'places'},   // määrä: LIMITS.places
  directions:      {tier: 'free', status: 'live',    group: 'places'},
  placesBackup:    {tier: 'free', status: 'planned', group: 'places'},   // iCloud/Android-varmuuskopio
  placesShare:     {tier: 'pro',  status: 'planned', group: 'places'},   // jakolinkin LUONTI (esim. yritys -> työntekijät)
  placesImport:    {tier: 'free', status: 'planned', group: 'places'},   // paikkojen TUONTI linkistä (vastaanottaja ei tarvitse Prota; tuodut EIVÄT kuulu LIMITS.places-rajaan)
  // Hälytykset
  // Revontulihälytykset (2026-11-02, päätös 30): Pro. Hälytyspaikat = oma sijainti + Omat paikat kytkimellä,
  // yläraja = LIMITS.places (ei omaa rajaa). Korvasi alertOwn (ilmainen) ja alertPlaces.
  alerts:          {tier: 'pro',  status: 'fieldtest', group: 'alerts'},   // Dev-testi käynnissä (päätös 36); live, kun FCM-hälytykset menevät kauppaversioon
  alertThresholds: {tier: 'pro',  status: 'fieldtest', group: 'alerts'},   // päätös 56: herkkyys Herkkä/Normaali/Varma (Nyt, Bz), sama rajaus kuin alerts
  alertQuiet:      {tier: 'pro',  status: 'planned', group: 'alerts'},   // hiljaiset tunnit (päätös 45: Pro, ilmaista hälytystä ei ole)
  // Muut tulevat
  widgets:         {tier: 'pro',  status: 'planned', group: 'other'},   // kotinäytön widget
  // Aurora Atlas Guide (päätökset 108 ja 149, ARCHITECTURE.md §9): taso 'guide' sisältää Pron. Vaihe 1 vain Dev-versiossa
  // (Guide-tila (testi)); kaupoissa ei vielä Guide-tuotetta, joten kauppaversiossa nämä ovat aina kiinni (isGuide()).
  guideAnalysis:   {tier: 'guide', status: 'fieldtest', group: 'guide'},   // parhaat paikat -analyysi (§9.2–9.5, §9.9–9.10; päätös 150)
  visibilityTool:  {tier: 'guide', status: 'fieldtest', group: 'guide'},   // näkyvyystyökalu: näkymä pohjoiseen (§9.11)
  basemapAerial:   {tier: 'guide', status: 'fieldtest', group: 'guide'},   // MML:n ilmakuva pohjakartaksi (§9.11)
};

// Määrärajat. pro = tekninen yläraja (ei myyntirajaa).
const LIMITS = {
  places:      {free: 2, pro: 50},   // vain itse tallennetut; linkistä tuodut eivät kuulu rajaan (päätös 45)
};

/* Pro-tuotteet (päätös 46, 2026-11-11; kauppojen tunnukset 2026-11-23, päätös 68). Kaikki avaavat saman Pro-oikeuden.
   EI hintoja: hinnat tulevat aina kaupasta (RevenueCat, paikallinen valuutta). Dev-version testiostolla on omat
   testihinnat index.html:ssä (DEV_TEST_PRICES).
   renews false = 7 päivän passi (Apple non-renewing subscription, Google prepaid plan).
   ios = App Store Connectin tuotetunnus, android = Google Playn tilaus:perussuunnitelma (RevenueCatin muoto),
   pkg = RevenueCatin tarjouksen 'default' paketti. Tunnukset: toimeksianto "RevenueCat-maksut" (Pekka 23.11.). */
const PASS_DAYS = 7;
/* V5 (Julkaisutarkastus 3, Toimeksianto 6, 3.12.2026): uusiutuvan tilauksen jakson vaihde. Tallennettu päättymisaika on
   KULUVAN jakson loppu; uusi jakso tulee kaupasta vasta, kun RevenueCatilta haetaan tuore tila. Siihen asti uusiutuva
   tilaus (willRenew, ei peruttu, ei maksuongelmaa) pysyy Prona:
   - RENEW_GRACE_STALE_MS 72 h, kun viimeisin tieto on haettu ENNEN jakson loppua (ei voi tietää uusiutumisesta:
     sovellus palaa etualalle, ilman verkkoa, SDK:n vanha välimuisti);
   - RENEW_GRACE_FRESH_MS 1 h, kun tieto on haettu jakson lopun jälkeen ja kauppa ei vielä näytä uutta jaksoa
     (Google Play uusii vasta päättymishetkellä, RevenueCat saa tiedon viiveellä).
   Peruttu tilaus (willRenew false / unsubscribeDetectedAt) ja passit päättyvät tasan päättymisaikana. */
const RENEW_GRACE_STALE_MS = 72 * 3600e3, RENEW_GRACE_FRESH_MS = 3600e3;
const PRODUCTS = [
  {id: 'pro_pass_7d', period: 'pass7d', renews: false, days: PASS_DAYS,
    ios: 'fi.suni.auroraweather.pro.pass7', android: 'pro:pass-7d', pkg: '$rc_weekly'},
  {id: 'pro_6m',      period: 'm6',     renews: true,
    ios: 'fi.suni.auroraweather.pro.6m',    android: 'pro:p6m',     pkg: '$rc_six_month'},
  {id: 'pro_1y',      period: 'y1',     renews: true,
    ios: 'fi.suni.auroraweather.pro.1y',    android: 'pro:p1y',     pkg: '$rc_annual'},
];
// Passin tunnukset, joilla ostoaika luetaan nonSubscriptionTransactionsista (iOS; testikaupassa sisäinen tunnus).
const PASS_IDS = PRODUCTS.filter(p => !p.renews).flatMap(p => [p.ios, p.id]);

let entitlement = {pro: false, source: null, expires: null, renews: false, checked: null, guide: false};
let paywall = false;   // enablePaywall() kytkee päälle (vain kun PAYWALL_ENABLED)

/* Testitila (2026-10-28, VAIN testaukseen: ?debug tai TestFlight-käännös, ks. index.html PRO_TEST_UI):
   'open' = normaali (maksut pois -> kaikki auki), 'free' = ilmaisversio lukituksineen,
   'pro' = Pro. Ei vaikuta tavallisiin käyttäjiin: index.html asettaa tilan vain testinäkymässä.
   'guide' (2026-12-03, päätös 149) = Guide-taso (sisältää Pron); asetetaan vain Dev-version kytkimellä "Guide-tila (testi)". */
const TEST_MODES = ['open', 'free', 'pro', 'guide'];
let testMode = 'open';
function setTestMode(m){ testMode = TEST_MODES.includes(m) ? m : 'open'; return testMode; }
function getTestMode(){ return testMode; }

function isPro(){
  if(testMode === 'free') return false;
  if(testMode === 'pro' || testMode === 'guide') return true;
  return !paywall || entActive();
}
/* Guide-taso (päätös 149). EI koskaan auki oletuksena: 'open' (maksut pois) ei avaa Guidea, koska kaupoissa ei ole
   vielä Guide-tuotetta eikä oikeutta. Auki vain testitilassa 'guide' (Dev) tai myöhemmin oikeudella entitlement.guide
   (RevenueCat, kun tuote on olemassa; setEntitlement lukee kentän jo nyt). Guide sisältää Pron (isPro() tosi). */
function isGuide(){
  if(testMode === 'guide') return true;
  if(testMode === 'free' || testMode === 'pro') return false;
  return paywall && entitlement.guide === true && entActive();
}
// Nykyhetki = laitteen kello, mutta ei koskaan aiempi kuin palvelimen aika viimeisimmässä CustomerInfossa
// (entitlement.serverTime): kellon siirto taaksepäin ei pidennä passia tai tilausta.
function entActive(now = Date.now()){
  const t = Math.max(now, entitlement.serverTime || 0);
  return entitlement.pro === true && (entitlement.expires == null || entitlement.expires > t || t < renewGraceEnd(entitlement));
}
// Uusiutuvan tilauksen odotuksen loppu (V5): 0 = ei odotusta (passi, peruttu tilaus, ei päättymisaikaa).
// e.checked = milloin tieto haettiin (palvelimen aika tai haun hetki); puuttuu -> tieto vanha (odotus 72 h).
function renewGraceEnd(e){
  if(!e || !e.renews || !(e.expires > 0)) return 0;
  const fresh = e.checked != null && e.checked >= e.expires;
  return e.expires + (fresh ? RENEW_GRACE_FRESH_MS : RENEW_GRACE_STALE_MS);
}
// Oikeuden viimeinen voimassaolohetki (odotus mukaan lukien) ja kuluvan jakson loppu: ajastimet (index.html proTimerSet).
function entTimes(){
  return {expires: entitlement.expires, end: entitlement.expires == null ? null : Math.max(entitlement.expires, renewGraceEnd(entitlement)),
    renews: entitlement.renews};
}
// Kauppaversio: maksumuuri päälle (index.html, kun RevenueCat on käytössä). Palauttaa tilan.
function enablePaywall(){ paywall = PAYWALL_ENABLED; return paywall; }
function paywallOn(){ return paywall; }
// VAIN testeille: maksumuurin tila ilman tiedoston muokkausta.
function _setPaywallForTest(on){ paywall = !!on; }
// Onko käyttäjällä Pro-TILAUS (ei pelkkä "kaikki auki" maksujen ollessa pois): yläreunan Pro-kyltti.
function hasProSubscription(){
  if(testMode === 'pro' || testMode === 'guide') return true;
  if(testMode === 'free') return false;
  return paywall && entActive();
}
function tierOf(id){
  const f = FEATURES[id];
  return f ? f.tier : null;
}
// Tuntematon tunniste = auki (virhe ei saa lukita käyttäjää ulos), varoitus konsoliin.
function canUse(id){
  const f = FEATURES[id];
  if(!f){
    if(typeof console !== 'undefined') console.warn('Features: tuntematon ominaisuus', id);
    return true;
  }
  if(f.tier === 'guide') return isGuide();
  return f.tier === 'free' || isPro();
}
function modelFeature(modelId){
  return FREE_MODELS.includes(modelId) ? 'modelDefault' : 'modelsAll';
}
function canUseModel(modelId){ return canUse(modelFeature(modelId)); }
// Tänä yönä -välilehden ja 7 vrk:n 1. yön pilvimalli. Pro (ja maksut pois): sama kuin kartan malli.
// Ilmainen: meteorologien ennuste (päätös 12), vaikka kartan malli on ECMWF. Sovellus käyttää kartan mallia
// varana, jos meteorologien ennuste ei kata pistettä tai tuntia.
// Versio 1.1 (päätös 120 kohta 4, toteutettu 18.12.2026): ilmaisversiossa sama malli kaikkialla (kartta = ECMWF), ei IL:ää
// Tänä yönä -välilehdellä -> aina kartan malli. NIGHT_FREE_MODEL ja modelEditedNight jäävät vain vanhojen viittausten takia.
function nightModel(mapModel){
  return mapModel;
}
// Omat paikat: rajaan lasketaan vain itse tallennetut (tuodut, source 'import', eivät kuulu rajaan).
// Yli rajan olevat säilyvät (Pron päättyessä); uutta ei voi lisätä ennen kuin laskettuja on alle rajan.
function placesCounted(list){
  return (list || []).filter(p => !(p && p.source === 'import')).length;
}
function canAddPlace(list){ return placesCounted(list) < limit('places'); }
// Ostonäkymän etuluettelo: Pro-ominaisuudet, jotka ovat sovelluksessa nyt (status live tai fieldtest);
// hälytykset ensimmäisenä. planned (esim. alertQuiet, alertThresholds) ei näy.
const BENEFITS_FIRST = ['alerts'];
// Päätös 56: herkkyys on osa hälytyksiä (oma rivi vain rajausta varten), ei erillistä etua ostonäkymään.
const BENEFITS_SKIP = ['alertThresholds'];
function proBenefits(){
  const ids = list({tier: 'pro'}).filter(f => (f.status === 'live' || f.status === 'fieldtest') && !BENEFITS_SKIP.includes(f.id)).map(f => f.id);
  return [...BENEFITS_FIRST.filter(id => ids.includes(id)), ...ids.filter(id => !BENEFITS_FIRST.includes(id))];
}
function limit(id){
  const l = LIMITS[id];
  if(!l) return Infinity;
  return isPro() ? l.pro : l.free;
}
// RevenueCat (index.html) asettaa tilan; ilman maksumuuria (enablePaywall) ei vaikutusta.
// expires = päättymisaika ms (null = ei päättymisaikaa tiedossa, voimassa kunnes uusi tieto tulee).
function setEntitlement(e){
  const x = e && Number(e.expires);
  const st = e && Number(e.serverTime);
  const ck = e && Number(e.checked);
  entitlement = {pro: !!(e && e.pro), source: (e && e.source) || null, expires: x > 0 ? x : null,
    product: (e && e.product) || null, serverTime: st > 0 ? st : null, guide: !!(e && e.pro && e.guide),
    renews: !!(e && e.renews) && (e.source !== 'pass'), checked: ck > 0 ? ck : null};
  return isPro();
}
function getEntitlement(){ return {...entitlement, active: entActive()}; }

/* RevenueCatin CustomerInfo -> oikeus. Puhdas funktio (testit tests/features.test.mjs).
   1) Oikeus 'pro' aktiivinen (uusiutuvat tilaukset; Googlen passi = prepaid, kauppa päättää sen) -> Pro, expires =
      expirationDateMillis. Jos oikeuden tuote on iOS:n passi (väärin liitetty, ei päättymisaikaa), sitä EI hyväksytä
      sellaisenaan vaan päättyminen lasketaan ostoajasta kuten kohdassa 2.
   2) iOS:n passi: nonSubscriptionTransactions, tuote PASS_IDS -> PASS_DAYS vrk ostoajasta. Päätös 90 (2026-11-25):
      uusi passi jatkuu edellisen päättymisestä, jos edellinen oli vielä voimassa ostohetkellä (ostot aikajärjestyksessä,
      alku = max(ostoaika, edellisen päättyminen)) -> kaksi peräkkäistä passia = 14 vrk.
   Kun molemmat voimassa, myöhäisempi päättyminen voittaa (null = ei päättymisaikaa = voittaa aina).
   Nykyhetki (päätös 90): palvelimen aika CustomerInfon requestDate(Millis), jos se on saatavilla, mutta ei koskaan
   laitteen kelloa aiempi (välimuistista tullut vanha requestDate ei pidennä passia); muuten laitteen kello.
   deviceNow = laitteen kello (testit antavat sen). Tulos: serverTime = palvelimen aika (vain jos tiedossa). */
function ciServerTime(ci){
  if(!ci) return null;
  const m = ci.requestDateMillis != null ? Number(ci.requestDateMillis) : (ci.requestDate ? Date.parse(ci.requestDate) : NaN);
  return m > 0 ? m : null;
}
// Uusiutuuko tilaus: willRenew, ei peruttu, ei maksuongelmaa, tuote ei ole passi (Googlen prepaid / iOS-passi).
function entRenews(e){
  if(!e || e.willRenew !== true) return false;
  if(e.unsubscribeDetectedAtMillis != null || e.unsubscribeDetectedAt) return false;
  if(e.billingIssueDetectedAtMillis != null || e.billingIssueDetectedAt) return false;
  const p = productOf(e.productIdentifier, e.productPlanIdentifier);
  return !(p && !p.renews) && !PASS_IDS.includes(e.productIdentifier);
}
function entitlementFromCustomerInfo(ci, deviceNow = Date.now()){
  const none = {pro: false, source: null, expires: null, product: null};
  if(!ci || typeof ci !== 'object') return none;
  const server = ciServerTime(ci);
  const now = server != null ? Math.max(server, deviceNow) : deviceNow;
  const withServer = r => server != null ? {...r, serverTime: server} : r;
  const ents = ci.entitlements || {};
  let e = (ents.active || {})[ENTITLEMENT_ID] || null;
  if(!e && ents.all && ents.all[ENTITLEMENT_ID] && ents.all[ENTITLEMENT_ID].isActive) e = ents.all[ENTITLEMENT_ID];
  // V5: jakson vaihteessa SDK voi antaa uusiutuvan tilauksen jo "ei aktiivisena" (vanha tieto) -> luetaan myös all-listasta.
  const eAll = (ents.all || {})[ENTITLEMENT_ID] || null;
  if(!e && eAll && entRenews(eAll)) e = eAll;
  const cands = [];
  if(e && !(PASS_IDS.includes(e.productIdentifier) && e.expirationDate == null && e.expirationDateMillis == null)){
    const ms = e.expirationDateMillis != null ? Number(e.expirationDateMillis)
      : (e.expirationDate ? Date.parse(e.expirationDate) : null);
    const c = {expires: ms > 0 ? ms : null, source: e.store || 'revenuecat', product: e.productIdentifier || null};
    if(entRenews(e)) Object.assign(c, {renews: true, checked: server != null ? server : deviceNow});
    if(e.isActive !== false && (ms == null || !(ms > 0) || ms > now)) cands.push(c);
    else if(c.renews && ms > 0 && now < renewGraceEnd(c)) cands.push(c);   // V5: uusiutuu, uutta jaksoa ei vielä tiedetä
  }
  const passes = [];
  for(const tx of ci.nonSubscriptionTransactions || []){
    if(!tx || !PASS_IDS.includes(tx.productIdentifier)) continue;
    const at = tx.purchaseDateMillis != null ? Number(tx.purchaseDateMillis) : Date.parse(tx.purchaseDate);
    if(at > 0) passes.push({at, product: tx.productIdentifier});
  }
  passes.sort((a, b) => a.at - b.at);
  let end = 0, last = null;
  for(const p of passes){ end = Math.max(p.at, end) + PASS_DAYS * DAY_MS; last = p.product; }
  if(end > now) cands.push({expires: end, source: 'pass', product: last});
  if(!cands.length) return withServer(none);
  cands.sort((a, b) => (b.expires == null ? Infinity : b.expires) - (a.expires == null ? Infinity : a.expires));
  return withServer({pro: true, ...cands[0]});
}

/* Aurora Atlas Pro -näkymä (päätös 95, 2026-11-26): mitä käyttäjällä on, CustomerInfosta (ei omaa tallennusta).
   Puhdas funktio (testit tests/features.test.mjs). Tulos:
   {pro, kind: 'pass' | 'sub' | null, product: PRODUCTSin id | null, purchased: ms | null, expires: ms | null,
    willRenew: bool, sku: Google Playn tilaustunnus (Hallitse tilausta -linkki) | null, store: kauppa | null}.
   kind 'pass' = 7 päivän passi (iOS nonSubscriptionTransactions tai Googlen prepaid), 'sub' = uusiutuva tilaus.
   willRenew: tilaus uusiutuu (RevenueCat willRenew eikä peruttu, unsubscribeDetectedAt); passilla aina false.
   items (päätös 98, 27.11.2026): jokainen voimassa oleva osto omana ryhmänään Pro-näkymässä {product, purchased, expires,
   renews, willRenew}; tilaus ensin, sitten passi (iOS-passiketju yhtenä: viimeisin ostoaika, ketjun päättyminen).
   Tuotetunnus: iOS = App Store -tunnus, Android = "tilaus:perussuunnitelma" tai tilaus + productPlanIdentifier. */
function productOf(id, plan){
  if(!id) return null;
  const full = plan && !String(id).includes(':') ? id + ':' + plan : String(id);
  return PRODUCTS.find(p => p.ios === id || p.id === id || p.android === full || p.android === id) || null;
}
function proStatusFromCustomerInfo(ci, deviceNow = Date.now()){
  const off = {pro: false, kind: null, product: null, purchased: null, expires: null, willRenew: false, sku: null, store: null, passUntil: null, items: []};
  const e = entitlementFromCustomerInfo(ci, deviceNow);
  if(!e.pro) return off;
  const server = ciServerTime(ci), now = server != null ? Math.max(server, deviceNow) : deviceNow;
  const ents = (ci && ci.entitlements) || {};
  const ent = (ents.active || {})[ENTITLEMENT_ID] || (ents.all || {})[ENTITLEMENT_ID] || null;
  const ms = (m, iso) => { const v = m != null ? Number(m) : (iso ? Date.parse(iso) : NaN); return v > 0 ? v : null; };
  // iOS-passit (nonSubscriptionTransactions): ketjun päättyminen (päätös 90) ja viimeisin ostoaika.
  let passEnd = 0, passAt = null;
  const passes = [];
  for(const tx of (ci && ci.nonSubscriptionTransactions) || []){
    if(!tx || !PASS_IDS.includes(tx.productIdentifier)) continue;
    const v = ms(tx.purchaseDateMillis, tx.purchaseDate); if(v) passes.push(v);
  }
  passes.sort((a, b) => a - b);
  for(const at of passes){ passEnd = Math.max(at, passEnd) + PASS_DAYS * DAY_MS; passAt = at; }
  const passUntil = passEnd > now ? passEnd : null;
  // Voimassa oleva uusiutuva tilaus näytetään AINA ensisijaisesti (26.11.2026: passi + 6 kk ostettuna peräkkäin näytti
  // vain passin, koska TestFlightin nopeutettu tilaus päättyi passia aiemmin). Passin päivät omalla rivillään (passUntil).
  const inGrace = !!(e.renews && ent && e.product === (ent.productIdentifier || null));   // V5: jakson vaihde
  if(ent && (ent.isActive !== false || inGrace)){
    const p = productOf(ent.productIdentifier, ent.productPlanIdentifier);
    const x = ms(ent.expirationDateMillis, ent.expirationDate);
    const live = x == null || x > now || inGrace;
    const renews = p ? p.renews : !!ent.willRenew;
    if(live && renews){
      const cancelled = ent.unsubscribeDetectedAtMillis != null || !!ent.unsubscribeDetectedAt;
      const store = ent.store || null;
      const sku = /PLAY/i.test(String(store || '')) ? String(ent.productIdentifier || '').split(':')[0] || null : null;
      const sub = {product: p ? p.id : null, purchased: ms(ent.latestPurchaseDateMillis, ent.latestPurchaseDate), expires: x,
        renews: true, willRenew: !!ent.willRenew && !cancelled};
      const items = [sub];
      if(passUntil) items.push({product: 'pro_pass_7d', purchased: passAt, expires: passUntil, renews: false, willRenew: false});
      return {...off, pro: true, kind: 'sub', product: sub.product, purchased: sub.purchased,
        expires: x, willRenew: sub.willRenew, sku, store, passUntil, items};
    }
    if(live && !passUntil && e.source !== 'pass'){   // Googlen passi (prepaid) oikeudesta
      const it = {product: p ? p.id : 'pro_pass_7d', purchased: ms(ent.latestPurchaseDateMillis, ent.latestPurchaseDate), expires: x,
        renews: false, willRenew: false};
      return {...off, pro: true, kind: 'pass', product: it.product, purchased: it.purchased, expires: x, store: ent.store || null, items: [it]};
    }
  }
  return {...off, pro: true, kind: 'pass', product: 'pro_pass_7d', purchased: passAt, expires: e.expires, store: 'APP_STORE',
    items: [{product: 'pro_pass_7d', purchased: passAt, expires: e.expires, renews: false, willRenew: false}]};
}

// Tarjouksen paketit -> tuotteet. Ensin kaupan tuotetunnus (ios / android), sitten paketin tunnus (pkg) ja
// sisäinen tunnus (testikauppa). Palauttaa {tuotteen id: paketti}. Puuttuva tuote jää pois (ei näytetä).
function matchPackages(offering, platform){
  const out = {}, pkgs = (offering && offering.availablePackages) || [];
  for(const p of PRODUCTS){
    const sid = platform === 'android' ? p.android : p.ios;
    const hit = pkgs.find(k => k && k.product && (k.product.identifier === sid || k.product.identifier === p.id))
      || pkgs.find(k => k && k.identifier === p.pkg);
    if(hit) out[p.id] = hit;
  }
  return out;
}

// Ostovirheen laji (RevenueCatin PURCHASES_ERROR_CODE): cancelled (1) ei näytä virhettä, pending (20) = odottaa
// hyväksyntää (esim. lapsen ostopyyntö), network (10, 35), already (6), store (2, 3, 5, 15, 16), other.
function purchaseErrorKind(err){
  if(!err) return 'other';
  const c = String(err.code != null ? err.code : (err.data && err.data.code) != null ? err.data.code : '');
  if(err.userCancelled === true || c === '1') return 'cancelled';
  if(c === '20') return 'pending';
  if(c === '10' || c === '35') return 'network';
  if(c === '6') return 'already';
  if(['2', '3', '5', '15', '16'].includes(c)) return 'store';
  return 'other';
}
function list(filter = {}){
  return Object.entries(FEATURES)
    .filter(([, f]) => (!filter.tier || f.tier === filter.tier) && (!filter.status || f.status === filter.status))
    .map(([id, f]) => ({id, ...f}));
}

root.Features = {
  PAYWALL_ENABLED, ENTITLEMENT_ID, PASS_DAYS, PASS_IDS, ciServerTime, enablePaywall, paywallOn, getEntitlement,
  entitlementFromCustomerInfo, proStatusFromCustomerInfo, productOf, matchPackages, purchaseErrorKind, FREE_MODELS, NIGHT_FREE_MODEL, FEATURES, LIMITS, PRODUCTS, TEST_MODES, setTestMode, getTestMode,
  isPro, isGuide, hasProSubscription, tierOf, canUse, modelFeature, canUseModel, nightModel, limit, placesCounted, canAddPlace,
  proBenefits, setEntitlement, entTimes, renewGraceEnd, RENEW_GRACE_STALE_MS, RENEW_GRACE_FRESH_MS, list, _setPaywallForTest,
};
if(typeof module !== 'undefined' && module.exports) module.exports = root.Features;
})(typeof globalThis !== 'undefined' ? globalThis : this);
