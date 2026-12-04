// Réglages : la fenêtre qui les change, et l'affichage qui les suit, comme le clair ou sombre du Mac.
import type { Editor } from "../editor/editor";
import { showDisplay } from "../screens/display";
import { openSettings } from "../screens/settings-view";
import type { PreferenceStorage } from "../state/focus-preference";
import { loadSettings, saveSettings, type Settings } from "../state/settings";
import { SETTINGS_CATEGORIES, saveSettingsCategory } from "../state/settings-categories";
import type { OpenColumns } from "./columns";
import { createInterfaceLanguage, type InterfaceLanguageDeps } from "./interface-language";
import {
  createTechnicalLogSettings,
  type TechnicalLogSettingsDeps,
} from "./technical-log-settings";

export interface SettingsParts {
  /** L'élément racine de l'interface (`html`), qui porte les réglages d'affichage. */
  readonly documentElement: HTMLElement;
  readonly settings: HTMLDialogElement;
  readonly settingsButton: HTMLElement;
}

/** Ce que l'on sait de l'apparence du Mac : sombre ou non, et quand elle change. */
export interface SystemAppearance {
  readonly matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
}

/** Une partie de l'écran de réglages qui gère elle-même ses réglages : les modèles, le journal, le sens. */
export interface SettingsGroups {
  settingsGroups(): readonly HTMLElement[];
  /** Pourquoi la langue de l'interface ne peut pas changer maintenant (une saisie vocale, un téléchargement), ou rien. */
  languageRefusal?(): string | null;
}

export interface SettingsDeps extends Pick<InterfaceLanguageDeps, "show" | "error"> {
  readonly backend: InterfaceLanguageDeps["backend"] & TechnicalLogSettingsDeps["backend"];
  /** Lance une action sans l'attendre ; son erreur éventuelle est montrée. */
  readonly run: TechnicalLogSettingsDeps["run"];
  readonly columns: Pick<OpenColumns, "panes" | "flushAll">;
  /** Recharge la fenêtre quand la langue change ; celle du navigateur par défaut. */
  readonly reload?: () => void;
  /** Où les réglages sont gardés d'une session à l'autre. */
  readonly storage: PreferenceStorage;
  /** L'apparence du Mac ; celle du navigateur par défaut. */
  readonly systemDark?: SystemAppearance;
  /** Qui donne des parties de plus à la fenêtre des réglages, faites à chaque ouverture, dans cet ordre. */
  readonly groups: () => readonly SettingsGroups[];
}

export interface AppSettings {
  /** Ouvre la fenêtre des réglages. */
  open(): void;
  /** Ouvre la fenêtre des réglages sur l'onglet de cet identifiant (« Index »…, qui ne change pas avec la langue) ; un identifiant inconnu laisse le dernier onglet. */
  openCategory(name: string): void;
  /** Règle l'éditeur d'une nouvelle colonne sur les réglages en cours. */
  configure(editor: Editor): void;
  /** Au démarrage : la langue gardée par Rust devient celle de l'interface (fenêtre rechargée si elle n'était pas la bonne). */
  reconcileLanguage(): Promise<void>;
}

/** Relie le bouton des réglages, et applique les réglages gardés. */
export function connectSettings(parts: SettingsParts, deps: SettingsDeps): AppSettings {
  let settings = loadSettings(deps.storage);
  const systemDark = deps.systemDark ?? matchMedia("(prefers-color-scheme: dark)");
  const showSettingsDisplay = () =>
    showDisplay(parts.documentElement, settings, systemDark.matches);
  const apply = (next: Settings) => {
    settings = next;
    deps.columns
      .panes()
      .forEach((pane) => pane.editor.setCharactersPerPage(next.charactersPerPage));
    showSettingsDisplay();
    saveSettings(deps.storage, next);
  };
  // En apparence automatique, l'application suit le Mac quand il passe de clair à sombre.
  systemDark.addEventListener("change", showSettingsDisplay);
  const language = createInterfaceLanguage({
    ...{ backend: deps.backend, show: deps.show, error: deps.error },
    ...{ columns: deps.columns, storage: deps.storage },
    reload: deps.reload ?? (() => location.reload()),
    refusal: () =>
      deps
        .groups()
        .find((source) => source.languageRefusal?.())
        ?.languageRefusal?.() ?? null,
  });
  const technicalLog = createTechnicalLogSettings({
    backend: deps.backend,
    run: deps.run,
    show: deps.show,
  });
  const open = () => {
    const extra = [language, technicalLog, ...deps.groups()].flatMap((source) =>
      source.settingsGroups(),
    );
    openSettings(parts.settings, settings, apply, extra, deps.storage);
  };
  const openCategory = (name: string) => {
    const index = SETTINGS_CATEGORIES.findIndex((tab) => tab.id === name);
    if (index >= 0) saveSettingsCategory(deps.storage, index);
    open();
  };
  parts.settingsButton.addEventListener("click", open);
  apply(settings);
  return {
    open,
    openCategory,
    configure: (editor) => editor.setCharactersPerPage(settings.charactersPerPage),
    reconcileLanguage: language.reconcile,
  };
}
