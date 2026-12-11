// La fenêtre d'un IN ou d'un OUT (spécification `doc/specs/in-out.md` § 9.2) : ajout et modification, titre obligatoire,
// mois sans mois futur, lien vers une note, « Supprimer » en modification ; Rust garde le reste des règles.
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { tabbable } from "../../test-support/contract";
import { settle } from "../../test-support/app-fixture";
import { inOrOut } from "../../test-support/in-out-fixture";
import type { InOrOutDraftItem, InOrOutItem } from "../bridge";
import { openInOrOutWindow } from "./in-out-window";
import "../theme.css";
import "../style.css";

interface Options {
  entry?: InOrOutItem | null;
  kept?: boolean;
  chosen?: string | null;
}

function open(options: Options = {}) {
  const saved: InOrOutDraftItem[] = [];
  const log: string[] = [];
  const window = openInOrOutWindow(
    {
      kind: "out",
      entry: options.entry ?? null,
      ...{ currentYear: 2026, currentMonth: 3, weights: { small: 1, medium: 3, large: 10 } },
    },
    {
      save: async (draft) => (saved.push(draft), options.kept ?? true),
      remove: () => log.push("supprimer"),
      chooseNote: async () => options.chosen ?? null,
      closed: () => log.push("fermée"),
    },
  );
  const panel = window.panel;
  const button = (name: string) =>
    [...panel.querySelectorAll("button")].find((b) =>
      b.textContent?.trim().startsWith(name),
    ) as HTMLButtonElement;
  const choice = (name: string) =>
    [...panel.querySelectorAll(".segmented-option")]
      .find((label) => label.textContent?.trim().startsWith(name))
      ?.querySelector("input") as HTMLInputElement;
  const title = panel.querySelector<HTMLInputElement>("#in-out-title") as HTMLInputElement;
  const selects = [...panel.querySelectorAll<HTMLSelectElement>(".in-out-month-pair select")];
  return {
    window,
    panel,
    saved,
    log,
    button,
    choice,
    title,
    months: selects[0],
    years: selects[1],
  };
}

afterEach(() => document.body.replaceChildren());

