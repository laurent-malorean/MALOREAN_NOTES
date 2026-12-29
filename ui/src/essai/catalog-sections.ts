// Les sections du catalogue vivant (`catalog.ts`, fiche 0164) : chaque composant de base et assemblé de
// `doc/developpement/design-system.md` § 4, avec l'exemple montré dans chacun de ses états.
import { textButton, iconButton, type ButtonLook } from "../components/base/button";
import { checkbox, radioButton, slider } from "../components/base/choice-input";
import {
  APP_ICONS,
  CANVAS_ICONS,
  FORMAT_ICON_PATHS,
  appIcon,
  canvasIcon,
  formatIcon,
} from "../components/base/icon";
import { connectSearchField } from "../components/base/search-field";
import { setHelp } from "../components/base/tooltip";
import { showContextMenu } from "../components/assembled/context-menu";
import { askConfirmation } from "../components/assembled/confirmation";
import { dateField } from "../components/assembled/date-picker";
import { buildFormatBar } from "../components/assembled/format-bar";
import { connectPanelEdges } from "../components/assembled/panel-edges";
import { openPicker } from "../components/assembled/picker";
import { connectHeightHandle } from "../components/assembled/height-handle";
import { multilineInput } from "../components/assembled/multiline-input";
import { segmented } from "../components/assembled/segmented";
import { unreadableFiles } from "../components/assembled/unreadable-files";
import { choiceField, numberField } from "../components/assembled/settings-controls";
import { tagField } from "../components/assembled/tag-field";
import { createViewControls } from "../components/assembled/view-controls";
import { buildWindowBar } from "../components/assembled/window-bar";
import { annotationsSection } from "./catalog-annotations";
import {
  type ChoiceField,
  DEFAULT_SETTINGS,
  type NumberField,
  SETTING_FIELDS,
} from "../state/settings";

/** Un état d'un exemple : son nom, et ce qu'il fait à l'élément montré. */
export interface State {
  readonly name: string;
  readonly apply?: (element: HTMLElement) => void;
}

/** Une ligne du catalogue : un composant (ou une variante), et l'exemple montré dans chacun de ses états. */
export interface Row {
  readonly name: string;
  readonly make: () => HTMLElement;
  readonly states: readonly State[];
  /** L'élément qui reçoit l'état, dans l'exemple (l'exemple lui-même par défaut). */
  readonly target?: (example: HTMLElement) => HTMLElement;
}

export interface Section {
  readonly title: string;
  readonly rows: readonly Row[];
}

/** Des boutons segmentés : les choix de l'apparence, le deuxième choisi ; grisés sur demande. */
function segmentedExample(disabled: boolean): HTMLElement {
  const appearance = SETTING_FIELDS.find((one) => one.key === "appearance") as ChoiceField;
  const wrapper = document.createElement("div");
  wrapper.append(
    segmented({
      name: "catalogue",
      label: appearance.label,
      choices: appearance.choices.map((choice) => ({ value: choice.value, content: choice.label })),
      current: appearance.choices[1]?.value ?? "",
      choose: () => {},
      disabled,
    }).element,
  );
  return wrapper;
}

const REST: State = { name: "repos" };
const HOVERED: State = { name: "survol", apply: (e) => e.classList.add("catalog-hover") };
const FOCUSED: State = { name: "focus clavier", apply: (e) => e.classList.add("catalog-focus") };
const DISABLED: State = {
  name: "grisé",
  apply: (e) => ((e as HTMLButtonElement | HTMLInputElement).disabled = true),
};
const INTERACTIVE = [REST, HOVERED, FOCUSED, DISABLED];
const CHECKED: State = { name: "coché", apply: (e) => ((e as HTMLInputElement).checked = true) };
const FILLED: State = { name: "rempli", apply: (e) => ((e as HTMLInputElement).value = "projet") };

const nothing = () => undefined;
const first = (selector: string) => (example: HTMLElement) =>
  example.querySelector<HTMLElement>(selector) as HTMLElement;
