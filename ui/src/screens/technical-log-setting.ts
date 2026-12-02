// La partie « Journal technique » de l'écran de réglages (fiche 0153) : à quoi sert le journal, ce qu'il ne contient jamais, où est
// son dossier, et un bouton qui l'ouvre dans le Finder. Pas d'écran de diagnostic : une ligne et un bouton.
import { t } from "../i18n";
import { setHelp } from "./tooltip";
import "./technical-log.css";

/** Où en est la lecture du dossier du journal. */
export type TechnicalLogState =
  | { readonly kind: "loading" }
  | { readonly kind: "shown"; readonly folder: string }
  | { readonly kind: "unavailable"; readonly message: string };

export interface TechnicalLogSetting {
  readonly element: HTMLElement;
  show(state: TechnicalLogState): void;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  created.className = className;
  if (text !== undefined) created.textContent = text;
  return created;
}

/** La partie, vide de son état : `open` ouvre le dossier du journal dans le Finder ; `show` dit où en est la lecture du dossier. */
export function technicalLogGroup(open: () => void): TechnicalLogSetting {
  const fieldset = element("fieldset", "technical-log");
  const legend = element("legend", "", t("reglages-categorie-journal-technique"));
  const purpose = element("p", "setting-help", t("reglages-journal-technique-objet"));
  const label = element("span", "technical-log-label", t("reglages-journal-technique-dossier"));
  label.id = "technical-log-label";
  const folder = element("code", "technical-log-folder");
  folder.setAttribute("aria-labelledby", label.id);
  const error = element("p", "setting-error");
  error.setAttribute("role", "alert");
  const button = element("button", "tool", t("reglages-journal-technique-ouvrir"));
  button.type = "button";
  setHelp(button, t("reglages-journal-technique-ouvrir-aide"));
  button.addEventListener("click", open);
  const row = element("div", "technical-log-row");
  row.append(label, folder);
  fieldset.append(legend, purpose, row, error, button);
  const show = (state: TechnicalLogState) => {
    folder.textContent =
      state.kind === "shown"
        ? state.folder
        : state.kind === "loading"
          ? t("reglages-journal-technique-lecture")
          : "";
    folder.hidden = state.kind === "unavailable";
    error.textContent = state.kind === "unavailable" ? state.message : "";
    error.hidden = state.kind !== "unavailable";
    button.disabled = state.kind !== "shown";
  };
  show({ kind: "loading" });
  return { element: fieldset, show };
}
