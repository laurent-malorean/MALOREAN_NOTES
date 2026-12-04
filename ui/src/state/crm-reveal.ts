// Une action, un projet, une personne ou une entreprise trouvé par la recherche, un lien, les liens entrants,
// Récentes ou l'ouverture rapide : il s'ouvre dans son CRM, pas comme une note (spécification du CRM, § 12).
// Le CRM se déduit du seul chemin de la fiche, comme l'application le fait partout.
import type { ContentTypeItem } from "../bridge";
import { declaredType } from "./declared-type";
import { sameFolder } from "./folders";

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
  if (sort === undefined || parts.length < 3 || !sameFolder(parts.at(-2) ?? "", sort.folder))
    return null;
  return {
    ...{ crm: `${parts.slice(0, -2).join("/")}.md`, kind: sort.kind },
    name: (parts.at(-1) as string).replace(/\.md$/i, ""),
  };
}

/** Le type de contenu que déclare l'en-tête (`type:`) de chaque sorte de fiche. */
const DECLARED = new Map<string, ContentTypeItem>([
  ["crm-action", "crmAction"],
  ["crm-projet", "crmProject"],
  ["crm-personne", "crmPerson"],
  ["crm-entreprise", "crmCompany"],
]);

/** Le chemin est rangé comme une fiche : dans le dossier d'une sorte de fiche, lui-même dans le dossier d'un CRM. Sans lire le fichier, rien de plus n'est sûr. */
export function isCardPath(path: string): boolean {
  const parts = path.split("/");
  return (
    parts.length >= 3 &&
    Object.values(FOLDERS).some((sort) => sameFolder(sort.folder, parts.at(-2) ?? ""))
  );
}

/** La note `path`, de texte `content`, si elle déclare être une fiche de CRM rangée dans le dossier de son CRM : sa place dans son CRM ; sinon `null`. */
export function cardOfNote(path: string, content: string): CardToReveal | null {
  const contentType = DECLARED.get(declaredType(content) ?? "");
  return contentType === undefined ? null : cardToReveal(contentType, path);
}
