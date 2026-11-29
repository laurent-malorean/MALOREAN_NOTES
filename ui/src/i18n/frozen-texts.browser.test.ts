// Aucun texte n'est figé à l'import d'un module : la langue se choisit au démarrage, après le chargement des modules
// (changer de langue recharge la fenêtre, fiche 0110). Preuve : tous les modules de l'application sont chargés pendant
// que le traducteur parle une langue d'essai où chaque texte vaut `⟦clé⟧` ; la langue revient ensuite au français, et tout
// ce que les modules exportent est lu : une valeur qui garde la marque a été lue au catalogue à l'import, donc figée.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CATALOG_FILES } from "./catalog-files";
import { setLanguage, t, useCatalog } from "./index";

const MODULES = import.meta.glob<Record<string, unknown>>([
  "../**/*.ts",
  "!../**/*.test.ts",
  "!../main.ts",
  "!../entry.ts",
  "!../essai/**",
  "!../bridge/generated/**",
]);

const MARK = "⟦";
const TRIAL = "zz";

/** Le catalogue de la langue d'essai : chaque clé du français vaut `⟦clé⟧`, quels que soient les paramètres. */
function trialCatalog(): Record<string, string> {
  const sources: Record<string, string> = { ...CATALOG_FILES };
  for (const [path, text] of Object.entries(CATALOG_FILES)) {
    if (!path.includes("/locales/fr/")) continue;
    const keys = [...text.matchAll(/^([a-z][\w-]*)\s*=/gm)].map((match) => match[1]);
    sources[path.replace("/locales/fr/", `/locales/${TRIAL}/`)] = keys
      .map((key) => `${key} = ${MARK}${key}⟧`)
      .join("\n");
  }
  return sources;
}

/** Les chemins des textes marqués dans une valeur exportée (objets, tableaux, getters lus maintenant). */
function frozen(value: unknown, where: string, seen = new Set<unknown>()): string[] {
  if (typeof value === "string") return value.includes(MARK) ? [`${where} = ${value}`] : [];
  if (typeof value !== "object" || value === null || seen.has(value)) return [];
  seen.add(value);
  return Object.entries(value).flatMap(([key, inner]) => frozen(inner, `${where}.${key}`, seen));
}

describe("aucun texte figé à l'import", () => {
  const found: string[] = [];

  beforeAll(async () => {
    useCatalog(trialCatalog());
    setLanguage(TRIAL);
    expect(t("commun-reessayer")).toBe(`${MARK}commun-reessayer⟧`);
    const loaded = await Promise.all(
      Object.entries(MODULES).map(async ([path, load]) => [path, await load()] as const),
    );
    setLanguage("fr");
    for (const [path, exports] of loaded) found.push(...frozen(exports, path));
  });

  afterAll(() => useCatalog());

  it("les valeurs exportées par les modules ne gardent rien de la langue d'import", () => {
    expect(found).toEqual([]);
  });

  it("le traducteur d'essai marque bien les textes lus pendant l'import", () => {
    setLanguage(TRIAL);
    expect(t("commun-reessayer")).toBe(`${MARK}commun-reessayer⟧`);
    setLanguage("fr");
    expect(t("commun-reessayer")).toBe("Réessayer");
  });
});
