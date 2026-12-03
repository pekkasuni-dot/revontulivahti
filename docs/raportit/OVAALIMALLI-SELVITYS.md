# Ovaalimallin selvitys (Toimeksianto 6 B, 3.12.2026)

Päätös 120 kohta 1. Vain selvitys: sovellukseen ei ole tehty muutoksia. Toteutuksesta päätetään vertailukäyrien perusteella.

Aineisto ja skriptit:

- `scripts/ovaali/`: `ovaali.mjs` (malli), `vertailu.mjs`, `aacgm_taulukko.py`, `kayrat.py`, `starkov-kertoimet.json`
- `docs/raportit/ovaalimalli/`: `kayrat.png`, `vertailu-tulos.md`, `vertailu.json`, `aacgm-1deg.json`

Tulokset voi ajaa uudelleen kohdan 7 ohjeilla.

## Yhteenveto

- **Lähde:** käyttökelpoisin on Starkovin (1994) malli. Siinä ovaalin etelä- ja pohjoisraja ovat magneettisen paikallisajan (MLT) ja AL-indeksin funktioita, ja AL lasketaan Kp:stä. Kertoimet ovat avoimessa ocbpy-kirjastossa BSD 3-Clause -lisenssillä, jonka kaupallinen käyttö sallii mainintaehdolla.
  - Feldstein ja Starkov (1967) on maksumuurin takana, ja Starkov (1994) on sen päivitys.
  - OVATION Primesta ei löytynyt Kp-versiota: se toimii aurinkotuulella, joka ei kelpaa 1–7 vrk:n ennusteeseen.
- **Lokivertailu:** uusi malli korreloi toteutuneen OVATIONin kanssa selvästi paremmin, kun käytetään etukäteen annettua Kp-ennustetta.

  | Paikka | Vanha 6 h | Uusi 6 h | Vanha 24 h | Uusi 24 h |
  |---|---|---|---|---|
  | Rovaniemi | 0,28 | **0,49** | 0,13 | **0,43** |
  | Kilpisjärvi | 0,04 | **0,43** | −0,03 | **0,39** |

  Myös taso osuu lähemmäs OVATIONia: Rovaniemellä keskiarvo on OVATION 10 %, vanha 35 % ja uusi 12 %.
- **Tärkeä varaus:** lähes koko parannus tulee yön ajasta (MLT), ei Kp:stä. Kun Kp kiinnitetään arvoon 2, korrelaatio on silti 0,37–0,47, eli yhtä hyvä kuin oikealla Kp:llä. Lokijaksolla Kp oli 83 %:ssa ajoista 0–1 eikä kertaakaan yli 5. Siksi loki ei vielä kerro, erotteleeko malli hiljaisen yön myrskyyöstä. Se kertoo vain, että käyrän muoto yön sisällä on oikea.
- **Korjattu geomagneettinen leveys:** AACGM-v2-taulukko sovelluksen alueelle on pieni. 2° hila riittää: 736 pistettä, 2,6 kt pakattuna ja interpolointivirhe enintään 0,06°.

## 1. Lähteet, toteutukset ja lisenssit

| Malli | Mitä se antaa | Avoin toteutus / kertoimet | Lisenssi | Käyttökelpoisuus |
|---|---|---|---|---|
| **Feldstein ja Starkov 1967**, Planet. Space Sci. 15, 209 | Ovaalin rajat Kp-luokittain (kuvina) | Ei löytynyt avointa versiota. Holzworth ja Meng (1975, GRL 2, 377) sovittivat ovaaleihin Fourier-sarjan, mutta kertoimia en saanut. | Elsevier / AGU (Wiley), ei avoin (tarkistamatta) | Ei. Starkov 1994 on sama malli päivitettynä. |
| **Starkov 1994**, Geomagn. Aeron. 34(3), 331 | Ovaalin napapuolen ja ekvaattorin puoleinen raja sekä diffuusin revontulen raja, CGM-koordinaateissa, MLT:n ja AL:n funktiona | Kertoimet **ocbpy**-kirjastossa (`ocbpy/boundaries/models.py`, `starkov_coefficient_values`). Luvut on luettu lähdekoodista ja kopioitu tiedostoon `starkov-kertoimet.json`. Sama malli on julkaistu artikkelissa Sigernes ym. 2011 (JSWSC 1, A03). | ocbpy: **BSD 3-Clause**, © 2017 Burrell ja Chisham (tarkistettu LICENSE-tiedostosta). Sigernes 2011: todennäköisesti CC BY-NC 3.0 (tarkistamatta). | **Kyllä.** Suositus. |
| **OVATION Prime** (2010/2013) | Todennäköisyyskenttä aurinkotuulen kytkentäfunktiosta | NOAA:n IDL-koodi SourceForgessa, merkintä "Public Domain" (hakutuloksen mukaan, sivua en saanut auki). OvationPyme (Python, kertoimet mukana). | OvationPyme: **LGPL-3** (tarkistettu). NOAA: julkinen (tarkistamatta). | Ei ennusteeseen: Kp-versiota ei löytynyt. Aurinkotuuli tunnetaan vain noin tunnin eteenpäin. Sovelluksen Nyt-välilehti käyttää jo OVATIONia. |
| Zhang ja Paxton 2008 (vertailuksi) | Energiavuo Kp:n funktiona | Kertoimet Sigernes 2011:ssä (tarkistamatta) | Elsevier | Ei tarkistettu. |

