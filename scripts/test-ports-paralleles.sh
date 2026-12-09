#!/usr/bin/env bash
# Preuve que plusieurs dossiers de travail jouent leurs tests d'écran en même temps (fiche 0177) : aucun des serveurs
# que lancent les tests de l'interface ne réclame un port réseau fixe.
#   Les anciens ports fixes (23315 : tests d'écran de Vitest ; 5174 : parcours ; 5175 : régression visuelle) sont
#   tenus occupés par ce script pendant toute la preuve, puis, en même temps et deux fois chacun : un petit groupe de
#   tests d'écran (Vitest, WebKit), un parcours (Playwright) et une photo de la régression visuelle. Les six lancements
#   doivent réussir.
# Jouée par `scripts/ci.sh --fonction`, et par la barrière quand une configuration de serveur de test change.
set -euo pipefail
cd "$(dirname "$0")/../ui"
work=$(mktemp -d)
holder=""
trap '[ -z "$holder" ] || kill "$holder" 2>/dev/null || true; rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

readonly OLD_PORTS=(23315 5174 5175)
# Un serveur web par port et par adresse (localhost en IPv4 et en IPv6, puis toutes les adresses : Vite prend localhost
# même quand toutes les adresses sont tenues), qui répond 404 : un serveur de test qui demanderait encore l'un de ces
# ports échoue (un serveur qui ne répondrait pas ferait attendre Playwright sans fin au lieu d'échouer).
node -e '
  const http = require("node:http");
  const ports = process.argv.slice(1).map(Number);
  const hosts = ["127.0.0.1", "::1", "::"];
  let open = 0;
  for (const port of ports) for (const host of hosts) {
    http.createServer((_, response) => { response.statusCode = 404; response.end(); })
      .listen(port, host, () => { if (++open === ports.length * hosts.length) console.log("tenus"); })
      .on("error", (error) => { console.error(`port ${port} (${host}) : ${error.message}`); process.exit(1); });
  }
' "${OLD_PORTS[@]}" > "$work/holder.log" 2>&1 &
holder=$!
for _ in $(seq 1 50); do
  grep -q tenus "$work/holder.log" && break
  kill -0 "$holder" 2>/dev/null || fail "ports ${OLD_PORTS[*]} impossibles à tenir : $(cat "$work/holder.log")"
  sleep 0.1
done
grep -q tenus "$work/holder.log" || fail "ports ${OLD_PORTS[*]} toujours pas tenus après 5 s"

# Chaque lancement est coupé après LAUNCH_LIMIT secondes : un serveur qui attendrait sans fin devient un échec.
readonly LAUNCH_LIMIT=300
launch() {
  local name=$1
  shift
  (perl -e 'alarm shift; exec @ARGV' "$LAUNCH_LIMIT" "$@" > "$work/$name.log" 2>&1; printf '%s' "$?" > "$work/$name.code") &
}
for copy in 1 2; do
  launch "ecran-$copy" npx --no-install vitest run --project écran src/components/base/element.browser.test.ts
  launch "parcours-$copy" npx --no-install playwright test e2e/working-language.spec.ts \
    --output "$work/parcours-$copy-resultats"
  launch "visuel-$copy" npx --no-install playwright test -c playwright.visuel.config.ts -g "editeur, thème clair" \
    --update-snapshots=none --output "$work/visuel-$copy-resultats"
done
for job in $(jobs -p); do [ "$job" = "$holder" ] || wait "$job" || true; done

failed=0
for name in ecran-1 ecran-2 parcours-1 parcours-2 visuel-1 visuel-2; do
  # Un code 0 ne suffit pas : le lancement doit avoir joué au moins un test réussi.
  if [ "$(cat "$work/$name.code" 2>/dev/null)" != 0 ] || ! grep -q -E '[0-9]+ passed' "$work/$name.log"; then
    failed=1
    printf '✗ %s, lancé en même temps que les autres, a échoué :\n' "$name" >&2
    tail -n 15 "$work/$name.log" >&2
  fi
done
[ "$failed" -eq 0 ] || fail "deux dossiers de travail ne peuvent pas jouer leurs tests d'écran en même temps"
printf '✓ Six lancements simultanés réussis, anciens ports fixes occupés (%s)\n' "${OLD_PORTS[*]}"
