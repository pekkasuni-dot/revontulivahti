# Ovaalimalli 1: Tänä yönä- ja 7 vrk -arvion uusi perusta (Toimeksianto 6, versio 1.1 vaihe 1)

Tehty 3.12.2026, täydennetty 4.12.2026 (Pekan valinnat: päätös 124). Pohja: päätökset 34, 47, 70, 100, 120 (kohta 1), 122 ja 123 sekä DATA-ARVIOINTI-1 (K1, K5, K8, V2, H5, luku 7).
**Selvitys:** sovellukseen, hälytyksiin ja ajastuksiin ei ole tehty muutoksia. Raportti sisältää ja korvaa saman päivän
luonnoksen OVAALIMALLI-SELVITYS.md (Toimeksianto 6 B).

Aineisto: `kpcal-loki` 11.11.–3.12.2026 (529 tuntiajoa, 11 paikkaa, 21–23 yötä paikkaa kohti). Mukana vain pimeät tunnit
(pimeyskerroin ≥ 0,99), pilvisyyttä ei huomioida. Skriptit ja uudelleenajo: luku 14. Uudelleentarkistus noin 15.1.2027: luku 13.

## 1. Yhteenveto

- **Malli:** valitsin **Starkovin (1994) ovaalin**. Sen syötteet ovat Kp ja magneettinen paikallisaika (MLT), ja siinä on sekä
  ekvaattorin- että napapuolen raja. Toinen vertailtu malli on **Gussenhoven ym. (1983)**. Se käyttää Kp:tä suoraan, mutta
  siinä on vain diffuusin revontulen eteläreuna, joka on enimmäkseen silmälle näkymätön. Molempien kertoimet ovat
  avoimessa ocbpy-kirjastossa (BSD 3-Clause). OVATION Primesta ei ole Kp-versiota.
- **Ehdotettu arvio** on paikan syvyys ovaalissa, δ (astetta), muunnettuna asteikolle 0–100 (10 %-yksikköä astetta kohti).
  Malliin tehdään kaksi lisäystä:
  - Rajat lasketaan 1,5 h:n MLT-siirrolla. Ilman siirtoa Starkovin huippu osuu klo 00–02, OVATIONin klo 21–23.
  - Kp:n ollessa yli 5 eteläreunaa siirretään Gussenhovenin kulmakertoimella, koska Starkovin raja pysähtyy noin 61°:een.
- **Koordinaatit:** korjattu geomagneettinen leveys (AACGM-v2) poikkeaa nykyisestä dipolimallista Suomessa ja Norjassa
  alle 0,3°. Longyearbyenissä ero on +0,8° ja Reykjavikissa **−4,7°** (dipoli 68,9°, korjattu 64,2°).
- **Vertailu lokiin** 6 h etukäteen annetulla Kp-ennusteella (se, mitä käyttäjä näkee). Korrelaatio toteutuneeseen
  OVATIONiin:

  | Paikka | Vanha | Ehdotus |
  |---|---|---|
  | Rovaniemi | 0,29 | **0,67** |
  | Kilpisjärvi | 0,04 | **0,67** |
  | Tromssa | −0,03 | **0,65** |

  Taso: vanha malli on 7,0–7,4-kertainen OVATIONiin nähden, ehdotus 3,1–4,9-kertainen. Lähes koko parannus tulee
  kellonajasta. Lokijakso oli hiljainen (Kp < 2 83 %:ssa ajoista), joten Kp-riippuvuutta ei voi vielä varmistaa.
- **Luokkarajat:** ehdotetut rajat ovat 15 / 45 / 80. Ne vastaavat sitä, kuinka korkealla taivaalla ovaalin reuna näkyy
  (luku 7). Kilpisjärvellä ja Tromssassa yöt jakautuvat, kun vanhalla mallilla jokainen yö on Hyvä (taulukko alla).
  Helsingissä Hyvä vaatii Kp:n 8–9, Oulussa 6.

  | Kilpisjärven yöt | Erittäin heikko | Heikko | Kohtalainen | Hyvä |
  |---|---|---|---|---|
  | Vanha malli, väliaikaiset rajat | 0 % | 0 % | 0 % | 100 % |
  | Ehdotus, 6 h ennuste | 0 % | 0 % | 48 % | 52 % |
  | Ehdotus, toteutunut Kp | 0 % | 9 % | 83 % | 9 % |

- **Paras aika** siirtyy klo 22–00:aan (Suomen aika). Neljästä esimerkkiyöstä kolmessa se osuu samaan aikaan kuin
  toteutunut OVATION. Vanhalla mallilla paras aika määräytyy Kp-jakson rajoista (esim. klo 16–20 tai koko yö 17–05).
- **Tärkein varaus:** Kp:n muunnos AL-indeksiksi (Starkovin syöte) on toisen käden lähteestä, koska Sigernesin (2011)
  taulukko ei auennut. Riippumaton tarkistus tukee sitä: Starkovin diffuusin revontulen raja ja Gussenhovenin raja ovat
  magneettisella keskiyöllä 0,1–0,3°:n päässä toisistaan Kp 1–5:llä (Kp 0: 1,0°).
- **Kp-harha:** jos ennusteesta vähennetään 1 (lokin harha oli +1,5), Kilpisjärven Hyvä-öiden osuus laskee 52 %:sta
  29 %:iin ja Oulun Heikko-öiden osuus 67 %:sta 48 %:iin. Korjausta ei ehdoteta vielä (luku 7).
- **Longyearbyen:** kaamoksessa luokka on aamupäivällä ja keskipäivällä Kohtalainen (päiväpuolen ovaali), yöllä Heikko tai
  Erittäin heikko. Tänä yönä -ikkuna näyttää aamupäivän, jos sovellus avataan illalla, ja keskipäivän, jos se avataan
  aamulla; 7 vrk ei näytä keskipäivää (luku 10).
- **Uudelleentarkistus:** aikasiirto, luokkarajat ja Kp-harha tarkistetaan uudelleen noin 15.1.2027, kun kalibrointiloki on
  kasvanut (luku 13).
- **Työmääräarvio toteutukselle:** 3–4 päivää ja testit (luku 11).

## 2. Mallin valinta

