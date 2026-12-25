// Lasinapit ja -valitsimet (Dev-kokeilu 22.12.2026, Pekka): Applen iOS 26 -lasin muoto, valaistus ja liike,
// omat värit. Ladataan VAIN kun Kehittäjä > "Lasinapit (testi)" on päällä (html.glass, rv-glass).
// Lähde: tämä tiedosto; käännös lib/aurora-glass.js komennolla `node scripts/build-glass.mjs`.
// Taittuma: LiquidGlassEngine (liquid-glass-web-react, MIT, Pallav Agarwal), ks. THIRD_PARTY_LICENSES.md.
// Mitat Pekan videoista (Kartat, Asetukset, Safari, Karttaselain, Kuvat, AllTrails; 21.–22.12.2026):
//  - painettaessa kiekko kasvaa n. +16 pt, kapseli suurenee tasaisesti (leveys +15 pt), kasvu ~110 ms
//  - painalluksen väri = alla oleva sisältö kirkastettuna (~2,5x), ei kiinteä sävy
//  - irrotus ~300 ms, hetken alle lepokoon (~0,92) ja takaisin
//  - segmentti: palkki kasvaa hieman, valinta muuttuu palkkia korkeammaksi kirkkaaksi linssiksi, joka liukuu
//    napautettuun kohtaan jo painalluksen aikana; liikkeessä reunassa värihajonta
import { LiquidGlassEngine } from "liquid-glass-web-react";
import { bindSwitch, mkSpring, rubber } from "./gl-controls.js";

// Moottorin asetukset kuten vertailusivulla (glow 0,35 segmentille ja säätimelle; napit ja toistonappi glow 0)
const OPT = { strength: 0.16, chromaticAberration: 0.5, curvature: 0.45, depth: 8, splay: 0.6, glow: 0.35,
  edgeHighlight: 0.45, edgeWidth: 2, specular: 1.2, quality: 256, blur: 0 };
const FROST = 8, MILK = 0.10, GROW = 16;
const hap = () => { try { return G.getHaptic ? G.getHaptic() : null; } catch (e) { return null; } };
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE_OUT = (t) => 1 - Math.pow(1 - t, 3);
function tween(dur, ease, step, done) {
  let last = performance.now(), el = 0, id = 0;
  const f = (now) => { el += Math.min(34, now - last); last = now; const t = Math.min(1, el / dur); step(ease(t)); if (t < 1) id = requestAnimationFrame(f); else done && done(); };
  id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
}
function release(from, e) {
  const a = 0.68; if (e < a) { const t = e / a; return from * Math.pow(1 - t, 2); }
  return -0.22 * Math.sin(Math.PI * (e - a) / (1 - a));
}
// Valoreuna: kirkkain ylävasemmalla ja alaoikealla
function rimCss(k, pri) {
  const hi = ((pri ? 0.55 : 0.75) + 0.2 * k).toFixed(2), lo = pri ? 0.1 : 0.08, mid = (Number(hi) * 0.55).toFixed(2);
  return `position:absolute;pointer-events:none;padding:1.25px;box-sizing:border-box;` +
    `background:conic-gradient(from -45deg,rgba(255,255,255,${hi}) 0deg,rgba(255,255,255,${lo}) 80deg,rgba(255,255,255,${mid}) 180deg,rgba(255,255,255,${lo}) 280deg,rgba(255,255,255,${hi}) 360deg);` +
    `-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)`;
}

// Lepotilan valoreuna (Applen nappi, Pekka 25.12.): valo vain ylhäällä ja alhaalla. Samat arvot kuin index.html --rest-rim;
// painettaessa voimistuu, jotta reuna ei hyppää painalluksen alussa eikä lopussa.
function restRimBg(k) {
  const f = 1 + 0.9 * Math.max(0, k), a = (v) => `rgba(255,255,255,${Math.min(1, v * f).toFixed(3)})`;
  return `linear-gradient(180deg,${a(0.32)},${a(0.1)} 9%,${a(0.05)} 16%,transparent 30%,transparent 70%,${a(0.05)} 84%,${a(0.12)} 91%,${a(0.4)})`;
}
function restRim(k) {
  return "position:absolute;pointer-events:none;padding:1px;box-sizing:border-box;" +
    `background:${restRimBg(k)};` +
    "-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)";
}

// segmentin linssin reuna: vasen-oikea symmetrinen, kirkkain ylhäällä, hieman himmeämpi alhaalla, kyljet himmeät
function segRimCss(k) {
  const hi = (0.6 + 0.25 * k).toFixed(2), lo = (0.16).toFixed(2), bo = (Number(hi) * 0.75).toFixed(2);
  return `position:absolute;pointer-events:none;padding:1.25px;box-sizing:border-box;` +
    `background:linear-gradient(180deg,rgba(255,255,255,${hi}) 0%,rgba(255,255,255,${lo}) 38%,rgba(255,255,255,${lo}) 62%,rgba(255,255,255,${bo}) 100%);` +
    `-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)`;
}

let G = {};

// Vain napin alue kartan WebGL-kankaalta, ILMAN pysäytystä (23.12. Pekka: tasovalikko tökkäsi noustessa). drawImage(kangas)
// ja tavallinen readPixels odottavat GPU:n valmistumista -> mitattu 150–230 ms jumi ☰:n painalluksessa (linssi kopioi kartan).
// WebGL2: readPixels puskuriin (PBO) + aita, tulos luetaan vasta kun GPU on valmis (seuraavissa ruuduissa). Ei WebGL2:ta -> false
// (kutsuja käyttää vanhaa tapaa).
let crTmp = null;
function copyRegionAsync(mc, x, y, w, h, done) {
  try {
    const gl = mc.getContext("webgl2"); if (!gl || !gl.fenceSync) return false;
    const X = Math.max(0, Math.round(x)), Y = Math.max(0, Math.round(y)), W = Math.min(mc.width, Math.round(x + w)) - X, H = Math.min(mc.height, Math.round(y + h)) - Y;
    if (W <= 0 || H <= 0) return false;
    const prev = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING), buf = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ);
    gl.readPixels(X, mc.height - Y - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, prev);
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    let n = 0;
    const poll = () => {
      const st = gl.clientWaitSync(fence, 0, 0);
      if (st === gl.TIMEOUT_EXPIRED && ++n < 60) return requestAnimationFrame(poll);
      gl.deleteSync(fence);
      if (st === gl.WAIT_FAILED || st === gl.TIMEOUT_EXPIRED) { gl.deleteBuffer(buf); return; }
      const px = new Uint8Array(W * H * 4), p0 = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p0); gl.deleteBuffer(buf);
      const row = W * 4, out = new Uint8ClampedArray(px.length);
      for (let r = 0; r < H; r++) out.set(px.subarray((H - 1 - r) * row, (H - r) * row), r * row);   // WebGL alhaalta ylös
      crTmp = crTmp || document.createElement("canvas"); crTmp.width = W; crTmp.height = H;
      crTmp.getContext("2d").putImageData(new ImageData(out, W, H), 0, 0);
      done(crTmp, X - x, Y - y, W, H);
    };
    requestAnimationFrame(poll);
    return true;
  } catch (e) { return false; }
}

// Kartan kopio napin alta (pikapalkki): luetaan MapLibren render-tapahtumassa (ei preserveDrawingBuffer).
function mapSource(cv, el, CW, CH, onDraw) {
  const map = G.getMap ? G.getMap() : null; if (!map || !map.getCanvas) return () => {};
  const draw = () => {
    try {
      const mc = map.getCanvas(), r = el.getBoundingClientRect(), mr = mc.getBoundingClientRect();
      const sx = mc.width / mr.width, cx = r.left + r.width / 2 - mr.left, cy = r.top + r.height / 2 - mr.top;
      const ctx = cv.getContext("2d"), x0 = (cx - CW / 2) * sx, y0 = (cy - CH / 2) * sx, w0 = CW * sx, h0 = CH * sx;
      const ok = copyRegionAsync(mc, x0, y0, w0, h0, (img, dx, dy, W, H) => { if (!alive) return; const k = cv.width / w0; ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(img, dx * k, dy * k, W * k, H * k); onDraw && onDraw(); });
      if (!ok) { ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(mc, x0, y0, w0, h0, 0, 0, cv.width, cv.height); onDraw && onDraw(); }
      // Kopio KERRAN painallusta kohti (Pekka 23.12.: tasovalikko tökkäsi noustessa). Jokainen drawImage WebGL-kankaalta
      // pysäyttää pääsäikeen GPU:n lukuun, ja kartta piirtää joka ruudulla (tuulihiukkaset, ikkunan liuku) -> mitattu
      // ☰:n painalluksesta 170–230 ms jumi tasovalikon avauksessa. Napin alla oleva kartta ei ehdi muuttua sekunnissa.
      map.off("render", draw);
    } catch (e) {}
  };
  let alive = true;
  map.on("render", draw); map.triggerRepaint();
  return () => { alive = false; map.off("render", draw); };
}

// X, takaisin ja järjestysnappi: tausta on tasavärinen, joten linssi on pelkkä värillinen ympyrä ILMAN suotimia, clip-pathia ja
// maskia. iPhonella (Pekan video 25.12.) ne piirtyivät sumennetun ikkunan sisällä mustana neliönä aina, kun linssi kasvoi tai kutistui.
// Väri = sama kuin ennen suotimilla: brightness(1.15 + 1.5k), saturate(1 - 0.25k), päällä maitolasi.
function discColor(bg, k) {
  const n = parseInt(bg.slice(1), 16), b = 1.15 + 1.5 * k, s = 1 - 0.25 * k, m = MILK + 0.04 * k;
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, v * b)), l = 0.213 * c[0] + 0.715 * c[1] + 0.072 * c[2];
  return `rgb(${c.map((v) => Math.round((l + (v - l) * s) * (1 - m) + 255 * m)).join(",")})`;
}
function discLens(el, W0, H0, opts) {
  const c = document.createElement("div"); c.className = "lg-lens";
  c.style.cssText = "position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:-1";
  const disc = document.createElement("div"); c.append(disc);
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.prepend(c);
  let gx = 0.5, gy = 0.35;
  return {
    set(k) {
      const kp = Math.max(0, k), w = W0 + GROW * k, h = H0 + GROW * k, col = discColor(opts.bg || "#16244A", kp), flat = `linear-gradient(${col},${col})`;
      const gl = `radial-gradient(circle at ${gx * 100}% ${gy * 100}%,rgba(255,255,255,${(0.35 * kp).toFixed(3)}),transparent 60%)`;
      // reuna (restRimBg) näkyy vain 1 px:n reunuksen kohdalla: sisäosan kerrokset peittävät sen
      disc.style.cssText = `position:absolute;box-sizing:border-box;border:1px solid transparent;left:${-w / 2}px;top:${-h / 2}px;width:${w}px;height:${h}px;border-radius:${h / 2}px;` +
        `background:${gl} border-box padding-box,${flat} border-box padding-box,${restRimBg(kp)} border-box,${gl} border-box,${flat} border-box`;
    },
    glint(x, y) { gx = x; gy = y; }, destroy() { c.remove(); } };
}

