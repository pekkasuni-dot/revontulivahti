// Aurora-virheet (päätös 84, 22.11.2026): sovelluksen JS-virheiden vastaanotto, puhtaat funktiot (testit tests/virheet-worker.test.mjs).
// Vastaanotetaan VAIN: virheteksti (msg), pino (stack), sovelluksen versio (ver) ja alusta (platform). Ei laitetunnistetta,
// ei sijaintia, ei käyttäjän dataa. Sovellus siistii tekstit ennen lähetystä (sama sanitize), ja Worker siistii ne uudelleen:
// osoitteista jää vain tiedostonimi (ei kyselyosaa), desimaaliluvut (koordinaatit) ja pitkät numerosarjat korvataan merkillä #.
export const LIMITS = {
  bodyMax: 6000,       // tavua
  msgMax: 300,         // merkkiä
  stackMax: 2000,
  verMax: 24,
  ipPerDay: 20,        // ilmoitusta / vrk / IP-tiiviste (IP:tä ei tallenneta; tiiviste vain laskurin avaimessa 2 vrk)
  globalPerDay: 250,   // koko palvelu / vrk -> enintään ~3 KV-kirjoitusta ilmoitusta kohti = 750 < ilmaistason 1 000
  keepDays: 30,        // tallenteen säilytys
};
export const PLATFORMS = ['ios', 'android', 'web'];

// Osoitteet -> tiedostonimi (myös capacitor://localhost/..., https://.../esikatselu/<haara>/index.html?v=..).
const URL_RE = /\b(?:https?|capacitor|file|blob):\/\/[^\s)'"]+/g;
export function sanitize(s, max){
  let t = String(s == null ? '' : s);
  t = t.replace(URL_RE, u => { const m = /([^/?#]+)(?:[?#].*)?$/.exec(u); return m ? m[1] : 'url'; });
  t = t.replace(/-?\d+\.\d{3,}/g, '#').replace(/\d{6,}/g, '#');   // koordinaatit, aikaleimat, tunnisteet
  t = t.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  return t.length > max ? t.slice(0, max) : t;
}

export function parseReport(text){
  let o;
  try{ o = JSON.parse(text); }catch(e){ return {ok: false, error: 'json'}; }
  if(!o || typeof o !== 'object' || Array.isArray(o)) return {ok: false, error: 'json'};
  const msg = sanitize(o.msg, LIMITS.msgMax).trim();
  if(!msg) return {ok: false, error: 'msg'};
  const ver = String(o.ver == null ? '' : o.ver);
  if(!/^[\w.\-+]{1,24}$/.test(ver)) return {ok: false, error: 'ver'};
  if(!PLATFORMS.includes(o.platform)) return {ok: false, error: 'platform'};
  // Vain nämä neljä kenttää: kaikki muu (myös mahdolliset lat/lon tai tunnisteet) jätetään pois.
  return {ok: true, record: {msg, stack: sanitize(o.stack, LIMITS.stackMax), ver, platform: o.platform}};
}

export async function sha256b64(s){
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/[+/=]/g, c => ({'+': '-', '/': '_', '=': ''}[c]));
}
// Sama virhe samana päivänä = yksi avain (laskuri kasvaa): viesti + pinon ensimmäinen rivi + versio + alusta.
export async function errorKey(rec, day){
  const first = (rec.stack.split('\n').find(l => l.trim()) || '').trim();
  return 'e:' + day + ':' + (await sha256b64(rec.msg + '|' + first + '|' + rec.ver + '|' + rec.platform)).slice(0, 16);
}
