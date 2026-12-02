//! Écrire un espace de travail de mesure sur le disque, et en garder l'inventaire : combien de
//! notes, de dossiers, de pièces jointes, quels octets, quelles notes d'essai par taille, et une
//! empreinte de tout ce qui est écrit (preuve que deux générations donnent les mêmes fichiers).

use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io;
use std::path::Path;
use std::time::{Duration, UNIX_EPOCH};

use sha2::{Digest, Sha256};

use crate::generator::{GeneratedFile, Plan, SizeClass, all_files, folders_used};

/// Le fichier posé à la racine d'un espace généré : seul un dossier qui le porte peut être effacé
/// pour être régénéré, jamais un autre dossier (les données de l'utilisateur ne sont pas touchées).
pub(crate) const MARKER: &str = ".espace-de-mesure";
/// Le nombre de notes d'essai gardées par classe de taille.
const SAMPLES_PER_CLASS: usize = 8;

/// L'inventaire d'un espace généré.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Manifest {
    /// Le nombre de notes (fichiers `.md`), fiches de CRM comprises.
    pub(crate) notes: usize,
    /// Le nombre de CRM (chacun avec ses fiches).
    pub(crate) crms: usize,
    /// Le nombre de dossiers où sont rangées des notes ordinaires (la racine non comprise).
    pub(crate) folders: usize,
    /// Le nombre de pièces jointes.
    pub(crate) attachments: usize,
    /// Le total des octets des notes.
    pub(crate) bytes: u64,
    /// Par classe de taille : le nombre de notes ordinaires et les chemins de quelques-unes.
    pub(crate) classes: BTreeMap<SizeClass, ClassInventory>,
    /// Le chemin de la plus grande note et sa taille.
    pub(crate) largest: (String, usize),
    /// L'empreinte SHA-256 (hexadécimale) de tous les fichiers, chemins, contenus et dates compris.
    pub(crate) digest: String,
}

/// Ce que l'on sait des notes ordinaires d'une classe de taille.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct ClassInventory {
    /// Combien de notes sont de cette classe.
    pub(crate) count: usize,
    /// Les chemins de quelques notes de la classe, réparties dans l'espace.
    pub(crate) samples: Vec<String>,
}

/// Prépare le dossier `root` : le crée, ou efface l'espace généré qu'il contient déjà.
///
/// Refuse tout dossier non vide qui n'est pas un espace généré par cet outil.
fn prepare(root: &Path) -> io::Result<()> {
    if root.exists() {
        let ours = root.join(MARKER).is_file();
        let empty = fs::read_dir(root)?.next().is_none();
        if !ours && !empty {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                format!(
                    "« {} » existe et n'est pas un espace de mesure : rien n'est effacé",
                    root.display()
                ),
            ));
        }
        fs::remove_dir_all(root)?;
    }
    fs::create_dir_all(root)?;
    fs::write(root.join(MARKER), "espace généré par mesure_performance\n")
}

