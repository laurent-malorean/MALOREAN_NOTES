//! La documentation des outils (`doc/mcp/`) dit les mêmes outils que le catalogue (fiche 0148) : le
//! nombre annoncé, la liste de `README.md` et un titre `## \`outil\`` dans la page de chaque outil.
//! Les pages sont lues à la compilation (`include_str!`) : un test ne lit pas le disque.

use std::collections::BTreeSet;

use domain::app_tools::AppTool;

macro_rules! page {
    ($name:literal) => {
        (
            $name,
            include_str!(concat!(
                env!("CARGO_MANIFEST_DIR"),
                "/../../doc/mcp/",
                $name
            )),
        )
    };
}

const README: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../doc/mcp/README.md"
));

/// Les pages de `doc/mcp/`, une par partie ; `README.md` doit toutes les lier (un test le vérifie).
const PAGES: [(&str, &str); 17] = [
    page!("agenda-12.md"),
    page!("cahier-de-recherche.md"),
    page!("canvas.md"),
    page!("carte-mentale.md"),
    page!("crm.md"),
    page!("dossiers.md"),
    page!("espaces-de-travail-et-ecran.md"),
    page!("etiquettes-et-epingles.md"),
    page!("favoris.md"),
    page!("historique.md"),
    page!("in-out.md"),
    page!("inbox.md"),
    page!("modeles.md"),
    page!("notes.md"),
    page!("pieces-jointes.md"),
    page!("recherche.md"),
    page!("reporting.md"),
];

/// Les outils que la liste de `README.md` donne : `- [`outil`](page.md#outil) : …`, avec la page de chacun.
fn listed() -> Vec<(String, String)> {
    README
        .lines()
        .filter_map(|line| {
            let rest = line.strip_prefix("- [`")?;
            let (name, rest) = rest.split_once("`](")?;
            let (target, _) = rest.split_once(')')?;
            let (page, anchor) = target.split_once('#')?;
            assert_eq!(anchor, name, "l'ancre de `{name}` dans README.md");
            Some((name.to_owned(), page.to_owned()))
        })
        .collect()
}

/// Les titres `## `outil`` d'une page.
fn headings(page: &str) -> BTreeSet<&str> {
    page.lines()
        .filter_map(|line| line.strip_prefix("## `")?.strip_suffix('`'))
        .collect()
}

fn catalog_names() -> BTreeSet<&'static str> {
    AppTool::ALL.iter().map(|tool| tool.name()).collect()
}

#[test]
fn the_readme_lists_exactly_the_tools_of_the_catalog_once_each() {
    let names: Vec<String> = listed().into_iter().map(|(name, _)| name).collect();
    let unique: BTreeSet<&str> = names.iter().map(String::as_str).collect();
    assert_eq!(names.len(), unique.len(), "un outil listé deux fois");
    assert_eq!(unique, catalog_names());
}

#[test]
fn the_readme_announces_the_number_of_tools_of_the_catalog() {
    let count = AppTool::ALL.len();
    assert!(
        README.contains(&format!("Le serveur compte **{count} outils**")),
        "README.md annonce un autre nombre d'outils que les {count} du catalogue"
    );
    assert!(
        README.contains(&format!("`tools/list` (les {count} outils")),
        "README.md, « Le protocole » : les {count} outils"
    );
}

#[test]
fn every_page_of_the_tools_is_linked_by_the_readme_and_describes_each_of_its_tools() {
    let linked: BTreeSet<String> = listed().into_iter().map(|(_, page)| page).collect();
    let pages: BTreeSet<String> = PAGES.iter().map(|(name, _)| (*name).to_owned()).collect();
    assert_eq!(
        linked, pages,
        "les pages liées par README.md et celles que ce test lit (PAGES) diffèrent"
    );
    for (name, page) in listed() {
        let text = PAGES.iter().find(|(file, _)| *file == page).unwrap().1;
        assert!(
            headings(text).contains(name.as_str()),
            "{page} n'a pas de titre « ## `{name}` »"
        );
    }
}

#[test]
fn the_pages_describe_no_tool_the_catalog_does_not_have() {
    let catalog = catalog_names();
    for (file, page) in PAGES {
        for heading in headings(page) {
            assert!(
                catalog.contains(heading),
                "{file} décrit « {heading} », qui n'est pas un outil du catalogue"
            );
        }
    }
}

#[test]
fn the_tools_are_read_from_a_readme_line_with_its_anchor() {
    let tools = listed();
    assert!(tools.contains(&("search_notes".to_owned(), "recherche.md".to_owned())));
    assert_eq!(tools.len(), AppTool::ALL.len());
}