let iconSeq = 0;   // linssin kuvakekopioiden omat tunnukset
// Yksi lasilinssi napin sisään (painalluksen ajaksi). kind: x (discLens) | fab | pri | sec | play
function lens(el, kind, W0, H0, opts) {
  if (kind === "x") return discLens(el, W0, H0, opts);
  const pill = kind === "pri" || kind === "sec";
  const grow = opts.grow || GROW;
  const GX = pill ? (W0 + 15) / W0 : (W0 + grow) / W0, GY = pill ? GX : (H0 + grow) / H0;
  const pad = 22, CW = Math.ceil(W0 * GX) + 2 * pad, CH = Math.ceil(H0 * GY) + 2 * pad;
  const c = document.createElement("div"); c.className = "lg-lens";
  c.style.cssText = `position:absolute;left:50%;top:${opts.cy != null ? opts.cy + "px" : "50%"};width:${CW}px;height:${CH}px;margin:${-CH / 2}px 0 0 ${-CW / 2}px;pointer-events:none;z-index:${opts.z != null ? opts.z : -1}`;
  const filtered = document.createElement("div");
  filtered.style.cssText = `position:absolute;inset:0;overflow:hidden;background:${opts.bg || "#16244A"}`;
  // Kuten vertailusivulla: huurre ja kirkastus kopioon (src), EI filtered-elementtiin, jonka suotimen moottori omistaa
  // (22.12.: blur filtered-elementissä korvasi taittuman, iPhonella näkyi neliön muotoinen alue).
  const src = document.createElement("div"); src.style.cssText = `position:absolute;inset:-24px;background:${opts.bg || "#16244A"}`; filtered.appendChild(src);
  let stopSrc = () => {}, ready = !opts.map, onReady = null, readyT = 0;
  if (opts.map) { const m = 24, cv = document.createElement("canvas"); cv.width = (CW + 2 * m) * 2; cv.height = (CH + 2 * m) * 2; cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; src.appendChild(cv);
    // 22.12. video: linssi näkyi ensimmäisissä ruuduissa tyhjänä tummana kiekkona ennen kartan kopiota -> näkyviin vasta kun kopio on piirretty
    c.style.opacity = "0";
    // Kopio valmistuu 2–3 ruudun päästä. Napin oma ulkoasu pysyy näkyvissä siihen asti (bindPress odottaa whenReady:tä); ennen nappi
    // katosi heti ja koko palkki välähti pois (Pekan video 25.12.). Kartta ei piirrä 150 ms:ssa -> linssi ilman kopiota.
    const show = () => { if (ready) return; ready = true; clearTimeout(readyT); c.style.opacity = ""; if (onReady) onReady(); };
    readyT = setTimeout(show, 150); stopSrc = mapSource(cv, el, CW + 2 * m, CH + 2 * m, show); }
  if (opts.img) { const im = opts.img.cloneNode(); const r = opts.img.getBoundingClientRect(), er = el.getBoundingClientRect();
    im.style.cssText = `position:absolute;object-fit:cover;max-width:none;left:${24 + r.left - (er.left + er.width / 2 - CW / 2)}px;top:${24 + r.top - (er.top + (opts.cy != null ? opts.cy : er.height / 2) - CH / 2)}px;width:${r.width}px;height:${r.height}px`;
    src.appendChild(im);
    if (opts.scrim) { const s2 = document.createElement("div"); s2.style.cssText = `position:absolute;inset:0;background:${opts.scrim}`; filtered.appendChild(s2); } }
  const tint = document.createElement("div"), glint = document.createElement("div"), rim = document.createElement("div");
  const defs = document.createElement("div"), shadow = document.createElement("div"); shadow.style.cssText = "position:absolute;pointer-events:none";
  c.append(filtered, tint, glint, rim, defs, shadow);
  // Ikoni linssin päällä kuten vertailusivun mkGlassBtn (lab): napin oma ikoni piiloon painalluksen ajaksi, kopio linssin
  // keskelle; väri luetaan napista joka ruudulla -> päälle/pois-tila näkyy heti irrotuksessa (22.12. video: ikoni katosi linssin alle)
  let icon = null, iconSrc = null;
  if (opts.icon || opts.iconEl) { iconSrc = opts.iconEl || el.querySelector(":scope > svg"); if (iconSrc) {
    icon = document.createElement("div");
    icon.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))";
    const sv = iconSrc.cloneNode(true); sv.removeAttribute("id"); 
    // Kopion sisäiset tunnukset (liukuvärit, rajaukset) omiksi: sama id kahdesti ja kopion poisto voi rikkoa napin oman kuvakkeen (24.12.)
    if (sv.querySelector("[id]")) { const n = "lgc" + (++iconSeq) + "-"; sv.innerHTML = sv.innerHTML.replace(/ id="/g, ` id="${n}`).replace(/url\((&quot;|")?#/g, (m) => m + n); }
    const ir = iconSrc.getBoundingClientRect(); sv.style.width = ir.width + "px"; sv.style.height = ir.height + "px";
    if (opts.iconEl) { const ic = getComputedStyle(iconSrc); sv.style.boxSizing = ic.boxSizing; sv.style.padding = ic.padding; for (const q of ["fontFamily", "fontSize", "fontWeight", "letterSpacing"]) sv.style[q] = ic[q]; sv.style.flex = "none"; }
    icon.appendChild(sv); c.appendChild(icon); if (ready) iconSrc.style.visibility = "hidden"; } }
  // Pikapalkki ja ☰ (position:fixed, pieni oma kerros): linssi koko näytön kerrokseen napin kohdalle, kuten alivalikon napit
  // (#menus, inset 0). 22.12. Pekka: iPhonella linssin sisällä näkyi siirtynyt neliö vain pikapalkin napeissa.
  let layer = null, followId = 0;
  if (opts.layer) {
    const r = el.getBoundingClientRect();
    layer = document.createElement("div"); layer.className = "lg-fablayer";
    layer.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${opts.layerZ || 29}`;
    // Vieritettävän alueen sisällä (Kaikki kamerat): kerros rajataan alueen kohdalle, ettei linssi nouse otsikkorivin päälle
    const clip = () => { const q = opts.clip.getBoundingClientRect(); layer.style.clipPath = `inset(${q.top}px ${innerWidth - q.right}px ${innerHeight - q.bottom}px ${q.left}px)`; };
    const place = (b) => { c.style.left = b.left + b.width / 2 + "px"; c.style.top = b.top + (opts.cy != null ? opts.cy : b.height / 2) + "px"; };
    if (opts.clip) clip();
    if (opts.warm) layer.style.opacity = "0.01";
    place(r); c.style.zIndex = "0";
    layer.append(c); document.body.append(layer);
    // Kerros ei vieri listan mukana: linssi seuraa nappia joka ruudulla (24.12. Pekan video: toistonappi jäi paikalleen, kun lista lähti liikkeelle)
    if (opts.clip) {
      let lx = r.left, ly = r.top;
      const follow = () => {
        followId = requestAnimationFrame(follow);
        if (!el.isConnected) return;
        const b = el.getBoundingClientRect(); if (b.left === lx && b.top === ly) return;
        lx = b.left; ly = b.top; place(b); clip();
      };
      followId = requestAnimationFrame(follow);
    }
  } else {
    // 22.12. Pekka: Peruuta-napin linssi ikkunan keskellä -> napilla ei ollut omaa sijoitusta (static), linssi asettui ikkunaan
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    if (opts.append) el.append(c); else el.prepend(c);
  }
  const engine = new LiquidGlassEngine({ container: c, filtered, defsHost: defs, shadow },
    { ...OPT, radius: "auto", glow: 0, strength: (kind === "play" ? 7 : 4) / Math.max(CW, CH), width: Math.round(W0 * GX), height: Math.round(H0 * GY), edgeHighlight: pill ? 0.2 : 0.5, depth: pill ? 6 : OPT.depth });
  engine.setPosition(0.5, 0.5);
  let lastSt = -1;
  // Kulman säde: kapseli (h/2) tai napin oma säde skaalattuna (tasovalikon ruudukkopillerit 56 px / 22 px)
  const RAD = (h) => opts.r ? Math.min(h / 2, opts.r * h / H0) : h / 2;
  let gx = 0.5, gy = 0.35;
  if (opts.r) engine.setOptions({ radius: RAD(H0 * GY) });
  // Pikavalikon nappi (Pekka 24.12., Applen napin mukaan): levossa tummansininen lasi (80 %, sama kuin index.html html.glass .fab),
  // painettuna kirkkaampi sininen (78 %), jonka läpi kartta näkyy terävänä; ei valopilkkua. Muut lasinapit kirkastuvat kuten ennen.
  const fab = kind === "fab";
  const set = (k) => {
    const kp = Math.max(0, k);
    src.style.filter = kind === "pri" ? "" : `blur(${fab ? Math.max(0.5, 1.5 - kp).toFixed(2) : opts.map || opts.img ? FROST : 0}px) brightness(${(fab ? 1 + 0.15 * kp : 1.15 + 1.5 * kp).toFixed(3)}) saturate(${(fab ? 0.4 + 0.2 * kp : opts.map || opts.img ? 1 + 0.3 * kp : 1 - 0.25 * kp).toFixed(3)})`;
    const w = W0 * (1 + (GX - 1) * k), h = H0 * (1 + (GY - 1) * k), lx = (CW - w) / 2, ly = (CH - h) / 2;
    c.style.clipPath = `inset(${ly}px ${lx}px round ${RAD(h)}px)`;
    const box = `left:${lx}px;top:${ly}px;width:${w}px;height:${h}px;border-radius:${RAD(h)}px;`;
    const tb = kind === "pri" ? `color-mix(in srgb,${opts.fill || "#3DF2A0"} ${Math.round(95 - 15 * k)}%,transparent)` : fab ? `rgba(${Math.round(15 + 29 * kp)},${Math.round(30 + 40 * kp)},${Math.round(70 + 58 * kp)},${(0.8 - 0.02 * kp).toFixed(3)})` : `rgba(255,255,255,${(MILK + 0.04 * kp).toFixed(3)})`;
    const on = kind === "fab" && (el.classList.contains("on") || el.classList.contains("active"));   // valovanne (päätös 181): samat muuttujat kuin index.html html.glass .fab.on
    tint.style.cssText = `position:absolute;pointer-events:none;${box}background:${tb};box-shadow:${on ? "var(--on-inner)," : ""}0 ${2 + 4 * k}px ${6 + 10 * k}px rgba(0,0,0,.3)`;
    const onMask = "radial-gradient(farthest-side,transparent calc(100% - 1.7px),#000 calc(100% - 1.1px))";
    rim.style.cssText = on ? `position:absolute;pointer-events:none;${box}background:var(--on-rim);-webkit-mask:${onMask};mask:${onMask}` : (fab ? restRim(k) : rimCss(k, kind === "pri")) + ";" + box;
    if (icon) { icon.classList.toggle("lg-ico-on", on); icon.style.color = getComputedStyle(opts.iconEl ? iconSrc : el).color; icon.style.transform = `scale(${1 + (Math.min(GX, GY) - 1) * 0.6 * k})`; }
    glint.style.cssText = `position:absolute;pointer-events:none;${box}background:radial-gradient(circle at ${gx * 100}% ${gy * 100}%,rgba(255,255,255,${((fab ? 0.06 : 0.35) * kp).toFixed(3)}),transparent ${fab ? 100 : 60}%)`;
    // 23.12. Pekan video: koon muutos joka ruudulla rakensi taittumakartan uudelleen (canvas -> data-URL -> feImage, iPhonella
    // asynkroninen) -> kasvun ajan linssi ilman karttaa (sininen), sitten kartan kanssa (harmaa), ja raskas pääsäie viivästi
    // valinnan. Kartta rakennetaan nyt KERRAN täyteen kokoon (alla), ruudulla muuttuu vain voimakkuus (nopea polku).
    const st = Math.round(((kind === "play" ? 7 : pill ? 8 * kp : 4 + 10 * kp) / Math.max(CW, CH)) * 1e4) / 1e4;
    if (st !== lastSt) { lastSt = st; engine.setOptions({ strength: st }); }
    if (opts.label) opts.label.style.transform = `scale(${1 + (Math.min(GX, GY) - 1) * (pill ? 1 : 0.6) * k})`;
  };
  return { set, map: !!opts.map, whenReady(cb) { if (ready) cb(); else onReady = cb; }, hideSrc() { if (iconSrc) iconSrc.style.visibility = "hidden"; },
    glint(x, y) { gx = x; gy = y; }, destroy() { cancelAnimationFrame(followId); clearTimeout(readyT); onReady = null; stopSrc(); engine.destroy(); c.remove(); if (iconSrc) iconSrc.style.visibility = ""; if (layer) layer.remove(); if (opts.label) opts.label.style.transform = ""; } };
}

// Painalluksen elinkaari yhdelle napille
function bindPress(el, kind, cfg) {
  let L = null, k = 0, stop = null, canceled = false;
  // Kartan kopiota käyttävä linssi: kasvu alkaa vasta kun linssi näkyy, ja irrotus odottaa kasvun loppuun (nopea napautus)
  let growing = false, upEv = null;
  const grow = () => { const f = k; growing = true; stop = tween(reduce() ? 1 : 110, EASE_OUT, (t) => { k = f + (1 - f) * t; L && L.set(k); },
    () => { growing = false; if (upEv) { const e = upEv; upEv = null; up(e); } }); };
  const down = (e) => {
    if (e.button > 0) return;
    canceled = false;
    el._lgT = performance.now();
    const r = el.getBoundingClientRect();
    const W0 = cfg.w ? cfg.w(el) : r.width, H0 = cfg.h ? cfg.h(el) : r.height;
    const g = () => L && L.glint(0.5 + (e.clientX - r.left - r.width / 2) / W0, 0.5 + (e.clientY - r.top - r.height / 2) / H0);
    // Uusi painallus kesken irrotuksen: sama linssi kasvaa uudelleen (uusi kopio jättäisi napin hetkeksi pois näkyvistä)
    if (L && L.map) { upEv = null; if (!growing) { stop && stop(); g(); grow(); } return; }
    if (L) { stop && stop(); L.destroy(); L = null; }
    try { L = lens(el, cfg.kind ? cfg.kind(el) : kind, W0, H0, cfg.opts ? cfg.opts(el) : {}); } catch (err) { L = null; window.__lgErr = String(err && err.stack || err); return; }
    g(); L.set(k);
    if (L.map) {
      const me = L; growing = true; upEv = null;
      // Napin oma ulkoasu pois vasta ruutua myöhemmin kuin linssi näkyy: välissä ei ole yhtään tyhjää ruutua
      me.whenReady(() => { if (L !== me) return; grow(); requestAnimationFrame(() => { if (L === me) { me.hideSrc(); el.classList.add("lg-pressed"); } }); });
      return;
    }
    el.classList.add("lg-pressed"); grow();
  };
  const up = (e) => {
    if (!L) return;
    if (L.map && growing) { upEv = e || {}; return; }
    const f = k; stop && stop(); growing = false; upEv = null;
    // Vieritys vie kosketuksen (pointercancel): linssi pois nopeasti ilman joustoa, ettei se näy liikkuvan listan päällä
    const scrolled = kind === "play" && e && e.type === "pointercancel";
    if (scrolled) canceled = true;
    const quick = canceled;
    stop = tween(reduce() ? 1 : quick ? 120 : 300, (t) => t, (t) => { k = quick ? f * (1 - t) : release(f, t); L && L.set(k); },
      () => { k = 0; if (L) { L.destroy(); L = null; } el.classList.remove("lg-pressed"); });
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
  el.addEventListener("pointerleave", up);
  el._lgDown = down; el._lgUp = up;
}

// iOS ohjaa napin reunan ohi osuvan napautuksen napille (click), mutta pointerdown menee kartalle -> ei painallusefektiä.
// Siksi napin vierestä (enintään NEAR px) alkava painallus näyttää saman efektin (Pekka 22.12.).
const NEAR = 14;
addEventListener("pointerdown", (e) => {
  if (e.button > 0 || !document.documentElement.classList.contains("glass")) return;
  if (e.target.closest && e.target.closest("[data-lg]")) return;
  let best = null, bd = NEAR;
  document.querySelectorAll('[data-lg="fab"],[data-lg="x"]').forEach((el) => {
    if (!el._lgDown) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
    const d = Math.hypot(dx, dy); if (d <= bd) { bd = d; best = el; }
  });
  if (!best) return;
  const el = best; el._lgDown(e);
  const end = (ev) => { if (ev.pointerId !== e.pointerId) return; removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true); el._lgUp(); };
  addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
}, true);
// Varmistus: jos nappi sai clickin ilman omaa painallusta (kosketus kauempana kuin NEAR), efekti näytetään clickistä.
addEventListener("click", (e) => {
  if (!document.documentElement.classList.contains("glass") || !e.target.closest) return;
  const el = e.target.closest('[data-lg="fab"],[data-lg="x"]');
  if (!el || !el._lgDown || (el._lgT && performance.now() - el._lgT < 800)) return;
  el._lgDown({ button: 0, clientX: e.clientX, clientY: e.clientY }); setTimeout(() => el._lgUp && el._lgUp(), 130);
}, true);

// Segmentti (.seg + .seg-ind): painettaessa valinta muuttuu linssiksi, joka liukuu napautettuun kohtaan;
// vetämällä valinta vaihtuu napin click()-kutsulla (sovelluksen oma logiikka ennallaan).
// Selaimen oma click (isTrusted) estetään hetken painalluksen jälkeen, kun valinta tehdään koodista.
// Ikkunan capture-vaihe ajetaan ennen sovelluksen omia kuuntelijoita (myös dokumentin haptiikka).
// Sovellus voi piirtää säätimen uudelleen (esim. tasovalikko), joten estetään myös saman kohdan click (talteen otettu alue).
let blockEl = null, blockUntil = 0, blockRect = null;
function blockClick(el) { blockEl = el; blockRect = el.getBoundingClientRect(); blockUntil = performance.now() + 700; }
addEventListener("click", (e) => {
  if (!e.isTrusted || !blockEl || performance.now() > blockUntil) return;
  const r = blockRect, inRect = r && e.clientX >= r.left - 12 && e.clientX <= r.right + 12 && e.clientY >= r.top - 12 && e.clientY <= r.bottom + 12;
  if (blockEl.contains(e.target) || inRect) { e.stopImmediatePropagation(); e.preventDefault(); blockEl = null; }
}, true);
export { blockClick };

// Segmentti Applen videon mukaan (Pekka 22.12. klo 23.19), mitattu 60 fps ruuduista (ura 647 x 139, pilleri 4 px sisennys,
// linssi enimmillään pilleri + 0,35 x pilleriin korkeus leveyteen ja 1,45 x korkeus, tekstit 1,17 x, reunakaista 6,5 % puolileveydestä):
// kasvu 200 ms paikallaan (ease-in-out), liike vasta irrotuksessa ~480 ms / segmentti (ease-in-out), kutistus 170 ms alkaa 55 %:ssa liikettä,
// perillä jousto 0,93 (~80 ms) -> 1,02 (~0,29 s) -> 1.
// (v1.637, verkkosivun video) SEG_WEB: linssi +35 % / +45 % pillerin korkeudesta, tekstit 1,17x, kasvu 200 ms, liike 480 ms.
const SEG_WEB = { lw: 0.35, lh: 0.45, mag: 0.17, edge: 0.09, moveDelay: 60, fadeK: 6, shadow: "0 6px 18px rgba(0,0,0,.32),0 2px 5px rgba(0,0,0,.18)", growMs: 200, moveMs: 480, moveMin: 260, shrinkAt: 0.55, shrinkMs: 170, bounceA: 0.125, bz: 6.5, bw: 15, bounceMs: 600 };
// Puhelimen oma säädin tummassa tilassa (Pekka 23.12. klo 0.09, Ruutuaika > Apit ja sivustot, 60 fps): linssi vain ~6 % leveämpi
// ja ~15 % korkeampi kuin pilleri, EI suurennusta, sisus uran sävyinen (kirkas), reunassa teksti puristuu ja saa värihajonnan,
// liikkeessä linssi venyy ~15 %, liike alkaa heti ja on perillä ~220 ms:ssa, perillä pillerin leveys joustaa ~0,5 s.
const SEG_PHONE = { lw: 0.24, lh: 0.15, mag: 0, edge: 0.1, sq: 0.34, chroma: true, stretch: 0.15, moveDelay: 0, fadeK: 6, shadow: "none", growMs: 80, moveMs: 220, moveMin: 160, shrinkAt: 0.8, shrinkMs: 110, bounceA: 0.06, bz: 7, bw: 16, bounceMs: 500 };
// ei käytössä oleva valinta: linssi käy osan matkasta (reach) ja palaa (Pekka 23.12.)
const SEG_DIS = { reach: 0.4, outMs: 170, backMs: 320 };
// valinta: oletus puhelimen säädin; vanha verkkosivun versio localStorage lg-seg = "web" (testisivu ?seg=web)
const SEG = (() => { try { if (/[?&]seg=web/.test(location.search) || localStorage.getItem("lg-seg") === "web") return SEG_WEB; } catch (e) {} return SEG_PHONE; })();
// (HISTORIA) Vertailusivun mkSeg sellaisenaan (Pekka 22.12.: täsmälleen samat arvot): linssi = valinta + 18 px leveämpi ja palkkia
// 3 px korkeampi, liike jousella 700/52 (myös veto), kasvu 80 ms, kutistus 150 ms (napautus 170 ms viiveellä, veto 30 ms),
// palkki kasvaa (+12 / +2 px), tekstit kirkastuvat, linssin tekstit suurenevat 8 %, liikkeessä värihajonta reunassa.
function bindSeg(seg) {
  if (seg.dataset.lg) return; seg.dataset.lg = "1";
  const opts = () => [...seg.querySelectorAll(":scope > button")];
  const at = (x) => { const bs = opts(); let best = null, d = 1e9; for (const b of bs) { const r = b.getBoundingClientRect(); if (x >= r.left && x < r.right) return b; const m = Math.abs(x - (r.left + r.width / 2)); if (m < d) { d = m; best = b; } } return best; };
  seg.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || seg.closest("[aria-disabled=true]")) return;
    const bs = opts(), sel = bs.find((b) => b.getAttribute("aria-checked") === "true"); if (!sel) return;
    if (seg._lgDone) seg._lgDone(); else seg.style.transform = "";
    if (seg._lgHost) { seg._lgHost.remove(); seg._lgHost = null; }
    const sr = seg.getBoundingClientRect(), W = sr.width, H = sr.height, rr = sel.getBoundingClientRect();
    const bs0 = opts(), maxW = Math.max(...bs0.map((b) => b.getBoundingClientRect().width)), sw = rr.width, ph = rr.height, pad = 26, LW = SEG.lw * ph, LH = SEG.lh * ph, CW = maxW + LW + 2 * pad, CH = Math.max(H, ph + LH) + 2 * pad;
    const bl = seg.clientLeft || 0, bt = seg.clientTop || 0, leftOf = (b) => b.getBoundingClientRect().left - sr.left;
    const c = document.createElement("div"); c.className = "lg-seglens";
    c.style.cssText = `position:absolute;top:${(H - CH) / 2}px;width:${CW}px;height:${CH}px;pointer-events:none;z-index:3;opacity:0`;
    const filtered = document.createElement("div");
    filtered.style.cssText = "position:absolute;inset:0;overflow:hidden";
    // Linssin sisältö (tausta + tekstit) moottorin suotimen ULKOPUOLELLA (22.12. klo 23.32 iPhone: suotimen alla teksti katosi
    // ja linssiin jäi tumma suorakulmio; moottori ei taita segmentissä mitään, strength 0, joten suodinta ei tarvita sisällölle).
    const inner = document.createElement("div");
    // Linssin täyttö tasainen uran sävy hieman vaaleampana (Apple: linssin sisällä ei näy uran reunoja; 22.12. klo 23.47 Pekka:
    // läpi näkyvät uran ylä- ja alareuna (alla varjo) saivat linssin näyttämään vinolta / ei vaakatasossa)
    inner.style.cssText = `position:absolute;inset:0;overflow:hidden;background:color-mix(in srgb,#F4F7FF ${SEG.mag ? 7 : 2}%,${getComputedStyle(seg).backgroundColor})`;
    const copyWrap = document.createElement("div");
    copyWrap.style.cssText = `position:absolute;top:${(CH - H) / 2}px;width:${W}px;height:${H}px`;
    // Linssin teksti kuten vertailusivulla (mkLabels): pelkät tekstit valkoisina, ei kloonattuja nappeja
    // (22.12. iPhone: kloonattujen nappien teksti ei näkynyt linssin läpi, vain sotkua alareunassa).
    const copy = document.createElement("div");
    copy.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none`;
    for (const b of bs) {
      const br = b.getBoundingClientRect(), cs = getComputedStyle(b), s = document.createElement("span");
      s.style.cssText = `position:absolute;left:${br.left - sr.left}px;top:${br.top - sr.top}px;width:${br.width}px;height:${br.height}px;display:flex;align-items:center;justify-content:center;gap:${cs.columnGap === "normal" ? "0px" : cs.columnGap};font-family:${cs.fontFamily};font-size:${cs.fontSize};letter-spacing:${cs.letterSpacing};font-weight:600;color:#F4F7FF;white-space:nowrap;line-height:1`;
      for (const n of b.childNodes) { const m = n.cloneNode(true); if (m.nodeType === 1) { m.removeAttribute("id"); m.querySelectorAll("[id]").forEach((q) => q.removeAttribute("id")); } s.appendChild(m); }
      copy.appendChild(s);
    }
    copyWrap.appendChild(copy);
    const mkWrap = (cw) => { const d = document.createElement("div"); d.style.cssText = "position:absolute;inset:0"; d.appendChild(cw); inner.appendChild(d); return d; };
    const mid = mkWrap(copyWrap), edL = mkWrap(copyWrap.cloneNode(true)), edR = mkWrap(copyWrap.cloneNode(true));
    // värihajonta reunassa (puhelimen säädin): punainen ja sininen kopio sivuttain
    if (SEG.chroma) for (const ed of [edL, edR]) ed.querySelectorAll("span").forEach((q) => { q.style.textShadow = "-2px 0 rgba(255,70,110,.85),2px 0 rgba(70,170,255,.85),0 0 1px rgba(255,230,120,.6)"; });
    const lrim = document.createElement("div"), disp = document.createElement("div"), defs = document.createElement("div"), shadow = document.createElement("div");
    shadow.style.cssText = "position:absolute;pointer-events:none";
    const DISP = "position:absolute;pointer-events:none;padding:2px;box-sizing:border-box;background:conic-gradient(from 200deg,#ff5a7a,#ffd36b,#7dffb0,#5cc8ff,#b48cff,#ff5a7a);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);filter:blur(1px);";
    c.append(inner, filtered, defs, shadow, lrim, disp);
    // Linssi koko näytön kerrokseen segmentin kohdalle (kuten säädin ja pikapalkki): 22.12. iPhone-video: ikkunan sisällä
    // (siirretty/skaalattu esivanhempi) linssi näytti tyhjän pillerin ilman tekstejä ja reunavalo siirtyi sivuun.
    const host = document.createElement("div"); host.className = "lg-seghost"; host.setAttribute("aria-hidden", "true");
    host.style.cssText = `position:fixed;left:${sr.left}px;top:${sr.top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:2147483000`;
    // varjo linssin alla (clip-path leikkaisi sen linssin sisällä)
    const lsh = document.createElement("div"); lsh.style.cssText = `position:absolute;pointer-events:none;box-shadow:${SEG.shadow};opacity:0`;
    host.appendChild(lsh); host.appendChild(c); document.body.appendChild(host); seg._lgHost = host;
    // Ei lasimoottoria segmentissä (22.12. klo 23.37 iPhone: moottorin suodin piirsi linssin alareunaan vaakaviivan, eikä se taita
    // segmentissä mitään, strength 0). Reuna = oma lrim, sisältö = inner.
    const engine = { setOptions() {}, refresh() {}, destroy() {} };
    void sw; void filtered; void defs; void shadow;
    const ind = seg.querySelector(".seg-ind");
    // Applen video (22.12. klo 23.19, Pekka: "täysin Applen videon mukaisesti"): pilleri vaihtaa leveyttä valinnan mukaan,
    // linssi kasvaa painettaessa paikallaan, liikkuu vasta irrotuksessa, kutistuu perillä ja pilleri joustaa.
    const lefts = bs.map((b) => leftOf(b)), widths = bs.map((b) => b.getBoundingClientRect().width);
    const widthAt = (px) => { if (px <= lefts[0]) return widths[0]; for (let i = 0; i < lefts.length - 1; i++) if (px <= lefts[i + 1]) { const f = (px - lefts[i]) / Math.max(1, lefts[i + 1] - lefts[i]); return widths[i] + (widths[i + 1] - widths[i]) * f; } return widths[widths.length - 1]; };
    let st = 0, x = leftOf(sel), k = 0, sc = 1, stopK = null, stopMv = null, stopB = null, target = sel, alive = true, held = true, grown = false, shrinking = false;
    const place = () => {
      if (!alive) return;
      const pw = widthAt(x);
      // vihreä pilleri seuraa linssiä ja joustaa perillä (sc)
      if (ind) { ind.style.opacity = String(Math.max(0, 1 - k * SEG.fadeK)); ind.style.transition = "none"; ind.style.width = `${pw}px`; ind.style.transformOrigin = "50% 50%"; ind.style.transform = `translateX(${x - bl}px) scale(${sc})`; }
      const w = (pw + LW * k) * (1 + st), h = (ph + LH * k) * (1 - 0.25 * st), cx = x + pw / 2, cy = CH / 2;
      const ox = cx - CW / 2; c.style.left = `${ox}px`;
      const l = (CW - w) / 2, t = (CH - h) / 2, a = w / 2, e = Math.min(a * SEG.edge, a), M = 1 + SEG.mag * k;
      c.style.clipPath = `inset(${t}px ${l}px round ${h / 2}px)`;
      const box = `left:${l}px;top:${t}px;width:${w}px;height:${h}px;border-radius:${h / 2}px;`;
      // reuna symmetrisenä (22.12. klo 23.58 Pekka: vino heijastus, kirkas vasen yläkulma + oikea alakulma, sai linssin näyttämään vinolta)
      lrim.style.cssText = segRimCss(k) + ";" + box;
      // tekstit kirkastuvat (valitun tumma teksti häviää vihreän pilleriin mukana)
      const base = `color-mix(in srgb,#A3AFCB ${Math.round(100 - 70 * Math.max(0, k))}%,#F4F7FF)`, q = Math.round(100 * Math.max(0, 1 - k * SEG.fadeK));
      for (const b of opts()) b.style.transition = "none", b.style.color = b.getAttribute("aria-checked") === "true" ? `color-mix(in srgb,#070E20 ${q}%,${base})` : base;
      c.style.opacity = String(Math.min(1, k * SEG.fadeK));
      lsh.style.opacity = String(Math.min(1, k * SEG.fadeK)); Object.assign(lsh.style, { left: `${ox + l}px`, top: `${(H - CH) / 2 + t}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${h / 2}px` });
      // keskellä suurennus M (Apple 1,17), reunoilla ohut kaista, johon linssin reunan ja suurennetun alueen väli puristuu
      // (Applella reunalla puristuneet tekstinpalat: sisällä "Lib", reunassa kapea "r", ulkona "rary")
      // puhelimen säädin (mag 0): reunakaista näyttää sisäreunasta alkaen 1/sq-kertaisen alueen puristettuna
      const sxe = SEG.sq ? SEG.sq : e / Math.max(0.001, a - (a - e) / M), eo = SEG.sq ? a - e : a;
      for (const [wrap, cl, ox2, sx] of [[mid, `inset(0 ${l + e}px 0 ${l + e}px)`, cx, M], [edL, `inset(0 ${CW - l - e}px 0 ${l}px)`, cx - eo, sxe], [edR, `inset(0 ${l}px 0 ${CW - l - e}px)`, cx + eo, sxe]]) {
        wrap.style.clipPath = cl; const cw = wrap.firstChild; cw.style.left = `${-ox}px`;
        cw.style.transformOrigin = `${ox2}px ${cy - (CH - H) / 2}px`; cw.style.transform = `scale(${sx},${M})`;
      }
      if (k > 0.01) { engine.setOptions({ width: Math.round(w), height: Math.round(h) }); engine.refresh(); }
    };
    const spr = mkSpring(() => x, (v) => { x = v; place(); }, 700, 52);
    const done = () => { if (!alive) return; alive = false; seg._lgDone = null; spr.stop(); stopK && stopK(); stopMv && stopMv(); stopB && stopB(); try { engine.destroy(); } catch (err) {} host.remove(); if (seg._lgHost === host) seg._lgHost = null; seg.classList.remove("lg-segpress"); seg.style.transform = "";
      for (const b of opts()) { b.style.color = ""; b.style.transition = ""; }
      if (ind) { const s2 = opts().find((b) => b.getAttribute("aria-checked") === "true");
        ind.style.transformOrigin = "";
        if (s2 && s2.offsetWidth) { ind.style.width = `${s2.offsetWidth}px`; ind.style.transform = `translateX(${s2.offsetLeft}px)`; }
        ind.style.opacity = ""; void ind.offsetWidth; ind.style.transition = ""; } };
    seg._lgDone = done;
    // perillä: pilleri painuu ~0,93:een ja palaa ~1,02:n kautta (Apple: ~95 ms pohjaan, ~0,35 s huippuun, ~0,6 s lepoon)
    const bounce = () => { if (reduce()) return done(); stopB = tween(SEG.bounceMs, (u) => u, (u) => { const tt = u * SEG.bounceMs / 1000; sc = 1 - SEG.bounceA * Math.exp(-SEG.bz * tt) * Math.sin(SEG.bw * tt); place(); }, () => { sc = 1; place(); done(); }); };
    const shrink = () => { if (shrinking) return; shrinking = true; stopK && stopK(); const f = k; stopK = tween(reduce() ? 1 : SEG.shrinkMs, (u) => u * u, (u) => { k = f * (1 - u); place(); }, () => { k = 0; place(); stopMv ? null : bounce(); }); };
    const grow = () => { stopK && stopK(); const f = k; stopK = tween(reduce() ? 1 : SEG.growMs, (u) => 0.5 - 0.5 * Math.cos(Math.PI * u), (u) => { k = f + (1 - f) * u; place(); }, () => { grown = true; if (!held) settle(); }); };
    // liike kohteeseen: kesto etäisyyden mukaan (Apple: yksi segmentti ~0,48 s), ease-in-out; kutistus alkaa 55 %:ssa
    let moveTo = null;
    // Apple: linssi lähtee liikkeelle ~60 ms irrotuksen jälkeen (vertailukuva 22.12.)
    let delayed = false;
    const settle = () => {
      if (!alive || !grown) return;
      if (!delayed && !reduce()) { delayed = true; setTimeout(settle, SEG.moveDelay); return; }
      spr.stop();
      const ti = bs.indexOf(target), from = x, unit = Math.max(1, Math.abs((lefts[1] ?? lefts[0] + 1) - lefts[0]));
      // Ei käytössä oleva valinta (esim. Valittu piste ilman pistettä; Pekka 23.12.: linssi meni perille asti = kankea):
      // linssi käy vain ~40 % matkasta ja palaa jousena nykyiseen valintaan.
      if (target && target !== sel && target.getAttribute("aria-disabled") === "true" && ti >= 0) {
        const back = lefts[bs.indexOf(sel)], peak = back + (lefts[ti] - back) * SEG_DIS.reach;
        const goBack = () => { const f2 = x; stopMv = tween(reduce() ? 1 : SEG_DIS.backMs, (u) => 1 - Math.pow(1 - u, 3), (u) => { st = 0; x = f2 + (back - f2) * u; place(); if (u >= 0.6) shrink(); }, () => { stopMv = null; x = back; place(); if (k <= 0.001) bounce(); else shrink(); }); };
        stopMv && stopMv(); target = sel;
        if (Math.abs(from - back) >= Math.abs(peak - back) || reduce()) { goBack(); return; }
        stopMv = tween(SEG_DIS.outMs, (u) => Math.sin(u * Math.PI / 2), (u) => { x = from + (peak - from) * u; place(); }, goBack);
        return;
      }
      const to = ti >= 0 ? lefts[ti] : x, dist = Math.abs(to - from);
      if (dist < 0.5) { x = to; place(); shrink(); return; }
      const dur = reduce() ? 1 : SEG.moveMin + (SEG.moveMs - SEG.moveMin) * Math.min(1, dist / unit);
      moveTo = to; stopMv && stopMv();
      stopMv = tween(dur, (u) => 0.5 - 0.5 * Math.cos(Math.PI * u), (u) => { st = (SEG.stretch || 0) * Math.sin(Math.PI * Math.min(1, (u))); x = from + (to - from) * u; place(); if (u >= SEG.shrinkAt) shrink(); }, () => { stopMv = null; st = 0; x = to; place(); if (k <= 0.001) bounce(); else shrink(); });
    };
    let ticked = false;
    const haptic = () => { ticked = true; const h = hap(); h && h.selection && h.selection(); };
    // Yksi napautus = yksi isku (Pekka 24.12.2026): linssi antoi jo iskun -> napin oman käsittelijän sama valintaisku ohitetaan tämän clickin ajan.
    const pick = (b) => {
      const h = ticked ? hap() : null; if (!h || !h.selection) { b.click(); return; }
      const s = h.selection; h.selection = () => {};
      try { b.click(); } finally { h.selection = s; }
    };
    seg.classList.add("lg-segpress");
    place(); grow();
    { const b = at(e.clientX); if (b && b !== target) { target = b; haptic(); } }
    const minX = lefts[0], maxX = lefts[lefts.length - 1];
    let moved = false; const px0 = e.clientX, s0 = x;
    // Pystyveto kuuluu ikkunalle tai vieritykselle, ei segmentille (Pekka 25.12.2026: infoikkunan veto alas sijaintikytkimen
    // päältä jätti linssin leijumaan). Suunta ratkaistaan kuten ikkunan vedossa (index.html INFO_DRAG_START 10 px):
    // pystyyn -> linssi pois heti ilman valintaa, vaakaan -> linssi seuraa sormea loppuun asti.
    let axis = false;
    const off = () => { removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true); };
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return; const d = ev.clientX - px0, dy = Math.abs(ev.clientY - e.clientY);
      if (!axis && Math.max(Math.abs(d), dy) >= 10) { axis = true; if (dy >= Math.abs(d)) { off(); done(); return; } }
      if (!moved && Math.abs(d) < 4) return; moved = true;
      let n = s0 + d; if (n < minX) n = minX - rubber(minX - n, 10); else if (n > maxX) n = maxX + rubber(n - maxX, 10);
      spr.to(n);
      const b = at(sr.left + n + widthAt(n) / 2); if (b && b !== target) { target = b; haptic(); }
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      off();
      if (ev.type === "pointercancel") { done(); return; }   // vieritys vei kosketuksen: linssi ei vieri mukana
      if (!moved && ev.type === "pointerup") { const b = at(ev.clientX); if (b && b !== target) { target = b; haptic(); } }
      // Valinta AINA koodista (22.12. Pekka: iPhonella valinta ei vaihtunut napautuksesta); selaimen oma click estetään.
      if (ev.type === "pointerup") { blockClick(seg); // data-again: jo valitun napautus on oma toimintonsa (Pilvianalyysin "Valitse kartalta" = uusi piste; Pekka 24.12.: ei tapahtunut mitään)
        if (target && (target !== sel || (!moved && sel.dataset.again))) pick(target); }
      held = false; settle();
    };
    addEventListener("pointermove", mv, true); addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  });
}

