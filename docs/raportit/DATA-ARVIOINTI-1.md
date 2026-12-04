# Data-arviointi 1: sää- ja revontulidata välilehdillä Nyt, Tänä yönä ja 7 vrk

Tehty 1.–2.12.2026 mainin tilasta `24f160e` (sovellus v1.0, jäädytetty, päätös 105). Riippumaton arviointi:
koodia, ajastuksia tai palvelimen asetuksia ei muutettu. Hälytysjärjestelmä on rajattu pois.

## 1. Yhteenveto

Data on **kuranttia**: lähteet ovat oikeat ja viralliset, haku toimii, ja mitatut iät ovat suunnitellun mukaiset
(OVATION noin 8 min, IL 1,6 h, HARMONIE ja ICON-EU 4,3 h, ECMWF 10,3 h mittaushetkellä). Tähtitieteellinen laskenta
(pimeä, kuu) ja aikavyöhykkeiden käsittely ovat oikein. **Nyt-välilehti on luotettava** siinä määrin kuin NOAA:n
OVATION ja pilvimalli ovat. **Tänä yönä- ja 7 vrk -välilehtien mahdollisuus-% ei ole luotettava lukuna**: se on
kalibroimaton Kp-muunnos, joka on Pohjois-Lapissa kyllästynyt (Kilpisjärvellä ja Tromssassa revontuliarvio oli
vähintään 40 % jokaisella pimeällä tunnilla 20 vuorokauden lokissa, Kp:stä riippumatta), näyttää 3–6 kertaa
suurempia lukuja kuin Nyt-välilehti samasta hetkestä, eikä korreloi myöhemmin toteutuneen OVATIONin kanssa
(Rovaniemi r = 0,11–0,27, Kilpisjärvi r ≈ 0). Lisäksi NOAA:n Kp-ennuste oli lokijaksolla keskimäärin 1,3–1,6
Kp-yksikköä toteumaa suurempi. Välilehdet eivät siis näytä samasta asiasta samaa. Varsinaisia laskentavirheitä
löytyi kaksi (7 vrk:n pilvikerroin, napa-alueen puuttuva yläraja); loput ovat mallin karkeutta ja puuttuvia
tuoreusmerkintöjä, jotka kannattaa korjata versiossa 1.1.

## 2. Menetelmä ja mittaukset

- Luettu: ARCHITECTURE.md (päätökset 34, 47, 67, 70, 86, 100, 102, 103, 106), `aurora-core.js` kokonaan,
  `index.html`:n haku- ja laskentakoodi, `workers/ajastin/src/schedule.js`, hakuskriptit `scripts/fetch-*.py`.
- **Mallidatan ikä** mitattu varajakelusta `data.suniapps.com` 1.12.2026 klo 22.17 UTC (metatiedostojen `run`
  ja `Last-Modified`).
- **Kalibrointiloki** (haara `kpcal-loki`, 481 tunnin riviä 11.11.–1.12.2026): OVATIONin ikä, Kp-ennusteen
  osuvuus, Kp-muunnoksen ja OVATIONin vertailu. Laskettu sovelluksen omalla `aurora-core.js`:llä.
- **Ennustevertailuloki** (haara `ennuste-loki`, RAPORTTI.md 18.11.2026): pilviennusteiden virhe asemahavaintoihin.
- **Aurinko ja kuu** verrattu PyEphem 4.2.1:een (repon pyörätiedosto): 5 paikkaa × 4 päivää.
- Datatyönkulkujen ajohistoria GitHubin rajapinnasta: viimeiset 100 ajoa (ECMWF, HARMONIE, IL) ja 52 ajoa
  (7 vrk) kaikki onnistuneita.

| Mittaus | Tulos |
|---|---|
| OVATION: havaintoajan ikä hakuhetkellä | mediaani 8,4 min, p90 8,6 min, suurin 29,6 min (n 481); ei yhtään yli 30 min |
| OVATION: ennusteaika − havaintoaika | mediaani 71 min (50–100 min) |
| Kp-ennusteen horisontti | 51,5–74,5 h, mediaani 63,5 h |
| ECMWF (pilvet) | ajo 12z, julkaistu 20.32 UTC (ajo + 8 h 32 min), ikä 10,3 h |
| HARMONIE | ajo 18z, julkaistu 21.37 (ajo + 3 h 37 min), ikä 4,3 h |
| ICON-EU | ajo 18z, julkaistu 21.14 (ajo + 3 h 14 min), ikä 4,3 h |
| IL (editoitu) | ajo 20.40, julkaistu 21.26, ikä 1,6 h |
| ECMWF 7 vrk -ruudut | ajo 12z, julkaistu 20.30, ikä 10,3 h, ulottuu 10.12. klo 12 UTC |
| Pimeän rajat vs. PyEphem (aurinko −6°) | suurin ero 0,5 min; auringon korkeus 0,008° |
| Kuun nousu ja lasku vs. PyEphem | tyypillisesti 1–6 min, suurin 14,1 min (Tromssa 1.12.2026); valaistu osuus enintään 1,1 %-yks. |

