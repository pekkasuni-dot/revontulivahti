# Aurora Atlas Guide – pilviennusteen jälkitarkistus (päätös 131)

> Päätösnumerot päivitetty 4.12.2026 (päätös 134): tämän raportin päätökset 126–132 olivat ennen 115–121.
> Päätösnumerot päivitetty uudelleen 7.12.2026 (päätös 136): raportin Guide-päätökset 126–132 ovat nyt 128–134.

Tehty 1.12.2026. Skripti `pipeline/guide_backtest.py`, data Open-Meteosta (haettu GitHub Actionsissa työnkululla
`guide-backtest.yml`, tallessa haarassa `guide-backtest-data`). Ei kuulu sovellukseen.

## Tulos lyhyesti

1. **Mallien mediaani kannattaa.** Kun alueelta valitaan ennusteen selkein paikka, mediaani osuu toteutuneesti selkeimpään
   neljännekseen 58–61 %:ssa tapauksista, yksittäinen malli 50–56 %:ssa ja satunnainen valinta 25–26 %:ssa.
   Mediaanin keskivirhe on 12,5 %-yksikköä, ICON-EU:n ja MET Nordicin 15,2–15,3.
2. **Sektorista ei tällä aineistolla saa näyttöä puoleen eikä toiseen.** Paikan oma ruutu, sektori ilman paikkaa ja
   yhdistelmä 2/3 + 1/3 antavat käytännössä saman virheen (12,3–12,5) ja saman valintaosuuden (58–61 %). Erot ovat
   pienempiä kuin otoksen satunnaisvaihtelu (441 tapausta, yhden osuuden keskivirhe noin 2,4 %-yksikköä).
3. **Säteellä 20, 30 ja 40 km ei ole mitattavaa eroa.** Suurin säde on hiukan paras, mutta ero on 1–2 %-yksikköä.
4. **Yksimielisyys on käyttökelpoinen tieto oppaalle.** Kun kaikki kolme mallia ennustivat selkeää (alle 50 %), toteutunut
   oli selkeä 89 %:ssa tapauksista. Kun kaksi kolmesta ennusti selkeää, vain 42 %:ssa. Kun ei yksikään, 3 %:ssa.

## Suositus

- **Pidä päätöksen 126 oletusarvot: säde 30 km, painot 1/3 paikka + 2/3 sektori.** Aineisto ei anna perustetta muuttaa
  niitä, eikä se myöskään todista sektoria paremmaksi kuin paikan omaa ruutua. Arvoja ei ole säädetty.
- **Pidä mallien mediaani ja "x/N mallia".** Tämä on jälkitarkistuksen selvin tulos.
- Raportissa kannattaa korostaa täyttä yksimielisyyttä (esim. 4/4). Osittainen yksimielisyys (2/3) vastasi
  toteutuneessa lähinnä kolikonheittoa.
- Sektorin hyöty pitää mitata paremmalla vertailuaineistolla ennen kuin säteestä tai painoista päätetään lopullisesti
  (ks. Rajoitukset ja Jatko).

## Menetelmä

- **Kausi:** yöt 1.9.2025 – 31.3.2026 (212 yötä), tunnit klo 20–02 puhelimen aikaa (Europe/Helsinki).
- **Ennusteet:** Open-Meteon Historical Forecast API, kokonaispilvisyys: ECMWF IFS 0,25°, ICON-EU 7 km ja MET Nordic 1 km
  (MetCoOp, sama HARMONIE-malliperhe kuin sovelluksen HARMONIE). DMI HARMONIE 2 km oli haussa vielä raporttia
  kirjoitettaessa (Open-Meteon tuntiraja); se lisätään ajamalla analyysi uudelleen. Ilmatieteen laitoksen editoitua
  ennustetta ei ole Open-Meteossa.
- **Toteutunut:** ERA5 (Open-Meteon `archive-api`), 0,25°.
- **Hila:** tarkat mallit 0,1° × 0,25° (noin 11 km) alueelta 66,1–67,3° N / 24,0–27,5° E, ECMWF ja ERA5 omassa 0,25°:n
  hilassaan. Arvo pisteessä on bilineaarinen interpolointi.
- **Testipisteet:** 227 paikkaa. **Poikkeama toimeksiannosta:** v3-tiedostoa (4 469 paikkaa) ei ollut käytettävissä, joten
  pisteet on harvennettu R2:ssa olevasta v2-testitiedostosta (2 848 paikkaa, paras piste 5,4 km:n ruutua kohden). Siinä ei
  ole kenttää `sektori_suunta`, joten sektori osoittaa kaikilla pisteillä pohjoiseen. Rovaniemen leveydellä v3-säännön
  sektorit ovat joka tapauksessa pohjoisen puolella. Pisteet vaihdetaan valinnalla `--pisteet`.