// Liukusäädin: vertailusivun B-säädin sellaisenaan (mkSlider + build "move" + setRim + pressAnim; Pekka 22.12.).
// Selaimen oma säädin pitää arvon (pykälät, näppäimistö, ruudunlukija); painalluksen ajaksi sen päälle piirretään
// vertailusivun ura, vedin ja lasi (body-tasolla, position:fixed), ja oma ura ja vedin piilotetaan (.lg-act).
// Applen liukusäädin (Pekan video 22.12., päätös: "Molemmat Applen mukaan"): nuppi painettaessa soikea linssi
// (~1,5 : 1), linssin läpi täyttö samanpaksuisena ja päättyy todelliseen kohtaan, täyttämätön ura häviää linssin alla
// (vain tausta), voimakkaampi taittuma reunoilla (täyttö taipuu reunaan).
// 22.12. ilta (Pekka, vierekkäiskuvat): täyttö linssissä kasvaa arvon mukana (0 % vähän, 100 % lähes koko linssi,
// kuten ennen v1.613), pää pyöreä (ura oikeasti 6 px korkea, ei skaalattu -> ei suippoa kärkeä), ohut syaani reuna,
// ei värihajontaa.
// 22.12. klo 19.50 (Pekka: "sininen osuus linssissä ei sinne päinkään"): moottori EI enää taita janaa (iPhonella moottori
// skaalaa voimakkuuden linssin lävistäjällä -> eri tulos kuin Chromiumissa). Jana näkyy linssissä suorana todellisella
// paksuudella, ja reunan taittuma piirretään itse SVG-muotona Applen videon pikselimittojen mukaan (ruudut 104 ja 316, ura 23 px,
// linssi 162 x 105 px): täytön väri nousee linssin vasenta reunaa pitkin ohuena sirppinä (yläpuolella ~70°, alapuolella ~55°
// janan keskikohdasta), sirpin paksuus säteen suunnassa 0,35 janan paksuutta janan reunalla -> 0,1 kärjessä, ja se haalistuu
// kärkeä kohti; alapuolen sirppi lyhyempi mutta samanvärinen (Pekka 22.12.). Janan yläreunassa sirppi liittyy janaan kaarevana olkana (0,17 linssin leveydestä); reunat pehmeät (blur).
const FLARE = { t0: 0.5, t1: 0.2, tk: 0.6, upMax: 80, dnMax: 62, dnA: 1, shoulder: 0.17, tipA: 0.7, blur: 0.45, trackA: 0.8 };
// Vedin levossa Applen muotoinen soikio (Pekka 22.12. klo 22: "ei pyöreä"): mitattu Applen sivun videosta levossa
// 5,2 x 3,4 uran paksuutta (W/H 1,51) -> 6 px uralla 31 x 21 px; linssi 42 x 27 = sama suhde uraan kuin Applella.
const KNOB_W = 31, KNOB_H = 21, KNOB_SH = "0 1px 2px rgba(0,0,0,.12),0 3px 8px rgba(0,0,0,.1)";
const LENS_PW = 42, LENS_PH = 27, RNG_OPT = { chromaticAberration: 0, edgeWidth: 1, curvature: 0, depth: 6, splay: 0.8 };
// linssin reuna 1 px rengas, väri vaihtuu ylhäältä alas kuten Applen videolla (Pekka 22.12.): yläosa ja kyljet sininen
// (vahvin kyljissä janan yläpuolella), puolivälin jälkeen liukuu vaaleaan ja alareunassa kirkas valkoinen korostus
const RIM_EDGE_CSS = "box-sizing:border-box;padding:1px;background:linear-gradient(180deg,rgba(80,150,200,.6) 0%,rgba(70,160,225,.75) 40%,rgba(150,205,235,.55) 58%,rgba(225,240,250,.7) 78%,rgba(255,255,255,.95) 100%);" +
  "-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)";
