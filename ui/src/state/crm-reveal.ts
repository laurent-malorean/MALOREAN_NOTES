// Une action ou un projet trouvé par la recherche : il s'ouvre dans son CRM, pas comme une note (spécification
// du CRM, § 12). Le CRM se déduit du seul chemin de la fiche, comme l'application le fait partout.
import type { ContentTypeItem } from "../bridge";

/** Ce qu'un CRM montre en s'ouvrant : la fenêtre d'une action, ou un projet déplié. */
export interface CardToReveal {
  /** Le chemin du CRM qui contient la fiche. */
  readonly crm: string;
  readonly kind: "action" | "project";
  /** La référence de la fiche : son nom de fichier sans `.md`. */
  readonly name: string;
}

/** Le sous-dossier de chaque sorte de fiche, dans le dossier des fiches du CRM. */
const FOLDERS: Partial<Record<ContentTypeItem, { kind: CardToReveal["kind"]; folder: string }>> = {
  crmAction: { kind: "action", folder: "actions" },
  crmProject: { kind: "project", folder: "projets" },
};

/** La fiche `path`, de ce type, à montrer dans son CRM ; `null` pour tout le reste (une note, une personne, une entreprise). */
export function cardToReveal(contentType: ContentTypeItem, path: string): CardToReveal | null {
  const sort = FOLDERS[contentType];
  const parts = path.split("/");
  if (sort === undefined || parts.length < 3 || parts.at(-2) !== sort.folder) return null;
  return {
    ...{ crm: `${parts.slice(0, -2).join("/")}.md`, kind: sort.kind },
    name: (parts.at(-1) as string).replace(/\.md$/i, ""),
  };
}
