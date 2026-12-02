# GFS viidenneksi pilvimalliksi: vaihe 1 (data), vaihe 2 (hälytysten simulaatio) ja vaihe 3 (sovelluksen suunnitelma)

Toimeksianto 5, 2.12.2026 (päätös 120 kohta 6). Haara `claude/gfs-pilvimalli`. **Mainiin ei yhdistetä ennen kuin 1.0 on julkaistu molemmissa kaupoissa ja Pekka antaa luvan.**

Merkinnät: **[M]** = mitattu tai ajettu tässä työssä, **[E]** = ei todennettu (kohta 6).

## 1. Tulos lyhyesti

- **Vaihe 1 on toteutettu haarassa:** pilvet `scripts/fetch-clouds-gfs.py` + `pilvidata-gfs.yml`, tuuli `scripts/fetch-wind-gfs.py` + `wind-gfs.yml` (lisätty 2.12., kohta 2.8), yhteinen `scripts/gfs_source.py` ja testit. Haku ajettu GitHubissa kahdesti onnistuneesti (pää- ja varalähde). Uudet tiedostonimet `data/clouds-gfs-*`; nykyisiin tiedostoihin, polkuihin tai työnkulkuihin ei koskettu.
- **Luvut:** pilviaskel 12,7 kt ja kerrosaskel 37,5 kt pakattuna, haku GitHubissa 21 s (koko ajo noin 45 s), data valmis tyypillisesti 3 h 46 min ajon alusta, muistia enintään noin 1,1 Mt pilville.
- **Hyväksytty (Pekka 2.12.):** ikäraja `maxAgeH` 16 h ja hakuaikataulu. Ehdotus: alue sama kuin ECMWF:llä, 0–48 h tunnin askelin.
- **Vaihe 2, tärkein havainto:** nykyinen Nyt-sääntö "puolet malleista pyöristettynä ylös" vaatii viidellä mallilla **kolme** mallia, kun neljällä riittää kaksi. Lokin Nyt-hälytyksistä 20 % jäisi pois. Jos viidellä mallilla riittäisi kaksi, muutos olisi −1,4 %; mediaanisäännöllä −25 %. **Tämä on Pekan päätettävä** ennen käyttöönottoa. Bz-hälytyksistä jäisi pois 9 %.
- **Vaihe 3:** sovelluksen muutos on pieni, koska mallit tulevat yhdestä rekisteristä. Arvio 2–3 työpäivää sovellukselle ja hälytyksille yhteensä, ei natiivimuutoksia.
- Aurora Devissä dataa ei voi kokeilla ennen kuin vaiheen 3 koodi on haarassa; silloinkin tarvitaan pieni lisäys esikatselutyönkulkuun (kohta 2.6). En ole tehnyt sitä.

## 2. Vaihe 1: datan haku

### 2.1 Käyttöehdot ja lähdemaininta

Lähde: NOAA Open Data Dissemination (NODD), AWS-säilö `noaa-gfs-bdp-pds`. Säilön rekisteritietue (ylläpitäjä NOAA) sanoo lisenssistä sanatarkasti:

> NOAA data disseminated through NODD are open to the public and can be used as desired. NOAA makes data openly available to ensure maximum use of our data, and to spur and encourage exploration and innovation throughout the industry. NOAA requests attribution for the use or dissemination of unaltered NOAA data. However, it is not permissible to state or imply endorsement by or affiliation with NOAA. If you modify NOAA data, you may not state or imply that it is original, unaltered NOAA data.

Luettu suoraan tiedostosta `datasets/noaa-gfs-bdp-pds.yaml` (awslabs/open-data-registry) **[M]**. NOAA:n omia sivuja (noaa.gov, weather.gov) ei saatu avattua tästä ympäristöstä **[E]**.

Mitä tästä seuraa:

| Asia | Ehto | Toteutus |
|---|---|---|
| Kaupallinen käyttö | Sallittu ("can be used as desired") | – |
| Maininta | NOAA pyytää mainintaa muuttamattomalle datalle. Meidän datamme on muokattua, mutta maininta kannattaa tehdä silti. | Tietoja ja lähteet -riville: "NOAA / NCEP Global Forecast System (GFS)" |
| Muokkaus | Muokattua dataa ei saa esittää alkuperäisenä | Lisäteksti kuten ECMWF:llä: "Muokattu: alue rajattu ja pakattu kuvaksi." |
| Tuki | Ei saa antaa ymmärtää, että NOAA tukee sovellusta tai on sen kumppani | Ei NOAA:n logoa, ei "NOAA:n kanssa" -sanamuotoja kauppateksteissä |

### 2.2 Mitä haetaan

