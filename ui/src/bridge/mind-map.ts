// Le pont vers les gestes de la carte mentale (fiche 0124) : l'écran n'a aucune règle de geste, il dit à Rust
// ce que l'utilisateur fait et montre la carte que Rust rend ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import type { MindMapDropItem } from "./generated/MindMapDropItem";
import type { MindMapEditItem } from "./generated/MindMapEditItem";
import type { MindMapGestureItem } from "./generated/MindMapGestureItem";

export type { MindMapDropItem, MindMapEditItem, MindMapGestureItem };

/**
 * Joue un geste (ajouter un enfant, un frère ou un nœud racine, saisir, colorer, déplacer, supprimer) sur la carte du
 * fichier `path`, par les règles du domaine : rend la carte telle que le fichier la dit ensuite et le chemin du nœud touché.
 */
export const editMindMap = (path: string, gesture: MindMapGestureItem) =>
  invoke<MindMapEditItem>("edit_mind_map", { path, gesture });
