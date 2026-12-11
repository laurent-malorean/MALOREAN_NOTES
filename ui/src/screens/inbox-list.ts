// La liste de l'écran de l'Inbox (spécification `doc/specs/inbox.md` § 7 et § 9.1, maquette validée le 10/12/2026) :
// les éléments groupés par année puis par semaine (« Semaine 50 · 7–13 décembre », marque « cette semaine », nombre
// d'éléments), une carte par élément, l'encadré des éléments illisibles, ou l'état vide. L'ordre et les groupes viennent
// de Rust ; la liste ne calcule que des textes.
import type { InboxItemItem, InboxKindItem, InboxUnreadableItem, InboxViewItem } from "../bridge";
import { t } from "../i18n";
import { iconButton, textButton } from "../components/base/button";
import { h } from "../components/base/element";
import { type AppIcon, appIcon } from "../components/base/icon";
import { addedText, cardText, isCurrentWeek, weekDatesText } from "../state/inbox";

/** Ce que la liste demande à l'écran. */
export interface InboxListActions {
  open(item: InboxItemItem): void;
  remove(item: InboxItemItem): void;
  /** Coupe l'élément (bouton « Couper » ou ⌘X sur sa carte). */
  cut(item: InboxItemItem): void;
  /** Ouvre un élément illisible comme une note, pour le corriger. */
  openFile(path: string): void;
  /** L'adresse que la fenêtre charge pour un fichier de l'espace de travail (vignette d'une image). */
  address(path: string): string;
  /** La première page d'un PDF de l'espace de travail, dessinée pour sa vignette ; rejette si elle ne se dessine pas. */
  pdfPage(path: string): Promise<HTMLCanvasElement>;
}

/** L'icône d'une sorte d'élément. */
const KIND_ICONS: ReadonlyMap<InboxKindItem, AppIcon> = new Map([
  ["text", "note"],
  ["webAddress", "web"],
  ["image", "image"],
  ["pdf", "pdf"],
]);
const kindIcon = (kind: InboxKindItem): AppIcon => KIND_ICONS.get(kind) ?? "note";

/** Le nom d'une sorte, tel que la carte l'écrit. */
export function kindName(kind: InboxKindItem): string {
  switch (kind) {
    case "text":
      return t("inbox-sorte-texte");
    case "webAddress":
      return t("inbox-sorte-adresse-web");
    case "image":
      return t("inbox-sorte-image");
    case "pdf":
      return t("inbox-sorte-pdf");
  }
}

/** La raison d'un élément illisible, telle que Rust la nomme. */
const REASONS: Readonly<Record<string, () => string>> = {
  kind: () => t("inbox-raison-kind"),
  added: () => t("inbox-raison-added"),
  address: () => t("inbox-raison-address"),
  file: () => t("inbox-raison-file"),
};

/** Une image de l'espace de travail en vignette ; si elle ne se charge pas, l'icône de sa sorte la remplace. */
function picture(thumb: HTMLElement, source: string, fallback: AppIcon): void {
  const image = document.createElement("img");
  image.alt = "";
  image.src = source;
  image.addEventListener("error", () => thumb.replaceChildren(appIcon(fallback)));
  thumb.replaceChildren(image);
}

/** La vignette : l'image, l'image de la page, la première page du PDF, ou l'icône de la sorte. */
function thumbnail(item: InboxItemItem, actions: InboxListActions): HTMLElement {
  const thumb = h("span", "inbox-thumb");
  thumb.setAttribute("aria-hidden", "true");
  const icon = kindIcon(item.kind);
  thumb.append(appIcon(icon));
  const shown = item.kind === "webAddress" ? item.image : item.file;
  if (shown === null) return thumb;
  if (item.kind === "pdf") {
    void actions.pdfPage(shown).then(
      (canvas) => thumb.replaceChildren(canvas),
      () => undefined,
    );
  } else if (item.kind !== "text") picture(thumb, actions.address(shown), icon);
  return thumb;
}

/** Le texte de la carte : sorte et moment d'ajout, titre, lignes, adresse ou site. */
function content(item: InboxItemItem, now: Date): HTMLElement {
  const text = cardText(item);
  const element = h("span", "inbox-item-content");
  const meta = h("span", "inbox-item-meta");
  meta.append(
    appIcon(kindIcon(item.kind)),
    h("span", "inbox-item-kind", kindName(item.kind)),
    h("span", "inbox-item-added", addedText(item.added, now)),
  );
  element.append(meta);
  if (text.unavailable) {
    element.append(
      h("span", "inbox-item-address inbox-item-alone", text.address ?? ""),
      h("span", "inbox-item-lines inbox-item-dim", t("inbox-apercu-indisponible")),
    );
    return element;
  }
  if (text.title !== "") element.append(h("span", "inbox-item-title", text.title));
  if (text.lines.length > 0) {
    const lines = h("span", "inbox-item-lines");
    lines.append(...text.lines.map((line) => h("span", "inbox-item-line", line)));
    element.append(lines);
  }
  if (text.address !== null) element.append(h("span", "inbox-item-address", text.address));
  return element;
}

/** « Coupé : collez-le dans une note (⌘V) », sous le texte d'une carte coupée ; caché sinon. */
function cutNote(): HTMLElement {
  const note = h("span", "inbox-item-cut-note");
  note.hidden = true;
  note.append(appIcon("cut"), h("span", "", t("inbox-coupe")));
  return note;
}

