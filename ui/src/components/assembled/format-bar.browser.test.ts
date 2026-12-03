import { describe, expect, it } from "vitest";
import type { CommandId } from "../../state/commands";
import { buildFormatBar } from "./format-bar";
import "../../theme.css";
import "../../style.css";

function setup() {
  const bar = document.createElement("div");
  document.body.append(bar);
  const ran: CommandId[] = [];
  buildFormatBar(bar, (command) => ran.push(command));
  const button = (name: string) =>
    bar.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`) as HTMLButtonElement;
  return { bar, ran, button };
}

describe("barre de mise en forme", () => {
  it("est une barre d'outils nommée, en deux groupes de boutons, puis la mention d'enregistrement", () => {
    const { bar } = setup();
    expect(bar.getAttribute("role")).toBe("toolbar");
    expect(bar.getAttribute("aria-label")).toBe("Mise en forme");
    const groups = [...bar.children].slice(0, 2);
    expect(bar.children).toHaveLength(3);
    expect(bar.lastElementChild?.className).toBe("format-saved");
    expect(groups.map((group) => group.getAttribute("role"))).toEqual(["group", "group"]);
    expect(groups.every((group) => group.classList.contains("format-group"))).toBe(true);
    expect(groups.map((group) => group.querySelectorAll("button").length)).toEqual([10, 2]);
  });

  it("chaque bouton montre une icône seule, porte le nom de sa commande et sa bulle d'aide", () => {
    const { bar, button } = setup();
    const bold = button("Gras");
    expect(bold.textContent).toBe("");
    expect(bold.title).toBe("Gras");
    expect(bold.dataset.shortcut).toBe("⌘B");
    expect(bold.type).toBe("button");
    expect(bold.classList.contains("format-button")).toBe(true);
    expect(bold.dataset.command).toBe("bold");
    for (const each of bar.querySelectorAll("button")) {
      expect(each.textContent).toBe("");
      const icon = each.querySelector("svg") as SVGSVGElement;
      expect(icon.getAttribute("aria-hidden")).toBe("true");
      expect(icon.getAttribute("viewBox")).toBe("0 0 24 24");
      expect(icon.querySelectorAll("path").length).toBeGreaterThan(0);
    }
    expect(button("Copier en texte mis en forme").querySelector("svg")).not.toBeNull();
  });

  it("un clic lance la commande du bouton", () => {
    const { button, ran } = setup();
    button("Titre 2").click();
    button("Copier en Markdown").click();
    expect(ran).toEqual(["heading-2", "copy-markdown"]);
  });

  it("n'est jamais grisée : elle n'existe que pour une note à écrire ; seul le micro attend la saisie vocale", () => {
    const { bar } = setup();
    const disabled = [...bar.querySelectorAll("button")]
      .filter((each) => each.disabled)
      .map((each) => each.dataset.command);
    expect(disabled).toEqual(["voice-input"]);
  });

  it("la mention dit « Enregistré » au repos et « Enregistrement… » quand la zone principale est occupée", () => {
    const { bar } = setup();
    const area = document.createElement("div");
    document.body.append(area);
    area.append(bar);
    const mention = bar.querySelector(".format-saved") as HTMLElement;
    const visible = () =>
      [...mention.children]
        .filter((each) => getComputedStyle(each).display !== "none")
        .map((each) => each.textContent);
    // Annoncée aux lecteurs d'écran sans être un second « status » : celui de la fenêtre porte les messages.
    expect(mention.getAttribute("aria-live")).toBe("polite");
    expect(mention.hasAttribute("role")).toBe(false);
    expect(visible()).toEqual(["Enregistré"]);
    area.toggleAttribute("data-saving", true);
    expect(visible()).toEqual(["Enregistrement…"]);
    area.toggleAttribute("data-saving", false);
    expect(visible()).toEqual(["Enregistré"]);
  });

  it("appuyer sur un bouton ne prend pas le focus : la sélection reste dans l'éditeur", () => {
    const { button } = setup();
    const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    button("Gras").dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
