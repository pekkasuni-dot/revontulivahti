/* ══════════════════════════════════════════════════════════════
   AURORA-CORE (2026-10): sovelluksen ja hälytysten YHTEISET laskentafunktiot
   ──────────────────────────────────────────────────────────────
   Puhtaat funktiot ilman sovelluksen tilaa (state) ja DOMia: auringon ja
   kuun asema, pimeys, geomagneettinen leveys, OVATION-arvo, pilvihilan
   näytteistys (bikubinen Catmull-Rom, sama kuin kartan varjostin),
   näkyvyysindeksi, Bz-trendi ja "Tulossa"-vihje, Kp nyt / Kp-jaksot ja
   Tänä yönä -laskenta. Siirretty index.html:stä SELLAISENAAN (vain tila
   argumenteiksi) -> sama koodi selaimessa, GitHub Actionsissa (Node) ja
   myöhemmin Cloudflare Workerissa. ÄLÄ kopioi kaavoja muualle: muutos
   tähän tiedostoon muuttaa sekä sovelluksen että hälytykset.
   Lataus: selain <script src="aurora-core.js"> (globalThis.AuroraCore),
   Node require()/import (module.exports). Ei riippuvuuksia.
   ══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';
const clamp = (v,a,b)=>Math.min(b,Math.max(a,v));

/* ── Säätövakiot (sovellus lukee nämä: NIGHT, SPACE_WX, KP_RT) ── */
// Pimeyden raja = sama kuin näkyvyysindeksin darknessFactor(): aurinko
// alle -6° -> pimeyskerroin > 0.
const SUN_DARK_DEG = -6;
// Kp:stä johdettu revontuliarvio (tulevaisuuden tunnit, Tänä yönä).
// Ovaalin ekvaattorinpuoleinen raja GEOMAGNEETTISENA leveysasteena:
// boundary = boundary0 - perKp × Kp (NOAA SWPC:n Kp-taulukko: Kp0 ≈ 66,5°
// … Kp9 ≈ 48°). Arvio % = base + (maglat - boundary) × perDeg, rajattu
// 0..max. Luokat: alle goodMin heikko, alle greatMin hyvä, muuten erinomainen.
const KP_VIS = {boundary0: 66.5, perKp: 2.05, base: 45, perDeg: 12, max: 100, goodMin: 30, greatMin: 60};
/* Näkyvyys-%:n sanaluokat (päätös 34, 7.11.2026, käyttäjän päätös): Heikko 0–14 %, Kohtalainen 15–39 %, Hyvä >= 40 %.
   YKSI vakioryhmä: Nyt-tulkintalause, Revontulet-kortti (OVATION-%), vihreä korostus, Tänä yönä / 7 vrk "Paras aika/yö"
   ja hälytysten raja (alerts/fcm-alerts.js) lukevat nämä. KP_VIS-luokat (yllä) ovat erillinen mittari. Ei "Erinomainen"-luokkaa. */
const VIS_CLASSES = {mid: 15, good: 40};
function visClass(p){
  if(p == null || !Number.isFinite(p)) return null;
  return p >= VIS_CLASSES.good ? 'good' : p >= VIS_CLASSES.mid ? 'mid' : 'weak';
}
/* Pilvisyyden läpäisykerroin (päätös 34): tulomalli säilyy, mutta 0–30 % vaikuttaa vähän ja vaikutus jyrkkenee
   yli 80 %:ssa. Paloittain lineaarinen [pilvisyys %, kerroin]; LÄHTÖARVOT, tarkennetaan Dev-testin palautteella. */
const CLOUD_TRANSMIT = [[0, 1], [30, 0.9], [80, 0.1], [90, 0.02], [100, 0]];
function cloudTransmit(pct){
  if(pct == null || !Number.isFinite(pct)) return null;
  const T = CLOUD_TRANSMIT, x = clamp(pct, T[0][0], T[T.length - 1][0]);
  for(let i = 1; i < T.length; i++) if(x <= T[i][0]){
    const [x0, y0] = T[i - 1], [x1, y1] = T[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return T[T.length - 1][1];
}
/* Kp-kyllästyminen (päätös 34): Kp:n vaikutus päättyy, kun revontulivyöhykkeen reuna (kpVisibility: boundary0 −
   perKp × Kp) on edennyt paikan geomagneettisen leveysasteen yli marginaalin verran. Marginaali johdetaan referenssistä
   (Kp 3,0 Rovaniemen kohdalla 66,5° N 25,7° E) eikä kiinteästä taulukosta: Kp_sat(mlat) = kpRequired(mlat) + marginaali /
   perKp. Tulos: etelämpänä raja korkeampi, pohjoisempana matalampi; näkyvyysarvio enintään base + perDeg × marginaali
   (~84 %). Voimakkuus (Kp) näytetään erikseen. EI kalibrointia (Tänä yönä -kalibrointi ennen kauppaversiota). */
const KP_SAT = {refLat: 66.5, refLon: 25.7, refKp: 3.0};
function kpSatMargin(){ return magLat(KP_SAT.refLat, KP_SAT.refLon) - (KP_VIS.boundary0 - KP_VIS.perKp * KP_SAT.refKp); }
function kpSaturation(mlat){ return (KP_VIS.boundary0 - mlat + kpSatMargin()) / KP_VIS.perKp; }
const NIGHT_CFG = {
  darkDeg: SUN_DARK_DEG,   // pimeyden raja = sama kuin näkyvyysindeksissä
  maxHours: 16,            // pisin näytettävä jakso (napapiirin kaamos)
  goodMin: VIS_CLASSES.good,   // "Hyvä" (päätös 34): Paras aika/yö -korostus = VIS_CLASSES.good
  moonHorizon: 0.125,      // kuun geosentrinen korkeus nousu-/laskuhetkellä (°)
};
const BZ = {
  staleMin: 15,              // tätä vanhempi mittaus = "ei tuoretta dataa"
  smoothMin: 10,             // Bz:n liukuvan keskiarvon ikkuna (min)
  maxGapMin: 15,             // tätä pidempi katko katkaisee "etelään"-jakson
  // Tulossa-vihjeen rajat (hint) POISTETTU 2026-11-15: vihje poistui sovelluksesta 11.11., hälytyksen Bz-ehdolla on omat
  // rajansa (alerts/fcm-alerts.js FCM_ALERT_CFG.coming, päätös 52).
};
const KP_RT = {
  staleMin: 20,      // vanhempi viimeisin minuuttiarvo -> ei reaaliaikaista arviota
  carryMin: 90,      // jakson alussa näin kauan nyt-arvo = max(edellinen jakso, uusin minuuttiarvio); 60 -> 90 min 2.12.2026
                     // (1.0.1): NOAA:n minuuttiarvio on jakson alussa vielä liian matala 60 min kohdalla. Ei koko jaksoa (Kp:n lasku ei saa viivästyä).
};
// NOAA:n aurinkotuulitiedostojen kentät (uusi rtsw-nimi ensin, vanha varalla).
const SW_FIELDS = {
  mag:  {bz:['bz_gsm','bz_gse'], bt:['bt']},
  wind: {speed:['proton_speed','speed'], density:['proton_density','density']},
};

/* ── astronomia ja geomagnetismi ── */
/* ── astronomia: auringon korkeus ────────────────────────────── */
function sunAltitude(date, lat, lon){
  const rad=Math.PI/180;
  const d = (date/86400000) - 10957.5;           // days since J2000
  const g = rad*(357.529 + 0.98560028*d);        // mean anomaly
  const q = 280.459 + 0.98564736*d;              // mean longitude
  const L = rad*(q + 1.915*Math.sin(g) + 0.020*Math.sin(2*g)); // ecliptic lon
  const e = rad*(23.439 - 0.00000036*d);         // obliquity
  const RA = Math.atan2(Math.cos(e)*Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e)*Math.sin(L));
  const GMST = (18.697374558 + 24.06570982441908*d) % 24;
  const LST = rad*((GMST*15 + lon) % 360);
  const H = LST - RA;                            // hour angle
  const alt = Math.asin(Math.sin(rad*lat)*Math.sin(dec)
            + Math.cos(rad*lat)*Math.cos(dec)*Math.cos(H));
  return alt/rad;                                // degrees
}

/* ── geomagneettinen leveysaste (dipoliapproksimaatio) ───────── */
function magLat(lat,lon){
  const rad=Math.PI/180;
  const latP=80.7*rad, lonP=-72.7*rad;
  const la=lat*rad, lo=lon*rad;
  return Math.asin(Math.sin(la)*Math.sin(latP)
       + Math.cos(la)*Math.cos(latP)*Math.cos(lo-lonP))/rad;
}

function darknessFactor(altDeg){
  // aurinko yli -6° → liian valoisaa; alle -12° → täysi pimeys
  if(altDeg >= -6) return 0;
  if(altDeg <= -12) return 1;
  return (-6 - altDeg)/6;
}

// Pimeä jakso (aurinko alle SUN_DARK_DEG) nykyhetkestä eteenpäin:
// {now:true|false, from, to} tai {none:true} (ei pimeää 36 h sisällä) tai
// {all:true} (pimeää koko tarkastelujakson). Haku 10 min askelin, rajat
// tarkennetaan puolitushaulla minuutin tarkkuuteen.
function darkPeriod(lat, lon, now){
  const isDark = t => sunAltitude(new Date(t), lat, lon) < SUN_DARK_DEG;
  const STEP = 10*60e3, H = 36*3600e3, t0 = now.getTime();
  // a ja b eri tilassa (kumpi tahansa järjestys) -> raja sekunnin tarkkuudella,
  // pyöristettynä lähimpään minuuttiin. Ennen (minuutin puolitus) tulos riippui
  // hakuruudukosta eli kutsuhetkestä -> sama raja näkyi eri kohdissa minuutin
  // erolla (18.42 / 18.43, 2. kierros kohta 7).
  const edge = (a, b) => {
    const da = isDark(a);
    while(Math.abs(b - a) > 1e3){ const m = (a + b) / 2; if(isDark(m) === da) a = m; else b = m; }
    return new Date(Math.round(Math.max(a, b) / 60e3) * 60e3);
  };
  const scan = (from, dir, want) => {   // ensimmäinen hetki jossa tila = want
    for(let k = 1; k * STEP <= H; k++){
      const tt = from + dir * k * STEP;
      if(isDark(tt) === want) return edge(from + dir * (k-1) * STEP, tt);
    }
    return null;
  };
  if(isDark(t0)){
    const to = scan(t0, 1, false), from = scan(t0, -1, false);
    if(!to) return {all:true};
    return {now:true, from, to};
  }
  const from = scan(t0, 1, true);
  if(!from) return {none:true};
  const to = scan(from.getTime(), 1, false);
  return {now:false, from, to};
}

function kpVisibility(kp, mlat){
  const k = KP_VIS, boundary = k.boundary0 - k.perKp*Math.min(kp, kpSaturation(mlat));   // kyllästyminen (päätös 34)
  const p = clamp(k.base + (mlat - boundary)*k.perDeg, 0, k.max);
  return {p, cls: p >= k.greatMin ? 'great' : p >= k.goodMin ? 'good' : 'weak'};
}

// Paikan Kp-raja: Kp, jolla revontulivyöhykkeen reuna (kpVisibility:n
// boundary, jossa arvio = base 45 %) ulottuu paikan geomagneettiselle
// leveysasteelle. Sama muunnos kuin Tänä yönä -välilehdellä (käänteinen).
// Negatiivinen = paikka on vyöhykkeellä jo Kp 0:lla.
function kpRequired(mlat){
  const k = KP_VIS;
  return (k.boundary0 - mlat) / k.perKp;
}

// OVATION-arvo pisteessä bilineaarisesti (solun keskipiste kokonaisluvussa:
// lon 0..359, lat -90..90). Pituusaste kiertää (359 -> 0), leveysaste
// rajataan hilaan. Sama funktio ruudukon näytteistykseen ja lippuun.
function ovationBilinear(g, lat, lon){
  const fx = ((lon % 360) + 360) % 360, ix = Math.floor(fx), tx = fx - ix;
  const fy = clamp(lat + 90, 0, 180), iy = Math.min(Math.floor(fy), 179), ty = fy - iy;
  const x0 = ix % 360, x1 = (ix + 1) % 360, r0 = iy*360, r1 = (iy+1)*360;
  return (g[r0+x0]*(1-tx) + g[r0+x1]*tx)*(1-ty) + (g[r1+x0]*(1-tx) + g[r1+x1]*tx)*ty;
}

/* ── indeksin laskenta ───────────────────────────────────────── */
// Catmull-Rom-kaava (4 pistetta, p0..p3, t=0..1 valilla p1->p2) - SAMA
// kaava jota kartan shader kayttaa (ks. cwgFragSource():n catromWeights()-funktio).
// Palauttaa TARKALLEEN p1:n kun t=0 ja p2:n kun t=1 (Catmull-Romin
// maaritelma), EI koskaan p0/p3:aa tarkalleen - talla on merkitysta
// hilan reunaindeksoinnille alla, ks. kommentti.
function catmullRom(p0,p1,p2,p3,t){
  const t2=t*t, t3=t2*t;
  return 0.5*((2*p1) + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t2 + (-p0+3*p1-3*p2+p3)*t3);
}

// Yleinen aika->liukuindeksi-haku mielle tahansa (nouseva, Date[]) -taulukolle.
// cloudGrid ja windGrid kayttavat samaa logiikkaa, kumpikin omalla times-taulukollaan.
function timeFloatInArray(ts, date){
  const t = date.getTime();
  if(t <= ts[0].getTime()) return 0;
  if(t >= ts[ts.length-1].getTime()) return ts.length - 1.0001;
  let lo = 0, hi = ts.length - 1;
  while(hi - lo > 1){ const mid = (lo+hi)>>1; if(t >= ts[mid].getTime()) lo=mid; else hi=mid; }
  return lo + Math.min((t - ts[lo].getTime()) / (ts[lo+1].getTime() - ts[lo].getTime()), 0.9999);
}

// Palauttaa {idx, data}-objektin halutulle aika-askeleelle - jos tarkkaa
// askelta ei ole viela ladattu (laiska hila), etsii LAHIMMAN jo ladatun
// askeleen molempiin suuntiin (nain ruutu ei jaa tyhjaksi/mustaksi latauksen
// ajaksi, vaan nayttaa hetken verran hieman vanhempaa/uudempaa dataa).
// Palauttaa null jos YHTAAN askelta ei ole viela ladattu lainkaan.
function resolveStep(g, idx){
  if(!g || !g.steps) return null;
  if(g.steps.has(idx)) return {idx, data:g.steps.get(idx)};
  for(let d=1; d<g.times.length; d++){
    if(idx-d>=0 && g.steps.has(idx-d)) return {idx:idx-d, data:g.steps.get(idx-d)};
    if(idx+d<g.times.length && g.steps.has(idx+d)) return {idx:idx+d, data:g.steps.get(idx+d)};
  }
  return null;
}

// Askelten muisti (vaihe 4, 23.11.2026, Julkaisutarkistus 2 kohta 2.16): PNG-kentät tallennetaan TAVUINA (Uint8Array,
// 1 tavu/piste, ennen Float32Array 4 tavua) ja luetaan hakutaulusta. Tavu = PNG:n arvo sellaisenaan (0..100 = %, 255 =
// ei dataa, kun metassa missing), joten tieto ei muutu. Hakutaulun alkiot ovat Float32-arvoja -> fieldAt antaa BITILLEEN
// saman luvun kuin entinen Float32Array (tests/field-bytes.test.mjs): pilvisyys, näkyvyys- ja mahdollisuus-% ennallaan.
// Taulukko kantaa hakutaulunsa (arr.lut); Float32Array (JSON-askeleet, hälytysajo) luetaan kuten ennen.
const FIELD_LUT = (() => {
  const cloud = new Float32Array(256), fog = new Float32Array(256);
  for(let v = 0; v < 256; v++){
    const u = Math.fround(Math.min(v, 100) / 100);
    cloud[v] = v === 255 ? NaN : u;   // 255 = ei dataa (vain missing-metalla; muuten decode rajaa 100:aan)
    fog[v] = 1 - Math.min(1, Math.max(0, u));   // sumu: tiheys 1 - näkyvyys/5 km (kuten ensureFogStepLoaded ennen)
  }
  return {cloud, fog};
})();
// PNG-tavut (harmaa) -> tallennettava kenttä. missing (meta): arvo > 100 = ei dataa (255); muuten yli 100 -> 100.
function fieldFromGray(gray, missing, kind = 'cloud'){
  const out = gray.length != null && gray.BYTES_PER_ELEMENT === 1 ? gray : new Uint8Array(gray);
  for(let i = 0; i < out.length; i++){ const v = out[i]; if(v > 100) out[i] = missing != null && kind === 'cloud' ? 255 : 100; }
  return fieldTag(out, kind);
}
function fieldTag(bytes, kind = 'cloud'){ bytes.lut = FIELD_LUT[kind]; return bytes; }
function fieldAt(arr, i){ const L = arr.lut; return L ? L[arr[i]] : arr[i]; }
// Muuntaa 0..100-%-taulukon 0..1-Float32Array:ksi (null/puuttuva -> 0)
function toUnitFloat32(arr, n){
  const out = new Float32Array(n);
  if(Array.isArray(arr)) for(let i=0;i<n;i++) out[i] = (arr[i]||0)/100;
  return out;
}

// Näytteistää yhden kentän (vals/valsLow/valsMid/valsHigh) state.cloudGrid:stä
// samalla interpoloinnilla (aika + bikubinen Catmull-Rom paikka) kuin
// kartan pilvitaso piirtää — käytetään KAIKKIIN pilvisyysnäyttöihin, jotta
// luku täsmää aina sen kohdalla näkyvän läpinäkyvyyden kanssa ja kaikki
// mallit toimivat samalla koodilla (ks. CLOUD_MODELS).
//
// HUOM (korjattu todellinen bugi, löytyi Python-simulaatiolla ennen
// koodiin kirjoittamista): hilaindeksin YLÄRAJA on nyt TARKALLEEN
// `nlat-1`/`nlon-1` (ei `nlat-2.0001` kuten bilineaarisessa versiossa) -
// Catmull-Rom palauttaa tarkan arvon VAIN t=0 (p1) tai t=1 (p2) -kohdassa,
// EI KOSKAAN p0/p3:ssa. Jos hilan VIIMEINEN rivi/sarake pyritään
// tavoittamaan p3:na (kuten `nlat-2.0001`-rajoitus olisi tehnyt), tulos
// EI tasmaa raakadataan edes likimain (jopa >0,9 virhe havaittu
// simulaatiossa) - rajan pitaa sen sijaan sallia hilaindeksin kasvaa
// tasan `nlat-1`:een, jolloin viimeinen rivi/sarake tavoitetaan p1:na
// (rf=0) ja tasmaa AINA tarkalleen. Reunan ULKOPUOLISET "haamu"-pisteet
// (p0 ennen ensimmaista, p3 viimeisen jalkeen) leikataan erikseen
// kelvollisiin taulukkoindekseihin (clamp-to-edge -reunaehto, vakiintunut
// tapa Catmull-Rom-splineille datan reunalla).
// Hilan geometria (2026-10-23, periaate kaikille malleille ja tasoille): arvo
// k on PISTEESSÄ lat0 + k*dlat, lon0 + k*dlon (ei ruudun kulmassa), ja
// lat0..lat1 / lon0..lon1 ovat ensimmäinen ja viimeinen piste = datan rajat.
// Väli lasketaan rajoista ja pistemäärästä, ei metan pyöristetystä dlat-
// kentästä -> JS-näytteistys (dlat) ja pilvivarjostin (lat0..lat1, texSize-1)
// käyttävät täsmälleen samaa hilaa. Hakuskriptit harventavat samalla
// periaatteella (scripts/grid_resample.py).
function gridGeom(d){
  const step = (a, b, n, fb) => n > 1 ? (b - a) / (n - 1) : fb;
  return {lat0: d.lat0, lat1: d.lat1, lon0: d.lon0, lon1: d.lon1, nlat: d.nlat, nlon: d.nlon,
    dlat: step(d.lat0, d.lat1, d.nlat, d.dlat), dlon: step(d.lon0, d.lon1, d.nlon, d.dlon)};
}
// Kattaako valitun mallin pilvihila pisteen (2026-10-22, tiukka linja): vain
// mallin oma alue, EI varamallia. Alueen ulkopuolella pilvisyys ja näkyvyys
// ovat "ei dataa" (null) kaikkialla (lippu, alapalkki, Nyt, Tänä yönä, 7 vrk).
function cloudCovers(g, lat, lon){
  return !!g && lon >= g.lon0 && lon <= g.lon1 && lat >= g.lat0 && lat <= g.lat1;
}
function sampleGridField(g, getStep, field, lat, lon, date){
  if(!g) return null;
  if(!cloudCovers(g, lat, lon)) return null;
  const tf = timeFloatInArray(g.times, date);
  const ti0 = Math.floor(tf), ti1 = Math.min(ti0+1, g.times.length-1), ta = tf-ti0;
  // Sovelluksessa getStep käynnistää laiskan hilan taustalatauksen ja
  // palauttaa sillä välin lähimmän jo ladatun askeleen (resolveStep).
  const s0 = getStep(ti0), s1 = getStep(ti1);
  if(!s0 || !s1) return null;
  const arr0 = s0.data[field], arr1 = s1.data[field];
  if(!arr0 || !arr1) return null;   // esim. valsLow puuttuu kun hasLayers=false
  const fr = clamp((lat-g.lat0)/g.dlat, 0, g.nlat-1);
  const fc = clamp((lon-g.lon0)/g.dlon, 0, g.nlon-1);
  const row0 = Math.floor(fr), rf = fr-row0;
  const col0 = Math.floor(fc), cf = fc-col0;
  const clampIdx = (v,max)=> v<0 ? 0 : (v>max ? max : v);
  const rows = [row0-1,row0,row0+1,row0+2].map(r=>clampIdx(r,g.nlat-1));
  const cols = [col0-1,col0,col0+1,col0+2].map(c=>clampIdx(c,g.nlon-1));
  const sampleAt = (arr)=>{
    const L = arr.lut, at = L ? k => L[arr[k]] : k => arr[k];   // tavut + hakutaulu (vaihe 4) tai Float32Array
    const rowVals = rows.map(r=>{
      const base = r*g.nlon;
      return catmullRom(at(base+cols[0]), at(base+cols[1]), at(base+cols[2]), at(base+cols[3]), cf);
    });
    return clamp(catmullRom(rowVals[0],rowVals[1],rowVals[2],rowVals[3],rf), 0, 1);
  };
  return sampleAt(arr0)*(1-ta) + sampleAt(arr1)*ta;   // 0..1
}

// Näkyvyys-ympyrän (idx) korkeuspainotettu pilvikerroin (0..1).
// HUOM (2026-10, käyttäjän pyyntö): EI enää käytetä "Pilvetön taivas"
// -laatikkoon (fCloud) - se näyttää nyt täsmälleen 100-lipun pilvisyys%,
// ks. update(). Tämä funktio vaikuttaa VAIN Näkyvyys-ympyrään.
// AINA kokonaispilvisyydestä kaikilla malleilla (käyttäjän päätös 2026-10-24):
// pilvikerrokset (HARMONIE, ICON-EU) ovat VAIN kartalla näytettäväksi, eivät
// vaikuta näkyvyysprosenttiin. Sama kaava sovelluksessa ja hälytyksissä.
function cloudVisibilityFactor(g, getStep, lat, lon, date){
  if(!g) return null;
  const total = sampleGridField(g, getStep, 'vals', lat, lon, date);
  return total==null ? null : cloudTransmit(total * 100);   // päätös 34: läpäisykäyrä (ennen 1 - pilvisyys)
}

// Pilvet tunnille TÄSMÄLLEEN ladatuista askelista. undefined = latautuu,
// null = ei dataa (mallin alueen tai ennusteen ulkopuolella).
function hourCloud(g, getStep, has, lat, lon, date){
  if(!g) return undefined;
  if(!cloudCovers(g, lat, lon)) return null;
  if(date < g.times[0] || date > g.times[g.times.length-1]) return null;
  const tf = timeFloatInArray(g.times, date), i0 = Math.floor(tf), i1 = Math.min(i0+1, g.times.length-1);
  const h0 = has(i0), h1 = has(i1);   // molemmat kysytään (sovellus käynnistää molempien latauksen)
  if(!h0 || !h1) return undefined;
  const v = sampleGridField(g, getStep, 'vals', lat, lon, date), f = cloudVisibilityFactor(g, getStep, lat, lon, date);
  const pct = v == null ? null : Math.round(v*100);
  return pct == null || f == null ? null : {pct, factor: f};
}

// ECMWF 7 vrk -ruudun (e7d) pilvisyys-% -> sama {pct, factor} kuin mallin askeleesta (hourCloud): kerroin AINA
// cloudTransmit-käyrältä (päätös 34). 1.0.1 (2.12.2026): 7 vrk -ruuduissa oli vielä vanha 1 - pilvisyys.
function tileCloud(pct){
  if(pct == null || !Number.isFinite(pct)) return null;
  return {pct: Math.round(pct), factor: cloudTransmit(pct)};
}

// Kuten hourCloud, mutta puuttuva hilapiste (NaN; meteorologien ennusteen vinon
// malli-alueen kulmat, 2026-10-26/27) interpoloinnin naapurustossa -> null (ei dataa).
// Sovellus käyttää tätä kaikille malleille (ilman NaN:ia sama kuin hourCloud).
function editedHourCloud(g, getStep, has, lat, lon, date){
  const r = hourCloud(g, getStep, has, lat, lon, date);
  return r && !(Number.isFinite(r.pct) && Number.isFinite(r.factor)) ? null : r;
}

// Pelkkä pilvisyys-% tunnille (Guide, mallien mediaani): sama tulos kuin editedHourCloud(...).pct, mutta yksi näytteistys
// kahden sijaan. undefined = latautuu, null = ei dataa.
function hourCloudPct(g, getStep, has, lat, lon, date){
  if(!g) return undefined;
  if(!cloudCovers(g, lat, lon)) return null;
  if(date < g.times[0] || date > g.times[g.times.length-1]) return null;
  const tf = timeFloatInArray(g.times, date), i0 = Math.floor(tf), i1 = Math.min(i0+1, g.times.length-1);
  const h0 = has(i0), h1 = has(i1);
  if(!h0 || !h1) return undefined;
  const v = sampleGridField(g, getStep, 'vals', lat, lon, date);
  return v == null || !Number.isFinite(v) ? null : Math.round(v*100);
}

/* ── Kuu (matalan tarkkuuden kaavat, Meeus / Astronomical Almanac) ── */
function moonPos(date, lat, lon){
  const rad = Math.PI/180, d = date/86400000 - 10957.5;
  const L = rad*(218.316 + 13.176396*d), M = rad*(134.963 + 13.064993*d), F = rad*(93.272 + 13.229350*d);
  const l = L + rad*6.289*Math.sin(M), b = rad*5.128*Math.sin(F), e = rad*23.4397;
  const ra = Math.atan2(Math.sin(l)*Math.cos(e) - Math.tan(b)*Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b)*Math.cos(e) + Math.cos(b)*Math.sin(e)*Math.sin(l));
  const H = rad*(280.16 + 360.9856235*d + lon) - ra;
  const alt = Math.asin(Math.sin(rad*lat)*Math.sin(dec) + Math.cos(rad*lat)*Math.cos(dec)*Math.cos(H));
  // Valaistu osuus auringon ja kuun ekliptisten pituuksien erosta.
  const g = rad*(357.529 + 0.98560028*d), q = 280.459 + 0.98564736*d;
  const Ls = q + 1.915*Math.sin(g) + 0.020*Math.sin(2*g);
  const dl = ((l/rad - Ls) % 360 + 360) % 360;
  const elong = Math.acos(Math.cos(b)*Math.cos(dl*rad));
  return {alt: alt/rad, illum: (1 - Math.cos(elong))/2, waxing: dl < 180};
}