Kp:n muunnos AL-indeksiksi on **TARKISTAMATTA**. Käytin kaavaa |AL| = 18 − 12,3 Kp + 27,2 Kp² − 2,0 Kp³ nT. Kaava on Sigernesin (2011) taulukossa 1 lähteenä Starkov 1994b, mutta luvut saatiin vain toisen käden lähteestä (UNIS:n opinnäytetyö). Artikkeli ei auennut tästä ympäristöstä, koska verkko esti swsc-journal.orgin.

Tulokset ovat järkeviä: Kp 3:lla ovaalin etelärajan minimi on 64,2° CGM magneettisen keskiyön tienoilla, ja NOAA:n Kp-taulukossa Kp 3 vastaa noin 64,5°:ta. Kp-arvot vastaavat AL-arvoja seuraavasti:

| Kp | 1 | 3 | 5 | 7 |
|---|---|---|---|---|
| \|AL\| (nT) | 31 | 172 | 387 | 579 |

## 2. Ehdotettu malli

Syötteet ovat Kp (sama NOAA:n 3 h ennuste kuin nyt), paikan korjattu geomagneettinen leveys (CGM, AACGM-taulukosta) ja MLT.

1. **MLT** = 12 + (paikan AACGM-pituusaste − auringon alapisteen dipolipituusaste) / 15. Auringon alapiste lasketaan sovelluksen omalla aurinkokaavalla.
   - Virhe aacgmv2-kirjaston omaan MLT:hen verrattuna (5 paikkaa, koko vuosi tunneittain): keskimäärin 4 min, 95 % alle 15 min, enintään 25 min.
   - aacgmv2:n omaa MLT-koodia ei voi käyttää, koska se on GPL-lisensoitu (ks. kohta 3).
2. **Ovaalin rajat** Starkovin (1994) mukaan: etelä- ja pohjoisraja (CGM-leveys) Kp:n ja MLT:n funktiona. Esimerkkejä (CGM-leveys):

   | | Kp 1 | Kp 3 | Kp 5 |
   |---|---|---|---|
   | Magneettinen keskiyö (MLT 0) | 67,9–70,5° | 64,2–71,9° | 61,8–73,1° |
   | Magneettinen keskipäivä (MLT 12) | 75,6–77,2° | 73,8–75,7° | 72,6–75,1° |

3. **Arvio 0–100 (EHDOTUS, kalibroimaton):**
   - Ovaalin sisällä 100.
   - Ovaalin eteläpuolella arvio laskee suoraviivaisesti nollaan 4,5°:n matkalla. Se vastaa 110 km:n korkeudella olevaa revontulta, joka näkyy pohjoistaivaalla vähintään noin 10° korkeuskulmassa.
   - Ovaalin pohjoispuolella (napalakki) arvio laskee nollaan 3°:n matkalla.
   - Kp vaikuttaa vain rajojen sijaintiin. Pimeys- ja pilvikertoimet säilyvät ennallaan.
   - Luvut 4,5° ja 3° ovat ehdotuksia. Ne pitää kalibroida, jos malli otetaan käyttöön. Päätöksen 120 kohdan 2 mukaan Tänä yönä näyttää joka tapauksessa luokan (Heikko / Kohtalainen / Hyvä), ja luokkarajat päätetään toteutuksessa.

Uusi malli korjaa vanhan mallin kolme tunnettua puutetta:

- Luku vaihtelee yön sisällä: huippu on magneettisen keskiyön tienoilla, Suomessa noin klo 23–01.
- Napapuolen raja on mukana, joten Huippuvuorilla arvio ei ole aina 84 %.
- Uusi malli ei käytä kyllästymissääntöä (päätös 34).

