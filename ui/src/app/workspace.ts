// L'espace de travail ouvert : ses dossiers et la liste de ses notes (et son tri), les notes
// qu'on y crée, déplace ou épingle, les liens qui mènent d'une note à l'autre, et son index.
import { type CardOpening, createCardOpening } from "./crm-card-opening";
import type { MessageKind } from "./messages";
import type * as Bridge from "../bridge";
import type { LinkResolutionItem, WorkspaceInfo, NoteContent } from "../bridge";
import { t } from "../i18n";
import { notesMoved, noteShown, notesRemoved, type Placement } from "../state/columns";
import type { CardToReveal } from "../state/crm-reveal";
import { declaredType } from "../state/declared-type";
import { movedPath } from "../state/folders";
import type { PreferenceStorage } from "../state/focus-preference";
import { loadNoteOrder, type NoteOrder, saveNoteOrder } from "../state/note-order";
import { formatEntryNumber } from "../state/research-notebook";
import {
  countsRefreshed,
  currentFolder,
  activeTag,
  folderRevealed,
  foldersRefreshed,
  workspaceOpened,
  noteOrder,
  notesRefreshed,
  orderChosen,
  recentOn,
  selectedNote,
  tagsRefreshed,
} from "../state/screen";
import type { OpenColumns } from "./columns";
import type { CurrentScreen } from "./current-screen";
import type { FoldMemory } from "./fold-memory";
import { indexSettings } from "./index-settings";
import type { LayoutMemory } from "./layout-memory";
import type { RecentNotes } from "./recent-notes";

const CRM = "crm";
const NOTE_EXTENSION = /\.md$/i;

export interface WorkspaceDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "listFolders"
    | "listNotes"
    | "listTaggedNotes"
    | "listTags"
    | "countNotesByFolder"
    | "createNote"
    | "resolveLinks"
    | "moveNote"
    | "readNote"
    | "rebuildIndex"
    | "indexOverview"
  >;
  readonly screen: CurrentScreen;
  readonly columns: OpenColumns;
  /** Les colonnes gardées pour chaque espace de travail. */
  readonly layout: Pick<LayoutMemory, "restore">;
  /** Les dossiers pliés gardés pour chaque espace de travail. */
  readonly folds: Pick<FoldMemory, "load">;
  /** Là où le tri de la liste de chaque espace de travail est gardé. */
  readonly storage: PreferenceStorage;
  /** Montre un message quelques secondes. */
  show(message: string, kind?: MessageKind): void;
  /** Lance une action sans l'attendre ; son erreur éventuelle est montrée. */
  run(action: Promise<unknown>): void;
  /** Relance la recherche en cours sur les notes telles qu'elles sont maintenant. */
  search(query: string): Promise<void>;
  /** Les notes récentes, que Récentes montre et qui suivent une note déplacée. */
  readonly recent: Pick<RecentNotes, "list" | "moved">;
}

export interface Workspace {
  /** Le dossier de l'espace de travail ouvert. */
  path(): string;
  /** Ouvre cet espace de travail. */
  open(workspace: WorkspaceInfo): Promise<void>;
  /** Relit les dossiers et la liste des étiquettes. */
  refreshFolders(): Promise<void>;
  /** Relit la liste des étiquettes : une note en a gagné, perdu, ou a disparu. */
  refreshTags(): Promise<void>;
  /**
   * Relit la liste des notes du dossier affiché (ou du filtre par étiquette, ou des notes
   * récentes), et la recherche en cours.
   */
  refreshList(): Promise<void>;
  /** Trie la liste (et la recherche en cours) autrement ; ce tri est gardé pour l'espace de travail. */
  sortBy(order: NoteOrder): Promise<void>;
  /** Crée une note dans le dossier affiché et l'ouvre, prête à écrire. */
  createNote(folder?: string): Promise<void>;
  /**
   * Ouvre la note qu'un lien `[[titre]]` désigne, ce qui est tapé étant enregistré d'abord : dans
   * l'onglet actif, qui garde la note quittée dans son parcours, ou dans un nouvel onglet.
   */
  followLink(title: string, inNewTab: boolean, from?: string | null): Promise<void>;
  /**
   * Ouvre le contenu d'un chemin (ici, ou à `placement`) : une fiche de CRM (action, projet,
   * personne, entreprise) dans son CRM, qui la montre ; le reste comme une note. Vrai pour une fiche.
   */
  openPath(path: string, placement?: Placement): Promise<boolean>;
  /** Ouvre le CRM de la fiche (ici, ou à `placement`) et le lui fait montrer ; `beforeReveal` est appelé entre les deux. */
  revealCard(card: CardToReveal, placement?: Placement, beforeReveal?: () => void): Promise<void>;
  /**
   * Déplace une note dans un autre dossier, dont ceux qui le contiennent se déplient ; la liste
   * reste sur le dossier affiché.
   * Les colonnes qui la montrent la gardent, sous son nouveau chemin, une fois ce qui est tapé enregistré.
   */
  moveNote(path: string, into: string): Promise<void>;
  /**
   * Épingle ou désépingle une note. Ce qui est tapé est enregistré d'abord ; les colonnes qui la
   * montrent affichent son nouvel en-tête.
   */
  changePin(path: string, change: (path: string) => Promise<NoteContent>): Promise<void>;
  /** Reconstruit l'index à partir des fichiers, puis relit les dossiers, les étiquettes et la liste. */
  rebuildIndex(): Promise<void>;
  /** La partie « Index » de l'écran de réglages ; aucune sans espace de travail ouvert. */
  settingsGroups(): HTMLElement[];
}

