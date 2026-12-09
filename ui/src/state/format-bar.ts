// Barre de mise en forme et bloc d'outils d'affichage : leurs boutons, en pilules. Leur raccourci
// vient de la liste des commandes, la même que la palette et la barre des menus.
import { t } from "../i18n";
import { COMMANDS, type Command, type CommandId, shortcutOf } from "./commands";
import { macSymbols } from "./voice-shortcut";

/** Les icônes dessinées de la barre : une par bouton. */
export type FormatIcon =
  | "bold"
  | "italic"
  | "link"
  | "heading-1"
  | "heading-2"
  | "heading-3"
  | "bullet-list"
  | "numbered-list"
  | "microphone"
  | "spinner"
  | "date"
  | "markdown"
  | "copy"
  | "focus"
  | "full-screen"
  | "full-screen-exit"
  | "claude"
  | "codex";

/** Un bouton de la barre : la commande qu'il lance, et l'icône qu'il montre (jamais de texte). */
export interface FormatButton {
  readonly command: CommandId;
  readonly icon: FormatIcon;
}

/** Les groupes de boutons de la barre de mise en forme, de gauche à droite : la mise en forme, puis les deux copies. */
/** Le nom de la commande du micro dans la barre : le bouton qui la lance. */
export const MICROPHONE_COMMAND = "voice-input";

export const FORMAT_BAR: readonly (readonly FormatButton[])[] = [
  [
    { command: "bold", icon: "bold" },
    { command: "italic", icon: "italic" },
    { command: "insert-link", icon: "link" },
    { command: "heading-1", icon: "heading-1" },
    { command: "heading-2", icon: "heading-2" },
    { command: "heading-3", icon: "heading-3" },
    { command: "bullet-list", icon: "bullet-list" },
    { command: "numbered-list", icon: "numbered-list" },
    { command: "voice-input", icon: "microphone" },
    { command: "insert-date", icon: "date" },
  ],
  [
    { command: "copy-markdown", icon: "markdown" },
    { command: "copy-note", icon: "copy" },
  ],
];

function command(id: CommandId): Command {
  return COMMANDS.find((candidate) => candidate.id === id) as Command;
}

/** Le nom du bouton : celui de sa commande. */
export function formatButtonName(id: CommandId): string {
  return command(id).label;
}

/** Le raccourci de la commande en symboles du Mac (« ⌘B »), celui de la liste des commandes ; rien sans raccourci. */
export function commandShortcut(id: CommandId): string | null {
  const shortcut = shortcutOf(command(id));
  return shortcut ? macSymbols(shortcut) : null;
}

/** Un bouton du bloc d'outils d'affichage : sa clé (`data-<clé>` dans la fenêtre), son nom de départ, sa commande, son icône. */
export interface DisplayTool {
  readonly key: string;
  readonly label: string;
  readonly command: CommandId;
  readonly icon: FormatIcon;
}

/** Le bloc d'outils de la bande du haut, à droite de la recherche : les boutons qui changent l'affichage, jamais le texte de la note. */
export const DISPLAY_TOOLS: readonly DisplayTool[] = [
  {
    key: "focus",
    get label() {
      return t("ecriture-focus");
    },
    command: "toggle-focus",
    icon: "focus",
  },
  {
    key: "full-screen",
    get label() {
      return t("commun-plein-ecran");
    },
    command: "toggle-full-screen",
    icon: "full-screen",
  },
  { key: "claude", label: "Claude", command: "toggle-claude-column", icon: "claude" },
  {
    key: "codex",
    get label() {
      return t("commun-codex");
    },
    command: "toggle-codex-column",
    icon: "codex",
  },
];