// Nousu ja lasku aikavälillä [a, b] (10 min haku + puolitus minuuttiin).
// events = kaikki tapahtumat aikajärjestyksessä [{type:'rise'|'set', t}] (näyttö,
// 2026-10-27); rise/set = ensimmäinen kumpaakin. Tarkistettu PyEphemillä
// (tests/aurora-core.test.mjs, virhe alle 3 min).
function moonEvents(lat, lon, a, b){
  const up = t => moonPos(new Date(t), lat, lon).alt > NIGHT_CFG.moonHorizon;
  const STEP = 10*60e3, out = {rise:null, set:null, events:[]};
  let prev = up(a.getTime());
  for(let t = a.getTime() + STEP; t <= b.getTime(); t += STEP){
    const cur = up(t);
    if(cur !== prev){
      let lo = t - STEP, hi = t;
      while(hi - lo > 60e3){ const m = (lo + hi)/2; if(up(m) === prev) lo = m; else hi = m; }
      out.events.push({type: cur ? 'rise' : 'set', t: new Date(hi)});
      if(cur && !out.rise) out.rise = new Date(hi);
      if(!cur && !out.set) out.set = new Date(hi);
    }
    prev = cur;
  }
  out.upAll = !out.rise && !out.set && up(a.getTime());
  return out;
}

// Päätös 102 (29.11.2026): kuun vaihekuvakkeen valaistu osa SVG-polkuna (keskipiste 0,0, säde r) valaistun osuuden
// (0..1) mukaan, pohjoisen pallonpuoliskon näkymä: kasvavassa valaistu oikealla, vähenevässä vasemmalla.
// Pieni osuus = kapea sirppi, 0,5 = puolikas, ~1 = täysi. Palauttaa '' (uusikuu), 'full' tai polun.
function moonLitPath(illum, waxing, r = 7){
  const k = Math.min(1, Math.max(0, +illum || 0));
  if(k < 0.005) return '';
  if(k > 0.995) return 'full';
  const rx = Math.abs(1 - 2*k) * r, f = v => +v.toFixed(3);
  // Ulkokaari valaistulla puolella ylhäältä alas, takaisin ylös terminaattoria (ellipsin puolikas) pitkin.
  const outer = waxing ? 1 : 0, term = (k < 0.5) === waxing ? 0 : 1;
  return 'M0,' + f(-r) + 'A' + f(r) + ',' + f(r) + ' 0 0 ' + outer + ' 0,' + f(r)
    + 'A' + f(rx) + ',' + f(r) + ' 0 0 ' + term + ' 0,' + f(-r) + 'Z';
}
// Päätös 102: kuun nousu ja lasku yön "vuorokautena" = 12 h molemmin puolin yön keskikohtaa (keskipäivästä keskipäivään).
// {rise, set} (ensimmäiset) tai null, jos kuu ei nouse / laske sinä aikana.
function moonDay(lat, lon, start, end){
  const mid = (start.getTime() + end.getTime()) / 2, H = 3600e3;
  const ev = moonEvents(lat, lon, new Date(mid - 12*H), new Date(mid + 12*H));
  return {rise: ev.rise, set: ev.set, upAll: ev.upAll};
}

// Paras aika (2026-10, käyttäjän päätös, 5. kierros): yön SUURIN näkyvyys ja
// tunti molemmin puolin - ei kynnystä. Jos sama huippuarvo toistuu, kaikki
// huiput +-1 h (vierekkäiset/päällekkäiset yhdistetään). Rajataan yön
// tuntien sisään. Näkyvyys 0 % koko yön (tai ei dataa) -> null.
// good = huippu >= NIGHT.goodMin (vihreä korostus; muuten neutraali).
// Palauttaa {idx: korostetut tunnit, peaks, max, good, runs: [{from, to}]}.
function nightBest(hours){
  const vals = hours.map(h => h.chance).filter(v => v != null);
  if(!vals.length) return null;
  const max = Math.max(...vals);
  if(max <= 0) return null;
  const H = 3600e3, t0 = hours[0].t.getTime(), t1 = hours[hours.length - 1].t.getTime(), peaks = [], runs = [];
  hours.forEach((h, i) => { if(h.chance === max) peaks.push(i); });
  for(const i of peaks){
    const a = Math.max(t0, hours[i].t.getTime() - H), b = Math.min(t1, hours[i].t.getTime() + H), r = runs[runs.length - 1];
    if(r && a <= r.to.getTime()) r.to = new Date(Math.max(b, r.to.getTime()));
    else runs.push({from: new Date(a), to: new Date(b)});
  }
  const idx = [];
  hours.forEach((h, i) => { if(runs.some(r => h.t >= r.from && h.t <= r.to)) idx.push(i); });
  return {idx, peaks, max, good: max >= NIGHT_CFG.goodMin, runs};
}

function computeNight(lat, lon, now, src){
  const {cloudAt: nightCloud, kpBlockAt} = src;   // datalähteet: sovellus (state) tai hälytysajo
  const p = darkPeriod(lat, lon, now);
  if(p.none) return {kind:'nodark'};
  const H = 3600e3, start = p.now || p.all ? now : p.from;
  let end = p.to && !p.all ? p.to : new Date(start.getTime() + NIGHT_CFG.maxHours*H);
  end = new Date(Math.min(end.getTime(), start.getTime() + NIGHT_CFG.maxHours*H));
  const mlat = magLat(lat, lon), hours = [];
  for(let t = Math.floor(start.getTime()/H)*H; t < end.getTime(); t += H){
    const at = new Date(Math.max(t, start.getTime()));
    const cloud = nightCloud(lat, lon, at);
    const blk = kpBlockAt(at);
    const aur = blk ? {...kpVisibility(blk.kp, mlat), kp: blk.kp, block: blk.t.getTime()} : null;
    const dark = darknessFactor(sunAltitude(at, lat, lon));
    const chance = (cloud && aur) ? visibilityIndex(aur.p, cloud.factor, dark) : null;
    hours.push({t: new Date(t), at, cloud, aur, dark, chance, moon: moonPos(at, lat, lon).alt});
  }
  const loading = hours.some(h => h.cloud === undefined);
  const best = nightBest(hours);
  const mm = moonPos(new Date((start.getTime() + end.getTime())/2), lat, lon);
  return {kind:'ok', p, start, end, startsNow: !!(p.now || p.all), hours, best, loading,
          moon: {...mm, ev: moonEvents(lat, lon, start, end), day: moonDay(lat, lon, start, end)}};
}

