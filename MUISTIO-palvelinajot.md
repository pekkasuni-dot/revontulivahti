# Palvelimen ajot, vaihe 3 (23.11.2026)

Toimeksianto "Päätökset 68–71 ja toimeksianto: julkaisukorjaukset ja keveys", osa B vaihe 3. Kohtanumerot = raportti
Julkaisutarkistus 2. Haara `claude/vigilant-archimedes-uftifj`. Ehto: käyttäjälle näkyvän datan tuoreus ei heikkene,
mikään malli, kameratila tai satelliittikuva ei päivity harvemmin kuin ennen.

## Mittaus ennen ja jälkeen

**Ennen** = 24 h Actions-ajohistoria 22.–23.11. (432 ajoa, MCP `list_workflow_runs`) + jobien kestot otoksista +
gh-pagesin ja mainin koko mitattuna (`git fetch --depth=1`: gh-pages 47,7 Mt pakattuna / 128 Mt purettuna, 1 081
tiedostoa; main 9,6 Mt; gh-pagesin puurakenne ilman sisältöä 28 kt). **Jälkeen** = haara-ajot 23.11. (sama data,
ei julkaisua tuotantoon) + laskelma. Ajominuutit = jobien kesto pyöristettynä ylös minuutteihin (GitHubin laskutapa;
julkisessa repossa ilmaisia). Ei sisällä Pages-käännöksiä eikä iOS/Android-käännöksiä.

| Mittari | Ennen | Jälkeen | Peruste |
|---|---|---|---|
| Julkaisuja gh-pagesille / vrk | **138** (pages-build-deployment 138, joista 12 peruttu) | **~65–80** | kamerat 78 -> vain tilan muuttuessa (~0–10); mallit vain uudesta ajosta; sync, esikatselu |
| Julkaisuja enintään / tunti | 10 (klo 8 ja 20 UTC) | ≤ 10 pahimmassakin tapauksessa (testi) | `tests/ajastin.test.mjs` |
| Ajominuutteja / kk | **~20 000** (~675/vrk) | **~13 500** (~450/vrk) | taulukko alla |
| Git-siirto (haku) / vrk | **~15,5 Gt** | **~0,35 Gt** | taulukko alla |
| Pip-paketit PyPI:stä / vrk | ~87 asennusta | välimuistista (GitHubin oma välimuisti, osui heti: "Cache hit") | `actions/setup-python` `cache: pip` |

### Ajominuutit (jobit × pyöristetty kesto, / vrk)

| Työnkulku | Ennen | Jälkeen | Muutos |
|---|---|---|---|
| camera-status (78 ajoa) | 156 (fetch + publish) | ~82 (vain fetch; publish tilan muuttuessa) | Pages pois |
| varacronien vahti-jobit (kamerat, alert-fcm, ennustevertailu 1 h) | 72 | 32 (3 h, myös kpcal-loki) | 3.10 |
| wind-icon_eu (6 ajoa) | ~105 (4 jobia × ~4 min + publish) | ~30 (1 job 1 min 44 s + publish) | 3.6 |
| wind-harmonie (6 ajoa) | ~32 (4 jobia × 1 min + publish) | ~12 (1 job 45 s + publish) | 3.6 |
| pilvidata-* , ecmwf-7d, edited | ~180 | ~175 (apt pois ~15–30 s/job, pip välimuistista) | 3.6 |
| alert-fcm (48 ajoa) | 48 | 48 | ECMWF askeltiedostot (siirto, ei minuutteja) |
| ennustevertailu + kpcal-loki | 24 | 48 (kpcal omana, jatkuu 15.12. jälkeen) | 3.10 |
| tests.yml | 41 | ~20 (vain push, ei PR:lle toista kertaa) | 3.12 |
| artefaktit-siivous | 3–24 | 4 | 6 h |
| Yhteensä / vrk | ~675 | ~450 | −33 % |

### Git-siirto (haku), / vrk

