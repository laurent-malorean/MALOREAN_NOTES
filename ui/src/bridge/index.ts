// Seul module qui parle à Rust. Les types viennent de `generated/`, produits par `cargo test`.
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { AppMenu } from "./generated/AppMenu";
import type { AssistantStatus } from "./generated/AssistantStatus";
import type { AttachedFile } from "./generated/AttachedFile";
import type { ChosenFolder } from "./generated/ChosenFolder";
import type { EntryItem } from "./generated/EntryItem";
import type { CanvasArrowItem } from "./generated/CanvasArrowItem";
import type { CanvasCardItem } from "./generated/CanvasCardItem";
import type { CanvasFileItem } from "./generated/CanvasFileItem";
import type { CanvasItem } from "./generated/CanvasItem";
import type { ColumnItem } from "./generated/ColumnItem";
import type { CompanyChoiceItem } from "./generated/CompanyChoiceItem";
import type { CrmActionChangeItem } from "./generated/CrmActionChangeItem";
import type { CrmActionDraftItem } from "./generated/CrmActionDraftItem";
import type { CrmActionItem } from "./generated/CrmActionItem";
import type { CrmCompanyChangeItem } from "./generated/CrmCompanyChangeItem";
import type { CrmCompanyItem } from "./generated/CrmCompanyItem";
import type { CrmFiltersItem } from "./generated/CrmFiltersItem";
import type { CrmItem } from "./generated/CrmItem";
import type { CrmPersonChangeItem } from "./generated/CrmPersonChangeItem";
import type { CrmPersonItem } from "./generated/CrmPersonItem";
import type { CrmProjectChangeItem } from "./generated/CrmProjectChangeItem";
import type { CrmProjectItem } from "./generated/CrmProjectItem";
import type { PlacementItem } from "./generated/PlacementItem";
import type { StageChangeItem } from "./generated/StageChangeItem";
import type { UrgencyItem } from "./generated/UrgencyItem";
import type { WeekItem } from "./generated/WeekItem";
import type { MindMapItem } from "./generated/MindMapItem";
import type { MindNodeItem } from "./generated/MindNodeItem";
import type { PlaceItem } from "./generated/PlaceItem";
import type { DifferenceItem } from "./generated/DifferenceItem";
import type { ExportFile } from "./generated/ExportFile";
import type { ExportFormatItem } from "./generated/ExportFormatItem";
import type { MenuEntryItem } from "./generated/MenuEntryItem";
import type { StandardItem } from "./generated/StandardItem";
import type { WorkspaceChanged } from "./generated/WorkspaceChanged";
import type { WorkspaceInfo } from "./generated/WorkspaceInfo";
import type { WorkspaceItem } from "./generated/WorkspaceItem";
import type { WorkspaceNoteItem } from "./generated/WorkspaceNoteItem";
import type { LinkingNoteItem } from "./generated/LinkingNoteItem";
import type { LinkResolutionItem } from "./generated/LinkResolutionItem";
import type { LinkableItem } from "./generated/LinkableItem";
import type { NoteContent } from "./generated/NoteContent";
import type { NoteListItem } from "./generated/NoteListItem";
import type { NoteOrderItem } from "./generated/NoteOrderItem";
import type { ProposalItem } from "./generated/ProposalItem";
import type { SaveResult } from "./generated/SaveResult";
import type { SavedNote } from "./generated/SavedNote";
import type { ContentTypeItem } from "./generated/ContentTypeItem";
import type { SearchResultItem } from "./generated/SearchResultItem";
import type { TagItem } from "./generated/TagItem";
import type { FolderCountItem } from "./generated/FolderCountItem";
import type { TemplatesFolderItem } from "./generated/TemplatesFolderItem";
import type { NoteTrashed } from "./generated/NoteTrashed";
import type { TrashedNoteItem } from "./generated/TrashedNoteItem";
import type { TrashInfo } from "./generated/TrashInfo";
import type { VersionItem } from "./generated/VersionItem";
import type { WritingActionItem } from "./generated/WritingActionItem";