const swNum = v => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) && n > -9990 ? n : null; };
// Aikaleima: ISO-merkkijono (ilman vyöhykettä = UTC) tai luku (s / ms).
function swTime(v){
  if(typeof v === 'number') return new Date(v > 1e11 ? v : v * 1000);
  if(typeof v !== 'string') return null;
  const s = v.trim().replace(' ', 'T');
  const d = new Date(s + (/Z|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
  return isNaN(d) ? null : d;
}

// Rivit -> [{t, ...kentät}] nousevassa aikajärjestyksessä. Olio-muodossa
// valitaan aktiivinen satelliitti (active:true), jos merkintä on mukana.
function swRows(data, fields){
  if(!Array.isArray(data) || !data.length) return [];
  let rows;
  if(Array.isArray(data[0])){
    const h = data[0].map(x => String(x).toLowerCase());
    rows = data.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
  } else {
    rows = data.filter(r => r && typeof r === 'object');
    if(rows.some(r => 'active' in r)){
      const act = rows.filter(r => r.active === true || r.active === 'true');
      if(act.length) rows = act;
    }
  }
  const out = new Map();
  for(const r of rows){
    const tt = swTime(r.time_tag);
    if(!tt) continue;
    const o = {t: tt};
    for(const [k, names] of Object.entries(fields)){
      o[k] = null;
      for(const n of names){ const v = swNum(r[n]); if(v != null){ o[k] = v; break; } }
    }
    if(Object.keys(fields).some(k => o[k] != null)) out.set(tt.getTime(), o);
  }
  return [...out.values()].sort((a, b) => a.t - b.t);
}

// Bz:n liukuva keskiarvo (smoothMin) ja yhtäjaksoisen "etelään"-jakson kesto:
// taaksepäin viimeisimmästä niin kauan kuin keskiarvo < 0 eikä mittauksissa
// ole yli maxGapMin katkoa. Yksittäinen positiivinen piikki ei katkaise jaksoa,
// koska se ei käännä keskiarvoa.
function bzTrend(rows){
  const pts = (rows || []).filter(r => r.bz != null);
  if(!pts.length) return null;
  const W = BZ.smoothMin * 60e3, G = BZ.maxGapMin * 60e3;
  const mean = new Array(pts.length);
  let j = 0, sum = 0;
  for(let i = 0; i < pts.length; i++){
    sum += pts[i].bz;
    while(pts[i].t - pts[j].t >= W){ sum -= pts[j].bz; j++; }
    mean[i] = sum / (i - j + 1);
  }
  const last = pts.length - 1;
  let start = null;
  for(let i = last; i >= 0; i--){
    if(mean[i] >= 0) break;
    if(i < last && pts[i+1].t - pts[i].t > G) break;
    start = pts[i].t;
  }
  return {mean: mean[last], t: pts[last].t, southMin: start ? Math.round((pts[last].t - start) / 60e3) : 0};
}

const kpBlockStart = ms => Math.floor(ms / (3*3600e3)) * 3*3600e3;   // NOAA:n jaksot alkavat 00, 03, ... UTC
// NOAA SWPC:n products-JSONit vaihtuivat 2026 (Service Change Notice 26-21):
// ennen [[otsikot], [arvot]...] -taulukko, nyt [{time_tag, Kp, ...}] -olioita
// numeroarvoin. Kp näytti "–" koska vanha koodi luki rows[i][1]. Tämä
// lukee molemmat muodot: {t, kp} tai null.
function kpRow(r, header){
  if(Array.isArray(r)){
    if(!header) return null;
    const ti = header.indexOf('time_tag'), ki = header.findIndex(h => String(h).toLowerCase() === 'kp');
    return ti < 0 || ki < 0 ? null : kpRowFrom(r[ti], r[ki]);
  }
  if(r && typeof r === 'object'){
    const k = Object.keys(r).find(k => k.toLowerCase() === 'kp' || k === 'estimated_kp');
    return kpRowFrom(r.time_tag, k ? r[k] : undefined);
  }
  return null;
}

function kpRowFrom(tag, kp){
  const v = typeof kp === 'number' ? kp : parseFloat(kp);
  if(!tag || !Number.isFinite(v)) return null;
  const t = new Date(String(tag).replace(' ','T') + (/Z|[+-]\d\d:?\d\d$/.test(tag) ? '' : 'Z'));
  return isNaN(t) ? null : {t, kp:v};
}

function kpRows(rows){
  if(!Array.isArray(rows)) return [];
  const header = Array.isArray(rows[0]) && rows[0].includes('time_tag') ? rows[0] : null;
  return (header ? rows.slice(1) : rows).map(r => kpRow(r, header)).filter(Boolean);
}

// Kp nyt: {kp, kind:'estimated'|'observed', t: jakson alku (Date), updated?} tai null.
// kp = viimeisin minuuttiarvio, updated = sen aikaleima.
// Jakson vaihde (2026-10-20): NOAA:n minuuttiarvio nollautuu jokaisen 3 h jakson
// alussa ja nousee vähitellen -> jakson ensimmäiset KP_RT.carryMin minuuttia
// nyt-arvo = suurempi kahdesta: edellisen jakson arvo (mitattu, jos julkaistu,
// muuten sen jakson viimeisin minuuttiarvio) ja kuluvan jakson uusin minuuttiarvio.
// Palauttaa {kp, kind, t: jakson alku, updated?, prev?: edellisen jakson alku (Date)}.
// Reaaliaikainen Kp (json/planetary_k_index_1m.json) -> [{t, kp}] nousevasti.
// VAIN desimaalinen estimated_kp, ei kp_index-varapolkua (kokonaisluku).
function kpRtRows(raw){
  const rows = [];
  for(const o of Array.isArray(raw) ? raw : []){
    const r = o && kpRowFrom(o.time_tag, o.estimated_kp);
    if(r) rows.push(r);
  }
  rows.sort((x, y) => x.t - y.t);
  return rows;
}
function kpPrevBlockValue(kp, b0){
  const p0 = b0 - 3*3600e3;
  const obs = (kp.obsRows || []).find(r => r.t.getTime() === p0);
  if(obs) return obs.kp;
  let v = null;
  for(const r of kp.rt || []){ const tt = r.t.getTime(); if(tt >= p0 && tt < b0) v = r.kp; }
  return v;
}

function kpNowInfo(kp, now = Date.now()){
  const rt = kp.rt, last = rt && rt[rt.length-1];
  if(last && now - last.t.getTime() <= KP_RT.staleMin * 60e3 && last.t.getTime() <= now + 60e3){
    const b0 = kpBlockStart(now), cur = last.t.getTime() >= b0 ? last.kp : null;
    if(now - b0 < KP_RT.carryMin * 60e3){
      const prev = kpPrevBlockValue(kp, b0);
      if(prev != null && (cur == null || prev > cur))
        return {kp: prev, kind: 'estimated', t: new Date(b0), src: 'rt', prev: new Date(b0 - 3*3600e3)};
    }
    return {kp: last.kp, updated: last.t, kind: 'estimated', t: new Date(b0), src: 'rt'};
  }
  const o = kp.obs;
  return o ? {kp: o.kp, kind: 'observed', t: o.t, src: 'obs'} : null;
}

// Tuore oikea Kp nyt (Julkaisutarkistus 2, kohta 4.5, korjaus 22.11.2026): reaaliaikainen arvio (kpNowInfo, enintään
// KP_RT.staleMin vanha), mitattu jakso vain jos se on kuluva tai edellinen 3 h jakso, muuten ennusteen kuluva jakso.
// Ei oletusarvoa: vanha tai puuttuva Kp-data -> null ("Ei dataa"). Palauttaa {kp, src: 'rt'|'obs'|'forecast'} | null.
function kpNowFresh(kp, now = Date.now()){
  if(!kp) return null;
  const k = kpNowInfo(kp, now);
  if(k && k.src === 'rt') return {kp: k.kp, src: 'rt'};
  const b0 = kpBlockStart(now);
  if(k && k.src === 'obs' && k.t instanceof Date && k.t.getTime() >= b0 - 3*3600e3 && k.t.getTime() <= now) return {kp: k.kp, src: 'obs'};
  for(const r of kp.forecast || []){
    const s = r.t.getTime();
    if(now >= s && now < s + 3*3600e3 && Number.isFinite(r.kp)) return {kp: r.kp, src: 'forecast'};
  }
  return null;
}
// 3 h Kp-jakso, johon hetki osuu (NOAA:n time_tag = jakson alku).
// Kuluva jakso (sisältää nykyhetken) = Kp nyt (reaaliaikainen arvio tai
// viimeisin mitattu), EI ennuste; muut jaksot ennustetiedostosta.
function kpBlockAt(kp, date, now = Date.now()){
  const t = date.getTime();
  if(kpBlockStart(t) === kpBlockStart(now)){
    const k = kpNowInfo(kp, now);
    if(k) return {t: new Date(kpBlockStart(now)), kp: k.kp, kind: k.kind, src: k.src};
  }
  for(const r of kp.forecast || []){
    const s = r.t.getTime();
    if(t >= s && t < s + 3*3600e3) return r;
  }
  return null;
}

// Päätös 100 (29.11.2026): Kp:n varalähde 27 vrk:n ennusteesta. Ensisijaisesti kpBlockAt (Kp nyt + 3 vrk:n ennuste);
// kun se ei kata hetkeä, NOAA:n 27 vrk:n ennusteen vuorokausiarvo (kp27 = [{t: UTC-päivän alku ms, kp}]) samana 3 h
// jaksona (kpBlockStart) -> kaavio jatkuu samalla viivatyylillä eikä kahden lähteen jaksoilla ole samaa alkuaikaa.
// Palauttaa {t, kp, src:'27d'} tai null.
function kpBlockOrOutlook(kp, kp27, date, now = Date.now()){
  const b = kpBlockAt(kp, date, now);
  if(b) return b;
  const t = date.getTime(), day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const r = (kp27 || []).find(x => x && x.t === day && Number.isFinite(x.kp));
  return r ? {t: new Date(kpBlockStart(t)), kp: r.kp, src: '27d'} : null;
}

/* ── Uudet kokoavat apufunktiot (sovelluksen kaavat yhdessä paikassa) ── */
// OVATION-JSON -> {grid: Float32Array(181*360), time, forecast}.
// coordinates: [lon 0..359, lat -90..90, aurora prob 0..100]; time = mittaus
// (Observation Time), forecast = ennusteen voimassaoloraja (Forecast Time).
// Julkaisutarkistus 2, kohta 4.8 (21.11.2026): tyhjä coordinates = virhe (ennen nollahila "tuoreena 0 %:na"), puuttuva
// Observation Time -> time null (ennen Date.now() = aina tuore). Käyttökelpoisuus: ovationFresh().
function parseOvation(d){
  if(!d || !Array.isArray(d.coordinates)) throw new Error('OVATION: tuntematon muoto');
  if(!d.coordinates.length) throw new Error('OVATION: tyhjä coordinates');
  const grid = new Float32Array(181*360);
  for(const [lon,lat,p] of d.coordinates){
    grid[(lat+90)*360 + lon] = p;
  }
  const t = d['Observation Time'] ? new Date(d['Observation Time']) : null;
  const obs = t && !isNaN(t) ? t : null;
  const f = d['Forecast Time'] ? new Date(d['Forecast Time']) : null;
  return {grid, time: obs, forecast: f && !isNaN(f) ? f : obs};
}
// OVATION kelpaa nykyhetken arvoksi vain, jos sen havaintoaika on enintään OVATION_MAX_AGE_MIN vanha (NOAA päivittää ~5 min
// välein; jumittunut tiedosto palautetaan silti). Vanhempi tai ilman aikaa = puuttuva (sovellus "Ei dataa", hälytys ei lähde).
const OVATION_MAX_AGE_MIN = 60;
function ovationFresh(ov, now = new Date(), maxAgeMin = OVATION_MAX_AGE_MIN){
  if(!ov || !ov.grid || !(ov.time instanceof Date) || isNaN(ov.time)) return false;
  const age = (now instanceof Date ? now.getTime() : now) - ov.time.getTime();
  return age <= maxAgeMin * 60e3 && age >= -60 * 60e3;   // tulevaisuus (kello väärin) yli tunnin = epäilyttävä
}
// Revontulien todennäköisyys pisteessä (Nyt-välilehti, näkyvyysindeksi):
// lähin OVATION-ruutu, ja ovaali voi näkyä horisontissa -> 3° pohjoisempi
// ruutu painolla 0,6.
function ovationProbAt(grid, lat, lon){
  const li = clamp(Math.round(lat+90),0,180);
  const lo = Math.round((lon+360)%360)%360;
  let p = grid[li*360+lo] || 0;
  const li2 = clamp(li+3,0,180);
  p = Math.max(p, (grid[li2*360+lo]||0)*0.6);
  return p;
}
// Näkyvyys % (ks. MUISTIO-infoikkuna.md):
//   idx = revontulet% /100 * pilvikerroin * pimeyskerroin * 100
// YKSI funktio kaikkialle (Nyt, alapalkki, Tänä yönä, 7 vrk, hälytykset).
// Pilvikerroin null (alueen ulkopuolella tai ei vielä ladattu) -> null =
// "ei dataa", EI lukua (2026-10-22: ennen null = 1 -> alapalkki näytti
// alueen ulkopuolella esim. 56 %, vaikka pilvidataa ei ollut).
function visibilityIndex(p, cf, df){
  if(p == null || cf == null || df == null) return null;
  return Math.round((p/100) * cf * df * 100);
}
// Pilvisyys-% pisteessä (kokonaispilvisyys, 0..100) tai null.
function cloudPct(g, getStep, lat, lon, date){
  const v = sampleGridField(g, getStep, 'vals', lat, lon, date);
  return v==null ? null : Math.round(v*100);
}
// EI-laiska pilvihila (ECMWF, yksi tiedosto): kaikki askeleet puretaan heti.
function buildCloudGridFull(d){
  const times = d.times.map(t=>new Date(t));
  const N = d.nlat * d.nlon;
  const hasLayers = Array.isArray(d.valsLow) && Array.isArray(d.valsMid) && Array.isArray(d.valsHigh);
  const steps = new Map();
  for(let i=0;i<times.length;i++){
    const off = i*N;
    steps.set(i, {
      vals:     toUnitFloat32(d.vals.slice(off, off+N), N),
      valsLow:  hasLayers ? toUnitFloat32(d.valsLow.slice(off, off+N), N)  : null,
      valsMid:  hasLayers ? toUnitFloat32(d.valsMid.slice(off, off+N), N)  : null,
      valsHigh: hasLayers ? toUnitFloat32(d.valsHigh.slice(off, off+N), N) : null,
    });
  }
  const r = d.run ? new Date(d.run) : null;
  return {
    times, isLazy:false, steps, pending:new Set(), stepFile:null, run: r && !isNaN(r) ? r : times[0],
    hasLayers,
    ...gridGeom(d)
  };
}
// Bz-tilanne hälytysehdoille: liukuva trendi (bzTrend), uusin Bz- ja Bt-rivi ja Bz:n tuoreus (BZ.staleMin).
// 2026-11-15: vihjeen rajat ja show-kenttä poistettu (rajat ovat käyttäjän koodissa, esim. FCM_ALERT_CFG.coming).
// Palauttaa {trend, magRow, btRow, fresh}.
const swLatest = (rows, k) => { if(rows) for(let i = rows.length - 1; i >= 0; i--) if(rows[i][k] != null) return rows[i]; return null; };
function bzHint(magRows, now = Date.now()){
  const staleMs = BZ.staleMin * 60e3;
  const fresh = r => !!r && now - r.t <= staleMs;
  const magRow = swLatest(magRows, 'bz'), btRow = swLatest(magRows, 'bt'), trend = bzTrend(magRows);
  return {trend, magRow, btRow, fresh: fresh(magRow)};
}

/* ── 7 vrk:n yöt (2026-10-22, KATSELMOINTI 1.2 ja osa 2 kohdat 3-4) ──
   Yö k = pimeä jakso, joka alkaa PISTEEN aurinkokeskipäivien välissä
   (klo 12-12 pisteen aurinkoaikaa, UTC + lon/15 h). Ei riipu puhelimen
   aikavyöhykkeestä eikä sen kalenteripäivästä. Ennen: yöt haettiin
   puhelimen keskipäivästä -> (1) jos pimeä alkoi keskiyön jälkeen, seuraava
   yö ohitettiin (Kilpisjärvi huhti-/elokuu), (2) kaukana itään/länteen
   puhelimen keskipäivä osui pisteen yöhön -> tavallinen yö tulkittiin
   kaamokseksi (Siperia). Kaamos (pimeää keskipäivälläkin): yö klo
   polarFrom-polarTo pisteen aurinkoaikaa. Kellonajat näytetään sovelluksessa
   puhelimen aikavyöhykkeellä (Date-oliot ovat hetkiä).
   cfg = {nights, maxHours, polarFrom, polarTo}. Palauttaa yöt:
   {day: 'YYYY-MM-DD' illan päivä pisteessä, start, end, p, startsNow} tai
   {day, none: true} (ei pimeää). */
function weekWindows(lat, lon, now, cfg){
  const H = 3600e3, D = 24*H, off = lon / 15 * H, t = now.getTime();
  const cap = (s, e) => new Date(Math.min(e, s + cfg.maxHours*H));
  const dayOf = ws => new Date(ws + off).toISOString().slice(0, 10);   // keskipäivän päivä pisteessä
  // Pisteen aurinkokeskipäivä samana tai edellisenä hetkenä kuin t.
  const noonAtOrBefore = tt => { const sd = new Date(tt + off); let n = Date.UTC(sd.getUTCFullYear(), sd.getUTCMonth(), sd.getUTCDate(), 12) - off; return n > tt ? n - D : n; };
  const polar = ws => ({start: new Date(ws + (cfg.polarFrom - 12)*H), end: new Date(ws + (cfg.polarTo + 12)*H), p: {all: true}});
  // Yksi ikkuna [ws, ws + 24 h): ensimmäinen pimeä jakso sen sisällä.
  const windowNight = ws => {
    const p = darkPeriod(lat, lon, new Date(ws));
    if(p.none) return {day: dayOf(ws), none: true};
    if(p.all || p.now) return {day: dayOf(ws), ...polar(ws)};   // pimeää jo keskipäivällä = kaamos
    if(p.from.getTime() >= ws + D) return {day: dayOf(ws), none: true};
    return {day: dayOf(ws), start: p.from, end: cap(p.from.getTime(), p.to.getTime()), p};
  };
  // Yö 1 = Tänä yönä: kuluva tai seuraava pimeä jakso (sama kuin computeNight).
  const p0 = darkPeriod(lat, lon, now);
  let ws0, first;
  if(p0.none){ ws0 = noonAtOrBefore(t); first = {day: dayOf(ws0), none: true}; }
  else if(p0.all){
    ws0 = noonAtOrBefore(t);
    let w = polar(ws0);
    if(w.end.getTime() <= t){ ws0 += D; w = polar(ws0); }
    first = {day: dayOf(ws0), ...w, start: new Date(Math.max(t, w.start.getTime())), startsNow: t >= w.start.getTime()};
  }else if(p0.now){
    ws0 = noonAtOrBefore(p0.from ? p0.from.getTime() : t);
    first = {day: dayOf(ws0), start: now, end: cap(t, p0.to.getTime()), p: p0, startsNow: true};
  }else{
    ws0 = noonAtOrBefore(p0.from.getTime());
    first = {day: dayOf(ws0), start: p0.from, end: cap(p0.from.getTime(), p0.to.getTime()), p: p0, startsNow: false};
  }
  const out = [first];
  for(let k = 1; k < cfg.nights; k++) out.push(windowNight(ws0 + k*D));
  return out;
}


/* ── Omat paikat (2026-10-25, vaihe 1) ─────────────────────────────────
   Tallennusmuoto (localStorage 'rv-places', myöhemmin myös iCloud-/Android-
   varmuuskopio ja Pro-raja): YKSI JSON-olio {v, places:[...]}, kukin paikka
   {id, name, lat, lon, createdAt, updatedAt} (ajat ISO-merkkijonoina UTC, id
   satunnainen merkkijono -> eri laitteiden listat voi yhdistää id:n ja
   updatedAt:n perusteella). Versio v nousee vain, jos muoto muuttuu; vanhempi
   muoto muunnetaan lukiessa (placesParse), uudempaa ei kirjoiteta yli (future).
   Raja PLACES_CFG.max (50) tarkistetaan vain lisättäessä: jo tallennettuja
   ei koskaan pudoteta, vaikka rajaa myöhemmin pienennettäisiin (Pro).
   Kuvake (päätös 160, 14.12.2026): valinnainen kenttä icon (PLACE_ICONS), puuttuu = tähti. Kenttä on
   lisäys, versio pysyy 1:nä. Tuntematon mutta muodoltaan kelvollinen arvo SÄILYY (uudempi sovellus voi
   lisätä kuvakkeita) ja piirretään tähtenä (placeIcon). */
const PLACES_CFG = {version: 1, max: 50, nameMax: 60, coordDecimals: 5};
const PLACE_ICONS = ['star', 'fire', 'parking'];
const PLACE_ICON_RE = /^[a-z][a-z0-9-]{0,23}$/;
const placeIconKey = v => typeof v === 'string' && PLACE_ICON_RE.test(v) && v !== 'star' ? v : null;
// Piirrettävä kuvake: tunnettu arvo tai tähti.
const placeIcon = p => p && PLACE_ICONS.includes(p.icon) ? p.icon : 'star';
const roundTo = (x, d) => { const k = Math.pow(10, d); return Math.round(x * k) / k; };
function placeIdNew(rand){
  const c = typeof crypto !== 'undefined' && crypto && crypto.randomUUID ? crypto.randomUUID() : null;
  if(c && !rand) return c;
  const r = rand || Math.random;
  let s = '';
  for(let i = 0; i < 4; i++) s += Math.floor(r() * 0x100000000).toString(16).padStart(8, '0');
  return s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20, 32);
}
function placeName(name){
  return typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, PLACES_CFG.nameMax) : '';
}
// Yksi paikka tarkistettuna ja normalisoituna, tai null (viallinen).
function placeNormalize(p, nowIso){
  if(!p || typeof p !== 'object') return null;
  const lat = Number(p.lat), lon = Number(p.lon);
  if(!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 64) : null;
  const name = placeName(p.name);
  if(!id || !name) return null;
  const iso = v => { const t = typeof v === 'string' || typeof v === 'number' ? new Date(v) : null; return t && !isNaN(t) ? t.toISOString() : null; };
  const createdAt = iso(p.createdAt) || nowIso || new Date(0).toISOString();
  const out = {id, name, lat: roundTo(lat, PLACES_CFG.coordDecimals), lon: roundTo(lon, PLACES_CFG.coordDecimals),
    createdAt, updatedAt: iso(p.updatedAt) || createdAt};
  const icon = placeIconKey(p.icon);
  if(icon) out.icon = icon;
  return out;
}
// Lukee tallennetun tekstin. Palauttaa {places, version, error, dropped, readOnly}:
//   error null | 'json' (ei jäsennettävissä) | 'format' (ei tunnistettu rakenne) | 'future' (uudempi versio)
//   dropped = poistettujen viallisten / kaksoiskappaleiden määrä; readOnly = älä kirjoita päälle.
function placesParse(text){
  const out = {places: [], version: PLACES_CFG.version, error: null, dropped: 0, readOnly: false};
  if(text == null || text === '') return out;
  let d;
  try{ d = JSON.parse(text); }catch(e){ out.error = 'json'; out.readOnly = true; return out; }
  let list;
  if(Array.isArray(d)){ list = d; out.version = 0; }                       // v0: pelkkä taulukko
  else if(d && typeof d === 'object' && Array.isArray(d.places)){
    out.version = Number.isInteger(d.v) ? d.v : 0;
    list = d.places;
    if(out.version > PLACES_CFG.version){ out.error = 'future'; out.readOnly = true; }
  } else { out.error = 'format'; out.readOnly = true; return out; }
  const seen = new Set();
  for(const p of list){
    const n = placeNormalize(p);
    if(!n || seen.has(n.id)){ out.dropped++; continue; }
    seen.add(n.id); out.places.push(n);
  }
  return out;
}
function placesSerialize(places){
  return JSON.stringify({v: PLACES_CFG.version, places: (places || []).map(p => placeNormalize(p)).filter(Boolean)});
}
// Lisäys: {places, place, error: null | 'full' | 'invalid'}. Alkuperäistä listaa ei muuteta.
function placesAdd(places, {name, lat, lon, icon}, opts = {}){
  const list = places || [];
  if(list.length >= (opts.max || PLACES_CFG.max)) return {places: list, place: null, error: 'full'};
  const now = new Date(opts.now != null ? opts.now : Date.now()).toISOString();
  const place = placeNormalize({id: opts.id || placeIdNew(), name, lat, lon, icon, createdAt: now, updatedAt: now});
  if(!place) return {places: list, place: null, error: 'invalid'};
  return {places: [...list, place], place, error: null};
}
// Muokkaus: {name} ja/tai {icon} (icon 'star' tai null = tähti). Palauttaa {places, error: null | 'invalid' | 'missing'}.
function placesEdit(places, id, {name, icon} = {}, opts = {}){
  const nm = name === undefined ? undefined : placeName(name);
  if(nm === '') return {places, error: 'invalid'};
  const now = new Date(opts.now != null ? opts.now : Date.now()).toISOString();
  let hit = false;
  const out = (places || []).map(p => {
    if(p.id !== id) return p;
    hit = true;
    const q = {...p, updatedAt: now};
    if(nm !== undefined) q.name = nm;
    if(icon !== undefined){ const k = placeIconKey(icon); if(k) q.icon = k; else delete q.icon; }
    return q;
  });
  return {places: hit ? out : places, error: hit ? null : 'missing'};
}
function placesRename(places, id, name, opts = {}){
  if(!placeName(name)) return {places, error: 'invalid'};
  return placesEdit(places, id, {name}, opts);
}
function placesRemove(places, id){ return (places || []).filter(p => p.id !== id); }
// Lähin tallennettu paikka annetun säteen (km) sisällä, tai null.
function placeNear(places, lat, lon, km = 0.1){
  let best = null, bd = km;
  for(const p of places || []){
    const d = distKm(lat, lon, p.lat, p.lon);
    if(d <= bd){ bd = d; best = p; }
  }
  return best;
}
function distKm(lat1, lon1, lat2, lon2){
  const r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2) ** 2
    + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* Paikannimi karttadatasta (2026-10-25): OpenMapTiles-vektoritiilen 'place'-tason
   pisteet puretaan itse (Mapbox Vector Tile = protobuf). Ei uutta palvelua: sama
   OpenFreeMap-tiili, jonka kartta muutenkin lataa. */
