# Selvitys versioon 1.1: tarkempi ECMWF (noin 9 km) ja viides pilvimalli

Toimeksianto 4, 2.12.2026 (päätös 120 kohdat 5 ja 6, päätös 91). Vain selvitys: ei muutoksia sovellukseen, hälytyksiin eikä työnkulkuihin.

Merkinnät: **[M]** = mitattu tai luettu itse datasta tässä selvityksessä, **[H]** = hakukoneen näyttämä ote toimittajan omalta sivulta (sivua ei saatu avattua tästä ympäristöstä), **[E]** = ei todennettu. Kohdassa 4 on koottu kaikki, mitä ei voitu todentaa.

## 1. Tulos lyhyesti

Päivitetty 2.12.2026 jälkikäteisellä asemavertailulla (kohta 6). Se muuttaa johtopäätöksiä: **mikään kolmesta ei parantanut osumaa asemilla.**

**A. ECMWF 0,1°**

- Data on olemassa ja avointa: sama säilö kuin nykyinen 0,25°, kansio `ifs/0p1/` **[M]**. Lisenssi CC BY 4.0, kaupallinen käyttö sallittu, nimeäminen sama kuin nyt **[H]**.
- Se tulee **tasan 2 tuntia** 0,25°:n jälkeen joka ajossa (8 vrk, 30 ajoa) **[M]**.
- Koko alueella täydellä tarkkuudella pilviaskel on 56 kt (nyt 13 kt) ja muistia kuluu vähemmän kuin HARMONIElla jo nyt.
- **Osuma asemilla ei parane.** Samasta ajosta 0,1°:n keskivirhe on 25,0 ja 0,25°:n 24,9 prosenttiyksikköä (9 475 paria, 23 yötä). Kahden tunnin viiveen kanssa 0,1° on hieman huonompi: 25,2. **[M]**
- **Suositus: ei toteuteta.** Mittaus ei näytä hyötyä, ja hinta on 2 tunnin viive ja nelinkertainen data.

**B. Viides malli**

- **GFS:** yksin hieman heikompi kuin nykyiset (keskivirhe 26,7; ECMWF 25,2; IL 24,8). Mediaaniin lisättynä keskivirhe muuttuu 23,8 → 23,4, eli −0,4 prosenttiyksikköä; 90 %:n väli −0,9 … +0,1. Selkeinä öinä muutos on sama −0,4 (väli −1,3 … +0,6). **Ero ei erotu sattumasta.**
- **Met Office:** selvästi liian pilvinen (harha +24, selkeinä öinä +48). Mediaaniin lisättynä selkeiden öiden keskivirhe **huononee** 35,2 → 37,9 (+2,7; väli +1,5 … +4,0). Pilvisinä öinä se parantaa (−1,2). Lisäksi lisenssissä on jaa samoin -ehto. **Ei suositella.**
- MET Nordic ja DMI hylätty, ARPEGE jätetty pois (Pekan päätös 2.12.).
- **Suositus: viidettä mallia ei lisätä tämän aineiston perusteella.** GFS on ainoa, joka ei haittaa, mutta hyöty on sattuman rajoissa. Jos asia halutaan ratkaista varmemmin, tarvitaan pidempi jakso ja selkeämpiä öitä.
- Rajoitus: lokissa on kolme nykyistä mallia (IL, HARMONIE, ECMWF). ICON-EU:ta ei ole lokissa eikä sille ole arkistoa, joten "nykyisten mediaani" on kolmen mallin mediaani, ei neljän.

## 2. A: ECMWF 0,1°

### 2.1 Lähde ja lisenssi

| Asia | Tieto | Taso |
|---|---|---|
| Sijainti | `…/<pvm>/<ajo>z/ifs/0p1/oper/<ajo>-<h>h-oper-fc-sfc.grib2` (pinta) ja `…-pl.grib2` (painepinnat), indeksi `.index`. Peilit: AWS `ecmwf-forecasts` ja Google `ecmwf-open-data` | [M] |
| Hila | 0,1° × 0,1°, 1801 × 3600 pistettä, koko maapallo | [M] |
| Ajot ja askeleet | 00/12 UTC 0–360 h, 06/18 UTC 0–144 h; askeleet **3 h** 144 h:iin asti, kuten 0,25°:ssa. Ei tuntiaskelia. | [M] |
| Parametrit | Pintatiedostossa tcc, lcc, mcc, hcc, 10u, 10v; painepintatiedostossa u ja v 850/500/300 hPa. Ei näkyvyyttä (sumu ei onnistu tälläkään). | [M] |
| Arvojen tarkkuus | tcc on pakattu 7 bitillä: yhdessä askeleessa 65 eri arvoa, sama molemmissa tarkkuuksissa | [M] |
| Lisenssi | CC BY 4.0 ja ECMWF:n käyttöehdot. Kaupallinen käyttö sallittu, ei maksuja. | [H] |
| Nimeäminen | "© [vuosi] European Centre for Medium-Range Weather Forecasts (ECMWF)", lähde www.ecmwf.int, maininta CC BY 4.0 -lisenssistä, vastuuvapauslauseke; muokkaus kerrottava. Sovelluksen nykyinen Tietoja-rivi (`ABOUT_SOURCES`, `about.ecmwfNote`) täyttää nämä; teksti "hila harvennettu" pitää tarkistaa, jos hilaa ei enää harvenneta. | [H] |
| Alkamispäivä | 20.10.2026 (ECMWF:n foorumi-ilmoitus). Säilössä `0p1`-kansio on. | [H] / [M] |

