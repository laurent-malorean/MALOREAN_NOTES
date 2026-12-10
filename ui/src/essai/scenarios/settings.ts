// Essai de l'application réelle (fiche 0054) : l'écran des Réglages dans la vraie fenêtre. Ses catégories s'ouvrent
// par un clic dans la colonne ; les rectangles réels disent ce qui se voit (barres de la catégorie « Index »).
import type { ConnectionInfo } from "../../bridge";
import {
  CLAUDE_CONFIG_FILE,
  CODEX_CONFIG_FILE,
  renderConnectionSettings,
} from "../../screens/connection-settings";
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import { type Env, find, findAll, type Rect, rectOf } from "./env";

const WAIT = 20_000;
const PIXEL = 1.5;
const MIN_HEIGHT = 28;
const COPY_BUTTONS = 3;
const CORNER = 40;

const dialog = () => find<HTMLDialogElement>("dialog.settings[open]");

/** Ouvre les Réglages par leur bouton, comme l'utilisateur. */
async function openSettings(): Promise<HTMLDialogElement> {
  find<HTMLElement>("[data-settings]")?.click();
  return until("la fenêtre des Réglages", dialog, WAIT);
}

/** Montre la catégorie de ce nom d'un clic sur elle. */
async function showCategory(window: HTMLElement, name: string): Promise<HTMLElement> {
  const tab = findAll<HTMLElement>("[role=tab]", window).find((t) => t.textContent === name);
  if (!tab) throw new Error(`catégorie « ${name} » introuvable`);
  tab.click();
  const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
  return until(
    `la page de la catégorie « ${name} »`,
    () => (panel?.hidden === false ? panel : null),
    WAIT,
  );
}

/** La croix de fermeture : un bouton sans texte, que son nom accessible « Fermer » désigne. */
const closeButton = (window: HTMLElement) =>
  findAll<HTMLButtonElement>("button", window).find(
    (b) => b.getAttribute("aria-label") === "Fermer",
  );

function closeSettings(window: HTMLElement): void {
  closeButton(window)?.click();
}

/** La barre de l'index de ce nom : son cadre `.index-bar`, celui de la piste qui porte ce nom accessible. */
function barNamed(panel: HTMLElement, name: string): HTMLElement | null {
  const track = findAll<HTMLElement>("[role=progressbar]", panel).find(
    (t) => t.getAttribute("aria-label") === name,
  );
  return track?.closest<HTMLElement>(".index-bar") ?? null;
}

/** La barre d'un index : visible, et remplie à son pourcentage (rectangles réels) ; `expected` : ce qu'elle écrit. */
function checkBar(
  trial: Trial,
  panel: HTMLElement,
  name: string,
  expected: (written: string, percent: number) => boolean,
): void {
  const bar = barNamed(panel, name);
  const track = bar && find<HTMLElement>("[role=progressbar]", bar);
  const fill = bar && find<HTMLElement>(".index-bar-fill", bar);
  trial.check(`la barre « ${name} » est à l'écran`, track !== null && track !== undefined);
  if (!bar || !track || !fill) return;
  const written = find(".index-bar-percent", bar)?.textContent ?? "";
  const trackBox = rectOf(track);
  const fillBox = rectOf(fill);
  const percent = Number(track.getAttribute("aria-valuenow"));
  trial.measure(`barre ${name}`, { piste: trackBox, remplie: fillBox, écrit: written });
  trial.check(
    `la piste de la barre « ${name} » a une surface`,
    trackBox.width > 0 && trackBox.height > 0,
    `${Math.round(trackBox.width)}x${Math.round(trackBox.height)}`,
  );
  trial.check(
    `la largeur remplie de « ${name} » correspond au pourcentage`,
    Math.abs(fillBox.width - (trackBox.width * percent) / 100) <= PIXEL,
    `${Math.round(fillBox.width)} sur ${Math.round(trackBox.width)} pour ${percent} %`,
  );
  trial.check(
    `le pourcentage de « ${name} » est écrit à côté`,
    expected(written, percent),
    written,
  );
  const probe = document.createElement("span");
  probe.style.color = "var(--palette-orange)";
  document.body.append(probe);
  const orange = getComputedStyle(probe).color;
  probe.remove();
  const colour = getComputedStyle(fill).backgroundColor;
  trial.check(
    `le remplissage de « ${name} » est orange, celui de la palette`,
    colour === orange,
    colour,
  );
}

