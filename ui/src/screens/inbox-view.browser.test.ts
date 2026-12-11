// L'écran de l'Inbox (spécification `doc/specs/inbox.md` § 6, § 7 et § 9.1, maquette validée le 10/12/2026) : titre et
// nombre, champ « Écrire », liste par année et par semaine, cartes de chaque sorte, illisibles, état vide ; coller et
// glisser des fichiers ; tout au clavier, chaque bouton nommé avec sa bulle d'aide.
import { afterEach, describe, expect, it } from "vitest";
import { settle } from "../../test-support/app-fixture";
import { expectNamedButtons, outOfTabOrder, tabbable } from "../../test-support/contract";
import {
  imageItem,
  inboxOf,
  NOW,
  pdfItem,
  textItem,
  webItem,
  week,
} from "../../test-support/inbox-fixture";
import type { InboxItemItem } from "../bridge";
import { createInboxView, type InboxView } from "./inbox-view";
import "../theme.css";
import "../style.css";

interface Options {
  /** Ce que rend l'ajout d'un texte écrit. */
  kept?: boolean;
  /** La première page d'un PDF ne se dessine pas. */
  pdfFails?: boolean;
}

function mount(options: Options = {}) {
  const log: string[] = [];
  const writes: ((kept: boolean) => void)[] = [];
  const view: InboxView = createInboxView({
    write: (text) => {
      log.push(`écrire ${text}`);
      if (options.kept === undefined) return new Promise((answer) => writes.push(answer));
      return Promise.resolve(options.kept);
    },
    paste: (text) => log.push(`coller ${text}`),
    addFiles: (files, pasted) =>
      log.push(`${pasted ? "coller" : "glisser"} ${files.map((f) => f.name).join(",")}`),
    open: (item: InboxItemItem) => log.push(`ouvrir ${item.path}`),
    cut: (item: InboxItemItem) => log.push(`couper ${item.path}`),
    remove: (item: InboxItemItem) => log.push(`supprimer ${item.path}`),
    openFile: (path) => log.push(`note ${path}`),
    address: (path) => `asset://${path}`,
    pdfPage: async (path) => {
      if (options.pdfFails) throw new Error("illisible");
      const canvas = document.createElement("canvas");
      canvas.dataset.pdf = path;
      return canvas;
    },
  });
  const zone = document.createElement("div");
  zone.style.cssText = "position: relative; width: 900px; height: 700px";
  zone.append(view.element);
  document.body.replaceChildren(zone);
  const root = view.element;
  const field = root.querySelector("textarea") as HTMLTextAreaElement;
  const add = root.querySelector<HTMLButtonElement>(".inbox-write-add") as HTMLButtonElement;
  const cards = () => [...root.querySelectorAll<HTMLElement>(".inbox-item")];
  const text = (selector: string) =>
    [...root.querySelectorAll(selector)].map((e) => e.textContent?.replace(/\s/g, " ").trim());
  return { view, root, field, add, cards, text, log, writes };
}

const type = (field: HTMLTextAreaElement, value: string) => {
  field.value = value;
  field.dispatchEvent(new Event("input"));
};

function clipboard(text: string, files: File[] = []): ClipboardEvent {
  const data = new DataTransfer();
  if (text !== "") data.setData("text/plain", text);
  for (const file of files) data.items.add(file);
  return new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
}

function drag(type: string, files: File[]): DragEvent {
  const data = new DataTransfer();
  for (const file of files) data.items.add(file);
  return new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true });
}

afterEach(() => document.body.replaceChildren());

