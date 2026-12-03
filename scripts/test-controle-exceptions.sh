#!/usr/bin/env bash
# Preuves de scripts/controle-exceptions.mjs (doc/developpement/code.md, « Exceptions aux règles »), jouées sur un faux
# dépôt rangé dans un dossier temporaire (--racine) : une exception à un contrôle automatique (lint levé, test ignoré,
# couverture ou mutation exclue) sans motif écrit échoue avec son fichier, sa ligne et la forme attendue ; avec son motif
# elle passe ; une phrase qui parle d'une exception (commentaire, chaîne, document) n'en est pas une ; les dossiers
# générés ou des autres branches ne sont pas lus ; le vrai dépôt est conforme ; la barrière joue ce contrôle.
# Les fichiers du faux dépôt s'écrivent en une ligne (`printf`) : aucune ligne de ce script ne commence par une marque.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
CONTROL=$ROOT/scripts/controle-exceptions.mjs
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { node "$CONTROL" --racine "$work" "$@" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; [ -z "$out" ] || fail "$1 : devrait se taire, reçu « $out »"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -qF -- "$2" || fail "$1 : attendu « $2 », reçu « $out »"; }
# file <chemin> <contenu> : écrit un fichier du faux dépôt (les `\n` du contenu deviennent des sauts de ligne).
file() { mkdir -p "$(dirname "$work/$1")"; printf '%b\n' "$2" > "$work/$1"; }
clean() { find "$work" -mindepth 1 -delete; }
A=crates/x/src/a.rs
T=ui/src/a.ts

clean; expect_ok "dépôt vide"

# 1. Rust : #[allow] et #[expect] veulent `reason = "…"` (la forme native, idiomatique).
clean; file $A '#[expect(clippy::unwrap_used, reason = "code de test : un échec arrête le test")]\nfn f() {}'
expect_ok "expect avec reason"
clean; file $A '#[allow(dead_code)]\nfn f() {}'
expect_ko "allow sans reason" "$A:1"
clean; file $A '#[allow(dead_code)]\nfn f() {}'
expect_ko "la forme attendue est dite" 'reason = "'
clean; file $A 'fn f() {}\n#[expect(clippy::unwrap_used)]\nfn g() {}'
expect_ko "expect sans reason, numéro de ligne" "$A:2"
clean; file $A '#![expect(\n    clippy::unwrap_used,\n    reason = "code de test : un échec doit arrêter le test"\n)]'
expect_ok "attribut interne sur plusieurs lignes avec reason"
clean; file $A '#![expect(\n    clippy::unwrap_used,\n    clippy::expect_used\n)]'
expect_ko "attribut interne sur plusieurs lignes sans reason" "$A:1"
clean; file $A '#[expect(unused, reason = "")]\nfn f() {}'
expect_ko "reason vide" "$A:1"
clean; file $A '#[expect(unused, reason = "nécessaire")]\nfn f() {}'
expect_ko "reason creuse (un mot)" "$A:1"
clean; file $A '#[cfg_attr(test, allow(dead_code))]\nfn f() {}'
expect_ko "allow caché dans cfg_attr" "$A:1"
clean; file $A '#[cfg_attr(test, allow(dead_code, reason = "servi seulement par les tests"))]\nfn f() {}'
expect_ok "allow dans cfg_attr avec reason"
clean; file crates/x/tests/t.rs '#![allow(clippy::unwrap_used)]'
expect_ko "un test est lu aussi" "crates/x/tests/t.rs:1"

# 1b. Ce qui parle d'une exception sans en être une.
clean; file $A '// #[allow(dead_code)] dans un commentaire\n/// #[allow(dead_code)] dans une doc\n//! #![allow(unused)]\n/* #[allow(x)]\n   #[expect(y)] */\nfn f() {}'
expect_ok "commentaires"
clean; file $A 'fn f() -> &'"'"'static str { "#[allow(dead_code)]" }\nfn g() -> &'"'"'static str { r#"#[allow(x)] "citation""# }'
expect_ok "chaînes et chaînes brutes"
clean; file $A "fn f<'a>(x: &'a str) -> char { let _ = x; '\"' }\n#[allow(dead_code)]\nfn g() {}"
expect_ko "un guillemet entre apostrophes n'ouvre pas une chaîne" "$A:2"
clean; file $A 'fn f() { /* /* imbriqué */ #[allow(x)] */ }'
expect_ok "commentaire imbriqué"

