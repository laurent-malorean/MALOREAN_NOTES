// Essai de l'application réelle (fiche 0145) : le lecteur de PDF dans la vraie fenêtre (WKWebView de Tauri). Un PDF de trois
// pages est joint à une note par la vraie commande `attach_file`, puis lu : la première page est nette (définition de
// l'écran), « page suivante » montre la deuxième, le zoom change la taille des pages, et un PDF protégé par un mot de passe
// dit pourquoi il ne s'affiche pas. Aucune requête n'est bloquée par la politique de sécurité de la fenêtre (le moteur
// et son processus de travail viennent de l'application).
import type { Scenario, Trial } from "../runner";
import { messageOf } from "../runner";
import { until } from "../wait";
import { type Env, find, notesFolder, readDisk } from "./env";

const WAIT = 20_000;
const READER = ".cm-content .pdf-reader";

const reader = () => find<HTMLElement>(READER);
const button = (name: string) => find<HTMLButtonElement>(`${READER} button[aria-label="${name}"]`);
const pageInput = () => find<HTMLInputElement>(`${READER} .pdf-reader-page-input`);
const zoomList = () => find<HTMLSelectElement>(`${READER} .pdf-reader-zoom`);
const canvasOf = (page: number) =>
  find<HTMLCanvasElement>(`${READER} [data-page="${page}"] canvas`);
const placeWidth = () =>
  find<HTMLElement>(`${READER} [data-page="1"]`)?.getBoundingClientRect().width;

