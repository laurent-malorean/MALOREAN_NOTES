//! Le dossier des fiches d'un CRM n'est pas montré dans la liste des dossiers (fiche 0089) : les
//! fiches se gèrent depuis l'écran du CRM, pas à la main. Les dossiers existent toujours sur le
//! disque ; seule la liste les laisse de côté. Il en va de même du dossier des événements d'un
//! agenda 12 (fiche 0104).

use crate::{ContentType, FileName, Folder, FolderName, NotePath, NoteSummary};

use super::CrmKind;

/// Les dossiers à montrer : `folders` sans les dossiers des fiches d'un CRM ni ce qu'ils
/// contiennent. Un dossier est un dossier de fiches quand il porte le nom du fichier d'un CRM
/// (`clients/` pour `clients.md`, dans le même dossier parent) et que toutes les notes qu'il
/// contient, sous-dossiers compris, sont des fiches du CRM. Une note ordinaire (ou un autre CRM)
/// rangée dedans le laisse visible : rien n'est caché qui contienne autre chose que des fiches.
/// Le dossier des événements d'un agenda 12 se cache de même (`salons/` pour `salons.md`, ses
/// archives comprises) tant qu'il ne contient que des événements.
/// `notes` : toutes les notes de l'espace de travail.
#[must_use]
pub fn without_fiche_folders(folders: Vec<Folder>, notes: &[NoteSummary]) -> Vec<Folder> {
    let hidden: Vec<Folder> = folders
        .iter()
        .filter(|folder| is_fiche_folder(folder, notes))
        .cloned()
        .collect();
    folders
        .into_iter()
        .filter(|folder| !hidden.iter().any(|hidden| folder.is_within(hidden)))
        .collect()
}

/// Vrai si `folder` est un dossier de fiches (ou d'événements) caché par [`without_fiche_folders`],
/// ou un de ses sous-dossiers : un dossier que les gestes sur les dossiers (renommer, déplacer,
/// mettre à la corbeille) ne touchent pas, car il suit son CRM (fiche 0147).
/// `notes` : toutes les notes de l'espace de travail.
#[must_use]
pub fn is_in_fiche_folder(folder: &Folder, notes: &[NoteSummary]) -> bool {
    let mut current = Some(folder.clone());
    while let Some(candidate) = current {
        if is_fiche_folder(&candidate, notes) {
            return true;
        }
        current = candidate.parent();
    }
    false
}

/// Vrai si `folder` porte le nom du fichier d'un CRM ou d'un agenda 12 et ne contient que ses
/// fiches ou ses événements.
fn is_fiche_folder(folder: &Folder, notes: &[NoteSummary]) -> bool {
    let Some(owner) = owner_of_fiche_folder(folder) else {
        return false;
    };
    // Deux fichiers peuvent porter ce nom (`Clients.md` et `Clients.MD` sur un volume qui distingue
    // la casse) : un seul qui possède un dossier suffit, le dossier reste protégé (fiche 0174).
    notes
        .iter()
        .filter(|note| note.path().same_note_as(&owner))
        .map(NoteSummary::content_type)
        .filter(|kind| matches!(kind, ContentType::Crm | ContentType::Agenda12))
        .any(|kind| {
            notes
                .iter()
                .filter(|note| note.path().folder().is_within(folder))
                .all(|note| fiche_folder_accepts(kind, note.content_type()))
        })
}

/// Vrai si le dossier des fiches d'un contenu de type `owner` (un CRM ou un agenda 12) peut
/// recevoir un contenu de type `entering` : une fiche pour un CRM, un événement pour un agenda 12,
/// rien d'autre. Une note ordinaire (ou un autre CRM) n'y entre pas : elle le rendrait visible et
/// sans protection (fiche 0158). Faux pour un `owner` qui n'a pas de dossier de fiches.
#[must_use]
pub fn fiche_folder_accepts(owner: ContentType, entering: ContentType) -> bool {
    match owner {
        ContentType::Crm => entering.crm_kind().is_some_and(|kind| kind != CrmKind::Crm),
        ContentType::Agenda12 => entering == ContentType::Agenda12Event,
        _ => false,
    }
}

/// Le nom du fichier Markdown du CRM (ou de l'agenda 12) dont un dossier de ce nom serait le dossier
/// des fiches : `clients.md` pour `clients`. La seule correspondance entre un dossier et son
/// fichier : le dossier des fiches, l'agenda 12 et le conteneur d'une fiche l'emploient, jamais
/// recopiée (fiche 0174). Le nom est écrit avec `.md` ; un fichier posé à la main sous `.MD` ou
/// `.Md` est le même fichier par [`FileName::same_file_as`], c'est ce que comparent tous les appelants.
#[must_use]
pub fn owner_name_of_folder_named(name: &FolderName) -> Option<FileName> {
    FileName::markdown_named(name.as_str()).ok()
}

