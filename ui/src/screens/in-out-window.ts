// La fenêtre d'ajout et de modification d'un IN ou d'un OUT (spécification `doc/specs/in-out.md` § 9.2), posée dans la
// fenêtre d'action du design system. Champs, dans l'ordre : IN ou OUT, titre (le focus y va), taille avec son poids et
// les exemples, mois et année (sans mois futur), lien vers une note, texte. « Annuler » et « Ajouter » ou
// « Enregistrer » ; « Supprimer » à gauche en modification. Un titre vide est signalé et rien n'est écrit ; le reste des
// règles (mois futur, titre) est celle de Rust, qui refuse ce qu'il refuse.
import type {
  InOrOutDraftItem,
  InOrOutItem,
  InOrOutKindItem,
  InOutSizeItem,
  InOutWeightsItem,
} from "../bridge";
import { t } from "../i18n";
import { monthName, upperFirst } from "../i18n/dates";
import { type ActionWindow, openActionWindow } from "../components/assembled/action-window";
import { iconButton, textButton } from "../components/base/button";
import { h } from "../components/base/element";
import { appIcon } from "../components/base/icon";
import { monthKept, monthsOffered, SIZES, yearsOffered } from "../state/in-out";
import { sizeName } from "./in-out-setting";

/** Ce que la fenêtre ouvre : un ajout (de la sorte `kind`) ou la modification de `entry`. */
export interface InOrOutWindowStart {
  readonly kind: InOrOutKindItem;
  readonly entry: InOrOutItem | null;
  readonly currentYear: number;
  readonly currentMonth: number;
  readonly weights: InOutWeightsItem;
}

/** Ce que la fenêtre demande à l'application. */
export interface InOrOutWindowActions {
  /** Écrit l'IN ou l'OUT ; dit si c'est fait (la fenêtre se ferme alors). */
  save(draft: InOrOutDraftItem): Promise<boolean>;
  /** Met l'IN ou l'OUT montré à la corbeille (modification seulement). */
  remove(): void;
  /** Fait choisir une note ; rend son titre, `null` si on annule. */
  chooseNote(): Promise<string | null>;
  /** La fenêtre vient de se fermer. */
  closed(): void;
}

const windowTitle = (kind: InOrOutKindItem, editing: boolean) =>
  t(
    editing
      ? kind === "in"
        ? "in-out-titre-modifier-in"
        : "in-out-titre-modifier-out"
      : kind === "in"
        ? "in-out-titre-ajouter-in"
        : "in-out-titre-ajouter-out",
  );

/** Un champ : son nom (relié au contrôle s'il en a un seul), le contrôle, ce qui suit. */
function field(name: string, control: HTMLElement, ...after: HTMLElement[]): HTMLElement {
  const element = h("div", "in-out-field");
  const named = control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement;
  const label = h(named ? "label" : "span", "in-out-field-name", name);
  if (label instanceof HTMLLabelElement) label.htmlFor = control.id;
  element.append(label, control, ...after);
  return element;
}

/** Des boutons segmentés : un bouton par choix, le choisi marqué (`aria-pressed`). */
function segmented<T extends string>(
  label: string,
  choices: readonly { value: T; content: (Node | string)[]; className?: string }[],
  current: T,
  choose: (value: T) => void,
): { element: HTMLElement; set: (value: T) => void } {
  const element = h("div", "in-out-segmented");
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", label);
  const buttons = choices.map((one) => {
    const button = textButton(one.content, { className: `in-out-segment ${one.className ?? ""}` });
    button.dataset.value = one.value;
    button.addEventListener("click", () => (set(one.value), choose(one.value)));
    return button;
  });
  const set = (value: T) =>
    buttons.forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.value === value)),
    );
  set(current);
  element.append(...buttons);
  return { element, set };
}

function select(label: string, values: readonly number[], text: (value: number) => string) {
  const element = document.createElement("select");
  element.className = "in-out-select";
  element.setAttribute("aria-label", label);
  for (const value of values) element.add(new Option(text(value), String(value)));
  return element;
}

