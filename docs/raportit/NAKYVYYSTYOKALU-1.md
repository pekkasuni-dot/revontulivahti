# Näkyvyystyökalu, vaihe 1 (päätös 147)

Päiväys 3.12.2026. Haara `claude/nakyvyystyokalu`. Ei mainissa, ei PR:ää (toimeksiannon kohta 0).

> **4.12.2026 (päätös 148):** yhdistetty haaraan `feature/guide` (esikatselu `claude/guide`); päätös 121 → 133, §9.9 → §9.11.
> Kiinteä sääntö muutettu esilaskennan säännöksi (≥ 120°, horisontti ≤ 10°, 3000 m); alla olevat 60° / 3° -luvut ovat 3.12. tilanne.
Kaikki muutokset ovat **verkkopuolta** (index.html, i18n.js, aurora-core.js, features.js, sw.js) ja uusi Cloudflare Worker.
Natiivipuolelle ei muutoksia, uutta TestFlight- tai Android-käännöstä ei tarvita. Hälytyksiin ja Nyt / Tänä yönä / 7 vrk
-laskentaan ei koskettu.

## 1. Tulos lyhyesti

- Työkalu toimii Dev-versiossa, kun Asetuksista kytketään **Guide-tila (testi)**. Avaus: lipun uusi viuhkanappi
  (piste kartalta tai pitkä painallus) tai Omat paikat -rivin viuhkanappi.
- Maanpinta ja puusto haetaan suoraan Paitulista ilman avainta. Laskenta puhelimessa omassa säikeessään.
- Ilmakuvapohja (MML ortokuva) on koodissa valmiina, mutta **näkyy vasta, kun Pekka on luonut MML:n API-avaimen ja
  Worker on julkaistu** (kohta 6). Siihen asti Ilmakuva-valinta näyttää Yleiskartan.
- Yksikkötestit 329 / 329 läpi, `check-i18n` vihreä, kuvaustila `nakyvyys` läpi viidellä kielellä kokoina 360 × 640 ja 430 × 932.

## 2. Selvitys ja valinnat

| Kysymys | Tulos | Valinta |
|---|---|---|
| Luke VMI puuston keskipituus | Paitulin WCS `paituli__luke_vmi_keskipituus_16m_2023`, 16 m, yksikkö dm, 32767 = ei metsämaata, 32766 = metsää ilman kuvapeittoa. Ei avainta, CORS sallittu. Koko maan tiedosto 1,7 Gt, joten haetaan vain tarvittava alue. | Suoraan Paitulista. |
| Maanpinta: Paituli vai MML WCS | Paitulissa `paituli__mml_korkeusmalli_10m_2019` (10 m) ja 2 m:n malli. MML:n oma WCS vaatii avaimen. 2 m:n malli olisi 29 Mt yhdelle paikalle. | Paituli 10 m. **Korkeusmalli ei tarvitse MML:n avainta eikä Workeria.** |
| MML WMTS ortokuva | `avoin-karttakuva.maanmittauslaitos.fi`, taso `ortokuva`, `WGS84_Pseudo-Mercator`. Ilman avainta 401. Avain osoitteessa tai HTTP Basic -otsakkeessa. | Oma Worker `aurora-mml`, avain Basic-otsakkeessa. |
| Workerin valinta | Satelliitti-Worker palvelee kauppaversiota; uusi salaisuus ja reitti sinne olisi riski julkaisulle (päätös 105). | Uusi erillinen Worker `workers/mml`. |
| Esilaskennan skripti (§9.5) | Ei ole repossa. | Laskenta toimeksiannon kohdan 3 mukaan (Pekan vastaus 2.12.). Vertailu esilaskentaan myöhemmin. |

Mitattu GitHub Actionsista oikealla datalla (viisi pistettä):

| Asia | Arvo |
|---|---|
| Haettava alue | noin 6180 × 3240 m (puolikiekko 3000 m + 30 m siirtovara + reunus) |
| Maanpinta, pakkaamaton | 2,6 Mt |
| Maanpinta, DEFLATE (käytössä) | noin 0,53 Mt |
| Puusto, DEFLATE | noin 0,04–0,05 Mt |
| Haku Paitulista | 0,2–2 s kumpikin (rinnakkain) |
| GeoTIFFin purku | 2–8 ms |
| Profiili (37 suuntaa × 299 näytettä) | 1–7 ms |
| Koko laskenta + 28 siirtoehdokasta | 10–21 ms (synteettinen pahin tapaus 60 ms) |

