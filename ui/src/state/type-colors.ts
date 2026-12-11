// La couleur de type (fiche 0125, reprise par la fiche 0137) : la couleur de l'icône de type, à gauche de
// chaque élément de la liste des notes et de chaque résultat de recherche. Une seule table type de contenu → couleur de la palette (`palette.ts`, valeurs dans
// le thème) ; pour changer une couleur, on ne change que cette table.
import type { ContentTypeItem } from "../bridge";
import type { PALETTE } from "./palette";

/** Les types qu'une note (un fichier) peut avoir : ceux de `ContentType::FILES` côté Rust. */
export type FileContentType = Exclude<ContentTypeItem, "entry" | "node">;

type PaletteColor = (typeof PALETTE)[number];

/** La couleur de chaque type : une par famille, les fiches d'un CRM et les événements d'un agenda 12 gardent celle de leur conteneur, le reporting de la semaine a celle de l'Agenda 12 ; un IN est bleu et un OUT orange, comme sur l'écran de l'IN/OUT. */
export const TYPE_COLORS: Readonly<Record<FileContentType, PaletteColor>> = {
  note: "ardoise",
  researchNotebook: "bleu",
  mindMap: "vert",
  canvas: "orange",
  crm: "rose",
  crmCompany: "rose",
  crmPerson: "rose",
  crmAction: "rose",
  crmProject: "rose",
  agenda12: "turquoise",
  agenda12Event: "turquoise",
  reporting: "turquoise",
  in: "bleu",
  out: "orange",
  inboxItem: "ardoise",
};

/** La couleur d'un type de contenu ; celle de la note pour un type inconnu, à venir, ou absent. */
export function typeColor(type: string | undefined): PaletteColor {
  return type !== undefined && Object.hasOwn(TYPE_COLORS, type)
    ? TYPE_COLORS[type as FileContentType]
    : TYPE_COLORS.note;
}

/** La couleur du type, écrite comme la variable du thème qui la porte. */
export const typeColorVariable = (type: string | undefined): string =>
  `var(--palette-${typeColor(type)})`;
