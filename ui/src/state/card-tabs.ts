// Les onglets de fiche gardés avant la fiche 0144 : la disposition lue au lancement les montrait
// comme une note, dans l'ancien écran de la fiche ; ils montrent maintenant le CRM de la fiche.
import type { Column, Columns } from "./columns";

/** Un seul onglet par note dans la colonne : le premier reste, et devient actif si un de ses doublons l'était. */
function withoutDoubles(column: Column): Column {
  const first = new Map<string, number>();
  for (const tab of column.tabs) if (!first.has(tab.note)) first.set(tab.note, tab.id);
  const kept = column.tabs.filter((tab) => first.get(tab.note) === tab.id);
  const shown = column.tabs.find((tab) => tab.id === column.activeTab);
  const active = shown === undefined ? null : (first.get(shown.note) as number);
  return kept.length === column.tabs.length ? column : { ...column, tabs: kept, activeTab: active };
}

/**
 * Les onglets des fiches de `crmOf` (chemin de la fiche, chemin de son CRM) montrent leur CRM,
 * sans titre (le CRM donnera le sien ; un onglet gardé ne porte pas de parcours) ; un CRM déjà ouvert dans la colonne absorbe l'onglet de la
 * fiche. Sans fiche, les mêmes colonnes.
 */
export function cardTabsConverted(columns: Columns, crmOf: ReadonlyMap<string, string>): Columns {
  if (crmOf.size === 0) return columns;
  const list = columns.list.map((column) =>
    withoutDoubles({
      ...column,
      tabs: column.tabs.map((tab) => {
        const crm = crmOf.get(tab.note);
        return crm === undefined ? tab : { ...tab, note: crm, title: null };
      }),
    }),
  );
  return { ...columns, list };
}
