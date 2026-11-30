# Julkaisutarkastus 3 (30.11.2026)

Rajattu tarkastus ennen App Store -lähetystä. Kohde: `main` commit 650ba15 (koodi sama kuin 305012c, jonka päälle on vain ARCHITECTURE.md-muutos), iOS build 74, Android versionCode 49, versio 1.0, sovelluksen sisäinen versio v1.449. Koodia ei muutettu.

## Yhteenveto

- **Julkaisun estäviä vikoja ei löytynyt.**
- **Ennen lähetystä korjattavia on 6.** Niistä yksi vaatii uuden käännöksen (K1), muut hoituvat verkkosivulla, kauppojen hallinnassa tai puhelintestillä.
- **Suositus:** Android 49 voi lähteä tarkastukseen sellaisenaan, kun K2–K6 on hoidettu. iOS 74:ssä on yksi todennäköinen hylkäysperuste (K1: sana "Android" iPhonen sijaintivirheilmoituksessa, Applen ohje 2.3.10). Suosittelen pientä korjauskäännöstä (iOS 75, mieluiten myös Android 50) ennen App Store -lähetystä. Jos aikataulu ei salli, 74 on lähetettävissä tällä tiedossa olevalla riskillä.

Tarkastus on tehty lukemalla koodia ja ajamalla yksikkötestit. Mitään ei ajettu puhelimella eikä oikeita kauppoja tai palvelimia vastaan. Puhelimella tarkistettavat asiat ovat luvussa 9.

## 1. Muutokset Julkaisutarkistus 2:n jälkeen (git-historia)

Lähtötaso on PR #259 (65ea59a, 21.11. klo 18.44, päätökset 68–73 kirjattu). Sen jälkeen mainiin on yhdistetty PR:t #260–#322 (63 yhdistämistä ja 4 suoraa kuvakecommittia).

Toimeksiannon listalla olivat: maksut ja Pro-näkymä (87–98), käännökset (69), kuvakkeet, Kp-varalähde (100), verkkoversio pois (101), käyttöliittymä (102, 103), varajakelu R2:een (106), julkaisutyönkulut, keveysvaiheet 2–4, mallien hakuajat (86) ja YouTube-kamerat (78–83).

**Listalta puuttuivat seuraavat, ja ne otettiin mukaan:**

| PR | Muutos | Tarkastettu luvussa |
|---|---|---|
| #260 | Päätös 74: Bz-hälytyksen pilvisääntö mediaaniksi | 4 |
| #261 | Julkaisukorjaukset vaihe 1: tietosuoja, OVATIONin tuoreus, XSS, kyselyn poisto (73), vain iPhone (71) | 2, 6 |
| #262 | Vaihe 5: hälytysalue (77), offline-tunnistus, hälytysajon vahti, lisenssit, tekstikoon lukitus (75) | 2, 4 |
| #263, #270, #271 | Päätös 84: JS-virheraportointi omalla Workerilla | 6 |
| #264 | Päätös 76: YouTube Data API, `isCustomThumbnail`-korjaus | 8 |
| #269 | Omat paikat -napin tila kylmäkäynnistyksessä | – (ei löydöksiä) |
| #274 | Vaihe 3: palvelinajot, kameratila R2:ssa, päätös 85 (satelliitin varapolku pois kauppaversiosta) | 2, 5 |
| #283, #284, #312 | Päätös 94: ehdot ja tietosuojaseloste suniapps.comiin, `PRO_LINKS` | 3, 6, 7 |
| #287, #288 | Hälytykset espanjaksi ja ranskaksi (uudet FCM-aiheet) | 4 |
| #291 | AAB automaattisesti Google Playn sisäiseen testiin | 5 |
| #298 | Nimi Aurora Atlas kotivalikossa (93) | 5 |
| #302 | Sijaintiluvan ohjeteksti sovelluksen polkuihin | 7 (K1) |
| #306, #309, #314 | Varajastukset uudelleen, julkaisuskripti aina mainista | 2 |
| #295, #296, #310, #311, #313, #318 | Kauppojen asetukset (99), kauppatekstit ja -kuvat (104) | vain dokumentteja |
| #293, #317, #321 | Päätökset 97 ja 105 | vain dokumentteja |

## 2. Kaatumiset ja jumit

Polkua, joka kaataa sovelluksen tai jättää käyttöliittymän pysyvästi jumiin, ei löytynyt. Tarkistettu ja kunnossa:

- **Varajakelu ei sekoita ajoja.** Eri mallinajon askel hylätään ennen purkua ja tallennusta (`index.html:4366–4369`, `fetchJSON` rivi 3779), joten uusi meta Pagesista ja vanhat askeleet R2:sta (tai toisin päin) eivät voi näkyä väärillä kellonajoilla. Välimuistiavain ei riipu palvelimesta.
- **Kaikki `data/`-haut kulkevat varajakelun kautta** (`netFetchText`, rivi 3657). Suoria `fetch(dataUrl(...))`-kutsuja ei ole.
- **Aikakatkaisu ei laukaise offline-tilaa.** Keskeytetty haku kirjataan aikakatkaisuksi (rivi 3704), ei verkkovirheeksi.
- **Ensikäynnistys ilman verkkoa tai lupia:** opastus ei jää odottamaan karttaa (8 s raja, rivi 12638), paikannuksella on aikarajat (rivit 3434–3437), lupia ei kysytä käynnistyksessä, RevenueCat ei estä käyttöliittymää.
- **Puuttuva tai viallinen data:** jäsennykset ovat try/catchin sisällä; OVATION ja Kp puuttuvat -> "Ei dataa", ei NaN-arvoja.
- **Testit:** `npm test` 289/290 läpi (1 ohitettu, koska `node_modules` puuttui tarkastusympäristöstä), `check-i18n` kunnossa.

### Löydökset

