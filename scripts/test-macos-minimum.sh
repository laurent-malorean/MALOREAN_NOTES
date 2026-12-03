#!/usr/bin/env bash
# Preuves du macOS minimum de l'application (fiche 0115, doc/specs/mac-intel-et-macos-13.md) :
#   la configuration déclare macOS 13.0 pour Rust et ses dépendances (MACOSX_DEPLOYMENT_TARGET dans
#   .cargo/config.toml) et pour le refus d'ouverture par macOS (bundle.macOS.minimumSystemVersion dans
#   crates/app/tauri.conf.json) ; les assistants Swift se compilent pour un minimum qui n'est pas plus haut ;
#   le contrôle de la construction (scripts/controle-macos-minimum.sh), joué sur de vrais petits programmes
#   compilés ici pour chaque macOS minimum et chaque architecture : réussit pour 13.0 ou moins, échoue pour plus
#   haut, pour une autre architecture, pour un programme universel, pour un assistant absent ou qui n'est pas un
#   programme macOS ; il est joué par scripts/essai-application.sh (construction locale) et par
#   .github/workflows/application.yml (construction sur GitHub).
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

# Le contrôle de la construction, sur de vrais programmes : une application factice a le programme de l'application
# et les deux assistants Swift dans Contents/MacOS.
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
printf 'int main(void) { return 0; }\n' > "$work/petit.c"
command -v cc >/dev/null || fail "cc manque : impossible de compiler les petits programmes des preuves"

# build <dossier> <nom> <architecture : arm64|x86_64|universal> <macOS minimum>
build() {
  local flags
  case $3 in
    universal) flags="-arch arm64 -arch x86_64" ;;
    *) flags="-arch $3" ;;
  esac
  mkdir -p "$1"
  # motif : `flags` contient deux options (`-arch arm64 -arch x86_64`) : elles doivent se découper en mots à l'appel.
  # shellcheck disable=SC2086
  cc $flags -mmacosx-version-min="$4" "$work/petit.c" -o "$1/$2" 2>/dev/null || fail "compilation de $2 ($3, macOS $4)"
}
# application <nom> <architecture> <minimum du programme> <minimum des assistants> : une application factice.
application() {
  local macos=$work/$1/Contents/MacOS
  build "$macos" malorean-notes "$2" "$3"
  build "$macos" malorean-writing "$2" "$4"
  build "$macos" malorean-voice "$2" "$4"
}
control() { scripts/controle-macos-minimum.sh "$@" 2>&1; }
expect_ok() { out=$(control "${@:2}") || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(control "${@:3}"); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }

application arm13 arm64 13.0 12.0
expect_ok "Apple Silicon, programme 13.0, assistants 12.0" aarch64 "$work/arm13"
expect_ok "le dossier Contents/MacOS se donne aussi" aarch64 "$work/arm13/Contents/MacOS"
application arm13b arm64 13.0 13.0
expect_ok "assistants à 13.0 exactement" aarch64 "$work/arm13b"
application x86 x86_64 13.0 12.0
expect_ok "Intel, programme 13.0, assistants 12.0" x86_64 "$work/x86"
application x86_old x86_64 10.15 10.15
expect_ok "plus ancien que 13.0 : permis" x86_64 "$work/x86_old"
application arm14 arm64 14.0 12.0
expect_ko "programme à 14.0" "malorean-notes : macOS minimum 14.0" aarch64 "$work/arm14"
application helper14 arm64 13.0 14.0
expect_ko "assistant d'écriture à 14.0" "malorean-writing : macOS minimum 14.0" aarch64 "$work/helper14"
expect_ko "assistant de saisie vocale à 14.0" "malorean-voice : macOS minimum 14.0" aarch64 "$work/helper14"
application big arm64 13.1 12.0
expect_ko "13.1 est plus haut que 13.0" "macOS minimum 13.1" aarch64 "$work/big"
application arm_for_intel arm64 13.0 12.0
expect_ko "programmes Apple Silicon pour la version Intel" "malorean-notes : architecture arm64, attendue x86_64" x86_64 "$work/arm_for_intel"
expect_ko "programmes Intel pour la version Apple Silicon" "malorean-voice : architecture x86_64, attendue arm64" aarch64 "$work/x86"
application mixed x86_64 13.0 12.0
build "$work/mixed/Contents/MacOS" malorean-writing arm64 12.0
expect_ko "un seul assistant d'une autre architecture" "malorean-writing : architecture arm64, attendue x86_64" x86_64 "$work/mixed"
application uni arm64 13.0 12.0
build "$work/uni/Contents/MacOS" malorean-notes universal 13.0
expect_ko "programme universel" "malorean-notes : architecture x86_64 arm64, attendue arm64" aarch64 "$work/uni"
application missing arm64 13.0 12.0
rm -f -- "$work/missing/Contents/MacOS/malorean-voice"
expect_ko "assistant absent" "malorean-voice : absent" aarch64 "$work/missing"
application stand_in arm64 13.0 12.0
printf '#!/bin/sh\nexit 1\n' > "$work/stand_in/Contents/MacOS/malorean-writing"
expect_ko "assistant de remplacement (swiftc absent à la construction)" "malorean-writing : pas un programme macOS" aarch64 "$work/stand_in"
expect_ko "dossier absent" "introuvable" aarch64 "$work/nulle-part"
expect_ko "architecture inconnue" "architecture « ppc »" ppc "$work/arm13"
expect_ko "arguments manquants" "usage" aarch64
application all_wrong x86_64 15.0 15.0
out=$(control aarch64 "$work/all_wrong") && fail "tout faux : devrait échouer"
[ "$(printf '%s\n' "$out" | grep -c '✗')" -ge 6 ] || fail "tout faux : chaque défaut doit être rapporté (reçu « $out »)"
control aarch64 "$work/arm13" | grep -q '✓' || fail "le succès doit être dit"

# La construction locale (essai de l'application) fait passer l'application construite par ce contrôle.
grep -q "scripts/controle-macos-minimum.sh" scripts/essai-application.sh || fail "scripts/essai-application.sh ne joue pas le contrôle"
# Le travail de fabrication GitHub aussi (sa forme est vérifiée par scripts/test-version-coherente.sh).
grep -q "scripts/controle-macos-minimum.sh" .github/workflows/application.yml || fail "le travail de fabrication GitHub ne joue pas le contrôle"

printf '✓ macOS minimum : tous les cas passent\n'
