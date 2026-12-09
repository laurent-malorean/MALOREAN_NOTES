//! L'index du format 9 (sans la table des liens ni la sorte des segments) est migré sur place vers
//! le format du jour (fiche 0159, puis `doc/specs/annotations.md`) : les liens sont refaits d'après
//! le texte que l'index garde, les notes, les segments et les vecteurs de sens restent, chaque
//! segment gardé est un segment de texte ; un index d'un autre format ou incohérent est refait.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::path::Path;
use std::sync::Arc;

use application::{IndexedNote, MeaningIndex, NoteIndex, NoteStamp};
use domain::segments::segments;
use domain::{MeaningModel, MeaningVector, Modified, NotePath};
use infrastructure::{FORMAT_VERSION, SqliteIndex, SqliteMeaningIndex};
use rusqlite::Connection;
use tempfile::TempDir;

const MODEL: MeaningModel = MeaningModel::Small;
const PREVIOUS_FORMAT: i32 = 9;
/// Le format suivant (10), qui avait les liens mais pas encore la sorte des segments.
const FORMAT_WITH_LINKS: i32 = 10;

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

fn user_version(file: &Path) -> i32 {
    Connection::open(file)
        .unwrap()
        .query_row("PRAGMA user_version", [], |row| row.get(0))
        .unwrap()
}

fn count(file: &Path, table: &str) -> i64 {
    Connection::open(file)
        .unwrap()
        .query_row(&format!("SELECT count(*) FROM {table}"), [], |row| {
            row.get(0)
        })
        .unwrap()
}

/// Un index du format 9 : deux notes avec leurs segments et un vecteur par segment, sans table des
/// liens ni colonne de la sorte des segments.
fn index_of_the_previous_format(file: &Path) {
    let index = Arc::new(SqliteIndex::open(file).unwrap());
    let meaning = SqliteMeaningIndex::new(Arc::clone(&index));
    let notes = [
        ("a.md", "# A\n\nvoir [[Courses]] et [[Vieux/Plan]]"),
        (
            "c/actions/devis.md",
            "---\ntype: crm-action\npersonnes: ['[[jean]]']\nnotes: ['[[Plan]]']\n---\n# Devis",
        ),
    ];
    for (name, content) in notes {
        index.put(&[note(name, content)]).unwrap();
        meaning
            .replace_segments(&path(name), &segments(name, content))
            .unwrap();
    }
    let waiting = meaning.without_vector(MODEL, usize::MAX).unwrap();
    let mut values = vec![0.0; MODEL.dimensions()];
    values[0] = 1.0;
    let vectors: Vec<_> = waiting
        .iter()
        .map(|p| (p.id, MeaningVector::new(values.clone()).unwrap()))
        .collect();
    meaning.put_vectors(MODEL, &vectors).unwrap();
    drop((index, meaning));
    let connection = Connection::open(file).unwrap();
    connection
        .execute_batch("DROP TABLE links; ALTER TABLE segments DROP COLUMN annotation;")
        .unwrap();
    connection
        .pragma_update(None, "user_version", PREVIOUS_FORMAT)
        .unwrap();
}

fn linked(index: &SqliteIndex, key: &str) -> Vec<String> {
    let mut found: Vec<String> = index
        .links_by_key(key)
        .unwrap()
        .into_iter()
        .map(|(path, target)| format!("{} -> {target}", path.to_path()))
        .collect();
    found.sort();
    found
}

#[test]
fn the_current_format_follows_the_one_with_links() {
    assert_eq!(FORMAT_WITH_LINKS, PREVIOUS_FORMAT + 1);
    assert_eq!(FORMAT_VERSION, FORMAT_WITH_LINKS + 1);
}

/// Le nombre de segments rangés comme segments d'annotation.
fn annotation_segments(file: &Path) -> i64 {
    Connection::open(file)
        .unwrap()
        .query_row(
            "SELECT count(*) FROM segments WHERE annotation <> 0",
            [],
            |row| row.get(0),
        )
        .unwrap()
}

#[test]
fn an_index_of_the_previous_format_is_migrated_and_keeps_its_notes_and_gets_their_links() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    let index = SqliteIndex::open(&file).unwrap();
    assert_eq!(index.all_notes().unwrap().len(), 2);
    assert_eq!(
        index.content(&path("a.md")).unwrap().unwrap(),
        "# A\n\nvoir [[Courses]] et [[Vieux/Plan]]"
    );
    assert_eq!(linked(&index, "courses"), ["a.md -> Courses"]);
    assert_eq!(
        linked(&index, "plan"),
        ["a.md -> Vieux/Plan", "c/actions/devis.md -> Plan"]
    );
    assert!(linked(&index, "jean").is_empty());
    drop(index);
    assert_eq!(user_version(&file), FORMAT_VERSION);
    assert_eq!(annotation_segments(&file), 0);
}

#[test]
fn the_migration_keeps_the_segments_and_the_meaning_vectors() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    let segments_before = count(&file, "segments");
    let vectors_before = count(&file, "segment_vectors");
    assert!(segments_before > 0 && vectors_before > 0);
    drop(SqliteIndex::open(&file).unwrap());
    assert_eq!(count(&file, "segments"), segments_before);
    assert_eq!(count(&file, "segment_vectors"), vectors_before);
}

#[test]
fn a_migrated_index_is_not_migrated_again_when_reopened() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    drop(SqliteIndex::open(&file).unwrap());
    let index = SqliteIndex::open(&file).unwrap();
    assert_eq!(linked(&index, "courses"), ["a.md -> Courses"]);
    assert_eq!(count(&file, "links"), 4);
}

#[test]
fn a_migrated_index_follows_its_notes_like_a_new_one() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    let index = SqliteIndex::open(&file).unwrap();
    index.put(&[note("a.md", "# A\n[[Autre]]")]).unwrap();
    assert!(linked(&index, "courses").is_empty());
    assert_eq!(linked(&index, "autre"), ["a.md -> Autre"]);
    index.remove(&[path("c/actions/devis.md")]).unwrap();
    assert!(linked(&index, "plan").is_empty());
}

#[test]
fn a_previous_format_that_already_has_a_links_table_is_not_trusted() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    Connection::open(&file)
        .unwrap()
        .execute_batch("CREATE TABLE links (x)")
        .unwrap();
    let index = SqliteIndex::open(&file).unwrap();
    assert!(index.all_notes().unwrap().is_empty());
    assert_eq!(count(&file, "segments"), 0);
}

#[test]
fn the_current_format_without_its_links_table_is_replaced() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    let index = SqliteIndex::open(&file).unwrap();
    index.put(&[note("a.md", "# A")]).unwrap();
    drop(index);
    Connection::open(&file)
        .unwrap()
        .execute_batch("DROP TABLE links")
        .unwrap();
    let index = SqliteIndex::open(&file).unwrap();
    assert!(index.all_notes().unwrap().is_empty());
    index.put(&[note("a.md", "# A\n[[B]]")]).unwrap();
    assert_eq!(linked(&index, "b"), ["a.md -> B"]);
}

#[test]
fn an_index_older_than_the_previous_format_is_still_replaced() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    index_of_the_previous_format(&file);
    Connection::open(&file)
        .unwrap()
        .pragma_update(None, "user_version", PREVIOUS_FORMAT - 1)
        .unwrap();
    let index = SqliteIndex::open(&file).unwrap();
    assert!(index.all_notes().unwrap().is_empty());
    assert_eq!(count(&file, "segments"), 0);
    assert_eq!(user_version(&file), FORMAT_VERSION);
}