# 2. Rust : tests ignorés, couverture et mutation.
clean; file $A '#[ignore = "écoute le micro : il faut parler"]\nfn t() {}'
expect_ok "ignore avec motif"
clean; file $A '#[test]\n#[ignore]\nfn t() {}'
expect_ko "ignore sans motif" "$A:2"
clean; file $A '#[coverage(off)]\nfn f() {}'
expect_ko "coverage(off) sans motif" "$A:1"
clean; file $A '// motif : appelé seulement par le système, aucun test ne peut le joindre\n#[coverage(off)]\nfn f() {}'
expect_ok "coverage(off) avec motif sur la ligne d'avant"
clean; file $A '#[mutants::skip]\nfn f() {}'
expect_ko "mutants::skip sans motif" "$A:1"
clean; file $A '// motif : la valeur mesurée ne change aucun résultat\n#[cfg_attr(test, mutants::skip)]\nfn f() {}'
expect_ok "mutants::skip dans cfg_attr avec motif"
clean; file $A 'fn f() {} // LCOV_EXCL_LINE\n'
expect_ko "marque LCOV_EXCL sans motif" "$A:1"
clean; file $A '// motif : branche impossible, le compilateur la refuse\nfn f() {} // LCOV_EXCL_LINE\n'
expect_ok "marque LCOV_EXCL avec motif"
clean; file $A '// un commentaire qui n est pas un motif\n#[coverage(off)]\nfn f() {}'
expect_ko "un commentaire sans « motif : » ne vaut pas motif" "$A:2"
clean; file $A '// motif : trop loin\n\n#[coverage(off)]\nfn f() {}'
expect_ko "une ligne vide coupe le motif" "$A:3"
clean; file $A '// motif : écrit en tête d un bloc de commentaires\n// seconde ligne du bloc\n#[coverage(off)]\nfn f() {}'
expect_ok "motif en tête d'un bloc de commentaires contigu"
clean; file $A '#[coverage(off)] // motif : en fin de ligne, pour un appel système\nfn f() {}'
expect_ok "motif en fin de ligne"

# 3. TypeScript : désactivation d'un lint ou du compilateur.
clean; file $T '// eslint-disable-next-line no-console\nconsole.log(1);'
expect_ko "eslint-disable-next-line sans motif" "$T:1"
clean; file $T '// eslint-disable-next-line no-console -- le journal de l essai écrit sur la console\nconsole.log(1);'
expect_ok "eslint-disable avec -- motif"
clean; file $T '/* eslint-disable no-console */\nconsole.log(1);'
expect_ko "eslint-disable en bloc sans motif" "$T:1"
clean; file $T 'foo(); // eslint-disable-line no-console\n'
expect_ko "eslint-disable-line sans motif" "$T:1"
clean; file $T '// @ts-ignore\nfoo();'
expect_ko "ts-ignore sans motif" "$T:1"
clean; file $T '// @ts-expect-error\nfoo();'
expect_ko "ts-expect-error sans motif" "$T:1"
clean; file $T '// @ts-expect-error -- le nom est exigé à la compilation : sans nom, cela ne compile pas\nfoo();'
expect_ok "ts-expect-error avec motif"
clean; file $T '// @ts-nocheck\n'
expect_ko "ts-nocheck sans motif" "$T:1"
clean; file $T '// motif : le type tiers est faux, corrigé en amont\n// @ts-ignore\nfoo();'
expect_ok "ts-ignore avec motif sur la ligne d'avant"
clean; file $T 'function f() {\n  /* istanbul ignore next */\n  return 1;\n}'
expect_ko "istanbul ignore sans motif" "$T:2"
clean; file $T 'function f() {\n  /* istanbul ignore next -- cas impossible : le compilateur vérifie tous les cas */\n  return 1;\n}'
expect_ok "istanbul ignore avec motif"
clean; file $T '/* v8 ignore next */\nfoo();\n/* c8 ignore start */\n'
expect_ko "v8 ignore et c8 ignore sans motif" "$T:1"
clean; file $T '// Stryker disable next-line all\nfoo();'
expect_ko "Stryker disable sans motif" "$T:1"
clean; file $T '// Stryker disable next-line all: la durée de la pause ne change aucun résultat\nfoo();'
expect_ok "Stryker disable avec motif"
clean; file $T 'import(/* @vite-ignore */ nom);'
expect_ko "@vite-ignore sans motif" "$T:1"
clean; file $T '// prettier-ignore\nconst m = [1,0,0,1];'
expect_ko "prettier-ignore sans motif" "$T:1"
clean; file ui/a.mjs '// eslint-disable-next-line no-console\n'
expect_ko "un script .mjs est lu aussi" "ui/a.mjs:1"

