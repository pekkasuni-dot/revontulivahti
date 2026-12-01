# Kohdepaikkojen esilaskenta (Aurora Atlas Guide)

> **Tauko 1.12.2026:** koko Lapin ajoa ei tehdä toistaiseksi. Pistokokeessa paikkoja oli liikaa, ja ainakin yksi osui
> keskelle kasvihuoneita: rakennukset eivät ole mukana näkymälaskennan pintamallissa (korkeusmalli + puuston pituus).
> Pekka testaa parempaa pintamallia (latvusmalli + rakennukset tai pistepilvi), ja säännöt voivat muuttua.

Laskee revontulien katselupaikat koko Lapin maakunnalle ARCHITECTURE.md §9.5:n säännöillä (päätökset 112, 113, 117 ja 118;
QGIS-laskenta v3: horisontti ≤ 10°, sektori ≥ 120°).
Ajetaan Pekan koneella, ei GitHubissa. Tulos viedään R2:een vasta, kun Pekka on tarkistanut sen.

## Mitä tarvitaan
- Python, jossa on GDAL ja numpy. Helpoin: **OSGeo4W Shell** (tulee QGISin mukana, Käynnistä-valikko > QGIS > OSGeo4W Shell).
- MML:n API-avain ympäristömuuttujassa `MML_API_KEY`.
- VIIRS-tiedosto. Oletuspolku on
  `C:/Users/Pekka/Documents/QGIS/Aurora_kohdepaikat/data/VNL_npp_2025_global_vcmslcfg_v2_c202604011200.average_masked.dat.tif.gz`
  (muu polku valinnalla `--viirs`).
- Levytilaa työkansioon noin 30–40 Gt (arvio). Työkansio on oletuksena `pipeline/kohdepaikat/tyo/` (ei repoon);
  muu paikka valinnalla `--tyo D:/kohdepaikat` tai ympäristömuuttujalla `KOHDEPAIKAT_TYO`.

## Käynnistys (OSGeo4W Shell)

```bat
cd C:\polku\revontulivahti\pipeline\kohdepaikat
set MML_API_KEY=tähän-avain

rem 1. Testit ilman verkkoa (muutama sekunti)
python testit.py

rem 2. Kokeile jokaista aineistolähdettä pienellä pyynnöllä (noin minuutti)
python aja.py tarkista-lahteet

rem 3. Rovaniemen testialue ja vertailu QGIS-laskentaan v3 (taso ehdokaspaikat_v3; myös kohdepaikat_v3.geojson käy)
python aja.py aja --alue rovaniemi --vertaa C:\Users\Pekka\Documents\QGIS\Aurora_kohdepaikat\data\aurora_rovaniemi.gpkg

rem 4. Koko Lappi yön yli. TAUOLLA (1.12.2026): ei ajeta ennen kuin Pekka antaa luvan.
python aja.py aja --alue lappi
```

Omat revontulipaikat luetaan vertailun GeoPackagesta tasosta `omat_paikat`. Jos ne ovat toisessa tiedostossa, anna se
valinnalla `--omat C:\Users\Pekka\Documents\QGIS\Aurora_kohdepaikat\data\<tiedosto>.gpkg` (taso `omat_paikat`; muu taso
valinnalla `--omat-taso`). GeoJSON käy myös.

Vaiheen 3 lopussa loki tulostaa vertailun (toimeksianto A7):
1. määrät lähteittäin (QGIS v3: 4 469 paikkaa, 4 288 aukean reunaa, 181 pysähdyspaikkaa)
2. osuus QGIS-pisteistä, joille löytyy skriptin piste alle 100 m:n päästä
3. pisteiden erotus samoilla paikoilla: mediaani ja 90. persentiili
4. `talvitie`-jakauma (QGIS: 860 / 3 609)
5. omien revontulipaikkojen osumat alle 300 m (QGIS: 9/10). Jokaisesta paikasta, jota skripti ei löydä, tulostuu selvitys:
   korkeus, puuston pituus, puuttoman alan osuus 200 m:n ruudussa, aukean tyyppi ja 300 m:n säteellä olevien ehdokkaiden määrä
   jokaisen karsintavaiheen jälkeen. Siitä näkee, missä vaiheessa paikka putosi (esim. Perunkajärventien hakkuuaukio:
   jos `puusto_m` on yli 2, aukio puuttuu vuoden 2023 puustoaineistosta).