| Malli | Syöte | MLT | Napapuolen raja | Lähde ja kertoimet | Arvio |
|---|---|---|---|---|---|
| **Starkov (1994)**, Geomagn. Aeron. 34(3), 331–336 (Feldstein ja Starkov 1967:n jatko) | AL (Kp:stä kuutiokaavalla) | Fourier-sarja, 3 harmonista | **On** (ja diffuusin revontulen raja) | ocbpy 0.7.0 `boundaries/models.py`, `starkov_coefficient_values`; tarkistettu itse PyPI:n paketista 3.12.2026, sama kuin `scripts/ovaali/starkov-kertoimet.json` | **Valittu** |
| **Gussenhoven, Hardy ja Heinemann (1983)**, JGR 88(A7), 5692–5708 | Kp suoraan, lineaarinen | 20 MLT-tunnin lokeroa (2, 3, 13, 14 puuttuvat) | Ei | ocbpy 0.7.0 `gussenhoven_colatitudes` | Vertailu ja suuren Kp:n jatko |
| OVATION Prime (Newell ym. 2009, 2010) | Aurinkotuuli | Kyllä | Kyllä | OvationPyme (LGPL-3), NOAA:n IDL | Ei ennusteeseen: Kp-versiota ei löytynyt, aurinkotuuli tunnetaan vain noin tunti etukäteen |
| Zhang ja Paxton (2008), Carbary (2005) | Kp | Kyllä | Kyllä | Kertoimia ei saatu: artikkelit eivät auenneet (verkko- ja käyttöoikeusesto) | Ei arvioitu |

**Perustelut Starkoville:**

1. Napapuolen raja on mukana. Se korjaa V2:n (Huippuvuoret aina 84 %) ja K1:n kyllästymisen.
2. Raja kuvaa näkyvää ovaalia. Gussenhovenin raja on diffuusin revontulen reuna (DMSP-hiukkasmittaukset). Se on
   2,5–3,5° etelämpänä, ja sen eteläosa on usein silmälle näkymätön. Kartalla se tekisi Oulusta "ovaalin alla olevan"
   jo Kp 3:lla (kuva, harmaa pisteviiva).
3. Jatkuva MLT-riippuvuus ilman puuttuvia tunteja.

**Heikkoudet:**

- Kp→AL-kaava |AL| = 18 − 12,3 Kp + 27,2 Kp² − 2,0 Kp³ nT on toisen käden lähteestä (Sigernes ym. 2011 taulukko 1,
  joka viittaa Starkoviin 1994b). ocbpy ei sisällä muunnosta. Ristiintarkistus Gussenhoveniin:

  | Kp | Starkov, diffuusi raja (MLT 0) | Gussenhoven (MLT 0) | Ero |
  |---|---|---|---|
  | 0 | 65,9° | 66,9° | 1,0° |
  | 1 | 64,9° | 64,9° | 0,1° |
  | 3 | 61,1° | 60,9° | 0,3° |
  | 5 | 57,1° | 56,8° | 0,3° |

  Kahdesta eri aineistosta (maahavainnot vs. DMSP) ja eri syötteestä (AL vs. Kp) johdetut rajat täsmäävät, mikä olisi
  epätodennäköistä virheellisellä muunnoksella. Sovelluksen nykyinen raja (66,5 − 2,05 Kp) osuu samaan kohtaan: **vanha
  malli mittaa siis diffuusin revontulen reunaa**, ja sen 45 %:n perusarvo on asetettu siihen.
- Kuutiokaava tasaantuu suurilla Kp-arvoilla: |AL| on 491 / 579 / 636 / 653 nT, kun Kp on 6 / 7 / 8 / 9. Siksi
  Starkovin eteläreuna pysähtyy noin 61°:een (MLT 0,5: Kp 5 61,9°, Kp 9 60,6°), vaikka Gussenhoven ja NOAA:n Kp-taulukko
  jatkavat noin 2° Kp-yksikköä kohti. Ehdotuksessa reunaa jatketaan Kp:n ollessa yli 5 Gussenhovenin kulmakertoimella.
  Napapuolen raja pysyy Kp 5:n arvossa (Longyearbyen, luku 10).
- Alkuperäisiä artikkeleita (Starkov 1994, Gussenhoven 1983) en nähnyt. Kertoimet ovat ocbpy:n koodista.

**Lisenssit:** ocbpy BSD 3-Clause (© 2017 Burrell ja Chisham, tarkistettu paketin LICENSE-tiedostosta). Sovellukseen
tulisi vain kertoimet ja oma koodi, joten maininta riittää. Kertoimet ovat julkaistun mallin lukuja. Oikeudellisesti
niitä ei ole varmistettu, mutta ocbpy:n lisenssi kattaa joka tapauksessa niiden käytön.

## 3. Koordinaatit: korjattu geomagneettinen leveys

AACGM-v2 (Shepherd 2014), aacgmv2 2.7.1 (MIT, IGRF-14, voimassa 2030 asti), 110 km korkeus. Generaattori
`scripts/ovaali/aacgm-vertailu.py` (paikat) ja `aacgm_taulukko.py` (taulukko). MLT-keskiyö = UTC-hetki, jolloin paikan
MLT on 0 (aacgmv2:n oma MLT, 1.12.2026).

| Paikka | Maant. leveys | Dipoli (nyt) | AACGM-v2 | Ero | MLT-keskiyö |
|---|---|---|---|---|---|
| Oulu | 65,03° | 62,3° | 62,3° | +0,1° | 22.07 UTC (00.07 Suomen aikaa) |
| Rovaniemi | 66,58° | 63,6° | 63,9° | +0,3° | 22.02 UTC |
| Kilpisjärvi | 69,05° | 66,6° | 66,6° | −0,1° | 22.14 UTC |
| Tromssa | 69,65° | 67,5° | 67,3° | −0,2° | 22.19 UTC |
| Longyearbyen | 78,22° | 75,2° | 76,1° | +0,8° | 21.52 UTC |
| Reykjavik | 64,15° | **68,9°** | **64,2°** | **−4,7°** | 00.43 UTC |

Reykjavikissa dipoli on 4,7° liian pohjoisessa. Nykyinen malli antaa sille 84 % kaikilla Kp-tasoilla, korjattu leveys
noin Rovaniemen tason (kuva luvussa 5).