/// Écrit `file` sous `root`, avec sa date de modification.
fn write_file(root: &Path, file: &GeneratedFile) -> io::Result<()> {
    let target = root.join(&file.path);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(&target, &file.content)?;
    File::options()
        .write(true)
        .open(&target)?
        .set_modified(UNIX_EPOCH + Duration::from_secs(file.modified))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// Choisit au plus `count` éléments répartis régulièrement dans `items`.
fn spread(items: &[String], count: usize) -> Vec<String> {
    if items.len() <= count {
        return items.to_vec();
    }
    (0..count)
        .map(|n| items[n * items.len() / count].clone())
        .collect()
}

/// Génère l'espace de travail de `plan` dans `root` et rend son inventaire.
///
/// # Errors
///
/// L'erreur du disque, ou le refus d'effacer un dossier qui n'est pas un espace généré.
pub(crate) fn generate(root: &Path, plan: Plan) -> io::Result<Manifest> {
    prepare(root)?;
    let mut hasher = Sha256::new();
    let mut paths_by_class: BTreeMap<SizeClass, Vec<String>> = BTreeMap::new();
    let mut manifest = Manifest {
        notes: 0,
        crms: plan.crm_count(),
        folders: folders_used(&plan)
            .iter()
            .filter(|folder| !folder.is_empty())
            .count(),
        attachments: 0,
        bytes: 0,
        classes: BTreeMap::new(),
        largest: (String::new(), 0),
        digest: String::new(),
    };
    for file in all_files(plan) {
        write_file(root, &file)?;
        hasher.update(file.path.as_bytes());
        hasher.update(file.modified.to_le_bytes());
        hasher.update(&file.content);
        manifest.account(&file);
        if let Some(class) = file.class {
            paths_by_class.entry(class).or_default().push(file.path);
        }
    }
    manifest.digest = hex(&hasher.finalize());
    for (class, paths) in paths_by_class {
        let inventory = ClassInventory {
            count: paths.len(),
            samples: spread(&paths, SAMPLES_PER_CLASS),
        };
        manifest.classes.insert(class, inventory);
    }
    Ok(manifest)
}

impl Manifest {
    /// Compte un fichier écrit : note, ou pièce jointe.
    fn account(&mut self, file: &GeneratedFile) {
        if !file.path.ends_with(".md") {
            self.attachments += 1;
            return;
        }
        self.notes += 1;
        self.bytes += file.content.len() as u64;
        if file.content.len() > self.largest.1 {
            self.largest = (file.path.clone(), file.content.len());
        }
    }
}

#[cfg(test)]
mod tests {
    use std::os::unix::fs::MetadataExt;

    use tempfile::TempDir;

    use super::*;
    use crate::generator::DEFAULT_SEED;

    fn plan(notes: usize) -> Plan {
        Plan {
            notes,
            seed: DEFAULT_SEED,
        }
    }

    fn files_under(root: &Path) -> Vec<String> {
        let mut found = Vec::new();
        let mut folders = vec![root.to_path_buf()];
        while let Some(folder) = folders.pop() {
            for entry in fs::read_dir(&folder).unwrap().flatten() {
                if entry.path().is_dir() {
                    folders.push(entry.path());
                } else {
                    found.push(
                        entry
                            .path()
                            .strip_prefix(root)
                            .unwrap()
                            .to_string_lossy()
                            .into_owned(),
                    );
                }
            }
        }
        found.sort();
        found
    }

    #[test]
    fn the_files_are_written_with_their_dates_and_counted() {
        let dir = TempDir::new().unwrap();
        let root = dir.path().join("espace");
        let manifest = generate(&root, plan(120)).unwrap();
        assert_eq!(manifest.notes, 120);
        assert_eq!(manifest.crms, 0);
        let on_disk = files_under(&root);
        let markdown = on_disk.iter().filter(|p| p.ends_with(".md")).count();
        assert_eq!(markdown, 120);
        assert_eq!(
            on_disk.len(),
            120 + manifest.attachments + 1,
            "les notes, les pièces jointes, le repère"
        );
        let largest = root.join(&manifest.largest.0);
        assert_eq!(
            fs::metadata(&largest).unwrap().len(),
            manifest.largest.1 as u64
        );
        let sample = manifest.classes.values().next().unwrap().samples[0].clone();
        let modified = fs::metadata(root.join(&sample)).unwrap().mtime();
        assert!(
            (1_700_000_000..=1_795_000_000).contains(&modified),
            "{modified}"
        );
        assert!(manifest.bytes > 120 * 200);
    }

    #[test]
    fn two_generations_give_the_same_digest_and_a_golden_value_pins_the_generator() {
        let (one, two) = (TempDir::new().unwrap(), TempDir::new().unwrap());
        let first = generate(&one.path().join("a"), plan(120)).unwrap();
        let second = generate(&two.path().join("b"), plan(120)).unwrap();
        assert_eq!(first, second);
        let other = generate(
            &two.path().join("c"),
            Plan {
                notes: 120,
                seed: 1,
            },
        )
        .unwrap();
        assert_ne!(first.digest, other.digest);
        // Si ce chiffre change, les espaces de mesure ne sont plus ceux des références chiffrées :
        // refaire les références (doc/developpement/performance.md) avant de le remplacer.
        assert_eq!(first.digest, GOLDEN_DIGEST_120);
    }

    #[test]
    fn the_samples_of_each_class_exist_and_belong_to_it() {
        let dir = TempDir::new().unwrap();
        let manifest = generate(dir.path(), plan(300)).unwrap();
        let counted: usize = manifest.classes.values().map(|c| c.count).sum();
        assert_eq!(counted, 300);
        for (class, inventory) in &manifest.classes {
            assert!(!inventory.samples.is_empty() && inventory.samples.len() <= SAMPLES_PER_CLASS);
            for path in &inventory.samples {
                let size = fs::metadata(dir.path().join(path)).unwrap().len();
                let range = match class {
                    SizeClass::Small => 200..6_000,
                    SizeClass::Medium => 1_000..9_000,
                    SizeClass::Large => 5_000..40_000,
                    SizeClass::VeryLarge => 30_000..200_000,
                };
                assert!(
                    range.contains(&size),
                    "{path} : {size} octets pour {class:?}"
                );
            }
        }
    }

    #[test]
    fn a_generated_space_is_replaced_but_another_folder_is_never_erased() {
        let dir = TempDir::new().unwrap();
        let root = dir.path().join("espace");
        generate(&root, plan(60)).unwrap();
        fs::write(root.join("reste.md"), "ancien").unwrap();
        generate(&root, plan(60)).unwrap();
        assert!(
            !root.join("reste.md").exists(),
            "l'espace généré est refait à neuf"
        );

        let foreign = dir.path().join("mes-notes");
        fs::create_dir_all(&foreign).unwrap();
        fs::write(foreign.join("precieux.md"), "à garder").unwrap();
        let refused = generate(&foreign, plan(60)).unwrap_err();
        assert_eq!(refused.kind(), io::ErrorKind::AlreadyExists);
        assert_eq!(
            fs::read_to_string(foreign.join("precieux.md")).unwrap(),
            "à garder"
        );

        let empty = dir.path().join("vide");
        fs::create_dir_all(&empty).unwrap();
        assert!(generate(&empty, plan(60)).is_ok());
    }

    #[test]
    fn a_big_enough_space_has_crms_and_their_notes_are_counted() {
        let dir = TempDir::new().unwrap();
        let manifest = generate(dir.path(), plan(500)).unwrap();
        assert_eq!(manifest.crms, 1);
        assert_eq!(manifest.notes, 500);
        assert!(dir.path().join("ventes-1.md").is_file());
        assert!(dir.path().join("ventes-1/personnes").is_dir());
        assert!(manifest.folders > 3);
    }

    #[test]
    fn samples_are_spread_over_the_list() {
        let items: Vec<String> = (0..100).map(|n| n.to_string()).collect();
        assert_eq!(spread(&items, 4), ["0", "25", "50", "75"]);
        assert_eq!(spread(&items[..3], 8), ["0", "1", "2"]);
        assert_eq!(hex(&[0, 15, 255]), "000fff");
    }

    /// L'empreinte de l'espace de 120 notes de la graine par défaut.
    const GOLDEN_DIGEST_120: &str =
        "7f7e8c9243939e18cdf832d20aa0ec42ea6e61bff80a36f5b686b2f85a702302";
}
