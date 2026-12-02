//! Les fichiers d'un espace de travail de mesure : des notes de tailles variées rangées dans des
//! dossiers, avec en-têtes, étiquettes, liens entre notes, quelques pièces jointes et quelques CRM
//! avec leurs fiches. Tout est décidé par la graine et le nombre de notes : les mêmes fichiers à
//! chaque exécution. Le format est celui de `doc/format/` (note, espace de travail, CRM).

use std::collections::BTreeSet;

use domain::{FileName, Title};

use crate::random::Random;
use crate::vocabulary::{
    COMPANY_NAMES, FIRST_NAMES, LAST_NAMES, MIDDLE_FOLDERS, RARE_WORD, SUBJECTS, TAGS, TOP_FOLDERS,
    UNCOMMON_WORD, WORDS,
};

/// La graine des espaces de référence : ne la changer que pour refaire toutes les références.
pub(crate) const DEFAULT_SEED: u64 = 20_261_202;

/// Une note sur ce nombre porte le mot rare ; une sur [`UNCOMMON_EVERY`] le mot peu fréquent.
const RARE_EVERY: usize = 1_000;
const UNCOMMON_EVERY: usize = 100;
/// L'indice (modulo) où l'on pose les mots repères : toujours présents, même dans un petit espace.
const RARE_AT: usize = 7;
const UNCOMMON_AT: usize = 3;
/// Combien de notes en tout pour qu'un CRM soit ajouté (en dessous : aucun).
const CRM_FROM_NOTES: usize = 500;
/// Un CRM de plus par ce nombre de notes.
const NOTES_PER_CRM: usize = 2_000;
/// Les fiches d'un CRM : entreprises, personnes, actions, projets.
const FICHES: [(&str, usize); 4] = [
    ("entreprises", 3),
    ("personnes", 8),
    ("actions", 20),
    ("projets", 4),
];
/// Les notes d'un CRM : son fichier et ses fiches.
pub(crate) const NOTES_IN_A_CRM: usize = 1 + 3 + 8 + 20 + 4;
/// Le jour (secondes depuis 1970) d'où l'on remonte pour dater les fichiers : fixe, jamais l'heure.
const BASE_DATE: u64 = 1_795_000_000;
/// Deux ans, en secondes : l'étendue des dates des notes.
const DATE_SPREAD: usize = 63_072_000;

/// Ce que l'on génère : le nombre de notes (CRM compris), la graine.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Plan {
    /// Le nombre de notes de l'espace, fiches de CRM comprises.
    pub(crate) notes: usize,
    /// La graine de tous les tirages.
    pub(crate) seed: u64,
}

impl Plan {
    /// Le nombre de CRM : aucun dans un petit espace, puis un par tranche de notes.
    pub(crate) fn crm_count(&self) -> usize {
        if self.notes < CRM_FROM_NOTES {
            0
        } else {
            self.notes / NOTES_PER_CRM + 1
        }
    }

    /// Le nombre de notes ordinaires : ce qui n'est pas un CRM ni une fiche.
    pub(crate) fn ordinary(&self) -> usize {
        self.notes - self.crm_count() * NOTES_IN_A_CRM
    }

    /// Le nombre de dossiers où l'on range les notes ordinaires.
    fn folder_count(&self) -> usize {
        (self.ordinary() / 25).max(3)
    }
}

/// Les quatre tailles de note de l'espace : leur part et leur étendue en octets visés.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(crate) enum SizeClass {
    /// Quelques lignes (200 à 900 octets).
    Small,
    /// Une page (1 à 4 Ko).
    Medium,
    /// Plusieurs pages (5 à 20 Ko).
    Large,
    /// Un long document (30 à 120 Ko).
    VeryLarge,
}

impl SizeClass {
    /// Les classes, de la plus petite à la plus grande.
    pub(crate) const ALL: [Self; 4] = [Self::Small, Self::Medium, Self::Large, Self::VeryLarge];

    /// Son identifiant stable, sans accent ni espace.
    pub(crate) fn key(self) -> &'static str {
        match self {
            Self::Small => "petite",
            Self::Medium => "moyenne",
            Self::Large => "grande",
            Self::VeryLarge => "tres-grande",
        }
    }

    /// Son nom, tel que le rapport l'écrit.
    pub(crate) fn label(self) -> &'static str {
        match self {
            Self::Small => "petite (200 à 900 o)",
            Self::Medium => "moyenne (1 à 4 Ko)",
            Self::Large => "grande (5 à 20 Ko)",
            Self::VeryLarge => "très grande (30 à 120 Ko)",
        }
    }

    /// La classe d'une note, tirée : 55 % petites, 30 % moyennes, 12 % grandes, 3 % très grandes.
    fn draw(random: &mut Random) -> Self {
        match random.below(100) {
            0..=54 => Self::Small,
            55..=84 => Self::Medium,
            85..=96 => Self::Large,
            _ => Self::VeryLarge,
        }
    }

    /// La taille visée, en octets, pour une note de cette classe.
    fn target(self, random: &mut Random) -> usize {
        match self {
            Self::Small => random.between(200, 900),
            Self::Medium => random.between(1_000, 4_000),
            Self::Large => random.between(5_000, 20_000),
            Self::VeryLarge => random.between(30_000, 120_000),
        }
    }
}

