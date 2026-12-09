#!/usr/bin/env bash
# Toute création de dossier passe par `CreateFolder` ou `EnsureFolder` (crates/application/src/use_cases/folders.rs,
# fiche 0171) : ils appliquent la règle du dossier des fiches (fiche 0158, un dossier refusé ne laisse rien derrière
# lui). Cinq copies de « créer chaque niveau absent » avaient existé, dont deux qui contournaient ce refus (audit des
# règles métier, 04/12). Ce contrôle refuse tout appel direct `.create_folder(…)` dans le code (hors tests) des
# crates `application` et `api` : seules les exceptions écrites une à une, avec leur raison, dans
# scripts/creations-de-dossiers-exceptions.txt le peuvent (un fichier, une raison) ; une exception qui ne correspond
# plus à rien est refusée : la liste ne grossit pas en silence.
#
#   scripts/controle-creations-de-dossiers.sh
#
# Sont ignorés : les tests (tout ce qui suit le premier module `#[cfg(test)] mod …` d'un fichier, les fichiers `*_tests.rs` et
# `tests.rs`, `crates/application/src/testing/`, les dossiers `tests/`) et les commentaires (`//`). Les appels sur plusieurs
# lignes sont vus : seul `.create_folder(` compte.
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible.
# DOSSIERS_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-creations-de-dossiers.sh).
# DOSSIERS_EXCEPTIONS : fichier des exceptions (par défaut scripts/creations-de-dossiers-exceptions.txt sous la racine).
set -euo pipefail
ROOT=${DOSSIERS_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${DOSSIERS_EXCEPTIONS:-$ROOT/scripts/creations-de-dossiers-exceptions.txt}
readonly ROOT EXCEPTIONS

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

# Les appels directs : une ligne « fichier<TAB>ligne » par appel, dans le code hors tests.
find_creations() {
  local crate
  for crate in application api; do
    [ -d "$ROOT/crates/$crate/src" ] || continue
    find "$ROOT/crates/$crate/src" -name '*.rs' -not -name '*_tests.rs' -not -name 'tests.rs' \
      -not -path '*/testing/*' -not -path '*/tests/*' | sort
  done | while read -r file; do
    awk -v root="$ROOT/" -v file="$file" '
      /^#\[cfg\(test\)\]/ { pending = 1; next }
      pending && /^#\[/ { next }
      pending && /^(pub )?mod / { exit }
      {
        pending = 0
        line = $0; sub(/\/\/.*/, "", line)
        if (line ~ /\.create_folder\(/) { name = file; sub("^" root, "", name); print name "\t" NR }
      }' "$file"
  done
}

check_creations() {
  local file line reason
  find_creations > "$work/creations"
  # Les exceptions : « fichier | raison », une ligne chacune ; les lignes vides et `#` sont des commentaires.
  : > "$work/exceptions"
  if [ -f "$EXCEPTIONS" ]; then
    grep -vE '^[[:space:]]*(#|$)' "$EXCEPTIONS" > "$work/exceptions" || true
  fi
  while IFS='|' read -r file reason; do
    file=$(printf '%s' "$file" | sed 's/^ *//;s/ *$//'); reason=$(printf '%s' "${reason:-}" | sed 's/^ *//;s/ *$//')
    [ -n "$reason" ] || { problem "exception « $file » : la raison manque"; continue; }
    awk -F'\t' -v f="$file" '$1 == f { found = 1 } END { exit !found }' "$work/creations" \
      || problem "exception périmée : $file ne crée plus de dossier directement (la retirer de ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/exceptions"
  while IFS=$'\t' read -r file line; do
    awk -F'|' -v f="$file" '{ a = $1; gsub(/^ +| +$/, "", a); if (a == f) found = 1 } END { exit !found }' "$work/exceptions" \
      || problem "création directe d'un dossier : $file:$line (passer par CreateFolder ou EnsureFolder, crates/application/src/use_cases/folders.rs ; sinon une exception motivée dans ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/creations"
}

check_creations
[ "$errors" -eq 0 ] || exit 1
printf '✓ toute création de dossier passe par CreateFolder ou EnsureFolder\n'
