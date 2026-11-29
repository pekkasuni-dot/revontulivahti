#!/usr/bin/env bash
# gh-pagesin julkaisu (action.yml kuvaa periaatteen). Testi: tests/publish-pages.test.mjs ajaa tämän paikallista
# bare-repoa vastaan (PUBLISH_TEST=1 ohittaa mainin tarkistuksen).
set -euo pipefail

if [ "${PUBLISH_TEST:-}" != "1" ] && [ "${GITHUB_REF:-}" != "refs/heads/main" ]; then
  echo "::error title=Julkaisu estetty::Julkaisu gh-pagesille vain mainista (ajo: ${GITHUB_REF:-?}). Haara-ajon data on fetch-jobin artefaktina."
  exit 1
fi
REMOTE="${PUBLISH_REMOTE:-origin}"
LABEL="${LABEL:-Julkaisu}"
SRC="${SRC:-}"

# Sovelluskoodi aina mainin uusimmasta commitista (2026-10-22, KATSELMOINTI): datatyönkulun oma commit voi olla
# vanhempi kuin main. Juuritason tiedostot + hakemistot; hakemistot korvataan kokonaan (poistetut tiedostot häviävät).
# PÄÄTÖS 101 (29.11.2026): verkkoversio pois julkisesta käytöstä. Juuressa EI ole sovellusta (osoite antaa 404:n),
# vain data/ (kauppaversio, hälytysajo), esikatselu/ ja itsensä poistava sw.js (pages/sw.js: tyhjentää vanhojen
# selainkäyttäjien välimuistin). Sovellus kansiossa dev/ vain Aurora Dev -lataimen käyttöön (scripts/app-dev-loader.html).
ROOT_FILES="data/cameras.json data/kunnat.json"
DEV_FILES="index.html i18n.js alert-texts.js aurora-core.js features.js manifest.webmanifest"
DEV_DIRS="icons lib vendor"
# Poistuneet juuresta: avaussivu-testi.html (2026-10), fonts/ (2.11., suni-ui), embed/ (22.11., päätökset 78 ja 79),
# sovellus (29.11., päätös 101). dev/ korvataan kokonaan. Ei omaa 404.html:ää: GitHubin oletus-404 ei linkitä mihinkään.
GONE="avaussivu-testi.html fonts embed 404.html index.html i18n.js alert-texts.js aurora-core.js features.js manifest.webmanifest icons lib vendor dev"

