import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../theme.css";
import "../../style.css";
import { HELP_DELAY_MS, connectTooltips } from "../base/tooltip";
import { closeContextMenu, showContextMenu } from "./context-menu";

let disconnect = (): void => undefined;

beforeEach(() => {
  vi.useFakeTimers();
  disconnect = connectTooltips(document);
});

afterEach(() => {
  disconnect();
  vi.useRealTimers();
  closeContextMenu();
  document.body.replaceChildren();
});

const buttons = () => [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")];

describe("bulle d'aide d'un choix du menu contextuel", () => {
  it("un choix avec `help` porte son texte comme nom d'aide, grisé ou non", () => {
    showContextMenu(0, 0, [
      { label: "Annoter", disabled: true, help: "Le code ne s'annote pas", run: () => {} },
      { label: "Corriger", help: "Corrige la sélection", run: () => {} },
    ]);
    expect(buttons().map((button) => button.title)).toEqual([
      "Le code ne s'annote pas",
      "Corrige la sélection",
    ]);
  });

  it("un choix sans `help` n'a aucun nom d'aide", () => {
    showContextMenu(0, 0, [{ label: "Corriger", run: () => {} }]);
    expect(buttons()[0]?.hasAttribute("title")).toBe(false);
  });

  it("le nom du choix reste son seul libellé : la raison ne s'y ajoute pas", () => {
    showContextMenu(0, 0, [
      { label: "Annoter", disabled: true, help: "Le code ne s'annote pas", run: () => {} },
    ]);
    expect(buttons()[0]?.textContent).toBe("Annoter");
  });

  it("un choix grisé montre sa raison en bulle au survol, comme tout contrôle", () => {
    showContextMenu(0, 0, [
      { label: "Annoter", disabled: true, help: "Le code ne s'annote pas", run: () => {} },
    ]);
    (buttons()[0] as HTMLElement).dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    vi.advanceTimersByTime(HELP_DELAY_MS);
    expect(document.querySelector("[role=tooltip]")?.textContent).toBe("Le code ne s'annote pas");
  });
});
