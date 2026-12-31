#!/usr/bin/env bash
# CI locale (doc/developpement/code.md, « Temps de la CI » ; doc/decisions/0047 et 0049). La mutation n'est plus une barrière.
#   scripts/ci.sh            BARRIÈRE DE COMMIT (moins de 3 minutes) : fichiers privés, vocabulaire, longueur des
#                            fichiers, exceptions aux règles toutes motivées (scripts/controle-exceptions.mjs), mise en forme, lints, dépendances, tests avec couverture (Rust ≥ 95 %,
#                            interface : seuils de Vitest), types partagés à jour, graphe des dépendances entre
#                            crates et effets système seulement dans infrastructure (fiche 0148). Seulement ce qui a changé :
#                            Rust si le code Rust ou ses réglages changent, interface si ui/ change ; sans aucune
#                            modification par rapport à HEAD (clone neuf, tout commité) : tout (fiche 0180). Pas de
#                            parcours complets, pas de mutation. Un commit de documentation Markdown seule
#                            (doc/**/*.md, README.md ; scripts/ci-doc-only.sh) ne joue que les contrôles du texte.
#                            Autorise le commit et le push.
#   scripts/ci.sh --fonction FIN DE FONCTION (moins de 10 minutes) : la barrière en entier (Rust et interface,
#                            couverture globale) plus tous les parcours (normaux et lecture ralentie) et la régression
#                            visuelle (scripts/regression-visuelle.sh, fiche 0175) et les preuves de tous les scripts
#                            de la CI ; joué chaque semaine sur un clone neuf par GitHub (fiche 0180). Sans mutation.
#                            Termine par la dérive du projet (scripts/mesure-derive.sh --avertir, fiche 0168) : avertissements, jamais un refus.
#   scripts/ci.sh --livraison  la fin de fonction, puis la mutation du domaine (crates/domain) et un échantillon
#                            (un dixième, une erreur par fonction) du reste du code Rust, sur le diff depuis le tag
#                            local `ci-verte` ; à son succès, `ci-verte` avance à HEAD. Moins de 25 minutes.
#                            Toute mutation lancée ici REJOUE une fois ses dépassements de délai (délai x 4, borné à
#                            600 s, scripts/mutation-rejeu.sh, fiche 0053) : un survivant du rejeu est un survivant,
#                            un dépassement qui persiste est un avertissement chiffré ; le rapport dit avant et après.
#   scripts/ci.sh --echantillon  (à la demande, non bloquant, à lancer en arrière-plan) le même échantillon Rust ;
#                            les survivants s'écrivent dans la liste de suivi (.git/ci-mutation/suivi.txt), le code de sortie reste 0.
#   scripts/ci.sh --branche  (à la demande, NON imposée : la fin de tâche d'un agent est la barrière puis --fonction, sans
#                            mutation ; la mutation se joue sur GitHub par groupes, fiche 0059) mutation de tout le diff
#                            Rust de la branche depuis main (domaine puis reste), avec rejeu des dépassements ; bloquant :
#                            un survivant fait échouer. Longue sur une machine chargée : à réserver aux cas où l'on veut
#                            le verdict tout de suite, sur le Mac.
#   scripts/ci.sh --mutation-interface  (à la demande) Stryker de l'interface, incrémental, seuil 100 %.
#   scripts/ci.sh --tout-le-code  EXCEPTIONNEL (jamais lancé par une règle, plus de 2 heures) : tout, mutation de
#                            tout le code Rust et de toute l'interface.
#   scripts/ci.sh --copie    (avec --fonction ou --livraison) joue la CI sur une copie figée du code, rangée
#                            hors du dépôt : on peut continuer à travailler pendant qu'elle tourne
#   scripts/ci.sh --verifier dit si le code est exactement celui de la dernière CI réussie
#   scripts/ci.sh --verdict  affiche le dernier verdict de la mutation du domaine (après un commit, en arrière-plan,
#                            par le crochet scripts/hooks/post-commit ; non bloquant) et la liste de suivi
#   scripts/ci.sh --menage [--a-blanc]  ménage du dossier de compilation (scripts/ci-menage.sh) : retire le périmé
#                            (plus d'un jour sans usage) au-delà de 20 Go ; --a-blanc liste sans rien effacer.
#                            Lancé aussi à la fin de la barrière et de --fonction, réussies ou non ; son échec
#                            ne fait jamais échouer la CI (CI_SANS_MENAGE=1 : pas de ménage, pour les tests)
# Un passage qui voit le code changer pendant qu'il tourne (sans --copie) échoue : son verdict ne vaudrait pas
# pour ce qui serait commité. Rust et interface se contrôlent en parallèle (CI_SEQUENTIEL=1 : Rust puis
# l'interface, pour une machine de peu de cœurs comme celle de la compilation depuis zéro sur GitHub, fiche 0191) ;
# les types partagés sont régénérés dans un dossier à part puis comparés aux types du dépôt.
# Rust : les copies mutées se construisent lints coupés (.cargo/mutants.toml), sinon une erreur
# introduite qui laisse du code inutilisé ne compile pas et n'est jamais testée.
set -euo pipefail
cd "$(dirname "$0")/.."
# Les tests de clic de WebKit échouent quand la session du Mac est inactive (écran verrouillé ou en veille) :
# la session est déclarée active pendant tout le passage (caffeinate s'arrête avec ce script).
if command -v caffeinate >/dev/null 2>&1; then caffeinate -u -d -t 7200 -w $$ >/dev/null 2>&1 & fi

