//! Les bornes du journal technique à la valeur exacte (fiche 0153) : 2 Mio par fichier, 20 Mio au
//! total, 14 jours ; un fichier se remplit jusqu'à sa limite pile, et l'élagage s'arrête à la
//! limite pile.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;

use infrastructure::{FILE_BYTES, FOLDER_BYTES, KEPT_DAYS, LogLimits};
use tempfile::TempDir;

use crate::technical_log::{Moving, NOON, journal, lines_of, names, put, recording};

const MEBIBYTE: u64 = 1024 * 1024;
const DAY: &str = "malorean-2026-12-02";

#[test]
fn the_bounds_are_two_mebibytes_per_file_twenty_in_all_and_fourteen_days() {
    assert_eq!(FILE_BYTES, 2 * MEBIBYTE);
    assert_eq!(FILE_BYTES, 2_097_152);
    assert_eq!(FOLDER_BYTES, 20 * MEBIBYTE);
    assert_eq!(FOLDER_BYTES, 20_971_520);
    assert_eq!(KEPT_DAYS, 14);
    let limits = LogLimits::default();
    assert_eq!(limits.days, KEPT_DAYS);
    assert_eq!(limits.file_bytes, FILE_BYTES);
    assert_eq!(limits.folder_bytes, FOLDER_BYTES);
}

/// La taille en octets d'une ligne du journal de l'essai (toutes sont identiques : même heure,
/// même message), fin de ligne comprise.
fn line_size() -> u64 {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || tracing::warn!("ligne"));
    fs::metadata(dir.path().join("logs").join(format!("{DAY}.jsonl")))
        .unwrap()
        .len()
}

/// Le nombre de lignes de chaque fichier du jour après sept lignes écrites avec `file_bytes`.
fn lines_per_file(file_bytes: u64) -> Vec<usize> {
    let dir = TempDir::new().unwrap();
    let limits = LogLimits {
        file_bytes,
        ..LogLimits::default()
    };
    let log = journal(&dir, &Moving::at(NOON), limits);
    recording(&log, || {
        for _ in 0..7 {
            tracing::warn!("ligne");
        }
    });
    let mut files = names(&dir);
    // Du premier fichier au dernier : `jour.jsonl`, `jour.2.jsonl`, `jour.3.jsonl`…
    files.sort_by_key(|name| {
        name.strip_prefix(DAY)
            .and_then(|rest| rest.strip_suffix(".jsonl"))
            .and_then(|number| number.trim_start_matches('.').parse::<u32>().ok())
            .unwrap_or(1)
    });
    files
        .iter()
        .map(|name| lines_of(&dir, name).len())
        .collect()
}

#[test]
fn a_file_is_filled_up_to_its_limit_and_not_a_line_less() {
    let line = line_size();
    assert_eq!(lines_per_file(3 * line), [3, 3, 1]);
    assert_eq!(lines_per_file(3 * line + line - 1), [3, 3, 1]);
    assert_eq!(lines_per_file(3 * line - 1), [2, 2, 2, 1]);
}

#[test]
fn a_restart_goes_on_in_the_last_file_as_long_as_the_line_fits_exactly() {
    let line = line_size();
    let size = usize::try_from(line).unwrap();
    for (limit, expected) in [
        (2 * line, vec![format!("{DAY}.jsonl")]),
        (
            2 * line - 1,
            vec![format!("{DAY}.2.jsonl"), format!("{DAY}.jsonl")],
        ),
    ] {
        let dir = TempDir::new().unwrap();
        let limits = LogLimits {
            file_bytes: limit,
            ..LogLimits::default()
        };
        fs::create_dir_all(dir.path().join("logs")).unwrap();
        put(&dir, &format!("{DAY}.jsonl"), size);
        let log = journal(&dir, &Moving::at(NOON), limits);
        recording(&log, || tracing::warn!("ligne"));
        assert_eq!(names(&dir), expected, "limite {limit}");
    }
}

/// Un dossier de `count` fichiers de 400 octets, du 25/11 au plus récent, ouvert avec une limite
/// de `folder_bytes` ; rend les fichiers qui restent.
fn kept_of(count: u32, folder_bytes: u64) -> Vec<String> {
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("logs")).unwrap();
    for day in 0..count {
        put(&dir, &format!("malorean-2026-11-{}.jsonl", 25 + day), 400);
    }
    let limits = LogLimits {
        folder_bytes,
        ..LogLimits::default()
    };
    journal(&dir, &Moving::at(NOON), limits);
    names(&dir)
}

#[test]
fn the_folder_is_cleaned_only_above_its_limit() {
    // 1 200 octets pile : rien ne part ; un octet de moins, le plus ancien part.
    assert_eq!(kept_of(3, 1200).len(), 3);
    assert_eq!(
        kept_of(3, 1199),
        ["malorean-2026-11-26.jsonl", "malorean-2026-11-27.jsonl"]
    );
}

#[test]
fn the_oldest_files_go_one_after_the_other_until_the_folder_fits() {
    // 1 600 octets pour 1 000 : deux fichiers partent (800 restent), pas un seul.
    assert_eq!(
        kept_of(4, 1000),
        ["malorean-2026-11-27.jsonl", "malorean-2026-11-28.jsonl"]
    );
}