**Taulukko sovellukseen:** 2° hila alueelle 55–85° N, 30° W–60° E: 736 pistettä, 2,6 kt pakattuna, interpolointivirhe
enintään 0,06° (mitattu 6 B -luonnoksessa). **MLT** lasketaan omalla kaavalla (AACGM-pituus − auringon alapisteen
dipolipituus): keskimääräinen virhe 4 min, enintään 25 min. aacgmv2:n oma MLT-koodi on GPL-lisensoitu, joten sitä ei
kopioida. **Avoin:** AACGM-kertoimille ei ole mainittua lisenssiä (vain viittausohje Shepherdiin 2014). Ennen julkaisua
kannattaa kysyä SuperDARN-ryhmältä tai laskea taulukko suoraan IGRF:stä.

## 4. Näkyvyys horisonttiin

Revontulet näkyvät ovaalin ulkopuolelle sitä kauemmas, mitä korkeammalla ne ovat. Korkeuskulma, jolla d asteen päässä
oleva revontuli näkyy (maan kaarevuus huomioitu, `elevation()`):

| Etäisyys | km | Alareuna 110 km | Yläosa 200 km |
|---|---|---|---|
| 1,5° | 167 | 32° | 49° |
| 3,0° | 334 | 17° | 29° |
| 4,5° | 500 | 10° | 19° |
| 6,0° | 667 | 6° | 13° |

**Ehdotus:**

- Arvio laskee suoraviivaisesti 100:sta nollaan välillä δ = +4° … −6°.
  - −6° tarkoittaa, että alareuna on noin 6° ja yläosa noin 13° horisontin yllä. Matalammalla tausta, maasto ja usva
    peittävät heikon revontulen.
- Napapuolella etäisyys painotetaan kertoimella 1,5 (sama suhde kuin 6 B -luonnoksen 4,5° / 3°). Napalakissa yöpuolen
  ovaali näkyy etelätaivaalla, mutta revontulet ovat siellä harvinaisempia ja heikompia.
  - Painotus on lähtöarvo. Sille ei ole tarkistettua lähdettä.
- Vertailukohtia:
  - Nyt-välilehden nykyinen sääntö (3° pohjoisempi × 0,6) vastaa 17°:n korkeuskulmaa.
  - Ehdotuksessa sama 3° on Kohtalaisen ja Heikon raja.

**Mikä on perusteltua ja mikä lähtöarvo:** geometria on laskettu, ja 110 km on tavallinen revontulten alareunan korkeus.
Nollapiste −6°, yläpiste +4° ja napapuolen kerroin ovat lähtöarvoja. Ne vaikuttavat vain siihen, miten δ muunnetaan
luvuksi; luokat määritellään suoraan δ:n avulla (luku 7).

## 5. Vertailukäyrät

![Vertailukäyrät](ovaalimalli/kayrat-1.png)

Kuva: yö 15.–16.12.2026, klo 18–06 paikallista aikaa (Suomi UTC+2, Norja UTC+1, Islanti UTC), Kp 1 / 3 / 5, ilman pilviä
ja pimeyttä. Vaakaviivat ovat ehdotetut luokkarajat 15 / 45 / 80. Oranssi = vanha, sininen = ehdotus, vihreä katkoviiva
= Starkov ilman siirtoa, harmaa pisteviiva = Gussenhoven.

- **Vanha malli on vaakasuora viiva:** sama arvo joka tunnille. Kp 3:lla se on katossa (84 %) Rovaniemeltä pohjoiseen,
  Longyearbyenissä ja Reykjavikissa kaikilla Kp-tasoilla.
- **Ehdotus huipentuu noin klo 23 (MLT noin 23).** Illalla ja aamulla arvo on matalampi.
  - Kp 1: Oulu enintään 5, Rovaniemi 21, Kilpisjärvi 48, Tromssa 55.
  - Kp 3: Oulu 42, Rovaniemi 58, Kilpisjärvi 85, Tromssa 92.
- **Longyearbyen on yöllä napalakissa:** arvio jää alle 45:n. Malli näkee siellä yöllä vain etelätaivaan ovaalin. Napalakin omat kaaret eivät kuulu malliin, joten Huippuvuorten luvut ovat epävarmimpia. Kaamoksen päiväpuoli: luku 10.
- **Gussenhoven** (harmaa) on systemaattisesti korkein, koska se mittaa diffuusin revontulen reunaa.

## 6. Vertailu kalibrointilokiin

Korrelaatio (r) toteutuneeseen OVATIONiin ja taso (mallin keskiarvo / OVATIONin keskiarvo). Parit muodostettu
`scripts/vertailu/kpcal.mjs`:n funktioilla `pairsFrom` ja `aheadPairs`, kuten DATA-ARVIOINTI-1:ssä. Kaikki rivit ja paikat:
`ovaalimalli/ovaali1-tulos.md`.

**6 h etukäteen annettu Kp-ennuste:**

| Paikka | n | r vanha | r Starkov | r ehdotus | r Gussenhoven | OVATION ka | Vanha ka (suhde) | Ehdotus ka (suhde) |
|---|---|---|---|---|---|---|---|---|
| Oulu | 284 | 0,29 | 0,52 | **0,64** | 0,37 | 6,9 | 53 (7,6) | 17 (2,4) |
| Rovaniemi | 286 | 0,29 | 0,50 | **0,67** | 0,34 | 9,4 | 65 (7,0) | 29 (3,1) |
| Kilpisjärvi | 300 | 0,04 | 0,47 | **0,67** | 0,25 | 11,3 | 83 (7,4) | 51 (4,5) |
| Tromssa | 302 | −0,03 | 0,44 | **0,65** | 0,21 | 11,5 | 84 (7,3) | 57 (4,9) |
| Kaikki 11 paikkaa | 3202 | 0,48 | 0,61 | **0,72** | 0,52 | 8,4 | 60 (7,1) | 32 (3,8) |

**24 h etukäteen:** vanha / ehdotus: Oulu 0,15 / 0,58, Rovaniemi 0,13 / 0,59, Kilpisjärvi −0,02 / 0,60, Tromssa
−0,07 / 0,58, kaikki 0,45 / 0,67.

**Toteutunut Kp (sen hetken Kp nyt):** vanha / ehdotus: Oulu 0,38 / 0,58, Rovaniemi 0,39 / 0,61, Kilpisjärvi 0,36 /
0,70, Tromssa 0,36 / 0,68. Taso: vanha 2,8–6,2-kertainen, ehdotus 0,6–2,9-kertainen.

**MLT-siirron herkkyys** (kaikki paikat, 6 h ennuste):

| Siirto | 0 h | 1,5 h | 2 h |
|---|---|---|---|
| r | 0,61 | 0,72 | 0,74 |

