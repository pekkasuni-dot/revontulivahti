# Julkaisukorjaukset vaihe 5 (22.11.2026)

Toimeksianto: "Päätökset 68–71 ja toimeksianto" (claude.ai-artefakti), osa B vaihe 5. Kohtanumerot = Julkaisutarkistus 2.
Haara `claude/vigilant-archimedes-uftifj`. Päätettävät asiat on merkitty **PÄÄTETTÄVÄ**.

## 1. Hälytysalue (4.9) – tehty

- Yksi vakio `AuroraCore.ALERT_REGION` = {58–72 °N, 1 °W – 35 °E}; hälytysajo käyttää samaa (`FCM_ALERT_CFG.region`).
  Ruutu kuuluu alueeseen, kun sen eteläreuna on [58, 72) ja länsireuna [−1, 35) -> samat 1 008 ruutua kuin ennen.
- `alertTopicsFor` ei tilaa aiheita alueen ulkopuolelle. Hälytykset-näkymä: kytkimen alla "Hälytysalueen ulkopuolella ·
  ei hälytyksiä" ja alla selitys "Hälytykset toimivat toistaiseksi alueella 58–72° N, 1° W – 35° E". Asetusten yhteenveto
  laskee vain alueen paikat.

### Laajennus ECMWF:n alueeseen – PÄÄTETTY 22.11.: ei laajenneta ensimmäisessä julkaisussa (päätös 77)

Mitattu nykyinen ajo (19.35 UTC 21.11., run 44941725062): laskenta 2 s (1 008 ruutua, mallien haku mukana), lähetys
414 viestiä 19 s (25/s). Viestit = ruudut, joissa ehto täyttyy × kielet (3) × luokat.

| Vaihtoehto | Ruutuja | × nykyinen | Aiheita (3 kieltä × 2 laukaisinta × 3 luokkaa) | Laskenta (arvio) | Viestit huippuyönä (arvio) |
|---|---|---|---|---|---|
| Nykyinen 58–72 N, 1 W – 35 E | 1 008 | 1 | 18 144 | 2 s | ~400 -> 16 s |
| Islanti, Huippuvuoret, Kuola 58–80 N, 25 W – 60 E | 3 740 | 3,7 | 67 320 | ~6–8 s | ~1 500 -> 60 s |
| ECMWF:n revontulivyöhyke 55–80 N, 30 W – 60 E | 4 500 | 4,5 | 81 000 | ~8–10 s | ~1 800 -> 75 s |
| ECMWF:n koko alue 55–85 N, 30 W – 60 E | 5 400 | 5,4 | 97 200 | ~10–12 s | ~2 200 -> 90 s |

- FCM: aiheiden määrää ei rajoiteta, laitteella enintään 2 000 aihetta (nyt enintään 18 / paikka). Lähetysraja ei tule
  vastaan (FCM ~600 000 viestiä/min projektille); kesto kasvaa, mutta ajo pysyy alle minuuttien.
- Actions-minuutit: ajo 30 min välein pimeällä; +10–75 s/ajo ≈ +1–2 h/kk (julkinen repo: ilmainen).
- Mallisääntö (päätös 36/48, vaadittu = puolet saatavilla olevista, ylös): HARMONIE kattaa 55–73,5 N / 1 W – 35 E,
  ICON-EU 55–70,5 N / 23,5 W – 62,5 E, IL vain Suomen ympäristö. Islanti, Färsaaret, Kuola, Vienan Karjala: ICON-EU +
  ECMWF -> 2 mallia, vaaditaan 1 -> **yksi malli ratkaisee**. Huippuvuoret, Pohjois-Norjan rannikon pohjoispuoli yli
  70,5 N ja 35 E:stä itään yli 70,5 N: vain ECMWF (0,25° ≈ 28 km) -> yksi karkea malli ratkaisee. Ehdotus, jos
  laajennetaan: alueilla, joilla < 2 mallia, Nyt-raja yhtä luokkaa tiukempi tai vaadittu ECMWF + ICON-EU molemmat.
