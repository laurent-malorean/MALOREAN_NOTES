import { describe, expect, it } from "vitest";
import { actionButton } from "./crm-dom";

describe("bouton d'action du CRM", () => {
  it("sans nom : un bouton nu, ni nom accessible ni bulle d'aide", () => {
    const button = actionButton("tool", "Ajouter");
    expect(button.type).toBe("button");
    expect(button.className).toBe("tool");
    expect(button.hasAttribute("aria-label")).toBe(false);
    expect(button.hasAttribute("title")).toBe(false);
  });

  it("une icône sans texte prend son nom comme nom accessible et comme bulle d'aide", () => {
    const button = actionButton("swatch", "", "rouge");
    expect(button.getAttribute("aria-label")).toBe("rouge");
    expect(button.title).toBe("rouge");
  });

  it("un signe seul (« × ») est une icône : même chose", () => {
    const button = actionButton("remove", "×", "Retirer");
    expect(button.getAttribute("aria-label")).toBe("Retirer");
    expect(button.title).toBe("Retirer");
  });

  it("un bouton qui a du texte lisible garde son texte seul pour nom d'aide : pas de bulle en double", () => {
    const button = actionButton("tool", "Ajouter", "Ajouter une action");
    expect(button.getAttribute("aria-label")).toBe("Ajouter une action");
    expect(button.hasAttribute("title")).toBe(false);
    expect(actionButton("tool", "3 lignes", "Lignes").hasAttribute("title")).toBe(false);
  });
});
