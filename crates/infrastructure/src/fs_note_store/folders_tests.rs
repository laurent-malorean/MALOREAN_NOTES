use super::*;

#[test]
fn the_folder_with_the_same_name_in_another_case_is_found_under_its_real_name() {
    let dir = tempfile::TempDir::new().unwrap();
    fs::create_dir(dir.path().join("Journal")).unwrap();
    let name = FolderName::parse("journal").unwrap();
    assert_eq!(
        same_folder_in(dir.path(), &name),
        Some(dir.path().join("Journal"))
    );
}

#[test]
fn a_file_or_another_name_is_not_the_same_folder() {
    let dir = tempfile::TempDir::new().unwrap();
    fs::write(dir.path().join("journal"), "fichier").unwrap();
    fs::create_dir(dir.path().join("Autre")).unwrap();
    let name = FolderName::parse("journal").unwrap();
    assert_eq!(same_folder_in(dir.path(), &name), None);
    assert_eq!(same_folder_in(&dir.path().join("absent"), &name), None);
}
