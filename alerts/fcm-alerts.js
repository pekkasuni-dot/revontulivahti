/* ══════════════════════════════════════════════════════════════
   Revontulihälytykset ruututasolla, vaihe 2 = Aurora Dev -testi (päätökset 34 ja 36, 7.11.2026)
   ──────────────────────────────────────────────────────────────
   Palvelin arvioi jokaisen sijaintiruudun (0,5° × 1°, aurora-core.js ALERT_CELL) alueella REGION ja lähettää
   hälytyksen ruudun FCM-aiheisiin (al2_<fi|en|zh|es|fr>_<i>_<j>_<now|bz>_<h|n|v>). Palvelin ei tiedä käyttäjiä eikä koordinaatteja.
   Tyypit (Nyt-raja FCM_ALERT_CFG.nowMin = 12 %, päätös 51; pilvisääntö goodMin = VIS_CLASSES.good = 40):
   - now:     nykyhetken näkyvyys-% = OVATION × läpäisy(pilvisyys) × pimeys.
   - coming:  Bz laukaisee tarkistuksen (siirtymä: Bz-ehto ei voimassa edellisellä ajolla -> voimassa; ehto:
              Bz:n 10 min keskiarvo <= −1,2 nT ja etelässä >= 15 min (päätös 52; ennen −5 nT, 20 min, Bt >= 6 nT). Niin kauan kuin ehto pysyy
              voimassa, hälytys lähtee, kun pilvisääntö täyttyy 30–60 min eteenpäin (paras hetkistä +30/+45/+60 min;
              päätös 49, ennen näkyvyys-% >= 40 %). Bz ei ole prosentti eikä kerroin. Ei lähde samassa ajossa kuin Nyt eikä
              60 min sisällä mistään saman ruudun ilmoituksesta (päätös 117); Nyt-lähetys kuluttaa Bz-aseistuksen luokilta <= lähetetty.
   - Tänä yönä -hälytys POISTETTU (päätös 42, 11.11.2026); Tänä yönä -välilehti sovelluksessa säilyy.
   PÄÄTÖS 49 (12.11.2026): kolme ehtoa, mikä tahansa riittää (yksi ilmoitus; tiheysrajat ks. päätös 117 alla):
   1. Nyt (trig 'now', tyyppi now): näkyvyys-% >= nowMin (12 %, päätös 51; ennen 40) mallisäännöllä.
   2. Bz (trig 'bz', tyyppi coming): Bz-laukaisin (päätös 52: −1,2 nT, 15 min, ei Bt), siirtymästä; ehtona pimeys +
      pilvisääntö (mallin läpäisykerroin × 100 >= 40, mallisääntö) +30..+60 min, EI enää näkyvyys-% >= 40.
      Päätös 57: lisäksi OVATION ruudussa >= coming.ovationMin; alle rajan siirtymä jää odottamaan.
      Päätös 116 (2.12.2026): raja luokittain (Herkkä 8 %, Normaali 15 %, Varma 26 %; ennen yksi arvo 5 %). Luokka täyttyy,
      kun Bz-luokka on vähintään se JA OVATION >= luokan raja; hälytys lähtee tiukimpaan täyttyneeseen aseistettuun luokkaan.
   3. Kp-hälytys POISTETTU päätöksellä 52 (15.11.2026); Kp nyt vain diagnostiikkaan. Vanhat trig 'kp' -rivit lokissa säilyvät.
   Bz-ilmoituksen luku = näkyvyys-% (OVATION × läpäisy × pimeys, mallisäännön arvo) kuten Nyt -> voi olla alle 40 %.
   Päätös 42: Nyt ja Tulossa lähettävät SAMAN ilmoituksen (alertTexts); tyyppi kulkee datassa vain palautetta varten.
   PÄÄTÖS 56 (15.11.2026): herkkyysluokat h/n/v (aurora-core.js ALERT_SENS). Hälytys lähtee vain TIUKIMMAN ylittyneen
   luokan aiheeseen (al2_<kieli>_<i>_<j>_<now|bz>_<h|n|v>); puhelin tilaa oman luokkansa ja tiukemmat. Tiheysraja
   ruutu × luokka (tila s.lv = {h, n, v: viimeisin lähetys}): lähetys estetään, jos sama tai tiukempi luokka lähti
   minGapH (2 h) sisällä; voimistuminen h -> n -> v sallitaan. Bz-siirtymä luokittain (s.coming[l] = {on, armed}).
   Tulossa vain Bz-siirtymästä (armed nollautuu lähetyksessä luokille <= lähetetty luokka).
   PÄÄTÖS 117 (2.12.2026, täydentää päätöstä 56): (a) vähintään anyGapMin (60 min) kaikkien saman ruudun ilmoitusten välillä
   luokasta ja tyypistä riippumatta (voimistuminen h -> n -> v aikaisintaan tunnin päästä); (b) saman tai tiukemman luokan
   2 h raja SAMAN TYYPIN sisällä (tila s.lt = {now: {h, n, v}, bz: {h, n, v}}) -> Nyt saa lähteä 60 min Bz-hälytyksen jälkeen;
   (c) yökatto: enintään nightMax (4) Herkkä- ja Normaali-tason ilmoitusta ruutua kohti yössä (s.nc, nollautuu yön vaihtuessa).
   Katto lasketaan ruudun h- ja n-lähetyksistä yhteensä (Herkkä-tilaaja saa molemmat aiheet). Varma-tason lähetys (Nyt ja Bz)
   EI kuulu kattoon: sitä ei lasketa eikä katto estä sitä (Pekan päätös 2.12.2026: simulaatiossa katto esti 19 Varma-ilmoitusta
   77:stä); 60 min väli ja saman tyypin 2 h raja koskevat sitä kuten muitakin. nightMax on luokittain (luokka ilman arvoa =
   ei kattoa). Estetty Bz-lähetys ei kuluta siirtymää.
   PÄÄTÖS 118 (2.12.2026): Bz-tila (s.coming) nollataan yön vaihtuessa (on = false): aamun Bz etelässä ei jää voimaan
   päivän yli (päivällä ei ajoja -> illan Bz ei ollut siirtymä eikä hälytys lähtenyt). Uuden yön ensimmäisessä ajossa
   etelässä oleva Bz on siirtymä. Nyt-hälytys vaatii vähintään minModels (2) saatavilla olevaa mallia.
   Mallit: vähintään puolet saatavilla olevista (pyöristys ylös) ylittää rajan mallikohtaisella näkyvyys-%:lla; saatavilla vähintään 2.
   Puuttuva malli ei ole nolla (ei lasketa saatavilla oleviin). Nyt: 4 mallia (HARMONIE, ICON-EU, ECMWF, IL editoitu,
   päätös 48, 12.11.2026) -> 2/4 riittää; IL:n alueen ulkopuolella (länsi, < 4 °E) tai IL vanha (> 6 h) 3 mallia ja 2/3.
   Bz ja Kp: samat 4 mallia (päätös 49 täsmennys). IL-erot lokiin (ilDiff) ennustevertailua varten.
   Ruudun pilvisyys = hilapisteiden 25. persentiili (selkeämpi osa). Yö = klo 15–07 paikallista (tunnisteen yö).
   now ja coming vain pimeäaikana (aurinko alle −6° ruudun keskipisteessä).
   Hälytyksen report (päätös 42): sääraportin arvot ilmoituksen dataan (näkyvyys-%, arvioitu aika, pilvisyys,
   mallit ok/avail, Bz, Bt, Kp); sovellus näyttää ne napautuksesta.
   Ilmoituksen luku = suurin arvo, jonka vähintään vaadittu määrä malleja saavuttaa.
   Puhtaita funktioita (data argumentteina) -> testattavissa (tests/fcm-alerts.test.mjs). Ajo: scripts/alert-fcm.mjs.
   ══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';

const C0 = root.AuroraCore || (typeof require === 'function' ? require('../aurora-core.js') : null);

const FCM_ALERT_CFG = {
  goodMin: C0.VIS_CLASSES.good,       // 40: pilvisääntö (Bz/Kp, läpäisykerroin × 100) - EI Nyt-ehto (päätös 51)
  nowMin: C0.ALERT_SENS.now.h,        // päätös 51/56: Nyt-ehdon herkin raja (Herkkä 12 %) mallisäännöllä; luokat ALERT_SENS.now
  cloudQ: 0.25,                       // ruudun pilvisyys: 25. persentiili
  region: C0.ALERT_REGION,   // arvioitavat ruudut (HARMONIEn alue); sama vakio sovelluksessa (aurora-core.js)
  // Päätös 48: IL editoitu mukaan Nyt-hälytykseen; päätös 49 täsmennys 12.11.: samat 4 mallia Bz- ja Kp-ehdolle.
  models: {now: ['harmonie', 'icon_eu', 'ecmwf', 'edited']},
  minGapH: 2,                         // päätös 42/56/117: ruutu × tyyppi × luokka: ei lähetystä, jos saman tyypin sama tai tiukempi luokka lähti 2 h sisällä
  anyGapMin: 60,                      // päätös 117: vähintään 60 min kaikkien saman ruudun ilmoitusten välillä (luokka ja tyyppi vapaat)
  nightMax: {h: 4, n: 4},             // päätös 117: yökatto ruutua kohti; lähetys luokalla l estyy, kun yön h- ja n-lähetyksiä on jo nightMax[l]. Varma (v) ei arvoa = ei kattoa eikä lasketa
  minModels: 2,                       // päätös 118: Nyt vaatii vähintään 2 saatavilla olevaa mallia (sama kuin Bz, CLOUD_MIN_MODELS)
  maxAgeH: {harmonie: 9, icon_eu: 12, ecmwf: 20, edited: 6, gfs: 12},   // vanhempi ajo = malli ei saatavilla
  // GFS varjolaskenta (18.12.2026): GFS (1.1) VAIN lokiin diag.gfs. Ei vaikuta lähetyspäätökseen, tilaan eikä viestiin (kaupan
  // 1.0 ja 1.1 lukevat viestin). Tarkoitus: simuloida myöhemmin, kuinka usein 5 mallin sääntö (Nyt k/n, pilvien mediaani) olisi
  // muuttanut päätöksen nykyiseen 4 malliin verrattuna. GFS 4 ajoa / vrk, valmis ~ajo + 4-5 h -> raja 12 h.
  shadowModels: ['gfs'],
  // Päätös 52 (15.11.2026): Bz-ehto = 10 min liukuva keskiarvo <= bzMax JA Bz etelässä (< 0) yhtäjaksoisesti >= southMin;
  // Bt-ehto poistettu (Bt vain lokiin). Vanha ehto (päätös 49) lokiin vertailuun: coming.old.
  // Päätös 56: herkin Bz-raja = ALERT_SENS.bz.h (−1,0 nT, ennen −1,2), luokat ALERT_SENS.bz; etelä 15 min kaikille.
  // Päätös 57 (16.11.2026): ovationMin = OVATION-vähimmäisarvo (%) ruudussa Bz-hälytykselle. Päätös 116 (2.12.2026): luokittain
  // h 8 / n 15 / v 26 % (ennen 5 % kaikille). Arvot ovat palvelimen asetuksia, EIVÄT ALERT_SENSissä (ei näy sovelluksessa). Mittari
  // = ovationProbAt ruudun keskipisteessä ennen pilvi- ja pimeyskerrointa (sama luku kuin Nyt-ehdossa). Estetty ruutu odottaa
  // (siirtymä ei kulu) ja saa hälytyksen, kun OVATION nousee rajan yli Bz-ehdon ollessa voimassa. Ei koske Nyt-ehtoa.
  coming: {bzMax: C0.ALERT_SENS.bz.h, southMin: C0.ALERT_SENS.southMin, ovationMin: {h: 8, n: 15, v: 26}, leadMin: [30, 45, 60], repeatMin: 30,
    old: {bzMax: -5, southMin: 20, btMin: 6}},
  // Päätös 52: Kp-hälytys (päätös 49) POISTETTU; Kp nyt kirjataan vain diagnostiikkaan.
};
const TYPES = ['now', 'coming'];   // päätös 42: tonight poistettu

// Vaadittu mallimäärä: puolet saatavilla olevista, pyöristys ylös (1 -> 1, 2 -> 1, 3 -> 2, 4 -> 2).
const needModels = n => Math.ceil(n / 2);
// Mallikohtaiset arvot {malli: % | null} -> {ok, avail, need, value}. value = suurin luku, jonka vähintään
// need mallia saavuttaa (= need:nneksi suurin arvo).
function majority(vals, goodMin = FCM_ALERT_CFG.goodMin){
  const v = Object.values(vals).filter(x => x != null && Number.isFinite(x)).sort((a, b) => b - a);
  const avail = v.length, need = needModels(avail);
  if(!avail) return {ok: false, avail: 0, need: 0, value: null, count: 0};
  const count = v.filter(x => x >= goodMin).length, value = v[need - 1];
  return {ok: count >= need, avail, need, value, count};
}

// Arvioitavat ruudut (alueen ruudut keskipisteineen ja aikavyöhykkeineen).
function regionCells(C, region = FCM_ALERT_CFG.region){
  const cfg = C.ALERT_CELL, out = [];
  for(let lat = region.lat0; lat < region.lat1 - 1e-9; lat += cfg.dLat)
    for(let lon = region.lon0; lon < region.lon1 - 1e-9; lon += cfg.dLon){
      const c = C.alertCell(lat + cfg.dLat / 2, lon + cfg.dLon / 2);
      out.push({...c, tz: C.cellTimeZone(c.center.lat, c.center.lon), mlat: C.magLat(c.center.lat, c.center.lon)});
    }
  return out;
}

// Mallikohtainen näkyvyys-% ruudussa hetkellä t (OVATION p hetkeltä now; pilvet ja pimeys hetkeltä t).
function cellVis(C, grids, ptsOf, cell, p, t, models){
  const df = C.darknessFactor(C.sunAltitude(t, cell.center.lat, cell.center.lon));
  const out = {};
  for(const m of models){
    const g = grids[m];
    const cl = g ? C.cellCloudPct(g, ptsOf(m, cell), t, FCM_ALERT_CFG.cloudQ) : null;
    out[m] = cl == null || p == null ? null : C.visibilityIndex(p, C.cloudTransmit(cl), df);
  }
  return out;
}

// Mallikohtainen pilvisyys-% ruudussa hetkellä t (sääraporttia varten).
function cellClouds(C, grids, ptsOf, cell, t, models){
  const out = {};
  for(const m of models){ const g = grids[m]; out[m] = g ? C.cellCloudPct(g, ptsOf(m, cell), t, FCM_ALERT_CFG.cloudQ) : null; }
  return out;
}
const median = v => { const a = v.filter(x => x != null && Number.isFinite(x)).sort((x, y) => x - y); if(!a.length) return null;
  const k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
// Vanha tila (ennen päätöstä 42: s.sent {now, coming, tonight}, s.tonight) -> s.last = viimeisin Nyt/Tulossa-lähetys.
// Päätös 56: s.last (ruutu) -> s.lv.v: vanha al1-aihe tavoitti KAIKKI ruudun tilaajat kuten nyt Varma-aihe, joten se
// estää kaikki luokat 2 h (ei tuplailmoitusta siirtymässä). s.coming {on, armed} (raja −1,2 nT ~ Herkkä) -> s.coming.h;
// luokat n ja v alkavat tuntemattomasta (ei aseistusta ennen ensimmäistä siirtymää).
function migrateCell(s){
  if(s.sent){ const t = [s.last, s.sent.now, s.sent.coming].filter(Boolean).map(Date.parse).filter(Number.isFinite);
    if(t.length) s.last = new Date(Math.max(...t)).toISOString(); }
  delete s.sent; delete s.tonight;
  delete s.kpc;   // päätös 52: Kp-hälytyksen tila (päätös 49) pois
  if(s.last){ s.lv = s.lv || {};
    if(!s.lv.v || Date.parse(s.last) > Date.parse(s.lv.v)) s.lv.v = s.last; }
  delete s.last;
  // Päätös 117: s.lv (luokka, tyyppi tuntematon) -> s.lt molemmille tyypeille (vanha raja koski molempia) ja s.la = viimeisin.
  if(s.lv){
    s.lt = s.lt || {};
    for(const tp of ['now', 'bz']){ s.lt[tp] = s.lt[tp] || {};
      for(const [l, t] of Object.entries(s.lv)) if(t && !(Date.parse(s.lt[tp][l]) >= Date.parse(t))) s.lt[tp][l] = t; }
    const mx = Math.max(...Object.values(s.lv).map(Date.parse).filter(Number.isFinite), s.la ? Date.parse(s.la) : -Infinity);
    if(Number.isFinite(mx)) s.la = new Date(mx).toISOString();
    delete s.lv;
  }
  if(s.coming && ('on' in s.coming || 'armed' in s.coming)) s.coming = {h: {on: s.coming.on, armed: s.coming.armed || null}};
  return s;
}
// Luokittainen tiheysraja (päätökset 56 ja 117): lähetys luokalla lv estetään, jos samaan ruutuun on lähtenyt SAMAN TYYPIN
// (trig 'now' | 'bz') saman tai tiukemman luokan hälytys gapMs sisällä.
function levelQuiet(C, s, lv, trig, nowMs, gapMs){
  const m = s.lt && s.lt[trig];
  if(m) for(const l of C.ALERT_SENS.levels){
    if(!C.levelAtLeast(l, lv) || !m[l]) continue;
    if(nowMs - Date.parse(m[l]) < gapMs) return true;
  }
  return false;
}
// Päätös 117: miksi lähetys luokalla lv ja tyypillä trig ei saa lähteä nyt. '' = saa lähteä; 'cap' = yökatto täynnä,
// 'gap' = alle anyGapMin edellisestä ilmoituksesta (mikä tahansa luokka ja tyyppi), 'same' = saman tyypin sama tai tiukempi
// luokka alle minGapH sitten.
function sendBlock(C, s, lv, trig, nowMs, cfg = FCM_ALERT_CFG){
  if(cfg.nightMax[lv] != null && (s.nc || 0) >= cfg.nightMax[lv]) return 'cap';   // luokka ilman arvoa (Varma): ei kattoa
  if(s.la && nowMs - Date.parse(s.la) < cfg.anyGapMin * 60e3) return 'gap';
  if(levelQuiet(C, s, lv, trig, nowMs, cfg.minGapH * 3600e3)) return 'same';
  return '';
}
// Lähetys luokalla lv: kirjataan tyypin ja luokan aika, viimeisin lähetys ja yön laskuri; saman ruudun Bz-aseistus kuluu
// luokille <= lv (he saivat ilmoituksen).
function markSent(C, s, lv, trig, now, cfg = FCM_ALERT_CFG){
  const iso = now.toISOString();
  s.lt = s.lt || {}; s.lt[trig] = s.lt[trig] || {}; s.lt[trig][lv] = iso;
  s.la = iso; if(cfg.nightMax[lv] != null) s.nc = (s.nc || 0) + 1;   // yön laskuriin vain luokat, joilla on katto (ei Varma)
  for(const l of C.ALERT_SENS.levels) if(!C.levelAtLeast(l, lv) || l === lv) if(s.coming && s.coming[l]) s.coming[l].armed = null;
}
// Päätös 118: yön vaihtuessa Bz-tila pois päältä (aseistus alkaa uuden yön ensimmäisestä etelässä olevasta ajosta) ja
// yökaton laskuri nollaan.
function nightReset(C, s){
  s.coming = {}; for(const l of C.ALERT_SENS.levels) s.coming[l] = {on: false, armed: null};
  s.nc = 0;
}
// Päätös 116: tiukin luokka, jonka OVATION-raja täyttyy ('' = ei mitään).
function ovationLevel(C, p, cfg = FCM_ALERT_CFG){
  let out = ''; if(p != null) for(const l of C.ALERT_SENS.levels) if(p >= cfg.coming.ovationMin[l]) out = l; return out;
}
// Loki (päätös 118, vain diagnostiikka): aurinkotuulen nopeus v (km/s, uusin tuore), Bs = max(0, −Bz 10 min keskiarvo) nT,
// vbs = v × Bs / 1000 (mV/m, duskward-sähkökentän arvio) ja OVATIONin havaintoaika. Ei vaikuta hälytyksiin.
function swDiag(C, data, now){
  const stale = C.BZ.staleMin * 60e3, t = now.getTime(), r1 = x => Math.round(x * 10) / 10;
  let w = null; if(data.wind) for(let i = data.wind.length - 1; i >= 0; i--) if(data.wind[i].speed != null){ w = data.wind[i]; break; }
  const v = w && t - w.t <= stale ? Math.round(w.speed) : null;
  const hint = data.mag ? C.bzHint(data.mag, t) : null;
  const bs = hint && hint.fresh && hint.trend ? Math.max(0, -hint.trend.mean) : null;
  return {v, bs: bs == null ? null : r1(bs), vbs: v == null || bs == null ? null : Math.round(v * bs) / 1000,
    ovTime: data.ovation && data.ovation.time ? new Date(data.ovation.time).toISOString() : null};
}

const BZ_EPS = 1e-9;
// Tulossa-ehto (Bz-laukaisin). null = tuntematon (Bz ei tuore). Päätös 52: oma ehto (ei enää sovelluksen BZ.hint),
// 10 min liukuva Bz <= coming.bzMax ja etelässä yhtäjaksoisesti >= coming.southMin; Bt ei ehto. Ei riipu ruudusta.
function comingTrigger(C, data, cell, now, cfg = FCM_ALERT_CFG){
  const hint = C.bzHint(data.mag, now.getTime());
  if(!hint.trend || !hint.fresh) return null;
  const K = cfg.coming;
  // EPS: liukuluvun keskiarvo (esim. −1,1999999999999997) ei saa pudottaa tasan rajalla olevaa arvoa pois.
  return hint.trend.mean <= K.bzMax + BZ_EPS && hint.trend.southMin >= K.southMin;
}
// Bz-luokka (päätös 56): tiukin luokka, jonka raja 10 min keskiarvo alittaa, kun etelässä >= southMin. null = tuntematon
// (ei tuoretta Bz:aa), '' = ei mitään luokkaa.
function comingLevel(C, data, now, cfg = FCM_ALERT_CFG){
  const hint = C.bzHint(data.mag, now.getTime());
  if(!hint.trend || !hint.fresh) return null;
  if(!(hint.trend.southMin >= cfg.coming.southMin)) return '';
  return C.bzLevel(hint.trend.mean) || '';
}
// Vanha Bz-ehto (päätös 49: -5 nT, 20 min, Bt >= 6 nT) vain lokiin vertailuun. null = tuntematon.
function comingTriggerOld(C, data, now, cfg = FCM_ALERT_CFG){
  const hint = C.bzHint(data.mag, now.getTime());
  if(!hint.trend || !hint.fresh) return null;
  const bt = hint.btRow && now.getTime() - hint.btRow.t <= C.BZ.staleMin * 60e3 ? hint.btRow.bt : null;
  if(bt == null) return null;
  const O = cfg.coming.old;
  return hint.trend.mean <= O.bzMax + BZ_EPS && hint.trend.southMin >= O.southMin && bt >= O.btMin;
}
// Seurattavat ruudut (päätös 49 täsmennys): ajokohtaiset arvot lokiin, vaikka hälytystä ei lähde. Vain ruututunnisteet.
// Oulu 310_205, Rovaniemi (keskusta) 313_205, Kilpisjärvi 318_200, Utsjoki 319_207.
const WATCH_CELLS = ['310_205', '313_205', '318_200', '319_207'];
// Päätös 49: pilvisääntö Bz- ja Kp-ehdoille = Nyt-hälytyksen mallisääntö (majority, vähintään ceil(saatavilla/2) mallia),
// mallin arvona ruudun 25. persentiilin pilvisyyden läpäisykerroin × 100 (EI pyöristetä); raja sama goodMin (40).
// Kerroin = CLOUD_TRANSMIT-taulukon paloittain lineaarinen interpolointi välillä [30 %, 0,9] – [80 %, 0,1]:
// 0,9 − 0,016 × (pilvisyys − 30) >= 0,40  <=>  pilvisyys <= 61,25 %. Pimeys on oma ehtonsa.
function cellCloudFactor(C, grids, ptsOf, cell, t, models){
  const out = {}, cl = cellClouds(C, grids, ptsOf, cell, t, models);
  for(const m of models){ const f = C.cloudTransmit(cl[m]); out[m] = f == null ? null : f * 100; }
  return out;
}
// Päätös 74 (22.11.2026): Bz-hälytyksen pilvisääntö = mallikohtaisten pilvisyyksien (%) MEDIAANI (4 mallia: kahden
// keskimmäisen keskiarvo, 3: keskimmäinen, 2: keskiarvo), ehto läpäisykerroin(mediaani) × 100 >= goodMin (40) <=>
// mediaani <= 61,25 %. Alle 2 mallia -> ei läpäise. count = rajan alittavat mallit (vain lokiin ja raportin vanhaan kenttään).
// Korvaa päätöksen 49 säännön "vähintään puolet malleista" (majority). Nyt-ehto ei käytä tätä.
const CLOUD_MIN_MODELS = 2;
function cloudMedianRule(C, clouds, goodMin = FCM_ALERT_CFG.goodMin){
  const v = Object.values(clouds || {}).filter(x => x != null && Number.isFinite(x));
  const avail = v.length, value = median(v);
  const pass = x => C.cloudTransmit(x) * 100 >= goodMin;
  return {ok: avail >= CLOUD_MIN_MODELS && pass(value), avail, value, count: v.filter(pass).length};
}

// Yhden ajon arvio. data = {ovation, mag, kp, grids: {malli: hila}}, prev = tila (ruutu -> {...}).
// Palauttaa {alerts: [...], state, ilDiff: [...], diag}. alert.trig = 'now' | 'bz' | 'kp' (päätös 49).
// alerts: {type, cell, night, pct, ok, avail, kp: [lo, hi], best: [from, to]|null, models}.
function evaluateCells(C, data, cells, prev, now, cfg = FCM_ALERT_CFG){
  const st = JSON.parse(JSON.stringify(prev || {})), alerts = [];
  const ptsCache = new Map();
  // gAll = käytössä olevat mallit + varjomallit (GFS, vain loki). Päätöksiin menee AINA data.grids ja cfg.models.now.
  const gAll = {...(data.shadow || {}), ...data.grids};
  const ptsOf = (m, cell) => {
    const k = m + ':' + cell.key;
    if(!ptsCache.has(k)) ptsCache.set(k, C.cellGridPoints(gAll[m], cell));
    return ptsCache.get(k);
  };
  // Raportin ja lokin Kp (päätös 42): vain tuore oikea Kp (kpNowFresh, 22.11.2026), ei vanhaa mitattua jaksoa eikä oletusta.
  const kpNow = data.kp ? C.kpNowFresh(data.kp, now.getTime()) : null;
  const hint = data.mag ? C.bzHint(data.mag, now.getTime()) : null;
  const r1 = x => x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10;
  // Päätös 63 täydennys (20.11.2026): bzm = Bz:n 10 min liukuva keskiarvo (sama luku, jota Bz-ehto käyttää, bzTrend.mean);
  // raportti näyttää ja korostaa sen. bz (minuuttiarvo) jää dataan vanhojen versioiden takia.
  const sw = {bz: hint && hint.fresh && hint.magRow ? r1(hint.magRow.bz) : null,
    bzm: hint && hint.fresh && hint.trend ? r1(hint.trend.mean) : null,
    // 21.11.2026: Bz etelässä (min, 10 min keskiarvosta) KAIKKIIN hälytyksiin (ennen vain Bz-hälytykseen) -> raportissa aina sama rivi.
    south: hint && hint.fresh && hint.trend ? hint.trend.southMin : null,
    bt: hint && hint.btRow && now.getTime() - hint.btRow.t <= C.BZ.staleMin * 60e3 ? r1(hint.btRow.bt) : null,
    kp: kpNow ? r1(kpNow.kp) : null};
  // Sääraportti: arvot lähetyshetkeltä, pilvisyys = saatavilla olevien mallien mediaani hetkellä at.
  // 21.12.2026 (päätös 177): pcc = sama mallisäännön arvo kalibroidulla OVATION-%:lla (AuroraCore.calNow, kuten sovelluksen
  // 1.1 Nyt-välilehti). VAIN raporttiin: lähetys, luokat ja r_pct ennallaan (kaupan 1.0 näyttää r_pct:n).
  const report = (cell, mj, at, models, trig, pcc) => ({pct: mj.value, pcc: pcc == null ? null : pcc, at: at.toISOString(), trig,
    cloud: (v => v == null ? null : Math.round(v))(median(Object.values(cellClouds(C, data.grids, ptsOf, cell, at, models)))),
    ok: mj.count, avail: mj.avail, ...sw});
  // Päätös 49: Bz- ja Kp-ehto eivät riipu ruudusta -> lasketaan kerran ajossa.
  const bzTrig = data.mag ? comingTrigger(C, data, null, now, cfg) : null;
  const bzLv = data.mag ? comingLevel(C, data, now, cfg) : null;   // päätös 56: luokka (null tuntematon, '' ei mitään)
  const dg = {kp: kpNow ? r1(kpNow.kp) : null, bz: bzTrig, bzLv, bzOld: data.mag ? comingTriggerOld(C, data, now, cfg) : null,
    dark: 0, cloudPass: 0, sent: {now: 0, bz: 0}, sentLv: {h: 0, n: 0, v: 0}, watch: {},
    // Loki 13.11.: Bz-ehdon osat rajoineen (vain luku) ja Nyt-ehdon paras arvo koko alueelta.
    bzv: hint ? {mean: hint.trend ? r1(hint.trend.mean) : null, southMin: hint.trend ? hint.trend.southMin : null,
      bt: hint.btRow ? r1(hint.btRow.bt) : null, fresh: !!hint.fresh,
      // Päätös 154: uusimman Bz- ja Bt-rivin aika (ISO) -> katkon pituus näkyy lokista.
      bzAt: hint.magRow ? new Date(hint.magRow.t).toISOString() : null, btAt: hint.btRow ? new Date(hint.btRow.t).toISOString() : null,
      limits: {bzMax: cfg.coming.bzMax, southMin: cfg.coming.southMin}, old: cfg.coming.old} : null,
    nowMax: null, nowNear: 0,
    // Päätös 57/116: OVATION-raja luokittain; blocked = ruudut, joissa Bz-hälytys olisi lähtenyt (pimeä + pilvisääntö + aseistettu
    // luokka), mutta OVATION ei täytä minkään aseistetun luokan rajaa.
    bzOvationMin: {min: cfg.coming.ovationMin, blocked: 0},
    // Päätös 117/118: estetyt lähetykset syyn mukaan (ruutuja tässä ajossa). gap = alle 60 min edellisestä, same = saman tyypin
    // 2 h raja, cap = yökatto (luokittain), models = Nyt-ehto täyttyi vain yhdellä saatavilla olevalla mallilla.
    blocked: {gap: 0, same: 0, cap: {h: 0, n: 0, v: 0}, models: 0},
    sw: swDiag(C, data, now)};
  // GFS varjolaskenta (18.12.2026, vain loki): 4 mallia (nykyinen) vs. 5 mallia (+ GFS) samoilla säännöillä ennen tilan estoja
  // (gap / same / cap). now = Nyt-luokka (majority k/n + minModels), cloud = pilvisääntö nyt (mediaani, kaikki pimeät ruudut),
  // bz = Bz-hälytyksen pilvisääntö (+30/+45/+60, vain ruudut, joissa Bz arvioitiin). Erot listoina ruuduittain.
  const shadowOn = (cfg.shadowModels || []).filter(m => gAll[m] && !data.grids[m]);
  const sg = shadowOn.length ? {models: shadowOn, cells: 0, now: {diff: 0, up: 0, down: 0, list: []},
    cloud: {diff: 0, list: []}, bz: {evaluated: 0, diff: 0, list: []}} : null;
  if(sg) dg.gfs = sg;
  const nowLv = (mj) => { let lv = mj.ok ? C.nowLevel(mj.value) : null; if(lv && mj.avail < cfg.minModels) lv = null; return lv || null; };
  const lvRank = lv => lv ? C.ALERT_SENS.levels.indexOf(lv) + 1 : 0;   // h 1, n 2, v 3 (tiukempi = suurempi)
  const noteBlock = (why, lv) => { if(why === 'cap') dg.blocked.cap[lv]++; else dg.blocked[why]++; };
  const r0 = x => x == null || !Number.isFinite(x) ? null : Math.round(x);
  const rObj = o => o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r0(v)])) : null;
  const comingModels = cfg.models.now;   // päätös 49 täsmennys: Bz arvioi samat 4 mallia kuin Nyt ja Kp
  // Päätös 48: ruudut, joissa IL:n tulos (>= raja) poikkeaa muiden mallien enemmistöstä -> loki (vaihtoehdot C ja E).
  const ilDiff = [], others = cfg.models.now.filter(m => m !== 'edited');
  for(const cell of cells){
    const night = C.alertNightKey(now, cell.tz);
    const s = migrateCell(st[cell.key] || {});
    if(night && s.night !== night) nightReset(C, s);   // päätös 118: uusi yö -> Bz-tila pois, yökaton laskuri nollaan
    if(night) s.night = night;
    if(!night){ if(Object.keys(s).length) st[cell.key] = s; continue; }
    const sun = C.sunAltitude(now, cell.center.lat, cell.center.lon), dark = sun < C.SUN_DARK_DEG;
    const p = data.ovation ? C.ovationProbAt(data.ovation.grid, cell.center.lat, cell.center.lon) : null;
    const pCal = p == null ? null : Math.round(C.calNow(p));   // päätös 177: sovelluksen 1.1:n kalibroitu luku (vain raporttiin)
    const quiet = !!sendBlock(C, s, 'h', 'now', now.getTime(), cfg);   // herkimmälläkin luokalla Nyt-lähetys estetty (loki/ilDiff)
    let sent = false;
    // Nyt
    const vals = dark && p != null ? cellVis(C, data.grids, ptsOf, cell, p, now, cfg.models.now) : null;
    if(vals && vals.edited != null){
      const rest = {}; for(const m of others) rest[m] = vals[m];
      const m3 = majority(rest, cfg.nowMin), ilOk = vals.edited >= cfg.nowMin;
      if(m3.avail && ilOk !== m3.ok){
        const mj4 = majority(vals, cfg.nowMin), cl = cellClouds(C, data.grids, ptsOf, cell, now, cfg.models.now);
        ilDiff.push({cell: cell.key, il: vals.edited, ilCloud: cl.edited == null ? null : Math.round(cl.edited), vis: vals,
          cloud: Object.fromEntries(Object.entries(cl).map(([k, v]) => [k, v == null ? null : Math.round(v)])),
          p: Math.round(p), ok3: m3.ok, ok4: mj4.ok, count: mj4.count, avail: mj4.avail, quiet: !!quiet});
      }
    }
    if(vals){   // Nyt-ehdon paras arvo (mallisäännön arvo) koko alueelta, myös tiheysrajan aikana
      const mx = majority(vals, cfg.nowMin);   // 15.11.: mallimäärä Nyt-rajalla (12 %), ei pilvisäännön 40:llä; arvo sama
      if(mx.value != null){
        if(mx.value >= cfg.goodMin - 10) dg.nowNear++;
        if(!dg.nowMax || mx.value > dg.nowMax.value)
          dg.nowMax = {value: mx.value, cell: cell.key, count: mx.count, avail: mx.avail, ovation: r0(p)};
      }
    }
    if(dark && p != null){
      const mj = majority(vals, cfg.nowMin);   // päätös 51: herkin Nyt-raja 12 %
      let lv = mj.ok ? C.nowLevel(mj.value) : null;   // päätös 56: tiukin ylittynyt luokka
      if(lv && mj.avail < cfg.minModels){ dg.blocked.models++; lv = null; }   // päätös 118: vähintään 2 saatavilla olevaa mallia
      if(sg){   // GFS varjo (vain loki): sama luokka 5 mallilla
        const vs = cellVis(C, gAll, ptsOf, cell, p, now, shadowOn);
        if(shadowOn.some(m => vs[m] != null)){
          sg.cells++;
          const v5 = {...vals, ...vs}, mj5 = majority(v5, cfg.nowMin), lv5 = nowLv(mj5);
          if((lv || null) !== lv5){
            sg.now.diff++; if(lvRank(lv5) > lvRank(lv)) sg.now.up++; else sg.now.down++;
            sg.now.list.push({cell: cell.key, lv4: lv || null, lv5, v4: r0(mj.value), v5: r0(mj5.value), k4: mj.count + '/' + mj.avail,
              k5: mj5.count + '/' + mj5.avail, gfs: r0(vs.gfs), ov: r0(p)});
          }
        }
      }
      const why = lv ? sendBlock(C, s, lv, 'now', now.getTime(), cfg) : '';
      if(why) noteBlock(why, lv);
      if(lv && !why){
        s.coming = s.coming || {};
        markSent(C, s, lv, 'now', now, cfg); sent = true; dg.sent.now++; dg.sentLv[lv]++;
        alerts.push({type: 'now', trig: 'now', lv, cell, night, pct: mj.value, ok: mj.count, avail: mj.avail, ov: r0(p), models: vals,
          kp: kpNow ? [kpNow.kp, kpNow.kp] : null, best: null, report: {...report(cell, mj, now, cfg.models.now, 'now',
            majority(cellVis(C, data.grids, ptsOf, cell, pCal, now, cfg.models.now), cfg.nowMin).value), lv}});
      }
    }
    // Pilvisääntö nyt (Kp-ehto ja diagnostiikka): 4 mallia kuten Nyt.
    const clNow = dark ? cellClouds(C, data.grids, ptsOf, cell, now, cfg.models.now) : null;
    const cfNow = dark ? cellCloudFactor(C, data.grids, ptsOf, cell, now, cfg.models.now) : null;
    const cloudNow = clNow ? cloudMedianRule(C, clNow, cfg.goodMin) : null;   // päätös 74: sama sääntö kuin Bz (vain loki)
    if(dark){ dg.dark++; if(cloudNow.ok) dg.cloudPass++; }
    if(sg && dark){   // GFS varjo (vain loki): pilvisääntö nyt 5 mallilla
      const cs = cellClouds(C, gAll, ptsOf, cell, now, shadowOn);
      if(shadowOn.some(m => cs[m] != null)){
        const c5 = cloudMedianRule(C, {...clNow, ...cs}, cfg.goodMin);
        if(c5.ok !== cloudNow.ok){ sg.cloud.diff++;
          sg.cloud.list.push({cell: cell.key, ok4: cloudNow.ok, ok5: c5.ok, med4: r1(cloudNow.value), med5: r1(c5.value), gfs: r0(cs.gfs)}); }
      }
    }
    // Bz / Tulossa (siirtymä; tila säilyy tuntemattomassa). Lähetys kuluttaa siirtymän (armed = null).
    // Päätös 56: siirtymä luokittain (s.coming[l] = {on, armed}); luokka l on päällä, kun Bz-luokka on vähintään l.
    s.coming = s.coming || {};
    if(bzLv != null) for(const l of C.ALERT_SENS.levels){
      const c = s.coming[l] || (s.coming[l] = {}), on = !!bzLv && C.levelAtLeast(bzLv, l), was = c.on;
      c.on = on;
      if(on && was === false) c.armed = now.toISOString();   // Bz käänsi tällä luokalla: tarkistus alkaa
      if(!on) c.armed = null;
    }
    // Aseistetut ja yhä voimassa olevat luokat. Päätös 116: lähetysluokka = niistä tiukin, jonka OVATION-raja täyttyy.
    // Päätös 154 (11.12.2026): lähetys vain, kun Bz on tuore TÄSSÄ ajossa (bzLv != null). Tila (on/armed) säilyy katkon yli,
    // mutta katkon aikana ei lähetetä: 11.12. klo 15.05 UTC NOAA:n magnetometrikatkossa lähti 57 Bz-hälytystä vanhalla tilalla.
    const armedLv = bzLv == null ? [] : C.ALERT_SENS.levels.filter(l => s.coming[l] && s.coming[l].armed && s.coming[l].on);
    const ovLv = ovationLevel(C, p, cfg);
    let bzSendLv = null;
    for(const l of armedLv) if(ovLv && C.levelAtLeast(ovLv, l)) bzSendLv = l;
    if(dark && !sent && armedLv.length && p != null){
      // Päätös 49: ehtona pimeys + pilvisääntö (läpäisykerroin), ei näkyvyys-% >= 40. Malli kohden paras hetki
      // +30/+45/+60 min = suurin läpäisykerroin; ilmoitettu luku = näkyvyys-% (OVATION × läpäisy × pimeys) samalta hetkeltä,
      // mallisäännön arvo (majority.value) kuten Nyt. Päätös 74: pilvisääntö = parhaiden hetkien pilvisyyksien mediaani.
      const per = {}, cf = {}, at = {}, cl = {}, perC = {};   // perC: päätös 177, kalibroitu (vain raporttiin)
      for(const m of comingModels){
        let best = null, bv = null, bl = null, bc = null;
        for(const lm of cfg.coming.leadMin){
          const t = new Date(now.getTime() + lm * 60e3);
          const c = cellClouds(C, data.grids, ptsOf, cell, t, [m])[m], tf = C.cloudTransmit(c), f = tf == null ? null : tf * 100;
          if(f != null && (best == null || f > best)){ best = f; bl = lm; bc = c; bv = cellVis(C, data.grids, ptsOf, cell, p, t, [m])[m]; }
        }
        cf[m] = best; per[m] = bv; cl[m] = bc; if(bl != null) at[m] = bl;
        perC[m] = bl == null ? null : cellVis(C, data.grids, ptsOf, cell, pCal, new Date(now.getTime() + bl * 60e3), [m])[m];
      }
      const cj = cloudMedianRule(C, cl, cfg.goodMin), mj = majority(per, cfg.goodMin);
      if(sg){   // GFS varjo (vain loki): Bz-pilvisääntö 5 mallilla, GFS:n paras hetki kuten muilla
        const cl5 = {...cl}, at5 = {};
        for(const m of shadowOn){
          let best = null, bc = null;
          for(const lm of cfg.coming.leadMin){
            const c = cellClouds(C, gAll, ptsOf, cell, new Date(now.getTime() + lm * 60e3), [m])[m], tf = C.cloudTransmit(c);
            if(tf != null && (best == null || tf > best)){ best = tf; bc = c; at5[m] = lm; }
          }
          cl5[m] = bc;
        }
        if(shadowOn.some(m => cl5[m] != null)){
          sg.bz.evaluated++;
          const cj5 = cloudMedianRule(C, cl5, cfg.goodMin);
          if(cj5.ok !== cj.ok){ sg.bz.diff++;
            sg.bz.list.push({cell: cell.key, ok4: cj.ok, ok5: cj5.ok, med4: r1(cj.value), med5: r1(cj5.value), gfs: r0(cl5.gfs), at: at5.gfs,
              lv: bzSendLv || null}); }
        }
      }
      const why = cj.ok && bzSendLv ? sendBlock(C, s, bzSendLv, 'bz', now.getTime(), cfg) : '';
      if(cj.ok && !bzSendLv) dg.bzOvationMin.blocked++;   // päätös 57/116: ei lähetystä, siirtymä ei kulu
      else if(why) noteBlock(why, bzSendLv);              // päätös 117: ei lähetystä, siirtymä ei kulu
      else if(cj.ok){
        markSent(C, s, bzSendLv, 'bz', now, cfg); sent = true; dg.sent.bz++; dg.sentLv[bzSendLv]++;
        const lead = Object.keys(per).find(m => per[m] === mj.value) || comingModels[0];
        // Päätös 74: loki = mallikohtaiset pilvisyydet (cl), läpäisykertoimet (cf), valittu hetki (at, min) ja mediaani.
        const r1c = v => v == null ? null : Math.round(v * 10) / 10;
        alerts.push({type: 'coming', trig: 'bz', lv: bzSendLv, cell, night, pct: mj.value, ok: cj.count, avail: cj.avail, ov: r0(p), models: per,
          clouds: {cl: rObj(cl), cf: rObj(cf), at, med: r1c(cj.value)},
          kp: kpNow ? [kpNow.kp, kpNow.kp] : null, best: null,
          report: {...report(cell, mj, new Date(now.getTime() + (at[lead] || cfg.coming.leadMin[0]) * 60e3), comingModels, 'bz',
            majority(perC, cfg.goodMin).value),
            cloud: cj.value == null ? null : Math.round(cj.value),   // päätös 74: sama mediaani kuin ehdossa
            ok: cj.count, avail: cj.avail, lv: bzSendLv}});   // päätös 154: south = sw.south (vain tuoreesta, kuten bzm/bt)
      }
    }
    if(WATCH_CELLS.includes(cell.key)){
      const mjN = vals ? majority(vals, cfg.nowMin) : null;
      dg.watch[cell.key] = {dark, df: Math.round(C.darknessFactor(sun) * 100) / 100, ovation: r0(p), quiet: !!quiet,
        vis: rObj(vals), cloud: dark ? rObj(cellClouds(C, data.grids, ptsOf, cell, now, cfg.models.now)) : null, cf: rObj(cfNow),
        ...(sg && dark ? {shadow: rObj(cellClouds(C, gAll, ptsOf, cell, now, shadowOn))} : {}),   // GFS pilvisyys, vain loki
        now: mjN ? {ok: mjN.ok, count: mjN.count, avail: mjN.avail, value: mjN.value} : null,
        cloudRule: cloudNow ? {ok: cloudNow.ok, count: cloudNow.count, avail: cloudNow.avail,
          med: cloudNow.value == null ? null : Math.round(cloudNow.value * 10) / 10} : null,
        bzArmed: C.ALERT_SENS.levels.filter(l => s.coming[l] && s.coming[l].armed).join('') || null, nc: s.nc || 0,
        sent: sent ? alerts[alerts.length - 1].trig + ':' + alerts[alerts.length - 1].lv : null};
    }
    st[cell.key] = s;
  }
  // Vanhat ruudut pois (ei yötä eikä mitään voimassa)
  const anyArmed = s => !!(s.coming && C.ALERT_SENS.levels.some(l => s.coming[l] && s.coming[l].armed));
  const anyLv = s => !!s.la;
  for(const k of Object.keys(st)) if(!st[k].night && !anyArmed(st[k]) && !anyLv(st[k])) delete st[k];
  return {alerts, state: st, ilDiff, diag: dg};
}

// Ilmoituksen tekstit kielelle (alert-texts.js). Päätös 42: sama teksti Nyt ja Tulossa (yleinen + näkyvyys-%).
function alertTexts(T, a, lang){
  const vars = {pct: T.pct(lang, a.pct)};
  // 18.11.2026: Bz-ennakkohälytys (coming) -> otsikon loppuun "pian" (title.coming); Nyt ennallaan.
  return {title: T.text(lang, a.type === 'coming' ? 'title.coming' : 'title', vars), body: T.text(lang, 'body', vars)};
}
// Ajon esitarkistus (päätös 38): tarvitaanko dataa lainkaan? dark = ruutuja, joissa aurinko alle -6°. 0 -> ajo poistuu.
// Päätös 42: Tänä yönä -ikkunaa ei enää ole (tonight aina 0, kenttä säilyy lokin yhteensopivuuden vuoksi).
function runNeed(C, cells, prev, now){
  let dark = 0;
  for(const c of cells) if(C.sunAltitude(now, c.center.lat, c.center.lon) < C.SUN_DARK_DEG) dark++;
  return {dark, tonight: 0, run: dark > 0};
}
// Hälytyksen tunniste (palaute): tyyppi, ruutu, yö. Ei käyttäjä- eikä sijaintitietoa.
const alertId = a => a.type + '-' + a.cell.key + '-' + a.night;

/* Hälytysajon vahti (Julkaisutarkistus 2 kohta 4.14, 22.11.2026): pimeään aikaan (jossakin alueen ruudussa pimeää)
   ajo merkitään epäonnistuneeksi, jos KAIKKI pilvimallit tai OVATION puuttuvat / ovat vanhempia kuin raja
   (FCM_ALERT_CFG.maxAgeH, AuroraCore.OVATION_MAX_AGE_MIN). Silloin hälytyksiä ei voi lähteä, eikä sitä huomaisi muuten.
   grids = {malli: hila | null} gridFresh-karsinnan jälkeen; ovation = tuore OVATION tai null. Palauttaa syyn tai ''. */
function dataWatch({dark, grids, ovation}){
  if(!dark) return '';
  const why = [];
  if(!Object.values(grids || {}).some(Boolean)) why.push('kaikki pilvimallit puuttuvat tai ovat vanhoja');
  if(!ovation) why.push('OVATION puuttuu tai on vanha');
  return why.join('; ');
}
const FcmAlerts = {dataWatch, FCM_ALERT_CFG, WATCH_CELLS, TYPES, needModels, majority, regionCells, cellVis, cellClouds, migrateCell, levelQuiet, sendBlock, nightReset, ovationLevel, swDiag, comingTrigger, comingLevel, comingTriggerOld, cellCloudFactor, cloudMedianRule, CLOUD_MIN_MODELS, evaluateCells, alertTexts, alertId, runNeed};
root.FcmAlerts = FcmAlerts;
if(typeof module !== 'undefined' && module.exports) module.exports = FcmAlerts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
