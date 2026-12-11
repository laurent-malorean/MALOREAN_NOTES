// Couper un élément de l'Inbox dans l'application (spécification `doc/specs/inbox.md` § 8.2, fiche 0187) : le bouton
// « Couper » d'une carte, ⌘X sur la carte choisie, « Couper » des fenêtres d'ouverture ; la marque « coupé » sur une
// seule carte, gardée à la relecture ; ⌘V sur l'écran n'ajoute pas l'élément coupé ; une copie dans l'application, un
// presse-papiers changé au retour ou une suppression retirent la marque ; coller dans une note passe par Rust.
import { describe, expect, it } from "vitest";
import { settle } from "../../test-support/app-fixture";
import { inboxApp as setup, pasteEvent } from "../../test-support/inbox-app-fixture";
import { workspaceOpened } from "../state/screen";
import "../theme.css";
import "../style.css";

const TEXT = "inbox/2026-12-10-0815.md";
const WEB = "inbox/2026-12-10-0942.md";
const IMAGE = "inbox/2026-12-08-1830.md";

type App = ReturnType<typeof setup>;

const cutButton = (t: App, path: string) =>
  t.card(path).querySelector<HTMLButtonElement>(".inbox-item-cut") as HTMLButtonElement;

const isCut = (t: App, path: string) => t.card(path).classList.contains("is-cut");

async function cut(t: App, path: string) {
  cutButton(t, path).click();
  await settle();
}

describe("l'Inbox : couper un élément", () => {
  it("le bouton « Couper » d'une carte pose le témoin dans le presse-papiers et marque la carte", async () => {
    const t = setup();
    await t.inbox.open();
    const button = cutButton(t, WEB);
    expect(button.getAttribute("aria-label")).toBe("Couper");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    await cut(t, WEB);
    expect(t.log.at(-1)).toBe("presse-papiers https://www.inkandswitch.com/local-first/");
    expect(isCut(t, WEB)).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    const note = t.card(WEB).querySelector<HTMLElement>(".inbox-item-cut-note") as HTMLElement;
    expect(note.hidden).toBe(false);
    expect(note.textContent).toBe("Coupé : collez-le dans une note (⌘V)");
    expect(t.card(TEXT).querySelector<HTMLElement>(".inbox-item-cut-note")?.hidden).toBe(true);
    expect(t.inbox.pasteTarget.claims("https://www.inkandswitch.com/local-first/")).toBe(true);
  });

  it("⌘X sur la carte choisie la coupe ; couper un autre élément retire la première marque", async () => {
    const t = setup();
    await t.inbox.open();
    const open = t.card(TEXT).querySelector<HTMLButtonElement>(".inbox-item-open");
    const key = new KeyboardEvent("keydown", { key: "x", metaKey: true, cancelable: true });
    open?.dispatchEvent(key);
    await settle();
    expect(key.defaultPrevented).toBe(true);
    expect(isCut(t, TEXT)).toBe(true);
    await cut(t, IMAGE);
    expect(t.log.at(-1)).toBe("presse-papiers capture.png");
    expect(isCut(t, TEXT)).toBe(false);
    expect(isCut(t, IMAGE)).toBe(true);
    expect(t.shown()?.querySelectorAll(".inbox-item.is-cut")).toHaveLength(1);
  });

  it("la marque reste à la relecture de l'écran", async () => {
    const t = setup();
    await t.inbox.open();
    await cut(t, IMAGE);
    await t.inbox.open();
    expect(isCut(t, IMAGE)).toBe(true);
  });

  it("⌘V sur l'écran avec l'élément coupé n'ajoute rien ; un autre texte s'ajoute et retire la marque", async () => {
    const t = setup();
    await t.inbox.open();
    await cut(t, WEB);
    t.field().focus();
    const same = pasteEvent("https://www.inkandswitch.com/local-first/");
    document.dispatchEvent(same);
    await settle();
    expect(same.defaultPrevented).toBe(true);
    expect(t.log.some((line) => line.startsWith("ajouter"))).toBe(false);
    expect(isCut(t, WEB)).toBe(true);
    document.dispatchEvent(pasteEvent("autre chose"));
    await settle();
    expect(t.log).toContain("ajouter collé autre chose");
    expect(t.inbox.pasteTarget.claims("https://www.inkandswitch.com/local-first/")).toBe(false);
  });

  it("une copie faite dans l'application retire la marque", async () => {
    const t = setup();
    await t.inbox.open();
    await cut(t, TEXT);
    document.dispatchEvent(new ClipboardEvent("copy", { bubbles: true }));
    expect(isCut(t, TEXT)).toBe(false);
    await cut(t, TEXT);
    document.dispatchEvent(new ClipboardEvent("cut", { bubbles: true }));
    expect(isCut(t, TEXT)).toBe(false);
  });

  it("au retour dans l'application, la marque tombe si le presse-papiers a changé, pas sinon", async () => {
    const t = setup();
    await t.inbox.open();
    await cut(t, IMAGE);
    window.dispatchEvent(new FocusEvent("focus"));
    await settle();
    expect(isCut(t, IMAGE)).toBe(true);
    t.record.clipboard = "copié dans une autre application";
    window.dispatchEvent(new FocusEvent("focus"));
    await settle();
    expect(isCut(t, IMAGE)).toBe(false);
  });

  it("supprimer l'élément coupé retire sa marque : il ne se colle plus", async () => {
    const t = setup();
    await t.inbox.open();
    await cut(t, IMAGE);
    t.card(IMAGE).querySelector<HTMLButtonElement>(".inbox-item-remove")?.click();
    await settle();
    expect(t.inbox.pasteTarget.claims("capture.png")).toBe(false);
    expect(await t.inbox.pasteTarget.paste("Lecture.md")).toBeNull();
  });

  it("dans un autre espace de travail, rien n'est coupé", async () => {
    const t = setup();
    await t.inbox.open();
    await cut(t, IMAGE);
    t.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    expect(t.inbox.pasteTarget.claims("capture.png")).toBe(false);
  });
});

