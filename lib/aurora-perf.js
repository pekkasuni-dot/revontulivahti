/* Aurora Atlas: nopeusmittaus (25.12.2026, Pekka: "sovellus toimii hitaasti Androidilla, voiko sen mitata").
 * VAIN Dev: ladataan laiskasti Kehittäjä-näkymän riveiltä (index.html perfLoad, DEV_TOOLS). Kauppaversio ei lataa tätä.
 * Kääntämätön testiteksti. Tulokset jäävät puhelimeen (rv-perf-log), mitään ei lähetetä; käyttäjä kopioi tekstin itse.
 *
 * run():    ajaa saman kierroksen aina samassa järjestyksessä: kartan siirto eri tasoilla, tarkkuus / sumennus / käyttöliittymä
 *           vuorotellen pois (ero kertoo, mikä hidastaa), aikajana ja ikkunoiden avaus. Palauttaa lopuksi alkutilan.
 * record(): käyttäjä käyttää sovellusta itse, hitaimmat kosketukset ja jumit kirjataan.
 *
 * Luvut: ruutuja/s = requestAnimationFrame-välit (hidastuu, kun pääsäie TAI näytönohjain ei ehdi); "suoritin" = MapLibren _render-
 * kutsun kesto pääsäikeessä; "GPU" = kartan piirron aika näytönohjaimessa (EXT_disjoint_timer_query_webgl2, jos puhelin antaa sen).
 */
