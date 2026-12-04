#!/usr/bin/env bash
# Dérive du projet (doc/developpement/derive.md, fiche 0168) : mesure reproductible du dépôt, avertissement seulement.
#   scripts/mesure-derive.sh [--racine DIR] [--json | --ecrire-reference | --avertir]
# La logique est dans scripts/lib/mesure-derive.mjs ; preuves : scripts/test-mesure-derive.sh.
set -euo pipefail
exec node "$(dirname "$0")/lib/mesure-derive.mjs" "$@"
