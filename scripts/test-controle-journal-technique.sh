#!/usr/bin/env bash
# Preuves de scripts/controle-journal-technique.sh (fiche 0153), jouées sur un faux dépôt rangé dans un dossier temporaire
# (JOURNAL_RACINE) : un événement avec un champ permis (`operation`, `result`, `code`, `cause`, `version`, `duration_ms`) passe, sur une ou
# plusieurs lignes ; une erreur entière (`%error`), un champ inconnu (`path`, `title`), une valeur dans le message (`{}`) ou un
# message qui n'est pas une chaîne échouent, avec leur numéro de ligne ; les commentaires, un module de tests, `*_tests.rs`,
# `tests.rs`, `testing/` et `tests/` passent ; un span (`…_span!`) ne porte que le champ `correlation` (fiche 0167), `#[instrument]` et `span!` sont refusés ; un abonné `tracing` installé à la main (`subscriber::with_default`, `set_default`) échoue, partout sauf dans `testing/events.rs` ; le diagnostic local (fiche 0169) exige sa preuve de confidentialité ; le vrai dépôt est conforme ; la barrière joue ce contrôle.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

check() { JOURNAL_RACINE=$work "$ROOT/scripts/controle-journal-technique.sh" 2>&1; }
expect_ok() { out=$(check) || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }
source_file() { mkdir -p "$(dirname "$work/crates/$1/$2")"; printf '%s\n' "$3" > "$work/crates/$1/$2"; }
clean() { rm -rf "$work/crates"; mkdir -p "$work/crates"; }

clean
expect_ok "dépôt sans événement"

# 1. Ce qui est permis.
clean; source_file api src/a.rs 'fn f() { tracing::warn!(operation = "save", result = "failed", code = key, cause = %e, "enregistrement refusé"); }'
expect_ok "champs permis"
clean; source_file api src/a.rs 'fn f() {
    tracing::info!(
        operation = "start",
        version = env!("CARGO_PKG_VERSION"),
        "démarrage"
    );
}'
expect_ok "appel sur plusieurs lignes"
clean; source_file api src/a.rs 'fn f() { tracing::debug!("rien à dire"); }'
expect_ok "message seul"
clean; source_file api src/a.rs 'fn f() { tracing::warn!(cause = %format!("a, {}", b), "virgule dans une valeur"); }'
expect_ok "virgule dans une parenthèse"

# 2. Ce qui est refusé.
clean; source_file application src/a.rs 'fn f() { tracing::warn!(%error, "échec"); }'
expect_ko "erreur entière" "crates/application/src/a.rs:1: champ non permis « error »"
clean; source_file infrastructure src/a.rs 'fn f() { tracing::info!(path = %p, "ouvert"); }'
expect_ko "chemin" "champ non permis « path »"
clean; source_file api src/a.rs 'fn f() { tracing::warn!(operation = "save", title, "x"); }'
expect_ko "titre" "champ non permis « title »"
clean; source_file api src/a.rs 'fn f() { tracing::warn!(?error, "x"); }'
expect_ko "erreur en debug" "champ non permis « error »"
clean; source_file api src/a.rs 'fn f() { tracing::error!("échec de {}", name); }'
expect_ko "valeur dans le message" "aucun argument après le message"
clean; source_file api src/a.rs 'fn f() { tracing::error!("échec de {name}"); }'
expect_ko "valeur dans le message" "le message ne doit contenir aucune valeur"
clean; source_file api src/a.rs 'fn f() { tracing::warn!(operation = "x", message); }'
expect_ko "message qui n est pas une chaîne" "le message doit être une phrase fixe"
clean; source_file api src/a.rs 'fn f() {
    tracing::warn!(
        operation = "x",
        note = %name,
        "x"
    );
}'
expect_ko "champ inconnu sur plusieurs lignes" "crates/api/src/a.rs:2: champ non permis « note »"

# 2 bis. La durée d une opération lente est un champ permis (fiche 0167).
clean; source_file api src/a.rs 'fn f() { tracing::warn!(operation = "save-note", result = "slow", duration_ms = 600_u64, "opération lente"); }'
expect_ok "durée en millisecondes"