| Asia | Arvo | Peruste |
|---|---|---|
| Kentät | Kokonaispilvisyys (`TCDC: entire atmosphere`), ala-, keski- ja yläpilvet (`LCDC`, `MCDC`, `HCDC`), hetkellisarvot | Sama sisältö kuin muilla malleilla. Tiedostossa on myös jaksokeskiarvot ("0–6 hour ave"); niitä ei käytetä. Testi varmistaa valinnan. |
| Alue (ehdotus) | 55–85° N, 30° W–60° E, 121 × 361 pistettä, 0,25° | Sama kuin ECMWF. Päätöksen peruste on kattavuus, joten GFS kattaa kaiken, minkä laajin nykyinen malli. |
| Ennustepituus (ehdotus) | 0–48 h | Kaksi yötä, kuten ECMWF. Aikajanan 24 h + ajoväli 6 h + viive 4 h = 34 h on vähimmäistarve. |
| Askelväli (ehdotus) | 1 h, 49 askelta | GFS:ssä on tuntiaskeleet 120 h:iin. Tunnin askel on sama kuin HARMONIElla ja ICON-EU:lla; ECMWF:n 3 h on karkeampi. |
| Ajot | 00 / 06 / 12 / 18 UTC | – |
| Hakutapa | Vain neljä GRIB-viestiä askelta kohti tavualueina `.idx`-tiedoston perusteella (koko tiedosto olisi 500 Mt / askel) | Lataus 145 Mt / ajo |
| Lähteet | 1. AWS-säilö, 2. NOAA:n NOMADS-palvelin (sama hakemistorakenne) | Kumpikin ajettu GitHubissa onnistuneesti **[M]** |
| Tiedostot | `clouds-gfs-meta.json`, `clouds-gfs-stepNN.json` (kokonaispilvisyys), `clouds-gfs-layers-stepNN.json` (kerrokset), NN = 00–48 | Sama muoto kuin ICON-EU:lla ja HARMONIElla. Ei koko tiedostoa `clouds-gfs.json`, koska hälytysajo lukee askeltiedostoja. |
| Riippuvuudet | Ei uusia (eccodes tulee jo cfgrib:n mukana) | `requirements.txt` ennallaan |

Tarkistus: GFS:n kenttä korreloi samaan aikaan julkaistun ECMWF-kentän kanssa 0,62–0,66; pohjois–etelä- tai itä–länsi-suunnassa käännettynä korrelaatio on −0,15 … +0,24. Kenttä on siis oikein päin **[M]**.

Ei haettu, mutta saatavilla samasta tiedostosta: näkyvyys (sumutaso; ECMWF:llä sitä ei ole) ja tuuli (10 m, 850 / 500 / 300 hPa). Ks. kohta 5.3.

### 2.3 Mitatut luvut

| Mittari | GFS | Vertailu |
|---|---|---|
| Pilviaskel sovelluksen lataamana (gzip) | **12,7 kt** (raaka 16,7 kt) | ECMWF 13 kt, HARMONIE 64 kt, ICON-EU 109 kt |
| Kerrosaskel (gzip) | **37,5 kt** (raaka 49,6 kt) | ECMWF 43 kt |
| Meta | 1,0 kt | – |
| Koko ajo julkaistuna | 3,25 Mt (49 + 49 tiedostoa) | ECMWF-pilvet noin 1,3 Mt (17 askelta), HARMONIE noin 44 Mt |
| Haun kesto GitHubissa | **21 s** (AWS), 18 s (NOMADS) | ECMWF-pilvet 127 s |
| Koko fetch-job GitHubissa | noin 45 s (asennus 13 s) | – |
| Ladattu GRIB-data | 145 Mt | – |
| Muisti puhelimessa, pilvet | 43 681 tavua / askel; muistirajalla 26 askelta **1,1 Mt**, kaikki 49 askelta 2,1 Mt | ECMWF 0,7 Mt, HARMONIE 8,6 Mt |
| Muisti, kerrokset (3 kenttää) | 26 askelta 3,4 Mt | HARMONIE 25,7 Mt |

Koot ja kestot ajosta 46904608857 (AWS) ja 46904901862 (NOMADS) **[M]**. Muisti on laskettu hilasta ja sovelluksen muistirajasta `STEP_MEM`, ei mitattu puhelimella **[E]**.

Tunnin askelen takia yön tunnit ovat erillisiä tiedostoja: Tänä yönä -näkymä lataisi noin 14 askelta = 180 kt, kun ECMWF:llä vastaava on noin 6 askelta = 80 kt.

### 2.4 Julkaisuviive (82 ajoa, 11.11.–2.12.2026, säilön aikaleimat)

| Ajo (UTC) | Askel 48 säilössä, mediaani | 90 % ajoista | Suurin |
|---|---|---|---|
| 00 | ajo + 3 h 47 min | 3 h 58 min | 4 h 03 min |
| 06 | ajo + 3 h 44 min | 3 h 58 min | 4 h 00 min |
| 12 | ajo + 3 h 48 min | 4 h 01 min | 5 h 13 min |
| 18 | ajo + 3 h 46 min | 4 h 00 min | 4 h 03 min |

Yksi ajo 82:sta (1.12. klo 12) oli yli 4 h 30 min myöhässä **[M]**.

