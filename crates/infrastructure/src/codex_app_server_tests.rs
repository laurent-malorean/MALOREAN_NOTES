//! Les tests de l'adaptateur de Codex qui ne lancent rien : où chercher `codex`, et la réponse
//! d'une ligne. Le reste est joué avec un faux `codex` (`tests/adapters/codex_app_server.rs`).

use super::*;

#[test]
fn codex_is_searched_where_claude_code_is_then_in_the_chatgpt_application() {
    let home = Path::new("/Users/moi");
    let folders = codex_folders(Some(home), Some(OsStr::new("/bin:/usr/bin")));
    let mut expected = claude_folders(Some(home), Some(OsStr::new("/bin:/usr/bin")));
    expected.push(PathBuf::from(
        "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin",
    ));
    assert_eq!(folders, expected);
}

#[test]
fn a_line_gives_its_result_or_the_text_of_its_error() {
    assert_eq!(
        answer(&json!({"id": 1, "result": {"a": 1}})),
        Ok(json!({"a": 1}))
    );
    assert_eq!(
        answer(&json!({"id": 1, "error": {"message": "no rollout found"}})),
        Err("no rollout found".to_owned())
    );
    assert_eq!(
        answer(&json!({"id": 1, "error": {}})),
        Err("erreur de Codex".to_owned())
    );
}
