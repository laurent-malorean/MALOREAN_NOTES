#!/usr/bin/env bash
# Scénarios de preuve de scripts/controle-textes.mjs (doc/decisions/0110) : sur un petit dépôt fabriqué, le contrôle
# réussit quand le catalogue est complet et cohérent, et échoue, avec son message, dès qu'on casse une clé, un
# paramètre, un préfixe, un usage ou le seuil des textes en dur. Lancé par scripts/ci.sh quand l'un d'eux change.
set -euo pipefail
cd "$(dirname "$0")"
readonly CONTROL=./controle-textes.mjs
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Un dépôt sain : deux langues, une clé à paramètre, un pluriel, un usage de chaque clé, un texte en dur toléré.
fresh() {
  rm -rf "$work/ui" "$work/locales" "$work/scripts" "$work/crates"
  mkdir -p "$work/ui/src/screens" "$work/locales/fr" "$work/locales/en" "$work/scripts" "$work/crates"
  printf 'commun-fermer = Fermer\ncommun-bonjour = Bonjour { $nom }\n' > "$work/locales/fr/commun.ftl"
  printf 'commun-fermer = Close\ncommun-bonjour = Hello { $nom }\n' > "$work/locales/en/commun.ftl"
  printf 'crm-titre = Entreprises\n' > "$work/locales/fr/crm.ftl"
  printf 'crm-titre = Companies\n' > "$work/locales/en/crm.ftl"
  cat > "$work/ui/src/screens/crm-view.ts" <<'TS'
import { t } from "../i18n";
export const A = () => t("commun-fermer");
export const B = (nom: string, ok: boolean) => [t("commun-bonjour", { nom }), t(ok ? "crm-titre" : "commun-fermer")];
export const C = "Un texte en dur";
TS
  printf '{\n  "crm": 1\n}\n' > "$work/scripts/textes-en-dur.json"
}
run() { node "$CONTROL" --racine "$work" "$@" 2>&1; }
expect_pass() { run "${@:2}" >/dev/null || { run "${@:2}"; fail "$1 : devrait réussir"; }; }
expect_fail() { # $1 nom, $2 extrait du message attendu, le reste : options
  local out; out=$(run "${@:3}") && fail "$1 : devrait échouer"
  printf '%s' "$out" | grep -qF -- "$2" || { printf '%s\n' "$out"; fail "$1 : le message devrait contenir « $2 »"; }
}

fresh; expect_pass "dépôt sain"
fresh; expect_pass "dépôt sain, seuil exact, mode serré" --serre
# Un fichier posé par le Finder dans locales/ (.DS_Store) n'est pas une langue : il ne casse pas le contrôle.
fresh; printf 'x' > "$work/locales/.DS_Store"; expect_pass "fichier parasite dans locales/"

fresh; printf 'commun-fermer = Close\n' > "$work/locales/en/commun.ftl"
expect_fail "clé absente d'une langue" "la clé « commun-bonjour » manque"
fresh; printf 'commun-fermer = Close\ncommun-bonjour = Hello { $nom }\ncommun-autre = Other\n' > "$work/locales/en/commun.ftl"
expect_fail "clé en plus dans une langue" "la clé « commun-autre » n'est pas dans fr"
fresh; printf 'commun-fermer = Close\ncommun-bonjour = Hello { $name }\n' > "$work/locales/en/commun.ftl"
expect_fail "paramètre différent" "« commun-bonjour » a les paramètres [name]"
fresh; printf 'commun-fermer = Close\ncommun-bonjour = Hello\n' > "$work/locales/en/commun.ftl"
expect_fail "paramètre oublié" "« commun-bonjour » a les paramètres []"
fresh; printf 'commun-fermer = Fermer\ncommun-bonjour = { $n ->\n    [one] { $nom } un\n   *[other] { $nom } deux\n  }\n' > "$work/locales/fr/commun.ftl"
expect_fail "le paramètre d'un sélecteur compte aussi" "a les paramètres [nom] au lieu de [n,nom]"

