# Kolmannen osapuolen lisenssit

**Sovelluksessa näkyvä luettelo (2026-11-22, Julkaisutarkistus 2 kohta 4.15):** Tietoja ja lähteet ->
"Avoimen lähdekoodin lisenssit" näyttää kaikki sovellukseen paketoitavat osat lisenssiteksteineen
tiedostosta `lib/oss-licenses.json`. Se kootaan riippuvuuksista skriptillä `scripts/build-licenses.mjs`
(package.jsonin `dependencies` = Capacitor ja lisäosat, `maplibre-gl` ajonaikaisine riippuvuuksineen,
sekä käsin: Sora, Lucide, Feather, Capacitor Swift Package, Firebase Apple / Android SDK, AndroidX).
**Riippuvuus muuttuu -> aja `node scripts/build-licenses.mjs`** (testi `tests/licenses.test.mjs`
tarkistaa, kun node_modules on asennettu).

Tämä tiedosto kattaa lisäksi sovellukseen (`index.html`) upotetut kolmannen
osapuolen kuvakkeet. Samat tekijänoikeus- ja lisenssitekstit ovat myös
`index.html`:n alussa kommenttina, joten ne kulkevat julkaistun sivun
mukana (lisenssiehto: "appear in all copies").

Karttojen, säädatan ja avaruussään lähteet ja niiden ehdot: ks.
README.md "Datalähteet ja niiden ehdot".

## Lucide-kuvakkeet (ISC) ja Feather-kuvakkeet (MIT)

Lähde: https://lucide.dev, https://github.com/lucide-icons/lucide
(lisenssi tarkistettu 2026-10 repon LICENSE-tiedostosta).

Käytössä (SVG-polut upotettu `index.html`:ään):

| Kuvake | Käyttö |
|---|---|
| `cloud-sun` | säänappi |
| `wind` | säävalikon tuulinappi |
| `layers` | karttapohjan nappi, Tietoa tasoista -näkymän Säämallit-osio |
| `info` | infonappi |
| `layout-grid` | "Kaikki kamerat" |
| `video` | kameranappi ja kartan kameramerkit |
| `settings` | Asetukset |
| `chevron-down`, `check` | pudotusvalikot |
| `sliders-horizontal` | Guide-paneelin "takaisin syötteisiin" -nappi (1.12.2026) |
| `chevron-left` | paluunuoli "‹ Tasot" (`map` poistettu 20.11., Karttapohja-valinta poistui päätöksellä 44) |
| `navigation` | Reittiohjeet-nappi (lippu, Omat paikat) |
| `arrow-down-wide-narrow` | Kaikki kamerat -ikkunan järjestysnappi |
| `flame`, `square-parking` | omien paikkojen kuvakkeet nuotio, pysäköinti (päätös 160) |

Lucide on Feather-kuvakkeiden jatkokehitys; Featherista periytyvät
kuvakkeet (mm. `video`, `settings`) ovat MIT-lisenssillä, muut
ISC-lisenssillä. Molemmat sallivat käytön, muokkauksen ja levityksen
(myös kaupallisesti), kunhan alla olevat ilmoitukset säilyvät.

### ISC License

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
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

### The MIT License (MIT) (Featherista periytyvät kuvakkeet)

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
SOFTWARE.

## MapLibre GL JS 3.6.2 (BSD-3-Clause)

Lähde: https://github.com/maplibre/maplibre-gl-js (npm `maplibre-gl@3.6.2`,
`dist/maplibre-gl.js` ja `dist/maplibre-gl.css` sellaisenaan).
Tarjoillaan 2026-10 alkaen sovelluksen omista tiedostoista (`lib/`) CDN:n
sijaan (latausnopeus, ks. MUISTIO-lataus.md). Lisenssiteksti:
`lib/maplibre-gl-LICENSE.txt` (julkaistaan kirjaston mukana); tiedoston
`maplibre-gl.js` alussa on lisäksi kirjaston oma tekijänoikeusilmoitus.

## liquid-glass-web-react 0.1.1 (MIT)

Lasinappien (Dev-kokeilu, Kehittäjä > Lasinapit (testi), 22.12.2026) taittumamoottori `LiquidGlassEngine`,
koottu tiedostoon `lib/aurora-glass.js` (`scripts/build-glass.mjs`, lähde `glass/aurora-glass.src.js`).
Lähde: https://github.com/PallavAg/liquid-glass-web-react

```
MIT License

Copyright (c) 2026 Pallav Agarwal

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
SOFTWARE.
```

## Sora-fontti (SIL Open Font License 1.1)

