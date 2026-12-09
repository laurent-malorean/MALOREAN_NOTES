//! Les notes découpées en segments pour la recherche par le sens (todo « Recherche par le sens »).

use crate::annotations::text_and_annotation_texts;
use crate::front_matter;

/// Au-delà de ce nombre de caractères, un segment est coupé : un petit modèle de sens lit un
/// texte court, et un segment trop long noie son sujet.
pub const MAX_SEGMENT_CHARS: usize = 1_200;

/// Ce qu'un segment dit : du texte de sa note, ou le texte d'une annotation (segment d'annotation).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum SegmentKind {
    /// Du texte de sa note (ou d'un autre contenu) : la sorte de tout segment d'avant les annotations.
    #[default]
    Text,
    /// Le texte d'une annotation de sa note.
    Annotation,
}

/// Un morceau d'une note, avec le titre de sa note et celui de sa section.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Segment {
    note_title: String,
    section: Option<String>,
    text: String,
    /// Le chemin du nœud d'une carte mentale que ce segment dit (`1.0.2`) ; aucun pour une note.
    node: Option<String>,
    kind: SegmentKind,
}

impl Segment {
    /// Le titre de la note et celui de la section, séparés par « > » ; le titre de la note seul
    /// pour le texte qui précède le premier titre.
    #[must_use]
    pub fn heading(&self) -> String {
        match &self.section {
            Some(section) => format!("{} > {section}", self.note_title),
            None => self.note_title.clone(),
        }
    }

    /// Le segment du nœud `node` (de titre `title`) de la carte mentale titrée `map_title` : son
    /// titre complet est celui de la carte puis celui du nœud, son texte est le détail du nœud.
    #[must_use]
    pub fn of_node(map_title: &str, title: &str, detail: &str, node: String) -> Self {
        Self {
            note_title: map_title.to_owned(),
            section: Some(title.to_owned()),
            text: detail.trim().to_owned(),
            node: Some(node),
            kind: SegmentKind::Text,
        }
    }

    /// Les segments de la fiche de CRM titrée `title`, de texte utile `body` : son titre complet
    /// est celui de son CRM puis le sien (le sien seul si son CRM est inconnu), son texte est coupé
    /// comme celui d'une note. Une fiche sans texte donne tout de même un segment : son titre.
    #[must_use]
    pub fn of_fiche(crm_title: Option<&str>, title: &str, body: &str) -> Vec<Self> {
        let (note_title, section) = match crm_title {
            Some(crm) => (crm, Some(title)),
            None => (title, None),
        };
        let mut pieces = cut(body);
        if pieces.is_empty() {
            pieces.push(String::new());
        }
        pieces
            .into_iter()
            .map(|text| Self {
                note_title: note_title.to_owned(),
                section: section.map(str::to_owned),
                text,
                node: None,
                kind: SegmentKind::Text,
            })
            .collect()
    }

    /// Le chemin du nœud de carte mentale que ce segment dit, s'il en dit un.
    #[must_use]
    pub fn node(&self) -> Option<&str> {
        self.node.as_deref()
    }

    /// Sa sorte : du texte, ou le texte d'une annotation.
    #[must_use]
    pub fn kind(&self) -> SegmentKind {
        self.kind
    }

    /// Le texte du segment, sans espaces autour.
    #[must_use]
    pub fn text(&self) -> &str {
        &self.text
    }

    /// Ce que le moteur de sens lit pour calculer le vecteur du segment : son titre complet, une
    /// ligne vide, puis son texte. Le titre donne au modèle le sujet que le texte seul n'a pas.
    #[must_use]
    pub fn embedding_text(&self) -> String {
        format!("{}\n\n{}", self.heading(), self.text)
    }
}

/// Les segments de la note de titre `note_title` et de texte `content`, dans l'ordre de la note.
#[must_use]
pub fn segments(note_title: &str, content: &str) -> Vec<Segment> {
    let (_, body) = front_matter::split(content);
    sections(note_title, body)
        .into_iter()
        .flat_map(|(section, text)| {
            cut(&text).into_iter().map(move |text| Segment {
                note_title: note_title.to_owned(),
                section: section.clone(),
                text,
                node: None,
                kind: SegmentKind::Text,
            })
        })
        .collect()
}

