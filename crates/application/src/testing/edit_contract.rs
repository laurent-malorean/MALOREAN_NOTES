//! Contrat des modifications simultanées (fiche 0150) : quand deux tâches modifient la même note
//! (l'éditeur de l'utilisateur, un outil MCP d'une IA), aucune des deux modifications n'est perdue,
//! même si l'une est lente entre sa lecture et son écriture. Joué sur le faux et sur le vrai stockage ; chaque fonction prend `store_with`, qui fabrique un
//! espace de travail contenant ces notes.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::thread;

use domain::NotePath;
use domain::agenda_12::{Agenda12, Columns, Layout};
use domain::canvas::{Canvas, CardKind};
use domain::canvas_edit::NewCard;
use domain::crm::PersonField;
use domain::front_matter::is_pinned;
use domain::mind_map::NodePath;
use domain::mind_map_editing::new_node;
use domain::research_notebook::{entries, new_notebook};
use domain::tag::tags;

use super::{FixedClock, SlowFirstWrite};
use crate::use_cases::{
    AddEntry, ChangeCanvas, ChangeColumns, ChangeLayout, ChangePerson, ChangeTags, DeleteCompany,
    EditMindMap, KeepVersion, PersonChange, PinNote, ReplaceInNote, RestoreVersion,
};
use crate::{MemoryHistory, MemoryPendingGestures, NoteStore};

const EMPTY_CANVAS: &str = "{\n\t\"nodes\":[],\n\t\"edges\":[]\n}";
const MAP: &str = "---\ntype: carte-mentale\n---\n# Projet\n\n- A\n";
const CRM: &str = "clients.md";
const ACME: &str = "---\ntype: crm-entreprise\n---\n# Acme\n";
const JEAN: &str = "---\ntype: crm-personne\nentreprise: '[[acme]]'\nparcours: ['[[acme]] · 2026-03-01 →']\n---\n# Jean Dupont\n";

fn name(text: &str) -> NotePath {
    NotePath::parse(text).unwrap_or_else(|e| unreachable!("{e}"))
}

/// Joue `slow` (dont la première écriture de `flagged` attend avant d'écrire), puis `quick` pendant
/// qu'elle attend : `quick` modifie la note entre la lecture et l'écriture de `slow`.
fn race<S: NoteStore>(
    store: &S,
    flagged: &NotePath,
    slow: impl FnOnce(&dyn NoteStore) + Send,
    quick: impl FnOnce(&dyn NoteStore) + Send,
) {
    let slowed = SlowFirstWrite::new(store, flagged);
    thread::scope(|scope| {
        scope.spawn(|| slow(&slowed));
        // Borné : une écriture supprimée (erreur introduite par la mutation) n'attend jamais, et le
        // test échoue au lieu d'attendre sans fin (fiche 0184, complément du 10/12).
        super::waiting::wait_until("l'écriture ralentie", || slowed.is_waiting());
        scope.spawn(|| quick(&slowed));
    });
}

fn text(store: &impl NoteStore, note: &str) -> String {
    store.read(&name(note)).unwrap().content
}

/// Épingler ne perd pas un changement d'étiquettes fait pendant ce temps.
pub fn pinning_keeps_a_tag_change_made_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("a.md", "# A")]);
    race(
        &store,
        &name("a.md"),
        |s| drop(PinNote::new(s).pin(&name("a.md")).unwrap()),
        |s| {
            drop(
                ChangeTags::new(s)
                    .execute(&name("a.md"), &["travail".to_owned()])
                    .unwrap(),
            )
        },
    );
    let content = text(&store, "a.md");
    assert!(is_pinned(&content), "épingle perdue : {content}");
    assert_eq!(tags(&content), ["travail"], "étiquette perdue : {content}");
}

/// Changer les étiquettes ne perd pas une épingle posée pendant ce temps.
pub fn changing_tags_keeps_a_pin_made_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("a.md", "# A")]);
    race(
        &store,
        &name("a.md"),
        |s| {
            drop(
                ChangeTags::new(s)
                    .execute(&name("a.md"), &["travail".to_owned()])
                    .unwrap(),
            )
        },
        |s| drop(PinNote::new(s).pin(&name("a.md")).unwrap()),
    );
    let content = text(&store, "a.md");
    assert!(is_pinned(&content), "épingle perdue : {content}");
    assert_eq!(tags(&content), ["travail"], "étiquette perdue : {content}");
}

fn add_card(
    letter: &str,
    x: i64,
) -> impl FnOnce(&mut Canvas) -> Result<String, domain::canvas_edit::CanvasEditError> {
    let text = letter.to_owned();
    move |canvas| {
        canvas.add_card(NewCard {
            kind: CardKind::Text { text },
            x,
            y: 0,
            width: None,
            height: None,
            color: None,
        })
    }
}