ECMWF:n omia sivuja (ecmwf.int, confluence, forum) ei saatu avattua tästä ympäristöstä. Lisenssirivit perustuvat hakukoneen otteisiin niiltä sivuilta ja päätökseen 91.

### 2.2 Julkaisuviive (mitattu AWS-säilön aikaleimoista, 25.11.–2.12.2026)

Aika, jolloin askeleet 0–48 h olivat säilössä:

| Ajo (UTC) | 0,25° | 0,1° | Ero | Suomen aikaa (0,1°) |
|---|---|---|---|---|
| 00 | 07.34 (R + 7 h 34 min) | 09.34 (R + 9 h 34 min) | 2 h 00 min | 11.34 |
| 06 | 12.27 (R + 6 h 27 min) | 14.27 (R + 8 h 27 min) | 2 h 00 min | 16.27 |
| 12 | 19.34 | 21.34 | 2 h 00 min | **23.34** |
| 18 | 00.27 | 02.27 | 2 h 00 min | 04.27 |

- Sama minuutilleen 27 ajossa 30:stä.
- Kolme poikkeusta: 30.11. klo 12 ja 18 sekä 1.12. klo 00 tulivat molemmilla tarkkuuksilla yhtä aikaa myöhässä (1.12. klo 11–13 UTC). Häiriö koski siis koko jakelua, ei vain 0,1°:ta.
- Nykyiset hakuajat 01.15 / 08.30 / 13.15 / 20.30 siirtyisivät noin kohtiin 02.35 / 09.40 / 14.35 / 21.40 UTC.
- **Vaikutus käyttäjälle:** klo 21.40–23.40 Suomen aikaa ECMWF näyttäisi 06 UTC:n ajoa, kun se nyt näyttää 12 UTC:n ajoa. Muina iltatunteina ajo on sama kuin nyt. Päätös 91 hyväksyi tämän poikkeuksen jo periaatteessa.

### 2.3 Koehaku ja koot

Koehaku tässä ympäristössä: ajo 2.12. klo 00, 17 askelta, kuusi pintakenttää (tcc, lcc, mcc, hcc, 10u, 10v) tavualuehakuna Googlen peilistä, purku eccodesilla, rajaus nykyiselle alueelle, pakkaus repon `cloud_png.py`:llä. Skriptit: `docs/raportit/liitteet/selvitys-1-1/`.

| | 0,25° | 0,1° | Kerroin |
|---|---|---|---|
| Ladattava GRIB (6 kenttää × 17 askelta) | 54 Mt | 256 Mt | 4,7 |
| Lataus | 12 s | 17–20 s | |
| Purku | 2 s | 12 s | 6 |
| PNG-pakkaus (pilvet + kerrokset + pintatuuli) | 1,0 s | 5,4 s | 5 |
| Koko ajo | 14 s | 30 s | 2,1 |
| Muistihuippu hakukoneella | 126 Mt | 341 Mt | |

Nykyinen tuotantoajo GitHubissa (ajot 2.12. klo 08.30): pilvet "Hae data" 127 s, tuuli 222 s, julkaisu 12–18 s **[M]**. Tuotanto käyttää `ecmwf-opendata`-kirjastoa, koehaku suoria tavualuehakuja, joten sekunnit eivät ole suoraan vertailukelpoisia. **Arvio:** pilvet 3–6 min ja tuuli (lisäksi painepintatiedosto, noin 290 Mt) 5–10 min GitHubissa. Mahtuu 30 minuutin aikarajaan. Ei ajettu GitHubissa **[E]**.

Tiedostokoot sovelluksen lataamana (keskiarvo 17 askeleesta; raaka / gzip, kt). Nykyisen 0,25°:n rivi täsmää julkaistuihin tiedostoihin (13 / 43 / 32 kt gzip) **[M]**.

| Vaihtoehto | Hila | Pisteitä | Pilviaskel | Kerrosaskel | Pintatuuliaskel | Koko `clouds-ecmwf.json` (Mt) |
|---|---|---|---|---|---|---|
| Nykyinen 0,25° | 121 × 361 | 44 t. | 17 / 13 | 59 / 45 | 114 / 31 | 3,3 / 0,32 |
| **A** 0,1°, koko alue (55–85° N, 30° W–60° E) | 301 × 901 | 271 t. | 74 / 56 | 247 / 187 | 706 / 111 | 20,8 / 1,50 |
| **B** 0,1° lev. × 0,2° pit., koko alue | 301 × 450 | 135 t. | 48 / 36 | 161 / 122 | 353 / 80 | 10,4 / 1,03 |
| **C** 0,1°, 55–75° N | 201 × 901 | 181 t. | 61 / 46 | 196 / 149 | 472 / 84 | 13,6 / 1,23 |
| **D** 0,1° × 0,2°, 55–75° N | 201 × 450 | 90 t. | 38 / 29 | 124 / 94 | 236 / 59 | 6,8 / 0,83 |
| **E** 0,1°, HARMONIEn alue | 186 × 361 | 67 t. | 22 / 17 | 76 / 58 | 175 / 33 | 5,0 / 0,43 |
| **F** 0,1°, 55–75° N, 10° W–45° E | 201 × 551 | 111 t. | 35 / 27 | 122 / 93 | 288 / 50 | 8,3 / 0,71 |
| **G** 0,2° × 0,2°, koko alue | 150 × 450 | 68 t. | 25 / 19 | 85 / 64 | 176 / 41 | 5,2 / 0,53 |

