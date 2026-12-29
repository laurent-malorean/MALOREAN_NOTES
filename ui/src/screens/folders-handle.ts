// Poignée de hauteur de la barre latérale : la ligne entre l'arborescence des dossiers et le
// bloc des étiquettes se tire à la souris (ou se règle au clavier) pour partager la
// hauteur ; un double-clic rend la hauteur par défaut. Chaque zone garde un minimum (celui du
// thème, appliqué par la mise en page) et la hauteur choisie est gardée d'un lancement à l'autre,
// comme la largeur des panneaux. Sans réglage, l'arborescence prend toute la place que le bloc du
// bas laisse.
import { connectHeightHandle, type HeightZone } from "../components/assembled/height-handle";
import { t } from "../i18n";
import type { PreferenceStorage } from "../state/focus-preference";
import { keptHeight } from "../state/kept-height";

/** Les morceaux de la liste des dossiers que la poignée mesure. */
export interface FoldersParts {
  readonly folders: HTMLElement;
  readonly foldersList: HTMLElement;
  readonly tagsList: HTMLElement;
  readonly foldersFooter: HTMLElement;
}

const SIZED = "tree-sized";
const HEIGHT = "--folders-tree-height";

/** La mise en page de l'arborescence : sa hauteur réglée, rendue, et les bornes entre lesquelles elle tient. */
function createSizing(parts: FoldersParts, handle: HTMLElement): HeightZone {
  const { folders, foldersList: tree, tagsList: tags } = parts;
  const treeHeight = () => tree.getBoundingClientRect().height;
  const fix = (height: number) => {
    folders.style.setProperty(HEIGHT, `${height}px`);
    folders.classList.add(SIZED);
  };
  const release = () => {
    folders.style.removeProperty(HEIGHT);
    folders.classList.remove(SIZED);
  };
  const minOf = (element: HTMLElement) => Number.parseFloat(getComputedStyle(element).minHeight);

  /**
   * Les bornes de l'arborescence : son minimum, et le maximum qui laisse au bloc du bas son minimum.
   * Mesurées dans la mise en page réglée (là où chaque zone a son minimum) : sans réglage, on la
   * pose un instant à la hauteur d'aujourd'hui, ce qui ne déplace rien.
   */
  const bounds = () => {
    const sized = folders.classList.contains(SIZED);
    if (!sized) fix(treeHeight());
    const now = treeHeight();
    const min = minOf(tree);
    const last = (tags.hidden ? handle : tags).getBoundingClientRect().bottom;
    const spare = parts.foldersFooter.getBoundingClientRect().top - last;
    const tagsSurplus = tags.hidden ? 0 : tags.getBoundingClientRect().height - minOf(tags);
    if (!sized) release();
    return { now, min, max: Math.max(min, now + spare + tagsSurplus) };
  };
  return { fix, release, bounds };
}

/** Pose la poignée sous l'arborescence, à la hauteur gardée dans `storage`. */
export function connectFoldersHandle(parts: FoldersParts, storage: PreferenceStorage): void {
  const { folders, foldersList: tree } = parts;
  // Les bornes se mesurent d'après la poignée, connue une fois posée.
  let sizing: HeightZone;
  connectHeightHandle({
    label: t("espaces-arbre-hauteur"),
    className: "folders-handle",
    container: folders,
    place: (handle) => {
      tree.after(handle);
      sizing = createSizing(parts, handle);
    },
    side: "above",
    zone: {
      fix: (height) => sizing.fix(height),
      release: () => sizing.release(),
      bounds: () => sizing.bounds(),
    },
    kept: keptHeight(storage, "folders-tree-height"),
  });
}
