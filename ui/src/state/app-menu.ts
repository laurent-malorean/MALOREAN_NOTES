// Barre des menus du Mac : ses menus et leurs éléments, rangés comme le veut Apple. Un élément
// de commande ne donne que l'identifiant : son nom et son raccourci viennent de la liste des
// commandes, la même que la palette et les raccourcis.
import type { AppMenu, MenuEntryItem, StandardItem } from "../bridge";
import { MENU_COMMANDS, type MenuCommandId, shortcutOf } from "./commands";
import { t } from "../i18n";
import { isTapShortcut } from "./tap-shortcut";

/** Un élément de menu : une commande (nom de la palette sauf `label`, lu dans le catalogue au moment de construire la barre), un élément standard, un trait. */
export type MenuItemDef =
  | { readonly command: MenuCommandId; readonly label?: () => string }
  | { readonly standard: StandardItem; readonly label: () => string }
  | "separator";

/** Un menu de la barre : son titre, son rôle pour le Mac, ses éléments. */
export interface MenuDef {
  /** Le titre du menu, lu dans le catalogue à chaque fois qu'on le demande. */
  readonly title: string;
  readonly role?: "window" | "help";
  readonly items: readonly MenuItemDef[];
}

/** La barre des menus, de gauche à droite. */
export const APP_MENU: readonly MenuDef[] = [
  {
    get title() {
      return t("commun-nom-application");
    },
    items: [
      { command: "about" },
      "separator",
      { command: "open-settings", label: () => t("menus-reglages") },
      "separator",
      { standard: "services", label: () => t("menus-services") },
      "separator",
      { standard: "hide", label: () => t("menus-masquer", { nom: t("commun-nom-application") }) },
      { standard: "hideOthers", label: () => t("commun-masquer-les-autres") },
      { standard: "showAll", label: () => t("menus-tout-afficher") },
      "separator",
      { standard: "quit", label: () => t("menus-quitter", { nom: t("commun-nom-application") }) },
    ],
  },
  {
    get title() {
      return t("menus-fichier");
    },
    items: [
      { command: "new-note" },
      { command: "new-note-from-template", label: () => t("menus-nouvelle-note-depuis-un-modele") },
      { command: "daily-note" },
      { command: "weekly-reporting" },
      { command: "new-research-notebook", label: () => t("menus-nouveau-cahier-de-recherche") },
      { command: "new-mind-map", label: () => t("menus-nouvelle-carte-mentale") },
      { command: "new-canvas", label: () => t("menus-nouveau-canvas") },
      { command: "new-crm", label: () => t("menus-nouveau-crm") },
      { command: "new-agenda-12", label: () => t("menus-nouvel-agenda-12") },
      { command: "new-folder" },
      "separator",
      { command: "quick-open", label: () => t("menus-ouverture-rapide") },
      { command: "open-link" },
      { command: "new-tab", label: () => t("menus-nouvel-onglet") },
      { command: "close-tab" },
      "separator",
      { command: "export-note" },
      { command: "print-note" },
      { command: "note-history" },
      "separator",
      { command: "switch-workspace", label: () => t("menus-changer-d-espace-de-travail") },
      { command: "add-workspace", label: () => t("commun-ajouter-un-espace-de-travail-ellipse") },
      {
        command: "rename-workspace",
        label: () => t("commun-renommer-l-espace-de-travail-ellipse"),
      },
      { command: "remove-workspace", label: () => t("menus-retirer-un-espace-de-travail") },
      "separator",
      { command: "show-trash" },
      { command: "rebuild-index" },
    ],
  },
  {
    get title() {
      return t("menus-edition");
    },
    items: [
      { standard: "undo", label: () => t("commun-defaire") },
      { standard: "redo", label: () => t("commun-retablir") },
      "separator",
      { standard: "cut", label: () => t("commun-couper") },
      { standard: "copy", label: () => t("commun-copier") },
      { standard: "paste", label: () => t("commun-coller") },
      { standard: "selectAll", label: () => t("commun-tout-selectionner") },
      "separator",
      { command: "copy-note" },
      { command: "copy-markdown" },
      "separator",
      { command: "find-in-note", label: () => t("menus-rechercher") },
      { command: "find-and-replace", label: () => t("menus-rechercher-et-remplacer") },
      { command: "search-workspace", label: () => t("menus-rechercher-dans-toutes-les-notes") },
      "separator",
      { command: "correct-selection", label: () => t("menus-corriger-la-selection") },
      { command: "rephrase-selection", label: () => t("menus-reformuler-la-selection") },
      { command: "summarize-selection", label: () => t("menus-resumer-la-selection") },
      { command: "annotate-selection", label: () => t("menus-annoter-la-selection") },
      "separator",
      { command: "voice-input" },
    ],
  },
  {
    get title() {
      return t("menus-format");
    },
    items: [
      { command: "bold" },
      { command: "italic" },
      { command: "insert-link" },
      "separator",
      { command: "heading-1" },
      { command: "heading-2" },
      { command: "heading-3" },
      "separator",
      { command: "bullet-list" },
      { command: "numbered-list" },
      "separator",
      { command: "insert-date" },
    ],
  },
  {
    get title() {
      return t("menus-presentation");
    },
    items: [
      { command: "toggle-side-panels" },
      { command: "toggle-full-screen" },
      "separator",
      { command: "toggle-focus" },
      { command: "toggle-typewriter" },
      { command: "toggle-outline" },
      { command: "toggle-annotations" },
      { command: "toggle-related-notes" },
      { command: "toggle-claude-column" },
      { command: "toggle-codex-column" },
      "separator",
      { command: "split-column" },
      { command: "next-tab" },
      { command: "previous-tab" },
      "separator",
      { command: "sort-notes", label: () => t("menus-trier-la-liste") },
      "separator",
      { command: "canvas-fit" },
      { command: "canvas-go-to-group", label: () => t("menus-canvas-aller-a-un-groupe") },
      { command: "canvas-export-image", label: () => t("menus-canvas-exporter-en-image") },
    ],
  },
  {
    get title() {
      return t("menus-fenetre");
    },
    role: "window",
    items: [
      { standard: "minimize", label: () => t("commun-placer-dans-le-dock") },
      { standard: "zoom", label: () => t("menus-reduire-agrandir") },
      "separator",
      { standard: "bringAllToFront", label: () => t("menus-tout-ramener-au-premier-plan") },
    ],
  },
  {
    get title() {
      return t("commun-aide");
    },
    role: "help",
    items: [{ command: "command-palette", label: () => t("menus-palette-de-commandes") }],
  },
];

