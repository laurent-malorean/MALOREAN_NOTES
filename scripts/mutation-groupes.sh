#!/usr/bin/env bash
# GROUPES DE MUTATION (doc/decisions/0059) : lit scripts/mutation-groupes.json, la source unique des groupes.
#   mutation-groupes.sh matrice [groupe]    la matrice du travail de nuit en JSON ({"include":[...]}), tous les groupes
#                                           (une entrée par partie d'un groupe à parties), ou le seul groupe nommé
#                                           (toutes ses parties), ou la seule partie nommée, ou « nuit-<k> » : les
#                                           travaux de la nuit k (fiche 0184) ; erreur si inconnu. Chaque entrée dit
#                                           sa nuit (champ nuit, de 1 à machines[<machine>].nuits) et si elle rejoue
#                                           ses dépassements (champ rejeu, celui de sa machine : fiches 0053 et 0184)
#                                           ; la machine d'un travail : celle de son groupe (champ machine), à défaut
#                                           celle de sa crate (fiche 0184, complément du 10/12)
#   mutation-groupes.sh nuit <jour>         la nuit k du jour donné (jours depuis le 1er janvier 1970) : jour modulo
#                                           le plus grand nombre de nuits d'une machine, plus 1
#   mutation-groupes.sh arguments <groupe>  les arguments de cargo-mutants du groupe, un par ligne : --package <crate>,
#                                           puis --file <motif> pour chaque fichier nommé, ou --exclude <motif> pour
#                                           chaque fichier nommé par un autre groupe de la crate (groupe « autres »),
#                                           puis, pour la partie k sur N d'un groupe à parties (« <nom>-<k>sur<N> »),
#                                           --shard <k-1>/<N> (cargo-mutants compte les parts à partir de 0)
#   mutation-groupes.sh rejeu <groupe>      « true » si le travail rejoue ses dépassements (machines[<machine>].rejeu
#                                           de sa machine), « false » sinon (macOS, fiche 0184)
#   mutation-groupes.sh delai <groupe>      la coupure des erreurs qui bouclent (secondes) de la crate du groupe
#   mutation-groupes.sh compter [groupe]    le nombre d'erreurs listées de chaque groupe (cargo mutants --list) : lent
#                                           à compiler presque rien, utile pour dimensionner les groupes
# Compatible bash 3.2 (machine macOS de GitHub) : ni mapfile ni tableau associatif.
# Variable pour les tests : MUTATION_GROUPES (défaut : scripts/mutation-groupes.json).
set -euo pipefail
cd "$(dirname "$0")/.."
file=${MUTATION_GROUPES:-scripts/mutation-groupes.json}
[ -f "$file" ] || { echo "✗ fichier de groupes introuvable : $file" >&2; exit 1; }

# Résout un nom : écrit « <nom du groupe> <k> » (k = 0 : le groupe entier ; k de 1 à N : la partie k du groupe, nommée
# « <nom>-<k>sur<N> », N étant le champ « parties » du groupe) ; échoue si le nom est inconnu.
resoudre() {
  if jq -e --arg nom "$1" '.groupes[] | select(.nom == $nom)' "$file" > /dev/null; then
    printf '%s 0\n' "$1"
    return
  fi
  if [[ $1 =~ ^(.+)-([0-9]+)sur([0-9]+)$ ]]; then
    local base=${BASH_REMATCH[1]} k=${BASH_REMATCH[2]} n=${BASH_REMATCH[3]}
    if jq -e --arg base "$base" --argjson k "$k" --argjson n "$n" \
      '.groupes[] | select(.nom == $base and (.parties // 1) == $n and $n >= 2 and $k >= 1 and $k <= $n)' "$file" > /dev/null; then
      printf '%s %s\n' "$base" "$k"
      return
    fi
  fi
  echo "✗ groupe inconnu : $1" >&2
  exit 1
}

# Le groupe nommé (ou le groupe d'une partie nommée), en JSON ; échoue s'il n'existe pas.
groupe() {
  local resolu base
  resolu=$(resoudre "$1") || exit 1
  base=${resolu% *}
  jq -ce --arg nom "$base" '.groupes[] | select(.nom == $nom)' "$file"
}

# Le plus grand nombre de nuits d'une machine : les nuits vont de 1 à ce nombre (fiche 0184).
nuits() { jq -e '[.machines[].nuits] | max' "$file"; }

