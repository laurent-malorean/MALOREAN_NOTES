// Essai de l'application réelle (fiche 0054) : le champ d'étiquettes, dans la vraie fenêtre, sur chaque
// sorte de contenu (note, cahier de recherche, carte mentale, canvas, fiche d'entreprise du CRM). Sous les
// onglets de la colonne, « + étiquette » est visible et reçoit le pointeur ; un clic le remplace par le champ, où
// ajouter une étiquette l'écrit dans le fichier (l'en-tête, ou la racine d'un canvas) ; la croix la retire (fiche 0138).
// La fiche d'une entreprise s'ouvre dans un panneau à droite du CRM (fiche 0144) : son champ est en haut de ce panneau.
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import {
  type Env,
  type Rect,
  centreOf,
  coverOf,
  find,
  findAll,
  notesFolder,
  readDisk,
  rectOf,
} from "./env";

const WAIT = 20_000;
const TAG = "essai";

/** Où est la barre d'étiquettes d'un contenu : sous les onglets de la colonne, ou dans le panneau d'une fiche. */
const IN_COLUMN = ".column .tag-bar";
const IN_PANEL = ".crm-fp .tag-bar";

const bar = (at: string) => find<HTMLElement>(at);
const field = (at: string) => find<HTMLInputElement>(`${at} [aria-label="Ajouter une étiquette"]`);
const opener = (at: string) => find<HTMLButtonElement>(`${at} .tag-new`);
const chips = (at: string) => findAll(`${at} .tag-chip`).map((chip) => chip.textContent ?? "");
const text = (bytes: Uint8Array | null) => (bytes === null ? "" : new TextDecoder().decode(bytes));

/** Le rectangle est à l'écran, avec une surface, et le pointeur atteint l'élément en son centre. */
function reachable(element: Element | null): boolean {
  if (element === null) return false;
  const rect = rectOf(element);
  const at = centreOf(rect);
  const hit = document.elementFromPoint(at.x, at.y);
  return rect.width > 0 && rect.height > 0 && hit !== null && element.contains(hit);
}

/** Les contenus essayés : leur nom, ce qui le crée, le chemin à ouvrir, et la preuve que le fichier porte l'étiquette. */
interface Kind {
  readonly name: string;
  /** Le sélecteur de sa barre d'étiquettes. */
  readonly at: string;
  readonly make: (env: Env) => Promise<string>;
  readonly carries: (file: string) => boolean;
}

const inHeader = (file: string) => new RegExp(`^tags: \\[.*\\b${TAG}\\b.*\\]$`, "m").test(file);
const atRoot = (file: string) => file.includes(`"tags":["${TAG}"]`);

const KINDS: readonly Kind[] = [
  {
    name: "une note",
    at: IN_COLUMN,
    make: async (env) => (await env.bridge.createNote("")).path,
    carries: inHeader,
  },
  {
    name: "un cahier de recherche",
    at: IN_COLUMN,
    make: async (env) => (await env.bridge.createResearchNotebook("", "Essai champ cahier")).path,
    carries: inHeader,
  },
  {
    name: "une carte mentale",
    at: IN_COLUMN,
    make: async (env) => (await env.bridge.createMindMap("", "Essai champ carte")).path,
    carries: inHeader,
  },
  {
    name: "un canvas",
    at: IN_COLUMN,
    make: async (env) => (await env.bridge.createCanvas("", "Essai champ canvas")).path,
    carries: atRoot,
  },
  {
    name: "la fiche d'une entreprise du CRM",
    at: IN_PANEL,
    make: async (env) => {
      const { path } = await env.bridge.createCrm("", "Essai champ CRM");
      const company = await env.bridge.createCrmCompany(path, "Acme");
      return `${path.replace(/\.md$/, "")}/entreprises/${company}.md`;
    },
    carries: inHeader,
  },
];

/** Clique « + étiquette », tape l'étiquette dans le champ qui le remplace et valide par Entrée, comme le clavier. */
function typeTag(at: string): void {
  opener(at)?.click();
  const input = field(at);
  if (input === null) throw new Error("champ d'étiquettes absent");
  input.value = TAG;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
  );
}

async function onDisk(env: Env, path: string): Promise<string> {
  return text(await readDisk(`${notesFolder(env)}/${path}`));
}

const placeOf = (kind: Kind) =>
  kind.at === IN_PANEL ? "en haut du panneau de la fiche" : "sous les onglets, dans la colonne";

function rectOfBar(at: string): Rect | null {
  const shown = bar(at);
  return shown === null ? null : rectOf(shown);
}

/** Le panneau d'une fiche ne reste pas ouvert sur l'essai suivant : Échap le ferme. */
function closePanel(): void {
  find<HTMLElement>(".crm-fp .action-window-panel")?.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
}

