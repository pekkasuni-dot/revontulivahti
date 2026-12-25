# Keveys, vaihe 2: halvat säästöt puhelimessa (22.11.2026)

Toimeksianto "Päätökset 68–71 ja toimeksianto: julkaisukorjaukset ja keveys", osa B vaihe 2; kohtanumerot raportista
Julkaisutarkistus 2. Haara `claude/vigilant-archimedes-uftifj`. Kaikki muutokset ovat **verkkopuolta** (`index.html`);
natiivikoodiin ei kosketa.

**Mittaustapa (SIMULOITU, ei oikea puhelin):** `node scripts/screenshots.mjs --offline --states=kevyys,kevyys-tausta,ovation-pikseli`
headless-Chromiumissa (SwiftShader-ohjelmistorenderöinti, synteettinen data). Ruutuaika CPU 4x hidastettuna
(`Emulation.setCPUThrottlingRate`). "Ennen" = main (a054a0cf...) samalla mittausskriptillä, "jälkeen" = tämä haara.
SwiftShader piirtää GPU:n työn prosessorilla, joten ruutumäärät ovat suhteellisia, eivät puhelimen lukuja.

| Kohta | Mittari | Ennen | Jälkeen |
|---|---|---|---|
| 2.4 pikselitiheys enintään 2 | kartan piirtopuskuri 430 × 932, DPR 3 | 1290 × 2796 (3,6 Mpx) | 860 × 1864 (1,6 Mpx, −56 %) |
| | ruutuja/s tuuli päällä, DPR 3, CPU 4x | 4,3 | 9,3 |
| | DPR 2 -puhelin (360 × 640) | 720 × 1280 | 720 × 1280 (ei muutosta, kuvat pikseleittäin samat) |
| 2.5 tuuli peitossa | ruutuja/s täysi tasovalikko (360, CPU 4x) | 14,5 | 0 |
| | Omat paikat -näkymä | 13,0 | 0 |
| | Kaikki kamerat -ruudukko | 13,0 | 1,5 (kuvien lataus piirtää; hiukkaset eivät liiku) |
| | hiukkaset paikallaan peitossa / jatkavat sulkiessa | ei / kyllä | kyllä / kyllä |
| 2.6 OVATION-kuva | kuvan koko | 1440 × 1392 px, data-URL 58 kt | 180 × 174 px, 2 kt |
| | muodostusaika (ka. 5 kertaa) | 16,1 ms (DPR 3: 20,3) | 4,2 ms (DPR 3: 2,1) |
| | pikselivertailu z3 ja z5, 360 ja 430 px | – | **0 eroavaa pikseliä** |
| 2.12/2.13 kamerakortti taustalla | video / ajastin piilossa | käynnissä / käynnissä | pois / pois |
| | näkyviin palatessa samassa kortissa | – | video ja ajastin takaisin |
| 2.13 ajastinvuoto | kortti suljetaan oEmbed-haun aikana (1,5 s viive): ajastin jää käyntiin | kyllä (vuoto) | ei |
| 2.20 mallidatan tuntipäivitys | haku piilossa | kyllä | ei (näkyviin palatessa yli 30 min tauon jälkeen kuten ennen) |

2.20 on tarkistettu koodista (ajastin ohittaa kierroksen, kun `document.hidden`); tuntiajastinta ei voitu ajaa testissä.

## Puhelintesti 23.11.2026 (Pekka)

Kaikki toimii, eroa käytössä ei huomaa. Kartta terävä iPhonella -> `MAP_MAX_PIXEL_RATIO` 2 pidetään. Tuuli pysähtyy
tasovalikon, kameraruudukon ja Omat paikat -ikkunan alla ja jatkuu sulkiessa; valikon yläpuolelle jäävällä kartalla näkyy
muutama pysähtynyt hiukkanen (hyväksytty).

## Päätettävää / huomiot

- **2.4 Teräväpiirto DPR 3:lla (useimmat iPhonet).** Kartan omat tekstit (paikannimet) ja viivat piirretään nyt 2x puskuriin
  ja venytetään 3x näytölle: kahdesti suurennettuna nimiteksti on hieman pehmeämpi (`muistio-liitteet/keveys-vaihe2/
  dpr3-teksti-2x-suurennos.png`, vasen ennen, oikea jälkeen). Oikeassa koossa ero on pieni (`dpr3-kartta-ennen-jalkeen.png`).
  Käyttöliittymä (napit, ikkunat, tekstit HTML:ssä) ei muutu. **Tarkistettava iPhonella;** jos paikannimet näyttävät sumeilta,
  `MAP_MAX_PIXEL_RATIO = 3` palauttaa ennalleen (yksi rivi). Androidin DPR 2,6–3,5 -puhelimilla sama.