Vertailuksi nykyiset julkaistut askeleet (gzip): HARMONIE-pilvet 64 kt, ICON-EU-pilvet 109 kt, HARMONIE-pintatuuli 54 kt, ICON-EU-pintatuuli 47 kt **[M]**. Vaihtoehdon A pilviaskel (56 kt) on siis pienempi kuin HARMONIEn. Vaihtoehtojen B, D ja G harvennus on laskettu lohkokeskiarvona; toteutuksessa käytettäisiin `grid_resample.Resampler`ia, luvut ovat suuntaa antavia.

### 2.4 Puhelimen muisti (arvio, ei mitattu puhelimella)

Sovellus pitää askeleet tavuina (1 tavu / piste / kenttä, tuulella 2). ECMWF:llä on 17 askelta, joten muistiraja `STEP_MEM` (26) ei leikkaa.

| | Pilvet, 17 askelta | Kerrokset (3 kenttää) | Tuuli / korkeus |
|---|---|---|---|
| Nykyinen 0,25° | 0,7 Mt | 2,2 Mt | 1,5 Mt |
| A | 4,6 Mt | 13,8 Mt | 9,2 Mt |
| B | 2,3 Mt | 6,9 Mt | 4,6 Mt |
| G | 1,1 Mt | 3,4 Mt | 2,3 Mt |
| Vertailu: HARMONIE nyt (412 × 801, raja 26 askelta) | 8,6 Mt | 25,7 Mt | noin 4,3 Mt |

Vaihtoehto A vie pilvissä ja kerroksissa noin puolet siitä, mitä HARMONIE vie jo nyt. Näytönohjaimen tekstuuri on 0,27 Mt askelta kohti (HARMONIE 0,33 Mt). PNG-purun kesto on samaa luokkaa kuin HARMONIElla, koska tiedosto ja pistemäärä ovat pienempiä. Vanhalla puhelimella (päätös 72) tätä ei ole mitattu **[E]**.

### 2.5 Kuinka paljon kenttä muuttuu

0,25°:n kenttä interpoloitiin bilineaarisesti 0,1°:n hilaan ja verrattiin 0,1°:n kenttään (kokonaispilvisyys, 17 askelta) **[M]**.

| Ajo | Alue | Pilvisyys keskim. | Osittain pilvistä (10–90 %) | Ero keskim. | Ero yli 25 %-yks. | Luokka vaihtuu (raja 50 %) |
|---|---|---|---|---|---|---|
| 2.12. klo 00 | Lappi 65–70° N, 20–30° E | 72 % | 18 % | 1,9 | 1,3 % | 1,6 % |
| | Pohjois-Norjan rannikko | 78 % | 38 % | 2,9 | 1,3 % | 3,2 % |
| 29.11. klo 12 | Lappi | 95 % | 9 % | 1,0 | 0,4 % | 0,6 % |
| | Pohjois-Norjan rannikko | 87 % | 25 % | 2,0 | 0,8 % | 1,9 % |
| 26.11. klo 12 | Lappi | 67 % | 33 % | 3,2 | 1,5 % | 2,8 % |
| | Pohjois-Norjan rannikko | 77 % | 41 % | 3,9 | 2,3 % | 4,2 % |

Tulkinta: 0,1°:n kenttä on näissä ajoissa lähes sama kuin 0,25°:n kenttä tasoitettuna. Ero keskittyy pilvialueiden reunoille ja rannikon vuoristoon. Tämä ei kerro, kumpi osuu paremmin havaintoihin, eikä otos kata selkeitä öitä. Se kertoo, että muutos kartalla ja prosenteissa on pieni.

### 2.6 Ehdotus

1. **Pilvet ja kerrokset: vaihtoehto A** (koko alue, 0,1°). Rajausta ei tarvita koon eikä muistin takia. Jos halutaan keventää, **B** (pituussuunnassa joka toinen piste) puolittaa pistemäärän; 65° N:n pohjoispuolella 0,2° pituutta on alle 9,4 km, eli mallin oman tarkkuuden luokkaa, mutta etelämpänä tarkkuutta häviää hieman.
2. **Tuuli: harvennus 0,2°:een (G)** samasta 0,1°:n ajosta: 41 kt / askel (nyt 31 kt). Täysi 0,1° olisi 111 kt / askel ja 9 Mt muistia korkeutta kohti, eikä hiukkasanimaatio näytä eroa. Sama ajo kuin pilvillä, jotta pilvet ja tuuli pysyvät samasta ajosta.
3. **Hälytysajon tiedosto `clouds-ecmwf.json` ja 7 vrk -ruudut pysyvät 0,25°:ssa.** Täydellä tarkkuudella tiedosto olisi 20,8 Mt. Nykyinen 0,25°:n haku voi jatkua sellaisenaan, jolloin hälytykset saavat ajon 2 h aiemmin eikä hälytysketjuun kosketa.
4. **Uudet tiedostonimet** (esim. `clouds-ecmwf01-*`), ja nykyiset 0,25°:n tiedostot julkaistaan edelleen. Kaupan versio 1.0 lukee nykyisiä polkuja; sitä, toimiiko 1.0 oikein, jos samaan polkuun tulee 0,1°:n hila, ei ole testattu **[E]**.
5. **Asemavertailu tehty (kohta 6): osuma ei parane.** Yllä oleva on ehdotus siltä varalta, että 0,1° halutaan silti (esimerkiksi kartan ulkonäön takia). Mittausten perusteella suositus on jättää se tekemättä.

## 3. B: viides pilvimalli

### 3.1 Ehdokkaat ja lisenssit

