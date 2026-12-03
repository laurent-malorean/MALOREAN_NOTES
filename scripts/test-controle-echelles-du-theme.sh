#!/usr/bin/env bash
# Preuves de scripts/controle-echelles-du-theme.sh (fiche 0164), jouées sur un faux dépôt rangé dans un dossier
# temporaire (ECHELLES_RACINE) :
#   un `z-index` numérique, un rayon en dur (px, rem, em, valeur décimale, plusieurs coins, côté d'un coin), une taille de
#   texte en px ou en rem (aussi dans `font`), une graisse numérique, un espacement (marge, retrait, écart) en px ou en
#   rem (aussi négatif, dans un `calc`, sur un seul côté) échouent, avec fichier, ligne et déclaration ;
#   les variables du thème, un `calc` sur une couche ou un espacement, un rayon nul ou en pourcentage, une taille ou un
#   espacement en em ou en %, `0` et `auto`, une graisse en mot, une propriété voisine (`scroll-margin`), un commentaire
#   (sur une ou plusieurs lignes) et le thème lui-même passent ; une exception motivée
#   passe ; une exception périmée ou sans raison échoue ; le vrai dépôt est conforme ; la barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { ECHELLES_RACINE=$work "$ROOT/scripts/controle-echelles-du-theme.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -qF -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# sheet <fichier sous ui/src> <contenu> : écrit une feuille de style dans le faux dépôt.
sheet() { mkdir -p "$(dirname "$work/ui/src/$1")"; printf '%s\n' "$2" > "$work/ui/src/$1"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/echelles-du-theme-exceptions.txt"; }
clean() { rm -rf "$work/ui" "$work/scripts"; mkdir -p "$work/ui/src"; }

clean
expect_ok "dépôt sans feuille de style"

# 1. Les valeurs en dur.
clean; sheet a.css '.menu {
  z-index: 10;
}'
expect_ko "z-index numérique" "ui/src/a.css:2: z-index: 10"
clean; sheet screens/b.css '.x { z-index: -1; }'
expect_ko "z-index négatif" "ui/src/screens/b.css:1: z-index: -1"
clean; sheet a.css '.x { border-radius: 6px; }'
expect_ko "rayon en px" "ui/src/a.css:1: border-radius: 6px"
clean; sheet a.css '.x { border-radius: 0.3rem; }'
expect_ko "rayon décimal en rem" "border-radius: 0.3rem"
clean; sheet a.css '.x { border-radius: .5em; }'
expect_ko "rayon en em sans zéro" "border-radius: .5em"
clean; sheet a.css '.x { border-radius: var(--radius-medium) var(--radius-medium) 0 2px; }'
expect_ko "un coin en dur parmi des variables" "border-radius: var(--radius-medium) var(--radius-medium) 0 2px"
clean; sheet a.css '.x { border-top-left-radius: 4px; }'
expect_ko "rayon d'un coin" "border-top-left-radius: 4px"
clean; sheet a.css '.x { font-size: 0.85rem; }'
expect_ko "taille en rem" "ui/src/a.css:1: font-size: 0.85rem"
clean; sheet a.css '.x { font-size: 14px; }'
expect_ko "taille en px" "font-size: 14px"
clean; sheet a.css '.x { font-size: calc(var(--ui-label-size) - 1px); }'
expect_ko "taille en px dans un calc" "font-size: calc(var(--ui-label-size) - 1px)"
clean; sheet a.css '.x { font: 600 12px/1.5 var(--sans); }'
expect_ko "taille en px dans font" "font: 600 12px/1.5 var(--sans)"
clean; sheet a.css '.x { font-weight: 700; }'
expect_ko "graisse numérique" "font-weight: 700"
clean; sheet a.css '.x { margin: 0.5rem 0; }'
expect_ko "marge en rem" "ui/src/a.css:1: margin: 0.5rem 0"
clean; sheet a.css '.x { padding: var(--space-s) 6px; }'
expect_ko "un retrait en px parmi des variables" "padding: var(--space-s) 6px"
clean; sheet a.css '.x { padding-left: 1.6rem; }'
expect_ko "retrait d'un côté" "padding-left: 1.6rem"
clean; sheet a.css '.x { margin-inline-start: 2px; }'
expect_ko "marge logique" "margin-inline-start: 2px"
clean; sheet a.css '.x { gap: 0.3rem 0.6rem; }'
expect_ko "écart" "gap: 0.3rem 0.6rem"
clean; sheet a.css '.x { row-gap: 4px; }'
expect_ko "écart des lignes" "row-gap: 4px"
clean; sheet a.css '.x { column-gap: 1rem; }'
expect_ko "écart des colonnes" "column-gap: 1rem"
clean; sheet a.css '.x { margin: -0.4rem; }'
expect_ko "marge négative" "margin: -0.4rem"
clean; sheet a.css '.x { margin: calc(100% - 1rem); }'
expect_ko "marge en rem dans un calc" "margin: calc(100% - 1rem)"
clean; sheet a.css '.x { color: var(--text); font-weight: 500; z-index: 2; }'
out=$(check || true)
[ "$(printf '%s\n' "$out" | grep -c 'valeur en dur')" = 2 ] || fail "deux écarts sur une ligne : deux erreurs attendues ($out)"

