// Ajastimen aikataulu (2026-10-23): mikä työnkulku käynnistetään millä
// 5 min herätyksellä. Kaikki ajat UTC. Muuta välit TÄÄLLÄ (säätövakio).
//
//   every + offset: minuutit vuorokauden alusta, joilla (min - offset) % every == 0
//   hours + minute: tiettyinä tunteina tietyllä minuutilla
//
// Minuuttien on oltava 5:llä jaollisia (Worker herää */5). Mallien ajat =
// entiset GitHub-cronit pyöristettynä seuraavaan 5 minuuttiin (julkaisuviiveen
// perustelut työnkulkujen kommenteissa). GitHubin omat cronit jäävät
// varalle (ennallaan; harvennus erikseen, kun ajastin on toiminut >= 3 vrk);
// niiden vahti (.github/actions/ajastin-vahti,
// max-age-min työnkulussa) ohittaa varaajon, jos ajastin käynnisti
// työnkulun hiljattain -> ei tuplia.
export const SCHEDULE = [
  // 2026-11-11: alert-dryrun.yml (ntfy-kuivaharjoitus, päättyi 6.11.) poistettu; tilalle FCM-hälytysajo 30 min (päätös 38).
  // alert-fcm.yml:n oma varajastus (cron xx.17) + vahti 60 min jäävät; concurrency-ryhmä alert-fcm sarjoittaa ajot.
  {wf: 'alert-fcm.yml',          every: 30, offset: 5},                                       // hälytysajo (FCM) xx.05 ja xx.35
  // Päätös 55 (2026-11-15): kamerat 15 min, kun jollain kameralla on pimeää (aurinko < CAMERA_DARK_DEG),
  // muuten tasatunnein (lightEvery). Ennen 10 min. Ks. cameraAreaDark() alla ja OHJE-ajastin.md.
  {wf: 'camera-status.yml',      every: 15, offset: 0, lightEvery: 60},                    // kameroiden tila
  // Päätös 86 (2026-11-23): avoimen datan 00z/12z-ajo ei ollut koskaan valmis klo 07.15/19.15 (julkaisu ~R+8 h 30 min,
  // e7d sai sen 08.25) -> 08.30 ja 20.30 (tuuli 5 min myöhemmin). 06z/18z (lyhyt ajo, valmis ~R+7 h 20 min) ennallaan 13.15/01.15.
  {wf: 'pilvidata-ecmwf.yml',    hours: [1, 13], minute: 15},                                 // ECMWF 06z/18z
  {wf: 'pilvidata-ecmwf.yml',    hours: [8, 20], minute: 30},                                 // ECMWF 00z/12z (päätös 86)
  {wf: 'wind-ecmwf.yml',         hours: [1, 13], minute: 20},
  {wf: 'wind-ecmwf.yml',         hours: [8, 20], minute: 35},
  {wf: 'ecmwf-7d.yml',           hours: [8, 20], minute: 25},                                 // ECMWF 7 vrk 2x vrk
  {wf: 'pilvidata-harmonie.yml', hours: [2, 5, 8, 11, 14, 17, 20, 23], minute: 25},           // HARMONIE 3 h
  {wf: 'wind-harmonie.yml',      hours: [2, 5, 8, 11, 14, 17, 20, 23], minute: 35},
  // Päätös 86: lisähaku ~R+3 h 35 min (mitattu: ajo 21 valmis ~2 h 30 min, ajo 00 ~4 h 30 min, muut ~3 h 30 min);
  // R+2 h 25 min -haut jäävät (ajo 21 tulee niillä). FMI ei kerro ajoaikaa etukäteen -> mittaukseen perustuva.
  {wf: 'pilvidata-harmonie.yml', hours: [0, 3, 6, 9, 12, 15, 18, 21], minute: 35},
  {wf: 'wind-harmonie.yml',      hours: [0, 3, 6, 9, 12, 15, 18, 21], minute: 45},
  {wf: 'pilvidata-icon_eu.yml',  hours: [2, 5, 8, 11, 14, 17, 20, 23], minute: 55},           // ICON-EU 3 h (DWD ~2 h 45 min viive)
  {wf: 'wind-icon_eu.yml',       hours: [2, 5, 8, 11, 14, 17, 20, 23], minute: 55},
  // Päätös 86 kohta 4 (2026-11-24): pääajot (00/06/12/18, ennuste +120 h) valmistuvat DWD:llä 2 h 57 min – 3 h 02 min
  // ajon alusta (mitattu 23. ja 24.11., 16 ajoa; väliajot 2 h 47–51 min) -> R+2 h 55 min -haku jää niiltä aina tyhjäksi.
  // Lisähaut R+3 h 05 min ja varalla R+3 h 20 min; xx.55-haut jäävät (väliajot). run_check ohittaa, jos ajo jo julkaistu.
  {wf: 'pilvidata-icon_eu.yml',  hours: [3, 9, 15, 21], minute: 5},
  {wf: 'wind-icon_eu.yml',       hours: [3, 9, 15, 21], minute: 5},
  {wf: 'pilvidata-icon_eu.yml',  hours: [3, 9, 15, 21], minute: 20},
  {wf: 'wind-icon_eu.yml',       hours: [3, 9, 15, 21], minute: 20},
  // GFS (NOAA, päätös 120 kohta 6 + päätös 161, 14.12.2026): ajot 00/06/12/18 UTC, askel 48 säilössä ajo + 3 h 46 min (mediaani,
  // 82 ajoa) -> haku R+3 h 55 min ja uusinta R+4 h 25 min, tuuli 5 min myöhemmin (docs/raportit/GFS-VIIDES-MALLI-1.md 2.4).
  {wf: 'pilvidata-gfs.yml',      hours: [3, 9, 15, 21], minute: 55},
  {wf: 'pilvidata-gfs.yml',      hours: [4, 10, 16, 22], minute: 25},
  {wf: 'wind-gfs.yml',           hours: [4, 10, 16, 22], minute: 0},
  {wf: 'wind-gfs.yml',           hours: [4, 10, 16, 22], minute: 30},
  {wf: 'pilvidata-edited.yml',   every: 60, offset: 25},                                      // FMI editoitu (IL), tunnin välein xx.25 (ainoa haku; xx.50 poistettu 25.11., päätös 86 kohta 3)
  {wf: 'pilvidata-median.yml',   every: 60, offset: 45},                                      // mallien mediaani xx.45 (päätös 179): IL xx.25 julkaistu; ohittaa, jos lähdeajot samat
  {wf: 'ennustevertailu.yml',    every: 60, offset: 30},                                      // ennustevertailuloki xx.30 (2026-10-27, väliaikainen, MUISTIO-selvitykset.md)
  {wf: 'kpcal-loki.yml',         every: 60, offset: 30},                                      // kalibrointiloki xx.30 (vaihe 3, 2026-11-23: erotettu ennustevertailusta)
  // Päätös 125 (2026-12-06): FMI:n R-luku (päivittyy 5 min, 10 min ikkuna) talteen 10 min välein, VAIN kun jollain
  // R-asemalla on pimeää (darkOnly: R_POINTS, aurinko < -6°); keskikesällä vain Tarton lyhyt hämärä. Loki haaraan rindeksi-loki.
  {wf: 'rindeksi-loki.yml',      every: 10, offset: 0, darkOnly: 'r'},                         // R-lukuloki xx.00, xx.10, ...
  {wf: 'r2-valvonta.yml',        every: 60, offset: 50},                                      // R2-varajakelun valvonta xx.50 (Julkaisutarkastus 3, V1; vain lukee)
];