readonly MAX_FILE_LINES=600
# Assemblage de l'interface : il relie les modules sans logique, il reste court (doc/developpement/code.md).
readonly UI_ASSEMBLY=ui/src/main.ts
readonly MAX_UI_ASSEMBLY_LINES=150
readonly RUST_MIN_LINE_COVERAGE=95
readonly PRIVATE_PATHS=(_SECRET CLAUDE.local.md)
readonly GENERATED_TYPES=ui/src/bridge/generated
# Où les tests Rust écrivent les types partagés pendant la CI : on les compare ensuite à ceux du dépôt.
GENERATED_EXPORT=$(mktemp -d)
readonly GENERATED_EXPORT
trap 'rm -rf "$GENERATED_EXPORT"' EXIT
# Dans un `git worktree`, `.git` est un fichier : l'empreinte de validation est propre à chaque dossier de
# travail (git-dir) ; les verdicts de mutation et la liste de suivi sont communs à tous (git-common-dir).
GIT_DIR_OF_WORKTREE=$(git rev-parse --path-format=absolute --git-dir 2>/dev/null || echo .git)
readonly GIT_DIR_OF_WORKTREE
readonly VALIDATED_TREE_FILE="$GIT_DIR_OF_WORKTREE/ci-validated-tree"
MUTATION_DIR=${MUTATION_DIR:-$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || echo .git)/ci-mutation}
readonly MUTATION_DIR
# Réglages reçus par la copie figée (run_in_snapshot) : ils s'arrêtent ici. Transmis aux preuves jouées plus bas, ils
# leur feraient lire la vraie liste de suivi au lieu de celle de leur dépôt jetable (scripts/test-ci-copie.sh, 4).
export -n MUTATION_DIR CI_IN_SNAPSHOT
readonly SNAPSHOT_DIR=${CI_SNAPSHOT_DIR:-${HOME}/Library/Caches/malorean-notes-ci}
readonly THEME_FILE=ui/src/theme.css
# motif : assemblage de Tauri (branchement des adaptateurs, ouverture des prises, code de sortie), sans test automatique propre ; ses éléments sont testés à part et il se joue dans l'essai de l'application réelle (fiche 0054) ; exclu aussi de la mutation (fiche 0059).
readonly COVERAGE_IGNORED='crates/app/src/main\.rs'

step() { printf '\n▶ %s\n' "$1"; }

# Codes de sortie de cargo-mutants : 0 = tout attrapé ; 2 = erreur passée inaperçue ;
# 3 = un test a tourné jusqu'au délai maximal (l'erreur a bien été remarquée). Quand il y a à la
# fois des inaperçues et des délais, cargo-mutants rend 3 : le verdict se lit donc dans le bilan.
readonly MUTANTS_MISSED=2
readonly MUTANTS_TIMEOUT=3
readonly MUTANTS_OUTCOMES=mutants.out/outcomes.json
readonly MUTANTS_BIN=${MUTANTS_BIN:-cargo mutants}
# `MUTANTS_BIN` peut valoir « cargo mutants » (deux mots) : lu dans un tableau, il s'appelle mot par mot.
read -r -a MUTANTS_CMD <<< "$MUTANTS_BIN"
readonly MUTANTS_CMD
readonly SUIVI="$MUTATION_DIR/suivi.txt"
# Plafonds de délai des erreurs qui bouclent (doc/decisions/0049) : le domaine a des tests en millisecondes ;
# ailleurs un test normal dure jusqu'à 45 s (infrastructure), le plafond reste au-dessus.
readonly DOMAIN_TIMEOUT=30
readonly SAMPLE_TIMEOUT=90
run_mutants() {
  local status=0 started
  # Sans erreur à introduire, cargo-mutants n'écrit aucun bilan : celui qui reste est celui d'un passage
  # précédent, à ne pas relire.
  started=$(mktemp)
  # Les copies mutées se construisent lints coupés (.cargo/mutants.toml, `cap_lints`).
  # Sans dossier de compilation commun : les copies mutées en parallèle le partageraient et leurs résultats
  # se mélangeraient (faux survivants).
  # Borne mémoire de chaque programme de test (scripts/borne-memoire.sh, fiche 0182), le rejeu compris.
  export "$(scripts/borne-memoire.sh --variable)" || fail "borne mémoire des tests de la mutation impossible à poser"
  env -u CARGO_TARGET_DIR "${MUTANTS_CMD[@]}" --all-features --jobs 4 "$@" || status=$?
  case "$status" in
    0 | "$MUTANTS_MISSED" | "$MUTANTS_TIMEOUT") ;;
    *) fail "le test de mutation n'a pas pu tourner (code $status)" ;;
  esac
  MUTANTS_RAN=0
  if [ "$MUTANTS_OUTCOMES" -nt "$started" ]; then MUTANTS_RAN=1; else printf '(aucune erreur à introduire dans ce code)\n'; fi
  rm -f "$started"
  [ "$MUTANTS_RAN" -eq 0 ] || replay_timeouts "$@"
}

# Rejeu des dépassements de délai (scripts/mutation-rejeu.sh, doc/decisions/0053) : un dépassement n'est pas une
# preuve ; rejoué une fois avec un délai quadruplé, le bilan est fusionné et lu comme celui d'une passe.
# Reçoit les arguments de la passe : le délai en est extrait, le reste est rejoué tel quel.
replay_timeouts() {
  local args=() timeout_s="" previous=""
  for a in "$@"; do
    if [ "$a" = --timeout ]; then previous=$a; continue; fi
    if [ "$previous" = --timeout ]; then timeout_s=$a; previous=""; continue; fi
    args+=("$a")
  done
  [ -n "$timeout_s" ] || return 0
  scripts/mutation-rejeu.sh . "$timeout_s" --all-features --jobs 4 "${args[@]}" || fail "le rejeu des dépassements n'a pas pu tourner"
}

# Lit le bilan de run_mutants. $1 : nom ; $2 : bloquant (1) ou non (0). Les survivants vont dans la liste de suivi.
# Un passage où des erreurs ont été introduites mais aucune testée (toutes « non compilables ») n'a rien vérifié.
report_mutants() {
  [ "$MUTANTS_RAN" -eq 1 ] || return 0
  local total tested missed
  total=$(jq '.total_mutants' "$MUTANTS_OUTCOMES")
  tested=$(jq '.caught + .missed + .timeout' "$MUTANTS_OUTCOMES")
  missed=$(jq '.missed' "$MUTANTS_OUTCOMES")
  printf '(%s : %s erreurs introduites, %s testées, %s non compilables, %s survivantes)\n' \
    "$1" "$total" "$tested" "$(jq '.unviable' "$MUTANTS_OUTCOMES")" "$missed"
  local timeouts_before timeouts_after
  timeouts_before=$(sed -n 's/^AVANT=\([0-9]*\) .*/\1/p' mutants.out/rejeu.txt 2>/dev/null)
  timeouts_after=$(jq '.timeout' "$MUTANTS_OUTCOMES")
  printf '(%s : %s dépassements avant rejeu, %s après)\n' "$1" "${timeouts_before:-0}" "$timeouts_after"
  if [ "$timeouts_after" -gt 0 ]; then
    printf '⚠ AVERTISSEMENT %s : %s dépassement(s) persistent après rejeu, ce n est pas une preuve : voir mutants.out/timeout.txt\n' "$1" "$timeouts_after"
  fi
  if [ "$missed" -gt 0 ]; then
    mkdir -p "$(dirname "$SUIVI")"
    while IFS= read -r line; do printf '%s %s %s\n' "$(date +%F)" "$1" "$line" >> "$SUIVI"; done < mutants.out/missed.txt
    if [ "$2" -eq 1 ]; then fail "${missed} erreurs introduites dans le code ne sont attrapées par aucun test (voir ${SUIVI})"; fi
    printf '(survivantes écrites dans %s : à traiter, rien n est refusé)\n' "$SUIVI"
  elif [ "$total" -gt 0 ] && [ "$tested" -eq 0 ]; then
    if [ "$2" -eq 1 ]; then fail "aucune des ${total} erreurs introduites n'a pu être testée : toutes sont non compilables"; fi
    printf '(aucune erreur testée : toutes non compilables)\n'
  fi
}

