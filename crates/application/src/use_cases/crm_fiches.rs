//! Les fiches d'un CRM suivent son fichier (fiche 0091) : mis à la corbeille, restauré ou déplacé,
//! un CRM emporte avec lui le dossier qui porte son nom. Une seule règle pour ces trois gestes (et
//! pour tout geste futur qui change le nom ou la place du CRM) : ce module la porte, les cas
//! d'usage `Trash` et `MoveNote` l'appellent. Un agenda 12 emporte de même son dossier des
//! événements, archives comprises (fiche 0104) : ce sont les mêmes gestes, la même règle.

use domain::crm::{
    CrmFiches, CrmKind, fiche_folder_accepts, fiches_folder, is_in_fiche_folder,
    names_of_folders_in, owner_of_fiche_folder, retargeted,
};
use domain::saving::moved_note;
use domain::{ContentType, FileName, Folder, Modified, NotePath, NoteSummary};

use crate::{AppError, NoteStore, StoreError, TrashContents};

/// La note de ce texte emporte un dossier avec elle : un CRM (ses fiches) ou un agenda 12 (ses
/// événements).
pub(super) fn owns_a_folder(content: &str) -> bool {
    CrmKind::of(content) == Some(CrmKind::Crm) || ContentType::of(content) == ContentType::Agenda12
}

/// Les fiches du CRM (ou les événements de l'agenda 12) de la note `note` ; rien si `note` n'est ni
/// l'un ni l'autre ou n'a pas de dossier de fiches.
///
/// # Errors
///
/// [`AppError::NoteNotFound`] si la note n'existe pas, [`AppError::StorageUnavailable`] si le
/// stockage ne répond pas.
pub(super) fn fiches_of(
    store: &dyn NoteStore,
    note: &NotePath,
) -> Result<Option<CrmFiches>, AppError> {
    let content = store.read_indexed(note)?.content;
    if !owns_a_folder(&content) {
        return Ok(None);
    }
    let Some(folder) = fiches_folder(note) else {
        return Ok(None);
    };
    let Some(notes) = notes_under(store, &folder)? else {
        return Ok(None);
    };
    Ok(CrmFiches::of(note, &notes))
}

/// Les notes de `folder` et de ses sous-dossiers ; rien si le dossier n'existe pas.
fn notes_under(
    store: &dyn NoteStore,
    folder: &Folder,
) -> Result<Option<Vec<NoteSummary>>, AppError> {
    let folders = store.folders()?;
    if !folder.is_among(&folders) {
        return Ok(None);
    }
    let mut notes: Vec<NoteSummary> = Vec::new();
    for inside in folders.iter().filter(|f| f.is_within(folder)) {
        notes.extend(
            store
                .list(inside)?
                .into_iter()
                .map(super::list_notes::summary),
        );
    }
    Ok(Some(notes))
}

/// Refuse de remettre le CRM (ou l'agenda 12) `crm`, de type `owner`, là où son dossier des fiches
/// existe déjà et contient une note qui n'est pas une fiche de ce CRM, sous-dossiers compris : il
/// deviendrait un dossier mélangé, montré et non protégé (fiche 0163). Un dossier qui n'existe pas,
/// vide ou qui ne contient que ses fiches est accepté. Même règle de « fiche » que
/// [`fiche_folder_accepts`] : la fiche d'un autre CRM n'en est pas une.
///
/// # Errors
///
/// [`AppError::FolderAlreadyHoldsNotes`] si le dossier contient une autre note,
/// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
pub(super) fn ensure_fiche_folder_is_free(
    store: &dyn NoteStore,
    crm: &NotePath,
    owner: ContentType,
) -> Result<(), AppError> {
    let Some(folder) = fiches_folder(crm) else {
        return Ok(());
    };
    let Some(notes) = notes_under(store, &folder)? else {
        return Ok(());
    };
    match CrmFiches::of(crm, &notes) {
        Some(fiches) if !fiches.holds_only_fiches() => {
            Err(AppError::FolderAlreadyHoldsNotes(folder, owner))
        }
        _ => Ok(()),
    }
}

/// Le dossier des fiches (ou des événements) qui contient `note`, s'il y en a un : celui du CRM ou
/// de l'agenda 12 dont `note` est une fiche, tant qu'il ne contient que des fiches (même règle que
/// la liste des dossiers, fiche 0147).
///
/// # Errors
///
/// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
pub(super) fn fiche_folder_of(
    store: &dyn NoteStore,
    note: &NotePath,
) -> Result<Option<Folder>, AppError> {
    Ok(fiche_folder_around(store, note.folder(), |_| true)?.map(|(folder, _)| folder))
}