Liitä tämä lokin osa (`tyo/loki_rovaniemi.txt`, rivistä "=== VERTAILU" loppuun) Claudelle. Suuret erot selvitetään ennen
koko Lapin ajoa: säädä `asetukset.py`:tä ja aja vaihe 3 uudelleen (aineistot tulevat välimuistista, uusi ajo kestää minuutteja).
Uudet näköalapaikat haetaan OSM:stä omana hakunaan; vanhat OSM-palat kelpaavat välimuistista. Digiroadin hoitoluokat haetaan
kerran uudelleen (tiedosto `hoitoluokat.geojsonl`, kaikki arvot tallessa).

## Jatkaminen ja virheet
- Ajon voi keskeyttää (Ctrl+C) ja käynnistää samalla komennolla uudelleen. Valmiit ruudut ohitetaan, ja ladatut
  aineistot luetaan välimuistista (`tyo/valimuisti/`).
- Yhden ruudun virhe ei pysäytä ajoa. Virhe kirjataan lokiin ja tiedostoon `tyo/tulos/<alue>/ruudut/<ruutu>.json.virhe.txt`.
  Sama komento uudelleen laskee vain puuttuvat ruudut.
- Jos `asetukset.py`, `laskenta.py` tai `viirs.py` muuttuu, ruudut lasketaan uudelleen (aineistoja ei haeta uudelleen).
- Loki: `tyo/loki_<alue>.txt` ja sama ruudulle. Jokaisen ruudun jälkeen loki näyttää arvion jäljellä olevasta ajasta.

## Tulos
- `tyo/tulos/lappi/kohdepaikat_lappi_<pvm>.geojson`: sovelluksen tiedosto, WGS84, vain sovelluksen kentät. **R2:een
  (`guide/`) vasta, kun Pekka on tarkistanut sen; Pekka vie sen itse.**
- `tyo/tulos/lappi/kohdepaikat_lappi_<pvm>_tarkka.geojson`: samat pisteet kaikilla kentillä (tarkistus QGISissä, vertailu).
- `tyo/tulos/lappi/yhteenveto_lappi.csv`: ruuduittain ehdokkaiden määrä, kesto ja karsintojen määrät (avautuu Excelissä).
- Rovaniemen testi vastaavasti kansiossa `tyo/tulos/rovaniemi/`.