const SENSE_BAR = "Index de sens";
const NOTES_BAR = "Index des notes";
const NOTES_WRITTEN = /^([\d\u202f\u00a0 ]+) sur ([\d\u202f\u00a0 ]+), (\d+) %$/;

/** « 631 sur 645, 97 % » : le pourcentage écrit est celui de la piste, et les notes faites ne dépassent pas le total. */
function notesWritten(written: string, percent: number): boolean {
  const found = NOTES_WRITTEN.exec(written);
  if (found === null) return false;
  const [done, total] = [found[1], found[2]].map((n) => Number((n ?? "").replace(/\D/g, "")));
  return Number(found[3]) === percent && (done ?? 0) <= (total ?? 0) && (total ?? 0) > 0;
}

async function indexCategory(trial: Trial): Promise<void> {
  const window = await openSettings();
  const panel = await showCategory(window, "Index");
  await until("la barre de l'index de sens", () => barNamed(panel, SENSE_BAR), WAIT);
  await until("la barre de l'index des notes", () => barNamed(panel, NOTES_BAR), WAIT);
  checkBar(trial, panel, SENSE_BAR, (written, percent) => written === `${percent} %`);
  checkBar(trial, panel, NOTES_BAR, notesWritten);
  // Une reconstruction réelle : la barre des notes se redessine et finit pleine, sur le vrai index.
  findAll<HTMLButtonElement>("button", panel)
    .find((b) => b.textContent === "Reconstruire l'index")
    ?.click();
  await until(
    "la fin de la reconstruction de l'index des notes",
    () =>
      findAll("p", panel).some((p) => {
        const text = p.textContent ?? "";
        return text.startsWith("Dernière reconstruction") && !text.includes("aucune");
      })
        ? true
        : null,
    WAIT,
  );
  checkBar(trial, panel, NOTES_BAR, notesWritten);
  const rebuilt = barNamed(panel, NOTES_BAR)?.querySelector("[role=progressbar]");
  trial.check(
    "après la reconstruction, la barre de l'index des notes est pleine",
    rebuilt?.getAttribute("aria-valuenow") === "100",
    String(rebuilt?.getAttribute("aria-valuenow")),
  );
  closeSettings(window);
}

/** Une clé de branchement factice : l'essai ne crée pas de vraie clé, qui ouvrirait une prise dans le dossier personnel. */
const FAKE_KEY: ConnectionInfo = {
  key: {
    secret: "cle-d-essai",
    createdOn: "25 novembre 2026",
    claudeConfig: '{\n  "mcpServers": {}\n}',
    codexConfig: "[mcp_servers.malorean_notes]",
  },
};

/** Dessine dans la catégorie réelle la clé factice et ses blocs, et rend les trois boutons « Copier ». */
async function drawnKeyButtons(panel: HTMLElement): Promise<HTMLButtonElement[]> {
  const frame = await until(
    "la partie « Brancher une IA »",
    // Une fois l'état lu par l'application, pour qu'elle ne redessine pas la partie par-dessus la clé factice.
    () =>
      find("button", panel) === null ? null : find<HTMLElement>(".connection-settings", panel),
    WAIT,
  );
  renderConnectionSettings(frame, FAKE_KEY, [], {
    create: () => undefined,
    revoke: () => undefined,
    allow: () => undefined,
    copy: () => Promise.resolve(true),
  });
  const found = findAll<HTMLButtonElement>(".connection-copyable button", frame);
  if (found.length !== COPY_BUTTONS) throw new Error(`${found.length} boutons « Copier »`);
  return found;
}

/** Les mesures du bouton « Copier » : sa taille, sa place par rapport au texte du bloc. */
function checkCopyButtonBox(trial: Trial, panel: HTMLElement, first: HTMLButtonElement): void {
  const normal = findAll<HTMLButtonElement>("button", panel).find(
    (b) => b.textContent === "Révoquer la clé",
  );
  const box = rectOf(first);
  const text = find(".connection-text", first.parentElement ?? panel);
  trial.measure("boutonCopier", { bouton: box, texte: text === null ? null : rectOf(text) });
  trial.check(
    "le bouton « Copier » est plus haut que 28 points",
    box.height > MIN_HEIGHT,
    `${Math.round(box.height)} points`,
  );
  trial.check(
    "le bouton « Copier » a la hauteur des autres boutons des Réglages",
    normal !== undefined && Math.abs(rectOf(normal).height - box.height) <= PIXEL,
    `${Math.round(box.height)} contre ${normal === undefined ? "?" : Math.round(rectOf(normal).height)}`,
  );
  trial.check(
    "le bouton ne recouvre pas le texte du bloc",
    text !== null && box.y >= rectOf(text).y + rectOf(text).height,
    `bouton à ${Math.round(box.y)}`,
  );
}