// L'agenda 12 a son propre fichier : ses commandes et ses types sont ceux du pont.
export * from "./agenda-12";
export * from "./annotations";
export * from "./app-status";
export * from "./claude";
export * from "./codex";
export * from "./favorites";
export * from "./in-out";
export * from "./inbox";
export * from "./index-status";
export * from "./language";
export * from "./mcp-servers";
export * from "./meaning";
export * from "./mind-map";
export * from "./reporting";
export * from "./voice";

export type {
  AppMenu,
  AssistantStatus,
  AttachedFile,
  ChosenFolder,
  EntryItem,
  CanvasArrowItem,
  CanvasCardItem,
  CanvasFileItem,
  CanvasItem,
  ColumnItem,
  CompanyChoiceItem,
  CrmActionChangeItem,
  CrmActionDraftItem,
  CrmActionItem,
  CrmCompanyChangeItem,
  CrmCompanyItem,
  CrmFiltersItem,
  CrmItem,
  CrmPersonChangeItem,
  CrmPersonItem,
  CrmProjectChangeItem,
  CrmProjectItem,
  PlacementItem,
  StageChangeItem,
  UrgencyItem,
  WeekItem,
  MindMapItem,
  MindNodeItem,
  PlaceItem,
  DifferenceItem,
  ExportFile,
  ExportFormatItem,
  MenuEntryItem,
  StandardItem,
  WorkspaceChanged,
  WorkspaceInfo,
  WorkspaceItem,
  WorkspaceNoteItem,
  LinkingNoteItem,
  LinkResolutionItem,
  LinkableItem,
  NoteContent,
  NoteListItem,
  NoteOrderItem,
  ContentTypeItem,
  ProposalItem,
  SaveResult,
  SavedNote,
  SearchResultItem,
  TagItem,
  FolderCountItem,
  TemplatesFolderItem,
  NoteTrashed,
  TrashedNoteItem,
  TrashInfo,
  VersionItem,
  WritingActionItem,
};

export { errorMessage } from "./error-message";

export const reopenLastWorkspace = () => invoke<WorkspaceInfo | null>("reopen_last_workspace");
/** Les espaces de travail, dans l'ordre où on les a ajoutés, l'ouvert marqué. */
export const listWorkspaces = () => invoke<WorkspaceItem[]>("list_workspaces");
/** Fait choisir le dossier d'un nouvel espace de travail ; rend aussi le nom proposé, ou rien. */
export const chooseWorkspaceFolder = () => invoke<ChosenFolder | null>("choose_workspace_folder");
/** Ajoute l'espace de travail `name` sur le dossier `folder`, et l'ouvre. */
export const addWorkspace = (name: string, folder: string) =>
  invoke<WorkspaceInfo>("add_workspace", { name, folder });
/** Ouvre l'espace de travail `name` à la place de celui qui l'était. */
export const openWorkspace = (name: string) => invoke<WorkspaceInfo>("open_workspace", { name });
/** Renomme un espace de travail, sans toucher à ses fichiers ; rend le nom gardé. */
export const renameWorkspace = (name: string, newName: string) =>
  invoke<string>("rename_workspace", { name, newName });
/** Retire un espace de travail de la liste, sans toucher à ses fichiers. */
export const removeWorkspace = (name: string) => invoke<null>("remove_workspace", { name });
/**
 * Les notes d'un dossier, désigné par son chemin (`""` pour la racine de l'espace de travail), dans
 * l'ordre du tri de la liste.
 */
export const listNotes = (folder: string, order: NoteOrderItem) =>
  invoke<NoteListItem[]>("list_notes", { folder, order });
/** Les notes de tout l'espace de travail qui contiennent tous les mots de `query`, dans l'ordre du tri. */
export const searchNotes = (query: string, order: NoteOrderItem) =>
  invoke<SearchResultItem[]>("search_notes", { query, order });
/** Toutes les notes de l'espace de travail, la plus récente en premier : pour l'ouverture rapide. */
export const listAllNotes = () => invoke<WorkspaceNoteItem[]>("list_all_notes");
/** Les notes de tout l'espace de travail qui portent l'étiquette `tag` : le filtre par étiquette. */
export const listTaggedNotes = (tag: string, order: NoteOrderItem) =>
  invoke<NoteListItem[]>("list_tagged_notes", { tag, order });
/** Les notes récentes `paths`, dans cet ordre, sans celles qui n'existent plus. */
export const listRecentNotes = (paths: readonly string[]) =>
  invoke<NoteListItem[]>("list_recent_notes", { paths });
