/* Pisaravalikko (testi, päätös 192, Pekka 26.12.2026): pudotusvalikko kasvaa lasipisarana napista kuten iOS 26:ssa.
 *
 * Nappi muuttuu valikoksi: nappi piiloon, sen kohdalta kasvaa soikio, joka pyöristyy valikon muotoiseksi, ja teksti
 * tarkentuu lopussa. Suljettaessa valikko kutistuu takaisin napiksi. Valikko peittää napin (ei avaudu sen alle).
 *
 * Mitat Pekan näyttövideosta (60 kuvaa/s): leveys 0,33 / 0,58 / 0,78 / 0,90 / 0,96 / 1,00 / 1,03 (huippu) ja lepo noin
 * 330 ms:ssa -> jousi OPEN; sulku noin 200 ms ilman joustoa -> CLOSE_W.
 *
 * Rakenne: lasi on oma elementtinsä (.md-blob), jonka paikka, koko ja kulmat muuttuvat joka ruudulla. Valikon sisältö on sen
 * päällä omana elementtinään, ja vain se rajataan clip-pathilla (lasin ja clip-pathin yhdistelmä piirtyy iPhonella väärin).
 * Ikkunan sisällä oleva valikko siirretään auki olon ajaksi bodyyn: sisäkkäinen backdrop-filter ei sumenna Androidilla.
 *
 * MenuDrop.open(menu, btn, {up, inset, onHide}) / MenuDrop.close(menu, focusBtn) */