Copyright 2019 The Sora Project Authors (https://github.com/sora-xor/sora-font).
Sovelluksen ainoa fontti (päätös 31, suni-ui). Tiedostot `vendor/suni-ui/fonts/sora-latin-wght-normal.woff2`
ja `vendor/suni-ui/fonts/sora-latin-ext-wght-normal.woff2` (muuttuva fontti 100-800, paketista
`@fontsource-variable/sora` 5.3.0, ei muutoksia). Lisenssiteksti: `vendor/suni-ui/fonts/OFL.txt`
(julkaistaan fonttien mukana) ja sovelluksen lisenssiluettelo.

## Ovaalimallin kertoimet ja AACGM-taulukko (päätös 124, 2026-12-04)

`aurora-core.js` sisältää Starkovin (1994) ja Gussenhovenin ym. (1983) ovaalimallien kertoimet sellaisinaan
ocbpy-kirjaston tiedostosta `ocbpy/boundaries/models.py` (versio 0.7.0, tarkistettu 3.12.2026). Koodia ei ole kopioitu.

ocbpy: BSD 3-Clause License (https://github.com/aburrell/ocbpy, LICENSE). Mukana vain julkaistujen mallien lukuarvot.
Lisenssi sanatarkasti (tarkistettu 18.12.2026, myös sovelluksen lisenssiluettelossa `lib/oss-licenses.json`):

```
Copyright (c) 2017, Angeline G. Burrell (AGB) and Gareth Chisham (GC)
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
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

AACGM-v2-taulukko (1° hila, 55–85° N, 30° W–60° E) on laskettu aacgmv2 2.7.1 -paketilla skriptillä
`scripts/ovaali/aacgm_taulukko.py`. AACGM-v2-kertoimet jaetaan aacgmv2-paketin mukana MIT-lisenssillä; taulukko sisältää
vain laskettuja koordinaattiarvoja (ei koodia eikä kerroinaineistoa). Viittausohje: Shepherd (2014), JGR 119.
Lisenssi sanatarkasti (myös sovelluksen lisenssiluettelossa):

```
The MIT License (MIT)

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
SOFTWARE.
```

Kp→AL-muunnos |AL| = 18 − 12,3 Kp + 27,2 Kp² − 2 Kp³ (nT) on Starkovin (1994) artikkelista, sellaisena kuin sen
esittävät Sigernes ym. (2011), Two methods to forecast auroral displays, J. Space Weather Space Clim. 1, A03
(avoin julkaisu, https://doi.org/10.1051/swsc/2011003). Kaava on julkaistu tieteellinen tulos, ei tekijänoikeudellista
aineistoa; sovelluksen teksteissä ei mainita mallien eikä artikkelien nimiä (ARCHITECTURE.md §8).

## Kuntarajat (omien paikkojen nimiehdotus, päätös 59, 2026-11-16)

`data/kunnat.json` on tuotettu skriptillä `scripts/build-kunnat.py` (työnkulku
`kuntarajat.yml`) alla olevista aineistoista: rajat on yleistetty
(shapely `coverage_simplify`, ks. skripti) ja koordinaatit pyöristetty 0,0001
asteeseen. Aineistoa käytetään vain puhelimessa: kunta päätellään tallennettavan
paikan koordinaateista, eikä koordinaatteja lähetetä millekään palvelulle.

| Maa | Lähde | Lisenssi | Maininta |
|---|---|---|---|
| Suomi | Tilastokeskus, kuntarajat 1:1 000 000 (`tilastointialueet:kunta1000k_<vuosi>`, pohja Maanmittauslaitoksen kuntajako), https://stat.fi/org/avoindata/paikkatietoaineistot.html | CC BY 4.0 | "Sisältää Tilastokeskuksen kuntarajat-aineistoa (pohja: Maanmittauslaitos), muokattu" |
| Ruotsi | SCB, Digitala gränser, kommuner (pohja Lantmäteriet), https://www.scb.se/hitta-statistik/regional-statistik-och-kartor/regionala-indelningar/digitala-granser/ | CC0 | ei vaadita; annetaan "Källa: SCB" |
| Norja | Kartverket, Administrative enheter kommuner (Geonorge), https://www.kartverket.no/api-og-data/vilkar-for-bruk | CC BY 4.0 | "© Kartverket, muokattu" |

Maininnat näkyvät sovelluksen Tietoja ja lähteet -luettelossa (`ABOUT_SOURCES`).

## Sääaineistojen ja kameroiden vaaditut maininnat (2026-11-22, kohta 4.15)

Näkyvät Tietoja ja lähteet -luettelossa (`ABOUT_SOURCES`, i18n `about.ecmwfNote`, `about.dwdNote`; kamerat
cameras.json `credit`).

| Lähde | Vaatimus | Sovelluksessa |
|---|---|---|
| ECMWF Open Data (CC BY 4.0) | ©-lause, linkki lisenssiin, maininta muutoksista; vastuuvapauslauseke (ECMWF:n ehdot, apps.ecmwf.int/datasets/licences/general) | "© <vuosi> European Centre for Medium-Range Weather Forecasts (ECMWF) · CC BY 4.0" + muutokset (alue rajattu, hila harvennettu, pakattu kuvaksi) + "ECMWF ei vastaa ..." |
| Deutscher Wetterdienst (GeoNutzV § 3) | Lähdemerkintä; muokatussa datassa muutosmaininta (dwd.de/copyright) | "Datenbasis: Deutscher Wetterdienst · GeoNutzV" + "Muokattu: hila rajattu ja harvennettu, esitetty kartalla" |
| IRF Kiruna, KAGO (CC BY 4.0) | Esimerkkimaininta irf.se/en/forskning/kago/license | "Data from Kiruna allsky camera provided by Kiruna Atmospheric and Geophysical Observatory at Swedish Institute of Space Physics under CC BY 4.0." |

Lähdesivuja ei voitu avata kehitysympäristöstä (verkko estetty); vaatimukset tarkistettu hakutuloksista
22.11.2026. Pekka tarkistaa sanamuodot lähteiden sivuilta ennen julkaisua.