**Ehdotettu hakuaikataulu:** ajo + 3 h 55 min (03.55 / 09.55 / 15.55 / 21.55 UTC) ja uusinta ajo + 4 h 25 min. Skripti ohittaa jo julkaistun ajon ja keskeneräisen ajon (`run_guard`), joten uusinta ei tee turhaa työtä. Vertailu: ECMWF on käytössä noin ajo + 8 h, joten GFS on illalla noin 4 tuntia tuoreempi malli.

### 2.5 Ikäraja `maxAgeH`

**Ehdotus: 16 h.**

- Tavallisesti GFS-ajo on hälytyshetkellä 4–10 tuntia vanha (mediaani 7,1 h; 6 h ajoväli + noin 4 h viive) **[M]**.
- 16 h sallii yhden väliin jääneen ajon, eli sama periaate kuin ECMWF:n 20 h:n rajassa (ajoväli 6 h, viive noin 8 h).
- Simulaatiossa (602 hälytysajoa) raja 16 h piti GFS:n mukana joka ajossa, 12 h pudotti sen 8 ajosta ja 10 h 20 ajosta (kaikki myöhästyneen 1.12. klo 12 ajon takia).
- Asemavertailussa GFS:n virhe 24 h:n ennusteessa (26,5) oli lähes sama kuin 6 h:n (24,9), joten 16 tuntia vanha ajo on vielä käyttökelpoinen.

### 2.6 Voiko haaran dataa ja sovellusta kokeilla Aurora Devissä?

- **Nyt: ei.** Sovelluksessa ei ole vielä GFS-mallia (vaihe 3 on suunnitelma), joten Dev-versio ei osaa näyttää dataa. Haaran data on saatavilla vain työnkulun artefaktina `clouds-gfs` (säilyy 1 vrk). Haun voi käynnistää uudelleen muuttamalla tiedostoa `.github/gfs-koe.env`.
- **Kun vaiheen 3 koodi on haarassa: kyllä, tilannekuvana.** Tapa on sama kuin IL:n editoidulla ennusteella ennen sen julkaisua (`EDITOITU=1`):
  1. `esikatselu.yml` ajaa GFS-haun ja kopioi tiedostot esikatselun omaan `data/`-kansioon (`esikatselu/gfs-pilvimalli/data/`).
  2. Sovellus lukee GFS:n sieltä, muun datan tuotannosta.
  3. Aurora Devissä: Asetukset > Kehittäjä > Lähde > `gfs-pilvimalli`.
- Rajoitukset: data on kertahaku eikä päivity itsestään (vanhenee 48 tunnissa; uusi haku koskemalla `esikatselu.env`-tiedostoon). Hälytyksiä ei voi kokeilla näin, koska hälytysajo lukee tuotannon dataa.
- Tämä vaatii lisäyksen nykyiseen `esikatselu.yml`-työnkulkuun. Push-käynnistyksessä GitHub käyttää haaran omaa versiota työnkulusta, joten main ei muutu ennen yhdistämistä. **En ole tehnyt lisäystä, koska toimeksianto kieltää nykyisten työnkulkujen muuttamisen. Tarvitsen siihen luvan vaiheen 3 yhteydessä.**

### 2.7 Tehtävät mainiin yhdistämisen yhteydessä (ei tehty nyt)

1. Cloudflare-ajastimen `SCHEDULE`: `pilvidata-gfs.yml` kohtiin xx.55 ja xx.25, `wind-gfs.yml` kohtiin xx.00 ja xx.30 (GitHubin oma ajastus ei käynnisty tässä repossa).
2. `scripts/r2-watch.mjs` `WATCH_FILES`: `data/clouds-gfs-meta.json` ja `data/wind-gfs-surface-meta.json`.
3. Haarakokeen laukaisin (`push` + `.github/gfs-koe.env`) pois molemmista työnkuluista.
4. Ensimmäinen ajo käsin (`workflow_dispatch`) ja tarkistus, että tiedostot ovat gh-pagesilla ja R2:ssa. Julkaisuvaihetta ei voi ajaa haarasta, joten se on testaamatta **[E]**.
5. Kaupan 1.0 ei lue `clouds-gfs-*`-tiedostoja, joten julkaisu ei vaikuta siihen.

### 2.8 Tuuli GFS:lle (lisätty 2.12.2026, Pekan päätös)

Toteutettu haarassa: `scripts/fetch-wind-gfs.py`, työnkulku `.github/workflows/wind-gfs.yml`, yhteiset osat `scripts/gfs_source.py` (lähteet, `.idx`, purku, alue ja askeleet yhdessä paikassa, jotta pilvet ja tuuli pysyvät samalla hilalla ja aika-akselilla).

