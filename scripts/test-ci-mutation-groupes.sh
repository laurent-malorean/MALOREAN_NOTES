#!/usr/bin/env bash
# Scénarios de preuve de la mutation par groupes (doc/decisions/0059) :
#   1. la matrice est produite du fichier de groupes (tous, ou un seul ; groupe inconnu refusé) ; un groupe à parties
#      donne une entrée par partie (<nom>-<k>sur<N>), chaque partie un --shard distinct (de 0 à N-1) ;
#   2. le fichier est sain (noms uniques, un groupe « autres » par crate, motifs en chemins complets) ;
#   3. EXHAUSTIVITÉ : chaque fichier .rs de production des cinq crates tombe dans exactement un groupe
#      (calcul des motifs, puis, si cargo-mutants est là, contre sa propre liste de fichiers) ;
#   4. un groupe joué avec un faux cargo-mutants : arguments, coupure, bilan chiffré, survivant = échec,
#      dépassement persistant = avertissement, groupe vide = succès ;
#   5. le résumé dit chaque groupe, signale un survivant et un groupe sans bilan ; les groupes annulés sans machine
#      sont relancés seuls après une nuit programmée (scripts/mutation-relance.sh, complément du 28/12) ;
#   6. le travail GitHub : groupes en parallèle sans arrêt au premier échec, 160 minutes par groupe (étape de
#      mutation coupée à 150), résumé toujours joué, actions épinglées ;
#   7. le coût d'une erreur de l'api et d'infrastructure : peu de programmes de test à lier (fiches 0149 et 0152) ;
#      et, si cargo-mutants est là, chaque partie d'un groupe de l'api a au plus erreurs_max_par_partie erreurs listées ;
#   8. les nuits de mutation (fiche 0184) : chaque travail a sa nuit, les nuits d'une machine se partagent ses travaux
#      sans doublon et à un près, au plus travaux_max_par_nuit travaux d'une machine par nuit, la nuit du jour tirée
#      de la date, le travail GitHub joue la nuit du jour quand aucun groupe n'est nommé ; le rejeu des dépassements suit
#      la machine (Linux oui, macOS non) et un travail macOS ne rejoue rien ;
#   9. les machines (fiche 0184, complément du 10/12) : la machine d'un groupe passe avant celle de sa crate ; l'api
#      sur Linux sauf ce qui dépend de macOS ; tout fichier propre à macOS (objc2, ns_window, cfg target_os) est muté
#      sur macOS.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
G=scripts/mutation-groupes.sh
CRATES="domain application infrastructure api app"

# 1. matrice
all=$($G matrice)
[ "$(jq '.include | length' <<< "$all")" -eq "$(jq '[.groupes[] | (.parties // 1)] | add' scripts/mutation-groupes.json)" ] || fail "la matrice a une entrée par groupe, et par partie d'un groupe à parties"
[ "$(jq '[.include[] | select(.nom and .titre and .crate and .machine and .delai)] | length' <<< "$all")" -eq "$(jq '.include | length' <<< "$all")" ] \
  || fail "chaque entrée de la matrice a nom, titre, crate, machine et délai"
[ "$(jq -r '.include[] | select(.nom == "domaine-canvas-1sur2") | "\(.crate) \(.machine) \(.delai)"' <<< "$all")" = "domain ubuntu-latest 30" ] || fail "le domaine : machine Linux, coupure 30 s"
[ "$(jq -r '.include[] | select(.nom == "application-cas-d-usage-1sur3") | .delai' <<< "$all")" = 90 ] || fail "ailleurs que le domaine : coupure 90 s"
[ "$(jq -r '.include[] | select(.nom == "api-session-1sur8") | .machine' <<< "$all")" = ubuntu-latest ] || fail "api : machine Linux pour ce qui ne dépend pas de macOS (fiche 0184, complément du 10/12)"
[ "$(jq -r '[.include[] | select(.nom | startswith("api-macos-")) | .machine] | unique | join(" ")' <<< "$all")" = macos-latest ] \
  || fail "api : ce qui dépend de macOS (export PDF, impression, rôles des menus) reste sur macOS"
[ "$(jq -r '[.include[] | select(.crate == "api" and (.nom | startswith("api-macos-") | not)) | .machine] | unique | join(" ")' <<< "$all")" = ubuntu-latest ] \
  || fail "api : tout le reste sur Linux"
[ "$(jq -r '[.include[] | select(.crate == "infrastructure" or .crate == "app") | .machine] | unique | join(" ")' <<< "$all")" = macos-latest ] \
  || fail "infrastructure (Accelerate, objc2) et app : macOS"
[ "$(jq '[.include[] | select(.nom == "domaine-canvas")] | length' <<< "$all")" -eq 0 ] || fail "un groupe à parties n'est plus joué entier"
one=$($G matrice domaine-sens)
[ "$(jq '.include | length' <<< "$one")" -eq 1 ] || fail "un groupe nommé sans parties : une seule entrée"
[ "$(jq '.include | length' <<< "$($G matrice domaine-canvas)")" -eq 2 ] || fail "le nom d'un groupe à parties donne toutes ses parties"
[ "$(jq -r '.include[0].nom' <<< "$($G matrice domaine-canvas-2sur2)")" = domaine-canvas-2sur2 ] || fail "une partie nommée : elle seule"
if $G matrice groupe-qui-n-existe-pas >/dev/null 2>&1; then fail "un groupe inconnu est refusé"; fi
if $G arguments groupe-qui-n-existe-pas >/dev/null 2>&1; then fail "arguments d'un groupe inconnu : refusé"; fi
for inconnu in domaine-canvas-3sur2 domaine-canvas-0sur2 domaine-canvas-1sur3 domaine-sens-1sur1 domaine-sens-1sur2; do
  if $G arguments "$inconnu" >/dev/null 2>&1; then fail "une partie qui n'existe pas est refusée : $inconnu"; fi
  if $G matrice "$inconnu" >/dev/null 2>&1; then fail "matrice : une partie qui n'existe pas est refusée : $inconnu"; fi
