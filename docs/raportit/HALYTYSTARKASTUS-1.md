# Hälytystarkastus 1: revontulihälytysten riippumaton tarkastus

Päivätty 1.12.2026. Tarkastettu `main` (commit `24f160e`). Koodia, ajastuksia tai palvelimen asetuksia ei muutettu (päätös 105).

**Aineisto**

- Koodi: `alerts/fcm-alerts.js`, `alerts/fcm.js`, `alerts/cloud-models.js`, `scripts/alert-fcm.mjs`, `alert-texts.js`, `aurora-core.js` (hälytysosat), `.github/workflows/alert-fcm.yml`, `workers/ajastin/src/schedule.js`, `index.html` (`alertsSync`, `alertsWanted`, `proStateChanged`), `AlertMessagingService.java`.
- Päätökset: ARCHITECTURE.md 29, 51, 52, 56, 57, 74, 97, 105.
- **Hälytysajon omat lokit** haarasta `halytys-fcm-tila`: 613 ajoa, 17.11.–1.12.2026 (15 yötä, Kp enintään 5). Kaikki tämän raportin luvut "lokista" ovat näistä.
- Kolme simulaatiota oikealla koodilla (`evaluateCells`) synteettisellä datalla.

**Mitä ei saatu:** NOAA:n, OMNIWebin ja GFZ:n arkistot eivät ole tavoitettavissa tästä ympäristöstä (välityspalvelin 403, DNS-virhe). Vuoden 2024 myrsky-yöt on siksi arvioitu päättelemällä, ei laskemalla (kohta 5).

---

## 1. Yhteenveto

Toimitusketju (ajastus, tila, FCM, tietosuoja) on huolellisesti tehty ja toimii: ajot lähtivät 15 vuorokauden ajan tasan 30 minuutin välein, data oli lähes aina tuoretta, eikä palvelin tiedä käyttäjiä. **Nyt-hälytys** on perusteltu ja toimii Lapissa tarkoitukseensa. **Bz-hälytys ei nykyisillä rajoilla toimi tarkoitukseensa.** Se tuottaa 72 % kaikista hälytyksistä, sen Herkkä- ja Normaali-luokat eivät lokin mukaan ennusta revontulten voimistumista, ja "Varma"-luokka laukeaa ehdolla, joka on voimassa 9 % kaikista ajoista. Etelä-Suomessa lähes kaikki hälytykset ovat Bz-hälytyksiä hiljaisina öinä (Kp alle 2), ja raportti näyttää niissä mahdollisuudeksi 3–8 %. Oletusasetuksella (Herkkä) käyttäjä saa aktiivisena yönä tyypillisesti 2–6 ja pahimmillaan 11 samansanaista ilmoitusta. Lisäksi löytyi yksi logiikkavirhe, joka jättää Bz-hälytyksen kokonaan tulematta osana iltoja (K1). Järjestelmää ei ole verrattu todellisiin havaintoihin, joten osumatarkkuudesta ei ole tietoa suuntaan eikä toiseen.

---

## 2. Lokin keskeiset luvut (17.11.–1.12.2026)

| Asia | Luku |
|---|---|
| Hälytyksiä (ruutu × lähetys) | Bz 12 649, Nyt 4 889 |
| Bz-ehto voimassa ajoista | Herkkä 39 %, Normaali 20 %, Varma 9 % (613 ajoa) |
| Bz-hälytyksen raportin Mahdollisuus-% | alle 8 %: 48 %, 8–11 %: 29 %, 12–24 %: 23 %, yli 25 %: 0,6 %, yli 40 %: ei yhtään |
| "Varma"-luokan Bz-hälytykset (4 584) | Mahdollisuus alle 12 %: 64 % |
| Herkkä-käyttäjän ilmoitukset yössä (ruutu-yöt, joissa vähintään yksi) | mediaani 2, 75 %: 4, 90 %: 6, suurin 11 |
| Normaali / Varma -käyttäjä | mediaani 2 / 1, suurin 7 / 4 |
| Peräkkäisten ilmoitusten väli enintään 60 min (Herkkä) | 27 % väleistä; 3 ilmoitusta 90 minuutissa 127 kertaa |
| Leveys 58–62° N | Bz 2 009, Nyt 50 |
| Etelän (alle 62° N) hälytykset | 2 059 kpl 13 yönä 15:stä; Kp alle 2: 61 %; Mahdollisuus alle 8 %: 77 %; "Varma"-luokkaa 892 |
| Ajoväli | mediaani 30,0 min, 90 %: 30,1 min |
| Katkot | 28.11. klo 13.35–23.35 UTC ei yhtään ajoa (10 h, pimeää koko ajan) |
| Datavirheet | Bz-haku epäonnistui 1 ajossa, mallit vanhoja 6 ajossa 613:sta |

