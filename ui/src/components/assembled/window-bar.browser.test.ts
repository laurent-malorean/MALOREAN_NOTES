import { describe, expect, it } from "vitest";
import { appIcon } from "../base/app-icons";
import { buildWindowBar, showSidePanels } from "./window-bar";

function build() {
  const left = document.createElement("div");
  buildWindowBar(left);
  return { left, button: left.querySelector("button") as HTMLButtonElement };
}

describe("réserve gauche de la bande du haut", () => {
  it("se saisit pour déplacer la fenêtre, et porte trois boutons : les panneaux latéraux, puis note précédente et note suivante", () => {
    const { left } = build();
    expect(left.hasAttribute("data-tauri-drag-region")).toBe(true);
    expect(left.children).toHaveLength(3);
    expect([...left.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))).toEqual([
      "Panneaux latéraux",
      "Revenir à la note précédente",
      "Aller à la note suivante",
    ]);
  });

  it("les flèches du parcours sont grisées au départ, nommées, et se saisissent par leur marque", () => {
    const { left } = build();
    const back = left.querySelector("[data-trail-back]") as HTMLButtonElement;
    const forward = left.querySelector("[data-trail-forward]") as HTMLButtonElement;
    expect([back.textContent, forward.textContent]).toEqual(["←", "→"]);
    expect([back.disabled, forward.disabled]).toEqual([true, true]);
    expect([back.title, forward.title]).toEqual([
      "Revenir à la note précédente",
      "Aller à la note suivante",
    ]);
    expect([back.type, forward.type]).toEqual(["button", "button"]);
    expect(back.className).toBe("window-button trail-step");
  });

  it("le bouton est une icône seule, nommée « Panneaux latéraux », avec le raccourci en bulle d'aide", () => {
    const { button } = build();
    expect(button.type).toBe("button");
    expect(button.hasAttribute("data-side-panels")).toBe(true);
    expect(button.getAttribute("aria-label")).toBe("Panneaux latéraux");
    expect(button.title).toBe("Panneaux latéraux");
    expect(button.dataset.shortcut).toBe("⌘0");
    expect(button.textContent).toBe("");
    expect(button.querySelectorAll("svg")).toHaveLength(1);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.hidden).toBe(false);
  });

  it("le bouton dit si les panneaux sont montrés, et son icône change avec l'état ; son nom reste", () => {
    const { button } = build();
    const mainArea = document.createElement("section");
    showSidePanels(mainArea, button, "hidden");
    expect(mainArea.classList.contains("panels-hidden")).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.innerHTML).toBe(appIcon("side-panels-hidden").outerHTML);
    showSidePanels(mainArea, button, "shown");
    expect(mainArea.classList.contains("panels-hidden")).toBe(false);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.innerHTML).toBe(appIcon("side-panels-shown").outerHTML);
    expect(button.querySelectorAll("svg")).toHaveLength(1);
    expect(button.getAttribute("aria-label")).toBe("Panneaux latéraux");
    expect(button.title).toBe("Panneaux latéraux");
    expect(button.dataset.shortcut).toBe("⌘0");
  });
});
