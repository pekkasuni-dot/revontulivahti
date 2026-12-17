# Pilvien läpäisykerroin havainnoista (päätös 167 jatko), 16.12.2026

Tehtävä: kalibroida `CLOUD_TRANSMIT` (kuinka paljon havaittu pilvisyys pienentää näkymisen todennäköisyyttä) kamera-aineistosta ja
Ilmatieteen laitoksen havaitusta pilvisyydestä. 100 % pilvisyys = 0 %, ennusteen epävarmuutta ei lisätä (Pekka 16.12.).

## Tulos lyhyesti

1. **Kamera-aineisto ei pysty kalibroimaan läpäisyä.** Kun revontulia on (R-luku), kamera "näkee" ne yhtä usein 8/8 pilvessä kuin
   selkeällä: läpäisy on kaikilla pilvisyyksillä 0,96–1,03 (95 %:n väli taulukossa). Syy ei ole laskuvirhe (riippumaton tarkistus,
   alla), vaan mittari: aineiston kirkkaus on vihreän 557,7 nm viivan keskiarvo noin 45°:n ympyrältä zeniitistä. Pilvikansi hajottaa
   revontulien valon tasaiseksi hehkuksi, ja lumi ja pilvi heijastavat sitä edestakaisin. Hehku on samaa vihreää viivaa, joten se jää
   taustan vähennyksen läpi ja keskiarvo pysyy lähes ennallaan. Ihminen näkee pilven läpi korkeintaan himmeän hehkun, ei revontulia.
   Aineistosta poistettiin vain alle 10 R:n kuvat (noin 0,9 %), ei pilvisiä kuvia (van de Kamp ym. 2026, JSWSC 16, 34).
2. **Suositus: `CLOUD_TRANSMIT` pysyy ennallaan** (päätöksen 34 lähtöarvot). Aineisto ei tue muutosta kumpaankaan suuntaan. Jos sitä
   käytettäisiin, läpäisy nousisi virheellisesti 1:een.
3. **Hyvä uutinen:** käyrä B (päätös 166) ei sisällä pilvien vaikutusta, koska kamera ei reagoi pilviin. Kaikista tunneista ja
   pelkistä selkeistä tunneista sovitetut käyrät ovat lähes samat (suhde 1,02). Pilvikerroin ei siis laske pilviä kahteen kertaan.
4. **Uusi havainto kalibroidusta prosentista (päätös 167), selkeät kuuttomat tunnit Kilpisjärvellä:** ennuste 20–40 % -> kamera näki
   revontulia vain 3 %:ssa tunneista, 40–50 % -> 17 %, 50–60 % -> 44 %, 60–80 % -> 74 %, 80–100 % -> 95 %. Prosentti on alapäässä liian
   suuri ja yläpäässä hieman liian pieni. Syy todennäköisesti käyrässä B: se sovitettiin kaikista minuuteista, myös kuutamoisista ja
   valaistuista pilvistä (raportissa mainittu 1–5 %:n pohja), mikä loivensi käyrää. Selkeistä kuuttomista tunneista sovitettu käyrä on
   jyrkempi (Kilpisjärvi ilta: leveys 0,32 vs. B:n 0,61; P(R = 30) noin 5 % vs. 17 %).
5. **Luokkarajat:** luokat erottelevat jo nyt hyvin. Kilpisjärvellä selkeinä tunteina Kohtalainen (15–39 %) näkyi 3 %:ssa ja Hyvä
   (≥ 40 %) 63 %:ssa tunneista; ovaalin luokat 15/45/80 antavat 5 % / 59 % / 95 %. Rajat kannattaa kuitenkin päättää vasta, jos
   käyrä B sovitetaan uudelleen (kohta 4), koska prosentit siirtyvät.

## Läpäisy pilvisyyden mukaan (molemmat asemat, kuuton, P(selkeä) ≥ 0,2)