(function(){
'use strict';
const KEY = 'rv-perf-log', KEEP = 4, VIEW = {center: [25.5, 65.2], zoom: 5.2};
const now = () => performance.now(), wait = ms => new Promise(r => setTimeout(r, ms));
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const r1 = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
let busy = false, cancel = false, bar = null, phase = '';

/* ── Tilarivi ja tulosnäkymä ── */
function el(tag, css, txt){ const e = document.createElement(tag); if(css) e.style.cssText = css; if(txt != null) e.textContent = txt; return e; }
const BTN = 'min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--line);background:var(--surface-raised);color:var(--ink);font:600 14px/1 var(--font-sans)';
function showBar(btnText, block, onStop){
  hideBar();
  bar = el('div', 'position:fixed;inset:0;z-index:99990;pointer-events:' + (block ? 'auto' : 'none'));
  bar.id = 'perfBar';
  // Nauhoituksessa (block = false) kapea rivi keskellä: ikkunoiden takaisin-nappi (vasen) ja X (oikea) jäävät vapaiksi.
  const box = el('div', 'position:absolute;' + (block ? 'left:12px;right:12px' : 'left:50%;translate:-50%') + ';top:calc(max(env(safe-area-inset-top),var(--safe-area-inset-top,0px)) + 8px);display:flex;align-items:center;gap:10px;padding:6px 6px 6px 16px;border-radius:28px;background:var(--surface);border:1px solid var(--line);color:var(--ink);font:13px/1.35 var(--font-sans);pointer-events:auto');
  const t = el('span', 'flex:1;min-width:0'), b = el('button', BTN, btnText); b.type = 'button'; b.addEventListener('click', onStop);
  box.append(t, b); bar.append(box); document.body.append(bar); bar.txt = t;
}
function hideBar(){ if(bar) bar.remove(); bar = null; }
const say = s => { if(bar) bar.txt.textContent = s; };
const load = () => { try{ const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; }catch(e){ return []; } };
function save(text){ try{ localStorage.setItem(KEY, JSON.stringify([text, ...load()].slice(0, KEEP))); }catch(e){} }
async function copy(text, ta){
  try{ await navigator.clipboard.writeText(text); return true; }catch(e){}
  try{ const x = el('textarea', 'position:fixed;left:0;top:0;opacity:0;font-size:16px'); x.value = text; document.body.append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); return ok; }catch(e){ return false; }
}
function show(){
  const old = document.getElementById('perfResult'); if(old) old.remove();
  const log = load(), text = log.join('\n\n');
  const w = el('div', 'position:fixed;inset:0;z-index:99991;display:flex;flex-direction:column;background:var(--night);color:var(--ink);font:13px/1.5 var(--font-sans);padding:calc(max(env(safe-area-inset-top),var(--safe-area-inset-top,0px)) + 12px) 16px calc(var(--sab,0px) + 12px)');
  w.id = 'perfResult';
  w.append(el('div', 'font-weight:600;font-size:17px;margin-bottom:4px', 'Nopeusmittaus'),
    el('div', 'color:var(--ink-muted);margin-bottom:10px', text ? 'Kopioi teksti ja liitä se Claudelle. Uusin mittaus on ylimpänä.' : 'Ei mittauksia vielä.'));
  const pre = el('div', 'flex:1;min-height:0;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text;font-size:12px;border-top:1px solid var(--line);padding-top:8px', text); pre.id = 'perfText';
  const row = el('div', 'display:flex;gap:8px;padding-top:10px');
  const c = el('button', BTN + ';flex:1;background:var(--accent);color:var(--night);border-color:transparent', 'Kopioi'), d = el('button', BTN, 'Tyhjennä'), x = el('button', BTN, 'Sulje');
  c.id = 'perfCopy'; x.id = 'perfClose';
  c.addEventListener('click', async () => { c.textContent = await copy(text) ? 'Kopioitu' : 'Valitse teksti käsin'; });
  d.addEventListener('click', () => { try{ localStorage.removeItem(KEY); }catch(e){} show(); });
  x.addEventListener('click', () => w.remove());
  row.append(c, d, x); w.append(pre, row); document.body.append(w);
}

/* ── Laite ja käynnistys ── */
function device(){
  const n = navigator, ua = n.userAgent, gl = map && map.painter && map.painter.context.gl, out = [];
  let gpu = '?'; try{ const x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); }catch(e){}
  const android = (ua.match(/Android [^;)]*;?[^;)]*/) || ua.match(/iPhone OS [\d_]+/) || [ua.slice(0, 80)])[0], wv = (ua.match(/Chrome\/[\d.]+/) || ua.match(/Version\/[\d.]+/) || ['?'])[0];
  const cv = map.getCanvas();
  out.push('Laite: ' + android + ' · ' + wv + ' · ' + gpu);
  out.push('Ytimiä ' + (n.hardwareConcurrency || '?') + ', muisti ' + (n.deviceMemory ? n.deviceMemory + ' Gt' : '?') + ', näyttö ' + innerWidth + ' × ' + innerHeight + ' × ' + r1(devicePixelRatio) + ', kartta ' + cv.width + ' × ' + cv.height);
  const root = document.documentElement;
  out.push('Sovellus ' + APP_VERSION + ' (' + (root.dataset.dev || root.dataset.preview || 'selain') + '), lasinapit ' + (root.classList.contains('glass') ? 'päällä' : 'pois') + ', lasiaikajana ' + (tlGlass ? 'päällä' : 'pois') + ', malli ' + state.cloudModel);
  return out;
}
function startup(){
  const m = {}; for(const e of performance.getEntriesByType('mark')) if(/^rv-/.test(e.name) && m[e.name] == null) m[e.name] = e.startTime;
  const s = k => m[k] == null ? '–' : r1(m[k] / 1000) + ' s';
  return 'Käynnistys: koodi valmis ' + s('rv-start') + ', kartta näkyvissä ' + s('rv-map') + ', pilvet ladattu ' + s('rv-clouds') + ', kartta valmis ' + s('rv-idle');
}
// Suorittimen vertailuluku: sama laskusilmukka joka laitteella (paras kolmesta).
function cpuBench(){
  let best = 1e9;
  for(let k = 0; k < 3; k++){ const t = now(); let x = 1; for(let i = 1; i < 4e6; i++) x = (x * 16807 + i) % 2147483647; if(x < 0) return 0; best = Math.min(best, now() - t); }
  return best;
}

