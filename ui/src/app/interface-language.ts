// La langue de l'interface (fiche 0122) : le choix des réglages, gardé par Rust (`preferences.json`) et copié dans le
// stockage de l'interface, lu avant tout au démarrage. Changer de langue enregistre d'abord ce qui est tapé, garde le
// choix, puis recharge la fenêtre : les textes sont lus à la construction des écrans. Refusé tant qu'une saisie vocale
// ou un téléchargement de modèle dure.
import type * as Bridge from "../bridge";
import { supportedLanguages, t } from "../i18n";
import {
  AUTOMATIC,
  choiceOfKept,
  keptOfChoice,
  loadLanguageChoice,
  saveLanguageChoice,
} from "../i18n/language-choice";
import { type LanguageOption, languageGroup } from "../screens/language-setting";
import type { PreferenceStorage } from "../state/focus-preference";
import type { OpenColumns } from "./columns";
import type { MessageKind } from "./messages";

export interface InterfaceLanguageDeps {
  readonly backend: Pick<typeof Bridge, "interfaceLanguage" | "chooseInterfaceLanguage">;
  readonly columns: Pick<OpenColumns, "flushAll">;
  /** La copie du choix, lue avant tout au démarrage. */
  readonly storage: PreferenceStorage;
  /** Pourquoi la langue ne peut pas changer maintenant (saisie vocale ou téléchargement en cours), ou rien. */
  readonly refusal: () => string | null;
  /** Recharge la fenêtre. */
  readonly reload: () => void;
  show(message: string, kind?: MessageKind): void;
  error(error: unknown): void;
}

export interface InterfaceLanguage {
  /** La partie « Langue » des réglages. */
  settingsGroups(): HTMLElement[];
  /**
   * Au démarrage : Rust garde le vrai choix. S'il n'est pas celui de la copie (stockage vidé, choix fait par ailleurs),
   * la copie est refaite et la fenêtre rechargée dans la bonne langue, une fois.
   */
  reconcile(): Promise<void>;
}

/** Les noms des langues, chacun dans sa propre langue, dans l'ordre de la liste ; il en faut un par langue que le catalogue parle. */
const names: Readonly<Record<string, () => string>> = {
  fr: () => t("reglages-langue-francais"),
  en: () => t("reglages-langue-anglais"),
  "pt-BR": () => t("reglages-langue-portugues-do-brasil"),
  it: () => t("reglages-langue-italiano"),
  es: () => t("reglages-langue-espanol"),
  de: () => t("reglages-langue-deutsch"),
};

/** « Automatique » (dans la langue de l'interface), puis chaque langue du catalogue dans sa propre langue. */
export function languageOptions(): LanguageOption[] {
  return [
    { value: AUTOMATIC, label: t("commun-automatique") },
    ...Object.entries(names)
      .filter(([code]) => supportedLanguages().includes(code))
      .map(([code, name]) => ({ value: code, label: name() })),
  ];
}

export function createInterfaceLanguage(deps: InterfaceLanguageDeps): InterfaceLanguage {
  const choose = async (choice: string): Promise<boolean> => {
    const refused = deps.refusal();
    if (refused !== null) {
      deps.show(refused, "error");
      return false;
    }
    await deps.columns.flushAll();
    await deps.backend.chooseInterfaceLanguage(keptOfChoice(choice));
    saveLanguageChoice(deps.storage, choice);
    deps.reload();
    return true;
  };
  return {
    settingsGroups: () => [
      languageGroup({
        options: languageOptions(),
        chosen: loadLanguageChoice(deps.storage),
        choose: (choice) =>
          choose(choice).catch((error: unknown) => {
            deps.error(error);
            return false;
          }),
      }),
    ],
    reconcile: async () => {
      const kept = choiceOfKept(await deps.backend.interfaceLanguage());
      if (kept === loadLanguageChoice(deps.storage)) return;
      saveLanguageChoice(deps.storage, kept);
      // Stockage refusé : la copie ne se relit pas, recharger ne servirait qu'à boucler.
      if (loadLanguageChoice(deps.storage) === kept) deps.reload();
    },
  };
}