/// Les segments de la note ordinaire de titre `note_title` et de texte `content` : ceux de son texte
/// sans annotations, puis un segment d'annotation par texte d'annotation non vide, dans l'ordre des
/// passages, sous le titre de la note (sans section), coupé entre ses mots s'il est trop long.
#[must_use]
pub fn annotated_segments(note_title: &str, content: &str) -> Vec<Segment> {
    let (text, annotations) = text_and_annotation_texts(content);
    let mut found = segments(note_title, &text);
    found.extend(
        annotations
            .iter()
            .flat_map(|annotation| words_cut(annotation))
            .map(|text| Segment {
                note_title: note_title.to_owned(),
                section: None,
                text,
                node: None,
                kind: SegmentKind::Annotation,
            }),
    );
    found
}

const FENCES: [&str; 2] = ["```", "~~~"];
const HEADING_MARK: char = '#';
const MAX_HEADING_LEVEL: usize = 6;

/// Le texte de chaque section, avec son titre ; `None` pour ce qui précède le premier titre et
/// sous le titre de la note elle-même.
fn sections(note_title: &str, body: &str) -> Vec<(Option<String>, String)> {
    let mut found = vec![(None, String::new())];
    let mut in_code = false;
    for line in body.lines() {
        if FENCES
            .iter()
            .any(|fence| line.trim_start().starts_with(fence))
        {
            in_code = !in_code;
        }
        match heading(line).filter(|_| !in_code) {
            Some(text) if text == note_title && found.len() == 1 => {}
            Some(text) => found.push((Some(text), String::new())),
            None => {
                if let Some((_, lines)) = found.last_mut() {
                    lines.push_str(line);
                    lines.push('\n');
                }
            }
        }
    }
    found
}

/// Le texte du titre `#` de la ligne, sans ses marques ; rien si la ligne n'est pas un titre.
fn heading(line: &str) -> Option<String> {
    let rest = line.trim_start_matches(HEADING_MARK);
    let level = line.len() - rest.len();
    if level == 0 || level > MAX_HEADING_LEVEL || !rest.starts_with([' ', '\t']) {
        return None;
    }
    let text = rest.trim().trim_end_matches(HEADING_MARK).trim();
    (!text.is_empty()).then(|| text.to_owned())
}

/// Le texte d'une section coupé en morceaux d'au plus `MAX_SEGMENT_CHARS` caractères : les
/// paragraphes voisins réunis tant qu'ils tiennent, un paragraphe trop long coupé entre ses mots.
fn cut(text: &str) -> Vec<String> {
    let mut pieces: Vec<String> = Vec::new();
    for paragraph in paragraphs(text).into_iter().flat_map(|p| words_cut(&p)) {
        match pieces.last_mut() {
            Some(last)
                if length(last) + PARAGRAPH_GAP.len() + length(&paragraph) <= MAX_SEGMENT_CHARS =>
            {
                last.push_str(PARAGRAPH_GAP);
                last.push_str(&paragraph);
            }
            _ => pieces.push(paragraph),
        }
    }
    pieces
}

const PARAGRAPH_GAP: &str = "\n\n";

fn length(text: &str) -> usize {
    text.chars().count()
}

/// Les paragraphes (séparés par des lignes vides) qui ont du texte, sans espaces autour.
fn paragraphs(text: &str) -> Vec<String> {
    let mut found = vec![String::new()];
    for line in text.lines() {
        if line.trim().is_empty() {
            found.push(String::new());
        } else if let Some(last) = found.last_mut() {
            if !last.is_empty() {
                last.push('\n');
            }
            last.push_str(line.trim_end());
        }
    }
    found.retain(|paragraph| !paragraph.trim().is_empty());
    found
}

/// Le paragraphe tel quel s'il tient ; sinon des morceaux de mots entiers, aussi longs que
/// possible, un mot trop long étant coupé au maximum.
fn words_cut(paragraph: &str) -> Vec<String> {
    if length(paragraph) <= MAX_SEGMENT_CHARS {
        return vec![paragraph.to_owned()];
    }
    let mut pieces: Vec<String> = Vec::new();
    for word in paragraph.split(' ') {
        match pieces.last_mut() {
            Some(last) if length(last) + 1 + length(word) <= MAX_SEGMENT_CHARS => {
                last.push(' ');
                last.push_str(word);
            }
            _ => pieces.extend(chars_cut(word)),
        }
    }
    pieces
}

/// Le mot coupé tous les `MAX_SEGMENT_CHARS` caractères.
fn chars_cut(word: &str) -> Vec<String> {
    let letters: Vec<char> = word.chars().collect();
    letters
        .chunks(MAX_SEGMENT_CHARS)
        .map(|part| part.iter().collect())
        .collect()
}