/// Le dossier des fiches (et le type de son CRM ou de son agenda 12) qui est `folder` ou qui le
/// contient, tant qu'il ne contient que des fiches (ou des événements) ; le plus proche d'abord.
/// `wanted` écarte d'avance le type d'un propriétaire : il évite de lister un dossier dont on n'a
/// pas besoin.
fn fiche_folder_around(
    store: &dyn NoteStore,
    folder: &Folder,
    wanted: impl Fn(ContentType) -> bool,
) -> Result<Option<(Folder, ContentType)>, AppError> {
    let mut current = Some(folder.clone());
    while let Some(candidate) = current {
        if let Some((owner, content)) = owner_of(store, &candidate)?
            && owns_a_folder(&content)
            && wanted(ContentType::of(&content))
        {
            let kind = ContentType::of(&content);
            let mut notes = vec![NoteSummary::new(owner, &content, Modified(0))];
            for inside in store.folders()?.iter().filter(|f| f.is_within(&candidate)) {
                notes.extend(
                    store
                        .list(inside)?
                        .into_iter()
                        .map(super::list_notes::summary),
                );
            }
            if is_in_fiche_folder(&candidate, &notes) {
                return Ok(Some((candidate, kind)));
            }
        }
        current = candidate.parent();
    }
    Ok(None)
}

/// La note qui porte le nom du dossier `folder` (à la casse près : `Clients.md` pour `clients/`,
/// fiche 0172) et son texte, si elle existe : un dossier sans cette note n'est le dossier d'aucun
/// CRM. Le chemin rendu est celui qu'elle a sur le disque. Un stockage qui ne la rend pas (disque
/// illisible) est une erreur, jamais une absence : sinon la règle du dossier des fiches cesserait de
/// s'appliquer le temps de la panne.
fn owner_of(
    store: &dyn NoteStore,
    folder: &Folder,
) -> Result<Option<(NotePath, String)>, AppError> {
    let Some(wanted) = owner_of_fiche_folder(folder) else {
        return Ok(None);
    };
    let beside = wanted.folder().spelled_like(&store.folders()?);
    let names = match store.names(&beside) {
        Ok(names) => names,
        Err(StoreError::FolderNotFound(_)) => return Ok(None),
        Err(error) => return Err(error.into()),
    };
    // Deux fichiers peuvent porter ce nom à la casse près (`Clients.md` et `Clients.MD` sur un volume
    // qui distingue la casse) : celui qui possède un dossier l'emporte, le dossier reste protégé
    // (fiche 0174) ; sinon le premier.
    let mut first = None;
    for name in names
        .into_iter()
        .filter(|name| name.same_file_as(wanted.name()))
    {
        let owner = NotePath::new(beside.clone(), name);
        match store.read_indexed(&owner) {
            Ok(read) if owns_a_folder(&read.content) => return Ok(Some((owner, read.content))),
            Ok(read) => {
                first.get_or_insert((owner, read.content));
            }
            Err(StoreError::NotFound(_)) => {}
            Err(error) => return Err(error.into()),
        }
    }
    Ok(first)
}

/// Refuse qu'un contenu de type `entering` arrive dans `folder` quand `folder` est le dossier des
/// fiches d'un CRM (ou des événements d'un agenda 12), ou l'un de ses sous-dossiers, qui n'accepte
/// pas ce type : seules les fiches de son CRM y entrent (fiche 0158). Une seule règle pour toute
/// voie d'entrée d'une note (création, déplacement, restauration, enregistrement) : l'écran, les
/// outils MCP et Claude. Un dossier qui contient déjà une note ordinaire n'est pas un dossier de
/// fiches : il n'est pas touché.
///
/// # Errors
///
/// [`AppError::OnlyFichesInTheirFolder`] si le dossier refuse ce type, [`AppError::StorageUnavailable`]
/// si le stockage ne répond pas.
pub(crate) fn ensure_fiche_folder_accepts(
    store: &dyn NoteStore,
    folder: &Folder,
    entering: ContentType,
) -> Result<(), AppError> {
    // Le type de l'arrivant ne passe pas pour le propriétaire du dossier : seul compte le premier
    // dossier de fiches trouvé qui le refuse.
    let refused = fiche_folder_around(store, folder, |owner| {
        !fiche_folder_accepts(owner, entering)
    })?;
    match refused {
        Some(_) => Err(AppError::OnlyFichesInTheirFolder(folder.clone())),
        None => Ok(()),
    }
}

/// Les noms que le CRM ne peut pas prendre dans `folders`, en plus de ceux des notes : celui d'un
/// dossier qui y est déjà, car son dossier des fiches se confondrait avec lui.
pub(super) fn taken_with_folders(
    mut names: Vec<FileName>,
    folders: &[Folder],
    parent: &Folder,
) -> Vec<FileName> {
    names.extend(names_of_folders_in(folders, parent));
    names
}

/// Le chemin où va le dossier des fiches : celui qui porte le nom que prend le CRM.
fn base_of(crm: &NotePath) -> Result<Folder, AppError> {
    fiches_folder(crm).ok_or_else(|| AppError::NoteNotFound(crm.clone()))
}