- **2.5 30 fps:ää ei toteutettu.** Sulavuutta ei voi verrata ilman oikeaa puhelinta (headless ei näytä nykimistä), ja ehto
  oli "vain jos yhtä sulava". Ehdotus: kokeillaan Dev-versiossa kehittäjäkytkimellä, jos tuuli kuormittaa puhelinta mitatusti.
- Peittävät ikkunat ovat lasia (sumennettu kartta näkyy läpi): pysäytetty tuuli näkyy sumeana pysähtyneenä kuvana. Sama
  käytös oli jo infoikkunalla.

## Puhelimella tarkistettavat

1. DPR 3 -iPhone: paikannimet, rantaviiva ja rajat kartalla terävät (vertaa vanhaan TestFlight-versioon).
2. Tuuli päälle, ☰ auki (täysi tasovalikko): ei näkyvää haittaa; suljettaessa tuuli jatkuu heti samasta kohdasta. Sama
   Omat paikat -näkymälle (tähtinappi > lista) ja Kaikki kamerat -ruudukolle. Ikkunaa vedettäessä alas tuuli liikkuu.
3. YouTube-kameran kortti auki -> sovellus taustalle (kotinäyttö) -> takaisin: video käynnistyy uudelleen samaan korttiin.
   iPhonella natiivi soitin (päätös 79), Androidilla upotus.
4. Still-kameran kortti: taustalta palatessa kuva päivittyy edelleen 5 min välein.
5. OVATION-taso näyttää samalta kuin ennen (ruudut terävät, värit samat) eri zoomeilla.

# Keveys, vaihe 4: muisti ja aikajana (23.11.2026)

Toimeksianto "Päätökset 68–71 ja toimeksianto: julkaisukorjaukset ja keveys", vaihe 4; kohtanumerot raportista
Julkaisutarkistus 2 (2.8, 2.15, 2.16). Haara `claude/vigilant-archimedes-uftifj`. Kaikki muutokset **verkkopuolta**
(`index.html`, `aurora-core.js`); natiivikoodiin ei kosketa, eikä kauppakäännöstä tarvita Dev-version testiin.

## Mitä tehtiin

- **2.8 Tasojärjestys ja rajaviiva:** aikajanan askel ajoi `renderClouds` → `reorderAllLayers` (39 x `moveLayer`) ja
  rajaviivan `setData` kahdesti. Nyt järjestys vain, kun pilvitaso lisätään; `setData` vain, kun raja muuttuu (hila, malli,
  satelliittitila); näkyvyys vain, kun se muuttuu.
- **2.15 PNG-purku Web Workerissa** (`pngWorkerGet`, Blob-URL, sama purkukoodi kuin ennen). Worker ei käytettävissä tai
  virhe → pääsäie → canvas, kuten ennen. Askelten latautuminen piirtää infoikkunan kerran ruudunpäivityksessä
  (`scheduleRenderInfo`, rAF).
- **2.16 Askelten muisti:** pilvi-, kerros-, sumu- ja tuuliaskeleet tavuina (Uint8Array, 1 tavu/piste, ennen Float32Array
  4 tavua). Tavu = PNG:n / tiedoston arvo sellaisenaan, luku hakutaulusta → **bitilleen sama luku kuin ennen**
  (`tests/field-bytes.test.mjs`: kaikki 256 tavuarvoa, näytteistys, pilvikerroin, Tänä yönä -tunnin pilvi ja
  mahdollisuus-% 400 satunnaispisteessä, myös puuttuva data). Muistiraja `STEP_MEM` (LRU) = aikajanan pituus 26 askelta:
  koko aikajanan selaus pysyy muistissa (ehto "selaus ei saa hidastua"), vapautuvat menneet tunnit; tämän yön tunnit
  (pimeä jakso infoikkunan kohteessa ±1 h ja Tänä yönä -laskennan tunnit) pysyvät aina. Vain Cache API:ssa olevat askeleet
  vapautuvat → uudelleenpurku puhelimen välimuistista, ei verkosta. Kerros- ja sumuhila vapautuvat, kun valinta vaihtuu.

## Mittaus (SIMULOITU, ei oikea puhelin)

