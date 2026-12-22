// Käännösten tarkistus: node scripts/check-i18n.mjs (ajetaan npm testissä ja tests.yml:ssä).
// Päätös 69 (27.11.2026): virhe (exit 1), jos jokin näistä ei täyty:
// 1) i18n.js: jokaisella kielellä samat avaimet, ei tyhjiä arvoja, paikkamerkit samat kuin englanniksi,
//    jokainen index.html:ssä kiinteänä käytetty avain (t('x'), data-i18n="x", -aria, -title) on määritelty.
// 2) Englanniksi jäänyt teksti: zh-Hans/es/fr-arvo ei saa olla sama kuin englanniksi (poikkeukset SAME_OK:
//    nimet, yksiköt, pelkät paikkamerkit, kielessä samat sanat). Kiinassa lisäksi latinalaiset sanat sallittu
//    vain LATIN_OK-listalta (nimet, lyhenteet, yksiköt).
// 3) Vanhat sovellusnimet (OLD_NAMES) eivät saa näkyä millään kielellä.
// 4) Tarkistusmerkinnät (TARKISTA, TARKISTAMATON, KÄÄNTÄMÄTTÄ) eivät saa jäädä i18n.js:ään, alert-texts.js:ään
//    eikä natiivitiedostoihin.
// 5) alert-texts.js: jokaisella hälytyskielellä samat avaimet kuin englanniksi, ei tyhjiä, ei englanniksi jääneitä.
// 6) Natiivi: iOS <kieli>.lproj/InfoPlist.strings jokaiselle kielelle, avaimet = Info.plistin *UsageDescription-
//    avaimet, arvot ei tyhjiä eikä englanniksi; Android values/strings.xml:n käännettävät merkkijonot löytyvät
//    jokaisesta values-<kieli>/strings.xml:stä, ei tyhjinä eikä englanniksi.
// Dynaamisesti kootut avaimet (t('verdict.' + k + '.title')) jäävät kohdan 1 käyttötarkistuksen ulkopuolelle.
import fs from 'fs';
import vm from 'vm';
const root = new URL('..', import.meta.url);
const rd = p => fs.readFileSync(new URL(p, root), 'utf8');
const exists = p => fs.existsSync(new URL(p, root));
const src = rd('i18n.js');
const alertSrc = rd('alert-texts.js');
const ctx = {navigator: {languages: []}, localStorage: {getItem: () => null, setItem() {}}, document: {}};
vm.createContext(ctx);
// Hälytysten tekstit (alert-texts.js) liitetään i18n.js:ssä 'alert.*'-avaimiksi -> ladataan ensin kuten sovelluksessa.
vm.runInContext(alertSrc, ctx);
vm.runInContext(src + '\n;this.__I18N = I18N;', ctx);
const I18N = ctx.__I18N;
const AT = ctx.AlertTexts;
const langs = Object.keys(I18N);
const TRANSLATED = langs.filter(l => l !== 'en' && l !== 'fi');   // fi ja en ovat lähdekieliä
const all = new Set(langs.flatMap(l => Object.keys(I18N[l])));
let bad = 0;
const err = msg => { bad++; console.log(msg); };

// Saa olla sama kuin englanniksi (nimi, yksikkö, pelkkä paikkamerkki tai kielessä sama sana).
const SAME_OK = new Set(['guide.area.t.zone',   // fr "Zone ≤ {p} %" on oikea käännös
  'guide.area.moonUp',   // es/fr "visible" on oikea käännös
 
  'pro.mode.guide', 'view.dist.aria',
  'app.name', 'pro.mode.pro', 'pro.buy.title', 'places.count', 'intro.count', 'alerts.sens.aria', 'net.at', 'net.atDay',
  'time.min', 'offset.h', 'offset.m', 'offset.hm', 'wind.850.name', 'wind.500.name', 'wind.300.name',
  'alert.kp', 'alert.report.southVal', 'alert.report.bz10', 'gl.bz10.t',
  // kielessä sama sana (tarkistettu 27.11.2026)
  'alerts.sens.n',                                   // es/fr "Normal"
  'geo.asia',                                        // es "Asia"
  'guide.min', 'guide.hm',   // yksiköt (30.11.2026; guide.title käännetään päätöksestä 172)
  'view.dg.block',                                   // fr "Obstacle" (4.12.2026)
  'geo.europe', 'wind.surface.name', 'lm.sat', 'cloud.layer.sat.long', 'sat.chip', 'sat.flag', 'dev.source', 'settings.distance', // fr
]);
// Kiinankielisessä tekstissä sallitut latinalaiset sanat (nimet, lyhenteet, yksiköt).
const LATIN_OK = /\b(Aurora|Atlas|Guide|Pro|PRO|ECMWF|ICON-EU|ICON|EU|HARMONIE|FMI|NOAA|SWPC|OVATION|DWD|EUMETSAT|EUMETView|Meteosat|MTG|FCI|IR|Esri|Maxar|Earthstar|Geographics|OpenStreetMap|OpenFreeMap|OpenMapTiles|OSM|MapLibre|Natural|Earth|AWS|Terrain|Tiles|Terrarium|YouTube|Google|Play|Apple|App|Store|iCloud|iPhone|Android|Waze|Maps|Kp|Bz|Bt|GW|nT|hPa|km|mi|m\/s|ft|min|km\/s|cm|UTC|GPS|ID|IL|ISC|MIT|CC|BY|SA|ODbL|Lucide|Feather|Sora|RevenueCat|Firebase|FCM|ACE|DSCOVR|SCN|GRIB|JSON|PNG|Tilastokeskus|SCB|Kartverket|Lantmäteriet|Statistics|Finland|Sweden|Norway|Twitch|IRF|Kiruna|Sodankylä|Lyngen|Utsjoki|Kilpisjärvi|Levi|Oulu|Rovaniemi|Abisko|SGO|HH|mm|AM|PM|am|pm|Dev|main|debug|Debug|WebGL|API|ERR_API|URL|SVG|HTTP|https|Safari|Brave|CDN|IFS|GFS|NCEP|v\d+)\b/g;
const LATIN_KEY_OK = new Set([]);
const OLD_NAMES = /Aurora ?Weather|Revontulivahti|Revontuliennuste|AuroraAwesome|Revontulisää/i;
const MARKER = /TARKISTA|KÄÄNTÄMÄTTÄ/;