describe("l'écran de l'Inbox : la liste", () => {
  it("titre, nombre, années puis semaines, la semaine en cours marquée", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    expect(m.root.getAttribute("aria-label")).toBe("Inbox");
    expect(m.text(".inbox-title")).toEqual(["Inbox"]);
    expect(m.text(".inbox-count-text")).toEqual(["5 éléments"]);
    expect(m.text(".inbox-year")).toEqual(["2026", "2025"]);
    expect(m.text(".inbox-week-number")).toEqual(["Semaine 50", "Semaine 49", "Semaine 52"]);
    expect(m.text(".inbox-week-dates")).toEqual([
      "7–13 décembre",
      "30 novembre – 6 décembre",
      "22–28 décembre",
    ]);
    expect(m.text(".inbox-week-now")).toEqual(["cette semaine"]);
    expect(m.text(".inbox-week-count")).toEqual(["3 éléments", "1 élément", "1 élément"]);
    expect(m.cards().map((c) => c.dataset.path)).toEqual([
      "inbox/2026-12-10-0942.md",
      "inbox/2026-12-10-0815.md",
      "inbox/2026-12-08-1830.md",
      "inbox/2026-12-04-1210.md",
      "inbox/2025-12-22-1003.md",
    ]);
  });

  it("chaque carte : sorte, moment d'ajout, titre et lignes ; adresse ou site ; vignette", async () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    await settle();
    expect(m.text(".inbox-item-kind")).toEqual(["Adresse web", "Texte", "Image", "PDF", "Texte"]);
    expect(m.text(".inbox-item-added")).toEqual([
      "aujourd'hui, 09:42",
      "aujourd'hui, 08:15",
      "mardi 8 déc., 18:30",
      "vendredi 4 déc., 12:10",
      "lundi 22 déc. 2025, 10:03",
    ]);
    expect(m.text(".inbox-item-title")).toEqual([
      "Local-first software",
      "Idée : trier par couleur",
      "capture.png",
      "facture.pdf",
      "Liste de lectures 2026",
    ]);
    const [web, text, image, pdf] = m.cards() as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    const attribute = (card: HTMLElement, selector: string, name: string) =>
      card.querySelector(selector)?.getAttribute(name);
    expect(web.querySelector(".inbox-item-address")?.textContent).toBe("inkandswitch.com");
    expect(attribute(web, "img", "src")).toBe("asset://inbox/2026-12-10-0942.assets/apercu.png");
    expect([...text.querySelectorAll(".inbox-item-line")].map((l) => l.textContent)).toEqual([
      "Pouvoir trier la liste.",
      "garder l'ordre",
    ]);
    expect(text.querySelector(".inbox-thumb svg")).not.toBeNull();
    expect(attribute(image, "img", "src")).toBe("asset://inbox/2026-12-08-1830.assets/capture.png");
    expect(attribute(pdf, "canvas", "data-pdf")).toBe("inbox/2026-12-04-1210.assets/facture.pdf");
    expect(m.root.querySelector(".inbox-thumb")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("une adresse sans aperçu : l'adresse seule et « Aperçu indisponible… » ; sans image, une icône", () => {
    const m = mount();
    m.view.show(
      inboxOf({ count: 1, weeks: [week(2026, 50, [webItem({ title: null, image: null })])] }),
      NOW,
      null,
    );
    expect(m.text(".inbox-item-address")).toEqual(["https://www.inkandswitch.com/local-first/"]);
    expect(m.text(".inbox-item-dim")).toEqual([
      "Aperçu indisponible : le site ne s'est pas laissé lire.",
    ]);
    expect(m.root.querySelector(".inbox-item-title")).toBeNull();
    expect(m.root.querySelector(".inbox-thumb img")).toBeNull();
  });

  it("une vignette qui ne se charge pas devient l'icône de sa sorte ; un PDF illisible garde son icône", async () => {
    const m = mount({ pdfFails: true });
    m.view.show(
      inboxOf({ count: 2, weeks: [week(2026, 50, [imageItem(), pdfItem()]), week(2026, 1, [])] }),
      NOW,
      null,
    );
    const image = m.root.querySelector("img") as HTMLImageElement;
    image.dispatchEvent(new Event("error"));
    await settle();
    expect(m.root.querySelector("img")).toBeNull();
    expect(m.root.querySelectorAll(".inbox-thumb svg")).toHaveLength(2);
    expect(m.root.querySelector("canvas")).toBeNull();
  });

  it("une image ou un PDF sans fichier, un texte sans ligne : l'icône, pas de titre", () => {
    const m = mount();
    m.view.show(
      inboxOf({
        count: 2,
        weeks: [week(2026, 50, [imageItem({ file: null }), textItem({ preview: [] })])],
      }),
      NOW,
      null,
    );
    expect(m.root.querySelector("img")).toBeNull();
    expect(m.root.querySelector(".inbox-item-title")?.textContent).toBe("capture.png");
    expect(m.root.querySelectorAll(".inbox-item-title")).toHaveLength(1);
    expect(m.log).toEqual([]);
  });

  it("vide : le texte de l'état vide, sans nombre", () => {
    const m = mount();
    m.view.show({ count: 0, weeks: [], unreadable: [] }, NOW, null);
    expect(m.text(".inbox-count-text")).toEqual([""]);
    expect(m.text(".inbox-empty p")).toEqual([
      "L'Inbox est vide.",
      "Écrivez ou collez ci-dessus un texte, une adresse web, une image ou un PDF, ou glissez des fichiers sur cet écran.",
    ]);
  });

  it("les éléments illisibles sont nommés avec leur raison ; un clic ouvre la note", () => {
    const m = mount();
    const unreadable = [
      { path: "inbox/a.md", reason: "kind" },
      { path: "inbox/b.md", reason: "added" },
      { path: "inbox/c.md", reason: "address" },
      { path: "inbox/d.md", reason: "file" },
      { path: "inbox/e.md", reason: "autre" },
    ];
    m.view.show({ count: 0, weeks: [], unreadable }, NOW, null);
    expect(m.text(".unreadable-files-title")).toEqual(["5 éléments illisibles, laissés de côté :"]);
    expect(m.text(".unreadable-files-file")).toEqual([
      "inbox/a.md : sorte absente ou inconnue",
      "inbox/b.md : moment d'ajout absent ou faux",
      "inbox/c.md : adresse absente",
      "inbox/d.md : fichier absent ou d'une autre sorte",
      "inbox/e.md : autre",
    ]);
    m.root.querySelector<HTMLButtonElement>(".unreadable-files-file")?.click();
    expect(m.log).toEqual(["note inbox/a.md"]);
    expect(m.root.querySelector(".inbox-empty")).not.toBeNull();
  });
});

describe("l'écran de l'Inbox : les gestes", () => {
  it("un clic ou Entrée ouvre ; « Supprimer », ⌫ ou Suppr suppriment", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    const [first] = m.cards();
    const open = first?.querySelector<HTMLButtonElement>(".inbox-item-open") as HTMLButtonElement;
    open.click();
    first?.querySelector<HTMLButtonElement>(".inbox-item-remove")?.click();
    for (const key of ["Backspace", "Delete", "a"])
      open.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    expect(m.log).toEqual([
      "ouvrir inbox/2026-12-10-0942.md",
      "supprimer inbox/2026-12-10-0942.md",
      "supprimer inbox/2026-12-10-0942.md",
      "supprimer inbox/2026-12-10-0942.md",
    ]);
  });

  it("tout est atteint par Tab ; chaque bouton est nommé, « Supprimer » avec sa bulle d'aide", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    expect(outOfTabOrder(m.root)).toEqual([]);
    const reached = tabbable(m.root);
    expect(reached[0]).toBe(m.field);
    expect(reached.filter((e) => e.matches(".inbox-item-remove"))).toHaveLength(5);
    expectNamedButtons([...m.root.querySelectorAll("button")]);
    const remove = m.root.querySelector<HTMLButtonElement>(".inbox-item-remove");
    expect(remove?.getAttribute("aria-label")).toBe("Supprimer");
    expect(remove?.title).toBe("Supprimer (⌫)");
  });

  it("« Supprimer » paraît au focus clavier de la carte et au survol, pas au repos", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    const actions = m.root.querySelector<HTMLElement>(".inbox-item-actions") as HTMLElement;
    expect(getComputedStyle(actions).opacity).toBe("0");
    m.root.querySelector<HTMLButtonElement>(".inbox-item-open")?.focus();
    expect(getComputedStyle(actions).opacity).toBe("1");
  });

  it("après une relecture, le focus reste sur la carte, ou va à celle qui prend sa place, ou au champ", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    m.cards()[1]?.querySelector<HTMLButtonElement>(".inbox-item-open")?.focus();
    m.view.show(inboxOf(), NOW, null);
    expect(document.activeElement?.closest<HTMLElement>(".inbox-item")?.dataset.path).toBe(
      "inbox/2026-12-10-0815.md",
    );
    m.view.show(
      inboxOf({ count: 2, weeks: [week(2026, 50, [webItem(), imageItem()])] }),
      NOW,
      null,
    );
    expect(document.activeElement?.closest<HTMLElement>(".inbox-item")?.dataset.path).toBe(
      "inbox/2026-12-08-1830.md",
    );
    m.view.show({ count: 0, weeks: [], unreadable: [] }, NOW, null);
    expect(document.activeElement).toBe(m.field);
    m.view.show(inboxOf(), NOW, null);
    expect(document.activeElement).toBe(m.field);
  });
});

