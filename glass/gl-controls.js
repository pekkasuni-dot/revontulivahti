// Lasikytkimet ja -liukusäätimet (Dev-kokeilu, Pekka 22.12.2026): WebGL-lasi, joka piirtää uran itse varjostimessa
// (vertailusivun "C", Applen iOS 26 -kytkimen mitat ja ajoitus Pekan videoista 21.12.). Levossa näkyy sovelluksen oma
// CSS-kytkin / -säädin; painalluksen ajaksi YKSI yhteinen canvas (WebGL-konteksteja ei saa olla montaa) siirretään
// säätimen päälle ja CSS-osat piilotetaan (.lg-act). Valinta ja arvo pysyvät sovelluksen omilla kuuntelijoilla.
export const C_VS = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
export const C_FS = `precision highp float;
uniform vec2 uC;uniform float uDpr,uPad;uniform vec2 uTr,uTc;uniform float uFill;uniform vec3 uBg,uOff,uOn;uniform float uProg;
uniform vec2 uK;uniform vec2 uKs;uniform float uWhite,uBlur,uLens,uShd,uShs,uRefr,uTint;uniform vec2 uMin;
float sdP(vec2 p,vec2 c,vec2 s){vec2 b=s*.5;float r=min(b.x,b.y);vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// linssin muoto: levossa pilleri (nuppi), painettuna soikio (superellipsi n~2,6, Apple: ylä- ja alareuna kaartuvat koko matkan)
float sdE(vec2 p,vec2 c,vec2 s){vec2 b=s*.5;vec2 q=abs(p-c)/b;float N=2.55;float f=pow(pow(q.x,N)+pow(q.y,N),1./N);
 vec2 g=vec2(pow(q.x,N-1.)/b.x,pow(q.y,N-1.)/b.y)*pow(max(f,1e-4),1.-N);return (f-1.)/max(length(g),1e-4);}
float sdL(vec2 p,vec2 c,vec2 s){return mix(sdP(p,c,s),sdE(p,c,s),clamp(uLens*1.2,0.,1.));}
vec3 scene(vec2 q){float d=sdP(q,uTc,uTr);vec3 tc=mix(mix(uOff,uOn,uProg),uOn,clamp(.5-(q.x-uFill)*uDpr,0.,1.));return mix(uBg,tc,clamp(.5-d*uDpr/1.3,0.,1.));}
float shd(vec2 p){float ds0=sdL(p-vec2(0.,.5),uK,uKs);float sh0=.06*exp(-max(ds0,0.)/1.5);
 float ds1=sdL(p-vec2(0.,7.6),uK,uKs*vec2(.89,.905));float sh1=uShd*exp(-(ds1/uShs)*(ds1/uShs));return mix(sh0,sh1,uLens);}
// varjo on yksi soikio näytön koordinaateissa: yläreuna vihreän yläreunassa, sivut päätyjen valkoisella alueella, alareuna linssin alla (Apple, Pekan merkinnät 21.12.)
vec3 scs(vec2 q){return scene(q);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uC.y*uDpr-gl_FragCoord.y)/uDpr-uPad;
 vec3 col=scene(p);float a=1.;
 float d=sdL(p,uK,uKs);
 // varjo nupin alla
 // varjo: hento ja vain alapuolella (Apple)
 // painettuna: Applen varjo mitattu ruudusta 116 = pehmeä rengas linssin muotoisena 8,3 pt alempana, koko 0,92 x 0,89, sigma 2,4 pt, enint. 19 %
 float sh=shd(p);
 if(d>0.){col=mix(col,vec3(0.),sh*(1.-clamp(.5-d,0.,1.)));}
 // pinnan kattavuus taustaan: ulkopuolella vain ura (muu läpinäkyvä) ja varjo
 float tr=sdP(p,uTc,uTr);
 float trc=clamp(.5-tr,0.,1.);
 // varjo uran ulkopuolella: musta läpinäkyvyydellä sh (ennen valkoinen tummennettuna -> varjo jäi lähes näkymättömäksi)
 if(d>0.){col=mix(vec3(0.),col,trc);}
 a=max(trc,sh*step(0.,d));
 if(d<.5){
  float e=max(-d,0.);float h=uKs.y;float bz=h*.32;float t=clamp(e/bz,0.,1.);
  vec2 n=normalize(vec2(sdL(p+vec2(.5,0.),uK,uKs)-sdL(p-vec2(.5,0.),uK,uKs),sdL(p+vec2(0.,.5),uK,uKs)-sdL(p-vec2(0.,.5),uK,uKs))+1e-5);
  // taittuma sovitettu Applen ruutuihin 116 ja 158 (pikselit, 3x): q = K + (p-K)*m + n*D(e), D(e)=9,4(1-e^(-e/10,3)) - 23,5 e^(-e/3,3) px
  // D > 0 = näyte reunan ulkopuolelta (sisältö kutistuu), D < 0 aivan reunassa = taitos (näyte syvältä sisältä)
  float em=max(e-.37,0.); // mittaukset ääriviivan keskeltä (~1 px reunan sisäpuolella)
  float D=(3.35*(1.-exp(-em/3.43))-7.84*(.35+.65*n.y*n.y)*exp(-em/1.1))*uLens*uRefr;
  vec2 q=uK+(p-uK)*uMin+n*D;
  vec3 g=vec3(0.);float tot=0.;
  for(int i=0;i<12;i++){float an=float(i)*.5236;vec2 o=vec2(cos(an),sin(an))*uBlur*(i<6?.5:1.);
   g+=scs(q+o+(i<6?vec2(0.):vec2(0.)));tot+=1.;}
  g=(g+scs(q)*2.)/(tot+2.);
  // Apple: linssin läpi kuva ~13 % vaaleampi (vihreä 167 -> 181) (päätyjen tumma vyö = linssin oma varjo taittuneena, ks. scs)
  g=mix(g,vec3(1.),uTint*uLens);
  g*=1.-shd(p);
  // reunan valokaaret ylhäällä ja alhaalla + ohut reunaviiva
  float rim=pow(1.-t,3.);
  float spec=rim*(.18*pow(max(-n.y,0.),2.)+.1*pow(max(n.y,0.),2.));
  g+=vec3(spec)*uLens;
  // terävä ohut harmaa ääriviiva (1 px) + kirkas valojuova heti sen sisäpuolella ylä- ja alareunassa (Apple)
  float edge=smoothstep(.75,.1,e);
  float band=smoothstep(.8,1.6,e)*smoothstep(4.,2.,e)*pow(abs(n.y),1.5);
  // ääriviiva = alla olevan värin tummennus (Apple: valkoisen päällä harmaa ~145, vihreän päällä tumman vihreä)
  g=mix(g,g*(.35+.25*g),edge*uLens);
  vec3 kc=mix(g,vec3(1.),uWhite);
  float cov=clamp(.5-d,0.,1.);
  // oikea päällekkäisyys (linssi varjon ja uran päällä), ei tummaa reunasaumaa
  vec3 pm=col*a;pm=kc*cov+pm*(1.-cov);a=cov+a*(1.-cov);col=pm/max(a,1e-4);
 }
 gl_FragColor=vec4(col*a,a);
}`;