## 3. Näytettävät arvot

Ikä = datan oma aika (havainto tai mallinajon alku) käyttäjän näkemänä. Pahin ikä sisältää lähteen
julkaisuviiveen, hakuajastuksen ja sovelluksen päivitysvälin (pilvet 60 min + 10 min välimuistiavain,
OVATION ja Kp 5 min, avaruussää 1 min infoikkuna auki / 10 min kiinni).

### Nyt

| Arvo | Lähde | Päivitys | Horisontti | Ikä tyypillinen / pahin | Luotettavuus |
|---|---|---|---|---|---|
| Mahdollisuus % (myös alapalkki) | OVATION × pilvikerroin × pimeys (`visibilityIndex`) | 5 min | nykyhetki | kuten osat | Kohtalainen; rajoittava tekijä pilviennuste |
| Revontulet % | NOAA OVATION, lähin 1° ruutu tai 3° pohjoisempi × 0,6 (`ovationProbAt`) | NOAA ~5 min, sovellus 5 min | arvo koskee hetkeä ~70 min havainnosta | 8–13 min / 60 min, sitten Kp-arvio tähdellä tai "Ei dataa" | Hyvä nykyhetkelle |
| Pilvisyys % | valittu malli (ilmaisversiossa ECMWF), bikubinen paikassa, lineaarinen ajassa | ks. mallit alla | – | ECMWF 8–15 h / ~16 h; HARMONIE ja ICON-EU 3,5–7 h / ~8 h; IL 1–3 h / ~4 h | Kohtalainen (MAE 23–25 %-yks., selkeinä öinä harha +19…+29) |
| Pimeä (alkaa, päättyy) | oma laskenta, aurinko −6° | joka piirrolla | 36 h | – | Erittäin hyvä (≤ 1 min) |
| Kp | NOAA 1 min -arvio (`planetary_k_index_1m.json`), varalla viimeisin mitattu 3 h jakso | 5 min | nykyhetki | 3–8 min / 20 min, sitten mitattu jakso | Kohtalainen, ks. K7 |
| Bz, Bt | NOAA RTSW 1 min (L1-piste) | 1 / 10 min | mittaus L1:ssä, Maassa 30–60 min myöhemmin | 2–5 min / 15 min, sitten himmennys | Hyvä |
| Nopeus, tiheys | NOAA RTSW 1 min | 1 / 10 min | sama | sama | Hyvä |
| Teho (GW) | NOAA hemi-power, 5 min | 1 / 10 min | nowcast | 5–15 min / 15 min, sitten himmennys | Hyvä |
| Kaaviot (Kp, Bz, Bt, nopeus, tiheys, teho, pilvisyys) | samat tiedostot; Kp-kaavio mitattu + ennuste | 1 min auki | 24 h taakse, Kp 6 h eteen | – | Kuten lähde |

### Tänä yönä

| Arvo | Lähde | Päivitys | Horisontti | Ikä | Luotettavuus |
|---|---|---|---|---|---|
| Mahdollisuus % tunneittain | `kpVisibility(Kp, geomagn. leveys)` × pilvikerroin × pimeys, piste tunnin alussa | 5 min (Kp), 60 min (pilvet) | yön loppu, enintään 16 h | kuten osat | **Heikko lukuna** (K1); järjestys yön sisällä seuraa lähinnä pilviä |
| Kp tunneittain | kuluva jakso: Kp nyt; muut: NOAA 3 vrk -ennuste; sen jälkeen 27 vrk:n vuorokausiarvo (päätös 100) | 5 min | 51–74 h | ennuste päivittyy NOAA:lla 2 × vrk | Heikko: MAE 1,4–1,7, harha +1,3…+1,6 lokijaksolla |
| Pilvisyys tunneittain | Pro: kartan malli; ilmainen: IL, varalla kartan malli | 60 min | IL, HARMONIE, ICON-EU 30 h; ECMWF 48 h | kuten yllä | Kohtalainen |
| Paras aika | yön suurin mahdollisuus ± 1 h (`nightBest`) | – | – | – | Kohtalainen ajoituksena, kun pilvisyys vaihtelee; muuten sattumanvarainen |
| Pimeää, Kuu (vaihe, %, nousu, lasku) | oma laskenta | – | – | – | Pimeä erittäin hyvä; kuu ±15 min |

### 7 vrk