**V1. Yksi 6 s viive lukitsee koko istunnon varaosoitteeseen, eikä R2:n tuoreutta valvota** – versioon 1.1 (palvelinpuolen valvonta suositeltava heti)
- Tiedosto: `index.html:3672`, `aurora-core.js` `dataPrimaryDown`, `.github/actions/publish-pages/r2-mirror.sh:19–20`.
- Kuvaus: `dataMirror.down` asetetaan myös aikakatkaisusta, ja se nollataan vain, jos varaosoite itse pettää. 6 s sisältää DNS:n ja TLS:n, joten heikossa verkossa raja ylittyy helposti. iPhonessa istunto voi kestää päiviä. R2-kopion virhe on vain varoitus lokissa, joten vanhentunut R2 ei näy missään. Ilmoitusraja (`NET_NOTICE`) lasketaan hakuhetkestä, ei datan iästä.
- Seuraus: jos R2-kopiointi on ollut rikki, varaosoitteeseen lukittunut käyttäjä näkee vanhan ennusteen ilman ilmoitusta. Vaatii kaksi samanaikaista vikaa.
- Korjaus: (a) heti, ilman käännöstä: valvonta-ajo, joka vertaa R2:n ja Pagesin metatiedostojen ajoa ja menee punaiseksi erosta (kuten hälytysajon vahti). (b) 1.1: `down` vanhenee noin 10 minuutissa tai asetetaan vasta verkkovirheestä, 5xx:stä tai kahdesta peräkkäisestä aikakatkaisusta.

**V2. Ei uutta yritystä, kun metatiedosto tulee 200-vastauksena mutta ei kelpaa** – versioon 1.1
- Tiedosto: `index.html:3836–3847` (`netRevalidate`).
- Kuvaus: vain `netFetchText` on sen try-lohkon sisällä, joka ajastaa uuden yrityksen. `JSON.parse` ja `apply` rivillä 3847 heittävät sen ohi.
- Seuraus: kirjautumissivun HTML (hotellin tai kahvilan verkko) tai katkennut JSON käynnistyksessä -> pilvet puuttuvat tunnin päivitykseen tai yli 30 min taustakäyntiin asti.
- Korjaus: jäsennys ja `apply` saman virhekäsittelyn sisään (`netFail(..., retryFn)`).

**V3. 27 vrk:n Kp-ennuste ja 7 vrk:n ruudut haetaan vain kerran istunnossa** – versioon 1.1
- Tiedosto: `index.html:11294–11306` (`loadKp27`, suora `fetch` ilman aikarajaa), `index.html:11241` (`week.tiles.set(key, null)`).
- Seuraus: yksi epäonnistunut haku -> päätöksen 100 varalähde ja 7 vrk:n yöt 4–7 ilman Kp:tä, tai myöhemmät yöt "Ei dataa", kunnes sovellus käynnistetään uudelleen.
- Korjaus: `fetchJSON`-kääre, tilan nollaus `netRecover`issa, epäonnistuneelle ruudulle uusi yritys 1–5 min päästä.

**V4. Pienet** – versioon 1.1
- Pahin odotusaika, kun molemmat palvelimet roikkuvat: 59–106 s virheilmoitukseen (`NET` 15 s × 3 yritystä palvelinta kohti). Kartta on käytettävissä sen ajan.
- Nyt-välilehden tulkintarivi jää tilaan "Ladataan…", jos pilvimeta puuttuu molemmista osoitteista (`index.html:10594`); lukukentät näyttävät oikein "Ei dataa".
- `kpBlockAt` voi käyttää kuluvalle jaksolle vanhaa mitattua Kp:tä ilman ikärajaa, jos reaaliaikainen Kp on vanha.
- `r2-mirror.sh`: `aws s3 cp` ilman aikarajaa (roikkuva kopiointi kaataa julkaisujobin 15 min rajaan Pages-julkaisun jälkeen); metatiedostot kopioidaan ennen askeleita (osittainen virhe -> uusi meta ja vanhoja askeleita, jotka sovellus hylkää).

## 3. Ostoketju

Tarkistettu ja kunnossa:

- **Prota ei saa ilman ostoa.** Kauppaversiossa `DEV_BUILD` on epätosi, `rv-pro-test` luetaan vain Dev-versiossa (`index.html:2660`), testikaupan avain on tyhjä (`RC_KEYS.test`, rivi 2673).
- **Lukitusta ei ole ilman ostomahdollisuutta.** Maksumuuri on päällä vain, kun avain ja lisäosa ovat käännöksessä (rivit 2683–2687). Hintojen haun virheelle on ilmoitus ja Yritä uudelleen -nappi sekä ostoikkunassa että Pro-näkymässä.
- **Palauta ostot** on näkyvissä kaikissa tiloissa (`#proSheetRestore` rivi 1811, `#psRestore` 1821, `#pvRestore` 1662).
- **Osto, peruutus, odottava osto, virheet:** käsitelty, tekstit viidellä kielellä. Tuplanapautus estetty (`RC.busy`).
- **Passi ja tilaus päällekkäin:** myöhempi päättyminen ratkaisee, testattu (`tests/features.test.mjs` 25/25).
- **Pron päättyessä:** malli, tasot ja tuulikorkeus palautuvat ilmaistasolle, hälytysaiheet perutaan, tallennetut paikat säilyvät (lisäys estyy).
- **Applen 3.1.2:** tuotteen nimi, kesto, kaupan hinta, uusiutumisehdot sekä toimivat ehto- ja tietosuojalinkit ostoikkunassa viidellä kielellä. Ei kiinteitä hintoja, ei ulkoisia maksulinkkejä, alustakohtaiset tekstit (`pro.buy.renew.ios/.android`).

### Löydökset

