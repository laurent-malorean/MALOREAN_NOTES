#!/usr/bin/env bash
# ESSAI DE L'APPLICATION RÉELLE (doc/decisions/0054) : construit le vrai .app avec le code d'essai, le lance
# sur un espace de travail temporaire, le laisse jouer ses scénarios dans sa vraie fenêtre (vrai WKWebView,
# vraie IPC Tauri, vrai Rust, vrais fichiers), puis lit son rapport. À lancer à la demande avant une
# livraison ; ce n'est ni dans la barrière de commit ni dans --fonction (la construction est longue).
#
#   scripts/essai-application.sh
#
# Une fenêtre de l'application s'ouvre quelques secondes sur l'écran, puis se ferme seule.
# Le journal de l'essai (début et fin de chaque scénario, visibilité de la page) est gardé avec le rapport
# (journal-essai.txt) ; un scénario bloqué plus de 120 s fait écrire par l'application un rapport partiel qui le nomme.
# Code de sortie : 0 tout réussi ; 1 un scénario au moins a échoué ; 2 pas de rapport (délai, plantage) ; 3 écran
# inutilisable pour une vraie fenêtre (verrouillé, éteint, économiseur ; avant le lancement ou en route).
# Réglages : ESSAI_DELAI (secondes d'attente du rapport, 300 par défaut), ESSAI_ATTENTE_ECRAN (secondes d'attente d'un
# écran utilisable avant le lancement, 0 par défaut : refus immédiat), CARGO_TARGET_DIR (dossier de
# compilation), ESSAI_SORTIE (où garder le rapport et le journal, tmp/essai-application par défaut).
# ESSAI_SCENARIOS="partie|autre partie" ne joue que les scénarios dont le nom contient l'une de ces parties (rejouer un
# scénario instable sans les 38 autres ; un filtre qui ne retient rien est une erreur).
# ESSAI_APPLICATION=<programme> saute la construction et lance ce programme (preuves du script).
set -euo pipefail
cd "$(dirname "$0")/.."
# Les tests de clic de WebKit échouent quand la session du Mac est inactive (écran verrouillé ou en veille) :
# la session est déclarée active pendant tout le passage (caffeinate s'arrête avec ce script).
if command -v caffeinate >/dev/null 2>&1; then caffeinate -u -d -t 7200 -w $$ >/dev/null 2>&1 & fi
ROOT=$PWD

readonly IDENTIFIER=com.malorean.notes.essai
readonly PRODUCT="MALOREAN Notes Essai"
readonly DELAY=${ESSAI_DELAI:-300}
readonly SCREEN_WAIT=${ESSAI_ATTENTE_ECRAN:-0}
readonly NOTE_COUNT=400
readonly MODEL=e5-small
readonly FIXTURES=ui/test-support/essai
readonly KEEP=${ESSAI_SORTIE:-$ROOT/tmp/essai-application}
TARGET=${CARGO_TARGET_DIR:-$ROOT/target}

fail() { printf '✗ %s\n' "$1" >&2; exit 2; }
step() { printf '\n▶ %s\n' "$1"; }

# Construit l'interface et le .app d'essai ; rend le programme à lancer. L'identifiant et le nom du produit
# diffèrent de ceux de l'application de l'utilisateur : ses préférences, ses notes, son stockage web ne sont
# jamais touchés. Le code d'essai n'existe que dans cette construction (variable de Vite, fonctionnalité Cargo).
build_application() {
  step "Interface d'essai"
  (cd ui && MALOREAN_ESSAI_BUILD=1 npx --no-install vite build --outDir ../build/ui-dist-essai --emptyOutDir)
  step "Application d'essai (.app)"
  local config
  config=$(printf '{"productName":"%s","identifier":"%s","build":{"beforeBuildCommand":"","frontendDist":"../../build/ui-dist-essai"}}' "$PRODUCT" "$IDENTIFIER")
  CARGO_TARGET_DIR=$TARGET ui/node_modules/.bin/tauri build --bundles app --features essai --config "$config"
  APPLICATION="$TARGET/release/bundle/macos/$PRODUCT.app/Contents/MacOS/malorean-notes"
  [ -x "$APPLICATION" ] || fail "application d'essai introuvable : $APPLICATION"
  # Contrôle de la construction (fiche 0115) : macOS 13.0 au plus et architecture du Mac, pour le programme et ses
  # deux assistants Swift.
  step "Contrôle du macOS minimum et de l'architecture"
  local architecture=aarch64
  [ "$(uname -m)" = arm64 ] || architecture=x86_64
  scripts/controle-macos-minimum.sh "$architecture" "$TARGET/release/bundle/macos/$PRODUCT.app" \
    || fail "le macOS minimum ou l'architecture de l'application d'essai n'est pas celui attendu"
}