Tavoite 3 s täyttyy selvästi; aika kuluu verkkohakuun. Puhelimella mittaamatta (kohta 7).

Havaintoja aineistoista:
- Paitulin WCS palautti puuston osalle alueista 32 m:n tarkkuudella. Parametri `scalefactor=1` pakottaa 16 m:n (kokeiltu, käytössä).
- Korkeusmalli palauttaa Suomen ulkopuolella tasan 0 ilman puuttuvan tiedon merkkiä. Lähtöpiste arvolla 0 tulkitaan
  ulkopuoleksi. Säteellä 0 tulkitaan mereksi, jos edellinen maanpinta oli alle 5 m, muuten aineiston reunaksi (suunta ei ole auki).
- Oma GeoTIFF-lukija antaa täsmälleen saman summan kuin rasterio samasta tiedostosta.

## 3. Toteutus

- **Laskenta** `aurora-core.js` (lohko NÄKYVYYSTYÖKALU, vakiot `VIEW`): toimeksiannon kohdan 3 mukaan. Näyteväli 10 m,
  taittuminen k = 0,13. Puusto luetaan lähimmästä ruudusta, maanpinta bilineaarisesti. Karttapohjoisen kiertymä on
  mukana (suunnat tosi pohjoisesta).
- **Säie**: Web Worker (Blob + `importScripts(aurora-core.js)`), varalla pääsäie. Kuvauksessa Worker oli käytössä.
- **Säätimet** vain suodattavat valmista profiilia. Testi tarkistaa, ettei veto tee verkkohakua eikä tallenna mitään.
- **Kartta**: seitsemän MapLibre-tasoa (`view-*`), lähde yksi GeoJSON. Työkalun aikana aikajana, alapalkki ja lippu ovat piilossa.
- **Tasot ja kytkin**: `features.js` taso `guide` (sisältää Pron), ominaisuudet `visibilityTool` ja `basemapAerial`.
  Guide ei ole koskaan auki oletuksena, ei myöskään tilassa "Auki". Kytkin `#guideTestSwitch` näkyy vain Dev-käännöksessä.
- **Ilmakuva**: rasteritaso `mml-orto` Yleiskartan täyttöjen päällä; tiet, rajat, rantaviiva ja nimet jäävät sen päälle.
  Valinta `rv-basemap` (general | aerial). Vanha arvo `satellite` luetaan Yleiskarttana. Esrin osoitetta ei ole missään (testi).
- **Lähteet** Tietoja-sivulla vain Guide-tasolla: Luke, Maanmittauslaitos, CSC Paituli.

## 4. Kuvat ja väriehdotus

Kuvat synteettisellä maastolla ja synteettisellä "ilmakuvalla" (Claude-ympäristöstä ei pääse MML:ään):
`docs/raportit/kuvat-nakyvyys/`.

Lähtöarvot (`VIEW_STYLE`): täyttö #7FE7DC 26 %, ääriviiva #7FE7DC 2 px tummalla reunuksella, renkaat valkoinen katkoviiva 75 %,
nimiöt valkoinen tummalla halolla. **Ei lukittu.** Oikean ilmakuvan päällä tarkistettava, kun Worker on käytössä:
vaalean pellon tai lumisen kuvan päällä täyttö voi jäädä heikoksi. Ehdotus siinä tapauksessa: täyttö 34 % ja ääriviiva 2,5 px.

Tasojen luettavuus ilmakuvan päällä: **ei voitu arvioida.** Synteettinen kuva ei vastaa oikeaa ilmakuvaa, eikä
kuvauksen synteettisessä säässä ollut pilviä kuvatulla alueella. Arvio pilvistä, OVATION-ruuduista, tuulesta ja
paikannimistä tehdään oikealla ilmakuvalla, kun Worker on käytössä (Pekan puhelintesti tai kuvat esikatselusta).
Tasoihin ei tehty muutoksia.

Tehty ilman erillistä kysymystä: pilvien päällä oleva läpikuultava järvikopio piilotetaan ilmakuvan ajaksi, koska se
tummentaisi kuvan järvet. Jos tätä ei haluta, yksi rivi pois (`aerialSync`).

