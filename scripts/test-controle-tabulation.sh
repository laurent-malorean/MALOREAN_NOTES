#!/usr/bin/env bash
# Preuves de scripts/controle-tabulation.sh (fiche 0166), jouées sur un faux dépôt rangé dans un dossier temporaire
# (TABULATION_RACINE) :
#   un champ qui reçoit le type `checkbox`, `radio`, `range` ou `color` hors du composant des contrôles de choix, un
#   lien ou un bouton créé sans `reachable(` sur sa ligne, une balise `<button`, `<a ` ou `<input type="checkbox">`
#   d'un gabarit sans `tabindex=` échouent, avec fichier, ligne et texte ; le composant des contrôles de choix, le
#   composant bouton, `reachable(…)` sur la ligne, `tabindex=` dans le gabarit, un test, une recherche
#   (`querySelector`…), un commentaire, un champ de texte et un texte cherché (premier argument de `replaceAll`,
#   `replace`, `includes`, `indexOf`, `split`…, aucun élément créé) passent ; la balise qui le remplace compte ; une exception motivée passe ; une exception sans
#   motif, une exception périmée et un élément de plus que d'exceptions échouent ; le nombre d'exceptions ne peut pas
#   monter au-dessus de celui du point de départ de la branche (vrai dépôt Git) ; le vrai dépôt est conforme ; la
#   barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { TABULATION_RACINE=$work "$ROOT/scripts/controle-tabulation.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -qF -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# code <fichier sous ui/src> <contenu> : écrit un fichier de code dans le faux dépôt.
code() { mkdir -p "$(dirname "$work/ui/src/$1")"; printf '%s\n' "$2" > "$work/ui/src/$1"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/tabulation-exceptions.txt"; }
clean() { rm -rf "$work/ui" "$work/scripts" "$work/.git"; mkdir -p "$work/ui/src"; }
git_commit() { git -C "$work" -c user.name=essai -c user.email=essai@example.invalid "$@"; }

clean
expect_ok "dépôt sans code"

# 1. Ce qui reste hors de l'ordre de Tab.
for type in checkbox radio range color; do
  clean; code a.ts "const box = document.createElement(\"input\");
box.type = \"$type\";"
  expect_ko "type $type" "hors de l'ordre de Tab : ui/src/a.ts:2: box.type = \"$type\";"
done
clean; code a.ts "box.type='checkbox';"
expect_ko "apostrophes, sans espaces" "ui/src/a.ts:1: box.type='checkbox';"
clean; code a.ts 'const link = document.createElement("a");'
expect_ko "lien créé sans reachable" 'ui/src/a.ts:1: const link = document.createElement("a");'
clean; code a.ts 'const link = h("a", "crm-link", texte);'
expect_ko "lien créé par h" 'ui/src/a.ts:1: const link = h("a", "crm-link", texte);'
clean; code a.ts 'const micro = document.createElement(`button`);'
expect_ko "bouton créé sans reachable" 'ui/src/a.ts:1:'
clean; code a.ts 'const html = `<div><button class="icon">×</button></div>`;'
expect_ko "bouton d'un gabarit sans tabindex" 'ui/src/a.ts:1: const html = `<div><button class="icon">×</button></div>`;'
clean; code a.ts 'const html = `<a href="${adresse}">site</a>`;'
expect_ko "lien d'un gabarit sans tabindex" 'ui/src/a.ts:1:'
clean; code a.ts "const html = '<input class=\"x\" type=\"checkbox\" checked>';"
expect_ko "case d'un gabarit sans tabindex" 'ui/src/a.ts:1:'
clean; code a.ts 'const html = `<button>a</button><button>b</button>`;'
out=$(check || true)
[ "$(printf '%s\n' "$out" | grep -c "hors de l'ordre de Tab")" = 2 ] || fail "deux balises sur une ligne : deux erreurs attendues ($out)"

# 2. Ce qui passe.
clean; code components/base/choice-input.ts 'input.type = "checkbox";
range.type = "range";'
code components/base/button.ts 'const button = document.createElement("button");'
code a.browser.test.ts 'box.type = "checkbox"; const l = document.createElement("a");'
code b.test.ts 'const html = `<button>x</button>`;'
code c.ts '// box.type = "checkbox" dans un commentaire
/* document.createElement("a") */
/**
 * `<button>` dans une documentation
 */
const link = reachable(document.createElement("a"));
const crm = reachable(h("a", "crm-link", texte));
const micro = reachable(document.createElement("button"));
const html = `<button tabindex="0" class="icon">×</button><a tabindex="0" href="#">x</a>`;
const all = root.querySelectorAll("button");
const up = target.closest("a");
const field = document.createElement("input");
field.type = "search";
const label = "<abbr>x</abbr>";
const done = html.replaceAll(`<input type="checkbox" disabled checked>`, "☑");
const todo = html.replace(`<input type="checkbox" disabled>`, "☐");
const has = html.includes(`<button class="x">`) || html.indexOf("<a href") > 0 || html.split("<a ").length;'
expect_ok "composants, reachable, tabindex, tests, commentaires, recherches, champ de texte, texte cherché"

# Un texte cherché ne crée aucun élément ; ce qui le remplace, si : il compte.
clean; code a.ts 'const out = html.replaceAll("[ ]", `<input type="checkbox">`);'
expect_ko "balise mise à la place d'un texte cherché" "hors de l'ordre de Tab : ui/src/a.ts:1:"
clean; code a.ts 'const out = html.replace("<b>", "") + `<button>x</button>`;'
expect_ko "balise après un texte cherché, sur la même ligne" "hors de l'ordre de Tab : ui/src/a.ts:1:"

# 3. Les exceptions.
clean; code a.ts 'box.type = "checkbox";
const c = `<a href="x">x</a>`;'
exceptions '# commentaire' '' 'ui/src/a.ts | case de l éditeur' 'ui/src/a.ts | HTML rendu'
expect_ok "exceptions motivées, une par élément"
exceptions 'ui/src/a.ts | case de l éditeur'
expect_ko "un élément de plus que d'exceptions" "hors de l'ordre de Tab : ui/src/a.ts:"
exceptions 'ui/src/a.ts | case' 'ui/src/a.ts | rendu' 'ui/src/a.ts | de trop'
expect_ko "exception en trop" "exception périmée : ui/src/a.ts laisse 2 élément(s) hors de l'ordre de Tab, 3 exception(s)"
exceptions 'ui/src/a.ts | case' 'ui/src/a.ts | rendu' 'ui/src/disparu.ts | plus rien'
expect_ko "exception d'un fichier sans élément" 'exception périmée : ui/src/disparu.ts laisse 0 élément(s)'
exceptions 'ui/src/a.ts | case' 'ui/src/a.ts'
expect_ko "exception sans motif" 'exception « ui/src/a.ts » : le motif manque'

# 4. Le plafond : le nombre d'exceptions ne monte pas au-dessus du point de départ (merge-base avec main).
clean; code a.ts 'box.type = "checkbox";'
exceptions 'ui/src/a.ts | case'
git -C "$work" init -q -b main
git_commit add -A
git_commit commit -q -m départ
expect_ok "même nombre qu'au point de départ"
git -C "$work" checkout -q -b fonction
code a.ts 'box.type = "checkbox";
other.type = "radio";'
exceptions 'ui/src/a.ts | case' 'ui/src/a.ts | radio'
expect_ko "une exception de plus que sur main" 'exceptions en hausse : 2 dans scripts/tabulation-exceptions.txt, 1 au point de départ'
code a.ts 'const b = 1;'
exceptions '# plus aucune exception'
expect_ok "baisse permise"
rm -rf "$work/.git"
code a.ts 'box.type = "checkbox";'
exceptions 'ui/src/a.ts | case'
out=$(check) || fail "sans Git, le relevé suffit ($out)"
printf '%s' "$out" | grep -qF 'pas de dépôt Git' || fail "sans Git, la comparaison sautée doit se dire ($out)"

# 5. Le vrai dépôt est conforme, et la barrière joue ce contrôle.
scripts/controle-tabulation.sh > /dev/null || fail "le vrai dépôt doit être conforme"
grep -q 'scripts/controle-tabulation.sh' scripts/ci.sh || fail "la barrière doit jouer scripts/controle-tabulation.sh"
grep -q 'scripts/test-controle-tabulation.sh' scripts/ci.sh || fail "la barrière doit jouer ces preuves quand les scripts changent"

printf '✓ contrôle de la tabulation : preuves réussies\n'