## 3. Korjattu geomagneettinen leveys (AACGM-v2)

Taulukon alue on 55–85° N, 30° W – 60° E (ECMWF:n alue, sovelluksen laajin), korkeus 110 km ja epookki 1.1.2027. Generaattori on `scripts/ovaali/aacgm_taulukko.py`.

| Hila | Pisteitä | Raaka (2 × int16) | gzip | Interpolointivirhe (ka / max) |
|---|---|---|---|---|
| 0,5° | 11 041 | 43,1 kt | 31,2 kt | 0,000° / 0,004° |
| 1° | 2 821 | 11,0 kt | 9,2 kt | 0,001° / 0,013° |
| **2°** | 736 | 2,9 kt | **2,6 kt** | 0,004° / 0,059° |

Suositus on 2° hila (CGM-leveys ja -pituus). Se riittää, koska ovaalin rajojen omakin epävarmuus on asteen luokkaa.

Ero sovelluksen nykyiseen dipolilaskentaan (`magLat`) on pieni Suomessa ja Norjassa, mutta selvä Huippuvuorilla:

| Paikka | Dipoli | AACGM 110 km |
|---|---|---|
| Oulu | 62,25° | 62,33° |
| Rovaniemi | 63,61° | 63,92° |
| Kilpisjärvi | 66,65° | 66,59° |
| Tromssa | 67,46° | 67,27° |
| Longyearbyen | 75,24° | **76,06°** |

**Lähde ja lisenssi:**

- **aacgmv2 2.7.1** (Python): **MIT**, © 2019 Burrell, van der Meeren ja Laundal. Sisältää IGRF-14-kertoimet, jotka ovat voimassa vuoteen 2030.
- **AACGM-v2:n C-kirjasto ja kertoimet** (Shepherd 2014, JGR 119, doi:10.1002/2014JA020264): lisenssiä ei mainita missään (tarkistettu lähdekoodista ja README-tiedostosta). Ohjeena on vain viitata Shepherdiin (2014). Virallisia ehtoja SuperDARNin sivulta en saanut auki.
- **MLT-koodi** (`astalglib.c`) on **GPL-2+**.

Johtopäätös: sovellukseen ei kopioida koodia, vaan ainoastaan valmiiksi laskettu taulukko. MLT lasketaan omalla kaavalla. Taulukon kaupallinen käyttö on todennäköisesti sallittua viittaamalla Shepherdiin (2014), mutta asiaa **ei ole vahvistettu**. Ennen julkaisua kannattaa kysyä SuperDARN-ryhmältä tai Shepherdiltä, tai laskea korjattu leveys IGRF-mallista itse (IGRF on vapaasti käytettävä).

## 4. Tuntikäyrät rinnakkain

![Tuntikäyrät](ovaalimalli/kayrat.png)

Kuva: yö 15.–16.12.2026, pilvetön taivas, arvio kerrottuna pimeyskertoimella. Kellonajat Suomen aikaa.

- **Oranssi** = vanha malli: `kpVisibility` dipolileveydellä ja kyllästymissäännöllä.
- **Sininen** = uusi malli: Starkov 1994, AACGM ja MLT.

Havainnot:

- **Vanha malli on vakio koko pimeän ajan.** Kp 1:llä se antaa Oululle 19 % ja Rovaniemelle 35 %. Kp 3:lla taso on jo katossa (84 %) Rovaniemeltä pohjoiseen.
- **Uusi malli huipentuu magneettisen keskiyön tienoille (noin klo 00–01)** ja on illalla ja aamulla nolla tai matala.
  - Kp 1: Oulu 0 %, Rovaniemi enintään 14 %, Kilpisjärvi enintään 72 %, Tromssa enintään 88 %.
  - Kp 3: Oulu enintään 61 %, Rovaniemi enintään 96 %.
  - Kp 5: koko Lappi on keskiyön tienoilla ovaalin sisällä.
- **Longyearbyen:** vanha malli antaa 84 % kaikilla Kp-tasoilla. Uudessa mallissa Kp 1:llä arvio on 100 % iltapäivällä ja aamupäivällä ja nolla klo 20–02. Tämä on päiväpuolen revontulta (cusp), jota Huippuvuorilla todella nähdään kaamosaikaan.
  - Kp 5:llä ovaali on Huippuvuorten eteläpuolella, joten arvio jää alle 25 %:n.
  - Napalakin omia kaaria malli ei sisällä, joten Huippuvuorten luvut ovat epävarmimpia.