const box = (...children: Node[]) => {
  const element = document.createElement("div");
  element.className = "catalog-example";
  element.append(...children);
  return element;
};

const LOOKS: readonly ButtonLook[] = ["tool", "link", "primary", "danger"];

function buttons(): Section {
  const rows: Row[] = LOOKS.map((look) => ({
    name: `Bouton « ${look} »`,
    make: () => textButton("Enregistrer", { look }),
    states: INTERACTIVE,
  }));
  rows.push({
    name: "Bouton-icône",
    make: () => iconButton(appIcon("trash"), "Placer dans la corbeille", { look: "icon" }),
    states: INTERACTIVE,
  });
  return { title: "Bouton (composant de base)", rows };
}

function choices(): Section {
  const states = [REST, CHECKED, HOVERED, FOCUSED, DISABLED];
  return {
    title: "Contrôles de choix (composant de base)",
    rows: [
      { name: "Case à cocher", make: () => checkbox({ label: "Case" }), states },
      {
        name: "Bouton radio",
        make: () => radioButton({ name: "catalogue", label: "Choix" }),
        states,
      },
      {
        name: "Curseur à crans",
        make: () => slider({ max: 3, value: 1 }),
        states: INTERACTIVE,
      },
    ],
  };
}

function searchField(): HTMLInputElement {
  const field = document.createElement("input");
  field.type = "search";
  field.className = "search-field";
  field.placeholder = "Rechercher dans toutes les notes";
  connectSearchField(field, nothing);
  return field;
}

function staticTooltip(): HTMLElement {
  const bubble = document.createElement("div");
  bubble.className = "help-tooltip catalog-static";
  const name = document.createElement("span");
  name.className = "help-tooltip-name";
  name.textContent = "Nouvelle note";
  const keys = document.createElement("span");
  keys.className = "help-tooltip-shortcut";
  keys.textContent = "⌘N";
  bubble.append(name, keys);
  return bubble;
}

function helped(): HTMLElement {
  const button = iconButton(appIcon("add"), "Nouvelle note", { look: "icon" });
  setHelp(button, "Nouvelle note", "⌘N");
  return box(button, staticTooltip());
}

const icons =
  <T extends string>(names: readonly T[], draw: (name: T) => SVGSVGElement) =>
  () =>
    box(...names.map((name) => draw(name)));

function baseOthers(): Section {
  return {
    title: "Autres composants de base",
    rows: [
      {
        name: "Champ de recherche",
        make: searchField,
        states: [{ name: "vide" }, FILLED, FOCUSED, DISABLED],
      },
      { name: "Bulle d'aide", make: helped, states: [{ name: "montrée" }] },
      { name: "Icônes des menus et listes", make: icons(APP_ICONS, appIcon), states: [REST] },
      { name: "Icônes du canvas", make: icons(CANVAS_ICONS, canvasIcon), states: [REST] },
      {
        name: "Icônes de la barre de mise en forme",
        make: icons(
          Object.keys(FORMAT_ICON_PATHS) as Parameters<typeof formatIcon>[0][],
          formatIcon,
        ),
        states: [REST],
      },
    ],
  };
}

/** Le menu contextuel ouvert, posé dans le catalogue au lieu de flotter sur la fenêtre. */
function openMenu(): HTMLElement {
  showContextMenu(0, 0, [
    { label: "Ouvrir dans un nouvel onglet", icon: "new-tab", shortcut: "Cmd+T", run: nothing },
    { label: "Renommer", icon: "edit", disabled: true, run: nothing },
    { label: "Placer dans la corbeille", icon: "trash", separatorBefore: true, run: nothing },
  ]);
  const menu = document.querySelector<HTMLElement>(".context-menu") as HTMLElement;
  menu.classList.add("catalog-static");
  return box(menu);
}