/** Chaque étiquette de l'espace de travail et son nombre de notes, par ordre alphabétique. */
export const listTags = () => invoke<TagItem[]>("list_tags");
/** Le nombre de notes de chaque dossier qui en contient (`""` : la racine), sous-dossiers non comptés. */
export const countNotesByFolder = () => invoke<FolderCountItem[]>("count_notes_by_folder");
/** Les étiquettes du contenu `path`, lues dans son fichier (en-tête d'une note, racine d'un canvas). */
export const noteTags = (path: string) => invoke<string[]>("note_tags", { path });
/** Donne ces étiquettes au contenu `path`, le reste du fichier inchangé ; rend celles qui sont écrites. */
export const changeNoteTags = (path: string, tags: readonly string[]) =>
  invoke<string[]>("change_note_tags", { path, tags });
/** Ce que désigne chacune des cibles de liens (`titre`, `nom.canvas`, `Dossier/titre`), dans le même ordre ; `from` est la note où elles sont écrites. */
export const resolveLinks = (targets: readonly string[], from?: string) =>
  invoke<LinkResolutionItem[]>("resolve_links", { targets, from });
/** Tout ce qu'un lien peut désigner, chacun avec le lien à écrire pour le désigner. */
export const listLinkable = () => invoke<LinkableItem[]>("list_linkable");
/** Les liens entrants de la note `path` : les notes qui pointent vers elle. */
export const listBacklinks = (path: string) =>
  invoke<LinkingNoteItem[]>("list_backlinks", { path });
export const readNote = (path: string) => invoke<NoteContent>("read_note", { path });
/** Enregistre une note lue ou enregistrée avec l'empreinte `fingerprint` (voir la fiche 0014). */
export const saveNote = (path: string, content: string, fingerprint: string) =>
  invoke<SaveResult>("save_note", { path, content, fingerprint });
/** Renomme le contenu `path` : il prend ce titre et son fichier le suit (fiche 0090). */
export const renameNote = (path: string, title: string) =>
  invoke<SaveResult>("rename_note", { path, title });
export const createNote = (folder: string) => invoke<SavedNote>("create_note", { folder });
/** Crée une note dans `folder` depuis le modèle `template`, ses variables remplacées par Rust. */
export const createNoteFromTemplate = (template: string, folder: string) =>
  invoke<SavedNote>("create_note_from_template", { template, folder });
/** La note du jour dans le dossier `journal`, créée par Rust si besoin, depuis `template` s'il y en a un. */
export const createDailyNote = (journal: string, template: string | null) =>
  invoke<SavedNote>("create_daily_note", { journal, template });
/** Crée dans `folder` un cahier de recherche titré `title`. */
export const createResearchNotebook = (folder: string, title: string) =>
  invoke<SavedNote>("create_research_notebook", { folder, title });
/** Ajoute l'entrée `text` à la fin du cahier, à l'heure qu'il est. */
export const addEntry = (path: string, text: string) =>
  invoke<EntryItem>("add_entry", { path, text });
/** Les entrées du cahier, de la plus ancienne à la plus récente. */
export const createCanvas = (folder: string, title: string) =>
  invoke<SavedNote>("create_canvas", { folder, title });
export const readCanvas = (path: string) => invoke<CanvasFileItem>("read_canvas", { path });
export const saveCanvas = (path: string, base: string, canvas: CanvasItem) =>
  invoke<CanvasFileItem>("save_canvas", { path, base, canvas });
export const createMindMap = (folder: string, title: string) =>
  invoke<SavedNote>("create_mind_map", { folder, title });
export const readMindMap = (path: string) => invoke<MindMapItem>("read_mind_map", { path });
export const saveMindMap = (path: string, map: MindMapItem) =>
  invoke<null>("save_mind_map", { path, map });
/** Crée dans `folder` un CRM titré `title` (fiche 0058). */
export const createCrm = (folder: string, title: string) =>
  invoke<SavedNote>("create_crm", { folder, title });
/** Le CRM de la note `path` : filtres appliqués au Kanban et à Ma semaine, semaine qui contient `weekDay` (celle d'aujourd'hui sans jour). */
export const readCrm = (path: string, filters: CrmFiltersItem, weekDay: string | null) =>
  invoke<CrmItem>("read_crm", { path, filters, weekDay });
