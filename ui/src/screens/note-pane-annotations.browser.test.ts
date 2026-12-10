// Le panneau des annotations dans une vraie colonne : montré pour une note qu'on écrit, caché sinon, l'annotation en
// attente validée avant de quitter la note (autre onglet, colonne fermée), deux colonnes sur la même note.
import { EditorView } from "@codemirror/view";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  annotatedOutcome,
  delayedCommands,
  removedOutcome,
} from "../../test-support/annotation-commands";
import { lastCommand } from "../../test-support/annotation-editor";
import { annotationsOf } from "../../test-support/annotations-read";
import { fakeBackend, manualScheduler } from "../../test-support/pane-fixture";
import type { Columns } from "../state/columns";
import { type ColumnParts, createColumnsView } from "./columns-view";
import { createPane, type Pane } from "./note-pane";
import { createSharedNotes } from "./shared-notes";
import "../theme.css";
import "../style.css";

const NOTE = "# A\n\nLe ==client==[^a-1111] a refusé hier.\n\n[^a-1111]: Prix ?\n";
const PLAIN = "# B\n\nLe client a refusé hier.\n";
const NOTEBOOK = "---\ntype: cahier-de-recherche\n---\n# Levures\n\n- 09:00 - un\n";
const noop = () => {};

/** Laisse passer les réponses déjà données et ce que la colonne remet après la mise à jour de l'éditeur. */
const settled = async () => {
  for (let turn = 0; turn < 3; turn++) await new Promise<void>((r) => setTimeout(r, 0));
};

/** `count` colonnes posées par l'écran des colonnes, sur un espace de travail en mémoire. */
function mount(count = 1, notes: Record<string, string> = { "a.md": NOTE, "b.md": PLAIN }) {
  const main = document.createElement("main");
  main.className = "editor";
  main.style.cssText = "width:1200px;height:600px";
  const container = document.createElement("div");
  container.className = "columns";
  main.append(container);
  document.body.replaceChildren(main);
  const fake = fakeBackend(notes);
  const timer = manualScheduler();
  const shared = createSharedNotes({
    backend: fake.backend,
    scheduler: timer.scheduler,
    events: { saved: noop, titled: noop, deleted: noop, error: noop },
  });
  const { commands, requests } = delayedCommands();
  const panes: Pane[] = [];
  const parts: ColumnParts[] = [];
  const view = createColumnsView(container, {
    created: (_, created) => {
      parts.push(created);
      panes.push(
        createPane(created, {
          backend: fake.backend,
          shared,
          events: { openNote: noop, openLink: noop, error: noop },
          resolveImage: (src) => src,
          annotations: {
            readAnnotations: annotationsOf,
            annotateSelection: commands.annotate,
            changeAnnotation: commands.change,
            removeAnnotation: commands.remove,
          },
        }),
      );
    },
    ...{ removed: noop, activate: noop, split: noop, resize: noop, activateTab: noop },
    ...{ closeTab: noop, closeOtherTabs: noop, closeColumnTabs: noop, placeTab: noop },
    ...{ printNote: noop, copyNote: noop, copyMarkdown: noop, showHistory: noop },
    ...{ dropTab: noop, command: noop },
  });
  const columns: Columns = {
    list: Array.from({ length: count }, (_, id) => ({ id, tabs: [], activeTab: null, width: 1 })),
    active: 0,
    nextId: count,
  };
  view.render(columns);
  const zone = (index = 0) => parts[index]?.annotations as HTMLElement;
  const cardsIn = (index = 0) => [...zone(index).querySelectorAll<HTMLElement>(".annotation-card")];
  const editorView = (index = 0) =>
    EditorView.findFromDOM(
      parts[index]?.element.querySelector(".cm-editor") as HTMLElement,
    ) as EditorView;
  return { panes, parts, zone, cardsIn, editorView, requests, notes: fake.notes, timer, fake };
}

const press = (target: Element, key: string, modifiers: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers }),
  );

const write = (field: HTMLTextAreaElement, text: string) => {
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
};

