#!/usr/bin/env bash
# Preuves du script de l'essai de l'application réelle (scripts/essai-application.sh) avec une FAUSSE application
# (un petit programme shell qui vérifie son environnement et écrit un rapport), dans un faux dossier personnel :
# la construction n'a pas lieu et rien de réel n'est touché. Le dernier contrôle construit l'interface deux fois (avec et sans code d'essai).
#   rapport réussi -> sortie 0 ; échoué -> 1 avec la raison lisible ; aucun rapport, rapport illisible, programme
#   bloqué (tué au délai, son journal de l'essai gardé) -> 2 ; écran inutilisable (verrouillé, éteint, économiseur ; avant ou pendant) -> 3 ; espaces de travail préparés (image, deux PDF, carte mentale copiée à l'identique, 400 notes) ;
#   préférences et notes de l'utilisateur intactes ; langue de l'interface de l'essai fixée au français ; modèle de sens cloné ; la barrière n'appelle pas l'essai.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

export HOME=$work/home
SUPPORT="$HOME/Library/Application Support"
mkdir -p "$SUPPORT/com.malorean.notes/models/e5-small"
echo '{"espaces":["ceux de l utilisateur"]}' > "$SUPPORT/com.malorean.notes/preferences.json"
echo poids > "$SUPPORT/com.malorean.notes/models/e5-small/model.bin"
export ESSAI_DELAI=4
export ESSAI_SORTIE=$work/sortie-essai

good_report='{"version":1,"durationMs":1234,"window":{"width":1100,"height":720,"engine":"WebKit"},"notCovered":["Les boîtes de dialogue natives de macOS"],"passed":1,"failed":0,"scenarios":[{"name":"Canvas : exemple","status":"réussi","durationMs":12,"checks":[{"name":"la carte existe","ok":true,"detail":"1 carte"}],"measures":{"largeur":240},"notes":[],"error":null}]}'
bad_report='{"version":1,"durationMs":99,"window":{"width":1100,"height":720,"engine":"WebKit"},"notCovered":["Les boîtes de dialogue natives de macOS"],"passed":0,"failed":1,"scenarios":[{"name":"Canvas : image","status":"échoué","durationMs":5,"checks":[{"name":"l image est affichée","ok":false,"detail":"naturalWidth = 0"}],"measures":{},"notes":["modèle absent"],"error":"la carte n existe pas"}]}'

# Fausse application : contrôle l'espace préparé et l'environnement, puis écrit le rapport donné par FAKE_REPORT.
fake=$work/fausse-application
cat > "$fake" <<'APP'
#!/usr/bin/env bash
set -e
[ -n "$MALOREAN_ESSAI" ] && [ -n "$MALOREAN_ESSAI_ESPACE" ] || exit 7
cmp -s "$MALOREAN_ESSAI_ESPACE/notes/Fixtures/image.png" "$FAKE_FIXTURES/image.png" || exit 8
cmp -s "$MALOREAN_ESSAI_ESPACE/notes/Fixtures/lecteur.pdf" "$FAKE_FIXTURES/lecteur.pdf" || exit 14
cmp -s "$MALOREAN_ESSAI_ESPACE/notes/Fixtures/lecteur-protege.pdf" "$FAKE_FIXTURES/lecteur-protege.pdf" || exit 15
cmp -s "$MALOREAN_ESSAI_ESPACE/notes/toto.md" "$FAKE_FIXTURES/toto.md" || exit 9
[ "$(ls "$MALOREAN_ESSAI_ESPACE/recherche" | wc -l | tr -d ' ')" = 400 ] || exit 10
grep -q 'richesse' "$MALOREAN_ESSAI_ESPACE/recherche/richesse-400.md" || exit 11
[ -f "$HOME/Library/Application Support/com.malorean.notes.essai/models/e5-small/model.bin" ] || exit 12
grep -q '"interface_language":"fr"' "$HOME/Library/Application Support/com.malorean.notes.essai/preferences.json" || exit 13
case "$FAKE" in
  report) printf '%s' "$FAKE_REPORT" > "$MALOREAN_ESSAI" ;;
  nothing) exit 0 ;;
  hang) printf '    1.0 s  début  Lecteur de PDF\n' > "$(dirname "$MALOREAN_ESSAI")/journal-essai.txt"; sleep 60 ;;
  lock) : > "$LOCK"; sleep 60 ;;
  front) echo com.apple.loginwindow > "$FRONT"; sleep 60 ;;
