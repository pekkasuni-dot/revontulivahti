> **Korvattu: lopullinen versio docs/oikeudelliset/**

> **LUONNOS – ei voimassa.** Ei julkaistu sovelluksessa eikä verkossa. Ei juridisesti tarkistettu.

# Tietosuojaseloste – LUONNOS (Aurora Weather by Suni)

> Päivitetty 2026-11-21 (päätökset 14, 15, 29, 30, 54, 66, 68 ja 73). Koskee kauppaversiota
> (iOS ja Android, tunniste `fi.suni.auroraweather`). Kehitys- ja testiversiot (Aurora Dev,
> esikatselu, GitHub Pagesin verkkoversio) eivät kuulu tämän selosteen piiriin.
> Kauppojen lomakevastaukset: `KAUPAT-tietosuojalomakkeet.md`.

## 1. Rekisterinpitäjä

Pekka Suni (toiminimi), Y-tunnus 3560478-7
Siipipeilintie 9 B 11, 90420 Oulu
pekka.suni@gmail.com

Tietosuoja-asiat: pekka.suni@gmail.com

## 2. Yleistä

Aurora Weather (suomeksi Revontulisää) on revontuli- ja sääkartta iPhonelle ja Androidille.
Sovelluksessa ei ole käyttäjätilejä, kirjautumista, mainontaa eikä analytiikkaa. Sovelluksen
ohjelmavirheistä lähetetään tunnisteeton virheilmoitus (kohta 3). Useimmat tiedot (asetukset, omat paikat, sijainti) käsitellään vain
käyttäjän laitteessa.

Sovelluksella on kuitenkin omia palvelinpuolen osia: säädata julkaistaan GitHub Pagesissa,
satelliittikuva välitetään Cloudflare Workerin kautta, ohjelmavirheiden ilmoitukset
vastaanotetaan Cloudflare Workerilla, ja revontulihälytykset (Pro)
lähetetään Google Firebase Cloud Messagingin (FCM) kautta. Näistä kerrotaan alla.

## 3. Käsiteltävät tiedot ja käyttötarkoitukset

| Tieto | Mihin | Minne lähtee | Säilytys | Oikeusperuste |
|---|---|---|---|---|
| Tarkka sijainti (vain luvalla, kertaluontoinen paikannus) | Oma sijainti kartalla, infoikkunan ennuste omalle paikalle | Ei minnekään; käsitellään vain laitteessa | Ei tallenneta tarkkana; ks. seuraava rivi | Suostumus (käyttöjärjestelmän sijaintilupa) |
| Karkea hälytysalue: ruudun numero (noin 0,5° × 1°, Suomessa noin 55 × 45 km) + kieli + hälytyksen herkkyysluokka, FCM-aiheen nimenä (esim. `al2_fi_<i>_<j>_now_n`) | Revontulihälytys oman sijainnin ja/tai valittujen omien paikkojen alueelle | Google (FCM) – laite tilaa aiheen itse | Niin kauan kuin hälytys on päällä; kytkemällä hälytyksen pois tai poistamalla sovelluksen tilaus perutaan / raukeaa | Suostumus / käyttäjän pyytämä palvelu (hälytys kytketään päälle itse) |
| FCM-rekisteröintitunnus (sovellusasennuksen satunnainen tunniste, jonka Firebase luo) ja Applen APNs-laitetunnus | Ilmoitusten toimittaminen laitteeseen | Google (FCM), Apple (APNs) | Googlen ja Applen käytäntöjen mukaan; vanhenee, kun sovellus poistetaan | Käyttäjän pyytämä palvelu |
| Ilmoituslupa | Hälytysten näyttäminen | Ei minnekään (käyttöjärjestelmän asetus) | Laitteessa | Suostumus |
| Omat paikat (nimi, koordinaatit, aikaleimat, enintään 50) | Paikkojen tallennus kartalle | Ei minnekään; vain laitteen sovellustallennukseen | Kunnes käyttäjä poistaa paikan tai sovelluksen | Käyttäjän pyytämä palvelu |
| Viimeksi tunnettu hälytysruutu (ruutu + sen keskipiste) | Pitää oman sijainnin hälytyksen voimassa, kunnes uusi paikannus korvaa sen | Ei minnekään (laite) | Kunnes hälytys pois tai sovellus poistetaan | Käyttäjän pyytämä palvelu |
| Paikkojen nimet hälytysruuduittain | Nimi ilmoituksen otsikkoon ("Oulu: Revontulia voi näkyä…") – lisätään laitteessa | Ei minnekään; iOS:llä myös sovelluksen oma App Group -tallennus (ilmoituslaajennus lukee sen) | Kunnes sovellus poistetaan | Käyttäjän pyytämä palvelu |
| Asetukset (kieli, yksiköt, säämalli, tasot, haptiikka, hälytysten herkkyys, reittisovellus ym.) | Sovelluksen toiminta | Ei minnekään | Laitteessa | Oikeutettu etu / käyttäjän pyytämä palvelu |
| Välimuisti (säädata, karttatiilet) | Nopeampi avautuminen, varalla katkoksen aikana | Ei minnekään | Laitteessa, korvautuu uudella | Oikeutettu etu |
| IP-osoite ja tekniset pyyntötiedot (laitetyyppi, pyydetty osoite) | Datan ja karttojen hakeminen | Jokaiselle palvelulle, josta sovellus hakee dataa (kohta 4) | Palveluiden omien käytäntöjen mukaan (tyypillisesti lyhytaikaiset palvelinlokit); tekijä ei kokoa niitä | Oikeutettu etu (palvelun tekninen toimitus) |
| Ohjelmavirheen ilmoitus (päätös 84): virheteksti, ohjelman pino (kooditiedostojen nimet ja rivinumerot), sovelluksen versio ja alusta (iOS / Android). Tekstistä poistetaan ennen lähetystä osoitteiden kyselyosat, desimaaliluvut (esim. koordinaatit) ja pitkät numerosarjat. **Ei** laitetunnistetta, sijaintia, paikkoja eikä muuta käyttäjän dataa | Sovelluksen virheiden löytäminen ja korjaaminen | Cloudflare (Worker `aurora-virheet`), vain kun sovelluksessa tapahtuu ohjelmavirhe; enintään 3 ilmoitusta / käynnistys ja 10 / vrk laitteelta | 30 vrk, samanlaiset virheet koostetaan päivittäin yhdeksi riviksi (määrä). IP-osoitetta ei tallenneta; sen tiiviste on käytössä vain lähetysrajan laskurissa 2 vrk | Oikeutettu etu (sovelluksen toimivuus) |
| Ostotiedot (päätös 68): RevenueCatin satunnainen käyttäjätunniste (`$RCAnonymousID:…`, luodaan sovelluksen ensimmäisellä käynnistyksellä, ei kirjautumista eikä nimeä), kaupan ostokuitti ja ostohistoria (tuote, ostoaika, hinta ja valuutta, kaupan tapahtumatunniste, tilauksen tila ja päättymisaika), kaupan maa, sovelluksen ja käyttöjärjestelmän versio, laitteen kieli. **Ei** mainostunnistetta (IDFA / Google-mainostunnus), sijaintia, paikkoja eikä nimeä tai sähköpostia | Pro-oikeuden tarkistus, ostojen palautus ("Palauta ostot") ja tilausten tila | Apple / Google (maksu, kaupan omat ehdot), RevenueCat, Inc. (oikeuksien hallinta tekijän puolesta) – kaikkien käyttäjien laitteilta käynnistyksessä (oikeuden tarkistus), ostot vain ostettaessa | RevenueCatin ehtojen mukaan niin kauan kuin tekijän RevenueCat-projekti on olemassa tai kunnes tiedot poistetaan pyynnöstä; kirjanpitoaineisto kirjanpitolain mukaan (kauppojen tilitykset). TARKISTA RevenueCatin säilytysaika | Sopimus (ostot) / oikeutettu etu (oikeuden tarkistus) |

Sovellus **ei** lähetä tarkkaa sijaintia, omia paikkoja, paikkojen nimiä eikä koordinaatteja
millekään palvelimelle. Hälytyksen palvelin (GitHub Actions -ajo) tietää vain, mitkä aiheet
on olemassa; se ei tiedä, kuka niitä tilaa.

Revontulihavaintoja koskevaa kyselyä ei kauppaversiossa ole (päätös 73). Kehitys- ja
testiversioissa (Aurora Dev) aiemmin kerätyt kyselyvastaukset säilyvät Cloudflaren
KV-tallennuksessa, ja niiden poistosta päätetään erikseen; tämä ei koske kauppaversiota.

## 4. Ulkopuoliset palvelut

Jokainen alla oleva palvelu näkee pyynnön yhteydessä laitteen IP-osoitteen ja tavanomaiset
tekniset tiedot omien käytäntöjensä mukaisesti. Sijaintia tai muita henkilötietoja ei lähetetä,
ellei taulukossa toisin sanota.

| Palvelu | Mitä haetaan / lähetetään | Huomio |
|---|---|---|
| Google Firebase Cloud Messaging (Google) | Hälytysaiheiden tilaukset (karkea ruutu + kieli + luokka), FCM-tunnus; ilmoitusten toimitus | Vain Pro-hälytykset päällä. Ei Firebase Analyticsia eikä Crashlyticsia |
| Apple Push Notification service (Apple) | Ilmoitusten toimitus iPhoneen | Osa FCM-toimitusta iOS:llä |
| GitHub Pages (GitHub / Microsoft) | Valmiiksi haettu säädata (pilvet, tuuli, kamerat, kuntarajat) | Sovelluksen omat tiedostot ovat paketissa |
| Cloudflare (Workers) | Satelliittikuva (`auroraawesome-satelliitti`); ohjelmavirheiden ilmoitukset (`aurora-virheet`, kohta 3) | Satelliitti vain, kun taso on valittu; virheilmoitus vain virheen sattuessa |
| OpenFreeMap | Pohjakartan vektoritiilet ja karttafontit | Myös paikannimiehdotus ja lähimmän tien haku tehdään laitteessa näistä tiilistä |
| AWS Terrain Tiles (Amazon) | Maaston varjostus (korkeustiilet) | |
| NOAA SWPC (Yhdysvallat) | Revontuliennuste (OVATION), Kp, aurinkotuuli | |
| EUMETSAT EUMETView | Satelliittikuva varapolkuna | Kauppaversiossa vain, jos varapolku on käytössä (ks. TARKISTA alla) |
| YouTube (Google) | Kamerakortin video: YouTuben virallinen upotettu soitin osoitteesta `www.youtube-nocookie.com` (Android suoraan sovelluksesta, iPhone sovelluksen omassa soitinnäkymässä; YouTube IFrame Player API `www.youtube.com/iframe_api`); kameroiden nimet oEmbedistä; pikkukuvat `i.ytimg.com`. **Kun kamerataso on päällä, sovellus avaa valmiiksi yhteyden YouTuben/Googlen palvelimiin (`www.youtube-nocookie.com`, `www.youtube.com`, `i.ytimg.com`; vain yhteyden avaus, ei videota), joten Google näkee laitteen IP-osoitteen jo silloin, vaikka kamerakorttia ei avattaisi** (päätös 80) | Video käynnistyy automaattisesti mykistettynä, kun kamerakortti avataan (päätös 66); ruudukossa vain pikkukuvat. Kameratason saa pois tasovalikosta, jolloin yhteyksiä ei avata. Googlen tietosuojakäytäntö: https://policies.google.com/privacy |
| Kameroiden omistajat | Still-kuvat suoraan omistajan palvelimelta (esim. IRF Kiiruna, National Park Service) | Vain kamerakorttia tai ruudukkoa avattaessa |
| Karttasovellukset (Applen Kartat, Google Maps, Waze, Androidin oma valinta) | Reittiohjeen kohteen koordinaatit (Androidilla myös paikan nimi) | Vain kun käyttäjä painaa reittiohjenappia; tieto siirtyy käyttäjän valitsemalle sovellukselle, jonka omat ehdot pätevät |
| Apple App Store / Google Play | Ostot ja tilaukset (maksu, kuitti) | Kauppojen omat ehdot; tekijä ei näe maksutietoja |
| RevenueCat (RevenueCat, Inc., Yhdysvallat) | Satunnainen käyttäjätunniste, ostokuitit ja ostohistoria, kaupan maa, sovelluksen versio (kohta 3) | Päätös 68. Oikeuden tarkistus jokaisella käynnistyksellä (kauppaversio). Ei analytiikkaa, ei mainostunnisteita (`collectDeviceIdentifiers` ja attribuutiot eivät ole käytössä). Tietosuojakäytäntö: https://www.revenuecat.com/privacy |

Sovellus ei käytä YouTube-tiliä, ei pyydä kirjautumista eikä käsittele käyttäjän YouTube-tietoja.
Linkki "Katso YouTubessa" avaa YouTuben.

Tietoja siirtyy EU:n ulkopuolelle, pääasiassa Yhdysvaltoihin. Henkilötietoja (ilmoitustunnus,
karkea alue, IP-osoite) käsittelevät palvelut ja niiden siirtoperusteet palveluiden omien ehtojen mukaan:

- **Google (Firebase Cloud Messaging).** Google LLC on sitoutunut EU–USA-tietosuojakehykseen
  (EU–U.S. Data Privacy Framework, myös Sveitsin kehys ja Ison-Britannian laajennus). Firebasen
  tietojenkäsittelyehdot (Firebase Data Processing and Security Terms) hyväksyvät siirtoperusteeksi
  tietosuojakehyksen ja sisältävät lisäksi Euroopan komission vakiosopimuslausekkeet (SCC)
  GDPR:n 46 artiklan mukaisina suojatoimina.
  Lähteet: [Firebase Data Processing and Security Terms](https://firebase.google.com/terms/data-processing-terms),
  [Firebase SCC (processor-to-processor)](https://firebase.google.com/terms/firebase-sccs-eu-p2p.md.txt),
  [Google: Legal frameworks for data transfers](https://policies.google.com/privacy/frameworks).
- **Cloudflare (satelliittikuvan ja virheilmoitusten Workerit, palvelin).** Cloudflare, Inc. on sitoutunut EU–USA-tietosuojakehykseen.
  Cloudflaren tietojenkäsittelyliitteen (Customer DPA) mukaan siirrot Yhdysvaltoihin tehdään tietosuojakehyksen
  perusteella. Jos sertifiointi raukeaa, käytetään komission vakiosopimuslausekkeita (päätös 2021/914) ja
  tarvittaessa lisäsuojatoimia. Lähteet: [Cloudflare Data Processing Addendum](https://www.cloudflare.com/cloudflare-customer-dpa/),
  [Cloudflare Customer SCC](https://www.cloudflare.com/cloudflare-customer-scc),
  [Cloudflare Trust Hub: GDPR](https://www.cloudflare.com/trust-hub/gdpr/).
- **RevenueCat (ostojen oikeuksien hallinta).** RevenueCat, Inc. toimii tekijän henkilötietojen käsittelijänä;
  siirtoperusteena sen tietojenkäsittelysopimus (DPA) ja komission vakiosopimuslausekkeet. TARKISTA ennen julkaisua:
  hyväksy RevenueCatin DPA hallintapaneelissa ja tarkista, onko RevenueCat Data Privacy Framework -listalla
  (https://www.revenuecat.com/dpa, https://www.revenuecat.com/privacy; sivuja ei voitu avata työympäristöstä 23.11.).
- **Muut palvelut** (Apple, GitHub Pages, OpenFreeMap, AWS-maastotiilet, NOAA, YouTube) näkevät IP-osoitteen
  tavallisessa verkkoliikenteessä. TARKISTA niiden siirtoperusteet erikseen, jos ne halutaan luetella.

TARKISTA: lähteet haettu 22.11.2026 hakupalvelun kautta (sivuja ei voitu avata suoraan työympäristöstä).
Varmista ennen julkaisua, että Google LLC ja Cloudflare, Inc. ovat aktiivisina
[Data Privacy Framework -listalla](https://www.dataprivacyframework.gov/list).

## 5. Laitteeseen tallennettavat tiedot

- Omat paikat, viimeksi tunnettu hälytysruutu ja paikkojen nimet ilmoituksia varten:
  sovelluksen oma tallennus (Capacitor Preferences). iOS:llä nimitaulu myös sovelluksen
  App Group -tallennukseen, jotta ilmoituslaajennus voi lisätä nimen ilmoitukseen.
- Asetukset: sovelluksen sisäinen tallennus (avaimet `rv-*`).
- Välimuisti: säädata ja karttatiilet.

## 6. Varmuuskopiot

Laitteen omat varmuuskopiot voivat sisältää yllä mainitut tiedot: iPhonella iCloud- tai
tietokonevarmuuskopio, Androidilla Googlen automaattinen varmuuskopio (Auto Backup, sovellus
sallii sen). Varmuuskopiot ovat käyttäjän omalla tilillä; tekijä ei näe niitä.

## 7. Ei seurantaa

Ei analytiikkaa, ei mainontaa, ei mainostunnisteita, ei seurantaa sovellusten tai
verkkosivustojen välillä, ei evästeitä seurantaan. Virheilmoitukset (kohta 3) eivät sisällä
tunnistetta, eikä niitä voi yhdistää laitteeseen tai käyttäjään.

## 8. Käyttäjän oikeudet

Koska tiedot ovat pääosin vain laitteessa, käyttäjä hallitsee niitä itse:
- Omat paikat voi poistaa yksitellen sovelluksessa.
- Hälytysten kytkeminen pois peruu FCM-aiheiden tilaukset.
- Sovelluksen poistaminen poistaa kaikki laitteeseen tallennetut tiedot ja raukeuttaa
  FCM-tunnuksen.
- Sijainti- ja ilmoitusluvan voi perua laitteen asetuksista.
- Ostotiedot: ostot ja tilaukset hallitaan ja perutaan Applen tai Googlen tilillä. RevenueCatin tietoja
  koskevat pyynnöt (pääsy, poisto) tekijän kautta (yhteystiedot kohdassa 1); tekijä poistaa asiakkaan
  RevenueCatin hallintapaneelista, kun käyttäjä kertoo sovelluksen tunnisteen tai ostokuitin tiedot.
  TARKISTA: miten käyttäjä löytää tunnisteensa (esim. Tietoja-ikkunaan näytettäväksi).

Käyttäjällä on oikeus saada tietoa, pyytää tietojen oikaisua tai poistoa ja tehdä valitus
tietosuojavaltuutetulle (tietosuoja.fi). Tekijä ei pysty yhdistämään FCM-aiheita tai
IP-osoitteita yksittäiseen käyttäjään.

## 9. Lapset

Sovellusta ei ole suunnattu alle 13-vuotiaille, eikä siinä kerätä tietoa lapsista tietoisesti
(Suomessa tietoyhteiskuntapalveluiden suostumusikä on 13 vuotta).

## 10. Muutokset

Selostetta päivitetään, kun sovelluksen tietojenkäsittely muuttuu. Ajantasainen versio
julkaistaan osoitteessa [suniapps.com/… – päätös 54, Pekka täydentää], ja olennaisista
muutoksista kerrotaan sovelluksen päivitystiedoissa.

## Avoimet kohdat (ennen julkaisua)

- Julkaisuosoite (suniapps.com, päätös 54; `PRO_LINKS`).
- RevenueCat (päätös 68, toteutettu 23.11.2026): säilytysaika, DPA ja DPF-tila tarkistetaan; käyttäjätunnisteen
  näyttäminen poistopyyntöä varten.
- EUMETView-varapolku: `SAT_DIRECT` on päällä myös `data-testbuild`-käännöksessä. Jos
  TestFlight-binääri = kauppabinääri (päätös 53), varapolku voi olla käytössä kauppaversiossa
  -> mainitaan yllä varmuuden vuoksi. TARKISTA.
- Karttakirjaston CDN-varapolku (unpkg / jsDelivr) on poistettu sovelluksesta 21.11.2026 (Julkaisutarkistus 2,
  kohta 4.20); kirjasto ladataan vain sovelluspaketista.
- Google LLC:n ja Cloudflare, Inc.:n tila Data Privacy Framework -listalla: Pekka tarkistaa ennen julkaisua.
