import { EditorView } from "@codemirror/view";
import { detailText } from "../bridge/error-message";
import { describe, expect, it } from "vitest";
import type { AssistantStatus, ProposalItem } from "../bridge";
import { createEditor } from "../editor/editor";
import type { Pane } from "../screens/note-pane";
import { createWritingAssistant } from "./writing-assistant";

const SELECTION_CHANGED =
  "Le texte sélectionné a changé pendant la demande : la note n'a pas été modifiée";
const NOT_ANSWERING = "l'assistant d'écriture ne répond pas";

const TEXT = "# Note\nUne fote ici.\nFin.";

interface Options {
  /** La réponse de Rust sur l'assistant. */
  status?: AssistantStatus | Error;
}

/** Une colonne et son vrai éditeur, l'aide à l'écriture branchée sur un Rust qu'on fait répondre. */
function setup({ status = { kind: "available" } }: Options = {}) {
  const dialog = document.createElement("dialog");
  const parent = document.createElement("div");
  document.body.replaceChildren(parent, dialog);
  const changes: string[] = [];
  const editor = createEditor(parent, (content) => changes.push(content));
  editor.show(TEXT);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  let note: string | null = "a.md";
  const pane = { editor, note: () => note } as unknown as Pane;
  const heard: string[] = [];
  let answer: (proposal: ProposalItem) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const assistant = createWritingAssistant({
    backend: {
      assistantStatus: () =>
        status instanceof Error ? Promise.reject(status) : Promise.resolve(status),
      proposeRewriting: (action, selection) => {
        heard.push(`demander ${action} « ${selection} »`);
        return new Promise((resolve, reject) => ((answer = resolve), (fail = reject)));
      },
    },
    columns: { activePane: () => pane },
    layout: { confirmation: dialog },
    show: (message, kind) => heard.push(`message${kind ? ` [${kind}]` : ""} ${message}`),
    error: (error) => heard.push(`erreur ${(error as Error).message}`),
  });
  const select = (from: number, to: number) =>
    view?.dispatch({ selection: { anchor: from, head: to } });
  const content = parent.querySelector(".cm-content") as HTMLElement;
  const button = (text: string) =>
    [...dialog.querySelectorAll<HTMLButtonElement>("button")].find(
      (b) => b.textContent === text,
    ) as HTMLButtonElement;
  return {
    ...{ assistant, editor, dialog, heard, changes, select, button, content },
    answer: (text = "Une faute ici.") => answer({ text, differences: [] }),
    fail: (message: string) => fail(new Error(message)),
    showOther: () => (note = "b.md"),
    showNone: () => (note = null),
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
describe("aide à l'écriture", () => {
  it("demande à Rust de corriger la sélection et montre sa proposition sans toucher à la note", async () => {
    const t = setup();
    t.select(7, 20);
    t.assistant.propose("correct");
    expect(t.heard).toEqual(["demander correct « Une fote ici. »"]);
    expect(t.dialog.open).toBe(true);
    t.answer();
    await settle();
    expect(t.editor.content()).toBe(TEXT);
    expect(t.changes).toEqual([]);
  });

  it("« Remplacer » met la proposition à la place de la sélection, comme une frappe", async () => {
    const t = setup();
    t.select(7, 20);
    t.assistant.propose("correct");
    t.answer();
    await settle();
    t.button("Remplacer").click();
    await expect.poll(() => t.editor.content()).toBe("# Note\nUne faute ici.\nFin.");
    expect(t.changes).toEqual(["# Note\nUne faute ici.\nFin."]);
    expect(t.content.contains(document.activeElement)).toBe(true);
  });

  it("« Insérer dessous » ajoute la proposition sous la sélection, après une ligne vide", async () => {
    const t = setup();
    t.select(7, 15);
    t.assistant.propose("summarize");
    t.answer("Résumé.");
    await settle();
    t.button("Insérer dessous").click();
    await expect.poll(() => t.editor.content()).toBe("# Note\nUne fote ici.\n\nRésumé.\nFin.");
  });

  it("« Annuler » laisse la note telle quelle", async () => {
    const t = setup();
    t.select(7, 20);
    t.assistant.propose("rephrase");
    t.answer();
    await settle();
    t.button("Annuler").click();
    await expect.poll(() => t.dialog.open).toBe(false);
    expect(t.editor.content()).toBe(TEXT);
    expect(t.changes).toEqual([]);
  });

  it("ne change rien si le texte sélectionné a changé pendant la demande", async () => {
    const t = setup();
    t.select(7, 20);
    t.assistant.propose("correct");
    t.editor.replaceRange(7, 10, "Cette");
    t.answer();
    await settle();
    t.button("Remplacer").click();
    await expect.poll(() => t.heard).toContain(`message [warning] ${SELECTION_CHANGED}`);
    expect(t.editor.content()).toBe("# Note\nCette fote ici.\nFin.");
  });

  it("ne change rien si la colonne montre une autre note entre-temps", async () => {
    const t = setup();
    t.select(7, 20);
    t.assistant.propose("correct");
    t.showOther();
    t.answer();
    await settle();
    t.button("Insérer dessous").click();
    await expect.poll(() => t.heard).toContain(`message [warning] ${SELECTION_CHANGED}`);
    expect(t.editor.content()).toBe(TEXT);
  });

  it("une demande en échec dit pourquoi et laisse la note telle quelle", async () => {
    const t = setup();
    t.select(7, 20);
    t.assistant.propose("correct");
    t.fail("le modèle d'Apple a refusé de traiter ce texte");
    await expect
      .poll(() => t.heard)
      .toContain("erreur le modèle d'Apple a refusé de traiter ce texte");
    expect(t.dialog.open).toBe(false);
    expect(t.editor.content()).toBe(TEXT);
  });

  it("sans sélection, demande de sélectionner d'abord le texte", () => {
    const t = setup();
    t.select(3, 3);
    t.assistant.propose("rephrase");
    expect(t.heard).toEqual(["message [info] Sélectionnez d'abord le texte à reformuler"]);
    expect(t.dialog.open).toBe(false);
  });

  it("une sélection faite seulement d'espaces compte comme aucune", () => {
    const t = setup();
    t.editor.replaceRange(0, 0, "   ");
    t.select(0, 3);
    t.assistant.propose("correct");
    expect(t.heard).toEqual(["message [info] Sélectionnez d'abord le texte à corriger"]);
  });

  it("sans note montrée, ne fait rien", () => {
    const t = setup();
    t.select(7, 20);
    t.showNone();
    t.assistant.propose("correct");
    expect(t.heard).toEqual([]);
  });

  it("sur un Mac où l'assistant ne peut pas répondre, dit pourquoi sans rien demander", async () => {
    const t = setup({
      status: { kind: "unavailable", text: detailText("Apple Intelligence n'est pas activé") },
    });
    await expect(t.assistant.status).resolves.toEqual({
      kind: "unavailable",
      text: detailText("Apple Intelligence n'est pas activé"),
    });
    t.select(7, 20);
    t.assistant.propose("correct");
    expect(t.heard).toEqual(["message [error] Apple Intelligence n'est pas activé"]);
  });

  it("un assistant qui ne répond pas compte comme indisponible, l'erreur signalée", async () => {
    const t = setup({ status: new Error("fil arrêté") });
    await expect(t.assistant.status).resolves.toEqual({
      kind: "unavailable",
      text: detailText(NOT_ANSWERING),
    });
    t.select(7, 20);
    t.assistant.propose("correct");
    expect(t.heard).toEqual(["erreur fil arrêté", `message [error] ${NOT_ANSWERING}`]);
  });
});