Kuvat: `360-fi-*.png` ja `430-fi-*.png` (kytkin, tasot, lippu, avoin, saadetty, huomautus, siirto, ilmakuva, virhe),
muut kielet `360-<kieli>-siirto.png` (pisin teksti) ja `360-fr-virhe.png`.

## 5. Vertailu oikeisiin paikkoihin

Pekan revontulipaikkojen koordinaatit eivät ole repossa, joten vertailu tehtiin omilla pisteillä (skripti
`scripts/nakyvyys-vertailu.mjs`, ajettu GitHub Actionsissa):

| Piste | Kiinteä sääntö | Levein sektori |
|---|---|---|
| Rovaniemi, keskusta (Lordin aukio) | täyttyy | 95° |
| Arktikumin ranta | täyttyy | 110° |
| Ounasvaaran laki (metsässä) | ei | 0° |
| Norvajärvi (arvattu piste metsässä) | ei | 0° |
| Kilpisjärvi | ei | 20° |
| Kiiruna | ulkopuolella | – |

**Tehtävä jää auki:** vähintään kolme Pekan omaa paikkaa. Anna koordinaatit tai tallenna paikat Dev-versiossa ja kerro tulokset,
niin ajan vertailun ja kirjaan erot.

## 6. Pekan tehtävät

1. **MML:n API-avain**: luo avain MML:n OmaTilissä (ohje: maanmittauslaitos.fi/rajapinnat/api-avaimen-ohje).
2. **Salaisuus**, nimi `MML_API_KEY`. Jompikumpi:
   - GitHub: repon Settings > Secrets and variables > Actions > New repository secret, nimi `MML_API_KEY`. Työnkulku vie sen Workerille.
   - tai koneelta: `cd workers/mml && npx wrangler secret put MML_API_KEY`
3. **Julkaisu**: kerro, kun avain on asetettu. Käynnistän työnkulun `deploy-mml.yml` haaralta (muutos tiedostoon
   `.github/mml-worker.env`) ja luen lokista, toimivatko tiilet. Työnkulkua ei ole vielä ajettu.
4. **Puhelintesti Aurora Devissä**: Asetukset > Kehitysversio / Lähde > haara `guide` (4.12. alkaen, päätös 148; ennen `nakyvyystyokalu`), sitten Asetukset > Guide-tila (testi).
   Tarkistettavat: säätimen veto ja haptiikka, laskennan kesto, paneelin korkeus kotipalkin kanssa, kartan liikuttaminen
   työkalun aikana, ilmakuvan latautuminen ja värit.
5. **MML-kysely** (§9.11): rajapinnan käyttö maksullisessa sovelluksessa ja hakumäärät. Avoimen rajapinnan ehdoissa
   (29.9.2026) palvelua ei ole tarkoitettu suuren kuorman käyttöön.

## 7. Poikkeamat ja avoimet kysymykset

Poikkeamat toimeksiannosta:
- Renkaiden nimiöt: kaikki 100 m:n nimiöt näkyvät vasta lähizoomilla (14,6+). Kauempaa vain 500 m, 1000 m, 1500 m ja valittu
  etäisyys, koska 100 m:n väli on puhelimella noin 13 px ja nimiöt menisivät päällekkäin.
- Siirtoehdotuksen hyväksyntä siirtää valitun pisteen (lipun). Tallennettua omaa paikkaa ei siirretä; käyttäjä tallentaa
  uuden kohdan tähdestä. Tietomalliin ei koskettu.
- Tallennus: työkalussa ei ole omaa tallennusnappia. Tallennus tehdään lipun tähdestä työkalun sulkemisen jälkeen (nykyinen
  tallennus ja nimiehdotus, päätös 59).
- Lisätty ilmoitus "Osa aineistosta puuttuu, tulos voi olla puutteellinen" (puuttuva data ei ole nolla).

Avoimet:
1. Paituli on tutkimuskäyttöön tehty palvelu. Tuotantokäyttöön (kauppaversio) tarvitaan lupa CSC:ltä tai oma kopio
   aineistoista (R2, vaihe 2). Dev-testiin riittää.
2. VMI:n keskipituus on pohjapinta-alalla painotettu keskipuu, joten latvuston yläpinta on usein korkeampi. Työkalu voi
   näyttää metsänreunan liian avoimena. Arvio korjauskertoimesta vasta Pekan paikkojen vertailun jälkeen.
3. Alle 20 m:n päässä olevia puita ei huomioida (laskenta alkaa 20 m:stä). Metsän sisällä oleva piste voi siksi näyttää
   avoimelta, jos metsä loppuu 20 m:n sisällä.