| okta | tunteja | läpäisy | 95 % väli |
|---|---|---|---|
| 0 | 1261 | 1,00 | 0,99–1,01 |
| 1 | 343 | 0,96 | 0,88–1,01 |
| 2 | 241 | 1,00 | 0,93–1,05 |
| 3 | 290 | 1,01 | 0,96–1,07 |
| 4 | 490 | 1,01 | 0,97–1,06 |
| 5 | 409 | 0,99 | 0,93–1,04 |
| 6 | 486 | 1,03 | 0,97–1,08 |
| 7 | 1830 | 1,00 | 0,96–1,04 |
| 8 | 5133 | 1,00 | 0,96–1,03 |

Sama tulos asemittain, illalla ja aamulla, vakaalla pilvisyydellä, kuu mukana, minuuttitasolla ja eri rajauksilla (`lapaisy.json`, `ajot`).

## Menetelmä

- Kamera: Zenodo doi 10.5281/zenodo.19365681 (CC BY 4.0), KIL 2013–2024 ja SOD 2012–2021. "Näkyy" = jokin tunnin minuutti ≥ 2300 R
  (sama raja kuin käyrässä B); tunnille vähintään 45 kameraminuuttia. SOD:n taustan vähennys kuten `scripts/r-arkisto/analyysi.py`.
- R: Zenodo doi 10.5281/zenodo.19051454 (CC BY 4.0), tunnin suurin 10 s arvo. Ei riipu pilvistä.
- Pilvisyys: Ilmatieteen laitos (CC BY 4.0) n_man, Kilpisjärvi kyläkeskus (102016) ja Sodankylä Tähtelä (101932), tunnin alun ja lopun
  havaintojen keskiarvo. Automaattinen (ceilometri) havainto.
- Läpäisy T(k) = havaitut näkymiset / odotetut näkymiset selkeän taivaan käyrällä (logistinen ln R:stä, okta 0, asemittain, ilta/aamu).
  Epäsuora vakiointi: R:n jakauma saa olla eri pilvisyysluokissa erilainen. Bootstrap öittäin (200 kertaa).
- Koko ketju (`kokonaisuus.mjs`): sovelluksen oma `ovalChance` (mitattu Kp, GFZ) × läpäisy × pimeys vs. kamera, pimeät kuuttomat tunnit.
- Pimeä = Aurinko alle −6°, kuuton = Kuu laskenut tai alle 25 % valaistu.
- Skriptit `scripts/pilvikalibrointi/`, ajo väliaikaisella työnkululla GitHub Actionsissa (Zenodo ei vastaa Claude-ympäristöön).

## Riippumaton tarkistus (16.12.)

Erillinen agentti luki koodin ja paperin ja haki FMI:n dataa itse: ei laskuvirheitä, jotka tasoittaisivat tuloksen (aikojen kohdistus,
asemien erottelu, okta-keskiarvo, sovitus, odotusarvot, bootstrap ja rajaukset kunnossa). Tulkinta sama: tasainen läpäisy johtuu
mittarista (hajavalo pilven alla), ei pilvien todellisesta vaikutuksesta näkymiseen. Varmuus noin 85 %.

## Mistä läpäisy voitaisiin kalibroida

- Havaintoilmoitukset (ihmiset: näkyikö vai ei) + havaittu pilvisyys. Paras, mutta vaatii aineiston.
- Kamerakuvien rakenne (kontrasti, vaihtelu kuvassa), ei kirkkauden keskiarvo. Ei tässä aineistossa.
- Kirkkauden vaimeneminen pilven alla antaisi vain hajavalon ylärajan, ei näkymistä.

## Rajoitukset

- Vain kaksi asemaa (magneettinen leveys 64–66°). Mitattu Kp = täydellinen ennuste (koskee kohtaa 4).
- Kohdan 4 ennusteen ja havainnon määritelmät eroavat hieman: käyrä B = minuutin todennäköisyys tunnin suurimmalla R:llä, havainto =
  näkyikö jokin minuutti. Ero nostaisi havaittua, ei laskisi, joten alapään liian suuri prosentti on todellinen.

## Lisätarkistus 17.12.: onko vika vastausavaimessa B vai Kp-sovituksessa?

