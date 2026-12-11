// Écran de réglages : une fenêtre par-dessus l'application, qui applique chaque réglage dès qu'il est changé.
// À gauche, la colonne des catégories (chacune avec son icône) ; à droite, la page de la catégorie ouverte.
import { t } from "../i18n";
import type { PreferenceStorage } from "../state/focus-preference";
import { SETTING_FIELDS, type Settings } from "../state/settings";
import {
  CATEGORY_SHOWN,
  categoryMoved,
  DISPLAY_CATEGORY,
  loadSettingsCategory,
  placeInCategories,
  SETTINGS_CATEGORIES,
  saveSettingsCategory,
  sectionTitle,
} from "../state/settings-categories";
import { type AppIcon, appIcon } from "../components/base/icon";
import { choiceField, type Editing, numberField } from "../components/assembled/settings-controls";
import { settingsPreview } from "./settings-preview";
import { iconButton, textButton } from "../components/base/button";

/** L'icône de chaque catégorie, par son identifiant. */
const CATEGORY_ICONS: Readonly<Record<string, AppIcon>> = {
  Affichage: "palette",
  Écriture: "edit",
  Favoris: "star",
  "IN/OUT": "in-out",
  Inbox: "inbox",
  "Saisie vocale": "microphone",
  "Journal technique": "lines",
  Claude: "claude",
  Codex: "codex",
  Index: "search",
  "Brancher une IA": "plug",
};

/** Les réglages d'une partie de l'écran, sous son titre. */
function group(name: string, editing: Editing): HTMLElement {
  const fieldset = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = name;
  const fields = SETTING_FIELDS.filter((f) => f.group === name).map((f) =>
    f.kind === "number" ? numberField(f, editing) : choiceField(f, editing),
  );
  fieldset.append(legend, ...fields);
  return fieldset;
}

/** Le titre d'une partie de l'écran, qui dit dans quelle catégorie elle va. */
const groupName = (element: HTMLElement) => element.querySelector("legend")?.textContent as string;

/** Le bouton d'une catégorie dans la colonne : son icône et son nom. */
function categoryButton(index: number): HTMLButtonElement {
  const category = SETTINGS_CATEGORIES[index] as (typeof SETTINGS_CATEGORIES)[number];
  const button = textButton([]);
  button.id = `settings-tab-${index}`;
  button.setAttribute("role", "tab");
  button.setAttribute("aria-controls", `settings-panel-${index}`);
  const name = document.createElement("span");
  name.textContent = category.name;
  button.append(appIcon(CATEGORY_ICONS[category.id] as AppIcon), name);
  return button;
}

/** La page d'une catégorie : son nom en titre, ses parties (le titre d'une partie qui répète le nom est masqué), l'aperçu pour l'affichage. */
function categoryPanel(index: number, groups: readonly HTMLElement[]): HTMLElement {
  const category = SETTINGS_CATEGORIES[index] as (typeof SETTINGS_CATEGORIES)[number];
  const section = document.createElement("section");
  section.id = `settings-panel-${index}`;
  section.className = "settings-panel";
  section.setAttribute("role", "tabpanel");
  section.setAttribute("aria-labelledby", `settings-tab-${index}`);
  const title = document.createElement("h3");
  title.className = "settings-panel-title";
  title.textContent = category.name;
  section.append(title, ...groups);
  if (category.id === DISPLAY_CATEGORY.id) section.append(settingsPreview());
  for (const legend of section.querySelectorAll<HTMLElement>(":scope > fieldset > legend"))
    legend.hidden = legend.textContent === category.name;
  return section;
}

