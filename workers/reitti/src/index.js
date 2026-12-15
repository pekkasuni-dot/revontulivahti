// Aurora-reitti: GET /reitti?p=lon,lat;lon,lat;... -> {c, w, km, min, legs} (ajoreitti autolla, openrouteservice/HeiGIT).
// Avain salaisuudesta ORS_API_KEY, lähetetään Authorization-otsakkeessa -> ei osoitteeseen, lokiin eikä sovellukseen.
// Workers Logs pois (wrangler.toml): pyyntöjen koordinaatteja ei tallenneta.
import {REITTI, ISO, parsePts, upstreamBody, shapeRoute, parseIso, isoBody, shapeIso} from './reitti.js';

const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS'};
const text = (status, body, extra = {}) => new Response(body, {status, headers: {'content-type': 'text/plain; charset=utf-8', ...CORS, ...extra}});
const NOSTORE = {'cache-control': 'no-store'};

export async function handle(request, env, ctx, fetchFn = fetch){
  const url = new URL(request.url);
  if(request.method === 'OPTIONS') return new Response(null, {status: 204, headers: CORS});
  if(request.method !== 'GET') return text(405, 'method');
  if(url.pathname === '/tila') return text(200, env.ORS_API_KEY ? 'ok' : 'avain puuttuu', NOSTORE);
  if(url.pathname === '/isokroni') return isokroni(url, env, ctx, fetchFn);
  if(url.pathname !== '/reitti') return text(404, 'not found');
  const pts = parsePts(url.searchParams.get('p'));
  if(!pts) return text(400, 'points', NOSTORE);
  if(!env.ORS_API_KEY) return text(503, 'config', NOSTORE);
  const cache = typeof caches !== 'undefined' && caches.default;
  const key = new Request(url.origin + '/reitti?p=' + pts.map(q => q.join(',')).join(';'));
  if(cache){ const hit = await cache.match(key); if(hit) return hit; }
  let up;
  try{
    up = await fetchFn(REITTI.upstream, {method: 'POST', headers: {authorization: env.ORS_API_KEY, 'content-type': 'application/json',
      accept: 'application/geo+json, application/json'}, body: JSON.stringify(upstreamBody(pts))});
  }catch(e){ return text(502, 'upstream', NOSTORE); }
  // 404 = paikalle ei löydy tietä (snapM) tai reittiä; 403/429 = kiintiö täynnä; 401 = avain väärä.
  if(!up.ok){
    const st = up.status === 404 ? 422 : up.status === 403 || up.status === 429 ? 503 : 502;
    // ORS:n virhekoodi (esim. 2010 = ei tietä säteellä) runkoon diagnostiikkaa varten (ei koordinaatteja, ei avainta).
    let code = '';
    try{ const j = await up.json(); const c = j && j.error && j.error.code; if(Number.isInteger(c)) code = ' ' + c; }catch(e){}
    return text(st, 'upstream ' + up.status + code, NOSTORE);
  }
  let out;
  try{ out = shapeRoute(await up.json()); }catch(e){ out = null; }
  if(!out) return text(502, 'shape', NOSTORE);
  const res = new Response(JSON.stringify(out), {status: 200, headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=' + REITTI.maxAge, ...CORS}});
  if(cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
// Isokronit (päätös 165): GET /isokroni?p=lon,lat&min=15,30,45,60 -> {r: [{min, polys}]}. Virheet kuten /reitti.
async function isokroni(url, env, ctx, fetchFn){
  const q = parseIso(url.searchParams.get('p'), url.searchParams.get('min'));
  if(!q) return text(400, 'params', NOSTORE);
  if(!env.ORS_API_KEY) return text(503, 'config', NOSTORE);
  const cache = typeof caches !== 'undefined' && caches.default;
  const key = new Request(url.origin + '/isokroni?p=' + q.pt.join(',') + '&min=' + q.mins.join(','));
  if(cache){ const hit = await cache.match(key); if(hit) return hit; }
  let up;
  try{
    up = await fetchFn(ISO.upstream, {method: 'POST', headers: {authorization: env.ORS_API_KEY, 'content-type': 'application/json',
      accept: 'application/geo+json, application/json'}, body: JSON.stringify(isoBody(q))});
  }catch(e){ return text(502, 'upstream', NOSTORE); }
  if(!up.ok){
    const st = up.status === 404 ? 422 : up.status === 403 || up.status === 429 ? 503 : 502;
    let code = '';
    try{ const j = await up.json(); const c = j && j.error && j.error.code; if(Number.isInteger(c)) code = ' ' + c; }catch(e){}
    return text(st, 'upstream ' + up.status + code, NOSTORE);
  }
  let out;
  try{ out = shapeIso(await up.json()); }catch(e){ out = null; }
  if(!out) return text(502, 'shape', NOSTORE);
  const res = new Response(JSON.stringify(out), {status: 200, headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=' + REITTI.maxAge, ...CORS}});
  if(cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
export default {fetch: (request, env, ctx) => handle(request, env, ctx)};