4. Siirtoehdokkaan vesitarkistus on päättely (täysin tasainen maanpinta eikä puustoa). Jään päälle ei ehdoteta siirtoa.
5. Etäisyydet metreinä myös maili-asetuksella.
6. MML:n tason zoomit (käytössä 5–16, Worker sallii 18) ja osoitemuoto ovat varmistamatta ilman avainta.
   Taso `ortokuva_kuvausvuosi` ei tiettävästi ole avoimessa palvelussa.
7. Cloudflaren reunavälimuisti ei toimi workers.dev-osoitteessa. Tiilet jäävät silti selaimen välimuistiin (30 vrk).
   Oma verkkotunnus (esim. `mml.suniapps.com`) vähentäisi MML:lle meneviä hakuja.
8. Ennen mainiin yhdistämistä poistettava: `.github/workflows/nakyvyys-selvitys.yml`, `.github/nakyvyys-selvitys.env`,
   `scripts/nakyvyys-probe.py`, `scripts/nakyvyys-probe.sh`. Raportin kuvat (`docs/raportit/kuvat-nakyvyys/`, 7,7 Mt) kannattaa poistaa tai pienentää ennen yhdistämistä.

## Jatko 1 (4.12.): 1° ja sulkeutuvat suunnat (päätös 149)

Peruste: Pekan puhelintesti 4.12. Kulma 0°, etäisyys 1000 m saaren suuntaan: sektoria ei näkynyt, vaikka ennen saarta oli
noin 500 m avointa vettä. 5°:n suuntaväli oli myös karkea. Tehty ensin haarassa `claude/nakyvyystyokalu` (päätös 126),
siirretty Guide-haaraan (`claude/guide` = `feature/guide`) numerolla 135, koska 126 oli siellä jo käytössä; vanha haara poistettu.

**Muutokset (kaikki verkkopuolta, ei natiivimuutoksia; näkyy Dev-versiossa esikatselusta `guide` heti)**
- Laskenta: 181 suuntaa 1°:n välein (68,0° N pohjoispuolella koko kehä 360 suuntaa; ennen 37 / 72 suuntaa 5°:n välein).
  Sektorin leveys = auki olevien suuntien määrä × 1°. Kiinteä sääntö (≥ 120°, horisontti ≤ 10°, 3000 m, päätös 143) ennallaan,
  hyväksyntäleveys (suuntien määrä − 1) × 1°. Siirtoehdotus ja hyväksyntä käyttävät samaa 1°:n laskentaa.
- Sulkeutumisetäisyys: profiili laskee jokaiselle suunnalle ja jokaiselle säätimen kulmalle (0–12°, 0,5°:n välein, 25 arvoa)
  ensimmäisen etäisyyden, jossa horisontti ylittää kulman (10 m:n tarkkuus). Säätimen veto ei käynnistä laskentaa.
- Piirto: jokainen suunta sulkeutumisetäisyyteen asti, enintään valittuun etäisyyteen. Vierekkäiset suunnat yhdeksi täytöksi,
  jonka ulkoreuna seuraa sulkeutumisetäisyyksiä (porrastettu 1°:n välein; koko kehällä täyttö kiertää 359° → 0°). Koko
  etäisyyden avoimet ≥ 10° sektorit: ääriviiva ja asteluku kuten ennen. Aiemmin sulkeutuvat: pelkkä täyttö. Alle 100 m:ssä
  sulkeutuvia ei piirretä.
- Kuvaustestin 'avoin'-kohtaukseen matala (7 m) puuryhmä idässä 45–85 m:ssä (sulkeutuu 3°:ssa alle 100 m:ssä, ei vaikuta
  10°:n sääntöön), jotta kaikki kolme piirtotyyppiä tarkistetaan.

**Testit** (`tests/nakyvyys.test.mjs` 25/25; koko `npm test` läpi)
- Seinä sulkee suunnan oikealla etäisyydellä (±10 m), 3°:n aukko näkyy täyttönä, 9°:n aukosta ei tule ääriviivallista sektoria,
  alle 100 m:ssä sulkeutuva suunta ei piirry, leveys = suuntien määrä × 1°, Pekan saaritapaus, koko kehän täyttö kiertää 0°:n yli.
- Kuvaustesti `--states=nakyvyys,nakyvyys-kauppa` läpi: 94 suuntaa koko etäisyyden, 74 osittain, 13 ei piirretty.

