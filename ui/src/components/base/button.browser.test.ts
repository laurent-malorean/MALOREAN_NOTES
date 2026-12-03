import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../style.css";
import "../../theme.css";
import { actionButton, buttonSlot, iconButton, placeButtons, textButton } from "./button";
import { HELP_DELAY_MS, connectTooltips } from "./tooltip";
import { alpha, contrast, luminance, themed, unitChannels } from "../../../test-support/colors";

const svg = () => document.createElementNS("http://www.w3.org/2000/svg", "svg");

afterEach(() => document.body.replaceChildren());

describe("bouton à texte", () => {
  it("n'envoie aucun formulaire, prend la classe du thème de sa variante puis celle de l'écran", () => {
    const button = textButton("Reconstruire", { look: "tool", className: "mcp-fold" });
    expect(button.type).toBe("button");
    expect(button.className).toBe("tool mcp-fold");
    expect(button.textContent).toBe("Reconstruire");
  });

  it("son texte est son nom : ni nom pour lecteur d'écran en double, ni bulle d'aide", () => {
    const button = textButton("Ajouter");
    expect(button.className).toBe("");
    expect(button.hasAttribute("aria-label")).toBe(false);
    expect(button.hasAttribute("title")).toBe(false);
  });

  it("peut porter un nom pour lecteur d'écran plus précis que son texte", () => {
    const button = textButton("Retirer", { look: "link", label: "Retirer « Dupont »" });
    expect(button.className).toBe("link");
    expect(button.getAttribute("aria-label")).toBe("Retirer « Dupont »");
    expect(button.hasAttribute("title")).toBe(false);
  });

  it("peut porter une bulle d'aide qui en dit plus que son texte", () => {
    const button = textButton("Tout accepter", { help: "Accepte chaque modification proposée" });
    expect(button.title).toBe("Accepte chaque modification proposée");
  });

  it("son contenu peut être fait de morceaux (titre et dossier d'une ligne de liste)", () => {
    const title = document.createElement("span");
    title.textContent = "Titre";
    const button = textButton([title, "dossier"], { className: "backlink" });
    expect(button.firstChild).toBe(title);
    expect(button.textContent).toBe("Titredossier");
  });

  it("variante danger : la classe du thème `danger` (fond --danger, texte --on-danger), jamais une couleur de la palette", () => {
    const button = textButton("Vider la corbeille", { look: "danger" });
    document.body.append(button);
    expect(button.className).toBe("danger");
    const probe = document.createElement("span");
    probe.style.color = "var(--danger)";
    document.body.append(probe);
    expect(getComputedStyle(button).backgroundColor).toBe(getComputedStyle(probe).color);
  });

  it("variante principale et variante lien : leurs classes du thème", () => {
    expect(textButton("OK", { look: "primary" }).className).toBe("primary");
    expect(textButton("Fermer", { look: "link" }).className).toBe("link");
  });

  it("bouton d'une fenêtre « dialog » : il envoie le formulaire qui le contient", () => {
    const form = document.createElement("form");
    const button = textButton("OK", { submit: true });
    form.append(button);
    let sent = 0;
    form.addEventListener("submit", (event) => (event.preventDefault(), sent++));
    document.body.append(form);
    expect(button.type).toBe("submit");
    button.click();
    expect(sent).toBe(1);
  });

  it("sans `submit`, un clic dans un formulaire ne l'envoie pas", () => {
    const form = document.createElement("form");
    const button = textButton("Annuler");
    form.append(button);
    let sent = 0;
    form.addEventListener("submit", (event) => (event.preventDefault(), sent++));
    document.body.append(form);
    button.click();
    expect(sent).toBe(0);
  });
});

