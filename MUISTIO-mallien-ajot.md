# Mallien ajot ja hakuajat (selvitys 23.11.2026, päätös 86)

Selvitys siitä, kuinka usein kustakin mallista oikeasti tulee uusi ajo, milloin se on lähteellä saatavilla ja
milloin se näkyy sovelluksessa. Pohjalta päätös 86 (ARCHITECTURE.md §4). Hakuajat: `workers/ajastin/src/schedule.js`.

## Aineisto

- Actions-ajohistoria vain väleiltä 1.–4.11. ja 22.–23.11. (4.–22.11. ajot puuttuvat GitHubin rajapinnasta).
- Vanhat gh-pages-commitit (haettavissa SHA:lla): julkaistujen mallien metatiedot, 899 julkaisua.
- Hälytysajon loki 11.–23.11. (haara `halytys-fcm-tila`): julkaistun ajon ikä puolen tunnin välein.
- Ennustevertailuloki 26.10.–18.11. (haara `ennuste-loki`): FMI:n uusin HARMONIE- ja IL-ajo tunneittain.

Luvut kuvaavat mainia ennen PR #274:ää.

## Tulokset

| Malli | Uusia ajoja / vrk | Saatavilla lähteellä ajosta | Sovelluksessa ajosta | Hakuja / vrk -> uutta |
|---|---|---|---|---|
| ECMWF pilvet + tuuli | ajetaan 4, meille tuli vain 2 (06z, 18z) | 06z/18z < 7 h 15 min; 00z/12z > 7 h 15 min, < 8 h 25 min | 7,3 h; 00z/12z ei koskaan | 4 -> 2 (07.15 ja 19.15 aina turhia) |
| ECMWF 7 vrk | 2 (00z, 12z) | < 8 h 25 min | 8,5 h | 2 -> 2 |
| ICON-EU | ajetaan 8, meille ~4,5 (03, 09, 15, 21; 00/12/18 vain 5 kertaa 12 vrk:ssa, 06 ei kertaakaan) | väliajot < 2 h 55 min; pääajot eivät valmiita 2 h 55 min kohdalla | 3,0–3,1 h | 8 -> 4–4,5 (~3,5 julkaisee saman ajon uudelleen) |
| HARMONIE | 8 (00, 03, …, 21) | yleensä 2,5–3,5 h; ajo 21 ~2,5 h, ajo 00 ~4,5 h | yleensä 5,4 h; ajo 21 2,4 h | 8 -> 7, kukin ~2 h myöhässä |
| IL editoitu | 19 (xx.40, ei 04.40–08.40 UTC) | 15–50 min | 46 min | 24 -> 19 (05.25–09.25 UTC turhia) |

Esimerkki ICON-EU: 22.11. klo 08.56 haussa 06-ajosta puuttui 30 tiedostoa 124:stä -> haku julkaisi uudelleen 03-ajon.

## Viralliset lähteet ja ristiriidat

- **ECMWF:** virallinen jakeluaikataulu (confluence.ecmwf.int, Dissemination schedule, päivitetty 16.11.2026):
  00z kokonaan jakelussa klo 07.34 UTC, 12z klo 19.34. 06z ja 18z päättyvät ennustetuntiin 144 ja valmistuvat
  aiemmin. Aikataulu koskee maksullista jakelua; avoimen datan ajat (noin R+8 h 30 min 00z/12z) on varmistettu
  omalla mittauksella.
- **ICON-EU (DWD):** pääajoissa (00/06/12/18) ennuste +120 h, väliajoissa +30 h -> pääajot valmistuvat myöhemmin.
  Valmistumisaikaa DWD ei julkaise.
- **HARMONIE (FMI):** Avoindata.fi:n virallinen kuvaus mainitsee neljä ajoa vuorokaudessa (00/06/12/18), mutta
  mittaus osoitti kahdeksan (3 h välein). **Ristiriita; hakuajat perustuvat mittaukseen.**

## HARMONIE: miksi ajotieto on epäluotettava

1. Rajapinnat eroavat: `/timeseries` ei näyttänyt 03-ajoa kertaakaan 23 vrk:ssa, `/download` toi sen
   (23.11. klo 08.27, GRIB-viiteaika 03:00).
2. `/download` valitsee ajon itse (ei origintime-parametria eikä ajolistaa); ainoa tieto on vastauksen viiteaika.
3. FMI:n palvelimet eivät ole keskenään yhdenmukaisia (havaittu IL:llä, haku kysyy kolmesti). Ohitustarkistus,
   joka osuisi vanhaan palvelimeen, viivästyttäisi ajoa 3 h -> HARMONIEn ohitus pysyy pois (`HARMONIE_SKIP = False`).
4. Saatavuus vaihtelee ajon mukaan 2,5–4,5 h.

## Päätös 86 (hyväksytty 23.11.2026)

| Malli | Ennen (UTC) | Nyt (UTC) |
|---|---|---|
| ECMWF pilvet | 01.15, 07.15, 13.15, 19.15 | 01.15, **08.30**, 13.15, **20.30** |
| ECMWF tuuli | 01.20, 07.20, 13.20, 19.20 | 01.20, **08.35**, 13.20, **20.35** |
| HARMONIE pilvet | 02/05/…/23.25 | samat + **00/03/…/21.35** (~R+3 h 35 min) |
| HARMONIE tuuli | 02/05/…/23.35 | samat + **00/03/…/21.45** |
| IL editoitu | xx.25 | xx.25 + ~~xx.50~~ (poistettu 25.11., xx.25 ainoa haku) |
| ICON-EU | 02/05/…/23.55 | samat + **03/09/15/21.05 ja .20** (pääajot R+3 h 05 / 3 h 20 min, 24.11.) |
| ECMWF 7 vrk | 08.25, 20.25 | ennallaan |

