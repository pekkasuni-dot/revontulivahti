// AuroraAwesome-ajastin (Cloudflare Worker, 2026-10-23).
// GitHub Actionsin oma ajastus (schedule) toteutui vain 3-5 h välein (ks.
// MUISTIO-halytykset.md "Ajastusten harvuus"). Tämä Worker herää 5 min
// välein (wrangler.toml crons) ja käynnistää kunkin työnkulun omalla
// välillään (schedule.js) GitHubin workflow_dispatch-kutsulla.
//
// Salaisuus GH_DISPATCH_TOKEN (fine-grained PAT: vain tämä repo, vain
// Actions: Read and write) asetetaan Cloudflaren hallintapaneelissa, EI
// repoon eikä wrangler.toml:iin. Ks. OHJE-ajastin.md.
// /palaute-reitti (ntfy-kenttätestin palautenapit 2026-10-24, palaute.js) POISTETTU 2026-11-23 (vaihe 3, kohta 3.10):
// FCM on lähettänyt oikeita hälytyksiä (päätös 38), ntfy-ketju poistettu. Workerilla ei ole julkista osoitetta.
import {dueWorkflows, hasActiveRun, ALERT_WATCH, watchDecide, watchMailText, mimeMessage} from './schedule.js';

const API = 'https://api.github.com';

async function gh(env, path, init = {}){
  return fetch(API + path, {...init, headers: {
    'Authorization': 'Bearer ' + env.GH_DISPATCH_TOKEN,
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'auroraawesome-ajastin',
    ...(init.body ? {'Content-Type': 'application/json'} : {}),
  }});
}

// 401/403 = avainongelma (vanhentunut, peruttu, väärä oikeus) tai GitHubin
// käyttöraja (403 + x-ratelimit-remaining 0) -> selvä virherivi lokiin.
// Uusiminen: OHJE-ajastin.md "Avaimen uusiminen".
async function failure(r, wf, what){
  const body = (await r.text()).slice(0, 200);
  if(r.status === 401 || r.status === 403){
    const limited = r.headers.get('x-ratelimit-remaining') === '0';
    const msg = limited
      ? `GITHUB KÄYTTÖRAJA (${r.status}) - ${wf} ${what}, raja nollautuu ${new Date(1000 * r.headers.get('x-ratelimit-reset')).toISOString()}`
      : `GITHUB-AVAIN EI KELPAA (${r.status}) - avain vanhentunut, peruttu tai väärä oikeus. Uusi GH_DISPATCH_TOKEN (OHJE-ajastin.md "Avaimen uusiminen"). ${wf} ${what}: ${body}`;
    console.error(msg);
    return {msg, auth: !limited};
  }
  return {msg: `${wf}: ${what} epäonnistui ${r.status} ${body}`};
}

// Käynnistää yhden työnkulun, ellei sen edellinen ajo (main) ole kesken.
async function trigger(env, wf){
  const repo = env.GH_REPO, ref = env.GH_REF || 'main';
  const runs = await gh(env, `/repos/${repo}/actions/workflows/${wf}/runs?branch=${encodeURIComponent(ref)}&per_page=5`);
  if(!runs.ok) return (await failure(runs, wf, 'tilan haku')).msg;
  if(hasActiveRun(await runs.json())) return `${wf}: edellinen ajo kesken, ohitetaan`;
  const r = await gh(env, `/repos/${repo}/actions/workflows/${wf}/dispatches`, {method: 'POST', body: JSON.stringify({ref})});
  return r.status === 204 ? `${wf}: käynnistetty` : (await failure(r, wf, 'käynnistys')).msg;
}

