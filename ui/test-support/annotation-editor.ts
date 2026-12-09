// Un éditeur pour les tests d'écran des gestes d'annotation : la lecture rend tout de suite ce que rend Rust, les
// gestes attendent la réponse du test (`delayedCommands`), et chaque texte signalé comme tapé est gardé.
import { EditorView } from "@codemirror/view";
import { createEditor } from "../src/editor/editor";
import type { AnnotationsOf } from "../src/editor/annotations";
import { delayedCommands, type PendingCommand } from "./annotation-commands";
import { annotationsOf, annotationsShown } from "./annotations-read";
import "../src/theme.css";
import "../src/style.css";

export async function mountGestures(
  content: string,
  readAnnotations: AnnotationsOf = annotationsOf,
) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.width = "700px";
  parent.style.height = "300px";
  document.body.replaceChildren(parent);
  const { commands, requests } = delayedCommands();
  /** Chaque texte que l'éditeur signale comme tapé (à enregistrer). */
  const typed: string[] = [];
  const editor = createEditor(parent, (text) => typed.push(text), {
    readAnnotations,
    annotationCommands: commands,
  });
  editor.show(content);
  const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement);
  if (!view) throw new Error("éditeur introuvable");
  await annotationsShown();
  return { parent, editor, view, requests, typed };
}

/** La dernière demande de geste. */
export function lastCommand(requests: PendingCommand[]): PendingCommand {
  const found = requests.at(-1);
  if (!found) throw new Error("aucune demande de geste");
  return found;
}

/** Les passages surlignés de cette classe, dans l'ordre du texte. */
export const marked = (parent: HTMLElement, className: string) =>
  [...parent.querySelectorAll(`.${className}`)].map((element) => element.textContent);

/** Tape `text` en `at`, comme l'utilisateur. */
export function type(view: EditorView, at: number, text: string) {
  view.dispatch({ changes: { from: at, insert: text }, userEvent: "input.type" });
}

/** Efface de `from` à `to`, comme l'utilisateur. */
export function erase(view: EditorView, from: number, to: number) {
  view.dispatch({ changes: { from, to }, userEvent: "delete" });
}
