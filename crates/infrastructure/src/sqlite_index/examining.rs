//! Ce que dit l'examen du fichier d'un index à l'ouverture (fiche 0170) : utilisable, absent, abîmé
//! (le moteur de base le dit), d'un autre format, ou impossible à examiner pour une autre cause. Seul
//! un dommage prouvé ou un autre format fait refaire l'index ; toute autre cause laisse le fichier
//! tel quel.

use std::path::Path;

use rusqlite::Connection;

use super::{EXPECTED_TABLES, FORMAT_VERSION, MIGRATED_FROM, SETTINGS, is_damage, links};

/// Ce que dit l'examen du fichier d'un index.
pub(super) enum Examined {
    /// La base s'ouvre, se lit et est au format du jour (ou a été migrée depuis le précédent).
    Usable(Connection),
    /// Il n'y a pas de fichier : un index vide se crée.
    Absent,
    /// Le moteur de base dit que le fichier est abîmé ou n'est pas une base : le seul dommage prouvé.
    Damaged,
    /// Une base lisible, mais d'un autre format ou sans toutes ses tables : elle est refaite.
    OtherFormat,
    /// Le fichier n'a pas pu être examiné pour une autre cause que le dommage (base occupée, droits,
    /// erreur d'entrée-sortie) : rien n'est prouvé, il n'est pas touché.
    Unreadable(rusqlite::Error),
}

/// Le moteur de base dit-il le dommage ([`Examined::Damaged`]), ou la cause est-elle autre
/// ([`Examined::Unreadable`]) ?
pub(super) fn classified(error: rusqlite::Error) -> Examined {
    if is_damage(&error) {
        Examined::Damaged
    } else {
        Examined::Unreadable(error)
    }
}

/// Examine `file` : la base s'il s'ouvre, se lit et est au bon format (celle du format précédent
/// est migrée sur place), sinon ce qu'il faut en faire. Le contrôle reste léger (en-tête et
/// schéma) : un contrôle complet relirait toute la base à chaque ouverture.
pub(super) fn examine(file: &Path) -> Examined {
    if !file.exists() {
        return Examined::Absent;
    }
    inspect(file).unwrap_or_else(classified)
}

fn inspect(file: &Path) -> rusqlite::Result<Examined> {
    let mut connection = Connection::open(file)?;
    let version: i32 = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    let tables: i64 = connection.query_row(
        "SELECT count(*) FROM sqlite_master WHERE name IN ('notes', 'note_tags', 'notes_text', \
         'entries', 'entries_text', 'nodes', 'nodes_text', 'segments', 'segment_vectors')",
        [],
        |row| row.get(0),
    )?;
    if tables != EXPECTED_TABLES {
        return Ok(Examined::OtherFormat);
    }
    let has_links = links::exists(&connection)?;
    connection.execute_batch(SETTINGS)?;
    match version {
        FORMAT_VERSION if has_links => {}
        // Un index du format précédent a déjà une table des liens : il n'est jamais fait confiance
        // à un tel index. Sans elle, il est migré sur place, sans rien perdre.
        MIGRATED_FROM if !has_links => links::migrate(&mut connection)?,
        _ => return Ok(Examined::OtherFormat),
    }
    Ok(Examined::Usable(connection))
}
