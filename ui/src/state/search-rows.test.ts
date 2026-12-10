import { describe, expect, it } from "vitest";
import type { ContentTypeItem, MeaningSearchItem, SearchResultItem } from "../bridge";
import { detailText } from "../bridge/error-message";
import type { Search } from "./screen";
import {
  chosenRow,
  familyOf,
  movedChoice,
  SEARCH_LIMIT,
  searchRows,
  visibleRows,
} from "./search-rows";

function found(path: string, contentType: ContentTypeItem = "note", node: string | null = null) {
  const item: SearchResultItem = {
    ...{ path, title: path, folder: "", contentType, container: null },
    ...{ containerTitle: null, node, modified: 1, preview: "", inAnnotation: null },
    excerpt: [{ text: path, matched: false }],
  };
  return item;
}

const used = (...results: SearchResultItem[]): MeaningSearchItem => ({
  results,
  meaning: { kind: "used" },
});

const search = (results: SearchResultItem[] | null, ideas?: MeaningSearchItem): Search => ({
  query: "pain",
  results,
  ideas,
});

const paths = (rows: readonly { result: SearchResultItem }[] | null) =>
  rows?.map((row) => row.result.path);

describe("familles de contenus", () => {
  it("range chaque type dans sa famille, un type de nœud ou d'entrée avec sa carte ou son cahier", () => {
    expect(familyOf("canvas")).toBe("canvas");
    expect(familyOf("node")).toBe("mindMap");
    expect(familyOf("mindMap")).toBe("mindMap");
    expect(familyOf("entry")).toBe("notebook");
    expect(familyOf("researchNotebook")).toBe("notebook");
    expect(familyOf("crmPerson")).toBe("crm");
    expect(familyOf("agenda12Event")).toBe("agenda");
    expect(familyOf("note")).toBe("note");
    expect(familyOf("reporting")).toBe("note");
    expect(familyOf("in")).toBe("note");
    expect(familyOf("out")).toBe("note");
  });
});

describe("la liste en deux sections", () => {
  it("met d'abord les résultats des mots, puis ceux du sens sans ceux que les mots ont trouvés", () => {
    const rows = searchRows(
      search([found("a.md"), found("b.md")], used(found("b.md"), found("c.md"), found("d.md"))),
      "all",
    );
    expect(paths(rows.words)).toEqual(["a.md", "b.md"]);
    expect(rows.meaning.kind === "found" && paths(rows.meaning.rows)).toEqual(["c.md", "d.md"]);
  });

  it("marque « aussi proche par le sens » le résultat des mots que le sens trouve aussi", () => {
    const rows = searchRows(search([found("a.md"), found("b.md")], used(found("b.md"))), "all");
    expect(rows.words?.map((row) => row.alsoMeaning)).toEqual([false, true]);
  });

  it("ne confond pas deux nœuds d'une même carte, ni une carte et l'un de ses nœuds", () => {
    const rows = searchRows(
      search(
        [found("m.md", "mindMap"), found("m.md", "node", "0.1")],
        used(found("m.md", "node", "0.2"), found("m.md", "node", "0.1")),
      ),
      "all",
    );
    expect(rows.words?.map((row) => row.alsoMeaning)).toEqual([false, true]);
    expect(rows.meaning.kind === "found" && rows.meaning.rows.map((r) => r.result.node)).toEqual([
      "0.2",
    ]);
  });

  it("attend les mots tant qu'ils n'ont pas répondu, et le sens tant qu'il n'a pas répondu", () => {
    const rows = searchRows(search(null), "all");
    expect(rows.words).toBeNull();
    expect(rows.meaning).toEqual({ kind: "pending" });
    expect(visibleRows(rows)).toEqual([]);
  });

  it("dit que le sens manque quand le modèle n'est pas téléchargé", () => {
    const missing: MeaningSearchItem = {
      results: [],
      meaning: { kind: "modelMissing", model: "e5", text: detailText("x") },
    };
    expect(searchRows(search([found("a.md")], missing), "all").meaning).toEqual({
      kind: "missing",
    });
  });

  it("dit la raison d'un sens qui n'a pas répondu, sans lui prendre les mots", () => {
    const failed: MeaningSearchItem = {
      results: [],
      meaning: { kind: "failed", text: detailText("panne") },
    };
    const rows = searchRows(search([found("a.md")], failed), "all");
    expect(rows.meaning).toEqual({ kind: "notice", text: "panne" });
    expect(paths(rows.words)).toEqual(["a.md"]);
    expect(rows.words?.[0]?.alsoMeaning).toBe(false);
  });
});