| Malli | Lisenssi | Kaupallinen käyttö | Nimeäminen | Taso |
|---|---|---|---|---|
| **NOAA GFS** (AWS `noaa-gfs-bdp-pds`) | Yhdysvaltain julkinen data: "open to the public and can be used as desired" | Kyllä | NOAA pyytää mainintaa; ei saa antaa ymmärtää NOAA:n tukevan tuotetta, eikä muokattua dataa saa esittää alkuperäisenä | Luettu AWS:n rekisterin tietueesta (NOAA:n toimittama) |
| **Met Office Global 10 km** (AWS `met-office-atmospheric-model-data`) | **CC BY-SA 4.0** | Kyllä, mutta jaa samoin -ehto | "British Crown copyright, the Met Office" + lisenssi | Luettu AWS:n rekisterin tietueesta |
| **Météo-France ARPEGE 0,1°** (data.gouv.fr) | Licence Ouverte 2.0 | Kyllä | Lähde ja päivämäärä | [H], yhdeltä sivulta; tarkistettava |
| MET Nordic (MET Norway, thredds) | NLOD 2.0 ja CC BY 4.0 | Kyllä | "Data from MET Norway" | [H] met.no:n lisenssisivulta; sama kirjattu MUISTIO-selvitykset.md:ssä 25.10. |
| DMI HARMONIE DINI | CC BY 4.0 | Kyllä | DMI | Rekisterin tietue; **ei kata aluetta** |

**Met Officen jaa samoin -ehto** on Pekan ratkaistava asia: ehto koskisi todennäköisesti sovelluksen julkaisemia muunnettuja pilvitiedostoja (ne pitäisi lisensoida samalla lisenssillä), ei sovelluksen koodia. Tämä on oikeudellinen tulkinta, jota en voi varmistaa.

### 3.2 Mihin malliin pohjautuu ja kuinka riippumaton

| Malli | Pohja | HARMONIE | ICON-EU | ECMWF | IL (editoitu) | Tarkkuus, askel, pituus | Pilvimuuttujat | Viive |
|---|---|---|---|---|---|---|---|---|
| **GFS** | NOAA:n oma globaali malli (FV3) ja oma analyysi | Riippumaton | Riippumaton | Riippumaton | Riippumaton, ellei meteorologi käytä sitä | 0,25°, 1 h, 4 ajoa | Kokonais-, ala-, keski- ja yläpilvet sekä näkyvyys **[M]** | 48 h valmis R + 3 h 45 min (3 ajoa), kerran R + 5 h 13 min **[M]** |
| **Met Office Global** | Unified Model, oma analyysi | Riippumaton | Riippumaton | Riippumaton | Kuten yllä | noin 10 km, 1 h (54 h asti), 4 ajoa; 06/18 UTC 69 h, 00/12 UTC 168 h | Kokonais-, ala-, keski- ja yläpilvet, sumuosuus, näkyvyys **[M]** | 48 h valmis R + 5 h 45 min – 6 h 15 min (3 ajoa), kerran R + 10 h 46 min **[M]** |
| **ARPEGE 0,1°** | Météo-Francen globaali malli, oma analyysi; koodipohja osin yhteinen IFS:n kanssa | Riippumaton | Riippumaton | Enimmäkseen riippumaton | Kuten yllä | 0,1°, 1 h (48 h asti), alue päättyy **72° N** | Kokonais-, ala- ja yläpilvet; keskipilvien paketti epäselvä [H] | Ei tiedossa **[E]** |
| MET Nordic | MEPS (HARMONIE-AROME 2,5 km) jälkikäsiteltynä 1 km:iin ja havaintoihin sovitettuna | **Sama malli** (FMI:n avoin HARMONIE on MEPS; MetCoOp on FMI:n, MET Norwayn ja SMHI:n yhteinen ajo) | Riippumaton | Osin riippuvainen (reunaehdot IFS:stä) | Osin päällekkäinen | 1 km, 1 h, noin 58–64 h | Vain kokonaispilvisyys | Tunneittain |
| DMI DINI | HARMONIE-AROME, sama malliperhe, eri alue | Sama perhe | – | Reunaehdot IFS:stä [E] | – | 2 km; hila ulottuu 69,9° N:ään, Kilpisjärvi 138 km ja Utsjoki 326 km lähimmästä hilapisteestä **[M]** | – | – |

Muut tarkistetut, hylätyt: ECMWF AIFS (käynnistyy IFS:n analyysista, 6 h askel [H]), SMHI:n avoin ennuste (usean mallin ja käsityön yhdistelmä [H]), MET Norwayn MEPS ja AROME-Arctic (sama malli tai sama perhe kuin HARMONIE), Kanadan GDPS (3 h askel, 2 ajoa; lisenssi sallii kaupallisen käytön [H]; ei tarkistettu pidemmälle).

**Järjestys:**

1. **GFS.** Selkein lisenssi, täysin riippumaton, kaikki neljä pilvimuuttujaa ja näkyvyys, nopein (noin R + 3 h 45 min), haku tavualueina kuten ECMWF:llä. Heikkous: 0,25°:n hila (sama kuin nykyinen ECMWF), ja odotettavissa heikoin osuma alapilvissä.
2. **Met Office Global 10 km.** Tarkempi ja riippumaton, sumu mukana. Esteet: jaa samoin -lisenssi ja viive noin 6 h. Tiedostot ovat NetCDF:ää, yksi tiedosto askelta ja muuttujaa kohti (3,5 Mt, koko maapallo), joten haku on raskaampi kuin GFS:llä.
3. **ARPEGE 0,1°.** Paras tarkkuus riippumattomista, mutta lisenssi, hakuosoite ja viive ovat todentamatta ja alue päättyy 72° N:ään (ei Huippuvuoria; HARMONIEn alue ulottuu 73,5° N:ään).