fresh; printf 'commun-fermer = Fermer\ncommun-bonjour = Bonjour { $nom }\ncrm-autre = x\n' > "$work/locales/fr/commun.ftl"
expect_fail "clé qui n'a pas le préfixe de son fichier" "doit commencer par « commun- »"
fresh; printf 'commun-Fermer = Fermer\n' > "$work/locales/fr/commun.ftl"
expect_fail "clé mal formée" "mal formée"
fresh; printf 'commun-titre = x\n' > "$work/locales/fr/commun.ftl"; printf 'commun-titre = y\n' > "$work/locales/fr/commun-bis.ftl"
expect_fail "fichier au mauvais nom" "doit commencer par « commun-bis- »"
fresh; printf 'commun-fermer = Fermer\ncommun-fermer = Encore\ncommun-bonjour = Bonjour { $nom }\n' > "$work/locales/fr/commun.ftl"
expect_fail "clé écrite deux fois" "déjà écrite"
fresh; printf 'commun-fermer = Fermer\ncommun-bonjour = Bonjour { $nom }\ncommun-casse = { \n' >> "$work/locales/fr/commun.ftl"
expect_fail "ligne que Fluent ne comprend pas" "entrée(s) que Fluent ne comprend pas"

fresh; sed -i.bak 's/t("commun-fermer");/t("commun-absent");/' "$work/ui/src/screens/crm-view.ts"
expect_fail "clé utilisée et absente du catalogue" "la clé « commun-absent » n'est pas dans le catalogue fr"
fresh; printf 'import { t } from "../i18n";\nexport const D = (k: string) => t(k);\n' >> "$work/ui/src/screens/crm-view.ts"; sed -i.bak '1d' "$work/ui/src/screens/crm-view.ts"
expect_fail "clé qui n'est pas écrite en toutes lettres" "doit être écrite en toutes lettres"
fresh; printf '// t-dynamique : clé envoyée par Rust (erreurs-…)\nexport const D = (k: string) => t(k);\n' >> "$work/ui/src/screens/crm-view.ts"
expect_pass "la clé d'une erreur de Rust peut être dynamique, si le code le dit"
# Un texte lu à l'import est figé avant le choix de la langue : `t(…)` ne s'appelle que dans une fonction (un accesseur, une
# propriété d'instance), jamais au niveau du module ni dans une propriété statique.
fresh; printf 'export const F = t("commun-fermer");\n' >> "$work/ui/src/screens/crm-view.ts"
expect_fail "texte lu à l'import" "crm-view.ts:5 : t(…) est lu à l'import du module"
fresh; printf 'export const G = { get fermer() { return t("commun-fermer"); } };\nexport class H { readonly un = t("commun-fermer"); static deux = () => t("commun-fermer"); }\n' >> "$work/ui/src/screens/crm-view.ts"
expect_pass "un accesseur, une propriété d'instance ou une fonction statique lisent le texte plus tard"
fresh; printf 'export class H { static un = t("commun-fermer"); }\n' >> "$work/ui/src/screens/crm-view.ts"
expect_fail "propriété statique lue à l'import" "t(…) est lu à l'import du module"
fresh; printf 'crm-orpheline = Orpheline\n' >> "$work/locales/fr/crm.ftl"; printf 'crm-orpheline = Orphan\n' >> "$work/locales/en/crm.ftl"
expect_fail "clé du catalogue que rien n'utilise" "« crm-orpheline » n'est utilisée nulle part"
# Les outils MCP : chaque outil déclaré en Rust a un résumé dans chaque langue, et chaque résumé a son outil (§ 7 de
# doc/specs/multilingue.md). La clé d'un résumé : `outils-mcp-` et le nom de l'outil, tirets à la place des soulignés.
tools() { # $1 le code Rust des outils ; deux outils sains dont un nom à souligné, résumés dans les deux langues
  fresh
  mkdir -p "$work/crates/domain/src"
  printf '%s\n' "$1" > "$work/crates/domain/src/app_tools.rs"
  printf 'outils-mcp-lire = Lit\noutils-mcp-lire-une-note = Lit une note\n' > "$work/locales/fr/outils-mcp.ftl"
  printf 'outils-mcp-lire = Reads\noutils-mcp-lire-une-note = Reads a note\n' > "$work/locales/en/outils-mcp.ftl"
}
HEALTHY_TOOLS='fn name(self) -> &str { match self { Self::Lire => "lire", Self::LireUneNote => "lire_une_note", _ => "" } }'
tools "$HEALTHY_TOOLS"; expect_pass "chaque outil a son résumé dans chaque langue"
tools "$HEALTHY_TOOLS"; printf 'outils-mcp-lire = Lit\n' > "$work/locales/en/outils-mcp.ftl"
expect_fail "outil sans résumé dans une langue" "locales/en/outils-mcp.ftl : l'outil « lire_une_note » n'a pas de résumé (clé « outils-mcp-lire-une-note »)"
tools "$HEALTHY_TOOLS"; printf 'outils-mcp-lire = Lit\n' > "$work/locales/fr/outils-mcp.ftl"; printf 'outils-mcp-lire = Reads\n' > "$work/locales/en/outils-mcp.ftl"
expect_fail "outil sans résumé dans la langue de référence" "locales/fr/outils-mcp.ftl : l'outil « lire_une_note » n'a pas de résumé"
tools "$HEALTHY_TOOLS"; printf 'outils-mcp-effacer = Efface\n' >> "$work/locales/fr/outils-mcp.ftl"; printf 'outils-mcp-effacer = Erases\n' >> "$work/locales/en/outils-mcp.ftl"
expect_fail "résumé sans outil" "le résumé « outils-mcp-effacer » ne correspond à aucun outil MCP"
tools "$HEALTHY_TOOLS"; printf 'outils-mcp-lire_une_note = Lit\n' >> "$work/locales/fr/outils-mcp.ftl"
expect_fail "clé de résumé avec un souligné au lieu de tirets" "mal formée"
tools "$HEALTHY_TOOLS"; printf 'outils-mcp-lire = Lit\n' > "$work/locales/en/outils-mcp.ftl"; printf 'import { t } from "../i18n";\nexport const R = (key: string) => t(key);\n' >> "$work/ui/src/screens/crm-view.ts"; sed -i.bak '1d' "$work/ui/src/screens/crm-view.ts"
expect_fail "clé dynamique sans le marquage de Rust" "doit être écrite en toutes lettres"
tools "$HEALTHY_TOOLS"; printf '// t-dynamique : clé envoyée par Rust (outils-mcp-…)\nexport const R = (key: string) => t(key);\n' >> "$work/ui/src/screens/crm-view.ts"
expect_pass "la clé du résumé d'un outil, envoyée par Rust, peut être dynamique si le code le dit"
fresh; printf 'outils-mcp-lire = Lit\n' > "$work/locales/fr/outils-mcp.ftl"; printf 'outils-mcp-lire = Reads\n' > "$work/locales/en/outils-mcp.ftl"
expect_pass "sans fichier des outils, aucun résumé n'est contrôlé"
fresh; printf 'fichiers-sans-titre = Sans titre\n' > "$work/locales/fr/fichiers.ftl"; printf 'fichiers-sans-titre = Untitled\n' > "$work/locales/en/fichiers.ftl"
mkdir -p "$work/crates/domain"; printf 'const K: &str = "fichiers-sans-titre";\n' > "$work/crates/domain/names.rs"
expect_pass "un texte brut sur une ligne, lu par Rust"
printf 'fichiers-sans-titre = Sans { $nom }\n' > "$work/locales/fr/fichiers.ftl"; printf 'fichiers-sans-titre = Untitled { $nom }\n' > "$work/locales/en/fichiers.ftl"
expect_fail "un paramètre dans un texte lu par Rust" "« fichiers-sans-titre » est lu par Rust"
printf 'fichiers-sans-titre = Sans\n    titre\n' > "$work/locales/fr/fichiers.ftl"; printf 'fichiers-sans-titre = Untitled\n' > "$work/locales/en/fichiers.ftl"
expect_fail "un texte sur plusieurs lignes lu par Rust" "« fichiers-sans-titre » est lu par Rust"
printf 'fichiers-sans-titre = Sans titre\n    .alt = x\n' > "$work/locales/fr/fichiers.ftl"; printf 'fichiers-sans-titre = Untitled\n' > "$work/locales/en/fichiers.ftl"
expect_fail "un attribut dans un texte lu par Rust" "« fichiers-sans-titre » est lu par Rust"
fresh; printf 'crm-orpheline = Orpheline\n' >> "$work/locales/fr/crm.ftl"; printf 'crm-orpheline = Orphan\n' >> "$work/locales/en/crm.ftl"
mkdir -p "$work/crates/api"; printf 'fn k() -> &str { "crm-orpheline" }\n' > "$work/crates/api/erreur.rs"
expect_pass "une clé que Rust écrit est utilisée"

