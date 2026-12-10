#!/usr/bin/env bash
# Preuves du travail GitHub « compilation depuis zéro » (.github/workflows/compilation-depuis-zero.yml, fiche 0180) :
#   1. le fichier est du YAML lisible (PyYAML, sinon Ruby ; sans l'un ni l'autre, la forme n'est pas contrôlée et le
#      script le dit, comme scripts/test-ci-mutation-groupes.sh) ;
#   2. une fois par semaine, jamais entre 02:00 et 04:59 UTC (la mutation de nuit part à 02:17), et à la demande ;
#   3. une machine macOS, lecture seule du dépôt, aucun secret, aucun cache (l'installation est celle d'un clone neuf) ;
#   4. les commandes d'installation sont celles de doc/developpement/demarrer-depuis-zero.md, mot pour mot ;
#   5. la fin de fonction complète (`./scripts/ci.sh --fonction`), sa sortie hors du dépôt (sinon le code « change pendant
#      la CI »), un résumé écrit même en cas d'échec ;
#   6. un relevé de la machine toutes les 5 s pendant la fin de fonction (charge, mémoire libre, échange, processus les
#      plus gourmands), hors du dépôt et joint aux rapports : un navigateur figé sur GitHub (10/12, fiche 0180) ne
#      s'explique pas sans lui.
set -euo pipefail
cd "$(dirname "$0")/.."
readonly WF=.github/workflows/compilation-depuis-zero.yml
readonly DOC=doc/developpement/demarrer-depuis-zero.md
fail() { printf '✗ compilation depuis zéro : %s\n' "$1" >&2; exit 1; }
[ -f "$WF" ] || fail "$WF manque"

# 1. YAML lisible, converti en JSON pour jq. En YAML 1.1, la clé `on` se lit « true » : on la renomme.
if python3 -c 'import yaml' 2>/dev/null; then
  json=$(python3 -c 'import json, sys, yaml; d = yaml.safe_load(open(sys.argv[1])); d["on"] = d.pop(True, d.get("on")); print(json.dumps(d))' "$WF") \
    || fail "YAML illisible"
elif command -v ruby >/dev/null 2>&1; then
  json=$(ruby -ryaml -rjson -e 'd = YAML.load_file(ARGV[0]); d["on"] = d.delete(true) || d["on"]; puts JSON.generate(d)' "$WF") \
    || fail "YAML illisible"
else
  printf '(ni PyYAML ni Ruby : forme du travail non contrôlée)\n'
  exit 0
fi
q() { jq -r "$1" <<< "$json"; }

# 2. planning
[ "$(q '.on.schedule | length')" = 1 ] || fail "un seul planning attendu"
read -r minute hour dom month dow <<< "$(q '.on.schedule[0].cron')"
[ "$dom" = '*' ] && [ "$month" = '*' ] && [[ "$dow" =~ ^[0-6]$ ]] || fail "le planning doit être hebdomadaire (un seul jour de la semaine)"
[[ "$minute" =~ ^[0-9]+$ ]] && [[ "$hour" =~ ^[0-9]+$ ]] || fail "heure du planning illisible"
[ "$hour" -lt 2 ] || [ "$hour" -gt 4 ] || fail "le planning tombe pendant la mutation de nuit (02:17 UTC)"
[ "$(q '.on | has("workflow_dispatch")')" = true ] || fail "le travail doit se lancer à la demande (workflow_dispatch)"

# 3. machine, droits, secrets, cache
[ "$(q '.jobs | length')" = 1 ] || fail "un seul travail attendu"
[[ "$(q '.jobs[].["runs-on"]')" == macos-* ]] || fail "le travail doit tourner sur macOS"
[ "$(q '.permissions.contents')" = read ] && [ "$(q '.permissions | length')" = 1 ] || fail "droits : lecture seule du dépôt"
! grep -q 'secrets\.' "$WF" || fail "aucun secret dans ce travail"
! grep -q 'actions/cache' "$WF" || fail "aucun cache : l'installation doit être celle d'un clone neuf"
[ "$(q '[.jobs[].steps[] | select(.uses != null and (.uses | startswith("actions/checkout"))) | .with["persist-credentials"]] | .[0]')" = false ] \
  || fail "le clone ne garde pas le jeton de GitHub (persist-credentials: false)"

# 4. installation : celle de la page « Démarrer depuis zéro », mot pour mot
runs=$(q '[.jobs[].steps[].run // empty] | join("\n")')
for command in 'rustup component add rustfmt clippy llvm-tools-preview' 'cargo install cargo-llvm-cov cargo-deny --locked' \
  'npm ci' 'npx playwright install webkit'; do
  grep -qF -- "$command" <<< "$runs" || fail "installation : « $command » manque au travail"
  grep -qF -- "$command" "$DOC" || fail "installation : « $command » manque à $DOC"
done
[ "$(q '[.jobs[].steps[] | select(.uses != null and (.uses | startswith("actions/setup-node"))) | .with["node-version"]] | .[0]')" = 22 ] \
  || fail "Node 22, comme le dit $DOC"
grep -q 'Node 22' "$DOC" || fail "$DOC doit dire Node 22"

# 5. fin de fonction, sortie hors du dépôt, résumé toujours écrit
grep -qE '^\./scripts/ci\.sh --fonction 2>&1 \| tee "\$RUNNER_TEMP/' <<< "$runs" || fail "la fin de fonction complète, sortie dans \$RUNNER_TEMP"
grep -q 'set -o pipefail' <<< "$runs" || fail "un échec de la CI doit faire échouer l'étape malgré tee (pipefail)"
[ "$(q '[.jobs[].steps[] | select(.name == "Summary") | .if] | .[0]')" = 'always()' ] || fail "le résumé s'écrit même en cas d'échec"
grep -q 'GITHUB_STEP_SUMMARY' "$WF" || fail "le résumé va dans GITHUB_STEP_SUMMARY"

# 6. relevé de la machine pendant la fin de fonction, joint aux rapports
grep -qF '"$RUNNER_TEMP/machine.log"' <<< "$runs" || fail "relevé de la machine : écrit dans \$RUNNER_TEMP/machine.log pendant la fin de fonction"
for mesure in 'vm.loadavg' 'memory_pressure -Q' 'vm.swapusage' 'ps -Arco'; do
  grep -qF -- "$mesure" <<< "$runs" || fail "relevé de la machine : « $mesure » manque"
done
grep -qE 'sleep 5' <<< "$runs" || fail "relevé de la machine : toutes les 5 s"
[ "$(q '[.jobs[].steps[] | select(.uses != null and (.uses | startswith("actions/upload-artifact"))) | .with.path] | .[0]' | grep -c 'machine.log')" = 1 ] \
  || fail "relevé de la machine : joint aux rapports d'échec"
printf '✓ compilation depuis zéro : travail GitHub conforme\n'