**K4. Androidilla osto voimassa olevan passin aikana on testaamatta** – korjattava (testattava) ennen julkaisua
- Tiedosto: `index.html:5629` (`purchasePackage` ilman `googleProductChangeInfo`a), `index.html:5839–5845` (Pro-näkymä tarjoaa passin ja tilaukset passin aikana), `index.html:5636`.
- Kuvaus: Playssa kaikki kolme tuotetta ovat saman tilauksen `pro` peruspaketteja. Toisen peruspaketin tai uuden passin osto voimassa olevan aikana vaatii yleensä vanhan oston tiedot ja vaihtotavan. Ilman niitä Play voi vastata "omistat jo tämän". Silloin sovellus ajaa palautuksen ja näyttää "Ostot palautettu", vaikka mitään ei ostettu. ARCHITECTURE.md:n puhelintesti 27.11. kattaa Androidilla vain ensimmäisen oston ja päättymisen.
- Korjaus: testaa Playn sisäisessä testissä passi -> uusi passi ja passi -> 6 kk. Jos epäonnistuu: välitä `googleProductChangeInfo`, tai piilota tuotteet Androidilla passin ajaksi (päätös 95 lupaa "Osta lisää päiviä", joten tämä olisi päätösmuutos).

**K5. Applen tarkastuksessa tuotteiden pitää tulla hiekkalaatikosta** – tarkistettava ennen lähetystä (ei koodivika)
- Kuvaus: jos tarkastajan ympäristö ei palauta tuotteita, ostoikkunassa lukee "Hintoja ei saatu kaupasta. Tarkista yhteys…" ja Apple hylkää kohdalla 2.1. Näin käy, jos kolmea tuotetta ei ole liitetty version lähetykseen, passi ei ole tilassa Ready to Submit tai Paid Apps -sopimus ei ole aktiivinen. Päätöksen 92 mukaan tarkastuskuvat puuttuivat 25.11.
- Korjaus: varmista App Store Connectissa, että kaikki kolme tuotetta lähtevät build 74:n (tai 75:n) mukana. Kirjoita tarkastajan muistiinpanoihin, että 7 päivän tuote on uusiutumaton tilaus ja palautuu Palauta ostot -napilla ilman tiliä.

**V5. Uusiutuva tilaus putoaa hetkeksi ilmaistasolle jokaisen jakson vaihteessa** – versioon 1.1, viimeistään ennen ensimmäisiä uusiutumisia (toukokuu 2027)
- Tiedosto: `index.html:5907–5918` (`proCheck` ennen `proRefreshCi`a), `5920–5935` (`proStateChanged`), `10447` (`saveCloudModel`).
- Kuvaus: kun sovellus palaa etualalle tallennetun päättymisajan jälkeen, `proCheck()` ajaa koko alasajoketjun ennen kuin RevenueCatilta on haettu uusi tila. Noin sekunnin päästä Pro palaa, mutta valittu Pro-malli on jo korvattu ECMWF:llä tallennuksessa, eikä taso tai tuulikorkeus palaudu. Hälytysaiheet perutaan ja tilataan uudelleen. Ilman verkkoa maksava tilaaja jää ilmaistasolle ja ilman hälytyksiä, kunnes yhteys palaa. Kylmäkäynnistys toimii oikein.
- Korjaus: jos oikeuden lähde ei ole passi, hae ensin tuore tila ja pudota vasta sen perusteella; verkkovirheessä pidä Pro 24–72 h. Alasajo ei saa tallentaa mallia.

**V6. Pienet** – versioon 1.1
- `index.html:5636`: `return proRestore(msgId)` ilman `await`ia -> napit vapautuvat palautuksen ajaksi.
- `index.html:5918`: `if(RC.known) proRefreshCi()` -> jos ensimmäinen haku epäonnistui (käynnistys ilman verkkoa), etualalle paluu ei hae tilaa eikä hälytysaiheita synkronoida ennen kuin SDK:n oma kuuntelija laukeaa. Korjaus: ehto `RC.plugin`.
- Välimuistissa (`rv-pro-ent`) ei ole palvelimen aikaa: ilman verkkoa kellon siirto taaksepäin pitää vanhentuneen oikeuden voimassa, kunnes RevenueCat vastaa. Hyväksyttävä.
- Hintavirheen teksti syyttää yhteyttä myös silloin, kun tarjous on tyhjä.

## 4. Hälytykset

Tarkistettu ja kunnossa:

- **Lupa** kysytään vain Hälytykset-kytkimestä, Pro-tarkistuksen ja selitysikkunan jälkeen (`index.html:9594–9606`), ei käynnistyksessä.
- **Ei hälytyksiä ilman Prota:** `alertsWanted()` palauttaa tyhjän ilman oikeutta (rivi 9481), ja aiheita ei muuteta ennen RevenueCatin vastausta (rivi 9518).
- **Aiheet:** erotuslogiikka oikein; kielen, herkkyyden, paikan ja oman ruudun muutos synkronoi; alueen ulkopuoliset paikat ohitetaan; enintään 306 aihetta (raja 2 000).
- **Kielet:** `alert-texts.js` ja `ALERT_CELL.langs` sisältävät fi/en/zh/es/fr, palvelin lähettää kaikkiin viiteen. "(testi)"-teksti on vain testiskriptissä.
- **Napautus:** kylmäkäynnistys molemmilla alustoilla, datan tarkistukset kunnossa.
- **Testit:** kuusi hälytystestitiedostoa 77/77 läpi.
- **Käännösten 74 ja 49 lokit (tarkistettu itse):** Firebase-asetukset olivat mukana molemmissa (`BUNDLE_ID fi.suni.auroraweather`).

### Löydökset

