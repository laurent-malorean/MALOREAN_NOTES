import type { ContentTypeItem } from "../bridge";
import { t } from "../i18n";

/** Le nom montré de chaque type de contenu (fiches 0034, 0037, 0041, 0050, 0052, 0058 et 0104). */
const LABELS: Record<ContentTypeItem, () => string> = {
  note: () => t("menus-type-note"),
  researchNotebook: () => t("menus-type-cahier-de-recherche"),
  mindMap: () => t("menus-type-carte-mentale"),
  canvas: () => t("menus-type-canvas"),
  entry: () => t("menus-type-entree"),
  node: () => t("menus-type-noeud"),
  crm: () => t("menus-type-crm"),
  crmCompany: () => t("menus-type-entreprise"),
  crmPerson: () => t("menus-type-personne"),
  crmAction: () => t("menus-type-action"),
  crmProject: () => t("menus-type-projet"),
  agenda12: () => t("menus-type-agenda-12"),
  agenda12Event: () => t("menus-type-evenement"),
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