esac
APP
chmod +x "$fake"
export ESSAI_APPLICATION=$fake FAKE_FIXTURES=$ROOT/ui/test-support/essai
# Faux signaux de l'écran (jamais le vrai état du Mac, verrouillé ou non pendant une CI), chacun tenu par un fichier :
# $LOCK -> clé CGSSessionScreenIsLocked à vrai (absente sinon, comme sur le Mac mesuré le 10/12) ; $FRONT -> application
# au premier plan (celle de l'essai sinon) ; $ASLEEP -> écran éteint ; $SAVER -> économiseur d'écran lancé.
export LOCK=$work/ecran-verrouille FRONT=$work/premier-plan ASLEEP=$work/ecran-eteint SAVER=$work/economiseur
mkdir -p "$work/bin"
cat > "$work/bin/ioreg" <<'IOREG'
#!/usr/bin/env bash
printf '<key>kCGSSessionOnConsoleKey</key>\n<true/>\n'
if [ -e "$LOCK" ]; then printf '<key>CGSSessionScreenIsLocked</key>\n<true/>\n'; fi
IOREG
cat > "$work/bin/lsappinfo" <<'LSAPPINFO'
#!/usr/bin/env bash
case "$1" in
  front) printf 'ASN:0x0-0x1001:\n' ;;
  info) printf '"CFBundleIdentifier"="%s"\n' "$(cat "$FRONT" 2>/dev/null || echo com.malorean.notes.essai)" ;;
esac
LSAPPINFO
cat > "$work/bin/osascript" <<'OSASCRIPT'
#!/usr/bin/env bash
if [ -e "$ASLEEP" ]; then echo 1; else echo 0; fi
OSASCRIPT
cat > "$work/bin/pgrep" <<'PGREP'
#!/usr/bin/env bash
if [ "$*" = "-x ScreenSaverEngine" ]; then [ -e "$SAVER" ]; else exec /usr/bin/pgrep "$@"; fi
PGREP
chmod +x "$work/bin/ioreg" "$work/bin/lsappinfo" "$work/bin/osascript" "$work/bin/pgrep"
export PATH=$work/bin:$PATH

run() { FAKE=$1 FAKE_REPORT=${2:-} scripts/essai-application.sh >"$work/sortie.txt" 2>&1; }
expect_exit() {
  local expected=$1 label=$2 got=0
  shift 2
  run "$@" || got=$?
  [ "$got" -eq "$expected" ] || { cat "$work/sortie.txt"; fail "$label : sortie $got au lieu de $expected"; }
}
expect_output() { grep -q -- "$1" "$work/sortie.txt" || { cat "$work/sortie.txt"; fail "$2 : « $1 » absent de la sortie"; }; }

# 1. rapport réussi
expect_exit 0 "rapport réussi" report "$good_report"
expect_output "1 réussi(s), 0 échoué(s)" "rapport réussi"
expect_output "✓ la carte existe : 1 carte" "rapport réussi"
expect_output "boîtes de dialogue natives" "rapport réussi : ce qui n'est pas couvert"
expect_output "quelques secondes" "avertissement de la fenêtre"

# 2. rapport échoué : la raison est lisible
expect_exit 1 "rapport échoué" report "$bad_report"
expect_output "✗ Canvas : image : échoué" "rapport échoué"
expect_output "✗ l image est affichée : naturalWidth = 0" "rapport échoué"
expect_output "erreur : la carte n existe pas" "rapport échoué"
expect_output "note : modèle absent" "rapport échoué"

# 3. pas de rapport : programme qui s'arrête, rapport illisible, version inconnue, programme bloqué
expect_exit 2 "aucun rapport" nothing
expect_output "sans écrire de rapport" "aucun rapport"
expect_exit 2 "rapport illisible" report "pas du json"
expect_output "Rapport inutilisable" "rapport illisible"
expect_exit 2 "autre version" report '{"version":99,"scenarios":[]}'
expect_output "format inconnu" "autre version"
before=$SECONDS
expect_exit 2 "programme bloqué" hang
expect_output "délai de 4 s dépassé" "programme bloqué"
[ $((SECONDS - before)) -lt 30 ] || fail "programme bloqué : le délai n'a pas été tenu"
grep -q "début  Lecteur de PDF" "$ESSAI_SORTIE/journal-essai.txt" || fail "programme bloqué : le journal de l'essai n'est pas gardé"
expect_output "journal-essai.txt" "programme bloqué : le message dit où lire le journal de l'essai"
sleep 1
! pgrep -f "$work/fausse-application" >/dev/null || fail "programme bloqué : il tourne encore"

