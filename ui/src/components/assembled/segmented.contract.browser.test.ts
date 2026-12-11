// Contrat des boutons segmentés (fiche 0164, `doc/developpement/design-system.md` § 4.2) : un groupe nommé, une seule
// entrée de Tab (le choix en vigueur), les flèches choisissent, l'état est lu par les lecteurs d'écran, le focus clavier
// se voit, le groupe grisé ne se choisit pas ; un écran redessiné garde le focus sur le groupe.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { origin, tabbable } from "../../../test-support/contract";
import { keepSegmentedFocus, segmented } from "./segmented";

function mount(current: "a" | "b" | "c" = "b", disabled = false) {
  const chosen: string[] = [];
  const group = segmented({
    name: "essai",
    label: "Choix d'essai",
    choices: [
      { value: "a", content: "Premier" },
      { value: "b", content: ["Deuxième", " ", "détail"], label: "Le deuxième", help: "Aide" },
      { value: "c", content: "Troisième", className: "third" },
    ],
    current,
    choose: (value) => chosen.push(value),
    disabled,
  });
  document.body.append(group.element);
  const radios = [...group.element.querySelectorAll<HTMLInputElement>("input[type=radio]")];
  return { group, chosen, radios };
}

afterEach(() => document.body.replaceChildren());

describe("contrat des boutons segmentés", () => {
  it("un groupe radio nommé ; chaque choix nommé par son texte ou son nom, l'état lu", () => {
    const { group, radios } = mount();
    expect(group.element.getAttribute("role")).toBe("radiogroup");
    expect(group.element.getAttribute("aria-label")).toBe("Choix d'essai");
    expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
    expect(radios[1]?.getAttribute("aria-label")).toBe("Le deuxième");
    expect(radios[1]?.title).toBe("Aide");
    expect(radios[0]?.closest("label")?.textContent).toBe("Premier");
    expect(radios[2]?.closest("label")?.classList.contains("third")).toBe(true);
    expect(new Set(radios.map((radio) => radio.name)).size).toBe(1);
  });

  it("deux groupes de même nom restent indépendants", () => {
    const first = mount("a");
    const second = mount("c");
    expect(first.radios[0]?.name).not.toBe(second.radios[0]?.name);
    second.radios[1]?.click();
    expect(first.radios[0]?.checked).toBe(true);
  });

  it("une seule entrée de Tab, sur le choix en vigueur ; les flèches choisissent", async () => {
    origin();
    const { group, chosen, radios } = mount();
    expect(tabbable(group.element)).toEqual([radios[1]]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(radios[1]);
    await userEvent.keyboard("{ArrowRight}");
    expect(chosen).toEqual(["c"]);
    expect(document.activeElement).toBe(radios[2]);
    expect(tabbable(group.element)).toEqual([radios[2]]);
    await userEvent.keyboard("{ArrowLeft}");
    expect(chosen).toEqual(["c", "b"]);
  });

  it("le focus clavier se voit : l'anneau commun autour du choix", async () => {
    origin();
    const { radios } = mount();
    await userEvent.keyboard("{Tab}");
    const face = radios[1]?.nextElementSibling as HTMLElement;
    expect(getComputedStyle(face).outlineStyle).toBe("solid");
  });

  it("un clic choisit ; `set` change le choix montré sans rien demander", () => {
    const { group, chosen, radios } = mount();
    radios[0]?.click();
    expect(chosen).toEqual(["a"]);
    group.set("c");
    expect(radios.map((radio) => radio.checked)).toEqual([false, false, true]);
    expect(tabbable(group.element)).toEqual([radios[2]]);
    expect(chosen).toEqual(["a"]);
  });

  it("grisé : aucun choix possible, hors de l'ordre de Tab", () => {
    const { group, chosen, radios } = mount("b", true);
    expect(group.element.getAttribute("aria-disabled")).toBe("true");
    radios[0]?.click();
    expect(chosen).toEqual([]);
    expect(tabbable(group.element)).toEqual([]);
  });

  it("un écran redessiné garde le focus sur le choix en vigueur du même groupe", async () => {
    const root = document.createElement("div");
    document.body.append(root);
    const build = (current: "a" | "b") =>
      segmented({
        name: "garde",
        label: "Garde",
        choices: [
          { value: "a", content: "A" },
          { value: "b", content: "B" },
        ],
        current,
        choose: () => {},
      }).element;
    root.append(build("a"));
    root.querySelector<HTMLInputElement>("input:checked")?.focus();
    keepSegmentedFocus(root, () => root.replaceChildren(build("b")));
    const focused = document.activeElement as HTMLInputElement;
    expect(root.contains(focused)).toBe(true);
    expect(focused.checked).toBe(true);
    expect(focused.closest("label")?.textContent).toBe("B");
    keepSegmentedFocus(root, () => root.replaceChildren(build("a")));
    document.body.focus();
    (document.activeElement as HTMLElement).blur();
    keepSegmentedFocus(root, () => root.replaceChildren(build("b")));
    expect(document.activeElement).toBe(document.body);
  });
});
