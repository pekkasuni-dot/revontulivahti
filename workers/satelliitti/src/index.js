// AuroraAwesome-satelliitti (Cloudflare Worker, 2026-10-30), ks. wrangler.toml.
// scheduled: 5 min välein tarkistaa EUMETViewin uusimman kuva-ajan; jos R2:ssa ei vielä ole sitä,
// hakee GetMap-kuvan (PNG, ~1 Mt) ja tallentaa R2:een avaimilla ir105/latest.png + ir105/latest.json.
// Vaihe 3 (2026-11-23, Julkaisutarkistus 2 kohta 3.7): herätys ohitetaan, jos R2:n kuva on alle 10 min vanha
// (seuraavaa ei voi vielä olla), GetCapabilities tasokohtaisena (varalla koko palvelu), käyttäjien pyynnöt
// reunavälimuistin kautta (caches.default; HUOM: toimii vain omalla verkkotunnuksella/reitillä, workers.dev-osoitteessa
// Cloudflaren mukaan ei vaikutusta) + isolaatin muistiin 30 s -> R2-lukuja vähemmän.
// Kameratila (vaihe 3, 3.2/3.4): GET /camera/status.json (julkinen) ja PUT /camera/status.json (camera-status.yml,
// salaisuus KAMERA_AVAIN Authorization: Bearer). Ennen kameratila julkaistiin Pagesiin 15 min välein.
// fetch: /sat/ir105/latest.json, /sat/ir105/latest.png, /camera/status.json (CORS *, cache 60 s). Muut polut 404.
import {CAPS, freshEnough, geom, latestTime, layerCapsUrl, pickTime, wmsUrl} from './sat.js';
import {cameraKeyOk, validCameraStatus} from './camera.js';

const KEY_PNG = 'ir105/latest.png', KEY_META = 'ir105/latest.json', KEY_CAM = 'camera/status.json';
const HEADERS = {'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=60'};
// ttl = selaimen/reunan välimuisti (s). JSON-tiedostot muuttuvat (kuva 10 min, kamerat 15 min) -> lyhyt ttl;
// kameratilalle isolaatin muisti 15 s; kuva haetaan ?t=<kuvan aika> -> avain kyselyn kanssa (sama kuva samalla avaimella), ei muistia.
const ROUTES = {
  '/sat/ir105/latest.json': {key: KEY_META, ttl: 30},   // ei isolaatin muistia: uusi kuva näkyy heti (paitsi reunavälimuisti ≤ 30 s)
  '/sat/ir105/latest.png': {key: KEY_PNG, ttl: 600, query: true},
  '/camera/status.json': {key: KEY_CAM, ttl: 30, memo: true},
};
const MEMO_MS = 15e3;
const memo = new Map();   // isolaatin muisti: avain -> {at, body, type, uploaded}

async function capsTime(layer){
  for(const url of [layerCapsUrl(layer), CAPS]){
    try{
      const r = await fetch(url, {cf: {cacheTtl: 120}});
      if(!r.ok) continue;
      const t = latestTime(await r.text(), layer);
      if(t) return {t, url};
    }catch(e){ /* seuraava */ }
    if(url === CAPS) break;
  }
  return null;
}

