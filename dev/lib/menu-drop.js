/* Pisaravalikko (testi, päätös 192, Pekka 26.12.2026): pudotusvalikko kasvaa lasipisarana napista kuten iOS 26:ssa.
 *
 * Avautuminen (2. kierros, reunat mitattu Pekan videosta ruutu ruudulta, 60 kuvaa/s, virhe alle 1 %):
 * - Nappi kutistuu keskelleen ja häviää (BTN_OUT), sen keskeltä syntyy PIENI, lähes kirkas ja melkein pyöreä pisara.
 * - Leveys ja korkeus elävät ERI tahtiin: valikon lyhyt sivu täyttyy ensin (SHORT, ei ylijoustoa), pitkä sivu venyy perässä
 *   2-3 % yli ja palaa hitaasti (LONG). Siksi pisara on ensin pyöreä, sitten venyvä soikio.
 * - Napin puoleinen reuna valuu 8 -> 16 px valikon reunan sisäpuolelle ja palaa paikalleen 0,3 s:ssa (DIP).
 * - Muoto ei ole symmetrinen heti syntyessään: napin puoleinen yläkulma on matalampi ja leveimmät kohdat ovat eri korkeuksilla
 *   (vino pisara, häviää 0,055 s:ssa). Kulmat eivät pyöristy tasatahtia: pitkän sivun suunta ensin (ROUND_L, ROUND_S).
 * - Teksti on aluksi 11 % suurempi kuin linssin läpi ja asettuu kokoonsa; kulmat pyöristyvät viimeisenä, lasi alkaa täysin kirkkaana ja huurtuu tasaisesti koko kasvun ajan (FROST).
 * - Painetun rivin korostus Pekan kuvasta (26.12.2026): 10 px valikon reunoista joka suunnassa, kulma 23 px = 33 - 10 (samankeskinen).
 * - Valmiin valikon kulma R 33 px = Applen kaari (mitattu 33 pt).
 * Sulkeutuminen: valikko häipyy ja sumenee ~110 ms:ssa puoleen kokoon kutistuen, sitten nappi palaa häivytyksellä.
 *
 * Rakenne: lasi on oma elementtinsä (.md-blob), jonka paikka, koko ja kulmat muuttuvat joka ruudulla. Valikon sisältö on sen
 * päällä omana elementtinään, ja vain se rajataan clip-pathilla (lasin ja clip-pathin yhdistelmä piirtyy iPhonella väärin).
 * Ikkunan sisällä oleva valikko siirretään auki olon ajaksi bodyyn: sisäkkäinen backdrop-filter ei sumenna Androidilla.
 *
 * MenuDrop.open(menu, btn, {up, inset, onHide}) / MenuDrop.close(menu, focusBtn) */