describe("le plafond de résultats", () => {
  const many = (count: number, prefix: string) =>
    Array.from({ length: count }, (_, index) => found(`${prefix}${index}.md`));

  it("est celui de Rust : 100 résultats par section", () => {
    expect(SEARCH_LIMIT).toBe(100);
  });

  it("n'est dit pour une section que si elle l'atteint, et chaque section le dit pour elle-même", () => {
    const under = searchRows(
      search(many(SEARCH_LIMIT - 1, "w"), used(...many(SEARCH_LIMIT - 1, "m"))),
      "all",
    );
    expect([under.wordsCapped, under.meaningCapped]).toEqual([false, false]);
    const words = searchRows(search(many(SEARCH_LIMIT, "w"), used(found("m.md"))), "all");
    expect([words.wordsCapped, words.meaningCapped]).toEqual([true, false]);
    const meaning = searchRows(search([], used(...many(SEARCH_LIMIT, "m"))), "all");
    expect([meaning.wordsCapped, meaning.meaningCapped]).toEqual([false, true]);
  });

  it("ne dit rien sans réponse du sens ni des mots", () => {
    const rows = searchRows(search(null), "all");
    expect([rows.wordsCapped, rows.meaningCapped]).toEqual([false, false]);
  });

  it("se compte avant le filtre par type et avant le retrait des doublons", () => {
    const rows = searchRows(
      search(many(SEARCH_LIMIT, "w"), used(...many(SEARCH_LIMIT, "w"))),
      "all",
    );
    expect(rows.meaning).toEqual({ kind: "found", rows: [] });
    expect(rows.meaningCapped).toBe(true);
  });
});

describe("filtres par type", () => {
  const mixed = search(
    [found("n.md"), found("c.canvas", "canvas"), found("m.md", "node", "0")],
    used(found("n2.md"), found("m2.md", "mindMap")),
  );

  it("propose Tout puis les familles qui ont des résultats, dans l'ordre, avec les deux sections comptées", () => {
    const rows = searchRows(mixed, "all");
    expect(rows.chips.map((chip) => [chip.id, chip.label, chip.count])).toEqual([
      ["all", "Tout", 5],
      ["canvas", "Canvas", 1],
      ["mindMap", "Cartes mentales", 2],
      ["note", "Notes", 2],
    ]);
    expect(rows.filter).toBe("all");
  });

  it("n'affiche que la famille filtrée, dans les deux sections", () => {
    const rows = searchRows(mixed, "mindMap");
    expect(paths(rows.words)).toEqual(["m.md"]);
    expect(rows.meaning.kind === "found" && paths(rows.meaning.rows)).toEqual(["m2.md"]);
    expect(rows.filter).toBe("mindMap");
  });

  it("revient à Tout quand la famille filtrée n'a plus de résultat", () => {
    const rows = searchRows(search([found("n.md")]), "canvas");
    expect(rows.filter).toBe("all");
    expect(paths(rows.words)).toEqual(["n.md"]);
  });

  it("ne compte que Tout sans résultat", () => {
    expect(searchRows(search([]), "all").chips.map((chip) => chip.count)).toEqual([0]);
  });
});

describe("résultat choisi", () => {
  const rows = searchRows(search([found("a.md"), found("b.md")], used(found("c.md"))), "all");

  it("est le premier par défaut, ou le premier quand le choisi n'est plus montré", () => {
    expect(chosenRow(rows, null)?.result.path).toBe("a.md");
    expect(chosenRow(rows, "inconnu")?.result.path).toBe("a.md");
    expect(chosenRow(searchRows(search([]), "all"), null)).toBeNull();
  });

  it("descend et monte d'un cran, d'une section à l'autre, sans passer les bouts", () => {
    const key = (path: string) => `${path}\u0000`;
    expect(movedChoice(rows, null, 1)).toBe(key("b.md"));
    expect(movedChoice(rows, key("b.md"), 1)).toBe(key("c.md"));
    expect(movedChoice(rows, key("c.md"), 1)).toBe(key("c.md"));
    expect(movedChoice(rows, key("c.md"), -1)).toBe(key("b.md"));
    expect(movedChoice(rows, null, -1)).toBe(key("a.md"));
    expect(movedChoice(searchRows(search([]), "all"), null, 1)).toBeNull();
  });
});
