// « Annoter » lancé de l'extérieur de la colonne (palette, raccourci, menu natif, menu de la sélection) : Rust dit la
// cible de la sélection, la colonne ouvre la carte ; rien ne s'ouvre si la sélection ou la note a changé avant la réponse.
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import type { AnnotationTargetItem } from "../bridge";
import { createEditor } from "../editor/editor";
import type { Pane } from "../screens/note-pane";
import { createAnnotating } from "./annotating";

const TEXT = "# Note\nLe client a refusé le devis.\nFin.";
const NEW: AnnotationTargetItem = { kind: "new", from: 14, to: 20 };
/** Ce que dit un geste dont la sélection a changé avant qu'il aboutisse : jamais rien en silence. */
const CHANGED = "message [info] La sélection a changé : sélectionnez de nouveau le passage";

interface Options {
  /** La colonne ne s'annote pas (cahier, carte mentale, canvas, CRM, rien de montré). */
  available?: boolean;
  /** Le curseur est dans un passage annoté. */
  inPassage?: boolean;
}

/** Une colonne avec son vrai éditeur, un Rust qu'on fait répondre quand on veut, et ce que le panneau reçoit. */
function setup({ available = true, inPassage = false }: Options = {}) {
  const parent = document.createElement("div");
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => {});
  editor.show(TEXT);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  let note: string | null = "a.md";
  const heard: string[] = [];
  const pane = {
    editor,
    note: () => note,
    annotations: {
      available: () => available,
      begin: (from: number, to: number) => (heard.push(`début ${from} ${to}`), true),
      open: (id: string) => (heard.push(`ouvrir ${id}`), true),
      openAtCursor: () => (heard.push("ouvrir au curseur"), inPassage),
    },
  } as unknown as Pane;
  const requests: {
    asked: string;
    respond: (target: AnnotationTargetItem) => void;
    fail: (error: Error) => void;
  }[] = [];
  const annotating = createAnnotating({
    backend: {
      annotationTarget: (text, from, to) =>
        new Promise((resolve, reject) => {
          requests.push({
            asked: `${from}-${to} ${text === TEXT ? "texte" : "autre texte"}`,
            respond: resolve,
            fail: reject,
          });
        }),
    },
    columns: { activePane: () => pane },
    show: (message, kind) => heard.push(`message${kind ? ` [${kind}]` : ""} ${message}`),
    error: (error) => heard.push(`erreur ${(error as Error).message}`),
  });
  const select = (from: number, to: number) =>
    view?.dispatch({ selection: { anchor: from, head: to } });
  return {
    ...{ annotating, editor, pane, heard, requests, select },
    showOther: () => (note = "b.md"),
    showNone: () => (note = null),
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("« Annoter » sur la sélection de la colonne active", () => {
  it("demande à Rust la cible de la sélection, puis ouvre la carte neuve sur le passage que Rust rend", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    expect(t.requests.map((r) => r.asked)).toEqual(["12-22 texte"]);
    expect(t.heard).toEqual([]);
    t.requests[0]?.respond(NEW);
    await settle();
    expect(t.heard).toEqual(["début 14 20"]);
  });

  it("une sélection qui est exactement un passage annoté ouvre la carte de son annotation", async () => {
    const t = setup();
    t.select(14, 20);
    t.annotating.annotate();
    t.requests[0]?.respond({ kind: "annotated", id: "a-1111" });
    await settle();
    expect(t.heard).toEqual(["ouvrir a-1111"]);
  });

  it("un refus de Rust se dit par un message d'information, la raison venue du catalogue", async () => {
    const t = setup();
    t.select(12, 30);
    t.annotating.annotate();
    t.requests[0]?.respond({ kind: "refused", reason: "notInOneBlock" });
    await settle();
    expect(t.heard).toEqual(["message [info] Sélectionnez un passage dans un seul paragraphe"]);
  });

  it("sans sélection, ouvre l'annotation du passage où est le curseur, sans rien demander à Rust", () => {
    const t = setup({ inPassage: true });
    t.select(15, 15);
    t.annotating.annotate();
    expect(t.heard).toEqual(["ouvrir au curseur"]);
    expect(t.requests).toEqual([]);
  });

  it("sans sélection et hors d'un passage, dit de sélectionner d'abord un passage", () => {
    const t = setup();
    t.select(15, 15);
    t.annotating.annotate();
    expect(t.heard).toEqual([
      "ouvrir au curseur",
      "message [info] Sélectionnez d'abord un passage à annoter",
    ]);
    expect(t.requests).toEqual([]);
  });

  it("dans un contenu qui ne s'annote pas, dit pourquoi sans rien demander à Rust", () => {
    const t = setup({ available: false });
    t.select(12, 22);
    t.annotating.annotate();
    expect(t.heard).toEqual(["message [info] Seule une note ordinaire s'annote"]);
    expect(t.requests).toEqual([]);
  });

  it("sans note montrée, ne s'annote pas", () => {
    const t = setup();
    t.showNone();
    t.select(12, 22);
    t.annotating.annotate();
    expect(t.heard).toEqual(["message [info] Seule une note ordinaire s'annote"]);
  });

  it("une colonne sans panneau des annotations ne s'annote pas", () => {
    const t = setup();
    (t.pane as { annotations: null }).annotations = null;
    t.select(12, 22);
    t.annotating.annotate();
    expect(t.heard).toEqual(["message [info] Seule une note ordinaire s'annote"]);
  });

  it("une erreur de Rust est dite, et rien ne s'ouvre", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    t.requests[0]?.fail(new Error("Rust ne répond pas"));
    await settle();
    expect(t.heard).toEqual(["erreur Rust ne répond pas"]);
  });
});

