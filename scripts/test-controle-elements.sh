#!/usr/bin/env bash
# Preuves de scripts/controle-elements.sh (fiche 0164), jouées sur un faux dépôt rangé dans un dossier temporaire
# (ELEMENTS_RACINE) : une copie de `h` (`document.createElement(tag)`), une balise venue d'une table, un appel ouvert
# en fin de ligne échouent, avec fichier, ligne et texte ; une balise écrite entre guillemets ou accents graves,
# `createElementNS`, le composant `h`, un test et un commentaire passent ; le vrai dépôt est conforme ; la barrière joue
# ce contrôle et ces preuves.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { ELEMENTS_RACINE=$work "$ROOT/scripts/controle-elements.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -qF -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
code() { mkdir -p "$(dirname "$work/ui/src/$1")"; printf '%s\n' "$2" > "$work/ui/src/$1"; }
clean() { rm -rf "$work/ui"; mkdir -p "$work/ui/src"; }

clean
expect_ok "dépôt sans code"

# 1. Les copies.
clean; code screens/a.ts 'function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string) {
  const created = document.createElement(tag);'
expect_ko "copie de h" 'élément créé avec une balise variable : ui/src/screens/a.ts:2: const created = document.createElement(tag);'
clean; code b.ts 'const cell = document.createElement(TAGS[kind]);'
expect_ko "balise venue d'une table" 'ui/src/b.ts:1: const cell = document.createElement(TAGS[kind]);'
clean; code c.ts 'const made = document.createElement(
  tag,
);'
expect_ko "appel ouvert en fin de ligne" 'ui/src/c.ts:2: tag,'
clean; code d.ts 'const a = document.createElement("p"); const b = document.createElement(tag);'
expect_ko "une balise écrite puis une variable sur la même ligne" 'ui/src/d.ts:1:'

# 2. Ce qui passe.
clean; code components/base/element.ts 'const element = document.createElement(tag);'
code e.browser.test.ts 'const x = document.createElement(tag);'
code f.ts '// document.createElement(tag) dans un commentaire
/**
 * createElement(tag) dans une documentation
 */
const p = document.createElement("p");
const q = document.createElement('"'"'span'"'"');
const r = document.createElement(`div`);
const s = document.createElement(
  "section",
);
const svg = document.createElementNS(SVG, name);'
expect_ok "composant, test, commentaires, balises écrites et SVG"

# 3. Le vrai dépôt est conforme, et la barrière joue ce contrôle.
scripts/controle-elements.sh > /dev/null || fail "le vrai dépôt doit être conforme"
grep -q 'scripts/controle-elements.sh' scripts/ci.sh || fail "la barrière doit jouer scripts/controle-elements.sh"
grep -q 'scripts/test-controle-elements.sh' scripts/ci.sh || fail "la barrière doit jouer ces preuves quand les scripts changent"

printf '✓ contrôle des copies de h : preuves réussies\n'