**MET Nordic:** lisenssi kelpaa, mutta se ei täytä riippumattomuuden tavoitetta. Sen arvo olisi HARMONIEn tarkennus (1 km, havaintokorjaus lähitunneille), ei viides mielipide. Aiempi koehaku (25.10., MUISTIO-selvitykset.md) totesi analyysin lähes samaksi kuin HARMONIE.

### 3.3 Ehdokkaat samaan asemavertailuun

Nykyinen vertailu (`ennuste-loki`, `scripts/forecast-log.mjs`) päättyi 18.11.: 23 yötä (26.10.–17.11.), 7 paikkaa, pituudet 1 / 6 / 24 / 48 / 72 h, havainnot FMI:n asemilta ja Sørkjosenin METARista. Lokissa on IL, HARMONIE ja ECMWF.

**Ehdotus 1 (tehty 2.12., tulokset kohdassa 6): jälkikäteinen vertailu arkistoista, ei uutta työnkulkua mainiin.**

- GFS:n, Met Officen ja ECMWF:n (myös 0,1°, 20.10. alkaen) vanhat ajot ovat säilöissä **[M]**. Samoille 23 yölle ja samoille 7 pisteelle voidaan hakea ennusteet jälkikäteen ja verrata lokissa jo oleviin havaintoihin.
- Säilön aikaleima kertoo, milloin kukin ajo oli oikeasti saatavilla. Näin "ennuste 6 h etukäteen" voidaan laskea samalla säännöllä kuin lokissa: uusin ajo, joka oli julkaistu sillä hetkellä.
- Tulos samaan muotoon kuin `RAPORTTI.md` (MAE, osuma, harha; selkeät ja pilviset yöt erikseen), `scripts/vertailu/core.mjs`:n funktioilla.
- Samalla saadaan kohdan 2.6 tarkistus: ECMWF 0,1° vastaan 0,25°.
- Toteutus: kertakäyttöinen skripti ja väliaikainen tutkimustyönkulku `claude/**`-haarassa (käynnistyy env-tiedoston muutoksesta, ei ajastusta, ei julkaisua, tulos artefaktina ja raporttina haaraan). Mainiin ei tule mitään. Datamäärä: GFS noin 0,8 Mt / kenttä / askel tavualueina, yhteensä muutama gigatavu; Met Office 3,5 Mt / tiedosto, yhteensä noin 10–20 Gt, ajettava erissä.
- Rajoitus: ARPEGEn ja MET Nordicin arkistoja ei voitu tarkistaa tästä ympäristöstä. Jos arkistoa ei ole, ne vaativat ehdotuksen 2.

**Ehdotus 2: jatkuva keruu uudella työnkululla.** Tarvitaan vain, jos halutaan ARPEGE tai MET Nordic mukaan tai pidempi jakso (esimerkiksi selkeämpiä öitä keskitalvelta).

- Erillinen työnkulku (esim. `ennustevertailu-5.yml`), kerran tunnissa, muutama tavualuehaku ja pistehaku, kesto alle 2 min, kirjoittaa vain omaan orpohaaraansa (esim. `ennuste-loki-5`), ei gh-pagesiin, ei sovellukseen. Myös nykyiset neljä mallia ja havainnot kirjataan samaan lokiin, jotta jakso on yhteinen.
- GitHubin oma ajastus ei käynnisty tässä repossa (kirjattu 29.11.), joten työnkulku tarvitsisi rivin Cloudflare-ajastimen `SCHEDULE`-taulukkoon ja Workerin julkaisun. Se on muutos nykyiseen ajastimeen.
- **Ei aloiteta (Pekan päätös 2.12.).**

## 4. Mitä ei voitu todentaa

1. **ECMWF:n lisenssiteksti ja nimeämisvaatimus alkuperäiseltä sivulta.** ecmwf.int, confluence.ecmwf.int ja forum.ecmwf.int eivät aukea tästä ympäristöstä. Tiedot ovat hakukoneen otteista ja päätöksestä 91. Erityisesti: koskeeko 0,1°:n dataa jokin lisäehto, jota 0,25°:lla ei ole.
2. **ECMWF:n oman palvelimen (data.ecmwf.int) ajat.** Viiveet mitattiin AWS-peilin aikaleimoista. Oletus: muut peilit saavat datan samaan aikaan.
3. **Hakuajon kesto GitHub Actionsissa** 0,1°:lla. Mitattu vain tässä ympäristössä eri hakutavalla; GitHubin luvut ovat arvioita. Myöskään sitä, tukeeko `ecmwf-opendata`-kirjasto 0,1°:ta, ei tarkistettu (koehaku ei käytä kirjastoa).
4. **AWS-säilön kuormitusrajoitus.** Tästä ympäristöstä AWS-peili hylkäsi suuren osan tavualuehauista (HTTP 503 SlowDown), Googlen peili ei yhtään. En tiedä, johtuuko se tämän ympäristön jaetusta osoitteesta. Tuotannon varalähdeketjuun kannattaa lisätä Googlen peili.
5. **Puhelimen muisti ja purkuaika** oikealla laitteella, erityisesti vanhalla puhelimella. Luvut ovat laskettuja.
6. **Kaupan version 1.0 käytös**, jos nykyisiin tiedostopolkuihin vaihtuisi 0,1°:n hila.
7. **0,1°:n hyöty havaintoja vastaan.** Kenttien ero on mitattu, osumatarkkuutta ei. Otos: kolme pilvistä ajoa.
8. **MET Norwayn, Météo-Francen, DMI:n, SMHI:n ja Kanadan sivut** eivät auenneet. Niiden lisenssit ovat hakukoneen otteita tai AWS:n rekisterin tietueita. ARPEGEn hakuosoite, ajojen määrä, viive ja keskipilvien paketti ovat tarkistamatta, samoin se, onko ARPEGElle ja MET Nordicille arkistoa.
9. **Met Officen jaa samoin -ehdon ulottuvuus** sovelluksen muunnettuihin tiedostoihin (oikeudellinen kysymys).
10. **Riippumattomuusarviot** (mallien analyysit ja reunaehdot) perustuvat yleiseen tietoon malleista, eivät tässä selvityksessä luettuihin lähteisiin, paitsi MET Nordic = MEPS (MET Norwayn NWPdocs-wiki). Sitä, mitä malleja IL:n meteorologit käyttävät pohjana, ei tiedetä.
11. **Viiveiden otos on pieni:** ECMWF 8 vrk, GFS ja Met Office 4 ajoa. Met Officen yksi ajo (1.12. klo 12) valmistui vasta R + 10 h 46 min.
12. **thredds.met.no:n käyttörajat** ajastetulle haulle.

