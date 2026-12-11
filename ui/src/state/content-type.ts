import type { ContentTypeItem } from "../bridge";
import { t } from "../i18n";
import type { NewContentIcon } from "./new-content-menu";
import type { FileContentType } from "./type-colors";

/** Le nom montré de chaque type de contenu (fiches 0034, 0037, 0041, 0050, 0052, 0058 et 0104). */
const LABELS: Record<ContentTypeItem, () => string> = {
  note: () => t("commun-type-note"),
  researchNotebook: () => t("commun-type-cahier-de-recherche"),
  mindMap: () => t("commun-type-carte-mentale"),
  canvas: () => t("commun-type-canvas"),
  entry: () => t("menus-type-entree"),
  node: () => t("menus-type-noeud"),
  crm: () => t("commun-type-crm"),
  crmCompany: () => t("commun-type-entreprise"),
  crmPerson: () => t("commun-type-personne"),
  crmAction: () => t("commun-type-action"),
  crmProject: () => t("commun-type-projet"),
  agenda12: () => t("commun-type-agenda-12"),
  agenda12Event: () => t("menus-type-evenement"),
  reporting: () => t("commun-type-reporting"),
  in: () => t("commun-type-in"),
  out: () => t("commun-type-out"),
  inboxItem: () => t("commun-type-inbox"),
};

/** Le nom montré d'un type de contenu, sur chaque résultat de recherche. */
export function contentTypeLabel(contentType: ContentTypeItem): string {
  return LABELS[contentType]();
}

/** Le type de contenu d'un élément trouvé, suivi du titre de son conteneur s'il en a un (« Entrée · Levures »). */
export function placeLabel(contentType: ContentTypeItem, containerTitle: string | null): string {
  const label = contentTypeLabel(contentType);
  return containerTitle === null
    ? label
    : t("menus-type-et-conteneur", { type: label, conteneur: containerTitle });
}

/** Le titre d'un contenu précédé de son type (« Action · Devis ») ; le titre seul pour une note ou sans type connu. Même libellé que `placeLabel`. */
export function titleWithType(contentType: ContentTypeItem | undefined, title: string): string {
  return contentType === undefined || contentType === "note"
    ? title
    : placeLabel(contentType, title);
}

/** Le dessin de chaque type de contenu, celui du menu de création ; un nœud a celui de sa carte, une entrée celui de son cahier. */
const ICONS: Record<ContentTypeItem, NewContentIcon> = {
  note: "note",
  researchNotebook: "notebook",
  entry: "notebook",
  mindMap: "mind-map",
  node: "mind-map",
  canvas: "canvas",
  crm: "crm",
  crmCompany: "crm",
  crmPerson: "crm",
  crmAction: "crm",
  crmProject: "crm",
  agenda12: "agenda-12",
  agenda12Event: "agenda-12",
  reporting: "agenda-12",
  in: "in-out",
  out: "in-out",
  inboxItem: "note",
};

/** Le dessin du type de contenu d'un résultat de recherche. */
export const typeIcon = (contentType: ContentTypeItem): NewContentIcon => ICONS[contentType];

/** Le type de fichier qui porte ce contenu : celui de la carte pour un nœud, du cahier pour une entrée ; il donne sa couleur. */
export function fileTypeOf(contentType: ContentTypeItem): FileContentType {
  if (contentType === "node") return "mindMap";
  return contentType === "entry" ? "researchNotebook" : contentType;
}