# Mutation Rust du diff depuis le tag `ci-verte`. $1 : domaine (toutes les erreurs, crates/domain, coupure 30 s)
# ou echantillon (le reste du code, un dixième des erreurs, une erreur par fonction : les erreurs d'opérateurs une à
# une « replace X with Y in … » sont écartées) ; $2 : bloquant (1) ou non (0).
mutate_since_tag() {
  local kind=$1 blocking=$2 base diff
  case "$kind" in
    branche-*) base=$(git merge-base main HEAD) || fail "main introuvable : la branche ne peut pas être comparée" ;;
    *) base=$(scripts/ci-verte.sh base) || fail "le tag ci-verte manque (scripts/ci-verte.sh poser <commit>)" ;;
  esac
  diff=$(mktemp)
  case "$kind" in
    domaine)
      git diff "$base" -- 'crates/domain/*.rs' > "$diff"
      step "Rust : mutation du domaine, diff depuis ci-verte (coupure ${DOMAIN_TIMEOUT} s)"
      [ ! -s "$diff" ] || run_mutants --package domain --timeout "$DOMAIN_TIMEOUT" --test-workspace=false --in-diff "$diff" ;;
    echantillon)
      git diff "$base" -- 'crates/*.rs' ':(exclude)crates/domain' > "$diff"
      local shard=${CI_SHARD:-$((RANDOM % 10))}
      step "Rust : échantillon de mutation (un dixième, tranche ${shard}/10, une erreur par fonction), diff depuis ci-verte"
      [ ! -s "$diff" ] || run_mutants --workspace --exclude "$COVERAGE_IGNORED" --exclude-re ' in ' \
        --shard "${shard}/10" --timeout "$SAMPLE_TIMEOUT" --test-workspace=false --in-diff "$diff" ;;
    branche-domaine)
      git diff "$base" -- 'crates/domain/*.rs' > "$diff"
      step "Rust : mutation du domaine, diff de la branche depuis main (coupure ${DOMAIN_TIMEOUT} s)"
      [ ! -s "$diff" ] || run_mutants --package domain --timeout "$DOMAIN_TIMEOUT" --test-workspace=false --in-diff "$diff" ;;
    branche-reste)
      git diff "$base" -- 'crates/*.rs' ':(exclude)crates/domain' > "$diff"
      step "Rust : mutation du reste du code, diff de la branche depuis main (coupure ${SAMPLE_TIMEOUT} s)"
      [ ! -s "$diff" ] || run_mutants --workspace --exclude "$COVERAGE_IGNORED" --timeout "$SAMPLE_TIMEOUT" --test-workspace=false --in-diff "$diff" ;;
  esac
  if [ -s "$diff" ]; then report_mutants "$kind" "$blocking"; else printf '(aucun code Rust changé depuis ci-verte)\n'; fi
  rm -f "$diff"
}

fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
require() { "$@" >/dev/null 2>&1 || fail "outil manquant : $* (voir doc/developpement/code.md, « Contrôles automatiques »)"; }

check_private_files() {
  step "Fichiers privés exclus du dépôt"
  local private
  for private in "${PRIVATE_PATHS[@]}"; do
    grep -qxE "/?${private}/?" .gitignore || fail "${private} n'est pas dans .gitignore"
    if git rev-parse --git-dir >/dev/null 2>&1 && [ -n "$(git ls-files "$private")" ]; then
      fail "${private} est suivi par git"
    fi
  done
}

# Un seul mot par notion (doc/ontology.md) : les mots remplacés ne reviennent nulle part. Seules
# les fiches de décision, datées, gardent les mots de leur époque ; l'ontologie les note
# « Autrefois … ». Ce script, qui les liste, n'est pas relu.
readonly RETIRED_WORDS='biblioth[eè]que|colonne des dossiers|sidebar|ContentType::Page|ContentTypeItem::Page'
check_vocabulary() {
  step "Vocabulaire : aucun ancien mot de l'ontologie"
  local found
  found=$(git ls-files -z --cached --others --exclude-standard -- . \
      ':(exclude)doc/decisions' ':(exclude)data_fake' ':(exclude)scripts/ci.sh' \
    | xargs -0 grep -n -I -i -E "$RETIRED_WORDS" -- 2>/dev/null \
    | grep -v 'Autrefois' || true)
  [ -z "$found" ] || fail "anciens mots, à remplacer par ceux de doc/ontology.md :
$found"
}

check_file_length() {
  step "Longueur des fichiers (${MAX_FILE_LINES} lignes au plus)"
  local too_long
  # worktrees/ : les autres branches, chacune contrôlée par sa propre barrière dans son dossier.
  too_long=$(find . \( -name '*.rs' -o -name '*.ts' \) \
      -not -path './worktrees/*' -not -path './build/*' -not -path '*/target/*' -not -path '*/node_modules/*' -not -path "./${GENERATED_TYPES}/*" \
      -exec wc -l {} + \
    | awk -v max="$MAX_FILE_LINES" '$2 != "total" && $1 > max')
  [ -z "$too_long" ] || fail "fichiers trop longs :
$too_long"
  check_assembly_length
}

# Toute exception à un contrôle (lint levé, test ignoré, couverture ou mutation exclue) porte son motif écrit : une
# exception sans motif n'est qu'un contournement silencieux (doc/developpement/code.md, « Exceptions aux règles »).
check_exceptions() {
  step "Exceptions aux règles : chacune porte son motif écrit"
  node scripts/controle-exceptions.mjs
}

check_assembly_length() {
  [ -f "$UI_ASSEMBLY" ] || return 0
  step "Assemblage de l'interface sans logique (${UI_ASSEMBLY} : ${MAX_UI_ASSEMBLY_LINES} lignes au plus)"
  local lines
  lines=$(wc -l < "$UI_ASSEMBLY" | tr -d ' ')
  [ "$lines" -le "$MAX_UI_ASSEMBLY_LINES" ] \
    || fail "${UI_ASSEMBLY} fait ${lines} lignes : son fonctionnement va dans un module de ui/src/app/"
}

