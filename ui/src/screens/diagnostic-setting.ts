// La partie « Diagnostic local » de l'écran de réglages (fiche 0169) : un bouton qui prépare le diagnostic, le texte montré en entier
// avant tout enregistrement (en lecture seule), et « Enregistrer sous… ». Rien n'est envoyé : l'écran ne parle qu'à Rust, qui
// écrit le fichier choisi dans la fenêtre d'enregistrement du Mac. Il dit aussi où macOS range ses rapports de plantage.
import { textButton } from "../components/base/button";
import { t } from "../i18n";
import "./component-health.css";

/** Où en est le diagnostic. */
export type DiagnosticState =
  | { readonly kind: "idle" }
  | { readonly kind: "preparing" }
  | { readonly kind: "shown"; readonly text: string }
  | { readonly kind: "unavailable"; readonly message: string };

export interface DiagnosticSetting {
  readonly element: HTMLElement;
  show(state: DiagnosticState): void;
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

/** La partie, au repos : `prepare` prépare le diagnostic, `save` enregistre le texte montré. */
export function diagnosticGroup(
  prepare: () => void,
  save: (text: string) => void,
): DiagnosticSetting {
  const fieldset = element("fieldset", "component-health diagnostic");
  const legend = element("legend", "", t("reglages-diagnostic-titre"));
  const purpose = element("p", "setting-help", t("reglages-diagnostic-objet"));
  const crashes = element("p", "setting-help", t("reglages-diagnostic-plantages"));
  const prepareButton = textButton(t("reglages-diagnostic-preparer"), {
    look: "tool",
    help: t("reglages-diagnostic-preparer-aide"),
  });
  prepareButton.addEventListener("click", prepare);
  const reading = element("p", "setting-help", t("reglages-diagnostic-lecture"));
  reading.setAttribute("role", "status");
  const preview = element("textarea", "diagnostic-preview");
  preview.readOnly = true;
  preview.rows = 14;
  preview.spellcheck = false;
  preview.setAttribute("aria-label", t("reglages-diagnostic-apercu"));
  const saveButton = textButton(t("reglages-diagnostic-enregistrer"), {
    look: "primary",
    help: t("reglages-diagnostic-enregistrer-aide"),
  });
  saveButton.addEventListener("click", () => save(preview.value));
  const error = element("p", "setting-error");
  error.setAttribute("role", "alert");
  const buttons = element("div", "diagnostic-buttons");
  buttons.append(prepareButton, saveButton);
  fieldset.append(legend, purpose, crashes, buttons, reading, preview, error);
  const show = (state: DiagnosticState) => {
    reading.hidden = state.kind !== "preparing";
    prepareButton.disabled = state.kind === "preparing";
    preview.value = state.kind === "shown" ? state.text : "";
    preview.hidden = state.kind !== "shown";
    saveButton.disabled = state.kind !== "shown";
    error.textContent = state.kind === "unavailable" ? state.message : "";
    error.hidden = state.kind !== "unavailable";
  };
  show({ kind: "idle" });
  return { element: fieldset, show };
}