| Mikä | Ennen | Jälkeen |
|---|---|---|
| publish-jobit: checkout main 9,6 Mt + gh-pages 47,7 Mt | 138 × 57 Mt = 7,9 Gt | ~75 × ~0,2 Mt (sparse .github/actions + puut) ≈ 0,02 Gt |
| camera-status fetch: checkout + gh-pages (edellinen tila) | 78 × 57 Mt = 4,5 Gt | 78 × ~0,5 Mt (sparse scripts + 2 × 22 kt) ≈ 0,04 Gt |
| pilvidata-edited fetch: checkout + gh-pages (edellinen meta) | 19 × 57 Mt = 1,1 Gt | 19 × ~0,6 Mt ≈ 0,01 Gt |
| muut hakujobit: checkout main | 68 × 9,6 Mt = 0,65 Gt | ~45 × ~0,6 Mt ≈ 0,03 Gt |
| alert-fcm: checkout (sparse ilman filteriä = koko main) + ECMWF 3,3 Mt | 48 × 12,9 Mt = 0,62 Gt | 48 × ~0,6 Mt ≈ 0,03 Gt |
| esikatselu-siivous (joka mainin push): koko historia + gh-pages | 7 × ~55 Mt = 0,4 Gt | 7 × puut ≈ 0,02 Gt |
| tests.yml checkout | 41 × 9,6 Mt = 0,4 Gt | ~20 × 9,6 Mt = 0,2 Gt |
| **Yhteensä** | **~15,5 Gt** | **~0,35 Gt** |

Julkaistavan uuden datan lähetys (push) on ennallaan: se on samaa dataa kuin ennen.

## Mitä tehtiin

1. **Kameratila pois Pagesista (3.2, 3.4, PALVELIN + VERKKO).** `camera-status.yml` tallentaa tilan satelliitti-Workerin
   R2:een (`PUT /camera/status.json`, salaisuus `KAMERA_AVAIN`); sovellus lukee `GET /camera/status.json`
   (`loadCameraStatus`). Worker ei vastaa -> viimeksi Workerilta saatu tila (Cache API) tai Pagesin varakopio, kumpi
   on tuoreempi. Pagesiin julkaistaan vain, kun jonkin kameran tila muuttuu (`scripts/camera_status_publish.py`:
   live, lähetys, video-ID, offline, kiinteä kuva, upotettavuus, kuva pysähtynyt yli 30 min), ja jos Worker ei ottanut
   tilaa vastaan, myös kun Pagesin kopio on yli 25 min vanha (sovellus pitää yli 35 min vanhaa epävarmana).
   Edellinen tila Workerilta, varalla yksi tiedosto raw.githubusercontent.comista (ei koko gh-pagesia).
   **Ilman salaisuutta `KAMERA_AVAIN` toimii Pages-varapolulla** (julkaisu ~30 min välein tai muutoksesta).
2. **Julkaisu vain uudesta datasta (3.3, 3.5, PALVELIN).** `scripts/run_check.py` (vain stdlib) ennen riippuvuuksia:
   onko mallista julkaistua uudempi ajo. false vain varmalla tiedolla (ECMWF/DWD: viimeisen askeleen tiedosto puuttuu
   uudemmilta ajoilta; HARMONIE: GRIB-viiteaika samalta rajapinnalta ja ennuste ulottuu ≥ 27 h; IL: origintime), muuten
   haetaan kuten ennen. **HARMONIE haetaan aina** (esikysely valmiina mutta pois käytöstä, ks. Päätettävää).
   Publish-job käynnistyy vain, jos haku tuotti tiedostoja. Käsiajossa valinta `force`.
   `publish-pages`: gh-pages ja main `--filter=blob:none` (vain puut), uusi puu git-plumbingilla
   (`write-tree --missing-ok`, push `pack.window=0` -> vanhoja datablobeja ei ladata; testattu paikallisesti).
   HARMONIE-tuulen metaan `run` (GRIB-viiteaika) tätä varten; sovellus ei käytä sitä.
3. **Hiljaiset peruuntumiset (3.1, PALVELIN).** Yhteinen concurrency-ryhmä `gh-pages-publish` poistettu: se peruutti
   jonossa odottavan julkaisun, kun jonoon tuli kolmas. Tilalle push `--force-with-lease` edelliseen kärkeen + uusinta
   (enintään 6) + varmistus, että jokainen julkaistu tiedosto on gh-pagesin kärjessä samana. Ajastimen
   aikataulussa Pages-julkaisijoita enintään 10/h (testi). Esikatselu ja sen siivous samalla tavalla.
4. **Riippuvuudet (3.6, PALVELIN).** `apt-get install libeccodes-dev` pois kaikista (eccodes tulee pip-pyörästä
   `eccodeslib`; wind-ecmwf.yml toimi jo ilman aptia, haara-ajot 23.11. onnistuivat kaikilla malleilla), pip-välimuisti,
   tuulen neljä tasoa yhdessä jobissa rinnakkain (sama valmistumisaika kuin matrixilla: HARMONIE 20 s, ICON-EU ~1 min).
   Epäonnistunut taso ei estä muita (valmiit julkaistaan, job punaiseksi).
