//! Essai de l'application réelle (fiche 0054) : compilé seulement avec la fonctionnalité `essai`.
//!
//! L'interface (construite elle aussi pour l'essai) joue ses scénarios dans la vraie fenêtre, puis
//! remet son rapport à Rust, qui l'écrit et quitte. Rust ne sait rien des scénarios : il donne les
//! deux emplacements de l'essai (pris dans l'environnement du lancement), écrit le rapport, répond à
//! la place de la fenêtre d'enregistrement du Mac (qu'aucun scénario ne peut piloter) et quitte.
//! Sans les variables d'environnement, l'application se comporte comme d'habitude.

use std::env;
use std::fs;
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use api::{ExportFile, Session};
use base64::Engine as _;
use serde::Serialize;
use tauri::ipc::Invoke;
use tauri::{AppHandle, Runtime, State};

use crate::essai_progress::{Progress, now};

/// Le journal de l'essai, dans le dossier du rapport (le script le garde avec le rapport).
const JOURNAL_FILE: &str = "journal-essai.txt";
/// Le fichier où l'essai écrit son rapport (JSON).
const REPORT_VARIABLE: &str = "MALOREAN_ESSAI";
/// Le dossier de l'espace de travail temporaire de l'essai.
const WORKSPACE_VARIABLE: &str = "MALOREAN_ESSAI_ESPACE";
/// Facultative : les scénarios à jouer seuls (parties de nom séparées par `|`), pour rejouer un scénario instable.
const SCENARIOS_VARIABLE: &str = "MALOREAN_ESSAI_SCENARIOS";
/// La commande de la fenêtre d'enregistrement du Mac, que l'essai remplace.
const EXPORT_DIALOG: &str = "choose_export_file";
/// Le début du nom de chaque commande propre à l'essai.
const OWN_PREFIX: &str = "essai_";

/// Les emplacements de l'essai (et le choix facultatif des scénarios), tels que l'interface les reçoit.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Settings {
    /// Où écrire le rapport.
    report: String,
    /// Le dossier qui contient les espaces de travail de l'essai.
    workspace: String,
    /// Les parties de nom (séparées par `|`) des scénarios à jouer seuls ; rien : tous.
    scenarios: Option<String>,
}

impl Settings {
    /// Les emplacements donnés par l'environnement `get` ; rien si l'un manque ou est vide : ce n'est
    /// alors pas un lancement d'essai.
    pub(crate) fn from_environment(get: impl Fn(&str) -> Option<String>) -> Option<Self> {
        let given = |name: &str| get(name).filter(|value| !value.is_empty());
        Some(Self {
            report: given(REPORT_VARIABLE)?,
            workspace: given(WORKSPACE_VARIABLE)?,
            scenarios: given(SCENARIOS_VARIABLE),
        })
    }
}

/// Ce que l'essai garde pendant la vie de l'application.
#[derive(Debug)]
pub(crate) struct Essai {
    settings: Option<Settings>,
    /// Le fichier que la prochaine « fenêtre d'enregistrement » rendra.
    destination: Mutex<Option<String>>,
    /// Le scénario en cours, surveillé par Rust (`essai_progress`).
    pub(crate) progress: Progress,
    /// Le lancement : chaque ligne du journal de l'essai dit le temps écoulé depuis.
    launched: Instant,
}

impl Essai {
    /// L'essai que demande l'environnement du lancement, s'il en demande un.
    pub(crate) fn from_environment() -> Self {
        Self {
            settings: Settings::from_environment(|name| env::var(name).ok()),
            destination: Mutex::new(None),
            progress: Progress::default(),
            launched: now(),
        }
    }

    /// Le journal de l'essai, à côté du rapport : le début et la fin de chaque scénario, avec l'état de la page.
    pub(crate) fn journal_path(&self) -> Option<PathBuf> {
        self.report_path()
            .map(|report| report.with_file_name(JOURNAL_FILE))
    }

