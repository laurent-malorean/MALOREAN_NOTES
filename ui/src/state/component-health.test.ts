import { describe, expect, it } from "vitest";
import type {
  ComponentHealthItem,
  ComponentItem,
  HealthReasonItem,
  HealthStatusItem,
} from "../bridge";
import { healthLine } from "./component-health";

const COMPONENTS: ComponentItem[] = [
  "workspace",
  "notes-index",
  "meaning-search",
  "app-tools",
  "technical-log",
  "preferences",
];
const STATUSES: HealthStatusItem[] = ["operational", "degraded", "unavailable", "unknown"];
const REASONS: HealthReasonItem[] = [
  "no-workspace-open",
  "workspace-readable",
  "workspace-unreadable",
  "index-answers",
  "index-to-rebuild",
  "index-unreadable",
  "meaning-model-missing",
  "meaning-ready",
  "meaning-vectors-incomplete",
  "meaning-unreadable",
  "tools-listening",
  "tools-closed",
  "log-writable",
  "log-mute",
  "log-folder-unusable",
  "preferences-readable",
  "preferences-set-aside",
  "preferences-unreadable",
  "not-checkable",
];

const line = (component: ComponentItem, status: HealthStatusItem, reason: HealthReasonItem) =>
  healthLine({ component, status, reason } satisfies ComponentHealthItem);

describe("état des composants : les textes d'une ligne (fiche 0169)", () => {
  it("dit le composant, son état en mot et la raison, en français", () => {
    expect(line("notes-index", "degraded", "index-to-rebuild")).toEqual({
      name: "Index des notes",
      status: "degraded",
      statusText: "Dégradé",
      reason: "L'index n'a pas pu suivre un changement : reconstruisez-le dans la catégorie Index.",
    });
  });

  it("nomme chacun des six composants par un texte propre", () => {
    const names = COMPONENTS.map((component) => line(component, "unknown", "not-checkable").name);
    expect(names).toEqual([
      "Espace de travail ouvert",
      "Index des notes",
      "Recherche par le sens",
      "Serveur des outils des IA",
      "Journal technique",
      "Préférences",
    ]);
  });

  it("dit chacun des quatre états en un mot", () => {
    const words = STATUSES.map((status) => line("workspace", status, "not-checkable").statusText);
    expect(words).toEqual(["Opérationnel", "Dégradé", "Indisponible", "Inconnu"]);
  });

  it("a une phrase du catalogue, jamais une clé, pour chacune des 19 raisons, toutes différentes", () => {
    const sentences = REASONS.map((reason) => line("workspace", "unknown", reason).reason);
    expect(REASONS).toHaveLength(19);
    for (const sentence of sentences) {
      expect(sentence).not.toMatch(/^reglages-/);
      expect(sentence.length).toBeGreaterThan(10);
      expect(sentence.endsWith(".")).toBe(true);
    }
    expect(new Set(sentences).size).toBe(19);
  });
});