describe("le panneau des annotations d'une colonne", () => {
  it("est montré pour une note qu'on écrit, avec ses cartes, et caché pour une colonne vide", async () => {
    const { panes, zone, cardsIn } = mount();
    const pane = panes[0] as Pane;
    await settled();
    expect(zone().hidden).toBe(true);
    await pane.load("a.md");
    await settled();
    expect(zone().hidden).toBe(false);
    expect(cardsIn().map((card) => card.dataset["annotation"])).toEqual(["a-1111"]);
    await pane.load(null);
    await settled();
    expect(zone().hidden).toBe(true);
  });

  it("est caché pour un cahier de recherche, qu'on n'écrit pas dans l'éditeur", async () => {
    const { panes, zone } = mount(1, { "c.md": NOTEBOOK });
    await (panes[0] as Pane).load("c.md");
    await settled();
    expect(zone().hidden).toBe(true);
  });

  it("revient à « pas encore lu » au changement de note, puis montre la nouvelle", async () => {
    const { panes, zone, cardsIn } = mount();
    const pane = panes[0] as Pane;
    await pane.load("a.md");
    await settled();
    const loading = pane.load("b.md");
    await loading;
    expect(cardsIn()).toHaveLength(0);
    await settled();
    expect(zone().hidden).toBe(false);
    expect(zone().querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(false);
  });

  it("valide l'annotation en attente avant de quitter la note, et l'enregistre dans celle-ci", async () => {
    const { panes, zone, requests, notes } = mount();
    const pane = panes[0] as Pane;
    await pane.load("b.md");
    await settled();
    const from = PLAIN.indexOf("client");
    expect(pane.annotations?.begin(from, from + 6)).toBe(true);
    await settled();
    write(zone().querySelector(".annotation-input") as HTMLTextAreaElement, "Qui ?");
    const leaving = pane.load("a.md");
    await settled();
    const asked = lastCommand(requests);
    expect(asked).toMatchObject({ name: "annotate", from, remark: "Qui ?" });
    asked.respond(annotatedOutcome(PLAIN, from, from + 6, "a-2222", "Qui ?"));
    await leaving;
    await settled();
    expect(notes["b.md"]).toBe(
      "# B\n\nLe ==client==[^a-2222] a refusé hier.\n\n[^a-2222]: Qui ?\n",
    );
    expect(pane.editor.content()).toBe(NOTE);
  });

  it("valide l'annotation en attente à la fermeture de la colonne, puis la ferme", async () => {
    const { panes, zone, requests, notes } = mount();
    const pane = panes[0] as Pane;
    await pane.load("b.md");
    await settled();
    const from = PLAIN.indexOf("client");
    pane.annotations?.begin(from, from + 6);
    await settled();
    write(zone().querySelector(".annotation-input") as HTMLTextAreaElement, "Qui ?");
    pane.destroy();
    await settled();
    lastCommand(requests).respond(annotatedOutcome(PLAIN, from, from + 6, "a-2222", "Qui ?"));
    await settled();
    expect(notes["b.md"]).toContain("[^a-2222]: Qui ?");
    expect(zone().childElementCount).toBe(0);
  });

  it("ferme sans attendre une colonne sans annotation en attente", async () => {
    const { panes, zone } = mount();
    const pane = panes[0] as Pane;
    await pane.load("a.md");
    await settled();
    pane.destroy();
    expect(zone().childElementCount).toBe(0);
  });

  it("au clavier : Échap puis Tab passe du texte à « Masquer les annotations », puis à la première carte ; Maj+Tab y revient", async () => {
    const { panes, cardsIn, editorView } = mount();
    await (panes[0] as Pane).load("a.md");
    await settled();
    editorView().focus();
    // CodeMirror ne laisse Tab quitter l'éditeur que dans les 2 s qui suivent Échap (horloge Date.now) : sur une machine
    // chargée, la touche Tab envoyée par le navigateur de test arrivait parfois plus tard. L'horloge est figée le temps
    // des deux touches : le test vérifie le chemin au clavier, pas la vitesse de la frappe.
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await userEvent.keyboard("{Escape}{Tab}");
    } finally {
      vi.useRealTimers();
    }
    expect(document.activeElement?.classList.contains("annotations-hide")).toBe(true);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(cardsIn()[0]);
    await userEvent.keyboard("{Shift>}{Tab}{Tab}{/Shift}");
    expect(editorView().hasFocus).toBe(true);
  });

  it("deux colonnes sur la même note : la carte en modification de l'une se ferme quand l'autre supprime l'annotation", async () => {
    const { panes, cardsIn, zone, requests, editorView } = mount(2);
    await (panes[0] as Pane).load("a.md");
    await (panes[1] as Pane).load("a.md");
    await settled();
    (cardsIn(1)[0]?.querySelector(".annotation-text") as HTMLElement).click();
    expect(zone(1).querySelector(".annotation-input")).not.toBeNull();
    (cardsIn(0)[0]?.querySelector(".annotation-delete") as HTMLButtonElement).click();
    lastCommand(requests).respond(removedOutcome(NOTE, "a-1111"));
    await settled();
    expect(editorView(1).state.doc.toString()).toBe("# A\n\nLe client a refusé hier.\n");
    expect(cardsIn(1)).toHaveLength(0);
    expect(zone(1).querySelector(".annotation-input")).toBeNull();
  });
});

