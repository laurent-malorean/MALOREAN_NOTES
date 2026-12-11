//! Décider ce que devient une note qu'on enregistre ou qu'on crée : son nom et son contenu.

use crate::attachments::relink;
use crate::crm::CrmKind;
use crate::journal::keeps_date_name;
use crate::{ContentType, FileName, Folder, NoFreeNumber, NotePath, Title};

/// Ce que devient une note enregistrée : le nom de fichier qu'elle doit porter
/// et le contenu à écrire (liens vers ses pièces jointes déjà mis à jour).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SavePlan {
    file_name: FileName,
    content: String,
}

impl SavePlan {
    /// Le nom de fichier que la note doit porter après l'enregistrement.
    #[must_use]
    pub fn file_name(&self) -> &FileName {
        &self.file_name
    }

    /// Le contenu à écrire.
    #[must_use]
    pub fn content(&self) -> &str {
        &self.content
    }
}

/// Le nom et le contenu d'une note enregistrée sous `current`.
///
/// Le nom suit le titre, sauf pour une note du jour dont le titre est encore sa date, qui garde
/// son nom daté (voir [`crate::journal`]), et pour une fiche de CRM, un événement d'un agenda 12 ou un
/// reporting de la semaine, dont le nom de fichier ne change jamais après la création (fiche 0104,
/// `doc/format/reporting.md`, `doc/format/crm.md`). S'il est pris par une autre note de `existing`, il reçoit
/// le premier suffixe `-2`, `-3`… libre. La note elle-même ne compte pas comme une autre.
///
/// # Errors
///
/// [`NoFreeNumber`] : les numéros de 2 à [`crate::free_number::LAST_NUMBER`] sont tous pris.
pub fn plan_save(
    current: &FileName,
    content: &str,
    existing: &[FileName],
) -> Result<SavePlan, NoFreeNumber> {
    // Sans titre `#`, le fichier garde son nom : une note importée n'est pas renommée.
    let wanted = match Title::of(content) {
        Some(title) if !keeps_date_name(current, content) && !keeps_created_name(content) => {
            FileName::from_title(Some(&title))
        }
        _ => current.clone(),
    };
    // Une note qui ne change que la casse de son propre nom (`Courses.md` → `courses.md`) ne se
    // heurte pas à elle-même ; tout autre fichier de même nom, casse ignorée, est pris.
    let others: Vec<FileName> = existing.iter().filter(|n| *n != current).cloned().collect();
    let file_name =
        wanted.deduplicated(|candidate| candidate != current && candidate.is_among(&others))?;
    let content = if &file_name == current {
        content.to_owned()
    } else {
        relink(content, current, &file_name)
    };
    Ok(SavePlan { file_name, content })
}

/// La note est une fiche de CRM, un événement d'un agenda 12 ou un reporting de la semaine : son nom
/// de fichier est celui de sa création, un titre changé ne le renomme pas (les autres fiches désignent
/// une fiche par son nom de fichier ; le numéro d'un reporting dit sa semaine). Le CRM lui-même suit
/// son titre : seul son renommage emmène le dossier de ses fiches.
fn keeps_created_name(content: &str) -> bool {
    let kind = ContentType::of(content);
    matches!(
        kind,
        ContentType::Agenda12Event
            | ContentType::Reporting
            | ContentType::In
            | ContentType::Out
            | ContentType::InboxItem
    ) || kind.crm_kind().is_some_and(|crm| crm != CrmKind::Crm)
}

