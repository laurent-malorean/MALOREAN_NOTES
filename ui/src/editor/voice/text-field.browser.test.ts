import { describe, expect, it } from "vitest";
import { dictatableField, NO_DICTATION } from "./text-field";

/** Un élément `<input>` du type donné. */
function input(type?: string, change: (box: HTMLInputElement) => void = () => undefined) {
  const box = document.createElement("input");
  if (type !== undefined) box.type = type;
  change(box);
  return box;
}

describe("champs où la saisie vocale peut écrire", () => {
  it("une zone de texte et une ligne de texte ou de recherche en sont, avec ou sans type", () => {
    const area = document.createElement("textarea");
    expect(dictatableField(area)).toBe(area);
    for (const type of [undefined, "text", "search"]) {
      const box = input(type);
      expect(dictatableField(box)).toBe(box);
    }
  });

  it("un mot de passe, une case, un fichier, une date, un nombre, une adresse n'en sont pas", () => {
    for (const type of [
      "password",
      "checkbox",
      "radio",
      "file",
      "date",
      "number",
      "range",
      "email",
    ])
      expect(dictatableField(input(type))).toBeNull();
  });

  it("une ligne qui attend un nombre ou un numéro n'en est pas", () => {
    for (const mode of ["numeric", "decimal", "tel"])
      expect(dictatableField(input("text", (box) => (box.inputMode = mode)))).toBeNull();
    const box = input("text", (each) => (each.inputMode = "text"));
    expect(dictatableField(box)).toBe(box);
  });

  it("un champ en lecture seule ou grisé n'en est pas", () => {
    const area = document.createElement("textarea");
    area.readOnly = true;
    expect(dictatableField(area)).toBeNull();
    expect(dictatableField(input("text", (box) => (box.readOnly = true)))).toBeNull();
    expect(dictatableField(input("text", (box) => (box.disabled = true)))).toBeNull();
  });

  it("un champ marqué pour être écarté n'en est pas, zone ou ligne", () => {
    const area = document.createElement("textarea");
    area.setAttribute(NO_DICTATION, "");
    expect(dictatableField(area)).toBeNull();
    expect(dictatableField(input("text", (box) => box.setAttribute(NO_DICTATION, "")))).toBeNull();
  });

  it("un bouton, un éditeur, rien n'en sont pas", () => {
    expect(dictatableField(document.createElement("button"))).toBeNull();
    const editor = document.createElement("div");
    editor.contentEditable = "true";
    expect(dictatableField(editor)).toBeNull();
    expect(dictatableField(null)).toBeNull();
    expect(dictatableField(undefined)).toBeNull();
  });
});