| Arvo | Lähde | Päivitys | Horisontti | Ikä | Luotettavuus |
|---|---|---|---|---|---|
| Mahdollisuus, yöt 1–3 | kuten Tänä yönä | – | – | – | Heikko lukuna |
| Mahdollisuus, yöt 4–7 ("~") | 27 vrk:n ennusteen vuorokauden SUURIN Kp jokaiselle tunnille × pilvet × pimeys | kerran istunnossa | 7 yötä | ennuste 0–7 vrk vanha (viikoittainen) | Hyvin heikko; merkitty suuntaa-antavaksi |
| Pilvisyys | valittu malli horisonttiinsa asti, sitten ECMWF 7 vrk -ruudut (0,25°, 3 h / 6 h) | malli 60 min; ruudut kerran istunnossa | 216 h | ruudut 8–20,5 h / istunnon pituus | Kohtalainen 1–2 vrk, heikko 3 vrk:sta (MAE 29 %-yks. jo 72 h) |
| Kp | yön suurin; yöt 4–7 kokonaislukuna "~" | – | – | – | Heikko |
| Kuu-kuvake, yön tuntinäkymä | oma laskenta; sama kaavio kuin Tänä yönä | – | – | – | Hyvä |

## 4. Ajantasaisuus

**Toimii:** OVATION yli 60 min vanhana jätetään pois (`ovationFresh`, aurora-core.js:650); Bz, nopeus ja teho
himmenevät 15 min jälkeen ja rivi "Ei tuoretta dataa" näkyy; Kp:n minuuttiarvio vaihtuu 20 min jälkeen mitattuun
jaksoon ja alarivi kertoo sen; yhteyskatko näkyy palkkina; lähteen hakuvirhe näkyy rajan jälkeen (päätös 67).
Varajakelu R2:een toimi mittaushetkellä (sama ajo kuin työnkulun julkaisuaika).

**Ei kerrota käyttäjälle:**
- Pilvimallin ajon ikää ei näytetä missään (päivitysaika poistettiin 25.10.), eikä vanhaa ajoa tunnisteta.
  Päätöksen 67 raja mittaa *hakuaikaa*, ei datan ikää: jos hakutyönkulku epäonnistuu tai lähde viivästyy ja Pages
  vastaa normaalisti, sovellus näyttää edellistä ajoa ilman mitään merkintää. ECMWF:n normaali pahin ikä on jo
  noin 16 h (18z-ajo julkaistaan 01.15 ja korvataan 08.30); yhden haun epäonnistuminen nostaa sen yli 20 h:n.
- Kp-ennusteen ja 27 vrk:n ennusteen antoaikaa ei näytetä. 27 vrk:n ennuste on viikoittainen ja voi olla viikon vanha.
- 27 vrk:n ennuste ja 7 vrk -ruudut haetaan vain kerran istunnossa. Puhelimessa sovellus voi pysyä muistissa
  päiviä; näkyviin palatessa pilvet, OVATION ja Kp päivittyvät, nämä kaksi eivät.

## 5. Löydökset

### VIRHE (väärä arvo käyttäjälle)

**V1. 7 vrk: eri pilvikerroin mallin horisontin jälkeen.** `index.html:11359` (`weekCloud`):
`factor: 1 - v/100`. Kaikkialla muualla kerroin on päätöksen 34 läpäisykäyrä `cloudTransmit`
(`aurora-core.js:39–48`, `:316`). Sama pilvisyys antaa eri mahdollisuuden sen mukaan, tuleeko tunti mallin
askeleesta vai 7 vrk -ruudusta: 20 % pilvisyys → kerroin 0,93 vs. 0,80; 50 % → 0,58 vs. 0,50; 85 % → 0,06 vs. 0,15.
Raja osuu ilmaisversiossa (ECMWF 48 h) yleensä 2.–3. yön sisään, Pro-malleilla (30 h) 2. yöhön, joten käyrään
tulee hyppy kesken yön. Korjaus: `factor: AuroraCore.cloudTransmit(v)`.

**V2. Revontulivyöhykkeellä ei ole napapuolen rajaa.** `aurora-core.js:149–153` (`kpVisibility`) ja `:56`
(`kpSaturation`). Arvio kasvaa leveysasteen mukana ja kyllästyy 84 %:iin; vyöhykkeen pohjoispuolella arvo on
aina 84 % Kp:stä riippumatta (Longyearbyen: kyllästymis-Kp −2,7 → 84 % myös Kp 0:lla). Todellisuudessa ovaali on
rengas, ja napakalotissa yöpuolen revontulet ovat harvinaisempia hiljaisella säällä. Sovellus antaa valita pisteen
85° N asti (ECMWF:n alue). Kohdealueella (Pohjois-Fennoskandia) vaikutus näkyy kohdassa K1. Korjaus: ovaalille
myös napapuolen raja Kp:n funktiona, tai Tänä yönä -arvio pois tuetun alueen ulkopuolella.

### KORJATTAVA 1.1:ssä

**K1. Tänä yönä / 7 vrk: Kp-muunnos on kalibroimaton ja pohjoisessa kyllästynyt.** `aurora-core.js:28`
(`KP_VIS`), `:54–56`, `:149–153`. Kalibrointilokista (pimeät tunnit, 11.11.–1.12.):