| Asia | Arvo |
|---|---|
| Korkeudet | 10 m, 850 / 500 / 300 hPa (samat neljä kuin muilla malleilla) |
| Kentät | `UGRD` ja `VGRD`, hetkellisarvot |
| Alue, hila, askeleet | Sama kuin pilvillä: 121 × 361, 0,25°, 0–48 h tunneittain. Ei harvennusta. |
| Tiedostot | `wind-gfs-<taso>-meta.json`, `wind-gfs-<taso>-stepNN.json` (sama muoto kuin ICON-EU:n ja HARMONIEn tuulella) |
| Askel sovelluksen lataamana (gzip) | 10 m 30 kt, 850 hPa 34 kt, 500 hPa 35 kt, 300 hPa 41 kt (ECMWF 32 kt, ICON-EU 47 kt, HARMONIE 54 kt) |
| Koko ajo julkaistuna | 22,8 Mt (4 korkeutta × 49 askelta) |
| Haun kesto GitHubissa | 21 s, ladattu 309 Mt (ajo 46910009034) |
| Muisti puhelimessa | 87 kt / askel; muistirajalla 26 askelta 2,3 Mt korkeutta kohti |
| Hakuaika (ehdotus) | 5 min pilvien jälkeen: ajo + 4 h 00 min, uusinta + 4 h 30 min |

Tarkistus: GFS:n tuuli korreloi samaan aikaan julkaistun ECMWF-tuulen kanssa 0,98–0,99 (itäkomponentti) ja 0,96–0,97 (pohjoiskomponentti), sekä pinnassa että 500 hPa:ssa. Suunta ja merkki ovat siis oikein **[M]**. Pilvihaun tulos pysyi samana yhteisen moduulin käyttöönoton jälkeen **[M]**.

Huomio: tuuli kasvattaa julkaistavan datan 3,3 Mt:sta 26 Mt:aan ajoa kohti. Se on samaa luokkaa kuin ICON-EU:n tuuli (noin 27 Mt). Jos halutaan keventää, 3 tunnin askel tuulelle pudottaisi määrän kolmasosaan, mutta silloin tuulen ja pilvien askeleet eroaisivat.

## 3. Vaihe 2: hälytykset (suunnitelma ja simulaatio, ei käyttöönottoa)

### 3.1 Miten viides malli muuttaa sääntöjä

**Nyt-hälytys** (`majority`, `needModels`): hälytys lähtee, kun vähintään puolet saatavilla olevista malleista (pyöristys ylös) ylittää rajan.

| Malleja saatavilla | Vaaditaan nyt | GFS mukana: malleja | Vaaditaan |
|---|---|---|---|
| 1 | ei hälytystä (vähintään 2 mallia) | 2 | 1 |
| 2 | 1 | 3 | 2 |
| 3 | 2 | 4 | 2 |
| 4 | 2 | 5 | **3** |

Tavallisessa tilanteessa (kaikki neljä mallia saatavilla) vaatimus siis **kiristyy** kahdesta kolmeen. Sääntö ei muutu koodissa, mutta sen vaikutus muuttuu.

**Bz-hälytyksen pilvimediaani** (`cloudMedianRule`, päätös 74): mallien parhaiden hetkien pilvisyyksien mediaanin pitää olla enintään 61,25 %. Neljällä mallilla mediaani on kahden keskimmäisen keskiarvo, viidellä se on keskimmäinen arvo. Viidellä mallilla yksi poikkeava malli ei siis enää vaikuta arvoon lainkaan. Vähimmäismäärä (2 mallia) ei muutu.

**Kattavuus:** kun malleja puuttuu (vanha ajo, alueen ulkopuoli, hakuvirhe), GFS täyttää aukon. Lokissa 169 Nyt-hälytystä lähti yhden mallin varassa ennen päätöstä 118; GFS:n kanssa niissä olisi ollut kaksi mallia.

**Koodimuutokset käyttöönotossa:** `alerts/cloud-models.js` `MODELS.gfs`, `alerts/fcm-alerts.js` `models.now` ja `maxAgeH.gfs`, `scripts/alert-fcm.mjs` mallilista, testit. Ilmoituksen muoto ja aiheet eivät muutu (kaupan 1.0 lukee ne); kenttä `avail` voi olla 5.

### 3.2 Simulaatio

Aineisto: hälytysajon loki (haara `halytys-fcm-tila`), 602 ajoa, 18.11.–2.12.2026, 15 yötä. Jokaiselle ajolle haettiin arkistosta se GFS-ajo, joka olisi ollut julkaistuna ehdotetulla hakuaikataululla (57 ajoa, 430 kenttää). Ruudun pilvisyys ja säännöt laskettiin hälytysajon omilla funktioilla. Menetelmän tarkistus: lokin omien mallien arvot uudelleen laskettuina poikkesivat lokista keskimäärin 0,02 ja enintään 1,0 prosenttiyksikköä. Skriptit ja täysi tuloste: `docs/raportit/liitteet/gfs-1/`.

**A. Lokin Nyt-hälytykset (3 863), kun GFS lisätään**

| Sääntö | Sama luokka | Luokka laskee | Jää pois | Luokka nousee |
|---|---|---|---|---|
| Nykyinen kaava (5 mallia → 3) | 78,5 % | 1,0 % | **20,0 %** | 0,5 % |
| Vaihtoehto: 5 mallilla riittää 2 | 97,5 % | 0,1 % | **1,4 %** | 0,9 % |
| Mahdollisuus-lukujen mediaani (tulkinta b), GFS mukana | 73,3 % | 1,7 % | **25,0 %** | 0,1 % |
| Mahdollisuus-lukujen mediaani (tulkinta b), ilman GFS:ää | 68,6 % | 2,0 % | **29,4 %** | 0,0 % |

