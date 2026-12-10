// Essai de l'application réelle (fiche 0054) : annoter pendant que la note est relue après un changement sur le disque
// (`doc/specs/annotations.md`, « Réponses tardives et conflits » ; fiche 0183). L'annotation en attente est ouverte,
// son texte écrit, puis une autre application change un autre paragraphe de la note : la relecture garde l'annotation en
// attente et son texte, sa validation écrit le passage dans la version relue, et le fichier garde les deux changements.
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import {
  type Env,
  activeView,
  find,
  findAll,
  noteWith,
  notesFolder,
  readText,
  writeDisk,
} from "./env";

const WAIT = 20_000;
const ANNOTATE = "Annoter";
const PASSAGE = "livraison groupée";
const REMARK = "Demander la date au transporteur.";
const NOTE = "# Essai annotation pendant une relecture\n\nLe client veut une livraison groupée.\n";
const ELSEWHERE = "Paragraphe ajouté par une autre application.";
const CHANGED = `${NOTE}\n${ELSEWHERE}\n`;

const label = (button: Element) => button.querySelector(".context-menu-label")?.textContent;

/** Ouvre l'annotation en attente sur `PASSAGE` par le menu de la sélection, et y écrit `REMARK` sans valider. */
async function pendingAnnotation(): Promise<HTMLTextAreaElement> {
  const view = activeView();
  if (view === null) throw new Error("aucun éditeur");
  const from = view.state.doc.toString().indexOf(PASSAGE);
  view.dispatch({ selection: { anchor: from, head: from + PASSAGE.length }, scrollIntoView: true });
  const at = view.coordsAtPos(from + Math.floor(PASSAGE.length / 2));
  if (at === null) throw new Error("le passage n'est pas à l'écran");
  const init = { bubbles: true, cancelable: true, clientX: at.left, clientY: at.top + 2 };
  view.contentDOM.dispatchEvent(new MouseEvent("contextmenu", init));
  const entry = await until(
    "« Annoter » dans le menu de la sélection",
    () =>
      findAll<HTMLButtonElement>(".context-menu button").find(
        (button) => label(button) === ANNOTATE && !button.disabled,
      ),
    WAIT,
  );
  entry.click();
  const field = await until(
    "la carte en attente",
    () => find<HTMLTextAreaElement>(".annotation-input"),
    WAIT,
  );
  field.value = REMARK;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  return field;
}

async function annotateDuringReload(env: Env, trial: Trial): Promise<void> {
  const path = await noteWith(env, "", NOTE);
  env.open(path);
  await until(
    "la note dans l'éditeur",
    () => (activeView()?.state.doc.toString() === NOTE ? true : null),
    WAIT,
  );
  await until(
    "le panneau des annotations",
    () => find(".column.active .annotations-zone:not([hidden])"),
    WAIT,
  );
  await pendingAnnotation();
  const start = performance.now();
  await writeDisk(`${notesFolder(env)}/${path}`, CHANGED);
  const reloaded = await until(
    "la version écrite ailleurs dans l'éditeur",
    () => (activeView()?.state.doc.toString().includes(ELSEWHERE) ? true : null),
    WAIT,
  ).catch(() => false);
  trial.measure("relectureMs", Math.round(performance.now() - start));
  trial.check("la note est relue après le changement sur le disque", reloaded);
  const field = find<HTMLTextAreaElement>(
    ".column.active .annotation-card-pending .annotation-input",
  );
  trial.check("l'annotation en attente est toujours ouverte après la relecture", field !== null);
  trial.check("son texte écrit est gardé", field?.value === REMARK, JSON.stringify(field?.value));
  if (field === null) return;
  field.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", metaKey: true, bubbles: true, cancelable: true }),
  );
  const disk = await until(
    "l'annotation écrite sur le disque",
    async () => {
      const text = await readText(`${notesFolder(env)}/${path}`);
      return text?.includes(REMARK) === true ? text : null;
    },
    WAIT,
  ).catch(() => null);
  trial.measure("disque", disk);
  trial.check(
    "le fichier garde le paragraphe venu d'ailleurs et le passage annoté",
    disk !== null &&
      disk.includes(ELSEWHERE) &&
      /==livraison groupée==\[\^a-[a-z0-9]{4}\]/.test(disk),
    JSON.stringify(disk),
  );
}

export const annotationsReloadScenarios = (env: Env): Scenario[] => [
  {
    name: "Annotations : annoter pendant une relecture de la note, rien de perdu",
    run: (t) => annotateDuringReload(env, t),
  },
];
