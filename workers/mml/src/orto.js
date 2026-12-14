// Ortokuvatiilen osoitteen tarkistus ja MML:n WMTS-osoite (puhtaat funktiot, testit tests/mml-worker.test.mjs).
// Sovellus pyytää XYZ-järjestyksessä /orto/{z}/{x}/{y}.jpg; MML:n WMTS (REST) on {z}/{y}/{x} = TileMatrix/TileRow/TileCol.
export const ORTO = {
  upstream: 'https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/ortokuva/default/WGS84_Pseudo-Mercator',
  minZoom: 3, maxZoom: 18,   // 14.12.2026 (Pekka): ilmakuva myös kaukaa; MML:n avoin WMTS antaa ortokuvan tasoille 0–16
  // Suomen ääripisteet + vara (sama kuin sovelluksen MML_ORTO.bounds): muualta ei välitetä mitään (ei avointa välityspalvelinta).
  bounds: {lon0: 19.0, lat0: 59.3, lon1: 31.7, lat1: 70.2},
  maxAge: 30 * 86400,
};
const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
export function parseTilePath(pathname){
  const m = /^\/orto\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})\.jpg$/.exec(pathname);
  return m ? {z: +m[1], x: +m[2], y: +m[3]} : null;
}
export function tileAllowed(t){
  if(!t || t.z < ORTO.minZoom || t.z > ORTO.maxZoom) return false;
  const b = ORTO.bounds;
  return t.x >= lon2x(b.lon0, t.z) && t.x <= lon2x(b.lon1, t.z) && t.y >= lat2y(b.lat1, t.z) && t.y <= lat2y(b.lat0, t.z);
}
export const upstreamUrl = t => ORTO.upstream + '/' + t.z + '/' + t.y + '/' + t.x + '.jpg';