`node scripts/screenshots.mjs --offline --mitta --model=harmonie --sizes=360x640 --states=mitta --mitta-min=10`:
headless Chromium (SwiftShader-ohjelmistopiirto), HARMONIE oikean kokoisena (412 × 801, 31 tuntiaskelta PNG:nä, kerrokset,
sumu, tuuli 206 × 401), tuuli ja pilvet päällä. CPU 4x / 6x hidastettuna (`Emulation.setCPUThrottlingRate`; HUOM: hidastus
ei koske Workeria, joten purun kokonaisaika ei ole vertailukelpoinen, pääsäikeen jumi on). 10 min käyttö = aikajana
edestakaisin, pilvikerrokset ja sumu vuorotellen, infoikkunan Tänä yönä ja 7 vrk, kamerakortit (80–84 kierrosta).
"Ennen" = main 354a8da4 samalla mittausskriptillä.

| Mittari | Ennen | Jälkeen |
|---|---|---|
| `moveLayer` / aikajanan askel | 39 | 0 |
| rajaviivan `setData` / askel | 2 | 0 |
| askeleen käsittelijä (JS), mediaani, CPU 4x / 6x | 1,9 / 2,6 ms | 1,0 / 1,5 ms |
| sama 10 min käytön jälkeen, CPU 6x | 2,5 ms | 1,3 ms |
| askel → seuraava piirretty ruutu, mediaani, CPU 6x (sis. ohjelmistopiirron) | 370 ms | 333 ms |
| sama 10 min jälkeen | 388 ms | 311 ms |
| PNG-purku 30 kenttää, pääsäikeen pisin jumi, CPU 1x / 4x | 9 / 28 ms | 5 / 8 ms |
| kylmä selaus 25 h (lataus + purku), kaikki valmiina, CPU 4x, 3 ajoa | 7,6 / 7,8 / 7,8 s | 6,4 / 7,1 / 9,3 s |
| kylmä selaus yläpilvikerros, 3 ajoa | 7,2 / 7,3 / 7,5 s | 6,0 / 6,1 / 6,2 s |
| askeldata muistissa 10 min jälkeen (pilvet + kerrokset + sumu + tuuli) | 34 + 98 + 33 + 17 = **182 Mt** | 8,8 + 0 + 0 + 4,1 = **12,9 Mt** |
| kerros valittuna, koko aikajana selattu | 98 Mt | 26 Mt |
| JS-keko (oliot, ilman askeltaulukoita) 10 min jälkeen | 10,6 Mt | 10,2 Mt |

Ruutuaika on SwiftShaderin suhteellinen luku (GPU:n työ prosessorilla), ei puhelimen. Kylmän selauksen 9,3 s oli
10 minuutin ajon alussa (kone kuormitettu); toistoissa jälkeen-versio oli nopeampi.

**Ulkoasu ja luvut:** pikselivertailu ennen/jälkeen (`--time=2026-11-23T19:00:00Z`, 360 ja 430 px): pilvet (ECMWF),
yläpilvet ja sumu (HARMONIE PNG), IL-ennuste puuttuvalla alueella lipun kanssa, Nyt-välilehti ja Tänä yönä -kaavio →
**0 eroavaa pikseliä** (paitsi versionumero v1.418 → v1.419).

**Toimintatesti** `--states=muisti-vapautus` (raja pienennetty 5:een): 3 askelta vapautui, uusi selaus purki ne
välimuistista **0 verkkohaulla**, tämän yön 19 tuntia pysyivät muistissa, yläpilvikerros 26 askelta → 0 valinnan
vaihtuessa ja takaisin ilman verkkohakua. Regressiotilat `webgl-palautus, sat-tila, kerros-puuttuu, sumu-ecmwf,
yhteys-cors, kevyys, pilleri-pois, viikko-malli, sat-kauppa-varapolku, --quick` läpi ilman JS-virheitä.

## Puhelintesti 23.11.2026 (Pekka, vaihe 4)

Aikajana selautuu sujuvasti molemmilla puhelimilla, yläpilvet näkyvät toisella kerralla heti, lentokonetilassa nähdyt
tunnit näkyvät.

## Kesken vaiheista 2 ja 3 (ratkaistu 23.11.: 30 fps pois, HARMONIEn ohitus pois, reunavälimuisti lykätty omaan verkkotunnukseen)

- Vaihe 2: 2.5 tuulen 30 fps ei toteutettu (ehto "vain jos yhtä sulava" vaatii puhelinta); DPR 3 -iPhonen
  paikannimien terävyys hyväksytty 23.11.
- Vaihe 3: HARMONIEn jo julkaistun ajon ohitus (`HARMONIE_SKIP`) ja satelliitti-Workerin reunavälimuisti omalla
  verkkotunnuksella ovat päätettävinä (MUISTIO-palvelinajot.md).