# 2. Ce qui passe.
clean; sheet a.css '/* z-index: 10; border-radius: 6px; */
/* sur plusieurs lignes :
   font-size: 12px; font-weight: 700; */
.x {
  z-index: var(--layer-menus);
  border-radius: var(--radius-medium);
  border-radius: 0;
  border-radius: 50%;
  border-top-right-radius: var(--radius-small) 0;
  font-size: var(--ui-label-size);
  font-size: 0.85em;
  font-size: 85%;
  font: inherit;
  font-weight: var(--weight-strong);
  font-weight: bold;
  font-family: var(--sans);
  margin: 0 auto;
  margin: var(--space-s) 0 calc(-1 * var(--space-2xs));
  padding: 0.5em 1em;
  padding-left: 10%;
  gap: var(--space-m) var(--space-xl);
  padding: calc(2 * var(--space-xl)) 0;
  scroll-margin-top: 3rem;
  scroll-padding: 1rem;
}
.y { z-index: calc(var(--layer-bars) - 1); }'
sheet theme.css ':root { --radius-small: 4px; --layer-menus: 600; --ui-label-size: 13px; --weight-strong: 600; }
.z { z-index: 3; font-size: 12px; margin: 0.5rem; }'
expect_ok "variables, calc, rayon nul ou en pourcentage, em, %, 0, auto, mots, propriétés voisines, commentaires, thème"

# 3. Les exceptions.
clean; sheet a.css '.x { font-size: 1.5rem; }'
exceptions '# commentaire' '' 'ui/src/a.css | font-size: 1.5rem | titre de document, au-dessus de l échelle'
expect_ok "exception motivée"
exceptions 'ui/src/a.css | font-size: 1.5rem |'
expect_ko "exception sans raison" "la déclaration ou la raison manque"
exceptions 'ui/src/a.css | font-size: 1.5rem | raison' 'ui/src/a.css | font-size: 2rem | raison'
expect_ko "exception périmée (déclaration absente)" "exception périmée : ui/src/a.css n'écrit plus « font-size: 2rem »"
exceptions 'ui/src/b.css | font-size: 1.5rem | raison'
expect_ko "exception d'un autre fichier : l'écart reste" "valeur en dur hors des échelles du thème : ui/src/a.css:1"

# 4. Le vrai dépôt, et la barrière.
scripts/controle-echelles-du-theme.sh >/dev/null || fail "les feuilles de style écrivent des valeurs en dur hors des échelles du thème"
grep -q 'scripts/controle-echelles-du-theme.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas scripts/controle-echelles-du-theme.sh"
grep -q 'scripts/test-controle-echelles-du-theme.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle des échelles du thème"
printf '✓ contrôle des échelles du thème : preuves réussies\n'
