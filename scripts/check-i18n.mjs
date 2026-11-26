// Käännösavainten tarkistus (2026-10): node scripts/check-i18n.mjs
// 1) jokaisella kielellä (kaikki I18N-kielet) samat avaimet,
// 2) jokainen index.html:ssä kiinteänä käytetty avain (t('x'), data-i18n="x",
//    data-i18n-aria, data-i18n-title) löytyy i18n.js:stä,
// 3) jokaisen käännöksen paikkamerkit ovat samat kuin englanninkielisessä.
// 4) (26.11.2026, virhe 3) ostoikkunan ja Pro-tekstit (pro.*) on käännetty: arvo ei saa olla sama kuin englanniksi
//    (paitsi nimet SAME_OK). 26.11.2026 laajennettu: myös places.* ja alerts.* (käännetty, ei saa palata englanniksi).
//    Muiden avainten englanninkieliset arvot vain varoituksena (määrä per kieli).
// Dynaamisesti kootut avaimet (t('verdict.' + k + '.title')) jäävät tarkistamatta.
// Palauttaa virhekoodin 1, jos jotain puuttuu.
import fs from 'fs';
import vm from 'vm';
const root = new URL('..', import.meta.url);
const src = fs.readFileSync(new URL('i18n.js', root), 'utf8');
const ctx = {navigator: {languages: []}, localStorage: {getItem: () => null, setItem() {}}, document: {}};
vm.createContext(ctx);
// Hälytysten tekstit (alert-texts.js) liitetään i18n.js:ssä 'alert.*'-avaimiksi -> ladataan ensin kuten sovelluksessa.
vm.runInContext(fs.readFileSync(new URL('alert-texts.js', root), 'utf8'), ctx);
vm.runInContext(src + '\n;this.__I18N = I18N;', ctx);
const I18N = ctx.__I18N;
const langs = Object.keys(I18N);
const all = new Set(langs.flatMap(l => Object.keys(I18N[l])));
let bad = 0;
for (const l of langs) {
  const miss = [...all].filter(k => !(k in I18N[l]));
  if (miss.length) { bad++; console.log(`${l}: puuttuu ${miss.length}: ${miss.join(', ')}`); }
}
// 3) paikkamerkit ({h}, {model} ...) samat kuin englanniksi
const vars = v => [...String(v).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
for (const l of langs) for (const k of Object.keys(I18N[l])) {
  if (k in I18N.en && vars(I18N[l][k]) !== vars(I18N.en[k])) { bad++; console.log(`${l}: ${k} paikkamerkit {${vars(I18N[l][k])}} != en {${vars(I18N.en[k])}}`); }
}
// 4) Pro-, paikka- ja hälytystekstit käännetty (fi ja en ovat lähdekieliä)
const STRICT_PREFIXES = ['pro.', 'places.', 'alerts.'];
// Saa olla sama kuin englanniksi: nimet ("Pro", "Aurora Atlas Pro"), pelkät paikkamerkit ja kielessä samat sanat (es/fr "Normal").
const SAME_OK = new Set(['pro.mode.pro', 'pro.buy.title', 'places.count', 'alerts.sens.aria', 'alerts.sens.n']);
for (const l of langs) {
  if (l === 'en' || l === 'fi') continue;
  const same = Object.keys(I18N.en).filter(k => k in I18N[l] && I18N[l][k] === I18N.en[k] && /[A-Za-z]{3}/.test(I18N.en[k]));
  const pro = same.filter(k => STRICT_PREFIXES.some(p => k.startsWith(p)) && !SAME_OK.has(k));
  if (pro.length) { bad++; console.log(`${l}: kääntämättä (pro./places./alerts.) ${pro.length}: ${pro.join(', ')}`); }
  const other = same.length - pro.length;
  if (other) console.log(`(varoitus) ${l}: ${other} muuta tekstiä on sama kuin englanniksi`);
}
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const used = new Set();
for (const re of [/\bt\('([\w.-]+)'[,)]/g, /data-i18n(?:-aria|-title)?="([\w.-]+)"/g])
  for (const m of html.matchAll(re)) used.add(m[1]);
const undef = [...used].filter(k => !all.has(k));
if (undef.length) { bad++; console.log(`index.html käyttää määrittelemättömiä avaimia: ${undef.join(', ')}`); }
console.log(bad ? 'VIRHE' : `OK: ${langs.join('/')} - ${all.size} avainta, ${used.size} kiinteää käyttöä index.html:ssä`);
process.exit(bad ? 1 : 0);