const EASE_OUT = (t) => 1 - Math.pow(1 - t, 3);
const SM = (t) => t * t * (3 - 2 * t);
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function tween(dur, ease, step, done) {
  if (reduce()) dur = 1;
  let last = performance.now(), el = 0, id = 0;
  const f = (now) => { el += Math.min(34, now - last); last = now; const t = Math.min(1, el / dur); step(ease(t)); if (t < 1) id = requestAnimationFrame(f); else done && done(); };
  id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
}
function mkSpring(get, set, K, C) {
  let v = 0, target = get(), raf = 0, last = 0;
  const step = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000); last = now;
    let nx = get(); const n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n;
    for (let i = 0; i < n; i++) { const a = K * (target - nx) - C * v; v += a * h; nx += v * h; }
    if (Math.abs(target - nx) < 0.05 && Math.abs(v) < 2) { set(target); v = 0; raf = 0; return; }
    set(nx); raf = requestAnimationFrame(step);
  };
  return { to(t, v0) { target = t; if (v0 !== undefined) v = v0; if (reduce()) { this.jump(t); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } },
    get target() { return target; }, stop() { if (raf) cancelAnimationFrame(raf); raf = 0; v = 0; },
    jump(t) { target = t; v = 0; if (raf) cancelAnimationFrame(raf); raf = 0; set(t); } };
}
const rubber = (ex, limit) => limit * (1 - 1 / (ex / limit + 1));
// rgb(r,g,b[,a]) tai color(srgb r g b / a) (color-mix palauttaa jälkimmäisen; 22.12.: sitä luettiin 0-255-asteikolla -> lasi musta)
const hex = (c) => { c = String(c); const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return [0.04, 0.09, 0.19];
  const f = c.startsWith("color(") ? 1 : 255; return [m[0] / f, m[1] / f, m[2] / f]; };
