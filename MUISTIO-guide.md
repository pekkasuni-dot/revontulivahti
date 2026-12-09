# Aurora Atlas Guide – toteutushuomiot

> **Määrittely on ARCHITECTURE.md §9 (päätökset 108–114, 30.11.2026).** Ne korvaavat päätöksen 107 (ensimmäinen luonnos 30.11.)
> eroavilta osin: ajoaika 30 min – 6 h yhteen suuntaan, aikaikkuna (ilta / yö / koko pimeä aika) lähtöajan sijaan,
> raportti suunnittain enintään 8 paikkaa, esilaskenta horisonttisektorilla ≥ 60° / ≤ 3°, katuvalo vain huomautuksena.
> **EI toteuteta ennen kauppajulkaisua** (päätös 105). Guide tehdään Dev-versioon vasta julkaisun jälkeen.
> Tässä muistiossa vain repon sääntöjen mukaiset toteutushuomiot; ei koodia, ei i18n-avaimia, ei kauppatuotteita vielä.

## Toteutushuomiot (repon nykyiset säännöt)
- **Taso:** `guide` `features.js`:n rekisteriin (ainoa paikka tasojen määrittelylle), oikeus RevenueCatista kuten `pro`
  (oma entitlement, `Features.entitlementFromCustomerInfo`). Guide sisältää Pron -> `isPro()` tosi myös Guidella.
  Tuotetekstit `docs/KAUPAT-pro-tuotteet.md`:hen, Pro-näkymään (päätös 95) Guide-ryhmä. Hinnat aina kaupasta (`priceString`).
- **Pisteytys** `aurora-core.js`:ään puhtaina funktioina testeineen (sama koodi kuin Tänä yönä: `computeNight`, `kpBlockAt`,
  `cloudVisibilityFactor`, `darknessFactor`, kuu); ei kaavoja index.html:ään.
- **Reitityspalvelu:** ei API-avaimia sovellukseen (CLAUDE.md "API-avaimet") -> avaimellinen palvelu Workerin kautta.
- **Navigointi:** nykyinen `openDirections` + `nearestRoad` (lähimmälle tielle).
- **"Sopii bussille"** muuttaa Omien paikkojen tietomuotoa (`rv-places` v1 -> uusi kenttä) -> päätetään erikseen (CLAUDE.md §8:
  tallennusavaimet ja tietomuodot kysytään).
- **Pistetiedosto R2:een:** samaan säilöön kuin datan varajakelu (päätös 106) vai omaan – päätetään toteutuksessa. Versioitu
  avain kuten `kunnat-v<N>` (uusi vuosiaineisto = uusi versio).
- **Lähteet:** `ABOUT_SOURCES` + `about.*` kaikille viidelle kielelle; ODbL-tietokanta pyydettäessä (päätös 114).
- **Uudet tekstit** kaikille viidelle kielelle heti (check-i18n).

## 1. versio Dev-versioon (30.11.2026)
Toteutettu haaraan `feature/guide`; ratkaisut, tulkinnat ja testausohje ARCHITECTURE.md §9.9. Yllä olevista huomioista toteutumatta: `features.js`-taso ja osto, reitityspalvelu, "Sopii bussille", lähteet `ABOUT_SOURCES`iin, versioitu avain (nyt `GUIDE_DATA.version` välimuistiavaimessa).

## Versio 2 (1.12.2026)
Pikapalkin nappi, lähtöpaikan valinta, ajoneuvovalinta pois, tulokset kartalla ja vedettävässä paneelissa, haptiikka. Ratkaisut ARCHITECTURE.md §9.9. Viennistä puuttuu kenttä `sektori_suunta` (sektorin keskisuunta) -> lisättävä Python-skriptiin ja QGIS-vientiin.

## Versio 3 (1.12.2026, päätökset 142–147)
Aluetaso, mallien mediaani ja yksimielisyys, paikan pilvialue, omat paikat kilpailevat, talvitiesuodatus, kokeilukerrokset pilvisektori ja aluekartta.
Ratkaisut ja tulkinnat ARCHITECTURE.md §9.10, jälkitarkistus `docs/raportit/GUIDE-JALKITARKISTUS.md`.
- Jälkitarkistuksen opit: mediaani paransi paikan valintaa selvästi; sektorin ja säteen vaikutusta ei voi mitata ERA5:llä (ruutu 28 × 11 km).
  Seuraavaksi satelliitin pilvimaski tai IL:n asemahavainnot vertailuaineistoksi.
- Open-Meteo ei vastaa Claude-ympäristön jaetusta osoitteesta luotettavasti (vuorokausiraja täynnä) -> haut GitHub Actionsissa, yksi malli jobia kohden.
- Mallien mediaani lataa kaikkien neljän mallin askeleet aikaikkunalle. ICON-EU on suurin (noin 0,5 Mt askelta kohden); latausaika oikealla
  datalla on mittaamatta. Jos se on liian pitkä, vaihtoehdot: ICON-EU pois Guiden mediaanista tai Guidelle oma harvennettu pilvitiedosto.
- `sektori_suunta` on nyt esilaskennan viennissä (haara `feature/kohdepaikat-lappi`), samoin `talvitie`.

