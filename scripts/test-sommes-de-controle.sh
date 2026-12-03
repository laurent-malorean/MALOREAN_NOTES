#!/usr/bin/env bash
# Preuves de scripts/sommes-de-controle.sh (fiche 0165), jouées sur de faux .dmg rangés dans un dossier temporaire :
#   le fichier MALOREAN-Notes-<numéro>-SHA256.txt est écrit dans le dossier, une ligne `somme  nom` par .dmg (format
#   de `shasum -a 256`, trié par nom), ses sommes sont celles des fichiers et `shasum -a 256 -c` les relit ; son chemin
#   est écrit sur la sortie ; un autre fichier du dossier n'y figure pas, et le relancer donne le même fichier ;
#   un dossier absent ou sans .dmg, un numéro qui n'est pas Majeur.mineur.correctif, un .dmg dont le nom n'est pas
#   MALOREAN-Notes-<numéro>-<architecture>.dmg, des arguments en trop ou en moins -> échec lisible, sans fichier de
#   sommes laissé ; le travail GitHub joue ce script sur les .dmg téléchargés avant de créer la Release (sa forme est
#   vérifiée par scripts/test-version-coherente.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

run() { scripts/sommes-de-controle.sh "$@" 2>&1; }
expect_ko() {
  local raison=$1 out
  shift
  if out=$(run "$@"); then fail "$raison : devrait échouer"; fi
  printf '%s' "$out" | grep -q -- "$raison" || fail "raison attendue « $raison », reçu « $out »"
}
sum_of() { shasum -a 256 "$1" | cut -d' ' -f1; }

# 1. deux .dmg et un autre fichier
dir=$work/livraison
mkdir "$dir"
printf 'contenu apple silicon\n' > "$dir/MALOREAN-Notes-1.2.3-aarch64.dmg"
printf 'contenu intel\n' > "$dir/MALOREAN-Notes-1.2.3-x86_64.dmg"
printf 'notes de la release\n' > "$dir/notes.md"
out=$(run "$dir") || fail "deux .dmg : $out"
file=$dir/MALOREAN-Notes-1.2.3-SHA256.txt
[ "$out" = "$file" ] || fail "la sortie doit être le chemin du fichier de sommes : « $out »"
[ -f "$file" ] || fail "le fichier de sommes n'existe pas"
[ "$(wc -l < "$file" | tr -d ' ')" = 2 ] || fail "une ligne par .dmg : $(cat "$file")"
expected=$(printf '%s  MALOREAN-Notes-1.2.3-aarch64.dmg\n%s  MALOREAN-Notes-1.2.3-x86_64.dmg\n' \
  "$(sum_of "$dir/MALOREAN-Notes-1.2.3-aarch64.dmg")" "$(sum_of "$dir/MALOREAN-Notes-1.2.3-x86_64.dmg")")
[ "$(cat "$file")" = "$expected" ] || fail "contenu inattendu : $(cat "$file")"
grep -Eq '^[0-9a-f]{64}  MALOREAN-Notes-1\.2\.3-aarch64\.dmg$' "$file" || fail "format « somme  nom » (deux espaces)"
[ "$(cut -d' ' -f1 "$file" | sort -u | wc -l | tr -d ' ')" = 2 ] || fail "deux .dmg différents : deux sommes différentes"
grep -q "notes.md\|SHA256" "$file" && fail "seuls les .dmg figurent dans le fichier de sommes"
(cd "$dir" && shasum -a 256 -c "MALOREAN-Notes-1.2.3-SHA256.txt" >/dev/null) || fail "shasum -a 256 -c doit relire le fichier"

# 2. un .dmg modifié ne passe plus la relecture
printf 'autre contenu\n' > "$dir/MALOREAN-Notes-1.2.3-x86_64.dmg"
if (cd "$dir" && shasum -a 256 -c "MALOREAN-Notes-1.2.3-SHA256.txt" >/dev/null 2>&1); then
  fail "un .dmg modifié doit faire échouer la relecture"
fi

# 3. relancer remplace le fichier, sans l'y inclure
run "$dir" >/dev/null || fail "relance"
[ "$(wc -l < "$file" | tr -d ' ')" = 2 ] || fail "la relance ne doit pas ajouter de ligne : $(cat "$file")"
(cd "$dir" && shasum -a 256 -c "MALOREAN-Notes-1.2.3-SHA256.txt" >/dev/null) || fail "la relance doit refléter le .dmg modifié"

# 4. un seul .dmg
one=$work/un
mkdir "$one"
printf 'seul\n' > "$one/MALOREAN-Notes-0.10.0-aarch64.dmg"
run "$one" >/dev/null || fail "un seul .dmg"
[ "$(wc -l < "$one/MALOREAN-Notes-0.10.0-SHA256.txt" | tr -d ' ')" = 1 ] || fail "une ligne pour un .dmg"

# 5. échecs lisibles, sans fichier de sommes laissé
none=$work/vide
mkdir "$none"
printf 'x\n' > "$none/notes.md"
expect_ko "aucun .dmg" "$none"
ls "$none" | grep -q SHA256 && fail "aucun fichier de sommes ne doit rester sans .dmg"
expect_ko "dossier introuvable" "$work/absent"
bad=$work/mauvais
mkdir "$bad"
printf 'x\n' > "$bad/Autre-1.2.3-aarch64.dmg"
expect_ko "n'est pas de la forme MALOREAN-Notes-<numéro>-<architecture>.dmg" "$bad"
ls "$bad" | grep -q SHA256 && fail "aucun fichier de sommes ne doit rester après un nom refusé"
mixed=$work/melange
mkdir "$mixed"
printf 'a\n' > "$mixed/MALOREAN-Notes-1.2.3-aarch64.dmg"
printf 'b\n' > "$mixed/MALOREAN-Notes-1.2.4-x86_64.dmg"
expect_ko "numéros différents : 1.2.3, 1.2.4" "$mixed"
ls "$mixed" | grep -q SHA256 && fail "aucun fichier de sommes ne doit rester avec deux numéros"
# Le numéro vient du nom des .dmg : il n'est pas un argument.
expect_ko "usage"
expect_ko "usage" "$dir" "autre"
# Un .dmg dont le numéro est incomplet ou porte un suffixe est refusé.
for name in MALOREAN-Notes-1.2-aarch64.dmg MALOREAN-Notes-v1.2.3-aarch64.dmg MALOREAN-Notes-1.2.3-beta-aarch64.dmg MALOREAN-Notes-1.2.3-.dmg; do
  odd=$work/odd
  rm -rf "$odd"
  mkdir "$odd"
  printf 'x\n' > "$odd/$name"
  expect_ko "n'est pas de la forme" "$odd"
done
printf '✓ sommes-de-controle : tous les cas passent\n'