    /// Ajoute `text` au journal de l'essai, précédé du temps écoulé depuis le lancement ; rien sans essai. Une ligne
    /// qui ne s'écrit pas est perdue : le journal aide à lire un essai, il n'en décide pas.
    pub(crate) fn journal(&self, text: &str) {
        let Some(path) = self.journal_path() else {
            return;
        };
        let elapsed = now().saturating_duration_since(self.launched);
        if append_line(&path, &format!("{:>7.1} s  {text}", elapsed.as_secs_f64())).is_err() {
            tracing::warn!(
                operation = "essai-journal",
                result = "failed",
                "ligne du journal de l'essai perdue"
            );
        }
    }

    /// Où écrire le rapport, si l'application est lancée pour un essai.
    pub(crate) fn report_path(&self) -> Option<PathBuf> {
        self.settings.as_ref().map(|s| PathBuf::from(&s.report))
    }
}

/// Ajoute `line` à la fin du fichier `path` (créé s'il manque). Pas d'écriture atomique : le journal de l'essai grandit
/// ligne à ligne dans le dossier temporaire de l'essai, et une ligne lue à moitié ne trompe personne.
pub(crate) fn append_line(path: &Path, line: &str) -> io::Result<()> {
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)?;
    writeln!(file, "{line}")
}

/// Écrit `report` à `path` d'un coup (fichier voisin puis renommage) : celui qui attend le rapport
/// n'en lit jamais la moitié.
pub(crate) fn write_report(path: &Path, report: &str) -> io::Result<()> {
    write_whole(path, report.as_bytes())
}

/// Écrit `bytes` à `path` d'un coup (fichier voisin puis renommage), ses dossiers créés au besoin.
fn write_whole(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let mut partial = path.as_os_str().to_owned();
    partial.push(".partiel");
    let partial = PathBuf::from(partial);
    fs::write(&partial, bytes)?;
    fs::rename(&partial, path)
}

/// Les emplacements de l'essai, ou rien si l'application n'est pas lancée pour un essai.
#[tauri::command]
pub(crate) fn essai_settings(essai: State<'_, Essai>) -> Option<Settings> {
    essai.settings.clone()
}

/// Crée le dossier du fichier d'export, que la vraie fenêtre d'enregistrement du Mac aurait créé ou
/// montré existant.
pub(crate) fn prepare_destination(path: &Path) -> io::Result<()> {
    path.parent().map_or(Ok(()), fs::create_dir_all)
}

/// Donne le fichier que rendra la prochaine fenêtre d'enregistrement.
#[tauri::command]
pub(crate) fn essai_set_destination(essai: State<'_, Essai>, path: String) -> Result<(), String> {
    prepare_destination(Path::new(&path)).map_err(|error| format!("{path} : {error}"))?;
    if let Ok(mut destination) = essai.destination.lock() {
        *destination = Some(path);
    }
    Ok(())
}

/// Écrit le rapport de l'essai.
#[tauri::command]
pub(crate) fn essai_write_report(essai: State<'_, Essai>, report: String) -> Result<(), String> {
    let settings = essai
        .settings
        .as_ref()
        .ok_or("aucun essai demandé : le rapport n'a pas d'emplacement")?;
    write_report(Path::new(&settings.report), &report).map_err(|error| error.to_string())
}

/// Lit un fichier du disque, en base64 : ce que l'interface mesure d'un fichier écrit par Rust
/// (signature, taille), sans passer par le protocole des fichiers qu'elle teste par ailleurs.
pub(crate) fn read_base64(path: &Path) -> io::Result<String> {
    Ok(base64::engine::general_purpose::STANDARD.encode(fs::read(path)?))
}

/// Le contenu du fichier `path`, en base64.
#[tauri::command]
pub(crate) fn essai_read_file(path: String) -> Result<String, String> {
    read_base64(Path::new(&path)).map_err(|error| format!("{path} : {error}"))
}