/** L'e-mail `email` est-il déjà celui d'une autre personne du CRM (hors `except`) ? */
export const crmEmailIsKnown = (crm: string, email: string, except: string | null) =>
  invoke<boolean>("crm_email_is_known", { crm, email, except });
/** Crée une action ; rend sa référence. */
export const createCrmAction = (crm: string, draft: CrmActionDraftItem) =>
  invoke<string>("create_crm_action", { crm, draft });
/** Change un seul champ de l'action `action`. */
export const changeCrmAction = (crm: string, action: string, change: CrmActionChangeItem) =>
  invoke<null>("change_crm_action", { crm, action, change });
/** Met l'action dans la colonne `status`, à la place `placement`. */
export const moveCrmAction = (
  crm: string,
  action: string,
  status: string,
  placement: PlacementItem,
) => invoke<null>("move_crm_action", { crm, action, status, placement });
export const deleteCrmAction = (crm: string, action: string) =>
  invoke<null>("delete_crm_action", { crm, action });
/** Crée une personne, dans l'entreprise `company` ou dans NODATA ; rend sa référence. */
export const createCrmPerson = (crm: string, name: string, company: string | null) =>
  invoke<string>("create_crm_person", { crm, name, company });
export const changeCrmPerson = (crm: string, person: string, change: CrmPersonChangeItem) =>
  invoke<null>("change_crm_person", { crm, person, change });
export const deleteCrmPerson = (crm: string, person: string) =>
  invoke<null>("delete_crm_person", { crm, person });
/** Crée une entreprise ; rend sa référence. */
export const createCrmCompany = (crm: string, name: string) =>
  invoke<string>("create_crm_company", { crm, name });
export const changeCrmCompany = (crm: string, company: string, change: CrmCompanyChangeItem) =>
  invoke<null>("change_crm_company", { crm, company, change });
export const deleteCrmCompany = (crm: string, company: string) =>
  invoke<null>("delete_crm_company", { crm, company });
/** Crée un projet ; rend sa référence. */
export const createCrmProject = (crm: string, name: string) =>
  invoke<string>("create_crm_project", { crm, name });
export const changeCrmProject = (crm: string, project: string, change: CrmProjectChangeItem) =>
  invoke<null>("change_crm_project", { crm, project, change });
export const deleteCrmProject = (crm: string, project: string) =>
  invoke<null>("delete_crm_project", { crm, project });
/** Change les étapes du CRM (ajout, renommage, retrait, déplacement) ; rend les étapes obtenues. */
export const changeCrmStages = (crm: string, change: StageChangeItem) =>
  invoke<string[]>("change_crm_stages", { crm, change });
export const listEntries = (path: string) => invoke<EntryItem[]>("list_entries", { path });
/** Les entrées que Rust reconnaît dans `text`, le texte d'un cahier tel que l'écran le montre : leur numéro d'entrée et leur première ligne. */
export const entriesInText = (text: string) => invoke<EntryItem[]>("entries_in_text", { text });
/** L'adresse qui charge dans la fenêtre un fichier de l'espace de travail, comme une image. */
export const fileAddress = (path: string) => convertFileSrc(path);
export const listFolders = () => invoke<string[]>("list_folders");
/** Crée le dossier `name` dans `parent` ; rend son chemin. */
export const createFolder = (parent: string, name: string) =>
  invoke<string>("create_folder", { parent, name });
/** Renomme un dossier ; rend son nouveau chemin. */
export const renameFolder = (path: string, name: string) =>
  invoke<string>("rename_folder", { path, name });
/** Déplace un dossier dans `into` ; rend son nouveau chemin. */
export const moveFolder = (path: string, into: string) =>
  invoke<string>("move_folder", { path, into });
export const moveNote = (path: string, into: string) =>
  invoke<SavedNote>("move_note", { path, into });
/** Épingle une note en tête de liste, sans changer sa date ; rend son nouveau contenu. */
export const pinNote = (path: string) => invoke<NoteContent>("pin_note", { path });
/** Désépingle une note ; rend son nouveau contenu. */
export const unpinNote = (path: string) => invoke<NoteContent>("unpin_note", { path });

