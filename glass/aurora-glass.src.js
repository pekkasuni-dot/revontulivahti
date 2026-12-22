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
import { bindSwitch, bindRange } from "./gl-controls.js";

const OPT = { strength: 0.16, chromaticAberration: 0.5, curvature: 0.45, depth: 8, splay: 0.6, glow: 0,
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

let G = {};

// Kartan kopio napin alta (pikapalkki): luetaan MapLibren render-tapahtumassa (ei preserveDrawingBuffer).
function mapSource(cv, el, CW, CH) {
  const map = G.getMap ? G.getMap() : null; if (!map || !map.getCanvas) return () => {};
  const draw = () => {
    try {
      const mc = map.getCanvas(), r = el.getBoundingClientRect(), mr = mc.getBoundingClientRect();
      const sx = mc.width / mr.width, cx = r.left + r.width / 2 - mr.left, cy = r.top + r.height / 2 - mr.top;
      const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(mc, (cx - CW / 2) * sx, (cy - CH / 2) * sx, CW * sx, CH * sx, 0, 0, cv.width, cv.height);
    } catch (e) {}
  };
  map.on("render", draw); map.triggerRepaint();
  return () => map.off("render", draw);
}

// Yksi lasilinssi napin sisään (painalluksen ajaksi). kind: x | fab | pri | sec | play
function lens(el, kind, W0, H0, opts) {
  const pill = kind === "pri" || kind === "sec";
  const GX = pill ? (W0 + 15) / W0 : (W0 + GROW) / W0, GY = pill ? GX : (H0 + GROW) / H0;
  const pad = 22, CW = Math.ceil(W0 * GX) + 2 * pad, CH = Math.ceil(H0 * GY) + 2 * pad;
  const c = document.createElement("div"); c.className = "lg-lens";
  c.style.cssText = `position:absolute;left:50%;top:${opts.cy != null ? opts.cy + "px" : "50%"};width:${CW}px;height:${CH}px;margin:${-CH / 2}px 0 0 ${-CW / 2}px;pointer-events:none;z-index:${opts.z != null ? opts.z : -1}`;
  const filtered = document.createElement("div");
  filtered.style.cssText = `position:absolute;inset:0;overflow:hidden;background:${opts.bg || "#16244A"}`;
  let stopSrc = () => {};
  if (opts.map) { const cv = document.createElement("canvas"); cv.width = CW * 2; cv.height = CH * 2; cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; filtered.appendChild(cv); stopSrc = mapSource(cv, el, CW, CH); }
  if (opts.img) { const im = opts.img.cloneNode(); const r = opts.img.getBoundingClientRect(), er = el.getBoundingClientRect();
    im.style.cssText = `position:absolute;object-fit:cover;max-width:none;left:${r.left - (er.left + er.width / 2 - CW / 2)}px;top:${r.top - (er.top + (opts.cy != null ? opts.cy : er.height / 2) - CH / 2)}px;width:${r.width}px;height:${r.height}px`;
    filtered.appendChild(im);
    if (opts.scrim) { const s = document.createElement("div"); s.style.cssText = `position:absolute;inset:0;background:${opts.scrim}`; filtered.appendChild(s); } }
  const tint = document.createElement("div"), glint = document.createElement("div"), rim = document.createElement("div");
  const defs = document.createElement("div"), shadow = document.createElement("div"); shadow.style.cssText = "position:absolute;pointer-events:none";
  c.append(filtered, tint, glint, rim, defs, shadow); if (opts.append) el.append(c); else el.prepend(c);
  const engine = new LiquidGlassEngine({ container: c, filtered, defsHost: defs, shadow },
    { ...OPT, radius: "auto", strength: 4 / Math.max(CW, CH), width: W0, height: H0, edgeHighlight: pill ? 0.2 : 0.5, depth: pill ? 6 : OPT.depth });
  engine.setPosition(0.5, 0.5);
  let gx = 0.5, gy = 0.35;
  const set = (k) => {
    const kp = Math.max(0, k);
    filtered.style.filter = kind === "pri" ? "" : `blur(${opts.map || opts.img ? FROST : 0}px) brightness(${(1.15 + 1.5 * kp).toFixed(3)}) saturate(${(opts.map || opts.img ? 1 + 0.3 * kp : 1 - 0.25 * kp).toFixed(3)})`;
    const w = W0 * (1 + (GX - 1) * k), h = H0 * (1 + (GY - 1) * k), lx = (CW - w) / 2, ly = (CH - h) / 2;
    c.style.clipPath = `inset(${ly}px ${lx}px round ${h / 2}px)`;
    const box = `left:${lx}px;top:${ly}px;width:${w}px;height:${h}px;border-radius:${h / 2}px;`;
    const tb = kind === "pri" ? `color-mix(in srgb,${opts.fill || "#3DF2A0"} ${Math.round(95 - 15 * k)}%,transparent)` : kind === "fab" ? `rgba(16,28,54,${(0.56 - 0.45 * kp).toFixed(3)})` : `rgba(255,255,255,${(MILK + 0.04 * kp).toFixed(3)})`;
    tint.style.cssText = `position:absolute;pointer-events:none;${box}background:${tb};box-shadow:0 ${2 + 4 * k}px ${6 + 10 * k}px rgba(0,0,0,.3)`;
    rim.style.cssText = rimCss(k, kind === "pri") + ";" + box;
    glint.style.cssText = `position:absolute;pointer-events:none;${box}background:radial-gradient(circle at ${gx * 100}% ${gy * 100}%,rgba(255,255,255,${(0.35 * kp).toFixed(3)}),transparent 60%)`;
    engine.setOptions({ width: Math.round(w), height: Math.round(h), strength: (pill ? 8 * kp : 4 + 10 * kp) / Math.max(CW, CH) }); engine.refresh();
    if (opts.label) opts.label.style.transform = `scale(${1 + (Math.min(GX, GY) - 1) * (pill ? 1 : 0.6) * k})`;
  };
  return { set, glint(x, y) { gx = x; gy = y; }, destroy() { stopSrc(); engine.destroy(); c.remove(); if (opts.label) opts.label.style.transform = ""; } };
}

// Painalluksen elinkaari yhdelle napille
function bindPress(el, kind, cfg) {
  let L = null, k = 0, stop = null;
  const down = (e) => {
    if (e.button > 0) return;
    const r = el.getBoundingClientRect();
    const W0 = cfg.w ? cfg.w(el) : r.width, H0 = cfg.h ? cfg.h(el) : r.height;
    if (L) { stop && stop(); L.destroy(); L = null; }
    try { L = lens(el, kind, W0, H0, cfg.opts ? cfg.opts(el) : {}); } catch (err) { L = null; window.__lgErr = String(err && err.stack || err); return; }
    el.classList.add("lg-pressed");
    const g = () => L && L.glint(0.5 + (e.clientX - r.left - r.width / 2) / W0, 0.5 + (e.clientY - r.top - r.height / 2) / H0); g();
    const f = k; stop = tween(reduce() ? 1 : 110, EASE_OUT, (t) => { k = f + (1 - f) * t; L && L.set(k); });
  };
  const up = () => {
    if (!L) return; const f = k; stop && stop();
    stop = tween(reduce() ? 1 : 300, (t) => t, (t) => { k = release(f, t); L && L.set(k); },
      () => { k = 0; if (L) { L.destroy(); L = null; } el.classList.remove("lg-pressed"); });
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
  el.addEventListener("pointerleave", up);
}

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

function bindSeg(seg) {
  if (seg.dataset.lg) return; seg.dataset.lg = "1";
  let S = null;
  const opts = () => [...seg.querySelectorAll(":scope > button")];
  const at = (x) => { const bs = opts(); let best = null, d = 1e9; for (const b of bs) { const r = b.getBoundingClientRect(), m = Math.abs(x - (r.left + r.width / 2)); if (m < d) { d = m; best = b; } } return best; };
  seg.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || seg.closest("[aria-disabled=true]")) return;
    const bs = opts(), sel = bs.find((b) => b.getAttribute("aria-checked") === "true"); if (!sel) return;
    const sr = seg.getBoundingClientRect(), H = sr.height, rr = sel.getBoundingClientRect();
    const pad = 24, CW = sr.width + 2 * pad, CH = H + 2 * pad;
    const c = document.createElement("div"); c.className = "lg-seglens";
    c.style.cssText = `position:absolute;left:${-pad - (seg.clientLeft || 0)}px;top:${-pad - (seg.clientTop || 0)}px;width:${CW}px;height:${CH}px;pointer-events:none;z-index:3;opacity:0`;
    const filtered = document.createElement("div");
    filtered.style.cssText = "position:absolute;inset:0;overflow:hidden;background:color-mix(in srgb,#F4F7FF 13%,#0B1630)";
    const copy = seg.cloneNode(true); copy.removeAttribute("id"); copy.querySelectorAll(".seg-ind,.lg-seglens").forEach((n) => n.remove());
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    copy.style.cssText = `position:absolute;left:${pad}px;top:${pad}px;width:${sr.width}px;height:${H}px;margin:0;background:none;border-color:transparent;box-shadow:none`;
    copy.querySelectorAll("button").forEach((b) => { b.style.color = "#F4F7FF"; b.style.fontWeight = "600"; b.removeAttribute("aria-checked"); });
    filtered.appendChild(copy);
    const rim = document.createElement("div"), disp = document.createElement("div"), defs = document.createElement("div"), shadow = document.createElement("div");
    shadow.style.cssText = "position:absolute;pointer-events:none";
    disp.style.cssText = "position:absolute;pointer-events:none;padding:2px;box-sizing:border-box;background:conic-gradient(from 200deg,#ff5a7a,#ffd36b,#7dffb0,#5cc8ff,#b48cff,#ff5a7a);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);filter:blur(1px);opacity:0";
    c.append(filtered, defs, shadow, rim, disp); seg.appendChild(c);
    const sw = rr.width, ph = rr.height, LW = 18, LH = H + 3 - ph;
    let engine = null;
    try { engine = new LiquidGlassEngine({ container: c, filtered, defsHost: defs, shadow }, { ...OPT, strength: 13 / CW, width: Math.round(sw), height: Math.round(ph) }); engine.setPosition(0.5, 0.5); } catch (err) { c.remove(); return; }
    const x0 = rr.left - sr.left;
    let x = x0, k = 0, vx = 0, lastX = x, lastT = performance.now(), tgtX = x0, raf = 0, stopK = null, target = sel;
    const place = () => {
      const now = performance.now(), dt = Math.max(1, now - lastT); vx = vx * 0.6 + 0.4 * Math.abs(x - lastX) / dt * 1000; lastX = x; lastT = now;
      const w = sw + LW * k, h = ph + LH * k, cx = Math.max(w / 2, Math.min(sr.width - w / 2, x + sw / 2));
      const l = pad + cx - w / 2, t = (CH - h) / 2;
      c.style.clipPath = `inset(${t}px ${CW - l - w}px ${t}px ${l}px round ${h / 2}px)`;
      c.style.opacity = String(Math.min(1, k * 2));
      const box = `left:${l}px;top:${t}px;width:${w}px;height:${h}px;border-radius:${h / 2}px;`;
      rim.style.cssText = rimCss(k, false) + ";" + box;
      disp.style.cssText = disp.style.cssText.replace(/left:[^;]*;top:[^;]*;width:[^;]*;height:[^;]*;border-radius:[^;]*;|opacity:[^;]*/g, "") + box + `opacity:${(Math.min(0.75, vx / 900) * Math.max(0, k)).toFixed(3)}`;
      seg.style.transform = `scale(${1 + (12 / sr.width) * k},${1 + (2 / H) * k})`;
      const ind = seg.querySelector(".seg-ind"); if (ind) ind.style.opacity = String(Math.max(0, 1 - k * 1.6));
      engine.setOptions({ width: Math.round(w), height: Math.round(h) }); engine.refresh();
      engine.setPosition((pad + cx) / CW, 0.5);
    };
    const run = () => { x += (tgtX - x) * 0.28; if (Math.abs(tgtX - x) < 0.3) x = tgtX; place(); raf = x !== tgtX ? requestAnimationFrame(run) : 0; };
    const go = (b) => { const r = b.getBoundingClientRect(); tgtX = r.left - sr.left; if (b !== target) { target = b; { const h = hap(); h && h.selection && h.selection(); } } if (!raf) raf = requestAnimationFrame(run); };
    seg.classList.add("lg-segpress");
    stopK = tween(reduce() ? 1 : 110, EASE_OUT, (t) => { k = t; place(); });
    const tb = at(e.clientX); if (tb) go(tb);
    // veto: linssi seuraa sormea portaattomasti (Pekka 22.12., kuten Apple), valinta lähimpään vaihtoehtoon irrotettaessa
    let drag = false; const px0 = e.clientX;
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!drag && Math.abs(ev.clientX - px0) < 4) return; drag = true;
      const b = at(ev.clientX); if (b && b !== target) { target = b; const h = hap(); h && h.selection && h.selection(); }
      tgtX = Math.max(0, Math.min(sr.width - sw, ev.clientX - sr.left - sw / 2)); if (!raf) raf = requestAnimationFrame(run);
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      // Valinta AINA koodista (22.12. Pekka: iPhonella valinta ei vaihtunut napautuksesta; WebKit ei antanut omaa clickiä,
      // kun segmentti muuttui painalluksen aikana). Selaimen oma click estetään, ettei valinta tule kahdesti.
      if (ev.type === "pointerup") { blockClick(seg); if (target && target !== sel) { S = target; S.click(); S = null; } }
      if (drag && target) { const r = target.getBoundingClientRect(); tgtX = r.left - sr.left; if (!raf) raf = requestAnimationFrame(run); }
      stopK && stopK(); const f = k;
      stopK = tween(reduce() ? 1 : 260, EASE_OUT, (t) => { k = f * (1 - t); place(); }, () => { cancelAnimationFrame(raf); engine.destroy(); c.remove(); seg.classList.remove("lg-segpress"); seg.style.transform = ""; const ind = seg.querySelector(".seg-ind"); if (ind) ind.style.opacity = ""; });
    };
    addEventListener("pointermove", mv, true); addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  });
}

