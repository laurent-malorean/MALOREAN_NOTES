#!/usr/bin/env bash
# Preuves de scripts/controle-graphe-crates.sh (fiche 0148), jouées sur un faux dépôt Rust rangé dans un dossier
# temporaire (GRAPHE_RACINE) :
#   le graphe permis passe ; une liaison interdite échoue, normale ou de test (api -> infrastructure,
#   application -> infrastructure, domain -> application) ; une crate qui se prend elle-même en dépendance de test
#   passe (fonctionnalité `testing`), pas en dépendance normale ; `domain` n'accepte qu'`unicode-normalization` hors tests ;
#   std::fs, std::process, std::net, std::os::<système>::net et les `use std::{…}` groupés (sur une ou plusieurs
#   lignes) échouent hors d'infrastructure, passent dans infrastructure ; un commentaire n'en est pas une citation ;
#   une exception motivée passe ; une exception périmée, sans raison ou d'un effet inconnu échoue ;
#   le vrai dépôt est conforme ; la barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

# crate <nom> [dépendances de Cargo.toml…] : une crate du faux dépôt, avec une source vide.
crate() {
  local name=$1; shift
  mkdir -p "$work/crates/$name/src"
  { printf '[package]\nname = "%s"\nversion = "0.1.0"\nedition = "2024"\n' "$name"
    [ "$#" -eq 0 ] || printf '%s\n' "$@"; } > "$work/crates/$name/Cargo.toml"
  : > "$work/crates/$name/src/lib.rs"
}
# Le graphe permis, sans effet.
valid_workspace() {
  rm -rf "$work/crates" "$work/scripts"
  mkdir -p "$work/scripts"
  printf '[workspace]\nresolver = "3"\nmembers = ["crates/*"]\n' > "$work/Cargo.toml"
  crate domain '[dependencies]' 'unicode-normalization = "0.1"' '[dev-dependencies]' 'proptest = "1"'
  crate application '[dependencies]' 'domain = { path = "../domain" }'
  crate infrastructure '[dependencies]' 'domain = { path = "../domain" }' 'application = { path = "../application" }' \
    '[dev-dependencies]' 'application = { path = "../application" }'
  crate api '[dependencies]' 'domain = { path = "../domain" }' 'application = { path = "../application" }'
  crate app '[dependencies]' 'api = { path = "../api" }' 'application = { path = "../application" }' 'infrastructure = { path = "../infrastructure" }'
}
check() { GRAPHE_RACINE=$work "$ROOT/scripts/controle-graphe-crates.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
# source <crate> <fichier> <contenu> : écrit un fichier source dans une crate du faux dépôt.
source_file() { mkdir -p "$(dirname "$work/crates/$1/$2")"; printf '%s\n' "$3" > "$work/crates/$1/$2"; }
exceptions() { printf '%s\n' "$@" > "$work/scripts/graphe-des-crates-exceptions.txt"; }

valid_workspace
expect_ok "graphe permis"

# 1. Les liaisons.
valid_workspace; crate api '[dependencies]' 'domain = { path = "../domain" }' 'application = { path = "../application" }' 'infrastructure = { path = "../infrastructure" }'
expect_ko "api -> infrastructure" "liaison interdite : api dépend de infrastructure"
valid_workspace; crate api '[dependencies]' 'domain = { path = "../domain" }' '[dev-dependencies]' 'infrastructure = { path = "../infrastructure" }'
expect_ko "api -> infrastructure en dépendance de test" "api dépend de infrastructure (dev)"
valid_workspace; crate application '[dependencies]' 'domain = { path = "../domain" }' 'infrastructure = { path = "../infrastructure" }'
expect_ko "application -> infrastructure" "application dépend de infrastructure"
valid_workspace; crate application '[dependencies]' 'api = { path = "../api" }'
expect_ko "application -> api" "application dépend de api"
valid_workspace; crate infrastructure '[dependencies]' 'api = { path = "../api" }' 'domain = { path = "../domain" }'
expect_ko "infrastructure -> api" "infrastructure dépend de api"
valid_workspace; crate domain '[dependencies]' 'application = { path = "../application" }'
expect_ko "domain -> application" "domain dépend de application"
valid_workspace; crate api '[dependencies]' 'domain = { path = "../domain" }' 'application = { path = "../application" }' \
  '[features]' 'testing = []' '[dev-dependencies]' 'api = { path = ".", features = ["testing"] }'
expect_ok "une crate se prend elle-même en dépendance de test"
valid_workspace; crate api '[dependencies]' 'domain = { path = "../domain" }' 'application = { path = "../application" }' \
  '[dev-dependencies]' 'api = { path = "." }' 'infrastructure = { path = "../infrastructure" }'
expect_ko "la dépendance de test sur soi n'ouvre pas les autres crates" "api dépend de infrastructure (dev)"
valid_workspace; crate domain '[dependencies]' 'unicode-normalization = "0.1"' 'serde = "1"'
expect_ko "domain -> serde" "domain dépend de serde"
valid_workspace; crate domain '[dependencies]' 'unicode-normalization = "0.1"' '[build-dependencies]' 'cc = "1"'
expect_ko "domain -> dépendance de construction" "domain dépend de cc (build)"
valid_workspace; crate domain '[dependencies]' 'unicode-normalization = "0.1"' '[dev-dependencies]' 'proptest = "1"' 'tempfile = "3"'
expect_ok "domain : dépendances de test libres"
valid_workspace; crate app '[dependencies]' 'api = { path = "../api" }' 'domain = { path = "../domain" }' 'infrastructure = { path = "../infrastructure" }'
expect_ok "app tire tout le projet"
valid_workspace; crate extra
expect_ko "crate inconnue du graphe" "la crate « extra » n'est pas dans le graphe permis"

# 2. Les effets système.
for effect in fs process net; do
  valid_workspace; source_file api src/a.rs "fn f() { let _ = std::$effect::x(); }"
  expect_ko "std::$effect dans api" "std::$effect hors de la crate infrastructure : crates/api/src/a.rs:1"
done
valid_workspace; source_file domain src/a.rs 'fn f() {
    let _ = std::fs::read("x");
}'
expect_ko "numéro de ligne" "crates/domain/src/a.rs:2"
valid_workspace; source_file application src/a.rs 'use std::{io, fs};'
expect_ko "use groupé sur une ligne" "std::fs hors de la crate infrastructure : crates/application/src/a.rs"
valid_workspace; source_file application src/a.rs 'use std::{
    io::{self, Read},
    process,
};'
expect_ko "use groupé sur plusieurs lignes" "std::process hors de la crate infrastructure : crates/application/src/a.rs"
valid_workspace; source_file api src/a.rs 'use std::os::unix::net::UnixStream;'
expect_ko "std::os::unix::net" "std::net hors de la crate infrastructure : crates/api/src/a.rs:1"
valid_workspace; source_file api tests/ipc.rs 'fn t() { std::fs::write("a", "b").unwrap(); }'
expect_ko "effet dans un test d'intégration" "crates/api/tests/ipc.rs:1"
valid_workspace; source_file infrastructure src/a.rs 'use std::fs; use std::process::Command; use std::{net, io};'
expect_ok "effets dans infrastructure"
valid_workspace; source_file api src/a.rs '// std::fs::read dans un commentaire
//! std::process aussi
use std::path::Path;
use std::{io, thread};
let net_value = 1; let profs = "std::filesystem";'
expect_ok "commentaires, mots voisins et autres modules de std"

