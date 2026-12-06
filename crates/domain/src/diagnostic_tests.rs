use super::*;
use crate::health::{
    HealthReason, LogFolder, ToolsServer, log_health, tools_health, workspace_health,
};

fn moment() -> Moment {
    Moment::new(2026, 12, 4, 9, 5).unwrap()
}

#[test]
fn the_file_name_carries_the_day_on_two_digits() {
    assert_eq!(
        diagnostic_file_name(&moment()),
        "malorean-diagnostic-2026-12-04.txt"
    );
    let early = Moment::new(2026, 1, 2, 0, 0).unwrap();
    assert_eq!(
        diagnostic_file_name(&early),
        "malorean-diagnostic-2026-01-02.txt"
    );
}

#[test]
fn a_word_that_looks_like_a_path_is_masked() {
    for word in [
        "/Users/laurent/Notes",
        "dossier/note.md",
        "C:\\Users",
        "~/Notes",
        "~",
    ] {
        assert_eq!(scrub_text(word), PATH_MARK, "{word}");
    }
}

#[test]
fn a_path_that_holds_spaces_hides_the_rest_of_the_text() {
    assert_eq!(
        scrub_text("écriture dans /Users/x/Mon Journal Intime avec sk-abc"),
        "écriture dans <path>"
    );
    assert_eq!(scrub_text("avant ~/Mon Dossier après"), "avant <path>");
    assert_eq!(scrub_text("a b"), "a b");
}

#[test]
fn a_word_that_looks_like_an_address_is_masked() {
    assert_eq!(scrub_text("laurent@example.com"), ADDRESS_MARK);
}

#[test]
fn a_file_name_is_masked_even_followed_by_punctuation() {
    assert_eq!(scrub_text("Mon-journal.md"), FILE_MARK);
    assert_eq!(scrub_text("lire plan.md."), "lire <file>");
    assert_eq!(scrub_text("preferences.json"), FILE_MARK);
    assert_eq!(scrub_text("ok (carte.canvas)"), "ok <file>");
}

#[test]
fn a_word_is_a_file_name_only_with_a_letter_before_and_a_short_alphanumeric_extension_after_the_dot()
 {
    assert_eq!(scrub_text("nom.abcdefgh"), FILE_MARK);
    assert_eq!(scrub_text("nom.a"), FILE_MARK);
    assert_eq!(scrub_text("nom.abcdefghi"), "nom.abcdefghi");
    assert_eq!(scrub_text("123.txt"), "123.txt");
    assert_eq!(scrub_text("nom.a-b"), "nom.a-b");
    assert_eq!(scrub_text("nom.123"), "nom.123");
    assert_eq!(scrub_text("nom."), "nom.");
}

#[test]
fn a_version_number_or_a_plain_sentence_is_not_masked() {
    assert_eq!(
        scrub_text("version 1.2.3 démarrée."),
        "version 1.2.3 démarrée."
    );
    assert_eq!(scrub_text("fin."), "fin.");
    assert_eq!(scrub_text(".gitignore"), ".gitignore");
    assert_eq!(scrub_text("3.14"), "3.14");
}

#[test]
fn a_token_is_masked_by_its_prefix_its_length_or_its_mix() {
    for token in [
        "sk-ant-abc",
        "ghp_JETON-SECRET",
        "GITHUB_PAT_x",
        "xoxb-1",
        "eyJhbGciOi",
        "AKIAIOSFODNN",
        "Bearer",
        "0123456789abcdef0123456789abcdef",
        "abcdefghijklmnopqrstuvwxyzabcdef",
        "abcdefghij0123456789",
    ] {
        assert_eq!(scrub_text(token), SECRET_MARK, "{token}");
    }
}

#[test]
fn a_long_plain_word_without_digits_under_the_limit_is_kept() {
    let word = "abcdefghijklmnopqrstuvwxyzabcde";
    assert_eq!(word.len(), SECRET_LENGTH - 1);
    assert_eq!(scrub_text(word), word);
    assert_eq!(scrub_text("open-app-tools-socket"), "open-app-tools-socket");
    let mixed = "abcdefghij012345678";
    assert_eq!(mixed.len(), SECRET_MIXED_LENGTH - 1);
    assert_eq!(scrub_text(mixed), mixed);
    assert_eq!(scrub_text("abcdefghijklmnopqrs0"), SECRET_MARK);
}