/** Sous le titre de chaque bloc, la phrase qui dit dans quel fichier le coller, dans la fenêtre des Réglages. */
function checkWhereSentences(trial: Trial, panel: HTMLElement, window: HTMLElement): void {
  const sentences = findAll<HTMLElement>(".connection-where", panel);
  const frame = rectOf(window);
  const files = sentences.map((sentence) => find("code", sentence)?.textContent ?? "sans fichier");
  trial.check(
    "une phrase « où coller » sous chacun des deux blocs, avec le nom du fichier en style code",
    files.join("|") === [CLAUDE_CONFIG_FILE, CODEX_CONFIG_FILE].join("|"),
    files.join(", "),
  );
  trial.check(
    "les deux phrases et leurs blocs restent dans la largeur de la fenêtre des Réglages",
    findAll<HTMLElement>(".connection-where, .connection-text", panel).every((e) => {
      const box = rectOf(e);
      return box.x >= frame.x && box.x + box.width <= frame.x + frame.width;
    }),
    `fenêtre de ${Math.round(frame.width)} points`,
  );
}

/** Les boutons « Copier » : à la taille des boutons des Réglages, sous le texte ; un clic les passe au vert, « ✓ Copié ». */
async function connectionCategory(trial: Trial): Promise<void> {
  const window = await openSettings();
  const panel = await showCategory(window, "Brancher une IA");
  const copies = await drawnKeyButtons(panel);
  const first = copies[0] as HTMLButtonElement;
  checkCopyButtonBox(trial, panel, first);
  checkWhereSentences(trial, panel, window);
  const before = getComputedStyle(first).color;
  first.click();
  await until("« ✓ Copié »", () => (first.textContent === "✓ Copié" ? true : null), WAIT);
  const probe = document.createElement("span");
  probe.style.color = "var(--success)";
  document.body.append(probe);
  const green = getComputedStyle(probe).color;
  probe.remove();
  trial.check(
    "le bouton passe au vert de la palette après la copie",
    getComputedStyle(first).color === green && before !== green,
    getComputedStyle(first).color,
  );
  await until("« Copier » de nouveau", () => (first.textContent === "Copier" ? true : null), WAIT);
  closeSettings(window);
}

const NEW_FOLDER = "Nouveau dossier…";

/** Ce que le stockage de la vraie fenêtre garde pour ce réglage (une clé par espace de travail). */
function stored(prefix: string): string | null {
  const key = Object.keys(localStorage).find((k) => k.startsWith(prefix));
  return key === undefined ? null : localStorage.getItem(key);
}