/** Place une note dans la corbeille ; rend son chemin dans la corbeille. */
export const trashNote = (path: string) => invoke<NoteTrashed>("trash_note", { path });
/** Le nombre de fiches qui partent avec la note à la corbeille (celles de son CRM ; 0 pour une note ordinaire). */
export const crmFichesInTrash = (path: string) => invoke<number>("crm_fiches_in_trash", { path });
/** Place un dossier, avec tout ce qu'il contient, dans la corbeille. */
export const trashFolder = (path: string) => invoke<string>("trash_folder", { path });
export const listTrash = () => invoke<TrashInfo>("list_trash");
/** Remet une note de la corbeille à sa place ; rend son chemin, peut-être suffixé. */
export const restoreNote = (path: string) => invoke<SavedNote>("restore_note", { path });
/** Remet un dossier de la corbeille à sa place, avec tout ce qu'il contient. */
export const restoreFolder = (path: string) => invoke<string>("restore_folder", { path });
/** Supprime définitivement tout ce que contient la corbeille. */
export const emptyTrash = () => invoke<null>("empty_trash");
/** Les versions de la note, la plus récente d'abord. */
export const listVersions = (path: string) => invoke<VersionItem[]>("list_versions", { path });
/** Les lignes de la note actuelle et de la version, marquées selon leur origine. */
export const compareVersion = (path: string, version: string) =>
  invoke<DifferenceItem[]>("compare_version", { path, version });
/** Garde une version du texte actuel de la note, s'il diffère de la plus récente. */
export const keepVersion = (path: string) => invoke<null>("keep_version", { path });
/** Revient à une version de la note ; son texte actuel est d'abord gardé comme version. */
export const restoreVersion = (path: string, version: string) =>
  invoke<NoteContent>("restore_version", { path, version });

/** Passe la fenêtre en plein écran, ou l'en fait sortir. */
export const setFullScreen = (on: boolean) => getCurrentWindow().setFullscreen(on);
/** La fenêtre est-elle en plein écran (y compris par le bouton vert ou le menu du Mac) ? */
export const isFullScreen = () => getCurrentWindow().isFullscreen();
/** Même nom côté Rust (`WORKSPACE_CHANGED_EVENT`). */
const WORKSPACE_CHANGED_EVENT = "workspace-changed";
/** Prévient de chaque changement fait dans l'espace de travail hors de l'application. */
export const onWorkspaceChanged = (handler: (change: WorkspaceChanged) => void) =>
  listen<WorkspaceChanged>(WORKSPACE_CHANGED_EVENT, (event) => handler(event.payload));

/** Remplace la barre des menus du Mac par `menus`, de gauche à droite. */
export const installMenu = (menus: AppMenu[]) => invoke<null>("install_menu", { menus });
/** Grise (`enabled` faux) ou rend actifs les éléments de menu des commandes `ids`. */
export const enableMenuItems = (ids: string[], enabled: boolean) =>
  invoke<null>("enable_menu_items", { ids, enabled });
/** Même nom côté Rust (`MENU_COMMAND_EVENT`). */
const MENU_COMMAND_EVENT = "menu-command";
/** Prévient à chaque élément de la barre des menus choisi, avec l'identifiant de sa commande. */
export const onMenuCommand = (handler: (id: string) => void) =>
  listen<string>(MENU_COMMAND_EVENT, (event) => handler(event.payload));

/** Prévient à chaque changement de taille de la fenêtre, entrée et sortie du plein écran comprises. */
export const onWindowResized = (handler: () => void) => getCurrentWindow().onResized(handler);

/** D'où vient un fichier à joindre : collé (seul son type est connu) ou glissé (il a un nom). */
export type AttachmentOrigin =
  | { readonly kind: "pasted"; readonly mediaType: string }
  | { readonly kind: "dropped"; readonly fileName: string };

/**
 * Joint un fichier à la note `path` ; rend le lien à insérer. Les octets partent en base64 dans
 * des arguments JSON, jamais en corps brut avec des en-têtes : le corps brut se perd quand Tauri
 * bascule sur `postMessage` et WebKit peut tronquer un gros corps.
 */