# Les espaces de travail de l'essai : `notes` (une image, deux PDF d'essai, la carte mentale d'exemple copiée) et `recherche`
# (400 notes). Rien ne vient de l'espace d'exemple du dépôt ni de celui de l'utilisateur.
prepare_workspaces() {
  local notes=$1/notes search=$1/recherche n
  mkdir -p "$notes/Fixtures" "$notes/Essai/Sous" "$search"
  cp "$FIXTURES/image.png" "$notes/Fixtures/image.png"
  cp "$FIXTURES/lecteur.pdf" "$notes/Fixtures/lecteur.pdf"
  cp "$FIXTURES/lecteur-protege.pdf" "$notes/Fixtures/lecteur-protege.pdf"
  cp "$FIXTURES/toto.md" "$notes/toto.md"
  for ((n = 1; n <= NOTE_COUNT; n++)); do
    printf '# Richesse numéro %d\n\nLa richesse des nations, passage %d : le travail, les marchés et le commerce.\n' "$n" "$n" > "$search/richesse-$n.md"
  done
}

# Le dossier de données de l'application d'essai, neuf à chaque essai ; le modèle de sens de l'utilisateur y est
# cloné (lecture seule chez lui) pour que la colonne « idées » puisse répondre.
prepare_data() {
  local support=$HOME/Library/Application\ Support
  rm -rf "$support/$IDENTIFIER" "$HOME/Library/WebKit/$IDENTIFIER" "$HOME/Library/Caches/$IDENTIFIER"
  mkdir -p "$support/$IDENTIFIER/models"
  # Les scénarios lisent des textes français : la langue de l'interface est fixée au français (fiche 0122), quelle que
  # soit la langue du Mac ; l'interface d'essai en garde la même copie (ui/src/entry.ts).
  printf '{"interface_language":"fr"}\n' > "$support/$IDENTIFIER/preferences.json"
  if [ -d "$support/com.malorean.notes/models/$MODEL" ]; then
    cp -cR "$support/com.malorean.notes/models/$MODEL" "$support/$IDENTIFIER/models/$MODEL" 2>/dev/null \
      || cp -R "$support/com.malorean.notes/models/$MODEL" "$support/$IDENTIFIER/models/$MODEL"
  fi
}