/** La colonne des catégories (un titre de groupe là où il y en a un) et la page de chacune : une seule est montrée. */
function categories(panels: readonly HTMLElement[][], storage: PreferenceStorage): HTMLElement {
  const list = document.createElement("div");
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-orientation", "vertical");
  list.setAttribute("aria-label", t("reglages-vue-categories"));
  list.className = "settings-categories";
  const body = document.createElement("div");
  body.className = "settings-panels";
  const buttons = SETTINGS_CATEGORIES.map((_, index) => categoryButton(index));
  const sections = panels.map((groups, index) => categoryPanel(index, groups));
  const select = (selected: number) => {
    buttons.forEach((button, index) => {
      button.setAttribute("aria-selected", String(index === selected));
      button.tabIndex = index === selected ? 0 : -1;
    });
    sections.forEach((section, index) => (section.hidden = index !== selected));
    // Les parties de la catégorie montrée l'apprennent (la rubrique « Serveurs MCP » lit sa liste à ce moment).
    for (const part of sections[selected]?.children ?? [])
      part.dispatchEvent(new Event(CATEGORY_SHOWN));
    saveSettingsCategory(storage, selected);
  };
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => select(index));
    button.addEventListener("keydown", (event) => {
      const moved = categoryMoved(index, event.key, buttons.length);
      if (moved === null) return;
      event.preventDefault();
      select(moved);
      (buttons[moved] as HTMLElement).focus();
    });
  });
  select(loadSettingsCategory(storage));
  buttons.forEach((button, index) => {
    const heading = sectionTitle(index);
    if (heading === null) return list.append(button);
    const title = document.createElement("span");
    title.setAttribute("role", "presentation");
    title.className = "settings-section-title";
    title.textContent = heading;
    list.append(title, button);
  });
  body.append(...sections);
  const element = document.createElement("div");
  element.className = "settings-columns";
  element.append(list, body);
  return element;
}

/** La croix de fermeture, en haut à droite : le formulaire a `method="dialog"`, son envoi ferme la fenêtre. */
function closeButton(): HTMLButtonElement {
  // Bouton du formulaire « dialog » : il ferme la fenêtre.
  return iconButton(appIcon("close"), t("commun-fermer"), {
    className: "settings-close",
    submit: true,
  });
}

/**
 * Ouvre l'écran de réglages sur `settings` ; chaque changement valable est passé à `onChange`.
 * `extra` : des parties de plus, qui gèrent elles-mêmes leurs réglages, après les autres. Chaque
 * partie va dans sa catégorie ; la dernière catégorie ouverte, gardée dans `storage`, se rouvre.
 * Pas de bouton de validation : on ferme par Échap ou par la croix.
 */
export function openSettings(
  dialog: HTMLDialogElement,
  settings: Settings,
  onChange: (next: Settings) => void,
  extra: readonly HTMLElement[],
  storage: PreferenceStorage,
): void {
  let current = settings;
  const editing: Editing = {
    current: () => current,
    apply: (next) => {
      current = next;
      onChange(next);
    },
  };
  const form = document.createElement("form");
  form.method = "dialog";
  const title = document.createElement("h2");
  title.textContent = t("commun-reglages");
  const names = [...new Set(SETTING_FIELDS.map((f) => f.group))];
  const elements = [...names.map((name) => group(name, editing)), ...extra];
  const placed = placeInCategories(
    elements.map((element) => ({
      name: groupName(element),
      category: element.dataset["settingsCategory"],
      element,
    })),
  );
  const panels = placed.map((category) => category.map((item) => item.element));
  // La croix vient après le contenu dans l'ordre de Tab (le premier Tab va à la catégorie ouverte) et se place en haut à droite.
  form.append(title, categories(panels, storage), closeButton());
  dialog.replaceChildren(form);
  dialog.showModal();
  // `showModal` donne le focus au premier élément focalisable, qui n'est pas forcément la catégorie ouverte et se
  // retrouve entouré d'un cadre : la fenêtre elle-même le prend, sans cadre ; le premier Tab va à la catégorie
  // ouverte (les autres sont hors de l'ordre de Tab).
  dialog.tabIndex = -1;
  dialog.focus();
}
