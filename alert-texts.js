/* ══════════════════════════════════════════════════════════════
   Hälytysten tekstit ja kielet (päätös 36, 7.11.2026) – YKSI paikka
   ──────────────────────────────────────────────────────────────
   Lukevat: hälytysajo (scripts/alert-fcm.mjs, alerts/fcm-alerts.js; Node/Worker) ja sovellus (i18n.js liittää
   avaimet muotoon 'alert.<avain>' kaikille sovelluksen kielille; es/fr saavat englannin).
   - Kielet LANGS = fi, en, zh (= sovelluksen zh-Hans), es, fr (es/fr 26.11.2026, ennen englanniksi). Sama lista kuin
     aurora-core.js ALERT_CELL.langs (testi).
   - Puuttuva käännös -> englanti. Paikkamerkit {nimi} samat kaikilla kielillä (tests/alert-texts.test.mjs).
   - Päätös 52 (15.11.2026): ilmoituksessa EI numeroita (ei näkyvyys-%:ia); luvut vain sovelluksen revontuliraportissa.
     Raportin nimi "Revontuliraportti" kaikilla kielillä.
   - 18.11.2026: Bz-ennakkohälytys (coming) otsikolla title.coming ("... pian"), Nyt otsikolla title; teksti (body) sama.
   - Päätös 42 (11.11.2026): yksi ilmoitusteksti (title/body) Nyt ja Tulossa; Tänä yönä -tekstit poistettu;
     report.* = sovelluksen sääraporttiikkuna.
   - Prosentti: fi, es ja fr "62 %" (sitova välilyönti), en ja zh "62%".
   - Kaikki kielet tarkistettu 27.11.2026 (päätös 69).
   Lataus: selain <script src="alert-texts.js"> ENNEN i18n.js:ää (globalThis.AlertTexts), Node require().
   ══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';

const LANGS = ['fi', 'en', 'zh', 'es', 'fr'];   // 26.11.2026: es ja fr omiksi hälytyskieliksi (päätös 69)
const DEF_LANG = 'en';

const TEXTS = {
  fi: {
    'type.now': 'Revontulia nyt',
    'type.coming': 'Revontulia pian',
    // Päätös 42: sama ilmoitus Nyt ja Tulossa (tyyppi vain datassa). Tänä yönä -hälytys poistettu.
    'title': 'Revontulia voi näkyä alueellasi',   // päätös 52: ei numeroita ilmoituksessa
    // 18.11.2026 (käyttäjän päätös): Bz-ennakkohälytys (tyyppi coming) saa otsikon loppuun "pian"; "Nyt tai pian" pois tekstistä.
    'title.coming': 'Revontulia voi näkyä alueellasi pian',
    'body': 'Avaa revontuliraportti napauttamalla.',
    'models.all': 'Kaikki säämallit ennustavat riittävän selkeää.',
    'models.most': 'Useimmat säämallit ennustavat riittävän selkeää.',
    'models.half': 'Säämallit ovat eri mieltä pilvisyydestä.',
    'kp': 'Kp {range}.',
    'channel': 'Revontulihälytykset',
    'report.title': 'Revontuliraportti',
    'report.sent': 'Lähetetty klo {time}',
    'report.place': 'Kohde',
    'report.south': 'Bz etelässä',
    'report.southVal': '{min} min',
    'report.own': 'Oma sijainti',
    'report.ownLast': 'Oma sijainti (viimeisin tunnettu)',   // 17.11.2026 käyttäjän päätös
    'report.vis': 'Mahdollisuus',
    'report.at': 'Arvioitu aika',
    'report.cloud': 'Pilvisyys (mediaani)',   // päätös 74: mallien mediaani
    'report.models': 'Säämallit',   // päätös 120 kohta 12 (18.12.2026): mallien yksimielisyys lisätietona
    'report.modelsVal': '{ok}/{n} ennustaa selkeää',
  },
  en: {
    'type.now': 'Aurora now',
    'type.coming': 'Aurora soon',
    'title': 'The aurora may be visible in your area',
    'title.coming': 'The aurora may be visible in your area soon',
    'body': 'Tap to open the aurora report.',
    'models.all': 'All weather models expect clear enough skies.',
    'models.most': 'Most weather models expect clear enough skies.',
    'models.half': 'Weather models disagree on cloud cover.',
    'kp': 'Kp {range}.',
    'channel': 'Aurora alerts',
    'report.title': 'Aurora report',
    'report.sent': 'Sent at {time}',
    'report.place': 'Location',
    'report.south': 'Bz southward',
    'report.southVal': '{min} min',
    'report.own': 'Your location',
    'report.ownLast': 'Your location (last known)',
    'report.vis': 'Chance',
    'report.at': 'Estimated time',
    'report.cloud': 'Cloud cover (median)',
    'report.models': 'Weather models',
    'report.modelsVal': '{ok}/{n} forecast clear skies',
  },
  zh: {   // tarkistettu 27.11.2026 (päätös 69)
    'type.now': '现在有极光',
    'type.coming': '极光即将出现',
    'title': '你所在区域可能看到极光',
    'title.coming': '你所在区域可能很快看到极光',
    'body': '点按打开极光报告。',
    'models.all': '所有天气模型都预报天空足够晴朗。',
    'models.most': '多数天气模型预报天空足够晴朗。',
    'models.half': '各天气模型对云量的预报不一致。',
    'kp': 'Kp 指数 {range}。',
    'channel': '极光提醒',
    'report.title': '极光报告',
    'report.sent': '发送时间 {time}',
    'report.place': '地点',
    'report.south': 'Bz 南向',
    'report.southVal': '{min} 分钟',
    'report.own': '你的位置',
    'report.ownLast': '你的位置（上次已知）',
    'report.vis': '机会',
    'report.at': '预计时间',
    'report.cloud': '云量（中位数）',
    'report.models': '天气模型',
    'report.modelsVal': '{ok}/{n} 个预报晴朗',
  },
  es: {   // 26.11.2026, tarkistettu 27.11.2026 (päätös 69)
    'type.now': 'Auroras ahora',
    'type.coming': 'Auroras pronto',
    'title': 'Las auroras podrían verse en tu zona',
    'title.coming': 'Las auroras podrían verse pronto en tu zona',
    'body': 'Toca para abrir el informe de auroras.',
    'models.all': 'Todos los modelos meteorológicos prevén cielos lo bastante despejados.',
    'models.most': 'La mayoría de los modelos meteorológicos prevén cielos lo bastante despejados.',
    'models.half': 'Los modelos meteorológicos no coinciden en la nubosidad.',
    'kp': 'Kp {range}.',
    'channel': 'Alertas de auroras',
    'report.title': 'Informe de auroras',
    'report.sent': 'Enviado a las {time}',
    'report.place': 'Lugar',
    'report.south': 'Bz hacia el sur',
    'report.southVal': '{min} min',
    'report.own': 'Tu ubicación',
    'report.ownLast': 'Tu ubicación (última conocida)',
    'report.vis': 'Posibilidad',
    'report.at': 'Hora estimada',
    'report.cloud': 'Nubosidad (mediana)',
    'report.models': 'Modelos meteorológicos',
    'report.modelsVal': '{ok}/{n} prevén cielo despejado',
  },
  fr: {   // 26.11.2026, tarkistettu 27.11.2026 (päätös 69)
    'type.now': 'Aurores maintenant',
    'type.coming': 'Aurores bientôt',
    'title': 'Des aurores pourraient être visibles dans votre zone',
    'title.coming': 'Des aurores pourraient bientôt être visibles dans votre zone',
    'body': 'Touchez pour ouvrir le rapport d’aurores.',
    'models.all': 'Tous les modèles météo prévoient un ciel assez dégagé.',
    'models.most': 'La plupart des modèles météo prévoient un ciel assez dégagé.',
    'models.half': 'Les modèles météo divergent sur la nébulosité.',
    'kp': 'Kp {range}.',
    'channel': 'Alertes d’aurores',
    'report.title': 'Rapport d’aurores',
    'report.sent': 'Envoyé à {time}',
    'report.place': 'Lieu',
    'report.south': 'Bz vers le sud',
    'report.southVal': '{min} min',
    'report.own': 'Votre position',
    'report.ownLast': 'Votre position (dernière connue)',
    'report.vis': 'Chances',
    'report.at': 'Heure estimée',
    'report.cloud': 'Nébulosité (médiane)',
    'report.models': 'Modèles météo',
    'report.modelsVal': '{ok}/{n} prévoient un ciel dégagé',
  },
};

// Sovelluksen kielikoodi (i18n.js: fi, en, zh-Hans, es, fr) -> hälytyskieli. Tuntematon -> en.
function alertLangOf(appLang){
  const l = String(appLang || '').toLowerCase().split(/[-_]/)[0];
  return LANGS.includes(l) ? l : DEF_LANG;
}
function text(lang, key, vars){
  const L = TEXTS[alertLangOf(lang)] || TEXTS[DEF_LANG];
  let s = L[key] != null ? L[key] : (TEXTS[DEF_LANG][key] != null ? TEXTS[DEF_LANG][key] : key);
  if(vars) s = s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? String(vars[k]) : '');
  return s.replace(/ {2,}/g, ' ').trim();
}
// Prosentti kielen mukaan: fi/es/fr "62 %" (sitova välilyönti U+00A0), en/zh "62%".
function pct(lang, n){
  const v = Math.round(n);
  return ['fi', 'es', 'fr'].includes(alertLangOf(lang)) ? v + ' %' : v + '%';
}
// Kp haarukkana (päätös 36): kokonaisluvut, alaraja alas ja yläraja ylös pyöristettynä ("2–3"); sama -> yksi luku.
function kpRange(lo, hi){
  if(lo == null || hi == null) return null;
  const a = Math.floor(Math.min(lo, hi)), b = Math.ceil(Math.max(lo, hi));
  return a === b ? String(a) : a + '–' + b;
}
// Mallien yksimielisyys sanallisena (ei "2/4"): kaikki / useimmat / puolet.
function modelsKey(ok, avail){
  if(!avail) return null;
  return ok >= avail ? 'models.all' : ok * 2 > avail ? 'models.most' : 'models.half';
}
// Sovellus: liitä avaimet 'alert.<avain>' I18N-olioon kaikille sovelluksen kielille (APP_EXTRA poistettu 26.11.2026:
// es/fr ovat nyt omia hälytyskieliä, tekstit TEXTS.es / TEXTS.fr).
function mergeInto(I18N){
  for(const appLang of Object.keys(I18N)){
    const src = TEXTS[alertLangOf(appLang)] || TEXTS[DEF_LANG];
    for(const k of Object.keys(TEXTS[DEF_LANG])) I18N[appLang]['alert.' + k] = src[k] != null ? src[k] : TEXTS[DEF_LANG][k];
  }
  return I18N;
}

root.AlertTexts = {LANGS, DEF_LANG, TEXTS, alertLangOf, text, pct, kpRange, modelsKey, mergeInto};
if(typeof module !== 'undefined' && module.exports) module.exports = root.AlertTexts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