// Pagesiin julkaisevat työnkulut (vaihe 3, 2026-11-23, Julkaisutarkistus 2 kohta 3.1): enintään PAGES_MAX_PER_HOUR
// käynnistystä tunnissa (tests/ajastin.test.mjs), pahimmassa tapauksessa = jokainen ajo julkaisee. Datatyönkulut
// julkaisevat nyt vain uudesta ajosta ja kameratila vain tilan muuttuessa, joten todellinen määrä on pienempi.
export const PAGES_PUBLISHERS = ['camera-status.yml', 'pilvidata-ecmwf.yml', 'wind-ecmwf.yml', 'ecmwf-7d.yml', 'pilvidata-harmonie.yml',
  'wind-harmonie.yml', 'pilvidata-icon_eu.yml', 'wind-icon_eu.yml', 'pilvidata-edited.yml', 'pilvidata-gfs.yml', 'wind-gfs.yml', 'pilvidata-median.yml'];
// Päätös 86 (2026-11-23): 10 -> 13. Luku on käynnistysten pahin tapaus (klo 08 ja 20 UTC: kamerat 4, ECMWF 2, e7d 1,
// HARMONIE 2, ICON-EU 2, IL 2); julkaisuja syntyy vain uusista ajoista (run_check), joten todellinen määrä on pienempi.
// GitHub Pagesin pehmeä raja 10 rakennusta tunnissa voi pahimmillaan viivästää rakennusta näinä tunteina.
export const PAGES_MAX_PER_HOUR = 13;