function pbfReader(buf){
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let pos = 0;
  const varint = () => { let v = 0, m = 1, x; do{ x = b[pos++]; v += (x & 0x7f) * m; m *= 128; } while(x >= 0x80 && pos <= b.length); return v; };
  return {
    get pos(){ return pos; }, set pos(v){ pos = v; }, len: b.length, bytes: b, varint,
    skip(wt){ if(wt === 0) varint(); else if(wt === 1) pos += 8; else if(wt === 2){ const n = varint(); pos += n; } else if(wt === 5) pos += 4; else throw new Error('wt ' + wt); },
    sub(){ const n = varint(), s = pos; pos += n; return [s, s + n]; },
  };
}
const zz = n => (n % 2 === 1 ? -(n + 1) / 2 : n / 2);
// Kohteet tiilen tasolta: [{props, type, parts}], type 1 = piste, 2 = viiva, 3 = alue;
// parts = [[{lat, lon}, ...], ...] (piste: jokainen piste omana osanaan, viiva: jokainen MoveTo aloittaa osan).
// z/x/y = tiilen osoite. types = purettavat tyypit (muut ohitetaan purkamatta).
function mvtLayerFeatures(buf, layerName, z, x, y, types = [1, 2, 3]){
  const r = pbfReader(buf), out = [], td = new TextDecoder();
  const str = (s, e) => td.decode(r.bytes.subarray(s, e));
  while(r.pos < r.len){
    const tag = r.varint();
    if(tag >> 3 !== 3 || (tag & 7) !== 2){ r.skip(tag & 7); continue; }
    const [ls, le] = r.sub(), keep = r.pos;
    r.pos = ls;
    let name = '', extent = 4096; const keys = [], vals = [], feats = [];
    while(r.pos < le){
      const t2 = r.varint(), f = t2 >> 3;
      if(f === 1){ const [s, e] = r.sub(); name = str(s, e); }
      else if(f === 2){ feats.push(r.sub()); }
      else if(f === 3){ const [s, e] = r.sub(); keys.push(str(s, e)); }
      else if(f === 4){
        const [vs, ve] = r.sub(), k2 = r.pos; r.pos = vs; let v = null;
        while(r.pos < ve){
          const t3 = r.varint(), f3 = t3 >> 3;
          if(f3 === 1){ const [s, e] = r.sub(); v = str(s, e); }
          else if(f3 === 2){ v = new DataView(r.bytes.buffer, r.bytes.byteOffset + r.pos, 4).getFloat32(0, true); r.pos += 4; }
          else if(f3 === 3){ v = new DataView(r.bytes.buffer, r.bytes.byteOffset + r.pos, 8).getFloat64(0, true); r.pos += 8; }
          else if(f3 === 4 || f3 === 5){ v = r.varint(); }
          else if(f3 === 6){ v = zz(r.varint()); }
          else if(f3 === 7){ v = !!r.varint(); }
          else r.skip(t3 & 7);
        }
        vals.push(v); r.pos = k2;
      }
      else if(f === 5){ extent = r.varint(); }
      else r.skip(t2 & 7);
    }
    if(name === layerName){
      const n = Math.pow(2, z);
      const ll = (cx, cy) => {
        const px = (x + cx / extent) / n, py = (y + cy / extent) / n;
        return {lon: px * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * py))) * 180 / Math.PI};
      };
      for(const [fs, fe] of feats){
        r.pos = fs; let type = 0, geom = null; const props = {};
        while(r.pos < fe){
          const t4 = r.varint(), f4 = t4 >> 3;
          if(f4 === 2){ const [s, e] = r.sub(), k3 = r.pos; r.pos = s; while(r.pos < e){ const ki = r.varint(), vi = r.varint(); if(keys[ki] != null) props[keys[ki]] = vals[vi]; } r.pos = k3; }
          else if(f4 === 3) type = r.varint();
          else if(f4 === 4) geom = r.sub();
          else r.skip(t4 & 7);
        }
        if(!geom || !types.includes(type)) continue;
        r.pos = geom[0]; let cx = 0, cy = 0, cur = null; const parts = [];
        while(r.pos < geom[1]){
          const cmd = r.varint(), id = cmd & 7, cnt = cmd >> 3;
          if(id === 7){ if(cur && cur.length) cur.push(cur[0]); continue; }   // ClosePath
          for(let i = 0; i < cnt; i++){
            cx += zz(r.varint()); cy += zz(r.varint());
            if(id === 1 || type === 1){ cur = [ll(cx, cy)]; parts.push(cur); }
            else if(cur) cur.push(ll(cx, cy));
          }
        }
        out.push({props, type, parts});
      }
    }
    r.pos = keep;
  }
  return out;
}
// Pisteet tiilen tasolta: [{props, lat, lon}].
function mvtLayerPoints(buf, layerName, z, x, y){
  const out = [];
  for(const f of mvtLayerFeatures(buf, layerName, z, x, y, [1]))
    for(const p of f.parts) out.push({props: f.props, lon: p[0].lon, lat: p[0].lat});
  return out;
}
const PLACE_NAME_CLASSES = ['city', 'town', 'village', 'suburb', 'hamlet', 'quarter', 'neighbourhood', 'isolated_dwelling', 'locality'];
// Lähin paikannimi pisteille ({props:{name, class}, lat, lon}), korkeintaan maxKm päässä.
// nameKeys = kielen mukaiset nimikentät järjestyksessä (oletus paikallinen 'name').
function nearestPlaceName(points, lat, lon, maxKm = 25, nameKeys = ['name']){
  let best = null, bd = maxKm;
  for(const p of points || []){
    if(!PLACE_NAME_CLASSES.includes(p.props && p.props.class)) continue;
    const nm = nameKeys.map(k => p.props[k]).find(v => typeof v === 'string' && v.trim());
    if(!nm) continue;
    const d = distKm(lat, lon, p.lat, p.lon);
    if(d < bd){ bd = d; best = {name: nm.trim(), km: d, cls: p.props.class}; }
  }
  return best;
}
// ── Kunta pisteelle (päätös 59, 2026-11-16) ──
// Aineisto data/kunnat.json (scripts/build-kunnat.py): {v, q, m: [{n, a?, c, b, r}]}, koordinaatit
// kokonaislukuina 1/q astetta, b = rajauslaatikko [minLon, minLat, maxLon, maxLat], r = renkaat
// delta-koodattuina [x0, y0, dx1, dy1, ...]. Kunnan kaikki renkaat (osat ja reiät) yhdessä even-odd-
// säännöllä. Ei verkkoa: data annetaan argumenttina. Palauttaa {name, alt, country} tai null.
function kuntaRingsDecode(e){
  if(e._pts) return e._pts;
  return e._pts = (e.r || []).map(r => {
    const n = r.length >> 1, xs = new Float64Array(n), ys = new Float64Array(n);
    let x = 0, y = 0;
    for(let i = 0; i < n; i++){ x += r[2 * i]; y += r[2 * i + 1]; xs[i] = x; ys[i] = y; }
    return {xs, ys};
  });
}
function kuntaContains(e, x, y){
  let inside = false;
  for(const {xs, ys} of kuntaRingsDecode(e)){
    for(let i = 0, j = xs.length - 1; i < xs.length; j = i++){
      if((ys[i] > y) !== (ys[j] > y) && x < (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i]) + xs[i]) inside = !inside;
    }
  }
  return inside;
}
function kuntaAt(data, lat, lon){
  if(!data || !Array.isArray(data.m) || !(data.q > 0) || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const x = lon * data.q, y = lat * data.q;
  for(const e of data.m){
    const b = e.b;
    if(!b || x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    if(kuntaContains(e, x, y)) return {name: e.n, alt: e.a || [], country: e.c};
  }
  return null;
}
// Nimiehdotus "Paikka, Kunta" (päätös 59). kunta = kuntaAt-tulos tai pelkkä nimi tai null.
// Paikannimi = kunta (tai sen muu virallinen nimi) kirjainkoosta riippumatta -> nimi kerran;
// ei kuntaa -> paikannimi; ei paikannimeä -> null (kutsuja käyttää koordinaatteja);
// yhdistelmä yli max (PLACES_CFG.nameMax) -> kunta pois.
function placeNameWithKunta(place, kunta, max = PLACES_CFG.nameMax){
  const p = typeof place === 'string' ? place.replace(/\s+/g, ' ').trim() : '';
  if(!p) return null;
  const k = kunta && typeof kunta === 'object' ? kunta : (kunta ? {name: kunta, alt: []} : null);
  const kn = k && typeof k.name === 'string' ? k.name.trim() : '';
  if(!kn) return p;
  const lc = s => s.toLocaleLowerCase('und');
  if([kn, ...(k.alt || [])].some(n => typeof n === 'string' && lc(n.trim()) === lc(p))) return p;
  const s = p + ', ' + kn;
  return s.length > max ? p : s;
}

// Tiilen osoite pisteelle zoomilla z sekä naapurit niillä sivuilla, joiden reunaa piste on lähellä (edge = osuus).
function tilesAround(lat, lon, z, edge = 0.3){
  const n = Math.pow(2, z), fx = (lon + 180) / 360 * n;
  const fy = (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2 * n;
  const x = Math.floor(fx), y = Math.floor(fy), ox = fx - x, oy = fy - y;
  const dx = [0, ox < edge ? -1 : 0, ox > 1 - edge ? 1 : 0].filter((v, i, a) => i === 0 || v !== 0);
  const dy = [0, oy < edge ? -1 : 0, oy > 1 - edge ? 1 : 0].filter((v, i, a) => i === 0 || v !== 0);
  const out = [];
  for(const a of dx) for(const c of dy){ const tx = (x + a + n) % n, ty = y + c; if(ty >= 0 && ty < n) out.push({z, x: tx, y: ty}); }
  return out;
}

// Kaikki tiilet zoomilla z, jotka osuvat km-säteiseen ympyrään (neliöön) pisteen ympärillä.
function tilesInRadius(lat, lon, z, km){
  const n = Math.pow(2, z), dLat = km / 111.32, dLon = km / (111.32 * Math.max(0.05, Math.cos(lat * Math.PI / 180)));
  const tx = lo => Math.floor((lo + 180) / 360 * n);
  const ty = la => { const c = Math.max(-85.05, Math.min(85.05, la)); return Math.floor((1 - Math.log(Math.tan(Math.PI / 4 + c * Math.PI / 360)) / Math.PI) / 2 * n); };
  const x0 = tx(lon - dLon), x1 = tx(lon + dLon), y0 = ty(lat + dLat), y1 = ty(lat - dLat), out = [];
  for(let xx = x0; xx <= x1; xx++) for(let yy = Math.max(0, y0); yy <= Math.min(n - 1, y1); yy++)
    out.push({z, x: ((xx % n) + n) % n, y: yy});
  return out;
}

/* Reitti lähimmälle tielle (2026-11-14): karttasovellus (Google Maps ym.) ei löydä ajoreittiä
   pisteeseen, joka on kaukana tiestä (tunturi, suo, järvi). Määränpääksi annetaan silloin lähin
   ajettavan tien kohta OpenMapTilesin 'transportation'-tasosta. Metsäautotiet (track) kelpaavat
   (käyttäjän päätös 2026-11-14: Lapissa usein ainoa tie perille); polut, lautat ja rakenteilla olevat
   tiet eivät. Metsäautotiet ovat OpenFreeMapissa VAIN tiilitasolla 14 (todettu oikeilla tiilillä),
   joten haku alkaa z14:stä: ensin lähialue (kaupungissa tie löytyy muutamasta tiilestä), sitten 2 km. */
const ROAD_SNAP = {
  classes: ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'track'],
  keepKm: 0.15,                              // näin lähellä tietä -> alkuperäinen piste
  steps: [[14, 0.5], [14, 2], [12, 6], [9, 30]],   // [tiilitaso, hakusäde km]: tarkka ensin (Lapissa z14-tiili 0-4 kt)
};
// Lähin tiepiste: features = mvtLayerFeatures(...,'transportation',...,[2]).
// Palauttaa {lat, lon, km, cls} tai null (ei tietä maxKm sisällä).
function nearestRoadPoint(features, lat, lon, maxKm = 50, classes = ROAD_SNAP.classes){
  const kx = 111.32 * Math.cos(lat * Math.PI / 180), ky = 110.57;   // paikallinen tasoprojektio (km)
  let best = null, bd2 = maxKm * maxKm;
  for(const f of features || []){
    const p = f.props || {};
    if(f.type !== 2 || !classes.includes(p.class) || p.brunnel === 'ferry') continue;
    for(const line of f.parts){
      for(let i = 1; i < line.length; i++){
        const ax = (line[i - 1].lon - lon) * kx, ay = (line[i - 1].lat - lat) * ky;
        const bx = (line[i].lon - lon) * kx, by = (line[i].lat - lat) * ky;
        const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        const t = L > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
        const qx = ax + t * dx, qy = ay + t * dy, d2 = qx * qx + qy * qy;
        if(d2 < bd2){ bd2 = d2; best = {lat: lat + qy / ky, lon: lon + qx / kx, cls: p.class}; }
      }
    }
  }
  if(!best) return null;
  best.km = distKm(lat, lon, best.lat, best.lon);
  return best;
}

/* ── Hälytysten sijaintiruudut (2026-11-02, päätökset 29 ja 30, vaihe 1) ──────────────
   Jokainen hälytyspaikka (oma sijainti, Omat paikat -kytkimellä) tilaa YHDEN FCM-aiheen: ruutu + kieli.
   Palvelin lähettää ruudun aiheeseen eikä tiedä paikkoja eikä koordinaatteja (päätökset 14 ja 15).
   Samaan ruutuun osuvat paikat = sama aihe = yksi ilmoitus. Aiheen nimi: "al<ver>_<kieli>_<i>_<j>",
   i = rivi etelänavalta (dLat), j = sarake 180 °W:sta (dLon). Kieli aiheessa, koska palvelin lähettää
   valmiin tekstin (sovellus voi olla suljettu). RUUDUN KOKO ON ALUSTAVA (päätös 29: lopullinen vaiheessa 2
   kenttätestin datalla). Koon muutos -> nosta ver: vanhat tilaukset poistuvat ja uudet tilataan itsestään.
   EI hälytyslaskentaa: ALERT_CFG ja aurora-alerts.js ennallaan 7.11. asti. */
// Kielet (päätös 36, 7.11.): fi, en, zh(-Hans); 26.11.2026 myös es ja fr omina aiheinaan (ennen -> en). Tuntematon -> en-aihe
// (defLang). Sama lista: alert-texts.js LANGS. Vanhat kauppaversiot tilaavat es/fr-käyttäjille yhä en-aiheen, joka lähetetään edelleen.
// Päätös 56 (15.11.2026): ver 2 = aiheessa myös laukaisin ja herkkyysluokka (al2_<kieli>_<i>_<j>_<now|bz>_<h|n|v>).
const ALERT_CELL = {ver: 2, dLat: 0.5, dLon: 1, langs: ['fi', 'en', 'zh', 'es', 'fr'], defLang: 'en'};
/* Hälytysalue (Julkaisutarkistus 2 kohta 4.9, 22.11.2026): ruudut, joille hälytysajo laskee (HARMONIEn alue,
   revontulivyöhyke). YKSI vakio sovellukselle ja hälytysajolle (alerts/fcm-alerts.js FCM_ALERT_CFG.region).
   Ruutu kuuluu alueeseen, kun sen eteläreuna on [lat0, lat1) ja länsireuna [lon0, lon1) -> samat ruudut kuin
   regionCells(). Alueen ulkopuolelle ei tilata aiheita (palvelin ei lähettäisi niihin mitään). */
const ALERT_REGION = {lat0: 58, lat1: 72, lon0: -1, lon1: 35};
function alertCellInRegion(c, region = ALERT_REGION){
  if(!c) return false;
  const e = 1e-9;
  return c.lat0 >= region.lat0 - e && c.lat0 < region.lat1 - e && c.lon0 >= region.lon0 - e && c.lon0 < region.lon1 - e;
}
const alertInRegion = (lat, lon, region = ALERT_REGION) => alertCellInRegion(alertCell(lat, lon), region);
/* Hälytysherkkyys (päätös 56, 15.11.2026, Pro). Kolme luokkaa: h = Herkkä, n = Normaali, v = Varma. Käyttäjä valitsee
   laitteessa erikseen Nyt- ja Bz-luokan; puhelin tilaa oman luokkansa JA sitä tiukemmat aiheet (Herkkä h+n+v, Normaali
   n+v, Varma v). Palvelin lähettää vain tiukimman ylittyneen luokan aiheeseen -> viestimäärä ei kasva. Rajat:
   Nyt = näkyvyys-% mallisäännöllä >= now[l]; Bz = 10 min liukuva keskiarvo <= bz[l] JA etelässä >= southMin (kaikille).
   Palvelimen herkin raja = h. Muuta rajoja vain datan perusteella (sama vakio palvelimella ja sovelluksessa). */
const ALERT_SENS = {levels: ['h', 'n', 'v'], def: 'h', trigs: ['now', 'bz'],
  now: {h: 12, n: 25, v: 40}, bz: {h: -1.0, n: -2.2, v: -3.5}, southMin: 15};
const SENS_EPS = 1e-9;   // liukuluvun keskiarvo tasan rajalla (esim. −0,9999999999999998) kelpaa
function alertLevel(lv){ return ALERT_SENS.levels.includes(lv) ? lv : ALERT_SENS.def; }
// Tilattavat luokat valitusta luokasta tiukimpaan.
function alertLevelsFrom(lv){ return ALERT_SENS.levels.slice(ALERT_SENS.levels.indexOf(alertLevel(lv))); }
// Tiukin luokka, jonka raja ylittyy (null = ei mitään). Nyt: pct >= raja. Bz: keskiarvo <= raja.
function nowLevel(pct){
  if(pct == null || !Number.isFinite(pct)) return null;
  let out = null; for(const l of ALERT_SENS.levels) if(pct >= ALERT_SENS.now[l]) out = l; return out;
}
function bzLevel(mean){
  if(mean == null || !Number.isFinite(mean)) return null;
  let out = null; for(const l of ALERT_SENS.levels) if(mean <= ALERT_SENS.bz[l] + SENS_EPS) out = l; return out;
}
// Luokka vähintään yhtä tiukka kuin toinen (h < n < v).
const levelAtLeast = (a, b) => ALERT_SENS.levels.indexOf(a) >= ALERT_SENS.levels.indexOf(b);
function alertCell(lat, lon, cfg = ALERT_CELL){
  if(!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90) return null;
  const rows = Math.round(180 / cfg.dLat), cols = Math.round(360 / cfg.dLon);
  const i = Math.min(rows - 1, Math.floor((lat + 90) / cfg.dLat));
  const j = Math.floor((((lon + 180) % 360) + 360) % 360 / cfg.dLon) % cols;
  return {ver: cfg.ver, i, j, key: i + '_' + j,
    lat0: -90 + i * cfg.dLat, lon0: -180 + j * cfg.dLon,
    center: {lat: -90 + (i + 0.5) * cfg.dLat, lon: -180 + (j + 0.5) * cfg.dLon}};
}
function alertLang(lang, cfg = ALERT_CELL){
  const l = String(lang || '').toLowerCase().split(/[-_]/)[0];
  return cfg.langs.includes(l) ? l : cfg.defLang;
}
// FCM-aiheen nimi (sallitut merkit [a-zA-Z0-9-_.~%]). Päätös 56: + laukaisin (now|bz) ja luokka (h|n|v).
function alertTopic(cell, lang, trig, lv, cfg = ALERT_CELL){
  if(!cell || !ALERT_SENS.trigs.includes(trig)) return null;
  return 'al' + cfg.ver + '_' + alertLang(lang, cfg) + '_' + cell.i + '_' + cell.j + '_' + trig + '_' + alertLevel(lv);
}
// Jäsennys; laukaisin ja luokka valinnaisia (ruudun keskipiste pelkästä "al2_<kieli>_<i>_<j>":stä).
function parseAlertTopic(topic, cfg = ALERT_CELL){
  const m = /^al(\d+)_([a-z]{2})_(\d+)_(\d+)(?:_(now|bz)_([hnv]))?$/.exec(String(topic || ''));
  if(!m || +m[1] !== cfg.ver) return null;
  const i = +m[3], j = +m[4];
  return {ver: +m[1], lang: m[2], i, j, key: i + '_' + j, trig: m[5] || null, lv: m[6] || null,
    center: {lat: -90 + (i + 0.5) * cfg.dLat, lon: -180 + (j + 0.5) * cfg.dLon}};
}
// Hälytyspaikat -> {aihe: {cell, trig, lv, names[], ids[]}}. points: [{id, name, lat, lon}] (oma sijainti id 'own').
// sens = {now, bz} käyttäjän luokat (puuttuva = Herkkä); jokaiselle paikalle oman luokan ja tiukempien aiheet.
function alertTopicsFor(points, lang, sens, cfg = ALERT_CELL){
  const out = {}, sv = sens || {};
  for(const p of points || []){
    const c = p && alertCell(p.lat, p.lon, cfg);
    if(!c || !alertCellInRegion(c)) continue;   // 4.9: alueen ulkopuolelle ei tilata
    for(const trig of ALERT_SENS.trigs) for(const lv of alertLevelsFrom(sv[trig])){
      const tp = alertTopic(c, lang, trig, lv, cfg);
      const e = out[tp] || (out[tp] = {cell: c, trig, lv, names: [], ids: []});
      e.ids.push(p.id); if(p.name && !e.names.includes(p.name)) e.names.push(p.name);
    }
  }
  return out;
}
// Tilausten muutos: mitä tilataan ja mitä perutaan (järjestys säilyy, ei kaksoiskappaleita).
function alertTopicDiff(have, want){
  const h = new Set(have || []), w = new Set(want || []);
  return {subscribe: [...w].filter(x => !h.has(x)), unsubscribe: [...h].filter(x => !w.has(x))};
}

/* ── Hälytysruudun apufunktiot (päätös 36, 7.11.2026) ─────────────────────────────────────────────
   Ruudun aikavyöhyke (yö = klo 15–07 paikallista, Tänä yönä klo 16), yön tunniste ja pilvisyyden 25. persentiili
   ruudun hilapisteistä (ruudun selkeämpi osa, ilmoitus puhuu "alueestasi"). */
// Karkea Suomen raja (lat, lon), myötäpäivään. Tarkkuus noin ruudun kokoluokkaa (0,5° × 1°); rajaruuduissa
// aikavyöhyke voi olla naapurimaan. Riittää hälytysten yörajaukseen (ero 1 h).
const FI_POLY = [[59.7,19.0],[60.6,19.0],[63.0,20.6],[64.4,21.7],[65.2,23.3],[65.8,24.15],[66.6,23.8],[67.4,23.6],
  [68.0,23.4],[68.45,22.4],[69.06,20.55],[69.12,20.9],[68.98,21.6],[69.2,22.8],[69.45,25.8],[69.9,27.0],[70.08,27.9],[69.8,28.4],
  [69.05,28.9],[68.6,28.5],[68.1,30.0],[67.0,29.1],[66.0,29.9],[65.1,29.6],[64.0,30.1],[63.0,31.2],[62.5,31.5],
  [61.7,30.2],[61.2,29.1],[60.6,27.8],[60.2,27.0],[59.7,22.0]];
function pointInPoly(lat, lon, poly){
  let inside = false;
  for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){
    const [ai, oi] = poly[i], [aj, oj] = poly[j];
    if((oi > lon) !== (oj > lon) && lat < (aj - ai) * (lon - oi) / (oj - oi) + ai) inside = !inside;
  }
  return inside;
}
function cellTimeZone(lat, lon){
  if(pointInPoly(lat, lon, FI_POLY)) return 'Europe/Helsinki';
  if(lon >= 28 && lat >= 59.6) return 'Europe/Moscow';            // Karjala, Kuola (Suomen itäpuolella)
  if(lat < 59.6 && lon >= 21) return 'Europe/Tallinn';            // Baltia (EET)
  if(lon < 1.8 && lat < 61.5) return 'Europe/London';             // Iso-Britannia, Shetland
  return 'Europe/Stockholm';                                       // Ruotsi, Norja, Tanska: CET (sama siirtymä kuin Oslo)
}
function localParts(date, tz){
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(date).map(x => [x.type, x.value]));
  return {day: p.year + '-' + p.month + '-' + p.day, hour: +p.hour, minute: +p.minute};
}
// Yö = klo 15–07 paikallista; tunniste = illan päivä. Muulloin (07–15) null.
// Päätös 42 (11.11.2026): Tänä yönä -hälytys ja sen klo 16-22 -ikkuna (tonightWindow) poistettu.
const ALERT_NIGHT = {startHour: 15, endHour: 7};
function alertNightKey(date, tz){
  const lp = localParts(date, tz);
  if(lp.hour >= ALERT_NIGHT.startHour) return lp.day;
  if(lp.hour < ALERT_NIGHT.endHour) return localParts(new Date(date.getTime() - 12 * 3600e3), tz).day;
  return null;
}
// Ruudun hilapisteiden indeksit mallin hilassa (piste k = lat0 + k*dlat, gridGeom). [] = ruutu mallin ulkopuolella.
function cellGridPoints(g, cell, dLat = ALERT_CELL.dLat, dLon = ALERT_CELL.dLon){
  const out = [];
  if(!g) return out;
  const r0 = Math.ceil((cell.lat0 - g.lat0) / g.dlat - 1e-9), r1 = Math.floor((cell.lat0 + dLat - g.lat0) / g.dlat - 1e-9);
  const c0 = Math.ceil((cell.lon0 - g.lon0) / g.dlon - 1e-9), c1 = Math.floor((cell.lon0 + dLon - g.lon0) / g.dlon - 1e-9);
  for(let r = Math.max(0, r0); r <= Math.min(g.nlat - 1, r1); r++)
    for(let c = Math.max(0, c0); c <= Math.min(g.nlon - 1, c1); c++) out.push(r * g.nlon + c);
  return out;
}
function percentile(vals, q){
  if(!vals.length) return null;
  const a = vals.slice().sort((x, y) => x - y), pos = (a.length - 1) * q, i = Math.floor(pos), f = pos - i;
  return i + 1 < a.length ? a[i] + (a[i + 1] - a[i]) * f : a[i];
}
// Ruudun pilvisyys-% hetkellä date: aika-interpoloitu arvo jokaisessa ruudun pisteessä, sitten persentiili q
// (oletus 0,25 = selkeämpi neljännes). Vain TÄSMÄLLEEN ladatut askeleet (g.steps, kuten hourCloud). Puuttuvat
// pisteet (NaN, editoidun ennusteen kulmat) ohitetaan. null = ei dataa.
function cellCloudPct(g, pts, date, q = 0.25){
  if(!g || !pts || !pts.length) return null;
  if(date < g.times[0] || date > g.times[g.times.length - 1]) return null;
  const tf = timeFloatInArray(g.times, date), i0 = Math.floor(tf), i1 = Math.min(i0 + 1, g.times.length - 1), ta = tf - i0;
  const s0 = g.steps.get(i0), s1 = g.steps.get(i1);
  if(!s0 || !s1 || !s0.vals || !s1.vals) return null;
  const v = [];
  for(const k of pts){
    const a = fieldAt(s0.vals, k), b = fieldAt(s1.vals, k);
    if(!Number.isFinite(a) || !Number.isFinite(b)) continue;
    v.push((a + (b - a) * ta) * 100);
  }
  return v.length ? percentile(v, q) : null;
}

/* Hälytyksen varakysely (päätös 36, päätös 42): milloin kysytään "Näkyikö revontulet?". item = {type, sentAt, answer, asked}.
   now/coming: aikaisintaan 90 min hälytyksestä, kun hälytys alle 15 h vanha. Päätös 42: tonight-hälytys ja sen klo 22
   jälkeen -sääntö poistettu (vanhaa tonight-riviä ei kysytä). Päätös 58 (16.11.2026): napit näkyvät JOKA kerta, kun
   raportti avataan aikaikkunassa, kunnes käyttäjä vastaa (seen/notSeen/ei_katsonut); X (skipped) ei estä uutta näyttöä
   eikä 'asked' enää rajaa kertaan. */
