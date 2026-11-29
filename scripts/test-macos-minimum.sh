#!/usr/bin/env bash
# Preuves du macOS minimum de l'application (fiche 0115, doc/specs/mac-intel-et-macos-13.md) :
#   la configuration déclare macOS 13.0 pour Rust et ses dépendances (MACOSX_DEPLOYMENT_TARGET dans
#   .cargo/config.toml) et pour le refus d'ouverture par macOS (bundle.macOS.minimumSystemVersion dans
#   crates/app/tauri.conf.json) ; les assistants Swift se compilent pour un minimum qui n'est pas plus haut.
set -euo pipefail
cd "$(dirname "$0")/.."
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

readonly MINIMUM=13.0

# Configuration de Cargo : la valeur de MACOSX_DEPLOYMENT_TARGET dans la section [env].
deployment=$(awk '/^\[/ { inside = ($0 == "[env]") } inside && /^MACOSX_DEPLOYMENT_TARGET/ { gsub(/.*=[[:space:]]*"|".*/, ""); print; exit }' .cargo/config.toml)
[ "$deployment" = "$MINIMUM" ] || fail ".cargo/config.toml : MACOSX_DEPLOYMENT_TARGET doit valoir « $MINIMUM » dans [env] (trouvé « $deployment »)"

# Configuration de Tauri : le macOS minimum que macOS vérifie à l'ouverture.
declared=$(jq -r '.bundle.macOS.minimumSystemVersion // ""' crates/app/tauri.conf.json)
[ "$declared" = "$MINIMUM" ] || fail "crates/app/tauri.conf.json : bundle.macOS.minimumSystemVersion doit valoir « $MINIMUM » (trouvé « $declared »)"

# Les assistants Swift : leur minimum (crates/app/build.rs, OLDEST_MACOS) ne dépasse pas celui de l'application.
helpers=$(sed -n -E 's/^const OLDEST_MACOS: &str = "([0-9.]+)";.*/\1/p' crates/app/build.rs)
[ -n "$helpers" ] || fail "crates/app/build.rs : OLDEST_MACOS introuvable"
[ "$(printf '%s\n%s\n' "$helpers" "$MINIMUM" | sort -V | tail -n 1)" = "$MINIMUM" ] \
  || fail "crates/app/build.rs : les assistants Swift demandent macOS $helpers, plus haut que $MINIMUM"

printf '✓ macOS minimum : tous les cas passent\n'
