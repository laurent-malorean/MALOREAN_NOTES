#!/usr/bin/env bash
# Preuves de scripts/fabriquer-dmg.sh (fiche 0115), jouées avec une fausse application et un vrai `hdiutil` : le dmg
# monté contient l'application à l'identique (liens symboliques gardés), un raccourci vers /Applications et le
# LISEZ-MOI.txt du dépôt (scripts/dmg/LISEZ-MOI.txt), et rien d'autre ; le volume se nomme « MALOREAN Notes » ;
# un dmg déjà là est remplacé ; une application absente, un nom qui ne finit pas par .app, un dmg sans extension
# .dmg ou un dossier de sortie absent -> échec lisible, sans dmg laissé ; rien ne reste monté ni en dossier de
# préparation ; le texte du LISEZ-MOI est en français et donne les deux commandes de installer-sur-un-autre-mac.md.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
mnt=$work/montage
cleanup() { hdiutil detach "$mnt" -force >/dev/null 2>&1 || true; rm -rf -- "$work"; }
trap cleanup EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

# La fausse application : un programme, une ressource, un lien symbolique (comme dans un vrai .app).
app="$work/MALOREAN Notes.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
printf '#!/bin/sh\nexit 0\n' > "$app/Contents/MacOS/malorean-notes"
chmod +x "$app/Contents/MacOS/malorean-notes"
printf 'ressource\n' > "$app/Contents/Resources/ressource.txt"
ln -s ressource.txt "$app/Contents/Resources/lien"
printf '<plist/>\n' > "$app/Contents/Info.plist"

make() { scripts/fabriquer-dmg.sh "$@" 2>&1; }
expect_ko() {
  local raison=$1 out
  shift
  if out=$(make "$@"); then fail "$raison : devrait échouer"; fi
  printf '%s' "$out" | grep -q -- "$raison" || fail "raison attendue « $raison », reçu « $out »"
}

# 1. un dmg complet
dmg=$work/MALOREAN-Notes-1.2.3-aarch64.dmg
make "$app" "$dmg" >/dev/null || fail "fabrication du dmg"
[ -s "$dmg" ] || fail "le dmg n'existe pas"
mkdir -p "$mnt"
hdiutil attach "$dmg" -readonly -nobrowse -noverify -mountpoint "$mnt" >/dev/null || fail "le dmg ne se monte pas"
[ "$(ls -A "$mnt" | sort | tr '\n' '|')" = "Applications|LISEZ-MOI.txt|MALOREAN Notes.app|" ] \
  || fail "contenu inattendu : $(ls -A "$mnt" | tr '\n' '|')"
[ -L "$mnt/Applications" ] && [ "$(readlink "$mnt/Applications")" = /Applications ] || fail "le raccourci vers /Applications manque"
cmp -s scripts/dmg/LISEZ-MOI.txt "$mnt/LISEZ-MOI.txt" || fail "le LISEZ-MOI.txt n'est pas celui du dépôt"
[ -x "$mnt/MALOREAN Notes.app/Contents/MacOS/malorean-notes" ] || fail "le programme n'est plus exécutable"
cmp -s "$app/Contents/Resources/ressource.txt" "$mnt/MALOREAN Notes.app/Contents/Resources/ressource.txt" || fail "une ressource a changé"
[ -L "$mnt/MALOREAN Notes.app/Contents/Resources/lien" ] || fail "le lien symbolique de l'application n'est pas gardé"
[ "$(readlink "$mnt/MALOREAN Notes.app/Contents/Resources/lien")" = ressource.txt ] || fail "le lien symbolique a changé de cible"
diskutil info "$mnt" | grep -q "Volume Name: *MALOREAN Notes$" || fail "le volume ne se nomme pas « MALOREAN Notes »"
hdiutil detach "$mnt" >/dev/null || fail "le dmg ne se démonte pas"

# 2. un dmg déjà là est remplacé
printf 'ancien\n' > "$dmg"
make "$app" "$dmg" >/dev/null || fail "remplacement du dmg"
hdiutil attach "$dmg" -readonly -nobrowse -noverify -mountpoint "$mnt" >/dev/null || fail "le dmg remplacé ne se monte pas"
[ -f "$mnt/LISEZ-MOI.txt" ] || fail "le dmg remplacé est incomplet"
hdiutil detach "$mnt" >/dev/null

# 3. échecs lisibles, sans dmg laissé
expect_ko "application introuvable" "$work/Absente.app" "$work/a.dmg"
[ ! -e "$work/a.dmg" ] || fail "un dmg a été laissé"
mkdir -p "$work/Dossier"
expect_ko "n'est pas une application" "$work/Dossier" "$work/b.dmg"
expect_ko "doit finir par .dmg" "$app" "$work/c.zip"
expect_ko "dossier de sortie introuvable" "$app" "$work/nulle-part/d.dmg"
expect_ko "usage" "$app"

# 4. aucune trace : rien de monté, aucun dossier de préparation
hdiutil info | grep -q "$work" && fail "un volume reste monté"
[ -z "$(find "${TMPDIR:-/tmp}" -maxdepth 1 -name 'fabriquer-dmg.*' 2>/dev/null)" ] || fail "un dossier de préparation reste"

# 5. le texte : français, les deux commandes de doc/developpement/installer-sur-un-autre-mac.md, clic droit puis Ouvrir
texte=scripts/dmg/LISEZ-MOI.txt
grep -q 'xattr -cr "/Applications/MALOREAN Notes.app"' "$texte" || fail "le LISEZ-MOI ne donne pas xattr -cr"
grep -q 'codesign --force --deep --sign - "/Applications/MALOREAN Notes.app"' "$texte" || fail "le LISEZ-MOI ne donne pas codesign"
grep -q 'clic droit' "$texte" || fail "le LISEZ-MOI ne parle pas du clic droit"
grep -q '« Ouvrir »' "$texte" || fail "le LISEZ-MOI ne parle pas de « Ouvrir »"
grep -q 'aarch64' "$texte" && grep -q 'x86_64' "$texte" || fail "le LISEZ-MOI ne dit pas quel fichier choisir"
grep -q 'macOS 13' "$texte" || fail "le LISEZ-MOI ne dit pas le macOS minimum"
printf '✓ fabriquer-dmg : tous les cas passent\n'
