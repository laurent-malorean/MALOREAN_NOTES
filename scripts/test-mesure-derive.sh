#!/usr/bin/env bash
# Preuves de scripts/mesure-derive.sh (dérive du projet, fiche 0168), jouées sur un faux dépôt rangé dans un dossier
# temporaire : chiffres exacts (production et test par crate et pour l'interface, scénarios de l'essai comptés en test,
# CSS de l'interface à part, fichiers, médiane, dix plus gros,
# outils MCP, commandes, exceptions), dossiers ignorés (worktrees, node_modules, target, build, generated), résultat
# déterministe ; avertissement au-dessus de 15 % seulement (115 % exactement ne signale rien), une ligne par indicateur,
# référence de 0, crate absente de la référence, baisse silencieuse ; référence absente ou illisible = un avertissement
# lisible ; code de sortie 0 dans tous les cas ; --ecrire-reference est le seul mode qui écrit ; accord avec le vrai dépôt
# (nombre d'outils et de commandes) ; branchement dans la fin de fonction et le résumé de la mutation, pas dans la barrière.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
measure() { "$ROOT/scripts/mesure-derive.sh" --racine "$work/depot" "$@"; }
# gen <chemin> <n> : un fichier de n lignes
gen() { mkdir -p "$(dirname "$work/depot/$1")"; awk -v n="$2" 'BEGIN { for (i = 1; i <= n; i++) print "x" }' > "$work/depot/$1"; }
put() { mkdir -p "$(dirname "$work/depot/$1")"; printf '%s\n' "$2" > "$work/depot/$1"; }

build_fake() {
  rm -rf "$work/depot"; mkdir -p "$work/depot"
  # domaine : 10 + 2 + 2 + 9 lignes de production ; 3 + 4 + 5 + 6 + 4 lignes de test
  gen crates/domain/src/lib.rs 10
  gen crates/domain/src/lib_tests.rs 3
  gen crates/domain/src/tests.rs 4
  gen crates/domain/src/testing/fake.rs 5
  gen crates/domain/tests/it.rs 6
  put crates/domain/src/inline.rs 'fn a() {}
#[cfg(test)]
mod tests {
    fn t() {}
}
fn b() {}'
  put crates/domain/src/inline2.rs '#[cfg(test)]
mod decl;'
  put crates/domain/src/app_tools.rs 'pub enum AppTool {
    /// doc
    Alpha,
    Beta,
    Gamma,
}
enum Other {
    Delta,
}'
  put crates/api/src/commands.rs 'pub fn invoke_handler() {
    tauri::generate_handler![
        // une remarque, avec virgule
        one,
        mod_a::two,
        three
    ]
}'
  gen crates/app/src/main.rs 7
  put crates/app/src/ex1.rs '#[expect(unused, reason = "deux mots pour le test")]
fn f() {}'
  put crates/app/src/ex2.rs '#[allow(dead_code)]
fn g() {}'
  gen ui/src/a.ts 20
  gen ui/src/b.ts 5
  gen ui/src/a.test.ts 3
  gen ui/src/c.browser.test.ts 4
  gen ui/e2e/e.ts 5
  gen ui/test-support/s.ts 6
  # scénarios de l'essai de l'application réelle : du test ; CSS : compté à part, ni code ni test
  gen crates/app/src/essai.rs 4
  gen ui/src/essai/runner.ts 2
  gen ui/src/style.css 3
  gen ui/src/essai/catalog.css 1
  # ignorés
  gen ui/node_modules/m/x.ts 50
  gen ui/src/bridge/generated/g.ts 50
  gen worktrees/w/crates/x.rs 50
  gen crates/domain/target/skip.rs 100
  gen build/b.ts 50
}

# 1. Chiffres exacts.
build_fake
expected='{"version":1,"crates":{"api":{"production":8,"test":0},"app":{"production":11,"test":4},"domain":{"production":23,"test":22}},"interface":{"production":25,"test":20,"css":4},"fichiers":{"nombre":20,"mediane":5,"plus_gros":[{"fichier":"ui/src/a.ts","lignes":20},{"fichier":"crates/domain/src/lib.rs","lignes":10},{"fichier":"crates/domain/src/app_tools.rs","lignes":9},{"fichier":"crates/api/src/commands.rs","lignes":8},{"fichier":"crates/app/src/main.rs","lignes":7},{"fichier":"crates/domain/src/inline.rs","lignes":6},{"fichier":"crates/domain/tests/it.rs","lignes":6},{"fichier":"ui/test-support/s.ts","lignes":6},{"fichier":"crates/domain/src/testing/fake.rs","lignes":5},{"fichier":"ui/e2e/e.ts","lignes":5}]},"mcp_outils":3,"commandes":3,"exceptions":2}'
[ "$(measure --json | jq -c .)" = "$expected" ] || fail "chiffres : $(measure --json | jq -c .)"