window.MenuDrop = (() => {
  const LONG = {w: 18, z: .76, lead: .024}, SHORT = {w: 30, z: .92, lead: .018}, END = .48, CLOSE = .11, BTN_OUT = .05, R = 33, EDGE = 8, TINT = .5, FROST = [0, 0, .13, .24, .36, .54, .68, .78, .86, .92, .96, .98, 1];
  // Mitatut käyrät 1/60 s välein pisaran synnystä (4 avautumista, ääriviiva 2 asteen välein, 26.12.2026):
  // ROUND_L / ROUND_S = kulmakaaren eteneminen soikiosta (0) valmiiseen kulmaan (1) pitkän ja lyhyen sivun suunnassa,
  // DIP = napin puoleisen reunan etäisyys valmiista paikasta (px).
  const ROUND_L = [0, 0, 0, .15, .19, .22, .32, .32, .34, .41, .54, .65, .71, .79, .87, .915, .95, .97, .99, 1],
    ROUND_S = [0, 0, 0, .05, .08, .1, .11, .13, .13, .15, .21, .29, .4, .54, .69, .79, .87, .93, .96, .98, 1],
    DIP = [8, 8.2, 8.4, 10.4, 13, 14.7, 16.3, 16, 14, 11.5, 9.4, 7.2, 4.8, 3.8, 2.5, 1.6, .9, .4, 0];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const css = document.createElement('style');
  css.textContent = `
.md-blob{position:fixed;pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,calc(.2*var(--md-a))),rgba(255,255,255,calc(.06*var(--md-a)))),rgba(15,30,70,var(--md-a))}
.md-blob::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;
  background:linear-gradient(160deg,rgba(255,255,255,.6),rgba(255,255,255,.14) 30%,rgba(255,255,255,.08) 68%,rgba(255,255,255,.42));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.md-blob{background:rgb(27,41,79)}}
.md-menu{position:fixed!important;display:flex!important;flex-direction:column;margin:0!important;animation:none!important;
  background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;transform-origin:50% 50%!important}
.md-menu::after{content:none!important}
.md-menu.md-menu{padding:10px!important}
.md-menu .opt-item{border-radius:23px!important}
.md-menu .opt-item:active{background:linear-gradient(160deg,rgba(255,255,255,.17),rgba(255,255,255,.1))!important}
.md-hide{visibility:hidden!important}`;
  document.head.appendChild(css);

  const mix = (a, b, k) => a + (b - a) * k, clamp = v => Math.max(0, Math.min(1, v)), ease = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  function spring(o, u){
    const t = u + o.lead, e = Math.exp(-o.z * o.w * t), n = Math.sqrt(1 - o.z * o.z), d = o.w * n;
    return 1 - e * (Math.cos(d * t) + o.z / n * Math.sin(d * t));
  }
  let cur = null;
  // Loven alue pikseleinä (env() ei ole luettavissa suoraan).
  function safeTop(){ const e = document.createElement('div'); e.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top)'; document.body.appendChild(e); const h = e.offsetHeight; e.remove(); return h; }

  // Napin näkyvä alue (lasikiekko on `inset` px napin kosketusalueen sisällä); painettuna kasvanut nappi ei siirrä valikkoa.
  function btnRect(s){
    if(s.btn.isConnected && s.btn.offsetWidth){
      const r = s.btn.getBoundingClientRect(), w = s.btn.offsetWidth - 2 * s.inset, h = s.btn.offsetHeight - 2 * s.inset;
      s.from = {x: r.left + r.width / 2 - w / 2, y: r.top + r.height / 2 - h / 2, w, h};
    }
    return s.from;
  }
  // Lasi (keskikohta, koko, kulmakaaret rx/ry, vinous sk = {top, left, right} osuuksina ja huurre 0..1) ja sisältö (mittakaava, sumennus, näkyvyys).
  function paint(s, cx, cy, w, h, rx, ry, sk, frost, sc, bl, vis, all){
    const b = s.to, m = s.menu.style, st = s.blob.style, X = [2 * sk.top * rx, 2 * (1 - sk.top) * rx, 2 * (1 - sk.bottom) * rx, 2 * sk.bottom * rx],
      Y = [2 * sk.left * ry, 2 * sk.right * ry, 2 * (1 - sk.right) * ry, 2 * (1 - sk.left) * ry], radii = q => X.map(v => v / q + 'px').join(' ') + ' / ' + Y.map(v => v / q + 'px').join(' ');
    st.left = cx - w / 2 + 'px'; st.top = cy - h / 2 + 'px'; st.width = w + 'px'; st.height = h + 'px'; st.borderRadius = radii(1);
    st.setProperty('--md-a', (TINT * frost).toFixed(3));
    st.webkitBackdropFilter = st.backdropFilter = 'blur(' + (16 * frost).toFixed(1) + 'px) saturate(' + mix(1, 1.3, frost).toFixed(2) + ') brightness(' + mix(1, .66, frost).toFixed(3) + ')';
    st.boxShadow = '0 0 0 .5px rgba(0,0,0,.4),0 14px 38px rgba(0,0,0,' + (.5 * frost).toFixed(3) + '),inset 0 0 14px rgba(255,255,255,' + (.3 * (1 - frost) * all).toFixed(3) + ')';
    st.opacity = all;
    // Rajaus lasketaan sisällön omassa mittakaavassa.
    m.transform = 'translate(' + (cx - b.x - b.w / 2) + 'px,' + (cy - b.y - b.h / 2) + 'px) scale(' + sc + ')';
    m.clipPath = 'inset(' + (b.h / 2 - h / 2 / sc) + 'px ' + (b.w / 2 - w / 2 / sc) + 'px round ' + radii(sc) + ')';
    m.filter = bl > .05 ? 'blur(' + bl.toFixed(2) + 'px)' : ''; m.opacity = vis;
  }
  const EVEN = {top: .5, bottom: .5, left: .5, right: .5}, corner = s => Math.min(R, s.to.w / 2, s.to.h / 2);
  function rest(s){
    const b = s.to, m = s.menu.style;
    s.pw = s.ph = 1; paint(s, b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, corner(s), corner(s), EVEN, 1, 1, 0, 1, 1); m.transform = m.filter = m.clipPath = m.opacity = '';
  }
  // Mitatun käyrän arvo hetkellä u (s).
  function at(list, u){ const n = list.length - 1, i = Math.max(0, Math.min(n, u * 60)), a = Math.min(n - 1, Math.floor(i)); return mix(list[a], list[a + 1], i - a); }
  // Avautuminen hetkellä u (s pisaran synnystä).
  function grow(s, u){
    const a = btnRect(s), b = s.to, long = spring(LONG, u), wide = b.w >= b.h, A = Math.abs(Math.log(b.w / b.h));
    // Applen valikko on 1,75 kertaa korkeuttaan leveämpi; lähes neliömäisessä sivujen tahtiero on puolet siitä.
    const part = Math.max(.5, Math.min(1, A / .55)), short = mix(long, spring(SHORT, u), part), eL = at(ROUND_L, u), eS = mix(eL, at(ROUND_S, u), part);
    s.pw = wide ? long : short; s.ph = wide ? short : long;
    const w = b.w * s.pw, h = b.h * s.ph, up = b.y + b.h / 2 < a.y + a.h / 2;
    const dip = at(DIP, u), c = clamp(long), r0 = corner(s), acx = a.x + a.w / 2, bcx = b.x + b.w / 2;
    // Syntymähetken vinous, peilattuna avautumissuunnan mukaan (mitattu alas ja oikealle avautuvasta valikosta).
    const k = 1 - ease(.012, .06, u), lead = (up ? 1 : -1) * k, sk = {top: .5 - .03 * k, bottom: .5, left: .5 + .115 * lead, right: .5 - .03 * lead};
    if(bcx < acx) [sk.left, sk.right, sk.top] = [sk.right, sk.left, 1 - sk.top];
    if(up) [sk.top, sk.bottom] = [sk.bottom, sk.top];
    const near = up ? mix(a.y + a.h, b.y + b.h, c) - dip : mix(a.y, b.y, c) + dip;
    paint(s, mix(acx, bcx, long), near + (up ? -h : h) / 2, w, h, mix(w / 2, r0, wide ? eL : eS), mix(h / 2, r0, wide ? eS : eL), sk, at(FROST, u),
      mix(.45, 1.11, ease(0, .13, u)) - .11 * ease(.13, .32, u), 6 * (1 - ease(.06, .18, u)), ease(.02, .1, u), 1);
  }
  // Sulkeutuminen k 0..1: häipyy paikalleen kutistuen, keskikohta liikkuu nappia kohti.
  function shrink(s, k){
    const a = btnRect(s), b = s.to, g = 1 - .45 * k * k, f = ease(0, 1, k);
    paint(s, mix(a.x + a.w / 2, b.x + b.w / 2, g), mix(a.y + a.h / 2, b.y + b.h / 2, g), b.w * s.pw * g, b.h * s.ph * g, corner(s), corner(s), EVEN, 1 - f, mix(.8, 1, g), 6 * f, 1 - f, 1 - f);
  }
  // Nappi kutistuu keskelleen ja häviää ennen kuin pisara kasvaa sen yli.
  function btnOut(s, t){
    const b = s.btn.style, k = clamp(t / BTN_OUT);
    if(s.hid) return;
    if(k < 1){ b.transition = 'none'; b.transform = 'scale(' + mix(1, .3, k * k) + ')'; b.opacity = 1 - k * k; }
    else hideBtn(s);
    if(s.onHide) s.onHide();
  }
  function hideBtn(s){ s.hid = true; s.btn.classList.add('md-hide'); btnReset(s); }
  function btnReset(s){ s.btn.style.transform = s.btn.style.opacity = s.btn.style.transition = ''; }
  // slow = alun 0,1 s ei harppaa yli kuvien, vaikka ruudun piirto viivästyisi (Pekan video 26.12.: syntyvä pisara jäi näkymättä).
  function run(s, step, slow){
    cancelAnimationFrame(s.raf); let last = 0, t = 0;
    const f = ts => { t += last ? Math.min(slow && t < .1 ? 17 : 34, ts - last) / 1000 : 1 / 60; last = ts; if(step(t)) s.raf = requestAnimationFrame(f); };
    s.raf = requestAnimationFrame(f);
  }
  const reveal = s => { if(s.shown) return; s.shown = true; btnReset(s); s.btn.classList.remove('md-hide'); if(s.closing && !calm.matches && s.btn.isConnected) s.btn.animate([{opacity: 0}, {opacity: 1}], 160); if(s.onHide) s.onHide(); if(s.focus && s.btn.isConnected) s.btn.focus(); };
  // Kaikki tilapäinen pois ja valikko takaisin omaan paikkaansa.
  function finish(s){
    cancelAnimationFrame(s.raf); reveal(s); s.blob.remove(); s.menu.classList.remove('md-menu');
    for(const k of ['left', 'top', 'right', 'bottom', 'width', 'height', 'maxHeight', 'zIndex', 'transform', 'clipPath', 'filter', 'opacity', 'pointerEvents']) s.menu.style[k] = '';
    if(s.home) s.home.insertBefore(s.menu, s.next && s.next.parentNode === s.home ? s.next : null);
    if(cur === s) cur = null;
  }

  function open(menu, btn, o = {}){
    if(cur) finish(cur);
    const s = cur = {menu, btn, inset: o.inset || 0, onHide: o.onHide, raf: 0, pw: 0, ph: 0};
    if(o.portal){ s.home = menu.parentNode; s.next = menu.nextSibling; document.body.appendChild(menu); }
    const z = o.portal ? 47 : 37, m = menu.style, a = btnRect(s), edge = EDGE + safeTop();
    menu.classList.add('md-menu'); m.zIndex = z; m.right = m.bottom = 'auto'; m.left = m.top = '0px';
    m.maxHeight = (o.up ? a.y + a.h - edge : innerHeight - edge - EDGE) + 'px';
    const w = Math.ceil(menu.getBoundingClientRect().width), h = Math.ceil(menu.getBoundingClientRect().height);
    s.to = {w, h, x: Math.max(EDGE, a.x + a.w - w), y: o.up ? a.y + a.h - h : Math.max(edge, Math.min(a.y, innerHeight - EDGE - h))};
    m.left = s.to.x + 'px'; m.top = s.to.y + 'px'; m.width = w + 'px'; m.height = h + 'px';
    s.blob = document.createElement('div'); s.blob.className = 'md-blob'; s.blob.setAttribute('aria-hidden', 'true'); s.blob.style.zIndex = z;
    menu.parentNode.insertBefore(s.blob, menu);
    if(calm.matches){ hideBtn(s); if(s.onHide) s.onHide(); rest(s); return; }
    s.blob.style.opacity = m.opacity = 0;
    run(s, t => {
      // Pisara syntyy kahden ruudun päästä napautuksesta, kun nappi on jo häviämässä. Sitä ennen lasi piirretään lähes näkymättömänä:
      // lasikerroksen luonti kestää puhelimella pari ruutua, eikä se saa syödä kasvun alkua.
      const u = t - 2 / 60, end = u > END; btnOut(s, t);
      if(end) rest(s); else grow(s, Math.max(.001, u));
      if(u < .001) s.blob.style.opacity = m.opacity = .01;
      return !end;
    }, true);
  }
  function close(menu, focusBtn){
    const s = cur;
    if(!s || s.menu !== menu || s.closing) return;
    s.closing = true; s.focus = focusBtn; menu.style.pointerEvents = 'none';
    if(calm.matches || !s.btn.isConnected || !s.pw){ finish(s); return; }
    if(!s.hid) hideBtn(s);
    run(s, t => {
      const k = clamp(t / CLOSE);
      if(k === 1){ finish(s); return false; }
      shrink(s, k);
      return true;
    });
  }
  return {open, close};
})();
