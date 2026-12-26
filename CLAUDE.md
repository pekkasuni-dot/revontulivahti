# Revontulivahti

## ARCHITECTURE.md (lue ensin, päivitä aina)
- Lue `ARCHITECTURE.md` kokonaan ennen työtä: arkkitehtuuri, päätökset (§4), nykytila (§5) ja säännöt (§8). Se on tiivistelmä; tämä tiedosto on yksityiskohtainen muistio.
- **Päivitä `ARCHITECTURE.md` samaan haaraan ja samaan PR:ään aina, kun päätös, rakenne, työnkulku, tietomalli tai nykytila muuttuu**, myös ilman erillistä pyyntöä. Päivitä myös "Viimeksi päivitetty" -rivi. Jos mikään näistä ei muuttunut, mainitse se raportissa.
- Kun käyttäjä kertoo testin tuloksen (esim. "toimii puhelimella"), kirjaa se nykytilaan.
- Kerro raportissa jokaisesta muutoksesta, onko se verkko- vai natiivipuolta (ks. "Kehitysversio" alla).

## Mikä tämä on
PWA (Progressive Web App), joka näyttää kartalla revontulien
todennäköisyyden ja pilviennusteen Suomessa. Kohderyhmä:
revontulioppaat ja -harrastajat. Julkaistaan GitHub Pagesissa.
**Sovelluksen nimi (2026-10-27, käyttäjän päätös, korvaa "AuroraAwesome"):** i18n.js `app.name`
("Aurora Atlas" kaikilla kielillä 27.11.2026, päätös 69/93; ennen fi "Revontulisää", muut "Aurora Weather") = sivun otsikko (`document.title` `applyI18n`issa),
yläreuna (`<h1 data-i18n="app.name">`) ja Tietoja-ikkunan versiorivi; manifest `name` ja `short_name` "Aurora Atlas" (+ `apple-mobile-web-app-title`; kotivalikon nimi iOS `APP_DISPLAY_NAME`,
Android `app_name`, capacitor `appName` = "Aurora Atlas" kaikilla kielillä, päätös 93 täydennys 27.11.2026; App Storen nimi varattu). Kauppanimi (päätös 104, 29.11.2026): "Aurora Atlas"
kaikilla kielillä molemmissa kaupoissa, ensisijainen kieli en-US (App Store English (U.S.), Play en-US); tunniste `fi.suni.auroraweather` -> OHJE-kaupat.md.
**Päätös 93 (25.11.2026): sovellus Aurora Atlas, Pro-tilaus Aurora Atlas Pro (`pro.buy.title`, docs/KAUPAT-pro-tuotteet.md); tunnisteet ennallaan, suomenkielinen nimi ja kotivalikon nimi päätetään kauppakuvausten yhteydessä (ks. ARCHITECTURE.md).**
Repon nimi, osoite, sw.js:n välimuistinimi, localStorage-avaimet (`rv-*`) ja Cloudflare Worker
`auroraawesome-ajastin` pysyvät ennallaan. Kenttätestin ilmoitusotsikko "AuroraAwesome · kenttätesti"
6.11. asti (vaihto 7.11., MUISTIO-halytykset.md). **Logo (2026-10-28, KORVASI A-monogrammin):** Suni-design systemin
(claude.ai-artefakti "Suni", Kuvakkeet/`aurora.svg`) Aurora Weather -kuvake: yönsininen pohja #0B1630,
revontulikaari #3DF2A0 + himmeä kaari #1E8F68, Suni-tähti (700,300). Lähde (27.11.2026, Aurora Atlas -kuvake, KORVASI Suni-kaaren) `design/icon/aurora_atlas_master.png`
-> `scripts/app-icons.mjs` (iOS, Android, PWA ja `icons/logo.png` = välilehtikuvake + yläreunan logo `<img class="logo">`,
kulmat CSS:llä 7 px; `icons/logo.svg` ja inline-SVG poistettu 27.11.2026).
**YHTEINEN UI-KIT suni-ui (2026-11-02, päätös 31):** repo `pekkasuni-dot/suni-ui`, kopio `vendor/suni-ui/` (ÄLÄ muokkaa käsin: muutos suni-ui-repoon, `npm test` siellä, sitten `node scripts/sync.mjs ../revontulivahti` ja nosta `tests/suni-ui.test.mjs`:n `SUNI_UI`). `<head>` lataa `suni-ui.css` + `themes/aurora.css` + `suni-ui.js` ENNEN omaa `<style>`:ä -> omat säännöt voittavat tasapelit. Kitistä tulevat: tokenit (`--night`, `--surface`, `--surface-raised`, `--line`, `--ink`, `--ink-muted`, `--accent`, `--accent-dim`, `--danger`, `--info`, `--pro`, `--font-sans`, `--glass-*`, `--sheet-*`, `--gbtn-*`, `--press-*`, `--spring*`), Sora (`vendor/suni-ui/fonts/`; vanha `fonts/` poistettu), kytkin, segmentti, välilehdet + `.tab-ind`, pillerit, lasinapit `.gbtn` (pikapalkki `.fab`, ☰, `.menu-opt`) ja `.gbtn-sm` (X, takaisin), painallus `.gb-press` (`SuniUI.installPress`, linssi omana `onPress`), alaikkunan geometria `.sheet` (#info, #layerMenu, .rv-modal), haptiikka (`SuniUI.createHaptics/installHaptics`), `SuniUI.placeTabInd/sheetProgress/snapTarget/fullDragCloses`. Vanhat nimet (`--pal-*`, `--panel`, `--aurora`, `--dim`, `--violet`) ovat aliaksia kitin tokeneihin. Uusi lasinappi -> luokka `gbtn`/`gbtn-sm`, uusi kytkin `[role=switch]` + `.sw-track`, EI omia tyylejä. Lasin päällä `#info,.layer-menu` asettaa `--dim` JA `--ink-muted` (kitin komponentit käyttävät jälkimmäistä). Tarkistus: kuvat ennen/jälkeen pikseleittäin samat 2.11. (erot vain kellonajassa ja animaatioissa). `vendor/` on SW SHELLissä, publish-pagesissa, sync-pagesissa, esikatselussa, build-app.mjs:n DIRSissä ja versiohookissa.
  **Suni-ilme = AINOA ilme (2026-11-02, päätös 31, korvaa 27.10. vaihtoehdon):** värit Suni-design systemistä (claude.ai-artefakti "Suni", tokens.json) suni-ui:n tokeneista (ks. yllä; arvot): `--pal-base` #070E20 (night), `--pal-surface` #0B1630, `--surface-raised` #111F3F, `--pal-text` #F4F7FF, `--dim` #A3AFCB, `--line` #24345A, `--pal-accent` #3DF2A0 (aurora), `--accent-dim` #1E8F68; tilavärit `--danger` #FF6B7A (virheet `#msg.err`, yhteyspalkki `#netBar`, poistonappi), `--info` #5CB8FF (i-napit `--info-color` - käyttäjän päätös 2.11., vanha data, vihjeet, "Valoisaa"), `--pro` #B79CFF (PRO-kyltti ja `.pro-b`-merkit, teksti `--night`). `--violet`/`--pal-highlight` = vanhat nimet, osoittavat `--info`:on. Fontti vain Sora (suni-ui `vendor/suni-ui/fonts/`, ei Google Fontsia -> toimii ilman verkkoa), otsikot 600, isot luvut 300 + tabular-nums. EI vaaleaa teemaa (käyttäjän päätös 2.11.). `?ilme`, `rv-ilme` ja `<head>`-skripti poistettu (`rv-ilme` jää käyttäjille vaarattomana). theme-color, manifesti, capacitor.config.json ja käynnistyskuvat #070E20 (`node scripts/app-icons.mjs`; HUOM: skripti (capacitor-assets) kirjoittaa `AndroidManifest.xml`:n uudelleen ja hävittää `${appIcon}`-muuttujat -> palauta se aina `git checkout android/app/src/main/AndroidManifest.xml`). Datavärit, karttamerkit ja kuvake ennallaan. Tulossa yhteinen UI-kit `suni-ui` (päätös 31), josta komponentit ja tokenit tulevat myöhemmin.

## Tekninen pino
- Puhdas selainsovellus, ei omaa palvelinta eikä tietokantaa.
- **Capacitor-sovellus (2026-10-27, vaihe 1, TestFlight-koe):** `capacitor.config.json` (`fi.suni.auroraweather`,
  `Aurora`), natiiviprojektit `ios/` (SPM) ja `android/` repossa. Sovelluskuori PAKETOIDAAN (`scripts/build-app.mjs`
  -> `www/`, ei repossa; `npm run cap:sync`), ei ladata verkosta; data julkaistulta sivulta (`data-data-base`,
  `dataUrl()`), ei service workeria (`data-native`). build-app.mjs kopioi `@capacitor/core/dist/capacitor.js`:n (`registerPlugin`; natiivisilta ei sisällä sitä -> ilman tätä haptiikka ja Preferences eivät toimineet, korjattu v1.270). Uusi juuritason sovellustiedosto -> lisää myös build-app.mjs:n
  `FILES`/`DIRS`-listaan. Omat paikat sovelluksessa `@capacitor/preferences` (`PLACES_STORE`). Kuvakkeet YHDESTÄ
  lähdekuvasta `design/icon/aurora_atlas_master.png` (1024², ei läpinäkyvyyttä) -> `node scripts/app-icons.mjs` (iOS, Android, PWA
  `icons/icon-*.png`). Käännökset: `ios-testflight.yml` (macos-26, API-avain + automaattinen allekirjoitus, lähetys
  vain mainista) ja `android-aab.yml` (artefakti + mainista automaattisesti Google Playn sisäiseen testiin, `PLAY_SERVICE_ACCOUNT_JSON`); haaralla koekäännös `.github/sovellus-koe.env`.
  Avaimet, vaiheet ja natiiviominaisuuksien lista (Apple 4.2): OHJE-kaupat.md.
  **Kehitysversio "Aurora Dev" (2026-10-30, `fi.suni.auroraweather.dev`, `ios-dev.yml`):**
  `APP_DEV=1 node scripts/build-app.mjs` -> paketissa vain latain `scripts/app-dev-loader.html` + capacitor.js;
  sovellus haetaan käynnistyksessä GitHub Pagesista (main tai `esikatselu/<haara>/`, valinta asetuksissa
  "Kehitysversio / Lähde" `#devSeg`, `renderDevRow`, `window.RV_DEV`, `rv-dev-source`; luettelo
  `esikatselu/luettelo.json` esikatselu.yml:stä), `document.write` samaan dokumenttiin (alkuperä säilyy ->
  natiivilisäosat toimivat), `<html data-dev="<lähde>" data-native data-testbuild>` + `<base href>`;
  ilman yhteyttä "Ei yhteyttä" -näkymä. Tuotantoversio ennallaan. **Välimuisti (2026-11-13):** latain lisää index.html:n omiin `<script src>`/`<link href>`-tiedostoihin
  `?v=<index.html:n tiiviste>` (index.html itse `no-store`) -> ei uutta index.html:ää + vanhaa i18n.js:ää (avaimet raakoina). **2026-10-31:** Xcode-konfiguraatio `Dev` +
  jaettu scheme "Aurora Dev" (tunniste, `APP_DISPLAY_NAME`, kuvake `AppIcon-Dev` = DEV-nauha, `app-icons.mjs --dev-only`),
  käännös `ios-dev.yml` (kutsuu ios-testflight.yml `dev: true`, build = 1000 + oma ajonumero), `?debug` oletuksena
  päällä (latain, kytkin `#devDebugSwitch`, `rv-dev-debug2`). **Android (2026-11-01):** `android-dev.yml` (kutsuu android-aab.yml
  `dev: true`) -> Gradle `-PappDev=1` (`applicationIdSuffix .dev`, manifestin `${appLabel}/${appIcon}/${appRoundIcon}`,
  `ic_launcher_dev*`), APK-artefakti `aurora-dev-apk-<1000+ajo>` + mainista Releases-esijulkaisu `aurora-dev` (pysyvä linkki
  `releases/download/aurora-dev/aurora-dev.apk`, release-job `contents: write`), allekirjoitus repon pysyvällä Dev-avaimella `android/app/aurora-dev.keystore`. **Raportoi jokaisesta muutoksesta, onko se
  verkko- vai natiivipuolen** (natiivi = `ios/`, `android/`, lisäosat, capacitor.config.json, latain,
  build-app.mjs -> vaatii uuden TestFlight-käännöksen; verkko näkyy kehitysversiossa heti mainista/esikatselusta).
  Suhteelliset osoitteet sovelluksessa: `document.baseURI`, EI `location.href` (latain asettaa `<base>`).
  Ks. OHJE-kaupat.md "Kehitysversio".
  **YouTube-tunniste (2026-11-22, päätökset 78 ja 79, KORVAA alla olevan "video aina oman sivun kautta"):** `camEmbedUrl`:
  sivun alkuperä https eikä localhost (Android-sovellus `https://fi.suni.auroraweather[.dev]` = `scripts/android-hostname.mjs`
  `cap sync`in jälkeen vain Androidille, Pages, esikatselu) -> suora youtube-nocookie-iframe; iPhone-sovellus -> lisäosa
  `YouTubePlayer` (`ios/App/App/YouTubePlayerPlugin.swift`, natiivi WKWebView kortin videoalueen päällä, baseURL `https://<bundle id>`,
  JS `ytNativeStart/Sync/Stop`: piiloon liukuman ajaksi ja kun mikä tahansa HTML-elementti peittää videon, elementFromPoint +
  MutationObserver). **Välisivu `embed/youtube.html` POISTETTU 22.11.2026** (puhelintesti läpi molemmilla alustoilla). **Rajapinta AINA
  PÄÄLLÄ (22.11., päätös 83: kytkimet `YT_OPT`/`rv-yt-*` poistettu); varakeino `ytApiFallback`: virhe 153 (IFrame API onError, iPhonella soitinsivun
  viesti `error153`) -> `ytApiOn = false` istunnon ajaksi ja sama kamera vanhalla upotuksella (iOS `basicHtml`).** Soitin `enablejsapi=1&origin`
  + YouTube IFrame Player API (`ytApi`/`ytAttach`, iPhonella natiivisivulla) -> ensimmäinen kuva mittariin ja kameran vaihto samassa soittimessa
  (päätös 82, `ytCanReuse`); esiyhteys `ytPreconnect` (päätös 80, iPhonella `warm()`); lataus liukuman aikana (päätös 81).
  KAIKKI neljä kiinteitä molemmilla alustoilla (päätös 83, ei kytkimiä); mittari Kehittäjä-näkymässä (`#ytPerfDiag`, `rv-yt-perf`). Testit `--states=kamera-upotus,kamera-natiivi,kamera-liukuma` (myös varakeino 153). Android-osoitteen
  vaihto nollaa WebViewn localStoragen asetukset kerran (Preferences säilyy). Testi `--states=kamera-natiivi`.
  **(HISTORIA) YouTube-upotus (2026-10-27, välisivu poistettu 22.11.2026):** video aina oman sivun `embed/youtube.html?id=<11 merkin tunnus>` kautta
  (GitHub Pages, `DATA_BASE + 'embed/...'`, `camEmbedUrl`), joka upottaa youtube-nocookie.comin ja lähettää
  viittaukseksi Pagesin alkuperän - suora upotus capacitor://localhostista antoi virheen 153. `embed/` on
  publish-pages-, sync-pages- ja esikatselulistoissa; sw.js ohittaa `/embed/`. **Lippu (2026-10-27):**
  `fitFlagClear()` siirtää karttaa pisteen valinnassa, jos lippu osuu nappisarakkeeseen tai nimipalkkiin.
- **VERSIO 1.1 DEV-LIPUN TAKANA (2026-12-14, päätös 162):** 1.1:n sovellusmuutokset mainissa vain lipulla `V11.on()` (index.html; Dev = `DEV_BUILD`,
  oletus päällä, Kehittäjä > "Versio 1.1" `#v11Switch`/`rv-v11`, selaimessa `?v11`). Kauppaversiossa aina pois, kunnes `V11.release = true`.
  Uusi 1.1-muutos -> `V11.on()`-ehto (vanha polku säilyy kauppaversiolle; isoissa funktioissa `f_v10`-kopio + ohjaus ensimmäisellä rivillä,
  tekstit `*.v10`-avaimina). `computeNight(…, {oval})` oletus vanha (hälytysajo). Testit `--states=v11-pois,v11-paalla` (V11_STATES saa ?v11).
  1.1-julkaisussa poistetaan `_v10`-funktiot ja `.v10`-avaimet.
  **GFS (1.1):** `CLOUD_MODELS.gfs` `v11: true` -> V11 pois = poistetaan rekisteristä (myös `WIND_SOURCES.gfs`) heti V11:n jälkeen; uusi 1.1-malli -> sama `v11`-merkintä, ÄLÄ lisää omia V11-ehtoja mallilistoihin. Guide käyttää kaikkia rekisterin malleja. Hälytykset eivät käytä GFS:ää.
- **Pro-rajaus (2026-10-28, SUUNNITELMA, maksut EIVÄT käytössä):** `features.js` (juuritaso) = ainoa paikka,
  jossa ilmainen/Pro määritellään: `FEATURES` (taso free|pro, tila live|planned|fieldtest), `LIMITS` (paikat 2/50, päätös 45),
  `isPro()`, `canUse(id)`, `canUseModel(malli)`, `limit(id)`, `setEntitlement()`. `PAYWALL_ENABLED = false` -> kaikki
  auki, ei näkyvää muutosta. index.html: `proGate(id)` mallinvaihdossa, pilvikerroksissa/sumussa ja tuulikorkeuksissa,
  `placesMax()`. Uusi rajattava ominaisuus -> rekisteriin + `proGate`, ÄLÄ kirjoita omia "if pro" -ehtoja.
  Jako, lukitun ominaisuuden ilme (PRO-merkki + alareunan ikkuna), maksut (RevenueCat-suositus) ja kilpailijat:
  MUISTIO-pro.md. Testit `tests/features.test.mjs`.
  **MAKSUT RevenueCatilla (2026-11-23, päätökset 68, 87–89, KORVAA yllä olevan "PAYWALL_ENABLED = false"):** `PAYWALL_ENABLED`
  true, mutta maksumuuri päälle vain `Features.enablePaywall()`:lla = kauppaversio (data-native ilman data-dev) + julkinen avain
  `RC_KEYS[alusta]` (index.html; julkiset avaimet ios/android lisätty 25.11.2026 -> maksumuuri PÄÄLLÄ kauppaversiossa; tyhjä -> kaikki auki) + lisäosa `Purchases` käännöksessä. Oikeus `pro` CustomerInfosta
  (`Features.entitlementFromCustomerInfo`; iOS-passi ostoajasta + 7 vrk, päätös 88 = EHDOTUS), välimuisti `rv-pro-ent`, hinnat
  AINA kaupasta (`priceString`, `Features.matchPackages`), ei kiinteitä euroja. Pro-tilan muutos -> `proStateChanged(was)` (EI
  omia downgrade-ketjuja). Hälytysaiheet vasta `RC.known` jälkeen. SALAISIA avaimia (`sk_`) EI KOSKAAN sovellukseen/repoon.
  Dev: testiosto + `#devRcSwitch` (Test Store `RC_KEYS.test`). Testit `--states=maksut-kauppa,maksut-ilman-avainta`.
  Tuotetekstit `docs/KAUPAT-pro-tuotteet.md`, toteutus ja tarjouskoodit MUISTIO-pro.md osa 10.
  **Aurora Atlas Pro -näkymä (2026-11-26, päätös 95):** Asetusten ylin rivi `#proNavRow` (tila `proStatusLine`), näkymä `#proView`
  (`renderProView`, LM_VIEWS, takaisin Asetuksiin), logon PRO-merkki avaa sen (`openProView`). Tiedot `Features.proStatusFromCustomerInfo`
  (ei omaa tallennusta). Hallitse tilausta: iOS lisäosa `ManageSubscriptions` (StoreKit), Android Play-linkki sku + package. Lukittu
  ominaisuus: `proGate(id, after)` -> onnistunut osto/palautus sulkee ikkunan ja ajaa `after` (avaa ominaisuuden). Pro-tilan muutos AINA
  `proCheck()`/`proStateChanged` kautta (näytetty tila `proShown`; EI `was = Features.isPro()` päättymishetkellä). Pro-tekstit (`pro.*`)
  käännettävä kaikille kielille (check-i18n hylkää englanninkielisen). Testi `--states=kauppa-pro-nakyma`.
  **Aurora Atlas Guide (2026-11-30, päätökset 107–114, SUUNNITELMA, ei ennen julkaisua):** Pron yläpuolinen taso (14,99 €/kk, kausipassi 79,99 €)
  **Guide v3 (2026-12-01, päätökset 142–147, haara `feature/guide`, ei mainissa):** `AuroraCore.guideAnalyze`: aluetaso (`guideBlocks`, 8 suuntaa × 1 h
  renkaat, parhaat 6 lohkoa + omien paikkojen lohkot), pilvisyys = KAIKKIEN mallien mediaani (`guideSky`, sovelluksessa `guideLoadGrids`/`guideCloudsAt`,
  yksimielisyys "x/N mallia"), paikan pilvialue 1/3 oma ruutu + 2/3 sektori (`GUIDE.cloud`, arvot VAIN sieltä; ei säädetä ilman jälkitarkistusta
  `docs/raportit/GUIDE-JALKITARKISTUS.md` + `pipeline/guide_backtest.py`), järjestys taivaan selkeyden mukaan (Kp ja pimeys otsikossa), omat paikat
  kilpailevat (`ownIn`), talvitiesuodatus (`talvitie`, `guide.o.allRoads`), laskenta-ajan katto `GUIDE.scoreMax`. Kokeilukerrokset (pilvisektori, aluekartta, `GUIDE_DBG`)
  POISTETTU (8.12.2026); `guideDebugDraw` piirtää vain reittinauhan lopputilan. Testit `tests/guide.test.mjs`, `--states=guide`,
  `--states=guide-nopeus --guide=iso`. **Päätös 148:** täysin yksimieliset paikat (`guideUnanimous`, `c.unanimous`, vähintään 2 mallia) järjestyksessä
  ensin + merkki `.gd-agree.full`; yksimielisyys EI ole suodatin.
  **Päätös 153 (7.12.2026, KORVAA järjestyksen ja pilvisektorin):** `guidePlan` (suunta = varasuunnitelma, varapaikat ≥ 15 km malleittain,
  `GUIDE.plan` OLETUS-arvot), `places` = helmet kokeilujärjestyksessä + varasuunnitelma (`c.alt`); `guideCloudsAt` palauttaa arvot AINA mallijärjestyksessä (null = puuttuu).
  **Korjaus 8.12.:** helmet vain malleissa selkeistä paikoista ja kaikki aukon tunnille (`guideAtHour`, `best.fixed`), merkki nuppineulana (anchor bottom), paikan tiedot taulukkona `.gd-tab` (`guide.t.*`), näkyvyysanalyysi ilmakuvalla `guideViewOpen`. **Ajoreitti 8.12.:** `workers/reitti` (openrouteservice, salaisuus `ORS_API_KEY`, `deploy-reitti.yml`) -> `ROUTE_API`, `guideRouteLoad`/`guideRouteGeom`, loppumatka `guide-walk` (14.12.: valkoinen katkoviiva); koko reitin haku epäonnistuu -> osuuksittain `guideRouteGetLegs` + `AuroraCore.guideRouteStitch` (epäonnistunut osuus suorana, testi `--states=guide-reitti`; osuudet PERÄKKÄIN + uusinta `AuroraCore.guideRouteRetry` 503/502/aikakatkaisu, ei 422; reittikerrosten piirrossa EI `isStyleLoaded()` vaan `map.style._loaded`); varalla linnuntie. **Päätös 158 (14.12.):** Guidessa ei mahdollisuusprosenttia (ei korttirivi, ei listan %, Paras tunti pelkkä aika) eikä Laavu-riviä, neulat yhdellä värillä (`guideCls`), Säämallit-rivi avautuu pilvisyyksiin malleittain (`agree.mv`, `guide.modelsNow`), varasuunnitelma vain >= `GUIDE.plan.backupMinKm` 50 km nauhan paikoista, enintään `GUIDE.maxPlaces` 4 ehdotusta (+ varapaikka). **Päätös 159 (14.12.):** ei Lähin varapaikka -riviä eikä Muut suunnat -osiota, kortti "Suositus: {suunta}", ylärivi `#guideTop`, pienennys VAIN tiivistelmäkortille (`.gd-min` kortin otsikossa, `guideCardMinSet`/`guide.cardMin`; EI koko ikkunan pienennystä, Pekka 14.12.), reitin ajoajat `guideRouteTimes` (`c.routeMin`, `c.walkM`; valinta yhä linnuntiestä), reitti `GUIDE_PLAN_LAYERS` teiden päälle, ilmakuva zoomista 3, viimeisin analyysi `rv-guide-last` (`guideStore`/`guideRestore`, voimassa seuraavaan klo 12), aikaikkuna `o.window` = [alku, loppu] tunteina 17..29 (`guideWindowRange`, yli 24 = seuraava päivä, oikeat aikaleimat), haptiikka `haptic.tick` (EI omia värinäasetuksia), Guide- ja Analysoi-napin kuvake violetti tutka `svg.gd-radar` (kiinteät värit, Pekan valinta B), näkyvyysanalyysin kuvake silmä `VIEW_ICO` KAIKKIALLA (lippu, Omat paikat, Guide). UI: suosituskortti `guidePlanCardHTML`, reittinauha + skannausanimaatio `guidePlanDraw`/`guideAnimStart` (lähteet `guide-plan`/`guide-anim`). ARCHITECTURE.md §9.12. **TAUOLLA (Pekka 1.12.):** `GUIDE_DATA.url` ei vaihdu v3-tiedostoon eikä koko Lappia ajeta
  ennen kuin parempi pintamalli on testattu. Ratkaisut ARCHITECTURE.md §9.10. Väliaikaiset työnkulut `guide-backtest*.yml` ja `nakyvyys-selvitys.yml` poistettu 9.12.2026 ennen mainia (data haarassa `guide-backtest-data`).
  + analyysityökalu oppaille (parhaat paikat ajoajan sisällä, reitti karttasovellukseen, esilasketut kohdepaikat). Määrittely ARCHITECTURE.md §9
  (päätökset 108–114, korvaavat 107:n eroavat kohdat); Dev-versioon vasta kauppajulkaisun jälkeen. MUISTIO-guide.md = toteutushuomiot.
  **Guide-haarat yhdistetty (2026-12-04, päätös 150):** `feature/guide` = main + Guide v3 + näkyvyystyökalu; esikatselu VAIN haarasta `claude/guide` (samat commitit,
  pushaa molempiin; peili `claude/funny-dirac-j0in1q` poistettu). Guide-päätökset 142–148 (ennen 115–121), näkyvyystyökalu 133 (ennen 121), §9.11 (ennen §9.9).
  YKSI Guide-taso: `Features.canUse('guideAnalysis' | 'visibilityTool' | 'basemapAerial')`, Dev-kytkin "Guide-tila (testi)"; index.html `guideOn()` + `guideOnSync()`
  (EI enää `GUIDE_ON` = DEV_TOOLS). Näkyvyystyökalun `VIEW.fixed` = esilaskennan sääntö (päätös 145: 120° / 10° / 3000 m), säädin 0–12°, >= 68° N koko kehä (`viewFrame().full`, `viewSectorsFull`, profiilin `p.n`). Kuvaustilat `guide*` alkavat testitilassa 'guide'.
  **Guide, versio 2 (1.12.2026, haara `feature/guide`; **mainiin 9.12.2026 PR #355, Pekan päätös; kauppaversiossa kiinni, koska Guide-tuotetta ei ole**):**
  näkyy vain Guide-tasolla (`guideOn()`, päätös 150; myöhemmin Guide-tilaus). Pikapalkin nappi `#guideBtn` (`BTN_STACK`, Oma sijainti -napin alla) avaa oman alapaneelin
  `#guideSheet` (`var guide`, tilat form / pick / results, pysähdyskohdat pieni / puoliväli / koko; EI tasovalikon näkymä). Lähtöpaikka `guide.o.start`
  (own / point / place), kartalta valinta tähtäimellä (`guidePickTap` kartan click-käsittelijässä). Tulokset: DOM-merkit `.gd-mk` (maplibregl.Marker, click
  stopPropagation), `guideFit`, `guideSelect`, avattavat rivit `guideDetailHTML`. Laskenta `AuroraCore.guideAnalyze` (+ `GUIDE`, `guideParking`, `guideGlowClass`;
  testit `tests/guide.test.mjs`); ajoneuvovalinta poistettu; ajoaika ARVIO linnuntiestä. Kohdepaikat `GUIDE_DATA.url` (R2 `guide/kohdepaikat_test.geojson`);
  kiila ja kompassi vaativat kentän `sektori_suunta` (puuttuu 1. testitiedostosta, suuntaa EI arvata). Tekstit `guide.*`. Ratkaisut ARCHITECTURE.md §9.9.
  Testi `screenshots.mjs --offline --states=guide [--guide-file=<tiedosto>]` (tarkat tarkistukset vain puhelinleveydellä ja suomeksi).
  **Näkyvyystyökalu ja ilmakuva (2026-12-03, päätös 149, vaihe 1 = vain Dev, haara `claude/nakyvyystyokalu` -> `feature/guide` 4.12., EI mainissa):**
  taso `guide` features.js:ssä (`isGuide()`, sisältää Pron, EI aukea tilassa Auki), ominaisuudet `visibilityTool` ja `basemapAerial`; Dev-valinta
  Kehittäjä > Pro-tila "Guide" (`#proTestSeg`, testitila `guide`, `guideSync()`; Asetusten `#guideTestSwitch` poistettu 13.12.2026). Laskenta VAIN aurora-core.js (`VIEW`, `viewAnalyze`, `viewFilter`, `parseGeoTiffAsync`;
  testit `tests/nakyvyys.test.mjs`), aineistot Paitulin WCS:stä ilman avainta (`VIEW_SRC`: MML korkeusmalli 10 m + Luke VMI keskipituus 16 m,
  `scalefactor=1`), Web Worker `viewWorkerGet` (varalla pääsäie). UI index.html: `openViewTool`, `#viewPanel`, `#viewTip`, tasot `VIEW_LAYERS`
  (reorderAllLayersin lopussa), värit `VIEW_STYLE` (lähtöarvot). Säätimien arvoja EI tallenneta. Ilmakuva: `MML_API` -> Worker `workers/mml`
  (salaisuus `MML_API_KEY`, julkaisu `deploy-mml.yml`), taso `mml-orto`, valinta `rv-basemap`, `aerialSync()`; Esri VAIN Workerin kautta avaimella (päätös 161: World Imagery Suomen ulkopuolelle, `/esri/`, `ESRI_IMG`, salaisuus `ESRI_API_KEY`; testi hylkää
  Esrin osoitteet sovelluksessa). Testit `tests/mml-worker.test.mjs`, `--states=nakyvyys,nakyvyys-kauppa`. Raportti docs/raportit/NAKYVYYSTYOKALU-1.md.
  **1° ja sulkeutuvat suunnat (2026-12-04, päätös 151; tehty ensin haarassa `claude/nakyvyystyokalu` numerolla 126, haara poistettu):**
  `VIEW.dirs` 181 / `fullDirs` 360, `stepDeg` 1; `viewProfile` laskee `close` (Uint16, suunta × säätimen kulma `viewAngles()` 0–12°, 10 m,
  `VIEW_OPEN_M` = ei sulkeudu). Piirto: täyttö `viewReach` + `viewReachRings(lat, lon, reach, full)` (alle `VIEW.minReachM` 100 m = ei piirretä,
  koko kehällä kierto 359° -> 0°), ääriviiva + asteluku vain `viewFilter`in koko etäisyyden >= 10° sektoreille. Kiinteä sääntö: widest − stepDeg >= 120.
  Säätimen kulma-alueen muutos -> `close` kasvaa automaattisesti. Esilaskenta (5°) siirretään 1°:een erikseen (skripti ei repossa).
  **Ulkoasu, paneeli ja ohje (2026-12-04, päätös 152, KORVAA yllä olevan ääriviivan ja koko kehän työkalussa):** alue monikulmio per suuntajakso
  `viewReachRings` (EI yhtenä kärjen kautta kulkevana kehänä: earcut hävitti 15–25 % alasta, korjaus 4.12.; täyttö #00c8ff 27 % + ulkoreuna 2 px, `VIEW_STYLE` päätetty), erotinviivat `viewSeparators` (katko 1 px, >= 10° koko matkan
  sektorit, ei ±90°:ssa), renkaat `viewRingLines` 200 m / 500 ft pisteviivana, lukemat pohjoislinjalla joka toisessa; tekstien säännöt `VIEW_TXT` (LÄHTÖARVOT:
  alle 80 px -> ei tekstejä, asteluku vain jos mahtuu, ei päällekkäin). `viewFilter` sulkeutumisetäisyyksistä (close > dist). Työkalu AINA 180°
  (`viewAnalyze/viewBBox(..., false)`; koko kehä vain esilaskennalle). Paneeli 100 px: `.vp-head` nimi + arvo, X + i (`#vpInfo` -> `openViewHelp`
  -> Selitykset `data-gl="view"`, `viewHelpHTML`/`viewHelpSvg`, back palaa työkaluun `view.help`). Jalat `VIEW_FT` (`viewUnitSync` setLanguagessa).
  Kartan napautus: kamera avaa kortin, oma paikka siirtää työkalun, tyhjä ei mitään. Tutkapyyhkäisy `viewSweepStart` (`VIEW_ANIM`, ei säätimistä,
  reduced motion -> suoraan). Huomautus + alue aina (`view.none`, jos kaikki < 100 m). Testi `--states=nakyvyys` (myös skene `saari`).
  **Uusiutuminen jakson vaihteessa (3.12.2026, V5, versio 1.1):** uusiutuva tilaus pysyy Prona tallennetun jakson lopun jälkeen 72 h (tieto haettu ennen loppua) / 1 h (tuore tieto), kunnes tuore tila haettu (`features.js` `RENEW_GRACE_*`, `entTimes`); peruttu, maksuongelma ja passi päättyvät tasan. Pron päättyminen EI tallenna mallia eikä tuulikorkeutta (`switchCloudModel(id, {persist:false})`, `setWindLevel(l, {persist:false})`), ja Pron palatessa ne palautuvat. Testi `--states=kauppa-uusiutuminen`.
  **Tuotenimet ja ryhmittely (2026-11-27, päätös 98):** sovelluksessa Pro 7 päivää / Pro 6 kuukautta / Pro 1 vuosi (EI "passi"/"tilaus"
  tuotteen nimenä), uusiutuminen alarivinä; Pro-näkymä Tila + ryhmä ostoa kohti (`items`).
  **Tilan päivitys (2026-11-27, päätös 96):** `proRefreshCi()` (välimuisti mitätöidään + `getCustomerInfo`) etualalle palatessa ja
  Pro-näkymän avautuessa; Applen hallinnassa tehty peruutus ei tuota ostotapahtumaa eikä kuuntelijakutsua.
  **Dev-oletukset (2026-12-13, päätös 156, KORVAA alla olevat oletukset):** Dev-latainversiossa `DEV_TOOLS` AINA PÄÄLLÄ (täydennys 13.12.: kytkin `#devToolsSwitch` ja versionumeron 5 napautusta POISTETTU, vanhat `rv-dev-tools`/`rv-dev-unlock` eivät vaikuta) ja Debug-tila `DEV_DEBUG` oletuksena POIS (`rv-dev-debug2` '1' = päällä; vanhaa `rv-dev-debug`-avainta EI lueta, koska se voi olla '1' aiemmasta kytkennästä; index.html poistaa vanhan lataimen `?debug`in). Testi `--states=dev-testaustila`. **Täydennys 2 (13.12., Pekka):** Asetusten Pro-tila (testi) `#proTestSwitch` ja Guide-tila (testi) `#guideTestSwitch` POISTETTU; AINOA testivalinta = Kehittäjä-näkymän `#proTestRow` (Auki / Ilmainen / Pro / Guide, oletus Ilmainen, piilossa RevenueCat-testikaupassa `RC_DEV_MODE`, vaihto nollaa Dev-testioston `devProTestSet`). **Korjaus 2 (13.12.):** Debug-näkymät (säätöpaneeli, `#dbgMap`, suojakaista, `?debug=44`) lukevat VAIN `DEBUG_UI`/`window.RV_DEBUG_UI` (Dev-lataimessa kytkin, muualla `?debug`), ÄLÄ lue `location.search`ia suoraan; sovellus kirjoittaa vanhan lataimen avaimen `rv-dev-debug` kytkimen mukaiseksi.
  **DEV-VERSION TESTAUSTILA (2026-11-15, päätös 53, KORVAA alla olevat PRO_TEST_UI/data-testbuild-ehdot):** `DEV_BUILD` =
  `<html data-dev>` (Dev-latain) tai selain ilman `data-native` + `?debug`; `DEV_TOOLS` = kehittäjätyökalut (Dev: `rv-dev-tools`, oletus
  pois; selain: `?debug`), `PRO_TEST_UI = DEV_TOOLS`, `DEV_UI = DEV_TOOLS`. Asetuksissa näkyvä `#proTestSwitch` "Pro-tila (testi)" vain
  DEV_BUILD (pois = Ilmainen = kauppaversion näkymä, päällä = Pro, `rv-pro-test`); `#devToolsSwitch` "Kehittäjätyökalut" näkyy vasta
  versionumeron (`#setVersion`, `#appVersion`) 5 napautuksella (`devVersionTap`, `rv-dev-unlock`), vaihto lataa uudelleen. Latain lisää
  `?debug`, index.html poistaa sen ennen lukemista, ellei DEV_TOOLS. `data-testbuild` EI enää avaa testinäkymää (TestFlight-binääri =
  kauppabinääri). Uusi testi-/kehitystyökalu -> `DEV_TOOLS`-ehdon taakse (Kehittäjä-näkymään). Testit `--states=dev-testaustila,dev-kauppa`.
  **Pro-testikytkin (2026-10-28):** asetuksissa osio "Testaus" / "Pro-tila: Auki | Ilmainen | Pro" (`#proTestRow`,
  `renderProTest`, `setProTestMode`, `Features.setTestMode`), muistetaan `rv-pro-test`. Näkyy VAIN kun `PRO_TEST_UI`
  (`?debug` tai testikäännös `<html data-testbuild="1">` = `APP_TEST_BUILD=1 node scripts/build-app.mjs`,
  ios-testflight.yml + android-aab.yml); muuten tila aina Auki eikä tallennettua lueta. Ilmainen: PRO-merkit
  (`.pro-b`: pilvikerrokset/sumu, tuulikorkeudet, mallivalikon mallit), lukitun napautus -> alaikkuna `#proSheet`
  (`openProSheet(id)`, i18n `pro.*`; "Kokeile Pro"/"Palauta ostot" -> "Ostot eivät ole vielä käytössä"), 4. paikka ->
  alaikkuna; tilaan vaihdettaessa ja käynnistyksessä Pro-malli -> ECMWF, kerros -> Pilvet, tuuli -> 10 m.
  Testi `screenshots.mjs --states=pro-toiminta` (+ kuvat pro-asetukset/-ilmainen/-ikkuna/-mallit).
  **Pro-kyltti (2026-10-28):** yläreunan nimen perässä "PRO" (`#proChip`, `renderProChip`) tehostevärillä `--violet`
  (`--pal-highlight` #A893F2) kun `Features.hasProSubscription()`: testitila Pro tai oikea tilaus (ei tilassa Auki).
- Kartta: MapLibre GL JS (WebGL) 3.6.2, **omalta palvelimelta `lib/`**
  (2026-10; cdnjs palautti 3.6.2:lle 404 text/html -> ORB esti, joka
  käynnistys kulutti aikaa; varalla unpkg -> jsdelivr, `loadMapLib()`).
  `lib/` on SW:n SHELLissä ja `publish-pages`/`sync-pages.yml`:ssä.
  **Latausjärjestys (2026-10):** kirjasto ja ensisijainen data (pilvet,
  OVATION, Kp) haetaan RINNAKKAIN; avaruussää, tuuli ja maastovarjostus
  vasta kun pilvet+OVATION valmiit tai `SECONDARY_LOAD_MAX_MS` (15 s)
  kulunut (`startSecondaryLoads()`, `state.secondaryLoads`). Hidas 3G:
  pilvet 61,5 -> 21,2 s. Ks. MUISTIO-lataus.md.
  **Luotettavuus (2026-10, osa B):** KAIKKI datahaut `fetchJSON()`/`netSWR()`
  -kautta (`NET`: aikakatkaisu 15 s, 3 yritystä, taustayritys 30 s -> 5 min).
  Sivu tallentaa vastaukset Cache API:in `rv-data-v1` (sw.js EI poista
  `rv-data*`-välimuisteja); `netSWR` näyttää tallennetun heti ja uuden
  taustalla -> MUUTETTU 2026-10-20 (kuten Windy): `netSWR` hakee AINA verkosta,
  tallennettu vain kun yhteys toimii mutta lähde ei vastaa; ilman yhteyttä
  (`netLooksOffline()`: onLine TAI oma verkkovirhe - iPhone voi väittää onLine=true
  lentokonetilassa) ei dataa. Laiskat askeleet `?run=`-avaimella. Pilvitaso
  oletuksena pois (`state.cloudsOn:false`).
  Lähteiden tila `NET_SRC` -> latausmerkki tason napissa (`NET_BTNS`) ja
  "Ei yhteyttä, näytetään klo 20.15 tiedot" (`renderNetNotice`, `note()`
  palauttaa sen). Yhteyden palatessa/näkyviin tullessa `netRecover()`:
  uudelleenyritykset + pohjakartta uudelleen (`recoverMap`, diff:false).
  **Ilmoitusraja (2026-11-21, päätös 67):** `net.partial` vasta kun näkyvä data on lähdekohtaista rajaa vanhempaa
  (`AuroraCore.NET_NOTICE`: spacewx/ovation 30 min, Kp-minuuttiarvio 60 min, Kp 3 h -tiedostot 3 h, pilvet/tuuli 3 h; ajastin
  `netNoticeTimer`); alapalkin Bz yli 15 min vanhana himmeä ilman korostusta. Uusi lähde -> raja `NET_NOTICE.src`:iin.
  **OVATIONin tuoreus (2026-11-21, Julkaisutarkistus 2):** nykyhetken revontuliarvot vain `ovNow()`:sta (`AuroraCore.ovationFresh`,
  `OVATION_MAX_AGE_MIN` 60 min havaintoajasta); vanha, tyhjä tai ilman aikaa -> Kp-arvio tähdellä VAIN tuoreesta oikeasta Kp:stä (`AuroraCore.kpNowFresh`, ei oletusta), muuten "Ei dataa". Hälytysajo samoin.
  **Offline (2026-11-22, 4.10):** `netLooksOffline` = `AuroraCore.netOfflineFrom(netErrHosts, netLastOk, onLine)`: offline vasta onLine false
  tai >= 2 ERI palvelimen verkkovirhe ilman onnistumista välissä (yksi CORS-virhe ei piilota tallennettua dataa). Testi `--states=yhteys-cors`.
  **Keveys vaihe 2 (2026-11-22, MUISTIO-keveys.md):** kartta `pixelRatio` <= `MAP_MAX_PIXEL_RATIO` (2); tuuli tauolla kun `wpgMapCovered()`
  (täysi infoikkuna, täysi tasovalikko `body.lm-sheet`, Kaikki kamerat; ei vedettäessä) -> uusi peittävä ikkuna lisätään sinne + observeriin;
  kamerakortin ajastin VAIN `camRefreshSet` (yksi kerrallaan, pois taustalla); OVATION-kuva 1 px/ruutu + `raster-resampling: nearest`.
  Mittaus `screenshots.mjs --states=kevyys,kevyys-tausta,ovation-pikseli` (`DPR=3` env = tiheä puhelin).
  **Keveys vaihe 4 (2026-11-23, MUISTIO-keveys.md "Vaihe 4"):** pilvi-, kerros-, sumu- ja tuuliaskeleet TAVUINA (Uint8Array + hakutaulu
  `arr.lut`: `AuroraCore.FIELD_LUT`/`fieldFromGray`/`fieldTag`/`fieldAt`, tuulelle `windLut`) - luettu arvo bitilleen sama kuin
  ennen Float32Array (`tests/field-bytes.test.mjs`). Uusi askelkentän lukija -> `fieldAt` tai `arr.lut`, ÄLÄ lue tavua suoraan.
  PNG-purku Web Workerissa (`pngWorkerGet`, Blob-URL, varalla pääsäie ja canvas). Muistiraja `STEP_MEM` (LRU, aikajanan pituus 26
  askelta; tämän yön tunnit `tonightSteps`/`g.pin` aina muistissa; vain Cache API:ssa olevat askeleet vapautuvat -> uudelleenpurku
  välimuistista, ei verkosta), kerros-/sumuhila vapautuu valinnan vaihtuessa (`stepsFree`). Aikajanan askel EI enää aja
  `reorderAllLayers`ia eikä rajaviivan `setData`a (vain tason lisäys / rajan muutos); askelten latautuminen piirtää infoikkunan
  `scheduleRenderInfo()`-kautta (rAF). Mittaus `screenshots.mjs --offline --mitta --model=harmonie --states=mitta`.
  Uusi datalähde -> käytä samoja funktioita, ÄLÄ suoraa `fetch()`:ia.
  **WebGL-konteksti ja SW (2026-10-25, KATSELMOINTI 2.3 + 2.6):** `webglcontextrestored` ->
  `recoverGLContext()` (CWG/WPG:n kuolleet oliot unohdetaan, tyyli uudelleen `switchMapStyle(..., true)`;
  ilman tätä koko kartta jäi mustaksi). Testi `screenshots.mjs --states=webgl-palautus` (`WEBGL_lose_context`,
  `WEBGL_NOFIX=1` = vertailu ilman korjausta). SW: `controllerchange` lataa sivun uudelleen vain jos sivua jo
  ohjasi SW (`swHadController`) tai päivityspilleriä painettiin (`swUpdateRequested`) -> ensikäynnillä ei
  uudelleenlatausta. Uusi oma WebGL-taso -> nollaa sen tila `recoverGLContext()`:ssa.
  **Ilman yhteyttä kuten Windy (käyttäjän päätös 2026-10-20):** `navigator.onLine`
  false -> tallennettua dataa EI näytetä (`netCacheUsable()`), vain pohjakartta
  (sw.js `rv-tiles-v1`: OpenFreeMap, korkeustiilet, Esri, Google Fonts; verkko
  ensin, max 1500 palaa) + yläreunan yhteyspalkki `#netBar` (`renderNetBar`:
  violetti "Ei internet-yhteyttä", vihreä "Yhteys palasi" 4 s; siirtää ylärivin
  alemmas `--netbar-h`:lla). Osittainen katkos -> `#msg` lähteiden nimillä.
- **Yhteiset laskentafunktiot `aurora-core.js` (2026-10-21):** pimeys
  (`sunAltitude`, `darknessFactor`, `darkPeriod`), OVATION (`parseOvation`,
  `ovationProbAt`, `ovationBilinear`), pilvihilan näytteistys (`sampleGridField`,
  `cloudVisibilityFactor`, `hourCloud`, `buildCloudGridFull`), näkyvyysindeksi
  (`visibilityIndex`), Bz (`bzTrend`, `bzHint` = Tulossa-vihje), Kp (`kpNowInfo`,
  `kpBlockAt`, `kpRows`, `kpRtRows`) ja Tänä yönä (`computeNight`, `nightBest`,
  kuu). Puhtaita funktioita (tila argumentteina), ladataan ennen pääskriptiä
  (`<script src="aurora-core.js">`), sovelluksessa ohuet kääreet (`kpData()`,
  `cloudStepGetter`). Säätövakiot `NIGHT_CFG`/`KP_VIS`/`BZ`/`KP_RT` täällä (sovelluksen
  `NIGHT`/`SPACE_WX`/`KP_RT` lukevat ne). SAMA koodi ajaa hälytykset (Node/Worker) -
  ÄLÄ kopioi kaavoja index.html:ään. Juuritason tiedosto: SW SHELL, publish-pages,
  sync-pages ja versiohook sisältävät sen.
- **Ovaalimalli (2026-12-04, päätös 124):** Tänä yönä / 7 vrk -revontuliarvio = `AuroraCore.ovalVisibility(kp, ovalGeo(lat, lon), t)`
  (Starkov + MLT-siirto 1,5 h + Kp > 5 Gussenhoven-jatko + AACGM 1° taulukko aurora-core.js:ssä), luokat `ovalClass` 15 / 45 / 80,
  arvo × pilvien läpäisy × pimeys kuten ennen. `kpVisibility` jää VAIN Nyt-välilehden OVATION-varapolulle ja vanhalle ntfy-ketjulle.
  Säädöt `OVAL_CFG`/`OVAL_CLASSES`; viiteskripti `scripts/ovaali/ovaali.mjs` = testien vertailu (`tests/ovaali.test.mjs`). ÄLÄ mainitse
  mallien/artikkelien nimiä sovelluksen teksteissä (ARCHITECTURE §8). Kuvaustila `--states=ovaali`.
- **Selvitykset (2026-10-24, ei toteutettu):** pilvet korkeuksittain + kytkentä tuulen
  korkeuteen, sumu/näkyvyys, yöllinen satelliittikuva -> MUISTIO-selvitykset.md
  (suositus: ensin HARMONIE kerroksineen PNG:ksi). Sumutaso toteutettu 2026-10-25 (ks. "Sumu" alla);
  koehaku MUISTIO-selvitykset.md "Koehaku: sumutaso". **Satelliittitaso (2026-10-25 kokeilu, 2026-10-30 tuore kuva, käyttäjän päätös):** Pilvet ja sumu -ryhmän
  6. valinta "Satelliitti" (`CLOUD_OPTIONS` 'sat', Pro `features.js satelliteClouds` fieldtest, `cloudFeature`), MTG FCI IR 10,5 µm
  (`SAT.layer`), TUOREIN 10 min kuva (`satPickTime`, ei viivesääntöä). **EUMETSAT legal affairs 30.10.2026: EUMETViewin
  kuvat CC BY 4.0 viiveestä riippumatta**, maininta "Sisältää muokattua EUMETSAT Meteosat -dataa 2026" (`sat.license`:
  `#satChip` kartalla + `about.eumetsat`); maksullinen lisenssi POISTETTU suunnitelmista. Lähde: `SAT_API` (Worker
  `workers/satelliitti`: cron 5 min -> uusi kuva R2-säilöön `auroraawesome-sat`, sovellus lukee `/sat/ir105/latest.json`
  + `.png`; julkaisu KÄSIN `deploy-satelliitti.yml`, säilö luotava ensin; osoite kirjoitetaan `SAT_API`:hin) tai
  `SAT_DIRECT` (PÄÄTÖS 85, 2026-11-23, KORVAA 31.10.: vain verkkoversiot = ei `data-native`, ja Dev = `data-dev`;
  `data-testbuild` ja `?sat=1` EIVÄT enää salli suoraa hakua -> kauppaversio ja TestFlight eivät hae EUMETViewistä;
  Worker ei vastaa -> viimeisin tallennettu kuva `satPngCached` aikaleimoineen + ilmoitus `NET_NOTICE.src.sat` 30 min,
  testi `screenshots.mjs --states=sat-kauppa-varapolku`). Satelliitti-Worker (3.7): ohitus jos kuva alle 10 min vanha,
  tasokohtainen GetCapabilities (varalla koko), `caches.default` (tehoaa vain omalla verkkotunnuksella). Tuotannon
  puhelimet eivät hae EUMETViewistä (SAT_API tyhjä -> "Ei saatavilla"). Uusin aika GetCapabilitiesista
  `cache:'no-store'`, välimuisti `SAT.capsMaxAgeMs` 3 min, tarkistus `refreshMs` 2 min -> uusi 10 min kuva näkyy
  viimeistään ~5 min julkaisusta. **Satelliittitila (2026-10-31, käyttäjän päätös: havainto, ei ennuste):** `body.sat-mode`
  (`satSync`): aikajana, ajankohta ja säämallin pikavalinta piilossa, kuvan aika "Satelliitti 19.40 · 25 min sitten"
  + lisenssirivi aikajanan tekstirivin paikalla (`#satChip`, `bottom: --row-bottom`, sama fontti ja halo kuin `#timeLbl`),
  mallin aluerajaa ei piirretä (`renderCloudBounds`), oma kattavuus viivoituksena (`sat-nodata`), revontulet nykyhetki;
  tunti talteen `satImg.hourSaved` -> pois siirryttäessä `setHour` takaisin, aikajana samassa kohdassa (testi
  `screenshots.mjs --states=sat-tila`). `deploy-satelliitti.yml` luo R2-säilön itse (`r2 bucket create`, continue-on-error) ja tarkistaa latest.jsonin. **KÄYTÖSSÄ 2026-10-30:** `SAT_API` = `https://auroraawesome-satelliitti.pekka-suni.workers.dev` (Worker + R2 julkaistu, cron */5) -> kauppasovellus ja verkko lukevat kuvan Workerilta; jos Worker ei vastaa ja `SAT_DIRECT`, varalla suora EUMETView-haku (`satLoad` `direct`).
  `satActive()` = pilvet päällä + valinta sat; `satSync()` (populateCloudLayerPanel, toggleClouds) käynnistää/pysäyttää
  haun; `cloudMapSource` -> null (ei pilvihilaa), kuva `sat-img` + viivoitus `sat-nodata` pilvien kohdalla; lippu
  "Satelliitti 11.50" / "Ei satelliittidataa tällä alueella" (`satSel`, `satNoDataAt`); aikajana ei vaikuta kuvaan.
  Testit `tests/satelliitti.test.mjs`, kuvaustilat `sat-valikko`, `sat-ir`, `sat-ir-laaja`, `sat-raja`.
  Ks. MUISTIO-selvitykset.md "Satelliittitaso: tuore kuva". Tänä yönä/7 vrk -kaavion selitteet kaavion sisällä omilla
  riveillään kaistan yläpuolella vasemmassa reunassa (`NIGHT_CHART.labH`, `G.bands`).
- **Kauppaversion hälytykset, vaihe 1 toimituskerros (2026-11-02, päätökset 29 ja 30, haara `claude/halytykset-fcm`):**
  `@capacitor-firebase/messaging` (iOS SPM symlink `capacitor.config.json experimental`, AppDelegate välittää APNs-tunnuksen,
  `App.entitlements` aps-environment, build-vaihe "Firebase-asetukset" kopioi `GoogleService-Info.plist`in VAIN jos käännös
  kirjoitti sen salaisuudesta; Android `google-services.json` salaisuudesta, kuvake `ic_stat_aurora`, kanava `aurora`).
  Sijaintiruutu = FCM-aihe `al<ver>_<kieli>_<i>_<j>` (kielet fi/en/zh/es/fr, es ja fr omina 26.11.2026) (`AuroraCore.ALERT_CELL` alustava 0,5° × 1°, `alertCell/alertTopic/
  alertTopicsFor/alertTopicDiff`, testit `tests/alert-cells.test.mjs`); koon muutos -> nosta `ver`. Puhelin tilaa aiheet itse
  (`alertsSync`), palvelimelle EI paikkoja, koordinaatteja eikä tunnusta. Asetukset > Revontulihälytykset (`#alertsSection`,
  `renderAlerts`, Pro `Features.canUse('alerts')`, lupaselitys `openPlaceDlg` + `onCancel`, oma sijainti + Omat paikat kytkimillä,
  tallennus `rv-alerts` / `rv-alert-topics` PLACES_STOREen). Oma sijainti päivittyy avautuessa/näkyviin palatessa (`alertsRefreshOwn`,
  vain jos sijaintilupa jo annettu). Napautus (data `cell`, `view`) -> `alertsOpen`. Lähetys palvelimelta `alerts/fcm.js`
  (palvelutili -> JWT RS256 WebCryptolla -> FCM HTTP v1; Node + Worker), testi `fcm-testi.yml` / `scripts/fcm-test.mjs`,
  salaisuudet `FCM_SERVICE_ACCOUNT`, `FIREBASE_IOS_PLIST_B64`, `FIREBASE_IOS_DEV_PLIST_B64`, `FIREBASE_ANDROID_JSON_B64`
  (OHJE-fcm.md). Simuloitu testi `screenshots.mjs --states=halytykset`. EI hälytyslogiikkaa (vaihe 2, 7.11. jälkeen);
  `ALERT_CFG` ja `aurora-alerts.js` ennallaan. ntfy ei kauppaversioon.
  **Hälytysajo (2026-11-07, päätös 38, PR #188):** `.github/workflows/alert-fcm.yml` (ajastin 30 min + varajastus 1 h + vahti)
  -> `scripts/alert-fcm.mjs --gate` (poistuu, jos ei pimeää eikä Tänä yönä -ikkunaa klo 16-22 ruudun aikaa,
  `AuroraCore.tonightWindow`, `FcmAlerts.runNeed`) -> laskenta `--outbox` -> tila orpohaaraan `halytys-fcm-tila`
  (force-with-lease, GITHUB_TOKEN) -> `--send-outbox`. Push epäonnistuu -> ei lähetystä. Lähetys vain mainista ja kun
  repon muuttuja `ALERT_FCM` = on. Ajastin (11.11.): `alert-fcm.yml` Cloudflare-ajastimessa 30 min (xx.05/xx.35), `alert-dryrun.yml` pois ajastuksista
  (vain käsiajo). Vanha ntfy-ketju (`alert-dryrun.yml`) jää tiedostona, kunnes FCM on lähettänyt ensimmäisen
  hälytyksen. Android-palaute: `rv-alert-pending-native` + `fbRetry` (36 h), postilaatikkoon vain luvalla (`fb.perm`),
  kylmäkäynnistyksen napautus `MainActivity.onCreate`.
  **Hälytysasetukset (2026-11-10, päätös 39):** Asetuksissa rivi `#alertsNavRow` + yhteenveto `alertsSummary()`, alanäkymä
  `#alertsView` (LM_VIEWS, `.lm-back data-back="settingsPanel"`), lupa `alertsCheckPerm()`, Avaa asetukset vain iOS (`app-settings:`,
  AppLauncher), Android paikallisella lisäosalla `AppSettings` (`AppSettingsPlugin.java`, rekisteröinti `MainActivity`, 10.11.;
  vanha käännös ilman lisäosaa -> ohjeteksti). Kehitystiedot (aiheet, kokeiluvaihe) vain `PRO_TEST_UI`. Testi `--states=halytysasetukset`.
  **Kehittäjä-näkymä (2026-11-11, päätös 43):** Asetusten viimeinen rivi `#devNavRow` "Kehittäjä ›" (vain `DEV_UI` = PRO_TEST_UI tai
  `data-dev`) -> `#devView` (LM_VIEWS, takaisin Asetuksiin): Pro-tila, Lähde (valintarivit `.dev-opt` `#devSeg`:ssä, main ensin), Debug-tila
  (Dev-latain `rv-dev-debug2` -> `?debug`: säätöpaneeli + `#dbgMap`), Haptiikkatesti (`hapticTest`, suora Haptics + `AppSettings.feedback`), YouTube-mittari.
  22.11.2026 (päätös 83) POISTETTU: Natiivi tasovalikko, Napautusalueet-kytkin, Turva-alueet (testi). Uusi testirivi ->
  `#devView`iin, EI Asetusten päänäkymään. Testi `--states=kehittaja`.
  **Androidin alareuna (2026-11-11, 2. korjaus):** `--sab = max(env, --safe-area-inset-bottom, --sab-native)`; `sabFix()` asettaa
  `--sab-native`: natiivi mittaus `AppSettings.insets()` (overlap dp) tai vanhalla käännöksellä 48 px, kun --sab 0 ja WebView kattaa näytön.
  ÄLÄ päättele CSS-muuttujan olemassaolosta, että arvo on oikea (latain siirsi 0px, OPIT.md). Alareunan elementit AINA `var(--sab)`.
  **Oma sijainti säilyy (2026-11-11, päätös 40):** viimeksi tunnettu ruutu `rv-alert-lastcell` (`alerts.lastCell`, ruutu + keskipiste)
  pitää oman sijainnin tilattuna, kunnes uusi paikannus korvaa sen; `alertsRefreshOwn` paikantaa avautuessa; kytkin = tallennettu `own`.
  Testi `--states=halytys-sijainti`.
  **FCM-tunnuksen tiiviste (30.11.2026, Julkaisutarkastus 3 V7):** `rv-alert-token` aihelistan vieressä; `alertsSync` -> `alertsTokenCheck`: eri tunnus
  (palautettu tai uudelleen asennettu sovellus) -> `alerts.topics` nollataan ja kaikki tilataan uudelleen. Hälytykset päällä ilman ilmoituslupaa ->
  varoitusrivi + Salli ilmoitukset (`alertsNoPerm`, `alertsAllow`). Sijaintivirhe `locate.err1.ios/.android` alustan mukaan (K1, ÄLÄ mainitse toista alustaa UI-tekstissä).
  Workerien `[observability]` pois (K7): tietosuojaseloste lupaa, ettei IP-osoitetta tallenneta -> ÄLÄ kytke Workers Logsia päälle käyttäjäpyyntöjä palveleville Workereille.
  **Hälytystyypit (2026-11-11, päätös 42):** Tänä yönä -hälytys POISTETTU (sovelluksen välilehti säilyy). Nyt ja Tulossa = sama
  ilmoitus (`alert-texts.js` `title`/`body`), tyyppi vain datassa (`kind`). Tiheysraja 2 h ruutua kohti (`FCM_ALERT_CFG.minGapH`, tila `s.last`,
  `migrateCell`). Data `r_*` = sääraportti (`alerts/fcm.js reportData`); napautus -> Nyt-välilehti + `#alertSurvey` sääraportti
  (`fbShowSheet`), kysely samassa ikkunassa sääntöjen mukaan. Täsmennys 11.11.: raportti ja kysely VAIN napautuksesta
  (`fbSheetOnTap`), ei sovelluksen avauksesta; EI lueta iOS:n toimitettuja eikä Androidin natiivia postilaatikkoa. Testit `tests/fcm-alerts.test.mjs`, `screenshots.mjs --states=napautus-kysely*`.
  **Herkkyys (2026-11-15, päätös 56, Pro `alertThresholds`):** luokat h/n/v (`AuroraCore.ALERT_SENS`: Nyt 12/25/40 %, Bz −1,0/−2,2/−3,5 nT,
  etelä 15 min), aiheet `al2_<kieli>_<i>_<j>_<now|bz>_<h|n|v>`; puhelin tilaa oman luokan + tiukemmat, palvelin lähettää vain tiukimpaan
  ylittyneeseen (`alerts/fcm-alerts.js` `levelQuiet`/`markSent`, tila `s.lv` + `s.coming[l]`). Tiheysraja ruutu × luokka (sama tai tiukempi
  2 h). Lähetys 25/s + `sendWithRetry` (429/5xx). Sovellus: Herkkyys-osio (`alertsSensHTML`, `sensSlide`, `rv-alerts.sens`), raportin
  välilehdet (`fbReportTabs`, `localNowIdx`, `fbRenderTab`). Testit `tests/alert-cells`, `fcm-alerts`, `fcm`, `--states=herkkyys`.
  **Hälytyspalvelimen korjaukset (2026-12-02, päätökset 116–118, Toimeksianto 1; KORVAA yllä: OVATION-raja 5 %, "Bz estää Nyt 2 h", tiheysraja ruutu × luokka):**
  `FCM_ALERT_CFG`: `coming.ovationMin` {h 8, n 15, v 26} % (palvelimen asetus, EI `ALERT_SENS`; hälytys tiukimpaan luokkaan, jonka Bz- JA
  OVATION-raja täyttyvät, `ovationLevel`), `anyGapMin` 60 (kaikki ruudun ilmoitukset), `minGapH` 2 saman tyypin sisällä (tila `s.lt[now|bz][h|n|v]`,
  `s.la` viimeisin, vanha `s.lv` -> `migrateCell`), `nightMax` {h: 4, n: 4} (yökatto ruudun Herkkä- ja Normaali-lähetyksistä yhteensä, `s.nc`; Varma EI kuulu kattoon: ei lasketa eikä estetä, luokka ilman arvoa = ei kattoa), `minModels` 2 (Nyt).
  Lähetysluvan päättää AINA `sendBlock` ('' | cap | gap | same) ja kirjaa `markSent`; estetty Bz ei kuluta siirtymää. Yön vaihtuessa `nightReset`:
  Bz-tila pois ja laskuri nollaan (uuden yön ensimmäinen etelässä oleva ajo = siirtymä). Elinaika `fcm.ALERT_TTL_SEC` 60 min. Pilvimallit
  `CM.fallbackGetJSON` (Pages 1 x 8 s -> `data.suniapps.com`, loput haut R2 edellä; loki `dataSrc`). Loki: `diag.blocked`, `diag.sw` (v, Bs, v × Bs,
  OVATIONin aika; vain diagnostiikka). Valvonta: ajastin-Worker `watchAlerts` (schedule.js `ALERT_WATCH`, `watchDecide`, `alertAreaDark` = sama ehto kuin
  `runNeed`; alue kopioitu, testi vertaa), sähköposti Cloudflare `send_email` + tila KV `VALVONTA`, sidonnat julkaisussa vain kun repon muuttuja
  `AJASTIN_VALVONTA` = on; osoitteet Workerin salaisuuksina (`ALERT_MAIL_TO/FROM`), testi `ALERT_MAIL_TEST`. Simulaatio `scripts/halytys-simulaatio.mjs`,
  raportti docs/raportit/HALYTYSSIMULAATIO-1.md. Viestin muoto ja aiheet EIVÄT saa muuttua (kaupan 1.0 lukee ne).
  **Bz vain tuoreena (2026-12-11, päätös 154):** Bz-hälytys lähtee vain, kun Bz on tuore samassa ajossa (`bzLv != null`); odottava tila säilyy katkon yli. Raportin `south` vain tuoreesta. Loki `diag.bzv.bzAt/btAt`. Testi `tests/fcm-alerts.test.mjs` "päätös 154".
  **Hälytysalue (2026-11-22, 4.9):** `AuroraCore.ALERT_REGION` = ainoa aluevakio (sovellus + `FCM_ALERT_CFG.region`); `alertTopicsFor`
  ohittaa alueen ulkopuoliset paikat, Hälytykset-näkymä näyttää `alerts.outside`/`alerts.region`. Laajennus = vakion muutos (MUISTIO-julkaisukorjaukset-5.md).
  **Hälytysajon vahti (2026-11-22, 4.14):** `FcmAlerts.dataWatch` -> `alert-fcm.yml` viimeinen vaihe punaiseksi, jos pimeällä kaikki mallit tai OVATION vanhoja.
  **Ilmoitusteksti (2026-11-18, käyttäjän päätös):** Nyt "Revontulia voi näkyä alueellasi", Bz (`coming`) "... alueellasi pian"
  (`alert-texts.js` `title.coming`, `alertTexts`), runko "Avaa revontuliraportti napauttamalla." (ei "Nyt tai pian").
  **Paikan nimi ilmoitukseen (2026-11-18, päätös 61, vaihe 1):** taulu ruutu -> nimet laitteessa (`AuroraCore.alertNameTable`,
  index.html `alertNamesSync` -> Preferences `rv-alert-names`, oma sijainti ensin); Android `AlertMessagingService` lisää nimen otsikon
  alkuun (`titleWithNames` = `AuroraCore.alertTitleWithNames`: "A: t", "A, B: t", "A + n: t"); palvelin vain `mutable-content: 1`.
  Vaihe 2 (iOS): laajennus `ios/App/NotificationService` (bundle `fi.suni.auroraweather[.dev].NotificationService`), App Group
  `group.fi.suni.auroraweather[.dev]` (build-asetus `RV_APP_GROUP`, Info.plist `RVAppGroup`, entitlements tuotanto/Dev erikseen, koska
  ios-testflight.yml allekirjoittaa arkiston ad hoc -tiedostoilla: laajennus ensin), sovellus kirjoittaa taulun `AlertActions.setAlertNames`.
  Uusi natiivikohde -> lisää myös työnkulun allekirjoitukseen. Testi `tests/alert-names.test.mjs`.
  **Raportti selattavaksi, kartta seuraa (2026-11-17, päätös 60, KORVAA päätöksen 42 Nyt-välilehden ja päätöksen 56 ruutusivut):**
  napautus ei avaa infoikkunaa (`alertsOpen` sulkee valikot/infoikkunan, `alertsTap` ilman 400 ms odotusta); sivu kohdetta kohti
  (`fbReportTabs`, `alertTargetPts`; saman ruudun paikat omina sivuinaan); `fbFocusPage` keskittää kohteen raportin yläpuolelle
  (`padding.bottom` = raportin `offsetHeight` + 12, uudelleenmittaus sivun vaihdossa, `prefers-reduced-motion` -> `jumpTo`), sulku
  `fbMapPadReset`; `fitFlagClear` ei toimi raportin aikana. Ryhmä: iOS `thread-id` `rv-alerts` (`ALERT_THREAD`), Android `GROUP` + yhteenveto.
  **Sivut ilmoituskeskuksesta (2026-11-19, päätös 62, KORVAA päätöksen 60 sivujen kokoamisen):** sivu hälytysilmoitusta kohti
  (`AuroraCore.alertPages`: napautettu + `fbDelivered` = FirebaseMessaging.getDeliveredNotifications, avain aid|sentAt, napautettu
  ensin, muut uusin ensin), saman ruudun kohteet samalla sivulla nimillä (`fbPage`), "2 / 5" (`#asTabPos`), nähty sivu -> `fbAdd` +
  `fbRemoveDelivered` (Androidilla myös yhteenveto `rv-alerts`), kysely sivukohtaisesti. Android: `AlertMessagingService` laittaa datan
  extras-kenttiin, tunniste `rv-alert:<aid>|<sentAt>`. `fbReportTabs`/`localNowIdx` poistettu. Testi `tests/alert-pages.test.mjs`.
  **Raportin korostus (2026-11-20, päätös 63):** Mahdollisuus- ja Bz-rivi lievällä aurora-sävyllä yhtenäisenä palkkina (`.as-hi`,
  `.as-rep` ilman sarakeväliä), kun arvo ylittää käyttäjän NYKYISEN luokan rajan (`AuroraCore.alertReportHighlight(r, alertSens())`,
  samat `nowLevel`/`bzLevel` kuin palvelimella; ilmaisversio/ei valintaa -> Herkkä). Ei muita rivejä, ei lihavointia, ei selitettä.
  **Täydennys 20.11.:** Bz-rivi "Bz (10 min)" = `r_bzm` (palvelin `bzTrend.mean`, `REPORT_KEYS`), minuuttiarvo `r_bz` jää dataan mutta ei näy;
  puuttuu -> "–". Selitykset `GLOSSARY` `bz10` (kaavion `bz` ennallaan), raportin i-napista sama KOKO Selitykset-näkymä (`#alertInfoBtn` -> `#alertGl`, `fbGlShow`: kaikki `GLOSSARY`-kohdat `glSectionHTML`:llä, otsikko `gl.title`, `.sc-back` `#alertGlBack`, vieritys `bz10`-kohtaan, `#alertSurvey.gl-open` täysi korkeus). Takaisin-nuoli vain Selityksissä (`#alertSurvey:not(.gl-open) #alertGlBack{display:none}`).
  **Rivit aina samat (21.11.):** `fbRenderReport` näyttää kaikki arvorivit aina, puuttuva "–" (Kohde vain jos nimi); palvelimen `sw.south`
  (bzTrend.southMin) kaikkiin hälytyksiin -> `r_south` myös Nyt-hälytyksessä (Bz ei etelässä = 0).
  **Bz-pilvisääntö mediaaniksi (2026-11-22, päätös 74, KORVAA päätöksen 49 Bz-pilvisäännön 2/4):** `cloudMedianRule` (alerts/fcm-alerts.js):
  mallien parhaiden hetkien (+30/+45/+60) pilvisyyksien mediaani <= 61,25 %, vähintään 2 mallia (`CLOUD_MIN_MODELS`); Nyt-ehto ennallaan.
  Raportin "Pilvisyys (mediaani)" = sama mediaani (Bz) / lähetyshetken mediaani (Nyt) (Mahdollisuus = need:nneksi paras malli, EI mediaani -> ei merkintää); Säämallit-rivi poistettu (ok/avail jäävät viestiin); selite
  `gl.cloudsMedian` (`GLOSSARY` clouds `extra`); loki Bz-riville `clouds` {cl, cf, at, med}. Testit `tests/fcm-alerts.test.mjs` "päätös 74".
  **REVONTULIKYSYMYS POISTETTU (2026-11-21, päätös 73, KORVAA alla olevat palautenappi-, varakysely- ja palautekuvaukset):** raportissa
  ei nappeja eikä kyselyä, Hälytykset-asetuksissa ei Palaute-osiota, sovellus ei lähetä palautetta eikä luo asennustunnistetta
  (vanhat avaimet `ALERT_FB.OLD_KEYS` poistetaan), iOS `setCategory`/RV_FEEDBACK ja Android `AlertActionReceiver` poistettu;
  `rv-alert-native` = vain Androidin kanavan ja ryhmän otsikot. Palaute-Worker jää palvelimelle vanhoja Dev-vastauksia varten.
  **Palautenapit raportissa (2026-11-16, päätös 58, KORVAA alla olevan ilmoituksen painikkeet):** ilmoituksessa EI painikkeita
  (palvelin ei lähetä iOS-kategoriaa, Android `AlertMessagingService` ei lisää toimintoja); napit vain Revontuliraportissa 90 min – 15 h
  hälytyksestä, joka kerta raportin avautuessa ikkunassa kunnes vastattu (`AuroraCore.alertAnswered`); X = ohitus laitteessa, Workerille
  vasta ikkunan jälkeen (`alertSkipSendable`). Vanhojen ilmoitusten painikkeet toimivat yhä (iOS actionId, `AlertActionReceiver`).
  **Bz-hälytyksen OVATION-raja (2026-11-16, päätös 57):** `FCM_ALERT_CFG.coming.ovationMin` 5 % (sama kaikille luokille), mittari
  `ovationProbAt` ruudun keskipisteessä (NOAA `ovation_aurora_latest.json`), alle rajan siirtymä odottaa; loki `ov` joka hälytysrivillä +
  `diag.bzOvationMin` {min, blocked}. Ei koske Nyt-ehtoa. Testit `tests/fcm-alerts.test.mjs` "päätös 57".
  **Palautenapit (2026-11-11, päätös 41):** Näkyi / Ei näkynyt / En katsonut kaikkialla (koodit `seen`/`notSeen`/`ei_katsonut`: `FB_BUTTONS`,
  varakysely 3 vastausta + ohje `alert.survey.hint`, Android `AlertMessagingService.ANSWERS`, iOS `AlertActionsPlugin`); Pilvessä ja En tiedä poistettu.
  Worker `workers/palaute` hyväksyy yhä vanhat `cloudy`/`unknown` (muutos ANSWERSiin -> `npx wrangler deploy`). En katsonut ei tarkkuuteen, vain vastausasteeseen.
  Testi `tests/alert-texts.test.mjs` tarkistaa koodit kaikista neljästä paikasta.
  **FCM-testi (2026-11-11):** `fcm-testi.yml` / `scripts/fcm-test.mjs` rakentaa viestin samalla `alerts/fcm.js` `alertMessages()`-funktiolla
  kuin hälytysajo (tyyppi tonight/now/coming, `--pct`, "(testi)", palautepainikkeet, yö `2000-01-01`); lokissa ruutu + aihe, varoitus oletuskoordinaateista.
- **Opastus (2026-11-13, päätös 50):** tervetuloa-alaikkuna `#introSheet` + 6 vaiheen kierros `#introTour` (index.html "opastus",
  `INTRO_STEPS`: kartta, alapalkki, infoikkunan välilehtirivi, pikapalkki+☰, aikajana+malli, valmis ilman korostusta (teksti
  sijaintiluvasta); hälytyksiä ei esitellä, ne ovat Pro). Kohteet tunnisteilla tai CSS-valitsimilla (`ids`, myös funktio), kuplan tekstialue 304 px; sijainti
  `introPlace()` ajon aikana; teksti enintään 3 riviä 360 px:llä, Ohita/Seuraava samalla rivillä (testi tarkistaa). `rv-intro` = `INTRO.version` (nosta, jos kierros
  pitää näyttää uudelleen), uudelleen Asetuksista `#introNavRow`. Alkaa `introMaybeStart()`: kartta `idle` + `osmIntroP`. Kierroksen
  aikana `ensureOwnLocation` ei kysy lupaa. Uusi vaihe -> `INTRO_STEPS` + `intro.s.<key>` kaikille kielille. Kuvaustilat `opastus`,
  `opastus-asetukset`; muut tilat asettavat `rv-intro`:n (screenshots.mjs).
- **Revontulihälytykset (2026-10-21, vaihe 1 kuivaharjoitus, ei ilmoituksia):**
  `alerts/aurora-alerts.js` (säännöt, rajat `ALERT_CFG`, toiston esto),
  testipaikat `alerts/test-places.json` kameroiden kohdalla (2026-10-23: Oulu, Rovaniemi,
  Kilpisjärvi, Lyngen, Levi, Sodankylä + Helsinki; vaihdos lokissa `placeSet`),
  keogrammilinkit (FMI Muonio/Kilpisjärvi/Kevo/Sodankylä + IRF Kiiruna) vain julkaistuihin,
  tarkistus aamulla `alerts/keograms.js` -> lokihaaran `keograms.json` (ei kuvia; käyttöehdot muistiossa),
  `scripts/alert-dryrun.mjs`, työnkulku `alert-dryrun.yml` 15 min välein ->
  loki haaraan `halytys-loki-2` (2. jakso 23.10. alkaen Cloudflare-ajastimella; 1. jakso 21.-23.10. haarassa `halytys-loki`) (orpokommitti, 14 vrk, `YHTEENVETO.md`). Tuotannossa
  Cloudflare Workerissa (Actions-viive 5-20 min). Tulossa: Bz/Bt-rajat + paikka
  ulottuvilla (Kp nyt + marginaali >= `kpRequired(magLat)`) + vain siirtymästä.
  **KENTTÄTESTI (2026-10-24, haara claude/halytykset-ntfy):** testipaikat + Utsjoki, − Helsinki;
  pilvisyys HARMONIEsta (`ALERT_CFG.cloudModel`, `cloudMaxAgeH` 9 -> vanha = ei hälytystä,
  `alerts/cloud-models.js`), lokiin kaikkien 3 mallin pilvisyys. Ilmoitukset ntfy.sh:lla
  (`alerts/notify.js`, taso `sendLevel` normaali, vain mainista `--send`), YKSI yhteinen kanava
  salaisuudesta `NTFY_TOPIC_YHTEINEN` (EI koodiin, lokiin eikä keskusteluun), paikat test-places.json
  `notify: true`, kukin hälytys kerran, palautteessa ei vastaajaa. **(HISTORIA: ntfy-ketju POISTETTU 23.11.2026, vaihe 3: alert-dryrun.yml, ntfy-testi.yml,
  palaute.yml, palaute-url, ajastimen /palaute-reitti; FCM on lähettänyt oikeita hälytyksiä.)** Palautenapit -> Worker `/palaute` (HMAC, `PALAUTE_AVAIN`) ->
  `palaute.yml` -> lokihaaran PALAUTE.md -> loppuraportin osio. Testi `ntfy-testi.yml`.
  Ohje OHJE-ntfy.md, perusteet MUISTIO-halytykset.md "Kenttätesti". Tuotannossa oma Web Push.
  **Päättyy automaattisesti 2026-11-06** (`END_DATE`); viimeisenä päivänä
  väliaikainen ja 7.11. lopullinen LOPPURAPORTTI.md (`alerts/alert-report.js`,
  ehdotukset vain tekstinä). Omat havainnot käsin `halytys-loki-2`-haaran
  HAVAINNOT.md:hen (rivi joka yölle) -> yhteenveto (kaikki yöt) ja raportti.
  Ks. MUISTIO-halytykset.md.
- **Julkaisuarkkitehtuuri (2026-10, korjattu repon kasvu) - LUE TÄMÄ
  ENNEN data-työnkulkujen muokkaamista:** `main`-haara sisältää VAIN
  sovelluskoodin (`index.html`, `sw.js`, `manifest.webmanifest`,
  `icons/`, `scripts/`, `.github/`, dokumentaatio) - EI botin
  generoimaa dataa. `data/`-kansio on `.gitignore`:ssä (paitsi
  käsin ylläpidetty `data/cameras.json`). GitHub Pages palvelee
  ERILLISTÄ `gh-pages`-haaraa, jota EI KOSKAAN pidetä kasvavana -
  jokainen data-työnkulku (`pilvidata-*`/`wind-*`/`camera-status`)
  päivittää sen YHTENÄ orphan-committina (`git checkout --orphan`
  + `--force`-push, ks. `.github/actions/publish-pages`-composite-
  action) joka KORVAA edellisen kokonaan - historia ei kerrosta
  KOSKAAN. Syy: `main` kasvoi suorilla data-commiteilla ~300 Mt:iin
  kuukausissa, ja HARMONIEn aluelaajennus Skandinaviaan (ks. alla)
  olisi moninkertaistanut vauhdin satoihin megatavuihin PÄIVÄSSÄ -
  ks. MUISTIO-korkeudet-tuuli.md "Julkaisuarkkitehtuurin korjaus".
  **VARAJAKELU R2:een (2026-11-30, päätös 106):** publish-pages kopioi julkaisun jälkeen samat `data/`-tiedostot R2-säilöön
  `aurora-data` (`https://data.suniapps.com/data/...`, `.github/actions/publish-pages/r2-mirror.sh`, ei koskaan kaada julkaisua,
  virhe ::warning). Uusi julkaiseva työnkulku -> välitä `r2-access-key-id/-secret-access-key/-endpoint` (secrets.R2_*). Sovellus:
  `netFetchText` -> `AuroraCore.dataFetchPlan` (Pages ensin, 6 s vastauksen alkuun, sitten varaosoite; alhaalla -> istunnon ajan
  varaosoite ensin; vain kun `DATA_BASE` asetettu). CORS/täyttö/tarkistus `r2-varajakelu.yml`. Dev-testi: Kehittäjä > Estä pääosoite.
  **R2:n valvonta (30.11.2026, Julkaisutarkastus 3):** `r2-valvonta.yml` + `scripts/r2-watch.mjs` (Cloudflare-ajastin xx.50) menee punaiseksi, jos R2:n
  metatiedostojen ajo on Pagesia vanhempi vielä 10 min uusinnan jälkeen. Uusi malli tai taso -> lisää metatiedosto `WATCH_FILES`iin.
  **VERKKOVERSIO POIS (2026-11-29, päätös 101):** gh-pagesin juuressa EI sovellusta (404), vain `data/`, `esikatselu/`,
  `sw.js` (= `pages/sw.js`, tyhjentää vanhat välimuistit ja poistaa itsensä) ja `robots.txt` (= `pages/robots.txt`). Sovellus
  kansiossa `dev/` vain Aurora Dev -lataimelle (`app-dev-loader.html`: main = `dev/`). index.html:ssä `<meta name="robots" content="noindex">`.
  Ei omaa 404.html:ää. Testit `tests/verkkoversio.test.mjs`, `tests/publish-pages.test.mjs`.
  **KRIITTINEN sääntö kaikille julkaiseville jobeille (VAIHE 3, 2026-11-23, KORVAA concurrency-ryhmän
  `gh-pages-publish`):** gh-pagesille AINA vain `.github/actions/publish-pages` (`publish.sh`) tai sama tapa:
  `--filter=blob:none` (vain puut), puu git-plumbingilla (`read-tree` + `update-index` + `write-tree --missing-ok`),
  `git -c pack.window=0 push --force-with-lease=refs/heads/gh-pages:<haettu kärki>` + uusinta + varmistus, että data
  on kärjessä. ÄLÄ käytä pelkkää `--force`-pushia (ylikirjoittaisi rinnakkaisen julkaisun) äläkä yhteistä
  concurrency-ryhmää (GitHub peruutti jonossa odottavan julkaisun hiljaa, kun jonoon tuli kolmas, kohta 3.1).
  Esikatselu ja esikatselu-siivous samalla tavalla. Testi `tests/publish-pages.test.mjs` (paikallinen bare-repo,
  kaksi rinnakkaista julkaisua). Datajulkaisu vain uudesta ajosta: `scripts/run_check.py` ennen riippuvuuksia
  (false vain varmalla tiedolla, HARMONIE aina haetaan, päätettävä MUISTIO-palvelinajot.md), publish vain jos fetch
  tuotti tiedostoja (`needs.fetch.outputs.data`), käsiajossa `force`. Ei aptia (eccodes pip-pyörästä), pip-välimuisti,
  tuulen tasot yhdessä jobissa rinnakkain. Hakujobien checkout sparse + `filter: blob:none`. Jokainen
  8 data-työnkulusta (myös `ecmwf-7d`) on jaettu `fetch` (hakee datan, tallentaa
  `actions/upload-artifact`:lla, voi ajaa rinnakkain) + `publish`
  (lataa artifactin, kutsuu `publish-pages`-actionia) -jobeihin - ÄLÄ yhdistä niitä
  takaisin yhdeksi jobiksi (publish tarvitsee kirjoitusoikeuden, fetch ei). `sync-pages.yml` synkkaa sovelluskoodin
  `gh-pages`:lle VÄLITTÖMÄSTI kun `main` päivittyy (ei tarvitse
  odottaa seuraavaa data-cronia, pahimmillaan ~3 h).
  **Julkaisu VAIN mainista (2026-10-23, käyttäjän päätös):** haaralta
  käynnistetty datatyönkulku EI julkaise tuotantoon. Jokaisen publish-jobin
  ehto `if: ${{ !cancelled() && github.ref == 'refs/heads/main' }}`
  (myös `sync-pages.yml`), ja `publish-pages`-action keskeyttää virheellä,
  jos sitä kutsutaan muualta kuin mainista (varmistus). Haara-ajossa data jää
  fetch-jobin artefaktiksi (`retention-days` 1 kaikkialla 2026-11-04; APK/AAB 3 vrk). Artefaktien siivous: `artefaktit-siivous.yml` (`scripts/artefaktit.py`, päätös 32): poistaa vain `completed`-ajojen artefaktit (APK/AAB `aurora-*` jäävät 3 vrk:ksi), laukaisimet 6 h ajastus (minuutti 17, 23.11.; ennen tunnin välein) + käsin; `workflow_run` lykätty; ei checkoutia.
  Uusi julkaiseva työnkulku -> SAMA ehto. **Ainoa poikkeus (2026-10-24): haaran esikatselu**
  `.github/workflows/esikatselu.yml` (käynnistyy `.github/esikatselu.env`-muutoksesta `claude/**`-haaralla,
  `POISTA=1` poistaa) julkaisee VAIN kansioon `esikatselu/<haara>/` (tarkistus keskeyttää muuten), sama
  concurrency-ryhmä; esikatselu lukee tuotannon datan (`<html data-data-base="../../">`, `dataUrl()`),
  ei rekisteröi service workeria, tuotannon sw.js ohittaa `/esikatselu/`; `publish-pages` säilyttää kansion.
  Osoite `https://pekkasuni-dot.github.io/revontulivahti/esikatselu/<haara>/`.
  **Automaattinen siivous (22.11.2026, päätös 83):** `esikatselu-siivous.yml` (jokainen push mainiin + käsiajo, syöte `poista`)
  poistaa esikatselun, kun haaran kärki on mainin historiassa tai haara on poistettu, ja kokoaa `luettelo.json`:n uudelleen
  (vain olemassa olevat). Haara, jossa on yhdistämättömiä committeja, säilyy. Sama turvaraja (vain `esikatselu/`) ja concurrency-ryhmä. Haaran muutoksen julkaisu
  tarkistetaan vasta mainiin yhdistämisen jälkeen (`workflow_dispatch` mainista).
  **Ajastus (2026-10-23): pääajastin on Cloudflare Worker** (`workers/ajastin`,
  cron */5, aikataulu `src/schedule.js` `SCHEDULE`)
  **Mallien hakuajat (2026-11-23, päätös 86, mitattu MUISTIO-mallien-ajot.md):** ECMWF 01.15/08.30/13.15/20.30 (tuuli +5 min),
  HARMONIE R+2 h 25 min + lisähaku R+3 h 35 min, IL vain xx.25 (xx.50 poistettu 25.11.); ICON-EU R+2 h 55 min + pääajoille R+3 h 05 / 3 h 20 min (24.11.). Hakuaikaa EI saa
  muuttaa niin, että jokin malli päivittyy myöhemmin kuin ennen.
  **Kameratahti (2026-11-15, päätös 55):** `camera-status.yml` 15 min välein, kun aurinko on alle −6° vähintään
  yhdellä kameralla (`CAMERA_POINTS` = data/cameras.json, `cameraAreaDark`), muuten tasatunnein (`lightEvery: 60`).
  Worker herää yhä */5 (muut työnkulut 5 min ajoissa). Uusi kamera -> koordinaatit `CAMERA_POINTS`:iin (testi).
  Sovelluksen rajat: `MONITORING_STALE_THRESHOLD_MS` 35 min, `STILL.maxAgeMs` 45 min. Peruste ja ajomäärät:
  OHJE-ajastin.md "Kameratarkistuksen tahti". - GitHubin oma `schedule`
  toteutui vain 3-5 h välein. Worker käynnistää työnkulut `workflow_dispatch`illa
  ja ohittaa, jos edellinen ajo on kesken (päätös 155: ei, jos ajo yli 3 h vanha = GitHubin haamuajo, `ACTIVE_MAX_AGE_MS`). GitHubin cronit varalla, harvennettu 2026-10-26 ja 2026-11-23
  (hälytykset, kamerat, ennustevertailu ja kpcal-loki 3 h, ECMWF 2x vrk, 7 vrk 1x vrk, ICON-EU/HARMONIE 6 h;
  OHJE-ajastin.md "Toimintavarmuus") + `vahti`-job (`.github/actions/ajastin-vahti`), joka ohittaa
  varaajon, jos ajastin ajoi hiljattain. Uusi ajastettu työnkulku -> lisää
  `SCHEDULE`:en, vahti-job + `needs: vahti`, `cancel-in-progress: false`.
  Käyttöönotto ja avaimet: OHJE-ajastin.md (avaimet vain salaisuuskenttiin).
  **Oikeudet ja aikarajat (2026-10-22, KATSELMOINTI):** työnkulun tasolla
  `contents: read`, kirjoitus vain publish-jobeille; fetch `timeout-minutes: 30`,
  publish 15; fetch-checkout `persist-credentials: false` (paitsi camera-status).
  `publish-pages` ottaa sovellustiedostot AINA `origin/main`ista (ei ajon
  commitista) -> datan julkaisu ei palauta vanhaa sovelluskoodia.
  **Kameratila R2:ssa (VAIHE 3, 2026-11-23, kohdat 3.2/3.4):** `camera-status.yml` tallentaa tilan satelliitti-Workerille
  (`PUT /camera/status.json`, salaisuus `KAMERA_AVAIN` GitHubissa; Workerille `deploy-satelliitti.yml`), sovellus lukee
  `GET /camera/status.json` (`loadCameraStatus`: Worker -> viimeksi saatu tai Pagesin kopio, tuoreempi). Pagesiin
  (`data/camera-status.json` = varakopio) vain kun jonkin kameran TILA muuttui (`scripts/camera_status_publish.py`) tai
  Workerin ollessa poissa yli 25 min välein. `check-camera-thumbnails.py`:n pysyvyysseuranta (firstSeenAt) lukee
  EDELLISEN tilan Workerilta, varalla raw.githubusercontent.comista (yksi tiedosto, EI koko gh-pagesia).
- **VERSIO 1.1.1 DEV-LIPUN TAKANA (2026-12-20, päätös 176, seuraava kauppajulkaisu):** `V111.on()` (kuten V11: Dev oletus päällä, `#v111Switch`/`rv-v111`, selaimessa `?v111`, kauppaversiossa pois kunnes `V111.release = true`). Takana: `TIMELINE_MAX_H` 48 (pois = 24) ja `renderTimelineDays`. Uusi 1.1.1-sovellusmuutos (kootaan tähän lippuun) -> `V111.on()`-ehto. Pilvianalyysin edistyspalkki `#guideProg` (23.12., `guideProgOn`), testi `--states=guide-edistys`. Segmentit 32 px (`html.v111 .seg button` 26 px, ::after −9 px) ja raportin säämallilaatikko 14 px (23.12.), testi `--states=segmentit-32`; Applen 8-säteinen latausmerkki `--spin8` tasonapissa ja `#vpSpin`issä, testi `--states=latausmerkki`. **Latausmerkki napin sisällä (23.12., Pekka, Applen HIG napin lataustila):** tuuli- ja pilvipillerin / säämallin napin lataus = `.spin8` tekstin edessä (ruudukossa kuvakkeen paikalla) `ldSync`/`ldMark` (`netSrc('wind'|'clouds').loading`, `ldModel`), rivin pillerit lukitaan leveyteensä (nappi EI levene), ei mahdu reunaväleineen (`LD_EDGE_PX`) -> merkki tekstin tilalle (`.ld-narrow`, esim. jalat 360 px:llä); kyltti vasta `LD_NOTE_MS` 5 s jälkeen (`noteSlow`) tai virheestä. Tekstien eteen `spinHTML('in')`: satelliitti, Nyt/Tänä yönä/7 vrk "Ladataan pilviennustetta", Pro-hinnat, paikannimen haku. Oma sijainti ja Pilvianalyysi ennallaan. Testi `--states=latausmerkit` (kaikki kielet `--lang`, km/jalat). **Infoikkuna esilämmitetään samoin (25.12.2026, `warmSheet`, vain Nyt-välilehti; alkaa heti kartan valmistuttua).** **Tasovalikon esilämmitys (23.12.2026, Pekka):** ensimmäinen avaus nousi epätasaisesti (myös ilman lasinappeja), toinen sujuvasti. `lmWarmUp` piirtää valikon kerran joutoaikana lähes näkymättömänä (`.lm-warm`, 3 ruutua, ~2,5 s käynnistyksestä, kartta valmis) ja jättää `.full`in päälle: korkeuden vaihto avauksessa piirsi koko valikon uudelleen (mitattu: 1. avauksen valikon piirto 36 ms -> 3 ms, sama kuin myöhemmillä). Puhelintesti 23.12. (v1.634, ilman lasia): "toimi sujuvasti"; .full-korjaus puhelimella 23.12. (v1.652, lasinappihaara): ensimmäinen avaus nousee tasaisesti joka ruudulla kuten toinen (videolta mitattu, ~0,18 s). Testi `--states=tasovalikko-esilammitys`.
- **Täysleveät alaikkunat (24.12.2026, Pekka, päätös 180, `html.v111`):** EI kapeita vedettäviä ikkunoita: `--sheet-gap` 0, kulmat 28 px joka tilassa; uusi alaikkuna aina täysleveä. Tasovalikossa vain kytkin (68 × 44) kytkee, nimi on otsikko. Tasot-sivu mahtuu yhdelle näytölle ilman vieritystä (`--lmr/--lmg/--lmf`, uusi ryhmä -> testi `--states=tasot-mahtuu` kaikilla kielillä). Infoikkunan koordinaatit otsikkorivillä; Nyt / Tänä yönä / 7 vrk mahtuvat 375 × 812:een (Pekan iPhone 13 mini), testi `--states=ikkunat-111`.
- **Lasinapit (testi) (22.12.2026, Pekka, vain Dev; mainissa 23.12., kauppaan vasta 1.1.1:ssä, vanhoja nappeja EI poisteta ilman Pekan lupaa):** Kehittäjä > "Lasinapit (testi)" (`#glassSwitch`, `GLASS.on()`, `rv-glass`) -> `html.glass` + laiskasti `lib/aurora-glass.js` (ÄLÄ muokkaa käsin: lähde `glass/aurora-glass.src.js`, käännös `node scripts/build-glass.mjs`, MIT `liquid-glass-web-react` THIRD_PARTY_LICENSES.md + build-licenses.mjs). X/takaisin, pikapalkki/☰, Peruuta/Tallenna, kameratoistonappi, `.seg`-linssi, kytkimet `[role=switch]` (63 × 28) ja Guiden/Hälytysten liukusäätimet (WebGL `glass/gl-controls.js`, YKSI yhteinen canvas painalluksen ajaksi, `.lg-act`); valinta AINA koodista + selaimen oma click estetään (`blockClick`, myös uudelleenpiirretyn säätimen kohdalta; iPhonella segmentin valinta ei vaihtunut 22.12.); tyylit `html.glass`-säännöissä. Lasiosat = vertailusivun koodi SELLAISENAAN (Pekka 22.12.: täsmälleen samat arvot, ulkoasu ja vääristymät; lähde `/mnt/project-files/aikajana/lasisaatimet-b.ts`): kytkin C, säädin B `mkSlider` (body-tason peite), segmentti `mkSeg`, napit `mkGlassBtn`; ÄLÄ keksi omia arvoja. Sovellus voi piirtää kytkimen uudelleen -> `relink` jatkaa animaatiota; sovellus voi vaihtaa tilan myöhemmin (Kamerat, hälytykset) -> lasi odottaa tilaa enintään 1,5 s; huurre/kirkastus AINA kopioon, EI moottorin `filtered`-elementtiin (moottori omistaa sen suotimen); `.gd-dual` = `bindDual` (mkDual); taustaväri `hex()` lukee myös `color(srgb …)`. Ei aikajanaa. Pikapalkin ja ☰:n linssi piirretään koko näytön kerrokseen `.lg-fablayer` napin kohdalle (iPhonella napin sisällä linssiin tuli siirtynyt neliö; alivalikon `.menu-opt` toimi `#menus`-kerroksessa). Samasta syystä segmentin linssi `.lg-seghost`-kerroksessa. Kaikki kamerat -ruudukon toistonapin linssi samoin koko näytön kerroksessa (z 41, rajattu vieritysalueeseen, kolmio kopiona; 23.12. Pekka: osassa napeista siirtynyt neliö), testi `LG_GLASS=1 --states=lasi-kamera-play`; koko näytön kerros EI vieri, joten vieritettävän alueen linssi seuraa nappia joka ruudulla (`opts.clip`, 24.12.). Pikapalkin kuvake kopioidaan linssin päälle (`opts.icon`), linssi näkyviin vasta kartan kopion jälkeen ja napin oma ulkoasu piiloon vasta sen jälkeen (`whenReady`/`hideSrc`, 25.12.: muuten nappi katoaa 2–3 ruuduksi). Analysoi/Vahvista/Navigoi = `sec`-kapseli. Pro ja opastus (23.12. Pekka): Katso Pro-vaihtoehdot / Pro-näkymän napit / Seuraava / Näytä miten = `pri`, Ohita (alkuikkuna) ja Yritä uudelleen = `sec`; Palauta ostot ja linkit tekstinä, tuotekortit ennallaan; Tasovalikon pillerit ja säämallin pilleri `.nt-pill` (23.12. Pekka, B): huurrelasi, valittu vihreä lasi (`cfg.kind` sel -> pri), linssi napin kulmasäteellä `opts.r`; `#modelSrcBtn` jää tekstiksi. Lasisäätimet myös näkyvyystyökalussa (`#viewPanel`), hälytysten Palauta oletukset = `sec` (23.12. Pekka); `LG_GLASS=1` = mikä tahansa kuvaustila lasinapeilla. i-napit ja lipun napit EIVÄT tule lasiksi (Pekka). Napin vierestä (<= 14 px, `NEAR`) alkava painallus näyttää efektin (iOS:n kosketuksen kohdistus vie clickin napille); kauempaa tullut click ilman painallusta näyttää efektin clickistä. Lasinappi ilman omaa sijoitusta saa `position:relative` (muuten linssi asettuu esivanhempaan). Säätimen ja segmentin linssi Applen videon mitoin (Pekka 22.12., täydennys 13: säätimen linssi 42 × 27 px `LENS_PW`/`LENS_PH` (Applen video: ura 23, linssi 162 × 105), jana linssissä suorana uran paksuisena, moottori ei taita janaa (iPhonella eri voimakkuus), reunan sirppi itse piirrettynä `FLARE`/`mkFlare` (alareuna limittyy janaan keskiviivaan asti, muuten rako), täyttö linssissä arvon mukaan `lensFill`; mittaus `DPR=3 LG_RNG_SWEEP=1`, ura häviää linssissä, ei värihajontaa, segmentin teksti 1,15×, ei moottorin taittumaa (strength 0, 22.12.); linssissä todellinen tausta (`trackHole`, EI arvattua taustaväriä), kaksikahvaisessa samat sirpit (peilattu oikea), muodonmuutos liikkeessä `MORPH`/`mkMorph`, vedin levossa soikio 31 × 21 `KNOB_W`/`KNOB_H`). Segmentti Applen videon mitoin `SEG` (22.12. klo 23.19: kasvu paikallaan 200 ms, liike vasta irrotuksessa ~480 ms, kutistus 55 %:ssa, perillä jousto 0,93 → 1,02, pilleri vaihtaa leveyttä, linssin tekstit 1,17× + reunan puristuskaista `SEG.edge`; testisivun "For You | Library" 194 × 42). **23.12. klo 0.20 (KORVAA segmentin mitat):** malli = Pekan puhelimen tumma säädin (`SEG_PHONE`: linssi +6 %/+15 %, ei suurennusta, reunassa puristus + värihajonta, venyy liikkeessä, perillä ~220 ms); verkkosivun versio `SEG_WEB` (`lg-seg` = `web`). Napin linssin taittumakartta rakennetaan KERRAN täyteen kokoon, ruudulla muuttuu vain voimakkuus (23.12.: koon muutos joka ruudulla = sininen välähdys, sitten harmaa, ja valinta viivästyi). Uusi lasinappi -> `BTN`-taulukko lähteessä (alapalkki `#infoBar` mukana 25.12., kopio `iconEl`; X-tyyppi = `discLens`, pelkkä ympyrä ilman suotimia, clip-pathia ja maskia, iPhonen neliöt). **23.12. (Pekka):** ei käytössä oleva segmentin valinta (`aria-disabled`, esim. Valittu piste ilman pistettä) -> linssi käy `SEG_DIS.reach` 40 % matkasta ja palaa; kartan kopio linssiin KERRAN painallusta kohti ja ilman pysäytystä (`copyRegionAsync`: WebGL2 readPixels puskuriin + aita, varalla drawImage), ÄLÄ kopioi koko kankaata drawImagella joka ruudulla (tasovalikon tökkäys). Ensimmäinen linssi esilämmitetään joutoaikana (`warmUp`, näkymätön ☰-linssi, kun kartta valmis): Pekan video 23.12. näytti tökkäyksen vain ensimmäisellä avauksella. Mittaus `--states=lasi-mittaus` (ilman / `LG_GLASS=1`, `LG_CPU=4`; huom. ohjelmallinen WebGL: kartan uudelleenpiirto ~150 ms, puhelimen GPU:lla ms-luokkaa). Segmentin linssi on kiinteässä kerroksessa: pystyveto (10 px, kuten ikkunan veto) tai pointercancel -> linssi pois heti ilman valintaa (25.12.), testi `--states=lasi-segmentti-veto`. Kytkimen uran päältä alkanut veto pidetään itsellä (`grabMove`, `touchmove` + `preventDefault`; pystypyyhkäisy vierittää), isku värin vaihtuessa (`COLOR_TICK`), testi `--states=lasi-kytkin-veto`. Testi `--states=lasinapit`. **Painettu pikavalikon nappi (24.12., päätös 181 täydennys):** levossa läpikuultava tummansininen lasi (`html.glass :is(.fab,#menuBtn,.menu-opt)` rgba(15,30,70,.8) + `backdrop-filter`), painettuna `fab`-linssi rgb(44,70,128) 78 % ja lähes terävä kartta, ei valopilkkua, EI kirkastu valkoiseksi. Linssin lähtöarvo = lepotila (muuta molemmat). Valoreuna levossa `--rest-rim` (index.html) = `restRim` (lasilähde): vain ylä- ja alareuna, napin ulkoreunassa; X 24 px, takaisin 26 px (25.12.). `.lg-pressed` poistaa napin `backdrop-filter`in (muuten linssin kuvake sumenee). **Valovanne (24.12., päätös 181):** päällä oleva pikanappi lasitilassa = `--on-rim`/`--on-inner`/`--on-ico` + `#lgOnGrad` (`html.glass .fab.on`), linssi lukee samat muuttujat; ei hehkua kuvakkeessa eikä napin ulkopuolella (Pekan valinta "Selkein" 24.12.); ilman lasia vanha rengas. Testi `--states=valovanne`.
- **Lasisäätimet ja aikajanan vaihtoehdot 2–7 EIVÄT ole mainissa (21.12.2026, Pekka):** mainin aikajana = versio 1 (pallo, `renderTimelineDays`); kytkimet, liukusäätimet ja segmentit ovat 1.1.1:n vihreät versiot. Lasisäätimet (lasinuppi PR 413, Aave-lasi PR 414–415, demo B) ja aikajanan vaihtoehdot (tlVar, Lasikohdistin, Nestelasi WebGL) jatkuvat haarassa `claude/lasisaatimet` Dev-asetuksen takana. Mainiin vasta Pekan hyväksynnällä.
- **Säämallivalikko 1.1.1 (21.12.2026):** `html.v111` (asetetaan V111.on():sta) -> `#modelQuick` rivit 40 px, otsikko 28 px (Pekan pyyntö, alle 44 px:n säännön).
- **Hälytysherkkyys 1.1.1 (21.12.2026, Pekka):** `V111.on()` -> herkkyys valitsimena Herkkä/Normaali/Varma (`alertsSensBox`, `.al-sens-seg`, `alertsSensPick`) ja ennen Paikat-osiota; vanha liukupolku `alertsSensHTML`/`sensSlide` kauppaversiolle. Testi `--states=herkkyys-valitsin`.
- **Ei selaimen napautuskorostusta (2026-12-25):** `body` `-webkit-tap-highlight-color:transparent` (periytyy; Androidilla pidetyn napin alueelle piirtyi sininen neliö). ÄLÄ poista. Testi `--states=napautuskorostus` (headless ei piirrä korostusta, joten testi lukee lasketut tyylit).
- **Kohdistuskehys vain näppäimistöllä (2026-12-25):** `html:not(.kbd) :focus-visible` ilman kehystä; `kbd` päälle sarkain- tai nuolinäppäimestä, pois kosketuksesta. iPhone näytti vihreän kehyksen, kun ikkunan avaus siirsi kohdistuksen kahvaan (`setInfoOpen`) tai takaisin-nappiin. Kohdistus itse säilyy ruudunlukijalle. Testi `--states=kohdistuskehys`.
- **Ylätason funktion nimi vain kerran index.html:ssä (2026-12-25):** jälkimmäinen `function x` korvaa edellisen ilman virhettä (v1.703: `guideSlice`, Pilvianalyysin reitti piirtyi vasta kosketuksesta). Testi `tests/funktionimet.test.mjs`.
- **Ei tekstinvalintaa (2026-12-20):** `body` `user-select:none` + `-webkit-touch-callout:none` (sormen pito avasi iOS:n Kopioi-valikon); valittava teksti vain kentissä tai inline `user-select:text`. ÄLÄ poista.
- **Rullaava lasinen aikajana (24.12.2026, päätös 182, V111):** 1.1.1:n ainoa aikajana (`tlGlassStart`, valikko poistettu 25.12.); V111 pois = alkuperäinen säädin, ÄLÄ poista sitä ennen 1.1.1:n julkaisua (kauppaversio + varalla, jos tiedosto ei lataudu). Toteutus `lib/timeline-glass.js` (`TimelineGlass.start/stop`, tyylit tiedoston sisällä, `html.tlglass`). Aika AINA `#timeSlider`in `input`-tapahtumalla, `renderTimelineDays` kutsuu `tlGlass.sync()`. Lasi piirretään MapLibren `render`-tapahtumassa kartan kontekstiin (`copyTexImage2D`, lopuksi `context.setDirty()`), ohita kun `isContextLost()`. Aika vaihtuu tuntiviivan osuessa osoittimeen (`hourAt`), EI `Math.round(scroll / PX)`. Kuplat `#timeLbl` ja `#modelSrcBtn` AINA samankokoiset ja sama teksti (`size()` -> `--tlg-w`, testi), väkänen vain aikakuplassa; lasin sävy `CFG.clear/coolBtn/blurBtn`. Viivoittimen sävy `CFG.light/dark` KERROTAAN karttaan (`mul`, värillinen lasi, ei maitomainen sekoitus) ja sumennus `CFG.blur` on pieni (Pekka 24.12.: ei sumuinen). Taittuma ja reunaviiva hillittyjä kuten pikanapissa: `CFG.bend/band` osuutena lasin puolikkaasta korkeudesta, `CFG.rim` [päädyt, ylä/ala] (Pekka 25.12.: ei vahvaa vääristystä eikä ääriviivaa). Säämallikuplan painallus `CFG.press` (nappi kasvaa `scale`lla, `paint()` lukee koon; EI aurora-glass.js:n linssiä, koska lasi piirtyy karttaan). Osoitin `.tlg-h` + valo `.tlg-l` pysyvät viivoittimen sisällä, kuplan kärki sen yläpuolella (testi). Testit `--states=aikajana-lasi,aikajana-kauppa`.
- **Pudotusvalikot lasina (25.12.2026, päätös 188, `html.glass`):** `#modelQuick`, `.opt-pop` (`#langList`, `#camSortList`): valintamerkki vasemmalla, oikea reuna = napin näkyvä reuna (`menuEdge`), leveys sisällön mukaan, kasvu napista (`menuOrigin`, `--mo`). Uusi pudotusvalikko -> `POPS` + `.opt-pop.opt-list`, EI omia tyylejä. Testi `--states=pudotusvalikot`. **Pisaravalikko (testi, 26.12.2026, päätös 192):** `lib/menu-drop.js`, `DROP.ready()` -> `MenuDrop.open/close`; lasi omana elementtinä `.md-blob`, clip-path VAIN sisällössä. Testi `--states=pisaravalikko`.
- **Vuorokauden vaihde aikajanalla (2026-12-20, päätös 175):** `#tlDays` (`#timeline`in sisällä, pallon alla) keskiyön viivat `.tl-mid` + päivä `.tl-day` (`renderTimelineDays`, sijainti % kiskon käyttöalueesta `--tl-thumb`); EI koske haptiikkaan.
- **Aikajana 48 h (2026-12-20, päätös 174, KORVAA alla olevat 24 h -näyttökaton ja 0-30 h / 0-48 h -horisontit):** `TIMELINE_MAX_H` 48;
  haku HARMONIE ja IL 0-54 h nykyhetkestä, ICON-EU ja GFS 0-60 h, ECMWF 0-66 h (3 h) ajon alusta; ICON-EU vain pääajot 00/06/12/18
  (`RUN_HOURS`, väliajot 30 h), `run_check.LAST_STEP` samat; ICON-EU-haun aikaraja 90 min (tuuli 60). `STEP_MEM` 50 (kerrokset 26).
  Pidennys 60 h:iin vasta R2:n Class A -seurannan jälkeen (ilmainen 1 milj./kk). Horisontin muutos -> päivitä myös `MODEL_INFO`.
- **Yhdistetty ennuste 7 vrk -välilehdellä (25.12.2026, päätös 185, vain Dev):** kartan mediaani aina 5 mallia; öistä 3 eteenpäin `scripts/week_median.py` (kutsuu `fetch-ecmwf-7d.py`) laskee mediaanin saatavilla olevista malleista (vähintään 3) samoihin `e7d-*.json`-ruutuihin (`medFrom`, `medN`, `med`). Alue `AREA` = `fetch-clouds-median.py` (testi vertaa). Sovellus `AuroraCore.tileMedian` -> `weekCloud`, mallien määrä `weekSrcMark`. Testi `--states=viikko-yhdistetty`. **Päätös 186 (V111):** valittu malli jatkuu samoista ruuduista (`models: {gfs|edited|icon_eu: {from, tcc}}`, `AuroraCore.tileModel`) niin pitkälle kuin se ulottuu, sitten ECMWF. Testi `--states=viikko-mallit`.
- **Aluetiedostot (25.12.2026, päätös 187, V111):** Tänä yönä ja 7 vrk lukevat pilvisyyden `clouds-<malli>-tile-<r>-<c>.json`ista (kaikki tunnit yhdessä, `scripts/cloud_tiles.py`, `AuroraCore.cloudTileKey/cloudTileGrid`, `cloudTileFor`), varalla askeltiedostot. Uusi malli -> aluetiedostovaihe myös sen `pilvidata-*.yml`:ään (+ artefaktin polku). Edellinen malli muistissa `PREV_GRID`. Testi `--states=mallinvaihto` (`--data=<kansio>` + `NET_SIM=1` = mittaus oikealla datalla).
- **Hilan geometria (2026-10-23, periaate KAIKILLE malleille ja tasoille):**
  hila-arvo k kuvaa PISTETTÄ `lat0 + k*dlat`, `lon0 + k*dlon` (ei ruudun
  kulmaa); `lat0..lat1`/`lon0..lon1` = ensimmäinen ja viimeinen piste =
  datan todelliset rajat. Harvennus (`STRIDE` > 1) AINA
  `scripts/grid_resample.py`:n `Resampler`illa: keskitetty ikkuna (reunoilla
  symmetrisesti kapeneva), hila natiivin päästä päähän -> pilvillä ja
  tuulella samat rajat samasta natiivihilasta. ÄLÄ merkitse lohkon
  keskiarvoa lohkon ensimmäisen pisteen kohdalle (vanha virhe: HARMONIE-tuuli
  ~4 km lounaaseen, pohjoisreuna 73,455 vs. 73,50). Sovellus: väli
  rajoista (`AuroraCore.gridGeom`, ei metan pyöristetystä dlat:sta) ->
  JS-näytteistys, lippu, varjostin (`lat0..lat1`, `texSize-1`) ja aluerajaviiva
  samassa hilassa. Testit `tests/test_grid_resample.py`, `aurora-core.test.mjs`.
  Ks. MUISTIO-mallit.md "Hilan keskitys".
- **Keskeneräinen mallinajo (2026-10-22):** hakuskriptit julkaisevat ajon vasta kun
  KAIKKI askeleet ovat saatavilla (`scripts/run_guard.py`: ICON-EU valitsee uusimman
  täydellisen ajon, HARMONIE/ECMWF askelmäärän tarkistus). Muuten `keep_previous()`:
  ei tiedostoja, `::notice` lokiin, exit 0 -> edellinen ajo säilyy gh-pagesilla.
  Uusi hakuskripti -> käytä samaa. Testi `tests/test_run_guard.py`. Ks. MUISTIO-lataus.md.
- Data haetaan valmiiksi tiedostoiksi GitHub Actionsilla, selain
  lukee ne staattisina tiedostoina (URL:t/polut `data/...` pysyvät
  samoina - `gh-pages`:n juuri palvelee saman polkurakenteen kuin
  `main` aiemmin):
  - Pilvidata, useita malleja (ks. `CLOUD_MODELS`-rekisteri index.html:ssä,
    käyttäjä valitsee mallinvalitsimesta, kaikki pilvisyysnäytöt — kartta,
    klikkausmerkki, infoikkuna — lukevat AINA valitun mallin samasta hilasta):
    - **ECMWF IFS** (oletus): `scripts/fetch-clouds.py` → `data/clouds-ecmwf-meta.json`
      + `-step00..16.json` (sovellus lataa askel kerrallaan, 2026-10-22) sekä koko
      `data/clouds-ecmwf.json` (hälytysajo + sovelluksen vara, jos metaa ei ole).
      Alue 55-85 °N (nostettu 75:stä 2026-10-22), 30 °W-60 °E, 0,25° resoluutio molemmilla akseleilla
      (ECMWF Open Data -ilmaisdatan paras saatavilla oleva tarkkuus),
      17 aika-askelta 3 h välein (0-48 h). ~2,05 Mt. Lähde: ensisijaisesti
      ECMWF:n oma portaali, lyhyellä uudelleenyrityksellä automaattinen
      varalähde (AWS; Azure poistettu 2026-10-24, vastasi HTTP 409) jos paaportaali ei vastaa — kaytetty lähde
      kirjataan JSON:iin (`source`-kentta) ja lokiin.
      **Catmull-Rom-ylilyönti (2026-10, tarkistettu Python-simulaatiolla
      200 000 satunnaispisteella + kohdennetuilla reunatapauksilla):**
      bikubinen interpolointi VOI ylittaa [0,1]-valin (toisin kuin
      bilineaarinen), mutta tasaisella pohjalla olevalle jyrkalle
      reunalle (yleisin tapaus: `fadeEdges:false`-datan oma aluereuna)
      ylilyontia EI synny LAINKAAN (tangentti = puolet sekantista =
      Hermite-splinin monotonisuusrajalla). Yksittaisen hilaruudun
      poikkeamat (aukko/piikki) tuottavat vain ~0,04-0,16 prosenttiyks.
      ylilyonnin. Pahin löydetty käytännön tapaus (arvo 8 % juuri 6 %:n
      vyohykerajalla + 100 %:n hyppy vierella) voi hetkellisesti painaa
      arvon 1,19 %:iin (ali 6 %:n rajan) ALLE yhden hilaruudun levyisella
      alueella - mitaton, EI korjattu/sumennettu (lopullinen
      `clamp(cv,0,1)` jo estaa varsinaisen renderointivirheen).
    - **ICON-EU (DWD)** (**2026-12-04: DWD poisti `weather/nwp/icon-eu/grib/`; haku nyt `weather/nwp/v1/m/icon-eu/p/...`, data vain kolmiohilassa -> `scripts/icon_eu_native.py` interpoloi samaan 0,0625°-ruudukkoon; ei VIS-kenttää -> ICON-EU:n sumu pois. Alla olevat tiedostonimet ja bz2 historiaa.**): `scripts/fetch-clouds-icon_eu.py` →
      `data/clouds-icon_eu-meta.json` + `data/clouds-icon_eu-step00..30.json`,
      suoraan `opendata.dwd.de`:n GRIB2-tiedostoista (EI Open-Meteon kautta —
      kokeiltu, vaihdettu pois kaupallisen käytön rajoituksen ja kattavuus-
      ongelmien takia). Alue 55-70,5 °N (ICON-EU:n oma pohjoisraja, ei pääse
      75 °N:ään), koko natiivi pituusastealue. **Resoluutio NOSTETTU 2026-10
      NATIIVIIN ~7 km:iin (0,0625°, STRIDE=1 - oli 0,25°/~28 km, STRIDE=4) -
      "mallin 7 km tarkkuudesta ei ollut hyötyä" aiemmin kun se keskiarvotettiin
      pois.** Jotta tämä ei kasvattaisi tiedostokokoa 16-kertaiseksi (4x
      pistemäärä per akseli), kukin kenttä (vals/valsLow/valsMid/valsHigh)
      pakataan nyt HARMAASÄVY-PNG:nä + base64:na plain JSON-lukutaulukon
      sijaan (PIL/Pillow haku-skriptissä, Canvas-API selaimessa - ks.
      `decodePngField()`) - PNG:n DEFLATE-pakkaus hyödyntää sääkenttien
      laajoja tasaisia alueita paljon tehokkaammin kuin JSON. Mitattu
      OIKEASTI: plain JSON natiivilla olisi ollut ~5,2 Mt/askel (162 Mt
      koko ennuste) - PNG:llä **~481 KB/askel (~14,6 Mt koko ennuste, vain
      +44 % tiedostokoossa 16-kertaiseen pistemäärään nähden)**. **2026-10-24:
      myös ECMWF:n ja HARMONIEn askeltiedostot PNG:nä (`scripts/cloud_png.py`,
      HARMONIE ~1,5 Mt -> ~75 kt/askel, gzip-siirto 103 -> 57 kt, hidas 4G
      4,2 -> 3,5 s; koko `clouds-ecmwf.json` yhä plain JSON); selain tunnistaa
      kentän tyypistä (merkkijono=PNG, taulukko=plain) kummankin muodon.
      Ks. MUISTIO-lataus.md "PNG kaikille malleille".**
      **31 askelta 1 h välein (0-30 h, laajennettu 12h:sta 2026-10 — DWD
      julkaisee tuntiaskeleita todistetusti 78 h:hen asti, ei rajoite)**,
      selain lataa yhä vain 1-2 askelta kerrallaan (ks. "Laiska pilvilataus"
      alla). Ks. MUISTIO-mallit.md "ICON-EU:n resoluution nosto".
    - **HARMONIE (FMI)**: `scripts/fetch-clouds-harmonie.py` →
      `data/clouds-harmonie-meta.json` + `data/clouds-harmonie-step00..30.json`,
      suoraan `opendata.fmi.fi`:n `/download`-rajapinnasta (yksi HTTP-kutsu
      palauttaa kaikki aika-askeleet kerralla). Tarkin malli: natiivi
      ~0,0225° (~2,5 km), alinäytteistetty 2×2-lohkokeskiarvolla ~0,045°:een
      (~5 km) tiedostokoon takia. **Alue LAAJENNETTU 2026-10: koko
      Skandinavia (`-1,55,35,73.5`, `model_areas.py HARMONIE_BBOX`) —
      oli aiemmin vahingossa kavennettu Suomeen (19-32 °E, 59-70 °N),
      ks. "Opitut sudenkuopat" alla "Tuulen/pilvien alue erkani".**
      412×801 pistettä (oli 92×123). **31 askelta 1 h välein (0-30 h,
      laajennettu 12h:sta 2026-10 — todistettu 60h+ testihaulla ettei
      12h ollut rajapinnan rajoite vaan alkuperäisen toteutuksen oma
      varovaisuus)**. **~43,8 Mt yhteensä (oli ~9,2 Mt Suomen alueella,
      kasvu 4,77×)**, selain lataa vain 1-2 askelta kerrallaan
      (~1,45 Mt/askel, oli ~0,30 Mt/askel). HUOM: tämä ei enää committoidu
      `main`:iin — ks. yllä "Julkaisuarkkitehtuuri".
      **Kerrokset (2026-10-24):** myös `LowCloudCover`/`MediumCloudCover`/`HighCloudCover`
      (FMI antaa OSUUTENA 0-1, kokonaispilvisyys %:na -> `layer_scale`). **VAIN NÄYTETTÄVÄKSI
      (käyttäjän päätös 2026-10-24):** kerrokset omissa tiedostoissaan `clouds-<malli>-layers-stepNN.json`
      (HARMONIE + ICON-EU + ECMWF 2026-10-24 (lcc/mcc/hcc, ~51 kt gzip/askel), `{t0, valsLow, valsMid, valsHigh}` PNG, meta `layerFiles: true`; `clouds-ecmwf.json` ilman kerroksia), askeltiedosto
      = pelkkä kokonaispilvisyys. Näkyvyys AINA kokonaispilvisyydestä kaikilla malleilla (sovellus +
      hälytykset, `cloudVisibilityFactor`). Säävalikossa pilvinapin alla sarake `#cloudLayerPanel`
      (Kaikki/Matala/Keski/Ylä, `state.cloudLayer`, oletus total, ei muisteta), kerrostiedosto haetaan
      vasta valittaessa (`cg.layerGrid`, `ensureLayerStepLoaded`, `cloudMapSource()`); kerrokset puuttuvat
      (ei `layerFiles` tai kerrostiedoston haku epäonnistui, `layerGrid.onFail`/`unavailable`; ei verkkokatkoksessa)
      -> himmeä + "Ei saatavilla" ja takaisin kokonaispilvisyyteen; mallinvaihto ilman kerroksia samoin. Lippu näyttää valitun kerroksen
      ("Yläpilvet 60 %"), alapalkki ja kaaviot aina kokonaispilvisyys. Mittaukset MUISTIO-lataus.md
      "Pilvikerrokset omiin tiedostoihin".
      Ks. MUISTIO-selvitykset.md "Toteutus: HARMONIEn pilvikerrokset".
    - **Sumu (2026-10-25):** "Pilvet ja sumu" -ryhmän valinta (`state.cloudLayer` total|low|mid|high|fog,
      `CLOUD_OPTIONS`, yksi kerrallaan -> pilvet ja sumu eivät ole yhtä aikaa; ei omaa riviä eikä pikanappia,
      pilvinappi näyttää valitun ikonin, sumu = vaakaviivat). Valinnat ruudukkona 3 + 2 (`lmPills(..., 'grid')`,
      ikoni tekstin yläpuolella), nimet Pilvet / Alapilvet / Keskipilvet / Yläpilvet / Sumu samat valikossa,
      lipussa ja tietonäkymässä (`cloud.layer.*.long`). Data: HARMONIE `Visibility`, ICON-EU `vis` ->
      `clouds-<malli>-fog-stepNN.json` `{t0, vis}`, vis = näkyvyys/50 m (0-100, 100 = yli 5 km,
      `cloud_png.encode_visibility`), meta `fogFiles`; puuttuu -> `fogFiles:false`, pilvet julkaistaan silti.
      Haetaan vain Sumu valittuna, askel kerrallaan (`cg.fogGrid`, `ensureFogStepLoaded`). ECMWF: ei dataa ->
      valinta himmeä + "Ei saatavilla", EI omaa kaavaa. Selain tallentaa tiheytenä fog = 1 - näkyvyys/5 km ja
      piirtää pilvitason varjostimella (sama bikubinen interpolointi -> pehmeät reunat), väri `FOG_STYLE`
      (valkoinen, `u_fog`), peittävyys `FOG_ALPHA_STOPS` (YKSI luokka, portaaton: näkyy alle 5 km, lähes läpinäkyvä
      5 km:ssä -> lähes peittävä valkoinen 1 km:ssä ~0,85, yli 5 km ei mitään; "utu" poistettu 2026-10-25).
      Lippu: sumuikoni + pelkkä luokka "Sumu"/"Ei sumua" (ECMWF "Ei saatavilla"), ei otsikkoa
      edessä (`.cf-row.fog`, `fogClassKey`, `FOG`), ei metrejä,
      EI sanaa "näkyvyys" (= revontulien näkyvyysprosentti). Ei vaikutusta näkyvyysprosenttiin eikä hälytyksiin.
      **Puuttuva data, valinta säilyy (2026-10-25, KAIKILLE tasoille, myös kerroksille):** jos valitulla
      mallilla ei ole valitun tason dataa (Sumu + ECMWF, kerrostiedosto puuttuu), `state.cloudLayer` EI vaihdu
      kokonaispilvisyyteen: valinta himmeänä ruudukossa, pilvinapissa sama ikoni himmeänä (`#cloudsBtn.unavail`),
      kartalle ei piirretä mitään (`cloudMapSource()` -> null), lippu "Sumu: ei saatavilla tällä mallilla"
      (`cloud.layer.unavail`, `.cf-row.unavail`); malli, jolla data on -> taso näkyy heti ilman uutta valintaa.
      Kuvakaappaustilat `sumu-valikko`, `sumu`, `sumu-sat`, `sumu-ecmwf`. Ks. MUISTIO-selvitykset.md "Toteutus: sumutaso".
    - Lisää malli = yksi määrittely `CLOUD_MODELS`-rekisteriin + oma
      fetch-skripti + oma GH Actions -workflow.
    - **IL (editoitu) = FMI:n editoitu ennuste, valittava säämalli (2026-10-27, korvaa 26.10. "aina
      editoitu Tänä yönä"):** `CLOUD_MODELS.edited` (nimi käännetään `labelKey` `model.edited`: "IL (editoitu)" /
      "FMI (edited)" / es "FMI (editado)" / fr "FMI (édité)" / zh "FMI（订正）" - käyttäjän päätös 2026-10-27, ennen
      "Meteorologit (IL)"; `modelLabel/modelShort/modelSrcLabel`), merkki M; selitteet `model.legend.*`
      ("M = Ilmatieteen laitoksen editoitu ennuste (meteorologit)", "H = HARMONIE-malli", "E = ECMWF-malli").
      Data `scripts/fetch-clouds-edited.py` (`pilvidata-edited.yml`, ajastin tunnin välein; ajo NIMELTÄ `origintime`,
      vanhempi kuin julkaistu hylätään): `clouds-edited-meta.json` + `-stepNN.json` 30 h natiivina ~7 km (PNG 255 =
      ei dataa -> `meta.missing` -> NaN -> näytteistys null / kartalla läpinäkyvä, `decodePngField(..., missing)`,
      `nightCloud` = `AuroraCore.editedHourCloud`) + pintatuuli `wind-edited-surface-*` (STRIDE 2, NaN-kulmat 0 m/s).
      `WIND_SOURCES.edited.levels` = vain pinta: muut korkeudet himmeinä + rivi `wind.levelsNa`, ei tuulta (loadWindGrid
      EI enää korvaa puuttuvaa korkeutta ECMWF:llä), lipussa "Ei saatavilla"; kerrokset/sumu "Ei saatavilla" kuten
      muillakin (meta `layerFiles/fogFiles` false). KAIKKI näkymät noudattavat valittua mallia (kartta, lippu, Nyt,
      Tänä yönä `computeNight`, 7 vrk kaikki yöt `weekCloud`: valittu malli, sitten ECMWF 7 vrk). Tänä yönä -välilehdellä (2026-10-28) valinta on PILLERI "Paras aika" -otsikon oikealla
      (`nightModelPillHTML`, `.nt-head`/`.nt-pill`, lyhyt mallinimi + ▾; kaavion alla ei enää lähdetekstiä); 7 vrk:lla
      sama pilleri "Paras yö" -otsikon oikealla (2026-10-28), alalaidan mallimerkkien selite pelkkää tekstiä
      (`cloudSrcBtnHTML` poistettu). Pilleri avaa SAMAN `#modelQuick`-valikon ankkuroituna nappiin (`setModelQuickOpen(open, focus, anchor)`). Oletusmalli
      ennallaan (ECMWF; päätös vertailuraportin jälkeen). Esikatselu: `EDITOITU=1` (kopioi myös tuulen). Hälytyksiin
      ei muutoksia ennen 6.11. (päätettävät MUISTIO-halytykset.md "Päätettäväksi 7.11."). Kuvaustilat
      `meteorologit-kartta` (ilman `--time`: simuloitu kello + tuuli + pilvet jumittaa kuvauksen), `meteorologit-lippu`,
      `malli-yo`, `malli-viikko`, `--model=edited`.
      **Kalibrointiloki (päätös 47) omana työnkulkunaan `kpcal-loki.yml` -> haara `kpcal-loki` (23.11.2026, jatkuu 15.12. jälkeen).**
      **R-lukuloki (päätös 125, 6.12.2026):** `rindeksi-loki.yml` (ajastin 10 min, vain kun jollain R-asemalla pimeää, `schedule.js` `darkOnly: 'r'`/`R_POINTS`)
      -> `scripts/rindeksi-log.mjs` -> haara `rindeksi-loki` (Ilmatieteen laitoksen R-luku + RX, CC BY 4.0; rivi vain päivittyneestä arvosta, kenttärakenne luetaan
      yleisesti `scripts/vertailu/rindeksi.mjs`, raakatiedosto kerran vrk `raw/`). Totuusaineisto yhteiselle mahdollisuusprosentille. Testi `tests/rindeksi.test.mjs`.
      **Ennustevertailuloki (2026-10-27, väliaikainen):** `ennustevertailu.yml` (ajastin xx.30) kirjaa tunneittain
      testipaikoille IL editoitu / HARMONIE / ECMWF 1-72 h etukäteen + havainnot (FMI n_man, Lyngen METAR ENSR)
      haaraan `ennuste-loki` (RAPORTTI.md, status.json); 17.11.-15.12.2026, ks. MUISTIO-selvitykset.md "Ennustevertailuloki".
    - **Kattavuus, tiukka linja (2026-10-22):** pilvisyys ja näkyvyys VAIN valitun
      mallin alueella (`AuroraCore.cloudCovers`), EI varamallia; `visibilityIndex()`
      palauttaa `null` kun pilvikerroin puuttuu (ennen = 1 -> väärä 56 %). Alueen
      ulkopuolella "ei dataa"/"–" + `cloudOutsideNote()` (2026-10-28: ei ECMWF-ehdotusta; ennen: ECMWF-ehdotus vain jos ei jo
      valittu JA `ecmwfCovers()`); Tänä yönä/7 vrk/yön tuntinäkymä yhdellä rivillä
      `cloudOutsideSumHTML()` ("Ei dataa" + mallipilleri + vihjerivi, 2026-10-28); 7 vrk: valittu malli, sitten ECMWF-ruudut, yön
      mallimerkki `CLOUD_MARK` (H/I/E) + selite, tuntinäkymässä `weekSrcSegments()`;
      rajaviiva kartalla `CLOUD_BOUNDS` (2026-10-23: näkyy myös pelkällä tuulella; yksi viiva, pilvi- ja tuulialue samat - HARMONIE-tuulen pohjoisreuna 5 km pilviä etelämpänä; lipun tuulirivi m/s + suuntanuoli, ulkopuolella "ei dataa", ks. MUISTIO-korkeudet-tuuli.md "Tuulen alueen raja"). Alueet: ECMWF 55-75 N /
      30 W-60 E -> 55-85 N 2026-10-22 (myös tuuli ja e7d, `WEEK.tile`), ICON-EU 55-70,5 N / 23,5 W-62,5 E, HARMONIE 55-73,5 N / 1 W-35 E.
      Ks. MUISTIO-mallit.md "Pilvidatan kattavuus".
    - **Laiska pilvilataus (2026-10, ECMWF mukana 2026-10-22):** kaikki kolme mallia jaettu pieneen
      META-tiedostoon (hila+aika-akseli) + yhteen tiedostoon PER aika-askel
      (`model.lazy:true`, `stepFile(i)` `CLOUD_MODELS`-rekisterissä).
      Selain lataa heti vain META:n, ja hakee yksittäisen askeleen vasta
      kun aikajana osuu sen kohdalle (`ensureCloudStepLoaded()`), näyttäen
      sillä välin lähintä jo ladattua askelta (`resolveStep()`) tyhjän
      ruudun sijaan. Kaikki kolme mallia (myös ei-laiska ECMWF) käyttävät
      SAMAA `state.cloudGrid.steps`-Map-rajapintaa piirto-/näytteistys-
      koodissa — ECMWF:lle Map täytetään kerralla ladatun yhden tiedoston
      pohjalta (ei lisäverkkokutsuja), ICON-EU/HARMONIE:lle Mapiin
      kertyy askeleita sitä mukaa kun niitä käytetään.
    - **Pilvitason väri ↔ klikkausmerkin/lipun luku TÄYTYY laskea
      SAMALLA kaavalla (2026-10, palautettu "piirrosmainen" tyyli):**
      `clouds-webgl`-tason fragment-shader (`CWG_FRAG`, `sampleGrid()`)
      käyttää TARKALLEEN samaa **bikubista Catmull-Rom**-interpolointia
      ja SAMAA hilaindeksin reunarajaa (`clamp(uv*(texSize-1), 0,
      texSize-1)` — HUOM: `texSize-1`, EI `texSize-2.0001`, ks. "Opitut
      sudenkuopat" alla, bikubinen reunabugi) kuin klikkauslipun
      `sampleCloudGridField()`/`catmullRom()` (JS) — todennettu Python-
      simulaatiolla koneen tarkkuuden rajalle (~1e-13…1e-15) KAIKKIALLA
      hilassa, myös reunoilla, NELJÄLLÄ eri hilakoolla. Interpolointi
      lasketaan KOKONAAN shaderissa 16:sta `NEAREST`-tekstuurihausta
      (4×4, Catmull-Rom-painot), EI luoteta laitteiston `LINEAR`-
      suodatukseen — pilvitekstuurit ovat ei-kahden-potenssi-kokoisia
      (nlon 361/345/290), ja WebGL1 kieltää `LINEAR`+`REPEAT`-
      yhdistelmän niille (ks. sudenkuopat, NPOT-bugi). EI MITÄÄN
      kohinaa/keksittyä pintayksityiskohtaa (pysyvästi poistettu) - PYÖ-
      REÄT/PEHMEÄT reunat tulevat YKSINOMAAN tästä bikubisesta inter-
      poloinnista, EI mistään sumennuksesta (shaderissa ei ole blur-
      vaihetta lainkaan - todennettu lukemalla koko shaderin lähdekoodi,
      ei arvattu). Väri on jatkuva liukuma läpinäkyvästä/haaleasta
      kylmänharmaan (`thinColor`) kautta valkoiseen (`thickColor`) - EI
      kytketty alfaan. **LÄPINÄKYVYYS (alfa) = S-käyrä (2026-10, korvasi
      8-portaisen `alphaSteps`-taulukon, käyttäjän päätös):** `CLOUD_ALPHA`
      (oletukset `CLOUD_ALPHA_DEFAULTS` = kynnys 0,1 / nousun alku 0,4 /
      nousun loppu 0,9 / katto 1,0 - käyttäjän ?debug-virittämät 2026-10,
      ennen 0,12/0,35/0,85/0,88) -> pysäytyspisteet `cloudAlphaStops()`
      [0,0] [kynnys,0] [alku,0,25] [keskikohta,0,60] [loppu,0,80] [1,katto]
      (nousun alfat katon osuuksina `CLOUD_ALPHA_RISE`), välit smoothstep.
      Alfa on LOPULLINEN peittävyys (`u_opacity` = 1,0). Varjostin lukee
      käyrän 256x1-hakutaulusta (`CWG.lut`, tekstuuriyksikkö 2, LINEAR) -
      käyrän muutos = `setCloudAlpha()` -> `CWG.lutDirty` + `triggerRepaint`,
      EI varjostinmuutosta. Sama käyrä kaikille malleille; JS-vastine
      `cloudAlphaAt()`/`cloudAlphaForPct()` (`?griddebug`). Mitattu headless-
      testissä tasaisella hilalla: kartan alfa = käyrä ±0,005.
      **Viritys: `?debug`-kehittäjäpaneeli** (vasen ylänurkka, pienennettävä):
      liukusäätimet kynnys/nousun alku/nousun loppu/katto, käyräesikatselu
      (25 % ja 70 % merkitty), arvot `rv-debug-cloud-alpha` (VAIN ?debug-
      tilassa - tavallinen käyttäjä näkee aina koodin oletukset), "Palauta
      oletukset", "Kopioi arvot" (valmis `CLOUD_ALPHA_DEFAULTS`-rivi + pisteet
      -> liitä koodiin). Samassa paneelissa revontulien alfa (ks. Revontulet).
      HUOM: paneeli näkyy julkaistulla sivulla vasta kun haara on yhdistetty
      mainiin (todettu 2026-10: "?debug ei näy" = v1.117 oli vain haarassa). **Kartan testitiedot
      (`?debug`, 2026-10-20):** vasemmassa alakulmassa aikajanan yläpuolella
      `#dbgMap`: mittakaavajana (MapLibren ScaleControl, km/mi asetuksista),
      zoom yhdellä desimaalilla, käytössä olevien tiilten taso, maaston-
      varjostuksen voimakkuus (%) ja rantaviivan tarkkuustaso (`coastActiveSource`);
      piilossa infoikkunan ollessa auki. **ENNEN KAUPPAJULKAISUA: `?debug`-
      testinäkymä (paneeli + `#dbgMap`) POISTETAAN tai piilotetaan pysyvästi**
      (samoin `?griddebug`, `?paletti`). **Värit ovat KESKITETTY `CLOUD_STYLE`-vakioon** -
      shaderin lähdekoodi (`CWG_FRAG`) lukee ne `${...}`-template-
      interpolaatiolla MÄÄRITTELYHETKELLÄ.
      **HUOM (2026-10): vasemman yläkulman `#cloudLegend`-selite
      POISTETTU kokonaan** (käyttäjän pyyntö) - `cloudColorAt()`/
      `updateCloudLegendGradient()` poistettu mukana (olivat olemassa
      VAIN selitettä varten); `cloudAlphaForPct()` SÄILYTETTY (lukee nyt
      S-käyrää), koska `?griddebug=1`-diagnostiikka käyttää sitä yhä. Klikkauksen tulos
      näytetään Windy-tyylisenä "lippuna" (`rv-cloudflag`/`cf-*`: tanko
      + vaakasuora lippu, `anchor:'bottom-left'`), ei pyöreänä korttina
      - 2026-10 uusittu käyttäjän esimerkkikuvan mukaan: sulkemisnappi
      PYÖREÄ, halkaisija = lipun korkeus (28px), lipun oikeassa päässä;
      ei vaaleaa reunaviivaa; lipun vasen reuna tasan tangon vasemmassa
      reunassa; tanko 64px, sama väri kuin lippu. **Napautukset (2026-10-22):** `.rv-cloudflag`
      `pointer-events:none`, vain `.cf-flag` (lippu + ruksi) `auto` -> tangon oikea
      puoli ja lipun alus valitsevat uuden pisteen. Kaikki mitat/värit
      `.rv-cloudflag`-säännön CSS-muuttujissa (`--cf-h`, `--cf-bg`, ...).
      **Karttapohjat (uudistettu 2026-10): VAIN kaksi jäljellä**
      (`MAP_STYLES` = `general` + `satellite` - tumma/vaalea/lämmin
      POISTETTU kokonaan). `general` ("Yleiskartta", OLETUS) on
      avaimeton OSM-vektoripohja **OpenFreeMap:ista**
      (`tiles.openfreemap.org/planet`, OpenMapTiles-skeema, MIT-
      lisenssi, EI API-avainta, kaupallisesti käytettävä - käyttöehdot/
      skeema todennettu suoraan heidän sivuiltaan, ks. MUISTIO-kartta.md
      "Karttapohjat uusiksi"). Windy-henkinen tyyli: maa JA meri SAMAA
      väriä (`vt-water`-taso suodattaa `class='ocean'` pois, jättäen
      taustan `background-color`:in näkyviin merenä; `landcover`/
      `landuse`/`park`-tasot JÄTETTY POIS kokonaan ettei maa pilkkoudu
      metsä-/puisto-väreihin), järvet/joet hieman tummempina
      (`class != 'ocean'`-suodatus jättää ne omaksi `vt-water`-
      täytökseen). **KAIKKI värit yhdessä `BASEMAP_GENERAL`-oliossa**
      (hienosäätö yhdestä paikasta). **Rantaviiva + rajat (2026-10, uusittu):
      OpenFreeMapin OMISTA tasoista, EI enää Natural Earth -GeoJSONia**
      (`buildCoastBorderLayers()`): rantaviiva = `water`-tason meri-
      polygonin (`class='ocean'`) reuna (sama OSM-data kuin järvet/joet ->
      osuu jokisuihin, tarkentuu zoomatessa; pienillä zoomeilla skeema
      käyttää itse NE-merta), rajat = `boundary`-taso admin_level 2 ilman
      merirajoja. Mukana MYÖS Satelliitissa (pelkkä openfreemap-lähde
      lisätty). **Rantaviiva ilman tiilisaumoja (2026-10, "musta pysty-
      viiva Kokkolan länsipuolella"):** rantaviiva ja sen varjo EIVÄT
      enää piirry suoraan vektorilähteestä vaan GeoJSON-lähteestä
      `coastline` (`COAST_SRC`), jonka `rebuildCoastLines()` kokoaa
      ladatuista meritiilistä (`map.querySourceFeatures` + MapLibren
      sisäinen `_vectorTileFeature`/`_z/_x/_y`): tiilen rajalla tai sen
      ulkopuolella olevat reunat pudotetaan, muut leikataan tiilen
      alueelle, molempiin suuntiin kulkevat samat janat (kaksi polygonia
      koskettaa) pudotetaan, kulkusuunta säilyy (varjon line-offset).
      Juurisyy: OpenFreeMapin tiilessä meri on paikoin kahtena polygonina,
      jotka koskettavat TÄSMÄLLEEN tiilen rajalla (todettu 22,5° E, z6-rivi
      17: kaksinkertainen viiva, tummuus 67 vs. laskettu 70) - rajalla
      oleva reuna ei jää MapLibren tiilileikkauksen alle kuten puskurissa
      oleva. Tyylikeinoin (meritäyttö viivan päälle) ei voi korjata, koska
      rantaviiva on pilvien päällä. Näkymätön `coast-src`-taso pitää
      meritiilet ladattuina kaikilla tarkkuustasoilla. ÄLÄ palauta rantaa
      `source-layer:'water'`-viivaksi. Ks. MUISTIO-kartta.md "Musta
      pystyviiva Pohjanlahdella". **Satelliitissa (2026-10) TÄSMÄLLEEN samat tiet, joet, järvet
      (täytettyinä) ja paikannimet kuin Yleiskartalla** (käyttäjän päätös:
      samat värit, leveydet, halo, kaikki; vesialueet kokeiluna samoin):
      `buildSatelliteVectorLayers()` = Yleiskartan tasot ilman taustaa,
      maastovarjostusta, meren peittoa ja rantavarjoa (`SAT_SKIP`).
      Ranta ja rajat samat molemmilla, rantavarjo ja maastovarjostus VAIN
      Yleiskartalla. ÄLÄ lisää satelliitille omia värejä/reunuksia. AINOA
      poikkeus (käyttäjän valinta 2026-10): järvet ja joet tummina ilmakuvan
      veden sävyssä `#1f2d36`, peittävyys 0,78 (`satelliteWater`); pilvien
      päällä oleva järvikopio samalla värillä. **Kevyt Windy-ilme (2026-10):** rantaviiva tummanharmaa
      läpikuultava (ei musta), 0,9-1,6 px zoomin mukaan (n. 1,5 px lähellä, Windyn taso); varjo YKSI pehmeä taso. **Varjo EI
      summaudu (2026-10):** piirretään TÄYSIN PEITTÄVÄLLÄ valmiiksi
      lasketulla värillä (`coastShadowColorAt()` = tausta + musta *
      peittävyys) PILVIEN ALLA heti taustan jälkeen (ei Satelliitissa) -
      päällekkäiset varjot eivät voi olla tummempia kuin huippuväri.
      **Häivytys (2026-10):** tummin heti rannassa, hiipuu Gaussin
      käyrää pitkin nollaan (`coastShadowCurve`/`SigmaFrac`/`FadePxByZoom`/
      `PeakByZoom`) - koottu `coastShadowBands` täysin peittävästä
      kaistasta (leveä+vaalea alla, kapea+tumma päällä), koska MapLibren
      viivaprofiili on aina symmetrinen; mitattu profiili z9,5: 19/24/22/
      18/13/9/6/2/0 per px, ei ulkoreunaa (vanha: rako + tasavahva kaista).
      Mitattu headless-testissä: avoin ranta / kapea salmi / tiheä saaristo
      = 22,7 / 22,7 / 22,7 (vanha läpikuultava: 19 / 33 / 70) luminanssi-
      yksikköä taustaa tummempi. EI käytetty FBO+gl.MAX:ia: MapLibren
      tiilien stencil-leikkaus ja viivageometria eivät ole custom-tason
      käytettävissä; rajat vaaleammat/ohuemmat kuin
      ranta, `borderDashFromZoom` (7,5) alkaen viiva-piste-viiva vakio-
      levyisellä tasolla (kuvio sama näytöllä kaikilla zoomeilla, mitattu
      z8/z12). KAIKKI arvot `BASEMAP_GENERAL`:issa (`*ByZoom`-parit).
      Testattu headless-Chromiumissa OSM-pohjaisella 100 m meripolygonilla
      (+ NE 50m/10m pienillä zoomeilla, kuten OpenMapTiles) Pohjois-
      kalotilla, Perämerellä ja Lofooteilla - EI oikeilla OFM-tiilillä.
      Varjo merenpuolella `line-offset`:illa, merkki +1 perustuu
      MVT-spesifikaation rengassuuntaan (ulkorengas myötäpäivään, reiät
      vastapäivään -> meri aina oikealla). **Varjon leveys TÄYTYY pysyä
      tiilipuskurin (8 px) sisällä** (`tileBufferPx`, rajattu koodissa) -
      meri-polygonin leikkausreuna on tiilen puskurissa ja MapLibre leikkaa
      sen pois vain jos varjo ei ulotu puskuria pidemmälle; todennettu
      headless-Chromiumilla oikealla MapLibre 3.6.2:lla ja synteettisillä
      MVT-tiilillä (10 px varjo -> 5013 virhepikseliä tiilirajoilla, 6,5 px
      -> 0), EI oikeilla OpenFreeMap-tiilillä (ei verkkoa testiympäristöstä).
      **Maaston varjostus (2026-10):** AWS Terrain Tiles (Terrarium,
      avoin, ei avainta, attribuutio pakollinen - ks. MUISTIO-kartta.md)
      `hillshade`-tasona heti taustan päällä; merenpohjan muodot peitetään
      taustavärisellä meripolygonilla (`vt-ocean-mask`). Säädöt
      `BASEMAP_GENERAL.hillshade`. Vain Yleiskartta. Näkyy zoomista
      `startZoom` 4 (voimakkuus 0) ja täysvoimaisena `fullZoom` 5:stä
      (Windyn mukaan, käyttäjän valinta); häivytetään esiin latautuessa
      (`fadeInHillshade()`, `HILLSHADE_FADE_MS`). Tarkkuutta EI muutettu.
      **Tarkkuustasot (2026-10, 3. kierros):** sama OpenFreeMap-lähde
      määritelty useaan kertaan pienemmällä `maxzoom`:illa (`detailLevels`,
      `detailSources()`, `perDetailLevel()`): zoom < 6 tiilitaso 5 (NE 10m
      -meri - Planetilerin OSM-ranta alkaa vasta tasolta 6!), 6-8 taso 6,
      8-9 taso 7, 9-10 taso 8, täysi OSM zoomista 10. Sääntö: enintään 2
      tasoa natiivia karkeampi -> yleistys <= 0,8 px (ranta seuraa
      maastoa), luodot alle 4-8 px pois (ei Lofootien rykelmiä). 2. kierros
      käytti NE 10m:ä zoomiin 8,5 asti -> Harstadissa kulmikas ranta.
      Ranta, varjo, rajat, järvet ja joet käyttävät samaa tasoa. Lähizoomilla
      rannan/rajojen väri ja leveys liukuvat teiden arvoihin
      (`lineNearZoom`). Ks. MUISTIO-kartta.md "Rantaviivan tarkkuustasot,
      3. kierros" (myös testitapa: synteettiset Planetiler-sääntöiset
      tiilet korkeusaineiston rantaviivasta).
      Nimitasot (`vt-label-country`/`vt-label-city`) pilvien PÄÄLLÄ
      `reorderAllLayers()`:in kautta. **Maanosat ja valtameret (2026-10):**
      kaukaisimmilla zoomeilla `vt-label-continent` (isoin kirjaimin,
      harvennettu) ja `vt-label-ocean` (kursiivi, merien väri) OMASTA
      GeoJSON-aineistosta (`WORLD_LABEL_POINTS`, 7 maanosaa + 5 valtamerta,
      nimet i18n.js `geo.*`, `worldLabelsGeoJSON()`, päivittyy kielenvaihdossa
      `applyMapLabelLanguage()`:ssa). Siirtymä PERÄKKÄINEN (`WORLD_LABELS`:
      häivytys fadeStart 2,5 -> switchZoom 2,8 = tasojen maxzoom; maiden nimet
      minzoom 2,8, opacity 0 -> 1 zoomiin countryFull 3,2) -> ei koskaan
      molempia yhtä aikaa (näkymätönkin nimi varaisi tilaa törmäyksessä).
      Tiilien `water_name` class 'ocean' pois `vt-label-sea`:sta (ei tuplia).
      Miksi oma aineisto: OpenFreeMapissa on place/continent (z0-3) ja
      water_name/ocean, mutta nimiä kaikilla kielillä ja OSM-pisteiden
      sijaintia ei voitu tarkistaa (tiilet estetty testiympäristöstä). **Tiet/joet/järvet pilvien läpi
      (2026-10):** `VT_OVER_CLOUD_IDS` (joet `vt-waterway~*`, tiet
      `vt-road-*`) nostetaan heti `clouds-webgl`:n päälle samassa
      keskinäisessä järjestyksessä ja samoilla zoomrajoilla; järvet
      piirretään pilvien alle normaalisti JA läpikuultavana kopiona
      (`vt-water-over`, `lakeOverCloudOpacity` 0,5) pilvien päälle -
      pilvettömässä kohdassa sama väri saman päällä, ei muutosta.
      Maastovarjostus/meren peitto/rantavarjo jäävät pilvien alle
      (peittäviä pintoja). Testattu headless-Chromiumissa synteettisellä
      järvellä/joella/tiellä + 100 %:n pilvialueella. **Lähdemaininnat
      (2026-10, uusittu): MapLibren attribuutionappi (i) ja dynaaminen
      `cloud-attr`-lähde POISTETTU.** Tilalla: (1) asetusikkunan otsikon
      vieressä i-nappi (`#aboutBtn`, `.panel-info`) -> "Tietoja ja lähteet"
      -ikkuna `#aboutPanel` (OSM-linkki openstreetmap.org/copyright, säädatan
      lähteet `settings.weatherSources`, versio + `ABOUT_SOURCES`: nimi,
      kuvauksen i18n-avain `about.*`, lisenssi, linkki; `renderAbout()`) -
      lähdetiedot VAIN tässä yhdessä paikassa. **Lasimainen (käyttäjän toive
      2026-10):** aukeaa asetusikkunan PÄÄLLE (asetukset jäävät auki ja näkyvät
      sumeina, `backdrop-filter: blur`), sisennetty `--about-inset`, korkeus
      rajattu asetusikkunan sisään (`setAboutOpen()`), oma ruksi palaa
      asetuksiin, `closeMenu()`/muu valikko sulkee molemmat; (2) `#mapCredit`
      kartan vasemmassa alakulmassa: leveällä näytöllä (>= 700 px)
      "© OpenStreetMap contributors" pysyvästi, satelliittipohjalla
      (`body.sat`, `renderMapCredit()`) Esrin maininta AINA (puhelimella
      aikajanan yläpuolella); (3) puhelimella käynnistyessä `#osmIntro`
      (linkki openstreetmap.org/copyright) vasemmassa yläkulmassa logon alla
      `OSM_INTRO.ms` (5 s) tai ensimmäiseen KÄYTTÄJÄN kartan liikutukseen/
      zoomaukseen (movestart/zoomstart + originalEvent), sitten häivytys
      (`body.osm-intro`/`osm-fade`, `startOsmIntro()`); vain käynnistyksessä,
      ei taustalta palatessa (avaussivu poistettu 2026-10). Tyylien `attribution`-kentät ovat enää dokumentaatiota.
      Uusi lähde -> lisää `ABOUT_SOURCES`:iin + `about.*` kaikille kielille.
      Perusteet ja avoimet kysymykset (OSM:n 5 s -sääntö, Esrin kaupallinen
      käyttö): MUISTIO-kartta.md "Lähdemaininnat". `switchMapStyle()` tekee nyt
      AINA täyden `map.setStyle()`-uudelleenlatauksen (ei enää kevyttä
      yhden-tason-vaihto-oikotietä, joka ei riitä monitasoiselle
      vektorityylille). Ks. MUISTIO-kartta.md ja MUISTIO-pilviluku.md.
  - **TASOVALIKKO JA PIKAPALKKI (2026-10-24, KORVAA alla olevat Karttanapit/Toimintonapit-
    kuvaukset säänapin, karttapohjanapin, hammasrattaan ja alivalikkosarakkeiden osalta):**
    ☰ (`#menuBtn`, ACTIONS `menu:'layerMenu'`) avaa oikealta liukuvan lasipaneelin `#layerMenu`
    (`renderLayerMenu()`, 3. versio 2026-10-24): yhtenäiset rivit `lmGroup` = ikoni + nimi + i-nappi (jos on)
    + kytkin oikealla, pillerit `lmPills` rivin alla. Järjestys: Revontulet, Pilvet (Kaikki/L/M/H, puuttuvat
    himmeinä + "Kerrokset: ei saatavilla"), Tuuli (10 m / 1,5 / 5,5 / 9 km), Kamerat, Karttapohja (`nosw`:
    ei kytkintä, taitettu kartta -ikoni, pillerit); erotinviiva, Asetukset ja Tietoja ja lähteet. Nimi AINA
    samanvärinen - tila näkyy vain kytkimestä ja valitusta pilleristä. Ikonit yksivärisiä, paitsi revontulet
    värillisenä (`auroraIconSVG`, käyttäjän valinta 2026-10-24; yksivärinen kokeiltu ja hylätty).
    Maaston varjostus EI ole valinta (poistettu 2026-10-24): aina Yleiskartalla, ei Satelliitissa.
    Ryhmä pois -> pillerit himmeinä, valinta säilyy, pillerin napautus kytkee ryhmän päälle.
    **Valitun pillerin napautus kytkee pois (2026-10-30, käyttäjän päätös, `lmAction`):** Pilvet ja sumu / Tuuli:
    valitun pillerin napautus = ryhmä pois (valinta himmeänä), himmeän valitun napautus = takaisin päälle samalla
    valinnalla, muu pilleri = päälle + vaihto. Karttapohja ennallaan, lukitut/"Ei saatavilla" kuten ennen. Haptinen
    `impact` päälle/pois (myös kytkinriveillä). Sama logiikka natiivissa iOS-alaikkunassa (toiminnot menevät
    `lmAction`iin). Testi `screenshots.mjs --states=pilleri-pois`.
    **Näkymät paneelin sisällä:** `#lmMain` / `#settingsPanel` / `#aboutPanel` (`.lm-view`, `setLmView`),
    ylhäällä "‹ Tasot" (`.lm-back`); avaus alkaa aina Tasot-näkymästä. **Selitteet** (`#auroraInfo` /
    `#cloudInfo` / `#windInfo`, `.lm-pop`) aukeavat paneelin päälle sen rajojen sisään keskitettyinä
    (`openLmPop`/`closeLmPop`, `state.lmPop`, EI `state.openMenu`); ruksi tai napautus ulkopuolelle
    (`#lmPopBg` + paneeli) sulkee vain selitteen. ☰ muuttuu ruksiksi (CSS, z 36) ja sulkee kaiken;
    myös kartan napautus ja pyyhkäisy oikealle; Esc: selite -> näkymä -> paneeli.
    Englantilaiset yksiköt: tuulen korkeudet jalkoina (`WIND_LEVEL_FT` 33 / 4 900 / 18 000 / 30 000 ft).
    **Pikapalkin kevennys (2026-10-28, käyttäjän päätös):** Revontulet- ja Tuuli-napit POISTETTU pikapalkista
    (vain tasovalikossa; tila ennallaan, revontulet oletuksena päällä; latausmerkki vain pilvinapissa `NET_BTNS`).
    Järjestys ☰, Pilvet, Kamerat, Omat paikat, Oma sijainti (tasaväliset 2026-10-28). Tasojen päällä/pois-tilaa ei tallenneta
    uudelleenkäynnistyksen yli (ei ennenkään). **Viimeistely (2026-10-25):** pikapalkki KIINTEÄ `BTN_STACK`: pilvet (`#cloudsBtn`, kuvake
    `cloudLayerIcon()`), kamerat (sumu on pilvinapin valinta) ja viimeisenä oma sijainti
    samalla välillä kuin muut (`placeLocate`; 10 px lisäväli poistettu 2026-10-28, käyttäjän päätös). Ei nastoja/pitkää painallusta. Asetuksissa
    "Näkymä"-osio: (HISTORIA) kytkin "Näytä pikapalkki" POISTETTU 29.11.2026 (päätös 103): pikapalkki aina näkyvissä,
    vanha `rv-quickbar` jätetään huomiotta (testi `--states=yo-lukitus,pikapalkki-pois`). Yksittäisten nappien
    piilotus (`rv-hidden-btns`, `renderButtonSwitches`) POISTETTU. Pois päältä oleva pikanappi neutraali
    (`--ink`), päällä vihreä reunus -> sama tila kuin tasovalikon kytkin. Tasokohtaiset i-napit ja
    selite-ikkunat (`.lm-pop`, `openLmPop`) POISTETTU: yksi i-nappi otsikon vieressä ("Tasot ⓘ", `#lmInfoBtn`)
    -> paneelin sisäinen näkymä `#lmInfoView` ("‹ Tasot", `renderLmInfo`): väliotsikot Revontulet, Pilvet,
    Tuuli (+ `lm.info.link`: kerrosten ja tuulikorkeuksien yhteys), Kamerat, Karttapohja. Säämalli EI enää
    asetuksissa: vain aikajanan pikavalinta `#modelQuick`; rivillä VAIN mallin nimi ja tarkkuus
    (päivitysaika "päivitetty 10.12" + `MODEL_RUN`/`fetchModelRuns` poistettu 2026-10-25, käyttäjän päätös).
    Tuulen korkeus valitaan VAIN tasovalikosta (`#windAlt` poistettu 2026-10-24); lipun tuulirivi näyttää
    valitun korkeuden (`flag.windAt`: "Tuuli 5,5 km"). Revontuli-ikoni tasovalikossa ja pikapalkissa
    rajattuna verhoon (`auroraIconSVG(size, cls, tight)`, viewBox 1 4.5 24 16, 3:2) -> näkyvä
    koko ~22 x 14 px kuten pilvi/tuuli/kamera (mitattu); lipussa sama rajaus 18 x 12. Tähdet poistettu kaikkialta. Omat piirrokset A-D5
    kokeiltu ja hylätty (käyttäjä piti värillisen).
    Valikot piirretään vasta käynnistyksen lopussa (`LM_READY`, apufunktiot `const` -> TDZ). Poistettu:
    `#weatherBtn`, `#mapStyleBtn`, `#settingsBtn`, `#weatherMenu`, `#windLevelPanel`, `#cloudLayerPanel`,
    `#mapStylePanel`, `#auroraMenu`, `body.settings-hidden`, `#aboutBtn`, `setAboutOpen`, `setHillshade`/`rv-hillshade`. Ks. MUISTIO-infoikkuna.md "Tasovalikko".
  - **Tiekartta lähellä (2026-10-28, Windyn tapaan):** Yleiskartan tyyliin zoomin mukaan tulevat tasot
    (`BASEMAP_GENERAL.roadDetail`/`roadRef`): z9- tienumerot (`vt-road-ref`, seututiet `vt-road-ref2` z11-),
    z11- kylät (`vt-label-village`; 2026-11-14 z9-, pikkupaikat z11-, `symbol-sort-key` rank), järvien (`vt-label-lake`) ja z12- jokien nimet (`vt-label-river`); **7.12.2026 (päätös 128):** revontulimatkailun paikkakunnat (Pello, Kittilä, Levi, Inari, Abisko, Lyngseidet, Kautokeino ym.; tiilissä jo aikaiset Tromssa/Kiiruna/Alta EIVÄT listassa) omasta luettelosta `AURORA_PLACES` zoomista 5,5 (`vt-label-aurora`, kaupunkien alla törmäyksissä; samat nimet suodatetaan tiilitasoista alueella, `auroraPlacesTileFilter`),
    z12- paikallistiet (`vt-road-local`), z13- huoltotiet, metsäautotiet (katko), polut (piste), rakennukset,
    kylänosat (`vt-label-hamlet`), z14- kadunnimet (`vt-road-name`). Pienet tiet ja rakennukset PILVIEN ALLA
    (ei `VT_OVER_CLOUD_IDS`:ssä), pää- ja seututiet pilvien päällä kuten ennen; nimet `GENERAL_VT_LABEL_IDS`.
    Väri `roadDetail.color` (tumma, ei kirkkaita teitä), `roadColor` tummennettu. Satelliitti: samat paitsi
    rakennukset ja polut (`SAT_SKIP`). Enimmäiszoom ennallaan 15 (`MAP_MAX_ZOOM`). `mapNetError` lokittaa nyt
    tyylivirheet (oma kuuntelija esti MapLibren oletuslokin), `screenshots.mjs` kerää ne. Kuvat oikeilla tiilillä
    väliaikaisella työnkululla (ks. MUISTIO-kartta.md "Tiekartta lähellä").
  - **Lippu pinona (2026-12-14, päätös 157):** `.cf-flag` sarakkeena: `.cf-tools` (näkyvyys, reitti, tähti, X) ylimpänä (`order:-1`), `.cf-content` tasojen rivit alla (piilossa ilman tasoja). `flagRowsSync` (updateFlag) asettaa `--cf-cut`: rivejä yli `FLAG_ROWS.full` 3 -> tanko lyhenee `rowPx` 24 px/rivi, lipun yläreuna pysyy. Testi `--states=lippu-pino`.
  - **Omien paikkojen nimiehdotus "Paikka, Kunta" (2026-11-16, päätös 59):** `openPlaceSave` hakee rinnakkain
    `lookupPlaceName` (ennallaan) ja `lookupKunta` -> `AuroraCore.placeNameWithKunta` (sama kuin kunta tai sen muu
    virallinen nimi -> kerran; ei kuntaa -> paikannimi; ei paikannimeä -> koordinaatit; yli `PLACES_CFG.nameMax` -> kunta pois).
    Kunta `AuroraCore.kuntaAt(data, lat, lon)` (rajauslaatikko + even-odd) aineistosta `data/kunnat.json` (FI Tilastokeskus 1:1M
    CC BY 4.0, SE SCB CC0, NO Kartverket CC BY 4.0; `scripts/build-kunnat.py`, ajetaan `.github/kuntarajat.env`-muutoksella
    claude/**-haaralla -> `kuntarajat.yml` kommitoi haaraan). Ladataan vasta ensimmäisellä tallennuksella (`loadKunnat`, fetchJSON
    cacheFirst, avain `kunnat-v<KUNNAT.version>` -> uusi aineisto = nosta versio). Ylläpidetään mainissa kuten cameras.json
    (.gitignore-poikkeus, publish-pages, sync-pages). Testit `tests/kunnat.test.mjs` + `tests/fixtures/kunnat-rajapisteet.json`,
    kuvaustilat `paikka-kunta`, `paikka-kunta-virhe`.
  - **Paikan kuvake (2026-12-14, päätös 160):** `icon` = `AuroraCore.PLACE_ICONS` (star oletus = ei kenttää, fire, parking; laavu poistettu 14.12.); valinta `#placeDlgIcons` (`openPlaceDlg({icon})` -> `onOk(nimi, kuvake)`), muokkaus `placesEdit`, kartalla `place-<avain>` (`placeIconImage`), lista/valinta `placeIconSvg`. Uusi kuvake -> PLACE_ICONS + `PLACE_ICON_PATHS` + `places.icon.<avain>` kaikille kielille. Testit `tests/places.test.mjs`, `--states=paikka-kuvake`.
  - **Omat paikat (2026-10-25, vaihe 1, mainissa 2026-10-25, testattu puhelimella):** tallennus lipun
    tähtinapista (`.cf-star`, `onFlagStar`) tai pitkällä painalluksella kartalla (`bindLongPress`,
    `LONG_PRESS` 550 ms, seuraava klikkaus ohitetaan); oma sijainti EI tallennu automaattisesti. Nimiehdotus =
    lähin paikannimi OpenFreeMapin `place`-tasosta (tiilet puretaan itse `mvtLayerPoints`, `nearestPlaceName`,
    zoomit `PLACE_LOOKUP.steps` 12/6 km, 10/20 km, 8/40 km -> toimii myös kaukaa), varalla koordinaatit.
    Kartalla kultaiset tähdet (`places-star`, `PLACE_LAYER`), napautus avaa lipun. **Pikapalkin tähtinappi
    (2026-10-29, kuten kameranappi, käyttäjän päätös):** `#placesBtn` = toggle `state.placesOn` (oletus päällä, `rv-places-on`):
    tähdet kartalle/pois (`renderPlacesLayer` visibility, `placeAtPoint` vain päällä); päälle kytkettäessä aukeaa rivi
    `#placesMenu`, jonka listanappi `#placesListOpenBtn` (`openPlacesView`) avaa `#placesView`:n tasopaneeliin.
    Testi `screenshots.mjs --states=paikat-nappi`. Tila luetaan `state`-alustuksessa (`loadSavedPlacesOn`, 22.11.: myöhempi luku
    jätti napin päälle kylmäkäynnistyksessä), regressiotesti `--states=paikat-kylma`. Rivi: napautus siirtää kartan + lippu, kynä = nimeä uudelleen,
    roskakori = poisto vahvistuksella (`#placeDlg`). Raja `PLACES_CFG.max` 50 (ilmoitus). Tallennus
    `rv-places` = `{v:1, places:[{id,name,lat,lon,createdAt,updatedAt}]}` (aurora-core `placesParse/
    Serialize/Add/Rename/Remove`, testit `tests/places.test.mjs`); viallinen data -> talteen
    `rv-places-viallinen`, tuntematon uudempi versio -> vain luku. Kielet fi/en (zh/es/fr englanniksi,
    merkitty KÄÄNTÄMÄTTÄ). Toimintatesti `screenshots.mjs --states=paikat-toiminta`. Ei vielä: Pro-raja,
    varmuuskopio, tasovalikon kytkin, ennusteet kaikille paikoille. **Capacitor-versiossa (käyttäjän päätös
    2026-10-25)** paikat sovelluksen omaan tallennustilaan (EI localStorage) + iCloud-/Android-varmuuskopio
    samassa yhteydessä. Ks. MUISTIO-infoikkuna.md "Omat paikat".
  - **Reittiohjeet (2026-10-28):** nappi (Lucide `navigation`) lipussa tähden vasemmalla (`.cf-nav`, `onFlagDirections`)
    ja Omat paikat -rivillä kynän vasemmalla (`data-act="nav"`) -> `openDirections(lat, lon, nimi)`: ajo-ohjeet puhelimen
    sijainnista. iPhone-sovellus: Applen Kartat (`maps://?daddr=`); jos Google Maps (`comgooglemaps://`) tai Waze (`waze://`)
    asennettu (`@capacitor/app-launcher` `canOpenUrl`, Info.plist `LSApplicationQueriesSchemes`), valintaikkuna
    (`openPlaceDlg({choices})`), valinta `rv-nav-app`, vaihto asetuksista (`#navRow`/`#navSeg` Kysy/Apple/Google/Waze, vain kun
    useampi asennettu). Android-sovellus: `geo:lat,lon?q=lat,lon(nimi)` -> järjestelmän sovellusvalinta (ei yhteistä
    ajo-ohjelinkkiä). Selain: Google Mapsin `maps/dir/?api=1&destination=` uuteen välilehteen. Nimi välittyy vain Androidin
    geo-linkissä (muut saavat koordinaatit, nimi geokoodattaisiin). Testit `screenshots.mjs --states=reitti-lippu,
    reitti-lista,reitti-android,reitti-ios` (simuloitu AppLauncher). Ks. MUISTIO-infoikkuna.md "Reittiohjeet".
    **Lähimmälle tielle (2026-11-14):** karttasovellus ei löydä reittiä pisteeseen kaukana tiestä -> `openDirections`
    hakee heti lähimmän ajettavan tien (`nearestRoad`: OpenFreeMap `transportation`, `AuroraCore.ROAD_SNAP`/`nearestRoadPoint`/
    `mvtLayerFeatures`/`tilesInRadius`; metsäautotiet (track) MUKANA, käyttäjän päätös; ei path/ferry) ja antaa sen määränpääksi
    (`navTarget`, ilmoitus `nav.snapped`). Track on OpenFreeMapissa VAIN tiilitasolla 14 -> haku z14 0,5 km -> 2 km -> z12 6 km
    -> z9 30 km. Alle 150 m tiestä tai ei tietä 30 km:llä -> alkuperäinen piste. Selaimessa ikkuna avataan heti (ponnahdusesto). Testit
    `tests/road-snap.test.mjs`, `--states=reitti-tie`; reitti-tilat korvaavat `window.nearestRoad`in.
  - **Karttanapit (2026-10):** KAIKKI pyöreät napit (myös alivalikkojen)
    CSS-muuttujista `--btn`/`--btn-gap`: tietokoneella 40/10 px, puhelimella
    44/11 px (ennen 46/12), kuvakkeet skaalautuvat (`calc(var(--btn)*...)`);
    JS lukee samat arvot (`btnMetrics()`). YLÄRIVI (`--btn-top`): vasemmalla
    logo + nimi omalla tummalla pyöristetyllä taustalla (`header`, korkeus
    `--btn` -> logon ja nappien keskikohdat samalla korkeudella; yläreunan
    tummennusliukuma POISTETTU), oikealla valikkonappi (`#menuBtn`, kolme
    viivaa) ja sen vasemmalla Asetukset (`#settingsBtn`, hammasratas). Valikko-
    nappi näyttää/piilottaa toimintonapit JA Asetukset-napin
    (`body.settings-hidden`, tila localStoragessa `rv-settings-hidden`,
    try/catch - nimet säilytetty yhteensopivuuden vuoksi). Pino ylärivin
    alla ylhäältä alas `BTN_STACK`-järjestyksessä (2026-10: oma sijainti,
    säänappi, revontulet, kamerat, oma sijainti, karttapohja - infonappi
    POISTETTU 2026-10, infoikkuna avataan alapalkista; karttapohjan paikka
    avoin kysymys, ks. MUISTIO-infoikkuna.md "Alapalkki") SEKÄ tietokoneella
    (CSS, `--i`) että puhelimella (`placeLocate()`, toinen sarake kun tila loppuu
    aikajanaan); paikannus AINA näkyvissä (`fixed:true`, ei
    piiloudu valikkonapista eikä ole asetuksissa piilotettavissa). Kaikki
    pinon napit = luokka `.fab` (yksi CSS-sääntö). Alivalikon napit
    (`.menu-opt`) = SAMA koko, reunus ja varjo kuin `.fab`, ja samalla
    korkeudella kuin oma toimintonappinsa (mitattu: keskikohdat täsmälleen
    samat, 390 ja 1280 px). Rivi on vieritettävä (`.menu-row.scroll`) VAIN
    kun se ei mahdu - vieritysalue leikkasi varjon näkyväksi neliöksi.
    **Kuvakkeet kokonaisina pikseleinä** (`--ico` 18/20 px, `--ico-lg`
    24/26 px revontuli- ja i-napille): murtolukukoko (19,125 px) + napin
    scale-animaatio jätti ruudukkoikonin ajoittain sivuun keskeltä. Asetukset (kiertyy auki ollessa)
    avaa `#settingsPanel`-ikkunan
    (kielivalinta) - ikkunat (`.info-panel`) ovat `state.openMenu`-arvoja
    kuten asetusrivit, ja puhelimella ne jättävät nappisarakkeen näkyviin
    (`right: 30px + --btn`), jotta toisen napin napautus sulkee ne. Zoom-napit POISTETTU (2026-10): rulla, tuplaklikkaus,
    +/- ja nipistys riittävät. Kartta EI käänny eikä kallistu millään
    tavalla (`dragRotate:false`, `touchPitch:false`, `maxPitch:0`,
    `touchZoomRotate/keyboard.disableRotation()`). Piilossa + jokin toiminto päällä -> piste
    hammasrattaassa (`body.any-on`). **Näkyvät napit (2026-10):** Asetuksissa
    kytkin jokaiselle `BTN_STACK`-napille (`renderButtonSwitches()`), oletus
    kaikki näkyvissä, `rv-hidden-btns` (try/catch). Piilotettu nappi saa
    `.btn-off`-luokan, sen taso sammutetaan (`turnOffHiddenLayer()`; myös
    käynnistyksessä), ja pino tiivistyy: `placeLocate()` asettaa
    tietokoneella `--i`:n vain näkyville napeille ja ohittaa puhelimella
    piilotetut. Asetukset- ja valikkonappi eivät ole piilotettavissa.
  - **Toimintonapit ja asetusrivit (2026-10):** YKSI rekisteri `ACTIONS`.
    Tyyppi a (`toggle`): revontulet, kamerat - napautus päälle/pois. Tyyppi b (`menu` ilman togglea): sää, karttapohja
    - napautus avaa/sulkee asetusrivin. **Säänappi (2026-10)** (`#weatherBtn`,
    pilvi+aurinko) korvasi pilvi- ja tuulinapin: rivi `#weatherMenu`
    säänapista poispäin pilvet (`#cloudOptBtn`) · tuuli (`#windOptBtn`,
    kolmen tuuliviivan Lucide "wind" -ikoni käyttäjän mallin mukaan),
    kumpikin kytkee oman tasonsa; säänappi `.on` kun jompikumpi päällä.
    3. taso: tuulen korkeudet + i-nappi `#windInfoBtn` (-> `#windInfo`, `renderWindInfo()`, 2026-10-22) `#windLevelPanel` (`.menu-col`) sarakkeena
    tuulinapin ALLE (`positionWindColumn()`), vain kun säävalikko auki JA
    tuuli päällä; valittu korkeus `.active`. Karttapohjassa valitun
    napautus ei tee mitään. Kamerat ja revontulet = a + `menuOnActivate` (päälle
    kytkettäessä aukeaa rivi: "Kaikki kamerat" -ruudukkonappi / i-nappi,
    joka avaa revontulien infoikkunan `#auroraInfo` - ikkuna on
    `state.openMenu`-arvo kuten rivit, ks. MUISTIO-revontulet.md). Rivit omassa
    `#menus`-säiliössä (fixed, inset 0, z 35 = nappien+paneelin päällä,
    modaalien alla, pointer-events vain riveillä), `positionMenu()`
    asemoi napin vasemmalle samalle korkeudelle (toisen sarakkeen napit
    huomioiden; hyvin matalalla näytöllä varasijoitus napin alle), liian
    pitkä rivi vierittyy. Vain yksi rivi auki (`state.openMenu`); sulkeu-
    tuu napista, toisesta napista tai kartan napautuksesta (joka EI
    silloin valitse pistettä). Päällä = `.on` (2 px reunus + ikoni
    `--aurora`), aktiivinen asetus `.menu-opt.active` samalla tyylillä.
    Siirto a -> b: poista `toggle`, lisää `menu` + rivin napit.
    Oma sijainti on kertatoiminto (ei rekisterissä, ei reunusta).
    Kuvakkeet: Satelliitti = OIKEA ilmakuva (`STYLE_SVG.satellite`: yksi
    Esri World Imagery -tiili `SAT_THUMB` = 16/37331/18920 (Kehä III ×
    Lahdenväylä, käyttäjän valinta, kierretty 90° myötäpäivään `rot`;
    valintanäkymä `?ilmakuva=1` poistettu), varalla piirretty
    `SAT_THUMB_FALLBACK`; mainittu `ABOUT_SOURCES`:ssa). Esikatselut täyttävät
    koko pyöreän napin (`#mapStylePanel .style-opt > svg/img`, id-taso: muuten
    kuvakkeiden kokosääntö `:is(...,.menu-opt) > svg` kutistaa Yleiskartan
    piirroksen neliöksi - todettu 2026-10, commit cbc2757), revontulet =
    piirrostyylinen verho (2026-10: haalea takaverho poistettu - näytti
    pienenä punertavalta laatikolta), vihreä alaosa liukuu ylöspäin
    kirkkaaseen punaiseen (#FF2D55), tähdet valkoisia pisteitä. 3. versio
    (2026-10): punainen SEURAA verhon aaltoilevaa yläreunaa (yläreunaa
    pitkin pehmennetty leveä punainen viiva, rajattu verhoon - suodattimen
    alue koko ikoni, muuten tuli suora raja), pystysäteet rajattu verhon
    sisään, kirkas alareuna päättyy verhon sivuihin (sivurajaus) -
    YKSI yhteinen kuvake `auroraIconSVG()` toimintonapissa JA lipussa
    (omat gradientti-id:t per kopio). Revontulien i-nappi (2026-10,
    käyttäjän malliliite): kursiivi-i (koukku, kalteva varsi, häntä), piste
    varren KALTEVAN akselin jatkeella (ei samalla pystyviivalla - kursiivissa
    oikein), kuvio ympyrän keskellä; 2. versio (2026-10, käyttäjän uusi
    malliliite): paksumpi varsi (2,3), piste selvästi erillään varresta,
    kuvake `--ico-lg` (~0,6 x --btn). Ympyrä r 10 (oli 9); kirjain
    keskitetty ympyrään pikselimittauksella (translate .05/.32). i-napin
    paikka napin vasemmalla samalla korkeudella on TARKOITUKSELLINEN (sama
    kuin kaikilla asetusriveillä, `positionMenu()`; mitattu keskikohdat
    samat).
  - **Ikkunoiden otsikkorivi ja ruksi (2026-10): YKSI yhteinen rakenne**
    `.panel-head` > `.panel-title` + `.panel-close` (Asetukset, revontulien
    info, kamerakortti, Kaikki kamerat). Infoikkunassa `#info` EI otsikkoa
    eikä ruksia (2026-10): kahva + sijaintikytkin, ks. Infoikkuna. Ikkunan sisämarginaali ylhäällä 14 px ja oikealla
    16 px -> ruksi (44x44, X 14 px) aina 6 px kulmasta, otsikon rivi ruksin
    keskikohdalla (mitattu: otsikko 28,5 / ruksi 29 px yläreunasta, kaikki 5
    paneelia, 390 ja 1200 px). Uusi ikkuna -> käytä samoja luokkia, ÄLÄ tee
    omaa ruksia. Ilman otsikkoa/ruksia tarkoituksella: asetusrivit
    (`.menu-row`) ja asetusikkunan pudotuslistat (`#langList`, `#modelList`,
    `openPop()`) - sulkeutuvat napista/ulkoklikkauksesta.
  - **Aikajana (2026-10, 3. versio 2026-10-22):** alhaalta ylös: turvallinen alue ->
    alapalkki `#infoBar` (`--bar-h` 40) -> väli `--tl-gap` 8 px -> liukusäädin
    `#timeline` (`--tl-h` 44 = vetopallon kosketusalue, ei osu alapalkkiin; pallo
    18 px, pehmeä varjo) -> tekstirivi `#tlRow` (`--src-h` 22) SÄÄTIMEN YLÄPUOLELLA
    (peukalo ei peitä ajankohtaa vedettäessä), `--row-overlap` 6 px säätimen
    kosketusalueen tyhjään yläosaan; pinon yläreuna `--tl-stack-top` (#msg,
    #mapCredit, #dbgMap sen yläpuolella). Tekstien halo = kartan paikannimien
    (`--tl-halo` = `labelHaloColor`, ~1,2 px). Koko ruudun levyinen, sivumarginaalit 16 px
    (tietokoneella infoikkunan ollessa auki sen oikealla, `--tl-left`).
    Tekstirivi: vasemmalla ajankohta `#timeLbl` (`#timeTxt` + `.tl-back`),
    oikealla säämalli `#modelSrc` (`CLOUD_MODELS.srcLabel`) - SAMA fontti,
    koko (11 px) ja varjo (`#tlRow`:n text-shadow, napille `text-shadow:
    inherit` koska napin oletustyyli poistaisi sen - käyttäjän muistutus
    2026-10), ajankohta lihavampi. Muoto "Nyt · la 10.00" / "la 13.00 (+3 h) ↺"
    (`timeLabelText()`); siirrettynä (`body.tl-moved`) napautus palauttaa
    nykyhetkeen (`setHour(0)`), kosketusalue 44 px YLÖSPÄIN (`::after`,
    alareuna = säätimen kosketusalueen yläreuna); nykyhetkessä nappi ei ota kosketuksia (vetopallo saa ne).
    Pilleri POISTETTU. 24 h katto ennallaan (`applyTimelineBounds`).
    **Näkyvyys sidottu TASOJEN tilaan** (`updateTimelineVisibility()`,
    `body.tl-off` kun pilvet JA tuuli pois): säädin ja ajankohta piiloon,
    säämalli jää samaan kohtaan. **Aikajanan liikuttaminen EI SAA siirtää
    MITÄÄN elementtiä:** ajankohta vasemmalle ja malli oikealle tasattu,
    infoikkunan huomautuksella slot-pino (`renderFixedSlots()`).
    Viestit (lataus/virhe) `note()` -> `#msg` aikajanan yläpuolella.
  - **Säämallivalikon otsikko ja i-nappi (2026-11-20, päätös 64):** `#modelQuick` = otsikkorivi `.mq-head` ("Säämalli" + i `#mqInfoBtn`, 44 px ::after) + rivit `#mqList` (pitch 44, ei väliä). i -> `openModelsInfo`: tasovalikon Tietoa tasoista, Säämallit-osio (`#miToggle`/`#modelsInfoBody`, `MODEL_INFO`, `renderModelsInfo`, i18n `mi.*`) auki + vieritetty, takaisin "Säämalli" = valikko (`lmInfoFromModel`), X kaikki kiinni; tasovalikon i-napista osio kiinni. Kaikki Tietoa tasoista -aiheet avattavia (`.lmi-tog` 44 px + nuoli, `lmiSet`/`lmiSync`, uusi aihe = `h4.lmi-h[data-lmi]` + runko-div heti perään + `heads`-rivi `renderLmInfo`issa); tasovalikon i-napista kaikki kiinni. IL:n editointi `mi.editedHow` (päivitysväli vaihtelee 1–2 h, `mi.runEdited`). Karttapohja-aihe poistettu (päätös 44). Selitysrivi: tekijä · tarkkuus · ennusteen pituus · ajoväli (EI aluetta, 7 vrk -jatkoa eikä Pro/ilmainen, Pekka 20.11.). Mallin arvot (pituus, ajoväli) `MODEL_INFO`ssa hakuskripteistä -> päivitä, jos skripti muuttuu. Testi `--states=saamalli`.
  - **Säämallin pikavalinta (2026-10-24):** `#modelSrcBtn` (merkintä + nuoli, 44 px ylöspäin) avaa
    lasivalikon `#modelQuick` (`renderModelQuick`, `setModelQuickOpen`), valinta = `switchCloudModel`
    (sama asetus kuin asetusikkunassa). Tausta `#modelQuickBg` sulkee eikä päästä napautusta kartalle/aikajanalle.
    Kattamaton malli (valittu piste, muuten kartan keskipiste; `CLOUD_MODELS[].area`) himmeä mutta valittava.
    Lasi = yhteiset `--glass-*`-muuttujat, sama `--glass-bg` kuin muissa lasi-ikkunoissa (2026-10-24, käyttäjän toive; tekstivarjo luettavuuteen). Ks. MUISTIO-infoikkuna.md.
  - **Puuttuva data (2026-10-28, käyttäjän päätös):** KAIKKIALLA sama merkintä i18n `noData` (fi "Ei dataa", en "No data",
    iso alkukirjain; `NO_DATA()`/`noDataHTML()` index.html:ssä): lippu, Nyt-kortit, Tänä yönä, 7 vrk -lista ja tuntinäkymä,
    avaruussään kortit ja kaaviot. "Ei saatavilla" VAIN tasovalikossa (malli ei tarjoa tasoa). Poikkeus tilan takia: alapalkin
    pilleri "–". Kaaviossa (`nightNoDataHTML`) "Ei dataa" näkyvyys- ja pilvisyyskaistan keskellä vain puuttuvalla jaksolla
    (13 px himmeä, alle `NIGHT_CHART.noDataMinPx` levyinen jakso ilman tekstiä), käyrä katkeaa. Alueen ulkopuolella otsikkorivillä
    "Ei dataa" + mallipilleri (näkyy, minkä mallin alue loppuu) ja alla vihjerivi `note.outsideArea` ("Valittu säämalli ei ulotu tänne. Kokeile toista mallia." (violetti varoitusväri), myös Nyt-välilehdellä); ECMWF-nappi ja -ehdotus poistettu 2026-10-28. Kuvaustilat `yo-eidataa`, `yo-osittain`,
    `nyt-eidataa`, `viikko-eidataa`. Ks. MUISTIO-infoikkuna.md "Puuttuva data".
  - **NIMI VAIHDETTU 2026-11-11 "Mahdollisuudeksi" (käyttäjän päätös; en Chance, es Posibilidad, fr Chances, zh 机会): kaikki revontulien
    näkyvyys-%:n tekstit (`info.index`, `night.chart.chance`, `night.tip.chance`, `week.*`, `gl.idx`, `cloud.info.vis`, `err.maplib`,
    hälytysilmoitus `alert-texts.js` `title`/`report.vis`). Sumun selitys (`cloud.info.fog`) puhuu yhä sään näkyvyydestä. Alla oleva
    kuvaus on historiaa.**
  - **Näkyvyys (nimi 2026-10-21):** "näkyvyysindeksi" -nimi POISTETTU käyttöliittymästä
    - kaikkialla "Näkyvyys" (%), myös Nyt-välilehdellä (`info.index`); selitys `gl.idx`
    kertoo lähde-eron (Nyt: OVATION, Tänä yönä/7 vrk: Kp-ennuste). Avoin (hautumassa):
    lasketaanko Tänä yönä -välilehden kuluva tunti OVATIONista, jotta luvut täsmäävät.
    Koodin sisäiset nimet (`nowIdx`, `idxNum`) ennallaan.
  - **Alapalkki (2026-10):** `#infoBar`, aina näkyvä tumma pilleri alareunan
    keskellä: "⌃ 15 % · Kp 2,3 · Bz −4" = näkyvyysindeksi (`state.nowIdx`,
    sama kuin Nyt-välilehdellä), Kp, Bz NYKYHETKELTÄ infoikkunan sijainnilta
    (`renderInfoBar()`, aikajana ei vaikuta). Värit: VAIN korostus
    (`--aurora`) kynnysten `INFO_BAR` mukaan (`idxHiMin` 40, `bzHiMax` 0 =
    etelään), Kp aina neutraali; sama logiikka infoikkunassa (`idxNum`,
    Bz-solu `bz-s`/`bz-n`). Puuttuva arvo "–", vanha Bz (> `staleMin`)
    himmeä. Napautus tai veto ylös avaa infoikkunan (`infoDragDown/Move/End`,
    yhteinen otsikon vedon kanssa); puhelimella pillerin arvot häivytetään
    samassa .26 s:ssa kuin ikkuna nousee (`body.info-open .ib-pill`), ikkuna
    peittää aikajanan. `renderInfo()` piirtää AINA myös alapalkin - kutsu
    sitä (EI enää `if(state.infoOpen) renderInfo()`) kun data/sijainti/kieli/
    yksiköt muuttuvat. Oma sijainti haetaan käynnistyksessä hiljaa VAIN jos
    paikannuslupa on jo annettu (Permissions API), ei lupakyselyä.
  - **Infoikkuna (2026-10):** `#info`, avataan alapalkista (`#infoBar`,
    `setInfoOpen()`; avaus JA veto (`infoDragMove`, esim. puolikkaasta koko
    näytölle) sulkevat avoimen alivalikon/ikkunan `closeMenu()`:lla, tasot pysyvät päällä - 2026-10). Puhelimella alhaalta nouseva paneeli (`--is-half`
    56 %, `.full` = koko näyttö), veto kahvasta/otsikosta (`#infoHead`)
    seuraa sormea, veto alas sulkee (2026-10-22: KOKO yläosa `#infoHead` on vetoalue,
    myös kytkin ja välilehdet; `INFO_DRAG_START` 10 px: alle = napautus, pysty =
    veto, vaaka = ei vetoa); kahvan (`#infoGrip`) napautus sulkee
    (ruksi POISTETTU; osoitinkaappauksen takia napautus käsitellään
    `infoDragEnd`:ssä `onGrip`-lipulla). Tietokoneella vasen sivupaneeli
    ylärivin alla (kahva näkyy, napautus sulkee; myös Esc ja alapalkki).
    **Sijaintikytkin** `#infoLocSeg` (`.seg`, kuten asetusten 24 h / 12 h):
    "Oma sijainti | Valittu piste", koko levyinen, puoliskot yhtä leveät;
    alla koordinaatit `#infoCoords` ("64,40° N 24,10° E", `fmtCoordsShort`)
    yhdellä kiinteän korkuisella rivillä -> ulkoasu ei hypi. Ei pistettä ->
    Valittu piste himmeä (`.dim`, aria-disabled), napautus näyttää 2,5 s
    vihjeen `info.pickHint` koordinaattirivillä. Pisteen valinta kartalta
    (`setPoint`) -> Valittu piste; lipun sulku (`clearPoint`) -> Oma
    sijainti. `state.infoMode` säilyy ikkunan sulkemisen yli. Kytkin päivittää
    kaikki välilehdet ja alapalkin (`renderInfo()`). Oma sijainti ilman
    sijaintia: "Paikannetaan…" / `info.locOff` / "–". Oma sijainti on
    ERILLINEN pisteestä (sininen piste `state.ownMarker`,
    `requestOwnLocation()`). Välilehdet Nyt / Tänä yönä / 7 vrk. **Tänä yönä (2026-10, testivaihe):** `computeNight()`:
    tunnit pimeän ajalta (`darkPeriod`, `NIGHT.maxHours`), pilvet
    TÄSMÄLLEEN ladatuista askelista (`nightCloud`), revontulet NOAA:n
    Kp-ennusteen 3 h jaksoista geomagneettisella leveysasteella
    (`kpBlockAt`, `kpVisibility`, `NIGHT.kp`), näkyvyys (ennen "mahdollisuus",
    sama nimi kuin Nyt-välilehden näkyvyysindeksillä) = arvio × pilvikerroin ×
    pimeys, paras aika = yön SUURIN näkyvyys ±1 h ILMAN kynnystä (`nightBest()`,
    5. kierros; toistuva huippuarvo -> kaikki ±1 h, päällekkäiset yhdistetään,
    rajataan yön tunteihin; 0 % koko yön -> ei parasta aikaa); vihreä korostus
    vain kun huippu >= `NIGHT.goodMin` (40 %, `best.good`), muuten neutraali
    (`.weak`), tiivistelmä aina "Paras aika klo 20–22" ilman %; sama V1-V3 ja 7 vrk; kaikissa versioissa tunnin arvot selaamalla ja kuu
    (`moonPos`/`moonEvents`). Kolme
    esitystä (2. kierros): V1 taulukko (Klo | Pilvisyys | Revontulet
    "Kp 2,3" 3 h jaksoittain | Näkyvyys) / V2 SVG-kaavio (murtoviiva pisteestä pisteeseen, ei pyöristystä, Kp-porrasviiva,
    x-akseli AJASTA (`nightChartGeom` x(t): pisteet tasatunneilla, Kp-rajat NOAA:n
    UTC-jaksoista, korostus tasan from-to; ennen solun keskikohta -> 30 min virhe),
    pilvisyys pehmeänä (`chartSeriesPath` smooth = monotoninen Fritsch-Carlson,
    oletus pois, käytössä vain V2:n pilvisyydellä), asteikko 0-100, värit
    `--night-cloud`/`--night-aur` (V1-V3), parhaat `--aurora`,
    paina 0,5 s ja liu'uta -> pystyviiva + arvoikkuna, `bindNightChart`,
    `nightHaptic`) / V3 kaksoispalkit; tuuli poistettu. **LOPULLINEN: V2 (käyttäjän valinta
    2026-10-28)** - V1-taulukko, V3-palkit, kytkin `#nightVerSeg`/`TEST_VERSIONS`/`rv-night-ver`, `bindNightTable`,
    `paintNightAur`, `.nt-table`/`.nt-bar`-tyylit ja i18n `night.col.*`/`night.legend.*`/`night.tapTable`/`night.ver` POISTETTU. Revontulet merkitään pelkkänä
    "Kp 2,3" (luokkasanat heikko/hyvä/erinomainen POISTETTU 2026-10, `NIGHT.kp`-
    luokat `cls` jäävät sisäisesti, i18n-avaimet `night.cls.*` käyttämättä). Pimeän rajat `darkPeriod()`: sekunnin tarkkuus,
    pyöristys minuuttiin (sama arvo kaikkialla). Lämpötila: Tänä yönä ei näytä
    (valitun mallin datassa ei lämpötilaa); 7 vrk:n tuntinäkymän kortit "Alin lämpötila" ja
    "Tuuli enint." sekä lähdetekstin lämpötila/tuuli POISTETTU 2026-10-25 (käyttäjän päätös):
    kaavion alla vain Pimeää + Kuu yhdellä rivillä (`nightFactsHTML`). `weekNight()` laskee yhä
    tmin/windMax (e7d-ruuduista), mutta niitä ei näytetä.
    Perusteet ja avoimet kysymykset: MUISTIO-infoikkuna.md "Tänä yönä".
    **7 vrk:n pilvien malli (2026-11-14, käyttäjän päätös):** pilviprosentin alla 7 px himmeänä mallin nimi (`weekSrcMark`, `n.e7dShare`;
    valittu malli / "HARMONIE / ECMWF" kun ennuste loppuu kesken yön / "ECMWF" = 7 vrk -ruudut). Testit `--states=viikko-malli,viikko-malli-vaihtuu`.
    **Infoikkunan tekstit (2026-11-11, käyttäjän päätös):** Nyt- ja Tänä yönä -lähdetekstit, 7 vrk:n mallimerkit + selite + lähdeteksti ja
    tuntinäkymän "Pilvet tunneittain..." POISTETTU (lähteet vain Tietoja-ikkunassa); parhaan yön kehys pois, Kp sarakkeen keskellä;
    Paras yö -päiväys `weekBestDate` (en "Thu 12th Nov", zh kuukauden nimellä, fi/es/fr numeerinen), ajat `nightBestTimes(best, true)`; (myös Tänä yönä ja tuntinäkymän
    Paras aika -otsikko, 24 h "01:00–03:00"; 7 vrk:n listarivit lyhyinä);
    kaavion arvoikkunan aika `nightReadoutTime` (24 h "04:00"); tuntinäkymässä mallipilleri kuten Tänä yönä,
    mallijaksorivi ("Pilvet: ECMWF 20.10–07.43", `weekSrcSegments`) poistettu. Testi `--states=infotekstit`.
    **Päätös 122 (3.12.2026, KORVAA alla/yllä olevat mahdollisuuskäyrän ja `noMoon`-kuvaukset):** Tänä yönä- ja päivänäkymän kaaviossa EI
    mahdollisuuskäyrää (revontulikaista alkaa piirtoalueen yläreunasta), KUU-rivi takaisin; arvoikkuna aika / pilvisyys · Kp / `night.tip.moonUp|Down`
    (`nightMoonUpAt`). 7 vrk -lista: sarake `week.col.vis` "Paras aika" = `weekTimeText` + luokka `weekClass` (vweak < `NIGHT_WEAK_MAX` 5, sitten
    `AuroraCore.visClass`), vihreä vain öiden 1–3 paras luokka ja vain jos vähintään Kohtalainen (`weekTopClass`; yöt 4–7 eivät korostu koskaan, päätös 123). Otsikko "Paras yö" + `night.best` ennallaan, ei %:ia.
    Mahdollisuus lasketaan yhä sisäisesti; ÄLÄ näytä sitä Tänä yönä- / 7 vrk -näkymissä. **Päätös 123 (K5):** yöt 4–7 (27 vrk:n Kp = vuorokauden suurin) "enintään": rivillä `week.upToWord` + luokka, Kp-sarake "≤ 3", päivänäkymä/kaavio/arvoikkuna `week.upTo`/`week.kpUpTo`; EI ~-merkkiä. Testi `--states=paatos-122`.
    Paras aika kahdella rivillä (`nightBestHeadHTML`, aika alla). **Päätös 103 (29.11.2026):** otsikko + pilleri KESKIKOHDAT tasan, otsikkoalue `.nt-sum` kiinteä 54 px (tyhjä 2. rivi säilyy), `#ndSum` 12 px otsikkorivin alla, väli kaavioon = arvoikkuna + 12 px (`.nt-body` 4 px + `NIGHT_CHART.top` 53) -> kaavio, vihje, ‹ ›-rivi ja laatikot eivät hypi; Kuu-laatikko: otsikkorivillä % + kuva, vaiheen nimi 2 riviä varattuna, alarivi nuolikuvakkeet ↑ ↓ (`night.moonRiseA/SetA`); ‹ › SVG-chevronit. Testi `--states=yo-lukitus` (--lang kaikki, 360/390/430). Fonttikokoihin EI kosketa. Nyt-välilehden pimeä aika
    laatikkona `#darkChip` (kolme laatikkoa rinnakkain; ks. ARCHITECTURE.md nykytila).
    Revontulet-laatikon alarivi = lähde `chip.auroraSrc` ("NOAA:n havaintomalli"), EI luokkasanaa: OVATIONin % ei ole Tänä yönä
    -asteikolla (päätös 47 lykätty, kalibrointiloki `scripts/kpcal-log.mjs` jatkuu). Selitykset: `gl.idxScale`.
    **1.0.1 (2.12.2026):** 7 vrk -ruudun pilvikerroin `AuroraCore.tileCloud` (= `cloudTransmit`, ÄLÄ laske `1 - pilvisyys`); `loadKp27` ja
    `weekTileLoad` hakevat `netSWR`:llä (lähteet `kp27` tekstinä `o.text`, `e7d`; `NET_NOTICE.src` null = ei ilmoitusta) ja uudelleen
    `refreshModelData` -> `weekRefresh`; `renderWeek` EI saa käynnistää hakua joka piirrolla. Testi `--states=viikko-uusinta`.
    **7 vrk (2026-10):** `renderWeek()` (lista, `#tab7d`) + `#nightDetail`
    (yön tuntinäkymä, `openNightDetail`, sama V2-kaavio `nightChartHTML(n, ND_IDS)`).
    Yöt `weekWindows()` (yö 1 = Tänä yönä, sitten pimeä jakso keskipäivästä),
    tunnit `weekNight()`: pilvet valitusta mallista, sen jälkeen ECMWF 7 vrk
    -ruuduista (`data/e7d-<r>-<c>.json`, `scripts/fetch-ecmwf-7d.py`,
    työnkulku `ecmwf-7d.yml`, 2,5° ruudut, 0-216 h, myös lämpötila ja tuuli),
    Kp yöt 1-3 NOAA 3 vrk, yöt 4-7 `text/27-day-outlook.txt` (vuorokauden
    suurin Kp, "~"). Paras yö = öiden 1-3 suurin näkyvyys (aina, ei kynnystä),
    listan pilvisyys = parhaan ajan (±1 h) keskiarvo. Ks. MUISTIO-infoikkuna.md "7 vrk".
    **Selitykset (2026-10):** yksi i-nappi (`#glossaryBtn`) välilehtien rivillä +
    i-napit kaavioikkunassa (`#scInfo`, avaa kyseisen suureen kohdan) ja yön
    tuntinäkymässä (`#ndInfo`) -> `#glossary` (`GLOSSARY`, `openGlossary(id)`,
    teksteinä `swc.desc.*` + `gl.*`). Uusi suure -> lisää `GLOSSARY`:yn.
    Lasimainen (2026-10, sama lasi kuin `#aboutPanel`, ei tummennusta); vain
    `#glBody` vierii (otsikkorivin alle vierivää tekstiä ei voi sumentaa).
    Päällekkäiset ikkunat ja takaisin-ele: jokainen popstate-kuuntelija sulkee
    ikkunansa VAIN jos sen oma `history.state`-merkintä (rvGloss/rvChart/rvNight)
    ei ole enää voimassa -> takaisin-ele sulkee vain päällimmäisen.
    **Nyt-välilehti (`renderNow()`) AINA `new Date()`:llä** - `update()`
    (aikajana) EI koske sen arvoihin; ainoa aikajanasta riippuva osa on
    yläreunan huomautus (`renderNowNotice()`). Sisältö: näkyvyysindeksi +
    yhden lauseen tulkinta (`info.verdict.*`), Revontulet + Pilvisyys
    -laatikot, pimeä jakso (`darkPeriod()`, raja `SUN_DARK_DEG` = -6° =
    sama kuin indeksin `darknessFactor`), avaruussää. Indeksin kaava:
    MUISTIO-infoikkuna.md.
  - **Avaruussää (2026-10):** NOAA SWPC selaimesta, `SPACE_WX`-säätövakio
    (osoitteet, päivitysvälit, `staleMin` 15, `smoothMin` 10, Bz-vihjeen
    kynnykset `hint`). HUOM: `products/solar-wind/mag-1-day.json` ja
    `plasma-1-day.json` POISTETTU NOAA:lta (SCN 26-21) -> käytössä
    `json/rtsw/rtsw_mag_1m.json` / `rtsw_wind_1m.json` (olioita, `active`-
    satelliitti, -9999 = puuttuu), vanhat varalla. Haku käynnistyksestä
    alkaen (alapalkki näyttää Bz:n): infoikkuna auki 1 min, kiinni 10 min,
    piilotetulla välilehdellä ei lainkaan. Yli 15 min vanha -> himmennys + "ei tuoretta dataa", EI
    vihjettä. Bz:n trendi liukuvasta keskiarvosta (`bzTrend()`).
    **Historiakaaviot (2026-10):** laatikot Kp, Bz, Bt, nopeus, tiheys, teho
    (kuvake oikeassa yläkulmassa, `data-chart`) avaavat `#swChart`-ikkunan
    infoikkunan päälle (`openSwChart()`/`renderSwChart()`, rekisteri
    `SW_CHARTS`, säädöt `SWC`). Ruksi, Esc ja takaisin-ele (history.pushState +
    popstate) sulkevat. Pilvisyys-laatikko avaa pilvisyyskaavion (`clouds`, ks.
    "Korjaukset 2" alla; ennen vei Tänä yönä -välilehdelle).
    Data: Bz/Bt/nopeus/tiheys = sama 24 h rtsw-tiedosto kuin yllä (ei
    lisähakua); "Saapunut Maahan" = NOAA:n `propagated-solar-wind-1-hour.json`,
    varalla 1,5 milj. km / nopeus; Kp = k-index + forecast (observed/estimated/
    predicted) vasta avattaessa; GW = hemi-power-tiedoston rivit (vain kuluva
    UTC-vrk, istunnossa kertyneet säilyvät). Päivitys 1 min vain auki ollessa.
    **YHTEINEN KAAVIOKOMPONENTTI** (`bindChartScrub()`, `.ch-*`, `CHART`):
    sama ulkoasu ja vuorovaikutus Tänä yönä V2:ssa ja näissä - uusi kaavio
    käyttää samaa, ÄLÄ tee omaa painallus-/liu'utuslogiikkaa. Tarkastelun
    aikana piirto lykätään (`chartScrubbing`, `chartPending`). Kosketus
    touch-tapahtumilla (EI pointer: iOS katkaisee ne vierityksen alkaessa):
    kaaviot (`axis:'x'`) sivuttainen liu'utus heti tai pitkä painallus,
    taulukot V1/V3 (`axis:'y'`, `bindNightTable`) pitkä painallus + liu'utus;
    pystyveto ilman painallusta vierittää. SVG:llä ei ole offsetTop:ia ->
    sijainnit `getBoundingClientRect`-erotuksena (`chartSvgPick`).
    OP-tyyli (V2 + avaruussään kaaviot): `ch-bg` yhtenäinen tausta, `ch-vgrid`
    pystyviivat, `ch-grid dash` katkoviivat, arvot tekstinä `.ch-readout`-tilaan
    (ei täyttöä käyrän alla).
    Arvoikkuna (3. kierros, `chartReadout(aika, arvo, tila)`): keskitetty
    pystyviivan yläpuolelle, alareuna `CHART.readoutGap` (8 px) piirtoalueen
    yläpuolella, tila varattu `SWC.top`/`NIGHT_CHART.top` (58); `.ch-marklab`-
    merkinnät piiloutuvat päällekkäin osuessa. Kp: tilat observed/estimated/
    predicted (arvio keltainen katkoviiva), tarkastelu tasatunneittain + Nyt.
    "Saapunut Maahan" -viiva (himmennetyllä alueella ei tekstiä); data alkaa myöhemmin ->
    viivoitus + "Tiedot alkaen" (GW: NOAA:lla vain kuluva UTC-vrk).
    Perusteet: MUISTIO-infoikkuna.md "Avaruussään historiakaaviot".
    **Korjaukset 2 (2026-10):** ei lähdetekstejä kaavioissa eikä Nyt-välilehdellä
    (vain asetusten Tietoja-ikkuna) - kaavion alarivi "Päivitetty HH.MM";
    piste `.ch-dot` = `--aurora` + musta 2 px reunus; arvoikkunan rivit 12 px
    (arvo vain lihava + `--ink`). Kp-otsikko = KULUVAN jakson arvo
    (`kpCurrent()`, sama Nyt-välilehdellä ja alapalkissa) + "arvio · jakso
    15–18"; `kpKind()`: tulevat jaksot AINA "ennuste" (NOAA:n `estimated`
    tulevalle = ennuste). Pilvisyys-laatikko avaa kaavion `clouds`
    (`swcClouds()`): 24 h = ajon alku +24 h, 12 h = 3 h ennen nyt +12 h,
    tasatunnit. Ks. MUISTIO-infoikkuna.md "Kaavioiden korjaukset 2".
  - **Säämalli asetuksissa (2026-10, 2. versio):** vasemmalla pelkkä
    "Säämalli"; valitsinnapissa (`#modelPickBtn`) oikealla kaksi oikeaan
    tasattua riviä (`.mp-lines`): "HARMONIE 5 km" (`#modelName` + `#modelRes`)
    ja "Päivitetty la 15.00" (`#modelRun`, `settings.updatedAt`, ajoaika
    `modelRunTime()`: meta.run tai 1. aika-askel) samalla koolla/värillä kuin
    "5 km" (`.mp-res`/`.mp-run`), ei rivitystä (`nowrap`). Pudotuslistat `openPop()`.
  - **Uloin zoom vähintään 2 (2026-10, `minZoomFor()`):** tiilitasoilla 0-1
    mantereet ovat Natural Earth 1:110 milj. (hyvin karkea); puhelimella
    (korkeus ~750 px -> 1,87) se näkyi uloimmassa näkymässä. Tarkempaa
    aineistoa EI voi pakottaa pienemmälle zoomille: MapLibre 3.6 hyväksyy
    vektorilähteelle vain tileSize 512 (256 kokeiltu -> kartta kaatui).
  - **Haptinen palaute (2026-10-27, KORVAA verkon navigator.vibrate-värinän):** VAIN sovelluksessa,
    `@capacitor/haptics` (`haptic`-olio: `selectionStart/selectionChanged/selectionEnd`, `impact` pitkälle
    painallukselle). Kevyt valintanaksahdus, kun aikajana tai kaavion tarkastelu (`bindChartScrub`,
    `o.hourKey`: Tänä yönä, 7 vrk:n yö, Nyt-välilehden kaaviot) siirtyy uuteen tuntiin (Nyt-välilehden avaruussään kaaviot 2026-10-28: JOKAINEN piste), ei saman tunnin
    sisällä; enintään 1 / `HAPTIC.tickMinMs` 25 ms. **Android (päätös 127, korjattu 7.12.2026):** KAIKKI palaute Capacitor Hapticsin `vibrate` 30 ms (`HAPTIC_ANDROID.durationMs`, laitteen oletusvoimakkuus; ennen 7.12. iltaa impact LIGHT 50 ms; `androidHaptics` korvaa `haptic`-olion metodit), tiheysraja `HAPTIC_ANDROID.tickMinMs` 80 ms. **Jatko 7.12.:** natiivit primitiivit TICK/CLICK (`AppSettings.haptic`, tuki `hapticCaps`) VAIN pakotettuna; Auto = 30 ms (7.12. ilta: OnePlus Nord2 ei värissyt natiivilla Autossa); virhe -> 30 ms loppuistunnon; pakotus Kehittäjä > Android-haptiikka (`rv-haptic-android`), testi `--states=haptiikka-android-natiivi`. Järjestelmän kosketuspalaute (`AppSettings.feedback`) HYLÄTTY: Galaxy A51 ei värissyt lainkaan. ÄLÄ kutsu Haptics-lisäosaa suoraan (paitsi Haptiikkatesti). Testi `--states=haptiikka-android`. Selaimessa EI värinää (iPhone ei tue, Android samoin
    pois). Asetus "Haptinen palaute" (`#hapticsSwitch`, `rv-haptics`, oletus päällä) näkyy vain sovelluksessa;
    järjestelmän haptiikka-asetus etusijalla. Testi `screenshots.mjs --states=haptiikka` (simuloitu plugin).
  - **Asetusikkuna ja yksiköt (2026-10):** tiivis, yksi 44 px rivi per
    asetus, valinnat segmenttinappeina (`renderSeg()`, role=radiogroup):
    Kieli, Kellonaika 24 h/12 h, Etäisyydet km/mi, Värinäpalaute-kytkin.
    `UNITS` {clock, dist} (oletus laitteen kielestä: 12 h jos sen oma muoto
    on 12 h, mailit -US/-GB/-LR/-MM; muistetaan `rv-clock`/`rv-dist`).
    KAIKKI kellonajat `timeOpts()`:n kautta, KAIKKI etäisyydet/korkeudet
    `fmtDist()`/`windLevelHeight()`:n kautta (mallin tarkkuus, tuulen
    tasonapit ja niiden aria/nimet `{h}`-muuttujalla) - ÄLÄ kirjoita uutta
    "km"- tai kellonaikamuotoilua suoraan. Yksikön vaihto ajaa saman
    päivitysketjun kuin kielenvaihto (`setUnit()` -> `setLanguage(LANG)`).
    Tuulen nopeus (m/s) ei kuulu km/mi-valintaan.
  - **Käännökset tarkistettu (27.11.2026, päätös 69):** ei TARKISTA/KÄÄNTÄMÄTTÄ-merkintöjä; `node scripts/check-i18n.mjs` (myös npm test) hylkää puuttuvat, tyhjät, englanniksi jääneet (poikkeukset `SAME_OK`/`LATIN_OK`), vanhat nimet sekä InfoPlist.strings- ja strings.xml-puutteet. Uusi teksti -> kaikille viidelle kielelle heti valmiina käännöksenä. Mahtuminen: `screenshots.mjs --offline --sizes=360x640 --states=kielet-mahtuu --lang=fr`.
- **Kielet (2026-10): suomi, englanti, yksinkertaistettu kiina, espanja,
    ranska** (es/fr lisätty 2026-10; epävarmat käännökset merkitty
    `// TARKISTA`, lista MUISTIO-kielet.md:ssä). Kielivalinta asetuksissa
    = PUDOTUSVALIKKO samalla ilmeellä kuin säämallin valitsin (`#langPickBtn`
    .model-pick + `#langList` .opt-pop/.opt-item); lista on asetusikkunan
    SISÄLLÄ eikä `state.openMenu`-arvo (muuten asetusikkuna sulkeutuisi),
    `openLangList()`/`closeLangList()`, sulkeutuu myös `closeMenu()`:ssa. KAIKKI
    käyttöliittymätekstit `i18n.js`:ssä (`I18N[kieli][avain]`, `t(avain,
    {muuttujat})`, HTML:ssä `data-i18n` / `data-i18n-aria` / `data-i18n-title`,
    `applyI18n()`). ÄLÄ kirjoita uusia UI-tekstejä suoraan index.html:ään -
    lisää avain KAIKILLE kielille (`node scripts/check-i18n.mjs` tarkistaa
    avaimet ja paikkamerkit). Kiinankieliset on merkitty
    `// TARKISTAMATON` (tarkistetaan erikseen). Oletus: tallennettu valinta
    (`rv-lang`) -> `navigator.languages`:n ensimmäinen tuettu (zh-Hant/TW/HK
    EI ole tuettu) -> englanti. Päivämäärät/ajat/desimaalit Intl:llä
    (`langLocale()`: fi-FI, en-GB, zh-CN). **Paikannimet (sääntö
    uusittu 2026-10, korvaa "kaikki valitulla kielellä"):** kiina = KAIKKI
    nimet kiinaksi (name:zh-Hans -> name:zh), varalla name:en -> paikallinen
    `name` (2026-10; ilman kiinankielistä OSM-nimeä ei korjata, ks.
    MUISTIO-kielet.md); kameroiden maa `Intl.DisplayNames`:llä (`camName()`,
    `country`-koodi cameras.json:ssa);
    suomi/englanti/espanja/ranska = maat (`vt-label-country`) ja meret (`vt-label-sea`,
    water_name: ocean/sea/bay/strait, kursiivi) valitulla kielellä (varalla
    name:en -> name), kaikki muut (kaupungit ym.) paikallisella nimellä.
    `labelTextField(kind)` + `LABEL_KIND`, molemmilla pohjilla. Kiinan merkit piirtää MapLibren
    `localIdeographFontFamily` (laitteen fontti). `setLanguage()` päivittää
    kaiken lennossa. Kääntämättä tarkoituksella: brändinimi, mallien nimet,
    kameroiden nimet (data), konsoliviestit ja `?griddebug`/`?paletti`/`?debug`-
    testinäkymät. `i18n.js` on Service Workerin SHELL-listassa ja
    versiohook bumppaa myös sen muutoksista. **Avaintarkistus:** `node
    scripts/check-i18n.mjs` (samat avaimet kaikilla kielillä + jokainen
    index.html:n kiinteä avain määritelty) - aja ennen committia, kun
    lisäät tekstejä. **Raakoja avaimia näkyvissä ("settings.clock")** =
    vanha i18n.js välimuistissa, EI puuttuva käännös: SW:n asennus haki
    SHELLin selaimen HTTP-välimuistin kautta (Pages max-age 600) -> uusi
    index.html + vanha i18n.js. Korjattu 2026-10: `cache:'reload'` asennuksessa. **Uusi juuritason
    sovellustiedosto TÄYTYY lisätä myös `publish-pages`-actionin
    `cp`-riviin ja `sync-pages.yml`:n `paths`-listaan** - muuten se ei
    päädy gh-pagesille (todettu: i18n.js puuttui ensimmäisestä julkaisusta).
  - **Paletti (2026-10, hyväksytty ja käytössä):** KAIKKI käyttöliittymän
    värit viidestä `--pal-*`-roolista `:root`:issa (pohja, pääkorostus,
    teksti, toissijainen tausta, tehoste). Vanhat muuttujat (`--night`,
    `--panel`, `--ink`, `--aurora`, `--violet`) ovat aliaksia, `--line`/
    `--dim`/`--accent-dim` lasketaan `color-mix()`:llä - ÄLÄ lisää uusia
    kovakoodattuja UI-värejä. Napit/aktiiviset = pääkorostus; 2026-11-02 (päätös 31) violetin tilalla
    Sunin tilavärit `--danger` / `--info` / `--pro` (ks. "Suni-ilme = AINOA ilme").
    Paletin ULKOPUOLELLA tarkoituksella: kartan datavärit (pohjakartta,
    revontuliluokat, pilvet, tuuli), karttamerkit (oma sijainti, kamerat),
    Windy-tyylinen pilvilippu, valkoiset zoom-napit ja revontuli-/
    satelliittikuvakkeiden piirrokset. Kokeilu: `?paletti=1`.
  - **Aikajanan askel (OSA 3, 2026-10): `#timeSlider`:in `step` 1 h**
    (ennen 0,5 h) — PELKKÄ käyttöliittymän vetoaskel/nuolinäppäin-
    granulariteetti (`index.html`:n `<input id="timeSlider">`; toistonappi
    poistettu 2026-10). EI
    vaikuta/liity: ennustehorisonttiin (`applyTimelineBounds()`:in
    `slider.max`, lasketaan datan viimeisestä aika-askeleesta,
    koskematon), mallikohtaisiin aika-askeliin (`resolveStep()`/
    `state.cloudGrid.steps`, datan OMA ajallinen resoluutio — 3 h
    ECMWF, 1 h ICON-EU/HARMONIE — pysyy ennallaan, slider-arvo on
    jatkuva liukuluku jota näytteistetään/interpoloidaan riippumatta
    vetoaskeleesta), OVATIONin "aina nykyhetki" -jäädytykseen (ei lue
    slider-askelta mitenkään) eikä "Revontulet: nyt" -merkintään
    (`auroraNowBadge`, togglataan `state.hour !== 0`:lla, ei askel-
    kokoon sidottu). `formatOffset()` (tuntien/minuuttien tekstimuoto)
    toimi jo ennestään kokonaisluvuille, ei muutosta.
  - Revontulet: NOAA SWPC OVATION, ovation_aurora_latest.json
    (lyhyt ennuste ~30-90 min, päivittyy ~5 min välein). **Tuleva (käyttäjän päätös
    2026-10-21):** esikäsittely (pakkaus ~155 kt -> ~6 kt) tehdään Cloudflare-siirron
    yhteydessä Cloudflare Workerilla (haku NOAA:lta pyynnöstä, välimuisti 1-2 min),
    EI GitHub Actionsilla (viive). Siihen asti haku suoraan NOAA:lta. Ks. MUISTIO-lataus.md. **Aikaleimat
    (2026-10):** `Observation Time` = päivitetty (`state.ovation.time`),
    `Forecast Time` = ennusteen raja (`state.ovation.forecast`); teksti
    "Ennuste klo HH:MM asti, päivitetty HH:MM" (`ovationTimesText()`,
    infoikkuna + selitysrivi). Ennen Forecast Time näytettiin "päivitettynä"
    -> kello näytti tulevaisuutta. **Kenttä (2026-10, vertailukuvan mukainen
    ilme - korvasi luokituksen, liukuvan värityksen ja 1°-solut):** tasainen
    suorakulmioruudukko MERCATOR-koordinaateissa (`auroraGridGeometry()`):
    kaikki ruudut näytöllä samankokoisia leveysasteesta riippumatta (mitattu
    z4: 45,5 x 46,6 px sekä 60, 70 että 75 °N:ssa), ruudukko alkaa 180°:sta
    ja päiväntasaajalta (0° ja 180° aina ruutujen rajoja). Arvo ruudun
    keskipisteessä BILINEAARISESTI (`ovationBilinear()`, pituusaste kiertää ->
    ei saumaa 0°/180°), yksi ruutu = yksi tasaväri (kuva 8 px/ruutu ilman
    pehmennystä + `raster-resampling:'nearest'`). Säätövakio
    `AURORA_FIELD_DEFAULTS`: `cellLonDeg` 2, `cellLatDegAt70` 0,7, `alpha`
    0,7, `steps` = 12 x [alaraja %, väri] (10-92,5 % / 7,5 %, #2eb013 ...
    #b70b09); alle steps[0] (10 %) täysin läpinäkyvä. Porrastaulukon voi
    tihentää alapäähän muuttamalla `steps`-alarajoja - kartta ja selite
    lukevat saman taulukon. Selite = vaakapalkki 0-100 % infoikkunassa
    (`auroraLegendBar()`). `?debug`: Kynnys %, Porrasväli % (alarajat
    tasavälein), Alfa, ruudun leveys/korkeus + 12 värivalitsinta
    (`rv-debug-aurora-field`, "Kopioi arvot" antaa `AURORA_FIELD_DEFAULTS`-
    rivin). Tasojärjestys (`reorderAllLayers()`): pilvet -> järvikopio ->
    REVONTULET -> joet, tiet, tuuli, rajat, ranta, nimet (paikannimet ja
    tiet revontulien päällä; tuuli nyt revontulien yläpuolella, ennen alla).
    Lippu: `ovationAt()` = sama bilineaarinen arvo pisteessä. Alapaneelin
    Revontulet-laatikon luokan nimi (`AURORA_STYLE.classes`, 1/10/30/50 %)
    ennallaan. Perustelu: MUISTIO-revontulet.md.
    **Kp (2026-10):** NOAA:n products-JSON on nyt `[{time_tag, Kp}]`
    (SCN 26-21) - `kpRows()` lukee uuden ja vanhan muodon.
    **Kp NYT (2026-10-19, bugikorjaus): nyt-arvo EI KOSKAAN ennustetiedostosta.**
    `kpNowInfo()` = reaaliaikainen `json/planetary_k_index_1m.json` (VAIN `estimated_kp`,
    ei kp_index; VIIMEISIN minuuttiarvo kuten My Aurora Forecast - jakson suurin
    poistettu 2026-10-20; <= `KP_RT.staleMin` 20 min vanha, otsikossa "arvio ·
    päivitetty 09.53", arvoikkunassa "Arvio (ennuste 1,3)") -> varalla viimeisin mitattu
    3 h jakso ("0,3 · mitattu 18–21"). Alapalkki, Nyt, Kp-kaavion otsikko ja
    `kpBlockAt()`:n kuluva jakso (Tänä yönä / 7 vrk) käyttävät sitä; ennuste vain
    tuleville jaksoille + kuluvan jakson arvoikkunassa (himmeä viiva poistettu).
    Jakson vaihde (2026-10-20): minuuttiarvio nollautuu jakson alussa -> ensimmäiset
    `KP_RT.carryMin` 90 min (1.0.1, 2.12.2026; ennen 60) nyt-arvo = max(edellinen jakso [mitattu tai sen viimeisin
    minuutti], kuluvan uusin), alarivi "arvio · edellinen jakso 18–21". NOAA:n
    time_tag ilman vyöhykettä = UTC (`kpRowFrom`/`swTime` lisäävät Z:n).
    Kp-kaavio 24 h = 18 h taakse + 6 h eteen (`SWC.kpPastH24`). **V11 (Pekka 18.12.2026):** molemmat 6 h taakse (`SWC.kpPastV11`, `swcKpRange`): 24 h = 18 h eteen, 3 vrk = NOAA:n ennusteen loppuun (enintään 72 h).
    Ks. MUISTIO-infoikkuna.md "Kp nyt -korjaus" ja "Kp nyt: jakson arvio".
  - **Still-kamerat (2026-10-24, vaihe 1):** `data/cameras.json` `type: "still"`: `owner`, `page`
    (omistajan sivu), `image.url` (kuva suoraan omistajalta, EI omaa kopiota), `image.sizeKB`
    (raskas > `STILL.autoMaxKB` 600 -> "Näytä kuva (koko)" -nappi, ruudukossa ei ladata),
    `lupa` ("public domain" | "pyydetty" | "myönnetty" | "ei pyydetty") + `lupaPyydetty` (päivä).
    Poisto = rivin poisto. Haku enintään 5 min välein (`STILL.refreshMs`) ja vain kortin /
    ruudukon ollessa auki. Kortti: tyyppimerkki (Still-kuva / YouTube-kuva / Video, `camType()`),
    omistajan nimi + linkki, "Kuva haettu hh.mm" (selain ei voi lukea kuvan aikaleimaa, ei CORSia).
    Tietoja-ikkunassa omistajat (ei poistopyyntötekstiä - käyttäjän päätös: ylimääräiset kamerat poistetaan ennen julkaisua). SGO:n kamerat odottavat
    lupaa. **Tuoreus palvelimelta (2026-10-24):** `check-camera-thumbnails.py` hakee still-kuvan
    alun (Range 64 kt) 10 min välein -> camera-status.json `imageChangedAt` (tiiviste), `placeholder`
    (`image.offlineBytes` / `image.offlineUrlMatch`), `offline`; sovellus `stillServer()` -> harmaa,
    jos offline tai ei muuttunut 30 min. Abisko = Twitchin esikatselukuva (`jtvnw.net`). Ei aktiivinen = HARMAA (ei piiloon): GeoJSON `status` 'live'|'offline', feature-state
    `g` häivytys (`CAM_LAYERS`, `updateCameraStatusStyle`). Ks. MUISTIO-webkamerat.md osat 15-17.
  - **Revontulikamerat (2026-10, vaihe 1: YouTube):** `data/cameras.json`
    (käsin ylläpidetty, pieni kuratoitu lista — ei hakuskriptiä, EI
    automaattihaku koska lista muuttuu harvoin; rakenne laajennettavissa
    tulevalle `"type":"image"`-tyylisille tiedekameroille, ks.
    MUISTIO-webkamerat.md osio 5). Kartalla oma `cameras`-symbolitaso,
    päälle/pois `#camerasBtn`. **Kamerakortti (2026-10) ylhäältä alas:** nimi
    ja ruksi, "Katso YouTubessa", kuva, tekijä ("Kuva: <tekijä> · YouTube",
    `cam.photoBy`; oEmbedin author_name, varalla `operator`), tilarivi.
    Tallennusmaininta README:ssä ja docs/luonnokset/TIETOSUOJASELOSTE-luonnos.md:ssä, ei
    kortissa. `"liveImage": false` cameras.json:issa = VIDEOKAMERA (pikkukuva
    todistetusti kiinteä kansikuva, esim. Utsjoki): kortissa kansikuva +
    toistonappi (`#cameraCardPlay`). **PÄÄTÖS 66 (2026-11-20, KORVAA napautuksen):** kortin
    avautuessa soitin upotetaan HETI (`openCameraCard` -> `playCameraVideo()`, ei jos
    `camNoBroadcast`), `embed/youtube.html`: `autoplay=1&mute=1&controls=0&playsinline=1&rel=0&fs=0`;
    iframe poistetaan kortin sulkiessa (`stopCameraVideo()`); soitinta ei peitetä, "Katso
    YouTubessa" säilyy; ei tuoreustekstiä. (Päätös 141, 7.12.2026: ruudukon videokameroilla kansikuva tummennetun verhon takana + toistokuvake ja "Avaa live" `cam.openLive`, Video-merkki piilossa.) Ruudukossa EI toistomerkkiä eikä soitinta (tyyppimerkki
    "Video" riittää), kulmamerkki `.rv-cam-type` 10 px ilman lihavointia, tausta `--scrim` 78 %.
    Videokamerat 2026-10-17: Utsjoki, Posio, Aurora Reykjavík, Lyngen North,
    Oulu Nallikari (camera-status: kuva ei muuttunut vuorokausiin).
    Kortti/ruudukko näyttää pikkukuvan AINA
    suoraan `i.ytimg.com/vi/{id}/hqdefault_live.jpg`:sta `<img src>`:llä
    (EI kaapata/tallenneta — kuvaa ei koskaan kopioida omalle
    palvelimelle). Nimi/tekijä kortissa: YouTuben `oembed`-rajapinta
    (CORS sallittu, ei avainta). "Kuva muuttui X min sitten" -teksti EI
    perustu hakuhetkeen eikä `Cache-Control`-oletukseen, vaan
    `data/camera-status.json`:iin, jonka `scripts/check-camera-thumbnails.py`
    päivittää SHA-256-tiivisteillä GH Actionsilla
    (`.github/workflows/camera-status.yml`; ajastin 15 min pimeällä / tasatunnein valoisalla, päätös 55) — ks. "Opitut
    sudenkuopat" alla, miksi tämä EI voi tapahtua selaimessa.
    **Mukautetun (ei-live) mainoskuvan tunnistus (2026-10):** osa
    kanavista näyttää kiinteää mainoskuvaa `_live`-osoitteessa striimin
    todellisen kuvan sijaan (yöajo 2026-10-15, 8 vertailua: kiinteä
    kansikuva Posio, Lyngen North, Aurora Reykjavík - myös kanavan
    UUSIMMALLA lähetys-ID:llä; elävä kuva Levi, Sodankylä, Kalajoki,
    Oulu Nallikari 8/8 ja Kilpisjärvi wide angle 5/8 - ks.
    MUISTIO-webkamerat.md osio 9). `check-camera-thumbnails.py` laskee
    `data/camera-status.json`:iin `isCustomThumbnail`-kentän kahdesta
    signaalista, MOLEMMAT vaativat PYSYVYYTTÄ ≥20 min (ei yhtä
    tarkistushetkeä, ks. "Opitut sudenkuopat" — yhden hetken vertailu
    antoi väärän positiivisen): (1) `hqdefault_live.jpg`==`hqdefault.jpg`
    tavu tavulta YHTÄJAKSOISESTI, (2) kuva ei ole muuttunut
    YHTÄJAKSOISESTI siitä kun kameraa alettiin seurata (`firstSeenAt`).
    **HUOM (korjattu 2026-10): `isCustomThumbnail` EI enää vaikuta kuvan
    näkymiseen** — lippu voi olla väärä positiivinen harvalla tarkistus-
    välillä (todettu: Levi/Sodankylä saivat sen virheellisesti), joten
    kuva näytetään AINA kun `loadCameraThumb()`:in oma lataus (`<img
    onerror>`-ketju: live → ei-live-varapolku) onnistuu. Lippu näkyy
    VAIN lyhyenä lisätekstinä (`cameraStatusText()`, yksi rivi, esim.
    "Ei muutu (kiinteä kuva?)"). **HUOM 2 (korjattu 2026-10): EI tekstiä
    lainkaan kun tuoreudesta ei ole VARMAA tietoa** (seuranta itse
    vanhentunut `MONITORING_STALE_THRESHOLD_MS`:in verran, tai
    `lastChanged` puuttuu) — epävarma teksti ("Tuoreustieto puuttuu")
    luettiin aiemmin virheellisesti varoitukseksi. Merkintä näkyy VAIN
    kun on varmaa tietoa että kuva EI päivity (`live:false`, tai
    todistetusti muuttumaton TUOREELLA seurannalla) — `renderCameraCard
    Status()` piilottaa `#cameraCardStatus`-elementin kokonaan
    (`display:none`) kun teksti on tyhjä, ei jätä tyhjää riviä näkyviin.
    "Kaikki kamerat" -ruudukko yrittää
    AINA kaikkia kameroita, ja siirtää vasta latausvirheen jälkeen
    linkkilistaan (`moveGridItemToOthers()`). Lisäkameroita (My Aurora
    Forecastin Tampere/Kuusamo/Kilpisjärvi/jne.) selvitetty — EI lisätty,
    kaikki vaativat luvan tai pidempää seurantaa. Ks. MUISTIO-
    webkamerat.md osiot 6-8.
    **Video-ID päivittyy automaattisesti (2026-10):** kanavat aloittavat
    ajoittain UUDEN lähetyksen uudella ID:llä (Posio iOmco6eIa-0 ->
    HuCjMGI8fKg) - vanhaan ID:hen jäänyt kamera näytti "kiinteältä
    kansikuvalta". `cameras.json`: `youtube.channelId` + `titleMatch`
    (+ `liveUrl:false` kanaville, joilla useita kameroita yhtä aikaa:
    Starlapland, Aurora Reykjavík). `check-camera-thumbnails.py` hakee
    kerran tunnissa kanavan `/streams`-sivulta uusimman otsikkoon osuvan
    lähetyksen (`scripts/youtube_live.py`, jaettu moduuli) ja kirjoittaa
    sen `camera-status.json`:iin (`videoId`, `resolveNote`); uusi ID nollaa
    pysyvyysseurannan; käsin muutettu `cameras.json`-ID voittaa
    (`configVideoId`). Selain: `camVideoId(cam)` pikkukuvaan,
    `camWatchUrl(cam)` = `youtube.com/channel/<ID>/live` (monikamerakanavilla
    nykyinen video-ID). **YouTube vastaa katselusivuihin (`watch?v=`)
    GitHub Actionsista HTTP 429** -> `isLiveNow`-tietoa EI saa; älä rakenna
    mitään sen varaan. `/streams`, oEmbed ja `i.ytimg.com` toimivat.
    Kamerakandidaattien testi: `.github/workflows/camera-probe.yml` +
    `scripts/probe-camera-candidates.py` (käynnistyy kun
    `.github/camera-probe.env` muuttuu `claude/**`-haaralla, ei julkaise
    mitään; Claude-kehitysympäristöstä YouTube ei ole tavoitettavissa).
    Muutokseksi lasketaan vain ENNEN NÄKEMÄTÖN kuva (CDN tarjoaa välillä
    vuorotellen kahta vanhaa versiota) + herkkä harmaasävyvertailu.
    **Ei lähetystä (2026-10-21):** kanavan /streams-sivun LIVE-merkki
    (`THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE`; päättynyt = "Streamed ... ago") ->
    `camera-status.json` `broadcast` 'live'/'none'/null (`youtube_live.channel_streams`,
    `resolve_camera_live`). 'none' -> kamera himmeä kartalla ja ruudukossa,
    kortissa "Ei lähetystä" (`camNoBroadcast()`, voimassa 26 h). Kamerat 2026-10-21:
    + Luosto (live-kuva), + Rovaniemi Apukka (video), Kilpisjärvi -> North view
    ccTVAhJU5lg videona (wide angle oli maksullinen). Inari ePFfaAgZS-Y EI lisätty
    (oEmbed 401, upotus estetty). Ks. MUISTIO-webkamerat.md osa 12.
    **Karttamerkit (2026-10-21, muutettu 2026-10-22):** `cameras-dot` (circle,
    aina näkyvissä, `CAM_DOT`) + `cameras` (symbol). Kaikki kamerat samanarvoisia
    (järjestys = tunnisteen aakkosjärjestys `camOrder`). Iso kuvake EI SAA vaihtua
    pieneksi lähemmäs zoomatessa -> raja-zoom lasketaan etukäteen (`camBigZoom()`,
    `CAM_BIG`), koko feature-state `op` + pompahdus (päätös 139, 7.12.2026: kiekko = circle-taso `cameras-dot`, kuvakkeessa vain symboli, easeOutBack 420 ms, vähennetty liike 150 ms)
    (`updateCameraIcons()`); MapLibren oma törmäystarkistus antoi ketjureaktion
    takia vaihtoja. Napautus `cameraAtPoint()` (näkyvä kuvake, sitten piste
    44 px alueella). `queryRenderedFeatures` vaatii
    `[x, y]`-taulukon tai Pointin - tavallinen `{x, y}` antoi väärän kohteen.
    Ks. MUISTIO-webkamerat.md osat 13-14.
    **Valittu kamera pisarana (2026-12-22, päätös 178, V111):** avoimen kortin kamera = DOM-merkki `.rv-cam-pin`
    (`camSelSync` kortin avauksessa, sulussa, tilan ja tason muutoksessa; `camSelFit` tuo sen kortin yläpuolelle), pyöreä
    merkki piiloon feature-statella `sel`. Merkki `pointer-events:none`, osuma `cameraAtPoint`issa. Testi `--states=kamera-pisara`.
  - **Tuuli (2026-10, MUUTOS: seuraa pilvimallia, ei enää itsenäinen):**
    U/V-komponentit, 4 korkeutta (Pinta 10 m, 850/500/300 hPa) — mutta
    nyt JOKA kolmelle pilvimallille OMA tuulidatansa samasta lähteestä
    ja samasta bboxista kuin kyseisen mallin pilvidata (ks.
    `scripts/model_areas.py` — YKSI jaettu aluevakio per malli, jota
    sekä pilvi- että tuulihaku käyttävät, jottei bbox pääse erkanemaan).
    Käyttäjä valitsee mallin `CLOUD_MODELS`-valitsimesta kuten ennenkin,
    ja SAMA valinta ohjaa nyt myös tuulta (`WIND_SOURCES`-rekisteri
    index.html:ssä, `state.cloudModel` on ainoa mallivalinta — ei
    erillistä tuulimallin valitsinta). Windyn tapaan: jos matalapaine
    sijaitsee eri mallien mukaan eri kohdassa, tuulen pyörre ja
    pilvikuvio osuvat silti aina yhteen, koska molemmat tulevat
    SAMASTA mallista.
    - **ECMWF**: `scripts/fetch-wind-ecmwf.py` → `data/wind-ecmwf-<taso>-meta.json`
      + `-step00..16.json` (laiska 2026-10-22; koko `wind-ecmwf-<taso>.json` varalla). U/V haettu 2 pyynnöllä
      (pinta 10u/10v erikseen, painepinnat 850/500/300 hPa YHDESSÄ
      haussa — `isobaricInhPa`-ulottuvuus palauttaa kaikki 3 tasoa
      kerralla). Sama alue/horisontti kuin pilvi-ECMWF (17 askelta,
      0-48 h). ~1,3 Mt/taso.
    - **ICON-EU (DWD)**: `scripts/fetch-wind-icon_eu.py` →
      `data/wind-icon_eu-<taso>-meta.json` + `-step00..30.json` (laiska,
      kuten pilvi-ICON-EU). Pinta: hakemistot `u_10m`/`v_10m`. Painepinnat:
      hakemistot `u`/`v` sisältävät SEKÄ model-level (hybridi, EI haluttu)
      että pressure-level (hPa, HALUTTU) -tiedostoja samassa hakemistossa -
      tiedostonimi sisältää tyypin ja hPa-arvon. Sama alue/horisontti kuin
      pilvi-ICON-EU (31 askelta, 0-30 h). **Resoluutio (2026-10): ~13,9 km
      (0,125°, STRIDE=2) - TARKOITUKSELLA karkeampi kuin pilvien natiivi
      ~7 km (STRIDE=1, ks. yllä) - "mobiilisujuvuus tärkeämpi tuulelle kuin
      pilville" (käyttäjän priorisointi). EI PNG-pakkausta (sama base64-
      raakatavu-muoto kuin ennen, riittävä tälle resoluutiolle).** Mitattu
      OIKEASTI: ~224 KB/askel (~6,8 Mt/taso, oli ~58 KB/askel / ~1,8 Mt/taso
      28 km:llä).
    - **HARMONIE (FMI)**: `scripts/fetch-wind-harmonie.py` →
      `data/wind-harmonie-<taso>-meta.json` + `-step00..30.json` (laiska).
      **Alue LAAJENNETTU TAKAISIN 2026-10: koko Skandinavia
      (`-1,55,35,73.5`, SAMA `HARMONIE_BBOX` kuin pilvi-HARMONIE) —
      välissä ollut Suomi-kavennus (19-32 °E, 59-70 °N) oli VIRHE, ei
      tarkoituksellinen päätös: "tuuli ja pilvet samalta alueelta" on
      oikea vaatimus, mutta se olisi pitänyt toteuttaa laajentamalla
      pilvet tuulen alueeseen, ei päinvastoin, ks. MUISTIO-korkeudet-
      tuuli.md "HARMONIE-alueen laajennus takaisin Skandinaviaan".**
      Sama horisontti kuin pilvi-HARMONIE (31 askelta, 0-30 h).
      **Resoluutio HARVENNETTU samassa yhteydessä STRIDE=2:sta
      STRIDE=4:ään (~10 km, oli ~5 km)** — pilville 5 km riittää, mutta
      tuulelle karkeampi resoluutio kumoaa suurin piirtein alueen-
      laajennuksen tiedostokoon kannalta (mitattu: 5,60 Mt/taso Suomen
      alueella → 6,51 Mt/taso koko Skandinavialla 10 km:llä, +16 %
      — ilman harvennusta olisi ollut 26 Mt/taso, +365 %).
      HUOM: ei committoidu `main`:iin — ks. yllä "Julkaisuarkkitehtuuri".
    - Kaikki 3 mallia tarjoavat TODENNETUSTI (ei oletettu) kaikki 4
      korkeutta - `WIND_SOURCES[malli].levels`-lista on silti olemassa
      jottei tulevan, suppeamman mallin tarvitse muuttaa UI-koodia
      (ks. `populateWindLevelPanel()`, harmaa+disabloitu painike jos
      korkeus puuttuu valitulta malilta).
    - U/V kvantisoitu tavuiksi [-80,80] m/s, base64-koodattu. Selain
      lataa aina vain valitun mallin+korkeuden tiedoston, ja laiskoilla
      malleilla vain 1-2 aika-askelta kerrallaan (sama `ensureLazyStepLoaded`-
      mekanismi kuin pilvillä, ks. "Laiska pilvilataus" yllä - YKSI
      yleinen funktio, jota sekä `ensureCloudStepLoaded` että
      `ensureWindStepLoaded` käyttävät ohuina kääreinä).
    - Esitys: VAIN WebGL-hiukkasanimaatio (tuulinuolet ja hiukkasten
      päälle/pois-nappi POISTETTU 2026-10, käyttäjän päätös; `windRedraw()`
      datan latauksen/aikajanan jälkeen):
      WebGL-hiukkasanimaatio (`windParticleLayer`, CPU-advektio;
      2026-10: jokainen hiukkanen piirretään pyöreäpäisenä lyhyenä
      "pilkkuna" kolmioina + kapseli-SDF - gl.LINES + ping-pong-jälki
      POISTETTU, koska gl.lineWidth on käytännössä aina 1 px. Säädöt
      `WIND_PARTICLE`-oliossa. **Tiheys (2026-10):** hiukkaset syntyvät
      AINA näkyvälle, tuulidataa sisältävälle alueelle; määrä = tiheys *
      näkyvän data-alueen pinta-ala -> sama tiheys kaikilla zoomeilla;
      siirrossa/zoomauksessa `wpgUpdateView()` siirtää heti paljastuneelle
      alueelle sen osuuden hiukkasista (ensin näkymästä poistuneet) -
      mitattu headless-testissä tasaiseksi heti siirron/zoomauksen jälkeen.
      **Määrä ja zoom (2026-10, 2. kierros):** `DENSITY_PER_MEGAPIXEL` 675
      (puolitettu), lähizoomilla portaat `ZOOM_STEPS` (z >= 13,5 60 %,
      z >= 14,5 30 %), peittävyys 0,215/0,44 (-17,5 %). Lähin zoom
      `MAP_MAX_ZOOM` = 15 (Oulussa 1,01 m/px, 390 px ~ 394 m). Sijainnit
      ja häntä `Float64Array`, kärjet GPU:lle paikallisina pikseleinä
      näkymän keskipisteen suhteen (`WPG.origin`, matriisi 64-bittisenä JS:ssä)
      - ks. sudenkuoppa "Float32-sijainnit lähizoomilla".
      **Taipuisa häntä (2026-10):** jokaiselle hiukkaselle TAIL_POINTS
      edellistä sijaintia (rengaspuskuri, Mercator) TAIL_SECONDS-ikkunalta;
      häntä on yksi kolmionauha (TRIANGLE_STRIP, degeneroituneet liitokset)
      niiden kautta, kapenee (TAIL_END_WIDTH) ja häipyy; pituus = kuljettu
      matka ikkunassa, rajattu TAIL_MIN_PX..TAIL_MAX_PX; movestart/
      zoomstart nollaa historiat) — ks. alla. Molemmat lukevat
      `sampleWindAt()`:in kautta, joka on malli-agnostinen (ei
      muutoksia tarvittu OSA 1/2:n piirtokoodiin tämän tehtävän takia,
      vain datan LATAUS/SAILYTYS muuttui).

## Opitut sudenkuopat (pilvihilan rakentaminen/piirto)
- **Float32-sijainnit lähizoomilla = hiukkaset riveihin (2026-10):**
  tuulihiukkasten lon/lat oli `Float32Array`:ssa (leveysasteen askel
  65 °N:ssa 0,85 m) ja kärjet vietiin GPU:lle Mercator-koordinaatteina
  0..1 (Float32 -> zoomilla 18 n. 4-8 px:n ruudukko) -> lähizoomilla
  liike pyöristyi ja hiukkaset napsahtivat vaakariveihin. Ei näy
  kaukaa, eikä koodikatselmoinnissa. Korjaus: Float64 + "relative to
  center" -piirto (pienet paikalliset luvut GPU:lle, iso siirto
  matriisiin JS:ssä 64-bittisenä). Sama koskee KAIKKIA omia WebGL-
  tasoja, joissa kärjet ovat Mercator-koordinaatteja. Mittaa:
  erillisten pikselirivien määrä vs. satunnaisjakauman odotusarvo.
- **`Math.round((lon+360)%360)` voi antaa 360 - ja litteässä taulukossa
  indeksi 360 on SEURAAVAN rivin ensimmäinen solu (2026-10, revontulien
  pystysauma 0°:ssa):** lon -0,5...0 -> 359,5...360 -> round = 360 ->
  `grid[lat*360+360]` = solu (lat+1, 0). Kartalla 0,5° levyinen kaista
  0-meridiaanin länsipuolella (Grönlanti-Huippuvuoret), jossa ovaali oli
  asteen etelämpänä: palkki ulkoni alhaalla, rako ylhäällä. Ei virhettä
  konsolissa (indeksi on taulukon sisällä). Korjaus: kierrä indeksi aina
  `% 360` vasta pyöristyksen JÄLKEEN ja laske arvot pikselin
  keskipisteessä ((x+0,5)/W). Sama pätee mihin tahansa kiertyvään
  akseliin litteässä taulukossa.
- **Polygonin reunasta piirretty viiva piirtää KAIKKI reunat, myös ne
  jotka eivät ole rantaa (2026-10):** MapLibren `line`-taso polygoni-
  lähteellä piirtää jokaisen renkaan jokaisen janan. Tiilen
  leikkausreunat ovat normaalisti puskurissa ja jäävät tiilileikkauksen
  (stencil) alle, mutta jos data sisältää reunan TÄSMÄLLEEN tiilen
  rajalla (OpenFreeMap: meri kahtena koskettavana polygonina), puolet
  viivasta näkyy kummallakin puolella. Tunnistus: viiva osuu tiiligridin
  koordinaattiin (tässä 22,50° E = z4-raja, yläpää 64,168° N = z6-rivin
  raja) ja on tummempi kuin yksi viiva (kaksi läpikuultavaa päällekkäin).
  Pelkkä koodikatselmointi tai oma synteettinen data (yksi polygoni per
  tiili) ei paljasta tätä - toista vika testidatassa ennen korjausta.
- **Plain JSON-lukutaulukko on HUONO muoto 0-100-arvoiselle hilalle,
  kun resoluutio nousee - PNG voitti 11,5x (2026-10, käyttäjän oma
  oivallus):** ICON-EU:n natiivin ~7 km:n pilvihilan JSON-koko oli
  mitattu 5348 KB/askel - käyttäjä huomautti etta "pilvisyys 0-100 %
  mahtuu yhteen tavuun" ja ehdotti harmaasävy-PNG:tä JSONin sijaan.
  Mitattu OIKEASTI samalla datalla: raaka tavu+base64 = 1786 KB (33 %),
  PNG+base64 = VAIN 464 KB (8,7 %) - PNG:n DEFLATE-pakkaus hyödyntää
  sääkenttien laajoja tasaisia alueita (iso pilveton/pilvinen vyöhyke)
  paljon tehokkaammin kuin JSONin pilkulla erotetut desimaaliluvut.
  OPPI: jos data on KOKONAISLUKUJA pienellä arvoalueella (tässä 0-100)
  JA spatiaalisesti korreloitunutta (naapuriarvot usein samankaltaisia),
  harkitse KUVAPAKKAUSTA (PNG) ennen plain JSONia - ero voi olla
  suurempi kuin pelkkä base64-tavupakkaus yksinään antaisi olettaa.
  Selaimen puolella PNG puretaan Canvas-API:lla (`<img>` + `drawImage`
  + `getImageData()`) - TÄYSIN selainnatiivia, ei tarvitse JS-kirjastoa.
- **"Tuulen/pilvien alue erkani" - kun jaetaan vakio, LAAJENNA
  suppeampaan arvoon ERIKOISTUNUT osa, EI kavenna laajempaa (2026-10):**
  `HARMONIE_BBOX` yhdistettiin yhteen paikkaan (`model_areas.py`) jotta
  pilvi ja tuuli eivat voisi erkaantua - OIKEA tavoite. Mutta toteutus
  VALITSI VAARAN suunnan: tuuli (jolla oli jo laajempi, todennettu
  NaN-vapaa alue) KAVENNETTIIN pilvien suppeampaan Suomi-rajaukseen,
  sen sijaan etta pilvet olisi LAAJENNETTU tuulen alueeseen. Lopputulos
  oli TEKNISESTI oikein (molemmat samalla alueella) mutta kayttajan
  kannalta regressio (molemmat nayttivat nyt vain Suomen, vaikka
  toinen oli aiemmin nayttanyt koko Skandinavian). OPPI: kun kaksi
  aiemmin ERILLISTA arvoa yhdistetaan yhdeksi jaetuksi vakioksi,
  TARKISTA kumpi arvo oli OIKEASTI parempi/laajempi/tarkempi ENNEN
  valintaa - ala oleta etta "jompikumpi kayttaa toisen arvoa" on
  neutraali valinta, koska se EI ole jos toinen arvo oli tarkoituksella
  parempi (tassa: laajempi, Python-testihaulla validoitu NaN-vapaa
  alue, ks. MUISTIO-korkeudet-tuuli.md).
- **(HISTORIA 2026-10: MapLibren attribuutionappi poistettu kokonaan, ks.
  "Lähdemaininnat" - oppi pätee yhä muihin lähteen kenttiin.)**
  **MapLibre-lahteen `attribution`-teksti on STAATTINEN merkkijono
  lahteen LUONTIHETKELLA - ei sidota dynaamisesti mihinkaan funktioon
  jalkikasin (2026-10, todettu oikea bugi):** `cloudAttrSuffix()` laskee
  AINA tuoreen tekstin valitusta pilvimallista, mutta se upotettiin
  `base`/`base-labels`-lahteen `attribution`-kenttaan VAIN kartan/
  pohjakartan ALUSTUS- tai VAIHTOHETKELLA (`buildMapStyle`/
  `switchMapStyle`) - jos kayttaja vaihtoi VAIN pilvimallia
  (`switchCloudModel`) koskematta pohjakarttaan, oikean alakulman
  teksti jai jumiin oletusmalliin (ECMWF) koko istunnon ajaksi. Korjaus:
  AINA kun arvo joka vaikuttaa attribuutioon voi muuttua MUUALTA kuin
  lahteen omasta luontikohdasta, tarvitaan ERILLINEN "paivita
  attribuutio nyt" -funktio (`refreshBaseAttribution()`) jota kutsutaan
  JOKAISESTA paikasta joka voi muuttaa sen sisaltoa - ei riita etta
  lahteen RAKENTAVA funktio itse laskee sen oikein, jos lahdetta ei
  rakenneta uudelleen jokaisella muutoksella.
  **KORJAUS ITSE SISALSI UUDEN, PAHEMMAN BUGIN (2026-10, loydetty
  kayttajan raportista "attribuutio katoaa JA kartta muuttuu liian
  tummaksi"):** `refreshBaseAttribution()` luki `firstId = map.getStyle
  ().layers[0].id` ENNEN `map.removeLayer('base')`-kutsua - koska
  'base' ON layers[0] (pohjimmainen taso), `firstId` oli SIIS 'base'
  ITSE. Kun sen jalkeen `map.addLayer({id:'base',...}, firstId='base')`
  yritti lisata UUDEN 'base'-tason VANHAN 'base':n (joka oli JUURI
  poistettu) edelle, MapLibre ei loytanyt viitattua tasoa -> lahetti
  error-eventin eika lisannyt tasoa LAINKAAN. Lopputulos: EI base-
  tasoa ollenkaan (-> musta WebGL-kangas nakyi lapi, "liian tumma
  kartta") JA EI attribuutiota (-> "katoaa"). OIKEA jarjestys (SAMA
  kuin `switchMapStyle()`:ssa, joka EI karsinyt tasta): lue `firstId`
  VASTA `removeLayer`:in JALKEEN, jolloin se viittaa SEURAAVAAN yha
  olemassa olevaan tasoon, ei juuri poistettuun. OPPI: kun capturoit
  "edellisen tilan" (indeksin/id:n) ENNEN mutaatiota jota aiot tehda
  SAMALLE kohteelle, tarkista ETTA capturoitu arvo EI viittaa juuri
  siihen mika mutatoidaan - muuten "palauta entiselleen"-logiikka
  viittaa haamuun.
- **Canvas-takaisinluku (getImageData) EI ole luotettava datakanava -
  ja Uint8Array KIERTÄÄ ylivuodon (2026-10, "ICON-EU:n aukot
  puhelimella"):** iOS Safari 26 (Advanced Fingerprinting Protection,
  oletuksena päällä) ja Brave lisäävät canvas-takaisinlukuun pientä
  kohinaa (+-1..3). Data-PNG:n arvo 100 muuttui esim. 102:ksi ->
  /100*255 = 260 -> `Uint8Array` tallensi 260&255 = 4 -> täysin
  pilviseen kohtaan läpinäkyvä hilaruutu. Näkyi VAIN iPhonella.
  Korjaus: PNG puretaan itse (`decodePngGray()`, DecompressionStream),
  tekstuuri `Uint8ClampedArray`:lla. Todennettu: oma purku tavu tavulta
  sama kuin PIL oikealla ICON-EU-datalla; vanha polku + simuloitu
  +1..3-kohina -> 145185/145185 täyspilvistä pikseliä aukoiksi, uusi 0.
  EI testattu oikealla iPhonella. OPPI: älä lue dataa canvasin kautta,
  ja rajaa AINA ennen tavutaulukkoon kirjoittamista.
- **WebGL `UNPACK_ALIGNMENT`:** `texImage2D`-lataus LUMINANCE-tekstuurille
  olettaa oletuksena 4 tavun rivitäytteen. Jos hilan leveys (`nlon`) ei ole
  jaollinen 4:llä (esim. 345, 361, 290 — mutta EI esim. 720), kuva vääristyy
  kumulatiivisesti rivi riviltä. Korjaus: `gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)`
  **joka kerta juuri ennen** `texImage2D`-kutsua (ei riitä kerran — MapLibre
  piirtää muita tasoja samalla kontekstilla välissä ja nollaa tilan).
- **GRIB2:n pituusastekonventio vaihtelee:** joskus natiivi 0..359,75,
  joskus -180..179,75 — näyttää riippuvan lähteestä/ajosta eikä ole
  luotettavasti pääteltävissä etukäteen. Kun hila rajataan osa-alueeseen
  (ei koko maailmaa), normalisoi pituusasteet ENSIN `((lon+180)%360)-180`
  -kaavalla ennen suodatusta/järjestämistä — älä oleta kumpaa konventiota
  kulloinen GRIB-vastaus käyttää.
- **Alinäytteistys = lohkokeskiarvo, ei pisteen poiminta:** kun natiivihila
  pelkistetään harvemmaksi (esim. ICON-EU 0,0625°→0,25°), laske aina
  STRIDE×STRIDE-lohkon KESKIARVO, ei poimi yksittäistä pistettä — yksittäisen
  pisteen poiminta aliasoi jyrkät rajat jopa 20 %-yksikön virheellä.
- Kaikki tämä on dokumentoitu yksityiskohtaisesti `MUISTIO-mallit.md`:ssä
  (mm. PNG-todennukset, synteettiset testikuviot, pistevertailut raakaan
  GRIB2-dataan) — katso se ennen pilvihilaan koskemista.
- **HARMONIE Scandinavia -mallin natiivihila EI ole suorakulmainen
  EPSG:4326:ssa:** FMI:n `/download`-rajapinta reprojisoi mallin omaan
  (todennakoisesti Lambert-) projektioon tallennetun hilan regulariksi
  lat/lon-ruudukoksi, mutta malli-DOMAIN itse on vino/kierretty suhteessa
  tahan ruudukkoon → bbox-laatikon KULMAT (ja pohjoisessa >~74 °N laaja
  alue) ovat NaN. Todennettu lataamalla data KOKONAAN ilman bbox-rajoitusta
  (~30 Mt/taso) ja tarkistamalla NaN-maski suoraan (~37 % koko laatikosta
  NaN, kaikki 4 kulmaa). ÄLÄ OLETA etta natiivialueen min/max-lat/lon
  kertoisi kayttokelpoisen SUORAKULMAISEN alueen — etsi suurin NaN-vapaa
  suorakulmio tarkistamalla jokaisen rivin ensimmaisen/viimeisen
  kelvollisen sarakkeen leikkaus koko halutulla lat-valilla (ei riita
  tarkistaa yhta riviä/pistetta). Lisaa aina eksplisiittinen NaN-tarkistus
  heti GRIB2-parsinnan jalkeen (selkea virheviesti), ei vasta
  kvantisointivaiheessa (jossa NaN->int-muunnos kaatuu sekavasti).
- **Tuulen U/V-suunta:** meteorologinen standardikonventio, U=itä,
  V=pohjoinen. Kompassisuunta (minne tuuli PUHALTAA) = `atan2(u,v)` asteina,
  EI `atan2(v,u)` eika +180 (se olisi "mista tulee"-suunta). Ristiintarkista
  AINA lahteen omaan WindSpeedMS/WindDirection-kenttaan ennen luottamista,
  jos sellainen on tarjolla — paljastaa peilautumis-/kiertovirheet
  luotettavammin kuin pelkka visuaalinen Windy-vertailu.
- **WebGL-hiukkasanimaatio (OSA 2, tuuli):** taysi GPU-ping-pong-advektio
  on herkka pienille virheille eika sita voi debugata ilman
  selainautomaatiota. CPU-puolen hiukkasadvektio (JS-silmukka, muutama
  tuhat hiukkasta) on paljon varmempi, riittavan nopea mobiilillekin,
  ja silti "tuhansia hiukkasia" -vaatimus tayttyy. GPU:ta kaytetaan vain
  haipyvaan jalkeen (2 ping-pong-tekstuuria/FBO:ta, vakiotekniikka).
  Kartan liike/zoomaus TAYTYY tyhjentaa molemmat ping-pong-tekstuurit
  (`movestart`/`zoomstart`), muuten vanhan nakyman jalki "haamuilee"
  uuden paalla.
- **Kartta-animaation nopeus EI SAA riippua zoomista:** jos hiukkasten/
  kohteiden siirtyma lasketaan maantiet. asteina * kiintea kerroin,
  nayttopikselinopeus muuttuu zoomin mukaan (kaukana zoomattuna sama
  astemaara = muutama pikseli -> "liike ei erotu"). Oikea tapa: maarita
  tavoitenopeus NAYTTOPIKSELEINA/s, muunna vasta sen jalkeen maantiet.
  siirtymaksi Web Mercator -kaavalla `metersPerPixel = 78271,5170 *
  cos(lat) / 2^zoom` TALLA leveysasteella/zoomilla. HUOM vakio: MapLibre
  maarittelee zoomin **512 px:n** laatoilla (`transform.tileSize=512`),
  joten oikea vakio on ympärysmitta/512 = 78271,5170 - EI yleisemmin
  lainattu ympärysmitta/256 = 156543,03392 (Leaflet/Google-konventio),
  joka antaisi tarkalleen 2x liian hitaan nopeuden. Tama 2x-virhe
  loydettiin VASTA Python-simulaatiolla (vertaamalla laskettua
  pikselisiirtymaa tavoitearvoon useilla zoom-tasoilla) - pelkka
  koodikatselmointi ei olisi paljastanut sita, koska kaava "nayttaa"
  oikealta ilman tarkkaa yksikkolaskentaa.
- **Ennustehorisontti vs. hakuvali - "kutistuva aikajana":** jos mallin
  koko ladattu ennustehorisontti (esim. 12 h) on lahella hakuvalia
  (esim. 6 h), aikajanan "jaljella oleva tulevaisuus" (datan viimeinen
  aika-askel miinus nykyhetki) kutistuu systemaattisesti lahelle nollaa
  juuri ennen jokaista paivitysta - EI riko mitaan, mutta nayttaa
  kayttajalle silta etta aikajana "ei toimi". Korjaus: PIDENNA horisontti
  reilusti yli nayttokaton + hakuvalin summan (tassa: 30h horisontti =
  24h nayttokatto + 6h pahin hakuvali). ALA OLETA rajapinnan todellista
  horisonttia - DWD:n ICON-EU tarjosi tunteja 78h:hen asti vaikka
  alkuperainen koodi haki vain 12h ("varovaisuus", ei rajapintarajoite);
  testaa oikealla hakemistolistauksella/pitkalla testihaulla.
- **SAMA "kutistuva aikajana" -oire voi johtua DATASTA, ei koodista -
  tarkista GitHub Actionsin ajohistoria + oikea data/-tiedosto mainissa
  ENNEN kuin epailet koodin laskukaavaa (2026-10):** ICON-EU/HARMONIEn
  aikajana jai alle 24h:n VAIKKA 30h-laajennus oli jo koodissa ja
  mainissa - syy loytyi `git fetch origin main` + GitHub Actions REST-
  API:sta (`/actions/workflows/.../runs`, `/actions/runs/{id}/jobs`):
  `pilvidata-icon_eu/harmonie/ecmwf.yml`:n "committaa jos data muuttui"
  -askelilta puuttui `git pull --rebase origin main || true` ENNEN
  pushia, toisin kuin kaikista `wind-*.yml`:ista (ja `camera-status.
  yml`:sta) jotka ajavat lahes samaan aikaan (esim. `wind-icon_eu` klo
  :58 vs. `pilvidata-icon_eu` klo :55) - plain `git push` hylkaantyi
  non-fast-forward-virheella (exit 1, EI retrya) aina kun toinen
  tyonkulku ehti pushata ensin, jattaen datan vanhaksi paivien ajaksi.
  OPPI: jos YKSI cron-tyonkulku commitoi `data/`-hakemistoon ja TOINEN
  cron-tyonkulku (eri tiedosto, SAMA main-haara) voi ajaa paallekkain,
  KAIKKIEN pitaa pullata --rebase ennen pushia, EI riita etta JOTKUT
  niista tekevat - tarkista UUSI fetch-workflow aina vertaamalla
  olemassa olevaan "sisarworkflow'hun" (tassa: wind vs. pilvidata samalle
  mallille), ei vain siihen etta se "nayttaa oikealta" yksinaan ajettuna.
  **KORJAUS OSOITTAUTUI VIRHEELLISEKSI (todettu 2026-10, kun kayttaja
  AJOI wind-harmonie.yml:n oikeasti ja se epaonnistui):** kopioitu
  `git pull --rebase origin main || true` ENNEN `git add`/commitia
  (sama jarjestys kuin "sisarworkflow'ssa" wind-*.yml:ssa) ON ITSESSAAN
  VIRHEELLINEN jarjestys - fetch-skripti on juuri muuttanut tiedostoja
  LIKAISEKSI tyohakemistoksi, ja "pull --rebase" likaisella puulla
  epaonnistuu heti ("cannot pull with rebase: you have unstaged
  changes"), nielaistuna `|| true`:lla, jonka jalkeen push yritetaan
  SILTI vanhentuneen paikallisen haaran paalta ja hylkaantyy non-fast-
  forward-virheella. OIKEA JARJESTYS: `git add` → tarkista `git diff
  --cached --quiet` → `git commit` (VASTA TASSA tyohakemisto on puhdas)
  → `git pull --rebase origin main` → `git push`, + uudelleenyrityslooppi
  (muutama kierros + lyhyt satunnainen viive) ristikkaisen tyonkulun
  varalta. LISAKSI: jos SAMA workflow-tiedosto ajaa useita matrix-jobeja
  RINNAKKAIN ja JOKAINEN niista committoi/pushaa itse (wind-icon_eu.yml,
  wind-harmonie.yml: 4 tasoa), ne kilpailevat KESKENAAN TOISTENSA KANSSA
  SAMASSA ajossa, ei vain sisarworkflow'ta vastaan - paras korjaus on
  poistaa committointi matrix-jobeista kokonaan (`actions/upload-
  artifact`), ja koota kaikki YHTEEN erilliseen jatkojobiin (`needs:
  fetch`, `actions/download-artifact` + `pattern`/`merge-multiple`) joka
  tekee YHDEN commitin/pushin koko ajolle.
- **GH Actions -cronin ajoitus julkaisuviiveen mukaan:** jos lahteella
  on MITATTAVISSA oleva julkaisuviive ajon jalkeen (esim. DWD:n
  hakemistolistauksen aikaleimat), ajasta haku ajon-hetki + viive +
  pieni marginaali - EI heti ajon alkaessa (silloin `pick_latest_run()`
  -tyylinen "etsi uusin julkaistu"-logiikka palautuu systemaattisesti
  EDELLISEEN, tarpeettoman vanhaan ajoon). HUOM rehellisesti: jos
  julkaisuviive on lahella hakuvalia, tama ajoituskorjaus tuo vain
  PIENEN (ei kokonaisen hakusyklin) parannuksen - laske tarkasti, ala
  oleta etta "oikea ajoitus" ratkaisisi koko tuoreusongelman yksinaan.
  Jos lahteella EI ole origintime-parametria/ajohakemistolistausta
  (esim. FMI:n `/download`), tarkkaa viivetta ei voi mitata samalla
  tavalla - ala arvaa ajoitusta, vaan nosta hakutiheytta: rajapinta
  joka palauttaa aina "tuoreimman saatavilla olevan" automaattisesti
  hyotyy useammasta kysymisesta riippumatta todellisesta ajo-/
  julkaisusyklista.
- **Service Worker + APP_VERSION TAYTYY bumpata JOKA index.html-muutoksella
  (2026-10: NYT AUTOMATISOITU, ks. "Versioautomaatio" alla):**
  `sw.js` tallentaa sovelluskuoren (`index.html` mukaan lukien) cache-first-
  strategialla. Selain havaitsee SW-paivityksen VERTAAMALLA `sw.js`:n TAVUJA
  - jos VAIN `index.html` muuttuu eika `sw.js`:aa (`CACHE`-vakio) kosketa,
  selain EI KOSKAAN havaitse etta sovellus on paivittynyt, eika nayta
  paivitysilmoitusta - palaava kayttaja jaa jumiin VANHAAN JS-koodiin
  loputtomiin (HTTPS:n yli, missa SW rekisteröityy). Tama havaittiin
  todellisena bugina: monta isoa index.html-muutoskierrosta tehtiin
  bumppaamatta `APP_VERSION`/`sw.js`:n `CACHE`-vakiota kertaakaan. Koska
  "muista aina kasin" osoittautui epaluotettavaksi, tama on nyt
  AUTOMATISOITU `.githooks/pre-commit`-hookilla (ks. "Versioautomaatio"
  alla) - ei enaa manuaalista muistamista.
- **Pisteet vs. janat liikkeen visualisoinnissa:** `gl.POINTS` nakyy
  irrallisina pisteina vaikka haipyva jalki (ping-pong-fade) olisi
  oikein toteutettu, koska yksittainen piste ei itsessaan kerro
  liikesuuntaa/-pituutta ennen kuin useita kehyksia on kertynyt.
  `gl.LINES` edellisesta sijainnista nykyiseen piirtaa heti "streak"-
  viivan jokaisella kehyksella - selvasti parempi virtauksen
  hahmottamiseen (Windy-tyyli). Elinika/haipyminen kannattaa laskea
  AJASSA (sekunteina, `Math.pow(fadePerSecond, dt)`) ei kehyksina,
  jotta efekti on riippumaton ruudunpaivitysnopeudesta (fps).
- **Kosmeettinen shader-kohina voi vaarantaa datan luotettavuuden, jos
  amplitudi ei ole mitattu:** pilvitason WebGL-shaderissa (`CWG_FRAG`)
  oli pintakuvion "rypytykseen" tarkoitettu satunnaiskohinatermi
  (`nz*cv*(1-cv)*4.0*0.9`), jonka KOMMENTTI kuvasi "kosmeettiseksi",
  mutta amplitudi oli NIIN SUURI (todennettu Python-simulaatiolla
  porttaamalla shaderin oma kohinageneraattori) etta se pystyi
  siirtamaan nakyvaa arvoa jopa +-45 prosenttiyksikkoa todellisesta
  hila-arvosta - esim. 28 %:n pilvisyys saattoi nayttaa kartalla 0 %:lta
  (nakymaton) tiettyyn satunnaiseen kohinavaiheeseen osuessaan.
  Havaittiin kayttajan raportoimana todellisena bugina ("merkki nayttaa
  28 %, kartalla ei pilvea"), EI koodikatselmoinnilla - amplitudin
  suuruus ei ollut ilmeinen pelkasta kaavasta. KORJAUS: pienenna
  amplitudi mitattuna tasolle joka EI voi muuttaa nakyvyysluokkaa
  (tassa 11x pienennys), ja jos jokin arvo esitetaan SEKA numerona
  etta varina/kuvana, kayta NIILLE SAMAA interpolointikaavaa (tassa:
  vaihdettiin kartan bikubinen Catmull-Rom sama smoothstep-bilineaarinen
  kuin klikkausmerkin JS-laskenta) - ala luota siihen etta "suunnilleen
  sama" riittaa, jos vaatimuksena on etta luku ja vari TASMAAVAT. Ks.
  MUISTIO-pilviluku.md.
- **CORS on selaimen oma rajoitus, ei palvelimen - siirra tiivisteiden
  laskenta palvelinpuolelle jos lahde ei lahetä Access-Control-Allow-
  Origin-otsaketta:** `i.ytimg.com`:in pikkukuvat EIVÄT lähetä CORS-
  otsaketta (todennettu oikealla HTTP-kutsulla Origin-otsakkeen kanssa),
  joten selaimen JS ei voi lukea kuvan tavuja `fetch()`:lla eika
  `<canvas>`:lla hajonta-tahraantumisen (tainting) takia - vaikka plain
  `<img src>`-NAYTTAMINEN toimii normaalisti ilman CORS:ia (NAYTTAMINEN
  ja DATAN LUKEMINEN ovat eri asioita selaimen turvamallissa). Jos
  "onko kuva oikeasti muuttunut" -tieto tarvitaan selaimessa, laske
  tiiviste PALVELINPUOLELLA (GH Actions, ei selain - CORS ei koske
  ei-selainpyyntöjä) ja tallenna vain pieni hash+aikaleima JSON-
  tiedostoon, jonka selain lukee SAMALTA ORIGINILTA (ei CORS-ongelmaa
  omalle staattiselle tiedostolle). Ks. `data/camera-status.json` /
  `scripts/check-camera-thumbnails.py` esimerkkina. YouTuben `oembed`-
  rajapinta on tastä poikkeus - se LÄHETTÄÄ CORS-otsakkeen (todennettu),
  joten se voidaan kutsua suoraan selaimesta.
- **Python ei salli tavuviivallisia (`-`) tiedostonimia moduulina
  importattavaksi:** `import`-lause vaatii kelvollisen Python-
  identifikaattorin, ja `check-camera-thumbnails.py` ei kelpaa
  (`check_camera_thumbnails` kelpaisi, mutta tiedosto on nimetty
  tavuviivalla projektin yleisen skriptinimikäytännön mukaan). Jos
  logiikkaa pitää jakaa toisen skriptin kanssa, kopioi pieni
  itsenäinen funktio (ks. `monitor-camera-freshness.py`:n kommentti)
  tai nimeä moduuli alaviivalla - ala yrita importata tavuviivaista
  tiedostonimea.
- **"Live"-merkitty ulkoinen kuva ei takaa etta kuva on oikeasti live -
  tarkista, ala luota nimeen/merkintaan:** YouTube-kanavat voivat asettaa
  KIINTEAN mainoskuvan striiminsa `_live`-pikkukuva-osoitteeseen (todettu
  4/5 alkuperaisesta kamerasta - AINOA varmistettu poikkeus on Levi).
  Kuvan koko/muoto ("LIVE from Lapland" -teksti ym.) EI ole luotettava
  signaali koodista kasin - tarvitaan OIKEA testi, ja se testi itse
  vaatii huolellisuutta (ks. seuraava kohta).
- **YHDEN HETKEN tavuvertailu voi antaa VAARAN POSITIIVISEN myos
  tunnetusti oikealle datalle - vaadi PYSYVYYTTA ajan yli, ei yhta
  tarkistuskertaa:** alkuperainen mukautetun pikkukuvan tunnistus
  ("`hqdefault_live`==`hqdefault` -> mukautettu") toimi oikein 5
  ensimmaiselle kameralle, mutta antoi VAARAN POSITIIVISEN uudelle
  Sodankyla-kandidaatille JA (eri tarkistuskerralla) jopa tunnetusti
  aidolle Levi-kameralle - YouTube voi ajoittain generoida live- ja
  ei-live-pikkukuvan samasta tuoreesta kehyksesta ilman kiinteaa
  ohituskuvaakaan, joten yhden hetken "samat tavut" ei todista
  staattisuutta. Havaittiin OIKEASTI pitkaaikaisseurannalla (ei
  koodikatselmoinnilla) - korjaus: vaadi etta signaali (joko "ei
  muutu" TAI "live==nonlive") on pysynyt totena YHTAJAKSOISESTI
  vahintaan N minuuttia, nollaa laskuri heti kun signaali poikkeaa
  edes kerran. Yleisempi opetus: jos automaattinen luokittelu perustuu
  ulkoisen, ei-hallitun jarjestelman kahden tilannekuvan vertailuun,
  epailee yhden vertailun riittavyytta ja testaa OIKEASTI ajan yli
  ennen kuin luottaa tulokseen. Ks. MUISTIO-webkamerat.md osio 6.
- **"Vertailu ei huomaa muutosta" -oire voi johtua VANHENTUNEESTA OMASTA
  DATASTA, ei vertailualgoritmin herkkyydesta - tarkista AINA milloin
  OMA seurantasi viimeksi ajettiin ennen kuin epailet itse vertailu-
  kaavaa:** kamerakortti vaitti "ei paivity, muuttui 135 min sitten"
  vaikka kameran OMA kuvaan poltettu aikaleima oli 6 min vanha - houkutti
  epailemaan SHA-256-tiivisteen herkkyytta (jo valmiiksi maksimaalinen -
  mika tahansa tavuero muuttaa koko tiivisteen). TODELLINEN syy: oma
  `data/camera-status.json` oli tarkistettu VIIMEKSI 5 TUNTIA aiemmin,
  koska talla yhdistamattomalla haaralla ajastettu GH Actions -tyonkulku
  EI OLE KOSKAAN OIKEASTI LAUENNUT (schedule-liipaisin toimii vain
  oletushaaralle). TODISTETTIIN OIKEASTI yolla: haettiin saman kameran
  live-kuva 4 kertaa 4,5 min valein revontulten aikana, tiiviste JA
  kuvaan poltettu kellonaika pysyivat identtisina - kuva oli siis
  OIKEASTI jaatynyt sen ajan, ei vertailubugi. KORJAUS: lisattiin
  erillinen tarkistus OMAN datan ("lastChecked") vanhentumiselle -
  jos se on vanhempi kuin odotettu ajovali, nayta rehellisesti "emme
  tieda" sen sijaan etta vaitetaan varmasti "kamera ei paivity". Ks.
  MUISTIO-webkamerat.md ("Kamerakortin korjaukset").
- **Epaluotettavaksi TIEDETTY tilalippu EI SAA paattaa nakyyko sisalto -
  korjaa VAIN teksti, muista korjata myos TOIMINTA:** edellinen korjaus
  (yllaoleva kohta) totesi etta `isCustomThumbnail`-lippu voi olla
  VAARA POSITIIVINEN harvan seurannan takia, ja korjasi SEN PERUSTEELLA
  nayttavan TEKSTIN rehellisemmaksi - mutta jatti KUVAN PIILOTUS-
  logiikan koskematta, koska "perimmainen syy korjaantuu itsestaan
  mainiin yhdistettaessa". Tama oli virhearvio: kayttaja raportoi
  pian etta kuva EI NAY OLLENKAAN juuri niille kameroille (Levi,
  Sodankyla) jotka sama vaara lippu koski - koodi PIILOTTI koko kuva-
  alueen lipun perusteella, EIKA EDES YRITTANYT ladata kuvaa, vaikka
  YouTube olisi palauttanut sen (todennettu: haettiin kuvat suoraan,
  molemmat palauttivat kelvollisen JPEG:in). KORJAUS: kuvan nakyminen
  riippuu NYT YKSINOMAAN sen OMAN latauksen (`<img onerror>`) onnistu-
  misesta - tilalippu nakyy VAIN pienena lisatekstina, ei koskaan
  paata nayteanko paasisaltoa. YLEISEMPI OPETUS: kun huomaat etta jokin
  LIPPU/SIGNAALI voi olla epaluotettava, tarkista KAIKKI paikat jotka
  lukevat sita - pelkka tekstin korjaaminen "rehellisemmaksi" ei riita
  jos jokin TOINEN koodinpatka yha tekee peruuttamattoman paatoksen
  (esim. piilottaa sisallon) SAMAN epaluotettavan lipun perusteella.
  Ks. MUISTIO-webkamerat.md OSA 2.
- **WebGL1: ei-kahden-potenssi (NPOT) -tekstuuri + REPEAT-kierratys =
  "epataydellinen" tekstuuri, näyttää väärin RIIPPUMATTA shader-koodin
  oikeellisuudesta:** OpenGL ES 2.0 -spesifikaatio (3.8.2, johon WebGL1
  perustuu) vaatii etta NPOT-tekstuurin MOLEMMAT kierratystilat ovat
  `CLAMP_TO_EDGE` (ei `REPEAT`) jotta tekstuuri on "taydellinen" -
  rikkomus tekee tekstuurista maarittelemattoman (spesifikaation mukaan
  musta, kaytannossa ajurikohtaista - esim. hiljainen NEAREST-kaltainen
  rappeutuminen). Pilvitekstuurien leveys (nlon=361/345/290 kaikilla
  kolmella mallilla) EI OLE kahden potenssi, ja koodi asetti silti
  `WRAP_S=REPEAT` (periytyi alkuperaisesta kierratys-tarpeesta joka
  poistui kun hilaindeksi alettiin rajata itse). SEURAUS: taysin oikea,
  Python-simulaatiolla todistettu bilineaarinen shader-kaava (ks. alla)
  EI RIITTANYT korjaamaan nakyvaa "ruudukko"-ongelmaa, koska vika oli
  TEKSTUURIN TILASSA (asetukset), ei laskukaavassa - mikaan maara
  shader-koodin siistimista ei olisi auttanut. KORJAUS: `CLAMP_TO_EDGE`
  molemmille akseleille (poistaa rikkomuksen spesifikaation mukaan
  taysin) + `NEAREST`-suodatus (ei edes NPOT-rajoituksen piirissa,
  poistaa riippuvuuden laitteiston LINEAR-suodatuksesta kokonaan - koko
  interpolointi lasketaan itse shaderissa 4 NEAREST-hausta). YLEISEMPI
  OPETUS: jos custom WebGL-tason data-tekstuuri EI ole kahden potenssi
  kokoinen (yleista datahiloilla, harvoin tasmalleen 256/512/1024),
  tarkista AINA etta kierratys on `CLAMP_TO_EDGE` eika `REPEAT` -talla
  ei ole mitaan tekemista sen kanssa onko laskukaava "oikein", bugi on
  nakymaton koodikatselmoinnissa ja vaatii oikean WebGL-kontekstin
  tarkistaakseen (Python-simulaatio ei riita, tama on GPU/ajuri-
  kohtaista maarittelematonta kayttaytymista). Ks. MUISTIO-pilviluku.md.
- **Simuloi KOKO arvoalue, myos reunat - ei vain "jarkevia" keskipisteita:**
  pilvihilan kartan ja klikkauslipun laskentakaavat nayttivat taysin
  samoilta koodikatselmoinnissa, mutta Python-vertailu PALJASTI etta
  ne kayttivat ERI parametrisointia hilaindeksille (`uv*texSize-0.5`
  vs. JS:n `clamp((lon-lon0)/dlon, 0, nlon-2.0001)`) - nama tasmaavat
  VAIN hilan sisaosassa, erosivat jopa 0,91 (0..1-asteikolla) hilan
  viimeisella rivilla/sarakkeella. Ei huomattu aiemmin koska Suomi/
  Pohjoismaat ovat mukavasti hilan keskiosassa. KORJAUS: kayta samaa
  clamp-kaavaa molemmissa, testaa Python-simulaatiolla LAAJALLA
  pisteotannalla (myos hilan AARIRIVIT/-SARAKKEET), ei vain muutamalla
  kasin valitulla "tyypillisella" pisteella. Ks. MUISTIO-pilviluku.md.
- **Bilineaarisen ja bikubisen (Catmull-Rom) interpoloinnin reunaraja EI
  OLE sama kaava - tarkista erikseen kummallekin:** `texSize-2.0001`-
  reunaraja toimi oikein bilineaariselle (koska p2=rf≈1 osuu lahelle
  viimeista pistetta riittavan tarkasti), mutta SAMA raja antoi bikubi-
  selle Catmull-Romille jopa 0,98 virheen (0..1-asteikolla) viimeisella
  hilarivilla/-sarakkeella. Syy: Catmull-Rom palauttaa tarkan arvon
  VAIN t=0 (p1) tai t=1 (p2) -kohdassa, EI KOSKAAN p0:ssa tai p3:ssa -
  `-2.0001`-raja pakotti perustan (row0) yhden liian pieneksi, jolloin
  viimeista pistetta yritettiin tavoittaa p3:na (ei koskaan tasmaa) sen
  sijaan etta se tavoitettaisiin p1:na. KORJAUS bikubiselle: reunaraja
  `texSize-1` (tasan suurin kelvollinen indeksi), "haamupisteet" (p0/p3
  reunan ulkopuolella) leikataan ERIKSEEN kelvollisiin taulukko-
  indekseihin. ALA OLETA etta toimiva reunakaava siirtyy sellaisenaan
  interpolointimenetelmasta toiseen - testaa PYTHON-SIMULAATIOLLA aina
  uudelleen kun interpoloinnin ASTE (lineaarinen/kuutiollinen) muuttuu.
  Ks. MUISTIO-pilviluku.md.
- **Literaalit takaisinheittomerkit (`` ` ``) JS-kommentissa KESKELLA
  template-literal-merkkijonoa katkaisevat sen ennenaikaisesti:** koko
  WebGL-shaderin lahdekoodi (`CWG_FRAG`) on YKSI iso JS-template-
  literal (backtick-merkkien valissa) - jos SHADERIN OMASSA GLSL-
  kommentissa kaytetaan markdown-tyylista koodimuotoilua (esim.
  `` `texSize-1` ``), JS-tulkki nakee taman TAVALLISENA template-
  literal-lopetusmerkkina ja katkaisee koko merkkijonon siihen - loppu
  shaderista (ja seuraava koodi) tulkitaan vaarin, aiheuttaen
  "Unexpected identifier" tms. -virheen usein KAUKANA todellisesta
  virhekohdasta. Loytyi esprima-jasentimella ENNEN selainta - balance-
  check/jasennys kannattaa AINA ajaa template-literal-raskaan koodin
  (shaderit, pitkat SQL/HTML-merkkijonot) muokkauksen jalkeen, ja jos
  kommenttiin HALUAA koodimuotoilua, kayta jotain muuta merkkia (esim.
  lainausmerkkeja) backtickin sijaan.
- **Neliojuurikayra (`pow(t,0.5)`) aarettomalla derivaatalla nollan
  lahella + 8-bittinen kvantisointi = nakyva bannaus/"portaat":** jos
  jokin arvo esitetaan jatkuvana visuaalisena liukumana TALLENNETUSTA
  8-bittisesta datasta, ala kayta kayraa jonka derivaatta kasvaa
  rajatta jossain kohdassa valia - yksittainen kvantisointiaskel (1/255)
  vahvistuu silloin nakyvaksi hypyksi. Kayta sen sijaan AARELLISEN
  derivaatan kayraa (esim. ease-out-nelio `1-(1-t)^2`, derivaatta
  korkeintaan 2 koko valilla) jos tarvitaan "pieni arvo nakyy jo
  selvasti" -vaikutelma ilman bannausriskia. Todennettu Python-
  simulaatiolla laskemalla kayran derivaatta eri t-arvoilla, ei
  silmamaaraisesti. Ks. MUISTIO-pilviluku.md.
- **MapLibre GL JS:n `MapMouseEvent.preventDefault()` EI estä muita
  `click`-kuuntelijoita - vain kartan SISAISIA oletustoimintoja
  (raahaus/pyoritys/zoomaus):** oletettiin virheellisesti etta
  `e.preventDefault()` kerroskohtaisessa (`map.on('click','layer',fn)`)
  kuuntelijassa estaisi kartan YLEISEN `map.on('click',fn)`-kuuntelijan
  laukeamisen samalla klikkauksella - EI PIDA PAIKKAANSA (vahvistettu
  MapLibren dokumentaatiosta). Molemmat kuuntelijat ovat samassa
  tapahtumalistassa ja suoritetaan rekisterointijarjestyksessa
  riippumatta preventDefault-kutsuista. Jos kerroskohtaisen klikkauksen
  PITAA estaa yleisen kasittelijan toiminta, tee paatos YHDESSA
  paikassa (esim. yleinen kasittelija kutsuu itse
  `map.queryRenderedFeatures()`:ia tarkistaakseen osuiko klikkaus
  tiettyyn tasoon) sen sijaan etta luotat kahden erillisen kuuntelijan
  suoritusjarjestykseen tai preventDefault:iin. Havaittu todellisena
  bugina (kameran klikkaus avasi kortin JA asetti pisteen), ei
  koodikatselmoinnilla. Ks. MUISTIO-pilviluku.md osa 2.

## Versioautomaatio (2026-10)

`.githooks/pre-commit` bumppaa `index.html`:n `APP_VERSION`:in JA `sw.js`:n
`CACHE`-vakion AUTOMAATTISESTI samaan commitiin, aina kun `index.html`,
`i18n.js`, `sw.js`, `manifest.webmanifest` tai `icons/*` (sovelluskuori, sw.js
SHELL; laajennettu 2026-10 - pelkkä sw.js-muutos jätti ennen version
nostamatta, testattu erillisessä kloonissa) on osa committia (paitsi jos kayttaja on JO kasin muuttanut APP_VERSION-rivia
taman commitin diffissa - talloin hook ei tuplaa bumppausta).

**Asennus (KERRAN per paikallinen klooni, ei automaattista oletuksena -
Git ei suorita hookkeja oletuspolun ulkopuolelta ilman tata asetusta):**
```
git config core.hooksPath .githooks
```

**Tekninen toteutus:** POSIX shell -skripti (`#!/bin/sh`), kayttaa
`grep`/`sed`:ia - toimii Git for Windowsin mukana tulevalla `sh.exe`:lla
(MSYS-tyokalut) ilman erillisasennuksia. `.gitattributes` pakottaa
`.githooks/*`-tiedostot LF-rivinvaihtoihin riippumatta paikallisesta
`core.autocrlf`-asetuksesta - CRLF rikkoisi shebang-rivin/sh-tulkinnan.
Testattu OIKEASTI (ei vain koodikatselmoitu) eristetyssa git-klonissa:
index.html-muutos -> versio nousi oikein (v1.45->v1.46, molemmat
tiedostot samassa commitissa); kasin jo muutettu versio -> hook ei
koskenut siihen; tiedosto joka EI ole index.html -> hook ei tehnyt mitaan.
Vahvistettu kaytannossa myos oikeassa merge-commitissa (2026-10): kun
APP_VERSION-rivi oli JO osa yhdistetyn haaran diffia, hook ei tuplannut
bumppausta (jai oikein v1.46:een).

**Ohitus hatatilanteessa:** `git commit --no-verify` (ei suositella
rutiinikaytossa).

## Käyttöliittymän periaatteet (2026-10, infoikkunan uudistus)
- Infoikkunan Nyt-välilehti näyttää AINA nykyhetken, myös pilvisyyden.
  Aikajana ei vaikuta siihen.
- Aikajana ohjaa vain karttaa (pilvet, tuuli). Revontulet ja avaruussää
  ovat aina nykyhetkeä.
- Näkyvyysindeksi ei koskaan yhdistä eri ajankohtien dataa.
- Aikajanan liikuttaminen ei saa siirtää mitään muuta elementtiä.
- Kaikki alivalikot avautuvat vasemmalle riviin. Kolmas taso (alivalikon
  napin asetukset) avautuu alaspäin.
- **Aikavyöhykkeet (2026-10-22, käyttäjän päätös):** KAIKKI kellonajat ja
  päivämäärät näytetään PUHELIMEN aikavyöhykkeellä, myös valitulle pisteelle
  toisella aikavyöhykkeellä (Intl ilman `timeZone`-asetusta, `fmtDate`/
  `fmtClock`/`timeOpts`). Yö määritetään kuitenkin PISTEEN pimeän jakson mukaan:
  Tänä yönä = `darkPeriod` (hetkiä, ei kalenteria), 7 vrk = `weekWindows`
  (aurora-core.js): yö k = pimeä jakso pisteen aurinkokeskipäivien välissä
  (UTC + lon/15 h), kaamoksessa klo 16-08 pisteen aurinkoaikaa; yön nimi =
  illan päivä pisteessä (`day`). ÄLÄ käytä puhelimen kalenteripäivää
  (`getDate()`, `new Date(y,m,d,12)`) yön rajaamiseen. Testit:
  `tests/week.test.mjs` (Kilpisjärvi, Oulu, Tromssa, Reykjavík, Siperia,
  puhelin Helsingissä / New Yorkissa / Tokiossa).

## Suunnitteluperiaatteet (2026-10)
- **Mobiili edellä:** suunnittele ja testaa ensin puhelimen leveydellä
  (360-400 px). Leveällä näytöllä riittää, että asettelu toimii eikä mikään
  ole rikki. ÄLÄ tee tietokonekohtaisia ominaisuuksia ilman erillistä pyyntöä.
- **Näytön suunta:** puhelimella sovellus toimii vain pystyasennossa
  (lukitaan myöhemmin kauppaversiossa). Manifestissa `"orientation":
  "portrait"` (toimii Androidilla kotivalikkoon asennettuna; iPhonen
  selaimessa suuntaa ei voi lukita). Verkkoversion vaakanäkymän ei tarvitse
  olla hiottu, kunhan mikään ei ole rikki. Tabletilla molemmat suunnat
  sallittu.
- **VAIN kauppasovellus (käyttäjän päätös 2026-10-28):** sovellus julkaistaan AINOASTAAN iOS- ja Android-kaupoissa
  (Capacitor). Selainversiota EI tarjota kenellekään; GitHub Pages / esikatselu ovat vain kehitys- ja datakäyttöön.
  Suunnittele ja testaa WebKit (iPhone) ja Android WebView edellä, ei työpöytäselaimia.
- **Tasovalikko alaikkunana (2026-10-28, käyttäjän päätös: puhelimissa valikot alaikkunoina kuten Google Maps /
  Applen Kartat):** YKSI tasomalli `layerModel()` (ryhmät, valinnat, Pro-lukitus, "Ei saatavilla", kuvakeavaimet
  `lmIcon(key)`) + `LM_LINKS()`, josta piirretään HTML-valikko (`renderLayerMenu`). Uusi taso = ryhmä `layerModel`iin + toiminto
  `lmAction`iin. **NATIIVI iOS-TASOVALIKKO POISTETTU 22.11.2026 (päätös 83; `LayerSheetPlugin.swift`, `NATIVE_LM`, `rv-lm-native`,
  `ios-simulaattori.yml`, `APP_DEMO`; `MainViewController` nyt `ios/App/App/MainViewController.swift`). (HISTORIA:) iPhone-sovellus: natiivi alaikkuna
  `ios/App/App/LayerSheetPlugin.swift` (paikallinen lisäosa `LayerSheet`, rekisteröinti `MainViewController`: SceneDelegate +
  Main.storyboard): UISheetPresentationController puolikas/koko näyttö, alas pyyhkäisy sulkee, ruksi, kartan napautus sulkee
  (JS `map.on('click')` -> `nativeLmClose`), ☰ näkyy ruksina (`nativeLmShown`). iOS 26+: järjestelmän Liquid Glass (`.glass`/
  `.glassProminent`), vanhemmat: `systemBackground` ilman lasia. Omat kuvakkeet PNG:nä (`nativeIconPng`: SVG -> canvas 3x,
  yksiväriset template-kuvina, revontulet ja karttapohjat värillisinä, satelliitti Esri-tiilestä CORS:lla, varalla piirros).
  Asetukset / Tietoja ja lähteet / Tietoa tasoista natiivisti "‹ Tasot" -paluulla: sisältö LUETAAN valmiista HTML-näkymistä
  (`nativeSettingsModel`, `nativeAboutModel`, `nativeInfoModel`), toiminnot palaavat samoihin HTML-ohjaimiin (`seg`/`switch`/`lang`).
  Omat paikat (pikapalkin tähti) yhä HTML-alaikkunana. **Android ja verkko:** sama `#layerMenu` alaikkunana (`body.lm-sheet`,
  vain puhelinleveys < 700 px): korkeus `--lm-half` 56 % tai `.full`, kahva `#lmGrip` + näkymien otsikkorivit vetoalueena
  (`lmSheetDrag*`, kynnykset kuten infoikkunalla), alas = sulje, kahvan napautus sulkee. Tabletilla/tietokoneella entinen paneeli.
  **Infoikkuna ja tasovalikko eivät ole auki yhtä aikaa** (`openMenu('layerMenu')` -> `setInfoOpen(false)`, `setInfoOpen(true)` ->
  `closeMenu` + `nativeLmClose`). 2026-10-30: HTML-alaikkuna oletus myös iPhonella, natiivi vain kokeilukytkimellä (ks. "Kelluvat lasi-alaikkunat").
  Testi `screenshots.mjs --states=alaikkuna-toiminta` ((HISTORIA) natiivi-lm, simulaattorivideo:
  `.github/workflows/ios-simulaattori.yml` (`.github/simulaattori.env`-muutos `claude/**`-haaralla tai käsin), käännös `APP_DEMO=1`
  (`data-demo`: sovellus avaa ikkunan ja käy näkymät läpi, plugin-metodi `demo`), iOS 26 + iOS 18 -simulaattorit -> video ja kuvat
  orpohaaraan `simulaattori-kuvat`).
- **Kelluvat lasi-alaikkunat (2026-10-30, käyttäjän päätös):** HTML-alaikkuna `#layerMenu` on oletus KAIKILLA puhelimilla
  (myös iPhone; `lmSheetOn()` aina true; natiivi vertailuikkuna poistettu 22.11.2026, päätös 83). Ulkoasu kuten iOS 26: rako sivuille ja alas `--sheet-x` 10 px
  (+ safe-area-bottom), kaikki kulmat 22 px, koko näytössä yläpuolelle turva-alue + 8 px (`--sheet-max`, pikseleinä
  `sheetMaxH()` mittatikusta `#sheetProbe`; veto `lmSheetDrag*`/`infoDrag*` käyttää sitä). **Infoikkuna `#info` samalla
  tyylillä** (puhelin: samat raot, kulmat, `.full` = `--sheet-max`, ei enää tilapalkin alle). **Lasi:** `--glass-tint`
  #0B1630, `--glass-bg` 84 % + `--glass-blur` blur(14px) saturate(.9) -> väri sama kartasta riippumatta; varalla
  `--glass-bg-solid` 96 %; lasin päällä `--dim` 72 % (kontrasti laskettu: teksti >= 9,8:1, toissijainen 5,3:1 valkoisen
  päällä). Kaavion tausta `--chart-bg` (peittävä, = selitteen reunus). **Kaaviot (2026-10-30):** selitteet kaistan
  nolla-akselin yläpuolella kaistan sisällä (`NIGHT_CHART.labH` 0, `gap` 6, `moonH` 16), piirretään viimeisenä ja
  reunus `--chart-bg` peittää viivat; aika-akseli tasatunteina ilman minuutteja (`nightClockShort`, 12 h "8 pm") ja
  harvennetaan automaattisesti (`every`), testi `lasi-yo-12h`. **Kuu:** palkki tarkoista nousu-/laskuajoista
  (`moonUpSpans`, `n.moon.ev.events` = sama laskenta kuin yön kortissa), ei tasatunteihin; lipussa ei kuuta.
  **i-napit** huomiovärillä `--info-color` (= `--pal-highlight` violetti #A893F2: `.panel-info`, `.lm-info`); PRO-kyltti
  syvemmällä violetilla #7F62E6 (`--pro-violet`), jotta sävyt erottuvat (vaihtoehdot A-D kuvina 2026-10-30).
  Kuvaustilat `lasi-info-puoli/-koko`, `lasi-tasot-puoli/-koko`, `lasi-yo-12h`, `logo-pro`, `logo-tietoja`. Puhelimella
  tarkistettava: nykiikö sumennus karttaa. Ks. MUISTIO-infoikkuna.md "Kelluvat lasi-alaikkunat".
  **IKKUNAUUDISTUS (2026-10-30, päätökset 8 ja 26, KORVAA alla/yllä olevat rako-, kulma- ja ✕-kuvaukset):** koskee
  infoikkunaa, tasovalikkoa (`body.lm-sheet`), kamerakorttia `#cameraCard` ja Kaikki kamerat `#cameraGridSheet` (`.rv-modal`,
  sisältö `.rv-modal-body`). Mitat natiivista iOS 26 -arkista (`simulaattori-kuvat`-haara): **osittain auki** sivuraot
  `--sheet-gap` 9 px, EI alarakoa (bottom 0, alakulmat suorat), yläkulmat `--sheet-r-half` 35 px; **täysi** ei rakoja,
  yläreuna turva-alueen alla (`--sheet-max` = 100 % - safe-top - netbar), yläkulmat `--sheet-r-full` 28 px. Säde kiinteä.
  Geometria yhden muuttujan `--sp` funktio (0 puolikas, 1 `.full`): `--sheet-side`, `--sheet-rad`, `--sheet-trans`; vedon
  aikana `sheetDragHeight()` asettaa `--sp`:n korkeudesta (`sheetProgress`), napsahdus sormen irrotessa `sheetSnapTarget()`,
  `sheetDragDone()`. **Varakeino nykimiseen:** `SHEET.liveWidth = false` (leveys/kulmat vasta napsahduksessa). Kamerakortit
  `bindSheetDrag()`. **Otsikkorivi `.sheet-head`** (`--sheet-head-h` 56 px, kahva `.is-grip-zone` 36 x 5 px 5 px ylhäältä,
  X `.panel-close.sheet-close` 44 px `--sheet-close-inset` 12 px ylä- ja oikeasta reunasta -> keskikohta 34 px; sisältö
  alkaa rivin alta). Tasovalikossa `#lmHead`: näkymien `.panel-head`-otsikot siirretään sinne käynnistyksessä (`data-view`,
  `setLmView` näyttää oikean), X `#lmClose`; infoikkunassa `#infoClose`. Kahvan napautus vaihtaa puolikas/täysi (EI sulje).
  **☰ on pelkkä avausnappi** (ei ruksia, ei siirtymää kulmaan; auki ollessa napautus ei tee mitään). Sulku VAIN X:stä tai
  vetämällä alas (Esc tietokoneella). **Kartan napautus ei sulje tasovalikkoa** (map click ohittaa `layerMenu`, piste
  valitaan; infoikkuna vaihtuu Valittu piste -tilaan kuten ennen); pikanapit ja pitkä painallus eivät sulje sitä;
  `goToPlace` pienentää puolikkaaksi. Kamerakorttien tausta `.rv-modal-backdrop` ei himmennä eikä estä kartan käyttöä
  (`pointer-events:none`). Tietokoneella tasovalikko ja infoikkuna entisillä paikoillaan, kulmat 35 px, X otsikkorivillä.
  Natiivi SwiftUI-tasovalikko ennallaan. Testit `screenshots.mjs --states=ikkuna-{tasot,nyt,yo,viikko,kamera}-{puoli,koko},
  ikkuna-raahaus,ikkuna-karttanapautus,alaikkuna-toiminta` (`sheetGeom`, `checkClose`: X 34 px reunoista, otsikkorivin
  sisällä, ei osu sisältöön). Ks. ARCHITECTURE.md päätökset 8 ja 26.
  **IKKUNAKOHTAINEN LOGIIKKA (2026-10-31, käyttäjän päätös, KORVAA yllä olevan yhteisen puolikas/täysi-logiikan):**
  infoikkuna avautuu täyteen, kahva tai veto alas -> puolikas, puolikkaasta veto alas -> kiinni, veto ylös/kahva -> täysi,
  X kiinni (`infoSnapTarget`, `SHEET.moveMin` 40 px tai nopea veto). Tasovalikko (myös Omat paikat -näkymä) ja Kaikki
  kamerat AINA täysi tai kiinni: veto alas liikuttaa ikkunaa (transform), > 25 % tai nopea -> kiinni (`sheetFullDragCloses`,
  `bindFullSheetDrag`), kahvan napautus ja X sulkevat; `goToPlace` sulkee. Kamerakortti `#cameraCard`: sisällön korkuinen
  (ei vieritystä, `height:auto`), ei kahvaa eikä vetoa, vain X, kartan napautus ei sulje. Kaaviot `#swChart`, yön
  tuntinäkymä `#nightDetail` ja Selitykset `#glossary` siirretään käynnistyksessä INFOIKKUNAN SISÄÄN näkymiksi
  (`#info > .sc`, `infoSubSync`: ylin näkyy, muut `.covered`/`sub-open`): otsikkorivillä `.sc-back` (teksti = alla oleva
  näkymä: "Nyt", "7 vrk" tai kaavion otsikko), otsikko, i ja X; taaksepäin sulkee näkymän, X (`closeInfoAll`) koko
  infoikkunan, `setInfoOpen(false)` sulkee näkymät. Otsikkorivit ovat infoikkunan vetoalueita. **Kamerakortit (2026-10-31):** sama lasi
  (`--glass-bg`/`--glass-blur`/`--glass-border`) kuin muissa ikkunoissa (ennen läpinäkymätön `--panel`) ja avautuvat alhaalta liukuen
  (`.rv-modal-backdrop` piilotetaan `visibility`llä, ei `display:none`; `.rv-modal` translateY -> 0), testi `ikkuna-kamera-lasi`. Testit `ikkuna-kamera`,
  `ikkuna-ruudukko`, `ikkuna-kaavio`, `ikkuna-kosketusveto` (CDP-kosketus), `alaikkuna-toiminta`.
  **NAPPIEN ILME JA HAPTIIKKA (2026-10-31, päätökset 25 ja 27):** tokenit `:root`issa (`--gbtn-fill/-border/-hl/-inset/-shadow`,
  `--qb-hl/-inset`, `--press-scale` .9, `--press-in` .08 s, `--spring` + `--spring-dur` .4 s). X (`.sheet-close::before`) ja
  `.glass-btn` = lasinappi; pikapalkki (`.fab`) ja ☰ = vain hillitty heijastus `--qb-hl`, tausta ennallaan, `.fab.on`-rengas
  ennallaan; alivalikon napit (`.menu-opt`, esim. Kaikki kamerat) samoin. Painallus vain `:active` (pienenee + kirkastuu, jousi takaisin), hover vain `@media (hover:hover)`. Välilehdet:
  liukuva alleviivaus `#tabInd` (`placeTabInd`, ResizeObserver), valittu teksti `--ink`. Kytkimet: yksi `[role=switch]`-tyyli
  (`.sw-track` 51 x 31, `.sw-knob` 27 px valkoinen, venyy `:active`). Haptiikka: `haptic.selection()` kaikille kytkimille
  YHDESTÄ dokumentin click-käsittelijästä (ei kytkin kerrallaan), X `haptic.impact()`, välilehti `selectInfoTab`,
  napsahdus `hapticSnap()` (infoDragEnd, lmSheetDragEnd, bindFullSheetDrag, kahvat); natiivin tasovalikon kytkimet
  `LM_SWITCH_ACTS`. Ei pikapalkkia, pillereitä eikä `#infoLocSeg`:iä. Testit `haptiikka-napit`, `napit-ilme`,
  `napit-kytkimet`, `napit-pilvi`, `napit-sat`.
  **Viimeistely (2026-10-31, OSIN KORVATTU 2026-10-30 ikkunauudistuksella):** molemmat ikkunat AVAUTUVAT TÄYTEEN korkeuteen
  (`setInfoOpen` / `openMenu` lisäävät `.full` puhelimella), veto alas -> puolikas -> kiinni. Kotipalkin turva-alue
  ikkunan SISÄLLÄ (`.is-body`/`.lm-view` padding-bottom).
  **Yläpalkki ilman nimeä:** `header#logoBtn` = pyöreä lasilaatta (`--btn`, sama korkeus kuin ☰), logo 30 px, PRO
  pienenä merkkinä kulmassa (`.pro-chip` absolute); `h1` `display:none` (data-i18n säilyy -> document.title).
  **Logon napautus ei tee mitään (2026-10-31, käyttäjän päätös; ennen avasi Tietoja ja lähteet, `openAboutView()` jää
  kuvaustiloille).** **Kulmat ja ruksi (2026-10-31) muissa ikkunoissa:** kaaviot `#swChart`/`#nightDetail`, Selitykset `#glossary`
  (`.sc-box`), `#proSheet`, `#placeDlg`, `#modelQuick` yhä `--sheet-r` 22 px, ruksi kulman kanssa samankeskinen
  (`.panel-head` kumoaa sisämarginaalin; testit `ruksi-kaavio`, `ruksi-selitys`). **Sääkuvakkeet (2026-10-31, omat piirrokset):**
  `cloudLayerIcon(l, size, cls)`: Pilvet (2026-10-31, käyttäjän mallikuva, KORVASI 30.10. yhden pilven) = kaksi pilveä
  samasta `CLOUD_PATH`:sta: iso takana vasemmalla (scale .8), pieni edessä oikealla (scale .6), ison näkyvä osa omana polkunaan `CLOUD_BACK_PATH` (EI SVG-maskia: iPhonella maski lakkasi toimimasta, 24.12.2026), viivanpaksuus
  jaettu skaalalla; VAIN Pilvet-valinnalle - Pilvet ja sumu -ryhmän otsikko (tasovalikko, Tietoa tasoista) = yksi pilvi `cloudLayerIcon('group')` (käyttäjän päätös 2026-10-31); L/M/H = yksi pilvi + kirjain (2026-10-31: kirjaimen perusviiva y 14,7 -> pystysuunnassa pilven sisäalueen keskellä, mitattu pikseleistä); Sumu (2026-10-31) = viisi tasoa, 1/3/5 lyhyempiä keskellä, 2 ja 4
  leveämpiä ja katkeavat, mittasuhde mallin mukaan (korkeus/leveys ~0,78, viivaväli 3,15); SAMA kuvake tasovalikossa, pikapalkissa ja lipussa
  (`updateFlag`: 16 px, viiva 2; kerrokset lipussa yhtenä pilvenä ilman kirjainta, `cloudRow.dataset.icoKey`). **Kaavion selitteet** näkyvyys/revontulet/pilvisyys kaistan
  nollatason ALAPUOLELLA (`gap` 15 = seliterivi, y = alareuna + 11), kuun selite kaistan sisällä. **Oman sijainnin
  ikoni (2026-10-31, käyttäjän malli):** rengas r 7 + piste + neljä viivaa (`#locateBtn`, sama SVG `?paletti`-näkymässä);
  aktiivinen = sijainti tiedossa ja merkki kartalla -> `#locateBtn.on` (vihreä reunus, piste täysi), muuten piste himmeä.
  Ei seurantatilaa (kartta ei seuraa liikettä) - jos se tehdään, `.on` = seuranta. Kuvaustila `sijainti-ikoni`.
- **NAPPIEN ILME v2 (2026-11-02, päätös 27, KORVAA 31.10. pienenevän painalluksen ja kupolikiillon):** tokenit `:root`issa
  `--gbtn-fill/-rim/-edge/-glow/-shadow`, `--press-scale` 1.33, `--press-in` .13 s + `--press-in-ease`, `--press-out` .5 s +
  `--press-out-ease`, `--press-tint-map` (.78, kartan päällä / linssi) ja `--press-tint` (.92, X ja takaisin), `--press-glint`.
  A) `.fab`, `#menuBtn`, `.menu-opt`: nappi itse on kiekko (tausta = kiilto + sävy + täyttö muuttujista, valoreuna ::before
  maskattuna, svg z 1); B) `.sheet-close`, `.sc-back`, `.lm-back`: 32 px kiekko ::before, valoreuna ::after. Painettu tila `.gb-press`
  (document pointerdown capture lisää, pointerup/cancel/lostpointercapture/blur poistaa; EI :active, ei hoveria), kiilto `--gx/--gy`.
  Linssi `GBTN` (vain `.fab`): `.gb-lens` (canvas + sävy-i) napin sisään ensimmäisellä painalluksella, `gbLensDraw` MapLibren
  `render`-tapahtumassa (ei preserveDrawingBuffer), netto `GBTN.zoom` 1,15 (napin kasvu huomioitu), tyhjä kopio/virhe -> `GBTN.lens=false`.
  Ei muutettu: sijaintikytkin, pillerit, kytkimet, välilehdet. Testi `screenshots.mjs --states=napit-v2` (kasvu, väri, linssi, väli
  naapuriin, pikanapautus, kontrasti).
  **Korjaus 2.11.:** kartan päällä olevien nappien lepoväri `--gbtn-fill-map` = `--panel` (#14203A, peittävä; käyttäjän päätös),
  X/takaisin `--gbtn-fill` ennallaan. Painettu nappi on kasvanut (transform) vielä klikkaushetkellä (iPhone) -> alivalikon rivin
  paikka `layoutRect()` (keskikohta + offsetWidth/Height), EI getBoundingClientRect; testi `screenshots.mjs --states=alivalikko-tasaus`.
- **NAPAUTUSALUEET 44 PX (2026-11-01, päätös 28):** kaikki napautettavat vähintään 44 x 44 px (karttamerkit pois); näkyvä koko
  saa olla pienempi (padding / ::after). Mittaus `tapAudit({scroll})` index.html:n lopussa (osumapisteet elementFromPoint napin
  keskeltä vaaka ja pysty -> mukana ::after ja naapurin peitto; kokonaan toisen ikkunan alla olevat pois), näkymä `?debug=44` tai
  (kytkin `#tap44Switch` poistettu 22.11.2026, päätös 83; vihreä >= 44, punainen alle). `npm run napautus` (screenshots.mjs tila
  `napautus`: kaikki näkymät, puoli/koko, vieritys) -> `<koko>-napautus-tulos.json` + `d44-*.png`; `tests/napautus.test.mjs` lukee
  uusimman tuloksen ja VAROITTAA (ei estä). Poikkeukset `scripts/napautus-poikkeukset.mjs`: tekstilinkit, Oma sijainti -nappi puolikkaan
  infoikkunan reunalla. Toteutus: kahvat `.is-grip-zone` 44 px korkeat, sijaintikytkimen napeilta overflow pois (::after 44 px),
  `.seg button` min-width 44, mallipilleri ::after 46 px, lipun reittiohjeet/tähti 44 px leveät + X:n ja tähden väli 8 px.
  **Takaisin-nappi** `.sc-back` / `.lm-back`: 44 px lasinappi (kuten X, ::before 32 px) absoluuttisesti 12 px vasemmasta ja ylhäältä,
  edellisen näkymän nimi piilotettuna spanina (ruudunlukija); otsikko 64 px:stä vasemmalle tasattuna (`.sc-head` / `.lm-vhead`
  padding), `.sheet-head` yläpadding 12 px -> otsikko nappien kanssa samalla korkeudella; haptiikka samassa käsittelijässä kuin X.
  **Tasovalikko:** kytkinrivit 52 px, ruudukko 56 px (kuvake 20), pillerien väli 8, karttapohja `.lm-pills.thumb` 48 px, linkkirivit
  52 px + `LM_CHEV`, ryhmien väli 12; pikapalkin väli `--btn-gap` 12 px puhelimella.
- **Lasiefekti (iOS 26 Liquid Glass -jäljitelmä) välilehdille HYLÄTTY (2026-10-28):** kokeiltu kolme kierrosta
  (jousiliike + linssi, kiiltävä pinta, taittuva linssi tekstikopioilla) haarassa `claude/lasipilleri`, ei yhdistetty;
  käyttäjä: "muovinen, ei riittävän hyvä". Aito lasi vain natiivilla iOS-säätimellä. Ks. MUISTIO-infoikkuna.md "Lasipilleri".
- **Lopullinen kohde on natiivisovellus** (Android + iPhone, sovelluskaupat);
  verkkoversiota käytetään kotivalikkoon asennettuna. Selaimen osoitepalkkia
  EI huomioida. Värinäpalaute toteutetaan natiivivaiheessa (myös iPhone) -
  verkkoversion nykyistä toteutusta ei kehitetä/testata nyt.
- **Sivu ei saa KOSKAAN zoomautua, vain kartta (2026-10).** Toteutus:
  viewport `maximum-scale=1, user-scalable=no`; `touch-action:manipulation`
  kaikelle käyttöliittymälle (`:where(body > :not(#map), .maplibregl-ctrl,
  .maplibregl-marker, .maplibregl-popup)` - uusi bodyn lapsi saa sen
  automaattisesti; kartta-alueen touch-actioniin EI kosketa, MapLibre
  hoitaa nipistyksen/tuplanapautuksen); iOS:n `gesturestart/change/end`
  -> `preventDefault` skriptin alussa (Safari ohittaa user-scalable=no:n).
  Tekstikentät vähintään 16 px (muuten iPhone zoomaa kenttään). HUOM:
  headless-Chromium ei zoomaa sivua edes ilman estoa -> esto todennetaan
  VAIN oikealla puhelimella; headless todentaa vain, että kartta zoomautuu.
- **Alareunan suojakaista (2026-10-28):** `#edgeGuard` (z 23, korkeus max(20 px, safe-area-bottom + 16 px),
  `touch-action:none`) kartan päällä alareunassa: sovellusten vaihtoele ei enää liikuta karttaa. Alapalkki (26),
  aikajana (25), OSM-maininta (24) ja infoikkuna ovat sen päällä -> niiden napautukset/veto toimivat. Näkyviin
  `?debug`/`?kaista` (`body.edge-guard-show`), testi `screenshots.mjs --states=suojakaista`. Sivureunoille EI kaistaa
  (Androidin takaisin-ele: ks. MUISTIO-testaus.md "Suojakaista") - lisää vain, jos puhelimella todetaan kartan liikkuvan.
- **Lovi / Dynamic Island ja kotipalkki:** huomioi `env(safe-area-inset-*)`
  kaikissa puhelinkoissa (`viewport-fit=cover` on käytössä, joten kartta ja
  kaikki kiinteät elementit ulottuvat muuten loven/kotipalkin alle).

## Yksikkötestit (2026-10-22)
`npm test` (= `node --test "tests/*.test.mjs"`, ei riippuvuuksia): aurora-core.js
(näkyvyys, pimeys, Kp-jaksot, kesäaikasiirtymä, kuu, Bz), hälytysten toiston esto
ja 7 vrk:n yöt. Työnkulku `tests.yml` ajaa ne + `check-i18n` jokaiselle haaran pushille (23.11.: ei enää PR-tapahtumalle erikseen)
ja PR:lle. Uusi laskentafunktio -> aurora-core.js:ään ja testi tests/-kansioon
(index.html:ää ei voi yksikkötestata).

## Testaus ja kuvakaappaukset (2026-10)
`npm run screenshots` (`scripts/screenshots.mjs`, Playwright kehitys-
riippuvuutena - EI julkaisuun) avaa sovelluksen paikallisesti ja tallentaa
kuvat `docs/kuvakaappaukset/<päivämäärä>/` (ei repossa, `.gitignore`):
`<leveys>x<korkeus>-<koko>-<tila>.png`, tilat `kartta`, `saa` (säävalikko),
`info` (infoikkuna), `asetukset`, sekä `yhteenveto-<tila>.png` (kaikki koot
rinnakkain). Valinnat: `--quick` (vähimmäissetti), `--landscape`,
`--sizes=360x640,...`, `--states=kartta,info`, `--lang=en`, `--offline`,
`--no-safe-area`. Ensimmäisellä kerralla omalla koneella: `npm install &&
npx playwright install chromium`.
- **Oletustila** käyttää oikeaa verkkoa; botin data (vain gh-pagesilla)
  haetaan julkaistulta sivulta. **`--offline`** (Claude-ympäristö, ei
  verkkoa): synteettinen data (`scripts/screenshots/offline-fixtures.mjs`),
  pohjakartta = tyhjä tausta + maiden nimet -> vain ASETTELUN tarkistukseen.
- **Lovi ja kotipalkki simuloidaan** CDP:n `Emulation.setSafeAreaInsetsOverride`
  -komennolla (`SIZES[].insets`: oletetut arvot asennettuna sovelluksena,
  pahin tapaus). Service Worker estetään kuvauksessa.

TESTIKOOT (pystynäkymä)
- pieni puhelin: 360 × 640 (pienet Androidit, iPhone SE 375 × 667)
- tavallinen iPhone: 390 × 844
- iso iPhone: 430 × 932
- tavallinen Android: 412 × 915
- tabletti: 820 × 1180
- työpöytä: 1440 × 900

Jokaisen käyttöliittymämuutoksen jälkeen kuvakaappaukset vähintään kokoista
360 × 640 ja 430 × 932 sekä yksi työpöydältä (`--quick`). Muut koot, kun
muutos koskee asettelua laajemmin. Tila `kaynnistys` kuvaa sivun 1,5 s
latauksen alusta (OSM-maininta logon alla). Vaakanäkymä (844 × 390, `--landscape`)
vain tarkistukseksi, ettei mikään ole rikki, kun asettelua muutetaan
merkittävästi.

**Kuvakaappaukset ovat simulaatioita.** Kirjaa jokaisen tehtävän loppuun
(muistioon / loppuraporttiin), mitkä asiat pitää tarkistaa oikealla
puhelimella (kotivalikkoon asennettuna): kosketuseleet (veto, nipistys,
pyyhkäisy), paikannus, kotipalkki ja lovi.
Asetteluhavainnot ja avoimet kysymykset: MUISTIO-testaus.md.

## Kauppajulkaisun tarkistuslista (App Store / Google Play)
Ennen kauppaversion julkaisua TÄYTYY tarkistaa:
- **Kamerat (2026-11-21, päätös 65):** Kuvaussuunta `"view"` (N..NW, `allsky`, `rotating`) näkyy kamerakortissa (`#cameraCardView`, `cam.view.*`), vain tiedetyt; uusi kamera -> kirjaa suunta, jos tiedossa. `cameras.json` `"devOnly": true` = näkyy vain Dev-versiossa (`DEV_BUILD`, `ensureCamerasLoaded`); kauppaversioon kamera, joka toimii, osoittaa pohjoiseen/taivaalle, lisenssi sallii ja on revontulialueella (ei vain Pohjoismaat). Kamerakortin tekijärivi = `operator` (oEmbedin kanavanimi vain jos puuttuu). Dev-versiossa devOnly-kamerat violetteina (`CAM_DOT.devColor`, `camera-dot-dev`).
- **Still-kamerat (2026-10-24, käyttäjän päätös):** kauppaversioon VAIN still-kamerat, joiden
  `data/cameras.json`:in `lupa` on `"public domain"`, `"myönnetty"` tai kaupallisen käytön salliva lisenssi (2026-11-21: `"CC BY 4.0"`, kentät `license`/`licenseUrl` -> maininta kortissa ja Tietoja-ikkunassa, esim. IRF Kiruna). Muut (`"pyydetty"`,
  `"ei pyydetty"`) poistetaan kauppaversion datasta (verkkoversiossa saavat olla).
- `?debug`-, `?griddebug`- ja `?paletti`-testinäkymät poistettu tai piilotettu pysyvästi.
- Kauppaversio = ei `data-dev` (ei `APP_DEV=1`) -> Pro-testikytkin ja kehittäjätyökalut eivät näy (päätös 53; `APP_TEST_BUILD=1` ei enää vaikuta niihin, vain satelliitin suoraan hakuun `SAT_DIRECT`).
- Käyttöehdot ja tietosuojaseloste: luonnokset `docs/luonnokset/` (LUONNOS, ei voimassa,
  ei sovelluksessa näkyvissä) täydennetään ja julkaistaan. YouTube Data API jätetty pois
  (2026-10-24, käyttäjän päätös; vanha kokeilu tagissa `arkisto/youtube-api`). **2026-11-21:** kameroiden lähetystila Data API:lla `scripts/youtube_api.py` (salaisuus `YOUTUBE_API_KEY`; ilman avainta vanha /streams-tapa), ks. MUISTIO-webkamerat.md osa 19. YouTube-kamerat aina ilmaisversiossa, vain virallinen upotus (päätös 76).

## Reunaehdot
- **Avoimen lähdekoodin lisenssit (2026-11-22, 4.15):** `lib/oss-licenses.json` (Tietoja ja lähteet > Avoimen lähdekoodin lisenssit)
  kootaan `node scripts/build-licenses.mjs` -> aja AINA kun riippuvuus (package.json, natiivi SDK) muuttuu; testi `tests/licenses.test.mjs`.
  Lähteen vaatima maininta: `ABOUT_SOURCES` 5. kenttä (i18n-avain), kameralle cameras.json `credit`.
- **JS-virheraportointi (2026-11-22, päätös 84):** `workers/virheet` (`POST /v1/virhe`, vain msg/stack/ver/platform, ei tunnistetta
  eikä sijaintia; julkaistu 22.11. `https://aurora-virheet.pekka-suni.workers.dev`), sovelluksessa `ERR_API` (tyhjä = pois) + `AuroraCore.errSanitize`/`errReportDecide` (3 / istunto, 10 / vrk). `errSanitize`
  ja Workerin `sanitize` = SAMA kaava (testi vertaa). Julkaisu `deploy-virheet.yml`, yhteenveto `virheet-yhteenveto.yml`. Koevirhe: Kehittäjä > Lähetä koevirhe (`errTest`). Uusi lähetettävä
  kenttä -> tietosuojaseloste, KAUPAT-tietosuojalomakkeet.md ja PrivacyInfo.xcprivacy samalla kertaa.
- **Androidin tekstikoko (2026-11-22, 4.18, päätös 75; toimeksiannossa 74):** `MainActivity` `setTextZoom(100)` (järjestelmän tekstikoko ei kasvata tekstiä);
  testi `screenshots.mjs --states=tekstikoko-130,tekstikoko-200`.
- **Kolmannen osapuolen kuvakkeet (2026-10):** Lucide (ISC) / Feather (MIT).
  Lisenssiehto vaatii ilmoituksen "kaikissa kopioissa" -> teksti on
  `index.html`:n alussa kommenttina (kulkee julkaistun sivun mukana) ja
  `THIRD_PARTY_LICENSES.md`:ssä. Uusi ulkopuolinen kuvake -> lisää se
  THIRD_PARTY_LICENSES.md:n taulukkoon (ja uusi lisenssi molempiin).
- EI käyttäjätilejä eikä tietokantaa tässä vaiheessa. Pidetään
  kevyenä.
- EI maksullisia palveluita.
- **API-avaimet (käyttäjän päätös 2026-10-25):** Ei API-avaimia sovelluksen koodissa,
  selaimessa eikä repossa. Palvelinpuolen avaimet sallitaan, kun ne säilytetään GitHubin
  tai Cloudflaren salaisuuksissa ja palvelun ehdot sallivat käytön. Avaimen puuttuminen tai
  vanheneminen näkyy debug-näkymässä ja lokissa, eikä se saa kaataa muuta sovellusta.
- OVATION-data on nowcast (vain nykyhetki) — sitä EI ekstrapoloida
  tulevaisuuteen.
- OVATION-kenttä näytteistetään bilineaarisesti tasaisen Mercator-ruudukon
  ruutujen keskipisteisiin (käyttäjän päätös 2026-10, ks. Revontulet).

## Työtavat
- Älä koske main-haaraan suoraan. Tee muutokset omaan haaraan.
- Pieniä, selkeitä committeja per looginen muutos.
- Jos jokin on epäselvä, jätä se tekemättä ja merkitse
  koodikommentilla — älä arvaa.
- Älä muuta datan hakua (fetch-skriptit, Actions), ellei
  tehtävä sitä nimenomaan vaadi.
- Uusi klooni/työympäristö: aja `git config core.hooksPath .githooks`
  kerran (ks. "Versioautomaatio" yllä) - muuten APP_VERSION/sw.js-bumppaus
  jää taas muistin varaan.
- Pilvi- tai tuulimallin alue (bbox): muuta AINA `scripts/model_areas.py`:ssä,
  ei kummankaan fetch-skriptin sisällä erikseen - muuten pilvi- ja
  tuulitaso voivat erkaantua samalta mallilta (ks. "Mallinvalitsin
  koskee kaikkia tasoja" -tehtävä, 2026-10).
- **Jokaisen tehtävän lopuksi pushaa haara GitHubiin, VAIKKA sitä ei
  yhdistettäisi mainiin.** Syy: pelkkä paikallinen commit on näkymätön
  ja katoamisriskissä (vain yhdellä koneella), eikä käyttäjä voi tarkistaa
  diffiä tai jatkaa työtä toiselta koneelta ennen yhdistämispäätöstä.
  Haarapuut kuten `feature/tuulianimaatio → tuulialue → ennustehorisontti
  → mallit-kaikille-tasoille` (2026-10) olivat pitkään olemassa VAIN
  paikallisesti - huomattiin vasta erikseen kysyttäessä etteivät ne
  olleet GitHubissa lainkaan. `git push -u origin <haara>` heti haaran
  ensimmäisen committin jälkeen (tai viimeistään tehtävän lopuksi),
  riippumatta siitä yhdistetäänkö mainiin samalla kertaa.
- **Yhteistyökäytäntö (sovittu 2026-10):** käyttäjä kirjoittaa suomeksi ja lukee
  vastaukset puhelimelta -> vastaa suomeksi, lyhyesti, tulos ensin. Jokainen
  tehtävä omaan haaraan `origin/main`:ista (`claude/<aihe>`), pienet commitit,
  pushaa aina. PR tehdään ja yhdistetään mainiin VAIN kun käyttäjä pyytää
  ("Tee PR ja yhdistä mainiin") - muuten raportin lopuksi kysytään. PR:n
  yhdistys `merge`-tavalla. Kun käyttäjä kysyy mielipidettä ("Mitä mieltä?",
  "Älä tee vielä, vain vastaa"), VASTAA eikä toteuta. Epäselvät kohdat:
  tee järkevä tulkinta vain jos se on pieni ja kirjaa se muistioon,
  isommissa kysy ennen toteutusta.
- **Kuvakaappaukset käyttäjälle:** lähetä tehtävän tärkeimmät kuvat
  (360 x 640, tarvittaessa 430 x 932) suoraan keskusteluun. Claude-ympäristön
  oma Playwright-testiympäristö (synteettinen data, simuloitu kello
  `page.clock.install`) on vain kehitysaikainen eikä repossa;
  repossa sama `scripts/screenshots.mjs --offline` (tilat mm. `viikko*`,
  `pilvi-nyt`, `bz-saapunut`).
- **Ulkoiset rajapinnat (NOAA, ECMWF, DWD, FMI, YouTube) EIVÄT ole
  tavoitettavissa Claude-ympäristöstä.** Tarkista muoto/CORS/ennustepituus
  väliaikaisella tutkimustyönkululla: `on: push` `claude/**`-haaralle +
  `paths: ['.github/<nimi>.env']` (env-tiedoston muutos käynnistää), EI
  julkaisua eikä schedulea, lokit GitHub MCP:llä (`get_job_logs`). Poista
  työnkulku ja env-tiedosto ennen yhdistämistä (esimerkki: 7 vrk -tutkimus
  2026-10, MUISTIO-infoikkuna.md "7 vrk").
- **Päivitys ei näy sivulla, vaikka se on gh-pagesilla (2026-10-21):** GitHub
  Pages jättää joskus julkaisuajon ("pages build and deployment") kokonaan
  käynnistämättä gh-pages-commitille (todettu: v1.203 oli gh-pagesilla, mutta
  viimeisin julkaisuajo oli edelliselle commitille -> puhelimessa yhä v1.202).
  Tarkista: Actions-ajot haaralla `gh-pages` (MCP `list_workflow_runs`,
  branch gh-pages) - onko viimeisimmän gh-pages-commitin SHA:lle ajo.
  Korjaus: aja `camera-status.yml` käsin (`workflow_dispatch`) - se tekee
  gh-pagesille uuden commitin, joka käynnistää julkaisun. `sync-pages.yml`
  EI auta, jos sisältö on jo sama (ei uutta committia). Korjautuu myös
  itsestään seuraavassa datajulkaisussa.
- **Uusi ajastettu datatyönkulku: aja se käsin (`workflow_dispatch`) heti
  mainiin yhdistämisen jälkeen** - GitHub ei välttämättä käynnistä uuden
  työnkulun ensimmäistä ajastettua ajoa (todettu 2026-10: `ecmwf-7d.yml`:n
  08.25 UTC -ajo jäi tulematta, 7 vrk -välilehti näytti vain yhden yön).
  Tarkista sen jälkeen `gh-pages`:ilta, että tiedostot julkaistiin
  (`git ls-tree origin/gh-pages data/`).
- **Uusi tai muutettu GitHub Actions -työnkulku EI OLE valmis ennen kuin
  se on ajettu ONNISTUNEESTI oikeassa GitHubissa (2026-10, oppi
  tuulidata-HARMONIEn kilpajuoksubugista)** (haaralta: haku + artefakti,
  julkaisu ohitetaan; julkaisu tarkistetaan mainista yhdistämisen jälkeen,
  ks. "Julkaisu VAIN mainista") - YAML-syntaksin/bash-
  skriptin validointi paikallisesti (esprima/`bash -n`/`yaml.safe_load`)
  todistaa VAIN että tiedosto on jäsenneltävissä, EI että sen LOGIIKKA
  (git-kilpajuoksut, matrix-jobien rinnakkaisuus, oikeiden rajapintojen
  todellinen vastaus) toimii oikeasti. Tämän session aiempi "korjaus"
  (lisätty `git pull --rebase` kolmeen pilvidata-*.yml:ään) NÄYTTI
  oikealta koodikatselmoinnissa, mutta kopioi samalla TOISEN, piilevän
  bugin (väärä järjestys: rebase ennen committia/likaisella työhakemistolla)
  olemassa olevista wind-*.yml-työnkuluista - bugi paljastui vasta kun
  käyttäjä AJOI työnkulun oikeasti ja sai virhelokin. Pyydä AINA
  käyttäjää ajamaan `workflow_dispatch` käsin ja liittämään loki ennen
  kuin merkitset CI-muutoksen valmiiksi - älä luota pelkkään "näyttää
  oikealta" -lukemiseen git-skripteissä, joiden virheet (kilpajuoksut,
  ajoitusriippuvuudet) eivät näy paikallisessa syntaksintarkistuksessa.