/// Le chemin d'une note déplacée dans `into`, où se trouvent déjà les notes `existing` :
/// elle garde son nom, ou reçoit le premier suffixe `-2`, `-3`… libre.
///
/// # Errors
///
/// [`NoFreeNumber`] : les numéros de 2 à [`crate::free_number::LAST_NUMBER`] sont tous pris.
pub fn moved_note(
    note: &NotePath,
    into: &Folder,
    existing: &[FileName],
) -> Result<NotePath, NoFreeNumber> {
    let name = note
        .name()
        .clone()
        .deduplicated(|candidate| candidate.is_among(existing))?;
    Ok(NotePath::new(into.clone(), name))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(text: &str) -> FileName {
        FileName::parse(text).unwrap()
    }

    #[test]
    fn a_note_whose_title_matches_its_name_keeps_it() {
        let plan = plan_save(
            &name("courses.md"),
            "# Courses\n- pain",
            &[name("courses.md")],
        )
        .unwrap();
        assert_eq!(plan.file_name(), &name("courses.md"));
        assert_eq!(plan.content(), "# Courses\n- pain");
    }

    #[test]
    fn a_name_taken_by_another_note_differing_only_by_case_gets_a_numbered_suffix() {
        let existing = [name("brouillon.md"), name("Courses.md")];
        let plan = plan_save(&name("brouillon.md"), "# Courses", &existing).unwrap();
        assert_eq!(plan.file_name(), &name("courses-2.md"));
    }

    #[test]
    fn a_note_changing_only_the_case_of_its_own_name_is_not_a_collision() {
        let existing = [name("Courses.md")];
        let plan = plan_save(&name("Courses.md"), "# Courses", &existing).unwrap();
        assert_eq!(plan.file_name(), &name("courses.md"));
    }

    #[test]
    fn a_new_title_gives_a_new_kebab_case_name() {
        let plan = plan_save(
            &name("ancien-nom.md"),
            "# Mon idée",
            &[name("ancien-nom.md")],
        )
        .unwrap();
        assert_eq!(plan.file_name(), &name("mon-idee.md"));
    }

    #[test]
    fn a_name_taken_by_another_note_gets_a_numbered_suffix() {
        let existing = [name("idee.md"), name("brouillon.md")];
        let plan = plan_save(&name("brouillon.md"), "# Idée", &existing).unwrap();
        assert_eq!(plan.file_name(), &name("idee-2.md"));
    }

    #[test]
    fn a_note_already_holding_its_numbered_name_keeps_it() {
        let existing = [name("idee.md"), name("idee-2.md")];
        let plan = plan_save(&name("idee-2.md"), "# Idée\nsuite", &existing).unwrap();
        assert_eq!(plan.file_name(), &name("idee-2.md"));
    }

    #[test]
    fn attachment_links_follow_the_new_name() {
        let plan = plan_save(
            &name("voyage.md"),
            "# Lisbonne\n![vue](voyage.assets/vue.png)",
            &[],
        )
        .unwrap();
        assert_eq!(
            plan.content(),
            "# Lisbonne\n![vue](lisbonne.assets/vue.png)"
        );
    }

    #[test]
    fn an_event_of_an_agenda_12_keeps_its_name_whatever_its_title() {
        let content = "---\ntype: agenda-12-evenement\nmois: 2\n---\n# Autre titre\n";
        let plan = plan_save(&name("salon.md"), content, &[name("salon.md")]).unwrap();
        assert_eq!(plan.file_name(), &name("salon.md"));
        assert_eq!(plan.content(), content);
    }

    #[test]
    fn a_fiche_of_a_crm_keeps_its_name_whatever_its_title() {
        // Les autres fiches la désignent par son nom de fichier : le titre change, jamais le nom.
        for kind in ["crm-entreprise", "crm-personne", "crm-action", "crm-projet"] {
            let content = format!("---\ntype: {kind}\n---\n# Autre titre\n");
            let current = name("20261116-ancien.md");
            let plan = plan_save(&current, &content, std::slice::from_ref(&current)).unwrap();
            assert_eq!(plan.file_name(), &current, "{kind}");
            assert_eq!(plan.content(), content, "{kind}");
        }
        // Le CRM lui-même suit son titre (le renommage de l'écran déplace d'abord ses fiches).
        let crm = plan_save(&name("clients.md"), "---\ntype: crm\n---\n# Ventes\n", &[]).unwrap();
        assert_eq!(crm.file_name(), &name("ventes.md"));
    }

    #[test]
    fn a_reporting_keeps_the_name_of_its_week_whatever_its_title() {
        let content =
            "---\ntype: reporting\n---\n# Semaine 49 : à ma façon\n## Lundi 30 novembre\n";
        let current = name("49-30Nov-06Dec.md");
        let plan = plan_save(&current, content, std::slice::from_ref(&current)).unwrap();
        assert_eq!(plan.file_name(), &current);
        assert_eq!(plan.content(), content);
        // Un titre sans en-tête de reporting suit la règle des notes.
        let note = plan_save(&current, "# Semaine 49 : à ma façon\n", &[]).unwrap();
        assert_eq!(note.file_name(), &name("semaine-49-a-ma-facon.md"));
    }

    #[test]
    fn an_inbox_item_keeps_the_name_of_its_moment_whatever_its_title() {
        let content = "---\ntype: inbox\nsorte: texte\najout: 2026-12-10 18h30\n---\n# Un titre\n";
        let current = name("2026-12-10-1830.md");
        let plan = plan_save(&current, content, std::slice::from_ref(&current)).unwrap();
        assert_eq!(plan.file_name(), &current);
    }

    #[test]
    fn a_note_without_title_keeps_its_name() {
        let plan = plan_save(&name("courses.md"), "plus de titre", &[name("courses.md")]).unwrap();
        assert_eq!(plan.file_name(), &name("courses.md"));
        let imported = plan_save(&name("Habitus (de classe).md"), "## Idée", &[]).unwrap();
        assert_eq!(imported.file_name(), &name("Habitus (de classe).md"));
    }

    fn path(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn folder(text: &str) -> Folder {
        Folder::parse(text).unwrap()
    }

    #[test]
    fn a_moved_note_keeps_its_name_in_its_new_folder() {
        let moved = moved_note(&path("courses.md"), &folder("Perso"), &[name("idee.md")]).unwrap();
        assert_eq!(moved, path("Perso/courses.md"));
    }

    #[test]
    fn a_moved_note_whose_name_is_taken_gets_a_numbered_suffix() {
        let existing = [name("courses.md"), name("courses-2.md")];
        let moved = moved_note(&path("Travail/courses.md"), &Folder::root(), &existing).unwrap();
        assert_eq!(moved, path("courses-3.md"));
    }

    #[test]
    fn a_moved_note_whose_name_differs_only_by_case_from_a_note_there_is_suffixed() {
        let moved = moved_note(
            &path("Travail/courses.md"),
            &Folder::root(),
            &[name("Courses.md")],
        )
        .unwrap();
        assert_eq!(moved, path("courses-2.md"));
    }

    #[test]
    fn a_daily_note_keeps_its_date_name_while_its_title_is_its_date() {
        let current = name("2026-11-18.md");
        let plan = plan_save(
            &current,
            "# 18 novembre 2026\ntexte",
            std::slice::from_ref(&current),
        )
        .unwrap();
        assert_eq!(plan.file_name(), &current);
        let plan = plan_save(&current, "# Voyage", std::slice::from_ref(&current)).unwrap();
        assert_eq!(plan.file_name(), &name("voyage.md"));
    }
}
