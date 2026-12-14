# Aurora-mml (Cloudflare Worker)

Välittää Maanmittauslaitoksen ortokuvatiilet (WMTS `ortokuva`, CC BY 4.0) sovelluksen ilmakuvapohjaksi (päätös 147, Guide).
MML:n rajapinta vaatii API-avaimen. Avain on vain tämän Workerin salaisuutena `MML_API_KEY`, ei repossa eikä sovelluksessa.

- `GET /orto/{z}/{x}/{y}.jpg` -> tiili (zoom 5–18, vain Suomen alue; muu 404)
- `GET /tila` -> `ok` tai `avain puuttuu`
- `GET /esri/{z}/{x}/{y}.jpg` -> Esri World Imagery (päätös 161, Pohjola −25…45° E, 54…81,5° N, zoom 3–17; avain `ESRI_API_KEY`)
- `GET /esri/attr` -> kuvalähteiden maininta (copyrightText), `GET /esri/tila` -> `ok` tai `avain puuttuu`

Esrin avain: ArcGIS Location Platform > Developer credentials > API key (oikeus Taustakartat > Basemap Styles Service; ibasemaps-api vaatii avaimen `?token=`-parametrina, otsake antaa 499) -> GitHubin salaisuus `ESRI_API_KEY`, `deploy-mml.yml` vie sen Workerille.

## Käyttöönotto (Pekka)

1. Luo API-avain: https://www.maanmittauslaitos.fi/rajapinnat/api-avaimen-ohje (kirjautuminen MML:n OmaTiliin).
2. Vie avain salaisuudeksi jommallakummalla tavalla:
   - GitHub: repon Settings > Secrets and variables > Actions > New repository secret, nimi `MML_API_KEY`.
     Julkaisutyönkulku `deploy-mml.yml` vie sen Workerille.
   - tai omalta koneelta: `cd workers/mml && npx wrangler secret put MML_API_KEY`
3. Julkaisu: `deploy-mml.yml` (haaralla käynnistyy, kun `.github/mml-worker.env` muuttuu; mainista käsin).
4. Osoite `https://aurora-mml.pekka-suni.workers.dev` on index.html:n vakiossa `MML_API`.

Testit: `node --test tests/mml-worker.test.mjs`.