**K6. Kauppakäännöksen 74 ilmoituksia ei ole todennettu** – tarkistettava ennen lähetystä
- Tiedosto: `ios/App/App/App.entitlements` (`aps-environment` = `development`), `.github/workflows/ios-testflight.yml:146–176`.
- Kuvaus: työnkulku luottaa siihen, että vienti vaihtaa arvon tuotantoon. Viennin jälkeinen tarkistus ajetaan vain, kun `.ipa` jää levylle; suoralla lähetyksellä sitä ei jää, eikä käännöksen 74 lokissa ole riviä "Ilmoitusoikeus (aps-environment)". Tarkistus myös varoittaa vain puuttuvasta arvosta, ei arvosta `development`. Xcode vaihtaa arvon yleensä oikein, ja Dev-käännökset samalla työnkululla ovat saaneet hälytyksiä, mutta itse kauppabinääriä ei ole todennettu.
- Korjaus: lähetä `fcm-testi.yml`-viesti puhelimeen, jossa on TestFlight-käännös 74 tuotantotunnisteella, ja varmista, että ilmoitus tulee ja paikan nimi näkyy. Työnkulkuun myöhemmin: epäonnistu, jos arvo ei ole `production` tai Firebase-salaisuus puuttuu kauppakäännöksessä (nyt vain `::notice`, rivit 75 ja 79).

**V7. Uuteen puhelimeen palautettu sovellus luulee olevansa tilattu, eikä tilaa aiheita uudelleen** – versioon 1.1, ensimmäisten joukossa
- Tiedosto: `index.html:9522–9523` (`alertsSync`), `9458–9460` (`rv-alert-topics` Preferencesistä), `android/app/src/main/AndroidManifest.xml:5` (`allowBackup="true"`).
- Kuvaus: tilattujen aiheiden lista palautuu varmuuskopiosta (iCloud, Androidin automaattinen varmuuskopio, myös uudelleenasennuksessa), mutta FCM-tilaukset kuuluvat Firebase-asennukseen, joka on uusi. Erotus on tyhjä, joten mitään ei tilata. Maksava käyttäjä ei saa hälytyksiä eikä näe virhettä. Lisäksi kytkin palautuu päälle, vaikka ilmoituslupaa ei uudessa laitteessa ole; yhteenveto varoittaa vain tilasta "estetty".
- Korjaus: tallenna FCM-tunnuksen tiiviste aihelistan viereen ja tilaa kaikki uudelleen, jos tunnus on vaihtunut. Näytä varoitusrivi, kun hälytykset ovat päällä ilman lupaa.

**V8. Hälytykset jatkuvat Pron päätyttyä, kunnes sovellus avataan** – versioon 1.1 (tiedossa oleva rakenteen seuraus)
- Tiedosto: `index.html:5935`, `android/.../AlertMessagingService.java`, `ios/App/NotificationService/`.
- Kuvaus: tilaus perutaan vain JS:stä. Natiivipuoli ei tarkista oikeutta, eikä palvelin tunne laitteita (päätös 29). Ilmoituksen napautus avaa sovelluksen ja peruu aiheet, joten vuoto on tyypillisesti 1–2 hälytystä. 7 päivän passi on altistunein.
- Korjaus (Android): tallenna päättymisaika ja uusiutumistieto Preferencesiin ja jätä ilmoitus näyttämättä, jos oikeus on päättynyt eikä uusiudu. iOS:llä laajennus ei voi estää ilmoitusta; hyväksy tai poista paikan nimi otsikosta.

**V9. Pienet** – versioon 1.1
- `alertsSync`-ketjulla ei ole aikarajaa; jos Androidin `subscribeToTopic` jää odottamaan ilman verkkoa, tila "päivitetään" voi jäädä päälle (epäilty, vaatii laitteen).
- Vanhat toimitetut ilmoitukset tulevat raportin sivuiksi ilman ikärajaa, ja sivulla näkyy vain kellonaika ilman päivää (`aurora-core.js:1287`, `index.html:9986`).
- `alerts.denied` ja `alerts.permText` puhuvat "Aurora"-sovelluksesta, ei "Aurora Atlas" (`i18n.js:204`, `207`, `820`, `823` ja muut kielet).
- `features.js:70–71`: `alerts` ja `alertThresholds` tilassa `fieldtest`; ei vaikutusta toimintaan.
- `scripts/alert-fcm.mjs`: kommentit "3 kieltä" ja turha `PALAUTE_AVAIN_FCM`-varoitus joka ajossa.

## 5. Kauppaversion puhtaus ja julkaisutyönkulut

Tarkistettu ja kunnossa:

- **Kehitysnäkymiin ei pääse kauppaversiossa.** `DEV_LOADER`, `DEV_BUILD`, `DEV_TOOLS`, `PRO_TEST_UI` ja `DEV_UI` ovat kaikki epätosia (`index.html:2640–2654`, `5948`). Versionumeron viisi napautusta ei tee mitään (`6008`). Kehittäjä-näkymän ainoa sisäänkäynti on piilossa (`5951–5959`).
- **Paketin sisältö:** 24 tiedostoa, juurielementissä vain `data-native` ja `data-data-base`. Ei latainta, testejä, dokumentteja eikä `data/`-kansiota.
- **Nimet:** ei vanhoja nimiä näkyvissä teksteissä; natiivinimet "Aurora Atlas" kaikilla kielillä.
- **Lokitus:** JS ei tulosta koordinaatteja, FCM-tunnusta, RevenueCat-tunnusta eikä aiheita. Swiftissä ei lokitusta, Androidissa yksi virheloki ilman sisältöä. WebView-debuggaus ei ole päällä.
- **Salaisuudet:** ei salaisia avaimia repossa. Julkaisun allekirjoitus käyttää vain salaisuuksia eikä koskaan Dev-avainta.
- **Käännökset 74 ja 49 (lokeista):** versio 1.0 molemmissa, ei `APP_DEV`- eikä `APP_TEST_BUILD`-lippua, Androidin osoite `fi.suni.auroraweather` asetettu, AAB:ssä ei AD_ID-lupaa, AAB allekirjoitettu latausavaimella, iOS-lähetys onnistui.
- **Android:** targetSdk 36, minSdk 24, ei taustasijaintia. **iOS:** vain iPhone, vähimmäisversio 15.0, `ITSAppUsesNonExemptEncryption` = false.

