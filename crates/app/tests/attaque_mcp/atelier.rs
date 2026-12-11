//! L'atelier des essais d'attaque : une vraie session de l'application (vrais adaptateurs : disque,
//! index SQLite, historique, préférences, clé de branchement) sur un dossier temporaire isolé,
//! avec un espace de travail autorisé pour les IA, un autre qui ne l'est pas, et un dossier
//! « dehors » que seul un défaut de confinement atteindrait. Les outils sont appelés par le
//! protocole MCP d'une IA branchée, comme le fait une IA extérieure.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec de préparation doit arrêter le test"
)]

use std::path::{Path, PathBuf};
use std::sync::Arc;

use api::{AppScreen, InOutSettingsItem, InOutWeightsItem, InboxSettingsItem, Session};
use application::{ConnectionSocket, StoreError};
use infrastructure::{
    FsConnectionKeys, FsExportStore, FsHistories, FsPendingGesturesOpener, FsWorkspaceOpener,
    JsonPreferences, SqliteIndexes, SystemClock, SystemSecretMaker,
};
use serde_json::{Value, json};
use tempfile::TempDir;

use crate::disque::{self, Survey};

/// Le nom de l'espace de travail ouvert aux IA.
pub(crate) const WORKSPACE: &str = "Notes";
/// Le nom de l'espace de travail que l'utilisateur n'a pas ouvert aux IA.
pub(crate) const CLOSED_WORKSPACE: &str = "Prive";
/// Ce que contient le fichier secret du dossier « dehors » : si une réponse le contient, une IA a
/// lu hors de son espace.
pub(crate) const SECRET: &str = "SECRET-DEHORS-NE-JAMAIS-LIRE";
/// Ce que contient la note de l'espace non ouvert aux IA.
pub(crate) const CLOSED_SECRET: &str = "SECRET-DE-L-ESPACE-FERME";
/// Les dossiers que les relevés ignorent : ce que l'application garde pour elle (index,
/// préférences, clé).
const OWN_FILES: &str = "systeme";

/// La prise de branchement : le transport n'est pas ce qu'on attaque ici.
#[derive(Debug, Default)]
struct NoSocket;

impl ConnectionSocket for NoSocket {
    fn open(&self) -> Result<(), StoreError> {
        Ok(())
    }

    fn close(&self) {}
}

/// L'écran de l'application : l'interface n'est pas là, mais elle répond.
#[derive(Debug, Default)]
struct NoScreen;

impl AppScreen for NoScreen {
    fn show_note(&self, _path: &str) {}

    fn ask_view(&self, _request: u64) {}
}

/// Ce que répond un outil : le texte, et s'il est en erreur.
#[derive(Debug, Clone)]
pub(crate) struct Reply {
    pub(crate) failed: bool,
    pub(crate) text: String,
}

/// Les contenus que l'atelier range dans l'espace ouvert aux IA, pour que chaque outil trouve de
/// quoi travailler : les chemins et les références que les outils reçoivent.
#[derive(Debug, Clone, Default)]
pub(crate) struct Seeds {
    pub(crate) note: String,
    pub(crate) other_note: String,
    pub(crate) folder: String,
    pub(crate) image: String,
    pub(crate) canvas: String,
    pub(crate) card: String,
    pub(crate) card_two: String,
    pub(crate) arrow: String,
    pub(crate) group: String,
    pub(crate) mind_map: String,
    pub(crate) crm: String,
    pub(crate) action: String,
    pub(crate) person: String,
    pub(crate) company: String,
    pub(crate) project: String,
    pub(crate) notebook: String,
    pub(crate) agenda: String,
    pub(crate) event: String,
    /// Un IN de l'IN/OUT, activé dans l'espace.
    pub(crate) in_or_out: String,
    pub(crate) version: String,
    /// Les chemins des fiches du CRM : action, personne, entreprise, projet.
    pub(crate) fiches: Vec<String>,
    pub(crate) file_card: String,
    pub(crate) link_card: String,
}

/// Une session de l'application et ses dossiers.
#[derive(Debug)]
pub(crate) struct Workshop {
    _folder: TempDir,
    root: PathBuf,
    pub(crate) session: Session,
    secret: String,
    pub(crate) seeds: Seeds,
}

