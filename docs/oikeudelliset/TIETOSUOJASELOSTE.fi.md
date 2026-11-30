# Tietosuojaseloste – Aurora Atlas

Voimassa 2026-12-01

Tämä seloste koskee Aurora Atlas -sovellusta iPhonelle ja Androidille (App Store ja Google Play,
sovellustunniste `fi.suni.auroraweather`). Sovelluksen kehitys- ja testiversiot eivät kuulu tämän
selosteen piiriin.

## 1. Rekisterinpitäjä ja yhteystiedot

Pekka Suni (toiminimi), Y-tunnus 3560478-7
Siipipeilintie 9 B 11, 90420 Oulu

Yhteydenotot ja tietosuoja-asiat: support@suniapps.com

## 2. Yleistä

Aurora Atlas on revontuli- ja sääkartta. Sovelluksessa ei ole käyttäjätilejä, kirjautumista,
mainontaa eikä analytiikkaa. Useimmat tiedot (asetukset, omat paikat, sijainti) käsitellään vain
käyttäjän laitteessa.

Sovelluksella on kuitenkin palvelinpuolen osia: säädata julkaistaan GitHub Pagesissa ja
varaosoitteena Cloudflare R2 -tallennuksessa (`data.suniapps.com`), satelliittikuva ja kameroiden
tila välitetään Cloudflare Workerin kautta, ohjelmavirheiden
ilmoitukset vastaanotetaan Cloudflare Workerilla, revontulihälytykset (Pro) lähetetään Google
Firebase Cloud Messagingin (FCM) kautta ja Pro-oikeudet hallitaan RevenueCat-palvelulla. Näistä
kerrotaan alla.

## 3. Käsiteltävät tiedot ja käyttötarkoitukset

