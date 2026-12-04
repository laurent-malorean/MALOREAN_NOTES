import { describe, expect, it } from "vitest";
import shared from "../../test-support/markdown-extension.json";
import { crmFolder } from "../screens/crm-pane";
import { agenda12Folder } from "./agenda-12";

describe("extension d'un fichier Markdown (corpus partagé avec Rust)", () => {
  it("trouve le dossier d'un fichier sans tenir compte de la casse de l'extension", () => {
    for (const pair of shared.pairs) {
      const [file, folder] = pair as [string, string];
      expect(agenda12Folder(file), file).toBe(`${folder}/`);
      expect(crmFolder(file), file).toBe(`${folder}/`);
    }
  });
});
