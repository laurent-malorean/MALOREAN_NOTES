//! Le texte d'une annotation écrit par l'utilisateur (`doc/specs/annotations.md`, § 2.8 « Écrire
//! l'annotation ») : le type par lequel passe tout texte reçu de l'écran.

use super::refusal::RefusedAnnotation;

/// Ce qui ouvre un commentaire HTML.
const COMMENT_OPENING: &str = "<!--";

/// Le texte d'une annotation écrit par l'utilisateur, prêt à être écrit sur une seule ligne :
/// chaque retour à la ligne (`LF`, `CRLF` ou `CR`) y devient une espace, les espaces de bord sont
/// retirés, il n'est jamais vide et il ne contient jamais `<!--` (un commentaire HTML ouvert dans
/// une définition courrait jusqu'à la fin de la note). Un texte **lu** dans un fichier n'est pas
/// contraint.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AnnotationText(String);

impl AnnotationText {
    /// Le texte `text` mis sur une seule ligne, sans espaces de bord.
    ///
    /// # Errors
    ///
    /// [`RefusedAnnotation::EmptyText`] pour un texte vide ou fait seulement d'espaces et de
    /// retours à la ligne ; [`RefusedAnnotation::CommentOpening`] pour un texte qui contient
    /// `<!--`.
    pub fn new(text: &str) -> Result<Self, RefusedAnnotation> {
        let line = text.replace("\r\n", " ").replace(['\r', '\n'], " ");
        let trimmed = line.trim();
        if trimmed.is_empty() {
            Err(RefusedAnnotation::EmptyText)
        } else if trimmed.contains(COMMENT_OPENING) {
            Err(RefusedAnnotation::CommentOpening)
        } else {
            Ok(Self(trimmed.to_owned()))
        }
    }

    /// Le texte, tel qu'il s'écrit après `[^a-xxxx]: `.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[cfg(test)]
#[path = "annotation_text_tests.rs"]
mod tests;
