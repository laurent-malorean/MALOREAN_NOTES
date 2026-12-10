import { describe, expect, it } from "vitest";
import { gestureFiles } from "./gesture-files";

const files = gestureFiles(new URL("../", import.meta.url));

describe("fichiers de test d'écran à gestes réels", () => {
  it("retient un fichier qui fait un geste réel de Playwright (userEvent)", () => {
    expect(files).toContain("src/editor/context-click.browser.test.ts");
    expect(files).toContain("src/components/assembled/date-picker.contract.browser.test.ts");
  });

  it("retient un fichier qui prend une capture de la page par Playwright, autre aller-retour avec Vitest", () => {
    expect(files).toContain("src/essai/catalog.browser.test.ts");
  });

  it("retient un fichier qui change la taille de la fenêtre pendant un test, laisse celui qui la fixe avant ses tests", () => {
    expect(files).toContain("src/screens/note-zones.browser.test.ts");
    expect(files).not.toContain("src/components/assembled/date-picker.browser.test.ts");
  });

  it("laisse un fichier d'écran sans geste réel, et les tests de logique", () => {
    expect(files).not.toContain("src/components/assembled/format-bar.browser.test.ts");
    expect(files).not.toContain("src/state/format-bar.test.ts");
    expect(files.every((file) => file.endsWith(".browser.test.ts"))).toBe(true);
  });

  it("donne des chemins depuis ui/, triés, qu'une liste de fichiers de Vitest reconnaît", () => {
    expect(files.every((file) => file.startsWith("src/"))).toBe(true);
    expect(files).toEqual([...files].sort());
  });
});
