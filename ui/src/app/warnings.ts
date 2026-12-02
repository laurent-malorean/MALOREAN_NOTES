// Les avertissements de l'application (fiche 0153) : ce que l'application a décidé seule, sans que rien d'enregistré ne soit
// en cause, et que l'utilisateur doit savoir : l'index de recherche est à reconstruire (les notes, elles, sont enregistrées),
// des préférences illisibles ont été mises de côté. Chacun reste affiché, sous les messages passagers, jusqu'à ce qu'on le
// ferme ou que ce qui le cause disparaisse. Rust répond à chaque lecture ; celle qui revient après un changement d'espace de
// travail est ignorée.
import type * as Bridge from "../bridge";
import type { AppWarningsItem } from "../bridge";
import { t } from "../i18n";
import type { Messages } from "./messages";

/** Le temps entre deux lectures des avertissements, en millisecondes. */
export const WARNINGS_POLL_MS = 2000;

/** Les avertissements possibles : le nom du champ que Rust envoie. */
type WarningKind = keyof AppWarningsItem;

export interface WarningsDeps {
  readonly backend: Pick<typeof Bridge, "appWarnings">;
  readonly messages: Pick<Messages, "pin" | "run" | "error">;
  /** L'espace de travail ouvert : son chemin change le contexte d'un avertissement sur l'index, que « Reconstruire l'index » règle. */
  readonly workspace: { path(): string; rebuildIndex(): Promise<void> };
}

export interface Warnings {
  /** Relit les avertissements, et montre ou retire ceux qui ont changé. */
  refresh(): Promise<void>;
}

/** Un avertissement montré : de quoi le retirer, et l'espace de travail où il a été vu. */
interface Shown {
  readonly remove: () => void;
  readonly workspace: string;
}

/**
 * Montre les avertissements de Rust : une lecture tout de suite, puis toutes les `WARNINGS_POLL_MS`. Un avertissement fermé
 * ne revient pas tant que sa cause dure ; il peut revenir quand elle a disparu puis recommencé. L'avertissement sur l'index
 * est celui de l'espace de travail ouvert : il est retiré dès qu'un autre est ouvert.
 */
export function connectWarnings(deps: WarningsDeps): Warnings {
  const shown = new Map<WarningKind, Shown>();
  // Les avertissements fermés, avec l'espace de travail où ils l'ont été (l'avertissement sur l'index est celui d'un espace).
  const closed = new Map<WarningKind, string>();
  const contextOf = (kind: WarningKind, workspace: string) =>
    kind === "indexToRebuild" ? workspace : "";
  const drop = (kind: WarningKind) => {
    shown.get(kind)?.remove();
    shown.delete(kind);
  };
  const show = (kind: WarningKind, workspace: string) => {
    const message =
      kind === "indexToRebuild"
        ? t("notifications-avertissement-index")
        : t("notifications-avertissement-preferences");
    const action =
      kind === "indexToRebuild"
        ? {
            label: t("commun-reconstruire-l-index"),
            run: () => deps.workspace.rebuildIndex().then(refresh),
          }
        : undefined;
    const remove = deps.messages.pin({
      message,
      kind: "warning",
      action,
      removed: (byCross) => {
        shown.delete(kind);
        if (byCross) closed.set(kind, contextOf(kind, workspace));
      },
    });
    shown.set(kind, { remove, workspace });
  };
  const follow = (kind: WarningKind, active: boolean, workspace: string) => {
    if (!active) {
      drop(kind);
      closed.delete(kind);
    } else if (!shown.has(kind) && closed.get(kind) !== contextOf(kind, workspace)) {
      show(kind, workspace);
    }
  };
  // Une lecture lente, rendue après un changement d'espace de travail, ne montre rien : la suivante dira le vrai.
  async function refresh(): Promise<void> {
    const asked = deps.workspace.path();
    const warnings = await deps.backend.appWarnings();
    const now = deps.workspace.path();
    if (shown.get("indexToRebuild")?.workspace !== now) drop("indexToRebuild");
    if (now !== asked) return;
    follow("preferencesSetAside", warnings.preferencesSetAside, now);
    follow("indexToRebuild", warnings.indexToRebuild, now);
  }
  const poll = () => deps.messages.run(refresh());
  poll();
  setInterval(poll, WARNINGS_POLL_MS);
  return { refresh };
}
