//! Le commit de la version, fixé à la compilation (fiche 0165) : la règle de `build.rs` (`build_commit.rs`, le même
//! fichier), jouée ici sans Git. Le commit de Git passe avant `GITHUB_SHA` ; ce qui n'est pas un numéro de commit
//! (un chemin, un nom de machine, un message d'erreur) n'est jamais gardé.

#[path = "../build_commit.rs"]
mod build_commit;

use build_commit::{Commit, resolve};

const FULL: &str = "0aa67dc2e1ab3f4c5d6e7f8091a2b3c4d5e6f708";
const TWELVE: &str = "0aa67dc2e1ab";

fn commit(hash: &str, modified: bool) -> Option<Commit> {
    Some(Commit {
        hash: hash.to_owned(),
        modified,
    })
}

#[test]
fn git_gives_the_commit_with_its_twelve_characters() {
    assert_eq!(resolve(Some(TWELVE), false, None), commit(TWELVE, false));
}

#[test]
fn a_longer_git_answer_is_cut_to_twelve_characters() {
    assert_eq!(resolve(Some(FULL), false, None), commit(TWELVE, false));
}

#[test]
fn git_output_is_trimmed() {
    assert_eq!(
        resolve(Some("  0aa67dc2e1ab\n"), false, None),
        commit(TWELVE, false)
    );
}

#[test]
fn tracked_changes_mark_the_commit_as_modified() {
    assert_eq!(resolve(Some(TWELVE), true, None), commit(TWELVE, true));
}

#[test]
fn git_wins_over_github_sha() {
    let other = "ffffffffffff00000000000000000000ffffffff";
    assert_eq!(
        resolve(Some(TWELVE), false, Some(other)),
        commit(TWELVE, false)
    );
}

#[test]
fn without_git_github_sha_is_cut_to_twelve_characters() {
    assert_eq!(resolve(None, false, Some(FULL)), commit(TWELVE, false));
}

#[test]
fn github_sha_is_never_marked_modified() {
    // Sans Git on ne sait pas : l'archive des sources n'a pas d'arbre de travail à comparer.
    assert_eq!(resolve(None, true, Some(FULL)), commit(TWELVE, false));
}

#[test]
fn an_unusable_git_answer_falls_back_to_github_sha() {
    for answer in [
        "",
        "   ",
        "fatal: not a git repository",
        "/Users/moi/depot",
        "0aa67d",
    ] {
        assert_eq!(
            resolve(Some(answer), false, Some(FULL)),
            commit(TWELVE, false),
            "{answer:?}"
        );
    }
}

#[test]
fn nothing_usable_is_unknown() {
    assert_eq!(resolve(None, false, None), None);
    assert_eq!(
        resolve(Some("fatal: not a git repository"), true, None),
        None
    );
    assert_eq!(
        resolve(Some(TWELVE), false, Some("")).map(|c| c.hash),
        Some(TWELVE.to_owned())
    );
    assert_eq!(resolve(None, false, Some("pas-un-commit")), None);
    assert_eq!(resolve(None, false, Some("")), None);
}

#[test]
fn only_lowercase_hexadecimal_of_seven_to_forty_characters_is_a_commit() {
    assert_eq!(
        resolve(Some("0aa67dc"), false, None),
        commit("0aa67dc", false)
    );
    assert_eq!(resolve(Some("0aa67d"), false, None), None);
    assert_eq!(resolve(Some("0AA67DC2E1AB"), false, None), None);
    assert_eq!(resolve(Some("0aa67dc2e1az"), false, None), None);
    let forty = "a".repeat(40);
    assert_eq!(
        resolve(Some(&forty), false, None),
        commit("aaaaaaaaaaaa", false)
    );
    let forty_one = "a".repeat(41);
    assert_eq!(resolve(Some(&forty_one), false, None), None);
}
