# R-arkisto: jyrkkä raja (A) vs. liukuva käyrä (B), päätös 166

16.12.2026. Skriptit `scripts/r-arkisto/` (ajo.sh lataa, analyysi.py laskee, raportti.py tekee taulukot), tulokset `tulokset.json`.
Raakadata (~1,5 Gt pakattuna) ei ole repossa; ajettu GitHub Actionsissa, koska Zenodo ei vastaa Claude-ympäristöön.

## Tulos lyhyesti

1. **Avaimet ovat samaa mieltä rajan paikasta.** Kameradatasta (Kilpisjärvi + Abisko, 2,5 milj. minuuttia) laskettu käyrä ylittää 50 %
   iltapuolella R ≈ 66:ssa, eli julkaisun oletusraja 60 on oikealla kohdalla. Kilpisjärven iltakäyrä ylittää 50 % kohdassa R ≈ 58.
2. **Käyrä on loiva, ei porras.** Iltapuolella P(näkyy) on 16 % kohdassa R = 30, 45 % kohdassa R = 60 ja 71 % kohdassa R = 100.
   Jyrkkä raja antaa 0 % tai 100 %.
3. **Suurin ero on aamussa.** Klo 05–12 MLT samalla R:llä näkyy paljon harvemmin: 50 % vasta noin R = 111. Pimeistä aamutunneista A sanoo
   "näkyy" Kilpisjärvellä 51 %:lle, B keskimäärin 34 %. Illalla avaimet ovat lähes samat (58 % / 56 %).
4. **Kp-kalibrointi eroaa.** Pimeinä tunteina A nousee Lapin asemilla Kp 3:ssa jo 85–95 %:iin ja Kp 4:ssä 97–99 %:iin.
   B pysyy loivempana (Kp 3: 72–81 %, Kp 4: 88–92 %) ja on hiljaisella säällä (Kp 0) hieman korkeampi (8–14 % vs. 2–10 %).
   Prosentin sovitus antaa siis A:lla jyrkemmän ja itsevarmemman käyrän kuin B:llä.
5. **Islanti:** arkistossa on Leirvogur (LRV, mag. lev. 65,0°), mutta vain 2023–2024, ja siitä 21 % on katkoja. Sen tulokset ovat linjassa
   Lapin asemien kanssa, mutta aineisto on liian lyhyt omaksi sovitukseksi.
6. **Lisenssit:** molemmat Zenodo-aineistot CC BY 4.0 (sallii kaupallisen käytön mainiten), Kp GFZ Potsdam CC BY 4.0.

**Suositus:** B ilta/aamu-jaolla ensisijaiseksi vastausavaimeksi, A rinnalle tarkistukseksi. Perustelut: B kuvaa sitä, mitä silmä näkee
(aamun himmeät, diffuusit revontulet nostavat R:ää näkymättä), ja se antaa sovituksen todennäköisyyksiä eikä kyllä/ei-tunteja.
Molemmat avaimet ovat jo laskettu samoille tunneille, joten valinnan voi tehdä myöhemmin ilman uutta ajoa.

## Kuvat

![Näkyykö revontulia R-luvun mukaan](kayra-r.png)

![Osuus pimeistä tunneista Kp:n mukaan, avaimet A ja B](kp-avaimet.png)

Kuvat tekee `scripts/r-arkisto/kuvat.py` tulokset.json:sta.

## Menetelmä

- **R**: Zenodo doi 10.5281/zenodo.19051454 (van de Kamp ym. 2026, JSWSC 16, 34), 10 s näytteet 2000–2025, 54 IMAGE-asemaa.
  Arkistossa ei ole NaN-arvoja; vähintään 12 h yhtäjaksoiset nollat tulkittiin mittauskatkoiksi (taulukon sarake "katkot").
- **Kamera**: Zenodo doi 10.5281/zenodo.19365681, vihreä 557,7 nm, kalibroitu (R), kuvan keskiosa. Mediaani minuutille, R = saman
  minuutin kuuden näytteen keskiarvo. Raja 2300 R (heikot revontulet maaseudun taivaalla), herkkyys 1000 ja 2700 R.
  SOD:n kirkkaudesta ei ole vähennetty taustaa; vähennettiin yön 5. persentiili, ja SOD jätettiin käyrästä B pois (vain vertailuun).
- **Käyrä B**: logistinen ln R:n funktiona, suurin uskottavuus, yläraja vapaa. Ilta = MLT 12–05, aamu = MLT 05–12.
  MLT on likiarvo (paikallinen aurinkoaika + 1 h, tarkkuus noin ½ h).
