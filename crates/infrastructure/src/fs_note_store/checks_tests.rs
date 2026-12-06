use std::fs;
use std::io;

use super::*;

fn attachment(name: &str) -> AttachmentName {
    AttachmentName::existing(name).unwrap()
}

#[test]
fn a_missing_folder_has_no_attachment() {
    let dir = tempfile::TempDir::new().unwrap();
    let missing = dir.path().join("absent.assets");
    assert!(!FsNoteStore::entry_with_equivalent_name(&missing, &attachment("a.png")).unwrap());
}

#[test]
fn an_entry_with_an_equivalent_name_is_found() {
    let dir = tempfile::TempDir::new().unwrap();
    fs::write(dir.path().join("Photo.PNG"), "x").unwrap();
    assert!(FsNoteStore::entry_with_equivalent_name(dir.path(), &attachment("photo.png")).unwrap());
    assert!(
        !FsNoteStore::entry_with_equivalent_name(dir.path(), &attachment("autre.png")).unwrap()
    );
}

#[test]
fn a_folder_that_cannot_be_read_is_an_error_not_an_empty_folder() {
    let dir = tempfile::TempDir::new().unwrap();
    let not_a_folder = dir.path().join("fichier.assets");
    fs::write(&not_a_folder, "x").unwrap();
    let result = FsNoteStore::entry_with_equivalent_name(&not_a_folder, &attachment("a.png"));
    assert!(matches!(result, Err(StoreError::Unavailable(_))));
}

#[test]
fn a_name_taken_when_linking_is_an_attachment_already_present() {
    let taken = io::Error::from(io::ErrorKind::AlreadyExists);
    assert_eq!(
        link_failure(taken, "a.png".to_owned()),
        StoreError::AttachmentAlreadyExists("a.png".to_owned())
    );
}

#[test]
fn any_other_linking_failure_is_an_unavailable_store() {
    let denied = io::Error::from(io::ErrorKind::PermissionDenied);
    let expected = denied.to_string();
    assert_eq!(
        link_failure(denied, "a.png".to_owned()),
        StoreError::Unavailable(expected)
    );
}
