// Barre de saisie de la colonne Claude Code : sous la zone du message, des pastilles cliquables,
// comme Claude Code dans VS Code — modèle de Claude et niveau d'effort (un clic ouvre leur choix),
// sous-agents en cours, seulement quand au moins un travaille (un clic déplie la carte des agents),
// durée de la réponse, limite d'utilisation et remplissage du contexte (bulle d'aide au survol),
// notes jointes (« Note jointe : titre », une croix pour retirer, « + Joindre une note » pour en
// joindre) (fiches 0032 et 0135).
import { t } from "../i18n";
import {
  type AssistantSettings,
  type AssistantTexts,
  CLAUDE_TEXTS,
  type ModelCatalog,
} from "../state/assistant";
import type { AgentMap } from "../state/agent-map";
import { type ClaudeLoad, contextChip, type LoadChip, limitChip } from "../state/claude-load";
import {
  type AttachedNote,
  CLAUDE_MODELS,
  elapsedText,
  NO_SETTINGS,
  runningAgents,
  runningAgentsText,
  type SettingChoice,
} from "../state/claude-input-bar";
import { textButton } from "../components/base/button";

export interface InputBarHandlers {
  /** Le modèle ou le niveau d'effort choisi : les réglages deviennent `settings`. */
  chooseSettings(settings: AssistantSettings): void;
  /** Déplie la carte des agents. */
  showAgentMap(): void;
  /** Fait choisir une note à joindre. */
  attach(): void;
  /** Retire la note jointe `path`. */
  detach(path: string): void;
}

export interface InputBarView {
  showSettings(settings: AssistantSettings): void;
  /** Le nombre de sous-agents en cours ; la pastille se cache à zéro. */
  showAgents(map: AgentMap): void;
  /**
   * La charge annoncée par Claude Code, à l'instant `nowMs` : la version du modèle sur la pastille
   * des réglages, la limite d'utilisation et le remplissage du contexte ; chaque pastille se cache
   * tant que ce qu'elle montre n'est pas connu.
   */
  showLoad(load: ClaudeLoad, nowMs: number): void;
  /** La durée de la réponse en cours ; rien hors d'un tour. */
  showElapsed(elapsedMs: number | null): void;
  showAttachments(notes: readonly AttachedNote[]): void;
}

const defaultChoice = () => t("claude-reglages-defaut");

function button(className: string, text: string, title: string): HTMLButtonElement {
  return textButton(text, { className, help: title });
}

/** Un groupe du choix des réglages : son nom, « Par défaut », puis chaque choix, l'actuel coché. */
function group<T>(
  name: string,
  choices: readonly SettingChoice<T>[],
  current: T | null,
  choose: (value: T | null) => void,
): HTMLElement {
  const section = document.createElement("div");
  section.className = "claude-settings-group";
  section.setAttribute("role", "group");
  section.setAttribute("aria-label", name);
  const heading = document.createElement("span");
  heading.className = "claude-settings-heading";
  heading.textContent = name;
  section.append(heading);
  for (const { value, label } of [{ value: null, label: defaultChoice() }, ...choices]) {
    const item = button("claude-settings-choice", label, label);
    item.setAttribute("role", "menuitemradio");
    item.setAttribute("aria-checked", String(value === current));
    item.addEventListener("click", () => choose(value));
    section.append(item);
  }
  return section;
}

/**
 * La pastille des réglages et leur choix, ajoutés à `chips` ; rend la fonction qui montre les
 * réglages. Un clic ailleurs ou Échap ferme le choix.
 */
function settingsPicker(
  chips: HTMLElement,
  choose: InputBarHandlers["chooseSettings"],
  { catalog, texts }: AssistantOfBar,
): (settings: AssistantSettings, model: string | null) => void {
  let settings: AssistantSettings = NO_SETTINGS;
  const chip = button("claude-chip claude-settings-chip", "", texts.settingsHelp());
  chip.setAttribute("aria-haspopup", "menu");
  chip.setAttribute("aria-expanded", "false");
  const menu = document.createElement("div");
  menu.className = "claude-settings-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", texts.settingsHelp());
  menu.hidden = true;
  chips.append(chip, menu);
  const fillMenu = () =>
    menu.replaceChildren(
      group(t("claude-reglages-modele"), catalog.models(), settings.model, (model) =>
        choose({ ...settings, model }),
      ),
      group(
        t("claude-reglages-effort"),
        catalog.efforts(settings.model),
        settings.effort,
        (effort) => choose({ ...settings, effort }),
      ),
    );
  const showMenu = (open: boolean) => {
    menu.hidden = !open;
    chip.setAttribute("aria-expanded", String(open));
  };
  chip.addEventListener("click", () => showMenu(menu.hidden === true));
  document.addEventListener("mousedown", (event) => {
    const target = event.target as Node;
    if (!menu.contains(target) && !chip.contains(target)) showMenu(false);
  });
  chips.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || menu.hidden) return;
    showMenu(false);
    chip.focus();
  });
  fillMenu();
  return (next, model) => {
    settings = next;
    chip.textContent = catalog.text(next, model);
    fillMenu();
  };
}

