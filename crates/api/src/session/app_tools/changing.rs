//! Les outils de l'application qui créent, changent, rangent ou jettent une note, par les règles
//! de l'application : nom du fichier tiré du titre, en-tête, dossier des pièces jointes, corbeille
//! au lieu d'effacer (fiche 0040). Le garde-fou du web les retient après une lecture du web.

use application::use_cases::{
    AttachWorkspaceFile, CreateNote, CreateNoteFromTemplate, EnsureFolder, ListNotes,
};
use domain::app_tools::AppTool;
use domain::crm::{CrmKind, Name};
use domain::links::same_title;
use domain::mind_map::with_list;
use domain::tag::{retagged, same_tag, tags, writable_tag};
use domain::title::retitled;
use domain::{Folder, FolderName, InvalidFolderName, NoteOrder, NotePath};
use serde::Serialize;
use serde_json::{Value, json};

use super::mind_map::edits_a_mind_map;
use super::{given, optional, required, written};
use crate::ApiError;
use crate::session::Session;

/// Ce qu'un échec dit à Claude : le message de l'application.
fn said(error: impl Into<ApiError>) -> String {
    error.into().message
}

/// Une note créée, renommée ou rangée : son chemin.
#[derive(Debug, Serialize)]
struct Placed {
    path: String,
}

/// Ce que rend l'outil des étiquettes : le chemin et les étiquettes de la note.
fn written_tags(path: &str, tags: &[String]) -> Result<String, String> {
    written(&json!({ "path": path, "tags": tags }))
}

/// Les étiquettes reçues de Claude, telles que l'application les écrit.
fn tags_given(arguments: &Value) -> Result<Vec<String>, String> {
    let given = arguments["tags"]
        .as_array()
        .filter(|tags| !tags.is_empty())
        .ok_or_else(|| "`tags` is missing: a list of tags".to_owned())?;
    given
        .iter()
        .map(|tag| {
            let raw = tag.as_str().unwrap_or_default();
            writable_tag(raw).ok_or_else(|| format!("invalid tag: `{raw}`"))
        })
        .collect()
}

impl Session {
    /// Joue un outil qui crée, change, range ou jette une note.
    pub(super) fn call_changing_tool(
        &self,
        tool: AppTool,
        arguments: &Value,
    ) -> Result<String, String> {
        match tool {
            AppTool::CreateNote => self.tool_create_note(arguments),
            AppTool::CreateFolder => self.tool_create_folder(arguments),
            AppTool::RenameFolder | AppTool::MoveFolder | AppTool::TrashFolder => {
                self.call_folder_tool(tool, arguments)
            }
            AppTool::CreateMindMap => self.tool_create_mind_map(arguments),
            tool if edits_a_mind_map(tool) => self.call_mind_map_tool(tool, arguments),
            AppTool::CreateCrm => self.tool_create_crm(arguments),
            AppTool::AddAgenda12Event => self.tool_add_agenda_12_event(arguments),
            AppTool::CloseAgenda12Event => self.tool_close_agenda_12_event(arguments),
            AppTool::CreateCanvas => self.tool_create_canvas(arguments),
            AppTool::CreateResearchNotebook => self.tool_create_research_notebook(arguments),
            AppTool::CreateNoteFromTemplate => self.tool_create_from_template(arguments),
            AppTool::TrashNote => {
                let trashed = self.trash_note(required(arguments, "path")?);
                written(&json!({ "trashed": trashed.map_err(|e| e.message)?.path }))
            }
            AppTool::RenameNote => self.tool_rename_note(arguments),
            AppTool::MoveNote => self.tool_move_note(arguments),
            AppTool::RestoreVersion => self.tool_restore_version(arguments),
            AppTool::ReplaceInNote => self.tool_replace_in_note(arguments),
            AppTool::AddCanvasCard
            | AppTool::ChangeCanvasCard
            | AppTool::MoveCanvasCard
            | AppTool::ResizeCanvasCard
            | AppTool::RemoveCanvasCard
            | AppTool::AddCanvasArrow
            | AppTool::ChangeCanvasArrow
            | AppTool::RemoveCanvasArrow
            | AppTool::AddCanvasGroup
            | AppTool::ChangeCanvasGroup => self.call_canvas_tool(tool, arguments),
            AppTool::AddTags => self.tool_change_tags(arguments, true),
            AppTool::RemoveTags => self.tool_change_tags(arguments, false),
            AppTool::PinNote => {
                let pinned = self
                    .pin_note(required(arguments, "path")?)
                    .map_err(|e| e.message)?;
                written(&json!({ "path": pinned.path, "pinned": true }))
            }
            AppTool::UnpinNote => {
                let unpinned = self
                    .unpin_note(required(arguments, "path")?)
                    .map_err(|e| e.message)?;
                written(&json!({ "path": unpinned.path, "pinned": false }))
            }
            AppTool::AddFavorite => self.tool_add_favorite(arguments),
            AppTool::RemoveFavorite => self.tool_remove_favorite(arguments),
            AppTool::AddAttachment => self.tool_add_attachment(arguments),
            AppTool::AddEntry => {
                let (path, text) = (required(arguments, "path")?, required(arguments, "text")?);
                let entry = self.add_entry(path, text).map_err(|e| e.message)?;
                written(&json!({ "path": path, "entry": entry }))
            }
            _ => unreachable!("un outil qui ne change rien est joué à part"),
        }
    }

