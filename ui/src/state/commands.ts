// Palette de commandes : les actions de l'application, avec leur raccourci.
import { t } from "../i18n";
import { matching } from "./quick-open";

export type CommandId =
  | "quick-open"
  | "open-link"
  | "new-note"
  | "new-note-from-template"
  | "daily-note"
  | "weekly-reporting"
  | "new-research-notebook"
  | "new-mind-map"
  | "new-canvas"
  | "new-crm"
  | "new-agenda-12"
  | "canvas-fit"
  | "canvas-go-to-group"
  | "canvas-export-image"
  | "new-folder"
  | "search-workspace"
  | "find-in-note"
  | "find-and-replace"
  | FormatCommandId
  | "insert-date"
  | "correct-selection"
  | "rephrase-selection"
  | "summarize-selection"
  | "annotate-selection"
  | "voice-input"
  | "toggle-focus"
  | "toggle-typewriter"
  | "toggle-outline"
  | "toggle-annotations"
  | "toggle-related-notes"
  | "toggle-claude-column"
  | "toggle-codex-column"
  | "toggle-full-screen"
  | "toggle-side-panels"
  | "new-tab"
  | "close-tab"
  | "next-tab"
  | "previous-tab"
  | "split-column"
  | "export-note"
  | "print-note"
  | "copy-note"
  | "copy-markdown"
  | "note-history"
  | "sort-notes"
  | "show-trash"
  | "open-settings"
  | "about"
  | "switch-workspace"
  | "add-workspace"
  | "rename-workspace"
  | "remove-workspace"
  | "rebuild-index";

/** Les commandes de mise en forme : la syntaxe Markdown posée autour de la sélection ou sur ses lignes. */
export type FormatCommandId =
  | "bold"
  | "italic"
  | "insert-link"
  | "heading-1"
  | "heading-2"
  | "heading-3"
  | "bullet-list"
  | "numbered-list";

export interface Command {
  readonly id: CommandId;
  readonly label: string;
  /** Le raccourci, écrit comme dans les menus du Mac. */
  readonly shortcut?: string;
}

/** Une commande : son nom est lu dans le catalogue à chaque fois qu'on le demande, il suit donc la langue de l'interface. */
function defineCommand(id: CommandId, label: () => string, shortcut?: string): Command {
  return {
    id,
    get label() {
      return label();
    },
    ...(shortcut === undefined ? {} : { shortcut }),
  };
}

/** Les commandes, dans l'ordre de la palette. Une nouvelle action s'ajoute ici. */
export const COMMANDS: readonly Command[] = [
  defineCommand("quick-open", () => t("commandes-ouvrir-une-note"), "Cmd+O"),
  defineCommand("open-link", () => t("commandes-ouvrir-le-lien")),
  defineCommand("new-note", () => t("commun-nouvelle-note"), "Cmd+N"),
  defineCommand(
    "new-note-from-template",
    () => t("commun-nouvelle-note-depuis-un-modele"),
    "Cmd+Maj+N",
  ),
  defineCommand("daily-note", () => t("commandes-note-du-jour"), "Cmd+Maj+J"),
  defineCommand("weekly-reporting", () => t("commandes-reporting-de-la-semaine")),
  defineCommand("new-research-notebook", () => t("commun-nouveau-cahier-de-recherche")),
  defineCommand("new-mind-map", () => t("commun-nouvelle-carte-mentale")),
  defineCommand("new-canvas", () => t("commandes-canvas-creer")),
  defineCommand("canvas-fit", () => t("commandes-canvas-tout-voir")),
  defineCommand("canvas-go-to-group", () => t("commandes-canvas-aller-a-un-groupe")),
  defineCommand("canvas-export-image", () => t("commandes-canvas-exporter-en-image")),
  defineCommand("new-crm", () => t("commun-nouveau-crm")),
  defineCommand("new-agenda-12", () => t("commun-nouvel-agenda-12")),
  defineCommand("new-folder", () => t("commun-nouveau-dossier")),
  defineCommand("search-workspace", () => t("commun-rechercher-dans-toutes-les-notes")),
  defineCommand("find-in-note", () => t("commandes-rechercher-dans-la-note"), "Cmd+F"),
  defineCommand("find-and-replace", () => t("commandes-rechercher-et-remplacer"), "Alt+Cmd+F"),
  defineCommand("bold", () => t("commandes-gras"), "Cmd+B"),
  defineCommand("italic", () => t("commandes-italique"), "Cmd+I"),
  defineCommand("insert-link", () => t("commandes-lien"), "Cmd+K"),
  defineCommand("heading-1", () => t("commandes-titre-1"), "Cmd+1"),
  defineCommand("heading-2", () => t("commandes-titre-2"), "Cmd+2"),
  defineCommand("heading-3", () => t("commandes-titre-3"), "Cmd+3"),
  defineCommand("bullet-list", () => t("commandes-liste-a-puces"), "Cmd+Maj+8"),
  defineCommand("numbered-list", () => t("commandes-liste-numerotee"), "Cmd+Maj+7"),
  defineCommand("insert-date", () => t("commandes-inserer-la-date-du-jour"), "Cmd+Maj+D"),
  defineCommand("correct-selection", () => t("commandes-corriger-la-selection"), "Ctrl+Cmd+K"),
  defineCommand("rephrase-selection", () => t("commandes-reformuler-la-selection"), "Ctrl+Cmd+R"),
  defineCommand("summarize-selection", () => t("commandes-resumer-la-selection"), "Ctrl+Cmd+U"),
  defineCommand("annotate-selection", () => t("commandes-annoter-la-selection"), "Cmd+Maj+M"),
  defineCommand("voice-input", () => t("commun-saisie-vocale"), "Ctrl+Maj+D"),
  defineCommand("toggle-focus", () => t("commandes-mode-focus"), "Cmd+Maj+F"),
  defineCommand("toggle-typewriter", () => t("commandes-mode-machine-a-ecrire"), "Cmd+Maj+T"),
  defineCommand("toggle-outline", () => t("commun-plan-de-la-note"), "Cmd+Maj+O"),
  defineCommand(
    "toggle-annotations",
    () => t("commandes-afficher-masquer-les-annotations"),
    "Cmd+Maj+A",
  ),
  defineCommand("toggle-related-notes", () => t("commun-notes-proches")),
  defineCommand("toggle-claude-column", () => t("commandes-colonne-claude-code"), "Ctrl+Cmd+L"),
  defineCommand("toggle-codex-column", () => t("commandes-colonne-codex"), "Ctrl+Cmd+X"),
  defineCommand("toggle-full-screen", () => t("commun-plein-ecran"), "Ctrl+Cmd+F"),
  defineCommand("toggle-side-panels", () => t("commandes-panneaux-lateraux"), "Cmd+0"),
  defineCommand("new-tab", () => t("commandes-nouvel-onglet"), "Cmd+T"),
  defineCommand("close-tab", () => t("commun-fermer-l-onglet"), "Cmd+W"),
  defineCommand("next-tab", () => t("commandes-onglet-suivant"), "Ctrl+Tab"),
  defineCommand("previous-tab", () => t("commandes-onglet-precedent"), "Ctrl+Maj+Tab"),
  defineCommand("split-column", () => t("commun-diviser-la-colonne"), "Ctrl+Cmd+T"),
  defineCommand("export-note", () => t("commun-exporter-ellipse"), "Cmd+E"),
  defineCommand("print-note", () => t("commun-imprimer-ellipse"), "Cmd+P"),
  defineCommand("copy-note", () => t("commun-copier-en-texte-mis-en-forme"), "Cmd+Maj+C"),
  defineCommand("copy-markdown", () => t("commun-copier-en-markdown"), "Ctrl+Cmd+C"),
  defineCommand("note-history", () => t("commun-historique-ellipse"), "Cmd+Y"),
  defineCommand("sort-notes", () => t("commun-trier-la-liste")),
  defineCommand("show-trash", () => t("commun-corbeille")),
  defineCommand("open-settings", () => t("commun-reglages"), "Cmd+,"),
  defineCommand("about", () => t("commun-a-propos")),
  defineCommand("switch-workspace", () => t("commun-changer-d-espace-de-travail"), "Cmd+Maj+E"),
  defineCommand("add-workspace", () => t("commandes-ajouter-un-espace-de-travail")),
  defineCommand("rename-workspace", () => t("commandes-renommer-l-espace-de-travail")),
  defineCommand("remove-workspace", () => t("commun-retirer-un-espace-de-travail")),
  defineCommand("rebuild-index", () => t("commun-reconstruire-l-index")),
];

