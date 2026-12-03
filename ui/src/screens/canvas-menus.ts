// Canvas (fiche 0052, spécification § 8) : les menus du clic droit, et ceux des boutons des barres.
import type { Alignment, Distribution } from "../state/canvas-align";
import { t } from "../i18n";
import type { Sense } from "../state/canvas-model";
import type { AppIcon } from "../components/base/app-icons";
import type { MenuEntry } from "../components/assembled/context-menu";

/** Un choix de menu ; `readOnly` : il ne change rien, il reste en lecture seule. */
export type CanvasEntry = MenuEntry & { readonly readOnly?: true };

/** Ce que les menus font faire au canvas. */
export interface MenuActions {
  readonly addNote: () => void;
  readonly addMedia: () => void;
  readonly addPage: () => void;
  readonly addGroup: () => void;
  readonly goToGroup: () => void;
  readonly groupSelection: () => void;
  readonly edit: () => void;
  readonly remove: () => void;
  readonly zoomToSelection: () => void;
  readonly copyAddress: () => void;
  readonly changeAddress: () => void;
  readonly openExternal: () => void;
  readonly changeFile: () => void;
  readonly follow: () => void;
  readonly editLabel: () => void;
  readonly removeLabel: () => void;
  readonly setSense: (sense: Sense) => void;
  readonly align: (how: Alignment) => void;
  readonly distribute: (how: Distribution) => void;
  readonly toggleSetting: (name: "grid" | "objects" | "readOnly") => void;
}

/** Sur le canvas : ajouter une note, un média, une page web, créer un groupe, aller à un groupe (grisé sans groupe). */
export const canvasMenu = (a: MenuActions, hasGroups: boolean): CanvasEntry[] => [
  { label: t("canvas-ajouter-note-espace"), icon: "note", run: a.addNote },
  { label: t("canvas-ajouter-media-espace"), icon: "image", run: a.addMedia },
  { label: t("canvas-ajouter-page"), icon: "web", run: a.addPage },
  { label: t("canvas-creer-groupe"), icon: "group", run: a.addGroup },
  {
    label: t("canvas-aller-groupe"),
    icon: "go-to-group",
    readOnly: true,
    disabled: !hasGroups,
    run: a.goToGroup,
  },
];

export type CardMenuKind = "text" | "file" | "link" | "group";

/** Sur une carte (le cas d'une sélection de plusieurs cartes ajoute « Créer un groupe »). */
export function cardMenu(a: MenuActions, kind: CardMenuKind, several: boolean): CanvasEntry[] {
  const entries: CanvasEntry[] = [];
  if (kind === "file")
    entries.push({ label: t("canvas-changer-fichier"), icon: "replace", run: a.changeFile });
  if (kind === "link")
    entries.push(
      {
        label: t("canvas-ouvrir-lien"),
        icon: "external-link",
        readOnly: true,
        run: a.openExternal,
      },
      { label: t("canvas-copier-adresse"), icon: "copy", readOnly: true, run: a.copyAddress },
      { label: t("canvas-changer-adresse"), icon: "edit", run: a.changeAddress },
    );
  if (kind === "text" || kind === "file" || kind === "group") {
    entries.push({ label: t("commun-modifier"), icon: "edit", run: a.edit });
  }
  entries.push({
    label: t("canvas-zoomer-selection"),
    icon: "zoom-selection",
    readOnly: true,
    run: a.zoomToSelection,
  });
  if (several)
    entries.push({ label: t("canvas-creer-groupe"), icon: "group", run: a.groupSelection });
  entries.push({
    label: t("commun-retirer"),
    icon: "remove",
    separatorBefore: true,
    run: a.remove,
  });
  return entries;
}

/** Sur une ligne : retirer, modifier l'étiquette, suivre la connexion. */
export const arrowMenu = (a: MenuActions, hasLabel: boolean): CanvasEntry[] => [
  { label: t("canvas-suivre-connexion"), icon: "arrow", readOnly: true, run: a.follow },
  { label: t("canvas-modifier-etiquette"), icon: "edit", run: a.editLabel },
  ...(hasLabel
    ? [{ label: t("canvas-retirer-etiquette"), icon: "remove" as const, run: a.removeLabel }]
    : []),
  { label: t("commun-retirer"), icon: "remove", separatorBefore: true, run: a.remove },
];

const senses = (): readonly { sense: Sense; label: string; icon: AppIcon }[] => [
  { sense: "none", label: t("canvas-sens-aucun"), icon: "line" },
  { sense: "single", label: t("canvas-sens-simple"), icon: "arrow" },
  { sense: "both", label: t("canvas-sens-double"), icon: "double-arrow" },
];

/** Le menu du sens de la ligne : trois choix, une coche sur le choix actuel. */
export const senseMenu = (a: MenuActions, current: Sense | null): MenuEntry[] =>
  senses().map(({ sense, label, icon }) => ({
    label,
    icon,
    checked: current === sense,
    run: () => a.setSense(sense),
  }));

const alignments = (): readonly { how: Alignment; label: string; icon: AppIcon }[] => [
  { how: "left", label: t("canvas-aligner-gauche"), icon: "align-left" },
  { how: "center", label: t("canvas-aligner-centre"), icon: "align-center" },
  { how: "right", label: t("canvas-aligner-droite"), icon: "align-right" },
  { how: "top", label: t("canvas-aligner-haut"), icon: "align-top" },
  { how: "middle", label: t("canvas-aligner-milieu"), icon: "align-middle" },
  { how: "bottom", label: t("canvas-aligner-bas"), icon: "align-bottom" },
];

/** Le menu « Aligner » : les six alignements puis la répartition de l'espace. */
export const alignMenu = (a: MenuActions, count: number): MenuEntry[] => [
  ...alignments().map(({ how, label, icon }) => ({ label, icon, run: () => a.align(how) })),
  {
    label: t("canvas-repartir-horizontal"),
    icon: "distribute-horizontal",
    separatorBefore: true,
    disabled: count < 3,
    run: () => a.distribute("horizontal"),
  },
  {
    label: t("canvas-repartir-vertical"),
    icon: "distribute-vertical",
    disabled: count < 3,
    run: () => a.distribute("vertical"),
  },
];

/** Le menu de l'engrenage : trois cases. */
export const settingsMenu = (
  a: MenuActions,
  state: { grid: boolean; objects: boolean; readOnly: boolean },
): MenuEntry[] => [
  {
    label: t("canvas-reglage-grille"),
    icon: "grid",
    checked: state.grid,
    run: () => a.toggleSetting("grid"),
  },
  {
    label: t("canvas-reglage-objets"),
    icon: "snap",
    checked: state.objects,
    run: () => a.toggleSetting("objects"),
  },
  {
    label: t("canvas-reglage-lecture-seule"),
    icon: "lock",
    checked: state.readOnly,
    run: () => a.toggleSetting("readOnly"),
  },
];

/** Les raccourcis que le canvas connaît : ce que montre le bouton d'aide. */
export const helpMenu = (): MenuEntry[] =>
  helpLines().map((label) => ({ label, disabled: true, run: () => undefined }));

const helpLines = (): readonly string[] => [
  t("canvas-aide-double-clic"),
  t("canvas-aide-selection"),
  t("canvas-aide-tout-selectionner"),
  t("canvas-aide-annuler"),
  t("canvas-aide-deplacer"),
  t("canvas-aide-zoom"),
  t("canvas-aide-accrochage"),
];