const TYPES_ALERT = ['now', 'coming'];
const ALERT_SURVEY = {delayMin: 90, maxAgeH: 15};
// Päätös 61 (18.11.2026): paikan nimi ilmoituksen otsikkoon puhelimessa. Taulu ruutu -> nimet laitteessa (palvelin ei
// tunne nimiä, päätökset 14 ja 15). points = [{id, name, lat, lon}] järjestyksessä: oma sijainti ensin, sitten Omat paikat.
// Palauttaa {v: 1, cells: {"<i>_<j>": [nimi, ...]}}; sama nimi kerran ruutua kohti.
function alertNameTable(points){
  const cells = {};
  for(const p of points || []){
    if(!p || !p.name || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const c = alertCell(p.lat, p.lon); if(!c) continue;
    const a = cells[c.key] || (cells[c.key] = []);
    const n = String(p.name).trim(); if(n && !a.includes(n)) a.push(n);
  }
  return {v: 1, cells};
}
// Otsikko nimillä: yksi "A: otsikko", kaksi "A, B: otsikko", yli kaksi "A + n: otsikko"; ei nimiä -> ennallaan.
// SAMA muoto Androidin AlertMessagingService.titleWithNames ja iOS:n NSE (testi vertaa).
function alertTitleWithNames(title, names){
  const n = (names || []).filter(x => x != null && String(x).trim() !== '').map(x => String(x).trim());
  if(!n.length) return title;
  const pre = n.length === 1 ? n[0] : n.length === 2 ? n[0] + ', ' + n[1] : n[0] + ' + ' + (n.length - 1);
  return pre + ': ' + title;
}
// Oikea vastaus (päätös 41). 'skipped' (X) ei ole vastaus: napit näkyvät uudelleen ikkunan sisällä (päätös 58).
const alertAnswered = item => !!item && !!item.answer && item.answer !== 'skipped';
// Päätös 58: X:n 'skipped' lähetetään vasta aikaikkunan jälkeen (Worker hyväksyy yhden vastauksen hälytystä kohti),
// jotta myöhempi oikea vastaus ei hylkäänny kaksoisvastauksena.
const alertSkipSendable = (item, now = Date.now(), cfg = ALERT_SURVEY) =>
  !!item && item.answer === 'skipped' && now - Date.parse(item.sentAt) >= cfg.maxAgeH * 3600e3;
function alertSurveyDue(item, now = Date.now(), cfg = ALERT_SURVEY){
  if(!item || alertAnswered(item) || !TYPES_ALERT.includes(item.type)) return false;
  const t = Date.parse(item.sentAt);
  if(!Number.isFinite(t)) return false;
  return now - t >= cfg.delayMin * 60e3 && now - t < cfg.maxAgeH * 3600e3;
}

// Ilmoituksen napautus (11.11.2026, päätös 36 täsmennetty): kysely napautetun hälytyksen päälle vain, jos sen säännöt
// täyttyvät (alertSurveyDue). force = testiviestin lippu (fcm-test --survey): näkyy aikaikkunasta ja aiemmasta
// kysymisestä/vastauksesta riippumatta (sama testitunniste toistuu). Oikeat hälytykset eivät käytä lippua.
function alertSurveyOnTap(item, now = Date.now(), force = false, cfg = ALERT_SURVEY){
  if(!item) return false;
  return force ? true : alertSurveyDue(item, now, cfg);
}

// Päätös 62 (19.11.2026): revontuliraportin sivut ilmoituskeskuksen hälytysilmoituksista. Yksi sivu hälytysilmoitusta
// kohti: avain = tunniste + lähetysaika (sama aid voi toistua 2 h välein eri luvuilla -> eri sivut). tapped = napautetun
// ilmoituksen data (tai null), delivered = [{id, tag, data}] (FirebaseMessaging.getDeliveredNotifications). Muut kuin
// hälytykset (ei aid/kind/cell/sentAt, esim. Androidin ryhmän yhteenveto) ohitetaan. Napautettu ensin, muut uusin ensin.
// Palauttaa [{key, data, notifs: [{id, tag}], tapped}]; notifs = ilmoituskeskuksen kopiot, jotka poistetaan sivu nähtynä.
const alertNotifKey = d => d && d.aid && d.sentAt ? String(d.aid) + '|' + String(d.sentAt) : null;
const isAlertData = d => !!d && !!d.aid && TYPES_ALERT.includes(d.kind) && /^\d+_\d+$/.test(String(d.cell || '')) &&
  Number.isFinite(Date.parse(d.sentAt));
function alertPages(tapped, delivered){
  const out = [], byKey = new Map();
  const add = (d, n, tap) => {
    if(!isAlertData(d)) return;
    const key = alertNotifKey(d);
    let pg = byKey.get(key);
    if(!pg){ pg = {key, data: d, notifs: [], tapped: !!tap}; byKey.set(key, pg); out.push(pg); }
    if(n && n.id != null && !pg.notifs.some(x => String(x.id) === String(n.id) && (x.tag || '') === (n.tag || '')))
      pg.notifs.push({id: String(n.id), tag: n.tag || ''});
  };
  if(tapped) add(tapped, null, true);
  for(const n of delivered || []) if(n) add(n.data, n, false);
  const first = out.filter(p => p.tapped), rest = out.filter(p => !p.tapped);
  rest.sort((a, b) => Date.parse(b.data.sentAt) - Date.parse(a.data.sentAt) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return [...first, ...rest];
}

// Päätös 63 (20.11.2026): raportin hillitty korostus käyttäjän herkkyysluokan mukaan. Vain Mahdollisuus (>= Nyt-raja) ja
// Bz (<= Bz-raja); samat rajat ja vertailu kuin palvelimella (nowLevel, bzLevel = ALERT_SENS). sens = {now, bz} luokat
// (puuttuva/tuntematon -> Herkkä, alertLevel). Palauttaa {pct: bool, bz: bool}.
function alertReportHighlight(rep, sens){
  // Bz = 10 min liukuva keskiarvo bzm (sama luku kuin Bz-ehdossa, päätös 63 täydennys); puuttuu (vanha hälytys) -> ei korostusta.
  const s = sens || {}, nl = rep ? nowLevel(rep.pct) : null, bl = rep ? bzLevel(rep.bzm) : null;
  return {pct: !!nl && levelAtLeast(nl, alertLevel(s.now)), bz: !!bl && levelAtLeast(bl, alertLevel(s.bz))};
}

// Päätös 67 (21.11.2026): lähdekohtainen raja "ei yhteyttä" -ilmoitukselle (net.partial). Ilmoitus vasta, kun
// NÄKYVÄN datan hakuaika on rajaa vanhempi; rajan alla epäonnistunut haku ei näy käyttäjälle.
// limits.src[id] = minuutit (null = lähde ei koskaan näy ilmoituksessa), limits.key = [[RegExp, min], ...]
// avainkohtaiset poikkeukset (ensimmäinen osuma voittaa), limits.def = muiden lähteiden raja.
// entries = [{id, key, at}] (at = näkyvän datan hakuaika ms, null/0 = ei näkyvää dataa -> ei mukana: netErr hoitaa).
// Palauttaa {ids: ilmoitettavat lähteet (järjestys säilyy), oldest: vanhin ilmoitettava hakuaika (0 = ei mitään),
//            next: seuraava hetki, jolloin jokin raja ylittyy (0 = ei odottavia)}.
/* Yhteyden tila omista hauista (Julkaisutarkistus 2 kohta 4.10, 22.11.2026). Vika: yhden palvelimen virhe ilman
   CORS-otsaketta (esim. NOAA 503) näkyy selaimelle verkkovirheenä -> koko laite merkittiin offline-tilaan ja kaikkien
   lähteiden tallennettu data piilotettiin. Nyt offline vasta, kun selain ilmoittaa yhteyden puuttuvan TAI vähintään
   NET_OFFLINE.minHosts ERI palvelinta on antanut verkkovirheen viimeisimmän onnistuneen vastauksen (mikä tahansa
   palvelin) jälkeen. errAt = Map palvelin -> viimeisin verkkovirhe (ms), lastOk = viimeisin vastaus (ms). */
/* JS-virheraportointi (päätös 84, 22.11.2026). Sovellus lähettää omalle Workerille (workers/virheet) VAIN virhetekstin, pinon,
   sovelluksen version ja alustan; ei laitetunnistetta eikä sijaintia. errSanitize = SAMA kuin workers/virheet/src/virhe.js
   sanitize (testi tests/virheet-worker.test.mjs vertaa): osoitteista tiedostonimi, desimaaliluvut ja pitkät numerot -> #.
   Laitekohtaiset rajat ERR_REPORT (istunto, vuorokausi, sama virhe kerran istunnossa). */
const ERR_REPORT = {sessionMax: 3, dayMax: 10, msgMax: 300, stackMax: 2000};
const ERR_URL_RE = /\b(?:https?|capacitor|file|blob):\/\/[^\s)'"]+/g;
function errSanitize(s, max){
  let t = String(s == null ? '' : s);
  t = t.replace(ERR_URL_RE, u => { const m = /([^/?#]+)(?:[?#].*)?$/.exec(u); return m ? m[1] : 'url'; });
  t = t.replace(/-?\d+\.\d{3,}/g, '#').replace(/\d{6,}/g, '#');
  t = t.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  return t.length > max ? t.slice(0, max) : t;
}
// Lähetetäänkö: st = {day, n} (laitteen vuorokausilaskuri), sent = istunnossa lähetetyt avaimet (Set).
// Palauttaa {send, body, st} -> kutsuja tallentaa st:n ja lisää avaimen sent-joukkoon.
function errReportDecide(msg, stack, ver, platform, st, sent, now, cfg = ERR_REPORT){
  const m = errSanitize(msg, cfg.msgMax).trim();
  if(!m || m === 'Script error.') return {send: false};
  const day = new Date(now).toISOString().slice(0, 10);
  const cur = st && st.day === day ? st : {day, n: 0};
  const key = m + '|' + String(stack || '').split('\n')[0];
  if(sent.has(key) || sent.size >= cfg.sessionMax || cur.n >= cfg.dayMax) return {send: false};
  return {send: true, key, st: {day, n: cur.n + 1},
    body: {msg: m, stack: errSanitize(stack, cfg.stackMax), ver: String(ver), platform: ['ios', 'android'].includes(platform) ? platform : 'web'}};
}
const NET_OFFLINE = {minHosts: 2};
function netOfflineFrom(errAt, lastOk, onLine, cfg = NET_OFFLINE){
  if(onLine === false) return true;
  let n = 0;
  for(const at of (errAt && errAt.values ? errAt.values() : [])) if(at > (lastOk || 0)) n++;
  return n >= cfg.minHosts;
}
// Datan varajakelu (päätös 106, 30.11.2026): data/-polut ensin GitHub Pagesista (base), virheessä tai aikakatkaisussa
// (DATA_MIRROR.primaryTimeoutMs) sama polku varaosoitteesta (Cloudflare R2, data.suniapps.com). Kun pääosoite on
// todettu alhaalla (verkkovirhe, aikakatkaisu tai 5xx), se muistetaan istunnon ajan: varaosoite ensin, pääosoite sen
// varana. 4xx (esim. puuttuva tiedosto) kokeilee varaosoitetta tälle haulle, mutta ei merkitse pääosoitetta alhaalla.
const DATA_MIRROR = {base: 'https://data.suniapps.com/', primaryTimeoutMs: 6000};
function dataFetchPlan(u, o = {}){
  const base = o.base || '', isData = /^data\//.test(u);
  const primary = {url: base && isData ? base + u : u, mirror: false};   // = dataUrl()
  if(!o.mirror || !base || !isData) return [primary];
  const m = {url: o.mirror + u, mirror: true};
  if(o.blockPrimary) return [m];
  return o.primaryDown ? [m, primary] : [primary, m];
}
// kind: 'network' | 'timeout' | HTTP-tilakoodi. true = pääosoite alhaalla istunnon ajan.
function dataPrimaryDown(kind){
  return kind === 'network' || kind === 'timeout' || (typeof kind === 'number' && (kind >= 500 || kind === 408 || kind === 429));
}
const NET_NOTICE = {
  src: {spacewx: 30, ovation: 30, kp: 60, clouds: 180, wind: 180, sat: 30, kp27: null, e7d: null},   // sat: vaihe 3 (4.6), kuva 10 min välein
  // kp27 ja e7d (1.0.1): null = ei net.partial-ilmoitusta (27 vrk:n ennusteella oma rivi week.kp27Err, 7 vrk -ruuduilla "Ei dataa").
  key: [[/noaa-planetary-k-index(-forecast)?\.json/, 180]],   // Kp:n 3 h jaksot ja ennuste: päivittyvät 3 h välein
  def: 60,
};
function netNoticeLimitMin(id, key, limits){
  const L = limits || NET_NOTICE;
  for(const [re, min] of L.key || []) if(re.test(String(key))) return min;
  return Object.prototype.hasOwnProperty.call(L.src || {}, id) ? L.src[id] : L.def;
}
function netNoticeStale(entries, now, limits){
  const ids = [];
  let oldest = Infinity, next = Infinity;
  for(const e of entries || []){
    if(!e || !e.at) continue;
    const min = netNoticeLimitMin(e.id, e.key, limits);
    if(min == null) continue;
    const due = e.at + min * 60e3;
    if(now >= due){ if(!ids.includes(e.id)) ids.push(e.id); oldest = Math.min(oldest, e.at); }
    else next = Math.min(next, due);
  }
  return {ids, oldest: ids.length ? oldest : 0, next: next === Infinity ? 0 : next};
}

/* ══ AURORA ATLAS GUIDE (1. versio Dev-versioon, 30.11.2026, päätökset 108–114, ARCHITECTURE.md §9) ══
   Analyysi puhelimessa: karkea rajaus linnuntietä -> jokaiselle paikalle tunneittain Kp-% × pilvettömyys × pimeys
   × kuukerroin (sama kaava kuin computeNight + kuu) -> ajoaika (1. versio: ARVIO linnuntiestä) -> enintään 8 paikkaa
   >= 5 km välein suunnittain. Puhtaita funktioita; datalähteet (pilvet, Kp) argumentteina kuten computeNight. */
const GUIDE = {
  driveMin: [30, 360], driveStep: 30,      // ajoaika yhteen suuntaan, min
  windows: {evening: [17, 24], night: [0, 5]},   // puhelimen kellonaikaa; 'dark' = koko pimeä aika (darkPeriod lähtöpaikassa)
  // 14.12.2026 (Pekka): aikaikkuna kahden kahvan liukusäätimellä, tasatunnit 17–05 (29 = seuraavan päivän 05), oletus koko väli.
  windowRange: {min: 17, max: 29, def: [17, 29]},
  crudeKmh: 90,                // karkea rajaus: linnuntie / tämä nopeus <= ajoaika (mikään reitti ei ole nopeampi)
  detour: 1.3,                 // ajoajan ARVIO: linnuntie × kerroin = tiematka
  kmh: 70,                     // ... / keskinopeus (ajoneuvovalinta poistettu versiossa 2)
  maxPlaces: 4, minSepKm: 5,   // päätös 110; 14.12.2026 (Pekka): enintään 4 ehdotusta (ennen 8), varapaikka niiden lisäksi
  hideNearOwnKm: 0.3,          // päätös 111
  moonMaxCut: 0.15, moonFullAlt: 20,   // kuu vähentää enintään 15 % (täysikuu vähintään 20° korkeudella)
  parkMaxM: 150, laavuMaxM: 1000,      // "Pysäköinti" / "Laavu lähellä" -rajat (aineistossa 3000 = ei löytynyt)
  parkSrc: ['parkkipaikka', 'levähdysalue'],   // lähde itse on pysäköintipaikka -> "Pysäköinti" aina
  glowClear: 0, glowStrong: 10,        // kajo_vahennys: 0 ei valosaastetta, 1–9 lievää, >= 10 selvää
  dirs: ['n', 'e', 's', 'w'],
  /* Versio 3 (1.12.2026, päätökset 142–144). OLETUS-arvot: säde ja painot tarkistetaan jälkitarkistuksella (päätös 147). */
  block: {dirs: 8, ringMin: 60, top: 6, radial: [0.25, 0.5, 0.75], angular: [-0.25, 0, 0.25]},   // aluetaso: 8 suuntaa × 1 h renkaat, 3 × 3 näytettä lohkon keskialueelta, parhaat 6 lohkoa
  cloud: {snapDeg: 0.02,                     // näytteet 0,02° × 0,04° ruudukkoon (n. 2 km): lähekkäiset paikat jakavat näytteet
    agreePct: 50},                           // malli "näyttää selkeää", kun kokonaispilvisyys on alle tämän (paikan oma ruutu, päätös 153: sektori poistettu)
  /* Päätös 153 (7.12.2026): suunnan arvo = varasuunnitelma. Kaikki OLETUS-arvoja, kalibroidaan jälkitarkistuksella. */
  plan: {sepKm: 15,            // varapaikat lasketaan vain, jos ne ovat vähintään näin kaukana toisistaan (pilvimallien tarkkuus 5–28 km)
    cap: 3,                    // erillisten selkeiden paikkojen katto järjestyksessä
    minPts: 50,                // laaturaja vaiheen 1 esilasketuille paikoille (omat aina mukana); jos mikään ei läpäise, käytetään kaikkia
    cloudMargin: 10,           // vaihe 2: paikka pois, jos pilvisyys on yli näin monta %-yks. alueen parhaan yläpuolella
    farMin: 30,                // ensimmäiseen paikkaan yli tämän ajoa -> nauhaan ajomatka katkoviivana
    backupBelow: 2,            // alle näin monta erillistä selkeää paikkaa -> varasuunnitelma toisesta suunnasta
    backupMinKm: 50,           // 14.12.2026 (Pekka): varasuunnitelman paikka vähintään näin kaukana kaikista nauhan paikoista, muuten ei varasuunnitelmaa
    otherDirs: 2,              // muut suunnat korttina
    maxDots: 2000},            // skannausanimaation pisteitä enintään (vain esitys)
  scoreMax: 3000,              // pisteytettäviä esilaskettuja paikkoja enintään: jos valituissa lohkoissa on enemmän, harvennetaan ruuduittain (paras seulontapistemäärä ruutua kohden)
  agreeMinModels: 2,           // päätös 148: täysi yksimielisyys vaatii vähintään näin monta mallia (yhden mallin "1/1" ei ole yksimielisyyttä)
  ownTiePct: 2,                // päätös 143: oma paikka voittaa, jos esilaskettu alle 5 km:n päässä on enintään näin paljon parempi
};
function guideBearing(lat1, lon1, lat2, lon2){
  const r = Math.PI / 180, dl = (lon2 - lon1) * r;
  const y = Math.sin(dl) * Math.cos(lat2 * r), x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dl);
  return (Math.atan2(y, x) / r + 360) % 360;
}
// Neljä pääsuuntaa, kukin ±45°.
function guideDir(bearing){ return GUIDE.dirs[Math.floor((((bearing % 360) + 360) % 360 + 45) / 90) % 4]; }
// Kuukerroin 0,85..1: valaistu osuus × korkeus (0° -> 0, >= moonFullAlt -> 1).
function guideMoonFactor(date, lat, lon){
  const m = moonPos(date, lat, lon);
  return 1 - GUIDE.moonMaxCut * m.illum * clamp(m.alt / GUIDE.moonFullAlt, 0, 1);
}
function guideDriveEstMin(km){ return km * GUIDE.detour / GUIDE.kmh * 60; }
/* Reitti osuuksittain (14.12.2026, Pekka): koko reitin haku kaatuu, jos yksikin piste on reitityspalvelulle liian kaukana tiestä
   -> haetaan osuudet erikseen ja kootaan. pts [[lon, lat], ...]; legs[i] = osuuden pts[i] -> pts[i+1] vastaus {c, w, km, min} tai null.
   Puuttuva osuus = suora viiva edellisen osuuden lopusta seuraavaan pisteeseen (straight: true). Palauttaa saman muodon kuin
   reitti-Worker {c, w, km, min, legs: [{km, min, straight}]} + straight (osuuksien määrä) tai null, jos yksikään osuus ei onnistunut. */
function guideRouteStitch(pts, legs){
  if(!Array.isArray(pts) || pts.length < 2 || !Array.isArray(legs) || legs.length !== pts.length - 1 || !legs.some(Boolean)) return null;
  const c = [], w = [0], out = [];
  let km = 0, min = 0, minOk = true, straight = 0;
  legs.forEach((l, i) => {
    if(l && Array.isArray(l.c) && l.c.length > 1){
      for(const q of l.c) c.push(q);   // osuus alkaa reitityspalvelun tiepisteestä (ei pts[i]:stä)
      const lk = l.km != null ? l.km : 0;
      km += lk; if(l.min != null) min += l.min; else minOk = false;
      out.push({km: lk, min: l.min != null ? l.min : null});
    }else{
      if(!c.length) c.push(pts[i]);
      const a = c[c.length - 1], b = pts[i + 1], lk = Math.round(distKm(a[1], a[0], b[1], b[0]) * 10) / 10;
      c.push(b); km += lk; minOk = false; straight++;
      out.push({km: lk, min: null, straight: true});
    }
    w.push(c.length - 1);
  });
  return {c, w, km: Math.round(km * 10) / 10, min: minOk ? min : null, legs: out, straight};
}
// Pysäköinti: 'yes' (lähde on parkkipaikka tai levähdysalue), {m} (pysäköinti enintään parkMaxM päässä) tai null (ei tietoa).
function guideParking(c){
  if(GUIDE.parkSrc.includes(c.src)) return 'yes';
  return c.parkM != null && c.parkM <= GUIDE.parkMaxM ? {m: c.parkM} : null;
}
function guideGlowClass(v){ return !(v > GUIDE.glowClear) ? 'none' : v >= GUIDE.glowStrong ? 'strong' : 'mild'; }
/* Aikaikkuna: {from, to, hours:[Date tasatunnit], extra: Date (ikkunan jälkeinen tunti, vain "+1 h" -arvoon)} tai null.
   ilta/yö = seuraava kellonaikaväli, joka ei ole vielä päättynyt (puhelimen aika, kuten kaikki sovelluksen kellonajat);
   dark = lähtöpaikan pimeä jakso (nyt tai seuraava), enintään NIGHT_CFG.maxHours. */
// Aikaikkuna [alku, loppu] tunteina (17..29, alku < loppu) tai nimetty ikkuna; muuten null.
function guideWindowRange(kind){
  if(Array.isArray(kind)){
    const R = GUIDE.windowRange, a = kind[0], b = kind[1];
    return Number.isInteger(a) && Number.isInteger(b) && a >= R.min && b <= R.max && a < b ? [a, b] : null;
  }
  return GUIDE.windows[kind] || null;
}
function guideWindow(kind, now, lat, lon){
  const H = 3600e3, t0 = now.getTime();
  let from, to;
  if(kind === 'dark'){
    const p = darkPeriod(lat, lon, now);
    if(p.none) return null;
    from = p.now || p.all ? t0 : p.from.getTime();
    to = Math.min(p.to && !p.all ? p.to.getTime() : Infinity, from + NIGHT_CFG.maxHours * H);
  }else{
    const w = guideWindowRange(kind);
    if(!w) return null;
    for(let d = -1; d <= 1; d++){
      const a = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, w[0]).getTime();
      const b = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, w[1]).getTime();
      if(b > t0){ from = Math.max(a, t0); to = b; break; }
    }
  }
  const hours = [];
  for(let t = Math.floor(from / H) * H; t < to; t += H) hours.push(new Date(t));
  if(!hours.length) return null;
  return {kind, from: new Date(from), to: new Date(to), hours, extra: new Date(hours[hours.length - 1].getTime() + H)};
}
// Piste suunnassa bearing (astetta pohjoisesta) etäisyydellä km (isoympyrä, sama säde kuin distKm).
function guideDest(lat, lon, bearing, km){
  const r = Math.PI / 180, d = km / 6371, b = bearing * r, la = lat * r;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
  return {lat: la2 / r, lon: lon + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2)) / r};
}
const guideMedian = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null; };
const guideNum = v => { if(v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const guideTrue = v => v === true || v === 1 || /^(1|true|kyll[äa]|k|yes|y|x)$/i.test(String(v == null ? '' : v).trim());
// GeoJSON (WGS84, taso ehdokaspaikat_v2) -> paikat. Kenttien arvot luetaan väljästi (1. testitiedosto).
function guideParsePlaces(gj){
  const out = [];
  for(const f of (gj && gj.features) || []){
    const g = f && f.geometry, p = (f && f.properties) || {};
    if(!g || g.type !== 'Point' || !Array.isArray(g.coordinates)) continue;
    const lon = +g.coordinates[0], lat = +g.coordinates[1];
    if(!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const road = p.tieyhteys == null ? '' : String(p.tieyhteys);
    const dir = guideNum(p.sektori_suunta);   // sektorin keskisuunta asteina pohjoisesta (−90…+90 tai 0–360); puuttuu 1. testitiedostosta
    out.push({kind: 'pre', lat, lon, name: p.nimi ? String(p.nimi).trim() : '', pts: guideNum(p.pisteet) || 0, src: p.lahde == null ? '' : String(p.lahde).trim().toLowerCase(),
      sector: guideNum(p.sektori_deg), sectorDir: dir == null ? null : ((dir % 360) + 360) % 360,
      open: p.aukea == null || p.aukea === '-' ? '' : String(p.aukea).trim().toLowerCase(), roadM: guideNum(p.tie_m),
      // talvitie (päätös 144): kenttä 0/1; vanhassa tiedostossa ilman kenttää päätellään tekstistä eikä suodateta (winterField false)
      winter: p.talvitie != null ? guideTrue(p.talvitie) : /talvi/i.test(road) || guideTrue(p.tieyhteys), winterField: p.talvitie != null, road, laavuM: guideNum(p.laavu_m), parkM: guideNum(p.pysakointi_m),
      lit: guideTrue(p.katuvaloalue), glow: guideNum(p.kajo_vahennys) || 0});
  }
  return out;
}
/* Pilvisyys = mallien mediaani (päätös 142). src.cloudsAt(lat, lon, at) -> {vals: [pilvisyys-% malleittain], loading} (vain
   mallit samassa järjestyksessä, puuttuva null); vanha src.cloudAt (yksi malli) kelpaa myös. Näytteet napsautetaan ruudukkoon ja
   muistetaan (ruutu × tunti): {med, k, n} = mediaani, selkeää (< agreePct) näyttävien mallien määrä ja mallien määrä; null = ei dataa.
   partial = true: latautuva malli lasketaan puuttuvaksi (aikakatkaisun jälkeen). */
function guideSky(src, times, partial){
  const C = GUIDE.cloud, memo = new Map(), sky = {loading: false, samples: 0, models: 0};
  sky.ij = (lat, lon) => [Math.round(lat / C.snapDeg), Math.round(lon / (2 * C.snapDeg))];
  sky.cell = (i, j, hi) => {
    const key = (i * 16384 + j + 8192) * 64 + hi;
    let v = memo.get(key);
    if(v !== undefined) return v;
    const lat = i * C.snapDeg, lon = j * 2 * C.snapDeg;
    let vals, loading = false;
    if(src.cloudsAt){ const m = src.cloudsAt(lat, lon, times[hi]) || {vals: [], loading: true}; vals = m.vals || []; loading = !!m.loading; }
    else{ const c = src.cloudAt(lat, lon, times[hi]); loading = c === undefined; vals = c ? [c.pct] : []; }
    sky.samples++;
    if(loading && !partial){ sky.loading = true; return null; }   // ei muistiin: kysytään uudelleen seuraavalla kierroksella
    const mv = vals.map(x => x != null && Number.isFinite(x) ? x : null);   // malleittain (sama järjestys kuin lähteellä; puuttuva = null)
    vals = mv.filter(x => x != null);
    v = vals.length ? {med: guideMedian(vals), k: vals.filter(x => x < C.agreePct).length, n: vals.length, mv} : null;
    if(v && v.n > sky.models) sky.models = v.n;
    memo.set(key, v);
    return v;
  };
  sky.at = (lat, lon, hi) => { const p = sky.ij(lat, lon); return sky.cell(p[0], p[1], hi); };
  return sky;
}
// Paikan pilvisyys tunnille hi (päätös 153: paikan oma ruutu, mallien mediaani; sektori poistettu): {cloud, agree: {k, n}} tai null.
function guidePlaceSky(sky, ij, hi){
  const v = sky.cell(ij[0], ij[1], hi);
  return v ? {cloud: v.med, agree: {k: v.k, n: v.n, mv: v.mv}} : null;   // mv = pilvisyys malleittain (paikkakortin mallirivit, 14.12.2026)
}
// Aurinko ja kuu muuttuvat hitaasti paikan mukaan: muistetaan 0,1°:n ruutu × tunti.
function guideEnv(times){
  const memo = new Map();
  return (lat, lon, hi) => {
    const key = (Math.round(lat * 10) * 4096 + Math.round(lon * 10) + 2048) * 64 + hi;
    let v = memo.get(key);
    if(!v){ v = {dark: darknessFactor(sunAltitude(times[hi], lat, lon)), moon: guideMoonFactor(times[hi], lat, lon)}; memo.set(key, v); }
    return v;
  };
}
/* Paikan tunnit ikkunan tunneille + extra: [{t, at, cloud, agree, clear, sky, chance}].
   cloud = paikan ruudun pilvisyys (mallien mediaani); clear = pilvettömyys × kuukerroin; sky = clear × pimeys (tunnin valinta ja järjestys);
   chance = Kp-% × läpäisy(cloud) × pimeys × kuu (prosentti ja luokat kuten muualla sovelluksessa). null = ei dataa.
   from = ensimmäinen laskettava tunti (tunnit, joihin ei ehdi, jätetään laskematta). */
function guideHours(lat, lon, win, now, src, o = {}){
  const times = o.times || guideTimes(win, now), sky = o.sky || guideSky(src, times), env = o.env || guideEnv(times);
  const ij = o.ij || sky.ij(lat, lon), mlat = magLat(lat, lon), out = [];
  for(let hi = 0; hi < times.length; hi++){
    const t = hi < win.hours.length ? win.hours[hi] : win.extra, at = times[hi];
    if(hi < (o.from || 0)){ out.push({t, at, cloud: null, clear: null, sky: null, chance: null, skip: true}); continue; }
    const s = guidePlaceSky(sky, ij, hi), blk = src.kpBlockAt(at), e = env(lat, lon, hi);
    const base = s && blk ? visibilityIndex(kpVisibility(blk.kp, mlat).p, cloudTransmit(s.cloud), e.dark) : null;
    const clear = s ? (100 - s.cloud) * e.moon : null;
    out.push({t, at, cloud: s ? Math.round(s.cloud) : null, agree: s ? s.agree : null,
      dark: e.dark, clear, sky: clear == null ? null : clear * e.dark, chance: base == null ? null : Math.round(base * e.moon)});
  }
  out.loading = sky.loading;
  return out;
}
function guideTimes(win, now){ const t0 = now.getTime(); return [...win.hours, win.extra].map(t => new Date(Math.max(t.getTime(), t0))); }
// Ensimmäinen tunti, jona ehtii perille (tunti, jonka aikana saavutaan, lasketaan mukaan); hours.length - 1, jos ei ehdi ikkunaan.
function guideFirstHour(hours, earliest){
  const H = 3600e3, n = hours.length - 1;
  for(let i = 0; i < n; i++) if(hours[i].t.getTime() + H > earliest) return i;
  return n;
}
/* Paras saapumishetki (päätös 142): tunti, jona ehtii perille ja jonka taivas (pilvettömyys × kuu × pimeys) saapuessa ja tunnin
   päästä on keskimäärin selkein. Kp EI vaikuta valintaan eikä järjestykseen (Kp ja pimeys ovat yön otsikossa); prosentti pct
   lasketaan kuten ennen. {i, at, pct, pct1, clear, clear1, rank, agree} tai null. */
function guideBestArrival(hours, earliest){
  const H = 3600e3, n = hours.length - 1;   // viimeinen = extra
  let best = null;
  for(let i = 0; i < n; i++){
    const h = hours[i];
    if(h.sky == null || h.t.getTime() + H <= earliest) continue;
    const s1 = hours[i + 1].sky, rank = s1 == null ? h.sky : (h.sky + s1) / 2;
    if(!best || rank > best.rank) best = {i, at: new Date(Math.max(h.t.getTime(), earliest)), pct: h.chance, pct1: hours[i + 1].chance,
      clear: Math.round(h.clear), clear1: hours[i + 1].clear == null ? null : Math.round(hours[i + 1].clear), rank, agree: h.agree || null};
  }
  return best;
}
// Täysi yksimielisyys (päätös 148): kaikki saatavilla olevat mallit (vähintään agreeMinModels) näyttävät selkeää.
/* Saapuminen kiinteälle tunnille hi (korjaus 8.12.2026): nauhan helmet arvioidaan suunnan aukon tunnilla ja varapaikka varasuunnitelman
   tunnilla, jotta kaikki rivit kertovat saman hetken (ennen kukin paikka valitsi oman tuntinsa -> perillä 23.00–03.00 sekaisin).
   Sama muoto kuin guideBestArrival. */
function guideAtHour(hours, hi, earliest){
  const H = 3600e3, h = hours[hi], h1 = hours[hi + 1];
  if(!h || h.sky == null || h.t.getTime() + H <= earliest) return guideBestArrival(hours, earliest);
  const rank = h1 && h1.sky != null ? (h.sky + h1.sky) / 2 : h.sky;
  return {i: hi, at: new Date(Math.max(h.t.getTime(), earliest)), pct: h.chance, pct1: h1 ? h1.chance : null,
    clear: Math.round(h.clear), clear1: h1 && h1.clear != null ? Math.round(h1.clear) : null, rank, agree: h.agree || null, fixed: true};
}
function guideUnanimous(agree){ return !!agree && agree.n >= GUIDE.agreeMinModels && agree.k === agree.n; }
/* Aluetaso (päätös 142): lähtöpaikan ympäristö 8 suuntaan ja 1 h ajoaikarenkaisiin (ympyröitä; ajoaika-arvio linnuntie × 1,3 / 70 km/h).
   Jokaiselle lohkolle tunneittain pilvisyys 3 × 3 näytteestä lohkon keskialueelta; score = parhaan saapumisen jälkeisen tunnin
   taivas (pilvettömyys × kuu × pimeys), pct = saman tunnin prosentti (luokka aluekarttaan). */
function guideBlocks(origin, limit, win, now, src, sky, env){
  const B = GUIDE.block, ringKm = B.ringMin / 60 * GUIDE.kmh / GUIDE.detour, maxKm = limit / 60 * GUIDE.kmh / GUIDE.detour;
  const nR = Math.max(1, Math.ceil(limit / B.ringMin)), step = 360 / B.dirs, H = 3600e3, t0 = now.getTime(), times = guideTimes(win, now), out = [];
  for(let r = 0; r < nR; r++){
    const k0 = r * ringKm, k1 = Math.min((r + 1) * ringKm, maxKm);
    for(let d = 0; d < B.dirs; d++){
      const b = {ring: r, dir: d, k0, k1, b0: d * step - step / 2, b1: d * step + step / 2, n: 0, own: 0, used: false, score: null, pct: null, clear: null, cloud: null, at: null};
      const pts = [];
      for(const fr of B.radial) for(const fb of B.angular) pts.push(guideDest(origin.lat, origin.lon, d * step + fb * step, k0 + fr * (k1 - k0)));
      const mid = pts[(pts.length - 1) / 2], mlat = magLat(mid.lat, mid.lon), earliest = t0 + guideDriveEstMin((k0 + k1) / 2) * 60e3;
      for(let hi = 0; hi < win.hours.length; hi++){
        if(win.hours[hi].getTime() + H <= earliest) continue;
        let sum = 0, n = 0;
        for(const p of pts){ const v = sky.at(p.lat, p.lon, hi); if(v){ sum += v.med; n++; } }
        if(!n) continue;
        const cloud = sum / n, e = env(mid.lat, mid.lon, hi), clear = (100 - cloud) * e.moon, score = clear * e.dark;
        if(b.score == null || score > b.score){
          const blk = src.kpBlockAt(times[hi]), base = blk ? visibilityIndex(kpVisibility(blk.kp, mlat).p, cloudTransmit(cloud), e.dark) : null;
          Object.assign(b, {score, clear: Math.round(clear), cloud: Math.round(cloud), pct: base == null ? null : Math.round(base * e.moon), at: win.hours[hi]});
        }
      }
      out.push(b);
    }
  }
  out.ringKm = ringKm; out.maxKm = maxKm; out.rings = nR;
  return out;
}
/* ── Päätös 153 (7.12.2026): kaksi vaihetta, suunnan arvo = varasuunnitelma ──
   Vaihe 1, suunta: alue = aluetason lohko (8 suuntaa × 1 h ajoaikarengas). Jokaiselle tunnille ja jokaiselle mallille erikseen
   valitaan ahneesti selkeimmät paikat niin, että ne ovat >= plan.sepKm toisistaan (lähekkäiset paikat saavat mallissa lähes saman
   pilvisyyden, joten niitä ei lasketa erillisiksi varapaikoiksi), ja lasketaan, moniko niistä on selkeä (< agreePct), katto plan.cap.
   Järjestys: (1) mallien määrä, joissa alueella >= 1 selkeä paikka, (2) erillisten selkeiden paikkojen määrän mediaani malleista,
   (3) alueen paikkojen mediaanipilvisyys, (4) lähempi rengas. Paikka lasketaan tunnille vain, jos sinne ehtii (ajoaika-arvio). */
const GUIDE_DIR8 = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
// Alueen arvo tunnille hi: {hi, k, n, cnt, med, per: [erillisiä selkeitä malleittain]} tai null (ei dataa).
function guideRegionHour(list, hi, sky){
  const P = GUIDE.plan, A = GUIDE.cloud.agreePct, vs = [], meds = [];
  for(const c of list){
    if(hi < c.firstH) continue;
    const v = sky.cell(c.ij[0], c.ij[1], hi);
    if(v){ vs.push([c, v]); meds.push(v.med); }
  }
  if(!vs.length) return null;
  const nm = Math.max(...vs.map(x => x[1].mv.length)), per = [];
  for(let m = 0; m < nm; m++){
    const arr = vs.filter(x => x[1].mv[m] != null && x[1].mv[m] < A).sort((a, b) => a[1].mv[m] - b[1].mv[m] || (b[0].pts || 0) - (a[0].pts || 0));
    if(!vs.some(x => x[1].mv[m] != null)){ per.push(null); continue; }   // malli puuttuu alueelta
    const got = [];
    for(const [c] of arr){
      if(got.length >= P.cap) break;
      if(got.every(q => distKm(q.lat, q.lon, c.lat, c.lon) >= P.sepKm)) got.push(c);
    }
    per.push(got.length);
  }
  const have = per.filter(x => x != null);
  return {hi, k: have.filter(x => x > 0).length, n: have.length, cnt: guideMedian(have) || 0, med: guideMedian(meds), per};
}
const guideRegionCmp = (a, b) => b.k - a.k || b.cnt - a.cnt || a.med - b.med || a.ring - b.ring || a.hi - b.hi;
/* Vaihe 1 + 2 + esityksen tiedot. pool = ajoajan sisällä olevat paikat (omat + esilasketut, c.block, c.km, c.driveMin asetettu).
   Palauttaa {none, region, hi, k, n, cnt, med, window, beads, transitMin, far, maxStepMin, backup, either, single, others, keepDirs, dirs, dots}. */
function guidePlan(origin, pool, blocks, win, now, sky){
  const P = GUIDE.plan, H = 3600e3, t0 = now.getTime(), nH = win.hours.length, A = GUIDE.cloud.agreePct;
  for(const c of pool){
    c.ij = sky.ij(c.lat, c.lon);
    const earliest = t0 + c.driveMin * 60e3;
    c.firstH = nH; for(let i = 0; i < nH; i++) if(win.hours[i].getTime() + H > earliest){ c.firstH = i; break; }
  }
  let qual = pool.filter(c => c.kind === 'own' || (c.pts || 0) >= P.minPts);
  if(!qual.length) qual = pool;
  // alueet: lohkot, joissa on paikkoja; paras tunti kullekin
  const regions = [];
  for(const b of blocks){
    const list = qual.filter(c => c.block === b);
    if(!list.length) continue;
    let best = null;
    const byH = [];
    for(let hi = 0; hi < nH; hi++){
      const e = guideRegionHour(list, hi, sky);
      byH.push(e);
      if(e && (!best || guideRegionCmp({...e, ring: 0}, {...best, ring: 0}) < 0)) best = e;
    }
    if(best) regions.push({...best, block: b, ring: b.ring, dir: b.dir, list, byH});
  }
  if(!regions.length) return null;
  regions.sort(guideRegionCmp);
  const R = regions[0];
  // Vaihe 2 (korjaus 8.12.2026, Pekka): helmiksi VAIN paikat, jotka ainakin yksi malli näyttää selkeinä aukon tunnilla R.hi; järjestys
  // selkeää näyttävien mallien määrä, oma paikka, laatu. Ennen helmet valittiin laadun mukaan pilvisyydestä riippumatta -> helmet 0/4 mallia.
  // Jos alueella ei ole selkeää (none), vanha tapa: laatu, pilvisyys vain rajana.
  const at = c => { const v = c.firstH <= R.hi ? sky.cell(c.ij[0], c.ij[1], R.hi) : null; return v; };
  const withV = R.list.map(c => [c, at(c)]).filter(x => x[1]);
  const bestMed = Math.min(...withV.map(x => x[1].med));
  const clearV = withV.filter(x => x[1].k > 0 && x[1].med <= bestMed + P.cloudMargin);   // pilvisyys yhä rajana (cloudMargin)
  const keep = (clearV.length ? clearV.sort((a, b) => b[1].k - a[1].k || (b[0].kind === 'own') - (a[0].kind === 'own') || (b[0].pts || 0) - (a[0].pts || 0) || a[1].med - b[1].med)
    : withV.filter(x => x[1].med <= bestMed + P.cloudMargin).sort((a, b) => (b[0].kind === 'own') - (a[0].kind === 'own') || (b[0].pts || 0) - (a[0].pts || 0) || a[0].km - b[0].km)).map(x => x[0]);
  const sel = [];
  for(const c of keep){
    if(sel.length >= GUIDE.maxPlaces) break;
    if(sel.every(q => distKm(q.lat, q.lon, c.lat, c.lon) >= GUIDE.minSepKm)) sel.push(c);
  }
  // Kokeilujärjestys: paras laatu ensin, sitten aina lähin jäljellä oleva (lyhyt siirtymä, OLETUS).
  const beads = sel.length ? [sel[0]] : [], rest = sel.slice(1);
  while(rest.length){
    const last = beads[beads.length - 1];
    let bi = 0;
    rest.forEach((c, i) => { if(distKm(last.lat, last.lon, c.lat, c.lon) < distKm(last.lat, last.lon, rest[bi].lat, rest[bi].lon)) bi = i; });
    beads.push(rest.splice(bi, 1)[0]);
  }
  let maxStep = 0;
  beads.forEach((c, i) => {
    c.num = i + 1;
    const others = beads.filter(q => q !== c);
    const nb = others.length ? others.reduce((m, q) => distKm(c.lat, c.lon, q.lat, q.lon) < distKm(c.lat, c.lon, m.lat, m.lon) ? q : m) : null;
    c.nearest = nb ? {num: null, ref: nb, min: guideDriveEstMin(distKm(c.lat, c.lon, nb.lat, nb.lon))} : null;
    if(i) maxStep = Math.max(maxStep, guideDriveEstMin(distKm(beads[i - 1].lat, beads[i - 1].lon, c.lat, c.lon)));
  });
  for(const c of beads) if(c.nearest) c.nearest.num = c.nearest.ref.num;
  const transitMin = beads.length ? Math.min(...beads.map(c => c.driveMin)) : 0;
  // Aukon aikaikkuna: yhtenäiset tunnit parhaan ympärillä, joina vähintään puolet malleista (tai parhaan tunnin määrä) näkee selkeää.
  const need = Math.max(1, Math.min(R.k, Math.ceil(R.n / 2)));
  let a = R.hi, z = R.hi;
  const okH = i => R.byH[i] && R.byH[i].k >= need;
  if(R.k > 0){ while(a > 0 && okH(a - 1)) a--; while(z < nH - 1 && okH(z + 1)) z++; }
  const window = {from: new Date(Math.max(win.hours[a].getTime(), t0 + transitMin * 60e3)), to: new Date(Math.min(win.hours[z].getTime() + H, win.to.getTime()))};
  if(window.to <= window.from) window.to = new Date(window.from.getTime() + H);
  // Varasuunnitelma toisesta suunnasta, jos alueella on alle backupBelow erillistä selkeää paikkaa.
  let backup = null, either = null;
  if(R.cnt < P.backupBelow){
    const B = regions.find(x => x.dir !== R.dir && x.k > 0);
    if(B){
      const bv = B.list.filter(c => beads.every(q => distKm(c.lat, c.lon, q.lat, q.lon) >= P.backupMinKm))   // 14.12.: ei pääsuunnan paikkojen seassa
        .map(c => [c, c.firstH <= B.hi ? sky.cell(c.ij[0], c.ij[1], B.hi) : null]).filter(x => x[1]);
      const bc = bv.filter(x => x[1].k > 0);   // korjaus 8.12.: varapaikka selkeistä (eniten malleja), muuten laadun mukaan
      const bm = Math.min(...bv.map(x => x[1].med));
      const bp = (bc.length ? bc.sort((p, q) => q[1].k - p[1].k || (q[0].kind === 'own') - (p[0].kind === 'own') || (q[0].pts || 0) - (p[0].pts || 0) || p[1].med - q[1].med)
        : bv.filter(x => x[1].med <= bm + P.cloudMargin).sort((p, q) => (q[0].kind === 'own') - (p[0].kind === 'own') || (q[0].pts || 0) - (p[0].pts || 0) || p[0].km - q[0].km)).map(x => x[0])[0];
      if(bp){
        bp.alt = true;
        backup = {region: B, dir: GUIDE_DIR8[B.dir], k: B.k, n: B.n, cnt: B.cnt, hi: B.hi, place: bp, driveMin: bp.driveMin};
        const n = Math.max(R.per.length, B.per.length);
        let k = 0, nn = 0;
        for(let m = 0; m < n; m++){ const x = R.per[m], y = B.per[m]; if(x == null && y == null) continue; nn++; if(x > 0 || y > 0) k++; }
        either = {k, n: nn};
      }
    }
  }
  // Paras yksittäinen paikka (vertailu): eniten selkeää näyttäviä malleja ja vähiten pilveä parhaana ehdittävänä tuntina.
  let single = null;
  for(const c of qual){
    for(let hi = c.firstH; hi < nH; hi++){
      const v = sky.cell(c.ij[0], c.ij[1], hi);
      if(v && (!single || v.k > single.k || (v.k === single.k && (v.med < single.med || (v.med === single.med && (c.pts || 0) > (single.c.pts || 0))))))
        single = {c, k: v.k, n: v.n, med: v.med, hi};
    }
  }
  if(single){
    const sr = regions.find(x => x.block === single.c.block);
    single = {place: single.c, k: single.k, n: single.n, cloud: Math.round(single.med), here: single.c.block === R.block, dir: GUIDE_DIR8[single.c.block.dir],
      cnt: sr ? sr.cnt : 0, driveMin: single.c.driveMin};
  }
  // Suunnat (8): paras alue kussakin; muut suunnat korttina (enintään otherDirs, ei suositeltu eikä varasuunnitelma).
  const dirs = GUIDE_DIR8.map((d, i) => { const r = regions.find(x => x.dir === i); return r ? {dir: d, i, k: r.k, n: r.n, cnt: r.cnt, ring: r.ring, med: Math.round(r.med)} : {dir: d, i, k: 0, n: 0, cnt: 0, ring: null, med: null}; });
  const others = [];
  for(const r of regions){
    if(others.length >= P.otherDirs) break;
    if(r.dir === R.dir || (backup && r.dir === backup.region.dir) || others.some(o => o.i === r.dir)) continue;
    others.push({dir: GUIDE_DIR8[r.dir], i: r.dir, k: r.k, n: r.n, cnt: r.cnt, med: Math.round(r.med), ring: r.ring,
      driveMin: Math.min(...r.list.map(c => c.driveMin))});
  }
  // Skannausanimaation pisteet: kaikki ajoajan sisällä olevat paikat, selkeä = jokin ehdittävä tunti alle agreePct (mediaani).
  const step = Math.max(1, Math.ceil(pool.length / P.maxDots)), dots = [];
  for(let i = 0; i < pool.length; i += step){
    const c = pool[i];
    let mn = null;
    for(let hi = c.firstH; hi < nH; hi++){ const v = sky.cell(c.ij[0], c.ij[1], hi); if(v && (mn == null || v.med < mn)) mn = v.med; }
    dots.push({lat: c.lat, lon: c.lon, b: c.bearing, clear: mn != null && mn < A});
  }
  for(const b of blocks) b.used = b === R.block || !!(backup && b === backup.region.block);
  return {none: R.k === 0, region: R.block, dir: GUIDE_DIR8[R.dir], ring: R.ring, hi: R.hi, k: R.k, n: R.n, cnt: R.cnt, med: Math.round(R.med),
    window, beads, transitMin, far: transitMin >= P.farMin, maxStepMin: maxStep, backup, either, single, others,
    keepDirs: [R.dir].concat(backup ? [backup.region.dir] : []), dirs, dots};
}
/* Koko analyysi (versio 4, päätös 153; aluetaso 128, omat 129, talvitie 130). origin {lat, lon}; own = Omat paikat [{id, name, lat, lon}];
   pre = guideParsePlaces(); o = {driveMin, window: [alku, loppu] (tunnit 17..29) | 'evening'|'night'|'dark', places: 'own'|'pre'|'both', allRoads: bool, partial: bool};
   src = {cloudsAt | cloudAt, kpBlockAt}. Palauttaa {kind: 'ok'|'nowindow'|'loading', ...}.
   1) rajaus ajoajan (arvio) sisään, talvitiesuodatus, alle 300 m omasta piiloon  2) vaihe 1: suunta (guidePlan)
   3) vaihe 2: alueen paikat kokeilujärjestyksessä (places = nauhan helmet, + varasuunnitelman paikka)  4) omat paikat omina listoinaan. */
function guideAnalyze(origin, own, pre, o, now, src){
  const win = guideWindow(o.window, now, origin.lat, origin.lon);
  if(!win) return {kind: 'nowindow'};
  const limit = clamp(+o.driveMin || 0, GUIDE.driveMin[0], GUIDE.driveMin[1]), t0 = now.getTime(), B = GUIDE.block;
  const useOwn = o.places !== 'pre', usePre = o.places !== 'own';
  const times = guideTimes(win, now), sky = guideSky(src, times, !!o.partial), env = guideEnv(times);
  const blocks = guideBlocks(origin, limit, win, now, src, sky, env), step = 360 / B.dirs;
  if(sky.loading) return {kind: 'loading', win};
  const blockOf = c => blocks[Math.min(blocks.rings - 1, Math.floor(c.km / blocks.ringKm)) * B.dirs + Math.round(c.bearing / step) % B.dirs];
  const place = c => {
    if(c.km == null) c.km = distKm(origin.lat, origin.lon, c.lat, c.lon);
    c.bearing = guideBearing(origin.lat, origin.lon, c.lat, c.lon); c.dir = guideDir(c.bearing);
    c.driveMin = guideDriveEstMin(c.km); c.driveEst = true;   // ajoaika: arvio kaikille (ei reitityspalvelua)
    c.inRange = c.driveMin <= limit;
    return c;
  };
  const mine = useOwn ? (own || []).map(p => place({kind: 'own', id: p.id, lat: p.lat, lon: p.lon, name: p.name})) : [];
  for(const c of mine) if(c.inRange){ c.block = blockOf(c); c.block.own++; }
  const filterRoad = !o.allRoads && (pre || []).some(p => p.winterField);   // päätös 144; tiedosto ilman talvitie-kenttää -> ei suodatusta
  const cand = [];
  let nPre = 0, nRange = 0, nRoad = 0;
  if(usePre) for(const p of pre || []){
    nPre++;
    const km = distKm(origin.lat, origin.lon, p.lat, p.lon);
    if(guideDriveEstMin(km) > limit) continue;                         // 1) ajoajan (arvio) sisällä
    nRange++;
    if(filterRoad && !p.winter){ nRoad++; continue; }                  // ei talvihoidettua tietä -> piiloon (kytkin allRoads)
    if(placeNear(mine, p.lat, p.lon, GUIDE.hideNearOwnKm)) continue;   // alle 300 m omasta paikasta piiloon
    const c = place({...p, km});
    c.block = blockOf(c); c.block.n++;
    cand.push(c);
  }
  // Laskenta-ajan katto (koko Lapin tiedosto): yli scoreMax paikkaa -> ruutua kohden paras seulontapistemäärä, ruutua kasvatetaan
  // (2, 4, 8 km ...), kunnes määrä mahtuu. Pilvimallien tarkkuus on 5–28 km, joten saman ruudun paikat saisivat lähes saman pilvisyyden.
  let pool = cand, nThin = 0;
  for(let cell = GUIDE.cloud.snapDeg; pool.length > GUIDE.scoreMax; cell *= 2){
    const best = new Map();
    for(const c of pool){
      const k = Math.round(c.lat / cell) * 100000 + Math.round(c.lon / (2 * cell)), q = best.get(k);
      if(!q || (c.pts || 0) > (q.pts || 0)) best.set(k, c);
    }
    nThin += pool.length - best.size;
    pool = [...best.values()];
  }
  pool = mine.filter(c => c.inRange).concat(pool);
  const plan = guidePlan(origin, pool, blocks, win, now, sky);
  if(sky.loading) return {kind: 'loading', win};
  blocks.forEach(b => { b.rank = null; });
  // Pisteytys tunneittain (prosentti, paras saapuminen) nauhan paikoille, varasuunnitelmalle, vertailupaikalle ja omille paikoille.
  const score = (c, hi) => {
    if(c.hours) return c;
    const earliest = t0 + c.driveMin * 60e3;
    c.first = guideFirstHour([...win.hours, win.extra].map(t => ({t})), earliest);
    c.hours = guideHours(c.lat, c.lon, win, now, src, {times, sky, env, ij: c.ij, from: c.first});
    c.best = hi == null ? guideBestArrival(c.hours, earliest) : guideAtHour(c.hours, hi, earliest);
    c.peak = null;                                                     // paras tunti niistä, joihin paikalle ehtii (päätös 142)
    for(let i = c.first; i < win.hours.length; i++){ const h = c.hours[i]; if(h.chance != null && (!c.peak || h.chance > c.peak.pct)) c.peak = {t: h.t, pct: h.chance}; }
    c.unanimous = guideUnanimous(c.best && c.best.agree);
    return c;
  };
  const beads = plan ? plan.beads.slice() : [];
  if(plan && plan.backup){ plan.backup.place.num = beads.length + 1; beads.push(plan.backup.place); }
  let nScored = 0;
  for(const c of beads){ score(c, plan.backup && c === plan.backup.place ? plan.backup.hi : plan.none ? null : plan.hi); nScored++; }
  if(plan && plan.single){ score(plan.single.place); nScored++; }
  const ownIn = mine.filter(c => c.inRange), far = mine.filter(c => !c.inRange);
  for(const c of [...ownIn, ...far]){ if(!c.ij) c.ij = sky.ij(c.lat, c.lon); score(c); nScored++; }
  if(sky.loading) return {kind: 'loading', win};
  const R = c => c.best ? c.best.rank : -1;
  ownIn.sort((a, b) => R(b) - R(a)); far.sort((a, b) => R(b) - R(a));
  ownIn.forEach(c => { c.num = beads.indexOf(c) + 1 || null; });
  const top = c => c.best ? Math.max(c.best.pct == null ? 0 : c.best.pct, c.best.pct1 == null ? 0 : c.best.pct1) : 0;
  // yön otsikko (päätös 142): Kp-pohjainen % (kuten Tänä yönä), pimeä aika ja kuu lähtöpaikassa
  const omlat = magLat(origin.lat, origin.lon);
  let kpPct = null, kp = null, moonUp = false;
  win.hours.forEach((t, i) => {
    const blk = src.kpBlockAt(times[i]);
    if(blk){ const p = kpVisibility(blk.kp, omlat).p; if(kpPct == null || p > kpPct){ kpPct = p; kp = blk.kp; } }
    if(moonPos(times[i], origin.lat, origin.lon).alt > 0) moonUp = true;
  });
  const dp = darkPeriod(origin.lat, origin.lon, now);
  const head = {kpPct: kpPct == null ? null : Math.round(kpPct), kp, dark: dp.none ? null : {from: dp.all ? null : dp.from || null, to: dp.all ? null : dp.to || null, all: !!dp.all},
    moon: Math.round(moonPos(times[Math.floor(win.hours.length / 2)], origin.lat, origin.lon).illum * 100), moonUp};
  return {kind: 'ok', win, limit, head, blocks, plan, places: beads, ownIn, ownFar: far, models: sky.models, roadFilter: filterRoad,
    allWeak: !!plan && (plan.none || (beads.length > 0 && beads.every(c => visClass(top(c)) === 'weak'))),
    counts: {pre: nPre, crude: nRange, road: nRoad, thinned: nThin, scored: nScored, pool: pool.length, shown: beads.length, blocks: blocks.filter(b => b.used).length, blocksAll: blocks.length, samples: sky.samples}};
}

/* ══════════════════════════════════════════════════════════════
   NÄKYVYYSTYÖKALU (päätös 149, ARCHITECTURE.md §9.11; Guide, vaihe 1 = Dev)
   ──────────────────────────────────────────────────────────────
   Näkymä pohjoiseen yhdestä pisteestä: 181 suuntaa −90…+90° (1° välein, tosi pohjoisesta, päätös 151; 68° N pohjoispuolella koko kehä 360 suuntaa), säde 20–3000 m,
   silmä = maanpinta + 1,7 m, pintamalli = maanpinta (MML 10 m) + puuston keskipituus (Luke VMI 16 m).
   Korotuskulma atan((pinta − silmä − kaarevuus) / d), kaarevuus d² / 2R × (1 − k), k = 0,13 (tavallinen refraktio).
   Profiili = juokseva suurin korotuskulma 100 m:n portain + sulkeutumisetäisyys (10 m) jokaiselle säätimen kulmalle
   (päätös 151) -> säätimet (kulma, etäisyys) vain lukevat niitä.
   Aineistot ETRS-TM35FIN-hilassa (EPSG:3067); kumpaakaan ei näytteistetä uudelleen yhteiseen hilaan, vaan
   säteen pisteessä maanpinta luetaan bilineaarisesti ja puusto lähimmästä ruudusta (puuston keskiarvoistus
   ruutujen yli loisi olematonta "puolikorkeaa" metsää aukean reunaan).
   Puuttuva data ei ole nolla: maanpinta puuttuu -> suunta ei ole auki ja tulos merkitään (noData / reason).
   ══════════════════════════════════════════════════════════════ */
const VIEW = {
  dirs: 181, stepDeg: 1, startM: 20, maxM: 3000, sampleM: 10, bandM: 100, eyeM: 1.7,
  earthR: 6371000, refraction: 0.13,
  minSectorDeg: 10,                                   // kapeampia sektoreita ei piirretä ääriviivalla
  minReachM: 100,                                     // alle 100 m:ssä sulkeutuvia suuntia ei piirretä (päätös 151)
  // §9.5:n kiinteä sääntö = SAMA kuin parhaat paikat -analyysin esilaskennassa (päätös 145, yhtenäistetty päätöksellä 150):
  // yhtenäinen sektori >= 120°, horisontti <= 10°, 20–3000 m; leveys kuten esilaskennassa (suuntien määrä − 1) × suuntien väli (työkalussa 1°, päätös 151).
  fixed: {angle: 10, dist: 3000, minDeg: 120},
  angle: {min: 0, max: 12, step: 0.5, def: 3},        // säätimet: vain tutkimiseen, ei tallenneta (yläraja 12° > kiinteän säännön 10°, päätös 150)
  // Pohjoinen (päätös 145, työkaluun päätöksellä 150): leveyspiirin 68,0° N pohjoispuolella koko kehä 72 suuntaa 0…355°, sektori
  // saa olla mihin suuntaan tahansa (sama kuin esilaskennan POHJOINEN_LEV). Etelämpänä −90…+90°. 1°:n välein (päätös 151):
  // 181 suuntaa puolikehällä, 360 koko kehällä.
  northLat: 68.0, fullDirs: 360,
  dist: {min: 500, max: 1500, step: 100, def: 1000},
  move: {radiusM: 30, gridM: 10, gainDeg: 10},        // parhaan kohdan siirtoehdotus
  marginM: 60,                                        // haettavan alueen reunus (siirto 30 m + hilaruutu)
  treeNoForest: 32767, treeNoImage: 32766,            // Luke VMI: ei metsämaata (= 0 m) / metsää ilman kuvapeittoa (= ei tietoa)
  seaMaxM: 5,                                         // maanpinta tasan 0: meri, jos edellinen näyte <= 5 m; muuten aineiston reuna (raja)
  waterFlatM: 0.02,                                   // siirtoehdokas vedessä: maanpinta tasan vaakasuora eikä puustoa
};
// WGS84 -> ETRS-TM35FIN (EPSG:3067), Krügerin sarja (GRS80, keskimeridiaani 27° E, k0 0,9996, itäsiirto 500 km).
function tm35fin(lat, lon){
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, lon0 = 27 * Math.PI / 180, FE = 500000;
  const n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n * n * n * n / 64);
  const a1 = n / 2 - 2 * n * n / 3 + 5 * n * n * n / 16, a2 = 13 * n * n / 48 - 3 * n * n * n / 5, a3 = 61 * n * n * n / 240;
  const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180 - lon0;
  const e = Math.sqrt(f * (2 - f));
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  const E = FE + k0 * A * (eta + a1 * Math.cos(2 * xi) * Math.sinh(2 * eta) + a2 * Math.cos(4 * xi) * Math.sinh(4 * eta) + a3 * Math.cos(6 * xi) * Math.sinh(6 * eta));
  const N = k0 * A * (xi + a1 * Math.sin(2 * xi) * Math.cosh(2 * eta) + a2 * Math.sin(4 * xi) * Math.cosh(4 * eta) + a3 * Math.sin(6 * xi) * Math.cosh(6 * eta));
  return {e: E, n: N};
}
// Piste suuntaan (asteita tosi pohjoisesta myötäpäivään) ja etäisyydelle (m). Pallo riittää 3 km:n matkalle.
function viewDest(lat, lon, bearingDeg, distM){
  const R = VIEW.earthR, d = distM / R, b = bearingDeg * Math.PI / 180, p1 = lat * Math.PI / 180, l1 = lon * Math.PI / 180;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return {lat: p2 * 180 / Math.PI, lon: l2 * 180 / Math.PI};
}
// Pisteen paikalliset akselit TM35FIN-hilassa: tosi pohjoinen ja itä yksikkövektoreina (karttapohjoisen kiertymä mukana).
// full = koko kehä (oletus 68° N pohjoispuolella, esilaskennan sääntö, päätös 145). Työkalu antaa aina false (päätös 152: aina 180°).
function viewFrame(lat, lon, full){
  const p0 = tm35fin(lat, lon), pn = tm35fin(lat + 0.001, lon);
  const de = pn.e - p0.e, dn = pn.n - p0.n, len = Math.hypot(de, dn);
  const ne = de / len, nn = dn / len;
  return {e: p0.e, n: p0.n, north: [ne, nn], east: [nn, -ne], full: full == null ? lat >= VIEW.northLat : !!full};
}
// Suunnan i kulma tosi pohjoisesta: puolikehä −90…+90 (181 suuntaa) tai koko kehä 0…359 (360, full = 68° N pohjoispuolella).
const viewDirDeg = (i, full) => full ? i * VIEW.stepDeg : -90 + i * VIEW.stepDeg;
const viewDirCount = full => full ? VIEW.fullDirs : VIEW.dirs;
// Säätimen kulma-arvot (VIEW.angle: 0–12°, askel 0,5° = 25 arvoa): sulkeutumisetäisyys lasketaan valmiiksi jokaiselle (päätös 151).
const VIEW_OPEN_M = 65535;   // ei sulkeudu 3000 m:iin mennessä
let viewAnglesCache = null;
function viewAngles(){
  if(viewAnglesCache) return viewAnglesCache;
  const A = VIEW.angle, out = [];
  for(let k = 0; A.min + k * A.step <= A.max + 1e-9; k++) out.push(+(A.min + k * A.step).toFixed(6));
  return (viewAnglesCache = out);
}
// Haettava alue (EPSG:3067): pohjoinen puolikiekko 3000 m + siirtovara + reunus, säteiden päätepisteistä.
function viewBBox(lat, lon, full){
  const f = viewFrame(lat, lon, full), pad = VIEW.move.radiusM + VIEW.marginM;
  let e0 = f.e, e1 = f.e, n0 = f.n, n1 = f.n;
  for(let i = 0, N = viewDirCount(f.full); i < N; i++){
    const b = viewDirDeg(i, f.full) * Math.PI / 180, s = Math.sin(b), c = Math.cos(b);
    const e = f.e + VIEW.maxM * (s * f.east[0] + c * f.north[0]), n = f.n + VIEW.maxM * (s * f.east[1] + c * f.north[1]);
    e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n);
  }
  return {e0: Math.floor(e0 - pad), e1: Math.ceil(e1 + pad), n0: Math.floor(n0 - pad), n1: Math.ceil(n1 + pad)};
}
/* Pakkaamaton GeoTIFF (GeoServerin WCS-vastaus) -> {width, height, data, e0, n1, dx, dy, nodata}.
   e0 / n1 = vasemman yläruudun KESKIPISTE, dx / dy = ruudun koko (m). Tuki: klassinen TIFF, II/MM, nauhat tai
   tiilet, yksi kanava, 8/16/32-bittinen kokonaisluku tai float32. Pakkaus: ei mitään (parseGeoTiff) tai DEFLATE
   ilman ennustetta (parseGeoTiffAsync purkaa palat DecompressionStreamilla; Paitulin WCS "compression=DEFLATE"
   pienentää korkeusmallin 2,6 Mt -> 0,5 Mt). Muu (LZW, ennuste, BigTIFF) -> virhe, ei arvausta.
   chunks = valmiiksi puretut palat (parseGeoTiffAsync), muuten palat luetaan suoraan tiedostosta. */
async function parseGeoTiffAsync(buf){
  const info = parseGeoTiff(buf, 'info');
  if(!info.deflate) return parseGeoTiff(buf);
  if(typeof DecompressionStream !== 'function') throw new Error('GeoTIFF: DEFLATE-purku ei käytettävissä');
  const u8 = new Uint8Array(buf instanceof ArrayBuffer ? buf : buf.buffer, buf.byteOffset || 0, buf.byteLength);
  const chunks = await Promise.all(info.offsets.map(async (off, i) => {
    const part = u8.subarray(off, off + info.counts[i]);
    return new Uint8Array(await new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  }));
  return parseGeoTiff(buf, chunks);
}
function parseGeoTiff(buf, chunks){
  const dv = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer, buf.byteOffset || 0, buf.byteLength);
  const bo = dv.getUint16(0);
  if(bo !== 0x4949 && bo !== 0x4D4D) throw new Error('GeoTIFF: ei TIFF-tiedosto');
  const le = bo === 0x4949;
  if(dv.getUint16(2, le) !== 42) throw new Error('GeoTIFF: BigTIFF tai tuntematon versio');
  const SZ = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 11: 4, 12: 8, 16: 8};
  const tags = {};
  let ifd = dv.getUint32(4, le);
  const cnt = dv.getUint16(ifd, le);
  for(let i = 0; i < cnt; i++){
    const p = ifd + 2 + i * 12, tag = dv.getUint16(p, le), type = dv.getUint16(p + 2, le), n = dv.getUint32(p + 4, le);
    const size = (SZ[type] || 1) * n, off = size <= 4 ? p + 8 : dv.getUint32(p + 8, le);
    const vals = [];
    for(let k = 0; k < n; k++){
      const q = off + k * (SZ[type] || 1);
      vals.push(type === 3 ? dv.getUint16(q, le) : type === 4 ? dv.getUint32(q, le) : type === 12 ? dv.getFloat64(q, le)
        : type === 11 ? dv.getFloat32(q, le) : type === 8 ? dv.getInt16(q, le) : type === 9 ? dv.getInt32(q, le) : dv.getUint8(q));
    }
    tags[tag] = type === 2 ? String.fromCharCode(...vals).replace(/\0+$/, '') : vals;
  }
  const one = (t, d) => tags[t] ? tags[t][0] : d;
  const width = one(256), height = one(257), bps = one(258, 8), fmt = one(339, 1);
  if(!width || !height) throw new Error('GeoTIFF: koko puuttuu');
  const comp = one(259, 1), deflate = comp === 8 || comp === 32946;
  if(comp !== 1 && !deflate) throw new Error('GeoTIFF: pakkaus ' + comp + ' ei tuettu');
  if(deflate && one(317, 1) !== 1) throw new Error('GeoTIFF: ennuste ' + one(317) + ' ei tuettu');
  if(chunks === 'info') return {deflate, offsets: tags[324] || tags[273] || [], counts: tags[325] || tags[279] || []};
  if(deflate && !Array.isArray(chunks)) throw new Error('GeoTIFF: pakattu, käytä parseGeoTiffAsync');
  if(one(277, 1) !== 1) throw new Error('GeoTIFF: useita kanavia');
  const Arr = fmt === 3 && bps === 32 ? Float32Array : fmt === 2 && bps === 16 ? Int16Array : fmt === 1 && bps === 16 ? Uint16Array
    : fmt === 1 && bps === 8 ? Uint8Array : fmt === 2 && bps === 32 ? Int32Array : fmt === 1 && bps === 32 ? Uint32Array : null;
  if(!Arr) throw new Error('GeoTIFF: tuntematon näytemuoto ' + fmt + '/' + bps);
  const data = new Arr(width * height), bytes = bps / 8;
  const reader = v => fmt === 3 ? (q => v.getFloat32(q, le)) : bps === 8 ? (q => v.getUint8(q))
    : bps === 16 ? (fmt === 2 ? (q => v.getInt16(q, le)) : (q => v.getUint16(q, le))) : (fmt === 2 ? (q => v.getInt32(q, le)) : (q => v.getUint32(q, le)));
  // Pala i: [lukija, alkukohta]. Purettu pala luetaan omasta puskuristaan kohdasta 0.
  const piece = (i, off) => { if(!Array.isArray(chunks)) return [reader(dv), off];
    const c = chunks[i]; return [reader(new DataView(c.buffer, c.byteOffset, c.byteLength)), 0]; };
  if(tags[324]){   // tiilet
    const tw = one(322), th = one(323), across = Math.ceil(width / tw);
    tags[324].forEach((o, ti) => {
      const [rd, off] = piece(ti, o);
      const x0 = (ti % across) * tw, y0 = Math.floor(ti / across) * th;
      for(let y = 0; y < th && y0 + y < height; y++) for(let x = 0; x < tw && x0 + x < width; x++)
        data[(y0 + y) * width + x0 + x] = rd(off + (y * tw + x) * bytes);
    });
  }else if(tags[273]){   // nauhat
    const rps = Math.min(one(278, height), height);
    tags[273].forEach((o, si) => {
      const [rd, off] = piece(si, o);
      const y0 = si * rps;
      for(let y = 0; y < rps && y0 + y < height; y++) for(let x = 0; x < width; x++) data[(y0 + y) * width + x] = rd(off + (y * width + x) * bytes);
    });
  }else throw new Error('GeoTIFF: kuvadata puuttuu');
  let sc = tags[33550], tp = tags[33922];
  const mt = tags[34264];   // ModelTransformation (GeoServer): 4 x 4 -matriisi, ei kiertoa
  if((!sc || !tp) && mt && mt.length >= 8 && !mt[1] && !mt[4]){ sc = [mt[0], -mt[5], 0]; tp = [0, 0, 0, mt[3], mt[7], 0]; }
  if(!sc || !tp) throw new Error('GeoTIFF: sijaintitiedot puuttuvat');
  // GTRasterTypeGeoKey (1025): 1 = ruudun kulma (PixelIsArea, oletus), 2 = ruudun keskipiste.
  let point = false;
  const gk = tags[34735];
  if(gk) for(let i = 4; i + 3 < gk.length; i += 4) if(gk[i] === 1025 && gk[i + 3] === 2) point = true;
  const dx = sc[0], dy = sc[1], half = point ? 0 : 0.5;
  const nd = tags[42113] != null ? parseFloat(tags[42113]) : NaN;
  return {width, height, data, dx, dy, e0: tp[3] + (half - tp[0]) * dx, n1: tp[4] - (half - tp[1]) * dy, nodata: Number.isFinite(nd) ? nd : null};
}
// Maanpinta bilineaarisesti (m). NaN = hilan ulkopuolella tai jokin neljästä ruudusta ilman dataa.
function viewGround(r, e, n){
  const fx = (e - r.e0) / r.dx, fy = (r.n1 - n) / r.dy;
  if(!(fx >= 0 && fy >= 0 && fx <= r.width - 1 && fy <= r.height - 1)) return NaN;
  const x0 = Math.min(Math.floor(fx), r.width - 2), y0 = Math.min(Math.floor(fy), r.height - 2), tx = fx - x0, ty = fy - y0;
  const d = r.data, i = y0 * r.width + x0, a = d[i], b = d[i + 1], c = d[i + r.width], g = d[i + r.width + 1], nd = r.nodata;
  if(nd != null && (a === nd || b === nd || c === nd || g === nd)) return NaN;
  if(!(a > -1000 && b > -1000 && c > -1000 && g > -1000)) return NaN;
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + g * tx) * ty;
}
// Puuston keskipituus (m) lähimmästä ruudusta. Ei metsämaata tai hilan ulkopuolella (meri, raja) = 0; NaN = metsää ilman kuvapeittoa.
function viewTree(r, e, n){
  if(!r) return 0;
  const x = Math.round((e - r.e0) / r.dx), y = Math.round((r.n1 - n) / r.dy);
  if(x < 0 || y < 0 || x >= r.width || y >= r.height) return 0;
  const v = r.data[y * r.width + x];
  if(v === VIEW.treeNoImage) return NaN;
  if(v === VIEW.treeNoForest || (r.nodata != null && v === r.nodata) || !(v >= 0)) return 0;
  return v * (r.scale != null ? r.scale : 0.1);   // dm -> m
}
/* Horisonttiprofiili pisteelle. dem / trees = parseGeoTiff-rasterit (trees.scale: yksikkö metreinä, oletus dm).
   Tulos {ok, reason, lat, lon, ground, prof, noData, treeGap}: prof[i * bands + b] = suunnan i suurin korotuskulma (°)
   etäisyydelle (b + 1) × 100 m asti; noData[i] = 1, jos maanpinta puuttui säteeltä (suunta ei ole koskaan auki);
   close[i * nk + a] = sulkeutumisetäisyys (m) suunnalle i ja säätimen kulmalle a (viewAngles): ensimmäinen näyte, jossa
   juokseva maksimi ylittää kulman, tai ensimmäinen näyte ilman maanpintaa; VIEW_OPEN_M = ei sulkeudu 3000 m:iin mennessä
   (päätös 151); treeGap = puuston tieto puuttui jostain (laskettu 0 m:nä, merkitään tulokseen). */