| Paikka | Kp-arvio ka. | OVATION ka. | Suhde | Kp-arvio ≥ 40 % | Korrelaatio |
|---|---|---|---|---|---|
| Oulu | 21 % | 7 % | 2,9 | 17 % tunneista | 0,40 |
| Rovaniemi | 35 % | 10 % | 3,5 | 35 % | 0,41 |
| Sodankylä | 43 % | 10 % | 4,4 | 44 % | 0,40 |
| Levi | 49 % | 11 % | 4,5 | 66 % | 0,37 |
| Kilpisjärvi | 66 % | 12 % | 5,6 | 100 % | 0,39 |
| Tromssa | 73 % | 12 % | 6,1 | 100 % | 0,39 |

Yllä Kp on sen hetken toteutunut Kp. Kun käytetään etukäteen annettua ennustetta (se, mitä käyttäjä näkee),
Rovaniemen arvio 6 h etukäteen oli keskimäärin 67 % ja ≥ 40 % 98 %:ssa tunneista; toteutunut OVATION oli
keskimäärin 10 % (r = 0,27; 24 h etukäteen r = 0,11). Kilpisjärvellä arvio oli 83 % ja r = 0,03. Seuraus:
Pohjois-Lapissa jokainen selkeä yö on vihreä "Paras aika", ja luku ei erottele hiljaista yötä myrsky-yöstä.
Päätökset 47 ja 70 lykkäsivät kalibroinnin palautteen puuttuessa; lokiaineisto riittää jo osoittamaan, että
erottelukyky puuttuu, vaikka oikeaa tasoa ei voi vielä määrittää. OVATION ei ole havainto, mutta se on ainoa
sovelluksen oma vertailutaso. Ehdotus: ks. kehitysehdotus 1.

**K2. Nyt-välilehden tulkintalause käyttää Tänä yönä -asteikon rajoja.** `index.html:10672–10674`,
`aurora-core.js:32`. Lause "Heikot mahdollisuudet" näkyy, kun luku on alle 15 %, ja "Hyvät" vasta ≥ 40 %.
Sovelluksen oma selitys (`gl.idxScale`) kertoo, että OVATIONin prosentit ovat matalia ja revontulia voi näkyä jo
noin 20 %:lla; lokissa OVATION ei ollut yhdelläkään pimeällä tunnilla ≥ 40 % millään 11 paikalla. Päätös 47
poisti luokkasanan Revontulet-laatikosta juuri tästä syystä, mutta lause ja vihreä korostus jäivät. Ehdotus:
Nyt-välilehdelle omat rajat (esim. kenttätestin Näkyi-havaintojen 19–31 % pohjalta) tai lause OVATIONin,
pilvien ja pimeyden mukaan erikseen.

**K3. Mallinajon ikä ei näy eikä vanhaa ajoa tunnisteta.** `index.html:4727–4752` (`loadCloudGrid`),
`aurora-core.js:1374–1396` (`NET_NOTICE` mittaa hakuaikaa). Ks. luku 4. Ehdotus: mallipilleriin tai
Selityksiin "ajo klo HH" ja varoitus, kun ajo on mallikohtaista rajaa vanhempi (esim. ECMWF 18 h, HARMONIE ja
ICON-EU 9 h, IL 4 h); sama raja jo hälytysajossa.

**K4. 27 vrk:n ennuste ja 7 vrk -ruudut haetaan kerran istunnossa, 27 vrk ilman uusintaa.**
`index.html:11375–11387` (`loadKp27`: `if(week.kp27State) return`, suora `fetch` ilman uusintoja, välimuistia tai
lähdetilaa) ja `:11311–11325` (`weekTile`: `week.tiles` ei vanhene). Jos 27 vrk:n haku epäonnistuu käynnistyksessä,
yöt 4–7 jäävät ilman arviota koko istunnon ajaksi (ilmoitus näkyy), ja päätöksen 100 varalähde puuttuu. Ehdotus:
`fetchJSON`/`netSWR` ja uusi haku mallidatan tunnin päivityksen yhteydessä.

**K5. Yöt 4–7: vuorokauden suurin Kp jokaiselle tunnille.** `index.html:11401`, `:11412`. NOAA:n 27 vrk:n
taulukon sarake on vuorokauden *suurin* Kp; sama arvo käytetään koko yön jokaiselle tunnille (ja päätöksen 100
varalähteessä 3 h jaksoille, `aurora-core.js:621–627`). Luku on siis yläraja. Tuntinäkymä sanoo "enintään",
7 vrk -lista vain "~". Ehdotus: listaan sama "enintään"-merkitys tai tyypillinen arvo (esim. suurin Kp − 1).