/** La palette elle-même : lancée par son raccourci ou par la barre des menus, absente de sa liste. */
export const PALETTE = {
  id: "command-palette",
  get label() {
    return t("commandes-palette-de-commandes");
  },
  shortcut: "Cmd+Maj+P",
} as const;

/** Ce que lancent un raccourci et un élément de la barre des menus : une commande, ou la palette. */
export type MenuCommandId = CommandId | typeof PALETTE.id;

/** Les commandes et la palette : la seule liste des noms et des raccourcis de l'application. */
export const MENU_COMMANDS: readonly (Command | typeof PALETTE)[] = [...COMMANDS, PALETTE];

/** Les commandes dont le nom correspond à ce qui est tapé ; celles qui commencent par lui d'abord. */
export function matchingCommands(query: string): Command[] {
  return matching(COMMANDS, query, (command) => command.label);
}

const BY_ID: ReadonlyMap<MenuCommandId, (typeof MENU_COMMANDS)[number]> = new Map(
  MENU_COMMANDS.map((command) => [command.id, command]),
);
const chosenShortcuts = new Map<MenuCommandId, string>();
const shortcutListeners = new Set<() => void>();
let shortcutsRevision = 0;

/** Le raccourci d'une commande : celui que l'utilisateur a choisi (saisie vocale), sinon celui de la liste. */
export function shortcutOf(command: { readonly id: MenuCommandId; readonly shortcut?: string }) {
  return chosenShortcuts.get(command.id) ?? command.shortcut;
}

/** Le raccourci de la commande `id`, tel que `shortcutOf` le rend ; rien si elle n'en a pas. */
export function commandShortcut(id: MenuCommandId): string | undefined {
  return shortcutOf(BY_ID.get(id) ?? { id });
}

/** Choisit le raccourci d'une commande (`null` : celui de la liste) et prévient ceux qui le montrent. */
export function chooseShortcut(id: MenuCommandId, shortcut: string | null): void {
  const before = commandShortcut(id);
  if (shortcut === null) chosenShortcuts.delete(id);
  else chosenShortcuts.set(id, shortcut);
  if (commandShortcut(id) === before) return;
  shortcutsRevision += 1;
  shortcutListeners.forEach((listener) => listener());
}

/** Combien de fois un raccourci a été choisi : de quoi savoir qu'une table de raccourcis est périmée. */
export function shortcutsChanged(): number {
  return shortcutsRevision;
}

/** Appelle `listener` à chaque raccourci choisi (la barre des menus se reconstruit). */
export function onShortcutChosen(listener: () => void): void {
  shortcutListeners.add(listener);
}