### Löydökset

**K3. Google Playn julkaisutiedoissa on sisäinen commit-teksti** – korjattava ennen tuotantoon siirtoa
- Tiedosto: `.github/workflows/android-aab.yml:165–173`.
- Kuvaus: julkaisutiedot (fi-FI) otetaan viimeisen commitin otsikosta. Käännöksen 49 lokissa: `Julkaisutiedot (fi-FI): ARCHITECTURE: päätös 105, poikkeus päätökselle 106`. Teksti kulkee mukana, jos sisäisen testin julkaisu ylennetään tuotantoon muokkaamatta.
- Korjaus: muokkaa julkaisutiedot Play Consolessa ennen ylennystä. Työnkulkuun myöhemmin kiinteä tiedosto tai ei julkaisutietoja.

**V10. Versio 1.0 on käsin kirjoitetun syötteen varassa** – versioon 1.1 (työnkulku)
- Tiedosto: `ios-testflight.yml:17–20, 81`, `android-aab.yml:10–13, 91`.
- Kuvaus: tyhjä syöte antaisi versioksi 1.449, ja Androidilla käännös ladattaisiin silti Playhin. Käännökset 74 ja 49 tehtiin oikein arvolla 1.0.
- Korjaus: oletusarvo tiedostosta (esim. `STORE_VERSION`) kauppakäännöksille.

**V11. Pienet** – versioon 1.1
- `?debug`, `?debug=44`, `?paletti`, `?griddebug`, `?kaista` ja `?intro` ovat yhä paketissa pelkän osoiteparametrin takana (`index.html:12944`, `13069`, `13258`, `12804`, `8181`, `2657`, `12633`). Tapaa syöttää parametria ei löytynyt (ei URL-skeemaa, ei intent-suodattimia, ei `server.url`ia), joten ne eivät ole käyttäjän ulottuvilla. Kauppajulkaisun tarkistuslista vaatii poiston tai pysyvän piilotuksen: lisää ehtoihin `DEV_TOOLS &&`.
- Sovelluksessa näkyy "v1.449", kaupassa 1.0 (`index.html:2901`, `10563`). Päätä, kumpi näytetään.
- Allekirjoitettu AAB ja tuotantotunnisteen debug-APK ovat julkisen repon artefakteina 3 vrk (`android-aab.yml:137–150`). Harkitse debug-APK:n poistoa kauppa-ajosta.
- `MainActivity` välittää minkä tahansa käynnistysintentin, jossa on `google.message_id` (`MainActivity.java:21–24`); toinen sovellus voisi avata raportin omalla datalla. Datan tarkistukset ovat kunnossa, riski pieni.
- Kuollutta koodia: `APP_TEST_BUILD` (`build-app.mjs:25, 53–55`), `ic_launcher_dev*` kauppa-AAB:ssä.
- Android 16 ohittaa pystylukituksen isoilla näytöillä (targetSdk 36); taulutietokoneet ja taittuvat voivat kääntyä.

## 6. Tietosuoja

Kauppaversion kaikki ulosmenevät yhteydet käytiin läpi. Analytiikkaa ei ole. EUMETView, unpkg/jsdelivr, Esri, Google Fonts ja palaute-Worker eivät ole kauppaversion ulottuvilla. Tarkka sijainti pysyy laitteessa; ulos lähtee vain hälytysruutu (0,5° × 1°) FCM-aiheena. `PrivacyInfo.xcprivacy` vastaa päätöksen 99 App Privacy -vastauksia. Kauppalomakkeiden ilmoitukset ovat puolustettavissa.

### Löydökset

**K2. Tietosuojaseloste ei mainitse varajakelua eikä karttapalojen paljastamaa aluetta** – korjattava ennen julkaisua (verkkosivu, ei käännöstä)
- Tiedosto: `docs/oikeudelliset/TIETOSUOJASELOSTE.fi.md`, `PRIVACY.en.md` (kohdat 3 ja 4), `aurora-core.js:1361`, `index.html:11235`.
- Kuvaus:
  1. Seloste on päivätty 26.11., päätös 106 tehtiin 30.11. Cloudflaren rivi kattaa vain Workerit; R2-säilöä `data.suniapps.com` ei mainita kummassakaan kielessä.
  2. Seloste sanoo, ettei sovellus lähetä sijaintia tai koordinaatteja millekään palvelimelle. Karttapalojen haku (OpenFreeMap, AWS) paljastaa katsotun alueen, ja 7 vrk:n ruututiedosto `e7d-<r>-<c>.json` paljastaa 2,5°:n ruudun GitHubille tai Cloudflarelle. Tämä ei ole kauppojen tarkoittamaa keräämistä, mutta ehdoton lause on liian vahva.
  3. Virheraportin siistintä poistaa vain luvut, joissa on vähintään kolme desimaalia (`aurora-core.js:1334`, sama `workers/virheet/src/virhe.js`); seloste sanoo "desimaaliluvut (esim. koordinaatit) poistetaan".
- Korjaus: lisää R2-maininta ja lause "karttapalat ja alueelliset ennustetiedostot haetaan katsomaltasi alueelta, joten palvelu voi päätellä likimääräisen alueen pyynnöstä ja IP-osoitteesta"; täsmennä siistinnän kuvaus tai (1.1) muuta kaava muotoon `\d+[.,]\d+`. Päivitä voimaantulopäivä.

**K7 (tarkistettava). "IP-osoitetta ei tallenneta" ja Workerien lokit** – tarkistettava ennen julkaisua
- Tiedosto: `workers/virheet/wrangler.toml:14–15`, `workers/satelliitti/wrangler.toml:26–27` (`[observability] enabled = true`).
- Kuvaus: Cloudflaren Workers Logs voi tallentaa kutsujen metatiedot, myös IP-osoitteen, muutamaksi päiväksi. Se olisi ristiriidassa selosteen kanssa. Ei todennettu: riippuu Cloudflaren asetuksista.
- Korjaus: tarkista Cloudflaren hallinnasta, näkyykö lokeissa IP. Jos näkyy: kytke lokit pois näistä kahdesta Workerista (uusi `wrangler deploy`, ei sovelluskäännöstä) tai muuta selosteen sanamuoto.