/** La pastille d'une note jointe : « Note jointe : », son titre, et une croix pour la retirer. */
function attachedChip({ path, title }: AttachedNote, detach: (path: string) => void) {
  const chip = document.createElement("span");
  chip.className = "claude-chip claude-attached-note";
  chip.title = path;
  const label = document.createElement("span");
  label.className = "claude-attached-label";
  label.textContent = t("claude-note-jointe-etiquette");
  const name = document.createElement("span");
  name.className = "claude-attached-title";
  name.textContent = title;
  const removal = t("claude-note-retirer", { titre: title });
  const remove = button("claude-detach", "×", removal);
  remove.setAttribute("aria-label", removal);
  remove.addEventListener("click", () => detach(path));
  chip.append(label, name, remove);
  return chip;
}

/** Une pastille de la charge, cachée tant que ce qu'elle montre n'est pas connu. */
function loadChip(className: string): HTMLElement {
  const chip = document.createElement("span");
  chip.className = `claude-chip ${className}`;
  chip.hidden = true;
  return chip;
}

/** Montre `shown` dans la pastille `chip`, avec son niveau (couleur d'alerte), ou la cache. */
function showLoadChip(chip: HTMLElement, shown: LoadChip | null) {
  chip.hidden = shown === null;
  chip.textContent = shown?.text ?? "";
  chip.title = shown?.title ?? "";
  chip.dataset["level"] = shown?.level ?? "normal";
}

/** L'assistant de la barre : ses modèles, et les textes qui le nomment. */
export interface AssistantOfBar {
  readonly catalog: ModelCatalog;
  readonly texts: AssistantTexts;
}

const CLAUDE_BAR: AssistantOfBar = { catalog: CLAUDE_MODELS, texts: CLAUDE_TEXTS };

/** Remplit `chips` (la rangée de pastilles de la barre de saisie) et branche ses clics. */
export function createInputBarView(
  chips: HTMLElement,
  handlers: InputBarHandlers,
  assistant: AssistantOfBar = CLAUDE_BAR,
): InputBarView {
  const showSettingsAndModel = settingsPicker(
    chips,
    (chosen) => handlers.chooseSettings(chosen),
    assistant,
  );
  let settings: AssistantSettings = NO_SETTINGS;
  let model: string | null = null;
  const agentsChip = button("claude-chip claude-agents-chip", "", t("claude-agents-carte-montrer"));
  agentsChip.hidden = true;
  const elapsed = document.createElement("span");
  elapsed.className = "claude-chip claude-elapsed";
  elapsed.title = t("claude-duree-reponse");
  elapsed.hidden = true;
  const attached = document.createElement("span");
  attached.className = "claude-attachments";
  const attach = button(
    "claude-chip claude-attach",
    `+ ${t("claude-joindre-note")}`,
    t("claude-joindre-note"),
  );
  attach.setAttribute("aria-label", t("claude-joindre-note"));
  const limit = loadChip("claude-limit");
  const context = loadChip("claude-context");
  chips.append(agentsChip, elapsed, limit, context, attached, attach);
  agentsChip.addEventListener("click", () => handlers.showAgentMap());
  attach.addEventListener("click", () => handlers.attach());
  return {
    showSettings: (next) => {
      settings = next;
      showSettingsAndModel(settings, model);
    },
    showAgents: (map) => {
      const none = runningAgents(map) === 0;
      agentsChip.hidden = none;
      agentsChip.textContent = none ? "" : runningAgentsText(map);
    },
    showLoad: (load, nowMs) => {
      model = load.model;
      showSettingsAndModel(settings, model);
      showLoadChip(limit, limitChip(load.limits, nowMs, assistant.texts));
      showLoadChip(context, contextChip(load.context));
    },
    showElapsed: (elapsedMs) => {
      elapsed.hidden = elapsedMs === null;
      elapsed.textContent = elapsedMs === null ? "" : elapsedText(elapsedMs);
    },
    showAttachments: (notes) =>
      attached.replaceChildren(
        ...notes.map((note) => attachedChip(note, (path) => handlers.detach(path))),
      ),
  };
}