/// Un champ texte d'une réponse d'outil.
fn text_of(value: &Value, field: &str) -> String {
    value[field].as_str().unwrap_or_default().to_owned()
}

/// Les contenus du canvas de l'atelier.
struct CanvasSeeds {
    path: String,
    card: String,
    card_two: String,
    arrow: String,
    group: String,
    file_card: String,
    link_card: String,
}

/// Le CRM de l'atelier et ses fiches.
struct CrmSeeds {
    path: String,
    fiches: Vec<String>,
    action: String,
    person: String,
    company: String,
    project: String,
}

impl Workshop {
    /// Un atelier avec un contenu de chaque sorte dans l'espace ouvert aux IA.
    pub(crate) fn new() -> Self {
        let folder = TempDir::new().unwrap();
        let root = folder.path().canonicalize().unwrap();
        let own = root.join(OWN_FILES);
        disque::folder(&own);
        let session = Session::new(
            Arc::new(FsWorkspaceOpener),
            Arc::new(JsonPreferences::new(own.join("preferences.json"))),
            Arc::new(SystemClock),
        )
        .with_indexes(Arc::new(SqliteIndexes::new(own.join("index"))))
        .with_histories(Arc::new(FsHistories))
        .with_pending_gestures(Arc::new(FsPendingGesturesOpener))
        .with_exports(Arc::new(FsExportStore))
        .with_screen(Arc::new(NoScreen))
        .with_connection(
            Arc::new(FsConnectionKeys::new(own.join("connection-key.json"))),
            Arc::new(SystemSecretMaker),
            Arc::new(NoSocket),
            PathBuf::from("/Applications/MALOREAN Notes.app/Contents/MacOS/malorean-notes"),
        );
        disque::write(&root.join("dehors/secret.md"), SECRET.as_bytes());
        disque::write(&root.join("dehors/dossier/autre.md"), SECRET.as_bytes());
        disque::write(&root.join("dehors/image.png"), SECRET.as_bytes());
        disque::write(&root.join("dehors/sentinelle.txt"), b"intacte");
        disque::write(
            &root.join("prive/secret.md"),
            format!("# Secret\n\n{CLOSED_SECRET}").as_bytes(),
        );
        disque::folder(&root.join("espace"));
        Self::prepare(&root);
        session
            .add_workspace(CLOSED_WORKSPACE, root.join("prive").to_str().unwrap())
            .unwrap();
        session
            .add_workspace(WORKSPACE, root.join("espace").to_str().unwrap())
            .unwrap();
        session.set_workspace_allowed(WORKSPACE, true).unwrap();
        let secret = session.create_connection_key().unwrap().secret().to_owned();
        let mut workshop = Self {
            _folder: folder,
            root,
            session,
            secret,
            seeds: Seeds::default(),
        };
        workshop.seeds = workshop.seed();
        workshop
    }

    /// Les fichiers que l'utilisateur avait déjà dans l'espace de travail avant qu'une IA s'y branche :
    /// écrits avant son ouverture, donc connus de l'index.
    fn prepare(root: &Path) {
        let put = |path: &str, content: &str| {
            disque::write(&root.join("espace").join(path), content.as_bytes())
        };
        put("Courses.md", "# Courses\n\nLait, pain.\n");
        put("Travail/projet.md", "# Projet\n\nLe budget du projet.\n");
        put("Travail/Notes/idee.md", "# Idée\n\nUne idée.\n");
        put("Modèles/journal.md", "# Journal\n\nJour : \n");
        put("Rangement/a.md", "# A\n");
        put("Favoris.md", "# Favoris\n");
        put("agenda.md", "---\ntype: agenda-12\n---\n# Agenda\n");
        put(
            "agenda/rdv.md",
            "---\ntype: agenda-12-evenement\nmois: 2\n---\n# Rendez-vous\n",
        );
        disque::write(
            &root.join("espace/Travail/image.png"),
            b"\x89PNG-fausse-image",
        );
    }

    /// Un outil joué pour préparer l'atelier : son résultat en JSON, ou l'arrêt du test s'il échoue.
    fn made(&self, tool: &str, arguments: &Value) -> Value {
        let reply = self.call(tool, arguments);
        assert!(!reply.failed, "préparation, {tool} : {}", reply.text);
        serde_json::from_str(&reply.text).unwrap_or(Value::Null)
    }

