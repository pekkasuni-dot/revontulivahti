#!/usr/bin/env node
// Hälytyssimulaatio: GFS viidentenä mallina (Toimeksianto 5, vaihe 2). Vain lukee; ei osa hälytysajoa.
// Lisää lokin (haara halytys-fcm-tila) hälytyksiin ja seurantaruutuihin GFS:n ruutupilvisyyden samalla koodilla
// kuin hälytysajo (AuroraCore.cellGridPoints / cellCloudPct / visibilityIndex, FcmAlerts.majority / cloudMedianRule).
//   node docs/raportit/liitteet/gfs-1/sim-halytys.mjs "$PWD" <loki>/logs <sim-haku.py:n ulostulo> [maxAgeH]
import fs from 'node:fs'; import path from 'node:path'; import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const [REPO, LOGS, SIM, MAXAGE = '16'] = process.argv.slice(2);
const C = require(REPO + '/aurora-core.js'), F = require(REPO + '/alerts/fcm-alerts.js');
const rows = fs.readdirSync(LOGS).sort().flatMap(f => fs.readFileSync(path.join(LOGS, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)));
const IDX = JSON.parse(fs.readFileSync(path.join(SIM, 'index.json'), 'utf8')), H = 3600e3;
const cells = new Map(F.regionCells(C).map(c => [c.key, c]));
const LV = ['h', 'n', 'v'], ix = l => l == null ? -1 : LV.indexOf(l);
const cfg = F.FCM_ALERT_CFG;
const fieldCache = new Map();
function field(R, s){
  const k = R + '_' + s;
  if(!fieldCache.has(k)){
    const p = path.join(SIM, k + '.bin');
    fieldCache.set(k, fs.existsSync(p) ? Float32Array.from(fs.readFileSync(p), v => v / 100) : null);
  }
  return fieldCache.get(k);
}
// GFS-hila lokiajon hetkelle (askeleet s0..s0+2) tai null (ei ajoa / liian vanha).
function gridFor(run){
  const t = Date.parse(run), R = IDX.runs[run.slice(0, 19)];
  if(R == null || (t - R) / H > Number(MAXAGE)) return null;
  const s0 = Math.floor((t - R) / H), g = {...C.gridGeom(IDX.grid), times: [], steps: new Map(), isLazy: true, age: (t - R) / H};
  for(let i = 0; i < 3; i++){ const v = field(R, s0 + i); if(!v) return null; g.times.push(new Date(R + (s0 + i) * H)); g.steps.set(i, {vals: v}); }
  return g;
}
const ptsCache = new Map();
const pts = (g, cell) => { if(!ptsCache.has(cell.key)) ptsCache.set(cell.key, C.cellGridPoints(g, cell)); return ptsCache.get(cell.key); };
const cloudAt = (g, cell, t) => g ? C.cellCloudPct(g, pts(g, cell), t, cfg.cloudQ) : null;
const visOf = (p, cl, df) => cl == null || p == null ? null : C.visibilityIndex(p, C.cloudTransmit(cl), df);
// Nyt-sääntö: need = "ceil" (nykyinen kaava, 5 mallia -> 3) tai "two5" (5 mallilla riittää 2).
function nowRule(vals, mode){
  const v = Object.values(vals).filter(x => x != null && Number.isFinite(x)).sort((a, b) => b - a), n = v.length;
  if(n < cfg.minModels) return {lv: null, avail: n};
  if(mode === 'median'){ const k = n >> 1, value = n % 2 ? v[k] : (v[k - 1] + v[k]) / 2; return {lv: value >= cfg.nowMin ? C.nowLevel(value) : null, avail: n, value}; }
  const need = mode === 'two5' && n === 5 ? 2 : Math.ceil(n / 2), value = v[need - 1];
  return {lv: value >= cfg.nowMin ? C.nowLevel(value) : null, avail: n, need, value};
}
const pct = (a, b) => b ? (100 * a / b).toFixed(1).replace('.', ',') + ' %' : '–';
const out = [];
let gfsRuns = 0, gfsMiss = 0, ages = [];
for(const r of rows){ const g = gridFor(r.run); if(g){ gfsRuns++; ages.push(g.age); } else gfsMiss++; }
ages.sort((a, b) => a - b);
out.push(`Lokiajoja ${rows.length} (${rows[0].run.slice(0, 10)} – ${rows.at(-1).run.slice(0, 10)}), GFS käytettävissä ${gfsRuns}, ei käytettävissä ${gfsMiss} (ikäraja ${MAXAGE} h). GFS-ajon ikä hälytyshetkellä: mediaani ${ages[ages.length >> 1].toFixed(1)} h, suurin ${ages.at(-1).toFixed(1)} h.`, '');

