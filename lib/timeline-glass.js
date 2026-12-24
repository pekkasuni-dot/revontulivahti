/* Aurora Atlas: rullaava lasinen aikajana (Dev-kokeilu, versio 1.1.1, päätös 182, 24.12.2026, Pekka).
 * Ladataan laiskasti vain, kun logon alla olevasta valikosta on valittu "Lasi" (index.html: tlStyleSet).
 *
 * - Osoitin on paikallaan vasemmalla, viivoitin rullaa sen alla (selaimen oma vaakavieritys -> puhelimen vauhti ja kohdistus tunteihin).
 * - Levossa 22 px, rullatessa 40 px ja tuntien numerot; kasvaa alaspäin varattuun tilaan, joten mikään muu ei liiku.
 * - Lasi piirretään kartan omaan WebGL-kontekstiin MapLibren 'render'-tapahtumassa: kartan alareuna kopioidaan GPU:lla tekstuuriksi
 *   (copyTexImage2D, ei readPixelsiä eikä toista kangasta) ja taitetaan lasin reunoilla. Lopuksi MapLibren tilavälimuisti
 *   merkitään likaiseksi (context.setDirty) kuten sen omilla custom-tasoilla.
 * - Aika valitaan alkuperäisen säätimen (#timeSlider) 'input'-tapahtumalla: sama polku ja haptiikka kuin ennen. Säädin jää
 *   näkymättömänä ruudunlukijalle ja näppäimistölle. Aikakupla = #timeLbl ja säämallin painike = #modelSrcBtn.
 */