/** Les notes que la liste montre : celles du dossier, du filtre par étiquette, ou les récentes. */
function listedNotes(deps: WorkspaceDeps) {
  const shown = deps.screen.get();
  const tag = activeTag(shown);
  const order = noteOrder(shown);
  if (recentOn(shown)) return deps.recent.list();
  return tag === null
    ? deps.backend.listNotes(currentFolder(shown), order)
    : deps.backend.listTaggedNotes(tag, order);
}

async function refreshList(deps: WorkspaceDeps) {
  await deps.screen.answer(listedNotes(deps), notesRefreshed);
  await deps.screen.answer(deps.backend.countNotesByFolder(), countsRefreshed);
  const screen = deps.screen.get();
  // Stryker disable next-line ConditionalExpression: l'accueil n'a pas de recherche, la seconde condition l'écarte aussi ; TypeScript exige la première.
  if (screen.kind === "workspace" && screen.search) await deps.search(screen.search.query);
}

/** Aucune colonne gardée : rien à retrouver ni à montrer. */
const NOTHING_SAVED = { columns: null, reveals: new Map<number, CardToReveal>() };

async function openWorkspace(deps: WorkspaceDeps, cards: CardOpening, workspace: WorkspaceInfo) {
  const order = loadNoteOrder(deps.storage, workspace.path);
  const folders = await deps.backend.listFolders();
  const notes = await deps.backend.listNotes("", order);
  const tags = await deps.backend.listTags();
  const folded = deps.folds.load(workspace.path);
  const opened = workspaceOpened(workspace, folders, notes, folded, order);
  const counts = await deps.backend.countNotesByFolder();
  deps.screen.show(countsRefreshed(tagsRefreshed(opened, tags), counts));
  const saved = await deps.layout.restore(workspace.path);
  // Un onglet de fiche gardé avant la fiche 0144 s'ouvre sur son CRM, qui montre la fiche.
  const { columns, reveals } = saved === null ? NOTHING_SAVED : await cards.restored(saved);
  // Sans colonnes gardées : celles d'avant montraient peut-être des notes d'un autre espace de travail.
  await deps.columns.change(
    columns ??
      noteShown(
        notesRemoved(deps.columns.current(), () => true),
        selectedNote(deps.screen.get()),
      ),
  );
  reveals.forEach((card, columnId) => deps.columns.panes().get(columnId)?.revealCrmCard(card));
}

async function sortBy(deps: WorkspaceDeps, workspace: string, order: NoteOrder) {
  deps.screen.show(orderChosen(deps.screen.get(), order));
  saveNoteOrder(deps.storage, workspace, order);
  await refreshList(deps);
}

async function createNote(deps: WorkspaceDeps, folder?: string) {
  const created = await deps.backend.createNote(folder ?? currentFolder(deps.screen.get()));
  await refreshList(deps);
  await deps.columns.openNote(created.path);
  deps.columns.activePane().editor.focus();
}

async function followLink(
  deps: WorkspaceDeps,
  cards: CardOpening,
  link: { title: string; inNewTab: boolean; from: string | null },
) {
  await deps.columns.activePane().flush();
  const { title, inNewTab, from } = link;
  const [resolution] = await deps.backend.resolveLinks([title], from ?? undefined);
  if (resolution?.kind === "found" || resolution?.kind === "entry")
    return openResolved(deps, cards, resolution, inNewTab);
  deps.show(
    resolution?.kind === "ambiguous"
      ? t("espaces-lien-ambigu", { titre: title })
      : t("espaces-note-introuvable", { titre: title }),
    "info",
  );
}

