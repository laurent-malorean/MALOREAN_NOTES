// Onglets de l'écran de réglages : quelles parties dans quel onglet, la navigation aux flèches, et
// le dernier onglet ouvert, gardé d'un lancement à l'autre.
import { t } from "../i18n";
import type { PreferenceStorage } from "./focus-preference";

/**
 * Un onglet : son identifiant, son nom, et les parties de l'écran (par leur titre) qu'il regroupe, dans l'ordre.
 * L'identifiant ne change jamais, quelle que soit la langue : c'est lui qui est gardé d'un lancement à l'autre
 * (il vaut le nom français des premières versions) et que `openTab` reçoit ; le nom et les titres sont lus dans le
 * catalogue à chaque lecture.
 */
export interface SettingsTab {
  readonly id: string;
  readonly name: string;
  readonly groups: readonly string[];
}

/** Les onglets que d'autres parties de l'interface ouvrent (`openTab`) : leur identifiant, le même dans toutes les langues. */
export const FAVORITES_TAB = { id: "Favoris" } as const;
export const INDEX_TAB = { id: "Index" } as const;

export const SETTINGS_TABS: readonly SettingsTab[] = [
  {
    id: "Affichage",
    get name() {
      return t("commun-affichage");
    },
    get groups() {
      return [t("commun-affichage"), t("commun-langue")];
    },
  },
  {
    id: "Écriture",
    get name() {
      return t("reglages-onglet-ecriture");
    },
    get groups() {
      return [
        t("reglages-onglet-ecriture"),
        t("reglages-groupe-modeles"),
        t("reglages-groupe-journal"),
        t("commun-type-reporting"),
      ];
    },
  },
  {
    id: "Claude",
    get name() {
      return t("reglages-onglet-claude");
    },
    get groups() {
      return [t("reglages-onglet-claude"), t("commun-serveurs-mcp")];
    },
  },
  {
    id: INDEX_TAB.id,
    get name() {
      return t("reglages-onglet-index");
    },
    get groups() {
      return [t("reglages-onglet-index"), t("reglages-groupe-sens")];
    },
  },
  {
    id: "Saisie vocale",
    get name() {
      return t("commun-saisie-vocale");
    },
    get groups() {
      // Le titre de la partie vient de son propre module : l'onglet et la partie ne peuvent pas diverger.
      return [t("commun-saisie-vocale")];
    },
  },
  {
    id: FAVORITES_TAB.id,
    get name() {
      return t("commun-favoris");
    },
    get groups() {
      return [t("commun-favoris")];
    },
  },
  {
    id: "Brancher une IA",
    get name() {
      return t("reglages-onglet-branchement");
    },
    get groups() {
      return [t("reglages-onglet-branchement"), t("reglages-groupe-outils-ia")];
    },
  },
];

/** L'événement que reçoit chaque partie d'un onglet quand l'écran de réglages le montre. */
export const TAB_SHOWN = "settings-tab-shown";

const KEY = "malorean.settings-tab";

/** Les parties de chaque onglet, dans l'ordre reçu ; une partie inconnue va au premier onglet. */
export function placeInTabs<T extends { readonly name: string }>(groups: readonly T[]): T[][] {
  const tabs: T[][] = SETTINGS_TABS.map(() => []);
  for (const group of groups) {
    const found = SETTINGS_TABS.findIndex((tab) => tab.groups.includes(group.name));
    (tabs[Math.max(found, 0)] as T[]).push(group);
  }
  return tabs;
}

/** L'onglet où mène cette touche depuis l'onglet `current`, ou rien si elle n'en change pas. */
export function tabMoved(current: number, key: string, count: number): number | null {
  if (key === "ArrowRight") return (current + 1) % count;
  if (key === "ArrowLeft") return (current + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** Le dernier onglet ouvert ; le premier si rien n'est gardé, si c'est illisible ou refusé. */
export function loadSettingsTab(storage: PreferenceStorage): number {
  try {
    const stored = storage.getItem(KEY);
    return Math.max(
      SETTINGS_TABS.findIndex((tab) => tab.id === stored),
      0,
    );
  } catch {
    return 0;
  }
}

/** Garde l'onglet ouvert ; sans effet si le stockage est refusé. */
export function saveSettingsTab(storage: PreferenceStorage, index: number): void {
  try {
    storage.setItem(KEY, (SETTINGS_TABS[index] as SettingsTab).id);
  } catch {
    // Préférence de confort : la perdre n'empêche rien.
  }
}