function bandK(band, bandH, k) {
  Object.assign(band.t.style, { transform: "none", height: "6px", top: "calc(50% - 3px)", borderRadius: "3px" });
  band.f.style.borderRadius = "3px";
  band.a = 1 - (1 - FLARE.trackA) * k; bandPaint(band);
}
// linssin sisäinen jana: täyttö [l, r]. Uran tumma pohja jätetään täytön kohdalta tyhjäksi (gradientti), muuten tumma pohja
// näkyi täytön ylä- ja alareunassa ohuena tummana viivana (Pekka 22.12.)
function bandSet(band, l, r) {
  band.l = l; band.r = r; band.f.style.left = `${l}px`; band.f.style.width = `${Math.max(0, r - l)}px`; band.f.style.opacity = r - l > 0.5 ? "1" : "0"; bandPaint(band);
}
function bandPaint(band) {
  const d = `rgba(42,58,94,${(band.a == null ? 1 : band.a).toFixed(3)})`, l = band.l || 0, r = band.r || 0;
  band.t.style.background = r - l > 0.5 ? `linear-gradient(90deg,${d} ${(l + 1).toFixed(1)}px,transparent ${(l + 1).toFixed(1)}px,transparent ${(r - 1).toFixed(1)}px,${d} ${(r - 1).toFixed(1)}px)` : d;
}
// sirppi linssin vasemmassa reunassa (paikalliset koordinaatit: l = linssin vasen reuna, w, h = koko, yc = janan keskikohta,
// b = janan paksuus, sg = -1 yläpuoli / +1 alapuoli)
function flarePath(l, w, h, yc, b, sg) {
  const R = h / 2, cx = l + R, a0 = Math.asin(Math.min(1, b / 2 / R)), aM = ((sg < 0 ? FLARE.upMax : FLARE.dnMax) * Math.PI) / 180;
  if (aM <= a0) return "";
  const n = 20, out = [], inn = [], P = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((aM - a0) * i) / n, tt = b * (FLARE.t1 + (FLARE.t0 - FLARE.t1) * Math.exp(-(a - a0) / FLARE.tk)) * (1 - Math.pow(i / n, 4));
    out.push(P(cx - R * Math.cos(a), yc + sg * R * Math.sin(a)));
    inn.push(P(cx - (R - tt) * Math.cos(a), yc + sg * (R - tt) * Math.sin(a)));
  }
  // olka: sirpin sisäreuna kaartuu janan reunaan kohtaan l + shoulder * w
  const ys = yc + (sg * b) / 2, a1 = a0 + (aM - a0) * 0.35, t1 = b * (FLARE.t1 + (FLARE.t0 - FLARE.t1) * Math.exp(-(a1 - a0) / FLARE.tk));
  const ix = cx - (R - t1) * Math.cos(a1), iy = yc + sg * (R - t1) * Math.sin(a1), k = Math.round(n * 0.35);
  // alareuna jatkuu janan keskiviivaan asti (päällekkäin janan kanssa): reunaviivalla kahden pehmennetyn reunan väliin jäi
  // tumma rako (Pekka 22.12.)
  const x0 = cx - R * Math.cos(a0) - 1;
  return `M${out.join(" L")} L${inn.slice(k).reverse().join(" L")} Q${P(ix, ys)} ${P(l + FLARE.shoulder * w, ys)} L${P(l + FLARE.shoulder * w, yc)} L${P(x0, yc)} Z`;
}
function mkFlare(CW, CH) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", CW); svg.setAttribute("height", CH);
  svg.style.cssText = `position:absolute;left:0;top:0;overflow:visible;pointer-events:none;filter:blur(${FLARE.blur}px)`;
  const defs = document.createElementNS(NS, "defs"); svg.appendChild(defs);
  const parts = [-1, 1].map((sg) => {
    const id = "lgfl" + Math.random().toString(36).slice(2, 8), g = document.createElementNS(NS, "linearGradient");
    g.setAttribute("id", id); g.setAttribute("gradientUnits", "userSpaceOnUse"); g.setAttribute("x1", "0"); g.setAttribute("x2", "0");
    for (const [o, a] of [[0, 1], [1, FLARE.tipA]]) { const st = document.createElementNS(NS, "stop"); st.setAttribute("offset", o); st.setAttribute("stop-color", "#3DF2A0"); st.setAttribute("stop-opacity", a); g.appendChild(st); }
    defs.appendChild(g); const path = document.createElementNS(NS, "path"); path.setAttribute("fill", `url(#${id})`); svg.appendChild(path);
    return { sg, g, path };
  });
  return { svg, set(l, w, h, yc, b, a) {
    svg.style.opacity = String(Math.max(0, Math.min(1, a)));
    for (const p of parts) {
      const aM = ((p.sg < 0 ? FLARE.upMax : FLARE.dnMax) * Math.PI) / 180;
      p.g.setAttribute("y1", (yc + (p.sg * b) / 2).toFixed(2)); p.g.setAttribute("y2", (yc + p.sg * (h / 2) * Math.sin(aM)).toFixed(2));
      p.path.setAttribute("d", a > 0 ? flarePath(l, w, h, yc, b, p.sg) : "");
      p.path.setAttribute("opacity", p.sg < 0 ? "1" : String(FLARE.dnA));
    }
  } };
}
// täytön pää linssissä (Pekka 22.12.: vihreä lisääntyy kohti 100 % ja vähenee kohti 0 %): 0 % = sirpin olan kohta,
// 100 % = 6 px keskikohdan yli
// täytön pää linssissä: Applen videolta mitattu 10 % -> 0,28, 50 % -> ~0,5, 94 % -> 0,64 linssin leveydestä; puolivälissä
// täyttö loppuu linssin keskelle (Pekka 22.12., ennen 0,41)
const LENS_FILL = { a: 0.28, b: 0.44 };
const lensFill = (cx, w, p) => cx - w / 2 + w * (LENS_FILL.a + LENS_FILL.b * p);
// Linssin muodon muutos liikkeessä (Pekka 22.12., Applen sivun video): liikkuva linssi pyöristyy (kapenee ja korkenee nopeuden
// mukaan), suunnan vaihto litistää sen hetkeksi enemmän (vaimennettu jousi ylittää). m 0 = levossa, 1 = täysi nopeus.
const MORPH = { vMax: 450, sx: 0.28, sy: 0.14, K: 320, c: 19, kick: 7, flipMin: 120, min: -0.3, max: 1.45 };
function mkMorph(onChange) {
  let m = 0, mv = 0, vs = 0, sgn = 0, lx = null, lt = 0, ft = 0, raf = 0, live = true;
  const step = (t) => {
    raf = 0; if (!live) return;
    const dt = Math.min(0.032, ft ? (t - ft) / 1000 : 0.016); ft = t;
    vs *= Math.exp(-dt / 0.07);
    const tgt = Math.min(1, Math.abs(vs) / MORPH.vMax), n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n;
    for (let i = 0; i < n; i++) { mv += (MORPH.K * (tgt - m) - MORPH.c * mv) * h; m += mv * h; }
    m = Math.max(MORPH.min, Math.min(MORPH.max, m));
    onChange();
    if (Math.abs(m) > 0.003 || Math.abs(mv) > 0.02 || Math.abs(vs) > 4) raf = requestAnimationFrame(step); else { m = 0; mv = 0; vs = 0; ft = 0; onChange(); }
  };
  return {
    get m() { return reduce() ? 0 : m; },
    feed(x) {
      const t = performance.now();
      if (lx === null) { lx = x; lt = t; return; }
      if (Math.abs(x - lx) < 0.01) return;
      const v = ((x - lx) / Math.max(4, t - lt)) * 1000; lx = x; lt = t;
      vs = 0.55 * vs + 0.45 * v;
      const sg = Math.abs(vs) > MORPH.flipMin ? Math.sign(vs) : 0;
      if (sg && sgn && sg !== sgn) mv += MORPH.kick;
      if (sg) sgn = sg;
      if (!raf && live && !reduce()) { ft = 0; raf = requestAnimationFrame(step); }
    },
    stop() { live = false; raf && cancelAnimationFrame(raf); raf = 0; },
  };
}
// näkyvään uraan reikä linssin kohdalle: linssissä näkyy todellinen tausta (ei arvattua väriä), ura vain linssin omana kopiona
function trackHole(t, holes, a) {
  if (!holes.length || a <= 0) { t.style.webkitMaskImage = t.style.maskImage = ""; return; }
  const c = `rgba(0,0,0,${(1 - Math.min(1, a)).toFixed(3)})`, st = [];
  for (const [l, r] of holes.sort((p, q) => p[0] - q[0])) st.push(`#000 ${l.toFixed(1)}px`, `${c} ${l.toFixed(1)}px`, `${c} ${r.toFixed(1)}px`, `#000 ${r.toFixed(1)}px`);
  t.style.webkitMaskImage = t.style.maskImage = `linear-gradient(90deg,#000 0,${st.join(",")},#000 100%)`;
}
let rangeKill = null;
function bgCss(el) {
  for (let n = el.parentElement; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor, m = c.match(/[\d.]+/g); if (m && (m.length < 4 || Number(m[3]) > 0.5)) return c; }
  return "#111F3F";
}
function bindRange(el) {
  if (el.dataset.lgrg) return; el.dataset.lgrg = "1";
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || el.disabled) return;
    rangeKill && rangeKill();
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const mn = Number(el.min || 0), mx = Number(el.max || 100), st = Number(el.step) || 1;
    const H = 22, tw = KNOB_W, th = KNOB_H, W = r.width, travel = W - tw, pad = 30, n = Math.max(1, Math.round((mx - mn) / st)), sp = travel / n;
    const host = document.createElement("div"); host.className = "lg-rng"; host.setAttribute("aria-hidden", "true");
    host.style.cssText = `position:fixed;left:${r.left}px;top:${r.top + (r.height - H) / 2}px;width:${W}px;height:${H}px;pointer-events:none;z-index:2147483000`;
    const mkTrack = (h) => {
      const t = document.createElement("div");
      t.style.cssText = `position:absolute;left:0;top:${(H - h) / 2}px;width:${W}px;height:${h}px;border-radius:${h / 2}px;background:#2A3A5E;overflow:hidden`;
      const f = document.createElement("div");
      f.style.cssText = "position:absolute;left:0;top:0;bottom:0;background:#3DF2A0;border-radius:inherit";
      t.appendChild(f); return { t, f };
    };
    const vis = mkTrack(6); host.appendChild(vis.t);
    const bandH = Math.round(0.75 * H), CW = LENS_PW + 2 * pad, CH = H + 2 * pad;
    const container = document.createElement("div");
    container.style.cssText = `position:absolute;left:${-pad}px;top:${-pad}px;width:${CW}px;height:${CH}px;pointer-events:none;opacity:0`;
    const filtered = document.createElement("div");
    filtered.style.cssText = "position:absolute;inset:0;overflow:hidden";
    const bandWrap = document.createElement("div");
    bandWrap.style.cssText = `position:absolute;left:${pad}px;top:${pad}px;width:${W}px;height:${H}px`;
    const band = mkTrack(bandH); band.f.style.borderRadius = `${bandH / 2}px`; bandWrap.appendChild(band.t); filtered.appendChild(bandWrap);
    const defs = document.createElement("div"), shadow = document.createElement("div");
    shadow.style.cssText = "position:absolute;pointer-events:none";
    const rim = document.createElement("div");
    rim.style.cssText = "position:absolute;pointer-events:none;-webkit-mask-image:linear-gradient(to bottom,transparent 16%,#000 34%,#000 66%,transparent 84%);mask-image:linear-gradient(to bottom,transparent 16%,#000 34%,#000 66%,transparent 84%)";
    const edge = document.createElement("div"); edge.style.cssText = `position:absolute;pointer-events:none;${RIM_EDGE_CSS}`;
    const flare = mkFlare(CW, CH);
    container.append(filtered, flare.svg, rim, edge, defs, shadow);
    const puck = document.createElement("div");
    puck.style.cssText = `position:absolute;top:${(H - th) / 2}px;left:0;width:${tw}px;height:${th}px;border-radius:${th / 2}px;background:#fff;box-shadow:${KNOB_SH};will-change:transform,opacity`;
    host.append(container, puck); document.body.appendChild(host);
    let engine;
    try { engine = new LiquidGlassEngine({ container, filtered, defsHost: defs, shadow }, { ...OPT, ...RNG_OPT, strength: 0, width: tw, height: th }); engine.setPosition(0.5, 0.5); }
    catch (err) { host.remove(); window.__lgErr = String(err && err.stack || err); return; }
    let cx = 0, w = tw, h = th, bw = tw, bh = th, k = 0, stopP = null, alive = true;
    const morph = mkMorph(() => place());
    let x = Math.max(0, Math.min(travel, ((Number(el.value) - mn) / ((mx - mn) || 1)) * travel)), idx = Math.round(x / sp);
    const clip = () => {
      const t = pad + (H - h) / 2, ox = cx - CW / 2 + pad;
      container.style.transform = `translateX(${ox}px)`; bandWrap.style.left = `${pad - ox}px`;
      const l = CW / 2 - w / 2;
      container.style.clipPath = `inset(${t}px ${CW - l - w}px ${CH - t - h}px ${l}px round ${h / 2}px)`;
      for (const q of [rim, edge]) Object.assign(q.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${h / 2}px` });
    };
    const place = () => {
      if (!alive) return;
      puck.style.transform = `translateX(${x}px)`;
      vis.f.style.width = `${tw / 2 + x}px`;
      morph.feed(x); const mm = morph.m * k;
      w = bw * (1 - MORPH.sx * mm); h = bh * (1 + MORPH.sy * mm);
      cx = tw / 2 + x; clip();
      trackHole(vis.t, [[cx - w / 2 + 1, cx + w / 2 - 1]], Math.min(1, k * 2));
      const br = lensFill(cx, w, Math.max(0, Math.min(1, x / travel)));
      bandSet(band, 0, br);
      // levenemä vain, kun täyttö tulee linssiin vasemmalta (linssin reuna uran alun oikealla puolella)
      const L = cx - w / 2, l = CW / 2 - w / 2;
      flare.set(l, w, h, CH / 2, 6, br - L > FLARE.shoulder * w ? k * Math.max(0, Math.min(1, L / 6)) : 0);
      engine.refresh();
    };
    const sp2 = mkSpring(() => x, (v) => { x = v; place(); }, 1100, 64);
    const finish = () => {
      if (!alive) return; alive = false; sp2.stop(); morph.stop(); stopP && stopP();
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      try { engine.destroy(); } catch (err) {} host.remove(); el.classList.remove("lg-act"); if (rangeKill === finish) rangeKill = null;
    };
    const pressAnim = (on) => {
      const from = k, to = on ? 1 : 0; stopP && stopP();
      stopP = tween(reduce() ? 1 : on ? 80 : 150, EASE_OUT, (ee) => {
        k = from + (to - from) * ee;
        bw = Math.round(tw + (LENS_PW - tw) * k); bh = Math.round(th + (LENS_PH - th) * k);
        engine.setOptions({ width: bw, height: bh }); place();
        puck.style.opacity = String(Math.max(0, 1 - k * 1.4));
        container.style.opacity = String(Math.min(1, k * 2));
        bandK(band, bandH, k);
      }, on ? null : finish);
    };
    // pykälät: sormen kohta pyöristetään lähimpään pykälään, vedin napsahtaa sinne jousella; päissä kuminauha
    const drive = (raw) => {
      if (raw < 0) { sp2.jump(-rubber(-raw, 12)); idx = 0; }
      else if (raw > travel) { sp2.jump(travel + rubber(raw - travel, 12)); idx = n; }
      else { idx = Math.round(raw / sp); sp2.to(idx * sp); }
    };
    const s0 = Math.max(0, Math.min(travel, e.clientX - r.left - tw / 2)), sx = e.clientX;
    const mv = (ev) => { if (ev.pointerId === e.pointerId) drive(s0 + ev.clientX - sx); };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      // lopuksi selaimen säätimen todellinen arvo (sovellus voi rajata)
      if (ev.type === "pointercancel") { finish(); return; }   // vieritys vei kosketuksen: lasi ei vieri mukana
      idx = Math.round(((Number(el.value) - mn) / ((mx - mn) || 1)) * n);
      sp2.to(idx * sp); pressAnim(false);
    };
    rangeKill = finish;
    el.classList.add("lg-act");
    place(); drive(s0); pressAnim(true);
    addEventListener("pointermove", mv, true); addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  });
}

// Kaksikahvainen säädin (Pilvianalyysin aikaikkuna .gd-dual): vertailusivun mkDual + build("move") sellaisenaan (Pekka 22.12.).
// Selaimen kaksi säädintä pitävät arvot (input/change-tapahtumat kuten ennen); lasitilassa kosketus tulee koko riville.
function buildMove(host, W, H, tw, th, trackH, pad, bandH, bg, visible) {
  const mkTrack = (h) => {
    const t = document.createElement("div");
    t.style.cssText = `position:absolute;left:0;top:${(H - h) / 2}px;width:${W}px;height:${h}px;border-radius:${h / 2}px;background:#2A3A5E;overflow:hidden`;
    const f = document.createElement("div");
    f.style.cssText = "position:absolute;left:0;top:0;bottom:0;background:#3DF2A0;border-radius:inherit";
    t.appendChild(f); return { t, f };
  };
  const vis = mkTrack(trackH); if (visible) host.appendChild(vis.t);
  const CW = LENS_PW + 2 * pad, CH = H + 2 * pad;
  const container = document.createElement("div");
  container.style.cssText = `position:absolute;left:${-pad}px;top:${-pad}px;width:${CW}px;height:${CH}px;pointer-events:none;opacity:0`;
  const filtered = document.createElement("div");
  filtered.style.cssText = "position:absolute;inset:0;overflow:hidden";
  const bandWrap = document.createElement("div");
  bandWrap.style.cssText = `position:absolute;left:${pad}px;top:${pad}px;width:${W}px;height:${H}px`;
  const band = mkTrack(bandH); band.f.style.borderRadius = `${bandH / 2}px`; bandWrap.appendChild(band.t); filtered.appendChild(bandWrap);
  const defs = document.createElement("div"), shadow = document.createElement("div");
  shadow.style.cssText = "position:absolute;pointer-events:none";
  const rim = document.createElement("div");
  rim.style.cssText = "position:absolute;pointer-events:none;-webkit-mask-image:linear-gradient(to bottom,transparent 16%,#000 34%,#000 66%,transparent 84%);mask-image:linear-gradient(to bottom,transparent 16%,#000 34%,#000 66%,transparent 84%)";
  const edge = document.createElement("div"); edge.style.cssText = `position:absolute;pointer-events:none;${RIM_EDGE_CSS}`;
  // sirpit: vasen (täyttö tulee linssiin vasemmalta) ja peilattu oikea (täyttö jatkuu linssistä oikealle)
  const flL = mkFlare(CW, CH), flR = mkFlare(CW, CH);
  flR.svg.style.transformOrigin = `${CW / 2}px 50%`; flR.svg.style.transform = "scaleX(-1)";
  container.append(filtered, flL.svg, flR.svg, rim, edge, defs, shadow);
  const puck = document.createElement("div");
  puck.style.cssText = `position:absolute;top:${(H - th) / 2}px;left:0;width:${tw}px;height:${th}px;border-radius:${th / 2}px;background:#fff;box-shadow:${KNOB_SH};will-change:transform,opacity`;
  host.append(container, puck);
  // ei moottorin taittumaa (kuten yksikahvainen säädin): iPhonella moottori skaalasi voimakkuuden linssin lävistäjällä ja
  // linssiin tuli tummia läiskiä (Pekka 22.12.)
  const engine = new LiquidGlassEngine({ container, filtered, defsHost: defs, shadow }, { ...OPT, ...RNG_OPT, strength: 0, width: tw, height: th });
  engine.setPosition(0.5, 0.5);
  const g = { engine, vis, band, bandH, puck, container, rim, flL, flR, CW, CH, W, H, pad, cx: 0, w: tw, h: th, bw: tw, bh: th, upd: null,
    clip() {
      const t = g.pad + (g.H - g.h) / 2, ox = g.cx - CW / 2 + g.pad;
      container.style.transform = `translateX(${ox}px)`; bandWrap.style.left = `${g.pad - ox}px`;
      const l = CW / 2 - g.w / 2;
      container.style.clipPath = `inset(${t}px ${CW - l - g.w}px ${CH - t - g.h}px ${l}px round ${g.h / 2}px)`;
      for (const q of [rim, edge]) Object.assign(q.style, { left: `${l}px`, top: `${t}px`, width: `${g.w}px`, height: `${g.h}px`, borderRadius: `${g.h / 2}px` });
    },
    pos() { engine.refresh(); } };
  return g;
}
// sirpit kaksikahvaisessa: samat kuin yksikahvaisen säätimen sirppi (ennen vihreä reunaviiva, joka teki nuolenkärjen
// ja oudon muodon, Pekka 22.12.)
function setRimG(g, fl, fr, k) {
  const L = g.cx - g.w / 2, R = g.cx + g.w / 2, l = g.CW / 2 - g.w / 2, sh = FLARE.shoulder * g.w;
  const aL = fr > fl && fl < L && fr - L > sh ? k * Math.max(0, Math.min(1, (L - fl) / 6)) : 0;
  const aR = fr > fl && fr > R && R - fl > sh ? k * Math.max(0, Math.min(1, (fr - R) / 6)) : 0;
  g.flL.set(l, g.w, g.h, g.CH / 2, 6, aL); g.flR.set(l, g.w, g.h, g.CH / 2, 6, aR);
}
function pressAnimG(g, tw, th, on, cur, done) {
  const from = cur.k, to = on ? 1 : 0;
  return tween(reduce() ? 1 : on ? 80 : 150, EASE_OUT, (e) => {
    const k = from + (to - from) * e; cur.k = k;
    g.w = g.bw = Math.round(tw + (LENS_PW - tw) * k); g.h = g.bh = Math.round(th + (LENS_PH - th) * k);
    g.engine.setOptions({ width: g.bw, height: g.bh }); g.clip(); g.pos(); g.upd && g.upd();
    g.puck.style.opacity = String(Math.max(0, 1 - k * 1.4));
    g.container.style.opacity = String(Math.min(1, k * 2));
    bandK(g.band, g.bandH, k);
  }, done);
}
let dualKill = null;
// vetimen leveys, kun vetimet ovat d px päässä toisistaan (keskikohdat): rako 2 px, vähintään 12 px. Litistyessä vedin
// kasvaa korkeutta (massa ei katoa, muoto pyöristyy, Pekka 22.12.): korkeus KNOB_H * (KNOB_W / leveys) ^ DUAL_HPOW
const DUAL_GAP = 2, DUAL_MINW = 12, DUAL_HPOW = 0.5;
const dualKnobH = (w) => KNOB_H * Math.pow(KNOB_W / w, DUAL_HPOW);
function dualKnobW(W, ins, xs) {
  const mn = Number(ins[0].min), mx = Number(ins[0].max), travel = W - KNOB_W;
  const d = xs ? xs[1] - xs[0] : ((Number(ins[1].value) - Number(ins[0].value)) / ((mx - mn) || 1)) * travel;
  return Math.max(DUAL_MINW, Math.min(KNOB_W, d - DUAL_GAP));
}
function bindDual(zone) {
  if (zone.dataset.lgdual) return; zone.dataset.lgdual = "1";
  const ins = [...zone.querySelectorAll("input[type=range]")]; if (ins.length !== 2) return;
  // vetimet lähekkäin: kapenevat ("lyttyyn"), jotta 1 h ikkuna mahtuu ilman limitystä (Pekka 22.12.). Levossa selaimen
  // vedin kavennetaan läpinäkyvällä sivureunuksella (--kb), lasin pucks samalla leveydellä (dualKnobW)
  const squeeze = () => {
    const W = zone.clientWidth; if (!W) return;
    const kw = dualKnobW(W, ins), kb = `${((KNOB_W - kw) / 2).toFixed(2)}px`, kh = `${(dualKnobH(kw) - KNOB_H).toFixed(2)}px`;
    for (const el of ins) { el.style.setProperty("--kb", kb); el.style.setProperty("--kh", kh); el.style.setProperty("--ksh", kw < KNOB_W ? "none" : ""); }
  };
  zone.addEventListener("input", squeeze); zone.addEventListener("change", squeeze);
  if (window.ResizeObserver) new ResizeObserver(squeeze).observe(zone);
  squeeze(); setTimeout(squeeze, 300);
  zone.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || ins[0].disabled) return;
    dualKill && dualKill();
    const r = zone.getBoundingClientRect(), fe = zone.querySelector(".gd-dual-fill"), ir = (fe || ins[0]).getBoundingClientRect(); if (!r.width) return;
    const mn = Number(ins[0].min), mx = Number(ins[0].max), n = Math.max(1, Math.round((mx - mn) / (Number(ins[0].step) || 1)));
    const H = 22, tw = KNOB_W, th = KNOB_H, W = r.width, travel = W - tw, pad = 34, sp = travel / n;
    const host = document.createElement("div"); host.className = "lg-rng"; host.setAttribute("aria-hidden", "true");
    host.style.cssText = `position:fixed;left:${r.left}px;top:${ir.top + (ir.height - H) / 2}px;width:${W}px;height:${H}px;pointer-events:none;z-index:2147483000`;
    document.body.appendChild(host);
    let gs;
    try { const bg = bgCss(zone); gs = [buildMove(host, W, H, tw, th, 6, pad, Math.round(0.75 * H), bg, true), buildMove(host, W, H, tw, th, 6, pad, Math.round(0.75 * H), bg, false)]; }
    catch (err) { host.remove(); window.__lgErr = String(err && err.stack || err); return; }
    const val = (i) => Math.round(Number(ins[i].value) - mn);
    const idx = [val(0), val(1)], xs = idx.map((i) => i * sp), ks = [{ k: 0 }, { k: 0 }], stops = [null, null], squash = [0, 0];
    let alive = true;
    const morphs = [0, 1].map(() => mkMorph(() => place()));
    const place = () => {
      if (!alive) return;
      const c0 = tw / 2 + Math.max(0, xs[0]), c1 = tw / 2 + Math.min(travel, xs[1]);
      gs.forEach((g, i) => {
        morphs[i].feed(xs[i]); const mm = morphs[i].m * ks[i].k;
        g.w = g.bw * (1 - MORPH.sx * mm); g.h = g.bh * (1 + MORPH.sy * mm);
        const kw = dualKnobW(W, ins, xs), kx = kw / tw, ky = dualKnobH(kw) / th, q = squash[i];
        g.puck.style.transformOrigin = "50% 50%";
        g.puck.style.transform = `translateX(${xs[i]}px) scale(${kx * (1 - q)}, ${ky * (1 + q * 0.6)})`;
        g.puck.style.boxShadow = kx < 1 ? "none" : KNOB_SH;
        g.vis.f.style.left = `${c0}px`; g.vis.f.style.width = `${Math.max(0, c1 - c0)}px`;
        const bl = lensFill(c0, g.w, Math.max(0, Math.min(1, xs[0] / travel))), br = lensFill(c1, g.w, Math.max(0, Math.min(1, xs[1] / travel)));
        bandSet(g.band, bl, br);
        g.cx = tw / 2 + xs[i]; g.clip(); setRimG(g, bl, br, ks[i].k); g.pos();
      });
      trackHole(gs[0].vis.t, gs.map((g, i) => [g.cx - g.w / 2 + 1, g.cx + g.w / 2 - 1, ks[i].k]).filter((q) => q[2] > 0).map((q) => [q[0], q[1]]), Math.min(1, 2 * Math.max(ks[0].k, ks[1].k)));
    };
    const springs = [0, 1].map((i) => mkSpring(() => xs[i], (v) => { xs[i] = v; place(); }, 1100, 64));
    const sq = [0, 1].map((i) => mkSpring(() => squash[i], (v) => { squash[i] = v; place(); }, 900, 26));
    gs.forEach((g) => (g.upd = place));
    // arvo selaimen säätimeen ja sovelluksen omat input-käsittelijät (teksti, täyttö, naksahdus)
    const emit = (a, type) => { const v = String(mn + idx[a]); if (type === "input" && ins[a].value === v) return; ins[a].value = v; ins[a].dispatchEvent(new Event(type, { bubbles: true })); };
    // vähimmäisväli yksi askel: kapealla säätimellä (askel < vedin) vetimet saavat limittyä, jotta 1 h ikkuna onnistuu (Pekka 22.12.)
    const sep = Math.min(tw, sp), gap = (a) => Math.min(gs[a].w / 2 + tw / 2, sp);
    let act = 0, s0 = 0, hit = false, pend = false, grabbed = false;
    const drive = (raw) => {
      const a = act, o = 1 - a, lim = a === 0 ? xs[o] - gap(a) : xs[o] + gap(a);
      let t, touch = 0;
      if (a === 0 && raw < 0) t = -rubber(-raw, 12);
      else if (a === 1 && raw > travel) t = travel + rubber(raw - travel, 12);
      else {
        const i = Math.round(Math.max(0, Math.min(travel, raw)) / sp);
        t = i * sp;
        if (a === 0 ? t > lim : t < lim) {
          const ex = Math.abs(raw - lim);
          touch = ex; t = a === 0 ? lim + rubber(ex, 4) : lim - rubber(ex, 4);
          hit = true;
          const fit = a === 0 ? Math.min(i, Math.floor((xs[o] - sep) / sp + 1e-6)) : Math.max(i, Math.ceil((xs[o] + sep) / sp - 1e-6));
          idx[a] = Math.max(0, Math.min(n, fit));
        } else { idx[a] = i; hit = false; }
      }
      emit(a, "input");
      if (touch) { springs[a].jump(t); sq[o].to(Math.min(0.12, 0.03 + touch / 160)); }
      else { springs[a].to(t); sq[o].to(0); }
    };
    const grab = (a) => { act = a; s0 = xs[a]; grabbed = true; stops[a] && stops[a](); stops[a] = pressAnimG(gs[a], tw, th, true, ks[a]); };
    const finish = () => {
      if (!alive) return; alive = false; springs.forEach((s) => s.stop()); sq.forEach((s) => s.stop()); morphs.forEach((s) => s.stop()); stops.forEach((s) => s && s());
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      gs.forEach((g) => { try { g.engine.destroy(); } catch (err) {} }); host.remove(); zone.classList.remove("lg-act"); if (dualKill === finish) dualKill = null; squeeze();
    };
    const px = e.clientX - r.left - tw / 2, sx = e.clientX;
    // epäselvä vain, kun kosketus on lähes yhtä kaukana molemmista lähekkäisistä vetimistä: silloin vetosuunta ratkaisee
    const near = xs[1] - xs[0] < tw * 1.5 && Math.abs(Math.abs(px - xs[0]) - Math.abs(px - xs[1])) < 6 && px > xs[0] - tw / 2 && px < xs[1] + tw / 2;
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return; const dx = ev.clientX - sx;
      if (pend) {
        if (Math.abs(dx) < 3) return; pend = false;
        // vetimellä, joka ei pääse vetosuuntaan (ääripäässä), vedetään toista
        grab(dx < 0 ? (idx[0] <= 0 ? 1 : 0) : (idx[1] >= n ? 0 : 1));
      }
      if (grabbed) drive(s0 + dx);
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      if (!grabbed) { finish(); return; }
      const a = act, o = 1 - a;
      let i = idx[a];
      while (a === 0 ? i * sp > xs[o] - sep + 1e-6 : i * sp < xs[o] + sep - 1e-6) i += a === 0 ? -1 : 1;
      idx[a] = Math.max(0, Math.min(n, i));
      emit(a, "input"); emit(a, "change");
      // sovellus voi rajata arvon: lopuksi selaimen säätimen todellinen arvo
      idx[a] = val(a); springs[a].to(idx[a] * sp); sq[o].to(0);
      stops[a] && stops[a](); stops[a] = pressAnimG(gs[a], tw, th, false, ks[a], () => setTimeout(finish, 120));
    };
    dualKill = finish;
    zone.classList.add("lg-act");
    place();
    if (near) pend = true; else { grab(Math.abs(px - xs[0]) <= Math.abs(px - xs[1]) ? 0 : 1); }
    addEventListener("pointermove", mv, true); addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  });
}

