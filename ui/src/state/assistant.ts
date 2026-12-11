// L'assistant d'une colonne (fiche 0176) : Claude Code ou Codex. Une seule colonne d'assistant,
// créée deux fois ; ce qui change d'un assistant à l'autre est ici : les textes qui le nomment, lui
// ou son compte, et le catalogue de ses modèles. Les autres textes de la colonne sont communs.
import type { CodexEffortItem } from "../bridge";
import { t } from "../i18n";
import type { PreferenceStorage } from "./focus-preference";

/**
 * Les réglages d'un tour : le modèle (nom propre à l'assistant) et le niveau d'effort choisis ; « ultra » n'existe que
 * chez certains modèles de Codex.
 */
export interface AssistantSettings {
  readonly model: string | null;
  readonly effort: CodexEffortItem | null;
}

/** Un choix de la liste du modèle ou du niveau d'effort, avec son nom. */
export interface SettingChoice<T> {
  readonly value: T;
  readonly label: string;
}

/** Les modèles d'un assistant : leur liste, ce que dit la pastille, et les réglages gardés. */
export interface ModelCatalog {
  models(): readonly SettingChoice<string>[];
  /** Les niveaux d'effort proposés avec le modèle `model` (`null` : le modèle par défaut), du plus bas au plus haut. */
  efforts(model: string | null): readonly SettingChoice<CodexEffortItem>[];
  /** Les réglages ramenés à un choix valide : un niveau que le modèle ne déclare pas devient le plus proche en dessous (« Ultra » devient « Max »). */
  settled(settings: AssistantSettings): AssistantSettings;
  /** Ce que dit la pastille des réglages ; `used` : le modèle qui a répondu, s'il est connu. */
  text(settings: AssistantSettings, used: string | null): string;
  load(storage: PreferenceStorage): AssistantSettings;
  save(storage: PreferenceStorage, settings: AssistantSettings): void;
}

/** Ce que le magasin a gardé, avant que l'assistant ne le reconnaisse. */
export interface StoredSettings {
  readonly model: unknown;
  readonly effort: unknown;
}

const NOTHING_STORED: StoredSettings = { model: null, effort: null };

/**
 * Le seul magasin des réglages d'un tour, pour tous les assistants : une entrée par assistant (`malorean.claudeSettings`,
 * `malorean.codexSettings`), effacée quand rien n'est choisi. `recognized` garde ce que l'assistant reconnaît ; rien
 * de choisi s'il n'y a rien de gardé, si c'est illisible ou si le stockage est refusé.
 */
export function settingsStore(
  assistant: "claude" | "codex",
  recognized: (stored: StoredSettings) => AssistantSettings,
): Pick<ModelCatalog, "load" | "save"> {
  const key = `malorean.${assistant}Settings`;
  return {
    load: (storage) => {
      try {
        // Rien de gardé se lit « null », un objet vide : rien de choisi.
        const stored = Object(JSON.parse(String(storage.getItem(key)))) as Record<string, unknown>;
        return recognized({ model: stored["model"], effort: stored["effort"] });
      } catch {
        return recognized(NOTHING_STORED);
      }
    },
    save: (storage, settings) => {
      try {
        if (settings.model === null && settings.effort === null) storage.removeItem(key);
        else storage.setItem(key, JSON.stringify(settings));
      } catch {
        // Préférence de confort : la perdre n'empêche rien.
      }
    },
  };
}

/** Les textes qui nomment l'assistant ou son compte. */
export interface AssistantTexts {
  name(): string;
  hide(): string;
  placeholder(): string;
  inputLabel(): string;
  checking(): string;
  working(): string;
  otherTabRunning(): string;
  empty(): string;
  failed(reason: string): string;
  webHeldBack(): string;
  allowHelp(): string;
  tabReplying(): string;
  tabTitleReplying(title: string): string;
  accountChecking(): string;
  accountSignedOut(): string;
  accountSignedIn(): string;
  accountNamed(name: string): string;
  accountEverywhere(): string;
  accountConnected(): string;
  accountDisconnected(): string;
  accountLoggingOut(): string;
  accountChanging(): string;
  accountDuringTurn(): string;
  accountChangeHelp(): string;
  accountLogOutHelp(): string;
  accountLogInHelp(): string;
  accountMenuHelp(): string;
  settingsHelp(): string;
  limitExplained(): string;
  limitClose(): string;
  limitReached(): string;
}

