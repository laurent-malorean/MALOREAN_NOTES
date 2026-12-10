// Essai de l'application réelle (fiche 0054) : les annotations dans la vraie fenêtre (`doc/specs/annotations.md`).
// Annoter un passage par le menu de la sélection, relire le fichier sur le disque, trouver la note par un mot qui n'est
// que dans l'annotation (par les mots et par le sens), puis une note de cent annotations : ouverture, ordre et
// identifiants des cartes, recherche d'un mot présent dans dix d'entre elles, aller au passage de la 80e, annoter une
// 101e (`doc/changes/annotations/plan-de-test.md`, sections 9 et 10). Chaque durée est mesurée, jamais estimée.
import { EditorView } from "@codemirror/view";
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import { type Env, centreOf, find, findAll, notesFolder, readDisk, rectOf } from "./env";

const WAIT = 20_000;
const MEANING_WAIT = 120_000;
const MODEL = "e5-small";
const ANNOTATE = "Annoter";
/** Le mot qui n'est que dans l'annotation de la première note. */
const ONLY_IN_ANNOTATION = "engrais";
const REMARK = "Négocier une remise saisonnière sur les engrais pour le printemps.";
const MEANING_QUERY = "réduction de prix des fertilisants au printemps";
const FIRST = "# Essai annotations\n\nLe fournisseur propose un tarif dégressif pour la saison.\n";
const PASSAGE = "tarif dégressif";
/** La note de cent annotations : dix d'entre elles portent ce mot. */
const HUNDRED = 100;
const TENTH = 10;
const RARE_WORD = "cormoran";
const REVEALED = 80;
const BASE = 36;
const ID_DIGITS = 4;

const decoder = new TextDecoder();
const diskText = async (env: Env, path: string) => {
  const bytes = await readDisk(`${notesFolder(env)}/${path}`);
  return bytes === null ? null : decoder.decode(bytes);
};
const elapsed = (start: number) => Math.round(performance.now() - start);
const cards = () => findAll<HTMLElement>(".annotation-card[data-annotation]");

/** L'éditeur de la colonne active (la première colonne de l'essai). */
function activeView(): EditorView | null {
  const element = find<HTMLElement>(".column.active .cm-editor") ?? find<HTMLElement>(".cm-editor");
  return element === null ? null : EditorView.findFromDOM(element);
}

/** Écrit `content` dans une note neuve ; rend son chemin. */
async function noteWith(env: Env, content: string): Promise<string> {
  const note = await env.bridge.createNote("");
  const read = await env.bridge.readNote(note.path);
  const saved = await env.bridge.saveNote(note.path, content, read.fingerprint);
  return saved.path;
}

/** Ouvre la note `path` et attend son texte et son panneau lu (`count` cartes d'annotation). */
async function opened(env: Env, path: string, first: string, count: number): Promise<number> {
  const start = performance.now();
  env.open(path);
  await until(
    `la note « ${first} » dans l'éditeur`,
    () => (activeView()?.state.doc.toString().includes(first) ? true : null),
    WAIT,
  );
  const panel = () => find<HTMLElement>(".column.active .annotations-zone:not([hidden])");
  await until("le panneau des annotations", panel, WAIT);
  await until(`${count} cartes d'annotation`, () => (cards().length === count ? true : null), WAIT);
  return elapsed(start);
}

/** Sélectionne `passage` dans la note montrée, puis « Annoter » du menu de la sélection ; écrit `remark`, Entrée. */
async function annotate(passage: string, remark: string): Promise<number> {
  const view = activeView();
  if (view === null) throw new Error("aucun éditeur");
  const from = view.state.doc.toString().indexOf(passage);
  if (from < 0) throw new Error(`passage introuvable : ${passage}`);
  // La fenêtre de l'essai n'a pas toujours le focus du Mac : la sélection est posée sans attendre le focus.
  view.dispatch({ selection: { anchor: from, head: from + passage.length }, scrollIntoView: true });
  const at = view.coordsAtPos(from + Math.floor(passage.length / 2));
  if (at === null) throw new Error("le passage n'est pas à l'écran");
  const init = { bubbles: true, cancelable: true, clientX: at.left, clientY: at.top + 2 };
  view.contentDOM.dispatchEvent(new MouseEvent("contextmenu", init));
  const label = (button: Element) => button.querySelector(".context-menu-label")?.textContent;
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
  field.value = remark;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  const start = performance.now();
  field.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", metaKey: true, bubbles: true, cancelable: true }),
  );
  return start;
}