async function contentScenario(env: Env, trial: Trial, kind: Kind): Promise<void> {
  const path = await kind.make(env);
  env.open(path);
  await until("« + étiquette »", () => (opener(kind.at) === null ? null : true), WAIT);
  const column = find<HTMLElement>(".column");
  const rect = rectOfBar(kind.at);
  trial.check(
    `${kind.name} : la barre d'étiquettes est ${placeOf(kind)}`,
    rect !== null && column !== null && rect.width > 0 && rect.height > 0 && rect.y > 0,
    JSON.stringify(rect),
  );
  trial.check(
    `${kind.name} : « + étiquette » reçoit le pointeur, sans champ ouvert`,
    reachable(opener(kind.at)) && field(kind.at) === null,
    "",
  );
  typeTag(kind.at);
  const written = await until(
    "l'étiquette écrite sur le disque",
    async () => (kind.carries(await onDisk(env, path)) ? true : null),
    WAIT,
  ).catch(() => null);
  trial.check(
    `${kind.name} : ajouter une étiquette l'écrit dans le fichier`,
    written !== null,
    (await onDisk(env, path)).slice(0, 160),
  );
  const shown = await until(
    "la pastille",
    () => (chips(kind.at).some((chip) => chip.startsWith(TAG)) ? true : null),
    WAIT,
  ).catch(() => null);
  trial.check(
    `${kind.name} : la pastille s'affiche avec sa croix`,
    shown !== null,
    chips(kind.at).join(),
  );
  find<HTMLButtonElement>(`${kind.at} [aria-label="Retirer l'étiquette ${TAG}"]`)?.click();
  const removed = await until(
    "l'étiquette retirée du fichier",
    async () => (kind.carries(await onDisk(env, path)) ? null : true),
    WAIT,
  ).catch(() => null);
  trial.check(
    `${kind.name} : la croix retire l'étiquette du fichier`,
    removed !== null && chips(kind.at).length === 0,
    chips(kind.at).join(),
  );
  closePanel();
}

/** Un projet n'a pas de colonne à lui : son champ est sous sa ligne, dans l'onglet Projets du CRM. */
async function projectScenario(env: Env, trial: Trial): Promise<void> {
  const { path } = await env.bridge.createCrm("", "Essai champ projets");
  const project = await env.bridge.createCrmProject(path, "Refonte");
  const file = `${path.replace(/\.md$/, "")}/projets/${project}.md`;
  await env.bridge.createCrmAction(path, {
    ...{ title: "Action de l'essai des projets", status: null, date: "2026-11-24", people: [] },
    ...{ channel: null, project, color: null, tags: [], linkedNotes: [], description: "" },
  });
  env.open(path);
  // L'ancien CRM (celui de la fiche d'entreprise) reste à l'écran jusqu'à l'ouverture du nouveau : on attend sa carte.
  await until(
    "la carte du nouveau CRM à l'écran",
    () =>
      findAll(".crm-card-title").find((t) => t.textContent?.includes("Action de l'essai")) ?? null,
    WAIT,
  );
  const tab = await until(
    "l'onglet Projets",
    () => findAll<HTMLElement>(".crm-tab").find((t) => t.textContent?.includes("Projets")),
    WAIT,
  );
  tab.click();
  const input = () => find<HTMLInputElement>(`.crm-project[data-project="${project}"] .tag-input`);
  await until("le champ du projet", () => input(), WAIT);
  trial.check(
    "un projet : le champ et le « + » reçoivent le pointeur",
    reachable(input()) && reachable(find(`.crm-project[data-project="${project}"] .tag-add`)),
    [input(), find(`.crm-project[data-project="${project}"] .tag-add`)]
      .map((one) => (one === null ? "absent" : `${JSON.stringify(rectOf(one))} ${coverOf(one)}`))
      .join(" ; "),
  );
  const field = input() as HTMLInputElement;
  field.value = TAG;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
  );
  const written = await until(
    "l'étiquette du projet sur le disque",
    async () => (inHeader(await onDisk(env, file)) ? true : null),
    WAIT,
  ).catch(() => null);
  trial.check(
    "un projet : ajouter une étiquette l'écrit dans sa fiche",
    written !== null,
    (await onDisk(env, file)).slice(0, 160),
  );
  find<HTMLButtonElement>(
    `.crm-project[data-project="${project}"] [aria-label="Retirer l'étiquette ${TAG}"]`,
  )?.click();
  const removed = await until(
    "l'étiquette du projet retirée",
    async () => (inHeader(await onDisk(env, file)) ? null : true),
    WAIT,
  ).catch(() => null);
  trial.check("un projet : la croix retire l'étiquette de sa fiche", removed !== null, "");
}

export function tagFieldScenarios(env: Env): Scenario[] {
  return [
    {
      name: "champ d'étiquettes sur chaque contenu",
      run: async (trial) => {
        for (const kind of KINDS) await contentScenario(env, trial, kind);
        await projectScenario(env, trial);
      },
    },
  ];
}