describe("états", () => {
  it("grisé : ne reçoit plus de clic, et son apparence le dit (opacité du thème)", () => {
    const button = textButton("Reconstruire", { look: "tool", disabled: true });
    document.body.append(button);
    let clicks = 0;
    button.addEventListener("click", () => clicks++);
    button.click();
    expect(button.disabled).toBe(true);
    expect(clicks).toBe(0);
    expect(getComputedStyle(button).opacity).not.toBe("1");
    expect(getComputedStyle(button).cursor).toBe("default");
  });

  it("chaque variante du thème est grisée de la même façon", () => {
    for (const look of ["tool", "link", "primary", "danger", "icon"] as const) {
      const button = textButton("x", { look, disabled: true });
      document.body.append(button);
      expect(getComputedStyle(button).opacity, look).not.toBe("1");
    }
  });

  it("focus clavier : il prend le focus à la tabulation et Entrée le déclenche", async () => {
    // WebKit ne tabule pas sur un bouton sans tabindex (réglage de Safari « Tabulation pour les éléments », éteint
    // par défaut, comme dans la fenêtre de l'application) : le composant le met dans l'ordre de Tab lui-même.
    const before = textButton("Avant");
    const button = textButton("Reconstruire", { look: "tool" });
    let clicks = 0;
    button.addEventListener("click", () => clicks++);
    document.body.append(before, button);
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button);
    await userEvent.keyboard("{Enter}");
    expect(clicks).toBe(1);
  });
});

describe("bouton-icône", () => {
  let disconnect = (): void => undefined;
  beforeEach(() => {
    vi.useFakeTimers();
    disconnect = connectTooltips(document);
  });
  afterEach(() => {
    disconnect();
    vi.useRealTimers();
  });

  it("son nom est son nom pour lecteur d'écran et sa bulle d'aide, avec le raccourci", () => {
    const icon = svg();
    const button = iconButton(icon, "Gras", { className: "format-button", shortcut: "⌘B" });
    expect(button.type).toBe("button");
    expect(button.className).toBe("format-button");
    expect(button.firstChild).toBe(icon);
    expect(button.getAttribute("aria-label")).toBe("Gras");
    expect(button.title).toBe("Gras");
    expect(button.dataset.shortcut).toBe("⌘B");
  });

  it("sans raccourci, la bulle ne dit que le nom", () => {
    const button = iconButton(svg(), "Zoom avant", { shortcut: null });
    expect(button.title).toBe("Zoom avant");
    expect(button.dataset.shortcut).toBeUndefined();
  });

  it("un signe seul (« × ») est une icône", () => {
    const button = iconButton("×", "Fermer l'onglet", { className: "tab-close" });
    expect(button.textContent).toBe("×");
    expect(button.getAttribute("aria-label")).toBe("Fermer l'onglet");
    expect(button.title).toBe("Fermer l'onglet");
  });

  it("sa bulle d'aide peut en dire plus que son nom (« Fermer et arrêter la conversation »)", () => {
    const button = iconButton("×", "Fermer « Essai »", { help: "Fermer et arrêter" });
    expect(button.getAttribute("aria-label")).toBe("Fermer « Essai »");
    expect(button.title).toBe("Fermer et arrêter");
  });

  it("variante icône du thème : la classe `icon`", () => {
    expect(iconButton("‹", "Précédent", { look: "icon" }).className).toBe("icon");
  });

  it("un bouton-icône sans nom est refusé", () => {
    expect(() => iconButton(svg(), "")).toThrow(/without a name/);
    expect(() => iconButton("×", "   ")).toThrow(/without a name/);
    // @ts-expect-error -- le nom est exigé à la compilation : un bouton-icône sans nom ne se compile pas.
    expect(() => iconButton(svg())).toThrow(/without a name/);
  });

  it("au focus clavier, sa bulle d'aide vient tout de suite ; au survol, après le délai", () => {
    const button = iconButton(svg(), "Gras", { shortcut: "⌘B" });
    document.body.append(button);
    button.focus();
    const bubble = () => document.querySelector<HTMLElement>("[role=tooltip]");
    expect(bubble()?.hidden).toBe(false);
    expect(bubble()?.textContent).toBe("Gras⌘B");
    button.blur();
    button.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    vi.advanceTimersByTime(HELP_DELAY_MS);
    expect(bubble()?.hidden).toBe(false);
  });

  it("grisé, il garde son nom", () => {
    const button = iconButton(svg(), "Note précédente", { disabled: true });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-label")).toBe("Note précédente");
  });
});