# 3b. Ce qui parle d'une exception sans en être une.
clean; file $T '// on cite eslint-disable-next-line et @ts-ignore au milieu d une phrase\n/** Voir `@ts-expect-error` et it.skip( dans la doc. */\nfoo();'
expect_ok "marque au milieu d'un commentaire"
clean; file $T 'const a = "// eslint-disable-next-line";\nconst b = `/* istanbul ignore next */ ${a}`;\nconst c = '"'"'// @ts-ignore'"'"';\nconst d = "it.skip(";'
expect_ok "chaînes et gabarits"
clean; file $T 'const r = /\\/\\/ eslint-disable/;\nconst s = x / 2; // division\nconst q = /"/.test(y);\n// @ts-ignore'
expect_ko "une expression régulière ne cache pas la suite" "$T:4"
clean; file doc/a.md '#[allow(dead_code)] // eslint-disable-next-line\n    it.skip("x")'
file notes.txt '#![allow(unused)]'
expect_ok "un document n'est pas du code"

# 4. Tests ignorés (TypeScript).
clean; file $T 'it.skip("fait quelque chose", () => {});'
expect_ko "it.skip sans motif" "$T:1"
clean; file $T 'describe.skip("groupe", () => {});'
expect_ko "describe.skip sans motif" "$T:1"
clean; file $T 'test.fixme("cassé", async () => {});'
expect_ko "test.fixme sans motif" "$T:1"
clean; file $T 'xit("ancien", () => {});'
expect_ko "xit sans motif" "$T:1"
clean; file $T 'test.skip(SHOTS === undefined, "la capture ne se fait que sur demande");'
expect_ok "test.skip conditionnel dont le second argument est le motif"
clean; file $T 'test.skip(true);'
expect_ko "test.skip sans motif en argument" "$T:1"
clean; file $T '// motif : attend la correction du moteur, voir la fiche\nit.skip("fait quelque chose", () => {});'
expect_ok "it.skip avec motif sur la ligne d'avant"
clean; file $T 'it.skip("titre", () => {}); // motif : le moteur de test ne sait pas le rejouer\n'
expect_ok "it.skip avec motif en fin de ligne"
clean; file $T 'test.describe.skip("x", () => {});'
expect_ko "test.describe.skip sans motif" "$T:1"
clean; file $T 'const liste = lire(); liste.skip(2); // pas un test\n'
expect_ok "skip d'autre chose qu'un test"