describe("annoter pendant une relecture de la note (réponses de Rust retardées ou inversées)", () => {
  /** La note changée ailleurs pendant que la colonne annote : seul son titre change, le passage annoté reste. */
  const ELSEWHERE = NOTE.replace("# A", "# A bis");
  const from = NOTE.indexOf("refusé");
  const shift = ELSEWHERE.length - NOTE.length;

  /** La colonne montre `a.md`, son annotation en attente sur « refusé », le texte « Quand ? » écrit dans sa carte. */
  async function pending() {
    const mounted = mount();
    const pane = mounted.panes[0] as Pane;
    await pane.load("a.md");
    await settled();
    pane.annotations?.begin(from, from + "refusé".length);
    await settled();
    write(mounted.zone().querySelector(".annotation-input") as HTMLTextAreaElement, "Quand ?");
    return { ...mounted, pane, input: () => mounted.zone().querySelector(".annotation-input") };
  }

  it("garde l'annotation en attente, et son texte, quand la relecture arrive pendant qu'on l'écrit", async () => {
    const { pane, input, requests, notes, fake } = await pending();
    const open = fake.hold("lire a.md");
    const following = pane.followDisk();
    notes["a.md"] = ELSEWHERE;
    open();
    await following;
    await settled();
    expect(pane.editor.content()).toBe(ELSEWHERE);
    expect((input() as HTMLTextAreaElement | null)?.value).toBe("Quand ?");
    press(input() as HTMLTextAreaElement, "Enter", { metaKey: true });
    await settled();
    expect(lastCommand(requests)).toMatchObject({
      name: "annotate",
      text: ELSEWHERE,
      from: from + shift,
      to: from + shift + "refusé".length,
      remark: "Quand ?",
    });
  });

  it("la carte en attente cite le passage relu quand la relecture le change, sans perdre son texte ni le focus", async () => {
    const { pane, input, zone, notes } = await pending();
    notes["a.md"] = NOTE.replace("refusé", "réfuté");
    await pane.followDisk();
    await settled();
    const card = zone().querySelector(".annotation-card-pending") as HTMLElement;
    expect(card.querySelector(".annotation-quote")?.textContent).toContain("réfuté");
    expect(card.getAttribute("aria-label")).toContain("réfuté");
    expect(input()?.getAttribute("aria-label")).toContain("réfuté");
    expect((input() as HTMLTextAreaElement).value).toBe("Quand ?");
    expect(document.activeElement).toBe(input());
  });

  it("écrit l'annotation validée quand la relecture arrive avant la réponse de Rust", async () => {
    const { pane, input, requests, notes, cardsIn } = await pending();
    press(input() as HTMLTextAreaElement, "Enter", { metaKey: true });
    await settled();
    const first = lastCommand(requests);
    notes["a.md"] = ELSEWHERE;
    await pane.followDisk();
    await settled();
    first.respond(annotatedOutcome(NOTE, from, from + 6, "a-2222", "Quand ?"));
    await settled();
    const second = lastCommand(requests);
    expect(second).toMatchObject({ name: "annotate", text: ELSEWHERE, from: from + shift });
    second.respond(
      annotatedOutcome(ELSEWHERE, from + shift, from + shift + 6, "a-2222", "Quand ?"),
    );
    await settled();
    await settled();
    expect(pane.editor.content()).toContain("==refusé==[^a-2222]");
    expect(cardsIn().map((card) => card.dataset["annotation"])).toEqual(["a-1111", "a-2222"]);
  });

  it("ne remontre pas une version du disque lue avant que l'annotation y soit enregistrée", async () => {
    const { pane, input, requests, notes, fake, timer } = await pending();
    press(input() as HTMLTextAreaElement, "Enter", { metaKey: true });
    await settled();
    lastCommand(requests).respond(annotatedOutcome(NOTE, from, from + 6, "a-2222", "Quand ?"));
    await settled();
    const annotated = pane.editor.content();
    // La lecture part avant l'enregistrement et rend la version d'avant ; sa réponse arrive après.
    let answer = () => {};
    const late = new Promise<void>((resolve) => (answer = resolve));
    const { readNote } = fake.backend;
    Object.assign(fake.backend, {
      readNote: (path: string) => {
        const before = readNote(path);
        Object.assign(fake.backend, { readNote });
        return late.then(() => before);
      },
    });
    const following = pane.followDisk();
    timer.fire();
    await settled();
    expect(notes["a.md"]).toBe(annotated);
    answer();
    await following;
    await settled();
    expect(pane.editor.content()).toBe(annotated);
  });

  it("garde ouverte la carte en modification d'une annotation que la relecture ne touche pas", async () => {
    const { panes, zone, cardsIn, notes } = mount();
    const pane = panes[0] as Pane;
    await pane.load("a.md");
    await settled();
    (cardsIn()[0]?.querySelector(".annotation-text") as HTMLElement).click();
    write(zone().querySelector(".annotation-input") as HTMLTextAreaElement, "Prix ou délai ?");
    const shown: number[] = [];
    const watching = new MutationObserver(() => shown.push(cardsIn().length));
    watching.observe(zone(), { childList: true, subtree: true });
    notes["a.md"] = ELSEWHERE;
    await pane.followDisk();
    await settled();
    watching.disconnect();
    expect((zone().querySelector(".annotation-input") as HTMLTextAreaElement | null)?.value).toBe(
      "Prix ou délai ?",
    );
    expect(shown).not.toContain(0);
  });
});
