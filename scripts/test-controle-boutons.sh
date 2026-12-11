#!/usr/bin/env bash
# Preuves de scripts/controle-boutons.sh (fiche 0164), jouées sur un faux dépôt rangé dans un dossier temporaire
# (BOUTONS_RACINE) :
#   `document.createElement("button")`, `h("button", …)`, un `element('button', …)` local et une balise `<button` dans
#   un gabarit échouent, avec fichier, ligne et texte ; le composant bouton, un test, une recherche (`querySelector`,
#   `closest`…), un commentaire et une autre balise passent ; une exception motivée passe ; une exception sans motif,
#   une exception périmée et une création de plus que d'exceptions échouent ; le nombre d'exceptions ne peut pas monter
#   au-dessus de celui du point de départ de la branche (vrai dépôt Git) ; le vrai dépôt est conforme ; la barrière joue
#   ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { BOUTONS_RACINE=$work "$ROOT/scripts/controle-boutons.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -qF -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# code <fichier sous ui/src> <contenu> : écrit un fichier de code dans le faux dépôt.
code() { mkdir -p "$(dirname "$work/ui/src/$1")"; printf '%s\n' "$2" > "$work/ui/src/$1"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/boutons-exceptions.txt"; }
clean() { rm -rf "$work/ui" "$work/scripts" "$work/.git"; mkdir -p "$work/ui/src"; }

clean
expect_ok "dépôt sans code"

# 1. Les créations directes.
clean; code a.ts 'const x = 1;
const b = document.createElement("button");'
expect_ko "createElement" 'bouton créé directement : ui/src/a.ts:2: const b = document.createElement("button");'
clean; code screens/b.ts 'const b = h("button", "tool", "OK");'
expect_ko "h(\"button\")" 'ui/src/screens/b.ts:1: const b = h("button", "tool", "OK");'
clean; code b.ts "const b = element('button', 'tool');"
expect_ko "element local, apostrophes" "ui/src/b.ts:1: const b = element('button', 'tool');"
clean; code b.ts 'const b = document.createElement( `button` );'
expect_ko "accents graves et espaces" 'ui/src/b.ts:1:'
clean; code c.ts 'const html = `<div><button class="icon">×</button></div>`;'
expect_ko "balise dans un gabarit" 'ui/src/c.ts:1: const html = `<div><button class="icon">×</button></div>`;'
clean; code d.ts 'const allow = h(
    "button",
    "tool",
  );'
expect_ko "appel ouvert en fin de ligne, balise à la ligne suivante" 'bouton créé directement : ui/src/d.ts:2: "button",'
clean; code d.ts 'const all = root.querySelectorAll(
  "button",
);
const label = [
  "button",
];'
expect_ok "recherche ouverte en fin de ligne, ou balise seule dans un tableau"
clean; code c.ts 'const a = document.createElement("button"); const b = h("button", "x");'
out=$(check || true)
[ "$(printf '%s\n' "$out" | grep -c 'bouton créé directement')" = 2 ] || fail "deux créations sur une ligne : deux erreurs attendues ($out)"

# 2. Ce qui passe.
clean; code components/base/button.ts 'const b = document.createElement("button");'
code a.browser.test.ts 'const b = document.createElement("button");'
code b.test.ts 'const b = document.createElement("button");'
code d.ts '// document.createElement("button") dans un commentaire
/* h("button") */
/**
 * `<button>` dans une documentation
 */
const all = root.querySelectorAll("button");
const one = root.querySelector("button");
const up = target.closest("button");
const is = target.matches("button");
const found = find("button", panel);
const many = findAll("button");
const tags = root.getElementsByTagName("button");
const span = document.createElement("span");
const label = "button";'
expect_ok "composant, tests, commentaires, recherches et autres balises"

# 3. Les exceptions.
clean; code a.ts 'const b = document.createElement("button");
const c = `<button>x</button>`;'
exceptions '# commentaire' '' 'ui/src/a.ts | micro nommé plus tard' 'ui/src/a.ts | gabarit'
expect_ok "exceptions motivées, une par création"
exceptions 'ui/src/a.ts | micro nommé plus tard'
expect_ko "une création de plus que d'exceptions" 'bouton créé directement : ui/src/a.ts:'
exceptions 'ui/src/a.ts | micro' 'ui/src/a.ts | gabarit' 'ui/src/a.ts | de trop'
expect_ko "exception en trop" 'exception périmée : ui/src/a.ts crée 2 bouton(s) directement, 3 exception(s)'
exceptions 'ui/src/a.ts | micro' 'ui/src/a.ts | gabarit' 'ui/src/disparu.ts | fichier sans bouton'
expect_ko "exception d'un fichier qui ne crée plus rien" 'exception périmée : ui/src/disparu.ts crée 0 bouton(s)'
exceptions 'ui/src/a.ts | micro' 'ui/src/a.ts'
expect_ko "exception sans motif" 'exception « ui/src/a.ts » : le motif manque'
exceptions 'ui/src/a.ts | micro' 'ui/src/a.ts |  '
expect_ko "motif vide" 'le motif manque'

# 4. Le plafond : le nombre d'exceptions ne monte pas au-dessus du point de départ (merge-base avec main).
clean; code a.ts 'const b = document.createElement("button");'
exceptions 'ui/src/a.ts | micro'
git -C "$work" init -q -b main
git -C "$work" -c user.name=essai -c user.email=essai@example.invalid add -A
git -C "$work" -c user.name=essai -c user.email=essai@example.invalid commit -q -m départ
expect_ok "même nombre qu'au point de départ"
git -C "$work" checkout -q -b fonction
code a.ts 'const b = document.createElement("button");
const c = document.createElement("button");'
exceptions 'ui/src/a.ts | micro' 'ui/src/a.ts | autre micro'
expect_ko "une exception de plus que sur main" 'exceptions en hausse : 2 dans scripts/boutons-exceptions.txt, 1 au point de départ'
git -C "$work" -c user.name=essai -c user.email=essai@example.invalid commit -q -am hausse
expect_ko "la hausse commitée sur la branche reste refusée" 'exceptions en hausse : 2'
code a.ts 'const b = 1;'
exceptions '# plus aucune exception'
expect_ok "baisse permise"
git -C "$work" -c user.name=essai -c user.email=essai@example.invalid commit -q -am baisse
git -C "$work" checkout -q main
code a.ts 'const b = 1;'
exceptions '# plus aucune exception'
expect_ok "sur main, une baisse est permise"
rm -rf "$work/.git"
code a.ts 'const b = document.createElement("button");'
exceptions 'ui/src/a.ts | micro'
out=$(check) || fail "sans Git, le contrôle des créations suffit ($out)"
printf '%s' "$out" | grep -qF 'pas de dépôt Git' || fail "sans Git, la comparaison sautée doit se dire ($out)"

# 5. Le vrai dépôt est conforme, et la barrière joue ce contrôle.
scripts/controle-boutons.sh > /dev/null || fail "le vrai dépôt doit être conforme"
grep -q 'scripts/controle-boutons.sh' scripts/ci.sh || fail "la barrière doit jouer scripts/controle-boutons.sh"
grep -q 'scripts/test-controle-boutons.sh' scripts/ci.sh || fail "la barrière doit jouer ces preuves quand les scripts changent"

printf '✓ contrôle des boutons : preuves réussies\n'
