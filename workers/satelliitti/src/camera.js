// Kameratilan vastaanotto (vaihe 3, 2026-11-23): camera-status.yml lähettää data/camera-status.json-tiedoston
// PUT-pyynnöllä; avain KAMERA_AVAIN (Workerin salaisuus, sama arvo GitHubin salaisuutena). Puhdasta logiikkaa (Node-testit).

// Vakioaikainen vertailu (ei paljasta osumakohtaa ajoituksella).
export function cameraKeyOk(header, secret){
  if(!secret || typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const a = header.slice(7), b = String(secret);
  let d = a.length ^ b.length;
  for(let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
// Sama rakenne kuin check-camera-thumbnails.py kirjoittaa: {generated, cameras: {id: {...}}}.
export function validCameraStatus(j){
  return !!j && typeof j === 'object' && Number.isFinite(j.generated) && !!j.cameras && typeof j.cameras === 'object'
    && !Array.isArray(j.cameras) && Object.keys(j.cameras).length > 0
    && Object.values(j.cameras).every(c => c && typeof c === 'object');
}