## Puhelimella tarkistettavat (vaihe 4)

1. **Xperia (Android Dev): aikajanan selaus** edestakaisin koko matkalta HARMONIE ja ICON-EU, pilvet + tuuli päällä:
   sulava, ei pysähdyksiä. Sama yläpilvet- ja sumuvalinnalla (ensimmäinen selaus lataa, toinen muistista).
2. Kerroksen vaihto Pilvet → Yläpilvet → Pilvet → Yläpilvet: kerros näkyy heti (ei latausmerkkiä toisella kerralla).
3. Tänä yönä -välilehti 10 min käytön jälkeen: kaavio heti, ei "latautuu".
4. Pilvet, sumu ja IL:n puuttuva alue näyttävät samalta kuin ennen; lipun prosentit samat.
5. Lentokonetila sovelluksen ollessa auki: jo nähdyt tunnit selautuvat yhä (välimuistista).
6. iPhone: sama selaus; Worker toimii WKWebViewssä (Kehittäjä-näkymä / konsoli: ei "PNG-Worker ei toimi").

# Nopeusmittaus puhelimella (25.12.2026, Pekka: hidas vanhalla Xperialla)

Pekan havainto: Aurora Dev toimii hitaasti vanhalla Xperialla, sekä lasinapeilla että ilman. Aiemmat mittaukset ovat simuloituja
(ohjelmallinen piirto), joten syytä ei voi päätellä niistä. **Nopeutuksia ehdotetaan vasta puhelimen mittaustulosten perusteella.**
Tavoitetasoa (kuinka vanhoille puhelimille sovellus tehdään kevyeksi) ei ole päätetty.

`lib/aurora-perf.js`, vain Dev (Kehittäjä > Nopeusmittaus (testi), ladataan laiskasti; kauppaversiossa ei rivejä eikä latausta).
Verkkopuolta. Tulokset jäävät puhelimeen (`rv-perf-log`, 4 viimeisintä), mitään ei lähetetä; käyttäjä kopioi tekstin.
- **Mittaa nopeus** (~1,5–2 min, 21 kohtaa): sama kartan siirto eri tasoilla, sitten yksi asia kerrallaan pois (tarkkuus 1x, sumennukset,
  napit ja tekstit, lasiaikajana), aikajana 12 h kahdesti, ikkunat ja välilehdet. Alkutila palautetaan, myös keskeytyksessä.
- **Nauhoita: käytä itse 60 s:** hitaimmat kosketukset (odotus / koodi / piirto) ja jumit.
- **Tulkinta:** tarkkuus 1x nopeuttaa selvästi -> näytönohjaimen täyttö rajoittaa. "Suoritin" lähellä ruudun kestoa -> pääsäie rajoittaa.
  Ilman sumennuksia nopeampi -> `backdrop-filter`. "Pisimmät jumit" nimeää funktion (Chrome 123+). GPU-aika vain, jos puhelin antaa sen.
- Käynnistyksen hetket: `performance.mark` `rv-start`, `rv-map`, `rv-clouds`, `rv-idle`. Dev-versiossa luvut sisältävät sovelluksen
  latauksen verkosta, joten ne eivät kuvaa kauppaversion käynnistystä.
- Testi: `screenshots.mjs --offline --states=nopeusmittaus` (`PERF_CPU=4` hidastaa suoritinta).
- Malli ilman tuulta (Yhdistetty ennuste): mittaus vaihtaa ECMWF:n mittauksen ajaksi ja palauttaa valinnan; kartan riveillä tuulihiukkasten
  määrä tai "TUULI EI PIIRTYNYT" (korjaus 25.12., v1.701: Pekan iPhone-mittauksessa tuuli jäi mittaamatta).
- **Tulos 25.12.2026, Pekan iPhone 13 mini -kokoinen näyttö (375 × 812 × 3), v1.700, lasinapit ja lasiaikajana päällä, ei tuulta:** kartan siirto 60 ruutua/s
  kaikilla mitatuilla tasoilla, hitaita 0–1 %, pisin 32 ms, suoritin 2–3 ms; aikajana 26 ms; ikkunat alkavat 27–55 ms, 58–61 ruutua/s;
  tasovalikko 52 ms, ilman sumennuksia 18 ms. Kartta valmis 1,7 s. Vertailukohta Xperian mittaukselle.
