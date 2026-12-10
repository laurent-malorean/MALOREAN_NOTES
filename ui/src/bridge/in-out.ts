// Le pont vers l'IN/OUT (spécification `doc/specs/in-out.md`) : ses réglages, ses chiffres d'une période, et les gestes
// sur un IN ou un OUT de l'espace de travail ouvert ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import type { InOrOutDraftItem } from "./generated/InOrOutDraftItem";
import type { InOrOutItem } from "./generated/InOrOutItem";
import type { InOrOutKindItem } from "./generated/InOrOutKindItem";
import type { InOutItem } from "./generated/InOutItem";
import type { InOutMonthItem } from "./generated/InOutMonthItem";
import type { InOutPeriodItem } from "./generated/InOutPeriodItem";
import type { InOutSettingsItem } from "./generated/InOutSettingsItem";
import type { InOutSizeItem } from "./generated/InOutSizeItem";
import type { InOutTallyItem } from "./generated/InOutTallyItem";
import type { InOutUnreadableItem } from "./generated/InOutUnreadableItem";
import type { InOutWeightsItem } from "./generated/InOutWeightsItem";
import type { SavedNote } from "./generated/SavedNote";

export type {
  InOrOutDraftItem,
  InOrOutItem,
  InOrOutKindItem,
  InOutItem,
  InOutMonthItem,
  InOutPeriodItem,
  InOutSettingsItem,
  InOutSizeItem,
  InOutTallyItem,
  InOutUnreadableItem,
  InOutWeightsItem,
};

/** Les réglages de l'IN/OUT de l'espace de travail ouvert : activé ou non, poids des tailles. */
export const inOutSettings = () => invoke<InOutSettingsItem>("in_out_settings");
/** Choisit les réglages de l'IN/OUT ; aucun IN ni OUT n'est touché. */
export const setInOutSettings = (settings: InOutSettingsItem) =>
  invoke<null>("set_in_out_settings", { settings });
/** L'IN/OUT de la période `period` ; `null` : l'année civile en cours. */
export const readInOut = (period: InOutPeriodItem | null) =>
  invoke<InOutItem>("read_in_out", { period });
/** Ajoute l'IN ou l'OUT `draft` ; rend le chemin de sa note. */
export const addInOrOut = (draft: InOrOutDraftItem) =>
  invoke<SavedNote>("add_in_or_out", { draft });
/** Donne à l'IN ou à l'OUT `path` tout ce que porte `draft`. */
export const changeInOrOut = (path: string, draft: InOrOutDraftItem) =>
  invoke<null>("change_in_or_out", { path, draft });
/** Met l'IN ou l'OUT `path` à la corbeille ; rend son chemin dans la corbeille, pour le restaurer. */
export const deleteInOrOut = (path: string) => invoke<string>("delete_in_or_out", { path });
