#!/usr/bin/env bash
# Cas de scripts/inventaire-textes.mjs (et de ses détecteurs, scripts/lib/textes-*.mjs) sur un petit dépôt fabriqué :
# ce qui est un texte lu par l'utilisateur est compté, ce qui est technique (sélecteur, import, type, tracé, journal,
# test) ne l'est pas. Lancé par scripts/ci.sh quand l'un d'eux change.
set -euo pipefail
cd "$(dirname "$0")"
readonly SCRIPT=./inventaire-textes.mjs
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/ui/src/screens" "$work/ui/src/essai" "$work/ui/src/bridge/generated" "$work/crates/domain/src/agenda_12" "$work/crates/application/src"
cat > "$work/ui/src/screens/crm-fiche.ts" <<'TS'
import { Annulation } from "../Annuler les changements";
type Touche = "Enter" | "Escape";
const TITLE = "Réglages";
const PLAIN = "Ajouter une étiquette";
const SINGLE = "Annuler";
const ICON = "M12 5v14M5 12h14";
const READY = "prête";
const FOLD = "àâä";
const COUNT = (n: number) => `${n} notes sélectionnées`;
export function build(key: string, n: number): void {
  const element = document.createElement("button");
  element.className = "tool shortcut-key";
  element.classList.add("Ajouter une classe");
  element.querySelector(".setting-help");
  element.setAttribute("aria-label", "Fermer");
  element.setAttribute("data-kind", "Fermer");
  element.title = "Supprimer";
  if (key === "Enter" || key === "Escape") return;
  switch (key) { case "Annuler": break; }
  void [TITLE, PLAIN, SINGLE, ICON, COUNT(n), `${key} link`, "claude", "ok"];
  void ["Ctrl", "Cmd", "Maj", "Alt", "Ctrl gauche", "Cmd droite", { label: "PDF" }];
}
TS
cat > "$work/ui/src/screens/zzz-inconnu.ts" <<'TS'
export const LABEL = "Quelque chose d'inconnu";
TS
printf 'export const T = "Ceci est un test";\n' > "$work/ui/src/screens/crm-fiche.test.ts"
printf 'export const T = "Ceci est un essai";\n' > "$work/ui/src/essai/scenario.ts"
printf 'export const T = "Ceci est généré";\n' > "$work/ui/src/bridge/generated/Type.ts"
cat > "$work/crates/domain/src/title.rs" <<'RS'
pub const UNTITLED: &str = "Sans titre";
// « Un commentaire » n'est pas un texte
#[derive(Debug, thiserror::Error)]
pub enum Fault {
    #[error("la note « {0} » n'existe pas")]
    Missing(String),
    #[error("{0}")]
    Other(String),
}
fn log() {
    tracing::warn!("préférences illisibles, ignorées");
    let name = "sans-titre";
    let _ = (name, Some(1).expect("l'entrée est toujours là"));
}
fn refuse() -> &'static str { "le nom est déjà pris" }
#[cfg(test)]
mod tests {
    #[test]
    fn t() { assert_eq!("Un texte de test", "Un texte de test"); }
}
RS
cat > "$work/crates/domain/src/agenda_12/country_names.rs" <<'RS'
pub(super) const COUNTRIES: [(&str, &str); 2] = [
    ("AD", "Andorre"),
    ("AE", "Émirats arabes unis"),
];
RS
printf 'pub const T: &str = "Ceci est un test";\n' > "$work/crates/application/src/some_tests.rs"

result=$(node "$SCRIPT" --racine "$work" --json || true)
value() { printf '%s' "$result" | jq -r "$1"; }
check() { [ "$(value "$2")" = "$3" ] || fail "$1 : $(value "$2") au lieu de $3"; }

# Interface : 8 textes (réglages, étiquette, annuler, prête, gabarit, fermer, supprimer + le fichier inconnu) ; rien de technique.
check "textes de l'interface"        '.interface.texts'                  '8'
check "le module d'un fichier de CRM" '.interface.modules.crm.texts'      '7'
check "un fichier sans module"       '.interface.modules["a-classer"].texts' '1'
printf '%s' "$result" | jq -e '[.interfaceTexts[].text] | index("Annuler") != null and index("Fermer") != null and index("Supprimer") != null and index("prête") != null' >/dev/null \
  || fail "les mots seuls écrits là où l'utilisateur les lit (texte d'un bouton, étiquette) doivent être comptés"
printf '%s' "$result" | jq -e '[.interfaceTexts[].text] | all(. != "Enter" and . != "Escape" and . != "Ceci est un test" and . != "Ceci est un essai" and . != "Ceci est généré" and . != "M12 5v14M5 12h14" and . != "àâä")' >/dev/null \
  || fail "touches, tracés, tests, essai de l'application et types générés ne sont pas des textes"
printf '%s' "$result" | jq -e '[.interfaceTexts[].text] | all(. != "Ctrl" and . != "Cmd" and . != "Maj" and . != "Alt" and . != "PDF" and . != "Ctrl gauche" and . != "Cmd droite")' >/dev/null \
  || fail "les noms de modificateurs du raccourci écrit et le nom du format PDF ne sont pas des textes (exceptions de scripts/lib/textes-interface.mjs)"
# Rust : 2 messages d'erreur, 1 journal, 1 garde-fou, 1 message, 1 texte de fichier (nom « Sans titre » et sans-titre : 2).
check "attributs #[error]"           '.rust.errorAttributes'             '2'
check "erreurs typées"               '.rust.byNature.erreur'             '1'
check "journal"                      '.rust.byNature.journal'            '1'
check "garde-fous"                   '.rust.byNature["garde-fou"]'       '1'
check "messages"                     '.rust.byNature.message'            '1'
check "textes de fichiers"           '.rust.userFileTexts | length'      '2'
check "pays"                         '.rust.countries'                   '2'
check "aucun texte de test Rust"     '[.rustTexts[] | select(.text | test("test"))] | length' '0'
# La liste des fichiers du catalogue français est fixée par les modules.
check "fichiers du catalogue"        '.catalogFiles | index("commun") != null and index("crm") != null and index("erreurs") != null' 'true'

# Un fichier sans module fait échouer l'inventaire lisible.
if node "$SCRIPT" --racine "$work" >/dev/null 2>&1; then fail "un texte dans un fichier sans module doit faire échouer l'inventaire"; fi
rm "$work/ui/src/screens/zzz-inconnu.ts"
node "$SCRIPT" --racine "$work" >/dev/null 2>&1 || fail "sans fichier inconnu, l'inventaire doit réussir"
printf '✓ inventaire des textes : tous les cas passent\n'
