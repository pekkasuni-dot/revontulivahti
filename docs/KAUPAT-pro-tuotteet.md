# Pro-tuotteiden tekstit kauppoihin (päätökset 46, 68 ja 69)

> Kopioi tekstit App Store Connectiin ja Google Play Consoleen. Merkkimäärät tarkistettu 23.11.2026
> (pisin: Apple-kuvaus 54/55 fr, Googlen etu 39/40 fr).
> Rajat (TARKISTA konsolista, ne voivat muuttua): **Apple** näyttönimi 35 merkkiä, kuvaus 55 merkkiä;
> **Google** tilauksen nimi 55 merkkiä, edut enintään 4 kpl à 40 merkkiä, kuvaus 80 merkkiä.
> zh, es ja fr tarkistetaan myöhemmin (päätös 69).

## Tunnukset

| Tuote | App Store Connect | Google Play | RevenueCat-paketti (`default`) |
|---|---|---|---|
| 7 päivän passi | `fi.suni.auroraweather.pro.pass7` (Non-Renewing Subscription) | tilaus `pro`, perussuunnitelma `pass-7d` (Prepaid, 1 viikko) | `$rc_weekly` |
| 6 kk | `fi.suni.auroraweather.pro.6m` (Auto-Renewable, ryhmä Pro, taso 2) | `pro` / `p6m` (Auto-renewing, 6 kk) | `$rc_six_month` |
| 1 vuosi | `fi.suni.auroraweather.pro.1y` (Auto-Renewable, ryhmä Pro, taso 1) | `pro` / `p1y` (Auto-renewing, 1 v) | `$rc_annual` |

RevenueCatin oikeus (entitlement) `pro`: liitä siihen 6 kk ja 1 vuosi molemmista kaupoista sekä Googlen
`pro:pass-7d`. **Älä liitä Applen passia** (`fi.suni.auroraweather.pro.pass7`) oikeuteen: sovellus laskee
sen voimassaolon ostoajasta (7 vrk). Passi lisätään silti `default`-tarjouksen viikkopakettiin.

## App Store Connect

### Tilausryhmä "Pro" – ryhmän näyttönimi (Subscription Group Display Name): Aurora Atlas Pro (päätös 93, 25.11.)

| Kieli | Teksti |
|---|---|
| fi | Aurora Atlas Pro |
| en | Aurora Atlas Pro |
| zh-Hans | Aurora Atlas Pro |
| es | Aurora Atlas Pro |
| fr | Aurora Atlas Pro |

### 7 päivän passi (`fi.suni.auroraweather.pro.pass7`)

| Kieli | Näyttönimi | Kuvaus |
|---|---|---|
| fi | Pro 7 päivää | Kaikki Pro-ominaisuudet. 7 päivää, ei jatku itsestään |
| en | Pro 7 days | All Pro features. 7 days, does not renew |
| zh-Hans | Pro 7 天 | 全部 Pro 功能。7 天，不会自动续订 |
| es | Pro 7 días | Todas las funciones Pro. 7 días, no se renueva |
| fr | Pro 7 jours | Toutes les fonctions Pro. 7 jours, sans renouvellement |

### 6 kuukautta (`fi.suni.auroraweather.pro.6m`)

| Kieli | Näyttönimi | Kuvaus |
|---|---|---|
| fi | Pro 6 kuukautta | Kaikki Pro-ominaisuudet. Uusiutuu 6 kk välein |
| en | Pro 6 months | All Pro features. Renews every 6 months |
| zh-Hans | Pro 6 个月 | 全部 Pro 功能。每 6 个月自动续订 |
| es | Pro 6 meses | Todas las funciones Pro. Se renueva cada 6 meses |
| fr | Pro 6 mois | Toutes les fonctions Pro. Renouvelé tous les 6 mois |

### 1 vuosi (`fi.suni.auroraweather.pro.1y`)

| Kieli | Näyttönimi | Kuvaus |
|---|---|---|
| fi | Pro 1 vuosi | Kaikki Pro-ominaisuudet. Uusiutuu vuosittain |
| en | Pro 1 year | All Pro features. Renews every year |
| zh-Hans | Pro 1 年 | 全部 Pro 功能。每年自动续订 |
| es | Pro 1 año | Todas las funciones Pro. Se renueva cada año |
| fr | Pro 1 an | Toutes les fonctions Pro. Renouvelé chaque année |

## Google Play Console – tilaus `pro` (näyttönimi Aurora Atlas Pro, päätös 93)

Googlen tilauksella on yksi nimi ja edut kaikille perussuunnitelmille. Perussuunnitelmien kesto ja hinta näkyvät
Googlen ostoikkunassa automaattisesti.

| Kieli | Nimi | Edut (enintään 4) |
|---|---|---|
| fi | Aurora Atlas Pro | Revontulihälytykset · Ala-, keski- ja yläpilvet sekä sumu · Kaikki säämallit kartalle · 50 omaa paikkaa |
| en | Aurora Atlas Pro | Aurora alerts · Low, mid and high clouds and fog · All weather models on the map · 50 saved places |
| zh-Hans | Aurora Atlas Pro | 极光提醒 · 低、中、高云和雾 · 地图上的全部天气模型 · 50 个收藏地点 |
| es | Aurora Atlas Pro | Alertas de auroras · Nubes bajas, medias y altas y niebla · Todos los modelos en el mapa · 50 lugares guardados |
| fr | Aurora Atlas Pro | Alertes aurores · Nuages bas, moyens, hauts et brouillard · Tous les modèles sur la carte · 50 lieux enregistrés |

(Edut erotettu tässä merkillä ·; syötä konsoliin kukin omaan kenttäänsä.)

## Google Play – hinnat maittain (päätös 99, asetettu 27.11.2026)

**Google lisää perushinnan päälle ALV:n.** Pelkkä perushinta euroina ei siis riitä: esimerkiksi Suomessa
17,99 €:n perushinta näkyi ostajalle 22,99 €:na. Siksi hinnat asetettiin maittain veroineen.

| Alue | Pro 1 vuosi (`p1y`) | Pro 6 kuukautta (`p6m`) | Pro 7 päivää (`pass-7d`) |
|---|---|---|---|
| Euromaat (myös "Muut maat/alueet (EUR)") ja Islanti | 17,99 € | 9,99 € | 3,99 € |
| Iso-Britannia ja Gibraltar | 14,99 £ | 8,49 £ | 3,49 £ |
| Muut maat | Googlen muunnokset | Googlen muunnokset | Googlen muunnokset |

Hinnat ovat veroineen ja euromaissa samat kuin Applella. Sovellus näyttää aina kaupan hinnan (`priceString`).

`p1y` on merkitty taaksepäin yhteensopivaksi perussuunnitelmaksi (vanha, passiivinen `6pm` ei enää).

**Tarkastajan pääsy Pro-ominaisuuksiin:** tarjouskoodikampanja "Play review": 2 kertakäyttöistä koodia, 90 päivän
ilmaisjakso Pro 1 vuoteen, voimassa 31.3.2027. Koodi on Play Consolen kirjautumistiedoissa (Sovelluksen sisältö),
EI repossa eikä sovelluksessa (repo on julkinen).

## Tarkastuskuva (Apple Review Information)

Kuvakaappaus ostonäkymästä: Aurora Dev -> Asetukset -> Kehittäjä -> Pro-tila pois -> napauta lukittua
ominaisuutta (esim. Alapilvet) -> Katso Pro-vaihtoehdot. Sama kuva käy kaikille kolmelle tuotteelle.
