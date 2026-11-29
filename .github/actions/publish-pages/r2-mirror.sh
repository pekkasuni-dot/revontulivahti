#!/usr/bin/env bash
# Datan varajakelu Cloudflare R2:een (päätös 106, 30.11.2026). Kopioi saman datan kuin publish.sh samoilla poluilla
# säilöön aurora-data (julkinen osoite https://data.suniapps.com/<polku>). Sovellus hakee sieltä, jos GitHub Pages ei
# vastaa (index.html DATA_MIRROR, AuroraCore.dataFetchPlan).
#   SRC        = hakemisto, jonka *.json -> data/<nimi> (sama kuin publish.sh). Tyhjä = sovelluskoodin synkkaus:
#                kopioidaan mainin käsin ylläpidetyt data/cameras.json ja data/kunnat.json.
#   R2_DIR     = (valinnainen, r2-varajakelu.yml) koko hakemisto rekursiivisesti säilön juureen.
#   R2_STRICT  = 1 -> virhe palauttaa nollasta poikkeavan koodin (vain käsiajossa). Muuten AINA exit 0: R2-vaihe ei saa
#                kaataa pääjulkaisua, virhe näkyy lokissa ::warning-rivinä.
set -uo pipefail
BUCKET="${R2_BUCKET:-aurora-data}"
SRC="${SRC:-}"
R2_DIR="${R2_DIR:-}"
# Pages palvelee max-age=600; varaosoite hieman tuoreempana. Askeltiedostot haetaan ?run=-tunnisteella (eri avain).
CACHE_CONTROL="${R2_CACHE_CONTROL:-public, max-age=300}"

fail(){
  echo "::warning title=R2-varajakelu epäonnistui::$1 (GitHub Pages -julkaisu on tehty; varaosoite voi olla vanha)."
  [ "${R2_STRICT:-}" = "1" ] && exit 1
  exit 0
}
if [ -z "${R2_ACCESS_KEY_ID:-}" ] || [ -z "${R2_SECRET_ACCESS_KEY:-}" ] || [ -z "${R2_ENDPOINT:-}" ]; then
  fail "R2-salaisuudet puuttuvat (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT)"
fi
command -v aws >/dev/null || fail "aws-komento puuttuu ajokoneelta"

export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
export AWS_DEFAULT_REGION=auto AWS_EC2_METADATA_DISABLED=true
# aws-cli 2.23+ lisää oletuksena CRC-tarkisteet, joita R2 ei kaikissa kutsuissa hyväksy -> vain kun pakollinen.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
S3=(aws s3 --endpoint-url "$R2_ENDPOINT" --only-show-errors)

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
if [ -n "$R2_DIR" ]; then
  [ -d "$R2_DIR" ] || fail "hakemisto $R2_DIR puuttuu"
  cp -r "$R2_DIR"/. "$STAGE"/
elif [ -n "$SRC" ]; then
  mkdir -p "$STAGE/data"
  shopt -s nullglob
  files=("$SRC"/*.json)
  shopt -u nullglob
  [ ${#files[@]} -eq 0 ] && { echo "R2: ei uutta dataa - ei kopioitavaa."; exit 0; }
  cp -- "${files[@]}" "$STAGE/data/"
else
  # Sovelluskoodin synkkaus: käsin ylläpidetyt datatiedostot mainista (checkout on harva, haetaan gitistä).
  mkdir -p "$STAGE/data"
  REMOTE="${PUBLISH_REMOTE:-origin}"
  git fetch -q --no-tags --filter=blob:none --depth=1 "$REMOTE" "+refs/heads/main:refs/rv-r2/main" || fail "mainin haku epäonnistui"
  for p in data/cameras.json data/kunnat.json; do
    git show "refs/rv-r2/main:$p" > "$STAGE/$p" 2>/dev/null || { rm -f "$STAGE/$p"; echo "R2: $p puuttuu mainista, ohitetaan."; }
  done
  git update-ref -d refs/rv-r2/main 2>/dev/null || true
fi

n="$(find "$STAGE" -type f -name '*.json' | wc -l)"
[ "$n" -eq 0 ] && { echo "R2: ei kopioitavaa."; exit 0; }
ok=""
for attempt in 1 2 3; do
  if "${S3[@]}" cp "$STAGE/" "s3://$BUCKET/" --recursive --exclude '*' --include '*.json' \
       --content-type 'application/json; charset=utf-8' --cache-control "$CACHE_CONTROL"; then ok=1; break; fi
  echo "R2: yritys $attempt epäonnistui, uusitaan."
  sleep $(( attempt * 5 ))
done
[ -n "$ok" ] || fail "kopiointi säilöön $BUCKET epäonnistui 3 yrityksellä"
echo "R2: $n tiedostoa kopioitu säilöön $BUCKET ($(cd "$STAGE" && find . -type f -name '*.json' | head -3 | sed 's#^\./##' | tr '\n' ' ')...)."
exit 0