Ehto: mikään malli ei päivity myöhemmin kuin ennen. ECMWF:n siirretyt haut eivät koskaan tuoneet mitään;
muut ovat lisäyksiä. ECMWF:n varacronit 08.27/08.32 ja 20.27/20.32.

Pages-käynnistyksiä pahimmillaan 13 tunnissa klo 08 ja 20 UTC (kamerat 4, ECMWF 2, e7d 1, HARMONIE 2, ICON-EU 2,
IL 2), ennen 10 (`PAGES_MAX_PER_HOUR`). Julkaisuja syntyy vain uusista ajoista (`scripts/run_check.py`), joten
todellinen määrä on pienempi. GitHub Pagesin pehmeä raja 10 rakennusta tunnissa voi pahimmillaan viivästää
rakennusta näinä tunteina -> seurataan raportissa.

## ICON-EU: tiedostojen saapuminen (mittaus 23. ja 24.11.2026)

Väliaikainen työnkulku `icon-mittaus.yml` (haara `claude/icon-mittaus`, ei mainissa) luki DWD:n hakemistolistausten
aikaleimat (minuutin tarkkuus) kaikille sovelluksen tarvitsemille tiedostoille (pilvet clct/clcl/clcm/clch, sumu vis,
tuuli u_10m/v_10m ja u/v 850/500/300 hPa, askeleet 0–30 h = 403 tiedostoa / ajo). "Valmis" = viimeinen tiedosto.

| Ajot | Tyyppi | Valmis ajon alusta |
|---|---|---|
| 22.11. 09/15/21, 23.11. 03/09/15/21, 24.11. 03 | väliajo (+30 h) | 2 h 48 – 2 h 51 min |
| 22.11. 12/18, 23.11. 00/06/12/18, 24.11. 00/06 | pääajo (+120 h) | 2 h 57 min – 3 h 02 min |

Ensimmäiset tiedostot 2 h 39–47 min kohdalla. Pääajojen viimeinen 0–30 h -tiedosto 2 h 57 min – 3 h 02 min ->
R+2 h 55 min -haku ei saanut koskaan pääajoa, vaan se tuli vasta seuraavalla haulla R+5 h 55 min. Lisähaut R+3 h 05 min
(marginaali 3–8 min) ja varalla R+3 h 20 min. Väliajot tulevat yhä R+2 h 55 min -haulla.

## Seuranta

- ICON-EU: mitattu ja toteutettu 24.11. (yllä).
- Kun muutokset ovat olleet mainissa vuorokauden: datan keskimääräinen ikä sovelluksessa mallikohtaisesti ennen/jälkeen.

## Tulos vuorokausi päätöksen 86 jälkeen (23.11. 09.15 – 24.11. 08.37 UTC)

Lähde: gh-pagesin julkaisut (100 "pages build and deployment" -ajoa, metan `run`) -> milloin kukin uusi ajo tuli
sovellukseen ja datan ikä minuutin välein. "Ennen" = selvityksen luvut (yllä); keskimääräinen ikä ennen laskettu
samalla kaavalla (saapumisviive + puolet ajovälistä), joka antaa jälkeen-jaksolle saman tuloksen kuin mittaus.

| Malli | Saapumisviive ennen | jälkeen | Keskimääräinen ikä ennen | jälkeen |
|---|---|---|---|---|
| ECMWF | 7,3 h, vain 06z/18z | 7 h 17 min (06z/18z), 8 h 32 min (00z/12z) | 13,3 h | 12,0 h (tasaantuneena ~10,9 h) |
| HARMONIE | ~5,4 h (ajo 21: 2,4 h) | 3 h 37 min (ajo 21: 2 h 27 min) | ~6,5 h | 4,9 h |
| ICON-EU | 3,0 h, vain väliajot | 3,0 h, vain väliajot (kohta 4 ei vielä käytössä) | 6,0 h | 6,0 h |
| IL | 46 min | 45–46 min | 1,3 h | 1,3 h |
| ECMWF 7 vrk | 8,5 h | 8 h 28 min | ennallaan | 14,6 h |

- ECMWF: 00z ja 12z tulevat nyt (4 ajoa / vrk, ennen 2). Hälytysajon loki (pimeät tunnit, tunnin pyöristys) samaan
  suuntaan: 13,0 -> 11,3 h.
- HARMONIE: 7 ajoa 8:sta tuli lisähaulla R+3 h 35 min (ennen seuraavalla haulla ~2 h myöhemmin), ajo 21 yhä R+2 h 25 min.
- **IL: xx.50-tarkistus ei tuonut yhtään ajoa aiemmin** - ajo xx.40 ei ollut vielä saatavilla 10 min kohdalla, vaan tuli
  xx.25-haulla kuten ennen (24 ajoa, 45–46 min). Selvityksen "saatavilla ~15 min" oli tunnin tarkkuudella mitattu.
  Ehdotus (Pekan päätettävä): siirto xx.50 -> xx.00 (R+20 min) tai mittaus kuten ICON-EU:lla.
  **Päätös 25.11. (Pekka): xx.50-tarkistus poistetaan, xx.25 jää ainoaksi hauksi. Mittausta ei tehdä nyt; IL:n tarkempi
  hakuaika selvitetään tarvittaessa julkaisun jälkeen (päätös 86 kohta 3).**
- ICON-EU: pääajot eivät tulleet lainkaan (4 ajoa / vrk); korjaus kohta 4 (PR #279) -> arvio ~3 h 05 min, ikä ~4,6 h.
