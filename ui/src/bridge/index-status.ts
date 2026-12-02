// Le pont vers l'index de mots de l'espace de travail ouvert : son état et sa reconstruction.
import { invoke } from "@tauri-apps/api/core";
import type { IndexOverviewItem } from "./generated/IndexOverviewItem";

export type { IndexOverviewItem };

/** Reconstruit l'index de l'espace de travail ouvert à partir de ses fichiers. */
export const rebuildIndex = () => invoke<null>("rebuild_index");
/** L'état de l'index de mots : ses notes, les notes à indexer, sa dernière reconstruction. */
export const indexOverview = () => invoke<IndexOverviewItem>("index_overview");