/** Un bouton qui ouvre pour de vrai une fenêtre native (sélecteur, confirmation) : elle ne se montre qu'une à la fois. */
function opener(text: string, open: (dialog: HTMLDialogElement) => void): () => HTMLElement {
  return () => {
    const dialog = document.createElement("dialog");
    const button = textButton(text, { look: "tool" });
    button.addEventListener("click", () => open(dialog));
    return box(button, dialog);
  };
}

function surfaces(): Section {
  const live = [{ name: "ouvert au clic" }];
  return {
    title: "Composants assemblés qui ouvrent une surface",
    rows: [
      { name: "Menu contextuel", make: openMenu, states: [{ name: "ouvert" }] },
      {
        name: "Sélecteur",
        states: live,
        make: opener("Ouvrir le sélecteur", (dialog) =>
          openPicker(dialog, {
            label: "Ouverture rapide",
            placeholder: "Nom de la note",
            empty: "Aucune note",
            entries: (query) => ["Courses", "Projet", "Réunion"].filter((n) => n.includes(query)),
            describe: (label) => ({ label }),
            choose: nothing,
          }),
        ),
      },
      {
        name: "Confirmation",
        states: live,
        make: opener(
          "Demander une confirmation",
          (dialog) =>
            void askConfirmation(dialog, {
              question: "Placer « Courses » dans la corbeille ?",
              confirm: "Placer dans la corbeille",
            }),
        ),
      },
    ],
  };
}

function fields(): Section {
  return {
    title: "Composants assemblés qui ouvrent une surface : champs",
    rows: [
      {
        name: "Champ d'étiquettes",
        make: () =>
          tagField({
            tags: ["projet", "urgent"],
            suggestions: [{ name: "salon", count: 2 }],
            change: nothing,
          }),
        states: [
          REST,
          {
            name: "focus clavier",
            apply: (e) => first(".tag-input")(e).classList.add("catalog-focus"),
          },
        ],
      },
      {
        name: "Champ d'étiquettes vide",
        make: () => tagField({ tags: [], suggestions: [], change: nothing }),
        states: [{ name: "vide" }],
      },
      {
        name: "Sélecteur de date",
        make: () =>
          dateField({
            value: "2026-12-03",
            label: "Échéance",
            today: "2026-12-03",
            clearable: true,
            change: nothing,
          }).element,
        states: [REST, FOCUSED, DISABLED],
        target: first("input"),
      },
      {
        name: "Sélecteur de date vide",
        make: () =>
          dateField({
            value: "",
            label: "Échéance",
            today: "2026-12-03",
            clearable: true,
            change: nothing,
          }).element,
        states: [{ name: "vide" }],
      },
    ],
  };
}

function formatBar(): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "format-bar";
  buildFormatBar(bar, nothing);
  return bar;
}

function viewControls(): HTMLElement {
  const controls = createViewControls({
    ...{ zoomOut: nothing, zoomIn: nothing, fitAll: nothing, exportImage: nothing },
    help: nothing,
  });
  controls.zoom(1);
  controls.exportable(false);
  controls.element.classList.add("catalog-static");
  return controls.element;
}

function windowBar(): HTMLElement {
  const left = document.createElement("div");
  left.className = "window-left catalog-static";
  buildWindowBar(left);
  return left;
}

const field = (key: string) => SETTING_FIELDS.find((f) => f.key === key);
const editing = () => {
  let settings = DEFAULT_SETTINGS;
  return { current: () => settings, apply: (next: typeof settings) => void (settings = next) };
};

/** Le réglage nombre, avec une saisie refusée : son message d'erreur paraît. */
function refusedNumber(): HTMLElement {
  const row = numberField(field("charactersPerPage") as NumberField, editing());
  const input = row.querySelector("input") as HTMLInputElement;
  input.value = "abc";
  input.dispatchEvent(new Event("input"));
  return row;
}

/** Les bords des panneaux, sur une fenêtre réduite à quatre panneaux. */
function panelEdges(): HTMLElement {
  const area = box();
  area.classList.add("catalog-panels");
  for (const name of ["folders", "notes-panel", "claude-column", "claude-column codex-column"]) {
    const panel = document.createElement("div");
    panel.className = name;
    area.append(panel);
  }
  connectPanelEdges(area, { getItem: () => null, setItem: nothing, removeItem: nothing });
  return area;
}

