// Le pont vers la recherche par le sens : le modèle, l'index de sens, la recherche, l'avancement des calculs ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { MeaningOverviewItem } from "./generated/MeaningOverviewItem";
import type { MeaningProgressItem } from "./generated/MeaningProgressItem";
import type { MeaningSearchItem } from "./generated/MeaningSearchItem";
import type { MeaningUseItem } from "./generated/MeaningUseItem";
import type { ModelDownloadItem } from "./generated/ModelDownloadItem";
import type { ModelOverviewItem } from "./generated/ModelOverviewItem";
import type { NoteListItem } from "./generated/NoteListItem";

export type {
  MeaningOverviewItem,
  MeaningProgressItem,
  MeaningSearchItem,
  MeaningUseItem,
  ModelDownloadItem,
  ModelOverviewItem,
};

/** L'état de la recherche par le sens : modèle choisi, chaque modèle, index de sens, calcul. */
export const meaningOverview = () => invoke<MeaningOverviewItem>("meaning_overview");
/** Choisit le modèle de sens, désigné par son nom (`e5-small`, `e5-large`). */
export const chooseMeaningModel = (model: string) =>
  invoke<null>("choose_meaning_model", { model });
/** Télécharge un modèle de sens ; se termine avec le téléchargement, dont l'avancement arrive par `onModelDownload`. */
export const downloadMeaningModel = (model: string) =>
  invoke<null>("download_meaning_model", { model });
/** Annule le téléchargement du modèle en cours, s'il y en a un. */
export const cancelModelDownload = () => invoke<null>("cancel_model_download");
/** Supprime un modèle de sens du Mac. */
export const removeMeaningModel = (model: string) =>
  invoke<null>("remove_meaning_model", { model });
/** Reconstruit l'index de sens de l'espace de travail ouvert ; les vecteurs se recalculent ensuite. */
export const rebuildMeaning = () => invoke<null>("rebuild_meaning");
/** Les notes de tout l'espace de travail dont le sens est le plus proche de `query` (sans les mots), et ce qu'il est advenu du sens. */
export const searchNotesByMeaning = (query: string) =>
  invoke<MeaningSearchItem>("search_notes_by_meaning", { query });
/** Les notes dont le sens est le plus proche de la note `path` : dix au plus. */
export const relatedNotes = (path: string) => invoke<NoteListItem[]>("related_notes", { path });
/** Même nom côté Rust (`MEANING_PROGRESS_EVENT`). */
const MEANING_PROGRESS_EVENT = "meaning-progress";
/** Prévient de l'avancement du calcul des vecteurs de sens, en arrière-plan. */
export const onMeaningProgress = (handler: (progress: MeaningProgressItem) => void) =>
  listen<MeaningProgressItem>(MEANING_PROGRESS_EVENT, (event) => handler(event.payload));
/** Même nom côté Rust (`MODEL_DOWNLOAD_EVENT`). */
const MODEL_DOWNLOAD_EVENT = "model-download";
/** Prévient de l'avancement du téléchargement d'un modèle de sens. */
export const onModelDownload = (handler: (progress: ModelDownloadItem) => void) =>
  listen<ModelDownloadItem>(MODEL_DOWNLOAD_EVENT, (event) => handler(event.payload));