const BTN = [
  // X ja takaisin: 40 pt kiekko 44 pt napin keskellä (Pekka 21.12.: X 40 pt levossa)
  [".sheet-close,.sc-back,.lm-back,.panel-close.gbtn-sm,.rv-cam-sortbtn", "x", { w: () => 40, h: () => 40, opts: (el) => ({ bg: el.closest("#placeDlg") ? "#16244A" : "#14213F" }) }],
  // pikapalkki ja ☰ kartan päällä: kartan kopio linssiin
  [".fab,#menuBtn,.menu-opt", "fab", { opts: (el) => ({ map: true, icon: true, layer: !el.matches(".menu-opt") }) }],
  // Alapalkki (Pekka 25.12.): sama tummansininen lasi kuin pikavalikossa; kapseli kasvaa vähemmän, arvot kopiona linssin päällä
  ["#infoBar", "fab", { w: (el) => el.querySelector(".ib-pill").getBoundingClientRect().width, h: (el) => el.querySelector(".ib-pill").getBoundingClientRect().height,
    opts: (el) => ({ map: true, layer: true, grow: 10, iconEl: el.querySelector(".ib-pill") }) }],
  // Pilvianalyysin Analysoi, Vahvista lähtöpaikka ja Navigoi: lasikapseli kuten Peruuta (22.12. Pekka)
  ["#guideRun,#guidePickOk,.gd-navb", "sec", { opts: () => ({ bg: "#14213F" }) }],
  ["#placeDlgCancel", "sec", { opts: () => ({ bg: "#16244A" }) }],
  // Reittiohjeiden sovellusvalinta (Apple Kartat / Google Maps / Waze): samat lasikapselit kuin Peruuta (22.12. Pekka)
  ["#placeDlgChoices > button", "sec", { opts: () => ({ bg: "#16244A" }) }],
  ["#placeDlgOk", "pri", { opts: (el) => ({ bg: "#16244A", fill: getComputedStyle(el).backgroundColor }) }],
  // Pro-ikkuna, Pro-näkymä ja opastus (23.12. Pekka): pääkapseli täytettynä, toissijaiset kevyenä kapselina; Palauta ostot ja linkit jäävät tekstiksi
  ["#proSheetTry,#proView .pv-btn", "pri", { opts: (el) => ({ bg: "#14213F", fill: getComputedStyle(el).backgroundColor }) }],
  // Näkyvyystyökalun Siirrä ja opastuksen päänapit (24.12. Pekka): vihreä lasikapseli kuten valittu pilleri
  ["#vtMove,#introNext,#introSheetShow", "pri", { opts: () => ({ bg: "#14213F", fill: "#3DF2A0" }) }],
  ["#introSheetSkip,#introSkip,.ps-retry", "sec", { opts: () => ({ bg: "#14213F" }) }],
  // Tasovalikon pillerit ja säämallin pilleri (23.12. Pekka, vaihtoehto B): valittu = vihreä lasi (pri), muut huurrelasi (sec);
  // linssi napin omalla kulmasäteellä
  ['.al-btn[data-alert="__sensReset"]', "sec", { opts: () => ({ bg: "#14213F" }) }],
  [".lm-pill,.nt-pill,#langPickBtn", "sec", { kind: (el) => (el.classList.contains("sel") ? "pri" : "sec"),
    opts: (el) => ({ bg: "#14213F", fill: "#3DF2A0", r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 }) }],
];