# 5. Fichiers de réglages.
M=.cargo/mutants.toml
clean; file $M 'cap_lints = true\nexclude_globs = ["crates/application/src/testing/**"]'
expect_ko "exclude_globs sans motif" "$M:2"
clean; file $M '# motif : outillage de test, le muter reviendrait à tester les tests\nexclude_globs = ["crates/application/src/testing/**"]'
expect_ok "exclude_globs avec motif"
clean; file $M '# Un commentaire\n# motif : fenêtre de choix du Mac, aucun test ne peut l ouvrir\n# fin du commentaire\nexclude_re = ["choose_export_file"]'
expect_ok "motif dans un bloc de commentaires"
clean; file $M '# Un commentaire sans étiquette\nexclude_re = ["choose_export_file"]'
expect_ko "commentaire sans étiquette" "$M:2"
clean; file $M 'cap_lints = true\n'
expect_ok "réglage qui n'est pas une exception"
clean; file deny.toml '[licenses.private]\nignore = true\n[advisories]\nyanked = "deny"\nignore = [\n  "RUSTSEC-2024-0436",\n]'
expect_ko "avis ignoré sans motif" "deny.toml:5"
clean; file deny.toml '[advisories]\n# motif : macro de compilation seule, sans faille connue ; à retirer quand candle s en passe\nignore = [\n  "RUSTSEC-2024-0436",\n]'
expect_ok "avis ignoré avec motif"
clean; file clippy.toml 'too-many-lines-threshold = 60\nallow-unwrap-in-tests = true'
expect_ko "allow-*-in-tests sans motif" "clippy.toml:2"
clean; file clippy.toml 'too-many-lines-threshold = 60\n# motif : un test échoue en paniquant, c est son rôle\nallow-unwrap-in-tests = true'
expect_ok "allow-*-in-tests avec motif"
clean; file Cargo.toml '[workspace.lints.rust]\nunused = { level = "allow", priority = -1 }\n[workspace.lints.clippy]\nall = { level = "deny", priority = -1 }\nunwrap_used = "allow"'
expect_ko "lint mis à allow sans motif" "Cargo.toml:2"
clean; file Cargo.toml '[workspace.lints.clippy]\nall = { level = "deny", priority = -1 }\n# motif : la crate décode des octets, le cast est voulu\ncast_possible_truncation = "allow"'
expect_ok "lint mis à allow avec motif"
clean; file Cargo.toml '[dependencies]\nfoo = "allow"'
expect_ok "allow hors de la table des lints"
clean; file scripts/ci.sh "readonly COVERAGE_IGNORED='crates/app/src/main\\\\.rs'"
expect_ko "fichiers exclus de la couverture sans motif" "scripts/ci.sh:1"
clean; file scripts/ci.sh "# motif : assemblage, couvert par les parcours complets\nreadonly COVERAGE_IGNORED='crates/app/src/main\\\\.rs'"
expect_ok "fichiers exclus de la couverture avec motif"
clean; file scripts/x.sh '  # shellcheck disable=SC2086\n  run $ARGS'
expect_ko "shellcheck disable sans motif" "scripts/x.sh:1"
clean; file scripts/x.sh '  # motif : les arguments sont voulus séparés par des espaces\n  # shellcheck disable=SC2086\n  run $ARGS'
expect_ok "shellcheck disable avec motif"
clean; file scripts/x.sh 'printf "# shellcheck disable=SC2086"\necho "readonly COVERAGE_IGNORED=a"'
expect_ok "une chaîne d'un script n'est pas une exception"
clean; file ui/.prettierignore 'node_modules/\n'
expect_ko "prettierignore sans motif" "ui/.prettierignore:1"
clean; file ui/.prettierignore '# motif : dépendances, pas notre code\nnode_modules/\n\n# motif : fichiers générés par ts-rs\nsrc/bridge/generated/'
expect_ok "prettierignore avec motifs"
clean; file ui/eslint.config.js 'export default [\n  { ignores: ["src/generated/"] },\n];'
expect_ko "ignores d'ESLint sans motif" "ui/eslint.config.js:2"
clean; file ui/eslint.config.js 'export default [\n  // motif : fichiers générés, refaits par ts-rs\n  { ignores: ["src/generated/"] },\n];'
expect_ok "ignores d'ESLint avec motif"
clean; file ui/eslint.config.js 'export default [\n  { files: ["**/*.test.ts"], rules: { "max-lines": "off" } },\n];'
expect_ko "règle ESLint coupée sans motif" "ui/eslint.config.js:2"
clean; file ui/eslint.config.js 'export default [\n  // motif : un test se lit de haut en bas, il n est pas découpé en fonctions\n  { files: ["**/*.test.ts"], rules: { "max-lines": "off" } },\n];'
expect_ok "règle ESLint coupée avec motif"
V=ui/vite.config.ts
clean; file $V 'export default {\n  test: {\n    coverage: {\n      include: ["src/**/*.ts"],\n      exclude: ["src/main.ts"],\n    },\n  },\n};'
expect_ko "couverture exclue sans motif" "$V:5"
clean; file $V 'export default {\n  test: {\n    projects: [{ test: { exclude: ["src/**/*.browser.test.ts"] } }],\n    coverage: {\n      // motif : assemblage, couvert par les parcours complets\n      exclude: ["src/main.ts"],\n    },\n  },\n};'
expect_ok "couverture exclue avec motif ; exclude hors de coverage ignoré"

