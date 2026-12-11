import { describe, expect, it } from "vitest";
import { EXPORT_FORMATS, loadExportFolder, saveExportFolder } from "./export";
import { memoryStorage, refusingStorage } from "../../test-support/storage";

const refused = refusingStorage();

describe("export d'une note", () => {
  it("propose le PDF puis le Markdown", () => {
    expect(EXPORT_FORMATS).toEqual([
      { format: "pdf", label: "PDF" },
      { format: "markdown", label: "Markdown" },
    ]);
  });

  it("garde le dossier du dernier export, pour toute l'application", () => {
    const storage = memoryStorage();
    expect(loadExportFolder(storage)).toBeNull();
    saveExportFolder(storage, "/Users/moi/Bureau");
    expect(Object.fromEntries(storage.items)).toEqual({
      "malorean.export-folder": "/Users/moi/Bureau",
    });
    expect(loadExportFolder(storage)).toBe("/Users/moi/Bureau");
  });

  it("se passe du stockage s'il est refusé", () => {
    expect(() => saveExportFolder(refused, "/a")).not.toThrow();
    expect(loadExportFolder(refused)).toBeNull();
  });
});
