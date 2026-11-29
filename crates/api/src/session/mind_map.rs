//! Les cartes mentales de l'espace de travail ouvert, vues depuis l'interface : en créer une, la
//! lire, l'enregistrer (fiche 0050).

use application::use_cases::{CreateMindMap, EditMindMap, ReadMindMap, SaveMindMap};
use domain::mind_map::{MindMap, NodePath, Place};
use domain::mind_map_editing::{NO_COLOR, NodeDrop, RefusedMindMapEdit, new_node};
use domain::mind_map_reading::ReadableMindMap;
use domain::{Folder, NotePath};

use super::Session;
use crate::{
    ApiError, MindMapDropItem, MindMapEditItem, MindMapGestureItem, MindMapItem, PlaceItem,
    SavedNote,
};

impl Session {
    /// Crée dans `folder` une carte mentale titrée `title` ; rend son chemin.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; dossier invalide, stockage
    /// indisponible, aucun espace de travail ouvert.
    pub fn create_mind_map(&self, folder: &str, title: &str) -> Result<SavedNote, ApiError> {
        let store = self.store()?;
        let created = CreateMindMap::new(&*store).execute(&Folder::parse(folder)?, title)?;
        Ok(SavedNote {
            path: created.to_path(),
        })
    }

    /// La carte mentale de la note `path`.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas une carte,
    /// chemin invalide, stockage indisponible, aucun espace de travail ouvert.
    pub fn read_mind_map(&self, path: &str) -> Result<MindMapItem, ApiError> {
        let store = self.store()?;
        Ok(ReadMindMap::new(&*store)
            .execute(&NotePath::parse(path)?)?
            .into())
    }

    /// La carte mentale de la note `path` en arbre, avec son titre : ce que l'outil
    /// `read_mind_map` donne à une IA (fiche 0080).
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas une carte,
    /// chemin invalide, stockage indisponible, aucun espace de travail ouvert.
    pub(super) fn read_mind_map_outline(
        &self,
        path: &str,
    ) -> Result<(String, ReadableMindMap), ApiError> {
        let store = self.store()?;
        let (title, map) = ReadMindMap::new(&*store).titled(&NotePath::parse(path)?)?;
        Ok((title, map.readable()))
    }

    /// Joue `gesture` sur la carte mentale `path` avec les règles de l'enregistrement d'une carte
    /// (fiche 0080) : la version d'avant est gardée, l'index suit, le sens se recalcule ; rien
    /// n'est écrit si le geste est refusé. Rend ce que le geste rend.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas une carte, geste
    /// refusé, chemin invalide, stockage indisponible, aucun espace de travail ouvert.
    pub(super) fn edit_mind_map<T>(
        &self,
        path: &str,
        gesture: impl FnOnce(&mut MindMap) -> Result<T, RefusedMindMapEdit>,
    ) -> Result<T, ApiError> {
        let opened = self.opened()?;
        let note = NotePath::parse(path)?;
        let edited = EditMindMap::new(&*opened.store, &*opened.history, &*self.clock)
            .execute(&note, gesture)?;
        self.saved_since_version(&note, &note)?;
        self.worker.request();
        Ok(edited.outcome)
    }

    /// Joue un geste de l'écran sur la carte mentale `path` (fiche 0124), avec les règles du
    /// domaine que les outils des IA jouent aussi : la carte est lue et réécrite sur le fichier tel
    /// qu'il est, aucune version n'est gardée à chaque geste (la note en attend une, comme après
    /// un enregistrement), l'index suit et le sens se recalcule. Rend la carte telle que le fichier
    /// la dit et le chemin du nœud touché ; rien n'est écrit si le geste est refusé.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas une carte, geste
    /// refusé (nœud disparu, titre vide, dépôt dans sa propre branche…), chemin invalide, stockage
    /// indisponible, aucun espace de travail ouvert.
    pub fn edit_mind_map_on_screen(
        &self,
        path: &str,
        gesture: MindMapGestureItem,
    ) -> Result<MindMapEditItem, ApiError> {
        let opened = self.opened()?;
        let note = NotePath::parse(path)?;
        let edited = EditMindMap::without_version(&*opened.store)
            .execute(&note, |map| play(map, gesture))?;
        self.saved_since_version(&note, &note)?;
        self.worker.request();
        Ok(MindMapEditItem {
            map: MindMap::parse(&edited.content).into(),
            node: edited.outcome.to_string(),
        })
    }