- **Tavat:** (a) paikan oma ruutu, (b) sektori ± 60° ilman paikan ruutua, (c) 2/3 sektori + 1/3 paikka; säteet 20, 30 ja
  40 km (renkaat 0–5 / 5–10 / 10–20 / 20–30 km painoin 0,5 / 1 / 1 / 0,5 skaalattuna säteeseen, neljä 30°:n sektoria).
  Mallien mediaani lasketaan näytteittäin ja yhdistetään vasta sitten, kuten sovelluksessa.
- **Virhe:** ennusteen ja toteutuneen pilvisyyden itseisarvoero kaikilta pisteiltä, öiltä ja tunneilta 20–02.
- **Valintatarkistus:** jokaiselle yölle ja saapumistunnille 20–01 (arvo = saapumistunti ja seuraava tunti) valitaan
  ennusteen selkein paikka 227:stä. Osuma, jos paikka on toteutuneesti selkeimmän neljänneksen joukossa. Mukana vain
  tapaukset, joissa toteutunut pilvisyys vaihtelee alueella vähintään 20 %-yksikköä (441 tapausta 1 272:sta);
  muulloin valinnalla ei ole merkitystä.
- Toteutunut on laskettu kahdella tavalla: paikan oma ERA5-ruutu ja "katselusuunnan pilvisyys" (sama 2/3 + 1/3 -yhdistelmä
  ERA5:stä). Jälkimmäisessä tapa (c) saa lievän edun, koska ennuste ja toteutunut lasketaan samalla geometrialla.

## Rajoitukset

- **ERA5 on liian karkea vastaamaan sektorikysymykseen.** Ruutu on noin 28 × 11 km, eli 80 × 80 km:n alueella on noin
  3 × 7 itsenäistä arvoa. 5–30 km:n päässä olevan pilvireunan vaikutusta ei voi erottaa paikan omasta ruudusta.
- **ERA5 ja ECMWF ovat sukua.** ERA5 on ECMWF:n uusanalyysi samassa hilassa, joten ECMWF saa virhevertailussa etua.
- **Ennusteen ikä on lyhyt.** Historical Forecast API ketjuttaa kunkin ajon ensimmäiset tunnit, joten ennusteet ovat
  muutaman tunnin ikäisiä. Opas tekee päätöksen iltapäivällä 4–10 tunnin ennusteella, jonka virhe on suurempi.
- **Talvi on pilvinen.** 72 %:ssa tapauksista yksikään malli ei ennustanut selkeää. Valintatarkistuksen 441 tapausta
  ovat niitä öitä, joina valinnalla on väliä.
- Pilvikerroksia (ylä-, keski- ja alapilvet) ei eroteltu. Ohut yläpilvi ja paksu alapilvi ovat tässä sama luku.

## Jatko (ei toteutettu)

- **Satelliittipohjainen toteutunut pilvisyys on avoimesti saatavilla**, mutta sitä ei ole haettu:
  EUMETSATin pilvimaskituotteet (MTG / Meteosat sekä napakiertoratasatelliittien NWC SAF- ja CM SAF -tuotteet)
  EUMETSAT Data Storesta ilmaisella rekisteröitymisellä. Geostationaarinen kuva on Lapin leveydellä vino ja yöllä
  vain infrapunaa, joten napakiertoratatuotteet (AVHRR/VIIRS) sopivat paremmin. Tarkkuus on kilometriluokkaa, eli
  sillä sektorikysymykseen voi vastata. Lisenssi ja tiedostomuodot pitää tarkistaa ennen käyttöä.
- **Ilmatieteen laitoksen havainnot** (avoin data, kokonaispilvisyys asemilla) ovat yksinkertaisin lisätarkistus.
  Repon ennustevertailuloki (`ennustevertailu.yml`, 17.11.–15.12.2026) kerää jo IL:n editoidun ennusteen, HARMONIEn ja
  ECMWF:n osuvuutta testipaikoilla.
- Open-Meteon Previous Runs API antaisi 1–2 vuorokauden ikäiset ennusteet; sillä näkisi, miten virhe kasvaa ennusteen
  iän mukana.
- Pohjois-Lapin (yli 68° N) tarkistus erikseen, kun koko Lapin paikkatiedosto on olemassa.