function scan(root) {
  for (const [sel, kind, cfg] of BTN) root.querySelectorAll(sel).forEach((el) => { if (el.dataset.lg) return; el.dataset.lg = kind; bindPress(el, kind, cfg); });
  root.querySelectorAll(".seg").forEach(bindSeg);
  // kytkimet: WebGL-lasi (gl-controls.js); liukusäätimet ja kaksikahvainen säädin: vertailusivun B-säädin; ei aikajanaa
  root.querySelectorAll('[role="switch"]').forEach((el) => { if (el.querySelector(".sw-track")) bindSwitch(el, blockClick, hap); });
  root.querySelectorAll("#guideBody input[type=range], #alertsBody input[type=range], #viewPanel input[type=range]").forEach((el) => { if (!el.closest(".gd-dual")) bindRange(el); });
  root.querySelectorAll(".gd-dual").forEach(bindDual);
  // kameroiden toistonappi (Kaikki kamerat, videokamerat): kolmio lasikiekossa, linssissä kuva tummennettuna
  root.querySelectorAll(".rv-cam-live").forEach((tile) => {
    if (tile.dataset.lg) return; const cta = tile.querySelector(".rv-cam-live-cta svg"); if (!cta) return; tile.dataset.lg = "play";
    bindPress(tile, "play", { w: () => 48, h: () => 48,
      // 23.12. Pekka (kuva): iPhonella osassa ruudukon napeista linssissä siirtynyt neliö, kuten aiemmin pikapalkissa ->
      // linssi koko näytön kerrokseen (layer) ruudukon vierityksen ulkopuolelle, kolmio kopiona linssin päälle (iconEl)
      opts: (el) => { const s = cta.getBoundingClientRect(), r = el.getBoundingClientRect(); return { img: el.querySelector("img"), scrim: "rgba(7,14,32,.6)", cy: s.top - r.top + s.height / 2, iconEl: cta, layer: true, layerZ: 41, clip: el.closest(".rv-modal-body") }; } });
  });
}