**V12. Pienet** – versioon 1.1
- IP-tiiviste on suolaamaton SHA-256 (`workers/virheet/src/index.js:22`), säilytys 2 vrk. Korjaus: HMAC Workerin salaisuudella.
- RevenueCatin iOS-SDK lähettänee laitteen valmistajakohtaisen tunnisteen (IDFV); selosteessa vain satunnainen tunnus. Ei todennettu (SDK ei ollut tarkastusympäristössä).
- "Ei linkitetty" likimääräiselle sijainnille ja laitetunnukselle on heikoin kohta: Googlella aihe tallentuu FCM-tunnusta vasten. "Linkitetty" olisi varovaisempi valinta.
- FCM-tunnus luodaan kaikille asennuksille, myös ilmaiskäyttäjille (automaattinen käynnistys). Ilmoitettu lomakkeissa.
- Play-lomakkeessa kaatumislokien tarkoitus "Analytiikka", selosteessa "ei analytiikkaa".
- Dev-kyselyn vastaukset ovat yhä `aurora-palaute`-KV:ssä (päätös 73: poisto erillisellä päätöksellä).

## 7. Applen ja Googlen tarkastuksen kompastuskivet

Tarkistettu ja kunnossa:

- **Lupatekstit:** iOS:ssä vain sijainti käytön aikana, teksti viidellä kielellä, kertoo mitä ja miksi. Ei tarpeettomia lupa-avaimia. Android: vain verkko ja sijainti, ei AD_ID:tä.
- **Etäkoodi (2.5.2):** kauppaversio lataa kaiken JS:n paketista; ainoa etäskripti on YouTuben soitinrajapinta.
- **Kolmannen osapuolen sisältö:** kauppaversiossa näkyvät still-kamerat ovat `isle-royale` (public domain) ja `kiruna-irf` (CC BY 4.0, maininta mukana); muut ovat `devOnly`. YouTube vain virallisella upotuksella. Lähdemaininnat Tietoja-näkymässä.
- **Ei tilejä** -> tilin poisto ei koske. Vientirajoituskysymys vastattu Info.plistissä.

### Löydökset

**K1. iPhonen sijaintivirheilmoituksessa lukee "Android"** – korjattava ennen julkaisua (ainoa, joka vaatii uuden käännöksen)
- Tiedosto: `i18n.js:380, 996, 1612, 2228, 2844` (`locate.err1`), käyttö `index.html:3440` (`locateText`).
- Kuvaus: teksti "Sijaintilupa on estetty. iPhone: Asetukset → … Android: Asetukset → Sovellukset → …" näytetään samana molemmilla alustoilla. Applen ohje 2.3.10 kieltää muiden mobiilialustojen nimet sovelluksessa. Tarkastajat kieltävät usein sijaintiluvan kokeeksi, joten teksti tulee todennäköisesti näkyviin.
- Korjaus: kaksi avainta (`locate.err1.ios` / `.android`) ja valinta alustan mukaan, kuten `pro.buy.renew.ios/.android`. Viisi kieltä. Päätös 105 sallii tarkastuksen vaatimat muutokset.

**V13. Ehdot ja tietosuojaseloste löytyvät vain ostopolulta, eikä sovelluksessa ole tukiyhteystietoa** – versioon 1.1 (jos K1:n takia tehdään uusi käännös, kannattaa lisätä samalla)
- Tiedosto: `index.html:1663–1664` (Pro-näkymä), `1822–1823` (ostoikkuna), Tietoja-näkymä `1631–1641`.
- Kuvaus: ilmaiskäyttäjä pääsee linkkeihin polkua ☰ → Asetukset → Aurora Atlas Pro → ostoikkuna. Applen 5.1.1(i) vaatii tietosuojalinkin "helposti saataville"; nykyinen täyttää vaatimuksen niukasti. `support@`-osoitetta ei ole sovelluksessa.
- Korjaus: rivit Tietosuojaseloste, Käyttöehdot ja Tuki Tietoja ja lähteet -näkymään.

**V14. Pienet** – versioon 1.1 tai harkittavaksi
- `about.eumetsat` sisältää kiinteän vuoden "2026" (vaihtuu kuukauden päästä; EUMETSATin maininnan sanamuoto on sovittu, joten tarkista heiltä hyväksytty muoto).
- zh-Hans-kauppasivu Manner-Kiinan kaupassa: YouTube ja FCM eivät toimi siellä. Harkitse alueen rajaamista pois.
- Apple tarkastaa iPhone-sovelluksen myös iPadin yhteensopivuustilassa: tee pikainen asettelutarkistus.
- Androidin `FileProvider` (`external-path path="."`) on käyttämätön mallipohjan jäänne.

## 8. Keveysvaiheet 2–4, mallien hakuajat ja YouTube-kamerat

Tarkistettu ja kunnossa:

