/* Revontulihälytysten toimitus Firebase Cloud Messagingilla (2026-11-02, päätökset 29 ja 30, vaihe 1).
   - Lähetys AIHEESEEN (topic) = sijaintiruutu + kieli + laukaisin + herkkyysluokka (päätös 56; aurora-core.js ALERT_CELL / alertTopic). Palvelin ei tiedä
     laitteita, paikkoja eikä koordinaatteja: puhelin tilaa ruutunsa aiheen itse (index.html alertsSync).
   - Tunnistus: Googlen palvelutili (FCM_SERVICE_ACCOUNT, JSON) -> OAuth2-tunnus (JWT RS256, WebCrypto) ->
     FCM HTTP v1 (projects/<id>/messages:send). Avain VAIN salaisuuksissa (päätös 18), ei lokiin.
   - WebCrypto (globalThis.crypto.subtle) -> sama koodi Nodessa (20+) ja Cloudflare Workerissa (vaihe 2).
   - Viestin data {rv:'1', ver, cell, view}: sovellus avaa napautuksesta oikean paikan ja välilehden (alertsOpen).
   EI hälytyslogiikkaa: milloin ja kenelle lähetetään (kynnykset, ajastus, tiheysraja) on vaihe 2 (7.11. jälkeen).
   Testi: scripts/fcm-test.mjs + .github/workflows/fcm-testi.yml. Ks. OHJE-fcm.md. */
