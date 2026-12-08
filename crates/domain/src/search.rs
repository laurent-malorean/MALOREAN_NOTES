//! Retrouver des notes par les mots qu'elles contiennent, sans tenir compte
//! des majuscules ni des accents, et montrer un extrait autour du premier mot trouvé.

use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

use crate::plain_text::plain_text;

mod note;

pub use note::{NoteFound, search_note};

/// Caractères montrés avant le premier mot trouvé.
pub const EXCERPT_BEFORE: usize = 30;
/// Longueur d'un extrait, en caractères, sans les « … ».
pub const EXCERPT_LENGTH: usize = 120;
const ELLIPSIS: &str = "…";

/// Les mots d'une recherche, déjà ramenés à leur forme sans majuscule ni accent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SearchQuery {
    words: Vec<Vec<char>>,
}

/// Un morceau d'extrait : du texte, ou un mot cherché trouvé là.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ExcerptPart {
    /// Texte autour des mots trouvés.
    Text(String),
    /// Un mot cherché, tel qu'il est écrit dans la note.
    Match(String),
}

/// Court passage d'une note trouvée, en texte propre, sur une seule ligne, coupé par « … » s'il le faut.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Excerpt(Vec<ExcerptPart>);

impl SearchQuery {
    /// La recherche formée des mots de `text` ; rien si `text` ne contient aucun mot.
    #[must_use]
    pub fn parse(text: &str) -> Option<Self> {
        let words: Vec<Vec<char>> = text
            .split_whitespace()
            .map(|word| Folded::of(word).chars)
            .filter(|word| !word.is_empty())
            .collect();
        (!words.is_empty()).then_some(Self { words })
    }

    /// Les mots cherchés, sans majuscule ni accent, comme les donne [`folded`].
    #[must_use]
    pub fn words(&self) -> Vec<String> {
        self.words
            .iter()
            .map(|word| word.iter().collect())
            .collect()
    }
}

/// Le texte sans majuscule ni accent, tel que la recherche le compare : une note contient un mot
/// cherché si son texte ainsi ramené contient le mot (voir [`SearchQuery::words`]).
#[must_use]
pub fn folded(text: &str) -> String {
    Folded::of(text).chars.into_iter().collect()
}

impl Excerpt {
    /// Les morceaux de l'extrait, dans l'ordre.
    #[must_use]
    pub fn parts(&self) -> &[ExcerptPart] {
        &self.0
    }

    /// L'extrait d'un segment trouvé par le sens, sans mot mis en valeur : le titre de sa section
    /// (ce qui suit le titre de la note `note_title` dans son titre complet `heading`), « — », puis
    /// le début de son texte sur une seule ligne, coupé par « … » au bout de [`EXCERPT_LENGTH`]
    /// caractères. Un segment sans section ne montre que son texte.
    #[must_use]
    pub fn of_segment(note_title: &str, heading: &str, text: &str) -> Self {
        let line = plain_text(text)
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        let mut start: String = line.chars().take(EXCERPT_LENGTH).collect();
        if line.chars().count() > EXCERPT_LENGTH {
            start.push_str(ELLIPSIS);
        }
        let section = heading
            .strip_prefix(note_title)
            .and_then(|rest| rest.strip_prefix(" > "));
        Self(vec![ExcerptPart::Text(match section {
            Some(section) if start.is_empty() => section.to_owned(),
            Some(section) => format!("{section} — {start}"),
            None => start,
        })])
    }
}

/// Un texte sans majuscule ni accent ; chaque caractère garde la place de celui d'origine.
struct Folded {
    chars: Vec<char>,
    origin: Vec<usize>,
}

impl Folded {
    fn of(text: &str) -> Self {
        let mut folded = Self {
            chars: Vec::new(),
            origin: Vec::new(),
        };
        for (index, c) in text.chars().enumerate() {
            for plain in c.to_lowercase().nfd().filter(|c| !is_combining_mark(*c)) {
                folded.chars.push(plain);
                folded.origin.push(index);
            }
        }
        folded
    }

