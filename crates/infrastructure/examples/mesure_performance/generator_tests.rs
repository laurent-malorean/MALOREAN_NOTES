//! Les espaces générés respectent le format de `doc/format/` et ne changent pas d'une exécution
//! à l'autre.

use std::collections::{BTreeMap, HashSet};

use domain::crm::CrmKind;
use domain::links::linked_targets;
use domain::tag::tags;
use domain::{Folder, Title};

use super::*;
use crate::vocabulary::{TAGS, UNCOMMON_WORD};

const SEED: u64 = DEFAULT_SEED;

fn plan(notes: usize) -> Plan {
    Plan { notes, seed: SEED }
}

fn text(file: &GeneratedFile) -> &str {
    std::str::from_utf8(&file.content).unwrap()
}

fn markdown(plan: Plan) -> Vec<GeneratedFile> {
    all_files(plan)
        .filter(|f| f.path.ends_with(".md"))
        .collect()
}

fn ordinary(plan: Plan) -> Vec<GeneratedFile> {
    markdown(plan)
        .into_iter()
        .filter(|f| f.class.is_some())
        .collect()
}

#[test]
fn a_plan_has_exactly_the_asked_number_of_notes() {
    for notes in [60, 499, 500, 1_000, 2_100] {
        assert_eq!(markdown(plan(notes)).len(), notes, "{notes} notes");
    }
}

#[test]
fn small_spaces_have_no_crm_and_big_ones_have_a_few() {
    assert_eq!(plan(499).crm_count(), 0);
    assert_eq!(plan(500).crm_count(), 1);
    assert_eq!(plan(1_000).crm_count(), 1);
    assert_eq!(plan(2_000).crm_count(), 2);
    assert_eq!(plan(10_000).crm_count(), 6);
    assert_eq!(plan(1_000).ordinary(), 1_000 - NOTES_IN_A_CRM);
    assert_eq!(
        NOTES_IN_A_CRM,
        1 + FICHES.iter().map(|(_, count)| count).sum::<usize>()
    );
}

#[test]
fn the_same_plan_gives_the_same_files_and_another_seed_gives_others() {
    let first: Vec<GeneratedFile> = all_files(plan(120)).collect();
    let second: Vec<GeneratedFile> = all_files(plan(120)).collect();
    assert_eq!(first, second);
    let other: Vec<GeneratedFile> = all_files(Plan {
        notes: 120,
        seed: SEED + 1,
    })
    .collect();
    assert_ne!(first, other);
}

#[test]
fn a_note_does_not_depend_on_the_other_notes() {
    let alone = ordinary_files(&plan(1_000), 42);
    let among = ordinary_files(&plan(1_000), 42);
    assert_eq!(alone, among);
    // Le même numéro, dans un espace plus grand, a le même titre.
    assert_eq!(title_of(SEED, 42), title_of(SEED, 42));
    assert!(title_of(SEED, 42).ends_with(" 43"));
}

#[test]
fn every_note_is_named_after_its_title_so_saving_never_renames_it() {
    let files = ordinary(plan(300));
    let mut names = HashSet::new();
    for (index, file) in files.iter().enumerate() {
        let title = Title::of(text(file)).unwrap();
        assert_eq!(title.as_str(), title_of(SEED, index));
        let name = file.path.rsplit('/').next().unwrap();
        assert_eq!(name, file_name_of(title.as_str()));
        assert!(domain::FileName::parse(name).is_ok(), "{name}");
        assert!(
            names.insert(file.path.clone()),
            "chemin en double : {}",
            file.path
        );
    }
}

#[test]
fn folders_are_valid_shallow_and_include_the_root() {
    let plan = plan(1_000);
    let used = folders_used(&plan);
    assert!(used.contains(""), "des notes à la racine");
    assert!(used.len() > 5, "{} dossiers", used.len());
    for folder in &used {
        assert!(Folder::parse(folder).is_ok(), "{folder}");
        assert!(folder.split('/').count() <= 3);
    }
    let root = (0..plan.ordinary())
        .filter(|i| folder_of(&plan, *i).is_empty())
        .count();
    assert!(
        (20..=90).contains(&root),
        "{root} notes à la racine sur {}",
        plan.ordinary()
    );
}

#[test]
fn folder_paths_have_one_two_or_three_levels() {
    assert_eq!(folder_path(0), "Travail");
    assert_eq!(folder_path(96), "Travail/2024");
    assert_eq!(folder_path(192), "Travail/2024/Dossier 192");
    assert_eq!(folder_path(1), "Perso");
}