done
[ "$($G delai domaine-canvas-1sur2)" = 30 ] && [ "$($G delai domaine-canvas)" = 30 ] || fail "délai du domaine"
[ "$($G delai api-autres-36sur36)" = 90 ] || fail "délai d'une partie : celui de la crate"
entier=$($G arguments domaine-canvas)
grep -q -e '--shard' <<< "$entier" && fail "le groupe entier n'a pas de --shard"
[ "$($G arguments domaine-canvas-1sur2 | tail -2 | paste -sd' ' -)" = "--shard 0/2" ] || fail "la partie 1 sur 2 : --shard 0/2"
[ "$($G arguments domaine-canvas-2sur2 | tail -2 | paste -sd' ' -)" = "--shard 1/2" ] || fail "la partie 2 sur 2 : --shard 1/2"
[ "$($G arguments api-autres-3sur36 | tail -2 | paste -sd' ' -)" = "--shard 2/36" ] || fail "le groupe « autres » se joue aussi en parties"
autres=$($G arguments api-autres-3sur36)
grep -q -e '--exclude' <<< "$autres" || fail "une partie du groupe « autres » exclut les fichiers des autres groupes"

# 2. fichier sain
[ "$(jq '[.groupes[].nom] | length - (unique | length)' scripts/mutation-groupes.json)" -eq 0 ] || fail "noms de groupe uniques"
for c in $CRATES; do
  [ "$(jq --arg c "$c" '[.groupes[] | select(.crate == $c and .autres == true)] | length' scripts/mutation-groupes.json)" -eq 1 ] \
    || fail "$c : exactement un groupe « autres »"
done
[ "$(jq '[.groupes[] | select(has("parties") and ((.parties | type) != "number" or .parties < 2 or .parties != (.parties | floor)))] | length' scripts/mutation-groupes.json)" -eq 0 ] \
  || fail "« parties » est un entier d'au moins 2"
[ "$(jq '[.groupes[] | select((.autres == true) == (.fichiers != null))] | length' scripts/mutation-groupes.json)" -eq 0 ] \
  || fail "un groupe a des fichiers OU est le groupe « autres », jamais les deux ni aucun"
[ "$(jq '[.groupes[].fichiers[]? | select(startswith("crates/") | not)] | length' scripts/mutation-groupes.json)" -eq 0 ] \
  || fail "les motifs sont des chemins complets depuis la racine du dépôt (crates/…)"
