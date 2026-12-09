// R-lukuloki (päätös 125, 2026-12-06): Ilmatieteen laitoksen R-luku (revontulien todennäköisyys asemittain,
// 10 min ikkuna, päivitys 5 min) ja RX-tunnusluku talteen OVATIONin ja Kp:n rinnalle. Tavoite: havaintoon
// perustuva totuusaineisto yhteiselle mahdollisuusprosentille (ks. ARCHITECTURE.md päätös 125).
// Lähde: https://rwc-finland.fmi.fi/index.php/ladattavat-tiedostot/ (CC BY 4.0, "Ilmatieteen laitoksen avaruussäähavainnot").
// R-tiedoston tarkkaa kenttärakennetta ei ole dokumentoitu -> luetaan YLEISESTI: asemakohtaiset numeroarvot
// polkuineen (koordinaatit pois, ne kerran stations-kenttään). Raakatiedosto tallennetaan lisäksi kerran
// vuorokaudessa (raw/), jotta rakenne voidaan tarkistaa jälkikäteen. Testit: tests/rindeksi.test.mjs.

export const R_URL = 'https://space.fmi.fi/MIRACLE/RWC/data/r_index_latest_fi.json';
export const RX_URL = 'https://space.fmi.fi/MIRACLE/RWC/data/RX_latest_fi.json';
const COORD = /^(lat|lon|lng|leveys|pituus|latitude|longitude|koord|coord|glat|glon|mlat|mlon)/i;
const TIME = /^(aika|time|issued|t|timestamp|paivitetty|päivitetty)$/i;

// Asemaobjektit: {data: {...}} tai juuri tai taulukko. Palauttaa [[tunnus, objekti]].
export function stationsOf(json){
  if(!json || typeof json !== 'object') return [];
  const d = json.data && typeof json.data === 'object' ? json.data : json;
  const list = Array.isArray(d) ? d.map((s, i) => [s && (s.id || s.koodi || s.code || s.asema || s.station || s.nimi || s.name) || String(i), s])
    : Object.entries(d).filter(([k]) => k !== 'info');
  return list.filter(([, s]) => s && typeof s === 'object');
}
// Numeroarvot polkuineen ("RX.arvo": 59), koordinaatit erikseen. null-arvot säilyvät (asema ei mittaa).
export function numericLeaves(obj, pre = '', out = {num: {}, coord: {}, time: null, text: {}}){
  for(const [k, v] of Object.entries(obj)){
    const p = pre ? pre + '.' + k : k;
    if(v && typeof v === 'object' && !Array.isArray(v)) numericLeaves(v, p, out);
    else if(typeof v === 'number' || v === null){ (COORD.test(k) ? out.coord : out.num)[p] = v; }
    else if(typeof v === 'string'){
      if(TIME.test(k) && !out.time && !isNaN(Date.parse(v))) out.time = new Date(Date.parse(v.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))).toISOString();
      else if(/taso|level|arvio|estimate|tila/i.test(k)) out.text[p] = v.slice(0, 40);
      else if(!isNaN(+v) && v.trim() !== '') (COORD.test(k) ? out.coord : out.num)[p] = +v;
    }
  }
  return out;
}
const issuedOf = json => {
  const i = json && json.info || {};
  for(const k of Object.keys(i)) if(TIME.test(k) && !isNaN(Date.parse(String(i[k])))) return String(i[k]);
  return null;
};
// Yksi lokirivi tiedostosta: {src: 'r'|'rx', t (haku), issued, st: {asema: {n: {...}, x: {...}}}}, sekä koordinaatit.
export function compact(kind, json, nowMs){
  const st = {}, coords = {};
  let time = null;
  for(const [id, s] of stationsOf(json)){
    const L = numericLeaves(s);
    if(!Object.keys(L.num).length) continue;
    st[id] = Object.keys(L.text).length ? {n: L.num, x: L.text} : {n: L.num};
    if(Object.keys(L.coord).length) coords[id] = L.coord;
    time ??= L.time;
  }
  return {row: {src: kind, t: new Date(nowMs).toISOString(), issued: issuedOf(json) || time, st}, coords};
}
// Uusi rivi vain, jos lähteen aika tai arvot muuttuivat edellisestä saman lähteen rivistä.
export function isNew(row, prev){
  if(!prev) return true;
  if(row.issued && prev.issued) return row.issued !== prev.issued;
  return JSON.stringify(row.st) !== JSON.stringify(prev.st);
}