# Les erreurs de Rust : une clé de erreurs.ftl et les paramètres que le texte nomme (fiche 0118).
errors() { # $1 le code Rust ; un catalogue d'erreurs sain dans les deux langues
  fresh
  printf 'erreurs-demo = Nom { $nom }\nerreurs-sec = Sec\n' > "$work/locales/fr/erreurs.ftl"
  printf 'erreurs-demo = Name { $nom }\nerreurs-sec = Dry\n' > "$work/locales/en/erreurs.ftl"
  mkdir -p "$work/crates/api"; printf '%s\n' "$1" > "$work/crates/api/error.rs"
}
errors 'fn a() { ErrorText::new("erreurs-demo")
    .with("nom", name.to_path()); ErrorText::new("erreurs-sec"); }'
expect_pass "erreurs de Rust saines (appel sur plusieurs lignes, parenthèses dans la valeur)"
errors 'fn a() { ErrorText::new("erreurs-demo").with("nom", f(a, (b))).with("autre", 1); }'
expect_fail "paramètre envoyé en trop" "« erreurs-demo » envoie les paramètres [autre,nom] au lieu de [nom]"
errors 'fn a() { ErrorText::new("erreurs-demo").with("name", x); ErrorText::new("erreurs-sec"); }'
expect_fail "paramètre envoyé sous un autre nom" "envoie les paramètres [name] au lieu de [nom]"
errors 'fn a() { ErrorText::new("erreurs-demo"); ErrorText::new("erreurs-sec"); }'
expect_fail "paramètre oublié" "envoie les paramètres [] au lieu de [nom]"
errors 'fn a() { ErrorText::new("erreurs-demo").with("nom", x); ErrorText::new("erreurs-sec"); ErrorText::new("erreurs-absente"); }'
expect_fail "clé d'erreur absente du catalogue" "la clé « erreurs-absente » n'est pas dans locales/fr/erreurs.ftl"
errors 'fn a() { ErrorText::new("erreurs-demo").with("nom", x); ErrorText::new(match z { 1 => "erreurs-sec", _ => "erreurs-ailleurs" }); }'
expect_fail "clé d'un choix absente du catalogue" "la clé « erreurs-ailleurs » n'est pas dans locales/fr/erreurs.ftl"
errors 'fn a() { ErrorText::new("erreurs-demo").with("nom", x); }
#[cfg(test)]
mod tests { fn b() { ErrorText::new("erreurs-sec"); ErrorText::new("erreurs-test"); } }'
expect_pass "une clé écrite dans un module de tests n'est pas contrôlée"
errors 'fn a() { ErrorText::new("erreurs-demo").with("nom", x); ErrorText::new("erreurs-sec"); }'
printf 'fn t() { ErrorText::new("erreurs-inconnue"); }\n' > "$work/crates/api/error_tests.rs"
expect_pass "un fichier de tests n'est pas contrôlé"

