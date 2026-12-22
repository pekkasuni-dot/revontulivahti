#!/usr/bin/env node
// Avoimen lähdekoodin lisenssit sovelluksen Tietoja ja lähteet -näkymään (Julkaisutarkistus 2 kohta 4.15, 22.11.2026).
// Kokoaa lib/oss-licenses.json riippuvuuksista: package.jsonin "dependencies" (sovellukseen paketoitavat Capacitor-
// lisäosat) ja maplibre-gl ajonaikaisine riippuvuuksineen (node_modules/*/package.json + LICENSE-tiedosto), sekä
// käsin listatut osat, joita ei ole npm:ssä (natiivit SDK:t, fontti, kuvakkeet).
// Aja riippuvuuksien muuttuessa: node scripts/build-licenses.mjs   (tarkistus: --check, tests/licenses.test.mjs)
// lib/ on jo SW SHELLin hakemistoissa, publish-pagesissa, sync-pagesissa, esikatselussa ja build-app.mjs:n DIRSissä.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'lib', 'oss-licenses.json');
const nm = n => path.join(ROOT, 'node_modules', n);
// Vain kehityksessä / tyyppimäärittelyt: eivät päädy sovellukseen.
const SKIP = n => n.startsWith('@types/');

function licenseText(dir){
  const f = fs.readdirSync(dir).find(x => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(x));
  return f ? fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n').trim() : '';
}
const repoUrl = j => {
  const r = typeof j.repository === 'string' ? j.repository : j.repository && j.repository.url;
  return (j.homepage || r || '').replace(/^git\+/, '').replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '').replace(/^git:\/\//, 'https://')
    .replace(/^github:/, 'https://github.com/').replace(/^(?!https?:)([\w-]+\/[\w.-]+)$/, 'https://github.com/$1');
};

