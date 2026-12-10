// Essai de l'application réelle (fiche 0054) : la corbeille sur le vrai disque du Mac. Un CRM jeté par le menu du clic
// droit ferme son onglet, jamais celui d'une note ordinaire de son dossier (la racine) ou restée dans le dossier de ses fiches
// (Rust dit quels fichiers sont partis). Un dossier `travail` jeté quand `Travail` est déjà dans la corbeille devient
// `travail 2` ; `Travail` restauré quand `travail` existe s'y fond, sans remplacer aucun fichier (fiches 0012 et 0172).
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import {
  type Env,
  find,
  findAll,
  listDisk,
  menuChoice,
  noteWith,
  notesFolder,
  readText,
  rightClick,
  tabTitles,
  writeDisk,
} from "./env";

const WAIT = 20_000;
const CRM_TITLE = "Clients jetés";
const NEIGHBOUR = "Voisine du CRM";
const STAYING = "Idée restée";
const TRASH = "Placer dans la corbeille";

/** Un CRM avec une personne et une action, une note voisine et une note ordinaire déposée dans le dossier des fiches. */
async function crmBesideNotes(env: Env) {
  const crm = (await env.bridge.createCrm("", CRM_TITLE)).path;
  const person = await env.bridge.createCrmPerson(crm, "Paul Martin", null);
  await env.bridge.createCrmAction(crm, {
    ...{ title: "Relancer Paul", status: null, date: "2026-12-01", people: [person] },
    ...{ channel: null, project: null, color: null, tags: [], linkedNotes: [], description: "" },
  });
  const neighbour = await noteWith(env, "", `# ${NEIGHBOUR}\n\ntexte\n`);
  const fiches = crm.replace(/\.md$/, "");
  const staying = `${fiches}/idee-restee.md`;
  await writeDisk(`${notesFolder(env)}/${staying}`, `# ${STAYING}\n\nposée par le Finder\n`);
  await until(
    "la note déposée dans le dossier des fiches, connue de l'application",
    async () => ((await env.bridge.listAllNotes()).some((n) => n.path === staying) ? true : null),
    WAIT,
  );
  return { crm, neighbour, staying };
}

/** Le CRM jeté comme l'utilisateur : la racine choisie, clic droit sur le CRM, « Placer dans la corbeille », confirmé. */
async function trashFromList(): Promise<void> {
  find<HTMLElement>('.folder-item[data-path=""]')?.click();
  const item = await until(
    `« ${CRM_TITLE} » dans la liste des notes`,
    () => findAll<HTMLElement>(".note-item").find((n) => n.textContent?.includes(CRM_TITLE)),
    WAIT,
  );
  rightClick(item);
  (await until(`« ${TRASH} » dans le menu`, () => menuChoice(TRASH), WAIT)).click();
  const accept = await until(
    "la confirmation",
    () => find<HTMLButtonElement>("dialog.confirmation[open] .confirmation-buttons button.danger"),
    WAIT,
  );
  accept.click();
}

async function trashCrmWithOpenNotes(env: Env, trial: Trial): Promise<void> {
  const { crm, neighbour, staying } = await crmBesideNotes(env);
  for (const path of [neighbour, staying, crm]) env.open(path);
  await until(
    "les trois onglets",
    () => {
      const titles = tabTitles();
      return [NEIGHBOUR, STAYING, CRM_TITLE].every((t) => titles.includes(t)) ? true : null;
    },
    WAIT,
  );
  await trashFromList();
  await until(
    "l'onglet du CRM fermé",
    () => (tabTitles().includes(CRM_TITLE) ? null : true),
    WAIT,
  ).catch(() => null);
  const titles = tabTitles();
  trial.measure("onglets après la corbeille", titles);
  trial.check("l'onglet du CRM est fermé", !titles.includes(CRM_TITLE), JSON.stringify(titles));
  trial.check(
    "l'onglet de la note voisine reste",
    titles.includes(NEIGHBOUR),
    JSON.stringify(titles),
  );
  trial.check(
    "l'onglet de la note ordinaire du dossier des fiches reste",
    titles.includes(STAYING),
    JSON.stringify(titles),
  );
  const kept = await readText(`${notesFolder(env)}/${staying}`);
  trial.check(
    "la note ordinaire reste sur le disque, à sa place",
    kept?.includes(STAYING) === true,
    kept ?? "absente",
  );
  const trash = await env.bridge.listTrash();
  trial.check(
    "le CRM et ses fiches sont dans la corbeille, pas la note ordinaire",
    trash.notes.some((n) => n.path.endsWith(crm)) &&
      !trash.notes.some((n) => n.path.endsWith(staying)),
    JSON.stringify(trash.notes.map((n) => n.path)),
  );
}