## 6. Jälkikäteinen asemavertailu (2.12.2026)

### 6.1 Menetelmä

- Sama aineisto kuin `ennuste-loki`: 542 lokiriviä, 26.10.–17.11.2026 (23 yötä), 7 paikkaa, pituudet 1 / 6 / 24 / 48 / 72 h, havainnot lokista (FMI:n asemat, Lyngenille Sørkjosenin METAR). Laskenta samoilla funktioilla kuin lokin raportti (`scripts/vertailu/core.mjs`).
- Jokaiselle lokiriville haettiin arkistosta uusin ajo, joka oli **silloin julkaistu** (säilön aikaleima ≤ rivin hetki). Arvo asemalle bilineaarisesti, kohdetunnille lineaarisesti ajassa.
- Haku ajettiin väliaikaisella tutkimustyönkululla tässä haarassa (ajo 46897970277; GFS 1,2 Gt, Met Office 3,9 Gt, ECMWF 2,7 Gt; 2–4 min kukin, ei virheitä, ei puuttuvia arvoja). Työnkulku on poistettu. Mainiin ei mennyt mitään.
- Tarkistus: oma ECMWF 0,25° -haku antaa käytännössä saman tuloksen kuin lokin ECMWF (keskivirhe 24,9 ja 25,2; ero tulee siitä, että loki käytti 7 vrk -ruutuja, jotka päivittyvät harvemmin).
- **Keskivirhe** = keskimääräinen itseisvirhe prosenttiyksikköinä. **Harha** = ennuste − havainto (+ = liian pilvinen). **Osuma** = sama luokka (selkeä / puolipilvinen / pilvinen). Yön luokka paikan havaintojen keskiarvosta: selkeät ja puolipilviset yöt (≤ 5/8) ja pilviset yöt erikseen.
- Skriptit, täydet taulukot ja raakatulokset: `docs/raportit/liitteet/selvitys-1-1/` (`retro-haku.py`, `retro-arvio.mjs`, `retro-tulokset.md`, `retro-tulos-*.json.gz`).

### 6.2 Mallit yksin (keskivirhe · harha · osuma; yhteinen otos, kaikki pituudet)

| Yöt | n | IL editoitu | ECMWF | GFS | Met Office |
|---|---|---|---|---|---|
| Kaikki | 9 475 | 24,8 · +5 · 64 % | 25,2 · +13 · 66 % | 26,7 · +8 · 65 % | 31,6 · +24 · 62 % |
| Selkeät ja puolipilviset | 4 188 | 33,6 · +18 · 51 % | 39,0 · +29 · 46 % | 37,1 · +22 · 51 % | 53,9 · +48 · 34 % |
| Pilviset | 5 287 | 17,8 · −5 · 75 % | 14,2 · 0 · 82 % | 18,4 · −3 · 77 % | 14,0 · +6 · 85 % |

HARMONIE samalla otoksella 1–48 h (n 7 734): 24,6 · +9 · 69 %; selkeinä öinä 35,2 · +20 · 55 %.

Pituuksittain, selkeät ja puolipilviset yöt:

| Pituus | n | IL editoitu | HARMONIE | ECMWF | GFS | Met Office |
|---|---|---|---|---|---|---|
| 1 h | 865 | 38,4 · +29 | 33,3 · +20 | 37,0 · +27 | 34,8 · +20 | 51,2 · +43 |
| 6 h | 860 | 25,5 · +7 | 31,7 · +16 | 36,0 · +26 | 35,0 · +21 | 51,0 · +44 |
| 24 h | 852 | 28,6 · +11 | 35,4 · +21 | 37,5 · +28 | 36,6 · +22 | 54,7 · +49 |
| 48 h | 825 | 36,2 · +19 | 40,6 · +23 | 41,9 · +30 | 38,4 · +22 | 55,4 · +51 |
| 72 h | 786 | 39,7 · +23 | – | 43,2 · +33 | 41,1 · +24 | 57,6 · +53 |

Pituuksittain, kaikki yöt:

| Pituus | n | IL editoitu | HARMONIE | ECMWF | GFS | Met Office |
|---|---|---|---|---|---|---|
| 1 h | 2 007 | 24,4 · +12 | 22,8 · +8 | 23,5 · +11 | 24,5 · +7 | 29,7 · +22 |
| 6 h | 1 972 | 21,7 · −1 | 23,2 · +6 | 23,4 · +11 | 24,9 · +8 | 30,2 · +22 |
| 24 h | 1 923 | 22,6 · +2 | 25,0 · +9 | 24,1 · +13 | 26,5 · +8 | 31,4 · +25 |
| 48 h | 1 832 | 26,2 · +7 | 27,5 · +11 | 26,6 · +15 | 28,5 · +8 | 32,8 · +26 |
| 72 h | 1 741 | 29,6 · +7 | – | 28,9 · +14 | 29,5 · +11 | 34,4 · +28 |