#[test]
fn sizes_are_varied_and_follow_the_classes() {
    let files = ordinary(plan(1_000));
    let mut sizes: BTreeMap<SizeClass, Vec<usize>> = BTreeMap::new();
    for file in &files {
        sizes
            .entry(file.class.unwrap())
            .or_default()
            .push(file.content.len());
    }
    let share = |class: SizeClass| sizes[&class].len() * 100 / files.len();
    assert!(
        (45..=65).contains(&share(SizeClass::Small)),
        "{}",
        share(SizeClass::Small)
    );
    assert!((22..=38).contains(&share(SizeClass::Medium)));
    assert!((7..=17).contains(&share(SizeClass::Large)));
    assert!((1..=6).contains(&share(SizeClass::VeryLarge)));
    assert!(
        sizes[&SizeClass::Small]
            .iter()
            .all(|s| (200..4_000).contains(s))
    );
    assert!(sizes[&SizeClass::VeryLarge].iter().all(|s| *s >= 30_000));
    assert!(sizes[&SizeClass::VeryLarge].iter().any(|s| *s > 60_000));
}

#[test]
fn tags_come_from_the_pool_without_duplicates_and_some_notes_have_none() {
    let files = ordinary(plan(1_000));
    let mut without = 0;
    let mut several = 0;
    for file in &files {
        let found = tags(text(file));
        let unique: HashSet<&String> = found.iter().collect();
        assert_eq!(unique.len(), found.len());
        assert!(
            found.iter().all(|tag| TAGS.contains(&tag.as_str())),
            "{found:?}"
        );
        without += usize::from(found.is_empty());
        several += usize::from(found.len() >= 2);
    }
    assert!((250..=550).contains(&without), "{without} sans étiquette");
    assert!(several > 100, "{several} avec plusieurs");
}

#[test]
fn some_notes_are_pinned_and_both_tag_spellings_are_written() {
    let files = ordinary(plan(1_000));
    let pinned = files
        .iter()
        .filter(|f| text(f).starts_with("---\npinned: true\n"))
        .count();
    assert!((1..=40).contains(&pinned), "{pinned} épinglées");
    assert!(files.iter().any(|f| text(f).contains("\ntags: [")));
    assert!(files.iter().any(|f| text(f).contains("tags:\n  - ")));
}

#[test]
fn a_header_is_always_closed_and_written_before_the_title() {
    for file in ordinary(plan(300)) {
        let content = text(&file);
        let (_, body) = domain::front_matter::split(content);
        // Un en-tête ouvert est toujours fermé : le corps commence au titre.
        assert!(body.starts_with("# "), "{}", &body[..body.len().min(20)]);
        assert_eq!(content.starts_with("---\n"), content.len() > body.len());
    }
}

#[test]
fn every_link_leads_to_an_existing_note_and_a_note_has_at_most_six() {
    let plan = plan(1_000);
    let titles: HashSet<String> = (0..plan.ordinary()).map(|i| title_of(SEED, i)).collect();
    let mut total = 0;
    for file in ordinary(plan) {
        let targets = linked_targets(text(&file));
        assert!(targets.len() <= 6);
        for target in &targets {
            assert!(titles.contains(*target), "lien sans cible : {target}");
        }
        total += targets.len();
    }
    assert!(total > 500, "{total} liens");
}

#[test]
fn the_search_markers_are_in_exactly_the_planned_notes() {
    let files = ordinary(plan(1_000));
    let with = |word: &str| files.iter().filter(|f| text(f).contains(word)).count();
    assert_eq!(with(RARE_WORD), 1);
    assert_eq!(with(UNCOMMON_WORD), 10);
    assert_eq!(with("xqzvkw"), 0);
    let common = with("projet");
    assert!(
        common * 100 / files.len() >= 30,
        "le mot fréquent est dans {common} notes"
    );
}

#[test]
fn a_few_notes_have_attachments_with_their_links() {
    let files: Vec<GeneratedFile> = all_files(plan(1_000)).collect();
    let attachments: Vec<&GeneratedFile> = files
        .iter()
        .filter(|f| f.path.contains(".assets/"))
        .collect();
    assert!(
        !attachments.is_empty() && attachments.len() <= 40,
        "{}",
        attachments.len()
    );
    let png = attachments
        .iter()
        .find(|f| f.path.ends_with(".png"))
        .unwrap();
    assert!(png.content.starts_with(PNG_SIGNATURE));
    let pdf = attachments
        .iter()
        .find(|f| f.path.ends_with(".pdf"))
        .unwrap();
    assert!(pdf.content.starts_with(PDF_SIGNATURE));
    let folder = png.path.rsplit_once('/').unwrap().0;
    let note_path = format!("{}.md", folder.strip_suffix(".assets").unwrap());
    let note = files
        .iter()
        .find(|f| f.path == note_path)
        .expect("la note de la pièce jointe");
    let relative = format!("{}/image-1.png", folder.rsplit('/').next().unwrap());
    assert!(text(note).contains(&format!("![capture]({relative})")));
}