Esimerkkejä käyttäjän näkökulmasta (kellonajat UTC, b = Bz, n = Nyt, toinen kirjain luokka, luku = Mahdollisuus-%):

- Kilpisjärvi yö 17.–18.11.: `14.35 bh 5`, `15.05 bv 7`, `17.35 nh 21`, `18.05 nn 26`, `20.05 nn 25`, `21.35 bv 18`, `23.35 nh 13`, `01.35 bn 11`, `02.05 bv 12`, `04.05 bn 9` – kymmenen ilmoitusta.
- Kilpisjärvi 19.11.: `15.05 bh`, `15.35 bn`, `16.05 bv` – kolme ilmoitusta tunnissa.
- Helsinki: `19.11. 22.35 bh 3`, `20.11. 22.05 bh 3`, `26.11. 21.05 bv 6` (Varma), `27.11. 00.05 bn 6`. Kp oli näinä öinä enintään 3,3.

**Ennustaako Bz-hälytys?** Neljästä seurantaruudusta (Oulu, Rovaniemi, Kilpisjärvi, Utsjoki) OVATION 60 min hälytyksen jälkeen verrattuna hälytyshetkeen:

| | n | nousi ≥ 3 %-yks. | laski ≥ 3 %-yks. |
|---|---|---|---|
| Kaikki pimeät ajot (vertailu) | 1 640 | 20 % | 25 % |
| Bz Herkkä | 24 | 38 % | 33 % |
| Bz Normaali | 27 | 19 % | 41 % |
| Bz Varma | 15 | 67 % | 27 % |

Otos on pieni ja mittari on OVATION, ei havainto. Suunta on silti selvä: vain Varma-raja (−3,5 nT) erottuu taustasta. Koko alueen suurin OVATION-arvo käyttäytyy samoin (Bz alle −3,5 nT: +1,5 %-yks. tunnissa; −3,5…−1 nT: ei muutosta).

---

## 3. Löydökset

### VAKAVA

**V1. Bz-hälytys on liian herkkä eikä ennusta; se hallitsee hälytysvirtaa ja luokkien nimet lupaavat liikaa.**
`aurora-core.js:1095–1096` (`ALERT_SENS.bz` −1,0 / −2,2 / −3,5 nT), `alerts/fcm-alerts.js:57` (`ovationMin: 5`), `:279–316`.

