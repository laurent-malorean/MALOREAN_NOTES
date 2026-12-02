#!/usr/bin/env bash
# Banc de mesure de performance (à la demande, jamais dans la barrière de commit ni dans --fonction ;
# doc/decisions/0155, doc/developpement/performance.md). Génère des espaces de travail synthétiques
# (1 000 et 10 000 notes par défaut, graine fixe), les ouvre avec les vrais adaptateurs et mesure :
# ouverture, listes, ouverture et enregistrement d'une note, liens entrants, recherche par les mots et
# par le sens, indexation (initiale, incrémentale, reconstruction). Froid et chaud séparés ; médiane,
# 95e centile, maximum.
#
#   scripts/mesure-performance.sh [options du script] [-- options du banc]
#
# Options du script :
#   --attendre-calme      attend que la charge de la machine (moyenne sur une minute) passe sous 0,7 par cœur
#                         (30 minutes au plus, MESURE_ATTENTE_MAX en minutes) avant de mesurer
#   --sans-reference      ne compare pas à doc/developpement/performance-reference.json
# Options du banc (voir `--aide` du banc) : --tailles 1000,10000 --passes 10 --passes-longues 3
#   --sens-complet --ecrire-reference FICHIER --rapport FICHIER --garder --dossier DOSSIER --support DOSSIER.
#
# Les espaces générés vont dans ${MESURE_DOSSIER:-$TMPDIR/malorean-mesure-performance.noindex} (hors du dépôt, jamais
# versionné ; le suffixe .noindex écarte Spotlight, qui sinon indexerait les fichiers générés et fausserait
# les mesures) et sont effacés à la fin. Le rapport Markdown y est écrit aussi, avec le commit, la machine, le
# système, les versions des outils et la charge. Aucune donnée de l'utilisateur n'est lue ni écrite ; le modèle
# de sens n'est que lu. Aucun seuil ne refuse quoi que ce soit : au plus des AVERTISSEMENTS (la comparaison à la
# référence est un repère, pas un contrôle : le bruit d'une machine partagée donnerait de faux rouges).
# Le profil est toujours `release` : on mesure, on n'estime pas, et jamais en `debug`.
set -euo pipefail
cd "$(dirname "$0")/.."

readonly REFERENCE=doc/developpement/performance-reference.json
wait_for_calm=0
use_reference=1
while [ "$#" -gt 0 ]; do
  case "$1" in
    --attendre-calme) wait_for_calm=1; shift ;;
    --sans-reference) use_reference=0; shift ;;
    --) shift; break ;;
    *) break ;;
  esac
done

# La charge de la machine (moyenne sur une minute) : « { 1,23 2,34 3,45 } » ou « { 1.23 2.34 3.45 } ».
load_now() { sysctl -n vm.loadavg | awk '{ gsub(",", ".", $2); print $2 }'; }

if [ "$wait_for_calm" -eq 1 ]; then
  cores=$(sysctl -n hw.ncpu)
  limit=$(awk -v c="$cores" 'BEGIN { printf "%.1f", c * 0.7 }')
  deadline=$((SECONDS + ${MESURE_ATTENTE_MAX:-30} * 60))
  while [ "$(awk -v l="$(load_now)" -v m="$limit" 'BEGIN { print (l > m) }')" -eq 1 ]; do
    if [ "$SECONDS" -ge "$deadline" ]; then
      printf 'AVERTISSEMENT : la machine reste chargée (%s, limite %s) : les mesures seront probablement polluées\n' "$(load_now)" "$limit" >&2
      break
    fi
    printf 'machine chargée (%s, limite %s) : attente…\n' "$(load_now)" "$limit"
    sleep 20
  done
fi

printf 'charge de la machine au départ : %s (moyenne sur une minute)\n' "$(load_now)"
cargo build --release -p infrastructure --example mesure_performance
target_dir=${CARGO_TARGET_DIR:-target}
args=(--dossier "${MESURE_DOSSIER:-${TMPDIR:-/tmp}/malorean-mesure-performance.noindex}")
if [ "$use_reference" -eq 1 ] && [ -f "$REFERENCE" ]; then
  args+=(--reference "$REFERENCE")
fi
"$target_dir/release/examples/mesure_performance" "${args[@]}" "$@"
printf 'charge de la machine à la fin : %s\n' "$(load_now)"
