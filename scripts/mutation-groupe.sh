#!/usr/bin/env bash
# MUTATION D'UN GROUPE (doc/decisions/0059), jouée par le travail de nuit GitHub (une machine par groupe).
#   mutation-groupe.sh <groupe> [<dossier de sortie>]     (sortie par défaut : out)
# Les arguments du groupe viennent de scripts/mutation-groupes.sh (source : scripts/mutation-groupes.json).
# Réglage : --all-features --jobs 4 --test-workspace=false, coupure des erreurs qui bouclent propre à la crate
# (30 s domaine, 90 s ailleurs), rejeu une fois des dépassements (scripts/mutation-rejeu.sh, fiche 0053) si la machine
# du groupe les rejoue (machines[<machine>].rejeu ; macOS ne les rejoue pas, fiche 0184 : avant = après).
# Écrit <sortie>/mutants.out/bilan.json : {groupe, crate, total, caught, missed, timeout, unviable, avant, apres,
# rejeu, duree_s}. Rend 1 s'il reste un survivant ou si l'outil échoue ; un dépassement persistant n'est qu'un avertissement.
# Un groupe sans aucune erreur à tester (groupe « autres » vide) réussit avec un bilan à zéro.
# Écrit aussi <sortie>/mutants.out/statut.txt, lu par le résumé (scripts/mutation-resume.sh) quand le bilan manque :
# « en-cours » dès que la mutation démarre (un groupe coupé par GitHub le garde : le script est tué, rien ne le change),
# « echec » si l'outil ou le rejeu échoue avant le bilan, « fini » quand le bilan est écrit.
# Variables pour les tests : MUTANTS_BIN (défaut : cargo mutants), MUTATION_JOBS (défaut : 4).
set -uo pipefail
cd "$(dirname "$0")/.."
nom=${1:?nom du groupe}
out=${2:-out}
bilan="$out/mutants.out"
json="$bilan/outcomes.json"
start=$SECONDS
args=()
while IFS= read -r a; do args+=("$a"); done < <(scripts/mutation-groupes.sh arguments "$nom") || exit 1
[ "${#args[@]}" -gt 0 ] || { echo "::error::groupe inconnu : $nom"; exit 1; }
delai=$(scripts/mutation-groupes.sh delai "$nom") || exit 1
rejeu=$(scripts/mutation-groupes.sh rejeu "$nom") || exit 1
crate=${args[1]}
common=(--all-features --jobs "${MUTATION_JOBS:-4}" --test-workspace=false)
mkdir -p "$bilan"
# Borne mémoire de chaque programme de test (scripts/borne-memoire.sh, fiche 0182) : une erreur qui boucle en
# remplissant une liste est tuée seule (attrapée) au lieu de faire mourir la machine ; le rejeu en hérite.
export "$(scripts/borne-memoire.sh --variable)" || exit 1

echec() { # le groupe échoue avant d'avoir un bilan : le résumé le distingue d'un groupe coupé
  echo "$1"
  echo echec > "$bilan/statut.txt"
  exit 1
}

fin() { # écrit le bilan chiffré du groupe
  local avant=0 apres=0
  [ ! -f "$bilan/rejeu.txt" ] || { read -r avant apres < <(sed 's/AVANT=//; s/APRES=//' "$bilan/rejeu.txt"); }
  jq -c --arg g "$nom" --arg c "$crate" --argjson d "$((SECONDS - start))" --argjson av "${avant:-0}" --argjson ap "${apres:-0}" \
    --argjson r "$rejeu" \
    '{groupe: $g, crate: $c, total: .total_mutants, caught, missed, timeout, unviable, avant: $av, apres: $ap, rejeu: $r, duree_s: $d}' \
    "$json" > "$bilan/bilan.json"
  echo fini > "$bilan/statut.txt"
  cat "$bilan/bilan.json"
}

# `MUTANTS_BIN` peut valoir « cargo mutants » (deux mots) : lu dans un tableau, il s'appelle mot par mot.
read -r -a mutants <<< "${MUTANTS_BIN:-cargo mutants}"
listed=$(env -u CARGO_TARGET_DIR "${mutants[@]}" --list "${common[@]}" "${args[@]}" | wc -l | tr -d ' ')
if [ "$listed" -eq 0 ]; then
  echo "(groupe $nom : aucune erreur à tester)"
  printf '{"total_mutants":0,"caught":0,"missed":0,"timeout":0,"unviable":0}' > "$json"
  fin
  exit 0
fi

code=0
echo en-cours > "$bilan/statut.txt"
env -u CARGO_TARGET_DIR "${mutants[@]}" "${args[@]}" "${common[@]}" --timeout "$delai" -o "$out" || code=$?
# Codes de cargo-mutants : 0 tout attrapé, 2 survivant, 3 délais (avec ou sans survivant), 4 tests de base en échec.
# Le verdict se lit dans le bilan : seuls un survivant ou une erreur de l'outil font échouer.
[ -f "$json" ] || echec "::error::aucun bilan (code $code)"
{ [ "$code" -le 3 ] && [ "$code" -ne 1 ]; } || echec "::error::cargo-mutants a rendu le code $code"
if [ "$rejeu" = true ]; then
  scripts/mutation-rejeu.sh "$out" "$delai" "${args[@]}" "${common[@]}" \
    || echec "::error::le rejeu des dépassements a échoué"
  apres_quoi="après rejeu"
else
  # Machine sans rejeu (macOS, fiche 0184) : les dépassements de la passe sont les dépassements persistants.
  t=$(jq '.timeout' "$json")
  echo "AVANT=$t APRES=$t" > "$bilan/rejeu.txt"
  apres_quoi="sans rejeu sur cette machine, fiche 0184"
fi
fin
cat "$bilan/rejeu.txt"
missed=$(jq '.missed' "$json")
[ "$missed" -eq 0 ] || { echo "::error::$missed survivant(s) du groupe $nom :"; cat "$bilan/missed.txt"; exit 1; }
timeouts=$(jq '.timeout' "$json")
[ "$timeouts" -eq 0 ] || { echo "::warning::$timeouts dépassement(s) persistent ($apres_quoi ; $(cat "$bilan/rejeu.txt")) :"; cat "$bilan/timeout.txt"; }
exit 0