/// Crée le dossier `folder` et ceux qui manquent au-dessus.
pub(super) fn ensure_folder(store: &dyn NoteStore, folder: &Folder) -> Result<(), AppError> {
    let existing = store.folders()?;
    let folder = folder.spelled_like(&existing);
    let mut missing = Vec::new();
    let mut current = Some(folder);
    while let Some(next) = current.filter(|f| f.parent().is_some() && !f.is_among(&existing)) {
        current = next.parent();
        missing.push(next);
    }
    for next in missing.iter().rev() {
        store.create_folder(next)?;
    }
    Ok(())
}

/// Déplace les fiches avec le CRM, qui arrive à `to` : le dossier entier s'il ne contient que
/// des fiches, sinon les fiches seules, chacune avec ses pièces jointes.
pub(super) fn move_with(
    store: &dyn NoteStore,
    fiches: &CrmFiches,
    to: &NotePath,
) -> Result<(), AppError> {
    let target = base_of(to)?;
    if fiches.holds_only_fiches() {
        return Ok(store.move_folder(fiches.folder(), &target)?);
    }
    for fiche in fiches.paths() {
        let moved = retargeted(fiche, fiches.folder(), &target);
        ensure_folder(store, moved.folder())?;
        store.move_note(fiche, &moved)?;
    }
    Ok(())
}

/// Met les fiches à la corbeille avec le CRM, qui y arrive à `at` : le dossier entier s'il ne
/// contient que des fiches, sinon les fiches seules. Rend les chemins d'origine des fiches
/// effectivement parties (toutes, ou aucune si le dossier entier est refusé).
pub(super) fn trash_with(
    store: &dyn NoteStore,
    fiches: &CrmFiches,
    at: &NotePath,
) -> Result<Vec<NotePath>, AppError> {
    let target = base_of(at)?;
    if fiches.holds_only_fiches() {
        store.trash_folder(fiches.folder(), &target)?;
        return Ok(fiches.paths().to_vec());
    }
    let mut moved = Vec::new();
    for fiche in fiches.paths() {
        store.trash_note(fiche, &retargeted(fiche, fiches.folder(), &target))?;
        moved.push(fiche.clone());
    }
    Ok(moved)
}

/// Remet les fiches du CRM `at` de la corbeille avec lui, qui revient à `to` : chacune dans le
/// dossier qui porte le nom de `to` (un nom pris reçoit un suffixe libre), puis les dossiers
/// vides que le CRM avait. Ce qui n'est pas une fiche du CRM reste dans la corbeille.
pub(super) fn restore_with(
    store: &dyn NoteStore,
    trashed: &TrashContents,
    (at, to): (&NotePath, &NotePath),
) -> Result<(), AppError> {
    let (from_base, to_base) = (base_of(at)?, base_of(to)?);
    let summaries: Vec<NoteSummary> = trashed
        .notes
        .iter()
        .filter(|n| n.path.folder().is_within(&from_base))
        .cloned()
        .map(super::list_notes::summary)
        .collect();
    let Some(fiches) = CrmFiches::of(at, &summaries) else {
        return Ok(());
    };
    for fiche in fiches.paths() {
        let wanted = retargeted(fiche, &from_base, &to_base);
        let existing = match store.names(wanted.folder()) {
            Ok(names) => names,
            Err(StoreError::FolderNotFound(_)) => Vec::new(),
            Err(error) => return Err(error.into()),
        };
        store.restore_note(fiche, &moved_note(&wanted, wanted.folder(), &existing)?)?;
    }
    restore_empty_folders(store, (&from_base, &to_base))
}

/// Remet les dossiers de la corbeille sous `from_base` que plus aucune note n'habite, du plus
/// profond au moins profond.
fn restore_empty_folders(
    store: &dyn NoteStore,
    (from_base, to_base): (&Folder, &Folder),
) -> Result<(), AppError> {
    let trashed = store.trash()?;
    let mut empty: Vec<Folder> = trashed
        .folders
        .iter()
        .filter(|f| f.is_within(from_base))
        .filter(|f| !trashed.notes.iter().any(|n| n.path.folder().is_within(f)))
        .cloned()
        .collect();
    empty.sort_by_key(|f| std::cmp::Reverse(f.names().len()));
    for folder in empty {
        if folder.is_among(&store.trash()?.folders) {
            store.restore_folder(&folder, &folder.moved(from_base, to_base))?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::owns_a_folder;

    #[test]
    fn a_crm_and_an_agenda_12_own_a_folder_and_nothing_else_does() {
        assert!(owns_a_folder("---\ntype: crm\n---\n# CRM\n"));
        assert!(owns_a_folder("---\ntype: agenda-12\n---\n# Salons\n"));
        assert!(!owns_a_folder("# Une note\n"));
        assert!(!owns_a_folder("---\ntype: crm-action\n---\n# Action\n"));
        assert!(!owns_a_folder(
            "---\ntype: agenda-12-evenement\n---\n# Salon\n"
        ));
    }
}