    /// Les places (en caractères du texte d'origine) de chaque occurrence de `word`.
    fn occurrences<'a>(&'a self, word: &'a [char]) -> impl Iterator<Item = (usize, usize)> + 'a {
        self.chars
            .windows(word.len())
            .enumerate()
            .filter(move |(_, window)| *window == word)
            .map(|(start, _)| (self.origin[start], self.origin[start + word.len() - 1] + 1))
    }
}

/// L'extrait de la note `content` si elle contient tous les mots de `query` : un passage de son
/// texte propre ([`plain_text`]), jamais de son en-tête ni de sa syntaxe Markdown.
#[must_use]
pub fn search(query: &SearchQuery, content: &str) -> Option<Excerpt> {
    let whole = Folded::of(content);
    if !query
        .words
        .iter()
        .all(|word| whole.occurrences(word).next().is_some())
    {
        return None;
    }
    Some(excerpt_in(query, &plain_text(content)))
}

/// L'extrait de `body`, un texte déjà propre, autour du premier mot de `query` qui s'y trouve.
fn excerpt_in(query: &SearchQuery, body: &str) -> Excerpt {
    let chars: Vec<char> = body.chars().collect();
    let folded = Folded::of(body);
    let first = query
        .words
        .iter()
        .filter_map(|word| folded.occurrences(word).next())
        .map(|(start, _)| start)
        .min()
        .unwrap_or(0);
    let start = first.saturating_sub(EXCERPT_BEFORE);
    let end = chars.len().min(start + EXCERPT_LENGTH);
    let window: String = chars[start..end].iter().collect();
    let line = window.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut parts = highlighted(query, &line);
    if start > 0 {
        parts.insert(0, ExcerptPart::Text(ELLIPSIS.to_owned()));
    }
    if end < chars.len() {
        parts.push(ExcerptPart::Text(ELLIPSIS.to_owned()));
    }
    Excerpt(merged(parts))
}

/// Le nombre de fois que les mots de `query` sont trouvés dans `content` entier (en-tête compris),
/// comme la recherche les trouve : à l'intérieur d'un mot plus long, sans tenir compte des
/// majuscules ni des accents. Les occurrences qui se chevauchent (deux mots, ou un mot qui se
/// recouvre lui-même) ne comptent qu'une fois.
#[must_use]
pub fn count(query: &SearchQuery, content: &str) -> usize {
    let whole = Folded::of(content);
    let mut ranges: Vec<(usize, usize)> = query
        .words
        .iter()
        .flat_map(|word| whole.occurrences(word))
        .collect();
    ranges.sort_unstable();
    let mut counted = 0;
    let mut position = 0;
    for (start, end) in ranges {
        if start >= position {
            counted += 1;
            position = end;
        }
    }
    counted
}

/// Le texte découpé en morceaux, les mots cherchés à part ; les mots qui se chevauchent ne font qu'un.
fn highlighted(query: &SearchQuery, line: &str) -> Vec<ExcerptPart> {
    let chars: Vec<char> = line.chars().collect();
    let folded = Folded::of(line);
    let mut ranges: Vec<(usize, usize)> = query
        .words
        .iter()
        .flat_map(|word| folded.occurrences(word))
        .collect();
    ranges.sort_unstable();
    let mut parts = Vec::new();
    let mut position = 0;
    for (start, end) in ranges {
        let start = start.max(position);
        if end <= position {
            continue;
        }
        parts.push(ExcerptPart::Text(chars[position..start].iter().collect()));
        parts.push(ExcerptPart::Match(chars[start..end].iter().collect()));
        position = end;
    }
    parts.push(ExcerptPart::Text(chars[position..].iter().collect()));
    parts
}

