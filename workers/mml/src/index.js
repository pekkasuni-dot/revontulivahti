// Aurora-mml (päätös 149): GET /orto/{z}/{x}/{y}.jpg -> MML:n ortokuvatiili (WMTS, WGS84_Pseudo-Mercator).
// Avain salaisuudesta MML_API_KEY, lähetetään HTTP Basic -otsakkeessa (käyttäjätunnus = avain) -> ei osoitteeseen eikä lokiin.
// Tiilet ovat julkista aineistoa (CC BY 4.0), joten vastaus saa olla välimuistissa pitkään (selain + Cloudflaren reuna).
// caches.default tehoaa vain omalla verkkotunnuksella (workers.dev:llä ei) - selaimen välimuisti toimii silti.
import {ORTO, parseTilePath, tileAllowed, upstreamUrl, ESRI, parseEsriPath, esriAllowed, esriUrl, esriAuth} from './orto.js';

const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS'};
const text = (status, body, extra = {}) => new Response(body, {status, headers: {'content-type': 'text/plain; charset=utf-8', ...CORS, ...extra}});

export async function handle(request, env, ctx, fetchFn = fetch){
  const url = new URL(request.url);
  if(request.method === 'OPTIONS') return new Response(null, {status: 204, headers: CORS});
  if(request.method !== 'GET') return text(405, 'method');
  // Tila: kertoo vain, onko avain asetettu (ei avainta itseään).
  if(url.pathname === '/tila') return text(200, env.MML_API_KEY ? 'ok' : 'avain puuttuu', {'cache-control': 'no-store'});
  if(url.pathname.startsWith('/esri/')) return esri(url, env, ctx, fetchFn);
  const t = parseTilePath(url.pathname);
  if(!t) return text(404, 'not found');
  if(!tileAllowed(t)) return text(404, 'outside', {'cache-control': 'public, max-age=86400'});
  if(!env.MML_API_KEY) return text(503, 'config', {'cache-control': 'no-store'});
  const cache = typeof caches !== 'undefined' && caches.default, key = new Request(url.origin + url.pathname);
  if(cache){ const hit = await cache.match(key); if(hit) return hit; }
  let up;
  try{ up = await fetchFn(upstreamUrl(t), {headers: {authorization: 'Basic ' + btoa(env.MML_API_KEY + ':')}}); }
  catch(e){ return text(502, 'upstream', {'cache-control': 'no-store'}); }
  // 401/403 = avain väärä tai vanhentunut: ei välimuistiin, näkyy /tila- ja julkaisutarkistuksessa.
  if(!up.ok) return text(up.status === 404 ? 404 : 502, 'upstream ' + up.status, {'cache-control': up.status === 404 ? 'public, max-age=3600' : 'no-store'});
  const res = new Response(up.body, {status: 200, headers: {'content-type': up.headers.get('content-type') || 'image/jpeg',
    'cache-control': 'public, max-age=' + ORTO.maxAge + ', immutable', ...CORS}});
  if(cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
// Esri World Imagery (päätös 161): /esri/{z}/{x}/{y}.jpg ja /esri/attr (kuvalähteiden maininta palvelun metatiedoista).
async function esri(url, env, ctx, fetchFn){
  if(url.pathname === '/esri/tila') return text(200, env.ESRI_API_KEY ? 'ok' : 'avain puuttuu', {'cache-control': 'no-store'});
  if(!env.ESRI_API_KEY) return text(503, 'config', {'cache-control': 'no-store'});
  if(url.pathname === '/esri/attr'){
    let up;
    try{ up = await fetchFn(ESRI.upstream + '?f=json', {headers: esriAuth(env.ESRI_API_KEY)}); }
    catch(e){ return text(502, 'upstream', {'cache-control': 'no-store'}); }
    if(!up.ok) return text(502, 'upstream ' + up.status, {'cache-control': 'no-store'});
    let c = '';
    try{ c = String((await up.json()).copyrightText || ''); }catch(e){}
    return text(200, c.slice(0, 400), {'cache-control': 'public, max-age=' + ESRI.attrMaxAge});
  }
  const t = parseEsriPath(url.pathname);
  if(!t) return text(404, 'not found');
  if(!esriAllowed(t)) return text(404, 'outside', {'cache-control': 'public, max-age=86400'});
  let up;
  try{ up = await fetchFn(esriUrl(t), {headers: esriAuth(env.ESRI_API_KEY)}); }
  catch(e){ return text(502, 'upstream', {'cache-control': 'no-store'}); }
  // Esri palauttaa virheet myös JSONina tilalla 200 (esim. väärä avain): vain kuva hyväksytään.
  const ct = up.headers.get('content-type') || '';
  if(!up.ok || !/^image\//.test(ct)) return text(up.status === 404 ? 404 : 502, 'upstream ' + up.status + ' ' + ct, {'cache-control': up.status === 404 ? 'public, max-age=3600' : 'no-store'});
  return new Response(up.body, {status: 200, headers: {'content-type': ct, 'cache-control': 'public, max-age=' + ESRI.maxAge, ...CORS}});
}
export default {fetch: (request, env, ctx) => handle(request, env, ctx)};
