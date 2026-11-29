import type { NoteListItem } from "../bridge";
import { t } from "../i18n";
import { dateText } from "../i18n/dates";
import type { Placement } from "../state/columns";
import { typeColorVariable } from "../state/type-colors";
import { type MenuEntry, showContextMenu } from "./context-menu";
import {
  copyLabel,
  historyLabel,
  markdownCopyLabel,
  type NoteRenaming,
  noteMenu,
  openOnClick,
  withRename,
} from "./note-menu";
import { startDragging, stopDragging } from "./dragging";
import { tagChips } from "./tags-view";
import { showFullNameWhenTruncated } from "./truncated-name";

/** Ce que l'utilisateur peut demander depuis la liste des notes. */
export interface NoteActions {
  /** Ouvre la note ; `node`, pour une carte mentale trouvée par un de ses nœuds, est le nœud à y choisir. */
  readonly open: (path: string, node?: string | null) => void;
  readonly pin: (path: string) => void;
  readonly unpin: (path: string) => void;
  readonly trash: (path: string) => void;
  /** Ouvrir la note à cet emplacement (menu de la note). */
  readonly place: (path: string, placement: Placement) => void;
  /** Fermer l'onglet de la note dans la colonne active. */
  readonly closeNote: (path: string) => void;
  /** Filtrer la liste par une étiquette de la note. */
  readonly selectTag: (tag: string) => void;
  /** Exporter la note en PDF ou en Markdown. */
  readonly exportNote: (path: string) => void;
  /** Ouvrir la fenêtre d'impression du Mac sur la note mise en forme. */
  readonly printNote: (path: string) => void;
  /** Copier la note en texte mis en forme, pour la coller dans un mail ou un document. */
  readonly copyNote: (path: string) => void;
  /** Copier le texte Markdown de la note, tel quel. */
  readonly copyMarkdown: (path: string) => void;
  /** Ouvrir l'historique des versions de la note. */
  readonly showHistory: (path: string) => void;
  /** Renommer la note par son menu ; sans lui, le menu n'a pas « Renommer… ». */
  readonly renaming?: NoteRenaming;
}

/** Les touches qui placent la note choisie dans la corbeille. */
const TRASH_KEYS = new Set(["Backspace", "Delete"]);

const PIN = "📌";

function pinMark(): HTMLElement {
  const pin = document.createElement("span");
  pin.className = "note-pin";
  pin.setAttribute("aria-label", t("notes-epinglee"));
  pin.textContent = PIN;
  return pin;
}

/** Les choix du menu d'une note de la liste : le menu d'une note, puis épingler, exporter, copier, historique, corbeille. */
function menuOf(note: NoteListItem, actions: NoteActions, rename?: () => void): MenuEntry[] {
  const pinning = note.pinned
    ? { label: t("notes-desepingler"), icon: "unpin" as const, run: () => actions.unpin(note.path) }
    : { label: t("notes-epingler"), icon: "pin" as const, run: () => actions.pin(note.path) };
  const trashing = {
    label: t("commun-placer-dans-la-corbeille"),
    icon: "trash" as const,
    run: () => actions.trash(note.path),
  };
  const exporting = {
    label: t("commun-exporter-ellipse"),
    icon: "export" as const,
    run: () => actions.exportNote(note.path),
  };
  const printing = {
    label: t("commun-imprimer-ellipse"),
    icon: "print" as const,
    run: () => actions.printNote(note.path),
  };
  const copying = {
    label: copyLabel(),
    icon: "copy" as const,
    run: () => actions.copyNote(note.path),
  };
  const markdown = {
    label: markdownCopyLabel(),
    icon: "markdown" as const,
    run: () => actions.copyMarkdown(note.path),
  };
  const history = {
    label: historyLabel(),
    icon: "history" as const,
    run: () => actions.showHistory(note.path),
  };
  const placing = noteMenu({
    place: (placement) => actions.place(note.path, placement),
    close: () => actions.closeNote(note.path),
    rename,
  });
  return [...placing, pinning, exporting, printing, copying, markdown, history, trashing];
}

/**
 * Le clic droit propose le menu de la note, puis de l'épingler (ou de la désépingler si elle
 * l'est) et de la placer dans la corbeille ; les touches Effacer et Suppr la placent aussi dans
 * la corbeille.
 */
function offerActions(item: HTMLElement, note: NoteListItem, actions: NoteActions) {
  item.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    const { clientX, clientY } = event;
    withRename(note.path, actions.renaming, (rename) =>
      showContextMenu(clientX, clientY, menuOf(note, actions, rename)),
    );
  });
  item.addEventListener("keydown", (event) => {
    if (!TRASH_KEYS.has(event.key)) return;
    event.preventDefault();
    actions.trash(note.path);
  });
}

/**
 * Affiche la liste des notes, chacune avec son repère de type (la couleur de son type de contenu), avec les étiquettes de chacune sous sa date (un clic filtre la
 * liste par l'une d'elles) ; un clic ouvre la note (Cmd+clic : dans un nouvel onglet), un clic droit l'épingle, la désépingle ou
 * la place dans la corbeille, et on peut la glisser vers un dossier.
 */
export function renderNotesList(
  container: HTMLElement,
  notes: readonly NoteListItem[],
  selected: string | null,
  actions: NoteActions,
): void {
  container.replaceChildren(
    ...notes.map((note) => {
      const item = document.createElement("button");
      item.className = "note-item";
      item.classList.toggle("selected", note.path === selected);
      item.style.setProperty("--type-mark-color", typeColorVariable(note.contentType));
      const title = document.createElement("span");
      title.className = "note-title";
      title.textContent = note.title;
      showFullNameWhenTruncated(title);
      const heading = document.createElement("span");
      heading.className = "note-heading";
      heading.append(...(note.pinned ? [pinMark(), title] : [title]));
      const date = document.createElement("span");
      date.className = "note-date";
      date.textContent = dateText(note.modified, { dateStyle: "short", timeStyle: "short" });
      const tags = tagChips(note.tags, actions.selectTag);
      item.append(...(tags ? [heading, date, tags] : [heading, date]));
      openOnClick(item, note.path, actions);
      offerActions(item, note, actions);
      item.draggable = true;
      item.addEventListener("dragstart", () => startDragging({ kind: "note", path: note.path }));
      item.addEventListener("dragend", stopDragging);
      return item;
    }),
  );
}