- Bz:n jakauma on likimain symmetrinen nollan ympärillä ja hajonta muutaman nT:n luokkaa. Raja −1,0 nT on siksi voimassa noin 40 % ajasta (lokissa 39 %), −3,5 nT 9 %. Ehto ei erottele revontuliöitä tavallisista.
- Pelkkä Bz ilman nopeutta on heikko mittari. Energiansiirtoa kuvaa v × Bs (Burton ym. 1975) tai Newellin kytkentäfunktio v^(4/3) · Bt^(2/3) · sin^(8/3)(θ/2) (Newell ym. 2007). −1 nT nopeudella 350 km/s on 0,35 mV/m, eli alle sen tason (noin 0,5 mV/m), josta Burton ym. laskevat rengasvirran alkavan kasvaa.
- OVATION Prime käyttää syötteenään samaa L1-aurinkotuulta ja samaa kytkentäfunktiota (Newell ym. 2009, 2014). Bz-ehto ei siis tuo uutta tietoa OVATIONin rinnalle, vain saman tiedon karkeampana. Ainoa mahdollinen etu on aikaisuus, eikä loki osoita sitä Herkkä- ja Normaali-rajoilla (taulukko kohdassa 2).
- Käytännössä Bz-hälytys on nyt "OVATION ≥ 5 % + riittävän selkeää + Bz kävi hetken etelässä". Lapissa tämä täyttyy lähes joka selkeänä yönä useita kertoja (Bz-siirtymiä 1–7 yössä).
- **Luokan nimi "Varma" ja liukusäätimen pääteteksti "Vain selvät" (`i18n.js:231, 233`) eivät pidä Bz-hälytyksessä paikkaansa:** 64 % Varma-luokan Bz-hälytyksistä lähti, kun raportin Mahdollisuus oli alle 12 %, eli alle Nyt-hälytyksen Herkkä-rajan. Helsinkiin lähti Varma-hälytys Kp:llä 0,7.
- Oletusluokka on Herkkä (`ALERT_SENS.def`), joten jokainen uusi Pro-tilaaja saa tämän virran.

Ehdotus (1.1, ei vaadi sovelluspäivitystä, koska rajat ovat palvelimella): (a) nosta Bz-hälytyksen herkin raja vähintään nykyiselle Varma-tasolle tai siirry suoraan v × Bs -lukuun (päätös 97); (b) tee OVATION-vähimmäisarvosta luokkakohtainen (esim. 5 / 10 / 20 %) tai vaadi, että raportin Mahdollisuus on vähintään puolet luokan Nyt-rajasta. Päätös 57 hylkäsi luokkakohtaiset rajat sillä perusteella, että liukukytkin säätää vain Bz-voimakkuutta; lokin valossa juuri se on vika. (c) Harkitse, pitäisikö Bz-hälytyksen olla oletuksena Normaali tai kokonaan valinnainen.

Jos 1.0 julkaistaan nykyisillä rajoilla, ensimmäiset maksavat käyttäjät saavat Lapissa useita ilmoituksia lähes joka selkeänä yönä ja etelässä hälytyksiä, joiden jälkeen taivaalla ei näy mitään. Rajat ovat palvelimen vakioita, joten korjaus ei vaadi kauppatarkastusta. Päätös siitä, onko tämä päätöksen 105 tarkoittama "hälytysketjun vika", kuuluu Pekalle.

### KORJATTAVA 1.1:ssä

**K1. Bz-tila jää päivän yli: illan Bz-hälytys jää tulematta, jos Bz oli etelässä jo aamulla.**
`alerts/fcm-alerts.js:236` (`if(!night){ …; continue; }`) ja `:279–284`.
Bz-tila (`s.coming[l].on`) päivittyy vain, kun ruudulla on yö (klo 15–07 paikallista). Päivällä silmukka hyppää yli, joten illan ensimmäinen ajo vertaa aamun viimeiseen tilaan. Jos Bz oli etelässä aamulla ja on etelässä illalla, siirtymää ei synny, eikä Bz-hälytystä lähde koko iltana ennen kuin Bz käy välillä pohjoisessa ajohetkellä. Simuloitu: aamulla −4 nT, päivällä +3 nT (ei kirjaudu), illalla −4…−6 nT klo 14–18 UTC → ei yhtään Bz-hälytystä. Koska Herkkä-ehto on voimassa 39 % ajoista, tämä osuu arviolta joka viidenteen tai kuudenteen iltaan; pitkässä myrskyssä (Bz etelässä vuorokauden) varmasti.
Korjaus: päivitä `s.coming` ennen `continue`-riviä myös päivällä, tai nollaa `on = false` yön vaihtuessa (`s.night` muuttuu).

