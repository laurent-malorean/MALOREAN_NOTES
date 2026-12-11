// Réglages de l'IN/OUT (spécification `doc/specs/in-out.md` § 4) : la catégorie « IN/OUT » de l'écran de réglages,
// propre à l'espace de travail ouvert. Une case « Activer l'IN/OUT » et le poids de chaque taille, sur les lignes des
// contrôles des réglages (nom et aide à gauche, champ à droite). Les bornes d'un poids (1 à 100) sont la règle de Rust :
// un poids qu'il refuse est signalé sous le champ, qui revient à la dernière valeur gardée quand on le quitte.
import type { InOutSettingsItem, InOutSizeItem } from "../bridge";
import { t } from "../i18n";
import { checkboxRow, numberRow } from "../components/assembled/settings-controls";
import { h } from "../components/base/element";
import { SIZES } from "../state/in-out";

/** Le nom d'une taille, le même dans toutes les langues. */
export const sizeName = (size: InOutSizeItem): string => size.toUpperCase();

/** Change les réglages ; dit si Rust les a gardés. */
export type InOutSettingsChange = (next: InOutSettingsItem) => Promise<boolean>;

/** La ligne de la case « Activer l'IN/OUT ». */
function activeLine(settings: () => InOutSettingsItem, change: InOutSettingsChange): HTMLElement {
  return checkboxRow({
    ...{ id: "setting-inOutActive", name: "inOutActive", checked: settings().active },
    ...{ label: t("in-out-activer"), help: t("in-out-activer-aide") },
    change: (active) => change({ ...settings(), active }),
  }).element;
}

/** La ligne du poids d'une taille : un entier ; un poids refusé par Rust est signalé. */
function weightLine(
  size: InOutSizeItem,
  settings: () => InOutSettingsItem,
  change: InOutSettingsChange,
): HTMLElement {
  const id = `setting-inOutWeight-${size}`;
  return numberRow({
    ...{ id, name: id, label: t("in-out-poids", { taille: sizeName(size) }) },
    ...{ help: t("in-out-poids-aide"), error: t("in-out-poids-invalide") },
    value: () => settings().weights[size],
    change: (typed) => {
      const weight = typed.trim();
      if (!/^\d{1,9}$/.test(weight)) return false;
      return change({ ...settings(), weights: { ...settings().weights, [size]: Number(weight) } });
    },
  });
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
