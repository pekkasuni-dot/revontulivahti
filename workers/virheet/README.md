# Aurora-virheet (Cloudflare Worker)

Sovelluksen JavaScript-virheiden vastaanotto (päätös 84, 22.11.2026). **Julkaistu 22.11.2026:** https://aurora-virheet.pekka-suni.workers.dev (`/v1/virhe`), sovelluksen `ERR_API`.

- `POST /v1/virhe` JSON: `msg` (virheteksti), `stack` (pino), `ver` (sovelluksen versio, Dev-versiossa `-dev`),
  `platform` (ios / android / web). Muut kentät jätetään pois. Ei laitetunnistetta, ei sijaintia.
- Tekstit siistitään sovelluksessa (`AuroraCore.errSanitize`) ja uudelleen tässä (`src/virhe.js` `sanitize`, sama
  kaava, testi vertaa): osoitteista jää tiedostonimi, desimaaliluvut ja pitkät numerosarjat -> `#`.
- Tallennus KV `VIRHEET`: `e:<päivä>:<tiiviste>` = sama virhe samana päivänä yhtenä rivinä (`n` = määrä), säilytys
  30 vrk; metatiedoissa `{n, msg, ver, platform}` -> yhteenveto avainlistauksesta.
- Rajat: laitteessa 3 / istunto ja 10 / vrk, sama virhe kerran istunnossa (`AuroraCore.ERR_REPORT`); täällä
  20 / vrk / IP-tiiviste ja koko palvelu 250 / vrk (KV:n ilmaistaso 1 000 kirjoitusta / vrk, enintään 3 / ilmoitus).
  IP:tä ei tallenneta; tiiviste vain laskurin avaimessa 2 vrk.

Käyttöönotto (Pekka):
1. Actions > **Julkaise virhe-Worker** (`deploy-virheet.yml`) mainista. Luo KV-nimiavaruuden, kirjoittaa id:n
   ja julkaisee; tarkistus: tyhjä pyyntö -> 400. Tokenilla oltava Workers Scripts: Edit ja Workers KV Storage: Edit.
2. Kirjoita osoite `https://aurora-virheet.<tili>.workers.dev` index.html:n `ERR_API`-vakioon (oma PR). Vasta silloin
   sovellus alkaa lähettää (verkkomuutos; kauppaversio uudesta käännöksestä).
3. Yhteenveto: Actions > **JS-virheiden yhteenveto** (`virheet-yhteenveto.yml`).
