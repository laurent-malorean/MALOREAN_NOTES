//! Un titre est unique dans son dossier (fiche 0117) : ce que les cas d'usage qui créent,
//! renomment, déplacent ou restaurent un contenu savent des titres déjà pris dans le dossier
//! d'arrivée. La règle (comparaison, numéro) est dans `domain::unique_title`.

use domain::crm::{fiches_folder, names_of_folders_in};
use domain::unique_title::{Arrival, TakenTitles, arrival, arrival_by_name};
use domain::{ContentType, FileName, Folder, NotePath};

use super::crm_fiches::owns_a_folder;
use crate::{AppError, NoteStore};

/// Les titres pris dans `folder` : ceux de ses notes et les noms de leurs fichiers ; si le contenu
/// qui arrive emporte un dossier (un CRM, un agenda 12), les noms de ses sous-dossiers aussi, car
/// son dossier des fiches se confondrait avec l'un d'eux. `except` est la note qui se renomme : ni
/// son titre, ni son dossier des fiches ne comptent.
///
/// # Errors
///
/// [`AppError::FolderNotFound`] si le dossier n'existe pas, [`AppError::StorageUnavailable`] si le
/// stockage ne répond pas.
pub(super) fn taken_in(
    store: &dyn NoteStore,
    folder: &Folder,
    owns_a_folder: bool,
    except: Option<&NotePath>,
) -> Result<TakenTitles, AppError> {
    let mut taken = TakenTitles::default();
    for note in store.list(folder)? {
        if Some(&note.path) != except {
            taken.add_note(&note.content, note.path.name());
        }
    }
    if owns_a_folder {
        let own = except.and_then(fiches_folder);
        let folders: Vec<Folder> = store
            .folders()?
            .into_iter()
            .filter(|candidate| {
                !own.as_ref()
                    .is_some_and(|own| candidate.same_folder_as(own))
            })
            .collect();
        for name in names_of_folders_in(&folders, folder) {
            taken.add_name(&name);
        }
    }
    Ok(taken)
}

/// Ce que devient `content`, de nom `name`, qui arrive dans `folder` (création, déplacement,
/// restauration) : son titre numéroté s'il est pris, pour un contenu dont le titre est unique ;
/// pour une fiche de CRM ou un événement d'un agenda 12, seul le nom reçoit un suffixe libre.
/// `beside_folders` : un CRM ou un agenda 12 prend aussi pour pris le nom d'un sous-dossier (à
/// la création et au déplacement ; pas à la restauration, qui fusionne dans le dossier de ce nom).
///
/// # Errors
///
/// [`AppError::FolderNotFound`] si le dossier n'existe pas, [`AppError::StorageUnavailable`] si le
/// stockage ne répond pas.
pub(super) fn arrive(
    store: &dyn NoteStore,
    folder: &Folder,
    content: &str,
    name: &FileName,
    beside_folders: bool,
) -> Result<Arrival, AppError> {
    if ContentType::of_file(name, content).has_unique_title() {
        let taken = taken_in(
            store,
            folder,
            beside_folders && owns_a_folder(content),
            None,
        )?;
        return Ok(arrival(content, name, &taken)?);
    }
    let mut taken = TakenTitles::default();
    for existing in store.names(folder)? {
        taken.add_name(&existing);
    }
    Ok(arrival_by_name(content, name, &taken)?)
}