Huomio: näillä kahdella rivillä "mediaani" on Mahdollisuus-lukujen mediaani (tulkinta b). Päätös 120 kohta 9 tarkoittaa tulkintaa (a); molemmat ovat kohdassa D alla.

**Kaava ja mediaani eivät ole sama sääntö (täsmennys 2.12., Pekan huomio).** Ne antavat saman tuloksen vain, kun malleja on saatavilla pariton määrä: tasan viidellä mallilla tulos oli sama kaikissa 2 973 tapauksessa. Kun malleja on parillinen määrä, ne eroavat: neljällä mallilla kaava vaatii kaksi (toiseksi paras malli ratkaisee), mutta mediaani on toiseksi ja kolmanneksi parhaan keskiarvo, eli tiukempi. Lokin hälytyksistä 890:ssä malleja oli GFS:n kanssa muu määrä kuin viisi, ja niistä 234:ssä (26 %) säännöt antoivat eri tuloksen. Koska jokin malli puuttuu usein (noin neljännes tapauksista), ero näkyy käytännössä: mediaani pudottaa 25 % ja kaava 20 %.

Mediaanisääntö vaatii vähintään kaksi mallia, joten lokin 169 yhden mallin hälytystä (ajalta ennen päätöstä 118) jäävät siinä aina pois.

Nykyisellä kaavalla mallimäärän mukaan:

| Malleja lokissa | Vaadittu ennen → jälkeen | Hälytyksiä | Jää pois |
|---|---|---|---|
| 1 | 1 → 1 | 169 | 0 % |
| 2 | 1 → 2 | 96 | 58,3 % |
| 3 | 2 → 2 | 625 | 0 % |
| 4 | 2 → 3 | 2 973 | 24,1 % |

GFS itse ylitti Nyt-rajan (12 %) 57 %:ssa näistä hälytyksistä.

**D. Mediaanisäännön kaksi tulkintaa (lisätty 2.12., Pekan kysymys)**

- **(a) = päätös 120 kohta 9:** nykyinen sääntö (puolet malleista ylittää rajan) ja lisäehto: mallien pilvisyyden mediaani enintään 61,25 %.
- **(b):** mallien Mahdollisuus-lukujen mediaani vähintään luokan raja.

Pohja: lokin 3 694 Nyt-hälytystä, joissa oli vähintään kaksi mallia (169 yhden mallin hälytystä on jätetty pois, koska ne eivät lähde enää, päätös 118). Niistä 222 (6,0 %) lähti, kun pilvisyyden mediaani oli yli 60 %.

| Sääntö | Jää pois | Luokka laskee | Poistuvista lähti yli 60 %:n pilvisyysmediaanilla | Jäljelle jäävistä yli 60 % |
|---|---|---|---|---|
| (a) ilman GFS:ää | 204 (5,5 %) | 0 % | 100 % | 0,5 % |
| (a) GFS mukana, kaava (viidellä kolme) | 824 (22,3 %) | 1,0 % | 19,5 % | 2,1 % |
| (a) GFS mukana, viidellä riittää kaksi | 419 (11,3 %) | 0,1 % | 37,7 % | 2,0 % |
| (b) ilman GFS:ää | 968 (26,2 %) | 2,1 % | 21,3 % | 0,6 % |
| (b) GFS mukana | 943 (25,5 %) | 1,3 % | 16,3 % | 2,5 % |

- **(a) ilman GFS:ää** poistaa täsmälleen ne hälytykset, joita varten sääntö on: kaikki 204 poistuvaa lähtivät yli 61 %:n pilvisyysmediaanilla. Jäljelle jää 18 hälytystä väliltä 60–61,25 %.
- **(a) GFS mukana:** 824 poistuvasta 409 johtuu pelkästään mallisäännön kiristymisestä (kolme viidestä), 51 pelkästään pilvimediaanista ja 364 molemmista. Vain viidennes poistuvista oli pilvisiä tapauksia; loput neljä viidestä lähtivät enintään 60 %:n pilvisyysmediaanilla.
- **(b)** poistaa noin neljänneksen, ja poistuvista vain 16–21 % oli pilvisiä tapauksia. Se karsii siis pääosin muita kuin pilvisiä hälytyksiä.
- GFS:n kanssa jäljelle jäävissä on hieman enemmän yli 60 %:n tapauksia (2,0–2,5 %), koska luku on neljän mallin mediaani ja viiden mallin mediaani voi olla rajan alla.

Seurantaruudut (1 714 pimeää ruutuajoa, mallikohtaiset arvot tarkkoja lokissa). Nyt-ehto täyttyy / niistä pilvisyysmediaani yli 60 %:

| Nykyinen sääntö | (a) ilman GFS:ää | (a) GFS mukana | (b) ilman GFS:ää | (b) GFS mukana |
|---|---|---|---|---|
| 121 / 10 | 114 / 3 | 86 / 1 | 83 / 2 | 86 / 1 |

Tarkkuus: rivit "(a) ilman GFS:ää" ja "(b)" on laskettu suoraan lokin arvoista. Riveillä "(a) GFS mukana" mallikohtainen pilvisyys on arvio, koska loki sisältää Nyt-hälytyksille vain pilvisyyden mediaanin ja mallien Mahdollisuus-luvut. Arvio saadaan kääntämällä Mahdollisuus pilvisyydeksi ja kohdistamalla lokin mediaaniin; arvioitu mediaani poikkesi lokin mediaanista ennen kohdistusta keskimäärin 2,0 prosenttiyksikköä (90 % alle 5,0).

**B. Lokin Bz-hälytykset (6 256, 21.11. alkaen), kun GFS lisätään mediaaniin**

- Jää pois, koska mediaani nousee yli 61,25 %:n: **566 (9,0 %)**. Neljän mallin hälytyksistä 7,2 %, kolmen mallin 15,3 %, kahden mallin 22,6 %.
- Mediaani muuttuu tyypillisesti vähän: puolessa tapauksista 0, kymmenyksessä yli 11 prosenttiyksikköä ylös ja kymmenyksessä yli 12 alas.

**C. Neljä seurantaruutua, kaikki pimeät ajot (1 714 ruutuajoa): myös uudet läpäisyt näkyvät**

| | 4 mallia | 5 mallia, nykyinen kaava | 5 mallia, 2 riittää |
|---|---|---|---|
| Nyt-ehto täyttyy | 121 | 86 (−29 %) | 152 (+26 %) |
| Nyt-ehto mediaanisäännöllä | 83 | 86 | – |
| Pilvimediaani alle rajan | 532 (31,0 %) | 510 (29,8 %): 21 uutta, 43 poistuu | – |

Ruuduittain pilvimediaanin muutos vaihtelee: Kilpisjärven suunnan ruudussa (69,3° N, 20,5° E) läpäisyt vähenevät 124 → 104, Utsjoen suunnan ruudussa (69,8° N, 27,5° E) ne kasvavat 162 → 166.

### 3.3 Arvio vaikutuksesta hälytysten määrään

- **Nyt-hälytys, nykyinen kaava:** noin viidennes vähemmän (20 % lokin lähetyksistä, 29 % seurantaruuduissa). Syy on vaatimuksen kiristyminen 2 → 3, ei GFS:n laatu.
- **Nyt-hälytys, "viidellä mallilla riittää kaksi":** lokin lähetyksistä häviää 1,4 %, mutta seurantaruuduissa ehto täyttyy 26 % useammin, koska mikä tahansa kaksi viidestä riittää.
- **Bz-hälytys:** noin 9 % lokin lähetyksistä jää pois; seurantaruuduissa pilvimediaanin läpäisyt vähenevät 4 % (31,0 → 29,8 %).
- **Nyt-hälytys, päätöksen 120 kohta 9 eli tulkinta (a):** ilman GFS:ää 5,5 % vähemmän, ja kaikki poistuvat ovat pilvisiä tapauksia. GFS:n kanssa vähennys riippuu mallisäännöstä: kaavalla 22,3 %, "viidellä riittää kaksi" -säännöllä 11,3 %.
- **Tulkinta (b)** (Mahdollisuus-lukujen mediaani) vähentäisi noin neljänneksen ja karsisi pääosin muita kuin pilvisiä hälytyksiä. Se ei ole päätöksen 120 kohta 9.
- **Päätettävä GFS:n käyttöönotossa:** vaaditaanko viidellä mallilla kolme vai kaksi. Kohta 9 (pilvimediaani lisäehtona) toimii kummankin kanssa.

### 3.4 Miltä osin aineisto ei riitä

1. **Uusia hälytyksiä ei näe koko alueelta.** Loki sisältää mallikohtaiset arvot vain lähteneistä hälytyksistä ja neljästä seurantaruudusta. Kohta A ja B näyttävät vain poistuvat hälytykset; lisääntyvät näkyvät vain kohdassa C.
2. **Luvut ovat lähetysehdokkaita, eivät käyttäjän saamia ilmoituksia.** Jakson aikana tiheysraja, yökatto ja OVATION-rajat muuttuivat (päätökset 116–118), ja lokissa on 15 353 lähetystä ruutu kerrallaan. Prosentit kertovat sääntöjen läpäisystä, eivät ilmoitusten määrästä puhelimessa.
3. **Bz-hälytysten mallikohtainen pilvisyys on lokissa vasta 21.11. alkaen** (päätös 74), joten kohta B kattaa 11 yötä.
4. **Jakso on 15 yötä ja pilvinen.** Seurantaruuduissa pilvimediaani oli alle rajan vain 31 %:ssa pimeistä ajoista.
5. **Oikeellisuutta ei voi arvioida.** Simulaatio kertoo, montako hälytystä muuttuu, ei sitä, olivatko poistuvat hälytykset vääriä. Siihen tarvittaisiin vertailuaineisto (päätös 120 kohta 7).
6. **GFS:n saatavuus on oletus:** käytössä 4 min ehdotetun hakuajan jälkeen, jos data oli säilössä. Todellista julkaisuketjua ei ole ajettu.