function mixc(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t); }
// Taustaväri: lähin peittävä esivanhempi (lasi-ikkunan oma sävy), varalla yönsininen
function bgOf(el) {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor, m = c.match(/[\d.]+/g);
    if (m && (m.length < 4 || Number(m[3]) > 0.5)) return hex(c);
  }
  return hex("rgb(11,22,48)");
}
function cssColor(name, fb) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), m = v.match(/^#([0-9a-f]{6})$/i);
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : (v.startsWith("rgb") ? hex(v) : fb);
}
const ON = hex("rgb(61,242,160)"), INK = hex("rgb(244,247,255)");

// ── Yhteinen WebGL-piirtäjä ──
const PAD = 24;
let R = null, owner = null;
function renderer() {
  if (R) return R;
  const cv = document.createElement("canvas");
  cv.className = "lg-glcv"; cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:2147483000;display:none";
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) throw new Error("webgl");
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, C_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, C_FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const al = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const n of ["uC", "uDpr", "uPad", "uTr", "uTc", "uFill", "uBg", "uOff", "uOn", "uProg", "uK", "uKs", "uWhite", "uBlur", "uLens", "uShd", "uShs", "uMin", "uRefr", "uTint"]) u[n] = gl.getUniformLocation(pr, n);
  document.body.appendChild(cv);
  R = { cv, gl, u, w: 0, h: 0 };
  return R;
}
// s = { el (ankkuri), W, H, tc:[x,y], tr:[w,h], bg, off, on, prog, fill, kx, ky, kw, kh, white, blur, lens, shd, shs, min }
function draw(s) {
  const r = renderer(), gl = r.gl, u = r.u, dpr = Math.min(3, devicePixelRatio || 1);
  const box = s.el.getBoundingClientRect(), CW = s.W + 2 * PAD, CH = s.H + 2 * PAD;
  const bw = Math.round(CW * dpr), bh = Math.round(CH * dpr);
  if (r.w !== bw || r.h !== bh) { r.cv.width = bw; r.cv.height = bh; r.w = bw; r.h = bh; }
  r.cv.style.width = CW + "px"; r.cv.style.height = CH + "px";
  r.cv.style.transform = `translate(${box.left + s.ox - PAD}px,${box.top + s.oy - PAD}px)`;
  r.cv.style.display = "block";
  gl.viewport(0, 0, bw, bh);
  gl.uniform2f(u.uC, CW, CH); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uPad, PAD);
  gl.uniform2f(u.uTr, s.tr[0], s.tr[1]); gl.uniform2f(u.uTc, s.tc[0], s.tc[1]); gl.uniform1f(u.uFill, s.fill);
  gl.uniform3fv(u.uBg, s.bg); gl.uniform3fv(u.uOff, s.off); gl.uniform3fv(u.uOn, s.on); gl.uniform1f(u.uProg, s.prog);
  gl.uniform2f(u.uK, s.kx, s.ky); gl.uniform2f(u.uKs, s.kw, s.kh);
  gl.uniform1f(u.uWhite, s.white); gl.uniform1f(u.uBlur, s.blur); gl.uniform1f(u.uLens, s.lens);
  gl.uniform1f(u.uShd, s.shd); gl.uniform1f(u.uShs, s.shs); gl.uniform2f(u.uMin, s.min, s.min); gl.uniform1f(u.uRefr, s.refr == null ? 1 : s.refr); gl.uniform1f(u.uTint, s.tint == null ? 0.13 : s.tint);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function hideCanvas() { if (R) R.cv.style.display = "none"; }