/** Choisit une entrée de la liste, comme un choix dans son menu : la valeur change, puis « change » part. */
function choose(select: HTMLSelectElement, label: string): void {
  const option = [...select.options].find((o) => o.text === label);
  if (!option) throw new Error(`entrée « ${label} » introuvable`);
  select.value = option.value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

const lineOf = (panel: HTMLElement, label: string) =>
  findAll<HTMLLabelElement>("label", panel).find((l) => l.textContent === label)?.control;

interface Lists {
  readonly window: HTMLElement;
  readonly panel: HTMLElement;
  readonly templates: HTMLSelectElement;
  readonly journal: HTMLSelectElement;
}

const texts = (select: HTMLSelectElement) => [...select.options].map((o) => o.text);

/** Les deux listes : ce qu'elles proposent (arborescence, retraits) et leurs rectangles réels. */
function checkLists(trial: Trial, { window, templates, journal }: Lists): void {
  trial.measure("entréesModèles", texts(templates));
  trial.measure("entréesJournal", texts(journal));
  const nested = texts(templates).indexOf("⎿ Sous");
  trial.check(
    "les modèles : « Aucun » en tête, puis l'arborescence avec ses retraits",
    texts(templates)[0] === "Aucun" && nested > 0 && texts(templates)[nested - 1] === "Essai",
    texts(templates).join(" | "),
  );
  const forJournal = texts(journal);
  trial.check(
    "le journal : l'arborescence, « Journal » même absent, « Nouveau dossier… » à la fin",
    forJournal.includes("Journal") &&
      forJournal.includes("⎿ Sous") &&
      forJournal.at(-1) === NEW_FOLDER,
    forJournal.join(" | "),
  );
  const [a, b] = [rectOf(templates), rectOf(journal)];
  trial.measure("listes", { modèles: a, journal: b });
  const frame = rectOf(window);
  const inside = (r: typeof a) => r.x >= frame.x && r.x + r.width <= frame.x + frame.width;
  trial.check(
    "les deux listes sont visibles, de même largeur et dans la fenêtre",
    a.width > 0 && a.height > 0 && Math.abs(a.width - b.width) <= PIXEL && inside(a) && inside(b),
    `${Math.round(a.width)}x${Math.round(a.height)} / ${Math.round(b.width)}x${Math.round(b.height)}`,
  );
}

/** « Nouveau dossier… » : le champ sous la liste, un nom refusé, puis un nom et un chemin imbriqué acceptés et gardés. */
async function checkNewFolder(trial: Trial, { panel, journal }: Lists): Promise<void> {
  choose(journal, NEW_FOLDER);
  const input = await until(
    "le champ du nom",
    () => find<HTMLInputElement>(".folder-new-input", panel),
    WAIT,
  );
  const under = rectOf(journal).y + rectOf(journal).height - PIXEL;
  trial.check(
    "le champ du nom est visible sous la liste",
    rectOf(input).width > 0 && rectOf(input).y >= under,
  );
  input.value = "a//b";
  input.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
  );
  trial.check("un nom invalide est refusé", find(".setting-error:not([hidden])", panel) !== null);
  input.value = "Carnet";
  findAll<HTMLButtonElement>("button", panel)
    .find((b) => b.textContent === "Créer")
    ?.click();
  trial.check(
    "« Nouveau dossier… » enregistre le nouveau dossier comme dossier du journal",
    (stored("malorean.journal:") ?? "").includes('"folder":"Carnet"') && journal.value === "Carnet",
    String(stored("malorean.journal:")),
  );
  choose(journal, NEW_FOLDER);
  input.value = "A/B";
  input.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
  );
  trial.check(
    "« Nouveau dossier… » accepte un chemin imbriqué (A/B) et le garde tel quel",
    (stored("malorean.journal:") ?? "").includes('"folder":"A/B"') && journal.value === "A/B",
    String(stored("malorean.journal:")),
  );
}

/** Le choix de dossier : l'arborescence, le choix gardé, « Nouveau dossier… ». */
async function folderChoices(trial: Trial, env: Env): Promise<void> {
  const window = await openSettings();
  const panel = await showCategory(window, "Écriture");
  // La ligne des modèles paraît quand le moteur a dit le choix en cours (fiche 0077).
  const templates = await until(
    "la liste du dossier des modèles",
    () => lineOf(panel, "Dossier des modèles") as HTMLSelectElement | undefined,
    WAIT,
  );
  const journal = lineOf(panel, "Dossier du journal") as HTMLSelectElement | undefined;
  if (!templates || !journal) throw new Error("liste des dossiers introuvable");
  const lists = { window, panel, templates, journal };
  checkLists(trial, lists);
  choose(templates, "⎿ Sous");
  const kept = await until(
    "le dossier des modèles gardé par le moteur",
    async () => (await env.bridge.templatesFolder()) ?? undefined,
    WAIT,
  );
  trial.check(
    "choisir un dossier l'enregistre dans les préférences, côté moteur",
    kept === "Essai/Sous",
    String(kept),
  );
  trial.check(
    "l'interface n'en garde plus de copie dans le stockage de la fenêtre",
    stored("malorean.templates:") === null,
  );
  choose(templates, "Aucun");
  await until(
    "le dossier des modèles effacé par le moteur",
    async () => ((await env.bridge.templatesFolder()) === null ? true : undefined),
    WAIT,
  );
  trial.check("choisir « Aucun » l'efface", (await env.bridge.templatesFolder()) === null);
  await checkNewFolder(trial, lists);
  closeSettings(window);
}

const TABS = [
  "Affichage",
  "Écriture",
  "Favoris",
  "IN/OUT",
  "Saisie vocale",
  "Journal technique",
  "Claude",
  "Index",
  "Brancher une IA",
];

