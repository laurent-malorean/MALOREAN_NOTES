// Essai de l'application réelle (fiche 0054) : un renommage qui échoue après l'écriture, sur le vrai disque. Le titre
// d'une note est changé dans l'éditeur alors qu'un dossier de pièces jointes orphelin porte déjà le nom que ce titre
// demande (`cible-voulue.assets`, déposé par le Finder) : le texte est enregistré, la note garde son ancien chemin, et
// l'avertissement n'est montré qu'une fois, même quand on continue d'écrire (enregistrements suivants).
import type { Scenario, Trial } from "../runner";
import { pause, until } from "../wait";
import {
  type Env,
  activeView,
  fixtureImage,
  listDisk,
  noteWith,
  notesFolder,
  readText,
  typeText,
  writeDisk,
} from "./env";

const WAIT = 20_000;
/** Plus que le délai de l'enregistrement automatique (600 ms) et du renommage qui le suit. */
const SAVED_MS = 2_500;
const KEY_MS = 15;
const OLD = "Avant renommage manqué";
const WANTED = "Cible voulue";
const WARNING = "n'a pas pu être renommé";

/** Compte les messages d'avertissement du renommage manqué ajoutés à la fenêtre, depuis maintenant. */
function countWarnings(): { count: () => number; stop: () => void } {
  let count = 0;
  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (node instanceof Element && (node.textContent ?? "").includes(WARNING)) count += 1;
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return { count: () => count, stop: () => observer.disconnect() };
}

async function missedRename(env: Env, trial: Trial): Promise<void> {
  const root = notesFolder(env);
  const path = await noteWith(env, "", `# ${OLD}\n\ntexte\n`);
  await writeDisk(`${root}/cible-voulue.assets/garde.png`, await fixtureImage(env));
  env.open(path);
  const view = await until(
    "la note dans l'éditeur",
    () => (activeView()?.state.doc.toString().includes(OLD) === true ? activeView() : null),
    WAIT,
  );
  const warnings = countWarnings();
  try {
    const from = view.state.doc.toString().indexOf(OLD);
    view.dispatch({
      changes: { from, to: from + OLD.length },
      selection: { anchor: from },
      userEvent: "delete",
    });
    await typeText(view, WANTED, KEY_MS);
    await until(
      "l'avertissement du renommage manqué",
      () => (warnings.count() > 0 ? true : null),
      WAIT,
    ).catch(() => null);
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    await typeText(view, " suite écrite après", KEY_MS);
    await pause(SAVED_MS);
    await typeText(view, " et encore", KEY_MS);
    await pause(SAVED_MS);
    trial.measure("avertissements", warnings.count());
    trial.check(
      "l'avertissement est montré une seule fois",
      warnings.count() === 1,
      String(warnings.count()),
    );
  } finally {
    warnings.stop();
  }
  const kept = await readText(`${root}/${path}`);
  trial.check(
    "le texte est enregistré sous l'ancien chemin",
    kept?.includes(`# ${WANTED}`) === true && kept.includes("et encore"),
    kept ?? `${path} absent`,
  );
  const top = (await listDisk(root)) ?? [];
  trial.check(
    "aucun fichier au nom voulu",
    !top.includes("cible-voulue.md"),
    JSON.stringify(top.filter((n) => n.startsWith("cible"))),
  );
  const assets = (await listDisk(`${root}/cible-voulue.assets`)) ?? [];
  trial.check(
    "le dossier qui gênait reste intact",
    JSON.stringify(assets) === '["garde.png"]',
    JSON.stringify(assets),
  );
  const notes = (await env.bridge.listAllNotes()).map((note) => note.path);
  trial.check("l'application garde la note à son ancien chemin", notes.includes(path), path);
}

export const renameFailureScenarios = (env: Env): Scenario[] => [
  {
    name: "Renommage manqué après l'écriture : un seul avertissement, ancien chemin",
    run: (t) => missedRename(env, t),
  },
];