/** Le lien vers une note : son titre et une croix qui le retire, ou « Aucune note » et « Choisir une note… ». */
function linkField(initial: string | null, choose: () => Promise<string | null>) {
  let link = initial;
  const box = h("div", "in-out-link-box");
  const show = () => {
    if (link === null) {
      const pick = textButton(t("in-out-choisir-une-note"), { look: "tool" });
      pick.addEventListener("click", () => {
        void choose().then((title) => {
          if (title === null) return;
          link = title;
          show();
        });
      });
      box.replaceChildren(h("span", "in-out-link-none", t("in-out-aucune-note")), pick);
    } else {
      const remove = iconButton(appIcon("close"), t("in-out-retirer-le-lien"), { look: "icon" });
      remove.addEventListener(
        "click",
        () => ((link = null), show(), box.querySelector("button")?.focus()),
      );
      box.replaceChildren(h("span", "in-out-link-title", `[[${link}]]`), remove);
    }
  };
  show();
  return { box, value: () => link };
}

/** Le titre et son erreur : vide, il passe en rouge avec « Le titre est obligatoire. » dessous. */
function titleField(initial: string) {
  const input = document.createElement("input");
  input.id = "in-out-title";
  input.className = "in-out-input";
  input.value = initial;
  const error = h("p", "in-out-error", t("in-out-titre-obligatoire"));
  error.id = "in-out-title-error";
  error.hidden = true;
  input.setAttribute("aria-describedby", error.id);
  const mark = (wrong: boolean) => {
    input.setAttribute("aria-invalid", String(wrong));
    error.hidden = !wrong;
  };
  mark(false);
  input.addEventListener("input", () => {
    if (input.value.trim() !== "") mark(false);
  });
  return { input, error, mark };
}

/** Le mois et l'année : deux listes, sans mois futur ; changer d'année garde le mois s'il reste permis. */
function monthFields(start: InOrOutWindowStart) {
  const { currentYear, currentMonth, entry } = start;
  const years = select(t("in-out-annee"), yearsOffered(currentYear, entry?.year ?? null), String);
  years.value = String(entry?.year ?? currentYear);
  const months = select(t("commun-mois"), [], (month) => upperFirst(monthName(month)));
  const fill = (wanted: number) => {
    const offered = monthsOffered(Number(years.value), currentYear, currentMonth);
    months.replaceChildren(...offered.map((m) => new Option(upperFirst(monthName(m)), String(m))));
    months.value = String(monthKept(wanted, offered));
  };
  fill(entry?.month ?? currentMonth);
  years.addEventListener("change", () => fill(Number(months.value)));
  const pair = h("div", "in-out-month-pair");
  pair.append(months, years);
  return { pair, months, years };
}

/** Le choix IN ou OUT, chacun avec son sous-titre. */
function kindChoice(kind: InOrOutKindItem, choose: (value: InOrOutKindItem) => void) {
  return segmented(
    t("in-out-sorte"),
    (["in", "out"] as const).map((value) => ({
      value,
      className: value,
      content: [
        t(value === "in" ? "commun-type-in" : "commun-type-out"),
        h("small", "", t(value === "in" ? "in-out-sorte-in" : "in-out-sorte-out")),
      ],
    })),
    kind,
    choose,
  );
}

/** Le choix de la taille, chacune avec son poids en points. */
function sizeChoice(
  size: InOutSizeItem,
  weights: InOutWeightsItem,
  choose: (value: InOutSizeItem) => void,
) {
  return segmented(
    t("in-out-taille"),
    SIZES.map((value) => ({
      value,
      content: [sizeName(value), h("small", "", t("in-out-points", { nombre: weights[value] }))],
    })),
    size,
    choose,
  );
}

/** Le texte, facultatif. */
function textField(initial: string): HTMLTextAreaElement {
  const text = document.createElement("textarea");
  text.id = "in-out-text";
  text.className = "in-out-input in-out-text";
  text.value = initial;
  return text;
}

