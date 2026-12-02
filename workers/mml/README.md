# Aurora-mml (Cloudflare Worker)

Välittää Maanmittauslaitoksen ortokuvatiilet (WMTS `ortokuva`, CC BY 4.0) sovelluksen ilmakuvapohjaksi (päätös 121, Guide).
MML:n rajapinta vaatii API-avaimen. Avain on vain tämän Workerin salaisuutena `MML_API_KEY`, ei repossa eikä sovelluksessa.

- `GET /orto/{z}/{x}/{y}.jpg` -> tiili (zoom 5–18, vain Suomen alue; muu 404)
- `GET /tila` -> `ok` tai `avain puuttuu`

## Käyttöönotto (Pekka)

1. Luo API-avain: https://www.maanmittauslaitos.fi/rajapinnat/api-avaimen-ohje (kirjautuminen MML:n OmaTiliin).
2. Vie avain salaisuudeksi jommallakummalla tavalla:
   - GitHub: repon Settings > Secrets and variables > Actions > New repository secret, nimi `MML_API_KEY`.
     Julkaisutyönkulku `deploy-mml.yml` vie sen Workerille.
   - tai omalta koneelta: `cd workers/mml && npx wrangler secret put MML_API_KEY`
3. Julkaisu: `deploy-mml.yml` (haaralla käynnistyy, kun `.github/mml-worker.env` muuttuu; mainista käsin).
4. Osoite `https://aurora-mml.pekka-suni.workers.dev` on index.html:n vakiossa `MML_API`.

Testit: `node --test tests/mml-worker.test.mjs`.
