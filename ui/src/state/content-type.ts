import type { ContentTypeItem } from "../bridge";
import { t } from "../i18n";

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
