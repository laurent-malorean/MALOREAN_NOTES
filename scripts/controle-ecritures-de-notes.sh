#!/usr/bin/env bash
# Toute réécriture d'une note passe par `NoteEdit` (doc/decisions/0150, doc/developpement/code.md) : un cas
# d'usage qui lit une note puis la réécrit sans la garder perd en silence la modification faite entre-temps par
# une autre tâche (éditeur, outil MCP). `NoteEdit` (crates/application/src/note_edit.rs) garde la note, la lit et
# ne réécrit que ce qu'il a lu. Ce contrôle refuse tout appel direct `.write(…)` ou `.write_keeping_date(…)` dans
# le code (hors tests) des crates `application` et `api` : seules les exceptions écrites une à une, avec leur
# raison, dans scripts/ecritures-de-notes-exceptions.txt le peuvent (un fichier, une raison) ; une exception qui ne
# correspond plus à rien est refusée : la liste ne grossit pas en silence.
#
#   scripts/controle-ecritures-de-notes.sh
#
# Sont ignorés : les tests (tout ce qui suit le premier module `#[cfg(test)] mod …` d'un fichier, les fichiers `*_tests.rs` et
# `tests.rs`, `crates/application/src/testing/`, les dossiers `tests/`), les commentaires (`//`), et `.write()` sans
# argument (le verrou d'une `RwLock`). Les appels sur plusieurs lignes sont vus : seul `.write(` compte.
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible.
# ECRITURES_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-ecritures-de-notes.sh).
# ECRITURES_EXCEPTIONS : fichier des exceptions (par défaut scripts/ecritures-de-notes-exceptions.txt sous la racine).
set -euo pipefail
ROOT=${ECRITURES_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${ECRITURES_EXCEPTIONS:-$ROOT/scripts/ecritures-de-notes-exceptions.txt}
readonly ROOT EXCEPTIONS

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

# Les appels directs : une ligne « fichier<TAB>ligne » par appel, dans le code hors tests.
find_writes() {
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
        if (line ~ /\.(write|write_keeping_date)\(([^)]|$)/) { name = file; sub("^" root, "", name); print name "\t" NR }
      }' "$file"
  done
}

check_writes() {
  local file line reason
  find_writes > "$work/writes"
  # Les exceptions : « fichier | raison », une ligne chacune ; les lignes vides et `#` sont des commentaires.
  : > "$work/exceptions"
  if [ -f "$EXCEPTIONS" ]; then
    grep -vE '^[[:space:]]*(#|$)' "$EXCEPTIONS" > "$work/exceptions" || true
  fi
  while IFS='|' read -r file reason; do
    file=$(printf '%s' "$file" | sed 's/^ *//;s/ *$//'); reason=$(printf '%s' "${reason:-}" | sed 's/^ *//;s/ *$//')
    [ -n "$reason" ] || { problem "exception « $file » : la raison manque"; continue; }
    awk -F'\t' -v f="$file" '$1 == f { found = 1 } END { exit !found }' "$work/writes" \
      || problem "exception périmée : $file n'écrit plus de note directement (la retirer de ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/exceptions"
  while IFS=$'\t' read -r file line; do
    awk -F'|' -v f="$file" '{ a = $1; gsub(/^ +| +$/, "", a); if (a == f) found = 1 } END { exit !found }' "$work/exceptions" \
      || problem "écriture directe d'une note : $file:$line (passer par NoteEdit, crates/application/src/note_edit.rs : open puis overwrite, ou create ; sinon une exception motivée dans ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/writes"
}

check_writes
[ "$errors" -eq 0 ] || exit 1
printf '✓ toute réécriture de note passe par NoteEdit\n'
