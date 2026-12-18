/* Pilvimallit hälytysajoon (2026-10-24, kenttätesti).
   Lataa ECMWF:n (yksi tiedosto) sekä ICON-EU:n ja HARMONIEn (meta + askel-
   tiedostot) GitHub Pagesilta (varalla R2-varajakelu BASE_FALLBACK, päätökset 106 ja 118,
   fallbackGetJSON) ja rakentaa niistä saman hilamuodon kuin
   sovellus (aurora-core.js: buildCloudGridFull / gridGeom). Askeleista
   ladataan vain tarvittavat (nykyhetki, Tänä yönä -tarkistuksessa yön tunnit).
   ICON-EU:n kentät ovat harmaasävy-PNG:itä (base64); purku tässä ilman
   kirjastoa, zlib-purkufunktio annetaan parametrina (Node: zlib.inflateSync).
   Ei verkko- eikä Node-riippuvuuksia itsessään -> testattavissa. */
(function(root){
'use strict';

const BASE = 'https://pekkasuni-dot.github.io/revontulivahti/data/';
// Varajakelu (päätös 106): samat tiedostot samalla polulla Cloudflare R2:ssa (publish-pages kopioi julkaisun jälkeen).
const BASE_FALLBACK = 'https://data.suniapps.com/data/';
/* Hälytysajon varajakelu (päätös 118, 2.12.2026): getJSON, joka hakee ensin pääosoitteesta ja virheen tai aikakatkaisun
   jälkeen SAMALLA polulla varaosoitteesta. Kun pääosoite on kerran pettänyt, loput ajon hauista menevät varaosoite edellä
   (ei odoteta aikakatkaisua joka tiedostolle; meta ja askeleet tulevat samasta lähteestä). Jos meta ja askel tulisivat
   silti eri ajoista, stepRunOk hylkää mallin kuten ennen. fetchJSON(url, {tries, timeoutMs}) -> Promise<olio> annetaan
   parametrina (ei verkkoriippuvuutta tässä). state.used = {primary, fallback} haut lähteittäin, state.down = pääosoite petti. */
function fallbackGetJSON(fetchJSON, {primary = BASE, fallback = BASE_FALLBACK, first = {tries: 1, timeoutMs: 8000}, second = {tries: 3, timeoutMs: 20000}, onFallback} = {}){
  const state = {down: false, used: {primary: 0, fallback: 0}, errors: []};
  const get = async url => {
    if(!url.startsWith(primary)) return fetchJSON(url, second);
    const alt = fallback + url.slice(primary.length);
    const order = state.down ? [['fallback', alt], ['primary', url]] : [['primary', url], ['fallback', alt]];
    let err;
    for(let k = 0; k < order.length; k++){
      const [src, u] = order[k];
      try{ const j = await fetchJSON(u, k === 0 ? first : second); state.used[src]++; return j; }
      catch(e){
        err = e;
        if(src === 'primary' && !state.down){ state.down = true; state.errors.push(String(e && e.message || e)); if(onFallback) onFallback(e, url); }
      }
    }
    throw err;
  };
  get.state = state;
  return get;
}
const MODELS = {
  // ECMWF (vaihe 3, 2026-11-23, kohta 3.12): meta + tarvittavat askeltiedostot (~18 kt/askel) koko tiedoston
  // clouds-ecmwf.json (3,3 Mt) sijaan. Arvot samat: tarkistettu 23.11. julkaistusta datasta, ero 0 askeleissa 0/5/16.
  ecmwf:    {name: 'ECMWF',    full: 'clouds-ecmwf.json', meta: 'clouds-ecmwf-meta.json', step: i => 'clouds-ecmwf-step' + String(i).padStart(2, '0') + '.json'},
  icon_eu:  {name: 'ICON-EU',  meta: 'clouds-icon_eu-meta.json',  step: i => 'clouds-icon_eu-step' + String(i).padStart(2, '0') + '.json'},
  // HARMONIE (2026-11-12): meta.run = GRIB-ajo ja t0 = ajo. legacyT0: siirtymässä myös vanha askel (t0 = 1. aika-askel)
  // kelpaa uuden metan kanssa. ageFromFirstStep: hälytyksen ikäraja (maxAgeH 9) lasketaan kuten ennen 1. aika-askeleesta
  // (= hakuhetki), ei todellisesta ajosta (3-4 h vanhempi) -> hälytyslogiikka ennallaan.
  harmonie: {name: 'HARMONIE', meta: 'clouds-harmonie-meta.json', step: i => 'clouds-harmonie-step' + String(i).padStart(2, '0') + '.json',
    legacyT0: true, ageFromFirstStep: true},
  // IL:n editoitu ennuste (M, 2026-11-07, päätös 36: Tänä yönä 4 mallia). PNG 255 = ei dataa (meta.missing) -> NaN.
  edited:   {name: 'IL (editoitu)', meta: 'clouds-edited-meta.json', step: i => 'clouds-edited-step' + String(i).padStart(2, '0') + '.json'},
  // GFS (NOAA, 1.1, 18.12.2026): hälytysajossa VAIN varjolaskentaan (FCM_ALERT_CFG.shadowModels, diag.gfs), ei päätöksiin.
  gfs:      {name: 'GFS', meta: 'clouds-gfs-meta.json', step: i => 'clouds-gfs-step' + String(i).padStart(2, '0') + '.json'},
};

const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64'))
  : Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Harmaasävy-PNG (8 bit, lomittamaton) -> {width, height, data}. Sama purku kuin
// sovelluksen decodePngGray (index.html), mutta synkroninen inflate-funktio.
function decodePngGray(bytes, inflate){
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  for(let i = 0; i < 8; i++) if(bytes[i] !== SIG[i]) throw new Error('ei PNG');
  let pos = 8, width = 0, height = 0, depth = 0, ctype = 0, interlace = 0;
  const idat = [];
  while(pos + 8 <= bytes.length){
    const len = dv.getUint32(pos);
    const type = String.fromCharCode(bytes[pos+4], bytes[pos+5], bytes[pos+6], bytes[pos+7]);
    const body = bytes.subarray(pos + 8, pos + 8 + len);
    if(type === 'IHDR'){ width = dv.getUint32(pos + 8); height = dv.getUint32(pos + 12); depth = body[8]; ctype = body[9]; interlace = body[12]; }
    else if(type === 'IDAT') idat.push(body);
    else if(type === 'IEND') break;
    pos += 12 + len;
  }
  const bpp = {0: 1, 2: 3, 4: 2, 6: 4}[ctype];
  if(depth !== 8 || !bpp || interlace !== 0) throw new Error('PNG-muotoa ei tueta');
  const total = idat.reduce((s, a) => s + a.length, 0), z = new Uint8Array(total);
  let o = 0; for(const a of idat){ z.set(a, o); o += a.length; }
  const raw = inflate(z), stride = width * bpp;
  if(raw.length < height * (stride + 1)) throw new Error('PNG-data vajaa');
  const cur = new Uint8Array(stride), prev = new Uint8Array(stride), out = new Uint8Array(width * height);
  for(let y = 0; y < height; y++){
    const off = y * (stride + 1), ft = raw[off];
    for(let x = 0; x < stride; x++){
      const r = raw[off + 1 + x], a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v;
      switch(ft){
        case 0: v = r; break;
        case 1: v = r + a; break;
        case 2: v = r + b; break;
        case 3: v = r + ((a + b) >> 1); break;
        case 4: { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
                  v = r + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c)); break; }
        default: throw new Error('PNG-suodatin ' + ft);
      }
      cur[x] = v;
    }
    for(let x = 0; x < width; x++) out[y * width + x] = cur[x * bpp];
    prev.set(cur);
  }
  return {width, height, data: out};
}