- Lokit ja tila kasvavat samassa suhteessa (state.json ~4–5×, edelleen < 1 Mt).
- Sovelluksessa vain vakion muutos (ALERT_REGION) + palvelimen ruudut; aiheet tilataan itsestään.

## 2. Offline-tunnistus (4.10) – tehty

Vika toistettu ensin: vanha sääntö (viimeisin verkkovirhe > viimeisin vastaus) merkitsi laitteen offline-tilaan yhdestä
NOAA:n verkkovirheestä (testi `tests/net-notice.test.mjs` + `screenshots.mjs --states=yhteys-cors`: vanhalla koodilla
"yksi palvelin merkitsi offline-tilaan"). Playwrightin `fulfill(503)` ohittaa CORS-tarkistuksen, joten selaimen näkemä
tilanne (503 ilman Access-Control-Allow-Origin = "Failed to fetch") toistetaan `abort('failed')`:lla.
Nyt: `AuroraCore.netOfflineFrom`: offline vasta, kun `navigator.onLine === false` tai vähintään kaksi ERI palvelinta on
antanut verkkovirheen eikä mikään palvelin ole vastannut sen jälkeen. Yhden palvelimen virheessä sen lähteen tallennettu
data näkyy ja lähdekohtainen ilmoitus toimii päätöksen 67 mukaan.

## 3. Hälytysajon vahti (4.14) – tehty

`FcmAlerts.dataWatch`: jos alueella on pimeää ja kaikki pilvimallit tai OVATION puuttuvat / ovat vanhempia kuin raja,
`alert-fcm.yml`:n viimeinen vaihe "Vahti (vanha data pimeällä)" päättyy virheeseen (GitHub ilmoittaa epäonnistuneesta
ajosta). Tila ja loki tallentuvat silti. **Tarkistettava mainissa ensimmäisen ajon jälkeen** (vaihe ohitetaan normaalisti).

### Laitteen virheraportointi – PÄÄTETTY 22.11.: oma Worker pelkille JS-virheille (päätös 84, oma PR)

| Vaihtoehto | Mitä lähtisi | Tietosuojaseloste / kaupat | Arvio |
|---|---|---|---|
| Ei mitään (nykyinen) | – | ei muutoksia | Viat tulevat esiin vain käyttäjien palautteesta ja omasta testistä. |
| Firebase Crashlytics | Natiivikaatumiset: pinojälki, laitemalli, käyttöjärjestelmä, sovellusversio, Crashlyticsin asennustunniste (Firebase Installation ID), aika. JS-virheet vain erikseen lähetettynä. | Uusi käsittelijä-tarkoitus (Google, sama DPA kuin FCM); App Privacy "Crash Data" + "Device ID", Data safety "Crash logs" + "Device or other IDs". Suostumus ei pakollinen (oikeutettu etu), mutta selosteeseen. | Helppo (sama Firebase-projekti), mutta WebView-sovelluksen tärkeimmät virheet ovat JS-puolella, joita Crashlytics ei näe itsestään. |
| Oma Worker (Cloudflare) | Vain JS-virheet: viesti, tiedosto:rivi, sovellusversio, alusta (ios/android), ei tunnistetta, ei IP:tä tallenteeseen. | Seloste: "virheilmoitukset ilman tunnistetta"; App Privacy "Diagnostics – not linked"; Data safety "Crash logs / Diagnostics". | Kevyt ja hallittu; vaatii Workerin, rajoituksen (esim. 10/vrk/laite) ja KV/R2-säilön. |
| Sentry tms. | Kuten Crashlytics + JS | Uusi ulkomainen käsittelijä, DPA | Ei suositella (maksullinen yli ilmaiskiintiön, uusi palvelu). |

Suositus: ensimmäiseen julkaisuun "ei mitään" tai oma Worker vain JS-virheille; Crashlytics myöhemmin, jos natiivikaatumisia ilmenee.

## 4. Lisenssit ja lähdemaininnat (4.15) – tehty

