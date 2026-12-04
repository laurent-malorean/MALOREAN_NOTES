#!/usr/bin/env bash
# Le graphe des dépendances entre crates et le lieu des effets système (doc/developpement/architecture.md,
# fiche 0148). Deux contrôles, sans rien compiler :
#   1. Liaisons : `cargo metadata` donne les dépendances de chaque crate du projet (normales, de test, de
#      construction) ; seules celles du graphe ci-dessous sont permises. `domain` ne dépend de rien d'autre que
#      de `unicode-normalization` (hors dépendances de test). Une crate peut se prendre elle-même en dépendance de
#      test (`api = { workspace = true, features = ["testing"] }` dans ses `[dev-dependencies]`) : c'est la façon de
#      donner à ses tests d'intégration les appuis réservés aux tests (fonctionnalité `testing`) ; ce n'est pas une
#      liaison vers une autre crate.
#   2. Effets : `std::fs`, `std::process` et `std::net` (y compris `std::os::<système>::…` et les `use std::{…}`
#      groupés) n'apparaissent que dans la crate `infrastructure`. Les exceptions sont écrites une à une, avec leur
#      raison, dans scripts/graphe-des-crates-exceptions.txt (un fichier, un effet, une raison) ; une exception qui
#      ne correspond plus à rien est refusée : la liste ne grossit pas en silence.
#
#   scripts/controle-graphe-crates.sh
#
# Sortie : 0 tout est permis ; 1 sinon, avec chaque écart lisible.
# GRAPHE_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-graphe-crates.sh).
# GRAPHE_EXCEPTIONS : fichier des exceptions (par défaut scripts/graphe-des-crates-exceptions.txt sous la racine).
set -euo pipefail
ROOT=${GRAPHE_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${GRAPHE_EXCEPTIONS:-$ROOT/scripts/graphe-des-crates-exceptions.txt}
readonly ROOT EXCEPTIONS
# Les crates du projet et ce que chacune peut tirer des autres : le sens va vers le stable.
readonly ALLOWED_LINKS='domain:
application:domain
infrastructure:application domain
api:application domain
app:api application domain infrastructure'
# Ce que `domain` peut tirer de l'extérieur du projet (dépendances normales et de construction).
readonly DOMAIN_EXTERNAL='unicode-normalization'
readonly EFFECT_CRATE=infrastructure

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

check_links() {
  local metadata="$work/metadata.json" crate name allowed kind
  command -v jq >/dev/null || { printf '✗ outil manquant : jq\n' >&2; exit 1; }
  cargo metadata --no-deps --offline --format-version 1 --manifest-path "$ROOT/Cargo.toml" > "$metadata" \
    || { printf '✗ cargo metadata a échoué\n' >&2; exit 1; }
  local project
  project=$(jq -r '.packages[].name' "$metadata" | sort)
  for crate in $project; do
    printf '%s\n' "$ALLOWED_LINKS" | grep -q "^${crate}:" \
      || problem "la crate « $crate » n'est pas dans le graphe permis (scripts/controle-graphe-crates.sh)"
  done
  # Une dépendance par ligne : crate, dépendance, genre (normal, dev, build).
  jq -r '.packages[] | .name as $crate | .dependencies[] | [$crate, .name, (.kind // "normal")] | @tsv' "$metadata" \
    | while IFS=$'\t' read -r crate name kind; do
      if [ "$name" = "$crate" ] && [ "$kind" = dev ]; then
        continue
      elif printf '%s\n' "$project" | grep -qx "$name"; then
        allowed=$(printf '%s\n' "$ALLOWED_LINKS" | sed -n "s/^${crate}://p")
        case " $allowed " in
          *" $name "*) ;;
          *) printf '%s\t%s\t%s\n' "$crate" "$name" "$kind" ;;
        esac
      elif [ "$crate" = domain ] && [ "$kind" != dev ] && [ "$name" != "$DOMAIN_EXTERNAL" ]; then
        printf '%s\t%s\t%s\n' "$crate" "$name" "$kind"
      fi
    done > "$work/forbidden-links"
  while IFS=$'\t' read -r crate name kind; do
    problem "liaison interdite : $crate dépend de $name ($kind) ; permis pour $crate : « $(printf '%s\n' "$ALLOWED_LINKS" | sed -n "s/^${crate}://p") »"
  done < "$work/forbidden-links"
}

# Les effets système cités hors de la crate des effets : une ligne « fichier<TAB>ligne<TAB>effet » par citation.
# Les commentaires (`//`) ne comptent pas.
find_effects() {
  find "$ROOT/crates" -name '*.rs' -not -path '*/target/*' -not -path "$ROOT/crates/$EFFECT_CRATE/*" | sort | while read -r file; do
    awk -v root="$ROOT/" -v file="$file" '
      function note(kind) { sub("^" root, "", file); print file "\t" NR "\t" kind }
      {
        line = $0; sub(/\/\/.*/, "", line)
        if (match(line, /std::(os::[a-z]+::)?(fs|process|net)([^A-Za-z0-9_]|$)/)) {
          text = substr(line, RSTART, RLENGTH); sub(/^std::(os::[a-z]+::)?/, "", text); sub(/[^a-z]+$/, "", text); note(text)
        }
        if (grouped != "" || line ~ /use[ \t]+std::\{/) {
          grouped = grouped " " line
          if (line ~ /;/) {
            text = grouped; grouped = ""
            if (text ~ /(^|[^A-Za-z0-9_:])fs([^A-Za-z0-9_]|$)/) note("fs")
            if (text ~ /(^|[^A-Za-z0-9_:])process([^A-Za-z0-9_]|$)/) note("process")
            if (text ~ /(^|[^A-Za-z0-9_:])net([^A-Za-z0-9_]|$)/) note("net")
          }
        }
      }' "$file"
  done
}

check_effects() {
  local file line effect reason
  find_effects > "$work/effects"
  # Les exceptions : « fichier | effet | raison », une ligne chacune ; les lignes vides et `#` sont des commentaires.
  : > "$work/exceptions"
  if [ -f "$EXCEPTIONS" ]; then
    grep -vE '^[[:space:]]*(#|$)' "$EXCEPTIONS" > "$work/exceptions" || true
  fi
  while IFS='|' read -r file effect reason; do
    file=$(printf '%s' "$file" | sed 's/^ *//;s/ *$//'); effect=$(printf '%s' "$effect" | sed 's/^ *//;s/ *$//')
    reason=$(printf '%s' "${reason:-}" | sed 's/^ *//;s/ *$//')
    case "$effect" in fs | process | net) ;; *) problem "exception « $file | $effect » : l'effet doit être fs, process ou net"; continue ;; esac
    [ -n "$reason" ] || { problem "exception « $file | $effect » : la raison manque"; continue; }
    awk -F'\t' -v f="$file" -v e="$effect" '$1 == f && $3 == e { found = 1 } END { exit !found }' "$work/effects" \
      || problem "exception périmée : $file ne cite plus std::$effect (la retirer de ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/exceptions"
  while IFS=$'\t' read -r file line effect; do
    awk -F'|' -v f="$file" -v e="$effect" '{ a = $1; b = $2; gsub(/^ +| +$/, "", a); gsub(/^ +| +$/, "", b); if (a == f && b == e) found = 1 } END { exit !found }' "$work/exceptions" \
      || problem "std::$effect hors de la crate $EFFECT_CRATE : $file:$line (les effets système vivent dans $EFFECT_CRATE ; sinon une exception motivée dans ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/effects"
}

check_links
check_effects
[ "$errors" -eq 0 ] || exit 1
printf '✓ graphe des crates et effets système conformes\n'