cmd=${1:?commande : matrice | nuit | arguments | rejeu | delai | compter}
shift
case "$cmd" in
  matrice)
    only=${1:-}
    nuit=0
    if [[ $only =~ ^nuit-([0-9]+)$ ]]; then
      nuit=${BASH_REMATCH[1]}
      { [ "$nuit" -ge 1 ] && [ "$nuit" -le "$(nuits)" ]; } || { echo "✗ nuit inconnue : $only (de 1 à $(nuits))" >&2; exit 1; }
      only=""
    fi
    [ -z "$only" ] || resoudre "$only" > /dev/null
    # La nuit d'un travail : son rang parmi les travaux de sa machine, modulo les nuits de la machine, plus 1 ; la nuit k
    # joue les travaux de chaque machine dont la nuit est ((k - 1) modulo ses nuits) + 1 (une machine à 1 nuit : tous).
    jq -c --arg only "$only" --argjson nuit "$nuit" '
      . as $f
      | [ .groupes[] | . as $g
          | (if (.parties // 1) >= 2 then range(1; .parties + 1) else 0 end) as $k
          | {nom: (if $k == 0 then $g.nom else "\($g.nom)-\($k)sur\($g.parties)" end),
             titre: (if $k == 0 then $g.titre else "\($g.titre) (partie \($k) sur \($g.parties))" end),
             crate: $g.crate, machine: ($g.machine // $f.crates[$g.crate].machine), delai: $f.crates[$g.crate].delai, groupe: $g.nom} ]
      | reduce .[] as $e ({rang: {}, travaux: []};
          ($f.machines[$e.machine].nuits // error("machine sans nuits : \($e.machine)")) as $n
          | .travaux += [$e + {nuit: ((.rang[$e.machine] // 0) % $n + 1), rejeu: ($f.machines[$e.machine].rejeu != false)}]
          | .rang[$e.machine] = ((.rang[$e.machine] // 0) + 1))
      | {include: [ .travaux[]
          | select($nuit == 0 or .nuit == (($nuit - 1) % $f.machines[.machine].nuits) + 1)
          | select($only == "" or .nom == $only or .groupe == $only)
          | del(.groupe) ]}' "$file"
    ;;
  nuit)
    jour=${1:?jour (jours depuis le 1er janvier 1970)}
    [[ $jour =~ ^[0-9]+$ ]] || { echo "✗ jour invalide : $jour" >&2; exit 1; }
    echo $((jour % $(nuits) + 1))
    ;;
  arguments)
    resolu=$(resoudre "${1:?nom du groupe}") || exit 1
    base=${resolu% *}
    part=${resolu#* }
    g=$(groupe "$base")
    crate=$(jq -r '.crate' <<< "$g")
    printf -- '--package\n%s\n' "$crate"
    if [ "$(jq -r '.autres // false' <<< "$g")" = true ]; then
      jq -r --arg crate "$crate" --arg nom "$base" \
        '.groupes[] | select(.crate == $crate and .nom != $nom) | .fichiers[]? | "--exclude\n" + .' "$file"
    else
      jq -r '.fichiers[] | "--file\n" + .' <<< "$g"
    fi
    if [ "$part" -gt 0 ]; then
      printf -- '--shard\n%s/%s\n' "$((part - 1))" "$(jq -r '.parties' <<< "$g")"
    fi
    ;;
  rejeu)
    resoudre "${1:?nom du groupe}" > /dev/null
    "$0" matrice "$1" | jq -r '[.include[].rejeu] | if all then "true" else "false" end'
    ;;
  delai)
    g=$(groupe "${1:?nom du groupe}")
    jq -r --arg crate "$(jq -r '.crate' <<< "$g")" '.crates[$crate].delai' "$file"
    ;;
  compter)
    for nom in $(jq -r --arg only "${1:-}" '.groupes[] | select($only == "" or .nom == $only) | .nom' "$file"); do
      args=()
      while IFS= read -r a; do args+=("$a"); done < <("$0" arguments "$nom")
      n=$(cargo mutants --list --all-features "${args[@]}" 2> /dev/null | wc -l | tr -d ' ')
      printf '%s %s\n' "$n" "$nom"
    done
    ;;
  *) echo "✗ commande inconnue : $cmd" >&2; exit 1 ;;
esac