- **Oman käytön nauhoitus, sama iPhone (60 s):** 59 ruutua/s, 4 pysähdystä: Analysoi 3 kpl (pisin 320 ms), Pilvianalyysi-nappi 1 (108 ms);
  muut hitaimmat kosketukset 48–96 ms. Nauhoitus paljasti myös puuttuvat käännökset `model.name.median` ja `model.name.gfs` (vain ruudunlukijan teksti, korjattu v1.702).
- **Xperia (H8324, Android 10, v1.702, lasinapit päällä), 25.12.2026:** automaattinen mittaus 60 ruutua/s kaikilla tasoilla, suoritin ~10 ms/ruutu (iPhone 2–3),
  sumennusten poisto ei auta. Oma käyttö: 51 ruutua/s, 16 pysähdystä, kosketukset 104–152 ms. **Selvä syy Pilvianalyysin Analysoi: pääsäie jumissa 0,9 s + 1,36 s.**
  Kumpikin on koko `guideAreasAnalyze`: 1. ajo heti isokronin jälkeen (`guideRun` -> `guideCompute`) palauttaa vain 'loading' (pyytää pilviaskeleet),
  2. ajo `guideStepsIdle`n jälkeen laskee tuloksen. Profiili (Node, synteettiset 5 mallia, 60 min): noin 31 000 pistekutsua, yli puolet ajasta pilviarvon
  näytteistykseen (`hourCloudPct`/`sampleGridField`). Ehdotus: 1. ajo pyytää vain askeleet, näytteistys tunneittain esilasketuilla indekseillä, laskenta paloissa
  tai Web Workerissa; tulos bitilleen sama. Pienemmät: `guideZoneLabelsSync` 80 ms, ilmakuvan tiilet pääsäikeessä 28–39 ms/kutsu, lasinapin 1. painallus 47 ms.
- **Toteutettu v1.703 (Pekan valinta 25.12.2026):** `guideAreasReady` (harva pisteistö pyytää askeleet ilman laskentaa), `hourCloudSampler` (tunnin indeksit kerran),
  `guideAreasSteps` (generaattori) + `guideComputeAreasAsync` (10 ms:n palat). Tulos täsmälleen sama (27 vertailua vanhaan + 1 milj. pistettä). Suoritin 6x hidastettuna,
  2 h ajoaika: pisin jumi 2,54 s -> 0,19 s, tulos 6,0 s -> 4,5 s. Puhelimella mittaamatta.
- **Infoikkunan esilämmitys v1.703 (V111):** `warmSheet` piirtää tasovalikon ja sen jälkeen infoikkunan kerran heti, kun kartta on valmis (ennen vain tasovalikko, 2,5 s
  käynnistyksestä). Ei logoruudun aikana: käyttöjärjestelmän logoruutu poistuu ennen kuin kartta ja ikkunat ovat olemassa, ja sen pidentäminen hidastaisi käynnistystä. Puhelimella testaamatta.

**Avoinna:** tavoitelaitteet (vanhat vai uudemmat puhelimet) päättämättä.
- **Puhelintesti 25.12.2026 klo 21.54 (iPhone, v1.703):** infoikkuna avautuu nopeasti, samoin tasovalikko (Pekka). Klo 22.16 Pekka vahvisti loput: reitti piirtyy ilman kosketusta, vihreä kehys poissa, kaavion klo 5 palkki näkyy; Analysoi Xperialla mitattu (alla).
- **Korjaus v1.704 (25.12.2026):** v1.703:n laskentapala `guideSlice(fn)` korvasi samannimisen reitin piirtofunktion -> animaatio kaatui reitin alkaessa ja reitti näkyi vasta kosketuksesta (Pekka, iPhone). Nimi nyt `guideCalcSlice`; testit `funktionimet.test.mjs` ja `guide-alueet` (reitti piirtyy ilman kosketusta).

### Xperia v1.704, oman käytön nauhoitus 25.12.2026 klo 22.10 (Pekka)
Analysoin pisin jumi 1360 ms -> 213 ms ja pysähdykset 8 -> 5 kpl (pisin 1340 -> 198 ms); 51 -> 54 ruutua/s, yli 80 ms pysähdyksiä 16 -> 14.
Kahden nauhoituksen välillä käytettiin eri näkymiä, joten muut luvut ovat vain suuntaa antavia. Pisimmät jäljellä olevat: `guideZoneLabelsSync` 62–81 ms,
Kaikki kamerat -ruudukko 115–171 ms, 7 vrk:n yön avaus 184 ms (piirtoa), `rebuildCoastLines` 61 ms, lasinapin ensimmäinen painallus 95 ms.