    /// Enregistre `map` dans la carte `path`.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas une carte,
    /// chemin invalide, stockage indisponible, aucun espace de travail ouvert.
    pub fn save_mind_map(&self, path: &str, map: MindMapItem) -> Result<(), ApiError> {
        let store = self.store()?;
        SaveMindMap::new(&*store).execute(&NotePath::parse(path)?, &map.into())?;
        Ok(())
    }
}

/// Le geste de l'écran joué par les règles du domaine ; rend le chemin du nœud touché.
fn play(map: &mut MindMap, gesture: MindMapGestureItem) -> Result<NodePath, RefusedMindMapEdit> {
    match gesture {
        MindMapGestureItem::AddChild {
            node,
            title,
            detail,
        } => map.add_child(&NodePath::parse(&node)?, new_node(&title, &detail)?),
        MindMapGestureItem::AddSibling {
            node,
            title,
            detail,
        } => map.add_sibling(&NodePath::parse(&node)?, new_node(&title, &detail)?),
        MindMapGestureItem::AddRoot {
            title,
            detail,
            place,
        } => Ok(map.add_root(new_node(&title, &detail)?, place.map(place_of))),
        MindMapGestureItem::Edit {
            node,
            title,
            detail,
        } => {
            let at = NodePath::parse(&node)?;
            map.change_text(&at, Some(&title), Some(&detail))?;
            Ok(at)
        }
        MindMapGestureItem::Color { node, color } => {
            let at = NodePath::parse(&node)?;
            map.recolor(&at, color.as_deref().unwrap_or(NO_COLOR))?;
            Ok(at)
        }
        MindMapGestureItem::Move { node, drop } => {
            map.move_branch(&NodePath::parse(&node)?, drop_of(drop)?)
        }
        MindMapGestureItem::Delete { node } => {
            let at = NodePath::parse(&node)?;
            map.remove(&at)?;
            Ok(at)
        }
    }
}

fn place_of(place: PlaceItem) -> Place {
    Place {
        x: place.x,
        y: place.y,
    }
}

