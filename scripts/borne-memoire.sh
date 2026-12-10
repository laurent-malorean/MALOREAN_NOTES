#!/usr/bin/env bash
# BORNE MÉMOIRE DES TESTS DE LA MUTATION (doc/decisions/0182, qui complète 0053).
#   borne-memoire.sh --variable                  écrit « NOM=VALEUR » : la variable de cargo qui fait de ce script le
#                                                lanceur (runner) des programmes de test de la machine ; à exporter
#                                                avant cargo-mutants (export "$(scripts/borne-memoire.sh --variable)")
#   borne-memoire.sh <programme> [arguments...]  lance le programme de test et le surveille ; s'il occupe plus que la
#                                                limite, il est tué seul (SIGKILL) et le script rend 137
# Pourquoi : une erreur introduite peut changer un test en boucle sans fin qui remplit une liste ; elle atteint 11 à
# 16 Go en 30 à 120 s, et quatre copies mutées tournent en même temps : la machine de GitHub meurt (« The runner has
# received a shutdown signal ») avant la coupure de délai. Tué ici, le programme de test rend 137, cargo test
# survit et échoue (il rend ce code) et cargo-mutants compte l'erreur comme attrapée (caught) ; jamais comme survivante.
# Seul le programme de test est borné : cargo, rustc et l'éditeur de liens ne passent pas par le lanceur.
# Mémoire mesurée : la mémoire résidente (ps -o rss=, en Ko, sur Linux comme sur macOS), relue toutes les
# BORNE_MEMOIRE_PAS secondes ; à 0,5 Go/s (la pire croissance mesurée), le dépassement reste sous 0,1 Go.
# Variables : MUTATION_MEMOIRE_MO (limite en Mo, défaut 1536), BORNE_MEMOIRE_PAS (défaut 0.2).
set -uo pipefail
readonly DEFAULT_LIMIT_MB=1536
readonly KILLED_CODE=137

if [ "${1:-}" = --variable ]; then
  host=$(rustc -vV | sed -n 's/^host: //p')
  [ -n "$host" ] || { echo "✗ borne mémoire : machine de rustc introuvable" >&2; exit 1; }
  printf 'CARGO_TARGET_%s_RUNNER=%s/%s\n' "$(printf '%s' "$host" | tr 'a-z-' 'A-Z_')" \
    "$(cd "$(dirname "$0")" && pwd)" "$(basename "$0")"
  exit 0
fi
[ "$#" -gt 0 ] || { echo "✗ borne mémoire : programme à lancer manquant" >&2; exit 2; }
limit_kb=$(( ${MUTATION_MEMOIRE_MO:-$DEFAULT_LIMIT_MB} * 1024 ))
pause=${BORNE_MEMOIRE_PAS:-0.2}

"$@" &
child=$!
# Coupure de délai de cargo-mutants : il envoie SIGTERM au groupe du processus (ce script et le programme) ;
# transmis aussi au programme au cas où il aurait changé de groupe.
trap 'kill -TERM "$child" 2>/dev/null' TERM INT
while kill -0 "$child" 2>/dev/null; do
  rss=$(ps -o rss= -p "$child" 2>/dev/null | tr -d ' ')
  if [ -n "$rss" ] && [ "$rss" -gt "$limit_kb" ]; then
    kill -KILL "$child" 2>/dev/null
    wait "$child" 2>/dev/null
    printf '✗ borne mémoire : %s tué à %s Mo, limite %s Mo (boucle sans fin probable)\n' \
      "$(basename "$1")" "$((rss / 1024))" "$((limit_kb / 1024))" >&2
    exit "$KILLED_CODE"
  fi
  sleep "$pause"
done
wait "$child"
