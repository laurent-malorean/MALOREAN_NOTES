// Essai de l'application réelle (fiche 0054) : les noms de fichiers qui ne diffèrent que par la casse ou la forme
// Unicode, sur le vrai disque du Mac (qui les confond). Une pièce jointe `ÉTÉ.png` déposée après `été.png` reçoit le
// premier suffixe libre et garde sa graphie (`ÉTÉ-2.png`, `doc/format/espace-de-travail.md`, fiches 0173) ; rien n'est
// écrasé. Un CRM `Clients.MD` déposé par une autre application (le Finder) devient `Clients.md`, et le dossier de ses
// fiches reste caché (fiche 0174).
import type { EditorView } from "@codemirror/view";
import { attachedPath } from "../../app/canvas-host";
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import {
  type Env,
  activeView,
  find,
  findAll,
  fixtureImage,
  listDisk,
  noteWith,
  notesFolder,
  readDisk,
  writeDisk,
} from "./env";

const WAIT = 20_000;
const NOTE_TITLE = "Pièces jointes de casse";
const LINK = /!\[[^\]]*\]\(([^)]+)\)/g;

/** Les liens de pièces jointes du texte de l'éditeur, dans l'ordre. */
const linksOf = (view: EditorView) =>
  [...view.state.doc.toString().matchAll(LINK)].map((match) => match[0]);

/** Les octets de l'image de l'essai suivis d'une marque : trois fichiers distincts, pour voir qu'aucun n'en écrase un autre. */
const marked = (image: Uint8Array, mark: number) => Uint8Array.from([...image, 0, mark]);

const same = (a: Uint8Array | null, b: Uint8Array) =>
  a !== null && a.length === b.length && a.every((byte, i) => byte === b[i]);

/**
 * Dépose le fichier sur le texte comme un glisser du Finder (événement `drop` avec ses fichiers). Rend faux si la fenêtre
 * ne sait pas fabriquer ce glisser : la commande est alors appelée comme le ferait le dépôt.
 */
function drop(view: EditorView, file: File): boolean {
  try {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const box = view.contentDOM.getBoundingClientRect();
    const at = { clientX: box.left + 10, clientY: box.bottom - 4 };
    const init = { ...at, bubbles: true, cancelable: true, dataTransfer: transfer };
    view.contentDOM.dispatchEvent(new DragEvent("dragover", init));
    const event = new DragEvent("drop", init);
    view.contentDOM.dispatchEvent(event);
    return event.dataTransfer?.files.length === 1;
  } catch {
    return false;
  }
}

/** Une note neuve, ouverte dans l'éditeur, prête à recevoir des pièces jointes. */
async function openedNote(env: Env): Promise<{ path: string; view: EditorView }> {
  const path = await noteWith(env, "", `# ${NOTE_TITLE}\n\n`);
  env.open(path);
  const view = await until(
    "la note des pièces jointes dans l'éditeur",
    () => {
      const shown = activeView();
      return shown?.state.doc.toString().includes(NOTE_TITLE) === true ? shown : null;
    },
    WAIT,
  );
  return { path, view };
}

/** Dépose `name` (contenu `bytes`) et rend le lien que l'éditeur a reçu ; la commande en secours si le glisser manque. */
async function attach(
  env: Env,
  trial: Trial,
  note: { path: string; view: EditorView },
  name: string,
  bytes: Uint8Array,
) {
  const before = linksOf(note.view).length;
  const file = new File([bytes as BlobPart], name, { type: "image/png" });
  const dropped = drop(note.view, file);
  trial.measure(`déposé par glisser : ${name}`, dropped);
  if (!dropped) {
    const link = await env.bridge.attachFile(note.path, file, { kind: "dropped", fileName: name });
    return link.markdown;
  }
  const links = await until(
    `le lien de « ${name} » dans le texte`,
    () => (linksOf(note.view).length > before ? linksOf(note.view) : null),
    WAIT,
  );
  return links[links.length - 1] ?? "";
}

/** Les noms rendus par les liens : le premier garde le sien, les suivants reçoivent le premier suffixe libre. */
function checkNames(trial: Trial, targets: readonly (string | null)[]): void {
  const names = targets.map((target) => target?.split("/").pop()?.normalize("NFC") ?? "");
  trial.check("le premier garde son nom", names[0] === "été.png", names[0]);
  trial.check(
    "le second, même nom à la casse près, reçoit -2 et garde sa graphie",
    names[1] === "ÉTÉ-2.png",
    names[1],
  );
  trial.check(
    "le troisième, même nom en forme décomposée (celle du Finder), reçoit -3",
    names[2] === "été-3.png",
    names[2],
  );
}

