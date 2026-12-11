// Essai de l'application réelle (fiche 0054) : l'Inbox dans la vraie fenêtre, sur le vrai disque (spécification
// `doc/specs/inbox.md`). L'entrée « Inbox », juste sous Favoris, ouvre les réglages sur la catégorie « Inbox » tant
// qu'elle n'est pas activée ; activée, elle pose l'écran sur la zone de contenu, sans rien qui le recouvre, le curseur
// dans le champ « Écrire ». Un texte écrit et une image collée s'écrivent dans `inbox/` et paraissent dans la liste ; le
// compteur suit ; l'image s'ouvre en grand et se charge ; « Supprimer » met à la corbeille et « Annuler » la remet ; une
// note qui s'ouvre ferme l'écran. L'Inbox est désactivée à la fin.
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import {
  type Env,
  coverOf,
  find,
  findAll,
  fixtureImage,
  listDisk,
  notesFolder,
  noteWith,
  rectOf,
} from "./env";

const WAIT = 20_000;
const TEXT = "Rappeler Paul au sujet du devis de l'essai";

const entry = () => find<HTMLButtonElement>(".folders [data-inbox]");
const screen = () => find<HTMLElement>(".inbox-screen:not([hidden])");
const cards = () => findAll<HTMLElement>(".inbox-screen .inbox-item");
const count = () => find<HTMLElement>(".folders [data-inbox] .inbox-count");

async function openSettingsFirst(env: Env, trial: Trial): Promise<boolean> {
  const sideEntry = entry();
  trial.check("l'entrée « Inbox » est dans la barre latérale", sideEntry !== null);
  if (sideEntry === null) return false;
  const favorites = find(".folders [data-favorites]");
  trial.check("juste sous Favoris", sideEntry.previousElementSibling === favorites);
  sideEntry.click();
  const box = await until(
    "la case « Activer l'Inbox »",
    () => find<HTMLInputElement>("#setting-inboxActive"),
    WAIT,
  ).catch(() => null);
  const tab = find<HTMLElement>('.settings [role=tab][aria-selected="true"]');
  trial.check(
    "pas activée : les réglages s'ouvrent sur « Inbox »",
    tab?.textContent?.trim() === "Inbox",
    tab?.textContent ?? "aucune",
  );
  trial.check(
    "le dossier inbox/ est montré",
    find(".inbox-settings-folder")?.textContent === "inbox/",
  );
  if (box === null) return false;
  box.click();
  await until(
    "l'Inbox activée",
    async () => ((await env.bridge.inboxSettings()).active ? true : undefined),
    WAIT,
  ).catch(() => undefined);
  find<HTMLButtonElement>(".settings .settings-close")?.click();
  return true;
}

/** Écrit un texte, puis colle le PNG de l'essai sur l'écran : deux éléments, deux fichiers dans `inbox/`. */
async function addTwo(env: Env, trial: Trial): Promise<void> {
  const field = find<HTMLTextAreaElement>(".inbox-write-field") as HTMLTextAreaElement;
  trial.check("le curseur est dans le champ « Écrire »", document.activeElement === field);
  field.value = TEXT;
  field.dispatchEvent(new Event("input"));
  find<HTMLButtonElement>(".inbox-write-add")?.click();
  const written = await until(
    "le texte ajouté",
    () => cards().find((card) => card.textContent?.includes(TEXT)),
    WAIT,
  ).catch(() => null);
  trial.check("le texte écrit paraît dans la liste", written !== null);
  trial.check("le champ est vidé", field.value === "");
  const data = new DataTransfer();
  const image = await fixtureImage(env);
  data.items.add(new File([image as BlobPart], "image.png", { type: "image/png" }));
  field.blur();
  document.dispatchEvent(new Event("beforepaste", { cancelable: true }));
  document.body.dispatchEvent(
    new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
  );
  const pasted = await until(
    "l'image collée",
    () => (cards().length >= 2 ? true : undefined),
    WAIT,
  ).catch(() => false);
  trial.check("l'image collée paraît dans la liste", pasted === true, String(cards().length));
  trial.check("le compteur dit 2", count()?.textContent === "2", count()?.textContent ?? "aucun");
  const files = (await listDisk(`${notesFolder(env)}/inbox`)) ?? [];
  trial.measure("dossier inbox", files);
  trial.check(
    "deux notes et un dossier de fichiers sont écrits dans inbox/",
    files.filter((name) => name.endsWith(".md")).length === 2 &&
      files.some((name) => name.endsWith(".assets")),
    JSON.stringify(files),
  );
}