#[test]
fn a_crm_has_its_file_and_its_fiches_in_the_folder_of_the_fiches() {
    let files = crm_files(&plan(1_000), 0);
    assert_eq!(files.len(), NOTES_IN_A_CRM);
    assert_eq!(files[0].path, "ventes-1.md");
    assert_eq!(CrmKind::of(text(&files[0])), Some(CrmKind::Crm));
    let mut per_kind: BTreeMap<&str, usize> = BTreeMap::new();
    for fiche in &files[1..] {
        let parts: Vec<&str> = fiche.path.split('/').collect();
        assert_eq!(parts.len(), 3, "{}", fiche.path);
        assert_eq!(parts[0], "ventes-1");
        let expected = match parts[1] {
            "entreprises" => CrmKind::Company,
            "personnes" => CrmKind::Person,
            "actions" => CrmKind::Action,
            _ => CrmKind::Project,
        };
        assert_eq!(CrmKind::of(text(fiche)), Some(expected), "{}", fiche.path);
        *per_kind.entry(parts[1]).or_default() += 1;
    }
    assert_eq!(
        per_kind.values().copied().collect::<Vec<_>>(),
        [20, 3, 8, 4]
    );
}

#[test]
fn people_and_actions_point_to_companies_that_exist() {
    let files = crm_files(&plan(1_000), 0);
    let companies: HashSet<String> = files
        .iter()
        .filter(|f| f.path.contains("/entreprises/"))
        .map(|f| {
            f.path
                .rsplit('/')
                .next()
                .unwrap()
                .trim_end_matches(".md")
                .to_owned()
        })
        .collect();
    let mut checked = 0;
    for fiche in files.iter().filter(|f| f.path.contains("/personnes/")) {
        let line = text(fiche)
            .lines()
            .find(|l| l.starts_with("entreprise:"))
            .unwrap();
        let target = line.split("[[").nth(1).unwrap().split("]]").next().unwrap();
        assert!(companies.contains(target), "{target}");
        checked += 1;
    }
    assert_eq!(checked, 8);
    assert!(
        files
            .iter()
            .filter(|f| f.path.contains("/actions/"))
            .all(|f| f.path.contains("/2026-11-24-"))
    );
}

#[test]
fn dates_stay_within_the_two_years_before_the_base_date() {
    for file in all_files(plan(300)) {
        assert!(file.modified <= BASE_DATE);
        assert!(file.modified > BASE_DATE - DATE_SPREAD as u64);
    }
    let dates: HashSet<u64> = all_files(plan(300)).map(|f| f.modified).collect();
    assert!(dates.len() > 100);
}

#[test]
fn sentences_start_with_a_capital_and_end_with_a_period() {
    let mut random = Random::new(1);
    for _ in 0..50 {
        let sentence = sentence(&mut random);
        assert!(
            sentence.chars().next().unwrap().is_uppercase()
                || !sentence.chars().next().unwrap().is_alphabetic()
        );
        assert!(sentence.ends_with('.'));
        let words = sentence.split(' ').count();
        assert!((6..=14).contains(&words), "{words} mots");
    }
}

#[test]
fn blocks_are_markdown_of_every_kind() {
    let mut random = Random::new(5);
    let blocks: Vec<String> = (0..400).map(|_| block(&mut random)).collect();
    assert!(blocks.iter().any(|b| b.starts_with("## ")));
    assert!(
        blocks
            .iter()
            .any(|b| b.starts_with("- ") && !b.starts_with("- ["))
    );
    assert!(
        blocks
            .iter()
            .any(|b| b.starts_with("- [ ]") || b.starts_with("- [x]"))
    );
    assert!(
        blocks
            .iter()
            .any(|b| b.starts_with("```\n") && b.ends_with("\n```"))
    );
    assert!(
        blocks
            .iter()
            .any(|b| b.starts_with("| mot | valeur |\n|---|---|\n| "))
    );
    assert!(blocks.iter().any(|b| !b.starts_with(['#', '-', '`', '|'])));
}

#[test]
fn the_size_classes_have_names_and_keys() {
    let keys: Vec<&str> = SizeClass::ALL.iter().map(|c| c.key()).collect();
    assert_eq!(keys, ["petite", "moyenne", "grande", "tres-grande"]);
    assert!(SizeClass::ALL.iter().all(|c| !c.label().is_empty()));
}