- **Tunnit**: pimeä = Auringon korkeus aseman kohdalla alle −6° (sama kuin sovelluksen `SUN_DARK_DEG`), vähintään 80 % näytteistä.
  A = tunnin suurin R ≥ aseman kynnys (HAN 63, MUO 75, KEV 55, muut 60). B = käyrän arvo tunnin suurimmassa R:ssä (illan tai aamun käyrä).
- **Kp**: GFZ Potsdam, 3 h jakso, luokka k = k−⅓ … k+⅓.

## Rajoitukset

- Kameradata on vain magneettisilta leveyksiltä 64–66° (Kilpisjärvi, Abisko). Käyrää ei ole tarkistettu etelämpänä (Hankasalmi 58,7°).
- Kamerakäyrässä on hiljaisella säällä 1–5 %:n pohja (kuu, hämärä, valaistut pilvet). Logistinen sovitus jättää sen pois.
- Puolipilviset kuvat tekevät käyrästä hieman pessimistisen; aineistoa ei ole suodatettu pilvien mukaan tässä analyysissä.
- R ja kamera kuvaavat aseman yläpuolista taivasta, eivät pohjoisen horisontin revontulia. Koskee molempia avaimia.
- Norjan rannikkoasemia ei ole vielä käsitelty (maaperän johtavuus muuttaa R:n tasoa).

## Taulukot

### Käyrä B (KIL+ABK) ja vertailukäyrät

| Ryhmä | R, jolla P = 50 % | P(R=30) | P(R=60) | P(R=100) | yläraja | minuutteja |
|---|---|---|---|---|---|---|
| kaikki | 87 | 15 % | 36 % | 56 % | 100 % | 3 919 965 |
| ilta | 78 | 17 % | 40 % | 60 % | 100 % | 3 163 680 |
| aamu | 155 | 8 % | 20 % | 34 % | 98 % | 756 285 |
| KIL | 65 | 19 % | 46 % | 69 % | 99 % | 1 451 561 |
| KIL_ilta | 58 | 22 % | 51 % | 74 % | 100 % | 1 155 215 |
| KIL_aamu | 101 | 12 % | 29 % | 48 % | 96 % | 296 346 |
| ABK | 80 | 6 % | 30 % | 62 % | 96 % | 1 046 967 |
| ABK_ilta | 74 | 8 % | 35 % | 68 % | 97 % | 844 631 |
| ABK_aamu | 108 | 2 % | 13 % | 35 % | 78 % | 202 336 |
| SOD | 152 | 15 % | 27 % | 39 % | 100 % | 1 421 437 |
| SOD_ilta | 131 | 17 % | 30 % | 43 % | 100 % | 1 163 834 |
| SOD_aamu | 606 | 7 % | 12 % | 18 % | 100 % | 257 603 |
| B | 72 | 14 % | 40 % | 66 % | 99 % | 2 498 528 |
| B_ilta | 66 | 16 % | 45 % | 71 % | 100 % | 1 999 846 |
| B_aamu | 111 | 8 % | 23 % | 42 % | 93 % | 498 682 |
| B, raja 2700 R | 85 | 10 % | 32 % | 57 % | 98 % | |
| B, raja 1000 R | 31 | 49 % | 74 % | 86 % | 100 % | |

### Havaittu osuus R-luokittain (vihreä >= 2,3 kR)

| R | B | B_ilta | B_aamu | KIL | ABK | SOD |
|---|---|---|---|---|---|---|
| 0-5 | 3 % | 3 % | 3 % | 5 % | 0 % | 7 % |
| 5-10 | 1 % | 1 % | 2 % | 2 % | 0 % | 6 % |
| 10-15 | 1 % | 1 % | 2 % | 2 % | 0 % | 6 % |
| 15-20 | 3 % | 3 % | 2 % | 5 % | 1 % | 7 % |
| 20-30 | 8 % | 9 % | 5 % | 11 % | 3 % | 8 % |
| 30-40 | 16 % | 19 % | 8 % | 22 % | 9 % | 10 % |
| 40-50 | 27 % | 31 % | 13 % | 33 % | 18 % | 13 % |
| 50-60 | 37 % | 42 % | 20 % | 43 % | 28 % | 18 % |
| 60-75 | 48 % | 53 % | 29 % | 53 % | 40 % | 25 % |
| 75-100 | 61 % | 66 % | 40 % | 66 % | 54 % | 34 % |
| 100-130 | 74 % | 78 % | 51 % | 77 % | 68 % | 47 % |
| 130-170 | 82 % | 86 % | 59 % | 84 % | 78 % | 56 % |
| 170-220 | 88 % | 91 % | 68 % | 89 % | 85 % | 65 % |
| 220-300 | 92 % | 94 % | 75 % | 93 % | 90 % | 72 % |
| 300-400 | 94 % | 96 % | 81 % | 95 % | 94 % | 79 % |
| 400-550 | 96 % | 98 % | 85 % | 96 % | 96 % | 85 % |
| 550-800 | 97 % | 98 % | 88 % | 97 % | 97 % | 90 % |
| 800-1200 | 98 % | 99 % | 91 % | 97 % | 99 % | 94 % |
| 1200-5000 | 99 % | 100 % | 91 % | 98 % | 100 % | 95 % |

