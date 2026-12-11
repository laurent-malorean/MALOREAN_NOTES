// Réglages du journal : une partie de l'écran de réglages, propre à l'espace de travail ouvert.
import { t } from "../i18n";
import type { JournalSettings } from "../state/journal";
import { folderChoiceLine } from "./folder-choice";
import { checkboxRow } from "../components/assembled/settings-controls";
import { h } from "../components/base/element";

/**
 * La partie « Journal » de l'écran de réglages : le dossier du journal (parmi `folders`, ou un nouveau), et la création de la note
 * du jour au lancement. Chaque changement est passé à `change` dès qu'il est fait.
 */
export function journalGroup(
  folders: readonly string[],
  current: JournalSettings,
  change: (next: JournalSettings) => void,
): HTMLElement {
  let settings = current;
  const apply = (next: JournalSettings) => ((settings = next), change(next));

  const folder = folderChoiceLine({
    ...{
      id: "setting-journalFolder",
      name: "journalFolder",
      label: t("reglages-journal-dossier-etiquette"),
    },
    help: t("reglages-journal-dossier-aide"),
    ...{ folders, current: settings.folder, creation: true },
    // Sans entrée « Aucun », le choix est toujours un dossier.
    choose: (chosen) => apply({ ...settings, folder: chosen as string }),
  });

  const atLaunch = checkboxRow({
    ...{ id: "setting-journalAtLaunch", name: "journalAtLaunch", checked: settings.atLaunch },
    ...{ label: t("reglages-journal-au-lancement"), layout: "leading" },
    change: (checked) => (apply({ ...settings, atLaunch: checked }), true),
  });

  const fieldset = h("fieldset", "");
  fieldset.append(h("legend", "", t("reglages-groupe-journal")), folder, atLaunch.element);
  return fieldset;
}