export const CLAUDE_TEXTS: AssistantTexts = {
  name: () => t("commun-claude-code"),
  hide: () => t("claude-colonne-masquer"),
  placeholder: () => t("claude-message-placeholder"),
  inputLabel: () => t("claude-message-etiquette"),
  checking: () => t("claude-verification"),
  working: () => t("claude-travaille"),
  otherTabRunning: () => t("claude-autre-onglet-repond"),
  empty: () => t("claude-vide"),
  failed: (raison) => t("claude-echec", { raison }),
  webHeldBack: () => t("claude-garde-fou-web"),
  allowHelp: () => t("claude-garde-fou-autoriser-aide"),
  tabReplying: () => t("claude-onglet-repond"),
  tabTitleReplying: (titre) => t("claude-onglet-titre-repond", { titre }),
  accountChecking: () => t("claude-compte-titre-verification"),
  accountSignedOut: () => t("claude-compte-titre-non-connecte"),
  accountSignedIn: () => t("claude-compte-titre-connecte"),
  accountNamed: (nom) => t("claude-compte-titre-nom", { nom }),
  accountEverywhere: () => t("claude-compte-partout"),
  accountConnected: () => t("claude-compte-connecte"),
  accountDisconnected: () => t("claude-compte-deconnecte"),
  accountLoggingOut: () => t("claude-compte-deconnexion-en-cours"),
  accountChanging: () => t("claude-compte-changement-en-cours"),
  accountDuringTurn: () => t("claude-compte-pendant-tour"),
  accountChangeHelp: () => t("claude-compte-changer-aide"),
  accountLogOutHelp: () => t("claude-compte-deconnecter-aide"),
  accountLogInHelp: () => t("claude-compte-connecter-aide"),
  accountMenuHelp: () => t("claude-compte-menu-aide"),
  settingsHelp: () => t("claude-reglages-aide"),
  limitExplained: () => t("claude-limite-expliquee"),
  limitClose: () => t("claude-limite-proche"),
  limitReached: () => t("claude-limite-atteinte-aide"),
};

export const CODEX_TEXTS: AssistantTexts = {
  name: () => t("commun-codex"),
  hide: () => t("codex-colonne-masquer"),
  placeholder: () => t("codex-message-placeholder"),
  inputLabel: () => t("codex-message-etiquette"),
  checking: () => t("codex-verification"),
  working: () => t("codex-travaille"),
  otherTabRunning: () => t("codex-autre-onglet-repond"),
  empty: () => t("codex-vide"),
  failed: (raison) => t("codex-echec", { raison }),
  webHeldBack: () => t("codex-garde-fou-web"),
  allowHelp: () => t("codex-garde-fou-autoriser-aide"),
  tabReplying: () => t("codex-onglet-repond"),
  tabTitleReplying: (titre) => t("codex-onglet-titre-repond", { titre }),
  accountChecking: () => t("codex-compte-titre-verification"),
  accountSignedOut: () => t("codex-compte-titre-non-connecte"),
  accountSignedIn: () => t("codex-compte-titre-connecte"),
  accountNamed: (nom) => t("codex-compte-titre-nom", { nom }),
  accountEverywhere: () => t("codex-compte-partout"),
  accountConnected: () => t("codex-compte-connecte"),
  accountDisconnected: () => t("codex-compte-deconnecte"),
  accountLoggingOut: () => t("codex-compte-deconnexion-en-cours"),
  accountChanging: () => t("codex-compte-changement-en-cours"),
  accountDuringTurn: () => t("codex-compte-pendant-tour"),
  accountChangeHelp: () => t("codex-compte-changer-aide"),
  accountLogOutHelp: () => t("codex-compte-deconnecter-aide"),
  accountLogInHelp: () => t("codex-compte-connecter-aide"),
  accountMenuHelp: () => t("codex-compte-menu-aide"),
  settingsHelp: () => t("codex-reglages-aide"),
  limitExplained: () => t("codex-limite-expliquee"),
  limitClose: () => t("codex-limite-proche"),
  limitReached: () => t("codex-limite-atteinte-aide"),
};