### Pimeät tunnit asemittain: A (jyrkkä raja) ja B (liukuva käyrä)

| Asema | mag. lev. | kynnys | pimeitä tunteja | A | B | ilta A / B | aamu A / B | B kun A=1 | B kun A=0 | A=1 mutta B<50 % | katkot |
|---|---|---|---|---|---|---|---|---|---|---|---|
| KIL | 65.9 | 60 | 82 944 | 57 % | 52 % | 58 % / 56 % | 51 % / 34 % | 81 % | 14 % | 10 % | 5.7 % |
| ABK | 65.3 | 60 | 84 233 | 55 % | 50 % | 57 % / 54 % | 48 % / 32 % | 80 % | 14 % | 10 % | 0.3 % |
| SOD | 63.9 | 60 | 84 693 | 47 % | 43 % | 49 % / 47 % | 39 % / 27 % | 78 % | 13 % | 12 % | 0.1 % |
| MUO | 64.7 | 75 | 81 302 | 45 % | 47 % | 48 % / 52 % | 37 % / 30 % | 83 % | 17 % | 6 % | 7.8 % |
| KEV | 66.3 | 55 | 83 981 | 61 % | 53 % | 62 % / 58 % | 55 % / 35 % | 78 % | 13 % | 14 % | 2.8 % |
| HAN | 58.7 | 63 | 85 146 | 17 % | 20 % | 18 % / 23 % | 12 % / 11 % | 70 % | 11 % | 13 % | 7.1 % |
| LRV | 65.0 | 60 | 5 030 | 50 % | 49 % | 51 % / 53 % | 48 % / 34 % | 77 % | 20 % | 13 % | 20.8 % |

### Osuus pimeistä tunneista Kp:n mukaan, A / B

| Kp | KIL | ABK | SOD | MUO | KEV | HAN | LRV |
|---|---|---|---|---|---|---|---|
| 0 | 7 % / 12 % | 6 % / 11 % | 3 % / 8 % | 2 % / 10 % | 10 % / 14 % | 0 % / 4 % | 2 % / 18 % |
| 1 | 36 % / 35 % | 32 % / 32 % | 20 % / 23 % | 19 % / 28 % | 42 % / 37 % | 2 % / 8 % | 20 % / 28 % |
| 2 | 72 % / 61 % | 69 % / 58 % | 55 % / 48 % | 54 % / 54 % | 77 % / 62 % | 8 % / 16 % | 61 % / 52 % |
| 3 | 94 % / 81 % | 92 % / 79 % | 86 % / 72 % | 85 % / 76 % | 95 % / 81 % | 28 % / 31 % | 88 % / 75 % |
| 4 | 99 % / 92 % | 99 % / 91 % | 97 % / 88 % | 97 % / 89 % | 99 % / 91 % | 64 % / 54 % | 98 % / 90 % |
| 5 | 100 % / 95 % | 100 % / 95 % | 100 % / 94 % | 98 % / 93 % | 100 % / 95 % | 88 % / 74 % | 99 % / 94 % |
| 6 | 100 % / 96 % | 100 % / 96 % | 99 % / 96 % | 99 % / 95 % | 100 % / 96 % | 97 % / 88 % |  |
| 7 | 100 % / 97 % | 100 % / 97 % | 100 % / 97 % | 100 % / 97 % | 100 % / 97 % | 99 % / 95 % |  |
| 8 | 100 % / 98 % | 100 % / 98 % | 100 % / 98 % | 100 % / 98 % | 100 % / 97 % | 99 % / 96 % |  |

## Seuraavaksi

Kp-pohjaisen ovaalimallin takautuva sovitus historiallista Kp:tä vasten molemmilla avaimilla (päätös 125, askel 4), paikkojen liitos
lähimpään asemaan. Ajo uudelleen: `.github/workflows/r-arkisto-selvitys.yml` löytyy tämän haaran historiasta (poistettu ennen mainia).