describe("réponse tardive", () => {
  it("la sélection a changé avant la réponse : rien ne s'ouvre, un message dit de sélectionner de nouveau", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    t.select(12, 26);
    t.requests[0]?.respond(NEW);
    await settle();
    expect(t.heard).toEqual([CHANGED]);
  });

  it("le texte a changé avant la réponse : rien ne s'ouvre, un message le dit", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    t.editor.replaceRange(0, 0, "x");
    t.select(13, 23);
    t.requests[0]?.respond(NEW);
    await settle();
    expect(t.heard).toEqual([CHANGED]);
  });

  it("la colonne montre une autre note avant la réponse : rien ne s'ouvre, un message le dit", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    t.showOther();
    t.requests[0]?.respond(NEW);
    await settle();
    expect(t.heard).toEqual([CHANGED]);
  });

  it("deux demandes de suite, réponses inversées : seule la dernière ouvre quelque chose", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    t.annotating.annotate();
    t.requests[1]?.respond({ kind: "annotated", id: "a-2222" });
    t.requests[0]?.respond(NEW);
    await settle();
    expect(t.heard).toEqual(["ouvrir a-2222"]);
  });

  it("un refus arrivé après un changement de sélection ne dit pas ce refus, mais que la sélection a changé", async () => {
    const t = setup();
    t.select(12, 22);
    t.annotating.annotate();
    t.select(3, 3);
    t.requests[0]?.respond({ kind: "refused", reason: "code" });
    await settle();
    expect(t.heard).toEqual([CHANGED]);
  });
});

describe("ce que la palette et le menu natif savent sans demander à Rust", () => {
  it("rien à dire sur une colonne qui s'annote avec une sélection", () => {
    const t = setup();
    t.select(12, 22);
    expect(t.annotating.unavailable()).toBeNull();
  });

  it("dit que le contenu ne s'annote pas, avant de parler de la sélection", () => {
    const t = setup({ available: false });
    t.select(3, 3);
    expect(t.annotating.unavailable()).toBe("Seule une note ordinaire s'annote");
  });

  it("dit qu'aucun passage n'est sélectionné quand le curseur est seul", () => {
    const t = setup();
    t.select(3, 3);
    expect(t.annotating.unavailable()).toBe("Sélectionnez d'abord un passage à annoter");
  });
});

describe("le choix « Annoter » du menu de la sélection", () => {
  it("n'existe pas dans un contenu qui ne s'annote pas, sans rien demander à Rust", async () => {
    const t = setup({ available: false });
    t.select(12, 22);
    await expect(t.annotating.entry(t.pane)).resolves.toBeNull();
    expect(t.requests).toEqual([]);
  });

  it("une cible neuve donne un choix actif, avec son icône, son raccourci et sans bulle ; le choix ouvre la carte", async () => {
    const t = setup();
    t.select(12, 22);
    const asking = t.annotating.entry(t.pane);
    t.requests[0]?.respond(NEW);
    const entry = await asking;
    expect(entry).toMatchObject({
      label: "Annoter",
      icon: "annotate",
      shortcut: "Cmd+Maj+M",
      separatorBefore: true,
    });
    expect(entry?.disabled).toBeUndefined();
    expect(entry?.help).toBeUndefined();
    entry?.run();
    expect(t.heard).toEqual(["début 14 20"]);
  });

  it("une annotation existante donne un choix actif qui ouvre sa carte", async () => {
    const t = setup();
    t.select(14, 20);
    const asking = t.annotating.entry(t.pane);
    t.requests[0]?.respond({ kind: "annotated", id: "a-1111" });
    (await asking)?.run();
    expect(t.heard).toEqual(["ouvrir a-1111"]);
  });

  it("un refus donne un choix grisé dont la raison est la bulle d'aide, et qui ne fait rien", async () => {
    const t = setup();
    t.select(12, 30);
    const asking = t.annotating.entry(t.pane);
    t.requests[0]?.respond({ kind: "refused", reason: "overlap" });
    const entry = await asking;
    expect(entry?.disabled).toBe(true);
    expect(entry?.help).toBe("Ce passage recoupe un passage déjà annoté");
    entry?.run();
    expect(t.heard).toEqual([]);
  });

  it("la sélection a changé avant la réponse : pas de choix", async () => {
    const t = setup();
    t.select(12, 22);
    const asking = t.annotating.entry(t.pane);
    t.select(3, 8);
    t.requests[0]?.respond(NEW);
    await expect(asking).resolves.toBeNull();
  });

  it("la sélection a changé entre l'ouverture du menu et le choix : rien ne s'ouvre, un message le dit", async () => {
    const t = setup();
    t.select(12, 22);
    const asking = t.annotating.entry(t.pane);
    t.requests[0]?.respond(NEW);
    const entry = await asking;
    t.select(3, 8);
    entry?.run();
    expect(t.heard).toEqual([CHANGED]);
  });

  it("une erreur de Rust est dite, et le menu n'a pas ce choix", async () => {
    const t = setup();
    t.select(12, 22);
    const asking = t.annotating.entry(t.pane);
    t.requests[0]?.fail(new Error("Rust ne répond pas"));
    await expect(asking).resolves.toBeNull();
    expect(t.heard).toEqual(["erreur Rust ne répond pas"]);
  });
});
