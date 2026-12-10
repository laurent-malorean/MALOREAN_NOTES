import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DEFAULT_SETTINGS, type Settings } from "../state/settings";
import { CATEGORY_SHOWN } from "../state/settings-categories";
import { openSettings } from "./settings-view";
import "../theme.css";
import "../style.css";

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    items,
  };
}

function open(settings: Settings = DEFAULT_SETTINGS, storage = memoryStorage()) {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  const changes: Settings[] = [];
  openSettings(dialog, settings, (next) => changes.push(next), [], storage);
  const input = dialog.querySelector<HTMLInputElement>("input[name=charactersPerPage]");
  if (!input) throw new Error("champ introuvable");
  return { dialog, input, changes, storage };
}

function type(input: HTMLInputElement, text: string) {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const NAMES = [
  "Affichage",
  "Écriture",
  "Favoris",
  "IN/OUT",
  "Saisie vocale",
  "Journal technique",
  "Claude",
  "Codex",
  "Index",
  "Brancher une IA",
];

const error = (dialog: HTMLElement) => dialog.querySelector<HTMLElement>(".setting-error");

afterEach(() => document.body.replaceChildren());

describe("écran de réglages", () => {
  it("s'ouvre par-dessus la fenêtre, avec son titre et sa croix pour fermer, sans bouton « Fermer »", () => {
    const { dialog, input } = open();
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector("h2")?.textContent).toBe("Réglages");
    const close = dialog.querySelector("button.settings-close");
    expect([
      close?.getAttribute("aria-label"),
      close?.textContent,
      close?.querySelector("svg"),
    ]).toEqual(["Fermer", "", close?.firstElementChild]);
    expect(close?.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    expect(dialog.querySelectorAll("button.primary, footer")).toHaveLength(0);
    expect(dialog.querySelectorAll("form > button")).toHaveLength(1);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(error(dialog)?.hidden).toBe(true);
  });

  it("présente chaque réglage sur sa ligne, son aide en petit sous le champ", () => {
    const { dialog, input } = open();
    expect(input.closest(".setting")).not.toBeNull();
    const described = (input.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.className);
    expect(described).toEqual(["setting-help", "setting-error"]);
    expect(dialog.querySelectorAll(".setting")).toHaveLength(7);
  });

  it("range les réglages par partie : affichage, écriture, puis Claude et Codex", () => {
    const { dialog } = open();
    const parts = [...dialog.querySelectorAll("fieldset")].map((f) => [
      f.querySelector("legend")?.textContent,
      [...f.querySelectorAll(".setting > label, .setting > .setting-label")].map(
        (l) => l.textContent,
      ),
    ]);
    expect(parts).toEqual([
      ["Affichage", ["Apparence", "Police", "Taille du texte", "Largeur du texte"]],
      ["Écriture", ["Caractères par page"]],
      [
        "Claude",
        ["Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ?"],
      ],
      [
        "Codex",
        ["Après avoir lu une page web, Codex doit-il demander avant de modifier mes notes ?"],
      ],
    ]);
  });

  it("range les parties en catégories : une seule page est montrée, la première au départ", () => {
    const { dialog } = open();
    const tabs = [...dialog.querySelectorAll<HTMLElement>("[role=tab]")];
    expect(tabs.map((t) => t.textContent)).toEqual(NAMES);
    expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual([
      "true",
      ...Array(9).fill("false"),
    ]);
    const list = dialog.querySelector("[role=tablist]");
    expect(list?.getAttribute("aria-label")).toBe("Catégories des réglages");
    expect(list?.getAttribute("aria-orientation")).toBe("vertical");
    const panels = [...dialog.querySelectorAll<HTMLElement>("[role=tabpanel]")];
    expect(panels.map((p) => p.hidden)).toEqual([false, ...Array(9).fill(true)]);
    expect(panels[1]?.getAttribute("aria-labelledby")).toBe(tabs[1]?.id);
    expect(tabs[1]?.getAttribute("aria-controls")).toBe(panels[1]?.id);
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, ...Array(9).fill(-1)]);
  });

  it("montre chaque catégorie avec son icône, et le titre « Intelligence » devant les quatre dernières", () => {
    const { dialog } = open();
    const list = dialog.querySelector("[role=tablist]") as HTMLElement;
    for (const tab of list.querySelectorAll("[role=tab]")) {
      expect(tab.firstElementChild?.tagName.toLowerCase()).toBe("svg");
      expect(tab.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    }
    const titles = [...list.querySelectorAll(".settings-section-title")];
    expect(titles.map((title) => title.textContent)).toEqual(["Intelligence"]);
    expect(titles[0]?.getAttribute("role")).toBe("presentation");
    expect(titles[0]?.nextElementSibling?.textContent).toBe("Claude");
    expect(titles[0]?.previousElementSibling?.textContent).toBe("Journal technique");
  });

  it("donne à chaque page le nom de sa catégorie en titre, et masque l'intertitre qui le répète", () => {
    const { dialog } = open();
    const panels = [...dialog.querySelectorAll<HTMLElement>("[role=tabpanel]")];
    expect(panels.map((p) => p.querySelector("h3")?.textContent)).toEqual(NAMES);
    const legends = [...dialog.querySelectorAll<HTMLElement>("#settings-panel-0 legend")];
    expect(legends.map((l) => [l.textContent, l.hidden])).toEqual([["Affichage", true]]);
    expect(getComputedStyle(legends[0] as HTMLElement).display).toBe("none");
  });

  it("donne leurs classes à la colonne, aux pages et aux boutons", () => {
    const { dialog } = open();
    expect(dialog.querySelector("[role=tablist]")?.className).toBe("settings-categories");
    expect(dialog.querySelectorAll(".settings-panels > section")).toHaveLength(10);
    const panels = dialog.querySelectorAll("[role=tabpanel]");
    expect([...panels].map((p) => p.className)).toEqual(Array(10).fill("settings-panel"));
    const types = [...dialog.querySelectorAll<HTMLButtonElement>("[role=tab]")].map((t) => t.type);
    expect(types).toEqual(Array(10).fill("button"));
  });

  it("ne prend pas le focus à l'ouverture ni au clic sur une catégorie", () => {
    const { dialog } = open(DEFAULT_SETTINGS, memoryStorage({ "malorean.settings-tab": "Claude" }));
    const tabs = [...dialog.querySelectorAll<HTMLElement>("[role=tab]")];
    expect(tabs[6]?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).not.toBe(tabs[6]);
    tabs[1]?.click();
    expect(document.activeElement).not.toBe(tabs[1]);
  });

  it("garde le défilement d'une flèche pour la catégorie, et ne retient pas les autres touches", () => {
    const { dialog } = open();
    const first = dialog.querySelector<HTMLElement>("[role=tab]");
    const arrow = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    first?.dispatchEvent(arrow);
    expect(arrow.defaultPrevented).toBe(true);
  });

  it("met dans la première catégorie une partie sans titre", () => {
    const dialog = document.createElement("dialog");
    document.body.replaceChildren(dialog);
    openSettings(
      dialog,
      DEFAULT_SETTINGS,
      () => {},
      [document.createElement("fieldset")],
      memoryStorage(),
    );
    const first = dialog.querySelector("[role=tabpanel]");
    expect(first?.querySelectorAll("fieldset")).toHaveLength(2);
  });

  it("change de page au clic sur une catégorie, et se souvient de la dernière catégorie ouverte", () => {
    const storage = memoryStorage();
    const first = open(DEFAULT_SETTINGS, storage);
    first.dialog.querySelectorAll<HTMLElement>("[role=tab]")[8]?.click();
    const shown = [...first.dialog.querySelectorAll<HTMLElement>("[role=tabpanel]")].map(
      (p) => !p.hidden,
    );
    expect(shown).toEqual([false, false, false, false, false, false, false, false, true, false]);
    const second = open(DEFAULT_SETTINGS, storage);
    const selected = second.dialog.querySelector("[role=tab][aria-selected=true]");
    expect(selected?.textContent).toBe("Index");
  });

  it("change de catégorie avec les flèches haut et bas, Début et Fin, en gardant le focus sur la catégorie", () => {
    const { dialog } = open();
    const tabs = [...dialog.querySelectorAll<HTMLElement>("[role=tab]")];
    const press = (tab: HTMLElement | undefined, key: string) =>
      tab?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    press(tabs[0], "ArrowDown");
    expect(tabs[1]?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[1]);
    press(tabs[1], "End");
    expect(tabs[9]?.getAttribute("aria-selected")).toBe("true");
    press(tabs[9], "ArrowDown");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    press(tabs[0], "ArrowUp");
    expect(tabs[9]?.getAttribute("aria-selected")).toBe("true");
    press(tabs[9], "Home");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    for (const key of ["a", "ArrowRight", "ArrowLeft"]) {
      const other = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      tabs[0]?.dispatchEvent(other);
      expect(other.defaultPrevented).toBe(false);
    }
  });

  it("place les parties de plus dans leur onglet", () => {
    const dialog = document.createElement("dialog");
    document.body.replaceChildren(dialog);
    const part = (name: string) => {
      const fieldset = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = name;
      fieldset.append(legend);
      return fieldset;
    };
    const extra = [
      ...["Modèles", "Journal", "Index", "Recherche par le sens"],
      ...["Saisie vocale", "Favoris", "Brancher une IA"],
    ].map(part);
    openSettings(dialog, DEFAULT_SETTINGS, () => {}, extra, memoryStorage());
    const panels = [...dialog.querySelectorAll("[role=tabpanel]")].map((p) =>
      [...p.querySelectorAll("legend")].map((l) => l.textContent),
    );
    expect(panels).toEqual([
      ["Affichage"],
      ["Écriture", "Modèles", "Journal"],
      ["Favoris"],
      [],
      ["Saisie vocale"],
      [],
      ["Claude"],
      ["Codex"],
      ["Index", "Recherche par le sens"],
      ["Brancher une IA"],
    ]);
  });

  it("au premier lancement, la liste des modifications après le web montre « Oui, il demande mon accord »", () => {
    const { dialog } = open();
    const select = dialog.querySelector<HTMLSelectElement>("select[name=claudeChangesAfterWeb]");
    expect(select?.value).toBe("ask");
    expect(select?.selectedOptions[0]?.textContent).toBe("Oui, il demande mon accord");
  });

  it("n'applique rien pour un choix hors de la liste", () => {
    const { dialog, changes } = open();
    const select = dialog.querySelector<HTMLSelectElement>("select[name=claudeChangesAfterWeb]");
    if (!select) throw new Error("liste introuvable");
    select.add(new Option("Inconnue", "comic"));
    select.value = "comic";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(changes).toEqual([]);
  });

  it("montre chaque réglage avec son nom, sa valeur et son aide", () => {
    const { dialog, input } = open({ ...DEFAULT_SETTINGS, charactersPerPage: 2000 });
    expect(input.value).toBe("2000");
    expect(input.labels?.[0]?.textContent).toBe("Caractères par page");
    expect(input.inputMode).toBe("numeric");
    const help = dialog.querySelector(`#${input.getAttribute("aria-describedby")?.split(" ")[0]}`);
    expect(help?.textContent).toContain("1 500");
  });

  it("applique un nombre valable dès qu'il est tapé", () => {
    const { input, changes, dialog } = open();
    type(input, "1000");
    type(input, "1200");
    expect(changes.map((s) => s.charactersPerPage)).toEqual([1000, 1200]);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(error(dialog)?.hidden).toBe(true);
  });

  it("signale un nombre refusé sans rien appliquer, puis remet la dernière valeur valable", () => {
    const { input, changes, dialog } = open();
    type(input, "1000");
    type(input, "12");
    expect(changes).toHaveLength(1);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(error(dialog)?.hidden).toBe(false);
    expect(error(dialog)?.textContent).toBe("Un nombre entier entre 100 et 100\u202f000.");
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(input.value).toBe("1000");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(error(dialog)?.hidden).toBe(true);
  });

  it("garde un nombre valable tel quel en quittant le champ", () => {
    const { input } = open();
    type(input, "2 000");
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(input.value).toBe("2 000");
  });

  it("se ferme par sa croix", () => {
    const { dialog } = open();
    dialog.querySelector<HTMLButtonElement>("button.settings-close")?.click();
    expect(dialog.open).toBe(false);
  });

  it("repart des réglages donnés à chaque ouverture", () => {
    const { dialog } = open();
    dialog.close();
    openSettings(
      dialog,
      { ...DEFAULT_SETTINGS, charactersPerPage: 3000 },
      () => {},
      [],
      memoryStorage(),
    );
    expect(dialog.querySelector<HTMLInputElement>("input[name=charactersPerPage]")?.value).toBe(
      "3000",
    );
  });

  describe("taille fixe", () => {
    const part = (name: string, height: string) => {
      const fieldset = document.createElement("fieldset");
      fieldset.innerHTML = `<legend>${name}</legend><div style="height:${height}"></div>`;
      return fieldset;
    };
    const boxes = (dialog: HTMLElement) =>
      [...dialog.querySelectorAll<HTMLElement>("h2, [role=tablist], .settings-close")]
        .concat(dialog)
        .map((e) => e.getBoundingClientRect().toJSON());

    function openTall(): HTMLDialogElement {
      const dialog = document.createElement("dialog");
      dialog.className = "settings";
      document.body.replaceChildren(dialog);
      const extra = [part("Index", "6rem"), part("Brancher une IA", "90rem")];
      openSettings(dialog, DEFAULT_SETTINGS, () => {}, extra, memoryStorage());
      return dialog;
    }
    const tab = (dialog: HTMLElement, index: number) =>
      dialog.querySelectorAll<HTMLButtonElement>("[role=tab]")[index]?.click();

    beforeAll(() => page.viewport(1280, 1000));

    it("garde la même boîte (fenêtre, titre, colonne, croix) sur toutes les catégories", () => {
      const dialog = openTall();
      tab(dialog, 0);
      const first = boxes(dialog);
      for (let index = 1; index < 10; index++) {
        tab(dialog, index);
        expect(boxes(dialog)).toEqual(first);
      }
      const window = dialog.getBoundingClientRect();
      expect(window.height).toBe(864); // min(54rem, 100vh - 2rem) : 54 rem pour 1000 de haut
      expect(window.width).toBe(896); // min(56rem, 94vw) : 56 rem pour 1280 de large
    });

    it("fait défiler dans la page une catégorie plus haute que la fenêtre", () => {
      const dialog = openTall();
      tab(dialog, 9);
      const panel = dialog.querySelector<HTMLElement>(".settings-panel:not([hidden])");
      if (!panel) throw new Error("panneau introuvable");
      expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
      expect(getComputedStyle(panel).overflowY).toBe("auto");
      expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight);
    });

    it("se réduit avec la fenêtre de l'application, sans sortir de l'écran", async () => {
      await page.viewport(1280, 400);
      const dialog = openTall();
      const window = dialog.getBoundingClientRect();
      const close = dialog.querySelector(".settings-close")?.getBoundingClientRect();
      expect(window.height).toBe(400 - 38);
      expect(window.top).toBeGreaterThanOrEqual(0);
      expect(close?.bottom).toBeLessThanOrEqual(window.bottom);
      await page.viewport(1280, 1000);
    });
  });
});