**K6. Ilmaisversio: Nyt ja Tänä yönä käyttävät samalle hetkelle eri pilvimallia.** `index.html:10661`
(Nyt: kartan malli = ECMWF) vs. `:10965–10975` (`nightCloud`: IL). Tänä yönä -kaavion ensimmäinen piste ("Nyt")
voi näyttää eri pilvisyyden kuin Nyt-välilehti. Pillerit kertovat mallin, mutta ero näyttää virheeltä. Päätökset
12 ja 45 tekivät tämän tarkoituksella; kannattaa silti harkita Nyt-välilehden pilvisyyttä samasta mallista.

**K7. Kp nyt on jakson toisella tunnilla järjestelmällisesti matala.** `aurora-core.js:70–73` (`carryMin: 60`),
`:571–584`. Lokissa Kp nyt -arvon keskiarvo jakson 1., 2. ja 3. tunnilla oli 1,34 / 0,66 / 0,93. NOAA:n
minuuttiarvio alkaa jakson alussa matalalta; siirtosääntö suojaa vain ensimmäiset 60 min. Alapalkin Kp ja
Tänä yönä -kaavion kuluva jakso (joka käyttää Kp nyt -arvoa, kun seuraavat jaksot käyttävät noin 1,3 yksikköä
suurempaa ennustetta) näyttävät siksi liian matalaa. Ehdotus: siirto koko jakson ajan (suurin: edellinen jakso
tai kuluvan jakson tähän asti suurin minuuttiarvo).

**K8. Kp-muunnoksessa ei ole kellonaikaa.** Revontulien todennäköisyys riippuu vahvasti magneettisesta
paikallisajasta (Suomessa huippu noin klo 22–01). `kpVisibility` on sama joka tunnille, joten "Paras aika"
määräytyy vain pilvistä, hämärästä ja Kp-jakson rajoista (jotka ovat ennusteen pyöristystä). OVATIONissa
riippuvuus on mukana. Ehdotus: ks. kehitysehdotus 1.

### HUOMIO

- **H1. Kp-ennusteen osuvuus.** Lokijaksolla (Kp keskimäärin 0,98) NOAA:n ennuste oli 3–48 h etukäteen
  keskimäärin 1,3–1,6 yksikköä toteutunutta minuuttiarviota suurempi (MAE 1,4–1,7; kun toteuma < 2, harha +1,6).
  24 h etukäteen ennuste oli Kp ≥ 4 yhteensä 21 lokirivillä, toteuma ei kertaakaan; toteutuneet 3 riviä Kp ≥ 4
  olivat kaikki ennusteessa alle 4. Vertailuarvo on minuuttiarvio jakson lopussa, ei lopullinen Kp, ja jakso oli
  hiljainen ja lyhyt. Ei sovelluksen virhe, mutta K1:n luvut nojaavat tähän ennusteeseen.
- **H2. Pilviennusteen harha selkeinä öinä.** Oma ennustevertailu (7 asemaa, 23 yötä): MAE 23–29 %-yks.;
  selkeinä ja puolipilvisinä öinä mallit olivat 19–32 %-yks. liian pilvisiä (ECMWF heikoin, IL ja HARMONIE
  parhaat). Koska läpäisykäyrä jyrkkenee 30–80 %:n välillä, mahdollisuus-% aliarvioi juuri hyviä öitä.
  Asemien pilvenkorkeusmittari ei näe ohutta yläpilveä, joten harha on osin näennäinen.
- **H3. Revontuli-% kartan lipussa ja Nyt-välilehdellä lasketaan eri tavalla.** Lippu ja karttataso:
  bilineaarinen (`index.html:4176–4179`). Nyt ja alapalkki: lähin ruutu tai 3° pohjoisempi × 0,6
  (`aurora-core.js:658–665`). Luvut voivat erota samassa pisteessä. Horisonttikorjaus katsoo vain pohjoiseen;
  ovaalin pohjoispuolella (Huippuvuoret) oikea suunta olisi etelä.
- **H4. OVATIONin arvo koskee tulevaa hetkeä.** Kenttä on ennuste noin 70 min (50–100) havainnosta eteenpäin,
  ja se näytetään otsikolla Nyt. Hyväksyttävää, mutta aktiivisuuden alkaessa Nyt näyttää tilanteen, joka on Maassa
  vasta tulossa. Sama koskee alapalkin Bz:aa (mitattu L1:ssä, saapuu 30–60 min myöhemmin; raaka minuuttiarvo).
- **H5. Geomagneettinen leveys dipolimallilla.** `aurora-core.js:100–106`. Fennoskandiassa ero korjattuun
  geomagneettiseen leveyteen on alle asteen, mutta esim. Reykjavikissa dipoli antaa 68,8° (korjattu noin 65°),
  jolloin Kp-arvio on selvästi liian suuri. Koskee vain Tänä yönä / 7 vrk -arviota kohdealueen ulkopuolella.