// ---- Menetelmän tarkistus: lokin oma malli laskettuna uudelleen lokin pilvisyydestä (pyöristysvirhe) ----
{ let n = 0, d = 0, mx = 0;
  for(const r of rows) for(const w of Object.values(r.diag.watch || {})) if(w.dark && w.ovation != null) for(const m of Object.keys(w.vis)){
    if(w.vis[m] == null || w.cloud[m] == null) continue;
    const v = visOf(w.ovation, w.cloud[m], w.df), e = Math.abs(v - w.vis[m]); n++; d += e; mx = Math.max(mx, e); }
  out.push(`Tarkistus: lokin mallien Mahdollisuus laskettuna uudelleen lokin pyöristetyistä arvoista poikkeaa lokista keskimäärin ${(d / n).toFixed(2)} ja enintään ${mx.toFixed(1)} prosenttiyksikköä (n ${n}).`, '');
}

// ---- A: lokin Nyt-hälytykset + GFS ----
{ const Z = () => ({same: 0, down: 0, drop: 0, up: 0}); const res = {ceil: Z(), two5: Z(), median: Z(), median4: Z()}, byAvail = {}, eq = {n5: 0, same5: 0, nOther: 0, sameOther: 0};
  let n = 0, noG = 0, agree = 0;
  for(const r of rows){ const g = gridFor(r.run);
    for(const a of r.alerts){ if(a.trig !== 'now') continue;
      const cell = cells.get(a.cell); if(!cell) continue;
      const t = new Date(a.sentAt), cl = cloudAt(g, cell, t);
      if(cl == null){ noG++; continue; }
      n++;
      const df = C.darknessFactor(C.sunAltitude(t, cell.center.lat, cell.center.lon)), vg = visOf(a.ov, cl, df);
      if(vg >= cfg.nowMin) agree++;
      { const c5 = nowRule({...a.models, gfs: vg}, 'ceil'), m5 = nowRule({...a.models, gfs: vg}, 'median');
        if(c5.avail === 5){ eq.n5++; if(c5.lv === m5.lv) eq.same5++; } else { eq.nOther++; if(c5.lv === m5.lv) eq.sameOther++; } }
      for(const mode of ['ceil', 'two5', 'median', 'median4']){
        const x = mode === 'median4' ? nowRule(a.models, 'median') : nowRule({...a.models, gfs: vg}, mode), k = x.lv == null ? 'drop' : ix(x.lv) < ix(a.lv) ? 'down' : ix(x.lv) > ix(a.lv) ? 'up' : 'same';
        res[mode][k]++;
        if(mode === 'ceil'){ const b = (byAvail[a.avail] ||= {n: 0, drop: 0, down: 0}); b.n++; if(k === 'drop') b.drop++; if(k === 'down') b.down++; }
      }
    } }
  out.push('### A. Lokin Nyt-hälytykset, kun GFS lisätään', '', `Nyt-hälytyksiä lokissa, joille GFS-arvo saatiin: ${n} (ilman GFS:ää ${noG}). GFS itse ylitti Nyt-rajan (${cfg.nowMin} %) ${pct(agree, n)} näistä.`, '',
    '| Sääntö | Sama luokka | Luokka laskee | Hälytys jää pois | Luokka nousee |', '|---|---|---|---|---|');
  for(const [mode, nm] of [['ceil', 'Nykyinen kaava: puolet pyöristettynä ylös (5 mallia → 3)'], ['two5', 'Vaihtoehto: 5 mallilla riittää 2'], ['median', 'Mediaani, GFS mukana'], ['median4', 'Mediaani ilman GFS:ää (nykyiset mallit)']])
    out.push(`| ${nm} | ${pct(res[mode].same, n)} | ${pct(res[mode].down, n)} | ${pct(res[mode].drop, n)} | ${pct(res[mode].up, n)} |`);
  out.push('', `Kaava (puolet ylöspäin) ja mediaani antavat saman luokan: kun malleja on tasan 5, ${eq.same5} / ${eq.n5}; kun malleja on muu määrä, ${eq.sameOther} / ${eq.nOther}.`);
  out.push('', 'Nykyisellä kaavalla, lokin mallimäärän mukaan (GFS nostaa määrää yhdellä):', '', '| Malleja lokissa | Vaadittu ennen → jälkeen | Hälytyksiä | Jää pois | Luokka laskee |', '|---|---|---|---|---|');
  for(const k of Object.keys(byAvail).sort()) out.push(`| ${k} | ${Math.ceil(k / 2)} → ${Math.ceil((+k + 1) / 2)} | ${byAvail[k].n} | ${pct(byAvail[k].drop, byAvail[k].n)} | ${pct(byAvail[k].down, byAvail[k].n)} |`);
  out.push('');
}
// ---- B: lokin Bz-hälytykset (päätös 74:n jälkeen, mallikohtainen pilvisyys lokissa) + GFS ----
{ let n = 0, drop = 0, noG = 0, gPass = 0; const dm = [], byAvail = {};
  for(const r of rows){ const g = gridFor(r.run);
    for(const a of r.alerts){ if(a.trig !== 'bz' || !a.clouds) continue;
      const cell = cells.get(a.cell); if(!cell) continue;
      const t0 = Date.parse(a.sentAt), c = [30, 45, 60].map(m => cloudAt(g, cell, new Date(t0 + m * 60e3))).filter(x => x != null);
      if(!c.length){ noG++; continue; }
      const cg = Math.min(...c);   // mallin paras hetki (+30/+45/+60 min) kuten muilla malleilla
      const r5 = F.cloudMedianRule(C, {...a.clouds.cl, gfs: cg}, cfg.goodMin), r4 = F.cloudMedianRule(C, a.clouds.cl, cfg.goodMin);
      if(!r4.ok) continue;
      n++; if(!r5.ok) drop++; if(cg <= 61.25) gPass++; dm.push(r5.value - r4.value);
      const b = (byAvail[r4.avail] ||= {n: 0, drop: 0}); b.n++; if(!r5.ok) b.drop++;
    } }
  dm.sort((x, y) => x - y);
  out.push('### B. Lokin Bz-hälytykset, kun GFS lisätään pilvimediaaniin', '', `Bz-hälytyksiä, joissa lokissa on mallikohtainen pilvisyys (21.11. alkaen) ja GFS-arvo: ${n} (ilman GFS:ää ${noG}). ` +
    `Mediaani ylittäisi rajan 61,25 % eli hälytys jäisi pois: ${drop} (${pct(drop, n)}). GFS:n oma pilvisyys oli rajan alla ${pct(gPass, n)}. ` +
    `Mediaanin muutos: mediaani ${dm[dm.length >> 1].toFixed(1)}, 10 % ${dm[Math.floor(dm.length * .1)].toFixed(1)}, 90 % ${dm[Math.floor(dm.length * .9)].toFixed(1)} prosenttiyksikköä.`, '',
    '| Malleja lokissa | Hälytyksiä | Jää pois |', '|---|---|---|');
  for(const k of Object.keys(byAvail).sort()) out.push(`| ${k} | ${byAvail[k].n} | ${pct(byAvail[k].drop, byAvail[k].n)} |`);
  out.push('');
}
// ---- C: seurantaruudut, kaikki ajot: säännöt 4 mallilla vastaan 5 mallilla, molempiin suuntiin ----
{ const T = {}; let runs = 0;
  for(const r of rows){ const g = gridFor(r.run), t = new Date(r.run);
    for(const [key, w] of Object.entries(r.diag.watch || {})){
      if(!w.dark || w.ovation == null) continue;
      const cell = cells.get(key) || C.alertCell((+key.split('_')[0] + .5) * C.ALERT_CELL.dLat - 90, (+key.split('_')[1] + .5) * C.ALERT_CELL.dLon - 180);
      const cl = cloudAt(g, cell, t); if(cl == null) continue;
      runs++;
      const a = (T[key] ||= {n: 0, nowM4: 0, nowM5: 0, now4: 0, now5: 0, now5b: 0, gain: 0, lose: 0, c4: 0, c5: 0, cgain: 0, close: 0, gfsClear: 0, n3: 0});
      a.n++;
      const v4 = nowRule(w.vis, 'ceil'), v5 = nowRule({...w.vis, gfs: visOf(w.ovation, cl, w.df)}, 'ceil'), v5b = nowRule({...w.vis, gfs: visOf(w.ovation, cl, w.df)}, 'two5');
      if(nowRule(w.vis, 'median').lv) a.nowM4++; if(nowRule({...w.vis, gfs: visOf(w.ovation, cl, w.df)}, 'median').lv) a.nowM5++;
      if(v4.lv) a.now4++; if(v5.lv) a.now5++; if(v5b.lv) a.now5b++; if(!v4.lv && v5.lv) a.gain++; if(v4.lv && !v5.lv) a.lose++;
      const c4 = F.cloudMedianRule(C, w.cloud, cfg.goodMin), c5 = F.cloudMedianRule(C, {...w.cloud, gfs: cl}, cfg.goodMin);
      if(c4.ok) a.c4++; if(c5.ok) a.c5++; if(!c4.ok && c5.ok) a.cgain++; if(c4.ok && !c5.ok) a.close++; if(cl <= 61.25) a.gfsClear++;
      if(c4.avail < 4) a.n3++;
    } }
  out.push('### C. Seurantaruudut: kaikki pimeät ajot, säännöt 4 mallilla ja 5 mallilla', '',
    '| Ruutu | Pimeitä ajoja | Nyt-ehto täyttyy: 4 mallia | 5 mallia (kaava) | 5 mallia (2 riittää) | Pilvimediaani alle rajan: 4 mallia | 5 mallia | Uusia läpäisyjä | Poistuvia | GFS yksin alle rajan | Ajoja, joissa alle 4 mallia |', '|---|---|---|---|---|---|---|---|---|---|---|');
  const S = {n: 0, nowM4: 0, nowM5: 0, now4: 0, now5: 0, now5b: 0, c4: 0, c5: 0, cgain: 0, close: 0, gfsClear: 0, n3: 0};
  for(const [k, a] of Object.entries(T)){ for(const x of Object.keys(S)) S[x] += a[x];
    const c = cells.get(k); out.push(`| ${k}${c ? ` (${c.center.lat.toFixed(1)}° N, ${c.center.lon.toFixed(1)}° E)` : ''} | ${a.n} | ${a.now4} | ${a.now5} | ${a.now5b} | ${a.c4} (${pct(a.c4, a.n)}) | ${a.c5} (${pct(a.c5, a.n)}) | ${a.cgain} | ${a.close} | ${pct(a.gfsClear, a.n)} | ${a.n3} |`); }
  out.push(`Nyt-ehto mediaanisäännöllä (kaikki seurantaruudut): 4 mallia ${S.nowM4}, 5 mallia ${S.nowM5}.`, '');
  out.push(`| **Yhteensä** | ${S.n} | ${S.now4} | ${S.now5} | ${S.now5b} | ${S.c4} (${pct(S.c4, S.n)}) | ${S.c5} (${pct(S.c5, S.n)}) | ${S.cgain} | ${S.close} | ${pct(S.gfsClear, S.n)} | ${S.n3} |`, '');
}