(function(root){
'use strict';

const OAUTH_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const ANDROID_CHANNEL = 'aurora';   // sama kuin index.html alertsInitNative + AndroidManifest

// Testi-ilmoituksen tekstit (vaihe 1). Varsinaiset hälytystekstit vaiheessa 2.
const TEST_TEXT = {
  fi: {title: 'Revontulihälytys (testi)', body: 'Testi-ilmoitus alueellesi. Napauta avataksesi Tänä yönä -näkymän.'},
  en: {title: 'Aurora alert (test)', body: 'Test notification for your area. Tap to open Tonight.'},
  zh: {title: '极光提醒（测试）', body: '你所在区域的测试通知。点击打开“今晚”。'},
};

function parseServiceAccount(json){
  let sa;
  try{ sa = typeof json === 'string' ? JSON.parse(json) : json; }catch(e){ throw new Error('FCM_SERVICE_ACCOUNT ei ole kelvollista JSONia'); }
  for(const k of ['project_id', 'client_email', 'private_key'])
    if(!sa || typeof sa[k] !== 'string' || !sa[k]) throw new Error('FCM_SERVICE_ACCOUNT: kenttä ' + k + ' puuttuu');
  return sa;
}
const b64url = buf => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for(const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlJson = o => b64url(new TextEncoder().encode(JSON.stringify(o)));
function pemToDer(pem){
  const b = atob(String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const out = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
// Allekirjoitettu JWT OAuth2-tunnuksen pyyntöön (RFC 7523).
async function signJwt(sa, nowSec = Math.floor(Date.now() / 1000)){
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if(!subtle) throw new Error('WebCrypto puuttuu (Node 20+ tai Worker)');
  const key = await subtle.importKey('pkcs8', pemToDer(sa.private_key), {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const head = b64urlJson({alg: 'RS256', typ: 'JWT'});
  const claims = b64urlJson({iss: sa.client_email, scope: SCOPE, aud: OAUTH_URL, iat: nowSec, exp: nowSec + 3600});
  const sig = await subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claims));
  return head + '.' + claims + '.' + b64url(sig);
}
async function accessToken(sa, fetchFn = fetch){
  const jwt = await signJwt(sa);
  const r = await fetchFn(OAUTH_URL, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + jwt});
  const j = await r.json().catch(() => ({}));
  if(!r.ok || !j.access_token) throw new Error('OAuth2-tunnus epäonnistui: HTTP ' + r.status + ' ' + (j.error || '') + ' ' + (j.error_description || ''));
  return j.access_token;
}
const ALERT_THREAD = 'rv-alerts';
// FCM HTTP v1 -viesti aiheeseen. data-arvot merkkijonoina (FCM vaatii).
// dataOnlyAndroid (hälytykset, päätös 36): Androidille data-viesti (title/body datassa), jonka sovellus näyttää itse
// (android AlertMessagingService); iOS:lle näkyvä ilmoitus apns.aps.alert. Päätös 58 (16.11.2026): ei palautepainikkeita
// ilmoituksessa -> ei iOS-kategoriaa (RV_FEEDBACK); vastaus vain sääraportissa 90 min – 15 h hälytyksestä.
// Päätös 118 (2.12.2026): elinaika 60 min (ennen 3 h), sama Androidin ttl ja apns-expiration: "revontulia voi näkyä nyt"
// ei saa saapua tunteja myöhässä puhelimeen, joka oli yhteydettä.
const ALERT_TTL_SEC = 3600;
function buildMessage({topic, title, body, data = {}, ttlSec = ALERT_TTL_SEC, dataOnlyAndroid = false}){
  if(!/^[a-zA-Z0-9-_.~%]{1,900}$/.test(String(topic || ''))) throw new Error('virheellinen aihe: ' + topic);
  const d = {rv: '1'};
  for(const [k, v] of Object.entries(data)) if(v != null) d[k] = String(v);
  // Päätös 60 (17.11.2026): kaikki hälytykset samaan iOS-ryhmään (thread-id ALERT_THREAD, Androidilla sama ryhmäavain),
  // muut viestit ruuduittain kuten ennen.
  const aps = {sound: 'default', 'thread-id': d.aid ? ALERT_THREAD : 'rv-' + (d.cell || 'x'),
    // Päätös 61 (18.11.2026): iOS:n Notification Service Extension lisää paikan nimen otsikkoon laitteessa
    // (vaihe 2); ilman laajennusta iOS ohittaa kentän, joten vanhoille sovelluksille harmiton.
    ...(d.aid ? {'mutable-content': 1} : {})};
  const apns = {headers: {'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + ttlSec)}, payload: {aps}};
  if(dataOnlyAndroid){
    aps.alert = {title, body};
    return {message: {topic, data: {...d, title, body}, android: {priority: 'high', ttl: ttlSec + 's'}, apns}};
  }
  return {message: {topic, notification: {title, body}, data: d,
    android: {priority: 'high', ttl: ttlSec + 's', notification: {channel_id: ANDROID_CHANNEL, tag: 'rv-' + (d.cell || 'x')}}, apns}};
}
// Hälytystunnisteen allekirjoitus palautetta varten (päätös 36, väärinkäytön esto): vastaanotto-Worker hyväksyy vain
// palvelimen lähettämät hälytykset. HMAC-SHA256(avain, aid|sentAt), 16 tavua base64url. Avain VAIN salaisuuksissa
// (GitHub: PALAUTE_AVAIN_FCM, Cloudflare: sama arvo Workerin salaisuutena), ei repoon.
async function signAlert(key, aid, sentAt){
  const subtle = globalThis.crypto.subtle;
  const k = await subtle.importKey('raw', new TextEncoder().encode(key), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = await subtle.sign('HMAC', k, new TextEncoder().encode(aid + '|' + sentAt));
  return b64url(new Uint8Array(sig).slice(0, 16));
}
async function send(sa, msg, {token, fetchFn = fetch} = {}){
  const tok = token || await accessToken(sa, fetchFn);
  const r = await fetchFn('https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(sa.project_id) + '/messages:send', {
    method: 'POST', headers: {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}, body: JSON.stringify(msg)});
  const j = await r.json().catch(() => ({}));
  if(!r.ok){
    const e = new Error('FCM-lähetys epäonnistui: HTTP ' + r.status + ' ' + ((j.error && (j.error.status + ' ' + j.error.message)) || ''));
    e.status = r.status;
    const ra = r.headers && typeof r.headers.get === 'function' ? parseFloat(r.headers.get('retry-after')) : NaN;
    if(Number.isFinite(ra)) e.retryAfterSec = ra;
    throw e;
  }
  return j.name;   // projects/<id>/messages/<tunnus>
}
// Päätös 56 (lisäys 2): ylikuormitus (429, FCM:n 1 000 samanaikaisen aihejakelun raja) ja tilapäiset virheet (500, 502,
// 503, 504) yritetään uudelleen; Retry-After kunnioitetaan, muuten eksponentiaalinen odotus satunnaisella lisällä.
const SEND_RETRY = {attempts: 6, baseMs: 1000, maxMs: 30000, statuses: [429, 500, 502, 503, 504]};
const retryable = e => !!e && (SEND_RETRY.statuses.includes(e.status) || e.status == null);   // null = verkkovirhe
async function sendWithRetry(sa, msg, {token, fetchFn = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), onRetry} = {}){
  let last;
  for(let a = 1; a <= SEND_RETRY.attempts; a++){
    try{ return await send(sa, msg, {token, fetchFn}); }
    catch(e){
      last = e;
      if(!retryable(e) || a === SEND_RETRY.attempts) break;
      const wait = e.retryAfterSec != null ? Math.min(SEND_RETRY.maxMs, e.retryAfterSec * 1000)
        : Math.min(SEND_RETRY.maxMs, SEND_RETRY.baseMs * 2 ** (a - 1) * (1 + Math.random() * 0.5));
      if(onRetry) onRetry(e, a, wait);
      await sleep(wait);
    }
  }
  last.attempts = SEND_RETRY.attempts;
  throw last;
}
// Hälytyksen viestit kielittäin (päätös 36): SAMA rakennus oikealle ajolle (scripts/alert-fcm.mjs) ja testille
// (scripts/fcm-test.mjs). alert = FcmAlerts.evaluateCells-tulos {type, cell (+tz), night, pct, ok, avail, kp, best}.
// Androidille data-viesti (sovellus näyttää ilmoituksen itse), iOS:lle aps.alert (päätös 58: ei palautepainikkeita).
// Data: ver, cell, view ('now'), kind (tyyppi, vain palautteeseen), aid (= tyyppi-ruutu-yö), sentAt, sig (palaute-Worker
// hyväksyy vain allekirjoitetut) ja sääraportti r_* (päätös 42).
// titleSuffix(lang): testin merkintä otsikon perään.
async function alertMessages({core, texts, alerts, alert, sentAt, key = '', langs, titleSuffix}){
  const aid = alerts.alertId(alert), sig = key ? await signAlert(key, aid, sentAt) : '';
  return (langs || texts.LANGS).map(lang => {
    const tx = alerts.alertTexts(texts, alert, lang);
    const title = titleSuffix ? tx.title + ' ' + titleSuffix(lang) : tx.title;
    // Päätös 56: aihe = ruutu + kieli + laukaisin + tiukin ylittynyt luokka (puhelin tilaa oman luokkansa ja tiukemmat).
    return buildMessage({topic: core.alertTopic(alert.cell, lang, alert.trig, alert.lv), title, body: tx.body, dataOnlyAndroid: true,
      data: {ver: alert.cell.ver, cell: alert.cell.key, view: 'now', kind: alert.type, aid, sentAt, ...(sig ? {sig} : {}),
        ...reportData(alert.report)}});
  });
}
// Sääraportin arvot dataan (päätös 42): merkkijonoina, tyhjät pois. Avaimet r_* (ei törmää muihin kenttiin).
// pct näkyvyys-%, at arvioitu aika (ISO), cloud pilvisyys-%, ok/avail mallit, bz/bt nT, kp. Lähetysaika = sentAt.
// lv = herkkyysluokka h|n|v, south = Bz etelässä min (päätös 56).
// pcc = kalibroitu Mahdollisuus (päätös 177, 21.12.2026): sovellus 1.1 näyttää sen, 1.0 lukee vain pct:n.
const REPORT_KEYS = ['pct', 'pcc', 'at', 'cloud', 'ok', 'avail', 'bz', 'bzm', 'bt', 'kp', 'trig', 'lv', 'south'];   // bzm = Bz 10 min keskiarvo (päätös 63); trig: now | bz (kp vanha, päätös 52)
function reportData(r){
  const out = {};
  if(r) for(const k of REPORT_KEYS) if(r[k] != null && r[k] !== '') out['r_' + k] = String(r[k]);
  return out;
}
// Vanha kiinteä testiviesti (vaihe 1), ei enää fcm-testi.yml:n käytössä (11.11.: testi käyttää alertMessagesia).
// Testiviestit ruudulle kaikilla (tai annetuilla) kielillä. core = AuroraCore.
function testMessages(core, lat, lon, {langs, view = 'night'} = {}){
  const cell = core.alertCell(lat, lon);
  if(!cell) throw new Error('virheellinen sijainti ' + lat + ', ' + lon);
  return (langs || core.ALERT_CELL.langs).map(l => {
    const tx = TEST_TEXT[l] || TEST_TEXT.en;
    // Päätös 56: Varma-luokan Nyt-aihe tavoittaa kaikki Nyt-hälytyksen tilaajat (jokainen luokka tilaa v:n).
    return buildMessage({topic: core.alertTopic(cell, l, 'now', 'v'), title: tx.title, body: tx.body,
      data: {ver: cell.ver, cell: cell.key, view, kind: 'test'}});
  });
}

root.AuroraFcm = {ALERT_TTL_SEC, OAUTH_URL, SCOPE, ANDROID_CHANNEL, TEST_TEXT, ALERT_THREAD, signAlert, parseServiceAccount, signJwt, accessToken, buildMessage, alertMessages, reportData, REPORT_KEYS, send, sendWithRetry, SEND_RETRY, testMessages};
if(typeof module !== 'undefined' && module.exports) module.exports = root.AuroraFcm;
})(typeof globalThis !== 'undefined' ? globalThis : this);