/// Écrit un fichier du disque comme le ferait une autre application (le Finder qui dépose un fichier) :
/// `content` en base64, dossiers créés au besoin. Rien ne passe par l'application : son suivi des
/// fichiers doit le voir lui-même.
#[tauri::command]
pub(crate) fn essai_write_file(path: String, content: String) -> Result<(), String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(content)
        .map_err(|error| format!("{path} : {error}"))?;
    write_whole(Path::new(&path), &bytes).map_err(|error| format!("{path} : {error}"))
}

/// Supprime un fichier du disque comme une autre application (le Finder ou `rm`) : le suivi des fichiers doit le voir seul.
#[tauri::command]
pub(crate) fn essai_remove_file(path: String) -> Result<(), String> {
    fs::remove_file(&path).map_err(|error| format!("{path} : {error}"))
}

/// Les noms de ce que contient le dossier `folder`, cachés compris, dans l'ordre.
pub(crate) fn list_names(folder: &Path) -> io::Result<Vec<String>> {
    let mut names = fs::read_dir(folder)?
        .map(|entry| entry.map(|e| e.file_name().to_string_lossy().into_owned()))
        .collect::<io::Result<Vec<_>>>()?;
    names.sort();
    Ok(names)
}

/// Ce que contient le dossier `path` sur le disque : ce qu'un scénario vérifie sans passer par l'application.
#[tauri::command]
pub(crate) fn essai_list_folder(path: String) -> Result<Vec<String>, String> {
    list_names(Path::new(&path)).map_err(|error| format!("{path} : {error}"))
}

/// Quitte l'application : l'essai est fini.
#[tauri::command]
pub(crate) fn essai_quit<R: Runtime>(app: AppHandle<R>) {
    app.exit(0);
}

/// La fenêtre d'enregistrement de l'essai : rend le fichier donné par `essai_set_destination`, une
/// seule fois, et le retient comme le fait la vraie fenêtre ([`api::Session::chosen_export`]) : seul un
/// emplacement ainsi choisi peut recevoir un export.
#[tauri::command]
pub(crate) fn choose_export_file(
    essai: State<'_, Essai>,
    session: State<'_, Arc<Session>>,
) -> Result<Option<ExportFile>, String> {
    let given = essai
        .destination
        .lock()
        .map_err(|error| error.to_string())?
        .take()
        .ok_or("essai : aucun fichier d'export donné à la fenêtre d'enregistrement")?;
    session
        .chosen_export(Some(Path::new(&given)))
        .map_err(|error| format!("{error:?}"))
}

/// Les commandes de l'essai.
fn own_handler<R: Runtime>() -> impl Fn(Invoke<R>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        essai_settings,
        essai_set_destination,
        essai_write_report,
        essai_read_file,
        essai_write_file,
        essai_remove_file,
        essai_list_folder,
        essai_quit,
        crate::essai_progress::essai_scenario_started,
        crate::essai_progress::essai_scenario_finished,
        crate::essai_progress::essai_visibility,
        choose_export_file
    ]
}

/// Le gestionnaire des commandes : celles de l'essai d'abord, les autres comme d'habitude. La
/// fenêtre d'enregistrement n'est remplacée que si l'environnement demande un essai.
pub(crate) fn handler<R: Runtime>(
    main: impl Fn(Invoke<R>) -> bool + Send + Sync + 'static,
) -> impl Fn(Invoke<R>) -> bool + Send + Sync + 'static {
    let own = own_handler::<R>();
    let active = Settings::from_environment(|name| env::var(name).ok()).is_some();
    move |invoke: Invoke<R>| {
        if is_ours(invoke.message.command(), active) {
            own(invoke)
        } else {
            main(invoke)
        }
    }
}

