// Une action, un projet, une personne ou une entreprise trouvé par la recherche : il s'ouvre dans son CRM, pas
// comme une note (spécification du CRM, § 12). Le CRM se déduit du seul chemin de la fiche, comme
// l'application le fait partout.
import type { ContentTypeItem } from "../bridge";
import { ficheTarget } from "./crm-fiche";

/** Ce qu'un CRM montre en s'ouvrant : la fenêtre d'une action, un projet déplié, la fiche d'une personne ou d'une entreprise. */
export interface CardToReveal {
  /** Le chemin du CRM qui contient la fiche. */
  readonly crm: string;
  readonly kind: "action" | "project" | "person" | "company";
  /** La référence de la fiche : son nom de fichier sans `.md`. */
  readonly name: string;
}

/** Le sous-dossier de chaque sorte de fiche, dans le dossier des fiches du CRM. */
const FOLDERS: Partial<Record<ContentTypeItem, { kind: CardToReveal["kind"]; folder: string }>> = {
  crmAction: { kind: "action", folder: "actions" },
  crmProject: { kind: "project", folder: "projets" },
  crmPerson: { kind: "person", folder: "personnes" },
  crmCompany: { kind: "company", folder: "entreprises" },
};

/** La fiche `path`, de ce type, à montrer dans son CRM ; `null` pour tout le reste (une note, le CRM). */
export function cardToReveal(contentType: ContentTypeItem, path: string): CardToReveal | null {
  const sort = FOLDERS[contentType];
  const parts = path.split("/");
  if (sort === undefined || parts.length < 3 || parts.at(-2) !== sort.folder) return null;
  return {
    ...{ crm: `${parts.slice(0, -2).join("/")}.md`, kind: sort.kind },
    name: (parts.at(-1) as string).replace(/\.md$/i, ""),
  };
}

/** La note `path`, de texte `content`, si c'est la fiche d'une personne ou d'une entreprise rangée dans le dossier de son CRM : sa place dans son CRM ; sinon `null`. */
export function cardOfFicheNote(path: string, content: string): CardToReveal | null {
  const target = ficheTarget(path, content);
  return target === null ? null : { crm: target.crm, kind: target.kind, name: target.name };
}