#[test]
fn a_text_between_quotes_is_masked() {
    assert_eq!(
        scrub_text("note « Mon journal intime » absente"),
        "note <text> absente"
    );
    assert_eq!(
        scrub_text("note “Plan secret” absente"),
        "note <text> absente"
    );
    assert_eq!(
        scrub_text("note \"Plan secret\" absente"),
        "note <text> absente"
    );
    assert_eq!(scrub_text("note « jamais fermée"), "note <text>");
    assert_eq!(
        scrub_text("l'application ne répond pas"),
        "l'application ne répond pas"
    );
}

#[test]
fn a_text_is_on_one_line_and_cut_at_300_characters() {
    assert_eq!(scrub_text("a\n b\t c"), "a b c");
    let exact = ["mot"; 75].join(" ");
    assert_eq!(exact.chars().count(), 299);
    assert_eq!(scrub_text(&exact), exact);
    let at_limit = format!("{} m", ["mot"; 75].join(" "));
    assert_eq!(at_limit.chars().count(), 301);
    let cut = scrub_text(&at_limit);
    assert_eq!(cut.chars().count(), 301);
    assert!(cut.ends_with('…'));
    let exactly: String = "é".repeat(300);
    assert_eq!(scrub_text(&exactly), exactly);
}

fn input<'a>(
    components: &'a [ComponentHealth],
    settings: Option<&'a DiagnosticSettings>,
    log_lines: &'a [String],
) -> DiagnosticInput<'a> {
    DiagnosticInput {
        version: "1.2.3",
        commit: Some("0123456789ab"),
        modified: false,
        components,
        settings,
        log_lines,
    }
}

fn settings() -> DiagnosticSettings {
    DiagnosticSettings {
        interface_language: Some("pt-BR".to_owned()),
        voice_language: None,
        meaning_model: MeaningModel::Small,
        workspaces: 2,
    }
}

#[test]
fn the_diagnostic_says_the_settings_the_journal_and_the_crash_reports() {
    let text = render_diagnostic(&input(&[], Some(&settings()), &[]));
    assert!(text.contains("  interface-language: pt-BR\n"));
    assert!(text.contains("  voice-language: automatic\n"));
    assert!(text.contains("  meaning-model: e5-small\n"));
    assert!(text.contains("  workspaces: 2\n"));
    assert!(
        text.contains("technical-log (most recent lines, 0 kept):\n  lines-not-recognised: 0\n")
    );
    assert!(text.contains(
        "crash-reports: macOS keeps them in ~/Library/Logs/DiagnosticReports (not read)\n"
    ));
}

#[test]
fn the_diagnostic_says_version_commit_and_components() {
    let components = [
        workspace_health(None),
        tools_health(Some(ToolsServer::Listening)),
        log_health(Some(LogFolder::Writable)),
    ];
    let text = render_diagnostic(&input(&components, None, &[]));
    assert!(text.starts_with("MALOREAN Notes diagnostic\n"));
    assert!(text.contains("\nversion: 1.2.3\n"));
    assert!(text.contains("\ncommit: 0123456789ab\n"));
    assert!(text.contains("  workspace: unknown (no-workspace-open)\n"));
    assert!(text.contains("  app-tools: operational (tools-listening)\n"));
    assert!(text.contains("  technical-log: operational (log-writable)\n"));
}

#[test]
fn the_commit_is_marked_when_uncommitted_and_unknown_without_one() {
    let mut modified = input(&[], None, &[]);
    modified.modified = true;
    assert!(render_diagnostic(&modified).contains("commit: 0123456789ab (uncommitted changes)\n"));
    modified.commit = None;
    let text = render_diagnostic(&modified);
    assert!(text.contains("commit: unknown\n"));
    assert!(!text.contains("uncommitted"));
}