// Kameratahti (päätös 55, 2026-11-15). Raja: auringon korkeus -6° (sama kuin sovelluksen
// SUN_DARK_DEG / darknessFactor). Pimeää = aurinko alle rajan VÄHINTÄÄN YHDELLÄ kameralla.
// Päätöksen teksti mainitsee pohjoisimman ja eteläisimmän pisteen, mutta kamerat ulottuvat
// Siperiasta (111 °E) Kanadaan (-114 °E), joten kaksi pistettä ei kata pituusasteita: vuoden
// 15 min ruuduista 19 % on pimeitä jollain kameralla mutta valoisia kummassakin ääripisteessä
// (esim. 1.9.: 38 vs. 91 pimeää ruutua). Tarkoitus "15 min tahti alkaa, kun pimeys alkaa missä
// tahansa kamera-alueella" toteutuu vain kaikilla kameroilla. Lista = data/cameras.json
// (tests/ajastin.test.mjs tarkistaa, että ne täsmäävät). Uusi kamera -> lisää tähän.
export const CAMERA_DARK_DEG = -6;
export const CAMERA_POINTS = [
  [67.888, 24.882],   // levi,
  [69.05, 20.79],   // kilpisjarvi,
  [66.578, 26.015],   // apukka,
  [66.08, 28.17],   // posio,
  [69.75, 20.6],   // lyngen-north,
  [64.14, -21.9],   // aurora-reykjavik,
  [67.42, 26.6],   // sodankyla,
  [67.139, 26.896],   // luosto,
  [64.26, 23.95],   // kalajoki,
  [65.03, 25.41],   // oulu-nallikari,
  [69.9418, 27.2102],   // utsjoki,
  [64.19, -51.68],   // nuuk,
  [72.79, -56.13],   // upernavik,
  [69.24, -51.06],   // ilulissat,
  [62.254, 26.596],   // hankasalmi,
  [78.148, 16.043],   // longyearbyen-kho,
  [66.959, 19.81],   // porjus,
  [65.95, 111.51],   // aikhal,
  [60.006, -111.93],   // fort-smith,
  [56.35, -94.66],   // gillam,
  [62.45, -114.37],   // yellowknife-auroramax,
  [48.0, -88.9],   // isle-royale,
  [68.3617, 18.7234],   // abisko-aurora-sky-station,
  [67.7871, 24.8911],   // levi-iglut,
  [69.65, 18.96],   // tromso,
  [66.33, 22.84],   // overkalix,
  [65.87, -17.42],   // adaldalshraun,
  [64.26, -21.13],   // golden-circle,
  [69.908, 27.027],   // utsjoki-2,
  [58.73, -93.82],   // churchill,
  [64.878, -147.8662],   // fairbanks-explore,
  [64.9406, -147.9906],   // fairbanks-aurora-camp,
  [60.72, -135.05],   // yukon-kaleido,
  [65.73, -19.11],   // holar,
  [66.8247, 24.8734],   // rattosjarvi,
  [71.11, 25.82],   // skarsvag,
  [65.846, 24.147],   // tornio,
  [65.614, 27.585],   // iso-syote,
  [66.5, 25.73],   // aurora-alert-realtime,
  [45.63, -72.96],   // st-hyacinthe,
  [67.841, 20.411],   // kiruna-irf
];

// R-lukulokin asemat (päätös 125): Ilmatieteen laitoksen R-luvun asemat pohjoisimmasta eteläisimpään
// (Kevo, Kilpisjärvi, Nurmijärvi, Tartto). Pimeää jollain näistä -> rindeksi-loki.yml ajetaan.
export const R_POINTS = [[69.76, 27.01], [69.02, 20.79], [60.51, 24.66], [58.26, 26.46]];
const DARK_ONLY = {r: R_POINTS};

