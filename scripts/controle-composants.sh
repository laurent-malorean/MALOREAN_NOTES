#!/usr/bin/env bash
# Tout composant du design system figure dans sa page (fiche 0164) : un composant que la page ne cite pas n'est
# connu de personne, et l'écran suivant en refait une copie. Ce contrôle refuse tout fichier de code de
# `ui/src/components/` (base et assemblés, tests exceptés) dont le chemin depuis `ui/src/` (par exemple
# `components/base/tooltip.ts`) n'est pas écrit dans `doc/developpement/design-system.md`.
#
# Le sens des dépendances entre niveaux (un composant de base n'emploie ni composant assemblé ni écran, un composant
# assemblé n'emploie aucun écran) est vérifié par ESLint (`ui/eslint.config.js`, règle
# `@typescript-eslint/no-restricted-imports`), qui lit les imports sur plusieurs lignes et distingue `import type`.
# Preuves des deux : scripts/test-controle-composants.sh.
#
#   scripts/controle-composants.sh
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque fichier absent de la page.
# COMPOSANTS_RACINE : racine du dépôt à lire (celle du dépôt par défaut).
set -euo pipefail
ROOT=${COMPOSANTS_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
PAGE=$ROOT/doc/developpement/design-system.md
readonly ROOT PAGE

[ -d "$ROOT/ui/src/components" ] || exit 0
[ -f "$PAGE" ] || { printf '✗ page du design system introuvable : doc/developpement/design-system.md\n' >&2; exit 1; }

missing=$(cd "$ROOT/ui/src" && find components -name '*.ts' -not -name '*.test.ts' | sort | while read -r file; do
  grep -qF -- "$file" "$PAGE" || printf '%s\n' "$file"
done)

if [ -n "$missing" ]; then
  printf '✗ composant absent de la page du design system (doc/developpement/design-system.md) : %s\n' $missing >&2
  exit 1
fi
