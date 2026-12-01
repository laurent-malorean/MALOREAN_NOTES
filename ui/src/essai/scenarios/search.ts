// Essai de l'application réelle (fiche 0054) : la fenêtre de recherche dans la vraie fenêtre du Mac, en thème
// sombre, sur un espace de travail de plusieurs centaines de notes (fiche 0051 : elle s'écrasait à hauteur zéro), puis la liste en deux sections, les filtres, les extraits propres et le fond assombri (fiche 0132).
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import { type Env, type Rect, find, findAll, rectOf, searchFolder } from "./env";

const WAIT = 120_000;
const QUERY = "richesse";
const TALL_SHARE = 0.6;
const MODEL = "e5-small";

/** Tape `text` dans le champ du haut, comme au clavier : une saisie à chaque changement. */
function typeInField(text: string): HTMLInputElement {
  const field = find<HTMLInputElement>(".search-field");
  if (field === null) throw new Error("le champ de recherche est absent");
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  return field;
}

/** L'espace de travail de recherche ouvert, son sens calculé quand le modèle est là. */
async function searchWorkspace(env: Env, trial: Trial): Promise<void> {
  const { bridge } = env;
  const info = await bridge.addWorkspace("recherche", searchFolder(env));
  await env.showWorkspace(info);
  const overview = await bridge.meaningOverview();
  const present = overview.models.some((m) => m.model === MODEL && m.downloaded);
  trial.measure("modèleDeSensPrésent", present);
  if (!present)
    return trial.note(
      "modèle de sens absent de l'espace de l'essai : la section du sens ne peut pas répondre",
    );
  await bridge.chooseMeaningModel(MODEL);
  await bridge.rebuildMeaning();
  const done = await until(
    "le calcul du sens",
    async () => {
      const now = await bridge.meaningOverview();
      return !now.computing && now.withVector > 0 ? now : null;
    },
    WAIT,
  ).catch(() => null);
  trial.measure("vecteursCalculés", done?.withVector ?? 0);
}

/** Distance du coin bas gauche de la fenêtre où l'on vérifie que le fond assombri reçoit le pointeur, en pixels. */
const BACKDROP_CORNER = 4;

const opaque = (colour: string) =>
  !/^rgba\(.*,\s*0(\.\d+)?\)$/.test(colour) && colour !== "transparent";

/** La couleur assombrit ce qu'elle recouvre : elle n'est pas transparente (une teinte translucide, comme celle du fond assombri, compte). */
const darkens = (colour: string) => {
  const alpha = /^rgba\(.*,\s*([\d.]+)\)$/.exec(colour)?.[1];
  return colour !== "transparent" && (alpha === undefined || Number(alpha) > 0);
};

/** Les points de la fenêtre qui ne lui appartiennent pas (une autre couche la recouvre). */
function covered(box: Rect): number[][] {
  const points = [
    [0.25, 0.1],
    [0.75, 0.1],
    [0.5, 0.5],
    [0.25, 0.9],
  ];
  return points.filter(([fx, fy]) => {
    const at = document.elementFromPoint(
      box.x + box.width * (fx ?? 0),
      box.y + box.height * (fy ?? 0),
    );
    return at?.closest(".search-window") === null;
  });
}

/** Ce que la fenêtre montre : hauteur, fond, place, premier plan. */
function checkWindow(trial: Trial, win: HTMLElement, field: HTMLElement): void {
  const screen = window.innerHeight;
  const box = rectOf(win);
  trial.measure("fenêtre", { ...box, écran: screen });
  trial.check(
    "la fenêtre garde sa hauteur après les résultats (plus de 60 % de l'écran)",
    box.height > screen * TALL_SHARE,
    `${Math.round(box.height)} pixels sur ${screen}`,
  );
  const style = getComputedStyle(win);
  trial.check(
    "le fond de la fenêtre est opaque",
    opaque(style.backgroundColor),
    `fond : ${style.backgroundColor}`,
  );
  const under = rectOf(field).y + rectOf(field).height;
  trial.check(
    "la fenêtre est sous le champ de recherche",
    box.y >= under - 1,
    `fenêtre à ${Math.round(box.y)}, champ jusqu'à ${Math.round(under)}`,
  );
  trial.check(
    "la fenêtre est au premier plan (elementFromPoint)",
    covered(box).length === 0,
    `points recouverts : ${JSON.stringify(covered(box))}`,
  );
}

