//! Le texte d'une annotation écrit par l'utilisateur (`doc/specs/annotations.md`, § 2.8 « Écrire
//! l'annotation ») : le type par lequel passe tout texte reçu de l'écran, et la seule règle qui le
//! met en lignes de définition (`doc/format/note.md`, « Annotations »).

use super::refusal::RefusedAnnotation;
use crate::plain_text::is_code_fence;

/// Ce qui ouvre un commentaire HTML.
const COMMENT_OPENING: &str = "<!--";
/// Le retour à la ligne d'un texte d'annotation, et la fin de ligne écrite entre ses lignes.
const LINE_BREAK: char = '\n';
/// L'indentation écrite devant chaque ligne de suite non vide d'une définition : celle des notes
/// de bas de page de Markdown, qui les rattache à leur définition même après une ligne vide.
pub(super) const FOLLOW_INDENT: &str = "    ";

/// Le texte d'une annotation écrit par l'utilisateur, prêt à être écrit dans une définition : ses
/// retours à la ligne (`LF`, `CRLF` ou `CR`) deviennent des `LF`, les espaces de fin de chaque
/// ligne et les espaces et lignes vides des bords du texte sont retirés ; une ligne vide au milieu
/// et l'indentation d'une ligne restent. Il n'est jamais vide, il ne contient jamais `<!--` (un
/// commentaire HTML ouvert dans une définition courrait jusqu'à la fin de la note) et aucune de
/// ses lignes après la première ne commence par une clôture de code (`` ``` `` ou `~~~`, qui
/// ouvrirait un bloc de code jusqu'à la fin de la note). Un texte **lu** dans un fichier n'est pas
/// contraint.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AnnotationText(String);

impl AnnotationText {
    /// Le texte `text`, ses lignes rognées à droite et ses bords retirés.
    ///
    /// # Errors
    ///
    /// [`RefusedAnnotation::EmptyText`] pour un texte vide ou fait seulement d'espaces et de
    /// retours à la ligne ; [`RefusedAnnotation::CommentOpening`] pour un texte qui contient
    /// `<!--` ; [`RefusedAnnotation::CodeFence`] pour un texte dont une ligne après la première
    /// commence par une clôture de code.
    pub fn new(text: &str) -> Result<Self, RefusedAnnotation> {
        let unified = text.replace("\r\n", "\n").replace('\r', "\n");
        let lines: Vec<&str> = unified.split(LINE_BREAK).map(str::trim_end).collect();
        let joined = lines.join("\n");
        let trimmed = joined.trim();
        if trimmed.is_empty() {
            Err(RefusedAnnotation::EmptyText)
        } else if trimmed.contains(COMMENT_OPENING) {
            Err(RefusedAnnotation::CommentOpening)
        } else if trimmed.split(LINE_BREAK).skip(1).any(is_code_fence) {
            Err(RefusedAnnotation::CodeFence)
        } else {
            Ok(Self(trimmed.to_owned()))
        }
    }

    /// Le texte, ses lignes séparées par `LF`.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// Le texte tel qu'il s'écrit après `[^a-xxxx]: ` : sa première ligne, puis chaque autre ligne
    /// sur sa propre ligne, indentée de 4 espaces ; une ligne vide reste vide (sans espaces).
    #[must_use]
    pub fn written(&self) -> String {
        let mut lines = self.0.split(LINE_BREAK);
        let mut out = lines.next().unwrap_or_default().to_owned();
        for line in lines {
            out.push(LINE_BREAK);
            if !line.is_empty() {
                out.push_str(FOLLOW_INDENT);
                out.push_str(line);
            }
        }
        out
    }
}

#[cfg(test)]
#[path = "annotation_text_tests.rs"]
mod tests;