/** `Travail` jeté, puis `travail` jeté à son tour : il prend un numéro dans la corbeille. */
async function throwBoth(env: Env, trial: Trial, root: string): Promise<void> {
  await env.bridge.createFolder("", "Travail");
  await noteWith(env, "Travail", "# Dans Travail\n");
  await noteWith(env, "Travail", "# Commun\n\nversion de la corbeille\n");
  await env.bridge.trashFolder("Travail");
  await env.bridge.createFolder("", "travail");
  await noteWith(env, "travail", "# Premier travail\n");
  const second = await env.bridge.trashFolder("travail");
  const trashed = (await listDisk(`${root}/.trash`)) ?? [];
  trial.measure("corbeille sur le disque", trashed);
  trial.check("le second dossier jeté devient « travail 2 »", second === "travail 2", second);
  trial.check(
    "« Travail » et « travail 2 » côte à côte dans la corbeille",
    trashed.includes("Travail") && trashed.includes("travail 2"),
    JSON.stringify(trashed),
  );
}

/** Après la restauration de `Travail` sur `travail` : les deux contenus, aucun texte remplacé. */
async function checkMerged(trial: Trial, root: string): Promise<void> {
  const merged = (await listDisk(`${root}/travail`)) ?? [];
  trial.measure("travail après la restauration", merged);
  trial.check(
    "les notes des deux dossiers sont là, la note de même nom suffixée",
    ["commun.md", "commun-2.md", "dans-travail.md"].every((n) => merged.includes(n)),
    JSON.stringify(merged),
  );
  const kept = await readText(`${root}/travail/commun.md`);
  trial.check(
    "aucun fichier remplacé : la note restée garde son texte",
    kept?.includes("version restée") === true,
    kept ?? "absente",
  );
  const restoredCopy = await readText(`${root}/travail/commun-2.md`);
  trial.check(
    "la note restaurée garde le sien",
    restoredCopy?.includes("version de la corbeille") === true,
    restoredCopy ?? "absente",
  );
}

async function foldersByCase(env: Env, trial: Trial): Promise<void> {
  const root = notesFolder(env);
  await throwBoth(env, trial, root);
  await env.bridge.createFolder("", "travail");
  await noteWith(env, "travail", "# Commun\n\nversion restée\n");
  const restored = await env.bridge.restoreFolder("Travail");
  trial.check("« Travail » restauré se fond dans « travail »", restored === "travail", restored);
  await checkMerged(trial, root);
  const top = (await listDisk(root)) ?? [];
  const folders = await env.bridge.listFolders();
  trial.check(
    "un seul dossier, sous la graphie existante",
    top.includes("travail") &&
      !top.includes("Travail") &&
      folders.filter((f) => f.toLowerCase() === "travail").length === 1,
    JSON.stringify(folders.filter((f) => f.toLowerCase() === "travail")),
  );
}

export const trashCaseScenarios = (env: Env): Scenario[] => [
  {
    name: "Corbeille : un CRM jeté avec des notes ordinaires ouvertes",
    run: (t) => trashCrmWithOpenNotes(env, t),
  },
  {
    name: "Corbeille : dossiers travail et Travail, jeter et restaurer",
    run: (t) => foldersByCase(env, t),
  },
];