/** Attend que le fichier `path` sur le disque contienne `wanted` ; rend son texte. */
async function onDisk(env: Env, path: string, what: string, wanted: (text: string) => boolean) {
  return until(
    what,
    async () => {
      const text = await diskText(env, path);
      return text !== null && wanted(text) ? text : null;
    },
    WAIT,
  );
}

/** Annoter, puis relire le fichier : passage entre `==`, renvoi, définition, une seule ligne vide avant elle. */
async function annotateAndRead(env: Env, trial: Trial): Promise<string> {
  const path = await noteWith(env, FIRST);
  const opening = await opened(env, path, "Le fournisseur", 0);
  trial.measure("ouvertureNoteSansAnnotationMs", opening);
  const start = await annotate(PASSAGE, REMARK);
  const text = await onDisk(env, path, "l'annotation écrite sur le disque", (t) =>
    t.includes(REMARK),
  );
  trial.measure("annoterJusquAuDisqueMs", elapsed(start));
  const id = /==tarif dégressif==\[\^(a-[a-z0-9]{4})\]/.exec(text)?.[1] ?? null;
  trial.check("le passage est entouré de == et suivi de son renvoi", id !== null, text);
  const expected = FIRST.replace(PASSAGE, `==${PASSAGE}==[^${id}]`) + `\n[^${id}]: ${REMARK}\n`;
  trial.check(
    "le fichier a la définition après une ligne vide, rien d'autre",
    text === expected,
    JSON.stringify(text),
  );
  const card = cards()[0];
  trial.check(
    "la carte d'annotation montre le texte écrit",
    card?.textContent?.includes(REMARK) === true,
  );
  trial.check("la carte porte l'identifiant du fichier", card?.dataset["annotation"] === id);
  return path;
}

/** Par les mots : le mot qui n'est que dans l'annotation trouve la note, « Dans une annotation ». */
async function searchByWords(env: Env, trial: Trial, path: string): Promise<void> {
  const found = await until(
    "la note trouvée par le mot de l'annotation",
    async () =>
      (await env.bridge.searchNotes(ONLY_IN_ANNOTATION, "modified")).find((r) => r.path === path),
    WAIT,
  );
  trial.check(
    "par les mots, le résultat porte l'annotation trouvée",
    found.inAnnotation === REMARK,
    String(found.inAnnotation),
  );
}

/** Par le sens : le modèle choisi, le sens calculé, la note trouvée par une phrase proche de l'annotation seule. */
async function searchByMeaning(env: Env, trial: Trial, path: string): Promise<void> {
  const { bridge } = env;
  const overview = await bridge.meaningOverview();
  const present = overview.models.some((m) => m.model === MODEL && m.downloaded);
  trial.measure("modèleDeSensPrésent", present);
  if (!present) {
    trial.note(
      "modèle de sens absent de l'essai : la recherche par le sens d'une annotation n'est pas jouée",
    );
    return;
  }
  await bridge.chooseMeaningModel(MODEL);
  await bridge.rebuildMeaning();
  const start = performance.now();
  const answer = await until(
    "la note trouvée par le sens de son annotation",
    async () => {
      const now = await bridge.meaningOverview();
      if (now.computing) return null;
      const search = await bridge.searchNotesByMeaning(MEANING_QUERY);
      return search.results.some((r) => r.path === path) ? search : null;
    },
    MEANING_WAIT,
  ).catch(() => null);
  trial.measure("sensCalculéEtTrouvéMs", elapsed(start));
  const found = answer?.results.find((r) => r.path === path);
  trial.check(
    "par le sens, une phrase proche de l'annotation seule trouve la note",
    found !== undefined,
    answer === null ? "pas trouvée" : JSON.stringify(answer.results.map((r) => r.title)),
  );
  trial.measure(
    "rangParLeSens",
    answer === null ? null : answer.results.findIndex((r) => r.path === path) + 1,
  );
}

const idOf = (n: number) => `a-${n.toString(BASE).padStart(ID_DIGITS, "0")}`;

/** Cent paragraphes, un passage annoté chacun ; dix annotations portent le mot rare ; un dernier paragraphe libre. */
function hundredNote(): string {
  const paragraphs = Array.from({ length: HUNDRED }, (_, i) => {
    const n = i + 1;
    return `Paragraphe ${n} : la ligne ==passage numéro ${n}==[^${idOf(n)}] et sa suite.`;
  });
  const definitions = Array.from({ length: HUNDRED }, (_, i) => {
    const n = i + 1;
    const rare = n % TENTH === 0 ? ` ${RARE_WORD}` : "";
    return `[^${idOf(n)}]: Remarque ${n}${rare}.`;
  });
  return `# Cent annotations\n\n${paragraphs.join("\n\n")}\n\nDernier paragraphe sans annotation.\n\n${definitions.join("\n")}\n`;
}

