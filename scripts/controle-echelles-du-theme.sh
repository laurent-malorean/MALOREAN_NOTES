#!/usr/bin/env bash
# Les feuilles de style prennent leurs superpositions, rayons, tailles de texte, graisses et espacements dans les échelles du thème
# (doc/developpement/design-system.md, § 2.3 bis ; fiche 0164) : une valeur écrite en dur échappe à l'échelle et
# l'ordre des couches se perd (un menu passé sous une fenêtre). Ce contrôle refuse, dans les feuilles de style de
# `ui/src/` autres que `ui/src/theme.css`, commentaires exclus :
#   - tout `z-index` numérique (une couche `--layer-*`, éventuellement dans un `calc`) ;
#   - tout rayon (`border-radius`, `border-*-radius`) avec une longueur en dur non nulle (`--radius-*` ; `0` et les
#     pourcentages, comme le `50%` d'un cercle, passent) ;
#   - toute taille de texte (`font-size`, `font`) en `px` ou en `rem` (`--ui-*-size` ; les `em` et `%`, relatifs au
#     texte qui les entoure, passent) ;
#   - toute graisse numérique (`--weight-*`) ;
#   - tout espacement (marge `margin*`, retrait `padding*`, écart `gap`, `row-gap`, `column-gap`) avec une longueur en
#     `px` ou en `rem` non nulle, même dans un `calc` (`--space-*` ; `0`, `auto`, les `em` et `%` passent).
# Seules les exceptions écrites une à une, avec leur raison, dans scripts/echelles-du-theme-exceptions.txt le peuvent
# (un fichier, une déclaration, une raison) ; une exception qui ne correspond plus à rien est refusée.
#
#   scripts/controle-echelles-du-theme.sh
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible (fichier:ligne: déclaration).
# ECHELLES_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-echelles-du-theme.sh).
# ECHELLES_EXCEPTIONS : fichier des exceptions (par défaut scripts/echelles-du-theme-exceptions.txt sous la racine).
set -euo pipefail
ROOT=${ECHELLES_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${ECHELLES_EXCEPTIONS:-$ROOT/scripts/echelles-du-theme-exceptions.txt}
readonly ROOT EXCEPTIONS

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

# Les valeurs en dur : une ligne « fichier<TAB>ligne<TAB>déclaration » par écart.
find_hard_values() {
  [ -d "$ROOT/ui/src" ] || return 0
  find "$ROOT/ui/src" -name '*.css' -not -path "$ROOT/ui/src/theme.css" | sort | while read -r file; do
    perl -e '
      my ($root, $file) = @ARGV;
      local $/; open(my $in, "<", $file) or die; my $text = <$in>;
      # Les commentaires deviennent des blancs ; leurs fins de ligne restent, pour garder les numéros.
      $text =~ s{/\*.*?\*/}{ (my $c = $&) =~ s/[^\n]/ /g; $c }gse;
      (my $name = $file) =~ s/^\Q$root\E//;
      my $n = 0;
      for my $line (split /\n/, $text, -1) {
        $n++;
        while ($line =~ /(?<![\w-])((?:z-index|border(?:-[a-z]+)*-radius|font-size|font-weight|font|(?:margin|padding)(?:-[a-z]+)*|gap|row-gap|column-gap)\s*:\s*[^;}]*)/g) {
          my $decl = $1; $decl =~ s/\s+$//;
          my ($property, $value) = $decl =~ /^([a-z-]+)\s*:\s*(.*)$/;
          my $hard = 0;
          if ($property eq "z-index") { $hard = $value =~ /^-?[0-9]/ }
          elsif ($property =~ /radius$/) {
            while ($value =~ /(?<![\w.-])([0-9]*\.?[0-9]+)(px|rem|em)\b/g) { $hard = 1 if $1 + 0 != 0 }
          }
          elsif ($property eq "font-weight") { $hard = $value =~ /^[0-9]/ }
          elsif ($property =~ /^(?:margin|padding|gap|row-gap|column-gap)/) {
            while ($value =~ /(?<![\w.-])-?([0-9]*\.?[0-9]+)(px|rem)\b/g) { $hard = 1 if $1 + 0 != 0 }
          }
          else { $hard = $value =~ /(?<![\w.-])[0-9]*\.?[0-9]+(px|rem)\b/ }
          print "$name\t$n\t$decl\n" if $hard;
        }
      }' "$ROOT/" "$file"
  done
}

check_hard_values() {
  local file line declaration reason
  find_hard_values > "$work/found"
  # Les exceptions : « fichier | déclaration | raison », une ligne chacune ; les lignes vides et `#` sont des commentaires.
  : > "$work/exceptions"
  if [ -f "$EXCEPTIONS" ]; then
    grep -vE '^[[:space:]]*(#|$)' "$EXCEPTIONS" | awk -F'|' '{
      for (i = 1; i <= 3; i++) { gsub(/^ +| +$/, "", $i) } print $1 "\t" $2 "\t" $3 }' > "$work/exceptions" || true
  fi
  while IFS=$'\t' read -r file declaration reason; do
    [ -n "$declaration" ] && [ -n "$reason" ] || { problem "exception « $file » : la déclaration ou la raison manque"; continue; }
    awk -F'\t' -v f="$file" -v d="$declaration" '$1 == f && $3 == d { found = 1 } END { exit !found }' "$work/found" \
      || problem "exception périmée : $file n'écrit plus « $declaration » (la retirer de ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/exceptions"
  while IFS=$'\t' read -r file line declaration; do
    awk -F'\t' -v f="$file" -v d="$declaration" '$1 == f && $2 == d { found = 1 } END { exit !found }' "$work/exceptions" \
      || problem "valeur en dur hors des échelles du thème : $file:$line: $declaration (prendre une variable --layer-*, --radius-*, --ui-*-size, --weight-* ou --space-* de ui/src/theme.css ; sinon une exception motivée dans ${EXCEPTIONS#"$ROOT"/})"
  done < "$work/found"
}

check_hard_values
[ "$errors" -eq 0 ] || exit 1
printf '✓ superpositions, rayons, tailles de texte, graisses et espacements pris dans les échelles du thème\n'