describe("bouton d'action (forme courte du CRM et de l'agenda 12)", () => {
  it("sans nom : un bouton à texte nu", () => {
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

describe("bouton d'un gabarit HTML", () => {
  it("le bouton du composant prend la place de son emplacement, entre les éléments du gabarit", () => {
    const root = document.createElement("div");
    root.innerHTML = `<p>avant</p>${buttonSlot("fermer")}<p>après</p>`;
    const close = iconButton("×", "Fermer");
    placeButtons(root, { fermer: close });
    expect(root.children[1]).toBe(close);
    expect(root.querySelector("[data-button]")).toBeNull();
    expect(root.children).toHaveLength(3);
  });

  it("refuse un bouton sans emplacement dans le gabarit, et un emplacement resté vide", () => {
    const root = document.createElement("div");
    root.innerHTML = buttonSlot("fermer");
    expect(() => placeButtons(root, { ouvrir: textButton("Ouvrir") })).toThrow(/ouvrir/);
    root.innerHTML = buttonSlot("fermer") + buttonSlot("ouvrir");
    expect(() => placeButtons(root, { ouvrir: textButton("Ouvrir") })).toThrow(/fermer/);
  });
});

// Survol des variantes (fiche 0164, cas tranchés, seconde série) : le fond des boutons d'outil, principal et danger
// s'assombrit légèrement en thème clair et s'éclaircit en thème sombre, par des variables du thème ; le grisé ne
// réagit pas ; le libellé reste lisible.
describe("survol des variantes outil, principale et danger", () => {
  afterEach(async () => {
    await userEvent.unhover(document.body);
    delete document.documentElement.dataset.appearance;
  });

  for (const appearance of ["light", "dark"] as const) {
    const dark = appearance === "dark";
    const setTheme = () => {
      if (dark) document.documentElement.dataset.appearance = "dark";
    };

    for (const look of ["primary", "danger"] as const) {
      it(`${look}, thème ${appearance} : le fond ${dark ? "s'éclaircit" : "s'assombrit"} (variable du thème), le libellé reste lisible`, async () => {
        setTheme();
        const button = textButton("Enregistrer", { look });
        document.body.append(button);
        const rest = getComputedStyle(button).backgroundColor;
        await userEvent.hover(button);
        const hovered = getComputedStyle(button).backgroundColor;
        expect(hovered).toBe(themed(`button-hover-${look}-background`, "backgroundColor"));
        if (dark) expect(luminance(hovered)).toBeGreaterThan(luminance(rest));
        else expect(luminance(hovered)).toBeLessThan(luminance(rest));
        expect(contrast(getComputedStyle(button).color, hovered)).toBeGreaterThanOrEqual(4.5);
      });
    }

    it(`tool, thème ${appearance} : un voile ${dark ? "clair" : "sombre"} léger sur le fond transparent`, async () => {
      setTheme();
      const button = textButton("Reconstruire", { look: "tool" });
      document.body.append(button);
      expect(alpha(getComputedStyle(button).backgroundColor)).toBe(0);
      await userEvent.hover(button);
      const hovered = getComputedStyle(button).backgroundColor;
      expect(hovered).toBe(themed("button-hover-tool-background", "backgroundColor"));
      expect(alpha(hovered)).toBeGreaterThan(0);
      expect(alpha(hovered)).toBeLessThanOrEqual(0.1);
      expect(unitChannels(hovered)).toEqual(dark ? [1, 1, 1] : [0, 0, 0]);
    });

    it(`grisé, thème ${appearance} : le survol ne change rien`, async () => {
      setTheme();
      for (const look of ["tool", "primary", "danger"] as const) {
        const button = textButton("Enregistrer", { look });
        button.disabled = true;
        document.body.replaceChildren(button);
        const rest = getComputedStyle(button).backgroundColor;
        await userEvent.hover(button, { force: true });
        expect(getComputedStyle(button).backgroundColor).toBe(rest);
        await userEvent.unhover(button, { force: true });
      }
    });
  }
});
