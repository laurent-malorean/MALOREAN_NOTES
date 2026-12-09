// Réglages de l'application : leurs valeurs par défaut, leurs bornes, et leur garde d'un lancement à l'autre.
import { t } from "../i18n";
import type { PreferenceStorage } from "./focus-preference";

export type Font = "serif" | "sans" | "mono";
export type TextSize = "small" | "medium" | "large" | "larger";
export type TextWidth = "narrow" | "medium" | "wide" | "wider";
/** Clair, sombre, ou comme le Mac (« Système »). Avant la fiche 0127, « Système » s'appelait « auto ». */
export type Appearance = "system" | "light" | "dark";
/** Ce que Claude fait de ses créations et modifications après avoir lu le web (fiche 0032). */
export type ClaudeChanges = "allow" | "ask";

export interface Settings {
  /** Nombre de caractères d'une page, pour le bandeau. */
  readonly charactersPerPage: number;
  readonly font: Font;
  readonly textSize: TextSize;
  readonly textWidth: TextWidth;
  readonly appearance: Appearance;
  readonly claudeChangesAfterWeb: ClaudeChanges;
  /** La même chose pour Codex, dans la colonne Codex (fiche 0176). */
  readonly codexChangesAfterWeb: ClaudeChanges;
}

export const DEFAULT_SETTINGS: Settings = {
  charactersPerPage: 1500,
  font: "serif",
  textSize: "medium",
  textWidth: "medium",
  appearance: "dark",
  claudeChangesAfterWeb: "ask",
  codexChangesAfterWeb: "ask",
};

/** Ce que tout réglage montre sur l'écran de réglages (lu dans le catalogue à chaque lecture : la langue peut changer). */
interface FieldText {
  readonly label: string;
  readonly help: string;
  /** Le titre de la partie de l'écran où il se trouve. */
  readonly group: string;
}

/** Un réglage nombre : un entier entre deux bornes. */
export interface NumberField extends FieldText {
  readonly kind: "number";
  readonly key: "charactersPerPage";
  readonly min: number;
  readonly max: number;
}

export interface Choice {
  readonly value: string;
  readonly label: string;
}

/** Comment un réglage à choix se montre : liste déroulante, boutons segmentés (choix courts), curseur à crans (valeurs ordonnées). */
export type ChoiceControl = "list" | "segmented" | "slider";

/** Un réglage à choix : une valeur parmi une liste. */
export interface ChoiceField extends FieldText {
  readonly kind: "choice";
  readonly control: ChoiceControl;
  readonly key:
    | "font"
    | "textSize"
    | "textWidth"
    | "appearance"
    | "claudeChangesAfterWeb"
    | "codexChangesAfterWeb";
  readonly choices: readonly Choice[];
}

export type SettingField = NumberField | ChoiceField;