/// Les morceaux sans texte vide, deux morceaux voisins de même sorte réunis.
fn merged(parts: Vec<ExcerptPart>) -> Vec<ExcerptPart> {
    let mut result: Vec<ExcerptPart> = Vec::new();
    for part in parts {
        match (result.last_mut(), part) {
            (_, ExcerptPart::Text(t) | ExcerptPart::Match(t)) if t.is_empty() => {}
            (Some(ExcerptPart::Text(previous)), ExcerptPart::Text(t))
            | (Some(ExcerptPart::Match(previous)), ExcerptPart::Match(t)) => previous.push_str(&t),
            (_, part) => result.push(part),
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use ExcerptPart::{Match, Text};

    fn found(query: &str, content: &str) -> Option<Vec<ExcerptPart>> {
        search(&SearchQuery::parse(query).unwrap(), content).map(|e| e.0)
    }

    fn text(s: &str) -> ExcerptPart {
        Text(s.to_owned())
    }

    fn matched(s: &str) -> ExcerptPart {
        Match(s.to_owned())
    }

    #[test]
    fn a_segment_excerpt_shows_its_section_then_the_start_of_its_text() {
        let excerpt = Excerpt::of_segment("Ma note", "Ma note > Dessert", "Tarte\n  aux   pommes");
        assert_eq!(excerpt.parts(), [text("Dessert — Tarte aux pommes")]);
    }

    #[test]
    fn a_segment_excerpt_without_text_shows_only_its_section_never_a_dangling_dash() {
        let excerpt = Excerpt::of_segment("Carte", "Carte > Levain", "  \n ");
        assert_eq!(excerpt.parts(), [text("Levain")]);
        assert_eq!(Excerpt::of_segment("N", "N", "").parts(), [text("")]);
    }

    #[test]
    fn a_segment_excerpt_without_section_shows_only_its_text() {
        let excerpt = Excerpt::of_segment("Ma note", "Ma note", "Tarte");
        assert_eq!(excerpt.parts(), [text("Tarte")]);
        // Un titre de note qui contient « > » n'est pas pris pour une section.
        let excerpt = Excerpt::of_segment("A > B", "A > B", "Tarte");
        assert_eq!(excerpt.parts(), [text("Tarte")]);
        let excerpt = Excerpt::of_segment("A > B", "A > B > C", "Tarte");
        assert_eq!(excerpt.parts(), [text("C — Tarte")]);
    }

    #[test]
    fn a_segment_excerpt_is_cut_after_the_excerpt_length() {
        let exact = "a".repeat(EXCERPT_LENGTH);
        assert_eq!(
            Excerpt::of_segment("N", "N", &exact).parts(),
            [text(&exact)]
        );
        let longer = format!("{exact}b");
        assert_eq!(
            Excerpt::of_segment("N", "N", &longer).parts(),
            [text(&format!("{exact}…"))]
        );
    }

    #[test]
    fn words_and_text_are_folded_alike() {
        let query = SearchQuery::parse("  ÉTÉ  Œuvre ").unwrap();
        assert_eq!(query.words(), ["ete", "œuvre"]);
        assert_eq!(folded("Un bel Été, İ"), "un bel ete, i");
    }

    #[test]
    fn a_query_without_words_searches_nothing() {
        assert_eq!(SearchQuery::parse(""), None);
        assert_eq!(SearchQuery::parse("  \t\n "), None);
    }

    #[test]
    fn a_note_is_found_by_a_word_it_contains() {
        assert_eq!(
            found("pain", "Acheter du pain demain"),
            Some(vec![text("Acheter du "), matched("pain"), text(" demain")])
        );
    }

    #[test]
    fn a_note_without_the_word_is_not_found() {
        assert_eq!(found("lait", "Acheter du pain"), None);
    }

    #[test]
    fn capitals_and_accents_do_not_count() {
        assert_eq!(
            found("ETE", "Un bel été."),
            Some(vec![text("Un bel "), matched("été"), text(".")])
        );
        assert_eq!(
            found("Été", "en ete"),
            Some(vec![text("en "), matched("ete")])
        );
    }

    #[test]
    fn every_word_must_be_in_the_note_in_any_order() {
        assert!(found("demain pain", "Acheter du pain demain").is_some());
        assert_eq!(found("pain lait", "Acheter du pain demain"), None);
    }

    #[test]
    fn a_word_is_found_inside_a_longer_word() {
        assert_eq!(
            found("cour", "# Courses"),
            Some(vec![matched("Cour"), text("ses")])
        );
    }

    #[test]
    fn every_occurrence_of_every_word_is_highlighted() {
        assert_eq!(
            found("pain lait", "pain, lait et pain"),
            Some(vec![
                matched("pain"),
                text(", "),
                matched("lait"),
                text(" et "),
                matched("pain"),
            ])
        );
    }

    #[test]
    fn overlapping_words_are_highlighted_once() {
        assert_eq!(
            found("pai ain", "du pain"),
            Some(vec![text("du "), matched("pain")])
        );
    }

    #[test]
    fn the_excerpt_is_a_single_line() {
        assert_eq!(
            found("pain", "# Courses\n\n- pain\r\n- lait"),
            Some(vec![text("Courses "), matched("pain"), text(" lait")])
        );
    }

    #[test]
    fn a_long_note_is_cut_around_the_first_word_found() {
        let content = format!("{}pain{}", "a".repeat(100), "b".repeat(200));
        let parts = found("pain", &content).unwrap();
        assert_eq!(
            parts,
            vec![
                text(&format!("…{}", "a".repeat(EXCERPT_BEFORE))),
                matched("pain"),
                text(&format!(
                    "{}…",
                    "b".repeat(EXCERPT_LENGTH - EXCERPT_BEFORE - "pain".len())
                )),
            ]
        );
    }

    #[test]
    fn the_excerpt_starts_at_the_first_word_found_in_the_text() {
        let content = format!("{}lait{}pain", "a".repeat(100), "b".repeat(10));
        let parts = found("pain lait", &content).unwrap();
        assert_eq!(parts[1], matched("lait"));
    }

    #[test]
    fn a_word_found_only_in_the_header_shows_the_start_of_the_text() {
        assert_eq!(
            found("projet", "---\ntags: projet\n---\n# Réunion"),
            Some(vec![text("Réunion")])
        );
    }

    #[test]
    fn the_excerpt_is_clean_text_without_header_or_markdown() {
        let content = "---\ntype: carte-mentale\n---\n# Lancement du produit\n- Clients <!-- couleur: bleu -->\n- **Grands** comptes, voir [[Budget]]";
        assert_eq!(
            found("lancement", content),
            Some(vec![
                matched("Lancement"),
                text(" du produit Clients Grands comptes, voir Budget")
            ])
        );
    }

    #[test]
    fn a_word_found_only_in_a_comment_or_a_link_address_shows_the_start() {
        assert_eq!(
            found("bleu", "# Plan\n<!-- couleur: bleu -->"),
            Some(vec![text("Plan")])
        );
    }

    #[test]
    fn a_segment_excerpt_is_clean_text_too() {
        let excerpt = Excerpt::of_segment("N", "N > S", "- **Gras** et [[lien]]");
        assert_eq!(excerpt.parts(), [text("S — Gras et lien")]);
    }

    fn counted(query: &str, content: &str) -> usize {
        count(&SearchQuery::parse(query).unwrap(), content)
    }

    #[test]
    fn occurrences_count_a_word_inside_longer_words() {
        assert_eq!(counted("tomy", "Anatomy, Tomy et tomyx"), 3);
        assert_eq!(counted("tomy", "rien ici"), 0);
    }

    #[test]
    fn occurrences_ignore_capitals_and_accents() {
        assert_eq!(counted("ETE", "été Eté ete"), 3);
        assert_eq!(counted("Été", "ete, ÉTÉ"), 2);
    }

    #[test]
    fn occurrences_of_all_the_words_are_added() {
        assert_eq!(counted("pain lait", "pain, lait et pain"), 3);
    }

    #[test]
    fn occurrences_that_overlap_count_once() {
        assert_eq!(counted("pai ain", "du pain"), 1);
        assert_eq!(counted("pain pain", "pain"), 1);
        assert_eq!(counted("aa", "aaaa"), 2);
        assert_eq!(counted("pain lait", "painlait"), 2);
    }

    #[test]
    fn occurrences_count_the_whole_text_not_only_the_excerpt() {
        let content = format!("pain {} pain", "a".repeat(500));
        assert_eq!(counted("pain", &content), 2);
        assert_eq!(counted("projet", "---\ntags: projet\n---\n# projet"), 2);
    }

    #[test]
    fn letters_whose_lower_case_is_longer_keep_their_place() {
        assert_eq!(found("x", "İx"), Some(vec![text("İ"), matched("x")]));
    }
}
