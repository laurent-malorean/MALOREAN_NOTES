#!/usr/bin/env bash
# Preuves de scripts/garde-passages-longs.sh, sur un dépôt jetable (main) et son dossier de travail (une fonction) :
# passages longs refusés sur main, permis dans une fonction, barrière et simples mentions toujours permises, réglage branché.
set -euo pipefail
cd "$(dirname "$0")/.."
readonly GUARD=$PWD/scripts/garde-passages-longs.sh
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
# Lancé depuis un crochet de git, ses variables désigneraient le vrai dépôt.
unset "${!GIT_@}"
git init -q -b main "$work/depot"
git -C "$work/depot" -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q --allow-empty -m t
mkdir "$work/depot/scripts" "$work/depot/ui"
git -C "$work/depot" worktree add -q "$work/depot/worktrees/f" -b f
mkdir "$work/depot/worktrees/f/scripts"

answer() { jq -n --arg c "$2" --arg d "$1" '{tool_name: "Bash", tool_input: {command: $c}, cwd: $d}' | "$GUARD"; }
refused() {
  [ "$(answer "$1" "$2" | jq -r '.hookSpecificOutput.permissionDecision')" = deny ] || fail "aurait dû être refusé : $2"
}
allowed() { [ -z "$(answer "$1" "$2")" ] || fail "aurait dû passer : $2"; }

main=$work/depot
feature=$work/depot/worktrees/f
for option in fonction livraison complet tout-le-code branche echantillon mutation-interface; do
  refused "$main" "./scripts/ci.sh --$option"
  allowed "$feature" "./scripts/ci.sh --$option"
done
refused "$main" './scripts/ci.sh --copie --fonction > x.log 2>&1; echo $?'
refused "$main" 'CI_SEQUENTIEL=1 bash scripts/ci.sh --fonction'
refused "$main" $'git status\n(./scripts/ci.sh --fonction) &'
refused "$main" 'scripts/mutation-groupe.sh app-autres out'
refused "$main" 'g() { scripts/mutation-groupe.sh "$1" out; }; g app-autres'
refused "$main/ui" 'cd .. && ./scripts/ci.sh --fonction'
refused "$feature" "cd $main; ./scripts/ci.sh --fonction"
allowed "$main" 'cd worktrees/f && ./scripts/ci.sh --fonction'
allowed "$main" "cd \"$feature\" && ./scripts/ci.sh --fonction --copie"
allowed "$main" 'worktrees/f/scripts/ci.sh --fonction'
allowed "$main" './scripts/ci.sh'
allowed "$main" './scripts/ci.sh --verdict'
allowed "$main" './scripts/ci.sh; grep -- --fonction doc/a.md'
allowed "$main" 'grep -n -- --fonction scripts/ci.sh'
allowed "$main" "pgrep -f 'ci.sh --fonction'"
allowed "$main" 'cargo mutants --file crates/domain/src/a.rs'
[ -z "$(printf 'illisible' | "$GUARD")" ] || fail "une entrée illisible ne refuse rien"

jq -e '[.hooks.PreToolUse[] | select(.matcher == "Bash") | .hooks[].command | select(endswith("scripts/garde-passages-longs.sh"))] | length == 1' \
  .claude/settings.json > /dev/null || fail "la garde n'est pas branchée dans .claude/settings.json"
echo "✓ garde des passages longs : refus sur main, permis dans une fonction, mentions permises, réglage branché"