- **GFS** on selkeinä öinä ECMWF:ää parempi (37,1 vastaan 39,0) ja pienempiharhainen, pilvisinä öinä heikoin. Kokonaisuutena hieman nykyisiä heikompi.
- **Met Office** ennustaa selkeinä öinä lähes aina liikaa pilveä (harha +48). Pilvisinä öinä se on paras. Paikoittain se on heikoin kaikkialla paitsi Kilpisjärvellä ja Lyngenissä.

### 6.3 Mediaani: nykyiset mallit vastaan nykyiset + uusi (päätöksen tärkein luku)

"Nykyiset" = IL editoitu, HARMONIE ja ECMWF lokista (72 h:ssa IL ja ECMWF, koska HARMONIE ei ulotu sinne). Parillisella määrällä mediaani on kahden keskimmäisen keskiarvo. Väli = 90 %:n luottamusväli, laskettu poimimalla öitä uudelleen (23 yötä). "Raja 61,25 %" = kuinka usein mediaani oli oikealla puolella hälytysten pilvirajaa (päätös 74).

| Yöt | n | Nykyisten mediaani | + GFS | Muutos | 90 %:n väli | Raja 61,25 % oikein |
|---|---|---|---|---|---|---|
| Kaikki | 9 475 | 23,8 · +10 · 67 % | 23,4 · +10 · 68 % | **−0,4** | −0,9 … +0,1 | 76 % → 77 % |
| Selkeät ja puolipilviset | 4 188 | 35,2 · +23 · 50 % | 34,8 · +23 · 51 % | **−0,4** | −1,3 … +0,6 | 65 % → 66 % |
| Pilviset | 5 287 | 14,8 · 0 · 81 % | 14,4 · 0 · 82 % | −0,4 | −0,7 … 0,0 | 85 % → 85 % |

| Yöt | n | Nykyisten mediaani | + Met Office | Muutos | 90 %:n väli | Raja 61,25 % oikein |
|---|---|---|---|---|---|---|
| Kaikki | 9 475 | 23,8 · +10 · 67 % | 24,4 · +13 · 67 % | **+0,6** | −0,1 … +1,3 | 76 % → 76 % |
| Selkeät ja puolipilviset | 4 188 | 35,2 · +23 · 50 % | 37,9 · +28 · 48 % | **+2,7** | +1,5 … +4,0 | 65 % → 63 % |
| Pilviset | 5 287 | 14,8 · 0 · 81 % | 13,6 · +2 · 83 % | −1,2 | −1,6 … −0,8 | 85 % → 87 % |

Muutos pituuksittain (keskivirhe, prosenttiyksikköä; suluissa 90 %:n väli):

| Pituus | + GFS, kaikki yöt | + GFS, selkeät | + Met Office, kaikki yöt | + Met Office, selkeät |
|---|---|---|---|---|
| 1 h | −0,5 (−1,4 … +0,3) | −1,4 (−3,4 … +0,3) | +0,9 (−0,2 … +2,1) | +2,7 (+0,3 … +5,0) |
| 6 h | −0,5 (−1,2 … +0,1) | −0,1 (−1,3 … +1,1) | +0,2 (−0,7 … +1,1) | +2,2 (+0,7 … +3,7) |
| 24 h | +0,1 (−0,4 … +0,6) | +0,4 (−0,4 … +1,3) | +0,5 (−0,2 … +1,3) | +3,0 (+1,9 … +4,1) |
| 48 h | −0,5 (−1,2 … +0,3) | −0,8 (−2,1 … +0,5) | +0,5 (−0,1 … +1,1) | +2,4 (+1,2 … +3,6) |
| 72 h | −0,5 (−1,4 … +0,4) | +0,2 (−1,5 … +2,0) | +0,7 (−0,3 … +1,7) | +3,4 (+2,0 … +4,7) |

Molemmat lisättynä: kaikki yöt 24,0 (nykyiset 23,8), selkeät 37,3 (35,2), pilviset 13,4 (14,8).

**Tulkinta:**

- GFS:n lisääminen pienentää mediaanin virhettä 0,4 prosenttiyksikköä. Väli ulottuu nollan yli kaikissa ryhmissä paitsi pilvisinä öinä, joilla hälytyksiä ei muutenkaan lähde. Hälytysrajan osumaan vaikutus on yksi prosenttiyksikkö.
- Met Office huonontaa mediaania juuri niinä öinä, joilla on merkitystä (selkeät ja puolipilviset), ja ero erottuu sattumasta.
- Suurin virhe on yhteinen kaikille: selkeinä öinä jokainen malli ja mediaani ennustaa liikaa pilveä (harha +18 … +48). Viides malli ei korjaa sitä, koska sillä on sama harha.

### 6.4 ECMWF 0,1° vastaan 0,25°

"Sama ajo" = 0,1° samasta ajosta kuin 0,25° (pelkkä tarkkuus). "0,1° viiveellä" = uusin 0,1°:n ajo, joka oli julkaistu rivin hetkellä (2 h myöhemmin kuin 0,25°).

