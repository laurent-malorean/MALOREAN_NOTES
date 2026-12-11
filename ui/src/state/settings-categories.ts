// Catégories de l'écran de réglages : quelles parties dans quelle catégorie, leur ordre dans la colonne de gauche,
// la navigation aux flèches, et la dernière catégorie ouverte, gardée d'un lancement à l'autre.
import { t } from "../i18n";
import type { PreferenceStorage } from "./focus-preference";

/** Le groupe de la colonne où se trouve une catégorie : « general » n'a pas de titre, « intelligence » a le sien. */
export type CategorySection = "general" | "intelligence";

/**
 * Une catégorie : son identifiant, son nom, son groupe de la colonne, et les parties de l'écran (par leur titre)
 * qu'elle regroupe, dans l'ordre. L'identifiant ne change jamais, quelle que soit la langue : c'est lui qui est gardé
 * d'un lancement à l'autre (il vaut le nom français des premières versions, du temps des onglets) et que
 * `openCategory` reçoit ; le nom et les titres sont lus dans le catalogue à chaque lecture.
 */
export interface SettingsCategory {
  readonly id: string;
  readonly name: string;
  readonly section: CategorySection;
  readonly groups: readonly string[];
}

/** Les catégories que d'autres parties de l'interface ouvrent (`openCategory`) : leur identifiant, le même dans toutes les langues. */
export const DISPLAY_CATEGORY = { id: "Affichage" } as const;
export const FAVORITES_CATEGORY = { id: "Favoris" } as const;
export const IN_OUT_CATEGORY = { id: "IN/OUT" } as const;
export const INBOX_CATEGORY = { id: "Inbox" } as const;
export const INDEX_CATEGORY = { id: "Index" } as const;
export const CLAUDE_CATEGORY = { id: "Claude" } as const;
export const CODEX_CATEGORY = { id: "Codex" } as const;
const TECHNICAL_LOG_CATEGORY = { id: "Journal technique" } as const;

/** Les catégories, dans l'ordre de la colonne : Affichage, Écriture, Favoris, IN/OUT, Inbox, Saisie vocale, Journal technique, puis le groupe « Intelligence ». */
export const SETTINGS_CATEGORIES: readonly SettingsCategory[] = [
  {
    id: DISPLAY_CATEGORY.id,
    section: "general",
    get name() {
      return t("commun-affichage");
    },
    get groups() {
      return [t("commun-affichage"), t("commun-langue")];
    },
  },
  {
    id: "Écriture",
    section: "general",
    get name() {
      return t("reglages-categorie-ecriture");
    },
    get groups() {
      return [
        t("reglages-categorie-ecriture"),
        t("reglages-groupe-modeles"),
        t("reglages-groupe-journal"),
        t("commun-type-reporting"),
      ];
    },
  },
  {
    id: FAVORITES_CATEGORY.id,
    section: "general",
    get name() {
      return t("commun-favoris");
    },
    get groups() {
      return [t("commun-favoris")];
    },
  },
  {
    id: IN_OUT_CATEGORY.id,
    section: "general",
    get name() {
      return t("commun-type-in-out");
    },
    get groups() {
      return [t("commun-type-in-out")];
    },
  },
  {
    id: INBOX_CATEGORY.id,
    section: "general",
    get name() {
      return t("commun-type-inbox");
    },
    get groups() {
      return [t("commun-type-inbox")];
    },
  },
  {
    id: "Saisie vocale",
    section: "general",
    get name() {
      return t("commun-saisie-vocale");
    },
    get groups() {
      // Le titre de la partie vient de son propre module : la catégorie et la partie ne peuvent pas diverger.
      return [t("commun-saisie-vocale")];
    },
  },
  {
    id: TECHNICAL_LOG_CATEGORY.id,
    section: "general",
    get name() {
      return t("reglages-categorie-journal-technique");
    },
    get groups() {
      return [
        t("reglages-categorie-journal-technique"),
        t("reglages-composants-titre"),
        t("reglages-diagnostic-titre"),
      ];
    },
  },
  {
    id: CLAUDE_CATEGORY.id,
    section: "intelligence",
    get name() {
      return t("reglages-categorie-claude");
    },
    get groups() {
      return [t("reglages-categorie-claude"), t("commun-serveurs-mcp")];
    },
  },
  {
    id: CODEX_CATEGORY.id,
    section: "intelligence",
    get name() {
      return t("commun-codex");
    },
    get groups() {
      return [t("commun-codex"), t("commun-serveurs-mcp")];
    },
  },
  {
    id: INDEX_CATEGORY.id,
    section: "intelligence",
    get name() {
      return t("reglages-categorie-index");
    },
    get groups() {
      return [t("reglages-categorie-index"), t("reglages-groupe-sens")];
    },
  },
  {
    id: "Brancher une IA",
    section: "intelligence",
    get name() {
      return t("reglages-categorie-branchement");
    },
    get groups() {
      return [t("reglages-categorie-branchement"), t("reglages-groupe-outils-ia")];
    },
  },
];

/** Le titre du groupe de la colonne qui commence à cette catégorie, ou rien si elle ne commence pas un groupe titré. */
export function sectionTitle(index: number): string | null {
  const category = SETTINGS_CATEGORIES[index];
  const previous = SETTINGS_CATEGORIES[index - 1];
  if (category?.section !== "intelligence" || previous?.section === "intelligence") return null;
  return t("reglages-section-intelligence");
}

/** L'événement que reçoit chaque partie d'une catégorie quand l'écran de réglages la montre. */
export const CATEGORY_SHOWN = "settings-category-shown";

/** La clé garde son nom d'avant les catégories : les préférences déjà gardées se retrouvent. */
const KEY = "malorean.settings-tab";

/**
 * Les parties de chaque catégorie, dans l'ordre reçu ; une partie inconnue va à la première catégorie. Une partie qui
 * nomme sa catégorie (`category`, son identifiant) y va : deux parties de même titre (la rubrique « Serveurs MCP » de
 * Claude et celle de Codex) vont chacune dans la sienne.
 */
export function placeInCategories<
  T extends { readonly name: string; readonly category?: string | undefined },
>(groups: readonly T[]): T[][] {
  const placed: T[][] = SETTINGS_CATEGORIES.map(() => []);
  for (const group of groups) {
    const named = SETTINGS_CATEGORIES.findIndex((category) => category.id === group.category);
    const found =
      named >= 0
        ? named
        : SETTINGS_CATEGORIES.findIndex((category) => category.groups.includes(group.name));
    (placed[Math.max(found, 0)] as T[]).push(group);
  }
  return placed;
}

/** La catégorie où mène cette touche depuis la catégorie `current` (flèches haut et bas, Début, Fin), ou rien si elle n'en change pas. */
export function categoryMoved(current: number, key: string, count: number): number | null {
  if (key === "ArrowDown") return (current + 1) % count;
  if (key === "ArrowUp") return (current + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** La dernière catégorie ouverte ; la première si rien n'est gardé, si c'est illisible ou refusé. */
export function loadSettingsCategory(storage: PreferenceStorage): number {
  try {
    const stored = storage.getItem(KEY);
    return Math.max(
      SETTINGS_CATEGORIES.findIndex((category) => category.id === stored),
      0,
    );
  } catch {
    return 0;
  }
}

/** Garde la catégorie ouverte ; sans effet si le stockage est refusé. */
export function saveSettingsCategory(storage: PreferenceStorage, index: number): void {
  try {
    storage.setItem(KEY, (SETTINGS_CATEGORIES[index] as SettingsCategory).id);
  } catch {
    // Préférence de confort : la perdre n'empêche rien.
  }
}