Kilpisjärvi, selkeät kuuttomat tunnit (1662 h), havainto = näkyikö jokin tunnin minuutti rajan yli. Puuttuvan pilvihavainnon bugi
korjattu (`kokonaisuus.mjs`: tyhjä kenttä luettiin selkeäksi). `kokonaisuus.json` -> `avain_B`.

| ennuste | B, 2300 R | sovellus, 2300 R | sovellus, 1000 R |
|---|---|---|---|
| 0–15 % | 1 % | – | – |
| 15–20 % | 10 % | 0 % (17 h) | 0 % (17 h) |
| 20–30 % | 10 % | 3 % | 12 % |
| 30–40 % | 26 % | 3 % | 17 % |
| 40–50 % | 25 % | 17 % | 34 % |
| 50–60 % | 45 % | 44 % | 62 % |
| 60–80 % | 65 % | 74 % | 88 % |
| 80–100 % | 96 % | 95 % | 98 % |

- Avain B on kohtuullinen: välillä 20–50 % se on noin 1,5–2,5 kertaa liian suuri, ääripäät osuvat. Se ei yksin selitä virhettä.
- Suurin virhe on Kp-sovituksessa: Kilpisjärvellä sovelluksen 20–40 % vastaa 3 %:a, vaikka B samoissa olosuhteissa antaa noin 10–25 %.
  Sovitus on tehty 11 aseman keskiarvona, ja Kp:n 3 tunnin jakso ei erottele tunteja.
- Kirkkausraja muuttaa kuvaa paljon: 1000 R:n rajalla (klassinen paljaan silmän raja) sovelluksen prosentti on lähellä oikeaa, vain
  hieman liian loiva (alapää liian suuri, yläpää liian pieni).
- Sodankylä: kaikki osumat selvästi pienempiä (taustan vähennys puuttuu lähdedatasta), ei käytetä johtopäätöksiin.

## Lisätarkistus 17.12. (2): kameran taustataso

Kilpisjärvi, selkeät (0–1/8) kuuttomat pimeät tunnit. Hiljaiset tunnit = FMI:n R-luku < 15. Kameran tunnin suurin lukema (45° keskiarvo):

| Hiljaiset tunnit | n | mediaani | 90 % | 95 % |
|---|---|---|---|---|
| R < 10 | 93 | 270 R | 642 R | 754 R |
| R < 15 | 185 | 292 R | 761 R | 1231 R |

Taustan (tähdet, ilmahehku, kohina) tunnin huippu on tavallisesti ~300 R ja yltää usein 700–1200 R:iin ilman revontulia. 500 R jää taustan sisään; datasta johdettu raja (95 %) on ~1200 R.

Sovellus vs. kamera (1662 h), havaittu osuus luokittain:

| Sovellus | 500 R | 1000 R | 1231 R | 2300 R |
|---|---|---|---|---|
| 20–30 % | 27 | 12 | 9 | 3 |
| 30–40 % | 39 | 17 | 12 | 3 |
| 40–50 % | 57 | 34 | 28 | 15 |
| 50–60 % | 81 | 62 | 56 | 43 |
| 60–80 % | 95 | 88 | 85 | 74 |
| 80+ % | 98 | 98 | 97 | 95 |
| Brier | 0,160 | 0,146 | 0,145 | 0,151 |

Johtopäätös: taustasta johdettu raja (~1200 R) ja 1000 R antavat lähes saman tuloksen ja parhaan osuvuuden. 500 R on taustakohinan tasolla (laskisi tähtitaivaankin "revontuliksi").

## Lisätarkistus 17.12. (3): tiukempi pimeys ja heikot revontulet

Hiljaisten tuntien (R < 15) tausta, KIL selkeät kuuttomat:

| Aurinko | hiljaisia h | mediaani | 90 % | 95 % | Brier 1000 R | Brier 95 %-raja | Brier 2300 R |
|---|---|---|---|---|---|---|---|
| < −6° | 185 | 292 R | 761 R | 1231 R | 0,146 | 0,145 | 0,151 |
| < −12° | 184 | 292 R | 761 R | 1231 R | 0,145 | 0,144 | 0,152 |
| < −18° | 152 | 290 R | 800 R | 1292 R | 0,145 | 0,146 | 0,158 |

