#!/usr/bin/env node
// Androidin sovellusosoite (päätös 78, 22.11.2026): https://localhost -> https://fi.suni.auroraweather
// (Dev: https://fi.suni.auroraweather.dev). YouTube-upotus lähettää silloin viittauksena sovelluksen
// tunnisteen (YouTube Required Minimum Functionality, "API Client Identity"), ilman välisivua embed/youtube.html.
// Capacitorin server.hostname on yhteinen iOS:n kanssa, joten se kirjoitetaan VAIN Androidin
// generoituun asetustiedostoon `npx cap sync android`in jälkeen (iOS pysyy capacitor://localhost).
// Kutsu: android-aab.yml ja npm run cap:sync. APP_DEV=1 -> Dev-tunniste.
// HUOM: osoitteen vaihto nollaa WebViewn localStoragen asetukset kerran (Pekka 22.11.: hyväksytty,
// koska kauppaversiota ei ole julkaistu; omat paikat ja hälytysasetukset ovat Preferencesissä ja säilyvät).
import fs from 'node:fs';
const FILE = 'android/app/src/main/assets/capacitor.config.json';
export const HOST = 'fi.suni.auroraweather';
export const hostFor = dev => dev ? HOST + '.dev' : HOST;
if (import.meta.url === `file://${process.argv[1]}`) {
  if (!fs.existsSync(FILE)) { console.log(`android-hostname: ${FILE} puuttuu (aja ensin npx cap sync android) - ohitetaan`); process.exit(0); }
  const cfg = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const host = hostFor(process.env.APP_DEV === '1');
  cfg.server = Object.assign({}, cfg.server, {hostname: host});
  fs.writeFileSync(FILE, JSON.stringify(cfg, null, '\t') + '\n');
  console.log(`android-hostname: server.hostname = ${host}`);
}
