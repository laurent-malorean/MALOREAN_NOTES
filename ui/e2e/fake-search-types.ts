// Le type de contenu que le faux Rust donne à un résultat de recherche, comme l'index : le canvas par son
// extension, une fiche de CRM ou un reporting par le type de son en-tête, le reste par `fakeContentType`.
import type { ContentTypeItem } from "../src/bridge";
import { isAgenda12Content, isAgenda12EventContent } from "../src/state/agenda-12";
import { fakeContentType } from "./fake-mind-map";

const FICHE_TYPES: Record<string, ContentTypeItem> = {
  "crm-action": "crmAction",
  "crm-projet": "crmProject",
  "crm-personne": "crmPerson",
  "crm-entreprise": "crmCompany",
};

/** Le type de contenu du résultat de recherche d'une note ou d'un fichier. */
export function searchContentType(path: string, content: string): ContentTypeItem {
  if (path.endsWith(".canvas")) return "canvas";
  if (/^---\n(?:.*\n)*?type: reporting\n(?:.*\n)*?---\n/.test(content)) return "reporting";
  const declared = /^---\n(?:.*\n)*?type: (crm-[a-z]+)\n(?:.*\n)*?---\n/.exec(content)?.[1];
  return (declared === undefined ? undefined : FICHE_TYPES[declared]) ?? fakeContentType(content);
}

/** Le titre du résultat : le nom du fichier pour un canvas, le titre de la note sinon. */
export const searchTitle = (path: string, noteTitle: string | null): string =>
  path.endsWith(".canvas")
    ? path.replace(/^.*\//, "").replace(/\.canvas$/, "")
    : (noteTitle ?? "Sans titre");

/** Le type de contenu d'un élément de la liste des notes : celui de la recherche, et l'agenda 12 et ses événements. */
export function listContentType(path: string, content: string): ContentTypeItem {
  if (isAgenda12Content(content)) return "agenda12";
  if (isAgenda12EventContent(content)) return "agenda12Event";
  return searchContentType(path, content);
}