/** Les rectangles réels de la fenêtre, de son titre, de la colonne des catégories et de la croix de fermeture. */
function windowBoxes(window: HTMLElement) {
  const close = closeButton(window);
  const part = (element: Element | null | undefined) => (element ? rectOf(element) : null);
  return {
    fenêtre: rectOf(window),
    titre: part(find("h2", window)),
    colonne: part(find("[role=tablist]", window)),
    fermer: part(close),
  };
}

const sameBox = (a: Rect | null, b: Rect | null) =>
  a !== null &&
  b !== null &&
  (["x", "y", "width", "height"] as const).every((side) => Math.abs(a[side] - b[side]) <= PIXEL);

type Boxes = ReturnType<typeof windowBoxes>;

/** La croix « Fermer » : entièrement dans la fenêtre de l'application, et en haut à droite de la fenêtre des Réglages. */
function checkClose(trial: Trial, { fermer, fenêtre }: Boxes): void {
  const inside =
    fermer !== null &&
    fermer.x >= 0 &&
    fermer.y >= 0 &&
    fermer.x + fermer.width <= globalThis.innerWidth &&
    fermer.y + fermer.height <= globalThis.innerHeight;
  trial.check("la croix « Fermer » est entièrement dans la fenêtre de l'application", inside);
  const corner =
    fermer !== null &&
    Math.abs(fermer.x + fermer.width - (fenêtre.x + fenêtre.width)) < CORNER &&
    Math.abs(fermer.y - fenêtre.y) < CORNER;
  trial.check(
    "la croix « Fermer » est en haut à droite de la fenêtre",
    corner,
    JSON.stringify(fermer),
  );
}

/** La fenêtre des Réglages garde la même taille et la même place sur les huit catégories, la croix dans l'écran. */
async function fixedSize(trial: Trial): Promise<void> {
  const window = await openSettings();
  const first = await showCategory(window, TABS[0] as string).then(() => windowBoxes(window));
  for (const name of TABS) {
    await showCategory(window, name);
    const boxes = windowBoxes(window);
    trial.measure(`fenêtre des Réglages, catégorie ${name}`, boxes);
    for (const part of ["fenêtre", "titre", "colonne", "fermer"] as const) {
      trial.check(
        `catégorie « ${name} » : ${part} à la même place et à la même taille que sur le premier`,
        sameBox(boxes[part], first[part]),
        JSON.stringify(boxes[part]),
      );
    }
  }
  checkClose(trial, first);
  closeSettings(window);
}

/** Les cases des espaces de travail de la catégorie : les cases lues dans la vraie fenêtre, leur état gardé par le vrai Rust. */
async function allowedWorkspacesCategory(trial: Trial, env: Env): Promise<void> {
  const window = await openSettings();
  const panel = await showCategory(window, "Brancher une IA");
  const boxes = () => findAll<HTMLInputElement>(".allowed-workspace input", panel);
  await until(
    "les cases des espaces de travail",
    () => (boxes().length > 0 ? boxes() : null),
    WAIT,
  );
  const names = findAll<HTMLElement>(".allowed-workspace", panel).map((label) => label.textContent);
  const kept = async () => (await env.bridge.listAiWorkspaces()).map((w) => w.allowed);
  trial.measure("espaces de travail et cases", { names, cochées: await kept() });
  trial.check(
    "une case par espace de travail de l'utilisateur, toutes décochées au départ",
    boxes().length === names.length && boxes().every((box) => !box.checked),
    JSON.stringify(names),
  );
  trial.check(
    "les cases de la fenêtre sont celles que Rust garde",
    (await kept()).length === boxes().length && (await kept()).every((allowed) => !allowed),
  );
  const first = boxes()[0] as HTMLInputElement;
  first.click();
  await until(
    "la case cochée gardée par Rust",
    async () => ((await kept())[0] ? true : null),
    WAIT,
  );
  trial.check("la case reste cochée une fois Rust répondu", boxes()[0]?.checked === true);
  boxes()[0]?.click();
  await until(
    "la case décochée gardée par Rust",
    async () => ((await kept())[0] ? null : true),
    WAIT,
  );
  trial.check("la case décochée est gardée décochée", boxes()[0]?.checked === false);
  closeSettings(window);
}

