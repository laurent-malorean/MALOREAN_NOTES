#!/usr/bin/env bash
# RÉSUMÉ DE LA NUIT (doc/decisions/0059) : une ligne par groupe, en Markdown, pour l'étape « Summary » du travail.
#   mutation-resume.sh <dossier des artefacts> <matrice JSON>
# Chaque groupe a déposé <dossier>/mutation-<groupe>/bilan.json (artefact, scripts/mutation-groupe.sh). Sans bilan,
# le statut du groupe (statut.txt, même script) dit pourquoi, sans rien inventer :
#   - « en-cours » : la mutation a démarré et n'a jamais fini (étape coupée par GitHub à 150 minutes, machine perdue) ;
#   - « echec »    : l'outil ou le rejeu a échoué avant le bilan ;
#   - aucun statut : l'artefact manque (le groupe n'a pas démarré, souvent faute de machine macOS : il est alors relancé
#     seul par .github/workflows/mutation-relance.yml ; ou son artefact n'a pas été joint).
# Un groupe sans bilan n'est jamais compté réussi ni attrapé : il est listé à part et rend le résumé « incomplet ».
# Un groupe d'une machine sans rejeu des dépassements (bilan « rejeu » faux, macOS : fiche 0184) dit « sans rejeu ».
# Le taux d'attrapées est calculé sur les seuls groupes avec bilan : attrapées / (erreurs - non compilables).
# Termine par la dérive du projet (scripts/mesure-derive.sh --avertir, fiche 0168), avertissement seulement.
# Rend toujours 0 : le verdict est celui des travaux de groupe, ce script ne fait que rapporter.
set -uo pipefail
dir=${1:?dossier des artefacts}
matrice=${2:?matrice JSON}
printf '## Mutation par groupes\n\n'
tot=0 caught=0 missed=0 timeout=0 unviable=0 n=0 avec=0 coupes=0 echecs=0 absents=0
sans_resultat=()
for nom in $(jq -r '.include[].nom' <<< "$matrice"); do
  n=$((n + 1))
  d="$dir/mutation-$nom"
  f="$d/bilan.json"
  if [ ! -f "$f" ]; then
    sans_resultat+=("$nom")
    statut=$(cat "$d/statut.txt" 2>/dev/null || true)
    case "$statut" in
      en-cours)
        printf -- '- **%s** : COUPÉ PAR GITHUB (la mutation a démarré et n'"'"'a pas fini : aucun résultat, ni réussi ni attrapé)\n' "$nom"
        coupes=$((coupes + 1)) ;;
      echec)
        printf -- '- **%s** : ÉCHEC AVANT LA FIN (l'"'"'outil ou le rejeu a échoué : aucun résultat, ni réussi ni attrapé)\n' "$nom"
        echecs=$((echecs + 1)) ;;
      *)
        printf -- '- **%s** : SANS BILAN (aucun artefact reçu, le plus souvent aucune machine attribuée par GitHub ; relancé seul après une nuit programmée : aucun résultat, ni réussi ni attrapé)\n' "$nom"
        absents=$((absents + 1)) ;;
    esac
    continue
  fi
  avec=$((avec + 1))
  line=$(jq -r '"\(.total) erreurs, \(.caught) attrapées, \(.missed) survivantes, \(.timeout) dépassements (\(if .rejeu == false then "sans rejeu" else "\(.avant) avant rejeu" end)), \(.unviable) non compilables, \(.duree_s / 60 | floor) min \(.duree_s % 60) s"' "$f")
  mark=""
  [ "$(jq '.missed' "$f")" -eq 0 ] || mark=" : **SURVIVANT**"
  printf -- '- **%s** : %s%s\n' "$nom" "$line" "$mark"
  tot=$((tot + $(jq '.total' "$f"))); caught=$((caught + $(jq '.caught' "$f")))
  missed=$((missed + $(jq '.missed' "$f"))); timeout=$((timeout + $(jq '.timeout' "$f")))
  unviable=$((unviable + $(jq '.unviable' "$f")))
done
compilables=$((tot - unviable))
if [ "$compilables" -gt 0 ]; then
  taux="$caught sur $compilables (erreurs moins non compilables, groupes avec bilan seulement) = $(awk -v c="$caught" -v d="$compilables" 'BEGIN { printf "%.1f", c * 100 / d }' | tr . ,) %"
else
  taux="sans objet (0 erreur compilable)"
fi
printf '\n**Total** : %s groupes\n' "$n"
printf -- '- groupes avec bilan : %s ; coupés par GitHub : %s ; en échec avant la fin : %s ; sans bilan : %s\n' "$avec" "$coupes" "$echecs" "$absents"
printf -- '- erreurs au total : %s ; attrapées : %s ; survivantes : %s ; non compilables : %s ; dépassements persistants : %s\n' \
  "$tot" "$caught" "$missed" "$unviable" "$timeout"
printf -- '- taux d'"'"'attrapées : %s\n' "$taux"
if [ "${#sans_resultat[@]}" -gt 0 ]; then
  printf -- '- sans résultat, ni réussis ni attrapés : %s\n' "$(IFS=,; echo "${sans_resultat[*]}" | sed 's/,/, /g')"
  printf '\n**Incomplet** : %s groupe(s) sans résultat ; les nombres ci-dessus ne couvrent que les groupes avec bilan.\n' "${#sans_resultat[@]}"
fi
# Dérive du projet (fiche 0168) : un avertissement par indicateur en hausse de plus de 15 % par rapport à la référence, jamais un échec.
printf '\n## Dérive du projet\n\n'
"$(dirname "$0")/mesure-derive.sh" --avertir | sed 's/^/- /' || true