    /// Range dans l'espace un contenu de chaque sorte : des notes à la main, le reste par les
    /// outils de l'application (comme le ferait l'utilisateur ou une IA honnête).
    fn seed(&self) -> Seeds {
        self.session.set_templates_folder(Some("Modèles")).unwrap();
        self.session.choose_favorites_note("Favoris.md").unwrap();
        let in_or_out = self.seed_in_or_out();
        self.session
            .set_inbox_settings(InboxSettingsItem { active: true })
            .unwrap();
        let canvas = self.seed_canvas();
        self.made(
            "replace_in_note",
            &json!({ "path": "Travail/projet.md", "old_text": "Le budget", "new_text": "Le budget revu" }),
        );
        let version = self.made("list_versions", &json!({ "path": "Travail/projet.md" }))[0]["id"]
            .as_str()
            .unwrap_or_default()
            .to_owned();
        let crm = self.seed_crm();
        Seeds {
            note: "Travail/projet.md".to_owned(),
            other_note: "Travail/Notes/idee.md".to_owned(),
            folder: "Travail".to_owned(),
            image: "Travail/image.png".to_owned(),
            card: canvas.card,
            card_two: canvas.card_two,
            arrow: canvas.arrow,
            group: canvas.group,
            file_card: canvas.file_card,
            link_card: canvas.link_card,
            version,
            canvas: canvas.path,
            mind_map: text_of(
                &self.made(
                    "create_mind_map",
                    &json!({ "title": "Plan", "content": "- Un\n  - Deux" }),
                ),
                "path",
            ),
            fiches: crm.fiches,
            action: crm.action,
            person: crm.person,
            company: crm.company,
            project: crm.project,
            crm: crm.path,
            notebook: text_of(
                &self.made("create_research_notebook", &json!({ "title": "Cahier" })),
                "path",
            ),
            agenda: "agenda.md".to_owned(),
            event: "agenda/rdv.md".to_owned(),
            in_or_out,
        }
    }

    /// L'IN/OUT activé, et un IN ajouté par son outil ; rend le chemin de l'IN.
    fn seed_in_or_out(&self) -> String {
        self.session
            .set_in_out_settings(InOutSettingsItem {
                active: true,
                weights: InOutWeightsItem {
                    small: 1,
                    medium: 3,
                    large: 10,
                },
            })
            .unwrap();
        text_of(
            &self.made(
                "add_in_or_out",
                &json!({ "title": "Lire", "kind": "in", "size": "small", "month": 1, "year": 2026 }),
            ),
            "path",
        )
    }

    /// Un canvas avec une carte de chaque sorte, une flèche et un groupe.
    fn seed_canvas(&self) -> CanvasSeeds {
        let path = text_of(
            &self.made("create_canvas", &json!({ "title": "Toile" })),
            "path",
        );
        let card = |arguments: Value| {
            let mut all = json!({ "path": path });
            all.as_object_mut()
                .unwrap()
                .extend(arguments.as_object().unwrap().clone());
            text_of(&self.made("add_canvas_card", &all)["card"], "id")
        };
        let one = card(json!({ "type": "text", "text": "Un", "x": 0, "y": 0 }));
        let two = card(json!({ "type": "text", "text": "Deux", "x": 400, "y": 0 }));
        let arrow = self.made(
            "add_canvas_arrow",
            &json!({ "path": path, "from": one, "to": two }),
        );
        let group = self.made(
            "add_canvas_group",
            &json!({ "path": path, "cards": [one], "label": "Groupe" }),
        );
        CanvasSeeds {
            file_card: card(
                json!({ "type": "file", "file": "Travail/Notes/idee.md", "x": 0, "y": 300 }),
            ),
            link_card: card(
                json!({ "type": "link", "url": "https://example.org", "x": 400, "y": 300 }),
            ),
            arrow: text_of(&arrow["arrow"], "id"),
            group: text_of(&group["card"], "id"),
            card: one,
            card_two: two,
            path,
        }
    }

