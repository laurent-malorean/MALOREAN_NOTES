use rusqlite::ffi;
use tempfile::TempDir;

use super::examining::{Examined, classified};
use super::*;

fn failure(code: i32) -> rusqlite::Error {
    rusqlite::Error::SqliteFailure(ffi::Error::new(code), None)
}

#[test]
fn a_damaged_base_loses_its_file_and_a_rebuild_starts_a_new_one() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    let index = SqliteIndex::open(&file).unwrap();
    let failed = index.run(|_| Err::<(), _>(failure(ffi::SQLITE_CORRUPT)));
    assert!(matches!(failed, Err(StoreError::Unavailable(_))));
    assert!(!file.exists());
    fs::write(&file, "pas une base").unwrap();
    let failed = index.run(|_| Err::<(), _>(failure(ffi::SQLITE_NOTADB)));
    assert!(matches!(failed, Err(StoreError::Unavailable(_))));
    assert!(!file.exists());
    index.clear().unwrap();
    assert!(file.exists());
    assert!(index.all_notes().unwrap().is_empty());
}

/// Un élément rangé dans un conteneur, comme le gardera un type à venir : le format n'a pas
/// à changer pour lui.
#[test]
fn an_element_kept_with_a_container_is_read_back_with_it() {
    let dir = TempDir::new().unwrap();
    let index = SqliteIndex::open(&dir.path().join("index.sqlite")).unwrap();
    index
        .run(|connection| {
            connection.execute(
                "INSERT INTO notes (path, folder, title, modified, size, pinned, tags, type, \
                 container, content) VALUES ('CRM/carte.md', 'CRM', 'Carte', 1, 1, 0, '', \
                 'note', 'CRM/tableau.md', '# Carte')",
                [],
            )
        })
        .unwrap();
    let all = index.all_notes().unwrap();
    assert_eq!(
        all[0].container(),
        Some(&NotePath::parse("CRM/tableau.md").unwrap())
    );
    assert_eq!(all[0].content_type(), ContentType::Note);
}

#[test]
fn an_unknown_type_or_container_cannot_be_read() {
    let dir = TempDir::new().unwrap();
    let index = SqliteIndex::open(&dir.path().join("index.sqlite")).unwrap();
    for (kind, container) in [("page", "NULL"), ("note", "'../hors.md'")] {
        index
            .run(|connection| {
                connection.execute("DELETE FROM notes", [])?;
                connection.execute(
                    &format!(
                        "INSERT INTO notes (path, folder, title, modified, size, pinned, \
                         tags, type, container, content) VALUES ('a.md', '', 'A', 1, 1, 0, \
                         '', '{kind}', {container}, '')"
                    ),
                    [],
                )
            })
            .unwrap();
        assert!(matches!(index.all_notes(), Err(StoreError::Unavailable(_))));
    }
}

#[test]
fn another_failure_keeps_the_base() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("index.sqlite");
    let index = SqliteIndex::open(&file).unwrap();
    let failed = index.run(|_| Err::<(), _>(failure(ffi::SQLITE_BUSY)));
    assert!(matches!(failed, Err(StoreError::Unavailable(_))));
    assert!(file.exists());
}

/// Seul le moteur de base qui dit « abîmé » ou « pas une base » prouve un dommage ; une base
/// occupée, un droit refusé ou une erreur d'entrée-sortie ne prouvent rien.
#[test]
fn only_a_corrupt_or_not_a_database_error_proves_damage() {
    for code in [ffi::SQLITE_CORRUPT, ffi::SQLITE_NOTADB] {
        assert!(matches!(classified(failure(code)), Examined::Damaged));
    }
    for code in [
        ffi::SQLITE_BUSY,
        ffi::SQLITE_LOCKED,
        ffi::SQLITE_CANTOPEN,
        ffi::SQLITE_PERM,
        ffi::SQLITE_READONLY,
        ffi::SQLITE_IOERR,
        ffi::SQLITE_FULL,
        ffi::SQLITE_NOMEM,
    ] {
        assert!(
            matches!(classified(failure(code)), Examined::Unreadable(_)),
            "le code {code} ne prouve aucun dommage"
        );
    }
}