for d in crates/*/; do
  c=$(basename "$d")
  [ "$(jq --arg c "$c" '.crates | has($c)' scripts/mutation-groupes.json)" = true ] || fail "la crate $c n'a pas de groupe"
done

# 3. exhaustivité : chaque fichier de production dans exactement un groupe
python3 -I - "$CRATES" <<'PY' || fail "exhaustivité des groupes"
import json, os, re, sys
groups = json.load(open("scripts/mutation-groupes.json"))["groupes"]
def rx(glob):  # motifs de cargo-mutants : * ne traverse pas les dossiers, ** les traverse
    out, i = "", 0
    while i < len(glob):
        if glob[i:i+2] == "**": out += ".*"; i += 2
        elif glob[i] == "*": out += "[^/]*"; i += 1
        elif glob[i] == "?": out += "[^/]"; i += 1
        else: out += re.escape(glob[i]); i += 1
    return re.compile("^" + out + "$")
bad = []
for crate in sys.argv[1].split():
    named = [(g["nom"], [rx(p) for p in g["fichiers"]]) for g in groups if g["crate"] == crate and "fichiers" in g]
    other = next(g["nom"] for g in groups if g["crate"] == crate and g.get("autres"))
    files = []
    for root, _, names in os.walk(f"crates/{crate}/src"):
        for n in names:
            p = os.path.join(root, n)
            if n.endswith(".rs") and not n.endswith("_tests.rs") and "/tests/" not in p: files.append(p)
    for p in sorted(files):
        hits = [nom for nom, rxs in named if any(r.match(p) for r in rxs)] or [other]
        if len(hits) != 1: bad.append(f"{p} : {hits}")
if bad: print("\n".join(bad)); sys.exit(1)
PY
# … et contre la liste de fichiers de cargo-mutants lui-même (l'union des groupes = la crate, sans doublon)
if command -v cargo-mutants >/dev/null 2>&1 && [ -f Cargo.toml ]; then
  for c in $CRATES; do
    cargo mutants --list-files --all-features --package "$c" 2>/dev/null | sort > "$work/$c.whole"
    : > "$work/$c.groups"
    for nom in $(jq -r --arg c "$c" '.groupes[] | select(.crate == $c) | .nom' scripts/mutation-groupes.json); do
      args=(); while IFS= read -r a; do args+=("$a"); done < <($G arguments "$nom")
      cargo mutants --list-files --all-features "${args[@]}" 2>/dev/null >> "$work/$c.groups"
    done
    sort "$work/$c.groups" > "$work/$c.sorted"
    [ -z "$(uniq -d "$work/$c.sorted")" ] || fail "$c : un fichier est dans deux groupes : $(uniq -d "$work/$c.sorted" | head -3)"
    diff -q "$work/$c.whole" "$work/$c.sorted" >/dev/null || fail "$c : l'union des groupes n'est pas la crate : $(diff "$work/$c.whole" "$work/$c.sorted" | head -3)"
  done
  # … et les parties d'un groupe à parties (--shard) se partagent ses erreurs : leur réunion est le groupe entier, sans doublon
  for nom in domaine-canvas; do
    n=$(jq -r --arg nom "$nom" '.groupes[] | select(.nom == $nom) | .parties' scripts/mutation-groupes.json)
    args=(); while IFS= read -r a; do args+=("$a"); done < <($G arguments "$nom")
    cargo mutants --list --all-features "${args[@]}" 2>/dev/null | sort > "$work/$nom.whole"
    : > "$work/$nom.parts"
    for k in $(seq 1 "$n"); do
      args=(); while IFS= read -r a; do args+=("$a"); done < <($G arguments "$nom-${k}sur$n")
      cargo mutants --list --all-features "${args[@]}" 2>/dev/null >> "$work/$nom.parts"
    done
    sort "$work/$nom.parts" | diff -q - "$work/$nom.whole" >/dev/null || fail "$nom : la réunion de ses parties n'est pas le groupe entier"
  done
  # … et la taille des parties (fiche 0149) : au plus erreurs_max_par_partie erreurs listées par partie (cargo-mutants
  # découpe en tranches consécutives de taille ceil(total / parties))
  for nom in $(jq -r '.crates as $c | .groupes[] | select($c[.crate].erreurs_max_par_partie != null) | .nom' scripts/mutation-groupes.json); do
    max=$(jq -r --arg nom "$nom" '.crates as $c | .groupes[] | select(.nom == $nom) | $c[.crate].erreurs_max_par_partie' scripts/mutation-groupes.json)
    parts=$(jq -r --arg nom "$nom" '.groupes[] | select(.nom == $nom) | (.parties // 1)' scripts/mutation-groupes.json)
    args=(); while IFS= read -r a; do args+=("$a"); done < <($G arguments "$nom")
    total=$(cargo mutants --list --all-features "${args[@]}" 2>/dev/null | wc -l | tr -d ' ')
    [ $(((total + parts - 1) / parts)) -le "$max" ] || fail "$nom : $total erreurs en $parts parties, plus de $max par partie : augmenter « parties »"
  done
else
  printf '(cargo-mutants absent : contrôle contre sa liste de fichiers sauté)\n'
fi

# 4. un groupe joué avec un faux cargo-mutants
cat > "$work/stub.sh" <<'STUB'
#!/usr/bin/env bash
echo "$*" >> "$STUB_LOG"
out=.; prev=""; iterate=0; list=0
for a in "$@"; do [ "$prev" = -o ] && out=$a; [ "$a" = --iterate ] && iterate=1; [ "$a" = --list ] && list=1; prev=$a; done
if [ "$list" -eq 1 ]; then n=${STUB_LISTED:-10}; i=0; while [ "$i" -lt "$n" ]; do echo "crates/x.rs:$i:1: replace f$i"; i=$((i + 1)); done; exit 0; fi
dir="$out/mutants.out"; mkdir -p "$dir"
[ -z "${STUB_STATUT_VU:-}" ] || cat "$dir/statut.txt" > "$STUB_STATUT_VU" 2>/dev/null
[ -z "${STUB_FAIL:-}" ] || exit "$STUB_FAIL"
m=${STUB_MISSED:-0}; t=${STUB_TIMEOUT:-0}
mk() { i=1; while [ "$i" -le "$2" ]; do echo "crates/domain/src/$1.rs:$i:1: replace f$i"; i=$((i + 1)); done; }
if [ "$iterate" -eq 0 ]; then
  printf '{"total_mutants":10,"caught":%s,"missed":%s,"timeout":%s,"unviable":0}' $((10 - m - t)) "$m" "$t" > "$dir/outcomes.json"
  mk miss "$m" > "$dir/missed.txt"; mk slow "$t" > "$dir/timeout.txt"
  exit $(( t > 0 ? 3 : (m > 0 ? 2 : 0) ))
fi
# rejeu : les dépassements passent (STUB_REPLAY=caught) ou persistent (timeout)
if [ "${STUB_REPLAY:-caught}" = timeout ]; then c=0; tt=$t; else c=$t; tt=0; fi
printf '{"total_mutants":%s,"caught":%s,"missed":%s,"timeout":%s,"unviable":0}' $((c + m + tt)) "$c" "$m" "$tt" > "$dir/outcomes.json"
mk miss "$m" > "$dir/missed.txt"; mk slow "$tt" > "$dir/timeout.txt"
exit $(( tt > 0 ? 3 : (m > 0 ? 2 : 0) ))
STUB
chmod +x "$work/stub.sh"
export STUB_LOG="$work/stub.log" MUTANTS_BIN="$work/stub.sh"
run() { rm -rf "$work/out"; : > "$STUB_LOG"; scripts/mutation-groupe.sh "$@" > "$work/run.log" 2>&1; }

run domaine-canvas-1sur2 "$work/out" || fail "tout attrapé : le groupe réussit"
grep -q -e '--package domain' "$STUB_LOG" && grep -q -e '--file crates/domain/src/canvas\*' "$STUB_LOG" || fail "les arguments du groupe vont à cargo-mutants"
grep -q -e '--shard 0/2' "$STUB_LOG" || fail "la partie 1 sur 2 joue la part 0/2"
grep -q -e '--timeout 30' "$STUB_LOG" || fail "domaine : coupure 30 s"
grep -q -e '--all-features' "$STUB_LOG" && grep -q -e '--jobs 4' "$STUB_LOG" && grep -q -e '--test-workspace=false' "$STUB_LOG" || fail "réglage commun : all-features, 4 tâches, tests de la crate seule"
[ "$(jq -r '"\(.groupe) \(.crate) \(.total) \(.caught) \(.missed) \(.timeout) \(.avant) \(.apres)"' "$work/out/mutants.out/bilan.json")" = "domaine-canvas-1sur2 domain 10 10 0 0 0 0" ] || fail "bilan chiffré"
jq -e '.duree_s | type == "number"' "$work/out/mutants.out/bilan.json" >/dev/null || fail "le bilan dit la durée"

run application-cas-d-usage-1sur3 "$work/out" || fail "application : le groupe réussit"
grep -q -e '--timeout 90' "$STUB_LOG" || fail "hors domaine : coupure 90 s"

if STUB_MISSED=2 run domaine-canvas-1sur2 "$work/out"; then fail "un survivant fait échouer le groupe"; fi
grep -q 'survivant(s) du groupe domaine-canvas-1sur2' "$work/run.log" || fail "le survivant est dit"
[ "$(jq '.missed' "$work/out/mutants.out/bilan.json")" -eq 2 ] || fail "le bilan est écrit même avec un survivant (artefact)"

STUB_TIMEOUT=3 run domaine-canvas-1sur2 "$work/out" || fail "des dépassements qui passent au rejeu : succès"
grep -q -e '--iterate' "$STUB_LOG" || fail "les dépassements sont rejoués"
[ "$(jq -r '"\(.avant) \(.apres)"' "$work/out/mutants.out/bilan.json")" = "3 0" ] || fail "bilan : dépassements avant et après rejeu"

STUB_TIMEOUT=3 STUB_REPLAY=timeout run domaine-canvas-1sur2 "$work/out" || fail "dépassement persistant : avertissement, pas d'échec"
grep -q '::warning::3 dépassement(s) persistent' "$work/run.log" || fail "avertissement chiffré"
[ "$(jq '.rejeu' "$work/out/mutants.out/bilan.json")" = true ] || fail "Linux : le bilan dit que les dépassements sont rejoués"

# macOS ne rejoue pas ses dépassements (fiche 0184) : aucun --iterate, dépassements avant = après, avertissement chiffré
STUB_TIMEOUT=3 run api-macos-1sur2 "$work/out" || fail "macOS : des dépassements sans rejeu avertissent, sans échec"
grep -q -e '--iterate' "$STUB_LOG" && fail "macOS : les dépassements ne sont pas rejoués"
[ "$(jq -r '"\(.timeout) \(.avant) \(.apres) \(.rejeu)"' "$work/out/mutants.out/bilan.json")" = "3 3 3 false" ] || fail "macOS : bilan sans rejeu (avant = après)"
grep -q '::warning::3 dépassement(s) persistent (sans rejeu sur cette machine' "$work/run.log" || fail "macOS : avertissement chiffré, sans rejeu"
if STUB_MISSED=1 STUB_TIMEOUT=2 run api-macos-1sur2 "$work/out"; then fail "macOS sans rejeu : un survivant fait toujours échouer le groupe"; fi

STUB_LISTED=0 run domaine-autres-1sur4 "$work/out" || fail "groupe sans erreur : succès"
[ "$(jq -r '"\(.total) \(.missed)"' "$work/out/mutants.out/bilan.json")" = "0 0" ] || fail "groupe vide : bilan à zéro"
[ "$(grep -c -v -e '--list' "$STUB_LOG" || true)" -eq 0 ] || fail "groupe vide : rien n'est muté"
if run groupe-qui-n-existe-pas "$work/out"; then fail "groupe inconnu : échec"; fi

# le statut du groupe (lu par le résumé) : « en-cours » pendant la mutation, « fini » avec le bilan, « echec » si l'outil échoue
STUB_STATUT_VU="$work/statut-vu" run domaine-canvas-1sur2 "$work/out" || fail "statut : le groupe réussit"
[ "$(cat "$work/statut-vu")" = "en-cours" ] || fail "statut : « en-cours » tant que la mutation tourne (un groupe coupé le garde)"
[ "$(cat "$work/out/mutants.out/statut.txt")" = "fini" ] || fail "statut : « fini » une fois le bilan écrit"
if STUB_FAIL=4 run domaine-canvas-1sur2 "$work/out"; then fail "tests de base en échec : le groupe échoue"; fi
[ "$(cat "$work/out/mutants.out/statut.txt")" = "echec" ] || fail "statut : « echec » quand l'outil échoue avant le bilan"
[ ! -f "$work/out/mutants.out/bilan.json" ] || fail "échec de l'outil : pas de bilan"

# 5. résumé : chaque groupe est dit tel qu'il est ; un groupe coupé ou sans bilan n'est jamais compté réussi ni attrapé
mkdir -p "$work/bilans/mutation-domaine-canvas" "$work/bilans/mutation-domaine-sens" "$work/bilans/mutation-api-coupe" "$work/bilans/mutation-api-echec"
echo '{"groupe":"domaine-canvas","crate":"domain","total":146,"caught":140,"missed":0,"timeout":1,"unviable":5,"avant":2,"apres":1,"duree_s":754}' > "$work/bilans/mutation-domaine-canvas/bilan.json"
echo '{"groupe":"domaine-sens","crate":"domain","total":228,"caught":220,"missed":3,"timeout":0,"unviable":5,"avant":0,"apres":0,"duree_s":61}' > "$work/bilans/mutation-domaine-sens/bilan.json"
echo 'en-cours' > "$work/bilans/mutation-api-coupe/statut.txt"
mkdir -p "$work/bilans/mutation-api-mac"
echo '{"groupe":"api-mac","crate":"api","total":20,"caught":17,"missed":0,"timeout":3,"unviable":0,"avant":3,"apres":3,"rejeu":false,"duree_s":600}' > "$work/bilans/mutation-api-mac/bilan.json"
echo 'echec' > "$work/bilans/mutation-api-echec/statut.txt"
matrice='{"include":[{"nom":"domaine-canvas"},{"nom":"domaine-sens"},{"nom":"api-mac"},{"nom":"api-session"},{"nom":"api-coupe"},{"nom":"api-echec"}]}' 
scripts/mutation-resume.sh "$work/bilans" "$matrice" > "$work/resume.md"
r() { grep -q -F -e "$1" "$work/resume.md" || fail "résumé : $2"; }
r '- **domaine-canvas** : 146 erreurs, 140 attrapées, 0 survivantes, 1 dépassements (2 avant rejeu), 5 non compilables, 12 min 34 s' "groupe complet sans survivant : une ligne chiffrée"
grep -F -e '**domaine-canvas**' "$work/resume.md" | grep -q 'SURVIVANT' && fail "résumé : un groupe sans survivant n'est pas signalé"
r 'domaine-sens** : 228 erreurs, 220 attrapées, 3 survivantes' "groupe avec survivant : ligne chiffrée"
grep -F -e '**domaine-sens**' "$work/resume.md" | grep -q 'SURVIVANT' || fail "résumé : un survivant est signalé"
r '- **api-session** : SANS BILAN' "groupe sans rien reçu : dit « sans bilan »"
r '- **api-coupe** : COUPÉ PAR GITHUB' "groupe coupé : dit « coupé par GitHub »"
r '- **api-echec** : ÉCHEC AVANT LA FIN' "groupe en échec : distinct du groupe coupé"
for g in api-session api-coupe api-echec; do
  grep -F -e "**$g**" "$work/resume.md" | grep -q -E '[0-9]+ (erreurs|attrapées|survivantes)' && fail "résumé : $g n'est jamais compté attrapé ni réussi"
done
r '- **api-mac** : 20 erreurs, 17 attrapées, 0 survivantes, 3 dépassements (sans rejeu), 0 non compilables, 10 min 0 s' "groupe d'une machine sans rejeu : dit « sans rejeu »"
r 'Total** : 6 groupes' "total : nombre de groupes"
r '- groupes avec bilan : 3 ; coupés par GitHub : 1 ; en échec avant la fin : 1 ; sans bilan : 1' "total : les groupes sans résultat sont comptés à part, par cause"
r '- erreurs au total : 394 ; attrapées : 377 ; survivantes : 3 ; non compilables : 10 ; dépassements persistants : 4' "total : les cinq nombres"
r '- taux d'"'"'attrapées : 377 sur 384 (erreurs moins non compilables, groupes avec bilan seulement) = 98,2 %' "total : taux avec son dénominateur"
r '- sans résultat, ni réussis ni attrapés : api-session, api-coupe, api-echec' "total : les groupes sans résultat sont nommés"
r '**Incomplet**' "total : un groupe sans résultat rend le résumé incomplet"
if grep -q '^|' "$work/resume.md"; then fail "résumé : pas de tableau"; fi
r 'aucune machine attribuée par GitHub' "groupe sans bilan : dit la cause la plus fréquente (pas de machine) et sa relance"

# 5 bis. relance des groupes sans machine (complément du 28/12) : seuls les groupes annulés sans nom de machine
echo '{"jobs":[{"name":"matrice","conclusion":"success","runner_name":"GitHub Actions 1"},
  {"name":"infrastructure-index","conclusion":"cancelled","runner_name":""},
  {"name":"app-autres","conclusion":"cancelled","runner_name":null},
  {"name":"infrastructure-autres-5sur6","conclusion":"failure","runner_name":"GitHub Actions 7"},
  {"name":"infrastructure-notes","conclusion":"cancelled","runner_name":"GitHub Actions 9"}]}
{"jobs":[{"name":"domaine-sens","conclusion":"success","runner_name":"GitHub Actions 3"},
  {"name":"infrastructure-calcul-historique","conclusion":"cancelled"},
  {"name":"resume","conclusion":"cancelled","runner_name":""}]}' > "$work/travaux.json"
[ "$(scripts/mutation-relance.sh groupes "$work/travaux.json" | tr '\n' ' ')" = "app-autres infrastructure-calcul-historique infrastructure-index " ] \
  || fail "relance : seuls les groupes annulés sans machine, toutes pages réunies, sans matrice ni résumé"
scripts/mutation-relance.sh >/dev/null 2>&1 && fail "relance : sans sous-commande, refusé"
rwf=.github/workflows/mutation-relance.yml
if command -v ruby >/dev/null 2>&1; then
  ruby -ryaml -rjson -e 'puts JSON.generate(YAML.safe_load(File.read(ARGV[0]), aliases: true))' "$rwf" > "$work/rwf.json" || fail "le YAML de la relance est valide"
  rchk() { jq -e "$1" "$work/rwf.json" >/dev/null || fail "relance GitHub : $2"; }
  rchk '(.["true"] // .on).workflow_run.workflows == ["mutation"] and (.["true"] // .on).workflow_run.types == ["completed"]' "déclenchée à la fin de la mutation"
  rchk '.jobs.relance.if | contains("workflow_run.event == '"'"'schedule'"'"'") and contains("run_attempt == 1")' "une seule relance : nuit programmée seulement"
  rchk '.permissions.actions == "write"' "droit de lancer le travail de mutation"
  rchk '[.jobs.relance.steps[].run // "" | contains("scripts/mutation-relance.sh groupes") and contains("gh workflow run mutation.yml")] | any' "liste tirée du script, chaque groupe relancé seul"
fi
grep -E '^\s*(- )?uses:' "$rwf" | grep -q -v -E '@v[0-9]+\.[0-9]+\.[0-9]+$' && fail "relance : une action n'est pas épinglée à une version exacte"

# tous les groupes ont un bilan : complet, et un taux de 100 % seulement s'il est atteint
mkdir -p "$work/bilans2/mutation-domaine-canvas"
cp "$work/bilans/mutation-domaine-canvas/bilan.json" "$work/bilans2/mutation-domaine-canvas/"
scripts/mutation-resume.sh "$work/bilans2" '{"include":[{"nom":"domaine-canvas"}]}' > "$work/resume2.md"
grep -q -F -e '**Incomplet**' "$work/resume2.md" && fail "résumé : tous les groupes ont un bilan, pas d'« incomplet »"
grep -q -F -e '- taux d'"'"'attrapées : 140 sur 141 (erreurs moins non compilables, groupes avec bilan seulement) = 99,3 %' "$work/resume2.md" || fail "résumé : taux du groupe seul"
grep -q -F -e 'sans résultat' "$work/resume2.md" && fail "résumé : pas de ligne « sans résultat » quand tous ont un bilan"
# aucun groupe compilable : pas de division par zéro
mkdir -p "$work/bilans3/mutation-vide"
echo '{"groupe":"vide","crate":"domain","total":0,"caught":0,"missed":0,"timeout":0,"unviable":0,"avant":0,"apres":0,"duree_s":3}' > "$work/bilans3/mutation-vide/bilan.json"
scripts/mutation-resume.sh "$work/bilans3" '{"include":[{"nom":"vide"}]}' > "$work/resume3.md" || fail "résumé : groupe vide sans erreur de calcul"
grep -q -F -e '- taux d'"'"'attrapées : sans objet (0 erreur compilable)' "$work/resume3.md" || fail "résumé : taux sans objet quand aucune erreur compilable"

# 6. le travail GitHub
wf=.github/workflows/mutation.yml
[ ! -f .github/workflows/mutation-domaine.yml ] || fail "l'ancien travail du domaine seul a disparu"
if command -v ruby >/dev/null 2>&1; then
  ruby -ryaml -rjson -e 'puts JSON.generate(YAML.safe_load(File.read(ARGV[0]), aliases: true))' "$wf" > "$work/wf.json" || fail "le YAML du travail est valide"
  chk() { jq -e "$1" "$work/wf.json" >/dev/null || fail "travail GitHub : $2"; }
  chk '(.["true"] // .on).schedule[0].cron == "17 2 * * *"' "planning 02:17 UTC"
  chk '(.["true"] // .on).workflow_dispatch.inputs.groupe.required == false' "entrée facultative « groupe »"
  chk '.jobs.mutation.strategy["fail-fast"] == false' "fail-fast: false"
  chk '.jobs.mutation.strategy.matrix == "${{ fromJSON(needs.matrice.outputs.matrice) }}"' "matrice lue du fichier de groupes"
  chk '.jobs.mutation["timeout-minutes"] == 160' "160 minutes par groupe"
  chk '[.jobs.mutation.steps[] | select(.name == "Mutation du groupe")][0]["timeout-minutes"] == 150' "étape de mutation coupée à 150 minutes (10 de moins que le travail : le bilan est toujours joint)"
  chk '.jobs.mutation["runs-on"] == "${{ matrix.machine }}"' "machine du groupe"
  chk '[.jobs.mutation.steps[] | select((.if // "") | (contains("runner.os == '"'"'Linux'"'"'") and contains("matrix.crate == '"'"'api'"'"'"))) | .run | contains("libwebkit2gtk-4.1-dev") and contains("libgtk-3-dev")] == [true]' \
    "l'api sous Linux : GTK et WebKitGTK 4.1 installés avant la mutation (fiche 0184, complément du 10/12)"
  chk '.jobs.resume.if | contains("always()")' "résumé toujours joué"
  chk '[.jobs.resume.steps[].name] | index("Summary") != null' "étape Summary"
else
  printf '(ruby absent : validation du YAML sautée)\n'
fi
grep -E '^\s*(- )?uses:' "$wf" | grep -q -v -E '@v[0-9]+\.[0-9]+\.[0-9]+$' && fail "une action n'est pas épinglée à une version exacte"

# 7. le coût d'une erreur de l'api et d'infrastructure : chaque fichier de tests/ est un programme à lier à toute la crate
# (Tauri compris pour l'api) à chaque erreur essayée ; les commandes de l'api sont réunies dans tests/ipc_commands/ (un
# seul programme), les adaptateurs d'infrastructure dans tests/adapters/ (un seul programme, plus tests/meaning/)
programmes=$(find crates/api/tests -maxdepth 1 -name '*.rs' | wc -l | tr -d ' ')
[ "$programmes" -le 6 ] || fail "crates/api/tests : $programmes programmes de test (6 au plus) : ranger les nouveaux tests d'IPC dans tests/ipc_commands/ (fiche 0149)"
[ -f crates/api/tests/ipc_commands/main.rs ] || fail "les tests d'IPC sont réunis dans tests/ipc_commands/main.rs"
programmes=$(find crates/infrastructure/tests -maxdepth 1 -name '*.rs' | wc -l | tr -d ' ')
[ "$programmes" -le 6 ] || fail "crates/infrastructure/tests : $programmes programmes de test (6 au plus) : ranger les nouveaux tests dans tests/adapters/ (fiche 0152)"
[ -f crates/infrastructure/tests/adapters/main.rs ] || fail "les tests des adaptateurs sont réunis dans tests/adapters/main.rs"
# 8. nuits de mutation (fiche 0184)
F=scripts/mutation-groupes.json
for m in $(jq -r '[.crates[].machine] | unique[]' "$F"); do
  jq -e --arg m "$m" '.machines[$m] | (.nuits | type == "number" and . >= 1 and . == floor) and (.travaux_max_par_nuit | type == "number" and . >= 1)' "$F" >/dev/null \
    || fail "la machine $m a ses nuits (entier, au moins 1) et son plafond de travaux par nuit"
done
[ "$(jq '.machines["ubuntu-latest"].nuits' "$F")" -eq 1 ] || fail "Linux (20 machines en même temps) : tout chaque nuit"
[ "$(jq '.machines["macos-latest"].nuits' "$F")" -eq 1 ] || fail "macOS (5 machines en même temps) : tout chaque nuit depuis que l'api joue sur Linux (16 travaux ; fiche 0184, complément du 10/12)"
[ "$(jq '.machines["macos-latest"].travaux_max_par_nuit' "$F")" -eq 44 ] || fail "macOS : au plus 44 travaux par nuit (44 x 30 minutes mesurées / 5 machines = 4 h 24, sous les 5 h 53 d'attente après lesquelles GitHub abandonne)"
[ "$(jq '.machines["ubuntu-latest"].travaux_max_par_nuit' "$F")" -eq 120 ] || fail "Linux : au plus 120 travaux par nuit (120 x 30 minutes / 20 machines = 3 h)"
# rejeu des dépassements (fiches 0053 et 0184) : Linux les rejoue, macOS non ; chaque travail suit sa machine
[ "$(jq '.machines["ubuntu-latest"].rejeu' "$F")" = true ] || fail "Linux : les dépassements sont rejoués (fiche 0053)"
[ "$(jq '.machines["macos-latest"].rejeu' "$F")" = false ] || fail "macOS : aucun rejeu des dépassements (fiche 0184 : 185 minutes de machine pour 4 dépassements tranchés sur 225)"
[ "$(jq --slurpfile f "$F" '[.include[] | select(.rejeu != $f[0].machines[.machine].rejeu)] | length' <<< "$all")" -eq 0 ] \
  || fail "chaque travail rejoue ses dépassements selon sa machine"
[ "$($G rejeu domaine-canvas-1sur2)" = true ] && [ "$($G rejeu api-codex-1sur2)" = true ] && [ "$($G rejeu api-macos-1sur2)" = false ] \
  || fail "rejeu d'un travail : celui de sa machine (celle de son groupe d'abord)"
if $G rejeu groupe-qui-n-existe-pas >/dev/null 2>&1; then fail "rejeu d'un groupe inconnu : refusé"; fi
[ "$(jq '.crates.api.erreurs_max_par_partie' "$F")" -eq 25 ] || fail "api : parties de 25 erreurs listées au plus"
[ "$(jq '[.include[] | select(.nuit | type != "number")] | length' <<< "$all")" -eq 0 ] || fail "chaque travail de la matrice dit sa nuit"
N=$(jq '[.machines[].nuits] | max' "$F")
[ "$($G nuit 0)" = 1 ] && [ "$($G nuit "$N")" = 1 ] && [ "$($G nuit 1)" = $((1 % N + 1)) ] && [ "$($G nuit 20432)" = $((20432 % N + 1)) ] \
  || fail "la nuit du jour : jour modulo le nombre de nuits, plus 1"
for faux in nuit-0 "nuit-$((N + 1))" nuit-x; do
  if $G matrice "$faux" >/dev/null 2>&1; then fail "une nuit qui n'existe pas est refusée : $faux"; fi
done
if $G nuit x >/dev/null 2>&1; then fail "un jour qui n'est pas un nombre est refusé"; fi
: > "$work/nuits"
for k in $(seq 1 "$N"); do
  nuitk=$($G matrice "nuit-$k")
  jq -r '.include[] | .nom' <<< "$nuitk" >> "$work/nuits"
  for m in $(jq -r '.machines | keys[]' "$F"); do
    n=$(jq --arg m "$m" '[.include[] | select(.machine == $m)] | length' <<< "$nuitk")
    max=$(jq --arg m "$m" '.machines[$m].travaux_max_par_nuit' "$F")
    [ "$n" -le "$max" ] || fail "nuit $k : $n travaux $m, plus de $max : augmenter ses nuits ou grossir ses parties"
  done
  [ "$(jq '[.include[] | select(.machine == "ubuntu-latest")] | length' <<< "$nuitk")" -eq "$(jq '[.include[] | select(.machine == "ubuntu-latest")] | length' <<< "$all")" ] \
    || fail "nuit $k : tous les travaux Linux"
done
# chaque travail d'une machine à plusieurs nuits joue une seule de ses nuits ; un travail d'une machine à 1 nuit, chaque nuit
attendu=$(jq --argjson n "$N" --slurpfile f "$F" '[.include[] | if $f[0].machines[.machine].nuits == 1 then $n else 1 end] | add' <<< "$all")
[ "$(wc -l < "$work/nuits" | tr -d ' ')" -eq "$attendu" ] || fail "les nuits se partagent les travaux sans doublon"
[ "$(sort -u "$work/nuits" | wc -l | tr -d ' ')" -eq "$(jq '.include | length' <<< "$all")" ] || fail "la réunion des nuits est la matrice entière"
# répartition : rang du travail parmi ceux de sa machine, modulo ses nuits (vérifié sur un fichier de groupes d'essai)
cat > "$work/groupes.json" <<'JSON'
{"crates": {"l": {"delai": 30, "machine": "lin"}, "m": {"delai": 90, "machine": "mac"}},
 "machines": {"lin": {"nuits": 1, "travaux_max_par_nuit": 9}, "mac": {"nuits": 3, "travaux_max_par_nuit": 9}},
 "groupes": [{"nom": "m-a", "titre": "a", "crate": "m", "parties": 4, "fichiers": ["crates/m/a.rs"]},
             {"nom": "l-b", "titre": "b", "crate": "l", "fichiers": ["crates/l/b.rs"]},
             {"nom": "m-c", "titre": "c", "crate": "m", "fichiers": ["crates/m/c.rs"]},
             {"nom": "l-d", "titre": "d", "crate": "l", "machine": "mac", "fichiers": ["crates/l/d.rs"]}]}
JSON
essai=$(MUTATION_GROUPES="$work/groupes.json" $G matrice)
[ "$(jq -r '[.include[] | "\(.nom)=\(.nuit)"] | join(" ")' <<< "$essai")" = "m-a-1sur4=1 m-a-2sur4=2 m-a-3sur4=3 m-a-4sur4=1 l-b=1 m-c=2 l-d=3" ] \
  || fail "répartition des nuits : rang parmi les travaux de la machine, modulo ses nuits, plus 1"
[ "$(jq -r '.include[] | select(.nom == "l-d") | "\(.machine) \(.delai)"' <<< "$essai")" = "mac 30" ] \
  || fail "la machine d'un groupe passe avant celle de sa crate (le délai reste celui de la crate)"
[ "$(MUTATION_GROUPES="$work/groupes.json" $G matrice nuit-2 | jq -r '[.include[].nom] | join(" ")')" = "m-a-2sur4 l-b m-c" ] \
  || fail "la nuit 2 : les travaux macOS de la nuit 2 et tous les travaux Linux"
[ "$(MUTATION_GROUPES="$work/groupes.json" $G nuit 5)" = 3 ] || fail "la nuit du jour suit le plus grand nombre de nuits"
grep -q -F -e 'GROUPE="nuit-$(scripts/mutation-groupes.sh nuit "$(( $(date -u +%s) / 86400 ))")"' "$wf" \
  || fail "travail GitHub : sans groupe nommé, la nuit du jour (jours depuis 1970)"

# 9. ce qui dépend de macOS se mute sur macOS (fiche 0184, complément du 10/12) : un fichier qui emploie objc2 ou la
# fenêtre du Mac (ns_window), ou dont une partie (autre qu'une déclaration de module) ne se compile que sur un système
# (cfg target_os), est dans un groupe joué sur macOS : sous Linux, ses erreurs introduites ne seraient pas compilées,
# donc jamais attrapées. Les fichiers exclus de toute mutation (.cargo/mutants.toml) ne comptent pas.
cat > "$work/mac.py" <<'PY'
import json, os, re, sys
f = json.load(open(sys.argv[2]))
excl = re.findall(r'"([^"]+)"', re.search(r"^exclude_globs = \[(.*)\]$", open(".cargo/mutants.toml").read(), re.M).group(1))
def rx(glob):
    out, i = "", 0
    while i < len(glob):
        if glob[i:i+2] == "**": out += ".*"; i += 2
        elif glob[i] == "*": out += "[^/]*"; i += 1
        else: out += re.escape(glob[i]); i += 1
    return re.compile("^" + out + "$")
def mac_only(text):
    if re.search(r"\bobjc2|ns_window\(", text): return True
    lines = text.splitlines()
    for i, l in enumerate(lines):
        if re.match(r"\s*#\[cfg\(.*target_os", l):
            nxt = next((x.strip() for x in lines[i+1:] if not x.strip().startswith(("#[", "//"))), "")
            if not re.match(r"(pub(\(crate\))? )?mod \w+;", nxt): return True
    return False
bad = []
for crate in sys.argv[1].split():
    groups = [g for g in f["groupes"] if g["crate"] == crate]
    for root, _, names in os.walk(f"crates/{crate}/src"):
        for n in names:
            p = os.path.join(root, n)
            if not n.endswith(".rs") or n.endswith("_tests.rs") or any(rx(e).match(p) for e in excl): continue
            if not mac_only(open(p).read()): continue
            g = next((g for g in groups if any(rx(m).match(p) for m in g.get("fichiers", []))), None) \
                or next(g for g in groups if g.get("autres"))
            if g.get("machine", f["crates"][crate]["machine"]) != "macos-latest": bad.append(f"{p} : {g['nom']}")
if bad: print("\n".join(bad)); sys.exit(1)
PY
python3 -I "$work/mac.py" "$CRATES" "$F" || fail "un fichier propre à macOS est muté sur Linux : le mettre dans un groupe macOS"
# … et la preuve voit vraiment un fichier propre à macOS : le groupe api-macos remis sur la machine de sa crate (Linux)
jq '(.groupes[] | select(.nom == "api-macos")) |= del(.machine)' "$F" > "$work/sans-mac.json"
python3 -I "$work/mac.py" "$CRATES" "$work/sans-mac.json" > "$work/sans-mac.txt" && fail "le groupe api-macos sur Linux est refusé"
grep -q 'crates/api/src/pdf.rs : api-macos' "$work/sans-mac.txt" && grep -q 'crates/api/src/commands/menu.rs : api-macos' "$work/sans-mac.txt" \
  || fail "propre à macOS : objc2 (pdf.rs) et une fonction réservée à un système (menu.rs) sont vus"

printf '✓ mutation par groupes : matrice, exhaustivité, groupe, résumé, travail GitHub, coût de l'"'"'api et d'"'"'infrastructure, nuits, machines\n'
