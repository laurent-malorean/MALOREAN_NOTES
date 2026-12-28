// La barre d'onglets d'une colonne : un onglet par note ouverte, l'onglet actif mis en avant.
import { t } from "../i18n";
import {
  closableTabs,
  type Column,
  type Placement,
  type Tab,
  type TabGroup,
} from "../state/columns";
import { nameOf } from "../state/folders";
import { showContextMenu } from "../components/assembled/context-menu";
import {
  copyLabel,
  historyLabel,
  markdownCopyLabel,
  type NoteRenaming,
  noteMenu,
  withRename,
} from "./note-menu";
import { iconButton } from "../components/base/button";
import { appIcon } from "../components/base/icon";

/** Ce qu'on peut demander depuis la barre d'onglets d'une colonne. */
export interface TabActions {
  /** Montrer la note de cet onglet. */
  activate(tabId: number): void;
  /** Fermer cet onglet. */
  close(tabId: number): void;
  /** Fermer ces onglets de la colonne de cet onglet, sauf les épinglés. */
  closeGroup(tabId: number, group: TabGroup): void;
  /** Épingler cet onglet, ou le désépingler. */
  togglePin(tabId: number): void;
  /** Ouvrir la note de cet onglet à cet emplacement. */
  place(tabId: number, placement: Placement): void;
  /** On commence à glisser cet onglet, ou on a fini (`null`). */
  drag(tabId: number | null): void;
  /** Ouvrir la fenêtre d'impression du Mac sur cette note. */
  print(note: string): void;
  /** Copier cette note en texte mis en forme. */
  copy(note: string): void;
  /** Copier le texte Markdown de cette note, tel quel. */
  copyMarkdown(note: string): void;
  /** Ouvrir l'historique des versions de cette note. */
  history(note: string): void;
  /** Renommer la note de cet onglet par son menu ; sans lui, le menu n'a pas « Renommer… ». */
  readonly renaming?: NoteRenaming;
}

const NOTE_EXTENSION = ".md";

/** Ce que dit l'onglet : le titre de la note, ou son nom de fichier tant qu'elle n'est pas lue. */
export function tabLabel(tab: Tab): string {
  return tab.title ?? nameOf(tab.note).slice(0, -NOTE_EXTENSION.length);
}

/** Ouvre en `x`, `y` le menu de l'onglet : celui d'une note, puis imprimer, copier et l'historique. */
function showTabMenu(x: number, y: number, tab: Tab, column: Column, actions: TabActions): void {
  const printing = {
    label: t("commun-imprimer-ellipse"),
    icon: "print" as const,
    run: () => actions.print(tab.note),
  };
  const copying = {
    label: copyLabel(),
    icon: "copy" as const,
    run: () => actions.copy(tab.note),
  };
  const markdown = {
    label: markdownCopyLabel(),
    icon: "markdown" as const,
    run: () => actions.copyMarkdown(tab.note),
  };
  const history = {
    label: historyLabel(),
    icon: "history" as const,
    run: () => actions.history(tab.note),
  };
  withRename(tab.note, actions.renaming, (rename) => {
    const menu = noteMenu({
      place: (placement) => actions.place(tab.id, placement),
      close: () => actions.close(tab.id),
      tab: {
        pinned: tab.pinned === true,
        togglePin: () => actions.togglePin(tab.id),
        closable: (group) => closableTabs(column, tab.id, group).length > 0,
        closeGroup: (group) => actions.closeGroup(tab.id, group),
      },
      rename,
    });
    showContextMenu(x, y, [...menu, printing, copying, markdown, history], undefined, {
      subject: tabLabel(tab),
    });
  });
}

/** La croix de l'onglet ; à sa place, pour un onglet épinglé, l'épingle, qui le désépingle. */
function tabButton(tab: Tab, actions: TabActions): HTMLButtonElement {
  const pinned = tab.pinned === true;
  const button = pinned
    ? iconButton(appIcon("pin"), t("menus-onglet-desepingler"), { className: "tab-pin" })
    : iconButton("×", t("commun-fermer-l-onglet"), { className: "tab-close" });
  button.addEventListener("click", (event) => {
    // L'onglet fermé ou désépinglé ne devient pas actif au passage.
    event.stopPropagation();
    if (pinned) actions.togglePin(tab.id);
    else actions.close(tab.id);
  });
  return button;
}

function tabElement(tab: Tab, column: Column, actions: TabActions): HTMLElement {
  const element = document.createElement("div");
  element.className = "tab";
  element.setAttribute("role", "tab");
  element.setAttribute("aria-selected", String(tab.id === column.activeTab));
  element.title = tab.note;
  element.dataset.tab = String(tab.id);
  element.draggable = true;
  element.addEventListener("dragstart", () => actions.drag(tab.id));
  element.addEventListener("dragend", () => actions.drag(null));
  const label = document.createElement("span");
  label.className = "tab-title";
  label.textContent = tabLabel(tab);
  element.addEventListener("click", () => actions.activate(tab.id));
  element.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    showTabMenu(event.clientX, event.clientY, tab, column, actions);
  });
  element.append(label, tabButton(tab, actions));
  return element;
}

/** Ce que montre chaque barre d'onglets, pour ne la redessiner que si cela change. */
const drawn = new WeakMap<HTMLElement, string>();

/**
 * Dessine les onglets de la colonne dans `list`. Les mêmes onglets gardent leurs éléments : un clic
 * qui rend la colonne active (et la redessine) aboutit encore sur l'onglet visé.
 */
export function renderTabs(list: HTMLElement, column: Column, actions: TabActions): void {
  const shown = JSON.stringify([column.tabs, column.activeTab]);
  if (drawn.get(list) === shown) return;
  drawn.set(list, shown);
  list.replaceChildren(...column.tabs.map((tab) => tabElement(tab, column, actions)));
}
