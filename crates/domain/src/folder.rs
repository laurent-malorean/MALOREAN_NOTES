//! Dossiers de l'espace de travail : un nom par niveau, choisi par l'utilisateur.

use std::fmt;

use crate::FileName;
use crate::file_name::ATTACHMENT_SUFFIX;
use crate::free_number::{NoFreeNumber, first_free};

const SEPARATOR: char = '/';
/// Le dossier de dépendances : les paquets d'outils de programmation, pas des notes.
const DEPENDENCY_FOLDER: &str = "node_modules";
/// Le plus long nom de dossier, en octets : la limite d'un nom sur le disque du Mac (255).
const MAX_NAME_BYTES: usize = 255;
/// Le plus long chemin de dossier depuis la racine, en octets : la moitié de la limite d'un chemin
/// sur le disque du Mac (1024), qui laisse la place du dossier de l'espace de travail, du dossier
/// caché de l'historique ou de la corbeille et du nom de la note. Au-delà, le chemin est refusé
/// avant qu'un seul dossier soit créé (fiche 0156).
const MAX_PATH_BYTES: usize = 512;

/// Nom d'un dossier : un seul élément de chemin, tel que l'utilisateur l'a écrit.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct FolderName(String);

/// Nom ou chemin de dossier refusé : vide, caché, hors espace de travail, trop long, ou dossier de
/// pièces jointes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvalidFolderName(pub String);

impl fmt::Display for InvalidFolderName {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "nom de dossier invalide : « {} »", self.0)
    }
}

impl std::error::Error for InvalidFolderName {}

impl crate::HasErrorText for InvalidFolderName {
    fn error_text(&self) -> crate::ErrorText {
        use crate::ErrorText;
        ErrorText::new("erreurs-nom-de-dossier-invalide").with("nom", &self.0)
    }
}

impl FolderName {
    /// Accepte un nom de dossier saisi (par l'utilisateur, ou envoyé par une IA pour créer ou
    /// renommer) s'il est sûr ; les espaces autour sont retirés (fiche 0161).
    ///
    /// # Errors
    ///
    /// [`InvalidFolderName`] si le nom est vide, caché, contient un séparateur
    /// ou désigne un dossier de pièces jointes (`….assets`) ou de dépendances (`node_modules`), ou
    /// fait plus de 255 octets.
    pub fn parse(name: &str) -> Result<Self, InvalidFolderName> {
        let trimmed = name.trim();
        if is_safe_name(trimmed) {
            Ok(Self(trimmed.to_owned()))
        } else {
            Err(InvalidFolderName(name.to_owned()))
        }
    }

    /// Accepte le nom d'un dossier qui existe (lu sur le disque, ou dans un chemin déjà donné),
    /// tel quel : ses espaces au début et à la fin sont gardés (`Matériel ` n'est pas `Matériel`),
    /// comme sur le disque (fiche 0161). Les mêmes refus que [`Self::parse`], sur le nom entier ;
    /// un nom fait seulement d'espaces est refusé.
    ///
    /// # Errors
    ///
    /// [`InvalidFolderName`] si le nom est vide ou fait d'espaces seulement, caché (son premier
    /// caractère est un point), contient un séparateur, se termine par `.assets`, est `node_modules`
    /// ou fait plus de 255 octets.
    pub fn existing(name: &str) -> Result<Self, InvalidFolderName> {
        if is_safe_name(name) {
            Ok(Self(name.to_owned()))
        } else {
            Err(InvalidFolderName(name.to_owned()))
        }
    }

    /// Le nom, tel qu'il a été écrit.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Le nom d'un dossier est sûr : il a au moins un caractère qui n'est pas une espace, tient dans
/// 255 octets, n'est pas caché, n'a pas de séparateur, et n'est ni un dossier de pièces jointes ni
/// celui des dépendances. La seule règle des noms de dossiers : celle du nom saisi (retaillé) comme
/// celle du nom existant (gardé tel quel).
fn is_safe_name(name: &str) -> bool {
    !name.trim().is_empty()
        && name.len() <= MAX_NAME_BYTES
        && !name.starts_with('.')
        && !name.contains(['/', '\\', '\0'])
        && !name.to_lowercase().ends_with(ATTACHMENT_SUFFIX)
        && !name.eq_ignore_ascii_case(DEPENDENCY_FOLDER)
}

/// Un dossier de l'espace de travail, désigné par son chemin depuis la racine (l'espace de travail lui-même).
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Folder(Vec<FolderName>);

impl Folder {
    /// La racine : l'espace de travail lui-même.
    #[must_use]
    pub fn root() -> Self {
        Self(Vec::new())
    }

