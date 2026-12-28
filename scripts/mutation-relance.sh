#!/usr/bin/env bash
# RELANCE DES GROUPES SANS MACHINE (fiche 0059, complément du 28/12) : la nuit, GitHub n'attribue pas toujours de
# machine macOS (« The job was not acquired by Runner of type hosted even after multiple attempts ») ; le groupe est
# alors annulé sans avoir tourné, sans verdict, et la nuit échoue pour une raison qui n'est pas le code.
#   mutation-relance.sh groupes <travaux JSON>
# Lit la liste des travaux d'une exécution (réponse de l'API GitHub « jobs », pages réunies ou non) et écrit, un par
# ligne, le nom de chaque groupe annulé sans machine (conclusion « cancelled », aucun nom de machine). Les travaux
# « matrice » et « resume » ne sont jamais relancés : ce ne sont pas des groupes. Un groupe qui a tourné (survivant,
# coupé, annulé en cours) n'est jamais relancé : son résultat est le vrai.
set -euo pipefail
case "${1:-}" in
  groupes)
    travaux=${2:?travaux JSON}
    jq -r -s '[.[] | .jobs[]?]
      | map(select(.conclusion == "cancelled" and ((.runner_name // "") == "") and (.name | IN("matrice", "resume") | not)))
      | .[].name' "$travaux" | sort -u
    ;;
  *)
    printf 'usage : %s groupes <travaux JSON>\n' "$0" >&2
    exit 2
    ;;
esac