- Tietoja ja lähteet -näkymän loppuun "Avoimen lähdekoodin lisenssit": 64 osaa lisenssiteksteineen tiedostosta
  `lib/oss-licenses.json` (91 kt, ladataan vasta avattaessa). Kootaan riippuvuuksista: `node scripts/build-licenses.mjs`
  (package.jsonin dependencies + maplibre-gl ajonaikaisine riippuvuuksineen + käsin Sora OFL, Lucide ISC, Feather MIT,
  Capacitor Swift Package, Firebase Apple / Android SDK ja AndroidX Apache-2.0). Kolmelta npm-paketilta puuttuu
  lisenssitiedosto (bytewise, typewise, murmurhash-js, MIT): teksti MIT-pohjasta package.jsonin tekijällä.
- ECMWF: "© <vuosi> European Centre for Medium-Range Weather Forecasts (ECMWF) · CC BY 4.0" + muutokset + vastuuvapaus
  ("ECMWF does not accept any liability whatsoever for any error or omission in the data, their availability, or for
  any loss or damage arising from their use", käännetty kielittäin).
- DWD: "Datenbasis: Deutscher Wetterdienst · GeoNutzV" + "Muokattu: hila rajattu ja harvennettu, esitetty kartalla"
  (GeoNutzV § 3: muutosmaininta).
- IRF: cameras.json `credit` = "Data from Kiruna allsky camera provided by Kiruna Atmospheric and Geophysical Observatory
  at Swedish Institute of Space Physics under CC BY 4.0." (IRF:n esimerkkilause).
- Lähteet: [ECMWF licences/general](https://apps.ecmwf.int/datasets/licences/general),
  [ECMWF CC BY 4.0 -muistutus](https://forum.ecmwf.int/t/attribution-reminder-under-cc-by-4-for-ecmwf-products-from-the-real-time-catalogue/14480),
  [DWD copyright](https://beobachtungen.dwd.de/dwd_cas/copyright_en), [GeoNutzV § 3](https://www.gesetze-im-internet.de/geonutzv/__3.html),
  [IRF KAGO license](https://www.irf.se/en/forskning/kago/license/). Sivuja ei voitu avata kehitysympäristöstä (verkko
  estetty), vaatimukset tarkistettu hakutuloksista. **Pekka tarkistaa sanamuodot lähteiden sivuilta ennen julkaisua.**

## 5. Tekstikoko (4.18, päätös 74) – tehty, NATIIVI

Simulaatio (`screenshots.mjs --states=tekstikoko-100,tekstikoko-130,tekstikoko-200`, 360 × 640): jokaisen elementin
fonttikoko kerrotaan kuten WebView'n textZoom; mittarina leikkautuvat tekstit ja reunan yli menevät. 100 %: 5 osumaa
(kaikki tarkoituksellisia: piilotettu takaisin-tekstin span, mallipillerin nuoli). 130 %: 15 (Nyt-korttien otsikot
"REVONTU…", "PILVISY…", Kp/Bz-alarivit, kaavion asteikko, tasovalikon "Sumu / Ei saatavilla", näkymien otsikot).
200 %: 45 (sijaintikytkin, Nyt-teksti yli reunan, 7 vrk -taulukko päällekkäin, tasovalikon rivit päällekkäin).
-> **Androidin tekstikoko lukittu**: `MainActivity` `setTextZoom(100)` käynnistyksessä ja `onResume`ssa. iOS: WKWebView ei
skaalaa px-fontteja Dynamic Typen mukaan, ei muutosta. Fonttikokoja ei muutettu (päätös 74).
Simulaatio ei ole sama kuin oikea laite: **tarkistettava Android-puhelimella** (Asetukset > Näyttö > Fonttikoko suurin).

## Puhelimella tarkistettavat

1. Android Dev (uusi käännös): järjestelmän fonttikoko suurimmaksi -> sovelluksen teksti ei kasva.
2. Hälytykset: lisää paikka Islantiin / Etelä-Suomen eteläpuolelle -> "Hälytysalueen ulkopuolella"; aiheet (Kehittäjä) eivät sisällä sitä.
3. Lentokonetila iPhonella: yhteyspalkki "Ei internet-yhteyttä" tulee yhä (kaksi palvelinta epäonnistuu käynnistyksessä).
4. Tietoja ja lähteet: maininnat ja Avoimen lähdekoodin lisenssit avautuvat sovelluksessa (paikallinen tiedosto).