check_theme() {
  step "Interface : couleurs et polices écrites seulement dans le thème (${THEME_FILE})"
  local hard_coded
  hard_coded=$( {
    grep -rnE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|: *(white|black) *[;}]|font-family: *[^v ]' \
      --include='*.css' ui/src | grep -v "^${THEME_FILE}:" || true
    grep -rnE "rgba?\(|hsla?\(|[\"'\`]#[0-9a-fA-F]{3,8}[\"'\`]" --include='*.ts' ui/src \
      | grep -vE '\.test\.ts:' || true
  } )
  [ -z "$hard_coded" ] || fail "valeurs d'apparence écrites en dur, à déplacer dans ${THEME_FILE} :
$hard_coded"

  step "Interface : superpositions, rayons, tailles de texte, graisses et espacements pris dans les échelles du thème (fiche 0164)"
  scripts/controle-echelles-du-theme.sh

  step "Interface : chaque composant du design system figure dans sa page (fiche 0164 ; sens des dépendances : ESLint)"
  scripts/controle-composants.sh

  step "Interface : aucun bouton créé hors du composant bouton, sauf exceptions motivées qui ne font que baisser (fiche 0164)"
  scripts/controle-boutons.sh

  step "Interface : aucune copie de h, tout élément à balise variable passe par le composant élément (fiche 0164)"
  scripts/controle-elements.sh

  step "Interface : tout bouton, lien, case à cocher, bouton radio et curseur atteint par Tab, sauf exceptions motivées qui ne font que baisser (fiche 0166)"
  scripts/controle-tabulation.sh

  step "Interface : Entrée ne valide rien pendant la composition d'un caractère (accent, méthode de saisie), sauf exceptions motivées (fiche 0189)"
  scripts/controle-composition.sh
}

check_rust() {
  require cargo llvm-cov --version
  require cargo deny --version

  step "Rust : graphe des dépendances entre crates, effets système seulement dans infrastructure (fiche 0148)"
  scripts/controle-graphe-crates.sh

  step "Rust : toute réécriture de note passe par NoteEdit (fiche 0150)"
  scripts/controle-ecritures-de-notes.sh

  step "Rust : toute création de dossier passe par CreateFolder ou EnsureFolder (fiche 0171)"
  scripts/controle-creations-de-dossiers.sh

  step "Rust : toute écriture d'un coup passe par write_at_once, temporaire à nom unique (fiche 0188)"
  scripts/controle-ecritures-d-un-coup.sh

  step "Rust : le journal technique ne reçoit que des champs permis, sans valeur dans le message (fiche 0153)"
  scripts/controle-journal-technique.sh

  step "Rust : mise en forme"
  cargo fmt --all --check

  step "Rust : Clippy (aucun avertissement toléré)"
  cargo clippy --workspace --all-targets --all-features -- -D warnings

  step "Rust : tous les tests, couverture ≥ ${RUST_MIN_LINE_COVERAGE} % des lignes"
  TS_RS_EXPORT_DIR="$GENERATED_EXPORT" cargo llvm-cov --workspace --all-features \
    --ignore-filename-regex "$COVERAGE_IGNORED" \
    --fail-under-lines "$RUST_MIN_LINE_COVERAGE" --summary-only
  cargo test --workspace --all-features --doc

  step "Rust : dépendances (licences, failles connues)"
  cargo deny check
}

# Le catalogue de textes (fiche 0110) : mêmes clés et mêmes paramètres dans toutes les langues, clés utilisées présentes
# et clés présentes utilisées, aucun texte en dur de plus dans l'interface (scripts/textes-en-dur.json, qui ne fait que
# baisser). À la fin de fonction, le seuil doit aussi être baissé quand des textes ont été déplacés (--serre).
check_texts() {
  step "Interface : catalogue de textes complet, clés utilisées, aucun texte en dur de plus"
  node scripts/controle-textes.mjs ${MODE:+--serre}
}

check_ui_core() {
  check_theme
  check_texts

  step "Interface : mise en forme, types, lints"
  (cd ui && npx --no-install prettier --check . && npx --no-install tsc --noEmit && npx --no-install eslint .)

  step "Interface : tests de logique et d'écran (WebKit), seuils de couverture"
  (cd ui && npx --no-install vitest run --coverage --coverage.reporter=text-summary)

}

check_ui_parcours() {
  step "Interface : parcours utilisateur complets (WebKit)"
  (cd ui && npx --no-install playwright test)

  # Lecture des notes ralentie dans le faux : un parcours qui clique ou tape avant que la note soit
  # montrée échoue à coup sûr au lieu d'échouer une fois sur cent (doc/developpement/code.md, « Parcours »).
  step "Interface : parcours utilisateur, lecture des notes ralentie à 100 ms"
  (cd ui && VITE_READ_DELAY=100 npx --no-install playwright test)

  # Huit écrans, clair et sombre, comparés à leurs photos de référence, aucun pixel de différence (fiche 0175).
  step "Interface : régression visuelle (26 photos de référence)"
  scripts/regression-visuelle.sh
}

check_ui() { check_ui_core; check_ui_parcours; }

# Les types partagés, régénérés par les tests Rust dans un dossier à part, sont ceux du dépôt.
check_generated_types() {
  [ -f Cargo.toml ] || return 0
  step "Interface : types partagés à jour (générés par les tests Rust)"
  diff -r "$GENERATED_EXPORT" "$GENERATED_TYPES" >/dev/null \
    || fail "types générés pas à jour : lancer \`cargo test --workspace\` pour les régénérer, puis les commiter"
}

both_title() {
  if [ "${CI_SEQUENTIEL:-}" = 1 ]; then echo "Rust puis interface, l'un après l'autre (CI_SEQUENTIEL=1)"; else echo "Rust et interface, en parallèle"; fi
}