describe("l'Inbox : couper depuis une fenêtre d'ouverture", () => {
  it("la fenêtre d'un texte se ferme et coupe le texte tel qu'il vient d'être tapé", async () => {
    const t = setup();
    await t.inbox.open();
    t.card(TEXT).querySelector<HTMLButtonElement>(".inbox-item-open")?.click();
    await settle();
    const panel = document.querySelector<HTMLElement>(".action-window-panel") as HTMLElement;
    const { EditorView } = await import("@codemirror/view");
    const view = EditorView.findFromDOM(panel.querySelector(".cm-editor") as HTMLElement);
    view?.dispatch({ changes: { from: view.state.doc.length, insert: " et plus" } });
    panel.querySelector<HTMLButtonElement>(".inbox-window-cut")?.click();
    await settle();
    await settle();
    expect(panel.isConnected).toBe(false);
    expect(t.log).toContain(`changer ${TEXT} # Relu et plus`);
    expect(t.log.at(-1)).toBe("presse-papiers # Relu et plus");
    expect(isCut(t, TEXT)).toBe(true);
  });

  it("la vue en grand d'une image se ferme et coupe l'image", async () => {
    const t = setup();
    await t.inbox.open();
    t.card(IMAGE).querySelector<HTMLButtonElement>(".inbox-item-open")?.click();
    await settle();
    const full = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
    [...full.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent === "Couper")
      ?.click();
    await settle();
    expect(full.isConnected).toBe(false);
    expect(t.log.at(-1)).toBe("presse-papiers capture.png");
    expect(isCut(t, IMAGE)).toBe(true);
  });
});

describe("l'Inbox : coller l'élément coupé dans une note", () => {
  it("collé : Rust le colle, la marque tombe, la notification verte dit ce qui reste, l'écran relit", async () => {
    const t = setup({ pasted: "![capture](capture.png)" });
    await t.inbox.open();
    await cut(t, IMAGE);
    expect(await t.inbox.pasteTarget.paste("Lecture.md")).toBe("![capture](capture.png)");
    await settle();
    expect(t.log).toContain(`coller ${IMAGE} dans Lecture.md`);
    expect(t.messages.at(-1)).toMatchObject({ kind: "success" });
    expect(t.messages.at(-1)?.text).toContain("5");
    expect(isCut(t, IMAGE)).toBe(false);
    expect(t.log.at(-1)).toBe("lire");
  });

  it("refusé : le message de Rust en orange, la marque reste", async () => {
    const t = setup({ failing: "coller" });
    await t.inbox.open();
    await cut(t, IMAGE);
    expect(await t.inbox.pasteTarget.paste("Cahier.md")).toBeNull();
    expect(t.messages.at(-1)?.kind).toBe("warning");
    expect(isCut(t, IMAGE)).toBe(true);
  });
});