/// Un geste sur un canvas ne perd pas une carte ajoutée pendant ce temps.
pub fn a_canvas_change_keeps_another_card_added_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("p.canvas", EMPTY_CANVAS)]);
    let (history, clock) = (MemoryHistory::default(), FixedClock::default());
    race(
        &store,
        &name("p.canvas"),
        |s| {
            drop(
                ChangeCanvas::new(s, &history, &clock)
                    .execute(&name("p.canvas"), add_card("A", 0))
                    .unwrap(),
            )
        },
        |s| {
            drop(
                ChangeCanvas::new(s, &history, &clock)
                    .execute(&name("p.canvas"), add_card("B", 500))
                    .unwrap(),
            )
        },
    );
    let content = text(&store, "p.canvas");
    assert_eq!(
        Canvas::parse(&content).unwrap().cards.len(),
        2,
        "carte perdue : {content}"
    );
}

fn add_node(
    title: &'static str,
) -> impl FnOnce(
    &mut domain::mind_map::MindMap,
) -> Result<NodePath, domain::mind_map_editing::RefusedMindMapEdit> {
    move |map| map.add_child(&NodePath(vec![0]), new_node(title, "")?)
}

/// Un geste sur une carte mentale ne perd pas un nœud ajouté pendant ce temps.
pub fn a_mind_map_change_keeps_another_node_added_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("p.md", MAP)]);
    race(
        &store,
        &name("p.md"),
        |s| {
            drop(
                EditMindMap::without_version(s)
                    .execute(&name("p.md"), add_node("A1"))
                    .unwrap(),
            )
        },
        |s| {
            drop(
                EditMindMap::without_version(s)
                    .execute(&name("p.md"), add_node("A2"))
                    .unwrap(),
            )
        },
    );
    let content = text(&store, "p.md");
    assert!(
        content.contains("A1") && content.contains("A2"),
        "nœud perdu : {content}"
    );
}

/// Une entrée de cahier ne perd pas une autre entrée ajoutée pendant ce temps.
pub fn a_notebook_entry_keeps_another_entry_added_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let notebook = new_notebook("Labo");
    let store = store_with(&[("labo.md", &notebook)]);
    let clock = FixedClock::default();
    race(
        &store,
        &name("labo.md"),
        |s| {
            drop(
                AddEntry::new(s, &clock)
                    .execute(&name("labo.md"), "première")
                    .unwrap(),
            )
        },
        |s| {
            drop(
                AddEntry::new(s, &clock)
                    .execute(&name("labo.md"), "seconde")
                    .unwrap(),
            )
        },
    );
    let content = text(&store, "labo.md");
    assert_eq!(entries(&content).len(), 2, "entrée perdue : {content}");
}

/// Un remplacement de texte ne perd pas une épingle posée pendant ce temps.
pub fn a_replacement_keeps_a_pin_made_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("a.md", "# A\n\navant")]);
    let (history, clock) = (MemoryHistory::default(), FixedClock::default());
    race(
        &store,
        &name("a.md"),
        |s| {
            drop(
                ReplaceInNote::new(s, &history, &clock)
                    .execute(&name("a.md"), "avant", "après", false)
                    .unwrap(),
            )
        },
        |s| drop(PinNote::new(s).pin(&name("a.md")).unwrap()),
    );
    let content = text(&store, "a.md");
    assert!(
        is_pinned(&content) && content.contains("après"),
        "perdu : {content}"
    );
}

fn crm_workspace<S: NoteStore>(store_with: &impl Fn(&[(&str, &str)]) -> S) -> S {
    store_with(&[
        (CRM, "---\ntype: crm\n---\n# Clients\n"),
        ("clients/entreprises/acme.md", ACME),
        ("clients/personnes/jean-dupont.md", JEAN),
    ])
}

/// Un changement de fiche ne perd pas un autre changement de la même fiche.
pub fn a_fiche_change_keeps_another_change_of_the_same_fiche<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = crm_workspace(store_with);
    let jean = domain::crm::Reference::to("jean-dupont").unwrap();
    race(
        &store,
        &name("clients/personnes/jean-dupont.md"),
        |s| {
            ChangePerson::new(s)
                .execute(
                    &name(CRM),
                    &jean,
                    PersonChange::Field(PersonField::Email, "jean@acme.fr".into()),
                )
                .unwrap()
        },
        |s| {
            ChangePerson::new(s)
                .execute(&name(CRM), &jean, PersonChange::Notes("Rappeler".into()))
                .unwrap()
        },
    );
    let content = text(&store, "clients/personnes/jean-dupont.md");
    assert!(
        content.contains("jean@acme.fr") && content.contains("Rappeler"),
        "perdu : {content}"
    );
}