// Kenttä (taulukko 0..100 tai PNG-merkkijono) -> Float32Array 0..1. missing (esim. 255): arvo > 100 -> NaN (ei dataa).
function decodeField(v, g, inflate, missing){
  const N = g.nlat * g.nlon;
  if(v == null) return null;
  if(Array.isArray(v)){ const out = new Float32Array(N); for(let i = 0; i < N; i++) out[i] = (v[i] || 0) / 100; return out; }
  if(typeof v === 'string'){
    const p = decodePngGray(b64(v), inflate);
    if(p.width !== g.nlon || p.height !== g.nlat) throw new Error('PNG-kentän koko ei täsmää metaan');
    const out = new Float32Array(N);
    for(let i = 0; i < N; i++) out[i] = missing != null && p.data[i] > 100 ? NaN : Math.min(p.data[i], 100) / 100;
    return out;
  }
  return null;
}

// Askelindeksit, joita tarvitaan annetuille hetkille (interpolointi i0..i1).
function stepsFor(times, dates){
  const C = root.AuroraCore || (typeof require === 'function' ? require('../aurora-core.js') : null);
  const need = new Set();
  for(const d of dates){
    if(d < times[0] || d > times[times.length - 1]) continue;
    const tf = C.timeFloatInArray(times, d), i0 = Math.floor(tf);
    need.add(i0); need.add(Math.min(i0 + 1, times.length - 1));
  }
  return [...need].sort((a, b) => a - b);
}

