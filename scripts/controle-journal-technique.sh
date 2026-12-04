#!/usr/bin/env bash
# Le journal technique ne contient jamais de contenu, de nom, de chemin ni de secret (doc/decisions/0153,
# doc/developpement/code.md). La couche du journal ne garde que les champs `operation`, `result`, `code`, `cause`,
# `version` et `duration_ms` (un nombre de millisecondes, fiche 0167) ; ce contrôle refuse, dans le code (hors tests) de toutes les crates, un événement `tracing::…!`
# qui porte un autre champ (donc une erreur entière `%error`, un chemin `%path`, un titre…) ou dont le message
# n'est pas une phrase fixe (une accolade `{` = une valeur formatée dans le message). Un span (`tracing::…_span!`)
# ne porte que le champ `correlation` (le numéro d'action posé à l'entrée des commandes, fiche 0167) : le journal ne
# garde de tout span que lui, et ce contrôle refuse tout autre champ, `span!` et `#[instrument]` (qui écrirait les
# arguments de la fonction en champs).
#
#   scripts/controle-journal-technique.sh
#
# Sont ignorés : les tests (tout ce qui suit le premier module `#[cfg(test)] mod …` d'un fichier, les fichiers `*_tests.rs`
# et `tests.rs`, `crates/application/src/testing/`, les dossiers `tests/`) et les commentaires (`//`). Les appels sur plusieurs
# lignes sont vus en entier.
#
# Un second contrôle, sur tout fichier `.rs` des crates, tests compris : un test installe son abonné `tracing` par
# `application::testing::with_subscriber` (crates/application/src/testing/events.rs), jamais par
# `tracing::subscriber::with_default` ni `set_default` : seul, un tel abonné fait ignorer en silence, selon l'ordre des
# tests, un événement que l'abonné d'un autre test a vu en premier (doc/developpement/code.md). Ce fichier est le seul permis.
#
# Un troisième contrôle, sur le diagnostic local (fiche 0169) : dès que `crates/domain/src/diagnostic.rs` existe, sa preuve de
# confidentialité `crates/app/tests/diagnostic_privacy.rs` (le test `nothing_personal_reaches_the_diagnostic`, jeu de données piégé,
# joué avec les tests de la barrière) doit exister : le diagnostic ne se livre pas sans elle.
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible (fichier:ligne, ce qui est refusé).
# JOURNAL_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-journal-technique.sh).
set -euo pipefail
ROOT=${JOURNAL_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
readonly ROOT
ALLOWED='operation result code cause version duration_ms'
ALLOWED_SPAN='correlation'
errors=0

while IFS= read -r file; do
  report=$(awk -v root="$ROOT/" -v file="$file" -v allowed="$ALLOWED" -v allowed_span="$ALLOWED_SPAN" '
    function fail(message) { name = file; sub("^" root, "", name); print name ":" start ": " message }
    function allowed_field(name, list,   n, parts, i) {
      n = split(list, parts, " ")
      for (i = 1; i <= n; i++) if (parts[i] == name) return 1
      return 0
    }
    # Le nom d un champ : « nom = valeur », « %nom », « ?nom » ou « nom » seul.
    function field_name(arg,   field) {
      field = arg
      sub(/^[ \t\r\n]+/, "", field)
      if (field ~ /^[%?]/) { sub(/^[%?]/, "", field); sub(/[^A-Za-z0-9_].*$/, "", field) }
      else sub(/[ \t\r\n]*=.*$/, "", field)
      return field
    }
    # Les arguments de l appel, coupés aux virgules du premier niveau (ni dans une chaîne, ni dans une parenthèse).
    function check(call,   depth, i, c, inString, arg, args, count, k, field, message) {
      depth = 0; inString = 0; arg = ""; count = 0
      for (i = 1; i <= length(call); i++) {
        c = substr(call, i, 1)
        if (inString) {
          arg = arg c
          if (c == "\\") { i++; arg = arg substr(call, i, 1) }
          else if (c == "\"") inString = 0
          continue
        }
        if (c == "\"") { inString = 1; arg = arg c; continue }
        if (c == "(" || c == "[" || c == "{") depth++
        if (c == ")" || c == "]" || c == "}") depth--
        if (c == "," && depth == 0) { args[++count] = arg; arg = ""; continue }
        arg = arg c
      }
      if (arg !~ /^[ \t\r\n]*$/) args[++count] = arg
      if (isSpan) {
        if (count == 0 || args[1] !~ /^[ \t\r\n]*"/) { fail("le nom du span doit être une phrase fixe entre guillemets"); return }
        for (k = 2; k <= count; k++) {
          field = field_name(args[k])
          if (!allowed_field(field, allowed_span)) fail("champ de span non permis « " field " » (permis : " allowed_span ")")
        }
        return
      }
      if (count == 0) { fail("événement sans message"); return }
      message = 0
      for (k = 1; k <= count; k++) if (args[k] ~ /^[ \t\r\n]*"/) { message = k; break }
      if (message == 0) fail("le message doit être une phrase fixe entre guillemets")
      else if (message != count) fail("aucun argument après le message : le message est une phrase fixe, les valeurs vont dans les champs")
      else if (args[message] ~ /\{/) fail("le message ne doit contenir aucune valeur : " args[message])
      for (k = 1; k <= count; k++) {
        if (k == message) continue
        field = field_name(args[k])
        if (!allowed_field(field, allowed)) fail("champ non permis « " field " » (permis : " allowed ")")
      }
    }
    /^#\[cfg\(test\)\]/ { pending = 1; next }
    pending && /^#\[/ { next }
    pending && /^(pub )?mod / { exit }
    {
      pending = 0
      line = $0; sub(/\/\/.*/, "", line)
      if (collecting) {
        text = text "\n" line
      } else if (line ~ /#\[(tracing::)?instrument/) {
        start = NR; fail("instrument non permis : il écrirait les arguments en champs, poser un span à la main"); next
      } else if (line ~ /tracing::span!\(/) {
        start = NR; fail("span! non permis : utiliser error_span! avec le seul champ correlation"); next
      } else if (match(line, /tracing::(error|warn|info|debug|trace)(_span)?!\(/)) {
        isSpan = (substr(line, RSTART, RLENGTH) ~ /_span!/)
        collecting = 1; start = NR; text = substr(line, RSTART + RLENGTH)
      } else next
      # L appel finit à la parenthèse qui ferme celle de l ouverture (le texte compté commence après elle).
      depth = 1; inString = 0; done = 0
      for (i = 1; i <= length(text); i++) {
        c = substr(text, i, 1)
        if (inString) { if (c == "\\") i++; else if (c == "\"") inString = 0; continue }
        if (c == "\"") { inString = 1; continue }
        if (c == "(") depth++
        if (c == ")") { depth--; if (depth == 0) { done = i; break } }
      }
      if (done) { check(substr(text, 1, done - 1)); collecting = 0; text = "" }
    }' "$file")
  if [ -n "$report" ]; then
    printf '✗ %s\n' "$report" >&2
    errors=$((errors + 1))
  fi
done < <(find "$ROOT/crates" -name '*.rs' -path '*/src/*' -not -name '*_tests.rs' -not -name 'tests.rs' \
  -not -path '*/testing/*' -not -path '*/tests/*' | sort)

# Les abonnés installés à la main : une ligne « fichier:ligne » par appel, hors commentaires et hors le fichier permis.
while IFS= read -r file; do
  name=${file#"$ROOT"/}
  [ "$name" != crates/application/src/testing/events.rs ] || continue
  report=$(grep -n -E 'subscriber::(with_default|set_default)\(' "$file" | grep -v -E '^[0-9]+:[[:space:]]*//' || true)
  [ -z "$report" ] || {
    printf '%s\n' "$report" | while IFS= read -r hit; do
      printf '✗ %s:%s : abonné installé à la main, utiliser `application::testing::with_subscriber`\n' "$name" "${hit%%:*}" >&2
    done
    errors=$((errors + 1))
  }
done < <(find "$ROOT/crates" -name '*.rs' | sort)

if [ -f "$ROOT/crates/domain/src/diagnostic.rs" ]; then
  proof=$ROOT/crates/app/tests/diagnostic_privacy.rs
  if ! grep -q 'fn nothing_personal_reaches_the_diagnostic' "$proof" 2>/dev/null; then
    printf '✗ crates/domain/src/diagnostic.rs : la preuve de confidentialité crates/app/tests/diagnostic_privacy.rs (nothing_personal_reaches_the_diagnostic) manque\n' >&2
    errors=$((errors + 1))
  fi
fi

[ "$errors" -eq 0 ] || exit 1
