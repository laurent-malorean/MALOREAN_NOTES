//! Le contrat des segments d'annotation dans l'index de sens : joué à l'identique sur l'index en
//! mémoire et sur la base SQLite. Un segment garde sa sorte (texte ou annotation) d'un bout à
//! l'autre : rangé, attendu pour son vecteur, trouvé (`doc/specs/annotations.md`, recherche par le
//! sens).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::segments::{Segment, SegmentKind, annotated_segments};
use domain::{MeaningModel, MeaningVector, NotePath};

use crate::{MeaningIndex, MeaningSearch, SegmentId};

const MODEL: MeaningModel = MeaningModel::Small;
const ANNOTATED: &str = "# A\n\nle ==devis==[^a-7k2q] refusé\n\n[^a-7k2q]: Vérifier le délai\n";

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

/// Un vecteur de `MODEL` : 1 sur l'axe `axis`, 0 ailleurs.
fn axis(axis: usize) -> MeaningVector {
    let mut values = vec![0.0; MODEL.dimensions()];
    values[axis] = 1.0;
    MeaningVector::new(values).unwrap()
}

fn kinds(segments: impl IntoIterator<Item = Segment>) -> Vec<(String, SegmentKind)> {
    segments
        .into_iter()
        .map(|s| (s.text().to_owned(), s.kind()))
        .collect()
}

fn expected() -> Vec<(String, SegmentKind)> {
    vec![
        ("le devis refusé".to_owned(), SegmentKind::Text),
        ("Vérifier le délai".to_owned(), SegmentKind::Annotation),
    ]
}

/// Joue le contrat ; `empty_index` fabrique un index vide à chaque appel.
pub fn meaning_index_annotations_contract<I: MeaningIndex + MeaningSearch>(
    empty_index: impl Fn() -> I,
) {
    a_segment_waits_for_its_vector_with_its_kind(&empty_index());
    a_found_segment_keeps_its_kind(&empty_index());
    the_same_text_as_annotation_is_another_segment(&empty_index());
}

fn a_segment_waits_for_its_vector_with_its_kind<I: MeaningIndex + MeaningSearch>(index: &I) {
    let segments = annotated_segments("A", ANNOTATED);
    assert_eq!(index.replace_segments(&path("a.md"), &segments).unwrap(), 2);
    let pending = index.without_vector(MODEL, usize::MAX).unwrap();
    assert_eq!(kinds(pending.iter().map(|p| p.segment.clone())), expected());
    for (pending, original) in pending.iter().zip(&segments) {
        assert_eq!(pending.segment.key(), original.key());
    }
    // Les mêmes segments rangés de nouveau : rien de neuf, la sorte compte dans la clé.
    assert_eq!(index.replace_segments(&path("a.md"), &segments).unwrap(), 0);
}

fn a_found_segment_keeps_its_kind<I: MeaningIndex + MeaningSearch>(index: &I) {
    index
        .replace_segments(&path("a.md"), &annotated_segments("A", ANNOTATED))
        .unwrap();
    let vectors: Vec<(SegmentId, MeaningVector)> = index
        .without_vector(MODEL, usize::MAX)
        .unwrap()
        .iter()
        .enumerate()
        .map(|(n, p)| (p.id, axis(n)))
        .collect();
    index.put_vectors(MODEL, &vectors).unwrap();
    let nearest = |n: usize| index.nearest(MODEL, &axis(n), 1).unwrap().remove(0).segment;
    assert_eq!(kinds([nearest(0), nearest(1)]), expected());
}

fn the_same_text_as_annotation_is_another_segment<I: MeaningIndex + MeaningSearch>(index: &I) {
    let note = path("a.md");
    let text = Segment::from_stored("A", "le délai", None, SegmentKind::Text);
    let annotation = Segment::from_stored("A", "le délai", None, SegmentKind::Annotation);
    assert_eq!(index.replace_segments(&note, &[text]).unwrap(), 1);
    assert_eq!(
        index
            .replace_segments(&note, std::slice::from_ref(&annotation))
            .unwrap(),
        1
    );
    let pending = index.without_vector(MODEL, usize::MAX).unwrap();
    assert_eq!(
        kinds(pending.into_iter().map(|p| p.segment)),
        [("le délai".to_owned(), SegmentKind::Annotation)]
    );
    assert_eq!(index.status(MODEL).unwrap().segments, 1);
}
