// Une ligne de la liste des contenus liables : l'icône de son type, son titre, son dossier.
import type { LinkableItem } from "../bridge";
import { t } from "../i18n";
import { linkIcon } from "../state/link-choice";
import { appIcon } from "../components/base/app-icons";
import type { PickerEntry } from "../components/assembled/picker";

/**
 * Ce que montre la ligne d'un contenu liable : son icône, son titre et son dossier, qui sépare deux
 * contenus de même nom (leur lien commence alors par le dossier, `/` pour la racine).
 */
export function linkEntry(item: LinkableItem): PickerEntry {
  const root = item.folder === "" && item.link.startsWith("/");
  return {
    label: item.title,
    detail: root ? t("commun-racine") : item.folder,
    icon: appIcon(linkIcon(item)),
  };
}
