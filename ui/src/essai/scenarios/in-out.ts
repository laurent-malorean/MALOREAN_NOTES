// Essai de l'application réelle (fiche 0054) : l'IN/OUT dans la vraie fenêtre, sur le vrai disque (spécification
// `doc/specs/in-out.md`). L'entrée « IN/OUT », sous Favoris, ouvre les réglages sur la catégorie « IN/OUT » tant qu'il
// n'est pas activé ; activé, elle pose l'écran sur la zone de contenu, sans rien qui le recouvre. Un IN ajouté par la
// fenêtre d'action s'écrit dans `in-out/` et paraît dans la liste ; le dossier `in-out` ne se montre pas dans l'arbre ;
// « Supprimer » le retire ; une note qui s'ouvre ferme l'écran. L'IN/OUT est désactivé à la fin.
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import { type Env, coverOf, find, findAll, listDisk, notesFolder, noteWith, rectOf } from "./env";

const WAIT = 20_000;
const TITLE = "Lire un article de l'essai";

const entry = () =>
  findAll<HTMLButtonElement>(".folders button").find((b) => b.textContent?.trim() === "IN/OUT") ??
  null;
const screen = () => find<HTMLElement>(".in-out-screen:not([hidden])");
const buttonWith = (text: string, root: ParentNode = document) =>
  findAll<HTMLButtonElement>("button", root).find((b) => b.textContent?.trim().startsWith(text)) ??
  null;
const rows = () => findAll<HTMLButtonElement>(".in-out-screen .in-out-row");

async function openSettingsFirst(trial: Trial): Promise<boolean> {
  const sideEntry = entry();
  trial.check("l'entrée « IN/OUT » est dans la barre latérale, sous Favoris", sideEntry !== null);
  if (sideEntry === null) return false;
  const favorites = find(".folders [data-favorites]");
  trial.check("juste sous Favoris", sideEntry.previousElementSibling === favorites);
  sideEntry.click();
  const tab = await until(
    "la catégorie « IN/OUT » des réglages",
    () => {
      const selected = find<HTMLElement>('.settings [role=tab][aria-selected="true"]');
      return selected?.textContent?.trim() === "IN/OUT" ? selected : undefined;
    },
    WAIT,
  ).catch(() => find<HTMLElement>('.settings [role=tab][aria-selected="true"]'));
  trial.check(
    "pas activé : les réglages s'ouvrent sur « IN/OUT »",
    tab?.textContent?.trim() === "IN/OUT",
    tab?.textContent ?? "aucune",
  );
  const box = await until(
    "la case « Activer »",
    () => find<HTMLInputElement>("#setting-inOutActive"),
    WAIT,
  ).catch(() => null);
  if (box === null) return false;
  box.click();
  await until("l'IN/OUT activé", async () => ((await envActive()) ? true : undefined), WAIT).catch(
    () => undefined,
  );
  find<HTMLButtonElement>(".settings .settings-close")?.click();
  return true;
}

let envActive: () => Promise<boolean> = async () => false;

async function addAnIn(env: Env, trial: Trial): Promise<void> {
  buttonWith("+ IN", screen() as HTMLElement)?.click();
  const title = await until(
    "la fenêtre d'ajout",
    () => find<HTMLInputElement>("#in-out-title"),
    WAIT,
  ).catch(() => null);
  trial.check(
    "« + IN » ouvre la fenêtre, le focus sur le titre",
    title !== null && document.activeElement === title,
  );
  if (title === null) return;
  title.value = TITLE;
  title.dispatchEvent(new Event("input"));
  buttonWith("Ajouter", find(".action-window") as HTMLElement)?.click();
  const row = await until(
    "la ligne ajoutée",
    () => rows().find((r) => r.textContent?.includes(TITLE)),
    WAIT,
  ).catch(() => null);
  trial.check("l'IN ajouté paraît dans la liste", row !== null);
  const files = (await listDisk(`${notesFolder(env)}/in-out`)) ?? [];
  trial.measure("dossier in-out", files);
  trial.check(
    "son fichier est écrit dans in-out/",
    files.some((name) => name.endsWith(".md")),
    JSON.stringify(files),
  );
  const tree = findAll(".folders-list .folder-name").map((e) => e.textContent ?? "");
  trial.check(
    "le dossier in-out ne se montre pas dans l'arbre",
    !tree.some((name) => name.trim() === "in-out"),
    JSON.stringify(tree),
  );
}

async function removeIt(trial: Trial): Promise<void> {
  rows()
    .find((r) => r.textContent?.includes(TITLE))
    ?.click();
  const remove = await until(
    "la fenêtre de modification",
    () => buttonWith("Supprimer", find(".action-window") ?? document.createElement("div")),
    WAIT,
  ).catch(() => null);
  remove?.click();
  const gone = await until(
    "la ligne retirée",
    () => (rows().some((r) => r.textContent?.includes(TITLE)) ? undefined : true),
    WAIT,
  ).catch(() => false);
  trial.check("« Supprimer » retire l'IN de la liste", gone === true);
}

async function run(env: Env, trial: Trial): Promise<void> {
  envActive = async () => (await env.bridge.inOutSettings()).active;
  const start = await env.bridge.inOutSettings();
  if (start.active) await env.bridge.setInOutSettings({ ...start, active: false });
  try {
    if (!(await openSettingsFirst(trial))) return;
    entry()?.click();
    const shown = await until("l'écran de l'IN/OUT", screen, WAIT).catch(() => null);
    trial.check("activé : l'écran s'ouvre", shown !== null);
    if (shown === null) return;
    const band = find<HTMLElement>(".in-out-band", shown) as HTMLElement;
    trial.measure("écran", rectOf(shown));
    trial.check(
      "rien ne recouvre la bande de l'écran",
      shown.contains(document.elementFromPoint(rectOf(band).x + 20, rectOf(band).y + 20)),
      coverOf(band),
    );
    await addAnIn(env, trial);
    await removeIt(trial);
    env.open(await noteWith(env, "", "# Après l'IN/OUT\n"));
    const closed = await until(
      "l'écran fermé",
      () => (screen() === null ? true : undefined),
      WAIT,
    ).catch(() => false);
    trial.check("une note qui s'ouvre ferme l'écran", closed === true);
  } finally {
    await env.bridge.setInOutSettings({ ...(await env.bridge.inOutSettings()), active: false });
  }
}

export const inOutScenarios = (env: Env): Scenario[] => [
  {
    name: "IN/OUT : réglages d'abord, écran sur la zone de contenu, ajout, suppression, fermeture",
    run: (t) => run(env, t),
  },
];
