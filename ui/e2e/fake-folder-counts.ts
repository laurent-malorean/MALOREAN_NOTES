// Le nombre de notes de chaque dossier, simulé pour les parcours : comme Rust, les notes posées directement dans
// chaque dossier qui en contient (`""` : la racine), par ordre alphabétique des chemins.
type Handler = (args: Record<string, string>) => unknown;

interface FakeNotes {
  notes: Record<string, unknown>;
}

/** Le dossier d'une note : son chemin sans le nom du fichier (`""` pour la racine). */
export const folderOf = (path: string) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));

export function fakeFolderCounts(backend: FakeNotes): Record<string, Handler> {
  return {
    count_notes_by_folder: () => {
      const counts = new Map<string, number>();
      for (const path of Object.keys(backend.notes))
        counts.set(folderOf(path), (counts.get(folderOf(path)) ?? 0) + 1);
      return [...counts]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([folder, count]) => ({ folder, count }));
    },
  };
}