export async function attachFile(
  path: string,
  file: Blob,
  origin: AttachmentOrigin,
): Promise<AttachedFile> {
  const content = base64(new Uint8Array(await file.arrayBuffer()));
  const name =
    origin.kind === "dropped" ? { fileName: origin.fileName } : { mediaType: origin.mediaType };
  return invoke<AttachedFile>("attach_file", { note: path, ...name, content });
}

/**
 * Fait choisir le fichier d'un export dans la fenêtre d'enregistrement du Mac, le nom tiré du
 * titre, dans le dossier de la note `near` si elle est donnée, sinon dans `folder` (dossier du
 * dernier export) ou à défaut dans Documents ; rien si annulé.
 */
export const chooseExportFile = (
  title: string,
  format: ExportFormatItem,
  folder: string | null,
  near: string | null = null,
) => invoke<ExportFile | null>("choose_export_file", { title, format, folder, near });
/** Écrit la note en Markdown au fichier `destination`, ses pièces jointes copiées à côté. */
export const exportMarkdown = (path: string, destination: string) =>
  invoke<null>("export_markdown", { path, destination });
/**
 * Octets en base64. Par morceaux : `String.fromCharCode(...octets)` d'un seul coup dépasse la
 * pile d'appels sur une grande image.
 */
export function base64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = "";
  for (let start = 0; start < bytes.length; start += chunk) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunk));
  }
  return btoa(binary);
}
/**
 * Écrit l'image PNG d'une carte mentale au fichier `destination`. Les octets partent en base64
 * dans des arguments JSON, jamais en corps brut avec un en-tête : le corps brut se perd quand
 * Tauri bascule sur `postMessage` et WebKit peut tronquer un gros corps.
 */
export const exportImage = (destination: string, png: Uint8Array) =>
  invoke<null>("export_image", { destination, png: base64(png) });
/** Imprime la feuille d'impression de l'interface dans le fichier PDF `destination`. */
export const exportPdf = (destination: string) => invoke<null>("export_pdf", { destination });
/** Ouvre la fenêtre d'impression du Mac sur la feuille d'impression de l'interface. */
export const printPage = () => invoke<null>("print_page");
/** Pose dans le presse-papiers du Mac le texte mis en forme `html` et le texte brut `text`. */
export const copyRichText = (html: string, text: string) =>
  invoke<null>("copy_rich_text", { html, text });
/** Pose dans le presse-papiers du Mac le texte Markdown `text`, en texte brut seul. */
export const copyPlainText = (text: string) => invoke<null>("copy_plain_text", { text });
/** Le texte brut du presse-papiers du Mac en ce moment, `null` s'il n'en a pas. */
export const clipboardPlainText = () => invoke<string | null>("clipboard_plain_text");
/** Si l'assistant d'écriture (le modèle d'IA du Mac) peut répondre, sinon pourquoi. */
export const assistantStatus = () => invoke<AssistantStatus>("assistant_status");
/** Ce que l'assistant d'écriture propose pour la sélection ; rien n'est écrit dans la note. */
export const proposeRewriting = (action: WritingActionItem, selection: string) =>
  invoke<ProposalItem>("propose_rewriting", { action, selection });
/** Le dossier des modèles de l'espace de travail ouvert, depuis sa racine ; `null` s'il n'en a pas choisi. */
export const templatesFolder = () => invoke<string | null>("templates_folder");
/** Choisit le dossier des modèles de l'espace de travail ouvert ; `null` pour aucun. */
export const setTemplatesFolder = (folder: string | null) =>
  invoke<null>("set_templates_folder", { folder });
/** Reprend les dossiers des modèles que l'interface gardait avant la fiche 0077 ; rend combien d'espaces ont été repris. */
export const importTemplatesFolders = (chosen: TemplatesFolderItem[]) =>
  invoke<number>("import_templates_folders", { chosen });
/** Ouvre l'adresse web `address` dans le navigateur du Mac ; rien d'autre ne s'ouvre ainsi. */
export const openWebAddress = (address: string) => invoke<null>("open_web_address", { address });
/** Ouvre ce que vise la cible d'un lien Markdown de la note : adresse web dans le navigateur, pièce jointe avec l'application du Mac. */
export const openLinkTarget = (path: string, target: string) =>
  invoke<null>("open_link_target", { path, target });