describe("focus à l'ouverture des réglages", () => {
  function openOnClaude() {
    const dialog = document.createElement("dialog");
    dialog.className = "settings";
    document.body.replaceChildren(dialog);
    const storage = memoryStorage({ "malorean.settings-tab": "Claude" });
    openSettings(dialog, DEFAULT_SETTINGS, () => {}, [], storage);
    const tabs = [...dialog.querySelectorAll<HTMLElement>("[role=tab]")];
    return { dialog, tabs, active: tabs[6] as HTMLElement };
  }

  it("ne met aucun cadre sur une catégorie qui n'est pas la catégorie ouverte", () => {
    const { dialog, tabs } = openOnClaude();
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual([
      ...Array(6).fill("false"),
      "true",
      "false",
      "false",
      "false",
    ]);
    expect(tabs.some((tab) => tab === document.activeElement)).toBe(false);
    expect(document.activeElement).toBe(dialog);
    expect(tabs.map((tab) => tab.matches(":focus-visible"))).toEqual(tabs.map(() => false));
    expect(getComputedStyle(dialog).outlineStyle).toBe("none");
  });

  it("mène le premier Tab à la catégorie ouverte, puis dans le contenu", async () => {
    const { dialog, active } = openOnClaude();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(active);
    expect(active.matches(":focus-visible")).toBe(true);
    await userEvent.keyboard("{Tab}");
    expect(
      dialog.querySelector(".settings-panel:not([hidden])")?.contains(document.activeElement),
    ).toBe(true);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(active);
  });

  it("change de catégorie aux flèches depuis la catégorie ouverte, et Échap ferme la fenêtre", async () => {
    const { dialog, tabs } = openOnClaude();
    await userEvent.keyboard("{Tab}{ArrowDown}");
    expect(document.activeElement).toBe(tabs[7]);
    expect(tabs[7]?.getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(dialog.open).toBe(false);
  });

  it("garde la croix atteignable : dans l'ordre de Tab, elle prend le focus et ferme", async () => {
    // WebKit ne met pas les boutons dans l'ordre de Tab par défaut (réglage de Safari) : on vérifie
    // donc que rien ne l'en sort (tabIndex négatif, désactivé) et qu'elle prend le focus et ferme.
    const { dialog } = openOnClaude();
    const close = dialog.querySelector<HTMLButtonElement>("button.settings-close");
    expect([close?.tabIndex, close?.disabled]).toEqual([0, false]);
    close?.focus();
    expect(document.activeElement).toBe(close);
    await userEvent.keyboard("{Enter}");
    expect(dialog.open).toBe(false);
  });
});

describe("catégorie montrée : chaque partie de la catégorie l'apprend", () => {
  /** Une partie « Serveurs MCP » (dans la catégorie « Claude ») qui compte les fois où sa catégorie est montrée. */
  function openWithPart(storage = memoryStorage()) {
    const dialog = document.createElement("dialog");
    document.body.replaceChildren(dialog);
    const part = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = "Serveurs MCP";
    part.append(legend);
    let shown = 0;
    part.addEventListener(CATEGORY_SHOWN, () => (shown += 1));
    openSettings(dialog, DEFAULT_SETTINGS, () => undefined, [part], storage);
    const tab = (name: string) =>
      [...dialog.querySelectorAll<HTMLElement>("[role=tab]")].find(
        (each) => each.textContent === name,
      ) as HTMLElement;
    return { dialog, tab, shown: () => shown };
  }

  it("ne dit rien à une partie dont la catégorie n'est pas montrée, puis le lui dit quand elle l'est", () => {
    const { tab, shown } = openWithPart();
    expect(shown()).toBe(0);
    tab("Claude").click();
    expect(shown()).toBe(1);
    tab("Index").click();
    expect(shown()).toBe(1);
    tab("Claude").click();
    expect(shown()).toBe(2);
  });

  it("le dit dès l'ouverture quand la dernière catégorie ouverte est celle de la partie", () => {
    const { shown } = openWithPart(memoryStorage({ "malorean.settings-tab": "Claude" }));
    expect(shown()).toBe(1);
  });
});
