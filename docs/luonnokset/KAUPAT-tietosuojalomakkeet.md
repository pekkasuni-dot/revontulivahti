> **LUONNOS – ei voimassa.** Ehdotetut vastaukset App Store Connectin App Privacy- ja Google Play
> Consolen Data safety -lomakkeisiin. Päivitetty 2026-11-26 (päätös 94: nimi Aurora Atlas, Device or other IDs pakollinen, Privacy Policy URL, RevenueCatin DPA ja siirtoperuste). Perusta: `docs/oikeudelliset/TIETOSUOJASELOSTE.fi.md`.

# Kauppojen tietosuojalomakkeet – Aurora Atlas (`fi.suni.auroraweather`)

## Lähtötiedot (mitä laitteesta lähtee)

- **Tarkka sijainti** (`getCurrentPosition`, vain sovellus auki, ei `watchPosition`, ei
  taustasijaintia) käsitellään vain laitteessa.
- **Karkea alue** lähtee Googlelle, kun Pro-hälytys on päällä: laite tilaa FCM-aiheen, jonka
  nimessä on ruudun numero (0,5° × 1°, noin 55 × 45 km), kieli ja herkkyysluokka. Sama koskee
  omia paikkoja, joille hälytys on kytketty.
- **FCM-tunnus** (Firebase-asennuksen tunniste) ja APNs-tunnus: Firebase Messaging -kirjasto.
  Ei Firebase Analyticsia, Crashlyticsia eikä mainostunnistetta.
- **IP-osoite** näkyy kaikille datalähteille (GitHub Pages, Cloudflare, OpenFreeMap, AWS, NOAA,
  YouTube, kameroiden omistajat). Tekijä ei kokoa eikä käytä niitä.
- **Reittiohje**: koordinaatit annetaan käyttäjän valitsemalle karttasovellukselle vain
  napautuksesta (käyttäjän pyytämä siirto toiseen sovellukseen).
- **Ostot** (päätös 68, toteutettu 23.11.2026): RevenueCat-kirjasto (`@revenuecat/purchases-capacitor`)
  luo satunnaisen sovelluskäyttäjätunnisteen (`$RCAnonymousID`) ja lähettää RevenueCatille kaupan
  ostokuitin ja ostohistorian, kaupan maan, sovelluksen ja käyttöjärjestelmän version ja kielen. Ei
  mainostunnistetta: `collectDeviceIdentifiers()` ja attribuutio-/integraatiotunnisteet eivät ole käytössä.
  Oikeus tarkistetaan jokaisella käynnistyksellä -> tunniste lähtee kaikilta kauppaversion käyttäjiltä, ei
  vain ostajilta.
- **JS-virheilmoitukset** (päätös 84): virheteksti, pino, sovelluksen versio ja alusta omalle
  Cloudflare Workerille (`aurora-virheet`); ei laitetunnistetta eikä sijaintia, tekstit siistitään
  (osoitteiden kyselyosat, desimaaliluvut ja pitkät numerot pois). Säilytys 30 vrk koostettuna.
- **Ei** palautevastauksia, asennustunnistetta, analytiikkaa, yhteystietoja, käyttäjätiliä (päätös 73).

## 1. App Store Connect – App Privacy

**Do you or your third-party partners collect data from this app?** → **Yes, we collect data**
(perusteena FCM-aiheen karkea alue ja FCM-/laitetunnus; kun maksut käytössä, myös ostot).

**Tracking (Data Used to Track You)** → **No.** Tietoja ei yhdistetä muiden yritysten
sovellusten tai sivustojen tietoihin mainontaa varten, eikä niitä jaeta tietovälittäjille.
Ei IDFA:ta eikä App Tracking Transparency -kyselyä.