describe("l'écran de l'Inbox : le champ « Écrire »", () => {
  it("« Ajouter » est grisé tant que le champ est vide, et nommé avec sa bulle d'aide", () => {
    const m = mount({ kept: true });
    expect(m.field.placeholder).toBe(
      "Écrire ou coller : un texte, une adresse web, une image, un PDF…",
    );
    expect(m.field.getAttribute("aria-label")).toBe("Écrire dans l'Inbox");
    expect(m.text(".inbox-write-help")).toEqual([
      "Ou glissez ici des images, des PDF, des fichiers .txt ou .md.",
    ]);
    expect(m.add.disabled).toBe(true);
    expect(m.add.textContent).toBe("Ajouter⌘↩");
    expect(m.add.title).toBe("Ajouter le texte à l'Inbox");
    m.add.click();
    type(m.field, "   ");
    expect(m.add.disabled).toBe(true);
    type(m.field, "Rappeler Paul");
    expect(m.add.disabled).toBe(false);
  });

  it("« Ajouter » ou ⌘ Entrée ajoutent le texte ; gardé, le champ se vide", async () => {
    const m = mount({ kept: true });
    type(m.field, "Rappeler Paul");
    m.add.click();
    await settle();
    expect(m.field.value).toBe("");
    expect(m.add.disabled).toBe(true);
    type(m.field, "Relire\nla clause");
    m.field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    m.field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    m.field.dispatchEvent(new KeyboardEvent("keydown", { key: "s", metaKey: true, bubbles: true }));
    m.field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await settle();
    expect(m.log).toEqual(["écrire Rappeler Paul", "écrire Relire\nla clause"]);
  });

  it("⌘ Entrée pendant la composition d'un accent n'ajoute rien (isComposing, keyCode 229, juste après sa fin)", async () => {
    const m = mount({ kept: true });
    type(m.field, "café");
    const cmdEnter = (extra: KeyboardEventInit = {}, keyCode?: number) => {
      const event = new KeyboardEvent("keydown", {
        key: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
        ...extra,
      });
      if (keyCode !== undefined) Object.defineProperty(event, "keyCode", { value: keyCode });
      m.field.dispatchEvent(event);
    };
    cmdEnter({ isComposing: true });
    cmdEnter({}, 229);
    m.field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    m.field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "é" }));
    cmdEnter();
    await settle();
    expect(m.log).toEqual([]);
  });

  it("refusé, le texte reste ; tapé pendant l'ajout, le nouveau texte reste", async () => {
    const refused = mount({ kept: false });
    type(refused.field, "Rappeler Paul");
    refused.add.click();
    await settle();
    expect(refused.field.value).toBe("Rappeler Paul");
    const m = mount();
    type(m.field, "Rappeler");
    m.add.click();
    type(m.field, "Rappeler Paul");
    m.writes[0]?.(true);
    await settle();
    expect(m.field.value).toBe("Rappeler Paul");
  });

  it("le champ grandit avec le texte", () => {
    const m = mount({ kept: true });
    const before = m.field.getBoundingClientRect().height;
    type(m.field, "un\ndeux\ntrois\nquatre");
    expect(m.field.getBoundingClientRect().height).toBeGreaterThan(before);
  });
});

