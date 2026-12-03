#!/usr/bin/env bash
# Tout contrôle de l'interface atteint par Tab (fiche 0166, doc/developpement/design-system.md § 4.1). WebKit, réglé
# comme le Mac par défaut (« Tabulation pour les éléments » éteint, comme dans la fenêtre de l'application), ne
# s'arrête que sur les champs de texte et les listes déroulantes : un bouton, un lien, une case à cocher, un bouton
# radio, un curseur ou un choix de couleur n'entrent dans l'ordre de Tab que s'ils portent un `tabindex`. Ce contrôle
# refuse, dans les fichiers de code de `ui/src/` (tests `*.test.ts` exceptés, lignes de commentaire exclues) :
#   - un champ qui reçoit le type `checkbox`, `radio`, `range` ou `color` (`x.type = "checkbox"`) hors du composant
#     des contrôles de choix (`ui/src/components/base/choice-input.ts` : checkbox, radioButton, slider) ;
#   - un bouton ou un lien créé par un appel (`document.createElement("a")`, `h("a", …)`, `createElement("button")`)
#     sans `reachable(` sur la même ligne, hors du composant bouton (`ui/src/components/base/button.ts`) ; les
#     fonctions qui cherchent sans créer (`querySelector`, `closest`…) ne comptent pas ;
#   - une balise `<button`, `<a ` ou `<input … type="checkbox|radio|range|color"` écrite dans un gabarit HTML sans
#     `tabindex=` sur la même ligne ; un texte cherché (premier argument de `replaceAll`, `replace`, `includes`,
#     `indexOf`, `split`…) ne crée aucun élément et ne compte pas, ce qui le remplace si.
# Seuls les éléments écrits un à un, avec leur motif, dans scripts/tabulation-exceptions.txt peuvent rester hors de
# l'ordre de Tab (une ligne par élément : « fichier | motif ») ; un fichier qui en a moins que de lignes d'exception
# est refusé (exception périmée), un fichier qui en a plus aussi. Le nombre d'exceptions ne peut que diminuer : il est
# comparé à celui du même fichier au point de départ de la branche (`git merge-base HEAD main`), comme pour
# scripts/controle-boutons.sh ; sans Git ou sans fichier de référence (première version), la comparaison est sautée,
# et le dit. Les contrôles créés par du code tiers (panneau de recherche de CodeMirror) échappent à ce relevé du
# code : chacun a son test WebKit (`outOfTabOrder` de ui/test-support/contract.ts).
#
#   scripts/controle-tabulation.sh
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible (fichier:ligne: texte).
# TABULATION_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-tabulation.sh).
# TABULATION_EXCEPTIONS : fichier des exceptions (par défaut scripts/tabulation-exceptions.txt sous la racine).
# TABULATION_BRANCHE : branche principale (par défaut main).
set -euo pipefail
ROOT=${TABULATION_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
EXCEPTIONS=${TABULATION_EXCEPTIONS:-$ROOT/scripts/tabulation-exceptions.txt}
BRANCH=${TABULATION_BRANCHE:-main}
CHOICES=ui/src/components/base/choice-input.ts
BUTTON=ui/src/components/base/button.ts
readonly ROOT EXCEPTIONS BRANCH CHOICES BUTTON

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
errors=0
problem() { printf '✗ %s\n' "$1" >&2; errors=$((errors + 1)); }

# Les éléments hors de l'ordre de Tab : une ligne « fichier<TAB>ligne<TAB>texte » par élément.
find_unreachable() {
  [ -d "$ROOT/ui/src" ] || return 0
  find "$ROOT/ui/src" -name '*.ts' -not -name '*.test.ts' | sort | while read -r file; do
    perl -ne '
      BEGIN { $root = shift; $choices = shift; $button = shift; }
      ($name = $ARGV) =~ s/^\Q$root\E//;
      next if /^\s*(\/\/|\/?\*)/;
      my $line = $_; chomp $line; (my $shown = $line) =~ s/^\s+//; $shown = substr($shown, 0, 90) . "…" if length($shown) > 90;
      my $q = qr/["\x27`]/;
      if ($name ne $choices) {
        while ($line =~ /\.type\s*=\s*${q}(checkbox|radio|range|color)${q}/g) { print "$name\t$.\t$shown\n"; }
      }
      if ($name ne $button && $line !~ /\breachable\(/) {
        while ($line =~ /([A-Za-z_\$][\w\$]*)\(\s*${q}(button|a)${q}/g) {
          next if $1 =~ /^(querySelector|querySelectorAll|closest|matches|find|findAll|getElementsByTagName)$/;
          print "$name\t$.\t$shown\n";
        }
      }
      # Un texte cherché (premier argument de replaceAll, replace, includes, indexOf, split…) ne crée aucun élément :
      # il ne compte pas ; ce qui le remplace, si.
      (my $made = $line) =~ s/\.(?:replaceAll|replace|includes|indexOf|lastIndexOf|startsWith|endsWith|split)\(\s*(["\x27`])(?:(?!\1).)*\1//g;
      if ($made !~ /\btabindex=/) {
        my $tags = () = $made =~ /<button\b|<a\s|<input\b[^>]*\btype=["\x27]?(?:checkbox|radio|range|color)\b/g;
        print "$name\t$.\t$shown\n" for 1 .. $tags;
      }
    ' "$ROOT/" "$CHOICES" "$BUTTON" "$file"
  done
}

# Les exceptions d'un fichier d'exceptions : « fichier<TAB>motif », lignes vides et `#` ignorées.
read_exceptions() {
  grep -vE '^[[:space:]]*(#|$)' | awk -F'|' '{
    file = $1; reason = substr($0, index($0, "|") + 1); if (index($0, "|") == 0) reason = "";
    gsub(/^ +| +$/, "", file); gsub(/^ +| +$/, "", reason); print file "\t" reason }' || true
}

check_unreachable() {
  local file reason found allowed text
  find_unreachable > "$work/found"
  : > "$work/exceptions"
  [ -f "$EXCEPTIONS" ] && read_exceptions < "$EXCEPTIONS" > "$work/exceptions"
  while IFS=$'\t' read -r file reason; do
    [ -n "$reason" ] || problem "exception « $file » : le motif manque"
  done < "$work/exceptions"
  cut -f1 "$work/exceptions" "$work/found" | sort -u | while read -r file; do
    found=$(awk -F'\t' -v f="$file" '$1 == f' "$work/found" | wc -l | tr -d ' ')
    allowed=$(awk -F'\t' -v f="$file" '$1 == f' "$work/exceptions" | wc -l | tr -d ' ')
    if [ "$found" -lt "$allowed" ]; then
      printf 'exception périmée : %s laisse %s élément(s) hors de l'"'"'ordre de Tab, %s exception(s) écrite(s) (retirer les lignes en trop de %s)\n' \
        "$file" "$found" "$allowed" "${EXCEPTIONS#"$ROOT"/}"
    elif [ "$found" -gt "$allowed" ]; then
      awk -F'\t' -v f="$file" '$1 == f { print f ":" $2 ": " $3 }' "$work/found" | while read -r where; do
        printf 'hors de l'"'"'ordre de Tab : %s (case à cocher, bouton radio, curseur : %s ; bouton ou lien : reachable(…) sur sa ligne de création ; gabarit : tabindex="0" ; sinon une exception motivée dans %s)\n' \
          "$where" "$CHOICES" "${EXCEPTIONS#"$ROOT"/}"
      done
    fi
  done > "$work/problems"
  while read -r text; do problem "$text"; done < "$work/problems"
}

# Le nombre d'exceptions ne monte jamais au-dessus de celui du point de départ de la branche.
check_ceiling() {
  local relative base reference now
  relative=${EXCEPTIONS#"$ROOT"/}
  git -C "$ROOT" rev-parse --verify -q HEAD > /dev/null 2>&1 || { printf '(contrôle tabulation : pas de dépôt Git, plafond des exceptions non comparé)\n'; return 0; }
  base=$(git -C "$ROOT" merge-base HEAD "$BRANCH" 2>/dev/null || git -C "$ROOT" rev-parse HEAD)
  reference=$(git -C "$ROOT" show "$base:$relative" 2>/dev/null) || { printf '(contrôle tabulation : %s absent au point de départ, plafond non comparé)\n' "$relative"; return 0; }
  reference=$(printf '%s\n' "$reference" | read_exceptions | wc -l | tr -d ' ')
  now=$(wc -l < "$work/exceptions" | tr -d ' ')
  [ "$now" -le "$reference" ] \
    || problem "exceptions en hausse : $now dans $relative, $reference au point de départ (${base:0:8}) ; le nombre ne peut que diminuer"
}

check_unreachable
check_ceiling
[ "$errors" -eq 0 ] || exit 1
printf '✓ tout contrôle de l'"'"'interface atteint par Tab, sauf %s exception(s) motivée(s)\n' "$(wc -l < "$work/exceptions" | tr -d ' ')"