- **H6. Tunnin arvo on piste tunnin alussa.** `aurora-core.js:433–440`: ei tunnin keskiarvoa. ECMWF:n 3 h
  askeleet interpoloidaan lineaarisesti, joten lyhyet pilviaukot eivät näy. Illan ja aamun hämärässä pistearvo
  aliarvioi tuntia hieman.
- **H7. Kuun laskennan tarkkuus.** `aurora-core.js:360–361` sanoo "virhe alle 3 min"; mitattu enintään 14 min
  69° N:ssa (kuu nousee loivasti). Riittää käyttöön; kommentti on liian optimistinen. Kuu ei vaikuta
  mahdollisuus-%:iin, mikä on perusteltua ja kerrotaan Selityksissä.
- **H8. Selitysteksti.** `gl.idx` (i18n.js:554): "kuinka hyvin revontulia voi nähdä" ja "Yli 40 % on hyvä".
  Luku ei ole todennäköisyys eikä kuvaa voimakkuutta; ks. luku 7. `gl.idxScale` kertoo asteikkoeron rehellisesti,
  mutta vain Selityksissä.
- **H9. Aikavyöhykkeet, UTC ja jaksojen kohdistus ovat oikein.** NOAA:n vyöhykkeettömät aikaleimat tulkitaan
  UTC:ksi (`swTime`, `kpRowFrom`), 3 h jaksot kohdistetaan UTC-jaksoihin (`kpBlockStart`), yöt määritetään pisteen
  aurinkoajasta (`weekWindows`), mallien askeleet ovat UTC-millisekunteja ja hakuskriptien yksiköt (osuus → %,
  FMI suoraan %) ovat oikein. Näistä ei löytynyt huomautettavaa.

## 6. Johdonmukaisuus välilehtien välillä

| Asia | Nyt | Tänä yönä | 7 vrk | Sama? |
|---|---|---|---|---|
| Revontuliarvio nykyhetkelle | OVATION | Kp nyt → `kpVisibility` | kuten Tänä yönä | **Ei**: 3–6-kertainen ero (K1); kerrottu vain Selityksissä |
| Pilvisyys nykyhetkelle, ilmaisversio | ECMWF | IL | 1. yö IL | **Ei** (K6) |
| Pilvisyys nykyhetkelle, Pro | kartan malli | sama | sama | Kyllä |
| Pilvikerroin | läpäisykäyrä | läpäisykäyrä | käyrä / lineaarinen ruuduissa | **Ei** (V1) |
| Tämän yön mahdollisuus | – | tuntikäyrä | 1. yö = sama laskenta | Kyllä (sama `nightCloud` ja Kp) |
| Kp nyt | minuuttiarvio | sama kuluvalle jaksolle | sama | Kyllä |
| Pimeän rajat, kuu | sama laskenta | sama | sama | Kyllä |
| Sanaluokkien rajat | 15 / 40 % OVATION-asteikolla | 40 % Kp-asteikolla | 40 % | **Ei** vastaa asteikkoja (K2) |

## 7. Tieteellinen perusta

**Mitä luku on.** Mahdollisuus = revontuliarvio × pilvien läpäisy × pimeyskerroin. Rakenne on perusteltu
heuristiikka: kaikki kolme ovat välttämättömiä ehtoja. Tulos ei kuitenkaan ole todennäköisyys:

- *OVATION Prime* (Newell ym. 2009, 2010) antaa aurinkotuulen kytkentäfunktiosta elektronien energiavuon;
  NOAA muuntaa vuon "näkyvän revontulen todennäköisyydeksi" suoraan yläpuolella (Machol ym. 2012, joka myös arvioi
  mallin osuvuuden näkyvien revontulten ennustajana). Arvo koskee zeniittiä; revontulet näkyvät horisontissa
  satojen kilometrien päähän, mitä sovellus paikkaa 3° / 0,6 -säännöllä. Malli kuvaa keskimääräistä ovaalia eikä
  alimyrskyjä, joten matala prosentti ei sulje pois hyvää näytöstä (kenttätestin Näkyi-havainnot 19–31 %:lla).
- *Kp* on kolmen tunnin planetaarinen häiriöindeksi 13 keskileveysasteen asemalta (Matzka ym. 2021). Se kuvaa
  ovaalin laajuutta tilastollisesti (Feldstein ja Starkov 1967; Starkov 1994), ei revontulien näkymistä tietyllä
  tunnilla. Lineaarinen muunnos `45 + 12 × (leveys − raja)` ja sen vakiot ovat sovelluksen omia; niille ei ole
  lähdettä eikä kalibrointia (päätökset 34, 47, 70 toteavat tämän). Ilmatieteen laitoksen tilastojen mukaan
  revontulia nähdään Pohjois-Lapissa noin kolmena yönä neljästä pimeinä ja selkeinä öinä ja Etelä-Suomessa
  muutamana yönä vuodessa (Nevanlinna ja Pulkkinen 2001; FMI:n revontulisivut). Tämä tukee korkeaa *yökohtaista*
  lukua pohjoisessa, mutta sovellus näyttää luvun *tunneittain* ja joka tunnille samana.
