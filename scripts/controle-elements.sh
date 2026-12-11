#!/usr/bin/env bash
# Un seul outil de dessin d'un élément (fiche 0164, doc/developpement/design-system.md § 4.1) : `h(balise, classe,
# …enfants)` de `ui/src/components/base/element.ts`. Neuf écrans et deux modules de l'éditeur en avaient chacun leur
# copie (`function element<K>(tag, className, text)` et ses variantes) jusqu'au 11/12/2026. Une copie se reconnaît à ce
# qu'elle crée un élément dont la balise est une variable : ce contrôle refuse, dans les fichiers de code de `ui/src/`
# (tests `*.test.ts` et `ui/src/components/base/element.ts` exceptés, lignes de commentaire exclues), tout
# `createElement(…)` dont le premier argument n'est pas une balise écrite entre guillemets, y compris quand l'appel
# s'ouvre en fin de ligne et que l'argument commence la ligne suivante. `createElementNS` (SVG) n'est pas concerné.
# Aucune exception : un élément dont la balise varie passe par `h`.
#
#   scripts/controle-elements.sh
#
# Sortie : 0 tout est conforme ; 1 sinon, avec chaque écart lisible (fichier:ligne: texte).
# ELEMENTS_RACINE : racine du dépôt à lire (celle du dépôt par défaut ; preuves : scripts/test-controle-elements.sh).
set -euo pipefail
ROOT=${ELEMENTS_RACINE:-$(cd "$(dirname "$0")/.." && pwd)}
COMPONENT=ui/src/components/base/element.ts
readonly ROOT COMPONENT

[ -d "$ROOT/ui/src" ] || { printf '✓ aucune copie de h (pas de code)\n'; exit 0; }

found=$(find "$ROOT/ui/src" -name '*.ts' -not -name '*.test.ts' -not -path "$ROOT/$COMPONENT" | sort | while read -r file; do
  perl -ne '
    BEGIN { $root = shift; $opened = 0; }
    ($name = $ARGV) =~ s/^\Q$root\E//;
    $opened = 0, next if /^\s*(\/\/|\/?\*)/;
    my $line = $_; chomp $line; (my $shown = $line) =~ s/^\s+//; $shown = substr($shown, 0, 90) . "…" if length($shown) > 90;
    print "$name:$.: $shown\n" if $opened && $line =~ /^\s*[^\s"\x27`)]/;
    $opened = $line =~ /\bcreateElement\(\s*$/ ? 1 : 0;
    while ($line =~ /\bcreateElement\(\s*([^\s)])/g) { print "$name:$.: $shown\n" if $1 !~ /["\x27`]/; }
  ' "$ROOT/" "$file"
done)

if [ -n "$found" ]; then
  printf '%s\n' "$found" | while read -r where; do
    printf '✗ élément créé avec une balise variable : %s (une copie de h : passer par %s, h(balise, classe, …enfants))\n' \
      "$where" "$COMPONENT" >&2
  done
  exit 1
fi
printf '✓ aucune copie de h : tout élément à balise variable passe par %s\n' "$COMPONENT"