    /// Range une note dans le dossier `folder`, qui est exigé : jamais la racine par défaut, un
    /// déplacement involontaire vers la racine se défait mal. La racine est le texte vide.
    fn tool_move_note(&self, arguments: &Value) -> Result<String, String> {
        let path = required(arguments, "path")?;
        let into = given(arguments, "folder").map_err(|missing| {
            format!("{missing}: give the destination folder, or an empty text for the root")
        })?;
        written(&self.move_note(path, into).map_err(|e| e.message)?)
    }

    /// Remet dans la note le texte d'une de ses versions.
    fn tool_restore_version(&self, arguments: &Value) -> Result<String, String> {
        let (path, version) = (
            required(arguments, "path")?,
            required(arguments, "version")?,
        );
        let restored = self.restore_version(path, version).map_err(|e| e.message)?;
        written(&json!({ "path": restored.path }))
    }

    /// Le dossier `path`, avec chaque dossier qui manque sur son chemin ; un dossier qui existe
    /// déjà est laissé tel quel.
    pub(super) fn tool_create_folder(&self, arguments: &Value) -> Result<String, String> {
        let wanted = self.typed_folder(required(arguments, "path")?)?;
        let path = self.ensure_folder(&wanted)?.to_path();
        written(&Placed { path })
    }

    /// Le dossier `folder` d'un outil qui crée un contenu : le chemin est lu entier d'abord (un
    /// chemin refusé ne laisse rien derrière lui), puis chaque nom neuf est un nom saisi.
    fn folder_argument(&self, arguments: &Value) -> Result<Folder, String> {
        let path = optional(arguments, "folder").unwrap_or_default();
        Folder::parse(path).map_err(said)?;
        self.typed_folder(path)
    }

    /// Le dossier que désigne le chemin envoyé par l'IA pour créer des dossiers : un nom qui existe
    /// déjà à cette place est lu tel quel, espaces autour comprises (`Matériel ` n'est pas
    /// `Matériel`, fiche 0161) ; un nom neuf est un nom saisi, dont les espaces autour sont retirées.
    /// Le chemin entier est lu avant qu'un dossier soit créé : un chemin refusé (absolu, `..`,
    /// caché) ne laisse rien derrière lui (fiche 0156).
    fn typed_folder(&self, path: &str) -> Result<Folder, String> {
        // Un chemin qui commence par `/` est un chemin du disque, pas un chemin de l'espace de
        // travail : refusé, pas relu depuis la racine.
        if path.starts_with('/') {
            return Err(said(InvalidFolderName(path.to_owned())));
        }
        let existing = self
            .list_existing_folders()
            .map_err(|error| error.message)?;
        let mut wanted = Folder::root();
        for part in path.split('/').filter(|name| !name.is_empty()) {
            // Un nom qui existe l'est à la casse près (`journal` pour `Journal`, fiche 0172) : le
            // dossier prend la graphie qu'il a.
            let same = FolderName::existing(part)
                .map(|name| wanted.join(name))
                .ok()
                .filter(|folder| folder.is_among(&existing))
                .map(|folder| folder.spelled_like(&existing));
            wanted = match same {
                Some(folder) => folder,
                None => wanted.join(FolderName::parse(part).map_err(said)?),
            };
        }
        // Le chemin entier, avec ses bornes de longueur, est lu avant de créer le premier dossier.
        Folder::parse(&wanted.to_path()).map_err(said)
    }

    /// Le dossier `wanted` existe, avec chaque dossier qui manquait sur son chemin, par le cas
    /// d'usage de l'écran et du journal ; rend le dossier sous sa graphie réelle.
    fn ensure_folder(&self, wanted: &Folder) -> Result<Folder, String> {
        let store = self.store().map_err(|error| error.message)?;
        EnsureFolder::new(&*store).execute(wanted).map_err(said)
    }