// Laiska malli: meta + valitut askeleet. getJSON(url) -> Promise<olio>.
// Askel kelpaa vain, jos sen t0 (jos on) = metan run (tai ilman run-kenttää 1. aika), ks. stepRunOk.
// Vain kokonaispilvisyys: kerrokset ovat omissa tiedostoissaan eivätkä
// vaikuta näkyvyyteen (2026-10-24).
// Askeltiedoston ajotunniste t0 vs. meta (2026-11-12): jos metassa on ajo (run), t0:n pitää olla TÄSMÄLLEEN se
// (IL editoitu: t0 = origintime = run, eikä ensimmäinen aika-askel -> vanha vertailu hylkäsi IL:n joka ajossa).
// Ilman run-kenttää (vanha HARMONIE-muoto) t0 = ensimmäinen aika-askel kuten ennen. t0 puuttuu -> hyväksytään (vanha muoto).
// ICON-EU (run ISO-merkkijonona) ja ECMWF (run ms): run = ensimmäinen aika-askel = t0, joten tulos ennallaan.
// legacyFirst (HARMONIE, siirtymä 2026-11-12): uuden metan (run) kanssa kelpaa myös VANHAN muodon askel (ei
// t0Kind 'run'), jonka t0 = metan 1. aika-askel (sama aika-akseli). Uuden muodon askel (t0Kind 'run') kelpaa vain,
// jos t0 = run: muuten uudemman ajon askel (t0 = uusi ajo) voisi osua sattumalta 1. aika-askeleeseen.
// Vanha meta + uusi askel hylätään: aika-akseli ei varmistu.
function stepRunOk(meta, t0, legacyFirst = false, t0Kind = null){
  if(t0 == null) return true;
  const r = meta.run != null ? new Date(meta.run).getTime() : NaN, first = new Date(meta.times[0]).getTime();
  if(t0Kind === 'run') return Number.isFinite(r) && t0 === r;
  if(Number.isFinite(r)) return t0 === r || (legacyFirst && t0 === first);
  return t0 === first;
}
async function loadLazyGrid(C, key, dates, getJSON, inflate, base = BASE){
  const M = MODELS[key];
  const meta = await getJSON(base + M.meta);
  const times = meta.times.map(t => new Date(t));
  const r = meta.run ? new Date(meta.run) : null;
  const g = {times, isLazy: true, steps: new Map(), pending: new Set(), stepFile: null,
    run: r && !isNaN(r) && !M.ageFromFirstStep ? r : times[0], runId: r && !isNaN(r) ? r : null, model: key, ...C.gridGeom(meta)};
  const idx = stepsFor(times, dates);
  await Promise.all(idx.map(async i => {
    const d = await getJSON(base + M.step(i));
    if(!stepRunOk(meta, d.t0, !!M.legacyT0, d.t0Kind)) throw new Error(M.name + ' askel ' + i + ' eri ajosta kuin meta');
    const vals = decodeField(d.vals, g, inflate, meta.missing);
    if(!vals) throw new Error(M.name + ' askel ' + i + ': ei arvoja');
    g.steps.set(i, {vals});
  }));
  return g;
}

// Onko malli käyttökelpoinen hälytykseen: ajo enintään maxAgeH tuntia vanha
// ja nykyhetki ennusteen sisällä. Palauttaa {ok, reason}.
function gridFresh(g, now, maxAgeH){
  if(!g) return {ok: false, reason: 'ei dataa'};
  const age = (now.getTime() - g.run.getTime()) / 3600e3;
  if(age > maxAgeH) return {ok: false, reason: 'ajo ' + Math.round(age) + ' h vanha (raja ' + maxAgeH + ' h)'};
  if(now > g.times[g.times.length - 1]) return {ok: false, reason: 'ennuste päättynyt'};
  return {ok: true, reason: 'ajo ' + Math.round(age) + ' h vanha'};
}

const CloudModels = {BASE, BASE_FALLBACK, fallbackGetJSON, MODELS, decodePngGray, decodeField, stepsFor, stepRunOk, loadLazyGrid, gridFresh};
root.CloudModels = CloudModels;
if(typeof module !== 'undefined' && module.exports) module.exports = CloudModels;
})(typeof globalThis !== 'undefined' ? globalThis : this);