# 3 bis. écran inutilisable (sortie 3, distincte de « pas de rapport ») : l'essai ne commence pas ; devenu inutilisable
# en route, il s'arrête aussitôt et dit pourquoi. Chaque signal suffit seul, la clé de verrouillage absente comprise.
refused_at_launch() {
  expect_exit 3 "$1 au lancement" report "$good_report"
  expect_output "$2" "$1 au lancement"
  ! grep -q "Lancement" "$work/sortie.txt" || fail "$1 au lancement : l'application a été lancée"
}
: > "$LOCK"; refused_at_launch "clé de verrouillage" "écran verrouillé"; rm -f "$LOCK"
echo com.apple.loginwindow > "$FRONT"; refused_at_launch "fenêtre de connexion au premier plan" "écran verrouillé (fenêtre de connexion de macOS au premier plan)"; rm -f "$FRONT"
: > "$ASLEEP"; refused_at_launch "écran éteint" "écran éteint"; rm -f "$ASLEEP"
: > "$SAVER"; refused_at_launch "économiseur lancé" "économiseur d'écran actif"; rm -f "$SAVER"
echo com.apple.ScreenSaver.Engine > "$FRONT"; refused_at_launch "économiseur au premier plan" "économiseur d'écran actif"; rm -f "$FRONT"
for mode in lock front; do
  expect_exit 3 "écran verrouillé en route ($mode)" "$mode"
  expect_output "écran verrouillé" "écran verrouillé en route ($mode)"
  ! grep -q "délai de" "$work/sortie.txt" || fail "écran verrouillé en route ($mode) : l'arrêt a attendu le délai"
  rm -f "$LOCK" "$FRONT"
  sleep 1
  ! pgrep -f "$work/fausse-application" >/dev/null || fail "écran verrouillé en route ($mode) : l'application tourne encore"
done
# Attente de l'écran (ESSAI_ATTENTE_ECRAN) : déverrouillé pendant l'attente, l'essai se joue ; resté verrouillé, refus
# au bout de l'attente, qui le dit.
: > "$LOCK"
(sleep 2; rm -f "$LOCK") &
ESSAI_ATTENTE_ECRAN=20 expect_exit 0 "écran déverrouillé pendant l'attente" report "$good_report"
expect_output "Attente de l'écran" "écran déverrouillé pendant l'attente"
wait
: > "$LOCK"
before=$SECONDS
ESSAI_ATTENTE_ECRAN=2 expect_exit 3 "écran resté verrouillé pendant l'attente" report "$good_report"
expect_output "écran verrouillé" "écran resté verrouillé pendant l'attente"
expect_output "après 2 s d'attente" "écran resté verrouillé pendant l'attente"
[ $((SECONDS - before)) -lt 20 ] || fail "écran resté verrouillé : l'attente n'a pas été tenue"
rm -f "$LOCK"

# 4. rien de l'utilisateur touché ; son modèle cloné pour l'essai
grep -q "ceux de l utilisateur" "$SUPPORT/com.malorean.notes/preferences.json" || fail "les préférences de l'utilisateur ont changé"
[ "$(cat "$SUPPORT/com.malorean.notes/models/e5-small/model.bin")" = poids ] || fail "le modèle de l'utilisateur a changé"
[ -d "$SUPPORT/com.malorean.notes.essai" ] || fail "le dossier de données de l'essai manque"
! grep -q "data_fake" scripts/essai-application.sh || fail "le script ne doit jamais citer data_fake"

# 5. à la demande seulement : ni la barrière ni la fin de fonction ne le lancent
! grep -v "^#" scripts/ci.sh | grep -q "scripts/essai-application\.sh" || fail "scripts/ci.sh ne doit pas lancer l'essai de l'application"
# 6. l'interface construite normalement ne contient ni code ni commande d'essai ; celle d'essai les contient
(cd ui && npx --no-install vite build --outDir "$work/dist-normal" --emptyOutDir >/dev/null 2>&1) || fail "construction normale de l'interface"
! grep -rqE "essai_(settings|write_report|quit)" "$work/dist-normal" || fail "l'interface normale contient du code d'essai"
(cd ui && MALOREAN_ESSAI_BUILD=1 npx --no-install vite build --outDir "$work/dist-essai" --emptyOutDir >/dev/null 2>&1) || fail "construction d'essai de l'interface"
grep -rqE "essai_settings" "$work/dist-essai" || fail "l'interface d'essai ne contient pas le code d'essai"
printf "✓ essai de l'application réelle : preuves du script réussies\n"