| Tieto | Mihin | Minne lähtee | Säilytys | Oikeusperuste |
|---|---|---|---|---|
| Tarkka sijainti (vain luvalla, kertaluontoinen paikannus sovelluksen ollessa auki) | Oma sijainti kartalla, ennuste omalle paikalle | Ei minnekään; käsitellään vain laitteessa | Ei tallenneta tarkkana; ks. seuraava rivi | Suostumus (käyttöjärjestelmän sijaintilupa) |
| Karkea hälytysalue: ruudun numero (noin 0,5° × 1°, Suomessa noin 55 × 45 km), kieli ja hälytyksen herkkyysluokka ilmoitusaiheen nimenä | Revontulihälytys oman sijainnin ja/tai valittujen omien paikkojen alueelle | Google (FCM); laite tilaa aiheen itse | Niin kauan kuin hälytys on päällä; hälytyksen kytkeminen pois peruu tilauksen, ja se raukeaa, kun sovellus poistetaan | Käyttäjän pyytämä palvelu (hälytys kytketään päälle itse) |
| FCM-rekisteröintitunnus (sovellusasennuksen satunnainen tunniste, jonka Firebase luo sovelluksen käynnistyessä kaikille asennuksille) ja Applen APNs-laitetunnus | Ilmoitusten toimittaminen laitteeseen | Google (FCM), Apple (APNs) | Googlen ja Applen käytäntöjen mukaan; vanhenee, kun sovellus poistetaan | Oikeutettu etu (ilmoitusten tekninen toimitus) |
| Ilmoituslupa | Hälytysten näyttäminen | Ei minnekään (käyttöjärjestelmän asetus) | Laitteessa | Suostumus |
| Omat paikat (nimi, koordinaatit, aikaleimat) | Paikkojen tallennus kartalle | Ei minnekään; vain sovelluksen omaan tallennukseen laitteessa | Kunnes käyttäjä poistaa paikan tai sovelluksen | Käyttäjän pyytämä palvelu |
| Viimeksi tunnettu hälytysruutu (ruutu ja sen keskipiste) | Pitää oman sijainnin hälytyksen voimassa, kunnes uusi paikannus korvaa sen | Ei minnekään (laite) | Kunnes hälytys kytketään pois tai sovellus poistetaan | Käyttäjän pyytämä palvelu |
| Paikkojen nimet hälytysruuduittain | Paikan nimi ilmoituksen otsikkoon; nimi lisätään laitteessa | Ei minnekään; iPhonella myös sovelluksen oma jaettu tallennus, josta ilmoituslaajennus lukee sen | Kunnes sovellus poistetaan | Käyttäjän pyytämä palvelu |
| Asetukset (kieli, yksiköt, säämalli, tasot, haptiikka, hälytysten herkkyys, reittisovellus ym.) | Sovelluksen toiminta | Ei minnekään | Laitteessa | Käyttäjän pyytämä palvelu |
| Välimuisti (säädata, karttatiilet) | Nopeampi avautuminen ja varalla katkoksen aikana | Ei minnekään | Laitteessa, korvautuu uudella | Oikeutettu etu |
| IP-osoite ja tekniset pyyntötiedot (laitetyyppi, pyydetty osoite) | Datan ja karttojen hakeminen | Jokaiselle palvelulle, josta sovellus hakee dataa (kohta 4) | Palveluiden omien käytäntöjen mukaan (tyypillisesti lyhytaikaiset palvelinlokit); rekisterinpitäjä ei kokoa niitä | Oikeutettu etu (palvelun tekninen toimitus) |
| Ohjelmavirheen ilmoitus: virheteksti, ohjelman pino (kooditiedostojen nimet ja rivinumerot), sovelluksen versio ja alusta (iOS / Android). Tekstistä poistetaan ennen lähetystä osoitteiden kyselyosat, desimaaliluvut (esim. koordinaatit) ja pitkät numerosarjat. **Ei** laitetunnistetta, sijaintia, paikkoja eikä muuta käyttäjän dataa | Sovelluksen virheiden löytäminen ja korjaaminen | Cloudflare (rekisterinpitäjän oma Worker), vain kun sovelluksessa tapahtuu ohjelmavirhe; enintään 3 ilmoitusta käynnistystä ja 10 vuorokautta kohden laitteelta | 30 vrk; samanlaiset virheet koostetaan päivittäin yhdeksi riviksi (määrä). IP-osoitetta ei tallenneta; sen tiivistettä käytetään vain lähetysrajan laskurissa 2 vrk | Oikeutettu etu (sovelluksen toimivuus) |
| Ostotiedot: RevenueCatin satunnainen käyttäjätunniste (luodaan sovelluksen ensimmäisellä käynnistyksellä, ei kirjautumista eikä nimeä), kaupan ostokuitti ja ostohistoria (tuote, ostoaika, hinta ja valuutta, kaupan tapahtumatunniste, tilauksen tila ja päättymisaika), kaupan maa, sovelluksen ja käyttöjärjestelmän versio, laitteen kieli. **Ei** mainostunnistetta, sijaintia, paikkoja eikä nimeä tai sähköpostiosoitetta | Pro-oikeuden tarkistus, ostojen palautus ("Palauta ostot") ja tilausten tila | Apple / Google (maksu, kaupan omat ehdot) ja RevenueCat, Inc. (oikeuksien hallinta rekisterinpitäjän puolesta). Oikeus tarkistetaan kaikkien käyttäjien laitteilta käynnistyksessä; ostotiedot lähtevät vain ostettaessa | Niin kauan kuin rekisterinpitäjän sopimus RevenueCatin kanssa on voimassa tai kunnes tiedot poistetaan pyynnöstä (kohta 8); kauppojen tilitykset kirjanpitolain mukaan | Sopimus (ostot) / oikeutettu etu (oikeuden tarkistus) |
| Yhteydenotot sähköpostilla: lähettäjän osoite ja viestin sisältö | Kysymyksiin ja pyyntöihin vastaaminen | Viesti välitetään Cloudflaren sähköpostinvälityksellä rekisterinpitäjän Gmail-postilaatikkoon (Google) | Niin kauan kuin asian hoitaminen vaatii | Oikeutettu etu / käyttäjän pyyntö |

Sovellus **ei** lähetä tarkkaa sijaintia, omia paikkoja, paikkojen nimiä eikä koordinaatteja
millekään palvelimelle. Karttapalojen haku kertoo karttapalvelulle (kohta 4), mitä aluetta kartalla
katsotaan, mutta ei käyttäjän sijaintia eikä käyttäjän tai laitteen tunnistetta (IP-osoite näkyy
kuten kaikissa hauissa). Hälytykset lähettävä palvelin tietää vain, mitkä ilmoitusaiheet ovat
olemassa; se ei tiedä, kuka niitä tilaa.

## 4. Ulkopuoliset palvelut

Jokainen alla oleva palvelu näkee pyynnön yhteydessä laitteen IP-osoitteen ja tavanomaiset
tekniset tiedot omien käytäntöjensä mukaisesti. Sijaintia tai muita henkilötietoja ei lähetetä,
ellei taulukossa toisin sanota.