- **PNG-purku Workerissa:** sovelluksessa ei ole CSP:tä, joka estäisi Blob-Workerin (MapLibre käyttää samaa tapaa). Luontivirhe ja skriptivirhe palaavat pääsäikeeseen. Tulokset on sidottu pyynnön tunnukseen, joten nopea aikajanan veto ei voi viedä tulosta väärään askeleeseen. Jono on rajattu (enintään 31).
- **Tavumuoto:** yhtään lukijaa, joka ohittaisi hakutaulun, ei löytynyt (kartan tekstuuri, lippu, kaaviot, tuuli, hälytysajon `cellCloudPct`). Testit `field-bytes` ja `aurora-core` 37/37.
- **Muistiraja:** häätö ei voi poistaa näytettävää askelta niin, että syntyisi virhe; häädetty askel haetaan välimuistista ja varalla verkosta. Mallin vaihto vapauttaa vanhat askeleet.
- **Paluu taustalta:** verkon elvytys, Pro-tila, kameran ajastin ja video, hälytykset, tuulen käynnistys ilman aikahyppyä, mallin päivitys yli 30 min jälkeen ja OVATION. Ajastimet on pysäytetty taustalla, joten paluussa ei tule ryöppyä.
- **Tuulen tauko:** kaikki sulkemistavat palauttavat animaation; pysyvää taukoa ei löytynyt.
- **OVATION-kuva ja aikajana ilman tasojärjestystä:** ei löydöksiä.
- **YouTube:** virheen 153 varakeino ajetaan kerran (ei silmukkaa), myöhästynyt soitinvastaus on suojattu, taustalle siirtyminen poistaa soittimen, ruudukossa vain pikkukuvat.
- **Mallien hakuajat (86):** ajastimen testit läpi; ei löydöksiä.

### Löydökset

**V15. iPhonen natiivi YouTube-näkymä voi jäädä kellumaan, jos WebView ladataan uudelleen** – versioon 1.1, ensimmäisten joukossa
- Tiedosto: `index.html:7275–7287` (`ytNativeStop`, ainoa `hide`-kutsu, ehto `if(!ytN.on) return`), `ios/App/App/YouTubePlayerPlugin.swift:139, 181, 208–212`.
- Kuvaus: JS-tila katoaa uudelleenlatauksessa, mutta natiivi soitinnäkymä säilyy WebViewn päällä. Kauppaversiossa uudelleenlataus tapahtuu, kun iOS tappaa WebViewn sisältöprosessin muistin loppuessa. Kartta ja video yhtä aikaa on juuri muistin huippukohta vanhalla iPhonella.
- Seuraus: video jää kellumaan kartan tai ikkunoiden päälle vanhan kortin kohdalle; poistuu vain avaamalla ja sulkemalla kamerakortin.
- Korjaus: JS-käynnistyksessä kerran `ytNative.hide()`; Swiftissä soittimen purku, kun sillan WebView aloittaa uuden latauksen.

**V16. Workerin purulla ei ole aikarajaa** – versioon 1.1
- Tiedosto: `index.html:4516–4531` (`pngWorkerDecode`).
- Kuvaus: jos Worker kuolee hiljaa tai ei vastaa, lupaus ei koskaan ratkea, askel jää odottamaan (`g.pending`) ja seuraavat purut jonoon. Kartta näyttää lähintä ladattua askelta, kunnes malli vaihdetaan tai tunnin päivitys luo hilan uudelleen. Epätodennäköinen: muistin loppuminen tappaa yleensä koko prosessin.
- Korjaus: 10–15 s aikaraja pyyntöä kohti (merkitse rikkinäiseksi, lopeta Worker, hylkää odottajat -> pääsäikeen purku) ja `onmessageerror`.

**V17. iOS 15.0–16.3: varapolku kadottaa IL (editoitu) -mallin "ei dataa" -arvon** – versioon 1.1
- Tiedosto: `index.html:4498` ("canvas: ei missing"), `4505`, `aurora-core.js:228`.
- Kuvaus: `DecompressionStream` vaatii iOS 16.4:n. iPhone 6s, 7 ja SE (1. sukupolvi) jäävät iOS 15:een ja käyttävät aina canvas-polkua, jossa arvo 255 (ei dataa) rajataan 100 %:ksi.
- Seuraus: näillä puhelimilla IL-mallin datattomissa kulmissa pilvisyys näkyy 100 %:na eikä "Ei dataa". Oli olemassa jo ennen vaihetta 4.
- Korjaus: välitä `missing` canvas-polulle kohinaa sietävällä rajalla (esim. arvo ≥ 250).

**V18. Muistiraja on käytännössä toimeton; säästö tulee tavumuodosta** – versioon 1.1 (tiedoksi)
- Tiedosto: `index.html:4399–4406` (`STEP_MEM`, raja 26 hilaa kohti, kiinnitetyt eivät laske).
- Kuvaus: malleilla on enintään 31 askelta ja talviyönä 14–20 on kiinnitetty, joten pilvihila ei käytännössä koskaan häädä. Pahin tapaus (Pro, HARMONIE tai ICON-EU, koko aikajana, kerrokset ja tuuli) on laskennallisesti noin 42 Mt taulukoita; ennen vaihetta 4 noin nelinkertainen. Kasvulla on kova katto (askelten määrä), joten rajaton kasvu ei ole mahdollinen.
- Liittyy kohtaan P1 (luku 9): jos iPhonen Cache API ei tallenna `capacitor://`-avaimia, mikään ei vapaudu (noin 58 Mt) eikä dataa tallennu välimuistiin.

**V19. Pienet** – versioon 1.1
- Kameravideo jatkaa toistoa, kun kortin päälle avataan infoikkuna, tasovalikko tai hälytysraportti (Android: iframe purkaa videota; iOS: näkymä vain piilotetaan, `YouTubePlayerPlugin.swift:199–202`). Akku ja lämpö vanhalla laitteella.
- iOS: `warm()` pitää ylimääräisen WKWebViewn elossa aina, kun kamerataso on päällä, ja avaa yhteyden Googleen enintään 8 s välein kosketuksesta (`index.html:7132–7143`, `7337`).
- `scripts/android-hostname.mjs` ohittaa hiljaa, jos generoitu asetustiedosto puuttuu; kauppakäännökseen tarkistus, että osoite on asetettu (käännöksessä 49 se oli).
- Kadonneelle WebGL-kontekstille ei ole vahtia, jos palautusta ei koskaan tule (`index.html:3404`, `GL_CTX.lostAt` ei lueta).

## 9. Tarkistettava oikealla puhelimella

**Ennen lähetystä:**