/** Les commandes qui visent la note de la colonne active : grisées tant qu'aucune n'est montrée. */
export const NOTE_COMMANDS: ReadonlySet<MenuCommandId> = new Set<MenuCommandId>([
  "find-in-note",
  "find-and-replace",
  "close-tab",
  "split-column",
  "export-note",
  "print-note",
  "copy-note",
  "copy-markdown",
  "note-history",
  "open-link",
  "bold",
  "italic",
  "insert-link",
  "heading-1",
  "heading-2",
  "heading-3",
  "bullet-list",
  "numbered-list",
  "insert-date",
  "annotate-selection",
  "voice-input",
]);

/**
 * Les commandes de l'aide à l'écriture : grisées tant que l'assistant d'écriture n'a pas dit qu'il
 * peut répondre, et pour de bon sur un Mac sans Apple Intelligence.
 */
export const ASSISTANT_COMMANDS: ReadonlySet<MenuCommandId> = new Set<MenuCommandId>([
  "correct-selection",
  "rephrase-selection",
  "summarize-selection",
]);

/** Un raccourci écrit comme dans la palette (`Cmd+Maj+N`), écrit pour le Mac (`Cmd+Shift+N`). */
export function accelerator(shortcut: string): string {
  return shortcut.replace("Maj", "Shift");
}

const BY_ID: ReadonlyMap<string, (typeof MENU_COMMANDS)[number]> = new Map(
  MENU_COMMANDS.map((command) => [command.id, command]),
);

/** L'identifiant reçu de la barre des menus, s'il désigne une commande ; sinon rien. */
export function menuCommand(id: string): MenuCommandId | null {
  return BY_ID.get(id)?.id ?? null;
}

function entry(item: MenuItemDef, noteShown: boolean): MenuEntryItem {
  if (item === "separator") return { kind: "separator" };
  if ("standard" in item) return { kind: "standard", item: item.standard, label: item.label() };
  const command = BY_ID.get(item.command);
  if (command === undefined) throw new Error(`commande inconnue : ${item.command}`);
  const shortcut = shortcutOf(command);
  return {
    kind: "command",
    id: command.id,
    label: item.label?.() ?? command.label,
    // Une touche de modificateur seule n'est pas un raccourci de menu : la fenêtre la lit au tapotement.
    accelerator: shortcut === undefined || isTapShortcut(shortcut) ? null : accelerator(shortcut),
    enabled: (noteShown || !NOTE_COMMANDS.has(command.id)) && !ASSISTANT_COMMANDS.has(command.id),
  };
}

/**
 * La barre des menus à construire, ses commandes d'une note grisées si aucune note n'est montrée,
 * celles de l'aide à l'écriture grisées en attendant l'assistant d'écriture.
 */
export function menuBar(noteShown: boolean, menus: readonly MenuDef[] = APP_MENU): AppMenu[] {
  return menus.map((menu) => ({
    title: menu.title,
    role: menu.role ?? null,
    entries: menu.items.map((item) => entry(item, noteShown)),
  }));
}