Tausta ei muutu pimeyden rajasta (kamerakuvia on käytännössä vain hyvin pimeältä ajalta). Raja 1000–1300 R pysyy.

Heikot revontulet hiljaisilla tunneilla (aurinko < −12°): mediaani on kaikissa ryhmissä ~300 R, mutta yläpää on korkeampi magneettisen keskiyön ympärillä (MLT 21–03: 90 % 976 R, 95 % 1366 R) kuin muulloin (618 / 761 R), ja korkeampi kun R 5–15 kuin R < 5 (95 %: 1292 vs. 754 R). Osa "taustan" 800–1300 R:n huipuista on siis todennäköisesti heikkoja revontulia, joita magnetometri ei näe. Puhdas tausta ilman niitä on ~300 R, yläpää ~750 R.

## 1000 R -uudelleensovitus 17.12. (Pekan päätös 1000 R): EI otettu käyttöön

- Käyrä rajalla 1000 R sovitettu kuuttomista minuuteista ja tuntitasolla (`docs/raportit/r-arkisto-1000/`), Kp- ja Nyt-sovitukset
  uudelleen (`docs/raportit/kalibrointi-1000/`; OVATION-historia laskettu uudelleen, toistaa vanhan Nyt-taulukon täsmälleen).
- Kameran oma tausta: R lähes 0 -tunneillakin ~15 % tunneista ylittää 1000 R (KIL+ABK). R-arkiston kautta tämä siirtyy kaikille
  asemille: Nurmijärvellä 32 % pimeistä tunneista (2300 R: 17 %, julkaisun heikkojen kynnys A: 13 %).
- Suora tarkistus kameraa vastaan (KIL selkeät kuuttomat, 1000 R): uusi sovitus Brier 0,185 (sovellus 50–60 % -> näkyi 17 %),
  nykyinen 0,146. SOD 0,215 vs. 0,146. Uusi sovitus on selvästi huonompi.
- Johtopäätös: nykyiset arvot (sovitettu 2300 R:n avaimella) vastaavat jo hyvin kysymystä "onko taivaalla >= 1000 R revontulia"
  Kilpisjärven kameralla. Sovellusta ei muutettu.

## Nyt-välilehti kameraa vastaan (17.12.2026)

Kalibroitu Nyt-prosentti (`CAL.nyt`, `calNow`) itse lasketusta OVATION-historiasta (scripts/ovation-historia, `ovation-kil-sod.csv.gz`)
verrattuna kameraan rajalla 1000 R, selkeät (okta ≤ 1) kuuttomat tunnit, pimeyskerroin mukana.

| KIL (1656 h) | 20–30 % | 30–40 % | 40–50 % | 50–60 % | 60–80 % | 80+ % | Brier |
|---|---|---|---|---|---|---|---|
| Nyt kalibroitu | 17 % | 32 % | 53 % | 72 % | 89 % | 100 % | 0,175 |
| Tänä yönä (mitattu Kp) | 12 % | 17 % | 33 % | 62 % | 88 % | 98 % | 0,146 |

NOAA:n raaka-% suoraan: 6 % -> 24 %, 12 % -> 44 %, 17 % -> 73 %, 23 % -> 99 % (Brier 0,40).
SOD (kamera ilman taustan vähennystä): kalibroitu 37 % -> 20 %, 55 % -> 43 %, 70 % -> 68 %, 89 % -> 95 % (Brier 0,163).

Tulkinta: Nyt-prosentti osuu Kilpisjärvellä keskialueella (20–50 %) ja on yläpäässä varovainen (55 % -> 72 %, 70 % -> 89 %).
Sodankylässä päinvastoin keskialueella liian suuri. Raaka NOAA-% on 3–4x liian pieni, kuten aiemmin. Varaukset: OVATION on
itse laskettu (korrelaatio NOAA:n lokiin 0,83), ei NOAA:n oikeita arvoja; tarkistus tammikuussa omalla lokilla. Ei muutoksia sovellukseen.
