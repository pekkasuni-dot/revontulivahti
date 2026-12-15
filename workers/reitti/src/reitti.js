// Aurora-reitti (8.12.2026, Guide päätös 153 jatko): ajoreitti openrouteservicesta (HeiGIT) Guiden nauhaksi.
// Puhtaat apufunktiot (testattavissa ilman verkkoa). Avain VAIN Workerin salaisuutena ORS_API_KEY.
export const REITTI = {
  upstream: 'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson',
  bbox: [4, 54.5, 32.5, 71.5],   // Suomi, Ruotsi ja Norja (lon0, lat0, lon1, lat1)
  maxPts: 12,                    // lähtö + enintään 11 paikkaa
  snapM: 5000,                   // paikka saa olla näin kaukana tiestä (järvenrannat); reitti päättyy lähimmälle tielle
  simplifyM: 12,                 // viivan yksinkertaistus (Douglas-Peucker), metreinä
  maxAge: 21600,                 // tieverkko muuttuu harvoin: 6 h välimuisti
};

// "lon,lat;lon,lat;..." -> [[lon, lat], ...] (4 desimaalia ~ 10 m) tai null.
export function parsePts(q){
  if(typeof q !== 'string' || q.length > 400) return null;
  const parts = q.split(';');
  if(parts.length < 2 || parts.length > REITTI.maxPts) return null;
  const [x0, y0, x1, y1] = REITTI.bbox, out = [];
  for(const s of parts){
    const m = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,2}(?:\.\d+)?)$/.exec(s);
    if(!m) return null;
    const lon = Math.round(+m[1] * 1e4) / 1e4, lat = Math.round(+m[2] * 1e4) / 1e4;
    if(!(lon >= x0 && lon <= x1 && lat >= y0 && lat <= y1)) return null;
    out.push([lon, lat]);
  }
  return out;
}

export function upstreamBody(pts){
  return {coordinates: pts, radiuses: pts.map(() => REITTI.snapM), preference: 'recommended', instructions: false};
}

const R = 6371008.8, rad = Math.PI / 180;
export function distM(a, b){
  const dl = (b[1] - a[1]) * rad, dn = (b[0] - a[0]) * rad, m = Math.cos((a[1] + b[1]) / 2 * rad);
  return R * Math.sqrt(dl * dl + dn * m * dn * m);
}
// Pisteen etäisyys janasta (tasokoordinaatit metreinä paikallisesti).
function segDistM(p, a, b){
  const m = Math.cos(a[1] * rad) * R * rad, k = R * rad;
  const ax = 0, ay = 0, bx = (b[0] - a[0]) * m, by = (b[1] - a[1]) * k, px = (p[0] - a[0]) * m, py = (p[1] - a[1]) * k;
  const L = bx * bx + by * by, t = L ? Math.max(0, Math.min(1, (px * bx + py * by) / L)) : 0;
  return Math.hypot(px - (ax + t * bx), py - (ay + t * by));
}
function dp(c, i0, i1, tol, keep){
  let best = -1, bi = -1;
  for(let i = i0 + 1; i < i1; i++){ const d = segDistM(c[i], c[i0], c[i1]); if(d > best){ best = d; bi = i; } }
  if(best > tol){ keep[bi] = 1; dp(c, i0, bi, tol, keep); dp(c, bi, i1, tol, keep); }
}
// Yksinkertaistaa viivan; reittipisteet (way_points) säilyvät aina. Palauttaa {c, w} uusin indeksein.
export function simplify(coords, wp, tol = REITTI.simplifyM){
  const keep = new Uint8Array(coords.length);
  for(const i of wp) keep[i] = 1;
  keep[0] = keep[coords.length - 1] = 1;
  const anchors = [...new Set([0, ...wp, coords.length - 1])].sort((a, b) => a - b);
  for(let j = 1; j < anchors.length; j++) dp(coords, anchors[j - 1], anchors[j], tol, keep);
  const c = [], map = new Map();
  coords.forEach((q, i) => { if(keep[i]){ map.set(i, c.length); c.push([Math.round(q[0] * 1e5) / 1e5, Math.round(q[1] * 1e5) / 1e5]); } });
  return {c, w: wp.map(i => map.get(i))};
}