**K2. Tiheysraja ei rajoita ilmoitusten määrää: voimistuminen ja Nyt/Bz-vuorottelu tuottavat ilmoitusketjuja.**
`alerts/fcm-alerts.js:123–129` (`levelQuiet`), `:264`, `:288`.
Sama tai tiukempi luokka estää 2 h, mutta löysemmän jälkeen tiukempi saa lähteä heti. Seuraus: h → n → v puolen tunnin välein (simuloitu ja lokissa 127 kertaa), ja yön mittaan Nyt- ja Bz-hälytykset vuorottelevat. Ilmoitusteksti on joka kerta sama (`alert-texts.js`), joten käyttäjä ei näe, että kyse on voimistumisesta. Yökohtaista kattoa ei ole. Työnkulun README-teksti "kerran yössä per tyyppi per ruutu" (`alert-fcm.yml:141`) ja tiedoston alkukommentti "Ei lähde, jos now on jo lähtenyt samana yönä" (`fcm-alerts.js:11`) eivät vastaa koodia.
Korjaus: vähintään 60 min väli kaikkien luokkien kesken; voimistumisilmoitus vain, jos luokka nousee kaksi porrasta tai Mahdollisuus kaksinkertaistuu; yökatto (esim. 3–4 / ruutu / käyttäjäluokka). Voimistumiselle oma teksti.

**K3. Ilmoituksen elinaika 3 tuntia: "nyt"-ilmoitus voi saapua tunteja myöhässä.**
`alerts/fcm.js:65` (`ttlSec = 3 * 3600`, sama `apns-expiration`).
Jos puhelin on lentotilassa tai ilman verkkoa, FCM ja APNs toimittavat ilmoituksen jopa 3 h myöhemmin. OVATION muuttuu tunnissa merkittävästi (lokissa 44 % tapauksista vähintään 3 %-yks.). Korjaus: 45–60 min.

**K4. Hälytysajon pysähtymistä ei valvota.**
`alert-fcm.yml` (vahti-vaihe `:167–173` toimii vain, kun ajo käynnistyy).
28.11. ei ajettu 10 tuntiin keskellä yötä (GitHub-tilin liputus). Mikään ei hälyttänyt. Cloudflare-ajastin ja GitHubin varajastus ovat molemmat GitHubin varassa. Korjaus: riippumaton valvonta (esim. ajastin-Worker tarkistaa tilahaaran viimeisimmän commitin iän pimeällä ja lähettää ylläpitäjälle ilmoituksen), sama malli kuin `r2-valvonta.yml`, mutta GitHubin ulkopuolella.

**K5. Hälytykset jatkuvat Pron päätyttyä, kunnes sovellus avataan.**
`index.html:9550–9553` (`alertsWanted`), `:5955`; `AlertMessagingService.java` ei tarkista oikeutta.
Aiheiden peruminen tapahtuu vain sovelluksessa. Jos käyttäjä ei avaa sovellusta tilauksen päätyttyä, ilmoitukset jatkuvat rajatta. Korjaus: tallenna laitteeseen oikeuden päättymisaika (Preferences / App Group) ja jätä ilmoitus näyttämättä sen jälkeen (Android: palvelussa; iOS: ilmoituslaajennus ei voi estää näyttöä ilman Applen suodatuslupaa, joten iOS:llä vähintään otsikkoon tieto tai hyväksytty rajoite). Käänteinen virhe (uusiutuva tilaus putoaa hetkeksi) on jo listalla (Julkaisutarkastus 3 V5).

**K6. Nyt-hälytys voi lähteä yhden mallin varassa ja pilvisenä.**
`alerts/fcm-alerts.js:64–73` (`needModels`, `majority`), `:262`.
Kun vain yksi malli on saatavilla, yksi riittää (lokissa 169 hälytystä). Bz-sääntö vaatii vähintään kaksi mallia (`CLOUD_MIN_MODELS`). Lisäksi 256 Nyt-hälytystä lähti, kun raportin pilvisyysmediaani oli 60–80 %, koska ehto on "puolet malleista" ja ruudun pilvisyys on selkeimmän neljänneksen arvo. Bz-sääntö muutettiin tästä syystä mediaaniksi (päätös 74), Nyt jäi. Korjaus: vähintään kaksi mallia myös Nyt-ehtoon; harkitse samaa mediaanisääntöä.

### HUOMIO

