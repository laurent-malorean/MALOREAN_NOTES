// Réglages de l'Inbox (spécification `doc/specs/inbox.md` § 4) : la catégorie « Inbox » de l'écran de réglages, propre
// à l'espace de travail ouvert. La case « Activer l'Inbox » (désactivée par défaut : valeur gardée par Rust) avec son
// explication, puis le dossier `inbox/`, montré mais pas modifiable : son nom est fixe.
import type { InboxSettingsItem } from "../bridge";
import { t } from "../i18n";
import { checkboxRow, settingText } from "../components/assembled/settings-controls";
import { h } from "../components/base/element";
import "./inbox.css";

/** Le dossier de l'Inbox, à la racine de l'espace de travail : son nom ne change jamais (`doc/format/inbox.md`). */
export const INBOX_FOLDER = "inbox/";

/** Change les réglages ; dit si Rust les a gardés. */
export type InboxSettingsChange = (next: InboxSettingsItem) => Promise<boolean>;

/** La ligne de la case « Activer l'Inbox » : un refus de Rust la remet comme avant. */
function activeLine(settings: InboxSettingsItem, change: InboxSettingsChange): HTMLElement {
  let kept = settings;
  return checkboxRow({
    ...{ id: "setting-inboxActive", name: "inboxActive", checked: kept.active },
    ...{ label: t("inbox-activer"), help: t("inbox-activer-aide") },
    change: async (active) => {
      const next = { ...kept, active };
      const accepted = await change(next);
      if (accepted) kept = next;
      return accepted;
    },
  }).element;
}

/** La ligne du dossier : son nom, en lecture seule, et où il est. */
function folderLine(): HTMLElement {
  const name = h("span", "setting-label", t("inbox-dossier"));
  name.id = "setting-inboxFolder-name";
  const folder = h("output", "inbox-settings-folder", INBOX_FOLDER);
  folder.setAttribute("aria-labelledby", name.id);
  const help = settingText("setting-inboxFolder-help", "setting-help", t("inbox-dossier-aide"));
  folder.setAttribute("aria-describedby", help.id);
  const line = h("div", "setting setting-row");
  line.append(name, folder, help);
  return line;
}

/**
 * La partie « Inbox » de l'écran de réglages, dessinée aussitôt et remplie quand les réglages en cours sont connus ; si
 * `current` échoue, les lignes ne paraissent pas. `change` reçoit chaque changement.
 */
export function loadingInboxGroup(
  current: Promise<InboxSettingsItem>,
  change: InboxSettingsChange,
): HTMLElement {
  const group = h("fieldset", "inbox-settings");
  group.append(h("legend", "", t("commun-type-inbox")));
  void current.then(
    (loaded) => group.append(activeLine(loaded, change), folderLine()),
    () => undefined,
  );
  return group;
}