async function update(env){
  const layer = env.SAT_LAYER, bbox = env.SAT_BBOX.split(',').map(Number), width = +env.SAT_WIDTH;
  const prevObj = await env.SAT_BUCKET.get(KEY_META);
  const prev = prevObj ? await prevObj.json() : null;
  if(prev && freshEnough(prev.time, Date.now())) return 'ohitettu, kuva ' + prev.time + ' alle 10 min vanha';
  const caps = await capsTime(layer);
  if(!caps) return 'GetCapabilities: aikaa ei saatu (' + layer + ')';
  const time = pickTime(caps.t, Date.now());
  if(prev && prev.time === time.toISOString()) return 'ennallaan ' + prev.time + (caps.url === CAPS ? ' (koko CAPS)' : '');
  const g = geom(bbox, width);
  const r = await fetch(wmsUrl(layer, time, g));
  if(!r.ok || !/image/.test(r.headers.get('content-type') || '')) return 'GetMap ' + r.status;
  const png = await r.arrayBuffer();
  if(png.byteLength < 1000) return 'GetMap: tyhjä kuva';
  await env.SAT_BUCKET.put(KEY_PNG, png, {httpMetadata: {contentType: 'image/png'}});
  await env.SAT_BUCKET.put(KEY_META, JSON.stringify({time: time.toISOString(), fetchedAt: new Date().toISOString(),
    layer, bbox, width: g.width, height: g.height, bytes: png.byteLength,
    license: 'Contains modified EUMETSAT Meteosat data 2026 (CC BY 4.0)'}), {httpMetadata: {contentType: 'application/json'}});
  return 'haettu ' + time.toISOString() + ' (' + Math.round(png.byteLength / 1024) + ' kt)' + (caps.url === CAPS ? ' (koko CAPS)' : '');
}

async function getObject(env, key, useMemo){
  const m = useMemo && memo.get(key);
  if(m && Date.now() - m.at < MEMO_MS) return m;
  const obj = await env.SAT_BUCKET.get(key);
  if(!obj) return null;
  const v = {at: Date.now(), body: await obj.arrayBuffer(), type: obj.httpMetadata?.contentType || 'application/octet-stream',
    uploaded: obj.uploaded.toUTCString()};
  if(useMemo) memo.set(key, v);
  return v;
}

async function putCamera(request, env){
  if(!cameraKeyOk(request.headers.get('Authorization'), env.KAMERA_AVAIN)) return new Response('Forbidden', {status: 403});
  const text = await request.text();
  if(text.length > 512 * 1024) return new Response('Liian suuri', {status: 413});
  let j;
  try{ j = JSON.parse(text); }catch(e){ return new Response('Ei JSONia', {status: 400}); }
  if(!validCameraStatus(j)) return new Response('Väärä muoto', {status: 400});
  await env.SAT_BUCKET.put(KEY_CAM, text, {httpMetadata: {contentType: 'application/json'}});
  memo.delete(KEY_CAM);
  return new Response('OK', {status: 200});
}

export default {
  async fetch(request, env, ctx){
    const url = new URL(request.url), route = ROUTES[url.pathname], key = route && route.key;
    if(!key) return new Response('Not found', {status: 404});
    if(request.method === 'PUT' && key === KEY_CAM) return putCamera(request, env);
    if(request.method === 'OPTIONS') return new Response(null, {headers: {...HEADERS, 'Access-Control-Allow-Methods': 'GET'}});
    if(request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', {status: 405});
    // Reunavälimuisti: JSONin avain ilman kyselyä (?t= on sovelluksen välimuistinohitus) -> kaikki käyttäjät jakavat
    // saman; kuvalla kysely mukana (?t=<kuvan aika>).
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const cacheKey = new Request(url.origin + url.pathname + (route.query ? url.search : ''), {method: 'GET'});
    if(cache){ try{ const hit = await cache.match(cacheKey); if(hit) return hit; }catch(e){} }
    const v = await getObject(env, key, route.memo);
    if(!v) return new Response(key === KEY_CAM ? 'Ei kameratilaa vielä' : 'Ei kuvaa vielä', {status: 404, headers: HEADERS});
    const res = new Response(v.body, {headers: {...HEADERS, 'Cache-Control': 'public, max-age=' + route.ttl,
      'Content-Type': v.type, 'Last-Modified': v.uploaded}});
    if(cache) ctx.waitUntil(cache.put(cacheKey, res.clone()).catch(() => {}));
    return res;
  },
  async scheduled(controller, env){
    try{ console.log(new Date(controller.scheduledTime).toISOString() + ' satelliitti: ' + await update(env)); }
    catch(e){ console.error('satelliitti: virhe ' + e.message); }
  },
};