- Uusi malli antaa Helsingille, Tampereelle ja Jyväskylälle Kp 1–2:lla 0 %, kun vanha antaa 2–5 %. OVATIONin keskiarvo näillä paikoilla oli 2–4 %.

## 5. Vertailu kalibrointilokiin (`kpcal-loki`)

Aineisto: 524 tuntiajoa 11.11.–3.12.2026, 11 paikkaa. Mukana vain pimeät tunnit (pimeyskerroin ≥ 0,99). Parit muodostetaan samoilla funktioilla kuin raportissa DATA-ARVIOINTI-1 (`scripts/vertailu/kpcal.mjs`: `pairsFrom`, `aheadPairs`). Vanhan mallin luvut toistuvat: Rovaniemi r = 0,28 (6 h etukäteen) ja 0,13 (24 h). Data-arvioinnissa luvut olivat 0,27 ja 0,11; ero johtuu siitä, että loki on kasvanut.

Taulukon sarakkeet:

- **Kp nyt** = sen hetken toteutunut Kp.
- **6 h / 24 h** = näin paljon etukäteen annettu Kp-ennuste.
- **Pelkkä MLT** = uusi malli, kun Kp on kiinnitetty arvoon 2.

| Paikka | r vanha (Kp nyt) | r uusi (Kp nyt) | r vanha 6 h | r uusi 6 h | r vanha 24 h | r uusi 24 h | r pelkkä MLT | OVATION ka | vanha ka | uusi ka |
|---|---|---|---|---|---|---|---|---|---|---|
| Oulu | 0,38 | 0,40 | 0,29 | 0,48 | 0,15 | 0,41 | 0,41 | 7 | 20 | 4 |
| **Rovaniemi** | 0,39 | 0,43 | **0,28** | **0,49** | **0,13** | **0,43** | 0,44 | 10 | 35 | 12 |
| Levi | 0,35 | 0,44 | 0,27 | 0,48 | 0,12 | 0,42 | 0,45 | 11 | 50 | 20 |
| Sodankylä | 0,38 | 0,45 | 0,29 | 0,50 | 0,14 | 0,44 | 0,47 | 9 | 43 | 17 |
| Kilpisjärvi | 0,36 | 0,47 | 0,04 | 0,43 | −0,03 | 0,39 | 0,42 | 11 | 67 | 34 |
| Utsjoki | 0,36 | 0,46 | 0,03 | 0,39 | −0,05 | 0,34 | 0,39 | 12 | 65 | 43 |
| Tromssa | 0,36 | 0,47 | −0,03 | 0,38 | −0,08 | 0,34 | 0,37 | 12 | 73 | 43 |
| Kaikki paikat | 0,55 | 0,55 | 0,48 | 0,58 | 0,44 | 0,54 | 0,56 | 9 | 40 | 20 |

Helsingin, Tampereen ja Jyväskylän riveiltä puuttuu korrelaatio, koska uusi malli on niillä lokin Kp-tasoilla aina 0. Lyngenin tulokset ovat taulukossa `vertailu-tulos.md`.

Tulkinta:

1. **Etukäteen annetulla ennusteella uusi malli on selvästi parempi kaikkialla**, ja eniten pohjoisessa, jossa vanha malli on kyllästynyt (Kilpisjärvi, Tromssa: r ≈ 0 → 0,4).
2. **Parannus tulee lähes kokonaan MLT:stä.** Pelkkä MLT antaa saman korrelaation kuin oikea Kp, joten lokijakso ei vielä osoita, että Kp-riippuvuus olisi oikein. Syy on aineistossa: Kp oli ajoista 83 %:ssa 0–1, 12 % 2, 4 % 3 ja 1 % 4–5 (suurin arvo 5,0). Kp-riippuvuuden voi arvioida vasta, kun lokissa on useita aktiivisia öitä.
3. **Taso:** uusi malli on lähempänä OVATIONia kuin vanha (Rovaniemi 12 vs. 10 %, Oulu 4 vs. 7 %), mutta pohjoisessa yhä 3–4-kertainen. Ero on odotettu: uusi luku kertoo, onko paikka ovaalin alla tai ulottuvilla, kun taas OVATIONin luku on intensiteettiin sidottu todennäköisyys. Taso kalibroidaan luokkarajoilla, ei kertoimilla.
4. **OVATION ei ole havainto.** Se on sovelluksen ainoa vertailutaso. OVATION itse riippuu vahvasti MLT:stä, mikä selittää osan pelkän MLT:n korrelaatiosta: vertaamme kahta mallia, emme mallia ja todellisuutta.