/** Les valeurs de départ : celles de l'IN ou de l'OUT modifié, sinon un ajout vide de la sorte choisie. */
function initial(start: InOrOutWindowStart) {
  const { entry } = start;
  if (entry === null) {
    return { kind: start.kind, size: "small" as InOutSizeItem, title: "", link: null, text: "" };
  }
  return {
    kind: entry.kind,
    size: entry.size,
    title: entry.title,
    link: entry.link,
    text: entry.text,
  };
}

/** Les champs de la fenêtre et le brouillon qu'ils donnent. */
function windowFields(start: InOrOutWindowStart, actions: InOrOutWindowActions) {
  const first = initial(start);
  const state = { kind: first.kind, size: first.size };
  const title = titleField(first.title);
  const examples = h("p", "in-out-help");
  const kinds = kindChoice(state.kind, (value) => ((state.kind = value), onKind()));
  const sizes = sizeChoice(state.size, start.weights, (value) => (state.size = value));
  const month = monthFields(start);
  const link = linkField(first.link, actions.chooseNote);
  const text = textField(first.text);
  const optional = (name: string) => `${name} ${t("in-out-facultatif")}`;
  const body = [
    field(t("in-out-sorte"), kinds.element),
    field(t("commun-titre"), title.input, title.error),
    field(t("in-out-taille"), sizes.element, examples),
    field(t("commun-mois"), month.pair, h("p", "in-out-help", t("in-out-mois-aide"))),
    field(optional(t("in-out-lien")), link.box),
    field(optional(t("in-out-texte")), text),
  ];
  let onKind = () => {};
  const draft = (): InOrOutDraftItem => ({
    ...{
      title: title.input.value,
      kind: state.kind,
      size: state.size,
      text: text.value,
      link: link.value(),
    },
    ...{ month: Number(month.months.value), year: Number(month.years.value) },
  });
  const showKind = (heading: Element | null, editing: boolean) => {
    if (heading !== null) heading.textContent = windowTitle(state.kind, editing);
    examples.textContent = t(state.kind === "in" ? "in-out-exemples-in" : "in-out-exemples-out");
    title.input.placeholder = t(
      state.kind === "in" ? "in-out-titre-exemple-in" : "in-out-titre-exemple-out",
    );
    kinds.set(state.kind);
  };
  const follow = (heading: Element | null, editing: boolean) => {
    onKind = () => showKind(heading, editing);
    onKind();
  };
  return { state, title, body, draft, follow };
}

/** Ouvre la fenêtre d'ajout ou de modification. */
export function openInOrOutWindow(
  start: InOrOutWindowStart,
  actions: InOrOutWindowActions,
): ActionWindow {
  const editing = start.entry !== null;
  const fields = windowFields(start, actions);
  let saving = false;
  const save = async () => {
    if (saving) return;
    if (fields.title.input.value.trim() === "") {
      fields.title.mark(true);
      fields.title.input.focus();
      return;
    }
    saving = true;
    try {
      if (await actions.save(fields.draft())) window.close();
    } finally {
      saving = false;
    }
  };
  const cancel = textButton(t("commun-annuler"), { look: "tool" });
  const confirm = textButton(t(editing ? "commun-enregistrer" : "commun-ajouter"), {
    look: "primary",
  });
  const remove = textButton(t("commun-supprimer"), { look: "danger" });
  confirm.addEventListener("click", () => void save());
  remove.addEventListener("click", () => (window.close(), actions.remove()));
  const window = openActionWindow({
    ...{ title: windowTitle(fields.state.kind, editing), body: fields.body },
    ...(editing ? { footStart: [remove] } : {}),
    ...{ footEnd: [cancel, confirm], focus: fields.title.input },
    ...{ submit: () => void save(), closed: actions.closed },
  });
  cancel.addEventListener("click", () => window.close());
  fields.follow(window.panel.querySelector(".action-window-title"), editing);
  return window;
}