function viewProfile(dem, trees, lat, lon, frame){
  const f = frame || viewFrame(lat, lon), bands = Math.round(VIEW.maxM / VIEW.bandM);
  const ground = viewGround(dem, f.e, f.n);
  // Aineiston ulkopuolella korkeusmalli on tasan 0 (Paitulin WCS täyttää nollalla) tai nodata.
  if(!Number.isFinite(ground) || ground === 0) return {ok: false, reason: 'outside', lat, lon};
  const full = !!f.full, N = viewDirCount(full);
  const eye = ground + VIEW.eyeM, prof = new Float32Array(N * bands), noData = new Uint8Array(N);
  const ks = viewAngles(), nk = ks.length, close = new Uint16Array(N * nk).fill(VIEW_OPEN_M);
  const kc = (1 - VIEW.refraction) / (2 * VIEW.earthR), deg = 180 / Math.PI;
  let treeGap = false;
  for(let i = 0; i < N; i++){
    const b = viewDirDeg(i, full) * Math.PI / 180, s = Math.sin(b), c = Math.cos(b);
    const ue = s * f.east[0] + c * f.north[0], un = s * f.east[1] + c * f.north[1];
    let mx = -90, band = 0, prev = ground, edge = false, a = 0;   // a = sulkeutuneiden kulmien määrä (kulmat nousevassa järjestyksessä)
    for(let d = VIEW.startM; d <= VIEW.maxM + 1e-6; d += VIEW.sampleM){
      const e = f.e + d * ue, n = f.n + d * un;
      let g = viewGround(dem, e, n);
      /* Tasan 0 m = meri TAI aineiston reuna (valtakunnanraja: naapurimaan puolella ei dataa, arvo 0). Rannalla
         maa laskee nollaan (edellinen näyte <= 5 m), rajalla arvo putoaa kerralla -> reuna, suunta ilman dataa. */
      if(g === 0){ if(!edge && prev > VIEW.seaMaxM) edge = true; if(edge) g = NaN; }
      else if(Number.isFinite(g)){ edge = false; prev = g; }
      if(Number.isFinite(g)){
        let tr = viewTree(trees, e, n);
        if(!Number.isFinite(tr)){ tr = 0; treeGap = true; }
        const ang = Math.atan((g + tr - eye - d * d * kc) / d) * deg;
        if(ang > mx){ mx = ang; while(a < nk && mx > ks[a] + 1e-6){ close[i * nk + a] = Math.round(d); a++; } }
      }else{ noData[i] = 1; while(a < nk){ close[i * nk + a] = Math.round(d); a++; } }
      while(band < bands && d >= (band + 1) * VIEW.bandM - 1e-6){ prof[i * bands + band] = mx; band++; }
    }
    while(band < bands){ prof[i * bands + band] = mx; band++; }
  }
  return {ok: true, lat, lon, ground, prof, noData, bands, close, nk, treeGap, full, n: N};
}
// Auki olevat suunnat: juokseva maksimi etäisyyteen dist asti <= angle (pieni toleranssi liukulukujen takia).
function viewOpen(p, angle, dist){
  const b = Math.max(1, Math.min(p.bands, Math.round(dist / VIEW.bandM))) - 1, out = [];
  for(let i = 0, N = p.n || VIEW.dirs; i < N; i++) out.push(!p.noData[i] && p.prof[i * p.bands + b] <= angle + 1e-6);
  return out;
}
/* Sektorit = yhtenäiset auki olevien suuntien jaksot. Leveys = suuntien määrä × 1° (päätös 151), enintään 180°. Piirtorajat
   ensimmäinen suunta − 0,5° … viimeinen + 0,5°, rajattuna −90…+90°. draw = false alle 10°:n sektorille. */