// Yhteinen linssin tila: k = koko (0 levossa, 1 painettu), wv = nupin valkoisuus, cl = lasin kirkkaus.
// Ajoitus Applen videosta (60 fps): linssi täyteen ~2 ruudussa ensin huurteisena, sitten kirkas; perillä kutistuu ~250 ms
// maitolasin kautta valkoiseksi nupiksi. Liike jousilla (sormen nopeus säilyy).
function lensState(redraw) {
  const L = { k: 0, wv: 1, cl: 0, mo: 0, stops: {} };
  const tw = (key, dur, from, to, set, ease) => { L.stops[key] && L.stops[key](); L.stops[key] = tween(dur, ease || EASE_OUT, (e) => { set(from + (to - from) * e); redraw(); }); };
  const sk = mkSpring(() => L.k, (v) => { L.k = Math.max(0, v); redraw(); }, 1400, 72);
  L.press = () => {
    L.stops.k && L.stops.k(); sk.to(1);
    tw("w", 90, L.wv, 0, (v) => (L.wv = v));
    tw("c", 160, L.cl, 1, (v) => (L.cl = v), (t) => (t < 0.4 ? 0 : EASE_OUT((t - 0.4) / 0.6)));
  };
  L.shrink = (done) => {
    sk.stop(); const k0 = L.k, w0 = L.wv;
    L.stops.k && L.stops.k(); L.stops.k = tween(340, SM, (e) => { L.k = k0 * (1 - e); redraw(); });
    tw("c", 280, L.cl, 0, (v) => (L.cl = v), (t) => t);
    L.stops.w && L.stops.w(); L.stops.w = tween(380, (t) => (t < 0.45 ? 0.25 * (t / 0.45) : 0.25 + 0.75 * SM((t - 0.45) / 0.55)), (e) => { L.wv = w0 + (1 - w0) * e; redraw(); }, done);
  };
  L.kill = () => { sk.stop(); for (const s of Object.values(L.stops)) s && s(); };
  return L;
}

