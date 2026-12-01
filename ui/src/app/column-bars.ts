// Ce que les colonnes montrent hors de leur propre élément (fiche 0138) : les flèches du parcours de la bande du
// haut, qui visent l'onglet actif de la colonne active, et l'état de l'enregistrement, que chaque barre de mise en
// forme lit sur la zone principale.
import type { Layout } from "../screens/layout";
import { activeColumn, type Columns } from "../state/columns";
import { trailOf, type TrailStep } from "../state/trail";
import type { OpenColumns } from "./columns";

export interface ColumnBarsDeps {
  readonly columns: Pick<OpenColumns, "current" | "walk">;
  run(action: Promise<unknown>): void;
}

export interface ColumnBars {
  /** Les colonnes ont changé : les flèches suivent le parcours de l'onglet actif de la colonne active. */
  follow(columns: Columns): void;
  /** Une note attend d'être enregistrée ou s'enregistre (`true`), ou plus rien (`false`). */
  saving(busy: boolean): void;
}

/** Relie les flèches du parcours et la mention d'enregistrement. */
export function connectColumnBars(
  parts: Pick<Layout, "trailBack" | "trailForward" | "mainArea">,
  deps: ColumnBarsDeps,
): ColumnBars {
  const walk = (step: TrailStep) => () =>
    deps.run(deps.columns.walk(deps.columns.current().active, step));
  parts.trailBack.addEventListener("click", walk(-1));
  parts.trailForward.addEventListener("click", walk(1));
  return {
    follow: (columns) => {
      const column = activeColumn(columns);
      const tab = column.tabs.find((each) => each.id === column.activeTab);
      const { back, forward } = tab === undefined ? { back: [], forward: [] } : trailOf(tab);
      parts.trailBack.disabled = back.length === 0;
      parts.trailForward.disabled = forward.length === 0;
    },
    saving: (busy) => parts.mainArea.toggleAttribute("data-saving", busy),
  };
}
