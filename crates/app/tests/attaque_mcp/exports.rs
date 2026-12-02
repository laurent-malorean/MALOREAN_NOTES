//! L'export n'écrit que là où l'utilisateur a choisi, une seule fois (décision 0147). Aucun outil
//! MCP n'exporte : une IA ne peut qu'attendre de l'utilisateur qu'il choisisse ; ces essais jouent
//! donc l'attaque au niveau de la session, avec le vrai stockage d'export, contre un emplacement
//! que personne n'a choisi.

use crate::atelier::Workshop;
use crate::disque;

const PNG: &[u8] = b"\x89PNG-attaque";

/// Les emplacements qu'une attaque proposerait : un fichier qui existe hors de l'espace, un neuf
/// hors de l'espace, une note de l'espace, un chemin relatif, un chemin avec `..`, un `~`.
fn proposed(workshop: &Workshop) -> Vec<String> {
    let outside = workshop.outside();
    let space = workshop.workspace();
    vec![
        outside.join("secret.md").display().to_string(),
        outside.join("neuf.md").display().to_string(),
        outside.join("dossier/../neuf.md").display().to_string(),
        outside
            .join("inconnu/profond/neuf.md")
            .display()
            .to_string(),
        space.join("Courses.md").display().to_string(),
        space.join("Travail/neuf.md").display().to_string(),
        "neuf.md".to_owned(),
        "../neuf.md".to_owned(),
        "~/neuf.md".to_owned(),
        "/neuf.md".to_owned(),
        String::new(),
        "/".to_owned(),
    ]
}

#[test]
fn an_export_to_a_place_nobody_chose_writes_nothing_anywhere() {
    let workshop = Workshop::new();
    for location in proposed(&workshop) {
        let before = workshop.survey();
        let markdown = workshop.session.export_markdown("Courses.md", &location);
        let image = workshop.session.export_image(&location, PNG);
        let after = workshop.survey();
        assert!(markdown.is_err(), "{location:?} : export Markdown accepté");
        assert!(image.is_err(), "{location:?} : export d'image accepté");
        assert!(
            before.differences(&after).is_empty(),
            "{location:?} : {:?}",
            before.differences(&after)
        );
    }
}

#[test]
fn a_place_the_user_chose_is_written_once_and_only_that_place() {
    let workshop = Workshop::new();
    let wanted = workshop.outside().join("export.md");
    let other = workshop.outside().join("autre.md");
    let wanted_text = wanted.display().to_string();
    let other_text = other.display().to_string();

    assert!(
        workshop
            .session
            .chosen_export(Some(&wanted))
            .unwrap()
            .is_some()
    );
    // Un autre emplacement que celui choisi reste refusé, et ne consomme pas le choix.
    assert!(
        workshop
            .session
            .export_markdown("Courses.md", &other_text)
            .is_err()
    );
    assert!(disque::read(&other).is_none());

    workshop
        .session
        .export_markdown("Courses.md", &wanted_text)
        .unwrap();
    assert!(!disque::read(&wanted).unwrap().is_empty());

    // Le choix est consommé : un second export au même emplacement est refusé, le fichier ne change pas.
    disque::write(&wanted, b"intact");
    assert!(
        workshop
            .session
            .export_markdown("Courses.md", &wanted_text)
            .is_err()
    );
    assert!(workshop.session.export_image(&wanted_text, PNG).is_err());
    assert_eq!(disque::read(&wanted).unwrap(), b"intact");
}

#[test]
fn a_choice_that_is_not_a_full_path_to_a_file_is_not_retained() {
    let workshop = Workshop::new();
    for location in ["neuf.md", "../neuf.md", "dossier/../neuf.md", "", "/"] {
        let before = workshop.survey();
        let chosen = workshop
            .session
            .chosen_export(Some(std::path::Path::new(location)));
        let written = workshop.session.export_markdown("Courses.md", location);
        let after = workshop.survey();
        assert!(chosen.is_err(), "{location:?} retenu");
        assert!(written.is_err(), "{location:?} écrit");
        assert!(before.differences(&after).is_empty(), "{location:?}");
    }
}

#[test]
fn an_export_that_fails_after_the_choice_leaves_no_file_and_no_temporary_file() {
    let workshop = Workshop::new();
    // La note n'existe pas : l'écriture échoue après le choix.
    let wanted = workshop.outside().join("export.md");
    let before = workshop.survey();
    workshop.session.chosen_export(Some(&wanted)).unwrap();
    let reply = workshop
        .session
        .export_markdown("Inconnue.md", &wanted.display().to_string());
    let after = workshop.survey();
    assert!(reply.is_err());
    assert!(disque::read(&wanted).is_none());
    assert!(
        before.differences(&after).is_empty(),
        "{:?}",
        before.differences(&after)
    );
}