window.MenuDrop = (() => {
  const OPEN = {w: 18, z: .75}, CLOSE_W = 26, R = 26, EDGE = 8;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const css = document.createElement('style');
  css.textContent = `
.md-blob{position:fixed;pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.04)),rgba(15,30,70,.7)}
.md-blob::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;
  background:linear-gradient(160deg,rgba(255,255,255,.6),rgba(255,255,255,.14) 30%,rgba(255,255,255,.08) 68%,rgba(255,255,255,.42));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.md-blob{background:rgb(27,41,79)}}
.md-menu{position:fixed!important;display:flex!important;flex-direction:column;margin:0!important;animation:none!important;
  background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;transform-origin:50% 50%!important}
.md-menu::after{content:none!important}
.md-hide{visibility:hidden!important}`;
  document.head.appendChild(css);

  const mix = (a, b, k) => a + (b - a) * k, clamp = v => Math.max(0, Math.min(1, v)), ease = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  function spring(t){
    const e = Math.exp(-OPEN.z * OPEN.w * t), d = OPEN.w * Math.sqrt(1 - OPEN.z * OPEN.z);
    return 1 - e * (Math.cos(d * t) + OPEN.z / Math.sqrt(1 - OPEN.z * OPEN.z) * Math.sin(d * t));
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
  // p: 0 = nappi, 1 = valikko (avautuessa hetken yli 1). out = sulkeutumassa.
  function draw(s, p, out){
    const a = btnRect(s), b = s.to, k = clamp(p);
    const w = mix(a.w, b.w, p), h = mix(a.h, b.h, p), x = mix(a.x + a.w / 2, b.x + b.w / 2, p) - w / 2, y = mix(a.y + a.h / 2, b.y + b.h / 2, p) - h / 2;
    // Kulmat: napin kapseli -> soikio -> valikon kulmat.
    const cap = Math.min(w, h) / 2, oval = ease(0, .3, k), end = ease(.5, 1, k);
    const rx = mix(mix(cap, w / 2, oval), R, end), ry = mix(mix(cap, h / 2, oval), R, end);
    const g = s.blob.style, blur = 'blur(' + mix(4, 18, k).toFixed(1) + 'px) saturate(1.3) brightness(.75)';
    g.left = x + 'px'; g.top = y + 'px'; g.width = w + 'px'; g.height = h + 'px'; g.borderRadius = rx + 'px / ' + ry + 'px';
    g.webkitBackdropFilter = g.backdropFilter = blur;
    g.boxShadow = '0 0 0 .5px rgba(0,0,0,.4),0 14px 38px rgba(0,0,0,' + (.5 * k * k).toFixed(3) + ')';
    g.opacity = out ? ease(0, .35, k) : mix(.4, 1, ease(0, .15, k));
    const m = s.menu.style;
    if(k === 1 && p === 1){ m.transform = m.filter = m.clipPath = m.opacity = ''; return; }
    // Sisältö pienenee lasin mukana ja rajautuu siihen (rajaus lasketaan sisällön omassa mittakaavassa).
    const sc = mix(.72, 1, p), cx = x + w / 2, cy = y + h / 2, il = b.w / 2 - w / 2 / sc, it = b.h / 2 - h / 2 / sc;
    m.transform = 'translate(' + (cx - b.x - b.w / 2) + 'px,' + (cy - b.y - b.h / 2) + 'px) scale(' + sc + ')';
    m.clipPath = 'inset(' + it + 'px ' + il + 'px round ' + rx / sc + 'px / ' + ry / sc + 'px)';
    m.filter = k < .97 ? 'blur(' + (out ? 7 * (1 - k) : 9 * (1 - ease(.2, 1, k))).toFixed(2) + 'px)' : '';
    m.opacity = out ? ease(.4, .85, k) : ease(.3, .7, k);
  }
  function run(s, step){
    cancelAnimationFrame(s.raf); let last = 0, t = 0;
    const f = ts => { t += last ? Math.min(34, ts - last) / 1000 : 1 / 60; last = ts; if(step(t)) s.raf = requestAnimationFrame(f); };
    s.raf = requestAnimationFrame(f);
  }
  const reveal = s => { if(s.shown) return; s.shown = true; s.btn.classList.remove('md-hide'); if(s.onHide) s.onHide(); if(s.focus && s.btn.isConnected) s.btn.focus(); };
  // Kaikki tilapäinen pois ja valikko takaisin omaan paikkaansa.
  function finish(s){
    cancelAnimationFrame(s.raf); reveal(s); s.blob.remove(); s.menu.classList.remove('md-menu');
    for(const k of ['left', 'top', 'right', 'bottom', 'width', 'height', 'maxHeight', 'zIndex', 'transform', 'clipPath', 'filter', 'opacity', 'pointerEvents']) s.menu.style[k] = '';
    if(s.home) s.home.insertBefore(s.menu, s.next && s.next.parentNode === s.home ? s.next : null);
    if(cur === s) cur = null;
  }

  function open(menu, btn, o = {}){
    if(cur) finish(cur);
    const s = cur = {menu, btn, inset: o.inset || 0, onHide: o.onHide, raf: 0, p: 0};
    if(o.portal){ s.home = menu.parentNode; s.next = menu.nextSibling; document.body.appendChild(menu); }
    const z = o.portal ? 47 : 37, m = menu.style, a = btnRect(s), edge = EDGE + safeTop();
    menu.classList.add('md-menu'); m.zIndex = z; m.right = m.bottom = 'auto'; m.left = m.top = '0px';
    m.maxHeight = (o.up ? a.y + a.h - edge : innerHeight - edge - EDGE) + 'px';
    const w = Math.ceil(menu.getBoundingClientRect().width), h = Math.ceil(menu.getBoundingClientRect().height);
    s.to = {w, h, x: Math.max(EDGE, a.x + a.w - w), y: o.up ? a.y + a.h - h : Math.max(edge, Math.min(a.y, innerHeight - EDGE - h))};
    m.left = s.to.x + 'px'; m.top = s.to.y + 'px'; m.width = w + 'px'; m.height = h + 'px';
    s.blob = document.createElement('div'); s.blob.className = 'md-blob'; s.blob.setAttribute('aria-hidden', 'true'); s.blob.style.zIndex = z;
    menu.parentNode.insertBefore(s.blob, menu);
    btn.classList.add('md-hide'); if(s.onHide) s.onHide();
    if(calm.matches){ draw(s, s.p = 1); return; }
    draw(s, 0);
    run(s, t => { const end = t > .42; draw(s, s.p = end ? 1 : spring(t)); return !end; });
  }
  function close(menu, focusBtn){
    const s = cur;
    if(!s || s.menu !== menu || s.closing) return;
    s.closing = true; s.focus = focusBtn; menu.style.pointerEvents = 'none';
    if(calm.matches || !s.btn.isConnected){ finish(s); return; }
    const p0 = Math.min(1, s.p);
    run(s, t => {
      const p = s.p = p0 * (1 + CLOSE_W * t) * Math.exp(-CLOSE_W * t);
      if(p < .02){ finish(s); return false; }
      draw(s, p, true); if(p < .3) reveal(s);
      return true;
    });
  }
  return {open, close};
})();