/** L'image s'ouvre en grand, se charge, et se ferme par Échap. */
async function openTheImage(trial: Trial): Promise<void> {
  const card = cards().find((each) => each.textContent?.includes("Image"));
  card?.querySelector<HTMLButtonElement>(".inbox-item-open")?.click();
  const view = await until("la vue en grand", () => find(".inbox-full-view"), WAIT).catch(
    () => null,
  );
  trial.check("l'image s'ouvre en grand", view !== null);
  const image = view?.querySelector("img");
  const loaded = await until(
    "l'image chargée",
    () => (image?.complete && image.naturalWidth > 0 ? true : undefined),
    WAIT,
  ).catch(() => false);
  trial.check("l'image en grand se charge", loaded === true, image?.src ?? "aucune");
  view?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  trial.check("Échap ferme la vue en grand", find(".inbox-full-view") === null);
}

/** « Supprimer » retire le texte, « Annuler » le remet. */
async function removeAndUndo(trial: Trial): Promise<void> {
  const card = cards().find((each) => each.textContent?.includes(TEXT));
  card?.querySelector<HTMLButtonElement>(".inbox-item-remove")?.click();
  const gone = await until(
    "le texte retiré",
    () => (cards().some((each) => each.textContent?.includes(TEXT)) ? undefined : true),
    WAIT,
  ).catch(() => false);
  trial.check("« Supprimer » retire l'élément, sans confirmation", gone === true);
  const undo = findAll<HTMLButtonElement>(".status .toast button").find(
    (button) => button.textContent?.trim() === "Annuler",
  );
  trial.check("un bandeau propose « Annuler »", undo !== undefined);
  undo?.click();
  const back = await until(
    "le texte remis",
    () => cards().find((each) => each.textContent?.includes(TEXT)),
    WAIT,
  ).catch(() => null);
  trial.check("« Annuler » remet l'élément", back !== null);
}

async function run(env: Env, trial: Trial): Promise<void> {
  const start = await env.bridge.inboxSettings();
  if (start.active) await env.bridge.setInboxSettings({ active: false });
  try {
    if (!(await openSettingsFirst(env, trial))) return;
    entry()?.click();
    const shown = await until("l'écran de l'Inbox", screen, WAIT).catch(() => null);
    trial.check("activée : l'écran s'ouvre", shown !== null);
    if (shown === null) return;
    const head = find<HTMLElement>(".inbox-head", shown) as HTMLElement;
    trial.measure("écran", rectOf(shown));
    trial.check(
      "rien ne recouvre l'en-tête de l'écran",
      shown.contains(document.elementFromPoint(rectOf(head).x + 20, rectOf(head).y + 20)),
      coverOf(head),
    );
    await addTwo(env, trial);
    await openTheImage(trial);
    await removeAndUndo(trial);
    env.open(await noteWith(env, "", "# Après l'Inbox\n"));
    const closed = await until(
      "l'écran fermé",
      () => (screen() === null ? true : undefined),
      WAIT,
    ).catch(() => false);
    trial.check("une note qui s'ouvre ferme l'écran", closed === true);
  } finally {
    await env.bridge.setInboxSettings({ active: false });
  }
}

export const inboxScenarios = (env: Env): Scenario[] => [
  {
    name: "Inbox : réglages d'abord, écran sur la zone de contenu, écrire, coller une image, ouvrir, supprimer, annuler",
    run: (t) => run(env, t),
  },
];