| Tietotyyppi (Applen kategoria) | Kerätäänkö | Käyttötarkoitus | Linkitetty käyttäjään | Seurantaan |
|---|---|---|---|---|
| Location > Precise Location | Ei | – (vain laitteessa) | – | – |
| Location > Coarse Location | **Kyllä** (vain kun hälytys päällä) | App Functionality | Ei | Ei |
| Identifiers > Device ID | **Kyllä** (FCM-tunnus) | App Functionality | Ei | Ei |
| Identifiers > User ID | **Kyllä** (RevenueCatin satunnainen tunniste, päätös 68) | App Functionality | **Kyllä** (ehdotus, ks. alla) | Ei |
| Purchases > Purchase History | **Kyllä** (päätös 68) | App Functionality | **Kyllä** (ehdotus) | Ei |
| Contact Info, Health & Fitness, Financial Info, Contacts, User Content, Browsing History, Search History, Sensitive Info, Other Data | Ei | – | – | – |
| Usage Data (Product Interaction, Advertising Data, Other Usage Data) | Ei | – | – | – |
| Diagnostics > Other Diagnostic Data (JS-virheteksti ja pino, päätös 84) | **Kyllä** | App Functionality | Ei | Ei |
| Diagnostics > Crash Data, Performance Data | Ei (natiivikaatumisia ei kerätä) | – | – | – |

**Perustelut:**
- *Coarse Location:* Applen määritelmän mukaan tieto on "kerätty", kun se lähtee laitteelta ja
  sinä tai kumppanisi (Google FCM) voi käyttää sitä pidempään kuin pyynnön palvelemiseen
  tarvitaan. Aiheen tilaus säilyy FCM:ssä niin kauan kuin hälytys on päällä, ja aiheen nimi
  kertoo noin 0,5° × 1° alueen -> karkea sijainti kerätään. Tarkkaa sijaintia ei lähetetä.
  "Ei linkitetty": aihe ei sisällä tiliä eikä nimeä. TARKISTA: Google pystyy teknisesti
  yhdistämään aiheen FCM-tunnukseen; Applen ohje "linkitetty = sidottu käyttäjän
  identiteettiin (tili, nimi, laite­tunnus)". Varovaisempi vaihtoehto on "Linked to You".
  Valitse sama kumpaankin riviin (Coarse Location ja Device ID) johdonmukaisesti.
- *Other Diagnostic Data:* ohjelmavirheen teksti ja pino (WebView-sovelluksen JavaScript-virhe, ei
  natiivi kaatumisraportti -> ei "Crash Data"). Ei linkitetty: ilmoituksessa ei ole tunnistetta, IP:tä ei
  tallenneta. Säilyy 30 vrk palvelimella -> "kerätty".
- *Device ID:* FCM-rekisteröintitunnus ja APNs-tunnus ovat laite-/asennuskohtaisia tunnisteita,
  joita Firebase tallentaa ilmoitusten toimitusta varten.
- *Ostot:* RevenueCatin oma ohje App Privacyyn: Purchases > Purchase History (App Functionality),
  ja jos käytetään omaa tai anonyymiä käyttäjätunnistetta, Identifiers > User ID.
  RevenueCat ohjeistaa usein merkitsemään nämä "linkitetyiksi", koska ostot sidotaan
  Apple-tilin kuittiin. Ehdotus 23.11.: **Linked to You** molemmille (varovaisempi; satunnainen tunniste on
  Applen määritelmän "assigned user ID"). Sovelluksen `PrivacyInfo.xcprivacy` on päivitetty samoin.
  RevenueCatin tietojenkäsittelysopimus (DPA) on osa sen vakioehtoja (ei erillistä hyväksyntää); siirto
  Yhdysvaltoihin EU:n vakiosopimuslausekkeilla (2021/914, moduuli 2), RevenueCat ei ole DPF-listalla (päätös 94).
- *IP-osoite:* palvelinlokeja ei koota eikä käytetä, joten niitä ei ilmoiteta erikseen
  (Applen ohje: ei tarvitse ilmoittaa, jos tietoa ei käytetä eikä säilytetä palvelun
  toimittamisen jälkeen). TARKISTA, jos Cloudflare- tai GitHub-lokeja aletaan käyttää.
