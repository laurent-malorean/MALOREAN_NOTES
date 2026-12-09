//! L'index du format 10 (sans la sorte des segments) est migré sur place vers le format du jour
//! (`doc/specs/annotations.md`, recherche par le sens) : la colonne de la sorte s'ajoute, chaque
//! segment gardé devient un segment de texte avec sa clé et son vecteur, sans aucun calcul ; les
//! notes écrites ensuite ont leurs segments d'annotation. Un index incohérent est refait.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::path::Path;
use std::sync::Arc;

use application::{
    IndexedNote, MeaningIndex, MeaningSearch, NoteIndex, NoteStamp, SegmentingIndex,
};
use domain::segments::{SegmentKind, segments};
use domain::{MeaningModel, MeaningVector, Modified, NotePath};
use infrastructure::{FORMAT_VERSION, SqliteIndex, SqliteMeaningIndex};
use rusqlite::Connection;
use tempfile::TempDir;

const MODEL: MeaningModel = MeaningModel::Small;
/// Le format d'avant la sorte des segments.
const FORMAT_WITHOUT_KINDS: i32 = 10;
const ANNOTATED: &str = "# C\n\nle ==devis==[^a-7k2q] refusé\n\n[^a-7k2q]: Vérifier le délai\n";

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn note(name: &str, content: &str) -> IndexedNote {
    IndexedNote {
        stamp: NoteStamp {
            path: path(name),
            modified: Modified(7),
            size: 12,
        },
        content: content.to_owned(),
    }
}

fn axis(axis: usize) -> MeaningVector {
    let mut values = vec![0.0; MODEL.dimensions()];
    values[axis] = 1.0;
    MeaningVector::new(values).unwrap()
}

fn open(file: &Path) -> (Arc<SqliteIndex>, Arc<SqliteMeaningIndex>) {
    let index = Arc::new(SqliteIndex::open(file).unwrap());
    let meaning = Arc::new(SqliteMeaningIndex::new(Arc::clone(&index)));
    (index, meaning)
}

fn user_version(file: &Path) -> i32 {
    Connection::open(file)
        .unwrap()
        .query_row("PRAGMA user_version", [], |row| row.get(0))
        .unwrap()
}

/// Chaque segment gardé : son identifiant et sa clé, dans l'ordre des identifiants.
fn stored_keys(file: &Path) -> Vec<(i64, i64)> {
    let connection = Connection::open(file).unwrap();
    let mut statement = connection
        .prepare("SELECT id, key FROM segments ORDER BY id")
        .unwrap();
    statement
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
        .unwrap()
        .collect::<rusqlite::Result<_>>()
        .unwrap()
}

fn count(file: &Path, sql: &str) -> i64 {
    Connection::open(file)
        .unwrap()
        .query_row(sql, [], |row| row.get(0))
        .unwrap()
}

/// Un index du format 10 : deux notes avec leurs segments de texte et un vecteur par segment, sans
/// colonne de la sorte des segments.
fn index_of_the_previous_format(file: &Path) {
    let (index, meaning) = open(file);
    for (name, content) in [
        ("a.md", "# A\n\nle pain\n\n## Suite\n\nle beurre"),
        ("b.md", "# B\n\nla farine"),
    ] {
        index.put(&[note(name, content)]).unwrap();
        meaning
            .replace_segments(&path(name), &segments(name, content))
            .unwrap();
    }
    let vectors: Vec<_> = meaning
        .without_vector(MODEL, usize::MAX)
        .unwrap()
        .iter()
        .enumerate()
        .map(|(n, p)| (p.id, axis(n)))
        .collect();
    meaning.put_vectors(MODEL, &vectors).unwrap();
    drop((index, meaning));
    let connection = Connection::open(file).unwrap();
    connection
        .execute_batch("ALTER TABLE segments DROP COLUMN annotation")
        .unwrap();
    connection
        .pragma_update(None, "user_version", FORMAT_WITHOUT_KINDS)
        .unwrap();
}

#[test]
fn the_current_format_is_the_eleventh() {
    assert_eq!(FORMAT_VERSION, FORMAT_WITHOUT_KINDS + 1);
}

#[test]
fn an_index_of_the_previous_format_keeps_its_segments_their_keys_and_their_vectors() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    let keys = stored_keys(&file);
    let vectors = count(&file, "SELECT count(*) FROM segment_vectors");
    assert_eq!((keys.len(), vectors), (3, 3));
    let (index, meaning) = open(&file);
    assert_eq!(index.all_notes().unwrap().len(), 2);
    // Aucun vecteur à refaire : aucun appel du modèle de sens après la migration.
    assert!(
        meaning
            .without_vector(MODEL, usize::MAX)
            .unwrap()
            .is_empty()
    );
    for n in 0..3 {
        let found = meaning.nearest(MODEL, &axis(n), 1).unwrap().remove(0);
        assert_eq!(found.segment.kind(), SegmentKind::Text);
    }
    drop((index, meaning));
    assert_eq!(stored_keys(&file), keys);
    assert_eq!(count(&file, "SELECT count(*) FROM segment_vectors"), 3);
    assert_eq!(
        count(&file, "SELECT count(*) FROM segments WHERE annotation <> 0"),
        0
    );
    assert_eq!(user_version(&file), FORMAT_VERSION);
}

#[test]
fn a_note_written_after_the_migration_has_its_annotation_segments() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    let (index, meaning) = open(&file);
    let words = SegmentingIndex::new(index, meaning.clone());
    words.put(&[note("c.md", ANNOTATED)]).unwrap();
    let pending = meaning.without_vector(MODEL, usize::MAX).unwrap();
    let kinds: Vec<(String, SegmentKind)> = pending
        .iter()
        .map(|p| (p.segment.text().to_owned(), p.segment.kind()))
        .collect();
    assert_eq!(
        kinds,
        [
            ("le devis refusé".to_owned(), SegmentKind::Text),
            ("Vérifier le délai".to_owned(), SegmentKind::Annotation),
        ]
    );
    drop((words, meaning));
    assert_eq!(
        count(&file, "SELECT count(*) FROM segments WHERE annotation <> 0"),
        1
    );
}

#[test]
fn a_migrated_index_is_not_migrated_again_when_reopened() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    drop(open(&file));
    let keys = stored_keys(&file);
    let (index, _) = open(&file);
    assert_eq!(index.all_notes().unwrap().len(), 2);
    assert_eq!(stored_keys(&file), keys);
}

#[test]
fn a_previous_format_that_already_has_the_kind_column_is_not_trusted() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    Connection::open(&file)
        .unwrap()
        .execute_batch("ALTER TABLE segments ADD COLUMN annotation INTEGER")
        .unwrap();
    let (index, _) = open(&file);
    assert!(index.all_notes().unwrap().is_empty());
    assert!(stored_keys(&file).is_empty());
    assert_eq!(user_version(&file), FORMAT_VERSION);
}

#[test]
fn the_current_format_without_the_kind_column_is_replaced() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    Connection::open(&file)
        .unwrap()
        .pragma_update(None, "user_version", FORMAT_VERSION)
        .unwrap();
    let (index, meaning) = open(&file);
    assert!(index.all_notes().unwrap().is_empty());
    assert_eq!(meaning.status(MODEL).unwrap().segments, 0);
    let words = SegmentingIndex::new(index, meaning);
    words.put(&[note("c.md", ANNOTATED)]).unwrap();
    drop(words);
    assert_eq!(
        count(&file, "SELECT count(*) FROM segments WHERE annotation <> 0"),
        1
    );
}