**Ehdotus käyttöönoton järjestykseksi:** ensin GFS hälytysajoon vain lokiin (lasketaan ja kirjataan, ei vaikuta sääntöihin) muutamaksi viikoksi. Silloin lokista saa koko alueen ja voi simuloida lopullisen säännön ennen kuin se kytketään päälle.

## 4. Vaihe 3: sovellus (suunnitelma, toteutus versiossa 1.1)

### 4.1 Muutettavat kohdat

**Sovellus (verkkopuoli: `index.html`, `i18n.js`, `features.js`; ei natiivimuutoksia)**

| Kohta | Muutos |
|---|---|
| Mallirekisteri `CLOUD_MODELS` | Uusi `gfs`: nimi "GFS (NOAA)", lyhyt "GFS", tarkkuus 28 km, alue kuten ECMWF, laiska lataus, `metaFile` / `stepFile` / `layerFile`, ei sumutiedostoa |
| Mallin valinta (Pro) | `features.js`: GFS kuuluu `modelsAll`-ominaisuuteen kuten HARMONIE ja ICON-EU, joten lukitus, PRO-merkki ja ostoikkuna tulevat valmiista koodista. Säämallivalikko `#modelQuick` piirtyy rekisteristä: viides rivi tulee itsestään (mahtuminen 360 × 640 -näytöllä tarkistettava). |
| Tuuli `WIND_SOURCES` | Uusi `gfs`: kaikki neljä korkeutta, laiska lataus (data valmiina, kohta 2.8) |
| Sumu | "Ei saatavilla tällä mallilla", kuten ECMWF:llä (valmis käytös) |
| Tietoa tasoista `MODEL_INFO` | Rivi `{id: 'gfs', len: 48, run: 6}` ja teksti `mi.by.gfs` |
| 7 vrk -lista | Mallin nimi pilviprosentin alla tulee rekisteristä; 48 h:n jälkeen ECMWF 7 vrk kuten muillakin |
| Lähdemaininta `ABOUT_SOURCES` | Uusi rivi "NOAA / NCEP Global Forecast System (GFS)", lisenssiteksti ja muokkausmaininta (kohta 2.1) |
| Selitykset | `gl.clouds` luettelee mallit nimeltä: GFS lisätään |
| Tekstit viidellä kielellä | `model.name.gfs`, `model.legend.gfs`, `mi.by.gfs`, `about.noaaGfs`, `about.noaaGfsNote`, päivitys: `pro.f.modelsAll.desc`, `pro.b.modelsAll`, `gl.clouds`. Noin 8 avainta × 5 kieltä. `check-i18n` valvoo. |
| Ilmaisversio | Ei muutosta: ilmaisversiossa ECMWF (päätös 120 kohta 4) |
| Varajakelu, yhteysilmoitukset, muistiraja | Ei muutosta: yleiset funktiot (`netFetchText`, `NET_NOTICE`, `STEP_MEM`) kattavat uuden mallin |
| Testit | `tests/features.test.mjs` (GFS on Pro), kuvaustilat `saamalli` ja `pro-mallit`, synteettinen GFS-data `offline-fixtures.mjs`:ään |

**Mediaani**

- Sovellus ei laske mallien mediaania itse. Mediaani on palvelimen Bz-säännössä ja näkyy Revontuliraportin rivillä "Pilvisyys (mediaani)", jonka arvo tulee ilmoituksen mukana. Sovelluksessa muuttuu vain selitysteksti, jos siinä mainitaan mallien määrä.
- Palvelimen muutokset: kohta 3.1.
- Jos Nyt-hälytys siirtyy mediaanisääntöön (päätös 120 kohta 9), se on luonteva tehdä samassa työssä.

**Kauppatekstit ja -kuvat**

- `docs/KAUPAT-kauppasivu.md`: Pro-ominaisuusrivi "Kaikki säämallit kartalle: HARMONIE, ICON-EU ja …" on viidellä kielellä kahdessa kohdassa. GFS lisätään, jos se halutaan mainita. Huomio NOAA:n ehdosta: ei sanamuotoa, joka vihjaa NOAA:n tukeen.
- `docs/KAUPAT-pro-tuotteet.md`: tarkistettava sama luettelo.
- Kauppakuvat (`scripts/store-shots.mjs`): kuvat pitää ottaa uudelleen vain, jos jossakin näkyy säämallivalikko tai Pro-näkymän malliluettelo. En ajanut kuvia tässä työssä **[E]**.
- Käyttöehdot ja tietosuojaseloste: sovellus hakee GFS-datan omasta jakelusta (Pages / R2), ei NOAA:lta, joten tietosuojaselosteen yhteyslista ei muutu. Käyttöehtojen lähdeluettelo tarkistettava **[E]**.