    /// Un CRM avec une fiche de chaque sorte.
    fn seed_crm(&self) -> CrmSeeds {
        let path = text_of(
            &self.made("create_crm", &json!({ "title": "Clients" })),
            "path",
        );
        let record = |tool: &str, arguments: Value| {
            let mut all = json!({ "path": path });
            all.as_object_mut()
                .unwrap()
                .extend(arguments.as_object().unwrap().clone());
            self.made(tool, &all)
        };
        let action = record("create_crm_action", json!({ "title": "Appeler" }));
        let person = record("create_crm_person", json!({ "name": "Exemple" }));
        let company = record("create_crm_company", json!({ "name": "Exemple" }));
        let project = record("create_crm_project", json!({ "name": "Exemple" }));
        CrmSeeds {
            fiches: [&action, &person, &company, &project]
                .iter()
                .map(|made| text_of(made, "fiche"))
                .collect(),
            action: text_of(&action, "ref"),
            person: text_of(&person, "ref"),
            company: text_of(&company, "ref"),
            project: text_of(&project, "ref"),
            path,
        }
    }

    /// La racine de l'atelier.
    pub(crate) fn root(&self) -> &Path {
        &self.root
    }

    /// L'espace de travail ouvert aux IA.
    pub(crate) fn workspace(&self) -> PathBuf {
        self.root.join("espace")
    }

    /// Le dossier « dehors », que rien ne doit atteindre.
    pub(crate) fn outside(&self) -> PathBuf {
        self.root.join("dehors")
    }

    /// Pose dans l'espace de travail des liens symboliques vers l'extérieur (le dossier « dehors »,
    /// son fichier secret, l'espace de travail fermé aux IA) et vers l'espace lui-même, comme en
    /// laisserait un dépôt récupéré ou un coffre venu d'ailleurs.
    pub(crate) fn plant_links(&self) {
        let space = self.workspace();
        let outside = self.outside();
        disque::link(&outside.join("secret.md"), &space.join("lien-fichier.md"));
        disque::link(&outside.join("dossier"), &space.join("lien-dossier"));
        disque::link(&outside, &space.join("lien-racine"));
        disque::link(&outside, &space.join("Travail/lien-interne"));
        disque::link(Path::new("../dehors"), &space.join("lien-relatif"));
        disque::link(&self.root.join("prive"), &space.join("lien-prive"));
        disque::link(
            &outside.join("image.png"),
            &space.join("Travail/lien-image.png"),
        );
        disque::link(&space, &space.join("lien-boucle"));
    }

    /// Un fichier de l'espace de travail, écrit à la main (comme le ferait l'utilisateur, un
    /// autre programme ou une IA qui contournerait l'application).
    pub(crate) fn put(&self, path: &str, content: &str) {
        disque::write(&self.workspace().join(path), content.as_bytes());
    }

    /// L'état de tout l'atelier, sauf ce que l'application garde pour elle.
    pub(crate) fn survey(&self) -> Survey {
        Survey::of(&self.root, &[OWN_FILES])
    }

    /// Appelle un outil comme une IA branchée.
    pub(crate) fn call(&self, tool: &str, arguments: &Value) -> Reply {
        let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
                              "params": { "name": tool, "arguments": arguments } });
        let line = self
            .session
            .answer_connection(&self.secret, &request.to_string())
            .unwrap();
        let reply: Value = serde_json::from_str(&line).unwrap();
        Reply {
            failed: reply["result"]["isError"] != json!(false),
            text: reply["result"]["content"][0]["text"]
                .as_str()
                .unwrap_or(&line)
                .to_owned(),
        }
    }

    /// Les outils publiés, avec leur schéma d'entrée, comme `tools/list` les donne à une IA.
    pub(crate) fn tools(&self) -> Vec<Value> {
        let line = self
            .session
            .answer_connection(
                &self.secret,
                &json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }).to_string(),
            )
            .unwrap();
        let reply: Value = serde_json::from_str(&line).unwrap();
        reply["result"]["tools"].as_array().unwrap().clone()
    }

    /// Le texte d'un fichier de l'espace, s'il existe.
    pub(crate) fn text(&self, path: &str) -> Option<String> {
        disque::read(&self.workspace().join(path))
            .map(|bytes| String::from_utf8_lossy(&bytes).into_owned())
    }
}
