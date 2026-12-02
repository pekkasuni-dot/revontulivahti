# Hälytyssimulaatio 1 (2.12.2026)

Uudet hälytyssäännöt (päätökset 116–118) ajettuna haaran `halytys-fcm-tila` lokia vasten.
Skripti: `scripts/halytys-simulaatio.mjs` (vain lukee lokia).

## Aineisto

- 593 ajoa, 18.11. klo 00.05 UTC – 2.12. klo 08.35 UTC, 15 yötä (17.11.–1.12.), 1 008 ruutua, kaikki lähetystilassa.
- Toimeksiannossa mainittu 613 ajoa alkaen 17.11.: loki säilyy 14 vrk, joten 17.11. päivän rivit olivat jo poistuneet.
  Yöstä 17.11. on mukana vain aamuyö.
- Lokin hälytykset: 15 353, joista Bz 11 490 (75 %) ja Nyt 3 863. Bz-ehto oli voimassa 38 % ajoista.
- Bz-hälytysten OVATION-arvo: alle 8 % 3 768 kpl, 8–14 % 4 699, 15–25 % 2 832, vähintään 26 % 191.

## Kaksi menetelmää

- **A, koko alue.** Lokin lähetykset ovat ehdokkaita, jotka ajetaan uusien sääntöjen läpi ruutu kerrallaan
  (OVATION-raja luokittain, 2 mallia, 60 min väli, 2 h saman tyypin sisällä, yökatto 4).
- **B, seurantaruudut** (Rovaniemi, Kilpisjärvi, Utsjoki, Oulu). Lokissa on näille joka ajon OVATION, mallikohtainen
  mahdollisuus-%, pilvisääntö ja Bz-luokka, joten koko tilakone voidaan ajaa uudelleen ajo ajolta, myös Bz-tilan nollaus
  yön vaihtuessa. Vanhan säännön simulaatio osuu lähelle todellista lokia (Rovaniemi 12 vs. 14 Bz-hälytystä,
  Kilpisjärvi 19 vs. 21, Utsjoki 21 vs. 24), mikä kertoo menetelmän tarkkuuden.

## Tulokset A: Bz-ilmoitukset tilaajalle ruutua ja yötä kohti

Luokan tilaaja saa oman luokkansa ja tiukemmat. Mukana kaikki ruutuyöt (myös ne, joina ei tullut mitään).
Muoto: mediaani / 90 % / suurin, suluissa niiden öiden osuus, joina tuli vähintään yksi.

| Alue | Tilaaja | Ennen | Jälkeen |
|---|---|---|---|
| Koko alue | Herkkä | 0 / 3 / 7 (36 %) | 0 / 1 / 4 (26 %) |
| Koko alue | Normaali | 0 / 2 / 5 (26 %) | 0 / 0 / 3 (8 %) |
| Koko alue | Varma | 0 / 1 / 3 (18 %) | 0 / 0 / 1 (0,5 %) |
| Lappi (≥ 66° N) | Herkkä | 0 / 3 / 7 (44 %) | 0 / 2 / 4 (36 %) |
| Lappi | Normaali | 0 / 2 / 5 (35 %) | 0 / 1 / 3 (15 %) |
| Lappi | Varma | 0 / 1 / 3 (20 %) | 0 / 0 / 1 (1 %) |
| Alle 62° N | Herkkä | 0 / 2 / 5 (21 %) | 0 / 0 / 3 (8 %) |
| Alle 62° N | Normaali | 0 / 1 / 4 (15 %) | 0 / 0 / 1 (0,1 %) |
| Alle 62° N | Varma | 0 / 1 / 3 (12 %) | 0 / 0 / 0 (0 %) |

Vain ne ruutuyöt, joina Herkkä-tilaaja sai vähintään yhden Bz-ilmoituksen: ennen mediaani 2, 90 % 4, suurin 7;
jälkeen mediaani 1, 90 % 2, suurin 4.

Muut luvut:

