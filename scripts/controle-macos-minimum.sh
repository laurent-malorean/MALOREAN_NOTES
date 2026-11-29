#!/usr/bin/env bash
# CONTRÔLE DE LA CONSTRUCTION (fiche 0115) : lit le macOS minimum (champ `minos` de `vtool -show-build`) et
# l'architecture (`lipo -archs`) du programme de l'application et de ses deux assistants Swift, et échoue si l'un
# demande un macOS plus récent que 13.0 ou n'est pas construit pour la bonne architecture (une seule : un
# programme universel est refusé). Il attrape une API ou une dépendance qui relèverait le minimum sans qu'on le
# voie. Joué après la construction par .github/workflows/application.yml et par scripts/essai-application.sh.
#
#   scripts/controle-macos-minimum.sh <aarch64|x86_64> <MALOREAN Notes.app | dossier Contents/MacOS>
#
# Sortie : 0 tout est conforme ; 1 un défaut au moins (tous sont dits, un par ligne, précédés de ✗) ; 2 emploi faux.
set -euo pipefail

readonly MINIMUM=13.0
readonly PROGRAMS=(malorean-notes malorean-writing malorean-voice)

usage() { printf 'usage : %s <aarch64|x86_64> <application.app | dossier Contents/MacOS>\n' "$0" >&2; exit 2; }
[ $# -eq 2 ] || usage

case $1 in
  aarch64) expected=arm64 ;;
  x86_64) expected=x86_64 ;;
  *) printf '✗ architecture « %s » inconnue (aarch64 ou x86_64)\n' "$1" >&2; exit 2 ;;
esac

folder=$2
[ -d "$folder/Contents/MacOS" ] && folder=$folder/Contents/MacOS
[ -d "$folder" ] || { printf '✗ introuvable : %s\n' "$2" >&2; exit 1; }

problems=0
problem() { printf '✗ %s\n' "$1" >&2; problems=$((problems + 1)); }

# Le plus récent des macOS minimum du programme (un par tranche d'architecture), sur la sortie.
newest_required() { vtool -show-build "$1" 2>/dev/null | awk '$1 == "minos" { print $2 }' | sort -V | tail -n 1; }

for name in "${PROGRAMS[@]}"; do
  program=$folder/$name
  if [ ! -f "$program" ]; then problem "$name : absent de $folder"; continue; fi
  minimum=$(newest_required "$program" || true)
  archs=$(lipo -archs "$program" 2>/dev/null || true)
  if [ -z "$minimum" ] || [ -z "$archs" ]; then problem "$name : pas un programme macOS"; continue; fi
  if [ "$(printf '%s\n%s\n' "$minimum" "$MINIMUM" | sort -V | tail -n 1)" != "$MINIMUM" ]; then
    problem "$name : macOS minimum $minimum, plus haut que $MINIMUM"
  fi
  if [ "$archs" != "$expected" ]; then problem "$name : architecture $archs, attendue $expected"; fi
done

[ "$problems" -eq 0 ] || exit 1
printf '✓ macOS minimum %s au plus et architecture %s : %s\n' "$MINIMUM" "$expected" "${PROGRAMS[*]}"