/** Les deux sections de la liste (fiche 0132) : des résultats par les mots ; par le sens, des résultats ou la raison. */
function checkSections(trial: Trial): void {
  const words = findAll(".search-words .search-result").length;
  const meaning = findAll(".search-meaning .search-result").length;
  trial.measure("résultats", { mots: words, sens: meaning });
  trial.check("la section des mots a des résultats", words > 0, `${words} résultats`);
  const said = (find(".search-meaning")?.textContent ?? "").trim();
  trial.check(
    "la section du sens a des résultats, ou dit pourquoi elle n'en a pas",
    meaning > 0 || said !== "",
    meaning > 0 ? `${meaning} résultats` : said || "section vide",
  );
}

/** Les puces de filtre : « Tout » compte les résultats des deux sections. */
function checkFilters(trial: Trial): void {
  const chips = findAll(".search-chip").map((chip) => chip.textContent ?? "");
  const results = findAll(".search-result").length;
  trial.measure("filtres", chips);
  trial.check(
    "la première puce est « Tout » avec le total des résultats",
    chips[0] === `Tout${results}`,
    `${chips.join(", ")} pour ${results} résultats`,
  );
}

/** Les extraits sont propres : ni en-tête YAML, ni syntaxe Markdown, ni commentaire. */
function checkExtracts(trial: Trial): void {
  const raw = /^---|\*\*|\[\[|<!--|^#+\s/;
  const dirty = findAll(".search-excerpt")
    .map((excerpt) => excerpt.textContent ?? "")
    .filter((text) => raw.test(text));
  trial.check("aucun extrait ne montre le fichier brut", dirty.length === 0, dirty.join(" | "));
}

/** Le fond assombri recouvre l'application, et la fenêtre montre un résultat choisi avec son aperçu. */
function checkBackdrop(trial: Trial): void {
  const backdrop = find<HTMLElement>(".search-backdrop");
  const colour = backdrop === null ? "absent" : getComputedStyle(backdrop).backgroundColor;
  trial.check(
    "le fond assombri est montré, d'une teinte qui assombrit",
    backdrop !== null && !backdrop.hidden && darkens(colour),
    `fond : ${colour}`,
  );
  const corner = document.elementFromPoint(BACKDROP_CORNER, window.innerHeight - BACKDROP_CORNER);
  trial.check(
    "le fond assombri recouvre l'application : il reçoit le pointeur en bas à gauche",
    backdrop !== null && corner === backdrop,
    corner === null ? "rien" : `${corner.tagName.toLowerCase()}.${corner.className}`,
  );
  trial.check("un résultat est choisi", find(".search-result.selected") !== null);
  trial.check("l'aperçu a un titre", (find(".search-preview-title")?.textContent ?? "") !== "");
}

async function runSearch(env: Env, trial: Trial): Promise<void> {
  await searchWorkspace(env, trial);
  document.documentElement.dataset.appearance = "dark";
  const field = typeInField(QUERY);
  const win = await until(
    "la fenêtre de recherche",
    () => find<HTMLDialogElement>(".search-window[open]"),
    WAIT,
  );
  const during = rectOf(win).height;
  const screen = window.innerHeight;
  trial.check(
    "pendant le chargement, la fenêtre a déjà sa hauteur (plus de 60 % de l'écran)",
    during > screen * TALL_SHARE,
    `${Math.round(during)} pixels sur un écran de ${screen}`,
  );
  const hasMatches = () => (findAll(".search-words .search-result").length > 0 ? true : null);
  await until("des résultats dans la section des mots", hasMatches, WAIT);
  const answered = () =>
    findAll(".search-meaning .search-result").length > 0 ||
    find(".search-meaning .search-notice, .search-meaning .search-index-settings") !== null
      ? true
      : null;
  await until("la réponse de la section du sens", answered, WAIT).catch(() => null);
  checkWindow(trial, win, field);
  checkSections(trial);
  checkFilters(trial);
  checkExtracts(trial);
  checkBackdrop(trial);
}

export const searchScenarios = (env: Env): Scenario[] => [
  {
    name: "Recherche : fenêtre de résultats en thème sombre, 400 notes",
    run: (t) => runSearch(env, t),
  },
];