- *Reittiohjeet:* siirto toiseen sovellukseen käyttäjän pyynnöstä, ei kerää tekijä eikä kumppani.
- *Optional disclosure* -poikkeus (harvoin kerätty, käyttäjän erikseen valitsema) ei sovi
  sijaintiin, koska tilaus on pysyvä -> ilmoitetaan.

**Privacy Policy URL:** https://suniapps.com/aurora/privacy/ (päätös 94; sama Play Consoleen)

## 2. Google Play Console – Data safety

### Yleiskysymykset

| Kysymys | Vastaus |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (kaikki yhteydet HTTPS/TLS; FCM TLS) |
| Do you provide a way for users to request that their data is deleted? | **Yes** – hälytysten kytkeminen pois peruu aiheet, sovelluksen poisto poistaa kaiken laitteesta; pyyntö sähköpostilla (selosteen kohta 1). TARKISTA: Play vaatii tilin luovissa sovelluksissa poistolinkin; tilejä ei ole, joten verkkolinkkiä ei vaadita |
| Has your app been independently validated (MASA)? | No |
| Families / Target audience | Kohderyhmä 13+ (Pekan päätös 22.11.2026), **ei** lapsille suunnattu -> ei Families-ohjelmaa |
| Account creation | Sovellus ei luo tilejä |

"Shared" = Play-määritelmän mukaan **ei** silloin, kun palveluntarjoaja (Google FCM, RevenueCat)
käsittelee tiedon tekijän puolesta, eikä silloin, kun käyttäjä itse siirtää tiedon toiseen
sovellukseen (reittiohje). Siksi kaikki rivit "Collected", ei "Shared".

| Tietotyyppi (Play-kategoria) | Kerätään / jaetaan | Valinnainen vai pakollinen | Tarkoitus | Ohimenevä (ephemeral) | Salattu siirrossa | Poistopyyntö mahdollinen |
|---|---|---|---|---|---|---|
| Location > Approximate location | Kerätään, ei jaeta | **Valinnainen** (vain kun hälytys kytketään päälle, Pro) | App functionality | **Ei** (tilaus säilyy, kunnes hälytys pois) | Kyllä | Kyllä (hälytys pois / sovelluksen poisto) |
| Location > Precise location | Ei kerätä (vain laitteessa) | – | – | – | – | – |
| Device or other IDs | Kerätään, ei jaeta (FCM-tunnus; RevenueCatin satunnainen tunniste, päätös 68) | **Pakollinen** (päätös 94): Firebase Messagingin automaattista käynnistystä ei ole kytketty pois, joten FCM-tunnus luodaan kaikille asennuksille, ja RevenueCatin anonyymi tunniste luodaan kaikille käynnistyksessä | App functionality | Ei | Kyllä | Kyllä (sovelluksen poisto raukeuttaa) |
| Financial info > Purchase history | Kerätään, ei jaeta (päätös 68) | Valinnainen (vain ostettaessa) | App functionality | Ei | Kyllä | Kyllä (tilausnumero osoitteeseen support@suniapps.com -> poisto RevenueCatin hallintapaneelista tai compliance@revenuecat.comin kautta; ostokuitit kaupan tilillä) |
| App info and performance > Crash logs (JS-virheteksti ja pino, päätös 84) | Kerätään, ei jaeta | **Pakollinen** (käyttäjä ei voi kytkeä pois) | App functionality | Ei (30 vrk) | Kyllä | Ei yksilöitävissä (ei tunnistetta); poistuu automaattisesti 30 vrk:ssa |
| App info and performance > Diagnostics, App activity | Ei kerätä | – | – | – | – | – |
| Personal info, Financial info (muut), Health, Messages, Photos/videos, Audio, Files, Calendar, Contacts, Web browsing | Ei kerätä | – | – | – | – | – |