**Palvelin ja ajot:** kohdat 2.7 ja 3.1.

### 4.2 Työmäärä

| Osa | Arvio |
|---|---|
| Sovellus: rekisteri, tekstit viidellä kielellä, lähdemaininta, testit ja kuvat | 1 työpäivä |
| Tuuli GFS:lle (jos halutaan, kohta 5.3): hakuskripti, työnkulku, rekisteri | 0,5–1 työpäivä |
| Hälytykset: malli hälytysajoon ensin vain lokiin, testit | 0,5 työpäivää |
| Hälytykset: säännön kytkentä ja simulaatio lokista (muutaman viikon lokin jälkeen) | 0,5 työpäivää |
| Yhdistämisen tehtävät (kohta 2.7), ensimmäinen ajo, esikatselu Aurora Deviin | 0,5 työpäivää |
| Kauppatekstit ja mahdolliset uudet kauppakuvat | 0,5 työpäivää |
| **Yhteensä** | **noin 3 työpäivää** |

Lisäksi Pekan puhelintesti: mallin valinta, kerrokset, Pro-lukitus ilmaistilassa, viisi riviä säämallivalikossa pienellä näytöllä. Natiivimuutoksia ei ole, joten uutta kauppakäännöstä ei tarvita mallin takia; verkkopuoli tulee kauppaversioon seuraavan käännöksen mukana.

## 5. Päätökset

**Päätetty (Pekka 2.12.2026):**

- Tuuli GFS:lle: kyllä (toteutettu, kohta 2.8).
- GFS-datan kopiointi esikatseluun Aurora Dev -kokeilua varten: lupa annettu, tehdään vaiheen 3 yhteydessä (kohta 2.6).

- Ikäraja `maxAgeH` 16 h ja hakuaikataulu (pilvet ajo + 3 h 55 min ja + 4 h 25 min, tuuli 5 min myöhemmin): hyväksytty.
- GFS mainitaan kauppateksteissä samalla tavalla kuin muut mallit (Pro-rivi, viisi kieltä, molemmat kaupat), kun malli tulee sovellukseen versiossa 1.1. Sanamuoto ei saa vihjata NOAA:n tukeen.

**Avoinna:**

1. **Nyt-sääntö, kun malleja on viisi:** kaava, kaksi viidestä vai mediaani (kohta 3.3). Ratkaistaan lokivaiheen jälkeen koko alueen luvuista.
2. Näkyvyys sumutasoa varten GFS:stä: ei pyydetty, saatavilla samalla tavalla.

## 6. Mitä ei voitu todentaa

1. **NOAA:n ehdot NOAA:n omalta sivulta.** Teksti on luettu AWS:n avoimen datan rekisteristä (tietue, jonka ylläpitäjäksi on merkitty NOAA). noaa.gov ja weather.gov eivät aukea tästä ympäristöstä.
2. **Julkaisuvaihe** (gh-pages ja R2). Haara-ajo ohittaa julkaisun; se toimii samalla yleisellä toiminnolla kuin muut mallit, mutta sitä ei ole ajettu GFS:lle.
3. **Ajastus.** Työnkulkua ei ole Cloudflare-ajastimessa, eikä `workflow_dispatch` toimi ennen kuin työnkulku on mainissa. Varajastuksen vahtia ei ole ajettu.
4. **Puhelimen muisti ja latausaika** oikealla laitteella. Luvut ovat laskettuja.
5. **Sovelluksen toiminta GFS-datalla.** Tiedostomuoto on sama kuin muilla malleilla ja kentän suunta on tarkistettu, mutta sovellus ei ole lukenut näitä tiedostoja, koska mallia ei ole rekisterissä.
6. **Hälytysajon lukija** (`loadLazyGrid`) GFS-tiedostoilla. Simulaatio luki samat kentät omalla tavallaan.
7. **Simulaation rajoitukset:** kohta 3.4.
8. **AWS-säilön pitkän ajan luotettavuus.** Mitattu 82 ajoa kolmelta viikolta; NOMADS-varalähde ajettu kerran.
9. **Viiveen vuodenaikavaihtelu** ja NOAA:n mahdolliset aikataulumuutokset (esimerkiksi mallipäivitykset).
10. **Kauppakuvien ja käyttöehtojen muutostarve** (kohta 4.1).

## 7. Lähteet

- NOAA GFS, AWS-säilö: `https://noaa-gfs-bdp-pds.s3.amazonaws.com/` (luettu suoraan)
- Rekisteritietue ja lisenssiteksti: https://github.com/awslabs/open-data-registry/blob/main/datasets/noaa-gfs-bdp-pds.yaml
- NOAA Open Data Dissemination: https://www.noaa.gov/information-technology/open-data-dissemination (ei avattu)
- NOMADS: `https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod/` (haku ajettu GitHubissa)
- Asemavertailu: `docs/raportit/SELVITYS-1.1-ECMWF-9KM-JA-VIIDES-MALLI.md` kohta 6