## 6. Mitä en voinut todentaa

- **Kp:n muunnos AL-indeksiksi** (kertoimet 18 / −12,3 / 27,2 / −2,0) on toisen käden lähteestä. Sigernesin (2011) taulukkoa 1 en saanut auki, koska verkko esti swsc-journal.orgin. Tämä on tärkein tarkistettava kohta, koska Kp vaikuttaa rajoihin vain tämän kaavan kautta.
- **Starkovin kertoimet** on tarkistettu vain ocbpy-kirjaston koodista. Alkuperäistä artikkelia (1994, venäjänkielinen lehti ja käännös) ja Sigernesin taulukkoa en nähnyt. Kirjoitusvirhe ocbpy:ssä on mahdollinen. Vertailukohta NOAA:n Kp-taulukkoon täsmää (Kp 3 → 64°), mikä tukee kertoimia.
- **Sigernesin (2011) lisenssi** (todennäköisesti CC BY-NC 3.0) ja se, voiko taulukoiden lukuja käyttää kaupallisesti. Pelkät luvut ovat todennäköisesti faktoja, mutta tämä on oikeudellinen arvio, ei varmistettu.
- **AACGM-kertoimien käyttöehdot** (Shepherd 2014, SuperDARN): lisenssiä ei ole mainittu, eikä virallista sivua saatu auki.
- **OVATION Primen Kp-versio:** sellaista ei löytynyt. NOAA:n SourceForge-julkaisun "Public Domain" -merkintä on vain hakutuloksesta.
- **Holzworthin ja Mengin (1975) kertoimet** ja Feldsteinin ja Starkovin (1967) saatavuus: ei tarkistettu (maksumuuri).
- **Arvion muunnos 0–100:ksi** (4,5° ja 3°) on oma ehdotukseni, eikä sitä ole kalibroitu havaintoja vastaan.
- **Mallin toimivuus myrskyöinä** (Kp ≥ 4): lokissa vain 4 tällaista ajoa.
- **Napalakin revontulet** (Huippuvuoret) eivät kuulu Starkovin malliin.
- **Havaintovertailu** (kamerat, IMAGE-magnetometrit) puuttuu. Se on päätöksen 120 kohta 7.

## 7. Uudelleenajo

Hae ensin lokit haarasta `kpcal-loki`:

```bash
git fetch origin kpcal-loki && mkdir -p /tmp/kpcal && for f in $(git ls-tree --name-only origin/kpcal-loki kpcal/); do git show origin/kpcal-loki:$f > /tmp/kpcal/$(basename $f); done
```

Asenna Python-riippuvuudet:

```bash
pip install aacgmv2 numpy matplotlib
```

Laske AACGM-taulukko. Komento tulostaa myös taulukon koot ja MLT-kaavan virheen:

```bash
python3 scripts/ovaali/aacgm_taulukko.py docs/raportit/ovaalimalli/aacgm-1deg.json
```

Aja vertailu:

```bash
node scripts/ovaali/vertailu.mjs /tmp/kpcal docs/raportit/ovaalimalli/aacgm-1deg.json docs/raportit/ovaalimalli/vertailu.json
```

Piirrä käyrät:

```bash
python3 scripts/ovaali/kayrat.py docs/raportit/ovaalimalli/vertailu.json docs/raportit/ovaalimalli/kayrat.png
```

## 8. Ehdotus jatkoon (Pekan päätettäväksi)

1. Tarkistetaan Kp:n muunnos AL-indeksiksi ja Starkovin kertoimet alkuperäisestä lähteestä. Tätä varten Sigernesin artikkeli haetaan selaimella tai swsc-journal.org sallitaan verkkoasetuksissa.
2. Jatketaan lokin keruuta ja ajetaan vertailu uudelleen, kun lokissa on vähintään 3–5 yötä, joina Kp on ≥ 4. Vasta silloin näkyy, erotteleeko malli öitä.
3. Jos käyrien muoto hyväksytään, toteutus tehdään `aurora-core.js`:ään: Starkovin rajat, MLT-kaava ja 2° AACGM-taulukko. Luokkarajat (päätös 120 kohta 2) kalibroidaan lokista.
4. Ennen julkaisua selvitetään AACGM-taulukon käyttöehdot tai lasketaan korjattu leveys IGRF:stä itse.