5. **Satelliitti-Worker (3.7, PALVELIN).** Herätys ohitetaan, jos R2:n kuva on alle 10 min vanha (ei GetCapabilitiesia);
   GetCapabilities tasokohtaisena (`/geoserver/mtg_fd/ir105_hrfi/ows`, varalla koko palvelu); käyttäjien pyynnöt
   reunavälimuistin (`caches.default`, latest.json 30 s, kuva avaimella ?t=<aika> 10 min) kautta; kameratila myös
   isolaatin muistiin 15 s. **HUOM:** Cloudflaren mukaan
   `caches.default` ei toimi workers.dev-osoitteessa -> reunavälimuisti tehoaa vasta omalla verkkotunnuksella
   (PÄÄTETTÄVÄ, ks. alla). Kuvan tahti ennallaan: tarkistus 5 min välein, uusi kuva 10 min välein.
6. **Päätös 85 (4.6, VERKKO -> kauppakäännökset).** Kauppaversio ei hae EUMETViewistä (`SAT_DIRECT` = verkko tai Dev);
   `data-testbuild` ei enää vaikuta. Worker ei vastaa -> viimeisin tallennettu kuva aikaleimoineen ja ilmoitus
   "Satelliittikuva: ei yhteyttä, näytetään klo … tiedot" 30 min jälkeen (`NET_NOTICE.src.sat`). Simuloitu:
   `screenshots.mjs --states=sat-kauppa-varapolku` (EUMETView-hakuja 0).
7. **Vanhat ajot (3.10, PALVELIN).** Varacronit 3 h: camera-status, alert-fcm, ennustevertailu (+ kpcal-loki).
   Kalibrointiloki omaan työnkulkuun `kpcal-loki.yml` -> haara `kpcal-loki` (aiemmat rivit kopioidaan ensimmäisellä
   ajolla `ennuste-loki`-haarasta), ajastimessa xx.30. ntfy-jäänteet poistettu (FCM on lähettänyt oikeita hälytyksiä:
   esim. ajo 45078551718 22.11. klo 22.35 UTC "Lähetetty 213 / 213", lähetysjonossa hälytyksiä 15.11. alkaen):
   `alert-dryrun.yml`, `ntfy-testi.yml`, `palaute.yml`, `.github/actions/palaute-url`, `scripts/alert-dryrun.mjs`,
   `scripts/ntfy-test.mjs`, ajastin-Workerin `/palaute`-reitti. **Haara `halytys-loki-2` säilytetään**
   (Pekan päätös 23.11.: kalibroinnin kenttätestidata, päätös 47). Palaute-Worker ja sen KV ennallaan (päätös 73).
8. **Pienet (3.9, 3.12).** Hälytysajo lataa ECMWF:stä meta + tarvittavat askeleet (~18 kt/askel, ennen koko 3,3 Mt;
   arvot tarkistettu samoiksi: ero 0). tests.yml vain push. Artefaktisiivous 6 h välein.

## Päätettävää

- **Reunavälimuisti satelliitti-Workerille:** LYKÄTTY 23.11. (Pekka), kunnes Workerit siirretään omaan verkkotunnukseen. toimii vain omalla verkkotunnuksella (esim. `sat.<oma domain>`), ei
  workers.dev-osoitteessa (Cloudflaren Cache API -dokumentaatio; ei voitu tarkistaa ympäristöstä, sivut estetty).
  Koodi on valmis. Omalla verkkotunnuksella uusi kuva näkyisi enintään 30 s myöhemmin (tahti 10 min ennallaan;
  sovellus tarkistaa 2 min välein). Vaihtoehto: Cloudflaren uudempi "Workers Caching", jonka asetuksia ei voitu tarkistaa.
- **HARMONIE: ohitetaanko jo julkaistu ajo?** PÄÄTETTY 23.11. (Pekka): pysyy pois päältä. EI TOTEUTETTU tuotantoon (`HARMONIE_SKIP = False`). Valmis esikysely
  lukee GRIB-viiteajan /download-rajapinnalta pienellä pyynnöllä ja ohittaisi haun, jos ajo on sama ja ennuste ulottuu
  ≥ 27 h. Riski: FMI:n palvelimet voivat antaa hetkellisesti eri ajon (IL:n origintimessa havaittu), jolloin uusi ajo
  viivästyisi seuraavaan hakuun (3 h) -> tuoreus voisi heiketä. Hyöty pieni: HARMONIE tuo uuden ajon lähes joka
  3 h:n hakuun (ajot 3 h välein), ja saman ajon uusintahaku pidentää ennustetta, koska askeleet alkavat hakuhetkestä.
  Säästö olisi enintään ~8 hakua + 8 julkaisua / vrk. Käyttöönotto: `HARMONIE_SKIP = True` (scripts/run_check.py).

## Tarkistettavat

Ks. PR:n kuvaus (puhelin, Actions-lokit, Cloudflare).
