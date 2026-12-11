import { describe, expect, it, vi } from "vitest";
import type { InboxItemItem } from "../bridge";
import { cutMarker, InboxCut, type InboxCutDeps } from "./inbox-cut";

const empty = {
  ...{ text: null, preview: [], address: null, title: null, summary: null, site: null },
  ...{ image: null, file: null, fileName: null, added: "2026-12-10T18:30" },
};
const text: InboxItemItem = {
  ...empty,
  path: "inbox/a.md",
  kind: "text",
  text: "Rappeler Paul",
  preview: ["Rappeler Paul"],
};
const image: InboxItemItem = {
  ...empty,
  path: "inbox/b.md",
  kind: "image",
  file: "inbox/b.assets/capture.png",
  fileName: "capture.png",
};

function setup(overrides: Partial<InboxCutDeps["backend"]> = {}) {
  let workspace: string | null = "Notes";
  let clipboard: string | null = null;
  const marks: (string | null)[] = [];
  const shown: [string, string | undefined][] = [];
  const changed = vi.fn(() => Promise.resolve());
  const error = vi.fn();
  const backend: InboxCutDeps["backend"] = {
    copyPlainText: (copied) => ((clipboard = copied), Promise.resolve(null)),
    clipboardPlainText: () => Promise.resolve(clipboard),
    pasteInboxItem: () => Promise.resolve("Rappeler Paul"),
    countInbox: () => Promise.resolve(3),
    errorMessage: (failure) => (failure as { message: string }).message,
    ...overrides,
  };
  const cut = new InboxCut({
    backend,
    workspace: () => workspace,
    show: (message, kind) => shown.push([message, kind]),
    error,
    marked: (path) => marks.push(path),
    changed,
  });
  return {
    cut,
    marks,
    shown,
    changed,
    error,
    copyElsewhere: (text: string) => (clipboard = text),
    open: (name: string | null) => (workspace = name),
  };
}

describe("couper un élément de l'Inbox", () => {
  it("pose le texte, l'adresse ou le nom du fichier dans le presse-papiers comme témoin", () => {
    expect(cutMarker(text)).toBe("Rappeler Paul");
    expect(cutMarker({ ...text, text: null, preview: ["a", "b"] })).toBe("a\nb");
    expect(cutMarker({ ...empty, path: "p", kind: "webAddress", address: "https://a.org" })).toBe(
      "https://a.org",
    );
    expect(cutMarker({ ...empty, path: "p", kind: "webAddress" })).toBe("");
    expect(cutMarker(image)).toBe("capture.png");
    expect(cutMarker({ ...image, kind: "pdf", fileName: null })).toBe("inbox/b.md");
  });

  it("marque un seul élément : couper un autre déplace la marque", async () => {
    const { cut, marks } = setup();
    expect(cut.path()).toBeNull();
    await cut.take(text);
    expect(cut.path()).toBe("inbox/a.md");
    await cut.take(image);
    expect(cut.path()).toBe("inbox/b.md");
    expect(marks).toEqual(["inbox/a.md", "inbox/b.md"]);
  });

  it("ne marque rien si la copie échoue, ni sans espace de travail, ni après un changement d'espace", async () => {
    const failing = setup({ copyPlainText: () => Promise.reject(new Error("refus")) });
    await failing.cut.take(text);
    expect(failing.cut.path()).toBeNull();
    expect(failing.error).toHaveBeenCalled();
    const closed = setup();
    closed.open(null);
    await closed.cut.take(text);
    expect(closed.marks).toEqual([]);
    let release = () => undefined as unknown;
    const slow = setup({
      copyPlainText: () => new Promise((resolve) => (release = () => resolve(null))),
    });
    const taking = slow.cut.take(text);
    slow.open("Autre");
    release();
    await taking;
    expect(slow.marks).toEqual([]);
  });

  it("la marque tombe avec un autre espace de travail ouvert", async () => {
    const { cut, open } = setup();
    await cut.take(text);
    open("Autre");
    expect(cut.path()).toBeNull();
    expect(cut.claims("Rappeler Paul")).toBe(false);
    open("Notes");
    expect(cut.path()).toBe("inbox/a.md");
  });

  it("un collage du témoin revient à l'élément ; un autre texte retire la marque", async () => {
    const { cut, marks } = setup();
    expect(cut.claims("Rappeler Paul")).toBe(false);
    await cut.take(text);
    expect(cut.claims("Rappeler Paul")).toBe(true);
    expect(cut.claims("autre chose")).toBe(false);
    expect(cut.path()).toBeNull();
    expect(marks).toEqual(["inbox/a.md", null]);
  });

  it("au retour dans l'application, la marque tombe si le presse-papiers a changé", async () => {
    const { cut, copyElsewhere } = setup();
    await cut.check();
    await cut.take(text);
    await cut.check();
    expect(cut.path()).toBe("inbox/a.md");
    copyElsewhere("copié dans Safari");
    await cut.check();
    expect(cut.path()).toBeNull();
  });

  it("un presse-papiers illisible ou un nouveau couper pendant la lecture gardent la marque", async () => {
    const unreadable = setup({ clipboardPlainText: () => Promise.reject(new Error("x")) });
    await unreadable.cut.take(text);
    await unreadable.cut.check();
    expect(unreadable.cut.path()).toBe("inbox/a.md");
    let answer: (text: string | null) => void = () => undefined;
    const slow = setup({
      clipboardPlainText: () => new Promise((resolve) => (answer = resolve)),
    });
    await slow.cut.take(text);
    const checking = slow.cut.check();
    await slow.cut.take(image);
    answer("Rappeler Paul");
    await checking;
    expect(slow.cut.path()).toBe("inbox/b.md");
  });

  it("supprimé, l'élément coupé perd sa marque ; un autre supprimé la laisse", async () => {
    const { cut } = setup();
    cut.gone("inbox/a.md");
    await cut.take(text);
    cut.gone("inbox/b.md");
    expect(cut.path()).toBe("inbox/a.md");
    cut.gone("inbox/a.md");
    expect(cut.path()).toBeNull();
    cut.clear();
  });
});