/** Le bouton « Afficher dans le Finder » (actif, assez haut, dans la fenêtre) et le dossier montré (tenant dans la fenêtre). */
function checkLogButton(
  trial: Trial,
  window: HTMLElement,
  panel: HTMLElement,
  shown: HTMLElement,
): void {
  const button = findAll<HTMLButtonElement>("button", panel).find(
    (b) => b.textContent === "Afficher dans le Finder",
  );
  const [frame, box] = [rectOf(window), button ? rectOf(button) : null];
  trial.measure("journal technique", { fenêtre: frame, bouton: box, dossier: rectOf(shown) });
  trial.check(
    "le bouton « Afficher dans le Finder » est actif, visible et dans la fenêtre",
    button !== undefined &&
      !button.disabled &&
      box !== null &&
      box.width > 0 &&
      box.height > MIN_HEIGHT &&
      box.x >= frame.x &&
      box.x + box.width <= frame.x + frame.width,
    box === null ? "absent" : `${Math.round(box.width)}x${Math.round(box.height)}`,
  );
  trial.check(
    "le dossier du journal tient dans la fenêtre, sans être coupé",
    rectOf(shown).x + rectOf(shown).width <= frame.x + frame.width &&
      shown.scrollWidth <= shown.clientWidth + PIXEL,
  );
}

/** La version et le commit (fiche 0165) : ceux que le vrai Rust a fixés à la compilation, montrés tels quels et dans la fenêtre. */
async function checkBuild(trial: Trial, env: Env, window: HTMLElement, panel: HTMLElement) {
  const real = await env.bridge.appBuildInfo();
  const [version, commit] = [".technical-log-version", ".technical-log-commit"].map((selector) =>
    find<HTMLElement>(selector, panel),
  );
  trial.check(
    "la version montrée est celle que Rust donne",
    version?.textContent === real.version && /^\d+\.\d+\.\d+$/.test(real.version),
    String(version?.textContent),
  );
  trial.check(
    "le commit montré est celui de la compilation (12 caractères hexadécimaux), ou « inconnu »",
    real.commit === null
      ? commit?.textContent === "inconnu"
      : /^[0-9a-f]{12}$/.test(real.commit) && (commit?.textContent ?? "").startsWith(real.commit),
    String(commit?.textContent),
  );
  const frame = rectOf(window);
  trial.check(
    "la version et le commit tiennent dans la fenêtre, sans être coupés",
    [version, commit].every(
      (shown) =>
        shown !== null &&
        shown !== undefined &&
        rectOf(shown).x + rectOf(shown).width <= frame.x + frame.width &&
        shown.scrollWidth <= shown.clientWidth + PIXEL,
    ),
  );
}

/** La catégorie « Journal technique » : le dossier du vrai journal est lu par le vrai Rust, montré et atteignable. */
async function technicalLogCategory(trial: Trial, env: Env): Promise<void> {
  const window = await openSettings();
  const panel = await showCategory(window, "Journal technique");
  const shown = await until(
    "le dossier du journal technique",
    () => {
      const folder = find<HTMLElement>(".technical-log-folder", panel);
      return folder && !folder.hidden && folder.textContent?.startsWith("/") ? folder : null;
    },
    WAIT,
  );
  const real = await env.bridge.technicalLogFolder();
  trial.check(
    "le dossier montré est celui que Rust donne, dans le dossier de données de l'application",
    shown.textContent === real && real.endsWith("/logs"),
    String(shown.textContent),
  );
  checkLogButton(trial, window, panel, shown);
  await checkBuild(trial, env, window, panel);
  closeSettings(window);
}

export const settingsScenarios = (env: Env): Scenario[] => [
  { name: "Réglages : catégorie Index, barre de progression", run: (t) => indexCategory(t) },
  {
    name: "Réglages : catégorie Brancher une IA, boutons Copier",
    run: (t) => connectionCategory(t),
  },
  {
    name: "Réglages : catégorie Brancher une IA, cases des espaces de travail",
    run: (t) => allowedWorkspacesCategory(t, env),
  },
  { name: "Réglages : même fenêtre sur les huit catégories", run: (t) => fixedSize(t) },
  {
    name: "Réglages : catégorie Journal technique, dossier réel",
    run: (t) => technicalLogCategory(t, env),
  },
  { name: "Réglages : choix de dossier (modèles, journal)", run: (t) => folderChoices(t, env) },
];
