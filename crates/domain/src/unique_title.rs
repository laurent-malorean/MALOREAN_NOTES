//! Un titre est unique dans son dossier (fiche 0117) : un contenu qui arrive dans un dossier où un
//! autre porte déjà son titre reçoit un numéro, `Titre 2`, `Titre 3`… (comme `Nom 2` pour un
//! dossier). Deux titres sont les mêmes quand leur nom de fichier est le même : sans tenir compte
//! des majuscules, des accents ni de la ponctuation, comme la règle du nom de fichier.

use std::collections::HashSet;

use crate::free_number::{NoFreeNumber, first_free};
use crate::title::{Title, displayed_title_of_note, retitled};
use crate::{FileName, attachments::relink};

/// Les titres déjà pris dans un dossier : le titre affiché de chaque contenu, et le nom de chaque
/// fichier (un nom pris l'est même quand le titre du fichier est autre).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct TakenTitles(HashSet<String>);

impl TakenTitles {
    /// Le contenu `content`, dans le fichier `name`, prend son titre et son nom.
    pub fn add_note(&mut self, content: &str, name: &FileName) {
        self.0.insert(key(&displayed_title_of_note(content, name)));
        self.add_name(name);
    }

    /// Le fichier (ou le dossier, nommé comme un fichier) `name` prend son nom.
    pub fn add_name(&mut self, name: &FileName) {
        self.0.insert(key(name.stem()));
    }

    /// Vrai si `title` est déjà pris.
    #[must_use]
    pub fn contains(&self, title: &str) -> bool {
        self.0.contains(&key(title))
    }

    /// Ce titre, ou le premier `Titre 2`, `Titre 3`… qui n'est pas pris.
    ///
    /// # Errors
    ///
    /// [`NoFreeNumber`] : les numéros de 2 à [`crate::free_number::LAST_NUMBER`] sont tous pris.
    pub fn numbered(&self, title: &str) -> Result<String, NoFreeNumber> {
        if !self.contains(title) {
            return Ok(title.to_owned());
        }
        first_free(
            title,
            |n| format!("{title} {n}"),
            |candidate| self.contains(candidate),
        )
    }
}

/// Ce que devient un contenu qui arrive dans un dossier : son texte et son nom de fichier.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Arrival {
    /// Le texte, dont le titre `#` a peut-être reçu un numéro (liens vers les pièces jointes
    /// suivis).
    pub content: String,
    /// Le nom de fichier, qui suit le titre numéroté.
    pub name: FileName,
}

/// Le contenu `content`, de nom `name`, arrivant dans un dossier où `taken` titres sont pris : tel
/// quel si son titre et son nom sont libres. Un titre pris reçoit le premier titre numéroté libre :
/// une note dont le titre `#` est pris le change dans son texte ; une note sans titre `#` (celui de
/// son fichier) et un canvas (dont le titre est son nom) ne changent que de nom de fichier. Un nom
/// pris, sous un titre libre, reçoit le premier suffixe `-2`, `-3`… libre.
///
/// # Errors
///
/// [`NoFreeNumber`] : aucun numéro libre pour le titre ou le nom.
pub fn arrival(
    content: &str,
    name: &FileName,
    taken: &TakenTitles,
) -> Result<Arrival, NoFreeNumber> {
    let title = displayed_title_of_note(content, name);
    if !taken.contains(&title) {
        return arrival_by_name(content, name, taken);
    }
    let (content, new_name) = numbered_arrival(content, name, &taken.numbered(&title)?);
    Ok(Arrival {
        content: relink(&content, name, &new_name),
        name: new_name,
    })
}

/// Comme [`arrival`], sans toucher au titre : seul le nom, s'il est pris, reçoit le premier suffixe
/// `-2`, `-3`… libre. Pour ce dont le titre peut se répéter (fiches d'un CRM, événements d'un agenda
/// 12).
///
/// # Errors
///
/// [`NoFreeNumber`] : aucun numéro libre pour le nom.
pub fn arrival_by_name(
    content: &str,
    name: &FileName,
    taken: &TakenTitles,
) -> Result<Arrival, NoFreeNumber> {
    let free = name
        .clone()
        .deduplicated(|candidate| taken.contains(candidate.stem()))?;
    Ok(Arrival {
        content: relink(content, name, &free),
        name: free,
    })
}

/// Le texte et le nom d'un contenu qui prend le titre `numbered`.
fn numbered_arrival(content: &str, name: &FileName, numbered: &str) -> (String, FileName) {
    if name.is_canvas() {
        (content.to_owned(), FileName::canvas_from_title(numbered))
    } else if Title::of(content).is_some() {
        let content = retitled(content, numbered);
        let new_name = FileName::from_title(Title::of(&content).as_ref());
        (content, new_name)
    } else {
        (content.to_owned(), FileName::from_text(numbered))
    }
}

