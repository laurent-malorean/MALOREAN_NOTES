#!/usr/bin/env bash
# Les sommes de contrôle d'une livraison (fiche 0165) : écrit dans <dossier> le fichier
# `MALOREAN-Notes-<numéro>-SHA256.txt`, une ligne `somme  nom` par `.dmg` (le format de `shasum -a 256`, que
# `shasum -a 256 -c` relit). Le numéro est celui des noms des `.dmg` (`MALOREAN-Notes-<numéro>-<architecture>.dmg`) :
# ils doivent tous le même, sinon échec. Joué par .github/workflows/application.yml sur les `.dmg` joints à la Release.
#
#   scripts/sommes-de-controle.sh <dossier>
#
# Sortie : 0 et le chemin du fichier de sommes sur la sortie standard ; 1 avec la raison lisible, sans fichier laissé.
set -euo pipefail

fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
[ "$#" -eq 1 ] || fail "usage : scripts/sommes-de-controle.sh <dossier>"
readonly DIR=$1
[ -d "$DIR" ] || fail "dossier introuvable : $DIR"

readonly NAME='MALOREAN-Notes-([0-9]+\.[0-9]+\.[0-9]+)-[A-Za-z0-9_]+\.dmg'
cd "$DIR"
shopt -s nullglob
dmgs=(*.dmg)
[ "${#dmgs[@]}" -gt 0 ] || fail "aucun .dmg dans $DIR"

number=
for dmg in "${dmgs[@]}"; do
  [[ $dmg =~ ^$NAME$ ]] || fail "« $dmg » n'est pas de la forme MALOREAN-Notes-<numéro>-<architecture>.dmg"
  if [ -z "$number" ]; then number=${BASH_REMATCH[1]}
  elif [ "$number" != "${BASH_REMATCH[1]}" ]; then fail "numéros différents : $number, ${BASH_REMATCH[1]}"; fi
done

readonly SUMS="MALOREAN-Notes-${number}-SHA256.txt"
# Écriture atomique : un fichier temporaire puis le renommage ; jamais un fichier de sommes à moitié écrit.
temporary=$(mktemp ".sommes.XXXXXX")
trap 'rm -f -- "$temporary"' EXIT
LC_ALL=C shasum -a 256 "${dmgs[@]}" > "$temporary"
chmod 644 "$temporary"
mv -f -- "$temporary" "$SUMS"
printf '%s/%s\n' "$PWD" "$SUMS"
