// Le pont vers l'Inbox (spécification `doc/specs/inbox.md`) : ses réglages, sa lecture, son nombre d'éléments, et les
// gestes sur un élément de l'espace de travail ouvert ; arguments au nom de ceux de Rust (`crates/api/src/commands/inbox.rs`).
import { invoke } from "@tauri-apps/api/core";
import type { AttachmentOrigin } from "./index";
import { base64 } from "./index";
import type { InboxItemItem } from "./generated/InboxItemItem";
import type { InboxKindItem } from "./generated/InboxKindItem";
import type { InboxSettingsItem } from "./generated/InboxSettingsItem";
import type { InboxUnreadableItem } from "./generated/InboxUnreadableItem";
import type { InboxViewItem } from "./generated/InboxViewItem";
import type { InboxWeekItem } from "./generated/InboxWeekItem";
import type { SavedNote } from "./generated/SavedNote";

export type {
  InboxItemItem,
  InboxKindItem,
  InboxSettingsItem,
  InboxUnreadableItem,
  InboxViewItem,
  InboxWeekItem,
};

/** Les réglages de l'Inbox de l'espace de travail ouvert : activée ou non. */
export const inboxSettings = () => invoke<InboxSettingsItem>("inbox_settings");
/** Choisit les réglages de l'Inbox ; aucun élément n'est touché. */
export const setInboxSettings = (settings: InboxSettingsItem) =>
  invoke<null>("set_inbox_settings", { settings });
/** L'Inbox : ses éléments par semaine, leur nombre, les illisibles. */
export const readInbox = () => invoke<InboxViewItem>("read_inbox");
/** Le nombre d'éléments : le compteur de la barre latérale. */
export const countInbox = () => invoke<number>("count_inbox");
/** L'élément `path`, pour l'ouvrir en grand. */
export const readInboxItem = (path: string) => invoke<InboxItemItem>("read_inbox_item", { path });
/** Ajoute un texte écrit (`pasted` faux, toujours un texte) ou collé (une adresse web s'il n'est qu'une adresse). */
export const addTextToInbox = (text: string, pasted: boolean) =>
  invoke<SavedNote>("add_text_to_inbox", { text, pasted });
/** Ajoute un fichier glissé (par son nom) ou collé (par son type) ; ses octets partent en base64, comme une pièce jointe. */
export async function addFileToInbox(file: Blob, origin: AttachmentOrigin): Promise<SavedNote> {
  const content = base64(new Uint8Array(await file.arrayBuffer()));
  const name =
    origin.kind === "dropped" ? { fileName: origin.fileName } : { mediaType: origin.mediaType };
  return invoke<SavedNote>("add_file_to_inbox", { ...name, content });
}
/** Le texte de l'élément texte `path` devient `text` (vide permis pendant la frappe). */
export const changeInboxText = (path: string, text: string) =>
  invoke<null>("change_inbox_text", { path, text });
/** Met l'élément `path` à la corbeille ; rend son chemin dans la corbeille, pour le restaurer. */
export const deleteInboxItem = (path: string) => invoke<string>("delete_inbox_item", { path });
/** Colle l'élément `path` dans la note `into` : rend le Markdown à insérer ; l'élément quitte l'Inbox. */
export const pasteInboxItem = (path: string, into: string) =>
  invoke<string>("paste_inbox_item", { path, into });
