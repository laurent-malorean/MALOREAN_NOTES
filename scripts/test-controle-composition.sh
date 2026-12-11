#!/usr/bin/env bash
# Preuves de scripts/controle-composition.sh (fiche 0188), jouées sur un faux dépôt rangé dans un dossier temporaire
# (COMPOSITION_RACINE) : un fichier qui réagit à Entrée (`key === "Enter"`, `key !== "Enter"`, `case "Enter"`,
# apostrophes ou guillemets) sans `composingKey(`, `watchComposition(` ni `multilineInput(` échoue, avec fichier,
# ligne et texte ; chacun des trois passe ; un test, un scénario de l'essai, un commentaire, un fichier sans Entrée
# passent ; une exception motivée passe ; une exception sans motif, une exception dont le fichier ne réagit plus à
# Entrée, l'écarte déjà ou n'existe plus échouent ; le vrai dépôt est conforme ; la barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { COMPOSITION_RACINE=$work "$ROOT/scripts/controle-composition.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -qF -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
code() { mkdir -p "$(dirname "$work/ui/src/$1")"; printf '%s\n' "$2" > "$work/ui/src/$1"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/composition-exceptions.txt"; }
clean() { rm -rf "$work/ui" "$work/scripts"; mkdir -p "$work/ui/src"; }

clean
expect_ok "dépôt sans code"

# 1. Entrée sans écarter la composition.
clean; code a.ts 'field.addEventListener("keydown", (event) => {
  if (event.key === "Enter") send();
});'
expect_ko "key === Enter" 'Entrée sans écarter la composition : ui/src/a.ts:2: if (event.key === "Enter") send();'
clean; code a.ts "if (event.key !== 'Enter') return;"
expect_ko "key !== Enter, apostrophes" "ui/src/a.ts:1: if (event.key !== 'Enter') return;"
clean; code b/c.ts 'switch (event.key) {
  case "Enter":'
expect_ko "case Enter" 'ui/src/b/c.ts:2: case "Enter":'

# 2. Ce qui passe.
for guard in 'composingKey(event)' 'watchComposition(root)' 'multilineInput({})'; do
  clean; code a.ts "if (${guard}) return;
if (event.key === \"Enter\") send();"
  expect_ok "écartée par ${guard%%(*}"
done
clean; code a.test.ts 'if (event.key === "Enter") send();'
expect_ok "un test"
clean; code essai/scenario.ts 'if (event.key === "Enter") send();'
expect_ok "un scénario de l'essai"
clean; code a.ts '// if (event.key === "Enter") send();
 * key === "Enter" dans un commentaire'
expect_ok "un commentaire"
clean; code a.ts 'const keys = { key: "Enter" };'
expect_ok "un fichier qui ne réagit pas à Entrée"

# 3. Exceptions.
clean; code a.ts 'if (event.key === "Enter") open();'
exceptions '# commentaire' '' 'ui/src/a.ts | Entrée sur une carte, jamais dans un champ'
expect_ok "exception motivée"
exceptions 'ui/src/a.ts'
expect_ko "exception sans motif" "exception « ui/src/a.ts » : le motif manque"
exceptions 'ui/src/a.ts |  '
expect_ko "exception au motif vide" "le motif manque"
clean; code a.ts 'const nothing = 1;'
exceptions 'ui/src/a.ts | motif'
expect_ko "exception d'un fichier sans Entrée" "exception périmée : ui/src/a.ts"
clean; code a.ts 'if (composingKey(event) || event.key === "Enter") return;'
exceptions 'ui/src/a.ts | motif'
expect_ko "exception d'un fichier qui l'écarte déjà" "exception périmée : ui/src/a.ts"
clean
exceptions 'ui/src/disparu.ts | motif'
expect_ko "exception d'un fichier disparu" "exception périmée : ui/src/disparu.ts n'existe plus"

# 4. Le vrai dépôt, et la barrière.
"$ROOT/scripts/controle-composition.sh" > /dev/null || fail "le dépôt doit être conforme"
grep -q 'scripts/controle-composition.sh' "$ROOT/scripts/ci.sh" || fail "la barrière doit jouer ce contrôle"
printf '✓ contrôle de la composition : %s\n' "Entrée sans écarter la composition refusée, garde, tests, essai et exceptions motivées acceptés"