- *Pilvien läpäisykäyrä* (0–30 % vaikuttaa vähän, jyrkkä 30–80 %) on lähtöarvo ilman havaintopohjaa; mallien
  kokonaispilvisyys ei erota ohutta yläpilveä (revontulet näkyvät läpi) paksusta alapilvestä.
- *Pimeyskerroin* −6°…−12° on kohtuullinen: kirkkaat revontulet näkyvät merenkulkuhämärässä.

**Vastaako teksti lukua.** Nimi "Mahdollisuus" on sopivan varovainen. Selitys "Yli 40 % on hyvä mahdollisuus"
pätee vain Kp-asteikolla; Nyt-välilehdellä sama raja on lähes saavuttamaton. Käyttäjä lukee prosentin
todennäköisyytenä, ja kaksi asteikkoa samalla nimellä on sovelluksen suurin uskottavuusriski.

**Epävarmuus pitkillä horisonteilla.** Yöt 4–7 on erotettu väliotsikolla "Suuntaa-antava · Kp 27 vrk:n
ennusteesta" ja merkillä "~"; tämä on rehellistä. 27 vrk:n ennuste perustuu pääosin Auringon pyörähdyksen
toistuvuuteen (koronan aukot) eikä ennusta purkauksia; purkausten vaikutus tiedetään 1–3 vrk etukäteen. Öiden
1–3 luvut esitetään täsmällisinä (ei "~"), vaikka 3 vrk:n Kp-ennusteen virhe oli lokissa samaa luokkaa 3 h ja
48 h etukäteen, ja pilviennusteen MAE on 72 h:n kohdalla 29 %-yks. Päätöksen 100 varalähde vaihtaa 3. yönä
3 h ennusteen vuorokauden suurimpaan Kp:hen ilman merkintää; vaihtokohta on lyhyt, mutta arvo on eri suure.

## 8. Kehitysehdotukset tärkeysjärjestyksessä

| # | Ehdotus | Hyöty käyttäjälle | Työ | Riskit |
|---|---|---|---|---|
| 1 | **Tänä yönä -arvion uusi perusta.** (a) Lähitunnit OVATIONista ja Kp-osuus skaalattuna sen tasolle (päätöksen 47 alkuperäinen malli), tai (b) Kp-muunnos korvataan tilastollisella ovaalimallilla, jossa on magneettinen paikallisaika ja napapuolen raja (esim. Starkov 1994 tai OVATION Primen Kp-versio), ja kalibroidaan `kpcal-loki`n pareilla. Korjaa K1, K8, V2 ja osin K2. | Suuri: luku erottelee yöt, välilehdet täsmäävät | 3–6 pv + testit | Luvut pienenevät pohjoisessa ("pudotus on liikaa", päätös 47); vaatii Pekan päätöksen asteikosta. Hälytyksiin ei kosketa. |
| 2 | **V1: läpäisykäyrä myös 7 vrk -ruutuihin.** | Hyppy pois 7 vrk:n käyristä | 0,5 h + testi | Vähäinen; öiden 2–7 luvut muuttuvat hieman |
| 3 | **Tuoreusmerkinnät (K3).** Mallinajon kellonaika näkyviin ja varoitus vanhasta ajosta; Kp-ennusteen antoaika Selityksiin. | Keskisuuri: luottamus, vian havaitseminen | 1 pv | Lisää tekstiä tiiviiseen näkymään (päätös 103 lukitsi asettelun) |
| 4 | **K4: 27 vrk ja 7 vrk -ruudut samaan päivitys- ja uusintaketjuun.** | Öiden 4–7 arvio ei jää puuttumaan; pitkä istunto ei näytä vanhaa | 0,5 pv | Vähäinen |
| 5 | **K2: Nyt-välilehden lauseelle ja korostukselle omat rajat.** | Lause ei sano "heikot", kun revontulia näkyy | 0,5 pv + käännökset | Rajat ilman havaintoaineistoa; kirjattava lähtöarvoiksi |
| 6 | **K7: Kp nyt -siirto koko jakson ajan.** | Alapalkin Kp ei notkahda | 1 h + testi | Arvo voi olla hetken liian suuri aktiivisuuden laskiessa |
| 7 | **Epävarmuus näkyviin.** Yöt 2–3 vaihteluvälinä tai luokkina (Heikko / Kohtalainen / Hyvä) prosentin sijaan; yöt 4–7 pelkkänä luokkana; K5:n "enintään" listaan. | Keskisuuri: rehellisempi, vähemmän näennäistä tarkkuutta | 1–2 pv + käännökset | Muuttaa lukittua asettelua; osa käyttäjistä haluaa luvun |
| 8 | **Pilvet: mallien yhdistelmä tai hajonta.** Tänä yönä -kaavioon mallien vaihteluväli (kaikki neljä ovat jo palvelimella) tai mediaani, kuten hälytyksissä (päätös 74). | Suuri oppaille: näkee, onko ennuste varma | 2–3 pv; lisälataus 3 metaa + askeleet | Datan määrä ja muisti (päätös 72); Pro-rajaus mietittävä |
| 9 | **H3: yksi OVATION-näytteistys** (bilineaarinen + horisonttikorjaus molempiin suuntiin) lippuun, Nyt-välilehteen ja hälytyksiin. | Pieni: luvut täsmäävät kartan kanssa | 0,5 pv | Muuttaa hälytysten lukuja hieman → vaatii hälytystarkastuksen |
| 10 | **Täydentävät lähteet (myöhemmin).** FMI:n magnetometrit ja alueellinen aktiivisuusindeksi (nowcast Suomen yllä; lisenssi tarkistettava), GFZ:n Hp30 / Kp-nowcast (30 min tarkkuus), NOAA:n WSA-Enlil-saapumisajat purkauksille, ECMWF:n ENS-pilvitodennäköisyys 3–7 vrk:lle, korjattu geomagneettinen leveys (AACGM, taulukkona). | Keski–suuri | 2–5 pv / lähde | Uudet riippuvuudet, lisenssit, CORS → osa vaatii Workerin |
| 11 | **Havaintoihin perustuva kalibrointi.** Kamerakuvista tai palautteesta (päätös 73 poisti kyselyn) pitkällä aikavälillä. | Suuri, pitkällä aikavälillä | iso | Aineiston keruu; tietosuoja |

