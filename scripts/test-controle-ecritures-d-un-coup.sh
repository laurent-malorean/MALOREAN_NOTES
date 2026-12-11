#!/usr/bin/env bash
# Preuves de scripts/controle-ecritures-d-un-coup.sh (fiche 0188), jouées sur un faux dépôt rangé dans un dossier
# temporaire (RENOMMAGES_RACINE) :
#   un `fs::rename(…)`, un `std::fs::rename(…)`, un `rename` importé de `std::fs`, un `NamedTempFile` ou un
#   `.persist(…)` échouent, dans toute crate, avec leur numéro de ligne ; un commentaire, un module de tests, un fichier
#   `*_tests.rs`, `tests.rs`, `testing/` et un dossier `tests/` passent ; un `#[cfg(test)]` posé sur autre chose qu'un
#   module ne cache pas la suite du fichier ; une exception motivée passe avec son nombre exact ; un renommage de plus
#   échoue ; une exception périmée, sans raison ou sans nombre échoue ; le vrai dépôt est conforme ; la barrière joue
#   ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { RENOMMAGES_RACINE=$work "$ROOT/scripts/controle-ecritures-d-un-coup.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# source <crate> <fichier> <contenu> : écrit un fichier source dans une crate du faux dépôt.
source_file() { mkdir -p "$(dirname "$work/crates/$1/$2")"; printf '%s\n' "$3" > "$work/crates/$1/$2"; }
exceptions() { mkdir -p "$work/scripts"; printf '%s\n' "$@" > "$work/scripts/renommages-exceptions.txt"; }
clean() { rm -rf "$work/crates" "$work/scripts"; mkdir -p "$work/crates"; }

clean
expect_ok "dépôt sans renommage"

# 1. Les renommages à la main.
clean; source_file infrastructure src/a.rs 'fn f() { fs::write(&tmp, b)?; fs::rename(&tmp, cible) }'
expect_ko "fs::rename d'un temporaire" "renommage hors de l'écriture d'un coup : crates/infrastructure/src/a.rs:1"
clean; source_file app src/a.rs 'fn f() {
    std::fs::rename(&partiel, chemin)
}'
expect_ko "std::fs::rename dans app" "crates/app/src/a.rs:2"
clean; source_file api src/a.rs 'use std::fs::{read, rename};
fn f() { rename(&a, &b) }'
expect_ko "rename importé de std::fs" "crates/api/src/a.rs:1"
clean; source_file infrastructure src/a.rs 'fn f() {
    let t = tempfile::NamedTempFile::new_in(d)?;
}'
expect_ko "NamedTempFile" "crates/infrastructure/src/a.rs:2"
clean; source_file infrastructure src/a.rs 'fn f() {
    t
        .persist(&cible)?;
}'
expect_ko ".persist" "crates/infrastructure/src/a.rs:3"

# 2. Ce qui n'est pas du code de production, ou n'est pas un renommage.
clean; source_file infrastructure src/a.rs '// fs::rename(&tmp, cible) dans un commentaire
fn f() { write_at_once(&cible, AtOnce::default(), |file| file.write_all(b))?; store.rename(&a, &b)?; }'
expect_ok "commentaires, write_at_once et renommage d'une note par le port"
clean; source_file infrastructure src/a.rs 'fn f() {}
#[cfg(test)]
mod tests {
    fn t() { fs::rename(&a, &b).unwrap(); }
}'
expect_ok "module de tests"
clean; source_file infrastructure src/a_tests.rs 'fn t() { fs::rename(&a, &b).unwrap(); }'
source_file infrastructure src/tests.rs 'fn t() { fs::rename(&a, &b).unwrap(); }'
source_file application src/testing/fakes.rs 'fn t() { fs::rename(&a, &b).unwrap(); }'
source_file infrastructure tests/a.rs 'fn t() { fs::rename(&a, &b).unwrap(); }'
expect_ok "fichiers de tests"
clean; source_file infrastructure src/a.rs '#[cfg(test)]
use crate::testing::Fake;
fn f() { fs::rename(&a, &b)?; }'
expect_ko "#[cfg(test)] sur autre chose qu'un module" "crates/infrastructure/src/a.rs:3"

# 3. Les exceptions.
clean; source_file infrastructure src/a.rs 'fn f() { fs::rename(&note, &autre)?;
    fs::rename(&dossier, &autre) }'
exceptions '# commentaire' '' 'crates/infrastructure/src/a.rs | 2 | déplacer une note : rien n'"'"'est écrit'
expect_ok "exception motivée avec son nombre exact"
exceptions 'crates/infrastructure/src/a.rs | 1 | déplacer une note'
expect_ko "un renommage de plus que l'exception" "renommage hors de l'écriture d'un coup : crates/infrastructure/src/a.rs:2"
exceptions 'crates/infrastructure/src/a.rs | 3 | déplacer une note'
expect_ko "un renommage de moins que l'exception" "exception périmée : crates/infrastructure/src/a.rs renomme 2 fois, pas 3"
exceptions 'crates/infrastructure/src/a.rs | 2 |'
expect_ko "exception sans raison" "la raison manque"
exceptions 'crates/infrastructure/src/a.rs | | déplacer'
expect_ko "exception sans nombre" "le nombre de renommages manque"
exceptions 'crates/infrastructure/src/a.rs | 2 | raison' 'crates/infrastructure/src/b.rs | 1 | raison'
expect_ko "exception périmée (fichier sans renommage)" "exception périmée : crates/infrastructure/src/b.rs renomme 0 fois"

# 4. Le vrai dépôt, et la barrière.
scripts/controle-ecritures-d-un-coup.sh >/dev/null || fail "le dépôt renomme un fichier temporaire sans passer par write_at_once"
grep -q 'scripts/controle-ecritures-d-un-coup.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas scripts/controle-ecritures-d-un-coup.sh"
grep -q 'scripts/test-controle-ecritures-d-un-coup.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle des écritures d'un coup"
printf '✓ contrôle des écritures d'"'"'un coup : preuves réussies\n'