/** Les cartes dans l'ordre des passages, cent identifiants différents ; mesures du panneau à la taille de la fenêtre. */
function checkHundredCards(trial: Trial): void {
  const shown = cards();
  const ids = shown.map((card) => card.dataset["annotation"]);
  trial.check("cent cartes d'annotation", shown.length === HUNDRED, `${shown.length}`);
  trial.check("cent identifiants différents", new Set(ids).size === HUNDRED);
  const ordered = shown.every((card, i) =>
    new RegExp(`passage numéro ${i + 1}(?!\\d)`).test(
      card.querySelector(".annotation-quote")?.textContent ?? "",
    ),
  );
  trial.check("les cartes suivent l'ordre des passages", ordered);
  const zone = find<HTMLElement>(".column.active .annotations-zone");
  const text = find<HTMLElement>(".column.active .note-text");
  trial.measure("fenêtre", { largeur: window.innerWidth, hauteur: window.innerHeight });
  trial.measure("panneau", zone === null ? null : rectOf(zone));
  trial.measure("largeurDuTexte", text === null ? null : Math.round(rectOf(text).width));
  trial.measure("hauteurDUneCarte", shown[0] === undefined ? null : rectOf(shown[0]).height);
}

/** Clic sur la citation de la 80e carte : le passage est à l'écran dans le texte. */
async function revealEightieth(trial: Trial): Promise<void> {
  const card = cards()[REVEALED - 1];
  const view = activeView();
  if (card === undefined || view === null) return trial.check("la 80e carte existe", false);
  const start = performance.now();
  card.querySelector<HTMLElement>(".annotation-quote")?.click();
  const wanted = `passage numéro ${REVEALED}`;
  const shown = await until(
    "le passage de la 80e annotation à l'écran",
    () => {
      const at = view.state.doc.toString().indexOf(wanted);
      const coords = view.coordsAtPos(at);
      const box = view.scrollDOM.getBoundingClientRect();
      return coords !== null && coords.top >= box.top && coords.bottom <= box.bottom
        ? coords
        : null;
    },
    WAIT,
  ).catch(() => null);
  trial.measure("allerAuPassageMs", elapsed(start));
  trial.check("le clic sur la 80e carte amène son passage à l'écran", shown !== null);
}

async function hundredAnnotations(env: Env, trial: Trial): Promise<void> {
  const path = await noteWith(env, hundredNote());
  trial.measure("ouvertureCentAnnotationsMs", await opened(env, path, "Paragraphe 1 :", HUNDRED));
  checkHundredCards(trial);
  const found = await env.bridge.searchNotes(RARE_WORD, "modified");
  const forNote = found.filter((r) => r.path === path).length;
  trial.check(
    "un mot présent dans dix annotations : un seul résultat pour la note",
    forNote === 1,
    `${forNote}`,
  );
  await revealEightieth(trial);
  const start = await annotate("Dernier paragraphe", "La cent unième.");
  const text = await onDisk(env, path, "la 101e annotation sur le disque", (t) =>
    t.includes("La cent unième."),
  );
  trial.measure("annoterLa101eJusquAuDisqueMs", elapsed(start));
  const ids = [...text.matchAll(/^\[\^(a-[a-z0-9]{4})\]: /gm)].map((m) => m[1]);
  trial.check(
    "101 définitions, 101 identifiants différents",
    ids.length === HUNDRED + 1 && new Set(ids).size === HUNDRED + 1,
  );
  await until(
    "101 cartes d'annotation",
    () => (cards().length === HUNDRED + 1 ? true : null),
    WAIT,
  );
  const box = centreOf(rectOf(cards()[HUNDRED] as HTMLElement));
  trial.measure("centreDeLaDernièreCarte", box);
}

async function annotationsScenario(env: Env, trial: Trial): Promise<void> {
  const path = await annotateAndRead(env, trial);
  await searchByWords(env, trial, path);
  await searchByMeaning(env, trial, path);
}

export const annotationsScenarios = (env: Env): Scenario[] => [
  {
    name: "Annotations : annoter, relire le fichier, trouver la note par les mots et par le sens",
    run: (t) => annotationsScenario(env, t),
  },
  {
    name: "Annotations : une note de cent annotations",
    run: (t) => hundredAnnotations(env, t),
  },
];