/// La clé de comparaison d'un titre : son nom de fichier sans extension.
fn key(title: &str) -> String {
    FileName::from_text(title).stem().to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(text: &str) -> FileName {
        FileName::parse(text).unwrap()
    }

    fn taken(notes: &[(&str, &str)]) -> TakenTitles {
        let mut taken = TakenTitles::default();
        for (file, content) in notes {
            taken.add_note(content, &name(file));
        }
        taken
    }

    #[test]
    fn a_title_whose_numbers_are_all_taken_is_refused() {
        let mut titles = taken(&[("plan.md", "# Plan")]);
        for n in 2..=crate::free_number::LAST_NUMBER {
            titles.add_name(&name(&format!("plan-{n}.md")));
        }
        assert_eq!(
            titles.numbered("Plan"),
            Err(crate::NoFreeNumber("Plan".to_owned()))
        );
        let refused = arrival("# Plan", &name("autre.md"), &titles);
        assert_eq!(refused, Err(crate::NoFreeNumber("Plan".to_owned())));
        let by_name = arrival_by_name("# Plan", &name("plan.md"), &titles);
        assert_eq!(by_name, Err(crate::NoFreeNumber("plan.md".to_owned())));
    }

    #[test]
    fn a_free_title_is_kept() {
        assert_eq!(taken(&[("a.md", "# A")]).numbered("B").unwrap(), "B");
    }

    #[test]
    fn a_taken_title_gets_the_first_free_number() {
        let titles = taken(&[("a.md", "# Cahier"), ("b.md", "# Cahier 2")]);
        assert_eq!(titles.numbered("Cahier").unwrap(), "Cahier 3");
    }

    #[test]
    fn titles_compare_without_case_accents_or_punctuation() {
        let titles = taken(&[("a.md", "# Idée du jour")]);
        assert!(titles.contains("IDEE DU JOUR"));
        assert!(titles.contains("idee, du jour !"));
        assert!(!titles.contains("Idée du lendemain"));
    }

    #[test]
    fn a_file_name_is_taken_even_when_its_title_is_another() {
        let titles = taken(&[("cahier-2.md", "# Cahier")]);
        assert!(titles.contains("Cahier"));
        assert!(titles.contains("Cahier 2"));
        assert_eq!(titles.numbered("Cahier").unwrap(), "Cahier 3");
    }

    #[test]
    fn a_note_without_title_takes_the_title_of_its_file() {
        let titles = taken(&[("Mon Fichier.md", "texte")]);
        assert!(titles.contains("mon fichier"));
    }

    #[test]
    fn an_added_name_is_taken() {
        let mut titles = TakenTitles::default();
        titles.add_name(&name("clients.md"));
        assert!(titles.contains("Clients"));
    }

    #[test]
    fn a_free_note_arrives_unchanged() {
        let arrived = arrival("# Idée", &name("idee.md"), &taken(&[("a.md", "# A")])).unwrap();
        assert_eq!(arrived.content, "# Idée");
        assert_eq!(arrived.name, name("idee.md"));
    }

    #[test]
    fn a_note_with_a_taken_title_gets_a_numbered_title_and_name() {
        let titles = taken(&[("idee.md", "# Idée")]);
        let arrived = arrival("# Idée\ntexte", &name("idee.md"), &titles).unwrap();
        assert_eq!(arrived.content, "# Idée 2\ntexte");
        assert_eq!(arrived.name, name("idee-2.md"));
    }

    #[test]
    fn the_header_and_attachment_links_follow() {
        let titles = taken(&[("v.md", "# Voyage")]);
        let arrived = arrival(
            "---\npinned: true\n---\n# Voyage\n![vue](voyage.assets/vue.png)",
            &name("voyage.md"),
            &titles,
        )
        .unwrap();
        assert_eq!(
            arrived.content,
            "---\npinned: true\n---\n# Voyage 2\n![vue](voyage-2.assets/vue.png)"
        );
    }

    #[test]
    fn a_note_without_title_only_changes_its_file_name() {
        let titles = taken(&[("import.md", "texte")]);
        let arrived = arrival("autre texte", &name("import.md"), &titles).unwrap();
        assert_eq!(arrived.content, "autre texte");
        assert_eq!(arrived.name, name("import-2.md"));
    }

    #[test]
    fn a_taken_file_name_under_a_free_title_gets_a_suffix() {
        let titles = taken(&[("a.md", "# Autre")]);
        let arrived = arrival("# Mien\n![v](a.assets/v.png)", &name("a.md"), &titles).unwrap();
        assert_eq!(arrived.content, "# Mien\n![v](a-2.assets/v.png)");
        assert_eq!(arrived.name, name("a-2.md"));
    }

    #[test]
    fn by_name_only_the_file_name_changes_even_when_the_title_is_taken() {
        let mut titles = TakenTitles::default();
        titles.add_note("# Salon", &name("salon.md"));
        let arrived = arrival_by_name("# Salon\n", &name("autre.md"), &titles).unwrap();
        assert_eq!(arrived.name, name("autre.md"));
        assert_eq!(arrived.content, "# Salon\n");
        let taken_name = arrival_by_name("# Salon\n", &name("salon.md"), &titles).unwrap();
        assert_eq!(taken_name.name, name("salon-2.md"));
    }

    #[test]
    fn a_new_untitled_note_becomes_untitled_with_a_number() {
        let titles = taken(&[("sans-titre.md", ""), ("sans-titre-2.md", "")]);
        let arrived = arrival("", &name("sans-titre.md"), &titles).unwrap();
        assert_eq!(arrived.content, "");
        assert_eq!(arrived.name, name("sans-titre-3.md"));
    }

    #[test]
    fn a_canvas_only_changes_its_file_name() {
        let titles = taken(&[("plan.canvas", "{}")]);
        let arrived = arrival("{}", &name("plan.canvas"), &titles).unwrap();
        assert_eq!(arrived.content, "{}");
        assert_eq!(arrived.name, name("plan-2.canvas"));
    }

    #[test]
    fn a_note_and_a_canvas_of_the_same_title_collide() {
        let titles = taken(&[("plan.canvas", "{}")]);
        let arrived = arrival("# Plan", &name("plan.md"), &titles).unwrap();
        assert_eq!(arrived.name, name("plan-2.md"));
    }
}