describe("l'écran de l'Inbox : coller et glisser", () => {
  it("coller des fichiers les ajoute, même dans le champ ; un texte hors du champ est ajouté", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    const image = new File(["x"], "image.png", { type: "image/png" });
    expect(m.view.paste(clipboard("", [image]))).toBe(true);
    const inField = clipboard("dans le champ");
    Object.defineProperty(inField, "target", { value: m.field });
    expect(m.view.paste(inField)).toBe(false);
    expect(m.view.paste(clipboard("  "))).toBe(false);
    expect(m.view.paste(clipboard("https://exemple.org"))).toBe(true);
    expect(m.log).toEqual(["coller image.png", "coller https://exemple.org"]);
  });

  it("le collage revient à l'écran si le focus y est, ou nulle part ailleurs ; pas si l'écran est caché", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    expect(m.view.receives(m.field)).toBe(true);
    expect(m.view.receives(document.body)).toBe(true);
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    expect(m.view.receives(elsewhere)).toBe(false);
    expect(m.view.receives(null)).toBe(false);
    m.root.hidden = true;
    expect(m.view.receives(m.field)).toBe(false);
    m.root.hidden = false;
    m.root.remove();
    expect(m.view.receives(document.body)).toBe(false);
  });

  it("glisser des fichiers montre le cadre de dépôt avec leur nombre ; le lâcher les ajoute", () => {
    const m = mount();
    m.view.show(inboxOf(), NOW, null);
    const frame = m.root.querySelector<HTMLElement>(".inbox-drop") as HTMLElement;
    expect(frame.hidden).toBe(true);
    const files = [new File(["a"], "a.png"), new File(["b"], "b.pdf"), new File(["c"], "c.key")];
    m.root.dispatchEvent(drag("dragenter", files));
    expect(frame.hidden).toBe(false);
    expect(frame.textContent).toBe(
      "Déposer dans l'Inbox3 fichiers · images, PDF, fichiers .txt et .md",
    );
    const over = drag("dragover", files);
    m.root.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    m.root.dispatchEvent(new DragEvent("dragleave", { relatedTarget: m.field, bubbles: true }));
    expect(frame.hidden).toBe(false);
    m.root.dispatchEvent(new DragEvent("dragleave", { relatedTarget: null, bubbles: true }));
    expect(frame.hidden).toBe(true);
    m.root.dispatchEvent(drag("dragenter", files));
    const drop = drag("drop", files);
    m.root.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(frame.hidden).toBe(true);
    expect(m.log).toEqual(["glisser a.png,b.pdf,c.key"]);
  });

  it("glisser autre chose que des fichiers ne montre rien ; un lâcher sans fichier n'ajoute rien", () => {
    const m = mount();
    const text = new DataTransfer();
    text.setData("text/plain", "mot");
    const event = new DragEvent("dragover", {
      dataTransfer: text,
      bubbles: true,
      cancelable: true,
    });
    m.root.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    m.root.dispatchEvent(new DragEvent("drop", { dataTransfer: text, bubbles: true }));
    m.root.dispatchEvent(new DragEvent("dragover", { bubbles: true }));
    expect(m.root.querySelector<HTMLElement>(".inbox-drop")?.hidden).toBe(true);
    expect(m.log).toEqual([]);
  });
});
