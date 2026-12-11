//! « Est-ce le même dossier ? » : la comparaison des noms de dossiers, qui ne tient compte ni de la
//! casse ni de la forme Unicode, comme celle des noms de notes (fiche 0172). Sur le Mac, `Journal`,
//! `journal` et `JOURNAL` sont un seul dossier ; la graphie d'origine reste celle du dossier, jamais
//! mise en minuscules : la clé ne sert qu'à comparer.

use crate::file_name::comparison_key_of;
use crate::{Folder, FolderName, InvalidFolderName, NotePath};

impl FolderName {
    /// Le nom sans casse ni forme Unicode : la même clé que celle d'un nom de note
    /// ([`crate::FileName::comparison_key`]). Sert à comparer, jamais à écrire sur le disque.
    #[must_use]
    pub fn comparison_key(&self) -> String {
        comparison_key_of(self.as_str())
    }

    /// Vrai si les deux noms désignent le même dossier : `Journal` et `journal`, `é` composé ou
    /// décomposé. Les espaces au début et à la fin comptent (`Matériel ` n'est pas `Matériel`).
    #[must_use]
    pub fn same_folder_as(&self, other: &Self) -> bool {
        self.comparison_key() == other.comparison_key()
    }
}

impl Folder {
    /// Le chemin sans casse ni forme Unicode, un nom par niveau ; vide pour la racine.
    #[must_use]
    pub fn comparison_key(&self) -> String {
        let keys: Vec<String> = self
            .names()
            .iter()
            .map(FolderName::comparison_key)
            .collect();
        keys.join("/")
    }

    /// Vrai si les deux chemins désignent le même dossier (voir [`FolderName::same_folder_as`]).
    #[must_use]
    pub fn same_folder_as(&self, other: &Self) -> bool {
        self.comparison_key() == other.comparison_key()
    }

    /// Vrai si l'un de `folders` est le même dossier que celui-ci.
    #[must_use]
    pub fn is_among(&self, folders: &[Self]) -> bool {
        let key = self.comparison_key();
        folders.iter().any(|folder| folder.comparison_key() == key)
    }

    /// Ce dossier sous la graphie de ceux qui existent : chaque niveau qui existe déjà (sous une
    /// autre casse ou une autre forme Unicode) prend le nom qu'il a sur le disque ; un niveau qui
    /// n'existe pas garde le nom donné, avec tout ce qui suit. `existing` : les dossiers de
    /// l'espace de travail. C'est ce chemin réel qui sert à accéder au disque et à l'index.
    #[must_use]
    pub fn spelled_like(&self, existing: &[Self]) -> Self {
        let mut spelled = Self::root();
        for name in self.names() {
            let candidate = spelled.join(name.clone());
            spelled = existing
                .iter()
                .find(|folder| folder.same_folder_as(&candidate))
                .cloned()
                .unwrap_or(candidate);
        }
        spelled
    }

    /// Le dossier que désigne `path`, un chemin reçu en entier pour créer des dossiers (un outil des
    /// IA), parmi les dossiers `existing` de l'espace de travail : un nom qui existe déjà à cette
    /// place, à la casse près (fiche 0172), est lu tel quel, espaces autour comprises, et prend la
    /// graphie qu'il a (`Matériel ` n'est pas `Matériel`, fiche 0161) ; un nom neuf est un nom
    /// saisi, dont les espaces autour sont retirées. Les `/` en trop sont ignorés.
    ///
    /// # Errors
    ///
    /// [`InvalidFolderName`] si le chemin commence par `/` (un chemin du disque, pas de l'espace de
    /// travail), si un nom neuf est refusé, ou si le chemin entier dépasse ses bornes de longueur :
    /// le chemin est lu entier avant qu'un dossier soit créé (fiche 0156).
    pub fn typed_among(path: &str, existing: &[Self]) -> Result<Self, InvalidFolderName> {
        if path.starts_with('/') {
            return Err(InvalidFolderName(path.to_owned()));
        }
        let mut wanted = Self::root();
        for part in path.split('/').filter(|name| !name.is_empty()) {
            let same = FolderName::existing(part)
                .map(|name| wanted.join(name))
                .ok()
                .filter(|folder| folder.is_among(existing))
                .map(|folder| folder.spelled_like(existing));
            wanted = match same {
                Some(folder) => folder,
                None => wanted.join(FolderName::parse(part)?),
            };
        }
        Self::parse(&wanted.to_path())
    }

    /// Vrai si ce dossier est `other` ou se trouve quelque part dedans, casse et forme Unicode
    /// ignorées (voir [`FolderName::same_folder_as`]).
    #[must_use]
    pub fn is_within(&self, other: &Self) -> bool {
        self.names().len() >= other.names().len()
            && self
                .names()
                .iter()
                .zip(other.names())
                .all(|(name, outer)| name.same_folder_as(outer))
    }