function viewSectors(open, full){
  if(full) return viewSectorsFull(open);
  const out = [], h = VIEW.stepDeg / 2;
  for(let i = 0; i < open.length; i++){
    if(!open[i]) continue;
    let j = i; while(j + 1 < open.length && open[j + 1]) j++;
    const width = Math.min(180, (j - i + 1) * VIEW.stepDeg);
    out.push({i0: i, i1: j, from: Math.max(-90, viewDirDeg(i) - h), to: Math.min(90, viewDirDeg(j) + h), width, draw: width >= VIEW.minSectorDeg});
    i = j;
  }
  return out;
}
// Koko kehä (68° N pohjoispuolella): jaksot kiertävät 355° -> 0°. from/to asteina, to voi ylittää 360 (piirto toimii).
// Kaikki suunnat auki -> yksi 360°:n sektori.
function viewSectorsFull(open){
  const N = open.length, h = VIEW.stepDeg / 2, out = [];
  if(open.every(Boolean)) return [{i0: 0, i1: N - 1, from: 0, to: 360, width: 360, draw: true}];
  const k = open.findIndex(v => !v);
  for(let s = 1; s <= N; s++){
    const i = (k + s) % N;
    if(!open[i]) continue;
    let len = 1; while(s + len <= N && open[(k + s + len) % N]) len++;
    const width = len * VIEW.stepDeg, from = viewDirDeg(i, true) - h;
    out.push({i0: i, i1: (i + len - 1) % N, from, to: from + width, width, draw: width >= VIEW.minSectorDeg});
    s += len - 1;
  }
  return out;
}
const viewWidest = secs => secs.reduce((m, s) => Math.max(m, s.width), 0);
// Kiinteä sääntö (§9.5, päätös 145): yhtenäinen sektori >= 120°, horisontti <= 10°, 3000 m. Hyväksynnän leveys kuten esilaskennassa
// (suuntien määrä − 1) × suuntien väli = piirretty leveys − 1° (päätös 151; esilaskenta 5°:n välein, kunnes se päivitetään). mean = suuntien keskimääräinen horisontti (tasatilanteisiin).
function viewFixed(p){
  const secs = viewSectors(viewOpen(p, VIEW.fixed.angle, VIEW.fixed.dist), p.full), widest = viewWidest(secs);
  let sum = 0, n = 0;
  for(let i = 0, N = p.n || VIEW.dirs; i < N; i++) if(!p.noData[i]){ sum += p.prof[i * p.bands + p.bands - 1]; n++; }
  return {ok: widest > 0 && widest - VIEW.stepDeg >= VIEW.fixed.minDeg, widest, mean: n ? sum / n : 90, sectors: secs};
}
// Siirtoehdokas vedessä? Maanpinta 20 m:n ympäristössä tasan vaakasuora (MML:n malli tasoittaa vesipinnat) eikä puustoa.
function viewOnWater(dem, trees, e, n){
  const g = viewGround(dem, e, n); if(!Number.isFinite(g)) return true;
  for(const [de, dn] of [[10, 0], [-10, 0], [0, 10], [0, -10], [10, 10], [-10, -10], [10, -10], [-10, 10]]){
    const v = viewGround(dem, e + de, n + dn);
    if(!Number.isFinite(v) || Math.abs(v - g) > VIEW.waterFlatM) return false;
  }
  return !(viewTree(trees, e, n) > 0);
}
/* Koko laskenta: profiili + kiinteä sääntö + parhaan kohdan siirtoehdotus (<= 30 m, 10 m:n hila, tosi pohjoinen / itä).
   Paras = levein kiinteän säännön sektori, tasatilanteessa pienempi keskimääräinen horisontti. Ehdotus (move) vain,
   jos sektori levenee >= 10° tai hyväksyntä muuttuu ei -> kyllä. Veteen osuvia ehdokkaita ei ehdoteta. */