/** Marque la carte de l'élément `path` comme coupée (`null` : aucune) ; les autres perdent leur marque. */
export function markCut(list: HTMLElement, path: string | null): void {
  for (const card of list.querySelectorAll<HTMLElement>(".inbox-item")) {
    const cut = card.dataset.path === path;
    card.classList.toggle("is-cut", cut);
    card.querySelector(".inbox-item-cut")?.setAttribute("aria-pressed", String(cut));
    const note = card.querySelector<HTMLElement>(".inbox-item-cut-note");
    if (note !== null) note.hidden = !cut;
  }
}

/** Un bouton-icône d'une carte, montré au survol et au focus clavier. */
function cardButton(icon: AppIcon, name: string, help: string, className: string) {
  return iconButton(appIcon(icon), name, { look: "icon", className, help });
}

/** Une carte : le bouton qui l'ouvre (vignette et texte), puis « Couper » et « Supprimer », montrés au survol et au focus clavier. */
function card(item: InboxItemItem, now: Date, actions: InboxListActions): HTMLElement {
  const element = h("article", "inbox-item");
  element.dataset.path = item.path;
  const text = content(item, now);
  text.append(cutNote());
  const open = textButton([thumbnail(item, actions), text], {
    className: "inbox-item-open",
    help: t("inbox-ouvrir-aide"),
  });
  open.addEventListener("click", () => actions.open(item));
  open.addEventListener("keydown", (event) => {
    if (event.metaKey && event.key.toLowerCase() === "x") {
      event.preventDefault();
      return actions.cut(item);
    }
    if (event.key !== "Backspace" && event.key !== "Delete") return;
    event.preventDefault();
    actions.remove(item);
  });
  const cut = cardButton("cut", t("commun-couper"), t("inbox-couper-aide"), "inbox-item-cut");
  cut.setAttribute("aria-pressed", "false");
  cut.addEventListener("click", () => actions.cut(item));
  const remove = cardButton(
    "trash",
    t("commun-supprimer"),
    t("inbox-supprimer-aide"),
    "inbox-item-remove",
  );
  remove.addEventListener("click", () => actions.remove(item));
  const buttons = h("div", "inbox-item-actions");
  buttons.append(cut, remove);
  element.append(open, buttons);
  return element;
}

const count = (number: number) => t("inbox-elements", { nombre: number });

/** L'en-tête d'une semaine : son numéro, ses jours, « cette semaine », son nombre d'éléments. */
function weekHead(year: number, number: number, items: number, now: Date): HTMLElement {
  const head = h("h4", "inbox-week");
  head.append(
    h("span", "inbox-week-number", t("inbox-semaine", { numero: number })),
    h("span", "inbox-week-dates", weekDatesText({ year, number })),
  );
  if (isCurrentWeek({ year, number }, now))
    head.append(h("span", "inbox-week-now", t("inbox-cette-semaine")));
  head.append(h("span", "inbox-week-count", count(items)));
  return head;
}

/** L'encadré des éléments illisibles : leur nombre, puis chacun et sa raison ; un clic l'ouvre comme une note. */
function unreadable(files: readonly InboxUnreadableItem[], actions: InboxListActions) {
  const box = h("div", "inbox-unreadable");
  box.setAttribute("role", "note");
  const list = h("ul", "inbox-unreadable-list");
  for (const file of files) {
    const open = textButton(
      t("commun-fichier-illisible", {
        chemin: file.path,
        raison: REASONS[file.reason]?.() ?? file.reason,
      }),
      { look: "link", className: "inbox-unreadable-file" },
    );
    open.addEventListener("click", () => actions.openFile(file.path));
    const line = h("li", "");
    line.append(open);
    list.append(line);
  }
  box.append(
    h("p", "inbox-unreadable-title", t("inbox-illisibles", { nombre: files.length })),
    list,
  );
  return box;
}

/** L'état vide : l'Inbox est vide, et comment y jeter quelque chose. */
function empty(): HTMLElement {
  const element = h("div", "inbox-empty");
  element.append(
    appIcon("inbox"),
    h("p", "inbox-empty-title", t("inbox-vide")),
    h("p", "", t("inbox-vide-rappel")),
  );
  return element;
}

/** Le nombre d'éléments, à côté du titre ; rien quand l'Inbox est vide. */
export const countText = (view: InboxViewItem): string =>
  view.count === 0 ? "" : count(view.count);

/** La liste : l'encadré des illisibles, puis les semaines groupées par année, ou l'état vide. */
export function inboxList(view: InboxViewItem, now: Date, actions: InboxListActions): HTMLElement {
  const element = h("div", "inbox-list");
  if (view.unreadable.length > 0) element.append(unreadable(view.unreadable, actions));
  if (view.weeks.length === 0) {
    element.append(empty());
    return element;
  }
  let year: number | null = null;
  for (const week of view.weeks) {
    if (week.year !== year) {
      year = week.year;
      element.append(h("h3", "inbox-year", String(year)));
    }
    const group = h("section", "inbox-week-group");
    group.append(weekHead(week.year, week.number, week.items.length, now));
    group.append(...week.items.map((item) => card(item, now, actions)));
    element.append(group);
  }
  return element;
}