/* ── Mittarit ── */
// Kartan piirron mittari: MapLibren _render kääritään mittauksen ajaksi.
function meter(){
  const orig = map._render, own = Object.prototype.hasOwnProperty.call(map, '_render');
  const M = {cpu: [], gpu: [], stop: null};
  let gl = null, ext = null, open = false; const q = [];
  try{ gl = map.painter.context.gl; ext = gl.beginQuery && gl.getExtension('EXT_disjoint_timer_query_webgl2'); }catch(e){}
  M.hasGpu = !!ext;
  const poll = () => { while(q.length && gl.getQueryParameter(q[0], gl.QUERY_RESULT_AVAILABLE)){ const x = q.shift(); if(!gl.getParameter(ext.GPU_DISJOINT_EXT)) M.gpu.push(gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(x); } };
  map._render = function(...a){
    let x = null;
    if(ext && !open && q.length < 8){ poll(); x = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, x); open = true; }
    const t = now();
    try{ return orig.apply(this, a); }
    finally{ M.cpu.push(now() - t); if(x){ gl.endQuery(ext.TIME_ELAPSED_EXT); open = false; q.push(x); } }
  };
  M.reset = () => { M.cpu = []; M.gpu = []; };
  M.flush = () => { if(ext) try{ poll(); }catch(e){} };
  M.stop = () => { if(own) map._render = orig; else delete map._render; for(const x of q) try{ gl.deleteQuery(x); }catch(e){} };
  return M;
}
function frames(ms){
  return new Promise(res => { const d = []; let t0 = 0, last = 0; const f = t => { if(!t0) t0 = t; else d.push(t - last); last = t; if(t - t0 < ms && !cancel) requestAnimationFrame(f); else res(d); }; requestAnimationFrame(f); });
}
// Pitkät ruudut ja niiden syy (Chrome 123+): mikä funktio varasi pääsäikeen.
function longFrames(){
  const L = []; let o = null;
  try{
    if(!(PerformanceObserver.supportedEntryTypes || []).includes('long-animation-frame')) return {list: L, ok: false, stop(){}};
    o = new PerformanceObserver(l => { for(const e of l.getEntries()) L.push({phase, dur: e.duration, block: e.blockingDuration, layout: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0,
      scr: (e.scripts || []).map(s => ({d: s.duration, f: s.sourceFunctionName || s.invoker || '?', u: (s.sourceURL || '').split('/').pop().split('?')[0], c: s.sourceCharPosition}))}); });
    o.observe({type: 'long-animation-frame', buffered: false});
  }catch(e){}
  return {list: L, ok: !!o, stop(){ if(o) o.disconnect(); }};
}
function longLines(L, n){
  return L.sort((a, b) => b.dur - a.dur).slice(0, n).map(x => {
    const s = x.scr.sort((a, b) => b.d - a.d)[0];
    return '- ' + Math.round(x.dur) + ' ms (' + x.phase + ')' + (s ? ': ' + s.f + ' ' + s.u + (s.c > 0 ? ':' + s.c : '') + ' ' + Math.round(s.d) + ' ms' : '') + (x.layout > 8 ? ', asettelu ja piirto ' + Math.round(x.layout) + ' ms' : '');
  });
}