// openrouteservicen GeoJSON -> {c, w, km, min, legs: [{km, min}]} tai null.
export function shapeRoute(gj){
  const f = gj && gj.features && gj.features[0];
  const coords = f && f.geometry && f.geometry.coordinates, pr = (f && f.properties) || {};
  if(!Array.isArray(coords) || coords.length < 2) return null;
  const wp = Array.isArray(pr.way_points) && pr.way_points.length >= 2 ? pr.way_points : [0, coords.length - 1];
  const s = simplify(coords, wp);
  const seg = Array.isArray(pr.segments) ? pr.segments : [];
  const legs = [];
  for(let j = 1; j < wp.length; j++){
    const g = seg[j - 1];
    let m = g && g.distance;
    if(m == null){ m = 0; for(let i = wp[j - 1] + 1; i <= wp[j]; i++) m += distM(coords[i - 1], coords[i]); }
    legs.push({km: Math.round(m / 100) / 10, min: g && g.duration != null ? Math.round(g.duration / 60) : null});
  }
  const sum = pr.summary || {};
  return {c: s.c, w: s.w, km: Math.round((sum.distance != null ? sum.distance : legs.reduce((a, l) => a + l.km * 1000, 0)) / 100) / 10,
    min: sum.duration != null ? Math.round(sum.duration / 60) : null, legs};
}

// Isokronit (päätös 165, Guiden Alueet-tila, 15.12.2026): GET /isokroni?p=lon,lat&min=15,30,45,60 -> {r: [{min, polys}]}.
// ORS:n julkisen rajapinnan yläraja ajoajalle on 60 min ja välejä enintään 10.
export const ISO = {
  upstream: 'https://api.heigit.org/openrouteservice/v2/isochrones/driving-car',
  maxMin: 60, maxRanges: 10,
  simplifyM: 150,                // ääriviivan yksinkertaistus: sovellus näytteistää 3 km:n hilaan
};
// "lon,lat" + "15,30,60" -> {pt: [lon, lat], mins: [15, 30, 60]} tai null.
export function parseIso(p, min){
  const pts = parsePts(typeof p === 'string' ? p + ';' + p : null);
  if(!pts || typeof min !== 'string' || min.length > 60) return null;
  const mins = min.split(',').map(Number);
  if(!mins.length || mins.length > ISO.maxRanges || mins.some(m => !Number.isInteger(m) || m < 1 || m > ISO.maxMin)) return null;
  const u = [...new Set(mins)].sort((a, b) => a - b);
  return {pt: pts[0], mins: u};
}
export function isoBody(q){
  return {locations: [q.pt], range: q.mins.map(m => m * 60), range_type: 'time'};
}
function ringSimplify(r){
  if(r.length < 8) return r.map(q => [Math.round(q[0] * 1e4) / 1e4, Math.round(q[1] * 1e4) / 1e4]);
  const s = simplify(r, [], ISO.simplifyM).c;
  return s.map(q => [Math.round(q[0] * 1e4) / 1e4, Math.round(q[1] * 1e4) / 1e4]);
}
// ORS:n GeoJSON -> {r: [{min, polys: [[ulkorengas, reiät...]]}]} nousevassa järjestyksessä, tai null.
export function shapeIso(gj){
  const fs = gj && Array.isArray(gj.features) ? gj.features : null;
  if(!fs || !fs.length) return null;
  const out = [];
  for(const f of fs){
    const g = f && f.geometry, v = f && f.properties && f.properties.value;
    if(!g || !Number.isFinite(v)) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const ps = polys.filter(p => Array.isArray(p) && Array.isArray(p[0]) && p[0].length >= 4).map(p => p.map(ringSimplify));
    if(ps.length) out.push({min: Math.round(v / 60), polys: ps});
  }
  out.sort((a, b) => a.min - b.min);
  return out.length ? {r: out} : null;
}