**H1. OVATIONin horisonttitermi katsoo vain pohjoiseen.** `aurora-core.js:658–665`. Arvo on max(ruutu, 0,6 × 3° pohjoisempi ruutu). Revontuli 110 km:n korkeudessa näkyy 10° korkeudella noin 500 km:n päähän (noin 4,5°), joten termi on suuruusluokaltaan oikea mutta varovainen. Isossa myrskyssä ovaali siirtyy Lapin eteläpuolelle; silloin Pohjois-Lapissa revontulet näkyvät etelätaivaalla, mutta ruudun oma arvo voi pudota. Case ym. (2016) osoittivat havaintoraporteista, että revontulia nähdään OVATIONin rajaa etelämpänä; Etelä-Suomen myrskyhälytykset voivat siksi myöhästyä. Päätöksen 97 "400 km:n säde" korjaisi molemmat, jos sitä käytetään myös Nyt-ehdossa.

**H2. Yöikkuna 15–07 paikallista leikkaa kaamoksen pimeät tunnit.** `aurora-core.js:1190`. Utsjoella 21.12. on pimeää (aurinko alle −6°) klo 14.20–10.00 paikallista; hälytyksiä ei lähde klo 07–10 eikä 14.20–15. Tietoinen rajaus, mutta ei kerrota käyttäjälle.

**H3. Kuuta ei huomioida.** Täysikuu heikentää himmeiden revontulten näkyvyyttä; merkitys on suurin juuri Herkkä-rajalla (12 %). Sovellus laskee kuun jo (`moonPos`). Ei välttämätön, mutta halpa lisä raporttiin.

**H4. OVATIONin tuoreusraja 60 min on löysä.** `aurora-core.js:649`. NOAA päivittää noin 5 min välein; Bz:n raja on 15 min. Jumittunut 50 min vanha OVATION kelpaa Nyt-hälytykseen. 20–30 min olisi johdonmukaisempi.

**H5. Bz-hälytys 2–8 %:n mahdollisuudella on ristiriidassa oman raporttinsa kanssa.** Ilmoitus sanoo "Revontulia voi näkyä alueellasi pian", raportti näyttää "Mahdollisuus 3 %". Teksti itsessään on varovainen ("voi näkyä") eikä lupaa liikaa millään viidestä kielestä; ongelma on, milloin se lähetetään (V1).

**H6. Bz-hälytys estää pian seuraavan Nyt-hälytyksen.** Simuloitu: Bz Varma klo 18.35 (8 %), OVATION nousee 50 %:iin klo 20.05 → Nyt-hälytys lähtee vasta 20.35. Hyväksyttävä, kun Bz-hälytys on luotettava; nykyrajoilla heikko ennakkohälytys syö vahvan.

**H7. Lähetysvirhe hukkaa hälytyksen.** `scripts/alert-fcm.mjs:58–63`. Tila tallennetaan ennen lähetystä (ei tuplia), joten epäonnistunut lähetys ei uusiudu 2 tuntiin. Ajo menee punaiseksi. Tietoinen valinta ja oikea suunta; kirjaan vain, että se on olemassa.

**H8. "Arvioitu aika" on kiinteä +30…+60 min.** `fcm-alerts.js:57, 313`. Todellinen viive L1:stä Maahan on 1,5 milj. km / nopeus: 400 km/s → 62 min, 600 → 42 min, 800 → 31 min. Nopeus on jo saatavilla samasta NOAA-tiedostoperheestä, mutta hälytysajo ei hae sitä (`SW_FIELDS.wind` on vain sovelluksessa).

**H9. Geomagneettinen leveys.** `aurora-core.js:100–106` on dipolimalli (Helsinki 57,7°, Rovaniemi 63,6°). Hälytysehdot eivät käytä sitä (vain OVATIONin omaa hilaa), joten sillä ei ole vaikutusta hälytyksiin.

**H10. Dokumentaation ristiriidat.** ARCHITECTURE.md §1 "Nimet" kertoo vanhat nimet (Aurora Weather); `fcm.js:7` sanoo "EI hälytyslogiikkaa … vaihe 2"; `TEST_TEXT` on vain kolmella kielellä (ei käytössä).

---

