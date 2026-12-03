#!/usr/bin/env bash
# Preuves des contrôles des composants (fiche 0164), jouées sur un faux dépôt rangé dans un dossier temporaire :
#   1. présence dans la page (scripts/controle-composants.sh, COMPOSANTS_RACINE) : un composant de base ou assemblé
#      absent de doc/developpement/design-system.md échoue, avec son chemin ; un composant cité, un test, un dépôt
#      sans dossier de composants passent ; une page absente échoue ;
#      contrat de comportement : un composant assemblé sans son `<composant>.contract.browser.test.ts` échoue, avec son
#      chemin, même cité dans la page ; un contrat d'un autre nom ne compte pas ; un composant de base n'en demande pas ;
#   2. sens des dépendances (la vraie configuration ESLint, ui/eslint.config.js) : un composant de base qui importe un
#      composant assemblé, un écran, un module de l'application, le code d'essai, l'assemblage ou un appel de bridge/
#      est refusé ; un composant assemblé qui importe un écran est refusé, même sur plusieurs lignes ; i18n/, state/,
#      editor/, un composant de base depuis un assemblé, `import type` depuis bridge/ et les tests passent ;
#   3. le vrai dépôt est conforme ; la barrière joue le contrôle et ces preuves.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { COMPOSANTS_RACINE=$work "$ROOT/scripts/controle-composants.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
component() { mkdir -p "$(dirname "$work/ui/src/components/$1")"; printf 'export const x = 1;\n' > "$work/ui/src/components/$1"; }
page() { mkdir -p "$work/doc/developpement"; printf '%s\n' "$@" > "$work/doc/developpement/design-system.md"; }
clean() { rm -rf "$work/ui" "$work/doc"; }

# 1. Présence dans la page.
clean; page '# Design system'
expect_ok "dépôt sans dossier de composants"
clean; component base/tooltip.ts; component assembled/picker.ts; component assembled/picker.browser.test.ts
component assembled/picker.contract.browser.test.ts
page '- **Bulle d aide** (`components/base/tooltip.ts`)' '- **Sélecteur** (`components/assembled/picker.ts`)'
expect_ok "composants cités, tests non cités, composant de base sans contrat"
page '- **Bulle d aide** (`components/base/tooltip.ts`)'
expect_ko "composant assemblé absent de la page" "composant absent de la page du design system (doc/developpement/design-system.md) : components/assembled/picker.ts"
page '- **Sélecteur** (`components/assembled/picker.ts`)'
expect_ko "composant de base absent de la page" "components/base/tooltip.ts"
rm -rf "$work/doc"
expect_ko "page absente" "page du design system introuvable"

# 1 bis. Contrat de comportement de chaque composant assemblé.
clean; component assembled/picker.ts; component assembled/picker.browser.test.ts
page '- **Sélecteur** (`components/assembled/picker.ts`)'
expect_ko "composant assemblé sans contrat" "composant assemblé sans son contrat de comportement (<composant>.contract.browser.test.ts) : components/assembled/picker.ts"
component assembled/picker.contract.test.ts
expect_ko "contrat d'un autre nom" "components/assembled/picker.ts"
component assembled/picker.contract.browser.test.ts
expect_ok "composant assemblé avec son contrat"
component assembled/menu.ts
page '- **Sélecteur** (`components/assembled/picker.ts`)' '- **Menu** (`components/assembled/menu.ts`)'
expect_ko "second composant assemblé sans contrat" "components/assembled/menu.ts"

# 2. Sens des dépendances, par la vraie configuration ESLint.
clean
lint=$work/ui
mkdir -p "$lint/src/components/base" "$lint/src/components/assembled"
cp ui/eslint.config.js ui/tsconfig.json "$lint/"
ln -s "$ROOT/ui/node_modules" "$lint/node_modules"
probe() { printf '%s\nexport const y = 1;\n' "$2" > "$lint/src/components/$1"; }
probe base/b1.ts 'import { a } from "../assembled/picker";
export const z = a;'
probe base/b2.ts 'import { a } from "../../screens/layout";
export const z = a;'
probe base/b3.ts 'import { a } from "../../app/columns";
export const z = a;'
probe base/b4.ts 'import { a } from "../../essai/runner";
export const z = a;'
probe base/b5.ts 'import "../../main";'
probe base/b6.ts 'import { a } from "../../bridge";
export const z = a;'
probe assembled/a1.ts 'import { a } from "../../screens/layout";
export const z = a;'
probe assembled/a2.ts 'import {
  a,
} from "../../screens/layout";
export const z = a;'
probe assembled/a3.ts 'import { a } from "../../app/columns";
export const z = a;'
probe assembled/a4.ts 'import { a } from "../../bridge/generated/Note";
export const z = a;'
probe base/ok1.ts 'import { t } from "../../i18n";
import { a } from "../../state/format-bar";
import { NO } from "../../editor/voice/text-field";
import type { B } from "../../bridge";
import { c } from "./other";
export const z = [t, a, NO, c] as unknown as B;'
probe assembled/ok2.ts 'import { h } from "../base/element";
import type {
  B,
} from "../../bridge";
export const z = h as unknown as B;'
probe assembled/ok3.browser.test.ts 'import { a } from "../../screens/layout";
export const z = a;'
out=$(cd "$lint" && npx --no-install eslint --no-warn-ignored --rule '{"@typescript-eslint/no-unused-vars":"off"}' src/components 2>&1) && fail "ESLint devrait refuser les imports interdits"
refused() { printf '%s' "$out" | grep -A3 -F "src/components/$1" | grep -q -- "$2" || fail "$1 : ESLint devrait refuser ($2) ; reçu « $out »"; }
refused base/b1.ts "Un composant de base n'emploie aucun composant assemblé"
refused base/b2.ts "Un composant n'emploie ni écran"
refused base/b3.ts "Un composant n'emploie ni écran"
refused base/b4.ts "Un composant n'emploie ni écran"
refused base/b5.ts "l'assemblage de l'interface"
refused base/b6.ts "Un composant n'appelle pas Rust"
refused assembled/a1.ts "Un composant n'emploie ni écran"
refused assembled/a2.ts "Un composant n'emploie ni écran"
refused assembled/a3.ts "Un composant n'emploie ni écran"
refused assembled/a4.ts "Un composant n'appelle pas Rust"
for allowed in base/ok1.ts assembled/ok2.ts assembled/ok3.browser.test.ts; do
  printf '%s' "$out" | grep -A3 -F "src/components/$allowed" | grep -q "no-restricted-imports" \
    && fail "$allowed : ESLint ne devrait pas refuser ; reçu « $out »"
done

# 3. Le vrai dépôt, et la barrière.
scripts/controle-composants.sh >/dev/null || fail "un composant manque dans doc/developpement/design-system.md"
grep -q 'scripts/controle-composants.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas scripts/controle-composants.sh"
grep -q 'scripts/test-controle-composants.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle des composants"
printf '✓ contrôles des composants : preuves réussies\n'