Sovelluksen kentät (samat nimet ja tekstit kuin QGIS-viennissä): `pisteet` (kokonaisluku), `lahde` (aukean reuna /
levähdysalue / parkkipaikka / laavu / kota / tulipaikka / katos / näköalapaikka), `nimi`, `sektori_deg` (leveys °),
`sektori_suunta` (sektorin keskisuunta 0–360°, myötäpäivään pohjoisesta), `aukea` (vesistö / avosuo / pelto / niitty /
muu avoin alue / tunturi / hakkuuaukio / "-"), `tie_m`, `tieyhteys` ("Talvihoidettu tie" / "Yksityistie tai metsäautotie –
aurauksesta ei tietoa"), `talvitie` (0/1), `laavu_m` ja `pysakointi_m` (3000 = ei löytynyt), `asunto_m` (katto 2000),
`katuvaloalue` (0/1), `kajo`, `kajo_vahennys` (0–20).
Tarkistuskentät vain `_tarkka`-tiedostossa: `id`, `laavu_nimi`, `horisontti` (sektorin keskiarvo °), `viirs`, `p_sektori`,
`p_aukea`, `p_tie`, `p_laavu`, `pohjoinen` (1 = laskettu koko kehän säännöllä), `ruutu`.

## Kesto (arvio)
- Laskenta: 62 ruutua, mitattu noin 10 s ruutua kohden keksityllä aineistolla; oikealla aineistolla arviolta 1–5 min.
- Lataukset ratkaisevat. Ensimmäinen ajo arviolta 8–14 tuntia koko Lapille (korkeusmalli noin 5 Gt ja maastotietokannan
  kohteet rajapinnasta sivu kerrallaan). Tarkempi arvio tulee Rovaniemen testistä: se lataa 6 ruudun aineistot,
  ja loki näyttää keston ruuduittain. Rovaniemen testi kestää arviolta 1–2 tuntia.
- VIIRS: gzip-virran läpikäynti kerran, arviolta 5–15 min. Sen jälkeen Lapin kaistale on välimuistissa.
- OSM (Overpass) haetaan 30 palana ennen ensimmäistä ruutua. Palvelin on usein ruuhkainen: GitHubista kokeiltuna
  16 palaa vei 38 min. Skripti yrittää uudelleen kolmelta palvelimelta, ja haetut palat säilyvät välimuistissa.

## Menetelmä lyhyesti
1. Lappi jaetaan 50 × 50 km ruutuihin (ETRS-TM35FIN), joissa on 3 km reunavara. Laskentahila 10 m.
2. Pintamalli = MML korkeusmalli 10 m + Luke VMI 2023 puuston keskipituus.
3. Avoimet alueet rasteriksi: maastotietokannan pelto, puuton suo, vesistö, niitty, avoin metsämaa ym. sekä puuton metsämaa
   puustoaineistosta (keskipituus < 2 m: tunturi yli 400 m:n korkeudessa, muuten hakkuuaukio). Ehdokas = aukean eteläreunan pikseli 50 m välein (vesistöllä rantapikseli), tie ≤ 300 m, ei taajamassa.
4. Pysähdyspaikat (Digiroadin levähdysalueet, OSM-parkkipaikat, OSM- ja Lipas-laavut, OSM-näköalapaikat joilla tie ≤ 300 m):
   paras kohta 100 m säteeltä 20 m:n hilasta (suurin sektori, tasatilanteessa lähin).
5. Horisontti 37 suuntaan (−90…+90° pohjoisesta), 20–3000 m, silmä 1,7 m. Hyväksyntä: yhtenäinen ≥ 120° sektori, horisontti ≤ 10°.
   Leveyspiirin 68° N pohjoispuolella 72 suuntaa (koko kehä): sektori saa olla mihin suuntaan tahansa.
6. Poissulku rasterietäisyyksillä (ei puskurointia): lentokenttä + 1,5 km, varasto-, kaatopaikka- ja urheilualueet
   ≥ 1 ha + 300 m, paikallinen VIIRS > 10.
7. Pihapiirit: kiinteistöpalstat haetaan vain 5 km lohkoihin, joissa hyväksytty ehdokas on alle 100 m asuin- tai
   lomarakennuksesta.
8. Kajo: VIIRS 500 m hilassa, 60 km, etäisyys^−2,5 × cos(atsimuutti), vain pohjoinen puolisko.
9. Pisteet (QGIS v3): sektori 40 × (s − 60) / 120 + aukean tyyppi 25 × kerroin + tie 20 × (1 − d / 300) + laavu (15 / 7 / 0)
   − kajovähennys, alaraja 0. Harvennus: pysähdyspaikat säilyvät aina ja poistavat reunapisteet 150 m:n säteeltä, reunapisteistä
   paras 500 m:n ruutua kohden, ja jokaisen laavun lähin reunapiste (≤ 500 m) säilyy.
10. `talvitie` = talvihoidettu tie (Digiroad `dr_hoitoluokat`, arvo < 8 tai ≥ 20) ≤ 300 m ja ≤ tie_m + 50 m.

## Tulkinnat, jotka pitää tarkistaa Rovaniemen vertailulla
Säännöt ja pisteytys ovat nyt QGIS-laskennan v3 mukaiset (toimeksianto 1.12.2026). Nämä ovat yhä tulkintoja tai uusia
sääntöjä (`asetukset.py`, merkintä OLETUS):
- pohjoisen sääntö: raja 68,0° N, sektori mihin suuntaan tahansa
- tunturi (puuton metsämaa yli 400 m, kerroin 0,8) ja hakkuuaukio (kerroin 0,5); aukean vähimmäiskoko 0,5 ha
- `tieyhteys`-teksti seuraa kenttää `talvitie` (v2:ssa "Talvihoidettu tie" tarkoitti pelkkää ≤ 300 m:n etäisyyttä)
- laavun alatyyppi kenttään `lahde`: OSM `leisure=firepit` ja Lipas 206 = tulipaikka, `tourism=wilderness_hut` = kota,
  muu kuin laavutyyppinen `amenity=shelter` = katos, muut = laavu
- `pisteet` pyöristetään kokonaisluvuksi osien summasta (osat desimaaleina, kajovähennys kokonaislukuna)
- kajon yksikkö: 500 m hilan säteilyarvojen summa, etäisyys kilometreinä, lähin etäisyys 0,5 km
- paikallinen yövalo = VIIRS-arvo 500 m hilassa pisteen kohdalla
- katuvalohuomautus, kun valaistu tie on alle 50 m
- horisontin etäisyysaskel 10 m (alle 200 m), 20 m (alle 1 km), 50 m (1–3 km); maan kaarevuutta ei huomioida

Pekka hyväksyi 1.12.2026: tie ≤ 300 m vaaditaan pysähdyspaikoista vain näköalapaikoilta, ja vähintään 180°:n sektori saa
täydet 40 pistettä.

## Tiedostot
- `aja.py` komennot, ruutujen läpikäynti, jatkaminen, kokoaminen
- `asetukset.py` kaikki raja-arvot ja osoitteet
- `aineistot.py` haut ja välimuisti (MML, Luke, Digiroad, Lipas, OSM, VIIRS)
- `viirs.py` VIIRS-luku gzip-virrasta ja kajo
- `laskenta.py` yhden ruudun laskenta
- `vertailu.py` vertailu QGIS-testiin
- `testit.py` testit keksityllä aineistolla

## Lähteet ja lisenssit (päätös 114)
MML (CC BY 4.0), Luke VMI 2023 (CC BY 4.0, "©Natural Resources Institute Finland, 2023"), Digiroad (CC BY 4.0),
Lipas (CC BY 4.0), OpenStreetMap (ODbL), EOG / Payne Institute (VIIRS VNL V2.2).

## Mitä on kokeiltu ja mitä ei (30.11.2026, täydennetty 1.12.2026)
- Kokeiltu: testit keksityllä aineistolla (`testit.py`), ja skriptin omat haut oikeista rajapinnoista GitHubissa:
  Luke VMI (ruutu E400_N7350: 90 % metsämaata, josta 8 % alle 2 m), Digiroadin valaistut tiet ja talvihoitoluokat
  (arvot 3–7, 9 ja 10), OSM Overpass (16 palaa 30:stä ehti aikarajassa). Lipaksen ja Digiroadin palvelupisteiden
  rajapinnat on kokeiltu erillisillä pyynnöillä.
- Ei kokeiltu: MML:n haut (korkeusmalli, maastotietokanta, kiinteistöpalstat) ja VIIRS-tiedoston luku, koska avain ja
  tiedosto ovat vain Pekan koneella. `python aja.py tarkista-lahteet` kokeilee ne ensimmäiseksi.
- 1.12.2026 (v3-säännöt): `testit.py` läpi (16 testiä keksityllä aineistolla: sektori 120° / 10°, koko kehä, 68°:n raja,
  pisteytyskaava, aukean tyyppi pohjoispuolelta, harvennus, näköalapaikka, tunturi, talvitie, vertailun luvut).
  **Rovaniemen vertailua (A7) ei ole ajettu**: MML-avain, VIIRS-tiedosto ja vertailutaso ovat vain Pekan koneella.