/// La clé d'un segment : un hachage stable de son contenu (titre complet et texte). Deux segments
/// de même contenu ont la même clé, d'une exécution à l'autre ; l'index de sens s'en sert pour
/// garder le vecteur d'un segment qui n'a pas changé.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct SegmentKey(u64);

impl SegmentKey {
    /// La clé de valeur `value` (celle que l'index a gardée).
    #[must_use]
    pub fn new(value: u64) -> Self {
        Self(value)
    }

    /// La valeur de la clé, à ranger dans l'index.
    #[must_use]
    pub fn value(self) -> u64 {
        self.0
    }
}

/// Sépare le titre complet du texte dans ce qu'on hache : « A » + « B » et « AB » + « » diffèrent.
const KEY_SEPARATOR: u8 = 0;
/// Ce qu'on hache, après un octet nul, pour un segment d'annotation (jamais un chemin de nœud, fait de
/// chiffres et de points) ; un segment de texte n'ajoute rien, pour garder les clés d'avant.
const ANNOTATION_KEY_MARK: &[u8] = b"annotation";
const FNV_OFFSET: u64 = 0xcbf2_9ce4_8422_2325;
const FNV_PRIME: u64 = 0x0100_0000_01b3;

impl Segment {
    /// Sa clé : FNV-1a sur 64 bits de son titre complet, d'un octet nul, puis de son texte (même
    /// hachage que l'empreinte de dossier de la fiche 0028) ; suivis, pour un nœud, d'un octet nul
    /// et de son chemin, et pour un segment d'annotation, d'un octet nul et d'une marque.
    #[must_use]
    pub fn key(&self) -> SegmentKey {
        let heading = self.heading();
        let bytes = heading
            .bytes()
            .chain([KEY_SEPARATOR])
            .chain(self.text.bytes())
            .chain(
                self.node
                    .iter()
                    .flat_map(|node| std::iter::once(KEY_SEPARATOR).chain(node.bytes())),
            )
            .chain(
                (self.kind == SegmentKind::Annotation)
                    .then_some(ANNOTATION_KEY_MARK)
                    .into_iter()
                    .flat_map(|mark| std::iter::once(KEY_SEPARATOR).chain(mark.iter().copied())),
            );
        SegmentKey(bytes.fold(FNV_OFFSET, |hash, byte| {
            (hash ^ u64::from(byte)).wrapping_mul(FNV_PRIME)
        }))
    }

    /// Le segment lu dans l'index : son titre complet, son texte, son nœud et sa sorte, tels qu'ils y
    /// ont été gardés. Il se comporte comme l'original (même titre complet, même texte, même clé).
    #[must_use]
    pub fn from_stored(heading: &str, text: &str, node: Option<&str>, kind: SegmentKind) -> Self {
        Self {
            note_title: heading.to_owned(),
            section: None,
            text: text.to_owned(),
            node: node.map(str::to_owned),
            kind,
        }
    }
}

/// Ce qu'on garde et ce qu'on jette quand les segments d'une note changent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Reuse<I> {
    /// Pour chaque nouveau segment, dans l'ordre, l'ancien à garder (de même clé), s'il y en a un.
    pub kept: Vec<Option<I>>,
    /// Les anciens segments qu'aucun nouveau ne reprend.
    pub removed: Vec<I>,
}

/// Apparie les nouveaux segments (leurs clés) aux anciens `(identifiant, clé)` : chaque ancien
/// sert au plus une fois, le premier de même clé d'abord ; deux segments identiques dans une note
/// s'apparient donc chacun au leur.
#[must_use]
pub fn reuse<I: Copy>(old: &[(I, SegmentKey)], new: &[SegmentKey]) -> Reuse<I> {
    let mut free: Vec<bool> = vec![true; old.len()];
    let kept = new
        .iter()
        .map(|key| {
            let found = old
                .iter()
                .enumerate()
                .find(|(index, (_, old_key))| free[*index] && old_key == key)?;
            free[found.0] = false;
            Some(found.1.0)
        })
        .collect();
    let removed = old
        .iter()
        .zip(&free)
        .filter(|(_, free)| **free)
        .map(|((id, _), _)| *id)
        .collect();
    Reuse { kept, removed }
}

#[cfg(test)]
#[path = "segments_tests.rs"]
mod tests;

#[cfg(test)]
#[path = "segments_annotations_tests.rs"]
mod annotations_tests;
