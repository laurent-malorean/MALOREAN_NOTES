#!/usr/bin/env bash
# Entrée ne valide rien pendant la composition d'un caractère (fiche 0189, doc/developpement/design-system.md § 4.2) :
# un accent par touche morte ou une méthode de saisie se termine par Entrée, que WebKit envoie aussi au champ. Ce
# contrôle refuse, dans les fichiers de code de `ui/src/` (tests `*.test.ts` et scénarios de l'essai `ui/src/essai/`
# exceptés, lignes de commentaire exclues), un fichier qui réagit à la touche Entrée (`key === "Enter"`,
# `key !== "Enter"`, `case "Enter"`) sans écarter la composition : `composingKey(` ou `watchComposition(`
# (`ui/src/components/base/composition.ts`), ou la zone de saisie multiligne (`multilineInput(`).
# Seuls les fichiers écrits, avec leur motif, dans scripts/composition-exceptions.txt (« fichier | motif ») peuvent
# s'en passer (Entrée sur une carte, une surface ou dans l'éditeur, qui ne compose rien) ; une exception dont le
# fichier ne réagit plus à Entrée, ou l'écarte déjà, est périmée et refusée.
#
#   scripts/controle-composition.sh
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible (fichier:ligne: texte).
# COMPOSITION_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-composition.sh).
set -euo pipefail
ROOT=${COMPOSITION_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=$ROOT/scripts/composition-exceptions.txt
readonly ROOT EXCEPTIONS

errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

exceptions=""
if [ -f "$EXCEPTIONS" ]; then
  exceptions=$(grep -vE '^[[:space:]]*(#|$)' "$EXCEPTIONS" || true)
fi
while IFS= read -r line; do
  [ -n "$line" ] || continue
  file=$(printf '%s' "${line%%|*}" | sed 's/^ *//; s/ *$//')
  reason=$(printf '%s' "${line#*|}" | sed 's/^ *//; s/ *$//')
  case "$line" in *"|"*) ;; *) reason="" ;; esac
  [ -n "$reason" ] || problem "exception « $file » : le motif manque"
done <<< "$exceptions"
excepted() { printf '%s\n' "$exceptions" | sed 's/|.*//; s/^ *//; s/ *$//' | grep -qxF -- "$1"; }

checked=0
if [ -d "$ROOT/ui/src" ]; then
  while IFS= read -r path; do
    file=${path#"$ROOT"/}
    enter=$(grep -nE 'key[[:space:]]*[!=]==[[:space:]]*["'"'"']Enter["'"'"']|case[[:space:]]+["'"'"']Enter["'"'"']' "$path" \
      | grep -vE '^[0-9]+:[[:space:]]*(//|/?\*)' || true)
    guarded=0
    grep -qE '(composingKey|watchComposition|multilineInput)\(' "$path" && guarded=1
    if excepted "$file"; then
      if [ -z "$enter" ] || [ "$guarded" -eq 1 ]; then
        problem "exception périmée : $file (il ne réagit plus à Entrée, ou écarte déjà la composition) : retirer sa ligne de ${EXCEPTIONS#"$ROOT"/}"
      fi
      continue
    fi
    [ -n "$enter" ] || continue
    checked=$((checked + 1))
    [ "$guarded" -eq 1 ] && continue
    while IFS= read -r hit; do
      problem "Entrée sans écarter la composition : $file:${hit%%:*}: $(printf '%s' "${hit#*:}" | sed 's/^[[:space:]]*//') (composingKey ou watchComposition de ui/src/components/base/composition.ts, ou multilineInput ; sinon une exception motivée dans ${EXCEPTIONS#"$ROOT"/})"
    done <<< "$enter"
  done < <(find "$ROOT/ui/src" -name '*.ts' -not -name '*.test.ts' -not -path "$ROOT/ui/src/essai/*" | sort)
fi

# Une exception dont le fichier n'existe plus est périmée.
while IFS= read -r file; do
  [ -n "$file" ] || continue
  [ -f "$ROOT/$file" ] || problem "exception périmée : $file n'existe plus : retirer sa ligne de ${EXCEPTIONS#"$ROOT"/}"
done < <(printf '%s\n' "$exceptions" | sed 's/|.*//; s/^ *//; s/ *$//')

[ "$errors" -eq 0 ] || exit 1
printf '✓ Entrée écarte la composition dans %s fichier(s), sauf %s exception(s) motivée(s)\n' \
  "$checked" "$(printf '%s\n' "$exceptions" | grep -c . || true)"
