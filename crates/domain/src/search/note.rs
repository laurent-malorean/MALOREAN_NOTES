//! Retrouver une note ordinaire par les mots de son texte et par ceux de ses annotations
//! (`doc/specs/annotations.md`, §§ 2.4 et 2.9).

use crate::annotations::text_and_annotation_texts;

use super::{Excerpt, Folded, SearchQuery, count, excerpt_in, search};

/// Ce que la recherche trouve d'une note ordinaire.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NoteFound {
    /// Le passage autour du premier mot trouvé : du texte sans annotations, ou du texte de
    /// l'annotation trouvée.
    pub excerpt: Excerpt,
    /// Le texte entier de l'annotation trouvée quand des mots cherchés ne sont que dans les
    /// annotations de la note (« Dans une annotation ») ; rien quand le texte les contient tous.
    pub annotation: Option<String>,
    /// Le nombre d'occurrences des mots cherchés dans le texte sans annotations et dans les
    /// textes des annotations (voir [`count`]).
    pub matches: usize,
}

/// Ce que trouve la recherche `query` dans la note ordinaire de texte `content` : rien si un mot
/// cherché n'est ni dans son texte sans annotations ni dans le texte d'une annotation. Ni
/// l'identifiant d'une annotation, ni ses marques, ni sa définition ne sont cherchés.
///
/// Quand le texte sans annotations contient tous les mots, l'extrait vient de lui ; sinon il vient
/// de la première annotation qui a l'un des mots que le texte n'a pas. Une note ne donne jamais
/// qu'un résultat, quel que soit le nombre de ses annotations.
#[must_use]
pub fn search_note(query: &SearchQuery, content: &str) -> Option<NoteFound> {
    let (text, annotations) = text_and_annotation_texts(content);
    let matches = count(query, &text)
        + annotations
            .iter()
            .map(|annotation| count(query, annotation))
            .sum::<usize>();
    if let Some(excerpt) = search(query, &text) {
        return Some(NoteFound {
            excerpt,
            annotation: None,
            matches,
        });
    }
    let in_text = Folded::of(&text);
    let lacking: Vec<&Vec<char>> = query
        .words
        .iter()
        .filter(|word| in_text.occurrences(word).next().is_none())
        .collect();
    let folded: Vec<Folded> = annotations.iter().map(|text| Folded::of(text)).collect();
    let has =
        |annotation: &Folded, word: &&Vec<char>| annotation.occurrences(word).next().is_some();
    if !lacking
        .iter()
        .all(|word| folded.iter().any(|annotation| has(annotation, word)))
    {
        return None;
    }
    let shown = folded
        .iter()
        .position(|annotation| lacking.iter().any(|word| has(annotation, word)))?;
    Some(NoteFound {
        excerpt: excerpt_in(query, &annotations[shown]),
        annotation: Some(annotations[shown].clone()),
        matches,
    })
}

#[cfg(test)]
#[path = "note_tests.rs"]
mod tests;
