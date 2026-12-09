// Le pont vers les favoris : la note des favoris de l'espace de travail ouvert, et les contenus en favori ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import type { FavoritesNoteItem } from "./generated/FavoritesNoteItem";
import type { RemovedLineItem } from "./generated/RemovedLineItem";

export type { FavoritesNoteItem, RemovedLineItem };

/** La note des favoris de l'espace de travail ouvert ; `null` s'il n'en a pas. */
export const favoritesNote = () => invoke<FavoritesNoteItem | null>("favorites_note");
/** Choisit la note `path` comme note des favoris ; seule une note simple convient. */
export const chooseFavoritesNote = (path: string) =>
  invoke<FavoritesNoteItem>("choose_favorites_note", { path });
/** Crée la note des favoris titrée `title` dans `folder` (`""` : la racine), la choisit et la rend. */
export const createFavoritesNote = (title: string, folder: string) =>
  invoke<FavoritesNoteItem>("create_favorites_note", { title, folder });
/** L'espace de travail ouvert n'a plus de note des favoris ; la note n'est pas supprimée. */
export const stopUsingFavoritesNote = () => invoke<null>("stop_using_favorites_note");
/** Le contenu `path` est-il en favori (étoile pleine) ? */
export const isFavorite = (path: string) => invoke<boolean>("is_favorite", { path });
/** Met le contenu `path` en favori : une ligne de lien à la fin de la note des favoris. */
export const addFavorite = (path: string) => invoke<null>("add_favorite", { path });
/** Retire le contenu `path` des favoris, sans confirmation ; rend les lignes retirées, pour annuler. */
export const removeFavorite = (path: string) =>
  invoke<RemovedLineItem[]>("remove_favorite", { path });
/** Remet à leur place les lignes d'un retrait, telles que `removeFavorite` les a rendues. */
export const restoreFavorites = (removed: readonly RemovedLineItem[]) =>
  invoke<null>("restore_favorites", { removed });
