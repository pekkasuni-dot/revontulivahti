# Selvitys versioon 1.1: tarkempi ECMWF (noin 9 km) ja viides pilvimalli

Toimeksianto 4, 2.12.2026 (päätös 120 kohdat 5 ja 6, päätös 91). Vain selvitys: ei muutoksia sovellukseen, hälytyksiin eikä työnkulkuihin.

Merkinnät: **[M]** = mitattu tai luettu itse datasta tässä selvityksessä, **[H]** = hakukoneen näyttämä ote toimittajan omalta sivulta (sivua ei saatu avattua tästä ympäristöstä), **[E]** = ei todennettu. Kohdassa 4 on koottu kaikki, mitä ei voitu todentaa.

## 1. Tulos lyhyesti

**A. ECMWF 0,1°**

- Data on olemassa ja avointa: sama säilö kuin nykyinen 0,25°, kansio `ifs/0p1/` **[M]**. Lisenssi CC BY 4.0, kaupallinen käyttö sallittu, nimeäminen sama kuin nyt **[H]**.
- Se tulee **tasan 2 tuntia** 0,25°:n jälkeen joka ajossa (8 vrk, 30 ajoa) **[M]**. Pahin seuraus: 12 UTC:n ajo näkyisi vasta noin klo 23.40 Suomen aikaa, nyt noin klo 21.40.
- Koko alueella täydellä tarkkuudella pilviaskel on 56 kt (nyt 13 kt) ja muistia kuluu vähemmän kuin HARMONIElla jo nyt. Pilviä ei tarvitse rajata muistin takia. Tuuli kannattaa harventaa.
- **Hyöty näyttää pieneltä.** Kolmessa ajossa 0,1°:n kenttä erosi 0,25°:n kentästä (interpoloituna samaan hilaan) Lapissa keskimäärin 1–3 prosenttiyksikköä, ja selkeä/pilvinen-luokka vaihtui 0,6–2,8 %:ssa pisteistä **[M]**. Otos on pieni ja pilvinen (marras–joulukuu). Ehdotan, että hyöty tarkistetaan asemavertailulla ennen toteutusta (kohta 3.3); data siihen on jo arkistossa.

**B. Viides malli**

- Riippumattomia ehdokkaita on kolme: **NOAA GFS**, **Met Office Global 10 km** ja **Météo-France ARPEGE 0,1°**.
- **MET Nordic ei ole riippumaton:** se on jälkikäsitelty MEPS, ja FMI:n avoin HARMONIE on sama MEPS. Se ei tuo viidettä mielipidettä.
- DMI:n HARMONIE DINI ei kata Kilpisjärveä eikä Utsjokea **[M]**.
- Asemavertailu onnistuu **jälkikäteen arkistoista ilman uutta työnkulkua mainiin** (GFS, Met Office ja ECMWF 0,1°). Jatkuva keruu vaatisi uuden työnkulun ja rivin Cloudflare-ajastimeen; siihen kysyn luvan erikseen (kohta 3.3).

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
5. **Ennen toteutusta asemavertailu** 0,1° vastaan 0,25° (kohta 3.3). Jos osumatarkkuus ei parane, 2 tunnin viive illalla on hinta ilman vastinetta.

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

**Ehdotus 1 (suositus): jälkikäteinen vertailu arkistoista, ei uutta työnkulkua mainiin.**

