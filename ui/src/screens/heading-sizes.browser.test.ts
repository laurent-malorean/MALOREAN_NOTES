import { afterEach, describe, expect, it } from "vitest";
import "../theme.css";
import "./agenda-12.css";
import "./crm-lists.css";

// Les titres d'un agenda et d'une fiche du CRM prennent la plus grande taille de l'échelle de l'interface
// (`--ui-heading-size`, 20 points ; fiche 0164, cas tranchés du 03/12).

afterEach(() => document.body.replaceChildren());

function fontSizeOf(tag: string, className: string): string {
  const element = document.createElement(tag);
  element.className = className;
  document.body.append(element);
  return getComputedStyle(element).fontSize;
}

describe("titres à la plus grande taille de l'échelle", () => {
  it.each([
    ["h1", "agenda-title-bar"],
    ["input", "agenda-title-input"],
    ["div", "crm-fiche-title"],
  ])("%s.%s fait 20 points", (tag, className) => {
    expect(fontSizeOf(tag, className)).toBe("20px");
  });
});