**Perustelut ja huomiot:**
- *Approximate location:* Playn määritelmä = sijainti, joka on vähintään 3 km² tarkka tai
  karkeampi; aiheen ruutu (~2 500 km²) täyttää sen. Ei ohimenevä, koska FCM säilyttää
  tilauksen. Sovellus pyytää Androidilla `ACCESS_FINE_LOCATION`-luvan (paikannus), mutta
  laitteelta lähtee vain karkea alue -> Precise ei kerätä. TARKISTA, että manifestin luvat ja
  vastaus ovat linjassa (Play voi kysyä, miksi tarkka lupa).
- *Device or other IDs:* Googlen Firebase-ohjeen mukaan Firebase Cloud Messaging kerää
  Firebase installation ID:n / FCM-tunnuksen ("Device or other IDs", App functionality).
- *Purchase history:* RevenueCatin Data safety -ohje: Financial info > Purchase history ja
  Device or other IDs (App user ID), tarkoitus App functionality (ja mahdollisesti Analytics,
  jos RevenueCatin raportteja käytetään). Google Play Billingin omaa käsittelyä ei ilmoiteta.
- *Crash logs:* Playn määritelmä kattaa pinojäljet ("stack traces"); JS-virheilmoitus ilmoitetaan siksi
  tässä eikä Diagnostics-rivillä. TARKISTA konsolin ajantasainen jako ennen täyttöä.
- *Android Auto Backup* (`allowBackup="true"`) siirtää tiedot käyttäjän Google-tilille
  salattuna; Googlen ohjeen mukaan tätä ei ilmoiteta keruuna.

## 3. Tarkistettavaa ennen konsolien täyttöä (Pekka)

1. Tietosuojaselosteen osoite päätetty (päätös 94): https://suniapps.com/aurora/privacy/ molempiin
   konsoleihin; `PRO_LINKS` päivitetään, kun sivut on julkaistu `suniapps-site`-reposta.
2. Päätös 73 toteutettu: palaute-Workerin osoite (`ALERT_FB.url`) ja lähetyskoodi poistettu
   kauppaversiosta. Tätä kirjoitettaessa koodi oli vielä index.html:ssä (toinen istunto poistaa).
3. RevenueCat: ajantasainen App Privacy / Data safety -ohje (DPA ja siirtoperuste ratkaistu, päätös 94). Toteutus 23.11.: anonyymi tunniste (ei logIn),
   ei mainostunnisteita, tarkoitus App functionality; "Linked to You" -ehdotus User ID:lle ja Purchase Historylle.
   RevenueCat-SDK:n oma PrivacyInfo.xcprivacy näkyy Xcoden Privacy Reportissa -> vertaa vastauksiin.
4. Firebase: varmista, ettei käännökseen tule Firebase Analyticsia (`FirebaseAnalytics` /
   `firebase-analytics`) tai muuta kirjastoa, joka kerää enemmän; tarkista iOS:n Privacy
   Manifest (`PrivacyInfo.xcprivacy`) Firebase- ja Capacitor-kirjastoista – Xcoden "Privacy
   Report" kokoaa ne, ja App Privacy -vastausten pitää olla linjassa.
5. Linkitetty / ei linkitetty -valinta (Coarse Location, Device ID) johdonmukaisesti.
6. (Ratkaistu, päätös 94: Device or other IDs = pakollinen.)
7. (Ratkaistu, päätös 85: kauppabinääri ei hae EUMETViewistä.)
8. Ikäraja ja Play Target audience; Applen ikäluokitus.
9. EU:n ulkopuolelle siirrot (Google, Apple, GitHub, Cloudflare, AWS, NOAA, RevenueCat):
   maininta selosteessa riittää, vai tarvitaanko tarkempi luettelo.
10. Dev-version kerätyt kyselyvastaukset (Cloudflare KV): poistopäätös ja ajankohta.
11. Uusi tietoja lähettävä ominaisuus (esim. maksut, kysely uudelleen) -> päivitä seloste,
    tämä tiedosto ja konsolit samalla kertaa.
