//! Deux noms de pièce jointe que le Mac confond (casse, forme Unicode) sont le même nom (fiche
//! 0173) : le second reçoit un suffixe, rien n'est jamais écrasé. Les cas d'usage jouent avec les
//! vrais adaptateurs sur un espace de travail temporaire ; la même voie sert au collage, au
//! glissement et à l'outil `add_attachment`.
//!
//! Aucun test ne crée deux fichiers qui ne diffèrent que par la casse : ils tiennent aussi sur un
//! volume qui la distingue.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::path::Path;

use application::NoteStore;
use application::testing::FixedClock;
use application::use_cases::{AttachFile, AttachWorkspaceFile, AttachmentSource};
use domain::{AttachmentName, Folder, NotePath};
use infrastructure::FsNoteStore;
use tempfile::TempDir;

const COMPOSED: &str = "\u{e9}t\u{e9}.png";
const UPPER: &str = "\u{c9}T\u{c9}.png";
const DECOMPOSED: &str = "e\u{301}te\u{301}.png";

fn note() -> NotePath {
    NotePath::parse("voyage.md").unwrap()
}

fn workspace() -> (TempDir, FsNoteStore) {
    let dir = TempDir::new().unwrap();
    fs::write(dir.path().join("voyage.md"), "# Voyage").unwrap();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    (dir, store)
}

fn drop_file(store: &FsNoteStore, name: &str, bytes: &[u8]) -> String {
    AttachFile::new(store, &FixedClock::default())
        .execute(
            &note(),
            AttachmentSource::Dropped { file_name: name },
            bytes,
        )
        .unwrap()
}

/// Les noms physiques des pièces jointes de la note, triés.
fn on_disk(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir.join("voyage.assets"))
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    names.sort();
    names
}

fn read(store: &FsNoteStore, name: &str) -> Vec<u8> {
    store
        .read_attachment(&note(), &AttachmentName::existing(name).unwrap())
        .unwrap()
}

#[test]
fn the_same_name_in_another_case_gets_a_suffix_and_overwrites_nothing() {
    let (dir, store) = workspace();
    assert_eq!(
        drop_file(&store, COMPOSED, b"un"),
        "![](voyage.assets/\u{e9}t\u{e9}.png)"
    );
    assert_eq!(
        drop_file(&store, UPPER, b"deux"),
        "![](voyage.assets/\u{c9}T\u{c9}-2.png)"
    );
    assert_eq!(
        drop_file(&store, "\u{c9}T\u{c9}.PNG", b"trois"),
        "![](voyage.assets/\u{c9}T\u{c9}-3.png)"
    );
    assert_eq!(
        on_disk(dir.path()),
        ["\u{c9}T\u{c9}-2.png", "\u{c9}T\u{c9}-3.png", COMPOSED]
    );
    assert_eq!(read(&store, COMPOSED), b"un");
    assert_eq!(read(&store, "\u{c9}T\u{c9}-2.png"), b"deux");
    assert_eq!(read(&store, "\u{c9}T\u{c9}-3.png"), b"trois");
}

#[test]
fn the_same_name_in_another_unicode_form_gets_a_suffix_and_overwrites_nothing() {
    let (dir, store) = workspace();
    drop_file(&store, COMPOSED, b"un");
    let link = drop_file(&store, DECOMPOSED, b"deux");
    assert_eq!(link, "![](voyage.assets/e\u{301}te\u{301}-2.png)");
    let keys: Vec<String> = on_disk(dir.path())
        .iter()
        .map(|name| AttachmentName::existing(name).unwrap().comparison_key())
        .collect();
    let first = AttachmentName::existing(COMPOSED).unwrap().comparison_key();
    assert_eq!(keys.len(), 2);
    assert_eq!(keys.iter().filter(|key| **key == first).count(), 1);
    assert_eq!(read(&store, COMPOSED), b"un");
    assert_eq!(read(&store, "e\u{301}te\u{301}-2.png"), b"deux");
}

#[test]
fn a_different_name_or_extension_is_not_a_collision() {
    let (dir, store) = workspace();
    drop_file(&store, COMPOSED, b"un");
    drop_file(&store, "hiver.png", b"deux");
    drop_file(&store, "\u{e9}t\u{e9}.jpg", b"trois");
    assert_eq!(
        on_disk(dir.path()),
        ["hiver.png", "\u{e9}t\u{e9}.jpg", COMPOSED]
    );
}

#[test]
fn an_attachment_already_on_disk_keeps_its_name_and_stays_reachable() {
    let (dir, store) = workspace();
    let assets = dir.path().join("voyage.assets");
    fs::create_dir(&assets).unwrap();
    fs::write(assets.join("Photo.PNG"), "ancienne").unwrap();
    let link = drop_file(&store, "photo.png", b"nouvelle");
    assert_eq!(link, "![](voyage.assets/photo-2.png)");
    assert_eq!(on_disk(dir.path()), ["Photo.PNG", "photo-2.png"]);
    assert_eq!(read(&store, "Photo.PNG"), b"ancienne");
}

#[test]
fn a_pasted_content_and_a_workspace_file_follow_the_same_rule() {
    let (dir, store) = workspace();
    drop_file(&store, "image-2026-11-16-1830.PNG", b"un");
    let pasted = AttachFile::new(&store, &FixedClock::default())
        .execute(
            &note(),
            AttachmentSource::Pasted {
                media_type: "image/png",
            },
            b"deux",
        )
        .unwrap();
    assert_eq!(pasted, "![](voyage.assets/image-2026-11-16-1830-2.png)");

    fs::create_dir(dir.path().join("Documents")).unwrap();
    fs::write(dir.path().join("Documents").join(UPPER), "source").unwrap();
    let copied = AttachWorkspaceFile::new(&store, &FixedClock::default())
        .execute(&note(), &Folder::parse("Documents").unwrap(), UPPER)
        .unwrap();
    drop_file(&store, COMPOSED, b"trois");
    assert_eq!(copied, "![](voyage.assets/\u{c9}T\u{c9}.png)");
    assert_eq!(
        on_disk(dir.path()),
        [
            "image-2026-11-16-1830-2.png",
            "image-2026-11-16-1830.png",
            "\u{c9}T\u{c9}.png",
            "\u{e9}t\u{e9}-2.png"
        ]
    );
    assert_eq!(read(&store, "\u{c9}T\u{c9}.png"), b"source");
    assert_eq!(read(&store, "\u{e9}t\u{e9}-2.png"), b"trois");
    assert_eq!(
        fs::read(dir.path().join("Documents").join(UPPER)).unwrap(),
        b"source"
    );
    let text = fs::read_to_string(dir.path().join("voyage.md")).unwrap();
    assert_eq!(text, "# Voyage\n\n![](voyage.assets/\u{c9}T\u{c9}.png)\n");
}
