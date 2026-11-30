# Aurora Atlas Guide ja analyysityökalu – SUUNNITELMA

> Päätökset 30.11.2026 (ARCHITECTURE.md päätös 107). **EI toteuteta ennen julkaisua** (jäädytys, päätös 105).
> Tämä on julkaisun jälkeisen listan kohta "yritysten analyysityökalu". Ei koodia, ei i18n-avaimia, ei kauppatuotteita vielä.

## 1. Tilaustaso
- Nimi: **Aurora Atlas Guide**. Pron yläpuolinen taso, joka sisältää kaikki Pron ominaisuudet.
- Hinnat: **14,99 €/kk** ja **kausipassi 79,99 €**.
- Kauppojen tilausryhmissä Pro → Guide määritetään päivitykseksi (automaattinen hyvitys).
- Kohderyhmä: oppaat ja matkailuyritykset. Käyttäjä on tyypillisesti opas puhelimella.
- Toteutusvaiheessa: taso `guide` `features.js`:n rekisteriin (ainoa paikka tasojen määrittelylle), oikeus RevenueCatista
  kuten `pro` (oma entitlement, `Features.entitlementFromCustomerInfo`), tuotetekstit `docs/KAUPAT-pro-tuotteet.md`:hen,
  Pro-näkymään (päätös 95) Guide-ryhmä. Hinnat aina kaupasta (`priceString`), ei kiinteitä euroja sovelluksessa.

## 2. Tarkoitus
Analyysi etsii lähialueen parhaat revontulipaikat ja avaa reitin valittuun kohteeseen.

## 3. Parametrit
| Parametri | Valinnat |
|---|---|
| Ajoaika | enintään 30 min / 1 h / 2 h / 3 h |
| Paikat | omat / esilasketut / molemmat |
| Lähtöaika | nyt tai valittu kellonaika |
| Ajoneuvo | henkilöauto / pikkubussi (bussilla karsitaan pienet tiet tieluokan perusteella) |

## 4. Laskenta
- Pisteytys tehdään **puhelimessa**. Tavoite 10–20 s myös vanhoilla puhelimilla.
- Reitti ja tarkka ajoaika haetaan **vain parhaille kohteille** avoimeen dataan perustuvalla palvelulla
  (esim. OpenRouteService / GraphHopper, myöhemmin oma OSRM). Ei API-avaimia sovellukseen (CLAUDE.md "API-avaimet"):
  avaimellinen palvelu -> Worker välissä.
- Navigointi avataan puhelimen omaan karttasovellukseen (Google Maps / Apple Kartat) – sama `openDirections` kuin nyt,
  lähimmän tien haku (`nearestRoad`) mukana.
- Perilläoloaika = lähtöaika + ajoaika. Pisteytys **saapumishetkelle** ja **tunnin päähän saapumisesta**.

## 5. Pisteytys
- Mahdollisuus % = revontulimahdollisuus × pilvettömyys × pimeys; kuu vähentää hieman. Tekijät **kerrotaan**, ei lasketa yhteen.
- Revontulimahdollisuus Tänä yönä -taulukon **Kp-pohjaisesta** prosentista (`kpBlockAt`/`computeNight`), EI OVATIONista.
- Pilvisyys kokonaispilvisyydestä (päätös 3, 24.10.2026).
- Ajoaika ei vaikuta prosenttiin.
- Luokat ja värit samat kuin muualla (päätös 34): Heikko 0–14 %, Kohtalainen 15–39 %, Hyvä ≥ 40 %.
- Laskenta `aurora-core.js`:ään puhtaina funktioina testeineen (sama koodi kuin Tänä yönä), ei kaavoja index.html:ään.

## 6. Raportti
- Kohteittain: ajoaika, perilläoloaika, mahdollisuus % saapuessa ja tunnin päästä, suuntanuoli ja pysäköintitieto.
- Käyttäjä valitsee järjestyksen (oletus: paras mahdollisuus).
- Ei kehotuksia lähteä – päätös jää oppaalle.
- Kaikki kohteet Heikkoja -> "Ei hyviä tuloksia", parhaat kohteet silti alla pienemmin. Ei vihjeitä myöhemmistä ajoista
  eikä laajemmasta säteestä.

## 7. Pysäköinti
- "Pysäköinti" (OSM-parkkipaikat, levähdysalueet, venevalkamat; Väylävirasto / Fintraffic) tai
  "Ei tietoa pysäköinnistä – tarkista".
- Auraamista ei luvata koskaan.
- Omiin paikkoihin käyttäjä voi merkitä "Sopii bussille". Oppaan merkintä ohittaa datan
  (vaatii Omat paikat -tietomallin laajennuksen `rv-places` v1 -> uusi kenttä; tietomuodon muutos kysytään erikseen, CLAUDE.md §8).

## 8. Kohdepaikkojen esilaskenta
- Lasketaan etukäteen (ei puhelimessa). Tulos kevyt pistetiedosto sovellukseen, päivitys noin kerran vuodessa.
- Menetelmä kokeillaan ensin **QGISissä Rovaniemen ympäristössä**; toimiva ketju muutetaan toistettavaksi skriptiksi.
- Ehdokaspisteet avoimien alueiden (hakkuuaukiot, järvet, joet, pellot) **eteläreunoille** tien läheisyyteen.
- Hyväksyntä **horisonttikulmasta pohjoisen sektorilla** (pintamalli = korkeusmalli + latvuskorkeus), ei pinta-alasta.
  Pienet aukeat ja pohjoisreunan pisteet karsiutuvat näin automaattisesti.
- Valosaaste: VIIRS-yövalokuva taajamien kajolle ja Digiroadin valaistut tieosuudet katuvaloille.
- Aineistot (Suomi): MML korkeusmalli ja maastotietokanta, latvuskorkeusmalli, Digiroad, OSM, VIIRS.
  Lisenssit ja maininnat tarkistetaan ennen käyttöä (`ABOUT_SOURCES`).
- Aluejärjestys: 1) Suomi ja Pohjois-Ruotsi, 2) Norja.

## 9. Avoinna
- [ ] Horisonttisektori ja kulmaraja (alustavasti luode–koillinen, ≤ 5–8°)
- [ ] Etäisyysraja valaistuun tiehen (testivyöhykkeet 100 / 200 / 300 / 500 m)
- [ ] Reitityspalvelun valinta
- [ ] Ruotsin ja Norjan valaistustietojen saatavuus