OVATION on lokissa suurimmillaan noin MLT-tunneilla 22–23 (esimerkkiyöt luvussa 8). Starkovin eteläreuna on matalimmillaan
noin MLT 0,5–1. Valitsin 1,5 h enkä 2 h, koska ero on pieni ja siirto on kalibrointi mallia (OVATION) eikä havaintoja
vasten. Fysikaalinen tuki: alimyrskyt alkavat tyypillisesti ennen magneettista keskiyötä, mutta tähän en löytänyt
tarkistettua lähdettä tästä ympäristöstä.

**Tulkinta:**

1. Etukäteen annetulla ennusteella ehdotus on selvästi parempi kaikilla paikoilla, eniten pohjoisessa, missä vanha on
   kyllästynyt (r ≈ 0 → 0,65).
2. **Parannus tulee lähes kokonaan kellonajasta.** Kun Kp kiinnitetään arvoon 2, korrelaatio nousee pelkän
   MLT-siirron ansiosta 0,59:stä (ei siirtoa) 0,70:een (2 h siirto), kaikki paikat. Lokin Kp nyt -jakauma: < 1 56 %, 1–2 27 %, 2–3 12 %, 3–4 4 %, ≥ 4 1 %. Kp-riippuvuuden oikeellisuus
   selviää vasta, kun lokissa on useita aktiivisia öitä.
3. **OVATION ei ole havainto.** Se on sovelluksen ainoa oma vertailutaso, ja sekin riippuu vahvasti MLT:stä. Osa
   korrelaatiosta on mallin vertaamista malliin.
4. Taso on edelleen 2–5-kertainen OVATIONiin nähden, mikä on odotettua. Ehdotus kertoo, onko paikka ovaalin alla tai
   ulottuvilla. OVATIONin luku on intensiteetistä johdettu todennäköisyys suoraan yläpuolella. Tasoa ei kalibroida
   OVATIONiin (päätös 47: "pudotus on liikaa"); käyttäjä näkee luokan, ei lukua (päätös 122).

## 7. Luokkarajat

**Ehdotus** on asteikolla 0–100, 10 %-yksikköä astetta kohti. Luokan alaraja on sama luku pilvettömänä ja pimeänä.
Pilvi- ja pimeyskertoimet säilyvät tulona ennallaan, joten pilvisyys laskee luokkaa kuten nyt.

| Luokka | Raja | δ | Merkitys |
|---|---|---|---|
| **Hyvä** | ≥ 80 | ≥ +2° | Ovaalin eteläreuna vähintään 2° (220 km) paikan eteläpuolella: ovaali on levinnyt paikan yli |
| **Kohtalainen** | 45–79 | −1,5 … +2° | Reuna lähellä zeniittiä tai enintään 1,5° pohjoisessa (alareuna ≥ 32° korkeudella) |
| **Heikko** | 15–44 | −4,5 … −1,5° | Reuna pohjoistaivaalla 10–32° korkeudella |
| **Erittäin heikko** | < 15 | < −4,5° | Ennustetulla Kp:llä ovaali jää alle 10°:n. Mahdollisuus syntyy, jos aktiivisuus ylittää ennusteen (alimyrsky); NOAA:n Kp-ennusteen virhe oli lokissa noin 1,5 yksikköä |

**Perusteltua:**

- Ovaalin reunan paikka (julkaistu malli) ja geometria (korkeuskulmat).
- Erittäin heikko ei ole koskaan "ei mahdollisuutta", koska Kp-ennusteen virhe (MAE 1,4–1,7, DATA-ARVIOINTI-1 H1) siirtää
  reunaa 3–4°.

**Lähtöarvoja:**

- Hyvän raja +2° (miksi juuri 2° eikä 1° tai 3°).
- Kohtalaisen ja Heikon raja 1,5° / 32°.
- Heikon alaraja 10°.
- Näitä ei voi tarkistaa ilman havaintoaineistoa (päätös 120 kohta 7: kamerat ja magnetometrit).

**Jakaumat lokijaksolta**, pilvetön ja pimeä. Osuudet järjestyksessä Erittäin heikko / Heikko / Kohtalainen / Hyvä.
Yön luokka = yön parhaan tunnin luokka, mukana yöt, joissa on vähintään 6 pimeää tuntia.

**6 h etukäteen annettu Kp-ennuste (mitä käyttäjä näkee):**

| Paikka | Vanha, väliaikaiset rajat (päätös 122): tunnit | yöt | Ehdotus, ehdotetut rajat: tunnit | yöt |
|---|---|---|---|---|
| Helsinki | 55 / 21 / 14 / 10 | 38 / 14 / 29 / 19 | 100 / 0 / 0 / 0 | 100 / 0 / 0 / 0 |
| Jyväskylä | 35 / 13 / 29 / 24 | 19 / 10 / 24 / 48 | 91 / 9 / 0 / 0 | 67 / 33 / 0 / 0 |
| Oulu | 0 / 2 / 32 / 65 | 0 / 0 / 19 / 81 | 52 / 39 / 9 / 0 | 0 / 67 / 33 / 0 |
| Rovaniemi | 0 / 0 / 2 / 98 | 0 / 0 / 0 / 100 | 33 / 42 / 26 / 0 | 0 / 29 / 71 / 0 |
| Sodankylä | 0 / 0 / 2 / 98 | 0 / 0 / 0 / 100 | 26 / 36 / 36 / 2 | 0 / 5 / 76 / 19 |
| Kilpisjärvi | 0 / 0 / 0 / 100 | 0 / 0 / 0 / 100 | 14 / 23 / 50 / 13 | 0 / 0 / 48 / 52 |
| Tromssa | 0 / 0 / 0 / 100 | 0 / 0 / 0 / 100 | 9 / 25 / 45 / 22 | 0 / 0 / 38 / 62 |

**Toteutunut Kp:**

| Paikka | Vanha, väliaikaiset rajat: yöt | Ehdotus: tunnit | yöt |
|---|---|---|---|
| Helsinki | 61 / 13 / 22 / 4 | 100 / 0 / 0 / 0 | 100 / 0 / 0 / 0 |
| Oulu | 0 / 4 / 35 / 61 | 85 / 15 / 0 / 0 | 30 / 70 / 0 / 0 |
| Rovaniemi | 0 / 0 / 9 / 91 | 71 / 27 / 3 / 0 | 9 / 65 / 26 / 0 |
| Sodankylä | 0 / 0 / 4 / 96 | 67 / 25 / 8 / 0 | 9 / 39 / 52 / 0 |
| Kilpisjärvi | 0 / 0 / 0 / 100 | 31 / 44 / 24 / 1 | 0 / 9 / 83 / 9 |
| Tromssa | 0 / 0 / 0 / 100 | 18 / 52 / 27 / 2 | 0 / 9 / 70 / 22 |