# Joue deux fonctions en même temps ; leur sortie s'affiche à la fin de chacune, l'une après l'autre.
# CI_SEQUENTIEL=1 : la seconde ne part qu'à la fin de la première (fiche 0191 : sur une machine GitHub de 3 cœurs, la
# compilation de Rust affame WebKit), sortie affichée au fil de l'eau ; la seconde se joue même si la première échoue.
# Chacune reste dans un sous-processus attendu par `wait` : `set -e` y garde son effet (il serait ignoré dans `( ) ||`).
run_both() {
  local first_log second_log first_pid second_pid first_status=0 second_status=0
  if [ "${CI_SEQUENTIEL:-}" = 1 ]; then
    ("$1") &
    wait "$!" || first_status=$?
    ("$2") &
    wait "$!" || second_status=$?
    [ "$first_status" -eq 0 ] && [ "$second_status" -eq 0 ] \
      || fail "contrôles en échec (${1#check_} : ${first_status}, ${2#check_} : ${second_status})"
    return 0
  fi
  first_log=$(mktemp)
  second_log=$(mktemp)
  ("$1") >"$first_log" 2>&1 &
  first_pid=$!
  ("$2") >"$second_log" 2>&1 &
  second_pid=$!
  wait "$first_pid" || first_status=$?
  wait "$second_pid" || second_status=$?
  cat "$first_log" "$second_log"
  rm -f "$first_log" "$second_log"
  [ "$first_status" -eq 0 ] && [ "$second_status" -eq 0 ] \
    || fail "contrôles en échec (${1#check_} : ${first_status}, ${2#check_} : ${second_status})"
}

# Une empreinte de tout le code qui serait commité (suivi ou nouveau, hors fichiers ignorés). data_fake/
# (les essais de l'utilisateur dans l'application, jamais commités) n'y est pas : y écrire pendant la CI
# ne l'invalide pas.
tree_hash() {
  local index hash
  index=$(mktemp -u)
  GIT_INDEX_FILE=$index git add -A -- . ':!data_fake' >/dev/null 2>&1
  hash=$(GIT_INDEX_FILE=$index git write-tree)
  rm -f "$index"
  printf '%s' "$hash"
}

# Joue la CI sur une copie figée du code, rangée hors du dépôt (node_modules compris : un lien vers le
# dépôt serait refusé par le navigateur de test) ; garde le résultat incrémental de Stryker.
run_in_snapshot() {
  local validated status=0
  validated=$(tree_hash)
  local PWD_ROOT=$PWD
  step "Copie figée du code dans ${SNAPSHOT_DIR}"
  mkdir -p "$SNAPSHOT_DIR"
  [ ! -L "$SNAPSHOT_DIR/ui/node_modules" ] || rm "$SNAPSHOT_DIR/ui/node_modules"
  rsync -a --delete \
    --exclude=/target --exclude=/build \
    --exclude=/_DIST --exclude=/tmp --exclude=/_SECRET --exclude=/CLAUDE.local.md ./ "$SNAPSHOT_DIR/"
  if [ -f build/reports/stryker-incremental.json ]; then
    mkdir -p "$SNAPSHOT_DIR/build/reports"
    cp build/reports/stryker-incremental.json "$SNAPSHOT_DIR/build/reports/"
  fi
  # `env` : MUTATION_DIR est en lecture seule, bash refuse de l'affecter en préfixe d'une commande.
  (cd "$SNAPSHOT_DIR" && env MUTATION_DIR="$MUTATION_DIR" CI_IN_SNAPSHOT=1 ./scripts/ci.sh "$@") || status=$?
  if [ "$status" -eq 0 ]; then
    if [ -f "$SNAPSHOT_DIR/build/reports/stryker-incremental.json" ]; then
      mkdir -p build/reports
      cp "$SNAPSHOT_DIR/build/reports/stryker-incremental.json" build/reports/
    fi
    printf '%s' "$validated" > "$VALIDATED_TREE_FILE"
  fi
  return "$status"
}

verify_validated_tree() {
  [ -f "$VALIDATED_TREE_FILE" ] || fail "aucune CI complète réussie n'est enregistrée"
  [ "$(tree_hash)" = "$(cat "$VALIDATED_TREE_FILE")" ] \
    || fail "le code a changé depuis la dernière CI complète réussie : la relancer avant de commiter"
  printf '✓ le code est celui de la dernière CI complète réussie\n'
}

# Test de mutation de l'interface (scripts/ui-mutations.sh), en mode incrémental : Stryker ne reteste
# que les mutations dont le code, ou un test qui les couvre, a changé depuis son dernier passage ; les
# autres reprennent leur résultat, gardé dans build/reports/stryker-incremental.json (ignoré par git).
# Sans ce fichier, tout est testé. Si le passage échoue, ses seules survivantes sont retestées : un
# test ajouté qui tue une mutation « statique » (constante) est ainsi pris en compte. Seuil 100 %.
# Fichiers que Stryker ne compare pas d'un passage à l'autre : s'ils changent, on reteste tout.
readonly UI_MUTATION_CONTEXT=(ui/test-support ui/vitest.stryker.config.ts ui/stryker.config.json ui/package.json ui/package-lock.json)
readonly UI_MUTATION_SCRIPTS=(scripts/ui-mutations.sh scripts/test-ui-mutations.sh)
check_ui_mutations() {
  [ -f ui/package.json ] || return 0
  local scope=${1:-modifie}
  git add --intent-to-add -- "${UI_MUTATION_CONTEXT[@]}" "${UI_MUTATION_SCRIPTS[@]}" 2>/dev/null || true
  if [ -n "$(git diff HEAD --name-only -- "${UI_MUTATION_SCRIPTS[@]}")" ]; then
    step "Interface : scénarios du test de mutation incrémental (script modifié)"
    scripts/test-ui-mutations.sh
  fi
  if [ "$scope" = modifie ] && [ -n "$(git diff HEAD --name-only -- "${UI_MUTATION_CONTEXT[@]}")" ]; then
    printf '\n(réglages ou outils de test de l interface modifiés : test de mutation complet)\n'
    scope=complet
  fi
  if [ "$scope" = complet ]; then
    step "Interface : test de mutation de tout le code (chaque erreur introduite doit être attrapée)"
    (cd ui && ../scripts/ui-mutations.sh --complet)
  else
    step "Interface : test de mutation du code modifié depuis le dernier passage (seuil 100 %)"
    (cd ui && ../scripts/ui-mutations.sh)
  fi
}

check_mutations() {
  require cargo mutants --version
  require jq --version
  step "Rust : test de mutation de tout le code (chaque erreur introduite doit être attrapée)"
  run_mutants --workspace --exclude "$COVERAGE_IGNORED" --no-shuffle
  report_mutants "tout le code" 1
}

# Fichiers que le commit changerait : changés par rapport à HEAD (index et arbre de travail) et nouveaux ;
# les essais de l'utilisateur (data_fake/) ne comptent pas.
changed_files() {
  { git diff HEAD --name-only; git ls-files --others --exclude-standard; } | grep -v '^data_fake/' | sort -u || true
}