/** Une poignée de hauteur entre deux zones, sans effet. */
function heightHandleExample(): HTMLElement {
  const container = document.createElement("div");
  connectHeightHandle({
    ...{ label: "Hauteur", container, side: "above" },
    place: (handle) => container.append(handle),
    zone: { fix: nothing, release: nothing, bounds: () => ({ now: 100, min: 50, max: 200 }) },
    kept: { load: () => null, save: nothing, forget: nothing },
  });
  return container;
}

/** Les boutons segmentés, la poignée de hauteur, la zone de saisie multiligne et l'encadré des fichiers illisibles, dans leurs états. */
function choiceRows(): Row[] {
  return [
    {
      name: "Boutons segmentés",
      make: () => segmentedExample(false),
      states: [
        REST,
        { name: "survol", apply: (e) => HOVERED.apply?.(first(".segmented-option")(e)) },
        { name: "focus clavier", apply: (e) => FOCUSED.apply?.(first("input")(e)) },
        { name: "grisé", apply: (e) => e.replaceChildren(segmentedExample(true)) },
      ],
    },
    {
      name: "Poignée de hauteur",
      make: heightHandleExample,
      states: [REST, HOVERED, FOCUSED],
      target: first(".height-handle"),
    },
    {
      name: "Zone de saisie multiligne",
      make: () =>
        multilineInput({ label: "Écrire", placeholder: "Écrire… (⌘↩ pour ajouter)" }).field,
      states: [
        { name: "vide" },
        { name: "survol", apply: (e) => HOVERED.apply?.(e) },
        { name: "focus clavier", apply: (e) => FOCUSED.apply?.(e) },
        {
          name: "rempli",
          apply: (e) => ((e as HTMLTextAreaElement).value = "Rappeler Paul\nRelire la clause"),
        },
        DISABLED,
      ],
    },
    {
      name: "Encadré des fichiers illisibles",
      make: () =>
        unreadableFiles({
          title: "2 fichiers illisibles",
          files: [
            { path: "in-out/a.md", text: "in-out/a.md : titre absent" },
            { path: "in-out/b.md", text: "in-out/b.md : mois futur" },
          ],
          open: () => {},
        }) as HTMLElement,
      states: [REST, HOVERED, FOCUSED],
      target: first(".unreadable-files-file"),
    },
  ];
}

function bars(): Section {
  return {
    title: "Composants assemblés sans surface",
    rows: [
      {
        name: "Barre de mise en forme",
        make: formatBar,
        states: [REST, HOVERED, FOCUSED],
        target: first(".format-button"),
      },
      {
        name: "Barre de contrôles de la vue",
        make: viewControls,
        states: [REST, HOVERED, FOCUSED],
        target: first(".view-controls-button"),
      },
      {
        name: "Réserve gauche de la bande du haut",
        make: windowBar,
        states: [REST, HOVERED, FOCUSED],
        target: first(".window-button"),
      },
      {
        name: "Réglage nombre",
        make: () => numberField(field("charactersPerPage") as NumberField, editing()),
        states: [REST, FOCUSED, DISABLED],
        target: first("input"),
      },
      { name: "Réglage nombre refusé", make: refusedNumber, states: [{ name: "erreur" }] },
      ...choiceRows(),
      {
        name: "Liste déroulante",
        make: () => choiceField(field("claudeChangesAfterWeb") as ChoiceField, editing()),
        states: [REST, FOCUSED, DISABLED],
        target: first("select"),
      },
      {
        name: "Bords des panneaux",
        make: panelEdges,
        states: [REST, HOVERED, FOCUSED],
        target: first(".panel-edge"),
      },
    ],
  };
}

export const SECTIONS: readonly Section[] = [
  buttons(),
  choices(),
  baseOthers(),
  surfaces(),
  fields(),
  bars(),
  annotationsSection(),
];
