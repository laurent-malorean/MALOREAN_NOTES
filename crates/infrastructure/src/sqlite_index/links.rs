//! Les liens entre notes dans l'index (fiche 0159) : pour chaque note, les cibles de ses liens
//! telles qu'écrites, chacune avec la clé de son nom. Les liens entrants d'une note se trouvent par
//! la clé de son nom, sans relire aucune note. L'index ne garde pas ce qu'un lien désigne : cela
//! dépend des titres des autres notes.

use application::StoreError;
use domain::{Modified, NotePath, NoteSummary};
use rusqlite::{Connection, params};

use super::{FORMAT_VERSION, SqliteIndex, note_path};

/// La table des liens : elle suit sa note (supprimée avec elle).
pub(super) const SCHEMA: &str = "
CREATE TABLE links (
    note INTEGER NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
    target TEXT NOT NULL,
    key TEXT NOT NULL
);
CREATE INDEX links_by_key ON links (key);
CREATE INDEX links_by_note ON links (note);
";

/// Vrai si la base a la table des liens.
pub(super) fn exists(connection: &Connection) -> rusqlite::Result<bool> {
    let tables: i64 = connection.query_row(
        "SELECT count(*) FROM sqlite_master WHERE name = 'links'",
        [],
        |row| row.get(0),
    )?;
    Ok(tables == 1)
}

/// Range les liens de la note `id`, de résumé `summary` et de texte `content`.
pub(super) fn keep_links(
    connection: &Connection,
    id: i64,
    summary: &NoteSummary,
    content: &str,
) -> rusqlite::Result<()> {
    let mut insert =
        connection.prepare_cached("INSERT INTO links (note, target, key) VALUES (?1, ?2, ?3)")?;
    for (target, key) in summary.indexed_links(content) {
        insert.execute(params![id, target, key])?;
    }
    Ok(())
}

/// Fait passer une base du format précédent au format du jour : la table des liens est créée et
/// remplie d'après le texte que l'index garde de chaque note (aucun fichier n'est relu), les
/// segments et les vecteurs de sens restent. Tout se fait dans une transaction : une migration
/// interrompue laisse la base au format précédent.
pub(super) fn migrate(connection: &mut Connection) -> rusqlite::Result<()> {
    let transaction = connection.transaction()?;
    transaction.execute_batch(SCHEMA)?;
    {
        let mut notes = transaction.prepare("SELECT id, path, content FROM notes")?;
        let rows = notes.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                note_path(row, 1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        for row in rows {
            let (id, path, content) = row?;
            let summary = NoteSummary::new(path, &content, Modified(0));
            keep_links(&transaction, id, &summary, &content)?;
        }
    }
    transaction.pragma_update(None, "user_version", FORMAT_VERSION)?;
    transaction.commit()
}

impl SqliteIndex {
    /// Les liens dont la clé est `key`, avec la note qui les écrit.
    pub(super) fn read_links(&self, key: &str) -> Result<Vec<(NotePath, String)>, StoreError> {
        self.run(|connection| {
            let mut statement = connection.prepare_cached(
                "SELECT n.path, l.target FROM links AS l JOIN notes AS n ON n.id = l.note \
                 WHERE l.key = ?1",
            )?;
            let rows = statement.query_map([key], |row| Ok((note_path(row, 0)?, row.get(1)?)))?;
            rows.collect()
        })
    }
}