describe("la fenêtre d'un IN ou d'un OUT", () => {
  it("s'ouvre en ajout, du côté choisi, le focus sur le titre, au mois courant", () => {
    const w = open();
    expect(w.panel.querySelector(".action-window-title")?.textContent).toBe("Ajouter un OUT");
    expect(document.activeElement).toBe(w.title);
    expect(w.choice("OUT").checked).toBe(true);
    expect(w.choice("SMALL").checked).toBe(true);
    expect(w.months?.value).toBe("3");
    expect(w.years?.value).toBe("2026");
    expect([...(w.months?.options ?? [])].map((o) => o.value)).toEqual(["1", "2", "3"]);
    expect(w.button("Supprimer")).toBeUndefined();
    expect(w.title.placeholder).not.toBe("");
  });

  it("IN ou OUT et taille : une seule entrée de Tab chacun, les flèches choisissent", async () => {
    const w = open();
    const groups = [...w.panel.querySelectorAll<HTMLElement>("[role=radiogroup]")];
    expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual([
      "IN ou OUT",
      "Taille",
    ]);
    for (const group of groups) expect(tabbable(group)).toHaveLength(1);
    w.choice("OUT").focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(w.choice("IN").checked).toBe(true);
    expect(w.panel.querySelector(".action-window-title")?.textContent).toBe("Ajouter un IN");
    expect(document.activeElement).toBe(w.choice("IN"));
  });

  it("un titre vide est signalé et rien n'est écrit", async () => {
    const w = open();
    w.button("Ajouter").click();
    await settle();
    expect(w.saved).toEqual([]);
    expect(w.title.getAttribute("aria-invalid")).toBe("true");
    expect((w.panel.querySelector("#in-out-title-error") as HTMLElement).hidden).toBe(false);
    w.title.value = "Panne";
    w.title.dispatchEvent(new Event("input"));
    expect(w.title.getAttribute("aria-invalid")).toBe("false");
  });

  it("écrit ce qui est choisi ; la fenêtre se ferme si Rust l'a gardé", async () => {
    const w = open({ chosen: "Serveur" });
    w.choice("IN").click();
    expect(w.panel.querySelector(".action-window-title")?.textContent).toBe("Ajouter un IN");
    w.choice("LARGE").click();
    w.title.value = "Signé";
    (w.years as HTMLSelectElement).value = "2025";
    w.years?.dispatchEvent(new Event("change"));
    expect(w.months?.options).toHaveLength(12);
    (w.months as HTMLSelectElement).value = "11";
    w.button("Choisir une note").click();
    await settle();
    expect(w.panel.querySelector(".in-out-link-title")?.textContent).toBe("[[Serveur]]");
    (w.panel.querySelector("#in-out-text") as HTMLTextAreaElement).value = "Contrat";
    w.button("Ajouter").click();
    await settle();
    expect(w.saved).toEqual([
      {
        title: "Signé",
        kind: "in",
        size: "large",
        text: "Contrat",
        link: "Serveur",
        month: 11,
        year: 2025,
      },
    ]);
    expect(w.window.isOpen()).toBe(false);
    expect(w.log).toEqual(["fermée"]);
  });

  it("revenir à l'année en cours ramène un mois futur au mois courant", () => {
    const w = open();
    (w.years as HTMLSelectElement).value = "2025";
    w.years?.dispatchEvent(new Event("change"));
    (w.months as HTMLSelectElement).value = "10";
    (w.years as HTMLSelectElement).value = "2026";
    w.years?.dispatchEvent(new Event("change"));
    expect(w.months?.value).toBe("3");
  });

  it("refusé par Rust, la fenêtre reste ouverte ; ⌘ Entrée enregistre aussi", async () => {
    const w = open({ kept: false });
    w.title.value = "Panne";
    w.title.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", metaKey: true, bubbles: true }),
    );
    await settle();
    expect(w.saved).toHaveLength(1);
    expect(w.window.isOpen()).toBe(true);
  });

  it("annuler un choix de note ne change rien ; la croix retire le lien", async () => {
    const w = open({ entry: inOrOut({ link: "Serveur" }) });
    (w.panel.querySelector(".in-out-link-box button") as HTMLButtonElement).click();
    expect(w.panel.querySelector(".in-out-link-none")?.textContent).toBe("Aucune note");
    w.button("Choisir une note").click();
    await settle();
    expect(w.panel.querySelector(".in-out-link-none")).not.toBeNull();
  });

  it("en modification : les valeurs de l'IN ou de l'OUT, « Enregistrer », et « Supprimer » qui ferme", async () => {
    const entry = inOrOut({
      title: "Panne",
      kind: "out",
      size: "medium",
      month: 1,
      year: 1890,
      text: "Deux jours",
    });
    const w = open({ entry });
    expect(w.panel.querySelector(".action-window-title")?.textContent).toBe("Modifier un OUT");
    expect(w.title.value).toBe("Panne");
    expect(w.choice("MEDIUM").checked).toBe(true);
    expect(w.years?.value).toBe("1890");
    expect(w.months?.value).toBe("1");
    w.button("Enregistrer").click();
    await settle();
    expect(w.saved[0]?.text).toBe("Deux jours");
    const again = open({ entry, kept: false });
    again.button("Supprimer").click();
    expect(again.log).toEqual(["fermée", "supprimer"]);
  });

  it("« Annuler » ferme sans rien écrire", () => {
    const w = open();
    w.button("Annuler").click();
    expect(w.window.isOpen()).toBe(false);
    expect(w.saved).toEqual([]);
  });

  it("rien n'est coupé aux trois tailles de fenêtre", async () => {
    for (const [width, height] of [
      [900, 600],
      [1100, 700],
      [1500, 900],
    ] as const) {
      await page.viewport(width, height);
      const w = open({
        entry: inOrOut({ link: "Une note au titre assez long pour tenir sur la ligne" }),
      });
      for (const field of w.panel.querySelectorAll<HTMLElement>(".in-out-field")) {
        expect(field.scrollWidth, `${width}×${height}`).toBeLessThanOrEqual(field.clientWidth + 1);
      }
      w.window.close();
    }
  });
});