# 3. Les exceptions.
valid_workspace; source_file app src/a.rs 'fn f() { std::process::exit(1); }'
exceptions '# commentaire' '' 'crates/app/src/a.rs | process | assemblage : code de sortie'
expect_ok "exception motivée"
exceptions 'crates/app/src/a.rs | fs | pas le bon effet'
expect_ko "exception d'un autre effet" "std::process hors de la crate infrastructure : crates/app/src/a.rs:1"
valid_workspace; source_file app src/a.rs 'fn f() { std::process::exit(1); }'
exceptions 'crates/app/src/a.rs | process | raison' 'crates/app/src/b.rs | fs | raison'
expect_ko "exception périmée (fichier sans citation)" "exception périmée : crates/app/src/b.rs ne cite plus std::fs"
exceptions 'crates/app/src/a.rs | process |'
expect_ko "exception sans raison" "la raison manque"
exceptions 'crates/app/src/a.rs | env | raison'
expect_ko "exception d'un effet inconnu" "l'effet doit être fs, process ou net"
valid_workspace
exceptions 'crates/app/src/a.rs | process | raison'
expect_ko "exception sans citation" "exception périmée"

# 4. Le vrai dépôt, et la barrière.
scripts/controle-graphe-crates.sh >/dev/null || fail "le dépôt ne respecte pas le graphe des crates ou les effets système"
grep -q 'scripts/controle-graphe-crates.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas scripts/controle-graphe-crates.sh"
grep -q 'scripts/test-controle-graphe-crates.sh' scripts/ci.sh || fail "scripts/ci.sh ne joue pas les preuves du contrôle du graphe"
printf '✓ contrôle du graphe des crates : preuves réussies\n'