#[test]
fn a_version_or_commit_of_the_wrong_shape_is_replaced() {
    let mut odd = input(&[], None, &[]);
    odd.version = "/Users/laurent/app";
    odd.commit = Some("/Users/laurent");
    let text = render_diagnostic(&odd);
    assert!(text.contains("version: unknown\n"));
    assert!(text.contains("commit: unknown\n"));
}

#[test]
fn a_commit_or_version_is_kept_only_within_its_bounds() {
    for commit in [
        "abcdef",
        "ABCDEF0123",
        "0123456789abcdef0123456789abcdef012345678",
    ] {
        assert_eq!(commit_text(Some(commit)), "unknown", "{commit}");
    }
    assert_eq!(commit_text(Some("abcdef0")), "abcdef0");
    assert_eq!(commit_text(Some(&"a".repeat(40))), "a".repeat(40));
    assert_eq!(version_text("1.2.3-beta+4"), "1.2.3-beta+4");
    assert_eq!(version_text(&"1".repeat(41)), "unknown");
    assert_eq!(version_text(&"1".repeat(40)), "1".repeat(40));
    assert_eq!(version_text(""), "unknown");
}

#[test]
fn a_language_of_the_wrong_shape_is_replaced() {
    assert_eq!(language_text(None), "automatic");
    assert_eq!(language_text(Some("fr-FR")), "fr-FR");
    for odd in [
        "/Users/x",
        "1fr",
        "fr.FR",
        "fr+x",
        "",
        "abcdefghijklm",
        "Mon Dossier",
    ] {
        assert_eq!(language_text(Some(odd)), "unknown", "{odd}");
    }
    assert_eq!(language_text(Some("abcdefghijkl")), "abcdefghijkl");
}

#[test]
fn settings_that_could_not_be_read_are_said_so() {
    assert!(render_diagnostic(&input(&[], None, &[])).contains("settings:\n  unreadable\n"));
}

fn line(extra: &str) -> String {
    format!(
        r#"{{"ts":"2026-12-04T10:00:00.123Z","level":"WARN","component":"api",{extra}"message":"opération lente"}}"#
    )
}

#[test]
fn a_log_line_is_rebuilt_from_its_allowed_fields_only() {
    let raw = line(
        r#""correlation":42,"operation":"save-note","result":"slow","code":"erreurs-x","cause":"disque lent","version":"1.2.3","duration_ms":600,"#,
    );
    let text = render_diagnostic(&input(&[], None, &[raw]));
    assert!(text.contains(
        "  2026-12-04T10:00:00.123Z WARN api correlation=42 duration_ms=600 operation=save-note result=slow code=erreurs-x version=1.2.3 cause=\"disque lent\" message=\"opération lente\"\n"
    ));
    assert!(text.contains("(most recent lines, 1 kept)"));
    assert!(text.contains("  lines-not-recognised: 0\n"));
}

