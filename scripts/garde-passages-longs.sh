#!/usr/bin/env bash
# GARDE DES PASSAGES LONGS : crochet « avant chaque commande » de Claude Code (.claude/settings.json, PreToolUse sur Bash).
# Sur la branche main, où se font les corrections, refuse à l'agent les passages longs de la CI : une correction se
# vérifie par ce qui échouait, puis par la barrière (`./scripts/ci.sh`). Dans le dossier de travail d'une fonction (une
# autre branche), tout reste permis. L'utilisateur n'est jamais concerné : son terminal ne passe pas par ce crochet.
# Lit sur l'entrée le JSON de Claude Code (.tool_input.command, .cwd) ; un refus est un JSON sur la sortie ; rend toujours 0.
# Seule une commande lancée compte : `grep -- --fonction scripts/ci.sh` ou un message qui la cite passent.
set -uo pipefail
input=$(cat)
command=$(jq -r '.tool_input.command // ""' <<< "$input" 2>/dev/null) || exit 0
folder=$(jq -r '.cwd // "."' <<< "$input" 2>/dev/null) || exit 0

# Le début d'une commande : début de ligne ou après ; & | ( {, puis variables, `bash`, `time`, `nohup`, `then`, `do`.
readonly START='(^|[;&|({])[[:space:]]*((then|do|else|time|nohup|exec|env|bash|sh|[A-Za-z_]+=[^[:space:]]*)[[:space:]]+)*'
readonly LONG_CI='([^[:space:];&|"]*/)?ci\.sh[[:space:]]([^;&|]*[[:space:]])?--(fonction|livraison|complet|tout-le-code|branche|echantillon|mutation-interface)([^a-z-]|$)'
readonly GROUP='([^[:space:];&|"]*/)?mutation-groupe\.sh([[:space:]]|$)'
long=$(grep -n -m1 -E "$START($LONG_CI|$GROUP)" <<< "$command") || exit 0

# Le dossier où la commande se joue : le dernier `cd` écrit avant elle, sinon le dossier courant.
before=$(head -n "${long%%:*}" <<< "$command" | sed -E 's/(ci|mutation-groupe)\.sh.*//')
moved=$(grep -oE '(^|[;&|({])[[:space:]]*cd[[:space:]]+[^;&|]+' <<< "$before" | tail -1 \
  | sed -E "s/^[;&|({]?[[:space:]]*cd[[:space:]]+//; s/[[:space:]]+$//; s/^[\"']//; s/[\"']$//")
case "$moved" in
  "") ;;
  /*) folder=$moved ;;
  *) folder=$folder/$moved ;;
esac
# Lancé par son chemin (`worktrees/x/scripts/ci.sh`), le script se place lui-même dans son dépôt.
script=$(grep -oE '[^[:space:];&|"({]*(ci|mutation-groupe)\.sh' <<< "${long#*:}" | tail -1)
case "$script" in
  /*) folder=$(dirname "$script") ;;
  */*) folder=$folder/$(dirname "$script") ;;
esac
[ "$(git -C "$folder" branch --show-current 2>/dev/null)" = main ] || exit 0

jq -n --arg reason "Passage long refusé sur main. Une correction se vérifie par ce qui échouait (test, mutation ou photo, ciblés), puis par ./scripts/ci.sh, rien de plus. Un passage long se joue dans worktrees/<fonction>, à la fin d'une nouvelle fonction. Si l'utilisateur l'a demandé, lui donner la commande à lancer dans son terminal ; ne pas contourner ce refus." \
  '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $reason}}'