**Laskenta-aika** (tavoite alle 3 s)

| Mittaus | Aika |
|---|---|
| `viewAnalyze` puolikehä 181 suuntaa + 28 siirtoehdokasta, Node | n. 80 ms |
| `viewAnalyze` koko kehä 360 suuntaa + ehdokkaat, Node | n. 170 ms |
| Kuvaustesti, Web Worker, headless Chromium | 0,27–0,38 s (haku 0,25 s) |
| Puhelin | mittaamatta, Pekan testi |

**Kuvat** (`docs/raportit/kuvat-nakyvyys/`, päivitetty): `360-fi-avoin.png` (73° ja 10° ääriviivalla, koillisessa osittain avoin
täyttö vaaran rinteeseen asti, idän puuryhmä alle 100 m:ssä jätetty piirtämättä), `360-fi-huomautus.png`, `360-fi-siirto.png`
sekä samat 430 px:llä.

**Pekan tehtävä:** esilaskennan Python-skripti ei ole repossa. Päivitä se 1°:n suuntaväliin (181 / pohjoisessa 360 suuntaa) ja aja
Rovaniemen alue uudelleen ennen koko alueen ajoa (§9.7). Siihen asti työkalun ja esilaskennan hyväksyntä voi erota rajatapauksissa.

**Puhelimella tarkistettava:** saaren tapaus (vesi piirtyy rantaan asti), säätimen veto 1°:n piirrolla (sujuvuus), laskenta-aika
myös 68° N pohjoispuolella (360 suuntaa).

## Jatko (4.12., päätös 150): ulkoasu, paneeli, ohje ja kamerat

Peruste: Pekan puhelintesti 4.12. (erilliset kiilat irrallisen näköisiä, tekstit kasautuivat loitonnettaessa, säätimien merkitys
ei selvinnyt, kameroita ei voinut avata, huonon näkyvyyden paikassa ei näkynyt analyysiä). Haara `claude/guide` = `feature/guide`,
vain Dev, ei mainissa.

**Muutokset (kaikki verkkopuolta: aurora-core.js, index.html, i18n.js, testit; ei natiivimuutoksia, näkyy Aurora Devissä esikatselusta `guide` heti)**
- Ulkoasu (Pekan QGIS-tyyli): näkyvä alue yhtenä monikulmiona (`viewReachPolygon`; kehä kulkee piirtämättömien suuntien kohdalla
  kärjen kautta), täyttö #00c8ff 27 %, ulkoreuna #00c8ff 2 px yhtenäisenä koko alueen ympäri, ei reunusta. Koko matkan avoimet
  ≥ 10° sektorit erotetaan katkoviivalla #00c8ff 1 px kärjestä sektorin reunoille (`viewSeparators`; sama reuna kerran, ei puolikehän
  rajoilla, koska ulkoreuna kulkee siinä), asteluku sektorin sisällä. Lähtöpisteen merkki ennallaan.
- Renkaat 200 m välein (jaloilla 500 ft) ohuena vaaleana pisteviivana; lukemat suoraan pohjoisessa tummalla halolla (`viewRingLines`).
- Tekstit: koko seuraa zoomia (asteluku 10 → 15 px zoomeilla 11 → 15, lukemat 9 → 11 px). Lähtöarvot (`VIEW_TXT`): kaikki tekstit pois,
  kun valittu etäisyys on ruudulla alle 80 px; asteluku vain, jos kaaren pituus nimiön kohdalla ≥ tekstin leveys + 10 px; lukema vain,
  jos renkaiden väli ≥ tekstin korkeus + 6 px. Ei `text-allow-overlap`ia; asteluku on ylempänä tasona, joten se sijoitetaan ensin.
  Näkyvät tekstit lasketaan uudelleen zoomatessa vain, kun joukko muuttuu.
- Paneeli 100 px + turva-alue (ennen 64): säätimen yläpuolella nimi vasemmalla ja arvo oikealla ("Katselukulma 3°", "Etäisyys 1 000 m").
  X ja sen alla i-nappi, kumpikin 48 × 48 px. Ei rivitystä 360 px:llä millään kielellä (kuvaustesti tarkistaa).