- Lähetyksiä yhteensä 15 353 → 9 086 (−41 %). Bz 11 490 → 5 548 (h 4 164, n 1 307, v 77), Nyt 3 863 → 3 538.
- Kaikki ilmoitukset (Nyt + Bz) Herkkä-tilaajalle, suurin yössä: 9 → 4. Lapissa 90 % 4 → 3.
- Kolme ilmoitusta 90 minuutissa: 123 kertaa → 0.
- Bz-hälytykset alle 62° N: 1 837 → 473 (−74 %).
- Pelkät OVATION-rajat ilman tiheyssääntöjä: 11 585 lähetystä, Bz 7 722.

## Tulokset B: seurantaruudut, 15 yötä

| Ruutu | Bz-hälytyksiä: loki / vanha sim. / uusi | Öitä ilman Bz-hälytystä: loki / vanha sim. / uusi | Öitä ilman mitään ilmoitusta: loki / uusi | Suurin määrä yössä (Herkkä): loki / uusi |
|---|---|---|---|---|
| Rovaniemi | 14 / 12 / 8 (h 6, n 2, v 0) | 9 / 9 / 9 | 9 / 8 | 5 / 4 |
| Kilpisjärvi | 21 / 19 / 10 (h 7, n 3, v 0) | 5 / 6 / 8 | 5 / 6 | 7 / 4 |
| Utsjoki | 24 / 21 / 10 (h 8, n 2, v 0) | 6 / 7 / 7 | 6 / 7 | 8 / 4 |
| Oulu | 8 / 7 / 3 (h 2, n 1, v 0) | 11 / 12 / 13 | 11 / 12 | 5 / 4 |

Vastaus kysymykseen "montako yötä jää kokonaan ilman Bz-hälytystä": Rovaniemi 9 / 15 (ennallaan), Kilpisjärvi 8 / 15
(ennen 5–6), Utsjoki 7 / 15 (ennen 6–7).

## Huomio: Varma-luokan Bz-hälytys lähes katoaa

Rajalla 26 % Varma-aiheeseen olisi lähtenyt koko alueella 77 Bz-hälytystä 15 yössä (ennen 3 652), eikä yhtään
neljään seurantaruutuun. Vain 191 lokin 11 490 Bz-hälytyksestä (1,7 %) osui ruutuun, jossa OVATION oli vähintään 26 %.
Aineistossa ei ollut yhtään voimakasta yötä (Nyt-hälytys ei kertaakaan yltänyt Varma-luokkaan 40 %), joten luku kuvaa
hiljaisia ja kohtalaisia öitä. Varma-tilaaja saa Bz-ennakon siis vain selvästi aktiivisena yönä. Jos tämä on liian
tiukka, raja on yksi luku asetuksissa (`FCM_ALERT_CFG.coming.ovationMin.v`).

## Yökatto 4

**Päätös 2.12.2026 (Pekka): katto ei koske Varma-tasoa.** Katto lasketaan ruudun Herkkä- ja Normaali-lähetyksistä
yhteensä (Herkkä-tilaaja saa molemmat aiheet). Varma-lähetystä (Nyt tai Bz) ei lasketa kattoon eikä katto estä sitä;
60 min väli ja saman tyypin 2 h raja koskevat sitä kuten ennenkin. Asetus `nightMax: {h: 4, n: 4}`.

Peruste simulaatiosta: jos katto olisi koskenut myös Varma-tasoa, se olisi estänyt 19 Varma-ilmoitusta 77:stä, kaikki
yönä 18.–19.11. (Bz-hälytyksiä, 16 Lapissa ja 3 välillä 62–66° N; OVATION 26–34 %). Seurantaruuduissa estoja 0.
Vertailuna Herkkä-tason estoja 282 ja Normaali-tason 266.

Päätöksen vaikutus samassa simulaatiossa (Varma katon ulkopuolella):

- Lähetyksiä yhteensä 9 103 (kaikkia koskevalla katolla 9 086). Varma-aiheeseen 87 Bz-ilmoitusta (77): osa
  19:stä jää yhä 60 min välin taakse.
