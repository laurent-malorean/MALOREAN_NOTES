import { beforeAll, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { eventItem } from "../../test-support/agenda-12-fixture";
import type { Choice } from "../state/agenda-12-date-pick";
import { createPeriodPicker } from "./agenda-12-period-picker";
import "../theme.css";
import "../style.css";
import "./agenda-12.css";

beforeAll(() => page.viewport(1000, 700));

// Fermer et placer la fenêtre du sélecteur de période, et ses deux mises en page : large (deux colonnes) et étroite.

type Event = ReturnType<typeof eventItem>;
const event = (over: Partial<Event> = {}): Event =>
  eventItem({ month: 9, day: 13, year: 2027, end: null, ...over });

function mount(first: Event = event(), hostStyle = "padding:40px;width:700px") {
  const choices: Choice[] = [];
  const state = { hold: null as Promise<void> | null };
  const picker = createPeriodPicker({
    currentYear: () => 2026,
    apply: async (choice) => {
      choices.push(choice);
      await state.hold;
    },
  });
  picker.show(first);
  const host = document.createElement("div");
  host.className = "agenda-band";
  host.style.cssText = hostStyle;
  host.append(picker.element);
  document.body.replaceChildren(host);
  return { picker, choices, host, state };
}

const popup = () => document.querySelector<HTMLElement>(".agenda-period-popup");
const trigger = () => document.querySelector(".agenda-period-trigger") as HTMLButtonElement;
const q = (selector: string) => document.querySelector(selector) as HTMLButtonElement;
const all = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];
const month = (n: number) => q(`[data-grid="months"][data-n="${String(n)}"]`);
const day = (n: number) => q(`[data-grid="days"][data-n="${String(n)}"]`);
const box = (e: Element) => e.getBoundingClientRect();
/** Un bouton par son texte ou son nom : dans la fenêtre si elle est ouverte (« Effacer la fin » est aussi le nom du « × » du champ). */
const named = (name: string) =>
  [...(popup() ?? document).querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => b.textContent === name || b.getAttribute("aria-label") === name,
  ) as HTMLButtonElement;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("sélecteur de période : fermer et placer", () => {
  it("un clic à côté ferme, un clic dedans non ; un défilement ailleurs ferme", () => {
    mount();
    trigger().click();
    popup()?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(popup()).not.toBeNull();
    popup()?.dispatchEvent(new Event("scroll"));
    expect(popup()).not.toBeNull();
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(popup()).toBeNull();
    trigger().click();
    document.dispatchEvent(new Event("scroll"));
    expect(popup()).toBeNull();
  });

  it("un deuxième clic sur le champ ferme la fenêtre", () => {
    mount();
    trigger().click();
    trigger().click();
    expect(popup()).toBeNull();
  });

  it("s'ouvre sous le champ, à son bord gauche, dans la fenêtre", () => {
    mount();
    trigger().click();
    const p = box(popup() as HTMLElement);
    expect(p.top).toBeGreaterThan(box(trigger()).bottom);
    expect(p.left).toBe(box(trigger()).left);
    expect(p.right).toBeLessThanOrEqual(window.innerWidth);
    expect(p.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(Math.round(p.width)).toBe(592);
  });

  it("s'ouvre au-dessus quand il n'y a pas la place dessous, et ne dépasse jamais de la fenêtre", () => {
    mount(event(), "padding:40px;width:700px;margin-top:420px");
    trigger().click();
    const p = box(popup() as HTMLElement);
    expect(p.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(p.top).toBeGreaterThanOrEqual(0);
  });

  it("large : deux colonnes, année et mois à gauche, calendrier à droite, plus large que haute", () => {
    mount(event({ month: 3, day: 5 }));
    trigger().click();
    const p = box(popup() as HTMLElement);
    expect(popup()?.dataset.layout).toBe("wide");
    expect(Math.round(p.width)).toBe(592);
    expect(p.height).toBeGreaterThanOrEqual(280);
    expect(p.height).toBeLessThanOrEqual(340);
    expect(p.width).toBeGreaterThan(p.height);
    const bar = box(q(".agenda-period-year"));
    expect(box(month(12)).right).toBeLessThan(box(q(".agenda-period-calendar")).left);
    expect(box(day(31)).left).toBeGreaterThan(box(month(12)).right);
    const calendarBar = box(q(".agenda-period-calendar .agenda-period-bar"));
    expect(Math.round(calendarBar.top)).toBe(Math.round(box(q(".agenda-period-bar")).top));
    // Même taille de cases partout, la barre d'année au-dessus des mois, les boutons sous eux.
    expect(Math.round(box(month(1)).height)).toBe(Math.round(box(day(1)).height));
    expect(box(month(1)).top).toBeGreaterThan(bar.bottom);
    expect(box(named("Mois entier")).top).toBeGreaterThan(box(month(12)).bottom);
    expect(box(named("Mois entier")).right).toBeLessThan(box(q(".agenda-period-calendar")).left);
    // Une fine séparation verticale entre les colonnes.
    expect(getComputedStyle(q(".agenda-period-calendar")).borderLeftWidth).toBe("1px");
    expect(box(popup() as HTMLElement).right).toBeLessThanOrEqual(window.innerWidth);
  });

  it("six semaines de calendrier tiennent encore dans 340 points de haut", () => {
    mount(event({ month: 3, day: 5, year: 2026 }));
    trigger().click();
    expect(all('[data-grid="days"]').length).toBe(31);
    expect(new Set(all('[data-grid="days"]').map((b) => Math.round(box(b).top))).size).toBe(6);
    expect(box(popup() as HTMLElement).height).toBeLessThanOrEqual(340);
  });

  it("la consigne de la plage reste dans la colonne de gauche, sans agrandir la fenêtre", async () => {
    const m = mount(event({ day: null }));
    trigger().click();
    const before = box(popup() as HTMLElement).height;
    day(13).click();
    await flush();
    m.picker.show(event({ day: 13 }));
    expect(box(q(".agenda-period-hint")).right).toBeLessThan(
      box(q(".agenda-period-calendar")).left,
    );
    expect(box(popup() as HTMLElement).height).toBeLessThanOrEqual(Math.max(before, 340));
  });

  it("étroite : une seule colonne, les mois puis le calendrier puis les boutons, à la largeur de la colonne", () => {
    const { host } = mount(event(), "padding:0 24px;width:372px;margin-left:300px");
    trigger().click();
    expect(popup()?.dataset.layout).toBe("stacked");
    const column = box(host);
    const p = box(popup() as HTMLElement);
    expect(p.right).toBeLessThanOrEqual(column.right + 0.5);
    expect(box(day(1)).top).toBeGreaterThan(box(month(12)).bottom);
    expect(box(named("Mois entier")).top).toBeGreaterThan(box(day(30)).bottom);
    expect(Math.round(p.width)).toBeLessThanOrEqual(352);
  });

  it("une colonne un peu plus étroite que la fenêtre large retombe sur la mise en page empilée", () => {
    mount(event(), "padding:0 24px;width:540px;margin-left:100px");
    trigger().click();
    expect(popup()?.dataset.layout).toBe("stacked");
    mount(event(), "padding:0 24px;width:600px;margin-left:100px");
    trigger().click();
    expect(popup()?.dataset.layout).toBe("wide");
  });

  it("sans place ni dessous ni dessus, elle se pose à la hauteur du champ, entière dans la fenêtre", async () => {
    await page.viewport(1000, 560);
    mount(event(), "padding:40px;width:700px;margin-top:200px");
    trigger().click();
    const p = box(popup() as HTMLElement);
    expect(p.top).toBeGreaterThanOrEqual(0);
    expect(p.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(p.top).toBeLessThanOrEqual(box(trigger()).top);
    await page.viewport(1000, 700);
  });

  it("reste dans une colonne étroite de 420 points, rétrécie si besoin, cases alignées", () => {
    const { host } = mount(event(), "padding:0 24px;width:372px;margin-left:300px");
    trigger().click();
    const column = box(host);
    const p = box(popup() as HTMLElement);
    expect(p.left).toBeGreaterThanOrEqual(column.left);
    expect(p.right).toBeLessThanOrEqual(column.right + 0.5);
    expect(p.width).toBeLessThanOrEqual(column.width);
    expect(box(day(30)).right).toBeLessThanOrEqual(p.right);
    expect(box(month(12)).right).toBeLessThanOrEqual(p.right);
    expect(box(day(1)).width).toBeGreaterThan(30);
  });

  it("ne déborde pas du bord droit de la fenêtre", () => {
    mount(event(), "padding:40px;width:300px;margin-left:760px");
    trigger().click();
    const p = box(popup() as HTMLElement);
    expect(p.right).toBeLessThanOrEqual(window.innerWidth);
  });
});