/// Un fichier à écrire dans l'espace de travail.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct GeneratedFile {
    /// Son chemin depuis la racine, séparé par `/`.
    pub(crate) path: String,
    /// Son contenu.
    pub(crate) content: Vec<u8>,
    /// Sa date de modification, en secondes depuis 1970.
    pub(crate) modified: u64,
    /// Pour une note ordinaire, sa classe de taille ; rien pour le reste.
    pub(crate) class: Option<SizeClass>,
}

/// Le titre de la note ordinaire `index` : un sujet puis son numéro, donc unique dans l'espace.
pub(crate) fn title_of(seed: u64, index: usize) -> String {
    let mut random = Random::for_item(seed ^ 0x7175, index as u64);
    format!("{} {}", random.pick(SUBJECTS), index + 1)
}

/// Le dossier de la note ordinaire `index` (vide : la racine).
fn folder_of(plan: &Plan, index: usize) -> String {
    let mut random = Random::for_item(plan.seed ^ 0x666F, index as u64);
    if random.chance(5) {
        return String::new();
    }
    folder_path(random.skewed(plan.folder_count()))
}

/// Le chemin du dossier numéro `id` : un, deux ou trois niveaux selon le numéro.
fn folder_path(id: usize) -> String {
    let top = TOP_FOLDERS[id % TOP_FOLDERS.len()];
    let middle = MIDDLE_FOLDERS[(id / TOP_FOLDERS.len()) % MIDDLE_FOLDERS.len()];
    match (id / (TOP_FOLDERS.len() * MIDDLE_FOLDERS.len())) % 3 {
        0 => top.to_owned(),
        1 => format!("{top}/{middle}"),
        _ => format!("{top}/{middle}/Dossier {id}"),
    }
}

/// Le nom de fichier d'un titre, comme l'application le tire : kebab-case et `.md`.
pub(crate) fn file_name_of(title: &str) -> String {
    let title = Title::of(&format!("# {title}\n"));
    FileName::from_title(title.as_ref()).as_str().to_owned()
}

fn sentence(random: &mut Random) -> String {
    let count = random.between(6, 14);
    let words: Vec<&str> = (0..count).map(|_| *random.pick_skewed(WORDS)).collect();
    let mut text = words.join(" ");
    if let Some(first) = text.chars().next() {
        let capital: String = first.to_uppercase().collect();
        text.replace_range(..first.len_utf8(), &capital);
    }
    text.push('.');
    text
}

fn paragraph(random: &mut Random) -> String {
    let count = random.between(2, 6);
    (0..count)
        .map(|_| sentence(random))
        .collect::<Vec<_>>()
        .join(" ")
}

fn list(random: &mut Random) -> String {
    let count = random.between(3, 6);
    (0..count)
        .map(|_| format!("- {}", sentence(random)))
        .collect::<Vec<_>>()
        .join("\n")
}

fn checklist(random: &mut Random) -> String {
    let count = random.between(2, 5);
    (0..count)
        .map(|n| {
            format!(
                "- [{}] {}",
                if n % 2 == 0 { " " } else { "x" },
                sentence(random)
            )
        })
        .collect::<Vec<_>>()
        .join("\n")
}

fn code(random: &mut Random) -> String {
    format!("```\n{}\n{}\n```", sentence(random), sentence(random))
}

fn table(random: &mut Random) -> String {
    let mut rows = String::from("| mot | valeur |\n|---|---|");
    for _ in 0..2 {
        rows.push_str(&format!(
            "\n| {} | {} |",
            random.pick(WORDS),
            random.between(1, 999)
        ));
    }
    rows
}

/// Un bloc de texte : paragraphe, titre de section, liste, cases à cocher, code ou tableau.
fn block(random: &mut Random) -> String {
    match random.below(100) {
        0..=14 => format!("## {}", sentence(random).trim_end_matches('.')),
        15..=29 => list(random),
        30..=34 => checklist(random),
        35..=37 => code(random),
        38..=39 => table(random),
        _ => paragraph(random),
    }
}

