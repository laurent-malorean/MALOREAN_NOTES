#!/usr/bin/env bash
# Preuves de scripts/version-coherente.sh, jouées sur de faux fichiers Cargo.toml et ui/package.json rangés dans
# un dossier temporaire (VERSION_RACINE) :
#   numéros identiques -> 0 et le numéro écrit ; Cargo.toml et package.json différents -> 1 ; tag identique -> 0 ;
#   tag différent, sans `v`, avec un suffixe ou incomplet -> 1 ; numéro incomplet ou absent -> 1 ; la version d'une
#   dépendance n'est jamais prise pour celle du paquet ; le vrai dépôt est cohérent ; le workflow de fabrication
#   joue ce script avant toute compilation, ne publie que sur un tag, ne donne `contents: write` qu'à la publication,
#   fabrique deux cibles (Apple Silicon, Intel) par une matrice, contrôle le macOS minimum avant de composer chaque dmg
#   `MALOREAN-Notes-<numéro>-<architecture>.dmg`, et joint les deux à la Release qui dit comment choisir (fiche 0115).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

# write_versions <version de Cargo.toml> <version de package.json> : un faux dépôt dans $work.
write_versions() {
  mkdir -p "$work/ui"
  printf '[workspace]\nmembers = ["crates/*"]\n\n[workspace.package]\nversion = "%s"\nedition = "2024"\n\n[workspace.dependencies]\nserde = { version = "9.9.9" }\n' "$1" > "$work/Cargo.toml"
  printf '{\n  "name": "ui",\n  "private": true,\n  "version": "%s",\n  "dependencies": {\n    "vite": "^9.9.9"\n  }\n}\n' "$2" > "$work/ui/package.json"
}
check() { VERSION_RACINE=$work "$ROOT/scripts/version-coherente.sh" "$@" 2>&1; }
expect_ok() { out=$(check "${@:2}") || fail "$1 : devrait réussir ($out)"; }
expect_ko() { if out=$(check "${@:3}"); then fail "$1 : devrait échouer"; fi; printf '%s' "$out" | grep -q -- "$2" || fail "$1 : raison attendue « $2 », reçu « $out »"; }

write_versions 1.2.3 1.2.3
expect_ok "numéros identiques, sans tag"
[ "$(check)" = 1.2.3 ] || fail "le numéro doit être écrit sur la sortie"
expect_ok "tag identique" v1.2.3
expect_ko "tag plus récent" "ne porte pas le numéro" v1.2.4
expect_ko "tag plus ancien" "ne porte pas le numéro" v1.2.2
expect_ko "tag sans v" "n'est pas de la forme" 1.2.3
expect_ko "tag incomplet" "n'est pas de la forme" v1.2
expect_ko "tag avec suffixe" "n'est pas de la forme" v1.2.3-beta
expect_ko "tag avec texte après" "n'est pas de la forme" v1.2.3x
write_versions 1.2.3 1.2.4
expect_ko "Cargo.toml et package.json différents" "numéros différents : Cargo.toml 1.2.3, ui/package.json 1.2.4"
expect_ko "tag et deux fichiers différents" "numéros différents" v1.2.3
write_versions 1.2 1.2
expect_ko "numéro incomplet dans Cargo.toml" "Cargo.toml : la version « 1.2 »"
write_versions 1.2.3 1.2
expect_ko "numéro incomplet dans package.json" "ui/package.json : la version « 1.2 »"
write_versions 1.2.3 1.2.3
printf '[workspace.package]\nedition = "2024"\n[workspace.dependencies]\nserde = { version = "1.2.3" }\n' > "$work/Cargo.toml"
expect_ko "pas de version dans [workspace.package]" "pas de version dans \[workspace.package\]"
write_versions 1.2.3 1.2.3
printf '{\n  "name": "ui",\n  "dependencies": {\n    "version": "1.2.3"\n  }\n}\n' > "$work/ui/package.json"
expect_ko "pas de version à la racine de package.json" "pas de version"

# Le vrai dépôt : les deux sources portent le même numéro.
scripts/version-coherente.sh >/dev/null || fail "Cargo.toml et ui/package.json du dépôt portent des numéros différents"

# Le workflow de fabrication (.github/workflows/application.yml).
wf=.github/workflows/application.yml
[ -f "$wf" ] || fail "$wf manque"
grep -q "scripts/version-coherente.sh" "$wf" || fail "le workflow ne joue pas scripts/version-coherente.sh"
python3 - "$wf" <<'PY' || fail "forme du workflow application.yml"
import sys
try:
    import yaml
except ImportError:
    print("(PyYAML absent : forme du workflow non vérifiée)")
    sys.exit(0)
