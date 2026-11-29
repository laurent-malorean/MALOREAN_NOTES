#!/usr/bin/env bash
# DMG FABRIQUÉ À LA MAIN (fiche 0115) : compose le .dmg d'une version de l'application avec `hdiutil`, sans l'outil
# de Tauri. Le disque contient l'application (copiée à l'identique, liens symboliques gardés), un raccourci vers
# /Applications et le LISEZ-MOI.txt du dépôt (scripts/dmg/LISEZ-MOI.txt : premier lancement par clic droit puis
# « Ouvrir », et les commandes de doc/developpement/installer-sur-un-autre-mac.md). Aucune présentation du disque
# (pas de fond ni de place des icônes) : elle demanderait Finder et une session graphique, absente sur GitHub.
#
#   scripts/fabriquer-dmg.sh <MALOREAN Notes.app> <MALOREAN-Notes-X.Y.Z-aarch64.dmg>
#
# Un .dmg déjà là est remplacé. Sortie : 0 le .dmg est fait ; 1 échec, avec la raison lisible et sans .dmg laissé.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
readonly VOLUME="MALOREAN Notes"
readonly README="$ROOT/scripts/dmg/LISEZ-MOI.txt"

fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
[ $# -eq 2 ] || fail "usage : $0 <application.app> <fichier.dmg>"
app=$1
dmg=$2

[ -d "$app" ] || fail "application introuvable : $app"
case $app in *.app | *.app/) ;; *) fail "$app n'est pas une application (nom en .app)" ;; esac
case $dmg in *.dmg) ;; *) fail "le fichier de sortie doit finir par .dmg : $dmg" ;; esac
[ -d "$(dirname "$dmg")" ] || fail "dossier de sortie introuvable : $(dirname "$dmg")"
[ -f "$README" ] || fail "LISEZ-MOI introuvable : $README"

stage=$(mktemp -d "${TMPDIR:-/tmp}/fabriquer-dmg.XXXXXX")
partial=$dmg.en-cours.dmg
trap 'rm -rf -- "$stage"; rm -f -- "$partial"' EXIT

# ditto garde les liens symboliques, les droits et les attributs de l'application.
ditto "$app" "$stage/$(basename "${app%/}")"
ln -s /Applications "$stage/Applications"
cp "$README" "$stage/LISEZ-MOI.txt"

rm -f -- "$partial"
hdiutil create -quiet -volname "$VOLUME" -srcfolder "$stage" -fs HFS+ -format UDZO -ov "$partial" \
  || fail "hdiutil n'a pas pu créer le dmg"
mv -f -- "$partial" "$dmg"
printf '✓ %s\n' "$dmg"