/// Vrai si la commande `command` est jouée par l'essai : les siennes (`essai_…`), et la fenêtre
/// d'enregistrement seulement quand l'environnement demande un essai (`active`).
fn is_ours(command: &str, active: bool) -> bool {
    command.starts_with(OWN_PREFIX) || (active && command == EXPORT_DIALOG)
}

// Les preuves du suivi des scénarios (journal de l'essai, rapport partiel), à part : ce fichier resterait sinon
// au-delà de la longueur permise.
#[cfg(test)]
#[path = "essai_progress_tests.rs"]
mod progress_tests;

#[cfg(test)]
mod tests {
    use super::*;
    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
    use tauri::Manager as _;
    use tauri::test::{MockRuntime, mock_builder, mock_context, noop_assets};

    fn environment(report: &str, workspace: &str) -> impl Fn(&str) -> Option<String> {
        let (report, workspace) = (report.to_owned(), workspace.to_owned());
        move |name| match name {
            REPORT_VARIABLE => Some(report.clone()),
            WORKSPACE_VARIABLE => Some(workspace.clone()),
            _ => None,
        }
    }

    #[test]
    fn the_settings_come_from_the_two_variables() {
        let settings = Settings::from_environment(environment("/r.json", "/e"));
        assert_eq!(
            settings,
            Some(Settings {
                report: "/r.json".into(),
                workspace: "/e".into(),
                scenarios: None
            })
        );
    }

    #[test]
    fn a_missing_or_empty_variable_is_not_an_essai() {
        assert_eq!(Settings::from_environment(|_| None), None);
        assert_eq!(Settings::from_environment(environment("", "/e")), None);
        assert_eq!(Settings::from_environment(environment("/r.json", "")), None);
        let only_report = |name: &str| (name == REPORT_VARIABLE).then(|| "/r.json".to_owned());
        assert_eq!(Settings::from_environment(only_report), None);
    }

    #[test]
    fn the_settings_are_sent_in_camel_case() {
        let settings = Settings::from_environment(environment("/r.json", "/e"))
            .unwrap_or_else(|| unreachable!("les deux variables sont données"));
        let json = serde_json::to_string(&settings).unwrap_or_default();
        assert_eq!(
            json,
            r#"{"report":"/r.json","workspace":"/e","scenarios":null}"#
        );
    }