    /// Une carte mentale neuve, titrée `title`, dans `folder` : sa liste de départ `content`.
    fn tool_create_mind_map(&self, arguments: &Value) -> Result<String, String> {
        let title = required(arguments, "title")?;
        let folder = self.folder_argument(arguments)?;
        let folder = self.ensure_folder(&folder)?;
        let content = with_list(title, optional(arguments, "content").unwrap_or_default());
        let store = self.store().map_err(|error| error.message)?;
        let created = CreateNote::new(&*store)
            .with_content(&folder, &content)
            .map_err(said)?;
        written(&Placed {
            path: created.to_path(),
        })
    }

    /// Un CRM neuf, titré `title`, dans `folder` (créé avec ses parents) ; rend son chemin. Un
    /// titre refusé ne crée rien, pas même le dossier.
    fn tool_create_crm(&self, arguments: &Value) -> Result<String, String> {
        let title = required(arguments, "title")?;
        Name::parse(title).map_err(|error| error.to_string())?;
        let folder = self.folder_argument(arguments)?;
        let folder = self.ensure_folder(&folder)?;
        let created = self.create_crm(&folder.to_path(), title).map_err(said)?;
        written(&created)
    }

    /// Un cahier de recherche neuf, sans entrée, titré `title`, dans `folder` (créé avec ses
    /// parents) par le cas d'usage de l'écran ; rend son chemin. Un dossier refusé ne crée rien.
    fn tool_create_research_notebook(&self, arguments: &Value) -> Result<String, String> {
        let title = required(arguments, "title")?;
        let folder = self.folder_argument(arguments)?;
        let folder = self.ensure_folder(&folder)?;
        let created = self
            .create_research_notebook(&folder.to_path(), title)
            .map_err(said)?;
        written(&created)
    }

    /// Un canvas vide, titré `title`, dans `folder` (créé avec ses parents) par le cas d'usage de
    /// l'interface ; rend son chemin. Un dossier refusé ne crée rien.
    fn tool_create_canvas(&self, arguments: &Value) -> Result<String, String> {
        let title = required(arguments, "title")?;
        let folder = self.folder_argument(arguments)?;
        let folder = self.ensure_folder(&folder)?;
        let created = self.create_canvas(&folder.to_path(), title).map_err(said)?;
        written(&created)
    }

    /// Une note neuve, titrée `title`, dans `folder` : son texte `text` sous ce titre.
    pub(super) fn tool_create_note(&self, arguments: &Value) -> Result<String, String> {
        let title = required(arguments, "title")?;
        let folder = self.folder_argument(arguments)?;
        // Un dossier neuf se crée avec la note : Claude n'a pas à l'appeler avant.
        let folder = self.ensure_folder(&folder)?;
        let content = retitled(
            optional(arguments, "text").unwrap_or_default(),
            title.trim(),
        );
        let store = self.store().map_err(|error| error.message)?;
        let created = CreateNote::new(&*store)
            .with_content(&folder, &content)
            .map_err(said)?;
        written(&Placed {
            path: created.to_path(),
        })
    }

    /// Une note tirée du modèle nommé `template` (titre ou nom du fichier, dans le dossier des
    /// modèles du tour), titrée `title`.
    pub(super) fn tool_create_from_template(&self, arguments: &Value) -> Result<String, String> {
        let (name, title) = (
            required(arguments, "template")?,
            required(arguments, "title")?,
        );
        let folder = self.folder_argument(arguments)?;
        let templates_folder = self.chosen_templates_folder()?;
        let index = self.index().map_err(|error| error.message)?;
        let templates = ListNotes::new(&*index)
            .execute(&templates_folder, NoteOrder::Title)
            .map_err(said)?;
        let template = templates
            .iter()
            .find(|template| {
                same_title(template.title(), name)
                    || template.path().name().as_str().strip_suffix(".md") == Some(name)
            })
            .ok_or_else(|| format!("no template `{name}`: see list_templates"))?;
        let store = self.store().map_err(|error| error.message)?;
        let created = CreateNoteFromTemplate::new(&*store, &*self.clock)
            .titled(template.path(), &folder, title.trim())
            .map_err(said)?;
        written(&Placed {
            path: created.to_path(),
        })
    }