# 2 ter. Les spans : seul le numéro de corrélation (fiche 0167).
clean; source_file api src/a.rs 'fn f() { tracing::error_span!("correlation", correlation = number).in_scope(work); }'
expect_ok "span de corrélation"
clean; source_file api src/a.rs 'fn f() {
    tracing::error_span!(
        "correlation",
        correlation = number
    )
    .in_scope(work);
}'
expect_ok "span sur plusieurs lignes"
clean; source_file api src/a.rs 'fn f() { tracing::info_span!("save", title = %title).in_scope(work); }'
expect_ko "span avec un titre" "crates/api/src/a.rs:1: champ de span non permis « title »"
clean; source_file api src/a.rs 'fn f() { tracing::warn_span!("save", correlation = n, path = %p); }'
expect_ko "span avec un chemin" "champ de span non permis « path »"
clean; source_file api src/a.rs 'fn f() { tracing::debug_span!(name, correlation = n); }'
expect_ko "span au nom qui n est pas une chaîne" "le nom du span doit être une phrase fixe"
clean; source_file api src/a.rs 'fn f() { tracing::span!(tracing::Level::INFO, "x"); }'
expect_ko "macro span!" "span! non permis"
clean; source_file api src/a.rs '#[tracing::instrument]
fn f(title: &str) {}'
expect_ko "instrument" "instrument non permis"
clean; source_file api src/a.rs 'fn f() {}
#[cfg(test)]
mod tests {
    fn g() { tracing::info_span!("x", title = "t"); }
}'
expect_ok "span dans un module de tests"

# 3. Ce qui n est pas du code de production.
clean; source_file api src/a.rs '// tracing::warn!(%error, "x") dans un commentaire
fn f() {}'
expect_ok "commentaire"
clean; source_file api src/a.rs 'fn f() {}
#[cfg(test)]
mod tests {
    fn g() { tracing::warn!(%error, "x"); }
}'
expect_ok "module de tests"
clean; source_file api src/a_tests.rs 'fn g() { tracing::warn!(%error, "x"); }'
expect_ok "fichier _tests.rs"
clean; source_file application src/testing/a.rs 'fn g() { tracing::warn!(%error, "x"); }'
expect_ok "dossier testing"
clean; source_file api tests/a.rs 'fn g() { tracing::warn!(%error, "x"); }'
expect_ok "dossier tests"

# 4. Les abonnés `tracing` installés à la main (tests compris), sauf dans `testing/events.rs`.
clean; source_file api tests/a.rs 'fn g() { application::testing::with_subscriber(s, || {}); }'
expect_ok "abonné installé par le contrôle commun"
clean; source_file api tests/a.rs 'fn g() { tracing::subscriber::with_default(s, || {}); }'
expect_ko "abonné à la main dans un test" "crates/api/tests/a.rs:1 : abonné installé à la main"
clean; source_file infrastructure src/a_tests.rs 'fn g() {
    let _guard = tracing::subscriber::set_default(s);
}'
expect_ko "abonné gardé à la main" "crates/infrastructure/src/a_tests.rs:2 : abonné installé à la main"
clean; source_file api tests/a.rs '// tracing::subscriber::with_default(s, f) dans un commentaire
fn g() {}'
expect_ok "commentaire"
clean; source_file application src/testing/events.rs 'fn g() { tracing::subscriber::with_default(s, work) }'
expect_ok "le fichier de l'abonné commun"

# 4 bis. Le diagnostic local ne se livre pas sans sa preuve de confidentialité (fiche 0169).
clean; source_file domain src/diagnostic.rs 'pub fn render_diagnostic() {}'
expect_ko "diagnostic sans preuve" "la preuve de confidentialité crates/app/tests/diagnostic_privacy.rs"
clean; source_file domain src/diagnostic.rs 'pub fn render_diagnostic() {}'
source_file app tests/diagnostic_privacy.rs '#[test] fn autre_chose() {}'
expect_ko "diagnostic avec une autre preuve" "nothing_personal_reaches_the_diagnostic"
clean; source_file domain src/diagnostic.rs 'pub fn render_diagnostic() {}'
source_file app tests/diagnostic_privacy.rs '#[test] fn nothing_personal_reaches_the_diagnostic() {}'
expect_ok "diagnostic avec sa preuve"

# 5. Le vrai dépôt, et la barrière.
"$ROOT/scripts/controle-journal-technique.sh" || fail "le dépôt n'est pas conforme"
grep -q 'scripts/controle-journal-technique.sh' "$ROOT/scripts/ci.sh" || fail "la barrière ne joue pas le contrôle"
grep -q 'scripts/test-controle-journal-technique.sh' "$ROOT/scripts/ci.sh" || fail "la barrière ne joue pas ses preuves"
printf '✓ contrôle du journal technique : preuves jouées\n'