    /// Ce dossier, une fois `from` déplacé en `to` : inchangé s'il n'est pas dans `from`. Ce qui suit
    /// `from` garde sa graphie, `to` garde la sienne.
    #[must_use]
    pub fn moved(&self, from: &Self, to: &Self) -> Self {
        if !self.is_within(from) {
            return self.clone();
        }
        self.names()
            .iter()
            .skip(from.names().len())
            .fold(to.clone(), |moved, name| moved.join(name.clone()))
    }
}

impl NotePath {
    /// Vrai si les deux chemins désignent la même note : le même dossier et le même nom de fichier,
    /// casse et forme Unicode ignorées.
    #[must_use]
    pub fn same_note_as(&self, other: &Self) -> bool {
        self.folder().same_folder_as(other.folder()) && self.name().same_file_as(other.name())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(path: &str) -> Folder {
        Folder::parse(path).unwrap()
    }

    fn name(text: &str) -> FolderName {
        FolderName::existing(text).unwrap()
    }

    #[test]
    fn the_same_name_is_the_same_folder() {
        assert!(name("Journal").same_folder_as(&name("Journal")));
        assert!(folder("a/Journal").same_folder_as(&folder("a/Journal")));
    }

    #[test]
    fn a_name_that_differs_by_case_is_the_same_folder() {
        assert!(name("Journal").same_folder_as(&name("journal")));
        assert!(name("journal").same_folder_as(&name("JOURNAL")));
        assert!(folder("Clients/personnes").same_folder_as(&folder("clients/Personnes")));
    }

    #[test]
    fn a_name_that_differs_by_unicode_form_is_the_same_folder() {
        assert!(name("Été").same_folder_as(&name("E\u{301}te\u{301}")));
        assert!(name("ÉTÉ").same_folder_as(&name("e\u{301}te\u{301}")));
    }

    #[test]
    fn different_names_are_different_folders() {
        assert!(!name("Journal").same_folder_as(&name("Journaux")));
        assert!(!name("Journal").same_folder_as(&name("Journal 2")));
        assert!(!folder("a/Journal").same_folder_as(&folder("b/Journal")));
        assert!(!folder("a/Journal").same_folder_as(&folder("a")));
        assert!(!folder("a").same_folder_as(&Folder::root()));
        assert!(Folder::root().same_folder_as(&Folder::root()));
    }

    #[test]
    fn an_accent_is_a_difference() {
        assert!(!name("Ete").same_folder_as(&name("Été")));
    }

    #[test]
    fn an_edge_space_is_a_difference() {
        assert!(!name("Matériel ").same_folder_as(&name("Matériel")));
        assert!(!name(" Matériel").same_folder_as(&name("matériel")));
    }

    #[test]
    fn a_level_is_not_confused_with_the_next_one() {
        // Le séparateur ne fait pas partie des noms : `a/b` n'est pas `ab`.
        assert!(!folder("a/b").same_folder_as(&folder("ab")));
        assert!(!folder("a b").same_folder_as(&folder("a/b")));
    }

    #[test]
    fn the_key_of_a_folder_name_is_the_key_of_a_note_name() {
        // Une seule règle de normalisation, celle des noms de notes.
        let note = crate::FileName::parse("Été.md").unwrap().comparison_key();
        assert_eq!(name("Été").comparison_key(), note.trim_end_matches(".md"));
    }

    #[test]
    fn the_key_keeps_nothing_of_the_spelling_but_the_letters() {
        assert_eq!(name("JOURNAL").comparison_key(), "journal");
        assert_eq!(
            folder("A/Été").comparison_key(),
            folder("a/E\u{301}te\u{301}").comparison_key()
        );
        assert_ne!(
            folder("a/b").comparison_key(),
            folder("ab").comparison_key()
        );
        assert_eq!(Folder::root().comparison_key(), "");
    }

    #[test]
    fn a_folder_is_among_the_folders_that_are_the_same_one() {
        let existing = [folder("Travail"), folder("Travail/Réunions")];
        assert!(folder("travail").is_among(&existing));
        assert!(folder("TRAVAIL/réunions").is_among(&existing));
        assert!(!folder("Travail/Autre").is_among(&existing));
        assert!(!folder("x").is_among(&[]));
    }

    #[test]
    fn a_folder_takes_the_spelling_of_the_folders_that_exist() {
        let existing = [
            folder("Perso"),
            folder("Perso/journal"),
            folder("Perso/Vie"),
        ];
        assert_eq!(
            folder("perso/Journal").spelled_like(&existing).to_path(),
            "Perso/journal"
        );
        assert_eq!(folder("PERSO").spelled_like(&existing).to_path(), "Perso");
    }

    #[test]
    fn a_level_that_does_not_exist_keeps_its_spelling_with_what_follows() {
        let existing = [folder("Perso")];
        assert_eq!(
            folder("perso/Neuf/Sous").spelled_like(&existing).to_path(),
            "Perso/Neuf/Sous"
        );
        assert_eq!(
            folder("Autre/Neuf").spelled_like(&existing).to_path(),
            "Autre/Neuf"
        );
        assert_eq!(Folder::root().spelled_like(&existing), Folder::root());
    }

    #[test]
    fn a_folder_that_exists_under_the_same_spelling_is_unchanged() {
        let existing = [folder("Perso"), folder("Perso/Journal")];
        assert_eq!(
            folder("Perso/Journal").spelled_like(&existing),
            folder("Perso/Journal")
        );
    }

    #[test]
    fn a_folder_is_within_another_whatever_the_case() {
        assert!(folder("Travail/Sous").is_within(&folder("travail")));
        assert!(folder("TRAVAIL").is_within(&folder("travail")));
        assert!(folder("a").is_within(&Folder::root()));
        assert!(!folder("Travail").is_within(&folder("travail/sous")));
        assert!(!folder("Travail2").is_within(&folder("travail")));
    }

    #[test]
    fn moving_a_folder_keeps_the_spelling_of_what_it_contains_and_of_the_destination() {
        let moved = folder("Travail/Sous/Fin").moved(&folder("travail"), &folder("Archives/Neuf"));
        assert_eq!(moved.to_path(), "Archives/Neuf/Sous/Fin");
        let untouched = folder("Autre/Sous").moved(&folder("travail"), &folder("X"));
        assert_eq!(untouched.to_path(), "Autre/Sous");
    }

    #[test]
    fn a_note_is_the_same_note_whatever_the_case_of_its_folder_and_its_name() {
        let note = |path: &str| crate::NotePath::parse(path).unwrap();
        assert!(note("Travail/Plan.md").same_note_as(&note("travail/plan.md")));
        assert!(note("a.md").same_note_as(&note("A.MD")));
        assert!(!note("Travail/plan.md").same_note_as(&note("Travail/plan-2.md")));
        assert!(!note("Travail/plan.md").same_note_as(&note("Autre/plan.md")));
        assert!(!note("plan.md").same_note_as(&note("Travail/plan.md")));
    }

    #[test]
    fn a_path_received_whole_reads_an_existing_name_as_it_is_and_trims_a_new_one() {
        let existing = [folder("Matériel "), folder("Journal")];
        assert_eq!(
            Folder::typed_among("Matériel / Neuf ", &existing).unwrap(),
            Folder::root()
                .join(name("Matériel "))
                .join(FolderName::parse("Neuf").unwrap())
        );
        assert_eq!(
            Folder::typed_among(" Autre /x", &existing).unwrap(),
            folder("Autre/x")
        );
        // Un nom qui existe l'est à la casse près : le dossier prend la graphie qu'il a.
        assert_eq!(
            Folder::typed_among("journal/2026", &existing).unwrap(),
            folder("Journal/2026")
        );
        assert_eq!(
            Folder::typed_among("Journal//", &existing).unwrap(),
            folder("Journal")
        );
        assert_eq!(Folder::typed_among("", &existing).unwrap(), Folder::root());
    }

    #[test]
    fn a_path_received_whole_is_refused_whole() {
        let existing = [folder("Journal")];
        for refused in ["Journal/../x", "Journal/.cache", "a/b.assets", "a/b\\c"] {
            assert!(
                Folder::typed_among(refused, &existing).is_err(),
                "{refused}"
            );
        }
        // Chaque nom tient en 255 octets, mais pas le chemin entier en 512.
        let long = ["a".repeat(200), "b".repeat(200), "c".repeat(200)].join("/");
        assert!(Folder::typed_among(&long, &existing).is_err());
        assert!(Folder::typed_among(&long[..403], &existing).is_ok());
        assert_eq!(
            Folder::typed_among("/Journal", &existing),
            Err(InvalidFolderName("/Journal".to_owned()))
        );
    }

    /// Un nom à accent se range au même endroit qu'il soit composé (NFC) ou décomposé (NFD, ce que
    /// macOS donne souvent) : la clé du tri est la clé de comparaison des noms (fiche 0172).
    #[test]
    fn folders_are_sorted_ignoring_the_unicode_form() {
        let sorted = crate::folder::sort_for_display(vec![
            folder("zoo"),
            folder("\u{e9}tude"),
            folder("e\u{301}cole"),
            folder("E\u{301}cole/\u{e9}t\u{e9}"),
            folder("E\u{301}cole/e\u{301}cho"),
            folder("E\u{301}cole"),
            folder("fin"),
        ]);
        let paths: Vec<String> = sorted.iter().map(Folder::to_path).collect();
        assert_eq!(
            paths,
            [
                "E\u{301}cole",
                "E\u{301}cole/e\u{301}cho",
                "E\u{301}cole/\u{e9}t\u{e9}",
                "e\u{301}cole",
                "\u{e9}tude",
                "fin",
                "zoo",
            ]
        );
    }
}
