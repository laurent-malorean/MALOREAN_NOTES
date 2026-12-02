//! La résolution des liens et le lien à écrire donnent exactement ce que donnait le parcours de tous
//! les contenus, un par un (fiche 0160) : une référence naïve, écrite ici, sert d'étalon.

use proptest::prelude::*;

use super::*;

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

/// Un contenu de l'étalon : son chemin, le titre donné, et s'il est un cahier de recherche.
type Content<'a> = (&'a str, &'a str, bool);

/// Un contenu de l'étalon, tel que le parcours le voyait.
struct Item {
    path: NotePath,
    written: String,
    name: Vec<String>,
    folder: Vec<String>,
    canvas: bool,
    notebook: bool,
}

/// Le parcours de tous les contenus, tel qu'il se faisait avant l'index par nom.
struct Naive {
    entries: Vec<Item>,
}

impl Naive {
    fn new(contents: &[Content<'_>]) -> Self {
        let entries = contents
            .iter()
            .map(|(text, title, notebook)| {
                let path = path(text);
                let canvas = path.name().is_canvas();
                let written = if canvas {
                    format!("{}.canvas", path.name().stem())
                } else {
                    (*title).to_owned()
                };
                let name = if canvas {
                    folded(path.name().stem())
                } else {
                    folded(&written)
                };
                let folder = path
                    .folder()
                    .names()
                    .iter()
                    .map(|name| folded(name.as_str()).join(" "))
                    .collect();
                Item {
                    path,
                    written,
                    name,
                    folder,
                    canvas,
                    notebook: *notebook,
                }
            })
            .collect();
        Self { entries }
    }

    fn matching(&self, name: &[String], folder: Option<&[String]>, canvas: bool) -> Vec<NotePath> {
        self.entries
            .iter()
            .filter(|e| {
                e.canvas == canvas && e.name == name && folder.is_none_or(|f| e.folder == f)
            })
            .map(|e| e.path.clone())
            .collect()
    }

    fn name(&self, target: &str, source: Option<&NotePath>) -> Resolution {
        let target = Target::parse(target);
        let mut found = self.matching(&target.name, target.folder.as_deref(), target.canvas);
        if found.is_empty() && target.folder.is_some() {
            found = self.matching(&target.whole, None, target.canvas);
        }
        match found.as_slice() {
            [] => Resolution::Missing,
            [only] => Resolution::Found(only.clone()),
            _ => match source.filter(|source| found.contains(source)) {
                Some(own) => Resolution::Found(own.clone()),
                None => Resolution::Ambiguous(found),
            },
        }
    }

    fn resolve(&self, target: &str, source: Option<&NotePath>) -> Resolution {
        let named = self.name(target, source);
        if named != Resolution::Missing {
            return named;
        }
        let Some((notebook, number)) = entry_number_in(target) else {
            return Resolution::Missing;
        };
        match self.name(notebook, source) {
            Resolution::Found(path)
                if self.entries.iter().any(|e| e.notebook && e.path == path) =>
            {
                Resolution::Entry {
                    notebook: path,
                    number,
                }
            }
            ambiguous @ Resolution::Ambiguous(_) => ambiguous,
            _ => Resolution::Missing,
        }
    }

    fn written(&self, path: &NotePath) -> Option<String> {
        let entry = self.entries.iter().find(|e| e.path == *path)?;
        let qualified = format!("{}/{}", path.folder().to_path(), entry.written);
        Some(
            if self.resolve(&entry.written, None) == Resolution::Found(path.clone()) {
                entry.written.clone()
            } else {
                qualified
            },
        )
    }
}

fn real(contents: &[Content<'_>]) -> LinkIndex {
    LinkIndex::new(
        contents
            .iter()
            .map(|(text, title, _)| (path(text), (*title).to_owned())),
    )
    .with_notebooks(
        contents
            .iter()
            .filter(|(_, _, notebook)| *notebook)
            .map(|(text, _, _)| path(text)),
    )
}

fn same_everywhere(contents: &[Content<'_>], targets: &[&str]) {
    let (real, naive) = (real(contents), Naive::new(contents));
    let sources: Vec<Option<NotePath>> = std::iter::once(None)
        .chain(contents.iter().map(|(text, _, _)| Some(path(text))))
        .chain([Some(path("absente.md"))])
        .collect();
    for target in targets {
        for source in &sources {
            let (got, expected) = match source {
                Some(source) => (
                    real.resolve_from(target, source),
                    naive.resolve(target, Some(source)),
                ),
                None => (real.resolve(target), naive.resolve(target, None)),
            };
            assert_eq!(got, expected, "cible {target:?}, source {source:?}");
        }
    }
    for (text, _, _) in contents {
        assert_eq!(
            real.written(&path(text)),
            naive.written(&path(text)),
            "{text}"
        );
    }
    assert_eq!(real.written(&path("absente.md")), None);
}

const WORKSPACE: &[Content<'static>] = &[
    ("a.md", "Courses", false),
    ("Vieux/b.md", "Courses", false),
    ("Vieux/Archives/c.md", "Courses", false),
    ("Cuisine/crepes.md", "Recette de crêpes", false),
    ("Cuisine/galettes.md", "RECETTE DE CRÊPES", false),
    ("Oui.md", "Oui/Non", false),
    ("Oui/Non.md", "Autre", false),
    ("Labo/levures.md", "Levures", true),
    ("Labo/Vieux/levures.md", "Levures", true),
    ("Plan du projet.canvas", "Sans titre", false),
    ("Idées/Plan.canvas", "", false),
    ("B/Plan.canvas", "", false),
    ("plan.md", "Plan du projet", false),
    ("rapport.md", "rapport.canvas", false),
    ("Équipe/Été.md", "Été  2026", false),
    ("vide.md", "", false),
];

const TARGETS: &[&str] = &[
    "Courses",
    "courses",
    "/Courses",
    "Vieux/Courses",
    "vieux / COURSES",
    "Vieux/Archives/Courses",
    "Autre/Courses",
    "recette de crepes",
    "Cuisine/Recette de crêpes",
    "Oui/Non",
    "Autre",
    "Levures",
    "Levures#0007",
    "Labo/Levures#0003",
    "Courses#0001",
    "Absente#0002",
    "Levures#abc",
    "Levures#",
    "Plan du projet.canvas",
    "plan DU projet.CANVAS",
    "Plan.canvas",
    "B/Plan.canvas",
    "Idées/Plan.canvas",
    "Plan du projet",
    "Plan",
    "rapport.canvas",
    "rapport",
    "ete 2026",
    "Équipe/Été 2026",
    ".canvas",
    "",
    "   ",
];

#[test]
fn a_rich_workspace_resolves_and_writes_exactly_as_the_full_scan_did() {
    same_everywhere(WORKSPACE, TARGETS);
}

#[test]
fn a_workspace_without_content_resolves_nothing() {
    same_everywhere(&[], TARGETS);
}

proptest! {
    #[test]
    fn any_small_workspace_resolves_and_writes_exactly_as_the_full_scan_did(
        picks in proptest::collection::vec(
            (0usize..6, 0usize..4, 0usize..5, proptest::bool::ANY), 1..9),
        target_picks in proptest::collection::vec((0usize..4, 0usize..5, 0usize..4), 1..8),
    ) {
        const FOLDERS: [&str; 4] = ["", "A/", "A/b/", "É/"];
        const TITLES: [&str; 6] = ["Plan", "plan", "Plàn", "Plan 2", "A/Plan", "plan.canvas"];
        const KINDS: [&str; 5] = [".md", ".md", ".canvas", ".md", ".canvas"];
        // Chaque contenu a un nom de fichier propre : deux chemins ne sont jamais identiques.
        let contents: Vec<(String, String, bool)> = picks
            .iter()
            .enumerate()
            .map(|(i, (title, folder, kind, notebook))| (
                format!("{}n{i}{}", FOLDERS[*folder], KINDS[*kind]),
                TITLES[*title].to_owned(),
                *notebook && KINDS[*kind] == ".md",
            ))
            .collect();
        let contents: Vec<Content<'_>> = contents
            .iter()
            .map(|(p, t, n)| (p.as_str(), t.as_str(), *n))
            .collect();
        let targets: Vec<String> = target_picks
            .iter()
            .map(|(folder, title, suffix)| format!(
                "{}{}{}",
                ["", "A/", "a / B/", "É/"][*folder],
                ["Plan", "plan", "n0", "Plan 2", "A/Plan"][*title],
                ["", ".canvas", "#0003", "#x"][*suffix],
            ))
            .collect();
        same_everywhere(&contents, &targets.iter().map(String::as_str).collect::<Vec<_>>());
    }
}
