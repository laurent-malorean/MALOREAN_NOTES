//! La sorte de chaque segment dans l'index (`doc/specs/annotations.md`, recherche par le sens) : la
//! colonne `annotation` de la table `segments`, 1 pour un segment d'annotation, 0 pour un segment
//! de texte, valeur de chaque segment gardé avant elle (sa clé et son vecteur restent valables).

use rusqlite::Connection;

use super::FORMAT_VERSION;

/// Vrai si la table des segments a la colonne de la sorte.
pub(super) fn exists(connection: &Connection) -> rusqlite::Result<bool> {
    let columns: i64 = connection.query_row(
        "SELECT count(*) FROM pragma_table_info('segments') WHERE name = 'annotation'",
        [],
        |row| row.get(0),
    )?;
    Ok(columns == 1)
}

/// Fait passer une base du format précédent (avec les liens, sans la sorte des segments) au format
/// du jour : la colonne s'ajoute, chaque segment gardé est un segment de texte ; aucun segment ni
/// vecteur n'est perdu ni recalculé. Tout se fait dans une transaction : une migration interrompue
/// laisse la base au format précédent.
pub(super) fn migrate(connection: &mut Connection) -> rusqlite::Result<()> {
    let transaction = connection.transaction()?;
    transaction
        .execute_batch("ALTER TABLE segments ADD COLUMN annotation INTEGER NOT NULL DEFAULT 0")?;
    transaction.pragma_update(None, "user_version", FORMAT_VERSION)?;
    transaction.commit()
}