/* ── Automaattinen mittaus ── */
const check = () => { if(cancel) throw new Error('keskeytetty'); if(document.hidden) throw new Error('sovellus meni taustalle'); };
function layers(c, a, w){
  if(state.cloudsOn !== c) toggleClouds();
  if(state.auroraOn !== a) toggleAurora();
  if(state.windOn !== w) setWindOn(w);
  updateActionStates();
}
async function settled(ms){   // tiilet ja data valmiina, enintään ms
  const t = now(); await wait(250);
  while(now() - t < ms){ check(); if(map.loaded() && !(netSrc('clouds').loading || (state.windOn && netSrc('wind').loading))) return; await wait(150); }
}
// Edestakainen siirto kuten sormella vedettäessä: sama matka ja nopeus joka kerta.
async function swipe(ms, zoom){
  const t = now(), dx = .32 * innerWidth; let k = 1;
  while(now() - t < ms && !cancel){
    k = -k;
    const o = {duration: 600, easing: x => x, essential: true};
    if(zoom) map.easeTo({...o, center: VIEW.center, zoom: VIEW.zoom + (k > 0 ? 1.4 : 0)});
    else map.easeTo({...o, center: VIEW.center, zoom: VIEW.zoom, offset: [k * dx, k * dx * .4]});
    await wait(620);
  }
}
async function run(){
  if(busy || !map) return null;
  busy = true; cancel = false;
  const keep = {c: state.cloudsOn, a: state.auroraOn, w: state.windOn, m: state.cloudModel, h: state.hour, center: map.getCenter(), zoom: map.getZoom(), hap: hapticsOn, loc: window.ensureOwnLocation, pr: map.getPixelRatio()};
  const tab = document.querySelector('#info .tabs [aria-selected="true"]');
  const out = [], css = el('style'), t00 = now();
  let lock = null, M = null, LF = null, tlOff = false, err = null;
  const setCss = s => { css.textContent = s; };
  const NOBLUR = '*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}';
  const NOUI = 'body>:not(#map):not(#perfBar):not(script):not(style){visibility:hidden!important}body>:not(#map):not(#perfBar) *{visibility:hidden!important}';
  try{
    hapticsOn = false; window.ensureOwnLocation = () => {};   // ei värinää eikä lupakyselyä mittauksen aikana
    document.head.append(css);
    try{ closeMenu(); setInfoOpen(false); }catch(e){}
    showBar('Lopeta', true, () => { cancel = true; });
    // Näyttö ei saa sammua kesken: jos puhelin ei anna estää sitä, ohjeessa pyydetään napauttamaan (peite nielee napautuksen).
    try{ lock = await navigator.wakeLock.request('screen'); }catch(e){}
    const TOTAL = 21; let n = 0;
    const step = name => { check(); phase = name; say('Mitataan ' + (++n) + '/' + TOTAL + ': ' + name + (lock ? '. Älä koske näyttöön.' : '. Napauta vain, jos näyttö himmenee.')); };
    out.push('NOPEUSMITTAUS ' + new Date().toLocaleString('fi-FI'), ...device(), startup());
    const bench = cpuBench();
    say('Valmistellaan: ladataan kartta ja säädata…');
    // Mallilla ilman tuulta (Yhdistetty ennuste) tuuli jäisi mittaamatta -> ECMWF mittauksen ajaksi, valintaa ei tallenneta.
    if(!((WIND_SOURCES[keep.m] || {}).levels || []).length){ await switchCloudModel('ecmwf', {persist: false}); out.push('Mittauksen ajan malli ' + state.cloudModel + ', koska valitussa mallissa ei ole tuulta'); }
    layers(true, true, true); setHour(0); map.jumpTo(VIEW); await settled(12000);
    await swipe(1300); await swipe(1300, true); await settled(8000);
    M = meter(); LF = longFrames();

    step('näytön tahti'); layers(false, false, false); await wait(400);
    const hz = med(await frames(1000)) || 16.7;
    out.push('Suorittimen vertailuluku ' + Math.round(bench) + ' ms, näytön tahti ' + Math.round(1000 / hz) + ' ruutua/s, GPU-ajan mittaus ' + (M.hasGpu ? 'käytössä' : 'ei saatavilla'), '');
    const base = {};
    const mapRun = async (name, act) => {
      step(name); await settled(4000); await wait(200); M.reset();
      const p = act ? act() : null, d = await frames(2500); await p; await wait(120); M.flush(); check();
      const tot = d.reduce((s, x) => s + x, 0), r = {fps: 1000 * d.length / tot, slow: 100 * d.filter(x => x > hz * 1.6).length / d.length, p95: pct(d, .95), max: Math.max(...d), cpu: avg(M.cpu), gpu: M.gpu.length ? avg(M.gpu) : null};
      base[name] = r;
      out.push('- ' + name + ': ' + Math.round(r.fps) + ' ruutua/s, hitaita ' + Math.round(r.slow) + ' %, pisin ' + Math.round(r.max) + ' ms, suoritin ' + r1(r.cpu) + ' ms' + (r.gpu != null ? ', GPU ' + r1(r.gpu) + ' ms' : '') + (state.windOn ? (WPG.count > 0 ? ', tuulihiukkasia ' + WPG.count : ', TUULI EI PIIRTYNYT') : ''));
    };
    out.push('KARTAN SIIRTO');
    await mapRun('pelkkä kartta', () => swipe(2500));
    layers(false, true, false); await mapRun('+ revontulet', () => swipe(2500));
    layers(true, false, false); await mapRun('+ pilvet', () => swipe(2500));
    layers(false, false, true); await mapRun('+ tuuli', () => swipe(2500));
    layers(true, true, true); await mapRun('kaikki tasot', () => swipe(2500));
    await mapRun('kaikki tasot, zoomaus', () => swipe(2500, true));
    map.jumpTo(VIEW); await mapRun('kaikki tasot, kartta paikallaan');
    out.push('SAMA SIIRTO (kaikki tasot), YKSI ASIA POIS KERRALLAAN');
    map.setPixelRatio(1); await mapRun('kartan tarkkuus 1x', () => swipe(2500));
    map.setPixelRatio(keep.pr);
    setCss(NOBLUR); await mapRun('ilman sumennuksia', () => swipe(2500));
    setCss(NOUI); await mapRun('ilman nappeja ja tekstejä', () => swipe(2500));
    setCss('');
    if(tlGlass){ tlGlass.stop(); tlGlass = null; tlOff = true; await mapRun('ilman lasiaikajanaa', () => swipe(2500)); tlGlassStart(); tlOff = false; await wait(600); }
    await mapRun('kaikki tasot uudelleen (lämpeneekö)', () => swipe(2500));

    // Aikajana: tunti kerrallaan. Ensimmäinen kierros purkaa datan, toinen on muistista.
    map.jumpTo(VIEW);
    const hours = async name => {
      step(name); M.reset(); const js = [], fr = []; let first = 0, worst = 0;
      for(let h = 1; h <= 12; h++){
        check(); const t = now(); setHour(h); js.push(now() - t);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); fr.push(now() - t); await wait(90);
      }
      setHour(0); first = med(fr); worst = Math.max(...fr);
      out.push('- ' + name + ': kuva vaihtuu ' + Math.round(first) + ' ms, pisin ' + Math.round(worst) + ' ms, koodi ' + r1(med(js)) + ' ms');
    };
    out.push('AIKAJANAN SELAUS (12 tuntia)');
    await hours('1. kierros'); await settled(8000); await hours('2. kierros');

    // Ikkunat: aika napautuksesta ensimmäiseen ruutuun ja liukuman sujuvuus.
    const act = async (name, go, undo) => {
      step(name); const R = [];
      for(let i = 0; i < 3; i++){
        check(); let t = 0, js = 0, ff = 0; const p = frames(650); await wait(30);
        t = now(); go(); js = now() - t; requestAnimationFrame(() => requestAnimationFrame(() => { ff = now() - t; }));
        const d = await p; R.push({js, ff, max: Math.max(...d), slow: d.filter(x => x > hz * 1.6).length, fps: 1000 * d.length / d.reduce((s, x) => s + x, 0)});
        if(undo){ undo(); await wait(500); }
      }
      const m = k => med(R.map(r => r[k]));
      out.push('- ' + name + ': alkaa ' + Math.round(m('ff')) + ' ms (1. kerta ' + Math.round(R[0].ff) + '), ' + Math.round(m('fps')) + ' ruutua/s, pisin ' + Math.round(m('max')) + ' ms, koodi ' + Math.round(m('js')) + ' ms');
    };
    out.push('IKKUNAT (kaikki tasot päällä)');
    const lm = [() => openMenu('layerMenu'), () => closeMenu()], inf = [() => setInfoOpen(true, true), () => setInfoOpen(false)];
    await act('tasovalikko', ...lm);
    await act('infoikkuna', ...inf);
    setInfoOpen(true, true); await wait(600);
    await act('Tänä yönä -välilehti', () => selectInfoTab('tabBtnNight'), () => selectInfoTab('tabBtnNow'));
    await act('7 vrk -välilehti', () => selectInfoTab('tabBtn7d'), () => selectInfoTab('tabBtnNow'));
    setInfoOpen(false); await wait(400);
    setCss(NOBLUR);
    await act('tasovalikko ilman sumennuksia', ...lm);
    await act('infoikkuna ilman sumennuksia', ...inf);
    setCss('');
    out.push('PISIMMÄT JUMIT PÄÄSÄIKEESSÄ' + (!LF.ok ? ': selain ei kerro syitä' : LF.list.length ? '' : ': ei yhtään'), ...longLines(LF.list, 8));
  }catch(e){ err = e; out.push('KESKEYTYI: ' + (e && e.message || e)); }
  finally{
    try{ if(LF) LF.stop(); if(M) M.stop(); }catch(e){}
    try{ if(lock) lock.release(); }catch(e){}
    css.remove(); hapticsOn = keep.hap; window.ensureOwnLocation = keep.loc;
    try{
      closeMenu(); setInfoOpen(false); if(tab) selectInfoTab(tab.id);
      if(map.getPixelRatio() !== keep.pr) map.setPixelRatio(keep.pr);
      if(tlOff) tlGlassStart();
      if(state.cloudModel !== keep.m) await switchCloudModel(keep.m, {persist: false});
      layers(keep.c, keep.a, keep.w); setHour(keep.h); map.stop(); map.jumpTo({center: keep.center, zoom: keep.zoom});
    }catch(e){ console.warn('Nopeusmittaus, palautus:', e); }
    hideBar(); busy = false; phase = '';
  }
  out.push('Mittaus kesti ' + Math.round((now() - t00) / 1000) + ' s');
  const text = out.join('\n'); save(text); show();
  return {text, err};
}

