// La partie « Journal technique » de l'écran de réglages (fiche 0153) : à quoi sert le journal, ce qu'il ne contient jamais, où est
// son dossier, et un bouton qui l'ouvre dans le Finder. Pas d'écran de diagnostic : une ligne et un bouton. Elle dit aussi
// la version de l'application et le commit Git dont elle est construite (fiche 0165), pour relier une application distribuée
// à son code source.
import type { AppBuildItem } from "../bridge";
import { t } from "../i18n";
import { setHelp } from "../components/base/tooltip";
import "./technical-log.css";

/** Où en est la lecture du dossier du journal. */
export type TechnicalLogState =
  | { readonly kind: "loading" }
  | { readonly kind: "shown"; readonly folder: string }
  | { readonly kind: "unavailable"; readonly message: string };

/** Où en est la lecture de la version et du commit. */
export type BuildState =
  | { readonly kind: "loading" }
  | { readonly kind: "shown"; readonly build: AppBuildItem }
  | { readonly kind: "unavailable"; readonly message: string };

export interface TechnicalLogSetting {
  readonly element: HTMLElement;
  show(state: TechnicalLogState): void;
  showBuild(state: BuildState): void;
}

/** Le commit tel qu'on le lit : « inconnu » sans commit, « <commit> (modifications non commitées) » si l'arbre avait changé. */
function commitText({ commit, modified }: AppBuildItem): string {
  if (commit === null) return t("reglages-journal-technique-commit-inconnu");
  return modified ? t("reglages-journal-technique-commit-modifie", { commit }) : commit;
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

/** Une ligne « intitulé, valeur » (liste de définition) : la valeur est un texte à lire et à copier, sa classe la retrouve. */
function valueRow(valueClass: string, label: string): [HTMLElement, HTMLElement] {
  const row = element("dl", "technical-log-row");
  const value = element("dd", `technical-log-value ${valueClass}`);
  row.append(element("dt", "technical-log-label", label), value);
  return [row, value];
}

/** La partie, vide de son état : `open` ouvre le dossier du journal dans le Finder ; `show` dit où en est la lecture du dossier. */
export function technicalLogGroup(open: () => void): TechnicalLogSetting {
  const fieldset = element("fieldset", "technical-log");
  const legend = element("legend", "", t("reglages-categorie-journal-technique"));
  const purpose = element("p", "setting-help", t("reglages-journal-technique-objet"));
  const label = element("dt", "technical-log-label", t("reglages-journal-technique-dossier"));
  const folder = element("dd", "technical-log-folder");
  const error = element("p", "setting-error");
  error.setAttribute("role", "alert");
  const button = element("button", "tool", t("reglages-journal-technique-ouvrir"));
  button.type = "button";
  setHelp(button, t("reglages-journal-technique-ouvrir-aide"));
  button.addEventListener("click", open);
  const row = element("dl", "technical-log-row");
  row.append(label, folder);
  const [versionRow, version] = valueRow(
    "technical-log-version",
    t("reglages-journal-technique-version"),
  );
  const [commitRow, commit] = valueRow(
    "technical-log-commit",
    t("reglages-journal-technique-commit"),
  );
  const buildError = element("p", "setting-error technical-log-build-error");
  buildError.setAttribute("role", "alert");
  fieldset.append(legend, purpose, versionRow, commitRow, buildError, row, error, button);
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
  const showBuild = (state: BuildState) => {
    const reading = t("reglages-journal-technique-version-lecture");
    version.textContent =
      state.kind === "shown" ? state.build.version : state.kind === "loading" ? reading : "";
    commit.textContent =
      state.kind === "shown" ? commitText(state.build) : state.kind === "loading" ? reading : "";
    buildError.textContent = state.kind === "unavailable" ? state.message : "";
    buildError.hidden = state.kind !== "unavailable";
  };
  show({ kind: "loading" });
  showBuild({ kind: "loading" });
  return { element: fieldset, show, showBuild };
}
