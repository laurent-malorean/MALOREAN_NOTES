// Réglages de l'IN/OUT (spécification `doc/specs/in-out.md` § 4) : la case « Activer » et le poids de chaque taille ;
// Rust décide de ce qu'il garde, l'écran revient en arrière sur un refus.
import { describe, expect, it } from "vitest";
import { settle } from "../../test-support/app-fixture";
import type { InOutSettingsItem } from "../bridge";
import { loadingInOutGroup, sizeName } from "./in-out-setting";
import "../theme.css";
import "../style.css";

const SETTINGS: InOutSettingsItem = { active: false, weights: { small: 1, medium: 3, large: 10 } };

async function mount(accept: (next: InOutSettingsItem) => boolean = () => true) {
  const asked: InOutSettingsItem[] = [];
  const group = loadingInOutGroup(Promise.resolve(SETTINGS), async (next) => {
    asked.push(next);
    return accept(next);
  });
  document.body.replaceChildren(group);
  await settle();
  const box = group.querySelector<HTMLInputElement>("#setting-inOutActive") as HTMLInputElement;
  const weight = (size: string) =>
    group.querySelector<HTMLInputElement>(`#setting-inOutWeight-${size}`) as HTMLInputElement;
  const error = (size: string) =>
    group.querySelector<HTMLElement>(`#setting-inOutWeight-${size}-error`) as HTMLElement;
  return { group, asked, box, weight, error };
}

const type = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event("input"));
};

describe("réglages : la catégorie « IN/OUT »", () => {
  it("s'intitule IN/OUT et montre la case et les trois poids, avec le nom des tailles", async () => {
    const m = await mount();
    expect(m.group.querySelector("legend")?.textContent).toBe("IN/OUT");
    expect(m.box.checked).toBe(false);
    expect([m.weight("small").value, m.weight("medium").value, m.weight("large").value]).toEqual([
      "1",
      "3",
      "10",
    ]);
    expect(m.group.querySelector('label[for="setting-inOutWeight-large"]')?.textContent).toContain(
      "LARGE",
    );
    expect(sizeName("medium")).toBe("MEDIUM");
  });

  it("cocher la case active l'IN/OUT ; un refus la décoche", async () => {
    const m = await mount();
    m.box.click();
    await settle();
    expect(m.asked).toEqual([{ ...SETTINGS, active: true }]);
    expect(m.box.checked).toBe(true);
    const refused = await mount(() => false);
    refused.box.click();
    await settle();
    expect(refused.box.checked).toBe(false);
  });

  it("un poids tapé est envoyé ; refusé, il est signalé, puis revient à la valeur gardée quand on quitte le champ", async () => {
    const m = await mount((next) => next.weights.large <= 100);
    type(m.weight("large"), "20");
    await settle();
    expect(m.asked.at(-1)?.weights).toEqual({ small: 1, medium: 3, large: 20 });
    expect(m.error("large").hidden).toBe(true);
    type(m.weight("large"), "200");
    await settle();
    expect(m.weight("large").getAttribute("aria-invalid")).toBe("true");
    expect(m.error("large").hidden).toBe(false);
    m.weight("large").dispatchEvent(new Event("change"));
    expect(m.weight("large").value).toBe("20");
    expect(m.error("large").hidden).toBe(true);
    m.weight("large").dispatchEvent(new Event("change"));
    expect(m.weight("large").value).toBe("20");
  });

  it("autre chose qu'un nombre entier est signalé sans rien envoyer", async () => {
    const m = await mount();
    type(m.weight("small"), "1,5");
    await settle();
    expect(m.asked).toEqual([]);
    expect(m.error("small").hidden).toBe(false);
  });

  it("une réponse arrivée après une autre frappe ne marque pas le champ", async () => {
    let release: (kept: boolean) => void = () => undefined;
    const group = loadingInOutGroup(
      Promise.resolve(SETTINGS),
      () => new Promise<boolean>((resolve) => (release = resolve)),
    );
    document.body.replaceChildren(group);
    await settle();
    const input = group.querySelector<HTMLInputElement>(
      "#setting-inOutWeight-small",
    ) as HTMLInputElement;
    type(input, "500");
    input.value = "5";
    release(false);
    await settle();
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("si les réglages ne se lisent pas, seules la légende et le cadre restent", async () => {
    const group = loadingInOutGroup(Promise.reject(new Error("refusé")), async () => true);
    document.body.replaceChildren(group);
    await settle();
    expect(group.querySelectorAll("input")).toHaveLength(0);
  });
});
