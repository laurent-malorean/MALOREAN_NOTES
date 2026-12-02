#!/usr/bin/env bash
# Preuves de scripts/controle-ecritures-de-notes.sh (fiche 0150), jouées sur un faux dépôt rangé dans un dossier
# temporaire (ECRITURES_RACINE) :
#   un cas d'usage qui appelle `.write(…)` ou `.write_keeping_date(…)` sur un stockage échoue, sur une ou plusieurs
#   lignes, dans `application` comme dans `api`, avec son numéro de ligne ; `.write()` sans argument (verrou), un
#   commentaire, un module de tests, un fichier `*_tests.rs`, `tests.rs`, `testing/` et un dossier `tests/` passent ;
#   un `#[cfg(test)]` posé sur autre chose qu'un module ne cache pas la suite du fichier ; une exception motivée
#   passe ; une exception périmée ou sans raison échoue ; le vrai dépôt est conforme ; la barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { ECRITURES_RACINE=$work "$ROOT/scripts/controle-ecritures-de-notes.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# source <crate> <fichier> <contenu> : écrit un fichier source dans une crate du faux dépôt.
source_file() { mkdir -p "$(dirname "$work/crates/$1/$2")"; printf '%s\n' "$3" > "$work/crates/$1/$2"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/ecritures-de-notes-exceptions.txt"; }
clean() { rm -rf "$work/crates" "$work/scripts"; mkdir -p "$work/crates"; }

clean
expect_ok "dépôt sans écriture"

# 1. Les écritures directes.
clean; source_file application src/use_cases/a.rs 'fn f(store: &S) { store.write(&n, "x"); }'
expect_ko "write dans un cas d'usage" "écriture directe d'une note : crates/application/src/use_cases/a.rs:1"
clean; source_file application src/use_cases/a.rs 'fn f(store: &S) { self.store.write_keeping_date(&n, "x"); }'
expect_ko "write_keeping_date" "crates/application/src/use_cases/a.rs:1"
clean; source_file application src/use_cases/a.rs 'fn f() {
    self.store
        .write(
            &n, "x");
}'
expect_ko "appel sur plusieurs lignes" "crates/application/src/use_cases/a.rs:3"
clean; source_file api src/session/a.rs 'fn f() { store.write(&n, "x"); }'
expect_ko "write dans api" "crates/api/src/session/a.rs:1"

# 2. Ce qui n'est pas une écriture de note, ou n'est pas du code de production.
clean; source_file api src/a.rs 'fn f() { let _ = lock.write(); }'
expect_ok "verrou sans argument"
clean; source_file application src/a.rs '// store.write(&n, "x") dans un commentaire
//! .write_keeping_date(&n, x) aussi
fn f() { let overwritten = edit.overwrite(&n, "x"); edit.create(&n, "x"); }'
expect_ok "commentaires et NoteEdit"
clean; source_file application src/a.rs 'fn f() {}
#[cfg(test)]
mod tests {
    fn t() { store.write(&n, "x"); }
}'
expect_ok "module de tests"
clean; source_file application src/a.rs 'fn f() {}
#[cfg(test)]
#[path = "a_tests.rs"]
mod tests;'
source_file application src/a_tests.rs 'fn t() { store.write(&n, "x"); }'
source_file application src/tests.rs 'fn t() { store.write(&n, "x"); }'
source_file application src/testing/fakes.rs 'fn t() { store.write(&n, "x"); }'
source_file application tests/a.rs 'fn t() { store.write(&n, "x"); }'
expect_ok "fichiers de tests"
clean; source_file application src/a.rs '#[cfg(test)]
use crate::testing::Fake;
fn f(store: &S) { store.write(&n, "x"); }'
expect_ko "#[cfg(test)] sur autre chose qu'un module" "crates/application/src/a.rs:3"
clean; source_file infrastructure src/a.rs 'fn f() { store.write(&n, "x"); }'
expect_ok "infrastructure : elle implémente le port"

# 3. Les exceptions.
clean; source_file application src/a.rs 'fn f() { self.store.write(note, content) }'
exceptions '# commentaire' '' 'crates/application/src/a.rs | enveloppeur : transmet l écriture'
expect_ok "exception motivée"
exceptions 'crates/application/src/a.rs |'
expect_ko "exception sans raison" "la raison manque"
exceptions 'crates/application/src/a.rs | raison' 'crates/application/src/b.rs | raison'
expect_ko "exception périmée (fichier sans écriture)" "exception périmée : crates/application/src/b.rs n'écrit plus"
clean; source_file application src/a.rs 'fn f() {}'
exceptions 'crates/application/src/a.rs | raison'
expect_ko "exception sans écriture" "exception périmée"

# 4. Le vrai dépôt, et la barrière.
scripts/controle-ecritures-de-notes.sh >/dev/null || fail "le dépôt réécrit une note sans passer par NoteEdit"
grep -q 'scripts/controle-ecritures-de-notes.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas scripts/controle-ecritures-de-notes.sh"
grep -q 'scripts/test-controle-ecritures-de-notes.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle des écritures"
printf '✓ contrôle des écritures de notes : preuves réussies\n'