Muut paikat, Starkov ilman siirtoa, Gussenhoven ja Starkov väliaikaisilla rajoilla: `ovaalimalli/ovaali1-tulos.md`.
Väliaikaiset rajat (5 / 15 / 40) eivät sovi uudelle asteikolle: Starkov niillä antaa Kilpisjärvelle ja Tromssalle
100 % Hyvä-öitä. Gussenhoven ehdotetuilla rajoilla antaa samoin 100 % Hyvä-öitä, koska sen reuna on 2,5–3,5° etelämpänä.

**Luokka yön parhaana tuntina Kp:n funktiona** (ehdotus, pilvetön, 15.–16.12.2026). Tämä näyttää erottelun lokin
ulkopuolella:

| Paikka | Kp 0 | Kp 1 | Kp 2 | Kp 3 | Kp 4 | Kp 5 | Kp 6 | Kp 7 | Kp 8 | Kp 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Helsinki | EH | EH | EH | EH | EH | EH | H | K | K | **Hy** |
| Oulu | EH | EH | H | H | K | K | **Hy** | Hy | Hy | Hy |
| Rovaniemi | EH | H | K | K | K | **Hy** | Hy | Hy | Hy | Hy |
| Sodankylä | EH | H | K | K | K | **Hy** | Hy | Hy | Hy | Hy |
| Kilpisjärvi | H | K | K | **Hy** | Hy | Hy | Hy | Hy | Hy | Hy |
| Tromssa | H | K | K | **Hy** | Hy | Hy | Hy | Hy | Hy | Hy |
| Longyearbyen | K | K | K | K | K | K | K | K | K | K |
| Reykjavik | EH | H | K | K | K | **Hy** | Hy | Hy | Hy | Hy |

EH = Erittäin heikko, H = Heikko, K = Kohtalainen, Hy = Hyvä. Arvot: `ovaali1-tulos.md`.

**Luokka klo 23 paikallista aikaa** (ehdotus, pilvetön, 15.12.2026; Suomi UTC+2, Norja ja Huippuvuoret UTC+1). Pimeys on
kaikilla paikoilla 1,00. Suluissa arvo 0–100.

| Paikka | MLT | Kp 1 | Kp 2 | Kp 3 | Kp 4 | Kp 5 | Kp 6 | Kp 7 | Kp 8 | Kp 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Helsinki | 22,8 | EH (0) | EH (0) | EH (0) | EH (3) | EH (14) | H (34) | K (54) | K (74) | **Hy (95)** |
| Oulu | 22,9 | EH (5) | H (30) | H (42) | K (54) | K (65) | **Hy (85)** | Hy (100) | Hy (100) | Hy (100) |
| Rovaniemi | 23,0 | H (21) | K (46) | K (58) | K (70) | **Hy (81)** | Hy (100) | Hy (100) | Hy (100) | Hy (100) |
| Kilpisjärvi | 22,8 | K (47) | K (72) | **Hy (84)** | Hy (96) | Hy (100) | Hy (100) | Hy (100) | Hy (100) | Hy (100) |
| Tromssa | 23,7 | K (55) | K (79) | **Hy (92)** | Hy (100) | Hy (100) | Hy (100) | Hy (100) | Hy (100) | Hy (100) |
| Longyearbyen | 0,1 | EH (0) | EH (0) | EH (5) | EH (14) | H (21) | H (21) | H (21) | H (21) | H (21) |

Suomessa ja Tromssassa klo 23 on yön paras tunti, joten luokat ovat samat kuin yllä. Longyearbyen on klo 23 ovaalin
napapuolella: suurempi Kp siirtää ovaalia etelään, poispäin paikasta, ja Kp 5:n jälkeen arvo ei muutu, koska napapuolen raja on
kiinnitetty Kp 5:n arvoon (luku 10).

**Vaatimukset:**

- Kilpisjärvellä ja Tromssassa luokat jakautuvat: Kohtalainen–Hyvä ennusteella, Heikko–Hyvä toteutuneella Kp:llä.
  Hyvä vaatii Kp 3.
- Etelämpänä Hyvä on harvinainen mutta mahdollinen: Oulu Kp 6, Helsinki Kp 9.
- Erittäin heikko ei tarkoita nollaa (määritelmä yllä).

**Huomio ennusteen harhasta:** ennusteella Hyvä-öitä on pohjoisessa 3–6-kertaisesti toteutuneeseen verrattuna
(Kilpisjärvi 52 % vs. 9 %, Tromssa 62 % vs. 22 %), koska NOAA:n Kp-ennuste oli lokijaksolla noin 1,3–1,6 yksikköä toteumaa suurempi. Harhan
korjaus hylättiin 2.12. (päätös 120), mikä on edelleen perusteltua lyhyen ja hiljaisen jakson takia. Luokkarajoja ei
kannata säätää harhan perusteella.

**Kp-harhan herkkyys** (ei korjausta, vain luvut). 6 h etukäteen annettu ennuste sellaisenaan ja siitä vähennettynä 1
(rajattu nollaan). Ennusteen keskimääräinen harha näissä pareissa oli +1,49 Kp-yksikköä, joten ennuste − 1 on yhä hieman
toteumaa suurempi. Yöt: paras tunti, 21 yötä paikkaa kohti (toteutunut Kp 23 yötä). Osuudet Erittäin heikko / Heikko /
Kohtalainen / Hyvä, ehdotus ja ehdotetut rajat:

| Paikka | Tunnit: ennuste | Tunnit: ennuste − 1 | Yöt: ennuste | Yöt: ennuste − 1 | Yöt: toteutunut Kp |
|---|---|---|---|---|---|
| Helsinki | 100 / 0 / 0 / 0 | 100 / 0 / 0 / 0 | 100 / 0 / 0 / 0 | 100 / 0 / 0 / 0 | 100 / 0 / 0 / 0 |
| Jyväskylä | 91 / 9 / 0 / 0 | 96 / 4 / 0 / 0 | 67 / 33 / 0 / 0 | 81 / 19 / 0 / 0 | 96 / 4 / 0 / 0 |
| Oulu | 52 / 39 / 9 / 0 | 75 / 21 / 3 / 0 | 0 / 67 / 33 / 0 | 33 / 48 / 19 / 0 | 30 / 70 / 0 / 0 |
| Rovaniemi | 33 / 42 / 26 / 0 | 59 / 29 / 12 / 0 | 0 / 29 / 71 / 0 | 19 / 38 / 43 / 0 | 9 / 65 / 26 / 0 |
| Sodankylä | 26 / 36 / 36 / 2 | 56 / 25 / 19 / 0 | 0 / 5 / 76 / 19 | 19 / 24 / 57 / 0 | 9 / 39 / 52 / 0 |
| Kilpisjärvi | 14 / 23 / 50 / 13 | 26 / 39 / 30 / 6 | 0 / 0 / 48 / 52 | 0 / 19 / 52 / 29 | 0 / 9 / 83 / 9 |
| Utsjoki | 9 / 23 / 46 / 22 | 16 / 44 / 30 / 10 | 0 / 0 / 38 / 62 | 0 / 19 / 48 / 33 | 0 / 9 / 78 / 13 |
| Tromssa | 9 / 25 / 45 / 22 | 18 / 44 / 29 / 10 | 0 / 0 / 38 / 62 | 0 / 19 / 48 / 33 | 0 / 9 / 70 / 22 |

Vanhalla mallilla ja väliaikaisilla rajoilla vähennys ei juuri muuta pohjoista: Levillä ja Kilpisjärveltä pohjoiseen Hyvä-öitä
on edelleen 100 %, Sodankylässä 81 % ja Rovaniemellä 71 %. Kaikki paikat ja vanhan mallin taulukko: `ovaali1-tulos.md`.

Tulkinta: yhden yksikön harha siirtää pohjoisessa noin puolet Hyvä-öistä (neljänneksen kaikista öistä) Kohtalaiseksi ja tuo Erittäin heikon
Ouluun ja Rovaniemelle. Ehdotuksessa jakauma on silti kaikilla Kp-tasoilla porrastettu, joten rajat toimivat kummallakin.
Harhan korjauksesta päätetään lokin kasvettua (luku 13).

## 8. Paras aika

Lokin öitä, 6 h etukäteen (klo 09) annettu Kp-ennuste, pilvetön, tunnin arvo × pimeys, paras aika = `nightBest` (huippu
± 1 h). Kellonajat Suomen aikaa. Täydet tuntitaulukot: `ovaali1-tulos.md`.

| Yö | Vanha | Starkov ilman siirtoa | **Ehdotus** | Toteutunut OVATION |
|---|---|---|---|---|
| Rovaniemi 20.–21.11. | 22–02 | 00–02 | **22–00** | 21–23 |
| Kilpisjärvi 20.–21.11. | 17–05 (koko yö) | 00–02 | **22–00** | 21–23 |
| Rovaniemi 25.–26.11. | 19–02 | 00–02 | **22–00** | 22–00 |
| Oulu 28.–29.11. | 16–20 | 00–02 | **22–01** | 00–02 (alku puuttuu lokista) |

Esimerkki Rovaniemi 20.–21.11.:

| Klo | 18 | 19 | 20 | 21 | 22 | 23 | 00 | 01 | 02 | 03 | 04 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Kp-ennuste | 2,7 | 2,7 | 2,7 | 2,7 | 2,7 | 3,0 | 3,0 | 3,0 | 2,3 | 2,3 | 2,3 |
| Vanha | 76 | 76 | 76 | 76 | 76 | 84 | 84 | 84 | 68 | 68 | 68 |
| Ehdotus | 16 | 28 | 39 | 47 | 52 | 58 | 57 | 53 | 38 | 28 | 15 |
| OVATION (toteutui) | 7 | 12 | 18 | 24 | 25 | 23 | 19 | 13 | 9 | 4 | 2 |

Vanhalla mallilla paras aika määräytyy Kp-ennusteen 3 h jaksojen rajoista (ennusteen pyöristystä). Tasaisella Kp:llä
paras aika on koko yö. Ehdotuksessa kellonaika vaikuttaa aina, ja Kp-jakson vaihto siirtää huippua vain, kun ero on
suuri. Pilvet vaikuttavat kuten ennenkin (tulo).

## 9. Yöt 4–7

NOAA:n 27 vrk:n ennusteessa on vuorokauden suurin Kp. Ehdotus:

1. Sama suurin Kp syötetään jokaiselle yön tunnille, kuten nyt (`kpBlockOrOutlook`, päätös 100), ja malli laskee luokan
   kellonajan mukaan. Yön luokka on parhaan tunnin luokka. Koska Kp on suurin, tulos on yläraja, ja "enintään"-merkintä
   (päätös 123) säilyy sellaisenaan.
2. **Mikä vuorokausi:** Suomessa magneettinen keskiyö on noin klo 22 UTC, joten yön paras hetki osuu illan UTC-päivään.
   Nykyinen sääntö (tunnin oma UTC-päivä) toimii, mutta yön luokka voi tulla aamun päivästä, jos se on suurempi. Ehdotan,
   että yön Kp on illan UTC-päivän arvo. Se on rehellisempi yläraja, koska yön huippu osuu iltaan. Muutos on pieni, ja
   sen voi tehdä toteutuksen yhteydessä.
3. Päätöksen 100 varalähde (3 vrk:n ennusteen jälkeen) toimii samoin, eikä vaihtokohtaan tarvita merkintää.

Vaikutus: koska Kp on vuorokauden suurin, yöt 4–7 näkyvät usein luokkaa ylempänä kuin yöt 1–3. Päätös 123 kieltää
niiltä vihreän korostuksen, mikä on edelleen oikein.

## 10. Longyearbyen kaamoksessa

Longyearbyen on 15.12. kaamoksessa: aurinko on keskipäivälläkin −11,5° (pimeys 0,92). Malli antaa siellä suurimmat arvot
aamupäivällä ja keskipäivällä, kun MLT on noin 8–14. Silloin päiväpuolen ovaali (cusp) on lähimpänä. Yöllä paikka on syvällä
napalakissa, ja ovaali on etelätaivaalla. Arvo = ehdotus × pimeys, pilvetön, paikallista aikaa (UTC+1):