function viewAnalyze(dem, trees, lat, lon, full){
  const f = viewFrame(lat, lon, full), base = viewProfile(dem, trees, lat, lon, f);
  if(!base.ok) return base;
  base.fixed = viewFixed(base);
  let best = null;
  const M = VIEW.move, k = Math.floor(M.radiusM / M.gridM);
  for(let iy = -k; iy <= k; iy++) for(let ix = -k; ix <= k; ix++){
    const de = ix * M.gridM, dn = iy * M.gridM, dist = Math.hypot(de, dn);
    if(!dist || dist > M.radiusM + 1e-6) continue;
    const e = f.e + de * f.east[0] + dn * f.north[0], n = f.n + de * f.east[1] + dn * f.north[1];
    if(viewOnWater(dem, trees, e, n)) continue;
    const brg = Math.atan2(de, dn) * 180 / Math.PI, q = viewDest(lat, lon, brg, dist);
    const p = viewProfile(dem, trees, q.lat, q.lon, {e, n, north: f.north, east: f.east, full: f.full});
    if(!p.ok) continue;
    const fx = viewFixed(p);
    if(!best || fx.widest > best.fixed.widest || (fx.widest === best.fixed.widest && fx.mean < best.fixed.mean)) best = {lat: q.lat, lon: q.lon, dist, bearing: brg, fixed: fx, prof: p};
  }
  base.move = best && (best.fixed.widest - base.fixed.widest >= M.gainDeg || (best.fixed.ok && !base.fixed.ok))
    ? {lat: best.lat, lon: best.lon, dist: Math.round(best.dist), bearing: best.bearing, widest: best.fixed.widest, ok: best.fixed.ok} : null;
  return base;
}
// Piirto: sektorin monikulmio (kärki pisteessä, kaari etäisyydellä dist), puolirengas ja nimiön paikka. [lon, lat].
function viewSectorRing(lat, lon, from, to, dist){
  const ring = [[lon, lat]], n = Math.max(2, Math.ceil((to - from) / VIEW.stepDeg));   // kaari 1°:n välein (sama kuin täytön ulkoreuna)
  for(let i = 0; i <= n; i++){ const q = viewDest(lat, lon, from + (to - from) * i / n, dist); ring.push([q.lon, q.lat]); }
  ring.push([lon, lat]);
  return ring;
}
function viewArc(lat, lon, dist, full){
  const line = [];
  for(let b = full ? 0 : -90, b1 = full ? 360 : 90; b <= b1 + 1e-9; b += 2.5){ const q = viewDest(lat, lon, b, dist); line.push([q.lon, q.lat]); }
  return line;
}
/* Säätimien suodatus valmiista profiilista: erotinviivoilla piirrettävät sektorit (koko etäisyyden avoimet, >= 10°).
   Auki = sulkeutumisetäisyys (close) > dist: sama tieto kuin täytöllä, toimii myös jalkoina annetulla etäisyydellä (päätös 152).
   Kulma pyöristetään lähimpään säätimen arvoon (säädin antaa aina niitä). */
function viewAngleIdx(angle){
  const ks = viewAngles();
  return Math.max(0, Math.min(ks.length - 1, Math.round((angle - VIEW.angle.min) / VIEW.angle.step)));
}
function viewFilter(p, angle, dist){
  const a = viewAngleIdx(angle), N = p.n || VIEW.dirs, open = [];
  for(let i = 0; i < N; i++) open.push(p.close[i * p.nk + a] > dist + 1e-6);
  return viewSectors(open, p.full).filter(s => s.draw);
}
/* Piirtosäde suunnittain (päätös 151): min(sulkeutumisetäisyys, dist); 0 = ei piirretä (sulkeutuu alle 100 m:ssä).
   Kulma pyöristetään lähimpään säätimen arvoon (säädin antaa aina niitä). */
function viewReach(p, angle, dist){
  const a = viewAngleIdx(angle), N = p.n || VIEW.dirs, out = new Array(N);
  for(let i = 0; i < N; i++){
    const c = p.close[i * p.nk + a], r = Math.min(c, dist);
    out[i] = r >= VIEW.minReachM ? r : 0;
  }
  return out;
}
/* Täyttöalueet ja ulkoreuna: vierekkäiset piirrettävät suunnat yhdeksi monikulmioksi (kärki pisteessä; kärki kehällä vain
   alussa ja lopussa -> MapLibren earcut kolmioi oikein, ks. päätös 152 korjaus 4.12.), ulkoreuna porrastettuna
   1°:n välein (suunta i kattaa dir − 0,5° … dir + 0,5°; puolikehällä rajattuna −90…+90°). Koko kehällä jakso voi kiertää
   359° -> 0° (aloitetaan suljetusta suunnasta); kaikki auki -> yksi monikulmio koko kehän ympäri. [lon, lat]. */
function viewReachRings(lat, lon, reach, full){
  const N = reach.length, h = VIEW.stepDeg / 2, rings = [];
  const edge = (i, k) => { const d = viewDirDeg(i, full); return full ? d + k * h : Math.max(-90, Math.min(90, d + k * h)); };
  let start = 0;
  if(full){ start = reach.findIndex(r => !r); if(start < 0) start = 0; }
  for(let s = 0; s < N; s++){
    const i0 = (start + s) % N;
    if(!reach[i0]) continue;
    const ring = [[lon, lat]];
    for(; s < N && reach[(start + s) % N]; s++){
      const i = (start + s) % N, r = reach[i];
      for(const b of [edge(i, -1), edge(i, 1)]){ const q = viewDest(lat, lon, b, r); ring.push([q.lon, q.lat]); }
    }
    ring.push([lon, lat]);
    rings.push(ring);
  }
  return rings;
}
/* Sektorien erotinviivat (päätös 152): kärjestä kunkin piirrettävän sektorin reunalle valitulle etäisyydelle. Sama reuna
   kerran; puolikehän rajoilla (−90° / +90°) ei viivaa (ulkoreuna kulkee siinä), eikä 360°:n sektorille. */
function viewSeparators(lat, lon, secs, dist, full){
  const seen = new Set(), out = [];
  for(const s of secs){
    if(full && s.width >= 360) continue;
    for(const b of [s.from, s.to]){
      if(!full && (b <= -90 + 1e-9 || b >= 90 - 1e-9)) continue;
      const key = Math.round((((b % 360) + 360) % 360) * 10);
      if(seen.has(key)) continue;
      seen.add(key);
      const q = viewDest(lat, lon, b, dist);
      out.push({bearing: b, line: [[lon, lat], [q.lon, q.lat]]});
    }
  }
  return out;
}
/* Etäisyysrenkaat (päätös 152): stepM välein valittuun etäisyyteen asti (metreinä; jaloilla 500 ft = 152,4 m), nimiön
   paikka suoraan pohjoisessa. d = renkaan etäisyys (m), k = järjestysnumero (1, 2, ...). */
function viewRingLines(lat, lon, dist, stepM, full){
  const out = [];
  for(let k = 1; k * stepM <= dist + 1e-6; k++){
    const d = k * stepM, q = viewDest(lat, lon, 0, d);
    out.push({k, d, line: viewArc(lat, lon, d, full), lab: [q.lon, q.lat]});
  }
  return out;
}
// WCS-haun osoite (Paitulin GeoServer, ei avainta, CORS sallittu). bbox EPSG:3067.
function viewWcsUrl(base, coverage, bb){
  return base + '?service=WCS&version=2.0.1&request=GetCoverage&coverageId=' + encodeURIComponent(coverage) +
    '&subset=E(' + bb.e0 + ',' + bb.e1 + ')&subset=N(' + bb.n0 + ',' + bb.n1 + ')&format=image/tiff&compression=DEFLATE&scalefactor=1';
}

// Esri-ilmakuva (päätös 161): tiili kokonaan Suomen sisällä (karkea raja FI_POLY + marginaali) -> MML kattaa sen, Esriltä ei haeta.
function tileInsidePoly(z, x, y, poly = FI_POLY, marginDeg = 0.3){
  const n = 2 ** z, lon = i => i / n * 360 - 180, lat = j => Math.atan(Math.sinh(Math.PI * (1 - 2 * j / n))) * 180 / Math.PI;
  const w = lon(x) - marginDeg, e = lon(x + 1) + marginDeg, no = lat(y) + marginDeg, so = lat(y + 1) - marginDeg;
  const pts = [[no, w], [no, e], [so, w], [so, e], [(no + so) / 2, w], [(no + so) / 2, e], [no, (w + e) / 2], [so, (w + e) / 2]];
  return pts.every(([a, o]) => pointInPoly(a, o, poly));
}

/* ── Ilmakuvan tyhjä alue (14.12.2026) ──
   MML:n ortokuva-WMTS antaa Suomen ulkopuolelle VALKOISTA (JPEG ei tue läpinäkyvyyttä) -> kartalla iso valkoinen suorakulmio.
   aerialNoData(rgba, w, h) tekee läpinäkyväksi valkoiset alueet, jotka koskettavat tiilen reunaa ja ovat vähintään minFrac
   tiilestä (tyhjä alue jatkuu aina naapuritiileen; yksittäinen valkoinen katto tai pilvi jää). Raja-alueen JPEG-reunus
   (vaalea 1-2 px) poistetaan kasvattamalla aluetta edge-kynnyksellä. Palauttaa läpinäkyviksi tehtyjen pikselien määrän. */
const AERIAL_NODATA = {white: 236, spread: 20, edge: 200, grow: 2, minFrac: 0.01};
function aerialNoData(px, w, h, cfg = AERIAL_NODATA){
  const n = w * h, white = i => { const o = i * 4, r = px[o], g = px[o + 1], b = px[o + 2], lo = Math.min(r, g, b);
    return lo >= cfg.white && Math.max(r, g, b) - lo <= cfg.spread; };
  const seen = new Uint8Array(n), clear = new Uint8Array(n), stack = new Int32Array(n);
  let cleared = 0;
  const border = [];
  for(let x = 0; x < w; x++){ border.push(x, (h - 1) * w + x); }
  for(let y = 1; y < h - 1; y++){ border.push(y * w, y * w + w - 1); }
  for(const s of border){
    if(seen[s] || !white(s)) continue;
    const comp = []; let sp = 0; stack[sp++] = s; seen[s] = 1;
    while(sp){
      const i = stack[--sp]; comp.push(i);
      const x = i % w, y = (i - x) / w;
      if(x > 0 && !seen[i - 1] && white(i - 1)){ seen[i - 1] = 1; stack[sp++] = i - 1; }
      if(x < w - 1 && !seen[i + 1] && white(i + 1)){ seen[i + 1] = 1; stack[sp++] = i + 1; }
      if(y > 0 && !seen[i - w] && white(i - w)){ seen[i - w] = 1; stack[sp++] = i - w; }
      if(y < h - 1 && !seen[i + w] && white(i + w)){ seen[i + w] = 1; stack[sp++] = i + w; }
    }
    if(comp.length >= cfg.minFrac * n) for(const i of comp){ clear[i] = 1; cleared++; }
  }
  if(!cleared) return 0;
  cleared = 0;
  // Reunus: vaaleat pikselit tyhjän alueen vieressä (JPEG-pakkauksen sumea raja).
  for(let g = 0; g < cfg.grow; g++){
    const add = [];
    for(let i = 0; i < n; i++){
      if(clear[i]) continue;
      const x = i % w, y = (i - x) / w;
      if(!((x > 0 && clear[i - 1]) || (x < w - 1 && clear[i + 1]) || (y > 0 && clear[i - w]) || (y < h - 1 && clear[i + w]))) continue;
      const o = i * 4; if(Math.min(px[o], px[o + 1], px[o + 2]) >= cfg.edge) add.push(i);
    }
    for(const i of add) clear[i] = 1;
  }
  for(let i = 0; i < n; i++) if(clear[i]){ px[i * 4 + 3] = 0; cleared++; }
  return cleared;
}

root.AuroraCore = {
  SUN_DARK_DEG, KP_VIS, NIGHT_CFG, BZ, KP_RT, SW_FIELDS,
  clamp, sunAltitude, magLat, darknessFactor, darkPeriod, kpVisibility, kpRequired,
  ovationBilinear, parseOvation, ovationFresh, kpNowFresh, OVATION_MAX_AGE_MIN, ovationProbAt, visibilityIndex, gridGeom, cloudCovers,
  catmullRom, timeFloatInArray, resolveStep, toUnitFloat32, buildCloudGridFull, FIELD_LUT, fieldFromGray, fieldTag, fieldAt,
  sampleGridField, cloudVisibilityFactor, cloudPct, hourCloud, editedHourCloud, hourCloudPct,
  moonPos, moonEvents, nightBest, computeNight, weekWindows,
  swTime, swNum, swRows, swLatest, bzTrend, bzHint,
  kpRow, kpRowFrom, kpRows, kpRtRows, kpBlockStart, kpNowInfo, kpBlockAt, kpBlockOrOutlook, moonLitPath, moonDay,
  PLACES_CFG, PLACE_ICONS, placeIcon, placeIdNew, placeNormalize, placesParse, placesSerialize, placesAdd, placesEdit, placesRename, placesRemove,
  placeNear, distKm, mvtLayerPoints, mvtLayerFeatures, nearestPlaceName, tilesAround, tilesInRadius,
  ROAD_SNAP, nearestRoadPoint, kuntaAt, placeNameWithKunta,
  ALERT_CELL, ALERT_REGION, alertCellInRegion, alertInRegion, alertCell, alertLang, alertTopic, parseAlertTopic, alertTopicsFor, alertTopicDiff,
  ALERT_SENS, alertLevel, alertLevelsFrom, nowLevel, bzLevel, levelAtLeast,
  VIS_CLASSES, visClass, CLOUD_TRANSMIT, cloudTransmit, tileCloud, KP_SAT, kpSatMargin, kpSaturation,
  FI_POLY, cellTimeZone, localParts, ALERT_NIGHT, alertNightKey, cellGridPoints, percentile, cellCloudPct,
  TYPES_ALERT, ALERT_SURVEY, alertSurveyDue, alertSurveyOnTap, alertAnswered, alertSkipSendable, alertNameTable, alertTitleWithNames,
  alertNotifKey, isAlertData, alertPages, alertReportHighlight,
  GUIDE, guideBearing, guideDir, guideMoonFactor, guideDriveEstMin, guideRouteStitch, guideParking, guideGlowClass, guideWindow, guideWindowRange, guideParsePlaces, guideHours, guideBestArrival, guideAnalyze,
  guideDest, guideTimes, guideSky, guidePlaceSky, guidePlan, guideRegionHour, GUIDE_DIR8, guideBlocks, guideFirstHour, guideUnanimous,
  VIEW, tm35fin, viewDest, viewFrame, viewDirDeg, viewBBox, parseGeoTiff, parseGeoTiffAsync, viewGround, viewTree, viewProfile, viewOpen, viewSectors, viewSectorsFull, viewDirCount, viewWidest,
  viewFixed, viewOnWater, viewAnalyze, viewSectorRing, viewArc, viewFilter, viewReach, viewReachRings, viewSeparators, viewRingLines, viewAngleIdx, viewAngles, VIEW_OPEN_M, viewWcsUrl,
  AERIAL_NODATA, aerialNoData, pointInPoly, tileInsidePoly,
  NET_NOTICE, netNoticeLimitMin, netNoticeStale, NET_OFFLINE, netOfflineFrom, DATA_MIRROR, dataFetchPlan, dataPrimaryDown, ERR_REPORT, errSanitize, errReportDecide,
};
if(typeof module !== 'undefined' && module.exports) module.exports = root.AuroraCore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
