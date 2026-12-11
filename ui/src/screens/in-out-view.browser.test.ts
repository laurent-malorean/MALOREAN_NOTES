// L'écran de l'IN/OUT (spécification `doc/specs/in-out.md` § 9.1) : bande, chiffres, graphiques, liste groupée par mois,
// filtre, fichiers illisibles et état vide ; chaque geste rend la main à l'application.
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { tabbable } from "../../test-support/contract";
import { inOrOut, inOutOf, month, tally } from "../../test-support/in-out-fixture";
import type { InOutItem } from "../bridge";
import { CURRENT_YEAR, type ListFilter, type PeriodChoice } from "../state/in-out";
import { renderInOut } from "./in-out-view";
import "../theme.css";
import "../style.css";

function mount(
  item: InOutItem = inOutOf(),
  period: PeriodChoice = CURRENT_YEAR,
  filter: ListFilter = "all",
) {
  const log: string[] = [];
  const root = document.createElement("section");
  root.className = "in-out-screen";
  const editor = document.createElement("div");
  editor.className = "editor";
  editor.style.position = "relative";
  editor.style.height = "600px";
  editor.append(root);
  document.body.replaceChildren(editor);
  renderInOut(
    root,
    { item, period, filter },
    {
      choosePeriod: (choice) => log.push(`période ${JSON.stringify(choice)}`),
      chooseFilter: (chosen) => log.push(`filtre ${chosen}`),
      add: (kind) => log.push(`ajouter ${kind}`),
      edit: (entry) => log.push(`modifier ${entry.title}`),
      openFile: (path) => log.push(`ouvrir ${path}`),
    },
  );
  const button = (name: string) =>
    [...root.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === name,
    ) as HTMLButtonElement;
  const choice = (name: string) =>
    [...root.querySelectorAll(".segmented-option")]
      .find((label) => label.textContent?.trim() === name)
      ?.querySelector("input") as HTMLInputElement;
  return { root, log, button, choice };
}