| Klo | MLT | Pimeys | Kp 1 | Kp 3 | Kp 5 | Kp 7 |
|---|---|---|---|---|---|---|
| 00 | 1,1 | 1,00 | 10 EH | 13 EH | 25 H | 25 H |
| 03 | 4,1 | 1,00 | 32 H | 29 H | 10 EH | 10 EH |
| 06 | 7,4 | 1,00 | 43 H | 38 H | 7 EH | 7 EH |
| 07 | 8,5 | 1,00 | 56 K | 46 K | 23 H | 23 H |
| 08 | 9,5 | 1,00 | **67 K** | 53 K | 39 H | 39 H |
| 09 | 10,6 | 1,00 | 64 K | **55 K** | **46 K** | **46 K** |
| 10 | 11,6 | 1,00 | 63 K | 51 K | 42 H | 42 H |
| 12 | 13,6 | 0,92 | 61 K | 32 H | 12 EH | 12 EH |
| 14 | 15,5 | 1,00 | 54 K | 25 H | 0 EH | 0 EH |
| 16 | 17,4 | 1,00 | 32 H | 22 H | 8 EH | 8 EH |
| 18 | 19,3 | 1,00 | 1 EH | 14 EH | 20 H | 20 H |
| 21 | 22,2 | 1,00 | 0 EH | 0 EH | 16 H | 16 H |
| 23 | 0,1 | 1,00 | 0 EH | 5 EH | 21 H | 21 H |

Kaikki 24 tuntia: `ovaali1-tulos.md`. Kp 3:lla δ on joka tunti negatiivinen (−0,5° klo 09 … −6,2° klo 21), joten paikka on
koko vuorokauden ovaalin napapuolella. Hiljaisella Kp:llä ovaali on pienempi ja päiväpuolella lähempänä, joten Kp 1 antaa
aamupäivällä suuremman arvon kuin Kp 5.

**Näyttääkö sovellus sen?** Tarkistettu aurora-core.js:n samoilla funktioilla:

- **Tänä yönä:** `darkPeriod` palauttaa kaamoksessa `{all: true}`, jolloin `computeNight` näyttää nykyhetkestä 16 tuntia
  eteenpäin (`NIGHT_CFG.maxHours`).
  - Illalla klo 18 avattuna ikkuna on 18–10 ja sisältää aamupäivän 07–10 (Kp 1: Kohtalainen).
  - Aamulla klo 08 avattuna ikkuna on 08–24 ja sisältää keskipäivän. Paras aika voi silloin olla esim. klo 08–10.
- **7 vrk:** kaamoksessa yö on klo 16–08 paikan aurinkoaikaa (`weekWindows`, `polarFrom`/`polarTo`). Longyearbyenissä tämä on
  noin 15.57–07.57 paikallista aikaa, joten keskipäivä ei näy. Aamun 07–08 on mukana reunatuntina.

Päiväpuolen ovaali on fysikaalisesti oikea (Huippuvuorilla näkyy päiväsaikaan revontulia kaamoksessa), mutta se on heikompi
ja harvinaisempi kuin yöpuolen ovaali, eikä Starkovin malli erottele sitä. Ehdotus Pekan päätettäväksi (luku 12 kohta 4):

- **a)** Jätetään ennalleen. Luokka näkyy, kun ikkuna sattuu kattamaan aamupäivän.
- **b)** Rajataan päiväpuoli pois: MLT 6–18 -tunneille kerroin, esim. 0,5, vain napapuolella (δ:n napapuolen haara).
- **c)** Rajataan Tänä yönä -arvio 75° CGM:n eteläpuolelle (V2:n vaihtoehto).

Suosittelin b:tä, koska se ei vaikuta Suomeen eikä Pohjois-Norjaan (ne ovat yöllä ovaalin ekvaattorin puolella).

**Valinta (Pekka 4.12.2026, päätös 124): a.** Malli jätetään ennalleen, eikä päiväpuolen kerrointa käytetä. Vaihtoehto b
hylättiin, koska päiväpuolen revontulet ovat todellinen ilmiö. Aamupäivän Kohtalainen saa siis näkyä, kun Tänä yönä -ikkuna
kattaa sen. 7 vrk -näkymän kaamosikkuna (nyt klo 16–08 aurinkoaikaa, keskipäivä ei näy) harkitaan myöhemmin, ei versiossa 1.1.

## 11. Toteutus ja työmäärä

Rajaus ennallaan: hälytykset, Nyt-välilehti, OVATION-näytteistys, pilvikerroin ja pimeyskerroin.

| Osa | Työ |
|---|---|
| `aurora-core.js`: Starkovin kertoimet ja rajat, Gussenhovenin jatko, MLT-kaava, `ovalScore`, uudet luokkarajat. Ei ulkoisia riippuvuuksia: kertoimet vakioina, AACGM 2° taulukko (2,6 kt) vakiona tai `data/`-tiedostona skriptistä | 1 pv |
| `computeNight` ja `weekNight` (index.html:11411–11412) käyttämään uutta arviota; `kpVisibility` jää Nyt-välilehden OVATION-varapolulle (`index.html:8315`, Kp-arvio tähdellä) eikä muutu | 0,5 pv |
| Luokat (päätös 122) uusiin rajoihin; 7 vrk:n yön Kp illan UTC-päivästä | 0,5 pv |
| Testit: rajat Kp 0–9 / MLT, AACGM-taulukko vs. aacgmv2, Helsinki–Longyearbyen-luokat, nykyiset `aurora-core.test.mjs`-testit (2 viittaa `kpVisibility`yn) ja `week.test.mjs` | 1 pv |
| Kuvakaappaukset (`paatos-122`, Tänä yönä, 7 vrk) ja selitystekstin päivitys viidelle kielelle (Selitykset: paras aika magneettisen keskiyön mukaan) | 0,5 pv |

Yhteensä **3–4 päivää**. Vain verkkopuoli (`aurora-core.js`, `index.html`, `i18n.js`); näkyy Dev-versiossa heti, ei uutta
natiivikäännöstä. `alerts/aurora-alerts.js` (vanha ntfy-ketju) käyttää `computeNight`ia ja `kpRequired`ia. Se pitää
tarkistaa, vaikka hälytyksiin ei kosketa: `computeNight` voidaan pitää rajapintana ennallaan ja antaa uusi arvio
erillisenä lähteenä.

## 12. Avoimet kysymykset (Pekan päätettäväksi)

