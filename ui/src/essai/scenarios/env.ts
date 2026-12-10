// Essai de l'application réelle (fiche 0054) : ce que les scénarios reçoivent de l'application, et leurs
// outils de mesure dans la vraie fenêtre. Rien ici n'existe dans l'application livrée.
import { EditorView } from "@codemirror/view";
import { invoke } from "@tauri-apps/api/core";
import type * as Bridge from "../../bridge";
import type { WorkspaceInfo } from "../../bridge";
import type { Pixels } from "../png";
import { messageOf } from "../runner";
import { pause, until } from "../wait";

/** Ce que l'application donne à l'essai : le vrai pont, et de quoi ouvrir et exporter comme l'utilisateur. */
export interface Env {
  readonly bridge: typeof Bridge;
  /** Ouvre la note (ou le canvas, ou la carte mentale) dans la colonne active. */
  readonly open: (path: string) => void;
  /** Montre l'espace de travail ouvert par Rust dans les listes de l'interface. */
  readonly showWorkspace: (info: WorkspaceInfo) => Promise<void>;
  /** « Canvas : exporter en image » de la colonne active. */
  readonly exportCanvasImage: () => Promise<void>;
  /** Le dossier de l'espace de travail temporaire de l'essai. */
  readonly directory: string;
  /** Ce que les scénarios se passent l'un à l'autre (le canvas fait par le premier, par exemple). */
  readonly shared: { canvas?: string };
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Les espaces de travail de l'essai, sous le dossier donné par l'environnement. */
export const notesFolder = (env: Env) => `${env.directory}/notes`;
export const searchFolder = (env: Env) => `${env.directory}/recherche`;

/** Le PNG de l'essai, lu sur le disque. */
export async function fixtureImage(env: Env): Promise<Uint8Array> {
  const bytes = await readDisk(`${notesFolder(env)}/Fixtures/image.png`);
  if (bytes === null) throw new Error("le PNG de l'essai est introuvable dans l'espace de travail");
  return bytes;
}

export function rectOf(element: Element): Rect {
  const box = element.getBoundingClientRect();
  return { x: box.left, y: box.top, width: box.width, height: box.height };
}

export const centreOf = (rect: Rect) => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

/** Ce que le pointeur trouve au centre de l'élément (« balise.classe < parent.classe »), pour dire ce qui le recouvre. */
export function coverOf(element: Element): string {
  const at = centreOf(rectOf(element));
  const hit = document.elementFromPoint(at.x, at.y);
  const name = (node: Element | null) =>
    node === null
      ? "rien"
      : `${node.tagName.toLowerCase()}.${String(node.className).trim().replace(/\s+/g, ".")}`;
  return `en ${Math.round(at.x)},${Math.round(at.y)} : ${name(hit)} < ${name(hit?.parentElement ?? null)}`;
}

export function pointer(target: EventTarget, type: string, at: { x: number; y: number }): void {
  const init = { bubbles: true, button: 0, clientX: at.x, clientY: at.y, pointerId: 1 };
  target.dispatchEvent(new PointerEvent(type, init));
}

export const find = <T extends Element>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector);

export const findAll = <T extends Element>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
];

/** Le bouton de la fenêtre qui porte ce nom accessible. */
export const buttonNamed = (name: string, root: ParentNode = document) =>
  find<HTMLButtonElement>(`button[aria-label="${name}"]`, root);

