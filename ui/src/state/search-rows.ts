// La liste de la fenêtre de recherche (fiche 0132) : les contenus trouvés par les mots, puis ceux que le sens ajoute (un
// contenu trouvé des deux façons n'est dit qu'une fois), les filtres par type avec leur nombre, le résultat choisi.
import type { ContentTypeItem, SearchResultItem } from "../bridge";
import { errorMessage } from "../bridge/error-message";
import { t } from "../i18n";
import type { Search } from "./screen";

/**
 * Le plafond de résultats que Rust rend par section (`MAX_RESULTS` de `search_notes.rs`) : une section qui l'atteint a
 * peut-être été coupée, la liste le dit.
 */
export const SEARCH_LIMIT = 100;

/** Une famille de contenus : un filtre par type. */
export type FamilyId = "canvas" | "mindMap" | "notebook" | "crm" | "agenda" | "note";

/** Le filtre actif : tout, ou une famille. */
export type Filter = "all" | FamilyId;

/** Les familles, dans l'ordre des puces : les notes en dernier, elles sont bien plus nombreuses (fiche 0093). */
const FAMILIES: readonly {
  readonly id: FamilyId;
  readonly label: () => string;
  readonly types: readonly ContentTypeItem[];
}[] = [
  { id: "canvas", label: () => t("commun-type-canvas"), types: ["canvas"] },
  { id: "mindMap", label: () => t("recherche-filtre-cartes-mentales"), types: ["mindMap", "node"] },
  {
    id: "notebook",
    label: () => t("recherche-filtre-cahiers"),
    types: ["researchNotebook", "entry"],
  },
  {
    id: "crm",
    label: () => t("commun-type-crm"),
    types: ["crm", "crmAction", "crmProject", "crmPerson", "crmCompany"],
  },
  {
    id: "agenda",
    label: () => t("recherche-filtre-agendas"),
    types: ["agenda12", "agenda12Event"],
  },
  { id: "note", label: () => t("recherche-filtre-notes"), types: ["note"] },
];

/** La famille qui reçoit ce qu'aucune autre ne connaît : « Notes », un résultat n'est jamais perdu. */
const FALLBACK = FAMILIES.length - 1;

/** La famille d'un type de contenu. */
export function familyOf(contentType: ContentTypeItem): FamilyId {
  const family =
    FAMILIES.find((one) => one.types.includes(contentType)) ??
    (FAMILIES[FALLBACK] as (typeof FAMILIES)[number]);
  return family.id;
}

/** Une ligne de la liste : un résultat, et s'il est aussi proche par le sens (section des mots seulement). */
export interface Row {
  /** Chemin et nœud : deux résultats qui les partagent sont le même contenu. */
  readonly key: string;
  readonly result: SearchResultItem;
  readonly alsoMeaning: boolean;
}

/** La section du sens : pas encore de réponse, le sens manque, une raison, ou ses lignes. */
export type MeaningPart =
  | { readonly kind: "pending" }
  | { readonly kind: "missing" }
  | { readonly kind: "notice"; readonly text: string }
  | { readonly kind: "found"; readonly rows: readonly Row[] };

/** Une puce de filtre. */
export interface Chip {
  readonly id: Filter;
  readonly label: string;
  readonly count: number;
}

/** Ce que la liste montre pour une recherche et un filtre. */
export interface SearchRows {
  readonly filter: Filter;
  readonly chips: readonly Chip[];
  /** `null` : la recherche par les mots n'a pas encore répondu. */
  readonly words: readonly Row[] | null;
  readonly meaning: MeaningPart;
  /** La section des mots a atteint le plafond : elle a peut-être été coupée. */
  readonly wordsCapped: boolean;
  /** La section du sens a atteint le plafond. */
  readonly meaningCapped: boolean;
}

/** Le contenu que désigne un résultat : son chemin et son nœud. */
export const resultKey = (result: SearchResultItem): string =>
  `${result.path}\u0000${result.node ?? ""}`;

const row = (result: SearchResultItem, alsoMeaning: boolean): Row => ({
  key: resultKey(result),
  result,
  alsoMeaning,
});

/** La section du sens, sans les contenus que les mots ont déjà trouvés. */
function meaningPart(ideas: Search["ideas"], wordKeys: ReadonlySet<string>): MeaningPart {
  if (ideas === undefined) return { kind: "pending" };
  const use = ideas.meaning;
  if (use.kind === "modelMissing") return { kind: "missing" };
  if (use.kind !== "used") return { kind: "notice", text: errorMessage(use.text) };
  return {
    kind: "found",
    rows: ideas.results.filter((r) => !wordKeys.has(resultKey(r))).map((r) => row(r, false)),
  };
}

const inFamily = (rows: readonly Row[], family: Filter): Row[] =>
  rows.filter((one) => family === "all" || familyOf(one.result.contentType) === family);

/** Les puces : « Tout », puis chaque famille qui a des résultats (des deux sections), avec son nombre. */
function chipsOf(rows: readonly Row[]): Chip[] {
  const chips = FAMILIES.map((family) => ({
    id: family.id,
    label: family.label(),
    count: inFamily(rows, family.id).length,
  })).filter((chip) => chip.count > 0);
  return [{ id: "all", label: t("recherche-filtre-tout"), count: rows.length }, ...chips];
}

/** La liste d'une recherche, pour un filtre ; « Tout » revient si la famille filtrée n'a plus de résultat. */
export function searchRows(search: Search, filter: Filter): SearchRows {
  const found = search.results ?? [];
  const wordKeys = new Set(found.map(resultKey));
  const meaningKeys = new Set(
    search.ideas?.meaning.kind === "used" ? search.ideas.results.map(resultKey) : [],
  );
  const words = found.map((result) => row(result, meaningKeys.has(resultKey(result))));
  const meaning = meaningPart(search.ideas, wordKeys);
  const all = [...words, ...(meaning.kind === "found" ? meaning.rows : [])];
  const chips = chipsOf(all);
  const shown = chips.some((chip) => chip.id === filter) ? filter : "all";
  return {
    filter: shown,
    chips,
    words: search.results === null ? null : inFamily(words, shown),
    meaning:
      meaning.kind === "found" ? { kind: "found", rows: inFamily(meaning.rows, shown) } : meaning,
    wordsCapped: found.length >= SEARCH_LIMIT,
    meaningCapped: (search.ideas?.results.length ?? 0) >= SEARCH_LIMIT,
  };
}

/** Les lignes que montre la liste, de haut en bas : celles des mots, puis celles du sens. */
export function visibleRows(rows: SearchRows): readonly Row[] {
  return [...(rows.words ?? []), ...(rows.meaning.kind === "found" ? rows.meaning.rows : [])];
}

/** Le résultat choisi : celui de la clé `chosen` s'il est montré, sinon le premier. */
export function chosenRow(rows: SearchRows, chosen: string | null): Row | null {
  const shown = visibleRows(rows);
  return shown.find((one) => one.key === chosen) ?? shown[0] ?? null;
}

/** La clé du résultat choisi après `step` (1 : vers le bas, -1 : vers le haut), sans passer les bouts. */
export function movedChoice(rows: SearchRows, chosen: string | null, step: 1 | -1): string | null {
  const shown = visibleRows(rows);
  const current = chosenRow(rows, chosen);
  if (current === null) return null;
  const next = shown[shown.indexOf(current) + step];
  return (next ?? current).key;
}