## 4. Ketju kohta kohdalta

**Tieteellinen perusta.** Nyt-ehto = OVATION × pilvien läpäisy × pimeys on järkevä tulomalli. OVATION Prime antaa näkyvän revontulen todennäköisyyden suoraan pään yläpuolella ja on validoitu kohtalaiseksi (Machol ym. 2012: käyttökelpoinen kohtalaisella ja voimakkaalla aktiivisuudella, heikolla aktiivisuudella huonompi). Se on tilastollinen keskiarvomalli: se ei ennusta alimyrskyn alkuhetkeä eikä yksittäistä purkausta, vaan tasaisen tason. Siksi 12 %:n raja Lapissa tarkoittaa käytännössä "ovaali on kohdalla ja on selkeää", mikä on rehellinen Herkkä-taso. 25 ja 40 % ovat perusteltuja portaita; 40 % ei lokissa täyttynyt kertaakaan Kp:llä alle 5, eli Varma-Nyt on aidosti harvinainen. Kp ei ole ehtona, mikä on oikein (3 tunnin indeksi, jälkijunassa). Tiheydellä ei ole itsenäistä roolia kytkennässä, joten sen puuttuminen ei ole puute. Pilvien läpäisytaulukko (`CLOUD_TRANSMIT`) on kalibroimaton lähtöarvo, kuten koodi itse sanoo; kokonaispilvisyys sisältää ohuet yläpilvet, joiden läpi revontulet näkyvät, joten sääntö on tältä osin varovainen, ja ruudun 25. persentiili taas optimistinen. Nämä kumoavat toisiaan tuntemattomassa määrin.

**Ajoitus.** OVATION on jo 30–90 min ennuste (L1-mittauksesta). Nyt-hälytys lähtee enintään 30 min ajovälin + noin 1–3 min laskennan ja lähetyksen jälkeen, eli käytännössä ennen ennustettua hetkeä tai sen aikana. Bz-hälytys: 15 min etelässä + 0–30 min seuraavaan ajoon = 15–45 min kääntymisestä L1:ssä; aurinkotuuli on Maassa 30–60 min kääntymisestä, ja alimyrskyn kasvuvaihe kestää tyypillisesti 30–60 min lisää (McPherron 1970; Bargatze ym. 1985: vaste noin 20 ja 60 min viiveillä). Hälytys ehtii siis yleensä ennen purkausta; nopeassa myrskyssä (800 km/s) se saapuu suunnilleen samaan aikaan kuin aurinkotuuli. 30 min ajoväli on Bz-hälytyksen suurin viive, ja lyhyt (alle 30 min) eteläjakso voi jäädä ajojen väliin kokonaan. Lähetysnopeus 25 viestiä/s: pahin tapaus noin 2 min, ei merkitystä.

**Väärät ja ohitetut.** Väärät: V1, K2, K6. Ohitetut: K1, K4, H1, H2, sekä lyhyet eteläjaksot ajojen välissä. Etelä-Suomi: lokijaksolla hälytykset olivat lähes pelkkiä Bz-hälytyksiä hiljaisina öinä; aito myrsky-yö ei osunut jaksolle, joten etelän osumia ei voitu arvioida.

**Toimintavarmuus.** NOAA ei vastaa: puuttuva tai vanha OVATION estää molemmat tyypit, puuttuva Bz jättää Bz-tilan ennalleen (ei vääriä siirtymiä); ajo menee punaiseksi vain, jos OVATION tai kaikki mallit puuttuvat. GitHub ei vastaa: ei ajoja, ei valvontaa (K4). Pages ei vastaa: mallit puuttuvat → ei hälytyksiä; hälytysajo ei käytä R2-varajakelua (`cloud-models.js:12` kiinteä Pages-osoite), vaikka sovellus käyttää (päätös 106). Päällekkäiset ajot: concurrency-ryhmä, ajastin ohittaa keskeneräisen, tilan push `--force-with-lease`; kunnossa. FCM: uudelleenyritykset 429/5xx, epäonnistuneet lokiin; kunnossa. Tilan push epäonnistuu → ei lähetystä; kunnossa.