| # | Testi | Liittyy |
|---|---|---|
| P1 | iPhone: tallentuuko data välimuistiin? Safari Web Inspectorissa `caches.open('rv-data-v1').then(c => c.keys())`: onko listassa `data/`-avaimia, ja näkyykö konsolissa "Välimuistiin tallennus epäonnistui". WebKit voi hylätä `capacitor://`-avaimet (`index.html:3610`, `3624–3640`). | V18, luku 2 |
| P2 | iPhone, TestFlight 74: `fcm-testi.yml`-viesti tulee perille, paikan nimi otsikossa, napautus avaa raportin kylmäkäynnistyksestä. | K6 |
| P3 | Android, Playn sisäinen testi: passi voimassa -> osta uusi passi; passi voimassa -> osta 6 kk. | K4 |
| P4 | iPhone: kiellä sijainti ja paina Oma sijainti (näet K1:n tekstin); kiellä ilmoitukset ja kytke hälytykset. | K1 |
| P5 | Molemmat: osto, peruutus, Palauta ostot ilman ostoja, ehto- ja tietosuojalinkit aukeavat selaimeen. | luku 3 |

**Vanhalla, hitaalla laitteella (pyydetty erikseen):**

| # | Testi |
|---|---|
| P6 | Xperia XZ2 Compact: HARMONIE, pilvet ja tuuli päällä, vedä koko aikajana nopeasti kolme kertaa, vaihda Ala-, Keski-, Yläpilvet, Sumu, Pilvet ja toista. Jääkö jokin askel tulematta tai latausmerkki päälle? |
| P7 | Sama laite: kamerakortti auki, päälle täysi infoikkuna ja tasovalikko. Lämpö ja nykiminen. |
| P8 | Molemmat: tausta 10 min ja yli 30 min, paluu. Kartta ei ole musta, pilvet ja tuuli palaavat, "Nyt"-aika oikein, video käynnistyy uudelleen. |
| P9 | Vanha iPhone (iOS 15, jos saatavilla): pilvet piirtyvät ilman reikiä; IL (editoitu) -mallin reuna-alueella "Ei dataa". |
| P10 | Vanha iPhone: kamerakortti ja video auki, avaa useita raskaita sovelluksia ja palaa. Jääkö video kellumaan (V15)? Tuleeko valkoinen ruutu? |
| P11 | Molemmat: lentokonetila käynnistyksessä, sitten verkko päälle. Palaavatko 7 vrk, Kp ja Pro-tila ilman uudelleenkäynnistystä (V3, V6)? |

## 10. Mitä ei voitu todentaa

- Ladatut binäärit itse: viedyn iOS-sovelluksen `aps-environment`, Androidin yhdistetty lupaluettelo (AD_ID tarkistettu lokista).
- SDK:iden sisäinen toiminta (RevenueCatin otsakkeet, Firebasen manifestit): `node_modules` ei ollut tarkastusympäristössä.
- suniapps.comin julkaistut sivut (verrattu vain repon tekstejä) sekä App Store Connectin ja Play Consolen todelliset asetukset.
- Cloudflaren lokien sisältö (K7) ja R2:n vastausotsakkeet 404-tilanteessa.
- Lisenssitesti ohitettiin samasta syystä; varmista, että se on vihreä CI:ssä.

## 11. Suositus

**Estäviä vikoja ei ole.** Ostoketju, hälytysten Pro-rajaus, kauppaversion puhtaus ja varajakelun eheys ovat kunnossa.

**Ennen tarkastukseen lähettämistä:**

| # | Toimi | Vaatii |
|---|---|---|
| K1 | `locate.err1` alustakohtaiseksi | uusi käännös (iOS 75) |
| K2 | Tietosuojaseloste: R2, karttapalojen alue, siistinnän kuvaus | suniapps-site |
| K3 | Playn julkaisutiedot käsin ennen tuotantoon ylennystä | Play Console |
| K4 | Android: osto passin aikana | puhelintesti |
| K5 | Kolme tuotetta mukana App Store -lähetyksessä, tarkastajan muistiinpanot | App Store Connect |
| K6 | TestFlight-käännöksen ilmoitukset | puhelintesti |
| K7 | Workerien lokit ja "IP:tä ei tallenneta" | Cloudflaren hallinta |

**Voiko 74 / 49 lähteä sellaisenaan?**

- **Android 49: kyllä**, kun K2–K4 ja K7 on hoidettu. K1 ei koske Googlen tarkastusta.
- **iOS 74: teknisesti kyllä, mutta en suosittele.** K1 on yhden tekstin korjaus, ja hylkäys maksaisi useita päiviä. Suosittelen käännöstä 75, johon otetaan K1 ja samalla halvimmat versioon 1.1 merkityt: V15 (YouTube-näkymän piilotus käynnistyksessä, yksi rivi), V7 (hälytysaiheiden uudelleentilaus tunnuksen vaihtuessa), V13 (linkit Tietoja-näkymään) ja V2 (uusi yritys viallisesta metasta). Jos P1 osoittaa, ettei iPhonen välimuisti toimi, sen korjaus samaan käännökseen. Mikään näistä ei muuta kauppakuvissa näkyvää näkymää paitsi V13 (Tietoja-näkymä ei ole kauppakuvissa).
- Jos tehdään iOS 75, samasta commitista kannattaa tehdä Android 50, jotta alustat pysyvät samassa koodissa.

**Versioon 1.1, tärkeysjärjestyksessä:** V5 (uusiutumisen hetkellinen alasajo, ennen toukokuuta 2027), V7, V15, V1, V2, V3, V16, V17, V8, muut.

ARCHITECTURE.md: päätökset, rakenne ja tietomalli eivät muuttuneet; nykytilaan lisätty rivi tästä raportista. Kaikki tämän tarkastuksen muutokset ovat dokumentaatiota (ei verkko- eikä natiivipuolen muutoksia).