<!-- TULOKSET-ALKU -->
## Tulokset

Testipisteitä 227, öitä 212, mallit: ECMWF IFS 0,25°, ICON-EU 7 km, MET Nordic (MetCoOp/HARMONIE) 1 km.

### Toteutunut = paikan oma ruutu (ERA5)

| Tapa | Malli | Virhe (MAE, %-yks.) | Harha | Selkeä/pilvinen oikein (raja 50 %) | Valinta: paras neljännes | Valinnan pilvisyys − alueen paras | Alueen keskiarvo − valinta |
|---|---|---|---|---|---|---|---|
| (a) paikan oma ruutu | ECMWF IFS 0,25° | 12.1 | +0.3 | 89 % | 53 % (n = 441) | 19.3 | 9.5 |
| (a) paikan oma ruutu | ICON-EU 7 km | 15.3 | -3.9 | 86 % | 52 % (n = 441) | 17.3 | 11.5 |
| (a) paikan oma ruutu | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.2 | -0.5 | 84 % | 54 % (n = 441) | 16.9 | 11.9 |
| (a) paikan oma ruutu | Mallien mediaani (3 mallia) | 12.5 | -0.6 | 88 % | 58 % (n = 441) | 15.6 | 13.2 |
| (b) sektori 20 km ilman paikkaa | ECMWF IFS 0,25° | 12.0 | +0.4 | 89 % | 51 % (n = 441) | 19.0 | 9.8 |
| (b) sektori 20 km ilman paikkaa | ICON-EU 7 km | 15.3 | -4.0 | 85 % | 53 % (n = 441) | 16.7 | 12.1 |
| (b) sektori 20 km ilman paikkaa | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.2 | -0.7 | 84 % | 56 % (n = 441) | 16.3 | 12.4 |
| (b) sektori 20 km ilman paikkaa | Mallien mediaani (3 mallia) | 12.4 | -0.7 | 87 % | 58 % (n = 441) | 15.6 | 13.2 |
| (b) sektori 30 km ilman paikkaa | ECMWF IFS 0,25° | 12.0 | +0.5 | 89 % | 53 % (n = 441) | 18.4 | 10.4 |
| (b) sektori 30 km ilman paikkaa | ICON-EU 7 km | 15.2 | -4.0 | 85 % | 55 % (n = 441) | 16.4 | 12.4 |
| (b) sektori 30 km ilman paikkaa | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.8 | 84 % | 56 % (n = 441) | 16.5 | 12.3 |
| (b) sektori 30 km ilman paikkaa | Mallien mediaani (3 mallia) | 12.4 | -0.8 | 87 % | 61 % (n = 441) | 15.1 | 13.7 |
| (b) sektori 40 km ilman paikkaa | ECMWF IFS 0,25° | 11.9 | +0.5 | 89 % | 54 % (n = 441) | 18.0 | 10.8 |
| (b) sektori 40 km ilman paikkaa | ICON-EU 7 km | 15.2 | -4.1 | 85 % | 56 % (n = 441) | 16.6 | 12.2 |
| (b) sektori 40 km ilman paikkaa | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -1.0 | 84 % | 55 % (n = 441) | 16.5 | 12.3 |
| (b) sektori 40 km ilman paikkaa | Mallien mediaani (3 mallia) | 12.3 | -0.8 | 87 % | 62 % (n = 441) | 14.8 | 14.0 |
| (c) 2/3 sektori 20 km + 1/3 paikka | ECMWF IFS 0,25° | 12.0 | +0.4 | 89 % | 52 % (n = 441) | 18.8 | 10.0 |
| (c) 2/3 sektori 20 km + 1/3 paikka | ICON-EU 7 km | 15.3 | -4.0 | 86 % | 52 % (n = 441) | 16.5 | 12.3 |
| (c) 2/3 sektori 20 km + 1/3 paikka | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.2 | -0.7 | 84 % | 56 % (n = 441) | 16.2 | 12.6 |
| (c) 2/3 sektori 20 km + 1/3 paikka | Mallien mediaani (3 mallia) | 12.4 | -0.7 | 87 % | 59 % (n = 441) | 15.3 | 13.5 |
| (c) 2/3 sektori 30 km + 1/3 paikka | ECMWF IFS 0,25° | 12.0 | +0.4 | 89 % | 53 % (n = 441) | 18.8 | 10.0 |
| (c) 2/3 sektori 30 km + 1/3 paikka | ICON-EU 7 km | 15.2 | -4.0 | 86 % | 53 % (n = 441) | 16.5 | 12.3 |
| (c) 2/3 sektori 30 km + 1/3 paikka | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.7 | 84 % | 56 % (n = 441) | 16.3 | 12.5 |
| (c) 2/3 sektori 30 km + 1/3 paikka | Mallien mediaani (3 mallia) | 12.4 | -0.7 | 87 % | 59 % (n = 441) | 15.3 | 13.5 |
| (c) 2/3 sektori 40 km + 1/3 paikka | ECMWF IFS 0,25° | 11.9 | +0.4 | 89 % | 54 % (n = 441) | 18.2 | 10.6 |
| (c) 2/3 sektori 40 km + 1/3 paikka | ICON-EU 7 km | 15.2 | -4.0 | 86 % | 53 % (n = 441) | 16.7 | 12.1 |
| (c) 2/3 sektori 40 km + 1/3 paikka | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.8 | 85 % | 55 % (n = 441) | 16.5 | 12.3 |
| (c) 2/3 sektori 40 km + 1/3 paikka | Mallien mediaani (3 mallia) | 12.3 | -0.8 | 87 % | 59 % (n = 441) | 15.3 | 13.5 |

