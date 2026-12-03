//! Le commit fixé par `build.rs` arrive bien dans la compilation (fiche 0165) : dans un dépôt Git, l'application sait
//! son commit, et ce qu'elle sait est un numéro de commit (jamais un chemin ni un message).

use std::path::Path;

#[test]
fn a_build_in_a_git_checkout_knows_its_commit() {
    let commit = option_env!("MALOREAN_COMMIT");
    if Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../.git")
        .exists()
    {
        assert!(commit.is_some(), "le commit n'a pas été fixé par build.rs");
    }
    if let Some(commit) = commit {
        assert_eq!(commit.len(), 12, "{commit}");
        assert!(
            commit
                .bytes()
                .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte)),
            "{commit}"
        );
    }
}

#[test]
fn the_modified_mark_comes_only_with_a_commit() {
    if option_env!("MALOREAN_COMMIT_MODIFIED").is_some() {
        assert!(option_env!("MALOREAN_COMMIT").is_some());
    }
}
