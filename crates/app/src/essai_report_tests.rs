//! Preuves de l'écriture du rapport de l'essai (fiches 0054 et 0188) : d'un coup, dans un dossier créé au besoin,
//! jamais à moitié lu, même quand deux écritures se croisent.

use std::fs;
use std::io;

use super::write_report;

#[test]
fn the_report_is_written_whole_in_a_new_folder() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let path = folder.path().join("sous/dossier/rapport.json");
    write_report(&path, "{\"a\":1}")?;
    assert_eq!(fs::read_to_string(&path)?, "{\"a\":1}");
    write_report(&path, "{\"a\":2}")?;
    assert_eq!(fs::read_to_string(&path)?, "{\"a\":2}");
    let names: Vec<_> = fs::read_dir(path.parent().unwrap_or(folder.path()))?
        .filter_map(Result::ok)
        .map(|entry| entry.file_name())
        .collect();
    assert_eq!(names, ["rapport.json"]);
    Ok(())
}

#[test]
fn a_report_is_written_even_when_a_neighbour_bears_its_old_partial_name() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let path = folder.path().join("rapport.json");
    fs::create_dir(folder.path().join("rapport.json.partiel"))?;
    write_report(&path, "{}")?;
    assert_eq!(fs::read_to_string(&path)?, "{}");
    Ok(())
}

#[test]
fn reports_written_at_the_same_time_all_succeed_and_one_stays_whole() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let path = folder.path().join("rapport.json");
    let reports: Vec<String> = (0..8).map(|n| format!("{{\"n\":{n}}}")).collect();
    let written: Vec<io::Result<()>> = std::thread::scope(|scope| {
        let writers: Vec<_> = reports
            .iter()
            .map(|report| scope.spawn(|| (0..25).try_for_each(|_| write_report(&path, report))))
            .collect();
        writers
            .into_iter()
            .map(|writer| {
                writer
                    .join()
                    .unwrap_or_else(|_| Err(io::Error::other("panique")))
            })
            .collect()
    });
    assert!(written.iter().all(Result::is_ok), "{written:?}");
    assert!(reports.contains(&fs::read_to_string(&path)?));
    assert_eq!(fs::read_dir(folder.path())?.count(), 1);
    Ok(())
}

#[test]
fn a_report_that_cannot_be_written_is_an_error() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let blocker = folder.path().join("fichier");
    fs::write(&blocker, "x")?;
    assert!(write_report(&blocker.join("rapport.json"), "{}").is_err());
    Ok(())
}
