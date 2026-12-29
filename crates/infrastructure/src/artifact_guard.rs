//! Ce que Claude ne fait pas d'un artifact sans l'utilisateur (fiche 0193). L'outil `Artifact` de
//! Claude Code est permis d'office, mais il sait aussi supprimer pour de bon, et lire l'artifact
//! d'un autre. Un crochet, joué avant chaque usage, lit l'action demandée : supprimer est toujours
//! refusé ; lire ou lister compte comme une lecture du web ; le reste (publier) est retenu une fois
//! le web lu, comme une modification de note. Un second crochet ne laisse charger qu'une compétence de
//! Claude Code, celle qui dit ce que la page d'un artifact peut faire (fiche 0194).

use serde_json::{Value, json};

use crate::web_guard::{HELD_BACK, quoted, refusal};

/// L'outil de Claude Code qui publie un artifact.
pub(crate) const ARTIFACT_TOOL: &str = "Artifact";

/// Ce que Claude lit quand il veut supprimer un artifact.
pub(crate) const DELETION_REFUSED: &str = "MALOREAN Notes ne laisse pas supprimer un artifact : \
     c’est définitif. Dites à l’utilisateur de le supprimer lui-même sur claude.ai.";

/// L'outil de Claude Code qui charge une compétence.
const SKILL_TOOL: &str = "Skill";

/// Ce que Claude lit quand il veut charger une autre compétence que celle des artifacts.
pub(crate) const SKILL_REFUSED: &str = "MALOREAN Notes n’ouvre qu’une compétence de Claude Code : \
     artifact-capabilities. Continuez sans celle-ci.";

/// Vrai pour le shell si l'action demandée, dans `$input`, est l'une de `actions` (`a|b`). Un texte
/// de la page ne peut pas s'y faire passer pour l'action : ses guillemets y sont échappés.
fn asks(actions: &str) -> String {
    format!(r#"printf '%s' "$input" | grep -Eq '"action" ?: ?"({actions})"'"#)
}

/// Le crochet de l'outil `Artifact` ; `mark` est la marque de la lecture du web, entre apostrophes
/// pour le shell, si le garde-fou du web est posé.
pub(crate) fn hook(mark: Option<&str>) -> Value {
    let deletion = format!(
        "input=$(cat); if {}; then printf '%s' {}",
        asks("delete"),
        quoted(&refusal(DELETION_REFUSED))
    );
    let after_web = mark.map_or_else(String::new, |mark| {
        format!(
            "; elif {}; then touch {mark}; elif [ -e {mark} ]; then printf '%s' {}",
            asks("read|list"),
            quoted(&refusal(HELD_BACK))
        )
    });
    json!({
        "matcher": ARTIFACT_TOOL,
        "hooks": [{ "type": "command", "command": format!("{deletion}{after_web}; fi") }],
    })
}

/// Le crochet des compétences, à chaque tour : Claude Code en charge certaines sans demander
/// d'autorisation, toutes sont donc refusées sauf celle des artifacts.
pub(crate) fn skill_hook() -> Value {
    let refuse = quoted(&refusal(SKILL_REFUSED));
    json!({
        "matcher": SKILL_TOOL,
        "hooks": [{
            "type": "command",
            "command": format!(
                r#"grep -Eq '"skill" ?: ?"artifact-capabilities"' || printf '%s' {refuse}"#
            ),
        }],
    })
}

#[cfg(test)]
#[path = "artifact_guard_tests.rs"]
mod tests;
