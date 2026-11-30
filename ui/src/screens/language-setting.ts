// Réglages, partie « Langue » (fiche 0122) : le choix de la langue de l'interface. Chaque langue est écrite dans sa
// propre langue ; « Automatique » suit le Mac. Le choix est appliqué dès qu'on le change, par l'application, qui peut
// le refuser (saisie vocale ou téléchargement en cours) : la liste revient alors au choix gardé.
import { t } from "../i18n";

/** Une langue de la liste : son code du catalogue (ou « auto ») et son nom, écrit dans cette langue. */
export interface LanguageOption {
  readonly value: string;
  readonly label: string;
}

export interface LanguageSettingState {
  readonly options: readonly LanguageOption[];
  /** Le choix gardé. */
  readonly chosen: string;
  /** Applique le choix ; faux s'il est refusé (la liste revient au choix gardé). */
  readonly choose: (value: string) => Promise<boolean>;
}

/** La partie « Langue » : un titre, la liste des langues et son aide. */
export function languageGroup(state: LanguageSettingState): HTMLElement {
  const fieldset = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = t("commun-langue");
  const id = "setting-interfaceLanguage";
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = t("reglages-langue-etiquette");
  const help = document.createElement("p");
  help.id = `${id}-help`;
  help.className = "setting-help";
  help.textContent = t("reglages-langue-aide");
  const select = document.createElement("select");
  select.id = id;
  select.name = "interfaceLanguage";
  select.setAttribute("aria-describedby", help.id);
  for (const option of state.options) select.add(new Option(option.label, option.value));
  let chosen = state.chosen;
  select.value = chosen;
  select.addEventListener("change", () => {
    const wanted = select.value;
    void state.choose(wanted).then((accepted) => {
      if (accepted) chosen = wanted;
      else select.value = chosen;
    });
  });
  const line = document.createElement("div");
  line.className = "setting setting-row";
  line.append(label, select, help);
  fieldset.append(legend, line);
  return fieldset;
}
