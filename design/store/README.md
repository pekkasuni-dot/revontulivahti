# Kauppakuvat (tehtävä G, 29.11.2026)

App Storen ja Google Playn kuvakaappaukset sekä Playn ominaisuuskuva. **Ei viety kauppoihin.**

## Tee uudelleen

```bash
npm run store-shots                       # kaikki kielet, App Store 6,9" ja 6,3" sekä Google Play
npm run store-shots -- --lang=en          # yksi kieli (fi, en, zh, es, fr; useampi pilkulla)
npm run store-shots -- --store=play --shots=1,4
npm run store-shots -- --offline-map      # ilman verkkoa: pohjakartta tyhjä (vain asettelun tarkistus)
```

Skripti `scripts/store-shots.mjs` tarvitsee verkkoyhteyden vain pohjakarttaan (OpenFreeMap ja maastovarjostus).
Claude-ympäristöstä niihin ei pääse, joten kuvat tehdään GitHub Actionsissa: `.github/workflows/kauppakuvat.yml`
käynnistyy, kun `.github/kauppakuvat.env` (`LANGS=en` tai `LANGS=en,fi,zh,es,fr`) muuttuu `claude/**`-haaralla,
tai käsin haaralta. Valinnainen `STORES=appstore,appstore-63,play` rajaa kaupat. Se kommitoi kuvat samaan haaraan (ei koskaan mainiin). Kiinan otsikot: Noto Sans CJK.

## Kuvat

Kansiot `design/store/<kieli>/<kauppa>/`, kielet `en`, `fi`, `zh`, `es`, `fr`.

| Kauppa | Koko | Kansio |
|---|---|---|
| App Store (iPhone 6,9") | 1320 × 2868 | `<kieli>/appstore/` |
| App Store (iPhone 6,1"/6,3", pakollinen) | 1206 × 2622 | `<kieli>/appstore-63/` |
| Google Play (puhelin, enintään 2:1) | 1080 × 2160 | `<kieli>/play/` |
| Google Play, ominaisuuskuva | 1024 × 500 | Käytössä Pekan oma kuva (ChatGPT-maisema + kuvake + Sora, päätös 104), ei repossa. `en/play/feature-graphic.png` on vanha luonnos (`--feature`). |

PNG, RGB ilman alfakanavaa (ei läpinäkyvyyttä).

| Nro | Tiedosto | Otsikko (en) | PRO | Näkymä |
|---|---|---|---|---|
| 1 | `01-kartta.png` | Aurora and clouds on one map | | Kartta: OVATION + pilvisyys (ECMWF), omat paikat Lapissa, lippu Kilpisjärvellä |
| 2 | `02-tana-yona.png` | Tonight’s best time, hour by hour | | Tänä yönä: Paras aika, kaavio, Pimeää- ja Kuu-kortit |
| 3 | `03-7-yota.png` | 7-night forecast | | 7 vrk -taulukko kuun kuvakkeineen |
| 4 | `04-kamerat.png` | Live aurora cameras | | IRF Kiirunan kaikkitaivaskameran kortti (CC BY 4.0, tekijärivi) |
| 5 | `05-halytykset.png` | Alerts when your chances rise | PRO | Hälytysilmoitus + Revontuliraportti |
| 6 | `06-pilvikerrokset.png` | Cloud layers, fog and satellite | PRO | Tasovalikko: HARMONIE, Yläpilvet valittuna, tuuli 1,5 km |
| 7 | `07-avaruussaa.png` | Space weather: Kp, solar wind and Bz | | Bz-kaavio (6 h) |

Otsikot kaikilla kielillä: `TITLES` skriptissä. Skripti varoittaa, jos otsikko menee yli kahden rivin.

## Data ja sisältö

- Kaikki säädata on skriptin synteettistä "hyvän yön" dataa: torstai 14.1.2027 klo 21.40, oma sijainti Levi,
  Kp 4–5, Bz −8 nT, Lappi enimmäkseen selkeä. Mitään ei haeta NOAA:lta, ECMWF:ltä tms.
- Kuvan 5 ilmoitus on piirretty sovelluksen päälle (järjestelmän ilmoitusta ei voi kuvata selaimessa).
  Otsikko ja teksti ovat sovelluksen omat (`alert-texts.js`, paikan nimi kuten `alertTitleWithNames`).
- `assets/kiruna-irf-aurora.jpg`: IRF Kiirunan kaikkitaivaskamera 1.1.2025 klo 21.00 UTC. Data from Kiruna allsky
  camera provided by Kiruna Atmospheric and Geophysical Observatory at Swedish Institute of Space Physics under
  CC BY 4.0. **Muokattu:** kulman päiväysrivi peitetty mustalla (kuvan muu sisältö ennallaan).
