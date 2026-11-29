// L'état de l'index de mots, tel que l'onglet « Index » des réglages le montre.
import type { IndexOverviewItem } from "../bridge/generated/IndexOverviewItem";
import { t } from "../i18n";
import { momentText, numberText } from "../i18n/dates";
import { percent } from "./meaning";

/** Les lignes de l'état : les notes indexées, et la dernière reconstruction depuis le lancement. */
export function indexStatusLines(overview: IndexOverviewItem): string[] {
  const notes = t("reglages-index-notes-indexees", {
    nombre: overview.notes,
    affiche: numberText(overview.notes),
  });
  const rebuilt =
    overview.rebuilt === null
      ? t("reglages-index-jamais-reconstruit")
      : t("reglages-index-derniere-reconstruction", { quand: momentText(overview.rebuilt) });
  return [notes, rebuilt];
}

/** Ce que la barre de l'index des notes montre : son pourcentage, et ce qu'elle écrit à côté. */
export interface IndexBarView {
  readonly percent: number;
  readonly written: string;
}

/** La barre de l'index des notes ; rien tant que le total de notes à indexer n'est pas connu (0). */
export function indexBarView(overview: IndexOverviewItem): IndexBarView | null {
  const { notes, total } = overview;
  if (total <= 0) return null;
  const done = percent(notes, total);
  return {
    percent: done,
    written: t("reglages-index-ecrit", {
      fait: numberText(notes),
      total: numberText(total),
      pourcentage: done,
    }),
  };
}
