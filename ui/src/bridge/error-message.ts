// Le message lisible d'une erreur, traduit : le seul endroit où l'interface dit une erreur de Rust.
import { t } from "../i18n";
import { momentText } from "../i18n/dates";
import type { ApiError } from "./generated/ApiError";

/** Le texte d'une cause qui n'a pas de phrase à traduire : il se dit tel quel (`erreurs-detail`). */
export const detailText = (detail: string): ApiError => ({
  key: "erreurs-detail",
  params: { detail },
});

/**
 * Le message lisible d'une erreur : une erreur de Rust porte la clé d'un texte du catalogue et ses paramètres (fiche
 * 0118), traduits ici ; toute autre erreur (une erreur de l'interface, un refus de Tauri) dit son message.
 */
export function errorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "key" in error) {
    const { key, params } = error as ApiError;
    try {
      // t-dynamique : clé envoyée par Rust (erreurs-…)
      return t(
        key,
        key === "erreurs-version-disparue" ? { version: momentText(params.version ?? "") } : params,
      );
    } catch {
      return t("erreurs-interne", { raison: key });
    }
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}