| Palvelu | Mitä haetaan / lähetetään | Huomio |
|---|---|---|
| Google Firebase Cloud Messaging (Google) | Hälytysaiheiden tilaukset (karkea ruutu, kieli ja herkkyysluokka), FCM-tunnus; ilmoitusten toimitus | Aiheet tilataan vain, kun Pro-hälytys on päällä. Ei Firebase Analyticsia eikä Crashlyticsia |
| Apple Push Notification service (Apple) | Ilmoitusten toimitus iPhoneen | Osa ilmoitusten toimitusta iOS:llä |
| GitHub Pages (GitHub / Microsoft) | Valmiiksi haettu säädata (pilvet, tuuli, kamerat, kuntarajat) | Sovelluksen omat tiedostot ovat sovelluspaketissa |
| Cloudflare (Workers, R2) | Satelliittikuva ja kameroiden tila; sama säädata kuin GitHub Pagesissa varaosoitteesta `data.suniapps.com` (R2); ohjelmavirheiden ilmoitukset (kohta 3) | Satelliittikuva vain, kun taso on valittu; virheilmoitus vain virheen sattuessa |
| OpenFreeMap | Pohjakartan vektoritiilet ja karttafontit | Paikannimiehdotus ja lähimmän tien haku tehdään laitteessa näistä tiilistä |
| AWS Terrain Tiles (Amazon) | Maaston varjostus (korkeustiilet) | |
| NOAA SWPC (Yhdysvallat) | Revontuliennuste (OVATION), Kp-indeksi, aurinkotuuli | |
| YouTube (Google) | Kamerakortin video YouTuben virallisella upotetulla soittimella (`www.youtube-nocookie.com`, YouTube IFrame Player API `www.youtube.com`); kameroiden nimet YouTuben oEmbed-rajapinnasta; pikkukuvat `i.ytimg.com`. **Kun kamerataso on päällä, sovellus avaa valmiiksi yhteyden näihin YouTuben palvelimiin (vain yhteyden avaus, ei videota), joten Google näkee laitteen IP-osoitteen jo silloin, vaikka kamerakorttia ei avattaisi** | Video käynnistyy mykistettynä, kun kamerakortti avataan; ruudukossa näkyvät vain pikkukuvat. Kameratason saa pois tasovalikosta, jolloin yhteyksiä ei avata. Googlen tietosuojakäytäntö: https://policies.google.com/privacy |
| Kameroiden omistajat | Still-kuvat suoraan omistajan palvelimelta | Vain kamerakorttia tai kamerat-ruudukkoa avattaessa |
| Karttasovellukset (Applen Kartat, Google Maps, Waze, Androidin oma valinta) | Reittiohjeen kohteen koordinaatit (Androidilla myös paikan nimi) | Vain kun käyttäjä painaa reittiohjenappia; tieto siirtyy käyttäjän valitsemalle sovellukselle, jonka omat ehdot pätevät |
| Apple App Store / Google Play | Ostot ja tilaukset (maksu, kuitti) | Kauppojen omat ehdot; rekisterinpitäjä ei näe maksutietoja |
| RevenueCat (RevenueCat, Inc., Yhdysvallat) | Satunnainen käyttäjätunniste, ostokuitit ja ostohistoria, kaupan maa, sovelluksen versio (kohta 3) | Oikeus tarkistetaan jokaisella käynnistyksellä. Ei analytiikkaa eikä mainostunnisteita. Tietosuojakäytäntö: https://www.revenuecat.com/privacy |

Sovellus ei käytä YouTube-tiliä, ei pyydä kirjautumista eikä käsittele käyttäjän YouTube-tietoja.
Linkki "Katso YouTubessa" avaa YouTuben.

### Siirrot EU:n ja ETA:n ulkopuolelle

Tietoja siirtyy EU:n ulkopuolelle, pääasiassa Yhdysvaltoihin. Henkilötietoja käsittelevät
palvelut ja niiden siirtoperusteet:

- **Google (Firebase Cloud Messaging; sähköpostin vastaanotto Gmailissa).** Google LLC on aktiivinen
  osallistuja EU–USA-tietosuojakehyksessä (EU–U.S. Data Privacy Framework). Firebasen
  tietojenkäsittelyehdot sisältävät lisäksi Euroopan komission vakiosopimuslausekkeet
  tietosuoja-asetuksen 46 artiklan mukaisina suojatoimina.
  Lähteet: [Firebase Data Processing and Security Terms](https://firebase.google.com/terms/data-processing-terms),
  [Google: Legal frameworks for data transfers](https://policies.google.com/privacy/frameworks).
- **Cloudflare (Workerit, R2-tallennus ja sähköpostinvälitys).** Cloudflare, Inc. on aktiivinen osallistuja
  EU–USA-tietosuojakehyksessä. Cloudflaren tietojenkäsittelyliitteen mukaan siirrot Yhdysvaltoihin
  tehdään tietosuojakehyksen perusteella; jos sertifiointi raukeaa, käytetään komission
  vakiosopimuslausekkeita (päätös 2021/914).
  Lähteet: [Cloudflare Data Processing Addendum](https://www.cloudflare.com/cloudflare-customer-dpa/),
  [Cloudflare Customer SCC](https://www.cloudflare.com/cloudflare-customer-scc).
- **RevenueCat (ostojen oikeuksien hallinta).** RevenueCat, Inc. toimii rekisterinpitäjän
  henkilötietojen käsittelijänä. Tietojenkäsittelysopimus on osa RevenueCatin vakioehtoja.
  Siirtoperusteena ovat Euroopan komission vakiosopimuslausekkeet (päätös 2021/914, moduuli 2:
  rekisterinpitäjältä käsittelijälle). Lähteet: [RevenueCat DPA](https://www.revenuecat.com/dpa),
  [RevenueCat Privacy Policy](https://www.revenuecat.com/privacy).
- **Muut palvelut** (Apple, GitHub Pages, OpenFreeMap, Amazon Web Services, NOAA, YouTube,
  kameroiden omistajat) näkevät IP-osoitteen tavallisessa verkkoliikenteessä ja käsittelevät sitä
  omien tietosuojakäytäntöjensä mukaisesti.

## 5. Laitteeseen tallennettavat tiedot

- Omat paikat, viimeksi tunnettu hälytysruutu ja paikkojen nimet ilmoituksia varten sovelluksen
  omassa tallennuksessa. iPhonella nimet myös sovelluksen jaetussa tallennuksessa, jotta
  ilmoituslaajennus voi lisätä nimen ilmoitukseen.
- Asetukset sovelluksen sisäisessä tallennuksessa.
- Välimuisti: säädata ja karttatiilet.

## 6. Varmuuskopiot

Laitteen omat varmuuskopiot voivat sisältää yllä mainitut tiedot: iPhonella iCloud- tai
tietokonevarmuuskopio, Androidilla Googlen automaattinen varmuuskopio. Varmuuskopiot ovat
käyttäjän omalla tilillä; rekisterinpitäjä ei näe niitä.

## 7. Ei seurantaa

Ei analytiikkaa, ei mainontaa, ei mainostunnisteita, ei seurantaa sovellusten tai
verkkosivustojen välillä eikä seurantaevästeitä. Virheilmoitukset (kohta 3) eivät sisällä
tunnistetta, eikä niitä voi yhdistää laitteeseen tai käyttäjään.

## 8. Käyttäjän oikeudet

Koska tiedot ovat pääosin vain laitteessa, käyttäjä hallitsee niitä itse:

- Omat paikat voi poistaa yksitellen sovelluksessa.
- Hälytysten kytkeminen pois peruu ilmoitusaiheiden tilaukset.
- Sovelluksen poistaminen poistaa kaikki laitteeseen tallennetut tiedot ja mitätöi
  FCM-tunnuksen.
- Sijainti- ja ilmoitusluvan voi perua laitteen asetuksista.
- Ostot ja tilaukset hallitaan ja perutaan Apple- tai Google-tilillä.
- RevenueCatiin tallennettujen ostotietojen poisto: lähetä ostokuitin tilausnumero (Applen
  Order ID tai Googlen GPA-alkuinen tilausnumero) osoitteeseen support@suniapps.com.
  Rekisterinpitäjä poistaa asiakkaan tiedot RevenueCatista. Kaupan omat kuitit säilyvät
  Apple- tai Google-tililläsi kaupan käytäntöjen mukaan.

Käyttäjällä on oikeus saada tietoa hänestä käsiteltävistä tiedoista, pyytää tietojen oikaisua
tai poistoa, vastustaa käsittelyä ja tehdä valitus valvontaviranomaiselle (Suomessa
tietosuojavaltuutetun toimisto, tietosuoja.fi). Pyynnöt: support@suniapps.com. Rekisterinpitäjä ei
pysty yhdistämään ilmoitusaiheita tai IP-osoitteita yksittäiseen käyttäjään.

## 9. Lapset

Sovellusta ei ole suunnattu alle 13-vuotiaille, eikä siinä kerätä tietoisesti tietoa lapsista.

## 10. Muutokset

Selostetta päivitetään, kun sovelluksen tietojenkäsittely muuttuu. Ajantasainen versio on
osoitteessa https://suniapps.com/aurora/privacy/ (suomeksi https://suniapps.com/fi/aurora/privacy/).
Olennaisista muutoksista kerrotaan sovelluksen päivitystiedoissa.