Vertailu: satunnainen valinta osuu parhaaseen neljännekseen 26 %:ssa näistä tapauksista (tasatilanteet mukana).

### Toteutunut = katselusuunnan pilvisyys (ERA5: 2/3 sektori 30 km + 1/3 paikka)

| Tapa | Malli | Virhe (MAE, %-yks.) | Harha | Selkeä/pilvinen oikein (raja 50 %) | Valinta: paras neljännes | Valinnan pilvisyys − alueen paras | Alueen keskiarvo − valinta |
|---|---|---|---|---|---|---|---|
| (a) paikan oma ruutu | ECMWF IFS 0,25° | 12.1 | +0.4 | 89 % | 50 % (n = 424) | 18.6 | 9.4 |
| (a) paikan oma ruutu | ICON-EU 7 km | 15.3 | -3.8 | 85 % | 53 % (n = 424) | 16.0 | 12.0 |
| (a) paikan oma ruutu | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.4 | 85 % | 53 % (n = 424) | 16.0 | 12.1 |
| (a) paikan oma ruutu | Mallien mediaani (3 mallia) | 12.5 | -0.5 | 88 % | 58 % (n = 424) | 14.6 | 13.5 |
| (b) sektori 20 km ilman paikkaa | ECMWF IFS 0,25° | 12.0 | +0.5 | 89 % | 50 % (n = 424) | 18.0 | 10.1 |
| (b) sektori 20 km ilman paikkaa | ICON-EU 7 km | 15.3 | -3.9 | 85 % | 53 % (n = 424) | 15.6 | 12.5 |
| (b) sektori 20 km ilman paikkaa | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.6 | 85 % | 57 % (n = 424) | 15.3 | 12.7 |
| (b) sektori 20 km ilman paikkaa | Mallien mediaani (3 mallia) | 12.4 | -0.6 | 87 % | 58 % (n = 424) | 14.5 | 13.6 |
| (b) sektori 30 km ilman paikkaa | ECMWF IFS 0,25° | 11.9 | +0.6 | 89 % | 53 % (n = 424) | 17.4 | 10.7 |
| (b) sektori 30 km ilman paikkaa | ICON-EU 7 km | 15.2 | -4.0 | 85 % | 54 % (n = 424) | 15.2 | 12.9 |
| (b) sektori 30 km ilman paikkaa | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.8 | 85 % | 57 % (n = 424) | 15.5 | 12.6 |
| (b) sektori 30 km ilman paikkaa | Mallien mediaani (3 mallia) | 12.3 | -0.7 | 87 % | 61 % (n = 424) | 13.8 | 14.3 |
| (b) sektori 40 km ilman paikkaa | ECMWF IFS 0,25° | 11.9 | +0.6 | 89 % | 54 % (n = 424) | 16.9 | 11.1 |
| (b) sektori 40 km ilman paikkaa | ICON-EU 7 km | 15.2 | -4.0 | 85 % | 56 % (n = 424) | 15.3 | 12.8 |
| (b) sektori 40 km ilman paikkaa | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.0 | -0.9 | 85 % | 56 % (n = 424) | 15.5 | 12.6 |
| (b) sektori 40 km ilman paikkaa | Mallien mediaani (3 mallia) | 12.3 | -0.7 | 87 % | 63 % (n = 424) | 13.3 | 14.7 |
| (c) 2/3 sektori 20 km + 1/3 paikka | ECMWF IFS 0,25° | 12.0 | +0.5 | 89 % | 51 % (n = 424) | 17.8 | 10.3 |
| (c) 2/3 sektori 20 km + 1/3 paikka | ICON-EU 7 km | 15.3 | -3.9 | 85 % | 53 % (n = 424) | 15.4 | 12.7 |
| (c) 2/3 sektori 20 km + 1/3 paikka | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.1 | -0.6 | 85 % | 57 % (n = 424) | 15.3 | 12.8 |
| (c) 2/3 sektori 20 km + 1/3 paikka | Mallien mediaani (3 mallia) | 12.4 | -0.6 | 87 % | 58 % (n = 424) | 14.2 | 13.9 |
| (c) 2/3 sektori 30 km + 1/3 paikka | ECMWF IFS 0,25° | 12.0 | +0.5 | 89 % | 52 % (n = 424) | 17.7 | 10.3 |
| (c) 2/3 sektori 30 km + 1/3 paikka | ICON-EU 7 km | 15.2 | -3.9 | 86 % | 54 % (n = 424) | 15.2 | 12.9 |
| (c) 2/3 sektori 30 km + 1/3 paikka | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.0 | -0.7 | 85 % | 57 % (n = 424) | 15.3 | 12.7 |
| (c) 2/3 sektori 30 km + 1/3 paikka | Mallien mediaani (3 mallia) | 12.3 | -0.6 | 87 % | 60 % (n = 424) | 14.1 | 14.0 |
| (c) 2/3 sektori 40 km + 1/3 paikka | ECMWF IFS 0,25° | 11.9 | +0.5 | 89 % | 54 % (n = 424) | 17.2 | 10.9 |
| (c) 2/3 sektori 40 km + 1/3 paikka | ICON-EU 7 km | 15.2 | -4.0 | 86 % | 54 % (n = 424) | 15.4 | 12.7 |
| (c) 2/3 sektori 40 km + 1/3 paikka | MET Nordic (MetCoOp/HARMONIE) 1 km | 15.0 | -0.7 | 85 % | 56 % (n = 424) | 15.5 | 12.6 |
| (c) 2/3 sektori 40 km + 1/3 paikka | Mallien mediaani (3 mallia) | 12.3 | -0.7 | 87 % | 61 % (n = 424) | 14.0 | 14.0 |