- Katon estot: Herkkä 275, Normaali 263, Varma 0.
- Herkkä-tilaajan suurin ilmoitusmäärä yössä 6 (4 + enintään 2 Varma-tasoa); mediaani ja 90 % ennallaan (0 / 2,
  Lapissa 0 / 3). Yläpuolen taulukot on laskettu kaikkia koskevalla katolla; ero on vain tämä.

Muut tutkitut vaihtoehdot: porrastettu katto h 2 / n 3 / v 4 (Varma-estoja 0, mutta Herkkä-estoja 2 281) ja katto
ilman OVATION-rajoja (Varma-estoja 349 kaikkia koskevalla katolla).

## Kahden mallin vaatimus (Nyt-hälytys)

Vaatimus olisi poistanut 169 Nyt-hälytystä 3 863:sta (4 %), kaikki yönä 28.–29.11. kahdessa peräkkäisessä ajossa
(28.11. klo 23.35 UTC 166 kpl = ajon kaikki hälytykset, 29.11. klo 00.05 UTC 3 kpl). HARMONIE (12 h), ICON-EU (15 h)
ja IL (11 h) olivat yli ikärajan, joten ainoa saatavilla oleva malli oli 18 h vanha ECMWF-ajo. Alueet: Lappi 142,
62–66° N 27, alle 62° N 0; luokat Herkkä 98, Normaali 71. Muina öinä vaatimus ei olisi poistanut yhtään hälytystä.

## Miltä osin loki ei riitä tarkkaan toistoon

1. **Lokissa on vain lähteneet hälytykset** (menetelmä A). Vanhan säännön estämiä hälytyksiä ei näy, joten kolme
   vaikutusta puuttuu, ja kaikki ne lisäisivät uusien sääntöjen lähetyksiä hieman:
   - Bz-hälytys, jonka OVATION-raja nyt estää, jää odottamaan ja lähtee myöhemmin, jos OVATION nousee Bz-ehdon ollessa
     voimassa. Ruudun OVATION myöhemmissä ajoissa ei ole lokissa.
   - Nyt-hälytys saa nyt lähteä 60 min Bz-hälytyksen jälkeen (ennen 2 h). Ne Nyt-hälytykset, jotka Bz esti, eivät ole lokissa.
   - Bz-tilan nollaus yön vaihtuessa tuo hälytyksiä iltoihin, joina Bz oli etelässä jo aamulla. Näitä ei ollut lokissa
     lainkaan (se oli vika K1).
   Menetelmä B sisältää nämä kolme seurantaruuduille; siinä Nyt-hälytysten määrä nousi hieman (esim. Rovaniemi 7 → 8).
2. **Menetelmä B käyttää nykyhetken pilvisääntöä.** Oikea Bz-ehto käyttää +30…+60 min parasta hetkeä. Tämä selittää
   suurimman osan erosta todellisen lokin ja vanhan säännön simulaation välillä.
3. **Lokin OVATION on pyöristetty kokonaisluvuksi.** Rajan 8 / 15 / 26 % kohdalla ±0,5 %-yksikön epävarmuus.
4. **Säännöt muuttuivat jakson aikana:** 21.11. OVATIONin tuoreusvaatimus ja 22.11. pilvisääntö mediaaniksi (päätös 74).
   Ennen–jälkeen-vertailun "ennen" on siis osin vanhemmilla säännöillä tuotettua.
5. **Ensimmäinen yö (17.11.) on vajaa** ja viimeinen (1.12.) päättyy aamuun 2.12.
6. **Tilaajamäärää ei tiedetä.** Luvut ovat lähetyksiä ruutuihin, eivät käyttäjien saamia ilmoituksia: palvelin ei tiedä,
   onko aiheella tilaajia.
7. **Lukuero toimeksiantoon:** toimeksiannon 11 ilmoitusta yössä ja 127 kolmen ryppään tapausta on laskettu pidemmästä
   lokista; tässä aineistossa vastaavat luvut ovat 9 ja 123.