data_files=()
if [ -n "$SRC" ]; then
  # Ei dataa = hakuskripti totesi ajon keskeneräiseksi tai jo julkaistuksi (run_guard.py / run_check.py): ei julkaisua.
  shopt -s nullglob
  data_files=("$SRC"/*.json)
  shopt -u nullglob
  if [ ${#data_files[@]} -eq 0 ]; then
    echo "::notice title=Ei julkaisua::Ei uutta dataa - gh-pages ennallaan."
    exit 0
  fi
fi

git config user.name "pilvibotti"
git config user.email "actions@users.noreply.github.com"

# Datatiedostot objekteiksi kerran (sama tiiviste kaikilla yrityksillä ja varmistuksessa).
DATA_INFO="$(mktemp)"
for f in "${data_files[@]}"; do
  printf '100644 %s\tdata/%s\n' "$(git hash-object -w -- "$f")" "$(basename "$f")" >> "$DATA_INFO"
done

git fetch -q --no-tags --filter=blob:none --depth=1 "$REMOTE" "+refs/heads/main:refs/rv-publish/main"
MAIN="$(git rev-parse refs/rv-publish/main)"
echo "Sovelluskoodi: main ${MAIN:0:7} ($(wc -l < "$DATA_INFO") datatiedostoa)"

IDX="$(mktemp -u)"
cleanup(){ rm -f "$IDX" "$DATA_INFO"; git update-ref -d refs/rv-publish/main 2>/dev/null || true; git update-ref -d refs/rv-publish/pages 2>/dev/null || true; }
trap cleanup EXIT

# Onko kaikki tämän julkaisun data annetussa commitissa (sama polku, sama tiiviste)?
data_in(){
  local c="$1" meta id path got
  while IFS=$'\t' read -r meta path; do
    id="${meta#100644 }"
    got="$(git rev-parse -q --verify "$c:$path" 2>/dev/null || true)"
    [ "$got" = "$id" ] || return 1
  done < "$DATA_INFO"
}

for attempt in 1 2 3 4 5 6; do
  BASE=""
  if git fetch -q --no-tags --filter=blob:none --depth=1 "$REMOTE" "+refs/heads/gh-pages:refs/rv-publish/pages" 2>/dev/null; then
    BASE="$(git rev-parse refs/rv-publish/pages)"
  else
    echo "gh-pages puuttuu - ensimmäinen julkaisu."
  fi
  export GIT_INDEX_FILE="$IDX"
  rm -f "$IDX"
  if [ -n "$BASE" ]; then git read-tree "$BASE"; else git read-tree --empty; fi
  # shellcheck disable=SC2086
  git ls-files -z -- $GONE | git update-index -z --force-remove --stdin
  # shellcheck disable=SC2086
  git ls-tree -r "$MAIN" -- $ROOT_FILES | git update-index --index-info
  # shellcheck disable=SC2086
  git ls-tree -r "$MAIN" -- $DEV_FILES $DEV_DIRS | sed 's#\t#\tdev/#' | git update-index --index-info
  git ls-tree "$MAIN" -- pages/sw.js pages/robots.txt | sed 's#\tpages/#\t#' | git update-index --index-info
  [ -s "$DATA_INFO" ] && git update-index --index-info < "$DATA_INFO"
  TREE="$(git write-tree --missing-ok)"
  # Päätös 101: juuressa ei koskaan sovellusta (varmistus; GONE poistaa sen joka tapauksessa).
  if git ls-tree --name-only "$TREE" | grep -qxE 'index.html|i18n.js|lib|vendor|icons|manifest.webmanifest'; then
    echo "::error title=Julkaisu estetty::gh-pagesin juureen olisi tullut sovellus (päätös 101)"; exit 1
  fi   # --missing-ok: muuten git hakee puuttuvat (vanhat) blobit
  unset GIT_INDEX_FILE
  if [ -n "$BASE" ] && [ "$TREE" = "$(git rev-parse "$BASE^{tree}")" ]; then
    echo "Ei muutoksia - ei julkaista uudelleen."
    exit 0
  fi
  COMMIT="$(git commit-tree "$TREE" -m "$LABEL $(date -u +'%Y-%m-%d %H:%M') UTC")"
  # pack.window=0: ei delta-pakkausta -> pack-objects ei hae korvattavien tiedostojen vanhoja versioita delta-pohjiksi
  # (lazy fetch; --no-thin haki jopa muuttumattomia blobeja). Data on PNG/JSONia, delta ei juuri pienennä sitä.
  if git -c pack.window=0 push -q --force-with-lease="refs/heads/gh-pages:$BASE" "$REMOTE" "$COMMIT:refs/heads/gh-pages"; then
    # Varmistus (kohta 3.1): päätyikö data gh-pagesille? Uusi haku, ei luoteta pushin vastaukseen.
    if git fetch -q --no-tags --filter=blob:none --depth=1 "$REMOTE" "+refs/heads/gh-pages:refs/rv-publish/pages" \
       && data_in refs/rv-publish/pages; then
      TIP="$(git rev-parse refs/rv-publish/pages)"
      echo "Julkaistu: gh-pages ${TIP:0:7}$([ "$TIP" = "$COMMIT" ] || echo " (myöhempi julkaisu sisältää tämän datan)") - $(wc -l < "$DATA_INFO") datatiedostoa varmistettu."
      exit 0
    fi
    echo "::warning title=Julkaisu ei näy gh-pagesilla::Yritys $attempt: data puuttuu kärjestä, julkaistaan uudelleen."
  else
    echo "Yritys $attempt: gh-pages muuttui välissä (lease), kootaan uudelleen uusimman päälle."
  fi
  sleep $(( attempt * 2 + RANDOM % 5 ))
done
echo "::error title=Julkaisu epäonnistui::gh-pagesille ei saatu julkaistua 6 yrityksellä."
exit 1
