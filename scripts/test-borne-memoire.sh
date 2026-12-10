#!/usr/bin/env bash
# Scénarios de preuve de la borne mémoire des tests de la mutation (scripts/borne-memoire.sh, doc/decisions/0182).
# Limite de 64 Mo et programmes qui grossissent de 100 Mo par seconde : la preuve n'occupe presque rien sur le Mac.
#   1. --variable : la variable de cargo de la machine (CARGO_TARGET_<MACHINE>_RUNNER), chemin absolu du script ;
#   2. programme normal : sortie et code rendus tels quels (0, 3) ;
#   3. programme qui grossit sans fin : tué seul, au-dessus de la limite, code 137, message chiffré ;
#   4. coupure de délai de cargo-mutants (SIGTERM au lanceur) : le programme de test s'arrête aussi ;
#   5. de bout en bout dans cargo : un test qui remplit une liste sans fin fait échouer cargo test (cargo survit et rend
#      un code non nul, celui du programme tué), ce que cargo-mutants compte comme une erreur attrapée ; un test normal passe par le lanceur.
#   6. les chemins de la mutation (groupes de nuit, rejeu compris, ci.sh, crochet après commit) posent le lanceur.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
borne="$root/scripts/borne-memoire.sh"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
export MUTATION_MEMOIRE_MO=64 BORNE_MEMOIRE_PAS=0.05
# Grossit de 10 Mo toutes les 0,1 s, sans fin (perl : présent sur macOS et sur Linux).
grow='my @a; while (1) { push @a, "x" x 10_000_000; select(undef, undef, undef, 0.1) }'

# 1. --variable
host=$(rustc -vV | sed -n 's/^host: //p')
expected="CARGO_TARGET_$(printf '%s' "$host" | tr 'a-z-' 'A-Z_')_RUNNER=$borne"
[ "$(scripts/borne-memoire.sh --variable)" = "$expected" ] || fail "--variable : attendu $expected"
[ "$(cd /tmp && "$borne" --variable)" = "$expected" ] || fail "--variable : chemin absolu attendu, d'où qu'on l'appelle"

# Limite par défaut : 1,5 Go (fiche 0182 : plus de trois fois le plus gros programme de test mesuré, 445 Mo).
grep -q '^readonly DEFAULT_LIMIT_MB=1536$' scripts/borne-memoire.sh || fail "limite par défaut attendue : 1536 Mo"

# 2. programme normal : sortie et code inchangés
[ "$("$borne" sh -c 'echo bonjour')" = bonjour ] || fail "la sortie du programme doit passer telle quelle"
code=0; "$borne" sh -c 'exit 3' || code=$?
[ "$code" -eq 3 ] || fail "le code du programme doit être rendu tel quel (attendu 3, obtenu $code)"
code=0; "$borne" > /dev/null 2>&1 || code=$?
[ "$code" -eq 2 ] || fail "sans programme : code 2 attendu (obtenu $code)"

# 3. programme qui grossit sans fin : tué au-dessus de 64 Mo, bien avant 1 Go
start=$SECONDS
code=0; "$borne" perl -e "$grow" 2> "$work/err" || code=$?
[ "$code" -eq 137 ] || fail "programme trop gros : code 137 attendu (obtenu $code)"
grep -q "borne mémoire : perl tué à [0-9]* Mo, limite 64 Mo" "$work/err" || fail "message chiffré attendu : $(cat "$work/err")"
killed_at=$(sed -n 's/.*tué à \([0-9]*\) Mo.*/\1/p' "$work/err")
[ "$killed_at" -gt 64 ] && [ "$killed_at" -lt 200 ] || fail "tué à $killed_at Mo : attendu juste au-dessus de 64 Mo"
[ $((SECONDS - start)) -lt 20 ] || fail "le programme trop gros doit être tué en quelques secondes"
# Juste sous la limite : jamais tué.
code=0; MUTATION_MEMOIRE_MO=400 "$borne" perl -e 'my $s = "x" x 100_000_000; select(undef, undef, undef, 0.5)' || code=$?
[ "$code" -eq 0 ] || fail "un programme sous la limite ne doit pas être tué (code $code)"

# 4. SIGTERM au lanceur (coupure de délai) : le programme s'arrête aussi
"$borne" perl -e 'open my $f, ">", $ARGV[0]; print $f $$; close $f; sleep 60' "$work/pid" &
runner=$!
for _ in $(seq 1 50); do [ -s "$work/pid" ] && break; sleep 0.1; done
child=$(cat "$work/pid")
kill -TERM "$runner"
wait "$runner" 2>/dev/null || true
for _ in $(seq 1 30); do kill -0 "$child" 2>/dev/null || break; sleep 0.1; done
! kill -0 "$child" 2>/dev/null || { kill -KILL "$child"; fail "coupure de délai : le programme de test survit au lanceur"; }

# 5. de bout en bout dans cargo test, comme sous cargo-mutants
if command -v cargo > /dev/null; then
  mkdir -p "$work/c/src"
  printf '[package]\nname = "borne"\nversion = "0.1.0"\nedition = "2021"\n[workspace]\n' > "$work/c/Cargo.toml"
  cat > "$work/c/src/lib.rs" <<'RUST'
#[cfg(test)]
mod tests {
    #[test]
    fn normal() {
        assert_eq!(1 + 1, 2);
    }
    #[test]
    fn sans_fin() {
        if std::env::var_os("BORNE_SANS_FIN").is_none() {
            return;
        }
        let mut lines = Vec::new();
        loop {
            lines.push(vec![1u8; 10_000_000]);
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
    }
}
RUST
  export "$(scripts/borne-memoire.sh --variable)"
  (cd "$work/c" && CARGO_TARGET_DIR="$work/c/target" cargo test -q > "$work/ok.log" 2>&1) \
    || fail "un test normal doit passer par le lanceur : $(tail -5 "$work/ok.log")"
  code=0
  (cd "$work/c" && BORNE_SANS_FIN=1 CARGO_TARGET_DIR="$work/c/target" cargo test -q > "$work/ko.log" 2>&1) || code=$?
  # cargo rend le code du programme de test (137) : cargo-mutants compte tout code non nul comme une erreur attrapée.
  [ "$code" -ne 0 ] || fail "test sans fin : cargo test doit échouer : $(tail -5 "$work/ko.log")"
  grep -q "borne mémoire : borne-.* tué à" "$work/ko.log" || fail "le journal du test doit dire la borne mémoire"
  grep -q "error: test failed" "$work/ko.log" || fail "cargo lui-même doit survivre et dire l'échec du test"
fi

# 6. les chemins de la mutation posent le lanceur avant cargo-mutants (le rejeu en hérite)
for f in scripts/mutation-groupe.sh scripts/ci.sh scripts/mutation-diff.sh; do
  grep -q 'borne-memoire.sh --variable' "$f" || fail "$f doit poser la borne mémoire (scripts/borne-memoire.sh --variable)"
done
printf '✓ borne mémoire : variable de cargo, code rendu, programme trop gros tué seul, coupure de délai, cargo test en échec\n'