fresh; printf 'export const E = "Un autre texte en dur";\n' >> "$work/ui/src/screens/crm-view.ts"
expect_fail "un texte en dur de plus" "textes en dur, module « crm » : 2 au lieu de 1 au plus"
fresh; printf '{\n  "crm": 2\n}\n' > "$work/scripts/textes-en-dur.json"
expect_pass "seuil au-dessus du compte, barrière de commit"
expect_fail "seuil au-dessus du compte, fin de fonction" "le baisser à 1" --serre
fresh; printf '{}\n' > "$work/scripts/textes-en-dur.json"
expect_fail "module sans seuil" "textes en dur, module « crm » : 1 au lieu de 0 au plus"

# Un mot ou un court libellé identique dans deux clés du catalogue de référence : une seule clé dans commun.ftl, ou une
# exception justifiée (scripts/doublons-textes-exceptions.json). Les textes de trois mots et plus, les autres langues et
# les fichiers lus par un autre programme (erreurs.ftl) ne sont pas concernés.
twin() { # $1 texte français de commun-fermer et de la clé `crm-double` (utilisée par le code), $2 son anglais
  fresh
  printf 'commun-fermer = %s\ncommun-bonjour = Bonjour { $nom }\n' "$1" > "$work/locales/fr/commun.ftl"
  printf 'commun-fermer = %s\ncommun-bonjour = Hello { $nom }\n' "$2" > "$work/locales/en/commun.ftl"
  printf 'crm-double = %s\n' "$1" >> "$work/locales/fr/crm.ftl"; printf 'crm-double = %s\n' "$2" >> "$work/locales/en/crm.ftl"
  printf 'export const F = () => t("crm-double");\n' >> "$work/ui/src/screens/crm-view.ts"
}
exceptions() { printf '%s\n' "$1" > "$work/scripts/doublons-textes-exceptions.json"; }
twin "Fermer" "Close"
expect_fail "un mot écrit dans deux clés" "« Fermer » est écrit dans commun-fermer, crm-double"
twin "Fermer tout" "Close all"
expect_fail "un libellé de deux mots écrit dans deux clés" "« Fermer tout » est écrit dans commun-fermer, crm-double"
twin "Fermer toute la fenêtre" "Close the whole window"
expect_pass "trois mots et plus : pas de contrôle"
twin "Fermer" "Close"; exceptions '[{ "cles": ["commun-fermer", "crm-double"], "pourquoi": "fermer une fenêtre n est pas fermer un dossier" }]'
expect_pass "un doublon justifié par une exception"
twin "Fermer" "Close"; exceptions '[{ "cles": ["commun-fermer", "crm-double"], "pourquoi": "" }]'
expect_fail "une exception sans justification" "doit dire pourquoi"
twin "Fermer" "Close"; exceptions '[{ "cles": ["commun-fermer"], "pourquoi": "une seule clé" }]'
expect_fail "une exception d'une seule clé" "au moins deux clés"
twin "Fermer" "Close"; exceptions '[{ "cles": ["commun-fermer", "crm-titre"], "pourquoi": "autre couple" }]'
expect_fail "une exception qui ne couvre pas le doublon" "« Fermer » est écrit dans commun-fermer, crm-double"
fresh; exceptions '[{ "cles": ["commun-fermer", "crm-titre"], "pourquoi": "ces deux textes diffèrent" }]'
expect_fail "une exception qui ne correspond plus à un doublon" "l'exception [commun-fermer, crm-titre] ne correspond plus à un doublon : la retirer"
twin "Fermer" "Close"; exceptions '[{ "cles": ["commun-fermer", "crm-double", "crm-titre"], "pourquoi": "trop de clés" }]'
expect_fail "une exception plus large que le doublon" "ne correspond plus à un doublon"
twin "Fermer" "Close"; printf 'commun-fermer = Fermer\ncommun-bonjour = Bonjour { $nom }\n' > "$work/locales/fr/commun.ftl"; printf 'crm-double = Fermeture\n' >> "$work/locales/fr/crm.ftl"
printf 'commun-fermer = Close\ncommun-bonjour = Hello { $nom }\n' > "$work/locales/en/commun.ftl"
sed -i.bak '/crm-double = Fermer$/d' "$work/locales/fr/crm.ftl"
expect_pass "le même texte dans deux clés d'une autre langue seulement : le français de référence est seul contrôlé"
fresh; printf 'erreurs-fermer = Fermer\n' > "$work/locales/fr/erreurs.ftl"; printf 'erreurs-fermer = Close\n' > "$work/locales/en/erreurs.ftl"
mkdir -p "$work/crates/api"; printf 'fn k() -> &str { "erreurs-fermer" }\n' > "$work/crates/api/erreur.rs"
expect_pass "un texte d'erreurs.ftl n'est pas comparé aux autres"

fresh; rm -rf "$work/locales/en"
expect_pass "une seule langue"
printf '✓ controle-textes : tous les cas passent\n'