1. **Kp→AL-kaava:** tarkistetaan Sigernes ym. (2011) taulukko 1 selaimella (swsc-journal.org on lisätty ympäristön
   verkkoasetuksiin 3.12., mutta haku estettiin; osoite poistettu 4.12.). Ristiintarkistus Gussenhoveniin tukee kaavaa.
2. **MLT-siirto 1,5 h:** hyväksytäänkö OVATIONiin sovitettu siirto, vai käytetäänkö Starkovia sellaisenaan (huippu klo
   00–02)?
3. **Luokkarajat 15 / 45 / 80 (δ +2 / −1,5 / −4,5°):** hyväksytäänkö lähtöarvoiksi? Erityisesti Hyvän raja: +1,5° tekisi
   Hyvästä yleisemmän, +2,5° harvinaisemman.
4. **Napalakki (Longyearbyen) – ratkaistu 4.12. (päätös 124): malli ennalleen, ei päiväpuolen kerrointa; 7 vrk:n
   kaamosikkuna myöhemmin.** kaamoksessa paras luokka on aamupäivällä Kohtalainen (päiväpuolen ovaali), yöllä Heikko tai
   Erittäin heikko. Vaihtoehdot a / b / c luvussa 10; suositus b.
5. **AACGM-taulukon käyttöehdot:** kysytäänkö SuperDARN-ryhmältä, vai lasketaanko taulukko itse IGRF:stä?
6. **Kp-harhan korjaus:** päätetään uudelleentarkistuksessa (luku 13), ei nyt.

## 13. Uudelleentarkistus noin 15.1.2027

Lokijakso 11.11.–3.12.2026 oli lyhyt ja hiljainen (Kp ≥ 4 vain 1 %:ssa ajoista). Kun kalibrointiloki on kasvanut, noin
**15.1.2027** (noin 9 viikkoa, kaamos mukana), skriptit ajetaan uudelleen (luku 14) ja tarkistetaan:

1. **Aikasiirto** (`MLT_SHIFT` 1,5 h): herkkyysajo 0 / 1 / 1,5 / 2 / 3 h. Pysyykö paras siirto, kun aktiivisia öitä on enemmän?
2. **Luokkarajat** (15 / 45 / 80): luokkajakaumat paikoittain ja Kp:n mukaan. Jakautuvatko Kilpisjärvi ja Tromssa yhä, ja
   onko Hyvä etelässä harvinainen mutta mahdollinen?
3. **Kp-harha:** keskimääräinen harha ja ennuste − 1 -herkkyys. Pysyykö harha noin +1,5:ssä myös aktiivisina öinä (H1)?
   Vasta tämän jälkeen päätetään, korjataanko ennustetta.
4. Kp-riippuvuuden tarkistus: korrelaatio Kp-luokittain, jos lokissa on vähintään 3–5 yötä, joina Kp on ≥ 4.

Tulokset kirjataan uutena raporttina (OVAALIMALLI-2.md) samoilla taulukoilla, jotta muutokset näkyvät suoraan.

## 14. Uudelleenajo

```bash
git fetch origin kpcal-loki && mkdir -p /tmp/kpcal && for f in $(git ls-tree -r --name-only origin/kpcal-loki kpcal/); do git show origin/kpcal-loki:$f > /tmp/kpcal/$(basename $f); done
```

```bash
pip install aacgmv2 numpy matplotlib
```

```bash
python3 scripts/ovaali/aacgm-vertailu.py
```

```bash
node scripts/ovaali/ovaali1.mjs /tmp/kpcal docs/raportit/ovaalimalli/aacgm-1deg.json docs/raportit/ovaalimalli/ovaali1.json --md docs/raportit/ovaalimalli/ovaali1-tulos.md
```

```bash
python3 scripts/ovaali/kayrat1.py docs/raportit/ovaalimalli/ovaali1.json docs/raportit/ovaalimalli/kayrat-1.png
```

AACGM-taulukon uudelleenlaskenta (koot ja MLT-kaavan virhe): `python3 scripts/ovaali/aacgm_taulukko.py docs/raportit/ovaalimalli/aacgm-1deg.json`.

Tiedostot: `scripts/ovaali/ovaali.mjs` (mallit), `ovaali1.mjs` (vertailu), `kayrat1.py` (kuva), `starkov-kertoimet.json`,
`aacgm_taulukko.py`, `aacgm-vertailu.py`; tulokset `docs/raportit/ovaalimalli/`.

## 15. Lähteet

- Starkov, G. V. (1994), Mathematical model of the auroral boundaries, *Geomagnetism and Aeronomy* 34(3), 331–336.
  Kertoimet: ocbpy 0.7.0 (Burrell ja Chisham, BSD 3-Clause, doi:10.5281/zenodo.1179230), tarkistettu paketista. Alkuperäistä
  artikkelia en nähnyt.
- Gussenhoven, M. S., Hardy, D. A. ja Heinemann, N. (1983), Systematics of the equatorward diffuse auroral boundary,
  *J. Geophys. Res.* 88(A7), 5692–5708. Kertoimet ocbpy 0.7.0:sta, alkuperäistä en nähnyt.
- Sigernes, F. ym. (2011), Two methods to forecast auroral displays, *J. Space Weather Space Clim.* 1, A03,
  doi:10.1051/swsc/2011003 (julkaisutiedot hakutuloksesta). Kp→AL-taulukko: **ei tarkistettu**.
- Shepherd, S. G. (2014), Altitude-adjusted corrected geomagnetic coordinates, *J. Geophys. Res. Space Physics* 119;
  aacgmv2 2.7.1 (MIT).
- Feldstein ja Starkov (1967), Zhang ja Paxton (2008), Carbary (2005): **ei avattu** (DNS- ja käyttöoikeusesto). Mainitaan
  vain taustana.
- Verkkoasetukset: lähteiden hakua varten Claude-ympäristön "revontulivahti" sallittuihin osoitteisiin lisättiin 3.12.2026
  `www.swsc-journal.org`, `agupubs.onlinelibrary.wiley.com` ja `aurora.unis.no`. Ne koskivat vain kehitysympäristöä, eivät
  sovellusta eivätkä GitHub Actionsia. Poistettu 4.12.2026 Pekan pyynnöstä; muut sallitut osoitteet ennallaan.
- Projektin aineisto: haara `kpcal-loki` (11.11.–3.12.2026), docs/raportit/DATA-ARVIOINTI-1.md.