# 2. Déterminisme : mêmes fichiers, mêmes octets, quel que soit l'ordre de création.
measure --json > "$work/un.json"; measure --json > "$work/deux.json"
cmp -s "$work/un.json" "$work/deux.json" || fail "deux mesures du même dépôt diffèrent"
cp -R "$work/depot" "$work/copie"
rm -rf "$work/depot"; mv "$work/copie" "$work/depot"
measure --json | cmp -s - "$work/un.json" || fail "une copie du dépôt donne d'autres chiffres"

# 3. Affichage lisible : chiffres, dix plus gros, sans tableau.
text=$(measure)
grep -q -F -- '- crate domain : 23 / 22' <<< "$text" || fail "affichage : crate domain"
grep -q -F -- '- interface : 25 / 20' <<< "$text" || fail "affichage : interface"
grep -q -F -- "- CSS de l'interface : 4" <<< "$text" || fail "affichage : CSS de l'interface"
grep -q -F 'Fichiers (Rust et TypeScript) : 20, longueur médiane 5 lignes' <<< "$text" || fail "affichage : fichiers"
grep -q -F -- '- 20 lignes : ui/src/a.ts' <<< "$text" || fail "affichage : plus gros fichier"
grep -q -F 'Outils MCP : 3' <<< "$text" || fail "affichage : outils"
grep -q -F "Commandes de l'interface : 3" <<< "$text" || fail "affichage : commandes"
grep -q -F 'Exceptions aux règles : 2' <<< "$text" || fail "affichage : exceptions"
[ "$(grep -c -E '^- [0-9]+ lignes : ' <<< "$text")" -eq 10 ] || fail "affichage : dix plus gros fichiers"
if grep -q '^|' <<< "$text"; then fail "affichage : pas de tableau"; fi

# 4. Médiane : impaire, paire (demi-ligne), vide.
median_of() { rm -rf "$work/depot"; mkdir -p "$work/depot"; for n in "$@"; do gen "crates/c/src/f$n.rs" "$n"; done; measure --json | jq .fichiers.mediane; }
[ "$(median_of 1 5 9)" = 5 ] || fail "médiane impaire"
[ "$(median_of 1 2)" = 1.5 ] || fail "médiane paire"
[ "$(median_of)" = 0 ] || fail "médiane sans fichier"
[ "$(median_of 9 1 5 7)" = 6 ] || fail "médiane non triée"

# 5. Référence : seul --ecrire-reference l'écrit.
build_fake
ref=$work/depot/doc/developpement/derive-reference.json
measure --json > /dev/null; measure --avertir > /dev/null; measure > /dev/null
[ ! -e "$ref" ] || fail "la référence est écrite sans --ecrire-reference"
out=$(measure --ecrire-reference)
[ "$out" = 'Référence écrite : doc/developpement/derive-reference.json' ] || fail "annonce de l'écriture : $out"
measure --json | cmp -s - "$ref" || fail "la référence écrite est la mesure"
sum=$(shasum "$ref"); measure --json > /dev/null; measure --avertir > /dev/null
[ "$(shasum "$ref")" = "$sum" ] || fail "un autre mode modifie la référence"
cp "$ref" "$work/ref-base.json"

