#!/usr/bin/env bash
# Toute écriture d'un coup passe par `write_at_once` (crates/infrastructure/src/fs_temporary.rs, fiche 0188) : un
# fichier temporaire à nom unique dans le dossier du fichier visé, puis le renommage. Deux copies à la main, avec un
# temporaire à nom fixe (la clé de branchement, le rapport de l'essai), avaient existé : deux écritures en même temps y
# partageaient leur fichier temporaire, et un reste d'arrêt brutal y gardait ses droits. Ce contrôle refuse tout
# renommage (`fs::rename(…)`, `rename` importé de `std::fs`) et tout fichier temporaire de `tempfile` qui prend la
# place d'un fichier (`NamedTempFile`, `.persist(…)`) dans le code (hors tests) de toutes les crates : seuls les
# fichiers écrits un à un, avec leur nombre de renommages et leur raison, dans scripts/renommages-exceptions.txt le
# peuvent (le mécanisme lui-même, et les déplacements de vrais fichiers : une note, un dossier, une copie mise de
# côté). Le nombre est exact : un renommage de plus est refusé, un de moins rend l'exception périmée.
#
#   scripts/controle-ecritures-d-un-coup.sh
#
# Sont ignorés : les tests (tout ce qui suit le premier module `#[cfg(test)] mod …` d'un fichier, les fichiers `*_tests.rs`
# et `tests.rs`, les dossiers `testing/` et `tests/`) et les commentaires (`//`).
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible.
# RENOMMAGES_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-ecritures-d-un-coup.sh).
# RENOMMAGES_EXCEPTIONS : fichier des exceptions (par défaut scripts/renommages-exceptions.txt sous la racine).
set -euo pipefail
ROOT=${RENOMMAGES_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${RENOMMAGES_EXCEPTIONS:-$ROOT/scripts/renommages-exceptions.txt}
readonly ROOT EXCEPTIONS

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

# Les renommages : une ligne « fichier<TAB>ligne » par renommage, dans le code hors tests.
find_renames() {
  [ -d "$ROOT/crates" ] || return 0
  find "$ROOT/crates" -path '*/src/*' -name '*.rs' -not -name '*_tests.rs' -not -name 'tests.rs' \
    -not -path '*/testing/*' -not -path '*/tests/*' | sort | while read -r file; do
    awk -v root="$ROOT/" -v file="$file" '
      /^#\[cfg\(test\)\]/ { pending = 1; next }
      pending && /^#\[/ { next }
      pending && /^(pub )?mod / { exit }
      {
        pending = 0
        line = $0; sub(/\/\/.*/, "", line)
        if (line ~ /fs::rename\(|NamedTempFile|\.persist(_noclobber)?\(|use std::fs::.*[^a-z_]rename[^a-z_]/) {
          name = file; sub("^" root, "", name); print name "\t" NR
        }
      }' "$file"
  done
}

check_renames() {
  local file count reason line allowed found
  find_renames > "$work/renames"
  # Les exceptions : « fichier | nombre | raison », une ligne chacune ; les lignes vides et `#` sont des commentaires.
  : > "$work/exceptions"
  if [ -f "$EXCEPTIONS" ]; then
    grep -vE '^[[:space:]]*(#|$)' "$EXCEPTIONS" > "$work/exceptions" || true
  fi
  while IFS='|' read -r file count reason; do
    file=$(printf '%s' "$file" | sed 's/^ *//;s/ *$//')
    count=$(printf '%s' "${count:-}" | sed 's/^ *//;s/ *$//')
    reason=$(printf '%s' "${reason:-}" | sed 's/^ *//;s/ *$//')
    [ -n "$reason" ] || { problem "exception « $file » : la raison manque"; continue; }
    [[ "$count" =~ ^[1-9][0-9]*$ ]] || { problem "exception « $file » : le nombre de renommages manque"; continue; }
    found=$(awk -F'\t' -v f="$file" '$1 == f { n++ } END { print n + 0 }' "$work/renames")
    if [ "$found" -lt "$count" ]; then
      problem "exception périmée : $file renomme $found fois, pas $count (la corriger dans ${EXCEPTIONS#"$ROOT"/})"
    fi
  done < "$work/exceptions"
  while IFS=$'\t' read -r file line; do
    allowed=$(awk -F'|' -v f="$file" '{ a = $1; gsub(/^ +| +$/, "", a); n = $2; gsub(/ /, "", n); if (a == f) print n }' "$work/exceptions" | head -n 1)
    found=$(awk -F'\t' -v f="$file" -v l="$line" '$1 == f && $2 <= l { n++ } END { print n + 0 }' "$work/renames")
    if [ -z "$allowed" ] || [ "$found" -gt "$allowed" ]; then
      problem "renommage hors de l'écriture d'un coup : $file:$line (écrire par write_at_once, crates/infrastructure/src/fs_temporary.rs ; un déplacement de vrai fichier : une exception motivée dans ${EXCEPTIONS#"$ROOT"/})"
    fi
  done < "$work/renames"
}

check_renames
[ "$errors" -eq 0 ] || exit 1
printf '✓ toute écriture d'"'"'un coup passe par write_at_once\n'