    #[test]
    fn the_scenarios_to_play_come_from_an_optional_variable() {
        let with = |value: &'static str| {
            move |name: &str| match name {
                REPORT_VARIABLE => Some("/r.json".to_owned()),
                WORKSPACE_VARIABLE => Some("/e".to_owned()),
                SCENARIOS_VARIABLE => Some(value.to_owned()),
                _ => None,
            }
        };
        let chosen = Settings::from_environment(with("PDF|CRM : fenêtre"));
        assert_eq!(
            chosen.and_then(|settings| settings.scenarios),
            Some("PDF|CRM : fenêtre".to_owned())
        );
        let empty = Settings::from_environment(with(""));
        assert_eq!(empty.map(|settings| settings.scenarios), Some(None));
    }

    #[test]
    fn the_report_is_written_whole_in_a_new_folder() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("sous/dossier/rapport.json");
        write_report(&path, "{\"a\":1}")?;
        assert_eq!(fs::read_to_string(&path)?, "{\"a\":1}");
        write_report(&path, "{\"a\":2}")?;
        assert_eq!(fs::read_to_string(&path)?, "{\"a\":2}");
        let names: Vec<_> = fs::read_dir(path.parent().unwrap_or(folder.path()))?
            .filter_map(Result::ok)
            .map(|entry| entry.file_name())
            .collect();
        assert_eq!(names, ["rapport.json"]);
        Ok(())
    }

    #[test]
    fn a_report_that_cannot_be_written_is_an_error() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let blocker = folder.path().join("fichier");
        fs::write(&blocker, "x")?;
        assert!(write_report(&blocker.join("rapport.json"), "{}").is_err());
        Ok(())
    }

    #[test]
    fn the_folder_of_an_export_is_created() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("Exports/carte.png");
        prepare_destination(&path)?;
        assert!(folder.path().join("Exports").is_dir());
        assert!(!path.exists());
        prepare_destination(Path::new("sans-dossier.png"))?;
        Ok(())
    }

    #[test]
    fn a_file_is_read_in_base64() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("a.bin");
        fs::write(&path, [0x89, b'P', b'N', b'G'])?;
        assert_eq!(read_base64(&path)?, "iVBORw==");
        let missing = essai_read_file(folder.path().join("absent").to_string_lossy().into_owned());
        assert!(missing.is_err_and(|message| message.contains("absent")));
        Ok(())
    }

    #[test]
    fn a_file_is_written_whole_from_base64_with_its_folders() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("Dépôt/Clients.MD");
        let written = essai_write_file(path.to_string_lossy().into_owned(), "IyBDbGllbnRz".into());
        assert_eq!(written, Ok(()));
        assert_eq!(fs::read_to_string(&path)?, "# Clients");
        assert_eq!(
            list_names(&folder.path().join("Dépôt"))?,
            vec!["Clients.MD"]
        );
        Ok(())
    }

    #[test]
    fn a_file_that_is_not_base64_or_cannot_be_written_is_refused() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("a.md").to_string_lossy().into_owned();
        let refused = essai_write_file(path.clone(), "pas du base64 !".into());
        assert!(refused.is_err_and(|message| message.starts_with(&format!("{path} : "))));
        assert!(!folder.path().join("a.md").exists());
        let blocker = folder.path().join("fichier");
        fs::write(&blocker, "x")?;
        let under = blocker.join("b.md").to_string_lossy().into_owned();
        let refused = essai_write_file(under.clone(), "eA==".into());
        assert!(refused.is_err_and(|message| message.starts_with(&format!("{under} : "))));
        Ok(())
    }

    #[test]
    fn a_file_is_removed_from_the_disk_and_a_missing_one_is_refused() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("Supprimée.md");
        fs::write(&path, "x")?;
        let text = path.to_string_lossy().into_owned();
        assert_eq!(essai_remove_file(text.clone()), Ok(()));
        assert!(!path.exists());
        let refused = essai_remove_file(text.clone());
        assert!(refused.is_err_and(|message| message.starts_with(&format!("{text} : "))));
        Ok(())
    }

    #[test]
    fn a_folder_is_listed_by_sorted_names_hidden_ones_included() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        fs::create_dir(folder.path().join("travail 2"))?;
        fs::write(folder.path().join("b.md"), "")?;
        fs::write(folder.path().join(".cache"), "")?;
        let listed = essai_list_folder(folder.path().to_string_lossy().into_owned());
        assert_eq!(
            listed,
            Ok(vec![
                ".cache".to_owned(),
                "b.md".to_owned(),
                "travail 2".to_owned()
            ])
        );
        let missing = folder.path().join("absent").to_string_lossy().into_owned();
        let refused = essai_list_folder(missing.clone());
        assert!(refused.is_err_and(|message| message.starts_with(&format!("{missing} : "))));
        Ok(())
    }

    #[test]
    fn the_destination_is_given_once() {
        let essai = Essai::from_environment();
        assert_eq!(essai.settings, None);
        assert!(essai.destination.lock().is_ok_and(|d| d.is_none()));
    }

    /// Une application simulée qui garde `essai` et une session sur un espace de travail en mémoire.
    pub(super) fn app_with(essai: Essai) -> tauri::App<MockRuntime> {
        let session = Session::new(
            Arc::new(FakeOpener::new(Arc::new(
                InMemoryNoteStore::with_notes(&[]),
            ))),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        );
        mock_builder()
            .manage(essai)
            .manage(Arc::new(session))
            .build(mock_context(noop_assets()))
            .unwrap_or_else(|error| unreachable!("{error}"))
    }

    pub(super) fn essai_with(settings: Option<Settings>) -> Essai {
        Essai {
            settings,
            destination: Mutex::new(None),
            progress: Progress::default(),
            launched: now(),
        }
    }

    pub(super) fn settings_for(report: &Path) -> Settings {
        Settings {
            report: report.to_string_lossy().into_owned(),
            workspace: "/e".into(),
            scenarios: Some("PDF".into()),
        }
    }

    #[test]
    fn the_settings_command_gives_what_the_launch_asked_for() {
        let settings = settings_for(Path::new("/r.json"));
        let app = app_with(essai_with(Some(settings.clone())));
        assert_eq!(essai_settings(app.state()), Some(settings));
        let none = app_with(essai_with(None));
        assert_eq!(essai_settings(none.state()), None);
    }

    #[test]
    fn the_destination_command_keeps_the_file_and_creates_its_folder() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("Exports/carte.png");
        let path = path.to_string_lossy().into_owned();
        let app = app_with(essai_with(None));
        assert_eq!(essai_set_destination(app.state(), path.clone()), Ok(()));
        assert!(folder.path().join("Exports").is_dir());
        let essai = app.state::<Essai>();
        assert_eq!(
            essai.destination.lock().map(|d| d.clone()).ok(),
            Some(Some(path))
        );
        Ok(())
    }

    #[test]
    fn a_destination_whose_folder_cannot_be_made_is_refused_and_not_kept() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let blocker = folder.path().join("fichier");
        fs::write(&blocker, "x")?;
        let path = blocker.join("carte.png").to_string_lossy().into_owned();
        let app = app_with(essai_with(None));
        let result = essai_set_destination(app.state(), path.clone());
        assert!(result.is_err_and(|message| message.starts_with(&format!("{path} : "))));
        let essai = app.state::<Essai>();
        assert_eq!(essai.destination.lock().map(|d| d.clone()).ok(), Some(None));
        Ok(())
    }

    #[test]
    fn the_report_command_writes_the_report_where_the_launch_said() -> io::Result<()> {
        let folder = tempfile::tempdir()?;
        let report = folder.path().join("rapport.json");
        let app = app_with(essai_with(Some(settings_for(&report))));
        assert_eq!(
            essai_write_report(app.state(), "{\"ok\":true}".into()),
            Ok(())
        );
        assert_eq!(fs::read_to_string(&report)?, "{\"ok\":true}");
        Ok(())
    }

    #[test]
    fn the_report_command_without_an_essai_is_an_error_and_writes_nothing() {
        let app = app_with(essai_with(None));
        let result = essai_write_report(app.state(), "{}".into());
        assert!(result.is_err_and(|message| message.contains("aucun essai demandé")));
    }

    #[test]
    fn the_save_window_of_the_essai_gives_the_chosen_file_once_and_remembers_it() {
        let app = app_with(essai_with(None));
        let path = "/Users/moi/Exports/carte.png";
        if let Ok(mut destination) = app.state::<Essai>().destination.lock() {
            *destination = Some(path.to_owned());
        }
        let chosen = choose_export_file(app.state(), app.state());
        assert_eq!(
            chosen,
            Ok(Some(ExportFile {
                path: path.to_owned(),
                folder: "/Users/moi/Exports".to_owned()
            }))
        );
        let session = app.state::<Arc<Session>>();
        assert!(session.chosen_destination(path).is_ok());
        let again = choose_export_file(app.state(), app.state());
        assert!(again.is_err_and(|message| message.contains("aucun fichier d'export donné")));
    }

    #[test]
    fn the_export_dialog_is_replaced_only_when_the_launch_asks_for_an_essai() {
        assert!(is_ours("choose_export_file", true));
        assert!(!is_ours("choose_export_file", false));
        assert!(is_ours("essai_quit", false));
        assert!(is_ours("essai_write_report", true));
        assert!(!is_ours("open_note", true));
        assert!(!is_ours("open_note", false));
    }
}