**Käyttäjän näkökulma.** Tekstit ovat viidellä kielellä yhdenmukaiset ja varovaiset. Ongelmat: määrä (K2), sama teksti kaikille luokille ja voimistumisille, luokkanimi Varma (V1), ristiriita raportin kanssa (H5).

**Tietosuoja.** Väite pitää: hälytyspalvelin ei saa tunnuksia, paikkoja eikä koordinaatteja; lokeissa ja julkisessa tilahaarassa on vain ruututunnisteita. Google näkee asennuksen FCM-tunnuksen ja sen tilaamat aiheet (ruutu noin 55 × 45 km, kieli, herkkyys); tämä on kerrottu tietosuojaselosteessa (rivit 34–35). Usean oman paikan aiheyhdistelmä on Googlelle tarkempi tieto kuin yksi ruutu; ei vaadi toimia, mutta on hyvä tiedostaa. Paikkojen nimet lisätään laitteessa. Ei huomautettavaa.

---

## 5. Menneet revontuliyöt

Arkistodataa ei saatu (ks. alku), joten seuraava on päättelyä koodista ja auringon korkeudesta (laskettu `sunAltitude`-funktiolla), ei laskentaa aurinkotuulidatalla. OVATIONin arkistoituja hiloja ei olisi saatu NOAA:ltakaan valmiina, joten Nyt-ehtoa ei voi toistaa tarkasti edes verkon kanssa.

- **10.–11.5.2024 (Kp 9):** Rovaniemellä ja Utsjoella aurinko ei laskenut alle −6°, joten hälytyksiä ei olisi lähtenyt lainkaan (oikein: taivas oli liian valoisa). Oulussa pimeää klo 21.05–23.20 UTC, aurinko alimmillaan −7,1° → pimeyskerroin enintään 0,18, joten Nyt-raja 12 % olisi vaatinut OVATION-arvon noin 70 %. Helsingissä pimeää klo 19.45–00.45 UTC (alimmillaan −11,9°) → Nyt-hälytys olisi lähtenyt selkeissä ruuduissa lähes varmasti, mahdollisesti vasta lähempänä keskiyötä pimeyskertoimen takia. Tuona yönä revontulia nähtiin Etelä-Suomessa jo hämärässä; järjestelmä olisi siis ollut myöhässä tai Oulun korkeudella hiljaa. Pimeyskertoimen lineaarinen ramppi −6…−12° on kirkkaalle myrskylle liian tiukka.
- **10.–11.10.2024 (Kp 8):** pimeää koko Suomessa noin klo 16–04 UTC. Nyt-hälytys olisi lähtenyt selkeissä ruuduissa Varma-luokalla ja toistunut 2 h välein läpi yön (5–6 ilmoitusta), lisäksi Bz-siirtymät. K1 olisi voinut estää illan Bz-hälytyksen, jos Bz oli etelässä jo aamun viimeisessä yöajossa.
- **Tämän talven yöt:** kohta 2 (oikea loki). Jaksolla ei ollut suurta myrskyä (Kp enintään 5 yönä 18.–19.11.).

---

## 6. Arvio päätöksestä 97

**Parantaa:** kyllä, suunta on oikea.

1. *v × Bs pelkän Bz:n sijaan* korjaa V1:n fysikaalisen puutteen. Suositus: käytä mieluummin Newellin kytkentäfunktiota (ottaa myös By:n ja Bt:n), koska OVATION perustuu samaan; tai pidä v × Bs yksinkertaisuuden vuoksi ja aseta rajat yksikössä mV/m. Lähtöarvoiksi lokin perusteella: herkin raja ei alle noin 1,5 mV/m (vastaa −3,5 nT nopeudella 430 km/s), koska sitä heikompi ei erottunut taustasta.
2. *OVATION 400 km:n säteellä* korjaa H1:n ja on geometrisesti perusteltu (näkyvyys horisontissa). Käytä samaa myös Nyt-ehdon horisonttitermissä ja katso myös etelään.
3. *Pilvisyyskytkin* on käyttäjäkysymys; ei huomautettavaa. Pilvitilanteen kertominen ilmoituksessa on hyvä.