# Rust est touché : du code Rust, ses réglages (Cargo, deny, .cargo) ou les types partagés qu'il génère.
readonly RUST_PATHS='^(crates/|Cargo\.(toml|lock)$|deny\.toml$|\.cargo/|rust-toolchain)'

# Sans modification par rapport à HEAD (clone neuf, ou tout déjà commité), rien ne dit quoi contrôler : la barrière
# joue alors tout (Rust, interface, toutes ses preuves de scripts) au lieu de répondre « réussie » sans rien tester.
BARRIER_CHANGED=""
BARRIER_ALL=0
# Le commit changerait-il un fichier qui répond à ce motif ? Toujours oui quand la barrière joue tout.
touched() { [ "$BARRIER_ALL" -eq 1 ] || printf '%s\n' "$BARRIER_CHANGED" | grep -q -E "$1"; }

# LA BARRIÈRE DE COMMIT.
run_barrier() {
  local rust=0 ui=0
  BARRIER_CHANGED=$(changed_files)
  if [ -z "$BARRIER_CHANGED" ]; then
    BARRIER_ALL=1
    step "Aucune modification par rapport à HEAD (clone neuf, ou tout est commité) : la barrière joue tout"
  fi
  if touched '^scripts/'; then
    step "Scripts de CI changés : scénarios de la barrière, du ménage, du rejeu des dépassements, de la borne mémoire et de la copie figée"
    scripts/test-ci-gate.sh
    scripts/test-ci-menage.sh
    scripts/test-ci-rejeu.sh
    scripts/test-borne-memoire.sh
    scripts/test-ci-copie.sh
    scripts/test-essai-application.sh
  fi
  if touched '^scripts/(inventaire-textes|controle-textes|doublons-textes|textes-en-dur|lib/(textes|modules|doublons)|test-inventaire-textes|test-controle-textes|test-doublons-textes)'; then
    step "Inventaire et contrôles des textes : détecteurs, catalogue, seuil des textes en dur (fiche 0110)"
    scripts/test-inventaire-textes.sh
    scripts/test-controle-textes.sh
    scripts/test-doublons-textes.sh
  fi
  if touched '^(scripts/(controle-graphe-crates|graphe-des-crates|test-controle-graphe-crates)|crates/[^/]+/Cargo\.toml$)'; then
    step "Graphe des crates : liaisons permises, effets système, exceptions (fiche 0148)"
    scripts/test-controle-graphe-crates.sh
  fi
  if touched '^scripts/(controle-ecritures-de-notes|ecritures-de-notes-exceptions|test-controle-ecritures-de-notes)'; then
    step "Écritures de notes : appel direct refusé, tests exceptés, exceptions motivées (fiche 0150)"
    scripts/test-controle-ecritures-de-notes.sh
  fi
  if touched '^scripts/(controle-creations-de-dossiers|creations-de-dossiers-exceptions|test-controle-creations-de-dossiers)'; then
    step "Créations de dossiers : appel direct refusé, tests exceptés, exceptions motivées (fiche 0171)"
    scripts/test-controle-creations-de-dossiers.sh
  fi
  if touched '^scripts/(controle-ecritures-d-un-coup|renommages-exceptions|test-controle-ecritures-d-un-coup)'; then
    step "Écritures d'un coup : renommage à la main refusé, tests exceptés, exceptions comptées et motivées (fiche 0188)"
    scripts/test-controle-ecritures-d-un-coup.sh
  fi
  if touched '^scripts/(controle-echelles-du-theme|echelles-du-theme-exceptions|test-controle-echelles-du-theme)'; then
    step "Échelles du thème : valeurs en dur refusées, commentaires et thème exceptés, exceptions motivées (fiche 0164)"
    scripts/test-controle-echelles-du-theme.sh
  fi
  if touched '^(scripts/(controle-composants|test-controle-composants)|ui/eslint\.config\.js$)'; then
    step "Composants : présence dans la page du design system, sens des dépendances refusé par ESLint (fiche 0164)"
    scripts/test-controle-composants.sh
  fi
  if touched '^scripts/(controle-boutons|boutons-exceptions|test-controle-boutons)'; then
    step "Contrôle des boutons changé : ses preuves"
    scripts/test-controle-boutons.sh
  fi
  if touched '^scripts/(controle-elements|test-controle-elements)'; then
    step "Contrôle des copies de h changé : ses preuves"
    scripts/test-controle-elements.sh
  fi
  if touched '^scripts/(controle-tabulation|tabulation-exceptions|test-controle-tabulation)'; then
    step "Contrôle de la tabulation changé : ses preuves"
    scripts/test-controle-tabulation.sh
  fi
  if touched '^scripts/(controle-composition|composition-exceptions|test-controle-composition)'; then
    step "Contrôle de la composition changé : ses preuves"
    scripts/test-controle-composition.sh
  fi
  if touched '^(scripts/(garde-passages-longs|test-garde-passages-longs)|\.claude/settings\.json$)'; then
    step "Garde des passages longs changée : ses preuves"
    scripts/test-garde-passages-longs.sh
  fi
  if touched '^scripts/(controle-exceptions|exceptions-de-configuration|lib/exceptions-|test-controle-exceptions)'; then
    step "Contrôle des exceptions changé : ses preuves"
    scripts/test-controle-exceptions.sh
  fi
  if touched '^(scripts/(mesure-derive|test-mesure-derive|lib/mesure-derive)|doc/developpement/derive-reference\.json$)'; then
    step "Dérive du projet : chiffres, seuil de 15 %, référence (fiche 0168)"
    scripts/test-mesure-derive.sh
  fi
  if touched '^scripts/(controle-journal-technique|test-controle-journal-technique)'; then
    step "Journal technique : champs permis, message fixe, tests exceptés (fiche 0153)"
    scripts/test-controle-journal-technique.sh
  fi
  if touched '^(scripts/|\.github/workflows/|Cargo\.toml$|ui/package\.json$)'; then
    step "Numéro de version : Cargo.toml et ui/package.json identiques (fiche 0083)"
    scripts/test-version-coherente.sh
  fi
  if touched '^(scripts/|\.cargo/|\.github/workflows/|crates/app/(tauri\.conf\.json|build\.rs)$)'; then
    step "macOS minimum : 13.0 déclaré, contrôle de la construction (fiche 0115)"
    scripts/test-macos-minimum.sh
  fi
  if touched '^(scripts/|\.github/workflows/)'; then
    step "Mutation par groupes : matrice, exhaustivité, travail GitHub (fiche 0059)"
    scripts/test-ci-mutation-groupes.sh
    step "Compilation depuis zéro : travail GitHub hebdomadaire, installation de la page « Démarrer depuis zéro » (fiche 0180)"
    scripts/test-compilation-depuis-zero.sh
  fi
  if touched '^(scripts/test-ports-paralleles\.sh|ui/(vite\.config\.ts|playwright(\.visuel)?\.config\.ts|test-support/free-port\.ts))$'; then
    step "Ports des serveurs de test : six lancements simultanés, anciens ports fixes occupés (fiche 0177)"
    scripts/test-ports-paralleles.sh
  fi
  if [ -f Cargo.toml ] && touched "$RUST_PATHS"; then rust=1; fi
  # locales/ : le catalogue de textes (fiche 0110) est lu par l'interface, ses tests d'affichage le rejouent.
  if [ -f ui/package.json ] && touched '^(ui|locales)/'; then ui=1; fi
  if [ "$rust" -eq 1 ] && [ "$ui" -eq 1 ]; then
    step "$(both_title)"
    run_both check_rust check_ui_core
  else
    if [ "$rust" -eq 1 ]; then check_rust; fi
    if [ "$ui" -eq 1 ]; then check_ui_core; fi
  fi
  if [ "$rust" -eq 1 ]; then check_generated_types; fi
}