    /// Le dossier désigné par `a/b/c` ; la chaîne vide désigne la racine.
    ///
    /// # Errors
    ///
    /// [`InvalidFolderName`] (avec le chemin entier) si l'un des noms est refusé (chacun est lu tel
    /// quel, espaces autour comprises : `Matériel /Sous` n'est pas `Matériel/Sous`) ou si le chemin
    /// fait plus de 512 octets.
    pub fn parse(path: &str) -> Result<Self, InvalidFolderName> {
        if path.is_empty() {
            return Ok(Self::root());
        }
        if path.len() > MAX_PATH_BYTES {
            return Err(InvalidFolderName(path.to_owned()));
        }
        path.split(SEPARATOR)
            .map(|part| FolderName::existing(part).map_err(|_| InvalidFolderName(path.to_owned())))
            .collect::<Result<_, _>>()
            .map(Self)
    }

    /// Le sous-dossier `name` de ce dossier.
    #[must_use]
    pub fn join(&self, name: FolderName) -> Self {
        let mut names = self.0.clone();
        names.push(name);
        Self(names)
    }

    /// Le dossier qui contient celui-ci ; aucun pour la racine.
    #[must_use]
    pub fn parent(&self) -> Option<Self> {
        let (_, parent) = self.0.split_last()?;
        Some(Self(parent.to_vec()))
    }

    /// Le nom du dossier ; aucun pour la racine.
    #[must_use]
    pub fn name(&self) -> Option<&FolderName> {
        self.0.last()
    }

    /// Les noms des dossiers traversés depuis la racine.
    #[must_use]
    pub fn names(&self) -> &[FolderName] {
        &self.0
    }

    /// Ce dossier, ou le premier `Nom 2`, `Nom 3`… qui n'est pas pris (comme le Finder).
    /// La racine reste la racine.
    ///
    /// # Errors
    ///
    /// [`NoFreeNumber`] : les numéros de 2 à [`crate::free_number::LAST_NUMBER`] sont tous pris.
    pub fn deduplicated(
        self,
        mut is_taken: impl FnMut(&Self) -> bool,
    ) -> Result<Self, NoFreeNumber> {
        let (Some(parent), Some(name)) = (self.parent(), self.name()) else {
            return Ok(self);
        };
        if !is_taken(&self) {
            return Ok(self);
        }
        first_free(
            &self.to_path(),
            |n| parent.join(FolderName(format!("{} {n}", name.as_str()))),
            is_taken,
        )
    }

    /// Le chemin `a/b/c` ; vide pour la racine.
    #[must_use]
    pub fn to_path(&self) -> String {
        let names: Vec<&str> = self.0.iter().map(FolderName::as_str).collect();
        names.join("/")
    }
}

/// Les dossiers dans l'ordre de l'arbre : chaque dossier suivi de ses sous-dossiers,
/// les frères par ordre alphabétique sans tenir compte de la casse ni de la forme Unicode (la clé
/// de comparaison des noms, [`crate::comparison_key_of`]), puis par leur graphie.
#[must_use]
pub fn sort_for_display(mut folders: Vec<Folder>) -> Vec<Folder> {
    let key = |folder: &Folder| -> Vec<(String, String)> {
        folder
            .names()
            .iter()
            .map(|n| (n.comparison_key(), n.as_str().to_owned()))
            .collect()
    };
    folders.sort_by_cached_key(key);
    folders
}

/// Une note désignée par son dossier et son nom de fichier.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct NotePath {
    folder: Folder,
    name: FileName,
}

impl NotePath {
    /// La note `name` du dossier `folder`.
    #[must_use]
    pub fn new(folder: Folder, name: FileName) -> Self {
        Self { folder, name }
    }