// ---- D: mediaanisäännön kaksi tulkintaa Nyt-hälytykselle (Pekan kysymys 2.12.2026) ----
// (a) = päätös 120 kohta 9: nykyinen sääntö (puolet malleista, pyöristys ylös) JA lisäehto pilvisyyden mediaani <= 61,25 %.
// (b) = mallien Mahdollisuus-lukujen mediaani >= luokan raja.
// Lokissa on Nyt-hälytyksille mallien Mahdollisuus (kokonaisluku), OVATION (kokonaisluku) ja pilvisyyden mediaani (report.cloud),
// mutta EI mallikohtaista pilvisyyttä. Ilman GFS:ää (a) saadaan suoraan report.cloudista. GFS:n kanssa mallikohtainen pilvisyys
// arvioidaan kääntämällä Mahdollisuus = OVATION x läpäisykerroin(pilvisyys) x pimeys ja siirtämällä arviot niin, että niiden
// mediaani on lokin report.cloud.
{ const T = [[0, 1], [30, 0.9], [80, 0.1], [90, 0.02], [100, 0]];
  const invT = t => { if(t >= 1) return 0; if(t <= 0) return 100;
    for(let i = 1; i < T.length; i++) if(t >= T[i][1]){ const [x0, y0] = T[i - 1], [x1, y1] = T[i]; return x0 + (x1 - x0) * (y0 - t) / (y0 - y1); } return 100; };
  const med = v => { const a = [...v].sort((x, y) => x - y), k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
  const V = {a4: [], a5: [], a5two: [], b4: [], b5: []}, why = {maj: 0, cloud: 0, both: 0}, cal = [];
  let n = 0, over60 = 0, one = 0;
  for(const r of rows){ const g = gridFor(r.run);
    for(const a of r.alerts){ if(a.trig !== 'now') continue;
      const cell = cells.get(a.cell); if(!cell) continue;
      const t = new Date(a.sentAt), cg = cloudAt(g, cell, t); if(cg == null) continue;
      const df = C.darknessFactor(C.sunAltitude(t, cell.center.lat, cell.center.lon)), vg = visOf(a.ov, cg, df);
      const vis = Object.values(a.models).filter(x => x != null), mc = a.report.cloud;
      if(vis.length < 2){ one++; continue; }   // yhden mallin hälytykset eivät lähde enää (päätös 118) -> pois vertailusta
      n++; if(mc > 60) over60++;
      // mallikohtainen pilvisyys: käännös + siirto lokin mediaaniin
      let est = vis.map(v => invT(a.ov > 0 && df > 0 ? v / (a.ov * df) : 0));
      const d = mc - med(est); cal.push(Math.abs(d)); est = est.map(x => Math.max(0, Math.min(100, x + d)));
      const out = (key, lv) => V[key].push({k: lv == null ? 'drop' : ix(lv) < ix(a.lv) ? 'down' : ix(lv) > ix(a.lv) ? 'up' : 'same', mc});
      // (a) ilman GFS:ää: lokin hälytys + lisäehto lokin mediaanista (tarkka)
      out('a4', vis.length >= 2 && mc <= 61.25 ? a.lv : null);
      // (a) GFS mukana: kaava viidellä mallilla JA viiden mallin pilvimediaani
      const m5 = nowRule({...a.models, gfs: vg}, 'ceil'), c5 = med([...est, cg]) <= 61.25;
      out('a5', m5.lv && c5 ? m5.lv : null);
      { const m2 = nowRule({...a.models, gfs: vg}, 'two5'); out('a5two', m2.lv && c5 ? m2.lv : null); }
      if(!(m5.lv && c5)){ if(!m5.lv && !c5) why.both++; else if(!m5.lv) why.maj++; else why.cloud++; }
      // (b) Mahdollisuus-lukujen mediaani
      out('b4', nowRule(a.models, 'median').lv); out('b5', nowRule({...a.models, gfs: vg}, 'median').lv);
    } }
  cal.sort((x, y) => x - y);
  const row = (nm, L) => { const c = k => L.filter(x => x.k === k), dr = c('drop'), kept = L.filter(x => x.k !== 'drop');
    return `| ${nm} | ${pct(c('same').length, n)} | ${pct(c('down').length, n)} | ${dr.length} (${pct(dr.length, n)}) | ${pct(dr.filter(x => x.mc > 60).length, dr.length)} | ${pct(kept.filter(x => x.mc > 60).length, kept.length)} |`; };
  out.push('### D. Mediaanisäännön kaksi tulkintaa (lokin Nyt-hälytykset)', '',
    `Nyt-hälytyksiä, joissa lokissa vähintään 2 mallia: ${n} (yhden mallin hälytykset ${one} jätetty pois: ne eivät lähde enää, päätös 118). Niistä ${over60} (${pct(over60, n)}) lähti, kun lokin pilvisyysmediaani oli yli 60 %.`, '',
    '| Sääntö | Sama luokka | Luokka laskee | Jää pois | Poistuvista: pilvisyysmediaani yli 60 % | Jäljelle jäävistä: yli 60 % |', '|---|---|---|---|---|---|',
    row('(a) nykyinen sääntö + pilvimediaani ≤ 61,25 %, ilman GFS:ää', V.a4), row('(a) sama, GFS mukana (kaava viidellä mallilla)', V.a5), row('(a) sama, GFS mukana, viidellä mallilla riittää 2', V.a5two),
    row('(b) Mahdollisuus-lukujen mediaani, ilman GFS:ää', V.b4), row('(b) sama, GFS mukana', V.b5), '',
    `(a) GFS mukana, poistumisen syy: vain mallisääntö (3 viidestä) ${why.maj}, vain pilvimediaani ${why.cloud}, molemmat ${why.both}.`,
    `Mallikohtaisen pilvisyyden arvio (vain rivi "(a) GFS mukana"): arvioitu mediaani poikkesi lokin mediaanista ennen siirtoa keskimäärin ${(cal.reduce((x, y) => x + y, 0) / cal.length).toFixed(1)}, mediaani ${cal[cal.length >> 1].toFixed(1)}, 90 % alle ${cal[Math.floor(cal.length * .9)].toFixed(1)} prosenttiyksikköä.`, '');
  // Seurantaruudut: tarkat mallikohtaiset arvot lokissa
  const W = {n: 0, cur: 0, a4: 0, a5: 0, b4: 0, b5: 0, a4o: 0, a5o: 0, b4o: 0, b5o: 0, curo: 0};
  for(const r of rows){ const g = gridFor(r.run), t = new Date(r.run);
    for(const [key, w] of Object.entries(r.diag.watch || {})){
      if(!w.dark || w.ovation == null) continue;
      const cell = cells.get(key) || C.alertCell((+key.split('_')[0] + .5) * C.ALERT_CELL.dLat - 90, (+key.split('_')[1] + .5) * C.ALERT_CELL.dLon - 180);
      const cl = cloudAt(g, cell, t); if(cl == null) continue;
      const vg = visOf(w.ovation, cl, w.df), c4 = F.cloudMedianRule(C, w.cloud, cfg.goodMin), c5 = F.cloudMedianRule(C, {...w.cloud, gfs: cl}, cfg.goodMin);
      const o = c4.value > 60;
      W.n++;
      const hit = (k, yes) => { if(yes){ W[k]++; if(o) W[k + 'o']++; } };
      hit('cur', !!nowRule(w.vis, 'ceil').lv);
      hit('a4', !!nowRule(w.vis, 'ceil').lv && c4.ok); hit('a5', !!nowRule({...w.vis, gfs: vg}, 'ceil').lv && c5.ok);
      hit('b4', !!nowRule(w.vis, 'median').lv); hit('b5', !!nowRule({...w.vis, gfs: vg}, 'median').lv);
    } }
  out.push(`Seurantaruudut (${W.n} pimeää ruutuajoa, mallikohtaiset arvot tarkkoja), Nyt-ehto täyttyy / niistä pilvisyysmediaani (4 mallia) yli 60 %:`, '',
    '| Nykyinen sääntö | (a) ilman GFS:ää | (a) GFS mukana | (b) ilman GFS:ää | (b) GFS mukana |', '|---|---|---|---|---|',
    `| ${W.cur} / ${W.curo} | ${W.a4} / ${W.a4o} | ${W.a5} / ${W.a5o} | ${W.b4} / ${W.b4o} | ${W.b5} / ${W.b5o} |`, '');
}
console.log(out.join('\n'));
