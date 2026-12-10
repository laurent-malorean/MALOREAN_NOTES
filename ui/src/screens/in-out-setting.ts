// Réglages de l'IN/OUT (spécification `doc/specs/in-out.md` § 4) : la catégorie « IN/OUT » de l'écran de réglages,
// propre à l'espace de travail ouvert. Une case « Activer l'IN/OUT » et le poids de chaque taille, sur les lignes des
// contrôles des réglages (nom et aide à gauche, champ à droite). Les bornes d'un poids (1 à 100) sont la règle de Rust :
// un poids qu'il refuse est signalé sous le champ, qui revient à la dernière valeur gardée quand on le quitte.
import type { InOutSettingsItem, InOutSizeItem } from "../bridge";
import { t } from "../i18n";
import { checkbox } from "../components/base/choice-input";
import { h } from "../components/base/element";
import { SIZES } from "../state/in-out";

/** Le nom d'une taille, le même dans toutes les langues. */
export const sizeName = (size: InOutSizeItem): string => size.toUpperCase();

/** Change les réglages ; dit si Rust les a gardés. */
export type InOutSettingsChange = (next: InOutSettingsItem) => Promise<boolean>;

function paragraph(id: string, className: string, text: string): HTMLParagraphElement {
  const element = h("p", className, text);
  element.id = id;
  return element;
}

/** La ligne de la case « Activer l'IN/OUT ». */
function activeLine(settings: () => InOutSettingsItem, change: InOutSettingsChange): HTMLElement {
  const box = checkbox({ id: "setting-inOutActive", name: "inOutActive" });
  box.checked = settings().active;
  const label = h("label", "", t("in-out-activer"));
  label.htmlFor = box.id;
  const help = paragraph(`${box.id}-help`, "setting-help", t("in-out-activer-aide"));
  box.setAttribute("aria-describedby", help.id);
  box.addEventListener("change", () => {
    void change({ ...settings(), active: box.checked }).then((kept) => {
      if (!kept) box.checked = settings().active;
    });
  });
  const line = h("div", "setting setting-row");
  line.append(label, box, help);
  return line;
}

/** La ligne du poids d'une taille : un entier ; un poids refusé par Rust est signalé. */
function weightLine(
  size: InOutSizeItem,
  settings: () => InOutSettingsItem,
  change: InOutSettingsChange,
): HTMLElement {
  const input = document.createElement("input");
  input.id = `setting-inOutWeight-${size}`;
  input.name = input.id;
  input.inputMode = "numeric";
  input.value = String(settings().weights[size]);
  const label = h("label", "", t("in-out-poids", { taille: sizeName(size) }));
  label.htmlFor = input.id;
  const help = paragraph(`${input.id}-help`, "setting-help", t("in-out-poids-aide"));
  const error = paragraph(`${input.id}-error`, "setting-error", t("in-out-poids-invalide"));
  input.setAttribute("aria-describedby", `${help.id} ${error.id}`);
  const showValid = (valid: boolean) => {
    input.setAttribute("aria-invalid", String(!valid));
    error.hidden = valid;
  };
  showValid(true);
  input.addEventListener("input", () => {
    const typed = input.value.trim();
    if (!/^\d{1,9}$/.test(typed)) return showValid(false);
    const next = { ...settings(), weights: { ...settings().weights, [size]: Number(typed) } };
    void change(next).then((kept) => {
      // Une réponse d'avant une autre frappe ne dit rien de ce qui est tapé maintenant.
      if (input.value.trim() === typed) showValid(kept);
    });
  });
  input.addEventListener("change", () => {
    if (input.getAttribute("aria-invalid") !== "true") return;
    input.value = String(settings().weights[size]);
    showValid(true);
  });
  const line = h("div", "setting setting-row");
  line.append(label, input, help, error);
  return line;
}

/**
 * La partie « IN/OUT » de l'écran de réglages, dessinée aussitôt et remplie quand les réglages en cours sont connus ; si
 * `current` échoue, les lignes ne paraissent pas. `change` reçoit chaque changement ; ce que Rust garde devient l'état.
 */
export function loadingInOutGroup(
  current: Promise<InOutSettingsItem>,
  change: (next: InOutSettingsItem) => Promise<boolean>,
): HTMLElement {
  const group = h("fieldset", "in-out-settings");
  group.append(h("legend", "", t("commun-type-in-out")));
  void current.then(
    (loaded) => {
      let settings = loaded;
      const apply: InOutSettingsChange = async (next) => {
        const kept = await change(next);
        if (kept) settings = next;
        return kept;
      };
      group.append(
        activeLine(() => settings, apply),
        ...SIZES.map((size) => weightLine(size, () => settings, apply)),
      );
    },
    () => undefined,
  );
  return group;
}