# Les fichiers qui seraient commités (changés par rapport à HEAD, dans l'index ou l'arbre de travail,
# plus les nouveaux) sont-ils tous de la documentation Markdown ? (règle : scripts/ci-doc-only.sh)
docs_only_change() {
  git rev-parse --git-dir >/dev/null 2>&1 || return 1
  { git diff HEAD --name-only; git ls-files --others --exclude-standard; } | scripts/ci-doc-only.sh
}

# Ménage du dossier de compilation à la sortie, réussie ou non (scripts/ci-menage.sh : seulement le périmé,
# au-delà du seuil, jamais pendant qu'un autre travail tourne). Son échec ne change jamais le verdict.
run_cleanup() {
  [ -z "${CI_SANS_MENAGE:-}" ] || return 0
  scripts/ci-menage.sh --discret || true
}
arm_cleanup() {
  trap 'status=$?; rm -rf "$GENERATED_EXPORT"; run_cleanup; exit "$status"' EXIT
}

MODE=""
MENAGE=0
BLANC=0
SNAPSHOT=0
SAMPLE=0
BRANCH=0
UI_MUTATION=0
FORWARDED=()
for argument in "$@"; do
  case "$argument" in
    --fonction | --tout-le-code) MODE=$argument; FORWARDED+=("$argument") ;;
    --livraison) MODE=$argument; FORWARDED+=(--fonction) ;;
    --complet | --sans-mutation) fail "$argument n'existe plus : --fonction (fin de fonction), --livraison, ou --tout-le-code (exceptionnel)" ;;
    --echantillon) SAMPLE=1 ;;
    --branche) BRANCH=1 ;;
    --mutation-interface) UI_MUTATION=1 ;;
    --copie) SNAPSHOT=1 ;;
    --menage) MENAGE=1 ;;
    --a-blanc) BLANC=1 ;;
    --verifier) verify_validated_tree; exit 0 ;;
    --verdict) if [ -f "$MUTATION_DIR/encours" ]; then printf '(test de mutation en cours sur %s)\n' "$(cat "$MUTATION_DIR/encours")"; fi
      if [ -f "$MUTATION_DIR/dernier" ]; then cat "$MUTATION_DIR/dernier"; else printf '(aucun verdict de mutation du domaine)\n'; fi
      if [ -s "$SUIVI" ]; then printf '\nSurvivants à traiter (%s) :\n' "$SUIVI"; cat "$SUIVI"; fi
      exit 0 ;;
    *) fail "option inconnue : $argument" ;;
  esac
done
[ "$BLANC" -eq 0 ] || [ "$MENAGE" -eq 1 ] || fail "--a-blanc ne va qu'avec --menage"
if [ "$MENAGE" -eq 1 ] && [ "$BLANC" -eq 1 ]; then exec scripts/ci-menage.sh --a-blanc; fi
if [ "$MENAGE" -eq 1 ]; then exec scripts/ci-menage.sh; fi
# À la demande, non bloquants : l'échantillon Rust et Stryker de l'interface.
if [ "$SAMPLE" -eq 1 ]; then
  require cargo mutants --version
  require jq --version
  mutate_since_tag echantillon 0
  exit 0
fi
# Fin de tâche d'un agent : toutes les erreurs du diff de la branche depuis main, bloquant jusqu'à zéro survivant.
if [ "$BRANCH" -eq 1 ]; then
  require cargo mutants --version
  require jq --version
  git diff --quiet HEAD -- . ':(exclude)data_fake' || fail "--branche : du code n'est pas commité, la mutation porte sur le diff des commits"
  mutate_since_tag branche-domaine 1
  mutate_since_tag branche-reste 1
  printf '\n✓ Aucune erreur introduite dans la branche ne survit\n'
  exit 0
fi
if [ "$UI_MUTATION" -eq 1 ]; then check_ui_mutations modifie; exit 0; fi
if [ "$SNAPSHOT" -eq 1 ] && [ "$MODE" = "" ]; then fail "--copie va avec --fonction ou --livraison"; fi

# La mutation de la livraison se joue sur le dépôt (le tag est dans git) : après la copie figée s'il y en a une.
finish_delivery() {
  require cargo mutants --version
  require jq --version
  git diff --quiet HEAD -- . ':(exclude)data_fake' || fail "livraison : du code n'est pas commité, la mutation porte sur le diff des commits"
  mutate_since_tag domaine 1
  mutate_since_tag echantillon 1
  scripts/ci-verte.sh avancer
  printf '\n✓ Livraison réussie : le tag ci-verte est sur HEAD\n'
}
if [ "$SNAPSHOT" -eq 1 ] && [ -z "${CI_IN_SNAPSHOT:-}" ]; then
  run_in_snapshot ${FORWARDED[@]+"${FORWARDED[@]}"} || exit $?
  if [ "$MODE" = --livraison ]; then finish_delivery; fi
  exit 0
fi

STARTED_TREE=""
if [ -z "${CI_IN_SNAPSHOT:-}" ]; then STARTED_TREE=$(tree_hash); fi

