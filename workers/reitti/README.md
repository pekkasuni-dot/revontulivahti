# aurora-reitti

Guiden reittinauha oikeana ajoreittinä (8.12.2026). `GET /reitti?p=lon,lat;lon,lat;...` (2–12 pistettä, Suomi/Ruotsi/Norja)
-> `{c: [[lon, lat]...], w: [reittipisteiden indeksit c:ssä], km, min, legs: [{km, min}]}`. `GET /tila` kertoo, onko avain asetettu.

- Lähde: openrouteservice (HeiGIT), `driving-car`, tulokset CC BY 4.0, maininta "© openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors"
  (sovelluksen Tietoja ja lähteet, Guide-lähteet).
- Avain: tee oma tili https://account.heigit.org (ehdot: yksi tili per henkilö, avainta ei saa laittaa sovellukseen), lisää avain
  GitHubin salaisuudeksi `ORS_API_KEY` ja aja `deploy-reitti.yml`. Käsin: `npx wrangler secret put ORS_API_KEY`.
- Paikka saa olla enintään 5 km tiestä (`REITTI.snapM`); reitti päättyy lähimmälle tielle ja sovellus piirtää loppumatkan katkoviivana.
- Kiintiö (ilmainen taso): 2 000 reittiä / vrk, 40 / min. Guide käyttää 1–2 hakua analyysia kohti. Ennen Guiden myyntiä tarkistetaan
  kaupallinen käyttö (HeiGITin maksullinen taso tai oma OSRM/Valhalla).
- Yksityisyys: sovellus pyöristää lähtöpisteen 3 desimaaliin (~100 m), Worker kaikki pisteet 4 desimaaliin; Workers Logs pois.

## Isokronit (päätös 165, 15.12.2026)
`GET /isokroni?p=lon,lat&min=15,30,45,60` -> `{r: [{min, polys: [[ulkorengas, reiät...]]}]}` (ORS isochrones, `driving-car`).
Julkisen rajapinnan yläraja 60 min ja 10 väliä. Käyttäjä: Guiden Alueet-tila (ARCHITECTURE.md §9.13). Uusi versio julkaistaan
käsin `deploy-reitti.yml`:llä mainista.