(function(){
'use strict';
const CFG = {rest: 22, grow: 18, keepMs: 3000, hoursPerWidth: 24, maxPx: 26, pointer: .15, tip: 5,
  // Viivoittimen sävyt kerrotaan karttaan kuten värillinen lasi (Pekka 24.12.2026: väri säilyy, ei sumua); kuplissa ohut sekoitettu sävy
  light: [.86, .96, 1.1], dark: [.52, .64, .86], cool: .6, blur: .4, clear: [.07, .125, .23, .05], coolBtn: .2, blurBtn: .7,
  // Taittuma ja reuna kuten pikanapissa (Pekka 25.12.2026): bend = siirto osuutena lasin puolikkaasta korkeudesta, band = reunakaistan osuus;
  // rim = valoviivan kirkkaus päädyissä ja ylä-/alareunassa. Vahvempi taittuma toisti paikannimet kahteen kertaan.
  bend: .24, band: .55, rim: [.02, .24],
  // Säämallikuplan painallus (Pekka 25.12.2026): kasvu ja ajoitus lasipillereistä (glass/aurora-glass.src.js: +15 px, 110 / 300 ms),
  // sininen sävy painetusta pikanapista (päätös 181: 78 %), taittuma ja valoviiva hetkeksi vahvemmat
  press: {px: 15, in: 110, out: 300, tint: [.17, .27, .5, .78], bend: .45, rim: [.06, .42]}};

const CSS = `
html.tlglass{--src-h:26px;--row-overlap:-5px}
html.tlglass :is(#timeline,#tlRow){left:calc(var(--tl-left) + 12px);right:12px}
html.tlglass #timeline input[type=range]{position:absolute;inset:0;opacity:0;pointer-events:none}
html.tlglass #tlDays{display:none}
/* Kuplat samankokoiset ja sama teksti (Pekka 24.12.2026): leveys --tlg-w = leveimmän tekstin mukaan (size()), väkänen vain aikakuplassa */
html.tlglass :is(#timeLbl,#modelSrcBtn){box-sizing:border-box;width:var(--tlg-w,auto);justify-content:center;gap:4px;font-weight:700;font-variant-numeric:tabular-nums;padding:0 11px;border-radius:13px;text-shadow:0 0 2px rgba(7,14,32,.95),0 0 4px rgba(7,14,32,.75),0 1px 1px rgba(7,14,32,.6)}
html.tlg-tight :is(#timeLbl,#modelSrcBtn){padding:0 6px;gap:3px;letter-spacing:0}
.tlg-pr{position:absolute;visibility:hidden;pointer-events:none;width:max-content}
.tlg-pr > span{display:block}
html.tlglass #modelSrcBtn > .spin8{right:calc(100% + 6px)}
.tlg-sc{position:absolute;inset:0;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;scroll-snap-type:x mandatory;touch-action:pan-x;overscroll-behavior-x:contain;cursor:grab}
.tlg-sc::-webkit-scrollbar{display:none}
.tlg-sc.free{scroll-snap-type:none}
.tlg-sp{position:relative;height:100%}
.tlg-sn{position:absolute;top:0;width:1px;height:1px;scroll-snap-align:start}
.tlg-ru{--k:0;position:absolute;left:0;right:0;top:4px;height:calc(22px + 18px*var(--k));border-radius:20px;overflow:hidden;pointer-events:none;
  color:#F4F7FF;text-shadow:0 0 2px rgba(7,14,32,.95),0 0 4px rgba(7,14,32,.7),0 1px 1px rgba(7,14,32,.6);font-variant-numeric:tabular-nums;
  -webkit-mask:linear-gradient(90deg,transparent 2px,#000 24px,#000 calc(100% - 24px),transparent calc(100% - 2px));mask:linear-gradient(90deg,transparent 2px,#000 24px,#000 calc(100% - 24px),transparent calc(100% - 2px))}
.tlg-st{position:absolute;left:0;top:0;height:100%;will-change:transform}
.tlg-st > *{position:absolute}
.tlg-t{bottom:0;width:1px;height:calc(3px + 3px*var(--k));background:#fff;box-shadow:0 0 1.5px rgba(7,14,32,.8);opacity:calc(.25 + .35*var(--k))}
.tlg-t.k{height:calc(5px + 6px*var(--k));opacity:calc(.55 + .4*var(--k))}
.tlg-n{top:9px;width:40px;margin-left:-20px;text-align:center;font-size:11px;font-weight:600;line-height:13px;opacity:var(--k);white-space:nowrap}
.tlg-m{top:0;bottom:0;width:1px;background:#fff;box-shadow:0 0 1.5px rgba(7,14,32,.8);opacity:.9}
.tlg-d{top:calc(4px + 5px*var(--k));margin-left:6px;font-size:10.5px;font-weight:700;line-height:13px;white-space:nowrap}
.tlg-d.l{opacity:calc(1 - 2*var(--k))}
.tlg-d.s{opacity:calc(2*var(--k) - 1)}
.tlg-p{top:0;bottom:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.3) 0 1px,transparent 1px 7px)}
/* Osoitin = valojuova lasin sisällä (päätös 182, 24.12.): samat sävyt kuin pikanapin valovanteessa (--on-rim). Kirkas ydin, vihreä valo
   leviää lasiin (.tlg-l, numeroiden alla) ja osuu lasin ylä- ja alareunaan. Ei ulotu viivoittimen ulkopuolelle eikä kuplan päälle. */
.tlg-h{--k:0;position:absolute;width:4px;margin-left:-2px;top:calc(5.5px + 23.5px*var(--k));height:calc(19px - 5.5px*var(--k));border-radius:2px;pointer-events:none;
  background:linear-gradient(180deg,rgba(242,255,249,.95) 0,rgba(242,255,249,0) 35%,rgba(242,255,249,0) 70%,rgba(189,255,224,.9) 100%),linear-gradient(90deg,#3DE79A 0,#A6FCD6 28%,#FFFFFF 50%,#A6FCD6 72%,#3DE79A 100%);
  box-shadow:0 0 0 .5px rgba(8,110,72,.45),0 0 3px rgba(61,242,160,.95)}
.tlg-l{position:absolute;top:0;bottom:0;width:40px;margin-left:-20px;
  background:radial-gradient(50% 1.5px at 50% .5px,#F2FFF9 0,#6FF5BB 35%,rgba(61,231,154,0) 100%),radial-gradient(50% 1.5px at 50% calc(100% - .5px),#F2FFF9 0,#6FF5BB 35%,rgba(61,231,154,0) 100%),radial-gradient(50% 75% at 50% 50%,rgba(61,242,160,.6) 0,rgba(61,242,160,.24) 38%,rgba(61,242,160,0) 100%)}
/* Valo osuu myös numeroihin: numeroiden mintunvihreä kopio, joka näkyy vain osoittimen ympärillä (häivytys keskeltä reunoille) */
.tlg-li{position:absolute;top:0;bottom:0;width:60px;margin-left:-30px;overflow:hidden;color:#9CFFD3;
  text-shadow:0 0 2px rgba(7,14,32,.9),0 0 5px rgba(61,242,160,.85),0 1px 1px rgba(7,14,32,.6);
  -webkit-mask:linear-gradient(90deg,transparent 0,#000 38%,#000 62%,transparent 100%);mask:linear-gradient(90deg,transparent 0,#000 38%,#000 62%,transparent 100%)}
/* Varakeino, kun lasia ei voi piirtää karttaan (shader ei käänny, kartta puuttuu) */
html.tlg-plain :is(.tlg-ru,#timeLbl,#modelSrcBtn){background:rgba(38,50,74,.62)}
`;

const VS = 'attribute vec2 a;uniform vec4 q;uniform vec2 R;varying vec2 p;void main(){p=mix(q.xy,q.zw,a);gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}';
// Pikselit CSS-yksikköinä, y alaspäin. G = kopioidun alueen (x, y, leveys, korkeus); tekstuurin y kasvaa ylöspäin.
const FS = `precision highp float;varying vec2 p;uniform sampler2D m;uniform vec4 G,b,tint,day;uniform vec2 tip,per,rim;uniform float blur,bend,band,cool,mul;
float box(vec2 q,vec2 h,float r){q=abs(q)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float sd(vec2 q){float d=box(q-b.xy,b.zw,min(b.z,b.w));
 if(tip.y>0.){vec2 c=q-vec2(tip.x,b.y+b.w-3.);float w=mix(8.,1.,clamp(c.y/(tip.y+3.),0.,1.));float t=max(abs(c.x)-w,max(-c.y-8.,c.y-tip.y-3.))*.8;float h=clamp(.5+.5*(t-d)/4.,0.,1.);d=mix(t,d,h)-4.*h*(1.-h);}
 return d;}
vec3 S(vec2 q){vec2 u=clamp((q-G.xy)/G.zw,.002,.998);return texture2D(m,vec2(u.x,1.-u.y)).rgb;}
void main(){float d=sd(p);
 float s=.30*exp(-max(sd(p-vec2(0,2.5)),0.)/3.2);
 if(d>.7){gl_FragColor=vec4(0,0,0,s);return;}
 vec2 n=normalize(vec2(sd(p+vec2(.6,0))-sd(p-vec2(.6,0)),sd(p+vec2(0,.6))-sd(p-vec2(0,.6)))+1e-5);
 float e=max(-d,0.),B=min(11.,min(b.z,b.w)*.8),x=1.-clamp(e/B,0.,1.);
 float H=min(b.z,b.w),amt=bend*H*pow(max(1.-e/(H*band),0.),1.4);vec2 q=p-n*amt;
 vec3 c=vec3(0);float W=0.;float rr=blur*(1.-.65*x);
 for(int i=0;i<24;i++){float f=float(i),a=f*2.4,r=sqrt(f/23.)*rr;vec2 o=q+vec2(cos(a),sin(a))*r;float g=1.-.5*f/23.;
  c+=g*vec3(S(o-n*amt*.07).r,S(o).g,S(o+n*amt*.07).b);W+=g;}
 c/=W;c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(.93,1.,1.12),cool);
 vec4 tt=per.y>0.&&mod(floor((p.x-per.x)/per.y),2.)<.5?day:tint;c=mix(c,mix(tt.rgb,c*tt.rgb,mul),tt.a*(1.-.35*x));
 float ny=abs(n.y);
 c+=smoothstep(.8,.2,abs(e-.35))*(rim.x+rim.y*ny*ny*ny)+.03*x*max(-n.y,0.);
 float A=smoothstep(.7,-.3,d);gl_FragColor=vec4(c*A,A+(1.-A)*s);}`;

function start(ctx){
  const $ = id => document.getElementById(id), root = document.documentElement;
  const box = $('timeline'), slider = $('timeSlider'), lbl = $('timeLbl'), mod = $('modelSrcBtn'), txt = $('timeTxt'), src = $('modelSrc');
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent.appendChild(e); return e; };
  const wrap = el('tlg', box); wrap.setAttribute('aria-hidden', 'true');
  const ru = el('tlg-ru', wrap), glow = el('tlg-l', ru), st = el('tlg-st', ru), lit = el('tlg-li', ru), ls = el('tlg-st', lit), hair = el('tlg-h', wrap), sc = el('tlg-sc', wrap);
  root.classList.add('tlglass');

  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let W = 0, N = 0, PX = 15, NX = 60, mid = 24, key = '', k = 0, kt = 0, raf = 0, timer = 0, endT = 0, autoTo = null, autoT = 0, drag = null, alive = true;
  const repaint = () => { const m = ctx.getMap(); if(m) m.triggerRepaint(); };

  /* ── kuplien yhteinen leveys ──
   * Leveimmän ajankohdan (kaikki tunnit, palautuskuvake mukana) ja säämallin nimen mukaan: kuplat ovat yhtä leveät eikä
   * leveys vaihdu rullatessa. Kapealla puhelimella enintään puolet rivistä. */
  let sizeKey = '', timeW = 0, timeKey = '';
  function size(){
    if(!W) return;
    const tk = key + '|' + document.fonts.status;
    if(tk !== timeKey){
      const pr = el('tlg-pr', lbl); timeKey = tk;
      for(let i = 0; i <= N; i++) pr.appendChild(document.createElement('span')).textContent = ctx.label(i);
      timeW = pr.offsetWidth; pr.remove();
    }
    const nk = tk + '|' + src.textContent; if(nk === sizeKey) return;
    sizeKey = nk;
    // 22 = reunavälit, 16 = kuvake ja väli (sama tila molemmissa)
    root.classList.remove('tlg-tight');
    const max = Math.floor(W / 2) - 4, need = Math.max(timeW, src.scrollWidth) + 16 + 22;
    root.classList.toggle('tlg-tight', need > max);   // pisin nimi 360 px:n puhelimella (es, fr): kapeammat reunavälit
    root.style.setProperty('--tlg-w', Math.min(max, need) + 'px');
  }

  /* ── säämallikuplan painallus ──
   * Nappi kasvaa (scale), ja paint() lukee sen koon: lasi, teksti ja nuoli kasvavat yhdessä. Lyhytkin napautus näyttää koko
   * kasvun, sitten jousto takaisin. Valikon avaus (click) ei odota efektiä. */
  const PR = CFG.press;
  let pk = 0, pRaf = 0, held = false;
  function setP(v){
    pk = v; mod.style.scale = v && !calm.matches ? String(1 + PR.px / (mod.offsetWidth || 130) * v) : '';
    repaint();
  }
  function pressAnim(dur, step, done){
    cancelAnimationFrame(pRaf); let last = 0, t = 0;
    const f = ts => { if(!alive) return; t += last ? Math.min(34, ts - last) : 16; last = ts; const e = Math.min(1, t / dur); step(e); pRaf = 0; if(e < 1) pRaf = requestAnimationFrame(f); else done(); };
    pRaf = requestAnimationFrame(f);
  }
  const relax = () => { const f = pk; pressAnim(PR.out, e => setP(e >= 1 ? 0 : e < .68 ? f * Math.pow(1 - e / .68, 2) : calm.matches ? 0 : -.22 * Math.sin(Math.PI * (e - .68) / .32)), () => {}); };
  const pDown = e => { if(e.button > 0) return; held = true; const f = pk; pressAnim(PR.in, e => setP(f + (1 - f) * (1 - Math.pow(1 - e, 3))), () => { if(!held) relax(); }); };
  const pUp = () => { if(!held) return; held = false; if(!pRaf) relax(); };
  const pEv = [['pointerdown', pDown], ['pointerup', pUp], ['pointercancel', pUp], ['pointerleave', pUp]];
  for(const [n, f] of pEv) mod.addEventListener(n, f);

  /* ── viivoitin ── */
  function build(){
    const base = Math.floor(Date.now() / 3600e3) * 3600e3, w = box.clientWidth, n = Math.floor(+slider.max || 0);
    if(!w) return;                                  // piilossa: koko tulee ResizeObserverilta, kun aikajana näkyy taas
    const nk = [base, w, n, ctx.lang(), ctx.clock()].join('|');
    if(nk === key) return;
    key = nk; W = w; N = n; PX = Math.min(W / CFG.hoursPerWidth, CFG.maxPx); NX = Math.max(46, Math.round(Math.min(W, 430) * CFG.pointer));
    let s = '<span class="tlg-p" style="left:0;width:' + NX + 'px"></span>', sn = '', sl = '', first = 0;
    for(let i = 0; i <= N; i++){
      const x = NX + i * PX, d = new Date(base + i * 3600e3), h = d.getHours();
      sn += '<span class="tlg-sn" style="left:' + x + 'px"></span>';
      if(h === 0 && i){
        if(!first) first = i;
        s += '<span class="tlg-m" style="left:' + x + 'px"></span><span class="tlg-d l" style="left:' + x + 'px">' + ctx.day(d, true) + '</span><span class="tlg-d s" style="left:' + x + 'px">' + ctx.day(d, false) + '</span>';
      }else{
        s += '<span class="tlg-t' + (h % 3 ? '' : ' k') + '" style="left:' + x + 'px"></span>';
        if(h % 3 === 0 && !(h === 3 && i > 3)) { const q = '<span class="tlg-n" style="left:' + x + 'px">' + ctx.hourText(d) + '</span>'; s += q; sl += q; }
      }
    }
    mid = first || 24;
    s += '<span class="tlg-p" style="left:' + (NX + N * PX) + 'px;width:' + W + 'px"></span>';
    st.style.width = (N * PX + W) + 'px'; st.innerHTML = s; ls.innerHTML = sl;
    sc.classList.add('free');
    sc.innerHTML = '<div class="tlg-sp" style="width:' + (N * PX + W) + 'px">' + sn + '</div>';
    sc.style.scrollPaddingLeft = NX + 'px'; hair.style.left = glow.style.left = lit.style.left = NX + 'px';
    autoTo = null; sc.scrollLeft = ctx.hour() * PX;
    sc.classList.remove('free');
    place();
  }
  function place(){
    const x = sc.scrollLeft;
    st.style.transform = 'translate3d(' + (-x) + 'px,0,0)'; ls.style.transform = 'translate3d(' + (30 - NX - x) + 'px,0,0)';
    repaint();
  }
  function setK(){ const v = k.toFixed(3); ru.style.setProperty('--k', v); hair.style.setProperty('--k', v); repaint(); }
  function grow(t){
    kt = t; if(raf) return;
    let last = 0;
    const f = ts => {
      const dt = last ? Math.min(64, ts - last) : 16; last = ts;
      k += (kt - k) * (calm.matches ? 1 : 1 - Math.pow(.76, dt / 16.7));
      if(Math.abs(kt - k) < .004) k = kt;
      setK(); raf = k === kt || !alive ? 0 : requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  }
  function wake(){ grow(1); clearTimeout(timer); if(!drag) timer = setTimeout(() => grow(0), CFG.keepMs); }

  /* ── vieritys -> aika ──
   * Aika vaihtuu, kun seuraavan tunnin viiva osuu osoittimeen, kumpaankin suuntaan (Pekka 24.12.2026: pyöristys lähimpään
   * tuntiin vaihtoi ajan viivojen puolivälissä). TOL = kohdistuksen pyöristysvara pikseleinä. */
  const TOL = 1.5;
  function hourAt(h){
    const p = sc.scrollLeft / PX, e = TOL / PX;
    return Math.max(0, Math.min(N, p >= h + 1 - e ? Math.floor(p + e) : p <= h - 1 + e ? Math.ceil(p - e) : h));
  }
  function onScroll(){
    place();
    if(autoTo != null){ if(Math.abs(sc.scrollLeft - autoTo * PX) < 1) autoTo = null; return; }   // koodi siirsi: aika on jo valittu
    const h = hourAt(ctx.hour());
    if(h !== ctx.hour()){ slider.value = h; slider.dispatchEvent(new Event('input', {bubbles: true})); wake(); }
    clearTimeout(endT); endT = setTimeout(() => slider.dispatchEvent(new Event('change', {bubbles: true})), 250);
  }
  sc.addEventListener('scroll', onScroll, {passive: true});
  sc.addEventListener('pointerdown', e => {
    autoTo = null; wake();
    if(e.pointerType !== 'mouse') return;
    sc.setPointerCapture(e.pointerId); drag = {x: e.clientX, s: sc.scrollLeft}; sc.classList.add('free');
  });
  sc.addEventListener('pointermove', e => { if(drag) sc.scrollLeft = drag.s - (e.clientX - drag.x); });
  const up = () => { if(!drag) return; drag = null; sc.scrollLeft = Math.round(sc.scrollLeft / PX) * PX; sc.classList.remove('free'); wake(); };
  sc.addEventListener('pointerup', up); sc.addEventListener('pointercancel', up);

  // Sovellus muutti aikaa, aikajanan pituutta tai kieltä (renderTimelineDays): viivoitin samaan kohtaan.
  function sync(){
    build(); size();
    if(!W || drag || autoTo != null && autoTo === ctx.hour()) return;
    if(hourAt(ctx.hour()) === ctx.hour()) return;   // myös kesken rullauksen tuntien välissä
    autoTo = ctx.hour(); clearTimeout(autoT); autoT = setTimeout(() => { if(autoTo != null){ sc.scrollLeft = autoTo * PX; autoTo = null; } }, 900);
    sc.scrollTo({left: autoTo * PX, behavior: calm.matches ? 'auto' : 'smooth'});
  }

  /* ── lasi ── */
  let gl = null, U = null, prog = null, buf = null, tex = null, bad = false, mapOn = null;
  function initGl(g){
    gl = g; prog = null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if(!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link');
    U = {}; for(const n of ['q', 'R', 'm', 'G', 'b', 'tint', 'day', 'tip', 'per', 'blur', 'bend', 'band', 'rim', 'cool', 'mul']) U[n] = gl.getUniformLocation(pr, n);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    tex = gl.createTexture(); prog = pr;
  }
  const seen = (e, o) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' ? {x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height} : null; };
  function paint(){
    const map = mapOn, P = map && map.painter;
    if(bad || !alive || !P || !P.context || !P.context.gl) return;
    if(P.context.gl.isContextLost()){ prog = null; return; }   // iPhone vapauttaa kartan taustalla: uusi ohjelma palautuksen jälkeen
    const cv = map.getCanvas(), O = cv.getBoundingClientRect(), a = seen(ru, O), l = seen(lbl, O), m = seen(mod, O);
    const all = [a, l, m].filter(Boolean); if(!all.length || !O.width) return;
    const c = P.context;
    try{
      c.unbindVAO();
      if(gl !== c.gl || !prog || !gl.isProgram(prog)) initGl(c.gl);
      const D = cv.width / O.width, g = 24;
      const x0 = 0, y0 = Math.max(0, Math.floor(Math.min(...all.map(r => r.y)) - g)), y1 = Math.min(O.height, Math.ceil(Math.max(...all.map(r => r.y + r.h)) + g)), rh = y1 - y0;
      if(rh <= 0) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      const pw = cv.width, ph = Math.round(rh * D), py = Math.round((O.height - y1) * D);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, py, pw, ph, 0);
      for(const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
      gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(U.m, 0); gl.uniform2f(U.R, O.width, O.height); gl.uniform4f(U.G, x0, y0, O.width, rh);
      const put = (r, tint, o) => {
        const tp = o.tip || 0, q = 20;
        gl.uniform4f(U.q, r.x - q, r.y - q, r.x + r.w + q, r.y + r.h + q + tp); gl.uniform4f(U.b, r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2);
        gl.uniform2f(U.tip, o.tx || 0, tp); gl.uniform4f(U.tint, ...tint); gl.uniform4f(U.day, ...(o.day || tint)); gl.uniform2f(U.per, ...(o.per || [0, 0]));
        gl.uniform1f(U.blur, o.blur); gl.uniform1f(U.bend, o.bend || CFG.bend); gl.uniform1f(U.band, CFG.band); gl.uniform2f(U.rim, ...(o.rim || CFG.rim)); gl.uniform1f(U.cool, o.cool); gl.uniform1f(U.mul, o.mul || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      if(a) put(a, [...CFG.light, 1], {mul: 1, day: [...CFG.dark, 1], per: [a.x + NX + mid * PX - sc.scrollLeft, 24 * PX], blur: CFG.blur, cool: CFG.cool});
      if(l) put(l, CFG.clear, {tip: a ? CFG.tip : 0, tx: a ? a.x + NX : 0, blur: CFG.blurBtn, cool: CFG.coolBtn});
      const pp = Math.max(0, pk), mix = (x, y) => x + (y - x) * pp;
      if(m) put(m, CFG.clear.map((v, i) => mix(v, PR.tint[i])), {blur: CFG.blurBtn, cool: CFG.coolBtn, bend: mix(CFG.bend, PR.bend), rim: CFG.rim.map((v, i) => mix(v, PR.rim[i]))});
    }catch(err){ bad = true; root.classList.add('tlg-plain'); console.warn('Lasiaikajana:', err); }
    finally{ c.setDirty(); P.setBaseState(); }
  }
  // Kartta voi syntyä vasta aikajanan jälkeen.
  let tries = 0;
  (function hook(){
    if(!alive || mapOn) return;
    const m = ctx.getMap();
    if(m){ mapOn = m; m.on('render', paint); m.triggerRepaint(); return; }
    if(++tries < 200) setTimeout(hook, 300);
  })();

  // Koko, näkyvyys ja teksti muuttuvat ilman kartan piirtoa -> uusi ruutu.
  const ro = new ResizeObserver(() => { sync(); repaint(); }); for(const e of [box, lbl, mod, txt, src]) ro.observe(e);
  const mo = new MutationObserver(repaint); mo.observe(document.body, {attributes: true, attributeFilter: ['class']});
  sync(); setK();

  return {sync, cfg: CFG, el: {sc, ru}, info: () => ({k, press: pk, W, N, PX, NX, bad, gl: !!prog, scroll: sc.scrollLeft}),
    stop(){
      alive = false; ro.disconnect(); mo.disconnect(); clearTimeout(timer); clearTimeout(endT); clearTimeout(autoT); cancelAnimationFrame(raf); cancelAnimationFrame(pRaf);
      for(const [n, f] of pEv) mod.removeEventListener(n, f);
      mod.style.scale = '';
      if(mapOn) mapOn.off('render', paint);
      if(prog && gl){ try{ gl.deleteProgram(prog); gl.deleteTexture(tex); gl.deleteBuffer(buf); }catch(e){} }
      wrap.remove(); style.remove(); root.classList.remove('tlglass', 'tlg-plain', 'tlg-tight'); root.style.removeProperty('--tlg-w'); repaint();
    }};
}
window.TimelineGlass = {start};
})();