# Écran inutilisable : la fenêtre n'est plus vue, WebKit ralentit sa page (minuteries, images), les scénarios attendent
# sans fin et l'application n'écrit pas de rapport dans le délai (constaté le 09/12 : arrêtée muette au bout de 300 s).
# L'essai ne se joue donc que sur un écran allumé, sans économiseur, session déverrouillée ; caffeinate ne déverrouille
# pas l'écran. Chaque signal suffit seul : la clé CGSSessionScreenIsLocked manque sur le Mac même quand la fenêtre de
# connexion de macOS est au premier plan (constaté le 10/12 à 00:08, essai lancé puis bloqué sans le dire).
front_application() { lsappinfo info -only bundleid "$(lsappinfo front 2>/dev/null)" 2>/dev/null | sed -n 's/.*="\(.*\)"/\1/p'; }
display_asleep() {
  [ "$(osascript -l JavaScript -e 'ObjC.import("CoreGraphics"); $.CGDisplayIsAsleep($.CGMainDisplayID())' 2>/dev/null)" != 0 ]
}
# Rend la raison pour laquelle l'écran n'est pas utilisable, rien s'il l'est.
screen_unusable() {
  local front
  front=$(front_application)
  if ioreg -n Root -d1 -a 2>/dev/null | grep -A1 CGSSessionScreenIsLocked | grep -q '<true/>'; then
    echo "écran verrouillé"
  elif [ "$front" = com.apple.loginwindow ]; then
    echo "écran verrouillé (fenêtre de connexion de macOS au premier plan)"
  elif [ "$front" = com.apple.ScreenSaver.Engine ] || pgrep -x ScreenSaverEngine >/dev/null 2>&1; then
    echo "économiseur d'écran actif"
  elif display_asleep; then
    echo "écran éteint (veille de l'affichage, ou état de l'écran illisible)"
  fi
}
# Sortie 3 : l'écran n'est pas utilisable pour une vraie fenêtre (distincte de 2, pas de rapport).
unusable() { printf '✗ %s : la fenêtre cachée est ralentie par WebKit, l'\''essai ne peut pas aboutir ; le rejouer écran allumé et déverrouillé (ou ESSAI_ATTENTE_ECRAN=<secondes>)%s\n' "$1" "${2:-}" >&2; exit 3; }
# Avant le lancement : attend au plus ESSAI_ATTENTE_ECRAN secondes (0 par défaut) que l'écran redevienne utilisable.
wait_for_screen() {
  local reason waited=0
  reason=$(screen_unusable)
  [ -n "$reason" ] || return 0
  [ "$SCREEN_WAIT" -gt 0 ] || unusable "$reason"
  step "Attente de l'écran ($reason), ${SCREEN_WAIT} s au plus"
  while [ -n "$reason" ] && [ "$waited" -lt "$SCREEN_WAIT" ]; do
    sleep 1; waited=$((waited + 1))
    reason=$(screen_unusable)
  done
  [ -z "$reason" ] || unusable "$reason" " (après ${SCREEN_WAIT} s d'attente)"
}

# Attend le rapport, la fin du programme, le délai ou un écran devenu inutilisable (raison dans $screen_reason) ; tue le
# programme s'il tourne encore.
screen_reason=""
wait_for_report() {
  local pid=$1 report=$2 waited=0
  while [ ! -s "$report" ] && kill -0 "$pid" 2>/dev/null && [ "$waited" -lt "$DELAY" ]; do
    screen_reason=$(screen_unusable)
    [ -z "$screen_reason" ] || break
    sleep 1; waited=$((waited + 1))
  done
  [ -s "$report" ] || sleep 1
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
    sleep 2
    kill -9 "$pid" 2>/dev/null || true
  fi
  [ -s "$report" ] || { [ -n "$screen_reason" ] && return 5; [ "$waited" -ge "$DELAY" ] && return 3 || return 4; }
}

work=""
main() {
  if [ -n "${ESSAI_APPLICATION:-}" ]; then APPLICATION=$ESSAI_APPLICATION; else build_application; fi
  local report
  work=$(mktemp -d)
  trap 'rm -rf -- "$work"' EXIT
  report=$work/rapport.json
  prepare_workspaces "$work/espace"
  prepare_data
  mkdir -p "$KEEP"
  wait_for_screen
  step "Lancement : une fenêtre de l'application s'ouvre quelques secondes sur l'écran (délai maximal ${DELAY} s)"
  local started=$SECONDS pid code=0
  MALOREAN_ESSAI="$report" MALOREAN_ESSAI_ESPACE="$work/espace" MALOREAN_ESSAI_SCENARIOS="${ESSAI_SCENARIOS:-}" "$APPLICATION" >"$KEEP/application.log" 2>&1 &
  pid=$!
  wait_for_report "$pid" "$report" || code=$?
  printf "Durée de l'essai : %d s\n" $((SECONDS - started))
  # Le journal de l'essai (début et fin de chaque scénario, état de la page) est gardé même sans rapport : il dit où
  # l'essai en était.
  rm -f "$KEEP/journal-essai.txt"
  [ ! -f "$work/journal-essai.txt" ] || cp "$work/journal-essai.txt" "$KEEP/journal-essai.txt"
  if [ "$code" -eq 3 ]; then fail "délai de ${DELAY} s dépassé : l'application a été arrêtée sans rapport (journaux : $KEEP/application.log, $KEEP/journal-essai.txt)"; fi
  if [ "$code" -eq 5 ]; then unusable "$screen_reason" " (journaux : $KEEP/application.log, $KEEP/journal-essai.txt)"; fi
  if [ "$code" -eq 4 ]; then fail "l'application s'est arrêtée sans écrire de rapport (journal : $KEEP/application.log)"; fi
  cp "$report" "$KEEP/rapport.json"
  step "Rapport ($KEEP/rapport.json)"
  node scripts/essai-rapport.mjs "$KEEP/rapport.json"
}

main "$@"