Vertailu: satunnainen valinta osuu parhaaseen neljännekseen 25 %:ssa näistä tapauksista (tasatilanteet mukana).

### Mallien yksimielisyys (päätös 126: "x/N mallia" näyttää pilvisyyttä alle 50 %)

| Malleja, jotka ennustavat alle 50 % | Osuus tapauksista | Toteutunut alle 50 % | Toteutunut pilvisyys keskimäärin |
|---|---|---|---|
| 0 / 3 | 72 % | 3 % | 94 % |
| 1 / 3 | 14 % | 30 % | 68 % |
| 2 / 3 | 10 % | 42 % | 59 % |
| 3 / 3 | 5 % | 89 % | 15 % |

### Sektorin painon herkkyys (mallien mediaani, säde 30 km)

| Sektorin paino | Virhe, toteutunut = oma ruutu | Virhe, toteutunut = katselusuunta | Valinta (oma ruutu) | Valinta (katselusuunta) |
|---|---|---|---|---|
| 0.00 | 12.5 | 12.5 | 58 % | 58 % |
| 0.33 | 12.4 | 12.4 | 59 % | 59 % |
| 0.50 | 12.4 | 12.4 | 59 % | 59 % |
| 0.67 | 12.4 | 12.3 | 59 % | 60 % |
| 1.00 | 12.4 | 12.3 | 61 % | 61 % |

<!-- TULOKSET-LOPPU -->

## Toisto

```bash
python3 pipeline/guide_backtest.py hae --malli icon_eu --ulos data
```

```bash
python3 pipeline/guide_backtest.py analysoi --data data --raportti docs/raportit/GUIDE-JALKITARKISTUS.md
```

Mallit: `era5`, `ecmwf_ifs025`, `icon_eu`, `metno_nordic`, `dmi_harmonie_arome_europe`. Haku noudattaa Open-Meteon
ilmaisrajoja ja jatkaa siitä mihin jäi. Claude-ympäristön jaetusta osoitteesta vuorokausiraja oli täynnä, joten haku
ajettiin GitHubissa (yksi malli jobia kohden).
