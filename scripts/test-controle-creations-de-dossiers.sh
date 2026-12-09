#!/usr/bin/env bash
# Preuves de scripts/controle-creations-de-dossiers.sh (fiche 0171), jouées sur un faux dépôt rangé dans un dossier
# temporaire (DOSSIERS_RACINE) :
#   un cas d'usage qui appelle `.create_folder(…)` échoue, sur une ou plusieurs lignes, dans `application` comme dans
#   `api`, avec son numéro de ligne ; un commentaire, un module de tests, un fichier `*_tests.rs`, `tests.rs`,
#   `testing/` et un dossier `tests/` passent ; un `#[cfg(test)]` posé sur autre chose qu'un module ne cache pas la
#   suite du fichier ; `infrastructure` passe ; une exception motivée passe ; une exception périmée ou sans raison
#   échoue ; le vrai dépôt est conforme ; la barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { DOSSIERS_RACINE=$work "$ROOT/scripts/controle-creations-de-dossiers.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# source <crate> <fichier> <contenu> : écrit un fichier source dans une crate du faux dépôt.
source_file() { mkdir -p "$(dirname "$work/crates/$1/$2")"; printf '%s\n' "$3" > "$work/crates/$1/$2"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/creations-de-dossiers-exceptions.txt"; }
clean() { rm -rf "$work/crates" "$work/scripts"; mkdir -p "$work/crates"; }

clean
expect_ok "dépôt sans création"

# 1. Les créations directes.
clean; source_file application src/use_cases/a.rs 'fn f(store: &S) { store.create_folder(&dossier)?; }'
expect_ko "create_folder dans un cas d'usage" "création directe d'un dossier : crates/application/src/use_cases/a.rs:1"
clean; source_file application src/use_cases/a.rs 'fn f() {
    self.store
        .create_folder(
            &dossier)?;
}'
expect_ko "appel sur plusieurs lignes" "crates/application/src/use_cases/a.rs:3"
clean; source_file api src/session/a.rs 'fn f() { store.create_folder(&dossier).unwrap(); }'
expect_ko "create_folder dans api" "crates/api/src/session/a.rs:1"

# 2. Ce qui n'est pas du code de production, ou passe par les cas d'usage.
clean; source_file application src/a.rs '// store.create_folder(&d) dans un commentaire
fn f() { EnsureFolder::new(store).execute(&d)?; CreateFolder::new(store).execute(&p, n)?; }'
expect_ok "commentaires et cas d'usage"
clean; source_file application src/a.rs 'fn f() {}
#[cfg(test)]
mod tests {
    fn t() { store.create_folder(&d).unwrap(); }
}'
expect_ok "module de tests"
clean; source_file application src/a_tests.rs 'fn t() { store.create_folder(&d).unwrap(); }'
source_file application src/tests.rs 'fn t() { store.create_folder(&d).unwrap(); }'
source_file application src/testing/fakes.rs 'fn t() { store.create_folder(&d).unwrap(); }'
source_file application tests/a.rs 'fn t() { store.create_folder(&d).unwrap(); }'
expect_ok "fichiers de tests"
clean; source_file application src/a.rs '#[cfg(test)]
use crate::testing::Fake;
fn f(store: &S) { store.create_folder(&d)?; }'
expect_ko "#[cfg(test)] sur autre chose qu'un module" "crates/application/src/a.rs:3"
clean; source_file infrastructure src/a.rs 'fn f() { store.create_folder(&d)?; }'
expect_ok "infrastructure : elle implémente le port"

# 3. Les exceptions.
clean; source_file application src/a.rs 'fn f() { self.store.create_folder(folder) }'
exceptions '# commentaire' '' 'crates/application/src/a.rs | enveloppeur : transmet la création'
expect_ok "exception motivée"
exceptions 'crates/application/src/a.rs |'
expect_ko "exception sans raison" "la raison manque"
exceptions 'crates/application/src/a.rs | raison' 'crates/application/src/b.rs | raison'
expect_ko "exception périmée (fichier sans création)" "exception périmée : crates/application/src/b.rs ne crée plus"

# 4. Le vrai dépôt, et la barrière.
scripts/controle-creations-de-dossiers.sh >/dev/null || fail "le dépôt crée un dossier sans passer par CreateFolder ou EnsureFolder"
grep -q 'scripts/controle-creations-de-dossiers.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas scripts/controle-creations-de-dossiers.sh"
grep -q 'scripts/test-controle-creations-de-dossiers.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle des créations de dossiers"
printf '✓ contrôle des créations de dossiers : preuves réussies\n'