doc = yaml.safe_load(open(sys.argv[1], encoding="utf-8"))
on = doc.get("on", doc.get(True))
assert on["push"]["tags"] == ["v[0-9]+.[0-9]+.[0-9]+"], "déclenché par un tag vX.Y.Z"
assert "workflow_dispatch" in on, "déclenchement à la demande"
assert doc["permissions"] == {"contents": "read"}, "permissions de base : lecture seule"
jobs = doc["jobs"]
writers = [name for name, job in jobs.items() if job.get("permissions", {}).get("contents") == "write"]
assert writers == ["publier"], f"contents: write seulement pour la publication, trouvé {writers}"
assert jobs["publier"]["if"] == "startsWith(github.ref, 'refs/tags/v')", "publication sur un tag seulement"
assert "fabriquer" in jobs["publier"]["needs"], "la publication attend la fabrication"
assert "verifier" in jobs["fabriquer"]["needs"], "la fabrication attend la vérification du numéro"
fab = jobs["fabriquer"]
assert fab["runs-on"] == "macos-latest", "fabrication sur macOS"
# Une matrice de deux cibles : Apple Silicon et Intel (compilation croisée sur le même Mac de GitHub, fiche 0115).
matrix = fab["strategy"]["matrix"]["include"]
assert sorted((m["cible"], m["architecture"]) for m in matrix) == [("aarch64-apple-darwin", "aarch64"), ("x86_64-apple-darwin", "x86_64")], f"matrice des deux cibles, trouvé {matrix}"
assert fab["strategy"].get("fail-fast") is False, "une cible qui échoue n'arrête pas l'autre"
build = "\n".join(step.get("run", "") for step in fab["steps"])
assert "--target ${{ matrix.cible }}" in build, "tauri build pour la cible de la matrice"
assert "target add" not in build or "${{ matrix.cible }}" in build, "la cible Rust vient de la matrice"
assert "--bundles app" in build and "dmg" not in build.split("tauri build")[1].split("\n")[0], "tauri fabrique l'application ; le dmg vient de scripts/fabriquer-dmg.sh"
assert "essai" not in build, "aucune option d'essai dans la fabrication livrée"
assert build.index("scripts/controle-macos-minimum.sh") < build.index("scripts/fabriquer-dmg.sh"), "le contrôle du macOS minimum précède la composition du dmg"
assert "scripts/controle-macos-minimum.sh ${{ matrix.architecture }}" in build, "contrôle de l'architecture de la matrice"
assert "MALOREAN-Notes-${NUMERO}-${{ matrix.architecture }}.dmg" in build, "nom du dmg : MALOREAN-Notes-<numéro>-<architecture>.dmg"
names = [step.get("with", {}).get("name", "") for step in fab["steps"] if "upload-artifact" in step.get("uses", "")]
assert names == ["MALOREAN-Notes-dmg-${{ matrix.architecture }}"], f"un artefact par architecture, trouvé {names}"
# La Release porte les deux dmg et dit comment choisir.
publish = jobs["publier"]["steps"]
download = [step["with"] for step in publish if "download-artifact" in step.get("uses", "")]
assert download and download[0]["pattern"] == "MALOREAN-Notes-dmg-*" and download[0]["merge-multiple"] is True, "la publication reprend les deux artefacts"
release = "\n".join(step.get("run", "") for step in publish)
assert "livraison/*.dmg" in release, "tous les dmg de livraison/ sont joints"
assert "-aarch64.dmg" in release and "-x86_64.dmg" in release, "la Release nomme les deux fichiers"
assert "Puce Apple" in release and "Processeur Intel" in release, "la Release dit comment choisir"
assert "À propos de ce Mac" in release, "la Release dit où lire le processeur"
# Version traçable (fiche 0164) : les sommes SHA-256 des dmg sont calculées par le script testé, jointes à la Release, et le
# commit et les sommes sont dans son texte.
assert any("actions/checkout" in step.get("uses", "") for step in publish), "la publication a le dépôt (le script des sommes)"
assert publish.index(next(s for s in publish if "actions/checkout" in s.get("uses", ""))) < publish.index(next(s for s in publish if "download-artifact" in s.get("uses", ""))), "le dépôt est récupéré avant les dmg (il nettoie le dossier)"
assert "scripts/sommes-de-controle.sh livraison" in release, "les sommes sont calculées par scripts/sommes-de-controle.sh"
assert release.index("scripts/sommes-de-controle.sh") < release.index("gh release create"), "les sommes précèdent la création de la Release"
create = release[release.index("gh release create"):]
assert 'livraison/MALOREAN-Notes-${NUMERO}-SHA256.txt' in create.split("--repo")[0], "le fichier de sommes est joint à la Release"
assert [step["env"]["COMMIT"] for step in publish if "COMMIT" in step.get("env", {})] == ["${{ github.sha }}"], "le commit de l'exécution est donné au texte de la Release"
assert "${COMMIT}" in release and "shasum -a 256 -c" in release, "le texte de la Release donne le commit et dit comment vérifier"
assert "-SHA256.txt\" >> notes.md" in release, "les sommes sont recopiées dans le texte de la Release"
PY
printf '✓ version-coherente : tous les cas passent\n'