check_private_files
check_vocabulary
check_file_length
check_exceptions
scripts/test-ci-doc-only.sh >/dev/null
if [ "$MODE" = "" ]; then
  # Un commit qui ne touche que de la documentation Markdown ne rejoue pas les contrôles du code.
  if docs_only_change; then
    printf '\n(documentation Markdown seule : contrôles du code et tests sautés)\n'
    if [ -z "${CI_IN_SNAPSHOT:-}" ]; then printf '%s' "$(tree_hash)" > "$VALIDATED_TREE_FILE"; fi
    printf '\n✓ Barrière de commit réussie (documentation seule)\n'
    exit 0
  fi
  arm_cleanup
  run_barrier
  if [ -n "$STARTED_TREE" ]; then
    [ "$(tree_hash)" = "$STARTED_TREE" ] \
      || fail "le code a changé pendant la CI : ce passage ne vaut pas pour ce qui serait commité (relancer, ou utiliser --copie)"
    printf '%s' "$STARTED_TREE" > "$VALIDATED_TREE_FILE"
  fi
  printf '\n✓ Barrière de commit réussie : commit autorisé\n'
  exit 0
fi

arm_cleanup
if [ -f Cargo.toml ] && [ -f ui/package.json ]; then
  step "$(both_title)"
  run_both check_rust check_ui
  check_generated_types
else
  if [ -f Cargo.toml ]; then check_rust; else printf '\n(pas de projet Rust : contrôles Rust sautés)\n'; fi
  if [ -f ui/package.json ]; then check_ui; else printf '\n(pas d interface : contrôles interface sautés)\n'; fi
fi
if [ "$MODE" = --tout-le-code ]; then check_mutations; check_ui_mutations complet; fi
if [ -f Cargo.toml ]; then
  step "Mutation par groupes : chaque fichier de production dans exactement un groupe (fiche 0059)"
  scripts/test-ci-mutation-groupes.sh
  step "Inventaire et contrôles des textes : détecteurs, catalogue, seuil des textes en dur (fiche 0110)"
  scripts/test-inventaire-textes.sh
  scripts/test-controle-textes.sh
  scripts/test-doublons-textes.sh
  step "Graphe des crates : liaisons permises, effets système, exceptions (fiche 0148)"
  scripts/test-controle-graphe-crates.sh
  step "Écritures de notes : appel direct refusé, tests exceptés, exceptions motivées (fiche 0150)"
  scripts/test-controle-ecritures-de-notes.sh
  step "Créations de dossiers : appel direct refusé, tests exceptés, exceptions motivées (fiche 0171)"
  scripts/test-controle-creations-de-dossiers.sh
  step "Écritures d'un coup : renommage à la main refusé, tests exceptés, exceptions comptées et motivées (fiche 0188)"
  scripts/test-controle-ecritures-d-un-coup.sh
  step "Échelles du thème : valeurs en dur refusées, commentaires et thème exceptés, exceptions motivées (fiche 0164)"
  scripts/test-controle-echelles-du-theme.sh
  step "Composants : présence dans la page du design system, sens des dépendances refusé par ESLint (fiche 0164)"
  scripts/test-controle-composants.sh
  step "Boutons : création directe refusée, tests et composant exceptés, exceptions motivées qui ne font que baisser (fiche 0164)"
  scripts/test-controle-boutons.sh
  step "Éléments : balise variable refusée hors du composant élément, tests exceptés (fiche 0164)"
  scripts/test-controle-elements.sh
  step "Tabulation : élément hors de l'ordre de Tab refusé, composants, reachable et tabindex exceptés, exceptions motivées qui ne font que baisser (fiche 0166)"
  scripts/test-controle-tabulation.sh
  step "Composition : Entrée sans écarter la composition refusée, garde et exceptions motivées acceptées (fiche 0189)"
  scripts/test-controle-composition.sh
  step "Journal technique : champs permis, message fixe, tests exceptés (fiche 0153)"
  scripts/test-controle-journal-technique.sh
  step "Exceptions aux règles : exception sans motif refusée, motif accepté, citations ignorées"
  scripts/test-controle-exceptions.sh
  step "Numéro de version : cohérence de Cargo.toml et ui/package.json (fiche 0083)"
  scripts/test-version-coherente.sh
  step "macOS minimum : 13.0 déclaré, contrôle de la construction (fiche 0115)"
  scripts/test-macos-minimum.sh
  step "Dérive du projet : chiffres, seuil de 15 %, référence (fiche 0168)"
  scripts/test-mesure-derive.sh
  # Les preuves des scripts de la CI eux-mêmes : la fin de fonction joue tout (le travail de GitHub « compilation
  # depuis zéro » l'appelle sur un clone neuf, fiche 0180). Dans les dépôts jetables de ces preuves (sans Cargo.toml),
  # elles ne se rejouent pas : elles s'appelleraient sans fin.
  step "Scripts de CI : scénarios de la barrière, du ménage, du rejeu des dépassements, de la borne mémoire, de la copie figée et de l'essai"
  scripts/test-ci-gate.sh
  scripts/test-ci-menage.sh
  scripts/test-ci-rejeu.sh
  scripts/test-borne-memoire.sh
  scripts/test-ci-copie.sh
  scripts/test-essai-application.sh
  step "Compilation depuis zéro : travail GitHub hebdomadaire, installation de la page « Démarrer depuis zéro » (fiche 0180)"
  scripts/test-compilation-depuis-zero.sh
fi
if [ -f ui/package.json ]; then
  step "Ports des serveurs de test : six lancements simultanés, anciens ports fixes occupés (fiche 0177)"
  scripts/test-ports-paralleles.sh
fi

# Dérive du projet (fiche 0168) : un avertissement par indicateur en hausse de plus de 15 % par rapport à la référence ;
# ne refuse jamais rien (le script rend 0 quel que soit l'écart), absent de la barrière de commit.
step "Dérive du projet : avertissements (jamais un refus)"
scripts/mesure-derive.sh --avertir || true

if [ -n "$STARTED_TREE" ]; then
  [ "$(tree_hash)" = "$STARTED_TREE" ] \
    || fail "le code a changé pendant la CI : ce passage ne vaut pas pour ce qui serait commité (relancer, ou utiliser --copie)"
  printf '%s' "$STARTED_TREE" > "$VALIDATED_TREE_FILE"
fi
printf '\n✓ Contrôles de fin de fonction réussis\n'
if [ "$MODE" = --livraison ] && [ -z "${CI_IN_SNAPSHOT:-}" ]; then finish_delivery; fi