/// Supprimer une entreprise ne perd pas un changement fait pendant ce temps sur l'une de ses personnes.
pub fn deleting_a_company_keeps_a_change_of_its_person_made_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = crm_workspace(store_with);
    let (acme, jean) = (
        domain::crm::Reference::to("acme").unwrap(),
        domain::crm::Reference::to("jean-dupont").unwrap(),
    );
    let (pending, clock) = (MemoryPendingGestures::default(), FixedClock::default());
    race(
        &store,
        &name("clients/personnes/jean-dupont.md"),
        |s| {
            DeleteCompany::new(s, &pending, &clock)
                .execute(&name(CRM), &acme)
                .unwrap()
        },
        |s| {
            ChangePerson::new(s)
                .execute(&name(CRM), &jean, PersonChange::Notes("Rappeler".into()))
                .unwrap()
        },
    );
    let content = text(&store, "clients/personnes/jean-dupont.md");
    assert!(content.contains("Rappeler"), "changement perdu : {content}");
    assert!(
        !content.contains("entreprise: '[[acme]]'"),
        "suppression perdue : {content}"
    );
}

/// Choisir les colonnes d'un agenda 12 ne perd pas la vue choisie pendant ce temps.
pub fn an_agenda_columns_keep_the_layout_chosen_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("pro/salons.md", "---\ntype: agenda-12\n---\n# Salons\n")]);
    race(
        &store,
        &name("pro/salons.md"),
        |s| {
            ChangeColumns::new(s)
                .execute(&name("pro/salons.md"), Columns::new(6).unwrap())
                .unwrap()
        },
        |s| {
            ChangeLayout::new(s)
                .execute(&name("pro/salons.md"), Layout::List)
                .unwrap()
        },
    );
    let content = text(&store, "pro/salons.md");
    let agenda = Agenda12::parse(&content).unwrap();
    assert_eq!(
        (agenda.columns, agenda.layout),
        (Columns::new(6).unwrap(), Layout::List),
        "choix perdu : {content}"
    );
}

/// Restaurer une version ne perd pas une épingle posée pendant ce temps.
pub fn restoring_a_version_keeps_a_pin_made_meanwhile<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("a.md", "# A\n\navant")]);
    let (history, clock) = (MemoryHistory::default(), FixedClock::default());
    let kept = KeepVersion::new(&store, &history, &clock)
        .execute(&name("a.md"))
        .unwrap()
        .unwrap();
    store.write(&name("a.md"), "# A\n\naprès").unwrap();
    race(
        &store,
        &name("a.md"),
        |s| {
            drop(
                RestoreVersion::new(s, &history, &clock)
                    .execute(&name("a.md"), &kept)
                    .unwrap(),
            )
        },
        |s| drop(PinNote::new(s).pin(&name("a.md")).unwrap()),
    );
    let content = text(&store, "a.md");
    assert!(is_pinned(&content), "épingle perdue : {content}");
}

/// Une tâche qui garde déjà une note la reprend sans attendre : un cas d'usage appelé sous la
/// garde d'un autre ne s'interbloque pas.
pub fn a_task_holding_a_note_edits_it_again_without_waiting<S: NoteStore>(
    store_with: &impl Fn(&[(&str, &str)]) -> S,
) {
    let store = store_with(&[("a.md", "# A")]);
    let guard = store.lock_note(&name("a.md"));
    PinNote::new(&store).pin(&name("a.md")).unwrap();
    drop(guard);
    assert!(is_pinned(&text(&store, "a.md")));
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::InMemoryNoteStore;

    #[test]
    fn in_memory_pinning_keeps_a_tag_change_made_meanwhile() {
        pinning_keeps_a_tag_change_made_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_changing_tags_keeps_a_pin_made_meanwhile() {
        changing_tags_keeps_a_pin_made_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_a_canvas_change_keeps_another_card_added_meanwhile() {
        a_canvas_change_keeps_another_card_added_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_a_mind_map_change_keeps_another_node_added_meanwhile() {
        a_mind_map_change_keeps_another_node_added_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_a_notebook_entry_keeps_another_entry_added_meanwhile() {
        a_notebook_entry_keeps_another_entry_added_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_a_replacement_keeps_a_pin_made_meanwhile() {
        a_replacement_keeps_a_pin_made_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_a_fiche_change_keeps_another_change_of_the_same_fiche() {
        a_fiche_change_keeps_another_change_of_the_same_fiche(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_deleting_a_company_keeps_a_change_of_its_person_made_meanwhile() {
        deleting_a_company_keeps_a_change_of_its_person_made_meanwhile(
            &InMemoryNoteStore::with_notes,
        );
    }

    #[test]
    fn in_memory_an_agenda_columns_keep_the_layout_chosen_meanwhile() {
        an_agenda_columns_keep_the_layout_chosen_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_restoring_a_version_keeps_a_pin_made_meanwhile() {
        restoring_a_version_keeps_a_pin_made_meanwhile(&InMemoryNoteStore::with_notes);
    }

    #[test]
    fn in_memory_a_task_holding_a_note_edits_it_again_without_waiting() {
        a_task_holding_a_note_edits_it_again_without_waiting(&InMemoryNoteStore::with_notes);
    }
}