// Auringon korkeus asteina (sama kaava kuin aurora-core.js sunAltitude, testi vertaa).
export function sunAltitude(date, lat, lon){
  const rad = Math.PI / 180;
  const d = (date / 86400000) - 10957.5;
  const g = rad * (357.529 + 0.98560028 * d);
  const q = 280.459 + 0.98564736 * d;
  const L = rad * (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
  const e = rad * (23.439 - 0.00000036 * d);
  const RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const GMST = (18.697374558 + 24.06570982441908 * d) % 24;
  const LST = rad * ((GMST * 15 + lon) % 360);
  const H = LST - RA;
  return Math.asin(Math.sin(rad * lat) * Math.sin(dec) + Math.cos(rad * lat) * Math.cos(dec) * Math.cos(H)) / rad;
}
export function cameraAreaDark(timeMs, points = CAMERA_POINTS, deg = CAMERA_DARK_DEG){
  return points.some(([lat, lon]) => sunAltitude(timeMs, lat, lon) < deg);
}

// Herätyksen nimellisaika (ms) -> työnkulut, jotka käynnistetään.
// Cloudflaren scheduledTime on cronin nimellisaika, ei todellinen herätys.
export function dueWorkflows(timeMs, schedule = SCHEDULE){
  const d = new Date(timeMs);
  const h = d.getUTCHours(), m = Math.floor(d.getUTCMinutes() / 5) * 5, mod = h * 60 + m;
  const nominal = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m);
  let dark;   // lasketaan vain tarvittaessa
  const every = s => s.lightEvery && !(dark ??= cameraAreaDark(nominal)) ? s.lightEvery : s.every;
  const darkOk = s => !s.darkOnly || DARK_ONLY[s.darkOnly].some(([lat, lon]) => sunAltitude(nominal, lat, lon) < CAMERA_DARK_DEG);
  return schedule.filter(s => darkOk(s) && (s.every
    ? (mod - (s.offset || 0)) % every(s) === 0 && mod >= (s.offset || 0)
    : s.hours.includes(h) && s.minute === m)).map(s => s.wf);
}

// Ajossa oleva tai jonossa oleva ajo (mainilla) -> ei käynnistetä uutta
// (työnkulkujen cancel-in-progress perisi muuten keskeneräisen ajon).
export const ACTIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);
// Haamuajo (päätös 155, 11.12.2026): GitHub voi jättää workflow_dispatch-ajon tilaan queued pysyvästi (7.12.2026 kameratila ja
// R-lukuloki, cancel vastasi 409 "not been queued yet") -> ajastin ohitti työnkulun päiväkausia. Yli ACTIVE_MAX_AGE_MS vanhaa
// keskeneräistä ajoa ei lasketa (työnkulkujen aikaraja enintään 30 + 15 min).
export const ACTIVE_MAX_AGE_MS = 3 * 3600e3;
export function hasActiveRun(runsJson, nowMs = Date.now()){
  return (runsJson.workflow_runs || []).some(r => ACTIVE.has(r.status) &&
    !(r.created_at && nowMs - Date.parse(r.created_at) > ACTIVE_MAX_AGE_MS));
}