**Puuttuu:**

- K1 (tila päivän yli) ja K2 (ilmoitusten määrä, yökatto, oma teksti voimistumiselle). Nämä vaikuttavat enemmän kuin kytkentäluvun hienosäätö.
- Luokkakohtainen OVATION- tai Mahdollisuus-vähimmäisarvo, jotta "Varma" tarkoittaa samaa Nyt- ja Bz-hälytyksessä.
- **Nopeus ja tiheys eivät ole hälytyslokissa.** Rajaa ei voi "määrittää lokista", ennen kuin ne kirjataan. Lokiin kannattaa lisätä nopeus, v × Bs ja OVATIONin havaintoaika heti kun jäädytys sallii (pelkkä diagnostiikka, ei vaikuta hälytyksiin).
- **Totuusaineisto.** Palaute poistettiin (päätös 73), joten osumia ei mitata mistään. Magnetometrivertailu on mainittu; suosittelen FMI:n IMAGE-verkon paikallista aktiivisuutta (esim. dB/dt tai IL-indeksi) ja oman kamerakannan kuvia (Sodankylä, Kilpisjärvi) hälytysten jälkitarkistukseen. Ilman tätä rajat säädetään edelleen OVATIONia vasten, eli mallia mallilla.
- Saapumisaika nopeudesta (H8) ja lyhyempi ajoväli Bz-tarkistukselle (pelkkä Bz-haku on kevyt; 10–15 min välein onnistuisi ilman pilvimalleja, kun mikään luokka ei ole aseistettuna).
- Hämärän käsittely kirkkaissa myrskyissä (toukokuun 2024 tapaus).

---

## 7. Mitä ei voitu todentaa

- Vuosien 2024 myrsky-öiden todellinen laukeaminen: arkistot eivät ole tavoitettavissa tästä ympäristöstä.
- Tieteellisten lähteiden sanatarkat luvut: lähteet on annettu muistista, eikä niitä voitu avata tarkistettavaksi. Erityisesti Machol ym. (2012) osumaosuudet ja Case ym. (2016) leveysero kannattaa tarkistaa alkuperäisistä ennen kuin niihin vedotaan.
- Näkyikö revontulia lokijakson hälytysten aikaan: ei havaintoaineistoa. Väite "Bz-hälytys ei ennusta" tarkoittaa "ei ennusta OVATIONin nousua".
- FCM:n ja APNs:n todellinen toimitusviive ja Androidin virransäästön vaikutus: vaatii puhelintestin.
- iOS:n ilmoituslaajennus ja `AlertActionsPlugin.swift`: luettu vain pintapuolisesti; ei käännetty eikä ajettu.
- K1:n yleisyys oikeassa datassa: osoitettu simulaatiolla ja koodista; lokista sitä ei voi laskea suoraan, koska ruutukohtaista tilaa ei kirjata joka ajossa.

## 8. Lähteet

- Burton, McPherron & Russell (1975), *J. Geophys. Res.* 80, 4204: Dst ja v × Bs.
- Newell, Sotirelis, Liou, Meng & Rich (2007), *J. Geophys. Res.* 112, A01206: kytkentäfunktio dΦ/dt.
- Newell, Sotirelis & Wing (2009), *J. Geophys. Res.* 114, A09207; Newell ym. (2014), *Space Weather* 12, 368: OVATION Prime.
- Machol ym. (2012), *Space Weather* 10, S03005: OVATION Primen arviointi näkyvien revontulten ennusteena.
- Case, MacDonald & Viereck (2016), *Space Weather* 14, 198: havaintoraportit ja näkyvyyden etelärajan aliarvio.
- McPherron (1970), *J. Geophys. Res.* 75, 5592: alimyrskyn kasvuvaihe.
- Bargatze, Baker, McPherron & Hones (1985), *J. Geophys. Res.* 90, 6387: vasteviiveet.
- NOAA SWPC, *Aurora – 30 Minute Forecast* (tuotekuvaus: OVATION, 30–90 min ennuste L1-mittauksista).