#[test]
fn a_field_the_journal_does_not_allow_is_dropped() {
    let raw = line(r#""title":"Mon journal intime","path":"/Users/laurent/Notes/secret.md","#);
    let text = render_diagnostic(&input(&[], None, &[raw]));
    assert!(!text.contains("journal intime"));
    assert!(!text.contains("secret.md"));
    assert!(!text.contains("laurent"));
}

#[test]
fn free_text_and_identifiers_of_a_log_line_are_scrubbed() {
    let raw = line(
        r#""operation":"/Users/laurent/Notes","result":"ghp_JETON-SECRET","code":"Mon titre","cause":"écriture de plan.md dans /Users/laurent avec sk-abc","version":"/Users/laurent","#,
    );
    let text = render_diagnostic(&input(&[], None, &[raw]));
    assert!(text.contains("operation=<value> result=<value> code=<value> version=unknown"));
    assert!(text.contains("cause=\"écriture de <file> dans <path>\""));
    assert!(!text.contains("laurent"));
}

#[test]
fn a_number_field_that_is_not_a_plain_number_is_dropped() {
    for odd in [
        r#""correlation":"7","#,
        r#""correlation":-1,"#,
        r#""correlation":1.5,"#,
        r#""correlation":1234567890123,"#,
        r#""correlation":"#,
    ] {
        let raw = line(odd);
        let rendered = render_diagnostic(&input(&[], None, &[raw]));
        assert!(!rendered.contains("correlation="), "{odd}");
    }
    let twelve = line(r#""correlation":123456789012,"#);
    assert!(render_diagnostic(&input(&[], None, &[twelve])).contains("correlation=123456789012"));
}

#[test]
fn a_module_that_is_not_an_identifier_is_masked() {
    let with = |component: &str| {
        let raw = line("").replace("\"api\"", &format!("\"{component}\""));
        render_diagnostic(&input(&[], None, &[raw]))
    };
    assert!(with("/Users/x").contains("WARN <value> message"));
    assert!(with("Api").contains("WARN <value> message"));
    assert!(with("a".repeat(32).as_str()).contains("WARN <value> message"));
    assert!(with("api::session").contains("WARN api::session message"));
    let ok = "a".repeat(31);
    assert!(with(&ok).contains(&format!("WARN {ok} message")));
    let missing = line("").replace(r#""component":"api","#, "");
    assert!(render_diagnostic(&input(&[], None, &[missing])).contains("WARN <value> message"));
}

#[test]
fn a_line_that_is_not_a_journal_line_is_counted_and_never_copied() {
    let lines = [
        "pas du JSON /Users/laurent".to_owned(),
        r#"["ts","level"]"#.to_owned(),
        r#"{"level":"WARN","message":"sans date"}"#.to_owned(),
        r#"{"ts":"/Users/laurent","level":"WARN"}"#.to_owned(),
        r#"{"ts":"2026-12-04T10:00:00Z","level":"Mon titre"}"#.to_owned(),
        r#"{"ts":"2026-12-04T10:00:00Z"}"#.to_owned(),
        line(""),
    ];
    let text = render_diagnostic(&input(&[], None, &lines));
    assert!(text.contains("(most recent lines, 1 kept)"));
    assert!(text.contains("  lines-not-recognised: 6\n"));
    assert!(!text.contains("laurent"));
    assert!(!text.contains("Mon titre"));
}

#[test]
fn a_date_must_start_with_a_digit_and_hold_only_date_characters() {
    let with = |ts: &str| {
        let raw = format!(r#"{{"ts":"{ts}","level":"WARN","component":"api"}}"#);
        render_diagnostic(&input(&[], None, &[raw]))
    };
    // Valide : commence par un chiffre, rien que des caractères de date.
    assert!(with("2026-12-04T10:00:00.123Z").contains("(most recent lines, 1 kept)"));
    // Commence par un chiffre mais porte un autre caractère : refusée, jamais copiée.
    let mixed = with("2026-12-04 /Users/laurent");
    assert!(mixed.contains("lines-not-recognised: 1\n"));
    assert!(!mixed.contains("laurent"));
    // Ne commence pas par un chiffre bien que tous ses caractères soient permis.
    assert!(with("T10:00:00Z").contains("lines-not-recognised: 1\n"));
    // Les caractères permis mais plus de 30 : refusée ; 30 exactement : gardée.
    assert!(with(&format!("1{}", "0".repeat(30))).contains("lines-not-recognised: 1\n"));
    assert!(with(&format!("1{}", "0".repeat(29))).contains("(most recent lines, 1 kept)"));
}

#[test]
fn every_reason_is_written_with_its_status() {
    let all: Vec<ComponentHealth> = [HealthReason::NotCheckable]
        .into_iter()
        .map(|reason| ComponentHealth {
            component: crate::health::Component::Preferences,
            reason,
        })
        .collect();
    assert!(
        render_diagnostic(&input(&all, None, &[]))
            .contains("  preferences: unknown (not-checkable)\n")
    );
}

#[test]
fn the_excerpt_size_is_one_hundred_lines() {
    assert_eq!(LOG_EXCERPT_LINES, 100);
}