// ── Hälytysajon pysähtymisen valvonta (päätös 118, schedule.js ALERT_WATCH) ──
// Sidonnat (deploy-ajastin.yml lisää ne, kun repon muuttuja AJASTIN_VALVONTA = on): VALVONTA (KV: tila, jotta katkosta
// lähtee YKSI viesti ja paluusta yksi) ja MAIL (Cloudflare Email Routing, send_email). Salaisuudet Cloudflaressa:
// ALERT_MAIL_TO (vastaanottaja, vahvistettu Email Routingissa) ja ALERT_MAIL_FROM (lähettäjä omassa verkkotunnuksessa).
// Osoitteita ei kirjoiteta repoon eikä lokiin. Sidonta tai salaisuus puuttuu -> valvonta ei käytössä (rivi lokiin kerran
// tunnissa), ajastus toimii kuten ennen. Testi: muuta Workerin muuttujaa ALERT_MAIL_TEST -> seuraava herätys lähettää
// yhden testiviestin. Ks. OHJE-ajastin.md "Hälytysajon valvonta".
async function sendMail(env, kind, info){
  const {EmailMessage} = await import('cloudflare:email');
  const {subject, text} = watchMailText(kind, {...info, repo: env.GH_REPO});
  const raw = mimeMessage({from: env.ALERT_MAIL_FROM, to: env.ALERT_MAIL_TO, subject, text, nowMs: info.nowMs, id: kind + '-' + info.nowMs});
  await env.MAIL.send(new EmailMessage(env.ALERT_MAIL_FROM, env.ALERT_MAIL_TO, raw));
}
// Tilahaaran viimeisimmän commitin aika (ms) tai null. Avaimella; jos avain ei kelpaa (401/403), julkinen repo luetaan ilman.
async function stateCommitMs(env){
  const path = `/repos/${env.GH_REPO}/commits/${ALERT_WATCH.branch}`;
  let r = env.GH_DISPATCH_TOKEN ? await gh(env, path) : null;
  if(!r || r.status === 401 || r.status === 403)
    r = await fetch(API + path, {headers: {'Accept': 'application/vnd.github+json', 'User-Agent': 'auroraawesome-ajastin'}});
  if(!r.ok) return null;
  const t = Date.parse((await r.json())?.commit?.committer?.date);
  return Number.isFinite(t) ? t : null;
}
async function watchAlerts(env, nowMs){
  if(env.ALERT_WATCH === 'off') return;
  if(!env.VALVONTA || !env.MAIL || !env.ALERT_MAIL_TO || !env.ALERT_MAIL_FROM){
    if(new Date(nowMs).getUTCMinutes() < 5) console.log('Hälytysajon valvonta ei käytössä (sidonta VALVONTA/MAIL tai salaisuus ALERT_MAIL_TO/ALERT_MAIL_FROM puuttuu).');
    return;
  }
  if(env.ALERT_MAIL_TEST && await env.VALVONTA.get('test') !== env.ALERT_MAIL_TEST){
    await sendMail(env, 'test', {nowMs});
    await env.VALVONTA.put('test', env.ALERT_MAIL_TEST);
    console.log('Valvonta: testiviesti lähetetty');
  }
  const prev = await env.VALVONTA.get('alert-watch', 'json');
  const commitMs = await stateCommitMs(env).catch(() => null);
  const d = watchDecide({nowMs, commitMs, prev});
  // Viesti ENSIN, tila vasta sen jälkeen: jos lähetys epäonnistuu, tila ei muutu ja seuraava herätys yrittää uudelleen.
  if(d.mail){
    await sendMail(env, d.mail, {nowMs, commitMs, why: d.why, since: prev && prev.since});
    console.log('Valvonta: sähköposti ' + (d.mail === 'down' ? 'KATKO ALKOI' : 'ajot palasivat') + ' (tilan ikä ' + d.ageMin + ' min)');
  }
  if(d.changed) await env.VALVONTA.put('alert-watch', JSON.stringify(d.state));
}

export default {
  async fetch(){ return new Response('Ei löydy', {status: 404}); },
  async scheduled(controller, env, ctx){
    // Valvonta ei saa koskaan estää ajastusta: oma virheenkäsittely, ajetaan rinnalla.
    ctx.waitUntil(watchAlerts(env, controller.scheduledTime).catch(e => console.error('Valvonta: virhe ' + e.message)));
    const due = dueWorkflows(controller.scheduledTime);
    if(!due.length) return;
    if(!env.GH_DISPATCH_TOKEN){ console.error('GH_DISPATCH_TOKEN puuttuu (Workerin salaisuus) - ei käynnistetä: ' + due.join(', ')); return; }
    const res = await Promise.all(due.map(wf => trigger(env, wf).catch(e => `${wf}: virhe ${e.message}`)));
    console.log(new Date(controller.scheduledTime).toISOString() + ' ' + res.join(' | '));
  },
};