// 1) avaimet, tyhjät, paikkamerkit
for (const l of langs) {
  const miss = [...all].filter(k => !(k in I18N[l]));
  if (miss.length) err(`${l}: puuttuu ${miss.length}: ${miss.join(', ')}`);
  const empty = Object.keys(I18N[l]).filter(k => typeof I18N[l][k] !== 'string' || !I18N[l][k].trim());
  if (empty.length) err(`${l}: tyhjä arvo ${empty.length}: ${empty.join(', ')}`);
}
const vars = v => [...String(v).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
for (const l of langs) for (const k of Object.keys(I18N[l])) {
  if (k in I18N.en && vars(I18N[l][k]) !== vars(I18N.en[k])) err(`${l}: ${k} paikkamerkit {${vars(I18N[l][k])}} != en {${vars(I18N.en[k])}}`);
}
// 2) englanniksi jääneet
for (const l of TRANSLATED) {
  const same = Object.keys(I18N.en).filter(k => k in I18N[l] && I18N[l][k] === I18N.en[k] && /[A-Za-z]{3}/.test(I18N.en[k]) && !SAME_OK.has(k));
  if (same.length) err(`${l}: sama kuin englanniksi ${same.length}: ${same.join(', ')}`);
}
if (I18N['zh-Hans']) {
  const latin = Object.entries(I18N['zh-Hans']).filter(([k, v]) => !LATIN_KEY_OK.has(k) &&
    /[A-Za-z]{3,}/.test(String(v).replace(/<[^>]+>/g, '').replace(/\{\w+\}/g, '').replace(/https?:\/\/\S+/g, '').replace(LATIN_OK, '')));
  if (latin.length) err(`zh-Hans: latinalaisia sanoja ${latin.length}: ${latin.map(([k, v]) => k + ' "' + v + '"').join('; ')}`);
}
// 3) vanhat nimet
for (const l of langs) for (const [k, v] of Object.entries(I18N[l])) if (OLD_NAMES.test(v)) err(`${l}: ${k} vanha sovellusnimi: "${v}"`);
// 4) tarkistusmerkinnät
for (const f of ['i18n.js', 'alert-texts.js']) {
  const n = rd(f).split('\n').filter(s => MARKER.test(s)).length;
  if (n) err(`${f}: ${n} riviä, joissa tarkistusmerkintä (TARKISTA/KÄÄNTÄMÄTTÄ)`);
}
// 5) hälytystekstit
if (AT) {
  const en = AT.TEXTS.en, ALERT_SAME_OK = new Set(['kp', 'report.southVal']);
  for (const l of AT.LANGS) {
    const T = AT.TEXTS[l] || {};
    const miss = Object.keys(en).filter(k => !(k in T));
    if (miss.length) err(`alert-texts ${l}: puuttuu ${miss.join(', ')}`);
    const empty = Object.keys(T).filter(k => !String(T[k]).trim());
    if (empty.length) err(`alert-texts ${l}: tyhjä ${empty.join(', ')}`);
    if (l !== 'en' && l !== 'fi') {
      const same = Object.keys(en).filter(k => T[k] === en[k] && /[A-Za-z]{3}/.test(en[k]) && !ALERT_SAME_OK.has(k));
      if (same.length) err(`alert-texts ${l}: sama kuin englanniksi ${same.join(', ')}`);
    }
    for (const [k, v] of Object.entries(T)) if (OLD_NAMES.test(v)) err(`alert-texts ${l}: ${k} vanha sovellusnimi`);
  }
}
// 6) natiivitiedostot
const IOS_DIR = 'ios/App/App/';
const parseStrings = s => Object.fromEntries([...s.matchAll(/^\s*"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/gm)].map(m => [m[1], m[2]]));
if (exists(IOS_DIR + 'Info.plist')) {
  const plist = rd(IOS_DIR + 'Info.plist');
  const usage = [...plist.matchAll(/<key>(NS\w+UsageDescription)<\/key>/g)].map(m => m[1]);
  const files = {};
  for (const l of langs) {
    const p = `${IOS_DIR}${l}.lproj/InfoPlist.strings`;
    if (!exists(p)) { err(`iOS: puuttuu ${p}`); continue; }
    const txt = rd(p);
    if (MARKER.test(txt)) err(`iOS ${p}: tarkistusmerkintä`);
    files[l] = parseStrings(txt);
    const miss = usage.filter(k => !(k in files[l]));
    if (miss.length) err(`iOS ${l}: InfoPlist.strings puuttuu ${miss.join(', ')}`);
    for (const [k, v] of Object.entries(files[l])) {
      if (!v.trim()) err(`iOS ${l}: ${k} tyhjä`);
      if (OLD_NAMES.test(v)) err(`iOS ${l}: ${k} vanha sovellusnimi`);
    }
  }
  if (files.en) for (const l of TRANSLATED) for (const k of Object.keys(files.en))
    if (files[l] && files[l][k] === files.en[k]) err(`iOS ${l}: ${k} sama kuin englanniksi`);
  const pbx = exists('ios/App/App.xcodeproj/project.pbxproj') ? rd('ios/App/App.xcodeproj/project.pbxproj') : '';
  const regions = (/knownRegions = \(([^)]*)\)/.exec(pbx) || [, ''])[1];
  for (const l of langs) if (!new RegExp(`(^|[\\s,"])${l.replace('-', '\\-')}["\\s,]`).test(regions)) err(`iOS: knownRegions puuttuu ${l}`);
}
const AND_RES = 'android/app/src/main/res/';
const AND_DIR = {fi: 'values-fi', en: 'values', 'zh-Hans': 'values-b+zh+Hans', es: 'values-es', fr: 'values-fr'};
const parseXml = s => Object.fromEntries([...s.matchAll(/<string name="(\w+)"([^>]*)>([^<]*)<\/string>/g)]
  .filter(m => !/translatable="false"/.test(m[2])).map(m => [m[1], m[3]]));
// Ei käännettäviä (tunnisteet; sovelluksen nimi "Aurora Atlas" sama kaikilla kielillä, päätös 93 täydennys 27.11.2026).
const AND_NOT_TRANSLATABLE = new Set(['app_name', 'title_activity_main', 'package_name', 'custom_url_scheme']);
if (exists(AND_RES + 'values/strings.xml')) {
  const base = parseXml(rd(AND_RES + 'values/strings.xml'));
  const keys = Object.keys(base).filter(k => !AND_NOT_TRANSLATABLE.has(k));
  for (const l of langs) {
    const p = `${AND_RES}${AND_DIR[l] || 'values-' + l}/strings.xml`;
    if (!exists(p)) { err(`Android: puuttuu ${p}`); continue; }
    const txt = rd(p);
    if (MARKER.test(txt)) err(`Android ${p}: tarkistusmerkintä`);
    const x = parseXml(txt);
    for (const k of keys) {
      if (!(k in x)) err(`Android ${l}: puuttuu ${k}`);
      else if (!x[k].trim()) err(`Android ${l}: ${k} tyhjä`);
      else if (l !== 'en' && l !== 'fi' && x[k] === base[k]) err(`Android ${l}: ${k} sama kuin englanniksi`);
      else if (OLD_NAMES.test(x[k])) err(`Android ${l}: ${k} vanha sovellusnimi`);
    }
  }
}

const html = rd('index.html');
const used = new Set();
for (const re of [/\bt\('([\w.-]+)'[,)]/g, /data-i18n(?:-aria|-title)?="([\w.-]+)"/g])
  for (const m of html.matchAll(re)) used.add(m[1]);
const undef = [...used].filter(k => !all.has(k));
if (undef.length) err(`index.html käyttää määrittelemättömiä avaimia: ${undef.join(', ')}`);
console.log(bad ? 'VIRHE' : `OK: ${langs.join('/')} - ${all.size} avainta, ${used.size} kiinteää käyttöä index.html:ssä, natiivitekstit ja hälytystekstit tarkistettu`);
process.exit(bad ? 1 : 0);