/// Le chemin du fichier du CRM (ou de l'agenda 12) dont `folder` serait le dossier des fiches :
/// `clients.md` à côté de `clients/`. Aucun pour la racine.
#[must_use]
pub fn owner_of_fiche_folder(folder: &Folder) -> Option<NotePath> {
    let name = owner_name_of_folder_named(folder.name()?)?;
    Some(NotePath::new(folder.parent()?, name))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Modified;

    const EVENT: &str = "agenda-12-evenement";

    fn note(path: &str, kind: &str) -> NoteSummary {
        let content = format!("---\ntype: {kind}\n---\n# Titre\n");
        NoteSummary::new(NotePath::parse(path).unwrap(), &content, Modified(1))
    }

    fn plain(path: &str) -> NoteSummary {
        NoteSummary::new(NotePath::parse(path).unwrap(), "# Titre\n", Modified(1))
    }

    fn folders(paths: &[&str]) -> Vec<Folder> {
        paths.iter().map(|p| Folder::parse(p).unwrap()).collect()
    }

    fn shown(paths: &[&str], notes: &[NoteSummary]) -> Vec<String> {
        without_fiche_folders(folders(paths), notes)
            .iter()
            .map(Folder::to_path)
            .collect()
    }

    const ALL: [&str; 5] = [
        "toto",
        "toto/crm1",
        "toto/crm1/actions",
        "toto/crm1/personnes",
        "toto/autre",
    ];

    fn crm_with_fiches() -> Vec<NoteSummary> {
        vec![
            note("toto/crm1.md", "crm"),
            note("toto/crm1/actions/a.md", "crm-action"),
            note("toto/crm1/personnes/p.md", "crm-personne"),
            plain("toto/autre/x.md"),
        ]
    }

    #[test]
    fn the_folder_of_the_fiches_of_a_crm_and_its_subfolders_are_not_shown() {
        assert_eq!(shown(&ALL, &crm_with_fiches()), ["toto", "toto/autre"]);
    }

    #[test]
    fn each_kind_of_fiche_may_fill_the_folder() {
        for kind in ["crm-entreprise", "crm-personne", "crm-action", "crm-projet"] {
            let notes = [note("c.md", "crm"), note("c/entreprises/f.md", kind)];
            assert_eq!(shown(&["c", "c/entreprises"], &notes), Vec::<String>::new());
        }
    }

    #[test]
    fn an_ordinary_note_in_the_folder_keeps_it_and_its_subfolders_shown() {
        let mut notes = crm_with_fiches();
        notes.push(plain("toto/crm1/ma-note.md"));
        assert_eq!(shown(&ALL, &notes), ALL);
    }

    #[test]
    fn an_ordinary_note_deep_in_the_folder_keeps_it_shown() {
        let mut notes = crm_with_fiches();
        notes.push(plain("toto/crm1/actions/ma-note.md"));
        assert_eq!(shown(&ALL, &notes), ALL);
    }

    #[test]
    fn another_crm_in_the_folder_keeps_it_shown() {
        let mut notes = crm_with_fiches();
        notes.push(note("toto/crm1/sous-crm.md", "crm"));
        assert_eq!(shown(&ALL, &notes), ALL);
    }

    #[test]
    fn a_folder_named_like_a_note_that_is_not_a_crm_stays_shown() {
        let notes = [
            plain("toto/crm1.md"),
            note("toto/crm1/actions/a.md", "crm-action"),
        ];
        assert_eq!(
            shown(&["toto", "toto/crm1", "toto/crm1/actions"], &notes),
            ["toto", "toto/crm1", "toto/crm1/actions"]
        );
    }

    #[test]
    fn a_folder_named_like_a_crm_of_another_folder_stays_shown() {
        let notes = [
            note("crm1.md", "crm"),
            note("toto/crm1/actions/a.md", "crm-action"),
        ];
        assert_eq!(
            shown(&["toto", "toto/crm1", "toto/crm1/actions"], &notes),
            ["toto", "toto/crm1", "toto/crm1/actions"]
        );
    }

    #[test]
    fn a_folder_of_a_crm_without_any_fiche_is_not_shown() {
        let notes = [note("toto/crm1.md", "crm")];
        assert_eq!(shown(&["toto", "toto/crm1"], &notes), ["toto"]);
    }

    #[test]
    fn the_subfolders_of_the_fiches_folder_alone_are_not_taken_for_one() {
        let notes = [
            note("toto/crm1.md", "crm"),
            note("toto/crm1/actions/a.md", "crm-action"),
            plain("toto/crm1/ma-note.md"),
        ];
        assert_eq!(shown(&["toto/crm1/actions"], &notes), ["toto/crm1/actions"]);
    }

    #[test]
    fn a_crm_at_the_root_hides_its_folder() {
        let notes = [note("c.md", "crm"), note("c/actions/a.md", "crm-action")];
        assert_eq!(shown(&["c", "c/actions"], &notes), Vec::<String>::new());
    }

    #[test]
    fn two_crms_hide_each_their_folder() {
        let notes = [
            note("a.md", "crm"),
            note("a/actions/x.md", "crm-action"),
            note("b.md", "crm"),
            note("b/projets/y.md", "crm-projet"),
            plain("c/z.md"),
        ];
        assert_eq!(
            shown(&["a", "a/actions", "b", "b/projets", "c"], &notes),
            ["c"]
        );
    }

    #[test]
    fn the_folder_of_the_events_of_an_agenda_12_and_its_archives_are_not_shown() {
        let notes = [
            note("pro/salons.md", "agenda-12"),
            note("pro/salons/a.md", EVENT),
            note("pro/salons/archives/b.md", EVENT),
            plain("pro/autre/x.md"),
        ];
        assert_eq!(
            shown(
                &["pro", "pro/salons", "pro/salons/archives", "pro/autre"],
                &notes
            ),
            ["pro", "pro/autre"]
        );
    }

    #[test]
    fn an_ordinary_note_in_the_folder_of_the_events_keeps_it_shown() {
        let notes = [
            note("salons.md", "agenda-12"),
            note("salons/a.md", EVENT),
            plain("salons/ma-note.md"),
        ];
        assert_eq!(shown(&["salons"], &notes), ["salons"]);
    }

    #[test]
    fn an_agenda_12_without_event_hides_nothing_it_has_no_folder_and_a_folder_of_a_note_stays() {
        let notes = [note("salons.md", "agenda-12")];
        assert_eq!(shown(&["salons"], &notes), Vec::<String>::new());
        let ordinary = [plain("salons.md"), note("salons/a.md", EVENT)];
        assert_eq!(shown(&["salons"], &ordinary), ["salons"]);
    }

    #[test]
    fn a_crm_fiche_in_the_folder_of_an_agenda_or_an_event_in_that_of_a_crm_keeps_it_shown() {
        let agenda = [
            note("salons.md", "agenda-12"),
            note("salons/actions/a.md", "crm-action"),
        ];
        assert_eq!(
            shown(&["salons", "salons/actions"], &agenda),
            ["salons", "salons/actions"]
        );
        let crm = [note("c.md", "crm"), note("c/a.md", EVENT)];
        assert_eq!(shown(&["c"], &crm), ["c"]);
    }

    fn inside(path: &str, notes: &[NoteSummary]) -> bool {
        is_in_fiche_folder(&Folder::parse(path).unwrap(), notes)
    }

    #[test]
    fn the_fiches_folder_and_its_subfolders_are_in_a_fiche_folder() {
        let notes = crm_with_fiches();
        assert!(inside("toto/crm1", &notes));
        assert!(inside("toto/crm1/actions", &notes));
    }

    #[test]
    fn an_ordinary_folder_the_parent_of_a_fiches_folder_and_the_root_are_not() {
        let notes = crm_with_fiches();
        assert!(!inside("toto", &notes));
        assert!(!inside("toto/autre", &notes));
        assert!(!inside("", &notes));
    }

    #[test]
    fn a_folder_that_shows_in_the_list_is_not_in_a_fiche_folder() {
        let mut notes = crm_with_fiches();
        notes.push(plain("toto/crm1/ma-note.md"));
        assert!(!inside("toto/crm1", &notes));
        assert!(!inside("toto/crm1/actions", &notes));
    }

    #[test]
    fn the_events_folder_of_an_agenda_12_is_in_a_fiche_folder() {
        let notes = [
            note("salons.md", "agenda-12"),
            note("salons/archives/b.md", EVENT),
        ];
        assert!(inside("salons", &notes));
        assert!(inside("salons/archives", &notes));
    }

    #[test]
    fn the_folder_of_a_crm_takes_its_fiches_and_nothing_else() {
        for kind in [
            ContentType::CrmCompany,
            ContentType::CrmPerson,
            ContentType::CrmAction,
            ContentType::CrmProject,
        ] {
            assert!(fiche_folder_accepts(ContentType::Crm, kind), "{kind:?}");
        }
        for kind in [
            ContentType::Note,
            ContentType::Crm,
            ContentType::Agenda12,
            ContentType::Agenda12Event,
            ContentType::Canvas,
            ContentType::MindMap,
            ContentType::ResearchNotebook,
            ContentType::Reporting,
        ] {
            assert!(!fiche_folder_accepts(ContentType::Crm, kind), "{kind:?}");
        }
    }

    #[test]
    fn the_folder_of_an_agenda_12_takes_its_events_and_nothing_else() {
        assert!(fiche_folder_accepts(
            ContentType::Agenda12,
            ContentType::Agenda12Event
        ));
        for kind in [
            ContentType::Note,
            ContentType::Agenda12,
            ContentType::Crm,
            ContentType::CrmAction,
            ContentType::Canvas,
        ] {
            assert!(
                !fiche_folder_accepts(ContentType::Agenda12, kind),
                "{kind:?}"
            );
        }
    }

    #[test]
    fn a_note_that_owns_no_folder_takes_nothing() {
        assert!(!fiche_folder_accepts(
            ContentType::Note,
            ContentType::CrmAction
        ));
        assert!(!fiche_folder_accepts(
            ContentType::CrmAction,
            ContentType::CrmAction
        ));
    }

    #[test]
    fn the_owner_of_a_folder_is_the_file_of_the_same_name_beside_it() {
        assert_eq!(
            owner_of_fiche_folder(&Folder::parse("toto/crm1").unwrap()),
            Some(NotePath::parse("toto/crm1.md").unwrap())
        );
        assert_eq!(
            owner_of_fiche_folder(&Folder::parse("crm1").unwrap()),
            Some(NotePath::parse("crm1.md").unwrap())
        );
        assert_eq!(owner_of_fiche_folder(&Folder::root()), None);
    }

    #[test]
    fn the_protection_of_a_fiches_folder_holds_whatever_the_spelling_of_its_path() {
        let notes = [
            note("clients.md", "crm"),
            note("clients/personnes/p.md", "crm-personne"),
        ];
        for path in ["Clients", "clients/Personnes", "CLIENTS/PERSONNES"] {
            assert!(inside(path, &notes), "{path}");
        }
        let shown = without_fiche_folders(
            ["Clients", "Clients/Personnes"]
                .map(|f| Folder::parse(f).unwrap())
                .to_vec(),
            &notes,
        );
        assert!(shown.is_empty());
    }

    #[test]
    fn a_crm_file_under_another_spelling_still_owns_the_folder() {
        let notes = [
            note("Clients.md", "crm"),
            note("clients/actions/a.md", "crm-action"),
        ];
        assert!(inside("clients", &notes));
        assert!(inside("CLIENTS/actions", &notes));
        assert!(!inside("autre", &notes));
    }

    #[test]
    fn a_crm_file_with_any_case_of_the_extension_owns_the_folder() {
        for file in ["Clients.md", "Clients.MD", "Clients.Md", "Clients.mD"] {
            let notes = [
                note(file, "crm"),
                note("Clients/personnes/p.md", "crm-personne"),
            ];
            assert!(inside("Clients", &notes), "{file}");
            assert!(inside("Clients/personnes", &notes), "{file}");
            let shown = without_fiche_folders(
                ["Clients", "Clients/personnes"]
                    .map(|f| Folder::parse(f).unwrap())
                    .to_vec(),
                &notes,
            );
            assert!(shown.is_empty(), "{file}");
        }
    }

    #[test]
    fn an_agenda_12_file_with_capitals_in_its_extension_owns_the_folder() {
        let notes = [
            note("Salons.MD", "agenda-12"),
            note("Salons/x.md", EVENT),
            note("Salons/archives/y.md", EVENT),
        ];
        assert!(inside("Salons", &notes));
        assert!(inside("Salons/archives", &notes));
    }

    #[test]
    fn two_files_that_could_own_the_folder_protect_it_whatever_their_order() {
        // Deux fichiers distincts (volume qui distingue la casse), l'un CRM, l'autre note ordinaire.
        let crm = note("Clients.MD", "crm");
        let plain_one = plain("Clients.md");
        let fiche = note("Clients/actions/a.md", "crm-action");
        for notes in [
            [crm.clone(), plain_one.clone(), fiche.clone()],
            [plain_one, crm, fiche],
        ] {
            assert!(inside("Clients", &notes));
            assert!(inside("Clients/actions", &notes));
        }
    }

    #[test]
    fn a_folder_beside_a_plain_note_of_the_same_name_is_not_protected() {
        let notes = [
            plain("Clients.MD"),
            note("Clients/actions/a.md", "crm-action"),
        ];
        assert!(!inside("Clients", &notes));
    }
}