type Dropped = { readonly name: string; readonly bytes: Uint8Array };

/** Chaque fichier est sur le disque, sous le nom de son lien, avec son propre contenu : aucun n'en a écrasé un autre. */
async function checkDisk(
  env: Env,
  trial: Trial,
  files: readonly Dropped[],
  targets: readonly (string | null)[],
) {
  const folder = targets[0]?.split("/").slice(0, -1).join("/") ?? "";
  const listed = (await listDisk(`${notesFolder(env)}/${folder}`)) ?? [];
  trial.measure("dossier des pièces jointes", listed);
  trial.check("trois fichiers sur le disque", listed.length === 3, JSON.stringify(listed));
  for (const [index, file] of files.entries()) {
    const target = targets[index] ?? null;
    const stored = target === null ? null : await readDisk(`${notesFolder(env)}/${target}`);
    trial.check(
      `« ${file.name.normalize("NFC")} » : son contenu, intact, sous son nom`,
      same(stored, file.bytes),
      `${target ?? "sans lien"} : ${stored?.length ?? "absent"} octets`,
    );
  }
}

async function attachmentsByCase(env: Env, trial: Trial): Promise<void> {
  const image = await fixtureImage(env);
  const note = await openedNote(env);
  const files: Dropped[] = [
    { name: "été.png", bytes: marked(image, 1) },
    { name: "ÉTÉ.png", bytes: marked(image, 2) },
    { name: "été.png".normalize("NFD"), bytes: marked(image, 3) },
  ];
  const links: string[] = [];
  for (const file of files) links.push(await attach(env, trial, note, file.name, file.bytes));
  trial.measure("liens", links);
  const targets = links.map((link) => attachedPath(note.path, link));
  checkNames(trial, targets);
  await checkDisk(env, trial, files, targets);
}

const DROPPED_FOLDER = "Dépôt MD";
const CRM = "---\ntype: crm\n---\n# Clients déposés\n";
const ACTION = "---\ntype: crm-action\nstatut: TODO\ndate: '2026-12-01'\n---\n# Appel déposé\n";

/** `Clients.MD` et une fiche déposés par une autre application : le suivi des fichiers les range. */
async function upperCaseExtension(env: Env, trial: Trial): Promise<void> {
  const root = `${notesFolder(env)}/${DROPPED_FOLDER}`;
  await writeDisk(`${root}/Clients/actions/2026-12-01-appel.md`, ACTION);
  await writeDisk(`${root}/Clients.MD`, CRM);
  const listed = await until(
    "Clients.md sur le disque",
    async () => {
      const names = await listDisk(root);
      return names?.includes("Clients.md") === true ? names : null;
    },
    WAIT,
  ).catch(async () => (await listDisk(root)) ?? []);
  trial.measure("dossier déposé", listed);
  trial.check(
    "Clients.MD devient Clients.md sur le disque",
    listed.includes("Clients.md") && !listed.includes("Clients.MD"),
    JSON.stringify(listed),
  );
  const notes = (await env.bridge.listAllNotes()).map((note) => note.path);
  trial.check(
    "l'application connaît le CRM sous Clients.md",
    notes.includes(`${DROPPED_FOLDER}/Clients.md`),
    JSON.stringify(notes.filter((path) => path.startsWith(DROPPED_FOLDER))),
  );
  const folders = await env.bridge.listFolders();
  trial.check(
    "le dossier des fiches reste caché de la liste des dossiers",
    folders.includes(DROPPED_FOLDER) && !folders.some((f) => f.startsWith(`${DROPPED_FOLDER}/`)),
    JSON.stringify(folders.filter((f) => f.startsWith(DROPPED_FOLDER))),
  );
  env.open(`${DROPPED_FOLDER}/Clients.md`);
  const card = await until(
    "la carte de l'action déposée",
    () => findAll(".crm-card-title").find((t) => t.textContent === "Appel déposé") ?? null,
    WAIT,
  ).catch(() => null);
  trial.check(
    "le CRM s'ouvre avec sa fiche",
    card !== null,
    find(".crm-board") === null ? "pas de kanban" : "kanban montré",
  );
}

export const filesCaseScenarios = (env: Env): Scenario[] => [
  {
    name: "Pièces jointes : été.png, ÉTÉ.png et la forme du Finder déposés",
    run: (t) => attachmentsByCase(env, t),
  },
  {
    name: "Fichiers .MD : Clients.MD déposé de l'extérieur",
    run: (t) => upperCaseExtension(env, t),
  },
];