warn_out=""
# set_ref <filtre jq> : la référence de base, modifiée ; warn_out reçoit la sortie, le code de sortie doit être 0
set_ref() { jq "$1" "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "--avertir doit rendre 0 ($1)"; }
expect_one() { [ "$warn_out" = "$1" ] || fail "attendu « $1 », reçu « $warn_out »"; }
none='Dérive du projet : aucune hausse de plus de 15 % par rapport à la référence'

# 6. Aucun écart, seuil exact, baisse.
set_ref '.'; expect_one "$none"
set_ref '.crates.domain.production = 20'; expect_one "$none"   # 23 = 20 x 1,15 : pas plus de 15 %
set_ref '.crates.domain.production = 1000'; expect_one "$none" # une baisse ne dit rien
set_ref '.crates.domain.production = 19'
expect_one 'Dérive du projet : les lignes de production de la crate domain passent de 19 à 23 (+21 %)'
set_ref '.crates.domain.production = 16'
expect_one 'Dérive du projet : les lignes de production de la crate domain passent de 16 à 23 (+44 %)' # arrondi : 43,75

set_ref '.crates.domain.test = 19'
expect_one 'Dérive du projet : les lignes de test de la crate domain passent de 19 à 22 (+16 %)' # 15,8 % : au-dessus du seuil de peu

# 7. Une ligne par indicateur.
set_ref '.crates.domain.test = 10'
expect_one 'Dérive du projet : les lignes de test de la crate domain passent de 10 à 22 (+120 %)'
set_ref '.interface.production = 10'
expect_one "Dérive du projet : les lignes de production de l'interface passent de 10 à 25 (+150 %)"
set_ref '.interface.test = 10'
expect_one "Dérive du projet : les lignes de test de l'interface passent de 10 à 20 (+100 %)"
set_ref '.interface.css = 2'
expect_one "Dérive du projet : les lignes de CSS de l'interface passent de 2 à 4 (+100 %)"
set_ref 'del(.interface.css)'; expect_one "$none" # référence d'avant le CSS : rien à comparer
set_ref '.fichiers.nombre = 10'
expect_one 'Dérive du projet : le nombre de fichiers passe de 10 à 20 (+100 %)'
set_ref '.fichiers.mediane = 2'
expect_one 'Dérive du projet : la longueur médiane des fichiers passe de 2 à 5 lignes (+150 %)'
set_ref '.fichiers.plus_gros[0].lignes = 10'
expect_one 'Dérive du projet : le plus gros fichier de l'"'"'application passe de 10 à 20 lignes (+100 %) (ui/src/a.ts)'
set_ref '.mcp_outils = 1'
expect_one "Dérive du projet : le nombre d'outils MCP passe de 1 à 3 (+200 %)"
set_ref '.commandes = 1'
expect_one "Dérive du projet : le nombre de commandes de l'interface passe de 1 à 3 (+200 %)"
set_ref '.exceptions = 1'
expect_one "Dérive du projet : le nombre d'exceptions aux règles passe de 1 à 2 (+100 %)"
set_ref '.exceptions = 0'
expect_one "Dérive du projet : le nombre d'exceptions aux règles passe de 0 à 2" # référence de 0 : toute hausse
set_ref 'del(.crates.api)'
expect_one 'Dérive du projet : les lignes de production de la crate api passent de 0 à 8' # crate nouvelle, test à 0 : rien
set_ref '.crates.domain.production = 19 | .mcp_outils = 1'
[ "$(wc -l <<< "$warn_out" | tr -d ' ')" -eq 2 ] || fail "deux indicateurs en hausse : deux lignes ($warn_out)"
grep -q 'crate domain' <<< "$warn_out" && grep -q "outils MCP" <<< "$warn_out" || fail "deux indicateurs en hausse : les deux nommés"

# 8. Référence absente ou illisible : un avertissement lisible, jamais un échec.
rm -f "$ref"; warn_out=$(measure --avertir) || fail "référence absente : code de sortie 0"
expect_one 'Dérive du projet : référence absente (doc/developpement/derive-reference.json) : scripts/mesure-derive.sh --ecrire-reference la crée'
printf 'pas du json' > "$ref"; warn_out=$(measure --avertir) || fail "référence illisible : code de sortie 0"
grep -q 'référence illisible (doc/developpement/derive-reference.json) : ce n.est pas du JSON' <<< "$warn_out" || fail "référence illisible : $warn_out"
printf '{}' > "$ref"; warn_out=$(measure --avertir) || fail "référence vide : code de sortie 0"
grep -q 'référence illisible (doc/developpement/derive-reference.json) : format inattendu' <<< "$warn_out" || fail "référence sans champs : $warn_out"
jq '.version = 2' "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "autre version : code de sortie 0"
grep -q 'format inattendu' <<< "$warn_out" || fail "référence d'une autre version : $warn_out"
jq '.fichiers.plus_gros = []' "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "sans plus gros fichier : code de sortie 0"
grep -q 'format inattendu' <<< "$warn_out" || fail "référence sans plus gros fichier : $warn_out"
jq '.exceptions = "beaucoup"' "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "nombre en texte : code de sortie 0"
grep -q 'format inattendu' <<< "$warn_out" || fail "nombre en texte : $warn_out"
jq '.interface = {"production": 1}' "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "interface incomplète : code de sortie 0"
grep -q 'format inattendu' <<< "$warn_out" || fail "interface incomplète : $warn_out"
jq '.interface.css = "beaucoup"' "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "CSS en texte : code de sortie 0"
grep -q 'format inattendu' <<< "$warn_out" || fail "CSS en texte : $warn_out"
jq '.crates.api = {"production": -1, "test": 0}' "$work/ref-base.json" > "$ref"; warn_out=$(measure --avertir) || fail "nombre négatif : code de sortie 0"
grep -q 'format inattendu' <<< "$warn_out" || fail "nombre négatif : $warn_out"

# 9. Dépôt sans rien : la mesure et l'avertissement ne plantent pas.
rm -rf "$work/depot"; mkdir -p "$work/depot"
[ "$(measure --json | jq -c '[.mcp_outils, .commandes, .exceptions, .fichiers.nombre]')" = '[0,0,0,0]' ] || fail "dépôt vide : zéros"
measure --avertir > "$work/vide.txt" || fail "dépôt vide : --avertir rend 0"
grep -q 'référence absente' "$work/vide.txt" || fail "dépôt vide : référence absente"
# une racine qui n'existe pas : l'avertissement le dit et rend 0 ; la mesure seule échoue
"$ROOT/scripts/mesure-derive.sh" --racine "$work/inexistant" --avertir > "$work/rien.txt" || fail "racine inexistante : --avertir rend 0"
grep -q 'mesure impossible' "$work/rien.txt" || fail "racine inexistante : « mesure impossible »"
if "$ROOT/scripts/mesure-derive.sh" --racine "$work/inexistant" --json > /dev/null 2>&1; then fail "racine inexistante : la mesure seule échoue"; fi

# 10. Option inconnue : code 2, jamais ignorée.
set +e; "$ROOT/scripts/mesure-derive.sh" --bidon > /dev/null 2> "$work/err.txt"; code=$?; set -e
[ "$code" -eq 2 ] || fail "option inconnue : code 2 attendu, reçu $code"
grep -q 'option inconnue : --bidon' "$work/err.txt" || fail "option inconnue : message"

# 11. Le vrai dépôt : mêmes chiffres que ce que le code déclare, référence lisible, rendu 0.
real=$("$ROOT/scripts/mesure-derive.sh" --json)
declared=$(sed -n 's/.*pub const ALL: \[Self; \([0-9]*\)\].*/\1/p' crates/domain/src/app_tools.rs)
[ "$(jq .mcp_outils <<< "$real")" = "$declared" ] || fail "outils MCP : $(jq .mcp_outils <<< "$real") mesurés, $declared déclarés"
handlers=$(awk '/generate_handler!\[/{f=1;next} f&&/^    \]/{exit} f&&/^ *[a-z_:0-9]+,?$/{n++} END{print n}' crates/api/src/commands.rs)
[ "$(jq .commandes <<< "$real")" = "$handlers" ] || fail "commandes : $(jq .commandes <<< "$real") mesurées, $handlers listées"
[ "$(jq '.crates | keys | join(",")' <<< "$real")" = '"api,app,application,domain,infrastructure"' ] || fail "crates du vrai dépôt"
jq -e '.interface.production > 0 and .interface.test > 0 and .exceptions > 0' <<< "$real" > /dev/null || fail "vrai dépôt : interface et exceptions mesurées"
jq -e '.fichiers.plus_gros | length == 10' <<< "$real" > /dev/null || fail "vrai dépôt : dix plus gros fichiers"
jq -e '.version == 1 and (.crates | length) > 0' doc/developpement/derive-reference.json > /dev/null || fail "la référence versionnée est lisible"
real_out=$("$ROOT/scripts/mesure-derive.sh" --avertir) || fail "vrai dépôt : --avertir rend 0"
grep -q '^Dérive du projet : ' <<< "$real_out" || fail "vrai dépôt : --avertir parle de la dérive"
if grep -q 'référence illisible\|référence absente\|mesure impossible' <<< "$real_out"; then fail "vrai dépôt : la référence versionnée doit se lire ($real_out)"; fi

# 12. Branchement : fin de fonction et résumé de la mutation, jamais la barrière de commit.
grep -q 'scripts/mesure-derive.sh --avertir' scripts/ci.sh || fail "ci.sh : l'avertissement est branché"
fonction=$(sed -n '/^if \[ "\$MODE" = --tout-le-code \]/,$p' scripts/ci.sh)
grep -q 'scripts/mesure-derive.sh --avertir' <<< "$fonction" || fail "ci.sh : l'avertissement est dans la fin de fonction"
grep -q 'scripts/test-mesure-derive.sh' <<< "$fonction" || fail "ci.sh : les preuves sont jouées en fin de fonction"
barriere=$(sed -n '/^run_barrier()/,/^}/p' scripts/ci.sh)
grep -q 'scripts/test-mesure-derive.sh' <<< "$barriere" || fail "ci.sh : les preuves sont jouées par la barrière quand le script change"
if grep -q 'scripts/mesure-derive.sh --avertir' <<< "$barriere"; then fail "ci.sh : pas d'avertissement dans la barrière de commit"; fi
grep -q 'mesure-derive.sh" --avertir' scripts/mutation-resume.sh || fail "mutation-resume.sh : l'avertissement est branché"
resume=$(scripts/mutation-resume.sh "$work/aucun-bilan" '{"include":[]}') || fail "résumé de la mutation : code de sortie 0"
grep -q '^## Dérive du projet$' <<< "$resume" || fail "résumé de la mutation : section « Dérive du projet »"
grep -q '^- Dérive du projet : ' <<< "$resume" || fail "résumé de la mutation : l'avertissement est une ligne de liste"

printf '✓ mesure de la dérive du projet : chiffres, seuil de 15 %%, référence, branchements\n'
