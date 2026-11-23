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
