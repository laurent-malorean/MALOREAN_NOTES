//! Le compte de Codex : connecté ou non, ses modèles, connexion et déconnexion, avec le faux
//! Codex de `codex_app_server.rs`. Le vrai `codex login` ou `logout` n'est jamais lancé : il
//! déconnecterait l'utilisateur.

use application::{AssistantError, Codex, CodexAccount, CodexStatus};
use domain::assistant::Assistant;
use infrastructure::CodexAppServer;
use tempfile::TempDir;

use crate::codex_app_server::FakeCodex;

#[test]
fn a_connected_codex_gives_its_account() {
    let fake = FakeCodex::new("", "");
    assert_eq!(
        fake.codex.status(),
        CodexStatus::Ready(CodexAccount {
            email: Some("moi@exemple.fr".to_owned()),
            plan: Some("team".to_owned()),
        })
    );
    assert!(fake.received("args").ends_with("app-server\n"));
}

#[test]
fn an_account_without_address_nor_plan_is_still_connected() {
    let fake = FakeCodex::new("", "");
    fake.write(
        "account.json",
        r#"{"id":2,"result":{"account":{"type":"apiKey"}}}"#,
    );
    assert_eq!(
        fake.codex.status(),
        CodexStatus::Ready(CodexAccount {
            email: None,
            plan: None,
        })
    );
}

#[test]
fn codex_without_an_account_is_logged_out() {
    let fake = FakeCodex::new("", "");
    fake.write(
        "account.json",
        r#"{"id":2,"result":{"account":null,"requiresOpenaiAuth":true}}"#,
    );
    assert_eq!(fake.codex.status(), CodexStatus::LoggedOut);
}

#[test]
fn codex_that_does_not_answer_as_expected_has_failed() {
    let fake = FakeCodex::new("", "");
    fake.write("account.json", r#"{"id":2,"result":{}}"#);
    assert_eq!(fake.codex.status(), CodexStatus::Failed);
    fake.write("account.json", r#"{"id":2,"error":{"message":"non"}}"#);
    assert_eq!(fake.codex.status(), CodexStatus::Failed);
    fake.write("account.json", "");
    assert_eq!(fake.codex.status(), CodexStatus::Failed);
}

#[test]
fn codex_that_is_not_installed_is_missing() {
    let codex = CodexAppServer::searching([TempDir::new().unwrap().path().to_owned()]);
    assert_eq!(codex.status(), CodexStatus::Missing);
    assert_eq!(
        codex.models(),
        Err(AssistantError::Missing(Assistant::Codex))
    );
    assert_eq!(
        codex.log_out(),
        Err(AssistantError::Missing(Assistant::Codex))
    );
    assert_eq!(
        codex.log_in(&mut |_| {}),
        Err(AssistantError::Missing(Assistant::Codex))
    );
}

#[test]
fn codex_that_gives_no_models_fails() {
    let fake = FakeCodex::new("", "");
    fake.write("models.json", r#"{"id":2,"error":{"message":"non"}}"#);
    assert!(matches!(
        fake.codex.models(),
        Err(AssistantError::Failed(Assistant::Codex, _))
    ));
    fake.write("models.json", r#"{"id":2,"result":{}}"#);
    assert_eq!(fake.codex.models(), Ok(Vec::new()));
}

#[test]
fn logging_in_gives_the_address_of_the_sign_in_page() {
    let fake = FakeCodex::new("", "");
    fake.write(
        "login",
        "echo 'Starting local login server on http://localhost:1455.'\n\
         echo 'If your browser did not open, navigate to this URL to authenticate:' >&2\n\
         echo 'https://auth.openai.com/oauth/authorize?faux=1' >&2\n",
    );
    let mut addresses = Vec::new();
    assert_eq!(
        fake.codex
            .log_in(&mut |address| addresses.push(address.to_owned())),
        Ok(())
    );
    assert_eq!(
        addresses,
        ["https://auth.openai.com/oauth/authorize?faux=1"]
    );
    assert_eq!(fake.received("args"), "login\n");
}

#[test]
fn a_failed_login_or_logout_is_said() {
    let fake = FakeCodex::new("", "");
    fake.write("login", "exit 1\n");
    fake.write("logout", "exit 1\n");
    assert_eq!(
        fake.codex.log_in(&mut |_| {}),
        Err(AssistantError::LoginFailed(Assistant::Codex))
    );
    assert_eq!(
        fake.codex.log_out(),
        Err(AssistantError::LogoutFailed(Assistant::Codex))
    );
}

#[test]
fn logging_out_runs_codex_logout() {
    let fake = FakeCodex::new("", "");
    fake.write("logout", "echo 'Successfully logged out'\n");
    assert_eq!(fake.codex.log_out(), Ok(()));
    assert_eq!(fake.received("args"), "logout\n");
}