- Ohje: i avaa Selitykset-näkymän Näkyvyystyökalu-osion (vieritetty näkyviin), teksti Pekan luonnoksesta ja oma SVG-kaaviokuva
  (sivukuva: silmä, vaakataso, katselukulma, mäki ja puut, este, etäisyys; yläkuva: paikka, sininen alue, aiemmin sulkeutuva suunta,
  katkoviivoin rajatut sektorit asteluvuin, renkaat). Kuvan tekstit i18n:stä. Takaisin palaa työkaluun, X sulkee Selitykset.
- Kamerat: kartan napautuksen tarkistukset siirretty työkalun ehdon eteen. Kamera avaa kortin työkalun päälle (työkalu jatkuu kortin
  sulkeuduttua), oman paikan tähti siirtää työkalun siihen, tyhjän kartan napautus ja pitkä painallus eivät tee mitään.
- Jalat: mailiasetuksella säädin 1 500–5 000 ft (askel 250, oletus 3 000), renkaat 500 ft, paneeli "Etäisyys 3 000 ft", ohjeessa 100 ft ja
  5,6 ft. Laskenta metreinä. Asetuksen vaihto kesken työkalun pyöristää lähimpään sallittuun arvoon (1000 m → 3 250 ft). Myös siirtoehdotuksen
  etäisyys jaloissa (`view.move` ilman kiinteää "m").
- Analyysi aina: alue piirretään aina kun aineisto on, huomautus lisäksi. Jos kaikki suunnat sulkeutuvat alle 100 m:ssä, kuplassa
  "Näkymä sulkeutuu kaikkiin suuntiin alle 100 m:n päässä" (renkaat näkyvät).
- Aina 180°: työkalu laskee −90…+90° myös 68° N pohjoispuolella (`viewAnalyze`/`viewBBox` parametri `full = false`); `view.limitedAll`
  poistettu. aurora-core.js:n koko kehän tuki säilyy esilaskennan sääntöä varten.
- Tutkapyyhkäisy: uusi analyysi piirtyy −90° → +90° 1,2 s (alue, ulkoreuna ja pyyhkäisyviiva), sitten erotinviivat ja tekstit
  häivyttäen 0,3 s. Ei säädinten vedossa; toistuu siirtoehdotuksen hyväksynnässä; liikkeen vähennys → suoraan.
- `viewFilter` laskee sektorit nyt sulkeutumisetäisyyksistä (close > etäisyys) eikä 100 m:n portaista: sama tulos metreillä (testi),
  toimii myös jalkoina annetulla etäisyydellä.

**Miksi kamerataso kytkeytyi päälle Pekan testissä:** koodissa kameratason tilaa muuttaa vain `toggleCameras()`, jota kutsuvat
pikapalkin Kamerat-nappi ja tasovalikon kytkin. Työkalun avaus ja sulku eivät koske kerroksiin (kuvaustesti tarkistaa: kamerat,
pilvet, tuuli, paikat ja revontulet samat ennen ja jälkeen). Todennäköinen syy: kun kameraa ei voinut napauttaa kartalta (työkalu
ohitti koko napautuksen), Pekka napautti pikapalkin Kamerat-nappia, joka kytkee tason ja avaa "Kaikki kamerat" -rivin. Napautus
kartalla avaa nyt kortin suoraan.

**Miksi huonon näkyvyyden paikassa ei näkynyt analyysiä:** Pekan testiversiossa (päätökset 147/148) täyttö piirrettiin vain
≥ 10°:n koko matkan sektoreista. Kun kaikki sektorit olivat kapeampia, kartalle tuli vain huomautus. Päätös 149 korjasi täytön
(kaikki suunnat sulkeutumisetäisyyteen), päätös 150 piirtää alueen aina ja kertoo, jos kaikki sulkeutuu alle 100 m:ssä.

**Testit**
- `tests/nakyvyys.test.mjs` 30/30 (5 uutta): yksi monikulmio myös aukkojen kanssa ja koko kehällä, erotinviivat vain ≥ 10° koko matkan
  sektoreille ja sama reuna kerran, renkaat 200 m ja lukemat pohjoislinjalla, jalat 500 ft, `viewFilter` = `viewOpen` metreillä ja
  toimii jaloilla, 68° N puolikehä. `npm test` kokonaisuudessaan läpi, `check-i18n` läpi.
