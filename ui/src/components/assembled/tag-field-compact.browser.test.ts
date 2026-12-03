// Le champ d'étiquettes compact des colonnes (fiche 0138) : les pastilles, puis « + étiquette » qui devient un petit champ.
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { type TagFieldOptions, tagField } from "./tag-field";

beforeAll(() => page.viewport(1000, 800));
afterEach(() => document.body.replaceChildren());

const SUGGESTIONS = [{ name: "salon", count: 3 }, { name: "urgent", count: 12 }, { name: "vip" }];

function mount(options: Partial<TagFieldOptions> = {}) {
  const changes: string[][] = [];
  const host = document.createElement("div");
  host.style.cssText = "padding:40px;width:600px";
  const element = tagField({
    tags: [],
    suggestions: SUGGESTIONS,
    change: (tags) => changes.push(tags),
    compact: true,
    ...options,
  });
  host.append(element);
  document.body.replaceChildren(host);
  const opener = () => element.querySelector<HTMLButtonElement>(".tag-new");
  const input = () => element.querySelector<HTMLInputElement>(".tag-input");
  const type = (text: string) => {
    const field = input() as HTMLInputElement;
    field.value = text;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const key = (name: string) => {
    const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
    input()?.dispatchEvent(event);
    return event;
  };
  return { element, changes, opener, input, type, key };
}
const rows = () =>
  [...document.querySelectorAll<HTMLElement>(".tag-suggestion")].map((r) => r.textContent);

describe("champ d'étiquettes compact", () => {
  it("sans étiquette : seulement « + étiquette », ni champ ni « + » séparé, une ligne aussi basse qu'une pastille", () => {
    const { element, opener, input } = mount();
    expect(element.classList.contains("tag-field-compact")).toBe(true);
    expect(opener()?.textContent).toBe("+ étiquette");
    expect(opener()?.type).toBe("button");
    expect(input()).toBeNull();
    expect(element.querySelector(".tag-add")).toBeNull();
    expect(element.children).toHaveLength(1);
    const height = element.getBoundingClientRect().height;
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThanOrEqual(26);
  });

  it("avec des étiquettes : leurs pastilles à leur couleur avec « × », puis « + étiquette » en dernier", () => {
    const { element, opener, changes } = mount({ tags: ["urgent", "Salon"] });
    const chips = [...element.querySelectorAll(".tag-chip")];
    expect(chips.map((chip) => chip.textContent)).toEqual(["urgent×", "Salon×"]);
    expect(element.lastElementChild).toBe(opener());
    (
      element.querySelector('button[aria-label="Retirer l\'étiquette urgent"]') as HTMLElement
    ).click();
    expect(changes).toEqual([["Salon"]]);
  });

  it("« + étiquette » est en pointillés, comme sur la maquette", () => {
    const { opener } = mount();
    expect(getComputedStyle(opener() as HTMLElement).borderTopStyle).toBe("dashed");
  });

  it("un clic remplace « + étiquette » par un petit champ qui prend le curseur et propose les étiquettes qui existent", () => {
    const { opener, input } = mount({ tags: ["salon"] });
    opener()?.click();
    expect(opener()).toBeNull();
    expect(document.activeElement).toBe(input());
    expect(input()?.getAttribute("aria-label")).toBe("Ajouter une étiquette");
    expect(rows()).toEqual(["urgent12 notes", "vip"]);
  });

  it("taper filtre la liste ; Entrée ajoute le texte tapé, puis « + étiquette » revient", () => {
    const { element, opener, input, type, key, changes } = mount({ tags: ["a"] });
    opener()?.click();
    type("  nouveau ");
    expect(rows()).toEqual(["Créer « nouveau »"]);
    key("Enter");
    expect(changes).toEqual([["a", "nouveau"]]);
    expect(input()).toBeNull();
    expect(element.lastElementChild).toBe(opener());
    expect(document.querySelector(".tag-suggestions")).toBeNull();
    expect(document.activeElement).toBe(opener());
  });

  it("choisir une étiquette proposée, à la souris ou aux flèches puis Entrée, l'ajoute", () => {
    const first = mount();
    first.opener()?.click();
    first.type("ur");
    (document.querySelector(".tag-suggestion") as HTMLElement).click();
    expect(first.changes).toEqual([["urgent"]]);
    const second = mount();
    second.opener()?.click();
    second.key("ArrowDown");
    second.key("ArrowDown");
    second.key("Enter");
    expect(second.changes).toEqual([["urgent"]]);
  });

  it("mêmes règles qu'avant : une étiquette vide ou déjà portée, la casse ne comptant pas, n'envoie rien", () => {
    const { opener, type, key, changes } = mount({ tags: ["Salon"] });
    opener()?.click();
    type("salon");
    key("Enter");
    opener()?.click();
    type("   ");
    key("Enter");
    expect(changes).toEqual([]);
  });

  it("Échap ferme la liste, puis annule la saisie : « + étiquette » revient, rien n'est ajouté", () => {
    const { opener, input, type, key, changes } = mount();
    opener()?.click();
    type("urg");
    const first = key("Escape");
    expect(first.defaultPrevented).toBe(false);
    expect(document.querySelector(".tag-suggestions")).toBeNull();
    expect(input()).not.toBeNull();
    key("Escape");
    expect(input()).toBeNull();
    expect(opener()).not.toBeNull();
    expect(changes).toEqual([]);
    expect(document.activeElement).toBe(opener());
  });

  it("quitter le champ vide rend « + étiquette » ; avec du texte tapé, le champ reste", () => {
    const { opener, input, type } = mount();
    opener()?.click();
    (document.activeElement as HTMLElement).blur();
    expect(input()).toBeNull();
    expect(opener()).not.toBeNull();
    // Quitter le champ ne vole pas le curseur à l'élément où il va.
    expect(document.activeElement).not.toBe(opener());
    opener()?.click();
    type("vi");
    input()?.dispatchEvent(new FocusEvent("blur"));
    expect(input()?.value).toBe("vi");
  });

  it("un texte gardé par l'appelant rouvre le champ avec ce texte, sans prendre le curseur ; l'ajout le vide", () => {
    let kept = "vi";
    const draft = { get: () => kept, set: (text: string) => void (kept = text) };
    const { opener, input, key } = mount({ draft });
    expect(opener()).toBeNull();
    expect(input()?.value).toBe("vi");
    expect(document.activeElement).not.toBe(input());
    key("Enter");
    expect(kept).toBe("");
    expect(opener()).not.toBeNull();
  });

  it("donne ses données à « + étiquette » et au champ, pour qu'on leur rende le curseur", () => {
    const { opener, input } = mount({ data: { field: "tag" } });
    expect(opener()?.dataset.field).toBe("tag");
    opener()?.click();
    expect(input()?.dataset.field).toBe("tag");
  });

  it("le champ non compact garde son champ, son « + » et ses règles", () => {
    const { element, opener } = mount({ compact: false });
    expect(opener()).toBeNull();
    expect(element.querySelector(".tag-input")).not.toBeNull();
    expect(element.querySelector(".tag-add")?.textContent).toBe("+");
    expect(element.classList.contains("tag-field-compact")).toBe(false);
  });
});