- GFS:n, Met Officen ja ECMWF:n (myös 0,1°, 20.10. alkaen) vanhat ajot ovat säilöissä **[M]**. Samoille 23 yölle ja samoille 7 pisteelle voidaan hakea ennusteet jälkikäteen ja verrata lokissa jo oleviin havaintoihin.
- Säilön aikaleima kertoo, milloin kukin ajo oli oikeasti saatavilla. Näin "ennuste 6 h etukäteen" voidaan laskea samalla säännöllä kuin lokissa: uusin ajo, joka oli julkaistu sillä hetkellä.
- Tulos samaan muotoon kuin `RAPORTTI.md` (MAE, osuma, harha; selkeät ja pilviset yöt erikseen), `scripts/vertailu/core.mjs`:n funktioilla.
- Samalla saadaan kohdan 2.6 tarkistus: ECMWF 0,1° vastaan 0,25°.
- Toteutus: kertakäyttöinen skripti ja väliaikainen tutkimustyönkulku `claude/**`-haarassa (käynnistyy env-tiedoston muutoksesta, ei ajastusta, ei julkaisua, tulos artefaktina ja raporttina haaraan). Mainiin ei tule mitään. Datamäärä: GFS noin 0,8 Mt / kenttä / askel tavualueina, yhteensä muutama gigatavu; Met Office 3,5 Mt / tiedosto, yhteensä noin 10–20 Gt, ajettava erissä.
- Rajoitus: ARPEGEn ja MET Nordicin arkistoja ei voitu tarkistaa tästä ympäristöstä. Jos arkistoa ei ole, ne vaativat ehdotuksen 2.

**Ehdotus 2: jatkuva keruu uudella työnkululla.** Tarvitaan vain, jos halutaan ARPEGE tai MET Nordic mukaan tai pidempi jakso (esimerkiksi selkeämpiä öitä keskitalvelta).

- Erillinen työnkulku (esim. `ennustevertailu-5.yml`), kerran tunnissa, muutama tavualuehaku ja pistehaku, kesto alle 2 min, kirjoittaa vain omaan orpohaaraansa (esim. `ennuste-loki-5`), ei gh-pagesiin, ei sovellukseen. Myös nykyiset neljä mallia ja havainnot kirjataan samaan lokiin, jotta jakso on yhteinen.
- GitHubin oma ajastus ei käynnisty tässä repossa (kirjattu 29.11.), joten työnkulku tarvitsisi rivin Cloudflare-ajastimen `SCHEDULE`-taulukkoon ja Workerin julkaisun. Se on muutos nykyiseen ajastimeen.
- **En ole lisännyt tätä. Kysyn luvan ennen kuin teen.**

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

## 5. Lähteet

- ECMWF:n avoin data, säilöt: `https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com/`, `https://storage.googleapis.com/ecmwf-open-data/` (luettu suoraan)
- ECMWF, 9 km:n avoin data 20.10.2026 alkaen: https://forum.ecmwf.int/t/ecmwfs-9km-data-is-free-and-open-from-tuesday-20th-october/15459 (ote)
- ECMWF:n käyttöehdot ja nimeäminen: https://apps.ecmwf.int/datasets/licences/general ja https://www.ecmwf.int/en/forecasts/datasets/open-data (otteet)
- NOAA GFS: `https://noaa-gfs-bdp-pds.s3.amazonaws.com/` (luettu suoraan), rekisteritietue https://github.com/awslabs/open-data-registry/blob/main/datasets/noaa-gfs-bdp-pds.yaml
- Met Office: `https://met-office-atmospheric-model-data.s3.eu-west-2.amazonaws.com/` (luettu suoraan), rekisteritietue https://github.com/awslabs/open-data-registry/blob/main/datasets/met-office-global-deterministic.yaml
- DMI: `https://dmi-opendata.s3.eu-north-1.amazonaws.com/` (hila luettu suoraan), rekisteritietue https://github.com/awslabs/open-data-registry/blob/main/datasets/dmi-opendata.yaml
- MET Nordic: https://github.com/metno/NWPdocs/wiki/MET-Nordic-dataset, lisenssi https://www.met.no/en/free-meteorological-data/Licensing-and-crediting (ote)
- ARPEGE: https://www.data.gouv.fr/datasets/paquets-arpege-resolution-0-1deg (ote)
- Kanadan GDPS: https://eccc-msc.github.io/open-data/licence/readme_en (ote)