/// L'en-tête d'une note : étiquettes (en liste entre crochets ou en liste YAML) et épinglage.
fn front_matter(random: &mut Random) -> (String, Vec<String>) {
    let mut tags: Vec<String> = Vec::new();
    if !random.chance(40) {
        for _ in 0..random.between(1, 4) {
            let tag = (*random.pick_skewed(TAGS)).to_owned();
            if !tags.contains(&tag) {
                tags.push(tag);
            }
        }
    }
    let pinned = random.chance(1);
    if tags.is_empty() && !pinned {
        return (String::new(), tags);
    }
    let mut header = String::from("---\n");
    if pinned {
        header.push_str("pinned: true\n");
    }
    if !tags.is_empty() && random.chance(20) {
        header.push_str("tags:\n");
        for tag in &tags {
            header.push_str(&format!("  - {tag}\n"));
        }
    } else if !tags.is_empty() {
        header.push_str(&format!("tags: [{}]\n", tags.join(", ")));
    }
    header.push_str("---\n");
    (header, tags)
}

/// Un lien vers une autre note ordinaire de l'espace, parfois avec un texte montré.
fn link(plan: &Plan, random: &mut Random) -> String {
    let target = title_of(plan.seed, random.below(plan.ordinary()));
    if random.chance(25) {
        format!("[[{target}|voir ici]]")
    } else {
        format!("[[{target}]]")
    }
}

/// Ce que donne l'écriture d'une note ordinaire : son texte, sa classe, ses pièces jointes.
pub(crate) struct Written {
    content: String,
    class: SizeClass,
    attachments: Vec<(String, Vec<u8>)>,
}

const PNG_SIGNATURE: &[u8] = &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
const PDF_SIGNATURE: &[u8] = b"%PDF-1.4\n";

fn attachment(random: &mut Random, name: &str, signature: &[u8]) -> (String, Vec<u8>) {
    let mut bytes = signature.to_vec();
    let length = random.between(1_000, 4_000);
    bytes.extend((0..length).map(|_| random.next_u64().to_le_bytes()[0]));
    (name.to_owned(), bytes)
}

/// Le dossier de pièces jointes d'une note de titre `title`.
fn attachment_folder(title: &str) -> String {
    FileName::parse(&file_name_of(title))
        .map(|name| name.attachment_folder())
        .unwrap_or_default()
}

/// Les liens vers deux pièces jointes (une image, un PDF) et les deux fichiers.
fn attachments_of(random: &mut Random, title: &str) -> (String, Vec<(String, Vec<u8>)>) {
    let folder = attachment_folder(title);
    let files = vec![
        attachment(random, "image-1.png", PNG_SIGNATURE),
        attachment(random, "contrat.pdf", PDF_SIGNATURE),
    ];
    let links = format!("\n![capture]({folder}/image-1.png)\n\n[contrat]({folder}/contrat.pdf)\n");
    (links, files)
}

/// Les blocs de texte jusqu'à la taille visée, avec au plus six liens vers d'autres notes.
fn body(plan: &Plan, random: &mut Random, target: usize, mut content: String) -> String {
    let mut links = 0;
    while content.len() < target {
        content.push('\n');
        content.push_str(&block(random));
        content.push('\n');
        if links < 6 && random.chance(8) {
            links += 1;
            content.push_str(&format!("\nÀ voir aussi {}.\n", link(plan, random)));
        }
    }
    content
}

/// Écrit la note ordinaire `index` : en-tête, titre, blocs jusqu'à la taille visée, liens.
pub(crate) fn write_note(plan: &Plan, index: usize) -> Written {
    let mut random = Random::for_item(plan.seed, index as u64);
    let class = SizeClass::draw(&mut random);
    let target = class.target(&mut random);
    let (header, _) = front_matter(&mut random);
    let title = title_of(plan.seed, index);
    let mut content = format!("{header}# {title}\n");
    let mut attachments = Vec::new();
    if random.chance(1) {
        let (links, files) = attachments_of(&mut random, &title);
        content.push_str(&links);
        attachments = files;
    }
    let mut content = body(plan, &mut random, target, content);
    if index % RARE_EVERY == RARE_AT {
        content.push_str(&format!("\nUn détail sur le {RARE_WORD}.\n"));
    }
    if index % UNCOMMON_EVERY == UNCOMMON_AT {
        content.push_str(&format!("\nUne couleur, le {UNCOMMON_WORD}.\n"));
    }
    Written {
        content,
        class,
        attachments,
    }
}

fn modified_of(seed: u64, index: usize) -> u64 {
    let mut random = Random::for_item(seed ^ 0x6D6F, index as u64);
    BASE_DATE - random.below(DATE_SPREAD) as u64
}