describe("l'écran de l'IN/OUT", () => {
  it("montre la bande, la période en clair, les chiffres de la période et les deux graphiques", () => {
    const { root } = mount();
    expect(root.querySelector(".in-out-title")?.textContent).toBe("IN/OUT");
    expect(root.querySelector(".in-out-range")?.textContent).toBe("Janvier à décembre 2026");
    const tiles = [...root.querySelectorAll(".in-out-tile-value")].map((one) => one.textContent);
    expect(tiles).toEqual(["1", "3"]);
    expect(root.querySelector(".in-out-balance")?.textContent).toContain("25 % IN");
    expect(root.querySelector(".in-out-balance")?.textContent).toContain("75 % OUT");
    const shares = [...root.querySelectorAll<HTMLElement>(".in-out-bar .in-out-share")].map(
      (one) => one.style.width,
    );
    expect(shares).toEqual(["25%", "75%"]);
    expect(root.querySelectorAll(".in-out-chart svg")).toHaveLength(2);
  });

  it("la liste va du mois le plus récent au plus ancien, sans mois vide, avec les chiffres de chaque mois", () => {
    const { root } = mount();
    const names = [...root.querySelectorAll(".in-out-month-name")].map((one) => one.textContent);
    expect(names).toEqual(["Mars 2026", "Janvier 2026"]);
    const rows = [...root.querySelectorAll(".in-out-row")];
    expect(rows.map((row) => row.querySelector(".in-out-row-title")?.textContent)).toEqual([
      "Signé",
      "Panne",
    ]);
    expect(rows[1]?.querySelector(".in-out-size")?.textContent).toBe("MEDIUM");
    expect(rows[1]?.querySelector(".in-out-points")?.textContent).toBe("3 pts");
    expect(rows[1]?.querySelector(".in-out-link")?.getAttribute("aria-label")).toBe(
      "A un lien vers une note",
    );
    expect(rows[0]?.querySelector(".in-out-link")?.getAttribute("aria-label")).toBeNull();
  });

  it("chaque geste rend la main : période, filtre, ajout, modification", () => {
    const { root, log, button, choice } = mount();
    choice("Année").click();
    choice("3 mois").click();
    choice("12 mois").click();
    choice("OUT").click();
    button("+ IN").click();
    button("+ OUT").click();
    (root.querySelector(".in-out-row") as HTMLButtonElement).click();
    const years = root.querySelector<HTMLSelectElement>(".in-out-years") as HTMLSelectElement;
    years.value = "2025";
    years.dispatchEvent(new Event("change"));
    years.value = "2026";
    years.dispatchEvent(new Event("change"));
    expect(log).toEqual([
      'période {"kind":"rolling","months":3}',
      'période {"kind":"rolling","months":12}',
      "filtre out",
      "ajouter in",
      "ajouter out",
      "modifier Signé",
      'période {"kind":"year","year":2025}',
      'période {"kind":"year","year":null}',
    ]);
  });

  it("le choix en vigueur est marqué, et l'année choisie montrée", () => {
    const { root, choice } = mount(inOutOf(), { kind: "year", year: 2025 }, "in");
    expect(choice("Année").checked).toBe(true);
    expect(choice("6 mois").checked).toBe(false);
    expect(root.querySelector<HTMLSelectElement>(".in-out-years")?.value).toBe("2025");
    expect(choice("IN").checked).toBe(true);
    expect(choice("Tous").checked).toBe(false);
    expect(root.querySelectorAll(".in-out-row")).toHaveLength(1);
  });

  it("période et filtre : une seule entrée de Tab chacun, les flèches choisissent, le focus reste après le redessin", async () => {
    const { root, log } = mount();
    const period = root.querySelector<HTMLElement>(".in-out-period") as HTMLElement;
    const filter = root.querySelector<HTMLElement>(".in-out-filter") as HTMLElement;
    expect(period.getAttribute("role")).toBe("radiogroup");
    expect(period.getAttribute("aria-label")).toBe("Période");
    expect(tabbable(period).map((one) => one.closest("label")?.textContent)).toEqual(["Année"]);
    expect(tabbable(filter).map((one) => one.closest("label")?.textContent)).toEqual(["Tous"]);
    (tabbable(period)[0] as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(log).toEqual(['période {"kind":"rolling","months":3}']);
    renderInOut(
      root,
      { item: inOutOf(), period: { kind: "rolling", months: 3 }, filter: "all" },
      {
        choosePeriod: () => {},
        chooseFilter: () => {},
        add: () => {},
        edit: () => {},
        openFile: () => {},
      },
    );
    const focused = document.activeElement as HTMLInputElement;
    expect(root.contains(focused)).toBe(true);
    expect(focused.closest("label")?.textContent).toBe("3 mois");
  });

  it("en mois glissants, la période va du premier au dernier mois", () => {
    const { root, choice } = mount(
      inOutOf({
        months: [month(11, tally(1, 0), false, 2025), month(12, null, false, 2025), month(1, null)],
      }),
      { kind: "rolling", months: 3 },
    );
    expect(root.querySelector(".in-out-range")?.textContent).toMatch(
      /^novembre 2025 à janvier 2026 /,
    );
    expect(choice("3 mois").checked).toBe(true);
    expect(choice("Année").checked).toBe(false);
  });

  it("les fichiers illisibles sont comptés et s'ouvrent comme une note", () => {
    const { root, log } = mount(
      inOutOf({
        unreadable: [
          { path: "IN-OUT/a.md", reason: "size" },
          { path: "IN-OUT/b.md", reason: "inconnue" },
        ],
      }),
    );
    const box = root.querySelector(".in-out-unreadable") as HTMLElement;
    expect(box.querySelector(".unreadable-files-title")?.textContent).toMatch(
      /^2 fichiers illisibles, /,
    );
    const files = [...box.querySelectorAll<HTMLButtonElement>("button")];
    expect(files[0]?.textContent).toContain("IN-OUT/a.md");
    expect(files[1]?.textContent).toContain("inconnue");
    files[0]?.click();
    expect(log).toEqual(["ouvrir IN-OUT/a.md"]);
  });

  it("sans IN ni OUT : l'état vide et ses deux boutons, avec les fichiers illisibles au-dessus", () => {
    const empty = inOutOf({
      total: tally(0, 0),
      months: [month(1, null)],
      entries: [],
      unreadable: [{ path: "IN-OUT/a.md", reason: "future" }],
    });
    const { root, log } = mount(empty);
    expect(root.querySelector(".in-out-figures")).toBeNull();
    const state = root.querySelector(".in-out-empty") as HTMLElement;
    expect(state.firstElementChild?.classList.contains("in-out-unreadable")).toBe(true);
    state.querySelector<HTMLButtonElement>(".in-out-add.out")?.click();
    expect(log).toEqual(["ajouter out"]);
    const bare = mount(inOutOf({ total: tally(0, 0), months: [], entries: [] }));
    expect(bare.root.querySelector(".in-out-unreadable")).toBeNull();
    expect(bare.root.querySelector(".in-out-range")?.textContent).toBe("Janvier à décembre 2026");
  });

  it("rien n'est coupé ni ne déborde aux trois tailles de fenêtre", async () => {
    for (const [width, height] of [
      [900, 600],
      [1100, 700],
      [1500, 900],
    ] as const) {
      await page.viewport(width, height);
      const { root } = mount(inOrOutMany());
      for (const element of root.querySelectorAll<HTMLElement>(
        ".in-out-band, .in-out-figures, .in-out-row",
      )) {
        expect(element.scrollWidth, `${width}×${height}`).toBeLessThanOrEqual(
          element.clientWidth + 1,
        );
      }
    }
  });
});

function inOrOutMany(): InOutItem {
  return inOutOf({
    entries: [
      inOrOut({ title: "Un titre assez long pour remplir la ligne de la liste sans la couper" }),
      inOrOut({ kind: "out", size: "large", points: 10, link: "Note" }),
    ],
  });
}