    /// La note désignée par `a/b/note.md`, ou `note.md` à la racine.
    ///
    /// # Errors
    ///
    /// [`crate::InvalidFileName`] (avec le chemin entier) si le nom de fichier ou l'un des
    /// dossiers est refusé.
    pub fn parse(path: &str) -> Result<Self, crate::InvalidFileName> {
        let invalid = || crate::InvalidFileName(path.to_owned());
        let (folder, name) = match path.rsplit_once(SEPARATOR) {
            Some(("", _)) => return Err(invalid()),
            Some((folder, name)) => (Folder::parse(folder).map_err(|_| invalid())?, name),
            None => (Folder::root(), path),
        };
        let name = FileName::parse(name).map_err(|_| invalid())?;
        Ok(Self { folder, name })
    }

    /// Le dossier de la note.
    #[must_use]
    pub fn folder(&self) -> &Folder {
        &self.folder
    }

    /// Le nom de fichier de la note.
    #[must_use]
    pub fn name(&self) -> &FileName {
        &self.name
    }

    /// La même note sous un autre nom, dans le même dossier.
    #[must_use]
    pub fn renamed(&self, name: FileName) -> Self {
        Self::new(self.folder.clone(), name)
    }

    /// Le chemin `a/b/note.md` depuis la racine de l'espace de travail.
    #[must_use]
    pub fn to_path(&self) -> String {
        if self.folder == Folder::root() {
            self.name.as_str().to_owned()
        } else {
            format!("{}/{}", self.folder.to_path(), self.name.as_str())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_free_folder_keeps_its_name() {
        assert_eq!(
            folder("a/Projets").deduplicated(|_| false).unwrap(),
            folder("a/Projets")
        );
    }

    #[test]
    fn a_taken_folder_gets_the_first_free_number_like_the_finder() {
        let taken = [folder("a/Projets"), folder("a/Projets 2")];
        assert_eq!(
            folder("a/Projets")
                .deduplicated(|f| taken.contains(f))
                .unwrap(),
            folder("a/Projets 3")
        );
    }

    #[test]
    fn a_folder_whose_numbers_are_all_taken_is_refused() {
        let refused = folder("a/Projets").deduplicated(|_| true);
        assert_eq!(refused, Err(crate::NoFreeNumber("a/Projets".to_owned())));
    }

    #[test]
    fn the_root_is_never_renamed() {
        assert_eq!(
            Folder::root().deduplicated(|_| true).unwrap(),
            Folder::root()
        );
    }

    fn folder(path: &str) -> Folder {
        Folder::parse(path).unwrap()
    }

    #[test]
    fn an_existing_folder_name_keeps_its_edge_spaces() {
        for existing in ["Matériel ", " Matériel", "  Mat ériel  ", "Matériel\u{a0}"] {
            assert_eq!(FolderName::existing(existing).unwrap().as_str(), existing);
        }
        // Le nom saisi, lui, perd ses espaces autour : deux notions, deux noms.
        assert_eq!(FolderName::parse("Matériel ").unwrap().as_str(), "Matériel");
        assert_ne!(
            FolderName::existing("Matériel ").unwrap(),
            FolderName::existing("Matériel").unwrap()
        );
    }

    #[test]
    fn an_existing_folder_name_made_of_spaces_or_unsafe_is_refused() {
        for bad in [
            "",
            " ",
            "\t \u{a0}",
            ".git",
            ".git ",
            "a/b ",
            "a\\b",
            "x\0",
            "voyage.assets",
            "V.ASSETS",
            "node_modules",
            "Node_Modules",
        ] {
            assert_eq!(
                FolderName::existing(bad),
                Err(InvalidFolderName(bad.to_owned())),
                "{bad:?}"
            );
        }
    }

    #[test]
    fn an_existing_folder_name_is_hidden_by_its_own_first_character_only() {
        // Un espace avant le point : le Finder ne le cache pas, l'application non plus.
        assert!(FolderName::existing(" .caché").is_ok());
        // Une espace après `.assets` : ce n'est pas un dossier de pièces jointes.
        assert!(FolderName::existing("voyage.assets ").is_ok());
        assert!(FolderName::existing("node_modules ").is_ok());
    }

    #[test]
    fn an_existing_folder_name_is_at_most_255_bytes_spaces_included() {
        assert!(FolderName::existing(&format!("{} ", "a".repeat(254))).is_ok());
        assert!(FolderName::existing(&format!("{} ", "a".repeat(255))).is_err());
        assert!(FolderName::existing(&format!(" {}", "é".repeat(128))).is_err());
        assert!(FolderName::existing(&format!(" {}", "é".repeat(127))).is_ok());
    }

    #[test]
    fn a_path_keeps_the_edge_spaces_of_each_folder() {
        let path = "Matériel /Sous /Niveau 3 /Niveau 4 ";
        let folder = Folder::parse(path).unwrap();
        assert_eq!(folder.to_path(), path);
        assert_eq!(folder.names().len(), 4);
        assert_eq!(folder.name().unwrap().as_str(), "Niveau 4 ");
        assert_eq!(
            folder.parent().unwrap().to_path(),
            "Matériel /Sous /Niveau 3 "
        );
    }

    #[test]
    fn two_folders_that_differ_by_an_edge_space_stay_two_folders() {
        let (bare, spaced) = (folder("Matériel"), folder("Matériel "));
        assert_ne!(bare, spaced);
        assert!(!spaced.is_within(&bare) && !bare.is_within(&spaced));
        assert_eq!(
            spaced.moved(&folder("Matériel "), &folder("Archives")),
            folder("Archives")
        );
        assert_eq!(bare.moved(&folder("Matériel "), &folder("Archives")), bare);
        // Un nom libre ne les confond pas : `Matériel` pris laisse `Matériel ` libre, et inversement.
        let taken = [bare.clone()];
        assert_eq!(
            spaced.clone().deduplicated(|f| taken.contains(f)).unwrap(),
            spaced
        );
        let taken = [spaced.clone()];
        assert_eq!(
            bare.clone().deduplicated(|f| taken.contains(f)).unwrap(),
            bare
        );
    }

    #[test]
    fn a_path_with_a_blank_or_empty_folder_is_refused() {
        for bad in ["a/ /b", "a//b", " ", "a/ ", "/a", "a/"] {
            assert_eq!(
                Folder::parse(bad),
                Err(InvalidFolderName(bad.to_owned())),
                "{bad:?}"
            );
        }
    }

    #[test]
    fn a_note_path_keeps_the_edge_spaces_of_its_folders_and_its_file() {
        let path = "Matériel /Sous /Niveau 3 /Niveau 4 /ma note .md";
        let note = NotePath::parse(path).unwrap();
        assert_eq!(note.to_path(), path);
        assert_eq!(note.name().as_str(), "ma note .md");
        assert_eq!(
            note.folder().to_path(),
            "Matériel /Sous /Niveau 3 /Niveau 4 "
        );
        assert_ne!(
            note,
            NotePath::parse("Matériel/Sous/Niveau 3/Niveau 4/ma note.md").unwrap()
        );
        assert!(NotePath::parse(" ma note.md").is_ok());
    }

    #[test]
    fn a_folder_name_keeps_the_spelling_of_the_user() {
        assert_eq!(
            FolderName::parse("  Projets perso ").unwrap().as_str(),
            "Projets perso"
        );
    }

    #[test]
    fn unsafe_folder_names_are_refused() {
        for bad in [
            "",
            "  ",
            ".git",
            "a/b",
            "a\\b",
            "x\0",
            "voyage.assets",
            "V.ASSETS",
        ] {
            assert_eq!(
                FolderName::parse(bad),
                Err(InvalidFolderName(bad.to_owned())),
                "{bad:?}"
            );
        }
    }

    #[test]
    fn a_dependency_folder_is_not_a_folder_of_the_workspace() {
        for dependencies in ["node_modules", "Node_Modules"] {
            assert_eq!(
                FolderName::parse(dependencies),
                Err(InvalidFolderName(dependencies.to_owned())),
                "{dependencies:?}"
            );
        }
    }

    #[test]
    fn a_refused_folder_name_says_so() {
        assert_eq!(
            InvalidFolderName(".git".into()).to_string(),
            "nom de dossier invalide : « .git »"
        );
    }

    #[test]
    fn the_empty_path_is_the_root() {
        assert_eq!(folder(""), Folder::root());
        assert_eq!(Folder::root().to_path(), "");
        assert_eq!(Folder::root().parent(), None);
        assert_eq!(Folder::root().name(), None);
    }

    #[test]
    fn a_nested_folder_is_read_and_written_as_a_path() {
        let nested = folder("Travail/Réunions");
        assert_eq!(nested.to_path(), "Travail/Réunions");
        assert_eq!(nested.parent(), Some(folder("Travail")));
        assert_eq!(nested.name().map(FolderName::as_str), Some("Réunions"));
        assert_eq!(nested.names().len(), 2);
    }

    #[test]
    fn a_path_with_a_bad_part_is_refused_whole() {
        for bad in ["a//b", "a/../b", "/a", "a/", "a/x.assets"] {
            assert_eq!(Folder::parse(bad), Err(InvalidFolderName(bad.to_owned())));
        }
    }

    #[test]
    fn a_sub_folder_is_joined_to_its_parent() {
        let name = FolderName::parse("b").unwrap();
        assert_eq!(folder("a").join(name), folder("a/b"));
    }

    #[test]
    fn a_folder_is_within_itself_and_its_ancestors_only() {
        assert!(folder("a/b").is_within(&folder("a/b")));
        assert!(folder("a/b").is_within(&folder("a")));
        assert!(folder("a/b").is_within(&Folder::root()));
        assert!(!folder("a").is_within(&folder("a/b")));
        assert!(!folder("ab").is_within(&folder("a")));
    }

    #[test]
    fn moving_a_folder_moves_what_it_contains() {
        let (from, to) = (folder("a"), folder("x/y"));
        assert_eq!(folder("a/b").moved(&from, &to), folder("x/y/b"));
        assert_eq!(folder("a").moved(&from, &to), folder("x/y"));
        assert_eq!(folder("c").moved(&from, &to), folder("c"));
    }

    #[test]
    fn folders_are_shown_as_a_tree_in_alphabetical_order() {
        let sorted = sort_for_display(vec![
            folder("b"),
            folder("A/z"),
            folder("a"),
            folder("A"),
            folder("A/b"),
        ]);
        let paths: Vec<String> = sorted.iter().map(Folder::to_path).collect();
        assert_eq!(paths, ["A", "A/b", "A/z", "a", "b"]);
    }

    #[test]
    fn a_note_path_is_read_and_written() {
        let note = NotePath::parse("Travail/Réunions/lundi.md").unwrap();
        assert_eq!(note.folder(), &folder("Travail/Réunions"));
        assert_eq!(note.name().as_str(), "lundi.md");
        assert_eq!(note.to_path(), "Travail/Réunions/lundi.md");
        let at_root = NotePath::parse("idee.md").unwrap();
        assert_eq!(at_root.folder(), &Folder::root());
        assert_eq!(at_root.to_path(), "idee.md");
    }

    #[test]
    fn a_renamed_note_stays_in_its_folder() {
        let note = NotePath::parse("a/x.md").unwrap();
        let renamed = note.renamed(FileName::parse("y.md").unwrap());
        assert_eq!(renamed.to_path(), "a/y.md");
    }

    #[test]
    fn a_dangerous_note_path_is_refused_whole() {
        for bad in [
            "../secret.md",
            "a/../b.md",
            ".cache/a.md",
            "a/b.txt",
            "/a.md",
            "",
        ] {
            assert_eq!(
                NotePath::parse(bad),
                Err(crate::InvalidFileName(bad.to_owned())),
                "{bad:?}"
            );
        }
    }

    #[test]
    fn a_folder_name_is_at_most_255_bytes() {
        // Deux octets par « é » : la longueur compte en octets, pas en caractères.
        assert!(FolderName::parse(&"a".repeat(255)).is_ok());
        assert!(FolderName::parse(&"a".repeat(256)).is_err());
        assert!(FolderName::parse(&"é".repeat(127)).is_ok());
        assert!(FolderName::parse(&"é".repeat(128)).is_err());
    }

    #[test]
    fn a_folder_path_is_at_most_512_bytes() {
        let path = |depth: usize| vec!["abcdefg"; depth].join("/");
        // 63 noms de 7 octets et 62 barres : 503 octets ; un nom de 8 et sa barre font 512.
        assert_eq!(path(63).len(), 503);
        let longest = Folder::parse(&format!("{}/abcdefgh", path(63))).unwrap();
        assert_eq!(longest.to_path().len(), 512);
        assert!(Folder::parse(&format!("{}/abcdefghi", path(63))).is_err());
        assert!(Folder::parse(&path(65)).is_err());
    }

    #[test]
    fn a_note_path_is_bounded_by_its_folder() {
        let path = |depth: usize| vec!["abcdefg"; depth].join("/");
        assert!(NotePath::parse(&format!("{}/note.md", path(65))).is_err());
        assert!(NotePath::parse(&format!("{}/note.md", path(5))).is_ok());
    }
}
