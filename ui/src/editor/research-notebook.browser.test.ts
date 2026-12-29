import { Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createEditor, type EditorOptions } from "./editor";
import "../theme.css";
import "../style.css";
import { entriesOf, entriesShown } from "../../test-support/notebook-entries";
import { entryDayLabel, isResearchNotebook } from "./research-notebook";
import { dictatableField } from "./voice/text-field";

const NOTEBOOK = "---\ntype: cahier-de-recherche\n---\n# Levures\n\n- 18:30 - un\n";

function mount(options: EditorOptions = {}) {
  const parent = document.createElement("div");
  document.body.replaceChildren(parent);
  const changes: string[] = [];
  const editor = createEditor(parent, (content) => changes.push(content), {
    entriesOf,
    ...options,
  });
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  return { parent, editor, view, changes };
}

const of = (text: string) => isResearchNotebook(Text.of(text.split("\n")));

describe("cahier de recherche dans l'éditeur", () => {
  it("reconnaît un cahier à la première clé « type » de son en-tête, comme Rust", () => {
    expect(of(NOTEBOOK)).toBe(true);
    expect(of('---\ntags: [a]\ntype :  "cahier-de-recherche" # c\n---\n# C')).toBe(true);
    expect(of("---\ntype: 'cahier-de-recherche'\n---")).toBe(true);
    expect(of("---\ntype: kanban\ntype: cahier-de-recherche\n---")).toBe(false);
    expect(of("---\n  type: cahier-de-recherche\n---")).toBe(false);
    expect(of("---\ntypes: cahier-de-recherche\n---")).toBe(false);
    expect(of("# Note\ntype: cahier-de-recherche")).toBe(false);
    expect(of("---\ntype: cahier-de-recherche-bis\n---")).toBe(false);
    expect(of("---\ntype: cahier-'de-recherche\n---")).toBe(false);
    expect(of("---\ntype: cahier-de-recherc'he\n---")).toBe(false);
    expect(of("---\ntitle: x\n---")).toBe(false);
  });

  it("ne se modifie pas : ni frappe, ni mise en forme, ni remplacement", async () => {
    const { editor, view, changes } = mount();
    editor.show(NOTEBOOK);
    view.focus();
    view.dispatch({ selection: { anchor: NOTEBOOK.length } });
    await userEvent.keyboard("abc{Enter}");
    editor.format("bold");
    editor.replaceRange(0, 3, "x");
    view.dispatch({ changes: { from: 0, insert: "y" } });
    expect(editor.content()).toBe(NOTEBOOK);
    expect(view.state.readOnly).toBe(true);
    expect(changes).toEqual([]);
  });

  it("une note relue qui devient un cahier passe en lecture seule, avec sa zone de saisie", () => {
    const { parent, editor, view } = mount({ addEntry: async () => true });
    editor.show("# Note\n");
    expect(view.state.readOnly).toBe(false);
    editor.reload(NOTEBOOK);
    expect(view.state.readOnly).toBe(true);
    expect(parent.querySelector(".notebook-entry")).not.toBeNull();
  });

  it("montre la version relue sur le disque et la frappe d'une autre colonne", () => {
    const { editor } = mount();
    editor.show(NOTEBOOK);
    const next = `${NOTEBOOK}- 18:31 - deux\n`;
    editor.reload(next);
    expect(editor.content()).toBe(next);
  });

  it("donne le jour sous lequel l'entrée sera rangée, en toutes lettres", () => {
    expect(entryDayLabel(new Date(2026, 10, 23, 9, 42))).toBe("Lundi 23 novembre");
    expect(entryDayLabel(new Date(2026, 11, 1))).toBe("Mardi 1er décembre");
  });

  it("montre en bas, collée au bas de l'écran, une zone de saisie : le jour et le texte", () => {
    const { parent, editor } = mount({
      addEntry: async () => true,
      today: () => new Date(2026, 10, 23),
    });
    editor.show(NOTEBOOK);
    const area = parent.querySelector(".cm-panels-bottom .notebook-entry");
    expect(area).not.toBeNull();
    expect(parent.querySelector(".cm-panels-top")).toBeNull();
    const text = area?.querySelector("textarea");
    expect(text?.rows).toBe(1);
    expect(text?.getAttribute("aria-label")).toBe("Nouvelle entrée");
    expect(text?.placeholder).toBe("Écrire une entrée… (⌘↩ pour ajouter)");
    expect(area?.querySelector(".notebook-entry-day")?.textContent).toBe(
      "Aujourd'hui · Lundi 23 novembre",
    );
    expect(area?.textContent).not.toContain("lecture seule");
  });

  it("sa zone de saisie a sa propre dictée : la dictée des champs ordinaires l'écarte (fiche 0140)", () => {
    const { parent, editor } = mount({ addEntry: async () => true });
    editor.show(NOTEBOOK);
    const text = parent.querySelector(".notebook-entry-text") as HTMLTextAreaElement;
    expect(text.hasAttribute("data-no-dictation")).toBe(true);
    expect(dictatableField(text)).toBeNull();
  });

  it("met dans la zone de saisie le micro puis « Ajouter l'entrée »", () => {
    const { parent, editor } = mount({ addEntry: async () => true });
    editor.show(NOTEBOOK);
    const area = parent.querySelector(".cm-panels-bottom .notebook-entry");
    const buttons = [...(area?.querySelectorAll("button") ?? [])];
    expect(buttons.map((b) => [b.type, b.className])).toEqual([
      ["button", "format-button notebook-entry-microphone"],
      ["button", "primary"],
    ]);
    expect(buttons[1]?.textContent).toBe("Ajouter l'entrée");
  });

  it("⌘↩ ajoute l'entrée comme le bouton ; Entrée seule et Ctrl+Entrée font un retour à la ligne ou rien", async () => {
    const asked: string[] = [];
    const { parent, editor } = mount({ addEntry: async (text) => (asked.push(text), true) });
    editor.show(NOTEBOOK);
    const text = parent.querySelector("textarea") as HTMLTextAreaElement;
    await userEvent.click(text);
    await userEvent.keyboard("un{Enter}deux");
    expect(asked).toEqual([]);
    await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
    await expect.poll(() => asked).toEqual(["un\ndeux"]);
    await expect.poll(() => text.value).toBe("");
  });

  it("⌘↩ pendant la composition d'un accent, ou juste après sa fin (WebKit), n'ajoute rien", async () => {
    const asked: string[] = [];
    const { parent, editor } = mount({ addEntry: async (text) => (asked.push(text), true) });
    editor.show(NOTEBOOK);
    const text = parent.querySelector("textarea") as HTMLTextAreaElement;
    text.value = "café";
    text.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    text.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "é" }));
    text.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await Promise.resolve();
    expect(asked).toEqual([]);
  });

  it("grandit avec son texte de 5 à 8 lignes, puis défile, et reprend 5 lignes une fois vidée", async () => {
    const { parent, editor } = mount({ addEntry: async () => true });
    parent.className = "editor";
    editor.show(NOTEBOOK);
    const text = parent.querySelector("textarea") as HTMLTextAreaElement;
    await userEvent.click(text);
    const line = Number.parseFloat(getComputedStyle(text).lineHeight);
    const lines = () => (text.getBoundingClientRect().height - 16) / line;
    expect(lines()).toBeCloseTo(5, 1);
    await userEvent.keyboard("a{Enter}b{Enter}c{Enter}d{Enter}e");
    expect(lines()).toBeCloseTo(5, 1);
    expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight + 1);
    await userEvent.keyboard("{Enter}f{Enter}g");
    expect(lines()).toBeCloseTo(7, 1);
    await userEvent.keyboard("{Enter}h".repeat(20));
    const many = text.getBoundingClientRect().height;
    expect(lines()).toBeCloseTo(8, 1);
    expect(text.scrollHeight).toBeGreaterThan(many);
    (parent.querySelector(".notebook-entry button.primary") as HTMLButtonElement).click();
    await expect.poll(lines).toBeCloseTo(5, 1);
  });

  it("ajoute le texte saisi, puis vide la zone ; si l'ajout échoue, le texte reste", async () => {
    const asked: string[] = [];
    let succeed = false;
    const { parent, editor } = mount({
      addEntry: async (text) => (asked.push(text), succeed),
    });
    editor.show(NOTEBOOK);
    const text = parent.querySelector("textarea") as HTMLTextAreaElement;
    const add = parent.querySelector(".notebook-entry button.primary") as HTMLButtonElement;
    await userEvent.click(text);
    await userEvent.keyboard("un{Enter}deux");
    expect(text.value).toBe("un\ndeux");
    add.click();
    await expect.poll(() => add.disabled).toBe(false);
    expect(asked).toEqual(["un\ndeux"]);
    expect(text.value).toBe("un\ndeux");
    succeed = true;
    add.click();
    expect(add.disabled).toBe(true);
    await expect.poll(() => text.value).toBe("");
    expect(asked).toEqual(["un\ndeux", "un\ndeux"]);
    expect(add.disabled).toBe(false);
  });

  it("une note ordinaire se modifie et n'a pas de zone de saisie ; sans action, un cahier non plus", async () => {
    const { parent, editor, view, changes } = mount({ addEntry: async () => true });
    editor.show("# Note\n");
    expect(parent.querySelector(".notebook-entry")).toBeNull();
    view.focus();
    view.dispatch({ selection: { anchor: 7 } });
    await userEvent.keyboard("abc");
    expect(editor.content()).toBe("# Note\nabc");
    expect(changes.length).toBeGreaterThan(0);
    expect(view.state.readOnly).toBe(false);
    const bare = mount();
    bare.editor.show(NOTEBOOK);
    expect(bare.parent.querySelector(".notebook-entry")).toBeNull();
    expect(bare.view.state.readOnly).toBe(true);
  });

  describe("barre d'entrée", () => {
    const ENTRIES =
      "---\ntype: cahier-de-recherche\ntags:\n  - a\n---\n# Levures\n\n## 2026\n\n### Novembre\n\n" +
      "#### Lundi 23\n\n- 09:00 - un\n  suite de un\n\n  paragraphe en retrait\n  - sous-puce\n- 10:00 - deux\n";
    const lines = (parent: HTMLElement) => [...parent.querySelectorAll<HTMLElement>(".cm-line")];
    const line = (parent: HTMLElement, text: string) => {
      const found = lines(parent).find((l) => l.textContent?.includes(text));
      if (!found) throw new Error(`ligne introuvable : ${text}`);
      return found;
    };
    const entry = async () => {
      const made = mount();
      made.parent.className = "editor";
      made.editor.show(ENTRIES);
      await entriesShown();
      return made.parent;
    };

    it("pose une barre sur chaque ligne de chaque entrée, et sur rien d'autre", async () => {
      const parent = await entry();
      const barred = lines(parent)
        .filter((l) => l.classList.contains("entry-bar"))
        .map((l) => l.textContent);
      expect(barred).toEqual([
        "09:00un",
        "suite de un",
        "",
        "paragraphe en retrait",
        "•sous-puce",
        "10:00deux",
      ]);
      const first = lines(parent)
        .filter((l) => l.classList.contains("entry-bar-first"))
        .map((l) => l.textContent);
      expect(first).toEqual(["09:00un", "10:00deux"]);
      expect(lines(parent).filter((l) => l.textContent?.includes("tags:"))).toEqual([]);
    });

    it("dessine la barre à gauche, de la couleur du thème, sur toute la hauteur de l'entrée", async () => {
      const parent = await entry();
      for (const text of ["09:00un", "paragraphe en retrait", "sous-puce", "10:00deux"]) {
        const style = getComputedStyle(line(parent, text));
        expect(style.backgroundImage).toContain("gradient");
        expect(style.backgroundRepeat).toBe("no-repeat");
        expect(style.backgroundPositionX).toBe("0%");
        expect(style.backgroundPositionY).toBe("100%");
        expect(parseFloat(style.paddingLeft)).toBeGreaterThan(8);
      }
      const nextLine = getComputedStyle(line(parent, "suite de un"));
      expect(nextLine.backgroundSize).toMatch(/^\d+(\.\d+)?px 100%$/);
    });

    it("sépare nettement deux entrées : leurs barres ne se touchent pas", async () => {
      const parent = await entry();
      const one = line(parent, "sous-puce").getBoundingClientRect();
      const twoLine = line(parent, "10:00deux");
      const two = twoLine.getBoundingClientRect();
      const barStart = two.top + parseFloat(getComputedStyle(twoLine).paddingTop);
      expect(barStart - one.bottom).toBeGreaterThanOrEqual(8);
      const firstOfOne = line(parent, "09:00un").getBoundingClientRect();
      const lastOfOne = line(parent, "sous-puce").getBoundingClientRect();
      expect(lastOfOne.bottom).toBeGreaterThan(firstOfOne.bottom + 3 * 10);
    });

    it("n'en met pas dans une note ordinaire", async () => {
      const made = mount();
      made.parent.className = "editor";
      made.editor.show("# Note\n\n- un\n- deux\n");
      await entriesShown();
      expect(made.parent.querySelector(".entry-bar")).toBeNull();
    });

    it("suit la version relue du cahier", async () => {
      const made = mount();
      made.editor.show(NOTEBOOK);
      await entriesShown();
      expect(made.parent.querySelectorAll(".entry-bar-first").length).toBe(1);
      made.editor.reload(`${NOTEBOOK}- 18:31 - deux\n`);
      await entriesShown();
      expect(made.parent.querySelectorAll(".entry-bar-first").length).toBe(2);
    });
  });

  describe("numéro d'entrée", () => {
    const ENTRIES =
      "---\ntype: cahier-de-recherche\n---\n# Levures\n\n## 2026\n\n### Novembre\n\n#### Lundi 23\n\n" +
      "- 09:00 - un\n  suite de un\n  - sous-puce\n- 10:00 - deux\n- 11:00 - trois\n";
    const numbers = (parent: HTMLElement) => [
      ...parent.querySelectorAll<HTMLElement>(".entry-number"),
    ];
    const shown = async (width = 600, copied: number[] = []) => {
      const made = mount({ copyReference: (number) => copied.push(number) });
      made.parent.className = "editor";
      made.parent.style.width = `${width}px`;
      made.editor.show(ENTRIES);
      await entriesShown();
      return { ...made, copied };
    };

    it("montre les numéros 0001, 0002… dans l'ordre, un par entrée, sur la première ligne", async () => {
      const { parent } = await shown();
      expect(numbers(parent).map((n) => n.textContent)).toEqual(["0001", "0002", "0003"]);
      const firstLines = [...parent.querySelectorAll(".entry-bar-first")];
      expect(firstLines.map((l) => l.querySelector(".entry-number")?.textContent)).toEqual([
        "0001",
        "0002",
        "0003",
      ]);
      expect(parent.querySelectorAll(".entry-bar:not(.entry-bar-first) .entry-number").length).toBe(
        0,
      );
    });

    it("n'en montre aucun dans un cahier vide, une note ordinaire, ni sans moyen de copier", async () => {
      const empty = mount({ copyReference: () => {} });
      empty.editor.show(NOTEBOOK.replace("- 18:30 - un\n", ""));
      await entriesShown();
      expect(numbers(empty.parent)).toEqual([]);
      const note = mount({ copyReference: () => {} });
      note.editor.show("# Note\n\n- un\n- deux\n");
      await entriesShown();
      expect(numbers(note.parent)).toEqual([]);
      const bare = mount();
      bare.editor.show(ENTRIES);
      await entriesShown();
      expect(numbers(bare.parent)).toEqual([]);
      expect(bare.parent.querySelector(".cm-numbered-entries")).toBeNull();
    });

    it("suit la version relue : l'entrée ajoutée prend le numéro suivant", async () => {
      const { parent, editor } = await shown();
      editor.reload(`${ENTRIES}- 12:00 - quatre\n`);
      await entriesShown();
      expect(numbers(parent).map((n) => n.textContent)).toEqual(["0001", "0002", "0003", "0004"]);
    });

    it("écrit un nombre de plus de 4 chiffres en entier, sans recouvrir le texte", async () => {
      const { parent, editor, view } = await shown(300);
      const many = Array.from({ length: 10000 }, (_, i) => `- 09:00 - n${i}`).join("\n");
      editor.reload(`${NOTEBOOK.slice(0, NOTEBOOK.indexOf("- 18:30"))}${many}\n`);
      view.dispatch({ selection: { anchor: view.state.doc.length }, scrollIntoView: true });
      await expect.poll(() => numbers(parent).at(-1)?.textContent).toBe("10000");
      const box = (numbers(parent).at(-1) as HTMLElement).getBoundingClientRect();
      const line = (
        numbers(parent).at(-1)?.closest(".cm-line") as HTMLElement
      ).getBoundingClientRect();
      expect(box.right).toBeLessThanOrEqual(line.left);
      expect(box.left).toBeGreaterThanOrEqual(parent.getBoundingClientRect().left);
    });

    it("est un vrai bouton nommé, qui prend le focus au clavier", async () => {
      const { parent, copied } = await shown();
      const [first, second] = numbers(parent);
      expect(first?.tagName).toBe("BUTTON");
      expect((first as HTMLButtonElement).type).toBe("button");
      expect(first?.getAttribute("aria-label")).toBe("Copier la référence de l'entrée 0001");
      expect(second?.title).toBe("Copier la référence de l'entrée 0002");
      (second as HTMLElement).focus();
      expect(document.activeElement).toBe(second);
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard(" ");
      expect(copied).toEqual([2, 2]);
    });

    it("copie la référence de l'entrée au clic, sans toucher au cahier ni au curseur", async () => {
      const { parent, copied, view, editor } = await shown();
      const before = view.state.selection.main.head;
      await userEvent.click(numbers(parent)[2] as HTMLElement);
      await userEvent.click(numbers(parent)[0] as HTMLElement);
      expect(copied).toEqual([3, 1]);
      expect(editor.content()).toBe(ENTRIES);
      expect(view.state.selection.main.head).toBe(before);
    });

    it("se place dans la marge, centré sur la première ligne, sans recouvrir le texte", async () => {
      for (const width of [900, 300]) {
        const { parent } = await shown(width);
        const lineBoxes = [...parent.querySelectorAll<HTMLElement>(".cm-line")].map((l) =>
          l.getBoundingClientRect(),
        );
        for (const box of numbers(parent)) {
          const rect = box.getBoundingClientRect();
          const lineElement = box.closest(".cm-line") as HTMLElement;
          const line = lineElement.getBoundingClientRect();
          const style = getComputedStyle(lineElement);
          const gap = parseFloat(style.paddingTop);
          const firstLineMiddle = line.top + gap + parseFloat(style.lineHeight) / 2;
          expect(rect.right).toBeLessThanOrEqual(line.left);
          expect(rect.left).toBeGreaterThanOrEqual(parent.getBoundingClientRect().left);
          expect(Math.abs((rect.top + rect.bottom) / 2 - firstLineMiddle)).toBeLessThanOrEqual(1);
          for (const other of lineBoxes) expect(rect.right).toBeLessThanOrEqual(other.left);
        }
      }
    });

    it("est assez grand pour se lire et se viser : texte du cahier, hauteur d'une cible", async () => {
      const { parent } = await shown();
      const root = getComputedStyle(document.documentElement);
      const target = parseFloat(root.getPropertyValue("--target-size"));
      const textSize = parseFloat(
        getComputedStyle(parent.querySelector(".cm-line") as HTMLElement).fontSize,
      );
      for (const box of numbers(parent)) {
        const style = getComputedStyle(box);
        const rect = box.getBoundingClientRect();
        expect(rect.height).toBeGreaterThanOrEqual(target);
        expect(rect.width).toBeGreaterThanOrEqual(2 * target);
        expect(parseFloat(style.fontSize)).toBeGreaterThanOrEqual(textSize - 2);
        expect(style.fontFamily).toContain("mono");
        expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(
          parseFloat(root.getPropertyValue("--control-radius")),
        );
      }
    });

    it("suit la taille du texte choisie dans les réglages, sans recouvrir le texte ni sortir", async () => {
      document.documentElement.style.setProperty("--text-size", "var(--text-size-larger)");
      try {
        const { parent } = await shown(300);
        const box = numbers(parent)[0] as HTMLElement;
        const line = (box.closest(".cm-line") as HTMLElement).getBoundingClientRect();
        const rect = box.getBoundingClientRect();
        expect(parseFloat(getComputedStyle(box).fontSize)).toBe(24);
        expect(rect.right).toBeLessThanOrEqual(line.left);
        expect(rect.left).toBeGreaterThanOrEqual(parent.getBoundingClientRect().left);
      } finally {
        document.documentElement.style.removeProperty("--text-size");
      }
    });

    it("garde un espace entre deux numéros d'entrées voisines, sans pousser les lignes", async () => {
      const { parent } = await shown();
      const [, second, third] = numbers(parent).map((n) => n.getBoundingClientRect());
      expect(second && third && third.top - second.bottom).toBeGreaterThanOrEqual(4);
      const firsts = [...parent.querySelectorAll<HTMLElement>(".entry-bar-first")];
      const [, two, three] = firsts.map((l) => l.getBoundingClientRect());
      const style = getComputedStyle(firsts[1] as HTMLElement);
      expect(two && three && three.top - two.top).toBeCloseTo(
        parseFloat(style.paddingTop) + parseFloat(style.lineHeight),
        0,
      );
    });

    it("ne décale pas le texte d'une entrée à l'autre, ni la barre", async () => {
      const { parent } = await shown();
      const firsts = [...parent.querySelectorAll<HTMLElement>(".entry-bar-first")];
      const lefts = firsts.map((l) => l.getBoundingClientRect().left);
      expect(new Set(lefts).size).toBe(1);
      const text = parent.querySelector(".entry-bar:not(.entry-bar-first)") as HTMLElement;
      expect(text.getBoundingClientRect().left).toBe(lefts[0]);
    });

    it("prend les couleurs du thème, clair et sombre", async () => {
      const { parent } = await shown();
      const box = numbers(parent)[0] as HTMLElement;
      const style = getComputedStyle(box);
      expect(style.borderTopWidth).toBe("1px");
      const light = style.borderTopColor;
      document.documentElement.setAttribute("data-appearance", "dark");
      try {
        expect(getComputedStyle(box).borderTopColor).not.toBe(light);
      } finally {
        document.documentElement.removeAttribute("data-appearance");
      }
    });
  });

  describe("saisie vocale dans la zone de saisie", () => {
    it("n'est disponible que si le cahier montre sa zone de saisie : pas pour une note, ni sans action d'ajout", () => {
      const { editor } = mount({ addEntry: async () => true });
      expect(editor.entryDictation.available()).toBe(false);
      editor.show("# Note\n");
      expect(editor.entryDictation.available()).toBe(false);
      editor.show(NOTEBOOK);
      expect(editor.entryDictation.available()).toBe(true);
      editor.show("# Autre note\n");
      expect(editor.entryDictation.available()).toBe(false);
      const bare = mount();
      bare.editor.show(NOTEBOOK);
      expect(bare.editor.entryDictation.available()).toBe(false);
    });

    it("écrit dans la zone de saisie, sans toucher au texte du cahier ni ajouter d'entrée", () => {
      const asked: string[] = [];
      const { parent, editor, changes } = mount({
        addEntry: async (text) => (asked.push(text), true),
      });
      editor.show(NOTEBOOK);
      const text = parent.querySelector("textarea") as HTMLTextAreaElement;
      const { entryDictation: voice } = editor;
      voice.begin();
      expect(document.activeElement).toBe(text);
      voice.provisional("un essai");
      expect(text.value).toBe("un essai");
      voice.fixed("Un essai.");
      voice.end();
      expect(text.value).toBe("Un essai.");
      expect(editor.content()).toBe(NOTEBOOK);
      expect(changes).toEqual([]);
      expect(asked).toEqual([]);
    });

    it("« Ajouter l'entrée » pendant la dictée ajoute ce qui est écrit, vide la zone, et la dictée continue sans répéter", async () => {
      const asked: string[] = [];
      const { parent, editor } = mount({ addEntry: async (text) => (asked.push(text), true) });
      editor.show(NOTEBOOK);
      const text = parent.querySelector("textarea") as HTMLTextAreaElement;
      const add = parent.querySelector(".notebook-entry button.primary") as HTMLButtonElement;
      const { entryDictation: voice } = editor;
      voice.begin();
      voice.provisional("première observation");
      add.click();
      await expect.poll(() => text.value).toBe("");
      expect(asked).toEqual(["première observation"]);
      voice.provisional("première observation et la suite");
      expect(text.value).toBe("et la suite");
      voice.end();
    });

    it("la zone de saisie qui disparaît arrête l'écoute", () => {
      const { editor } = mount({ addEntry: async () => true });
      editor.show(NOTEBOOK);
      editor.entryDictation.begin();
      editor.show("# Note\n");
      expect(editor.entryDictation.listening()).toBe(false);
    });
  });
});
