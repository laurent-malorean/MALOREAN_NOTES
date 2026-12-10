// La partie « Ce que les IA peuvent faire » de l'onglet « Brancher une IA » (fiche 0110, spécification
// `doc/specs/multilingue.md` § 7) : les outils que l'application offre aux IA, regroupés par partie comme `doc/mcp/`.
// La liste entière est repliée au départ (l'onglet reste de la taille des autres), puis chaque partie se déplie d'un clic
// (elles sont toutes repliées à l'ouverture) ; chaque outil montre son nom, qui ne change
// pas avec la langue, et son résumé d'une phrase, lu dans le catalogue. Rien ne s'y change : l'écran se lit seulement.
import type { AppToolItem } from "../bridge";
import { t } from "../i18n";

/** Le titre de chaque partie, lu dans le catalogue ; une partie inconnue de l'interface montre son identifiant. */
const PART_TITLES: Readonly<Record<string, () => string>> = {
  "workspaces-and-screen": () => t("reglages-outils-ia-partie-espaces-et-ecran"),
  search: () => t("reglages-outils-ia-partie-recherche"),
  notes: () => t("reglages-outils-ia-partie-notes"),
  folders: () => t("reglages-outils-ia-partie-dossiers"),
  "tags-and-pins": () => t("reglages-outils-ia-partie-etiquettes-et-epingles"),
  favorites: () => t("commun-favoris"),
  history: () => t("reglages-outils-ia-partie-historique"),
  templates: () => t("reglages-outils-ia-partie-modeles"),
  attachments: () => t("reglages-outils-ia-partie-pieces-jointes"),
  "research-notebook": () => t("reglages-outils-ia-partie-cahier-de-recherche"),
  "mind-map": () => t("commun-type-carte-mentale"),
  canvas: () => t("commun-type-canvas"),
  crm: () => t("commun-type-crm"),
  "agenda-12": () => t("commun-type-agenda-12"),
  reporting: () => t("commun-type-reporting"),
  "in-out": () => t("commun-type-in-out"),
  inbox: () => t("commun-type-inbox"),
};

const partTitle = (id: string) => PART_TITLES[id]?.() ?? id;

/** Les outils d'une même partie, dans l'ordre reçu ; les parties, dans l'ordre où leur premier outil est reçu. */
function byPart(tools: readonly AppToolItem[]): { id: string; tools: AppToolItem[] }[] {
  const parts: { id: string; tools: AppToolItem[] }[] = [];
  for (const tool of tools) {
    const known = parts.find((part) => part.id === tool.part);
    if (known) known.tools.push(tool);
    else parts.push({ id: tool.part, tools: [tool] });
  }
  return parts;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  created.className = className;
  created.textContent = text;
  return created;
}

/** Une partie repliable : son titre et le nombre de ses outils sur la ligne du titre, puis un outil par ligne. */
function partDetails(part: { id: string; tools: AppToolItem[] }): HTMLElement {
  const details = element("details", "ai-tools-part", "");
  details.dataset.part = part.id;
  const summary = element("summary", "ai-tools-part-title", "");
  summary.append(
    element("span", "ai-tools-part-name", partTitle(part.id)),
    element(
      "span",
      "ai-tools-part-count",
      t("reglages-outils-ia-compte", { nombre: part.tools.length }),
    ),
  );
  const list = element("ul", "ai-tools-list", "");
  for (const tool of part.tools) {
    const row = element("li", "ai-tool", "");
    // t-dynamique : clé envoyée par Rust (outils-mcp-…)
    const summary = t(tool.summaryKey);
    row.append(
      element("code", "ai-tool-name", tool.name),
      element("span", "ai-tool-summary", summary),
    );
    list.append(row);
  }
  details.append(summary, list);
  return details;
}

/** Toute la liste sous un seul titre, replié au départ : les parties, chacune repliable. */
function allTools(tools: readonly AppToolItem[]): HTMLElement {
  const details = element("details", "ai-tools", "");
  details.append(
    element("summary", "ai-tools-title", t("reglages-outils-ia-voir", { nombre: tools.length })),
  );
  details.append(...byPart(tools).map(partDetails));
  return details;
}

/** Le cadre de cette partie, que `renderAiTools` remplit. */
export function aiToolsGroup(): HTMLElement {
  const fieldset = document.createElement("fieldset");
  fieldset.className = "connection-tools";
  return fieldset;
}

/** Remplit `fieldset` ; `tools` vaut `null` tant que la liste est lue. */
export function renderAiTools(fieldset: HTMLElement, tools: readonly AppToolItem[] | null): void {
  const legend = document.createElement("legend");
  legend.textContent = t("reglages-groupe-outils-ia");
  const purpose = element("p", "setting-help", t("reglages-outils-ia-objet"));
  const body = tools
    ? [allTools(tools)]
    : [element("p", "setting-help", t("reglages-outils-ia-lecture"))];
  fieldset.replaceChildren(legend, purpose, ...body);
}
