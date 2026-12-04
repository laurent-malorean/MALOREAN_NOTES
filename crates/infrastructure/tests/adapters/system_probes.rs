//! Les vérifications du vrai Mac (fiche 0169) : la prise des outils, le dossier du journal, ses
//! lignes récentes. Lues à la demande, sans rien écrire.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;

use application::HealthProbes;
use domain::health::{LogFolder, ToolsServer};
use infrastructure::{LogLimits, SocketPlace, SystemProbes, TechnicalLog};
use tempfile::TempDir;

fn attached(dir: &TempDir) -> TechnicalLog {
    let log = TechnicalLog::default();
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    log
}

#[test]
fn the_tools_server_is_closed_until_its_socket_is_said_to_be_open() {
    let probes = SystemProbes::new(TechnicalLog::default());
    assert_eq!(probes.tools_server(), ToolsServer::Closed);
}

#[test]
fn the_tools_server_is_listening_while_its_socket_answers_and_closed_after() {
    let dir = TempDir::new().unwrap();
    let place = SocketPlace::within(dir.path()).unwrap();
    let answered = Arc::new(AtomicUsize::new(0));
    let counting = Arc::clone(&answered);
    let socket = place
        .serve(Arc::new(move |_: &str, _: &str| {
            counting.fetch_add(1, Ordering::SeqCst);
            None
        }))
        .unwrap();
    let probes = SystemProbes::new(TechnicalLog::default());
    probes.tools_socket_opened(socket.path());
    assert_eq!(probes.tools_server(), ToolsServer::Listening);
    assert_eq!(probes.tools_server(), ToolsServer::Listening);
    std::thread::sleep(Duration::from_millis(100));
    assert_eq!(
        answered.load(Ordering::SeqCst),
        0,
        "la vérification n'envoie rien"
    );
    drop(socket);
    assert_eq!(probes.tools_server(), ToolsServer::Closed);
}

#[test]
fn the_socket_path_is_kept_once_for_all() {
    let dir = TempDir::new().unwrap();
    let first = SocketPlace::within(dir.path()).unwrap();
    let first = first.serve(Arc::new(|_: &str, _: &str| None)).unwrap();
    let other = TempDir::new().unwrap();
    let second = SocketPlace::within(other.path()).unwrap();
    let second = second.serve(Arc::new(|_: &str, _: &str| None)).unwrap();
    let probes = SystemProbes::new(TechnicalLog::default());
    probes.tools_socket_opened(first.path());
    probes.tools_socket_opened(second.path());
    drop(first);
    assert_eq!(probes.tools_server(), ToolsServer::Closed);
}

#[test]
fn a_journal_without_a_folder_is_mute() {
    let probes = SystemProbes::new(TechnicalLog::default());
    assert_eq!(probes.technical_log(), LogFolder::Mute);
    assert!(probes.recent_log_lines(10).is_empty());
}

#[test]
fn a_journal_folder_that_exists_and_can_be_written_is_writable() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    assert_eq!(probes.technical_log(), LogFolder::Writable);
}

#[test]
fn a_journal_folder_that_disappeared_or_cannot_be_written_is_unusable() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    let logs = dir.path().join("logs");
    fs::set_permissions(&logs, fs::Permissions::from_mode(0o500)).unwrap();
    assert_eq!(probes.technical_log(), LogFolder::Unusable);
    fs::set_permissions(&logs, fs::Permissions::from_mode(0o700)).unwrap();
    assert_eq!(probes.technical_log(), LogFolder::Writable);
    fs::remove_dir_all(&logs).unwrap();
    assert_eq!(probes.technical_log(), LogFolder::Unusable);
}

#[test]
fn a_journal_path_that_is_a_file_is_unusable() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    let logs = dir.path().join("logs");
    fs::remove_dir_all(&logs).unwrap();
    fs::write(&logs, "pas un dossier").unwrap();
    fs::set_permissions(&logs, fs::Permissions::from_mode(0o700)).unwrap();
    assert_eq!(probes.technical_log(), LogFolder::Unusable);
}

fn write(dir: &TempDir, name: &str, lines: &[&str]) {
    fs::write(dir.path().join("logs").join(name), lines.join("\n") + "\n").unwrap();
}

#[test]
fn the_recent_lines_come_from_the_newest_files_oldest_line_first() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    write(&dir, "malorean-2026-12-01.jsonl", &["a1", "a2"]);
    write(&dir, "malorean-2026-12-02.jsonl", &["b1", "b2", "b3"]);
    write(&dir, "malorean-2026-12-02.2.jsonl", &["c1", "", "c2"]);
    write(&dir, "notes.md", &["intrus"]);
    assert_eq!(
        probes.recent_log_lines(100),
        ["a1", "a2", "b1", "b2", "b3", "c1", "c2"]
    );
    assert_eq!(probes.recent_log_lines(4), ["b2", "b3", "c1", "c2"]);
    assert_eq!(probes.recent_log_lines(2), ["c1", "c2"]);
    assert_eq!(probes.recent_log_lines(1), ["c2"]);
    assert!(probes.recent_log_lines(0).is_empty());
}

#[test]
fn recent_lines_of_a_journal_with_no_file_are_empty_and_nothing_is_written() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    assert!(probes.recent_log_lines(10).is_empty());
    assert_eq!(fs::read_dir(dir.path().join("logs")).unwrap().count(), 0);
}

#[test]
fn a_file_that_cannot_be_read_is_skipped() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    write(&dir, "malorean-2026-12-01.jsonl", &["vieux"]);
    write(&dir, "malorean-2026-12-02.jsonl", &["récent"]);
    let newest = dir.path().join("logs/malorean-2026-12-02.jsonl");
    fs::set_permissions(&newest, fs::Permissions::from_mode(0o000)).unwrap();
    assert_eq!(probes.recent_log_lines(5), ["vieux"]);
}

#[test]
fn bytes_that_are_not_text_do_not_stop_the_reading() {
    let dir = TempDir::new().unwrap();
    let probes = SystemProbes::new(attached(&dir));
    fs::write(
        dir.path().join("logs/malorean-2026-12-01.jsonl"),
        b"bon\n\xff\xfe\nfin\n",
    )
    .unwrap();
    let lines = probes.recent_log_lines(5);
    assert_eq!(lines.len(), 3);
    assert_eq!(lines[0], "bon");
    assert_eq!(lines[2], "fin");
}