// ── Kytkin [role=switch] + .sw-track > .sw-knob ──
// Lasitilassa ura 63 x 28 ja nuppi 37 x 24 (Applen mitat, CSS html.glass). Valinta: napautus vaihtaa, veto uran
// päältä vaihtaa sormen kohdan mukaan; valinta tehdään koodista el.click():llä ja selaimen oma click estetään (blockClick).
export function bindSwitch(el, blockClick) {
  if (el.dataset.lgsw) return; el.dataset.lgsw = "1";
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || el.disabled || el.getAttribute("aria-disabled") === "true") return;
    const track = el.querySelector(".sw-track"), knob = track && track.querySelector(".sw-knob"); if (!knob) return;
    if (owner && owner.kill) owner.kill();
    const tr = track.getBoundingClientRect(), kr = knob.getBoundingClientRect(), er = el.getBoundingClientRect();
    if (!tr.width) return;
    const W = tr.width, H = tr.height, tw = kr.width, th = kr.height, gp = (H - th) / 2, travel = W - tw - 2 * gp;
    const bg0 = bgOf(track), off = mixc(bg0, INK, 0.22), bg = mixc(bg0, INK, 0.14);   // linssin läpi tausta hieman vaaleana (huurre, Apple tummassa tilassa)
    let on = el.getAttribute("aria-checked") === "true", x = on ? travel : 0, pg = on ? 1 : 0, dragging = false, alive = true, raf = 0;
    let lxD = x, ltD = 0;
    const me = {};
    const redraw = () => { if (!raf && alive) raf = requestAnimationFrame(paint); };
    const L = lensState(redraw);
    const paint = () => {
      raf = 0; if (!alive) return;
      if (!track.isConnected) { finish(); return; }
      const k = L.k, p = dragging ? Math.max(0, Math.min(1, x / travel)) : pg;
      const kx = gp + tw / 2 + x, now = performance.now(), dt = ltD ? Math.min(100, Math.max(1, now - ltD)) : 16;
      const sp = Math.abs(x - lxD) / dt * 1000; lxD = x; ltD = now;
      L.mo += (Math.min(1, sp / 120) - L.mo) * (1 - Math.exp(-dt / 50)); if (L.mo > 0.01) redraw(); else L.mo = 0;
      draw({ el: track, ox: 0, oy: 0, W, H, tc: [W / 2, H / 2], tr: [W, H], bg, off, on: ON, prog: p, fill: -1e4,
        kx: W / 2 + (kx - W / 2) * (1 - 0.27 * Math.pow(k, 2.5)), ky: H / 2, kw: tw * (1 + 0.64 * k), kh: th * (1 + 0.625 * k),
        white: L.wv, blur: 7 * (1 - L.cl), lens: Math.min(1, k * 2.5), shd: 0.075 + 0.111 * L.mo, shs: 3.4 - L.mo, min: 1 - 0.045 * k });
    };
    const finish = () => {
      if (!alive) return; alive = false; L.kill(); sx.stop(); if (raf) cancelAnimationFrame(raf); raf = 0;
      el.classList.remove("lg-act"); if (owner === me) { owner = null; hideCanvas(); }
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
    };
    me.kill = finish; owner = me;
    let shrinkAt = false;
    const sx = mkSpring(() => x, (v) => { x = v; if (shrinkAt && Math.abs(sx.target - x) < travel * 0.12) { shrinkAt = false; L.shrink(finish); } redraw(); }, 320, 36);
    el.classList.add("lg-act");
    try { paint(); } catch (err) { window.__lgErr = String(err && err.stack || err); finish(); return; }
    L.press();
    const inTrack = e.clientX > tr.left - 8 && e.clientX < tr.right + 8 && e.clientY > tr.top - 10 && e.clientY < tr.bottom + 10;
    const px0 = e.clientX, s0 = x; let moved = false, lt = performance.now(), lx = x, vel = 0;
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId || !inTrack) return; const d = ev.clientX - px0;
      if (!moved && Math.abs(d) < 3) return; if (!moved) { moved = true; sx.stop(); dragging = true; }
      let n = s0 + d; if (n < 0) n = -rubber(-n, 11); else if (n > travel) n = travel + rubber(n - travel, 11);
      const now = performance.now(), dt = Math.max(1, now - lt); vel = 0.7 * vel + 0.3 * ((n - lx) / dt) * 1000; lt = now; lx = n;
      x = n; redraw();
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      const was = on;
      if (ev.type === "pointerup") {
        on = moved ? x + vel * 0.08 > travel / 2 : !on;
        blockClick(el); if (on !== was) el.click();
        // sovellus voi kieltää vaihdon (esim. Pro-lukitus): seurataan todellista tilaa
        if (el.isConnected) on = el.getAttribute("aria-checked") === "true" ? true : el.getAttribute("aria-checked") === "false" ? false : on;
      }
      if (dragging) { pg = Math.max(0, Math.min(1, x / travel)); dragging = false; }
      const g0 = pg; L.stops.g && L.stops.g(); L.stops.g = tween(140, SM, (t) => { pg = g0 + ((on ? 1 : 0) - g0) * t; redraw(); });
      const t = on ? travel : 0;
      if (Math.abs(t - x) < travel * 0.04) L.shrink(finish); else shrinkAt = true;
      sx.to(t, moved ? vel : 0);
    };
    addEventListener("pointermove", mv, true); addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  });
}

