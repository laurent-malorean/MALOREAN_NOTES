#!/usr/bin/env bash
# Un seul composant bouton (fiche 0164, doc/developpement/design-system.md § 4.1) : un bouton créé à la main oublie
# tôt ou tard son type, son nom pour lecteur d'écran ou sa bulle d'aide. Ce contrôle refuse, dans les fichiers de code
# de `ui/src/` (tests `*.test.ts` et le composant `ui/src/components/base/button.ts` exceptés, lignes de commentaire
# exclues), toute création directe d'un bouton :
#   - un appel dont le premier argument est la balise `"button"` (`document.createElement("button")`, `h("button", …)`,
#     un `element("button", …)` local…), sauf les fonctions qui cherchent sans créer (`querySelector`,
#     `querySelectorAll`, `closest`, `matches`, `find`, `findAll`, `getElementsByTagName`), y compris quand l'appel
#     s'ouvre en fin de ligne et que la balise commence la ligne suivante (`h(` puis `"button",`) ;
#   - une balise `<button` écrite dans un gabarit HTML.
# Seules les créations écrites une à une, avec leur motif, dans scripts/boutons-exceptions.txt le peuvent (une ligne par
# création : « fichier | motif ») ; un fichier qui a moins de créations que de lignes d'exception est refusé
# (exception périmée), un fichier qui en a plus aussi.
#
# Le nombre d'exceptions ne peut que diminuer : il est comparé à celui du même fichier au point de départ de la
# branche (`git merge-base HEAD main` ; sur `main`, le dernier commit). Plus simple et plus sûr qu'un plafond écrit
# dans le fichier, qu'on pourrait relever dans le même commit : la référence vient de Git, pas du fichier qu'on
# modifie. Sans Git ou sans fichier de référence (première version), cette comparaison est sautée, et le dit.
#
#   scripts/controle-boutons.sh
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible (fichier:ligne: texte).
# BOUTONS_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-boutons.sh).
# BOUTONS_EXCEPTIONS : fichier des exceptions (par défaut scripts/boutons-exceptions.txt sous la racine).
# BOUTONS_BRANCHE : branche principale (par défaut main).
set -euo pipefail
ROOT=${BOUTONS_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${BOUTONS_EXCEPTIONS:-$ROOT/scripts/boutons-exceptions.txt}
BRANCH=${BOUTONS_BRANCHE:-main}
COMPONENT=ui/src/components/base/button.ts
readonly ROOT EXCEPTIONS BRANCH COMPONENT

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

# Les créations directes : une ligne « fichier<TAB>ligne<TAB>texte » par création.
find_creations() {
  [ -d "$ROOT/ui/src" ] || return 0
  find "$ROOT/ui/src" -name '*.ts' -not -name '*.test.ts' -not -path "$ROOT/$COMPONENT" | sort | while read -r file; do
    perl -ne '
      BEGIN { $root = shift; $opened = ""; }
      ($name = $ARGV) =~ s/^\Q$root\E//;
      $opened = "", next if /^\s*(\/\/|\/?\*)/;
      my $line = $_; chomp $line; (my $shown = $line) =~ s/^\s+//; $shown = substr($shown, 0, 90) . "…" if length($shown) > 90;
      my $search = qr/^(querySelector|querySelectorAll|closest|matches|find|findAll|getElementsByTagName)$/;
      # Un appel ouvert en fin de ligne précédente (`h(`), dont la balise `"button"` commence cette ligne.
      print "$name\t$.\t$shown\n" if $opened ne "" && $opened !~ $search && $line =~ /^\s*["\x27`]button["\x27`]/;
      $opened = $line =~ /([A-Za-z_\$][\w\$]*)\(\s*$/ ? $1 : "";
      while ($line =~ /([A-Za-z_\$][\w\$]*)\(\s*["\x27`]button["\x27`]/g) {
        next if $1 =~ $search;
        print "$name\t$.\t$shown\n";
      }
      while ($line =~ /<button\b/g) { print "$name\t$.\t$shown\n"; }
    ' "$ROOT/" "$file"
  done
}

# Les exceptions d'un fichier d'exceptions : « fichier<TAB>motif », lignes vides et `#` ignorées.
read_exceptions() {
  grep -vE '^[[:space:]]*(#|$)' | awk -F'|' '{
    file = $1; reason = substr($0, index($0, "|") + 1); if (index($0, "|") == 0) reason = "";
    gsub(/^ +| +$/, "", file); gsub(/^ +| +$/, "", reason); print file "\t" reason }' || true
}

check_creations() {
  local file line text reason found allowed
  find_creations > "$work/found"
  : > "$work/exceptions"
  [ -f "$EXCEPTIONS" ] && read_exceptions < "$EXCEPTIONS" > "$work/exceptions"
  while IFS=$'\t' read -r file reason; do
    [ -n "$reason" ] || problem "exception « $file » : le motif manque"
  done < "$work/exceptions"
  cut -f1 "$work/exceptions" "$work/found" | sort -u | while read -r file; do
    found=$(awk -F'\t' -v f="$file" '$1 == f' "$work/found" | wc -l | tr -d ' ')
    allowed=$(awk -F'\t' -v f="$file" '$1 == f' "$work/exceptions" | wc -l | tr -d ' ')
    if [ "$found" -lt "$allowed" ]; then
      printf 'exception périmée : %s crée %s bouton(s) directement, %s exception(s) écrite(s) (retirer les lignes en trop de %s)\n' \
        "$file" "$found" "$allowed" "${EXCEPTIONS#"$ROOT"/}"
    elif [ "$found" -gt "$allowed" ]; then
      awk -F'\t' -v f="$file" '$1 == f { print f ":" $2 ": " $3 }' "$work/found" | while read -r where; do
        printf 'bouton créé directement : %s (passer par le composant bouton, %s : textButton, iconButton ; sinon une exception motivée dans %s)\n' \
          "$where" "$COMPONENT" "${EXCEPTIONS#"$ROOT"/}"
      done
    fi
  done > "$work/problems"
  while read -r text; do problem "$text"; done < "$work/problems"
}

# Le nombre d'exceptions ne monte jamais au-dessus de celui du point de départ de la branche.
check_ceiling() {
  local relative base reference now
  relative=${EXCEPTIONS#"$ROOT"/}
  git -C "$ROOT" rev-parse --verify -q HEAD > /dev/null 2>&1 || { printf '(contrôle boutons : pas de dépôt Git, plafond des exceptions non comparé)\n'; return 0; }
  base=$(git -C "$ROOT" merge-base HEAD "$BRANCH" 2>/dev/null || git -C "$ROOT" rev-parse HEAD)
  reference=$(git -C "$ROOT" show "$base:$relative" 2>/dev/null) || { printf '(contrôle boutons : %s absent au point de départ, plafond non comparé)\n' "$relative"; return 0; }
  reference=$(printf '%s\n' "$reference" | read_exceptions | wc -l | tr -d ' ')
  now=$(wc -l < "$work/exceptions" | tr -d ' ')
  [ "$now" -le "$reference" ] \
    || problem "exceptions en hausse : $now dans $relative, $reference au point de départ (${base:0:8}) ; le nombre ne peut que diminuer"
}

check_creations
check_ceiling
[ "$errors" -eq 0 ] || exit 1
printf '✓ aucun bouton créé hors du composant bouton, sauf %s exception(s) motivée(s)\n' "$(wc -l < "$work/exceptions" | tr -d ' ')"
