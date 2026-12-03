// Parcours des cartes du canvas au clavier (fiche 0164, cas tranchés du 03/12 ; spécification canvas-comportement.md
// § 11 bis) : Tab entre une seule fois, sur la carte choisie ou la première ; les flèches vont à la carte la plus
// proche dans leur direction ; Entrée entre dans la carte, où Tab parcourt ses liens ; Échap revient à la carte.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  cardEl,
  click,
  mountAt100 as mount,
  sample,
  selected,
  view,
} from "../../test-support/canvas-fixture";
import { outOfTabOrder, tabbable } from "../../test-support/contract";
import "../theme.css";
import "../style.css";
import "./canvas.css";
import { closeContextMenu } from "../components/assembled/context-menu";

beforeEach(() => closeContextMenu());
afterEach(() => closeContextMenu());

const cardsReached = () =>
  tabbable(view()).filter((element) => element.classList.contains("canvas-card"));
const focusedCard = () => (document.activeElement as HTMLElement | null)?.dataset.id;

describe("canvas : parcours des cartes au clavier", () => {
  it("Tab entre une seule fois dans les cartes : sur la première, sans entrer dans le canvas lui-même", async () => {
    await mount();
    expect(cardsReached().map((card) => card.dataset.id)).toEqual(["g"]);
    expect(view().tabIndex).toBe(-1);
  });

  it("Tab entre sur la carte choisie", async () => {
    await mount();
    click(cardEl("u"));
    expect(cardsReached().map((card) => card.dataset.id)).toEqual(["u"]);
  });

  it("une carte atteinte au clavier devient la carte choisie", async () => {
    await mount();
    cardEl("g").focus();
    expect(selected()).toEqual(["g"]);
  });

  it("les flèches vont à la carte la plus proche dans leur direction", async () => {
    await mount();
    click(cardEl("t"));
    cardEl("t").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedCard()).toBe("u");
    expect(selected()).toEqual(["u"]);
    await userEvent.keyboard("{ArrowDown}");
    expect(focusedCard()).toBe("i");
    await userEvent.keyboard("{ArrowLeft}");
    expect(focusedCard()).toBe("n");
    await userEvent.keyboard("{ArrowUp}");
    expect(focusedCard()).toBe("t");
    expect(cardsReached().map((card) => card.dataset.id)).toEqual(["t"]);
  });

  it("une flèche sans carte dans sa direction ne bouge pas", async () => {
    await mount();
    click(cardEl("l"));
    cardEl("l").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedCard()).toBe("l");
  });

  it("les liens d'une carte restent hors de l'ordre de Tab tant qu'on n'y est pas entré", async () => {
    await mount();
    const note = cardEl("n").querySelector("a") as HTMLAnchorElement;
    const page = cardEl("l").querySelector("a") as HTMLAnchorElement;
    expect(outOfTabOrder(cardEl("n"))).toEqual([]);
    expect(outOfTabOrder(cardEl("l"))).toEqual([]);
    expect(tabbable(view())).not.toContain(note);
    expect(tabbable(view())).not.toContain(page);
  });

  it("Entrée entre dans la carte, où Tab parcourt ses liens ; Échap revient à la carte", async () => {
    await mount();
    click(cardEl("n"));
    cardEl("n").focus();
    await userEvent.keyboard("{Enter}");
    const link = cardEl("n").querySelector("a") as HTMLAnchorElement;
    expect(document.activeElement).toBe(link);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(link);
    await userEvent.keyboard("{Escape}");
    expect(focusedCard()).toBe("n");
    expect(selected()).toEqual(["n"]);
    expect(link.tabIndex).toBe(-1);
  });

  it("dans une carte texte, Tab va d'un lien à l'autre et revient au premier", async () => {
    const canvas = sample();
    const t = canvas.cards[1] as { text: string | null };
    t.text = "**Liens** : [[Un]] puis [[Deux]]";
    await mount(canvas);
    const links = () => [...cardEl("t").querySelectorAll("a")];
    await vi.waitFor(() => expect(links()).toHaveLength(2));
    click(cardEl("t"));
    cardEl("t").focus();
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(links()[0]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(links()[1]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(links()[0]);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(links()[1]);
    await userEvent.keyboard("{Escape}");
    expect(focusedCard()).toBe("t");
  });

  it("Entrée sur une carte sans lien ne change rien", async () => {
    await mount();
    click(cardEl("u"));
    cardEl("u").focus();
    await userEvent.keyboard("{Enter}");
    expect(focusedCard()).toBe("u");
  });

  it("un canvas vide reste atteint par Tab", async () => {
    await mount({ cards: [], arrows: [], extra: [] });
    expect(view().tabIndex).toBe(0);
  });

  // Vue de 1000 × 640 à 100 % : le coin haut gauche du canvas au centre (x 500, y 320). « u » dépasse à droite
  // (840 à 1040), « l » est hors de la vue (1300 à 1600), « n » touche le bas (540 à 640) sans dépasser.
  it("une carte atteinte par une flèche est amenée dans la vue par le plus petit déplacement, sans changer le zoom", async () => {
    const m = await mount();
    click(cardEl("t"));
    cardEl("t").focus();
    expect(m.view.viewport()).toEqual({ x: 500, y: 320, scale: 1 });
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedCard()).toBe("u");
    expect(m.view.viewport()).toEqual({ x: 500 - (1040 - 976), y: 320, scale: 1 });
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedCard()).toBe("l");
    expect(m.view.viewport()).toEqual({ x: 436 - (1536 - 976), y: 320, scale: 1 });
  });

  it("rien ne bouge si la carte atteinte est déjà visible, même au ras du bord", async () => {
    const m = await mount();
    click(cardEl("t"));
    cardEl("t").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(focusedCard()).toBe("n");
    expect(m.view.viewport()).toEqual({ x: 500, y: 320, scale: 1 });
  });

  it("Tab qui entre sur la carte choisie hors de la vue l'y amène", async () => {
    const m = await mount();
    click(cardEl("l"));
    const before = document.createElement("input");
    document.body.prepend(before);
    before.focus();
    await userEvent.tab();
    expect(focusedCard()).toBe("l");
    expect(m.view.viewport()).toEqual({ x: 500 - (1600 - 976), y: 320, scale: 1 });
  });

  it("une carte cliquée à la souris ne déplace pas la vue", async () => {
    const m = await mount();
    await userEvent.click(cardEl("u"));
    expect(m.view.viewport()).toEqual({ x: 500, y: 320, scale: 1 });
  });
});