describe("coller l'élément coupé", () => {
  it("rend le Markdown de Rust, retire la marque et dit combien d'éléments restent", async () => {
    const calls: [string, string][] = [];
    const { cut, shown, changed } = setup({
      pasteInboxItem: (path, into) => (
        calls.push([path, into]),
        Promise.resolve("[T](https://a.org)")
      ),
      countInbox: () => Promise.resolve(0),
    });
    expect(await cut.paste("voyage.md")).toBeNull();
    await cut.take(text);
    expect(await cut.paste("voyage.md")).toBe("[T](https://a.org)");
    expect(calls).toEqual([["inbox/a.md", "voyage.md"]]);
    expect(cut.path()).toBeNull();
    expect(shown).toEqual([["Collé depuis l'Inbox. L'Inbox est vide.", "success"]]);
    expect(changed).toHaveBeenCalledOnce();
  });

  it("dit le nombre restant, ou seulement « Collé » s'il ne se lit pas", async () => {
    const some = setup();
    await some.cut.take(text);
    await some.cut.paste("n.md");
    expect(some.shown).toEqual([["Collé depuis l'Inbox. 3 éléments restent.", "success"]]);
    const one = setup({ countInbox: () => Promise.resolve(1) });
    await one.cut.take(text);
    await one.cut.paste("n.md");
    expect(one.shown).toEqual([["Collé depuis l'Inbox. 1 élément reste.", "success"]]);
    const unknown = setup({ countInbox: () => Promise.reject(new Error("x")) });
    await unknown.cut.take(text);
    await unknown.cut.paste("n.md");
    expect(unknown.shown).toEqual([["Collé depuis l'Inbox.", "success"]]);
  });

  it("un refus de Rust est dit en orange et l'élément reste coupé", async () => {
    const { cut, shown, changed } = setup({
      pasteInboxItem: () => Promise.reject({ message: "Cet élément ne se colle pas ici." }),
    });
    await cut.take(image);
    expect(await cut.paste("cahier.md")).toBeNull();
    expect(shown).toEqual([["Cet élément ne se colle pas ici.", "warning"]]);
    expect(cut.path()).toBe("inbox/b.md");
    expect(changed).not.toHaveBeenCalled();
  });

  it("un autre élément coupé pendant le collage garde sa marque", async () => {
    let done: (markdown: string) => void = () => undefined;
    const { cut } = setup({ pasteInboxItem: () => new Promise((resolve) => (done = resolve)) });
    await cut.take(text);
    const pasting = cut.paste("n.md");
    await cut.take(image);
    done("Rappeler Paul");
    expect(await pasting).toBe("Rappeler Paul");
    expect(cut.path()).toBe("inbox/b.md");
  });
});
