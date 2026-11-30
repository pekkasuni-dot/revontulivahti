# Kohdepaikkojen esilaskenta (Aurora Atlas Guide)

Laskee revontulien katselupaikat koko Lapin maakunnalle ARCHITECTURE.md §9.5:n säännöillä (päätökset 112 ja 113).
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

rem 3. Rovaniemen testialue ja vertailu QGIS-testiin
python aja.py aja --alue rovaniemi --vertaa C:\Users\Pekka\Documents\QGIS\Aurora_kohdepaikat\aurora_rovaniemi.gpkg

rem 4. Koko Lappi yön yli (vasta kun vertailu sanoo, että määrät ovat samaa luokkaa)
python aja.py aja --alue lappi
```

Vaiheen 3 lopussa loki kertoo ehdokkaiden määrän rinnakkain QGIS-testin kanssa (odotus noin 2 850), kenttien erot,
arvojen jakaumat ja kuinka suuri osa pisteistä osuu lähelle toisiaan. Raja on ±25 %. Jos määrät eroavat, säädä
`asetukset.py`:n OLETUS-rivejä ja aja vaihe 3 uudelleen: aineistot tulevat välimuistista, joten uusi ajo kestää minuutteja.

## Jatkaminen ja virheet
- Ajon voi keskeyttää (Ctrl+C) ja käynnistää samalla komennolla uudelleen. Valmiit ruudut ohitetaan, ja ladatut
  aineistot luetaan välimuistista (`tyo/valimuisti/`).
- Yhden ruudun virhe ei pysäytä ajoa. Virhe kirjataan lokiin ja tiedostoon `tyo/tulos/<alue>/ruudut/<ruutu>.json.virhe.txt`.
  Sama komento uudelleen laskee vain puuttuvat ruudut.
- Jos `asetukset.py`, `laskenta.py` tai `viirs.py` muuttuu, ruudut lasketaan uudelleen (aineistoja ei haeta uudelleen).
- Loki: `tyo/loki_<alue>.txt` ja sama ruudulle. Jokaisen ruudun jälkeen loki näyttää arvion jäljellä olevasta ajasta.

## Tulos
- `tyo/tulos/lappi/kohdepaikat_lappi.geojson`: yksi GeoJSON, WGS84, pisteet.
- `tyo/tulos/lappi/yhteenveto_lappi.csv`: ruuduittain ehdokkaiden määrä, kesto ja karsintojen määrät (avautuu Excelissä).
- Rovaniemen testi vastaavasti kansiossa `tyo/tulos/rovaniemi/`.

Kentät: `id`, `lahde` (aukea / levahdysalue / parkki / laavu), `nimi`, `aukea` (pelto / suo / vesi / muu / hakkuu),
`sektori` (leveys °), `suunta` (sektorin keskisuunta °, 0 = pohjoinen), `horisontti` (sektorin keskiarvo °), `tie_m`,
`tieyhteys` (talvihoidettu / ei_tietoa), `katuvalo` (0/1), `pysakointi` (0/1), `laavu_m`, `laavu_nimi`, `viirs`, `kajo`,
`p_sektori`, `p_aukea`, `p_tie`, `p_laavu`, `p_kajo`, `pisteet`, `ruutu`.
Kenttien nimet on valittu ilman Rovaniemen testitiedostoa. Vertailu listaa erot, ja nimet muutetaan sen jälkeen samoiksi.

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
3. Avoimet alueet rasteriksi: maastotietokannan pelto, puuton suo, vesistö, niitty, avoin metsämaa ym. sekä hakkuuaukiot
   puustoaineistosta. Ehdokas = aukean eteläreunan pikseli 50 m välein (vesistöllä rantapikseli), tie ≤ 300 m, ei taajamassa.
4. Pysähdyspaikat (Digiroadin levähdysalueet, OSM-parkkipaikat, OSM- ja Lipas-laavut): paras kohta 100 m säteeltä.
5. Horisontti 37 suuntaan, 20–3000 m, silmä 1,7 m. Hyväksyntä: yhtenäinen ≥ 60° sektori, horisontti ≤ 3°.
6. Poissulku rasterietäisyyksillä (ei puskurointia): lentokenttä + 1,5 km, varasto-, kaatopaikka- ja urheilualueet
   ≥ 1 ha + 300 m, paikallinen VIIRS > 10.
7. Pihapiirit: kiinteistöpalstat haetaan vain 5 km lohkoihin, joissa hyväksytty ehdokas on alle 100 m asuin- tai
   lomarakennuksesta.
8. Kajo: VIIRS 500 m hilassa, 60 km, etäisyys^−2,5 × cos(atsimuutti), vain pohjoinen puolisko.
9. Pisteet 40 + 25 + 20 + 15 − kajo ja harvennus (500 m ruutu, laavun lähin piste säilyy, pysähdyspaikka ohittaa
   aukean pisteen alle 150 m:n etäisyydellä).

## Tulkinnat, jotka pitää tarkistaa Rovaniemen vertailulla
ARCHITECTURE.md antaa säännöt mutta ei kaikkia lukuarvoja, eikä QGIS-testin tiedostoja ollut käytettävissä, kun skripti
kirjoitettiin. Nämä ovat `asetukset.py`:ssä merkinnällä OLETUS:
- pisteiden jako: sektori lineaarisesti (180° = 40), aukean tyyppi (vesi 25, suo 25, pelto 20, muu 15, hakkuu 10,
  ei aukeaa 0), tie (≤ 50 m = 20, 300 m = 0), laavu (≤ 150 m = 15, 500 m = 0)
- hakkuuaukio = metsämaa, jonka keskipituus on alle 2 m; aukean vähimmäiskoko 0,5 ha
- kajon yksikkö: 500 m hilan säteilyarvojen summa, etäisyys kilometreinä, lähin etäisyys 0,5 km
- paikallinen yövalo = VIIRS-arvo 500 m hilassa pisteen kohdalla
- katuvalohuomautus, kun valaistu tie on alle 50 m; pysäköinti, kun parkkipaikka on alle 150 m
- laavun lähin piste säilyy harvennuksessa, jos se on alle 500 m laavusta
- talvihoitoluokista autoteiksi lasketaan Digiroadin arvot 1–8 (ei kävely- ja pyöräteiden luokkia 9 ja 10)
- horisontin etäisyysaskel 10 m (alle 200 m), 20 m (alle 1 km), 50 m (1–3 km); maan kaarevuutta ei huomioida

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

## Mitä on kokeiltu ja mitä ei (30.11.2026)
- Kokeiltu: testit keksityllä aineistolla (`testit.py`), ja skriptin omat haut oikeista rajapinnoista GitHubissa:
  Luke VMI (ruutu E400_N7350: 90 % metsämaata, josta 8 % alle 2 m), Digiroadin valaistut tiet ja talvihoitoluokat
  (arvot 3–7, 9 ja 10), OSM Overpass (16 palaa 30:stä ehti aikarajassa). Lipaksen ja Digiroadin palvelupisteiden
  rajapinnat on kokeiltu erillisillä pyynnöillä.
- Ei kokeiltu: MML:n haut (korkeusmalli, maastotietokanta, kiinteistöpalstat) ja VIIRS-tiedoston luku, koska avain ja
  tiedosto ovat vain Pekan koneella. `python aja.py tarkista-lahteet` kokeilee ne ensimmäiseksi.