## 9. Mitä ei voitu todentaa

- **Vertailu virallisiin lähteisiin verkosta ei onnistunut.** Tästä ympäristöstä NOAA SWPC, FMI, ECMWF,
  DWD, timeanddate, met.no, GFZ ja GitHub Pages eivät olleet tavoitettavissa (vain `data.suniapps.com` ja GitHub).
  NOAA:n nykyisiä tiedostoja, 27 vrk:n ennusteen antopäivää ja OVATIONin tuotekuvausta ei siksi tarkistettu
  suoraan; NOAA-dataa koskevat mittaukset perustuvat repon kalibrointilokiin. Pilvien pistearvoja ei verrattu
  FMI:n tai ECMWF:n omiin palveluihin; nojasin projektin ennustevertailulokiin.
- **Pages-jakelun viive** (julkaisu → CDN) mittaamatta; mitattu vain R2-kopio. Kirjattu Pagesin välimuistiaika
  on 10 min.
- **Lopullinen Kp** (GFZ) ei ollut saatavilla; Kp-ennusteen vertailuarvona on NOAA:n minuuttiarvio jakson
  lopussa. Lokijakso on 20 vrk ja hiljainen (kolme riviä Kp ≥ 4), joten myrskytilanteiden käyttäytymistä ei
  voitu arvioida.
- **Revontulten todellinen näkyminen**: havaintoaineistoa ei ole (päätös 73). Kaikki K1:n vertailut ovat
  mallia vasten mallia.
- **Sovelluksen käyttäytyminen laitteessa** (päivitys taustalta palatessa, pitkät istunnot) päätelty koodista,
  ei ajettu puhelimessa.
- **Kirjallisuusviitteet** on annettu muistinvaraisesti, eikä niitä voitu avata tässä ympäristössä; tarkista
  vuosiluvut ja lehdet ennen kuin niihin viitataan julkisesti.

## 10. Lähteet

- Newell, P. T., Sotirelis, T. ja Wing, S. (2009, 2010), OVATION Prime, *J. Geophys. Res.* 114, A09207 ja 115, A03216.
- Machol, J. L. ym. (2012), Evaluation of OVATION Prime as a forecast model for visible aurorae, *Space Weather* 10, S03005.
- Matzka, J. ym. (2021), The geomagnetic Kp index and derived indices of geomagnetic activity, *Space Weather* 19, e2020SW002641.
- Feldstein, Y. I. ja Starkov, G. V. (1967), *Planet. Space Sci.* 15, 209; Starkov, G. V. (1994), *Geomagn. Aeron.* 34, 331.
- Nevanlinna, H. ja Pulkkinen, T. I. (2001), Auroral observations in Finland, *J. Geophys. Res.* 106, 8109.
- Shepherd, S. G. (2014), Altitude-adjusted corrected geomagnetic coordinates, *J. Geophys. Res. Space Physics* 119, 7501.
- NOAA SWPC: Aurora – 30 Minute Forecast, 3-Day Forecast, 27-Day Outlook (tuotekuvaukset).
- Projektin omat aineistot: haara `kpcal-loki` (11.11.–1.12.2026), haara `ennuste-loki` (RAPORTTI.md 18.11.2026),
  MUISTIO-mallien-ajot.md.
