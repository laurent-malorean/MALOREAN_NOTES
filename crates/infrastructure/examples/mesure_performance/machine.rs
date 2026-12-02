//! L'état de la machine et des outils au moment de la mesure : une mesure sans ses conditions ne
//! veut rien dire (la machine de développement est partagée : une charge élevée fausse tout).

use std::path::Path;
use std::process::Command;

/// Les conditions d'une série de mesures.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Conditions {
    /// La date et l'heure locales de la mesure.
    pub(crate) date: String,
    /// Le processeur.
    pub(crate) processor: String,
    /// Le nombre de cœurs.
    pub(crate) cores: String,
    /// La mémoire, en Gio.
    pub(crate) memory_gib: String,
    /// Le système.
    pub(crate) system: String,
    /// La version de `rustc`.
    pub(crate) rustc: String,
    /// La version de `cargo`.
    pub(crate) cargo: String,
    /// Le commit mesuré (court) et si des fichiers suivis sont modifiés.
    pub(crate) commit: String,
    /// Vrai si le dossier de travail a des modifications non commitées (fichiers suivis).
    pub(crate) dirty: bool,
    /// Le profil de compilation.
    pub(crate) profile: &'static str,
    /// La charge de la machine au départ : moyennes sur 1, 5 et 15 minutes.
    pub(crate) load: Option<(f64, f64, f64)>,
    /// Les processus qui consomment le plus de processeur au départ : (pourcentage, nom).
    pub(crate) busiest: Vec<(f64, String)>,
}

/// Le résultat d'une commande, sans espaces autour ; rien si elle échoue.
fn output_of(program: &str, args: &[&str], folder: Option<&Path>) -> Option<String> {
    let mut command = Command::new(program);
    command.args(args);
    if let Some(folder) = folder {
        command.current_dir(folder);
    }
    let output = command.output().ok().filter(|o| o.status.success())?;
    Some(String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

fn or_unknown(text: Option<String>) -> String {
    text.filter(|t| !t.is_empty())
        .unwrap_or_else(|| "inconnu".to_owned())
}

/// Les trois charges de `sysctl -n vm.loadavg` (`{ 1,23 2,34 3,45 }` ou `{ 1.23 2.34 3.45 }`).
pub(crate) fn parse_loads(text: &str) -> Option<(f64, f64, f64)> {
    let mut numbers = text
        .trim_matches(|c: char| c == '{' || c == '}' || c.is_whitespace())
        .split_whitespace()
        .map(|number| number.replace(',', ".").parse::<f64>().ok());
    Some((numbers.next()??, numbers.next()??, numbers.next()??))
}

/// La charge de la machine (moyenne sur une minute), maintenant.
pub(crate) fn load_average() -> Option<f64> {
    parse_loads(&output_of("sysctl", &["-n", "vm.loadavg"], None)?).map(|(one, _, _)| one)
}

/// Les `count` processus les plus gourmands d'une sortie de `ps -Aro pcpu,comm`.
pub(crate) fn parse_busiest(text: &str, count: usize) -> Vec<(f64, String)> {
    text.lines()
        .filter_map(|line| {
            let (percent, name) = line.trim().split_once(char::is_whitespace)?;
            let percent = percent.replace(',', ".").parse::<f64>().ok()?;
            let name = name.trim().rsplit('/').next()?.to_owned();
            Some((percent, name))
        })
        .take(count)
        .collect()
}

impl Conditions {
    /// Les conditions maintenant ; `repository` est le dépôt dont on note le commit.
    pub(crate) fn collect(repository: &Path) -> Self {
        let memory = output_of("sysctl", &["-n", "hw.memsize"], None)
            .and_then(|bytes| bytes.parse::<u64>().ok())
            .map(|bytes| (bytes / (1 << 30)).to_string());
        let version = output_of("sw_vers", &["-productVersion"], None);
        let build = output_of("sw_vers", &["-buildVersion"], None);
        let status = output_of(
            "git",
            &["status", "--porcelain", "--untracked-files=no"],
            Some(repository),
        );
        Self {
            date: or_unknown(output_of("date", &["+%Y-%m-%d %H:%M"], None)),
            processor: or_unknown(output_of(
                "sysctl",
                &["-n", "machdep.cpu.brand_string"],
                None,
            )),
            cores: or_unknown(output_of("sysctl", &["-n", "hw.ncpu"], None)),
            memory_gib: or_unknown(memory),
            system: format!("macOS {} ({})", or_unknown(version), or_unknown(build)),
            rustc: or_unknown(output_of("rustc", &["--version"], None)),
            cargo: or_unknown(output_of("cargo", &["--version"], None)),
            commit: or_unknown(output_of(
                "git",
                &["rev-parse", "--short", "HEAD"],
                Some(repository),
            )),
            dirty: status.is_some_and(|changes| !changes.is_empty()),
            profile: if cfg!(debug_assertions) {
                "debug"
            } else {
                "release"
            },
            load: output_of("sysctl", &["-n", "vm.loadavg"], None).and_then(|t| parse_loads(&t)),
            busiest: parse_busiest(
                &output_of("ps", &["-Aro", "pcpu,comm"], None).unwrap_or_default(),
                5,
            ),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_loads_are_read_with_a_point_or_a_comma() {
        assert_eq!(
            parse_loads("{ 70.12 62.49 54.61 }"),
            Some((70.12, 62.49, 54.61))
        );
        assert_eq!(parse_loads("{ 1,5 2,5 3,5 }"), Some((1.5, 2.5, 3.5)));
    }

    #[test]
    fn a_garbled_load_line_gives_nothing() {
        assert_eq!(parse_loads(""), None);
        assert_eq!(parse_loads("{ 1.0 2.0 }"), None);
        assert_eq!(parse_loads("{ a b c }"), None);
    }

    #[test]
    fn the_busiest_processes_keep_their_name_without_the_folder() {
        let text = "%CPU COMM\n 97.5 /usr/bin/rustc\n 12,0 node\n 1.0 launchd\n";
        assert_eq!(
            parse_busiest(text, 2),
            vec![(97.5, "rustc".to_owned()), (12.0, "node".to_owned())]
        );
    }

    #[test]
    fn the_header_and_blank_lines_are_not_processes() {
        assert_eq!(parse_busiest("%CPU COMM\n\n", 5), Vec::new());
    }

    #[test]
    fn the_conditions_are_filled_on_this_machine() {
        let conditions = Conditions::collect(Path::new(env!("CARGO_MANIFEST_DIR")));
        assert!(conditions.system.starts_with("macOS "));
        assert!(!conditions.rustc.is_empty());
        assert!(["debug", "release"].contains(&conditions.profile));
        assert!(load_average().is_some());
    }

    #[test]
    fn a_missing_program_is_unknown_not_an_error() {
        assert_eq!(output_of("programme-qui-n-existe-pas", &[], None), None);
        assert_eq!(or_unknown(None), "inconnu");
        assert_eq!(or_unknown(Some(String::new())), "inconnu");
        assert_eq!(or_unknown(Some("x".to_owned())), "x");
    }
}