/** Ouvre le contenu que désigne le lien : sa fiche dans son CRM, ou la note ; un lien vers une entrée défile jusqu'à elle. */
async function openResolved(
  deps: WorkspaceDeps,
  cards: CardOpening,
  resolution: Extract<LinkResolutionItem, { kind: "found" | "entry" }>,
  inNewTab: boolean,
) {
  const { path } = resolution;
  if (await followFiche(deps, cards, resolution, inNewTab)) return;
  await (inNewTab ? deps.columns.openNote(path) : deps.columns.followNote(path));
  if (resolution.kind === "entry") await showEntry(deps, resolution.number);
}

/**
 * Un lien vers la fiche d'une action, d'un projet, d'une personne ou d'une entreprise ouvre son CRM, qui montre la fiche (fiche 0144).
 * Faux, sans rien ouvrir, si le contenu n'est pas une telle fiche ou si son CRM n'est pas lisible : il s'ouvre alors comme une note.
 */
async function followFiche(
  deps: WorkspaceDeps,
  cards: CardOpening,
  { kind, path }: { kind: string; path: string },
  inNewTab: boolean,
): Promise<boolean> {
  const card = kind === "found" ? await cards.cardAt(path) : null;
  if (card === null) return false;
  await (inNewTab ? deps.columns.openNote(card.crm) : deps.columns.followNote(card.crm));
  deps.columns.activePane().revealCrmCard(card);
  return true;
}

/** Le cahier du lien vers une entrée est montré : défile jusqu'à l'entrée, sinon dit qu'elle n'existe pas. */
async function showEntry(deps: WorkspaceDeps, number: number) {
  if (!(await deps.columns.activePane().editor.revealEntry(number)))
    deps.show(t("espaces-entree-introuvable", { numero: formatEntryNumber(number) }), "info");
}

async function moveNote(deps: WorkspaceDeps, path: string, into: string) {
  const source = await deps.columns.flushedPath(path);
  const isCrm = declaredType((await deps.backend.readNote(source)).content) === CRM;
  const moved = await deps.backend.moveNote(source, into);
  // Les fiches d'un CRM sont dans le dossier qui porte son nom : elles suivent le CRM.
  const stem = (note: string) => note.replace(NOTE_EXTENSION, "");
  const follow = (note: string) =>
    note === source ? moved.path : isCrm ? movedPath(note, stem(source), stem(moved.path)) : note;
  deps.recent.moved(follow);
  deps.screen.show(folderRevealed(deps.screen.get(), into));
  await refreshList(deps);
  await deps.columns.update((now) => notesMoved(now, follow));
}

async function changePin(
  deps: WorkspaceDeps,
  path: string,
  change: (path: string) => Promise<NoteContent>,
) {
  const source = await deps.columns.flushedPath(path);
  const note = await change(source);
  deps.columns.panes().forEach((pane) => pane.note() === source && pane.editor.show(note.content));
  await refreshList(deps);
}

export function createWorkspace(deps: WorkspaceDeps): Workspace {
  let workspacePath = "";
  const cards = createCardOpening(deps);
  const refreshTags = () => deps.screen.answer(deps.backend.listTags(), tagsRefreshed);
  const open = (workspace: WorkspaceInfo) => {
    workspacePath = workspace.path;
    return openWorkspace(deps, cards, workspace);
  };
  const refreshFolders = async () => {
    const before = currentFolder(deps.screen.get());
    await deps.screen.answer(deps.backend.listFolders(), foldersRefreshed);
    await refreshTags();
    // Le dossier affiché n'est plus montré (caché, disparu) : la liste est celle de son parent.
    if (currentFolder(deps.screen.get()) !== before) await refreshList(deps);
  };
  const rebuildIndex = async () => {
    await deps.backend.rebuildIndex();
    await refreshFolders();
    await refreshList(deps);
    deps.show(t("espaces-index-reconstruit"));
  };
  return {
    path: () => workspacePath,
    open,
    refreshFolders,
    refreshTags,
    refreshList: () => refreshList(deps),
    sortBy: (order) => sortBy(deps, workspacePath, order),
    createNote: (folder) => createNote(deps, folder),
    followLink: (title, inNewTab, from = null) =>
      followLink(deps, cards, { title, inNewTab, from }),
    openPath: cards.open,
    revealCard: cards.reveal,
    moveNote: (path, into) => moveNote(deps, path, into),
    changePin: (path, change) => changePin(deps, path, change),
    rebuildIndex,
    settingsGroups: () =>
      deps.screen.get().kind === "workspace" ? indexSettings(deps, rebuildIndex) : [],
  };
}
