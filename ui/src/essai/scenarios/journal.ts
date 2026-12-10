// Essai de l'application réelle (fiche 0054) : le journal et le reporting sur le vrai disque du Mac, dans un espace de
// travail à eux. Un dossier `journal` existe et le réglage dit `Journal` : la note du jour s'écrit dans `journal`, sans
// second dossier, sans doublon ni erreur (fiche 0172). Le journal ou le reporting réglé dans le dossier des fiches d'un
// CRM : la palette ouvre un refus qui nomme le dossier. L'espace de l'essai est rouvert à la fin.
import type { Scenario, Trial } from "../runner";
import { pause, until } from "../wait";
import { type Env, find, fromPalette, listDisk, messageTexts, writeDisk } from "./env";

const WAIT = 20_000;
/** Le temps laissé à une seconde écriture, qui ne doit pas venir. */
const SETTLE_MS = 1_000;
const WORKSPACE = "journal-casse";
const DAILY = "Note du jour";
const REPORTING = "Reporting de la semaine";
const FICHES = "Clients";
const REFUSAL = `« ${FICHES}`;

const setJournal = (path: string, folder: string) =>
  localStorage.setItem(`malorean.journal:${path}`, JSON.stringify({ folder, atLaunch: false }));

/** Le message qui nomme le dossier des fiches, une fois montré ; `null` s'il ne vient pas. */
const refusal = () =>
  until(
    "le refus qui nomme le dossier",
    () => messageTexts().find((m) => m.includes(REFUSAL)),
    WAIT,
  ).catch(() => null);

/** Le journal sur le disque, une fois la note du jour écrite (aucune écriture en cours) ; ce qu'il contient sinon. */
async function written(directory: string): Promise<string[]> {
  const names = async () => (await listDisk(`${directory}/journal`)) ?? [];
  const settled = async () => {
    const now = await names();
    const notes = now.filter((name) => name.endsWith(".md"));
    return notes.length >= 2 && !now.some((name) => name.startsWith(".")) ? now : null;
  };
  return until("la note du jour sur le disque", settled, WAIT).catch(names);
}

async function dailyNoteTwice(trial: Trial, directory: string): Promise<void> {
  for (const round of [1, 2]) {
    await fromPalette(DAILY, DAILY, WAIT);
    trial.measure(`journal après « ${DAILY} » (${round})`, await written(directory));
  }
  await pause(SETTLE_MS);
  trial.measure("onglet actif", find(".column.active .tab.active .tab-title")?.textContent ?? null);
  const top = (await listDisk(directory)) ?? [];
  const journal = (await listDisk(`${directory}/journal`)) ?? [];
  trial.measure("espace", top);
  trial.measure("journal", journal);
  trial.check(
    "un seul dossier du journal, sous sa graphie : journal",
    top.includes("journal") && !top.includes("Journal"),
    JSON.stringify(top),
  );
  trial.check(
    "la note du jour écrite une seule fois, à côté de l'ancienne",
    journal.filter((name) => name.endsWith(".md")).length === 2,
    JSON.stringify(journal),
  );
  const errors = messageTexts();
  trial.check("aucune erreur montrée", errors.length === 0, errors.join(" | ") || "aucun message");
}

async function refusals(env: Env, trial: Trial, path: string): Promise<void> {
  setJournal(path, FICHES);
  await fromPalette(DAILY, DAILY, WAIT);
  const journal = await refusal();
  trial.check(
    "journal réglé dans le dossier des fiches : refus qui nomme le dossier",
    journal !== null,
    journal ?? messageTexts().join(" | "),
  );
  for (const close of document.querySelectorAll<HTMLButtonElement>(".status .toast button"))
    close.click();
  const set = await env.bridge
    .setReportingSettings({
      folder: FICHES,
      weekStart: "monday",
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    })
    .then(() => null)
    .catch((error: unknown) => String((error as { message?: string }).message ?? error));
  trial.measure("réglage du reporting", set ?? "accepté");
  if (set === null) {
    await fromPalette(REPORTING, REPORTING, WAIT);
    const reporting = await refusal();
    trial.check(
      "reporting réglé dans le dossier des fiches : refus qui nomme le dossier",
      reporting !== null,
      reporting ?? messageTexts().join(" | "),
    );
  } else
    trial.check(
      "reporting réglé dans le dossier des fiches : refus qui nomme le dossier",
      set.includes(REFUSAL),
      set,
    );
  const fiches = (await listDisk(`${path}/${FICHES}`)) ?? [];
  trial.check(
    "rien n'est écrit dans le dossier des fiches",
    fiches.every((name) => name === "actions"),
    JSON.stringify(fiches),
  );
}

async function journalByCase(env: Env, trial: Trial): Promise<void> {
  const directory = `${env.directory}/${WORKSPACE}`;
  await writeDisk(
    `${directory}/journal/2026-12-01.md`,
    "# Mardi 1er décembre\n\nune note d'avant\n",
  );
  await writeDisk(`${directory}/${FICHES}.md`, "---\ntype: crm\n---\n# Clients\n");
  await writeDisk(
    `${directory}/${FICHES}/actions/2026-12-01-appel.md`,
    "---\ntype: crm-action\nstatut: TODO\ndate: '2026-12-01'\n---\n# Appel\n",
  );
  const info = await env.bridge.addWorkspace(WORKSPACE, directory);
  setJournal(info.path, "Journal");
  await env.showWorkspace(info);
  try {
    await dailyNoteTwice(trial, info.path);
    await refusals(env, trial, info.path);
  } finally {
    await env.showWorkspace(await env.bridge.openWorkspace("essai"));
  }
}

export const journalScenarios = (env: Env): Scenario[] => [
  {
    name: "Journal : dossier journal existant, réglage Journal, et refus dans le dossier des fiches",
    run: (t) => journalByCase(env, t),
  },
];