/** Les trois octets rouge, vert, bleu du pixel (x, y) du dessin. */
function pixel(canvas: HTMLCanvasElement, x: number, y: number): number[] {
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  return [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
}

/** Les blocages de la politique de sécurité de la fenêtre, notés tant que le scénario dure. */
function watchViolations(): { list: string[]; stop: () => void } {
  const list: string[] = [];
  const listen = (event: Event) => {
    const violation = event as SecurityPolicyViolationEvent;
    list.push(`${violation.violatedDirective} : ${violation.blockedURI}`);
  };
  document.addEventListener("securitypolicyviolation", listen);
  return { list, stop: () => document.removeEventListener("securitypolicyviolation", listen) };
}

/** Joint `name` (dans `Fixtures/`) à une note neuve, par la vraie commande, et ouvre la note. */
async function noteWithPdf(env: Env, trial: Trial, name: string): Promise<boolean> {
  const bytes = await readDisk(`${notesFolder(env)}/Fixtures/${name}`);
  trial.check(
    `le PDF d'essai ${name} est dans l'espace de travail`,
    bytes !== null,
    `${bytes?.length ?? 0} octets`,
  );
  if (bytes === null) return false;
  const note = await env.bridge.createNote("");
  const file = new File([bytes as BlobPart], name, { type: "application/pdf" });
  const link = await env.bridge
    .attachFile(note.path, file, { kind: "dropped", fileName: name })
    .catch((error: unknown) => ({ failure: messageOf(error) }));
  const markdown = "markdown" in link ? link.markdown : null;
  trial.check(
    "attach_file rend le lien Markdown du PDF",
    markdown !== null,
    markdown ?? ("failure" in link ? link.failure : ""),
  );
  if (markdown === null) return false;
  const content = await env.bridge.readNote(note.path);
  await env.bridge.saveNote(
    note.path,
    `${content.content}\n\n${markdown}\n\nFin de la note.\n`,
    content.fingerprint,
  );
  env.open(note.path);
  return true;
}

/** Le dessin d'une page est net, et son bandeau (en haut) a la couleur attendue. */
function checkFirstPage(trial: Trial, first: HTMLCanvasElement): void {
  const css = first.getBoundingClientRect().width;
  trial.measure("page 1 : largeur montrée (px)", Math.round(css));
  trial.measure("page 1 : définition du dessin (px)", first.width);
  trial.measure("rapport de l'écran", window.devicePixelRatio);
  trial.check(
    "la page 1 est nette : un pixel dessiné pour chaque pixel d'écran",
    first.width >= Math.floor(css * window.devicePixelRatio) - 1,
    `${first.width} px dessinés pour ${css.toFixed(1)} px montrés à ${window.devicePixelRatio}`,
  );
  const [red = 0, green = 255] = bannerOf(first);
  trial.check(
    "le bandeau de la page 1 est rouge",
    red > 180 && green < 80,
    `rouge ${red}, vert ${green}`,
  );
  const total = find(`${READER} .pdf-reader-page-total`)?.textContent ?? "";
  trial.check(
    "« 1 sur 3 »",
    pageInput()?.value === "1" && total.includes("3"),
    `${pageInput()?.value} ${total}`,
  );
  trial.check(
    "« Page précédente » est grisé à la page 1",
    button("Page précédente")?.disabled === true,
  );
}

/** Le pixel du bandeau coloré d'une page : à un quart de la largeur, à un huitième de la hauteur. */
const bannerOf = (canvas: HTMLCanvasElement) =>
  pixel(canvas, Math.floor(canvas.width / 4), Math.floor(canvas.height / 8));

async function readsAPdf(env: Env, trial: Trial): Promise<void> {
  const violations = watchViolations();
  try {
    if (!(await noteWithPdf(env, trial, "lecteur.pdf"))) return;
    const shown = await until("le lecteur dans la note", reader, WAIT).catch(() => null);
    trial.check("la note montre le lecteur de PDF à la place du lien", shown !== null);
    const first = await until("la page 1 dessinée", () => canvasOf(1), WAIT).catch(() => null);
    trial.check("la page 1 est dessinée", first !== null, shown?.textContent?.slice(0, 120));
    if (first === null) return;
    checkFirstPage(trial, first);
    await nextPage(trial);
    await zoom(trial);
    trial.check(
      "aucune requête bloquée par la politique de sécurité",
      violations.list.length === 0,
      violations.list.join(" | "),
    );
  } finally {
    violations.stop();
  }
}

async function nextPage(trial: Trial): Promise<void> {
  button("Page suivante")?.click();
  const second = await until("la page 2 dessinée", () => canvasOf(2), WAIT).catch(() => null);
  trial.check(
    "« Page suivante » montre « 2 sur 3 » et dessine la page 2",
    second !== null && pageInput()?.value === "2",
  );
  const [red = 255, green = 0] = second === null ? [] : bannerOf(second);
  trial.check("le bandeau de la page 2 est vert", green > red, `rouge ${red}, vert ${green}`);
}

async function zoom(trial: Trial): Promise<void> {
  const list = zoomList();
  if (list !== null) {
    list.value = "0.5";
    list.dispatchEvent(new Event("change"));
  }
  trial.check(
    "zoom à 50 % : la page fait 200 px de large",
    placeWidth() === 200,
    `${placeWidth()} px`,
  );
  button("Zoom avant")?.click();
  trial.check("« Zoom avant » passe à 75 % (300 px)", placeWidth() === 300, `${placeWidth()} px`);
  const sharp = () => {
    const canvas = canvasOf(1);
    return canvas !== null && canvas.width >= Math.floor(300 * window.devicePixelRatio) - 1
      ? canvas
      : null;
  };
  const redrawn = await until("la page 1 redessinée à 75 %", sharp, WAIT).catch(() => null);
  trial.check(
    "la page 1 est redessinée nette au nouveau zoom",
    redrawn !== null,
    `${canvasOf(1)?.width} px`,
  );
}

async function protectedPdf(env: Env, trial: Trial): Promise<void> {
  if (!(await noteWithPdf(env, trial, "lecteur-protege.pdf"))) return;
  const message = await until(
    "le message du PDF protégé",
    () => find<HTMLElement>(`${READER} [role=alert]`),
    WAIT,
  ).catch(() => null);
  trial.check(
    "un PDF protégé par un mot de passe dit pourquoi il ne s'affiche pas",
    message !== null && /mot de passe/.test(message.textContent ?? ""),
    message?.textContent ?? "aucun message",
  );
  trial.check(
    "les pages ne sont pas montrées",
    find(`${READER} .pdf-reader-pages`)?.hasAttribute("hidden") === true,
  );
}

export const pdfReaderScenarios = (env: Env): Scenario[] => [
  { name: "Lecteur de PDF : lire un PDF joint à une note", run: (t) => readsAPdf(env, t) },
  { name: "Lecteur de PDF : un PDF protégé par un mot de passe", run: (t) => protectedPdf(env, t) },
];
