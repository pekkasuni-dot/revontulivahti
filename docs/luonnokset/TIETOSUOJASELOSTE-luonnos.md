> **LUONNOS – ei voimassa.** Ei julkaistu sovelluksessa eikä verkossa. Ei juridisesti tarkistettu.

# Tietosuojaseloste – LUONNOS (Aurora Weather by Suni)

> Päivitetty 2026-11-21 (päätökset 14, 15, 29, 30, 54, 66, 68 ja 73). Koskee kauppaversiota
> (iOS ja Android, tunniste `fi.suni.auroraweather`). Kehitys- ja testiversiot (Aurora Dev,
> esikatselu, GitHub Pagesin verkkoversio) eivät kuulu tämän selosteen piiriin.
> Kauppojen lomakevastaukset: `KAUPAT-tietosuojalomakkeet.md`.

## 1. Rekisterinpitäjä

[Nimi, Y-tunnus, osoite, sähköposti – Pekka täydentää]

Tietosuoja-asiat: [sähköposti – Pekka täydentää]

## 2. Yleistä

Aurora Weather (suomeksi Revontulisää) on revontuli- ja sääkartta iPhonelle ja Androidille.
Sovelluksessa ei ole käyttäjätilejä, kirjautumista, mainontaa, analytiikkaa eikä
kaatumisraportointia. Useimmat tiedot (asetukset, omat paikat, sijainti) käsitellään vain
käyttäjän laitteessa.

Sovelluksella on kuitenkin omia palvelinpuolen osia: säädata julkaistaan GitHub Pagesissa,
satelliittikuva välitetään Cloudflare Workerin kautta, ja revontulihälytykset (Pro)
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
| Ostotiedot (**kun maksut otetaan käyttöön**): ostohistoria, tilauksen tila, RevenueCatin satunnainen käyttäjätunniste | Pro-oikeuden tarkistus ja palautus ("Palauta ostot") | Apple / Google (maksu), RevenueCat (oikeuksien hallinta) | Kauppojen ja RevenueCatin käytäntöjen mukaan; kirjanpitolain vaatima aika | Sopimus |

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
| GitHub Pages (GitHub / Microsoft) | Valmiiksi haettu säädata (pilvet, tuuli, kamerat, kuntarajat), YouTube-upotussivu | Sovelluksen omat tiedostot ovat paketissa |
| Cloudflare (Workers) | Satelliittikuva (`auroraawesome-satelliitti`) | Vain kun satelliittitaso on valittu |
| OpenFreeMap | Pohjakartan vektoritiilet ja karttafontit | Myös paikannimiehdotus ja lähimmän tien haku tehdään laitteessa näistä tiilistä |
| AWS Terrain Tiles (Amazon) | Maaston varjostus (korkeustiilet) | |
| NOAA SWPC (Yhdysvallat) | Revontuliennuste (OVATION), Kp, aurinkotuuli | |
| EUMETSAT EUMETView | Satelliittikuva varapolkuna | Kauppaversiossa vain, jos varapolku on käytössä (ks. TARKISTA alla) |
| YouTube (Google) | Kamerakortin video: oma sivu `embed/youtube.html` (GitHub Pages) upottaa soittimen osoitteesta `www.youtube-nocookie.com`; kameroiden nimet oEmbedistä; pikkukuvat `i.ytimg.com` | Video käynnistyy automaattisesti mykistettynä, kun kamerakortti avataan (päätös 66); ruudukossa vain pikkukuvat. Googlen tietosuojakäytäntö: https://policies.google.com/privacy |
| Kameroiden omistajat | Still-kuvat suoraan omistajan palvelimelta (esim. IRF Kiiruna, National Park Service) | Vain kamerakorttia tai ruudukkoa avattaessa |
| Karttasovellukset (Applen Kartat, Google Maps, Waze, Androidin oma valinta) | Reittiohjeen kohteen koordinaatit (Androidilla myös paikan nimi) | Vain kun käyttäjä painaa reittiohjenappia; tieto siirtyy käyttäjän valitsemalle sovellukselle, jonka omat ehdot pätevät |
| Apple App Store / Google Play, RevenueCat | Ostot ja tilaukset | **Kun maksut otetaan käyttöön** (päätös 68) |

Sovellus ei käytä YouTube-tiliä, ei pyydä kirjautumista eikä käsittele käyttäjän YouTube-tietoja.
Linkki "Katso YouTubessa" avaa YouTuben.

Tietoja siirtyy EU:n ulkopuolelle (Yhdysvallat: Google, Apple, GitHub, Cloudflare, Amazon,
NOAA, RevenueCat). Siirrot perustuvat palveluiden omiin järjestelyihin (EU–USA-tietosuojakehys
ja/tai vakiosopimuslausekkeet). TARKISTA ennen julkaisua.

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
verkkosivustojen välillä, ei kaatumisraportointia, ei evästeitä seurantaan.

## 8. Käyttäjän oikeudet

Koska tiedot ovat pääosin vain laitteessa, käyttäjä hallitsee niitä itse:
- Omat paikat voi poistaa yksitellen sovelluksessa.
- Hälytysten kytkeminen pois peruu FCM-aiheiden tilaukset.
- Sovelluksen poistaminen poistaa kaikki laitteeseen tallennetut tiedot ja raukeuttaa
  FCM-tunnuksen.
- Sijainti- ja ilmoitusluvan voi perua laitteen asetuksista.
- Ostotiedot (kun käytössä): ostot hallitaan Applen tai Googlen tilillä; RevenueCatin tietoja
  koskevat pyynnöt tekijän kautta (yhteystiedot kohdassa 1).

Käyttäjällä on oikeus saada tietoa, pyytää tietojen oikaisua tai poistoa ja tehdä valitus
tietosuojavaltuutetulle (tietosuoja.fi). Tekijä ei pysty yhdistämään FCM-aiheita tai
IP-osoitteita yksittäiseen käyttäjään.

## 9. Lapset

Sovellusta ei ole suunnattu alle 13-vuotiaille, eikä siinä kerätä tietoa lapsista tietoisesti.
TARKISTA ikäraja (Suomessa tietoyhteiskuntapalveluiden suostumusikä 13 v).

## 10. Muutokset

Selostetta päivitetään, kun sovelluksen tietojenkäsittely muuttuu. Ajantasainen versio
julkaistaan osoitteessa [suniapps.com/… – päätös 54, Pekka täydentää], ja olennaisista
muutoksista kerrotaan sovelluksen päivitystiedoissa.

## Avoimet kohdat (ennen julkaisua)

- Rekisterinpitäjän tiedot ja julkaisuosoite (suniapps.com, päätös 54; `PRO_LINKS`).
- RevenueCatin ja maksujen kohdat tarkennetaan, kun toteutus on valmis (päätös 68).
- EUMETView-varapolku: `SAT_DIRECT` on päällä myös `data-testbuild`-käännöksessä. Jos
  TestFlight-binääri = kauppabinääri (päätös 53), varapolku voi olla käytössä kauppaversiossa
  -> mainitaan yllä varmuuden vuoksi. TARKISTA.
- Karttakirjaston CDN-varapolku (unpkg / jsDelivr) on koodissa; sovelluspaketissa kirjasto
  on mukana (`lib/`), joten varapolkua ei normaalisti käytetä. Ei mainittu taulukossa.