# 6. Mutation de l'interface : Stryker lit un JSON, qui n'a pas de commentaire ; le motif va dans le fichier des
# exceptions de configuration (fichier | entrée | motif), comme les autres fichiers d'exceptions.
S=ui/stryker.config.json
E=scripts/exceptions-de-configuration.txt
clean; file $S '{ "mutate": ["src/**/*.ts", "!src/main.ts"] }'
expect_ko "mutation exclue sans motif" "$S"
clean; file $S '{ "mutate": ["src/**/*.ts", "!src/main.ts"] }'
file $E '# commentaire\nui/stryker.config.json | !src/main.ts | assemblage, couvert par les parcours complets'
expect_ok "mutation exclue avec motif"
clean; file $S '{ "mutate": ["src/**/*.ts", "!src/main.ts"] }'
file $E 'ui/stryker.config.json | !src/main.ts |'
expect_ko "exception de configuration sans motif" "motif manque"
clean; file $S '{ "mutate": ["src/**/*.ts"] }'
file $E 'ui/stryker.config.json | !src/main.ts | assemblage, couvert par les parcours complets'
expect_ko "exception de configuration périmée" "périmée"
clean; file $S '{ "mutate": ["src/**/*.ts"] }'
expect_ok "aucune exclusion"

# 7. Dossiers qui ne sont pas lus : générés, dépendances, autres branches, essais de l'utilisateur.
for dir in worktrees/x/crates/a/src target/debug/build node_modules/p build/x data_fake tmp .git; do
  clean; file "$dir/a.rs" '#[allow(dead_code)]'; file "$dir/a.ts" '// @ts-ignore'
  expect_ok "dossier ignoré : $dir"
done

# 8. Plusieurs écarts : tous sont dits, chacun avec sa ligne.
clean; file $A '#[allow(dead_code)]\nfn f() {}\n#[ignore]\nfn t() {}'
out=$(check) && fail "plusieurs écarts : devrait échouer"
printf '%s' "$out" | grep -qF "$A:1" && printf '%s' "$out" | grep -qF "$A:3" || fail "plusieurs écarts : chaque ligne doit être dite (« $out »)"

# 9. L'inventaire compte, par famille, les exceptions avec et sans motif (sans jamais échouer).
clean; file $A '#[expect(unused, reason = "servi seulement par les tests")]\nfn f() {}\n#[allow(dead_code)]\nfn g() {}'
file $T '// @ts-ignore -- le type tiers est faux, corrigé en amont\nfoo();'
out=$(check --inventaire) || fail "l'inventaire ne doit jamais échouer"
printf '%s' "$out" | grep -qF "Rust : lint levé : 2 exceptions, 1 avec motif, 1 sans motif" || fail "inventaire Rust (« $out »)"
printf '%s' "$out" | grep -qF "interface : lint ou compilateur désactivé : 1 exception, 1 avec motif, 0 sans motif" || fail "inventaire interface (« $out »)"

# 10. Le vrai dépôt est conforme, et la barrière joue ce contrôle et ses preuves.
out=$(node "$CONTROL" 2>&1) || fail "le dépôt n'est pas conforme : $out"
[ -z "$out" ] || fail "le dépôt conforme doit laisser le contrôle muet, reçu « $out »"
grep -q 'node scripts/controle-exceptions.mjs' scripts/ci.sh || fail "scripts/ci.sh ne joue pas le contrôle des exceptions"
grep -q 'scripts/test-controle-exceptions.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle des exceptions"
printf '✓ contrôle des exceptions : écarts refusés, motifs acceptés, citations ignorées\n'