| Yöt | n | 0,25° | 0,1° sama ajo | 0,1° viiveellä |
|---|---|---|---|---|
| Kaikki | 9 475 | 24,9 · +13 · 66 % | 25,0 · +13 · 66 % | 25,2 · +13 · 66 % |
| Selkeät ja puolipilviset | 4 188 | 38,7 · +28 · 47 % | 38,9 · +28 · 47 % | 39,1 · +28 · 47 % |
| Pilviset | 5 287 | 13,9 · +1 · 82 % | 14,0 · +1 · 82 % | 14,2 · +1 · 82 % |

Pituuksittain (kaikki yöt, keskivirhe): 1 h 23,2 / 23,4 / 23,1; 6 h 23,3 / 23,5 / 23,6; 24 h 23,7 / 23,7 / 24,1; 48 h 26,3 / 26,5 / 26,8; 72 h 28,4 / 28,7 / 28,9. Paikoittain ero on enintään 0,4, paitsi Utsjoella, jossa 0,1° on 1,1 huonompi (28,1 vastaan 27,0), ja Lyngenissä, jossa se on 0,4 parempi.

**Paraneeko osuma? Ei.** Tarkempi hila ei pienennä virhettä millään pituudella eikä kummassakaan yöluokassa.

**Kuinka usein tuoreempi 0,25° oli parempi kuin 2 h vanhempi 0,1°?** 30 %:ssa tapauksista (2 821 / 9 475) tarkkuuksilla oli käytössä eri ajo. Niissä:

| Yöt | Tapauksia | 0,25° parempi | Yhtä hyvä (ero alle 5 %-yks.) | 0,1° parempi | Keskivirhe 0,25° / 0,1° |
|---|---|---|---|---|---|
| Kaikki | 2 821 | 20 % | 62 % | 18 % | 25,2 / 25,9 |
| Selkeät ja puolipilviset | 1 240 | 26 % | 49 % | 25 % | 40,0 / 40,9 |
| Pilviset | 1 581 | 16 % | 71 % | 13 % | 13,6 / 14,2 |

Tuoreempi ajo voittaa hieman useammin kuin häviää, ja ero kasvaa pituuden mukana (24 h: 24,1 / 25,5; 72 h: 29,1 / 30,3). Vaikutus on pieni, mutta se on 0,1°:lle epäedullinen.

### 6.5 Vertailun rajoitukset

1. **ICON-EU puuttuu.** Sitä ei kirjattu lokiin, eikä DWD:n avoimessa datassa ole arkistoa. Neljän mallin mediaania ei siksi voitu laskea; luvut ovat kolmen mallin mediaanille. Hälytysten mediaanisäännössä on mukana myös ICON-EU.
2. **Havainto on automaattiaseman pilvikorkeusmittari**, joka näkee vain suoraan ylös ja voi jättää ohuen yläpilven huomaamatta. Tämä selittää osan kaikkien mallien harhasta selkeinä öinä ja rankaisee eniten mallia, joka ennustaa paljon yläpilveä. Met Officen huonoa tulosta ei siis voi kokonaan pitää mallin virheenä.
3. **Jakso on lyhyt ja yhdeltä vuodenajalta:** 23 yötä loka–marraskuussa. Luottamusväli on laskettu öittäin, mutta peräkkäiset yöt eivät ole täysin riippumattomia, joten todellinen epävarmuus on hieman suurempi.
4. **Ennuste on pistearvo hilasta,** ei alueen keskiarvo. Karkea malli (GFS 0,25°) ja tarkka malli (Met Office 10 km) on käsitelty samalla tavalla.
5. **Lokin kolmen mallin arvot** tulivat sovelluksen omasta ketjusta (hakuviiveineen), uudet mallit suoraan arkistosta parhaalla mahdollisella julkaisuajalla. Uudet mallit saivat siis pienen edun.
6. Lyngenin vertailuasema (Sørkjosenin METAR) on noin 15 km päässä; kaikkien mallien virhe on siellä suurin.

## 7. Lähteet

- ECMWF:n avoin data, säilöt: `https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com/`, `https://storage.googleapis.com/ecmwf-open-data/` (luettu suoraan)
- ECMWF, 9 km:n avoin data 20.10.2026 alkaen: https://forum.ecmwf.int/t/ecmwfs-9km-data-is-free-and-open-from-tuesday-20th-october/15459 (ote)
- ECMWF:n käyttöehdot ja nimeäminen: https://apps.ecmwf.int/datasets/licences/general ja https://www.ecmwf.int/en/forecasts/datasets/open-data (otteet)
- NOAA GFS: `https://noaa-gfs-bdp-pds.s3.amazonaws.com/` (luettu suoraan), rekisteritietue https://github.com/awslabs/open-data-registry/blob/main/datasets/noaa-gfs-bdp-pds.yaml
- Met Office: `https://met-office-atmospheric-model-data.s3.eu-west-2.amazonaws.com/` (luettu suoraan), rekisteritietue https://github.com/awslabs/open-data-registry/blob/main/datasets/met-office-global-deterministic.yaml
- DMI: `https://dmi-opendata.s3.eu-north-1.amazonaws.com/` (hila luettu suoraan), rekisteritietue https://github.com/awslabs/open-data-registry/blob/main/datasets/dmi-opendata.yaml
- MET Nordic: https://github.com/metno/NWPdocs/wiki/MET-Nordic-dataset, lisenssi https://www.met.no/en/free-meteorological-data/Licensing-and-crediting (ote)
- ARPEGE: https://www.data.gouv.fr/datasets/paquets-arpege-resolution-0-1deg (ote)
- Kanadan GDPS: https://eccc-msc.github.io/open-data/licence/readme_en (ote)
