#!/usr/bin/env bash
# RÉGRESSION VISUELLE (doc/decisions/0175) : compare treize écrans, en thème clair et en thème sombre, à leurs photos de
# référence (ui/e2e/visuel/photos/), dans WebKit, sur des données, une heure et une fenêtre figées. Aucun pixel de
# différence n'est permis. Jouée par `scripts/ci.sh --fonction`, pas par la barrière de commit.
#
#   scripts/regression-visuelle.sh                comparer ; une différence fait échouer (sortie 1) et laisse, pour
#                                                 chaque écran changé, la photo attendue, la photo obtenue et leur
#                                                 différence dans build/test-results-visuel/
#   scripts/regression-visuelle.sh --accepter     après un changement VOULU d'apparence : remplace les photos qui
#                                                 diffèrent (et écrit celles qui manquent) par les nouvelles, puis
#                                                 compare de nouveau ; les photos changées se relisent, puis se commitent
#   Tout autre argument va à Playwright, par exemple `-g crm` pour un seul écran.
set -euo pipefail
cd "$(dirname "$0")/../ui"
readonly CONFIG=playwright.visuel.config.ts
readonly PHOTOS=e2e/visuel/photos

ACCEPT=0
FORWARDED=()
for argument in "$@"; do
  case "$argument" in
    --accepter) ACCEPT=1 ;;
    *) FORWARDED+=("$argument") ;;
  esac
done

compare() {
  npx --no-install playwright test -c "$CONFIG" --update-snapshots=none ${FORWARDED[@]+"${FORWARDED[@]}"}
}

if [ "$ACCEPT" -eq 1 ]; then
  npx --no-install playwright test -c "$CONFIG" --update-snapshots=changed ${FORWARDED[@]+"${FORWARDED[@]}"}
  # Une photo acceptée doit se retrouver telle quelle au passage suivant : sinon l'écran n'est pas stable.
  compare
  printf '\nPhotos changées (à regarder avant de commiter) :\n'
  git status --short -- "$PHOTOS"
  exit 0
fi
if ! compare; then
  printf '\n✗ Un écran diffère de sa photo de référence : voir build/test-results-visuel/ (photo attendue, obtenue, différence).\n' >&2
  printf '  Changement voulu : scripts/regression-visuelle.sh --accepter, puis relire et commiter les photos.\n' >&2
  exit 1
fi