// ── Hälytysajon pysähtymisen valvonta (päätös 118, 2.12.2026, Hälytystarkastus 1 K4) ──
// Hälytysajo (alert-fcm.yml) tallentaa tilansa haaraan halytys-fcm-tila JOKA ajolla, kun jossakin alueen ruudussa on pimeää
// (scripts/alert-fcm.mjs --gate). Jos haaran viimeisin commit on pimeällä yli maxAgeMin vanha, ajot ovat pysähtyneet
// (GitHub Actions alhaalla, avain vanhentunut, tilin liputus, työnkulku rikki) eikä yksikään hälytys lähde. Valvonta on
// tässä Workerissa, EI GitHub Actionsissa: sen pitää toimia juuri silloin, kun Actions ei toimi.
// Alue ja ruutukoko = aurora-core.js ALERT_REGION / ALERT_CELL (tests/ajastin.test.mjs vertaa).
export const ALERT_REGION = {lat0: 58, lat1: 72, lon0: -1, lon1: 35};
export const ALERT_CELL = {dLat: 0.5, dLon: 1};
export const ALERT_WATCH = {
  branch: 'halytys-fcm-tila',
  maxAgeMin: 60,      // commit tätä vanhempi pimeällä = katko (ajot 30 min välein -> kaksi ajoa jäänyt väliin)
  darkLeadMin: 75,    // pimeää pitää olla ollut näin kauan (illan ensimmäiset ajot ehtivät tulla) ennen kuin ikää arvioidaan
  readFailMax: 12,    // näin monta peräkkäistä epäonnistunutta tilan lukua (5 min välein = 1 h) pimeällä = katko
};
// Sama ehto kuin hälytysajon esitarkistus (FcmAlerts.runNeed): aurinko alle −6° vähintään yhden ruudun keskipisteessä.
export function alertAreaDark(timeMs, region = ALERT_REGION, cell = ALERT_CELL, deg = CAMERA_DARK_DEG){
  for(let lat = region.lat0; lat < region.lat1 - 1e-9; lat += cell.dLat)
    for(let lon = region.lon0; lon < region.lon1 - 1e-9; lon += cell.dLon)
      if(sunAltitude(timeMs, lat + cell.dLat / 2, lon + cell.dLon / 2) < deg) return true;
  return false;
}
// Puhdas päätös. nowMs = herätys, commitMs = tilahaaran viimeisimmän commitin aika (null = lukeminen epäonnistui),
// prev = edellinen tallennettu tila {down, since, fails} (tai null). Palauttaa {state, mail}: mail 'down' = katko alkoi
// (yksi viesti), 'up' = ajot palasivat (yksi viesti), null = ei viestiä. state tallennetaan vain, jos se muuttui (changed).
export function watchDecide({nowMs, commitMs, prev, cfg = ALERT_WATCH, dark = alertAreaDark}){
  const p = {down: false, since: null, fails: 0, ...(prev || {})};
  const expected = dark(nowMs) && dark(nowMs - cfg.darkLeadMin * 60e3);
  const next = {...p};
  let mail = null, why = '';
  if(commitMs == null){
    next.fails = expected ? p.fails + 1 : 0;
    if(expected && !p.down && next.fails >= cfg.readFailMax){ next.down = true; next.since = nowMs; mail = 'down'; why = 'read'; }
  } else {
    next.fails = 0;
    const ageMin = (nowMs - commitMs) / 60e3;
    if(p.down){
      // Paluu: uusi commit katkon alkamisen jälkeen (tai tuore commit, jos katko todettiin lukuvirheestä).
      if(commitMs > p.since || ageMin <= cfg.maxAgeMin){ next.down = false; next.since = null; mail = 'up'; }
    } else if(expected && ageMin > cfg.maxAgeMin){ next.down = true; next.since = nowMs; mail = 'down'; why = 'age'; }
  }
  const changed = next.down !== p.down || next.since !== p.since || next.fails !== p.fails;
  return {state: next, mail, why, expected, changed, ageMin: commitMs == null ? null : Math.round((nowMs - commitMs) / 60e3)};
}
// Viestin otsikko ja teksti (suomeksi, ei salaisuuksia eikä osoitteita).
export function watchMailText(kind, {nowMs, commitMs, why, since, repo}){
  const iso = ms => ms == null ? 'ei tiedossa' : new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const runs = 'https://github.com/' + repo + '/actions/workflows/alert-fcm.yml';
  if(kind === 'test') return {subject: 'Aurora Atlas: valvonnan testiviesti', text: 'Hälytysajon valvonnan sähköposti toimii.\nLähetetty ' + iso(nowMs) + '.\n'};
  if(kind === 'up') return {subject: 'Aurora Atlas: hälytysajot palasivat',
    text: 'Hälytysajo tallensi tilansa jälleen ' + iso(commitMs) + '.\nKatko todettiin ' + iso(since) + '.\n\nAjot: ' + runs + '\n'};
  return {subject: 'Aurora Atlas: hälytysajot pysähtyneet',
    text: (why === 'read'
      ? 'Hälytysajon tilaa (haara ' + ALERT_WATCH.branch + ') ei ole voitu lukea GitHubista tuntiin, vaikka alueella on pimeää.\n'
      : 'Hälytysajon viimeisin tallennus on ' + iso(commitMs) + ' (yli ' + ALERT_WATCH.maxAgeMin + ' min sitten), vaikka alueella on pimeää.\n') +
      'Hälytyksiä ei lähde ennen kuin ajot palaavat. Todettu ' + iso(nowMs) + '.\n\n' +
      'Tarkista: ' + runs + '\n- GitHub Actionsin tila (githubstatus.com)\n- ajastimen avain GH_DISPATCH_TOKEN (OHJE-ajastin.md "Avaimen uusiminen")\n' +
      '- repon muuttuja ALERT_FCM = on\n\nSeuraava viesti tulee, kun ajot palaavat.\n'};
}
// RFC 5322 -viesti (teksti, UTF-8, base64) Cloudflaren send_email-sidonnalle.
export function mimeMessage({from, to, subject, text, nowMs, id}){
  const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const body = b64(text).replace(/(.{76})/g, '$1\r\n');
  return ['From: Aurora Atlas -valvonta <' + from + '>', 'To: <' + to + '>', 'Subject: =?UTF-8?B?' + b64(subject) + '?=',
    'Message-ID: <' + id + '@' + from.split('@')[1] + '>', 'Date: ' + new Date(nowMs).toUTCString().replace('GMT', '+0000'),
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', body, ''].join('\r\n');
}