/** Les réglages, dans l'ordre de l'écran. Un nouveau réglage s'ajoute ici. */
export const SETTING_FIELDS: readonly SettingField[] = [
  {
    kind: "number",
    key: "charactersPerPage",
    get group() {
      return t("reglages-categorie-ecriture");
    },
    get label() {
      return t("reglages-caracteres-etiquette");
    },
    get help() {
      return t("reglages-caracteres-aide");
    },
    min: 100,
    max: 100_000,
  },
  {
    kind: "choice",
    key: "appearance",
    control: "segmented",
    get group() {
      return t("commun-affichage");
    },
    get label() {
      return t("reglages-apparence-etiquette");
    },
    get help() {
      return t("reglages-apparence-aide");
    },
    choices: [
      {
        value: "light",
        get label() {
          return t("reglages-apparence-claire");
        },
      },
      {
        value: "dark",
        get label() {
          return t("reglages-apparence-sombre");
        },
      },
      {
        value: "system",
        get label() {
          return t("reglages-apparence-systeme");
        },
      },
    ],
  },
  {
    kind: "choice",
    key: "font",
    control: "segmented",
    get group() {
      return t("commun-affichage");
    },
    get label() {
      return t("reglages-police-etiquette");
    },
    get help() {
      return t("reglages-police-aide");
    },
    choices: [
      {
        value: "serif",
        get label() {
          return t("reglages-police-serif");
        },
      },
      {
        value: "sans",
        get label() {
          return t("reglages-police-sans");
        },
      },
      {
        value: "mono",
        get label() {
          return t("reglages-police-mono");
        },
      },
    ],
  },
  {
    kind: "choice",
    key: "textSize",
    control: "slider",
    get group() {
      return t("commun-affichage");
    },
    get label() {
      return t("reglages-taille-etiquette");
    },
    get help() {
      return t("reglages-taille-aide");
    },
    choices: [
      {
        value: "small",
        get label() {
          return t("reglages-taille-petite");
        },
      },
      {
        value: "medium",
        get label() {
          return t("reglages-taille-moyenne");
        },
      },
      {
        value: "large",
        get label() {
          return t("reglages-taille-grande");
        },
      },
      {
        value: "larger",
        get label() {
          return t("reglages-taille-tres-grande");
        },
      },
    ],
  },
  {
    kind: "choice",
    key: "textWidth",
    control: "segmented",
    get group() {
      return t("commun-affichage");
    },
    get label() {
      return t("reglages-largeur-etiquette");
    },
    get help() {
      return t("reglages-largeur-aide");
    },
    choices: [
      {
        value: "narrow",
        get label() {
          return t("reglages-largeur-etroite");
        },
      },
      {
        value: "medium",
        get label() {
          return t("reglages-largeur-moyenne");
        },
      },
      {
        value: "wide",
        get label() {
          return t("reglages-largeur-large");
        },
      },
      {
        value: "wider",
        get label() {
          return t("reglages-largeur-tres-large");
        },
      },
    ],
  },
  {
    kind: "choice",
    key: "claudeChangesAfterWeb",
    control: "list",
    get group() {
      return t("reglages-categorie-claude");
    },
    get label() {
      return t("reglages-claude-modifications-etiquette");
    },
    get help() {
      return t("reglages-claude-modifications-aide");
    },
    choices: [
      {
        value: "allow",
        get label() {
          return t("reglages-claude-modifications-autoriser");
        },
      },
      {
        value: "ask",
        get label() {
          return t("reglages-claude-modifications-demander");
        },
      },
    ],
  },
  {
    kind: "choice",
    key: "codexChangesAfterWeb",
    control: "list",
    get group() {
      return t("commun-codex");
    },
    get label() {
      return t("reglages-codex-modifications-etiquette");
    },
    get help() {
      return t("reglages-codex-modifications-aide");
    },
    choices: [
      {
        value: "allow",
        get label() {
          return t("reglages-codex-modifications-autoriser");
        },
      },
      {
        value: "ask",
        get label() {
          return t("reglages-codex-modifications-demander");
        },
      },
    ],
  },
];

const KEY = "malorean.settings";
const INTEGER = /^\d+$/;

/** La valeur si elle est permise pour ce réglage, sinon rien. */
function allowed(field: SettingField, value: unknown): string | number | null {
  if (field.kind === "choice")
    return field.choices.some((c) => c.value === value) ? (value as string) : null;
  if (!Number.isInteger(value)) return null;
  const number = value as number;
  return number >= field.min && number <= field.max ? number : null;
}

/**
 * Les réglages avec `field` changé d'après ce qui est tapé ou choisi, ou rien si ce n'est pas
 * valable. Dans un nombre, les espaces qui séparent les milliers (« 2 500 ») sont permises.
 */
export function settingChanged(
  settings: Settings,
  field: SettingField,
  text: string,
): Settings | null {
  let value: unknown = text;
  if (field.kind === "number") {
    const digits = text.replace(/\s/g, "");
    value = INTEGER.test(digits) ? Number(digits) : null;
  }
  const kept = allowed(field, value);
  return kept === null ? null : { ...settings, [field.key]: kept };
}

/** Ce qui est gardé, tel quel : n'importe quelle valeur JSON, ou rien. */
function storedValues(storage: PreferenceStorage): Readonly<Record<string, unknown>> | null {
  let stored: unknown = null;
  try {
    // Rien de gardé : `JSON.parse(null)` donne `null`.
    stored = JSON.parse(storage.getItem(KEY) as string);
  } catch {
    // Stockage refusé ou valeur abîmée : comme si rien n'était gardé.
  }
  return stored as Record<string, unknown> | null;
}

/** Ce que des versions plus anciennes gardaient : l'apparence « auto » (suivre le Mac) s'appelle désormais « system ». */
function migrated(stored: Readonly<Record<string, unknown>> | null) {
  return stored?.appearance === "auto" ? { ...stored, appearance: "system" } : stored;
}

/** Les réglages gardés ; chaque réglage absent ou illisible prend sa valeur par défaut. */
export function loadSettings(storage: PreferenceStorage): Settings {
  const stored = migrated(storedValues(storage));
  let settings = DEFAULT_SETTINGS;
  for (const field of SETTING_FIELDS) {
    const value = allowed(field, stored?.[field.key]);
    if (value !== null) settings = { ...settings, [field.key]: value };
  }
  return settings;
}

/** Garde les réglages ; sans effet si le stockage est refusé (ils valent jusqu'à la fermeture). */
export function saveSettings(storage: PreferenceStorage, settings: Settings): void {
  try {
    storage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Préférences de confort : les perdre n'empêche rien.
  }
}