const pkgs = new Map();
function walk(name){
  if(pkgs.has(name) || SKIP(name)) return;
  const dir = nm(name);
  if(!fs.existsSync(path.join(dir, 'package.json'))) throw new Error('Puuttuu node_modules/' + name + ' (aja npm install)');
  const j = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const author = typeof j.author === 'string' ? j.author.replace(/\s*[<(].*$/, '') : j.author && j.author.name || '';
  pkgs.set(name, {name, version: j.version, license: j.license || '', url: repoUrl(j), text: licenseText(dir), author});
  for(const d of Object.keys(j.dependencies || {})) walk(d);
}
const root = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
for(const d of Object.keys(root.dependencies || {})) walk(d);
walk('maplibre-gl');
// maplibre-gl: lisenssitiedosto on lib/:ssä (sisältää myös mukaan kootut mapbox-gl-js, glfx.js ja d3-color).
pkgs.get('maplibre-gl').text = fs.readFileSync(path.join(ROOT, 'lib', 'maplibre-gl-LICENSE.txt'), 'utf8').trim();

// Apache 2.0 -teksti Capacitor Firebase -lisäosan lisenssistä ilman sen omaa tekijänoikeusriviä (yleinen teksti).
const apache = pkgs.get('@capacitor-firebase/messaging').text.split(/\n\s*END OF TERMS AND CONDITIONS/)[0].trim() + '\n\n   END OF TERMS AND CONDITIONS';
const ISC_LUCIDE = `ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`;
const MIT_FEATHER = `The MIT License (MIT)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
// Ovaalimallin kertoimet (päätös 124, versio 1.1): ocbpy:n mallikertoimet ja aacgmv2:lla laskettu AACGM-taulukko
// aurora-core.js:ssä. Tekstit sanatarkasti repojen LICENSE-tiedostoista (tarkistettu 18.12.2026).
const BSD3_OCBPY = `Copyright (c) 2017, Angeline G. Burrell (AGB) and Gareth Chisham (GC)
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of ocbpy nor the names of its contributors may be used to
  endorse or promote products derived from this software without specific
  prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;
const MIT_AACGMV2 = `The MIT License (MIT)

Copyright (c) [2019] Burrell, van der Meeren, Laundal

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
const fbVer = (() => {   // android/app/build.gradle firebase-messaging -versio (oletus)
  const m = /firebaseMessagingVersion : '([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8'));
  return m ? m[1] : '';
})();
const manual = [
  {name: 'Sora', version: '', license: 'OFL-1.1',
    url: 'https://github.com/sora-xor/sora-font', text: fs.readFileSync(path.join(ROOT, 'vendor', 'suni-ui', 'fonts', 'OFL.txt'), 'utf8').trim()},
  {name: 'Lucide', version: '', license: 'ISC', url: 'https://lucide.dev', text: ISC_LUCIDE},
  {name: 'Feather', version: '', license: 'MIT', url: 'https://github.com/feathericons/feather', text: MIT_FEATHER},
  {name: 'Capacitor (Swift Package)', version: pkgs.get('@capacitor/ios').version, license: 'MIT',
    url: 'https://github.com/ionic-team/capacitor-swift-pm', text: pkgs.get('@capacitor/ios').text},
  {name: 'Firebase Apple SDK (Cloud Messaging)', version: '', license: 'Apache-2.0', url: 'https://github.com/firebase/firebase-ios-sdk', text: apache},
  {name: 'Firebase Android SDK (firebase-messaging)', version: fbVer, license: 'Apache-2.0', url: 'https://firebase.google.com/docs/android/setup', text: apache},
  // RevenueCat-lisäosan natiivit SDK:t (2026-11-23, päätös 68): purchases-hybrid-common, purchases-ios, purchases-android.
  // Kaikki MIT, sama tekijä kuin npm-paketissa -> sama lisenssiteksti.
  {name: 'RevenueCat SDK (purchases-ios, purchases-android, purchases-hybrid-common)', version: '', license: 'MIT',
    url: 'https://github.com/RevenueCat/purchases-hybrid-common', text: pkgs.get('@revenuecat/purchases-capacitor').text},
  {name: 'ocbpy (auroral oval model coefficients)', version: '0.7.0', license: 'BSD-3-Clause', url: 'https://github.com/aburrell/ocbpy', text: BSD3_OCBPY},
  {name: 'aacgmv2 (AACGM-v2 coordinate table)', version: '2.7.1', license: 'MIT', url: 'https://github.com/aburrell/aacgmv2', text: MIT_AACGMV2},
  // Lasinapit (Dev-kokeilu 22.12.2026): LiquidGlassEngine koottu lib/aurora-glass.js:ään (scripts/build-glass.mjs).
  {name: 'liquid-glass-web-react', version: '0.1.1', license: 'MIT', url: 'https://github.com/PallavAg/liquid-glass-web-react',
    text: fs.readFileSync(path.join(ROOT, 'glass', 'LICENSE-liquid-glass-web-react.txt'), 'utf8').trim()},
  {name: 'AndroidX', version: '', license: 'Apache-2.0', url: 'https://developer.android.com/jetpack/androidx', text: apache},
];

const list = [...pkgs.values(), ...manual].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const texts = {}, packages = [];
for(const p of list){
  if(!p.text && p.license === 'MIT' && p.author){   // paketissa ei lisenssitiedostoa: MIT-teksti tekijän nimellä
    p.text = MIT_FEATHER.replace('Copyright (c) 2013-present Cole Bemis', 'Copyright (c) ' + p.author);
  }
  if(!p.text) throw new Error('Lisenssiteksti puuttuu: ' + p.name);
  const id = crypto.createHash('sha1').update(p.text).digest('hex').slice(0, 10);
  texts[id] = p.text;
  packages.push({name: p.name, version: p.version, license: p.license, url: p.url, text: id});
}
const json = JSON.stringify({v: 1, packages, texts}) + '\n';
if(process.argv.includes('--check')){
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if(cur !== json){ console.error('lib/oss-licenses.json ei ole ajan tasalla: aja node scripts/build-licenses.mjs'); process.exit(1); }
  console.log('OK: lib/oss-licenses.json ajan tasalla (' + packages.length + ' osaa)');
}else{
  fs.writeFileSync(OUT, json);
  console.log('lib/oss-licenses.json:', packages.length, 'osaa,', Object.keys(texts).length, 'eri lisenssitekstiä,', Math.round(json.length / 1024), 'kt');
}
