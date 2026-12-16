# Yhteinen mahdollisuusprosentti: takautuva kalibrointi (päätökset 125 ja 166), 16.12.2026

Totuus: Ilmatieteen laitoksen R-luku (IMAGE, Zenodo, CC BY 4.0), 11 asemaa, pimeät tunnit (aurinko < −6°) 2000–2025,
838 520 tuntia. A = tunnin suurin R ≥ aseman kynnys (HAN 63, MUO 75, KEV 55, muut 60); B = kameradatan liukuva käyrä
P(vihreä ≥ ~2,3 kR | R), ilta/aamu erikseen. Kuva: `kalibrointi-nyt-kp.png`.

## Nyt-välilehti (OVATION)
- OVATION Prime 2010 laskettu itse OMNI2-tuntidatasta (`scripts/ovation-historia/`). Laskenta = alkuperäinen NOAA/JHU-koodi
  (GDL-ajo, 368 ruudukkoa, 0 eroa). NOAA:n julkaisemaan arvoon (kpcal-loki 11.–21.11.2026): korrelaatio 0,83, keskiero 3 %-yks.
- Muunnos energiavuo -> NOAA-% isotonisena (pimeät rivit, pyöristys kokonaisluvuksi): `tarkistus-noaa.json` (`isotoninen`).
- Tulos (taulukko alla): NOAA:n luku on mahdollisuutena 3–4 kertaa liian pieni. NOAA 10 % -> näkyi 41 % (A) / 38 % (B) tunneista.
- Brier (pienempi parempi): NOAA sellaisenaan 0,309 (A) / 0,190 (B), perustaso 0,244 / 0,130, kalibroitu 0,172 / 0,080.
  Ristiintarkistus (parittomat/parilliset vuodet) antaa saman parannuksen -> ei ylisovitusta.
- Suositus: muunnos taulukkona (NOAA-% -> %), lineaarinen interpolointi. Logistinen käyrä ln(1+NOAA):sta ei seuraa muotoa
  (tasanne 6–12 %). Yli 26 %:n arvoja ei voi erotella (historiamuunnoksen yläraja) -> 26+ = ylin arvo.

| NOAA % | tunteja | A % | B % |
|---|---|---|---|
| 2 | 157889 | 7 | 12 |
| 3 | 17431 | 14 | 18 |
| 4 | 56853 | 19 | 22 |
| 5 | 112574 | 28 | 28 |
| 6 | 16985 | 35 | 33 |
| 7 | 18867 | 36 | 34 |
| 8 | 56268 | 38 | 35 |
| 9 | 12502 | 40 | 37 |
| 10 | 30208 | 41 | 38 |
| 11 | 59204 | 42 | 39 |
| 12 | 10843 | 45 | 41 |
| 13 | 23636 | 48 | 44 |
| 14 | 19489 | 50 | 46 |
| 15 | 16131 | 54 | 50 |
| 16 | 16954 | 56 | 51 |
| 17 | 44692 | 63 | 57 |
| 18 | 24255 | 71 | 64 |
| 19 | 16945 | 76 | 68 |
| 20 | 14681 | 80 | 71 |
| 21 | 13116 | 84 | 74 |
| 22 | 17195 | 87 | 78 |
| 23 | 19605 | 91 | 82 |
| 24 | 14491 | 94 | 85 |
| 25 | 12484 | 96 | 88 |
| 26 | 35222 | 98 | 93 |

## Tänä yönä / 7 vrk (Kp, ovaalimalli 1.1)
- Sovelluksen nykyinen arvio on liian pieni koko alueella (kuva, oikea paneeli): sovellus 37 % -> näkyi 62 % (A) / 55 % (B).
- Uudelleenkalibrointi ovaalin syvyydestä δ: `sovitus-kp.json` (`uusi`, δ-taulukko). Brier A 0,184 -> 0,151 (ilta/aamu 0,141), B 0,083 -> 0,059.
- **Varaus:** historiassa käytetty mitattua Kp:tä (= täydellinen ennuste). Kp lasketaan magnetometreistä kuten R, joten tulos on
  liian hyvä verrattuna oikeaan Kp-ennusteeseen. Ennusteen virhe on otettava huomioon ennen käyttöä (ennustelokista).

## Riippumaton koodikatselmus ja korjaukset (16.12.)
Korjattu: aikaleimat (sovitus_nyt), O(n²)-perustaso (sovitus.mjs), NOAA-lattia ~1,8 % (isotoninen muunnos), ilta/aamu sovelluksen
AACGM-MLT:llä, pmax vapaa myös Kp-sovituksessa, asemaluettelon luku, puuttuva Kp (−1).
Avoimet (vaikutus arvioitu pieneksi tai keskisuureksi, tarkistetaan ennen julkaisua): B-käyrä KIL+ABK:sta sovelletaan muille
asemille samalla R-asteikolla; tunnin maksimi 10 s R-arvoista vs. käyrän minuuttikeskiarvo; AACGM-leveys vuoden 2027 taulukosta
koko jaksolle; hämärätunnit (−6…−12°) mukana; vuodenvaihteen aurinkotuuliviive.
Tammikuu: oma R-loki + NOAA:n oikeat arvot -> tarkistetaan muunnos reaaliaikaisilla NOAA-arvoilla.
