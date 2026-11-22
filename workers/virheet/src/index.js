// Aurora-virheet (päätös 84): POST /v1/virhe {msg, stack, ver, platform}. Tallennus KV:hen päivittäin koostettuna:
// e:<päivä>:<tiiviste> = {msg, stack, ver, platform, n, first, last}, metatiedoissa {n, msg, ver, platform} -> yhteenveto
// saadaan pelkällä avainlistauksella (virheet-yhteenveto.yml). Rajat LIMITS (virhe.js): IP-tiivisteeltä 20 / vrk, koko palvelu
// 250 / vrk (Workers KV:n ilmaistaso 1 000 kirjoitusta / vrk). IP:tä ei tallenneta, tiiviste vain laskurin avaimessa 2 vrk.
import {parseReport, sha256b64, errorKey, LIMITS} from './virhe.js';

const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type'};
const json = (status, obj) => new Response(JSON.stringify(obj), {status, headers: {'content-type': 'application/json', ...CORS}});

export async function handle(request, env, now = Date.now()){
  const url = new URL(request.url);
  if(request.method === 'OPTIONS') return new Response(null, {status: 204, headers: CORS});
  if(url.pathname !== '/v1/virhe' || request.method !== 'POST') return json(404, {ok: false});
  if(!env.VIRHEET) return json(503, {ok: false, error: 'config'});
  const text = await request.text();
  if(text.length > LIMITS.bodyMax) return json(413, {ok: false, error: 'size'});
  const p = parseReport(text);
  if(!p.ok) return json(400, {ok: false, error: p.error});
  const day = new Date(now).toISOString().slice(0, 10);
  const allKey = 'n:' + day, all = +(await env.VIRHEET.get(allKey) || 0);
  if(all >= LIMITS.globalPerDay) return json(429, {ok: false, error: 'rate'});
  const ipKey = 'ip:' + day + ':' + await sha256b64(request.headers.get('cf-connecting-ip') || 'x');
  const n = +(await env.VIRHEET.get(ipKey) || 0);
  if(n >= LIMITS.ipPerDay) return json(429, {ok: false, error: 'rate'});
  const key = await errorKey(p.record, day), iso = new Date(now).toISOString();
  let old = null;
  try{ old = JSON.parse(await env.VIRHEET.get(key) || 'null'); }catch(e){}
  const rec = {...p.record, n: (old && old.n || 0) + 1, first: old && old.first || iso, last: iso};
  await env.VIRHEET.put(key, JSON.stringify(rec), {expirationTtl: LIMITS.keepDays * 86400,
    metadata: {n: rec.n, msg: rec.msg.slice(0, 150), ver: rec.ver, platform: rec.platform}});
  await env.VIRHEET.put(ipKey, String(n + 1), {expirationTtl: 2 * 86400});
  await env.VIRHEET.put(allKey, String(all + 1), {expirationTtl: 2 * 86400});
  return json(200, {ok: true});
}
export default {fetch: (request, env) => handle(request, env)};
