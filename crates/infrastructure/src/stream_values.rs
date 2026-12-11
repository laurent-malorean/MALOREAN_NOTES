//! Les petites lectures communes aux lecteurs de flux des deux assistants, `claude_stream` et
//! `codex_stream` (fiche 0190) : un texte, un identifiant d'action, un pourcentage arrondi.

use domain::claude::ActionId;
use serde_json::Value;

/// Le texte de `value`, si c'en est un.
pub(crate) fn text(value: &Value) -> Option<&str> {
    value.as_str()
}

/// L'identifiant d'action que porte `value`, s'il en porte un valide.
pub(crate) fn action_id(value: &Value) -> Option<ActionId> {
    text(value).and_then(|id| ActionId::new(id).ok())
}

/// Un pourcentage arrondi à l'unité.
///
/// Un flottant converti en entier sature : un pourcentage négatif donne 0.
#[expect(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "un pourcentage arrondi tient dans un u32 ; la conversion sature"
)]
pub(crate) fn rounded_percent(percent: f64) -> u32 {
    percent.round() as u32
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn a_text_or_an_action_is_read_only_from_a_string() {
        assert_eq!(text(&json!("a")), Some("a"));
        assert_eq!(text(&json!(1)), None);
        assert_eq!(action_id(&json!("toolu_1")), ActionId::new("toolu_1").ok());
        assert_eq!(action_id(&json!(1)), None);
    }

    #[test]
    fn a_percent_is_rounded_and_never_negative() {
        assert_eq!(rounded_percent(41.5), 42);
        assert_eq!(rounded_percent(41.4), 41);
        assert_eq!(rounded_percent(-3.0), 0);
    }
}