- Kuvaustesti `--states=nakyvyys,nakyvyys-kauppa` läpi 360 × 640 ja 430 × 932 kaikilla viidellä kielellä: paneelin nimet ilman
  rivitystä, i ja X 48 px, yksi alue + erotinviivat + 5 rengasta, kamera kortti työkalun aikana, tyhjä napautus ei vaihda pistettä,
  kerrokset ennallaan, jalat ja paluu metreihin, ohje näkyviin ja takaisin työkaluun, loitonnus 500 / 1000 / 1500 m × z14–z11,
  pyyhkäisy kesken (ei erotinviivoja eikä tekstejä), liikkeen vähennys ilman animaatiota, 68° N vain puolikiekko, saaritapaus
  (pohjoinen sulkeutuu saaren rantaan 500 m:ssä), huono paikka (alue + huomautus).

**Loitonnus (360 px, 1000 m, Rovaniemi):** z14–z12 kaikki tekstit (6–7), z11 ei tekstejä (säde 65 px < 80 px). 500 m: tekstit z13:een
asti, z12 ei. 1500 m: z11:llä vain asteluku. Kuvat `360-fi-zoom-*.png`.

**Ulkoreunan erottuvuus:** 2 px #00c8ff erottuu yleiskartalla ja synteettisellä ilmakuvalla ilman reunusta (kuvat `360-fi-avoin.png`,
`360-fi-ilmakuva.png`). Oikealla ilmakuvalla (vesi, varjot) tarkistettava puhelimella. Jos reuna hukkuu, ehdotus: ohut tumma
reunus (#04211D 3,5 px, peittävyys 0,4) reunan alle; ei lisätty.

**Kuvat** (`docs/raportit/kuvat-nakyvyys/`): `360-fi-avoin.png`, `360-fi-saadetty.png`, `360-fi-huomautus.png` (huono paikka: alue +
huomautus), `360-fi-siirto.png`, `360-fi-ilmakuva.png`, `360-fi-kamera.png`, `360-fi-jalat.png`, `360-fi-ohje.png`, `360-fi-ohje-kuva.png`,
`360-fi-pyyhkaisy.png`, `360-fi-pohjoinen.png`, `360-fi-saari.png`, `360-fi-zoom-{500,1000,1500}-z{14,13,12,11}.png`, paneeli ja ohje
muilla kielillä `360-{en,zh,es,fr}-avoin.png` ja `-ohje-kuva.png`, `430-fi-avoin.png`, `430-fi-ohje-kuva.png`.

**Puhelimella tarkistettava:** tekstien kynnykset (80 px, mahtuminen) loitonnettaessa, pyyhkäisyn sujuvuus, ulkoreunan erottuvuus
oikealla ilmakuvalla, kameran napautus työkalun aikana, i-ohjeen avaus ja paluu, mailiasetus, Pekan saaritapaus ja huono paikka
oikeilla aineistoilla.

**Ohjetekstien käännökset** (en, zh-Hans, es, fr) Pekan hyväksyttäviksi.

### Korjaus (4.12., Pekan puhelinkuvat)
- **Täyttö puuttui isoilta alueilta** (ilmakuvalla näkyi vesi täytön läpi, kärjestä ohuita piikkejä). Syy: alue piirrettiin yhtenä
  monikulmiona, jonka kehä kulki kärjen kautta jokaisen piirtämättömän suuntajakson kohdalla. MapLibren täyttö kolmioi monikulmion
  earcutilla, joka ei käsittele samassa pisteessä monesti käyvää kehää: Node-kokeessa (earcut 2.2.4, satunnaiset aukot) kolmioista puuttui
  15–25 % alasta. Synteettisessä testinäkymässä aukkoja oli vähän, joten vika ei näkynyt kuvissa. Korjaus: monikulmio kutakin yhtenäistä
  suuntajaksoa kohti (`viewReachRings`, kärki kehällä vain alussa ja lopussa; kolmiointi 100 %), täyttö ja ulkoreuna samoista kohteista.
  `viewReachPolygon` poistettu; yksikkötesti tarkistaa, että kärki on kehällä vain kahdesti.
- **Rengaslukemat joka toisessa renkaassa:** 200, 600, 1000, 1400 m (400, 800, 1200 m pois); jaloilla 500, 1500, 2500 ft. Renkaat itse
  edelleen 200 m / 500 ft välein (tulkinta: Pekka pyysi poistamaan etäisyyksiä, renkaat jäävät mittakaavaksi). Sama i-ohjeen kuvassa.
- Verkkopuolta (aurora-core.js, index.html, testit), ei natiivimuutoksia.

