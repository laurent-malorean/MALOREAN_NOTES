// La partie « État des composants » de l'écran de réglages (fiche 0169) : un bouton « Vérifier » et la liste des composants, chacun
// avec son état (un mot, jamais la couleur seule) et la raison en une phrase. La vérification est faite à la demande ; l'écran
// ne fait qu'afficher ce que Rust dit.
import type { ComponentHealthItem } from "../bridge";
import { textButton } from "../components/base/button";
import { t } from "../i18n";
import { healthLine } from "../state/component-health";
import "./component-health.css";
import { h } from "../components/base/element";

/** Où en est la vérification. */
export type HealthState =
  | { readonly kind: "idle" }
  | { readonly kind: "checking" }
  | { readonly kind: "shown"; readonly items: readonly ComponentHealthItem[] }
  | { readonly kind: "unavailable"; readonly message: string };

export interface ComponentHealthSetting {
  readonly element: HTMLElement;
  show(state: HealthState): void;
}

/** Une ligne de la liste : le nom du composant, son état (pastille et mot) et la raison. */
function row(item: ComponentHealthItem): HTMLElement {
  const line = healthLine(item);
  const li = h("li", "component-health-row");
  li.dataset["component"] = item.component;
  const status = h("span", "component-health-status", line.statusText);
  status.dataset["status"] = line.status;
  li.append(
    h("span", "component-health-name", line.name),
    status,
    h("span", "component-health-reason", line.reason),
  );
  return li;
}

/** La partie, au repos : `check` lance la vérification. */
export function componentHealthGroup(check: () => void): ComponentHealthSetting {
  const fieldset = h("fieldset", "component-health");
  const legend = h("legend", "", t("reglages-composants-titre"));
  const purpose = h("p", "setting-help", t("reglages-composants-objet"));
  const button = textButton(t("reglages-composants-verifier"), {
    look: "tool",
    help: t("reglages-composants-verifier-aide"),
  });
  button.addEventListener("click", check);
  const reading = h("p", "setting-help component-health-reading", t("reglages-composants-lecture"));
  reading.setAttribute("role", "status");
  const list = h("ul", "component-health-list");
  list.setAttribute("aria-label", t("reglages-composants-liste"));
  const error = h("p", "setting-error");
  error.setAttribute("role", "alert");
  fieldset.append(legend, purpose, button, reading, list, error);
  const show = (state: HealthState) => {
    reading.hidden = state.kind !== "checking";
    button.disabled = state.kind === "checking";
    list.replaceChildren(...(state.kind === "shown" ? state.items.map(row) : []));
    list.hidden = state.kind !== "shown";
    error.textContent = state.kind === "unavailable" ? state.message : "";
    error.hidden = state.kind !== "unavailable";
  };
  show({ kind: "idle" });
  return { element: fieldset, show };
}