fn drop_of(drop: MindMapDropItem) -> Result<NodeDrop, RefusedMindMapEdit> {
    Ok(match drop {
        MindMapDropItem::Child { target } => NodeDrop::Child(NodePath::parse(&target)?),
        MindMapDropItem::Before { target } => NodeDrop::Before(NodePath::parse(&target)?),
        MindMapDropItem::After { target } => NodeDrop::After(NodePath::parse(&target)?),
        MindMapDropItem::Root { place } => NodeDrop::Root(Some(place_of(place))),
    })
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

    use super::*;
    use crate::{MindMapDropItem, MindMapEditItem, MindMapGestureItem, PlaceItem};

    fn session(notes: &[(&str, &str)]) -> Session {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(notes)));
        Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        )
    }

    #[test]
    fn a_mind_map_is_created_read_and_saved() {
        let session = session(&[("Idees/note.md", "# Note")]);
        assert!(session.create_mind_map("", "Projet").is_err());
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let created = session.create_mind_map("Idees", "Projet").unwrap();
        assert_eq!(created.path, "Idees/projet.md");
        let mut map = session.read_mind_map(&created.path).unwrap();
        assert!(map.roots.is_empty());
        map.roots.push(crate::MindNodeItem {
            title: "Clients".into(),
            color: Some("bleu".into()),
            detail: vec![],
            children: vec![],
        });
        session.save_mind_map(&created.path, map).unwrap();
        let read = session.read_mind_map(&created.path).unwrap();
        assert_eq!(read.roots[0].title, "Clients");
        assert_eq!(read.roots[0].color.as_deref(), Some("bleu"));
        assert_eq!((read.places[0].x, read.places[0].y), (0.0, 0.0));
    }

    const MAP: &str = "---\ntype: carte-mentale\nracines: [{x: 0, y: 0}, {x: 40, y: 300}]\n---\n# Projet\n\n- Clients\n  - Artisans\n    - Plombiers\n  - Grands comptes\n- Calendrier\n";

    fn opened(notes: &[(&str, &str)]) -> Session {
        let session = session(notes);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        session
    }

    fn at(x: f64, y: f64) -> PlaceItem {
        PlaceItem { x, y }
    }

    fn gesture(session: &Session, gesture: MindMapGestureItem) -> MindMapEditItem {
        session.edit_mind_map_on_screen("p.md", gesture).unwrap()
    }

    fn titles(map: &MindMapItem) -> Vec<&str> {
        map.roots.iter().map(|root| root.title.as_str()).collect()
    }

    #[test]
    fn a_child_and_a_sibling_are_added_with_their_typed_text() {
        let session = opened(&[("p.md", MAP)]);
        let child = gesture(
            &session,
            MindMapGestureItem::AddChild {
                node: "0.0".into(),
                title: " Électriciens ".into(),
                detail: "un\ndeux".into(),
            },
        );
        assert_eq!(child.node, "0.0.1");
        let added = &child.map.roots[0].children[0].children[1];
        assert_eq!(
            (added.title.as_str(), added.detail.len()),
            ("Électriciens", 2)
        );
        let sibling = gesture(
            &session,
            MindMapGestureItem::AddSibling {
                node: "0.1".into(),
                title: "Autre".into(),
                detail: String::new(),
            },
        );
        assert_eq!(sibling.node, "0.2");
        assert_eq!(
            session.read_mind_map("p.md").unwrap(),
            sibling.map,
            "la carte rendue est celle du fichier"
        );
    }

    #[test]
    fn a_root_is_added_last_at_the_place_given_or_the_default_one() {
        let session = opened(&[("p.md", MAP)]);
        let placed = gesture(
            &session,
            MindMapGestureItem::AddRoot {
                title: "Posé".into(),
                detail: String::new(),
                place: Some(at(12.5, -30.0)),
            },
        );
        assert_eq!(placed.node, "2");
        assert_eq!(placed.map.places[2], at(12.5, -30.0));
        let default = gesture(
            &session,
            MindMapGestureItem::AddRoot {
                title: "Par défaut".into(),
                detail: String::new(),
                place: None,
            },
        );
        assert_eq!(
            (default.node.as_str(), default.map.places[3]),
            ("3", at(0.0, 480.0))
        );
    }

    #[test]
    fn the_text_and_the_color_of_a_node_are_changed() {
        let session = opened(&[("p.md", MAP)]);
        let edited = gesture(
            &session,
            MindMapGestureItem::Edit {
                node: "1".into(),
                title: "Agenda".into(),
                detail: "un\n\ndeux\n".into(),
            },
        );
        let node = &edited.map.roots[1];
        assert_eq!(node.title, "Agenda");
        assert_eq!(node.detail, ["un", "", "deux"]);
        let colored = gesture(
            &session,
            MindMapGestureItem::Color {
                node: "1".into(),
                color: Some("bleu".into()),
            },
        );
        assert_eq!(colored.map.roots[1].color.as_deref(), Some("bleu"));
        let plain = gesture(
            &session,
            MindMapGestureItem::Color {
                node: "1".into(),
                color: None,
            },
        );
        assert_eq!(
            (plain.node.as_str(), plain.map.roots[1].color.clone()),
            ("1", None)
        );
    }

    #[test]
    fn a_branch_is_moved_to_each_of_the_five_drops() {
        let session = opened(&[("p.md", MAP)]);
        let moved = |from: &str, drop| {
            gesture(
                &session,
                MindMapGestureItem::Move {
                    node: from.into(),
                    drop,
                },
            )
        };
        let child = |target: &str| MindMapDropItem::Child {
            target: target.into(),
        };
        // Calendrier devient le dernier enfant de Grands comptes.
        let first = moved("1", child("0.1"));
        assert_eq!(
            (first.node.as_str(), titles(&first.map)),
            ("0.1.0", vec!["Clients"])
        );
        // Plombiers (0.0.0) passe au-dessus de Grands comptes (0.1).
        let before = moved(
            "0.0.0",
            MindMapDropItem::Before {
                target: "0.1".into(),
            },
        );
        assert_eq!(before.node, "0.1");
        // Artisans (0.0) passe sous Plombiers (0.1) : le rang de la cible recule d'un.
        let after = moved(
            "0.0",
            MindMapDropItem::After {
                target: "0.1".into(),
            },
        );
        assert_eq!(after.node, "0.1");
        assert_eq!(after.map.roots[0].children[0].title, "Plombiers");
        // Un nœud racine déposé sur le fond est seulement déplacé.
        let root = moved(
            "0",
            MindMapDropItem::Root {
                place: at(7.0, 8.0),
            },
        );
        assert_eq!(
            (root.node.as_str(), root.map.places[0]),
            ("0", at(7.0, 8.0))
        );
        // Une branche qui n'est pas un nœud racine le devient, à la place donnée.
        let promoted = moved(
            "0.2",
            MindMapDropItem::Root {
                place: at(1.0, 2.0),
            },
        );
        assert_eq!(promoted.node, "1");
        assert_eq!(promoted.map.places[1], at(1.0, 2.0));
    }

    #[test]
    fn a_branch_is_deleted() {
        let session = opened(&[("p.md", MAP)]);
        let deleted = gesture(&session, MindMapGestureItem::Delete { node: "0".into() });
        assert_eq!(titles(&deleted.map), ["Calendrier"]);
        assert_eq!(deleted.node, "0");
        assert_eq!(deleted.map.places, [at(40.0, 300.0)]);
    }

    #[test]
    fn a_refused_gesture_writes_nothing_and_says_so_with_its_own_key() {
        let session = opened(&[("p.md", MAP)]);
        let refused = [
            MindMapGestureItem::AddChild {
                node: "0".into(),
                title: "  ".into(),
                detail: String::new(),
            },
            MindMapGestureItem::Delete { node: "7".into() },
            MindMapGestureItem::Color {
                node: "0".into(),
                color: Some("fuchsia".into()),
            },
            MindMapGestureItem::Move {
                node: "0".into(),
                drop: MindMapDropItem::Child {
                    target: "0.0".into(),
                },
            },
            MindMapGestureItem::Delete { node: "a.b".into() },
        ];
        for gesture in refused {
            let error = session
                .edit_mind_map_on_screen("p.md", gesture)
                .unwrap_err();
            assert_eq!(error.key, "erreurs-carte-mentale-geste-refuse");
            assert!(error.params.contains_key("detail"));
        }
        assert_eq!(session.read_note("p.md").unwrap().content, MAP);
    }

    #[test]
    fn a_gesture_of_the_screen_keeps_no_version_but_waits_for_one() {
        let session = opened(&[("p.md", MAP)]);
        gesture(&session, MindMapGestureItem::Delete { node: "1".into() });
        gesture(&session, MindMapGestureItem::Delete { node: "0.1".into() });
        assert!(session.list_versions("p.md").unwrap().is_empty());
        session.keep_pending_versions();
        assert_eq!(session.list_versions("p.md").unwrap().len(), 1);
    }

    #[test]
    fn a_note_that_is_not_a_mind_map_is_refused_by_a_gesture() {
        let session = opened(&[("p.md", "# Note")]);
        let error = session
            .edit_mind_map_on_screen("p.md", MindMapGestureItem::Delete { node: "0".into() })
            .unwrap_err();
        assert_eq!(error.key, "erreurs-pas-une-carte-mentale");
    }

    #[test]
    fn a_note_that_is_not_a_mind_map_is_refused_with_a_readable_message() {
        let session = session(&[("note.md", "# Note")]);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        assert_eq!(
            session.read_mind_map("note.md").unwrap_err().message,
            "cette note n'est pas une carte mentale"
        );
        assert!(session.read_mind_map("../x.md").is_err());
        assert!(session.create_mind_map("../x", "T").is_err());
    }
}