const BTN = [
  // X ja takaisin: 40 pt kiekko 44 pt napin keskellä (Pekka 21.12.: X 40 pt levossa)
  [".sheet-close,.sc-back,.lm-back,.panel-close.gbtn-sm,.rv-cam-sortbtn", "x", { w: () => 40, h: () => 40, opts: (el) => ({ bg: el.closest("#placeDlg") ? "#16244A" : "#14213F" }) }],
  // pikapalkki ja ☰ kartan päällä: kartan kopio linssiin
  [".fab,#menuBtn", "fab", { opts: () => ({ map: true }) }],
  ["#placeDlgCancel", "sec", { opts: () => ({ bg: "#16244A" }) }],
  ["#placeDlgOk", "pri", { opts: (el) => ({ bg: "#16244A", fill: getComputedStyle(el).backgroundColor }) }],
];

function scan(root) {
  for (const [sel, kind, cfg] of BTN) root.querySelectorAll(sel).forEach((el) => { if (el.dataset.lg) return; el.dataset.lg = kind; bindPress(el, kind, cfg); });
  root.querySelectorAll(".seg").forEach(bindSeg);
  // kytkimet ja liukusäätimet: WebGL-lasi (gl-controls.js); ei aikajanaa eikä Guiden kaksikahvaista säädintä
  root.querySelectorAll('[role="switch"]').forEach((el) => { if (el.querySelector(".sw-track")) bindSwitch(el, blockClick); });
  root.querySelectorAll("#guideBody input[type=range], #alertsBody input[type=range]").forEach((el) => { if (!el.closest(".gd-dual")) bindRange(el); });
  // kameroiden toistonappi (Kaikki kamerat, videokamerat): kolmio lasikiekossa, linssissä kuva tummennettuna
  root.querySelectorAll(".rv-cam-live").forEach((tile) => {
    if (tile.dataset.lg) return; const cta = tile.querySelector(".rv-cam-live-cta svg"); if (!cta) return; tile.dataset.lg = "play";
    bindPress(tile, "play", { w: () => 48, h: () => 48,
      opts: (el) => { const s = cta.getBoundingClientRect(), r = el.getBoundingClientRect(); return { img: el.querySelector("img"), scrim: "rgba(7,14,32,.6)", cy: s.top - r.top + s.height / 2, label: cta, z: 0, append: true }; } });
  });
}

export function init(opts) {
  G = { ...G, ...(opts || {}) };
  document.documentElement.classList.add("glass");
  scan(document);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n.parentElement || n); })
    .observe(document.body, { childList: true, subtree: true });
}