/** Le contenu d'un fichier du disque, lu par Rust (jamais par le protocole des fichiers qu'on teste par ailleurs). */
export async function readDisk(path: string): Promise<Uint8Array | null> {
  try {
    const encoded = await invoke<string>("essai_read_file", { path });
    return Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Une note neuve dans `folder`, écrite avec `text` par le vrai pont ; rend son chemin (qui suit le titre). */
export async function noteWith(env: Env, folder: string, text: string): Promise<string> {
  const note = await env.bridge.createNote(folder);
  const read = await env.bridge.readNote(note.path);
  return (await env.bridge.saveNote(note.path, text, read.fingerprint)).path;
}

/** Les titres des onglets de la fenêtre. */
export const tabTitles = () => findAll(".tab .tab-title").map((tab) => tab.textContent ?? "");

/** Le contenu d'un fichier du disque en texte, ou `null` s'il manque. */
export async function readText(path: string): Promise<string | null> {
  const bytes = await readDisk(path);
  return bytes === null ? null : new TextDecoder().decode(bytes);
}

/**
 * Écrit un fichier sur le disque comme une autre application (le Finder qui dépose un fichier), sans passer par
 * l'application : son suivi des fichiers doit le voir seul. Dossiers créés au besoin.
 */
export async function writeDisk(path: string, content: string | Uint8Array): Promise<void> {
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  await invoke<null>("essai_write_file", { path, content: btoa(binary) });
}

/** Les noms de ce que contient un dossier du disque (cachés compris, dans l'ordre), ou `null` s'il manque. */
export async function listDisk(path: string): Promise<string[] | null> {
  try {
    return await invoke<string[]>("essai_list_folder", { path });
  } catch {
    return null;
  }
}

/** L'éditeur de la colonne active (ou le premier de la fenêtre). */
export function activeView(): EditorView | null {
  const element = find<HTMLElement>(".column.active .cm-editor") ?? find<HTMLElement>(".cm-editor");
  return element === null ? null : EditorView.findFromDOM(element);
}

/**
 * Tape `text` touche après touche à la position du curseur, chaque touche donnée à CodeMirror comme il donne une frappe
 * (`input.type`) : dans la fenêtre de l'essai, l'insertion de texte de WebKit (`insertText`) n'arrive pas jusqu'à l'éditeur.
 */
export async function typeText(view: EditorView, text: string, keyMs: number): Promise<void> {
  view.focus();
  for (const char of text) {
    const at = view.state.selection.main.head;
    view.dispatch({
      changes: { from: at, insert: char },
      selection: { anchor: at + char.length },
      userEvent: "input.type",
    });
    await pause(keyMs);
  }
}

/** Une touche avec Cmd et Maj, donnée à `target` comme le clavier. */
export function commandShift(target: EventTarget, key: string, code: string): void {
  const init = { key, code, metaKey: true, shiftKey: true, bubbles: true, cancelable: true };
  target.dispatchEvent(new KeyboardEvent("keydown", init));
}

/** La palette (Cmd+Maj+P) : `search` tapé, puis le choix qui contient `entry` cliqué. */
export async function fromPalette(search: string, entry: string, wait: number): Promise<void> {
  commandShift(activeView()?.contentDOM ?? document.body, "P", "KeyP");
  const input = await until("la palette", () => find<HTMLInputElement>(".picker-input"), wait);
  input.value = search;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  const option = await until(
    `« ${entry} » dans la palette`,
    () => findAll<HTMLElement>(".picker-option").find((o) => o.textContent?.includes(entry)),
    wait,
  );
  option.click();
}

/** Un clic droit au centre de l'élément, comme l'utilisateur. */
export function rightClick(target: Element): void {
  const at = centreOf(rectOf(target));
  const init = { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y };
  target.dispatchEvent(new MouseEvent("contextmenu", init));
}

/** Le choix du menu ouvert qui porte ce libellé, s'il est là et actif. */
export const menuChoice = (text: string) =>
  findAll<HTMLButtonElement>(".context-menu button").find(
    (entry) => entry.querySelector(".context-menu-label")?.textContent === text && !entry.disabled,
  );

/** Les textes des messages que la fenêtre montre en ce moment, un par message. */
export const messageTexts = () =>
  findAll(".status .toast").map((toast) => (toast.textContent ?? "").trim());

/** L'image que la fenêtre charge à `address` : sa taille réelle, ou `null` si elle ne se charge pas. */
export function loadedImage(address: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve(null);
    image.src = address;
  });
}

/** Au-delà, les messages sont coupés : le rapport reste lisible. */
const MESSAGES_LIMIT = 300;

/** Ce que la fenêtre dit à l'utilisateur en ce moment (notifications, barre d'état) : la raison d'un échec silencieux. */
export function shownMessages(): string {
  const texts = findAll(".status, .toast, [role=alert]").map((e) => (e.textContent ?? "").trim());
  return [...new Set(texts.filter((text) => text !== ""))].join(" | ").slice(0, MESSAGES_LIMIT);
}

/** Fait `action` ; son erreur dit à quelle étape elle est arrivée. */
export async function step<T>(name: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    throw new Error(`${name} : ${messageOf(error)}`, { cause: error });
  }
}

/** Les pixels d'un PNG, décodés par la fenêtre. */
export async function pixelsOf(bytes: Uint8Array): Promise<Pixels> {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: "image/png" }));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context?.drawImage(bitmap, 0, 0);
  const data = context?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? [];
  return { width: bitmap.width, height: bitmap.height, data };
}

/** Donne le fichier que rendra la prochaine fenêtre d'enregistrement. */
export const setExportDestination = (path: string) =>
  invoke<null>("essai_set_destination", { path });

/** Un bouton de la barre du canvas, « déposé » en `at` comme par un glissement de souris. */
export function dropFromBar(button: HTMLButtonElement, at: { x: number; y: number }): void {
  pointer(button, "pointerdown", centreOf(rectOf(button)));
  // Sur le corps de la page : l'événement monte jusqu'à la fenêtre, où la barre l'attend.
  pointer(document.body, "pointerup", at);
}

/**
 * Ce que l'écran montre au moment d'un échec : onglets, éditeur, cartes mentales (cachées ou non, avec leurs nœuds), CRM,
 * lecteurs de PDF, messages. Le rapport le garde : un scénario qui attend en vain un état dit ainsi où en était la fenêtre.
 */
export function screenSnapshot(): string {
  const tabs = findAll<HTMLElement>('[role="tab"]').map(
    (tab) =>
      `${tab.getAttribute("aria-selected") === "true" ? "*" : ""}${(tab.textContent ?? "").trim().slice(0, 24)}`,
  );
  const maps = findAll<HTMLElement>(".mind-map").map(
    (map) =>
      `${map.hidden ? "caché" : "montré"} ${map.clientWidth}x${map.clientHeight}, ${findAll(".mind-map-node:not(.mind-map-probe)", map).length} nœud(s)`,
  );
  const editor = find<HTMLElement>(".cm-content");
  const parts = [
    `visibilité ${document.visibilityState}, focus ${document.hasFocus()}`,
    `onglets [${tabs.join(" | ")}]`,
    `éditeur ${editor === null ? "absent" : `${(editor.textContent ?? "").slice(0, 60).replace(/\s+/g, " ")}`}`,
    `cartes mentales [${maps.join(" ; ")}]`,
    `kanbans ${findAll(".crm-board").length}, cartes ${findAll(".crm-card").length}, vides ${findAll(".crm-empty").length}`,
    `lecteurs PDF ${findAll(".pdf-reader").length}, images ${findAll(".cm-lp-image").length}`,
    `messages : ${shownMessages() || "aucun"}`,
  ];
  return parts.join(" ; ");
}