/* ── Oman käytön nauhoitus ── */
function name(t){
  if(!t || !t.closest) return '?';
  const e = t.closest('button,[role],a,input,[id]') || t, id = e.id || (e.closest('[id]') || {}).id || '';
  const l = (e.getAttribute('aria-label') || (e.matches('button,a,[role]') ? e.textContent : '') || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  return (id ? '#' + id : e.tagName.toLowerCase()) + (l ? ' "' + l + '"' : '');
}
async function record(sec = 60){
  if(busy || !map) return null;
  busy = true; cancel = false; phase = 'aloitus';
  try{ closeMenu(); }catch(e){}
  const taps = [], gaps = [], cnt = {n: 0, t: 0}, LF = longFrames(); let o = null;
  const onDown = e => { if(!(e.target.closest && e.target.closest('#perfBar'))) phase = name(e.target); };
  addEventListener('pointerdown', onDown, true);
  try{ o = new PerformanceObserver(l => { for(const e of l.getEntries()) if(/^(pointerup|click|pointerdown|input)$/.test(e.name) && !(e.target && e.target.closest && e.target.closest('#perfBar'))) taps.push({ev: e.name, who: name(e.target), dur: e.duration, del: e.processingStart - e.startTime, js: e.processingEnd - e.processingStart}); }); o.observe({type: 'event', durationThreshold: 48}); }catch(e){ o = null; }
  showBar('Valmis', false, () => { cancel = true; });
  const t0 = now(); let last = 0;
  await new Promise(res => { let shown = -1; const f = t => {
    if(last){ const d = t - last; if(d < 2000){ cnt.n++; cnt.t += d; if(d > 80) gaps.push({who: phase, d}); } } last = t;
    const left = Math.ceil(sec - (now() - t0) / 1000); if(left !== shown){ shown = left; say(left + ' s'); }
    if(left > 0 && !cancel) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  removeEventListener('pointerdown', onDown, true); if(o) o.disconnect(); LF.stop(); hideBar(); busy = false; phase = '';
  // Saman kosketuksen tapahtumista (pointerup + click) vain hitain; samat kohteet yhteen.
  const by = new Map(); for(const x of taps){ const y = by.get(x.who); if(!y) by.set(x.who, {...x, n: 1}); else { y.n++; if(x.dur > y.dur) Object.assign(y, x, {n: y.n}); } }
  const g = new Map(); for(const x of gaps){ const y = g.get(x.who) || {n: 0, max: 0}; y.n++; y.max = Math.max(y.max, x.d); g.set(x.who, y); }
  const out = ['OMAN KÄYTÖN NAUHOITUS ' + new Date().toLocaleString('fi-FI'), ...device(), startup(),
    'Kesto ' + Math.round((now() - t0) / 1000) + ' s, keskimäärin ' + Math.round(1000 * cnt.n / (cnt.t || 1)) + ' ruutua/s, yli 80 ms pysähdyksiä ' + gaps.length,
    'HITAIMMAT KOSKETUKSET' + (o ? '' : ': selain ei kerro'),
    ...[...by.values()].sort((a, b) => b.dur - a.dur).slice(0, 12).map(x => '- ' + x.who + ': ' + Math.round(x.dur) + ' ms (odotus ' + Math.round(x.del) + ', koodi ' + Math.round(x.js) + ', piirto ' + Math.max(0, Math.round(x.dur - x.del - x.js)) + ')'),
    'PYSÄHDYKSET KOSKETUKSEN JÄLKEEN',
    ...[...g].sort((a, b) => b[1].max - a[1].max).slice(0, 10).map(([k, v]) => '- ' + k + ': ' + v.n + ' kpl, pisin ' + Math.round(v.max) + ' ms'),
    'PISIMMÄT JUMIT PÄÄSÄIKEESSÄ' + (!LF.ok ? ': selain ei kerro syitä' : LF.list.length ? '' : ': ei yhtään'), ...longLines(LF.list, 10)];
  const text = out.join('\n'); save(text); show();
  return {text};
}
window.AuroraPerf = {run, record, show};
})();