    /// Change le titre d'un contenu par le renommage de l'écran (fiche 0090) : mêmes refus (une
    /// fiche de CRM, un titre vide), un titre déjà pris dans le dossier reçoit un numéro (fiche
    /// 0117), un CRM emmène le dossier de ses fiches, un canvas prend le nom du titre. Rend le
    /// titre obtenu (numéroté s'il était pris) et les notes dont un lien visait l'ancien titre, à
    /// reprendre par Claude.
    pub(super) fn tool_rename_note(&self, arguments: &Value) -> Result<String, String> {
        let (path, title) = (required(arguments, "path")?, required(arguments, "title")?);
        let linking = self.list_backlinks(path).map_err(|error| error.message)?;
        let renamed = self
            .rename_note(path, title.trim())
            .map_err(|error| error.message)?;
        written(&json!({
            "path": renamed.path,
            "title": renamed.title,
            "linking_notes_to_update": linking,
        }))
    }

    /// Remplace un texte par un autre dans une note simple (fiche 0075). `old_text` et `new_text`
    /// sont pris tels quels, sans retirer les espaces ni les retours à la ligne : `new_text` peut
    /// être vide (supprimer), `old_text` vide est refusé par la règle du remplacement.
    pub(super) fn tool_replace_in_note(&self, arguments: &Value) -> Result<String, String> {
        let path = required(arguments, "path")?;
        let exact = |field: &str| {
            arguments[field]
                .as_str()
                .ok_or_else(|| format!("`{field}` is missing"))
        };
        let (old_text, new_text) = (exact("old_text")?, exact("new_text")?);
        let replace_all = arguments["replace_all"].as_bool().unwrap_or(false);
        let replaced = self
            .replace_in_note(path, old_text, new_text, replace_all)
            .map_err(said)?;
        written(&replaced)
    }

    /// Ajoute ou retire des étiquettes dans l'en-tête de la note, sans toucher au reste.
    pub(super) fn tool_change_tags(
        &self,
        arguments: &Value,
        adding: bool,
    ) -> Result<String, String> {
        let path = required(arguments, "path")?;
        let given = tags_given(arguments)?;
        // Un canvas n'a pas d'en-tête : ses étiquettes sont la propriété `tags` de la racine du
        // fichier, que lisent et écrivent les cas d'usage du champ d'étiquettes (fiche 0079). Une
        // fiche de CRM passe aussi par eux : ses étiquettes sont celles du CRM, écrites avec la
        // garde de ses fiches (fiche 0081) ; son nom de fichier ne change de toute façon jamais
        // (`plan_save`).
        let is_canvas = NotePath::parse(path).is_ok_and(|note| note.name().is_canvas());
        let read = self.read_note(path);
        let is_crm = read
            .as_ref()
            .is_ok_and(|read| CrmKind::of(&read.content).is_some());
        if is_canvas || is_crm {
            return self.change_field_tags(path, &given, adding);
        }
        let read = read.map_err(|error| error.message)?;
        let mut kept = tags(&read.content);
        if adding {
            for tag in given {
                if !kept.iter().any(|known| same_tag(known, &tag)) {
                    kept.push(tag);
                }
            }
        } else {
            kept.retain(|known| !given.iter().any(|tag| same_tag(known, tag)));
        }
        let content = retagged(&read.content, &kept);
        if content != read.content {
            self.save_note(path, &content, &read.fingerprint)
                .map_err(|error| error.message)?;
        }
        written_tags(path, &kept)
    }

    /// Ajoute ou retire des étiquettes de la propriété `tags` d'un canvas ou d'une fiche de CRM, sans
    /// toucher au reste du fichier ni à son nom, par le champ d'étiquettes de l'interface.
    fn change_field_tags(
        &self,
        path: &str,
        given: &[String],
        adding: bool,
    ) -> Result<String, String> {
        let mut kept = self.note_tags(path).map_err(|error| error.message)?;
        if adding {
            for tag in given {
                if !kept.iter().any(|known| same_tag(known, tag)) {
                    kept.push(tag.clone());
                }
            }
        } else {
            kept.retain(|known| !given.iter().any(|tag| same_tag(known, tag)));
        }
        let written = self
            .change_note_tags(path, &kept)
            .map_err(|error| error.message)?;
        written_tags(path, &written)
    }

    /// Copie un fichier de l'espace de travail (image ou PDF) dans le dossier de pièces jointes
    /// de la note et ajoute son lien à la fin de la note.
    pub(super) fn tool_add_attachment(&self, arguments: &Value) -> Result<String, String> {
        let (path, file) = (required(arguments, "path")?, required(arguments, "file")?);
        let note = NotePath::parse(path).map_err(said)?;
        let (folder, name) = file.rsplit_once('/').unwrap_or(("", file));
        let folder = Folder::parse(folder).map_err(said)?;
        let store = self.store().map_err(|error| error.message)?;
        let link = AttachWorkspaceFile::new(&*store, &*self.clock)
            .execute(&note, &folder, name)
            .map_err(said)?;
        written(&json!({ "path": path, "link": link }))
    }
}