// Esilämmitys (Pekka 23.12. video: tasovalikko tökkäsi VAIN ensimmäisellä avauksella, toinen avaus sujuva). Ensimmäinen
// linssi rakentaa taittumasuotimen (canvas -> data-URL -> feImage), WebGL2-lukupuskurin ja kankaat ensimmäistä kertaa,
// ja se osui ☰:n painallukseen samaan aikaan kuin ikkunan nousu. Rakennetaan yksi näkymätön linssi ☰:n kohdalle kerran
// joutoaikana, kun kartta on valmis -> ensimmäinen oikea painallus on yhtä kevyt kuin toinen.
function warmUp(tries = 0) {
  const go = () => {
    const el = document.getElementById("menuBtn"), map = G.getMap ? G.getMap() : null;
    if (!el || !map || !map.loaded || !map.loaded() || !el.getBoundingClientRect().width) { if (tries < 20) setTimeout(() => warmUp(tries + 1), 1500); return; }
    let L = null; try { const r = el.getBoundingClientRect(); L = lens(el, "fab", r.width, r.height, { map: true, layer: true, warm: true }); } catch (e) { return; }
    let n = 0; const f = () => { try { L.set(n / 6); } catch (e) {} if (++n <= 6) requestAnimationFrame(f); else setTimeout(() => { try { L.destroy(); } catch (e) {} }, 300); };
    requestAnimationFrame(f);
  };
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1));
  setTimeout(() => idle(go, { timeout: 3000 }), tries ? 0 : 2000);
}

export function init(opts) {
  G = { ...G, ...(opts || {}) };
  document.documentElement.classList.add("glass");
  scan(document);
  warmUp();
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n.parentElement || n); })
    .observe(document.body, { childList: true, subtree: true });
}