// ── Liukusäädin input[type=range] ──
// Selaimen oma säädin hoitaa arvon (pykälät, näppäimistö, ruudunlukija); lasi piirretään painalluksen ajaksi.
// Lasitilassa vedin 22 px valkoinen ja ura 6 px (CSS html.glass), kuten vertailusivulla (Pekka 21.12.).
const THUMB = 22, TRACK = 6;
export function bindRange(el) {
  if (el.dataset.lgrg) return; el.dataset.lgrg = "1";
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || el.disabled) return;
    if (owner && owner.kill) owner.kill();
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const W = r.width, H = r.height, travel = W - THUMB, bg = bgOf(el), off = cssColor("--line", mixc(bg, INK, 0.2));
    const pos = () => { const mn = Number(el.min || 0), mx = Number(el.max || 100); return ((Number(el.value) - mn) / ((mx - mn) || 1)) * travel; };
    let x = pos(), alive = true, raf = 0, lxD = x, ltD = 0;
    const me = {};
    const redraw = () => { if (!raf && alive) raf = requestAnimationFrame(paint); };
    const L = lensState(redraw);
    const paint = () => {
      raf = 0; if (!alive) return; if (!el.isConnected) { finish(); return; }
      const k = L.k, kx = THUMB / 2 + x, now = performance.now(), dt = ltD ? Math.min(100, Math.max(1, now - ltD)) : 16;
      const sp = Math.abs(x - lxD) / dt * 1000; lxD = x; ltD = now;
      L.mo += (Math.min(1, sp / 120) - L.mo) * (1 - Math.exp(-dt / 50)); if (L.mo > 0.01) redraw(); else L.mo = 0;
      draw({ el, ox: 0, oy: 0, W, H, tc: [W / 2, H / 2], tr: [W, TRACK], bg, off, on: ON, prog: 0, fill: el.classList.contains("rng-fill") ? (x / (travel || 1)) * W : -1e4,
        kx, ky: H / 2, kw: THUMB * (1 + 0.9 * k), kh: THUMB * (1 + 0.5 * k),
        // säädin (Pekka 22.12.): linssi kirkas ja suurentaa uran (ei harmaata huurretta eikä reunataitosta, joka kurisi täytön)
        white: L.wv, blur: 5 * (1 - L.cl), lens: Math.min(1, k * 2.5), shd: 0.06 + 0.08 * L.mo, shs: 3.4 - L.mo, min: 1 - 0.36 * k, refr: 0, tint: 0.03 });
    };
    const finish = () => {
      if (!alive) return; alive = false; L.kill(); sx.stop(); if (raf) cancelAnimationFrame(raf); raf = 0;
      el.classList.remove("lg-act"); el.removeEventListener("input", onIn);
      if (owner === me) { owner = null; hideCanvas(); }
      removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true); removeEventListener("pointermove", mv, true);
    };
    me.kill = finish; owner = me;
    const sx = mkSpring(() => x, (v) => { x = v; redraw(); }, 600, 49);
    // linssi seuraa sormea portaattomasti (Pekka 22.12.); arvo pykälöityy selaimen omalla säätimellä
    let follow = false; const px0 = e.clientX;
    const onIn = () => { if (!follow) sx.to(pos()); };
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!follow && Math.abs(ev.clientX - px0) < 3) return;
      if (!follow) { follow = true; sx.stop(); }
      const n = ev.clientX - r.left - THUMB / 2;
      x = n < 0 ? -rubber(-n, 8) : n > travel ? travel + rubber(n - travel, 8) : n; redraw();
    };
    addEventListener("pointermove", mv, true);
    el.addEventListener("input", onIn);
    el.classList.add("lg-act");
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true); removeEventListener("pointermove", mv, true);
      follow = false; sx.to(pos()); L.shrink(finish);
    };
    try { paint(); } catch (err) { window.__lgErr = String(err && err.stack || err); finish(); return; }
    L.press();
    addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  });
}