/// Les fichiers de la note ordinaire `index` : la note, puis ses pièces jointes s'il y en a.
pub(crate) fn ordinary_files(plan: &Plan, index: usize) -> Vec<GeneratedFile> {
    let written = write_note(plan, index);
    let title = title_of(plan.seed, index);
    let folder = folder_of(plan, index);
    let place = |file: &str| {
        if folder.is_empty() {
            file.to_owned()
        } else {
            format!("{folder}/{file}")
        }
    };
    let modified = modified_of(plan.seed, index);
    let folder_of_attachments = attachment_folder(&title);
    let mut files = vec![GeneratedFile {
        path: place(&file_name_of(&title)),
        content: written.content.into_bytes(),
        modified,
        class: Some(written.class),
    }];
    files.extend(
        written
            .attachments
            .into_iter()
            .map(|(file, content)| GeneratedFile {
                path: place(&format!("{folder_of_attachments}/{file}")),
                content,
                modified,
                class: None,
            }),
    );
    files
}

/// Le nom de fichier (sans `.md`) d'une fiche : sa référence.
fn reference(title: &str) -> String {
    file_name_of(title).trim_end_matches(".md").to_owned()
}

fn crm_file(path: String, content: String, modified: u64) -> GeneratedFile {
    GeneratedFile {
        path,
        content: content.into_bytes(),
        modified,
        class: None,
    }
}

/// Le titre de la fiche `number` de la sorte `kind` du CRM `crm`.
fn fiche_title(kind: &str, crm: usize, number: usize) -> String {
    let company = COMPANY_NAMES[(crm * 7 + number) % COMPANY_NAMES.len()];
    let first = FIRST_NAMES[(crm * 3 + number) % FIRST_NAMES.len()];
    let last = LAST_NAMES[(crm + number * 3) % LAST_NAMES.len()];
    match kind {
        "entreprises" => format!("{company} {}", crm * 10 + number + 1),
        "personnes" => format!("{first} {last} {}", crm * 100 + number + 1),
        "actions" => format!("Relance {}", crm * 100 + number + 1),
        _ => format!("Projet {company} {}", crm * 10 + number + 1),
    }
}

/// Les fichiers du CRM `crm` : le CRM et ses fiches, dans son dossier des fiches.
pub(crate) fn crm_files(plan: &Plan, crm: usize) -> Vec<GeneratedFile> {
    let modified = modified_of(plan.seed ^ 0x63, crm);
    let title = format!("Ventes {}", crm + 1);
    let stem = reference(&title);
    let mut files = vec![crm_file(
        format!("{stem}.md"),
        format!("---\ntype: crm\ntags: [crm]\n---\n# {title}\n\nLe suivi commercial.\n"),
        modified,
    )];
    for (kind, count) in FICHES {
        for number in 0..count {
            files.push(fiche_file(plan, &stem, crm, (kind, number), modified));
        }
    }
    files
}

/// La fiche `number` de la sorte `kind` du CRM de dossier `stem`.
fn fiche_file(
    plan: &Plan,
    stem: &str,
    crm: usize,
    (kind, number): (&str, usize),
    modified: u64,
) -> GeneratedFile {
    let title = fiche_title(kind, crm, number);
    let mut random = Random::for_item(plan.seed ^ 0x6669, (crm * 1_000 + number) as u64);
    let company = reference(&fiche_title("entreprises", crm, number % FICHES[0].1));
    let person = reference(&fiche_title("personnes", crm, number % FICHES[1].1));
    let header = match kind {
        "entreprises" => {
            "type: crm-entreprise\nsecteur: Industrie\nsite: https://exemple.test".to_owned()
        }
        "personnes" => format!(
            "type: crm-personne\nentreprise: '[[{company}]]'\nfonction: Responsable\ntags: [client]"
        ),
        "actions" => format!(
            "type: crm-action\npersonnes: ['[[{person}]] · [[{company}]]']\nstatut: {}\ndate: '2026-11-{:02}'\ncanal: appel",
            if random.chance(40) { "Done" } else { "TODO" },
            random.between(1, 28)
        ),
        _ => "type: crm-projet".to_owned(),
    };
    let file = if kind == "actions" {
        reference(&format!("2026-11-24 {title}"))
    } else {
        reference(&title)
    };
    let body = format!(
        "---\n{header}\n---\n# {title}\n\n{}\n",
        paragraph(&mut random)
    );
    crm_file(format!("{stem}/{kind}/{file}.md"), body, modified)
}

/// Tous les fichiers de l'espace : les notes ordinaires, puis les CRM.
pub(crate) fn all_files(plan: Plan) -> impl Iterator<Item = GeneratedFile> {
    let ordinary = (0..plan.ordinary()).flat_map(move |index| ordinary_files(&plan, index));
    let crms = (0..plan.crm_count()).flat_map(move |crm| crm_files(&plan, crm));
    ordinary.chain(crms)
}

/// Les dossiers (chemins) où le plan range des notes ordinaires, pour compter ceux qui existent.
pub(crate) fn folders_used(plan: &Plan) -> BTreeSet<String> {
    (0..plan.ordinary())
        .map(|index| folder_of(plan, index))
        .collect()
}

#[cfg(test)]
#[path = "generator_tests.rs"]
mod tests;
