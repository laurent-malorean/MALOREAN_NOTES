#!/usr/bin/env bash
# Cas de scripts/doublons-textes.mjs (et de scripts/lib/doublons-textes.mjs) sur un petit catalogue fabriqué : les
# textes identiques répétés sont repérés (casse et ponctuation comprises), ceux qui diffèrent ne le sont pas, les
# fichiers que lit un autre programme sont laissés. Lancé par scripts/ci.sh quand l'un d'eux change.
set -euo pipefail
cd "$(dirname "$0")"
readonly SCRIPT=./doublons-textes.mjs
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/locales/fr" "$work/locales/en"
cat > "$work/locales/fr/commun.ftl" <<'FTL'
commun-fermer = Fermer
commun-ok = Valider
FTL
cat > "$work/locales/fr/crm.ftl" <<'FTL'
crm-fermer = Fermer
crm-annuler = Annuler
crm-casse = fermer
crm-ponctuation = Fermer.
crm-exportee = « { $titre } » exportée
crm-autre-parametre = « { $nom } » exportée
FTL
cat > "$work/locales/fr/notes.ftl" <<'FTL'
notes-fermer = Fermer
notes-annuler = Annuler
notes-exportee = « { $titre } » exportée
notes-long = Une phrase de plus de trois mots
FTL
cat > "$work/locales/fr/menus.ftl" <<'FTL'
menus-long = Une phrase de plus de trois mots
FTL
cat > "$work/locales/fr/erreurs.ftl" <<'FTL'
erreurs-fermer = Fermer
FTL
printf 'commun-fermer = Close\ncommun-ok = Validate\n' > "$work/locales/en/commun.ftl"

out=$(node "$SCRIPT" --racine "$work")
has() { printf '%s' "$out" | grep -qF -- "$1" || { printf '%s\n' "$out"; fail "la sortie devrait contenir « $1 »"; }; }
hasnt() { if printf '%s' "$out" | grep -qF -- "$1"; then printf '%s\n' "$out"; fail "la sortie ne devrait pas contenir « $1 »"; fi; }

has '3× « Fermer » (1 mot) : commun-fermer, crm-fermer, notes-fermer'
has '2× « Annuler » (1 mot) : crm-annuler, notes-annuler'
has '2× « « {…} » exportée » (2 mots) : crm-exportee, notes-exportee'
has '2× « Une phrase de plus de trois mots » (7 mots) : menus-long, notes-long'
hasnt 'crm-casse'
hasnt 'crm-ponctuation'
hasnt 'crm-autre-parametre'
hasnt 'commun-ok'
hasnt 'erreurs-fermer'
hasnt 'Close'

short=$(node "$SCRIPT" --racine "$work" --courts)
printf '%s' "$short" | grep -qF 'Fermer' || fail "--courts garde les textes de moins de 3 mots"
if printf '%s' "$short" | grep -qF 'plus de trois'; then fail "--courts écarte les textes de 3 mots et plus"; fi

printf '%s' "$(node "$SCRIPT" --racine "$work" --langue en)" | grep -qF 'aucun doublon' || fail "une langue sans doublon le dit"
rm -rf "$work/locales"
printf '%s' "$(node "$SCRIPT" --racine "$work")" | grep -qF 'aucun doublon' || fail "pas de catalogue : aucun doublon"
printf '✓ doublons-textes : tous les cas passent\n'
